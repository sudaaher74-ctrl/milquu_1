import { describe, it, expect } from 'vitest';
import {
  computeCustomerKhataStats,
  detectOverlappingKhataBills,
  roundMoney
} from '../services/financialService.js';

describe('Shop POS / Khata Customer Payment & Summary Reconciliation', () => {
  it('reproduces the 4-customer aggregate (Billed ₹1,14,086, Paid ₹38,222, Outstanding ₹75,864)', () => {
    const immunityOrders = [
      { _id: 'im1', totalPrice: 7232, isPaid: true, creditSettledMethod: 'Bank Transfer', creditSettledAt: '2026-11-05' },
      { _id: 'im2', totalPrice: 5568, isPaid: true, creditSettledMethod: 'UPI', creditSettledAt: '2026-11-05' },
      { _id: 'im3', totalPrice: 49172, isPaid: false, creditPaidAmount: 0 }
    ];

    const lakhani3Orders = [
      { _id: 'l3a', totalPrice: 2624, isPaid: true, creditSettledMethod: 'Cash', creditSettledAt: '2026-10-21' },
      { _id: 'l3b', totalPrice: 2304, isPaid: true, creditSettledMethod: 'UPI', creditSettledAt: '2026-10-21' },
      { _id: 'l3c', totalPrice: 20994, isPaid: false, creditPaidAmount: 0 }
    ];

    // Siddhesh Aher: ₹96 partial/direct order payment with 0 saved KhataBill invoices
    const siddheshOrders = [
      { _id: 'sa1', totalPrice: 3814, isPaid: false, creditPaidAmount: 96, creditSettledMethod: 'Cash' }
    ];

    // Lakhani 4th floor: 8 settled invoices totaling ₹20,398 + ₹1,980 unpaid
    const lakhani4Orders = [
      { _id: 'l4_1', totalPrice: 3630, isPaid: true, creditSettledMethod: 'UPI' },
      { _id: 'l4_2', totalPrice: 2496, isPaid: true, creditSettledMethod: 'UPI' },
      { _id: 'l4_3', totalPrice: 1920, isPaid: true, creditSettledMethod: 'Cash' },
      { _id: 'l4_4', totalPrice: 1728, isPaid: true, creditSettledMethod: 'Cash' },
      { _id: 'l4_5', totalPrice: 2848, isPaid: true, creditSettledMethod: 'Bank Transfer' },
      { _id: 'l4_6', totalPrice: 2208, isPaid: true, creditSettledMethod: 'UPI' },
      { _id: 'l4_7', totalPrice: 2240, isPaid: true, creditSettledMethod: 'UPI' },
      { _id: 'l4_8', totalPrice: 3328, isPaid: true, creditSettledMethod: 'Bank Transfer' },
      { _id: 'l4_9', totalPrice: 1980, isPaid: false, creditPaidAmount: 0 }
    ];

    const sImmunity = computeCustomerKhataStats(immunityOrders);
    const sLakhani3 = computeCustomerKhataStats(lakhani3Orders);
    const sSiddhesh = computeCustomerKhataStats(siddheshOrders);
    const sLakhani4 = computeCustomerKhataStats(lakhani4Orders);

    expect(sImmunity.totalBilledAmount).toBe(61972);
    expect(sImmunity.totalPaidAmount).toBe(12800);
    expect(sImmunity.totalDue).toBe(49172);

    expect(sLakhani3.totalBilledAmount).toBe(25922);
    expect(sLakhani3.totalPaidAmount).toBe(4928);
    expect(sLakhani3.totalDue).toBe(20994);

    expect(sSiddhesh.totalBilledAmount).toBe(3814);
    expect(sSiddhesh.totalPaidAmount).toBe(96);
    expect(sSiddhesh.totalDue).toBe(3718);
    expect(sSiddhesh.paymentRecords).toHaveLength(1);
    expect(sSiddhesh.paymentRecords[0].status).toBe('Partial');

    expect(sLakhani4.totalBilledAmount).toBe(22378);
    expect(sLakhani4.totalPaidAmount).toBe(20398);
    expect(sLakhani4.totalDue).toBe(1980);

    const allStats = [sImmunity, sLakhani3, sSiddhesh, sLakhani4];
    const totalBilled = roundMoney(allStats.reduce((s, x) => s + x.totalBilledAmount, 0));
    const totalPaid = roundMoney(allStats.reduce((s, x) => s + x.totalPaidAmount, 0));
    const totalDue = roundMoney(allStats.reduce((s, x) => s + x.totalDue, 0));

    expect(totalBilled).toBe(114086);
    expect(totalPaid).toBe(38222);
    expect(totalDue).toBe(75864);
    expect(roundMoney(totalBilled - totalPaid)).toBe(totalDue);
  });

  it('excludes cancelled and soft-deleted orders and separates overdue from non-overdue', () => {
    const now = new Date('2026-12-17T12:00:00Z');
    const orders = [
      { _id: '1', totalPrice: 500, isPaid: false, creditDueDate: '2026-12-10' }, // overdue
      { _id: '2', totalPrice: 300, isPaid: false, creditDueDate: '2026-12-25' }, // not yet due
      { _id: '3', totalPrice: 999, isPaid: false, orderStatus: 'Cancelled' },
      { _id: '4', totalPrice: 888, isPaid: true, isDeleted: true }
    ];
    const stats = computeCustomerKhataStats(orders, now);
    expect(stats.totalBilledAmount).toBe(800);
    expect(stats.totalPaidAmount).toBe(0);
    expect(stats.totalDue).toBe(800);
    expect(stats.overdueAmount).toBe(500);
  });

  it('handles > 500 orders accurately without truncation', () => {
    const manyOrders = Array.from({ length: 650 }, (_, idx) => ({
      _id: `ord_${idx}`,
      totalPrice: 66,
      isPaid: idx % 2 === 0
    }));
    const stats = computeCustomerKhataStats(manyOrders);
    expect(stats.totalBilledAmount).toBe(650 * 66);
    expect(stats.totalPaidAmount).toBe(325 * 66);
    expect(stats.totalDue).toBe(325 * 66);
  });

  it('detects IMMUNITY INFRACONS overlapping KhataBill periods without mutating bills', () => {
    const bills = [
      { _id: 'b1', billNumber: 'KB-1', startDate: '2026-11-21', endDate: '2026-11-30', totalAmount: 7232, status: 'Unpaid' },
      { _id: 'b2', billNumber: 'KB-2', startDate: '2026-11-11', endDate: '2026-11-20', totalAmount: 5312, status: 'Unpaid' },
      { _id: 'b3', billNumber: 'KB-3', startDate: '2026-11-01', endDate: '2026-11-10', totalAmount: 6656, status: 'Unpaid' },
      { _id: 'b4', billNumber: 'KB-4', startDate: '2026-10-21', endDate: '2026-10-31', totalAmount: 8896, status: 'Unpaid' },
      { _id: 'b5', billNumber: 'KB-5', startDate: '2026-10-12', endDate: '2026-11-30', totalAmount: 34784, status: 'Unpaid' },
      { _id: 'b6', billNumber: 'KB-6', startDate: '2026-10-11', endDate: '2026-10-20', totalAmount: 6688, status: 'Unpaid' }
    ];

    const overlap = detectOverlappingKhataBills(bills);
    expect(overlap.hasOverlaps).toBe(true);
    expect(overlap.sumActiveUnpaidBills).toBe(69568);
    expect(overlap.overlappingBillIds).toContain('b5');
    expect(overlap.overlappingPairs.length).toBeGreaterThanOrEqual(5);
  });
});
