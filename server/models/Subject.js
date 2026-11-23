import mongoose from 'mongoose';

const subjectSchema = new mongoose.Schema({
  institutionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Institution', required: true },
  departmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Department', required: true },
  programId: { type: mongoose.Schema.Types.ObjectId, ref: 'Program', required: true },
  academicYearId: { type: mongoose.Schema.Types.ObjectId, ref: 'AcademicYear', required: true },
  semesterId: { type: mongoose.Schema.Types.ObjectId, ref: 'Semester', required: true },
  code: { type: String, required: true, uppercase: true, trim: true },
  name: { type: String, required: true, trim: true },
  credits: { type: Number, required: true, min: 0 },
  type: {
    type: String,
    enum: ['CORE', 'ELECTIVE', 'PRACTICAL', 'LABORATORY', 'PROJECT', 'ASSOCIATE'],
    required: true
  },
  status: { type: String, enum: ['ACTIVE', 'INACTIVE'], default: 'ACTIVE' }
}, { timestamps: true });

subjectSchema.index(
  { institutionId: 1, programId: 1, academicYearId: 1, semesterId: 1, code: 1 },
  { unique: true }
);
subjectSchema.index({ institutionId: 1, departmentId: 1, status: 1 });

export const Subject = mongoose.model('Subject', subjectSchema);
