import mongoose from 'mongoose';

/** One change to a product's stock, and why. Never edited after it is written. */
const stockMovementSchema = new mongoose.Schema({
  product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
  productName: { type: String, default: '' },
  type: { type: String, required: true, enum: ['purchase', 'sale', 'wastage', 'correction', 'count'] },
  // Signed, in the product's own unit: 500 ml of a 1 Litre product is 0.5.
  qty: { type: Number, required: true },
  source: { type: String, enum: ['Shop', 'Website', 'App', 'Plan', 'Vendor', 'Admin'], default: 'Admin' },
  // The day the goods came in or go out, so an order for tomorrow is tomorrow's.
  date: { type: Date, required: true },
  ref: { type: mongoose.Schema.Types.ObjectId },
  note: { type: String, default: '' },
  counted: { type: Number },
  by: { type: String, default: '' }
}, { timestamps: true });

stockMovementSchema.index({ product: 1, date: 1 });
stockMovementSchema.index({ date: 1 });

export default mongoose.model('StockMovement', stockMovementSchema);
