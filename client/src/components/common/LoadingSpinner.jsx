import React from 'react';
import { Loader2, FolderOpen } from 'lucide-react';

export const LoadingSpinner = ({ label = 'Loading content...' }) => {
  return (
    <div className="flex flex-col items-center justify-center p-12 space-y-3">
      <Loader2 className="w-8 h-8 text-brand-500 animate-spin" />
      <p className="text-xs font-medium text-slate-400">{label}</p>
    </div>
  );
};

export const EmptyState = ({ title = 'No data found', description = 'There are no records to display at this time.', action }) => {
  return (
    <div className="flex flex-col items-center justify-center p-10 text-center rounded-xl bg-slate-900/40 border border-dashed border-slate-800 my-4">
      <div className="p-3.5 rounded-full bg-slate-800/60 text-slate-400 mb-3">
        <FolderOpen className="w-6 h-6" />
      </div>
      <h4 className="text-sm font-semibold text-slate-200">{title}</h4>
      <p className="text-xs text-slate-400 mt-1 max-w-sm">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
};
