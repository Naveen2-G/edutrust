import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  institutionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Institution', required: true, index: true },
  recordType: { type: String, enum: ['ASSESSMENT_RESULT', 'PARTICIPATION', 'ATTENDANCE_RECORD'], required: true },
  recordId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
  revision: { type: Number, required: true, min: 1 },
  hash: { type: String, required: true, match: /^[a-f0-9]{64}$/ },
  canonicalizationVersion: { type: String, required: true },
  envelope: { type: mongoose.Schema.Types.Mixed, required: true },
  actorUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  recordPublicId: { type: String, default: null },
  verificationTokenHash: { type: String, default: null, select: false, index: true },
  verificationTokenIssuedAt: { type: Date, default: null },
  createdAt: { type: Date, default: Date.now }
}, { timestamps: false });

schema.index({ recordType: 1, recordId: 1, revision: 1 }, { unique: true });
schema.index({ institutionId: 1, recordType: 1, recordId: 1, revision: -1 });
schema.index({ recordPublicId: 1 }, { unique: true, partialFilterExpression: { recordPublicId: { $type: 'string' } } });

export const AcademicRecordRevision = mongoose.model('AcademicRecordRevision', schema);
