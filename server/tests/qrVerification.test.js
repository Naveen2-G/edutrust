import assert from 'node:assert/strict';
import { verifyPublicQrToken } from '../services/qrVerification.js';

assert.equal((await verifyPublicQrToken('invalid')).status, 'NOT_FOUND');
assert.equal((await verifyPublicQrToken('A'.repeat(42))).status, 'NOT_FOUND');
console.log('QR verification token validation tests passed');
