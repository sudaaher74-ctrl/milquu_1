// Generates tomorrow's delivery from every active subscription, charges it to
// the customer's wallet, and auto-pauses anyone who cannot cover it.
//
// This runs unattended once a night, so the two things that matter most are:
//
//  1. Idempotency. Running twice on the same day must not create two orders or
//     take two debits. A SubscriptionDelivery row, unique on (subscription,
//     deliveryDate), is claimed before any money moves; a second run loses the
//     insert race and skips.
//  2. IST. "Tomorrow" is an Indian calendar day. Reaching for the host's local
//     day on a UTC server delivers milk on the wrong morning.

import path from 'path';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';
import Subscription from '../models/Subscription.js';
import SubscriptionDelivery from '../models/SubscriptionDelivery.js';
import EngineRun from '../models/EngineRun.js';
import Order from '../models/Order.js';
import Product from '../models/Product.js';
import User from '../models/User.js';
import WalletTransaction from '../models/WalletTransaction.js';
import connectDB from '../config/db.js';
import logger from '../utils/logger.js';
import { istStartOfDay, istTomorrow, istDateKey } from '../utils/ist.js';
import { isDeliveryDay } from '../utils/rhythm.js';
import { toPaise, toRupees, sumItemsPaise } from '../utils/money.js';
import { sendEmail } from '../utils/email.js';
import { takeOrderStock } from '../services/stock.js';

/** Cost of one delivery, in integer paise, from the stored item prices. */
const dailyCostPaise = (sub) => {
  const fromItems = sumItemsPaise(sub.items || []);
  if (fromItems > 0) return fromItems;
  // Older subscriptions predate dailyTotal; fall back rather than charge zero.
  if (sub.dailyTotal) return toPaise(sub.dailyTotal);
  if (sub.monthlyTotal) return Math.round(toPaise(sub.monthlyTotal) / 30);
  return 0;
};

const INSUFFICIENT_BALANCE_NOTE = 'Insufficient wallet balance';

/**
 * True when the engine itself paused this plan for a short wallet. Plans paused
 * before `pausedReason` existed are recognised by the refused claim the engine
 * left behind and by having no pause window of their own.
 */
const isAutoPaused = async (sub) => {
  if (sub.pausedReason === 'insufficient_balance') return true;
  if (sub.pauseStartDate || sub.pauseEndDate) return false;
  return Boolean(await SubscriptionDelivery.exists({
    subscription: sub._id,
    status: 'failed',
    note: INSUFFICIENT_BALANCE_NOTE
  }));
};

/**
 * Auto-resume a paused subscription when it is due: its pause window has
 * ended, or it was auto-paused for a short wallet that now covers a delivery
 * (which is what the pause email promises the customer).
 * Returns true if the subscription is deliverable after this.
 */
const resumeIfDue = async (sub, today, costPaise) => {
  if (sub.status !== 'Paused') return sub.status === 'Active';

  // A pause with an end date that has passed resumes on its own.
  if (sub.pauseEndDate && istStartOfDay(sub.pauseEndDate) < today) {
    sub.status = 'Active';
    sub.pauseStartDate = undefined;
    sub.pauseEndDate = undefined;
    sub.pausedReason = undefined;
    await sub.save();
    logger.info(`[engine] auto-resumed subscription ${sub._id}`);
    return true;
  }

  if (costPaise > 0 && await isAutoPaused(sub)) {
    const user = await User.findById(sub.user).select('walletBalance');
    if (user && toPaise(user.walletBalance || 0) >= costPaise) {
      sub.status = 'Active';
      sub.pausedReason = undefined;
      await sub.save();
      logger.info(`[engine] resumed subscription ${sub._id} after a wallet top-up`);
      return true;
    }
  }
  return false;
};

/** Build the order line items, taking names and images from the products. */
const buildOrderItems = async (sub, session) => {
  const ids = (sub.items || []).map((i) => i.product).filter(Boolean);
  const products = await Product.find({ _id: { $in: ids } }).select('name image unit').session(session).lean();
  const byId = new Map(products.map((p) => [String(p._id), p]));

  return (sub.items || []).map((item) => {
    const product = byId.get(String(item.product));
    const baseName = product?.name || item.name || 'Item';
    return {
      name: item.unit === '500 ml' && !baseName.includes('500') ? `${baseName} (500 ml)` : baseName,
      qty: item.quantity || 1,
      image: product?.image || '/placeholder.jpg',
      price: item.price,
      unit: item.unit || product?.unit,
      product: item.product
    };
  });
};

/**
 * Process one subscription for one delivery date.
 * Returns a short result string for the run summary.
 */
const processSubscription = async (sub, deliveryDate, today) => {
  const costPaise = dailyCostPaise(sub);

  const deliverable = await resumeIfDue(sub, today, costPaise);
  if (!deliverable) return 'paused';

  if (!isDeliveryDay(sub, deliveryDate)) return 'not-a-delivery-day';

  if (costPaise <= 0) {
    logger.warn(`[engine] subscription ${sub._id} has no priced items — skipping`);
    return 'no-cost';
  }

  const user = await User.findById(sub.user);
  if (!user) return 'no-user';

  // Commit every financial write together. The transaction callback may be retried,
  // so customer notifications are sent only after a successful commit.
  let remainingPaise;
  let placedOrder;
  try {
    remainingPaise = await mongoose.connection.transaction(async (session) => {
      const [claim] = await SubscriptionDelivery.create([{
        subscription: sub._id, user: sub.user, deliveryDate, amount: toRupees(costPaise)
      }], { session });
      const debited = await User.findOneAndUpdate(
        { _id: user._id, walletBalance: { $gte: toRupees(costPaise) } },
        { $inc: { walletBalance: -toRupees(costPaise) } },
        { session, returnDocument: 'after' }
      );
      if (!debited) {
        await Subscription.updateOne({ _id: sub._id }, {
          $set: { status: 'Paused', pausedReason: 'insufficient_balance' }
        }, { session });
        claim.status = 'failed';
        claim.note = INSUFFICIENT_BALANCE_NOTE;
        await claim.save({ session });
        return null;
      }

      const orderItems = await buildOrderItems(sub, session);
      const [order] = await Order.create([{
        user: sub.user,
        subscription: sub._id,
        name: sub.name || user.name,
        phone: sub.phone || user.phone,
        orderItems,
        shippingAddress: {
          address: sub.deliveryAddress,
          city: 'Navi Mumbai',
          postalCode: '000000',
          country: 'India'
        },
        paymentMethod: 'Wallet',
        paymentStatus: 'PAID',
        taxPrice: 0,
        totalPrice: toRupees(costPaise),
        // Paid from the wallet at generation time — the money has actually moved.
        isPaid: true,
        paidAt: new Date(),
        isDelivered: false,
        deliverySlot: sub.deliverySlot || 'Morning',
        scheduledDeliveryDate: deliveryDate,
        // The subscription's delivery person, so the order shows up in their app.
        deliveryStaff: sub.assignedStaff || undefined,
        orderSource: 'App'
      }], { session });
      await WalletTransaction.create([{
        user: user._id,
        amount: toRupees(costPaise),
        type: 'debit',
        description: `Milk delivery ${istDateKey(deliveryDate)} (subscription)`,
        balanceAfter: debited.walletBalance
      }], { session });
      placedOrder = order;
      claim.status = 'charged';
      claim.order = order._id;
      await claim.save({ session });
      return toPaise(debited.walletBalance);
    });
  } catch (error) {
    if (error.code !== 11000 || !error.keyPattern?.subscription || !error.keyPattern?.deliveryDate) throw error;
    const prior = await SubscriptionDelivery.findOne({ subscription: sub._id, deliveryDate }).lean();
    if (prior?.status === 'charged' || (prior?.status === 'failed' && prior.note === INSUFFICIENT_BALANCE_NOTE)) {
      return 'already-processed';
    }
    throw new Error(`Delivery claim for subscription ${sub._id} on ${istDateKey(deliveryDate)} requires reconciliation`);
  }

  if (placedOrder && remainingPaise !== null) {
    // The customer is charged and the order stands whatever happens here.
    await takeOrderStock(placedOrder).catch((error) =>
      logger.error(`[engine] stock was not updated for order ${placedOrder._id}: ${error.message}`));
  }

  if (remainingPaise === null) {
    const balancePaise = toPaise(user.walletBalance || 0);
    logger.info(
      `[engine] auto-paused subscription ${sub._id}: balance ${toRupees(balancePaise)} < cost ${toRupees(costPaise)}`
    );
    if (user.email) {
      await sendEmail({
        to: user.email,
        subject: 'Your Milquu plan has been paused',
        text: `Hi ${user.name}, your wallet balance (₹${toRupees(balancePaise)}) wasn't enough to cover tomorrow's crate (₹${toRupees(costPaise)}), so your plan is paused rather than delivered on credit. Recharge your wallet and it'll pick back up the next morning.`,
        html: `<p>Hi ${user.name},</p><p>Your wallet balance (₹${toRupees(balancePaise)}) wasn't enough to cover tomorrow's crate (₹${toRupees(costPaise)}), so your plan is paused rather than delivered on credit.</p><p>Recharge your wallet and it'll pick back up the next morning.</p>`
      });
    }
    return 'auto-paused';
  }

  // Low-balance warning. Email is the only channel wired up — SMS/WhatsApp
  // would need a paid provider this project doesn't have. Email is optional
  // at signup, so this is a best-effort nudge, not the primary safety net;
  // the in-app banner and the auto-pause above are what actually protect
  // against delivering on credit.

  if (remainingPaise < costPaise * 3) {
    logger.info(
      `[low balance] ${user.phone} at ₹${toRupees(remainingPaise)} after tonight's charge`
    );
    if (user.email) {
      await sendEmail({
        to: user.email,
        subject: 'Your Milquu wallet is running low',
        text: `Hi ${user.name}, your Milquu wallet balance is ₹${toRupees(remainingPaise)} after tonight's delivery — that's less than three more mornings at your current plan. Recharge soon to avoid a pause.`,
        html: `<p>Hi ${user.name},</p><p>Your Milquu wallet balance is <strong>₹${toRupees(remainingPaise)}</strong> after tonight's delivery — that's less than three more mornings at your current plan.</p><p>Recharge soon to avoid a pause.</p>`
      });
    }
  }

  return 'ordered';
};

/**
 * Run the engine for one delivery date (tomorrow, IST, by default).
 *
 * Subscriptions are streamed with a cursor rather than loaded into an array —
 * at thousands of customers, find() into memory is the thing that falls over
 * first.
 *
 * `only` limits the run to those subscription ids. Every run is recorded, so a
 * missed or failed night can be seen and retried.
 */
export const runSubscriptionEngine = async ({ date, only, batchSize = 200 } = {}) => {
  const deliveryDate = date ? istStartOfDay(date) : istTomorrow();
  const record = (result) => EngineRun.updateOne(
    { deliveryDate }, { $set: { finishedAt: new Date(), ...result } }, { upsert: true }
  );
  try {
    const summary = await runFor(deliveryDate, only, batchSize);
    await record({
      ok: summary.errors === 0,
      summary,
      error: summary.errors ? `${summary.errors} plan(s) could not be processed` : ''
    });
    return summary;
  } catch (error) {
    await record({ ok: false, error: error.message }).catch(() => {});
    throw error;
  }
};

const runFor = async (deliveryDate, only, batchSize) => {
  const today = istStartOfDay();

  logger.info(`[engine] starting run for ${istDateKey(deliveryDate)}`);

  const summary = {
    date: istDateKey(deliveryDate),
    processed: 0,
    ordered: 0,
    autoPaused: 0,
    skipped: 0,
    alreadyProcessed: 0,
    errors: 0
  };

  await SubscriptionDelivery.init();
  const cursor = Subscription.find({ status: { $in: ['Active', 'Paused'] }, ...(only && { _id: { $in: only } }) })
    .batchSize(batchSize)
    .cursor();

  for await (const sub of cursor) {
    summary.processed += 1;
    try {
      const result = await processSubscription(sub, deliveryDate, today);
      if (result === 'ordered') summary.ordered += 1;
      else if (result === 'auto-paused') summary.autoPaused += 1;
      else if (result === 'already-processed') summary.alreadyProcessed += 1;
      else summary.skipped += 1;
    } catch (error) {
      summary.errors += 1;
      // One bad subscription must not stop the round for everyone else.
      logger.error(`[engine] subscription ${sub._id} failed: ${error.message}`);
    }
  }

  logger.info(
    `[engine] finished ${summary.date}: ${summary.ordered} ordered, ${summary.autoPaused} auto-paused, ` +
    `${summary.alreadyProcessed} already done, ${summary.skipped} skipped, ${summary.errors} errors`
  );

  return summary;
};

// Run directly: `node cron/subscriptionEngine.js`. This is the entry point the
// Render cron job uses, and the recovery path if a night is missed.
const thisFile = fileURLToPath(import.meta.url);
const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === thisFile;
if (isDirectRun) {
  const { default: dotenv } = await import('dotenv');
  dotenv.config({ path: path.join(path.dirname(thisFile), '../../.env') });

  try {
    await connectDB();
    const summary = await runSubscriptionEngine();
    logger.info(`[engine] ${JSON.stringify(summary)}`);
    await mongoose.disconnect();
    process.exitCode = summary.errors > 0 ? 1 : 0;
  } catch (error) {
    logger.error(`[engine] run failed: ${error.message}`);
    process.exit(1);
  }
}
