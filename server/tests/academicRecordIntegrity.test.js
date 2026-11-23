import assert from 'node:assert/strict';
import {
  CANONICALIZATION_VERSION,
  canonicalizeAcademicRecord,
  hashCanonicalAcademicRecord
} from '../services/academicRecordIntegrity.js';

const base = {
  schemaVersion: 'module4-academic-record-v1',
  canonicalizationVersion: CANONICALIZATION_VERSION,
  recordType: 'PARTICIPATION',
  recordId: '507f1f77bcf86cd799439011',
  institutionId: '507f1f77bcf86cd799439012',
  academicContext: {
    enrollmentId: '507f1f77bcf86cd799439013',
    studentReference: '507f1f77bcf86cd799439014',
    sectionId: '507f1f77bcf86cd799439015'
  },
  data: {
    activityDate: '2026-10-15T00:00:00.000Z',
    activityType: 'PRESENTATION',
    description: 'Presented findings',
    score: 8
  },
  provenance: {
    createdBy: '507f1f77bcf86cd799439016',
    createdAt: '2026-10-15T10:00:00.000Z'
  },
  revision: 1,
  createdAt: '2026-10-15T10:00:00.000Z',
  revisionCreatedAt: '2026-10-15T10:00:01.000Z'
};

assert.equal(CANONICALIZATION_VERSION, 'academic-record-canonical-v1');
assert.equal(hashCanonicalAcademicRecord(base), hashCanonicalAcademicRecord({ ...base, data: { score: 8, description: 'Presented findings', activityType: 'PRESENTATION', activityDate: new Date('2026-10-15T00:00:00.000Z') } }));
assert.equal(canonicalizeAcademicRecord({ b: 2, a: 1 }), '{"a":1,"b":2}');
assert.notEqual(hashCanonicalAcademicRecord(base), hashCanonicalAcademicRecord({ ...base, data: { ...base.data, score: 9 } }));
assert.notEqual(hashCanonicalAcademicRecord(base), hashCanonicalAcademicRecord({ ...base, revision: 2 }));
assert.equal(hashCanonicalAcademicRecord({ value: -0 }), hashCanonicalAcademicRecord({ value: 0 }));
assert.throws(() => canonicalizeAcademicRecord({ value: Number.NaN }), /Non-finite number/);
assert.throws(() => hashCanonicalAcademicRecord({ value: Infinity }), /Non-finite number/);
console.log('Academic record integrity tests passed: canonical ordering, dates, numbers, protected-field changes, revisions and invalid values');
