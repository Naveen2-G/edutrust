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
import { StudentEnrollment } from '../models/StudentEnrollment.js';
import { Room } from '../models/Room.js';
import { TimetableEntry } from '../models/TimetableEntry.js';
import { AttendanceSession } from '../models/AttendanceSession.js';
import { AttendanceRecord } from '../models/AttendanceRecord.js';
import { generateToken } from '../utils/jwt.js';

const uri = process.env.MONGODB_URI;
assert.match(uri || '', /edutrust_timetable_attendance_disposable/i, 'MONGODB_URI must be a timetable-attendance disposable database');
await mongoose.connect(uri);
const suffix = Date.now().toString();
let server;

const request = ({ method, path, token, body }) => new Promise((resolve, reject) => {
  const url = new URL(`http://127.0.0.1:${server.address().port}${path}`);
  const req = http.request({
    hostname: url.hostname,
    port: url.port,
    path: url.pathname + url.search,
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }
  }, (res) => {
    let data = '';
    res.on('data', (chunk) => { data += chunk; });
    res.on('end', () => resolve({ status: res.statusCode, body: data ? JSON.parse(data) : {} }));
  });
  req.on('error', reject);
  if (body) req.write(JSON.stringify(body));
  req.end();
});

const run = async () => {
  const institution = await Institution.create({ name: `Attendance Institution ${suffix}`, code: `TA${suffix.slice(-8)}`, email: `attendance-${suffix}@test.invalid` });
  const foreignInstitution = await Institution.create({ name: `Foreign Attendance ${suffix}`, code: `FA${suffix.slice(-8)}`, email: `foreign-attendance-${suffix}@test.invalid` });
  const department = await Department.create({ institutionId: institution._id, name: 'Attendance Department', code: `AD${suffix.slice(-6)}` });
  const program = await Program.create({ institutionId: institution._id, departmentId: department._id, name: 'Attendance Program', code: `AP${suffix.slice(-6)}`, degreeType: 'BTECH', durationYears: 4, totalSemesters: 8 });
  const year = await AcademicYear.create({ institutionId: institution._id, name: `Attendance Year ${suffix}`, startDate: '2026-07-01', endDate: '2027-06-30' });
  const semester = await Semester.create({ institutionId: institution._id, programId: program._id, academicYearId: year._id, semesterNumber: 1, name: 'Attendance Semester' });
  const section = await Section.create({ institutionId: institution._id, programId: program._id, academicYearId: year._id, semesterId: semester._id, name: 'Attendance Section', code: `AS${suffix.slice(-6)}`, capacity: 2 });
  const subject = await Subject.create({ institutionId: institution._id, departmentId: department._id, programId: program._id, academicYearId: year._id, semesterId: semester._id, name: 'Attendance Subject', code: `AT${suffix.slice(-6)}`, credits: 3, type: 'CORE' });
  const faculty = await User.create({ fullName: 'Attendance Faculty', email: `faculty-${suffix}@test.invalid`, passwordHash: 'Password-123!', role: 'FACULTY', institutionId: institution._id, departmentId: department._id });
  const otherFaculty = await User.create({ fullName: 'Other Faculty', email: `other-faculty-${suffix}@test.invalid`, passwordHash: 'Password-123!', role: 'FACULTY', institutionId: institution._id, departmentId: department._id });
  const student = await User.create({ fullName: 'Attendance Student', email: `student-${suffix}@test.invalid`, passwordHash: 'Password-123!', role: 'STUDENT', institutionId: institution._id, departmentId: department._id });
  const foreignFaculty = await User.create({ fullName: 'Foreign Faculty', email: `foreign-faculty-${suffix}@test.invalid`, passwordHash: 'Password-123!', role: 'FACULTY', institutionId: foreignInstitution._id });
  const assignment = await FacultyAssignment.create({ institutionId: institution._id, facultyId: faculty._id, departmentId: department._id, programId: program._id, academicYearId: year._id, semesterId: semester._id, sectionId: section._id, subjectId: subject._id, subjectName: subject.name, subjectCode: subject.code });
  const foreignAssignment = await FacultyAssignment.create({ institutionId: foreignInstitution._id, facultyId: foreignFaculty._id, departmentId: department._id, programId: program._id, academicYearId: year._id, semesterId: semester._id, sectionId: section._id, subjectId: subject._id, subjectName: subject.name, subjectCode: subject.code });
  const enrollment = await StudentEnrollment.create({ institutionId: institution._id, studentId: student._id, departmentId: department._id, programId: program._id, academicYearId: year._id, semesterId: semester._id, sectionId: section._id, rollNumber: `AR${suffix}`, enrollmentNumber: `AE${suffix}` });
  const room = await Room.create({ institutionId: institution._id, name: `Attendance Room ${suffix}`, capacity: 2 });
  const admin = await User.create({ fullName: 'Attendance Admin', email: `admin-${suffix}@test.invalid`, passwordHash: 'Password-123!', role: 'INSTITUTION_ADMIN', institutionId: institution._id });
  await TimetableEntry.create({ institutionId: institution._id, facultyAssignmentId: assignment._id, facultyId: faculty._id, subjectId: subject._id, sectionId: section._id, roomId: room._id, academicYearId: year._id, semesterId: semester._id, dayOfWeek: 1, startTime: '09:00', endTime: '10:00', sessionType: 'LECTURE', status: 'PUBLISHED', createdBy: admin._id, updatedBy: admin._id });
  const draft = await TimetableEntry.create({ institutionId: institution._id, facultyAssignmentId: assignment._id, facultyId: faculty._id, subjectId: subject._id, sectionId: section._id, roomId: room._id, academicYearId: year._id, semesterId: semester._id, dayOfWeek: 2, startTime: '09:00', endTime: '10:00', sessionType: 'LECTURE', status: 'DRAFT', createdBy: admin._id, updatedBy: admin._id });
  const tokens = {
    faculty: generateToken({ userId: faculty._id.toString(), role: faculty.role, institutionId: institution._id.toString() }),
    otherFaculty: generateToken({ userId: otherFaculty._id.toString(), role: otherFaculty.role, institutionId: institution._id.toString() }),
    admin: generateToken({ userId: admin._id.toString(), role: admin.role, institutionId: institution._id.toString() })
  };
  server = app.listen(0);
  try {
    const timetable = await request({ method: 'GET', path: '/api/timetable/faculty/me', token: tokens.faculty });
    assert.equal(timetable.status, 200);
    assert.equal(timetable.body.data.length, 1, 'Only published faculty timetable entries are visible');
    assert.equal(timetable.body.data[0].facultyAssignmentId.toString(), assignment._id.toString());
    const created = await request({ method: 'POST', path: '/api/module3/attendance/sessions', token: tokens.faculty, body: { facultyAssignmentId: assignment._id, date: '2026-11-01', type: 'LECTURE', topic: 'Scheduled class' } });
    assert.equal(created.status, 201);
    const sessionId = created.body.data._id;
    const duplicate = await request({ method: 'POST', path: '/api/module3/attendance/sessions', token: tokens.faculty, body: { facultyAssignmentId: assignment._id, date: '2026-11-01', type: 'LECTURE' } });
    assert.equal(duplicate.status, 409, 'Duplicate session for assignment and date is rejected');
    assert.equal((await request({ method: 'POST', path: '/api/module3/attendance/sessions', token: tokens.otherFaculty, body: { facultyAssignmentId: assignment._id, date: '2026-11-02' } })).status, 403, 'Unassigned faculty cannot start attendance');
    assert.equal((await request({ method: 'POST', path: '/api/module3/attendance/sessions', token: tokens.faculty, body: { facultyAssignmentId: foreignAssignment._id, date: '2026-11-03' } })).status, 403, 'Foreign assignment is inaccessible');
    assert.equal((await request({ method: 'POST', path: '/api/module3/attendance/sessions', token: tokens.faculty, body: { facultyAssignmentId: new mongoose.Types.ObjectId(), date: '2026-11-04' } })).status, 403, 'Invalid assignment is rejected');
    assert.equal((await request({ method: 'POST', path: '/api/module3/attendance/sessions', token: tokens.faculty, body: { facultyAssignmentId: draft.facultyAssignmentId, date: '2026-11-05' } })).status, 201, 'Attendance authorization correctly follows assignment, not timetable status');
    const records = await request({ method: 'POST', path: `/api/module3/attendance/sessions/${sessionId}/records`, token: tokens.faculty, body: { records: [{ enrollmentId: enrollment._id, status: 'PRESENT' }] } });
    assert.equal(records.status, 201);
    const savedRecord = await AttendanceRecord.findOne({ sessionId }).lean();
    assert.equal(savedRecord.enrollmentId.toString(), enrollment._id.toString());
    assert.equal(savedRecord.institutionId.toString(), institution._id.toString());
    const duplicateRecord = await request({ method: 'POST', path: `/api/module3/attendance/sessions/${sessionId}/records`, token: tokens.faculty, body: { records: [{ enrollmentId: enrollment._id, status: 'ABSENT' }] } });
    assert.equal(duplicateRecord.status, 409, 'Duplicate attendance record is rejected');
    console.log('Timetable-to-attendance integration tests passed: published view, assignment authorization, duplicate sessions, tenant isolation and record persistence');
  } finally {
    await mongoose.connection.dropDatabase();
    await new Promise((resolve) => server.close(resolve));
    await mongoose.disconnect();
  }
};

run().catch((error) => { console.error(error); process.exitCode = 1; });
