import express from 'express';
import {
  getPurchases, createPurchase, updatePurchase, deletePurchase,
  recordVendorPayment, getVendorsSummary, getVendorLedger, matchPurchaseToFinancier,
  getExpenses, createExpense,
  getProcurements, createProcurement,
  getWastages, createWastage,
  getOrders, createOrder,
  getDashboardAnalytics,
  getDeliveryStaff, createDeliveryStaff, deleteDeliveryStaff,
  updateStaffLocation,
  updateOrder,
  deleteOrder,
  assignOrderToStaff,
  getCreditCustomers,
  getCreditCustomerOrders,
  settleCreditCustomer,
  markPOSOrderPaid,
  getCreditCustomerDetails,
  createCreditCustomerBill,
  settleCreditBill,
  getCreditCustomerBills,
  deleteCreditBill,
  getPOSDaybookSummary
} from '../controllers/erpControllers.js';
import {
  getFinanciersSummary,
  getFinancierById,
  createFinancier,
  updateFinancier,
  deleteFinancier,
  getFinancierLedger,
  recordFinancierTransaction,
  deleteFinancierTransaction
} from '../controllers/financierControllers.js';
import { getLiveTracking, assignStaffToArea } from '../controllers/adminPanelControllers.js';
import { protect, managerUp, staffUp } from '../middleware/authMiddleware.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { assignAreaSchema } from '../validations/adminValidations.js';

import { dailyCheck, countStock, countCash } from '../controllers/dailyCheckControllers.js';

const router = express.Router();

// staffUp — the counter and the round (POS, khata, orders, wastage, deliveries)
// managerUp — purchasing, expenses, procurement, staff records, analytics

// Daily Check: the day's goods and money, and the shelf and drawer counts
router.get('/daily-check', protect, managerUp, dailyCheck);
router.post('/stock/count', protect, managerUp, countStock);
router.post('/cash/count', protect, managerUp, countCash);

router.route('/purchases').get(protect, managerUp, getPurchases).post(protect, managerUp, createPurchase);
router.post('/purchases/:id/match-financier', protect, managerUp, matchPurchaseToFinancier);
router.route('/purchases/:id').put(protect, managerUp, updatePurchase).delete(protect, managerUp, deletePurchase);

// Vendor Accounting & Ledger (Khata)
router.route('/vendors/summary').get(protect, managerUp, getVendorsSummary);
router.route('/vendors/:supplierName/ledger').get(protect, managerUp, getVendorLedger);
router.route('/vendors/payment').post(protect, managerUp, recordVendorPayment);
router.route('/expenses').get(protect, staffUp, getExpenses).post(protect, staffUp, createExpense);
router.route('/procurements').get(protect, managerUp, getProcurements).post(protect, managerUp, createProcurement);
router.route('/wastages').get(protect, staffUp, getWastages).post(protect, staffUp, createWastage);

// Shop POS Daybook (Collections, Expenses, Wastage & Cash Register)
router.route('/pos/summary').get(protect, staffUp, getPOSDaybookSummary);

// Orders. POS is the only creator here. It was public, which let anyone
// create orders already marked paid, at any price, against any customer.
router.route('/orders').get(protect, staffUp, getOrders).post(protect, staffUp, createOrder);
router.route('/orders/:id').put(protect, staffUp, updateOrder).delete(protect, staffUp, deleteOrder);
router.route('/orders/:id/assign').put(protect, staffUp, assignOrderToStaff);
router.route('/orders/:id/pay').put(protect, staffUp, markPOSOrderPaid);

// Credit Customers & Khata
router.route('/credit-customers').get(protect, staffUp, getCreditCustomers);
router.route('/credit-customers/:id/details').get(protect, staffUp, getCreditCustomerDetails);
router.route('/credit-customers/:id/orders').get(protect, staffUp, getCreditCustomerOrders);
router.route('/credit-customers/:id/bills').get(protect, staffUp, getCreditCustomerBills).post(protect, staffUp, createCreditCustomerBill);
router.route('/credit-customers/:id/settle').post(protect, staffUp, settleCreditCustomer);
router.route('/credit-bills/:billId/settle').post(protect, staffUp, settleCreditBill);
router.route('/credit-bills/:billId').delete(protect, staffUp, deleteCreditBill);

// Financier Khata & Ledger (Financing for Milk Procurement & Settlements)
router.route('/financiers').get(protect, managerUp, getFinanciersSummary).post(protect, managerUp, createFinancier);
router.route('/financiers/transaction').post(protect, managerUp, recordFinancierTransaction);
router.route('/financiers/transaction/:id').delete(protect, managerUp, deleteFinancierTransaction);
router.route('/financiers/:id/ledger').get(protect, managerUp, getFinancierLedger);
router.route('/financiers/:id').get(protect, managerUp, getFinancierById).put(protect, managerUp, updateFinancier).delete(protect, managerUp, deleteFinancier);

router.get('/delivery-staff/live', protect, staffUp, getLiveTracking);
router.route('/delivery-staff').get(protect, staffUp, getDeliveryStaff).post(protect, managerUp, createDeliveryStaff);
router.route('/delivery-staff/:id').delete(protect, managerUp, deleteDeliveryStaff);
router.route('/delivery-staff/:id/location').put(protect, managerUp, updateStaffLocation);
router.post('/delivery-staff/:id/assign-area', protect, managerUp, validateRequest(assignAreaSchema), assignStaffToArea);

import { getCanonicalFinancialSummary, getReconciliationSnapshot } from '../services/financialService.js';

router.get('/analytics', protect, managerUp, getDashboardAnalytics);

router.get('/financial-summary', protect, managerUp, async (req, res) => {
  try {
    const summary = await getCanonicalFinancialSummary({
      dateRange: req.query.dateRange,
      startDate: req.query.startDate,
      endDate: req.query.endDate
    });
    res.json(summary);
  } catch (error) {
    res.status(500).json({ message: 'Error computing financial summary', error: error.message });
  }
});

router.get('/reconciliation', protect, managerUp, async (req, res) => {
  try {
    const snapshot = await getReconciliationSnapshot();
    res.json(snapshot);
  } catch (error) {
    res.status(500).json({ message: 'Error computing reconciliation snapshot', error: error.message });
  }
});

export default router;
