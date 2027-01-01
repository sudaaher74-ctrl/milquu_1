import { refundableAmount } from '../services/orderRefunds.js';
import Purchase from '../models/Purchase.js';
import VendorPayment from '../models/VendorPayment.js';
import Expense from '../models/Expense.js';
import Procurement from '../models/Procurement.js';
import Wastage from '../models/Wastage.js';
import Order from '../models/Order.js';
import Product from '../models/Product.js';
import User from '../models/User.js';
import Subscription from '../models/Subscription.js';
import DeliveryStaff from '../models/DeliveryStaff.js';
import KhataBill from '../models/KhataBill.js';
import RecycleBin from '../models/RecycleBin.js';
import Financier from '../models/Financier.js';
import FinancierTransaction from '../models/FinancierTransaction.js';
import crypto from 'crypto';
import { exactCaseInsensitive, escapeRegex as escapeRegexText } from '../utils/regex.js';
import { normalisePhone, isValidPhone } from '../utils/phone.js';
import { istStartOfDay, istTomorrow, istDateKey, istStartOfMonth, istStartOfYear, IST_TIMEZONE } from '../utils/ist.js';
import { recordAudit } from '../utils/audit.js';
import {
  computeCustomerKhataStats,
  detectOverlappingKhataBills,
  filterUnbilledDeliveries,
  getBillAllocatedOrderIds,
  roundMoney
} from '../services/financialService.js';
import {
  moveStock, takeOrderStock, returnOrderStock, holdsStock, findProductByName, inProductUnit
} from '../services/stock.js';
import { channelOf, recordKhataPayment, shopCollections } from '../services/dayMoney.js';

// --- PURCHASES ---
/** The fields a purchase form may send; the stock it added is worked out here. */
const purchaseFields = ({ stockQty: _q, stockProduct: _p, ...rest }) => rest;

/** Add a purchase to its product's stock and note on it what was added. */
const addPurchaseStock = async (purchase, req) => {
  const product = await findProductByName(purchase.productName);
  purchase.stockProduct = product?._id;
  purchase.stockQty = product ? inProductUnit(purchase.quantity, purchase.unit, product.unit) : 0;
  if (purchase.stockQty) {
    await moveStock({
      productId: product._id, qty: purchase.stockQty, costPerUnit: purchase.totalCost / purchase.stockQty,
      purchaseId: purchase._id, type: 'purchase', source: 'Vendor', date: purchase.date, ref: purchase._id,
      note: `${purchase.poNumber} from ${purchase.supplierName}`, by: req.user?.name
    });
  }
  await purchase.save();
  return product;
};

/** Take back what a purchase added, before it is changed or deleted. */
const undoPurchaseStock = async (purchase, note, req) => {
  if (!purchase.stockQty) return;
  await moveStock({
    productId: purchase.stockProduct, qty: -purchase.stockQty, purchaseId: purchase._id,
    type: 'purchase', source: 'Vendor', date: purchase.date, ref: purchase._id, note, by: req.user?.name
  });
};

/** Remember what was last paid for a product and, if given, its new price. */
const updateProductRates = async (product, rate, sellingPrice) => {
  const set = { purchasePrice: rate };
  const price = sellingPrice === undefined || sellingPrice === '' ? 0 : Number(sellingPrice);
  if (price > 0) {
    set.price = price;
    set.marginPercentage = rate > 0 ? ((price - rate) / rate) * 100 : 100;
  }
  await Product.updateOne({ _id: product._id }, { $set: set });
};

/** The buying price in the product's own unit: ₹30 for a 500 ml pack is ₹60 a litre. */
const ratePerUnit = (purchase) => (purchase.stockQty ? purchase.totalCost / purchase.stockQty : purchase.rate);

/**
 * Lower what is recorded as paid for a purchase by `excess`, newest first, so
 * correcting a rate or quantity downwards also corrects the financier's khata.
 */
const reduceFinanced = async (purchase, excess) => {
  let left = roundMoney(excess);
  const rows = await FinancierTransaction.find({ purchaseId: purchase._id, type: 'FINANCED' }).sort({ createdAt: -1 });
  for (const row of rows) {
    if (left <= 0) break;
    const cut = roundMoney(Math.min(row.amount, left));
    left = roundMoney(left - cut);
    const fin = await Financier.findById(row.financier);
    if (fin) {
      fin.totalFinanced = roundMoney(Math.max(0, (fin.totalFinanced || 0) - cut));
      fin.currentOutstanding = roundMoney(Math.max(0, fin.totalFinanced - (fin.totalRepaid || 0)));
      await fin.save();
    }
    if (cut >= row.amount) await row.deleteOne();
    else {
      row.amount = roundMoney(row.amount - cut);
      if (fin) row.runningBalance = fin.currentOutstanding;
      await row.save();
    }
  }
};

const reducePaid = async (purchase, excess) => {
  let left = roundMoney(excess);
  for (const row of await VendorPayment.find({ purchaseId: purchase._id }).sort({ createdAt: -1 })) {
    if (left <= 0) break;
    const cut = roundMoney(Math.min(row.amount, left));
    left = roundMoney(left - cut);
    if (cut >= row.amount) await row.deleteOne();
    else {
      row.amount = roundMoney(row.amount - cut);
      await row.save();
    }
  }
  await reduceFinanced(purchase, excess);
};

/** Make the financier's khata show exactly what was paid for one purchase. */
export const matchPurchaseToFinancier = async (req, res) => {
  try {
    const purchase = await Purchase.findById(req.params.id);
    if (!purchase) return res.status(404).json({ message: 'Purchase not found' });
    const rows = await FinancierTransaction.find({ purchaseId: purchase._id, type: 'FINANCED' });
    const financed = roundMoney(rows.reduce((sum, r) => sum + r.amount, 0));
    const difference = roundMoney((purchase.paidAmount || 0) - financed);
    if (Math.abs(difference) < 0.01) return res.json({ message: 'Already matched', difference: 0 });

    if (difference < 0) {
      await reduceFinanced(purchase, -difference);
    } else {
      const fin = (purchase.financierId && await Financier.findById(purchase.financierId))
        || await Financier.findOne({ isActive: true });
      if (!fin) return res.status(400).json({ message: 'Add a financier first' });
      fin.totalFinanced = roundMoney((fin.totalFinanced || 0) + difference);
      fin.currentOutstanding = roundMoney(Math.max(0, fin.totalFinanced - (fin.totalRepaid || 0)));
      await fin.save();
      await FinancierTransaction.create({
        transactionId: `FTX-${Date.now()}`, financier: fin._id, financierName: fin.name, type: 'FINANCED',
        amount: difference, date: purchase.date, paymentMode: purchase.paymentMode || 'Cash',
        reference: `PO: ${purchase.poNumber}`, linkedVendor: purchase.supplierName, purchaseId: purchase._id,
        notes: `Purchase ${purchase.poNumber} added to khata later`, runningBalance: fin.currentOutstanding
      });
      Object.assign(purchase, { paidByFinancier: true, financierId: fin._id, financierName: fin.name });
      await purchase.save();
    }
    await recordAudit(req, {
      action: 'financier.match', entity: 'Purchase', entityId: purchase._id,
      summary: `Matched ${purchase.poNumber} to the financier khata (₹${financed} → ₹${purchase.paidAmount || 0})`
    });
    res.json({ message: `${purchase.poNumber} now matches`, difference });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getPurchases = async (req, res) => {
  try {
    const purchases = await Purchase.find({}).sort({ createdAt: -1 });
    res.json(purchases);
  } catch (error) {
    res.status(500).json({ message: 'Server Error' });
  }
};

export const createPurchase = async (req, res) => {
  try {
    const { sellingPrice, ...purchaseData } = purchaseFields(req.body);
    
    const quantity = Number(purchaseData.quantity) || 0;
    const rate = Number(purchaseData.rate) || 0;
    const totalCost = quantity * rate;
    
    let paidAmount = Number(purchaseData.paidAmount) || 0;
    if (purchaseData.status === 'Paid' && paidAmount === 0) {
      paidAmount = totalCost;
    }
    const balanceAmount = Math.max(0, totalCost - paidAmount);
    let status = purchaseData.status || (balanceAmount === 0 ? 'Paid' : (paidAmount > 0 ? 'Partial' : 'Pending'));

    const payments = Array.isArray(purchaseData.payments) ? [...purchaseData.payments] : [];
    if (paidAmount > 0 && payments.length === 0) {
      payments.push({
        amount: paidAmount,
        date: purchaseData.date || new Date(),
        paymentMode: purchaseData.paymentMode || 'Cash',
        reference: purchaseData.reference || 'Initial Payment',
        notes: purchaseData.notes || ''
      });
    }

    const poNumber = purchaseData.poNumber || `PO-${Date.now().toString().slice(-6)}`;

    const purchase = new Purchase({
      ...purchaseData,
      poNumber,
      quantity,
      rate,
      totalCost,
      paidAmount,
      balanceAmount,
      status,
      payments,
      paidByFinancier: purchaseData.paidByFinancier ?? false,
      financierId: purchaseData.financierId || null
    });

    const createdPurchase = await purchase.save();

    // Record VendorPayment entry if initial payment was made
    if (paidAmount > 0) {
      try {
        const vendorPayment = await VendorPayment.create({
          paymentId: `VP-${Date.now().toString().slice(-6)}`,
          supplierName: purchaseData.supplierName,
          supplierPhone: purchaseData.supplierPhone || '',
          purchaseId: createdPurchase._id,
          poNumber: createdPurchase.poNumber,
          amount: paidAmount,
          paymentMode: purchaseData.paymentMode || 'Cash',
          reference: purchaseData.reference || 'On Purchase',
          date: purchaseData.date || new Date(),
          notes: `Payment for ${createdPurchase.poNumber}`
        });

        // Auto-link to Financier if paidByFinancier is true or defaulted for vendor procurement
        const shouldLinkFinancier = purchaseData.paidByFinancier !== false;
        if (shouldLinkFinancier) {
          const fin = purchaseData.financierId 
            ? await Financier.findById(purchaseData.financierId) 
            : await Financier.findOne({ isActive: true });
          if (fin) {
            fin.totalFinanced = (fin.totalFinanced || 0) + paidAmount;
            fin.currentOutstanding = Math.max(0, (fin.totalFinanced || 0) - (fin.totalRepaid || 0));
            await fin.save();

            await FinancierTransaction.create({
              transactionId: `FTX-${Date.now().toString().slice(-6)}`,
              financier: fin._id,
              financierName: fin.name,
              type: 'FINANCED',
              amount: paidAmount,
              date: purchaseData.date || new Date(),
              paymentMode: purchaseData.paymentMode || 'Cash',
              reference: purchaseData.reference || `PO: ${createdPurchase.poNumber}`,
              linkedVendor: (purchaseData.supplierName || '').trim(),
              purchaseId: createdPurchase._id,
              vendorPaymentId: vendorPayment._id,
              notes: `Milk purchase ${createdPurchase.poNumber} financed by ${fin.name}`,
              runningBalance: fin.currentOutstanding
            });

            createdPurchase.paidByFinancier = true;
            createdPurchase.financierId = fin._id;
            createdPurchase.financierName = fin.name;
            await createdPurchase.save();
          }
        }
      } catch (err) {
        console.error('Failed to record initial vendor payment');
      }
    }

    const product = await addPurchaseStock(createdPurchase, req);
    if (product) await updateProductRates(product, ratePerUnit(createdPurchase), sellingPrice);

    res.status(201).json(createdPurchase);
  } catch (error) {
    res.status(400).json({ message: 'Invalid purchase data', error: error.message });
  }
};

export const updatePurchase = async (req, res) => {
  try {
    const purchase = await Purchase.findById(req.params.id);
    if (!purchase) {
      return res.status(404).json({ message: 'Purchase not found' });
    }

    const { sellingPrice, ...purchaseData } = purchaseFields(req.body);
    const quantity = Number(purchaseData.quantity) || 0;
    const rate = Number(purchaseData.rate) || 0;
    const totalCost = quantity * rate;
    const nextDate = purchaseData.date ? new Date(purchaseData.date) : purchase.date;
    // Purchases older than stock tracking never added stock, so editing them
    // must not either. Marking one paid changes nothing on the shelf.
    const stockChanges = purchase.stockQty != null && (
      quantity !== purchase.quantity || rate !== purchase.rate
      || (purchaseData.productName ?? purchase.productName) !== purchase.productName
      || (purchaseData.unit ?? purchase.unit) !== purchase.unit
      || nextDate.getTime() !== purchase.date.getTime());

    const previousPaidAmount = purchase.paidAmount || 0;
    let paidAmount = purchaseData.paidAmount !== undefined ? Number(purchaseData.paidAmount) : previousPaidAmount;
    if (purchaseData.status === 'Paid') {
      paidAmount = totalCost;
    }
    const balanceAmount = Math.max(0, totalCost - paidAmount);
    let status = purchaseData.status || (balanceAmount === 0 ? 'Paid' : (paidAmount > 0 ? 'Partial' : 'Pending'));

    const payments = Array.isArray(purchase.payments) ? [...purchase.payments] : [];
    if (paidAmount > previousPaidAmount) {
      const diff = paidAmount - previousPaidAmount;
      payments.push({
        amount: diff,
        date: purchaseData.date || new Date(),
        paymentMode: purchaseData.paymentMode || 'Cash',
        reference: purchaseData.reference || `Payment for ${purchase.poNumber}`,
        notes: purchaseData.notes || 'Payment on Purchase Update'
      });

      try {
        const vendorPayment = await VendorPayment.create({
          paymentId: `VP-${Date.now().toString().slice(-6)}`,
          supplierName: purchase.supplierName,
          supplierPhone: purchase.supplierPhone || '',
          purchaseId: purchase._id,
          poNumber: purchase.poNumber,
          amount: diff,
          paymentMode: purchaseData.paymentMode || 'Cash',
          reference: purchaseData.reference || 'On Purchase Update',
          date: purchaseData.date || new Date(),
          notes: `Payment for ${purchase.poNumber}`
        });

        // Link to Financier if purchase was or is flagged as paidByFinancier
        const shouldLinkFinancier = purchaseData.paidByFinancier === true || (purchaseData.paidByFinancier !== false && purchase.paidByFinancier);
        if (shouldLinkFinancier) {
          const finId = purchaseData.financierId || purchase.financierId;
          const fin = finId 
            ? await Financier.findById(finId) 
            : await Financier.findOne({ isActive: true });
          if (fin) {
            fin.totalFinanced = (fin.totalFinanced || 0) + diff;
            fin.currentOutstanding = Math.max(0, (fin.totalFinanced || 0) - (fin.totalRepaid || 0));
            await fin.save();

            await FinancierTransaction.create({
              transactionId: `FTX-${Date.now().toString().slice(-6)}`,
              financier: fin._id,
              financierName: fin.name,
              type: 'FINANCED',
              amount: diff,
              date: purchaseData.date || new Date(),
              paymentMode: purchaseData.paymentMode || 'Cash',
              reference: purchaseData.reference || `PO: ${purchase.poNumber}`,
              linkedVendor: (purchase.supplierName || '').trim(),
              purchaseId: purchase._id,
              vendorPaymentId: vendorPayment._id,
              notes: `Purchase ${purchase.poNumber} top-up financed by ${fin.name}`,
              runningBalance: fin.currentOutstanding
            });

            purchase.paidByFinancier = true;
            purchase.financierId = fin._id;
            purchase.financierName = fin.name;
          }
        }
      } catch (err) {
        console.error('Failed to record vendor payment on update');
      }
    }

    if (paidAmount < previousPaidAmount) {
      const excess = roundMoney(previousPaidAmount - paidAmount);
      await reducePaid(purchase, excess);
      let left = excess;
      for (const p of [...payments].reverse()) {
        const cut = Math.min(p.amount, left);
        p.amount = roundMoney(p.amount - cut);
        left = roundMoney(left - cut);
      }
    }

    if (stockChanges) await undoPurchaseStock(purchase, `${purchase.poNumber} edited`, req);
    Object.assign(purchase, purchaseData, {
      quantity, rate, totalCost, paidAmount, balanceAmount, status, payments: payments.filter((p) => p.amount > 0)
    });
    const updatedPurchase = await purchase.save();
    if (stockChanges) await addPurchaseStock(updatedPurchase, req);
    const product = await findProductByName(updatedPurchase.productName);
    if (product) await updateProductRates(product, ratePerUnit(updatedPurchase), sellingPrice);
    await recordAudit(req, {
      action: 'purchase.update',
      entity: 'Purchase',
      entityId: updatedPurchase._id,
      summary: `Edited purchase ${updatedPurchase.poNumber} from ${updatedPurchase.supplierName}: ₹${totalCost} (${status})`
    });

    res.json(updatedPurchase);
  } catch (error) {
    res.status(400).json({ message: 'Invalid purchase data', error: error.message });
  }
};

export const deletePurchase = async (req, res) => {
  try {
    const purchase = await Purchase.findById(req.params.id);
    if (!purchase) {
      return res.status(404).json({ message: 'Purchase not found' });
    }

    await undoPurchaseStock(purchase, `${purchase.poNumber} deleted`, req);

    // Reverse any FinancierTransactions tied to this purchase
    const finTxs = await FinancierTransaction.find({ purchaseId: purchase._id });
    for (const ftx of finTxs) {
      const fin = await Financier.findById(ftx.financier);
      if (fin) {
        if (ftx.type === 'FINANCED') {
          fin.totalFinanced = Math.max(0, (fin.totalFinanced || 0) - ftx.amount);
        } else if (ftx.type === 'REPAYMENT') {
          fin.totalRepaid = Math.max(0, (fin.totalRepaid || 0) - ftx.amount);
        }
        fin.currentOutstanding = Math.max(0, (fin.totalFinanced || 0) - (fin.totalRepaid || 0));
        await fin.save();
      }
    }
    await FinancierTransaction.deleteMany({ purchaseId: purchase._id });

    // Delete or unlink vendor payments tied specifically to this purchase
    await VendorPayment.deleteMany({ purchaseId: purchase._id });

    await purchase.deleteOne();
    await recordAudit(req, {
      action: 'purchase.delete',
      entity: 'Purchase',
      entityId: purchase._id,
      summary: `Deleted purchase ${purchase.poNumber} from ${purchase.supplierName} (₹${purchase.totalCost})`
    });

    res.json({ message: 'Purchase deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Server Error' });
  }
};

// --- VENDOR ACCOUNTING & LEDGER (KHATA) ---
export const recordVendorPayment = async (req, res) => {
  try {
    const { 
      supplierName, 
      supplierPhone = '', 
      purchaseId, 
      amount, 
      paymentMode = 'Cash', 
      reference = '', 
      date = new Date(), 
      notes = '',
      paidByFinancier = false,
      financierId = null
    } = req.body;
    
    if (!supplierName || !supplierName.trim()) {
      return res.status(400).json({ message: 'Supplier/Vendor name is required' });
    }
    const payAmount = Number(amount);
    if (!payAmount || payAmount <= 0) {
      return res.status(400).json({ message: 'Payment amount must be greater than 0' });
    }

    const paymentId = `VP-${Date.now().toString().slice(-6)}`;
    let linkedPoNumber = '';

    // If a specific purchase order is specified
    if (purchaseId) {
      const purchase = await Purchase.findById(purchaseId);
      if (purchase) {
        linkedPoNumber = purchase.poNumber;
        purchase.paidAmount = (purchase.paidAmount || 0) + payAmount;
        purchase.balanceAmount = Math.max(0, (purchase.totalCost || 0) - purchase.paidAmount);
        purchase.status = purchase.balanceAmount === 0 ? 'Paid' : 'Partial';
        purchase.payments.push({
          amount: payAmount,
          date,
          paymentMode,
          reference,
          notes
        });
        await purchase.save();
      }
    } else {
      // Allocate payment to unpaid purchases of this supplier from oldest to newest
      let remaining = payAmount;
      const unpaidPurchases = await Purchase.find({
        supplierName: exactCaseInsensitive(supplierName),
        status: { $in: ['Pending', 'Partial', 'Received'] }
      }).sort({ date: 1 });

      for (const pur of unpaidPurchases) {
        if (remaining <= 0) break;
        const curDue = pur.balanceAmount || Math.max(0, pur.totalCost - (pur.paidAmount || 0));
        if (curDue > 0) {
          const allocate = Math.min(remaining, curDue);
          pur.paidAmount = (pur.paidAmount || 0) + allocate;
          pur.balanceAmount = Math.max(0, pur.totalCost - pur.paidAmount);
          pur.status = pur.balanceAmount === 0 ? 'Paid' : 'Partial';
          pur.payments.push({
            amount: allocate,
            date,
            paymentMode,
            reference,
            notes
          });
          await pur.save();
          remaining -= allocate;
          if (!linkedPoNumber) linkedPoNumber = pur.poNumber;
        }
      }
    }

    const vendorPayment = new VendorPayment({
      paymentId,
      supplierName: supplierName.trim(),
      supplierPhone: supplierPhone || '',
      purchaseId: purchaseId || undefined,
      poNumber: linkedPoNumber,
      amount: payAmount,
      paymentMode,
      reference,
      date,
      notes
    });
    await vendorPayment.save();

    // If paid by financier, record in financier khata simultaneously
    if (paidByFinancier) {
      const fin = financierId 
        ? await Financier.findById(financierId) 
        : await Financier.findOne({ isActive: true });
      if (fin) {
        fin.totalFinanced = (fin.totalFinanced || 0) + payAmount;
        fin.currentOutstanding = Math.max(0, (fin.totalFinanced || 0) - (fin.totalRepaid || 0));
        await fin.save();

        const fTxn = new FinancierTransaction({
          transactionId: `FTX-${Date.now().toString().slice(-6)}`,
          financier: fin._id,
          financierName: fin.name,
          type: 'FINANCED',
          amount: payAmount,
          date,
          paymentMode: paymentMode || 'Cash',
          reference: reference || paymentId,
          linkedVendor: supplierName.trim(),
          purchaseId: purchaseId || undefined,
          vendorPaymentId: vendorPayment._id,
          notes: `Vendor bill payment to ${supplierName.trim()} paid by financier ${fin.name}. ${notes || ''}`.trim(),
          runningBalance: fin.currentOutstanding
        });
        await fTxn.save();
      }
    }

    await recordAudit(req, {
      action: 'vendor.payment',
      entity: 'Vendor',
      entityId: vendorPayment._id,
      summary: `Recorded ₹${payAmount} paid to ${supplierName.trim()} (${paymentMode})`
    });

    res.status(201).json({
      message: `Payment of ₹${payAmount} to ${supplierName} recorded successfully`,
      payment: vendorPayment
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to record vendor payment', error: error.message });
  }
};

export const getVendorsSummary = async (req, res) => {
  try {
    const purchases = await Purchase.find({}).sort({ date: -1 });
    const vendorPayments = await VendorPayment.find({}).sort({ date: -1 });

    const vendorMap = new Map();

    // Process purchases
    purchases.forEach((p) => {
      const sName = (p.supplierName || 'Unknown Vendor').trim();
      const key = sName.toLowerCase();

      if (!vendorMap.has(key)) {
        vendorMap.set(key, {
          supplierName: sName,
          supplierPhone: p.supplierPhone || '',
          supplierAddress: p.supplierAddress || '',
          supplierGst: p.supplierGst || '',
          totalPurchasesCount: 0,
          totalBilled: 0,
          products: {},
          lastPurchaseDate: null,
          purchases: []
        });
      }

      const v = vendorMap.get(key);
      if (!v.supplierPhone && p.supplierPhone) v.supplierPhone = p.supplierPhone;
      if (!v.supplierAddress && p.supplierAddress) v.supplierAddress = p.supplierAddress;
      if (!v.supplierGst && p.supplierGst) v.supplierGst = p.supplierGst;

      v.totalPurchasesCount += 1;
      v.totalBilled += p.totalCost || 0;
      v.purchases.push(p);

      // Track product breakdown
      const prodName = p.productName || 'Unspecified Product';
      if (!v.products[prodName]) {
        v.products[prodName] = {
          name: prodName,
          category: p.category || 'General',
          totalQty: 0,
          unit: p.unit || 'Litre',
          totalCost: 0
        };
      }
      v.products[prodName].totalQty += p.quantity || 0;
      v.products[prodName].totalCost += p.totalCost || 0;

      const pDate = new Date(p.date || p.createdAt);
      if (!v.lastPurchaseDate || pDate > new Date(v.lastPurchaseDate)) {
        v.lastPurchaseDate = pDate;
      }
    });

    // Group vendor payments by vendor key
    const paymentsByVendor = new Map();
    vendorPayments.forEach((vp) => {
      const key = (vp.supplierName || '').trim().toLowerCase();
      if (!paymentsByVendor.has(key)) paymentsByVendor.set(key, []);
      paymentsByVendor.get(key).push(vp);
    });

    const vendors = Array.from(vendorMap.values()).map((v) => {
      const key = v.supplierName.toLowerCase();
      const vPayments = paymentsByVendor.get(key) || [];
      const totalVpPaid = vPayments.reduce((sum, vp) => sum + (vp.amount || 0), 0);

      // Account for legacy/unlinked purchase payments not in VendorPayment
      let unrecordedPurchasePaid = 0;
      v.purchases.forEach((p) => {
        const vpForThisPO = vPayments
          .filter((vp) => (vp.purchaseId && String(vp.purchaseId) === String(p._id)) || (vp.poNumber && vp.poNumber === p.poNumber))
          .reduce((sum, vp) => sum + (vp.amount || 0), 0);
        const pPaid = p.paidAmount !== undefined ? p.paidAmount : (p.status === 'Paid' ? (p.totalCost || 0) : 0);
        if (pPaid > vpForThisPO) {
          unrecordedPurchasePaid += (pPaid - vpForThisPO);
        }
      });

      const totalPaid = totalVpPaid + unrecordedPurchasePaid;
      const balanceDue = Math.max(0, v.totalBilled - totalPaid);

      const { purchases: _pList, ...vendorData } = v;

      return {
        ...vendorData,
        totalPaid,
        balanceDue,
        status: balanceDue <= 0 ? 'Settled' : 'Pending Dues',
        productsList: Object.values(v.products)
      };
    });

    // Summary metrics across all vendors
    const summary = {
      totalVendors: vendors.length,
      totalBilledAll: vendors.reduce((acc, v) => acc + v.totalBilled, 0),
      totalPaidAll: vendors.reduce((acc, v) => acc + v.totalPaid, 0),
      totalOutstandingAll: vendors.reduce((acc, v) => acc + v.balanceDue, 0),
      vendorsWithDues: vendors.filter(v => v.balanceDue > 0).length
    };

    res.json({ vendors, summary });
  } catch (error) {
    res.status(500).json({ message: 'Failed to load vendors summary', error: error.message });
  }
};

export const getVendorLedger = async (req, res) => {
  try {
    const rawSupplier = decodeURIComponent(req.params.supplierName || '').trim();
    if (!rawSupplier) {
      return res.status(400).json({ message: 'Supplier name is required' });
    }

    const regex = exactCaseInsensitive(rawSupplier);
    const purchases = await Purchase.find({ supplierName: regex }).sort({ date: 1 });
    const payments = await VendorPayment.find({ supplierName: regex }).sort({ date: 1 });

    let latestPhone = '';
    let latestAddress = '';
    let latestGst = '';
    let totalBilled = 0;
    const productsMap = {};

    // Collect transactions
    const transactions = [];

    // 1. Add all Purchase Bills (Debits)
    purchases.forEach((p) => {
      if (p.supplierPhone) latestPhone = p.supplierPhone;
      if (p.supplierAddress) latestAddress = p.supplierAddress;
      if (p.supplierGst) latestGst = p.supplierGst;

      totalBilled += p.totalCost || 0;

      const prodName = p.productName || 'Product';
      if (!productsMap[prodName]) {
        productsMap[prodName] = {
          name: prodName,
          category: p.category,
          quantity: 0,
          unit: p.unit || 'Litre',
          totalCost: 0
        };
      }
      productsMap[prodName].quantity += p.quantity || 0;
      productsMap[prodName].totalCost += p.totalCost || 0;

      // Add Bill Entry
      transactions.push({
        id: p._id,
        date: p.date || p.createdAt,
        type: 'BILL',
        refNo: p.poNumber,
        category: p.category,
        productName: p.productName,
        quantity: p.quantity,
        unit: p.unit || 'Litre',
        rate: p.rate,
        debit: p.totalCost || 0, // We owe vendor
        credit: 0,
        notes: p.notes || ''
      });
    });

    // 2. Add all Vendor Payments from VendorPayment collection (Credits)
    payments.forEach((vp) => {
      transactions.push({
        id: vp._id,
        date: vp.date,
        type: 'PAYMENT',
        refNo: vp.paymentId || vp.reference || 'PAY',
        category: 'Payment',
        productName: vp.poNumber ? `Payment for ${vp.poNumber}` : 'Account Payment',
        quantity: 0,
        unit: '',
        rate: 0,
        debit: 0,
        credit: vp.amount || 0,
        paymentMode: vp.paymentMode || 'Cash',
        notes: vp.notes || ''
      });
    });

    // 3. Fallback for unlinked/legacy purchase payments not captured in VendorPayment
    purchases.forEach((p) => {
      const vpPaidForThisPO = payments
        .filter((vp) => (vp.purchaseId && String(vp.purchaseId) === String(p._id)) || (vp.poNumber && vp.poNumber === p.poNumber))
        .reduce((sum, vp) => sum + (vp.amount || 0), 0);

      const pPaidAmount = p.paidAmount !== undefined ? p.paidAmount : (p.status === 'Paid' ? (p.totalCost || 0) : 0);

      if (pPaidAmount > vpPaidForThisPO) {
        const unrecordedAmount = pPaidAmount - vpPaidForThisPO;
        transactions.push({
          id: `${p._id}-settled`,
          date: p.date || p.createdAt,
          type: 'PAYMENT',
          refNo: `${p.poNumber}-PAID`,
          category: 'Payment',
          productName: `Payment for ${p.poNumber}`,
          quantity: 0,
          unit: '',
          rate: 0,
          debit: 0,
          credit: unrecordedAmount,
          paymentMode: p.paymentMode || 'Cash',
          notes: 'Settled on purchase order'
        });
      }
    });

    // Sort transactions chronologically
    transactions.sort((a, b) => new Date(a.date) - new Date(b.date));

    // Calculate running balance
    let runningBalance = 0;
    let totalPaid = 0;

    transactions.forEach((tx) => {
      runningBalance += tx.debit - tx.credit;
      totalPaid += tx.credit;
      tx.balance = runningBalance;
    });

    res.json({
      vendor: {
        name: rawSupplier,
        phone: latestPhone,
        address: latestAddress,
        gst: latestGst
      },
      summary: {
        totalBilled,
        totalPaid,
        balanceDue: Math.max(0, runningBalance),
        purchaseCount: purchases.length,
        paymentCount: transactions.filter(t => t.type === 'PAYMENT').length
      },
      productsBreakdown: Object.values(productsMap),
      transactions
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to generate vendor ledger', error: error.message });
  }
};

// --- EXPENSES ---
export const getExpenses = async (req, res) => {
  try {
    const expenses = await Expense.find({}).sort({ createdAt: -1 });
    res.json(expenses);
  } catch (error) {
    res.status(500).json({ message: 'Server Error' });
  }
};

export const createExpense = async (req, res) => {
  try {
    const data = { ...req.body };
    if (!data.expenseId) {
      data.expenseId = `EXP-${Math.floor(1000 + Math.random() * 9000)}`;
    }
    if (!data.paidTo) {
      data.paidTo = 'Shop Counter';
    }
    if (!data.paymentMethod) {
      data.paymentMethod = 'Cash';
    }
    if (!data.date) {
      data.date = new Date();
    }
    const expense = new Expense(data);
    const createdExpense = await expense.save();
    await recordAudit(req, {
      action: 'expense.create',
      entity: 'Expense',
      entityId: createdExpense._id,
      summary: `Recorded expense ₹${createdExpense.amount} — ${createdExpense.category} (${createdExpense.paidTo})`
    });
    res.status(201).json(createdExpense);
  } catch (error) {
    res.status(400).json({ message: 'Invalid expense data', error: error.message });
  }
};

// --- PROCUREMENT ---
export const getProcurements = async (req, res) => {
  try {
    const procurements = await Procurement.find({}).sort({ createdAt: -1 });
    res.json(procurements);
  } catch (error) {
    res.status(500).json({ message: 'Server Error' });
  }
};

export const createProcurement = async (req, res) => {
  try {
    const procurement = new Procurement(req.body);
    const createdProcurement = await procurement.save();
    res.status(201).json(createdProcurement);
  } catch (error) {
    res.status(400).json({ message: 'Invalid procurement data', error: error.message });
  }
};

// --- WASTAGE ---
export const getWastages = async (req, res) => {
  try {
    const wastages = await Wastage.find({}).sort({ createdAt: -1 });
    res.json(wastages);
  } catch (error) {
    res.status(500).json({ message: 'Server Error' });
  }
};

export const createWastage = async (req, res) => {
  try {
    const data = { ...req.body };
    if (!data.wastageId) {
      data.wastageId = `WST-${Math.floor(1000 + Math.random() * 9000)}`;
    }
    if (!data.productName && (data.product || data.name)) {
      data.productName = data.product || data.name;
    }
    if (!data.category) {
      data.category = 'Dairy';
    }
    if (!data.unit) {
      data.unit = 'Litre';
    }
    if (!data.reportedBy) {
      data.reportedBy = req.user?.name || 'Staff';
    }
    if (!data.date) {
      data.date = new Date();
    }
    const wastage = new Wastage(data);
    const createdWastage = await wastage.save();
    const product = await findProductByName(createdWastage.productName);
    if (product) {
      await moveStock({
        productId: product._id, qty: -inProductUnit(createdWastage.quantity, createdWastage.unit, product.unit),
        type: 'wastage', source: 'Shop', date: createdWastage.date, ref: createdWastage._id,
        note: createdWastage.reason, by: createdWastage.reportedBy
      });
    }
    await recordAudit(req, {
      action: 'wastage.create',
      entity: 'Wastage',
      entityId: createdWastage._id,
      summary: `Logged wastage of ${createdWastage.quantity} ${createdWastage.unit} ${createdWastage.productName} (loss: ₹${createdWastage.lossValue})`
    });
    res.status(201).json(createdWastage);
  } catch (error) {
    res.status(400).json({ message: 'Invalid wastage data', error: error.message });
  }
};

// --- POS DAYBOOK & CASH REGISTER SUMMARY ---
export const getPOSDaybookSummary = async (req, res) => {
  try {
    const { date } = req.query;
    let target = new Date();
    if (date && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
      const [y, m, d] = date.split('-').map(Number);
      target = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
    }
    const start = istStartOfDay(target);
    const end = istTomorrow(target);
    const dateKey = istDateKey(target);

    // Counter sales, and what credit customers paid that day
    const collectionsList = await shopCollections(start, end);
    let cashCollected = 0;
    let upiCollected = 0;
    let cardCollected = 0;
    let otherCollected = 0;
    for (const { amount, paymentMethod } of collectionsList) {
      const channel = channelOf(paymentMethod);
      if (channel === 'Cash') cashCollected += amount;
      else if (channel === 'UPI') upiCollected += amount;
      else if (channel === 'Card') cardCollected += amount;
      else otherCollected += amount;
    }

    const totalCollected = cashCollected + upiCollected + cardCollected + otherCollected;

    // 3. Shop / Counter Expenses on that day
    const expenses = await Expense.find({
      date: { $gte: start, $lt: end }
    }).sort({ date: -1 }).lean();

    let cashExpenses = 0;
    let upiExpenses = 0;
    let otherExpenses = 0;

    for (const exp of expenses) {
      const amt = Number(exp.amount) || 0;
      const method = (exp.paymentMethod || 'Cash').toUpperCase();
      if (method.includes('CASH')) cashExpenses += amt;
      else if (method.includes('UPI')) upiExpenses += amt;
      else otherExpenses += amt;
    }
    const totalExpenses = cashExpenses + upiExpenses + otherExpenses;

    // 4. Wastage recorded on that day
    const wastages = await Wastage.find({
      date: { $gte: start, $lt: end }
    }).sort({ date: -1 }).lean();

    let totalWastageLoss = 0;
    let totalWastageQty = 0;
    for (const wst of wastages) {
      totalWastageLoss += Number(wst.lossValue) || 0;
      totalWastageQty += Number(wst.quantity) || 0;
    }

    // Net values
    const netCashInDrawer = Math.max(0, cashCollected - cashExpenses);
    const netTotal = totalCollected - totalExpenses - totalWastageLoss;

    res.json({
      date: dateKey,
      summary: {
        totalCollected: Math.round(totalCollected * 100) / 100,
        cashCollected: Math.round(cashCollected * 100) / 100,
        upiCollected: Math.round(upiCollected * 100) / 100,
        cardCollected: Math.round(cardCollected * 100) / 100,
        otherCollected: Math.round(otherCollected * 100) / 100,
        totalExpenses: Math.round(totalExpenses * 100) / 100,
        cashExpenses: Math.round(cashExpenses * 100) / 100,
        upiExpenses: Math.round(upiExpenses * 100) / 100,
        totalWastageLoss: Math.round(totalWastageLoss * 100) / 100,
        totalWastageQty: Math.round(totalWastageQty * 100) / 100,
        netCashInDrawer: Math.round(netCashInDrawer * 100) / 100,
        netTotal: Math.round(netTotal * 100) / 100,
        counts: {
          collections: collectionsList.length,
          expenses: expenses.length,
          wastages: wastages.length
        }
      },
      collections: collectionsList,
      expenses,
      wastages
    });
  } catch (error) {
    console.error('Error fetching POS daybook summary');
    res.status(500).json({ message: 'Failed to fetch daybook summary', error: error.message });
  }
};

// --- ORDERS (POS) ---
/**
 * Orders for the admin list. With ?page it returns one page plus the total,
 * filtered in the database — the list used to load every order ever placed
 * into the browser. Without ?page it returns the full array, for the report
 * exports that genuinely need everything.
 *
 * Filters: search (name, phone or order id), source (Website|App|POS),
 * payment (paid|unpaid), delivery (pending|delivered|failed|unassigned),
 * from/to (YYYY-MM-DD, IST, on the order date).
 */
export const getOrders = async (req, res) => {
  try {
    if (req.query.page === undefined) {
      const orders = await Order.find({}).sort({ createdAt: -1 });
      return res.json(orders);
    }

    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 25));
    const query = {};
    const and = [];

    const search = String(req.query.search || '').trim();
    if (search) {
      if (/^[0-9a-fA-F]{24}$/.test(search)) {
        and.push({ _id: search });
      } else {
        const pattern = new RegExp(escapeRegexText(search), 'i');
        const digits = search.replace(/\D/g, '');
        and.push({ $or: [{ name: pattern }, ...(digits.length >= 4 ? [{ phone: new RegExp(digits) }] : [])] });
      }
    }
    if (req.query.source === 'Online') query.orderSource = { $ne: 'POS' };
    else if (['Website', 'App', 'POS'].includes(req.query.source)) query.orderSource = req.query.source;
    if (req.query.payment === 'paid') query.isPaid = true;
    if (req.query.payment === 'unpaid') query.isPaid = false;
    if (req.query.delivery === 'delivered') query.isDelivered = true;
    if (req.query.delivery === 'pending') { query.isDelivered = false; query.deliveryStatus = { $nin: ['Failed', 'Cancelled'] }; }
    if (req.query.delivery === 'failed') query.deliveryStatus = 'Failed';
    if (req.query.delivery === 'cancelled') query.deliveryStatus = 'Cancelled';
    if (req.query.delivery === 'unassigned') {
      query.isDelivered = false;
      query.deliveryStatus = { $ne: 'Cancelled' };
      and.push({ $or: [{ deliveryStaff: null }, { deliveryStaff: { $exists: false } }] });
    }
    const range = {};
    if (/^\d{4}-\d{2}-\d{2}$/.test(req.query.from || '')) range.$gte = istStartOfDay(new Date(`${req.query.from}T12:00:00+05:30`));
    if (/^\d{4}-\d{2}-\d{2}$/.test(req.query.to || '')) {
      range.$lt = new Date(istStartOfDay(new Date(`${req.query.to}T12:00:00+05:30`)).getTime() + 24 * 60 * 60 * 1000);
    }
    if (Object.keys(range).length) query.createdAt = range;
    if (and.length) query.$and = and;

    const [orders, total] = await Promise.all([
      Order.find(query)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('deliveryStaff', 'name phone')
        .populate('user', 'name phone')
        .lean(),
      Order.countDocuments(query)
    ]);

    res.json({ orders, total, page, pages: Math.max(1, Math.ceil(total / limit)) });
  } catch (error) {
    res.status(500).json({ message: 'Server Error' });
  }
};

// A daily-milk-register entry carries its delivery day as "Date: YYYY-MM-DD" in
// the notes. That day, not the moment the entry was typed in, decides which
// calendar cell / bill period the order belongs to.
const ENTRY_DATE_RE = /Date:\s*(\d{4}-\d{2}-\d{2})/i;

// Noon UTC keeps the calendar day stable in every timezone from UTC-12 to UTC+11.
const entryDateToTimestamp = (dateKey) => {
  if (typeof dateKey !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return null;
  const d = new Date(`${dateKey}T12:00:00.000Z`);
  return isNaN(d.getTime()) ? null : d;
};

const pad2 = (n) => String(n).padStart(2, '0');
const localDateKey = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;

// Calendar day an order belongs to: notes date first, then createdAt.
const orderEntryDateKey = (order) => {
  const m = typeof order.notes === 'string' ? order.notes.match(ENTRY_DATE_RE) : null;
  if (m) return m[1];
  const raw = order.createdAt || order.scheduledDeliveryDate;
  const d = raw ? new Date(raw) : null;
  return d && !isNaN(d.getTime()) ? localDateKey(d) : '';
};

export const createOrder = async (req, res) => {
  try {
    if (req.body.orderSource && req.body.orderSource !== 'POS') {
      return res.status(400).json({ message: 'Counter sales only' });
    }
    const { user, name, phone, orderItems, discount, paymentMethod, billingCycle, entryDate, notes } = req.body;
    if (!Array.isArray(orderItems) || !orderItems.length || orderItems.length > 100 ||
        (user && (typeof user !== 'string' || !await User.exists({ _id: user, role: 'user' })))) {
      return res.status(400).json({ message: 'Check the customer and order items' });
    }
    if (!['Cash', 'Card', 'UPI', 'Credit'].includes(paymentMethod ?? 'Cash')) {
      return res.status(400).json({ message: 'Invalid counter payment method' });
    }
    const orderData = { user, name, phone, orderItems, discount, paymentMethod: paymentMethod ?? 'Cash', billingCycle, entryDate, notes, orderSource: 'POS' };

    if (orderData.orderSource === 'POS') {
      const entryDate = entryDateToTimestamp(
        orderData.entryDate || (typeof orderData.notes === 'string' ? orderData.notes.match(ENTRY_DATE_RE)?.[1] : '')
      );
      if (entryDate) {
        orderData.createdAt = entryDate;
        orderData.scheduledDeliveryDate = entryDate;
      }
    }
    delete orderData.entryDate;

    // Clean up product IDs from frontend if they include appended units (e.g. "64ac4...-1Litre" or "64ac4...-500ml")
    if (orderData.orderItems && Array.isArray(orderData.orderItems)) {
      let calculatedTotalPrice = 0;
      const secureItems = [];
      for (const item of orderData.orderItems) {
        let productId = item.product;
        const isHalfLitre = Boolean(
          (typeof productId === 'string' && (productId.toLowerCase().includes('500ml') || productId.toLowerCase().includes('500_ml'))) ||
          (typeof item.unit === 'string' && item.unit.toLowerCase().includes('500')) ||
          (typeof item.name === 'string' && item.name.toLowerCase().includes('500'))
        );
        if (typeof productId === 'string' && productId.includes('-')) {
          productId = productId.split('-')[0];
        }
        let productDoc = null;
        try {
          if (productId && /^[0-9a-fA-F]{24}$/.test(String(productId))) {
            productDoc = await Product.findById(productId);
          }
        } catch {
          // If productId is not a valid ObjectId, search by name below
        }
        if (!productDoc && item.name) {
          try {
            const rawName = item.name.replace(/\s*\((500\s*ml|1L|1\s*Litre)\)/gi, '').trim();
            productDoc = await Product.findOne({ name: exactCaseInsensitive(rawName) });
          } catch {}
        }

        // The shop sets its own rate (the daily milk
        // register takes a per-customer price), so a valid price sent by the
        // admin is honoured; otherwise the catalogue price applies.
        const qty = Number(item.qty ?? item.quantity);
        if (!Number.isFinite(qty) || qty <= 0) {
          return res.status(400).json({ message: `Invalid quantity for ${item.name || 'an item'}` });
        }
        const sentPrice = Number(item.price);
        const hasSentPrice = item.price !== undefined && item.price !== '' && Number.isFinite(sentPrice) && sentPrice >= 0;

        if (productDoc) {
          const isMilk = productDoc.category === 'milk' || (productDoc.name || '').toLowerCase().includes('milk');
          const catalogPrice = (isMilk && isHalfLitre) ? Math.ceil(productDoc.price / 2) : productDoc.price;
          const effectivePrice = hasSentPrice ? sentPrice : catalogPrice;
          secureItems.push({
            qty,
            product: productDoc._id,
            name: item.name || productDoc.name,
            image: item.image || productDoc.image || '/img/categories/logo.png',
            unit: isHalfLitre ? '500 ml' : (item.unit || productDoc.unit || '1 Litre'),
            price: effectivePrice
          });
          calculatedTotalPrice += effectivePrice * qty;
        } else {
          // Graceful fallback for custom items
          const price = hasSentPrice ? sentPrice : 0;
          secureItems.push({
            qty,
            product: undefined,
            name: item.name || 'Dairy Item',
            image: item.image || '/img/categories/logo.png',
            unit: isHalfLitre ? '500 ml' : (item.unit || '1 Litre'),
            price
          });
          calculatedTotalPrice += price * qty;
        }
      }
      orderData.orderItems = secureItems;
      const discount = Math.max(0, Number(orderData.discount) || 0);
      if (!Number.isFinite(calculatedTotalPrice) || calculatedTotalPrice < 0 || !Number.isFinite(discount) ||
          discount > calculatedTotalPrice) return res.status(400).json({ message: 'Invalid price or discount' });
      orderData.totalPrice = roundMoney(calculatedTotalPrice - discount);
    }

    if (orderData.orderSource === 'POS') {
      // Auto-link or auto-create User for POS customer so daily entries always attach to account
      if (!orderData.user && (orderData.phone || orderData.name)) {
        try {
          const existingUser = isValidPhone(orderData.phone)
            ? await User.findOne({ role: 'user', phone: normalisePhone(orderData.phone) })
            : null;
          if (existingUser) {
            orderData.user = existingUser._id;
            if (!orderData.phone && existingUser.phone) {
              orderData.phone = existingUser.phone;
            }
          } else if (orderData.paymentMethod === 'Credit' && orderData.name && String(orderData.name).trim()) {
            // Auto-create customer so daily credit entries are persistently tracked in Khata
            // role 'customer' is not a valid role and no password was set, so
            // this save always failed and credit bills were never linked.
            const cleanPhone = isValidPhone(orderData.phone) ? normalisePhone(orderData.phone) : undefined;
            const newUser = new User({
              name: String(orderData.name).trim(),
              phone: cleanPhone,
              isCreditCustomer: true,
              billingCycle: orderData.billingCycle || '15 Days',
              role: 'user',
              password: crypto.randomBytes(24).toString('hex')
            });
            const savedUser = await newUser.save();
            orderData.user = savedUser._id;
          }
        } catch (userErr) {
          console.error('Error auto-linking customer in POS');
        }
      }

      if (orderData.paymentMethod === 'Credit') {
        orderData.isPaid = false;
        orderData.paidAt = undefined;
        orderData.paymentStatus = 'PENDING';
        orderData.deliveryStatus = 'Delivered';
        orderData.isDelivered = true;
        orderData.deliveredAt = new Date();

        // Calculate billing cycle days (10, 15, 30 days)
        let cycle = orderData.billingCycle;
        if (!cycle && orderData.user) {
          const userDoc = await User.findById(orderData.user);
          if (userDoc && userDoc.billingCycle && userDoc.billingCycle !== 'none') {
            cycle = userDoc.billingCycle;
          }
        }
        if (!cycle) cycle = '15 Days';
        orderData.billingCycle = cycle;

        let days = 15;
        if (cycle.includes('10')) days = 10;
        else if (cycle.includes('30')) days = 30;
        else if (cycle.includes('15')) days = 15;

        const dueDate = new Date();
        dueDate.setDate(dueDate.getDate() + days);
        orderData.creditDueDate = dueDate;

        // Auto-mark registered customer as credit customer
        if (orderData.user) {
          await User.findOneAndUpdate({ _id: orderData.user, role: 'user' }, {
            isCreditCustomer: true,
            ...(cycle ? { billingCycle: cycle } : {})
          });
        }
      } else {
        orderData.isPaid = true;
        orderData.paidAt = new Date();
        orderData.paymentStatus = 'PAID';
        orderData.deliveryStatus = 'Delivered';
        orderData.isDelivered = true;
        orderData.deliveredAt = new Date();
      }
    }

    const order = new Order(orderData);
    const createdOrder = await order.save();
    
    // Note: Stock deduction and COGS calculation are handled by the pre-save hook in Order model.

    res.status(201).json(createdOrder);
  } catch (error) {
    res.status(400).json({ message: 'Invalid order data', error: error.message });
  }
};

export const updateOrder = async (req, res) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }

    if (order.orderSource !== 'POS') return res.status(409).json({ message: 'Only counter sales are editable here.' });
    const { qty, quantity, price, unit, productName, shift, date, notes, orderItems, totalPrice } = req.body;

    const changesBill = [qty, quantity, price, unit, productName, orderItems, totalPrice].some(value => value !== undefined);
    // Entries older than stock tracking never took any, so edits must not either
    const before = order.toObject();
    const tracked = before.orderItems.some((i) => i.stockQty != null);

    if (orderItems && Array.isArray(orderItems) && orderItems.length > 0) {
      order.orderItems = orderItems.map(({ stockQty: _q, cogs: _c, ...item }) => item);
    } else if (qty !== undefined || price !== undefined || productName || unit) {
      const existingItem = (order.orderItems && order.orderItems[0]) || {};
      const newQty = Number(qty ?? quantity ?? existingItem.qty ?? 1);
      const newPrice = Number(price ?? existingItem.price ?? 54);
      const newUnit = unit || (productName?.includes('500') ? '500 ml' : '1 Litre');
      const newName = productName ? `${productName} (${newUnit})` : (existingItem.name || 'Milk');

      const { stockQty: _q, cogs: _c, ...kept } = existingItem._doc || {};
      const named = productName ? await findProductByName(productName.replace(/\s*\(.*\)\s*$/, '')) : null;

      order.orderItems = [{
        ...kept,
        ...(named && { product: named._id }),
        name: newName,
        qty: newQty,
        price: newPrice,
        unit: newUnit,
        image: existingItem.image || '/img/products/cowmilkplasticbag.png'
      }];
      order.totalPrice = Math.round(newQty * newPrice * 100) / 100;
    }

    if (changesBill) {
      if (!order.orderItems.length || order.orderItems.some(line =>
        !Number.isFinite(line.qty) || line.qty <= 0 || !Number.isFinite(line.price) || line.price < 0)) {
        return res.status(400).json({ message: 'Check the quantity and price of each item' });
      }
      const total = roundMoney(order.orderItems.reduce((sum, line) => sum + line.qty * line.price, 0) - (order.discount || 0));
      if (!Number.isFinite(total) || total < (order.creditPaidAmount || 0) ||
          (totalPrice != null && roundMoney(Number(totalPrice)) !== total)) {
        return res.status(400).json({ message: 'The total must match the items and payments' });
      }
      order.totalPrice = total;
    }

    if (shift) {
      order.deliverySlot = shift;
    }

    const dateKey = typeof date === 'string' ? date.slice(0, 10) : '';
    const entryTimestamp = entryDateToTimestamp(dateKey);
    if (entryTimestamp) {
      order.scheduledDeliveryDate = entryTimestamp;
    }

    const shiftStr = shift || order.deliverySlot || (order.notes?.includes('Evening') ? 'Evening' : 'Morning');
    const dateStr = entryTimestamp ? dateKey : orderEntryDateKey(order);
    order.notes = notes || `[Daily Milk Register - ${shiftStr}] Date: ${dateStr} | Logged from Khata Calendar`;

    const updated = await order.save();

    // createdAt is immutable in Mongoose, so moving an entry to another day has
    // to bypass the model; bills are matched on this timestamp.
    if (entryTimestamp) {
      await Order.collection.updateOne({ _id: order._id }, { $set: { createdAt: entryTimestamp } });
      updated.createdAt = entryTimestamp;
    }
    if (tracked && holdsStock(before) && (changesBill || entryTimestamp)) {
      await returnOrderStock(before, 'Entry edited');
      await takeOrderStock(updated);
    }
    res.json(updated);
  } catch (error) {
    console.error('Error updating order');
    res.status(500).json({ message: 'Failed to update order', error: error.message });
  }
};

export const deleteOrder = async (req, res) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }

    // Deleting would drop the order and keep the customer's money.
    if (order.orderSource !== 'POS' && refundableAmount(order) > 0) {
      return res.status(409).json({
        message: `This order is paid. Cancel it, or refund ₹${refundableAmount(order)} first, so the customer gets their money back.`
      });
    }

    if (order.orderSource !== 'POS' &&
        (order.deliveryStatus !== 'Cancelled' || !['admin', 'superadmin'].includes(req.user.role))) {
      return res.status(409).json({ message: 'Only an administrator can archive a cancelled online order.' });
    }

    // Save copy to RecycleBin for quick recovery
    try {
      const customerName = order.name || 'Customer';
      const dateStr = order.notes?.match(/Date:\s*(\d{4}-\d{2}-\d{2})/i)?.[1] || 
        (order.scheduledDeliveryDate ? new Date(order.scheduledDeliveryDate).toISOString().split('T')[0] : new Date(order.createdAt).toISOString().split('T')[0]);
      let totalLitres = 0;
      if (Array.isArray(order.orderItems)) {
        for (const item of order.orderItems) {
          const qty = Number(item.qty) || 0;
          const u = (item.unit || '').toLowerCase();
          const n = (item.name || '').toLowerCase();
          if (u.includes('500') || n.includes('500')) {
            totalLitres += qty * 0.5;
          } else {
            totalLitres += qty;
          }
        }
      }

      await RecycleBin.create({
        itemType: 'Order',
        originalId: order._id,
        name: `Milk Entry: ${customerName} (${totalLitres || 1}L)`,
        summary: `${totalLitres || 1}L • ₹${order.totalPrice || 0} • Date: ${dateStr}`,
        data: order.toObject(),
        metadata: {
          customerName,
          customerId: order.user || null,
          date: dateStr,
          amount: Number(order.totalPrice) || 0,
          litres: totalLitres || 1,
          billingCycle: order.billingCycle || ''
        },
        deletedBy: req.user?._id || null,
        deletedByName: req.user?.name || 'Admin',
        deletedAt: new Date()
      });
    } catch (binErr) {
      console.warn('Failed to archive deleted order to RecycleBin:', binErr.message);
    }

    if (order.khataBill) {
      try {
        await KhataBill.findByIdAndUpdate(order.khataBill, {
          $pull: { orders: order._id }
        });
      } catch (billErr) {
        console.warn('Could not unlink order from KhataBill:', billErr.message);
      }
    }

    const removed = await Order.findByIdAndDelete(req.params.id);
    if (removed && holdsStock(removed)) await returnOrderStock(removed, 'Entry deleted');
    res.json({ message: 'Order moved to Recycle Bin successfully' });
  } catch (error) {
    console.error('Error deleting order');
    res.status(500).json({ message: 'Failed to delete order', error: error.message });
  }
};

export const assignOrderToStaff = async (req, res) => {
  try {
    const { id } = req.params;
    const { staffId, deliveryBoyId } = req.body;
    
    const assignedId = staffId || deliveryBoyId;
    
    const order = await Order.findById(id);
    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }

    if (order.deliveryStatus === 'Cancelled' || order.refundStatus === 'Full') {
      return res.status(409).json({ message: 'This order was cancelled or fully refunded, so it cannot be sent out' });
    }

    order.deliveryStaff = assignedId;
    order.deliveryStatus = 'Out For Delivery';
    
    const updatedOrder = await order.save();
    res.json(updatedOrder);
  } catch (error) {
    res.status(400).json({ message: 'Error assigning order', error: error.message });
  }
};

// --- ANALYTICS DASHBOARD ---
export const getDashboardAnalytics = async (req, res) => {
  try {
    const { dateRange } = req.query; // 'Today', 'Last 7 Days', 'Last 30 Days', 'This Month', 'This Year'

    // Calculate Date Range Filter, on Indian calendar days (the server runs in UTC)
    let startDate = new Date(0);
    let endDate = new Date(istStartOfDay().getTime() + 24 * 60 * 60 * 1000 - 1);
    const DAY = 24 * 60 * 60 * 1000;

    if (dateRange === 'Today') {
      startDate = istStartOfDay();
    } else if (dateRange === 'Last 7 Days') {
      startDate = new Date(istStartOfDay().getTime() - 7 * DAY);
    } else if (dateRange === 'Last 30 Days') {
      startDate = new Date(istStartOfDay().getTime() - 30 * DAY);
    } else if (dateRange === 'This Month') {
      startDate = istStartOfMonth();
    } else if (dateRange === 'This Year') {
      startDate = istStartOfYear();
    }

    const dateFilter = startDate.getTime() > 0 ? { createdAt: { $gte: startDate, $lte: endDate } } : {};
    const orderDateFilter = startDate.getTime() > 0 ? {
      $or: [
        { scheduledDeliveryDate: { $gte: startDate, $lte: endDate } },
        { scheduledDeliveryDate: { $exists: false }, createdAt: { $gte: startDate, $lte: endDate } },
        { scheduledDeliveryDate: null, createdAt: { $gte: startDate, $lte: endDate } }
      ]
    } : {};

    // For revenue, we want orders that are Paid OR Delivered (excluding Cancelled)
    const revenueFilter = {
      $and: [
        orderDateFilter,
        { orderStatus: { $ne: 'Cancelled' } },
        { deliveryStatus: { $ne: 'Cancelled' } },
        { $or: [{ isPaid: true }, { isDelivered: true }] }
      ]
    };

    const ordersPipeline = await Order.aggregate([
      { $match: revenueFilter },
      { $group: {
          _id: null,
          totalRevenue: { $sum: "$totalPrice" },
          totalCogs: { $sum: "$totalCogs" },
          grossProfit: { $sum: "$grossProfit" },
          orderCount: { $sum: 1 },
          cashCollected: {
            $sum: {
              $cond: [
                { $eq: ["$isPaid", true] },
                "$totalPrice",
                { $ifNull: ["$creditPaidAmount", 0] }
              ]
            }
          },
          shopRevenue: { 
            $sum: { $cond: [ { $eq: ["$orderSource", "POS"] }, "$totalPrice", 0 ] } 
          },
          webRevenue: { 
            $sum: { $cond: [ { $ne: ["$orderSource", "POS"] }, "$totalPrice", 0 ] } 
          },
          shopOrderCount: {
            $sum: { $cond: [ { $eq: ["$orderSource", "POS"] }, 1, 0 ] }
          },
          webOrderCount: {
            $sum: { $cond: [ { $ne: ["$orderSource", "POS"] }, 1, 0 ] }
          },
          codRevenue: {
            $sum: { 
              $cond: [ 
                { $and: [
                  { $ne: ["$orderSource", "POS"] }, 
                  { $regexMatch: { input: { $ifNull: ["$paymentMethod", ""] }, regex: /cash on delivery|cod/i } }
                ]}, 
                "$totalPrice", 
                0 
              ] 
            }
          },
          codCount: {
            $sum: { 
              $cond: [ 
                { $and: [
                  { $ne: ["$orderSource", "POS"] }, 
                  { $regexMatch: { input: { $ifNull: ["$paymentMethod", ""] }, regex: /cash on delivery|cod/i } }
                ]}, 
                1, 
                0 
              ] 
            }
          }
      }}
    ]);

    const orderStats = ordersPipeline[0] || { 
      totalRevenue: 0, totalCogs: 0, grossProfit: 0, orderCount: 0,
      shopRevenue: 0, webRevenue: 0, shopOrderCount: 0, webOrderCount: 0,
      codRevenue: 0, codCount: 0
    };

    // Customer Credit Due (Shop POS Khata Unpaid)
    const customerCreditAgg = await Order.aggregate([
      { $match: { orderSource: 'POS', isPaid: false } },
      { $group: { _id: null, totalDue: { $sum: '$totalPrice' } } }
    ]);
    const shopCreditDue = customerCreditAgg[0]?.totalDue || 0;

    // Web COD Pending collection
    const pendingCodAgg = await Order.aggregate([
      { 
        $match: { 
          orderSource: { $ne: 'POS' }, 
          isPaid: false,
          paymentMethod: { $regex: /cash on delivery|cod/i }
        } 
      },
      { $group: { _id: null, totalPending: { $sum: '$totalPrice' } } }
    ]);
    const webCodPending = pendingCodAgg[0]?.totalPending || 0;

    // Financier Total Outstanding
    const activeFinanciers = await Financier.find({ isActive: true }).select('currentOutstanding').lean();
    const financierDue = activeFinanciers.reduce((sum, f) => sum + (f.currentOutstanding || 0), 0);

    // Milk Procurement Litres & Margin (computed from actual purchases & POS orders)
    const purchasePeriodAgg = await Purchase.aggregate([
      { $match: startDate.getTime() > 0 ? { date: { $gte: startDate, $lte: endDate } } : {} },
      { $group: { _id: null, totalLitres: { $sum: '$quantity' }, totalCost: { $sum: '$totalCost' } } }
    ]);
    const totalPurchaseLitres = purchasePeriodAgg[0]?.totalLitres || 0;
    const totalPurchaseCost = purchasePeriodAgg[0]?.totalCost || 0;

    const totalExpensePipeline = await Expense.aggregate([
      { $match: dateFilter },
      { $group: { _id: null, total: { $sum: "$amount" } } }
    ]);
    const totalExpenses = totalExpensePipeline.length > 0 ? totalExpensePipeline[0].total : 0;

    const netProfit = orderStats.grossProfit - totalExpenses;

    const inventoryPipeline = await Product.aggregate([
      {
        $project: {
          computedStockValue: {
            $max: [
              { $ifNull: ["$currentStockValue", 0] },
              { $ifNull: ["$stockValue", 0] },
              { $multiply: [{ $ifNull: ["$stock", 0] }, { $ifNull: ["$purchasePrice", 0] }] }
            ]
          }
        }
      },
      { $group: { _id: null, totalValue: { $sum: "$computedStockValue" } } }
    ]);
    const inventoryValue = inventoryPipeline.length > 0 ? inventoryPipeline[0].totalValue : 0;

    // Daily Revenue/Profit Data (Last 7 Days)
    const sevenDaysAgo = new Date(istStartOfDay().getTime() - 6 * DAY);

    const dailyRevenuePipeline = await Order.aggregate([
      { $match: { 
          $or: [{ isPaid: true }, { isDelivered: true }],
          createdAt: { $gte: sevenDaysAgo } 
        } 
      },
      { $unwind: "$orderItems" },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt", timezone: IST_TIMEZONE } },
          revenue: { $sum: { $multiply: ["$orderItems.price", "$orderItems.qty"] } },
          shopRevenue: { 
            $sum: { $cond: [{ $eq: ["$orderSource", "POS"] }, { $multiply: ["$orderItems.price", "$orderItems.qty"] }, 0] } 
          },
          webRevenue: { 
            $sum: { $cond: [{ $ne: ["$orderSource", "POS"] }, { $multiply: ["$orderItems.price", "$orderItems.qty"] }, 0] } 
          },
          grossProfit: { $sum: { $subtract: [
            { $multiply: ["$orderItems.price", "$orderItems.qty"] },
            { $ifNull: ["$orderItems.cogs", 0] } // already the line total
          ]}},
          salesVolume: { $sum: "$orderItems.qty" }
        }
      },
      { $sort: { "_id": 1 } }
    ]);

    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    // One entry per IST day. Shifting by +5:30 and reading the UTC fields gives
    // the Indian calendar date and weekday.
    const istDay = (i) => new Date(sevenDaysAgo.getTime() + i * DAY + 5.5 * 60 * 60 * 1000);
    const revenueData = [];
    for (let i = 0; i < 7; i++) {
      const d = istDay(i);
      const dateStr = d.toISOString().split('T')[0];
      const found = dailyRevenuePipeline.find(x => x._id === dateStr);
      revenueData.push({
        name: days[d.getUTCDay()],
        date: dateStr,
        revenue: found ? found.revenue : 0,
        shopRevenue: found ? (found.shopRevenue || 0) : 0,
        webRevenue: found ? (found.webRevenue || 0) : 0,
        profit: found ? found.grossProfit : 0,
        salesVolume: found ? found.salesVolume : 0
      });
    }

    // Active Customers and Subscribers
    const activeCustomers = await User.countDocuments({ role: 'user' });
    const activeSubscribers = await Subscription.countDocuments({ status: { $in: ['Active', 'active'] } });

    // Customer growth over the last 7 days, from real sign-up and plan dates.
    // This used to be a made-up curve that only matched reality on the last day.
    const customerData = [];
    for (let i = 0; i < 7; i++) {
      const endOfDay = new Date(sevenDaysAgo.getTime() + (i + 1) * DAY - 1);
      const [customers, subs] = await Promise.all([
        User.countDocuments({ role: 'user', createdAt: { $lte: endOfDay } }),
        Subscription.countDocuments({ status: { $in: ['Active', 'active'] }, createdAt: { $lte: endOfDay } })
      ]);
      customerData.push({ name: days[istDay(i).getUTCDay()], customers, subs });
    }

    // Top Performers & Profitability
    const productStats = await Order.aggregate([
      { $match: revenueFilter },
      { $unwind: "$orderItems" },
      { $group: {
          _id: "$orderItems.product",
          volume: { $sum: "$orderItems.qty" },
          revenue: { $sum: { $multiply: ["$orderItems.qty", "$orderItems.price"] } },
          cogs: { $sum: { $ifNull: ["$orderItems.cogs", { $multiply: ["$orderItems.qty", 50] }] } } // fallback
      }},
      { $lookup: {
          from: 'products',
          localField: '_id',
          foreignField: '_id',
          as: 'product'
      }},
      { $unwind: "$product" },
      { $project: {
          _id: 0,
          name: "$product.name",
          category: "$product.category",
          volume: 1,
          revenue: 1,
          cogs: 1,
          grossProfit: { $subtract: ["$revenue", "$cogs"] }
      }}
    ]);

    // Sort by volume for Top Performers
    const topPerformers = [...productStats].sort((a, b) => b.volume - a.volume).slice(0, 5);
    
    // Sort by profit for Most/Least Profitable
    const sortedByProfit = [...productStats].sort((a, b) => b.grossProfit - a.grossProfit);
    const topProfitable = sortedByProfit.slice(0, 5).map(p => ({
      name: p.name,
      margin: p.revenue > 0 ? Math.round((p.grossProfit / p.revenue) * 100) + '%' : '0%',
      profitPerUnit: p.volume > 0 ? Math.round(p.grossProfit / p.volume) : 0,
      monthlyProfit: p.grossProfit
    }));
    
    const leastProfitable = [...sortedByProfit].reverse().slice(0, 5).map(p => ({
      name: p.name,
      margin: p.revenue > 0 ? Math.round((p.grossProfit / p.revenue) * 100) + '%' : '0%',
      profitPerUnit: p.volume > 0 ? Math.round(p.grossProfit / p.volume) : 0,
      monthlyProfit: p.grossProfit
    }));

    // Profit by Category
    const categoryProfitMap = {};
    productStats.forEach(p => {
      const cat = p.category || 'Other';
      if (!categoryProfitMap[cat]) categoryProfitMap[cat] = 0;
      categoryProfitMap[cat] += p.grossProfit;
    });
    
    const colors = ['#0D47A1', '#2E7D32', '#D4AF37', '#6A1B9A', '#E65100'];
    const categoryProfitData = Object.keys(categoryProfitMap).map((cat, index) => ({
      name: cat,
      value: categoryProfitMap[cat],
      color: colors[index % colors.length]
    })).sort((a, b) => b.value - a.value);

    // Action Required
    const lowStockProducts = await Product.find({ stock: { $lt: 20 } }).select('name stock').limit(5);

    // Operations Live
    const pendingDeliveries = await Order.countDocuments({ deliveryStatus: { $in: ['Pending', 'Out For Delivery'] } });
    const completedDeliveries = await Order.countDocuments({ deliveryStatus: 'Delivered' });
    const recentExpenses = await Expense.find(dateFilter).sort({ createdAt: -1 }).limit(2).select('category amount');
    
    const effectiveCogs = totalPurchaseCost > 0 ? totalPurchaseCost : orderStats.totalCogs;
    const computedNetProfit = orderStats.totalRevenue - effectiveCogs - totalExpenses;

    res.json({
      revenue: orderStats.totalRevenue,
      cogs: effectiveCogs,
      grossProfit: orderStats.totalRevenue - effectiveCogs,
      expenses: totalExpenses,
      netProfit: computedNetProfit,
      inventoryValue,
      orders: orderStats.orderCount,
      shopRevenue: orderStats.shopRevenue,
      webRevenue: orderStats.webRevenue,
      shopStats: {
        revenue: orderStats.shopRevenue,
        orderCount: orderStats.shopOrderCount,
        customerCreditDue: shopCreditDue,
        financierDue: financierDue,
        netWorkingBuffer: shopCreditDue - financierDue,
        milkMargin: {
          buyRate: 52,
          sellRate: 64,
          marginPerLitre: 12,
          marginPercent: Math.round(((64 - 52) / 64) * 100),
          totalLitres: totalPurchaseLitres,
          totalProcurementCost: Math.round(totalPurchaseLitres * 52),
          projectedSalesRevenue: Math.round(totalPurchaseLitres * 64),
          totalEarnedProfit: Math.round(totalPurchaseLitres * 12)
        }
      },
      webStats: {
        revenue: orderStats.webRevenue,
        orderCount: orderStats.webOrderCount,
        codRevenue: orderStats.codRevenue,
        codPending: webCodPending,
        activeSubscribers: activeSubscribers,
        pendingDeliveries: pendingDeliveries
      },
      activeCustomers,
      activeSubscribers,
      revenueData,
      customerData,
      topPerformers,
      topProfitable,
      leastProfitable,
      categoryProfitData,
      actionRequired: lowStockProducts.map(p => ({ name: p.name, stock: p.stock })),
      operationsLive: {
        pendingDeliveries,
        completedDeliveries,
        totalDeliveries: pendingDeliveries + completedDeliveries,
        recentExpenses
      }
    });
  } catch (error) {
    res.status(500).json({ message: 'Server Error', error: error.message });
  }
};

// --- DELIVERY STAFF ---

export const getDeliveryStaff = async (req, res) => {
  try {
    // The password hash used to be sent to the browser with every record.
    const staff = await DeliveryStaff.find({}).select('-password').sort({ createdAt: -1 });
    res.json(staff);
  } catch (error) {
    res.status(500).json({ message: 'Server Error' });
  }
};

export const createDeliveryStaff = async (req, res) => {
  try {
    const { staffId, name, email, phone, area, password, city, vehicleType, vehicleNumber, image } = req.body;
    if (typeof password !== 'string' || password.length < 8 || Buffer.byteLength(password) > 72) {
      return res.status(400).json({ message: 'Use a password of 8 to 72 bytes.' });
    }
    const staff = new DeliveryStaff({ staffId, name, email, phone, area, password, city, vehicleType, vehicleNumber, image });
    const createdStaff = await staff.save();
    await recordAudit(req, {
      action: 'delivery-staff.create',
      entity: 'DeliveryStaff',
      entityId: createdStaff._id,
      summary: `Added delivery person ${createdStaff.name} (${createdStaff.area})`
    });
    const { password: _password, ...safe } = createdStaff.toObject();
    res.status(201).json(safe);
  } catch (error) {
    res.status(400).json({ message: 'Invalid staff data', error: error.message });
  }
};

export const deleteDeliveryStaff = async (req, res) => {
  try {
    const { id } = req.params;
    const removed = await DeliveryStaff.findOneAndDelete({ staffId: id });
    if (removed) {
      req.app.get('disconnectUser')?.(String(removed._id));
      await recordAudit(req, {
        action: 'delivery-staff.delete',
        entity: 'DeliveryStaff',
        entityId: removed._id,
        summary: `Removed delivery person ${removed.name} (${removed.staffId})`
      });
    }
    res.json({ message: 'Staff deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Server Error' });
  }
};

export const updateStaffLocation = async (req, res) => {
  try {
    const { id } = req.params; // Using staffId for lookup
    const { lat, lng } = req.body;
    
    const staff = await DeliveryStaff.findOneAndUpdate(
      { staffId: id },
      { 
        location: {
          lat,
          lng,
          lastUpdated: new Date()
        }
      },
      { new: true }
    );
    
    if (!staff) {
      return res.status(404).json({ message: 'Staff not found' });
    }
    
    res.json(staff);
  } catch (error) {
    res.status(500).json({ message: 'Server Error', error: error.message });
  }
};

// --- POS CREDIT CUSTOMERS & KHATA SYSTEM ---

export const getCreditCustomers = async (req, res) => {
  try {
    // 1. Fetch ALL non-cancelled POS orders (both paid and unpaid) so Total Billed,
    // Total Paid, and Total Outstanding reconcile 100% with individual customer detail pages.
    const allPosOrders = await Order.find({
      orderSource: 'POS',
      orderStatus: { $ne: 'Cancelled' },
      deliveryStatus: { $ne: 'Cancelled' },
      isDeleted: { $ne: true }
    })
      .populate('user', 'name phone email address billingCycle isCreditCustomer creditLimit creditNotes')
      .sort({ createdAt: -1 })
      .lean();

    // 2. Fetch all registered users marked as credit customers or with billing cycles
    const registeredCreditUsers = await User.find({
      role: 'user',
      $or: [
        { isCreditCustomer: true },
        { billingCycle: { $in: ['10 Days', '15 Days', '30 Days', 'Custom'] } }
      ]
    }).lean();

    const customerMap = new Map();
    const customerOrdersMap = new Map();

    // Initialize registered credit customers from real MongoDB User records
    for (const u of registeredCreditUsers) {
      const uid = u._id.toString();
      customerMap.set(uid, {
        customerId: uid,
        userId: uid,
        name: u.name,
        phone: u.phone || '',
        email: u.email || '',
        address: u.address || '',
        billingCycle: u.billingCycle && u.billingCycle !== 'none' ? u.billingCycle : '15 Days',
        creditLimit: u.creditLimit || 0,
        creditNotes: u.creditNotes || '',
        totalBilledAmount: 0,
        totalPaidAmount: 0,
        totalDue: 0,
        overdueAmount: 0,
        unpaidCount: 0,
        paidOrdersCount: 0,
        orders: [],
        oldestOrderDate: null,
        nextDueDate: null,
        isOverdue: false,
        status: 'Settled'
      });
      customerOrdersMap.set(uid, []);
    }

    const now = new Date();

    // Group all POS orders by customer
    for (const o of allPosOrders) {
      const userObj = o.user && typeof o.user === 'object' && o.user._id ? o.user : null;
      const userId = userObj ? userObj._id.toString() : (o.user ? o.user.toString() : null);
      const key = userId || `guest_${o._id.toString()}`;

      // Only create a synthetic guest entry if the order is unpaid or belongs to an existing credit customer
      if (!customerMap.has(key)) {
        if (o.isPaid) continue;
        customerMap.set(key, {
          customerId: key,
          userId: userId,
          name: userObj?.name || o.name || 'Walk-in Customer',
          phone: userObj?.phone || o.phone || '',
          email: userObj?.email || '',
          address: userObj?.address || '',
          billingCycle: userObj?.billingCycle && userObj.billingCycle !== 'none' ? userObj.billingCycle : (o.billingCycle || '15 Days'),
          creditLimit: userObj?.creditLimit || 0,
          creditNotes: userObj?.creditNotes || '',
          totalBilledAmount: 0,
          totalPaidAmount: 0,
          totalDue: 0,
          overdueAmount: 0,
          unpaidCount: 0,
          paidOrdersCount: 0,
          orders: [],
          oldestOrderDate: null,
          nextDueDate: null,
          isOverdue: false,
          status: 'Active'
        });
        customerOrdersMap.set(key, []);
      }

      customerOrdersMap.get(key).push(o);
    }

    const allPaymentRecords = [];

    const customers = Array.from(customerMap.entries()).map(([key, c]) => {
      const custOrders = customerOrdersMap.get(key) || [];
      const stats = computeCustomerKhataStats(custOrders, now);

      c.totalBilledAmount = stats.totalBilledAmount;
      c.totalPaidAmount = stats.totalPaidAmount;
      c.totalDue = stats.totalDue;
      c.overdueAmount = stats.overdueAmount;
      c.unpaidCount = stats.unpaidCount;
      c.paidOrdersCount = stats.paidOrdersCount;

      for (const rec of stats.paymentRecords) {
        allPaymentRecords.push({
          ...rec,
          customerId: c.customerId,
          customerName: c.name
        });
      }

      // Attach unpaid orders for quick settlement & due-date tracking
      for (const o of custOrders) {
        if (o.isPaid) continue;
        const orderDue = o.creditDueDate ? new Date(o.creditDueDate) : null;
        const isOrderOverdue = orderDue ? orderDue < now : false;
        const outstanding = roundMoney(Math.max(0, (Number(o.totalPrice) || 0) - (Number(o.creditPaidAmount) || 0)));

        c.orders.push({
          _id: o._id,
          orderId: o._id,
          totalPrice: o.totalPrice,
          paidSoFar: o.creditPaidAmount || 0,
          outstanding,
          createdAt: o.createdAt,
          creditDueDate: o.creditDueDate,
          billingCycle: o.billingCycle || c.billingCycle,
          isOverdue: isOrderOverdue,
          items: (o.orderItems || []).map(i => ({ name: i.name, qty: i.qty, price: i.price }))
        });

        if (!c.oldestOrderDate || new Date(o.createdAt) < new Date(c.oldestOrderDate)) {
          c.oldestOrderDate = o.createdAt;
        }
        if (orderDue) {
          if (!c.nextDueDate || orderDue < new Date(c.nextDueDate)) {
            c.nextDueDate = orderDue;
          }
        }
        if (isOrderOverdue) {
          c.isOverdue = true;
        }
      }

      if (c.totalDue === 0) {
        c.status = 'Settled';
      } else if (c.isOverdue) {
        c.status = 'Overdue';
      } else if (c.nextDueDate) {
        const diffDays = Math.ceil((new Date(c.nextDueDate) - now) / (1000 * 60 * 60 * 24));
        c.status = diffDays <= 3 ? 'Due Soon' : 'Active';
      } else {
        c.status = 'Active';
      }

      return c;
    });

    // Canonical summary calculations (all registered & active credit customers)
    const totalBilledAll = roundMoney(customers.reduce((sum, c) => sum + c.totalBilledAmount, 0));
    const totalPaidAll = roundMoney(customers.reduce((sum, c) => sum + c.totalPaidAmount, 0));
    const totalCreditOutstanding = roundMoney(customers.reduce((sum, c) => sum + c.totalDue, 0));
    const totalOverdueAmount = roundMoney(customers.reduce((sum, c) => sum + c.overdueAmount, 0));
    const customersWithDues = customers.filter(c => c.totalDue > 0);
    const overdueCount = customers.filter(c => c.status === 'Overdue').length;
    const dueSoonCount = customers.filter(c => c.status === 'Due Soon').length;

    const cycleBreakdown = {
      '10 Days': customers.filter(c => c.billingCycle === '10 Days').length,
      '15 Days': customers.filter(c => c.billingCycle === '15 Days').length,
      '30 Days': customers.filter(c => c.billingCycle === '30 Days').length
    };

    allPaymentRecords.sort((a, b) => new Date(b.paymentDate) - new Date(a.paymentDate));

    res.json({
      summary: {
        totalBilledAll,
        totalPaidAll,
        totalCreditOutstanding,
        totalOverdueAmount,
        totalCreditCustomers: customers.length,
        customersWithDuesCount: customersWithDues.length,
        overdueCount,
        dueSoonCount,
        cycleBreakdown
      },
      paymentsBreakdown: allPaymentRecords,
      customers: customers.sort((a, b) => b.totalDue - a.totalDue)
    });
  } catch (error) {
    res.status(500).json({ message: 'Server Error', error: error.message });
  }
};

/**
 * Put a payment against credit entries, oldest first. The last one it reaches
 * may be part-paid. Within a rupee counts as settled.
 */
const payOldestFirst = async (orders, payment, method) => {
  let remaining = payment;
  const settledOrders = [];
  const partiallyPaidOrders = [];
  for (const order of orders) {
    if (remaining <= 0) break;
    const due = Math.max(0, (order.totalPrice || 0) - (order.creditPaidAmount || 0));
    order.creditSettledMethod = method;
    if (remaining >= due || due - remaining < 1) {
      Object.assign(order, {
        creditPaidAmount: order.totalPrice, isPaid: true, paidAt: new Date(), paymentStatus: 'PAID', creditSettledAt: new Date()
      });
      settledOrders.push(order._id);
      remaining = roundMoney(Math.max(0, remaining - due));
    } else {
      order.creditPaidAmount = roundMoney((order.creditPaidAmount || 0) + remaining);
      partiallyPaidOrders.push(order._id);
      remaining = 0;
    }
    await order.save();
  }
  return { remaining, settledOrders, partiallyPaidOrders };
};

export const settleCreditCustomer = async (req, res) => {
  try {
    const { id } = req.params; // customerId (userId or guest key)
    const { amount, paymentMethod = 'Cash', orderId } = req.body;

    const settledMethod = paymentMethod || 'Cash';

    // If a specific order is being settled
    if (orderId) {
      const order = await Order.findById(orderId);
      if (!order) {
        return res.status(404).json({ message: 'Order not found' });
      }
      if (order.isPaid) return res.status(409).json({ message: 'This entry is already paid' });
      const received = (order.totalPrice || 0) - (order.creditPaidAmount || 0);
      order.isPaid = true;
      order.paidAt = new Date();
      order.paymentStatus = 'PAID';
      order.creditSettledAt = new Date();
      order.creditSettledMethod = settledMethod;
      await order.save();
      await recordKhataPayment({ orders: [order], amount: received, method: settledMethod, req });
      await recordAudit(req, {
        action: 'khata.settle',
        entity: 'Order',
        entityId: order._id,
        summary: `Marked credit bill ₹${order.totalPrice} for ${order.name || 'a customer'} paid (${settledMethod})`
      });
      return res.json({ message: 'Bill marked as paid', order });
    }

    // Otherwise a lump sum, applied to the oldest unpaid bills first. A
    // missing amount used to mean "settle everything", and a payment smaller
    // than the oldest bill was silently dropped; both are fixed here.
    const payment = Number(amount);
    if (!Number.isFinite(payment) || payment <= 0) {
      return res.status(400).json({ message: 'Enter the amount received' });
    }

    let query = { orderSource: 'POS', isPaid: false };
    if (id.startsWith('guest_')) {
      const phoneOrName = id.replace('guest_', '');
      Object.assign(query, { user: null, _id: /^[a-f0-9]{24}$/i.test(phoneOrName) ? phoneOrName : null });
    } else {
      query.user = id;
    }

    const unpaidOrders = await Order.find(query).sort({ createdAt: 1 });
    const totalDue = roundMoney(unpaidOrders.reduce((sum, o) => sum + (o.totalPrice || 0) - (o.creditPaidAmount || 0), 0));
    if (payment > totalDue + 1) {
      return res.status(400).json({ message: `They owe only ₹${totalDue}. Enter that or less.` });
    }

    const { remaining: remainingPayment, settledOrders, partiallyPaidOrders } =
      await payOldestFirst(unpaidOrders, payment, settledMethod);
    await recordKhataPayment({
      orders: [...settledOrders, ...partiallyPaidOrders], amount: payment - remainingPayment, method: settledMethod,
      name: unpaidOrders[0]?.name, user: unpaidOrders[0]?.user, req
    });

    // Also update any KhataBill for this customer where underlying orders are now all paid
    let billQ = id.startsWith('guest_') ? { guestId: id, status: { $ne: 'Settled' } } : { user: id, status: { $ne: 'Settled' } };
    const unpaidBills = await KhataBill.find(billQ);
    for (const b of unpaidBills) {
      if (b.orders && b.orders.length > 0) {
        const stillUnpaidOrders = await Order.countDocuments({ _id: { $in: b.orders }, isPaid: false });
        if (stillUnpaidOrders === 0) {
          b.status = 'Settled';
          b.paidAmount = b.totalAmount;
          b.settledAt = new Date();
          b.settledMethod = settledMethod;
          await b.save();
        }
      }
    }

    await recordAudit(req, {
      action: 'khata.settle',
      entity: 'Customer',
      entityId: id,
      summary: `Received ₹${payment} (${settledMethod}) against ${settledOrders.length} bill(s)${partiallyPaidOrders.length ? ' and a part-payment' : ''}`,
      meta: { settledOrders, partiallyPaidOrders }
    });

    res.json({
      message: 'Settlement processed successfully',
      settledOrdersCount: settledOrders.length,
      settledOrders,
      partiallyPaidOrders,
      unappliedAmount: Math.max(0, Math.round(remainingPayment * 100) / 100)
    });
  } catch (error) {
    res.status(500).json({ message: 'Server Error', error: error.message });
  }
};

export const markPOSOrderPaid = async (req, res) => {
  try {
    const { id } = req.params;
    const { paymentMethod = 'Cash' } = req.body;

    if (!['Cash', 'Card', 'UPI'].includes(paymentMethod)) return res.status(400).json({ message: 'Invalid payment method' });
    const order = await Order.findOneAndUpdate(
      { _id: id, orderSource: 'POS', deliveryStatus: { $ne: 'Cancelled' }, isPaid: false },
      { $set: { isPaid: true, paidAt: new Date(), paymentStatus: 'PAID',
        creditSettledAt: new Date(), creditSettledMethod: paymentMethod } },
      { returnDocument: 'after' }
    );
    if (!order) return res.status(409).json({ message: 'Choose an unpaid counter entry' });
    const received = (order.totalPrice || 0) - (order.creditPaidAmount || 0);
    await recordKhataPayment({ orders: [order], amount: received, method: paymentMethod, req });
    await recordAudit(req, {
      action: 'order.mark-paid',
      entity: 'Order',
      entityId: order._id,
      summary: `Marked order ₹${order.totalPrice} for ${order.name || 'a customer'} paid (${paymentMethod})`
    });

    res.json({ message: 'Order marked as paid successfully', order });
  } catch (error) {
    res.status(500).json({ message: 'Server Error', error: error.message });
  }
};

export const getCreditCustomerOrders = async (req, res) => {
  try {
    const { id } = req.params;
    let query = { orderSource: 'POS' };
    if (id.startsWith('guest_')) {
      const phoneOrName = id.replace('guest_', '');
      Object.assign(query, { user: null, _id: /^[a-f0-9]{24}$/i.test(phoneOrName) ? phoneOrName : null });
    } else {
      query.user = id;
    }

    const orders = await Order.find(query).sort({ createdAt: -1 }).lean();
    res.json(orders);
  } catch (err) {
    res.status(500).json({ message: 'Failed to fetch customer orders', error: err.message });
  }
};

export const getCreditCustomerDetails = async (req, res) => {
  try {
    const { id } = req.params;
    let customer = null;
    let orderQuery = { orderSource: 'POS' };
    let billQuery = {};

    if (id.startsWith('guest_')) {
      const phoneOrName = id.replace('guest_', '');
      Object.assign(orderQuery, { user: null, _id: /^[a-f0-9]{24}$/i.test(phoneOrName) ? phoneOrName : null });
      billQuery = { guestId: id };
      const guest = orderQuery._id && await Order.findOne(orderQuery).lean();
      if (!guest) return res.status(404).json({ message: 'Unlinked counter entry required' });
      customer = {
        customerId: id,
        userId: null,
        name: guest.name || 'Guest',
        phone: guest.phone || '',
        email: '',
        address: '',
        billingCycle: '15 Days',
        isCreditCustomer: true,
        creditLimit: 0,
        status: 'Active'
      };
    } else {
      orderQuery.user = id;
      billQuery = { user: id };
      const u = await User.findOne({ _id: id, role: 'user' }).lean();
      if (u) {
        customer = {
          customerId: u._id.toString(),
          userId: u._id.toString(),
          name: u.name,
          phone: u.phone || '',
          email: u.email || '',
          address: u.address || (u.deliveryAddress ? `${u.deliveryAddress.line || ''} ${u.deliveryAddress.area || ''}`.trim() : ''),
          billingCycle: u.billingCycle && u.billingCycle !== 'none' ? u.billingCycle : '15 Days',
          isCreditCustomer: u.isCreditCustomer ?? true,
          creditLimit: u.creditLimit || 0,
          creditNotes: u.creditNotes || '',
          status: 'Active'
        };
      } else {
        customer = {
          customerId: id,
          userId: id,
          name: 'Customer',
          phone: '',
          email: '',
          address: '',
          billingCycle: '15 Days',
          isCreditCustomer: true,
          creditLimit: 0,
          status: 'Active'
        };
      }
    }

    // Fetch all non-cancelled POS orders (both paid and unpaid)
    const orders = await Order.find({
      ...orderQuery,
      orderStatus: { $ne: 'Cancelled' },
      deliveryStatus: { $ne: 'Cancelled' },
      isDeleted: { $ne: true }
    }).sort({ createdAt: -1 }).lean();

    // Fetch all saved KhataBills
    const bills = await KhataBill.find(billQuery).sort({ startDate: -1 }).lean();

    // Shared canonical calculation (identical to /api/erp/pos/credit-customers summary)
    const stats = computeCustomerKhataStats(orders);
    const billOverlapWarning = detectOverlappingKhataBills(bills, orders);
    const unpaidBillsCount = bills.filter(b => b.status !== 'Settled' && b.status !== 'Cancelled' && !b.isDeleted).length;

    customer.totalBilledAmount = stats.totalBilledAmount;
    customer.totalPaidAmount = stats.totalPaidAmount;
    customer.totalDue = stats.totalDue;
    customer.unpaidCount = stats.unpaidCount;
    customer.status = stats.totalDue === 0 ? 'Settled' : 'Active';

    res.json({
      customer,
      stats: {
        totalMilkLitres: stats.totalMilkLitres,
        totalBilledAmount: stats.totalBilledAmount,
        totalPaidAmount: stats.totalPaidAmount,
        totalDue: stats.totalDue,
        overdueAmount: stats.overdueAmount,
        unbilledDeliveredValue: billOverlapWarning.unbilledDeliveredValue,
        unbilledDeliveriesCount: billOverlapWarning.unbilledDeliveriesCount,
        unpaidOrdersCount: stats.unpaidCount,
        unpaidBillsCount,
        totalOrdersCount: orders.length,
        totalBillsCount: bills.length
      },
      billOverlapWarning,
      paymentRecords: stats.paymentRecords,
      orders,
      bills
    });
  } catch (err) {
    console.error('Error in getCreditCustomerDetails');
    res.status(500).json({ message: 'Failed to fetch customer details', error: err.message });
  }
};

export const createCreditCustomerBill = async (req, res) => {
  try {
    const { id } = req.params;
    const { startDate, endDate, notes, dueDate, customDeliveries } = req.body;

    if (!startDate || !endDate) {
      return res.status(400).json({ message: 'Start date and end date are required' });
    }

    const start = new Date(startDate);
    start.setHours(0, 0, 0, 0);
    const end = new Date(endDate);
    end.setHours(23, 59, 59, 999);

    if (start > end) {
      return res.status(400).json({ message: 'Start date cannot be after end date' });
    }

    let customerName = 'Customer';
    let customerPhone = '';
    let customerAddress = '';
    let billingCycle = '15 Days';
    let isGuest = id.startsWith('guest_');

    if (isGuest) {
      const guestId = id.slice(6);
      const guest = /^[a-f0-9]{24}$/i.test(guestId) && await Order.findOne({ _id: guestId, user: null, orderSource: 'POS' }).lean();
      if (!guest) return res.status(404).json({ message: 'Unlinked counter entry required' });
      customerName = guest.name || 'Guest';
      customerPhone = guest.phone || '';
    } else {
      const u = await User.findOne({ _id: id, role: 'user' }).lean();
      if (u) {
        customerName = u.name;
        customerPhone = u.phone || '';
        customerAddress = u.address || '';
        billingCycle = u.billingCycle && u.billingCycle !== 'none' ? u.billingCycle : '15 Days';
      }
    }

    // Find non-cancelled POS orders in date range
    let orderQuery = {
      orderSource: 'POS',
      orderStatus: { $ne: 'Cancelled' },
      deliveryStatus: { $ne: 'Cancelled' },
      isDeleted: { $ne: true }
    };
    let existingBillQuery = {};
    if (isGuest) {
      Object.assign(orderQuery, { user: null, _id: id.slice(6) });
      existingBillQuery = { guestId: id };
    } else {
      orderQuery.user = id;
      existingBillQuery = { user: id };
    }

    // Match on the calendar day of each entry (notes date first) so entries
    // saved before this fix, whose createdAt is the typing day, still land in
    // the right billing period.
    const startKey = String(startDate).slice(0, 10);
    const endKey = String(endDate).slice(0, 10);
    const [allCandidateOrders, existingBills] = await Promise.all([
      Order.find(orderQuery).lean(),
      KhataBill.find(existingBillQuery).lean()
    ]);

    const rangeOrders = allCandidateOrders
      .filter((o) => {
        const k = orderEntryDateKey(o);
        return k && k >= startKey && k <= endKey;
      })
      .sort((a, b) => orderEntryDateKey(a).localeCompare(orderEntryDateKey(b)));

    // Prevent duplicate billing: exclude any delivery already allocated to an existing active KhataBill
    const { eligibleOrders, alreadyBilledOrders, overlappingBillNumbers } = filterUnbilledDeliveries(
      rangeOrders,
      existingBills
    );

    const hasCustomDeliveries = Array.isArray(customDeliveries) && customDeliveries.length > 0;
    if (!hasCustomDeliveries && eligibleOrders.length === 0) {
      const msg =
        alreadyBilledOrders.length > 0
          ? `All ${alreadyBilledOrders.length} deliveries in this period are already billed under ${overlappingBillNumbers.join(', ')}. Duplicate invoice prevented.`
          : 'No unbilled deliveries found in the selected date range.';
      return res.status(409).json({
        message: msg,
        alreadyBilledCount: alreadyBilledOrders.length,
        overlappingBillNumbers
      });
    }

    const matchedOrders = eligibleOrders;

    // Build daily deliveries list
    const dailyDeliveries = [];
    let totalLitres = 0;
    let totalAmount = 0;

    if (hasCustomDeliveries) {
      for (const d of customDeliveries) {
        dailyDeliveries.push({
          date: d.date,
          litres: Number(d.litres) || 0,
          rate: Number(d.rate) || 0,
          amount: Number(d.amount) || 0,
          productName: d.productName || 'Milk',
          shift: d.shift || 'Morning',
          orderId: d.orderId || undefined
        });
        totalLitres += Number(d.litres) || 0;
        totalAmount += Number(d.amount) || 0;
      }
    } else {
      for (const o of matchedOrders) {
        const oDateStr = orderEntryDateKey(o);
        let orderLitres = 0;
        let pName = 'Cow Milk';
        if (Array.isArray(o.orderItems) && o.orderItems.length > 0) {
          for (const it of o.orderItems) {
            const itName = it.name || 'Milk';
            pName = itName;
            const itQty = Number(it.qty) || 1;
            if (itName.includes('500')) {
              orderLitres += (itQty * 0.5);
            } else {
              orderLitres += itQty;
            }
          }
        } else {
          orderLitres = 1;
        }

        const amt = roundMoney(o.totalPrice || 0);
        totalLitres += orderLitres;
        totalAmount = roundMoney(totalAmount + amt);

        dailyDeliveries.push({
          date: oDateStr,
          litres: orderLitres,
          rate: orderLitres > 0 ? roundMoney(amt / orderLitres) : amt,
          amount: amt,
          productName: pName,
          shift: (o.notes || '').includes('Evening') ? 'Evening' : 'Morning',
          orderId: o._id
        });
      }
    }

    // Generate unique sequential bill number. Counting documents repeats a
    // number once any bill has been deleted, so continue from the highest
    // number issued today and retry if another request grabs it first.
    const datePrefix = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const billPrefix = `BILL-${datePrefix}-`;
    const lastToday = await KhataBill.findOne({ billNumber: new RegExp(`^${billPrefix}\\d+$`) })
      .sort({ billNumber: -1 })
      .select('billNumber')
      .lean();
    let nextSeq = lastToday ? parseInt(lastToday.billNumber.slice(billPrefix.length), 10) + 1 : 1;

    const dateRangeStr = `${start.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })} – ${end.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}`;

    const billFields = {
      user: isGuest ? undefined : id,
      guestId: isGuest ? id : undefined,
      customerName,
      customerPhone,
      customerAddress,
      billingCycle,
      startDate: start,
      endDate: end,
      dateRangeStr,
      orders: matchedOrders.map(o => o._id),
      dailyDeliveries,
      totalLitres: Math.round(totalLitres * 100) / 100,
      subtotal: totalAmount,
      totalAmount: totalAmount,
      paidAmount: 0,
      status: 'Unpaid',
      dueDate: dueDate ? new Date(dueDate) : new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
      notes: notes || '',
      createdBy: req.user?._id
    };

    let newBill = null;
    for (let attempt = 0; attempt < 10 && !newBill; attempt++) {
      try {
        newBill = await KhataBill.create({
          ...billFields,
          billNumber: `${billPrefix}${String(nextSeq).padStart(4, '0')}`
        });
      } catch (createErr) {
        if (createErr?.code !== 11000 || attempt === 9) throw createErr;
        nextSeq += 1;
      }
    }

    // Tag orders with khataBill
    if (matchedOrders.length > 0) {
      await Order.updateMany(
        { _id: { $in: matchedOrders.map(o => o._id) } },
        { $set: { khataBill: newBill._id } }
      );
    }

    await recordAudit(req, {
      action: 'khata.create-bill',
      entity: 'KhataBill',
      entityId: newBill._id,
      summary: `Generated bill ${newBill.billNumber} for ${customerName} (₹${totalAmount}, ${dateRangeStr})`
    });

    res.status(201).json({
      message: 'Bill created successfully',
      bill: newBill
    });
  } catch (err) {
    console.error('Error creating khata bill');
    res.status(500).json({ message: 'Failed to create bill', error: err.message });
  }
};

export const settleCreditBill = async (req, res) => {
  try {
    const { billId } = req.params;
    const { paymentMethod = 'Cash', amount } = req.body;

    const bill = await KhataBill.findById(billId);
    if (!bill) {
      return res.status(404).json({ message: 'Bill not found' });
    }

    const due = roundMoney((bill.totalAmount || 0) - (bill.paidAmount || 0));
    if (due <= 0) return res.status(409).json({ message: 'This bill is already settled' });
    const settleAmt = amount !== undefined ? Number(amount) : due;
    if (!Number.isFinite(settleAmt) || settleAmt <= 0) {
      return res.status(400).json({ message: 'Enter the amount received' });
    }
    if (settleAmt > due + 1) {
      return res.status(400).json({ message: `Only ₹${due} is left on this bill` });
    }

    // The entries on this bill. Bills older than that list go by their dates.
    const ids = [...getBillAllocatedOrderIds(bill)];
    let entries;
    if (ids.length) {
      entries = await Order.find({ _id: { $in: ids }, orderSource: 'POS', user: bill.user || null, isPaid: false, deliveryStatus: { $ne: 'Cancelled' } });
    } else {
      const orderQuery = { orderSource: 'POS', isPaid: false, deliveryStatus: { $ne: 'Cancelled' } };
      if (bill.user) {
        orderQuery.user = bill.user;
      } else if (bill.guestId) {
        const gName = bill.guestId.replace('guest_', '');
        Object.assign(orderQuery, { user: null, _id: /^[a-f0-9]{24}$/i.test(gName) ? gName : null });
      }
      if (!bill.user && !bill.guestId) return res.status(409).json({ message: 'Bill requires an owner before settlement' });
      const billStartKey = localDateKey(new Date(bill.startDate));
      const billEndKey = localDateKey(new Date(bill.endDate));
      entries = (await Order.find(orderQuery)).filter((o) => {
        const k = orderEntryDateKey(o);
        return k && k >= billStartKey && k <= billEndKey;
      });
    }
    entries.sort((a, b) => a.createdAt - b.createdAt);

    const full = due - settleAmt < 1;
    bill.paidAmount = full ? bill.totalAmount : roundMoney((bill.paidAmount || 0) + settleAmt);
    bill.status = full ? 'Settled' : 'Partially Paid';
    bill.settledAt = new Date();
    bill.settledMethod = paymentMethod;
    await bill.save();

    // A part-payment clears only the oldest entries it covers.
    const { settledOrders, partiallyPaidOrders } =
      await payOldestFirst(entries, full ? Infinity : settleAmt, paymentMethod);
    await recordKhataPayment({
      orders: [...settledOrders, ...partiallyPaidOrders], bill, amount: settleAmt, method: paymentMethod, req
    });

    await recordAudit(req, {
      action: 'khata.settle-bill',
      entity: 'KhataBill',
      entityId: bill._id,
      summary: `${full ? 'Settled' : 'Part-paid'} bill ${bill.billNumber}: ₹${settleAmt} (${paymentMethod})`
    });

    res.json({
      message: full ? `Bill ${bill.billNumber} settled` : `₹${settleAmt} received. ₹${roundMoney(due - settleAmt)} is still left on ${bill.billNumber}`,
      bill
    });
  } catch (err) {
    console.error('Error settling bill');
    res.status(500).json({ message: 'Failed to settle bill', error: err.message });
  }
};

export const getCreditCustomerBills = async (req, res) => {
  try {
    const { id } = req.params;
    let query = {};
    if (id.startsWith('guest_')) {
      query.guestId = id;
    } else {
      query.user = id;
    }
    const bills = await KhataBill.find(query).sort({ startDate: -1 }).lean();
    res.json(bills);
  } catch (err) {
    res.status(500).json({ message: 'Failed to fetch customer bills', error: err.message });
  }
};

export const deleteCreditBill = async (req, res) => {
  try {
    const { billId } = req.params;
    const bill = await KhataBill.findById(billId);
    if (!bill) {
      return res.status(404).json({ message: 'Bill not found' });
    }

    // Save copy to RecycleBin
    try {
      await RecycleBin.create({
        itemType: 'KhataBill',
        originalId: bill._id,
        name: `Khata Bill: ${bill.billNumber} (${bill.customerName})`,
        summary: `${bill.dateRangeStr || ''} • ${bill.totalLitres || 0}L • ₹${bill.totalAmount || 0}`,
        data: bill.toObject(),
        metadata: {
          customerName: bill.customerName,
          customerId: bill.user || null,
          amount: Number(bill.totalAmount) || 0,
          litres: Number(bill.totalLitres) || 0,
          billingCycle: bill.billingCycle || ''
        },
        deletedBy: req.user?._id || null,
        deletedByName: req.user?.name || 'Admin',
        deletedAt: new Date()
      });
    } catch (binErr) {
      console.warn('Failed to archive deleted bill to RecycleBin:', binErr.message);
    }

    // Unlink orders
    await Order.updateMany({ khataBill: bill._id }, { $unset: { khataBill: '' } });
    await KhataBill.findByIdAndDelete(billId);

    await recordAudit(req, {
      action: 'khata.delete-bill',
      entity: 'KhataBill',
      entityId: billId,
      summary: `Deleted bill ${bill.billNumber}`
    });

    res.json({ message: 'Bill moved to Recycle Bin successfully' });
  } catch (err) {
    res.status(500).json({ message: 'Failed to delete bill', error: err.message });
  }
};
