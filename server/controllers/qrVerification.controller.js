import mongoose from 'mongoose';
import { authorizedRecord } from './integrity.controller.js';
import { AssessmentResult } from '../models/AssessmentResult.js';
import { AttendanceRecord } from '../models/AttendanceRecord.js';
import { Participation } from '../models/Participation.js';
import { AcademicRecordRevision } from '../models/AcademicRecordRevision.js';
import { AcademicRecordAnchor } from '../models/AcademicRecordAnchor.js';
import { captureAcademicRecordRevision, buildAcademicRecordEnvelope, hashCanonicalAcademicRecord } from '../services/academicRecordIntegrity.js';
import { verifyAnchor } from '../services/academicRecordAnchoring.js';
import {
  getStudentPassportQr,
  getPublicStudentPassport,
  getStudentAttendanceRecords,
  getStudentAssessmentRecords
} from '../services/studentVerificationService.js';
import { issueOrGetRecordQr, verifyRecordByPublicId, normalizeRecordType } from '../services/academicRecordVerificationService.js';
import { generateRecordQr } from '../services/qrGenerationService.js';

const fail = (status, message) => Object.assign(new Error(message), { status });

const validId = (value) => {
  if (!mongoose.Types.ObjectId.isValid(value)) throw fail(400, 'Invalid record identifier');
  return value;
};

const resolveRecordType = async (recordId, explicitType, institutionId) => {
  if (explicitType) {
    const normalized = normalizeRecordType(explicitType);
    if (normalized) {
      const typeKey = normalized === 'ASSESSMENT_RESULT' ? 'assessmentResult' : normalized === 'ATTENDANCE_RECORD' ? 'attendanceRecord' : 'participation';
      return { typeKey, recordType: normalized };
    }
  }

  const id = validId(recordId);
  const instQuery = institutionId ? { institutionId } : {};

  const [hasAttendance, hasAssessment, hasParticipation] = await Promise.all([
    AttendanceRecord.exists({ _id: id, ...instQuery }),
    AssessmentResult.exists({ _id: id, ...instQuery }),
    Participation.exists({ _id: id, ...instQuery })
  ]);

  if (hasAttendance) return { typeKey: 'attendanceRecord', recordType: 'ATTENDANCE_RECORD' };
  if (hasAssessment) return { typeKey: 'assessmentResult', recordType: 'ASSESSMENT_RESULT' };
  if (hasParticipation) return { typeKey: 'participation', recordType: 'PARTICIPATION' };

  throw fail(404, 'Academic record not found in authorized institution');
};

/**
 * GET /api/qr/student/:studentId
 * Generates or retrieves permanent student QR code
 */
export const getStudentQr = async (req, res, next) => {
  try {
    const data = await getStudentPassportQr({
      studentId: req.params.studentId || 'me',
      reqUser: req.user
    });
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/qr/record/:recordId or /api/qr/record/:recordType/:recordId
 * Generates on-demand individual academic record QR code
 */
export const getRecordQr = async (req, res, next) => {
  try {
    const rawType = req.params.recordType || req.query.recordType;
    const recordId = validId(req.params.recordId);
    const { typeKey, recordType } = await resolveRecordType(
      recordId,
      rawType,
      req.user.role === 'SUPER_ADMIN' ? null : req.user.institutionId
    );

    const { record } = await authorizedRecord(req, typeKey, recordId);
    let revision = await AcademicRecordRevision.findOne({
      recordType,
      recordId: record._id,
      institutionId: record.institutionId
    }).sort({ revision: -1 });

    if (!revision) {
      revision = await captureAcademicRecordRevision({
        recordType,
        record,
        actorUserId: req.user.id
      });
    }

    const qrData = await issueOrGetRecordQr({
      revision,
      record,
      recordType
    });

    res.status(200).json({ success: true, data: qrData });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/verify/student/:studentPublicId
 * Dedicated public Academic Passport endpoint
 */
export const verifyStudentPublicPassport = async (req, res, next) => {
  try {
    const studentPublicId = req.params.studentPublicId;
    const passport = await getPublicStudentPassport(studentPublicId);

    if (!passport) {
      return res.status(404).json({
        success: false,
        message: 'Academic Passport not found for the requested public identifier.'
      });
    }

    res.status(200).json({ success: true, data: passport });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/verify/student/:studentPublicId/attendance
 * Public endpoint for paginated and filtered attendance records
 */
export const getStudentAttendancePublic = async (req, res, next) => {
  try {
    const studentPublicId = req.params.studentPublicId;
    const { page, limit, startDate, endDate, subject } = req.query;

    const data = await getStudentAttendanceRecords({
      studentPublicId,
      page,
      limit,
      startDate,
      endDate,
      subject
    });

    if (!data) {
      return res.status(404).json({
        success: false,
        message: 'Student attendance records not found for the requested public identifier.'
      });
    }

    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/verify/student/:studentPublicId/assessments
 * Public endpoint for paginated and filtered assessment records
 */
export const getStudentAssessmentsPublic = async (req, res, next) => {
  try {
    const studentPublicId = req.params.studentPublicId;
    const { page, limit, startDate, endDate, subject } = req.query;

    const data = await getStudentAssessmentRecords({
      studentPublicId,
      page,
      limit,
      startDate,
      endDate,
      subject
    });

    if (!data) {
      return res.status(404).json({
        success: false,
        message: 'Student assessment records not found for the requested public identifier.'
      });
    }

    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/verify/record/:recordPublicId
 * Dedicated public individual academic record verification endpoint
 */
export const verifyRecordPublic = async (req, res, next) => {
  try {
    const result = await verifyRecordByPublicId(req.params.recordPublicId);
    const isSuccess = result.status === 'VALID';
    const statusCode =
      result.status === 'VALID' || result.status === 'INVALID'
        ? 200
        : result.status === 'NOT_FOUND' || result.status === 'RECORD_NOT_FOUND'
        ? 404
        : 503;

    res.status(statusCode).json({ success: isSuccess, data: result });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/verify/record/:recordPublicId/qr
 * Public endpoint to generate on-demand QR code for a public record identifier
 */
export const getPublicRecordQr = async (req, res, next) => {
  try {
    const recordPublicId = req.params.recordPublicId;
    if (!recordPublicId || !/^[A-Za-z0-9_-]{43}$/.test(recordPublicId)) {
      return res.status(400).json({ success: false, message: 'Invalid record public identifier.' });
    }

    const qrData = await generateRecordQr(recordPublicId);
    res.status(200).json({
      success: true,
      data: {
        recordPublicId,
        verificationUrl: qrData.verificationUrl,
        qrDataUrl: qrData.qrDataUrl
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/records/:recordId/integrity
 * Verifies integrity and blockchain anchor status for an academic record
 */
export const getRecordIntegrity = async (req, res, next) => {
  try {
    const rawType = req.params.recordType || req.query.recordType;
    const recordId = validId(req.params.recordId);
    const { typeKey, recordType } = await resolveRecordType(
      recordId,
      rawType,
      req.user.role === 'SUPER_ADMIN' ? null : req.user.institutionId
    );

    const { record } = await authorizedRecord(req, typeKey, recordId);

    const latest = await AcademicRecordRevision.findOne({
      recordType,
      recordId: record._id,
      institutionId: record.institutionId
    }).sort({ revision: -1 }).lean();

    if (!latest) {
      return res.json({
        success: true,
        data: {
          result: 'HISTORICAL_REVISION_UNAVAILABLE',
          recordType,
          recordId: record._id,
          message: 'No integrity revision was recorded for this academic record.'
        }
      });
    }

    const envelope = await buildAcademicRecordEnvelope({
      recordType,
      record,
      revision: latest.revision,
      revisionCreatedAt: latest.envelope?.revisionCreatedAt || latest.createdAt
    });

    const computedHash = hashCanonicalAcademicRecord(envelope);
    const result = computedHash === latest.hash ? 'HASH_COMPUTED' : 'HASH_MISMATCH';
    const anchor = await AcademicRecordAnchor.findOne({
      revisionId: latest._id,
      institutionId: latest.institutionId
    }).lean();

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
    next(error);
  }
};
