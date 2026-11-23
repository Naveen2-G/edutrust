import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { Card } from '../../components/common/Card';
import { StatusBadge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { Modal } from '../../components/common/Modal';
import { Toast } from '../../components/common/Toast';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { EmptyState } from '../../components/common/EmptyState';
import { Layers, Plus, Search, Edit2 } from 'lucide-react';

export const DepartmentsList = () => {
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [newDept, setNewDept] = useState({ name: '', code: '', description: '' });
  const [actionLoading, setActionLoading] = useState(false);
  const [toast, setToast] = useState(null);

  const fetchDepartments = async () => {
    try {
      setLoading(true);
      const res = await api.get(`/departments${search ? `?search=${search}` : ''}`);
      if (res.data.success) {
        setDepartments(res.data.data);
      }
    } catch (err) {
      setToast({ type: 'error', message: 'Failed to fetch departments' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDepartments();
  }, [search]);

  const handleCreateDepartment = async (e) => {
    e.preventDefault();
    try {
      setActionLoading(true);
      const res = await api.post('/departments', newDept);
      if (res.data.success) {
        setToast({ type: 'success', message: `Department '${newDept.code}' created successfully!` });
        setModalOpen(false);
        setNewDept({ name: '', code: '', description: '' });
        fetchDepartments();
      }
    } catch (err) {
      setToast({ type: 'error', message: err.response?.data?.message || 'Failed to create department' });
    } finally {
      setActionLoading(false);
    }
  };

  const handleStatusToggle = async (id, currentStatus) => {
    const newStatus = currentStatus === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    try {
      const res = await api.patch(`/departments/${id}/status`, { status: newStatus });
      if (res.data.success) {
        setToast({ type: 'success', message: `Department status updated to ${newStatus}` });
        fetchDepartments();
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
          <h1 className="text-2xl font-black text-slate-100 tracking-tight">Academic Departments</h1>
          <p className="text-xs text-slate-400 mt-1">Configure department structures for your institution</p>
        </div>
        <Button variant="primary" onClick={() => setModalOpen(true)}>
          <Plus className="w-4 h-4" />
          <span>Add Department</span>
        </Button>
      </div>

      <Card className="p-4">
        <Input
          placeholder="Search by department name or code..."
          icon={Search}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </Card>

      {loading ? (
        <LoadingSpinner label="Fetching departments list..." />
      ) : departments.length === 0 ? (
        <EmptyState title="No departments found" description="Create a department to start organizing faculty and student records." />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {departments.map((dept) => (
            <div key={dept._id} className="rounded-xl bg-slate-900 border border-slate-800 p-5 space-y-3 hover:border-slate-700 transition">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-extrabold bg-brand-500/10 text-brand-300 px-2.5 py-1 rounded border border-brand-500/20">
                  {dept.code}
                </span>
                <StatusBadge status={dept.status} />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-100">{dept.name}</h3>
                <p className="text-xs text-slate-400 mt-1 line-clamp-2">{dept.description || 'No description provided.'}</p>
              </div>
              <div className="pt-3 border-t border-slate-800/80 flex items-center justify-end">
                <button
                  onClick={() => handleStatusToggle(dept._id, dept.status)}
                  className={`text-xs font-semibold px-2.5 py-1 rounded transition ${
                    dept.status === 'ACTIVE' ? 'bg-amber-500/10 text-amber-400 hover:bg-amber-500/20' : 'bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20'
                  }`}
                >
                  {dept.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create Department Modal */}
      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="Create New Department">
        <form onSubmit={handleCreateDepartment} className="space-y-4">
          <Input
            label="Department Code (e.g., CSE, ECE)"
            placeholder="e.g. CSE"
            value={newDept.code}
            onChange={(e) => setNewDept({ ...newDept, code: e.target.value })}
            required
          />
          <Input
            label="Department Full Name"
            placeholder="e.g. Computer Science & Engineering"
            value={newDept.name}
            onChange={(e) => setNewDept({ ...newDept, name: e.target.value })}
            required
          />
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider">Description</label>
            <textarea
              rows={3}
              className="block w-full rounded-lg bg-slate-950 border border-slate-800 p-3 text-sm text-slate-100 placeholder-slate-500 focus:border-brand-500 focus:outline-none"
              placeholder="Brief description of academic offerings..."
              value={newDept.description}
              onChange={(e) => setNewDept({ ...newDept, description: e.target.value })}
            />
          </div>
          <div className="flex justify-end gap-3 pt-4 border-t border-slate-800">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary" loading={actionLoading}>Create Department</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
