import { z } from 'zod';
import { isValidPhone } from '../utils/phone.js';

/**
 * A website cart line. The product id may carry a "-1L" / "-500ml" suffix from
 * the storefront's unit picker; the pricing service strips it. Price is not
 * accepted — the server prices every line itself.
 */
const cartItem = z.object({
  product: z.string().min(1, 'Invalid product'),
  quantity: z.coerce.number().int().min(1, 'Quantity must be at least 1').max(20, 'That is more than we can deliver in one order'),
  unit: z.string().optional(),
  name: z.string().optional()
});

const cartItems = z.array(cartItem).min(1, 'Your cart is empty').max(30);

const customerName = z.string().trim().min(2, 'Enter your name').max(60);
const customerPhone = z.string().trim().refine(isValidPhone, 'Enter a valid 10-digit mobile number');
const deliverySlot = z.enum(['Morning', 'Evening']).default('Morning');
const shippingAddress = z.object({
  address: z.string().trim().min(5, 'Enter your delivery address').max(300),
  city: z.string().trim().min(2, 'Choose your city').max(60),
  postalCode: z.string().trim().max(10).optional()
});

export const paymentOrderSchema = z.object({
  body: z.object({
    items: cartItems,
    // Who to deliver to, saved before payment so the order survives a closed
    // page. Optional only for pages opened before this was added.
    checkout: z.object({
      name: customerName,
      phone: customerPhone,
      shippingAddress,
      deliverySlot
    }).optional()
  })
});

export const webCheckoutSchema = z.object({
  body: z.object({
    name: customerName,
    phone: customerPhone,
    items: cartItems,
    shippingAddress,
    paymentMethod: z.enum(['COD', 'ONLINE', 'WALLET']),
    deliverySlot,
    razorpay_order_id: z.string().optional(),
    razorpay_payment_id: z.string().optional(),
    razorpay_signature: z.string().optional()
  }).superRefine((data, ctx) => {
    if (data.paymentMethod === 'ONLINE' && !(data.razorpay_order_id && data.razorpay_payment_id && data.razorpay_signature)) {
      ctx.addIssue({ code: 'custom', path: ['paymentMethod'], message: 'Payment details are missing' });
    }
  })
});
