import test from 'node:test';
import assert from 'node:assert/strict';
import { initialState, reduce } from '../src/rules.js';

const run = evs => evs.reduce((s, e, i) => reduce(s, e, i + 1), initialState());
const hi = { type: 'submit', req: 'x', agent: 'a', action: 'wipe', risk: 'high' };

test('low risk is auto-approved', () => {
  assert.equal(run([{ ...hi, risk: 'low' }]).requests.x.status, 'approved');
});
test('high risk needs two different humans', () => {
  assert.equal(run([hi, { type: 'approve', req: 'x', by: 'e' }]).requests.x.status, 'pending');
  assert.equal(run([hi, { type: 'approve', req: 'x', by: 'e' }, { type: 'approve', req: 'x', by: 'm' }]).requests.x.status, 'approved');
});
test('same approver twice, or the agent itself, does not count', () => {
  const s = run([hi, { type: 'approve', req: 'x', by: 'e' }, { type: 'approve', req: 'x', by: 'e' }, { type: 'approve', req: 'x', by: 'a' }]);
  assert.equal(s.requests.x.status, 'pending'); assert.equal(s.violations.length, 2);
});
test('reject needs a reason and is final', () => {
  assert.equal(run([hi, { type: 'reject', req: 'x', by: 'e' }]).requests.x.status, 'pending');
  const s = run([hi, { type: 'reject', req: 'x', by: 'e', reason: 'no' }, { type: 'approve', req: 'x', by: 'm' }]);
  assert.equal(s.requests.x.status, 'rejected');
});
test('reduce does not mutate its input', () => {
  const s0 = initialState(); const before = JSON.stringify(s0);
  reduce(s0, hi, 1); assert.equal(JSON.stringify(s0), before);
});
