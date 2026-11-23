import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { BookOpen, Check, Edit3, Plus, RefreshCw, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { Card } from '../../components/common/Card';
import { EmptyState, LoadingSpinner } from '../../components/common/LoadingSpinner';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { Modal } from '../../components/common/Modal';
import { Toast } from '../../components/common/Toast';
import {
  createAssessment,
  createAssessmentResult,
  getAssessmentResults,
  getAssessments,
  getAttendanceAssignments,
  getCorrectionRequests,
  createCorrectionRequest,
  approveCorrectionRequest,
  rejectCorrectionRequest,
  publishAssessment,
  updateAssessment,
  updateAssessmentResult
} from '../../services/academicActivityService';

const assessmentTypes = ['QUIZ', 'ASSIGNMENT', 'MIDTERM', 'ENDTERM', 'FINAL', 'LAB', 'PROJECT', 'PRACTICAL', 'OTHER'];
const initialForm = { title: '', description: '', type: 'ASSIGNMENT', assessmentDate: new Date().toISOString().slice(0, 10), maxMarks: '', passingMarks: '', facultyAssignmentId: '' };

const messageFor = (error, fallback) => error.response?.data?.message || error.message || fallback;
const assignmentId = (assessment) => assessment.facultyAssignmentId?._id || assessment.facultyAssignmentId;
const assignmentLabel = (item) => `${item.assignment.subjectName} (${item.assignment.subjectCode})`;

export const AssessmentPage = ({ resultsMode = false }) => {
  const { user } = useAuth();
  const canWrite = user && ['SUPER_ADMIN', 'INSTITUTION_ADMIN', 'FACULTY'].includes(user.role);
  const [assessments, setAssessments] = useState([]);
  const [results, setResults] = useState([]);
  const [correctionRequests, setCorrectionRequests] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [search, setSearch] = useState('');
  const [form, setForm] = useState(initialForm);
  const [editing, setEditing] = useState(null);
  const [selectedAssessment, setSelectedAssessment] = useState(null);
  const [resultMarks, setResultMarks] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState(null);
  const [assessmentModalOpen, setAssessmentModalOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const requests = [getAssessments({ page: 1, limit: 100, search: search || undefined })];
      if (resultsMode || canWrite) requests.push(getAssessmentResults({ page: 1, limit: 100 }));
      if (canWrite) requests.push(getAttendanceAssignments());
      if (resultsMode && ['INSTITUTION_ADMIN', 'FACULTY'].includes(user.role)) requests.push(getCorrectionRequests());
      const responses = await Promise.all(requests);
      const assessmentResponse = responses[0];
      if (!assessmentResponse.data?.success || !Array.isArray(assessmentResponse.data.data)) throw new Error('Assessments response has an unexpected format.');
      setAssessments(assessmentResponse.data.data);
      let index = 1;
      if (resultsMode || canWrite) {
        const resultResponse = responses[index++];
        if (!resultResponse.data?.success || !Array.isArray(resultResponse.data.data)) throw new Error('Assessment results response has an unexpected format.');
        setResults(resultResponse.data.data.filter((item) => item.assessmentId));
      } else setResults([]);
      if (canWrite) {
        const assignmentResponse = responses[index];
        if (!assignmentResponse.data?.success || !Array.isArray(assignmentResponse.data.data)) throw new Error('Authorized assignments response has an unexpected format.');
        setAssignments(assignmentResponse.data.data);
        index += 1;
      } else setAssignments([]);
      if (resultsMode && ['INSTITUTION_ADMIN', 'FACULTY'].includes(user.role)) {
        const correctionResponse = responses[index];
        if (!correctionResponse.data?.success || !Array.isArray(correctionResponse.data.data)) throw new Error('Correction requests response has an unexpected format.');
        setCorrectionRequests(correctionResponse.data.data);
      } else setCorrectionRequests([]);
    } catch (requestError) {
      setError(messageFor(requestError, 'Unable to load assessments.'));
    } finally {
      setLoading(false);
    }
  }, [canWrite, resultsMode, search, user?.role]);

  useEffect(() => { load(); }, [load]);

  const openCreate = () => {
    setEditing(null);
    setForm({ ...initialForm, facultyAssignmentId: assignments[0]?.assignment?._id || '' });
    setAssessmentModalOpen(true);
  };

  const openEdit = (assessment) => {
    setEditing(assessment);
    setForm({
      title: assessment.title || '',
      description: assessment.description || '',
      type: assessment.type || 'OTHER',
      assessmentDate: assessment.assessmentDate ? new Date(assessment.assessmentDate).toISOString().slice(0, 10) : initialForm.assessmentDate,
      maxMarks: assessment.maxMarks,
      passingMarks: assessment.passingMarks ?? '',
      facultyAssignmentId: assignmentId(assessment) || ''
    });
    setAssessmentModalOpen(true);
  };

  const saveAssessment = async (event) => {
    event.preventDefault();
    const maxMarks = Number(form.maxMarks);
    const passingMarks = Number(form.passingMarks);
    if (!form.title.trim() || !form.facultyAssignmentId || !Number.isFinite(maxMarks) || maxMarks <= 0 || !Number.isFinite(passingMarks) || passingMarks < 0 || passingMarks > maxMarks) {
      setToast({ type: 'error', message: 'Enter a title, authorized assignment, positive maximum marks, and passing marks within the maximum.' });
      return;
    }
    setSaving(true);
    try {
      const payload = { ...form, maxMarks, passingMarks };
      if (editing) await updateAssessment(editing._id, payload);
      else await createAssessment(payload);
      setAssessmentModalOpen(false);
      setToast({ type: 'success', message: editing ? 'Assessment updated.' : 'Assessment created as a draft.' });
      await load();
    } catch (requestError) {
      setToast({ type: 'error', message: messageFor(requestError, 'Unable to save assessment.') });
    } finally {
      setSaving(false);
    }
  };

  const changeStatus = async (assessment, status) => {
    setSaving(true);
    try {
      await publishAssessment(assessment._id, status);
      setToast({ type: 'success', message: status === 'PUBLISHED' ? 'Assessment published.' : 'Assessment closed.' });
      await load();
    } catch (requestError) {
      setToast({ type: 'error', message: messageFor(requestError, 'Unable to change assessment status.') });
    } finally {
      setSaving(false);
    }
  };

  const saveResult = async (assessment, enrollmentId) => {
    const marks = Number(resultMarks[enrollmentId]);
    if (!Number.isFinite(marks) || marks < 0 || marks > assessment.maxMarks) {
      setToast({ type: 'error', message: `Marks must be between 0 and ${assessment.maxMarks}.` });
      return;
    }
    setSaving(true);
    try {
      await createAssessmentResult({ assessmentId: assessment._id, enrollmentId, marks });
      setToast({ type: 'success', message: 'Result saved.' });
      setResultMarks((current) => ({ ...current, [enrollmentId]: '' }));
      await load();
    } catch (requestError) {
      setToast({ type: 'error', message: messageFor(requestError, 'Unable to save result.') });
    } finally {
      setSaving(false);
    }
  };

  const requestResultCorrection = async (result) => {
    const marks = Number(window.prompt(`Correct marks (0-${result.assessmentId.maxMarks})`, result.marks));
    const correctionReason = window.prompt('Correction reason');
    if (!Number.isFinite(marks) || marks < 0 || marks > result.assessmentId.maxMarks || !correctionReason?.trim()) {
      setToast({ type: 'error', message: 'A valid mark and correction reason are required.' });
      return;
    }
    setSaving(true);
    try {
      await createCorrectionRequest({ assessmentId: result.assessmentId._id, assessmentResultId: result._id, proposedMarks: marks, reason: correctionReason.trim() });
      setToast({ type: 'success', message: 'Correction request submitted for Institution Admin approval.' });
      await load();
    } catch (requestError) {
      setToast({ type: 'error', message: messageFor(requestError, 'Unable to correct result.') });
    } finally {
      setSaving(false);
    }
  };

  const decideCorrection = async (request, decision) => {
    const rejectionReason = decision === 'REJECTED' ? window.prompt('Rejection reason') : '';
    if (decision === 'REJECTED' && !rejectionReason?.trim()) {
      setToast({ type: 'error', message: 'A rejection reason is required.' });
      return;
    }
    setSaving(true);
    try {
      if (decision === 'APPROVED') await approveCorrectionRequest(request._id);
      else await rejectCorrectionRequest(request._id, rejectionReason.trim());
      setToast({ type: 'success', message: decision === 'APPROVED' ? 'Correction approved and applied.' : 'Correction rejected.' });
      await load();
    } catch (requestError) {
      setToast({ type: 'error', message: messageFor(requestError, 'Unable to decide correction request.') });
    } finally {
      setSaving(false);
    }
  };

  const visibleAssessments = useMemo(() => {
    const needle = search.trim().toLowerCase();
    if (!needle) return assessments;
    return assessments.filter((item) => `${item.title} ${item.type} ${item.facultyAssignmentId?.subjectName || ''}`.toLowerCase().includes(needle));
  }, [assessments, search]);

  const resultByAssessment = useMemo(() => results.reduce((map, result) => {
    const key = result.assessmentId?._id || result.assessmentId;
    if (!map[key]) map[key] = [];
    map[key].push(result);
    return map;
  }, {}), [results]);

  if (!user) return null;
  return (
    <div className="space-y-6">
      {toast && <Toast type={toast.type} message={toast.message} onClose={() => setToast(null)} />}
      <div className="flex flex-col gap-4 border-b border-slate-800 pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3"><div className="rounded-xl border border-brand-500/20 bg-brand-500/10 p-3 text-brand-400"><BookOpen className="h-6 w-6" /></div><div><h1 className="text-2xl font-black tracking-tight text-slate-100">{resultsMode ? 'Assessment Results' : 'Assessments'}</h1><p className="mt-1 text-xs text-slate-400">{user.role === 'STUDENT' ? 'Published assessments and your own published results.' : 'Tenant-scoped assessments and authorized academic assignments.'}</p></div></div>
        <div className="flex gap-2"><Button variant="outline" onClick={load} disabled={loading}><RefreshCw className="h-4 w-4" /> Refresh</Button>{canWrite && !resultsMode && <Button onClick={openCreate}><Plus className="h-4 w-4" /> New assessment</Button>}</div>
      </div>
      <div className="flex gap-3"><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search assessments..." className="w-full max-w-md rounded-lg border border-slate-700 bg-slate-950/50 px-3 py-2 text-sm text-slate-200 outline-none focus:border-brand-500" /></div>
      {resultsMode && correctionRequests.length > 0 && <Card title={user.role === 'INSTITUTION_ADMIN' ? 'Published result corrections' : 'My correction requests'} subtitle={user.role === 'INSTITUTION_ADMIN' ? 'Review requests from authorized faculty.' : 'Track decisions for your published-result corrections.'}><div className="space-y-3">{correctionRequests.map((request) => <div key={request._id} className="rounded-lg border border-slate-800 p-3 text-sm"><div className="flex flex-wrap justify-between gap-2"><strong className="text-slate-200">{request.assessmentId?.title || 'Assessment'} · {request.enrollmentId?.studentId?.fullName || request.enrollmentId?.enrollmentNumber || 'Student'}</strong><span className="text-xs text-slate-400">{request.status}</span></div><p className="mt-1 text-slate-400">{request.originalMarks} → {request.proposedMarks} · {request.reason}</p><p className="text-xs text-slate-500">Requested by {request.requesterId?.fullName || 'Faculty'} on {new Date(request.createdAt).toLocaleString()}</p>{user.role === 'INSTITUTION_ADMIN' && request.status === 'PENDING' && <div className="mt-2 flex gap-2"><Button onClick={() => decideCorrection(request, 'APPROVED')} disabled={saving}><Check className="h-4 w-4" /> Approve</Button><Button variant="outline" onClick={() => decideCorrection(request, 'REJECTED')} disabled={saving}><X className="h-4 w-4" /> Reject</Button></div>}{request.status === 'REJECTED' && <p className="mt-1 text-xs text-rose-400">Rejection: {request.rejectionReason}</p>}</div>)}</div></Card>}
      {loading ? <LoadingSpinner label="Loading assessments..." /> : error ? <EmptyState title="Could not load assessments" description={error} action={<Button variant="outline" onClick={load}>Try again</Button>} /> : visibleAssessments.length === 0 ? <EmptyState title="No assessments found" description={user.role === 'STUDENT' ? 'Published assessments for your active enrollments will appear here.' : 'Create an assessment for an authorized assignment to get started.'} /> : (
        <div className="space-y-4">{visibleAssessments.map((assessment) => {
          const assignment = assessment.facultyAssignmentId;
          const existingResults = resultByAssessment[assessment._id] || [];
          const authorizedAssignment = assignments.find((item) => item.assignment._id === assignmentId(assessment));
          return <Card key={assessment._id} title={assessment.title} subtitle={`${assignment?.subjectName || 'Authorized subject'}${assignment?.subjectCode ? ` · ${assignment.subjectCode}` : ''}`}>
            <div className="grid gap-3 text-sm text-slate-300 md:grid-cols-4"><div><span className="text-xs text-slate-500">Type</span><p>{assessment.type}</p></div><div><span className="text-xs text-slate-500">Date</span><p>{new Date(assessment.assessmentDate).toLocaleDateString()}</p></div><div><span className="text-xs text-slate-500">Marks</span><p>{assessment.passingMarks ?? '—'} / {assessment.maxMarks}</p></div><div><span className="text-xs text-slate-500">Status</span><p>{assessment.status}</p></div></div>
            {assessment.description && <p className="mt-3 text-sm text-slate-400">{assessment.description}</p>}
            {canWrite && !resultsMode && <div className="mt-4 flex flex-wrap gap-2"><Button variant="outline" onClick={() => openEdit(assessment)} disabled={assessment.status === 'PUBLISHED'}><Edit3 className="h-4 w-4" /> Edit</Button>{assessment.status === 'DRAFT' && <Button onClick={() => changeStatus(assessment, 'PUBLISHED')} disabled={saving}><Check className="h-4 w-4" /> Publish</Button>}{assessment.status === 'PUBLISHED' && <Button variant="outline" onClick={() => changeStatus(assessment, 'ARCHIVED')} disabled={saving}><X className="h-4 w-4" /> Close</Button>}</div>}
            {resultsMode && user.role !== 'STUDENT' && authorizedAssignment && <div className="mt-5 space-y-2"><h3 className="text-sm font-semibold text-slate-200">Enter results</h3>{authorizedAssignment.enrollments.map((enrollment) => { const saved = existingResults.find((item) => (item.enrollmentId?._id || item.enrollmentId) === enrollment._id); return <div key={enrollment._id} className="flex flex-col gap-2 rounded-lg border border-slate-800 p-3 sm:flex-row sm:items-center sm:justify-between"><span>{enrollment.studentId?.fullName || enrollment.enrollmentNumber}</span>{saved ? <div className="flex items-center gap-3"><span className={saved.status === 'PUBLISHED' ? 'text-emerald-400' : 'text-slate-400'}>{saved.marks} / {assessment.maxMarks} · {saved.status || (assessment.status === 'PUBLISHED' ? 'PUBLISHED' : 'DRAFT')}</span>{user.role === 'FACULTY' && saved.status === 'PUBLISHED' && <Button variant="outline" onClick={() => requestResultCorrection(saved)} disabled={saving}>Request correction</Button>}</div> : <div className="flex gap-2"><Input type="number" min="0" max={assessment.maxMarks} placeholder="Marks" value={resultMarks[enrollment._id] || ''} onChange={(event) => setResultMarks((current) => ({ ...current, [enrollment._id]: event.target.value }))} /><Button onClick={() => saveResult(assessment, enrollment._id)} disabled={saving}>Save</Button></div>}</div>; })}</div>}
            {resultsMode && existingResults.length > 0 && <div className="mt-4 space-y-2 text-sm text-slate-300">{user.role === 'STUDENT' && <>Your result: <strong>{existingResults[0].marks} / {assessment.maxMarks}</strong>{existingResults[0].grade ? ` · ${existingResults[0].grade}` : ''}</>}<div className="grid gap-1 text-xs text-slate-500 sm:grid-cols-2"><div>Uploaded: {existingResults[0].createdAt ? new Date(existingResults[0].createdAt).toLocaleString() : 'Not recorded'}{existingResults[0].createdBy?.fullName ? ` by ${existingResults[0].createdBy.fullName}` : ''}</div><div>Published: {existingResults[0].publishedAt || assessment.publishedAt ? new Date(existingResults[0].publishedAt || assessment.publishedAt).toLocaleString() : 'Not recorded'}{(existingResults[0].publishedBy?.fullName || assessment.publishedBy?.fullName) ? ` by ${existingResults[0].publishedBy?.fullName || assessment.publishedBy.fullName}` : ''}</div>{(existingResults[0].approvedAt || existingResults[0].approvedBy?.fullName) && <div>Approved: {existingResults[0].approvedAt ? new Date(existingResults[0].approvedAt).toLocaleString() : 'Not recorded'}{existingResults[0].approvedBy?.fullName ? ` by ${existingResults[0].approvedBy.fullName}` : ''}</div>}{user.role !== 'STUDENT' && existingResults[0].correctionHistory?.length > 0 && <div className="sm:col-span-2">Corrections: {existingResults[0].correctionHistory.map((correction, index) => <div key={`${correction.changedAt}-${index}`} className="mt-1 rounded border border-slate-800 px-2 py-1">Marks {correction.previousMarks} → {correction.newMarks}; {correction.actorUserId?.fullName || 'Actor not recorded'} at {correction.changedAt ? new Date(correction.changedAt).toLocaleString() : 'Timestamp not recorded'}; {correction.reason}</div>)}</div>}</div></div>}
          </Card>;
        })}</div>
      )}
      <Modal isOpen={assessmentModalOpen} onClose={() => !saving && setAssessmentModalOpen(false)} title={editing ? 'Edit assessment' : 'Create assessment'} maxWidth="max-w-3xl">
        <form onSubmit={saveAssessment} className="space-y-4">
          <Input label="Title" required value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} />
          <Input label="Description" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} />
          <label className="space-y-1.5"><span className="block text-xs font-semibold uppercase tracking-wider text-slate-300">Authorized assignment</span><select required value={form.facultyAssignmentId} onChange={(event) => setForm({ ...form, facultyAssignmentId: event.target.value })} className="w-full rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 text-sm text-slate-100"><option value="">Select assignment</option>{assignments.map((item) => <option key={item.assignment._id} value={item.assignment._id}>{assignmentLabel(item)}</option>)}</select></label>
          <div className="grid gap-4 sm:grid-cols-2"><Input label="Assessment date" type="date" required value={form.assessmentDate} onChange={(event) => setForm({ ...form, assessmentDate: event.target.value })} /><label className="space-y-1.5"><span className="block text-xs font-semibold uppercase tracking-wider text-slate-300">Type</span><select value={form.type} onChange={(event) => setForm({ ...form, type: event.target.value })} className="w-full rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 text-sm text-slate-100">{assessmentTypes.map((type) => <option key={type}>{type}</option>)}</select></label><Input label="Maximum marks" type="number" min="0.01" step="0.01" required value={form.maxMarks} onChange={(event) => setForm({ ...form, maxMarks: event.target.value })} /><Input label="Passing marks" type="number" min="0" step="0.01" required value={form.passingMarks} onChange={(event) => setForm({ ...form, passingMarks: event.target.value })} /></div>
          <div className="flex justify-end gap-3"><Button variant="outline" type="button" onClick={() => setAssessmentModalOpen(false)} disabled={saving}>Cancel</Button><Button type="submit" loading={saving}>Save draft</Button></div>
        </form>
      </Modal>
    </div>
  );
};
