import { issueOrGetRecordQr, verifyRecordByPublicId } from './academicRecordVerificationService.js';
import { generateRecordQr, generateStudentQr } from './qrGenerationService.js';
import { getPublicOrigin } from './verificationLinkService.js';

export { generateRecordQr, generateStudentQr, getPublicOrigin };

export const createVerificationQr = async ({ revision, record, recordType }) => {
  return await issueOrGetRecordQr({ revision, record, recordType });
};

export const verifyPublicQrToken = async (token) => {
  return await verifyRecordByPublicId(token);
};
