// Starting a plan from a funded wallet, against a database that still carries
// the old unique index on subscriptionId. Mongo indexes a missing value as
// null, so without an id on every plan only the first one could ever be saved
// and each later customer got a 500 after paying into their wallet.

import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest';
import request from 'supertest';
import express from 'express';
import { connectTestDb, clearTestDb, closeTestDb } from './helpers/db.js';
import { makeUser, makeProduct } from './helpers/factories.js';
import userRoutes from '../routes/userRoutes.js';
import generateToken from '../utils/generateToken.js';
import Subscription from '../models/Subscription.js';

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret-for-subscription-create';

const app = express();
app.use(express.json());
app.use('/api/users', userRoutes);

const startPlan = (user, product, body = {}) =>
  request(app)
    .post('/api/users/subscriptions')
    .set('Authorization', `Bearer ${generateToken(user._id)}`)
    .send({ items: [{ product: String(product._id), quantity: 1, unit: '1 Litre' }], frequency: 'daily', ...body });

describe('starting a plan from the wallet', () => {
  beforeAll(async () => {
    await connectTestDb();
    await Subscription.collection.createIndex({ subscriptionId: 1 }, { unique: true });
  });
  beforeEach(clearTestDb);
  afterAll(closeTestDb);

  it('lets more than one customer start a plan', async () => {
    const product = await makeProduct();
    const first = await startPlan(await makeUser(), product);
    const second = await startPlan(await makeUser(), product);

    expect(first.body).toMatchObject({ status: 'Active' });
    expect(second.body).toMatchObject({ status: 'Active' });
    expect(second.status).toBe(201);
    expect(first.body.subscriptionId).toMatch(/^SUB-/);
    expect(second.body.subscriptionId).not.toBe(first.body.subscriptionId);
  });

  it('accepts every rhythm and size the website offers', async () => {
    const product = await makeProduct();
    const user = await makeUser();
    for (const body of [
      { frequency: 'daily' },
      { frequency: 'alternate' },
      { frequency: 'custom', weekdays: [0] },
      { items: [{ product: String(product._id), quantity: 2, unit: '500 ml' }] }
    ]) {
      const res = await startPlan(user, product, body);
      expect(res.body).toMatchObject({ status: 'Active' });
      expect(res.status).toBe(201);
    }
  });

  it('still asks for funds when the wallet cannot cover the first delivery', async () => {
    const res = await startPlan(await makeUser({ walletBalance: 10 }), await makeProduct());
    expect(res.status).toBe(402);
    expect(res.body.shortfall).toBe(50);
  });
});
