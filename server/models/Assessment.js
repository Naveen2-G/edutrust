import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  institutionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Institution', required: true, index: true },
  facultyAssignmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'FacultyAssignment', required: true },
  title: { type: String, required: true, trim: true },
  description: { type: String, trim: true, default: '' },
  type: { type: String, enum: ['QUIZ', 'ASSIGNMENT', 'MIDTERM', 'ENDTERM', 'FINAL', 'LAB', 'PROJECT', 'PRACTICAL', 'OTHER'], default: 'OTHER' },
  maxMarks: { type: Number, required: true, min: 0, validate: { validator: value => value > 0, message: 'Maximum marks must be greater than zero' } },
  passingMarks: { type: Number, required: true, min: 0 },
  assessmentDate: { type: Date, required: true },
  status: { type: String, enum: ['DRAFT', 'PUBLISHED', 'ARCHIVED'], default: 'DRAFT' },
  publishedAt: Date,
  publishedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null }
}, { timestamps: true });
schema.pre('validate', function (next) {
  if (this.passingMarks > this.maxMarks) {
    this.invalidate('passingMarks', 'Passing marks cannot exceed maximum marks');
  }
  next();
});
schema.index({ institutionId: 1, facultyAssignmentId: 1, assessmentDate: -1 });
export const Assessment = mongoose.model('Assessment', schema);
