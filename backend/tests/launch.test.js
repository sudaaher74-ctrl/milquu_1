import { describe, it, expect, vi, afterEach } from 'vitest';
import request from 'supertest';
import express from 'express';
import { openForOrders } from '../config/launch.js';
import checkoutRoutes from '../routes/checkoutRoutes.js';
import paymentRoutes from '../routes/paymentRoutes.js';

const app = express();
app.use(express.json());
app.post('/guarded', openForOrders, (req, res) => res.json({ ok: true }));
app.use('/api/orders', checkoutRoutes);
app.use('/api/payment', paymentRoutes);
const post = (path, body = {}) => request(app).post(path).send(body);

afterEach(() => vi.unstubAllEnvs());

describe('before launch day', () => {
  it('refuses new orders and payments, and says when they open', async () => {
    vi.stubEnv('FIRST_DELIVERY_DATE', '2099-01-01');
    for (const path of ['/guarded', '/api/orders/checkout', '/api/payment/orders']) {
      const res = await post(path);
      expect(res.status).toBe(409);
      expect(res.body.message).toContain('1 January');
    }
  });

  it('still records an order whose payment was already made', async () => {
    vi.stubEnv('FIRST_DELIVERY_DATE', '2099-01-01');
    expect((await post('/guarded', { razorpay_payment_id: 'pay_1' })).status).toBe(200);
  });

  it('opens by itself on launch day', async () => {
    vi.stubEnv('FIRST_DELIVERY_DATE', '2020-01-01');
    expect((await post('/guarded')).status).toBe(200);
    expect((await post('/api/orders/checkout')).status).toBe(400); // reaches validation
  });
});
