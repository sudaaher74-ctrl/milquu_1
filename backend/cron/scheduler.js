// In-process schedule for the nightly subscription run.
//
// The web service sleeps when idle and restarts on deploy, so a job set for
// exactly 21:30 is lost whenever the server happens to be down then. Instead,
// from 21:30 until the round leaves, the server keeps checking whether the run
// has finished, starting the moment it wakes, and runs it if not.
// .github/workflows/nightly-wake.yml does the waking.
//
// Safe alongside any other scheduler, such as the Render cron job in
// render.yaml: the engine's (subscription, deliveryDate) guard means whichever
// gets there second is a no-op.

import cron from 'node-cron';
import EngineRun from '../models/EngineRun.js';
import logger from '../utils/logger.js';
import { istStartOfDay, istTomorrow } from '../utils/ist.js';
import { runSubscriptionEngine } from './subscriptionEngine.js';

// After the 21:00 cut-off closes tomorrow's crate. Running before it would
// build the order from a plan the customer could still change.
const RUN_FROM_MINUTES = 21 * 60 + 30;
// The round leaves at 4 am. Later than this, nobody is charged automatically
// for milk that may not come; the admin panel shows the missed orders instead.
const RUN_UNTIL_MINUTES = 4 * 60;
const EVERY_TEN_MINUTES = '*/10 * * * *';

/** The delivery date whose run should be done by now, or null in the daytime. */
export const deliveryDateDue = (now = new Date()) => {
  const minutes = (now.getTime() - istStartOfDay(now).getTime()) / 60000;
  if (minutes >= RUN_FROM_MINUTES) return istTomorrow(now);
  if (minutes < RUN_UNTIL_MINUTES) return istStartOfDay(now);
  return null;
};

let running = false;

/** Run tonight's engine unless it has already finished cleanly. */
export const runIfDue = async (now = new Date()) => {
  const date = deliveryDateDue(now);
  if (!date || running) return null;
  running = true;
  try {
    if (await EngineRun.exists({ deliveryDate: date, ok: true })) return null;
    const summary = await runSubscriptionEngine({ date });
    logger.log(summary.errors ? 'error' : 'info', `[scheduler] nightly run complete: ${JSON.stringify(summary)}`);
    return summary;
  } catch (error) {
    logger.error(`[scheduler] nightly run failed, will retry: ${error.message}`);
    return null;
  } finally {
    running = false;
  }
};

let task = null;

export const startScheduler = () => {
  // Opt out where a separate worker owns the run, so it does not happen twice.
  if (process.env.DISABLE_IN_PROCESS_CRON === 'true') {
    logger.info('[scheduler] in-process cron disabled by DISABLE_IN_PROCESS_CRON');
    return null;
  }
  if (task) return task;

  task = cron.schedule(EVERY_TEN_MINUTES, () => runIfDue());
  runIfDue();

  logger.info('[scheduler] checking every 10 minutes, 21:30 to 04:00 IST, that the nightly run is done');
  return task;
};

export const stopScheduler = () => {
  if (task) {
    task.stop();
    task = null;
  }
};
