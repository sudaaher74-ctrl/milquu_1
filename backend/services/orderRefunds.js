// Giving money back for an order, and cancelling one. The admin's Refunds
// screen, cancelling (by an admin or the customer) and a failed delivery all
// go through here, so an order can never be refunded twice between them.

import Order from '../models/Order.js';
import OrderRefund from '../models/OrderRefund.js';
import Product from '../models/Product.js';
import User from '../models/User.js';
import WalletTransaction from '../models/WalletTransaction.js';
import { razorpayClient, isGatewayConfigured } from '../utils/razorpay.js';
import { recordAudit } from '../utils/audit.js';
import { notifyCustomer } from '../utils/notifyCustomer.js';
import logger from '../utils/logger.js';
import { roundMoney } from './financialService.js';

/** A refusal with the status code and message to show. */
export class RefundError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

/** What was paid for an order and has not been given back yet. */
export const refundableAmount = (order) => {
  const paid = order.isPaid ? order.totalPrice : order.creditPaidAmount;
  return roundMoney(Math.max(0, (paid || 0) - (order.refundedAmount || 0)));
};

/**
 * Pure validator for order refund eligibility and remaining refundable amount.
 */
export const validateOrderRefund = ({ order, amount, method }) => {
  if (!order) return { ok: false, message: 'Order not found' };
  const numAmount = roundMoney(amount);
  if (!numAmount || numAmount <= 0) {
    return { ok: false, message: 'Refund amount must be greater than ₹0' };
  }

  const paidAmount = order.isPaid
    ? roundMoney(order.totalPrice || 0)
    : roundMoney(order.creditPaidAmount || 0);

  if (paidAmount <= 0) {
    return { ok: false, message: 'Only paid or partially paid orders can be refunded' };
  }

  const alreadyRefunded = roundMoney(order.refundedAmount || 0);
  const maxRefundable = refundableAmount(order);

  if (numAmount > maxRefundable) {
    return {
      ok: false,
      message: `Refund ₹${numAmount} exceeds remaining refundable balance (₹${maxRefundable})`
    };
  }

  if (method === 'Wallet Credit' && !order.user) {
    return { ok: false, message: 'Customer has no registered account for Wallet Credit. Use Cash/UPI Adjustment or Razorpay.' };
  }

  if (method === 'Razorpay' && !order.razorpayPaymentId) {
    return { ok: false, message: 'This order was not paid via Razorpay. Use Wallet Credit instead.' };
  }

  return { ok: true, numAmount, paidAmount, alreadyRefunded, maxRefundable };
};

/** Move the money and record it. Throws RefundError when it cannot. */
export const refundOrder = async ({ order, amount, method, reason, req }) => {
  const check = validateOrderRefund({ order, amount, method });
  if (!check.ok) throw new RefundError(400, check.message);
  const { numAmount, paidAmount, alreadyRefunded } = check;

  if (method === 'Razorpay' && !isGatewayConfigured()) {
    throw new RefundError(400, 'Razorpay gateway keys are not configured on this server.');
  }

  // Claim the amount on the order before any money moves, and only if nobody
  // else has refunded it since it was read. Two clicks cannot both pay out.
  const nextRefundedTotal = roundMoney(alreadyRefunded + numAmount);
  const previous = { refundedAmount: order.refundedAmount || 0, refundStatus: order.refundStatus || 'None' };
  const claimed = await Order.findOneAndUpdate(
    { _id: order._id, refundedAmount: order.refundedAmount ? order.refundedAmount : { $in: [0, null] } },
    { $set: { refundedAmount: nextRefundedTotal, refundStatus: nextRefundedTotal >= paidAmount ? 'Full' : 'Partial' } }
  );
  if (!claimed) {
    throw new RefundError(409, 'This order was just refunded. Reload the page to see the latest amount.');
  }
  const releaseClaim = () => Order.updateOne({ _id: order._id, refundedAmount: nextRefundedTotal }, { $set: previous });

  let razorpayRefundId;
  if (method === 'Razorpay') {
    try {
      const rzpRefund = await razorpayClient().payments.refund(order.razorpayPaymentId, {
        amount: Math.round(numAmount * 100),
        notes: { orderId: String(order._id), reason }
      });
      razorpayRefundId = rzpRefund.id;
    } catch (error) {
      await releaseClaim();
      throw new Error(error?.error?.description || error?.message || 'Razorpay refused the refund');
    }
  }

  if (method === 'Wallet Credit') {
    let credited = null;
    try {
      credited = await User.findByIdAndUpdate(
        order.user,
        { $inc: { walletBalance: numAmount } },
        { returnDocument: 'after' }
      );
      if (credited) {
        await WalletTransaction.create({
          user: order.user,
          amount: numAmount,
          type: 'credit',
          description: `Order Refund (#${String(order._id).slice(-6)}): ${reason}`,
          balanceAfter: credited.walletBalance,
          performedBy: req?.user?._id
        });
      }
    } catch (error) {
      // Never leave a credit that the wallet history does not show.
      if (credited) await User.updateOne({ _id: order.user }, { $inc: { walletBalance: -numAmount } });
      await releaseClaim();
      throw error;
    }
    if (!credited) {
      await releaseClaim();
      throw new RefundError(404, 'Customer user account not found');
    }
  }

  const refund = await OrderRefund.create({
    order: order._id,
    user: order.user || undefined,
    customerName: order.name || order.customerName || 'Customer',
    amount: numAmount,
    method,
    reason,
    razorpayPaymentId: order.razorpayPaymentId || undefined,
    razorpayRefundId,
    status: 'Completed',
    processedBy: req?.user?._id
  });

  await recordAudit(req, {
    action: 'order.refund',
    entity: 'OrderRefund',
    entityId: refund._id,
    summary: `Refunded ₹${numAmount} via ${method} for Order #${String(order._id).slice(-6)} (${reason})`,
    meta: { orderId: String(order._id), amount: numAmount, method, razorpayRefundId }
  });

  if (order.user) {
    const customer = await User.findById(order.user).select('name email').lean();
    const where = method === 'Wallet Credit'
      ? 'It is in your Milquu wallet now.'
      : method === 'Razorpay'
        ? 'It goes back to the account you paid from, usually within 5–7 working days.'
        : 'It is being paid to you by cash or UPI.';
    notifyCustomer(customer, 'Your Milquu refund', `we have refunded ₹${numAmount} for order #${String(order._id).slice(-6)}. ${where}`);
  }

  return refund;
};

/** Put a cancelled order's items back on the shelf, at the cost they left at. */
const restock = async (order) => {
  for (const item of order.orderItems || []) {
    if (!item.product) continue;
    const value = item.cogs || 0;
    await Product.updateOne({ _id: item.product }, {
      $inc: { stock: item.qty, currentStockQty: item.qty, currentStockValue: value, stockValue: value },
      ...(value > 0
        ? { $push: { stockBatches: { $each: [{ qty: item.qty, costPerUnit: value / item.qty }], $position: 0 } } }
        : {})
    });
  }
};

/** Close an undelivered order so it leaves the round. Null if it is past that. */
const markCancelled = (order, reason) => Order.findOneAndUpdate(
  { _id: order._id, isDelivered: false, deliveryStatus: { $nin: ['Cancelled', 'Delivered'] } },
  { $set: { deliveryStatus: 'Cancelled', cancelledAt: new Date(), cancelReason: reason } },
  { returnDocument: 'after' }
);

/**
 * An order refunded in full before it was delivered is not going out. One the
 * driver already failed keeps saying so.
 */
export const closeIfFullyRefunded = async (orderId, reason) => {
  const order = await Order.findById(orderId);
  if (order?.refundStatus !== 'Full' || order.deliveryStatus === 'Failed') return;
  const cancelled = await markCancelled(order, reason);
  if (cancelled) await restock(cancelled);
};

/**
 * Cancel an undelivered order and give back whatever was paid, the way it was
 * paid: Razorpay payments to Razorpay, everything else to the wallet. If the
 * refund fails the order is put back as it was, so nobody is left cancelled
 * and out of pocket.
 *
 * @returns {Promise<{order, refund, manualRefund}>} manualRefund is an amount
 *   that has to be handed back by hand, because there is no account to credit.
 */
export const cancelOrder = async ({ order, reason, req }) => {
  if (order.orderSource === 'POS') {
    throw new RefundError(400, 'Shop bills are changed from Shop POS, not cancelled here.');
  }
  const cancelled = await markCancelled(order, reason);
  if (!cancelled) {
    throw new RefundError(409, order.isDelivered
      ? 'This order has already been delivered. Use a refund instead.'
      : 'This order is already cancelled.');
  }

  const due = refundableAmount(cancelled);
  const method = cancelled.razorpayPaymentId ? 'Razorpay' : cancelled.user ? 'Wallet Credit' : null;
  let refund = null;
  if (due > 0 && method) {
    try {
      refund = await refundOrder({ order: cancelled, amount: due, method, reason, req });
    } catch (error) {
      await Order.updateOne(
        { _id: order._id, deliveryStatus: 'Cancelled' },
        { $set: { deliveryStatus: order.deliveryStatus || 'Pending' }, $unset: { cancelledAt: 1, cancelReason: 1 } }
      );
      throw error;
    }
  }

  // A failed delivery's milk already left the dairy; it does not come back.
  if (order.deliveryStatus !== 'Failed') await restock(cancelled);

  await recordAudit(req, {
    action: 'order.cancel',
    entity: 'Order',
    entityId: order._id,
    summary: `Cancelled Order #${String(order._id).slice(-6)} for ${order.name || 'a customer'} (${reason})`
      + (refund ? `, refunded ₹${refund.amount} via ${refund.method}` : ''),
    meta: { orderId: String(order._id), refunded: refund?.amount || 0 }
  });

  return {
    order: await Order.findById(order._id),
    refund,
    manualRefund: refund ? 0 : due
  };
};

/**
 * A paid order the driver could not deliver goes back to the customer's wallet.
 * Orders without an account stay in Refunds for an admin. Never throws: the
 * driver's report must be saved either way, and the order stays refundable.
 */
export const refundFailedDelivery = async (order, req) => {
  const due = refundableAmount(order);
  if (!due || !order.user) return null;
  try {
    return await refundOrder({
      order, amount: due, method: 'Wallet Credit', reason: 'Could not be delivered', req
    });
  } catch (error) {
    logger.error(`[refund] failed delivery ${order._id} was not refunded: ${error.message}`);
    return null;
  }
};
