import { useSyncExternalStore } from 'react';

// 6 am IST the day before the first delivery. The server enforces the same, in
// backend/config/launch.js; this only tells customers before they try.
const ORDERS_OPEN = new Date('2026-12-31T06:00:00+05:30').getTime();

export const LAUNCH_MESSAGE = 'We launch on 1 January. Orders and wallet top-ups open on 31 December at 6 am.';

export const isBeforeOpening = () => Date.now() < ORDERS_OPEN;

const neverChanges = () => () => {};

/** False while prerendering, so the notice is never baked into a saved page. */
export const useBeforeOpening = () => useSyncExternalStore(neverChanges, isBeforeOpening, () => false);
