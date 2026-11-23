import express from 'express';
import { getOwnInstitution, updateOwnInstitution } from '../controllers/institution.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { requireRole } from '../middleware/role.js';

const router = express.Router();

router.use(requireAuth);
router.use(requireRole('INSTITUTION_ADMIN', 'SUPER_ADMIN'));

router.get('/', getOwnInstitution);
router.put('/', updateOwnInstitution);

export default router;
