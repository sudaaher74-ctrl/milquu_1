import Order from '../models/Order.js';
import Purchase from '../models/Purchase.js';
import Expense from '../models/Expense.js';
import Product from '../models/Product.js';
import Financier from '../models/Financier.js';
import FinancierTransaction from '../models/FinancierTransaction.js';
import User from '../models/User.js';
import WalletTransaction from '../models/WalletTransaction.js';
import {
  istStartOfDay,
  istTomorrow,
  istStartOfMonth,
  istStartOfYear
} from '../utils/ist.js';

/**
 * Decimal-safe monetary rounding to 2 decimal places (integer paise).
 */
export const roundMoney = (value = 0) => {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.round((num + Number.EPSILON) * 100) / 100;
};

/**
 * Compute percentage with 2 decimal places. Returns null when denominator is 0.
 */
export const calcMarginPct = (numerator = 0, denominator = 0) => {
  const den = Number(denominator);
  if (!Number.isFinite(den) || den <= 0) return null;
  const num = Number(numerator) || 0;
  return Math.round(((num / den) * 100 + Number.EPSILON) * 100) / 100;
};

/**
 * Compute percentage change between current and previous period.
 * Returns null when previous === 0 (so UI can show "N/A" instead of misleading 100%).
 */
export const calcPeriodChangePct = (current = 0, previous = 0) => {
  const prev = Number(previous) || 0;
  if (prev <= 0) return null;
  const curr = Number(current) || 0;
  return Math.round((((curr - prev) / prev) * 100 + Number.EPSILON) * 100) / 100;
};

/**
 * Resolve documented Asia/Kolkata (IST) date boundaries for dashboard filters or custom ranges.
 */
export const resolveDateBounds = ({ dateRange, startDate, endDate } = {}) => {
  if (startDate || endDate) {
    const start = startDate ? new Date(`${startDate}T00:00:00+05:30`) : new Date(0);
    const end = endDate ? new Date(`${endDate}T23:59:59.999+05:30`) : new Date();
    return {
      startDate: Number.isNaN(start.getTime()) ? new Date(0) : start,
      endDate: Number.isNaN(end.getTime()) ? new Date() : end,
      label: `${startDate || 'Start'} to ${endDate || 'Today'}`
    };
  }

  let start = new Date(0);
  let end = new Date();

  if (dateRange === 'Today') {
    start = istStartOfDay();
    end = new Date(istTomorrow().getTime() - 1);
  } else if (dateRange === 'Last 7 Days') {
    start = new Date(istStartOfDay().getTime() - 6 * 24 * 60 * 60 * 1000);
    end = new Date(istTomorrow().getTime() - 1);
  } else if (dateRange === 'This Month') {
    start = istStartOfMonth();
    end = new Date(istTomorrow().getTime() - 1);
  } else if (dateRange === 'This Year') {
    start = istStartOfYear();
    end = new Date(istTomorrow().getTime() - 1);
  }

  return {
    startDate: start,
    endDate: end,
    label: dateRange || 'All Time'
  };
};

/**
 * Canonical financial P&L summary for a given IST date window.
 * Excludes cancelled orders and clearly separates sales, collections, receivables, purchases, and expenses.
 */
export const getCanonicalFinancialSummary = async ({ dateRange, startDate, endDate } = {}) => {
  const bounds = resolveDateBounds({ dateRange, startDate, endDate });
  const hasStart = bounds.startDate.getTime() > 0;

  const orderDateMatch = hasStart
    ? {
        $or: [
          { scheduledDeliveryDate: { $gte: bounds.startDate, $lte: bounds.endDate } },
          { scheduledDeliveryDate: { $exists: false }, createdAt: { $gte: bounds.startDate, $lte: bounds.endDate } },
          { scheduledDeliveryDate: null, createdAt: { $gte: bounds.startDate, $lte: bounds.endDate } }
        ]
      }
    : {};

  const activeSalesMatch = {
    $and: [
      orderDateMatch,
      { orderStatus: { $ne: 'Cancelled' } },
      { deliveryStatus: { $ne: 'Cancelled' } },
      { $or: [{ isPaid: true }, { isDelivered: true }] }
    ]
  };

  const [ordersAgg, purchasesAgg, expensesAgg] = await Promise.all([
    Order.aggregate([
      { $match: activeSalesMatch },
      {
        $group: {
          _id: null,
          grossSales: { $sum: '$totalPrice' },
          totalRefunds: { $sum: { $ifNull: ['$refundedAmount', 0] } },
          netSales: {
            $sum: { $max: [0, { $subtract: ['$totalPrice', { $ifNull: ['$refundedAmount', 0] }] }] }
          },
          recordedCogs: { $sum: { $ifNull: ['$totalCogs', 0] } },
          orderCount: { $sum: 1 },
          shopRevenue: {
            $sum: { $cond: [{ $eq: ['$orderSource', 'POS'] }, '$totalPrice', 0] }
          },
          webRevenue: {
            $sum: {
              $cond: [
                { $and: [{ $ne: ['$orderSource', 'POS'] }, { $not: ['$subscription'] }] },
                '$totalPrice',
                0
              ]
            }
          },
          subscriptionRevenue: {
            $sum: {
              $cond: [
                { $and: [{ $ne: ['$orderSource', 'POS'] }, { $ifNull: ['$subscription', false] }] },
                '$totalPrice',
                0
              ]
            }
          },
          cashCollected: {
            $sum: {
              $cond: [
                { $eq: ['$isPaid', true] },
                '$totalPrice',
                { $ifNull: ['$creditPaidAmount', 0] }
              ]
            }
          },
          creditReceivablesInPeriod: {
            $sum: {
              $cond: [
                { $eq: ['$isPaid', true] },
                0,
                { $max: [0, { $subtract: ['$totalPrice', { $ifNull: ['$creditPaidAmount', 0] }] }] }
              ]
            }
          }
        }
      }
    ]),
    Purchase.aggregate([
      {
        $match: {
          ...(hasStart ? { date: { $gte: bounds.startDate, $lte: bounds.endDate } } : {}),
          status: { $nin: ['Cancelled', 'Rejected', 'Draft'] }
        }
      },
      {
        $group: {
          _id: null,
          totalPurchases: { $sum: '$totalCost' },
          totalLitres: { $sum: '$quantity' },
          purchaseCount: { $sum: 1 }
        }
      }
    ]),
    Expense.aggregate([
      { $match: hasStart ? { createdAt: { $gte: bounds.startDate, $lte: bounds.endDate } } : {} },
      { $group: { _id: null, totalExpenses: { $sum: '$amount' }, expenseCount: { $sum: 1 } } }
    ])
  ]);

  const o = ordersAgg[0] || {};
  const p = purchasesAgg[0] || {};
  const e = expensesAgg[0] || {};

  const netSales = roundMoney(o.netSales || 0);
  const shopRevenue = roundMoney(o.shopRevenue || 0);
  const webRevenue = roundMoney(o.webRevenue || 0);
  const subscriptionRevenue = roundMoney(o.subscriptionRevenue || 0);
  const cashCollected = roundMoney(o.cashCollected || 0);
  const creditReceivablesInPeriod = roundMoney(o.creditReceivablesInPeriod || 0);
  const totalPurchases = roundMoney(p.totalPurchases || 0);
  const recordedCogs = roundMoney(o.recordedCogs || 0);
  const totalExpenses = roundMoney(e.totalExpenses || 0);

  // Use totalPurchases as procurement cost basis when same-day milk has no opening/closing inventory
  const cogsBasis = totalPurchases > 0 ? totalPurchases : recordedCogs;
  const grossProfit = roundMoney(netSales - cogsBasis);
  const operatingProfit = roundMoney(grossProfit - totalExpenses);
  const netProfit = operatingProfit;

  return {
    scope: {
      currency: 'INR',
      timezone: 'Asia/Kolkata',
      period: bounds.label,
      startDate: bounds.startDate.toISOString(),
      endDate: bounds.endDate.toISOString(),
      accountingBasis:
        'Accrual Sales (Paid + Delivered Credit Bills, excluding Cancelled) minus Period Procurement Purchases & Operating Expenses'
    },
    sales: {
      netSales,
      shopRevenue,
      webRevenue,
      subscriptionRevenue,
      orderCount: o.orderCount || 0
    },
    collections: {
      cashCollected,
      creditReceivablesInPeriod
    },
    costs: {
      totalPurchases,
      totalLitres: roundMoney(p.totalLitres || 0),
      purchaseCount: p.purchaseCount || 0,
      recordedOrderCogs: recordedCogs,
      operatingExpenses: totalExpenses,
      expenseCount: e.expenseCount || 0
    },
    profitability: {
      grossProfit,
      grossMarginPct: calcMarginPct(grossProfit, netSales),
      operatingProfit,
      netProfit,
      netMarginPct: calcMarginPct(netProfit, netSales)
    }
  };
};

/**
 * Read-only cross-ledger reconciliation snapshot across Sales, Purchases, Financier,
 * Wallet, Inventory, and Customer Receivables (with aging buckets).
 * Never mutates any database records.
 */
export const getReconciliationSnapshot = async () => {
  const [
    allPurchases,
    allFinanciers,
    allFinancierTxns,
    allUsersWithWallet,
    allWalletTxns,
    allProducts,
    unpaidPosOrders
  ] = await Promise.all([
    Purchase.find({ status: { $nin: ['Cancelled', 'Rejected'] } }).sort({ date: -1 }).lean(),
    Financier.find().lean(),
    FinancierTransaction.find().sort({ date: 1, createdAt: 1, _id: 1 }).lean(),
    User.find({ walletBalance: { $ne: 0 } }).select('name phone walletBalance').lean(),
    WalletTransaction.find().select('type amount status').lean(),
    Product.find().select('name sku stock purchasePrice price category').lean(),
    Order.find({
      orderSource: 'POS',
      isPaid: false,
      orderStatus: { $ne: 'Cancelled' }
    })
      .select('totalPrice creditPaidAmount createdAt scheduledDeliveryDate creditDueDate customerName')
      .lean()
  ]);

  // 1. Purchases Reconciliation
  const purchaseTotalCost = roundMoney(allPurchases.reduce((s, p) => s + (Number(p.totalCost) || 0), 0));
  const purchaseTotalPaid = roundMoney(allPurchases.reduce((s, p) => s + (Number(p.paidAmount) || 0), 0));
  const purchaseRowMismatches = [];
  for (const p of allPurchases) {
    const expected = roundMoney((Number(p.quantity) || 0) * (Number(p.rate) || 0));
    const actual = roundMoney(p.totalCost || 0);
    if (Math.abs(expected - actual) > 0.5) {
      purchaseRowMismatches.push({
        reference: p.poNumber || String(p._id),
        expected,
        actual,
        difference: roundMoney(actual - expected)
      });
    }
  }

  // 2. Financier Reconciliation (Purchases vs FinancierTransaction entries)
  const financierProfilesFinanced = roundMoney(allFinanciers.reduce((s, f) => s + (Number(f.totalFinanced) || 0), 0));
  const financierProfilesRepaid = roundMoney(allFinanciers.reduce((s, f) => s + (Number(f.totalRepaid) || 0), 0));
  const financierProfilesOutstanding = roundMoney(
    allFinanciers.reduce((s, f) => s + (Number(f.currentOutstanding) || 0), 0)
  );

  let txnFinancedSum = 0;
  let txnRepaidSum = 0;
  const financedByPurchaseId = new Map();
  const financedByDate = new Map();

  for (const tx of allFinancierTxns) {
    const amt = Number(tx.amount) || 0;
    if (tx.type === 'FINANCED') {
      txnFinancedSum += amt;
      if (tx.purchaseId) {
        const key = String(tx.purchaseId);
        financedByPurchaseId.set(key, roundMoney((financedByPurchaseId.get(key) || 0) + amt));
      }
      const dateKey = new Date(tx.date).toISOString().slice(0, 10);
      financedByDate.set(dateKey, roundMoney((financedByDate.get(dateKey) || 0) + amt));
    } else if (tx.type === 'REPAYMENT') {
      txnRepaidSum += amt;
    }
  }
  txnFinancedSum = roundMoney(txnFinancedSum);
  txnRepaidSum = roundMoney(txnRepaidSum);

  const financierDiscrepancies = [];
  for (const p of allPurchases) {
    const pCost = roundMoney(p.totalCost || 0);
    const dateKey = new Date(p.date).toISOString().slice(0, 10);
    const linkedAmt = financedByPurchaseId.get(String(p._id));
    const dateAmt = financedByDate.get(dateKey) || 0;
    const matchedAmt = linkedAmt !== undefined ? linkedAmt : dateAmt;
    if (Math.abs(pCost - matchedAmt) > 0.5) {
      financierDiscrepancies.push({
        reference: p.poNumber || String(p._id),
        date: dateKey,
        purchaseAmount: pCost,
        financedAmount: matchedAmt,
        difference: roundMoney(pCost - matchedAmt),
        status: matchedAmt === 0 ? 'Unmatched Purchase' : matchedAmt > pCost ? 'Overfunded' : 'Partially Funded'
      });
    }
  }

  // 3. Wallet Reconciliation
  const walletUserSum = roundMoney(allUsersWithWallet.reduce((s, u) => s + (Number(u.walletBalance) || 0), 0));
  let walletCredits = 0;
  let walletDebits = 0;
  for (const wt of allWalletTxns) {
    if (wt.status === 'Failed' || wt.status === 'Pending') continue;
    const amt = Number(wt.amount) || 0;
    if (wt.type === 'Credit' || wt.type === 'credit') walletCredits += amt;
    else if (wt.type === 'Debit' || wt.type === 'debit') walletDebits += amt;
  }
  walletCredits = roundMoney(walletCredits);
  walletDebits = roundMoney(walletDebits);
  const walletLedgerNet = roundMoney(walletCredits - walletDebits);

  // 4. Inventory Reconciliation
  const negativeStockItems = allProducts
    .filter((p) => (Number(p.stock) || 0) < 0)
    .map((p) => ({
      name: p.name,
      sku: p.sku || `MIL-${String(p._id).slice(-6).toUpperCase()}`,
      stock: Number(p.stock) || 0,
      valuation: roundMoney((Number(p.stock) || 0) * (Number(p.purchasePrice) || 0))
    }));

  const skuCounts = new Map();
  for (const p of allProducts) {
    const sku = p.sku || `MIL-${String(p._id).slice(-6).toUpperCase()}`;
    skuCounts.set(sku, (skuCounts.get(sku) || 0) + 1);
  }
  const duplicateSkus = Array.from(skuCounts.entries())
    .filter(([, count]) => count > 1)
    .map(([sku, count]) => ({ sku, count }));

  const totalInventoryValuation = roundMoney(
    allProducts.reduce((s, p) => s + (Number(p.stock) || 0) * (Number(p.purchasePrice) || 0), 0)
  );

  // 5. Customer Credit Receivables & Aging Buckets
  const nowMs = Date.now();
  const aging = {
    notYetDue: { count: 0, amount: 0 },
    days1to7: { count: 0, amount: 0 },
    days8to30: { count: 0, amount: 0 },
    days31to60: { count: 0, amount: 0 },
    days61Plus: { count: 0, amount: 0 }
  };
  let totalReceivables = 0;
  let overdueReceivables = 0;

  for (const o of unpaidPosOrders) {
    const dueAmt = roundMoney(Math.max(0, (Number(o.totalPrice) || 0) - (Number(o.creditPaidAmount) || 0)));
    if (dueAmt <= 0) continue;
    totalReceivables = roundMoney(totalReceivables + dueAmt);
    const dueDate = o.creditDueDate
      ? new Date(o.creditDueDate)
      : new Date(new Date(o.scheduledDeliveryDate || o.createdAt).getTime() + 15 * 24 * 60 * 60 * 1000);
    // Overdue from the moment it falls due, as the alerts and the POS count it.
    const daysOverdue = Math.ceil((nowMs - dueDate.getTime()) / (24 * 60 * 60 * 1000));

    if (daysOverdue <= 0) {
      aging.notYetDue.count += 1;
      aging.notYetDue.amount = roundMoney(aging.notYetDue.amount + dueAmt);
    } else {
      overdueReceivables = roundMoney(overdueReceivables + dueAmt);
      if (daysOverdue <= 7) {
        aging.days1to7.count += 1;
        aging.days1to7.amount = roundMoney(aging.days1to7.amount + dueAmt);
      } else if (daysOverdue <= 30) {
        aging.days8to30.count += 1;
        aging.days8to30.amount = roundMoney(aging.days8to30.amount + dueAmt);
      } else if (daysOverdue <= 60) {
        aging.days31to60.count += 1;
        aging.days31to60.amount = roundMoney(aging.days31to60.amount + dueAmt);
      } else {
        aging.days61Plus.count += 1;
        aging.days61Plus.amount = roundMoney(aging.days61Plus.amount + dueAmt);
      }
    }
  }

  return {
    generatedAt: new Date().toISOString(),
    purchases: {
      expectedAmount: purchaseTotalCost,
      actualAmount: purchaseTotalPaid,
      difference: roundMoney(purchaseTotalCost - purchaseTotalPaid),
      recordCount: allPurchases.length,
      rowMismatches: purchaseRowMismatches,
      status: purchaseRowMismatches.length === 0 ? 'Matched' : 'Attention Required'
    },
    financier: {
      purchaseTotalCost,
      financierFundedTotal: txnFinancedSum,
      financierRepaidTotal: txnRepaidSum,
      financierOutstanding: roundMoney(txnFinancedSum - txnRepaidSum),
      profileVsLedgerDiff: roundMoney(financierProfilesOutstanding - (txnFinancedSum - txnRepaidSum)),
      purchaseVsFinancierDiff: roundMoney(purchaseTotalCost - txnFinancedSum),
      discrepancies: financierDiscrepancies,
      recordCount: allFinancierTxns.length,
      status:
        Math.abs(purchaseTotalCost - txnFinancedSum) < 1 &&
        Math.abs(financierProfilesOutstanding - (txnFinancedSum - txnRepaidSum)) < 1
          ? 'Matched'
          : 'Cross-Ledger Mismatch'
    },
    wallet: {
      expectedAmount: walletLedgerNet,
      actualAmount: walletUserSum,
      difference: roundMoney(walletUserSum - walletLedgerNet),
      totalCredits: walletCredits,
      totalDebits: walletDebits,
      activeWallets: allUsersWithWallet.length,
      status: Math.abs(walletUserSum - walletLedgerNet) < 1 ? 'Matched' : 'Mismatch'
    },
    inventory: {
      totalProducts: allProducts.length,
      totalValuation: totalInventoryValuation,
      negativeStockItems,
      duplicateSkus,
      status: negativeStockItems.length === 0 && duplicateSkus.length === 0 ? 'Healthy' : 'Attention Required'
    },
    receivables: {
      totalReceivables,
      overdueReceivables,
      unpaidBillCount: unpaidPosOrders.length,
      aging,
      status: overdueReceivables > 0 ? 'Overdue Balances Present' : 'Current'
    }
  };
};

/**
 * Shared canonical POS Khata calculation for a single customer or set of orders.
 * Used identically by both the Shop Customers summary (/api/erp/pos/credit-customers)
 * and individual Customer Detail (/api/erp/pos/credit-customers/:id/details).
 *
 * Excludes cancelled and soft-deleted orders.
 * Handles full settlements (isPaid: true), partial settlements (creditPaidAmount > 0),
 * and returns a per-order payments breakdown without double counting.
 */
export const computeCustomerKhataStats = (orders = [], now = new Date()) => {
  let totalBilledAmount = 0;
  let totalPaidAmount = 0;
  let totalDue = 0;
  let overdueAmount = 0;
  let unpaidCount = 0;
  let paidOrdersCount = 0;
  let totalMilkLitres = 0;
  const paymentRecords = [];

  for (const ord of orders) {
    if (!ord) continue;
    if (ord.orderStatus === 'Cancelled' || ord.deliveryStatus === 'Cancelled' || ord.isDeleted) {
      continue;
    }

    const ordTotal = roundMoney(ord.totalPrice || 0);
    const ordPaid = ord.isPaid
      ? ordTotal
      : roundMoney(Math.min(ordTotal, Math.max(0, Number(ord.creditPaidAmount) || 0)));
    const ordDue = ord.isPaid ? 0 : roundMoney(Math.max(0, ordTotal - ordPaid));

    totalBilledAmount = roundMoney(totalBilledAmount + ordTotal);
    totalPaidAmount = roundMoney(totalPaidAmount + ordPaid);
    totalDue = roundMoney(totalDue + ordDue);

    if (ordDue > 0) {
      unpaidCount += 1;
      const dueDt = ord.creditDueDate ? new Date(ord.creditDueDate) : null;
      if (dueDt && !Number.isNaN(dueDt.getTime()) && dueDt < now) {
        overdueAmount = roundMoney(overdueAmount + ordDue);
      }
    } else if (ordPaid > 0) {
      paidOrdersCount += 1;
    }

    if (ordPaid > 0) {
      paymentRecords.push({
        orderId: String(ord._id || ''),
        customerName:
          (ord.user && typeof ord.user === 'object' ? ord.user.name : null) ||
          ord.name ||
          ord.customerName ||
          'Customer',
        paymentDate: ord.creditSettledAt || ord.paidAt || ord.updatedAt || ord.createdAt,
        saleDate: ord.scheduledDeliveryDate || ord.createdAt,
        amount: ordPaid,
        orderTotal: ordTotal,
        method: ord.creditSettledMethod || ord.paymentMethod || 'Recorded Settlement',
        reference: ord.billNumber || String(ord._id || '').slice(-6),
        status: ord.isPaid ? 'Settled' : 'Partial'
      });
    }

    if (Array.isArray(ord.orderItems)) {
      for (const item of ord.orderItems) {
        const itemName = (item.name || '').toLowerCase();
        const itemUnit = (item.unit || '').toLowerCase();
        const qty = Number(item.qty) || 0;
        if (
          itemName.includes('milk') ||
          itemUnit.includes('litre') ||
          itemUnit.includes('liter') ||
          itemUnit.includes('l')
        ) {
          totalMilkLitres += itemUnit.includes('500') || itemName.includes('500') ? qty * 0.5 : qty;
        }
      }
    }
  }

  return {
    totalBilledAmount,
    totalPaidAmount,
    totalDue,
    overdueAmount,
    unpaidCount,
    paidOrdersCount,
    totalMilkLitres: roundMoney(totalMilkLitres),
    paymentRecords
  };
};

/**
 * Extract all allocated Order (delivery) IDs referenced by a KhataBill.
 */
export const getBillAllocatedOrderIds = (bill) => {
  const ids = new Set();
  if (!bill) return ids;
  if (Array.isArray(bill.orders)) {
    for (const oid of bill.orders) {
      if (oid) ids.add(String(oid));
    }
  }
  if (Array.isArray(bill.dailyDeliveries)) {
    for (const d of bill.dailyDeliveries) {
      if (d?.orderId) ids.add(String(d.orderId));
    }
  }
  return ids;
};

/**
 * Exclude deliveries already allocated to any existing active KhataBill.
 * Enforces backend duplicate-billing prevention before creating a new invoice.
 */
export const filterUnbilledDeliveries = (candidateOrders = [], existingBills = []) => {
  const activeBills = (existingBills || []).filter(
    (b) => b && !b.isDeleted && b.status !== 'Cancelled' && b.status !== 'Voided' && b.status !== 'Superseded'
  );

  const billedOrderToBill = new Map();
  for (const b of activeBills) {
    const label = b.billNumber || String(b._id || '').slice(-6);
    for (const oid of getBillAllocatedOrderIds(b)) {
      if (!billedOrderToBill.has(oid)) {
        billedOrderToBill.set(oid, label);
      }
    }
  }

  const eligibleOrders = [];
  const alreadyBilledOrders = [];
  const overlappingBillNumbers = new Set();

  for (const o of candidateOrders || []) {
    if (!o || o.orderStatus === 'Cancelled' || o.deliveryStatus === 'Cancelled' || o.isDeleted) continue;
    const oid = String(o._id || '');
    if (oid && billedOrderToBill.has(oid)) {
      const billNum = billedOrderToBill.get(oid);
      overlappingBillNumbers.add(billNum);
      alreadyBilledOrders.push({ orderId: oid, amount: roundMoney(o.totalPrice || 0), existingBill: billNum });
    } else {
      eligibleOrders.push(o);
    }
  }

  return {
    eligibleOrders,
    alreadyBilledOrders,
    overlappingBillNumbers: Array.from(overlappingBillNumbers)
  };
};

/**
 * Read-only detector for overlapping KhataBill billing periods and duplicate
 * delivery-ID allocations, plus unbilled delivered value tracking.
 * Never mutates, deletes, or voids historical bills.
 */
export const detectOverlappingKhataBills = (bills = [], orders = []) => {
  const activeBills = (bills || []).filter(
    (b) => b && !b.isDeleted && b.status !== 'Cancelled' && b.status !== 'Voided' && b.status !== 'Superseded'
  );
  const activeUnpaid = activeBills.filter((b) => b.status !== 'Settled' && b.startDate && b.endDate);

  // 1. Track delivery-ID allocations across all active bills
  const deliveryToBills = new Map();
  const allAllocatedOrderIds = new Set();
  for (const b of activeBills) {
    const ref = b.billNumber || String(b._id || '').slice(-6);
    for (const oid of getBillAllocatedOrderIds(b)) {
      allAllocatedOrderIds.add(oid);
      if (!deliveryToBills.has(oid)) deliveryToBills.set(oid, []);
      deliveryToBills.get(oid).push({ id: String(b._id), billNumber: ref, status: b.status });
    }
  }

  const duplicateDeliveryIds = [];
  for (const [oid, list] of deliveryToBills.entries()) {
    if (list.length > 1) {
      duplicateDeliveryIds.push({ orderId: oid, bills: list.map((x) => x.billNumber) });
    }
  }

  // 2. Pairwise overlap inspection (both confirmed delivery-ID duplicates & date-range overlaps)
  const overlappingPairs = [];
  const overlappingBillIds = new Set();
  const billClassification = {};

  for (const b of activeUnpaid) {
    billClassification[String(b._id)] = 'Valid';
  }

  for (let i = 0; i < activeUnpaid.length; i++) {
    const a = activeUnpaid[i];
    const aStart = new Date(a.startDate).getTime();
    const aEnd = new Date(a.endDate).getTime();
    const aIds = getBillAllocatedOrderIds(a);

    for (let j = i + 1; j < activeUnpaid.length; j++) {
      const b = activeUnpaid[j];
      const bStart = new Date(b.startDate).getTime();
      const bEnd = new Date(b.endDate).getTime();
      const bIds = getBillAllocatedOrderIds(b);

      const sharedIds = [];
      for (const oid of aIds) {
        if (bIds.has(oid)) sharedIds.push(oid);
      }

      const datesOverlap = aStart <= bEnd && bStart <= aEnd;
      if (sharedIds.length > 0 || datesOverlap) {
        overlappingBillIds.add(String(a._id));
        overlappingBillIds.add(String(b._id));
        const kind = sharedIds.length > 0 ? 'Confirmed Duplicate Allocation' : 'Potential Overlap';
        if (billClassification[String(a._id)] !== 'Confirmed Duplicate Allocation') {
          billClassification[String(a._id)] = kind;
        }
        if (billClassification[String(b._id)] !== 'Confirmed Duplicate Allocation') {
          billClassification[String(b._id)] = kind;
        }
        overlappingPairs.push({
          billA: a.billNumber || String(a._id).slice(-6),
          billB: b.billNumber || String(b._id).slice(-6),
          amountA: roundMoney(a.totalAmount || 0),
          amountB: roundMoney(b.totalAmount || 0),
          sharedDeliveryCount: sharedIds.length,
          classification: kind
        });
      }
    }
  }

  const sumActiveUnpaidBills = roundMoney(
    activeUnpaid.reduce((sum, b) => sum + (Number(b.totalAmount) || 0), 0)
  );

  // 3. Unbilled delivered orders (non-cancelled, non-paid POS orders not in any active bill)
  let unbilledDeliveredValue = 0;
  let unbilledDeliveriesCount = 0;
  for (const o of orders || []) {
    if (!o || o.orderStatus === 'Cancelled' || o.deliveryStatus === 'Cancelled' || o.isDeleted) continue;
    if (o.isPaid) continue;
    const oid = String(o._id || '');
    if (!allAllocatedOrderIds.has(oid)) {
      const rem = roundMoney(Math.max(0, (Number(o.totalPrice) || 0) - (Number(o.creditPaidAmount) || 0)));
      if (rem > 0) {
        unbilledDeliveredValue = roundMoney(unbilledDeliveredValue + rem);
        unbilledDeliveriesCount += 1;
      }
    }
  }

  return {
    hasOverlaps: overlappingPairs.length > 0 || duplicateDeliveryIds.length > 0,
    overlappingPairs,
    overlappingBillIds: Array.from(overlappingBillIds),
    duplicateDeliveryCount: duplicateDeliveryIds.length,
    billClassification,
    sumActiveUnpaidBills,
    unbilledDeliveredValue,
    unbilledDeliveriesCount
  };
};
