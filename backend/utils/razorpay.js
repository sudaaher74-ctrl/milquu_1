import Razorpay from 'razorpay';
import crypto from 'crypto';

const secret = () => process.env.RAZORPAY_SECRET || process.env.RAZORPAY_KEY_SECRET;

export const isGatewayConfigured = () => Boolean(process.env.RAZORPAY_KEY_ID && secret());

export const razorpayClient = () => new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID,
  key_secret: secret()
});

const hmac = (key, data) => Buffer.from(crypto.createHmac('sha256', key).update(data).digest('hex'), 'utf8');

const matches = (expected, signature) => {
  const provided = Buffer.from(signature, 'utf8');
  return provided.length === expected.length && crypto.timingSafeEqual(provided, expected);
};

/** Timing-safe check that Razorpay sent this exact webhook body. */
export const isValidWebhookSignature = (rawBody, signature) =>
  Buffer.isBuffer(rawBody) && typeof signature === 'string'
  && matches(hmac(process.env.RAZORPAY_WEBHOOK_SECRET, rawBody), signature);

/** Timing-safe check that Razorpay signed this order/payment pair. */
export const isValidPaymentSignature = (orderId, paymentId, signature) => {
  if (typeof orderId !== 'string' || typeof paymentId !== 'string' || typeof signature !== 'string') {
    return false;
  }
  return matches(hmac(secret(), `${orderId}|${paymentId}`), signature);
};
