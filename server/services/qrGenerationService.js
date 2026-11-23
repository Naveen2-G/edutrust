import QRCode from 'qrcode';
import { getStudentVerificationUrl, getRecordVerificationUrl } from './verificationLinkService.js';

const defaultOptions = {
  errorCorrectionLevel: 'M',
  margin: 1,
  width: 300,
  color: {
    dark: '#000000',
    light: '#ffffff'
  }
};

/**
 * Generate a QR code as a Base64 Data URL for any content
 */
export const generateQrCodeDataUrl = async (content, options = {}) => {
  if (!content || typeof content !== 'string') {
    throw new Error('Valid content string is required for QR generation');
  }
  return await QRCode.toDataURL(content, { ...defaultOptions, ...options });
};

/**
 * Generate a QR code as a PNG Buffer
 */
export const generateQrCodeBuffer = async (content, options = {}) => {
  if (!content || typeof content !== 'string') {
    throw new Error('Valid content string is required for QR generation');
  }
  return await QRCode.toBuffer(content, { ...defaultOptions, ...options });
};

/**
 * Generate student permanent QR containing the Academic Passport verification URL
 */
export const generateStudentQr = async (studentPublicId, options = {}) => {
  if (!studentPublicId || typeof studentPublicId !== 'string') {
    throw new Error('Valid studentPublicId is required for student QR generation');
  }
  const verificationUrl = getStudentVerificationUrl(studentPublicId);
  const qrDataUrl = await generateQrCodeDataUrl(verificationUrl, options);
  return { verificationUrl, qrDataUrl, studentPublicId };
};

/**
 * Generate on-demand individual academic record QR
 */
export const generateRecordQr = async (recordPublicId, options = {}) => {
  if (!recordPublicId || typeof recordPublicId !== 'string') {
    throw new Error('Valid recordPublicId is required for record QR generation');
  }
  const verificationUrl = getRecordVerificationUrl(recordPublicId);
  const qrDataUrl = await generateQrCodeDataUrl(verificationUrl, options);
  return { verificationUrl, qrDataUrl, recordPublicId };
};
