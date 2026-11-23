import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Activity, CalendarCheck, ClipboardCheck, RefreshCw, Users } from 'lucide-react';
import { Card, MetricCard } from '../../components/common/Card';
import { EmptyState, LoadingSpinner } from '../../components/common/LoadingSpinner';
import { Button } from '../../components/common/Button';
import { getAcademicActivityDashboard } from '../../services/academicActivityService';

const types = ['ALL', 'ATTENDANCE', 'ASSESSMENT', 'ASSESSMENT_RESULT', 'PARTICIPATION'];
const detailPath = { ATTENDANCE: '/faculty/attendance', ASSESSMENT: '/faculty/assessments', ASSESSMENT_RESULT: '/faculty/assessment-results', PARTICIPATION: '/faculty/participation' };

export const FacultyAcademicActivityPage = () => {
  const [data, setData] = useState({ summary: { total: 0, published: 0, recent: 0 }, recentActivity: [] });
  const [loading, setLoading] = useState(true); const [error, setError] = useState('');
  const [filters, setFilters] = useState({ search: '', activityType: '', subject: '', dateFrom: '', dateTo: '' });
  const [draft, setDraft] = useState(filters);
  const load = useCallback(async (params = filters) => {
    setLoading(true); setError('');
    try {
      const response = await getAcademicActivityDashboard(params);
      const body = response.data;
      if (!body?.success || !body.data || !Array.isArray(body.data.recentActivity) || !body.data.summary) throw new Error('Faculty academic activity response has an unexpected format.');
      setData(body.data);
    } catch (requestError) { setError(requestError.response?.data?.message || requestError.message || 'Unable to load academic activity.'); }
    finally { setLoading(false); }
  }, [filters]);
  useEffect(() => { load(); }, [load]);
  const subjects = useMemo(() => [...new Set(data.recentActivity.map((item) => item.subject).filter(Boolean))].sort(), [data.recentActivity]);
  const apply = () => { setFilters(draft); load(draft); };
  return <div className="space-y-6">
    <div className="flex flex-col gap-4 border-b border-slate-800 pb-5 sm:flex-row sm:items-center sm:justify-between"><div><h1 className="text-2xl font-black tracking-tight text-slate-100">Academic Activity</h1><p className="mt-1 text-xs text-slate-400">Authorized activity for your assigned subjects and sections.</p></div><Button variant="outline" onClick={() => load()} disabled={loading}><RefreshCw className={loading ? 'animate-spin' : ''} /> Refresh</Button></div>
    {loading ? <LoadingSpinner label="Loading academic activity..." /> : error ? <EmptyState title="Could not load academic activity" description={error} action={<Button variant="outline" onClick={() => load()}>Try again</Button>} /> : <>
      <div className="grid gap-4 md:grid-cols-3"><MetricCard title="Total records" value={data.summary.total} icon={Activity} color="blue" /><MetricCard title="Published" value={data.summary.published} icon={ClipboardCheck} color="emerald" /><MetricCard title="Recent activity" value={data.summary.recent} icon={CalendarCheck} color="purple" /></div>
      <Card title="Activity feed" subtitle="Only records from your authorized assignments are shown."><div className="mb-4 grid gap-3 md:grid-cols-6"><input value={draft.search} onChange={(e) => setDraft({ ...draft, search: e.target.value })} placeholder="Search student or activity..." className="rounded-lg border border-slate-700 bg-slate-950/50 px-3 py-2 text-sm text-slate-200 md:col-span-2" /><select value={draft.activityType} onChange={(e) => setDraft({ ...draft, activityType: e.target.value })} className="rounded-lg border border-slate-700 bg-slate-950/50 px-3 py-2 text-sm text-slate-200"><option value="">All types</option>{types.slice(1).map((item) => <option key={item} value={item}>{item}</option>)}</select><select value={draft.subject} onChange={(e) => setDraft({ ...draft, subject: e.target.value })} className="rounded-lg border border-slate-700 bg-slate-950/50 px-3 py-2 text-sm text-slate-200"><option value="">All subjects</option>{subjects.map((item) => <option key={item}>{item}</option>)}</select><input type="date" value={draft.dateFrom} onChange={(e) => setDraft({ ...draft, dateFrom: e.target.value })} className="rounded-lg border border-slate-700 bg-slate-950/50 px-3 py-2 text-sm text-slate-200" /><input type="date" value={draft.dateTo} onChange={(e) => setDraft({ ...draft, dateTo: e.target.value })} className="rounded-lg border border-slate-700 bg-slate-950/50 px-3 py-2 text-sm text-slate-200" /><Button onClick={apply}>Apply</Button></div>
      {data.recentActivity.length === 0 ? <EmptyState title="No academic activity yet" description="No records exist for your authorized assignments, or the current filters match nothing." /> : <div className="space-y-3">{data.recentActivity.map((item) => <div key={item.id} className="flex items-start justify-between gap-4 rounded-lg border border-slate-800 bg-slate-950/30 p-4"><div className="flex gap-3"><div className="mt-0.5 text-brand-400">{item.type === 'ATTENDANCE' ? <CalendarCheck /> : item.type === 'PARTICIPATION' ? <Users /> : <ClipboardCheck />}</div><div><p className="font-semibold text-slate-200">{item.type} · {item.title}</p><p className="text-sm text-slate-300">{item.subject} · {item.section?.name || item.section?.code || 'Section'}{item.student?.fullName ? ` · ${item.student.fullName}` : ''}</p><p className="text-xs text-slate-400">{item.description} · {item.status}</p></div></div><a href={detailPath[item.type]} className="text-xs font-semibold text-brand-300 hover:text-brand-200">Open</a></div>)}</div>}</Card>
    </>}
  </div>;
};
