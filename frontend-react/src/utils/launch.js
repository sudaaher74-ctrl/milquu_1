import { useSyncExternalStore } from 'react';

// Midnight IST on launch day. The server enforces the same date, in
// backend/config/launch.js; this only tells customers before they try.
const LAUNCH = new Date('2027-01-01T00:00:00+05:30').getTime();

export const LAUNCH_MESSAGE = 'We launch on 1 January. Orders and wallet top-ups open that day.';

export const isBeforeLaunch = () => Date.now() < LAUNCH;

const neverChanges = () => () => {};

/** False while prerendering, so the notice is never baked into a saved page. */
export const useBeforeLaunch = () => useSyncExternalStore(neverChanges, isBeforeLaunch, () => false);
