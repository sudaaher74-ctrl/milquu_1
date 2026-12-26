import Order from '../models/Order.js';
import OrderRefund from '../models/OrderRefund.js';
import User from '../models/User.js';
import WalletTransaction from '../models/WalletTransaction.js';
import { razorpayClient, isGatewayConfigured } from '../utils/razorpay.js';
import { recordAudit } from '../utils/audit.js';
import { roundMoney } from '../services/financialService.js';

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
  const maxRefundable = roundMoney(Math.max(0, paidAmount - alreadyRefunded));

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

/**
 * GET /api/admin/refunds/orders
 * List recent order refunds + refundable paid orders for quick selection.
 */
export const getOrderRefundsData = async (req, res) => {
  try {
    const [refunds, recentPaidOrders] = await Promise.all([
      OrderRefund.find({})
        .populate('user', 'name phone')
        .populate('processedBy', 'name')
        .sort({ createdAt: -1 })
        .limit(100)
        .lean(),
      Order.find({
        $or: [{ isPaid: true }, { creditPaidAmount: { $gt: 0 } }],
        orderStatus: { $ne: 'Cancelled' }
      })
        .populate('user', 'name phone walletBalance')
        .select('user name customerName phone totalPrice creditPaidAmount refundedAmount refundStatus paymentMethod razorpayPaymentId orderSource createdAt isPaid')
        .sort({ createdAt: -1 })
        .limit(100)
        .lean()
    ]);

    const refundableOrders = recentPaidOrders.filter((o) => {
      const paid = o.isPaid ? (o.totalPrice || 0) : (o.creditPaidAmount || 0);
      return paid - (o.refundedAmount || 0) > 0.01;
    });

    res.json({ refunds, refundableOrders });
  } catch (error) {
    res.status(500).json({ message: 'Could not load order refunds', error: error.message });
  }
};

/**
 * POST /api/admin/refunds/orders
 * Issue a Wallet Credit, Razorpay gateway refund, or Cash/UPI Adjustment against a paid order.
 */
export const issueOrderRefund = async (req, res) => {
  try {
    const { orderId, amount, method = 'Wallet Credit', reason = '' } = req.body;
    const cleanReason = String(reason || '').trim();
    if (!cleanReason) {
      return res.status(400).json({ message: 'Please enter a refund reason' });
    }

    const order = await Order.findById(orderId);
    const check = validateOrderRefund({ order, amount, method });
    if (!check.ok) {
      return res.status(400).json({ message: check.message });
    }

    const { numAmount, paidAmount, alreadyRefunded } = check;
    let razorpayRefundId = '';

    if (method === 'Razorpay' && !isGatewayConfigured()) {
      return res.status(400).json({ message: 'Razorpay gateway keys are not configured on this server.' });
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
      return res.status(409).json({ message: 'This order was just refunded. Reload the page to see the latest amount.' });
    }
    const releaseClaim = () => Order.updateOne({ _id: order._id, refundedAmount: nextRefundedTotal }, { $set: previous });

    if (method === 'Razorpay') {
      try {
        const rzpRefund = await razorpayClient().payments.refund(order.razorpayPaymentId, {
          amount: Math.round(numAmount * 100),
          notes: {
            orderId: String(order._id),
            reason: cleanReason
          }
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
            description: `Order Refund (#${String(order._id).slice(-6)}): ${cleanReason}`,
            balanceAfter: credited.walletBalance,
            performedBy: req.user?._id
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
        return res.status(404).json({ message: 'Customer user account not found' });
      }
    }

    const customerName =
      order.name || order.customerName || 'Customer';

    const refundDoc = await OrderRefund.create({
      order: order._id,
      user: order.user || undefined,
      customerName,
      amount: numAmount,
      method,
      reason: cleanReason,
      razorpayPaymentId: order.razorpayPaymentId || undefined,
      razorpayRefundId: razorpayRefundId || undefined,
      status: 'Completed',
      processedBy: req.user?._id
    });

    await recordAudit(req, {
      action: 'order.refund',
      entity: 'OrderRefund',
      entityId: refundDoc._id,
      summary: `Refunded ₹${numAmount} via ${method} for Order #${String(order._id).slice(-6)} (${cleanReason})`,
      meta: { orderId: String(order._id), amount: numAmount, method, razorpayRefundId }
    });

    res.status(201).json({
      message: `Refund of ₹${numAmount} processed via ${method}.`,
      refund: refundDoc
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to process order refund', error: error.message });
  }
};
