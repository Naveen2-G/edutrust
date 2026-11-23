import mongoose from 'mongoose';
import { AssessmentResult } from '../models/AssessmentResult.js';
import { AttendanceRecord } from '../models/AttendanceRecord.js';
import { Participation } from '../models/Participation.js';
import { AcademicRecordRevision } from '../models/AcademicRecordRevision.js';
import { AcademicRecordAnchor } from '../models/AcademicRecordAnchor.js';
import { buildAcademicRecordEnvelope, hashCanonicalAcademicRecord } from './academicRecordIntegrity.js';
import { getBlockchainAdapter } from './blockchainAdapter.js';
import { generateRecordQr } from './qrGenerationService.js';
import { generateSecurePublicId, hashPublicToken } from './verificationLinkService.js';

const RECORD_CONFIG = {
  ASSESSMENT_RESULT: { model: AssessmentResult, typeKey: 'assessmentResult' },
  PARTICIPATION: { model: Participation, typeKey: 'participation' },
  ATTENDANCE_RECORD: { model: AttendanceRecord, typeKey: 'attendanceRecord' }
};

export const normalizeRecordType = (type) => {
  if (!type) return null;
  const upper = String(type).toUpperCase().replace(/[-\s]/g, '_');
  if (RECORD_CONFIG[upper]) return upper;
  if (type === 'assessmentResult') return 'ASSESSMENT_RESULT';
  if (type === 'attendanceRecord') return 'ATTENDANCE_RECORD';
  if (type === 'participation') return 'PARTICIPATION';
  if (upper === 'ATTENDANCE') return 'ATTENDANCE_RECORD';
  if (upper === 'ASSESSMENT') return 'ASSESSMENT_RESULT';
  return null;
};

/**
 * Issue or retrieve a persistent public QR code for an academic record revision
 */
export const issueOrGetRecordQr = async ({ revision, record, recordType }) => {
  let recordPublicId = revision.recordPublicId;

  if (!recordPublicId) {
    recordPublicId = generateSecurePublicId();
    const tokenHash = hashPublicToken(recordPublicId);
    await AcademicRecordRevision.updateOne(
      { _id: revision._id },
      {
        $set: {
          recordPublicId,
          verificationTokenHash: tokenHash,
          verificationTokenIssuedAt: new Date()
        }
      }
    );
    revision.recordPublicId = recordPublicId;
  }

  const { verificationUrl, qrDataUrl } = await generateRecordQr(recordPublicId);
  return {
    verificationUrl,
    qrDataUrl,
    recordType,
    revision: revision.revision,
    recordPublicId
  };
};

/**
 * Publicly verify an academic record by its public identifier or legacy token
 */
export const verifyRecordByPublicId = async (publicIdentifier) => {
  if (typeof publicIdentifier !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(publicIdentifier)) {
    return { status: 'NOT_FOUND', message: 'Verification link is invalid.' };
  }

  if (mongoose.connection.readyState === 0) {
    return { status: 'NOT_FOUND', message: 'Database disconnected.' };
  }

  const tokenHash = hashPublicToken(publicIdentifier);

  // Match either recordPublicId directly or verificationTokenHash for backwards compatibility
  const revision = await AcademicRecordRevision.findOne({
    $or: [
      { recordPublicId: publicIdentifier },
      { verificationTokenHash: tokenHash }
    ]
  }).select('+verificationTokenHash').lean();

  if (!revision) {
    return { status: 'NOT_FOUND', message: 'Verification link not found.' };
  }

  const config = RECORD_CONFIG[revision.recordType];
  if (!config) {
    return { status: 'INVALID', message: 'Unsupported record type in revision.' };
  }

  const record = await config.model.findOne({
    _id: revision.recordId,
    institutionId: revision.institutionId
  }).lean();

  if (!record) {
    return {
      status: 'RECORD_NOT_FOUND',
      recordType: revision.recordType,
      revision: revision.revision,
      message: 'The academic record for this revision is no longer available.'
    };
  }

  let computedHash;
  try {
    const latestRevision = await AcademicRecordRevision.findOne({
      recordType: revision.recordType,
      recordId: revision.recordId,
      institutionId: revision.institutionId
    }).sort({ revision: -1 }).select('_id').lean();

    const envelope = String(latestRevision?._id) === String(revision._id)
      ? await buildAcademicRecordEnvelope({
          recordType: revision.recordType,
          record,
          revision: revision.revision,
          revisionCreatedAt: revision.createdAt
        })
      : revision.envelope;

    computedHash = hashCanonicalAcademicRecord(envelope);
  } catch (error) {
    console.error('[Academic Record Verification] Unable to rebuild hash:', error.message);
    return {
      status: 'VERIFICATION_UNAVAILABLE',
      recordType: revision.recordType,
      revision: revision.revision,
      message: 'The academic record could not be recomputed.'
    };
  }

  if (computedHash !== revision.hash) {
    return {
      status: 'INVALID',
      recordType: revision.recordType,
      revision: revision.revision,
      computedHash,
      storedHash: revision.hash,
      message: 'Academic record hash mismatch. Tampering detected.'
    };
  }

  // Retrieve blockchain anchor evidence
  const anchor = await AcademicRecordAnchor.findOne({
    revisionId: revision._id,
    institutionId: revision.institutionId
  }).lean();

  if (!anchor) {
    return {
      status: 'NOT_ANCHORED',
      recordType: revision.recordType,
      revision: revision.revision,
      computedHash,
      storedHash: revision.hash,
      blockchain: {
        status: 'ANCHOR_MISSING',
        message: 'No blockchain anchor has been submitted for this revision.'
      }
    };
  }

  if (anchor.status !== 'CONFIRMED') {
    return {
      status: 'PENDING',
      recordType: revision.recordType,
      revision: revision.revision,
      computedHash,
      storedHash: revision.hash,
      blockchain: {
        status: anchor.status || 'PENDING',
        transactionId: anchor.transactionId || null,
        message: 'Blockchain anchor is pending confirmation.'
      }
    };
  }

  // Verify anchor proof against Hyperledger Fabric ledger
  try {
    const adapter = await getBlockchainAdapter();
    const committed = await adapter.getAnchor({ anchorKey: anchor.anchorKey });

    const requiredFields = [
      'anchorKey',
      'anchorSchemaVersion',
      'recordType',
      'recordReference',
      'revisionNumber',
      'recordHash',
      'canonicalizationVersion',
      'institutionReference'
    ];

    const matches = requiredFields.every((field) => committed[field] === anchor[field]);

    if (!matches) {
      return {
        status: 'INVALID',
        recordType: revision.recordType,
        revision: revision.revision,
        computedHash,
        storedHash: revision.hash,
        blockchain: {
          status: 'ANCHOR_MISMATCH',
          message: 'Blockchain anchor evidence does not match on-chain ledger.'
        }
      };
    }
  } catch (error) {
    console.error('[Academic Record Verification] Fabric anchor lookup failed:', error.message);
    const isNetworkUnavailable = error.code === 'BLOCKCHAIN_UNAVAILABLE';
    const isAnchorNotFound = error.code === 'ANCHOR_NOT_FOUND';
    return {
      status: isNetworkUnavailable ? 'BLOCKCHAIN_UNAVAILABLE' : isAnchorNotFound ? 'NOT_ANCHORED' : 'ANCHOR_UNVERIFIED',
      recordType: revision.recordType,
      revision: revision.revision,
      computedHash,
      storedHash: revision.hash,
      blockchain: {
        status: isNetworkUnavailable ? 'NETWORK_UNAVAILABLE' : isAnchorNotFound ? 'ANCHOR_MISSING' : 'ANCHOR_UNVERIFIED',
        message: error.message
      }
    };
  }

  return {
    status: 'VALID',
    recordType: revision.recordType,
    revision: revision.revision,
    canonicalizationVersion: revision.canonicalizationVersion,
    computedHash,
    storedHash: revision.hash,
    blockchain: {
      status: 'CONFIRMED',
      transactionId: anchor.transactionId || null,
      anchorId: anchor.onChainAnchorId || null
    }
  };
};
