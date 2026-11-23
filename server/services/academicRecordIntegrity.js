import { createHash } from 'node:crypto';
import { Assessment } from '../models/Assessment.js';
import { AttendanceSession } from '../models/AttendanceSession.js';
import { FacultyAssignment } from '../models/FacultyAssignment.js';
import { StudentEnrollment } from '../models/StudentEnrollment.js';
import { AcademicRecordRevision } from '../models/AcademicRecordRevision.js';
import { generateSecurePublicId, hashPublicToken } from './verificationLinkService.js';

export const CANONICALIZATION_VERSION = 'academic-record-canonical-v1';

const id = value => value == null ? null : String(value._id || value);
const date = value => value == null ? null : new Date(value).toISOString();
const finiteNumber = (value, field) => {
  const number = Number(value);
  if (!Number.isFinite(number)) throw new Error(`Invalid numeric field: ${field}`);
  return Object.is(number, -0) ? 0 : number;
};

const normalize = value => {
  if (value === undefined || value === null) return null;
  if (value instanceof Date) return date(value);
  if (typeof value === 'number') return Number.isFinite(value) ? (Object.is(value, -0) ? 0 : value) : (() => { throw new Error('Non-finite number cannot be canonicalized'); })();
  if (typeof value === 'string') return value;
  if (typeof value === 'boolean') return value;
  if (Array.isArray(value)) return value.map(normalize);
  if (typeof value === 'object') return Object.keys(value).sort().reduce((result, key) => {
    result[key] = normalize(value[key]);
    return result;
  }, {});
  throw new Error(`Unsupported canonical value: ${typeof value}`);
};

export const canonicalizeAcademicRecord = envelope => JSON.stringify(normalize(envelope));
export const hashCanonicalAcademicRecord = envelope => createHash('sha256').update(canonicalizeAcademicRecord(envelope), 'utf8').digest('hex');

const contextFor = async ({ enrollmentId, facultyAssignmentId }) => {
  const [enrollment, assignment] = await Promise.all([
    StudentEnrollment.findById(enrollmentId).select('institutionId studentId programId academicYearId semesterId sectionId').lean(),
    FacultyAssignment.findById(facultyAssignmentId).select('institutionId programId academicYearId semesterId sectionId subjectName subjectCode').lean()
  ]);
  if (!enrollment || !assignment || String(enrollment.institutionId) !== String(assignment.institutionId)) {
    throw new Error('Academic record references are incomplete');
  }
  return {
    enrollmentId: id(enrollment._id),
    studentReference: id(enrollment.studentId),
    programId: id(enrollment.programId),
    academicYearId: id(enrollment.academicYearId),
    semesterId: id(enrollment.semesterId),
    sectionId: id(enrollment.sectionId),
    facultyAssignmentId: id(assignment._id),
    subjectName: assignment.subjectName,
    subjectCode: assignment.subjectCode
  };
};

export const buildAcademicRecordEnvelope = async ({ recordType, record, revision, revisionCreatedAt }) => {
  let context;
  let data;
  let provenance;
  if (recordType === 'ASSESSMENT_RESULT') {
    const assessment = await Assessment.findById(record.assessmentId).select('title type assessmentDate maxMarks passingMarks status facultyAssignmentId').lean();
    if (!assessment) throw new Error('Assessment reference is incomplete');
    context = await contextFor({ enrollmentId: record.enrollmentId, facultyAssignmentId: assessment.facultyAssignmentId });
    data = {
      assessmentId: id(assessment._id),
      title: assessment.title,
      type: assessment.type,
      assessmentDate: date(assessment.assessmentDate),
      maxMarks: finiteNumber(assessment.maxMarks, 'maxMarks'),
      passingMarks: finiteNumber(assessment.passingMarks, 'passingMarks'),
      marks: finiteNumber(record.marks, 'marks'),
      grade: record.grade || '',
      feedback: record.feedback || '',
      status: record.status
    };
    provenance = {
      createdBy: id(record.createdBy),
      createdAt: date(record.createdAt),
      updatedBy: id(record.updatedBy),
      updatedAt: date(record.updatedAt),
      submittedBy: id(record.submittedBy),
      submittedAt: date(record.submittedAt),
      approvedBy: id(record.approvedBy),
      approvedAt: date(record.approvedAt),
      publishedBy: id(record.publishedBy),
      publishedAt: date(record.publishedAt)
    };
  } else if (recordType === 'PARTICIPATION') {
    context = await contextFor({ enrollmentId: record.enrollmentId, facultyAssignmentId: record.facultyAssignmentId });
    data = {
      activityDate: date(record.date),
      activityType: record.activityType,
      description: record.description,
      score: finiteNumber(record.score, 'score')
    };
    provenance = {
      createdBy: id(record.createdBy),
      createdAt: date(record.createdAt),
      updatedBy: id(record.updatedBy),
      updatedAt: date(record.updatedAt)
    };
  } else if (recordType === 'ATTENDANCE_RECORD') {
    const session = await AttendanceSession.findById(record.sessionId).select('facultyAssignmentId date type topic').lean();
    if (!session) throw new Error('Attendance session reference is incomplete');
    context = await contextFor({ enrollmentId: record.enrollmentId, facultyAssignmentId: session.facultyAssignmentId });
    data = {
      sessionId: id(session._id),
      activityDate: date(session.date),
      sessionType: session.type,
      topic: session.topic || '',
      status: record.status
    };
    provenance = {
      createdAt: date(record.createdAt),
      updatedAt: date(record.updatedAt)
    };
  } else {
    throw new Error(`Unsupported academic record type: ${recordType}`);
  }
  return {
    schemaVersion: 'module4-academic-record-v1',
    canonicalizationVersion: CANONICALIZATION_VERSION,
    recordType,
    recordId: id(record._id),
    institutionId: id(record.institutionId),
    academicContext: context,
    data,
    provenance,
    revision,
    createdAt: date(record.createdAt),
    revisionCreatedAt: date(revisionCreatedAt)
  };
};

export const captureAcademicRecordRevision = async ({ recordType, record, actorUserId }) => {
  const revision = (await AcademicRecordRevision.findOne({
    recordType,
    recordId: record._id
  }).sort({ revision: -1 }).select('revision').lean())?.revision + 1 || 1;
  const revisionCreatedAt = new Date();
  const envelope = await buildAcademicRecordEnvelope({ recordType, record, revision, revisionCreatedAt });
  const hash = hashCanonicalAcademicRecord(envelope);
  const recordPublicId = generateSecurePublicId();
  const verificationTokenHash = hashPublicToken(recordPublicId);
  const evidence = await AcademicRecordRevision.create({
    institutionId: record.institutionId,
    recordType,
    recordId: record._id,
    revision,
    hash,
    canonicalizationVersion: CANONICALIZATION_VERSION,
    envelope,
    actorUserId: actorUserId || null,
    recordPublicId,
    verificationTokenHash,
    verificationTokenIssuedAt: revisionCreatedAt,
    createdAt: revisionCreatedAt
  });
  return evidence;
};
