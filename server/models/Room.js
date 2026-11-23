import mongoose from 'mongoose';

const roomSchema = new mongoose.Schema({
  institutionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Institution', required: true, index: true },
  name: { type: String, required: true, trim: true },
  building: { type: String, trim: true, default: '' },
  floor: { type: String, trim: true, default: '' },
  type: { type: String, enum: ['CLASSROOM', 'LABORATORY', 'SEMINAR_HALL', 'OTHER'], default: 'CLASSROOM' },
  capacity: { type: Number, required: true, min: 1 },
  equipment: { type: [String], default: [] },
  status: { type: String, enum: ['ACTIVE', 'INACTIVE'], default: 'ACTIVE' }
}, { timestamps: true });

roomSchema.index({ institutionId: 1, name: 1 }, { unique: true });
roomSchema.index({ institutionId: 1, status: 1, type: 1 });

export const Room = mongoose.model('Room', roomSchema);
