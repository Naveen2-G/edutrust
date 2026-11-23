import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { Card } from '../../components/common/Card';
import { StatusBadge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { Pagination } from '../../components/common/Pagination';
import { Toast } from '../../components/common/Toast';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { EmptyState } from '../../components/common/EmptyState';
import { Building2, Search, Plus, UserPlus, MapPin, Mail, Phone } from 'lucide-react';

export const InstitutionsList = () => {
  const [institutions, setInstitutions] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [toast, setToast] = useState(null);

  const fetchInstitutions = async (page = 1) => {
    try {
      setLoading(true);
      const queryParams = new URLSearchParams({ page, limit: 10 });
      if (search) queryParams.append('search', search);
      if (statusFilter) queryParams.append('status', statusFilter);

      const res = await api.get(`/super-admin/institutions?${queryParams.toString()}`);
      if (res.data.success) {
        setInstitutions(res.data.data.institutions);
        setPagination(res.data.data.pagination);
      }
    } catch (err) {
      setToast({ type: 'error', message: 'Failed to fetch institutions' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInstitutions(1);
  }, [search, statusFilter]);

  const handleStatusToggle = async (id, currentStatus) => {
    const newStatus = currentStatus === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    try {
      const res = await api.patch(`/super-admin/institutions/${id}/status`, { status: newStatus });
      if (res.data.success) {
        setToast({ type: 'success', message: `Institution status updated to ${newStatus}` });
        fetchInstitutions(pagination.page);
      }
    } catch (err) {
      setToast({ type: 'error', message: 'Failed to update institution status' });
    }
  };

  return (
    <div className="space-y-6">
      {toast && <Toast type={toast.type} message={toast.message} onClose={() => setToast(null)} />}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-5">
        <div>
          <h1 className="text-2xl font-black text-slate-100 tracking-tight">Institutions Directory</h1>
          <p className="text-xs text-slate-400 mt-1">Manage all registered Higher Educational Institutions (HEIs)</p>
        </div>
      </div>

      {/* Search & Filter Bar */}
      <Card className="p-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="flex-1">
            <Input
              placeholder="Search by institution name, code, or email..."
              icon={Search}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="w-48">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-brand-500"
            >
              <option value="">All Statuses</option>
              <option value="ACTIVE">ACTIVE</option>
              <option value="INACTIVE">INACTIVE</option>
              <option value="SUSPENDED">SUSPENDED</option>
            </select>
          </div>
        </div>
      </Card>

      {/* Institutions Table */}
      {loading ? (
        <LoadingSpinner label="Loading institutions directory..." />
      ) : institutions.length === 0 ? (
        <EmptyState title="No institutions found" description="Try adjusting your search query or filter settings." />
      ) : (
        <Card className="p-0 overflow-hidden">
          <table className="w-full text-left text-xs text-slate-300">
            <thead className="bg-slate-950/80 text-slate-400 font-semibold uppercase tracking-wider border-b border-slate-800">
              <tr>
                <th className="py-3.5 px-4">Institution</th>
                <th className="py-3.5 px-4">Code</th>
                <th className="py-3.5 px-4">Location</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4">Assigned Admin</th>
                <th className="py-3.5 px-4 text-center">Users</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-medium">
              {institutions.map((inst) => (
                <tr key={inst._id} className="hover:bg-slate-800/40 transition">
                  <td className="py-3.5 px-4">
                    <div className="font-bold text-slate-100">{inst.name}</div>
                    <div className="flex items-center gap-1 text-[11px] text-slate-400 mt-0.5">
                      <Mail className="w-3 h-3" />
                      <span>{inst.email}</span>
                    </div>
                  </td>
                  <td className="py-3.5 px-4">
                    <span className="font-mono bg-slate-800 px-2.5 py-1 rounded text-brand-300 font-bold border border-slate-700">
                      {inst.code}
                    </span>
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="flex items-center gap-1 text-slate-300">
                      <MapPin className="w-3 h-3 text-slate-400" />
                      <span>{inst.city ? `${inst.city}, ${inst.country}` : 'Not specified'}</span>
                    </div>
                  </td>
                  <td className="py-3.5 px-4">
                    <StatusBadge status={inst.status} />
                  </td>
                  <td className="py-3.5 px-4">
                    {inst.admin ? (
                      <div>
                        <div className="font-semibold text-slate-200">{inst.admin.fullName}</div>
                        <div className="text-[10px] text-slate-400">{inst.admin.email}</div>
                      </div>
                    ) : (
                      <span className="text-[11px] text-amber-400/80 font-mono">Unassigned</span>
                    )}
                  </td>
                  <td className="py-3.5 px-4 text-center font-bold text-slate-200">{inst.userCount || 0}</td>
                  <td className="py-3.5 px-4 text-right space-x-1">
                    <button
                      onClick={() => handleStatusToggle(inst._id, inst.status)}
                      className="px-2.5 py-1 rounded text-[11px] font-semibold bg-slate-800 text-slate-200 hover:bg-slate-700 transition"
                    >
                      Toggle Status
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
            onPageChange={(p) => fetchInstitutions(p)}
          />
        </Card>
      )}
    </div>
  );
};
