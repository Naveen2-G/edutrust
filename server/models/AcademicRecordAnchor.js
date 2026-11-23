import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  institutionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Institution', required: true, index: true },
  revisionId: { type: mongoose.Schema.Types.ObjectId, ref: 'AcademicRecordRevision', required: true, index: true },
  anchorKey: { type: String, required: true, unique: true },
  anchorSchemaVersion: { type: String, required: true },
  recordType: { type: String, required: true },
  recordReference: { type: String, required: true },
  revisionNumber: { type: Number, required: true, min: 1 },
  recordHash: { type: String, required: true, match: /^[a-f0-9]{64}$/ },
  canonicalizationVersion: { type: String, required: true },
  institutionReference: { type: String, required: true },
  network: { type: String, required: true },
  channel: { type: String, required: true },
  chaincode: { type: String, required: true },
  onChainAnchorId: { type: String, default: null },
  transactionId: { type: String, default: null },
  submittedAt: { type: Date, default: null },
  confirmedAt: { type: Date, default: null },
  status: { type: String, enum: ['PENDING', 'CONFIRMED', 'FAILED', 'UNAVAILABLE'], default: 'PENDING' },
  retryCount: { type: Number, default: 0, min: 0 },
  lastFailureCategory: { type: String, default: null },
  lastAttemptBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  attemptLock: { type: Boolean, default: false },
  attemptLockAt: { type: Date, default: null },
  attemptLockOwnerToken: { type: String, default: null },
  lastAttemptAt: { type: Date, default: null }
}, { timestamps: true });

schema.index({ institutionId: 1, recordType: 1, recordReference: 1, revisionNumber: 1 }, { unique: true });
schema.index({ status: 1, lastAttemptAt: 1 });

export const AcademicRecordAnchor = mongoose.model('AcademicRecordAnchor', schema);
