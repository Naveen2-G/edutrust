import crypto from 'node:crypto';
import { AcademicRecordAnchor } from '../models/AcademicRecordAnchor.js';
import { AcademicRecordRevision } from '../models/AcademicRecordRevision.js';
import { getBlockchainAdapter } from './blockchainAdapter.js';

const schemaVersion = 'academic-record-anchor-v1';
let anchorIndexCleanup;
const anchorFor = (revision, institutionReference) => ({
  anchorSchemaVersion: schemaVersion,
  recordType: revision.recordType,
  recordReference: `${revision.recordType}:${revision.recordId}`,
  revisionNumber: revision.revision,
  recordHash: revision.hash,
  canonicalizationVersion: revision.canonicalizationVersion,
  institutionReference
});

const ownerToken = () => crypto.randomUUID();

const ensureAnchorIndexes = async () => {
  if (!anchorIndexCleanup) {
    anchorIndexCleanup = AcademicRecordAnchor.collection.dropIndex('attemptLockOwnerToken_1')
      .catch(error => {
        if (error.code !== 27 && error.codeName !== 'IndexNotFound') throw error;
      });
  }
  await anchorIndexCleanup;
};

export const createOrGetAnchor = async ({ revisionId, institutionId, institutionReference, actorUserId }) => {
  const revision = await AcademicRecordRevision.findOne({ _id: revisionId, institutionId }).lean();
  if (!revision) throw Object.assign(new Error('Academic revision not found'), { status: 404 });
  const anchor = anchorFor(revision, institutionReference);
  const anchorKey = `${anchor.recordReference}:revision:${anchor.revisionNumber}`;
  let evidence = await AcademicRecordAnchor.findOne({ anchorKey, institutionId, revisionId: revision._id });
  if (!evidence) {
    evidence = await AcademicRecordAnchor.create({
      institutionId, revisionId: revision._id, anchorKey, ...anchor,
      network: process.env.FABRIC_NETWORK || 'fabric',
      channel: process.env.FABRIC_CHANNEL || 'not-configured',
      chaincode: process.env.FABRIC_CHAINCODE || 'not-configured',
      attemptLockOwnerToken: ownerToken()
    });
  }
  return submitOrReconcile(evidence, actorUserId);
};

const anchorMatches = (committed, expected) => committed &&
  committed.anchorKey === expected.anchorKey &&
  committed.anchorSchemaVersion === expected.anchorSchemaVersion &&
  committed.recordType === expected.recordType &&
  committed.recordReference === expected.recordReference &&
  committed.revisionNumber === expected.revisionNumber &&
  committed.recordHash === expected.recordHash &&
  committed.canonicalizationVersion === expected.canonicalizationVersion &&
  committed.institutionReference === expected.institutionReference;

export const submitOrReconcile = async (evidence, actorUserId, adapterOverride = null) => {
  if (evidence.status === 'CONFIRMED') return evidence;

  const attemptLockOwnerToken = ownerToken();
  const claimed = await AcademicRecordAnchor.findOneAndUpdate(
    { _id: evidence._id, attemptLock: { $ne: true } },
    { $set: { attemptLock: true, attemptLockAt: new Date(), attemptLockOwnerToken, lastAttemptBy: actorUserId } },
    { new: true }
  );
  if (!claimed) return evidence;

  const now = new Date();
  let submissionStarted = false;
  const update = {};
  try {
    const adapter = adapterOverride || await getBlockchainAdapter();
    const expected = claimed.toObject();
    let committed = null;
    try {
      committed = await adapter.getAnchor(expected);
    } catch (lookupError) {
      if (lookupError.code !== 'ANCHOR_NOT_FOUND') {
        throw Object.assign(new Error('Unable to determine whether the anchor already exists on Fabric'), { code: 'BLOCKCHAIN_UNAVAILABLE', category: 'LOOKUP_UNAVAILABLE' });
      }
    }

    if (committed) {
      if (!anchorMatches(committed, expected)) {
        update.status = 'FAILED';
        update.lastFailureCategory = 'ANCHOR_MISMATCH';
      } else {
        update.status = 'CONFIRMED';
        update.transactionId = committed.transactionId || claimed.transactionId;
        update.onChainAnchorId = committed.anchorKey;
        update.confirmedAt = claimed.confirmedAt || now;
        update.lastFailureCategory = null;
      }
    } else {
      submissionStarted = true;
      const submitted = await adapter.submitAnchor(expected);
      update.status = submitted.status === 'CONFIRMED' ? 'CONFIRMED' : 'PENDING';
      update.transactionId = submitted.transactionId || claimed.transactionId;
      update.onChainAnchorId = submitted.anchorId || claimed.onChainAnchorId;
      update.submittedAt = claimed.submittedAt || now;
      update.confirmedAt = submitted.confirmedAt || claimed.confirmedAt;
      update.lastFailureCategory = null;
    }
  } catch (error) {
    update.status = error.code === 'FABRIC_COMMIT_FAILED' ? 'FAILED' : error.code === 'BLOCKCHAIN_UNAVAILABLE' ? 'UNAVAILABLE' : submissionStarted ? 'PENDING' : 'UNAVAILABLE';
    update.lastFailureCategory = error.category || error.code || 'SUBMISSION_OUTCOME_UNCERTAIN';
    update.retryCount = (claimed.retryCount || 0) + 1;
    update.submittedAt = claimed.submittedAt || now;
  }

  update.lastAttemptAt = now;
  const released = await AcademicRecordAnchor.findOneAndUpdate(
    { _id: claimed._id, attemptLock: true, attemptLockOwnerToken },
    { $set: { ...update, attemptLock: false, attemptLockAt: null, attemptLockOwnerToken: null } },
    { new: true }
  );
  return released || claimed;
};

export const verifyAnchor = async evidence => {
  const adapter = await getBlockchainAdapter();
  try {
    const result = await adapter.verifyAnchor(evidence.toObject());
    return result.matches ? { status: 'ANCHOR_CONFIRMED', transactionId: evidence.transactionId, confirmedAt: evidence.confirmedAt, onChain: result.committed } : { status: 'ANCHOR_MISMATCH', transactionId: evidence.transactionId, onChain: result.committed };
  } catch (error) {
    if (error.code === 'ANCHOR_NOT_FOUND') return { status: 'ANCHOR_MISSING', message: 'The blockchain anchor was not found.' };
    if (error.code === 'BLOCKCHAIN_UNAVAILABLE') return { status: 'BLOCKCHAIN_UNAVAILABLE', message: error.category || 'Blockchain network is unavailable.' };
    return { status: 'ANCHOR_UNVERIFIED', message: error.category || error.code || 'Blockchain verification failed' };
  }
};

export const retryPendingAnchors = async (limit = 10) => {
  await ensureAnchorIndexes();
  const staleLockAt = new Date(Date.now() - 60000);
  await AcademicRecordAnchor.updateMany(
    { attemptLock: true, attemptLockAt: { $lte: staleLockAt } },
    { $set: { attemptLock: false, attemptLockAt: null, attemptLockOwnerToken: null } }
  );
  const anchors = await AcademicRecordAnchor.find({
    status: { $in: ['PENDING', 'UNAVAILABLE', 'FAILED'] },
    attemptLock: { $ne: true },
    $or: [{ lastAttemptAt: null }, { lastAttemptAt: { $lte: new Date(Date.now() - 30000) } }]
  }).sort({ lastAttemptAt: 1 }).limit(limit);
  for (const anchor of anchors) {
    await submitOrReconcile(anchor, anchor.lastAttemptBy || null);
  }
  return anchors.length;
};
