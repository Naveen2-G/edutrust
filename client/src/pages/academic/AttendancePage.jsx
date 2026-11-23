import React from 'react';
import { useAuth } from '../../context/AuthContext';
import { AttendanceWorkspace, StudentAttendanceWorkspace } from './AcademicActivityPage';

export const AttendancePage = () => {
  const { user } = useAuth();

  if (!user) return null;
  return user.role === 'STUDENT'
    ? <StudentAttendanceWorkspace />
    : <AttendanceWorkspace user={user} />;
};
