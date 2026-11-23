import express from 'express';
import {
  createDepartment,
  getDepartments,
  getDepartmentById,
  updateDepartment,
  updateDepartmentStatus
  ,deleteDepartment
} from '../controllers/department.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { requireRole } from '../middleware/role.js';

const router = express.Router();

router.use(requireAuth);

router.post('/', requireRole('SUPER_ADMIN', 'INSTITUTION_ADMIN'), createDepartment);
router.get('/', getDepartments);
router.get('/:id', getDepartmentById);
router.put('/:id', requireRole('SUPER_ADMIN', 'INSTITUTION_ADMIN'), updateDepartment);
router.patch('/:id/status', requireRole('SUPER_ADMIN', 'INSTITUTION_ADMIN'), updateDepartmentStatus);
router.delete('/:id', requireRole('SUPER_ADMIN', 'INSTITUTION_ADMIN'), deleteDepartment);

export default router;
