import mongoose from 'mongoose';
import { User } from '../models/User.js';
import { Institution } from '../models/Institution.js';
import { Department } from '../models/Department.js';
import { AuditLog } from '../models/AuditLog.js';
import { Program } from '../models/Program.js';
import { AcademicYear } from '../models/AcademicYear.js';
import { Semester } from '../models/Semester.js';
import { Section } from '../models/Section.js';
import { FacultyAssignment } from '../models/FacultyAssignment.js';
import { StudentEnrollment } from '../models/StudentEnrollment.js';
import { Subject } from '../models/Subject.js';
import { connectDB } from '../config/db.js';
import { loadProjectEnvironment } from '../config/fabricConfig.js';

await loadProjectEnvironment();

const localDevelopmentPassword =
  process.env.NODE_ENV === 'development' ? process.env.LOCAL_DEV_SEED_PASSWORD : undefined;
const seedPasswords = {
  superAdmin: process.env.SEED_SUPER_ADMIN_PASSWORD || localDevelopmentPassword,
  institutionAdmin: process.env.SEED_INSTITUTION_ADMIN_PASSWORD || localDevelopmentPassword,
  faculty: process.env.SEED_FACULTY_PASSWORD || localDevelopmentPassword,
  student: process.env.SEED_STUDENT_PASSWORD || localDevelopmentPassword
};

for (const [role, password] of Object.entries(seedPasswords)) {
  if (!password || password.length < 8) {
    throw new Error(`SEED_${role.replace(/[A-Z]/g, (letter) => `_${letter}`).toUpperCase()}_PASSWORD must be set and contain at least 8 characters`);
  }
}

const seedData = async () => {
  try {
    console.log('[Seed Script] Seed passwords loaded from environment.');
    await connectDB();

    console.log('[Seed Script] Clearing existing collections...');
    await User.deleteMany({});
    await Institution.deleteMany({});
    await Department.deleteMany({});
    await Program.deleteMany({});
    await AcademicYear.deleteMany({});
    await Semester.deleteMany({});
    await Section.deleteMany({});
    await FacultyAssignment.deleteMany({});
    await StudentEnrollment.deleteMany({});
    await Subject.deleteMany({});
    await AuditLog.deleteMany({});

    console.log('[Seed Script] Creating Global Super Admin...');
    const superAdmin = await User.create({
      fullName: 'Global Super Admin',
      email: 'superadmin@edutrust.edu',
      passwordHash: seedPasswords.superAdmin,
      role: 'SUPER_ADMIN',
      institutionId: null,
      phone: '+1-800-555-0100',
      status: 'ACTIVE'
    });

    console.log(`[Seed Script] Super Admin created: ${superAdmin.email}`);

    const institutionsConfig = [
      {
        name: 'ABC University',
        code: 'ABC001',
        email: 'contact@abc.edu',
        phone: '+1-555-0191',
        address: '100 University Ave',
        city: 'Boston',
        state: 'MA',
        country: 'USA',
        adminEmail: 'admin@abc.edu',
        adminName: 'Admin ABC',
        departments: [
          { name: 'Computer Science & Engineering', code: 'CSE', description: 'Department of Computer Science' },
          { name: 'Electronics & Communication', code: 'ECE', description: 'Department of Electronics' }
        ],
        faculty: [
          { name: 'Dr. Alan Turing', email: 'alan@abc.edu', deptIndex: 0 },
          { name: 'Dr. Grace Hopper', email: 'grace@abc.edu', deptIndex: 1 }
        ],
        students: [
          { name: 'Alice Smith', email: 'alice@abc.edu', deptIndex: 0 },
          { name: 'Bob Jones', email: 'bob@abc.edu', deptIndex: 0 },
          { name: 'Charlie Brown', email: 'charlie@abc.edu', deptIndex: 1 },
          { name: 'David Miller', email: 'david@abc.edu', deptIndex: 1 },
          { name: 'Eva Green', email: 'eva@abc.edu', deptIndex: 0 }
        ]
      },
      {
        name: 'XYZ Institute of Technology',
        code: 'XYZ002',
        email: 'info@xyz.edu',
        phone: '+1-555-0192',
        address: '500 Innovation Tech Park',
        city: 'Austin',
        state: 'TX',
        country: 'USA',
        adminEmail: 'admin@xyz.edu',
        adminName: 'Admin XYZ',
        departments: [
          { name: 'Computer Science', code: 'CSE', description: 'Computer Science Dept' },
          { name: 'Business Administration', code: 'BBA', description: 'School of Management' }
        ],
        faculty: [
          { name: 'Prof. Donald Knuth', email: 'knuth@xyz.edu', deptIndex: 0 },
          { name: 'Prof. Peter Drucker', email: 'drucker@xyz.edu', deptIndex: 1 }
        ],
        students: [
          { name: 'Frank Wright', email: 'frank@xyz.edu', deptIndex: 0 },
          { name: 'Gina Torres', email: 'gina@xyz.edu', deptIndex: 0 },
          { name: 'Henry Ford', email: 'henry@xyz.edu', deptIndex: 1 },
          { name: 'Isla Fisher', email: 'isla@xyz.edu', deptIndex: 1 },
          { name: 'Jack Reacher', email: 'jack@xyz.edu', deptIndex: 0 }
        ]
      },
      {
        name: 'PQR Global College',
        code: 'PQR003',
        email: 'admin@pqr.edu',
        phone: '+1-555-0193',
        address: '77 Academy Blvd',
        city: 'Seattle',
        state: 'WA',
        country: 'USA',
        adminEmail: 'admin@pqr.edu',
        adminName: 'Admin PQR',
        departments: [
          { name: 'Mechanical Engineering', code: 'ME', description: 'Mechanical Engineering Dept' },
          { name: 'Civil Engineering', code: 'CE', description: 'Civil & Environmental Dept' }
        ],
        faculty: [
          { name: 'Dr. Nikola Tesla', email: 'tesla@pqr.edu', deptIndex: 0 },
          { name: 'Dr. Isambard Brunel', email: 'brunel@pqr.edu', deptIndex: 1 }
        ],
        students: [
          { name: 'Kevin Hart', email: 'kevin@pqr.edu', deptIndex: 0 },
          { name: 'Laura Croft', email: 'laura@pqr.edu', deptIndex: 0 },
          { name: 'Michael Scott', email: 'michael@pqr.edu', deptIndex: 1 },
          { name: 'Nancy Drew', email: 'nancy@pqr.edu', deptIndex: 1 },
          { name: 'Oliver Twist', email: 'oliver@pqr.edu', deptIndex: 0 }
        ]
      }
    ];

    for (const instConfig of institutionsConfig) {
      console.log(`[Seed Script] Seeding ${instConfig.name} (${instConfig.code})...`);

      const inst = await Institution.create({
        name: instConfig.name,
        code: instConfig.code,
        email: instConfig.email,
        phone: instConfig.phone,
        address: instConfig.address,
        city: instConfig.city,
        state: instConfig.state,
        country: instConfig.country,
        createdBy: superAdmin._id,
        status: 'ACTIVE'
      });

      // Create Inst Admin
      const instAdmin = await User.create({
        fullName: instConfig.adminName,
        email: instConfig.adminEmail,
        passwordHash: seedPasswords.institutionAdmin,
        role: 'INSTITUTION_ADMIN',
        institutionId: inst._id,
        phone: instConfig.phone,
        status: 'ACTIVE'
      });

      // Create Departments
      const createdDepts = [];
      for (const d of instConfig.departments) {
        const dept = await Department.create({
          institutionId: inst._id,
          name: d.name,
          code: d.code,
          description: d.description,
          status: 'ACTIVE'
        });
        createdDepts.push(dept);
      }

      // Create Faculty
      const createdFaculty = [];
      for (const f of instConfig.faculty) {
        const faculty = await User.create({
          fullName: f.name,
          email: f.email,
          passwordHash: seedPasswords.faculty,
          role: 'FACULTY',
          institutionId: inst._id,
          departmentId: createdDepts[f.deptIndex]._id,
          phone: '+1-555-7788',
          status: 'ACTIVE'
        });
        createdFaculty.push(faculty);
      }

      // Create Students
      const createdStudents = [];
      for (const s of instConfig.students) {
        const student = await User.create({
          fullName: s.name,
          email: s.email,
          passwordHash: seedPasswords.student,
          role: 'STUDENT',
          institutionId: inst._id,
          departmentId: createdDepts[s.deptIndex]._id,
          phone: '+1-555-9900',
          status: 'ACTIVE'
        });
        createdStudents.push(student);
      }

      // Create a complete, institution-local academic hierarchy for Module 2.
      const years = await AcademicYear.create([
        { institutionId: inst._id, name: '2025-26', startDate: '2025-07-01', endDate: '2026-06-30', isCurrent: false },
        { institutionId: inst._id, name: '2026-27', startDate: '2026-07-01', endDate: '2027-06-30', isCurrent: true }
      ]);
      const programs = [];
      for (const [departmentIndex, department] of createdDepts.entries()) {
        programs.push(await Program.create({ institutionId: inst._id, departmentId: department._id, name: `B.Tech ${department.name}`, code: `BT-${department.code}`, degreeType: 'BTECH', durationYears: 4, totalSemesters: 8, description: `Bachelor programme in ${department.name}` }));
        programs.push(await Program.create({ institutionId: inst._id, departmentId: department._id, name: departmentIndex === 0 ? 'Bachelor of Computer Applications' : `M.Tech ${department.name}`, code: departmentIndex === 0 ? 'BCA' : `MT-${department.code}`, degreeType: departmentIndex === 0 ? 'BCA' : 'MTECH', durationYears: departmentIndex === 0 ? 3 : 2, totalSemesters: departmentIndex === 0 ? 6 : 4, description: 'Seed academic programme' }));
      }
      for (const program of programs) {
        const department = createdDepts.find((item) => item._id.toString() === program.departmentId.toString());
        for (const year of years) {
          const semesterCount = program.totalSemesters;
          for (let number = 1; number <= semesterCount; number += 1) {
            const semester = await Semester.create({ institutionId: inst._id, programId: program._id, academicYearId: year._id, semesterNumber: number, name: `Semester ${number}`, startDate: year.startDate, endDate: year.endDate });
            await Section.create([
              { institutionId: inst._id, programId: program._id, academicYearId: year._id, semesterId: semester._id, name: 'Section A', code: `${department.code}-${number}-A`, capacity: 60 },
              { institutionId: inst._id, programId: program._id, academicYearId: year._id, semesterId: semester._id, name: 'Section B', code: `${department.code}-${number}-B`, capacity: 60 }
            ]);
            if (number === 1 && program.code.startsWith('BT-') && createdFaculty.length) {
              const section = await Section.findOne({ semesterId: semester._id, code: `${department.code}-1-A` });
              const departmentFaculty = createdFaculty.filter((item) => item.departmentId.toString() === department._id.toString());
              if (!departmentFaculty.length) continue;
              const subjects = await Subject.create([
                { institutionId: inst._id, departmentId: department._id, programId: program._id, academicYearId: year._id, semesterId: semester._id, name: 'Programming Fundamentals', code: 'PF101', credits: 4, type: 'CORE' },
                { institutionId: inst._id, departmentId: department._id, programId: program._id, academicYearId: year._id, semesterId: semester._id, name: 'Database Systems', code: 'DB101', credits: 4, type: 'CORE' },
                { institutionId: inst._id, departmentId: department._id, programId: program._id, academicYearId: year._id, semesterId: semester._id, name: 'Computer Networks', code: 'CN101', credits: 3, type: 'CORE' },
                { institutionId: inst._id, departmentId: department._id, programId: program._id, academicYearId: year._id, semesterId: semester._id, name: 'Digital Laboratory', code: 'DL101', credits: 2, type: 'LABORATORY' },
                { institutionId: inst._id, departmentId: department._id, programId: program._id, academicYearId: year._id, semesterId: semester._id, name: 'Professional Practice', code: 'PP101', credits: 2, type: 'ASSOCIATE' }
              ]);
              await FacultyAssignment.insertMany(subjects.map((subject, index) => ({
                institutionId: inst._id,
                facultyId: departmentFaculty[index % departmentFaculty.length]._id,
                departmentId: department._id,
                programId: program._id,
                academicYearId: year._id,
                semesterId: semester._id,
                sectionId: section._id,
                subjectId: subject._id,
                subjectName: subject.name,
                subjectCode: subject.code,
                assignmentType: 'SUBJECT'
              })));
              const studentsForDepartment = createdStudents.filter((student) => student.departmentId.toString() === department._id.toString());
              for (const [studentIndex, student] of studentsForDepartment.entries()) {
                await StudentEnrollment.create({ institutionId: inst._id, studentId: student._id, departmentId: department._id, programId: program._id, academicYearId: year._id, semesterId: semester._id, sectionId: studentIndex % 2 === 0 ? section._id : (await Section.findOne({ semesterId: semester._id, code: `${department.code}-1-B` }))._id, rollNumber: `${department.code}${year.name.slice(0, 4)}${String(studentIndex + 1).padStart(3, '0')}`, enrollmentNumber: `${inst.code}${year.name.slice(0, 4)}${department.code}${String(studentIndex + 1).padStart(3, '0')}` });
              }
            }
          }
        }
      }

      // Initial Audit Log
      await AuditLog.create({
        actorUserId: superAdmin._id,
        actorRole: 'SUPER_ADMIN',
        institutionId: inst._id,
        action: 'INSTITUTION_CREATED',
        entityType: 'INSTITUTION',
        entityId: inst._id,
        metadata: { code: inst.code, admin: instAdmin.email }
      });
    }

    console.log('\n=======================================================');
    console.log('Seed Complete! Login accounts:');
    console.log('-------------------------------------------------------');
    console.log('SUPER ADMIN: superadmin@edutrust.edu');
    console.log('ABC ADMIN:   admin@abc.edu');
    console.log('XYZ ADMIN:   admin@xyz.edu');
    console.log('PQR ADMIN:   admin@pqr.edu');
    console.log('FACULTY:     alan@abc.edu');
    console.log('STUDENT:     alice@abc.edu');
    console.log('Passwords are not printed; use the configured local seed password values.');
    console.log('=======================================================\n');

  } catch (error) {
    console.error(`[Seed Error] Failed to seed database: ${error.message}`);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
};

seedData();
