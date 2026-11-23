import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  institutionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Institution', required: true, index: true },
  assessmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Assessment', required: true },
  assessmentResultId: { type: mongoose.Schema.Types.ObjectId, ref: 'AssessmentResult', required: true, index: true },
  enrollmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'StudentEnrollment', required: true },
  requesterId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  originalMarks: { type: Number, required: true, min: 0 },
  proposedMarks: { type: Number, required: true, min: 0 },
  reason: { type: String, required: true, trim: true, minlength: 3 },
  status: { type: String, enum: ['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED'], default: 'PENDING', index: true },
  approverId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  decisionAt: { type: Date, default: null },
  rejectionReason: { type: String, trim: true, default: '' },
  appliedAt: { type: Date, default: null },
  previousRevisionId: { type: mongoose.Schema.Types.ObjectId, ref: 'AcademicRecordRevision', default: null },
  newRevisionId: { type: mongoose.Schema.Types.ObjectId, ref: 'AcademicRecordRevision', default: null },
  previousHash: { type: String, default: null },
  newHash: { type: String, default: null },
  previousTransactionId: { type: String, default: null },
  newTransactionId: { type: String, default: null },
  anchoringStatus: { type: String, enum: ['PENDING', 'CONFIRMED', 'FAILED', 'UNAVAILABLE'], default: 'PENDING' },
  approvalLock: { type: Boolean, default: false },
  approvalLockAt: { type: Date, default: null }
}, { timestamps: true });

schema.index(
  { assessmentResultId: 1, status: 1 },
  { unique: true, partialFilterExpression: { status: 'PENDING' } }
);

export const AssessmentCorrectionRequest = mongoose.model('AssessmentCorrectionRequest', schema);
