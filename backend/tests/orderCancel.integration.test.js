// Paying from the wallet, cancelling, refunding and failed deliveries: after
// every one of them the wallet, its history and the order must agree. Real
// routes and database; only calls out to Razorpay are stubbed.

import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest';
import request from 'supertest';
import express from 'express';
import { connectTestDb, clearTestDb, closeTestDb } from './helpers/db.js';
import { makeUser, makeProduct } from './helpers/factories.js';
import generateToken from '../utils/generateToken.js';
import DeliveryStaff from '../models/DeliveryStaff.js';
import Order from '../models/Order.js';
import OrderRefund from '../models/OrderRefund.js';
import Product from '../models/Product.js';
import User from '../models/User.js';
import { getReconciliationSnapshot } from '../services/financialService.js';
import { creditTopUp } from '../services/razorpayPayments.js';
import { istStartOfDay, istTomorrow } from '../utils/ist.js';

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret-'.padEnd(64, 'x');
process.env.RAZORPAY_KEY_ID = 'rzp_test_key';
process.env.RAZORPAY_KEY_SECRET = 'rzp_test_secret';

const refund = vi.fn();
const createRzpOrder = vi.fn();
vi.mock('../utils/razorpay.js', async (importOriginal) => ({
  ...(await importOriginal()),
  razorpayClient: () => ({ payments: { refund }, orders: { create: createRzpOrder } })
}));

const app = express();
app.use(express.json());
for (const [path, file] of Object.entries({
  admin: 'adminRoutes', erp: 'erpRoutes', users: 'userRoutes', orders: 'checkoutRoutes',
  delivery: 'deliveryRoutes', payment: 'paymentRoutes'
})) app.use(`/api/${path}`, (await import(`../routes/${file}.js`)).default);

const send = (method, path, user, body = {}, role = user?.role) => {
  const req = request(app)[method](path);
  if (user) req.set('Authorization', `Bearer ${generateToken(user._id, role)}`);
  return req.send(body);
};
const balance = async (user) => (await User.findById(user._id)).walletBalance;
const expectWalletToAdd = async () => expect((await getReconciliationSnapshot()).wallet.status).toBe('Matched');

let admin, customer, paneer, dayAfter;

const cart = (quantity = 2, product = paneer) => ({
  name: 'Asha', phone: '9820098200', deliverySlot: 'Morning', paymentMethod: 'WALLET',
  shippingAddress: { address: '12 Dairy Lane', city: 'Panvel' },
  items: [{ product: String(product._id), quantity }]
});
const walletOrder = async (quantity) => {
  const res = await send('post', '/api/orders/checkout', customer, cart(quantity));
  expect(res.status).toBe(201);
  // Two days out, so the 9 pm cut-off never depends on when the tests run.
  return Order.findByIdAndUpdate(res.body._id, { scheduledDeliveryDate: dayAfter }, { returnDocument: 'after' });
};

beforeAll(() => connectTestDb({ transactions: true }), 120000);
afterAll(closeTestDb);
beforeEach(async () => {
  await clearTestDb();
  vi.clearAllMocks();
  refund.mockResolvedValue({ id: 'rfnd_1' });
  dayAfter = istTomorrow(istTomorrow());
  admin = await User.create({ name: 'Boss', email: 'boss@example.com', password: 'password1', role: 'admin' });
  customer = await makeUser({ walletBalance: 0 });
  await creditTopUp({ userId: customer._id, paymentId: 'pay_top', amountPaise: 100000 });
  paneer = await makeProduct({
    name: 'Soft Paneer', category: 'by-products', price: 100, planPrice: undefined, stock: 5, currentStockQty: 5,
    stockBatches: [{ qty: 5, costPerUnit: 60 }], currentStockValue: 300, stockValue: 300
  });
});

describe('paying for a website cart from the wallet', () => {
  it('buys products other than milk', async () => {
    const order = await walletOrder(2);
    expect(order).toMatchObject({ paymentMethod: 'Wallet', isPaid: true, totalPrice: 200, orderSource: 'Website' });
    expect(String(order.user)).toBe(String(customer._id));
    expect(await balance(customer)).toBe(800);
    await expectWalletToAdd();
  });

  it('refuses guests and short wallets, and takes nothing', async () => {
    expect((await send('post', '/api/orders/checkout', null, cart())).status).toBe(401);
    const poor = await makeUser({ walletBalance: 50 });
    expect((await send('post', '/api/orders/checkout', poor, cart())).status).toBe(402);
    expect(await balance(poor)).toBe(50);
    expect(await Order.countDocuments()).toBe(0);
  });

  it('cannot spend the same money twice', async () => {
    const thin = await makeUser({ walletBalance: 250 });
    const both = await Promise.all([1, 2].map(() => send('post', '/api/orders/checkout', thin, cart(2))));
    expect(both.map((r) => r.status).sort()).toEqual([201, 402]);
    expect(await balance(thin)).toBe(50);
  });

  it('gives the money back when the order cannot be saved', async () => {
    const create = vi.spyOn(Order, 'create').mockRejectedValueOnce(new Error('disk full'));
    expect((await send('post', '/api/orders/checkout', customer, cart())).status).toBe(500);
    create.mockRestore();
    expect(await balance(customer)).toBe(1000);
    await expectWalletToAdd();
  });
});

describe('sold-out products', () => {
  it('are refused everywhere before any money moves', async () => {
    await Product.updateOne({ _id: paneer._id }, { stock: 1 });
    const items = cart(2).items;
    const tries = await Promise.all([
      send('post', '/api/orders/checkout', customer, cart(2)),
      send('post', '/api/orders/checkout', null, { ...cart(2), paymentMethod: 'COD' }),
      send('post', '/api/payment/orders', null, { items })
    ]);
    expect(tries.map((r) => r.status)).toEqual([400, 400, 400]);
    expect(tries[0].body.message).toContain('Only 1 of Soft Paneer left');
    expect(createRzpOrder).not.toHaveBeenCalled();
    expect(await balance(customer)).toBe(1000);
  });
});

describe('cancelling', () => {
  it('refunds the wallet once, restocks, and leaves the order off the round', async () => {
    const order = await walletOrder(2);
    expect((await Product.findById(paneer._id)).stock).toBe(3);

    const path = `/api/users/orders/${order._id}/cancel`;
    const both = await Promise.all([send('post', path, customer), send('post', path, customer)]);
    expect(both.map((r) => r.status).sort()).toEqual([200, 409]);

    expect(await balance(customer)).toBe(1000);
    expect(await Order.findById(order._id)).toMatchObject({ deliveryStatus: 'Cancelled', refundStatus: 'Full' });
    expect(await Product.findById(paneer._id)).toMatchObject({ stock: 5, currentStockQty: 5, currentStockValue: 300 });
    expect((await send('put', `/api/erp/orders/${order._id}/assign`, admin, { staffId: String(admin._id) })).status).toBe(409);
    await expectWalletToAdd();
  });

  it('is closed to other customers and after the cut-off', async () => {
    const order = await walletOrder(1);
    const path = `/api/users/orders/${order._id}/cancel`;
    expect((await send('post', path, await makeUser())).status).toBe(404);
    await Order.updateOne({ _id: order._id }, { scheduledDeliveryDate: istStartOfDay() });
    expect((await send('post', path, customer)).status).toBe(409);
    expect(await balance(customer)).toBe(900);
  });

  it('sends Razorpay money back to Razorpay, and undoes the cancel if that fails', async () => {
    const order = await walletOrder(1);
    await Order.updateOne({ _id: order._id }, { paymentMethod: 'ONLINE', razorpayPaymentId: 'pay_9' });
    const cancel = () => send('post', `/api/admin/orders/${order._id}/cancel`, admin, { reason: 'Customer asked' });

    refund.mockRejectedValueOnce(new Error('gateway down'));
    expect((await cancel()).status).toBe(500);
    expect(await Order.findById(order._id)).toMatchObject({ deliveryStatus: 'Pending', refundedAmount: 0 });

    expect((await cancel()).status).toBe(200);
    expect(refund).toHaveBeenLastCalledWith('pay_9', expect.objectContaining({ amount: 10000 }));
    expect(await balance(customer)).toBe(900);
  });

  it('needs an admin', async () => {
    const order = await walletOrder(1);
    const staff = await User.create({ name: 'S', email: 's@example.com', password: 'password1', role: 'staff' });
    expect((await send('post', `/api/admin/orders/${order._id}/cancel`, staff, { reason: 'x' })).status).toBe(403);
  });
});

describe('deliveries that do not happen', () => {
  let driver, order;
  beforeEach(async () => {
    driver = await DeliveryStaff.create({ staffId: 'D1', name: 'Ravi', phone: '9820000001', email: 'r@d.com', password: 'password1', area: 'Panvel' });
    order = await walletOrder(1);
    await Order.updateOne({ _id: order._id }, { deliveryStaff: driver._id, scheduledDeliveryDate: istStartOfDay() });
  });
  const report = (what) => send('put', `/api/delivery/orders/${order._id}/${what}`, driver, { reason: 'Gate locked' }, 'delivery');
  const round = async () => (await send('get', '/api/delivery/my-deliveries', driver, {}, 'delivery')).body.length;

  it('are refunded once, and cannot then be delivered', async () => {
    expect((await report('fail')).status).toBe(200);
    await report('fail');
    expect(await balance(customer)).toBe(1000);
    expect(await OrderRefund.countDocuments()).toBe(1);
    expect((await report('deliver')).status).toBe(409);
    expect(await round()).toBe(0);
    await expectWalletToAdd();
  });

  it('leave the round when an admin refunds them in full', async () => {
    expect(await round()).toBe(1);
    const res = await send('post', '/api/admin/refunds/orders', admin, { orderId: order._id, amount: 100, method: 'Wallet Credit', reason: 'Spoiled' });
    expect(res.status).toBe(201);
    expect(await round()).toBe(0);
    expect((await Order.findById(order._id)).deliveryStatus).toBe('Cancelled');
  });
});

describe('customers’ money cannot be lost by accident', () => {
  it('blocks deleting or repricing a paid order until it is refunded', async () => {
    const order = await walletOrder(1);
    const path = `/api/erp/orders/${order._id}`;
    expect((await send('put', path, admin, { totalPrice: 10 })).status).toBe(409);
    expect((await send('delete', path, admin)).status).toBe(409);
    await send('post', `/api/admin/orders/${order._id}/cancel`, admin, { reason: 'Test' });
    expect((await send('delete', path, admin)).status).toBe(200);
  });

  it('blocks deleting a customer who still has a balance', async () => {
    const res = await send('delete', `/api/admin/customers/${customer._id}`, admin);
    expect(res.status).toBe(409);
    expect(res.body.message).toContain('₹1000');
    expect(await User.exists({ _id: customer._id })).toBeTruthy();
  });

  it('counts every wallet in what is owed, including staff accounts', async () => {
    await creditTopUp({ userId: admin._id, paymentId: 'pay_admin', amountPaise: 50000 });
    expect((await send('get', '/api/admin/wallets/summary', admin)).body.totalWalletLiability).toBe(1500);
  });
});

describe('refunds the admin pays by hand', () => {
  it('closes the order without touching the wallet, and cannot be paid again', async () => {
    const order = await walletOrder(1);
    const record = () => send('post', '/api/admin/refunds/orders', admin, {
      orderId: order._id, amount: 100, method: 'Cash/UPI Adjustment', reason: 'Paid by UPI'
    });
    expect((await record()).status).toBe(201);
    expect(await Order.findById(order._id)).toMatchObject({ refundStatus: 'Full', deliveryStatus: 'Cancelled' });
    expect((await record()).status).toBe(400);
    expect((await send('post', `/api/admin/orders/${order._id}/cancel`, admin, { reason: 'x' })).status).toBe(409);
    expect(await balance(customer)).toBe(900);
    await expectWalletToAdd();
  });

  it('takes wallet money paid back by hand off the balance, and never below zero', async () => {
    const payOut = (amount) => send('post', '/api/admin/wallets/transaction', admin, {
      userId: customer._id, amount, type: 'debit', description: 'Paid back by UPI'
    });
    expect((await payOut(400)).body.walletBalance).toBe(600);
    expect((await payOut(601)).status).toBe(400);
    expect(await balance(customer)).toBe(600);
    await expectWalletToAdd();
  });
});
