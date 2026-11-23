import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card } from '../../components/common/Card';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { Button } from '../../components/common/Button';
import api from '../../services/api';
import { TimetableTable } from '../../components/academic/TimetableTable';

export const FacultyTimetable = () => {
  const [entries, setEntries] = useState(null);
  const navigate = useNavigate();
  useEffect(() => { api.get('/timetable/faculty/me').then(response => setEntries(response.data.data || [])).catch(() => setEntries([])); }, []);
  if (!entries) return <LoadingSpinner label="Loading timetable..." />;
  return <Card title="My weekly timetable"><TimetableTable entries={entries} /><div className="mt-4 flex flex-wrap gap-2">{entries.map((entry) => <Button key={entry._id} size="sm" variant="outline" onClick={() => navigate(`/faculty/attendance?assignmentId=${entry.facultyAssignmentId?._id || entry.facultyAssignmentId}`)}>Start attendance for {entry.subjectId?.name || 'class'}</Button>)}</div></Card>;
};
