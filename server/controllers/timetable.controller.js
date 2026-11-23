import mongoose from 'mongoose';
import { Room } from '../models/Room.js';
import { TimetableEntry } from '../models/TimetableEntry.js';
import { FacultyAssignment } from '../models/FacultyAssignment.js';
import { StudentEnrollment } from '../models/StudentEnrollment.js';
import { User } from '../models/User.js';
import { Department } from '../models/Department.js';
import { Program } from '../models/Program.js';
import { AcademicYear } from '../models/AcademicYear.js';
import { Semester } from '../models/Semester.js';
import { Section } from '../models/Section.js';
import { Subject } from '../models/Subject.js';
import { logAudit } from '../utils/auditLogger.js';

const fail = (status, message) => Object.assign(new Error(message), { status });
const id = (value, label) => {
  if (!mongoose.Types.ObjectId.isValid(value)) throw fail(400, `Invalid ${label}`);
  return value;
};
const scopeId = req => {
  const value = req.user.role === 'SUPER_ADMIN' ? req.query.institutionId || req.body?.institutionId : req.user.institutionId;
  if (!value) throw fail(400, 'Institution scope is required');
  return id(value, 'institutionId');
};
const page = query => ({
  page: Math.max(Number.parseInt(query.page, 10) || 1, 1),
  limit: Math.min(Math.max(Number.parseInt(query.limit, 10) || 50, 1), 200)
});
const timeValue = value => {
  if (typeof value !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) throw fail(400, 'Time must use HH:mm format');
  return Number(value.slice(0, 2)) * 60 + Number(value.slice(3));
};
const validateInterval = (startTime, endTime) => {
  if (timeValue(endTime) <= timeValue(startTime)) throw fail(400, 'End time must be later than start time');
};
const activeConflictQuery = (payload, excludeId) => ({
  institutionId: payload.institutionId,
  dayOfWeek: payload.dayOfWeek,
  status: { $ne: 'CANCELLED' },
  ...(excludeId ? { _id: { $ne: excludeId } } : {}),
  startTime: { $lt: payload.endTime },
  endTime: { $gt: payload.startTime },
  $or: [
    { facultyId: payload.facultyId },
    { sectionId: payload.sectionId },
    { roomId: payload.roomId }
  ]
});

const withTransaction = async operation => {
  const session = await mongoose.startSession();
  try {
    let result;
    try {
      await session.withTransaction(async () => { result = await operation(session); });
    } catch (error) {
      if (!/transaction numbers are only allowed|replica set|mongos|TransactionTooLarge/i.test(error.message)) throw error;
      result = await operation(null);
    }
    return result;
  } finally {
    await session.endSession();
  }
};

const academicScope = async (payload, institutionId, session) => {
  const refs = [
    [Department, payload.departmentId, 'departmentId'],
    [Program, payload.programId, 'programId'],
    [AcademicYear, payload.academicYearId, 'academicYearId'],
    [Semester, payload.semesterId, 'semesterId'],
    [Section, payload.sectionId, 'sectionId']
  ];
  const docs = {};
  for (const [Model, value, label] of refs) {
    const query = { _id: id(value, label), institutionId };
    docs[label.replace('Id', '')] = await Model.findOne(query).session(session || null);
    if (!docs[label.replace('Id', '')]) throw fail(400, `${label} does not belong to this institution`);
  }
  if (docs.program.departmentId.toString() !== docs.department._id.toString()) throw fail(400, 'Program is outside the selected department');
  if (docs.semester.programId.toString() !== docs.program._id.toString() || docs.semester.academicYearId.toString() !== docs.academicYear._id.toString()) throw fail(400, 'Semester is outside the selected academic scope');
  if (docs.section.programId.toString() !== docs.program._id.toString() || docs.section.academicYearId.toString() !== docs.academicYear._id.toString() || docs.section.semesterId.toString() !== docs.semester._id.toString()) throw fail(400, 'Section is outside the selected academic scope');
  return docs;
};

const validateSchedulingPayload = async (payload, institutionId, excludeId, session) => {
  validateInterval(payload.startTime, payload.endTime);
  if (!Number.isInteger(Number(payload.dayOfWeek)) || Number(payload.dayOfWeek) < 0 || Number(payload.dayOfWeek) > 6) throw fail(400, 'dayOfWeek must be between 0 and 6');
  const sourceAssignment = await FacultyAssignment.findOne({ _id: id(payload.facultyAssignmentId, 'facultyAssignmentId'), institutionId }).session(session || null);
  if (!sourceAssignment) throw fail(400, 'Faculty assignment does not belong to this institution');
  const scopedPayload = {
    ...payload,
    departmentId: payload.departmentId || sourceAssignment.departmentId,
    programId: payload.programId || sourceAssignment.programId,
    academicYearId: payload.academicYearId || sourceAssignment.academicYearId,
    semesterId: payload.semesterId || sourceAssignment.semesterId,
    sectionId: payload.sectionId || sourceAssignment.sectionId
  };
  const scope = await academicScope(scopedPayload, institutionId, session);
  const assignment = await FacultyAssignment.findOne({
    _id: sourceAssignment._id,
    institutionId,
    status: 'ACTIVE',
    departmentId: scope.department._id,
    programId: scope.program._id,
    academicYearId: scope.academicYear._id,
    semesterId: scope.semester._id,
    sectionId: scope.section._id,
    subjectId: { $ne: null }
  }).session(session || null);
  if (!assignment) throw fail(400, 'Faculty assignment is not active or does not match the selected academic scope');
  const room = await Room.findOne({ _id: id(payload.roomId, 'roomId'), institutionId }).session(session || null);
  if (!room) throw fail(400, 'Room does not belong to this institution');
  if (room.status !== 'ACTIVE') throw fail(409, 'Inactive rooms cannot receive timetable entries');
  const enrollmentCount = await StudentEnrollment.countDocuments({ institutionId, sectionId: scope.section._id, academicYearId: scope.academicYear._id, semesterId: scope.semester._id, status: 'ACTIVE' }).session(session || null);
  if (room.capacity < enrollmentCount) throw fail(409, `Room capacity ${room.capacity} is below section enrollment ${enrollmentCount}`);
  const normalized = {
    institutionId,
    facultyAssignmentId: assignment._id,
    facultyId: assignment.facultyId,
    subjectId: assignment.subjectId,
    sectionId: scope.section._id,
    roomId: room._id,
    academicYearId: scope.academicYear._id,
    semesterId: scope.semester._id,
    dayOfWeek: Number(payload.dayOfWeek),
    startTime: payload.startTime,
    endTime: payload.endTime
  };
  const conflict = await TimetableEntry.findOne(activeConflictQuery(normalized, excludeId)).populate('facultyId', 'fullName').populate('sectionId', 'code name').populate('roomId', 'name').session(session || null);
  if (conflict) {
    const resource = conflict.facultyId?._id.toString() === normalized.facultyId.toString()
      ? `faculty ${conflict.facultyId.fullName}`
      : conflict.sectionId?._id.toString() === normalized.sectionId.toString()
        ? `section ${conflict.sectionId.code || conflict.sectionId.name}`
        : `room ${conflict.roomId?.name || normalized.roomId}`;
    throw fail(409, `Scheduling conflict: ${resource} is already scheduled from ${conflict.startTime} to ${conflict.endTime}`);
  }
  return { ...normalized, assignment, room, scope };
};

export const listRooms = async (req, res, next) => {
  try {
    const institutionId = scopeId(req);
    const { page: currentPage, limit } = page(req.query);
    const filter = { institutionId };
    if (req.query.status) filter.status = req.query.status;
    if (req.query.type) filter.type = req.query.type;
    if (req.query.search) filter.$or = [{ name: { $regex: req.query.search.trim(), $options: 'i' } }, { building: { $regex: req.query.search.trim(), $options: 'i' } }];
    const [rooms, total] = await Promise.all([
      Room.find(filter).sort({ name: 1 }).skip((currentPage - 1) * limit).limit(limit).lean(),
      Room.countDocuments(filter)
    ]);
    res.json({ success: true, data: rooms, pagination: { page: currentPage, limit, total, totalPages: Math.ceil(total / limit) } });
  } catch (error) { next(error); }
};

export const createRoom = async (req, res, next) => {
  try {
    const institutionId = scopeId(req);
    if (await Room.exists({ institutionId, name: String(req.body.name || '').trim() })) throw fail(409, 'Room name already exists in this institution');
    const room = await Room.create({ ...req.body, institutionId, name: String(req.body.name || '').trim() });
    await logAudit({ req, institutionId, action: 'ROOM_CREATED', entityType: 'ROOM', entityId: room._id });
    res.status(201).json({ success: true, data: room });
  } catch (error) { next(error); }
};

export const updateRoom = async (req, res, next) => {
  try {
    const institutionId = scopeId(req);
    const room = await Room.findOneAndUpdate({ _id: id(req.params.id, 'roomId'), institutionId }, { $set: { ...req.body, institutionId } }, { new: true, runValidators: true });
    if (!room) throw fail(404, 'Room not found');
    res.json({ success: true, data: room });
  } catch (error) { next(error); }
};

export const deleteRoom = async (req, res, next) => {
  try {
    const institutionId = scopeId(req);
    const room = await Room.findOne({ _id: id(req.params.id, 'roomId'), institutionId });
    if (!room) throw fail(404, 'Room not found');
    if (await TimetableEntry.exists({ institutionId, roomId: room._id })) throw fail(409, 'Rooms referenced by timetable history cannot be deleted');
    await room.deleteOne();
    res.json({ success: true });
  } catch (error) { next(error); }
};

export const listTimetable = async (req, res, next) => {
  try {
    const institutionId = scopeId(req);
    const { page: currentPage, limit } = page(req.query);
    const filter = { institutionId };
    for (const field of ['facultyId', 'sectionId', 'roomId', 'academicYearId', 'semesterId', 'facultyAssignmentId']) if (req.query[field]) filter[field] = id(req.query[field], field);
    if (req.query.dayOfWeek !== undefined) filter.dayOfWeek = Number(req.query.dayOfWeek);
    if (req.user.role === 'FACULTY') {
      filter.facultyId = req.user.id;
      filter.status = 'PUBLISHED';
    } else if (req.user.role === 'STUDENT') {
      const enrollments = await StudentEnrollment.find({ institutionId, studentId: req.user.id, status: 'ACTIVE' }).select('sectionId').lean();
      filter.sectionId = { $in: enrollments.map(enrollment => enrollment.sectionId) };
      filter.status = 'PUBLISHED';
    }
    const [entries, total] = await Promise.all([
      TimetableEntry.find(filter).sort({ dayOfWeek: 1, startTime: 1 }).skip((currentPage - 1) * limit).limit(limit)
        .populate('facultyId', 'fullName email').populate('subjectId', 'name code').populate('sectionId', 'name code').populate('roomId', 'name building floor').lean(),
      TimetableEntry.countDocuments(filter)
    ]);
    res.json({ success: true, data: entries, pagination: { page: currentPage, limit, total, totalPages: Math.ceil(total / limit) } });
  } catch (error) { next(error); }
};

export const createTimetable = async (req, res, next) => {
  try {
    const institutionId = scopeId(req);
    const entry = await withTransaction(async session => {
      const validated = await validateSchedulingPayload(req.body, institutionId, null, session);
      return TimetableEntry.create([{ ...validated, sessionType: req.body.sessionType || 'LECTURE', status: 'DRAFT', createdBy: req.user.id, updatedBy: req.user.id }], { session }).then(([created]) => created);
    });
    res.status(201).json({ success: true, data: entry });
  } catch (error) { next(error); }
};

export const updateTimetable = async (req, res, next) => {
  try {
    const institutionId = scopeId(req);
    const existing = await TimetableEntry.findOne({ _id: id(req.params.id, 'timetableId'), institutionId });
    if (!existing) throw fail(404, 'Timetable entry not found');
    if (existing.status === 'CANCELLED') throw fail(409, 'Cancelled timetable entries cannot be edited');
    const entry = await withTransaction(async session => {
      const validated = await validateSchedulingPayload({ ...existing.toObject(), ...req.body }, institutionId, existing._id, session);
      Object.assign(existing, validated, { sessionType: req.body.sessionType || existing.sessionType, updatedBy: req.user.id });
      await existing.save({ session });
      return existing;
    });
    res.json({ success: true, data: entry });
  } catch (error) { next(error); }
};

export const publishTimetable = async (req, res, next) => {
  try {
    const institutionId = scopeId(req);
    const existing = await TimetableEntry.findOne({ _id: id(req.params.id, 'timetableId'), institutionId });
    if (!existing) throw fail(404, 'Timetable entry not found');
    if (existing.status === 'CANCELLED') throw fail(409, 'Cancelled timetable entries cannot be published');
    await validateSchedulingPayload(existing.toObject(), institutionId, existing._id);
    existing.status = 'PUBLISHED';
    existing.updatedBy = req.user.id;
    await existing.save();
    res.json({ success: true, data: existing });
  } catch (error) { next(error); }
};

export const cancelTimetable = async (req, res, next) => {
  try {
    const institutionId = scopeId(req);
    const entry = await TimetableEntry.findOneAndUpdate({ _id: id(req.params.id, 'timetableId'), institutionId, status: { $ne: 'CANCELLED' } }, { $set: { status: 'CANCELLED', updatedBy: req.user.id } }, { new: true });
    if (!entry) throw fail(404, 'Active timetable entry not found');
    res.json({ success: true, data: entry });
  } catch (error) { next(error); }
};

export const myFacultyTimetable = (req, res, next) => listTimetable({ ...req, query: { ...req.query, facultyId: req.user.id }, user: req.user }, res, next);

export const myStudentTimetable = async (req, res, next) => {
  try {
    const institutionId = req.user.institutionId;
    const enrollments = await StudentEnrollment.find({ institutionId, studentId: req.user.id, status: 'ACTIVE' }).select('sectionId academicYearId semesterId').lean();
    const filters = enrollments.map(item => ({ sectionId: item.sectionId, academicYearId: item.academicYearId, semesterId: item.semesterId }));
    const entries = filters.length ? await TimetableEntry.find({ institutionId, status: 'PUBLISHED', $or: filters }).sort({ dayOfWeek: 1, startTime: 1 }).populate('facultyId', 'fullName').populate('subjectId', 'name code').populate('sectionId', 'name code').populate('roomId', 'name building floor').lean() : [];
    res.json({ success: true, data: entries });
  } catch (error) { next(error); }
};

export const validateTimetable = async (req, res, next) => {
  try {
    const institutionId = scopeId(req);
    await validateSchedulingPayload(req.body, institutionId, req.body.id ? id(req.body.id, 'timetableId') : null);
    res.json({ success: true, data: { valid: true } });
  } catch (error) { next(error); }
};
