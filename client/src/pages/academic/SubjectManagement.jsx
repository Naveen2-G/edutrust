import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Plus, Search } from 'lucide-react';
import api from '../../services/api';
import { Card } from '../../components/common/Card';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { Modal } from '../../components/common/Modal';
import { Toast } from '../../components/common/Toast';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { EmptyState } from '../../components/common/EmptyState';
import { StatusBadge } from '../../components/common/Badge';

const initialForm = {
  name: '', code: '', departmentId: '', programId: '', academicYearId: '',
  semesterId: '', type: 'CORE', credits: 3, status: 'ACTIVE'
};

const optionLabel = (item) => item.code ? `${item.name} (${item.code})` : item.name;
const idOf = (value) => value?._id || value;

const SubjectManagement = () => {
  const [subjects, setSubjects] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [programs, setPrograms] = useState([]);
  const [academicYears, setAcademicYears] = useState([]);
  const [semesters, setSemesters] = useState([]);
  const [optionsError, setOptionsError] = useState('');
  const [filters, setFilters] = useState({ search: '', departmentId: '', programId: '', status: '' });
  const [form, setForm] = useState(initialForm);
  const [editing, setEditing] = useState(null);
  const [loading, setLoading] = useState(true);
  const [optionsLoading, setOptionsLoading] = useState(true);
  const [programsLoading, setProgramsLoading] = useState(false);
  const [semestersLoading, setSemestersLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [toast, setToast] = useState(null);
  const programRequest = useRef(0);
  const semesterRequest = useRef(0);
  const subjectRequest = useRef(0);

  const loadBaseOptions = async () => {
    try {
      setOptionsLoading(true);
      setOptionsError('');
      const [departmentResponse, yearResponse] = await Promise.all([
        api.get('/departments', { params: { limit: 100 } }),
        api.get('/academic-years', { params: { limit: 100 } })
      ]);
      setDepartments(departmentResponse.data.data || []);
      setAcademicYears(yearResponse.data.data || []);
    } catch (error) {
      const message = error.response?.data?.message || 'Unable to load departments and academic years';
      setOptionsError(message);
      setToast({ type: 'error', message });
    } finally {
      setOptionsLoading(false);
    }
  };

  const loadPrograms = async (departmentId) => {
    const requestId = ++programRequest.current;
    if (!departmentId) {
      setPrograms([]);
      setProgramsLoading(false);
      return;
    }
    try {
      setProgramsLoading(true);
      const response = await api.get('/programs', { params: { limit: 100, departmentId } });
      if (requestId === programRequest.current) setPrograms(response.data.data || []);
    } catch (error) {
      if (requestId === programRequest.current) {
        setPrograms([]);
        setToast({ type: 'error', message: error.response?.data?.message || 'Unable to load programs' });
      }
    } finally {
      if (requestId === programRequest.current) setProgramsLoading(false);
    }
  };

  const loadSemesters = async (programId, academicYearId) => {
    const requestId = ++semesterRequest.current;
    if (!programId || !academicYearId) {
      setSemesters([]);
      setSemestersLoading(false);
      return;
    }
    try {
      setSemestersLoading(true);
      const response = await api.get('/semesters', { params: { limit: 100, programId, academicYearId } });
      if (requestId === semesterRequest.current) setSemesters(response.data.data || []);
    } catch (error) {
      if (requestId === semesterRequest.current) {
        setSemesters([]);
        setToast({ type: 'error', message: error.response?.data?.message || 'Unable to load semesters' });
      }
    } finally {
      if (requestId === semesterRequest.current) setSemestersLoading(false);
    }
  };

  const loadSubjects = async () => {
    const requestId = ++subjectRequest.current;
    try {
      setLoading(true);
      const response = await api.get('/allocation/subjects', {
        params: Object.fromEntries(Object.entries(filters).filter(([, value]) => value))
      });
      if (requestId === subjectRequest.current) setSubjects(response.data.data || []);
    } catch (error) {
      if (requestId === subjectRequest.current) setToast({ type: 'error', message: error.response?.data?.message || 'Unable to load subjects' });
    } finally {
      if (requestId === subjectRequest.current) setLoading(false);
    }
  };

  useEffect(() => { loadBaseOptions(); }, []);
  useEffect(() => {
    setPrograms([]);
    setSemesters([]);
    loadPrograms(form.departmentId);
  }, [form.departmentId]);
  useEffect(() => {
    loadSemesters(form.programId, form.academicYearId);
  }, [form.programId, form.academicYearId]);
  useEffect(() => { loadSubjects(); }, [filters]);
  useEffect(() => {
    const refresh = () => { loadBaseOptions(); loadPrograms(form.departmentId); loadSemesters(form.programId, form.academicYearId); loadSubjects(); };
    window.addEventListener('focus', refresh);
    return () => window.removeEventListener('focus', refresh);
  }, [form.departmentId, form.programId, form.academicYearId, filters]);

  const filteredPrograms = useMemo(
    () => programs.filter((program) => !form.departmentId || String(idOf(program.departmentId)) === String(form.departmentId)),
    [programs, form.departmentId]
  );
  const filteredSemesters = useMemo(
    () => semesters.filter((semester) => (!form.programId || String(idOf(semester.programId)) === String(form.programId))
      && (!form.academicYearId || String(idOf(semester.academicYearId)) === String(form.academicYearId))),
    [semesters, form.programId, form.academicYearId]
  );

  const setField = (field, value) => {
    const next = { ...form, [field]: value };
    if (field === 'departmentId') {
      next.programId = '';
      next.semesterId = '';
    }
    if (field === 'programId') next.semesterId = '';
    if (field === 'academicYearId') next.semesterId = '';
    setForm(next);
  };

  const openCreate = () => {
    setEditing(null);
    setForm(initialForm);
    setModalOpen(true);
  };

  const openEdit = (subject) => {
    setEditing(subject);
    setForm({
      name: subject.name,
      code: subject.code,
      departmentId: idOf(subject.departmentId),
      programId: idOf(subject.programId),
      academicYearId: idOf(subject.academicYearId),
      semesterId: idOf(subject.semesterId),
      type: subject.type,
      credits: subject.credits,
      status: subject.status
    });
    setModalOpen(true);
  };

  const submit = async (event) => {
    event.preventDefault();
    try {
      setSubmitting(true);
      if (editing) await api.patch(`/allocation/subjects/${editing._id}`, form);
      else await api.post('/allocation/subjects', form);
      setModalOpen(false);
      setToast({ type: 'success', message: editing ? 'Subject updated successfully' : 'Subject created successfully' });
      await loadSubjects();
    } catch (error) {
      setToast({ type: 'error', message: error.response?.data?.message || 'Unable to save subject' });
    } finally {
      setSubmitting(false);
    }
  };

  const toggleStatus = async (subject) => {
    try {
      await api.patch(`/allocation/subjects/${subject._id}`, { status: subject.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE' });
      await loadSubjects();
    } catch (error) {
      setToast({ type: 'error', message: error.response?.data?.message || 'Unable to update subject status' });
    }
  };

  const departmentName = (value) => departments.find((item) => String(item._id) === String(idOf(value))) || (value?._id ? value : null);
  const programName = (value) => programs.find((item) => String(item._id) === String(idOf(value))) || (value?._id ? value : null);

  const Select = ({ label, value, options, onChange, required = false, disabled = false, emptyMessage }) => {
    const [search, setSearch] = useState('');
    const filtered = options.filter((item) => optionLabel(item).toLowerCase().includes(search.toLowerCase()));
    return <label className="block space-y-1.5">
      <span className="block text-xs font-semibold text-slate-300 uppercase tracking-wider">{label}</span>
      <input className="block w-full rounded-lg bg-slate-900/90 border border-slate-800 px-3.5 py-2 text-sm text-slate-100" placeholder={`Search ${label.toLowerCase()}...`} value={search} onChange={(event) => setSearch(event.target.value)} disabled={disabled} />
      <select className="block w-full rounded-lg bg-slate-900/90 border border-slate-800 px-3.5 py-2 text-sm text-slate-100" value={value || ''} onChange={(event) => onChange(event.target.value)} required={required} disabled={disabled}>
        <option value="">{emptyMessage || `Select ${label.toLowerCase()}`}</option>
        {filtered.map((item) => <option key={item._id} value={item._id}>{optionLabel(item)}</option>)}
      </select>
    </label>;
  };

  return <div className="space-y-6">
    {toast && <Toast type={toast.type} message={toast.message} onClose={() => setToast(null)} />}
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-5">
      <div><h1 className="text-2xl font-black text-slate-100">Subjects</h1><p className="text-xs text-slate-400 mt-1">Manage institution-scoped subjects and offerings</p></div>
      <Button variant="primary" onClick={openCreate}><Plus className="w-4 h-4" />Add Subject</Button>
    </div>
    <Card className="p-4 grid grid-cols-1 md:grid-cols-4 gap-3">
      <Input placeholder="Search subjects..." icon={Search} value={filters.search} onChange={(event) => setFilters({ ...filters, search: event.target.value })} />
      <select className="rounded-lg bg-slate-900/90 border border-slate-800 px-3 text-sm text-slate-100" value={filters.departmentId} onChange={(event) => setFilters({ ...filters, departmentId: event.target.value })}><option value="">All departments</option>{departments.map((item) => <option key={item._id} value={item._id}>{optionLabel(item)}</option>)}</select>
      <select className="rounded-lg bg-slate-900/90 border border-slate-800 px-3 text-sm text-slate-100" value={filters.programId} onChange={(event) => setFilters({ ...filters, programId: event.target.value })}><option value="">All programs</option>{programs.map((item) => <option key={item._id} value={item._id}>{optionLabel(item)}</option>)}</select>
      <select className="rounded-lg bg-slate-900/90 border border-slate-800 px-3 text-sm text-slate-100" value={filters.status} onChange={(event) => setFilters({ ...filters, status: event.target.value })}><option value="">All statuses</option><option value="ACTIVE">Active</option><option value="INACTIVE">Inactive</option></select>
    </Card>
    {loading || optionsLoading ? <LoadingSpinner label="Loading subjects..." /> : subjects.length === 0 ? <EmptyState title="No subjects found" description="Create a subject or adjust the filters." /> : <Card className="overflow-x-auto p-0"><table className="w-full text-left text-sm"><thead className="border-b border-slate-800 text-xs uppercase text-slate-500"><tr>{['Name', 'Code', 'Department', 'Program', 'Type', 'Credits', 'Status', 'Actions'].map((column) => <th className="px-5 py-4" key={column}>{column}</th>)}</tr></thead><tbody>{subjects.map((subject) => <tr className="border-b border-slate-800/60 text-slate-300" key={subject._id}><td className="px-5 py-4">{subject.name}</td><td className="px-5 py-4">{subject.code}</td><td className="px-5 py-4">{departmentName(subject.departmentId)?.name || '-'}</td><td className="px-5 py-4">{programName(subject.programId)?.name || '-'}</td><td className="px-5 py-4">{subject.type}</td><td className="px-5 py-4">{subject.credits}</td><td className="px-5 py-4"><StatusBadge status={subject.status} /></td><td className="px-5 py-4 flex gap-3"><button className="text-xs text-brand-300 hover:text-brand-200" onClick={() => openEdit(subject)}>Edit</button><button className="text-xs text-brand-300 hover:text-brand-200" onClick={() => toggleStatus(subject)}>{subject.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}</button></td></tr>)}</tbody></table></Card>}
    {optionsError && <p className="text-sm text-rose-400">{optionsError}</p>}
    <Modal isOpen={modalOpen} onClose={() => !submitting && setModalOpen(false)} title={editing ? 'Edit Subject' : 'Create Subject'}><form className="space-y-4" onSubmit={submit}><Input label="Subject Name" value={form.name} required onChange={(event) => setField('name', event.target.value)} /><Input label="Subject Code" value={form.code} required onChange={(event) => setField('code', event.target.value)} /><Select label="Department" value={form.departmentId} options={departments} required onChange={(value) => setField('departmentId', value)} disabled={optionsLoading} emptyMessage={optionsLoading ? 'Loading departments...' : 'No departments available'} /><Select label="Program" value={form.programId} options={filteredPrograms} required onChange={(value) => setField('programId', value)} disabled={optionsLoading || programsLoading || !form.departmentId} emptyMessage={programsLoading ? 'Loading programs...' : !form.departmentId ? 'Select a department first' : 'No programs for this department'} /><Select label="Academic Year" value={form.academicYearId} options={academicYears} required onChange={(value) => setField('academicYearId', value)} disabled={optionsLoading} emptyMessage={optionsLoading ? 'Loading academic years...' : 'No academic years available'} /><Select label="Semester" value={form.semesterId} options={filteredSemesters} required onChange={(value) => setField('semesterId', value)} disabled={optionsLoading || semestersLoading || !form.programId || !form.academicYearId} emptyMessage={semestersLoading ? 'Loading semesters...' : !form.programId || !form.academicYearId ? 'Select a program and academic year first' : 'No semesters for this academic scope'} /><label className="block space-y-1.5"><span className="block text-xs font-semibold text-slate-300 uppercase tracking-wider">Subject Type</span><select className="block w-full rounded-lg bg-slate-900/90 border border-slate-800 px-3.5 py-2 text-sm text-slate-100" value={form.type} required onChange={(event) => setField('type', event.target.value)}>{['CORE', 'ELECTIVE', 'PRACTICAL', 'LABORATORY', 'PROJECT', 'ASSOCIATE'].map((type) => <option key={type} value={type}>{type}</option>)}</select></label><Input label="Credits" type="number" min="0" value={form.credits} required onChange={(event) => setField('credits', event.target.value)} /><label className="block space-y-1.5"><span className="block text-xs font-semibold text-slate-300 uppercase tracking-wider">Status</span><select className="block w-full rounded-lg bg-slate-900/90 border border-slate-800 px-3.5 py-2 text-sm text-slate-100" value={form.status} onChange={(event) => setField('status', event.target.value)}><option value="ACTIVE">Active</option><option value="INACTIVE">Inactive</option></select></label><div className="flex justify-end gap-3 border-t border-slate-800 pt-4"><Button variant="secondary" type="button" disabled={submitting} onClick={() => setModalOpen(false)}>Cancel</Button><Button variant="primary" type="submit" disabled={submitting}>{submitting ? 'Saving...' : editing ? 'Save Changes' : 'Create Subject'}</Button></div></form></Modal>
  </div>;
};

export default SubjectManagement;
