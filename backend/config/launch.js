import { istStartOfDay } from '../utils/ist.js';

/**
 * The first morning milk goes out. No plan delivers, and nobody's wallet is
 * charged for one, before this date. FIRST_DELIVERY_DATE overrides it.
 */
export const firstDeliveryDate = () =>
  istStartOfDay(new Date(`${process.env.FIRST_DELIVERY_DATE || '2027-01-01'}T00:00:00+05:30`));

/**
 * Refuses new online orders and wallet top-ups until launch day. A request that
 * carries a payment already made goes through: the customer has paid, so the
 * order must be recorded. Shop (POS) billing does not use this.
 */
export const openForOrders = (req, res, next) => {
  const launch = firstDeliveryDate();
  if (Date.now() >= launch.getTime() || req.body?.razorpay_payment_id) return next();
  const day = launch.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', timeZone: 'Asia/Kolkata' });
  return res.status(409).json({ message: `We launch on ${day}. Orders and wallet top-ups open that day.` });
};
