import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { StudentEnrollment } from '../models/StudentEnrollment.js';
import { buildAllocationMatrixPipeline } from '../controllers/allocation.controller.js';

const uri = process.env.MONGODB_URI;
assert.match(uri || '', /edutrust_allocation_disposable/i, 'MONGODB_URI must be an allocation disposable database');
await mongoose.connect(uri);

try {
  const query = { institutionId: new mongoose.Types.ObjectId(), status: 'ACTIVE' };
  const pipeline = buildAllocationMatrixPipeline({ query, page: 1, limit: 25, search: 'student', sort: 'student', order: 'asc' });
  const explanation = await StudentEnrollment.collection.aggregate(pipeline).explain('executionStats');
  const stages = JSON.stringify(explanation);
  assert.match(stages, /executionStats|executionTimeMillis/);
  const winningPlans = stages.match(/IXSCAN|COLLSCAN/g) || [];
  console.log(`Allocation matrix explain completed: ${winningPlans.join(', ') || 'no scan stage reported'}, execution statistics captured`);
} finally {
  await mongoose.disconnect();
}
