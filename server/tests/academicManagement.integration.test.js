import http from 'http';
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
import { generateToken } from '../utils/jwt.js';
import { connectDB } from '../config/db.js';

const databaseName = `edutrust_academic_management_${Date.now()}`;
const sourceUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/edutrust_module1';
const databaseUri = sourceUri.replace(/\/[^/?]+(\?.*)?$/, `/${databaseName}$1`);
process.env.MONGODB_URI = databaseUri;
process.env.JWT_SECRET = process.env.JWT_SECRET || 'academic-management-disposable-secret';

const request = (baseUrl, method, path, token, body) => new Promise((resolve, reject) => {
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
    res.on('end', () => resolve({ status: res.statusCode, body: data ? JSON.parse(data) : {} }));
  });
  req.on('error', reject);
  if (body) req.write(JSON.stringify(body));
  req.end();
});

const run = async () => {
  await connectDB();
  await Semester.init();
  const server = app.listen(0);
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  let passed = 0;
  const assert = (condition, name) => {
    if (!condition) throw new Error(`FAIL: ${name}`);
    console.log(`[PASS] ${name}`);
    passed += 1;
  };

  try {
    const institution = await Institution.create({ name: 'Academic Test Institution', code: `AMI${Date.now()}`, email: 'admin@academic.test', createdBy: new mongoose.Types.ObjectId(), status: 'ACTIVE' });
    const foreignInstitution = await Institution.create({ name: 'Foreign Institution', code: `FOR${Date.now()}`, email: 'admin@foreign.test', createdBy: new mongoose.Types.ObjectId(), status: 'ACTIVE' });
    const admin = await User.create({ fullName: 'Academic Admin', email: `admin-${Date.now()}@academic.test`, passwordHash: 'Password-123!', role: 'INSTITUTION_ADMIN', institutionId: institution._id, status: 'ACTIVE' });
    const token = generateToken({ userId: admin._id.toString(), role: admin.role, institutionId: institution._id.toString() });
    const department = await Department.create({ institutionId: institution._id, name: 'Computer Science', code: `CS${Date.now()}`, status: 'ACTIVE' });
    const foreignDepartment = await Department.create({ institutionId: foreignInstitution._id, name: 'Foreign CS', code: `FCS${Date.now()}`, status: 'ACTIVE' });
    const program = await Program.create({ institutionId: institution._id, departmentId: department._id, name: 'Computer Science', code: `CS${Date.now()}`, degreeType: 'BTECH', durationYears: 4, totalSemesters: 8, status: 'ACTIVE' });
    const foreignProgram = await Program.create({ institutionId: foreignInstitution._id, departmentId: foreignDepartment._id, name: 'Foreign Program', code: `FP${Date.now()}`, degreeType: 'BTECH', durationYears: 4, totalSemesters: 8, status: 'ACTIVE' });
    const year = await AcademicYear.create({ institutionId: institution._id, name: `2026-${Date.now()}`, startDate: '2026-07-01', endDate: '2027-06-30', status: 'ACTIVE' });
    const foreignYear = await AcademicYear.create({ institutionId: foreignInstitution._id, name: `Foreign-${Date.now()}`, startDate: '2026-07-01', endDate: '2027-06-30', status: 'ACTIVE' });

    const programs = await request(baseUrl, 'GET', '/api/programs?limit=100', token);
    const years = await request(baseUrl, 'GET', '/api/academic-years?limit=100', token);
    assert(programs.status === 200 && programs.body.data.some((item) => item._id === program._id.toString()), 'Semester workflow retrieves institution programs');
    assert(years.status === 200 && years.body.data.some((item) => item._id === year._id.toString()), 'Semester workflow retrieves institution academic years');

    const semesterPayload = { name: 'Semester 1', semesterNumber: 1, programId: program._id, academicYearId: year._id };
    const semesterResponse = await request(baseUrl, 'POST', '/api/semesters', token, semesterPayload);
    assert(semesterResponse.status === 201, 'Semester is created with selected references');
    const savedSemester = await Semester.findById(semesterResponse.body.data._id).lean();
    assert(savedSemester.programId.toString() === program._id.toString() && savedSemester.academicYearId.toString() === year._id.toString(), 'Semester stores the selected program and academic year');
    assert((await request(baseUrl, 'POST', '/api/semesters', token, semesterPayload)).status === 409, 'Duplicate semester is rejected');
    assert((await request(baseUrl, 'POST', '/api/semesters', token, { ...semesterPayload, programId: foreignProgram._id, academicYearId: foreignYear._id })).status === 400, 'Cross-institution semester references are rejected');

    const section = await Section.create({ institutionId: institution._id, programId: program._id, academicYearId: year._id, semesterId: savedSemester._id, name: 'Section A', code: `CS-A-${Date.now()}`, capacity: 1, status: 'ACTIVE' });
    const subject = await Subject.create({ institutionId: institution._id, departmentId: department._id, programId: program._id, academicYearId: year._id, semesterId: savedSemester._id, name: 'Databases', code: `DB${Date.now()}`, credits: 3, type: 'CORE', status: 'ACTIVE' });
    const facultyResponse = await request(baseUrl, 'POST', '/api/users/faculty', token, { fullName: 'Registered Faculty', email: `faculty-${Date.now()}@academic.test`, password: 'Password-123!', departmentId: department._id });
    assert(facultyResponse.status === 201, 'Faculty registration API creates the faculty user');
    const facultyId = facultyResponse.body.data._id;
    const facultyList = await request(baseUrl, 'GET', '/api/users?role=FACULTY&status=ACTIVE&limit=100', token);
    assert(facultyList.status === 200 && facultyList.body.data.users.some((item) => item._id === facultyId), 'Registered faculty appears in eligible faculty lookup');
    const assignmentPayload = { facultyId, departmentId: department._id, programId: program._id, academicYearId: year._id, semesterId: savedSemester._id, sectionId: section._id, subjectId: subject._id, subjectName: subject.name, subjectCode: subject.code };
    const assignmentResponse = await request(baseUrl, 'POST', '/api/faculty-assignments', token, assignmentPayload);
    assert(assignmentResponse.status === 201, 'Faculty assignment uses the existing faculty reference');
    const assignment = await FacultyAssignment.findById(assignmentResponse.body.data._id).lean();
    assert(assignment.facultyId.toString() === facultyId && await User.countDocuments({ _id: facultyId }) === 1, 'Faculty assignment does not create a duplicate user');
    assert((await request(baseUrl, 'POST', '/api/faculty-assignments', token, assignmentPayload)).status === 409, 'Duplicate active faculty assignment is rejected');
    await User.findByIdAndUpdate(facultyId, { status: 'INACTIVE' });
    assert((await request(baseUrl, 'POST', '/api/faculty-assignments', token, { ...assignmentPayload, subjectId: null, subjectName: 'Other', subjectCode: 'OTHER' })).status === 400, 'Inactive faculty cannot be assigned');

    const studentResponse = await request(baseUrl, 'POST', '/api/users/student', token, { fullName: 'Registered Student', email: `student-${Date.now()}@academic.test`, password: 'Password-123!', departmentId: department._id, registrationNumber: `REG-${Date.now()}` });
    assert(studentResponse.status === 201, 'Student registration API creates the student user');
    const studentId = studentResponse.body.data._id;
    const studentList = await request(baseUrl, 'GET', '/api/users?role=STUDENT&status=ACTIVE&limit=100', token);
    assert(studentList.status === 200 && studentList.body.data.users.some((item) => item._id === studentId), 'Registered student appears in eligible student lookup');
    const enrollmentPayload = { studentId, departmentId: department._id, programId: program._id, academicYearId: year._id, semesterId: savedSemester._id, sectionId: section._id, rollNumber: `ROLL-${Date.now()}`, enrollmentNumber: `ENR-${Date.now()}` };
    const enrollmentResponse = await request(baseUrl, 'POST', '/api/student-enrollments', token, enrollmentPayload);
    assert(enrollmentResponse.status === 201, 'Student enrollment uses the existing student reference');
    const enrollment = await StudentEnrollment.findById(enrollmentResponse.body.data._id).lean();
    assert(enrollment.studentId.toString() === studentId && await User.countDocuments({ _id: studentId }) === 1, 'Student enrollment does not create a duplicate user');
    assert((await request(baseUrl, 'POST', '/api/student-enrollments', token, { ...enrollmentPayload, rollNumber: 'OTHER', enrollmentNumber: 'OTHER' })).status === 409, 'Duplicate active enrollment is rejected');
    assert((await request(baseUrl, 'POST', '/api/student-enrollments', token, { ...enrollmentPayload, studentId: admin._id, rollNumber: 'ADMIN', enrollmentNumber: 'ADMIN' })).status === 400, 'Non-student enrollment is rejected');
    assert((await request(baseUrl, 'POST', '/api/student-enrollments', token, { ...enrollmentPayload, studentId: new mongoose.Types.ObjectId(), rollNumber: 'MISSING', enrollmentNumber: 'MISSING' })).status === 400, 'Unknown student enrollment is rejected');
    assert((await request(baseUrl, 'POST', '/api/student-enrollments', token, { ...enrollmentPayload, sectionId: new mongoose.Types.ObjectId(), rollNumber: 'SCOPE', enrollmentNumber: 'SCOPE' })).status === 400, 'Invalid section academic scope is rejected');
    const secondStudent = await User.create({ fullName: 'Second Student', email: `student-second-${Date.now()}@academic.test`, passwordHash: 'Password-123!', role: 'STUDENT', institutionId: institution._id, departmentId: department._id, status: 'ACTIVE' });
    assert((await request(baseUrl, 'POST', '/api/student-enrollments', token, { ...enrollmentPayload, studentId: secondStudent._id, rollNumber: 'FULL', enrollmentNumber: 'FULL' })).status === 409, 'Section capacity is enforced');
    assert((await request(baseUrl, 'GET', `/api/programs/${foreignProgram._id}`, token)).status === 404, 'Cross-institution academic records are hidden');

    console.log(`Academic management integration tests passed: ${passed}`);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
};

run().catch((error) => { console.error(error); process.exitCode = 1; });
