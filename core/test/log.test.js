import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { DecisionLog, scan } from '../src/log.js';
import { replay } from '../src/rules.js';
import { WORKLOAD, tmp, crashingIO, Crash } from './helpers.js';

// Reference: the workload written with no crash at all.
function reference() {
  const log = new DecisionLog(tmp());
  for (const [id, ev] of WORKLOAD) log.append(id, ev);
  return { bytes: fs.readFileSync(log.path), state: replay(log.entries), head: log.verify().head };
}
const REF = reference();

test('reference run: rules behave', () => {
  const r = REF.state.requests;
  assert.equal(r.r1.status, 'approved'); assert.equal(r.r1.auto, true);
  assert.equal(r.r2.status, 'approved'); assert.deepEqual(r.r2.approvals, ['erik', 'maria']);
  assert.equal(r.r3.status, 'rejected'); assert.equal(r.r3.reason, 'no tests yet');
  assert.equal(r.r4.status, 'approved');
  assert.equal(REF.state.violations.length, 2);
});

test('replay is deterministic and does not touch the log', () => {
  const { entries } = scan(REF.bytes);
  const a = JSON.stringify(replay(entries)), b = JSON.stringify(replay(entries));
  assert.equal(a, b);
  assert.equal(a, JSON.stringify(REF.state));
});

test('log survives close and reopen unchanged', () => {
  const log = new DecisionLog(tmp());
  for (const [id, ev] of WORKLOAD) log.append(id, ev);
  const again = new DecisionLog(log.path);
  assert.equal(again.recovered.tornBytes, 0);
  assert.deepEqual(again.entries, log.entries);
});

// Failure injection: crash at EVERY byte offset of EVERY append.
test('crash at every byte of every write: recover, retry, history identical to reference', () => {
  let cases = 0;
  for (let k = 1; k <= WORKLOAD.length; k++) {
    const lineLen = REF.bytes.toString().split('\n')[k - 1].length + 1;
    for (let keep = 0; keep < lineLen; keep++) {      // keep=0: died before any byte; keep=lineLen-1: only the \n missing
      const p = tmp();
      let log = new DecisionLog(p, crashingIO(k, keep));
      let crashed = false;
      try { for (const [id, ev] of WORKLOAD) log.append(id, ev); } catch (e) { if (!(e instanceof Crash)) throw e; crashed = true; }
      assert.ok(crashed);
      // restart: recover, then the producer retries the whole workload (ids make this safe)
      log = new DecisionLog(p);
      for (const [id, ev] of WORKLOAD) log.append(id, ev);
      assert.deepEqual(fs.readFileSync(p), REF.bytes, `bytes differ (append ${k}, kept ${keep})`);
      assert.equal(log.verify().head, REF.head);
      assert.deepEqual(replay(log.entries), REF.state);
      cases++;
    }
  }
  assert.ok(cases > 500, `ran ${cases} crash cases`);
  console.log(`  crash cases passed: ${cases}`);
});

test('retrying an already-written id does not duplicate', () => {
  const log = new DecisionLog(tmp());
  const [id, ev] = WORKLOAD[0];
  const a = log.append(id, ev), b = log.append(id, ev);
  assert.equal(a, b);
  assert.equal(log.entries.length, 1);
});

test('tampering with a past entry is detected, history after it is dropped', () => {
  const p = tmp();
  const log = new DecisionLog(p);
  for (const [id, ev] of WORKLOAD) log.append(id, ev);
  const lines = fs.readFileSync(p, 'utf8').split('\n');
  lines[3] = lines[3].replace('"erik"', '"mallory"');       // edit entry 4
  fs.writeFileSync(p, lines.join('\n'));
  assert.equal(scan(fs.readFileSync(p)).entries.length, 3);
  const reopened = new DecisionLog(p);
  assert.equal(reopened.entries.length, 3);
  assert.ok(reopened.recovered.tornBytes > 0);
});

test('swapping or deleting entries breaks the chain', () => {
  const p = tmp();
  const log = new DecisionLog(p);
  for (const [id, ev] of WORKLOAD) log.append(id, ev);
  const lines = fs.readFileSync(p, 'utf8').split('\n');
  lines.splice(2, 1);                                         // delete entry 3
  fs.writeFileSync(p, lines.join('\n'));
  assert.equal(scan(fs.readFileSync(p)).entries.length, 2);
});
