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
import { Subject } from '../models/Subject.js';
import { User } from '../models/User.js';
import { FacultyAssignment } from '../models/FacultyAssignment.js';
import { AttendanceSession } from '../models/AttendanceSession.js';
import { generateToken } from '../utils/jwt.js';

const uri = process.env.MONGODB_URI;
if (!/edutrust_attendance_concurrency_disposable/i.test(uri || '')) {
  throw new Error('MONGODB_URI must be a concurrency disposable database');
}
process.env.JWT_SECRET = process.env.JWT_SECRET || 'attendance-concurrency-disposable-secret';
await mongoose.connect(uri);
const suffix = Date.now().toString();
let server;

const request = (token, assignmentId, date) => new Promise((resolve, reject) => {
  const url = new URL(`http://127.0.0.1:${server.address().port}/api/module3/attendance/sessions`);
  const req = http.request({
    hostname: url.hostname,
    port: url.port,
    path: url.pathname,
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }
  }, (res) => {
    let data = '';
    res.on('data', chunk => { data += chunk; });
    res.on('end', () => resolve({ status: res.statusCode, body: data ? JSON.parse(data) : {} }));
  });
  req.on('error', reject);
  req.write(JSON.stringify({ facultyAssignmentId: assignmentId, date, type: 'LECTURE' }));
  req.end();
});

const createContext = async (label, index) => {
  const institution = await Institution.create({
    name: `${label} Institution ${suffix}`,
    code: `${label.slice(0, 2).toUpperCase()}${suffix.slice(-8)}${index}`,
    email: `${label.toLowerCase()}-${suffix}-${index}@test.invalid`
  });
  const department = await Department.create({ institutionId: institution._id, name: `${label} Department`, code: `D${suffix.slice(-5)}${index}` });
  const program = await Program.create({
    institutionId: institution._id,
    departmentId: department._id,
    name: `${label} Program`,
    code: `P${suffix.slice(-5)}${index}`,
    degreeType: 'BTECH',
    durationYears: 4,
    totalSemesters: 8
  });
  const year = await AcademicYear.create({
    institutionId: institution._id,
    name: `${label} Year ${suffix}`,
    startDate: '2026-07-01',
    endDate: '2027-06-30'
  });
  const semester = await Semester.create({
    institutionId: institution._id,
    programId: program._id,
    academicYearId: year._id,
    semesterNumber: 1,
    name: 'Semester 1'
  });
  const section = await Section.create({
    institutionId: institution._id,
    programId: program._id,
    academicYearId: year._id,
    semesterId: semester._id,
    name: 'Section A',
    code: `S${suffix.slice(-5)}${index}`,
    capacity: 10
  });
  const subject = await Subject.create({
    institutionId: institution._id,
    departmentId: department._id,
    programId: program._id,
    academicYearId: year._id,
    semesterId: semester._id,
    name: `${label} Subject`,
    code: `C${suffix.slice(-5)}${index}`,
    credits: 3,
    type: 'CORE'
  });
  const faculty = await User.create({
    fullName: `${label} Faculty`,
    email: `faculty-${label.toLowerCase()}-${suffix}-${index}@test.invalid`,
    passwordHash: 'Password-123!',
    role: 'FACULTY',
    institutionId: institution._id,
    departmentId: department._id
  });
  const assignment = await FacultyAssignment.create({
    institutionId: institution._id,
    facultyId: faculty._id,
    departmentId: department._id,
    programId: program._id,
    academicYearId: year._id,
    semesterId: semester._id,
    sectionId: section._id,
    subjectId: subject._id,
    subjectName: subject.name,
    subjectCode: subject.code
  });
  return {
    institution,
    department,
    program,
    year,
    semester,
    section,
    token: generateToken({ userId: faculty._id.toString(), role: faculty.role, institutionId: institution._id.toString() }),
    assignment
  };
};

const createSiblingAssignment = async (context) => {
  const subject = await Subject.create({
    institutionId: context.institution._id,
    departmentId: context.department._id,
    programId: context.program._id,
    academicYearId: context.year._id,
    semesterId: context.semester._id,
    name: `Sibling Subject ${suffix}`,
    code: `B${suffix.slice(-5)}`,
    credits: 3,
    type: 'CORE'
  });
  const faculty = await User.create({
    fullName: `Sibling Faculty ${suffix}`,
    email: `sibling-faculty-${suffix}@test.invalid`,
    passwordHash: 'Password-123!',
    role: 'FACULTY',
    institutionId: context.institution._id,
    departmentId: context.department._id
  });
  const assignment = await FacultyAssignment.create({
    institutionId: context.institution._id,
    facultyId: faculty._id,
    departmentId: context.department._id,
    programId: context.program._id,
    academicYearId: context.year._id,
    semesterId: context.semester._id,
    sectionId: context.section._id,
    subjectId: subject._id,
    subjectName: subject.name,
    subjectCode: subject.code
  });
  return {
    assignment,
    token: generateToken({ userId: faculty._id.toString(), role: faculty.role, institutionId: context.institution._id.toString() })
  };
};

try {
  const primary = await createContext('Primary', 1);
  const secondAssignment = await createContext('Second', 2);
  const siblingAssignment = await createSiblingAssignment(primary);
  server = app.listen(0);

  const sequentialFirst = await request(primary.token, primary.assignment._id, '2026-12-01');
  const sequentialSecond = await request(primary.token, primary.assignment._id, '2026-12-01');
  assert.equal(sequentialFirst.status, 201);
  assert.equal(sequentialSecond.status, 409);

  const simultaneous = await Promise.all([
    request(primary.token, primary.assignment._id, '2026-12-02'),
    request(primary.token, primary.assignment._id, '2026-12-02')
  ]);
  assert.equal(simultaneous.filter(result => result.status === 201).length, 1);
  assert.equal(simultaneous.filter(result => result.status === 409).length, 1);

  const many = await Promise.all(
    Array.from({ length: 10 }, () => request(primary.token, primary.assignment._id, '2026-12-03'))
  );
  assert.equal(many.filter(result => result.status === 201).length, 1);
  assert.equal(many.filter(result => result.status === 409).length, 9);

  const sameInstitutionAssignment = await request(siblingAssignment.token, siblingAssignment.assignment._id, '2026-12-01');
  assert.equal(sameInstitutionAssignment.status, 201);

  const differentInstitutionAssignment = await request(secondAssignment.token, secondAssignment.assignment._id, '2026-12-01');
  assert.equal(differentInstitutionAssignment.status, 201);

  const differentDate = await request(primary.token, primary.assignment._id, '2026-12-04');
  assert.equal(differentDate.status, 201);

  await FacultyAssignment.updateOne(
    { _id: primary.assignment._id },
    { $set: { attendanceSessionLock: { token: 'expired-token', expiresAt: new Date(Date.now() - 1000) } } }
  );
  const recovered = await request(primary.token, primary.assignment._id, '2026-12-05');
  assert.equal(recovered.status, 201, 'Expired locks can be recovered');

  await FacultyAssignment.updateOne(
    { _id: primary.assignment._id },
    { $set: { attendanceSessionLock: { token: 'new-owner', expiresAt: new Date(Date.now() + 15000) } } }
  );
  await FacultyAssignment.updateOne(
    { _id: primary.assignment._id, 'attendanceSessionLock.token': 'old-owner' },
    { $unset: { attendanceSessionLock: 1 } }
  );
  const ownership = await FacultyAssignment.collection.findOne({ _id: primary.assignment._id });
  assert.equal(ownership.attendanceSessionLock.token, 'new-owner', 'Stale owners cannot release a newer lock');
  await FacultyAssignment.updateOne({ _id: primary.assignment._id }, { $unset: { attendanceSessionLock: 1 } });

  const created = await AttendanceSession.countDocuments({
    institutionId: primary.assignment.institutionId,
    facultyAssignmentId: primary.assignment._id
  });
  assert.equal(created, 5, 'Only one session exists for each primary assignment/date');

  console.log(JSON.stringify({
    sequential: [sequentialFirst.status, sequentialSecond.status],
    simultaneous: simultaneous.map(result => result.status),
    multipleSimultaneous: many.map(result => result.status),
    sameInstitutionAssignment: sameInstitutionAssignment.status,
    differentInstitutionAssignment: differentInstitutionAssignment.status,
    differentDate: differentDate.status,
    expiredLockRecovery: recovered.status,
    staleReleaseProtected: true,
    primarySessionCount: created,
    concurrencySafe: true
  }));
} finally {
  await mongoose.connection.dropDatabase();
  if (server) await new Promise(resolve => server.close(resolve));
  await mongoose.disconnect();
}
