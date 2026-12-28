const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const CUTOFF_BEFORE_DELIVERY_MS = 3 * 60 * 60 * 1000; // 9 pm the evening before

/**
 * Whether to offer a customer the cancel button. The server decides for real
 * (isLockedForChanges in backend/utils/ist.js); this only avoids offering
 * something it would refuse.
 */
export const canCancelOrder = (order, now = Date.now()) => {
  if (!order?.scheduledDeliveryDate || order.isDelivered || order.orderSource === 'POS') return false;
  if (['Cancelled', 'Delivered', 'Failed'].includes(order.deliveryStatus)) return false;
  const date = new Date(order.scheduledDeliveryDate).getTime();
  const midnightIst = Math.floor((date + IST_OFFSET_MS) / DAY_MS) * DAY_MS - IST_OFFSET_MS;
  return now < midnightIst - CUTOFF_BEFORE_DELIVERY_MS;
};
