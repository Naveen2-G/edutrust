import mongoose from 'mongoose';

const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;
const timetableSchema = new mongoose.Schema({
  institutionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Institution', required: true, index: true },
  facultyAssignmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'FacultyAssignment', required: true },
  facultyId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  subjectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Subject', required: true },
  sectionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Section', required: true },
  roomId: { type: mongoose.Schema.Types.ObjectId, ref: 'Room', required: true },
  academicYearId: { type: mongoose.Schema.Types.ObjectId, ref: 'AcademicYear', required: true },
  semesterId: { type: mongoose.Schema.Types.ObjectId, ref: 'Semester', required: true },
  dayOfWeek: { type: Number, required: true, min: 0, max: 6 },
  startTime: { type: String, required: true, match: timePattern },
  endTime: { type: String, required: true, match: timePattern },
  sessionType: { type: String, enum: ['LECTURE', 'LAB', 'TUTORIAL'], default: 'LECTURE' },
  status: { type: String, enum: ['DRAFT', 'PUBLISHED', 'CANCELLED'], default: 'DRAFT' },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }
}, { timestamps: true });

timetableSchema.index({ institutionId: 1, academicYearId: 1, semesterId: 1, dayOfWeek: 1, startTime: 1 });
timetableSchema.index({ institutionId: 1, facultyId: 1, status: 1, dayOfWeek: 1 });
timetableSchema.index({ institutionId: 1, sectionId: 1, status: 1, dayOfWeek: 1 });
timetableSchema.index({ institutionId: 1, roomId: 1, status: 1, dayOfWeek: 1 });

export const TimetableEntry = mongoose.model('TimetableEntry', timetableSchema);
