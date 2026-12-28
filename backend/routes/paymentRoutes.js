import express from 'express';
import { createOrder, verifyPayment, getRazorpayKey } from '../controllers/paymentControllers.js';
import { optionalProtect } from '../middleware/authMiddleware.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { paymentOrderSchema } from '../validations/checkoutValidations.js';
import { openForOrders } from '../config/launch.js';

const router = express.Router();

router.post('/orders', openForOrders, optionalProtect, validateRequest(paymentOrderSchema), createOrder);
router.post('/verify', verifyPayment);
router.get('/key', getRazorpayKey);

export default router;
