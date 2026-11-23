import mongoose from 'mongoose';
import { Semester } from '../models/Semester.js';
import { Section } from '../models/Section.js';
import { StudentEnrollment } from '../models/StudentEnrollment.js';
import { FacultyAssignment } from '../models/FacultyAssignment.js';
import { Subject } from '../models/Subject.js';
import { Program } from '../models/Program.js';
import { Department } from '../models/Department.js';
import { AcademicYear } from '../models/AcademicYear.js';
import { AttendanceSession } from '../models/AttendanceSession.js';
import { AttendanceRecord } from '../models/AttendanceRecord.js';
import { Assessment } from '../models/Assessment.js';
import { AssessmentResult } from '../models/AssessmentResult.js';
import { Participation } from '../models/Participation.js';
import { User } from '../models/User.js';
import { logAudit } from '../utils/auditLogger.js';

const fail = (status, message) => Object.assign(new Error(message), { status });
const id = (val, name) => {
  if (!val || !mongoose.Types.ObjectId.isValid(val)) throw fail(400, `Invalid ${name}`);
  return val;
};

const getTenantId = (req, body = {}) => {
  if (req.user.role === 'SUPER_ADMIN') {
    return body.institutionId || req.query.institutionId || req.headers['x-institution-id'] || null;
  }
  return req.user.institutionId ? req.user.institutionId.toString() : null;
};

/**
 * Enhanced Semester List with real database-calculated counts:
 * - studentsEnrolled (active enrollments count)
 * - sectionsCount (sections count)
 */
export const listSemestersEnhanced = async (req, res, next) => {
  try {
    const institutionId = getTenantId(req);
    const query = {};
    if (institutionId) query.institutionId = institutionId;
    if (req.query.academicYearId) query.academicYearId = id(req.query.academicYearId, 'academicYearId');
    if (req.query.programId) query.programId = id(req.query.programId, 'programId');
    if (req.query.departmentId) query.departmentId = id(req.query.departmentId, 'departmentId');
    if (req.query.status) query.status = req.query.status;
    if (req.query.search) {
      query.$or = [
        { name: { $regex: req.query.search.trim(), $options: 'i' } }
      ];
    }

    const page = Math.max(Number(req.query.page) || 1, 1);
    const limit = Math.min(Math.max(Number(req.query.limit) || 20, 1), 100);

    const [semesters, total] = await Promise.all([
      Semester.find(query)
        .populate({ path: 'programId', populate: { path: 'departmentId', select: 'name code' } })
        .populate('academicYearId', 'name startDate endDate isCurrent')
        .populate('departmentId', 'name code')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Semester.countDocuments(query)
    ]);

    const semesterIds = semesters.map(s => s._id);

    // Compute real student and section counts grouped by semesterId
    const [sectionCounts, studentCounts] = await Promise.all([
      Section.aggregate([
        { $match: { semesterId: { $in: semesterIds } } },
        { $group: { _id: '$semesterId', count: { $sum: 1 } } }
      ]),
      StudentEnrollment.aggregate([
        { $match: { semesterId: { $in: semesterIds }, status: 'ACTIVE' } },
        { $group: { _id: '$semesterId', count: { $sum: 1 } } }
      ])
    ]);

    const sectionCountMap = new Map(sectionCounts.map(item => [item._id.toString(), item.count]));
    const studentCountMap = new Map(studentCounts.map(item => [item._id.toString(), item.count]));

    const enrichedSemesters = semesters.map(sem => {
      const sId = sem._id.toString();
      return {
        ...sem,
        sectionsCount: sectionCountMap.get(sId) || 0,
        studentsEnrolled: studentCountMap.get(sId) || 0
      };
    });

    res.json({
      success: true,
      data: enrichedSemesters,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get Semester Details Workspace Overview
 */
export const getSemesterDetails = async (req, res, next) => {
  try {
    const semesterId = id(req.params.semesterId, 'semesterId');
    const institutionId = getTenantId(req);
    const query = { _id: semesterId };
    if (institutionId) query.institutionId = institutionId;

    const semester = await Semester.findOne(query)
      .populate({ path: 'programId', populate: { path: 'departmentId', select: 'name code' } })
      .populate('academicYearId', 'name startDate endDate isCurrent')
      .populate('departmentId', 'name code')
      .lean();

    if (!semester) throw fail(404, 'Semester not found');

    const sInstId = semester.institutionId;

    // Metrics: Sections, Students, Faculty, Subjects
    const [sections, activeStudentsCount, assignments, subjects] = await Promise.all([
      Section.find({ semesterId, institutionId: sInstId }).lean(),
      StudentEnrollment.countDocuments({ semesterId, institutionId: sInstId, status: 'ACTIVE' }),
      FacultyAssignment.find({ semesterId, institutionId: sInstId, status: 'ACTIVE' }).populate('facultyId', 'fullName email').lean(),
      Subject.find({
        institutionId: sInstId,
        $or: [
          { semesterId },
          { programId: semester.programId?._id || semester.programId, semesterNumber: semester.semesterNumber }
        ],
        status: 'ACTIVE'
      }).lean()
    ]);

    const distinctFacultyIds = new Set(assignments.map(a => a.facultyId?._id?.toString() || a.facultyId?.toString()).filter(Boolean));

    // Calculate attendance & assessment metrics for this semester
    const assignmentIds = assignments.map(a => a._id);
    const [attendanceSessions, assessments] = await Promise.all([
      AttendanceSession.find({ facultyAssignmentId: { $in: assignmentIds }, institutionId: sInstId }).lean(),
      Assessment.find({ facultyAssignmentId: { $in: assignmentIds }, institutionId: sInstId }).lean()
    ]);

    const sessionIds = attendanceSessions.map(s => s._id);
    const assessmentIds = assessments.map(a => a._id);

    let attendanceStats = {
      totalSessions: attendanceSessions.length,
      presentCount: 0,
      absentCount: 0,
      lateCount: 0,
      percentage: 0
    };

    if (sessionIds.length > 0) {
      const records = await AttendanceRecord.aggregate([
        { $match: { sessionId: { $in: sessionIds }, institutionId: sInstId } },
        { $group: { _id: '$status', count: { $sum: 1 } } }
      ]);
      const counts = { PRESENT: 0, ABSENT: 0, LATE: 0, EXCUSED: 0 };
      records.forEach(r => { counts[r._id] = r.count; });
      const totalEligible = (counts.PRESENT + counts.ABSENT + counts.LATE + counts.EXCUSED);
      const effectivePresent = counts.PRESENT + counts.LATE;
      attendanceStats = {
        totalSessions: attendanceSessions.length,
        presentCount: counts.PRESENT,
        absentCount: counts.ABSENT,
        lateCount: counts.LATE,
        excusedCount: counts.EXCUSED,
        percentage: totalEligible > 0 ? Math.round((effectivePresent / totalEligible) * 100) : 0
      };
    }

    let assessmentStats = {
      totalAssessments: assessments.length,
      publishedCount: assessments.filter(a => a.status === 'PUBLISHED').length,
      averagePercentage: 0,
      totalResults: 0
    };

    if (assessmentIds.length > 0) {
      const results = await AssessmentResult.aggregate([
        { $match: { assessmentId: { $in: assessmentIds }, institutionId: sInstId, status: { $in: ['PUBLISHED', 'CORRECTED'] } } },
        {
          $lookup: {
            from: 'assessments',
            localField: 'assessmentId',
            foreignField: '_id',
            as: 'assessment'
          }
        },
        { $unwind: '$assessment' },
        {
          $project: {
            marks: 1,
            maxMarks: '$assessment.maxMarks',
            percentage: { $multiply: [{ $divide: ['$marks', { $max: ['$assessment.maxMarks', 1] }] }, 100] }
          }
        },
        {
          $group: {
            _id: null,
            count: { $sum: 1 },
            avgScore: { $avg: '$percentage' }
          }
        }
      ]);

      if (results.length > 0) {
        assessmentStats.totalResults = results[0].count;
        assessmentStats.averagePercentage = Math.round(results[0].avgScore || 0);
      }
    }

    res.json({
      success: true,
      data: {
        semester,
        metrics: {
          totalStudents: activeStudentsCount,
          totalSections: sections.length,
          totalFaculty: distinctFacultyIds.size,
          totalSubjects: subjects.length,
          attendanceStats,
          assessmentStats
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Semester Student Roster
 */
export const getSemesterStudents = async (req, res, next) => {
  try {
    const semesterId = id(req.params.semesterId, 'semesterId');
    const institutionId = getTenantId(req);
    const query = { semesterId };
    if (institutionId) query.institutionId = institutionId;
    if (req.query.sectionId) query.sectionId = id(req.query.sectionId, 'sectionId');
    if (req.query.status) query.status = req.query.status;

    const page = Math.max(Number(req.query.page) || 1, 1);
    const limit = Math.min(Math.max(Number(req.query.limit) || 20, 1), 100);

    let enrollmentsQuery = StudentEnrollment.find(query)
      .populate('studentId', 'fullName email registrationNumber studentPublicId phone')
      .populate('sectionId', 'name code capacity')
      .populate('programId', 'name code')
      .populate('departmentId', 'name code')
      .sort({ rollNumber: 1 });

    let [enrollments, total] = await Promise.all([
      enrollmentsQuery.skip((page - 1) * limit).limit(limit).lean(),
      StudentEnrollment.countDocuments(query)
    ]);

    // Apply search filter in-memory if search query provided for populated student details
    if (req.query.search) {
      const searchRegex = new RegExp(req.query.search.trim(), 'i');
      enrollments = enrollments.filter(e => 
        searchRegex.test(e.studentId?.fullName || '') ||
        searchRegex.test(e.studentId?.email || '') ||
        searchRegex.test(e.studentId?.registrationNumber || '') ||
        searchRegex.test(e.rollNumber || '') ||
        searchRegex.test(e.enrollmentNumber || '')
      );
    }

    // Compute quick attendance % and assessment avg for each enrolled student
    const enrollmentIds = enrollments.map(e => e._id);
    const [attAggregation, resAggregation] = await Promise.all([
      AttendanceRecord.aggregate([
        { $match: { enrollmentId: { $in: enrollmentIds } } },
        {
          $group: {
            _id: '$enrollmentId',
            total: { $sum: 1 },
            present: { $sum: { $cond: [{ $in: ['$status', ['PRESENT', 'LATE']] }, 1, 0] } }
          }
        }
      ]),
      AssessmentResult.aggregate([
        { $match: { enrollmentId: { $in: enrollmentIds }, status: { $in: ['PUBLISHED', 'CORRECTED'] } } },
        {
          $lookup: {
            from: 'assessments',
            localField: 'assessmentId',
            foreignField: '_id',
            as: 'assessment'
          }
        },
        { $unwind: '$assessment' },
        {
          $group: {
            _id: '$enrollmentId',
            count: { $sum: 1 },
            avgScore: { $avg: { $multiply: [{ $divide: ['$marks', { $max: ['$assessment.maxMarks', 1] }] }, 100] } }
          }
        }
      ])
    ]);

    const attMap = new Map(attAggregation.map(a => [a._id.toString(), a.total > 0 ? Math.round((a.present / a.total) * 100) : null]));
    const resMap = new Map(resAggregation.map(r => [r._id.toString(), Math.round(r.avgScore || 0)]));

    const roster = enrollments.map(e => {
      const eId = e._id.toString();
      return {
        ...e,
        attendancePercentage: attMap.has(eId) ? attMap.get(eId) : null,
        assessmentAverage: resMap.has(eId) ? resMap.get(eId) : null
      };
    });

    res.json({
      success: true,
      data: roster,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Enroll Single Existing Student
 */
export const enrollStudentInSemester = async (req, res, next) => {
  try {
    const semesterId = id(req.params.semesterId, 'semesterId');
    const institutionId = getTenantId(req, req.body);
    if (!institutionId) throw fail(400, 'Institution ID is required');

    const { studentId, sectionId, rollNumber, enrollmentNumber } = req.body;
    id(studentId, 'studentId');
    id(sectionId, 'sectionId');

    const semester = await Semester.findOne({ _id: semesterId, institutionId })
      .populate('programId')
      .lean();
    if (!semester) throw fail(404, 'Semester not found in this institution');

    const student = await User.findOne({ _id: studentId, institutionId, role: 'STUDENT', status: 'ACTIVE' }).lean();
    if (!student) throw fail(400, 'Selected user must be an active student in this institution');

    const section = await Section.findOne({ _id: sectionId, semesterId, institutionId }).lean();
    if (!section) throw fail(400, 'Section does not belong to this semester and institution');

    // Section capacity check
    const currentActiveCount = await StudentEnrollment.countDocuments({
      institutionId,
      sectionId,
      status: 'ACTIVE'
    });
    if (currentActiveCount >= section.capacity) {
      throw fail(409, `Section capacity has been reached (${section.capacity} maximum)`);
    }

    // Check duplicate active enrollment in this semester
    const duplicate = await StudentEnrollment.exists({
      institutionId,
      studentId,
      semesterId,
      status: 'ACTIVE'
    });
    if (duplicate) throw fail(409, 'Student is already actively enrolled in this semester');

    const finalRollNumber = (rollNumber || '').trim() || `${section.code}-${String(currentActiveCount + 1).padStart(3, '0')}`;
    const finalEnrollmentNumber = (enrollmentNumber || '').trim() || (student.registrationNumber || `ENR-${student._id.toString().slice(-6).toUpperCase()}`);

    // Check unique active roll number
    const rollConflict = await StudentEnrollment.exists({
      institutionId,
      rollNumber: finalRollNumber,
      status: 'ACTIVE'
    });
    if (rollConflict) throw fail(409, `Roll number "${finalRollNumber}" is already in use by an active student`);

    const enrollment = await StudentEnrollment.create({
      institutionId,
      studentId,
      departmentId: semester.programId?.departmentId || semester.departmentId,
      programId: semester.programId?._id || semester.programId,
      academicYearId: semester.academicYearId,
      semesterId,
      sectionId,
      rollNumber: finalRollNumber,
      enrollmentNumber: finalEnrollmentNumber,
      status: 'ACTIVE',
      enrolledAt: new Date()
    });

    await logAudit({
      req,
      institutionId,
      action: 'ENROLL_STUDENT',
      entityType: 'StudentEnrollment',
      entityId: enrollment._id,
      metadata: { studentId, semesterId, sectionId, rollNumber: finalRollNumber }
    });

    const populated = await StudentEnrollment.findById(enrollment._id)
      .populate('studentId', 'fullName email registrationNumber studentPublicId')
      .populate('sectionId', 'name code')
      .populate('programId', 'name code')
      .lean();

    res.status(201).json({
      success: true,
      message: 'Student enrolled successfully',
      data: populated
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Bulk Enroll Existing Students
 */
export const bulkEnrollStudentsInSemester = async (req, res, next) => {
  try {
    const semesterId = id(req.params.semesterId, 'semesterId');
    const institutionId = getTenantId(req, req.body);
    if (!institutionId) throw fail(400, 'Institution ID is required');

    const { sectionId, students } = req.body;
    id(sectionId, 'sectionId');

    if (!Array.isArray(students) || students.length === 0) {
      throw fail(400, 'A non-empty list of students is required for bulk enrollment');
    }

    const semester = await Semester.findOne({ _id: semesterId, institutionId }).populate('programId').lean();
    if (!semester) throw fail(404, 'Semester not found');

    const section = await Section.findOne({ _id: sectionId, semesterId, institutionId }).lean();
    if (!section) throw fail(400, 'Section does not belong to this semester and institution');

    const currentActiveCount = await StudentEnrollment.countDocuments({
      institutionId,
      sectionId,
      status: 'ACTIVE'
    });

    const availableCapacity = section.capacity - currentActiveCount;
    if (availableCapacity <= 0) {
      throw fail(409, `Section capacity is already full (${section.capacity} maximum)`);
    }

    const enrolled = [];
    const failed = [];
    let capacityRemaining = availableCapacity;

    for (let i = 0; i < students.length; i++) {
      const item = students[i];
      const studentId = item.studentId || item._id;

      if (!studentId || !mongoose.Types.ObjectId.isValid(studentId)) {
        failed.push({ index: i, studentId, reason: 'Invalid student ID' });
        continue;
      }

      if (capacityRemaining <= 0) {
        failed.push({ index: i, studentId, reason: 'Section capacity reached during bulk enrollment' });
        continue;
      }

      const studentUser = await User.findOne({ _id: studentId, institutionId, role: 'STUDENT', status: 'ACTIVE' }).lean();
      if (!studentUser) {
        failed.push({ index: i, studentId, reason: 'User is not an active student in this institution' });
        continue;
      }

      const duplicate = await StudentEnrollment.exists({
        institutionId,
        studentId,
        semesterId,
        status: 'ACTIVE'
      });
      if (duplicate) {
        failed.push({ index: i, studentId, studentName: studentUser.fullName, reason: 'Student is already actively enrolled in this semester' });
        continue;
      }

      const rollNumber = (item.rollNumber || '').trim() || `${section.code}-${String(currentActiveCount + enrolled.length + 1).padStart(3, '0')}`;
      const enrollmentNumber = (item.enrollmentNumber || '').trim() || (studentUser.registrationNumber || `ENR-${studentUser._id.toString().slice(-6).toUpperCase()}`);

      const rollExists = await StudentEnrollment.exists({
        institutionId,
        rollNumber,
        status: 'ACTIVE'
      });
      if (rollExists) {
        failed.push({ index: i, studentId, studentName: studentUser.fullName, reason: `Roll number "${rollNumber}" is already in use` });
        continue;
      }

      try {
        const doc = await StudentEnrollment.create({
          institutionId,
          studentId,
          departmentId: semester.programId?.departmentId || semester.departmentId,
          programId: semester.programId?._id || semester.programId,
          academicYearId: semester.academicYearId,
          semesterId,
          sectionId,
          rollNumber,
          enrollmentNumber,
          status: 'ACTIVE',
          enrolledAt: new Date()
        });

        enrolled.push({
          enrollmentId: doc._id,
          studentId,
          studentName: studentUser.fullName,
          rollNumber,
          enrollmentNumber
        });
        capacityRemaining -= 1;
      } catch (err) {
        failed.push({ index: i, studentId, studentName: studentUser.fullName, reason: err.message });
      }
    }

    await logAudit({
      req,
      institutionId,
      action: 'BULK_ENROLL_STUDENTS',
      entityType: 'StudentEnrollment',
      entityId: semesterId,
      metadata: { sectionId, totalRequested: students.length, enrolledCount: enrolled.length, failedCount: failed.length }
    });

    res.status(enrolled.length > 0 ? 201 : 400).json({
      success: enrolled.length > 0,
      message: `Enrolled ${enrolled.length} of ${students.length} students`,
      summary: {
        totalRequested: students.length,
        enrolledCount: enrolled.length,
        failedCount: failed.length
      },
      enrolled,
      failed
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Reassign an Enrolled Student to a Different Section in the Same Semester
 */
export const reassignSection = async (req, res, next) => {
  try {
    const enrollmentId = id(req.params.enrollmentId, 'enrollmentId');
    const { targetSectionId } = req.body;
    id(targetSectionId, 'targetSectionId');
    const institutionId = getTenantId(req, req.body);

    const enrollment = await StudentEnrollment.findOne({
      _id: enrollmentId,
      ...(institutionId ? { institutionId } : {})
    });
    if (!enrollment) throw fail(404, 'Student enrollment not found');

    const targetSection = await Section.findOne({
      _id: targetSectionId,
      semesterId: enrollment.semesterId,
      institutionId: enrollment.institutionId
    }).lean();
    if (!targetSection) throw fail(400, 'Target section does not belong to this semester and institution');

    if (enrollment.sectionId.toString() === targetSectionId.toString()) {
      return res.json({ success: true, message: 'Student is already in this section', data: enrollment });
    }

    const currentCount = await StudentEnrollment.countDocuments({
      institutionId: enrollment.institutionId,
      sectionId: targetSectionId,
      status: 'ACTIVE'
    });
    if (currentCount >= targetSection.capacity) {
      throw fail(409, `Target section capacity has been reached (${targetSection.capacity} maximum)`);
    }

    const oldSectionId = enrollment.sectionId;
    enrollment.sectionId = targetSectionId;
    await enrollment.save();

    await logAudit({
      req,
      institutionId: enrollment.institutionId,
      action: 'REASSIGN_STUDENT_SECTION',
      entityType: 'StudentEnrollment',
      entityId: enrollment._id,
      metadata: { oldSectionId, newSectionId: targetSectionId }
    });

    const populated = await StudentEnrollment.findById(enrollment._id)
      .populate('studentId', 'fullName email')
      .populate('sectionId', 'name code')
      .lean();

    res.json({
      success: true,
      message: 'Student reassigned to section successfully',
      data: populated
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Update Enrollment Status (e.g. WITHDRAWN, INACTIVE, ACTIVE)
 */
export const updateEnrollmentStatus = async (req, res, next) => {
  try {
    const enrollmentId = id(req.params.enrollmentId, 'enrollmentId');
    const { status, note } = req.body;
    const allowed = ['ACTIVE', 'INACTIVE', 'COMPLETED', 'PROMOTED', 'FAILED', 'DETAINED', 'REPEAT', 'WITHDRAWN', 'AWAITING_RESULTS'];
    if (!status || !allowed.includes(status)) {
      throw fail(400, `Status must be one of: ${allowed.join(', ')}`);
    }

    const institutionId = getTenantId(req, req.body);
    const enrollment = await StudentEnrollment.findOne({
      _id: enrollmentId,
      ...(institutionId ? { institutionId } : {})
    });
    if (!enrollment) throw fail(404, 'Enrollment not found');

    const previousStatus = enrollment.status;
    enrollment.status = status;
    if (note) enrollment.progressionNote = note;
    await enrollment.save();

    await logAudit({
      req,
      institutionId: enrollment.institutionId,
      action: 'UPDATE_ENROLLMENT_STATUS',
      entityType: 'StudentEnrollment',
      entityId: enrollment._id,
      metadata: { previousStatus, newStatus: status, note }
    });

    res.json({
      success: true,
      message: `Enrollment status updated to ${status}`,
      data: enrollment
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Semester Sections List with real capacities and enrollment counts
 */
export const getSemesterSections = async (req, res, next) => {
  try {
    const semesterId = id(req.params.semesterId, 'semesterId');
    const institutionId = getTenantId(req);
    const query = { semesterId };
    if (institutionId) query.institutionId = institutionId;

    const sections = await Section.find(query).lean();
    const sectionIds = sections.map(s => s._id);

    const [enrolledCounts, facultyCounts] = await Promise.all([
      StudentEnrollment.aggregate([
        { $match: { sectionId: { $in: sectionIds }, status: 'ACTIVE' } },
        { $group: { _id: '$sectionId', count: { $sum: 1 } } }
      ]),
      FacultyAssignment.aggregate([
        { $match: { sectionId: { $in: sectionIds }, status: 'ACTIVE' } },
        { $group: { _id: '$sectionId', facultySet: { $addToSet: '$facultyId' }, subjectsSet: { $addToSet: '$subjectId' } } }
      ])
    ]);

    const enrolledMap = new Map(enrolledCounts.map(item => [item._id.toString(), item.count]));
    const facultyMap = new Map(facultyCounts.map(item => [item._id.toString(), {
      facultyCount: item.facultySet.length,
      subjectsCount: item.subjectsSet.filter(Boolean).length
    }]));

    const enriched = sections.map(sec => {
      const sId = sec._id.toString();
      const enrolledCount = enrolledMap.get(sId) || 0;
      const meta = facultyMap.get(sId) || { facultyCount: 0, subjectsCount: 0 };
      return {
        ...sec,
        enrolledCount,
        availableCapacity: Math.max(sec.capacity - enrolledCount, 0),
        facultyCount: meta.facultyCount,
        subjectsCount: meta.subjectsCount
      };
    });

    res.json({ success: true, data: enriched });
  } catch (error) {
    next(error);
  }
};

/**
 * Semester Subjects List with assigned faculty
 */
export const getSemesterSubjects = async (req, res, next) => {
  try {
    const semesterId = id(req.params.semesterId, 'semesterId');
    const institutionId = getTenantId(req);
    const semQuery = { _id: semesterId };
    if (institutionId) semQuery.institutionId = institutionId;

    const semester = await Semester.findOne(semQuery).lean();
    if (!semester) throw fail(404, 'Semester not found');

    const subjects = await Subject.find({
      institutionId: semester.institutionId,
      $or: [
        { semesterId },
        { programId: semester.programId, semesterNumber: semester.semesterNumber }
      ],
      status: 'ACTIVE'
    }).lean();

    const subjectIds = subjects.map(s => s._id);

    const assignments = await FacultyAssignment.find({
      semesterId,
      subjectId: { $in: subjectIds },
      status: 'ACTIVE'
    })
      .populate('facultyId', 'fullName email')
      .populate('sectionId', 'name code')
      .lean();

    const assignmentsBySubject = new Map();
    assignments.forEach(a => {
      const key = a.subjectId.toString();
      if (!assignmentsBySubject.has(key)) assignmentsBySubject.set(key, []);
      assignmentsBySubject.get(key).push(a);
    });

    const enriched = subjects.map(sub => ({
      ...sub,
      assignments: assignmentsBySubject.get(sub._id.toString()) || []
    }));

    res.json({ success: true, data: enriched });
  } catch (error) {
    next(error);
  }
};

/**
 * Semester Faculty Assignments List and Assignment Creator
 */
export const getSemesterFacultyAssignments = async (req, res, next) => {
  try {
    const semesterId = id(req.params.semesterId, 'semesterId');
    const institutionId = getTenantId(req);
    const query = { semesterId };
    if (institutionId) query.institutionId = institutionId;

    const assignments = await FacultyAssignment.find(query)
      .populate('facultyId', 'fullName email registrationNumber')
      .populate('sectionId', 'name code capacity')
      .populate('subjectId', 'name code credits type')
      .sort({ createdAt: -1 })
      .lean();

    res.json({ success: true, data: assignments });
  } catch (error) {
    next(error);
  }
};

export const createSemesterFacultyAssignment = async (req, res, next) => {
  try {
    const semesterId = id(req.params.semesterId, 'semesterId');
    const institutionId = getTenantId(req, req.body);
    if (!institutionId) throw fail(400, 'Institution ID is required');

    const { facultyId, sectionId, subjectId, teachingHours, assignmentType } = req.body;
    id(facultyId, 'facultyId');
    id(sectionId, 'sectionId');

    const semester = await Semester.findOne({ _id: semesterId, institutionId }).populate('programId').lean();
    if (!semester) throw fail(404, 'Semester not found');

    const faculty = await User.findOne({ _id: facultyId, institutionId, role: 'FACULTY', status: 'ACTIVE' }).lean();
    if (!faculty) throw fail(400, 'Selected user must be an active faculty member in this institution');

    const section = await Section.findOne({ _id: sectionId, semesterId, institutionId }).lean();
    if (!section) throw fail(400, 'Section does not belong to this semester and institution');

    let subjectName = 'General Course';
    let subjectCode = 'GEN001';
    let validSubjectId = null;

    if (subjectId) {
      id(subjectId, 'subjectId');
      const subject = await Subject.findOne({ _id: subjectId, institutionId, status: 'ACTIVE' }).lean();
      if (!subject) throw fail(400, 'Subject not found in this institution');
      subjectName = subject.name;
      subjectCode = subject.code;
      validSubjectId = subject._id;
    }

    const duplicate = await FacultyAssignment.exists({
      institutionId,
      facultyId,
      sectionId,
      subjectId: validSubjectId,
      status: 'ACTIVE'
    });
    if (duplicate) throw fail(409, 'This faculty assignment already exists');

    const assignment = await FacultyAssignment.create({
      institutionId,
      facultyId,
      departmentId: faculty.departmentId || semester.programId?.departmentId || semester.departmentId,
      programId: semester.programId?._id || semester.programId,
      academicYearId: semester.academicYearId,
      semesterId,
      sectionId,
      subjectId: validSubjectId,
      subjectName,
      subjectCode,
      teachingHours: Number(teachingHours) || 0,
      assignmentType: assignmentType || 'SUBJECT',
      status: 'ACTIVE'
    });

    await logAudit({
      req,
      institutionId,
      action: 'ASSIGN_FACULTY_SEMESTER',
      entityType: 'FacultyAssignment',
      entityId: assignment._id,
      metadata: { facultyId, semesterId, sectionId, subjectId: validSubjectId }
    });

    const populated = await FacultyAssignment.findById(assignment._id)
      .populate('facultyId', 'fullName email')
      .populate('sectionId', 'name code')
      .populate('subjectId', 'name code')
      .lean();

    res.status(201).json({ success: true, message: 'Faculty assigned successfully', data: populated });
  } catch (error) {
    next(error);
  }
};

/**
 * Academic Progression Eligibility Evaluation
 */
export const getProgressionEligibility = async (req, res, next) => {
  try {
    const semesterId = id(req.params.semesterId, 'semesterId');
    const institutionId = getTenantId(req);
    const semQuery = { _id: semesterId };
    if (institutionId) semQuery.institutionId = institutionId;

    const semester = await Semester.findOne(semQuery)
      .populate('programId')
      .populate('academicYearId')
      .lean();
    if (!semester) throw fail(404, 'Semester not found');

    const enrollments = await StudentEnrollment.find({
      semesterId,
      institutionId: semester.institutionId,
      status: 'ACTIVE'
    })
      .populate('studentId', 'fullName email registrationNumber studentPublicId')
      .populate('sectionId', 'name code')
      .sort({ rollNumber: 1 })
      .lean();

    const enrollmentIds = enrollments.map(e => e._id);

    // Fetch attendance stats per student enrollment
    const [attStats, assessmentResults] = await Promise.all([
      AttendanceRecord.aggregate([
        { $match: { enrollmentId: { $in: enrollmentIds }, institutionId: semester.institutionId } },
        {
          $group: {
            _id: '$enrollmentId',
            totalSessions: { $sum: 1 },
            presentSessions: { $sum: { $cond: [{ $in: ['$status', ['PRESENT', 'LATE']] }, 1, 0] } }
          }
        }
      ]),
      AssessmentResult.aggregate([
        { $match: { enrollmentId: { $in: enrollmentIds }, institutionId: semester.institutionId, status: { $in: ['PUBLISHED', 'CORRECTED'] } } },
        {
          $lookup: {
            from: 'assessments',
            localField: 'assessmentId',
            foreignField: '_id',
            as: 'assessment'
          }
        },
        { $unwind: '$assessment' },
        {
          $project: {
            enrollmentId: 1,
            marks: 1,
            maxMarks: '$assessment.maxMarks',
            passingMarks: '$assessment.passingMarks',
            passed: { $gte: ['$marks', '$assessment.passingMarks'] }
          }
        },
        {
          $group: {
            _id: '$enrollmentId',
            totalAssessments: { $sum: 1 },
            passedCount: { $sum: { $cond: ['$passed', 1, 0] } },
            failedCount: { $sum: { $cond: ['$passed', 0, 1] } },
            avgScore: { $avg: { $multiply: [{ $divide: ['$marks', { $max: ['$maxMarks', 1] }] }, 100] } }
          }
        }
      ])
    ]);

    const attMap = new Map(attStats.map(a => [a._id.toString(), a]));
    const resMap = new Map(assessmentResults.map(r => [r._id.toString(), r]));

    const evaluatedStudents = enrollments.map(enrollment => {
      const eId = enrollment._id.toString();
      const att = attMap.get(eId) || { totalSessions: 0, presentSessions: 0 };
      const res = resMap.get(eId) || { totalAssessments: 0, passedCount: 0, failedCount: 0, avgScore: 0 };

      const attendancePercentage = att.totalSessions > 0 ? Math.round((att.presentSessions / att.totalSessions) * 100) : 100;
      const assessmentAverage = Math.round(res.avgScore || 0);

      let recommendedOutcome = 'PROMOTED';
      let recommendationReason = 'Eligible for academic progression';

      if (res.totalAssessments > 0 && res.failedCount > 0 && assessmentAverage < 40) {
        recommendedOutcome = 'FAILED';
        recommendationReason = `Failed ${res.failedCount} assessment(s) with average below 40%`;
      } else if (att.totalSessions > 0 && attendancePercentage < 75) {
        recommendedOutcome = 'DETAINED';
        recommendationReason = `Attendance (${attendancePercentage}%) is below 75% threshold`;
      } else if (res.totalAssessments === 0) {
        recommendedOutcome = 'PROMOTED';
        recommendationReason = 'Attendance requirement met; results not mandatory';
      }

      return {
        enrollmentId: enrollment._id,
        studentId: enrollment.studentId?._id || enrollment.studentId,
        studentName: enrollment.studentId?.fullName || 'Unknown Student',
        studentEmail: enrollment.studentId?.email || '',
        registrationNumber: enrollment.studentId?.registrationNumber || '',
        rollNumber: enrollment.rollNumber,
        enrollmentNumber: enrollment.enrollmentNumber,
        currentSection: enrollment.sectionId,
        attendance: {
          totalSessions: att.totalSessions,
          presentSessions: att.presentSessions,
          percentage: attendancePercentage
        },
        assessments: {
          total: res.totalAssessments,
          passed: res.passedCount,
          failed: res.failedCount,
          averagePercentage: assessmentAverage
        },
        recommendedOutcome,
        recommendationReason,
        isEligible: recommendedOutcome === 'PROMOTED'
      };
    });

    res.json({
      success: true,
      data: {
        semester,
        totalEnrolled: enrollments.length,
        eligibleCount: evaluatedStudents.filter(s => s.isEligible).length,
        students: evaluatedStudents
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Execute Semester Academic Progression / Promotion
 */
export const executeProgression = async (req, res, next) => {
  try {
    const sourceSemesterId = id(req.params.semesterId, 'semesterId');
    const institutionId = getTenantId(req, req.body);
    if (!institutionId) throw fail(400, 'Institution ID is required');

    const { destinationSemesterId, promotions } = req.body;
    id(destinationSemesterId, 'destinationSemesterId');

    if (sourceSemesterId.toString() === destinationSemesterId.toString()) {
      throw fail(400, 'Destination semester must be different from source semester');
    }

    if (!Array.isArray(promotions) || promotions.length === 0) {
      throw fail(400, 'At least one student promotion record is required');
    }

    const [sourceSemester, destinationSemester] = await Promise.all([
      Semester.findOne({ _id: sourceSemesterId, institutionId }).populate('programId').lean(),
      Semester.findOne({ _id: destinationSemesterId, institutionId }).populate('programId').lean()
    ]);

    if (!sourceSemester) throw fail(404, 'Source semester not found in this institution');
    if (!destinationSemester) throw fail(404, 'Destination semester not found in this institution');

    // Program compatibility check
    const sourceProgId = sourceSemester.programId?._id?.toString() || sourceSemester.programId?.toString();
    const destProgId = destinationSemester.programId?._id?.toString() || destinationSemester.programId?.toString();
    if (sourceProgId !== destProgId) {
      throw fail(400, 'Source and destination semesters must belong to the same academic program');
    }

    const report = {
      total: promotions.length,
      promotedCount: 0,
      detainedCount: 0,
      failedCount: 0,
      completedCount: 0,
      repeatCount: 0,
      withdrawnCount: 0,
      errors: [],
      records: []
    };

    // Pre-cache destination sections and their capacities
    const destSections = await Section.find({ semesterId: destinationSemesterId, institutionId }).lean();
    const destSectionMap = new Map(destSections.map(s => [s._id.toString(), s]));

    const sectionActiveCounts = await StudentEnrollment.aggregate([
      { $match: { semesterId: destinationSemester._id, institutionId, status: 'ACTIVE' } },
      { $group: { _id: '$sectionId', count: { $sum: 1 } } }
    ]);
    const capacityTracker = new Map(destSections.map(s => [s._id.toString(), s.capacity]));
    const currentEnrolledTracker = new Map(destSections.map(s => [s._id.toString(), 0]));
    sectionActiveCounts.forEach(c => currentEnrolledTracker.set(c._id.toString(), c.count));

    for (let i = 0; i < promotions.length; i++) {
      const p = promotions[i];
      const enrollmentId = p.enrollmentId;
      const studentId = p.studentId;
      const outcome = (p.outcome || 'PROMOTED').toUpperCase();
      const destinationSectionId = p.destinationSectionId;
      const note = p.note || `Progression from ${sourceSemester.name} to ${destinationSemester.name}`;

      if (!enrollmentId || !mongoose.Types.ObjectId.isValid(enrollmentId)) {
        report.errors.push({ studentId, index: i, reason: 'Invalid source enrollment ID' });
        continue;
      }

      const sourceEnrollment = await StudentEnrollment.findOne({
        _id: enrollmentId,
        semesterId: sourceSemesterId,
        institutionId,
        status: 'ACTIVE'
      });

      if (!sourceEnrollment) {
        report.errors.push({ studentId, enrollmentId, reason: 'Active source enrollment not found' });
        continue;
      }

      if (outcome === 'PROMOTED') {
        if (!destinationSectionId || !mongoose.Types.ObjectId.isValid(destinationSectionId)) {
          report.errors.push({ studentId, enrollmentId, reason: 'Destination section is required for promotion' });
          continue;
        }

        const secIdStr = destinationSectionId.toString();
        const targetSection = destSectionMap.get(secIdStr);
        if (!targetSection) {
          report.errors.push({ studentId, enrollmentId, reason: 'Destination section does not belong to destination semester' });
          continue;
        }

        const currentActive = currentEnrolledTracker.get(secIdStr) || 0;
        const maxCap = capacityTracker.get(secIdStr) || 0;
        if (currentActive >= maxCap) {
          report.errors.push({ studentId, enrollmentId, reason: `Destination section ${targetSection.name} capacity exceeded (${maxCap})` });
          continue;
        }

        // Prevent duplicate active enrollment in destination semester
        const alreadyInDest = await StudentEnrollment.exists({
          institutionId,
          studentId: sourceEnrollment.studentId,
          semesterId: destinationSemesterId,
          status: 'ACTIVE'
        });
        if (alreadyInDest) {
          report.errors.push({ studentId, enrollmentId, reason: 'Student is already actively enrolled in the destination semester' });
          continue;
        }

        // 1. Mark previous enrollment as PROMOTED (preserves all historical attendance & results intact)
        sourceEnrollment.status = 'PROMOTED';
        sourceEnrollment.progressionOutcome = 'PROMOTED';
        sourceEnrollment.progressionDate = new Date();
        sourceEnrollment.progressionNote = note;
        await sourceEnrollment.save();

        // 2. Create new active enrollment in destination semester
        const newEnrollment = await StudentEnrollment.create({
          institutionId,
          studentId: sourceEnrollment.studentId,
          departmentId: destinationSemester.programId?.departmentId || destinationSemester.departmentId || sourceEnrollment.departmentId,
          programId: destinationSemester.programId?._id || destinationSemester.programId,
          academicYearId: destinationSemester.academicYearId,
          semesterId: destinationSemester._id,
          sectionId: targetSection._id,
          rollNumber: (p.rollNumber || '').trim() || sourceEnrollment.rollNumber,
          enrollmentNumber: (p.enrollmentNumber || '').trim() || sourceEnrollment.enrollmentNumber,
          status: 'ACTIVE',
          promotedFromEnrollmentId: sourceEnrollment._id,
          enrolledAt: new Date()
        });

        currentEnrolledTracker.set(secIdStr, currentActive + 1);
        report.promotedCount += 1;
        report.records.push({ studentId: sourceEnrollment.studentId, outcome: 'PROMOTED', newEnrollmentId: newEnrollment._id });

      } else if (['DETAINED', 'FAILED', 'WITHDRAWN', 'COMPLETED', 'REPEAT'].includes(outcome)) {
        sourceEnrollment.status = outcome;
        sourceEnrollment.progressionOutcome = outcome;
        sourceEnrollment.progressionDate = new Date();
        sourceEnrollment.progressionNote = note;
        await sourceEnrollment.save();

        if (outcome === 'DETAINED') report.detainedCount += 1;
        else if (outcome === 'FAILED') report.failedCount += 1;
        else if (outcome === 'COMPLETED') report.completedCount += 1;
        else if (outcome === 'REPEAT') report.repeatCount += 1;
        else if (outcome === 'WITHDRAWN') report.withdrawnCount += 1;

        report.records.push({ studentId: sourceEnrollment.studentId, outcome });
      } else {
        report.errors.push({ studentId, enrollmentId, reason: `Unrecognized progression outcome: ${outcome}` });
      }
    }

    await logAudit({
      req,
      institutionId,
      action: 'EXECUTE_ACADEMIC_PROGRESSION',
      entityType: 'Semester',
      entityId: sourceSemesterId,
      metadata: {
        sourceSemesterId,
        destinationSemesterId,
        promotedCount: report.promotedCount,
        detainedCount: report.detainedCount,
        failedCount: report.failedCount
      }
    });

    res.json({
      success: true,
      message: `Academic progression completed: ${report.promotedCount} promoted, ${report.detainedCount} detained, ${report.failedCount} failed`,
      report
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Semester-wise Attendance Analytics (section breakdown and student risks)
 */
export const getSemesterAttendanceAnalytics = async (req, res, next) => {
  try {
    const semesterId = id(req.params.semesterId, 'semesterId');
    const institutionId = getTenantId(req);
    const query = { _id: semesterId };
    if (institutionId) query.institutionId = institutionId;

    const semester = await Semester.findOne(query).lean();
    if (!semester) throw fail(404, 'Semester not found');

    const sections = await Section.find({ semesterId, institutionId: semester.institutionId }).lean();
    const sectionIds = sections.map(s => s._id);

    const assignments = await FacultyAssignment.find({
      semesterId,
      institutionId: semester.institutionId,
      status: 'ACTIVE'
    }).lean();
    const assignmentIds = assignments.map(a => a._id);

    const sessions = await AttendanceSession.find({
      facultyAssignmentId: { $in: assignmentIds },
      institutionId: semester.institutionId
    }).lean();
    const sessionIds = sessions.map(s => s._id);

    const records = await AttendanceRecord.aggregate([
      { $match: { sessionId: { $in: sessionIds }, institutionId: semester.institutionId } },
      {
        $lookup: {
          from: 'attendancesessions',
          localField: 'sessionId',
          foreignField: '_id',
          as: 'session'
        }
      },
      { $unwind: '$session' },
      {
        $lookup: {
          from: 'facultyassignments',
          localField: 'session.facultyAssignmentId',
          foreignField: '_id',
          as: 'assignment'
        }
      },
      { $unwind: '$assignment' },
      {
        $group: {
          _id: { sectionId: '$assignment.sectionId', status: '$status' },
          count: { $sum: 1 }
        }
      }
    ]);

    const sectionMetrics = sections.map(sec => {
      const sId = sec._id.toString();
      const secRecords = records.filter(r => r._id.sectionId.toString() === sId);
      const counts = { PRESENT: 0, ABSENT: 0, LATE: 0, EXCUSED: 0 };
      secRecords.forEach(r => { counts[r._id.status] = r.count; });
      const total = counts.PRESENT + counts.ABSENT + counts.LATE + counts.EXCUSED;
      const effective = counts.PRESENT + counts.LATE;
      return {
        sectionId: sec._id,
        sectionName: sec.name,
        sectionCode: sec.code,
        capacity: sec.capacity,
        totalAttendanceMarked: total,
        present: counts.PRESENT,
        absent: counts.ABSENT,
        late: counts.LATE,
        attendancePercentage: total > 0 ? Math.round((effective / total) * 100) : 0
      };
    });

    res.json({
      success: true,
      data: {
        semester,
        totalSessions: sessions.length,
        sectionBreakdown: sectionMetrics
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Semester-wise Assessment Analytics
 */
export const getSemesterAssessmentAnalytics = async (req, res, next) => {
  try {
    const semesterId = id(req.params.semesterId, 'semesterId');
    const institutionId = getTenantId(req);
    const query = { _id: semesterId };
    if (institutionId) query.institutionId = institutionId;

    const semester = await Semester.findOne(query).lean();
    if (!semester) throw fail(404, 'Semester not found');

    const assignments = await FacultyAssignment.find({
      semesterId,
      institutionId: semester.institutionId,
      status: 'ACTIVE'
    }).populate('facultyId', 'fullName').populate('sectionId', 'name code').lean();

    const assignmentIds = assignments.map(a => a._id);
    const assignmentMap = new Map(assignments.map(a => [a._id.toString(), a]));

    const assessments = await Assessment.find({
      facultyAssignmentId: { $in: assignmentIds },
      institutionId: semester.institutionId
    }).lean();

    const assessmentIds = assessments.map(a => a._id);

    const results = await AssessmentResult.aggregate([
      { $match: { assessmentId: { $in: assessmentIds }, institutionId: semester.institutionId } },
      {
        $group: {
          _id: '$assessmentId',
          totalResults: { $sum: 1 },
          publishedCount: { $sum: { $cond: [{ $in: ['$status', ['PUBLISHED', 'CORRECTED']] }, 1, 0] } },
          avgMarks: { $avg: '$marks' },
          highestMarks: { $max: '$marks' },
          lowestMarks: { $min: '$marks' }
        }
      }
    ]);

    const resultsMap = new Map(results.map(r => [r._id.toString(), r]));

    const assessmentList = assessments.map(a => {
      const aId = a._id.toString();
      const resData = resultsMap.get(aId) || { totalResults: 0, publishedCount: 0, avgMarks: 0, highestMarks: 0, lowestMarks: 0 };
      const fa = assignmentMap.get(a.facultyAssignmentId.toString());
      return {
        _id: a._id,
        title: a.title,
        type: a.type,
        maxMarks: a.maxMarks,
        passingMarks: a.passingMarks,
        assessmentDate: a.assessmentDate,
        status: a.status,
        subjectName: fa?.subjectName || '',
        subjectCode: fa?.subjectCode || '',
        sectionName: fa?.sectionId?.name || '',
        facultyName: fa?.facultyId?.fullName || '',
        stats: {
          totalSubmissions: resData.totalResults,
          publishedResults: resData.publishedCount,
          averageMarks: Math.round(resData.avgMarks * 10) / 10,
          highestMarks: resData.highestMarks,
          lowestMarks: resData.lowestMarks,
          averagePercentage: a.maxMarks > 0 ? Math.round((resData.avgMarks / a.maxMarks) * 100) : 0
        }
      };
    });

    res.json({
      success: true,
      data: {
        semester,
        totalAssessments: assessments.length,
        assessments: assessmentList
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Student Academic History (Complete Multi-Semester Transcript)
 */
export const getStudentAcademicHistory = async (req, res, next) => {
  try {
    const studentIdParam = req.params.studentId || req.params.id;
    const studentId = id(studentIdParam, 'studentId');
    const institutionId = getTenantId(req);

    // Security: Student can view their own history; faculty/admin can view students in their institution
    if (req.user.role === 'STUDENT' && req.user.id !== studentId.toString()) {
      throw fail(403, 'Students can only view their own academic history');
    }

    const studentUser = await User.findOne({
      _id: studentId,
      ...(institutionId ? { institutionId } : {})
    }).select('fullName email registrationNumber studentPublicId departmentId institutionId').lean();

    if (!studentUser) throw fail(404, 'Student not found in this institution');

    const enrollments = await StudentEnrollment.find({
      studentId,
      institutionId: studentUser.institutionId
    })
      .populate('academicYearId', 'name startDate endDate isCurrent')
      .populate('semesterId', 'name semesterNumber startDate endDate status')
      .populate('sectionId', 'name code capacity')
      .populate('programId', 'name code degreeType totalSemesters')
      .populate('departmentId', 'name code')
      .sort({ 'academicYearId.startDate': 1, 'semesterId.semesterNumber': 1, createdAt: 1 })
      .lean();

    const enrollmentIds = enrollments.map(e => e._id);

    // Aggregate attendance & assessment results for all enrollments of this student
    const [attendanceAgg, assessmentAgg, participationAgg] = await Promise.all([
      AttendanceRecord.aggregate([
        { $match: { enrollmentId: { $in: enrollmentIds }, institutionId: studentUser.institutionId } },
        {
          $group: {
            _id: '$enrollmentId',
            totalSessions: { $sum: 1 },
            present: { $sum: { $cond: [{ $in: ['$status', ['PRESENT', 'LATE']] }, 1, 0] } },
            absent: { $sum: { $cond: [{ $eq: ['$status', 'ABSENT'] }, 1, 0] } }
          }
        }
      ]),
      AssessmentResult.aggregate([
        { $match: { enrollmentId: { $in: enrollmentIds }, institutionId: studentUser.institutionId, status: { $in: ['PUBLISHED', 'CORRECTED'] } } },
        {
          $lookup: {
            from: 'assessments',
            localField: 'assessmentId',
            foreignField: '_id',
            as: 'assessment'
          }
        },
        { $unwind: '$assessment' },
        {
          $group: {
            _id: '$enrollmentId',
            totalAssessments: { $sum: 1 },
            passedCount: { $sum: { $cond: [{ $gte: ['$marks', '$assessment.passingMarks'] }, 1, 0] } },
            failedCount: { $sum: { $cond: [{ $lt: ['$marks', '$assessment.passingMarks'] }, 1, 0] } },
            avgScore: { $avg: { $multiply: [{ $divide: ['$marks', { $max: ['$assessment.maxMarks', 1] }] }, 100] } }
          }
        }
      ]),
      Participation.aggregate([
        { $match: { enrollmentId: { $in: enrollmentIds }, institutionId: studentUser.institutionId } },
        {
          $group: {
            _id: '$enrollmentId',
            totalActivities: { $sum: 1 },
            totalPoints: { $sum: '$score' }
          }
        }
      ])
    ]);

    const attMap = new Map(attendanceAgg.map(a => [a._id.toString(), a]));
    const assMap = new Map(assessmentAgg.map(a => [a._id.toString(), a]));
    const partMap = new Map(participationAgg.map(p => [p._id.toString(), p]));

    const history = enrollments.map(e => {
      const eId = e._id.toString();
      const att = attMap.get(eId) || { totalSessions: 0, present: 0, absent: 0 };
      const ass = assMap.get(eId) || { totalAssessments: 0, passedCount: 0, failedCount: 0, avgScore: 0 };
      const part = partMap.get(eId) || { totalActivities: 0, totalPoints: 0 };

      const attendancePercentage = att.totalSessions > 0 ? Math.round((att.present / att.totalSessions) * 100) : null;
      const assessmentAverage = ass.totalAssessments > 0 ? Math.round(ass.avgScore) : null;

      return {
        enrollmentId: e._id,
        academicYear: e.academicYearId?.name || '-',
        academicYearId: e.academicYearId?._id || e.academicYearId,
        semesterName: e.semesterId?.name || `Semester ${e.semesterId?.semesterNumber || '-'}`,
        semesterNumber: e.semesterId?.semesterNumber || null,
        semesterId: e.semesterId?._id || e.semesterId,
        sectionName: e.sectionId?.name || '-',
        sectionCode: e.sectionId?.code || '-',
        sectionId: e.sectionId?._id || e.sectionId,
        programName: e.programId?.name || '-',
        programCode: e.programId?.code || '-',
        rollNumber: e.rollNumber,
        enrollmentNumber: e.enrollmentNumber,
        status: e.status,
        enrolledAt: e.enrolledAt,
        progressionOutcome: e.progressionOutcome,
        progressionDate: e.progressionDate,
        progressionNote: e.progressionNote,
        attendance: {
          totalSessions: att.totalSessions,
          present: att.present,
          absent: att.absent,
          percentage: attendancePercentage
        },
        assessments: {
          total: ass.totalAssessments,
          passed: ass.passedCount,
          failed: ass.failedCount,
          averagePercentage: assessmentAverage
        },
        participation: {
          activitiesCount: part.totalActivities,
          points: part.totalPoints
        }
      };
    });

    res.json({
      success: true,
      data: {
        student: studentUser,
        totalTerms: history.length,
        history
      }
    });
  } catch (error) {
    next(error);
  }
};
