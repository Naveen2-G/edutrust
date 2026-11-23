import React, { useEffect, useMemo, useState } from 'react';
import { Card } from '../../components/common/Card';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { Toast } from '../../components/common/Toast';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import api from '../../services/api';

const SelectField = ({ label, value, onChange, options, disabled = false }) => (
  <label className="block space-y-1.5">
    <span className="block text-xs font-semibold text-slate-300 uppercase tracking-wider">{label}</span>
    <select value={value} disabled={disabled} onChange={(event) => onChange(event.target.value)} className="block w-full rounded-lg bg-slate-900 border border-slate-800 px-3 py-2 text-sm text-slate-100 disabled:opacity-50">
      <option value="">Select {label.toLowerCase()}</option>
      {options.map((option) => <option key={option._id} value={option._id}>{option.name || option.fullName} {option.code ? `(${option.code})` : ''}</option>)}
    </select>
  </label>
);

export const AllocationManagement = () => {
  const [structure, setStructure] = useState(null);
  const [subjects, setSubjects] = useState([]);
  const [faculty, setFaculty] = useState([]);
  const [students, setStudents] = useState([]);
  const [matrix, setMatrix] = useState([]);
  const [matrixPagination, setMatrixPagination] = useState({ page: 1, limit: 50, total: 0, totalPages: 0 });
  const [matrixLoading, setMatrixLoading] = useState(false);
  const [selectedStudents, setSelectedStudents] = useState([]);
  const [scope, setScope] = useState({ departmentId: '', programId: '', academicYearId: '', semesterId: '', sectionId: '' });
  const [subjectForm, setSubjectForm] = useState({ name: '', code: '', credits: 3, type: 'CORE' });
  const [facultyAssignments, setFacultyAssignments] = useState({});
  const [allocationInfo, setAllocationInfo] = useState({ capacity: 0, enrolledCount: 0, remainingCapacity: 0 });
  const [distribution, setDistribution] = useState(null);
  const [stats, setStats] = useState(null);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null);

  const load = async () => {
    try {
      setLoading(true);
      const [structureResponse, facultyResponse] = await Promise.all([
        api.get('/academic-structure'),
        api.get('/users', { params: { role: 'FACULTY', status: 'ACTIVE', limit: 500 } })
      ]);
      setStructure(structureResponse.data.data);
      setFaculty(facultyResponse.data.data.users || []);
    } catch (error) {
      setToast({ type: 'error', message: error.response?.data?.message || 'Unable to load allocation data' });
    } finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const programs = useMemo(() => (structure?.programs || []).filter((item) => !scope.departmentId || item.departmentId === scope.departmentId || item.departmentId?._id === scope.departmentId), [structure, scope.departmentId]);
  const semesters = useMemo(() => (structure?.semesters || []).filter((item) => (!scope.programId || item.programId === scope.programId || item.programId?._id === scope.programId) && (!scope.academicYearId || item.academicYearId === scope.academicYearId || item.academicYearId?._id === scope.academicYearId)), [structure, scope.programId, scope.academicYearId]);
  const sections = useMemo(() => (structure?.sections || []).filter((item) => (!scope.programId || item.programId === scope.programId || item.programId?._id === scope.programId) && (!scope.semesterId || item.semesterId === scope.semesterId || item.semesterId?._id === scope.semesterId)), [structure, scope.programId, scope.semesterId]);

  const setScopeValue = (field, value) => {
    const reset = { departmentId: ['programId', 'academicYearId', 'semesterId', 'sectionId'], programId: ['academicYearId', 'semesterId', 'sectionId'], academicYearId: ['semesterId', 'sectionId'], semesterId: ['sectionId'], sectionId: [] };
    setScope((current) => ({ ...current, [field]: value, ...Object.fromEntries(reset[field].map((key) => [key, ''])) }));
  };

  const selectedParams = { ...scope, limit: 500 };
  const refreshScope = async () => {
    try {
      const requests = [api.get('/allocation/subjects', { params: selectedParams })];
      if (scope.sectionId) requests.push(
        api.get('/allocation/students/eligible', { params: { ...selectedParams, search } })
      );
      const [subjectResponse, studentResponse] = await Promise.all(requests);
      setSubjects(subjectResponse.data.data || []);
      if (studentResponse) {
        setStudents(studentResponse.data.data || []);
        setAllocationInfo({
          capacity: studentResponse.data.capacity,
          enrolledCount: studentResponse.data.enrolledCount,
          remainingCapacity: studentResponse.data.remainingCapacity
        });
      } else {
        setStudents([]);
        setAllocationInfo({ capacity: 0, enrolledCount: 0, remainingCapacity: 0 });
      }
      if (scope.sectionId) {
        const assignmentResponse = await api.get('/allocation/assignments', { params: selectedParams });
        setFacultyAssignments(Object.fromEntries((assignmentResponse.data.data || []).map((assignment) => [assignment.subjectId._id, assignment.facultyId._id])));
      }
      setSelectedStudents([]);
    } catch (error) { setToast({ type: 'error', message: error.response?.data?.message || 'Unable to load allocation scope' }); }
  };
  useEffect(() => { refreshScope(); }, [scope.semesterId, scope.sectionId, search]);

  const createSubject = async (event) => {
    event.preventDefault();
    try {
      const endpoint = subjectForm._id ? `/allocation/subjects/${subjectForm._id}` : '/allocation/subjects';
      const method = subjectForm._id ? 'patch' : 'post';
      await api[method](endpoint, { ...subjectForm, ...scope });
      setSubjectForm({ name: '', code: '', credits: 3, type: 'CORE' });
      await refreshScope();
      setToast({ type: 'success', message: subjectForm._id ? 'Subject updated' : 'Subject created' });
    } catch (error) { setToast({ type: 'error', message: error.response?.data?.message || 'Unable to create subject' }); }
  };

  const removeSubject = async (subject) => {
    if (!window.confirm(`Delete ${subject.code} — ${subject.name}?`)) return;
    try {
      await api.delete(`/allocation/subjects/${subject._id}`);
      await refreshScope();
      setToast({ type: 'success', message: 'Subject deleted' });
    } catch (error) { setToast({ type: 'error', message: error.response?.data?.message || 'Unable to delete subject' }); }
  };

  const allocateStudents = async () => {
    try {
      await api.post('/allocation/students/bulk', { ...scope, studentIds: selectedStudents });
      await refreshScope();
      setToast({ type: 'success', message: 'Students allocated successfully' });
    } catch (error) { setToast({ type: 'error', message: error.response?.data?.message || 'Unable to allocate students' }); }
  };

  const previewDistribution = async () => {
    try {
      const response = await api.get('/allocation/students/distribution/preview', { params: scope });
      setDistribution(response.data.data);
    } catch (error) { setToast({ type: 'error', message: error.response?.data?.message || 'Unable to preview distribution' }); }
  };

  const confirmDistribution = async () => {
    try {
      await api.post('/allocation/students/distribution/confirm', { ...scope, allocations: distribution.distribution });
      setDistribution(null);
      await refreshScope();
      setToast({ type: 'success', message: 'Students distributed successfully' });
    } catch (error) { setToast({ type: 'error', message: error.response?.data?.message || 'Unable to confirm distribution' }); }
  };

  const moveDistributedStudent = (studentId, fromSectionId, toSectionId) => {
    if (fromSectionId === toSectionId) return;
    const target = distribution.sections.find((section) => section._id === toSectionId);
    if (distribution.distribution[toSectionId].length >= target.capacity) {
      setToast({ type: 'error', message: `${target.code} has reached capacity` });
      return;
    }
    setDistribution((current) => ({
      ...current,
      distribution: {
        ...current.distribution,
        [fromSectionId]: current.distribution[fromSectionId].filter((id) => id !== studentId),
        [toSectionId]: [...current.distribution[toSectionId], studentId]
      },
      sections: current.sections.map((section) => section._id === fromSectionId
        ? { ...section, count: section.count - 1 }
        : section._id === toSectionId ? { ...section, count: section.count + 1 } : section)
    }));
  };

  const loadStats = async () => {
    try {
      const response = await api.get('/allocation/stats', { params: scope });
      setStats(response.data.data);
    } catch (error) { setToast({ type: 'error', message: error.response?.data?.message || 'Unable to load allocation statistics' }); }
  };

  const assignFaculty = async () => {
    try {
      await api.post('/allocation/faculty-subjects', { ...scope, assignments: subjects.filter((subject) => facultyAssignments[subject._id]).map((subject) => ({ subjectId: subject._id, facultyId: facultyAssignments[subject._id] })) });
      setToast({ type: 'success', message: 'Faculty assignments saved' });
    } catch (error) { setToast({ type: 'error', message: error.response?.data?.message || 'Unable to save faculty assignments' }); }
  };

  const loadMatrix = async () => {
    try {
      setMatrixLoading(true);
      const response = await api.get('/allocation/matrix', { params: { ...scope, page: matrixPagination.page, limit: matrixPagination.limit } });
      setMatrix(response.data.data || []);
      setMatrixPagination((current) => ({ ...current, ...(response.data.pagination || {}) }));
    } catch (error) { setToast({ type: 'error', message: error.response?.data?.message || 'Unable to load allocation matrix' }); }
    finally { setMatrixLoading(false); }
  };

  useEffect(() => { loadMatrix(); }, [scope.departmentId, scope.programId, scope.academicYearId, scope.semesterId, scope.sectionId, matrixPagination.page, matrixPagination.limit]);

  const changeMatrixPageSize = (event) => {
    setMatrixPagination((current) => ({ ...current, page: 1, limit: Number(event.target.value) }));
  };

  const exportAllocations = async (format) => {
    try {
      const response = await api.get('/allocation/export', { params: { ...scope, format }, responseType: 'blob' });
      const url = URL.createObjectURL(response.data);
      const link = document.createElement('a');
      link.href = url;
      link.download = `academic-allocations.${format === 'xlsx' ? 'xlsx' : 'csv'}`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      setToast({ type: 'error', message: error.response?.data?.message || 'Unable to export allocation data' });
    }
  };

  if (loading) return <LoadingSpinner label="Loading allocation workspace..." />;
  const departments = structure?.departments || [];
  const years = structure?.academicYears || [];

  return <div className="space-y-6">
    {toast && <Toast type={toast.type} message={toast.message} onClose={() => setToast(null)} />}
    <div><h1 className="text-2xl font-black text-slate-100">Academic Allocation</h1><p className="text-xs text-slate-400 mt-1">Manage subjects, section enrollment, and faculty assignments within your institution.</p></div>
    <Card title="Academic scope" subtitle="Select a scope before managing its allocations">
      <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-3">
        <SelectField label="Department" value={scope.departmentId} onChange={(value) => setScopeValue('departmentId', value)} options={departments} />
        <SelectField label="Program" value={scope.programId} onChange={(value) => setScopeValue('programId', value)} options={programs} disabled={!scope.departmentId} />
        <SelectField label="Academic year" value={scope.academicYearId} onChange={(value) => setScopeValue('academicYearId', value)} options={years} disabled={!scope.programId} />
        <SelectField label="Semester" value={scope.semesterId} onChange={(value) => setScopeValue('semesterId', value)} options={semesters} disabled={!scope.academicYearId} />
        <SelectField label="Section" value={scope.sectionId} onChange={(value) => setScopeValue('sectionId', value)} options={sections} disabled={!scope.semesterId} />
      </div>
      <div className="flex flex-wrap gap-2 mt-4">
        <Button variant="outline" disabled={!scope.semesterId} onClick={previewDistribution}>Preview balanced distribution</Button>
        <Button variant="outline" disabled={!scope.semesterId} onClick={loadStats}>Refresh allocation statistics</Button>
      </div>
    </Card>
    {distribution && <Card title="Distribution preview" subtitle={`${distribution.totalDistributed} of ${distribution.totalEligible} eligible students staged for allocation`}>
      <div className="grid gap-3">{distribution.sections.map((section) => <div key={section._id} className="rounded-lg border border-slate-800 p-3"><div className="flex justify-between text-sm"><span>{section.code}</span><span>{section.count} / {section.capacity}</span></div><div className="mt-2 grid gap-1">{distribution.distribution[section._id].map((studentId) => { const student = distribution.students.find((item) => item._id === studentId); return <div key={studentId} className="flex items-center justify-between gap-2 text-xs text-slate-400"><span>{student?.fullName || studentId}</span><select value={section._id} onChange={(event) => moveDistributedStudent(studentId, section._id, event.target.value)} className="rounded bg-slate-900 border border-slate-800 px-2 py-1 text-slate-200">{distribution.sections.map((target) => <option key={target._id} value={target._id}>{target.code}</option>)}</select></div>; })}</div></div>)}</div>
      <Button className="mt-4" variant="primary" onClick={confirmDistribution}>Confirm distribution</Button>
    </Card>}
    {stats && <Card title="Allocation statistics" subtitle="Current filtered academic scope">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
        <div className="rounded-lg border border-slate-800 p-3">Students <strong className="block text-lg">{stats.totalStudents}</strong></div>
        <div className="rounded-lg border border-slate-800 p-3">Allocated <strong className="block text-lg">{stats.allocatedStudents}</strong></div>
        <div className="rounded-lg border border-slate-800 p-3">Unallocated <strong className="block text-lg">{stats.unallocatedStudents}</strong></div>
        <div className="rounded-lg border border-slate-800 p-3">Subjects without faculty <strong className="block text-lg">{stats.subjectsWithoutFaculty}</strong></div>
      </div>
      <div className="mt-4 grid gap-2">{stats.sectionOccupancy.map((section) => <div key={section._id} className="flex justify-between text-sm text-slate-300"><span>{section.code}</span><span>{section.enrolled} / {section.capacity}</span></div>)}</div>
    </Card>}
    {scope.semesterId && <Card title="Subject management">
      <form onSubmit={createSubject} className="grid grid-cols-1 md:grid-cols-5 gap-3 items-end">
        <Input label="Name" value={subjectForm.name} required onChange={(event) => setSubjectForm({ ...subjectForm, name: event.target.value })} />
        <Input label="Code" value={subjectForm.code} required onChange={(event) => setSubjectForm({ ...subjectForm, code: event.target.value })} />
        <Input label="Credits" type="number" min="0" value={subjectForm.credits} required onChange={(event) => setSubjectForm({ ...subjectForm, credits: event.target.value })} />
        <SelectField label="Type" value={subjectForm.type} onChange={(value) => setSubjectForm({ ...subjectForm, type: value })} options={['CORE', 'ELECTIVE', 'PRACTICAL', 'LABORATORY', 'PROJECT', 'ASSOCIATE'].map((value) => ({ _id: value, name: value }))} />
        <Button type="submit" variant="primary">{subjectForm._id ? 'Save subject' : 'Add subject'}</Button>
        {subjectForm._id && <Button type="button" variant="outline" onClick={() => setSubjectForm({ name: '', code: '', credits: 3, type: 'CORE' })}>Cancel</Button>}
      </form>
      <div className="mt-4 grid gap-2">{subjects.map((subject) => <div key={subject._id} className="flex flex-wrap gap-3 items-center justify-between rounded-lg border border-slate-800 p-3 text-sm"><span>{subject.code} — {subject.name}</span><span className="text-slate-400">{subject.credits} credits · {subject.type}</span><span className="flex gap-2"><Button variant="outline" size="sm" onClick={() => setSubjectForm({ _id: subject._id, name: subject.name, code: subject.code, credits: subject.credits, type: subject.type })}>Edit</Button><Button variant="outline" size="sm" onClick={() => removeSubject(subject)}>Delete</Button></span></div>)}</div>
    </Card>}
    {scope.sectionId && <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
      <Card title="Bulk student allocation" subtitle={`Only eligible students from this institution and department are shown · ${allocationInfo.remainingCapacity} seats remaining`}>
        <Input label="Search students" value={search} onChange={(event) => setSearch(event.target.value)} />
        <label className="flex items-center gap-2 mt-3 text-xs text-slate-400"><input type="checkbox" checked={students.length > 0 && selectedStudents.length === students.length} onChange={(event) => setSelectedStudents(event.target.checked ? students.slice(0, allocationInfo.remainingCapacity).map((student) => student._id) : [])} />Select all eligible students</label>
        <div className="max-h-64 overflow-y-auto mt-3 space-y-2">{students.map((student) => <label key={student._id} className="flex items-center gap-2 text-sm text-slate-200"><input type="checkbox" checked={selectedStudents.includes(student._id)} disabled={!selectedStudents.includes(student._id) && selectedStudents.length >= allocationInfo.remainingCapacity} onChange={(event) => setSelectedStudents((current) => event.target.checked ? [...current, student._id] : current.filter((id) => id !== student._id))} />{student.fullName} <span className="text-slate-500">{student.email}</span></label>)}</div>
        <Button className="mt-4" variant="primary" disabled={!selectedStudents.length} onClick={allocateStudents}>Allocate {selectedStudents.length} students</Button>
      </Card>
      <Card title="Faculty subject allocation" subtitle="Assign one active faculty member to each subject">
        <div className="space-y-3">{subjects.map((subject) => <div key={subject._id} className="grid grid-cols-2 gap-3 items-center text-sm"><span>{subject.code} — {subject.name}</span><select value={facultyAssignments[subject._id] || ''} onChange={(event) => setFacultyAssignments({ ...facultyAssignments, [subject._id]: event.target.value })} className="rounded-lg bg-slate-900 border border-slate-800 px-2 py-2 text-slate-100"><option value="">Unassigned</option>{faculty.filter((person) => !person.departmentId || person.departmentId._id === scope.departmentId || person.departmentId === scope.departmentId).map((person) => <option key={person._id} value={person._id}>{person.fullName}</option>)}</select></div>)}</div>
        <Button className="mt-4" variant="primary" disabled={!subjects.length} onClick={assignFaculty}>Save assignments</Button>
      </Card>
    </div>}
    <Card title="Allocation matrix" subtitle="Student, section, subject, and faculty relationships">
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" onClick={loadMatrix} disabled={matrixLoading}>Refresh matrix</Button>
        <Button variant="outline" onClick={() => exportAllocations('csv')}>Export CSV</Button>
        <Button variant="outline" onClick={() => exportAllocations('xlsx')}>Export Excel</Button>
        <label className="text-sm text-slate-400">Page size
          <select value={matrixPagination.limit} onChange={changeMatrixPageSize} className="ml-2 rounded-lg bg-slate-900 border border-slate-800 px-2 py-2 text-slate-100">
            {[25, 50, 100].map((size) => <option key={size} value={size}>{size}</option>)}
          </select>
        </label>
      </div>
      {matrixLoading ? <LoadingSpinner label="Loading allocation matrix..." /> : <div className="overflow-x-auto mt-4"><table className="w-full text-left text-sm"><thead><tr className="border-b border-slate-800 text-xs uppercase text-slate-500"><th className="p-2">Student</th><th className="p-2">Section</th><th className="p-2">Subject</th><th className="p-2">Faculty</th></tr></thead><tbody>{matrix.map((row, index) => <tr key={`${row.enrollment._id}-${row.assignment._id}-${index}`} className="border-b border-slate-900"><td className="p-2">{row.enrollment.studentId?.fullName}</td><td className="p-2">{row.enrollment.sectionId?.code}</td><td className="p-2">{row.assignment.subjectId?.name}</td><td className="p-2">{row.assignment.facultyId?.fullName}</td></tr>)}</tbody></table></div>}
      <div className="flex flex-wrap items-center justify-between gap-3 mt-4 text-sm text-slate-400">
        <span>Page {matrixPagination.page} of {matrixPagination.totalPages || 0} · {matrixPagination.total} total records</span>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" disabled={matrixLoading || matrixPagination.page <= 1} onClick={() => setMatrixPagination((current) => ({ ...current, page: current.page - 1 }))}>Previous</Button>
          <Button variant="outline" size="sm" disabled={matrixLoading || !matrixPagination.totalPages || matrixPagination.page >= matrixPagination.totalPages} onClick={() => setMatrixPagination((current) => ({ ...current, page: current.page + 1 }))}>Next</Button>
        </div>
      </div>
    </Card>
  </div>;
};
