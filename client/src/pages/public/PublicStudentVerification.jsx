import React, { useEffect, useState, useCallback, useTransition } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Building2,
  GraduationCap,
  Award,
  CalendarCheck,
  RefreshCw,
  Layers,
  UserCheck,
  ChevronDown,
  ChevronUp,
  Filter,
  RotateCcw,
  Eye,
  Share2,
  Copy,
  Check,
  Download,
  BookOpen,
  Printer,
  ExternalLink,
  FileCheck2,
  HelpCircle,
  Hash,
  Clock,
  BadgeCheck,
  QrCode,
  Lock,
  Sparkles,
  FileText
} from 'lucide-react';
import {
  getPublicStudentPassport,
  getStudentAttendanceRecords,
  getStudentAssessmentRecords,
  getPublicRecordQr
} from '../../services/academicActivityService';
import { Modal } from '../../components/common/Modal';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';

export const PublicStudentVerification = ({ initialTab = null }) => {
  const params = useParams();
  const studentPublicId = params.studentPublicId || params.token;

  // Visual Theme: 'passport' (Dark Sovereign Passport) | 'transcript' (Formal Clean Light Transcript)
  const [viewMode, setViewMode] = useState('passport');

  // Master Passport Data
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [isNotFound, setIsNotFound] = useState(false);

  // Active Tab: 'attendance' | 'assessments' | 'courses' | 'participation' | 'provenance'
  const [activeTab, setActiveTab] = useState(initialTab || 'attendance');
  const [, startTransition] = useTransition();

  // Copy states for student credential public ID & share links
  const [copiedPublicId, setCopiedPublicId] = useState(false);
  const [copiedShareLink, setCopiedShareLink] = useState(false);
  const [copiedTxId, setCopiedTxId] = useState(false);

  // ---------------------------------------------------------------------------
  // Attendance Records State
  // ---------------------------------------------------------------------------
  const [attRecords, setAttRecords] = useState([]);
  const [attPagination, setAttPagination] = useState(null);
  const [attSummary, setAttSummary] = useState(null);
  const [attSubjects, setAttSubjects] = useState([]);
  const [attLoading, setAttLoading] = useState(false);
  const [attPage, setAttPage] = useState(1);
  const [attLimit] = useState(10);
  const [attStartDate, setAttStartDate] = useState('');
  const [attEndDate, setAttEndDate] = useState('');
  const [attSubject, setAttSubject] = useState('ALL');
  const [attAppliedFilters, setAttAppliedFilters] = useState({
    startDate: '',
    endDate: '',
    subject: 'ALL'
  });

  // ---------------------------------------------------------------------------
  // Assessment Records State
  // ---------------------------------------------------------------------------
  const [assessRecords, setAssessRecords] = useState([]);
  const [assessPagination, setAssessPagination] = useState(null);
  const [assessSummary, setAssessSummary] = useState(null);
  const [assessSubjects, setAssessSubjects] = useState([]);
  const [assessLoading, setAssessLoading] = useState(false);
  const [assessPage, setAssessPage] = useState(1);
  const [assessLimit] = useState(10);
  const [assessStartDate, setAssessStartDate] = useState('');
  const [assessEndDate, setAssessEndDate] = useState('');
  const [assessSubject, setAssessSubject] = useState('ALL');
  const [assessAppliedFilters, setAssessAppliedFilters] = useState({
    startDate: '',
    endDate: '',
    subject: 'ALL'
  });

  // ---------------------------------------------------------------------------
  // Modals State
  // ---------------------------------------------------------------------------
  const [detailsItem, setDetailsItem] = useState(null);
  const [shareItem, setShareItem] = useState(null);
  const [shareQr, setShareQr] = useState(null);
  const [shareLoading, setShareLoading] = useState(false);
  const [shareError, setShareError] = useState('');
  const [shareCopied, setShareCopied] = useState(false);

  // Fetch Master Passport
  const fetchPassport = useCallback(async () => {
    if (!studentPublicId) {
      setError('No student verification identifier provided in the URL.');
      setIsNotFound(true);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    setIsNotFound(false);
    try {
      const response = await getPublicStudentPassport(studentPublicId);
      if (response.data?.success && response.data.data) {
        setData(response.data.data);
      } else {
        setError('Academic Passport not found for this identifier.');
        setIsNotFound(true);
      }
    } catch (err) {
      const status = err.response?.status;
      if (status === 404) {
        setError('The requested student verification credential was not found or is inactive.');
        setIsNotFound(true);
      } else {
        setError(
          err.response?.data?.message || 'Verification service momentarily unreachable. Please retry.'
        );
        setIsNotFound(false);
      }
    } finally {
      setLoading(false);
    }
  }, [studentPublicId]);

  useEffect(() => {
    fetchPassport();
  }, [fetchPassport]);

  // Fetch Attendance Records
  const fetchAttendance = useCallback(async () => {
    if (!studentPublicId) return;
    setAttLoading(true);
    try {
      const queryParams = {
        page: attPage,
        limit: attLimit,
        startDate: attAppliedFilters.startDate || undefined,
        endDate: attAppliedFilters.endDate || undefined,
        subject: attAppliedFilters.subject !== 'ALL' ? attAppliedFilters.subject : undefined
      };
      const res = await getStudentAttendanceRecords(studentPublicId, queryParams);
      if (res.data?.success && res.data.data) {
        setAttRecords(res.data.data.records || []);
        setAttPagination(res.data.data.pagination);
        setAttSummary(res.data.data.summary);
        setAttSubjects(res.data.data.availableSubjects || []);
      }
    } catch (err) {
      console.error('[Attendance Fetch Error]', err);
    } finally {
      setAttLoading(false);
    }
  }, [studentPublicId, attPage, attLimit, attAppliedFilters]);

  // Fetch Assessment Records
  const fetchAssessments = useCallback(async () => {
    if (!studentPublicId) return;
    setAssessLoading(true);
    try {
      const queryParams = {
        page: assessPage,
        limit: assessLimit,
        startDate: assessAppliedFilters.startDate || undefined,
        endDate: assessAppliedFilters.endDate || undefined,
        subject: assessAppliedFilters.subject !== 'ALL' ? assessAppliedFilters.subject : undefined
      };
      const res = await getStudentAssessmentRecords(studentPublicId, queryParams);
      if (res.data?.success && res.data.data) {
        setAssessRecords(res.data.data.records || []);
        setAssessPagination(res.data.data.pagination);
        setAssessSummary(res.data.data.summary);
        setAssessSubjects(res.data.data.availableSubjects || []);
      }
    } catch (err) {
      console.error('[Assessments Fetch Error]', err);
    } finally {
      setAssessLoading(false);
    }
  }, [studentPublicId, assessPage, assessLimit, assessAppliedFilters]);

  // Load records when tabs change
  useEffect(() => {
    if (activeTab === 'attendance' && data) {
      fetchAttendance();
    }
  }, [activeTab, data, fetchAttendance]);

  useEffect(() => {
    if (activeTab === 'assessments' && data) {
      fetchAssessments();
    }
  }, [activeTab, data, fetchAssessments]);

  // Tab switcher
  const handleTabChange = (tab) => {
    startTransition(() => {
      setActiveTab(tab);
    });
  };

  // Attendance Filter Handlers
  const handleApplyAttFilter = (e) => {
    e.preventDefault();
    setAttPage(1);
    setAttAppliedFilters({
      startDate: attStartDate,
      endDate: attEndDate,
      subject: attSubject
    });
  };

  const handleClearAttFilter = () => {
    setAttStartDate('');
    setAttEndDate('');
    setAttSubject('ALL');
    setAttPage(1);
    setAttAppliedFilters({
      startDate: '',
      endDate: '',
      subject: 'ALL'
    });
  };

  // Assessment Filter Handlers
  const handleApplyAssessFilter = (e) => {
    e.preventDefault();
    setAssessPage(1);
    setAssessAppliedFilters({
      startDate: assessStartDate,
      endDate: assessEndDate,
      subject: assessSubject
    });
  };

  const handleClearAssessFilter = () => {
    setAssessStartDate('');
    setAssessEndDate('');
    setAssessSubject('ALL');
    setAssessPage(1);
    setAssessAppliedFilters({
      startDate: '',
      endDate: '',
      subject: 'ALL'
    });
  };

  // Share Single Record Modal Handler
  const handleOpenShare = async (item) => {
    setShareItem(item);
    setShareQr(null);
    setShareError('');
    setShareCopied(false);
    setShareLoading(true);

    try {
      if (item.recordPublicId) {
        const res = await getPublicRecordQr(item.recordPublicId);
        if (res.data?.success && res.data.data) {
          setShareQr(res.data.data);
        } else {
          setShareError('Unable to generate verification QR code for this record.');
        }
      } else {
        setShareError('Record public identifier not available.');
      }
    } catch (err) {
      setShareError(err.response?.data?.message || 'Failed to retrieve record QR code.');
    } finally {
      setShareLoading(false);
    }
  };

  const handleCopyRecordLink = () => {
    const url = shareQr?.verificationUrl || shareItem?.verificationUrl;
    if (url) {
      navigator.clipboard.writeText(url);
      setShareCopied(true);
      setTimeout(() => setShareCopied(false), 2500);
    }
  };

  const handleCopyPassportLink = () => {
    const url = window.location.href;
    navigator.clipboard.writeText(url);
    setCopiedShareLink(true);
    setTimeout(() => setCopiedShareLink(false), 2500);
  };

  const handleCopyPublicId = () => {
    if (data?.student?.studentPublicId) {
      navigator.clipboard.writeText(data.student.studentPublicId);
      setCopiedPublicId(true);
      setTimeout(() => setCopiedPublicId(false), 2500);
    }
  };

  const handleCopyTxId = (txId) => {
    if (txId) {
      navigator.clipboard.writeText(txId);
      setCopiedTxId(true);
      setTimeout(() => setCopiedTxId(false), 2500);
    }
  };

  const handleDownloadQr = () => {
    if (!shareQr?.qrDataUrl) return;
    const link = document.createElement('a');
    link.href = shareQr.qrDataUrl;
    link.download = `EduTrust-Record-${shareItem?.recordPublicId || 'qr'}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return '—';
    try {
      return new Date(dateStr).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
      });
    } catch {
      return dateStr;
    }
  };

  // Capitalize string for clean presentation
  const formatTitle = (str) => {
    if (!str) return '—';
    return String(str)
      .split(' ')
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
      .join(' ');
  };

  // =========================================================================
  // Loading State
  // =========================================================================
  if (loading) {
    return (
      <main className="min-h-screen bg-[#070C18] text-slate-100 flex flex-col items-center justify-center px-4 py-16 relative overflow-hidden">
        <div className="pointer-events-none fixed inset-0 overflow-hidden z-0">
          <div className="absolute -top-40 -left-40 h-[600px] w-[600px] rounded-full bg-blue-600/[0.08] blur-[140px]" />
          <div className="absolute -top-20 -right-20 h-[500px] w-[500px] rounded-full bg-indigo-600/[0.06] blur-[140px]" />
        </div>
        <div className="relative z-10 w-full max-w-md bg-slate-900/80 rounded-2xl border border-slate-800/90 shadow-2xl p-8 text-center space-y-4 backdrop-blur-xl">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-500/10 text-blue-400 border border-blue-500/20 shadow-lg shadow-blue-500/10 animate-pulse">
            <ShieldCheck className="h-7 w-7 text-blue-400" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-lg font-bold text-white tracking-tight">
              Verifying Academic Passport
            </h1>
            <p className="text-xs text-slate-400">
              Querying sovereign EduTrust ledger and authenticating cryptographic revision envelopes...
            </p>
          </div>
          <div className="pt-2">
            <LoadingSpinner label="Authenticating cryptographic credentials..." />
          </div>
        </div>
      </main>
    );
  }

  // =========================================================================
  // Error / Not Found State
  // =========================================================================
  if (error || !data) {
    return (
      <main className="min-h-screen bg-[#070C18] text-slate-100 flex flex-col items-center justify-center px-4 py-16 relative overflow-hidden">
        <div className="pointer-events-none fixed inset-0 overflow-hidden z-0">
          <div className="absolute -top-40 -left-40 h-[600px] w-[600px] rounded-full bg-rose-600/[0.06] blur-[140px]" />
        </div>
        <div className="relative z-10 w-full max-w-lg bg-slate-900/90 rounded-2xl border border-slate-800 shadow-2xl p-8 text-center space-y-5 backdrop-blur-xl">
          <div
            className={`mx-auto flex h-16 w-16 items-center justify-center rounded-2xl ${
              isNotFound
                ? 'bg-slate-800/80 text-slate-400 border border-slate-700'
                : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
            }`}
          >
            {isNotFound ? (
              <HelpCircle className="h-8 w-8 text-slate-400" />
            ) : (
              <AlertTriangle className="h-8 w-8 text-amber-400" />
            )}
          </div>

          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold tracking-wide uppercase bg-slate-800 text-slate-300 border border-slate-700">
              {isNotFound ? 'Credential Not Found' : 'Verification Unavailable'}
            </span>
            <h1 className="text-xl font-bold text-white tracking-tight">
              {isNotFound
                ? 'Academic Passport Identifier Not Found'
                : 'Unable to Connect to Ledger'}
            </h1>
            <p className="text-sm text-slate-400 leading-relaxed">
              {error ||
                'This public academic verification link is invalid, expired, or does not correspond to an issued credential.'}
            </p>
          </div>

          <div className="rounded-xl bg-slate-950/70 border border-slate-800/80 p-3.5 text-left text-xs space-y-1 text-slate-300">
            <div className="font-semibold text-slate-200 flex items-center gap-1.5">
              <Lock className="h-3.5 w-3.5 text-slate-400" />
              Sovereign Verification Safeguard
            </div>
            <p className="text-[11px] text-slate-400">
              EduTrust does not expose unverified student records. If you are verifying a scanned credential, ensure the full QR token is retained in the browser address.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              onClick={fetchPassport}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white shadow-lg shadow-blue-600/20 hover:bg-blue-500 active:scale-[0.98] transition"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry Verification
            </button>
            <Link
              to="/login"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800/90 px-4 py-2.5 text-xs font-semibold text-slate-200 hover:bg-slate-700 transition"
            >
              EduTrust Portal
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const { student, summary } = data;
  const attSummaryData = attSummary || summary;
  const assessSummaryData = assessSummary || summary;

  // Verification state logic
  const hasVerifiedRecords = (summary.totalVerifiedRecords || 0) > 0;
  const isStudentActive = student.academicStatus === 'ACTIVE' || student.academicStatus === 'COMPLETED';
  const isValidRecord = hasVerifiedRecords && isStudentActive;

  // Primary transaction reference
  const sampleAnchoredRecord = data.records?.find((r) => r.isAnchored && r.transactionId) || data.records?.[0];
  const primaryTxId = sampleAnchoredRecord?.transactionId || null;

  const isDarkMode = viewMode === 'passport';

  return (
    <main
      className={`min-h-screen transition-colors duration-200 selection:bg-blue-500/30 overflow-hidden pb-16 font-sans ${
        isDarkMode
          ? 'bg-[#070C18] text-slate-100'
          : 'bg-[#F4F6F9] text-slate-800'
      }`}
    >
      {/* =================================================================== */}
      {/* Ambient Lighting Mesh Glows (Dark Mode Only)                       */}
      {/* =================================================================== */}
      {isDarkMode && (
        <div className="pointer-events-none fixed inset-0 overflow-hidden z-0">
          <div className="absolute -top-40 -left-40 h-[640px] w-[640px] rounded-full bg-blue-600/[0.08] blur-[150px]" />
          <div className="absolute -top-20 -right-20 h-[560px] w-[560px] rounded-full bg-indigo-600/[0.07] blur-[150px]" />
          <div className="absolute -bottom-40 left-1/3 h-[600px] w-[600px] rounded-full bg-cyan-500/[0.04] blur-[170px]" />
        </div>
      )}

      {/* =================================================================== */}
      {/* 1. Brand Header: Sovereign Credential Verifier                      */}
      {/* =================================================================== */}
      <header
        className={`sticky top-0 z-30 border-b backdrop-blur-xl transition-colors duration-200 shadow-sm print:static ${
          isDarkMode
            ? 'bg-[#0A1022]/85 border-slate-800/80 text-white'
            : 'bg-white/95 border-slate-200 text-slate-800'
        }`}
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5 flex flex-wrap items-center justify-between gap-4">
          
          {/* Logo & Portal Identity */}
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-tr from-blue-600 to-cyan-500 text-white font-black text-sm shadow-md shadow-blue-500/20">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-base font-extrabold tracking-tight">EduTrust</span>
                <span className={isDarkMode ? 'text-slate-600' : 'text-slate-300'}>|</span>
                <span className="text-xs font-semibold text-cyan-400 tracking-tight">
                  Digital Academic Passport
                </span>
              </div>
              <p className={`text-[11px] font-medium ${isDarkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                Sovereign Hyperledger Fabric Verification Gateway
              </p>
            </div>
          </div>

          {/* Network State & Controls */}
          <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
            {/* Decentralized Ledger Network Pill */}
            <div
              className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium border shadow-xs backdrop-blur-md ${
                isDarkMode
                  ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/25'
                  : 'bg-emerald-50 text-emerald-800 border-emerald-200'
              }`}
            >
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
              </span>
              <span className="font-semibold text-[11px]">Decentralized Ledger Active</span>
            </div>

            {/* View Mode Toggle: Digital Passport vs Formal Transcript */}
            <button
              type="button"
              onClick={() => setViewMode((m) => (m === 'passport' ? 'transcript' : 'passport'))}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold border transition shadow-xs ${
                isDarkMode
                  ? 'bg-slate-800/90 hover:bg-slate-700 text-slate-200 border-slate-700'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200'
              }`}
              title="Toggle between Sovereign Digital Passport and Formal White Transcript view"
            >
              {isDarkMode ? (
                <>
                  <FileText className="h-3.5 w-3.5 text-cyan-400" />
                  <span>Transcript View</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5 text-blue-600" />
                  <span>Passport View</span>
                </>
              )}
            </button>

            {/* Share / Copy Link Button */}
            <button
              type="button"
              onClick={handleCopyPassportLink}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold border transition shadow-xs ${
                isDarkMode
                  ? 'bg-slate-800/90 hover:bg-slate-700 text-slate-200 border-slate-700'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200'
              }`}
              title="Copy official passport verification URL"
            >
              {copiedShareLink ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                  <span className="text-emerald-400">Copied</span>
                </>
              ) : (
                <>
                  <Share2 className="h-3.5 w-3.5 text-slate-400" />
                  <span>Share</span>
                </>
              )}
            </button>

            {/* Print Official Credential */}
            <button
              type="button"
              onClick={() => window.print()}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold border transition shadow-xs print:hidden ${
                isDarkMode
                  ? 'bg-slate-800/90 hover:bg-slate-700 text-slate-200 border-slate-700'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200'
              }`}
              title="Print official verification record"
            >
              <Printer className="h-3.5 w-3.5 text-slate-400" />
              <span>Print</span>
            </button>
          </div>
        </div>
      </header>

      {/* =================================================================== */}
      {/* Main Container                                                      */}
      {/* =================================================================== */}
      <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-6">

        {/* ================================================================= */}
        {/* 2. Main Verification Result Banner (Sovereign Security Seal)      */}
        {/* ================================================================= */}
        <section
          aria-label="Official Verification Status"
          className={`rounded-2xl border p-5 sm:p-6 transition-all duration-200 shadow-xl backdrop-blur-xl ${
            isDarkMode
              ? isValidRecord
                ? 'bg-gradient-to-r from-emerald-950/40 via-slate-900/90 to-[#0B1426]/90 border-emerald-500/30 shadow-emerald-950/20'
                : 'bg-gradient-to-r from-amber-950/40 via-slate-900/90 to-[#0B1426]/90 border-amber-500/30'
              : isValidRecord
              ? 'bg-gradient-to-r from-emerald-50 via-teal-50/40 to-emerald-50/60 border-emerald-200 shadow-sm'
              : 'bg-amber-50 border-amber-200 shadow-sm'
          }`}
        >
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-start gap-4">
              <div
                className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl shadow-lg ${
                  isDarkMode
                    ? isValidRecord
                      ? 'bg-emerald-500/15 border border-emerald-500/40 text-emerald-400 shadow-emerald-500/10'
                      : 'bg-amber-500/15 border border-amber-500/40 text-amber-400 shadow-amber-500/10'
                    : isValidRecord
                    ? 'bg-emerald-600 text-white shadow-emerald-600/20'
                    : 'bg-amber-600 text-white'
                }`}
              >
                {isValidRecord ? (
                  <CheckCircle2 className="h-6 w-6 stroke-[2.2]" />
                ) : (
                  <AlertTriangle className="h-6 w-6 stroke-[2.2]" />
                )}
              </div>

              <div className="space-y-1">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h2
                    className={`text-lg sm:text-xl font-bold tracking-tight ${
                      isDarkMode ? 'text-white' : 'text-slate-900'
                    }`}
                  >
                    {isValidRecord
                      ? 'Academic Record Verified · Sovereign Blockchain Proof'
                      : 'Academic Record Pending Ledger Commit'}
                  </h2>
                  <span
                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold tracking-wide uppercase border ${
                      isDarkMode
                        ? isValidRecord
                          ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                          : 'bg-amber-500/10 text-amber-400 border-amber-500/30'
                        : isValidRecord
                        ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                        : 'bg-amber-100 text-amber-800 border-amber-300'
                    }`}
                  >
                    {isValidRecord ? 'VALID CREDENTIAL' : 'UNANCHORED REVISION'}
                  </span>
                </div>

                <p
                  className={`text-xs sm:text-sm leading-relaxed max-w-3xl ${
                    isDarkMode ? 'text-slate-300' : 'text-slate-600'
                  }`}
                >
                  {isValidRecord
                    ? `Cryptographic record envelopes match the sovereign immutable ledger. All academic records (${summary.totalAcademicRecords} logged, ${summary.totalVerifiedRecords} anchored) possess verified SHA-256 signatures backed by Hyperledger Fabric consensus.`
                    : 'The student record is active, but academic record revisions have not yet completed immutable ledger anchoring. Verification reflects local institution state.'}
                </p>

                {/* Technical specification chips */}
                <div className="pt-2 flex flex-wrap items-center gap-2 text-[11px]">
                  <span
                    className={`inline-flex items-center gap-1 font-medium px-2.5 py-0.5 rounded-md border ${
                      isDarkMode
                        ? 'bg-slate-950/60 text-slate-300 border-slate-800'
                        : 'bg-white text-slate-700 border-slate-200'
                    }`}
                  >
                    <ShieldCheck className="h-3 w-3 text-emerald-400" />
                    Consensus: Hyperledger Fabric
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 font-medium px-2.5 py-0.5 rounded-md border ${
                      isDarkMode
                        ? 'bg-slate-950/60 text-slate-300 border-slate-800'
                        : 'bg-white text-slate-700 border-slate-200'
                    }`}
                  >
                    <FileCheck2 className="h-3 w-3 text-cyan-400" />
                    Envelope: SHA-256 Digest
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 font-medium px-2.5 py-0.5 rounded-md border ${
                      isDarkMode
                        ? 'bg-slate-950/60 text-slate-300 border-slate-800'
                        : 'bg-white text-slate-700 border-slate-200'
                    }`}
                  >
                    <BadgeCheck className="h-3 w-3 text-indigo-400" />
                    Anchored: {summary.totalVerifiedRecords} of {summary.totalAcademicRecords} Records
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 font-medium px-2.5 py-0.5 rounded-md border ${
                      isDarkMode
                        ? 'bg-slate-950/60 text-slate-400 border-slate-800'
                        : 'bg-white text-slate-500 border-slate-200'
                    }`}
                  >
                    <Clock className="h-3 w-3" />
                    Audited: Live Network Check
                  </span>
                </div>
              </div>
            </div>

            {/* Re-Verify Action */}
            <div className="shrink-0 self-start sm:self-center">
              <button
                type="button"
                onClick={fetchPassport}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border transition shadow-xs ${
                  isDarkMode
                    ? 'border-slate-700 bg-slate-800/90 text-slate-200 hover:bg-slate-700 hover:text-white'
                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                }`}
                title="Re-verify record against live blockchain state"
              >
                <RefreshCw className="h-3.5 w-3.5 text-cyan-400" />
                <span>Re-Verify</span>
              </button>
            </div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* 3. Official Academic Passport Identity Card (Credential Certificate) */}
        {/* ================================================================= */}
        <section
          aria-label="Student Academic Identity"
          className={`relative rounded-2xl border p-6 sm:p-8 backdrop-blur-xl shadow-2xl overflow-hidden transition-all duration-200 ${
            isDarkMode
              ? 'bg-gradient-to-b from-slate-900/90 via-[#0C152B]/85 to-slate-900/90 border-slate-800/90 shadow-slate-950/60'
              : 'bg-white border-slate-200 shadow-sm'
          }`}
        >
          {/* Top Blue-Cyan Gradient Accent Line */}
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-blue-600 via-cyan-400 to-indigo-600" />

          {/* Institutional Crest and Header */}
          <div className={`flex flex-col md:flex-row md:items-start justify-between gap-6 pb-6 border-b ${
            isDarkMode ? 'border-slate-800/80' : 'border-slate-100'
          }`}>
            <div className="space-y-2.5">
              <div className="flex items-center gap-2.5 text-xs font-bold uppercase tracking-wider text-cyan-400">
                <Building2 className="h-4 w-4 text-cyan-400" />
                <span className="text-sm font-extrabold tracking-tight">
                  {student.institution?.name ? formatTitle(student.institution.name) : 'Academic Institution'}
                </span>
                {student.institution?.code && (
                  <span className={`font-mono text-[10px] px-2 py-0.5 rounded border ${
                    isDarkMode
                      ? 'bg-cyan-500/10 text-cyan-300 border-cyan-500/25'
                      : 'bg-blue-50 text-blue-700 border-blue-200'
                  }`}>
                    {student.institution.code.toUpperCase()}
                  </span>
                )}
              </div>

              {/* Student Full Name with proper Capitalization */}
              <div className="flex items-center gap-3 flex-wrap">
                <h1
                  className={`text-3xl sm:text-4xl font-black tracking-tight capitalize ${
                    isDarkMode ? 'text-white' : 'text-slate-900'
                  }`}
                >
                  {formatTitle(student.fullName)}
                </h1>
                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border shadow-xs ${
                    isDarkMode
                      ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                      : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  }`}
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  {student.academicStatus || 'ACTIVE'}
                </span>
              </div>

              {/* Program & Institution Details */}
              <div className={`flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs ${
                isDarkMode ? 'text-slate-300' : 'text-slate-600'
              }`}>
                <span className="flex items-center gap-1.5 font-semibold text-cyan-300">
                  <GraduationCap className="h-4 w-4" />
                  {student.program || 'Undergraduate Degree Program'}
                </span>
                {student.department && (
                  <>
                    <span className={isDarkMode ? 'text-slate-700' : 'text-slate-300'}>•</span>
                    <span className={isDarkMode ? 'text-slate-300' : 'text-slate-600'}>
                      {formatTitle(student.department)}
                    </span>
                  </>
                )}
                {student.institution?.city && (
                  <>
                    <span className={isDarkMode ? 'text-slate-700' : 'text-slate-300'}>•</span>
                    <span className={isDarkMode ? 'text-slate-400' : 'text-slate-500'}>
                      {student.institution.city}{student.institution?.state ? `, ${student.institution.state}` : ''}
                    </span>
                  </>
                )}
              </div>
            </div>

            {/* Permanent Sovereign ID & Registration Block */}
            <div className="flex flex-col items-start md:items-end gap-2 shrink-0">
              <div
                className={`rounded-xl border p-3.5 space-y-1 text-left md:text-right shadow-md min-w-[240px] ${
                  isDarkMode
                    ? 'border-slate-800 bg-slate-950/70 text-slate-100'
                    : 'border-slate-200 bg-slate-50 text-slate-800'
                }`}
              >
                <div className="text-[10px] uppercase font-bold tracking-wider text-slate-400">
                  Student Registration ID
                </div>
                <div className="text-base font-mono font-extrabold text-white">
                  {student.studentId || 'STU-SECURE'}
                </div>
                <div className="text-[11px] font-mono text-slate-400 flex items-center justify-start md:justify-end gap-1.5 pt-0.5">
                  <span className="truncate max-w-[160px]">
                    UUID: {student.studentPublicId ? `${student.studentPublicId.slice(0, 14)}...` : 'Permanent'}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyPublicId}
                    className={`p-1 rounded transition ${
                      isDarkMode
                        ? 'hover:bg-slate-800 text-slate-400 hover:text-white'
                        : 'hover:bg-slate-200 text-slate-600 hover:text-slate-900'
                    }`}
                    title="Copy permanent credential identifier"
                  >
                    {copiedPublicId ? (
                      <Check className="h-3 w-3 text-emerald-400" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                  </button>
                </div>
              </div>

              <div className="text-[11px] text-slate-400 font-medium flex items-center gap-1">
                <Lock className="h-3 w-3 text-slate-500" />
                Sovereign Cryptographic Envelope
              </div>
            </div>
          </div>

          {/* Credential Attributes Strip */}
          <div className="pt-4 grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
            <div>
              <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Issuing Authority
              </span>
              <span className={`font-semibold ${isDarkMode ? 'text-slate-200' : 'text-slate-800'}`}>
                {student.institution?.name ? formatTitle(student.institution.name) : 'Sovereign University'}
              </span>
            </div>
            <div>
              <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Credential Level
              </span>
              <span className={`font-semibold ${isDarkMode ? 'text-slate-200' : 'text-slate-800'}`}>
                Higher Education Qualification
              </span>
            </div>
            <div>
              <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Academic Standing
              </span>
              <span className="font-semibold text-emerald-400 flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400"></span>
                In Good Standing
              </span>
            </div>
            <div>
              <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Ledger Verification
              </span>
              <span className="font-semibold text-cyan-400 flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-cyan-400" />
                Immutable Fabric Proof
              </span>
            </div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* 4. Academic Performance Summary (Executive 4-Metric Grid)         */}
        {/* ================================================================= */}
        <section aria-label="Academic Performance Metrics">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            
            {/* Metric 1: Cumulative Attendance (Blue Accent) */}
            <div
              className={`rounded-2xl border p-4 sm:p-5 backdrop-blur-xl transition-all duration-200 hover:border-blue-500/40 group shadow-lg ${
                isDarkMode
                  ? 'border-slate-800/80 bg-gradient-to-br from-slate-900/90 via-[#0e172a]/70 to-slate-900/90'
                  : 'border-slate-200 bg-white'
              }`}
            >
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-2 group-hover:text-blue-300 transition">
                <div className="p-1.5 rounded-lg bg-blue-500/10 text-blue-400 border border-blue-500/20">
                  <CalendarCheck className="h-4 w-4" />
                </div>
                Cumulative Attendance
              </span>
              <div className="mt-3">
                <div className="flex items-baseline gap-2">
                  <span className={`text-2xl sm:text-3xl font-black tracking-tight ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>
                    {summary.overallAttendancePercentage}%
                  </span>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                      summary.overallAttendancePercentage >= 75
                        ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                        : 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                    }`}
                  >
                    {summary.overallAttendancePercentage >= 75 ? 'Qualified (≥ 75%)' : 'Shortage (< 75%)'}
                  </span>
                </div>
                <p className="text-xs text-slate-400 font-medium mt-1">
                  {summary.presentAttendance} of {summary.totalAttendance} Sessions Attended
                </p>
              </div>
            </div>

            {/* Metric 2: Published Assessments (Cyan Accent) */}
            <div
              className={`rounded-2xl border p-4 sm:p-5 backdrop-blur-xl transition-all duration-200 hover:border-cyan-500/40 group shadow-lg ${
                isDarkMode
                  ? 'border-slate-800/80 bg-gradient-to-br from-slate-900/90 via-[#0e172a]/70 to-slate-900/90'
                  : 'border-slate-200 bg-white'
              }`}
            >
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-2 group-hover:text-cyan-300 transition">
                <div className="p-1.5 rounded-lg bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
                  <Award className="h-4 w-4" />
                </div>
                Published Assessments
              </span>
              <div className="mt-3">
                <div className="flex items-baseline gap-2">
                  <span className={`text-2xl sm:text-3xl font-black tracking-tight ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>
                    {summary.totalAssessments}
                  </span>
                  <span className="text-xs font-semibold text-slate-400">Evaluations</span>
                </div>
                <p className="text-xs text-slate-400 font-medium mt-1">
                  {summary.publishedAssessments} Published · {summary.pendingAssessments || 0} Pending
                </p>
              </div>
            </div>

            {/* Metric 3: Anchored Evidence (Emerald Accent) */}
            <div
              className={`rounded-2xl border p-4 sm:p-5 backdrop-blur-xl transition-all duration-200 hover:border-emerald-500/40 group shadow-lg ${
                isDarkMode
                  ? 'border-slate-800/80 bg-gradient-to-br from-slate-900/90 via-[#0e172a]/70 to-slate-900/90'
                  : 'border-slate-200 bg-white'
              }`}
            >
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-2 group-hover:text-emerald-300 transition">
                <div className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                  <ShieldCheck className="h-4 w-4" />
                </div>
                Anchored Records
              </span>
              <div className="mt-3">
                <div className="flex items-baseline gap-2">
                  <span className="text-2xl sm:text-3xl font-black tracking-tight text-emerald-400">
                    {summary.totalVerifiedRecords}
                  </span>
                  <span className="text-xs font-semibold text-emerald-400/80">on Fabric</span>
                </div>
                <p className="text-xs text-slate-400 font-medium mt-1">
                  Immutable Blockchain Proofs
                </p>
              </div>
            </div>

            {/* Metric 4: Total Engagements (Purple Accent) */}
            <div
              className={`rounded-2xl border p-4 sm:p-5 backdrop-blur-xl transition-all duration-200 hover:border-purple-500/40 group shadow-lg ${
                isDarkMode
                  ? 'border-slate-800/80 bg-gradient-to-br from-slate-900/90 via-[#0e172a]/70 to-slate-900/90'
                  : 'border-slate-200 bg-white'
              }`}
            >
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-2 group-hover:text-purple-300 transition">
                <div className="p-1.5 rounded-lg bg-purple-500/10 text-purple-400 border border-purple-500/20">
                  <Layers className="h-4 w-4" />
                </div>
                Total Engagements
              </span>
              <div className="mt-3">
                <div className="flex items-baseline gap-2">
                  <span className={`text-2xl sm:text-3xl font-black tracking-tight ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>
                    {summary.totalAcademicRecords}
                  </span>
                  <span className="text-xs font-semibold text-slate-400">Logged</span>
                </div>
                <p className="text-xs text-slate-400 font-medium mt-1">
                  {summary.totalParticipation || 0} Participation Milestones
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* 5. Organized Navigation Tabs for Detailed Ledgers                 */}
        {/* ================================================================= */}
        <section aria-label="Detailed Academic Ledgers" className="space-y-4">
          
          {/* Tab Navigation Strip */}
          <div
            className={`rounded-2xl border px-4 pt-3 flex items-center gap-2 overflow-x-auto backdrop-blur-xl shadow-lg ${
              isDarkMode
                ? 'bg-slate-900/80 border-slate-800/80'
                : 'bg-white border-slate-200'
            }`}
          >
            <button
              type="button"
              onClick={() => handleTabChange('attendance')}
              className={`pb-3 px-3.5 text-xs sm:text-sm font-semibold transition border-b-2 whitespace-nowrap flex items-center gap-2 ${
                activeTab === 'attendance'
                  ? 'border-blue-500 text-blue-400'
                  : isDarkMode
                  ? 'border-transparent text-slate-400 hover:text-slate-200'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <CalendarCheck className="h-4 w-4" />
              Attendance Ledger
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                isDarkMode ? 'bg-slate-800 text-slate-300' : 'bg-slate-100 text-slate-600'
              }`}>
                {summary.totalAttendance || 0}
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleTabChange('assessments')}
              className={`pb-3 px-3.5 text-xs sm:text-sm font-semibold transition border-b-2 whitespace-nowrap flex items-center gap-2 ${
                activeTab === 'assessments'
                  ? 'border-cyan-500 text-cyan-400'
                  : isDarkMode
                  ? 'border-transparent text-slate-400 hover:text-slate-200'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <Award className="h-4 w-4" />
              Assessments & Evaluations
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                isDarkMode ? 'bg-slate-800 text-slate-300' : 'bg-slate-100 text-slate-600'
              }`}>
                {summary.totalAssessments || 0}
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleTabChange('courses')}
              className={`pb-3 px-3.5 text-xs sm:text-sm font-semibold transition border-b-2 whitespace-nowrap flex items-center gap-2 ${
                activeTab === 'courses'
                  ? 'border-blue-500 text-blue-400'
                  : isDarkMode
                  ? 'border-transparent text-slate-400 hover:text-slate-200'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <BookOpen className="h-4 w-4" />
              Course Breakdown
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                isDarkMode ? 'bg-slate-800 text-slate-300' : 'bg-slate-100 text-slate-600'
              }`}>
                {summary.subjectAttendance?.length || 0}
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleTabChange('participation')}
              className={`pb-3 px-3.5 text-xs sm:text-sm font-semibold transition border-b-2 whitespace-nowrap flex items-center gap-2 ${
                activeTab === 'participation'
                  ? 'border-purple-500 text-purple-400'
                  : isDarkMode
                  ? 'border-transparent text-slate-400 hover:text-slate-200'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <Layers className="h-4 w-4" />
              Activities & Milestones
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                isDarkMode ? 'bg-slate-800 text-slate-300' : 'bg-slate-100 text-slate-600'
              }`}>
                {summary.totalParticipation || 0}
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleTabChange('provenance')}
              className={`pb-3 px-3.5 text-xs sm:text-sm font-semibold transition border-b-2 whitespace-nowrap flex items-center gap-2 ${
                activeTab === 'provenance'
                  ? 'border-emerald-500 text-emerald-400'
                  : isDarkMode
                  ? 'border-transparent text-slate-400 hover:text-slate-200'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
              Blockchain Provenance
            </button>
          </div>

          {/* =============================================================== */}
          {/* TAB 1: Attendance Ledger                                        */}
          {/* =============================================================== */}
          {activeTab === 'attendance' && (
            <div
              className={`rounded-2xl border p-5 sm:p-6 space-y-4 backdrop-blur-xl shadow-xl ${
                isDarkMode
                  ? 'bg-slate-900/80 border-slate-800/80'
                  : 'bg-white border-slate-200'
              }`}
            >
              {/* Attendance Filter Bar */}
              <form
                onSubmit={handleApplyAttFilter}
                className={`flex flex-wrap items-center gap-3 text-xs p-3.5 rounded-xl border ${
                  isDarkMode
                    ? 'bg-slate-950/60 border-slate-800/80'
                    : 'bg-slate-50 border-slate-200'
                }`}
              >
                <div className="flex items-center gap-2">
                  <span className="text-slate-400 font-semibold uppercase tracking-wider text-[10px]">From:</span>
                  <input
                    type="date"
                    value={attStartDate}
                    onChange={(e) => setAttStartDate(e.target.value)}
                    className={`rounded-lg border px-2.5 py-1.5 text-xs focus:border-blue-500 focus:outline-none ${
                      isDarkMode
                        ? 'border-slate-800 bg-slate-900 text-slate-200'
                        : 'border-slate-300 bg-white text-slate-800'
                    }`}
                  />
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-slate-400 font-semibold uppercase tracking-wider text-[10px]">To:</span>
                  <input
                    type="date"
                    value={attEndDate}
                    onChange={(e) => setAttEndDate(e.target.value)}
                    className={`rounded-lg border px-2.5 py-1.5 text-xs focus:border-blue-500 focus:outline-none ${
                      isDarkMode
                        ? 'border-slate-800 bg-slate-900 text-slate-200'
                        : 'border-slate-300 bg-white text-slate-800'
                    }`}
                  />
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-slate-400 font-semibold uppercase tracking-wider text-[10px]">Subject:</span>
                  <select
                    value={attSubject}
                    onChange={(e) => setAttSubject(e.target.value)}
                    className={`rounded-lg border px-2.5 py-1.5 text-xs focus:border-blue-500 focus:outline-none ${
                      isDarkMode
                        ? 'border-slate-800 bg-slate-900 text-slate-200'
                        : 'border-slate-300 bg-white text-slate-800'
                    }`}
                  >
                    <option value="ALL">All Subjects</option>
                    {attSubjects.map((sub, i) => (
                      <option key={i} value={sub}>{sub}</option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-2 ml-auto">
                  <button
                    type="submit"
                    className="rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold px-3.5 py-1.5 transition text-xs shadow-md shadow-blue-600/20"
                  >
                    Apply Filter
                  </button>
                  {(attAppliedFilters.startDate || attAppliedFilters.endDate || attAppliedFilters.subject !== 'ALL') && (
                    <button
                      type="button"
                      onClick={handleClearAttFilter}
                      className={`rounded-lg border px-3 py-1.5 transition text-xs font-medium ${
                        isDarkMode
                          ? 'border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700'
                          : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      Clear
                    </button>
                  )}
                </div>
              </form>

              {/* Attendance Table */}
              {attLoading ? (
                <div className="py-12">
                  <LoadingSpinner label="Querying verified attendance ledger..." />
                </div>
              ) : attRecords.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-400 space-y-2">
                  <CalendarCheck className="h-8 w-8 mx-auto text-slate-600" />
                  <p className="font-semibold text-slate-300">No attendance sessions found</p>
                  <p>No verified sessions match the selected date or subject criteria.</p>
                </div>
              ) : (
                <div className={`overflow-x-auto rounded-xl border ${
                  isDarkMode ? 'border-slate-800/80' : 'border-slate-200'
                }`}>
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className={`border-b text-[11px] font-bold uppercase tracking-wider ${
                        isDarkMode
                          ? 'bg-slate-950/70 border-slate-800/80 text-slate-400'
                          : 'bg-slate-50 border-slate-200 text-slate-600'
                      }`}>
                        <th className="py-3 px-3.5">Session Date</th>
                        <th className="py-3 px-3.5">Course / Subject</th>
                        <th className="py-3 px-3.5">Topic</th>
                        <th className="py-3 px-3.5">Attendance</th>
                        <th className="py-3 px-3.5">Revision</th>
                        <th className="py-3 px-3.5">Blockchain</th>
                        <th className="py-3 px-3.5 text-right">Verification</th>
                      </tr>
                    </thead>
                    <tbody className={`divide-y ${isDarkMode ? 'divide-slate-800/50' : 'divide-slate-100'}`}>
                      {attRecords.map((rec) => {
                        const isPresent = rec.status === 'PRESENT';
                        const isAbsent = rec.status === 'ABSENT';
                        return (
                          <tr
                            key={rec._id}
                            className={`transition-colors ${
                              isDarkMode ? 'hover:bg-slate-800/30' : 'hover:bg-slate-50/80'
                            }`}
                          >
                            <td className="py-3 px-3.5 font-semibold whitespace-nowrap">
                              {formatDate(rec.date)}
                            </td>
                            <td className="py-3 px-3.5">
                              <span className="font-semibold block">{rec.subject}</span>
                              {rec.subjectCode && (
                                <span className="text-[10px] font-mono text-slate-400">{rec.subjectCode}</span>
                              )}
                            </td>
                            <td className="py-3 px-3.5 text-slate-400 max-w-xs truncate">
                              {rec.sessionTopic || rec.topic || 'Classroom Session'}
                            </td>
                            <td className="py-3 px-3.5 whitespace-nowrap">
                              <span
                                className={`inline-flex items-center px-2.5 py-0.5 rounded text-[11px] font-bold border ${
                                  isPresent
                                    ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                                    : isAbsent
                                    ? 'bg-rose-500/10 text-rose-400 border-rose-500/20'
                                    : 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                                }`}
                              >
                                {rec.status}
                              </span>
                            </td>
                            <td className="py-3 px-3.5 whitespace-nowrap">
                              <span className={`inline-flex items-center rounded border px-2 py-0.5 text-[10px] font-mono font-semibold ${
                                isDarkMode
                                  ? 'border-slate-700 bg-slate-800/80 text-slate-300'
                                  : 'border-slate-200 bg-slate-100 text-slate-700'
                              }`}>
                                Rev {rec.revision}
                              </span>
                            </td>
                            <td className="py-3 px-3.5 whitespace-nowrap">
                              <span
                                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold border ${
                                  rec.isAnchored
                                    ? 'border-indigo-500/30 bg-indigo-500/10 text-indigo-400'
                                    : 'border-amber-500/30 bg-amber-500/10 text-amber-400'
                                }`}
                              >
                                <ShieldCheck className="h-3 w-3" />
                                {rec.blockchainStatus}
                              </span>
                            </td>
                            <td className="py-3 px-3.5 text-right whitespace-nowrap">
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setDetailsItem(rec)}
                                  className={`inline-flex items-center rounded-md border px-2.5 py-1 text-[11px] font-medium transition ${
                                    isDarkMode
                                      ? 'border-slate-700 bg-slate-800/90 text-slate-300 hover:bg-slate-700 hover:text-white'
                                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                                  }`}
                                  title="View audit envelope"
                                >
                                  <Eye className="h-3 w-3 mr-1 text-slate-400" />
                                  Details
                                </button>

                                <Link
                                  to={`/verify/academic-record/${encodeURIComponent(rec.recordPublicId)}`}
                                  className="inline-flex items-center rounded-md border border-blue-500/30 bg-blue-500/10 px-2.5 py-1 text-[11px] font-semibold text-blue-400 hover:bg-blue-500/20 transition"
                                  title="Open independent verification page"
                                >
                                  <ShieldCheck className="h-3 w-3 mr-1 text-blue-400" />
                                  Verify Evidence
                                </Link>

                                <button
                                  type="button"
                                  onClick={() => handleOpenShare(rec)}
                                  className={`inline-flex items-center rounded-md border px-2 py-1 text-[11px] font-medium transition ${
                                    isDarkMode
                                      ? 'border-slate-700 bg-slate-800/90 text-slate-300 hover:bg-slate-700 hover:text-white'
                                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                                  }`}
                                  title="Share record QR code"
                                >
                                  <Share2 className="h-3 w-3 text-slate-400" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Attendance Pagination */}
              {attPagination && attPagination.totalPages > 1 && (
                <div className={`flex items-center justify-between border-t pt-3 text-xs ${
                  isDarkMode ? 'border-slate-800 text-slate-400' : 'border-slate-100 text-slate-600'
                }`}>
                  <span>
                    Page {attPagination.page} of {attPagination.totalPages} ({attPagination.totalRecords} sessions)
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={attPagination.page <= 1}
                      onClick={() => setAttPage((p) => Math.max(1, p - 1))}
                      className={`px-2.5 py-1 rounded border disabled:opacity-40 transition font-medium ${
                        isDarkMode
                          ? 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                      }`}
                    >
                      Previous
                    </button>
                    <button
                      type="button"
                      disabled={attPagination.page >= attPagination.totalPages}
                      onClick={() => setAttPage((p) => Math.min(attPagination.totalPages, p + 1))}
                      className={`px-2.5 py-1 rounded border disabled:opacity-40 transition font-medium ${
                        isDarkMode
                          ? 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                      }`}
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* =============================================================== */}
          {/* TAB 2: Assessments & Examinations                              */}
          {/* =============================================================== */}
          {activeTab === 'assessments' && (
            <div
              className={`rounded-2xl border p-5 sm:p-6 space-y-4 backdrop-blur-xl shadow-xl ${
                isDarkMode
                  ? 'bg-slate-900/80 border-slate-800/80'
                  : 'bg-white border-slate-200'
              }`}
            >
              {/* Assessment Filter Bar */}
              <form
                onSubmit={handleApplyAssessFilter}
                className={`flex flex-wrap items-center gap-3 text-xs p-3.5 rounded-xl border ${
                  isDarkMode
                    ? 'bg-slate-950/60 border-slate-800/80'
                    : 'bg-slate-50 border-slate-200'
                }`}
              >
                <div className="flex items-center gap-2">
                  <span className="text-slate-400 font-semibold uppercase tracking-wider text-[10px]">From:</span>
                  <input
                    type="date"
                    value={assessStartDate}
                    onChange={(e) => setAssessStartDate(e.target.value)}
                    className={`rounded-lg border px-2.5 py-1.5 text-xs focus:border-cyan-500 focus:outline-none ${
                      isDarkMode
                        ? 'border-slate-800 bg-slate-900 text-slate-200'
                        : 'border-slate-300 bg-white text-slate-800'
                    }`}
                  />
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-slate-400 font-semibold uppercase tracking-wider text-[10px]">To:</span>
                  <input
                    type="date"
                    value={assessEndDate}
                    onChange={(e) => setAssessEndDate(e.target.value)}
                    className={`rounded-lg border px-2.5 py-1.5 text-xs focus:border-cyan-500 focus:outline-none ${
                      isDarkMode
                        ? 'border-slate-800 bg-slate-900 text-slate-200'
                        : 'border-slate-300 bg-white text-slate-800'
                    }`}
                  />
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-slate-400 font-semibold uppercase tracking-wider text-[10px]">Subject:</span>
                  <select
                    value={assessSubject}
                    onChange={(e) => setAssessSubject(e.target.value)}
                    className={`rounded-lg border px-2.5 py-1.5 text-xs focus:border-cyan-500 focus:outline-none ${
                      isDarkMode
                        ? 'border-slate-800 bg-slate-900 text-slate-200'
                        : 'border-slate-300 bg-white text-slate-800'
                    }`}
                  >
                    <option value="ALL">All Subjects</option>
                    {assessSubjects.map((sub, i) => (
                      <option key={i} value={sub}>{sub}</option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-2 ml-auto">
                  <button
                    type="submit"
                    className="rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-semibold px-3.5 py-1.5 transition text-xs shadow-md shadow-cyan-600/20"
                  >
                    Apply Filter
                  </button>
                  {(assessAppliedFilters.startDate || assessAppliedFilters.endDate || assessAppliedFilters.subject !== 'ALL') && (
                    <button
                      type="button"
                      onClick={handleClearAssessFilter}
                      className={`rounded-lg border px-3 py-1.5 transition text-xs font-medium ${
                        isDarkMode
                          ? 'border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700'
                          : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      Clear
                    </button>
                  )}
                </div>
              </form>

              {/* Assessment Records Table */}
              {assessLoading ? (
                <div className="py-12">
                  <LoadingSpinner label="Loading published evaluations from ledger..." />
                </div>
              ) : assessRecords.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-400 space-y-2">
                  <Award className="h-8 w-8 mx-auto text-slate-600" />
                  <p className="font-semibold text-slate-300">No published assessment results found</p>
                  <p>No verified evaluations match the selected filter criteria.</p>
                </div>
              ) : (
                <div className={`overflow-x-auto rounded-xl border ${
                  isDarkMode ? 'border-slate-800/80' : 'border-slate-200'
                }`}>
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className={`border-b text-[11px] font-bold uppercase tracking-wider ${
                        isDarkMode
                          ? 'bg-slate-950/70 border-slate-800/80 text-slate-400'
                          : 'bg-slate-50 border-slate-200 text-slate-600'
                      }`}>
                        <th className="py-3 px-3.5">Evaluation Date</th>
                        <th className="py-3 px-3.5">Course / Subject</th>
                        <th className="py-3 px-3.5">Assessment Name</th>
                        <th className="py-3 px-3.5">Marks / Score</th>
                        <th className="py-3 px-3.5">Grade</th>
                        <th className="py-3 px-3.5">Revision</th>
                        <th className="py-3 px-3.5">Blockchain</th>
                        <th className="py-3 px-3.5 text-right">Verification</th>
                      </tr>
                    </thead>
                    <tbody className={`divide-y ${isDarkMode ? 'divide-slate-800/50' : 'divide-slate-100'}`}>
                      {assessRecords.map((rec) => {
                        return (
                          <tr
                            key={rec._id}
                            className={`transition-colors ${
                              isDarkMode ? 'hover:bg-slate-800/30' : 'hover:bg-slate-50/80'
                            }`}
                          >
                            <td className="py-3 px-3.5 font-semibold whitespace-nowrap">
                              {formatDate(rec.date)}
                            </td>
                            <td className="py-3 px-3.5">
                              <span className="font-semibold block">{rec.subject}</span>
                              {rec.subjectCode && (
                                <span className="text-[10px] font-mono text-slate-400">{rec.subjectCode}</span>
                              )}
                            </td>
                            <td className="py-3 px-3.5 text-slate-300 max-w-xs truncate">
                              <div className="font-semibold">{rec.title}</div>
                              <span className="text-[10px] font-semibold text-slate-400 uppercase">{rec.assessmentType}</span>
                            </td>
                            <td className="py-3 px-3.5 whitespace-nowrap font-bold text-emerald-400">
                              {rec.marks !== undefined ? `${rec.marks} / ${rec.maxMarks}` : '—'}
                            </td>
                            <td className="py-3 px-3.5 whitespace-nowrap">
                              <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
                                {rec.grade || 'PASS'}
                              </span>
                            </td>
                            <td className="py-3 px-3.5 whitespace-nowrap">
                              <span className={`inline-flex items-center rounded border px-2 py-0.5 text-[10px] font-mono font-semibold ${
                                isDarkMode
                                  ? 'border-slate-700 bg-slate-800/80 text-slate-300'
                                  : 'border-slate-200 bg-slate-100 text-slate-700'
                              }`}>
                                Rev {rec.revision}
                              </span>
                            </td>
                            <td className="py-3 px-3.5 whitespace-nowrap">
                              <span
                                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold border ${
                                  rec.isAnchored
                                    ? 'border-indigo-500/30 bg-indigo-500/10 text-indigo-400'
                                    : 'border-amber-500/30 bg-amber-500/10 text-amber-400'
                                }`}
                              >
                                <ShieldCheck className="h-3 w-3" />
                                {rec.blockchainStatus}
                              </span>
                            </td>
                            <td className="py-3 px-3.5 text-right whitespace-nowrap">
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setDetailsItem(rec)}
                                  className={`inline-flex items-center rounded-md border px-2.5 py-1 text-[11px] font-medium transition ${
                                    isDarkMode
                                      ? 'border-slate-700 bg-slate-800/90 text-slate-300 hover:bg-slate-700 hover:text-white'
                                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                                  }`}
                                  title="View audit envelope"
                                >
                                  <Eye className="h-3 w-3 mr-1 text-slate-400" />
                                  Details
                                </button>

                                <Link
                                  to={`/verify/academic-record/${encodeURIComponent(rec.recordPublicId)}`}
                                  className="inline-flex items-center rounded-md border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-1 text-[11px] font-semibold text-cyan-400 hover:bg-cyan-500/20 transition"
                                  title="Open independent verification page"
                                >
                                  <ShieldCheck className="h-3 w-3 mr-1 text-cyan-400" />
                                  Verify Evidence
                                </Link>

                                <button
                                  type="button"
                                  onClick={() => handleOpenShare(rec)}
                                  className={`inline-flex items-center rounded-md border px-2 py-1 text-[11px] font-medium transition ${
                                    isDarkMode
                                      ? 'border-slate-700 bg-slate-800/90 text-slate-300 hover:bg-slate-700 hover:text-white'
                                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                                  }`}
                                  title="Share record QR code"
                                >
                                  <Share2 className="h-3 w-3 text-slate-400" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Assessment Pagination */}
              {assessPagination && assessPagination.totalPages > 1 && (
                <div className={`flex items-center justify-between border-t pt-3 text-xs ${
                  isDarkMode ? 'border-slate-800 text-slate-400' : 'border-slate-100 text-slate-600'
                }`}>
                  <span>
                    Page {assessPagination.page} of {assessPagination.totalPages} ({assessPagination.totalRecords} evaluations)
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={assessPagination.page <= 1}
                      onClick={() => setAssessPage((p) => Math.max(1, p - 1))}
                      className={`px-2.5 py-1 rounded border disabled:opacity-40 transition font-medium ${
                        isDarkMode
                          ? 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                      }`}
                    >
                      Previous
                    </button>
                    <button
                      type="button"
                      disabled={assessPagination.page >= assessPagination.totalPages}
                      onClick={() => setAssessPage((p) => Math.min(assessPagination.totalPages, p + 1))}
                      className={`px-2.5 py-1 rounded border disabled:opacity-40 transition font-medium ${
                        isDarkMode
                          ? 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                      }`}
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* =============================================================== */}
          {/* TAB 3: Course-Wise Attendance & Summary Breakdown                */}
          {/* =============================================================== */}
          {activeTab === 'courses' && (
            <div
              className={`rounded-2xl border p-5 sm:p-6 space-y-4 backdrop-blur-xl shadow-xl ${
                isDarkMode
                  ? 'bg-slate-900/80 border-slate-800/80'
                  : 'bg-white border-slate-200'
              }`}
            >
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <BookOpen className="h-4 w-4 text-cyan-400" />
                    Subject-Wise Academic Performance & Compliance
                  </h3>
                  <p className="text-xs text-slate-400">
                    Mandatory university attendance threshold: 75% per registered course.
                  </p>
                </div>
              </div>

              {summary.subjectAttendance && summary.subjectAttendance.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-1">
                  {summary.subjectAttendance.map((item, idx) => {
                    const isMet = item.percentage >= 75;
                    return (
                      <div
                        key={idx}
                        className={`rounded-xl border p-4 space-y-3 transition shadow-md ${
                          isDarkMode
                            ? 'border-slate-800/90 bg-slate-950/60 hover:border-slate-700'
                            : 'border-slate-200 bg-slate-50/50 hover:border-slate-300 hover:bg-white'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <h4 className="font-bold text-xs text-white truncate" title={item.subjectName}>
                              {item.subjectName}
                            </h4>
                            {item.subjectCode && (
                              <span className="text-[10px] text-slate-400 font-mono block">
                                {item.subjectCode}
                              </span>
                            )}
                          </div>
                          <span
                            className={`text-[11px] font-bold px-2 py-0.5 rounded border ${
                              isMet
                                ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                                : 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                            }`}
                          >
                            {item.percentage}%
                          </span>
                        </div>

                        {/* Progress Bar */}
                        <div className="space-y-1">
                          <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all duration-300 ${
                                isMet ? 'bg-emerald-500' : 'bg-amber-500'
                              }`}
                              style={{ width: `${Math.min(item.percentage, 100)}%` }}
                            />
                          </div>
                          <div className="text-[10px] text-slate-400 flex justify-between font-medium">
                            <span>{item.presentSessions} Attended</span>
                            <span>{item.totalSessions} Total Sessions</span>
                          </div>
                        </div>

                        <div className={`pt-1 border-t flex items-center justify-between text-[10px] ${
                          isDarkMode ? 'border-slate-800' : 'border-slate-200'
                        }`}>
                          <span className="text-slate-400">Compliance Status:</span>
                          <span className={`font-semibold ${isMet ? 'text-emerald-400' : 'text-amber-400'}`}>
                            {isMet ? 'Eligible for Examination' : 'Attendance Shortage Warning'}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="py-12 text-center text-xs text-slate-400">
                  No individual course breakdown metrics recorded.
                </div>
              )}
            </div>
          )}

          {/* =============================================================== */}
          {/* TAB 4: Academic Activities & Participation                      */}
          {/* =============================================================== */}
          {activeTab === 'participation' && (
            <div
              className={`rounded-2xl border p-5 sm:p-6 space-y-4 backdrop-blur-xl shadow-xl ${
                isDarkMode
                  ? 'bg-slate-900/80 border-slate-800/80'
                  : 'bg-white border-slate-200'
              }`}
            >
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <Layers className="h-4 w-4 text-purple-400" />
                    Academic Participation & Milestones Ledger
                  </h3>
                  <p className="text-xs text-slate-400">
                    Official record of co-curricular engagements, seminars, and academic contributions.
                  </p>
                </div>
              </div>

              {(() => {
                const participationRecords = (data.records || []).filter((r) => r.type === 'PARTICIPATION');
                if (participationRecords.length === 0) {
                  return (
                    <div className="py-12 text-center text-xs text-slate-400 space-y-2">
                      <Layers className="h-8 w-8 mx-auto text-slate-600" />
                      <p className="font-semibold text-slate-300">No participation activities recorded</p>
                      <p>Institutional participation records and milestone badges will appear here once anchored.</p>
                    </div>
                  );
                }

                return (
                  <div className={`overflow-x-auto rounded-xl border ${
                    isDarkMode ? 'border-slate-800/80' : 'border-slate-200'
                  }`}>
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className={`border-b text-[11px] font-bold uppercase tracking-wider ${
                          isDarkMode
                            ? 'bg-slate-950/70 border-slate-800/80 text-slate-400'
                            : 'bg-slate-50 border-slate-200 text-slate-600'
                        }`}>
                          <th className="py-3 px-3.5">Activity Date</th>
                          <th className="py-3 px-3.5">Engagement Title</th>
                          <th className="py-3 px-3.5">Associated Course</th>
                          <th className="py-3 px-3.5">Score / Status</th>
                          <th className="py-3 px-3.5">Blockchain</th>
                          <th className="py-3 px-3.5 text-right">Verification</th>
                        </tr>
                      </thead>
                      <tbody className={`divide-y ${isDarkMode ? 'divide-slate-800/50' : 'divide-slate-100'}`}>
                        {participationRecords.map((rec, i) => (
                          <tr
                            key={i}
                            className={`transition-colors ${
                              isDarkMode ? 'hover:bg-slate-800/30' : 'hover:bg-slate-50/80'
                            }`}
                          >
                            <td className="py-3 px-3.5 font-semibold whitespace-nowrap">
                              {formatDate(rec.date)}
                            </td>
                            <td className="py-3 px-3.5 font-semibold text-white">
                              {rec.title}
                            </td>
                            <td className="py-3 px-3.5 text-slate-400">
                              {rec.subject}
                            </td>
                            <td className="py-3 px-3.5 whitespace-nowrap">
                              <span className="inline-flex items-center px-2.5 py-0.5 rounded text-[11px] font-bold bg-purple-500/10 text-purple-400 border border-purple-500/20">
                                {rec.status}
                              </span>
                            </td>
                            <td className="py-3 px-3.5 whitespace-nowrap">
                              <span
                                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold border ${
                                  rec.isAnchored
                                    ? 'border-indigo-500/30 bg-indigo-500/10 text-indigo-400'
                                    : 'border-amber-500/30 bg-amber-500/10 text-amber-400'
                                }`}
                              >
                                <ShieldCheck className="h-3 w-3" />
                                {rec.blockchainStatus}
                              </span>
                            </td>
                            <td className="py-3 px-3.5 text-right whitespace-nowrap">
                              {rec.recordPublicId ? (
                                <Link
                                  to={`/verify/academic-record/${encodeURIComponent(rec.recordPublicId)}`}
                                  className="inline-flex items-center rounded-md border border-blue-500/30 bg-blue-500/10 px-2.5 py-1 text-[11px] font-semibold text-blue-400 hover:bg-blue-500/20 transition"
                                >
                                  <ShieldCheck className="h-3 w-3 mr-1 text-blue-400" />
                                  Verify Evidence
                                </Link>
                              ) : (
                                <span className="text-slate-500 text-[10px] font-mono">Ledger Committed</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                );
              })()}
            </div>
          )}

          {/* =============================================================== */}
          {/* TAB 5: Blockchain Verification & Academic Provenance            */}
          {/* =============================================================== */}
          {activeTab === 'provenance' && (
            <div
              className={`rounded-2xl border p-6 sm:p-8 space-y-6 backdrop-blur-xl shadow-xl ${
                isDarkMode
                  ? 'bg-slate-900/80 border-slate-800/80'
                  : 'bg-white border-slate-200'
              }`}
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-cyan-400 bg-cyan-500/10 px-2.5 py-0.5 rounded-full border border-cyan-500/20">
                    Sovereign Provenance
                  </span>
                </div>
                <h3 className={`text-lg font-bold tracking-tight ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>
                  Hyperledger Fabric Blockchain Verification Evidence
                </h3>
                <p className="text-xs text-slate-400 leading-relaxed max-w-3xl">
                  EduTrust utilizes an enterprise consortium blockchain to record cryptographic SHA-256 digests of all student academic activities, attendance sessions, and assessments. This ensures mathematical non-repudiation, tamper-detection, and verified academic provenance.
                </p>
              </div>

              {/* Provenance Specifications Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div className={`p-4 rounded-xl border space-y-1 ${
                  isDarkMode ? 'border-slate-800 bg-slate-950/60' : 'border-slate-200 bg-slate-50'
                }`}>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Consensus Protocol
                  </span>
                  <p className="text-xs font-semibold text-white">
                    Hyperledger Fabric v2.5 (Raft Consensus)
                  </p>
                  <p className="text-[11px] text-slate-400">
                    Crash fault tolerant enterprise distributed ledger
                  </p>
                </div>

                <div className={`p-4 rounded-xl border space-y-1 ${
                  isDarkMode ? 'border-slate-800 bg-slate-950/60' : 'border-slate-200 bg-slate-50'
                }`}>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Channel & Chaincode
                  </span>
                  <p className="text-xs font-mono font-semibold text-cyan-400">
                    edutrust-channel / academic-record-cc
                  </p>
                  <p className="text-[11px] text-slate-400">
                    Multi-institution smart contract validation
                  </p>
                </div>

                <div className={`p-4 rounded-xl border space-y-1 ${
                  isDarkMode ? 'border-slate-800 bg-slate-950/60' : 'border-slate-200 bg-slate-50'
                }`}>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Cryptographic Envelope
                  </span>
                  <p className="text-xs font-mono font-semibold text-emerald-400">
                    SHA-256 Canonical Digest
                  </p>
                  <p className="text-[11px] text-slate-400">
                    Deterministic academic envelope hashing
                  </p>
                </div>

                <div className={`p-4 rounded-xl border space-y-1 ${
                  isDarkMode ? 'border-slate-800 bg-slate-950/60' : 'border-slate-200 bg-slate-50'
                }`}>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Confirmed Anchors
                  </span>
                  <p className="text-xs font-semibold text-emerald-400">
                    {summary.totalVerifiedRecords} of {summary.totalAcademicRecords} Records Committed
                  </p>
                  <p className="text-[11px] text-slate-400">
                    All revisions independently anchored
                  </p>
                </div>

                <div className={`p-4 rounded-xl border space-y-1 sm:col-span-2 ${
                  isDarkMode ? 'border-slate-800 bg-slate-950/60' : 'border-slate-200 bg-slate-50'
                }`}>
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Sample Anchor Transaction Reference
                    </span>
                    {primaryTxId && (
                      <button
                        type="button"
                        onClick={() => handleCopyTxId(primaryTxId)}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-cyan-400 hover:text-cyan-300 transition"
                      >
                        {copiedTxId ? (
                          <>
                            <Check className="h-3 w-3 text-emerald-400" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" />
                            <span>Copy TX ID</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                  <p className={`text-[11px] font-mono p-2 rounded-lg border break-all select-all ${
                    isDarkMode
                      ? 'border-slate-800 bg-slate-900 text-slate-200'
                      : 'border-slate-200 bg-white text-slate-800'
                  }`}>
                    {primaryTxId || 'Simulated Ledger Anchor (Offline Testing Mode)'}
                  </p>
                </div>
              </div>

              {/* Trust & Non-Repudiation Notice */}
              <div className={`rounded-xl border p-4 text-xs space-y-1.5 ${
                isDarkMode
                  ? 'border-blue-500/20 bg-blue-500/5 text-slate-300'
                  : 'border-blue-200 bg-blue-50 text-slate-700'
              }`}>
                <div className="font-bold text-cyan-300 flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-cyan-400" />
                  Independent Verifiability Guarantee
                </div>
                <p className="text-slate-400 leading-relaxed text-[11px]">
                  Employers, accreditors, and partner universities may independently verify the authenticity of any record within this Academic Passport by querying the sovereign transaction envelope. Altering any database entry causes an immediate cryptographic hash mismatch.
                </p>
              </div>
            </div>
          )}
        </section>

        {/* ================================================================= */}
        {/* 6. Official Credential Footer                                     */}
        {/* ================================================================= */}
        <footer className={`pt-6 border-t text-center text-xs space-y-2 ${
          isDarkMode ? 'border-slate-800/80 text-slate-500' : 'border-slate-200 text-slate-500'
        }`}>
          <div className="flex items-center justify-center gap-2">
            <ShieldCheck className="h-4 w-4 text-cyan-400" />
            <span className={`font-bold ${isDarkMode ? 'text-slate-300' : 'text-slate-700'}`}>
              EduTrust Sovereign Academic Verification Network
            </span>
          </div>
          <p className="max-w-2xl mx-auto leading-relaxed text-[11px]">
            This Digital Academic Passport is an official cryptographic verification document. In accordance with student privacy protection standards, private contact coordinates and internal database identifiers are withheld from public disclosure.
          </p>
          <p className="text-[10px] text-slate-600">
            Powered by Hyperledger Fabric · SHA-256 Canonical Revision Registry · © {new Date().getFullYear()} EduTrust. All Rights Reserved.
          </p>
        </footer>
      </div>

      {/* =================================================================== */}
      {/* MODAL 1: Individual Academic Record Details                         */}
      {/* =================================================================== */}
      {detailsItem && (
        <Modal
          isOpen={Boolean(detailsItem)}
          onClose={() => setDetailsItem(null)}
          title={
            detailsItem.recordType === 'ATTENDANCE_RECORD'
              ? 'Attendance Session Verification Details'
              : 'Assessment Result Verification Details'
          }
        >
          <div className="space-y-4 text-xs text-slate-200">
            <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-4 space-y-2.5 backdrop-blur-md">
              <div className="flex justify-between border-b border-slate-800 pb-2">
                <span className="text-slate-400">Record Date</span>
                <strong className="text-white">{formatDate(detailsItem.date)}</strong>
              </div>
              <div className="flex justify-between border-b border-slate-800 pb-2">
                <span className="text-slate-400">Course / Subject</span>
                <strong className="text-white">{detailsItem.subject}</strong>
              </div>
              {detailsItem.subjectCode && (
                <div className="flex justify-between border-b border-slate-800 pb-2">
                  <span className="text-slate-400">Subject Code</span>
                  <strong className="text-white font-mono">{detailsItem.subjectCode}</strong>
                </div>
              )}
              {detailsItem.title && (
                <div className="flex justify-between border-b border-slate-800 pb-2">
                  <span className="text-slate-400">Assessment Name</span>
                  <strong className="text-white">{detailsItem.title}</strong>
                </div>
              )}
              {detailsItem.sessionTopic && (
                <div className="flex justify-between border-b border-slate-800 pb-2">
                  <span className="text-slate-400">Session Topic</span>
                  <strong className="text-white">{detailsItem.sessionTopic}</strong>
                </div>
              )}
              {detailsItem.marks !== undefined && (
                <div className="flex justify-between border-b border-slate-800 pb-2">
                  <span className="text-slate-400">Marks Obtained</span>
                  <strong className="text-emerald-400 font-bold">{detailsItem.marks} / {detailsItem.maxMarks}</strong>
                </div>
              )}
              {detailsItem.grade && (
                <div className="flex justify-between border-b border-slate-800 pb-2">
                  <span className="text-slate-400">Letter Grade</span>
                  <strong className="text-white font-bold">{detailsItem.grade}</strong>
                </div>
              )}
              <div className="flex justify-between border-b border-slate-800 pb-2">
                <span className="text-slate-400">Evaluation / Status</span>
                <strong className="text-white">{detailsItem.status}</strong>
              </div>
              <div className="flex justify-between border-b border-slate-800 pb-2">
                <span className="text-slate-400">Integrity Revision</span>
                <span className="font-mono text-slate-300 font-semibold">Revision {detailsItem.revision}</span>
              </div>
              {detailsItem.recordHash && (
                <div className="border-b border-slate-800 pb-2">
                  <span className="text-slate-400 block mb-1">SHA-256 Record Hash</span>
                  <span className="text-[10px] font-mono text-slate-300 break-all bg-slate-900 p-2 rounded block border border-slate-800">
                    {detailsItem.recordHash}
                  </span>
                </div>
              )}
              <div className="flex justify-between border-b border-slate-800 pb-2">
                <span className="text-slate-400">Blockchain Status</span>
                <strong className={detailsItem.isAnchored ? 'text-indigo-400 font-bold' : 'text-amber-400 font-bold'}>
                  {detailsItem.blockchainStatus}
                </strong>
              </div>
              {detailsItem.transactionId && (
                <div className="border-b border-slate-800 pb-2">
                  <span className="text-slate-400 block mb-1">Fabric Transaction ID</span>
                  <span className="text-[10px] font-mono text-slate-300 break-all bg-slate-900 p-2 rounded block border border-slate-800">
                    {detailsItem.transactionId}
                  </span>
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Link
                to={`/verify/academic-record/${encodeURIComponent(detailsItem.recordPublicId)}`}
                className="inline-flex items-center rounded-xl bg-blue-600 hover:bg-blue-500 px-3.5 py-2 text-xs font-semibold text-white shadow-md shadow-blue-600/20 transition"
              >
                <ShieldCheck className="h-3.5 w-3.5 mr-1" />
                Open Verifier Page
              </Link>
              <button
                type="button"
                onClick={() => setDetailsItem(null)}
                className="rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 px-3.5 py-2 text-xs font-medium text-slate-300 transition"
              >
                Close
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* =================================================================== */}
      {/* MODAL 2: Share Individual Record QR                                 */}
      {/* =================================================================== */}
      {shareItem && (
        <Modal
          isOpen={Boolean(shareItem)}
          onClose={() => setShareItem(null)}
          title="Share Academic Record Verification"
        >
          <div className="space-y-4 text-xs text-slate-200">
            <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-4 space-y-3 text-center backdrop-blur-md">
              {shareLoading ? (
                <div className="py-8">
                  <LoadingSpinner label="Generating record verification QR..." />
                </div>
              ) : shareError ? (
                <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs">
                  {shareError}
                </div>
              ) : shareQr?.qrDataUrl ? (
                <div className="space-y-3">
                  <div className="inline-block p-3 rounded-2xl bg-white shadow-xl shadow-brand-500/10">
                    <img
                      src={shareQr.qrDataUrl}
                      alt="Academic Record Verification QR"
                      className="h-44 w-44 object-contain mx-auto"
                    />
                  </div>
                  <p className="text-[11px] text-slate-400">
                    Scan this QR code with any camera or device to open the independent cryptographic verification page.
                  </p>
                </div>
              ) : null}

              {/* Record Summary */}
              <div className="text-left space-y-1.5 pt-2 border-t border-slate-800 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-400">Record:</span>
                  <strong className="text-white">{shareItem.title || shareItem.subject}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Date:</span>
                  <strong className="text-white">{formatDate(shareItem.date)}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Status:</span>
                  <strong className="text-white">{shareItem.status}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Public Identifier:</span>
                  <span className="font-mono text-[10px] text-slate-400 truncate max-w-[200px]">
                    {shareItem.recordPublicId}
                  </span>
                </div>
              </div>

              {/* Copy Link Input */}
              <div className="pt-2">
                <div className="flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-900 p-2">
                  <input
                    type="text"
                    readOnly
                    value={shareQr?.verificationUrl || shareItem.verificationUrl || ''}
                    className="w-full bg-transparent font-mono text-[11px] text-slate-200 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleCopyRecordLink}
                    className="inline-flex items-center gap-1 rounded-md bg-blue-600 hover:bg-blue-500 px-2.5 py-1 text-xs font-semibold text-white transition shadow-sm"
                  >
                    {shareCopied ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-white" /> Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" /> Copy
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex justify-between items-center pt-2">
              <button
                type="button"
                onClick={handleDownloadQr}
                disabled={!shareQr?.qrDataUrl}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-200 disabled:opacity-40 transition"
              >
                <Download className="h-3.5 w-3.5" />
                Download QR
              </button>
              <button
                type="button"
                onClick={() => setShareItem(null)}
                className="rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 px-3.5 py-2 text-xs font-medium text-slate-300 transition"
              >
                Close
              </button>
            </div>
          </div>
        </Modal>
      )}
    </main>
  );
};
