import { describe, it, expect } from 'vitest';
import {
  roundMoney,
  calcMarginPct,
  calcPeriodChangePct,
  resolveDateBounds
} from '../services/financialService.js';

describe('Financial Service — Canonical Arithmetic & Regression Tests', () => {
  it('rounds monetary values safely to 2 decimal places (paise-safe)', () => {
    expect(roundMoney(0.1 + 0.2)).toBe(0.3);
    expect(roundMoney(1809.5 * 64.45)).toBe(116622.28);
    expect(roundMoney(NaN)).toBe(0);
    expect(roundMoney(null)).toBe(0);
  });

  it('returns null margin and period change when denominator is zero (prevents misleading 100%)', () => {
    expect(calcMarginPct(100, 0)).toBeNull();
    expect(calcPeriodChangePct(1782, 0)).toBeNull();
    expect(calcPeriodChangePct(0, 0)).toBeNull();
  });

  it('reconciles observed 17 Dec 2026 Today, Month, and Year P&L figures with 2-decimal precision', () => {
    // Today: 27L @ ₹66 = ₹1,782; Purchase 30L @ ₹56 = ₹1,680
    const todayProfit = roundMoney(1782 - 1680);
    expect(todayProfit).toBe(102);
    expect(calcMarginPct(todayProfit, 1782)).toBe(5.72);

    // Month: ₹27,302 sales - ₹23,240 purchases = ₹4,062
    const monthProfit = roundMoney(27302 - 23240);
    expect(monthProfit).toBe(4062);
    expect(calcMarginPct(monthProfit, 27302)).toBe(14.88);

    // Year: ₹1,14,726 POS + ₹90 Web = ₹1,14,816; Purchases = ₹97,718
    const yearSales = roundMoney(114726 + 90);
    const yearProfit = roundMoney(yearSales - 97718);
    expect(yearSales).toBe(114816);
    expect(yearProfit).toBe(17098);
    expect(calcMarginPct(yearProfit, yearSales)).toBe(14.89);
  });

  it('distinguishes inventory-adjusted COGS when unsold batch remains (30L bought, 27L sold)', () => {
    const purchasedQty = 30;
    const soldQty = 27;
    const buyRate = 56;
    const sellRate = 66;

    const totalPurchase = roundMoney(purchasedQty * buyRate);
    const totalSales = roundMoney(soldQty * sellRate);
    const cogs = roundMoney(soldQty * buyRate);
    const closingInventory = roundMoney((purchasedQty - soldQty) * buyRate);
    const grossProfit = roundMoney(totalSales - cogs);

    expect(totalPurchase).toBe(1680);
    expect(totalSales).toBe(1782);
    expect(cogs).toBe(1512);
    expect(closingInventory).toBe(168);
    expect(grossProfit).toBe(270);
    expect(calcMarginPct(grossProfit, totalSales)).toBe(15.15);
  });

  it('reconciles cross-ledger financier variance and wallet balances', () => {
    // Purchases ₹97,718 - 17 Dec ₹1,680 - 24 Nov ₹1,320 + 7 Nov diff ₹132 = ₹94,850
    expect(roundMoney(97718 - 1680 - 1320 + 132)).toBe(94850);

    // Wallet credits ₹744 - debits ₹90 = ₹654
    const balances = [132, 90, 90, 90, 90, 90, 72];
    const sumBalances = roundMoney(balances.reduce((a, b) => a + b, 0));
    expect(sumBalances).toBe(654);
    expect(roundMoney(744 - 90)).toBe(sumBalances);
  });

  it('resolves Asia/Kolkata (IST) custom date bounds inclusively', () => {
    const bounds = resolveDateBounds({ startDate: '2026-01-01', endDate: '2026-12-17' });
    expect(bounds.startDate.toISOString()).toBe('2025-12-31T18:30:00.000Z');
    expect(bounds.endDate.toISOString()).toBe('2026-12-17T18:29:59.999Z');
    expect(bounds.startDate.getTime()).toBeLessThan(bounds.endDate.getTime());
  });
});
