import React, { useEffect, useState } from 'react';
import { Card } from '../../components/common/Card';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import api from '../../services/api';
import { TimetableTable } from '../../components/academic/TimetableTable';

export const StudentTimetable = () => { const [entries, setEntries] = useState(null); useEffect(() => { api.get('/timetable/student/me').then(response => setEntries(response.data.data || [])).catch(() => setEntries([])); }, []); if (!entries) return <LoadingSpinner label="Loading timetable..." />; return <Card title="My section timetable"><TimetableTable entries={entries} /></Card>; };
