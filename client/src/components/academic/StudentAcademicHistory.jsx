import React, { useEffect, useState } from 'react';
import {
  Award,
  BookOpen,
  Calendar,
  CheckCircle,
  Clock,
  GraduationCap,
  Layers,
  TrendingUp,
  XCircle
} from 'lucide-react';
import api from '../../services/api';
import { Card } from '../common/Card';
import { LoadingSpinner } from '../common/LoadingSpinner';
import { EmptyState } from '../common/EmptyState';
import { StatusBadge } from '../common/Badge';

export const StudentAcademicHistory = ({ studentId }) => {
  const [historyData, setHistoryData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!studentId) return;
    const fetchHistory = async () => {
      try {
        setLoading(true);
        setError('');
        const res = await api.get(`/users/${studentId}/academic-history`);
        setHistoryData(res.data.data);
      } catch (err) {
        setError(err.response?.data?.message || 'Unable to load academic history');
      } finally {
        setLoading(false);
      }
    };
    fetchHistory();
  }, [studentId]);

  if (loading) return <LoadingSpinner label="Loading academic transcript & history..." />;
  if (error) return <EmptyState title="Transcript unavailable" description={error} />;
  if (!historyData || historyData.history.length === 0) {
    return (
      <EmptyState
        title="No academic records yet"
        description="This student has no semester enrollments or historical terms recorded."
      />
    );
  }

  const { student, history, totalTerms } = historyData;

  return (
    <div className="space-y-6">
      {/* Student Profile Header Strip */}
      <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-100 flex items-center gap-2">
            <GraduationCap className="w-5 h-5 text-brand-400" />
            {student?.fullName || 'Student'} - Multi-Semester Academic History
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Email: <span className="text-slate-300 font-mono">{student?.email}</span>
            {student?.registrationNumber && (
              <span className="ml-3">
                Reg No: <span className="text-brand-300 font-mono font-medium">{student.registrationNumber}</span>
              </span>
            )}
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <span className="px-3 py-1.5 rounded-lg bg-blue-950/70 border border-blue-800/40 text-blue-300 font-semibold">
            {totalTerms} Enrolled {totalTerms === 1 ? 'Term' : 'Terms'}
          </span>
        </div>
      </div>

      {/* Multi-Semester Historical Table */}
      <Card className="overflow-x-auto p-0">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-800 text-xs uppercase text-slate-400 bg-slate-900/60">
            <tr>
              <th className="px-5 py-4">Academic Term</th>
              <th className="px-5 py-4">Program & Section</th>
              <th className="px-5 py-4">Roll / Enrollment #</th>
              <th className="px-5 py-4 text-center">Attendance</th>
              <th className="px-5 py-4 text-center">Assessment Avg</th>
              <th className="px-5 py-4 text-center">Participation</th>
              <th className="px-5 py-4">Term Status</th>
              <th className="px-5 py-4">Progression Outcome</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60 text-slate-300">
            {history.map((term, index) => {
              const att = term.attendance;
              const ass = term.assessments;
              const attPct = att?.percentage;
              const assPct = ass?.averagePercentage;

              return (
                <tr key={term.enrollmentId || index} className="hover:bg-slate-800/30 transition-colors">
                  <td className="px-5 py-4">
                    <div className="font-semibold text-slate-100 flex items-center gap-2">
                      <Calendar className="w-4 h-4 text-brand-400" />
                      <span>{term.semesterName}</span>
                    </div>
                    <div className="text-xs text-slate-400 font-mono mt-0.5">
                      {term.academicYear}
                    </div>
                  </td>

                  <td className="px-5 py-4">
                    <div className="text-slate-200 font-medium">{term.programName}</div>
                    <div className="text-xs text-brand-300 font-mono mt-0.5">
                      Section {term.sectionName} ({term.sectionCode})
                    </div>
                  </td>

                  <td className="px-5 py-4 font-mono text-xs">
                    <div className="text-slate-200">Roll: {term.rollNumber || '-'}</div>
                    <div className="text-slate-400">Enr: {term.enrollmentNumber || '-'}</div>
                  </td>

                  <td className="px-5 py-4 text-center">
                    {attPct !== null && attPct !== undefined ? (
                      <div>
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded text-xs font-bold ${
                            attPct >= 75
                              ? 'bg-emerald-950/70 border border-emerald-800/40 text-emerald-300'
                              : 'bg-rose-950/70 border border-rose-800/40 text-rose-300'
                          }`}
                        >
                          {attPct}%
                        </span>
                        <div className="text-[11px] text-slate-400 mt-1">
                          {att.present}/{att.totalSessions} sessions
                        </div>
                      </div>
                    ) : (
                      <span className="text-xs text-slate-500">No sessions</span>
                    )}
                  </td>

                  <td className="px-5 py-4 text-center">
                    {assPct !== null && assPct !== undefined ? (
                      <div>
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded text-xs font-bold ${
                            assPct >= 60
                              ? 'bg-blue-950/70 border border-blue-800/40 text-blue-300'
                              : assPct >= 40
                              ? 'bg-amber-950/70 border border-amber-800/40 text-amber-300'
                              : 'bg-rose-950/70 border border-rose-800/40 text-rose-300'
                          }`}
                        >
                          {assPct}%
                        </span>
                        <div className="text-[11px] text-slate-400 mt-1">
                          {ass.passed}/{ass.total} passed
                        </div>
                      </div>
                    ) : (
                      <span className="text-xs text-slate-500">No results</span>
                    )}
                  </td>

                  <td className="px-5 py-4 text-center">
                    <span className="text-xs text-purple-300 font-semibold">
                      {term.participation?.points || 0} pts
                    </span>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      {term.participation?.activitiesCount || 0} activities
                    </div>
                  </td>

                  <td className="px-5 py-4">
                    <StatusBadge status={term.status} />
                  </td>

                  <td className="px-5 py-4">
                    {term.progressionOutcome ? (
                      <div>
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold ${
                            term.progressionOutcome === 'PROMOTED'
                              ? 'bg-emerald-950 border border-emerald-800/50 text-emerald-300'
                              : term.progressionOutcome === 'DETAINED'
                              ? 'bg-rose-950 border border-rose-800/50 text-rose-300'
                              : 'bg-amber-950 border border-amber-800/50 text-amber-300'
                          }`}
                        >
                          {term.progressionOutcome === 'PROMOTED' ? (
                            <CheckCircle className="w-3 h-3" />
                          ) : (
                            <XCircle className="w-3 h-3" />
                          )}
                          {term.progressionOutcome}
                        </span>
                        {term.progressionDate && (
                          <div className="text-[10px] text-slate-500 mt-1">
                            {new Date(term.progressionDate).toLocaleDateString()}
                          </div>
                        )}
                      </div>
                    ) : (
                      <span className="text-xs text-slate-500">-</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>
    </div>
  );
};
