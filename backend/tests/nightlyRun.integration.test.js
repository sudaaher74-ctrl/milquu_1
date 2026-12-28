// The nightly run must happen even when the server was asleep at 21:30, and a
// night that is missed must be visible and recoverable without overcharging.

import { describe, it, expect, beforeAll, afterAll, afterEach, beforeEach, vi } from 'vitest';
import request from 'supertest';
import express from 'express';
import { connectTestDb, clearTestDb, closeTestDb } from './helpers/db.js';
import { makeUser, makeProduct, makeSubscription } from './helpers/factories.js';
import generateToken from '../utils/generateToken.js';
import adminRoutes from '../routes/adminRoutes.js';
import EngineRun from '../models/EngineRun.js';
import Order from '../models/Order.js';
import Subscription from '../models/Subscription.js';
import User from '../models/User.js';
import { runSubscriptionEngine } from '../cron/subscriptionEngine.js';
import { deliveryDateDue, runIfDue } from '../cron/scheduler.js';
import * as ist from '../utils/ist.js';

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret-'.padEnd(64, 'x');

const app = express();
app.use(express.json());
app.use('/api/admin', adminRoutes);

const at = (time) => new Date(`2027-03-10T${time}:00+05:30`);
const day = (date) => new Date(`2027-03-${date}T00:00:00+05:30`);
const DAY = 24 * 60 * 60 * 1000;

let admin, customer, product;
const send = (method, path, body) =>
  request(app)[method](path).set('Authorization', `Bearer ${generateToken(admin._id, 'admin')}`).send(body);
const balance = async (user = customer) => (await User.findById(user._id)).walletBalance;
/** A daily ₹120 plan that began `ago` days ago. */
const plan = async (user, ago = 3) => {
  const sub = await makeSubscription(user, product, { startDate: new Date(ist.istStartOfDay().getTime() - ago * DAY) });
  await Subscription.collection.updateOne({ _id: sub._id }, { $set: { createdAt: new Date(Date.now() - ago * DAY) } });
  return sub;
};

beforeAll(() => connectTestDb({ transactions: true }), 120000);
afterAll(closeTestDb);
beforeEach(async () => {
  await clearTestDb();
  admin = await User.create({ name: 'Boss', email: 'boss@example.com', password: 'password1', role: 'admin' });
  customer = await makeUser();
  product = await makeProduct();
});

describe('when the run is due', () => {
  it('covers 21:30 to 04:00 and always means the same morning', () => {
    expect(deliveryDateDue(at('21:29'))).toBeNull();
    expect(deliveryDateDue(at('21:30'))).toEqual(day('11'));
    expect(deliveryDateDue(at('23:59'))).toEqual(day('11'));
    expect(deliveryDateDue(at('00:00'))).toEqual(day('10'));
    expect(deliveryDateDue(at('03:59'))).toEqual(day('10'));
    expect(deliveryDateDue(at('04:00'))).toBeNull();
    expect(deliveryDateDue(at('12:00'))).toBeNull();
  });
});

describe('catching up', () => {
  it('runs late if the server slept through 21:30, once', async () => {
    await plan(customer);
    const late = new Date(ist.istStartOfDay().getTime() + 23 * 60 * 60 * 1000); // 23:00 tonight
    expect((await runIfDue(late)).ordered).toBe(1);
    expect(await runIfDue(late)).toBeNull();
    expect(await Order.countDocuments()).toBe(1);
    expect(await balance()).toBe(880);
  });

  it('charges nobody in the daytime', async () => {
    await plan(customer);
    expect(await runIfDue(new Date(ist.istStartOfDay().getTime() + 10 * 60 * 60 * 1000))).toBeNull();
    expect(await balance()).toBe(1000);
  });

  it('records a failed run and tries again', async () => {
    await plan(customer);
    const late = new Date(ist.istStartOfDay().getTime() + 22 * 60 * 60 * 1000);
    const find = vi.spyOn(Subscription, 'find').mockImplementationOnce(() => { throw new Error('database down'); });
    expect(await runIfDue(late)).toBeNull();
    find.mockRestore();
    expect(await EngineRun.findOne()).toMatchObject({ ok: false, error: 'database down' });
    expect((await send('get', '/api/admin/today')).body.tomorrowRun).toMatchObject({ ran: false, error: 'database down' });

    expect((await runIfDue(late)).ordered).toBe(1);
    expect((await send('get', '/api/admin/today')).body.tomorrowRun).toMatchObject({ ran: true, error: '', ordered: 1 });
  });
});

describe('before the launch', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('charges nobody for a morning before the first delivery', async () => {
    await plan(customer);
    vi.stubEnv('FIRST_DELIVERY_DATE', ist.istDateKey(new Date(Date.now() + 2 * DAY)));
    expect((await runSubscriptionEngine()).ordered).toBe(0);
    expect((await send('get', '/api/admin/today')).body).toMatchObject({
      missedToday: { count: 0 }, tomorrowRun: { canRun: false }
    });
    expect(await balance()).toBe(1000);

    vi.stubEnv('FIRST_DELIVERY_DATE', ist.istDateKey(ist.istTomorrow()));
    expect((await runSubscriptionEngine()).ordered).toBe(1);
    expect(await balance()).toBe(880);
  });
});

describe('a missed night', () => {
  it('is listed, and can be made up for exactly those customers', async () => {
    await plan(customer);
    const newcomer = await makeUser();
    await plan(newcomer, 0); // signed up today: nothing was missed

    expect((await send('get', '/api/admin/today')).body.missedToday).toMatchObject({ count: 1, amount: 120 });
    const res = await send('post', '/api/admin/subscription-engine/run', { day: 'today' });
    expect(res.body.summary).toMatchObject({ ordered: 1, errors: 0 });
    expect(await balance()).toBe(880);
    expect(await balance(newcomer)).toBe(1000);

    expect((await send('get', '/api/admin/today')).body.missedToday.count).toBe(0);
    expect((await send('post', '/api/admin/subscription-engine/run', { day: 'today' })).body.summary.ordered).toBe(0);
    expect(await balance()).toBe(880);
  });

  it('never charges for past days, or before customers’ 9 pm cut-off', async () => {
    await plan(customer);
    expect((await send('post', '/api/admin/subscription-engine/run', { day: 'yesterday' })).status).toBe(400);
    const res = await send('post', '/api/admin/subscription-engine/run', { day: 'tomorrow' });
    expect(res.status).toBe(ist.isLockedForChanges(ist.istTomorrow()) ? 200 : 409);
  });
});
