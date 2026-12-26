// Orders placed from the website cart (/cart), by guests or signed-in customers.
//
// The website used to charge the customer through Razorpay and then post the
// order to /api/users/orders, which requires a login and a different payload —
// so the payment went through and the order was rejected. This endpoint takes
// the cart as the website has it, prices it here, and for an online payment
// proves the money actually arrived, for this amount, before recording anything.

import Order from '../models/Order.js';
import PendingCheckout from '../models/PendingCheckout.js';
import { createWebOrder, recordSavedCheckout, PaymentBusyError } from '../services/razorpayPayments.js';
import { priceBasket, PricingError } from '../services/subscriptionPricing.js';
import { normalisePhone } from '../utils/phone.js';
import { isGatewayConfigured, isValidPaymentSignature, razorpayClient } from '../utils/razorpay.js';

// @route  POST /api/orders/checkout
// @access Public (a signed-in customer's order is linked to their account)
export const placeWebOrder = async (req, res) => {
  try {
    const {
      name, phone, items, shippingAddress, paymentMethod, deliverySlot,
      razorpay_order_id, razorpay_payment_id, razorpay_signature
    } = req.body;

    const isOnline = paymentMethod === 'ONLINE';

    if (isOnline) {
      if (!isGatewayConfigured()) {
        return res.status(500).json({ message: 'Payment gateway is not configured' });
      }
      if (!isValidPaymentSignature(razorpay_order_id, razorpay_payment_id, razorpay_signature)) {
        return res.status(400).json({ message: 'Payment verification failed' });
      }
    }
    const payment = isOnline
      ? { orderId: razorpay_order_id, paymentId: razorpay_payment_id, signature: razorpay_signature }
      : undefined;

    // The details saved before payment are what was paid for. The webhook may
    // already have placed this order; the customer still sees it succeed.
    if (payment && await PendingCheckout.exists({ razorpayOrderId: payment.orderId })) {
      const { order, created } = await recordSavedCheckout(payment);
      return res.status(created ? 201 : 200).json(order);
    }

    const basket = await priceBasket(items);
    if (basket.totalPaise <= 0) {
      return res.status(400).json({ message: 'Your cart is empty' });
    }

    if (payment) {
      if (await Order.exists({ razorpayPaymentId: payment.paymentId })) {
        return res.status(400).json({ message: 'This payment has already been used for an order' });
      }
      const rzpOrder = await razorpayClient().orders.fetch(payment.orderId);
      if (rzpOrder?.notes?.purpose && rzpOrder.notes.purpose !== 'order') {
        return res.status(400).json({ message: 'This payment was not made for an order' });
      }
      if (!rzpOrder || Number(rzpOrder.amount) !== basket.totalPaise) {
        // The amount paid must be exactly what this cart costs now.
        return res.status(400).json({
          message: 'The amount paid does not match your cart. Please contact us with your payment ID for a refund.',
          paymentId: payment.paymentId
        });
      }
    }

    const order = await createWebOrder({
      user: req.user && req.user.role === 'user' ? req.user._id : undefined,
      name: String(name).trim(),
      phone: normalisePhone(phone),
      shippingAddress,
      deliverySlot,
      items: basket.items,
      totalPaise: basket.totalPaise
    }, payment);

    res.status(201).json(order);
  } catch (error) {
    if (error instanceof PricingError) {
      return res.status(400).json({ message: error.message });
    }
    if (error instanceof PaymentBusyError) {
      return res.status(503).json({ message: 'Your payment was received and your order is still being saved. Please do not pay again.' });
    }
    if (error?.code === 11000) {
      return res.status(400).json({ message: 'This payment has already been used for an order' });
    }
    res.status(500).json({ message: 'Could not place the order', error: error.message });
  }
};
