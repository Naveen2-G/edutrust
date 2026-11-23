import express from 'express';
import {
  createInstitution,
  getInstitutions,
  getInstitutionById,
  updateInstitution,
  updateInstitutionStatus,
  createInstitutionAdmin,
  getPlatformStats
} from '../controllers/superAdmin.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { requireRole } from '../middleware/role.js';

const router = express.Router();

router.use(requireAuth);
router.use(requireRole('SUPER_ADMIN'));

router.get('/stats', getPlatformStats);
router.post('/institutions', createInstitution);
router.get('/institutions', getInstitutions);
router.get('/institutions/:id', getInstitutionById);
router.put('/institutions/:id', updateInstitution);
router.patch('/institutions/:id/status', updateInstitutionStatus);
router.post('/institutions/:id/admin', createInstitutionAdmin);

export default router;
