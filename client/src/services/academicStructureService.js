import api from './api';

const resource = (path) => ({
  list: (params = {}) => api.get(`/${path}`, { params }),
  get: (id) => api.get(`/${path}/${id}`),
  create: (data) => api.post(`/${path}`, data),
  update: (id, data) => api.put(`/${path}/${id}`, data),
  status: (id, status) => api.patch(`/${path}/${id}/status`, { status }),
  remove: (id) => api.delete(`/${path}/${id}`)
});

export const academicStructureService = {
  departments: resource('departments'),
  programs: resource('programs'),
  academicYears: { ...resource('academic-years'), setCurrent: (id) => api.patch(`/academic-years/${id}/current`) },
  semesters: resource('semesters'),
  sections: resource('sections'),
  facultyAssignments: resource('faculty-assignments'),
  studentEnrollments: resource('student-enrollments'),
  structure: (params = {}) => api.get('/academic-structure', { params })
};