import mongoose from 'mongoose';

const waitlistEntrySchema = new mongoose.Schema(
  {
    phone: {
      type: String,
      required: true,
      trim: true,
      index: true
    },
    name: {
      type: String,
      default: '',
      trim: true,
      maxlength: 100
    },
    productPreference: {
      type: String,
      default: 'All Products',
      trim: true,
      maxlength: 80
    },
    leadType: {
      type: String,
      enum: ['Home', 'Corporate'],
      default: 'Home',
      index: true
    },
    companyName: {
      type: String,
      default: '',
      trim: true,
      maxlength: 120
    },
    area: {
      type: String,
      default: '',
      trim: true,
      maxlength: 80
    },
    dailyLitres: {
      type: String,
      default: '',
      trim: true,
      maxlength: 40
    },
    status: {
      type: String,
      enum: ['Waiting', 'Notified'],
      default: 'Waiting',
      index: true
    },
    notifiedAt: {
      type: Date
    }
  },
  { timestamps: true }
);

const WaitlistEntry = mongoose.model('WaitlistEntry', waitlistEntrySchema);

export default WaitlistEntry;
