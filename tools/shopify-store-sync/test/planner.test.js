import test from 'node:test';
import assert from 'node:assert/strict';
import {planByStableKey} from '../src/planner.js';

test('planner creates, updates, and skips by stable key without deletes', () => {
  const plan = planByStableKey({
    stage: 'products',
    source: [{id: 's1', handle: 'same', title: 'A'}, {id: 's2', handle: 'changed', title: 'New'}, {id: 's3', handle: 'new', title: 'C'}],
    destination: [{id: 'd1', handle: 'same', title: 'A'}, {id: 'd2', handle: 'changed', title: 'Old'}, {id: 'd3', handle: 'dev-only', title: 'Keep'}],
    key: ({handle}) => handle,
    comparable: ({handle, title}) => ({handle, title}),
  });
  assert.deepEqual(plan.operations.map(({action, key}) => [action, key]), [['skip', 'same'], ['update', 'changed'], ['create', 'new']]);
  assert.equal(plan.operations.some(({key}) => key === 'dev-only'), false);
});
