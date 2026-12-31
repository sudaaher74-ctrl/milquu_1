// One day's goods and money on one page: what should be on the shelf and in
// the drawer, what to buy tomorrow, and anything that does not add up.

import CashCount from '../models/CashCount.js';
import Order from '../models/Order.js';
import Product from '../models/Product.js';
import Purchase from '../models/Purchase.js';
import StockMovement from '../models/StockMovement.js';
import Subscription from '../models/Subscription.js';
import { istDateKey, istStartOfDay, istTomorrow } from '../utils/ist.js';
import { bookedFor } from './availability.js';
import { byChannel, moneyBetween } from './dayMoney.js';
import { getReconciliationSnapshot, roundMoney } from './financialService.js';
import { inProductUnit, roundQty } from './stock.js';

const DAY = 24 * 60 * 60 * 1000;

/** How much of each product was on the shelf at `end`, from today's stock backwards. */
const shelfAt = async (end, products) => {
  const later = await StockMovement.aggregate([
    { $match: { date: { $gte: end } } }, { $group: { _id: '$product', qty: { $sum: '$qty' } } }
  ]);
  const after = new Map(later.map((r) => [String(r._id), r.qty]));
  return new Map(products.map((p) => [String(p._id), roundQty((p.stock || 0) - (after.get(String(p._id)) || 0))]));
};

/** What should be on the shelf right now, before tomorrow's orders leave. */
export const shelfNow = async (product) => (await shelfAt(istTomorrow(), [product])).get(String(product._id));

const COLUMN = { Shop: 'shop', Website: 'online', App: 'online', Plan: 'plans' };

const stockFor = async (start, end, products) => {
  const [closing, moves] = await Promise.all([
    shelfAt(end, products),
    StockMovement.find({ date: { $gte: start, $lt: end } }).lean()
  ]);
  const rows = new Map(products.map((p) => [String(p._id), {
    product: p._id, name: p.name, unit: p.unit, category: p.category, dailyLimit: p.dailyLimit ?? null,
    opening: 0, bought: 0, shop: 0, online: 0, plans: 0, wasted: 0, corrected: 0, difference: 0,
    counted: null, left: closing.get(String(p._id))
  }]));
  for (const m of moves) {
    const row = rows.get(String(m.product));
    if (!row) continue;
    if (m.type === 'purchase') row.bought += m.qty;
    else if (m.type === 'wastage') row.wasted -= m.qty;
    else if (m.type === 'sale') row[COLUMN[m.source] || 'shop'] -= m.qty;
    else if (m.type === 'count') {
      row.difference += m.qty;
      if (m.counted != null) row.counted = m.counted;
    } else row.corrected += m.qty;
  }
  return [...rows.values()].map((r) => {
    for (const k of ['bought', 'shop', 'online', 'plans', 'wasted', 'corrected', 'difference']) r[k] = roundQty(r[k]);
    r.opening = roundQty(r.left - r.bought + r.shop + r.online + r.plans + r.wasted - r.corrected - r.difference);
    return r;
  });
};

/**
 * What to order from the vendor for `day`: plans, online orders, and the usual
 * shop sale on that weekday (the average of the last four, so a quiet Sunday
 * is not bought for like a Friday), less what is already on the shelf.
 */
const toBuyFor = async (day, products) => {
  const weeks = [1, 2, 3, 4].map((n) => istStartOfDay(new Date(day.getTime() - n * 7 * DAY)));
  const [{ ordered, planned }, shopOrders, shelf] = await Promise.all([
    bookedFor(day, products),
    Order.find({
      orderSource: 'POS', deliveryStatus: { $ne: 'Cancelled' },
      $or: weeks.map((w) => ({ createdAt: { $gte: w, $lt: istTomorrow(w) } }))
    }).select('orderItems createdAt').lean(),
    shelfAt(day, products)
  ]);
  const byId = new Map(products.map((p) => [String(p._id), p]));
  const milk = products.filter((p) => p.category === 'milk');
  const shop = new Map();
  let unmatched = 0;
  for (const order of shopOrders) {
    for (const i of order.orderItems || []) {
      const product = byId.get(String(i.product));
      const unit = i.unit || (/500\s*ml/i.test(i.name || '') ? '500 ml' : product?.unit || '1 Litre');
      if (product) shop.set(String(product._id), (shop.get(String(product._id)) || 0) + inProductUnit(i.qty, unit, product.unit));
      else unmatched += inProductUnit(i.qty, unit, '1 Litre');
    }
  }
  return {
    date: istDateKey(day),
    // Shop milk sold under a product that has since been deleted
    unmatchedShop: Math.ceil(unmatched / weeks.length),
    rows: milk.map((p) => {
      const id = String(p._id);
      const row = {
        product: p._id, name: p.name, unit: p.unit, plans: planned.get(id) || 0, online: ordered.get(id) || 0,
        shop: Math.ceil((shop.get(id) || 0) / weeks.length), onShelf: Math.max(0, shelf.get(id) || 0)
      };
      row.buy = roundQty(Math.max(0, row.plans + row.online + row.shop - row.onShelf));
      return row;
    }).filter((r) => r.plans || r.online || r.shop)
  };
};

/** Cash that should be in the drawer: the last count, plus what moved since. */
export const drawerFor = async (start, end) => {
  const last = await CashCount.findOne({ day: { $lt: start } }).sort({ day: -1 }).lean();
  const from = last ? istTomorrow(last.day) : start;
  const cash = byChannel(await moneyBetween(from, end)).Cash?.net || 0;
  const today = await CashCount.findOne({ day: start }).lean();
  return {
    opening: last?.counted || 0, openingDate: last ? istDateKey(last.day) : null,
    expected: roundMoney((last?.counted || 0) + cash),
    counted: today?.counted ?? null
  };
};

/** Records that disagree with each other, in plain words. */
const findProblems = async (products, shelf) => {
  const [books, plans, oldOrders] = await Promise.all([
    getReconciliationSnapshot(),
    Subscription.find({ status: { $in: ['Active', 'Paused'] } }).select('name items').lean(),
    Order.find({
      orderSource: { $ne: 'POS' }, isDelivered: false, deliveryStatus: { $nin: ['Cancelled', 'Failed', 'Delivered'] },
      scheduledDeliveryDate: { $lt: istStartOfDay() }
    }).select('name totalPrice isPaid scheduledDeliveryDate').lean()
  ]);
  const ids = new Set(products.map((p) => String(p._id)));
  const problems = [];

  const broken = plans.filter((plan) => (plan.items || []).some((i) => !ids.has(String(i.product))));
  if (broken.length) {
    problems.push({
      title: `${broken.length} plan(s) use a product that was deleted`,
      detail: `${broken.map((p) => (p.name || '').trim()).join(', ')}. Add the product back, or change these plans.`,
      link: '/admin/subscriptions'
    });
  }
  if (books.wallet.status !== 'Matched') {
    problems.push({
      title: `Wallets differ from their history by ₹${Math.abs(books.wallet.difference)}`,
      detail: `Wallets hold ₹${books.wallet.actualAmount}; the history adds up to ₹${books.wallet.expectedAmount}.`,
      link: '/admin/payments'
    });
  }
  const purchases = new Map((await Purchase.find({
    poNumber: { $in: books.financier.discrepancies.map((d) => d.reference) }
  }).select('poNumber').lean()).map((p) => [p.poNumber, p._id]));
  for (const d of books.financier.discrepancies) {
    problems.push({
      title: `${d.reference}: purchase ₹${d.purchaseAmount}, financier khata ₹${d.financedAmount}`,
      detail: d.difference > 0
        ? `₹${d.difference} is not in the khata. Match it only if the financier paid it.`
        : `The khata says ₹${-d.difference} too much.`,
      date: d.date, matchPurchase: purchases.get(d.reference), difference: d.difference, link: '/admin/purchases'
    });
  }
  for (const o of oldOrders) {
    problems.push({
      title: `${o.name || 'A customer'}: ₹${o.totalPrice} order is still waiting`,
      detail: `Due ${istDateKey(o.scheduledDeliveryDate)}. Mark it delivered, or cancel it${o.isPaid ? ' to give the money back' : ''}.`,
      link: '/admin/orders'
    });
  }
  for (const p of products) {
    const left = shelf.get(String(p._id));
    if (left < 0) {
      problems.push({
        title: `${p.name} is ${-left} below zero`,
        detail: 'More was sold than was bought. A purchase is missing, or a sale was entered twice.',
        link: '/admin/purchases'
      });
    }
  }
  return {
    problems,
    totals: {
      wallets: books.wallet.actualAmount, creditDue: books.receivables.totalReceivables,
      creditOverdue: books.receivables.overdueReceivables, financierDue: books.financier.financierOutstanding
    }
  };
};

export const getDailyCheck = async (date) => {
  const start = istStartOfDay(date);
  const end = istTomorrow(start);
  const products = await Product.find().lean();
  const [stock, money, drawer, buy, shelf] = await Promise.all([
    stockFor(start, end, products), moneyBetween(start, end), drawerFor(start, end),
    toBuyFor(istTomorrow(), products), shelfAt(istTomorrow(), products)
  ]);
  return {
    date: istDateKey(start), isToday: start.getTime() === istStartOfDay().getTime(),
    stock, money: { rows: money, channels: byChannel(money), drawer }, buy, ...await findProblems(products, shelf)
  };
};
