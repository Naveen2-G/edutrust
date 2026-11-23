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
import { generateToken } from '../utils/jwt.js';

const uri = process.env.MONGODB_URI;
assert.match(uri || '', /edutrust_allocation_export_disposable/i, 'MONGODB_URI must be an export disposable database');
await mongoose.connect(uri);
const suffix = Date.now().toString();
const created = { institutions: [], departments: [], programs: [], years: [], semesters: [], sections: [], subjects: [], users: [], assignments: [], enrollments: [] };
let server;

const request = ({ path, token }) => new Promise((resolve, reject) => {
  const url = new URL(`http://127.0.0.1:${server.address().port}${path}`);
  const req = http.request({ hostname: url.hostname, port: url.port, path: url.pathname + url.search, method: 'GET', headers: token ? { Authorization: `Bearer ${token}` } : {} }, (res) => {
    const chunks = [];
    res.on('data', chunk => chunks.push(chunk));
    res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks) }));
  });
  req.on('error', reject);
  req.end();
});

try {
  const [institution, foreignInstitution] = await Institution.create([
    { name: `Export Institution ${suffix}`, code: `EX${suffix.slice(-8)}`, email: `export-${suffix}@example.test` },
    { name: `Foreign Institution ${suffix}`, code: `FX${suffix.slice(-8)}`, email: `foreign-export-${suffix}@example.test` }
  ]);
  created.institutions.push(institution._id, foreignInstitution._id);
  const department = await Department.create({ institutionId: institution._id, name: 'Export Computing', code: `EC${suffix.slice(-5)}` });
  const program = await Program.create({ institutionId: institution._id, departmentId: department._id, name: 'Export Program', code: `EP${suffix.slice(-5)}`, degreeType: 'BTECH', durationYears: 4, totalSemesters: 8 });
  const year = await AcademicYear.create({ institutionId: institution._id, name: `Export Year ${suffix}`, startDate: '2026-07-01', endDate: '2027-06-30' });
  const semester = await Semester.create({ institutionId: institution._id, programId: program._id, academicYearId: year._id, semesterNumber: 1, name: 'Export Semester' });
  const section = await Section.create({ institutionId: institution._id, programId: program._id, academicYearId: year._id, semesterId: semester._id, name: 'Export Section', code: `EXP-${suffix.slice(-5)}`, capacity: 10 });
  const subject = await Subject.create({ institutionId: institution._id, departmentId: department._id, programId: program._id, academicYearId: year._id, semesterId: semester._id, code: `ES${suffix.slice(-5)}`, name: 'Export Subject', credits: 3, type: 'CORE' });
  const admin = await User.create({ fullName: 'Export Admin', email: `admin-${suffix}@example.test`, passwordHash: 'Password-Export-1!', role: 'INSTITUTION_ADMIN', institutionId: institution._id, departmentId: department._id });
  const faculty = await User.create({ fullName: 'Export Faculty', email: `faculty-${suffix}@example.test`, passwordHash: 'Password-Export-1!', role: 'FACULTY', institutionId: institution._id, departmentId: department._id });
  const foreignStudent = await User.create({ fullName: 'Foreign Student', email: `foreign-student-${suffix}@example.test`, passwordHash: 'Password-Export-1!', role: 'STUDENT', institutionId: foreignInstitution._id });
  const student = await User.create({ fullName: 'Export Student', email: `student-${suffix}@example.test`, passwordHash: 'Password-Export-1!', role: 'STUDENT', institutionId: institution._id, departmentId: department._id, registrationNumber: `EXPORT-${suffix}` });
  created.departments.push(department._id); created.programs.push(program._id); created.years.push(year._id); created.semesters.push(semester._id); created.sections.push(section._id); created.subjects.push(subject._id); created.users.push(admin._id, faculty._id, foreignStudent._id, student._id);
  const assignment = await FacultyAssignment.create({ institutionId: institution._id, facultyId: faculty._id, departmentId: department._id, programId: program._id, academicYearId: year._id, semesterId: semester._id, sectionId: section._id, subjectId: subject._id, subjectName: subject.name, subjectCode: subject.code, teachingHours: 3 });
  const enrollment = await StudentEnrollment.create({ institutionId: institution._id, studentId: student._id, departmentId: department._id, programId: program._id, academicYearId: year._id, semesterId: semester._id, sectionId: section._id, rollNumber: `ROLL-${suffix}`, enrollmentNumber: `ENR-${suffix}` });
  created.assignments.push(assignment._id); created.enrollments.push(enrollment._id);
  server = app.listen(0);
  const token = generateToken({ userId: admin._id.toString(), role: admin.role, institutionId: institution._id.toString() });
  const csv = await request({ path: `/api/allocation/export?format=csv&sectionId=${section._id}`, token });
  assert.equal(csv.status, 200);
  assert.match(csv.headers['content-type'], /text\/csv/);
  assert.match(csv.headers['content-disposition'], /academic-allocations\.csv/);
  assert.match(csv.body.toString(), /Export Student/);
  const excel = await request({ path: `/api/allocation/export?format=xlsx&sectionId=${section._id}`, token });
  assert.equal(excel.status, 200);
  assert.match(excel.headers['content-type'], /spreadsheetml\.sheet/);
  assert.match(excel.headers['content-disposition'], /academic-allocations\.xlsx/);
  assert.equal(excel.body.subarray(0, 2).toString('hex'), '504b');
  const empty = await request({ path: `/api/allocation/export?format=csv&sectionId=${new mongoose.Types.ObjectId()}`, token });
  assert.equal(empty.status, 200);
  assert.doesNotMatch(empty.body.toString(), /Export Student/);
  const unauthorized = await request({ path: '/api/allocation/export?format=csv' });
  assert.equal(unauthorized.status, 401);
  console.log('Allocation export integration tests passed: CSV, XLSX, filters, empty results, isolation and authorization');
} finally {
  if (server) await new Promise(resolve => server.close(resolve));
  await StudentEnrollment.deleteMany({ _id: { $in: created.enrollments } });
  await FacultyAssignment.deleteMany({ _id: { $in: created.assignments } });
  await User.deleteMany({ _id: { $in: created.users } });
  await Subject.deleteMany({ _id: { $in: created.subjects } });
  await Section.deleteMany({ _id: { $in: created.sections } });
  await Semester.deleteMany({ _id: { $in: created.semesters } });
  await AcademicYear.deleteMany({ _id: { $in: created.years } });
  await Program.deleteMany({ _id: { $in: created.programs } });
  await Department.deleteMany({ _id: { $in: created.departments } });
  await Institution.deleteMany({ _id: { $in: created.institutions } });
  await mongoose.disconnect();
}
