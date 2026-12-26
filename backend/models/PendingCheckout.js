import mongoose from 'mongoose';

/**
 * What a website customer is about to pay for, saved before the payment sheet
 * opens. If their browser never comes back, Razorpay's own notification can
 * still turn the payment into an order. Holds an address and phone number, so
 * MongoDB deletes it after a week; Razorpay stops retrying after a day.
 */
const pendingCheckoutSchema = new mongoose.Schema({
  razorpayOrderId: { type: String, required: true, unique: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  name: { type: String, required: true },
  phone: { type: String, required: true },
  shippingAddress: {
    address: { type: String },
    city: { type: String },
    postalCode: { type: String }
  },
  deliverySlot: { type: String, enum: ['Morning', 'Evening'], default: 'Morning' },
  // Priced when the payment was created, so a price change while the customer
  // is paying cannot orphan the payment.
  items: [{
    _id: false,
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
    name: String,
    quantity: Number,
    price: Number,
    image: String
  }],
  totalPaise: { type: Number, required: true },
  // Held while the order is being written, so the browser and the webhook
  // cannot both write it (and both take it out of stock).
  lockedAt: { type: Date, default: null },
  createdAt: { type: Date, default: Date.now, expires: 7 * 24 * 60 * 60 }
});

export default mongoose.model('PendingCheckout', pendingCheckoutSchema);
