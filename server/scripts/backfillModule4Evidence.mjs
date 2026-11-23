import dotenv from 'dotenv';
dotenv.config({ path: '../.env' });
dotenv.config({ path: '.env.fabric.local' });
import mongoose from 'mongoose';
import { Participation } from '../models/Participation.js';
import { AssessmentResult } from '../models/AssessmentResult.js';
import { AcademicRecordRevision } from '../models/AcademicRecordRevision.js';
import { captureAcademicRecordRevision } from '../services/academicRecordIntegrity.js';
import { createOrGetAnchor } from '../services/academicRecordAnchoring.js';
await mongoose.connect(process.env.MONGODB_URI);
for (const [Model, recordType] of [[Participation, 'PARTICIPATION'], [AssessmentResult, 'ASSESSMENT_RESULT']]) {
  for (const record of await Model.find({}).lean()) {
    let revision = await AcademicRecordRevision.findOne({ recordType, recordId: record._id }).sort({ revision: -1 });
    if (!revision) {
      revision = await captureAcademicRecordRevision({ recordType, record, actorUserId: record.createdBy });
      await Model.updateOne({ _id: record._id }, { $set: { integrityRevision: revision.revision } }, { timestamps: false });
      console.log(`captured ${recordType} ${record._id} revision ${revision.revision}`);
    }
    const anchor = await createOrGetAnchor({ revisionId: revision._id, institutionId: revision.institutionId, institutionReference: String(revision.institutionId), actorUserId: record.createdBy });
    console.log(`anchored ${recordType} ${record._id}: ${anchor.status}`);
  }
}
await mongoose.disconnect();
