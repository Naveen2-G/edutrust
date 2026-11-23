import mongoose from 'mongoose';

const correctionSchema = new mongoose.Schema({
  previousMarks: { type: Number, required: true },
  newMarks: { type: Number, required: true },
  previousStatus: { type: String, required: true },
  newStatus: { type: String, required: true },
  actorUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  reason: { type: String, required: true, trim: true },
  changedAt: { type: Date, default: Date.now }
}, { _id: false });

const schema = new mongoose.Schema({
  institutionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Institution', required: true, index: true },
  assessmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Assessment', required: true },
  enrollmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'StudentEnrollment', required: true },
  marks: { type: Number, required: true, min: 0 },
  grade: { type: String, trim: true, default: '' },
  feedback: { type: String, trim: true, default: '' },
  status: { type: String, enum: ['DRAFT', 'PUBLISHED', 'CORRECTED'], default: 'DRAFT' },
  // Nullable for results created before provenance tracking; new writes always set both from req.user.
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, immutable: true },
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  submittedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  submittedAt: { type: Date, default: null },
  approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  approvedAt: { type: Date, default: null },
  rejectedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  rejectedAt: { type: Date, default: null },
  rejectionReason: { type: String, trim: true, default: '' },
  publishedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  publishedAt: { type: Date, default: null },
  correctionHistory: { type: [correctionSchema], default: [] },
  integrityRevision: { type: Number, default: 0, min: 0 }
}, { timestamps: true });
schema.index({ assessmentId: 1, enrollmentId: 1 }, { unique: true });
export const AssessmentResult = mongoose.model('AssessmentResult', schema);
