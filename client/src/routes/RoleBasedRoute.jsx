import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export const RoleBasedRoute = ({ allowedRoles, children }) => {
  const { user } = useAuth();

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (!allowedRoles.includes(user.role)) {
    // Redirect to user's authorized role dashboard
    const dashboards = {
      SUPER_ADMIN: '/super-admin/dashboard',
      INSTITUTION_ADMIN: '/admin/dashboard',
      FACULTY: '/faculty/dashboard',
      STUDENT: '/student/dashboard'
    };
    return <Navigate to={dashboards[user.role] || '/login'} replace />;
  }

  return children;
};
