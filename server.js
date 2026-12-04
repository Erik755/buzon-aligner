'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const { createStore } = require('./store');
const { seed } = require('./seed');

function createServer(store) {
  const send = (res, code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)); };
  const readBody = req => new Promise(r => { let s = ''; req.on('data', c => { s += c; if (s.length > 1e5) req.destroy(); }); req.on('end', () => { try { r(JSON.parse(s || '{}')); } catch { r({}); } }); });
  return http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    try {
      if (req.method === 'GET' && url.pathname === '/api/messages') return send(res, 200, store.list());
      if (req.method === 'POST' && url.pathname === '/api/messages') {
        const b = await readBody(req); return send(res, 201, store.add(b.agent, b.title, b.body));
      }
      const m = url.pathname.match(/^\/api\/messages\/(\d+)\/(approve|reject)$/);
      if (req.method === 'POST' && m) {
        const b = await readBody(req);
        return send(res, 200, store.decide(m[1], m[2] === 'approve' ? 'approved' : 'rejected', b.note));
      }
      if (req.method === 'GET') {
        const file = url.pathname === '/' ? 'index.html' : path.basename(url.pathname);
        const full = path.join(__dirname, file);
        if (['index.html','style.css','app.js'].includes(file) && fs.existsSync(full)) {
          const type = file.endsWith('.js') ? 'text/javascript' : file.endsWith('.css') ? 'text/css' : 'text/html';
          res.writeHead(200, { 'Content-Type': type }); return res.end(fs.readFileSync(full));
        }
      }
      send(res, 404, { error: 'not found' });
    } catch (e) { send(res, 400, { error: e.message }); }
  });
}

if (require.main === module) {
  const store = createStore(path.join(__dirname, 'data', 'db.json'));
  if (store.list().length === 0) seed(store);
  // Bound to localhost only.
  createServer(store).listen(3000, '127.0.0.1', () => console.log('Mini buzon running at http://127.0.0.1:3000'));
}
module.exports = { createServer };
