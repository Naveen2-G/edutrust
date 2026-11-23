import React from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

export const Toast = ({ type = 'success', message, onClose }) => {
  if (!message) return null;

  const icons = {
    success: <CheckCircle2 className="w-5 h-5 text-emerald-400" />,
    error: <AlertCircle className="w-5 h-5 text-rose-400" />,
    info: <Info className="w-5 h-5 text-brand-400" />
  };

  const styles = {
    success: 'bg-slate-900 border-emerald-500/30 text-emerald-300',
    error: 'bg-slate-900 border-rose-500/30 text-rose-300',
    info: 'bg-slate-900 border-brand-500/30 text-brand-300'
  };

  return (
    <div className={`fixed bottom-5 right-5 z-50 flex items-center gap-3 px-4 py-3 rounded-xl border shadow-2xl ${styles[type]} animate-bounce-short`}>
      {icons[type]}
      <span className="text-sm font-medium">{message}</span>
      {onClose && (
        <button onClick={onClose} className="ml-2 text-slate-400 hover:text-slate-100">
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  );
};
