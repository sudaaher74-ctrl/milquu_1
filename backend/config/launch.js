import { istStartOfDay } from '../utils/ist.js';

/**
 * The first morning milk goes out. No plan delivers, and nobody's wallet is
 * charged for one, before this date. FIRST_DELIVERY_DATE overrides it.
 */
export const firstDeliveryDate = () =>
  istStartOfDay(new Date(`${process.env.FIRST_DELIVERY_DATE || '2027-01-02'}T00:00:00+05:30`));

/**
 * 6 am the day before the first delivery, so customers can top up in time for
 * that night's 21:30 run, which charges for the first morning.
 */
export const ordersOpenAt = () => new Date(firstDeliveryDate().getTime() - 18 * 60 * 60 * 1000);

const dayName = (date) =>
  date.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', timeZone: 'Asia/Kolkata' });

/**
 * Refuses new online orders and wallet top-ups until they open. A request that
 * carries a payment already made goes through: the customer has paid, so the
 * order must be recorded. Shop (POS) billing does not use this.
 */
export const openForOrders = (req, res, next) => {
  const opens = ordersOpenAt();
  if (Date.now() >= opens.getTime() || req.body?.razorpay_payment_id) return next();
  return res.status(409).json({
    message: `Orders and wallet top-ups open on ${dayName(opens)} at 6 am. First deliveries are on ${dayName(firstDeliveryDate())}.`
  });
};
