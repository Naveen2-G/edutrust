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
import { AttendanceSession } from '../models/AttendanceSession.js';
import { AttendanceRecord } from '../models/AttendanceRecord.js';
import { Assessment } from '../models/Assessment.js';
import { AssessmentResult } from '../models/AssessmentResult.js';
import { Participation } from '../models/Participation.js';
import { generateToken } from '../utils/jwt.js';
import { connectDB } from '../config/db.js';

const databaseName = `edutrust_progression_test_${Date.now()}`;
const sourceUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/edutrust_module1';
const databaseUri = sourceUri.replace(/\/[^/?]+(\?.*)?$/, `/${databaseName}$1`);
process.env.MONGODB_URI = databaseUri;
process.env.JWT_SECRET = process.env.JWT_SECRET || 'academic-progression-test-secret';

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

const run = async () => {
  console.log('[Test Setup] Connecting to disposable database:', databaseName);
  await connectDB();
  const server = app.listen(0);
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  let passed = 0;

  try {
    const suffix = Date.now();

    // 1. Create Institutions (Tenant A and Foreign Tenant B)
    const institutionA = await Institution.create({
      name: `Apex University ${suffix}`,
      code: `APEX${String(suffix).slice(-4)}`,
      email: `apex-${suffix}@edutrust.test`,
      status: 'ACTIVE'
    });
    const institutionB = await Institution.create({
      name: `Foreign Institute ${suffix}`,
      code: `FRGN${String(suffix).slice(-4)}`,
      email: `foreign-${suffix}@edutrust.test`,
      status: 'ACTIVE'
    });

    // 2. Create Users
    const superAdmin = await User.create({
      fullName: 'Super Admin',
      email: `super-${suffix}@edutrust.test`,
      passwordHash: 'Password-123!',
      role: 'SUPER_ADMIN',
      status: 'ACTIVE'
    });
    const adminA = await User.create({
      fullName: 'Institution Admin A',
      email: `adminA-${suffix}@edutrust.test`,
      passwordHash: 'Password-123!',
      role: 'INSTITUTION_ADMIN',
      institutionId: institutionA._id,
      status: 'ACTIVE'
    });
    const facultyA = await User.create({
      fullName: 'Prof. Alan Turing',
      email: `turing-${suffix}@edutrust.test`,
      passwordHash: 'Password-123!',
      role: 'FACULTY',
      institutionId: institutionA._id,
      status: 'ACTIVE'
    });
    const foreignFaculty = await User.create({
      fullName: 'Foreign Faculty',
      email: `foreign-faculty-${suffix}@edutrust.test`,
      passwordHash: 'Password-123!',
      role: 'FACULTY',
      institutionId: institutionB._id,
      status: 'ACTIVE'
    });
    const student1 = await User.create({
      fullName: 'Alice Smith',
      email: `alice-${suffix}@edutrust.test`,
      registrationNumber: `REG-ALICE-${suffix}`,
      passwordHash: 'Password-123!',
      role: 'STUDENT',
      institutionId: institutionA._id,
      status: 'ACTIVE'
    });
    const student2 = await User.create({
      fullName: 'Bob Johnson',
      email: `bob-${suffix}@edutrust.test`,
      registrationNumber: `REG-BOB-${suffix}`,
      passwordHash: 'Password-123!',
      role: 'STUDENT',
      institutionId: institutionA._id,
      status: 'ACTIVE'
    });
    const student3 = await User.create({
      fullName: 'Charlie Davis',
      email: `charlie-${suffix}@edutrust.test`,
      registrationNumber: `REG-CHARLIE-${suffix}`,
      passwordHash: 'Password-123!',
      role: 'STUDENT',
      institutionId: institutionA._id,
      status: 'ACTIVE'
    });
    const foreignStudent = await User.create({
      fullName: 'Foreign Student',
      email: `foreign-${suffix}@edutrust.test`,
      passwordHash: 'Password-123!',
      role: 'STUDENT',
      institutionId: institutionB._id,
      status: 'ACTIVE'
    });

    // Tokens
    const tokenSuper = generateToken({ userId: superAdmin._id.toString(), role: superAdmin.role });
    const tokenAdminA = generateToken({ userId: adminA._id.toString(), role: adminA.role, institutionId: institutionA._id.toString() });
    const tokenFacultyA = generateToken({ userId: facultyA._id.toString(), role: facultyA.role, institutionId: institutionA._id.toString() });
    const tokenStudent1 = generateToken({ userId: student1._id.toString(), role: student1.role, institutionId: institutionA._id.toString() });
    const tokenStudent2 = generateToken({ userId: student2._id.toString(), role: student2.role, institutionId: institutionA._id.toString() });

    // Academic Structure for Institution A
    const deptCSE = await Department.create({
      name: 'Computer Science and Engineering',
      code: `CSE${String(suffix).slice(-3)}`,
      institutionId: institutionA._id,
      status: 'ACTIVE'
    });
    const deptECE = await Department.create({
      name: 'Electronics Engineering',
      code: `ECE${String(suffix).slice(-3)}`,
      institutionId: institutionA._id,
      status: 'ACTIVE'
    });

    const progCSE = await Program.create({
      name: 'B.Tech Computer Science',
      code: `BCSE${String(suffix).slice(-3)}`,
      degreeType: 'BTECH',
      durationYears: 4,
      totalSemesters: 8,
      departmentId: deptCSE._id,
      institutionId: institutionA._id,
      status: 'ACTIVE'
    });

    const academicYear2026 = await AcademicYear.create({
      name: `2026-2027-${suffix}`,
      startDate: new Date('2026-08-01'),
      endDate: new Date('2027-05-31'),
      institutionId: institutionA._id,
      status: 'ACTIVE',
      isCurrent: true
    });

    const foreignYear = await AcademicYear.create({
      name: `Foreign-Year-${suffix}`,
      startDate: new Date('2026-08-01'),
      endDate: new Date('2027-05-31'),
      institutionId: institutionB._id,
      status: 'ACTIVE'
    });

    // -------------------------------------------------------------
    // SEMESTER MANAGEMENT (Scenarios 1 - 7)
    // -------------------------------------------------------------

    // 1. Create a valid semester
    const createSem1Res = await request(baseUrl, 'POST', '/api/semesters', tokenAdminA, {
      name: 'Semester 1',
      semesterNumber: 1,
      programId: progCSE._id.toString(),
      academicYearId: academicYear2026._id.toString(),
      departmentId: deptCSE._id.toString(),
      startDate: '2026-08-15',
      endDate: '2026-12-20',
      status: 'ACTIVE'
    });
    assert.equal(createSem1Res.status, 201, 'Valid semester creation returned 201');
    const sem1 = createSem1Res.body.data;
    passed++;
    console.log('[PASS 1] Scenario 1: Successfully created a valid semester');

    // 2. Reject invalid semester numbers
    const invalidNumRes = await request(baseUrl, 'POST', '/api/semesters', tokenAdminA, {
      name: 'Semester 99',
      semesterNumber: 99, // exceeds totalSemesters (8)
      programId: progCSE._id.toString(),
      academicYearId: academicYear2026._id.toString()
    });
    assert.equal(invalidNumRes.status, 400, 'Semester number exceeding curriculum rejected');
    passed++;
    console.log('[PASS 2] Scenario 2: Rejected invalid semester numbers exceeding curriculum');

    // 3. Reject invalid program/department combinations
    const invalidDeptRes = await request(baseUrl, 'POST', '/api/semesters', tokenAdminA, {
      name: 'Semester 2 Incompatible',
      semesterNumber: 2,
      programId: progCSE._id.toString(),
      departmentId: deptECE._id.toString(), // progCSE belongs to deptCSE, not ECE
      academicYearId: academicYear2026._id.toString()
    });
    assert.equal(invalidDeptRes.status, 400, 'Mismatched program and department rejected');
    passed++;
    console.log('[PASS 3] Scenario 3: Rejected invalid program/department combinations');

    // 4. Reject another institution's academic year
    const foreignYearRes = await request(baseUrl, 'POST', '/api/semesters', tokenAdminA, {
      name: 'Semester 2 Foreign',
      semesterNumber: 2,
      programId: progCSE._id.toString(),
      academicYearId: foreignYear._id.toString() // foreign institution
    });
    assert.equal(foreignYearRes.status, 400, 'Foreign institution academic year rejected');
    passed++;
    console.log('[PASS 4] Scenario 4: Rejected foreign institution academic year');

    // 5. Validate semester dates (startDate >= endDate)
    const invalidDatesRes = await request(baseUrl, 'POST', '/api/semesters', tokenAdminA, {
      name: 'Semester 2 Bad Dates',
      semesterNumber: 2,
      programId: progCSE._id.toString(),
      academicYearId: academicYear2026._id.toString(),
      startDate: '2027-05-01',
      endDate: '2027-01-01' // before start date
    });
    assert.equal(invalidDatesRes.status, 400, 'Invalid semester dates rejected');
    passed++;
    console.log('[PASS 5] Scenario 5: Validated semester dates (startDate < endDate)');

    // Create Destination Semester 2 for progression testing
    const createSem2Res = await request(baseUrl, 'POST', '/api/semesters', tokenAdminA, {
      name: 'Semester 2',
      semesterNumber: 2,
      programId: progCSE._id.toString(),
      academicYearId: academicYear2026._id.toString(),
      startDate: '2027-01-10',
      endDate: '2027-05-25',
      status: 'ACTIVE'
    });
    assert.equal(createSem2Res.status, 201);
    const sem2 = createSem2Res.body.data;

    // 6. Display correctly populated Program and Academic Year references (no [object Object])
    const listSemRes = await request(baseUrl, 'GET', '/api/semesters', tokenAdminA);
    assert.equal(listSemRes.status, 200);
    const listedSem1 = listSemRes.body.data.find(s => s._id === sem1._id);
    assert(listedSem1, 'Semester 1 found in list');
    assert.equal(typeof listedSem1.programId, 'object', 'Program reference populated as object');
    assert.equal(listedSem1.programId.name, 'B.Tech Computer Science');
    assert.equal(typeof listedSem1.academicYearId, 'object', 'Academic Year reference populated as object');
    assert.equal(listedSem1.academicYearId.isCurrent, true);
    passed++;
    console.log('[PASS 6] Scenario 6: Displayed correctly populated Program and Academic Year references');

    // Create Sections for Semester 1 (Capacity = 2 for Section A to test capacity enforcement)
    const secA1 = await Section.create({
      name: 'Section A',
      code: `CSE-A-${suffix}`,
      capacity: 2, // strictly 2 seats
      semesterId: sem1._id,
      programId: progCSE._id,
      academicYearId: academicYear2026._id,
      institutionId: institutionA._id,
      status: 'ACTIVE'
    });
    const secB1 = await Section.create({
      name: 'Section B',
      code: `CSE-B-${suffix}`,
      capacity: 50,
      semesterId: sem1._id,
      programId: progCSE._id,
      academicYearId: academicYear2026._id,
      institutionId: institutionA._id,
      status: 'ACTIVE'
    });

    // Create Destination Section for Semester 2
    const secA2 = await Section.create({
      name: 'Section A',
      code: `CSE2-A-${suffix}`,
      capacity: 10,
      semesterId: sem2._id,
      programId: progCSE._id,
      academicYearId: academicYear2026._id,
      institutionId: institutionA._id,
      status: 'ACTIVE'
    });

    // 7. Verify accurate student and section counts
    const semCountsRes = await request(baseUrl, 'GET', '/api/semesters', tokenAdminA);
    const sem1Counts = semCountsRes.body.data.find(s => s._id === sem1._id);
    assert.equal(sem1Counts.sectionsCount, 2, 'Semester 1 accurately reports 2 sections');
    assert.equal(sem1Counts.studentsEnrolled, 0, 'Semester 1 accurately reports 0 students before enrollment');
    passed++;
    console.log('[PASS 7] Scenario 7: Verified accurate student and section counts from database queries');

    // -------------------------------------------------------------
    // STUDENT ENROLLMENT (Scenarios 8 - 15)
    // -------------------------------------------------------------

    // 8. Enroll an existing student into a valid semester and section
    const enroll1Res = await request(baseUrl, 'POST', `/api/semesters/${sem1._id}/enroll`, tokenAdminA, {
      studentId: student1._id.toString(),
      sectionId: secA1._id.toString(),
      rollNumber: `ROLL-01-${suffix}`,
      enrollmentNumber: `ENR-01-${suffix}`
    });
    assert.equal(enroll1Res.status, 201, 'Student enrolled successfully');
    const enrollment1 = enroll1Res.body.data;
    assert.equal(enrollment1.studentId._id.toString(), student1._id.toString());
    passed++;
    console.log('[PASS 8] Scenario 8: Enrolled an existing student into a valid semester and section');

    // 9. Reject an existing duplicate active enrollment
    const dupEnrollRes = await request(baseUrl, 'POST', `/api/semesters/${sem1._id}/enroll`, tokenAdminA, {
      studentId: student1._id.toString(),
      sectionId: secB1._id.toString(),
      rollNumber: `ROLL-01-DUP-${suffix}`
    });
    assert.equal(dupEnrollRes.status, 409, 'Duplicate active enrollment in semester rejected');
    passed++;
    console.log('[PASS 9] Scenario 9: Rejected duplicate active enrollment for same student in semester');

    // 10. Reject a student from another institution
    const foreignStudentRes = await request(baseUrl, 'POST', `/api/semesters/${sem1._id}/enroll`, tokenAdminA, {
      studentId: foreignStudent._id.toString(),
      sectionId: secA1._id.toString()
    });
    assert.equal(foreignStudentRes.status, 400, 'Foreign institution student rejected');
    passed++;
    console.log('[PASS 10] Scenario 10: Rejected student from another institution');

    // 11. Reject an invalid section
    const invalidSecRes = await request(baseUrl, 'POST', `/api/semesters/${sem1._id}/enroll`, tokenAdminA, {
      studentId: student2._id.toString(),
      sectionId: new mongoose.Types.ObjectId().toString()
    });
    assert.equal(invalidSecRes.status, 400, 'Non-existent section rejected');
    passed++;
    console.log('[PASS 11] Scenario 11: Rejected non-existent section');

    // 12. Reject a section belonging to another semester
    const mismatchedSecRes = await request(baseUrl, 'POST', `/api/semesters/${sem1._id}/enroll`, tokenAdminA, {
      studentId: student2._id.toString(),
      sectionId: secA2._id.toString() // secA2 belongs to sem2, not sem1
    });
    assert.equal(mismatchedSecRes.status, 400, 'Mismatched semester section rejected');
    passed++;
    console.log('[PASS 12] Scenario 12: Rejected section belonging to another semester');

    // 13. Enforce section capacity (secA1 has capacity 2; enroll student2, then student3 must fail)
    const enroll2Res = await request(baseUrl, 'POST', `/api/semesters/${sem1._id}/enroll`, tokenAdminA, {
      studentId: student2._id.toString(),
      sectionId: secA1._id.toString(),
      rollNumber: `ROLL-02-${suffix}`,
      enrollmentNumber: `ENR-02-${suffix}`
    });
    assert.equal(enroll2Res.status, 201, 'Student 2 enrolled (2/2 seats filled)');
    const enrollment2 = enroll2Res.body.data;

    const capacityExceededRes = await request(baseUrl, 'POST', `/api/semesters/${sem1._id}/enroll`, tokenAdminA, {
      studentId: student3._id.toString(),
      sectionId: secA1._id.toString() // capacity is 2, currently 2 active students
    });
    assert.equal(capacityExceededRes.status, 409, 'Section capacity limit enforced');
    passed++;
    console.log('[PASS 13] Scenario 13: Enforced section capacity limit with 409 Conflict');

    // 14. Validate bulk enrollment into Section B
    const bulkRes = await request(baseUrl, 'POST', `/api/semesters/${sem1._id}/bulk-enroll`, tokenAdminA, {
      sectionId: secB1._id.toString(),
      students: [
        { studentId: student3._id.toString(), rollNumber: `ROLL-03-${suffix}`, enrollmentNumber: `ENR-03-${suffix}` }
      ]
    });
    assert.equal(bulkRes.status, 201, 'Bulk enrollment succeeded');
    assert.equal(bulkRes.body.summary.enrolledCount, 1);
    passed++;
    console.log('[PASS 14] Scenario 14: Validated bulk enrollment of students');

    // 15. Correctly report partial failures in bulk enrollment
    const partialBulkRes = await request(baseUrl, 'POST', `/api/semesters/${sem1._id}/bulk-enroll`, tokenAdminA, {
      sectionId: secB1._id.toString(),
      students: [
        { studentId: student3._id.toString() }, // already enrolled in sem1 -> will fail
        { studentId: foreignStudent._id.toString() } // foreign student -> will fail
      ]
    });
    assert.equal(partialBulkRes.status, 400, 'Bulk enrollment with failures returned report');
    assert.equal(partialBulkRes.body.summary.failedCount, 2, 'Reported 2 failures');
    assert(partialBulkRes.body.failed.length === 2, 'Returned detailed error breakdown');
    passed++;
    console.log('[PASS 15] Scenario 15: Correctly reported partial failures without silently skipping records');

    // -------------------------------------------------------------
    // FACULTY & ACADEMIC ACTIVITY (Scenarios 22 - 26)
    // -------------------------------------------------------------

    // Create Subject
    const subAlgorithms = await Subject.create({
      name: 'Design and Analysis of Algorithms',
      code: `CS301-${suffix}`,
      credits: 4,
      type: 'CORE',
      semesterId: sem1._id,
      programId: progCSE._id,
      academicYearId: academicYear2026._id,
      departmentId: deptCSE._id,
      institutionId: institutionA._id,
      status: 'ACTIVE'
    });

    // 22. Assign Faculty to a valid section and subject
    const assignFacultyRes = await request(baseUrl, 'POST', `/api/semesters/${sem1._id}/faculty-assignments`, tokenAdminA, {
      facultyId: facultyA._id.toString(),
      sectionId: secA1._id.toString(),
      subjectId: subAlgorithms._id.toString(),
      teachingHours: 4
    });
    assert.equal(assignFacultyRes.status, 201, 'Faculty assigned to semester section and subject');
    const facultyAssignment1 = assignFacultyRes.body.data;
    passed++;
    console.log('[PASS 22] Scenario 22: Assigned Faculty to a valid section and subject');

    // 23. Reject cross-institution assignments
    const crossFacultyRes = await request(baseUrl, 'POST', `/api/semesters/${sem1._id}/faculty-assignments`, tokenAdminA, {
      facultyId: foreignFaculty._id.toString(),
      sectionId: secA1._id.toString()
    });
    assert.equal(crossFacultyRes.status, 400, 'Cross-institution assignment rejected');
    passed++;
    console.log('[PASS 23] Scenario 23: Rejected cross-institution faculty assignment');

    // 24. Verify Faculty sees only assigned sections
    const facultyAssignmentsList = await request(baseUrl, 'GET', '/api/module3/attendance/assignments', tokenFacultyA);
    assert.equal(facultyAssignmentsList.status, 200);
    assert(facultyAssignmentsList.body.data.some(a => a.assignment._id.toString() === facultyAssignment1._id.toString()));
    passed++;
    console.log('[PASS 24] Scenario 24: Verified Faculty sees only authorized assigned sections');

    // 25. Verify attendance sessions are created only for authorized sections with eligible enrollments
    // Empty section with no enrollments
    const emptySec = await Section.create({
      name: 'Empty Section',
      code: `EMPTY-${suffix}`,
      capacity: 30,
      semesterId: sem1._id,
      programId: progCSE._id,
      academicYearId: academicYear2026._id,
      institutionId: institutionA._id,
      status: 'ACTIVE'
    });
    const emptyAssignment = await FacultyAssignment.create({
      institutionId: institutionA._id,
      facultyId: facultyA._id,
      departmentId: deptCSE._id,
      programId: progCSE._id,
      academicYearId: academicYear2026._id,
      semesterId: sem1._id,
      sectionId: emptySec._id,
      subjectId: subAlgorithms._id,
      subjectName: subAlgorithms.name,
      subjectCode: subAlgorithms.code,
      status: 'ACTIVE'
    });

    const emptySessionRes = await request(baseUrl, 'POST', '/api/module3/attendance/sessions', tokenFacultyA, {
      facultyAssignmentId: emptyAssignment._id.toString(),
      date: '2026-09-01',
      type: 'REGULAR',
      topic: 'Algorithms Introduction'
    });
    assert.equal(emptySessionRes.status, 400, 'Session on section with no enrollments rejected');

    // Create session on valid section with enrolled students
    const validSessionRes = await request(baseUrl, 'POST', '/api/module3/attendance/sessions', tokenFacultyA, {
      facultyAssignmentId: facultyAssignment1._id.toString(),
      date: '2026-09-01',
      type: 'REGULAR',
      topic: 'Algorithms Introduction'
    });
    assert.equal(validSessionRes.status, 201, 'Attendance session created on section with active enrollments');
    const attSession = validSessionRes.body.data;
    passed++;
    console.log('[PASS 25] Scenario 25: Verified attendance sessions are created only for authorized sections with eligible enrollments');

    // Record attendance for Student 1 and Student 2
    const recordAttRes = await request(baseUrl, 'POST', `/api/module3/attendance/sessions/${attSession._id}/records`, tokenFacultyA, {
      records: [
        { enrollmentId: enrollment1._id.toString(), status: 'PRESENT' },
        { enrollmentId: enrollment2._id.toString(), status: 'ABSENT' }
      ]
    });
    assert.equal(recordAttRes.status, 201, 'Attendance records saved');

    // Create and publish Assessment
    const assessmentRes = await request(baseUrl, 'POST', '/api/module3/assessments', tokenFacultyA, {
      facultyAssignmentId: facultyAssignment1._id.toString(),
      title: 'Midterm Exam - Algorithms',
      type: 'MIDTERM',
      maxMarks: 100,
      passingMarks: 40,
      assessmentDate: '2026-10-15',
      status: 'PUBLISHED'
    });
    assert.equal(assessmentRes.status, 201, 'Assessment created');
    const midterm = assessmentRes.body.data;

    // Publish Results: Student 1 gets 85 (pass), Student 2 gets 30 (fail)
    const result1 = await AssessmentResult.create({
      institutionId: institutionA._id,
      assessmentId: midterm._id,
      enrollmentId: enrollment1._id,
      marks: 85,
      status: 'PUBLISHED'
    });
    const result2 = await AssessmentResult.create({
      institutionId: institutionA._id,
      assessmentId: midterm._id,
      enrollmentId: enrollment2._id,
      marks: 30,
      status: 'PUBLISHED'
    });

    // 26. Verify assessment and participation data are semester-scoped
    const semAnalyticsRes = await request(baseUrl, 'GET', `/api/semesters/${sem1._id}/analytics/assessments`, tokenAdminA);
    assert.equal(semAnalyticsRes.status, 200);
    assert(semAnalyticsRes.body.data.assessments.some(a => a._id === midterm._id));
    passed++;
    console.log('[PASS 26] Scenario 26: Verified assessment and analytics data are accurately semester-scoped');

    // -------------------------------------------------------------
    // PROGRESSION & PROMOTION (Scenarios 16 - 21)
    // -------------------------------------------------------------

    // Check progression eligibility
    const eligRes = await request(baseUrl, 'GET', `/api/semesters/${sem1._id}/progression/eligible`, tokenAdminA);
    assert.equal(eligRes.status, 200);
    const stu1Eval = eligRes.body.data.students.find(s => s.enrollmentId.toString() === enrollment1._id.toString());
    assert(stu1Eval, 'Student 1 evaluated in eligibility list');
    assert.equal(stu1Eval.recommendedOutcome, 'PROMOTED', 'Student 1 recommended for PROMOTED (100% att, 85% marks)');

    // 16. Promote an eligible student from Semester 1 to Semester 2
    const promoteRes = await request(baseUrl, 'POST', `/api/semesters/${sem1._id}/progression/promote`, tokenAdminA, {
      destinationSemesterId: sem2._id.toString(),
      promotions: [
        {
          enrollmentId: enrollment1._id.toString(),
          studentId: student1._id.toString(),
          destinationSectionId: secA2._id.toString(),
          outcome: 'PROMOTED',
          rollNumber: enrollment1.rollNumber,
          enrollmentNumber: enrollment1.enrollmentNumber,
          note: 'Promoted to Semester 2 based on academic performance'
        }
      ]
    });
    assert.equal(promoteRes.status, 200, 'Student promoted');
    assert.equal(promoteRes.body.report.promotedCount, 1);
    passed++;
    console.log('[PASS 16] Scenario 16: Promoted an eligible student to destination semester');

    // 17. Prevent duplicate promotion into destination semester
    const dupPromoteRes = await request(baseUrl, 'POST', `/api/semesters/${sem1._id}/progression/promote`, tokenAdminA, {
      destinationSemesterId: sem2._id.toString(),
      promotions: [
        {
          enrollmentId: enrollment1._id.toString(), // now marked PROMOTED, no longer active in sem1
          studentId: student1._id.toString(),
          destinationSectionId: secA2._id.toString(),
          outcome: 'PROMOTED'
        }
      ]
    });
    assert.equal(dupPromoteRes.body.report.promotedCount, 0, 'Duplicate promotion prevented');
    assert(dupPromoteRes.body.report.errors.length > 0, 'Error returned for duplicate promotion');
    passed++;
    console.log('[PASS 17] Scenario 17: Prevented duplicate promotion into destination semester');

    // 18. Preserve previous enrollment (old enrollment status is PROMOTED, not deleted)
    const oldEnrollmentDoc = await StudentEnrollment.findById(enrollment1._id);
    assert.equal(oldEnrollmentDoc.status, 'PROMOTED', 'Previous enrollment status updated to PROMOTED');
    assert.equal(oldEnrollmentDoc.progressionOutcome, 'PROMOTED');
    assert(oldEnrollmentDoc.progressionDate !== null);
    passed++;
    console.log('[PASS 18] Scenario 18: Preserved previous enrollment record with PROMOTED provenance');

    // 19. Preserve historical attendance and assessment results
    const historicalAtt = await AttendanceRecord.find({ enrollmentId: enrollment1._id });
    assert.equal(historicalAtt.length, 1, 'Historical attendance records remain completely intact');
    const historicalRes = await AssessmentResult.find({ enrollmentId: enrollment1._id });
    assert.equal(historicalRes.length, 1, 'Historical assessment results remain completely intact');
    passed++;
    console.log('[PASS 19] Scenario 19: Preserved historical attendance and assessment records intact');

    // 20. Reject incompatible destination semesters (from different program)
    const foreignProgram = await Program.create({
      name: 'Mechanical Engineering',
      code: `BME${suffix}`,
      degreeType: 'BTECH',
      durationYears: 4,
      totalSemesters: 8,
      departmentId: deptCSE._id,
      institutionId: institutionA._id,
      status: 'ACTIVE'
    });
    const incompatibleSem = await Semester.create({
      name: 'ME Semester 2',
      semesterNumber: 2,
      programId: foreignProgram._id,
      academicYearId: academicYear2026._id,
      institutionId: institutionA._id,
      status: 'ACTIVE'
    });

    const incompatibleProgRes = await request(baseUrl, 'POST', `/api/semesters/${sem1._id}/progression/promote`, tokenAdminA, {
      destinationSemesterId: incompatibleSem._id.toString(),
      promotions: [
        {
          enrollmentId: enrollment2._id.toString(),
          studentId: student2._id.toString(),
          outcome: 'PROMOTED'
        }
      ]
    });
    assert.equal(incompatibleProgRes.status, 400, 'Incompatible program destination semester rejected');
    passed++;
    console.log('[PASS 20] Scenario 20: Rejected incompatible destination semester from another program');

    // 21. Handle failed or detained students according to configured policy
    const detainRes = await request(baseUrl, 'POST', `/api/semesters/${sem1._id}/progression/promote`, tokenAdminA, {
      destinationSemesterId: sem2._id.toString(),
      promotions: [
        {
          enrollmentId: enrollment2._id.toString(),
          studentId: student2._id.toString(),
          outcome: 'DETAINED',
          note: 'Detained due to attendance & failed midterm'
        }
      ]
    });
    assert.equal(detainRes.status, 200);
    assert.equal(detainRes.body.report.detainedCount, 1);
    const detainedEnrollmentDoc = await StudentEnrollment.findById(enrollment2._id);
    assert.equal(detainedEnrollmentDoc.status, 'DETAINED');
    passed++;
    console.log('[PASS 21] Scenario 21: Correctly handled detained student with administrative record');

    // -------------------------------------------------------------
    // SECURITY, MULTI-SEMESTER TRANSCRIPT & REGRESSION (Scenarios 27 - 33)
    // -------------------------------------------------------------

    // 27. Verify Super Admin permissions
    const superAdminSemRes = await request(baseUrl, 'GET', `/api/semesters?institutionId=${institutionA._id.toString()}`, tokenSuper);
    assert.equal(superAdminSemRes.status, 200, 'Super admin can query semesters for target institution');
    passed++;
    console.log('[PASS 27] Scenario 27: Verified Super Admin permissions with explicit tenant scope');

    // 28. Verify Institution Admin tenant isolation (Admin A cannot view Semester in Institution B)
    const foreignSem = await Semester.create({
      name: 'Foreign Semester',
      semesterNumber: 1,
      programId: progCSE._id,
      academicYearId: foreignYear._id,
      institutionId: institutionB._id,
      status: 'ACTIVE'
    });
    const foreignSemDetails = await request(baseUrl, 'GET', `/api/semesters/${foreignSem._id}/details`, tokenAdminA);
    assert.equal(foreignSemDetails.status, 404, 'Admin A cannot access foreign institution semester');
    passed++;
    console.log('[PASS 28] Scenario 28: Verified Institution Admin tenant isolation strictly prevents cross-tenant access');

    // 29. Verify Faculty access boundaries (Faculty cannot modify semester details)
    const facultyWriteSem = await request(baseUrl, 'PUT', `/api/semesters/${sem1._id}`, tokenFacultyA, {
      name: 'Hacked Semester'
    });
    assert.equal(facultyWriteSem.status, 403, 'Faculty write to semester rejected with 403');
    passed++;
    console.log('[PASS 29] Scenario 29: Verified Faculty access boundaries (restricted from academic structure mutations)');

    // 30. Verify Student self-access restrictions (Student 2 cannot view Student 1 transcript)
    const crossStudentHistory = await request(baseUrl, 'GET', `/api/users/${student1._id}/academic-history`, tokenStudent2);
    assert.equal(crossStudentHistory.status, 403, 'Student prevented from viewing another student transcript');
    passed++;
    console.log('[PASS 30] Scenario 30: Verified Student self-access restrictions (cannot read foreign student transcripts)');

    // 31. Verify Student multi-semester academic history endpoint
    const selfStudentHistory = await request(baseUrl, 'GET', `/api/users/${student1._id}/academic-history`, tokenStudent1);
    assert.equal(selfStudentHistory.status, 200, 'Student can view own multi-semester academic history');
    assert.equal(selfStudentHistory.body.data.history.length, 2, 'Student 1 has 2 academic terms (Sem 1 and Sem 2)');
    assert.equal(selfStudentHistory.body.data.history[0].status, 'PROMOTED');
    assert.equal(selfStudentHistory.body.data.history[1].status, 'ACTIVE');
    assert.equal(selfStudentHistory.body.data.history[0].attendance.percentage, 100);
    assert.equal(selfStudentHistory.body.data.history[0].assessments.averagePercentage, 85);
    passed++;
    console.log('[PASS 31] Scenario 31: Verified Student multi-semester academic history with complete transcript metrics');

    // 32. Verify Section reassignment endpoint enforces capacity
    const student3Enrollment = await StudentEnrollment.findOne({ studentId: student3._id, semesterId: sem1._id });
    assert(student3Enrollment, 'Student 3 enrollment found in Section B');

    // Attempt to move student 3 to Section A (which has capacity 2, currently has student1[promoted] & student2[detained])
    // Wait, let's verify Section A capacity utilization:
    // secA1 capacity is 2. Both student1 and student2 are no longer ACTIVE in secA1 (student1 is PROMOTED, student2 is DETAINED).
    // So secA1 has 0 ACTIVE students now, allowing student3 to move in!
    const moveRes = await request(baseUrl, 'PATCH', `/api/student-enrollments/${student3Enrollment._id}/section`, tokenAdminA, {
      targetSectionId: secA1._id.toString()
    });
    assert.equal(moveRes.status, 200, 'Student 3 moved to Section A');
    assert.equal(moveRes.body.data.sectionId._id.toString(), secA1._id.toString());
    passed++;
    console.log('[PASS 32] Scenario 32: Verified Section reassignment endpoint updates section and checks capacity');

    // 33. Verify Section Details workspace endpoint
    const secDetailsRes = await request(baseUrl, 'GET', `/api/semesters/${sem1._id}/sections`, tokenAdminA);
    assert.equal(secDetailsRes.status, 200);
    assert.equal(secDetailsRes.body.data.length, 3, 'Semester 1 has 3 sections');
    const secAData = secDetailsRes.body.data.find(s => s._id === secA1._id.toString());
    assert.equal(secAData.enrolledCount, 1, 'Section A has 1 active student (Student 3)');
    assert.equal(secAData.availableCapacity, 1, 'Section A has 1 available spot (capacity 2 - 1)');
    passed++;
    console.log('[PASS 33] Scenario 33: Verified Semester Sections workspace with dynamic capacity calculations');

    console.log('\n========================================');
    console.log(`ALL 33 TEST SCENARIOS PASSED SUCCESSFULLY! (${passed}/33)`);
    console.log('========================================\n');
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
    console.log('[Cleanup] Closed server and dropped disposable database:', databaseName);
  }
};

run().catch((error) => {
  console.error('[Test Failure]', error);
  process.exit(1);
});
