import mongoose from 'mongoose';

const programSchema = new mongoose.Schema({
  institutionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Institution', required: true },
  departmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Department', required: true },
  name: { type: String, required: true, trim: true },
  code: { type: String, required: true, uppercase: true, trim: true },
  degreeType: { type: String, enum: ['BTECH', 'BE', 'BCA', 'MCA', 'MBA', 'MTECH', 'MSC', 'OTHER'], required: true },
  durationYears: { type: Number, required: true, min: 1 },
  totalSemesters: { type: Number, required: true, min: 1 },
  description: { type: String, default: '' },
  status: { type: String, enum: ['ACTIVE', 'INACTIVE'], default: 'ACTIVE' }
}, { timestamps: true });
programSchema.index({ institutionId: 1, code: 1 }, { unique: true });
export const Program = mongoose.model('Program', programSchema);