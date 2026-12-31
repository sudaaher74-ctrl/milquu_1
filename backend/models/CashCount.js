import mongoose from 'mongoose';

/** The cash actually in the drawer at closing, one per day. */
const cashCountSchema = new mongoose.Schema({
  day: { type: Date, required: true, unique: true },
  expected: { type: Number, required: true },
  counted: { type: Number, required: true },
  by: { type: String, default: '' }
}, { timestamps: true });

export default mongoose.model('CashCount', cashCountSchema);
