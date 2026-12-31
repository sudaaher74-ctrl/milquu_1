// Every rupee that came in or went out over a period, from the records that
// already exist. The shop day book and the Daily Check both read this.

import Order from '../models/Order.js';
import KhataPayment from '../models/KhataPayment.js';
import WalletTransaction from '../models/WalletTransaction.js';
import WithdrawalRequest from '../models/WithdrawalRequest.js';
import OrderRefund from '../models/OrderRefund.js';
import Expense from '../models/Expense.js';
import VendorPayment from '../models/VendorPayment.js';
import FinancierTransaction from '../models/FinancierTransaction.js';
import { roundMoney } from './financialService.js';

/** Note money received from a credit customer. */
export const recordKhataPayment = ({ orders = [], bill, amount, method, name, user, req }) => {
  const value = roundMoney(amount);
  if (value <= 0) return null;
  return KhataPayment.create({
    customerName: name || bill?.customerName || orders[0]?.name || 'Customer',
    user: user || bill?.user || orders[0]?.user || undefined,
    amount: value, method: method || 'Cash', bill: bill?._id, billNumber: bill?.billNumber,
    orders: orders.map((o) => o._id || o), by: req?.user?.name
  });
};

/** Cash, UPI, Card, Bank, Razorpay or Other, from however it was typed. */
export const channelOf = (method) => {
  const m = String(method || 'Cash').toLowerCase();
  if (m.includes('razorpay') || m === 'online') return 'Razorpay';
  if (m.includes('cash') || m === 'cod') return 'Cash';
  if (m.includes('upi')) return 'UPI';
  if (m.includes('card')) return 'Card';
  if (m.includes('bank') || m.includes('cheque') || m.includes('neft')) return 'Bank';
  return 'Other';
};

const notCancelled = { orderStatus: { $ne: 'Cancelled' }, deliveryStatus: { $ne: 'Cancelled' } };

/** Money received over the shop counter: cash sales, and credit customers paying. */
export const shopCollections = async (start, end) => {
  const within = { $gte: start, $lt: end };
  const [sales, payments, settled] = await Promise.all([
    Order.find({ orderSource: 'POS', isPaid: true, paymentMethod: { $ne: 'Credit' }, createdAt: within, ...notCancelled })
      .populate('user', 'name phone').lean(),
    KhataPayment.find({ date: within }).lean(),
    Order.find({ orderSource: 'POS', isPaid: true, paymentMethod: 'Credit', creditSettledAt: within, ...notCancelled })
      .populate('user', 'name phone').lean()
  ]);
  // Settled before payments were recorded on their own: read them off the bills
  const recorded = new Set((await KhataPayment.distinct('orders', { orders: { $in: settled.map((o) => o._id) } })).map(String));
  const asSale = (o, type, method, time) => ({
    _id: o._id, type, customerName: o.name || o.user?.name || 'Walk-in Customer', phone: o.phone || o.user?.phone || '',
    amount: roundMoney(o.totalPrice), paymentMethod: method || 'Cash', time, itemsCount: o.orderItems?.length || 1,
    itemsSummary: (o.orderItems || []).map((i) => `${i.qty}x ${i.name}`).join(', ')
  });
  return [
    ...sales.map((o) => asSale(o, 'Counter Sale', o.paymentMethod, o.createdAt)),
    ...payments.map((p) => ({
      _id: p._id, type: 'Khata Settlement', customerName: p.customerName, phone: '', amount: p.amount,
      paymentMethod: p.method, time: p.date, billNumber: p.billNumber,
      itemsSummary: p.billNumber ? `Khata Bill ${p.billNumber}` : 'Khata payment'
    })),
    ...settled.filter((o) => !recorded.has(String(o._id)))
      .map((o) => asSale(o, 'Khata Settlement', o.creditSettledMethod, o.creditSettledAt))
  ].sort((a, b) => new Date(b.time) - new Date(a.time));
};

/**
 * All money in (+) and out (−) between two instants. Paying from a wallet is
 * not here: that money came in when the wallet was topped up.
 */
export const moneyBetween = async (start, end) => {
  const within = { $gte: start, $lt: end };
  const [shop, online, wallet, expenses, vendor, repaid, refunds, withdrawals] = await Promise.all([
    shopCollections(start, end),
    Order.find({ orderSource: { $ne: 'POS' }, isPaid: true, paidAt: within, paymentMethod: { $ne: 'Wallet' } })
      .select('name totalPrice razorpayPaymentId').lean(),
    WalletTransaction.find({
      createdAt: within, $or: [{ razorpayPaymentId: { $type: 'string' } }, { performedBy: { $exists: true } }]
    }).populate('user', 'name').lean(),
    Expense.find({ date: within }).lean(),
    VendorPayment.find({ date: within }).lean(),
    FinancierTransaction.find({ date: within, type: 'REPAYMENT' }).lean(),
    OrderRefund.find({ createdAt: within, method: { $ne: 'Wallet Credit' }, status: 'Completed' }).lean(),
    WithdrawalRequest.find({ status: 'Completed', processedAt: within }).populate('user', 'name').lean()
  ]);
  const financed = await FinancierTransaction.find({
    type: 'FINANCED',
    $or: [{ vendorPaymentId: { $in: vendor.map((v) => v._id) } }, { purchaseId: { $in: vendor.map((v) => v.purchaseId).filter(Boolean) } }]
  }).select('vendorPaymentId purchaseId').lean();
  const byFinancier = new Set(financed.flatMap((f) => [f.vendorPaymentId, f.purchaseId]).filter(Boolean).map(String));

  const rows = [];
  const add = (what, who, amount, method) =>
    rows.push({ what, who: who || '', amount: roundMoney(amount), channel: channelOf(method) });

  for (const c of shop) add(c.type === 'Counter Sale' ? 'Shop sale' : 'Credit customer paid', c.customerName, c.amount, c.paymentMethod);
  for (const o of online) add('Online order', o.name, o.totalPrice, o.razorpayPaymentId ? 'Razorpay' : 'Cash');
  for (const t of wallet) {
    if (t.razorpayPaymentId) add('Wallet top-up', t.user?.name, t.amount, 'Razorpay');
    else if (!/^(Refund Withdrawal|Order Refund)/.test(t.description)) {
      const said = /cash/i.test(t.description) ? 'Cash' : /upi/i.test(t.description) ? 'UPI' : 'Not stated';
      add(t.type === 'credit' ? 'Wallet added by admin' : 'Wallet paid back by hand', t.user?.name, t.type === 'credit' ? t.amount : -t.amount, said);
    }
  }
  for (const e of expenses) add('Expense', e.category, -e.amount, e.paymentMethod);
  for (const v of vendor) {
    if (byFinancier.has(String(v._id)) || (v.purchaseId && byFinancier.has(String(v.purchaseId)))) continue;
    add('Paid to vendor', v.supplierName, -v.amount, v.paymentMode);
  }
  for (const f of repaid) add('Paid back to financier', f.financierName, -f.amount, f.paymentMode);
  for (const r of refunds) add('Order refund', r.customerName, -r.amount, r.method === 'Razorpay' ? 'Razorpay' : 'UPI');
  for (const w of withdrawals) add('Wallet withdrawal', w.user?.name, -w.amount, w.refundMethod === 'UPI' ? 'UPI' : 'Bank');
  return rows;
};

/** Totals per channel: { Cash: { in, out, net }, … } */
export const byChannel = (rows) => {
  const totals = {};
  for (const { channel, amount } of rows) {
    const t = totals[channel] ||= { in: 0, out: 0, net: 0 };
    if (amount >= 0) t.in = roundMoney(t.in + amount);
    else t.out = roundMoney(t.out - amount);
    t.net = roundMoney(t.net + amount);
  }
  return totals;
};
