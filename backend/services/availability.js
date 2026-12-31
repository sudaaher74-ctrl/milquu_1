// How much of a product customers can still order online.

import Order from '../models/Order.js';
import Subscription from '../models/Subscription.js';
import SubscriptionDelivery from '../models/SubscriptionDelivery.js';
import Product from '../models/Product.js';
import { istStartOfDay, istTomorrow } from '../utils/ist.js';
import { isDeliveryDay } from '../utils/rhythm.js';
import { deliveryDateFor } from './razorpayPayments.js';
import { inProductUnit, roundQty } from './stock.js';

/** Active plans that deliver on `day` and have no order for it yet. */
export const plansStillDue = async (day) => {
  const plans = (await Subscription.find({ status: 'Active' }).lean()).filter((plan) => isDeliveryDay(plan, day));
  if (!plans.length) return [];
  const handled = await SubscriptionDelivery.distinct('subscription', {
    deliveryDate: istStartOfDay(day), subscription: { $in: plans.map((plan) => plan._id) }
  });
  const done = new Set(handled.map(String));
  return plans.filter((plan) => !done.has(String(plan._id)));
};

const addItem = (totals, products, id, qty, unit, name) => {
  const product = products.get(String(id));
  if (!product) return;
  const from = unit || (/500\s*ml/i.test(name || '') ? '500 ml' : product.unit);
  totals.set(String(id), roundQty((totals.get(String(id)) || 0) + inProductUnit(qty, from, product.unit)));
};

/** What is promised online for `day`, per product: orders placed, and plans to come. */
export const bookedFor = async (day, productList) => {
  const products = new Map((productList || await Product.find().select('unit').lean()).map((p) => [String(p._id), p]));
  const [orders, plans] = await Promise.all([
    Order.find({
      orderSource: { $ne: 'POS' },
      deliveryStatus: { $nin: ['Cancelled', 'Failed'] },
      scheduledDeliveryDate: { $gte: istStartOfDay(day), $lt: istTomorrow(day) }
    }).select('orderItems').lean(),
    plansStillDue(day)
  ]);
  const ordered = new Map();
  const planned = new Map();
  for (const order of orders) for (const i of order.orderItems || []) addItem(ordered, products, i.product, i.qty, i.unit, i.name);
  for (const plan of plans) for (const i of plan.items || []) addItem(planned, products, i.product, i.quantity || 1, i.unit);
  return { ordered, planned, plans };
};

/** Product id → how much is left to order online. */
export const sellableOnline = async (products, day = deliveryDateFor('Morning')) => {
  const limited = products.filter((p) => p.dailyLimit != null);
  const booked = limited.length ? await bookedFor(day, products) : null;
  return new Map(products.map((p) => {
    const id = String(p._id);
    const left = p.dailyLimit != null
      ? p.dailyLimit - (booked.ordered.get(id) || 0) - (booked.planned.get(id) || 0)
      : p.stock || 0;
    return [id, Math.max(0, roundQty(left))];
  }));
};
