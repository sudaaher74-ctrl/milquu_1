// A payment is recorded exactly once, whichever of the customer's browser and
// Razorpay's webhook reports it, in whatever order. Real routes, real
// signatures, real database; only calls out to Razorpay are stubbed.

import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest';
import crypto from 'crypto';
import request from 'supertest';
import express from 'express';
import { connectTestDb, clearTestDb, closeTestDb } from './helpers/db.js';
import { makeUser, makeProduct } from './helpers/factories.js';
import generateToken from '../utils/generateToken.js';
import AuditLog from '../models/AuditLog.js';
import Order from '../models/Order.js';
import PendingCheckout from '../models/PendingCheckout.js';
import Product from '../models/Product.js';
import User from '../models/User.js';
import WalletTransaction from '../models/WalletTransaction.js';

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret-'.padEnd(64, 'x');
process.env.RAZORPAY_KEY_ID = 'rzp_test_key';
process.env.RAZORPAY_KEY_SECRET = 'rzp_test_secret';
process.env.RAZORPAY_WEBHOOK_SECRET = 'webhook-test-secret';

const rzp = {
  orders: { create: vi.fn(), fetch: vi.fn() },
  payments: { fetch: vi.fn() }
};
vi.mock('../utils/razorpay.js', async (importOriginal) => ({ ...(await importOriginal()), razorpayClient: () => rzp }));

const app = express();
app.use('/api/payment/webhook', (await import('../routes/razorpayWebhookRoutes.js')).default);
app.use(express.json());
app.use('/api/payment', (await import('../routes/paymentRoutes.js')).default);
app.use('/api/orders', (await import('../routes/checkoutRoutes.js')).default);
app.use('/api/users', (await import('../routes/userRoutes.js')).default);

const hmac = (key, data) => crypto.createHmac('sha256', key).update(data).digest('hex');
const details = {
  name: 'Asha', phone: '98200 98200', deliverySlot: 'Morning',
  shippingAddress: { address: '12 Dairy Lane', city: 'Panvel', postalCode: '410206' }
};
let product, payment;

const webhook = (event = 'payment.captured', secret = process.env.RAZORPAY_WEBHOOK_SECRET) => {
  // Spacing as Razorpay might send it: re-serialised JSON would not match.
  const body = `{ "event":"${event}",  "payload": {"payment":{"entity":{"id":"pay_1"}}} }`;
  return request(app).post('/api/payment/webhook').set('Content-Type', 'application/json')
    .set('x-razorpay-signature', hmac(secret, body)).send(body);
};
const signed = () => ({
  razorpay_order_id: 'order_1', razorpay_payment_id: 'pay_1',
  razorpay_signature: hmac(process.env.RAZORPAY_KEY_SECRET, 'order_1|pay_1')
});
const items = () => [{ product: `${product._id}-1L`, quantity: 2, unit: '1 Litre' }];
const startPayment = (checkout = details) => request(app).post('/api/payment/orders').send({ items: items(), checkout });
const browserOrder = () => request(app).post('/api/orders/checkout').send({ ...details, items: items(), paymentMethod: 'ONLINE', ...signed() });
const topUp = (user) => {
  rzp.orders.fetch.mockResolvedValue({ id: 'order_1', amount: 50000, notes: { purpose: 'wallet', userId: String(user._id) } });
  return () => request(app).post('/api/users/wallet/recharge')
    .set('Authorization', `Bearer ${generateToken(user._id, 'user')}`).send(signed());
};
const balance = async (user) => (await User.findById(user._id)).walletBalance;

beforeAll(() => connectTestDb({ transactions: true }), 120000);
afterAll(closeTestDb);
beforeEach(async () => {
  await clearTestDb();
  vi.clearAllMocks();
  product = await makeProduct({ price: 66, stock: 50, currentStockQty: 50 });
  payment = { id: 'pay_1', order_id: 'order_1', status: 'captured', amount: 13200, amount_refunded: 0 };
  rzp.payments.fetch.mockImplementation(async () => payment);
  rzp.orders.create.mockImplementation(async (o) => ({ id: 'order_1', ...o }));
  rzp.orders.fetch.mockResolvedValue({ id: 'order_1', amount: 13200, notes: { purpose: 'order' } });
});

describe('who may call the webhook', () => {
  it('refuses a wrong or missing signature', async () => {
    await startPayment();
    expect((await webhook('payment.captured', 'guess')).status).toBe(400);
    expect((await request(app).post('/api/payment/webhook').send({ event: 'payment.captured' })).status).toBe(400);
    expect(await Order.countDocuments()).toBe(0);
  });

  it('does nothing until its secret is set', async () => {
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
    delete process.env.RAZORPAY_WEBHOOK_SECRET;
    try { expect((await webhook('payment.captured', secret)).status).toBe(503); }
    finally { process.env.RAZORPAY_WEBHOOK_SECRET = secret; }
  });
});

describe('website orders', () => {
  it('places the order when the customer closed the page, even if the price changed', async () => {
    expect((await startPayment()).status).toBe(200);
    await Product.updateOne({ _id: product._id }, { price: 90 });
    expect((await webhook()).status).toBe(200);

    const [order] = await Order.find();
    expect(order).toMatchObject({ name: 'Asha', totalPrice: 132, isPaid: true, razorpayPaymentId: 'pay_1' });
    expect(order.shippingAddress.address).toBe('12 Dairy Lane');
    expect(order.scheduledDeliveryDate).toBeTruthy();
  });

  it('places one order when both report at once, and takes stock once', async () => {
    await startPayment();
    const results = await Promise.all([webhook(), browserOrder(), webhook(), browserOrder()]);
    expect(results.every((r) => r.status < 300)).toBe(true);
    expect(await Order.countDocuments()).toBe(1);
    expect((await Product.findById(product._id)).stock).toBe(48);
  });

  it('shows the customer success when the webhook came first', async () => {
    await startPayment();
    await webhook();
    const res = await browserOrder();
    expect(res.status).toBe(200);
    expect(res.body.razorpayPaymentId).toBe('pay_1');
  });

  it('recovers when an earlier attempt stopped halfway', async () => {
    await startPayment();
    await PendingCheckout.updateOne({}, { lockedAt: new Date(Date.now() - 5 * 60000) });
    await webhook();
    expect(await Order.countDocuments()).toBe(1);
  });

  it('rejects bad delivery details before any payment starts', async () => {
    expect((await startPayment({ ...details, phone: '123' })).status).toBe(400);
    expect(rzp.orders.create).not.toHaveBeenCalled();
  });

  it('tells staff once about a payment with no saved details', async () => {
    await webhook();
    await webhook();
    expect(await Order.countDocuments()).toBe(0);
    expect(await AuditLog.countDocuments({ action: 'payment.unmatched', entityId: 'pay_1' })).toBe(1);
  });

  it('ignores refunded payments, other events and payments that are not ours', async () => {
    await startPayment();
    await webhook('payment.failed');
    payment = { ...payment, status: 'refunded', amount_refunded: 13200 };
    await webhook();
    payment = { ...payment, status: 'captured', amount_refunded: 0 };
    rzp.orders.fetch.mockResolvedValue({ id: 'order_1', amount: 13200, notes: [] });
    await webhook();
    expect(await Order.countDocuments()).toBe(0);
    expect(await AuditLog.countDocuments()).toBe(0);
  });
});

describe('wallet top-ups', () => {
  it('credits the wallet when the customer closed the page', async () => {
    const user = await makeUser({ walletBalance: 10 });
    topUp(user);
    expect((await webhook()).status).toBe(200);
    expect(await balance(user)).toBe(510);
  });

  it('credits once when both report at once, and both succeed', async () => {
    const user = await makeUser({ walletBalance: 0 });
    const browser = topUp(user);
    const results = await Promise.all([webhook(), browser(), webhook(), browser()]);
    expect(results.map((r) => r.status)).toEqual([200, 200, 200, 200]);
    expect(await balance(user)).toBe(500);
    expect(await WalletTransaction.countDocuments()).toBe(1);
    expect((await browser()).body.walletBalance).toBe(500);
  });

  it('asks Razorpay to retry after a failure, and the retry credits it', async () => {
    const user = await makeUser({ walletBalance: 0 });
    topUp(user);
    const broken = vi.spyOn(User, 'findByIdAndUpdate').mockRejectedValue(new Error('database went away'));
    expect((await webhook()).status).toBe(500);
    broken.mockRestore();
    expect(await WalletTransaction.countDocuments()).toBe(0);
    expect((await webhook()).status).toBe(200);
    expect(await balance(user)).toBe(500);
  });
});
