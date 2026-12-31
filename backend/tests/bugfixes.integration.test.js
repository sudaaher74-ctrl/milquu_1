// Regressions found in the December 2026 bug check, each driven through the
// real routes against a real database.

import { describe, it, expect, beforeAll, beforeEach, afterAll, afterEach, vi } from 'vitest';
import request from 'supertest';
import express from 'express';
import { connectTestDb, clearTestDb, closeTestDb } from './helpers/db.js';
import { makeUser, makeProduct } from './helpers/factories.js';
import generateToken from '../utils/generateToken.js';
import { istDateKey, istStartOfDay } from '../utils/ist.js';
import User from '../models/User.js';
import Order from '../models/Order.js';
import OrderRefund from '../models/OrderRefund.js';
import Product from '../models/Product.js';
import KhataBill from '../models/KhataBill.js';
import WalletTransaction from '../models/WalletTransaction.js';

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret-'.padEnd(64, 'x');

vi.mock('../middleware/rateLimiters.js', () => {
  const pass = (req, res, next) => next();
  return { apiLimiter: pass, globalLimiter: pass, authLimiter: pass };
});

const app = express();
app.use(express.json());
let admin;
const send = (method, url, body, user = admin) => {
  const call = request(app)[method](url);
  if (user) call.set('Authorization', `Bearer ${generateToken(user._id, user.role)}`);
  return body ? call.send(body) : call;
};

beforeAll(async () => {
  for (const [path, file] of [
    ['/api/users', 'userRoutes'], ['/api/admin', 'adminRoutes'], ['/api/erp', 'erpRoutes'],
    ['/api/orders', 'checkoutRoutes'], ['/api/recycle-bin', 'recycleBinRoutes']
  ]) app.use(path, (await import(`../routes/${file}.js`)).default);
  await connectTestDb();
}, 120000);
afterAll(closeTestDb);
beforeEach(async () => {
  await clearTestDb();
  admin = await makeUser({ role: 'admin', name: 'Admin' });
});
afterEach(() => vi.useRealTimers());

/** Freeze only the clock, so the database driver's timers keep running. */
const at = (iso) => vi.useFakeTimers({ now: new Date(iso), toFake: ['Date'] });

const paidOrder = (user) => Order.create({
  user: user._id, name: user.name, orderItems: [{ name: 'Milk', qty: 1, price: 100 }],
  paymentMethod: 'Wallet', totalPrice: 100, isPaid: true, orderSource: 'App'
});

describe('refunding an order to the wallet', () => {
  it('credits once and records it', async () => {
    const customer = await makeUser({ walletBalance: 0 });
    const order = await paidOrder(customer);
    const res = await send('post', '/api/admin/refunds/orders', { orderId: order._id, amount: 100, reason: 'Spoiled' });

    expect(res.body.message).toMatch(/processed/);
    expect(res.status).toBe(201);
    expect((await User.findById(customer._id)).walletBalance).toBe(100);
    expect(await WalletTransaction.countDocuments({ user: customer._id, type: 'credit' })).toBe(1);
    expect((await Order.findById(order._id)).refundStatus).toBe('Full');
  });

  it('pays once when two refunds arrive together', async () => {
    const customer = await makeUser({ walletBalance: 0 });
    const order = await paidOrder(customer);
    const body = { orderId: order._id, amount: 100, reason: 'Spoiled' };
    const results = await Promise.all([
      send('post', '/api/admin/refunds/orders', body), send('post', '/api/admin/refunds/orders', body)
    ]);

    expect(results.filter((r) => r.status === 201)).toHaveLength(1);
    expect((await User.findById(customer._id)).walletBalance).toBe(100);
    expect(await OrderRefund.countDocuments()).toBe(1);
  });

  it('leaves the order refundable when the customer account is gone', async () => {
    const customer = await makeUser();
    const order = await paidOrder(customer);
    await User.deleteOne({ _id: customer._id });
    const res = await send('post', '/api/admin/refunds/orders', { orderId: order._id, amount: 100, reason: 'Spoiled' });

    expect(res.status).toBe(404);
    expect((await Order.findById(order._id)).refundedAmount).toBe(0);
  });
});

describe('the 9 pm cut-off', () => {
  const cod = (product) => ({
    name: 'Asha', phone: '9820098200', items: [{ product: String(product._id), quantity: 1 }],
    shippingAddress: { address: '12 Dairy Lane', city: 'Panvel' }, paymentMethod: 'COD', deliverySlot: 'Morning'
  });

  it.each([
    ['2026-12-26T20:30:00+05:30', '2026-12-27'],
    ['2026-12-26T21:30:00+05:30', '2026-12-28'],
    ['2026-12-26T23:30:00+05:30', '2026-12-28']
  ])('a cash order at %s is delivered on %s', async (now, day) => {
    const product = await makeProduct();
    at(now);
    const res = await send('post', '/api/orders/checkout', cod(product), null);
    expect(res.status).toBe(201);
    expect(istDateKey(new Date(res.body.scheduledDeliveryDate))).toBe(day);
  });

  it.each([
    ['2026-12-26T20:30:00+05:30', '2026-12-27'],
    ['2026-12-26T21:30:00+05:30', '2026-12-28']
  ])('a plan created at %s starts on %s', async (now, day) => {
    const product = await makeProduct();
    const customer = await makeUser();
    at(now);
    const res = await send('post', '/api/users/subscriptions', { items: [{ product: String(product._id), quantity: 1 }] }, customer);
    expect(res.status).toBe(201);
    expect(istDateKey(new Date(res.body.startDate))).toBe(day);
  });
});

describe('milk purchases and stock', () => {
  it('adding, editing and deleting one each move the stock by exactly that much', async () => {
    const product = await makeProduct({ stock: 50, currentStockQty: 50 });
    const body = { supplierName: 'Farm', productName: product.name, category: 'Milk', quantity: 20, rate: 40, unit: 'Litre', date: istStartOfDay() };
    const created = await send('post', '/api/erp/purchases', body);
    expect(created.status).toBe(201);
    expect((await Product.findById(product._id)).stock).toBe(70);
    expect((await send('put', `/api/erp/purchases/${created.body._id}`, { ...body, quantity: 25 })).status).toBe(200);
    expect((await Product.findById(product._id)).stock).toBe(75);
    expect((await send('delete', `/api/erp/purchases/${created.body._id}`)).status).toBe(200);
    expect((await Product.findById(product._id)).stock).toBe(50);
  });
});

describe('admin pages', () => {
  it('loads the shop daybook', async () => {
    const res = await send('get', '/api/erp/pos/summary');
    expect(res.body.date).toBe(istDateKey());
    expect(res.status).toBe(200);
  });

  it('takes a deleted entry off its bill', async () => {
    const customer = await makeUser();
    const order = await paidOrder(customer);
    const { insertedId } = await KhataBill.collection.insertOne({ billNumber: 'B1', orders: [order._id] });
    await Order.updateOne({ _id: order._id }, { khataBill: insertedId, orderSource: 'POS' });
    expect((await send('delete', `/api/erp/orders/${order._id}`)).status).toBe(200);
    expect((await KhataBill.collection.findOne({ _id: insertedId })).orders).toHaveLength(0);
  });

  it('searches the recycle bin for text with brackets', async () => {
    expect((await send('get', '/api/recycle-bin?search=(1L')).status).toBe(200);
  });

  it('audits purchases and overdue bills correctly', async () => {
    const body = { supplierName: 'Farm', productName: 'Cow Milk', category: 'Milk', quantity: 10, rate: 55, unit: 'Litre', date: istStartOfDay() };
    expect((await send('post', '/api/erp/purchases', body)).status).toBe(201);
    const bill = { name: 'Shop', orderItems: [{ name: 'Milk', qty: 1, price: 66 }], paymentMethod: 'Credit', totalPrice: 66, isPaid: false, orderSource: 'POS' };
    await Order.create({ ...bill, creditDueDate: new Date(Date.now() - 3600e3) });
    await Order.create({ ...bill, creditDueDate: new Date(Date.now() + 3600e3) });

    const { body: audit } = await send('get', '/api/erp/reconciliation');
    expect(audit.purchases.rowMismatches).toEqual([]);
    expect(audit.receivables.overdueReceivables ?? audit.receivables.overdueAmount).toBe(66);
  });
});
