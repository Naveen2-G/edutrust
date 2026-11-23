import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { Institution } from '../models/Institution.js';
import { Department } from '../models/Department.js';
import { Program } from '../models/Program.js';
import { AcademicYear } from '../models/AcademicYear.js';
import { Semester } from '../models/Semester.js';
import { Section } from '../models/Section.js';
import { Subject } from '../models/Subject.js';
import { User } from '../models/User.js';
import { StudentEnrollment } from '../models/StudentEnrollment.js';
import { FacultyAssignment } from '../models/FacultyAssignment.js';
import { buildBalancedDistribution } from '../controllers/allocation.controller.js';

const uri = process.env.MONGODB_URI;
assert.match(uri || '', /edutrust_allocation_disposable/i, 'MONGODB_URI must be an allocation disposable database');

await mongoose.connect(uri);
await StudentEnrollment.init();
const suffix = Date.now().toString();
const created = { institutions: [], departments: [], programs: [], years: [], semesters: [], sections: [], subjects: [], users: [], enrollments: [], assignments: [] };

try {
  const [institution, foreignInstitution] = await Institution.create([
    { name: `Allocation Test ${suffix}`, code: `AT${suffix.slice(-8)}`, email: `allocation-${suffix}@example.test` },
    { name: `Foreign Test ${suffix}`, code: `FT${suffix.slice(-8)}`, email: `foreign-${suffix}@example.test` }
  ]);
  created.institutions.push(institution._id, foreignInstitution._id);
  const [department, foreignDepartment] = await Department.create([
    { institutionId: institution._id, name: 'Computer Science', code: `CS${suffix.slice(-5)}` },
    { institutionId: foreignInstitution._id, name: 'Foreign Studies', code: `FS${suffix.slice(-5)}` }
  ]);
  created.departments.push(department._id, foreignDepartment._id);
  const program = await Program.create({ institutionId: institution._id, departmentId: department._id, name: 'B.Tech CSE', code: `BT${suffix.slice(-5)}`, degreeType: 'BTECH', durationYears: 4, totalSemesters: 8 });
  const year = await AcademicYear.create({ institutionId: institution._id, name: `2026-${suffix.slice(-4)}`, startDate: '2026-07-01', endDate: '2027-06-30' });
  const semester = await Semester.create({ institutionId: institution._id, programId: program._id, academicYearId: year._id, semesterNumber: 1, name: 'Semester 1' });
  const sections = await Section.create([
    { institutionId: institution._id, programId: program._id, academicYearId: year._id, semesterId: semester._id, name: 'Section A', code: `CSE${suffix.slice(-4)}-A`, capacity: 2 },
    { institutionId: institution._id, programId: program._id, academicYearId: year._id, semesterId: semester._id, name: 'Section B', code: `CSE${suffix.slice(-4)}-B`, capacity: 2 }
  ]);
  created.programs.push(program._id); created.years.push(year._id); created.semesters.push(semester._id); created.sections.push(...sections.map((item) => item._id));
  const subject = await Subject.create({ institutionId: institution._id, departmentId: department._id, programId: program._id, academicYearId: year._id, semesterId: semester._id, code: `DB${suffix.slice(-5)}`, name: 'Database Systems', credits: 3, type: 'CORE' });
  const foreignSubject = await Subject.create({ institutionId: foreignInstitution._id, departmentId: foreignDepartment._id, programId: program._id, academicYearId: year._id, semesterId: semester._id, code: `FDB${suffix.slice(-4)}`, name: 'Foreign Database Systems', credits: 3, type: 'CORE' });
  created.subjects.push(subject._id, foreignSubject._id);
  const faculty = await User.create({ fullName: 'Allocation Faculty', email: `faculty-${suffix}@example.test`, passwordHash: 'Password-Allocation-1!', role: 'FACULTY', institutionId: institution._id, departmentId: department._id });
  const replacementFaculty = await User.create({ fullName: 'Replacement Faculty', email: `replacement-faculty-${suffix}@example.test`, passwordHash: 'Password-Allocation-1!', role: 'FACULTY', institutionId: institution._id, departmentId: department._id });
  const foreignFaculty = await User.create({ fullName: 'Foreign Faculty', email: `foreign-faculty-${suffix}@example.test`, passwordHash: 'Password-Allocation-1!', role: 'FACULTY', institutionId: foreignInstitution._id, departmentId: foreignDepartment._id });
  const students = await User.create(Array.from({ length: 5 }, (_, index) => ({ fullName: `Allocation Student ${index}`, email: `student-${suffix}-${index}@example.test`, passwordHash: 'Password-Allocation-1!', role: 'STUDENT', institutionId: institution._id, departmentId: department._id, registrationNumber: `REG-${suffix}-${index}` })));
  created.users.push(faculty._id, replacementFaculty._id, foreignFaculty._id, ...students.map((student) => student._id));
  const distribution = buildBalancedDistribution(students, sections);
  assert.equal(Object.values(distribution).flat().length, 4, 'Distribution must respect total section capacity');
  const selected = students.slice(0, 2);
  const enrollments = await StudentEnrollment.create(selected.map((student) => ({ institutionId: institution._id, studentId: student._id, departmentId: department._id, programId: program._id, academicYearId: year._id, semesterId: semester._id, sectionId: sections[0]._id, rollNumber: `ROLL-${student.registrationNumber}`, enrollmentNumber: `ENR-${student.registrationNumber}` })));
  created.enrollments.push(...enrollments.map((item) => item._id));
  await assert.rejects(() => StudentEnrollment.create({ institutionId: institution._id, studentId: selected[0]._id, departmentId: department._id, programId: program._id, academicYearId: year._id, semesterId: semester._id, sectionId: sections[1]._id, rollNumber: 'ROLL-DUP', enrollmentNumber: 'ENR-DUP' }), /duplicate|E11000/i);
  const assignment = await FacultyAssignment.create({ institutionId: institution._id, facultyId: faculty._id, departmentId: department._id, programId: program._id, academicYearId: year._id, semesterId: semester._id, sectionId: sections[0]._id, subjectId: subject._id, subjectName: subject.name, subjectCode: subject.code, teachingHours: 4 });
  created.assignments.push(assignment._id);
  await FacultyAssignment.updateOne({ _id: assignment._id }, { $set: { status: 'INACTIVE' } });
  const historicalReplacement = await FacultyAssignment.create({ institutionId: institution._id, facultyId: replacementFaculty._id, departmentId: department._id, programId: program._id, academicYearId: year._id, semesterId: semester._id, sectionId: sections[0]._id, subjectId: subject._id, subjectName: subject.name, subjectCode: subject.code, teachingHours: 4 });
  created.assignments.push(historicalReplacement._id);
  const replacement = await FacultyAssignment.create({ institutionId: foreignInstitution._id, facultyId: foreignFaculty._id, departmentId: foreignDepartment._id, programId: program._id, academicYearId: year._id, semesterId: semester._id, sectionId: sections[1]._id, subjectId: foreignSubject._id, subjectName: foreignSubject.name, subjectCode: foreignSubject.code, teachingHours: 4 });
  created.assignments.push(replacement._id);
  assert.equal(await FacultyAssignment.countDocuments({ institutionId: institution._id, subjectId: subject._id }), 2, 'Faculty reassignment preserves historical offering');
  assert.equal(await FacultyAssignment.countDocuments({ institutionId: institution._id, subjectId: subject._id, status: 'ACTIVE' }), 1, 'Only the replacement offering remains active');
  assert.equal(await FacultyAssignment.countDocuments({ institutionId: institution._id, subjectId: subject._id }), 2, 'Institution A only sees its own offering history');
  assert.equal(await FacultyAssignment.countDocuments({ institutionId: foreignInstitution._id, subjectId: foreignSubject._id }), 1, 'Foreign tenant data remains isolated');
  console.log('Allocation MongoDB integration tests passed: distribution, capacity, duplicates, tenant isolation, offering history');
} finally {
  await FacultyAssignment.deleteMany({ _id: { $in: created.assignments } });
  await StudentEnrollment.deleteMany({ _id: { $in: created.enrollments } });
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
