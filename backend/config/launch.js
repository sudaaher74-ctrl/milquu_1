import { istStartOfDay } from '../utils/ist.js';

/**
 * The first morning milk goes out. No plan delivers, and nobody's wallet is
 * charged for one, before this date. FIRST_DELIVERY_DATE overrides it.
 */
export const firstDeliveryDate = () =>
  istStartOfDay(new Date(`${process.env.FIRST_DELIVERY_DATE || '2027-01-01'}T00:00:00+05:30`));
