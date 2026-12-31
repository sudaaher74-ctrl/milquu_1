import { describe, it, expect, vi, afterEach } from 'vitest';
import request from 'supertest';
import express from 'express';
import { openForOrders, ordersOpenAt } from '../config/launch.js';
import { isDeliveryDay } from '../utils/rhythm.js';
import { deliveryDateFor } from '../services/razorpayPayments.js';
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

  it('opens at 6 am the day before, for delivery from launch day', async () => {
    vi.stubEnv('FIRST_DELIVERY_DATE', '2027-01-01');
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      vi.setSystemTime(new Date('2026-12-31T05:59:00+05:30'));
      expect((await post('/guarded')).status).toBe(409);
      vi.setSystemTime(new Date('2026-12-31T06:00:00+05:30'));
      expect((await post('/guarded')).status).toBe(200);
    } finally {
      vi.useRealTimers();
    }
    const at = new Date('2026-12-31T10:00:00+05:30');
    const launch = new Date('2027-01-01T00:00:00+05:30');
    expect(deliveryDateFor('Evening', at)).toEqual(launch);
    expect(deliveryDateFor('Morning', at)).toEqual(launch);
  });

  it('as set for launch, tonight charges nobody and orders open on 1 January', async () => {
    vi.stubEnv('FIRST_DELIVERY_DATE', '');
    const plan = { status: 'Active', frequency: 'Daily', startDate: new Date('2026-12-01T00:00:00+05:30') };
    expect(isDeliveryDay(plan, new Date('2027-01-01T00:00:00+05:30'))).toBe(false);
    expect(isDeliveryDay(plan, new Date('2027-01-02T00:00:00+05:30'))).toBe(true);
    expect(ordersOpenAt()).toEqual(new Date('2027-01-01T06:00:00+05:30'));
  });

  it('is open after launch day', async () => {
    vi.stubEnv('FIRST_DELIVERY_DATE', '2020-01-01');
    expect((await post('/guarded')).status).toBe(200);
    expect((await post('/api/orders/checkout')).status).toBe(400); // reaches validation
  });
});
