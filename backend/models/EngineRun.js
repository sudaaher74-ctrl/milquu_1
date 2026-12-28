import mongoose from 'mongoose';

/**
 * The last nightly run for each delivery date. Claims on SubscriptionDelivery
 * stop a double charge; this answers a different question — did the run happen
 * at all, and did it finish — which claims cannot when nobody was due.
 */
const engineRunSchema = new mongoose.Schema({
  deliveryDate: { type: Date, required: true, unique: true }, // midnight IST
  finishedAt: { type: Date },
  ok: { type: Boolean, default: false },
  summary: { type: Object },
  error: { type: String }
}, {
  timestamps: true
});

export default mongoose.model('EngineRun', engineRunSchema);
