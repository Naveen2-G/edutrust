import express from 'express';
import { requireAuth } from '../middleware/auth.js';
import { requireRole } from '../middleware/role.js';
import {
  createResource,
  deleteResource,
  getResource,
  updateResource,
  updateStatus
} from '../controllers/academic.controller.js';
import {
  listSemestersEnhanced,
  getSemesterDetails,
  getSemesterStudents,
  enrollStudentInSemester,
  bulkEnrollStudentsInSemester,
  getSemesterSections,
  getSemesterSubjects,
  getSemesterFacultyAssignments,
  createSemesterFacultyAssignment,
  getProgressionEligibility,
  executeProgression,
  getSemesterAttendanceAnalytics,
  getSemesterAssessmentAnalytics
} from '../controllers/semesterManagement.controller.js';

const router = express.Router();
router.use(requireAuth);

const adminRoles = requireRole('SUPER_ADMIN', 'INSTITUTION_ADMIN');

// Specialized Semester Workspace Endpoints
router.get('/:semesterId/details', getSemesterDetails);
router.get('/:semesterId/students', getSemesterStudents);
router.post('/:semesterId/enroll', adminRoles, enrollStudentInSemester);
router.post('/:semesterId/bulk-enroll', adminRoles, bulkEnrollStudentsInSemester);
router.get('/:semesterId/sections', getSemesterSections);
router.get('/:semesterId/subjects', getSemesterSubjects);
router.get('/:semesterId/faculty-assignments', getSemesterFacultyAssignments);
router.post('/:semesterId/faculty-assignments', adminRoles, createSemesterFacultyAssignment);
router.get('/:semesterId/progression/eligible', adminRoles, getProgressionEligibility);
router.post('/:semesterId/progression/promote', adminRoles, executeProgression);
router.get('/:semesterId/analytics/attendance', getSemesterAttendanceAnalytics);
router.get('/:semesterId/analytics/assessments', getSemesterAssessmentAnalytics);

// Base CRUD Endpoints
router.get('/', listSemestersEnhanced);
router.get('/:id', getResource('semesters'));
router.post('/', adminRoles, createResource('semesters'));
router.put('/:id', adminRoles, updateResource('semesters'));
router.patch('/:id/status', adminRoles, updateStatus('semesters'));
router.delete('/:id', adminRoles, deleteResource('semesters'));

export default router;
