import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { Card } from '../../components/common/Card';
import { Pagination } from '../../components/common/Pagination';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { EmptyState } from '../../components/common/EmptyState';
import { Activity, Shield, User, Clock, Terminal } from 'lucide-react';

export const AuditLogs = () => {
  const [logs, setLogs] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 15, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);

  const fetchLogs = async (page = 1) => {
    try {
      setLoading(true);
      const res = await api.get(`/audit-logs?page=${page}&limit=15`);
      if (res.data.success) {
        setLogs(res.data.data.logs);
        setPagination(res.data.data.pagination);
      }
    } catch (err) {
      console.error('Failed to fetch audit logs:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs(1);
  }, []);

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-800 pb-5">
        <h1 className="text-2xl font-black text-slate-100 tracking-tight">Institutional Audit Trail</h1>
        <p className="text-xs text-slate-400 mt-1">
          Provenance and security action log for institutional activity traceability
        </p>
      </div>

      {loading ? (
        <LoadingSpinner label="Fetching audit trail events..." />
      ) : logs.length === 0 ? (
        <EmptyState title="No audit logs recorded" description="Actions like logins, account creations, and status edits will appear here." />
      ) : (
        <Card className="p-0 overflow-hidden">
          <table className="w-full text-left text-xs text-slate-300">
            <thead className="bg-slate-950/80 text-slate-400 font-semibold uppercase tracking-wider border-b border-slate-800">
              <tr>
                <th className="py-3.5 px-4">Action Event</th>
                <th className="py-3.5 px-4">Actor</th>
                <th className="py-3.5 px-4">Entity / Type</th>
                <th className="py-3.5 px-4">IP Address</th>
                <th className="py-3.5 px-4 text-right">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-medium font-mono text-[11px]">
              {logs.map((log) => (
                <tr key={log._id} className="hover:bg-slate-800/40 transition">
                  <td className="py-3.5 px-4">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-slate-800 text-brand-300 font-bold border border-slate-700">
                      <Terminal className="w-3 h-3 text-brand-400" />
                      {log.action}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 font-sans">
                    {log.actorUserId ? (
                      <div>
                        <div className="font-bold text-slate-200">{log.actorUserId.fullName}</div>
                        <div className="text-[10px] text-slate-400">{log.actorRole}</div>
                      </div>
                    ) : (
                      <span className="text-slate-500 font-mono">{log.actorRole}</span>
                    )}
                  </td>
                  <td className="py-3.5 px-4 text-slate-300">
                    {log.entityType ? `${log.entityType} (${log.entityId || 'N/A'})` : 'N/A'}
                  </td>
                  <td className="py-3.5 px-4 text-slate-400">{log.ipAddress || '127.0.0.1'}</td>
                  <td className="py-3.5 px-4 text-right text-slate-400 font-sans text-xs">
                    {new Date(log.timestamp).toLocaleString()}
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
            onPageChange={(p) => fetchLogs(p)}
          />
        </Card>
      )}
    </div>
  );
};
