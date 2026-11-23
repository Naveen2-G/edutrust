'use strict';

const { Contract } = require('fabric-contract-api');

const isHexSha256 = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);

class AnchorContract extends Contract {
  async AnchorRecord(ctx, payload) {
    let anchor;
    try {
      anchor = JSON.parse(payload);
    } catch {
      throw new Error('Anchor payload must be valid JSON');
    }

    this.validateAnchor(anchor);
    const existingBytes = await ctx.stub.getState(anchor.anchorKey);
    if (existingBytes && existingBytes.length > 0) {
      const existing = JSON.parse(existingBytes.toString());
      if (JSON.stringify(this.payloadFields(existing)) !== JSON.stringify(this.payloadFields(anchor))) {
        throw new Error('Anchor key already exists with different evidence');
      }
      return Buffer.from(JSON.stringify(existing));
    }

    const stored = {
      ...anchor,
      transactionId: ctx.stub.getTxID()
    };
    await ctx.stub.putState(anchor.anchorKey, Buffer.from(JSON.stringify(stored)));
    return Buffer.from(JSON.stringify(stored));
  }

  async GetAnchor(ctx, anchorKey) {
    if (typeof anchorKey !== 'string' || !anchorKey.trim()) throw new Error('Anchor key is required');
    const bytes = await ctx.stub.getState(anchorKey);
    if (!bytes || bytes.length === 0) throw new Error('EDUTRUST_ANCHOR_NOT_FOUND: Anchor not found');
    return bytes;
  }

  validateAnchor(anchor) {
    const required = ['anchorSchemaVersion', 'anchorKey', 'recordType', 'recordReference', 'canonicalizationVersion', 'institutionReference'];
    if (!anchor || required.some(field => typeof anchor[field] !== 'string' || !anchor[field].trim())) {
      throw new Error('Anchor payload is incomplete');
    }
    if (!['ASSESSMENT_RESULT', 'PARTICIPATION', 'ATTENDANCE_RECORD'].includes(anchor.recordType)) {
      throw new Error('Unsupported record type');
    }
    if (!Number.isInteger(anchor.revisionNumber) || anchor.revisionNumber < 1) throw new Error('Invalid revision number');
    if (!isHexSha256(anchor.recordHash)) throw new Error('Invalid record hash');
  }

  payloadFields(anchor) {
    return {
      anchorSchemaVersion: anchor.anchorSchemaVersion,
      anchorKey: anchor.anchorKey,
      recordType: anchor.recordType,
      recordReference: anchor.recordReference,
      revisionNumber: anchor.revisionNumber,
      recordHash: anchor.recordHash,
      canonicalizationVersion: anchor.canonicalizationVersion,
      institutionReference: anchor.institutionReference
    };
  }
}

module.exports = AnchorContract;

