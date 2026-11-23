import express from 'express';
import { requireAuth } from '../middleware/auth.js';
import { requireRole } from '../middleware/role.js';
import { createResource, deleteResource, getResource, listResource, setCurrentAcademicYear, updateResource, updateStatus } from '../controllers/academic.controller.js';

export const academicRouter = (type) => {
  const router = express.Router();
  router.use(requireAuth);
  router.get('/', listResource(type));
  router.get('/:id', getResource(type));
  router.post('/', requireRole('SUPER_ADMIN', 'INSTITUTION_ADMIN'), createResource(type));
  router.put('/:id', requireRole('SUPER_ADMIN', 'INSTITUTION_ADMIN'), updateResource(type));
  router.patch('/:id/status', requireRole('SUPER_ADMIN', 'INSTITUTION_ADMIN'), updateStatus(type));
  router.delete('/:id', requireRole('SUPER_ADMIN', 'INSTITUTION_ADMIN'), deleteResource(type));
  if (type === 'academic-years') router.patch('/:id/current', requireRole('SUPER_ADMIN', 'INSTITUTION_ADMIN'), setCurrentAcademicYear);
  return router;
};