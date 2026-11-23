import express from 'express';
import { requireAuth } from '../middleware/auth.js';
import { anchorAcademicRecord, getNetworkStatus, issueAcademicRecordQr, retryAcademicRecordAnchor, verifyAcademicRecord, verifyAcademicRecordQr } from '../controllers/integrity.controller.js';

const router = express.Router();
router.get('/qr/:token', verifyAcademicRecordQr);
router.use(requireAuth);
router.get('/:recordType/:recordId/qr', issueAcademicRecordQr);
router.get('/:recordType/:recordId/verify', verifyAcademicRecord);
router.post('/:recordType/:recordId/anchor', anchorAcademicRecord);
router.post('/:recordType/:recordId/anchor/retry', retryAcademicRecordAnchor);
router.get('/network-status', getNetworkStatus);
export default router;
