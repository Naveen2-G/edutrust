import assert from 'node:assert/strict';
import { buildBalancedDistribution } from '../controllers/allocation.controller.js';

const sections = [
  { _id: 'section-a', code: 'CSE-A', capacity: 2 },
  { _id: 'section-b', code: 'CSE-B', capacity: 2 },
  { _id: 'section-c', code: 'CSE-C', capacity: 2 }
];
const students = Array.from({ length: 5 }, (_, index) => ({ _id: `student-${index + 1}` }));
const distribution = buildBalancedDistribution(students, sections);

assert.deepEqual(distribution, {
  'section-a': ['student-1', 'student-4'],
  'section-b': ['student-2', 'student-5'],
  'section-c': ['student-3']
});
assert.equal(Object.values(distribution).flat().length, students.length);
assert.ok(Object.entries(distribution).every(([sectionId, ids]) => ids.length <= sections.find((section) => section._id === sectionId).capacity));
console.log('Allocation distribution tests passed: balanced, capacity-aware distribution');
