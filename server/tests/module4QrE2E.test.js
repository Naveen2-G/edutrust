import assert from 'node:assert/strict';
import http from 'node:http';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import { PNG } from 'pngjs';
import jsQR from 'jsqr';
import { Institution } from '../models/Institution.js';
import { Department } from '../models/Department.js';
import { Program } from '../models/Program.js';
import { AcademicYear } from '../models/AcademicYear.js';
import { Semester } from '../models/Semester.js';
import { Section } from '../models/Section.js';
import { User } from '../models/User.js';
import { FacultyAssignment } from '../models/FacultyAssignment.js';
import { StudentEnrollment } from '../models/StudentEnrollment.js';
import { Participation } from '../models/Participation.js';
import { AcademicRecordRevision } from '../models/AcademicRecordRevision.js';
import { AcademicRecordAnchor } from '../models/AcademicRecordAnchor.js';
import { captureAcademicRecordRevision } from '../services/academicRecordIntegrity.js';
import { createOrGetAnchor } from '../services/academicRecordAnchoring.js';
import { validateModule4TestDatabaseUri } from './module4IntegrityTestConfig.js';

const disposableUri = 'mongodb://127.0.0.1:27017/edutrust_module4_disposable_20261018';
assert.equal(process.env.MONGODB_URI, disposableUri, 'MONGODB_URI must be the designated disposable database');
validateModule4TestDatabaseUri(process.env.MONGODB_URI);
const parsed = new URL(process.env.MONGODB_URI);
assert.equal(parsed.pathname, '/edutrust_module4_disposable_20261018');

process.env.BLOCKCHAIN_ADAPTER = 'fabric';
process.env.PUBLIC_VERIFICATION_ORIGIN = 'http://127.0.0.1:0';
dotenv.config({ path: '../.env.fabric.local' });
process.env.MONGODB_URI = disposableUri;
process.env.BLOCKCHAIN_ADAPTER = 'fabric';
const { default: app } = await import('../app.js');

const fixture = { institutionIds: [], userIds: [], documentIds: [], revisionIds: [], anchorIds: [] };
let server;
let baseUrl;
const password = `Disposable-${Date.now()}-E2E!`;

const request = ({ method, path, token, body }) => new Promise((resolve, reject) => {
  const url = new URL(baseUrl + path);
  const req = http.request({ hostname: url.hostname, port: url.port, path: url.pathname + url.search, method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) } }, res => {
    let data = '';
    res.on('data', chunk => { data += chunk; });
    res.on('end', () => { try { resolve({ status: res.statusCode, body: JSON.parse(data) }); } catch { resolve({ status: res.statusCode, body: data }); } });
  });
  req.on('error', reject);
  if (body) req.write(JSON.stringify(body));
  req.end();
});

const cleanup = async () => {
  if (fixture.anchorIds.length) await AcademicRecordAnchor.deleteMany({ _id: { $in: fixture.anchorIds } });
  if (fixture.revisionIds.length) await AcademicRecordRevision.deleteMany({ _id: { $in: fixture.revisionIds } });
  if (fixture.documentIds.length) await Promise.all([
    Participation.deleteMany({ _id: { $in: fixture.documentIds } }),
    StudentEnrollment.deleteMany({ _id: { $in: fixture.documentIds } }),
    FacultyAssignment.deleteMany({ _id: { $in: fixture.documentIds } }),
    Section.deleteMany({ _id: { $in: fixture.documentIds } }),
    Semester.deleteMany({ _id: { $in: fixture.documentIds } }),
    AcademicYear.deleteMany({ _id: { $in: fixture.documentIds } }),
    Program.deleteMany({ _id: { $in: fixture.documentIds } }),
    Department.deleteMany({ _id: { $in: fixture.documentIds } })
  ]);
  if (fixture.userIds.length) await User.deleteMany({ _id: { $in: fixture.userIds } });
  if (fixture.institutionIds.length) await Institution.deleteMany({ _id: { $in: fixture.institutionIds } });
};

const remember = (doc, collection) => { if (doc?._id) fixture.documentIds.push(doc._id); if (collection === 'user') fixture.userIds.push(doc._id); if (collection === 'institution') fixture.institutionIds.push(doc._id); return doc; };

try {
  await mongoose.connect(disposableUri);
  server = app.listen(0);
  baseUrl = `http://127.0.0.1:${server.address().port}`;
  process.env.PUBLIC_VERIFICATION_ORIGIN = baseUrl;

  const institution = remember(await Institution.create({ name: 'Synthetic QR Institution', code: `QRE2E${Date.now()}`, email: 'synthetic-qr@example.test' }), 'institution');
  const foreignInstitution = remember(await Institution.create({ name: 'Synthetic Foreign Institution', code: `QRF${Date.now()}`, email: 'synthetic-foreign@example.test' }), 'institution');
  const department = remember(await Department.create({ institutionId: institution._id, name: 'Synthetic Engineering', code: `SE${Date.now()}` }));
  const program = remember(await Program.create({ institutionId: institution._id, departmentId: department._id, name: 'Synthetic Program', code: `SP${Date.now()}`, degreeType: 'BTECH', durationYears: 4, totalSemesters: 8 }));
  const year = remember(await AcademicYear.create({ institutionId: institution._id, name: 'Synthetic Year', startDate: new Date('2026-01-01'), endDate: new Date('2026-12-31'), isCurrent: true }));
  const semester = remember(await Semester.create({ institutionId: institution._id, programId: program._id, academicYearId: year._id, semesterNumber: 1, name: 'Synthetic Semester' }));
  const section = remember(await Section.create({ institutionId: institution._id, programId: program._id, academicYearId: year._id, semesterId: semester._id, name: 'Synthetic Section', code: `SS${Date.now()}`, capacity: 10 }));
  const faculty = remember(await User.create({ fullName: 'Synthetic Faculty', email: `synthetic-faculty-${Date.now()}@example.test`, passwordHash: password, role: 'FACULTY', institutionId: institution._id, departmentId: department._id }), 'user');
  const student = remember(await User.create({ fullName: 'Synthetic Student', email: `synthetic-student-${Date.now()}@example.test`, passwordHash: password, role: 'STUDENT', institutionId: institution._id, departmentId: department._id }), 'user');
  const foreignFaculty = remember(await User.create({ fullName: 'Foreign Synthetic Faculty', email: `foreign-faculty-${Date.now()}@example.test`, passwordHash: password, role: 'FACULTY', institutionId: foreignInstitution._id }), 'user');
  const assignment = remember(await FacultyAssignment.create({ institutionId: institution._id, facultyId: faculty._id, departmentId: department._id, programId: program._id, academicYearId: year._id, semesterId: semester._id, sectionId: section._id, subjectName: 'Synthetic Integrity', subjectCode: `SI${Date.now()}` }));
  const enrollment = remember(await StudentEnrollment.create({ institutionId: institution._id, studentId: student._id, departmentId: department._id, programId: program._id, academicYearId: year._id, semesterId: semester._id, sectionId: section._id, rollNumber: `SR${Date.now()}`, enrollmentNumber: `SE${Date.now()}` }));
  const created = await request({ method: 'POST', path: '/api/module3/participation', token: (await request({ method: 'POST', path: '/api/auth/login', body: { email: faculty.email, password } })).body.token, body: { facultyAssignmentId: assignment._id, enrollmentId: enrollment._id, date: '2026-10-18', activityType: 'PRESENTATION', description: 'Synthetic QR verification record', score: 88 } });
  assert.equal(created.status, 201);
  const recordId = created.body.data._id;
  fixture.documentIds.push(new mongoose.Types.ObjectId(recordId));
  const revision = await AcademicRecordRevision.findOne({ recordId, revision: 1 });
  assert(revision, 'Revision was not created by the real application flow');
  fixture.revisionIds.push(revision._id);
  const anchor = await createOrGetAnchor({ revisionId: revision._id, institutionId: institution._id, institutionReference: String(institution._id), actorUserId: faculty._id });
  assert.equal(anchor.status, 'CONFIRMED', 'Live Fabric anchor was not confirmed');
  fixture.anchorIds.push(anchor._id);

  const login = await request({ method: 'POST', path: '/api/auth/login', body: { email: faculty.email, password } });
  assert.equal(login.status, 200);
  const token = login.body.token;
  const issued = await request({ method: 'GET', path: `/api/module4/integrity/participation/${recordId}/qr`, token });
  assert.equal(issued.status, 200);
  const { verificationUrl, qrDataUrl, revision: issuedRevision } = issued.body.data;
  assert.equal(issuedRevision, 1);
  assert.match(qrDataUrl, /^data:image\/png;base64,/);
  const png = PNG.sync.read(Buffer.from(qrDataUrl.split(',')[1], 'base64'));
  const decoded = jsQR(Uint8ClampedArray.from(png.data), png.width, png.height);
  assert(decoded && decoded.data === verificationUrl, 'QR image does not encode the returned verification URL');
  assert(new URL(verificationUrl).pathname.startsWith('/verify/academic-record/'), 'QR must encode the frontend verification route');
  const qrToken = new URL(verificationUrl).pathname.split('/').pop();
  assert.match(qrToken, /^[A-Za-z0-9_-]{43}$/);
  const verified = await request({ method: 'GET', path: `/api/module4/integrity/qr/${qrToken}` });
  assert.equal(verified.status, 200);
  assert.equal(verified.body.data.status, 'VALID');
  assert.equal(verified.body.data.revision, 1);
  assert.equal(verified.body.data.blockchain.status, 'CONFIRMED');
  assert(!JSON.stringify(verified.body).includes('Synthetic Student'));

  await Participation.updateOne({ _id: recordId }, { $set: { score: 89 } }, { timestamps: false });
  const tampered = await request({ method: 'GET', path: `/api/module4/integrity/qr/${qrToken}` });
  assert.equal(tampered.body.data.status, 'INVALID');
  const unknown = await request({ method: 'GET', path: '/api/module4/integrity/qr/' + 'A'.repeat(43) });
  assert.equal(unknown.status, 404);
  const foreignLogin = await request({ method: 'POST', path: '/api/auth/login', body: { email: foreignFaculty.email, password } });
  const foreignIssue = await request({ method: 'GET', path: `/api/module4/integrity/participation/${recordId}/qr`, token: foreignLogin.body.token });
  assert.equal(foreignIssue.status, 404);
  console.log('PASS: disposable live Module 4 QR/Fabric E2E completed');
} finally {
  await cleanup();
  if (server) await new Promise(resolve => server.close(resolve));
  await mongoose.disconnect();
}
