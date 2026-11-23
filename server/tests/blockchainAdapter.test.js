import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { AcademicRecordAnchor } from '../models/AcademicRecordAnchor.js';
import { submitAnchorWithAdapter, unavailableAdapter, createFabricAdapter } from '../services/blockchainAdapter.js';

const anchor = {
  anchorSchemaVersion: 'academic-record-anchor-v1',
  recordType: 'PARTICIPATION',
  recordReference: 'PARTICIPATION:record-1',
  revisionNumber: 1,
  recordHash: 'a'.repeat(64),
  canonicalizationVersion: 'academic-record-canonical-v1',
  institutionReference: 'institution-1'
};

let calls = 0;
const confirmed = { submitAnchor: async value => { calls += 1; return { status: 'CONFIRMED', transactionId: 'tx-1', anchorId: value.recordReference }; } };
assert.deepEqual(await submitAnchorWithAdapter(confirmed, anchor), { status: 'CONFIRMED', transactionId: 'tx-1', anchorId: 'PARTICIPATION:record-1' });
assert.equal(calls, 1);

const pending = { submitAnchor: async () => ({ status: 'PENDING', transactionId: 'tx-2' }) };
assert.equal((await submitAnchorWithAdapter(pending, anchor)).status, 'PENDING');
await assert.rejects(() => submitAnchorWithAdapter(confirmed, { ...anchor, recordHash: 'bad' }), /Invalid anchor hash/);
await assert.rejects(() => unavailableAdapter.submitAnchor(anchor), error => error.code === 'BLOCKCHAIN_UNAVAILABLE');

const lookupOnlyAnchor = { anchorKey: 'PARTICIPATION:record-1:revision:1' };
await assert.rejects(
  () => unavailableAdapter.getAnchor(lookupOnlyAnchor),
  error => error.code === 'BLOCKCHAIN_UNAVAILABLE'
);
await assert.rejects(
  () => unavailableAdapter.getAnchor({ ...lookupOnlyAnchor, recordHash: 'bad' }),
  error => error.code === 'BLOCKCHAIN_UNAVAILABLE'
);
console.log('Blockchain adapter tests passed: validated submission, confirmed/pending states, invalid payloads and unavailable network');

// Full-field verification tests against the actual Fabric adapter method.
const verificationAnchor = {
  anchorKey: 'PARTICIPATION:record-1:revision:1',
  anchorSchemaVersion: 'academic-record-anchor-v1',
  recordType: 'PARTICIPATION',
  recordReference: 'PARTICIPATION:record-1',
  revisionNumber: 1,
  recordHash: 'a'.repeat(64),
  canonicalizationVersion: 'academic-record-canonical-v1',
  institutionReference: 'institution-1'
};

let committedAnchor = { ...verificationAnchor };

const mockContract = {
  async evaluateTransaction(name, key) {
    assert.equal(name, 'GetAnchor');
    assert.equal(key, verificationAnchor.anchorKey);
    return Buffer.from(JSON.stringify(committedAnchor));
  }
};

const mockGateway = {
  getNetwork() {
    return {
      getContract() {
        return mockContract;
      }
    };
  },
  close() {}
};

const adapter = createFabricAdapter({
  connect: async () => mockGateway,
  identity: value => value,
  signers: { newPrivateKeySigner: value => value },
  getConnectionOverride: async () => mockGateway
});

assert.equal((await adapter.verifyAnchor(verificationAnchor)).matches, true);

const lookupOnlyResult = await adapter.getAnchor({ anchorKey: verificationAnchor.anchorKey });
assert.deepEqual(lookupOnlyResult, committedAnchor);
const persistedAnchor = new AcademicRecordAnchor({
  ...verificationAnchor,
  institutionId: new mongoose.Types.ObjectId(),
  revisionId: new mongoose.Types.ObjectId(),
  network: 'fabric',
  channel: 'mychannel',
  chaincode: 'edutrust-anchor'
});
assert.equal((await adapter.verifyAnchor(persistedAnchor.toObject())).matches, true);
await assert.rejects(
  () => adapter.verifyAnchor({ ...verificationAnchor, recordHash: 'invalid' }),
  /Invalid anchor hash/
);

const notFoundAdapter = createFabricAdapter({
  connect: async () => mockGateway,
  identity: value => value,
  signers: { newPrivateKeySigner: value => value },
  getConnectionOverride: async () => ({
    ...mockGateway,
    getNetwork() {
      return {
        getContract() {
          return {
            async evaluateTransaction() {
              throw new Error('EDUTRUST_ANCHOR_NOT_FOUND: Anchor not found');
            }
          };
        }
      };
    }
  })
});
await assert.rejects(
  () => notFoundAdapter.getAnchor(lookupOnlyAnchor),
  error => error.code === 'ANCHOR_NOT_FOUND'
);

for (const field of [
  'anchorKey',
  'anchorSchemaVersion',
  'recordType',
  'recordReference',
  'revisionNumber',
  'recordHash',
  'canonicalizationVersion',
  'institutionReference'
]) {
  committedAnchor = {
    ...verificationAnchor,
    [field]: field === 'revisionNumber'
      ? verificationAnchor.revisionNumber + 1
      : `${verificationAnchor[field]}-tampered`
  };

  const result = await adapter.verifyAnchor(verificationAnchor);
  assert.equal(
    result.matches,
    false,
    `Changing ${field} must fail actual adapter verification`
  );
}

committedAnchor = { ...verificationAnchor };
assert.equal((await adapter.verifyAnchor(verificationAnchor)).matches, true);

console.log('Full-field verification tests passed against the actual adapter method.');
