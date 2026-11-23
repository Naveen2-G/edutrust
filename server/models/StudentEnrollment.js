import mongoose from 'mongoose';

const studentEnrollmentSchema = new mongoose.Schema({
  institutionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Institution', required: true },
  studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  departmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Department', required: true },
  programId: { type: mongoose.Schema.Types.ObjectId, ref: 'Program', required: true },
  academicYearId: { type: mongoose.Schema.Types.ObjectId, ref: 'AcademicYear', required: true },
  semesterId: { type: mongoose.Schema.Types.ObjectId, ref: 'Semester', required: true },
  sectionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Section', required: true },
  rollNumber: { type: String, required: true, trim: true },
  enrollmentNumber: { type: String, required: true, trim: true },
  status: { 
    type: String, 
    enum: ['ACTIVE', 'INACTIVE', 'COMPLETED', 'PROMOTED', 'FAILED', 'DETAINED', 'REPEAT', 'WITHDRAWN', 'AWAITING_RESULTS'], 
    default: 'ACTIVE' 
  },
  promotedFromEnrollmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'StudentEnrollment', default: null },
  progressionOutcome: { type: String, enum: ['PROMOTED', 'FAILED', 'DETAINED', 'REPEAT', 'WITHDRAWN', 'AWAITING_RESULTS', 'GRADUATED', null], default: null },
  progressionDate: { type: Date, default: null },
  progressionNote: { type: String, trim: true, default: '' },
  enrolledAt: { type: Date, default: Date.now }
}, { timestamps: true });

studentEnrollmentSchema.index({ institutionId: 1, rollNumber: 1, status: 1 }, { unique: true, partialFilterExpression: { status: 'ACTIVE' } });
studentEnrollmentSchema.index({ institutionId: 1, enrollmentNumber: 1, status: 1 }, { unique: true, partialFilterExpression: { status: 'ACTIVE' } });
studentEnrollmentSchema.index({ institutionId: 1, studentId: 1, academicYearId: 1, semesterId: 1, status: 1 }, { unique: true, partialFilterExpression: { status: 'ACTIVE' } });
studentEnrollmentSchema.index({ institutionId: 1, semesterId: 1, sectionId: 1, status: 1 });
studentEnrollmentSchema.index({ institutionId: 1, studentId: 1, status: 1 });

export const StudentEnrollment = mongoose.model('StudentEnrollment', studentEnrollmentSchema);
