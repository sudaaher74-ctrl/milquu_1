// Recording a Razorpay payment, exactly once.
//
// Two things report the same payment: the customer's browser, and Razorpay's
// webhook. Either can arrive first, both can arrive together, and the browser
// may never arrive at all. Everything that records a payment goes through here.

import mongoose from 'mongoose';
import Order from '../models/Order.js';
import PendingCheckout from '../models/PendingCheckout.js';
import User from '../models/User.js';
import WalletTransaction from '../models/WalletTransaction.js';
import { toRupees } from '../utils/money.js';
import { istStartOfDay, istTomorrow, istHour, isLockedForChanges } from '../utils/ist.js';
import { firstDeliveryDate } from '../config/launch.js';

const EVENING_CUTOFF_HOUR_IST = 15; // today 5–7 pm, order before 3 pm
const SLOT_WINDOWS = { Morning: '4:00 AM – 7:00 AM', Evening: '5:00 PM – 7:00 PM' };
const LOCK_MS = 60 * 1000;

/** The other caller is still writing this payment's order. Try again shortly. */
export class PaymentBusyError extends Error {}

/**
 * The delivery date for a slot, decided here in IST rather than by the browser.
 * A morning order placed after the 9 pm cut-off goes out the morning after next,
 * which is the date the slot picker shows.
 */
export const deliveryDateFor = (slot, now = new Date()) => {
  const date = nextRoundFor(slot, now);
  const launch = firstDeliveryDate();
  return date < launch ? launch : date;
};

const nextRoundFor = (slot, now) => {
  if (slot === 'Evening') {
    return istHour(now) < EVENING_CUTOFF_HOUR_IST ? istStartOfDay(now) : istTomorrow(now);
  }
  const tomorrow = istTomorrow(now);
  return isLockedForChanges(tomorrow, now) ? istTomorrow(tomorrow) : tomorrow;
};

/**
 * Write a website order. `payment` is set only once the money is proven.
 * @param {{name, phone, user, items, totalPaise, shippingAddress, deliverySlot}} checkout
 * @param {{orderId, paymentId, signature}} [payment] a proven Razorpay payment
 * @param {{fromWallet: boolean}} [options] already paid out of the wallet
 */
export const createWebOrder = (checkout, payment, { fromWallet = false } = {}) => Order.create({
  user: checkout.user,
  name: checkout.name,
  phone: checkout.phone,
  orderItems: checkout.items.map((item) => ({
    name: item.name,
    qty: item.quantity,
    image: item.image || '/img/categories/logo.png',
    price: item.price,
    unit: item.unit,
    product: item.product
  })),
  shippingAddress: {
    address: checkout.shippingAddress.address,
    city: checkout.shippingAddress.city,
    postalCode: checkout.shippingAddress.postalCode || '',
    country: 'India'
  },
  paymentMethod: fromWallet ? 'Wallet' : payment ? 'ONLINE' : 'COD',
  paymentStatus: payment || fromWallet ? 'PAID' : 'PENDING',
  razorpayOrderId: payment?.orderId,
  razorpayPaymentId: payment?.paymentId,
  razorpaySignature: payment?.signature,
  paymentResult: payment ? { id: payment.paymentId, status: 'paid', update_time: new Date().toISOString() } : undefined,
  taxPrice: 0,
  totalPrice: toRupees(checkout.totalPaise),
  isPaid: Boolean(payment || fromWallet),
  paidAt: payment || fromWallet ? new Date() : undefined,
  isDelivered: false,
  deliverySlot: checkout.deliverySlot,
  scheduledDeliveryDate: deliveryDateFor(checkout.deliverySlot),
  scheduledDeliveryWindow: SLOT_WINDOWS[checkout.deliverySlot],
  orderSource: 'Website'
});

/**
 * Turn a paid, saved checkout into an order. Returns the existing order if the
 * other caller got there first.
 */
export const recordSavedCheckout = async (payment, { waitMs = 5000 } = {}) => {
  const paidOrder = () => Order.findOne({ razorpayPaymentId: payment.paymentId });
  const deadline = Date.now() + waitMs;

  for (;;) {
    const existing = await paidOrder();
    if (existing) return { order: existing, created: false };

    const checkout = await PendingCheckout.findOneAndUpdate(
      {
        razorpayOrderId: payment.orderId,
        $or: [{ lockedAt: null }, { lockedAt: { $lt: new Date(Date.now() - LOCK_MS) } }]
      },
      { $set: { lockedAt: new Date() } },
      { returnDocument: 'after' }
    );
    if (checkout) {
      try {
        // The lock may have been freed by a caller that finished in between.
        const done = await paidOrder();
        if (done) return { order: done, created: false };
        return { order: await createWebOrder(checkout, payment), created: true };
      } finally {
        await PendingCheckout.updateOne({ _id: checkout._id }, { $set: { lockedAt: null } });
      }
    }
    if (Date.now() >= deadline) throw new PaymentBusyError('This payment is still being recorded');
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
};

/**
 * Credit a wallet top-up. Returns null when there is no such customer.
 * The unique index on razorpayPaymentId decides which of two callers credits it.
 */
export const creditTopUp = async ({ userId, paymentId, amountPaise }) => {
  const description = `Customer Recharge (Razorpay: ${paymentId})`;
  const existing = () => WalletTransaction.findOne({
    // The description covers top-ups credited before razorpayPaymentId existed.
    $or: [{ razorpayPaymentId: paymentId }, { description }]
  });

  const already = await existing();
  if (already) return { transaction: already, created: false };

  const amount = amountPaise / 100;
  // The record and the money move together or not at all: a record without the
  // money would make every retry think the customer had been paid.
  const credit = async (session) => {
    const user = await User.findById(userId).select('walletBalance').session(session);
    if (!user) return null;
    const [transaction] = await WalletTransaction.create([{
      user: user._id,
      amount,
      type: 'credit',
      description,
      balanceAfter: user.walletBalance || 0,
      razorpayPaymentId: paymentId
    }], { session });
    const credited = await User.findByIdAndUpdate(
      user._id,
      { $inc: { walletBalance: amount } },
      { returnDocument: 'after', session }
    );
    transaction.balanceAfter = credited.walletBalance;
    await transaction.save({ session });
    return { transaction, created: true };
  };

  try {
    return await mongoose.connection.transaction(credit);
  } catch (error) {
    if (error?.code === 11000) return { transaction: await existing(), created: false };
    // A database on its own (not a replica set) has no transactions.
    if (error?.code !== 20) throw error;
  }
  try {
    return await credit(null);
  } catch (error) {
    if (error?.code === 11000) return { transaction: await existing(), created: false };
    throw error;
  }
};
