import assert from 'node:assert/strict';
import http from 'node:http';
import mongoose from 'mongoose';
import app from '../app.js';
import { Institution } from '../models/Institution.js';
import { Department } from '../models/Department.js';
import { Program } from '../models/Program.js';
import { AcademicYear } from '../models/AcademicYear.js';
import { Semester } from '../models/Semester.js';
import { Section } from '../models/Section.js';
import { User } from '../models/User.js';
import { FacultyAssignment } from '../models/FacultyAssignment.js';
import { generateToken } from '../utils/jwt.js';

const uri = process.env.MONGODB_URI;
assert.match(uri || '', /edutrust_subject_management_disposable/i, 'MONGODB_URI must be a subject disposable database');
process.env.JWT_SECRET = process.env.JWT_SECRET || 'subject-management-disposable-secret';
await mongoose.connect(uri);
const suffix = Date.now().toString();
let server;

const request = (method, path, token, body) => new Promise((resolve, reject) => {
  const url = new URL(`http://127.0.0.1:${server.address().port}${path}`);
  const req = http.request({
    hostname: url.hostname,
    port: url.port,
    path: url.pathname + url.search,
    method,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }
  }, (res) => {
    let data = '';
    res.on('data', chunk => { data += chunk; });
    res.on('end', () => resolve({ status: res.statusCode, body: data ? JSON.parse(data) : {} }));
  });
  req.on('error', reject);
  if (body) req.write(JSON.stringify(body));
  req.end();
});

try {
  const institution = await Institution.create({ name: `Subject Institution ${suffix}`, code: `SM${suffix.slice(-8)}`, email: `subject-${suffix}@test.invalid` });
  const foreign = await Institution.create({ name: `Foreign Subject Institution ${suffix}`, code: `FS${suffix.slice(-8)}`, email: `foreign-subject-${suffix}@test.invalid` });
  const department = await Department.create({ institutionId: institution._id, name: 'Computer Science', code: `CS${suffix.slice(-6)}` });
  const foreignDepartment = await Department.create({ institutionId: foreign._id, name: 'Foreign Studies', code: `FS${suffix.slice(-6)}` });
  const program = await Program.create({ institutionId: institution._id, departmentId: department._id, name: 'B.Tech', code: `BT${suffix.slice(-6)}`, degreeType: 'BTECH', durationYears: 4, totalSemesters: 8 });
  const year = await AcademicYear.create({ institutionId: institution._id, name: `2026-${suffix.slice(-4)}`, startDate: '2026-07-01', endDate: '2027-06-30' });
  const semester = await Semester.create({ institutionId: institution._id, programId: program._id, academicYearId: year._id, semesterNumber: 1, name: 'Semester 1' });
  const section = await Section.create({ institutionId: institution._id, programId: program._id, academicYearId: year._id, semesterId: semester._id, name: 'Section A', code: `SA${suffix.slice(-6)}`, capacity: 20 });
  const faculty = await User.create({ fullName: 'Subject Faculty', email: `faculty-${suffix}@test.invalid`, passwordHash: 'Password-123!', role: 'FACULTY', institutionId: institution._id, departmentId: department._id });
  const admin = await User.create({ fullName: 'Subject Admin', email: `admin-${suffix}@test.invalid`, passwordHash: 'Password-123!', role: 'INSTITUTION_ADMIN', institutionId: institution._id });
  const foreignAdmin = await User.create({ fullName: 'Foreign Admin', email: `foreign-admin-${suffix}@test.invalid`, passwordHash: 'Password-123!', role: 'INSTITUTION_ADMIN', institutionId: foreign._id });
  const adminToken = generateToken({ userId: admin._id.toString(), role: admin.role, institutionId: institution._id.toString() });
  const foreignToken = generateToken({ userId: foreignAdmin._id.toString(), role: foreignAdmin.role, institutionId: foreign._id.toString() });
  server = app.listen(0);
  const payload = { name: 'Database Systems', code: `DB${suffix.slice(-6)}`, departmentId: department._id, programId: program._id, academicYearId: year._id, semesterId: semester._id, type: 'CORE', credits: 3, status: 'ACTIVE' };
  const created = await request('POST', '/api/allocation/subjects', adminToken, payload);
  assert.equal(created.status, 201);
  const subjectId = created.body.data._id;
  assert.equal((await request('GET', `/api/allocation/subjects?search=${payload.code}`, adminToken)).body.data.length, 1);
  assert.equal((await request('POST', '/api/allocation/subjects', adminToken, payload)).status, 409);
  const updated = await request('PATCH', `/api/allocation/subjects/${subjectId}`, adminToken, { name: 'Advanced Database Systems', ...payload });
  assert.equal(updated.status, 200);
  assert.equal((await request('PATCH', `/api/allocation/subjects/${subjectId}`, adminToken, { status: 'INACTIVE' })).status, 200);
  const assignmentPayload = { facultyId: faculty._id, departmentId: department._id, programId: program._id, academicYearId: year._id, semesterId: semester._id, sectionId: section._id, subjectId, subjectName: payload.name, subjectCode: payload.code };
  assert.equal((await request('POST', '/api/faculty-assignments', adminToken, assignmentPayload)).status, 400);
  const spoofed = await request('GET', `/api/allocation/subjects?institutionId=${foreign._id}`, adminToken);
  assert.equal(spoofed.body.data.length, 1);
  assert.equal(String(spoofed.body.data[0].institutionId), String(institution._id));
  const foreignSubject = await request('POST', '/api/allocation/subjects', foreignToken, { ...payload, departmentId: foreignDepartment._id, programId: program._id, code: `F${suffix.slice(-7)}` });
  assert.equal(foreignSubject.status, 400);
  await request('PATCH', `/api/allocation/subjects/${subjectId}`, adminToken, { status: 'ACTIVE' });
  const assignment = await request('POST', '/api/faculty-assignments', adminToken, { ...assignmentPayload, subjectName: 'Advanced Database Systems', subjectCode: payload.code });
  assert.equal(assignment.status, 201);
  assert.equal(String(assignment.body.data.subjectId), String(subjectId));
  assert.equal(await FacultyAssignment.countDocuments({ subjectId }), 1);
  console.log('Subject management integration tests passed: create, list/search, edit, status, duplicate, isolation and faculty assignment integration');
} finally {
  await mongoose.connection.dropDatabase();
  if (server) await new Promise(resolve => server.close(resolve));
  await mongoose.disconnect();
}
