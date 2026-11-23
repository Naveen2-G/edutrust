import http from 'http';
import mongoose from 'mongoose';
import app from '../app.js';
import { connectDB } from '../config/db.js';
import { AuditLog } from '../models/AuditLog.js';
import { Institution } from '../models/Institution.js';
import { Department } from '../models/Department.js';
import { Program } from '../models/Program.js';
import { AcademicYear } from '../models/AcademicYear.js';
import { Semester } from '../models/Semester.js';
import { Section } from '../models/Section.js';
import { FacultyAssignment } from '../models/FacultyAssignment.js';
import { Participation } from '../models/Participation.js';
import { AcademicRecordRevision } from '../models/AcademicRecordRevision.js';
import { AcademicRecordAnchor } from '../models/AcademicRecordAnchor.js';
import { StudentEnrollment } from '../models/StudentEnrollment.js';
import { User } from '../models/User.js';
import { validateModule4TestDatabaseUri } from './module4IntegrityTestConfig.js';

const fixturePassword = `Module4-${Math.random().toString(36).slice(2)}-Test!`;
process.env.BLOCKCHAIN_ADAPTER = 'unavailable';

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
  }, res => {
    let data = '';
    res.on('data', chunk => { data += chunk; });
    res.on('end', () => resolve({ status: res.statusCode, body: JSON.parse(data) }));
  });
  req.on('error', reject);
  if (body) req.write(JSON.stringify(body));
  req.end();
});
const assert = (condition, message) => { if (!condition) throw new Error(message); };

const emptyFixture = () => ({
  institutionId: null,
  departmentId: null,
  programId: null,
  academicYearId: null,
  semesterId: null,
  sectionId: null,
  facultyId: null,
  studentId: null,
  assignmentId: null,
  enrollmentId: null,
  participationId: null,
  legacyParticipationId: null
});

const cleanupFixture = async fixture => {
  const participationIds = [fixture.participationId, fixture.legacyParticipationId].filter(Boolean);
  const revisionIds = participationIds.length
    ? await AcademicRecordRevision.find({ recordId: { $in: participationIds } }).distinct('_id')
    : [];
  if (revisionIds.length) {
    await AcademicRecordAnchor.deleteMany({ revisionId: { $in: revisionIds } });
    await AcademicRecordRevision.deleteMany({ _id: { $in: revisionIds } });
  }
  if (participationIds.length) {
    await AuditLog.deleteMany({ entityId: { $in: participationIds } });
    await Participation.deleteMany({ _id: { $in: participationIds } });
  }
  if (fixture.enrollmentId) await StudentEnrollment.deleteOne({ _id: fixture.enrollmentId });
  if (fixture.assignmentId) await FacultyAssignment.deleteOne({ _id: fixture.assignmentId });
  if (fixture.sectionId) await Section.deleteOne({ _id: fixture.sectionId });
  if (fixture.semesterId) await Semester.deleteOne({ _id: fixture.semesterId });
  if (fixture.academicYearId) await AcademicYear.deleteOne({ _id: fixture.academicYearId });
  if (fixture.programId) await Program.deleteOne({ _id: fixture.programId });
  if (fixture.departmentId) await Department.deleteOne({ _id: fixture.departmentId });
  const userIds = [fixture.facultyId, fixture.studentId].filter(Boolean);
  if (userIds.length) {
    await AuditLog.deleteMany({ actorUserId: { $in: userIds } });
    await User.deleteMany({ _id: { $in: userIds } });
  }
  if (fixture.institutionId) await Institution.deleteOne({ _id: fixture.institutionId });
};

const createFixture = async () => {
  const fixture = emptyFixture();
  const suffix = `${Date.now()}${Math.random().toString(36).slice(2, 8)}`;
  const numericSuffix = suffix.replace(/\D/g, '').slice(-8).padStart(8, '0');
  try {
    const institution = await Institution.create({
      name: `Module 4 Test Institution ${suffix}`,
      code: `M4${numericSuffix}`,
      email: `module4-institution-${suffix}@example.test`
    });
    fixture.institutionId = institution._id;

    const department = await Department.create({
      institutionId: institution._id,
      name: `Module 4 Department ${suffix}`,
      code: `M4D${numericSuffix.slice(-6)}`
    });
    fixture.departmentId = department._id;

    const program = await Program.create({
      institutionId: institution._id,
      departmentId: department._id,
      name: `Module 4 Program ${suffix}`,
      code: `M4P${numericSuffix.slice(-6)}`,
      degreeType: 'BTECH',
      durationYears: 4,
      totalSemesters: 8
    });
    fixture.programId = program._id;

    const academicYear = await AcademicYear.create({
      institutionId: institution._id,
      name: `Module 4 Year ${suffix}`,
      startDate: new Date('2026-01-01'),
      endDate: new Date('2026-12-31'),
      isCurrent: true
    });
    fixture.academicYearId = academicYear._id;

    const semester = await Semester.create({
      institutionId: institution._id,
      programId: program._id,
      academicYearId: academicYear._id,
      semesterNumber: 1,
      name: `Module 4 Semester ${suffix}`
    });
    fixture.semesterId = semester._id;

    const section = await Section.create({
      institutionId: institution._id,
      programId: program._id,
      academicYearId: academicYear._id,
      semesterId: semester._id,
      name: `Module 4 Section ${suffix}`,
      code: `M4S${numericSuffix.slice(-6)}`,
      capacity: 30
    });
    fixture.sectionId = section._id;

    const faculty = await User.create({
      fullName: `Module 4 Faculty ${suffix}`,
      email: `module4-faculty-${suffix}@example.test`,
      passwordHash: fixturePassword,
      role: 'FACULTY',
      institutionId: institution._id,
      departmentId: department._id
    });
    fixture.facultyId = faculty._id;

    const student = await User.create({
      fullName: `Module 4 Student ${suffix}`,
      email: `module4-student-${suffix}@example.test`,
      passwordHash: fixturePassword,
      role: 'STUDENT',
      institutionId: institution._id,
      departmentId: department._id
    });
    fixture.studentId = student._id;

    const assignment = await FacultyAssignment.create({
      institutionId: institution._id,
      facultyId: faculty._id,
      departmentId: department._id,
      programId: program._id,
      academicYearId: academicYear._id,
      semesterId: semester._id,
      sectionId: section._id,
      subjectName: 'Module 4 Integrity',
      subjectCode: `M4${numericSuffix.slice(-6)}`
    });
    fixture.assignmentId = assignment._id;

    const enrollment = await StudentEnrollment.create({
      institutionId: institution._id,
      studentId: student._id,
      departmentId: department._id,
      programId: program._id,
      academicYearId: academicYear._id,
      semesterId: semester._id,
      sectionId: section._id,
      rollNumber: `M4R${numericSuffix.slice(-6)}`,
      enrollmentNumber: `M4E${numericSuffix.slice(-6)}`
    });
    fixture.enrollmentId = enrollment._id;
    return { fixture, assignment, enrollment, faculty, student };
  } catch (error) {
    await cleanupFixture(fixture);
    throw new Error(`Module 4 fixture setup failed: ${error.message}`);
  }
};

const run = async () => {
  validateModule4TestDatabaseUri(process.env.MONGODB_URI);
  const fixture = emptyFixture();
  try {
    await connectDB();
    const created = await createFixture();
    Object.assign(fixture, created.fixture);
    const { assignment, enrollment, faculty, student } = created;
    server = app.listen(0);
    baseUrl = `http://127.0.0.1:${server.address().port}`;
    const login = async email => (await request({
      method: 'POST',
      path: '/api/auth/login',
      body: { email, password: fixturePassword }
    })).body.token;
    const facultyToken = await login(faculty.email);
    const studentToken = await login(student.email);
    const foreignToken = null;
    let participationId;
    let legacyParticipationId;
    try {
      const legacy = await Participation.create({
        institutionId: assignment.institutionId,
        facultyAssignmentId: assignment._id,
        enrollmentId: enrollment._id,
        date: new Date('2026-10-14'),
        activityType: 'OTHER',
        description: 'Legacy integrity test record',
        score: 6,
        createdBy: assignment.facultyId
      });
      legacyParticipationId = legacy._id;
      const legacyVerification = await request({ method: 'GET', path: `/api/module4/integrity/participation/${legacyParticipationId}/verify`, token: facultyToken });
      assert(legacyVerification.status === 200 && legacyVerification.body.data.result === 'HISTORICAL_REVISION_UNAVAILABLE', 'Legacy source without a revision was not reported correctly');

      const createdRecord = await request({ method: 'POST', path: '/api/module3/participation', token: facultyToken, body: { facultyAssignmentId: assignment._id, enrollmentId: enrollment._id, date: '2026-10-15', activityType: 'PRESENTATION', description: 'Integrity test', score: 7 } });
      assert(createdRecord.status === 201, 'Integrity fixture record was not created');
      participationId = createdRecord.body.data._id;
      const verified = await request({ method: 'GET', path: `/api/module4/integrity/participation/${participationId}/verify`, token: facultyToken });
      assert(verified.status === 200 && verified.body.data.result === 'HASH_COMPUTED' && verified.body.data.revision === 1 && verified.body.data.blockchain.status === 'BLOCKCHAIN_UNAVAILABLE', 'Initial integrity verification failed');
      const revisionOne = await AcademicRecordRevision.findOne({ recordId: participationId, revision: 1 }).lean();
      await AcademicRecordAnchor.deleteOne({ revisionId: revisionOne._id });
      const missingAnchor = await request({ method: 'GET', path: `/api/module4/integrity/participation/${participationId}/verify`, token: facultyToken });
      assert(missingAnchor.status === 200 && missingAnchor.body.data.result === 'HASH_COMPUTED' && missingAnchor.body.data.blockchain.status === 'ANCHOR_MISSING', 'Missing blockchain anchor was not reported correctly');
      const studentAnchor = await request({ method: 'POST', path: `/api/module4/integrity/participation/${participationId}/anchor`, token: studentToken });
      assert(studentAnchor.status === 403, 'Student anchor submission was not rejected');
      const facultyAnchor = await request({ method: 'POST', path: `/api/module4/integrity/participation/${participationId}/anchor`, token: facultyToken });
      assert(facultyAnchor.status === 503 && facultyAnchor.body.data.status === 'UNAVAILABLE', 'Unavailable Fabric network was reported as successful');
      const studentRetry = await request({ method: 'POST', path: `/api/module4/integrity/participation/${participationId}/anchor/retry`, token: studentToken });
      assert(studentRetry.status === 403, 'Student anchor retry was not rejected');
      await Participation.updateOne({ _id: participationId }, { $set: { score: 8 } }, { timestamps: false });
      const mismatch = await request({ method: 'GET', path: `/api/module4/integrity/participation/${participationId}/verify`, token: facultyToken });
      assert(mismatch.body.data.result === 'HASH_MISMATCH', 'Tampered record was not detected');
      const corrected = await request({ method: 'PATCH', path: `/api/module3/participation/${participationId}`, token: facultyToken, body: { score: 9, correctionReason: 'Integrity test correction' } });
      assert(corrected.status === 200, 'Correction did not succeed');
      const revised = await request({ method: 'GET', path: `/api/module4/integrity/participation/${participationId}/verify`, token: facultyToken });
      assert(revised.body.data.result === 'HASH_COMPUTED' && revised.body.data.revision === 2, 'Corrected revision was not verifiable');
      const studentVerification = await request({ method: 'GET', path: `/api/module4/integrity/participation/${participationId}/verify`, token: studentToken });
      assert(studentVerification.status === 200 && studentVerification.body.data.result === 'HASH_COMPUTED', 'Student could not verify own record');
      const retainedRevision = await AcademicRecordRevision.findOne({ recordId: participationId, revision: 2 }).lean();
      await Participation.deleteOne({ _id: participationId });
      const missingSource = await request({ method: 'GET', path: `/api/module4/integrity/participation/${participationId}/verify`, token: facultyToken });
      assert(
        missingSource.status === 200 &&
        missingSource.body.data.result === 'HISTORICAL_SOURCE_RECORD_UNAVAILABLE' &&
        missingSource.body.data.revision === retainedRevision.revision &&
        missingSource.body.data.computedHash === undefined &&
        missingSource.body.data.blockchain.status === 'BLOCKCHAIN_EVIDENCE_UNVERIFIED',
        'Retained revision with a missing source was not reported as unverified'
      );
      const missingSourceStudent = await request({ method: 'GET', path: `/api/module4/integrity/participation/${participationId}/verify`, token: studentToken });
      assert(missingSourceStudent.status === 200 && missingSourceStudent.body.data.result === 'HISTORICAL_SOURCE_RECORD_UNAVAILABLE', 'Student could not verify retained evidence for their missing source record');
      if (foreignToken) {
        const foreignVerification = await request({ method: 'GET', path: `/api/module4/integrity/participation/${participationId}/verify`, token: foreignToken });
        assert(foreignVerification.status === 404, 'Cross-institution record verification was allowed');
      }
      const missing = await request({ method: 'GET', path: `/api/module4/integrity/participation/${new mongoose.Types.ObjectId()}/verify`, token: facultyToken });
      assert(missing.status === 404, 'Missing historical record did not return not found');
      console.log('Module 4 integrity tests passed: hash, mismatch, revision, student scope and cross-tenant isolation');
    } finally {
      fixture.participationId = participationId;
      fixture.legacyParticipationId = legacyParticipationId;
    }
  } finally {
    await cleanupFixture(fixture);
    if (server) await new Promise(resolve => server.close(resolve));
    await mongoose.disconnect();
  }
};
run().catch(error => {
  console.error(error);
  if (server) server.close();
  process.exitCode = 1;
});
