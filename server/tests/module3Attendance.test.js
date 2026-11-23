import http from 'http';
import mongoose from 'mongoose';
import app from '../app.js';
import { connectDB } from '../config/db.js';
import { FacultyAssignment } from '../models/FacultyAssignment.js';
import { StudentEnrollment } from '../models/StudentEnrollment.js';
import { AttendanceSession } from '../models/AttendanceSession.js';
import { AttendanceRecord } from '../models/AttendanceRecord.js';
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
    res.on('data', (chunk) => { data += chunk; });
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
  const faculty = assignment.facultyId;
  const user = await (await import('../models/User.js')).User.findById(faculty).select('_id role institutionId').lean();
  const token = generateToken({ userId: user._id.toString(), role: user.role, institutionId: user.institutionId.toString() });
  const createdSessionIds = [];

  try {
    const assignments = await request({ method: 'GET', path: '/api/module3/attendance/assignments', token });
    assert(assignments.status === 200 && assignments.body.data.length > 0, 'Authorized assignments were not returned');

    const sessionResponse = await request({
      method: 'POST',
      path: '/api/module3/attendance/sessions',
      token,
      body: { facultyAssignmentId: assignment._id, date: '2026-10-10', type: 'LECTURE', topic: 'Automated test' }
    });
    assert(sessionResponse.status === 201, 'Valid attendance session creation failed');
    const sessionId = sessionResponse.body.data._id;
    createdSessionIds.push(sessionId);

    const records = [{ enrollmentId: enrollment._id, status: 'PRESENT' }];
    const saved = await request({ method: 'POST', path: `/api/module3/attendance/sessions/${sessionId}/records`, token, body: { records } });
    assert(saved.status === 201 && saved.body.data.length === 1, 'Attendance record persistence failed');

    const duplicate = await request({ method: 'POST', path: `/api/module3/attendance/sessions/${sessionId}/records`, token, body: { records } });
    assert(duplicate.status === 409, 'Duplicate attendance record was not rejected');

    const invalid = await request({
      method: 'POST',
      path: `/api/module3/attendance/sessions/${sessionId}/records`,
      token,
      body: { records: [{ enrollmentId: new mongoose.Types.ObjectId(), status: 'PRESENT' }] }
    });
    assert(invalid.status === 400, 'Invalid enrollment was not rejected');

    const details = await request({ method: 'GET', path: `/api/module3/attendance/sessions/${sessionId}`, token });
    assert(details.status === 200 && details.body.data.records.length === 1, 'Saved attendance was not available after reload');

    const studentUser = await User.findById(enrollment.studentId).select('_id role institutionId').lean();
    const studentToken = generateToken({ userId: studentUser._id.toString(), role: studentUser.role, institutionId: studentUser.institutionId.toString() });
    const studentAttendance = await request({ method: 'GET', path: '/api/module3/attendance/my', token: studentToken });
    assert(studentAttendance.status === 200, 'Student self-attendance access failed');
    assert(studentAttendance.body.data.summary.present >= 1, 'Student attendance summary was not calculated');
    assert(studentAttendance.body.data.summary.totalEligibleSessions >= 1, 'Eligible session count was not returned');

    const studentWrite = await request({
      method: 'POST',
      path: `/api/module3/attendance/sessions/${sessionId}/records`,
      token: studentToken,
      body: { records: [{ enrollmentId: enrollment._id, status: 'ABSENT' }] }
    });
    assert(studentWrite.status === 403, 'Student attendance write was not rejected');
    console.log('Module 3 attendance tests passed: creation, persistence, duplicate/invalid references, student self-access and write denial');
  } finally {
    const sourceRecords = await AttendanceRecord.find({ sessionId: { $in: createdSessionIds } }).distinct('_id');
    const revisionIds = await AcademicRecordRevision.find({ recordId: { $in: sourceRecords } }).distinct('_id');
    if (revisionIds.length) {
      await AcademicRecordAnchor.deleteMany({ revisionId: { $in: revisionIds } });
      await AcademicRecordRevision.deleteMany({ _id: { $in: revisionIds } });
    }
    await AttendanceRecord.deleteMany({ sessionId: { $in: createdSessionIds } });
    await AttendanceSession.deleteMany({ _id: { $in: createdSessionIds } });
    server.close();
    await mongoose.disconnect();
  }
};

run().catch((error) => {
  console.error(error);
  if (server) server.close();
  process.exitCode = 1;
});
