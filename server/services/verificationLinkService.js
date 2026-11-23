import crypto from 'node:crypto';

export const getPublicOrigin = () =>
  (process.env.PUBLIC_VERIFICATION_ORIGIN || process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/$/, '');

export const getStudentVerificationUrl = (studentPublicId) =>
  `${getPublicOrigin()}/verify/student/${encodeURIComponent(studentPublicId)}`;

export const getRecordVerificationUrl = (recordPublicId) =>
  `${getPublicOrigin()}/verify/academic-record/${encodeURIComponent(recordPublicId)}`;

export const generateSecurePublicId = () =>
  crypto.randomBytes(32).toString('base64url');

export const generateStudentPublicId = () =>
  crypto.randomBytes(16).toString('hex');

export const hashPublicToken = (token) =>
  crypto.createHash('sha256').update(token).digest('hex');
