import mongoose from 'mongoose';

const institutionSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Institution name is required'],
      trim: true
    },
    code: {
      type: String,
      required: [true, 'Institution code is required'],
      unique: true,
      uppercase: true,
      trim: true
    },
    email: {
      type: String,
      required: [true, 'Institution contact email is required'],
      lowercase: true,
      trim: true
    },
    phone: {
      type: String,
      default: ''
    },
    address: {
      type: String,
      default: ''
    },
    city: {
      type: String,
      default: ''
    },
    state: {
      type: String,
      default: ''
    },
    country: {
      type: String,
      default: ''
    },
    logo: {
      type: String,
      default: ''
    },
    status: {
      type: String,
      enum: ['ACTIVE', 'INACTIVE', 'SUSPENDED'],
      default: 'ACTIVE'
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    workloadPolicy: {
      maxWeeklyTeachingHours: { type: Number, min: 0, default: 0 },
      maxAssignedSections: { type: Number, min: 0, default: 0 },
      maxSubjectAssignments: { type: Number, min: 0, default: 0 }
    }
  },
  {
    timestamps: true
  }
);

institutionSchema.pre('save', function (next) {
  if (this.code) {
    this.code = this.code.toUpperCase().trim();
  }
  next();
});

institutionSchema.set('toJSON', {
  transform: (doc, ret) => {
    delete ret.__v;
    return ret;
  }
});

export const Institution = mongoose.model('Institution', institutionSchema);
