'use strict';
const test = require('node:test');
const assert = require('node:assert');
const http = require('http');
const { createStore } = require('./store');
const { createServer } = require('./server');

test('add and approve', () => {
  const s = createStore(null);
  const m = s.add('a', 'task', 'x');
  assert.strictEqual(m.status, 'pending');
  assert.strictEqual(s.decide(m.id, 'approved').status, 'approved');
  assert.throws(() => s.decide(m.id, 'rejected'), /already decided/);
});
test('reject and validation', () => {
  const s = createStore(null);
  assert.throws(() => s.add('', ''), /required/);
  const m = s.add('a', 't');
  assert.strictEqual(s.decide(m.id, 'rejected').history.length, 2);
  assert.throws(() => s.decide(99, 'approved'), /not found/);
});
test('http flow', async () => {
  const srv = createServer(createStore(null));
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const port = srv.address().port;
  const call = (method, p, body) => new Promise(res => {
    const rq = http.request({ port, path: p, method, host: '127.0.0.1' }, r => { let d = ''; r.on('data', c => d += c); r.on('end', () => res({ code: r.statusCode, json: JSON.parse(d) })); });
    rq.end(body ? JSON.stringify(body) : undefined);
  });
  const created = await call('POST', '/api/messages', { agent: 'agent-alpha', title: 'hi' });
  assert.strictEqual(created.code, 201);
  const ok = await call('POST', `/api/messages/${created.json.id}/approve`, {});
  assert.strictEqual(ok.json.status, 'approved');
  srv.close();
});
