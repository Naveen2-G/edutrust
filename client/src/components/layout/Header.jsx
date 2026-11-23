import React from 'react';
import { useAuth } from '../../context/AuthContext';
import { RoleBadge } from '../common/Badge';
import { ShieldCheck, Building, UserCheck } from 'lucide-react';

export const Header = () => {
  const { user } = useAuth();

  if (!user) return null;

  const institutionName = user.institutionId?.name || (user.role === 'SUPER_ADMIN' ? 'EduTrust Platform' : 'Institution Portal');
  const institutionCode = user.institutionId?.code;

  return (
    <header className="sticky top-0 z-30 h-16 bg-slate-900/80 backdrop-blur-md border-b border-slate-800/80 px-6 flex items-center justify-between">
      {/* Institution Context Indicator */}
      <div className="flex items-center gap-3">
        <div className="p-2 rounded-lg bg-slate-800 text-brand-400 border border-slate-700/80">
          <Building className="w-4 h-4" />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-bold text-slate-100">{institutionName}</h2>
            {institutionCode && (
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-brand-500/20 text-brand-300 border border-brand-500/30">
                {institutionCode}
              </span>
            )}
          </div>
          <p className="text-[11px] text-slate-400">Multi-Tenant Isolated Environment</p>
        </div>
      </div>

      {/* User Status & Controls */}
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-800/60 border border-slate-700/50 text-xs">
          <ShieldCheck className="w-4 h-4 text-emerald-400" />
          <span className="text-slate-300 font-medium">Session Authenticated</span>
        </div>

        <RoleBadge role={user.role} />

        <div className="flex items-center gap-2 pl-2 border-l border-slate-800">
          <div className="w-8 h-8 rounded-full bg-slate-800 text-slate-200 flex items-center justify-center font-semibold text-xs border border-slate-700">
            <UserCheck className="w-4 h-4 text-slate-300" />
          </div>
        </div>
      </div>
    </header>
  );
};
