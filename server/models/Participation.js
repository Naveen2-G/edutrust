import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  institutionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Institution', required: true, index: true },
  enrollmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'StudentEnrollment', required: true },
  facultyAssignmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'FacultyAssignment', required: true },
  // Nullable for legacy records; new records are populated from the authenticated user.
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, immutable: true },
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  date: { type: Date, required: true },
  activityType: { type: String, enum: ['CLASS_DISCUSSION', 'PRESENTATION', 'GROUP_WORK', 'LAB_ACTIVITY', 'PROJECT_ACTIVITY', 'OTHER'], default: 'OTHER' },
  description: { type: String, required: true, trim: true },
  score: { type: Number, required: true, min: 0, max: 100 },
  note: { type: String, trim: true, default: '' },
  integrityRevision: { type: Number, default: 0, min: 0 }
}, { timestamps: true });
schema.index({ institutionId: 1, enrollmentId: 1, date: -1 });
schema.index({ institutionId: 1, facultyAssignmentId: 1, date: -1, activityType: 1 });
export const Participation = mongoose.model('Participation', schema);
