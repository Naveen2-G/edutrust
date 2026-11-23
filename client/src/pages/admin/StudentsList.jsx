import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { Card } from '../../components/common/Card';
import { StatusBadge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { Modal } from '../../components/common/Modal';
import { Pagination } from '../../components/common/Pagination';
import { Toast } from '../../components/common/Toast';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { EmptyState } from '../../components/common/EmptyState';
import { ExcelImportButton } from '../../components/common/ExcelImportButton';
import { DepartmentSelect } from '../../components/common/DepartmentSelect';
import { BookOpen, Search, Plus, Mail, Phone, Building2 } from 'lucide-react';

export const StudentsList = () => {
  const { user } = useAuth();
  const isSuperAdmin = user?.role === 'SUPER_ADMIN';

  const [students, setStudents] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [institutions, setInstitutions] = useState([]);
  const [selectedInstFilter, setSelectedInstFilter] = useState('');
  const [pagination, setPagination] = useState({ page: 1, limit: 10, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);

  const [newStudent, setNewStudent] = useState({
    fullName: '',
    email: '',
    password: '',
    institutionId: '',
    departmentId: '',
    phone: ''
  });
  const [modalDepartments, setModalDepartments] = useState([]);
  const [actionLoading, setActionLoading] = useState(false);
  const [toast, setToast] = useState(null);

  const fetchInstitutions = async () => {
    if (!isSuperAdmin) return;
    try {
      const response = await api.get('/super-admin/institutions?limit=100');
      if (response.data.success) {
        setInstitutions(response.data.data.institutions || []);
      }
    } catch (err) {
      console.error('Failed to load institutions list', err);
    }
  };

  const fetchDepartments = async (instId = null) => {
    try {
      const endpoint = isSuperAdmin && instId ? `/departments?institutionId=${instId}` : '/departments';
      const response = await api.get(endpoint);
      if (response.data.success) {
        const fetchedDepts = Array.isArray(response.data.data) ? response.data.data : [];
        if (instId) {
          setModalDepartments(fetchedDepts);
        } else {
          setDepartments(fetchedDepts);
          setModalDepartments(fetchedDepts);
        }
      }
    } catch (err) {
      setToast({ type: 'error', message: 'Failed to fetch departments' });
    }
  };

  const fetchStudents = async (page = 1) => {
    try {
      setLoading(true);
      const queryParams = new URLSearchParams({ page, limit: 10, role: 'STUDENT' });
      if (search) queryParams.append('search', search);
      if (isSuperAdmin && selectedInstFilter) queryParams.append('institutionId', selectedInstFilter);

      const usersRes = await api.get(`/users?${queryParams.toString()}`);

      if (usersRes.data.success) {
        setStudents(usersRes.data.data.users);
        setPagination(usersRes.data.data.pagination);
      }
    } catch (err) {
      setToast({ type: 'error', message: 'Failed to fetch student records' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isSuperAdmin) fetchInstitutions();
    fetchDepartments();
  }, []);

  useEffect(() => {
    fetchStudents(1);
  }, [search, selectedInstFilter]);

  const handleOpenModal = () => {
    fetchDepartments(isSuperAdmin ? newStudent.institutionId : null);
    setModalOpen(true);
  };

  const handleInstitutionChangeInModal = async (instId) => {
    setNewStudent({ ...newStudent, institutionId: instId, departmentId: '' });
    if (instId) {
      fetchDepartments(instId);
    } else {
      setModalDepartments([]);
    }
  };

  const handleCreateStudent = async (e) => {
    e.preventDefault();
    if (isSuperAdmin && !newStudent.institutionId) {
      setToast({ type: 'error', message: 'Please select an institution for the new student account' });
      return;
    }

    try {
      setActionLoading(true);
      const payload = {
        fullName: newStudent.fullName,
        email: newStudent.email,
        password: newStudent.password,
        departmentId: newStudent.departmentId || null,
        phone: newStudent.phone || '',
        ...(isSuperAdmin && { institutionId: newStudent.institutionId })
      };

      const res = await api.post('/users/student', payload);
      if (res.data.success) {
        setToast({ type: 'success', message: `Student '${newStudent.fullName}' registered successfully!` });
        setModalOpen(false);
        setNewStudent({ fullName: '', email: '', password: '', institutionId: '', departmentId: '', phone: '' });
        fetchStudents(pagination.page);
      }
    } catch (err) {
      setToast({ type: 'error', message: err.response?.data?.message || 'Failed to create student' });
    } finally {
      setActionLoading(false);
    }
  };

  const handleStatusToggle = async (id, currentStatus) => {
    const newStatus = currentStatus === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    try {
      const res = await api.patch(`/users/${id}/status`, { status: newStatus });
      if (res.data.success) {
        setToast({ type: 'success', message: `Student status updated to ${newStatus}` });
        fetchStudents(pagination.page);
      }
    } catch (err) {
      setToast({ type: 'error', message: 'Failed to update status' });
    }
  };

  return (
    <div className="space-y-6">
      {toast && <Toast type={toast.type} message={toast.message} onClose={() => setToast(null)} />}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-5">
        <div>
          <h1 className="text-2xl font-black text-slate-100 tracking-tight">Student Directory</h1>
          <p className="text-xs text-slate-400 mt-1">Manage enrolled student accounts across institutions</p>
        </div>
        <div className="flex items-center gap-2">
          <ExcelImportButton
            role="STUDENT"
            departments={modalDepartments.length > 0 ? modalDepartments : departments}
            onSuccess={(message) => { setToast({ type: 'success', message }); fetchStudents(pagination.page); }}
            onError={(message) => setToast({ type: 'error', message })}
          />
          <Button variant="primary" onClick={handleOpenModal}>
            <Plus className="w-4 h-4" />
            <span>Register Student</span>
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="sm:col-span-2">
          <Input
            placeholder="Search students by name, email, or phone..."
            icon={Search}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        {isSuperAdmin && (
          <div>
            <select
              value={selectedInstFilter}
              onChange={(e) => setSelectedInstFilter(e.target.value)}
              className="w-full h-full rounded-lg bg-slate-900 border border-slate-800 px-3 py-2 text-sm text-slate-100 focus:border-brand-500 focus:outline-none"
            >
              <option value="">All Institutions</option>
              {institutions.map((inst) => (
                <option key={inst._id} value={inst._id}>
                  {inst.code} - {inst.name}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {loading ? (
        <LoadingSpinner label="Fetching student records..." />
      ) : students.length === 0 ? (
        <EmptyState title="No students found" description="Register a new student to start building your student database." />
      ) : (
        <Card className="p-0 overflow-hidden">
          <table className="w-full text-left text-xs text-slate-300">
            <thead className="bg-slate-950/80 text-slate-400 font-semibold uppercase tracking-wider border-b border-slate-800">
              <tr>
                <th className="py-3.5 px-4">Student Name</th>
                {isSuperAdmin && <th className="py-3.5 px-4">Institution</th>}
                <th className="py-3.5 px-4">Department</th>
                <th className="py-3.5 px-4">Phone</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-medium">
              {students.map((userItem) => (
                <tr key={userItem._id} className="hover:bg-slate-800/40 transition">
                  <td className="py-3.5 px-4">
                    <div className="font-bold text-slate-100">{userItem.fullName}</div>
                    <div className="text-[11px] text-slate-400">{userItem.email}</div>
                  </td>
                  {isSuperAdmin && (
                    <td className="py-3.5 px-4">
                      {userItem.institutionId ? (
                        <span className="font-mono text-indigo-300 bg-indigo-500/10 px-2 py-0.5 rounded border border-indigo-500/20">
                          {userItem.institutionId.code || userItem.institutionId.name}
                        </span>
                      ) : (
                        <span className="text-slate-500">N/A</span>
                      )}
                    </td>
                  )}
                  <td className="py-3.5 px-4">
                    {userItem.departmentId ? (
                      <span className="font-mono bg-slate-800 px-2 py-0.5 rounded text-indigo-300 border border-slate-700">
                        {userItem.departmentId.code} - {userItem.departmentId.name}
                      </span>
                    ) : (
                      <span className="text-slate-500 italic">Unassigned</span>
                    )}
                  </td>
                  <td className="py-3.5 px-4 text-slate-300">{userItem.phone || 'N/A'}</td>
                  <td className="py-3.5 px-4">
                    <StatusBadge status={userItem.status} />
                  </td>
                  <td className="py-3.5 px-4 text-right space-x-1">
                    <button
                      onClick={() => handleStatusToggle(userItem._id, userItem.status)}
                      className={`px-2.5 py-1 rounded text-[11px] font-semibold transition ${
                        userItem.status === 'ACTIVE' ? 'bg-amber-500/10 text-amber-400 hover:bg-amber-500/20' : 'bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20'
                      }`}
                    >
                      {userItem.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <Pagination
            currentPage={pagination.page}
            totalPages={pagination.totalPages}
            totalItems={pagination.total}
            itemsPerPage={pagination.limit}
            onPageChange={(p) => fetchStudents(p)}
          />
        </Card>
      )}

      {/* Create Student Modal */}
      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="Register New Student Account">
        <form onSubmit={handleCreateStudent} className="space-y-4">
          {isSuperAdmin && (
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider">
                Target Institution <span className="text-rose-400">*</span>
              </label>
              <select
                value={newStudent.institutionId}
                onChange={(e) => handleInstitutionChangeInModal(e.target.value)}
                required
                className="w-full rounded-lg bg-slate-950 border border-slate-800 p-2.5 text-sm text-slate-100 focus:border-brand-500 focus:outline-none"
              >
                <option value="">Select Institution</option>
                {institutions.map((inst) => (
                  <option key={inst._id} value={inst._id}>
                    {inst.code} - {inst.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <Input
            label="Full Name"
            placeholder="Alice Smith"
            value={newStudent.fullName}
            onChange={(e) => setNewStudent({ ...newStudent, fullName: e.target.value })}
            required
          />
          <Input
            label="Official Student Email"
            type="email"
            placeholder="alice@inst.edu"
            value={newStudent.email}
            onChange={(e) => setNewStudent({ ...newStudent, email: e.target.value })}
            required
          />
          <Input
            label="Initial Password"
            type="password"
            placeholder="Enter a temporary password"
            value={newStudent.password}
            onChange={(e) => setNewStudent({ ...newStudent, password: e.target.value })}
            required
          />

          <DepartmentSelect
            value={newStudent.departmentId}
            departments={modalDepartments}
            disabled={isSuperAdmin && !newStudent.institutionId}
            onChange={(e) => setNewStudent({ ...newStudent, departmentId: e.target.value })}
          />

          {modalDepartments.length === 0 && (!isSuperAdmin || newStudent.institutionId) && (
            <p className="text-xs text-amber-400 bg-amber-500/10 p-2.5 rounded-lg border border-amber-500/20">
              ⚠️ No departments exist for this institution yet. You can register students without a department or create departments in Academic Departments.
            </p>
          )}

          <Input
            label="Phone Number"
            placeholder="+1-555-0199"
            value={newStudent.phone}
            onChange={(e) => setNewStudent({ ...newStudent, phone: e.target.value })}
          />
          <div className="flex justify-end gap-3 pt-4 border-t border-slate-800">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary" loading={actionLoading}>Create Student Account</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
