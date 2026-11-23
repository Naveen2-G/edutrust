import express from 'express';
import { requireAuth } from '../middleware/auth.js';
import { requireRole } from '../middleware/role.js';
import {
  listSubjects, listAssignments, createSubject, updateSubject, deleteSubject,
  listEligibleStudents, bulkAllocateStudents, assignFacultySubjects,
  allocationMatrix, myAllocation, previewStudentDistribution,
  confirmStudentDistribution, allocationStats, getWorkloadPolicy, updateWorkloadPolicy, exportAllocation
} from '../controllers/allocation.controller.js';

const router = express.Router();
router.use(requireAuth);
router.get('/subjects', listSubjects);
router.get('/assignments', listAssignments);
router.post('/subjects', requireRole('INSTITUTION_ADMIN', 'SUPER_ADMIN'), createSubject);
router.patch('/subjects/:id', requireRole('INSTITUTION_ADMIN', 'SUPER_ADMIN'), updateSubject);
router.delete('/subjects/:id', requireRole('INSTITUTION_ADMIN', 'SUPER_ADMIN'), deleteSubject);
router.get('/students/eligible', requireRole('INSTITUTION_ADMIN', 'SUPER_ADMIN'), listEligibleStudents);
router.post('/students/bulk', requireRole('INSTITUTION_ADMIN', 'SUPER_ADMIN'), bulkAllocateStudents);
router.get('/students/distribution/preview', requireRole('INSTITUTION_ADMIN', 'SUPER_ADMIN'), previewStudentDistribution);
router.post('/students/distribution/confirm', requireRole('INSTITUTION_ADMIN', 'SUPER_ADMIN'), confirmStudentDistribution);
router.post('/faculty-subjects', requireRole('INSTITUTION_ADMIN', 'SUPER_ADMIN'), assignFacultySubjects);
router.get('/matrix', requireRole('INSTITUTION_ADMIN', 'SUPER_ADMIN'), allocationMatrix);
router.get('/export', requireRole('INSTITUTION_ADMIN', 'SUPER_ADMIN'), exportAllocation);
router.get('/stats', requireRole('INSTITUTION_ADMIN', 'SUPER_ADMIN'), allocationStats);
router.get('/workload-policy', requireRole('INSTITUTION_ADMIN', 'SUPER_ADMIN'), getWorkloadPolicy);
router.put('/workload-policy', requireRole('INSTITUTION_ADMIN', 'SUPER_ADMIN'), updateWorkloadPolicy);
router.get('/mine', requireRole('FACULTY', 'STUDENT'), myAllocation);

export default router;
