'use strict';
const fs = require('fs');
const path = require('path');

// Tiny JSON-file store. Local only, made-up demo data.
function createStore(file) {
  let data = { nextId: 1, messages: [] };
  if (file && fs.existsSync(file)) data = JSON.parse(fs.readFileSync(file, 'utf8'));
  const save = () => {
    if (!file) return;
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(data, null, 2));
  };
  return {
    list() { return data.messages.slice().reverse(); },
    add(agent, title, body) {
      if (!agent || !title) throw new Error('agent and title are required');
      const msg = { id: data.nextId++, agent: String(agent), title: String(title),
        body: String(body || ''), status: 'pending', createdAt: new Date().toISOString(),
        history: [{ at: new Date().toISOString(), event: 'created' }] };
      data.messages.push(msg); save(); return msg;
    },
    decide(id, decision, note) {
      if (!['approved', 'rejected'].includes(decision)) throw new Error('invalid decision');
      const msg = data.messages.find(m => m.id === Number(id));
      if (!msg) throw new Error('not found');
      if (msg.status !== 'pending') throw new Error('already decided');
      msg.status = decision;
      msg.history.push({ at: new Date().toISOString(), event: decision, note: note ? String(note) : '' });
      save(); return msg;
    },
  };
}
module.exports = { createStore };
