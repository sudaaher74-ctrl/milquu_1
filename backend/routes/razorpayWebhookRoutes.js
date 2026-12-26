import express from 'express';
import { razorpayWebhook } from '../controllers/razorpayWebhookController.js';

const router = express.Router();

// The signature covers the exact bytes sent, so the body must stay unparsed.
router.post('/', express.raw({ type: () => true, limit: '200kb' }), razorpayWebhook);

export default router;
