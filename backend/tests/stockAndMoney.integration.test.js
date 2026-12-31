// One stock number and one set of books: whatever happens to a purchase, a
// sale or a payment, the shelf, the drawer and the ledgers must still agree.

import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import express from 'express';
import { connectTestDb, clearTestDb, closeTestDb } from './helpers/db.js';
import { makeUser, makeProduct, makeSubscription } from './helpers/factories.js';
import generateToken from '../utils/generateToken.js';
import { runSubscriptionEngine } from '../cron/subscriptionEngine.js';
import { inProductUnit, moveStock } from '../services/stock.js';
import { priceBasket, priceCrate } from '../services/subscriptionPricing.js';
import { getReconciliationSnapshot } from '../services/financialService.js';
import { istDateKey, istStartOfDay, istTomorrow } from '../utils/ist.js';
import Financier from '../models/Financier.js';
import KhataBill from '../models/KhataBill.js';
import Order from '../models/Order.js';
import Product from '../models/Product.js';
import RecycleBin from '../models/RecycleBin.js';
import StockMovement from '../models/StockMovement.js';

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret-'.padEnd(64, 'x');

const app = express();
app.use(express.json());
for (const [path, file] of Object.entries({
  erp: 'erpRoutes', products: 'productRoutes', orders: 'checkoutRoutes', 'recycle-bin': 'recycleBinRoutes', users: 'userRoutes'
})) app.use(`/api/${path}`, (await import(`../routes/${file}.js`)).default);

let admin, milk;
const send = async (method, path, body, user = admin) => {
  const req = request(app)[method](path);
  if (user) req.set('Authorization', `Bearer ${generateToken(user._id, user.role)}`);
  return req.send(body);
};
const ok = async (...args) => {
  const res = await send(...args);
  expect(res.status, JSON.stringify(res.body)).toBeLessThan(300);
  return res.body;
};
const stock = async (id = milk._id) => (await Product.findById(id)).stock;
const daysAgo = (n) => new Date(istStartOfDay().getTime() - n * 864e5 + 6 * 36e5);
const purchase = (over = {}) => ({
  supplierName: 'Farm', productName: milk.name, category: 'Raw Milk', quantity: 30, rate: 55, unit: 'Litre',
  status: 'Paid', date: istDateKey(new Date()), ...over
});
const shopSale = (over = {}, item = {}) => ({
  orderSource: 'POS', name: 'Shop Buyer', paymentMethod: 'Cash',
  orderItems: [{ product: String(milk._id), name: milk.name, qty: 2, price: 66, unit: '1 Litre', ...item }], ...over
});
const today = async () => ok('get', '/api/erp/daily-check');
// Test customers start with wallet money that has no history
const problems = async () => (await today()).problems.filter((p) => !p.title.startsWith('Wallets differ'));
const milkRow = async () => (await today()).stock.find((r) => r.name === milk.name);

beforeAll(() => connectTestDb({ transactions: true }), 120000);
afterAll(closeTestDb);
beforeEach(async () => {
  await clearTestDb();
  admin = await makeUser({ role: 'superadmin', name: 'Owner' });
  milk = await makeProduct({ name: 'Cow Milk (Pouch)', price: 66, planPrice: null, unit: '1 Litre', stock: 0, currentStockQty: 0 });
});

describe('units', () => {
  it.each([
    [2, '500 ml', '1 Litre', 1], [3, 'Litre', '1 Litre', 3], [2, 'Kg', '500g', 4], [1, '250g', '1 kg', 0.25],
    [5, 'Units', '1 kg', 5], [4, undefined, '1 Litre', 4], [1, '1 L', '1 L', 1]
  ])('%s × %s of a %s product is %s', (qty, from, to, expected) => {
    expect(inProductUnit(qty, from, to)).toBe(expected);
  });
});

describe('stock', () => {
  it('follows purchases, shop sales, half litres and wastage', async () => {
    await ok('post', '/api/erp/purchases', purchase());
    await ok('post', '/api/erp/orders', shopSale());
    await ok('post', '/api/erp/orders', shopSale({}, { qty: 3, unit: '500 ml', price: 33 }));
    await ok('post', '/api/erp/wastages', { productName: milk.name, quantity: 1, unit: 'Litre', reason: 'Spilt', lossValue: 55 });
    expect(await stock()).toBe(25.5);
    expect(await milkRow()).toMatchObject({ opening: 0, bought: 30, shop: 3.5, wasted: 1, left: 25.5 });
  });

  it('corrects itself when a shop entry is edited, deleted and restored', async () => {
    await ok('post', '/api/erp/purchases', purchase());
    const sale = await ok('post', '/api/erp/orders', shopSale({ paymentMethod: 'Credit' }));
    await ok('put', `/api/erp/orders/${sale._id}`, { qty: 5, price: 66 });
    expect(await stock()).toBe(25);
    await ok('delete', `/api/erp/orders/${sale._id}`);
    expect(await stock()).toBe(30);
    await ok('post', `/api/recycle-bin/${(await RecycleBin.findOne())._id}/restore`);
    expect(await stock()).toBe(25);
  });

  it('is not changed by marking a purchase paid', async () => {
    const bought = await ok('post', '/api/erp/purchases', purchase({ status: 'Pending' }));
    await ok('put', `/api/erp/purchases/${bought._id}`, purchase({ status: 'Paid' }));
    expect(await stock()).toBe(30);
    expect(await StockMovement.countDocuments()).toBe(1);
  });

  it('survives many sales at once', async () => {
    await ok('post', '/api/erp/purchases', purchase());
    await Promise.all(Array.from({ length: 6 }, () => ok('post', '/api/erp/orders', shopSale({}, { qty: 1 }))));
    expect(await stock()).toBe(24);
    const total = (await StockMovement.find()).reduce((sum, m) => sum + m.qty, 0);
    expect(total).toBe(24);
  });

  it('a count sets the shelf, and an entry made late for an earlier day does not disturb it', async () => {
    await ok('post', '/api/erp/purchases', purchase());
    expect((await ok('post', '/api/erp/stock/count', { product: milk._id, counted: 28 })).difference).toBe(-2);
    expect(await stock()).toBe(28);
    await ok('post', '/api/erp/orders', shopSale({ entryDate: istDateKey(daysAgo(1)) }));
    expect(await stock()).toBe(28);
    expect(await milkRow()).toMatchObject({ opening: -2, left: 28, difference: 0 });
  });

  it('a form cannot set stock behind the record, and a typed change is recorded', async () => {
    await ok('put', `/api/products/${milk._id}`, { price: 68, currentStockQty: 99, stockBatches: [] });
    expect(await stock()).toBe(0);
    await ok('put', `/api/products/${milk._id}`, { stock: 12 });
    expect(await stock()).toBe(12);
    expect(await StockMovement.findOne()).toMatchObject({ type: 'correction', qty: 12 });
  });

  it('a product on a plan cannot be deleted; any other can be brought back', async () => {
    const buyer = await makeUser();
    const plan = await makeSubscription(buyer, milk, { price: 66 });
    expect((await send('delete', `/api/products/${milk._id}`)).status).toBe(409);
    await plan.deleteOne();
    await ok('delete', `/api/products/${milk._id}`);
    await ok('post', `/api/recycle-bin/${(await RecycleBin.findOne())._id}/restore`);
    expect((await Product.findById(milk._id)).name).toBe(milk.name);
  });
});

describe('adding a deleted product again', () => {
  const add = (over = {}) => ok('post', '/api/products', { name: 'Cow Milk (Pouch)', category: 'milk', price: 68, unit: '1 Litre', stock: 0, ...over });

  it('takes back its ID, so its plans connect and tonight takes stock', async () => {
    await ok('delete', `/api/products/${milk._id}`);
    const buyer = await makeUser();
    await makeSubscription(buyer, milk, { price: 66, quantity: 1 });
    expect((await problems())[0].title).toMatch(/deleted/);
    expect((await add({ stock: 5, dailyLimit: 40 }))._id).toBe(String(milk._id));
    expect(await problems()).toEqual([]);
    expect((await today()).buy.rows[0]).toMatchObject({ plans: 1 });
    expect(await runSubscriptionEngine()).toMatchObject({ ordered: 1, errors: 0 });
    expect((await Order.findOne()).orderItems[0]).toMatchObject({ name: 'Cow Milk (Pouch)', price: 66, stockQty: 1 });
    expect(await stock()).toBe(4);
  });

  it('gets a new ID when the name differs or the old one is in use', async () => {
    await ok('delete', `/api/products/${milk._id}`);
    expect((await add({ name: 'Cow Milk' }))._id).not.toBe(String(milk._id));
    await add();
    expect((await add())._id).not.toBe(String(milk._id));
    expect(await Product.countDocuments()).toBe(3);
  });
});

describe('selling online', () => {
  const cart = (quantity) => ({
    name: 'Asha', phone: '9820098200', deliverySlot: 'Morning', paymentMethod: 'COD',
    shippingAddress: { address: '12 Dairy Lane', city: 'Panvel' }, items: [{ product: String(milk._id), quantity }]
  });
  const shown = async () => (await ok('get', '/api/products', undefined, null)).find((p) => p.name === milk.name);

  it('milk with a daily limit sells up to it, after plans and earlier orders', async () => {
    const buyer = await makeUser();
    await makeSubscription(buyer, milk, { price: 66, startDate: daysAgo(3) });
    await Product.updateOne({ _id: milk._id }, { dailyLimit: 5 });
    expect(await shown()).toMatchObject({ stock: 3 });
    expect((await send('post', '/api/orders/checkout', cart(4), buyer)).status).toBe(400);
    await ok('post', '/api/orders/checkout', cart(3), buyer);
    expect((await shown()).stock).toBe(0);
    // Tomorrow's orders are still to be bought, and are not missing from today's shelf
    expect(await milkRow()).toMatchObject({ left: 0 });
    expect((await problems())).toEqual([]);
  });

  it('purchase prices, profit and shelf figures reach staff only', async () => {
    const figures = /purchasePrice|marginPercentage|dailyLimit|onHand|tockValue|stockBatches|tockQty|ogs"|grossProfit/;
    const buyer = await makeUser({ walletBalance: 1000 });
    await Product.updateOne({ _id: milk._id }, { purchasePrice: 55, dailyLimit: 5 });
    await makeSubscription(buyer, milk, { price: 66 });
    const placed = await ok('post', '/api/orders/checkout', cart(1), buyer);
    const replies = [
      placed,
      await ok('get', '/api/products', undefined, null),
      await ok('get', '/api/products', undefined, buyer),
      await ok('get', `/api/products/${milk._id}`, undefined, null),
      await ok('get', '/api/users/orders', undefined, buyer),
      await ok('get', '/api/users/subscriptions', undefined, buyer)
    ];
    for (const reply of replies) {
      expect(JSON.stringify(reply)).toContain(milk.name);
      expect(JSON.stringify(reply)).not.toMatch(figures);
    }
    for (const user of [null, buyer]) expect((await send('get', '/api/products?all=1', undefined, user)).status).toBe(401);
    expect((await ok('get', '/api/products')).find((p) => p.name === milk.name)).toMatchObject({ purchasePrice: 55, dailyLimit: 5, onHand: expect.any(Number) });
  });

  it('a shop-only product is sold at the counter but never online', async () => {
    const buyer = await makeUser({ walletBalance: 1000 });
    const plan = await makeSubscription(buyer, milk, { price: 66, quantity: 1 });
    await moveStock({ productId: milk._id, qty: 10, type: 'correction' });
    await ok('put', `/api/products/${milk._id}`, { shopOnly: true });
    expect(await shown()).toBeUndefined();
    expect((await ok('get', '/api/products?all=1')).find((p) => p.name === milk.name)).toMatchObject({ onHand: 10, shopOnly: true });
    const order = await send('post', '/api/orders/checkout', cart(1), buyer);
    expect([order.status, order.body.message]).toEqual([400, expect.stringMatching(/only in our shop/)]);
    const items = [{ product: String(milk._id), quantity: 1 }];
    await expect(priceCrate(items, { milkOnly: true })).rejects.toThrow(/only in our shop/);
    // Already paid, or already on their plan
    expect((await priceBasket(items)).total).toBeGreaterThan(0);
    expect((await priceCrate(items, { milkOnly: true, keep: [String(plan.items[0].product)] })).dailyTotal).toBeGreaterThan(0);
    await ok('post', '/api/erp/orders', shopSale({}, { quantity: 2 }));
    expect(await stock()).toBe(8);
    expect(await runSubscriptionEngine()).toMatchObject({ ordered: 1, errors: 0 });
  });

  it('without a limit it sells from the shelf', async () => {
    await moveStock({ productId: milk._id, qty: 2, type: 'correction' });
    expect((await shown()).stock).toBe(2);
    expect((await send('post', '/api/orders/checkout', cart(3), await makeUser())).status).toBe(400);
  });

  it('the nightly run charges for a deleted product as before, and takes stock when it can', async () => {
    const one = await makeUser();
    const two = await makeUser();
    await makeSubscription(one, milk, { price: 66, quantity: 1 });
    const gone = await makeProduct({ name: 'Old Milk' });
    await makeSubscription(two, gone, { price: 60, quantity: 1 });
    await gone.deleteOne();
    expect(await runSubscriptionEngine()).toMatchObject({ ordered: 2, errors: 0 });
    expect(await runSubscriptionEngine()).toMatchObject({ ordered: 0, alreadyProcessed: 2 });
    expect(await stock()).toBe(-1);
    expect((await StockMovement.find()).map((m) => [m.source, m.qty])).toEqual([['Plan', -1]]);
    expect((await problems()).map((p) => p.title)).toEqual(['1 plan(s) use a product that was deleted']);
  });

  it('tells how much milk to buy: plans, orders and the usual shop sale', async () => {
    const buyer = await makeUser();
    await makeSubscription(buyer, milk, { price: 66, quantity: 1 });
    for (const week of [1, 2, 3, 4]) {
      await ok('post', '/api/erp/orders', shopSale({ entryDate: istDateKey(new Date(istTomorrow().getTime() - week * 7 * 864e5)) }, { qty: 20 }));
    }
    await Product.updateOne({ _id: milk._id }, { stock: 4, currentStockQty: 4 });
    const { buy } = await today();
    expect(buy.rows).toEqual([expect.objectContaining({ plans: 1, online: 0, shop: 20, onShelf: 4, buy: 17 })]);
  });
});

describe('money', () => {
  it('lowering a purchase corrects the vendor and the financier khata', async () => {
    const fin = await Financier.create({ name: 'Uncle' });
    const bought = await ok('post', '/api/erp/purchases', purchase({ rate: 56, paidByFinancier: true, financierId: fin._id }));
    expect((await Financier.findById(fin._id)).currentOutstanding).toBe(1680);
    await ok('put', `/api/erp/purchases/${bought._id}`, purchase({ rate: 55, paidByFinancier: true, financierId: fin._id }));
    expect((await Financier.findById(fin._id)).currentOutstanding).toBe(1650);
    expect((await getReconciliationSnapshot()).financier).toMatchObject({ status: 'Matched', discrepancies: [] });
  });

  it('a purchase missing from the khata can be matched, once', async () => {
    const fin = await Financier.create({ name: 'Uncle' });
    const bought = await ok('post', '/api/erp/purchases', purchase({ paidByFinancier: false }));
    const [problem] = (await problems());
    expect(problem).toMatchObject({ matchPurchase: bought._id, difference: 1650 });
    await ok('post', `/api/erp/purchases/${bought._id}/match-financier`);
    await ok('post', `/api/erp/purchases/${bought._id}/match-financier`);
    expect((await Financier.findById(fin._id)).currentOutstanding).toBe(1650);
    expect((await problems())).toEqual([]);
  });

  it('part-paying a bill clears only the oldest entries it covers', async () => {
    const entries = [];
    for (const n of [3, 2, 1]) {
      entries.push(await ok('post', '/api/erp/orders', shopSale({ paymentMethod: 'Credit', entryDate: istDateKey(daysAgo(n)) }, { qty: 1, price: 100 })));
    }
    const bill = await KhataBill.create({
      billNumber: 'BILL-1', customerName: 'Shop Buyer', guestId: 'guest_Shop Buyer', totalAmount: 300,
      startDate: daysAgo(3), endDate: daysAgo(1), orders: entries.map((e) => e._id)
    });
    const settle = (amount) => send('post', `/api/erp/credit-bills/${bill._id}/settle`, { amount, paymentMethod: 'UPI' });
    expect((await settle(500)).status).toBe(400);
    expect((await settle(150)).status).toBe(200);
    const state = async () => (await Order.find().sort({ createdAt: 1 })).map((o) => [o.isPaid, o.creditPaidAmount]);
    expect(await state()).toEqual([[true, 100], [false, 50], [false, 0]]);
    expect((await today()).totals.creditDue).toBe(150);
    expect((await settle(150)).status).toBe(200);
    expect((await settle(150)).status).toBe(409);
    expect((await today()).money.channels.UPI).toEqual({ in: 300, out: 0, net: 300 });
    expect((await ok('get', '/api/erp/pos/summary')).summary).toMatchObject({ upiCollected: 300, totalCollected: 300 });
  });

  it('works out the cash that should be in the drawer, and keeps the count', async () => {
    await ok('post', '/api/erp/orders', shopSale());
    await ok('post', '/api/erp/expenses', { category: 'Fuel', description: 'Petrol', amount: 50, paymentMethod: 'Cash' });
    await ok('post', '/api/erp/purchases', purchase({ quantity: 1, paidByFinancier: false, paymentMode: 'Cash' }));
    expect((await today()).money.drawer).toMatchObject({ opening: 0, expected: 27, counted: null });
    expect(await ok('post', '/api/erp/cash/count', { counted: 20 })).toMatchObject({ expected: 27, difference: -7 });
    expect((await today()).money.drawer.counted).toBe(20);
    const tomorrow = await ok('get', `/api/erp/daily-check?date=${istDateKey(istTomorrow())}`);
    expect(tomorrow.money.drawer).toMatchObject({ opening: 20, expected: 20 });
  });

  it('counter staff cannot see it', async () => {
    const staff = await makeUser({ role: 'staff' });
    expect((await send('get', '/api/erp/daily-check', undefined, staff)).status).toBe(403);
    expect((await send('post', '/api/erp/cash/count', { counted: 1 }, staff)).status).toBe(403);
  });
});
