import http from 'http';
import mongoose from 'mongoose';
import app from '../app.js';
import { connectDB } from '../config/db.js';
import { FacultyAssignment } from '../models/FacultyAssignment.js';
import { StudentEnrollment } from '../models/StudentEnrollment.js';
import { Assessment } from '../models/Assessment.js';
import { AssessmentResult } from '../models/AssessmentResult.js';
import { AcademicRecordRevision } from '../models/AcademicRecordRevision.js';
import { AcademicRecordAnchor } from '../models/AcademicRecordAnchor.js';
import { User } from '../models/User.js';
import { generateToken } from '../utils/jwt.js';

const facultyPassword = process.env.SEED_FACULTY_PASSWORD || process.env.LOCAL_DEV_SEED_PASSWORD;
const studentPassword = process.env.SEED_STUDENT_PASSWORD || process.env.LOCAL_DEV_SEED_PASSWORD;

let server;
let baseUrl;

const request = ({ method, path, token, body }) => new Promise((resolve, reject) => {
  const url = new URL(baseUrl + path);
  const req = http.request({
    hostname: url.hostname,
    port: url.port,
    path: url.pathname + url.search,
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }
  }, (res) => {
    let data = '';
    res.on('data', chunk => { data += chunk; });
    res.on('end', () => {
      try { resolve({ status: res.statusCode, body: JSON.parse(data) }); }
      catch { resolve({ status: res.statusCode, body: data }); }
    });
  });
  req.on('error', reject);
  if (body) req.write(JSON.stringify(body));
  req.end();
});

const assert = (condition, message) => {
  if (!condition) throw new Error(message);
};

const run = async () => {
  await connectDB();
  server = app.listen(0);
  baseUrl = `http://127.0.0.1:${server.address().port}`;

  const assignment = await FacultyAssignment.findOne({ status: 'ACTIVE' }).lean();
  const enrollment = await StudentEnrollment.findOne({
    institutionId: assignment.institutionId,
    programId: assignment.programId,
    academicYearId: assignment.academicYearId,
    semesterId: assignment.semesterId,
    sectionId: assignment.sectionId,
    status: 'ACTIVE'
  }).lean();
  const facultyUser = await User.findById(assignment.facultyId).select('_id role institutionId').lean();
  const studentUser = await User.findById(enrollment.studentId).select('_id role institutionId').lean();
  const facultyToken = generateToken({ userId: facultyUser._id.toString(), role: facultyUser.role, institutionId: facultyUser.institutionId.toString() });
  const studentToken = generateToken({ userId: studentUser._id.toString(), role: studentUser.role, institutionId: studentUser.institutionId.toString() });
  let assessmentId;

  try {
    const invalidMaximum = await request({
      method: 'POST',
      path: '/api/module3/assessments',
      token: facultyToken,
      body: { facultyAssignmentId: assignment._id, title: 'Invalid maximum', type: 'QUIZ', assessmentDate: '2026-10-12', maxMarks: 0, passingMarks: 0 }
    });
    assert(invalidMaximum.status === 400 || invalidMaximum.status === 422, 'Invalid maximum marks were accepted');

    const invalidPassing = await request({
      method: 'POST',
      path: '/api/module3/assessments',
      token: facultyToken,
      body: { facultyAssignmentId: assignment._id, title: 'Invalid passing', type: 'QUIZ', assessmentDate: '2026-10-12', maxMarks: 20, passingMarks: 21 }
    });
    assert(invalidPassing.status === 400 || invalidPassing.status === 422, 'Invalid passing marks were accepted');

    const created = await request({
      method: 'POST',
      path: '/api/module3/assessments',
      token: facultyToken,
      body: { facultyAssignmentId: assignment._id, title: 'Module 3 assessment test', description: 'Automated test', type: 'PRACTICAL', assessmentDate: '2026-10-12', maxMarks: 20, passingMarks: 8 }
    });
    assert(created.status === 201, 'Authorized faculty could not create an assessment');
    assessmentId = created.body.data._id;

    const published = await request({ method: 'PATCH', path: `/api/module3/assessments/${assessmentId}/publication`, token: facultyToken, body: { status: 'PUBLISHED' } });
    assert(published.status === 200 && published.body.data.status === 'PUBLISHED', 'Assessment publication failed');

    const negativeResult = await request({
      method: 'POST',
      path: '/api/module3/results',
      token: facultyToken,
      body: { assessmentId, enrollmentId: enrollment._id, marks: -1 }
    });
    assert(negativeResult.status === 400 || negativeResult.status === 422, 'Negative result marks were accepted');

    const excessiveResult = await request({
      method: 'POST',
      path: '/api/module3/results',
      token: facultyToken,
      body: { assessmentId, enrollmentId: enrollment._id, marks: 21 }
    });
    assert(excessiveResult.status === 400 || excessiveResult.status === 422, 'Over-maximum result marks were accepted');

    const result = await request({
      method: 'POST',
      path: '/api/module3/results',
      token: facultyToken,
      body: { assessmentId, enrollmentId: enrollment._id, marks: 17 }
    });
    assert(result.status === 201 && result.body.data.marks === 17 && result.body.data.createdBy === facultyUser._id?.toString(), 'Valid result or creator provenance was not persisted');
    const resultId = result.body.data._id;

    const duplicate = await request({
      method: 'POST',
      path: '/api/module3/results',
      token: facultyToken,
      body: { assessmentId, enrollmentId: enrollment._id, marks: 18 }
    });
    assert(duplicate.status === 409, 'Duplicate result was not rejected');

    const missingReason = await request({
      method: 'PATCH',
      path: `/api/module3/results/${resultId}`,
      token: facultyToken,
      body: { marks: 18 }
    });
    assert(missingReason.status === 400, 'Result correction without a reason was accepted');

    const corrected = await request({
      method: 'PATCH',
      path: `/api/module3/results/${resultId}`,
      token: facultyToken,
      body: { marks: 18, correctionReason: 'Corrected transcription error' }
    });
    assert(corrected.status === 403, 'Faculty was allowed to correct a published result');

    const studentAssessments = await request({ method: 'GET', path: '/api/module3/assessments', token: studentToken });
    assert(studentAssessments.status === 200 && studentAssessments.body.data.some(item => item._id === assessmentId), 'Student could not see the published applicable assessment');
    const studentResults = await request({ method: 'GET', path: '/api/module3/results', token: studentToken });
    assert(studentResults.status === 200 && studentResults.body.data.some(item => (item.assessmentId?._id || item.assessmentId) === assessmentId), 'Student could not see their own published result');

    const studentWrite = await request({ method: 'POST', path: '/api/module3/assessments', token: studentToken, body: { facultyAssignmentId: assignment._id, title: 'Unauthorized', type: 'QUIZ', assessmentDate: '2026-10-12', maxMarks: 10, passingMarks: 5 } });
    assert(studentWrite.status === 403, 'Student assessment write was not rejected');
    const studentResultWrite = await request({ method: 'POST', path: '/api/module3/results', token: studentToken, body: { assessmentId, enrollmentId: enrollment._id, marks: 1 } });
    assert(studentResultWrite.status === 403, 'Student result write was not rejected');

    const unauthorizedAssignment = await request({
      method: 'POST',
      path: '/api/module3/assessments',
      token: facultyToken,
      body: { facultyAssignmentId: new mongoose.Types.ObjectId(), title: 'Unauthorized assignment', type: 'QUIZ', assessmentDate: '2026-10-12', maxMarks: 10, passingMarks: 5 }
    });
    assert(unauthorizedAssignment.status === 403, 'Faculty could create an assessment outside an authorized assignment');
    console.log('Module 3 assessment tests passed: validation, persistence, publication, result bounds, duplicate prevention, student visibility/write denial and assignment authorization');
  } finally {
    if (assessmentId) {
      const resultIds = await AssessmentResult.find({ assessmentId }).distinct('_id');
      const revisionIds = await AcademicRecordRevision.find({ recordId: { $in: resultIds } }).distinct('_id');
      if (revisionIds.length) {
        await AcademicRecordAnchor.deleteMany({ revisionId: { $in: revisionIds } });
        await AcademicRecordRevision.deleteMany({ _id: { $in: revisionIds } });
      }
      await AssessmentResult.deleteMany({ assessmentId });
      await Assessment.deleteOne({ _id: assessmentId });
    }
    server.close();
    await mongoose.disconnect();
  }
};

run().catch(error => {
  console.error(error);
  if (server) server.close();
  process.exitCode = 1;
});
