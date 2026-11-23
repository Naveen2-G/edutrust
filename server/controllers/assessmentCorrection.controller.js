import mongoose from 'mongoose';
import { Assessment } from '../models/Assessment.js';
import { AssessmentResult } from '../models/AssessmentResult.js';
import { AssessmentCorrectionRequest } from '../models/AssessmentCorrectionRequest.js';
import { AcademicRecordRevision } from '../models/AcademicRecordRevision.js';
import { AcademicRecordAnchor } from '../models/AcademicRecordAnchor.js';
import { FacultyAssignment } from '../models/FacultyAssignment.js';
import { StudentEnrollment } from '../models/StudentEnrollment.js';
import { logAudit } from '../utils/auditLogger.js';
import { captureAcademicRecordRevision } from '../services/academicRecordIntegrity.js';
import { createOrGetAnchor } from '../services/academicRecordAnchoring.js';

const fail = (status, message) => Object.assign(new Error(message), { status });
const oid = (value, name) => {
  if (!mongoose.Types.ObjectId.isValid(value)) throw fail(400, `Invalid ${name}`);
  return value;
};
const scope = req => req.user.role === 'SUPER_ADMIN'
  ? (req.query.institutionId ? { institutionId: oid(req.query.institutionId, 'institutionId') } : {})
  : { institutionId: req.user.institutionId };
const populateRequest = query => query
  .populate('requesterId', 'fullName email role')
  .populate('approverId', 'fullName email role')
  .populate('assessmentId', 'title type maxMarks status assessmentDate')
  .populate({ path: 'enrollmentId', select: 'studentId enrollmentNumber rollNumber', populate: { path: 'studentId', select: 'fullName email' } })
  .populate('previousRevisionId', 'revision hash')
  .populate('newRevisionId', 'revision hash');

const authorizedFacultyAssignment = async (req, assessment) => {
  const query = { _id: assessment.facultyAssignmentId, institutionId: assessment.institutionId, status: 'ACTIVE' };
  if (req.user.role === 'FACULTY') query.facultyId = req.user.id;
  const assignment = await FacultyAssignment.findOne(query).lean();
  if (!assignment) throw fail(403, 'You are not authorized for this assessment');
  return assignment;
};

const loadRequest = async (req, id) => {
  const request = await AssessmentCorrectionRequest.findOne({ _id: oid(id, 'correctionRequestId'), ...scope(req) });
  if (!request) throw fail(404, 'Correction request not found');
  return request;
};

export const createCorrectionRequest = async (req, res, next) => {
  try {
    if (req.user.role !== 'FACULTY') throw fail(403, 'Only authorized faculty can request corrections');
    const assessmentId = oid(req.body.assessmentId, 'assessmentId');
    const assessmentResultId = oid(req.body.assessmentResultId, 'assessmentResultId');
    const assessment = await Assessment.findOne({ _id: assessmentId, ...scope(req) }).lean();
    const result = await AssessmentResult.findOne({ _id: assessmentResultId, assessmentId, ...scope(req) }).lean();
    if (!assessment || !result) throw fail(404, 'Published assessment result not found');
    if (assessment.status !== 'PUBLISHED' || result.status !== 'PUBLISHED') throw fail(409, 'Only published results can be corrected');
    await authorizedFacultyAssignment(req, assessment);
    const proposedMarks = Number(req.body.proposedMarks);
    const reason = String(req.body.reason || '').trim();
    if (!Number.isFinite(proposedMarks) || proposedMarks < 0 || proposedMarks > assessment.maxMarks) throw fail(400, 'Proposed marks must be within the assessment range');
    if (reason.length < 3) throw fail(400, 'A meaningful correction reason is required');
    const enrollment = await StudentEnrollment.findOne({ _id: result.enrollmentId, ...scope(req), status: 'ACTIVE' }).lean();
    if (!enrollment) throw fail(400, 'Assessment enrollment is not available');
    const request = await AssessmentCorrectionRequest.create({
      institutionId: result.institutionId,
      assessmentId,
      assessmentResultId,
      enrollmentId: result.enrollmentId,
      requesterId: req.user.id,
      originalMarks: result.marks,
      proposedMarks,
      reason
    });
    await logAudit({ req, institutionId: result.institutionId, action: 'ASSESSMENT_CORRECTION_REQUESTED', entityType: 'AssessmentCorrectionRequest', entityId: request._id, metadata: { assessmentResultId, originalMarks: result.marks, proposedMarks, reason } });
    res.status(201).json({ success: true, data: await populateRequest(AssessmentCorrectionRequest.findById(request._id)).lean() });
  } catch (error) {
    if (error.code === 11000) return next(fail(409, 'A pending correction request already exists for this result'));
    next(error);
  }
};

export const listCorrectionRequests = async (req, res, next) => {
  try {
    if (!['FACULTY', 'INSTITUTION_ADMIN', 'SUPER_ADMIN'].includes(req.user.role)) throw fail(403, 'Insufficient role');
    const query = { ...scope(req) };
    if (req.query.status) query.status = req.query.status;
    if (req.user.role === 'FACULTY') query.requesterId = req.user.id;
    const data = await populateRequest(AssessmentCorrectionRequest.find(query).sort({ createdAt: -1 }).limit(100)).lean();
    res.json({ success: true, data });
  } catch (error) { next(error); }
};

export const approveCorrectionRequest = async (req, res, next) => {
  try {
    if (!['INSTITUTION_ADMIN', 'SUPER_ADMIN'].includes(req.user.role)) throw fail(403, 'Only an Institution Admin can approve corrections');
    const request = await loadRequest(req, req.params.id);
    if (request.status !== 'PENDING') throw fail(409, 'This correction request has already been decided');
    if (String(request.requesterId) === String(req.user.id)) throw fail(403, 'The requester cannot approve their own correction');
    const result = await AssessmentResult.findOne({ _id: request.assessmentResultId, institutionId: request.institutionId });
    const assessment = await Assessment.findOne({ _id: request.assessmentId, institutionId: request.institutionId }).lean();
    if (!result || !assessment || result.marks !== request.originalMarks || result.status !== 'PUBLISHED') throw fail(409, 'The published result changed; submit a new correction request');
    const claimed = await AssessmentCorrectionRequest.findOneAndUpdate(
      { _id: request._id, status: 'PENDING', originalMarks: result.marks, approvalLock: { $ne: true } },
      { $set: { approvalLock: true, approvalLockAt: new Date(), approverId: req.user.id } },
      { new: true }
    );
    if (!claimed) throw fail(409, 'This correction request was already processed or the result changed');
    let revision;
    let previousRevision;
    let previousAnchor;
    let anchor;
    try {
      previousRevision = await AcademicRecordRevision.findOne({ recordType: 'ASSESSMENT_RESULT', recordId: result._id, institutionId: result.institutionId }).sort({ revision: -1 }).lean();
      previousAnchor = previousRevision ? await AcademicRecordAnchor.findOne({ revisionId: previousRevision._id, institutionId: result.institutionId }).lean() : null;
      if (!previousRevision) {
        previousRevision = await captureAcademicRecordRevision({ recordType: 'ASSESSMENT_RESULT', record: result, actorUserId: result.updatedBy || result.createdBy });
        previousAnchor = await createOrGetAnchor({
          revisionId: previousRevision._id,
          institutionId: previousRevision.institutionId,
          institutionReference: String(previousRevision.institutionId),
          actorUserId: req.user.id
        });
      }
      result.marks = claimed.proposedMarks;
      result.status = 'CORRECTED';
      result.updatedBy = req.user.id;
      result.correctionHistory.push({ previousMarks: claimed.originalMarks, newMarks: claimed.proposedMarks, previousStatus: 'PUBLISHED', newStatus: 'CORRECTED', actorUserId: req.user.id, reason: claimed.reason });
      await result.save();
      revision = await captureAcademicRecordRevision({ recordType: 'ASSESSMENT_RESULT', record: result, actorUserId: req.user.id });
      anchor = await createOrGetAnchor({ revisionId: revision._id, institutionId: revision.institutionId, institutionReference: String(revision.institutionId), actorUserId: req.user.id });
      await AssessmentResult.updateOne({ _id: result._id }, { $set: { integrityRevision: revision.revision } }, { timestamps: false });
      await AssessmentCorrectionRequest.updateOne({ _id: claimed._id, status: 'PENDING', approvalLock: true }, {
        $set: {
          status: 'APPROVED',
          decisionAt: new Date(),
          appliedAt: new Date(),
          previousRevisionId: previousRevision?._id || null,
          newRevisionId: revision._id,
          previousHash: previousRevision?.hash || null,
          newHash: revision.hash,
          previousTransactionId: previousAnchor?.transactionId || null,
          newTransactionId: anchor?.transactionId || null,
          anchoringStatus: anchor?.status || 'PENDING',
          approvalLock: false,
          approvalLockAt: null
        }
      });
    } catch (error) {
      await AssessmentCorrectionRequest.updateOne({ _id: claimed._id, approvalLock: true }, { $set: { approvalLock: false, approvalLockAt: null } });
      throw error;
    }
    await logAudit({ req, institutionId: result.institutionId, action: 'ASSESSMENT_CORRECTION_APPROVED', entityType: 'AssessmentCorrectionRequest', entityId: claimed._id, metadata: { previousRevisionId: previousRevision?._id || null, newRevisionId: revision._id, previousHash: previousRevision?.hash || null, newHash: revision.hash, previousTransactionId: previousAnchor?.transactionId || null, newTransactionId: anchor?.transactionId || null } });
    res.json({ success: true, data: await populateRequest(AssessmentCorrectionRequest.findById(claimed._id)).lean() });
  } catch (error) { next(error); }
};

export const rejectCorrectionRequest = async (req, res, next) => {
  try {
    if (!['INSTITUTION_ADMIN', 'SUPER_ADMIN'].includes(req.user.role)) throw fail(403, 'Only an Institution Admin can reject corrections');
    const reason = String(req.body.rejectionReason || '').trim();
    if (reason.length < 3) throw fail(400, 'A rejection reason is required');
    const request = await loadRequest(req, req.params.id);
    if (request.status !== 'PENDING') throw fail(409, 'This correction request has already been decided');
    if (String(request.requesterId) === String(req.user.id)) throw fail(403, 'The requester cannot reject their own correction');
    const updated = await AssessmentCorrectionRequest.findOneAndUpdate(
      { _id: request._id, status: 'PENDING', approvalLock: { $ne: true } },
      { $set: { status: 'REJECTED', approverId: req.user.id, decisionAt: new Date(), rejectionReason: reason } },
      { new: true }
    );
    if (!updated) throw fail(409, 'This correction request was already processed');
    await logAudit({ req, institutionId: updated.institutionId, action: 'ASSESSMENT_CORRECTION_REJECTED', entityType: 'AssessmentCorrectionRequest', entityId: updated._id, metadata: { rejectionReason: reason } });
    res.json({ success: true, data: await populateRequest(AssessmentCorrectionRequest.findById(updated._id)).lean() });
  } catch (error) { next(error); }
};
