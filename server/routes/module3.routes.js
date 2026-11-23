import express from 'express';
import { requireAuth } from '../middleware/auth.js';
import { requireRole } from '../middleware/role.js';
import { list, create, update, publish, attendanceSummary, academicRecords, dashboard, attendanceAssignments, createAttendanceSession, saveAttendanceRecords, attendanceSessionDetails, studentAttendance } from '../controllers/module3.controller.js';
import { createCorrectionRequest, listCorrectionRequests, approveCorrectionRequest, rejectCorrectionRequest } from '../controllers/assessmentCorrection.controller.js';

const router = express.Router();
router.use(requireAuth);
const writers = requireRole('SUPER_ADMIN', 'INSTITUTION_ADMIN', 'FACULTY');
router.get('/correction-requests', requireRole('SUPER_ADMIN', 'INSTITUTION_ADMIN', 'FACULTY'), listCorrectionRequests);
router.post('/correction-requests', requireRole('SUPER_ADMIN', 'INSTITUTION_ADMIN', 'FACULTY'), createCorrectionRequest);
router.post('/correction-requests/:id/approve', requireRole('SUPER_ADMIN', 'INSTITUTION_ADMIN'), approveCorrectionRequest);
router.post('/correction-requests/:id/reject', requireRole('SUPER_ADMIN', 'INSTITUTION_ADMIN'), rejectCorrectionRequest);
router.get('/attendance/assignments', requireRole('SUPER_ADMIN', 'INSTITUTION_ADMIN', 'FACULTY'), attendanceAssignments);
router.get('/attendance/authorized-assignments', requireRole('SUPER_ADMIN', 'INSTITUTION_ADMIN', 'FACULTY'), attendanceAssignments);
router.get('/attendance/my', requireRole('STUDENT'), studentAttendance);
router.post('/attendance/sessions', writers, createAttendanceSession);
router.get('/attendance/sessions/:id', requireRole('SUPER_ADMIN', 'INSTITUTION_ADMIN', 'FACULTY'), attendanceSessionDetails);
router.post('/attendance/sessions/:id/records', writers, saveAttendanceRecords);
router.put('/attendance/sessions/:id/records', writers, saveAttendanceRecords);
for (const [path, type] of [['sessions', 'sessions'], ['records', 'records'], ['assessments', 'assessments'], ['results', 'results'], ['participation', 'participation']]) {
  router.get(`/${path}`, list(type));
  router.post(`/${path}`, writers, create(type));
  router.patch(`/${path}/:id`, writers, update(type));
}
// Module-oriented aliases keep the public API discoverable without duplicating controllers.
for (const [path, type] of [['attendance/records', 'records']]) {
  router.get(`/${path}`, list(type));
  router.post(`/${path}`, writers, create(type));
  router.patch(`/${path}/:id`, writers, update(type));
}
router.patch('/assessments/:id/publication', publish);
router.get('/attendance/summary/:enrollmentId', attendanceSummary);
router.get('/academic-records/timeline/:enrollmentId?', academicRecords);
router.get('/academic-records/dashboard/:enrollmentId?', dashboard);
router.get('/dashboard', dashboard);
export default router;
