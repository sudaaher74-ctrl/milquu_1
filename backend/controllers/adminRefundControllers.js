import Order from '../models/Order.js';
import OrderRefund from '../models/OrderRefund.js';
import {
  cancelOrder, closeIfFullyRefunded, refundOrder, RefundError, validateOrderRefund
} from '../services/orderRefunds.js';

export { validateOrderRefund };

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
    const refund = await refundOrder({ order, amount, method, reason: cleanReason, req });
    await closeIfFullyRefunded(order._id, cleanReason);

    res.status(201).json({
      message: `Refund of ₹${refund.amount} processed via ${method}.`,
      refund
    });
  } catch (error) {
    if (error instanceof RefundError) return res.status(error.status).json({ message: error.message });
    res.status(500).json({ message: 'Failed to process order refund', error: error.message });
  }
};

/**
 * POST /api/admin/orders/:id/cancel
 * Cancel an undelivered order and give back whatever was paid for it.
 */
export const cancelCustomerOrder = async (req, res) => {
  try {
    const reason = String(req.body?.reason || '').trim().slice(0, 300);
    if (!reason) return res.status(400).json({ message: 'Please enter a reason for cancelling' });

    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ message: 'Order not found' });

    const result = await cancelOrder({ order, reason, req });
    res.json({
      message: result.refund
        ? `Order cancelled. ₹${result.refund.amount} refunded via ${result.refund.method}.`
        : result.manualRefund > 0
          ? `Order cancelled. Return ₹${result.manualRefund} to the customer yourself, then record it in Refunds.`
          : 'Order cancelled. Nothing had been paid.',
      ...result
    });
  } catch (error) {
    if (error instanceof RefundError) return res.status(error.status).json({ message: error.message });
    res.status(500).json({ message: `Could not cancel the order: ${error.message}` });
  }
};
