import { useSyncExternalStore } from 'react';

// 6 am IST the day before the first delivery. The server enforces the same, in
// backend/config/launch.js; this only tells customers before they try.
const ORDERS_OPEN = new Date('2027-01-01T06:00:00+05:30').getTime();

export const LAUNCH_MESSAGE = 'Orders and wallet top-ups open on 1 January at 6 am. First deliveries are on 2 January.';

export const isBeforeOpening = () => Date.now() < ORDERS_OPEN;

const neverChanges = () => () => {};

/** False while prerendering, so the notice is never baked into a saved page. */
export const useBeforeOpening = () => useSyncExternalStore(neverChanges, isBeforeOpening, () => false);
