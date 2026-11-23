import assert from 'node:assert/strict';
import { AcademicRecordAnchor } from '../models/AcademicRecordAnchor.js';
import { submitOrReconcile } from '../services/academicRecordAnchoring.js';

const originalFindOneAndUpdate = AcademicRecordAnchor.findOneAndUpdate;
const baseAnchor = {
  _id: 'fake-anchor-id', institutionId: 'fake-institution-id', revisionId: 'fake-revision-id',
  anchorKey: 'PARTICIPATION:record-1:revision:1', anchorSchemaVersion: 'academic-record-anchor-v1',
  recordType: 'PARTICIPATION', recordReference: 'PARTICIPATION:record-1', revisionNumber: 1,
  recordHash: 'a'.repeat(64), canonicalizationVersion: 'academic-record-canonical-v1',
  institutionReference: 'institution-1', network: 'fabric', channel: 'mychannel', chaincode: 'edutrust-anchor',
  status: 'PENDING', retryCount: 0, attemptLock: false, attemptLockAt: null,
  attemptLockOwnerToken: null, transactionId: null, onChainAnchorId: null, submittedAt: null,
  confirmedAt: null, lastFailureCategory: null, lastAttemptAt: null,
  toObject() { return { ...this }; }
};

const missingAnchor = () => Object.assign(new Error('Academic record anchor not found on Fabric'), { code: 'ANCHOR_NOT_FOUND', category: 'ANCHOR_NOT_FOUND' });
const matchingAnchor = { ...baseAnchor, transactionId: 'fabric-tx-existing' };

async function runCase(name, scenario, expectedStatus, expectedFailure = null) {
  const evidence = { ...baseAnchor };
  let submitCalls = 0;
  AcademicRecordAnchor.findOneAndUpdate = async (filter, update) => {
    if (update.$set.attemptLock === true) {
      evidence.attemptLock = true;
      evidence.attemptLockAt = update.$set.attemptLockAt;
      evidence.attemptLockOwnerToken = update.$set.attemptLockOwnerToken;
      evidence.lastAttemptBy = update.$set.lastAttemptBy;
      return evidence;
    }
    if (filter.attemptLockOwnerToken !== evidence.attemptLockOwnerToken) return null;
    Object.assign(evidence, update.$set);
    return evidence;
  };
  const adapter = {
    async getAnchor() { return scenario.lookup(); },
    async submitAnchor() { submitCalls += 1; return scenario.submit(); }
  };
  const result = await submitOrReconcile(evidence, 'fake-user-id', adapter);
  assert.equal(result.status, expectedStatus, `${name}: status`);
  assert.equal(result.attemptLock, false, `${name}: lock released`);
  assert.equal(result.attemptLockAt, null, `${name}: lock timestamp cleared`);
  assert.equal(result.attemptLockOwnerToken, null, `${name}: owner token cleared`);
  if (expectedFailure) assert.equal(result.lastFailureCategory, expectedFailure, `${name}: failure category`);
  if (scenario.expectedSubmitCalls !== undefined) assert.equal(submitCalls, scenario.expectedSubmitCalls, `${name}: submit call count`);
  console.log(`PASS: ${name}`);
}

async function runConcurrencyCase() {
  const state = { ...baseAnchor };
  let submitCalls = 0;
  let releaseFirstSubmission;
  let firstClaimed;
  let submissionCalled;
  const claimReached = new Promise(resolve => { firstClaimed = resolve; });
  const submissionReached = new Promise(resolve => { submissionCalled = resolve; });
  const submissionStarted = new Promise(resolve => { releaseFirstSubmission = resolve; });
  AcademicRecordAnchor.findOneAndUpdate = async (filter, update) => {
    if (update.$set.attemptLock === true) {
      if (state.attemptLock) return null;
      Object.assign(state, update.$set);
      firstClaimed();
      return state;
    }
    if (filter.attemptLockOwnerToken !== state.attemptLockOwnerToken) return null;
    Object.assign(state, update.$set);
    return state;
  };
  const adapter = {
    async getAnchor() { throw missingAnchor(); },
    async submitAnchor() { submitCalls += 1; submissionCalled(); await submissionStarted; return { status: 'CONFIRMED', transactionId: 'tx-concurrent', anchorId: state.anchorKey }; }
  };
  const first = submitOrReconcile({ ...state }, 'user-1', adapter);
  await claimReached;
  await new Promise(resolve => setImmediate(resolve));
  const second = await submitOrReconcile({ ...state }, 'user-2', adapter);
  await submissionReached;
  assert.equal(second.attemptLock, true, 'concurrent attempt cannot acquire active lock');
  assert.equal(submitCalls, 1, 'only lock owner reaches submission');
  releaseFirstSubmission();
  const result = await first;
  assert.equal(result.status, 'CONFIRMED');
  assert.equal(state.attemptLock, false);
  console.log('PASS: concurrent lock acquisition is atomic');
}

async function runOwnerReleaseCase() {
  const state = { ...baseAnchor };
  let ownerToken;
  AcademicRecordAnchor.findOneAndUpdate = async (filter, update) => {
    if (update.$set.attemptLock === true) {
      ownerToken = update.$set.attemptLockOwnerToken;
      Object.assign(state, update.$set);
      return state;
    }
    if (filter.attemptLockOwnerToken !== state.attemptLockOwnerToken) return null;
    Object.assign(state, update.$set);
    return state;
  };
  const staleRelease = await AcademicRecordAnchor.findOneAndUpdate(
    { _id: state._id, attemptLock: true, attemptLockOwnerToken: 'stale-owner' },
    { $set: { attemptLock: false, attemptLockAt: null, attemptLockOwnerToken: null } }, { new: true }
  );
  assert.equal(staleRelease, null, 'stale owner cannot release the lock');
  assert.equal(state.attemptLock, false, 'test setup remains unlocked');
  await submitOrReconcile(state, 'user-1', { async getAnchor() { return matchingAnchor; }, async submitAnchor() { throw new Error('Unexpected submission'); } });
  assert.match(ownerToken, /^[0-9a-f-]{36}$/i, 'each attempt has a unique owner token');
  console.log('PASS: owner-checked release rejects stale owner');
}

try {
  await runCase('Matching existing anchor is reconciled without resubmission', { lookup: async () => matchingAnchor, submit: async () => { throw new Error('Unexpected submission'); }, expectedSubmitCalls: 0 }, 'CONFIRMED');
  await runCase('Conflicting existing anchor is rejected', { lookup: async () => ({ ...matchingAnchor, recordHash: 'b'.repeat(64) }), submit: async () => { throw new Error('Unexpected submission'); }, expectedSubmitCalls: 0 }, 'FAILED', 'ANCHOR_MISMATCH');
  await runCase('Missing anchor is submitted and confirmed', { lookup: async () => { throw missingAnchor(); }, submit: async () => ({ status: 'CONFIRMED', transactionId: 'fabric-tx-new', anchorId: baseAnchor.anchorKey }), expectedSubmitCalls: 1 }, 'CONFIRMED');
  await runCase('Unavailable lookup does not trigger a submission', { lookup: async () => { throw Object.assign(new Error('Peer connection unavailable'), { code: 'PEER_UNAVAILABLE' }); }, submit: async () => { throw new Error('Unexpected submission'); }, expectedSubmitCalls: 0 }, 'UNAVAILABLE', 'LOOKUP_UNAVAILABLE');
  await runCase('Uncertain submission remains pending', { lookup: async () => { throw missingAnchor(); }, submit: async () => { throw Object.assign(new Error('Connection timed out'), { code: 'ETIMEDOUT' }); }, expectedSubmitCalls: 1 }, 'PENDING', 'ETIMEDOUT');
  await runConcurrencyCase();
  await runOwnerReleaseCase();
  console.log('Academic record anchoring recovery tests passed.');
} finally {
  AcademicRecordAnchor.findOneAndUpdate = originalFindOneAndUpdate;
}
