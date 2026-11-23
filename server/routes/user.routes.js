import express from 'express';
import {
  createFaculty,
  createStudent,
  importFaculty,
  importStudents,
  previewImport,
  importCsvUsers,
  getUsers,
  getUserById,
  updateUser,
  updateUserStatus
} from '../controllers/user.controller.js';
import { getStudentAcademicHistory } from '../controllers/semesterManagement.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { requireRole } from '../middleware/role.js';
import upload from '../middleware/csvUpload.js';

const router = express.Router();

router.use(requireAuth);

router.post('/faculty', requireRole('SUPER_ADMIN', 'INSTITUTION_ADMIN'), createFaculty);
router.post('/student', requireRole('SUPER_ADMIN', 'INSTITUTION_ADMIN'), createStudent);
router.post('/:role/preview', requireRole('SUPER_ADMIN', 'INSTITUTION_ADMIN'), upload.single('file'), previewImport);
router.post('/:role/csv', requireRole('SUPER_ADMIN', 'INSTITUTION_ADMIN'), upload.single('file'), importCsvUsers);
router.post('/faculty/import', requireRole('SUPER_ADMIN', 'INSTITUTION_ADMIN'), importFaculty);
router.post('/student/import', requireRole('SUPER_ADMIN', 'INSTITUTION_ADMIN'), importStudents);
router.get('/', requireRole('SUPER_ADMIN', 'INSTITUTION_ADMIN'), getUsers);
router.get('/:id/academic-history', getStudentAcademicHistory);
router.get('/:id', getUserById);
router.put('/:id', requireRole('SUPER_ADMIN', 'INSTITUTION_ADMIN'), updateUser);
router.patch('/:id/status', requireRole('SUPER_ADMIN', 'INSTITUTION_ADMIN'), updateUserStatus);

export default router;
