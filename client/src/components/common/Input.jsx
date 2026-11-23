import React, { forwardRef } from 'react';

export const Input = forwardRef(
  ({ label, error, icon: Icon, type = 'text', className = '', ...props }, ref) => {
    return (
      <div className="w-full space-y-1.5">
        {label && (
          <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider">
            {label}
          </label>
        )}
        <div className="relative rounded-lg shadow-sm">
          {Icon && (
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500">
              <Icon className="h-4 h-4" />
            </div>
          )}
          <input
            ref={ref}
            type={type}
            className={`block w-full rounded-lg bg-slate-900/90 border ${
              error ? 'border-rose-500/80 focus:ring-rose-500' : 'border-slate-800 focus:border-brand-500 focus:ring-brand-500'
            } ${
              Icon ? 'pl-9' : 'pl-3.5'
            } pr-3.5 py-2 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-1 transition duration-150 ${className}`}
            {...props}
          />
        </div>
        {error && <p className="text-xs text-rose-400 mt-1 font-medium">{error}</p>}
      </div>
    );
  }
);

Input.displayName = 'Input';
