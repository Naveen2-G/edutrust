'use strict';

const assert = require('node:assert/strict');
const AnchorContract = require('./index');

const anchor = {
  anchorSchemaVersion: 'academic-record-anchor-v1',
  anchorKey: 'PARTICIPATION:record-1:revision:1',
  recordType: 'PARTICIPATION',
  recordReference: 'PARTICIPATION:record-1',
  revisionNumber: 1,
  recordHash: 'a'.repeat(64),
  canonicalizationVersion: 'academic-record-canonical-v1',
  institutionReference: 'institution-1'
};

const contract = new AnchorContract();
contract.validateAnchor(anchor);
assert.throws(() => contract.validateAnchor({ ...anchor, recordHash: 'invalid' }), /Invalid record hash/);
assert.throws(() => contract.validateAnchor({ ...anchor, revisionNumber: 0 }), /Invalid revision number/);

const state = new Map();
const ctx = {
  stub: {
    async getState(key) { return state.get(key) || Buffer.alloc(0); },
    async putState(key, value) { state.set(key, value); },
    getTxID() { return 'tx-1'; }
  }
};
(async () => {
  const first = JSON.parse((await contract.AnchorRecord(ctx, JSON.stringify(anchor))).toString());
  const duplicate = JSON.parse((await contract.AnchorRecord(ctx, JSON.stringify(anchor))).toString());
  assert.equal(duplicate.transactionId, first.transactionId);
  await assert.rejects(
    contract.AnchorRecord(ctx, JSON.stringify({ ...anchor, recordHash: 'b'.repeat(64) })),
    /different evidence/
  );
  console.log('Anchor chaincode validation tests passed');
})();
