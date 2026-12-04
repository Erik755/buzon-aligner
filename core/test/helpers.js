import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { realIO } from '../src/log.js';

export const tmp = () => path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'bz-')), 'log.ndjson');

// Made-up workload from two simulated agents.
export const WORKLOAD = [
  ['e1', { type: 'submit', req: 'r1', agent: 'agent-a', action: 'send weekly summary', risk: 'low' }],
  ['e2', { type: 'submit', req: 'r2', agent: 'agent-a', action: 'delete old backups', risk: 'high' }],
  ['e3', { type: 'submit', req: 'r3', agent: 'agent-b', action: 'deploy to staging', risk: 'high' }],
  ['e4', { type: 'approve', req: 'r2', by: 'erik' }],
  ['e5', { type: 'approve', req: 'r2', by: 'erik' }],          // violation: same approver twice
  ['e6', { type: 'approve', req: 'r2', by: 'maria' }],
  ['e7', { type: 'reject', req: 'r3', by: 'erik', reason: 'no tests yet' }],
  ['e8', { type: 'approve', req: 'r3', by: 'maria' }],         // violation: already rejected
  ['e9', { type: 'submit', req: 'r4', agent: 'agent-b', action: 'rotate logs', risk: 'low' }],
];

export class Crash extends Error {}

// IO that dies after writing only `keep` bytes of the Nth append (a torn write).
export function crashingIO(failOnAppend, keep) {
  let n = 0;
  return {
    append(p, data) {
      n++;
      if (n === failOnAppend) { realIO.append(p, data.slice(0, keep)); throw new Crash('simulated crash'); }
      realIO.append(p, data);
    },
    truncate: realIO.truncate,
  };
}
