import React, { useEffect, useState, useMemo } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  BookOpen,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Edit2,
  Eye,
  FileSpreadsheet,
  Filter,
  GraduationCap,
  History,
  Layers,
  Plus,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  TrendingUp,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
  XCircle
} from 'lucide-react';
import api from '../../services/api';
import { Card, MetricCard } from '../../components/common/Card';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { Modal } from '../../components/common/Modal';
import { Toast } from '../../components/common/Toast';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { EmptyState } from '../../components/common/EmptyState';
import { StatusBadge } from '../../components/common/Badge';
import { StudentAcademicHistory } from '../../components/academic/StudentAcademicHistory';

export const SemesterDetails = () => {
  const { semesterId } = useParams();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const activeTab = searchParams.get('tab') || 'overview';
  const setActiveTab = (tab) => {
    setSearchParams({ tab });
  };

  const [details, setDetails] = useState(null);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null);

  // Tab Data States
  const [students, setStudents] = useState([]);
  const [studentsLoading, setStudentsLoading] = useState(false);
  const [studentSearch, setStudentSearch] = useState('');
  const [studentSectionFilter, setStudentSectionFilter] = useState('');
  const [studentStatusFilter, setStudentStatusFilter] = useState('');

  const [sections, setSections] = useState([]);
  const [sectionsLoading, setSectionsLoading] = useState(false);

  const [subjects, setSubjects] = useState([]);
  const [subjectsLoading, setSubjectsLoading] = useState(false);

  const [facultyAssignments, setFacultyAssignments] = useState([]);
  const [facultyLoading, setFacultyLoading] = useState(false);

  const [attendanceData, setAttendanceData] = useState(null);
  const [attendanceLoading, setAttendanceLoading] = useState(false);

  const [assessmentData, setAssessmentData] = useState(null);
  const [assessmentLoading, setAssessmentLoading] = useState(false);

  const [progressionEligibility, setProgressionEligibility] = useState(null);
  const [progressionLoading, setProgressionLoading] = useState(false);
  const [destinationSemesters, setDestinationSemesters] = useState([]);
  const [selectedDestinationSemester, setSelectedDestinationSemester] = useState('');
  const [destinationSections, setDestinationSections] = useState([]);
  const [promotionsPlan, setPromotionsPlan] = useState({});
  const [progressionReport, setProgressionReport] = useState(null);

  // Modals
  const [enrollSingleOpen, setEnrollSingleOpen] = useState(false);
  const [bulkEnrollOpen, setBulkEnrollOpen] = useState(false);
  const [reassignModalOpen, setReassignModalOpen] = useState(false);
  const [statusModalOpen, setStatusModalOpen] = useState(false);
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [addSectionModalOpen, setAddSectionModalOpen] = useState(false);
  const [assignFacultyModalOpen, setAssignFacultyModalOpen] = useState(false);

  // Modal active records & form states
  const [activeEnrollment, setActiveEnrollment] = useState(null);
  const [historyStudentId, setHistoryStudentId] = useState(null);
  const [eligibleStudentsList, setEligibleStudentsList] = useState([]);
  const [allFacultyList, setAllFacultyList] = useState([]);

  // Form inputs
  const [enrollForm, setEnrollForm] = useState({ studentId: '', sectionId: '', rollNumber: '', enrollmentNumber: '' });
  const [bulkForm, setBulkForm] = useState({ sectionId: '', selectedStudentIds: [] });
  const [reassignSectionId, setReassignSectionId] = useState('');
  const [statusForm, setStatusForm] = useState({ status: 'ACTIVE', note: '' });
  const [sectionForm, setSectionForm] = useState({ name: '', code: '', capacity: 60 });
  const [facultyForm, setFacultyForm] = useState({ facultyId: '', sectionId: '', subjectId: '', teachingHours: 4 });
  const [submitting, setSubmitting] = useState(false);

  const fetchSemesterDetails = async () => {
    try {
      setLoading(true);
      const res = await api.get(`/semesters/${semesterId}/details`);
      setDetails(res.data.data);
    } catch (err) {
      setToast({ type: 'error', message: err.response?.data?.message || 'Failed to load semester details' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (semesterId) {
      fetchSemesterDetails();
    }
  }, [semesterId]);

  // Load Tab-specific data on tab switch
  useEffect(() => {
    if (!semesterId) return;

    if (activeTab === 'students') {
      fetchStudentsRoster();
    } else if (activeTab === 'sections') {
      fetchSections();
    } else if (activeTab === 'subjects') {
      fetchSubjects();
    } else if (activeTab === 'faculty') {
      fetchFaculty();
    } else if (activeTab === 'attendance') {
      fetchAttendanceAnalytics();
    } else if (activeTab === 'assessments') {
      fetchAssessmentAnalytics();
    } else if (activeTab === 'progression') {
      fetchProgressionData();
    }
  }, [activeTab, semesterId, studentSearch, studentSectionFilter, studentStatusFilter]);

  const fetchStudentsRoster = async () => {
    try {
      setStudentsLoading(true);
      const res = await api.get(`/semesters/${semesterId}/students`, {
        params: {
          search: studentSearch || undefined,
          sectionId: studentSectionFilter || undefined,
          status: studentStatusFilter || undefined,
          limit: 100
        }
      });
      setStudents(res.data.data || []);
    } catch (err) {
      setToast({ type: 'error', message: 'Unable to load student roster' });
    } finally {
      setStudentsLoading(false);
    }
  };

  const fetchSections = async () => {
    try {
      setSectionsLoading(true);
      const res = await api.get(`/semesters/${semesterId}/sections`);
      setSections(res.data.data || []);
    } catch (err) {
      setToast({ type: 'error', message: 'Unable to load sections' });
    } finally {
      setSectionsLoading(false);
    }
  };

  const fetchSubjects = async () => {
    try {
      setSubjectsLoading(true);
      const res = await api.get(`/semesters/${semesterId}/subjects`);
      setSubjects(res.data.data || []);
    } catch (err) {
      setToast({ type: 'error', message: 'Unable to load subjects' });
    } finally {
      setSubjectsLoading(false);
    }
  };

  const fetchFaculty = async () => {
    try {
      setFacultyLoading(true);
      const res = await api.get(`/semesters/${semesterId}/faculty-assignments`);
      setFacultyAssignments(res.data.data || []);
    } catch (err) {
      setToast({ type: 'error', message: 'Unable to load faculty assignments' });
    } finally {
      setFacultyLoading(false);
    }
  };

  const fetchAttendanceAnalytics = async () => {
    try {
      setAttendanceLoading(true);
      const res = await api.get(`/semesters/${semesterId}/analytics/attendance`);
      setAttendanceData(res.data.data);
    } catch (err) {
      setToast({ type: 'error', message: 'Unable to load attendance analytics' });
    } finally {
      setAttendanceLoading(false);
    }
  };

  const fetchAssessmentAnalytics = async () => {
    try {
      setAssessmentLoading(true);
      const res = await api.get(`/semesters/${semesterId}/analytics/assessments`);
      setAssessmentData(res.data.data);
    } catch (err) {
      setToast({ type: 'error', message: 'Unable to load assessment analytics' });
    } finally {
      setAssessmentLoading(false);
    }
  };

  const fetchProgressionData = async () => {
    try {
      setProgressionLoading(true);
      const [eligRes, allSemRes] = await Promise.all([
        api.get(`/semesters/${semesterId}/progression/eligible`),
        api.get('/semesters', { params: { limit: 100 } })
      ]);
      setProgressionEligibility(eligRes.data.data);

      // Filter destination semesters from same program
      const currentProgId = details?.semester?.programId?._id || details?.semester?.programId;
      const potentialDests = (allSemRes.data.data || []).filter(s => {
        const pId = s.programId?._id || s.programId;
        return pId?.toString() === currentProgId?.toString() && s._id !== semesterId;
      });
      setDestinationSemesters(potentialDests);

      // Auto-select next semester if available
      const nextSem = potentialDests.find(s => s.semesterNumber === (details?.semester?.semesterNumber || 0) + 1);
      if (nextSem) {
        setSelectedDestinationSemester(nextSem._id);
        loadDestinationSections(nextSem._id);
      }

      // Initialize default promotions plan based on recommendations
      const initialPlan = {};
      (eligRes.data.data?.students || []).forEach(s => {
        initialPlan[s.enrollmentId] = {
          outcome: s.recommendedOutcome,
          destinationSectionId: ''
        };
      });
      setPromotionsPlan(initialPlan);
    } catch (err) {
      setToast({ type: 'error', message: 'Unable to evaluate progression eligibility' });
    } finally {
      setProgressionLoading(false);
    }
  };

  const loadDestinationSections = async (destSemId) => {
    try {
      const res = await api.get(`/semesters/${destSemId}/sections`);
      setDestinationSections(res.data.data || []);
    } catch (err) {
      console.error('Failed to load destination sections', err);
    }
  };

  // Helper to load all active students in institution for enrollment modals
  const loadEligibleStudents = async () => {
    try {
      const res = await api.get('/users', {
        params: { role: 'STUDENT', status: 'ACTIVE', limit: 200 }
      });
      const allStudents = res.data.data?.users || [];
      // Filter out students already enrolled in this semester
      const enrolledStudentIds = new Set(students.map(s => s.studentId?._id || s.studentId));
      setEligibleStudentsList(allStudents.filter(s => !enrolledStudentIds.has(s._id)));
    } catch (err) {
      console.error('Failed to load students list', err);
    }
  };

  const loadAllFaculty = async () => {
    try {
      const res = await api.get('/users', {
        params: { role: 'FACULTY', status: 'ACTIVE', limit: 100 }
      });
      setAllFacultyList(res.data.data?.users || []);
    } catch (err) {
      console.error('Failed to load faculty list', err);
    }
  };

  // Handlers for Modals
  const openSingleEnrollModal = async () => {
    await Promise.all([fetchSections(), loadEligibleStudents()]);
    setEnrollForm({ studentId: '', sectionId: sections[0]?._id || '', rollNumber: '', enrollmentNumber: '' });
    setEnrollSingleOpen(true);
  };

  const handleEnrollSingle = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post(`/semesters/${semesterId}/enroll`, enrollForm);
      setToast({ type: 'success', message: 'Student enrolled in semester successfully' });
      setEnrollSingleOpen(false);
      await Promise.all([fetchStudentsRoster(), fetchSemesterDetails()]);
    } catch (err) {
      setToast({ type: 'error', message: err.response?.data?.message || 'Failed to enroll student' });
    } finally {
      setSubmitting(false);
    }
  };

  const openBulkEnrollModal = async () => {
    await Promise.all([fetchSections(), loadEligibleStudents()]);
    setBulkForm({ sectionId: sections[0]?._id || '', selectedStudentIds: [] });
    setBulkEnrollOpen(true);
  };

  const handleBulkEnroll = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const studentsPayload = bulkForm.selectedStudentIds.map(id => ({ studentId: id }));
      const res = await api.post(`/semesters/${semesterId}/bulk-enroll`, {
        sectionId: bulkForm.sectionId,
        students: studentsPayload
      });
      setToast({
        type: 'success',
        message: `Bulk enrollment complete: ${res.data.summary.enrolledCount} enrolled, ${res.data.summary.failedCount} failed`
      });
      setBulkEnrollOpen(false);
      await Promise.all([fetchStudentsRoster(), fetchSemesterDetails()]);
    } catch (err) {
      setToast({ type: 'error', message: err.response?.data?.message || 'Failed to execute bulk enrollment' });
    } finally {
      setSubmitting(false);
    }
  };

  const openReassignModal = async (enrollment) => {
    setActiveEnrollment(enrollment);
    await fetchSections();
    setReassignSectionId(enrollment.sectionId?._id || '');
    setReassignModalOpen(true);
  };

  const handleReassignSection = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.patch(`/student-enrollments/${activeEnrollment._id}/section`, {
        targetSectionId: reassignSectionId
      });
      setToast({ type: 'success', message: 'Student moved to new section successfully' });
      setReassignModalOpen(false);
      await fetchStudentsRoster();
    } catch (err) {
      setToast({ type: 'error', message: err.response?.data?.message || 'Failed to reassign section' });
    } finally {
      setSubmitting(false);
    }
  };

  const openStatusModal = (enrollment) => {
    setActiveEnrollment(enrollment);
    setStatusForm({ status: enrollment.status, note: enrollment.progressionNote || '' });
    setStatusModalOpen(true);
  };

  const handleUpdateStatus = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.patch(`/student-enrollments/${activeEnrollment._id}/status`, statusForm);
      setToast({ type: 'success', message: `Status updated to ${statusForm.status}` });
      setStatusModalOpen(false);
      await fetchStudentsRoster();
    } catch (err) {
      setToast({ type: 'error', message: err.response?.data?.message || 'Failed to update status' });
    } finally {
      setSubmitting(false);
    }
  };

  const openStudentHistory = (studentId) => {
    setHistoryStudentId(studentId);
    setHistoryModalOpen(true);
  };

  const handleAddSection = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post('/sections', {
        name: sectionForm.name.trim(),
        code: sectionForm.code.trim().toUpperCase(),
        capacity: Number(sectionForm.capacity),
        semesterId,
        programId: details?.semester?.programId?._id || details?.semester?.programId,
        academicYearId: details?.semester?.academicYearId?._id || details?.semester?.academicYearId
      });
      setToast({ type: 'success', message: 'Section created successfully' });
      setAddSectionModalOpen(false);
      setSectionForm({ name: '', code: '', capacity: 60 });
      await Promise.all([fetchSections(), fetchSemesterDetails()]);
    } catch (err) {
      setToast({ type: 'error', message: err.response?.data?.message || 'Failed to create section' });
    } finally {
      setSubmitting(false);
    }
  };

  const openAssignFacultyModal = async () => {
    await Promise.all([fetchSections(), fetchSubjects(), loadAllFaculty()]);
    setFacultyForm({
      facultyId: allFacultyList[0]?._id || '',
      sectionId: sections[0]?._id || '',
      subjectId: subjects[0]?._id || '',
      teachingHours: 4
    });
    setAssignFacultyModalOpen(true);
  };

  const handleAssignFaculty = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post(`/semesters/${semesterId}/faculty-assignments`, facultyForm);
      setToast({ type: 'success', message: 'Faculty assigned to semester successfully' });
      setAssignFacultyModalOpen(false);
      await fetchFaculty();
    } catch (err) {
      setToast({ type: 'error', message: err.response?.data?.message || 'Failed to assign faculty' });
    } finally {
      setSubmitting(false);
    }
  };

  // Progression Execution
  const handleExecuteProgression = async () => {
    if (!selectedDestinationSemester) {
      setToast({ type: 'error', message: 'Please select a destination semester' });
      return;
    }

    setSubmitting(true);
    try {
      const promotionsPayload = (progressionEligibility?.students || []).map(s => {
        const plan = promotionsPlan[s.enrollmentId] || { outcome: s.recommendedOutcome };
        return {
          enrollmentId: s.enrollmentId,
          studentId: s.studentId,
          outcome: plan.outcome,
          destinationSectionId: plan.destinationSectionId || destinationSections[0]?._id,
          rollNumber: s.rollNumber,
          enrollmentNumber: s.enrollmentNumber
        };
      });

      const res = await api.post(`/semesters/${semesterId}/progression/promote`, {
        destinationSemesterId: selectedDestinationSemester,
        promotions: promotionsPayload
      });

      setProgressionReport(res.data.report);
      setToast({
        type: 'success',
        message: `Academic progression complete: ${res.data.report.promotedCount} promoted, ${res.data.report.detainedCount} detained, ${res.data.report.failedCount} failed`
      });
      await fetchProgressionData();
    } catch (err) {
      setToast({ type: 'error', message: err.response?.data?.message || 'Failed to execute progression' });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading semester workspace..." />;
  if (!details) return <EmptyState title="Semester not found" description="The requested semester does not exist or access was denied." />;

  const { semester, metrics } = details;
  const program = semester.programId || {};
  const academicYear = semester.academicYearId || {};

  const tabs = [
    { id: 'overview', label: 'Overview', icon: ClipboardList },
    { id: 'students', label: `Students (${metrics?.totalStudents || 0})`, icon: GraduationCap },
    { id: 'sections', label: `Sections (${metrics?.totalSections || 0})`, icon: Building2 },
    { id: 'subjects', label: `Subjects (${metrics?.totalSubjects || 0})`, icon: BookOpen },
    { id: 'faculty', label: `Faculty (${metrics?.totalFaculty || 0})`, icon: Users },
    { id: 'attendance', label: 'Attendance', icon: CheckCircle2 },
    { id: 'assessments', label: 'Assessments & Results', icon: Award },
    { id: 'progression', label: 'Academic Progression', icon: TrendingUp }
  ];

  return (
    <div className="space-y-6">
      {toast && <Toast type={toast.type} message={toast.message} onClose={() => setToast(null)} />}

      {/* Top Breadcrumb & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-5">
        <div>
          <button
            onClick={() => navigate('/admin/semesters')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-400 hover:text-brand-300 transition-colors mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Semesters
          </button>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-black text-slate-100 flex items-center gap-2">
              <ClipboardList className="w-6 h-6 text-brand-400" />
              {semester.name}
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-semibold bg-brand-950 border border-brand-800/50 text-brand-300">
              Term {semester.semesterNumber}
            </span>
            <StatusBadge status={semester.status} />
          </div>
          <p className="text-xs text-slate-400 mt-1">
            {program.name || 'Program'} ({program.code || ''}) &bull; {academicYear.name || 'Academic Year'} &bull;{' '}
            {semester.startDate ? new Date(semester.startDate).toLocaleDateString() : 'TBD'} &rarr;{' '}
            {semester.endDate ? new Date(semester.endDate).toLocaleDateString() : 'TBD'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" onClick={openSingleEnrollModal}>
            <UserPlus className="w-4 h-4 mr-1.5" />
            Enroll Student
          </Button>
          <Button variant="primary" size="sm" onClick={() => setActiveTab('progression')}>
            <TrendingUp className="w-4 h-4 mr-1.5" />
            Promote / Progression
          </Button>
        </div>
      </div>

      {/* Navigation Tab Bar */}
      <div className="flex overflow-x-auto border-b border-slate-800 gap-1 pb-px scrollbar-none">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-t-lg transition-colors whitespace-nowrap border-b-2 ${
                isActive
                  ? 'border-brand-500 text-brand-400 bg-slate-900/80'
                  : 'border-transparent text-slate-400 hover:text-slate-200 hover:bg-slate-900/40'
              }`}
            >
              <Icon className="w-4 h-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* ========================================================================= */}
      {/* TAB 1: OVERVIEW */}
      {/* ========================================================================= */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {/* Key Metrics Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
            <MetricCard
              title="Enrolled Students"
              value={metrics?.totalStudents || 0}
              icon={GraduationCap}
              color="blue"
            />
            <MetricCard
              title="Active Sections"
              value={metrics?.totalSections || 0}
              icon={Building2}
              color="purple"
            />
            <MetricCard
              title="Assigned Faculty"
              value={metrics?.totalFaculty || 0}
              icon={Users}
              color="emerald"
            />
            <MetricCard
              title="Mapped Subjects"
              value={metrics?.totalSubjects || 0}
              icon={BookOpen}
              color="amber"
            />
            <MetricCard
              title="Overall Attendance"
              value={`${metrics?.attendanceStats?.percentage || 0}%`}
              icon={CheckCircle2}
              color="blue"
            />
            <MetricCard
              title="Assessment Avg"
              value={`${metrics?.assessmentStats?.averagePercentage || 0}%`}
              icon={Award}
              color="purple"
            />
          </div>

          {/* Academic Term Configuration & Quick Links */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card className="space-y-4">
              <h2 className="text-base font-bold text-slate-100 flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-brand-400" />
                Curriculum & Program Scope
              </h2>
              <div className="divide-y divide-slate-800 text-xs">
                <div className="py-2.5 flex justify-between">
                  <span className="text-slate-400">Academic Program</span>
                  <span className="text-slate-200 font-semibold">{program.name} ({program.code})</span>
                </div>
                <div className="py-2.5 flex justify-between">
                  <span className="text-slate-400">Degree Type</span>
                  <span className="text-slate-200 font-mono">{program.degreeType || 'Undergraduate'}</span>
                </div>
                <div className="py-2.5 flex justify-between">
                  <span className="text-slate-400">Department</span>
                  <span className="text-slate-200">{program.departmentId?.name || 'General Studies'}</span>
                </div>
                <div className="py-2.5 flex justify-between">
                  <span className="text-slate-400">Academic Year</span>
                  <span className="text-slate-200">{academicYear.name}</span>
                </div>
                <div className="py-2.5 flex justify-between">
                  <span className="text-slate-400">Progression Term</span>
                  <span className="text-brand-300 font-bold font-mono">Semester {semester.semesterNumber}</span>
                </div>
                <div className="py-2.5 flex justify-between">
                  <span className="text-slate-400">Configured Duration</span>
                  <span className="text-slate-300 font-mono">
                    {semester.startDate ? new Date(semester.startDate).toLocaleDateString() : 'TBD'} &rarr;{' '}
                    {semester.endDate ? new Date(semester.endDate).toLocaleDateString() : 'TBD'}
                  </span>
                </div>
              </div>
            </Card>

            <Card className="space-y-4">
              <h2 className="text-base font-bold text-slate-100 flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-emerald-400" />
                Academic Term Quick Actions
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <button
                  onClick={openSingleEnrollModal}
                  className="p-3 rounded-xl bg-slate-900/90 border border-slate-800 hover:border-brand-500 text-left transition-colors flex items-start gap-3"
                >
                  <UserPlus className="w-5 h-5 text-brand-400 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-bold text-slate-200">Enroll Existing Student</div>
                    <div className="text-slate-400 text-[11px] mt-0.5">Assign registered student to section</div>
                  </div>
                </button>

                <button
                  onClick={openBulkEnrollModal}
                  className="p-3 rounded-xl bg-slate-900/90 border border-slate-800 hover:border-purple-500 text-left transition-colors flex items-start gap-3"
                >
                  <Users className="w-5 h-5 text-purple-400 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-bold text-slate-200">Bulk Enroll Students</div>
                    <div className="text-slate-400 text-[11px] mt-0.5">Enroll multiple students into section</div>
                  </div>
                </button>

                <button
                  onClick={() => setAddSectionModalOpen(true)}
                  className="p-3 rounded-xl bg-slate-900/90 border border-slate-800 hover:border-amber-500 text-left transition-colors flex items-start gap-3"
                >
                  <Building2 className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-bold text-slate-200">Create Section</div>
                    <div className="text-slate-400 text-[11px] mt-0.5">Configure section code and capacity</div>
                  </div>
                </button>

                <button
                  onClick={openAssignFacultyModal}
                  className="p-3 rounded-xl bg-slate-900/90 border border-slate-800 hover:border-emerald-500 text-left transition-colors flex items-start gap-3"
                >
                  <Users className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-bold text-slate-200">Assign Faculty</div>
                    <div className="text-slate-400 text-[11px] mt-0.5">Map faculty to section and subject</div>
                  </div>
                </button>
              </div>
            </Card>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: STUDENTS (SEMESTER ROSTER) */}
      {/* ========================================================================= */}
      {activeTab === 'students' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-slate-100 flex items-center gap-2">
                <GraduationCap className="w-5 h-5 text-brand-400" />
                Semester Student Roster
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Active and historical enrollments belonging to this academic semester
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="secondary" size="sm" onClick={openBulkEnrollModal}>
                <Users className="w-3.5 h-3.5 mr-1.5" />
                Bulk Enroll
              </Button>
              <Button variant="primary" size="sm" onClick={openSingleEnrollModal}>
                <UserPlus className="w-3.5 h-3.5 mr-1.5" />
                Enroll Student
              </Button>
            </div>
          </div>

          {/* Filter Bar */}
          <Card className="p-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Input
                placeholder="Search by student name, roll number, registration number..."
                icon={Search}
                value={studentSearch}
                onChange={(e) => setStudentSearch(e.target.value)}
              />
              <select
                className="block w-full rounded-lg bg-slate-900/90 border border-slate-800 px-3.5 py-2 text-sm text-slate-100 focus:outline-none focus:border-brand-500"
                value={studentSectionFilter}
                onChange={(e) => setStudentSectionFilter(e.target.value)}
              >
                <option value="">All Sections</option>
                {sections.map((sec) => (
                  <option key={sec._id} value={sec._id}>
                    Section {sec.name} ({sec.code})
                  </option>
                ))}
              </select>
              <select
                className="block w-full rounded-lg bg-slate-900/90 border border-slate-800 px-3.5 py-2 text-sm text-slate-100 focus:outline-none focus:border-brand-500"
                value={studentStatusFilter}
                onChange={(e) => setStudentStatusFilter(e.target.value)}
              >
                <option value="">All Enrollment Statuses</option>
                <option value="ACTIVE">ACTIVE</option>
                <option value="PROMOTED">PROMOTED</option>
                <option value="COMPLETED">COMPLETED</option>
                <option value="DETAINED">DETAINED</option>
                <option value="FAILED">FAILED</option>
                <option value="WITHDRAWN">WITHDRAWN</option>
                <option value="INACTIVE">INACTIVE</option>
              </select>
            </div>
          </Card>

          {/* Roster Table */}
          {studentsLoading ? (
            <LoadingSpinner label="Loading student roster..." />
          ) : students.length === 0 ? (
            <EmptyState
              title="No students enrolled"
              description="Enroll students into this semester using the Add Existing Student or Bulk Enroll workflow."
            />
          ) : (
            <Card className="overflow-x-auto p-0">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-800 text-xs uppercase text-slate-400 bg-slate-900/60">
                  <tr>
                    <th className="px-5 py-4">Student</th>
                    <th className="px-5 py-4">Roll / Enr #</th>
                    <th className="px-5 py-4">Section</th>
                    <th className="px-5 py-4 text-center">Attendance %</th>
                    <th className="px-5 py-4 text-center">Assessment Avg</th>
                    <th className="px-5 py-4">Status</th>
                    <th className="px-5 py-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 text-slate-300">
                  {students.map((e) => {
                    const student = e.studentId || {};
                    const sec = e.sectionId || {};
                    const att = e.attendancePercentage;
                    const ass = e.assessmentAverage;

                    return (
                      <tr key={e._id} className="hover:bg-slate-800/30 transition-colors">
                        <td className="px-5 py-4">
                          <div className="font-semibold text-slate-100">{student.fullName || 'Student'}</div>
                          <div className="text-xs text-slate-400 font-mono mt-0.5">{student.email}</div>
                          {student.registrationNumber && (
                            <div className="text-[11px] text-brand-300 font-mono mt-0.5">
                              Reg: {student.registrationNumber}
                            </div>
                          )}
                        </td>

                        <td className="px-5 py-4 font-mono text-xs">
                          <div className="text-slate-200">Roll: {e.rollNumber}</div>
                          <div className="text-slate-400">Enr: {e.enrollmentNumber}</div>
                        </td>

                        <td className="px-5 py-4">
                          <span className="px-2 py-1 rounded bg-slate-800 font-mono text-xs text-slate-200">
                            {sec.name} ({sec.code})
                          </span>
                        </td>

                        <td className="px-5 py-4 text-center">
                          {att !== null && att !== undefined ? (
                            <span
                              className={`px-2 py-0.5 rounded text-xs font-bold ${
                                att >= 75
                                  ? 'bg-emerald-950/70 border border-emerald-800/40 text-emerald-300'
                                  : 'bg-rose-950/70 border border-rose-800/40 text-rose-300'
                              }`}
                            >
                              {att}%
                            </span>
                          ) : (
                            <span className="text-xs text-slate-500">-</span>
                          )}
                        </td>

                        <td className="px-5 py-4 text-center">
                          {ass !== null && ass !== undefined ? (
                            <span
                              className={`px-2 py-0.5 rounded text-xs font-bold ${
                                ass >= 50
                                  ? 'bg-blue-950/70 border border-blue-800/40 text-blue-300'
                                  : 'bg-amber-950/70 border border-amber-800/40 text-amber-300'
                              }`}
                            >
                              {ass}%
                            </span>
                          ) : (
                            <span className="text-xs text-slate-500">-</span>
                          )}
                        </td>

                        <td className="px-5 py-4">
                          <StatusBadge status={e.status} />
                        </td>

                        <td className="px-5 py-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => openStudentHistory(student._id)}
                              title="View Multi-Semester History"
                              className="px-2 py-1 rounded bg-slate-800/60 hover:bg-slate-800 text-xs text-slate-300 flex items-center gap-1"
                            >
                              <History className="w-3.5 h-3.5" />
                              History
                            </button>
                            <button
                              onClick={() => openReassignModal(e)}
                              title="Change Section"
                              className="px-2 py-1 rounded bg-slate-800/60 hover:bg-slate-800 text-xs text-brand-300"
                            >
                              Move Section
                            </button>
                            <button
                              onClick={() => openStatusModal(e)}
                              title="Update Status"
                              className="px-2 py-1 rounded bg-slate-800/60 hover:bg-slate-800 text-xs text-slate-400 hover:text-slate-200"
                            >
                              Status
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </Card>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 3: SECTIONS */}
      {/* ========================================================================= */}
      {activeTab === 'sections' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-slate-100 flex items-center gap-2">
                <Building2 className="w-5 h-5 text-brand-400" />
                Semester Sections & Capacity
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Configured sections, active enrollment limits and available seats
              </p>
            </div>
            <Button variant="primary" size="sm" onClick={() => setAddSectionModalOpen(true)}>
              <Plus className="w-4 h-4 mr-1.5" />
              Add Section
            </Button>
          </div>

          {sectionsLoading ? (
            <LoadingSpinner label="Loading sections..." />
          ) : sections.length === 0 ? (
            <EmptyState
              title="No sections configured"
              description="Create sections for this semester to allow student enrollments."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {sections.map((sec) => {
                const enrolled = sec.enrolledCount || 0;
                const capacity = sec.capacity || 0;
                const pct = capacity > 0 ? Math.min(Math.round((enrolled / capacity) * 100), 100) : 0;
                const available = Math.max(capacity - enrolled, 0);

                return (
                  <Card key={sec._id} className="p-5 space-y-4">
                    <div className="flex items-start justify-between">
                      <div>
                        <h3 className="text-base font-bold text-slate-100">{sec.name}</h3>
                        <span className="text-xs font-mono text-brand-300 font-semibold">{sec.code}</span>
                      </div>
                      <StatusBadge status={sec.status} />
                    </div>

                    <div className="space-y-2">
                      <div className="flex justify-between text-xs">
                        <span className="text-slate-400">Enrollment Utilization</span>
                        <span className="text-slate-200 font-semibold font-mono">
                          {enrolled} / {capacity} ({pct}%)
                        </span>
                      </div>
                      <div className="w-full bg-slate-800 rounded-full h-2 overflow-hidden">
                        <div
                          className={`h-2 rounded-full transition-all ${
                            pct >= 90 ? 'bg-rose-500' : pct >= 70 ? 'bg-amber-500' : 'bg-brand-500'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs border-t border-slate-800/80 pt-3">
                      <div>
                        <span className="text-slate-400 block">Available Spots</span>
                        <span className="text-emerald-400 font-bold font-mono text-sm">{available} spots</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block">Assigned Faculty</span>
                        <span className="text-slate-200 font-semibold text-sm">{sec.facultyCount || 0}</span>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 4: SUBJECTS */}
      {/* ========================================================================= */}
      {activeTab === 'subjects' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-slate-100 flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-brand-400" />
                Curriculum Subjects
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Subjects mapped to this academic semester curriculum
              </p>
            </div>
          </div>

          {subjectsLoading ? (
            <LoadingSpinner label="Loading subjects..." />
          ) : subjects.length === 0 ? (
            <EmptyState
              title="No subjects mapped"
              description="No subjects have been mapped to this program semester yet."
            />
          ) : (
            <Card className="overflow-x-auto p-0">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-800 text-xs uppercase text-slate-400 bg-slate-900/60">
                  <tr>
                    <th className="px-5 py-4">Subject Name</th>
                    <th className="px-5 py-4">Course Code</th>
                    <th className="px-5 py-4">Credits</th>
                    <th className="px-5 py-4">Course Type</th>
                    <th className="px-5 py-4">Assigned Faculty</th>
                    <th className="px-5 py-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 text-slate-300">
                  {subjects.map((sub) => (
                    <tr key={sub._id} className="hover:bg-slate-800/30 transition-colors">
                      <td className="px-5 py-4 font-semibold text-slate-100">{sub.name}</td>
                      <td className="px-5 py-4 font-mono text-brand-300 font-medium text-xs">{sub.code}</td>
                      <td className="px-5 py-4 font-mono text-xs">{sub.credits} Credits</td>
                      <td className="px-5 py-4">
                        <span className="px-2 py-0.5 rounded bg-slate-800 text-xs font-mono text-slate-300">
                          {sub.type}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-xs">
                        {sub.assignments && sub.assignments.length > 0 ? (
                          <div className="space-y-1">
                            {sub.assignments.map((a) => (
                              <div key={a._id} className="text-slate-300">
                                {a.facultyId?.fullName} &bull;{' '}
                                <span className="text-brand-300">Section {a.sectionId?.code}</span>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <span className="text-slate-500 italic">No faculty assigned</span>
                        )}
                      </td>
                      <td className="px-5 py-4">
                        <StatusBadge status={sub.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 5: FACULTY */}
      {/* ========================================================================= */}
      {activeTab === 'faculty' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-slate-100 flex items-center gap-2">
                <Users className="w-5 h-5 text-brand-400" />
                Faculty Teaching Assignments
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Authorized faculty members teaching sections in this semester
              </p>
            </div>
            <Button variant="primary" size="sm" onClick={openAssignFacultyModal}>
              <Plus className="w-4 h-4 mr-1.5" />
              Assign Faculty
            </Button>
          </div>

          {facultyLoading ? (
            <LoadingSpinner label="Loading faculty assignments..." />
          ) : facultyAssignments.length === 0 ? (
            <EmptyState
              title="No faculty assignments"
              description="Assign faculty members to sections and subjects in this semester."
            />
          ) : (
            <Card className="overflow-x-auto p-0">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-800 text-xs uppercase text-slate-400 bg-slate-900/60">
                  <tr>
                    <th className="px-5 py-4">Faculty Member</th>
                    <th className="px-5 py-4">Subject</th>
                    <th className="px-5 py-4">Section</th>
                    <th className="px-5 py-4">Teaching Hours</th>
                    <th className="px-5 py-4">Assignment Type</th>
                    <th className="px-5 py-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 text-slate-300">
                  {facultyAssignments.map((a) => (
                    <tr key={a._id} className="hover:bg-slate-800/30 transition-colors">
                      <td className="px-5 py-4">
                        <div className="font-semibold text-slate-100">{a.facultyId?.fullName}</div>
                        <div className="text-xs text-slate-400 font-mono">{a.facultyId?.email}</div>
                      </td>
                      <td className="px-5 py-4">
                        <div className="text-slate-200 font-medium">{a.subjectName}</div>
                        <div className="text-xs text-brand-300 font-mono">{a.subjectCode}</div>
                      </td>
                      <td className="px-5 py-4">
                        <span className="px-2 py-1 rounded bg-slate-800 font-mono text-xs text-slate-200">
                          {a.sectionId?.name} ({a.sectionId?.code})
                        </span>
                      </td>
                      <td className="px-5 py-4 font-mono text-xs">{a.teachingHours || 0} hrs/week</td>
                      <td className="px-5 py-4 text-xs font-mono text-slate-400">{a.assignmentType}</td>
                      <td className="px-5 py-4">
                        <StatusBadge status={a.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 6: ATTENDANCE ANALYTICS */}
      {/* ========================================================================= */}
      {activeTab === 'attendance' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-slate-100 flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-brand-400" />
                Semester Attendance Analytics
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Section-wise breakdown and attendance records for this semester
              </p>
            </div>
          </div>

          {attendanceLoading ? (
            <LoadingSpinner label="Loading attendance analytics..." />
          ) : !attendanceData ? (
            <EmptyState
              title="Attendance records unavailable"
              description="No attendance data is available for this semester."
            />
          ) : (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <MetricCard
                  title="Total Sessions Conducted"
                  value={attendanceData.totalSessions || 0}
                  icon={Calendar}
                  color="blue"
                />
                <MetricCard
                  title="Active Sections"
                  value={attendanceData.sectionBreakdown?.length || 0}
                  icon={Building2}
                  color="purple"
                />
                <MetricCard
                  title="Overall Attendance Rate"
                  value={`${metrics?.attendanceStats?.percentage || 0}%`}
                  icon={CheckCircle2}
                  color="emerald"
                />
              </div>

              {/* Section Breakdown */}
              <Card className="overflow-x-auto p-0">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-800 text-xs uppercase text-slate-400 bg-slate-900/60">
                    <tr>
                      <th className="px-5 py-4">Section</th>
                      <th className="px-5 py-4">Capacity</th>
                      <th className="px-5 py-4 text-center">Marked Sessions</th>
                      <th className="px-5 py-4 text-center">Present</th>
                      <th className="px-5 py-4 text-center">Absent</th>
                      <th className="px-5 py-4 text-center">Attendance %</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60 text-slate-300">
                    {(attendanceData.sectionBreakdown || []).map((sec) => (
                      <tr key={sec.sectionId} className="hover:bg-slate-800/30 transition-colors">
                        <td className="px-5 py-4 font-semibold text-slate-100">
                          {sec.sectionName} ({sec.sectionCode})
                        </td>
                        <td className="px-5 py-4 font-mono text-xs">{sec.capacity} seats</td>
                        <td className="px-5 py-4 text-center font-mono text-xs">{sec.totalAttendanceMarked}</td>
                        <td className="px-5 py-4 text-center text-emerald-400 font-mono text-xs">{sec.present}</td>
                        <td className="px-5 py-4 text-center text-rose-400 font-mono text-xs">{sec.absent}</td>
                        <td className="px-5 py-4 text-center">
                          <span
                            className={`px-2.5 py-0.5 rounded text-xs font-bold ${
                              sec.attendancePercentage >= 75
                                ? 'bg-emerald-950/70 border border-emerald-800/40 text-emerald-300'
                                : 'bg-rose-950/70 border border-rose-800/40 text-rose-300'
                            }`}
                          >
                            {sec.attendancePercentage}%
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Card>
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 7: ASSESSMENTS & RESULTS */}
      {/* ========================================================================= */}
      {activeTab === 'assessments' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-slate-100 flex items-center gap-2">
                <Award className="w-5 h-5 text-brand-400" />
                Semester Assessments & Results
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Evaluation assessments, class averages and published marks
              </p>
            </div>
          </div>

          {assessmentLoading ? (
            <LoadingSpinner label="Loading assessment analytics..." />
          ) : !assessmentData || (assessmentData.assessments || []).length === 0 ? (
            <EmptyState
              title="No assessments conducted"
              description="No assessments or examinations have been scheduled for this semester."
            />
          ) : (
            <Card className="overflow-x-auto p-0">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-800 text-xs uppercase text-slate-400 bg-slate-900/60">
                  <tr>
                    <th className="px-5 py-4">Assessment Title</th>
                    <th className="px-5 py-4">Subject & Section</th>
                    <th className="px-5 py-4">Faculty</th>
                    <th className="px-5 py-4">Max / Passing Marks</th>
                    <th className="px-5 py-4 text-center">Class Average</th>
                    <th className="px-5 py-4 text-center">Submissions</th>
                    <th className="px-5 py-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 text-slate-300">
                  {assessmentData.assessments.map((a) => (
                    <tr key={a._id} className="hover:bg-slate-800/30 transition-colors">
                      <td className="px-5 py-4">
                        <div className="font-semibold text-slate-100">{a.title}</div>
                        <div className="text-xs text-slate-400 font-mono mt-0.5">{a.type}</div>
                      </td>
                      <td className="px-5 py-4">
                        <div className="text-slate-200">{a.subjectName}</div>
                        <div className="text-xs text-brand-300 font-mono">
                          {a.subjectCode} - Section {a.sectionName}
                        </div>
                      </td>
                      <td className="px-5 py-4 text-xs text-slate-300">{a.facultyName}</td>
                      <td className="px-5 py-4 font-mono text-xs">
                        {a.maxMarks} max / {a.passingMarks} pass
                      </td>
                      <td className="px-5 py-4 text-center">
                        <span className="px-2 py-0.5 rounded bg-blue-950/70 border border-blue-800/40 text-blue-300 font-bold text-xs">
                          {a.stats?.averagePercentage}%
                        </span>
                      </td>
                      <td className="px-5 py-4 text-center text-xs font-mono text-slate-300">
                        {a.stats?.publishedResults} / {a.stats?.totalSubmissions}
                      </td>
                      <td className="px-5 py-4">
                        <StatusBadge status={a.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 8: ACADEMIC PROGRESSION */}
      {/* ========================================================================= */}
      {activeTab === 'progression' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-slate-100 flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-emerald-400" />
                Semester Progression & Student Promotion
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Evaluate student eligibility and promote cohort to destination semester while preserving historical records
              </p>
            </div>
            <Button
              variant="primary"
              disabled={submitting || !selectedDestinationSemester || (progressionEligibility?.students || []).length === 0}
              onClick={handleExecuteProgression}
            >
              <CheckCircle2 className="w-4 h-4 mr-1.5" />
              {submitting ? 'Executing Progression...' : 'Confirm & Promote Students'}
            </Button>
          </div>

          {/* Destination Configuration Card */}
          <Card className="p-5 space-y-4">
            <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2 uppercase tracking-wider">
              <Calendar className="w-4 h-4 text-brand-400" />
              Progression Destination Setup
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                  Destination Semester *
                </label>
                <select
                  className="block w-full rounded-lg bg-slate-900/90 border border-slate-800 px-3.5 py-2 text-sm text-slate-100 focus:outline-none focus:border-brand-500"
                  value={selectedDestinationSemester}
                  onChange={(e) => {
                    const dId = e.target.value;
                    setSelectedDestinationSemester(dId);
                    if (dId) loadDestinationSections(dId);
                  }}
                >
                  <option value="">Select destination semester</option>
                  {destinationSemesters.map((s) => (
                    <option key={s._id} value={s._id}>
                      {s.name} (Term {s.semesterNumber}) - {s.academicYearId?.name || ''}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                  Available Destination Sections
                </label>
                <div className="flex flex-wrap gap-2 py-1">
                  {destinationSections.length === 0 ? (
                    <span className="text-xs text-slate-500 italic">No sections in destination semester</span>
                  ) : (
                    destinationSections.map((sec) => (
                      <span
                        key={sec._id}
                        className="px-2.5 py-1 rounded bg-slate-800 text-xs font-mono text-slate-200 border border-slate-700"
                      >
                        {sec.name} ({sec.code}): {sec.availableCapacity} spots left
                      </span>
                    ))
                  )}
                </div>
              </div>
            </div>
          </Card>

          {/* Report Alert if executed */}
          {progressionReport && (
            <div className="p-4 rounded-xl bg-emerald-950/40 border border-emerald-800/60 text-emerald-300 text-xs space-y-1">
              <div className="font-bold text-sm text-emerald-200 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                Progression Report Summary
              </div>
              <div>
                Promoted: {progressionReport.promotedCount} &bull; Detained: {progressionReport.detainedCount} &bull; Failed: {progressionReport.failedCount} &bull; Completed: {progressionReport.completedCount}
              </div>
            </div>
          )}

          {/* Students Eligibility Evaluation Table */}
          {progressionLoading ? (
            <LoadingSpinner label="Evaluating student eligibility based on attendance and marks..." />
          ) : !progressionEligibility || (progressionEligibility.students || []).length === 0 ? (
            <EmptyState
              title="No eligible students found"
              description="No active students are currently enrolled in this semester."
            />
          ) : (
            <Card className="overflow-x-auto p-0">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-800 text-xs uppercase text-slate-400 bg-slate-900/60">
                  <tr>
                    <th className="px-5 py-4">Student</th>
                    <th className="px-5 py-4">Roll Number</th>
                    <th className="px-5 py-4 text-center">Attendance %</th>
                    <th className="px-5 py-4 text-center">Assessment Results</th>
                    <th className="px-5 py-4">Recommended Outcome</th>
                    <th className="px-5 py-4">Target Outcome</th>
                    <th className="px-5 py-4">Target Section</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 text-slate-300">
                  {progressionEligibility.students.map((s) => {
                    const att = s.attendance;
                    const ass = s.assessments;
                    const plan = promotionsPlan[s.enrollmentId] || { outcome: s.recommendedOutcome, destinationSectionId: '' };

                    return (
                      <tr key={s.enrollmentId} className="hover:bg-slate-800/30 transition-colors">
                        <td className="px-5 py-4">
                          <div className="font-semibold text-slate-100">{s.studentName}</div>
                          <div className="text-xs text-slate-400 font-mono">{s.studentEmail}</div>
                        </td>

                        <td className="px-5 py-4 font-mono text-xs">{s.rollNumber}</td>

                        <td className="px-5 py-4 text-center">
                          <span
                            className={`px-2 py-0.5 rounded text-xs font-bold ${
                              att.percentage >= 75
                                ? 'bg-emerald-950/70 border border-emerald-800/40 text-emerald-300'
                                : 'bg-rose-950/70 border border-rose-800/40 text-rose-300'
                            }`}
                          >
                            {att.percentage}%
                          </span>
                        </td>

                        <td className="px-5 py-4 text-center">
                          <div className="text-xs text-slate-200 font-medium">
                            {ass.averagePercentage}% Avg
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {ass.passed}/{ass.total} Passed
                          </div>
                        </td>

                        <td className="px-5 py-4">
                          <span
                            className={`px-2 py-0.5 rounded text-xs font-semibold ${
                              s.recommendedOutcome === 'PROMOTED'
                                ? 'bg-emerald-950 text-emerald-300 border border-emerald-800/50'
                                : s.recommendedOutcome === 'DETAINED'
                                ? 'bg-rose-950 text-rose-300 border border-rose-800/50'
                                : 'bg-amber-950 text-amber-300 border border-amber-800/50'
                            }`}
                          >
                            {s.recommendedOutcome}
                          </span>
                          <div className="text-[10px] text-slate-500 mt-1">{s.recommendationReason}</div>
                        </td>

                        <td className="px-5 py-4">
                          <select
                            className="bg-slate-900 border border-slate-700 rounded px-2.5 py-1 text-xs text-slate-100"
                            value={plan.outcome}
                            onChange={(e) => {
                              const outcome = e.target.value;
                              setPromotionsPlan({
                                ...promotionsPlan,
                                [s.enrollmentId]: { ...plan, outcome }
                              });
                            }}
                          >
                            <option value="PROMOTED">PROMOTED</option>
                            <option value="DETAINED">DETAINED</option>
                            <option value="FAILED">FAILED</option>
                            <option value="REPEAT">REPEAT</option>
                            <option value="WITHDRAWN">WITHDRAWN</option>
                            <option value="COMPLETED">COMPLETED</option>
                          </select>
                        </td>

                        <td className="px-5 py-4">
                          {plan.outcome === 'PROMOTED' ? (
                            <select
                              className="bg-slate-900 border border-slate-700 rounded px-2.5 py-1 text-xs text-slate-100"
                              value={plan.destinationSectionId || (destinationSections[0]?._id || '')}
                              onChange={(e) => {
                                setPromotionsPlan({
                                  ...promotionsPlan,
                                  [s.enrollmentId]: { ...plan, destinationSectionId: e.target.value }
                                });
                              }}
                            >
                              {destinationSections.map((sec) => (
                                <option key={sec._id} value={sec._id}>
                                  {sec.name} ({sec.code}) - {sec.availableCapacity} left
                                </option>
                              ))}
                            </select>
                          ) : (
                            <span className="text-xs text-slate-500 italic">Not applicable</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </Card>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODALS */}
      {/* ========================================================================= */}

      {/* 1. Enroll Single Student Modal */}
      <Modal
        isOpen={enrollSingleOpen}
        onClose={() => !submitting && setEnrollSingleOpen(false)}
        title="Enroll Existing Student"
      >
        <form onSubmit={handleEnrollSingle} className="space-y-4">
          <div className="space-y-1.5">
            <span className="block text-xs font-semibold text-slate-300 uppercase tracking-wider">
              Select Student *
            </span>
            <select
              className="block w-full rounded-lg bg-slate-900/90 border border-slate-800 px-3.5 py-2 text-sm text-slate-100 focus:outline-none focus:border-brand-500"
              required
              value={enrollForm.studentId}
              onChange={(e) => setEnrollForm({ ...enrollForm, studentId: e.target.value })}
            >
              <option value="">Select an active student</option>
              {eligibleStudentsList.map((stu) => (
                <option key={stu._id} value={stu._id}>
                  {stu.fullName} ({stu.registrationNumber || stu.email})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <span className="block text-xs font-semibold text-slate-300 uppercase tracking-wider">
              Target Section *
            </span>
            <select
              className="block w-full rounded-lg bg-slate-900/90 border border-slate-800 px-3.5 py-2 text-sm text-slate-100 focus:outline-none focus:border-brand-500"
              required
              value={enrollForm.sectionId}
              onChange={(e) => setEnrollForm({ ...enrollForm, sectionId: e.target.value })}
            >
              <option value="">Select section</option>
              {sections.map((sec) => (
                <option key={sec._id} value={sec._id}>
                  {sec.name} ({sec.code}) &bull; {sec.availableCapacity} seats available
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Roll Number"
              placeholder="e.g. CSE-A-042 (auto-generated if empty)"
              value={enrollForm.rollNumber}
              onChange={(e) => setEnrollForm({ ...enrollForm, rollNumber: e.target.value })}
            />
            <Input
              label="Enrollment Number"
              placeholder="e.g. ENR-2026-001"
              value={enrollForm.enrollmentNumber}
              onChange={(e) => setEnrollForm({ ...enrollForm, enrollmentNumber: e.target.value })}
            />
          </div>

          <div className="flex justify-end gap-3 border-t border-slate-800 pt-4">
            <Button variant="secondary" type="button" disabled={submitting} onClick={() => setEnrollSingleOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit" disabled={submitting}>
              {submitting ? 'Enrolling...' : 'Confirm Enrollment'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* 2. Bulk Enroll Students Modal */}
      <Modal
        isOpen={bulkEnrollOpen}
        onClose={() => !submitting && setBulkEnrollOpen(false)}
        title="Bulk Enroll Students"
      >
        <form onSubmit={handleBulkEnroll} className="space-y-4">
          <div className="space-y-1.5">
            <span className="block text-xs font-semibold text-slate-300 uppercase tracking-wider">
              Target Section *
            </span>
            <select
              className="block w-full rounded-lg bg-slate-900/90 border border-slate-800 px-3.5 py-2 text-sm text-slate-100 focus:outline-none focus:border-brand-500"
              required
              value={bulkForm.sectionId}
              onChange={(e) => setBulkForm({ ...bulkForm, sectionId: e.target.value })}
            >
              <option value="">Select target section</option>
              {sections.map((sec) => (
                <option key={sec._id} value={sec._id}>
                  {sec.name} ({sec.code}) &bull; {sec.availableCapacity} seats available
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <span className="block text-xs font-semibold text-slate-300 uppercase tracking-wider">
              Select Students ({bulkForm.selectedStudentIds.length} Selected)
            </span>
            <div className="max-h-60 overflow-y-auto border border-slate-800 rounded-lg p-2 space-y-1 bg-slate-900/60 divide-y divide-slate-800/40">
              {eligibleStudentsList.length === 0 ? (
                <div className="text-xs text-slate-500 p-2 text-center">No un-enrolled students available</div>
              ) : (
                eligibleStudentsList.map((stu) => {
                  const isChecked = bulkForm.selectedStudentIds.includes(stu._id);
                  return (
                    <label key={stu._id} className="flex items-center gap-3 p-2 hover:bg-slate-800/40 rounded cursor-pointer">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setBulkForm({ ...bulkForm, selectedStudentIds: [...bulkForm.selectedStudentIds, stu._id] });
                          } else {
                            setBulkForm({
                              ...bulkForm,
                              selectedStudentIds: bulkForm.selectedStudentIds.filter(id => id !== stu._id)
                            });
                          }
                        }}
                        className="rounded border-slate-700 text-brand-500 focus:ring-brand-500"
                      />
                      <div className="text-xs">
                        <div className="font-semibold text-slate-200">{stu.fullName}</div>
                        <div className="text-slate-400 font-mono text-[11px]">{stu.email}</div>
                      </div>
                    </label>
                  );
                })
              )}
            </div>
          </div>

          <div className="flex justify-end gap-3 border-t border-slate-800 pt-4">
            <Button variant="secondary" type="button" disabled={submitting} onClick={() => setBulkEnrollOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit" disabled={submitting || bulkForm.selectedStudentIds.length === 0}>
              {submitting ? 'Enrolling...' : `Enroll (${bulkForm.selectedStudentIds.length}) Students`}
            </Button>
          </div>
        </form>
      </Modal>

      {/* 3. Reassign Section Modal */}
      <Modal
        isOpen={reassignModalOpen}
        onClose={() => !submitting && setReassignModalOpen(false)}
        title="Reassign Section"
      >
        <form onSubmit={handleReassignSection} className="space-y-4">
          <p className="text-xs text-slate-400">
            Move <strong className="text-slate-200">{activeEnrollment?.studentId?.fullName}</strong> to another section in this semester.
          </p>
          <div className="space-y-1.5">
            <span className="block text-xs font-semibold text-slate-300 uppercase tracking-wider">
              Destination Section *
            </span>
            <select
              className="block w-full rounded-lg bg-slate-900/90 border border-slate-800 px-3.5 py-2 text-sm text-slate-100 focus:outline-none focus:border-brand-500"
              required
              value={reassignSectionId}
              onChange={(e) => setReassignSectionId(e.target.value)}
            >
              <option value="">Select destination section</option>
              {sections.map((sec) => (
                <option key={sec._id} value={sec._id}>
                  {sec.name} ({sec.code}) &bull; {sec.availableCapacity} seats left
                </option>
              ))}
            </select>
          </div>

          <div className="flex justify-end gap-3 border-t border-slate-800 pt-4">
            <Button variant="secondary" type="button" disabled={submitting} onClick={() => setReassignModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit" disabled={submitting}>
              {submitting ? 'Moving...' : 'Move Student'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* 4. Update Status Modal */}
      <Modal
        isOpen={statusModalOpen}
        onClose={() => !submitting && setStatusModalOpen(false)}
        title="Update Enrollment Status"
      >
        <form onSubmit={handleUpdateStatus} className="space-y-4">
          <div className="space-y-1.5">
            <span className="block text-xs font-semibold text-slate-300 uppercase tracking-wider">
              Enrollment Status *
            </span>
            <select
              className="block w-full rounded-lg bg-slate-900/90 border border-slate-800 px-3.5 py-2 text-sm text-slate-100 focus:outline-none focus:border-brand-500"
              value={statusForm.status}
              onChange={(e) => setStatusForm({ ...statusForm, status: e.target.value })}
            >
              <option value="ACTIVE">ACTIVE</option>
              <option value="INACTIVE">INACTIVE</option>
              <option value="WITHDRAWN">WITHDRAWN</option>
              <option value="DETAINED">DETAINED</option>
              <option value="COMPLETED">COMPLETED</option>
              <option value="FAILED">FAILED</option>
            </select>
          </div>
          <Input
            label="Administrative Note"
            placeholder="Reason for status change..."
            value={statusForm.note}
            onChange={(e) => setStatusForm({ ...statusForm, note: e.target.value })}
          />
          <div className="flex justify-end gap-3 border-t border-slate-800 pt-4">
            <Button variant="secondary" type="button" disabled={submitting} onClick={() => setStatusModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit" disabled={submitting}>
              {submitting ? 'Updating...' : 'Save Status'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* 5. Student Multi-Semester Academic History Modal */}
      <Modal
        isOpen={historyModalOpen}
        onClose={() => setHistoryModalOpen(false)}
        title="Student Academic History & Transcript"
      >
        <StudentAcademicHistory studentId={historyStudentId} />
      </Modal>

      {/* 6. Add Section Modal */}
      <Modal
        isOpen={addSectionModalOpen}
        onClose={() => !submitting && setAddSectionModalOpen(false)}
        title="Create Section"
      >
        <form onSubmit={handleAddSection} className="space-y-4">
          <Input
            label="Section Name *"
            placeholder="e.g. Section A"
            required
            value={sectionForm.name}
            onChange={(e) => setSectionForm({ ...sectionForm, name: e.target.value })}
          />
          <Input
            label="Section Code *"
            placeholder="e.g. CSE-A"
            required
            value={sectionForm.code}
            onChange={(e) => setSectionForm({ ...sectionForm, code: e.target.value })}
          />
          <Input
            label="Capacity *"
            type="number"
            min={1}
            required
            value={sectionForm.capacity}
            onChange={(e) => setSectionForm({ ...sectionForm, capacity: e.target.value })}
          />
          <div className="flex justify-end gap-3 border-t border-slate-800 pt-4">
            <Button variant="secondary" type="button" disabled={submitting} onClick={() => setAddSectionModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit" disabled={submitting}>
              {submitting ? 'Creating...' : 'Create Section'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* 7. Assign Faculty Modal */}
      <Modal
        isOpen={assignFacultyModalOpen}
        onClose={() => !submitting && setAssignFacultyModalOpen(false)}
        title="Assign Faculty to Semester"
      >
        <form onSubmit={handleAssignFaculty} className="space-y-4">
          <div className="space-y-1.5">
            <span className="block text-xs font-semibold text-slate-300 uppercase tracking-wider">
              Faculty Member *
            </span>
            <select
              className="block w-full rounded-lg bg-slate-900/90 border border-slate-800 px-3.5 py-2 text-sm text-slate-100 focus:outline-none focus:border-brand-500"
              required
              value={facultyForm.facultyId}
              onChange={(e) => setFacultyForm({ ...facultyForm, facultyId: e.target.value })}
            >
              <option value="">Select faculty member</option>
              {allFacultyList.map((f) => (
                <option key={f._id} value={f._id}>
                  {f.fullName} ({f.email})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <span className="block text-xs font-semibold text-slate-300 uppercase tracking-wider">
              Section *
            </span>
            <select
              className="block w-full rounded-lg bg-slate-900/90 border border-slate-800 px-3.5 py-2 text-sm text-slate-100 focus:outline-none focus:border-brand-500"
              required
              value={facultyForm.sectionId}
              onChange={(e) => setFacultyForm({ ...facultyForm, sectionId: e.target.value })}
            >
              <option value="">Select section</option>
              {sections.map((sec) => (
                <option key={sec._id} value={sec._id}>
                  {sec.name} ({sec.code})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <span className="block text-xs font-semibold text-slate-300 uppercase tracking-wider">
              Subject (Optional)
            </span>
            <select
              className="block w-full rounded-lg bg-slate-900/90 border border-slate-800 px-3.5 py-2 text-sm text-slate-100 focus:outline-none focus:border-brand-500"
              value={facultyForm.subjectId}
              onChange={(e) => setFacultyForm({ ...facultyForm, subjectId: e.target.value })}
            >
              <option value="">Select subject (or general coordinator)</option>
              {subjects.map((sub) => (
                <option key={sub._id} value={sub._id}>
                  {sub.name} ({sub.code})
                </option>
              ))}
            </select>
          </div>

          <Input
            label="Teaching Hours (per week)"
            type="number"
            min={0}
            value={facultyForm.teachingHours}
            onChange={(e) => setFacultyForm({ ...facultyForm, teachingHours: e.target.value })}
          />

          <div className="flex justify-end gap-3 border-t border-slate-800 pt-4">
            <Button variant="secondary" type="button" disabled={submitting} onClick={() => setAssignFacultyModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit" disabled={submitting}>
              {submitting ? 'Assigning...' : 'Confirm Assignment'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
