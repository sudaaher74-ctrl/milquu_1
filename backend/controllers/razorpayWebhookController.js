// Razorpay tells us directly when a payment is captured, so a customer who
// closes the page after paying still gets their order or wallet credit.
//
// Answering 2xx means "done, don't send it again". Anything that might work on
// a second try answers 5xx, and Razorpay retries for a day.

import AuditLog from '../models/AuditLog.js';
import PendingCheckout from '../models/PendingCheckout.js';
import Order from '../models/Order.js';
import { creditTopUp, recordSavedCheckout } from '../services/razorpayPayments.js';
import { recordAudit } from '../utils/audit.js';
import logger from '../utils/logger.js';
import { isGatewayConfigured, isValidWebhookSignature, razorpayClient } from '../utils/razorpay.js';

/** Money arrived that could not be matched. Staff see it in Settings → Audit log. */
const reportUnmatched = async (payment, why) => {
  const action = 'payment.unmatched';
  if (await AuditLog.exists({ action, entityId: payment.id })) return;
  logger.error(`[razorpay] ${payment.id}: ${why}`);
  await recordAudit(null, {
    action,
    entity: 'Payment',
    entityId: payment.id,
    summary: `Razorpay payment ${payment.id} of ₹${payment.amount / 100} needs checking: ${why}`
  });
};

// @route  POST /api/payment/webhook
// @access Razorpay only (signed with RAZORPAY_WEBHOOK_SECRET)
export const razorpayWebhook = async (req, res) => {
  if (!process.env.RAZORPAY_WEBHOOK_SECRET || !isGatewayConfigured()) {
    return res.status(503).json({ message: 'Webhook is not configured' });
  }
  if (!isValidWebhookSignature(req.body, req.get('x-razorpay-signature'))) {
    return res.status(400).json({ message: 'Invalid signature' });
  }

  try {
    const event = JSON.parse(req.body.toString('utf8'));
    const paymentId = event?.payload?.payment?.entity?.id;
    if (event?.event !== 'payment.captured' || !paymentId) return res.json({ status: 'ignored' });

    // Read both from Razorpay now: a late retry may be about a payment that has
    // since been refunded, and the purpose is noted on the order.
    const razorpay = razorpayClient();
    const payment = await razorpay.payments.fetch(paymentId);
    if (payment.status !== 'captured' || payment.amount_refunded > 0 || !payment.order_id) {
      return res.json({ status: 'ignored' });
    }
    const rzpOrder = await razorpay.orders.fetch(payment.order_id);
    const notes = rzpOrder?.notes || {};

    if (notes.purpose === 'wallet' && notes.userId) {
      const result = await creditTopUp({ userId: notes.userId, paymentId, amountPaise: Number(rzpOrder.amount) });
      if (!result) await reportUnmatched(payment, 'a wallet top-up for an account that no longer exists.');
      else if (result.created) logger.info(`[razorpay] ${paymentId}: wallet credited by webhook`);
      return res.json({ status: 'ok' });
    }

    if (notes.purpose === 'order') {
      if (await Order.exists({ razorpayPaymentId: paymentId })) return res.json({ status: 'ok' });
      const checkout = await PendingCheckout.findOne({ razorpayOrderId: payment.order_id });
      if (!checkout) {
        await reportUnmatched(payment, 'a website order whose details were not saved. If there is no order for it, contact the customer.');
      } else if (Number(rzpOrder.amount) !== checkout.totalPaise) {
        await reportUnmatched(payment, 'the amount does not match the website order.');
      } else {
        const { created } = await recordSavedCheckout({ orderId: payment.order_id, paymentId });
        if (created) logger.info(`[razorpay] ${paymentId}: order placed by webhook`);
      }
      return res.json({ status: 'ok' });
    }

    // Not one of ours: a payment link, for example.
    return res.json({ status: 'ignored' });
  } catch (error) {
    logger.error(`[razorpay] webhook failed: ${error?.error?.description || error?.message}`);
    return res.status(500).json({ message: 'Could not record this payment yet' });
  }
};
