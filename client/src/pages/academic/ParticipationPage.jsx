import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Activity, Edit3, Plus, RefreshCw } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { Card } from '../../components/common/Card';
import { EmptyState, LoadingSpinner } from '../../components/common/LoadingSpinner';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { Modal } from '../../components/common/Modal';
import { Toast } from '../../components/common/Toast';
import { createParticipation, getAttendanceAssignments, getParticipation, updateParticipation } from '../../services/academicActivityService';

const activityTypes = ['CLASS_DISCUSSION', 'PRESENTATION', 'GROUP_WORK', 'LAB_ACTIVITY', 'PROJECT_ACTIVITY', 'OTHER'];
const initialForm = { facultyAssignmentId: '', enrollmentId: '', date: new Date().toISOString().slice(0, 10), activityType: 'OTHER', description: '', score: '0', note: '', correctionReason: '' };
const errorMessage = (error, fallback) => error.response?.data?.message || error.message || fallback;

export const ParticipationPage = () => {
  const { user } = useAuth();
  const canWrite = user?.role === 'FACULTY';
  const [records, setRecords] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [filters, setFilters] = useState({ search: '', activityType: '', dateFrom: '', dateTo: '' });
  const [form, setForm] = useState(initialForm);
  const [editing, setEditing] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [participationResponse, assignmentResponse] = await Promise.all([
        getParticipation({ page: 1, limit: 100, activityType: filters.activityType || undefined, dateFrom: filters.dateFrom || undefined, dateTo: filters.dateTo || undefined }),
        canWrite ? getAttendanceAssignments() : Promise.resolve(null)
      ]);
      if (!participationResponse.data?.success || !Array.isArray(participationResponse.data.data)) throw new Error('Participation response has an unexpected format.');
      setRecords(participationResponse.data.data);
      if (canWrite) {
        if (!assignmentResponse.data?.success || !Array.isArray(assignmentResponse.data.data)) throw new Error('Authorized assignments response has an unexpected format.');
        setAssignments(assignmentResponse.data.data);
      } else setAssignments([]);
    } catch (requestError) {
      setError(errorMessage(requestError, 'Unable to load participation records.'));
    } finally {
      setLoading(false);
    }
  }, [canWrite, filters.activityType, filters.dateFrom, filters.dateTo]);

  useEffect(() => { load(); }, [load]);

  const openCreate = () => {
    const first = assignments[0];
    setEditing(null);
    setForm({ ...initialForm, facultyAssignmentId: first?.assignment?._id || '', enrollmentId: first?.enrollments?.[0]?._id || '' });
    setModalOpen(true);
  };

  const openEdit = (record) => {
    setEditing(record);
    setForm({
      facultyAssignmentId: record.facultyAssignmentId?._id || record.facultyAssignmentId,
      enrollmentId: record.enrollmentId?._id || record.enrollmentId,
      date: record.date ? new Date(record.date).toISOString().slice(0, 10) : initialForm.date,
      activityType: record.activityType || 'OTHER',
      description: record.description || '',
      score: record.score ?? '0',
      note: record.note || '',
      correctionReason: ''
    });
    setModalOpen(true);
  };

  const save = async (event) => {
    event.preventDefault();
    const score = Number(form.score);
    if (!form.facultyAssignmentId || !form.enrollmentId || !form.description.trim() || !form.date || !Number.isFinite(score) || score < 0 || score > 100) {
      setToast({ type: 'error', message: 'Select an authorized student and assignment, enter a description, valid date, and points from 0 to 100.' });
      return;
    }
    setSaving(true);
    try {
      const payload = { ...form, score };
      if (!editing) delete payload.correctionReason;
      if (editing) await updateParticipation(editing._id, payload);
      else await createParticipation(payload);
      setModalOpen(false);
      setToast({ type: 'success', message: editing ? 'Participation correction saved.' : 'Participation recorded.' });
      await load();
    } catch (requestError) {
      setToast({ type: 'error', message: errorMessage(requestError, 'Unable to save participation.') });
    } finally {
      setSaving(false);
    }
  };

  const selectedAssignment = assignments.find((item) => item.assignment._id === form.facultyAssignmentId);
  const visibleRecords = useMemo(() => {
    const search = filters.search.trim().toLowerCase();
    if (!search) return records;
    return records.filter((record) => `${record.description} ${record.activityType} ${record.enrollmentId?.studentId?.fullName || ''} ${record.enrollmentId?.sectionId?.name || ''} ${record.enrollmentId?.sectionId?.code || ''} ${record.facultyAssignmentId?.subjectName || ''} ${record.facultyAssignmentId?.sectionId?.name || ''}`.toLowerCase().includes(search));
  }, [filters.search, records]);

  if (!user) return null;
  return (
    <div className="space-y-6">
      {toast && <Toast type={toast.type} message={toast.message} onClose={() => setToast(null)} />}
      <div className="flex flex-col gap-4 border-b border-slate-800 pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3"><div className="rounded-xl border border-brand-500/20 bg-brand-500/10 p-3 text-brand-400"><Activity className="h-6 w-6" /></div><div><h1 className="text-2xl font-black tracking-tight text-slate-100">Participation</h1><p className="mt-1 text-xs text-slate-400">{user.role === 'STUDENT' ? 'Your authorized participation history.' : 'Tenant-scoped participation activity.'}</p></div></div>
        <div className="flex gap-2"><Button variant="outline" onClick={load} disabled={loading}><RefreshCw className="h-4 w-4" /> Refresh</Button>{canWrite && <Button onClick={openCreate}><Plus className="h-4 w-4" /> Record participation</Button>}</div>
      </div>
      <div className="grid gap-3 md:grid-cols-4"><input value={filters.search} onChange={(event) => setFilters({ ...filters, search: event.target.value })} placeholder="Search student, subject, description..." className="rounded-lg border border-slate-700 bg-slate-950/50 px-3 py-2 text-sm text-slate-200 outline-none focus:border-brand-500" /><select value={filters.activityType} onChange={(event) => setFilters({ ...filters, activityType: event.target.value })} className="rounded-lg border border-slate-700 bg-slate-950/50 px-3 py-2 text-sm text-slate-200"><option value="">All activity types</option>{activityTypes.map((type) => <option key={type}>{type}</option>)}</select><Input type="date" value={filters.dateFrom} onChange={(event) => setFilters({ ...filters, dateFrom: event.target.value })} /><Input type="date" value={filters.dateTo} onChange={(event) => setFilters({ ...filters, dateTo: event.target.value })} /></div>
      {loading ? <LoadingSpinner label="Loading participation..." /> : error ? <EmptyState title="Could not load participation" description={error} action={<Button variant="outline" onClick={load}>Try again</Button>} /> : visibleRecords.length === 0 ? <EmptyState title="No participation records" description={user.role === 'STUDENT' ? 'Your participation records will appear here when authorized faculty record them.' : 'No participation records match the current filters.'} /> : <Card title="Participation records" subtitle={`${visibleRecords.length} record${visibleRecords.length === 1 ? '' : 's'}`}><div className="overflow-x-auto"><table className="w-full min-w-[1120px] text-left text-xs"><thead><tr className="border-b border-slate-800 text-slate-500"><th className="px-3 py-3">Date</th><th className="px-3 py-3">Student</th><th className="px-3 py-3">Subject / Section</th><th className="px-3 py-3">Activity</th><th className="px-3 py-3">Description</th><th className="px-3 py-3">Points</th><th className="px-3 py-3">Recorded By</th><th className="whitespace-nowrap px-3 py-3">Recorded At</th><th className="px-3 py-3">Correction history</th>{canWrite && <th className="px-3 py-3">Actions</th>}</tr></thead><tbody>{visibleRecords.map((record) => <tr key={record._id} className="border-b border-slate-800/60 text-slate-300"><td className="px-3 py-3">{new Date(record.date).toLocaleDateString()}</td><td className="px-3 py-3">{record.enrollmentId?.studentId?.fullName || record.enrollmentId?.enrollmentNumber || 'Authorized student'}</td><td className="px-3 py-3">{record.facultyAssignmentId?.subjectName || 'Subject'}<div className="text-slate-500">{record.facultyAssignmentId?.subjectCode || ''}</div></td><td className="px-3 py-3">{record.activityType || 'OTHER'}</td><td className="max-w-xs px-3 py-3">{record.description}</td><td className="px-3 py-3">{record.score}</td><td className="px-3 py-3">{record.createdBy?.fullName || 'Not recorded (legacy)'}</td><td className="whitespace-nowrap px-3 py-3"><time dateTime={record.createdAt || undefined}>{record.createdAt ? new Date(record.createdAt).toLocaleString() : 'Not recorded'}</time></td><td className="min-w-[240px] px-3 py-3">{record.correctionHistory?.length ? record.correctionHistory.map((correction, index) => <div key={`${correction.changedAt}-${index}`} className="mb-1 rounded border border-slate-800 px-2 py-1">Score {correction.previous.score ?? '—'} → {correction.current.score ?? '—'}; {correction.actorUserId?.fullName || 'Actor not recorded'} at {correction.changedAt ? new Date(correction.changedAt).toLocaleString() : 'Timestamp not recorded'}; {correction.reason || 'Reason not recorded'}</div>) : <span className="text-slate-500">None</span>}</td>{canWrite && <td className="px-3 py-3"><Button variant="outline" onClick={() => openEdit(record)}><Edit3 className="h-4 w-4" /> Correct</Button></td>}</tr>)}</tbody></table></div></Card>}
      <Modal isOpen={modalOpen} onClose={() => !saving && setModalOpen(false)} title={editing ? 'Correct participation' : 'Record participation'} maxWidth="max-w-3xl"><form onSubmit={save} className="space-y-4"><label className="space-y-1.5"><span className="block text-xs font-semibold uppercase tracking-wider text-slate-300">Authorized assignment</span><select required value={form.facultyAssignmentId} onChange={(event) => setForm({ ...form, facultyAssignmentId: event.target.value, enrollmentId: '' })} className="w-full rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 text-sm text-slate-100"><option value="">Select assignment</option>{assignments.map((item) => <option key={item.assignment._id} value={item.assignment._id}>{item.assignment.subjectName} ({item.assignment.subjectCode})</option>)}</select></label><label className="space-y-1.5"><span className="block text-xs font-semibold uppercase tracking-wider text-slate-300">Enrolled student</span><select required value={form.enrollmentId} onChange={(event) => setForm({ ...form, enrollmentId: event.target.value })} className="w-full rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 text-sm text-slate-100"><option value="">Select student</option>{(selectedAssignment?.enrollments || []).map((enrollment) => <option key={enrollment._id} value={enrollment._id}>{enrollment.studentId?.fullName || enrollment.enrollmentNumber} — Roll {enrollment.rollNumber}</option>)}</select></label><div className="grid gap-4 sm:grid-cols-2"><Input label="Activity date" type="date" required value={form.date} onChange={(event) => setForm({ ...form, date: event.target.value })} /><Input label="Participation points" type="number" min="0" max="100" step="0.01" required value={form.score} onChange={(event) => setForm({ ...form, score: event.target.value })} /></div><label className="space-y-1.5"><span className="block text-xs font-semibold uppercase tracking-wider text-slate-300">Activity type</span><select value={form.activityType} onChange={(event) => setForm({ ...form, activityType: event.target.value })} className="w-full rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 text-sm text-slate-100">{activityTypes.map((type) => <option key={type}>{type}</option>)}</select></label><Input label="Description" required value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} /><Input label="Notes (optional)" value={form.note} onChange={(event) => setForm({ ...form, note: event.target.value })} />{editing && <Input label="Correction reason" required value={form.correctionReason} onChange={(event) => setForm({ ...form, correctionReason: event.target.value })} />}<div className="flex justify-end gap-3"><Button variant="outline" type="button" onClick={() => setModalOpen(false)} disabled={saving}>Cancel</Button><Button type="submit" loading={saving}>Save</Button></div></form></Modal>
    </div>
  );
};
