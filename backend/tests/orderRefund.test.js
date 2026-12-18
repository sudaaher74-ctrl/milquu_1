import { describe, it, expect } from 'vitest';
import { validateOrderRefund } from '../controllers/adminRefundControllers.js';

describe('Order Refund Validation & Double-Refund Guard', () => {
  it('allows full or partial Wallet Credit refund on a paid order with a registered user', () => {
    const order = { _id: 'o1', user: 'u1', totalPrice: 132, isPaid: true, refundedAmount: 0 };
    const res = validateOrderRefund({ order, amount: 66, method: 'Wallet Credit' });
    expect(res.ok).toBe(true);
    expect(res.numAmount).toBe(66);
    expect(res.maxRefundable).toBe(132);
  });

  it('prevents refunding more than remaining refundable balance after a prior partial refund', () => {
    const order = { _id: 'o1', user: 'u1', totalPrice: 132, isPaid: true, refundedAmount: 66 };
    const over = validateOrderRefund({ order, amount: 100, method: 'Wallet Credit' });
    expect(over.ok).toBe(false);
    expect(over.message).toContain('₹66');

    const exact = validateOrderRefund({ order, amount: 66, method: 'Wallet Credit' });
    expect(exact.ok).toBe(true);
  });

  it('blocks refunds on unpaid orders and blocks Razorpay refund when razorpayPaymentId is missing', () => {
    const unpaid = { _id: 'o2', user: 'u1', totalPrice: 90, isPaid: false, creditPaidAmount: 0 };
    expect(validateOrderRefund({ order: unpaid, amount: 90, method: 'Wallet Credit' }).ok).toBe(false);

    const codPaid = { _id: 'o3', user: 'u1', totalPrice: 90, isPaid: true };
    expect(validateOrderRefund({ order: codPaid, amount: 90, method: 'Razorpay' }).ok).toBe(false);
  });
});
