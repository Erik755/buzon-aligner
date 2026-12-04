import fs from 'node:fs';
import { createHash } from 'node:crypto';

export const GENESIS = '0'.repeat(64);

// Deterministic JSON: sorted keys, so the same entry always hashes the same.
export function canonical(v) {
  if (v === null || typeof v !== 'object') return JSON.stringify(v);
  if (Array.isArray(v)) return '[' + v.map(canonical).join(',') + ']';
  return '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + canonical(v[k])).join(',') + '}';
}

export function hashEntry(seq, prev, id, event) {
  return createHash('sha256').update(canonical({ seq, prev, id, event })).digest('hex');
}

// Parse a log buffer. Returns the valid entries and the byte length of the valid prefix.
// A line is valid only if it is complete (ends in \n), parses, links to the previous
// hash, has the next seq, and its own hash matches. The first bad line ends the prefix.
export function scan(buf) {
  const text = buf.toString('utf8');
  const entries = [];
  let prev = GENESIS, validBytes = 0, pos = 0;
  while (pos < text.length) {
    const nl = text.indexOf('\n', pos);
    if (nl === -1) break; // torn tail: no terminator
    const line = text.slice(pos, nl);
    let e;
    try { e = JSON.parse(line); } catch { break; }
    if (!e || e.seq !== entries.length + 1 || e.prev !== prev ||
        e.hash !== hashEntry(e.seq, e.prev, e.id, e.event)) break;
    entries.push(e);
    prev = e.hash;
    pos = nl + 1;
    validBytes = Buffer.byteLength(text.slice(0, pos), 'utf8');
  }
  return { entries, validBytes, tornBytes: buf.length - validBytes };
}

// Default I/O: real append + fsync. Tests swap in a faulty one.
export const realIO = {
  append(path, data) {
    const fd = fs.openSync(path, 'a');
    try { fs.writeSync(fd, data); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
  },
  truncate(path, n) {
    const fd = fs.openSync(path, 'r+');
    try { fs.ftruncateSync(fd, n); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
  },
};

export class DecisionLog {
  constructor(path, io = realIO) {
    this.path = path;
    this.io = io;
    this.recover();
  }

  // On open: keep the valid prefix, drop any torn or corrupt tail.
  recover() {
    const buf = fs.existsSync(this.path) ? fs.readFileSync(this.path) : Buffer.alloc(0);
    const { entries, validBytes, tornBytes } = scan(buf);
    if (tornBytes > 0) this.io.truncate(this.path, validBytes);
    this.entries = entries;
    this.byId = new Map(entries.map(e => [e.id, e]));
    this.recovered = { tornBytes };
  }

  // Append an event. `id` makes retries safe: re-appending the same id after a
  // crash returns the existing entry instead of duplicating the decision.
  append(id, event) {
    if (typeof id !== 'string' || !id) throw new Error('id required');
    const existing = this.byId.get(id);
    if (existing) return existing;
    const prev = this.entries.length ? this.entries.at(-1).hash : GENESIS;
    const seq = this.entries.length + 1;
    const e = { seq, prev, id, event, hash: hashEntry(seq, prev, id, event) };
    this.io.append(this.path, JSON.stringify(e) + '\n'); // may throw mid-write
    this.entries.push(e);
    this.byId.set(id, e);
    return e;
  }

  verify() {
    const { entries, tornBytes } = scan(fs.readFileSync(this.path));
    return { ok: tornBytes === 0, length: entries.length, head: entries.at(-1)?.hash ?? GENESIS };
  }
}
