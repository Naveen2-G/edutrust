import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  institutionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Institution', required: true, index: true },
  facultyAssignmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'FacultyAssignment', required: true },
  date: { type: Date, required: true },
  type: { type: String, enum: ['REGULAR', 'LECTURE', 'LAB', 'PRACTICAL', 'EXAM', 'OTHER'], default: 'REGULAR' },
  topic: { type: String, trim: true, default: '' },
  status: { type: String, enum: ['OPEN', 'CLOSED'], default: 'OPEN' }
}, { timestamps: true });
schema.index({ institutionId: 1, facultyAssignmentId: 1, date: -1 });
export const AttendanceSession = mongoose.model('AttendanceSession', schema);
