import api from './api';

export const getAcademicActivityDashboard = (params = {}) =>
  api.get('/module3/dashboard', { params });

export const getAttendanceSessions = (params = {}) =>
  api.get('/module3/sessions', { params });

export const getAttendanceAssignments = () =>
  api.get('/module3/attendance/assignments');

export const getStudentAttendance = () =>
  api.get('/module3/attendance/my');

export const createAttendanceSession = (data) =>
  api.post('/module3/attendance/sessions', data);

export const saveAttendanceRecords = (sessionId, records) =>
  api.post(`/module3/attendance/sessions/${sessionId}/records`, { records });

export const getAttendanceSession = (sessionId) =>
  api.get(`/module3/attendance/sessions/${sessionId}`);

export const getAssessments = (params = {}) =>
  api.get('/module3/assessments', { params });

export const createAssessment = (data) =>
  api.post('/module3/assessments', data);

export const updateAssessment = (assessmentId, data) =>
  api.patch(`/module3/assessments/${assessmentId}`, data);

export const publishAssessment = (assessmentId, status = 'PUBLISHED') =>
  api.patch(`/module3/assessments/${assessmentId}/publication`, { status });

export const getAssessmentResults = (params = {}) =>
  api.get('/module3/results', { params });

export const createAssessmentResult = (data) =>
  api.post('/module3/results', data);

export const updateAssessmentResult = (resultId, data) =>
  api.patch(`/module3/results/${resultId}`, data);

export const getCorrectionRequests = (params = {}) =>
  api.get('/module3/correction-requests', { params });

export const createCorrectionRequest = (data) =>
  api.post('/module3/correction-requests', data);

export const approveCorrectionRequest = (requestId) =>
  api.post(`/module3/correction-requests/${requestId}/approve`);

export const rejectCorrectionRequest = (requestId, rejectionReason) =>
  api.post(`/module3/correction-requests/${requestId}/reject`, { rejectionReason });

export const getParticipation = (params = {}) =>
  api.get('/module3/participation', { params });

export const createParticipation = (data) =>
  api.post('/module3/participation', data);

export const updateParticipation = (participationId, data) =>
  api.patch(`/module3/participation/${participationId}`, data);

export const getAcademicRecords = (params = {}) =>
  api.get('/module3/academic-records/timeline', { params });

export const verifyAcademicRecord = (recordType, recordId, params = {}) =>
  api.get(`/module4/integrity/${recordType}/${recordId}/verify`, { params });

export const issueAcademicRecordQr = (recordType, recordId) =>
  api.get(`/module4/integrity/${recordType}/${recordId}/qr`);

export const anchorAcademicRecord = (recordType, recordId) =>
  api.post(`/module4/integrity/${recordType}/${recordId}/anchor`);

export const retryAcademicRecordAnchor = (recordType, recordId) =>
  api.post(`/module4/integrity/${recordType}/${recordId}/anchor/retry`);

// Centralized Academic Passport & On-Demand QR Services
export const getStudentPassportQr = (studentId = 'me') =>
  api.get(`/qr/student/${studentId}`);

export const getPublicStudentPassport = (studentPublicId) =>
  api.get(`/verify/student/${studentPublicId}`);

export const getStudentAttendanceRecords = (studentPublicId, params = {}) =>
  api.get(`/verify/student/${studentPublicId}/attendance`, { params });

export const getStudentAssessmentRecords = (studentPublicId, params = {}) =>
  api.get(`/verify/student/${studentPublicId}/assessments`, { params });

export const getRecordQrOnDemand = (recordType, recordId) =>
  api.get(`/qr/record/${recordType}/${recordId}`);

export const getRecordIntegrity = (recordType, recordId) =>
  api.get(`/records/${recordType}/${recordId}/integrity`);

export const verifyPublicRecord = (recordPublicId) =>
  api.get(`/verify/record/${recordPublicId}`);

export const getPublicRecordQr = (recordPublicId) =>
  api.get(`/verify/record/${recordPublicId}/qr`);
