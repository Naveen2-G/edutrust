import mongoose from 'mongoose';

const departmentSchema = new mongoose.Schema({
  institutionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Institution', required: [true, 'Institution ID is required for a department'] },
  name: { type: String, required: [true, 'Department name is required'], trim: true },
  normalizedName: { type: String, required: true, lowercase: true, trim: true },
  code: { type: String, required: [true, 'Department code is required'], uppercase: true, trim: true },
  description: { type: String, default: '' },
  status: { type: String, enum: ['ACTIVE', 'INACTIVE'], default: 'ACTIVE' }
}, { timestamps: true });

departmentSchema.index({ institutionId: 1, code: 1 }, { unique: true });
departmentSchema.index({ institutionId: 1, normalizedName: 1 }, { unique: true });
departmentSchema.pre('validate', function(next) { if (this.name) this.normalizedName = this.name.trim().toLowerCase().replace(/\s+/g, ' '); if (this.code) this.code = this.code.toUpperCase().trim(); next(); });
departmentSchema.set('toJSON', { transform: (doc, ret) => { delete ret.__v; return ret; } });
export const Department = mongoose.model('Department', departmentSchema);
