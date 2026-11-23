import React from 'react';

export const StatusBadge = ({ status }) => {
  const styles = {
    ACTIVE: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
    INACTIVE: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
    SUSPENDED: 'bg-rose-500/10 text-rose-400 border-rose-500/20'
  };

  const currentStyle = styles[status] || 'bg-slate-700 text-slate-300 border-slate-600';

  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${currentStyle}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${status === 'ACTIVE' ? 'bg-emerald-400' : status === 'INACTIVE' ? 'bg-amber-400' : 'bg-rose-400'}`}></span>
      {status}
    </span>
  );
};

export const RoleBadge = ({ role }) => {
  const styles = {
    SUPER_ADMIN: 'bg-purple-500/10 text-purple-400 border-purple-500/20',
    INSTITUTION_ADMIN: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
    FACULTY: 'bg-teal-500/10 text-teal-400 border-teal-500/20',
    STUDENT: 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20'
  };

  const labels = {
    SUPER_ADMIN: 'Super Admin',
    INSTITUTION_ADMIN: 'Institution Admin',
    FACULTY: 'Faculty',
    STUDENT: 'Student'
  };

  const currentStyle = styles[role] || 'bg-slate-700 text-slate-300 border-slate-600';

  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-medium border ${currentStyle}`}>
      {labels[role] || role}
    </span>
  );
};
