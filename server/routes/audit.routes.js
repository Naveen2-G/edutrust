import express from 'express';
import { getAuditLogs } from '../controllers/audit.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { requireRole } from '../middleware/role.js';

const router = express.Router();

router.use(requireAuth);
router.use(requireRole('SUPER_ADMIN', 'INSTITUTION_ADMIN'));

router.get('/', getAuditLogs);

export default router;
