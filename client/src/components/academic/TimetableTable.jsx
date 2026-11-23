import React from 'react';

const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export const TimetableTable = ({ entries = [], emptyMessage = 'No published timetable entries found.' }) => (
  <div className="overflow-x-auto">
    {entries.length === 0 ? <p className="py-8 text-center text-sm text-slate-400">{emptyMessage}</p> : (
      <table className="w-full text-left text-sm">
        <thead><tr className="border-b border-slate-800 text-xs uppercase text-slate-500"><th className="p-3">Day</th><th className="p-3">Time</th><th className="p-3">Subject</th><th className="p-3">Section</th><th className="p-3">Faculty</th><th className="p-3">Room</th><th className="p-3">Type</th><th className="p-3">Status</th></tr></thead>
        <tbody>{entries.map((entry) => <tr key={entry._id} className="border-b border-slate-900"><td className="p-3">{days[entry.dayOfWeek]}</td><td className="p-3">{entry.startTime} - {entry.endTime}</td><td className="p-3">{entry.subjectId?.name || '—'}</td><td className="p-3">{entry.sectionId?.code || entry.sectionId?.name || '—'}</td><td className="p-3">{entry.facultyId?.fullName || '—'}</td><td className="p-3">{entry.roomId?.name || '—'}</td><td className="p-3">{entry.sessionType}</td><td className="p-3">{entry.status}</td></tr>)}</tbody>
      </table>
    )}
  </div>
);
