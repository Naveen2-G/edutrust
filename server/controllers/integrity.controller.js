import mongoose from 'mongoose';
import { Assessment } from '../models/Assessment.js';
import { AssessmentResult } from '../models/AssessmentResult.js';
import { AttendanceRecord } from '../models/AttendanceRecord.js';
import { AttendanceSession } from '../models/AttendanceSession.js';
import { FacultyAssignment } from '../models/FacultyAssignment.js';
import { Participation } from '../models/Participation.js';
import { AcademicRecordRevision } from '../models/AcademicRecordRevision.js';
import { StudentEnrollment } from '../models/StudentEnrollment.js';
import { buildAcademicRecordEnvelope, captureAcademicRecordRevision, hashCanonicalAcademicRecord } from '../services/academicRecordIntegrity.js';
import { AcademicRecordAnchor } from '../models/AcademicRecordAnchor.js';
import { createOrGetAnchor, submitOrReconcile, verifyAnchor } from '../services/academicRecordAnchoring.js';
import { createVerificationQr, verifyPublicQrToken } from '../services/qrVerification.js';
import { logAudit } from '../utils/auditLogger.js';

const types = {
  assessmentResult: { model: AssessmentResult, recordType: 'ASSESSMENT_RESULT' },
  participation: { model: Participation, recordType: 'PARTICIPATION' },
  attendanceRecord: { model: AttendanceRecord, recordType: 'ATTENDANCE_RECORD' }
};
const fail = (status, message) => Object.assign(new Error(message), { status });
const validId = value => {
  if (!mongoose.Types.ObjectId.isValid(value)) throw fail(400, 'Invalid academic record id');
  return value;
};

const institutionQuery = req => {
  if (req.user.role !== 'SUPER_ADMIN') return { institutionId: req.user.institutionId };
  if (!req.query.institutionId || !mongoose.Types.ObjectId.isValid(req.query.institutionId)) throw fail(400, 'institutionId is required for Super Admin verification');
  return { institutionId: req.query.institutionId };
};

export const authorizedRecord = async (req, type, recordId) => {
  const config = types[type];
  if (!config) throw fail(400, 'Unsupported academic record type');
  const record = await config.model.findOne({ _id: validId(recordId), ...institutionQuery(req) }).lean();
  if (!record) throw fail(404, 'Academic record not found');
  const enrollmentId = record.enrollmentId;
  if (req.user.role === 'STUDENT') {
    const enrollment = await StudentEnrollment.findOne({ _id: enrollmentId, studentId: req.user.id, institutionId: req.user.institutionId }).select('_id').lean();
    if (!enrollment) throw fail(404, 'Academic record not found');
    if (type === 'assessmentResult') {
      const assessment = await Assessment.findOne({ _id: record.assessmentId, status: 'PUBLISHED', ...institutionQuery(req) }).select('_id').lean();
      if (!assessment || !['PUBLISHED', 'CORRECTED'].includes(record.status)) throw fail(404, 'Academic record not found');
    }
  } else if (req.user.role === 'FACULTY') {
    const assignmentId = type === 'assessmentResult'
      ? (await Assessment.findById(record.assessmentId).select('facultyAssignmentId').lean())?.facultyAssignmentId
      : type === 'participation'
        ? record.facultyAssignmentId
        : (await AttendanceSession.findById(record.sessionId).select('facultyAssignmentId').lean())?.facultyAssignmentId;
    const assignment = await FacultyAssignment.findOne({ _id: assignmentId, facultyId: req.user.id, ...institutionQuery(req) }).select('_id').lean();
    if (!assignment) throw fail(404, 'Academic record not found');
  }
  return { record, recordType: config.recordType };
};

const authorizeHistoricalRevision = async (req, revision) => {
  const institutionScope = institutionQuery(req);
  if (String(revision.institutionId) !== String(institutionScope.institutionId || revision.institutionId)) {
    throw fail(404, 'Academic record not found');
  }

  if (req.user.role === 'STUDENT') {
    if (revision.envelope?.academicContext?.studentReference !== req.user.id) {
      throw fail(404, 'Academic record not found');
    }
    if (
      revision.recordType === 'ASSESSMENT_RESULT' &&
      !['PUBLISHED', 'CORRECTED'].includes(revision.envelope?.data?.status)
    ) {
      throw fail(404, 'Academic record not found');
    }
  } else if (req.user.role === 'FACULTY') {
    const facultyAssignmentId = revision.envelope?.academicContext?.facultyAssignmentId;
    const assignment = await FacultyAssignment.findOne({
      _id: facultyAssignmentId,
      facultyId: req.user.id,
      institutionId: req.user.institutionId,
      status: 'ACTIVE'
    }).select('_id').lean();
    if (!assignment) throw fail(404, 'Academic record not found');
  }
};

const historicalRevisionForMissingRecord = async (req, type, recordId) => {
  const config = types[type];
  const revision = await AcademicRecordRevision.findOne({
    recordType: config.recordType,
    recordId,
    ...institutionQuery(req)
  }).sort({ revision: -1 }).lean();
  if (!revision) throw fail(404, 'Academic record not found');
  await authorizeHistoricalRevision(req, revision);
  return revision;
};

export const verifyAcademicRecord = async (req, res, next) => {
  try {
    const type = req.params.recordType;
    const recordId = validId(req.params.recordId);
    const config = types[type];
    if (!config) throw fail(400, 'Unsupported academic record type');
    const record = await config.model.findOne({ _id: recordId, ...institutionQuery(req) }).lean();
    if (!record) {
      const revision = await historicalRevisionForMissingRecord(req, type, recordId);
      const anchor = await AcademicRecordAnchor.findOne({
        revisionId: revision._id,
        institutionId: revision.institutionId
      }).select('status transactionId').lean();
      return res.json({
        success: true,
        data: {
          result: 'HISTORICAL_SOURCE_RECORD_UNAVAILABLE',
          recordType: revision.recordType,
          recordId,
          revision: revision.revision,
          canonicalizationVersion: revision.canonicalizationVersion,
          message: 'The source academic record is unavailable; the retained revision hash was not recomputed.',
          blockchain: anchor
            ? {
                status: 'BLOCKCHAIN_EVIDENCE_UNVERIFIED',
                anchorStatus: anchor.status,
                transactionId: anchor.transactionId || null,
                message: 'Blockchain evidence was not verified because the source academic record is unavailable.'
              }
            : {
                status: 'ANCHOR_MISSING',
                message: 'No blockchain anchor has been submitted for this revision.'
              }
        }
      });
    }

    const { recordType } = await authorizedRecord(req, type, recordId);
    const latest = await AcademicRecordRevision.findOne({ recordType, recordId: record._id, ...institutionQuery(req) }).sort({ revision: -1 }).lean();
    if (!latest) {
      return res.json({ success: true, data: { result: 'HISTORICAL_REVISION_UNAVAILABLE', recordType, recordId: record._id, message: 'No integrity revision was recorded for this legacy academic record.' } });
    }
    const envelope = await buildAcademicRecordEnvelope({
      recordType,
      record,
      revision: latest.revision,
      revisionCreatedAt: latest.envelope.revisionCreatedAt
    });
    const computedHash = hashCanonicalAcademicRecord(envelope);
    const result = computedHash === latest.hash ? 'HASH_COMPUTED' : 'HASH_MISMATCH';
    const anchor = await AcademicRecordAnchor.findOne({ revisionId: latest._id, institutionId: latest.institutionId }).lean();
    const blockchain = anchor
      ? await verifyAnchor(await AcademicRecordAnchor.findById(anchor._id))
      : { status: 'ANCHOR_MISSING', message: 'No blockchain anchor has been submitted for this revision.' };
    res.json({
      success: true,
      data: {
        result,
        recordType,
        recordId: record._id,
        revision: latest.revision,
        canonicalizationVersion: latest.canonicalizationVersion,
        computedHash,
        storedHash: latest.hash,
        blockchain
      }
    });
  } catch (error) {
    if (error.status) return next(error);
    console.error('[Integrity Verification Error]', error.message);
    res.status(500).json({
      success: false,
      data: { result: 'VERIFICATION_ERROR' },
      message: 'Academic record integrity verification failed.'
    });
  }
};

const authorizedRevision = async (req, type, recordId) => {
  const { record, recordType } = await authorizedRecord(req, type, recordId);
  let revision = await AcademicRecordRevision.findOne({ recordType, recordId: record._id, ...institutionQuery(req) }).sort({ revision: -1 });
  if (!revision) {
    revision = await captureAcademicRecordRevision({ recordType, record, actorUserId: req.user.id });
  }
  return { record, revision };
};

export const anchorAcademicRecord = async (req, res, next) => {
  try {
    if (!['SUPER_ADMIN', 'INSTITUTION_ADMIN', 'FACULTY'].includes(req.user.role)) throw fail(403, 'Administrative authorization required');
    const { revision } = await authorizedRevision(req, req.params.recordType, req.params.recordId);
    const evidence = await createOrGetAnchor({
      revisionId: revision._id,
      institutionId: revision.institutionId,
      institutionReference: String(revision.institutionId),
      actorUserId: req.user.id
    });
    await logAudit({ req, institutionId: revision.institutionId, action: 'ACADEMIC_RECORD_ANCHOR_REQUESTED', entityType: 'AcademicRecordRevision', entityId: revision._id, metadata: { status: evidence.status, transactionId: evidence.transactionId || null, revision: revision.revision } });
    res.status(evidence.status === 'CONFIRMED' || evidence.status === 'PENDING' ? 200 : 503).json({
      success: evidence.status !== 'FAILED' && evidence.status !== 'UNAVAILABLE',
      data: {
        status: evidence.status,
        anchorId: evidence._id,
        transactionId: evidence.transactionId,
        retryCount: evidence.retryCount,
        lastFailureCategory: evidence.lastFailureCategory
      }
    });
  } catch (error) { next(error); }
};

export const retryAcademicRecordAnchor = async (req, res, next) => {
  try {
    if (!['SUPER_ADMIN', 'INSTITUTION_ADMIN'].includes(req.user.role)) throw fail(403, 'Institution administrator authorization required');
    const { revision } = await authorizedRevision(req, req.params.recordType, req.params.recordId);
    const evidence = await AcademicRecordAnchor.findOne({ revisionId: revision._id, ...institutionQuery(req) });
    if (!evidence) throw fail(404, 'Blockchain anchor not found');
    const updated = await submitOrReconcile(evidence, req.user.id);
    await logAudit({ req, institutionId: revision.institutionId, action: 'ACADEMIC_RECORD_ANCHOR_RETRIED', entityType: 'AcademicRecordRevision', entityId: revision._id, metadata: { status: updated.status, transactionId: updated.transactionId || null, revision: revision.revision } });
    res.status(updated.status === 'CONFIRMED' || updated.status === 'PENDING' ? 200 : 503).json({
      success: updated.status === 'CONFIRMED' || updated.status === 'PENDING',
      data: { status: updated.status, anchorId: updated._id, transactionId: updated.transactionId, retryCount: updated.retryCount, lastFailureCategory: updated.lastFailureCategory }
    });
  } catch (error) { next(error); }
};

export const issueAcademicRecordQr = async (req, res, next) => {
  try {
    const { revision, record, recordType } = await authorizedRevision(req, req.params.recordType, req.params.recordId);
    const qr = await createVerificationQr({ revision, record, recordType });
    res.status(200).json({ success: true, data: qr });
  } catch (error) { next(error); }
};

export const verifyAcademicRecordQr = async (req, res, next) => {
  try {
    const result = await verifyPublicQrToken(req.params.token);
    const statusCode = result.status === 'VALID' || result.status === 'INVALID' ? 200 : result.status === 'NOT_FOUND' || result.status === 'RECORD_NOT_FOUND' ? 404 : result.status === 'ANCHOR_MISSING' || result.status === 'ANCHOR_PENDING' || result.status === 'BLOCKCHAIN_UNAVAILABLE' || result.status === 'ANCHOR_UNVERIFIED' || result.status === 'VERIFICATION_UNAVAILABLE' ? 503 : 400;
    res.status(statusCode).json({ success: result.status === 'VALID', data: result });
  } catch (error) { next(error); }
};

export const getNetworkStatus = async (req, res, next) => {
  try {
    if (!['SUPER_ADMIN', 'INSTITUTION_ADMIN'].includes(req.user.role)) throw fail(403, 'Administrative authorization required');
    const adapter = await (await import('../services/blockchainAdapter.js')).getBlockchainAdapter();
    res.json({ success: true, data: await adapter.getNetworkStatus() });
  } catch (error) { next(error); }
};
