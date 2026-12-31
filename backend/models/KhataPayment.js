import mongoose from 'mongoose';

/** Money received from a shop credit customer, on the day it was received. */
const khataPaymentSchema = new mongoose.Schema({
  customerName: { type: String, default: 'Customer' },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  amount: { type: Number, required: true, min: 0.01 },
  method: { type: String, default: 'Cash' },
  date: { type: Date, default: Date.now, index: true },
  bill: { type: mongoose.Schema.Types.ObjectId, ref: 'KhataBill' },
  billNumber: { type: String, default: '' },
  orders: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Order' }],
  by: { type: String, default: '' }
}, { timestamps: true });

export default mongoose.model('KhataPayment', khataPaymentSchema);
