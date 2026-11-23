import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  CalendarCheck,
  ClipboardCheck,
  RefreshCw,
  Users,
  QrCode,
  Download,
  Copy,
  Check,
  ExternalLink,
  ShieldCheck,
  Eye,
  Share2,
  Building2,
  GraduationCap,
  Award,
  AlertTriangle,
  Info
} from 'lucide-react';
import { Card, MetricCard } from '../../components/common/Card';
import { EmptyState, LoadingSpinner } from '../../components/common/LoadingSpinner';
import { Button } from '../../components/common/Button';
import { Modal } from '../../components/common/Modal';
import {
  getAcademicRecords,
  getStudentPassportQr,
  getRecordQrOnDemand,
  getRecordIntegrity
} from '../../services/academicActivityService';

const filterTypes = ['ALL', 'ATTENDANCE', 'ASSESSMENT', 'PARTICIPATION'];

const formatDate = (value) => (value ? new Date(value).toLocaleDateString() : '—');

const assignmentFor = (item) =>
  item.record?.sessionId?.facultyAssignmentId ||
  item.record?.assessmentId?.facultyAssignmentId ||
  item.record?.facultyAssignmentId;

const subjectFor = (item) => {
  const assignment = assignmentFor(item);
  return assignment?.subjectName || assignment?.subjectCode || 'Academic Activity';
};

const sectionFor = (item) => {
  const section = assignmentFor(item)?.sectionId;
  return section?.name || section?.code || (typeof section === 'string' ? section : '—');
};

const recordTypeKeyFor = (item) => {
  if (item.type === 'ATTENDANCE') return 'attendanceRecord';
  if (item.type === 'ASSESSMENT') return 'assessmentResult';
  return 'participation';
};

export const StudentAcademicActivityPage = () => {
  const [timeline, setTimeline] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Passport state
  const [passport, setPassport] = useState(null);
  const [passportLoading, setPassportLoading] = useState(true);
  const [passportCopied, setPassportCopied] = useState(false);

  // Filters
  const [search, setSearch] = useState('');
  const [draftSearch, setDraftSearch] = useState('');
  const [type, setType] = useState('ALL');
  const [subject, setSubject] = useState('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  // Modals state
  const [detailsItem, setDetailsItem] = useState(null);

  const [shareItem, setShareItem] = useState(null);
  const [shareQr, setShareQr] = useState(null);
  const [shareLoading, setShareLoading] = useState(false);
  const [shareError, setShareError] = useState('');
  const [shareCopied, setShareCopied] = useState(false);

  const [integrityItem, setIntegrityItem] = useState(null);
  const [integrityResult, setIntegrityResult] = useState(null);
  const [integrityLoading, setIntegrityLoading] = useState(false);
  const [integrityError, setIntegrityError] = useState('');

  // Load Passport
  const loadPassport = useCallback(async () => {
    setPassportLoading(true);
    try {
      const response = await getStudentPassportQr('me');
      if (response.data?.success) {
        setPassport(response.data.data);
      }
    } catch (err) {
      console.error('Failed to load academic passport QR:', err);
    } finally {
      setPassportLoading(false);
    }
  }, []);

  // Load Timeline
  const loadTimeline = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await getAcademicRecords();
      if (!response.data?.success || !Array.isArray(response.data.data?.timeline)) {
        throw new Error('Student academic activity response has an unexpected format.');
      }
      setTimeline(response.data.data.timeline);
    } catch (requestError) {
      setTimeline([]);
      setError(requestError.response?.data?.message || requestError.message || 'Unable to load academic activity.');
    } finally {
      setLoading(false);
    }
  }, []);

  const refreshAll = () => {
    loadPassport();
    loadTimeline();
  };

  useEffect(() => {
    loadPassport();
    loadTimeline();
  }, [loadPassport, loadTimeline]);

  // Filtering
  const subjects = useMemo(() => [...new Set(timeline.map(subjectFor))].sort(), [timeline]);

  const filtered = useMemo(() => {
    return timeline.filter((item) => {
      const date = new Date(item.date);
      const searchable = `${item.type} ${item.title || ''} ${item.description || ''} ${subjectFor(item)} ${sectionFor(
        item
      )} ${item.record?.status || ''}`.toLowerCase();

      return (
        (type === 'ALL' || item.type === type) &&
        (subject === 'ALL' || subjectFor(item) === subject) &&
        (!search || searchable.includes(search.toLowerCase())) &&
        (!dateFrom || date >= new Date(`${dateFrom}T00:00:00`)) &&
        (!dateTo || date <= new Date(`${dateTo}T23:59:59.999`))
      );
    });
  }, [dateFrom, dateTo, search, subject, timeline, type]);

  const metrics = useMemo(
    () => ({
      total: filtered.length,
      published: filtered.filter(
        (item) => item.type !== 'ASSESSMENT' || item.record?.assessmentId?.status === 'PUBLISHED'
      ).length,
      recent: filtered.filter((item) => Date.now() - new Date(item.date).getTime() <= 30 * 24 * 60 * 60 * 1000).length
    }),
    [filtered]
  );

  // Passport actions
  const copyPassportLink = () => {
    if (!passport?.verificationUrl) return;
    navigator.clipboard.writeText(passport.verificationUrl);
    setPassportCopied(true);
    setTimeout(() => setPassportCopied(false), 2500);
  };

  const downloadPassportQr = () => {
    if (!passport?.qrDataUrl) return;
    const link = document.createElement('a');
    link.href = passport.qrDataUrl;
    link.download = `edutrust-academic-passport-${passport.studentId || 'student'}.png`;
    link.click();
  };

  // Share Verification action
  const handleOpenShare = async (item) => {
    setShareItem(item);
    setShareQr(null);
    setShareError('');
    setShareCopied(false);
    setShareLoading(true);

    try {
      const typeKey = recordTypeKeyFor(item);
      const sourceId = item.source?.id || item.record?._id;
      const res = await getRecordQrOnDemand(typeKey, sourceId);
      if (res.data?.success) {
        setShareQr(res.data.data);
      } else {
        setShareError('Unable to generate verification QR code for this record.');
      }
    } catch (err) {
      setShareError(err.response?.data?.message || 'QR generation is currently unavailable.');
    } finally {
      setShareLoading(false);
    }
  };

  const copyShareLink = () => {
    if (!shareQr?.verificationUrl) return;
    navigator.clipboard.writeText(shareQr.verificationUrl);
    setShareCopied(true);
    setTimeout(() => setShareCopied(false), 2500);
  };

  const downloadShareQr = () => {
    if (!shareQr?.qrDataUrl) return;
    const link = document.createElement('a');
    link.href = shareQr.qrDataUrl;
    link.download = `edutrust-${shareQr.recordType || 'record'}-rev${shareQr.revision || 1}.png`;
    link.click();
  };

  // Verify Integrity action
  const handleVerifyIntegrity = async (item) => {
    setIntegrityItem(item);
    setIntegrityResult(null);
    setIntegrityError('');
    setIntegrityLoading(true);

    try {
      const typeKey = recordTypeKeyFor(item);
      const sourceId = item.source?.id || item.record?._id;
      const res = await getRecordIntegrity(typeKey, sourceId);
      if (res.data?.success) {
        setIntegrityResult(res.data.data);
      } else {
        setIntegrityError(res.data?.message || 'Integrity verification failed.');
      }
    } catch (err) {
      setIntegrityError(err.response?.data?.message || 'Integrity verification service unavailable.');
    } finally {
      setIntegrityLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col gap-4 border-b border-slate-800 pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-slate-100">My Academic Activity</h1>
          <p className="mt-1 text-xs text-slate-400">
            Attendance, published assessment results, and tamper-evident records from your academic passport.
          </p>
        </div>
        <Button variant="outline" onClick={refreshAll} disabled={loading || passportLoading}>
          <RefreshCw className={`h-4 w-4 mr-1.5 ${loading || passportLoading ? 'animate-spin' : ''}`} /> Refresh
        </Button>
      </div>

      {/* Centralized Academic Passport Section */}
      <div className="overflow-hidden rounded-2xl border border-slate-800 bg-gradient-to-br from-slate-900 via-slate-900/90 to-brand-950/40 p-6 shadow-xl">
        <div className="flex flex-col lg:flex-row items-center gap-6 justify-between">
          {/* Left: Info */}
          <div className="flex-1 space-y-4 text-center lg:text-left">
            <div className="inline-flex items-center gap-2 rounded-full border border-brand-500/30 bg-brand-500/10 px-3.5 py-1 text-xs font-bold text-brand-300">
              <ShieldCheck className="h-4 w-4 text-brand-400" />
              CENTRALIZED ACADEMIC PASSPORT
            </div>
            <div>
              <h2 className="text-xl md:text-2xl font-black tracking-tight text-white">
                {passport?.fullName || 'Student Academic Passport'}
              </h2>
              <p className="mt-1 text-xs text-slate-400 max-w-xl">
                Your permanent public verification QR code. Instantly shares your verified academic records, attendance
                standing, and blockchain evidence without exposing personal contact details.
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center lg:justify-start gap-4 text-xs text-slate-300">
              <div className="rounded-lg bg-slate-950/60 border border-slate-800 px-3 py-2">
                <span className="text-slate-500 block text-[10px] uppercase font-bold">Student ID</span>
                <strong className="text-slate-100">{passport?.studentId || 'Loading...'}</strong>
              </div>
              <div className="rounded-lg bg-slate-950/60 border border-slate-800 px-3 py-2">
                <span className="text-slate-500 block text-[10px] uppercase font-bold">Institution</span>
                <strong className="text-slate-100">{passport?.institution?.name || 'Authorized Institution'}</strong>
              </div>
              <div className="rounded-lg bg-slate-950/60 border border-slate-800 px-3 py-2">
                <span className="text-slate-500 block text-[10px] uppercase font-bold">Total Academic Records</span>
                <strong className="text-brand-400">{passport?.totalRecords ?? timeline.length}</strong>
              </div>
            </div>

            {/* Passport Action Buttons */}
            <div className="flex flex-wrap items-center justify-center lg:justify-start gap-2.5 pt-2">
              <Button onClick={downloadPassportQr} disabled={!passport?.qrDataUrl} variant="primary">
                <Download className="h-4 w-4 mr-1.5" /> Download QR
              </Button>
              <Button onClick={copyPassportLink} disabled={!passport?.verificationUrl} variant="outline">
                {passportCopied ? (
                  <>
                    <Check className="h-4 w-4 mr-1.5 text-emerald-400" /> Copied Link
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4 mr-1.5" /> Copy Verification Link
                  </>
                )}
              </Button>
              {passport?.verificationUrl && (
                <a
                  href={passport.verificationUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/40 px-3 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800 hover:text-white transition"
                >
                  <ExternalLink className="h-3.5 w-3.5" /> View Public Passport
                </a>
              )}
            </div>
          </div>

          {/* Right: Permanent QR Code Display */}
          <div className="flex flex-col items-center justify-center rounded-xl border border-slate-800/80 bg-slate-950/60 p-4 shadow-inner min-w-[200px]">
            {passportLoading ? (
              <div className="h-44 w-44 flex items-center justify-center">
                <LoadingSpinner label="" />
              </div>
            ) : passport?.qrDataUrl ? (
              <>
                <div className="rounded-lg bg-white p-2.5 shadow-md">
                  <img
                    src={passport.qrDataUrl}
                    alt="Student Permanent Academic Passport QR"
                    className="h-36 w-36 object-contain"
                  />
                </div>
                <span className="mt-2.5 text-[11px] font-mono text-slate-400 flex items-center gap-1">
                  <QrCode className="h-3 w-3 text-brand-400" /> Permanent QR
                </span>
              </>
            ) : (
              <div className="h-44 w-44 flex flex-col items-center justify-center text-slate-500 text-xs text-center p-2">
                <AlertTriangle className="h-6 w-6 text-amber-500 mb-1" />
                Passport QR Unavailable
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Metrics Row */}
      {loading ? (
        <LoadingSpinner label="Loading your academic activity..." />
      ) : error ? (
        <EmptyState
          title="Could not load academic activity"
          description={error}
          action={<Button variant="outline" onClick={loadTimeline}>Try again</Button>}
        />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <MetricCard title="Total records" value={metrics.total} icon={Activity} color="blue" />
            <MetricCard title="Published" value={metrics.published} icon={ClipboardCheck} color="emerald" />
            <MetricCard title="Recent activity" value={metrics.recent} icon={CalendarCheck} color="purple" />
          </div>

          {/* Activity Feed Section */}
          <Card title="Activity Feed" subtitle="Attendance sessions and assessment results.">
            {/* Filter Bar */}
            <div className="mb-5 grid gap-3 md:grid-cols-5">
              <input
                value={draftSearch}
                onChange={(event) => setDraftSearch(event.target.value)}
                onKeyDown={(event) => event.key === 'Enter' && setSearch(draftSearch.trim())}
                placeholder="Search activity..."
                className="rounded-lg border border-slate-700 bg-slate-950/50 px-3 py-2 text-sm text-slate-200 md:col-span-2 focus:outline-none focus:border-brand-500"
              />
              <select
                value={type}
                onChange={(event) => setType(event.target.value)}
                className="rounded-lg border border-slate-700 bg-slate-950/50 px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-brand-500"
              >
                {filterTypes.map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
              <select
                value={subject}
                onChange={(event) => setSubject(event.target.value)}
                className="rounded-lg border border-slate-700 bg-slate-950/50 px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-brand-500"
              >
                <option value="ALL">All subjects</option>
                {subjects.map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
              <Button variant="outline" onClick={() => setSearch(draftSearch.trim())}>
                Apply
              </Button>
              <input
                aria-label="From date"
                type="date"
                value={dateFrom}
                onChange={(event) => setDateFrom(event.target.value)}
                className="rounded-lg border border-slate-700 bg-slate-950/50 px-3 py-2 text-sm text-slate-200"
              />
              <input
                aria-label="To date"
                type="date"
                value={dateTo}
                onChange={(event) => setDateTo(event.target.value)}
                className="rounded-lg border border-slate-700 bg-slate-950/50 px-3 py-2 text-sm text-slate-200"
              />
            </div>

            {/* List of Cards */}
            {filtered.length === 0 ? (
              <EmptyState
                title="No academic activity found"
                description="Try changing the filters, or activity will appear after an authorized record is saved."
              />
            ) : (
              <div className="space-y-3">
                {filtered.map((item, index) => {
                  const subjectName = subjectFor(item);
                  const sectionName = sectionFor(item);
                  const isAttendance = item.type === 'ATTENDANCE';
                  const isAssessment = item.type === 'ASSESSMENT';
                  const record = item.record || {};

                  return (
                    <div
                      key={item.id || `${item.type}-${record._id || index}`}
                      className="rounded-xl border border-slate-800 bg-slate-950/40 p-4 transition hover:border-slate-700 space-y-3"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        {/* Title & Subject */}
                        <div className="flex items-start gap-3 min-w-0">
                          <div className="mt-0.5 text-brand-400">
                            {isAttendance ? (
                              <CalendarCheck className="h-5 w-5 text-blue-400" />
                            ) : isAssessment ? (
                              <ClipboardCheck className="h-5 w-5 text-emerald-400" />
                            ) : (
                              <Users className="h-5 w-5 text-purple-400" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span
                                className={`text-[11px] font-black uppercase tracking-wider px-2 py-0.5 rounded ${
                                  isAttendance
                                    ? 'bg-blue-500/10 text-blue-400 border border-blue-500/20'
                                    : isAssessment
                                    ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                                    : 'bg-purple-500/10 text-purple-400 border border-purple-500/20'
                                }`}
                              >
                                {item.type}
                              </span>
                              <span className="text-xs font-bold text-slate-300">
                                {subjectName} - Section {sectionName}
                              </span>
                            </div>

                            {/* Status or Marks highlight */}
                            <div className="mt-1 flex items-baseline gap-2">
                              {isAttendance ? (
                                <span
                                  className={`text-sm font-black ${
                                    record.status === 'PRESENT'
                                      ? 'text-emerald-400'
                                      : record.status === 'ABSENT'
                                      ? 'text-rose-400'
                                      : 'text-amber-400'
                                  }`}
                                >
                                  {record.status || 'RECORDED'}
                                </span>
                              ) : isAssessment ? (
                                <span className="text-sm font-black text-emerald-400">
                                  {record.marks !== undefined
                                    ? `${record.marks}/${record.assessmentId?.maxMarks ?? '100'} MARKS`
                                    : 'ASSESSMENT GRADED'}
                                </span>
                              ) : (
                                <span className="text-sm font-semibold text-slate-200">
                                  {item.description || 'Participation'}
                                  {record.score !== undefined && ` · ${record.score} Points`}
                                </span>
                              )}

                              {item.title && (
                                <span className="text-xs text-slate-400">
                                  · {item.title}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Date */}
                        <div className="text-xs text-slate-500 self-start sm:self-center">
                          {formatDate(item.activityDate || item.date)}
                        </div>
                      </div>

                      {/* Action buttons: [View Details] [Verify Integrity] [Share] */}
                      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800/80">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setDetailsItem(item)}
                        >
                          <Eye className="h-3.5 w-3.5 mr-1 text-slate-400" /> View Details
                        </Button>

                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleVerifyIntegrity(item)}
                        >
                          <ShieldCheck className="h-3.5 w-3.5 mr-1 text-brand-400" /> Verify Integrity
                        </Button>

                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleOpenShare(item)}
                        >
                          <Share2 className="h-3.5 w-3.5 mr-1 text-purple-400" /> Share Verification
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </>
      )}

      {/* Modal 1: View Details */}
      {detailsItem && (
        <Modal
          isOpen={Boolean(detailsItem)}
          onClose={() => setDetailsItem(null)}
          title="Academic Record Details"
        >
          <div className="space-y-4 text-sm">
            <div className="rounded-lg bg-slate-950/60 p-4 border border-slate-800 space-y-3">
              <div className="flex justify-between border-b border-slate-800/80 pb-2">
                <span className="text-slate-400">Record Type</span>
                <strong className="text-slate-200 font-bold">{detailsItem.type}</strong>
              </div>
              <div className="flex justify-between border-b border-slate-800/80 pb-2">
                <span className="text-slate-400">Subject</span>
                <strong className="text-slate-200">{subjectFor(detailsItem)}</strong>
              </div>
              <div className="flex justify-between border-b border-slate-800/80 pb-2">
                <span className="text-slate-400">Section</span>
                <span className="text-slate-200">Section {sectionFor(detailsItem)}</span>
              </div>
              <div className="flex justify-between border-b border-slate-800/80 pb-2">
                <span className="text-slate-400">Date</span>
                <span className="text-slate-200">{formatDate(detailsItem.activityDate || detailsItem.date)}</span>
              </div>

              {detailsItem.type === 'ATTENDANCE' && (
                <>
                  <div className="flex justify-between border-b border-slate-800/80 pb-2">
                    <span className="text-slate-400">Status</span>
                    <strong className="text-emerald-400 font-bold">
                      {detailsItem.record?.status || 'RECORDED'}
                    </strong>
                  </div>
                  {detailsItem.record?.sessionId?.topic && (
                    <div className="flex justify-between border-b border-slate-800/80 pb-2">
                      <span className="text-slate-400">Topic</span>
                      <span className="text-slate-200">{detailsItem.record.sessionId.topic}</span>
                    </div>
                  )}
                  {detailsItem.record?.note && (
                    <div className="flex justify-between pb-1">
                      <span className="text-slate-400">Notes</span>
                      <span className="text-slate-200">{detailsItem.record.note}</span>
                    </div>
                  )}
                </>
              )}

              {detailsItem.type === 'ASSESSMENT' && (
                <>
                  <div className="flex justify-between border-b border-slate-800/80 pb-2">
                    <span className="text-slate-400">Assessment Title</span>
                    <span className="text-slate-200">{detailsItem.title || 'Assessment'}</span>
                  </div>
                  <div className="flex justify-between border-b border-slate-800/80 pb-2">
                    <span className="text-slate-400">Marks Awarded</span>
                    <strong className="text-emerald-400 font-bold">
                      {detailsItem.record?.marks} / {detailsItem.record?.assessmentId?.maxMarks ?? '100'}
                    </strong>
                  </div>
                  {detailsItem.record?.grade && (
                    <div className="flex justify-between border-b border-slate-800/80 pb-2">
                      <span className="text-slate-400">Grade</span>
                      <span className="text-slate-200 font-bold">{detailsItem.record.grade}</span>
                    </div>
                  )}
                  {detailsItem.record?.feedback && (
                    <div className="flex justify-between pb-1">
                      <span className="text-slate-400">Feedback</span>
                      <span className="text-slate-200">{detailsItem.record.feedback}</span>
                    </div>
                  )}
                </>
              )}

              {detailsItem.type === 'PARTICIPATION' && (
                <>
                  <div className="flex justify-between border-b border-slate-800/80 pb-2">
                    <span className="text-slate-400">Activity Type</span>
                    <span className="text-slate-200">{detailsItem.record?.activityType || 'Activity'}</span>
                  </div>
                  <div className="flex justify-between border-b border-slate-800/80 pb-2">
                    <span className="text-slate-400">Score</span>
                    <strong className="text-purple-400 font-bold">{detailsItem.record?.score} Points</strong>
                  </div>
                  {detailsItem.description && (
                    <div className="flex justify-between pb-1">
                      <span className="text-slate-400">Description</span>
                      <span className="text-slate-200">{detailsItem.description}</span>
                    </div>
                  )}
                </>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                variant="outline"
                onClick={() => {
                  const itm = detailsItem;
                  setDetailsItem(null);
                  handleVerifyIntegrity(itm);
                }}
              >
                <ShieldCheck className="h-4 w-4 mr-1 text-brand-400" /> Verify Integrity
              </Button>
              <Button
                variant="primary"
                onClick={() => {
                  const itm = detailsItem;
                  setDetailsItem(null);
                  handleOpenShare(itm);
                }}
              >
                <Share2 className="h-4 w-4 mr-1" /> Share Verification
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Modal 2: Verify Integrity */}
      {integrityItem && (
        <Modal
          isOpen={Boolean(integrityItem)}
          onClose={() => setIntegrityItem(null)}
          title="Academic Record Integrity Verification"
        >
          {integrityLoading ? (
            <div className="py-8 text-center">
              <LoadingSpinner label="Computing canonical hash & verifying blockchain ledger..." />
            </div>
          ) : integrityError ? (
            <div className="rounded-lg border border-rose-900 bg-rose-950/30 p-4 text-center space-y-3">
              <AlertTriangle className="h-8 w-8 text-rose-400 mx-auto" />
              <p className="text-sm font-bold text-rose-300">Integrity Verification Error</p>
              <p className="text-xs text-rose-400">{integrityError}</p>
            </div>
          ) : integrityResult ? (
            <div className="space-y-4 text-sm">
              <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/60 p-4">
                <div className="flex items-center gap-3">
                  <div
                    className={`flex h-10 w-10 items-center justify-center rounded-xl font-bold ${
                      integrityResult.result === 'HASH_COMPUTED'
                        ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                        : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                    }`}
                  >
                    {integrityResult.result === 'HASH_COMPUTED' ? (
                      <Check className="h-5 w-5" />
                    ) : (
                      <AlertTriangle className="h-5 w-5" />
                    )}
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-100">
                      {integrityResult.result === 'HASH_COMPUTED'
                        ? 'Record Hash Verified'
                        : 'Record Hash Mismatch'}
                    </h3>
                    <p className="text-xs text-slate-400">
                      {integrityResult.result === 'HASH_COMPUTED'
                        ? 'Data matches the canonical cryptographic hash.'
                        : 'Data in database has been altered.'}
                    </p>
                  </div>
                </div>
                <span
                  className={`px-2.5 py-1 rounded text-xs font-black border ${
                    integrityResult.result === 'HASH_COMPUTED'
                      ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400'
                      : 'border-rose-500/30 bg-rose-500/10 text-rose-400'
                  }`}
                >
                  {integrityResult.result}
                </span>
              </div>

              <div className="rounded-lg bg-slate-950/60 p-4 border border-slate-800 space-y-2.5 text-xs">
                <div className="flex justify-between border-b border-slate-800 pb-2">
                  <span className="text-slate-400">Revision Number</span>
                  <span className="text-slate-200 font-bold">{integrityResult.revision ?? 1}</span>
                </div>
                <div className="flex justify-between border-b border-slate-800 pb-2">
                  <span className="text-slate-400">Canonicalization</span>
                  <span className="text-slate-200 font-mono">
                    {integrityResult.canonicalizationVersion || 'academic-record-canonical-v1'}
                  </span>
                </div>
                {integrityResult.computedHash && (
                  <div className="border-b border-slate-800 pb-2">
                    <span className="text-slate-400 block mb-1">SHA-256 Computed Hash</span>
                    <span className="text-emerald-400 font-mono text-[11px] break-all">
                      {integrityResult.computedHash}
                    </span>
                  </div>
                )}
                {integrityResult.blockchain && (
                  <div className="pt-1 space-y-2">
                    <div className="flex justify-between items-center">
                      <span className="text-slate-400">Hyperledger Fabric Anchor</span>
                      <span
                        className={`px-2 py-0.5 rounded font-bold text-[11px] border ${
                          integrityResult.blockchain.status === 'CONFIRMED'
                            ? 'border-purple-500/30 bg-purple-500/10 text-purple-400'
                            : integrityResult.blockchain.status === 'PENDING'
                            ? 'border-amber-500/30 bg-amber-500/10 text-amber-400'
                            : 'border-slate-700 bg-slate-800/40 text-slate-400'
                        }`}
                      >
                        {integrityResult.blockchain.status}
                      </span>
                    </div>
                    {integrityResult.blockchain.transactionId && (
                      <div>
                        <span className="text-slate-400 block mb-1">Fabric Transaction ID</span>
                        <span className="text-purple-400 font-mono text-[11px] break-all">
                          {integrityResult.blockchain.transactionId}
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="flex justify-end pt-2">
                <Button variant="outline" onClick={() => setIntegrityItem(null)}>
                  Close
                </Button>
              </div>
            </div>
          ) : null}
        </Modal>
      )}

      {/* Modal 3: Share Verification (On-Demand QR) */}
      {shareItem && (
        <Modal
          isOpen={Boolean(shareItem)}
          onClose={() => setShareItem(null)}
          title="Share Academic Record Verification"
        >
          {shareLoading ? (
            <div className="py-8 text-center">
              <LoadingSpinner label="Generating on-demand verification QR..." />
            </div>
          ) : shareError ? (
            <div className="rounded-lg border border-rose-900 bg-rose-950/30 p-4 text-center space-y-3">
              <AlertTriangle className="h-8 w-8 text-rose-400 mx-auto" />
              <p className="text-sm font-bold text-rose-300">QR Generation Unavailable</p>
              <p className="text-xs text-rose-400">{shareError}</p>
            </div>
          ) : shareQr ? (
            <div className="space-y-4 text-center">
              {/* QR Image Frame */}
              <div className="mx-auto rounded-xl bg-white p-3 shadow-lg inline-block">
                <img
                  src={shareQr.qrDataUrl}
                  alt="Academic Record Verification QR"
                  className="h-52 w-52 object-contain"
                />
              </div>

              {/* Record Summary */}
              <div className="rounded-lg bg-slate-950/60 p-3.5 border border-slate-800 text-left text-xs space-y-2">
                <div className="flex justify-between">
                  <span className="text-slate-400">Record Type</span>
                  <strong className="text-slate-200">{shareQr.recordType || shareItem.type}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Subject</span>
                  <span className="text-slate-200">{subjectFor(shareItem)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Revision</span>
                  <span className="text-slate-200 font-bold">{shareQr.revision ?? 1}</span>
                </div>
                <div className="pt-1">
                  <span className="text-slate-400 block mb-1">Verification Link</span>
                  <p className="break-all font-mono text-[11px] text-brand-400 bg-slate-900 p-2 rounded border border-slate-800">
                    {shareQr.verificationUrl}
                  </p>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                <Button onClick={downloadShareQr} variant="primary">
                  <Download className="h-4 w-4 mr-1.5" /> Download QR
                </Button>
                <Button onClick={copyShareLink} variant="outline">
                  {shareCopied ? (
                    <>
                      <Check className="h-4 w-4 mr-1.5 text-emerald-400" /> Copied Link
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4 mr-1.5" /> Copy Verification Link
                    </>
                  )}
                </Button>
                <Button variant="outline" onClick={() => setShareItem(null)}>
                  Close
                </Button>
              </div>
            </div>
          ) : null}
        </Modal>
      )}
    </div>
  );
};
