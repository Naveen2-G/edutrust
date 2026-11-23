import assert from 'node:assert/strict';
import http from 'node:http';
import mongoose from 'mongoose';
import { PNG } from 'pngjs';
import jsQR from 'jsqr';

import app from '../app.js';
import { Institution } from '../models/Institution.js';
import { Department } from '../models/Department.js';
import { Program } from '../models/Program.js';
import { AcademicYear } from '../models/AcademicYear.js';
import { Semester } from '../models/Semester.js';
import { Section } from '../models/Section.js';
import { User } from '../models/User.js';
import { FacultyAssignment } from '../models/FacultyAssignment.js';
import { StudentEnrollment } from '../models/StudentEnrollment.js';
import { AttendanceSession } from '../models/AttendanceSession.js';
import { AttendanceRecord } from '../models/AttendanceRecord.js';
import { Assessment } from '../models/Assessment.js';
import { AssessmentResult } from '../models/AssessmentResult.js';
import { AcademicRecordRevision } from '../models/AcademicRecordRevision.js';
import { AcademicRecordAnchor } from '../models/AcademicRecordAnchor.js';
import { captureAcademicRecordRevision } from '../services/academicRecordIntegrity.js';
import { verifyRecordByPublicId } from '../services/academicRecordVerificationService.js';
import { generateToken } from '../utils/jwt.js';
import { connectDB } from '../config/db.js';

const databaseName = `edutrust_passport_test_${Date.now()}`;
const sourceUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/edutrust_module1';
const databaseUri = sourceUri.replace(/\/[^/?]+(\?.*)?$/, `/${databaseName}$1`);
process.env.MONGODB_URI = databaseUri;
process.env.JWT_SECRET = process.env.JWT_SECRET || 'academic-passport-disposable-secret';

const request = (baseUrl, method, path, token, body) =>
  new Promise((resolve, reject) => {
    const url = new URL(baseUrl + path);
    const req = http.request(
      {
        hostname: url.hostname,
        port: url.port,
        path: url.pathname + url.search,
        method,
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        }
      },
      (res) => {
        let data = '';
        res.on('data', (chunk) => {
          data += chunk;
        });
        res.on('end', () => {
          try {
            resolve({ status: res.statusCode, body: data ? JSON.parse(data) : {} });
          } catch {
            resolve({ status: res.statusCode, body: data });
          }
        });
      }
    );
    req.on('error', reject);
    if (body) req.write(JSON.stringify(body));
    req.end();
  });

const decodeQrDataUrl = (qrDataUrl) => {
  assert.match(qrDataUrl, /^data:image\/png;base64,/);
  const base64Data = qrDataUrl.split(',')[1];
  const png = PNG.sync.read(Buffer.from(base64Data, 'base64'));
  const decoded = jsQR(Uint8ClampedArray.from(png.data), png.width, png.height);
  assert(decoded, 'Could not decode QR image');
  return decoded.data;
};

const run = async () => {
  console.log('[Test Setup] Connecting to disposable database:', databaseName);
  await connectDB();
  const server = app.listen(0);
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  process.env.PUBLIC_VERIFICATION_ORIGIN = baseUrl;

  let passed = 0;
  const testPass = (name) => {
    passed++;
    console.log(`[PASS ${passed}] ${name}`);
  };

  try {
    // 1. Setup Institutions and Users
    const instA = await Institution.create({
      name: 'EduTrust Institute of Technology',
      code: `EIT${Date.now()}`,
      email: 'admin@eit.test',
      status: 'ACTIVE'
    });

    const instB = await Institution.create({
      name: 'Foreign University',
      code: `FOR${Date.now()}`,
      email: 'admin@for.test',
      status: 'ACTIVE'
    });

    const studentA = await User.create({
      fullName: 'Alice Walker',
      email: `alice-${Date.now()}@eit.test`,
      passwordHash: 'Password-123!',
      role: 'STUDENT',
      institutionId: instA._id,
      registrationNumber: 'XYZ001',
      status: 'ACTIVE'
    });

    const studentB = await User.create({
      fullName: 'Bob Foreigner',
      email: `bob-${Date.now()}@for.test`,
      passwordHash: 'Password-123!',
      role: 'STUDENT',
      institutionId: instB._id,
      registrationNumber: 'FOR001',
      status: 'ACTIVE'
    });

    const facultyA = await User.create({
      fullName: 'Prof. Alan Turing',
      email: `alan-${Date.now()}@eit.test`,
      passwordHash: 'Password-123!',
      role: 'FACULTY',
      institutionId: instA._id,
      status: 'ACTIVE'
    });

    const studentTokenA = generateToken({
      userId: studentA._id.toString(),
      role: studentA.role,
      institutionId: instA._id.toString()
    });

    const studentTokenB = generateToken({
      userId: studentB._id.toString(),
      role: studentB.role,
      institutionId: instB._id.toString()
    });

    const facultyTokenA = generateToken({
      userId: facultyA._id.toString(),
      role: facultyA.role,
      institutionId: instA._id.toString()
    });

    // 2. Setup Academic Structure
    const deptA = await Department.create({ institutionId: instA._id, name: 'Computer Science', code: `CS${Date.now()}` });
    const progA = await Program.create({
      institutionId: instA._id,
      departmentId: deptA._id,
      name: 'B.Tech Computer Science',
      code: `BTCS${Date.now()}`,
      degreeType: 'BTECH',
      durationYears: 4,
      totalSemesters: 8
    });
    const yearA = await AcademicYear.create({
      institutionId: instA._id,
      name: '2026-2027',
      startDate: new Date('2026-07-01'),
      endDate: new Date('2027-06-30'),
      isCurrent: true
    });
    const semA = await Semester.create({
      institutionId: instA._id,
      programId: progA._id,
      academicYearId: yearA._id,
      semesterNumber: 1,
      name: 'Semester 1'
    });
    const secA = await Section.create({
      institutionId: instA._id,
      programId: progA._id,
      academicYearId: yearA._id,
      semesterId: semA._id,
      name: 'Section A',
      code: `SECA${Date.now()}`,
      capacity: 60
    });

    const enrollmentA = await StudentEnrollment.create({
      institutionId: instA._id,
      studentId: studentA._id,
      departmentId: deptA._id,
      programId: progA._id,
      academicYearId: yearA._id,
      semesterId: semA._id,
      sectionId: secA._id,
      rollNumber: 'XYZ001',
      enrollmentNumber: 'ENR-XYZ001',
      status: 'ACTIVE'
    });

    // Two subjects: Java and Algorithms
    const assignJava = await FacultyAssignment.create({
      institutionId: instA._id,
      facultyId: facultyA._id,
      departmentId: deptA._id,
      programId: progA._id,
      academicYearId: yearA._id,
      semesterId: semA._id,
      sectionId: secA._id,
      subjectName: 'Java Programming',
      subjectCode: 'JAVA101'
    });

    const assignAlgo = await FacultyAssignment.create({
      institutionId: instA._id,
      facultyId: facultyA._id,
      departmentId: deptA._id,
      programId: progA._id,
      academicYearId: yearA._id,
      semesterId: semA._id,
      sectionId: secA._id,
      subjectName: 'Data Structures & Algorithms',
      subjectCode: 'DSA101'
    });

    // --- Scenario 1: A student has 100 attendance records and 20 assessment records ---
    console.log('[Setup Data] Creating 100 attendance records and 20 assessment records for Student A...');
    const attendanceRecords = [];
    for (let i = 1; i <= 100; i++) {
      const assignment = i <= 60 ? assignJava : assignAlgo;
      const session = await AttendanceSession.create({
        institutionId: instA._id,
        facultyAssignmentId: assignment._id,
        date: new Date(Date.now() - (105 - i) * 86400000),
        type: 'LECTURE',
        topic: `Lecture Session ${i}`,
        status: 'CLOSED'
      });

      const status = i % 10 === 0 ? 'ABSENT' : 'PRESENT'; // 90 present, 10 absent
      const attRecord = await AttendanceRecord.create({
        institutionId: instA._id,
        sessionId: session._id,
        enrollmentId: enrollmentA._id,
        status
      });
      attendanceRecords.push(attRecord);
    }

    const assessmentRecords = [];
    for (let i = 1; i <= 20; i++) {
      const assignment = i <= 10 ? assignJava : assignAlgo;
      const assessment = await Assessment.create({
        institutionId: instA._id,
        facultyAssignmentId: assignment._id,
        title: `Assessment ${i}`,
        type: 'QUIZ',
        maxMarks: 100,
        passingMarks: 40,
        assessmentDate: new Date(Date.now() - (25 - i) * 86400000),
        status: 'PUBLISHED',
        publishedAt: new Date(),
        publishedBy: facultyA._id
      });

      const marks = 75 + (i % 25);
      const res = await AssessmentResult.create({
        institutionId: instA._id,
        assessmentId: assessment._id,
        enrollmentId: enrollmentA._id,
        marks,
        grade: marks >= 90 ? 'A+' : 'A',
        status: 'PUBLISHED',
        createdBy: facultyA._id,
        publishedBy: facultyA._id,
        publishedAt: new Date()
      });
      assessmentRecords.push(res);
    }

    assert.equal(attendanceRecords.length, 100);
    assert.equal(assessmentRecords.length, 20);
    testPass('Scenario 1: Created 100 attendance records and 20 assessment records for student');

    // --- Scenario 2: Only one permanent Student QR is available ---
    const qrRes1 = await request(baseUrl, 'GET', '/api/qr/student/me', studentTokenA);
    assert.equal(qrRes1.status, 200);
    assert(qrRes1.body.success);
    const { studentPublicId, verificationUrl, qrDataUrl } = qrRes1.body.data;
    assert(studentPublicId, 'studentPublicId must be returned');
    assert.match(verificationUrl, new RegExp(`/verify/student/${studentPublicId}$`));

    // Request again to verify it is permanent and identical
    const qrRes2 = await request(baseUrl, 'GET', '/api/qr/student/me', studentTokenA);
    assert.equal(qrRes2.body.data.studentPublicId, studentPublicId, 'Student public ID must remain unchanged');
    assert.equal(qrRes2.body.data.verificationUrl, verificationUrl, 'Verification URL must remain unchanged');
    assert.equal(qrRes2.body.data.qrDataUrl, qrDataUrl, 'QR Data URL must be identical');

    // Test that public identifier is NOT MongoDB sequential or raw _id
    assert.notEqual(studentPublicId, studentA._id.toString());
    assert(!studentPublicId.includes(studentA._id.toString()));
    testPass('Scenario 2: Single permanent Student QR is available and unchanged across requests');

    // --- Scenario 3: The Student QR opens the correct student Academic Passport ---
    const passportRes = await request(baseUrl, 'GET', `/api/verify/student/${studentPublicId}`);
    assert.equal(passportRes.status, 200);
    assert(passportRes.body.success);
    const passport = passportRes.body.data;

    // Student Information checks
    assert.equal(passport.student.studentId, 'XYZ001');
    assert.equal(passport.student.fullName, 'Alice Walker');
    assert.equal(passport.student.institution.name, instA.name);
    assert.equal(passport.student.program, progA.name);
    assert.equal(passport.student.academicStatus, 'ACTIVE');

    // Academic Summary checks
    assert.equal(passport.summary.totalAttendance, 100);
    assert.equal(passport.summary.totalAssessments, 20);
    assert.equal(passport.summary.presentAttendance, 90);
    assert.equal(passport.summary.overallAttendancePercentage, 90);

    // Subject breakdown checks
    const javaSubject = passport.summary.subjectAttendance.find((s) => s.subjectName === 'Java Programming');
    assert(javaSubject, 'Java Programming must be in subject breakdown');
    assert.equal(javaSubject.totalSessions, 60);

    const dsaSubject = passport.summary.subjectAttendance.find((s) => s.subjectName === 'Data Structures & Algorithms');
    assert(dsaSubject, 'DSA must be in subject breakdown');
    assert.equal(dsaSubject.totalSessions, 40);

    // Privacy checks: Must not expose sensitive PII
    const rawPassportString = JSON.stringify(passportRes.body);
    assert(!rawPassportString.includes('alice-'), 'Must not expose student email');
    assert(!rawPassportString.includes('Password-123!'), 'Must not expose password hash');
    assert(!rawPassportString.includes(studentA._id.toString()), 'Must not expose internal student MongoDB _id');

    testPass('Scenario 3: Student QR opens Academic Passport with accurate summaries and strict privacy protection');

    // --- Scenario 4 & 5: Individual attendance and assessment records can still be independently verified ---
    const firstAttRecord = attendanceRecords[0];
    const firstAssessRecord = assessmentRecords[0];

    // Capture integrity revisions for testing independent verification
    const attRev = await captureAcademicRecordRevision({
      recordType: 'ATTENDANCE_RECORD',
      record: firstAttRecord,
      actorUserId: facultyA._id
    });
    assert(attRev.hash, 'Attendance revision must have SHA-256 hash');

    const assessRev = await captureAcademicRecordRevision({
      recordType: 'ASSESSMENT_RESULT',
      record: firstAssessRecord,
      actorUserId: facultyA._id
    });
    assert(assessRev.hash, 'Assessment revision must have SHA-256 hash');

    // Verify attendance record integrity via API
    const attIntegrityRes = await request(
      baseUrl,
      'GET',
      `/api/records/attendanceRecord/${firstAttRecord._id}/integrity`,
      studentTokenA
    );
    assert.equal(attIntegrityRes.status, 200);
    assert.equal(attIntegrityRes.body.data.result, 'HASH_COMPUTED');
    assert.equal(attIntegrityRes.body.data.computedHash, attRev.hash);
    testPass('Scenario 4: Individual attendance records can still be independently verified');

    // Verify assessment record integrity via API
    const assessIntegrityRes = await request(
      baseUrl,
      'GET',
      `/api/records/assessmentResult/${firstAssessRecord._id}/integrity`,
      studentTokenA
    );
    assert.equal(assessIntegrityRes.status, 200);
    assert.equal(assessIntegrityRes.body.data.result, 'HASH_COMPUTED');
    assert.equal(assessIntegrityRes.body.data.computedHash, assessRev.hash);
    testPass('Scenario 5: Individual assessment records can still be independently verified');

    // --- Scenario 6: Sharing an individual record generates the correct on-demand QR ---
    const shareRes = await request(
      baseUrl,
      'GET',
      `/api/qr/record/attendanceRecord/${firstAttRecord._id}`,
      studentTokenA
    );
    assert.equal(shareRes.status, 200);
    assert(shareRes.body.success);
    const { verificationUrl: recordUrl, qrDataUrl: recordQr, recordPublicId } = shareRes.body.data;
    assert(recordPublicId, 'Record public ID must be generated');
    assert.match(recordUrl, new RegExp(`/verify/academic-record/${recordPublicId}$`));

    // Verify repeated sharing returns the same permanent record QR and public ID
    const shareRes2 = await request(
      baseUrl,
      'GET',
      `/api/qr/record/attendanceRecord/${firstAttRecord._id}`,
      studentTokenA
    );
    assert.equal(shareRes2.body.data.recordPublicId, recordPublicId, 'Record public ID must be reused');
    assert.equal(shareRes2.body.data.verificationUrl, recordUrl);
    testPass('Scenario 6: Sharing an individual record generates on-demand QR code with permanent public ID');

    // --- Scenario 7: Download QR works (QR decodes to exact verification URL) ---
    const decodedStudentQr = decodeQrDataUrl(qrDataUrl);
    assert.equal(decodedStudentQr, verificationUrl, 'Student QR must decode to student verification URL');

    const decodedRecordQr = decodeQrDataUrl(recordQr);
    assert.equal(decodedRecordQr, recordUrl, 'Record QR must decode to record verification URL');
    testPass('Scenario 7: Download QR produces valid Base64 PNG data URL decoding to exact verification URL');

    // --- Scenario 8: Copy Verification Link works ---
    assert(verificationUrl.startsWith('http://'), 'Verification URL must be well-formed');
    const publicHit = await request(baseUrl, 'GET', `/verify/student/${studentPublicId}`);
    assert.equal(publicHit.status, 200);
    testPass('Scenario 8: Copy Verification Link produces valid public verification route');

    // --- Scenario 9: Modified academic records return INVALID ---
    // Create an anchor mock for testing valid vs invalid verification
    const mockAnchor = await AcademicRecordAnchor.create({
      revisionId: attRev._id,
      institutionId: instA._id,
      anchorKey: `anchor-${Date.now()}`,
      anchorSchemaVersion: '1.0',
      recordType: 'ATTENDANCE_RECORD',
      recordReference: String(firstAttRecord._id),
      revisionNumber: attRev.revision,
      recordHash: attRev.hash,
      canonicalizationVersion: attRev.canonicalizationVersion,
      institutionReference: String(instA._id),
      network: 'edutrust-network',
      channel: 'mychannel',
      chaincode: 'edutrust-anchor',
      status: 'CONFIRMED',
      transactionId: `tx-${Date.now()}`
    });

    // Verify before tampering
    const beforeTamper = await request(baseUrl, 'GET', `/api/verify/record/${recordPublicId}`);
    // If Fabric is not running in local test environment, it handles blockchain lookup gracefully
    assert(beforeTamper.body.data.computedHash === attRev.hash, 'Hash matches before tampering');

    // Now tamper with the attendance record in database
    await AttendanceRecord.updateOne({ _id: firstAttRecord._id }, { $set: { status: 'ABSENT' } });

    const afterTamper = await request(baseUrl, 'GET', `/api/verify/record/${recordPublicId}`);
    assert.equal(afterTamper.status, 200);
    assert.equal(afterTamper.body.data.status, 'INVALID');
    assert.equal(afterTamper.body.success, false);
    assert(afterTamper.body.data.message.includes('mismatch') || afterTamper.body.data.message.includes('Tampering'));
    testPass('Scenario 9: Modified academic records fail hash recomputation and return INVALID');

    // Revert tamper
    await AttendanceRecord.updateOne({ _id: firstAttRecord._id }, { $set: { status: 'PRESENT' } });

    // --- Scenario 10: Records without blockchain anchors are not incorrectly marked as blockchain-confirmed ---
    // second record has no anchor
    const secondAttRecord = attendanceRecords[1];
    const secondRev = await captureAcademicRecordRevision({
      recordType: 'ATTENDANCE_RECORD',
      record: secondAttRecord,
      actorUserId: facultyA._id
    });

    const secondShare = await request(
      baseUrl,
      'GET',
      `/api/qr/record/attendanceRecord/${secondAttRecord._id}`,
      studentTokenA
    );
    const secondPublicId = secondShare.body.data.recordPublicId;

    const unanchoredVerify = await request(baseUrl, 'GET', `/api/verify/record/${secondPublicId}`);
    assert.equal(unanchoredVerify.status, 503);
    assert.equal(unanchoredVerify.body.success, false);
    assert.equal(unanchoredVerify.body.data.status, 'NOT_ANCHORED');
    assert.equal(unanchoredVerify.body.data.blockchain.status, 'ANCHOR_MISSING');
    testPass('Scenario 10: Records without blockchain anchors return NOT_ANCHORED and are not marked confirmed');

    // --- Scenario 11: Revised records correctly use retained revision evidence ---
    const previousHash = secondRev.hash;
    // Capture revision 2 with modified note
    secondAttRecord.note = 'Updated attendance note for revision 2';
    await secondAttRecord.save();
    const rev2 = await captureAcademicRecordRevision({
      recordType: 'ATTENDANCE_RECORD',
      record: secondAttRecord,
      actorUserId: facultyA._id
    });

    assert.equal(rev2.revision, 2);
    assert.notEqual(rev2.hash, previousHash);
    const storedRevisions = await AcademicRecordRevision.find({ recordId: secondAttRecord._id }).sort({ revision: 1 });
    assert.equal(storedRevisions.length, 2);
    assert.equal(storedRevisions[0].hash, previousHash, 'Revision 1 evidence retained');
    assert.equal(storedRevisions[1].hash, rev2.hash, 'Revision 2 evidence captured');
    testPass('Scenario 11: Revised records correctly use and preserve retained revision evidence');

    // --- Scenario 12: Students from one institution cannot access another institution's records ---
    // Student B (Institution B) tries to request Student A's (Institution A) QR code
    const crossAccessRes = await request(
      baseUrl,
      'GET',
      `/api/qr/student/${studentA._id}`,
      studentTokenB
    );
    assert.equal(crossAccessRes.status, 404, 'Must return 404/Access Denied across institutions');

    // Student A tries to request Student B's QR code
    const crossAccessRes2 = await request(
      baseUrl,
      'GET',
      `/api/qr/student/${studentB._id}`,
      studentTokenA
    );
    assert(crossAccessRes2.status === 404 || crossAccessRes2.status === 403);

    // Faculty A tries to access Student B's record QR
    const foreignRecord = await AttendanceRecord.create({
      institutionId: instB._id,
      sessionId: new mongoose.Types.ObjectId(),
      enrollmentId: new mongoose.Types.ObjectId(),
      status: 'PRESENT'
    });

    const crossRecordRes = await request(
      baseUrl,
      'GET',
      `/api/qr/record/attendanceRecord/${foreignRecord._id}`,
      facultyTokenA
    );
    assert.equal(crossRecordRes.status, 404, 'Cross-institution record access must be blocked');
    testPass('Scenario 12: Tenant isolation strictly prevents cross-institution record and QR access');

    // =========================================================================
    // DEDICATED ATTENDANCE VIEW & FILTERING SCENARIOS (13 - 25)
    // =========================================================================

    // --- Scenario 13: Dedicated attendance endpoint returns default paginated records (10 per page) ---
    const attPage1 = await request(baseUrl, 'GET', `/api/verify/student/${studentPublicId}/attendance`);
    assert.equal(attPage1.status, 200);
    assert(attPage1.body.success);
    assert.equal(attPage1.body.data.pagination.page, 1);
    assert.equal(attPage1.body.data.pagination.limit, 10);
    assert.equal(attPage1.body.data.pagination.totalRecords, 100);
    assert.equal(attPage1.body.data.pagination.totalPages, 10);
    assert.equal(attPage1.body.data.records.length, 10);
    testPass('Scenario 13: Dedicated attendance endpoint returns default paginated records (10 per page)');

    // --- Scenario 14: Attendance endpoint respects custom page and limit parameters ---
    const attCustom = await request(baseUrl, 'GET', `/api/verify/student/${studentPublicId}/attendance?page=2&limit=15`);
    assert.equal(attCustom.status, 200);
    assert.equal(attCustom.body.data.pagination.page, 2);
    assert.equal(attCustom.body.data.pagination.limit, 15);
    assert.equal(attCustom.body.data.records.length, 15);
    assert.equal(attCustom.body.data.pagination.totalPages, 7);
    testPass('Scenario 14: Attendance endpoint respects custom page and limit parameters');

    // --- Scenario 15: Attendance endpoint enforces maximum limit cap of 50 ---
    const attCap = await request(baseUrl, 'GET', `/api/verify/student/${studentPublicId}/attendance?limit=100`);
    assert.equal(attCap.status, 200);
    assert.equal(attCap.body.data.pagination.limit, 50, 'Must cap limit at 50');
    assert.equal(attCap.body.data.records.length, 50);
    testPass('Scenario 15: Attendance endpoint enforces maximum limit cap of 50');

    // --- Scenario 16: Attendance records are sorted in descending chronological order (newest first) ---
    const attSortCheck = attPage1.body.data.records;
    for (let i = 0; i < attSortCheck.length - 1; i++) {
      const d1 = new Date(attSortCheck[i].date).getTime();
      const d2 = new Date(attSortCheck[i + 1].date).getTime();
      assert(d1 >= d2, `Session date at index ${i} (${d1}) must be >= index ${i + 1} (${d2})`);
    }
    testPass('Scenario 16: Attendance records are sorted in descending chronological order (newest first)');

    // --- Scenario 17: Attendance date filtering by startDate (inclusive) ---
    const thirtyDaysAgo = new Date(Date.now() - 30 * 86400000).toISOString().split('T')[0];
    const attStartFilter = await request(baseUrl, 'GET', `/api/verify/student/${studentPublicId}/attendance?startDate=${thirtyDaysAgo}&limit=50`);
    assert.equal(attStartFilter.status, 200);
    assert(attStartFilter.body.data.records.length > 0, 'Should find records after startDate');
    for (const rec of attStartFilter.body.data.records) {
      const recDate = new Date(rec.date).getTime();
      const minDate = new Date(thirtyDaysAgo).setHours(0, 0, 0, 0);
      assert(recDate >= minDate, `Record date ${rec.date} must be >= startDate ${thirtyDaysAgo}`);
    }
    testPass('Scenario 17: Attendance date filtering by startDate operates inclusively');

    // --- Scenario 18: Attendance date filtering by endDate (inclusive) ---
    const fiftyDaysAgo = new Date(Date.now() - 50 * 86400000).toISOString().split('T')[0];
    const attEndFilter = await request(baseUrl, 'GET', `/api/verify/student/${studentPublicId}/attendance?endDate=${fiftyDaysAgo}&limit=50`);
    assert.equal(attEndFilter.status, 200);
    assert(attEndFilter.body.data.records.length > 0, 'Should find records before endDate');
    for (const rec of attEndFilter.body.data.records) {
      const recDate = new Date(rec.date).getTime();
      const maxDate = new Date(fiftyDaysAgo).setHours(23, 59, 59, 999);
      assert(recDate <= maxDate, `Record date ${rec.date} must be <= endDate ${fiftyDaysAgo}`);
    }
    testPass('Scenario 18: Attendance date filtering by endDate operates inclusively');

    // --- Scenario 19: Attendance date filtering by date range (startDate to endDate) ---
    const sixtyDaysAgo = new Date(Date.now() - 60 * 86400000).toISOString().split('T')[0];
    const attRangeFilter = await request(baseUrl, 'GET', `/api/verify/student/${studentPublicId}/attendance?startDate=${sixtyDaysAgo}&endDate=${fiftyDaysAgo}&limit=50`);
    assert.equal(attRangeFilter.status, 200);
    assert(attRangeFilter.body.data.records.length > 0, 'Should find records in date range');
    for (const rec of attRangeFilter.body.data.records) {
      const recDate = new Date(rec.date).getTime();
      const minDate = new Date(sixtyDaysAgo).setHours(0, 0, 0, 0);
      const maxDate = new Date(fiftyDaysAgo).setHours(23, 59, 59, 999);
      assert(recDate >= minDate && recDate <= maxDate, 'Record must fall within date range');
    }
    testPass('Scenario 19: Attendance date filtering by date range operates accurately');

    // --- Scenario 20: Attendance date filter with no matching records returns empty list and valid pagination ---
    const futureDate = '2099-01-01';
    const attEmptyFilter = await request(baseUrl, 'GET', `/api/verify/student/${studentPublicId}/attendance?startDate=${futureDate}`);
    assert.equal(attEmptyFilter.status, 200);
    assert.equal(attEmptyFilter.body.data.records.length, 0);
    assert.equal(attEmptyFilter.body.data.pagination.totalRecords, 0);
    assert.equal(attEmptyFilter.body.data.pagination.totalPages, 1);
    testPass('Scenario 20: Attendance date filter with no matching records returns empty list and valid pagination');

    // --- Scenario 21: Attendance subject filtering matches specific course ---
    const attJavaFilter = await request(baseUrl, 'GET', `/api/verify/student/${studentPublicId}/attendance?subject=Java&limit=50`);
    assert.equal(attJavaFilter.status, 200);
    assert.equal(attJavaFilter.body.data.pagination.totalRecords, 60, 'Student A has 60 Java attendance records');
    for (const rec of attJavaFilter.body.data.records) {
      assert(rec.subject.includes('Java'), 'Filtered record subject must be Java');
    }
    testPass('Scenario 21: Attendance subject filtering correctly matches target course');

    // --- Scenario 22: Attendance subject filtering with "ALL" returns all courses ---
    const attAllFilter = await request(baseUrl, 'GET', `/api/verify/student/${studentPublicId}/attendance?subject=ALL`);
    assert.equal(attAllFilter.status, 200);
    assert.equal(attAllFilter.body.data.pagination.totalRecords, 100);
    testPass('Scenario 22: Attendance subject filtering with "ALL" returns all courses');

    // --- Scenario 23: Attendance summary provides accurate counts and percentages ---
    const attSummary = attPage1.body.data.summary;
    assert.equal(attSummary.totalSessions, 100);
    assert.equal(attSummary.present, 90);
    assert.equal(attSummary.absent, 10);
    assert.equal(attSummary.overallPercentage, 90);
    testPass('Scenario 23: Attendance summary provides accurate counts and percentages');

    // --- Scenario 24: Every returned attendance record has a valid permanent recordPublicId ---
    for (const rec of attPage1.body.data.records) {
      assert(rec.recordPublicId, 'Every attendance record must have recordPublicId');
      assert.equal(typeof rec.recordPublicId, 'string');
      assert.equal(rec.recordPublicId.length, 43, 'recordPublicId must be 43-character base64url string');
      assert(rec.verificationUrl.includes(rec.recordPublicId));
    }
    testPass('Scenario 24: Every returned attendance record has a valid permanent recordPublicId (no null tokens)');

    // --- Scenario 25: Attendance records return cryptographic revision number, session topic, and status ---
    const firstAtt = attPage1.body.data.records[0];
    assert(firstAtt.sessionTopic, 'Must include sessionTopic');
    assert(firstAtt.sessionType, 'Must include sessionType');
    assert(firstAtt.revision >= 1, 'Must include revision >= 1');
    assert(firstAtt.status === 'PRESENT' || firstAtt.status === 'ABSENT');
    testPass('Scenario 25: Attendance records return cryptographic revision number, session topic, and status');

    // =========================================================================
    // DEDICATED ASSESSMENTS VIEW & FILTERING SCENARIOS (26 - 36)
    // =========================================================================

    // --- Scenario 26: Dedicated assessments endpoint returns default paginated records (10 per page) ---
    const assessPage1 = await request(baseUrl, 'GET', `/api/verify/student/${studentPublicId}/assessments`);
    assert.equal(assessPage1.status, 200);
    assert(assessPage1.body.success);
    assert.equal(assessPage1.body.data.pagination.page, 1);
    assert.equal(assessPage1.body.data.pagination.limit, 10);
    assert.equal(assessPage1.body.data.pagination.totalRecords, 20);
    assert.equal(assessPage1.body.data.pagination.totalPages, 2);
    assert.equal(assessPage1.body.data.records.length, 10);
    testPass('Scenario 26: Dedicated assessments endpoint returns default paginated records (10 per page)');

    // --- Scenario 27: Assessment endpoint respects custom page and limit parameters ---
    const assessCustom = await request(baseUrl, 'GET', `/api/verify/student/${studentPublicId}/assessments?page=2&limit=5`);
    assert.equal(assessCustom.status, 200);
    assert.equal(assessCustom.body.data.pagination.page, 2);
    assert.equal(assessCustom.body.data.pagination.limit, 5);
    assert.equal(assessCustom.body.data.records.length, 5);
    assert.equal(assessCustom.body.data.pagination.totalPages, 4);
    testPass('Scenario 27: Assessment endpoint respects custom page and limit parameters');

    // --- Scenario 28: Assessment endpoint enforces maximum limit cap of 50 ---
    const assessCap = await request(baseUrl, 'GET', `/api/verify/student/${studentPublicId}/assessments?limit=100`);
    assert.equal(assessCap.status, 200);
    assert.equal(assessCap.body.data.pagination.limit, 50, 'Must cap limit at 50');
    assert.equal(assessCap.body.data.records.length, 20);
    testPass('Scenario 28: Assessment endpoint enforces maximum limit cap of 50');

    // --- Scenario 29: Assessment records are sorted in descending chronological order (newest first) ---
    const assessSortCheck = assessPage1.body.data.records;
    for (let i = 0; i < assessSortCheck.length - 1; i++) {
      const d1 = new Date(assessSortCheck[i].date).getTime();
      const d2 = new Date(assessSortCheck[i + 1].date).getTime();
      assert(d1 >= d2, `Assessment date at index ${i} (${d1}) must be >= index ${i + 1} (${d2})`);
    }
    testPass('Scenario 29: Assessment records are sorted in descending chronological order (newest first)');

    // --- Scenario 30: Assessment date filtering by startDate (inclusive) ---
    const tenDaysAgo = new Date(Date.now() - 10 * 86400000).toISOString().split('T')[0];
    const assessStartFilter = await request(baseUrl, 'GET', `/api/verify/student/${studentPublicId}/assessments?startDate=${tenDaysAgo}&limit=50`);
    assert.equal(assessStartFilter.status, 200);
    assert(assessStartFilter.body.data.records.length > 0, 'Should find assessments after startDate');
    for (const rec of assessStartFilter.body.data.records) {
      const recDate = new Date(rec.date).getTime();
      const minDate = new Date(tenDaysAgo).setHours(0, 0, 0, 0);
      assert(recDate >= minDate, `Assessment date must be >= startDate`);
    }
    testPass('Scenario 30: Assessment date filtering by startDate operates inclusively');

    // --- Scenario 31: Assessment date filtering by endDate (inclusive) ---
    const fifteenDaysAgo = new Date(Date.now() - 15 * 86400000).toISOString().split('T')[0];
    const assessEndFilter = await request(baseUrl, 'GET', `/api/verify/student/${studentPublicId}/assessments?endDate=${fifteenDaysAgo}&limit=50`);
    assert.equal(assessEndFilter.status, 200);
    assert(assessEndFilter.body.data.records.length > 0, 'Should find assessments before endDate');
    for (const rec of assessEndFilter.body.data.records) {
      const recDate = new Date(rec.date).getTime();
      const maxDate = new Date(fifteenDaysAgo).setHours(23, 59, 59, 999);
      assert(recDate <= maxDate, `Assessment date must be <= endDate`);
    }
    testPass('Scenario 31: Assessment date filtering by endDate operates inclusively');

    // --- Scenario 32: Assessment date filtering by date range ---
    const twentyDaysAgo = new Date(Date.now() - 20 * 86400000).toISOString().split('T')[0];
    const assessRangeFilter = await request(baseUrl, 'GET', `/api/verify/student/${studentPublicId}/assessments?startDate=${twentyDaysAgo}&endDate=${tenDaysAgo}&limit=50`);
    assert.equal(assessRangeFilter.status, 200);
    assert(assessRangeFilter.body.data.records.length > 0);
    for (const rec of assessRangeFilter.body.data.records) {
      const recDate = new Date(rec.date).getTime();
      const minDate = new Date(twentyDaysAgo).setHours(0, 0, 0, 0);
      const maxDate = new Date(tenDaysAgo).setHours(23, 59, 59, 999);
      assert(recDate >= minDate && recDate <= maxDate);
    }
    testPass('Scenario 32: Assessment date filtering by date range operates accurately');

    // --- Scenario 33: Assessment subject filtering matches specific subject ---
    const assessJavaFilter = await request(baseUrl, 'GET', `/api/verify/student/${studentPublicId}/assessments?subject=Java&limit=50`);
    assert.equal(assessJavaFilter.status, 200);
    assert.equal(assessJavaFilter.body.data.pagination.totalRecords, 10, 'Student A has 10 Java assessments');
    for (const rec of assessJavaFilter.body.data.records) {
      assert(rec.subject.includes('Java'));
    }
    testPass('Scenario 33: Assessment subject filtering matches specific course');

    // --- Scenario 34: Assessment summary provides accurate published and pending counts ---
    const assessSummary = assessPage1.body.data.summary;
    assert.equal(assessSummary.totalAssessments, 20);
    assert.equal(assessSummary.publishedAssessments, 20);
    assert.equal(assessSummary.pendingAssessments, 0);
    testPass('Scenario 34: Assessment summary provides accurate published and pending counts');

    // --- Scenario 35: Every returned assessment record has a valid permanent recordPublicId ---
    for (const rec of assessPage1.body.data.records) {
      assert(rec.recordPublicId, 'Every assessment record must have recordPublicId');
      assert.equal(typeof rec.recordPublicId, 'string');
      assert.equal(rec.recordPublicId.length, 43);
      assert(rec.verificationUrl.includes(rec.recordPublicId));
    }
    testPass('Scenario 35: Every returned assessment record has a valid permanent recordPublicId (no null tokens)');

    // --- Scenario 36: Assessment records return complete marks, maxMarks, passingMarks, and grade ---
    const firstAssess = assessPage1.body.data.records[0];
    assert.equal(firstAssess.maxMarks, 100);
    assert.equal(firstAssess.passingMarks, 40);
    assert(firstAssess.marks >= 0);
    assert(firstAssess.grade, 'Must include grade');
    assert(firstAssess.title, 'Must include assessment title');
    assert.equal(firstAssess.status, 'PUBLISHED');
    testPass('Scenario 36: Assessment records return complete marks, maxMarks, passingMarks, and grade');

    // =========================================================================
    // ON-DEMAND QR, CRYPTOGRAPHIC LAZY REVISION & ERROR HANDLING (37 - 40)
    // =========================================================================

    // --- Scenario 37: Public on-demand QR code endpoint generates valid Base64 data URL ---
    const sampleRecordPublicId = firstAtt.recordPublicId;
    const publicQrRes = await request(baseUrl, 'GET', `/api/verify/record/${sampleRecordPublicId}/qr`);
    assert.equal(publicQrRes.status, 200);
    assert(publicQrRes.body.success);
    assert(publicQrRes.body.data.qrDataUrl.startsWith('data:image/png;base64,'));
    assert(publicQrRes.body.data.verificationUrl.includes(sampleRecordPublicId));
    testPass('Scenario 37: Public on-demand QR code endpoint generates valid Base64 data URL');

    // --- Scenario 38: Unanchored records retain full integrity verification without false blockchain confirmation ---
    const unanchoredVerification = await verifyRecordByPublicId(sampleRecordPublicId);
    assert.equal(unanchoredVerification.status, 'NOT_ANCHORED');
    assert.equal(unanchoredVerification.blockchain.status, 'ANCHOR_MISSING');
    assert(unanchoredVerification.computedHash, 'Must compute and return record SHA-256 hash');
    assert.equal(unanchoredVerification.computedHash, unanchoredVerification.storedHash);
    testPass('Scenario 38: Unanchored records retain full integrity verification without false blockchain confirmation');

    // --- Scenario 39: Lazy revision creation: records without prior revision are automatically assigned revision and public ID ---
    const unrevisedSession = await AttendanceSession.create({
      institutionId: instA._id,
      facultyAssignmentId: assignJava._id,
      date: new Date(),
      type: 'LAB',
      topic: 'Unrevised Fresh Session',
      status: 'CLOSED'
    });
    const unrevisedRecord = await AttendanceRecord.create({
      institutionId: instA._id,
      sessionId: unrevisedSession._id,
      enrollmentId: enrollmentA._id,
      status: 'PRESENT'
    });

    // Verify no revision exists yet
    const preRev = await AcademicRecordRevision.findOne({
      recordType: 'ATTENDANCE_RECORD',
      recordId: unrevisedRecord._id
    });
    assert.equal(preRev, null, 'No revision should exist before request');

    // Calling the attendance endpoint triggers lazy revision capture
    const lazyCheck = await request(baseUrl, 'GET', `/api/verify/student/${studentPublicId}/attendance?limit=5`);
    assert.equal(lazyCheck.status, 200);
    const matchedLazy = lazyCheck.body.data.records.find((r) => String(r._id) === String(unrevisedRecord._id));
    assert(matchedLazy, 'Fresh record must appear in attendance records list');
    assert(matchedLazy.recordPublicId, 'Fresh record must receive auto-assigned recordPublicId');
    assert.equal(matchedLazy.revision, 1, 'Fresh record must have revision 1');

    // Verify revision was persisted to MongoDB
    const postRev = await AcademicRecordRevision.findOne({
      recordType: 'ATTENDANCE_RECORD',
      recordId: unrevisedRecord._id
    });
    assert(postRev, 'Revision must be automatically saved in MongoDB');
    assert.equal(postRev.recordPublicId, matchedLazy.recordPublicId);
    testPass('Scenario 39: Lazy revision creation automatically captures revision and assigns recordPublicId');

    // --- Scenario 40: Unknown student public ID returns 404 on all public verification endpoints ---
    const invalidId = 'non_existent_public_id_12345';
    const badPassport = await request(baseUrl, 'GET', `/api/verify/student/${invalidId}`);
    assert.equal(badPassport.status, 404);

    const badAttendance = await request(baseUrl, 'GET', `/api/verify/student/${invalidId}/attendance`);
    assert.equal(badAttendance.status, 404);

    const badAssessments = await request(baseUrl, 'GET', `/api/verify/student/${invalidId}/assessments`);
    assert.equal(badAssessments.status, 404);

    testPass('Scenario 40: Unknown student public ID returns 404 with appropriate error message on all public endpoints');

    console.log(`\n========================================`);
    console.log(`ALL 40 TEST SCENARIOS PASSED SUCCESSFULLY! (${passed}/40)`);
    console.log(`========================================\n`);
  } finally {
    if (server) await new Promise((resolve) => server.close(resolve));
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
};

run().catch((error) => {
  console.error('[TEST FAILURE]', error);
  process.exit(1);
});
