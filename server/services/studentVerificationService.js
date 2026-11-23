import mongoose from 'mongoose';
import { User } from '../models/User.js';
import { Institution } from '../models/Institution.js';
import { StudentEnrollment } from '../models/StudentEnrollment.js';
import { AttendanceRecord } from '../models/AttendanceRecord.js';
import { AssessmentResult } from '../models/AssessmentResult.js';
import { Assessment } from '../models/Assessment.js';
import { Participation } from '../models/Participation.js';
import { AcademicRecordRevision } from '../models/AcademicRecordRevision.js';
import { AcademicRecordAnchor } from '../models/AcademicRecordAnchor.js';
import {
  generateStudentPublicId,
  generateSecurePublicId,
  hashPublicToken,
  getRecordVerificationUrl
} from './verificationLinkService.js';
import { generateStudentQr } from './qrGenerationService.js';
import { captureAcademicRecordRevision } from './academicRecordIntegrity.js';

/**
 * Ensure an academic record revision has a public identifier, and create revision if missing.
 */
const ensureRevisionAndPublicId = async ({ recordType, record, institutionId }) => {
  let revision = await AcademicRecordRevision.findOne({
    recordType,
    recordId: record._id,
    institutionId
  }).sort({ revision: -1 });

  if (!revision) {
    try {
      revision = await captureAcademicRecordRevision({ recordType, record });
    } catch (err) {
      console.warn(`[Verification] Unable to capture lazy revision for ${recordType} ${record._id}:`, err.message);
    }
  }

  if (revision && !revision.recordPublicId) {
    const recordPublicId = generateSecurePublicId();
    const tokenHash = hashPublicToken(recordPublicId);
    revision.recordPublicId = recordPublicId;
    revision.verificationTokenHash = tokenHash;
    revision.verificationTokenIssuedAt = new Date();
    await AcademicRecordRevision.updateOne(
      { _id: revision._id },
      {
        $set: {
          recordPublicId,
          verificationTokenHash: tokenHash,
          verificationTokenIssuedAt: revision.verificationTokenIssuedAt
        }
      }
    );
  }

  return revision;
};

/**
 * Ensure a student user has a permanent public identifier.
 */
export const ensureStudentPublicId = async (user) => {
  if (user.studentPublicId) {
    return user.studentPublicId;
  }
  const publicId = generateStudentPublicId();
  await User.findByIdAndUpdate(user._id || user.id, { studentPublicId: publicId });
  user.studentPublicId = publicId;
  return publicId;
};

/**
 * Retrieve authorized student passport QR code and verification URL.
 */
export const getStudentPassportQr = async ({ studentId, reqUser }) => {
  let targetUserId = studentId;

  if (studentId === 'me' || !studentId) {
    if (reqUser.role !== 'STUDENT') {
      throw Object.assign(new Error('Only students can request their own passport via "me"'), { status: 400 });
    }
    targetUserId = reqUser.id;
  }

  if (!mongoose.Types.ObjectId.isValid(targetUserId)) {
    throw Object.assign(new Error('Invalid student identifier'), { status: 400 });
  }

  const query = { _id: targetUserId, role: 'STUDENT' };
  if (reqUser.role !== 'SUPER_ADMIN') {
    query.institutionId = reqUser.institutionId;
  }

  const student = await User.findOne(query).select('fullName registrationNumber role institutionId studentPublicId status').lean();
  if (!student) {
    throw Object.assign(new Error('Student not found in authorized institution'), { status: 404 });
  }

  if (reqUser.role === 'STUDENT' && String(student._id) !== String(reqUser.id)) {
    throw Object.assign(new Error('Access denied: Cannot view another student passport'), { status: 403 });
  }

  const studentPublicId = await ensureStudentPublicId(student);
  const institution = await Institution.findById(student.institutionId).select('name code').lean();

  const enrollments = await StudentEnrollment.find({ studentId: student._id, institutionId: student.institutionId })
    .populate('programId', 'name code')
    .populate('departmentId', 'name code')
    .lean();

  const enrollmentIds = enrollments.map((e) => e._id);
  const totalAttendance = await AttendanceRecord.countDocuments({
    institutionId: student.institutionId,
    enrollmentId: { $in: enrollmentIds }
  });
  const totalAssessments = await AssessmentResult.countDocuments({
    institutionId: student.institutionId,
    enrollmentId: { $in: enrollmentIds },
    status: { $in: ['PUBLISHED', 'CORRECTED'] }
  });
  const totalParticipation = await Participation.countDocuments({
    institutionId: student.institutionId,
    enrollmentId: { $in: enrollmentIds }
  });

  const { verificationUrl, qrDataUrl } = await generateStudentQr(studentPublicId);

  return {
    studentPublicId,
    studentId: student.registrationNumber || enrollments[0]?.rollNumber || enrollments[0]?.enrollmentNumber || 'STU-SECURE',
    fullName: student.fullName,
    institution: institution ? { name: institution.name, code: institution.code } : null,
    totalRecords: totalAttendance + totalAssessments + totalParticipation,
    verificationUrl,
    qrDataUrl
  };
};

/**
 * Public Academic Passport lookup by public student identifier.
 * Privacy-preserving: does not expose MongoDB _id, password hash, email, or private contact details.
 */
export const getPublicStudentPassport = async (studentPublicId) => {
  if (!studentPublicId || typeof studentPublicId !== 'string') {
    return null;
  }

  const student = await User.findOne({
    studentPublicId,
    role: 'STUDENT',
    status: { $in: ['ACTIVE', 'INACTIVE'] }
  }).select('fullName registrationNumber institutionId status studentPublicId').lean();

  if (!student) {
    return null;
  }

  const institution = await Institution.findOne({
    _id: student.institutionId,
    status: 'ACTIVE'
  }).select('name code city state logo').lean();

  if (!institution) {
    return null;
  }

  const enrollments = await StudentEnrollment.find({
    studentId: student._id,
    institutionId: student.institutionId
  })
    .populate('programId', 'name code degreeType')
    .populate('departmentId', 'name code')
    .populate('academicYearId', 'name')
    .populate('semesterId', 'name semesterNumber')
    .populate('sectionId', 'name code')
    .lean();

  const enrollmentIds = enrollments.map((e) => e._id);
  const primaryEnrollment = enrollments.find((e) => e.status === 'ACTIVE') || enrollments[0];

  // Fetch Attendance Records
  const attendanceRecords = await AttendanceRecord.find({
    institutionId: student.institutionId,
    enrollmentId: { $in: enrollmentIds }
  })
    .populate({
      path: 'sessionId',
      select: 'date type topic facultyAssignmentId',
      populate: {
        path: 'facultyAssignmentId',
        select: 'subjectName subjectCode'
      }
    })
    .sort({ createdAt: -1 })
    .lean();

  const totalAttendance = attendanceRecords.length;
  let presentCount = 0;
  const subjectMap = new Map();

  for (const record of attendanceRecords) {
    const isPresent = record.status === 'PRESENT';
    if (isPresent) presentCount++;

    const session = record.sessionId;
    const assignment = session?.facultyAssignmentId;
    const subjectName = assignment?.subjectName || assignment?.subjectCode || 'General Subject';

    if (!subjectMap.has(subjectName)) {
      subjectMap.set(subjectName, {
        subjectName,
        subjectCode: assignment?.subjectCode || '',
        totalSessions: 0,
        presentSessions: 0
      });
    }

    const sub = subjectMap.get(subjectName);
    sub.totalSessions += 1;
    if (isPresent) sub.presentSessions += 1;
  }

  const subjectAttendance = Array.from(subjectMap.values()).map((sub) => ({
    subjectName: sub.subjectName,
    subjectCode: sub.subjectCode,
    totalSessions: sub.totalSessions,
    presentSessions: sub.presentSessions,
    percentage: sub.totalSessions > 0 ? Math.round((sub.presentSessions / sub.totalSessions) * 100) : 0
  }));

  const overallAttendancePercentage = totalAttendance > 0 ? Math.round((presentCount / totalAttendance) * 100) : 0;

  // Fetch published Assessment Results
  const assessmentResults = await AssessmentResult.find({
    institutionId: student.institutionId,
    enrollmentId: { $in: enrollmentIds },
    status: { $in: ['PUBLISHED', 'CORRECTED'] }
  })
    .populate({
      path: 'assessmentId',
      select: 'title type maxMarks passingMarks assessmentDate facultyAssignmentId status',
      match: { status: 'PUBLISHED' },
      populate: {
        path: 'facultyAssignmentId',
        select: 'subjectName subjectCode'
      }
    })
    .sort({ createdAt: -1 })
    .lean();

  const pendingAssessmentsCount = await AssessmentResult.countDocuments({
    institutionId: student.institutionId,
    enrollmentId: { $in: enrollmentIds },
    status: { $in: ['DRAFT', 'SUBMITTED', 'PENDING'] }
  });

  const validAssessments = assessmentResults.filter((r) => r.assessmentId != null);
  const totalAssessments = validAssessments.length;

  // Fetch Participation records
  const participationRecords = await Participation.find({
    institutionId: student.institutionId,
    enrollmentId: { $in: enrollmentIds }
  })
    .populate({
      path: 'facultyAssignmentId',
      select: 'subjectName subjectCode'
    })
    .sort({ date: -1 })
    .lean();

  // Find all revisions and anchors for these records
  const allRecordIds = [
    ...attendanceRecords.map((r) => r._id),
    ...validAssessments.map((r) => r._id),
    ...participationRecords.map((r) => r._id)
  ];

  const revisions = await AcademicRecordRevision.find({
    institutionId: student.institutionId,
    recordId: { $in: allRecordIds }
  }).lean();

  const revisionIds = revisions.map((r) => r._id);
  const anchors = await AcademicRecordAnchor.find({
    institutionId: student.institutionId,
    revisionId: { $in: revisionIds }
  }).lean();

  const revisionByRecordId = new Map();
  for (const rev of revisions) {
    const existing = revisionByRecordId.get(String(rev.recordId));
    if (!existing || rev.revision > existing.revision) {
      revisionByRecordId.set(String(rev.recordId), rev);
    }
  }

  const anchorByRevisionId = new Map();
  for (const anc of anchors) {
    anchorByRevisionId.set(String(anc.revisionId), anc);
  }

  let totalVerifiedRecords = 0;
  const verifiableRecords = [];

  // Helper to package verifiable record
  const addVerifiableRecord = (record, type, title, subjectName, date, displayStatus) => {
    const rev = revisionByRecordId.get(String(record._id));
    if (!rev) return;

    const anchor = anchorByRevisionId.get(String(rev._id));
    const isAnchored = anchor?.status === 'CONFIRMED';
    if (isAnchored) totalVerifiedRecords++;

    const publicToken = rev.recordPublicId || null;

    verifiableRecords.push({
      recordPublicId: publicToken,
      type,
      title: title || `${type} Record`,
      subject: subjectName,
      date,
      status: displayStatus,
      revision: rev.revision,
      isAnchored,
      blockchainStatus: anchor?.status || 'NOT_ANCHORED',
      transactionId: anchor?.transactionId || null,
      verificationUrl: publicToken ? getRecordVerificationUrl(publicToken) : null
    });
  };

  for (const rec of attendanceRecords.slice(0, 50)) {
    const session = rec.sessionId;
    const assignment = session?.facultyAssignmentId;
    addVerifiableRecord(
      rec,
      'ATTENDANCE',
      session?.topic || 'Session Attendance',
      assignment?.subjectName || assignment?.subjectCode || 'General Subject',
      session?.date || rec.createdAt,
      rec.status
    );
  }

  for (const rec of validAssessments.slice(0, 50)) {
    const assessment = rec.assessmentId;
    const assignment = assessment?.facultyAssignmentId;
    addVerifiableRecord(
      rec,
      'ASSESSMENT',
      assessment?.title || 'Academic Assessment',
      assignment?.subjectName || assignment?.subjectCode || 'General Subject',
      assessment?.assessmentDate || rec.createdAt,
      `${rec.marks}/${assessment?.maxMarks ?? '—'} Marks (${rec.grade || 'GRADED'})`
    );
  }

  for (const rec of participationRecords.slice(0, 50)) {
    const assignment = rec.facultyAssignmentId;
    addVerifiableRecord(
      rec,
      'PARTICIPATION',
      rec.description || `${rec.activityType} Participation`,
      assignment?.subjectName || assignment?.subjectCode || 'General Subject',
      rec.date || rec.createdAt,
      `${rec.score} points`
    );
  }

  return {
    student: {
      studentPublicId: student.studentPublicId,
      studentId: student.registrationNumber || primaryEnrollment?.rollNumber || primaryEnrollment?.enrollmentNumber || 'STU-SECURE',
      fullName: student.fullName,
      institution: {
        name: institution.name,
        code: institution.code,
        city: institution.city,
        state: institution.state
      },
      program: primaryEnrollment?.programId?.name || 'Undergraduate Program',
      department: primaryEnrollment?.departmentId?.name || 'Department',
      academicStatus: student.status || 'ACTIVE'
    },
    summary: {
      totalAttendance,
      presentAttendance: presentCount,
      absentAttendance: Math.max(0, totalAttendance - presentCount),
      overallAttendancePercentage,
      subjectAttendance,
      totalAssessments,
      publishedAssessments: totalAssessments,
      pendingAssessments: pendingAssessmentsCount,
      totalParticipation: participationRecords.length,
      totalAcademicRecords: totalAttendance + totalAssessments + participationRecords.length,
      totalVerifiedRecords
    },
    records: verifiableRecords
  };
};

/**
 * Public lookup for student attendance records with server-side pagination, date filtering, and descending sort.
 */
export const getStudentAttendanceRecords = async ({
  studentPublicId,
  page = 1,
  limit = 10,
  startDate,
  endDate,
  subject
}) => {
  if (!studentPublicId || typeof studentPublicId !== 'string') {
    return null;
  }

  const student = await User.findOne({
    studentPublicId,
    role: 'STUDENT',
    status: { $in: ['ACTIVE', 'INACTIVE'] }
  }).select('fullName registrationNumber institutionId status studentPublicId').lean();

  if (!student) {
    return null;
  }

  const institution = await Institution.findOne({
    _id: student.institutionId,
    status: 'ACTIVE'
  }).select('name code city state logo').lean();

  if (!institution) {
    return null;
  }

  const enrollments = await StudentEnrollment.find({
    studentId: student._id,
    institutionId: student.institutionId
  })
    .populate('programId', 'name code degreeType')
    .populate('departmentId', 'name code')
    .lean();

  const enrollmentIds = enrollments.map((e) => e._id);
  const primaryEnrollment = enrollments.find((e) => e.status === 'ACTIVE') || enrollments[0];

  // Fetch all attendance records for the student's enrollments
  const allRecords = await AttendanceRecord.find({
    institutionId: student.institutionId,
    enrollmentId: { $in: enrollmentIds }
  })
    .populate({
      path: 'sessionId',
      select: 'date type topic facultyAssignmentId',
      populate: {
        path: 'facultyAssignmentId',
        select: 'subjectName subjectCode'
      }
    })
    .lean();

  // Summary counts across all sessions
  const totalSessionsAll = allRecords.length;
  let presentAll = 0;
  let absentAll = 0;
  let lateAll = 0;
  let excusedAll = 0;
  const subjectsSet = new Set();

  for (const r of allRecords) {
    if (r.status === 'PRESENT') presentAll++;
    else if (r.status === 'ABSENT') absentAll++;
    else if (r.status === 'LATE') lateAll++;
    else if (r.status === 'EXCUSED') excusedAll++;

    const subj = r.sessionId?.facultyAssignmentId?.subjectName;
    if (subj) subjectsSet.add(subj);
  }

  // Filter records
  let filtered = allRecords;

  if (startDate || endDate) {
    const start = startDate ? new Date(startDate) : null;
    if (start) start.setHours(0, 0, 0, 0);
    const end = endDate ? new Date(endDate) : null;
    if (end) end.setHours(23, 59, 59, 999);

    filtered = filtered.filter((r) => {
      const d = r.sessionId?.date ? new Date(r.sessionId.date) : new Date(r.createdAt);
      if (start && d < start) return false;
      if (end && d > end) return false;
      return true;
    });
  }

  if (subject && subject !== 'ALL') {
    const subLower = subject.toLowerCase().trim();
    filtered = filtered.filter((r) => {
      const assignment = r.sessionId?.facultyAssignmentId;
      const name = assignment?.subjectName?.toLowerCase() || '';
      const code = assignment?.subjectCode?.toLowerCase() || '';
      return name.includes(subLower) || code.includes(subLower);
    });
  }

  // Sort descending by session date (newest first)
  filtered.sort((a, b) => {
    const dateA = a.sessionId?.date ? new Date(a.sessionId.date).getTime() : new Date(a.createdAt).getTime();
    const dateB = b.sessionId?.date ? new Date(b.sessionId.date).getTime() : new Date(b.createdAt).getTime();
    if (dateB !== dateA) return dateB - dateA;
    return String(b._id).localeCompare(String(a._id));
  });

  const parsedPage = Math.max(1, parseInt(page, 10) || 1);
  const parsedLimit = Math.min(50, Math.max(1, parseInt(limit, 10) || 10));
  const totalRecords = filtered.length;
  const totalPages = Math.ceil(totalRecords / parsedLimit) || 1;
  const startIndex = (parsedPage - 1) * parsedLimit;
  const paginatedSlice = filtered.slice(startIndex, startIndex + parsedLimit);

  // Look up revisions and anchors for this page's records
  const sliceIds = paginatedSlice.map((r) => r._id);
  const revisions = await AcademicRecordRevision.find({
    institutionId: student.institutionId,
    recordType: 'ATTENDANCE_RECORD',
    recordId: { $in: sliceIds }
  }).lean();

  const revByRecordId = new Map();
  for (const rev of revisions) {
    const existing = revByRecordId.get(String(rev.recordId));
    if (!existing || rev.revision > existing.revision) {
      revByRecordId.set(String(rev.recordId), rev);
    }
  }

  const anchorList = await AcademicRecordAnchor.find({
    institutionId: student.institutionId,
    revisionId: { $in: revisions.map((r) => r._id) }
  }).lean();

  const anchorByRevisionId = new Map(anchorList.map((a) => [String(a.revisionId), a]));

  const records = [];
  for (const rec of paginatedSlice) {
    let rev = revByRecordId.get(String(rec._id));
    if (!rev || !rev.recordPublicId) {
      rev = await ensureRevisionAndPublicId({
        recordType: 'ATTENDANCE_RECORD',
        record: rec,
        institutionId: student.institutionId
      });
    }

    const anchor = rev ? anchorByRevisionId.get(String(rev._id)) : null;
    const session = rec.sessionId;
    const assignment = session?.facultyAssignmentId;
    const recordPublicId = rev?.recordPublicId || null;
    const isAnchored = anchor?.status === 'CONFIRMED';

    records.push({
      _id: rec._id,
      recordType: 'ATTENDANCE_RECORD',
      recordPublicId,
      date: session?.date || rec.createdAt,
      subject: assignment?.subjectName || assignment?.subjectCode || 'General Subject',
      subjectCode: assignment?.subjectCode || '',
      sessionTopic: session?.topic || 'Class Session',
      sessionType: session?.type || 'REGULAR',
      status: rec.status,
      note: rec.note || '',
      revision: rev?.revision || 1,
      recordHash: rev?.hash || null,
      isAnchored,
      blockchainStatus: anchor?.status || 'NOT_ANCHORED',
      transactionId: anchor?.transactionId || null,
      verificationUrl: recordPublicId ? getRecordVerificationUrl(recordPublicId) : null
    });
  }

  return {
    student: {
      studentPublicId: student.studentPublicId,
      studentId: student.registrationNumber || primaryEnrollment?.rollNumber || primaryEnrollment?.enrollmentNumber || 'STU-SECURE',
      fullName: student.fullName,
      institution: {
        name: institution.name,
        code: institution.code
      },
      program: primaryEnrollment?.programId?.name || 'Undergraduate Program',
      academicStatus: student.status || 'ACTIVE'
    },
    summary: {
      totalSessions: totalSessionsAll,
      present: presentAll,
      absent: absentAll,
      late: lateAll,
      excused: excusedAll,
      overallPercentage: totalSessionsAll > 0 ? Math.round((presentAll / totalSessionsAll) * 100) : 0
    },
    records,
    pagination: {
      page: parsedPage,
      limit: parsedLimit,
      totalRecords,
      totalPages
    },
    availableSubjects: Array.from(subjectsSet).sort()
  };
};

/**
 * Public lookup for student assessment records with server-side pagination, date filtering, and descending sort.
 */
export const getStudentAssessmentRecords = async ({
  studentPublicId,
  page = 1,
  limit = 10,
  startDate,
  endDate,
  subject
}) => {
  if (!studentPublicId || typeof studentPublicId !== 'string') {
    return null;
  }

  const student = await User.findOne({
    studentPublicId,
    role: 'STUDENT',
    status: { $in: ['ACTIVE', 'INACTIVE'] }
  }).select('fullName registrationNumber institutionId status studentPublicId').lean();

  if (!student) {
    return null;
  }

  const institution = await Institution.findOne({
    _id: student.institutionId,
    status: 'ACTIVE'
  }).select('name code city state logo').lean();

  if (!institution) {
    return null;
  }

  const enrollments = await StudentEnrollment.find({
    studentId: student._id,
    institutionId: student.institutionId
  })
    .populate('programId', 'name code degreeType')
    .populate('departmentId', 'name code')
    .lean();

  const enrollmentIds = enrollments.map((e) => e._id);
  const primaryEnrollment = enrollments.find((e) => e.status === 'ACTIVE') || enrollments[0];

  // Fetch published assessment results
  const publishedResults = await AssessmentResult.find({
    institutionId: student.institutionId,
    enrollmentId: { $in: enrollmentIds },
    status: { $in: ['PUBLISHED', 'CORRECTED'] }
  })
    .populate({
      path: 'assessmentId',
      select: 'title type maxMarks passingMarks assessmentDate facultyAssignmentId status',
      match: { status: 'PUBLISHED' },
      populate: {
        path: 'facultyAssignmentId',
        select: 'subjectName subjectCode'
      }
    })
    .lean();

  const pendingCount = await AssessmentResult.countDocuments({
    institutionId: student.institutionId,
    enrollmentId: { $in: enrollmentIds },
    status: { $in: ['DRAFT', 'SUBMITTED', 'PENDING'] }
  });

  const validAssessments = publishedResults.filter((r) => r.assessmentId != null);
  const totalAssessmentsAll = validAssessments.length;
  const subjectsSet = new Set();

  for (const r of validAssessments) {
    const subj = r.assessmentId?.facultyAssignmentId?.subjectName;
    if (subj) subjectsSet.add(subj);
  }

  // Filter
  let filtered = validAssessments;

  if (startDate || endDate) {
    const start = startDate ? new Date(startDate) : null;
    if (start) start.setHours(0, 0, 0, 0);
    const end = endDate ? new Date(endDate) : null;
    if (end) end.setHours(23, 59, 59, 999);

    filtered = filtered.filter((r) => {
      const d = r.assessmentId?.assessmentDate ? new Date(r.assessmentId.assessmentDate) : new Date(r.createdAt);
      if (start && d < start) return false;
      if (end && d > end) return false;
      return true;
    });
  }

  if (subject && subject !== 'ALL') {
    const subLower = subject.toLowerCase().trim();
    filtered = filtered.filter((r) => {
      const assignment = r.assessmentId?.facultyAssignmentId;
      const name = assignment?.subjectName?.toLowerCase() || '';
      const code = assignment?.subjectCode?.toLowerCase() || '';
      return name.includes(subLower) || code.includes(subLower);
    });
  }

  // Sort descending by assessmentDate (newest first)
  filtered.sort((a, b) => {
    const dateA = a.assessmentId?.assessmentDate ? new Date(a.assessmentId.assessmentDate).getTime() : new Date(a.createdAt).getTime();
    const dateB = b.assessmentId?.assessmentDate ? new Date(b.assessmentId.assessmentDate).getTime() : new Date(b.createdAt).getTime();
    if (dateB !== dateA) return dateB - dateA;
    return String(b._id).localeCompare(String(a._id));
  });

  const parsedPage = Math.max(1, parseInt(page, 10) || 1);
  const parsedLimit = Math.min(50, Math.max(1, parseInt(limit, 10) || 10));
  const totalRecords = filtered.length;
  const totalPages = Math.ceil(totalRecords / parsedLimit) || 1;
  const startIndex = (parsedPage - 1) * parsedLimit;
  const paginatedSlice = filtered.slice(startIndex, startIndex + parsedLimit);

  // Look up revisions and anchors
  const sliceIds = paginatedSlice.map((r) => r._id);
  const revisions = await AcademicRecordRevision.find({
    institutionId: student.institutionId,
    recordType: 'ASSESSMENT_RESULT',
    recordId: { $in: sliceIds }
  }).lean();

  const revByRecordId = new Map();
  for (const rev of revisions) {
    const existing = revByRecordId.get(String(rev.recordId));
    if (!existing || rev.revision > existing.revision) {
      revByRecordId.set(String(rev.recordId), rev);
    }
  }

  const anchorList = await AcademicRecordAnchor.find({
    institutionId: student.institutionId,
    revisionId: { $in: revisions.map((r) => r._id) }
  }).lean();

  const anchorByRevisionId = new Map(anchorList.map((a) => [String(a.revisionId), a]));

  const records = [];
  for (const rec of paginatedSlice) {
    let rev = revByRecordId.get(String(rec._id));
    if (!rev || !rev.recordPublicId) {
      rev = await ensureRevisionAndPublicId({
        recordType: 'ASSESSMENT_RESULT',
        record: rec,
        institutionId: student.institutionId
      });
    }

    const anchor = rev ? anchorByRevisionId.get(String(rev._id)) : null;
    const assessment = rec.assessmentId;
    const assignment = assessment?.facultyAssignmentId;
    const recordPublicId = rev?.recordPublicId || null;
    const isAnchored = anchor?.status === 'CONFIRMED';

    records.push({
      _id: rec._id,
      recordType: 'ASSESSMENT_RESULT',
      recordPublicId,
      date: assessment?.assessmentDate || rec.createdAt,
      subject: assignment?.subjectName || assignment?.subjectCode || 'General Subject',
      subjectCode: assignment?.subjectCode || '',
      title: assessment?.title || 'Academic Assessment',
      assessmentType: assessment?.type || 'ASSESSMENT',
      marks: rec.marks,
      maxMarks: assessment?.maxMarks ?? 100,
      passingMarks: assessment?.passingMarks ?? 40,
      grade: rec.grade || (rec.marks >= (assessment?.passingMarks ?? 40) ? 'PASS' : 'FAIL'),
      status: rec.status,
      feedback: rec.feedback || '',
      revision: rev?.revision || 1,
      recordHash: rev?.hash || null,
      isAnchored,
      blockchainStatus: anchor?.status || 'NOT_ANCHORED',
      transactionId: anchor?.transactionId || null,
      verificationUrl: recordPublicId ? getRecordVerificationUrl(recordPublicId) : null
    });
  }

  return {
    student: {
      studentPublicId: student.studentPublicId,
      studentId: student.registrationNumber || primaryEnrollment?.rollNumber || primaryEnrollment?.enrollmentNumber || 'STU-SECURE',
      fullName: student.fullName,
      institution: {
        name: institution.name,
        code: institution.code
      },
      program: primaryEnrollment?.programId?.name || 'Undergraduate Program',
      academicStatus: student.status || 'ACTIVE'
    },
    summary: {
      totalAssessments: totalAssessmentsAll,
      publishedAssessments: totalAssessmentsAll,
      pendingAssessments: pendingCount
    },
    records,
    pagination: {
      page: parsedPage,
      limit: parsedLimit,
      totalRecords,
      totalPages
    },
    availableSubjects: Array.from(subjectsSet).sort()
  };
};
