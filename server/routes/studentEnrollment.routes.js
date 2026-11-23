import express from 'express';
import { requireAuth } from '../middleware/auth.js';
import { requireRole } from '../middleware/role.js';
import {
  createResource,
  deleteResource,
  getResource,
  listResource,
  updateResource,
  updateStatus
} from '../controllers/academic.controller.js';
import {
  reassignSection,
  updateEnrollmentStatus,
  getStudentAcademicHistory
} from '../controllers/semesterManagement.controller.js';

const router = express.Router();
router.use(requireAuth);

const adminRoles = requireRole('SUPER_ADMIN', 'INSTITUTION_ADMIN');

// Specialized Student Enrollment Endpoints
router.get('/student/:studentId/history', getStudentAcademicHistory);
router.patch('/:enrollmentId/section', adminRoles, reassignSection);
router.patch('/:enrollmentId/status', adminRoles, updateEnrollmentStatus);

// Base CRUD Endpoints
router.get('/', listResource('student-enrollments'));
router.get('/:id', getResource('student-enrollments'));
router.post('/', adminRoles, createResource('student-enrollments'));
router.put('/:id', adminRoles, updateResource('student-enrollments'));
router.delete('/:id', adminRoles, deleteResource('student-enrollments'));

export default router;
