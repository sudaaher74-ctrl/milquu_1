import Subscription from '../models/Subscription.js';
import SubscriptionDelivery from '../models/SubscriptionDelivery.js';
import { istStartOfDay } from '../utils/ist.js';
import { isDeliveryDay } from '../utils/rhythm.js';

const RUN_LEAD_MS = 2.5 * 60 * 60 * 1000; // the run is at 21:30 the evening before

/**
 * Active plans due today that the nightly run never handled, so no order was
 * made. Plans created after that run was due are not missed.
 */
export const findMissedToday = async () => {
  const today = istStartOfDay();
  const plans = await Subscription.find({
    status: 'Active',
    createdAt: { $lt: new Date(today.getTime() - RUN_LEAD_MS) }
  }).lean();
  const due = plans.filter((plan) => isDeliveryDay(plan, today));
  if (!due.length) return [];

  const handled = await SubscriptionDelivery.distinct('subscription', {
    deliveryDate: today, subscription: { $in: due.map((plan) => plan._id) }
  });
  const done = new Set(handled.map(String));
  return due.filter((plan) => !done.has(String(plan._id)));
};
