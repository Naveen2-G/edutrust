import express from 'express';
import { requireAuth } from '../middleware/auth.js';
import { requireRole } from '../middleware/role.js';
import {
  listRooms, createRoom, updateRoom, deleteRoom,
  listTimetable, createTimetable, updateTimetable, publishTimetable, cancelTimetable,
  myFacultyTimetable, myStudentTimetable, validateTimetable
} from '../controllers/timetable.controller.js';

const router = express.Router();
router.use(requireAuth);
const admins = requireRole('INSTITUTION_ADMIN', 'SUPER_ADMIN');

router.get('/rooms', listRooms);
router.post('/rooms', admins, createRoom);
router.put('/rooms/:id', admins, updateRoom);
router.delete('/rooms/:id', admins, deleteRoom);

router.get('/timetable/faculty/me', requireRole('FACULTY'), myFacultyTimetable);
router.get('/timetable/student/me', requireRole('STUDENT'), myStudentTimetable);
router.post('/timetable/validate', admins, validateTimetable);
router.get('/timetable', listTimetable);
router.post('/timetable', admins, createTimetable);
router.put('/timetable/:id', admins, updateTimetable);
router.patch('/timetable/:id/cancel', admins, cancelTimetable);
router.patch('/timetable/:id/publish', admins, publishTimetable);

export default router;
