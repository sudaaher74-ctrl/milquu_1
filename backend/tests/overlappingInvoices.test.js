import { describe, it, expect } from 'vitest';
import {
  computeCustomerKhataStats,
  detectOverlappingKhataBills,
  filterUnbilledDeliveries,
  roundMoney
} from '../services/financialService.js';

describe('Overlapping Milk Invoices & Calendar Reconciliation', () => {
  it('Fixture A (IMMUNITY): reconciles calendar (₹61,972), payments (₹12,800), outstanding (₹49,172), overlap (₹34,784), and unbilled Dec (₹14,388)', () => {
    const orders = [
      // Paid Sep + Oct 1-10 (₹5,568 + ₹7,232 = ₹12,800)
      { _id: 'im_sep', totalPrice: 5568, isPaid: true, orderItems: [{ name: 'Cow Milk', qty: 87, unit: 'Litre' }] },
      { _id: 'im_oct1', totalPrice: 7232, isPaid: true, orderItems: [{ name: 'Cow Milk', qty: 113, unit: 'Litre' }] },
      // Unpaid 11 Oct - 30 Nov (5 periods totaling ₹34,784, 543.5L @ ₹64)
      { _id: 'im_p1', totalPrice: 6688, isPaid: false, orderItems: [{ name: 'Cow Milk', qty: 104.5, unit: 'Litre' }] },
      { _id: 'im_p2', totalPrice: 8896, isPaid: false, orderItems: [{ name: 'Cow Milk', qty: 139, unit: 'Litre' }] },
      { _id: 'im_p3', totalPrice: 6656, isPaid: false, orderItems: [{ name: 'Cow Milk', qty: 104, unit: 'Litre' }] },
      { _id: 'im_p4', totalPrice: 5312, isPaid: false, orderItems: [{ name: 'Cow Milk', qty: 83, unit: 'Litre' }] },
      { _id: 'im_p5', totalPrice: 7232, isPaid: false, orderItems: [{ name: 'Cow Milk', qty: 113, unit: 'Litre' }] },
      // Unbilled December deliveries (218L @ ₹66 = ₹14,388)
      { _id: 'im_dec', totalPrice: 14388, isPaid: false, orderItems: [{ name: 'Cow Milk', qty: 218, unit: 'Litre' }] }
    ];

    const bills = [
      { _id: 'b1', billNumber: 'KB-1', startDate: '2026-10-11', endDate: '2026-10-20', totalAmount: 6688, status: 'Unpaid', orders: ['im_p1'] },
      { _id: 'b2', billNumber: 'KB-2', startDate: '2026-10-21', endDate: '2026-10-31', totalAmount: 8896, status: 'Unpaid', orders: ['im_p2'] },
      { _id: 'b3', billNumber: 'KB-3', startDate: '2026-11-01', endDate: '2026-11-10', totalAmount: 6656, status: 'Unpaid', orders: ['im_p3'] },
      { _id: 'b4', billNumber: 'KB-4', startDate: '2026-11-11', endDate: '2026-11-20', totalAmount: 5312, status: 'Unpaid', orders: ['im_p4'] },
      { _id: 'b5', billNumber: 'KB-5', startDate: '2026-11-21', endDate: '2026-11-30', totalAmount: 7232, status: 'Unpaid', orders: ['im_p5'] },
      {
        _id: 'b6',
        billNumber: 'BILL-20261201-0005',
        startDate: '2026-10-12',
        endDate: '2026-11-30',
        totalAmount: 34784,
        status: 'Unpaid',
        orders: ['im_p1', 'im_p2', 'im_p3', 'im_p4', 'im_p5']
      }
    ];

    const stats = computeCustomerKhataStats(orders);
    expect(stats.totalMilkLitres).toBe(961.5);
    expect(stats.totalBilledAmount).toBe(61972);
    expect(stats.totalPaidAmount).toBe(12800);
    expect(stats.totalDue).toBe(49172);

    const overlap = detectOverlappingKhataBills(bills, orders);
    expect(overlap.hasOverlaps).toBe(true);
    expect(overlap.sumActiveUnpaidBills).toBe(69568);
    expect(overlap.duplicateDeliveryCount).toBe(5);
    expect(overlap.billClassification['b6']).toBe('Confirmed Duplicate Allocation');
    expect(overlap.unbilledDeliveredValue).toBe(14388);
    expect(roundMoney(overlap.sumActiveUnpaidBills - 34784 + overlap.unbilledDeliveredValue)).toBe(stats.totalDue);

    // Prevent generating another overlapping invoice over already-billed deliveries
    const guard = filterUnbilledDeliveries(orders.slice(2, 7), bills.slice(0, 5));
    expect(guard.eligibleOrders).toHaveLength(0);
    expect(guard.alreadyBilledOrders).toHaveLength(5);
    expect(guard.overlappingBillNumbers).toEqual(['KB-1', 'KB-2', 'KB-3', 'KB-4', 'KB-5']);
  });

  it('Fixture B (Lakhani 3rd floor): reconciles calendar (₹25,922), payments (₹4,928), outstanding (₹20,994), overlap (₹14,592), and unbilled Dec (₹858)', () => {
    const orders = [
      { _id: 'l3_sep', totalPrice: 2304, isPaid: true, orderItems: [{ name: 'Cow Milk', qty: 36, unit: 'Litre' }] },
      { _id: 'l3_oct1', totalPrice: 2624, isPaid: true, orderItems: [{ name: 'Cow Milk', qty: 41, unit: 'Litre' }] },
      { _id: 'l3_p1', totalPrice: 2656, isPaid: false, orderItems: [{ name: 'Cow Milk', qty: 41.5, unit: 'Litre' }] },
      { _id: 'l3_p2', totalPrice: 3872, isPaid: false, orderItems: [{ name: 'Cow Milk', qty: 60.5, unit: 'Litre' }] },
      { _id: 'l3_p3', totalPrice: 2688, isPaid: false, orderItems: [{ name: 'Cow Milk', qty: 42, unit: 'Litre' }] },
      { _id: 'l3_p4', totalPrice: 2240, isPaid: false, orderItems: [{ name: 'Cow Milk', qty: 35, unit: 'Litre' }] },
      { _id: 'l3_p5', totalPrice: 3136, isPaid: false, orderItems: [{ name: 'Cow Milk', qty: 49, unit: 'Litre' }] },
      { _id: 'l3_dec1', totalPrice: 5544, isPaid: false, orderItems: [{ name: 'Cow Milk', qty: 84, unit: 'Litre' }] },
      { _id: 'l3_dec2', totalPrice: 858, isPaid: false, orderItems: [{ name: 'Cow Milk', qty: 13, unit: 'Litre' }] }
    ];

    const bills = [
      { _id: 'lb1', billNumber: 'LB-1', startDate: '2026-10-11', endDate: '2026-10-20', totalAmount: 2656, status: 'Unpaid', orders: ['l3_p1'] },
      { _id: 'lb2', billNumber: 'LB-2', startDate: '2026-10-21', endDate: '2026-10-31', totalAmount: 3872, status: 'Unpaid', orders: ['l3_p2'] },
      { _id: 'lb3', billNumber: 'LB-3', startDate: '2026-11-01', endDate: '2026-11-10', totalAmount: 2688, status: 'Unpaid', orders: ['l3_p3'] },
      { _id: 'lb4', billNumber: 'LB-4', startDate: '2026-11-11', endDate: '2026-11-20', totalAmount: 2240, status: 'Unpaid', orders: ['l3_p4'] },
      { _id: 'lb5', billNumber: 'LB-5', startDate: '2026-11-21', endDate: '2026-11-30', totalAmount: 3136, status: 'Unpaid', orders: ['l3_p5'] },
      {
        _id: 'lb6',
        billNumber: 'BILL-20261201-0004',
        startDate: '2026-10-12',
        endDate: '2026-11-30',
        totalAmount: 14592,
        status: 'Unpaid',
        orders: ['l3_p1', 'l3_p2', 'l3_p3', 'l3_p4', 'l3_p5']
      },
      { _id: 'lb7', billNumber: 'LB-DEC', startDate: '2026-12-01', endDate: '2026-12-15', totalAmount: 5544, status: 'Unpaid', orders: ['l3_dec1'] }
    ];

    const stats = computeCustomerKhataStats(orders);
    expect(stats.totalMilkLitres).toBe(402);
    expect(stats.totalBilledAmount).toBe(25922);
    expect(stats.totalPaidAmount).toBe(4928);
    expect(stats.totalDue).toBe(20994);

    const overlap = detectOverlappingKhataBills(bills, orders);
    expect(overlap.hasOverlaps).toBe(true);
    expect(overlap.sumActiveUnpaidBills).toBe(34728);
    expect(overlap.unbilledDeliveredValue).toBe(858);
    expect(roundMoney(overlap.sumActiveUnpaidBills - 14592 + overlap.unbilledDeliveredValue)).toBe(stats.totalDue);
  });

  it('partial overlap excludes already-billed deliveries and allows billing only remaining unbilled shifts/entries', () => {
    const existingBills = [
      { _id: 'b1', billNumber: 'KB-100', status: 'Unpaid', orders: ['d1_morning'] }
    ];
    const candidates = [
      { _id: 'd1_morning', totalPrice: 66, isPaid: false },
      { _id: 'd1_evening', totalPrice: 66, isPaid: false },
      { _id: 'd2_morning', totalPrice: 99, isPaid: false }
    ];

    const res = filterUnbilledDeliveries(candidates, existingBills);
    expect(res.alreadyBilledOrders).toHaveLength(1);
    expect(res.eligibleOrders.map((o) => o._id)).toEqual(['d1_evening', 'd2_morning']);
  });
});
