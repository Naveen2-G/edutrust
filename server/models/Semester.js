import mongoose from 'mongoose';

const semesterSchema = new mongoose.Schema({
  institutionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Institution', required: true },
  departmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Department' },
  programId: { type: mongoose.Schema.Types.ObjectId, ref: 'Program', required: true },
  academicYearId: { type: mongoose.Schema.Types.ObjectId, ref: 'AcademicYear', required: true },
  semesterNumber: { type: Number, required: true, min: 1 },
  name: { type: String, required: true, trim: true },
  startDate: Date,
  endDate: Date,
  status: { 
    type: String, 
    enum: ['ACTIVE', 'INACTIVE', 'COMPLETED', 'UPCOMING', 'ARCHIVED'], 
    default: 'ACTIVE' 
  }
}, { timestamps: true });

semesterSchema.pre('validate', function (next) {
  if (this.startDate && this.endDate && this.startDate >= this.endDate) {
    this.invalidate('endDate', 'End date must be after start date');
  }
  next();
});

semesterSchema.index({ institutionId: 1, programId: 1, academicYearId: 1, semesterNumber: 1 }, { unique: true });
semesterSchema.index({ institutionId: 1, academicYearId: 1, status: 1 });
semesterSchema.index({ institutionId: 1, programId: 1 });

export const Semester = mongoose.model('Semester', semesterSchema);
