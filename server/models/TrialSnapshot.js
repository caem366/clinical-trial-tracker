import mongoose from 'mongoose';

const trialSnapshotSchema = new mongoose.Schema(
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
      uppercase: true,
      index: true
    },
    capturedAt: {
      type: Date,
      default: Date.now
    },
    status: { type: String, default: '' },
    enrollment: { type: Number, default: null },
    lastUpdated: { type: Date, default: null },
    snapshot: {
      type: mongoose.Schema.Types.Mixed,
      required: true
    }
  },
  { timestamps: true }
);

trialSnapshotSchema.index({ userId: 1, nctId: 1, capturedAt: -1 });

const TrialSnapshot = mongoose.model('TrialSnapshot', trialSnapshotSchema);

export default TrialSnapshot;
