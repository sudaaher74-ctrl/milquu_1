import mongoose from 'mongoose';

const orderRefundSchema = new mongoose.Schema(
  {
    order: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      required: true,
      index: true
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      index: true
    },
    customerName: {
      type: String,
      default: 'Customer'
    },
    amount: {
      type: Number,
      required: true,
      min: 0.01
    },
    method: {
      type: String,
      enum: ['Wallet Credit', 'Razorpay', 'Cash/UPI Adjustment'],
      required: true
    },
    reason: {
      type: String,
      required: true,
      trim: true,
      maxlength: 300
    },
    razorpayPaymentId: {
      type: String
    },
    razorpayRefundId: {
      type: String
    },
    status: {
      type: String,
      enum: ['Completed', 'Failed'],
      default: 'Completed'
    },
    processedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    }
  },
  { timestamps: true }
);

const OrderRefund = mongoose.model('OrderRefund', orderRefundSchema);

export default OrderRefund;
