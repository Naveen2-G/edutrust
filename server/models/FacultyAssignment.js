import mongoose from 'mongoose';

const facultyAssignmentSchema = new mongoose.Schema({
  institutionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Institution', required: true },
  facultyId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  departmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Department', required: true },
  programId: { type: mongoose.Schema.Types.ObjectId, ref: 'Program', required: true },
  academicYearId: { type: mongoose.Schema.Types.ObjectId, ref: 'AcademicYear', required: true },
  semesterId: { type: mongoose.Schema.Types.ObjectId, ref: 'Semester', required: true },
  sectionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Section', required: true },
  subjectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Subject', default: null },
  subjectName: { type: String, required: true, trim: true },
  subjectCode: { type: String, required: true, uppercase: true, trim: true },
  teachingHours: { type: Number, min: 0, default: 0 },
  assignmentType: { type: String, enum: ['SUBJECT', 'CLASS_COORDINATOR', 'MENTOR', 'OTHER'], default: 'SUBJECT' },
  status: { type: String, enum: ['ACTIVE', 'INACTIVE'], default: 'ACTIVE' },
  attendanceSessionLock: {
    token: { type: String, select: false },
    expiresAt: { type: Date, select: false }
  }
}, { timestamps: true });
facultyAssignmentSchema.index({ institutionId: 1, facultyId: 1, semesterId: 1, sectionId: 1 });
facultyAssignmentSchema.index(
  { institutionId: 1, sectionId: 1, subjectId: 1 },
  { unique: true, partialFilterExpression: { subjectId: { $type: 'objectId' }, status: 'ACTIVE' } }
);
export const FacultyAssignment = mongoose.model('FacultyAssignment', facultyAssignmentSchema);