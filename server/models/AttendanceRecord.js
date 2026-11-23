import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  institutionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Institution', required: true, index: true },
  sessionId: { type: mongoose.Schema.Types.ObjectId, ref: 'AttendanceSession', required: true },
  enrollmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'StudentEnrollment', required: true },
  status: { type: String, enum: ['PRESENT', 'ABSENT', 'LATE', 'EXCUSED'], required: true },
  note: { type: String, trim: true, default: '' },
  integrityRevision: { type: Number, default: 0, min: 0 }
}, { timestamps: true });
schema.index({ sessionId: 1, enrollmentId: 1 }, { unique: true });
export const AttendanceRecord = mongoose.model('AttendanceRecord', schema);
