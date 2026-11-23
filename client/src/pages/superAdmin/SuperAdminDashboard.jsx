import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { MetricCard, Card } from '../../components/common/Card';
import { StatusBadge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { Modal } from '../../components/common/Modal';
import { Toast } from '../../components/common/Toast';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { Building2, Users, ShieldCheck, UserPlus, Plus, Search, Eye, Edit3, Power, AlertTriangle } from 'lucide-react';

export const SuperAdminDashboard = () => {
  const [stats, setStats] = useState(null);
  const [institutions, setInstitutions] = useState([]);
  const [loading, setLoading] = useState(true);

  // Modal states
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [adminModalOpen, setAdminModalOpen] = useState(false);
  const [selectedInst, setSelectedInst] = useState(null);

  // Form states
  const [newInst, setNewInst] = useState({
    name: '',
    code: '',
    email: '',
    phone: '',
    address: '',
    city: '',
    state: '',
    country: ''
  });
  const [newAdmin, setNewAdmin] = useState({
    fullName: '',
    email: '',
    password: '',
    phone: ''
  });

  const [actionLoading, setActionLoading] = useState(false);
  const [toast, setToast] = useState(null);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      const [statsRes, instRes] = await Promise.all([
        api.get('/super-admin/stats'),
        api.get('/super-admin/institutions?limit=10')
      ]);
      if (statsRes.data.success) setStats(statsRes.data.data);
      if (instRes.data.success) setInstitutions(instRes.data.data.institutions);
    } catch (err) {
      setToast({ type: 'error', message: err.response?.data?.message || 'Failed to load platform data' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const handleCreateInstitution = async (e) => {
    e.preventDefault();
    try {
      setActionLoading(true);
      const res = await api.post('/super-admin/institutions', newInst);
      if (res.data.success) {
        setToast({ type: 'success', message: 'Institution created successfully!' });
        setCreateModalOpen(false);
        setNewInst({ name: '', code: '', email: '', phone: '', address: '', city: '', state: '', country: '' });
        fetchDashboardData();
      }
    } catch (err) {
      setToast({ type: 'error', message: err.response?.data?.message || 'Failed to create institution' });
    } finally {
      setActionLoading(false);
    }
  };

  const handleCreateAdmin = async (e) => {
    e.preventDefault();
    if (!selectedInst) return;
    try {
      setActionLoading(true);
      const res = await api.post(`/super-admin/institutions/${selectedInst._id}/admin`, newAdmin);
      if (res.data.success) {
        setToast({ type: 'success', message: `Admin created for ${selectedInst.name}!` });
        setAdminModalOpen(false);
        setNewAdmin({ fullName: '', email: '', password: '', phone: '' });
        fetchDashboardData();
      }
    } catch (err) {
      setToast({ type: 'error', message: err.response?.data?.message || 'Failed to create Institution Admin' });
    } finally {
      setActionLoading(false);
    }
  };

  const handleStatusChange = async (instId, status) => {
    try {
      const res = await api.patch(`/super-admin/institutions/${instId}/status`, { status });
      if (res.data.success) {
        setToast({ type: 'success', message: `Institution status updated to ${status}` });
        fetchDashboardData();
      }
    } catch (err) {
      setToast({ type: 'error', message: err.response?.data?.message || 'Status update failed' });
    }
  };

  if (loading) return <LoadingSpinner label="Fetching Super Admin platform metrics..." />;

  return (
    <div className="space-y-6">
      {toast && <Toast type={toast.type} message={toast.message} onClose={() => setToast(null)} />}

      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-5">
        <div>
          <h1 className="text-2xl font-black text-slate-100 tracking-tight">Super Admin Dashboard</h1>
          <p className="text-xs text-slate-400 mt-1">
            Global management and multi-tenant isolation control tower for EduTrust
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="primary" onClick={() => setCreateModalOpen(true)}>
            <Plus className="w-4 h-4" />
            <span>Create Institution</span>
          </Button>
        </div>
      </div>

      {/* Platform Metric Grid */}
      {stats && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <MetricCard title="Total Institutions" value={stats.institutions.total} icon={Building2} color="purple" trend={`${stats.institutions.active} Active`} />
          <MetricCard title="Total Platform Users" value={stats.users.total} icon={Users} color="blue" trend={`${stats.users.active} Active Users`} />
          <MetricCard title="Faculty Members" value={stats.users.faculty} icon={ShieldCheck} color="emerald" trend="Across HEIs" />
          <MetricCard title="Enrolled Students" value={stats.users.students} icon={Users} color="amber" trend="Across HEIs" />
        </div>
      )}

      {/* Institutions Table Card */}
      <Card
        title="Managed Higher Educational Institutions"
        subtitle="Logical multi-tenant isolation enforced per institution"
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-300">
            <thead className="bg-slate-950/60 text-slate-400 font-semibold uppercase tracking-wider border-b border-slate-800">
              <tr>
                <th className="py-3 px-4">Institution Name</th>
                <th className="py-3 px-4">Code</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Assigned Admin</th>
                <th className="py-3 px-4 text-center">Users</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-medium">
              {institutions.map((inst) => (
                <tr key={inst._id} className="hover:bg-slate-800/40 transition">
                  <td className="py-3 px-4">
                    <div className="font-bold text-slate-100">{inst.name}</div>
                    <div className="text-[11px] text-slate-400">{inst.email}</div>
                  </td>
                  <td className="py-3 px-4">
                    <span className="font-mono bg-slate-800 px-2 py-0.5 rounded text-brand-300 font-bold border border-slate-700">
                      {inst.code}
                    </span>
                  </td>
                  <td className="py-3 px-4">
                    <StatusBadge status={inst.status} />
                  </td>
                  <td className="py-3 px-4">
                    {inst.admin ? (
                      <div>
                        <div className="font-semibold text-slate-200">{inst.admin.fullName}</div>
                        <div className="text-[10px] text-slate-400">{inst.admin.email}</div>
                      </div>
                    ) : (
                      <button
                        onClick={() => {
                          setSelectedInst(inst);
                          setAdminModalOpen(true);
                        }}
                        className="inline-flex items-center gap-1 text-xs text-brand-400 hover:text-brand-300 underline"
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                        <span>Assign Admin</span>
                      </button>
                    )}
                  </td>
                  <td className="py-3 px-4 text-center font-bold text-slate-200">{inst.userCount || 0}</td>
                  <td className="py-3 px-4 text-right space-x-1">
                    <button
                      onClick={() => handleStatusChange(inst._id, inst.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE')}
                      className={`px-2 py-1 rounded text-[11px] font-semibold transition ${
                        inst.status === 'ACTIVE' ? 'bg-amber-500/10 text-amber-400 hover:bg-amber-500/20' : 'bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20'
                      }`}
                      title="Toggle Status"
                    >
                      {inst.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                    </button>
                    <button
                      onClick={() => handleStatusChange(inst._id, 'SUSPENDED')}
                      className="px-2 py-1 rounded text-[11px] font-semibold bg-rose-500/10 text-rose-400 hover:bg-rose-500/20 transition"
                      title="Suspend Institution"
                    >
                      Suspend
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Create Institution Modal */}
      <Modal isOpen={createModalOpen} onClose={() => setCreateModalOpen(false)} title="Register New Institution">
        <form onSubmit={handleCreateInstitution} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Input label="Institution Name" placeholder="e.g. Harvard University" value={newInst.name} onChange={(e) => setNewInst({ ...newInst, name: e.target.value })} required />
            <Input label="Code (Unique Uppercase)" placeholder="e.g. HARV001" value={newInst.code} onChange={(e) => setNewInst({ ...newInst, code: e.target.value })} required />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input label="Official Email" type="email" placeholder="contact@univ.edu" value={newInst.email} onChange={(e) => setNewInst({ ...newInst, email: e.target.value })} required />
            <Input label="Phone Number" placeholder="+1-555-0199" value={newInst.phone} onChange={(e) => setNewInst({ ...newInst, phone: e.target.value })} />
          </div>
          <Input label="Address" placeholder="100 Campus Drive" value={newInst.address} onChange={(e) => setNewInst({ ...newInst, address: e.target.value })} />
          <div className="grid grid-cols-3 gap-3">
            <Input label="City" placeholder="Cambridge" value={newInst.city} onChange={(e) => setNewInst({ ...newInst, city: e.target.value })} />
            <Input label="State" placeholder="MA" value={newInst.state} onChange={(e) => setNewInst({ ...newInst, state: e.target.value })} />
            <Input label="Country" placeholder="USA" value={newInst.country} onChange={(e) => setNewInst({ ...newInst, country: e.target.value })} />
          </div>
          <div className="flex justify-end gap-3 pt-4 border-t border-slate-800">
            <Button variant="secondary" onClick={() => setCreateModalOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary" loading={actionLoading}>Create Institution</Button>
          </div>
        </form>
      </Modal>

      {/* Create Institution Admin Modal */}
      <Modal isOpen={adminModalOpen} onClose={() => setAdminModalOpen(false)} title={`Create Institution Admin - ${selectedInst?.name}`}>
        <form onSubmit={handleCreateAdmin} className="space-y-4">
          <Input label="Admin Full Name" placeholder="Dr. Jane Doe" value={newAdmin.fullName} onChange={(e) => setNewAdmin({ ...newAdmin, fullName: e.target.value })} required />
          <Input label="Admin Email" type="email" placeholder="admin@inst.edu" value={newAdmin.email} onChange={(e) => setNewAdmin({ ...newAdmin, email: e.target.value })} required />
          <Input label="Initial Password" type="password" placeholder="Password123!" value={newAdmin.password} onChange={(e) => setNewAdmin({ ...newAdmin, password: e.target.value })} required />
          <Input label="Phone" placeholder="+1-555-8822" value={newAdmin.phone} onChange={(e) => setNewAdmin({ ...newAdmin, phone: e.target.value })} />
          <div className="flex justify-end gap-3 pt-4 border-t border-slate-800">
            <Button variant="secondary" onClick={() => setAdminModalOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary" loading={actionLoading}>Assign Institution Admin</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
