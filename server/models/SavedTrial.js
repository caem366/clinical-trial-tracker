import mongoose from 'mongoose';

const locationSchema = new mongoose.Schema(
  {
    facility: { type: String, default: '' },
    city: { type: String, default: '' },
    state: { type: String, default: '' },
    country: { type: String, default: '' }
  },
  { _id: false }
);

const savedTrialSchema = new mongoose.Schema(
  {
    userId: {
      type: String,
      required: true,
      trim: true,
      index: true
    },
    nctId: {
      type: String,
      required: true,
      trim: true,
      uppercase: true
    },
    title: { type: String, default: 'Untitled trial' },
    sponsor: { type: String, default: '' },
    phase: { type: String, default: '' },
    status: { type: String, default: '' },
    enrollment: { type: Number, default: null },
    locations: { type: [locationSchema], default: [] },
    lastUpdated: { type: Date, default: null },
    notes: { type: String, default: '' },
    tags: { type: [String], default: [] },
    sourceUrl: { type: String, default: '' },
    rawTrial: { type: mongoose.Schema.Types.Mixed, default: null }
  },
  { timestamps: true }
);

savedTrialSchema.index({ userId: 1, nctId: 1 }, { unique: true });

const SavedTrial = mongoose.model('SavedTrial', savedTrialSchema);

export default SavedTrial;
