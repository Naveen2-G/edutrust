import express from 'express';
import { requireAuth } from '../middleware/auth.js';
import {
  getStudentQr,
  getRecordQr,
  verifyStudentPublicPassport,
  getStudentAttendancePublic,
  getStudentAssessmentsPublic,
  verifyRecordPublic,
  getPublicRecordQr,
  getRecordIntegrity
} from '../controllers/qrVerification.controller.js';

const router = express.Router();

// Public Verification Endpoints
router.get('/verify/student/:studentPublicId', verifyStudentPublicPassport);
router.get('/verify/student/:studentPublicId/attendance', getStudentAttendancePublic);
router.get('/verify/student/:studentPublicId/assessments', getStudentAssessmentsPublic);
router.get('/verify/record/:recordPublicId', verifyRecordPublic);
router.get('/verify/record/:recordPublicId/qr', getPublicRecordQr);

// Authorized QR Generation & Integrity Endpoints
router.get('/qr/student/:studentId', requireAuth, getStudentQr);
router.get('/qr/record/:recordType/:recordId', requireAuth, getRecordQr);
router.get('/qr/record/:recordId', requireAuth, getRecordQr);

router.get('/records/:recordType/:recordId/integrity', requireAuth, getRecordIntegrity);
router.get('/records/:recordId/integrity', requireAuth, getRecordIntegrity);

export default router;
