// Every change to a product's stock goes through moveStock, so the number on
// the product and the list of reasons behind it always agree.

import Product from '../models/Product.js';
import StockMovement from '../models/StockMovement.js';
import { istStartOfDay } from '../utils/ist.js';
import { exactCaseInsensitive } from '../utils/regex.js';

export const roundQty = (n) => Math.round((Number(n) || 0) * 1000) / 1000;
const roundValue = (n) => Math.round((Number(n) || 0) * 100) / 100;

/** '500 ml' → 500 ml, '1 kg' → 1000 g, 'Litre' → 1000 ml. Null if not a measure. */
const measure = (unit) => {
  const m = String(unit || '').trim().toLowerCase()
    .match(/^(\d+(?:\.\d+)?)?\s*(ml|millilit(?:re|er)s?|l|lit(?:re|er)s?|ltrs?|kgs?|kilograms?|g|gms?|grams?)\b/);
  if (!m) return null;
  const count = m[1] ? Number(m[1]) : 1;
  const small = /^(ml|milli|g)/.test(m[2]);
  return { kind: /^(ml|milli|l)/.test(m[2]) ? 'volume' : 'weight', size: count * (small ? 1 : 1000) };
};

/** `qty` of `from` counted in the product's unit. Unlike units count one for one. */
export const inProductUnit = (qty, from, productUnit) => {
  const a = measure(from);
  const b = measure(productUnit);
  const factor = a && b && a.kind === b.kind && b.size > 0 ? a.size / b.size : 1;
  return roundQty(qty * factor);
};

export const findProductByName = (name) =>
  String(name || '').trim() ? Product.findOne({ name: exactCaseInsensitive(String(name).trim()) }) : null;

/** The product after `qty` comes in or goes out, and what that quantity cost. */
const applied = (product, qty, { costPerUnit, purchaseId }) => {
  const stock = roundQty((product.stock || 0) + qty);
  let batches = (product.stockBatches || []).map((b) => ({ ...b }));
  let cost = 0;

  if (qty < 0) {
    let left = -qty;
    const take = (batch) => {
      const used = Math.min(batch.qty, left);
      batch.qty = roundQty(batch.qty - used);
      left = roundQty(left - used);
      cost += used * batch.costPerUnit;
    };
    // Undoing a purchase takes back its own batch; a sale takes the oldest.
    if (purchaseId) batches.filter((b) => String(b.purchaseId) === String(purchaseId)).forEach(take);
    for (const batch of batches) if (left > 0) take(batch);
    // Sold before its purchase was entered: use the last known buying price.
    cost += left * (product.purchasePrice || 0);
    batches = batches.filter((b) => b.qty > 0);
  } else {
    // What was already sold ahead of this arrival is not on the shelf.
    const onShelf = Math.min(qty, Math.max(0, stock));
    const batch = { qty: onShelf, costPerUnit: costPerUnit ?? product.purchasePrice ?? 0, date: new Date() };
    if (onShelf > 0 && purchaseId) batches.push({ ...batch, purchaseId });
    else if (onShelf > 0 && batch.costPerUnit > 0) batches.unshift(batch);
  }

  const value = roundValue(batches.reduce((sum, b) => sum + b.qty * b.costPerUnit, 0));
  return {
    cost: roundValue(cost),
    set: { stock, currentStockQty: stock, stockBatches: batches, stockValue: value, currentStockValue: value }
  };
};

/**
 * Add (`qty` > 0) or take (`qty` < 0) stock, in the product's own unit, and
 * record why. Something entered late, for a day before the last shelf count,
 * is already in that count: it goes on its own day and is balanced on the
 * count's day, leaving today's stock as counted.
 *
 * @returns {Promise<{product, cost}|null>} null when the product is gone
 */
export const moveStock = async ({ productId, qty, date = new Date(), costPerUnit, purchaseId, ...reason }) => {
  const amount = roundQty(qty);
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const product = await Product.findById(productId).lean();
    if (!product) return null;
    const entry = { product: product._id, productName: product.name, qty: amount, date, ...reason };
    if (!amount && reason.type !== 'count') return { product, cost: 0 };

    const countedAt = product.stockCountedAt;
    if (countedAt && reason.type !== 'count' && istStartOfDay(new Date(date)) < istStartOfDay(countedAt)) {
      await StockMovement.create([entry, {
        ...entry, type: 'count', qty: -amount, date: countedAt, note: 'Entered late; already in the shelf count'
      }]);
      return { product, cost: roundValue(Math.max(0, -amount) * (product.purchasePrice || 0)) };
    }

    const { set, cost } = applied(product, amount, { costPerUnit, purchaseId });
    if (reason.type === 'count') set.stockCountedAt = date;
    // Only if nobody changed the stock since it was read; otherwise start over.
    const saved = await Product.findOneAndUpdate(
      { _id: product._id, stock: product.stock ?? null, updatedAt: product.updatedAt ?? null },
      { $set: set },
      { returnDocument: 'after' }
    );
    if (saved) {
      await StockMovement.create(entry);
      return { product: saved, cost };
    }
    await new Promise((resolve) => setTimeout(resolve, 5 + Math.random() * 20 * (attempt + 1)));
  }
  throw new Error('Stock is busy. Please try again.');
};

const orderSource = (order) =>
  order.orderSource === 'POS' ? 'Shop' : order.subscription ? 'Plan' : order.orderSource === 'App' ? 'App' : 'Website';

const orderDay = (order) => order.scheduledDeliveryDate || order.createdAt || new Date();

const isHalf = (item) => /500\s*ml/i.test(item.name || '');

/** Take an order's items out of stock and note on the order what was taken. */
export const takeOrderStock = async (order, Model = order.constructor) => {
  const set = {};
  let totalCogs = 0;
  for (const [index, item] of (order.orderItems || []).entries()) {
    if (!item.product) continue;
    const product = await Product.findById(item.product).select('unit').lean();
    if (!product) continue;
    const amount = inProductUnit(item.qty, item.unit || (isHalf(item) ? '500 ml' : product.unit), product.unit);
    const moved = await moveStock({
      productId: item.product, qty: -amount, type: 'sale', source: orderSource(order), date: orderDay(order),
      ref: order._id, note: order.name || ''
    });
    if (!moved) continue;
    item.stockQty = amount;
    item.cogs = moved.cost;
    totalCogs += moved.cost;
    set[`orderItems.${index}.stockQty`] = amount;
    set[`orderItems.${index}.cogs`] = moved.cost;
  }
  order.totalCogs = roundValue(totalCogs);
  order.grossProfit = roundValue((order.totalPrice || 0) - totalCogs);
  await Model.updateOne({ _id: order._id }, { $set: { ...set, totalCogs: order.totalCogs, grossProfit: order.grossProfit } });
};

/**
 * What an item took. Orders older than this record have no figure: online ones
 * took their quantity, and shop milk was never added to stock to begin with.
 */
const takenBy = (order, item) => item.stockQty ?? (order.orderSource === 'POS' ? 0 : item.qty);

/** Put an order's items back, on the day they were to leave. */
export const returnOrderStock = async (order, note) => {
  for (const item of order.orderItems || []) {
    const amount = item.product ? takenBy(order, item) : 0;
    if (!amount) continue;
    await moveStock({
      productId: item.product, qty: amount, costPerUnit: (item.cogs || 0) / amount, type: 'sale',
      source: orderSource(order), date: orderDay(order), ref: order._id, note
    });
  }
};

/** True when removing the order means its goods are still here. */
export const holdsStock = (order) =>
  !['Cancelled', 'Failed'].includes(order.deliveryStatus) && (order.orderSource === 'POS' || !order.isDelivered);
