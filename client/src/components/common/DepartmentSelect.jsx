import React from 'react';

export const DepartmentSelect = ({ value, departments = [], onChange, required = false, disabled = false }) => {
  const deptList = Array.isArray(departments) ? departments : [];

  const availableDepartments = [...new Map(
    deptList
      .filter((department) => department && department._id)
      .map((department) => [department._id, department])
  ).values()].sort((first, second) => (
    `${first.code || ''} ${first.name || ''}`.localeCompare(`${second.code || ''} ${second.name || ''}`)
  ));

  return (
    <div className="space-y-1.5">
      <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider">
        Department {required && <span className="text-rose-400">*</span>}
      </label>
      <select
        value={value || ''}
        onChange={onChange}
        disabled={disabled}
        required={required}
        className="w-full rounded-lg bg-slate-950 border border-slate-800 p-2.5 text-sm text-slate-100 focus:border-brand-500 focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed"
      >
        <option value="">
          {disabled
            ? 'Select an Institution First'
            : availableDepartments.length === 0
            ? 'No Departments Available'
            : 'Select Department (Optional)'}
        </option>
        {availableDepartments.map((department) => (
          <option key={department._id} value={department._id}>
            {department.code} - {department.name}
            {department.status === 'INACTIVE' ? ' (Inactive)' : ''}
          </option>
        ))}
      </select>
    </div>
  );
};