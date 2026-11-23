import { spawnSync } from 'node:child_process';
import mongoose from 'mongoose';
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

const suite = process.argv[2];
const testFiles = {
  attendance: 'module3Attendance.test.js',
  assessments: 'module3Assessments.test.js',
  security: 'multiTenancy.test.js'
};
if (!testFiles[suite]) throw new Error('Usage: node tests/runDisposableLegacy.js <attendance|assessments|security>');

const sourceUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/edutrust_module1';
const databaseName = `edutrust_${suite}_disposable_${Date.now()}`;
const databaseUri = sourceUri.replace(/\/[^/?]+(\?.*)?$/, `/${databaseName}$1`);
process.env.MONGODB_URI = databaseUri;
process.env.JWT_SECRET = process.env.JWT_SECRET || `legacy-disposable-secret-${Date.now()}`;

const suffix = Date.now().toString();
const password = 'Disposable-Regression-2026!';

await mongoose.connect(databaseUri);

try {
  const abc = await Institution.create({ name: 'ABC University', code: 'ABC001', email: `abc-${suffix}@test.invalid` });
  const xyz = await Institution.create({ name: 'XYZ Institute', code: 'XYZ002', email: `xyz-${suffix}@test.invalid` });
  const abcDepartment = await Department.create({ institutionId: abc._id, name: 'Computer Science', code: 'CSE' });
  const abcOtherDepartment = await Department.create({ institutionId: abc._id, name: 'Electronics', code: 'ECE' });
  const xyzDepartment = await Department.create({ institutionId: xyz._id, name: 'Computer Science', code: 'CSE' });
  const abcProgram = await Program.create({ institutionId: abc._id, departmentId: abcDepartment._id, name: 'B.Tech CSE', code: 'BT-CSE', degreeType: 'BTECH', durationYears: 4, totalSemesters: 8 });
  const xyzProgram = await Program.create({ institutionId: xyz._id, departmentId: xyzDepartment._id, name: 'B.Tech CSE', code: 'BT-CSE', degreeType: 'BTECH', durationYears: 4, totalSemesters: 8 });
  const abcYear = await AcademicYear.create({ institutionId: abc._id, name: '2026-27', startDate: '2026-07-01', endDate: '2027-06-30' });
  const xyzYear = await AcademicYear.create({ institutionId: xyz._id, name: '2026-27', startDate: '2026-07-01', endDate: '2027-06-30' });
  const abcSemester = await Semester.create({ institutionId: abc._id, programId: abcProgram._id, academicYearId: abcYear._id, semesterNumber: 1, name: 'Semester 1' });
  const xyzSemester = await Semester.create({ institutionId: xyz._id, programId: xyzProgram._id, academicYearId: xyzYear._id, semesterNumber: 1, name: 'Semester 1' });
  const abcSection = await Section.create({ institutionId: abc._id, programId: abcProgram._id, academicYearId: abcYear._id, semesterId: abcSemester._id, name: 'Section A', code: 'CSE-1-A', capacity: 30 });
  const xyzSection = await Section.create({ institutionId: xyz._id, programId: xyzProgram._id, academicYearId: xyzYear._id, semesterId: xyzSemester._id, name: 'Section A', code: 'CSE-1-A', capacity: 30 });
  const abcSubject = await Subject.create({ institutionId: abc._id, departmentId: abcDepartment._id, programId: abcProgram._id, academicYearId: abcYear._id, semesterId: abcSemester._id, name: 'Programming', code: 'PF101', credits: 3, type: 'CORE' });

  const users = await User.create([
    { fullName: 'Admin ABC', email: 'admin@abc.edu', passwordHash: password, role: 'INSTITUTION_ADMIN', institutionId: abc._id, status: 'ACTIVE' },
    { fullName: 'Admin XYZ', email: 'admin@xyz.edu', passwordHash: password, role: 'INSTITUTION_ADMIN', institutionId: xyz._id, status: 'ACTIVE' },
    { fullName: 'Dr. Alan Turing', email: 'alan@abc.edu', passwordHash: password, role: 'FACULTY', institutionId: abc._id, departmentId: abcDepartment._id, status: 'ACTIVE' },
    { fullName: 'Prof. Donald Knuth', email: 'knuth@xyz.edu', passwordHash: password, role: 'FACULTY', institutionId: xyz._id, departmentId: xyzDepartment._id, status: 'ACTIVE' },
    { fullName: 'Alice Smith', email: 'alice@abc.edu', passwordHash: password, role: 'STUDENT', institutionId: abc._id, departmentId: abcDepartment._id, status: 'ACTIVE' },
    { fullName: 'Bob Jones', email: 'bob@abc.edu', passwordHash: password, role: 'STUDENT', institutionId: abc._id, departmentId: abcDepartment._id, status: 'ACTIVE' },
    { fullName: 'Frank Wright', email: 'frank@xyz.edu', passwordHash: password, role: 'STUDENT', institutionId: xyz._id, departmentId: xyzDepartment._id, status: 'ACTIVE' }
  ]);
  const faculty = users.find((user) => user.email === 'alan@abc.edu');
  const student = users.find((user) => user.email === 'alice@abc.edu');
  const assignment = await FacultyAssignment.create({ institutionId: abc._id, facultyId: faculty._id, departmentId: abcDepartment._id, programId: abcProgram._id, academicYearId: abcYear._id, semesterId: abcSemester._id, sectionId: abcSection._id, subjectId: abcSubject._id, subjectName: abcSubject.name, subjectCode: abcSubject.code, teachingHours: 3 });
  await StudentEnrollment.create({ institutionId: abc._id, studentId: student._id, departmentId: abcDepartment._id, programId: abcProgram._id, academicYearId: abcYear._id, semesterId: abcSemester._id, sectionId: abcSection._id, rollNumber: `ROLL-${suffix}`, enrollmentNumber: `ENR-${suffix}` });
  if (suite === 'security') {
    await Department.create({ institutionId: xyz._id, name: 'Business', code: 'BBA' });
    void abcOtherDepartment;
    void xyzSection;
  }
  await mongoose.disconnect();

  const result = spawnSync(process.execPath, [`tests/${testFiles[suite]}`], {
    cwd: process.cwd(),
    env: { ...process.env, MONGODB_URI: databaseUri },
    stdio: 'inherit'
  });
  process.exitCode = result.status ?? 1;
} finally {
  if (mongoose.connection.readyState === 1) await mongoose.connection.dropDatabase();
  if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
  console.log(`[Disposable regression] Cleaned database ${databaseName}`);
}
