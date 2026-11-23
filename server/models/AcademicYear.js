import mongoose from 'mongoose';

const academicYearSchema = new mongoose.Schema({
  institutionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Institution', required: true },
  name: { type: String, required: true, trim: true },
  startDate: { type: Date, required: true },
  endDate: { type: Date, required: true },
  status: { type: String, enum: ['ACTIVE', 'INACTIVE'], default: 'ACTIVE' },
  isCurrent: { type: Boolean, default: false }
}, { timestamps: true });
academicYearSchema.index({ institutionId: 1, name: 1 }, { unique: true });
academicYearSchema.index({ institutionId: 1, isCurrent: 1 });
academicYearSchema.pre('validate', function (next) {
  if (this.startDate >= this.endDate) this.invalidate('endDate', 'End date must be after start date');
  next();
});
export const AcademicYear = mongoose.model('AcademicYear', academicYearSchema);