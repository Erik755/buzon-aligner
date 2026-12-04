async function load() {
  const msgs = await (await fetch('/api/messages')).json();
  const list = document.getElementById('list');
  list.textContent = '';
  for (const m of msgs) {
    const li = document.createElement('li');
    const h = document.createElement('strong'); h.textContent = m.title;
    const s = document.createElement('span'); s.className = 'status ' + m.status; s.textContent = m.status;
    const p = document.createElement('p'); p.textContent = m.agent + ': ' + m.body;
    li.append(h, ' ', s, p);
    if (m.status === 'pending') {
      for (const [label, act] of [['Approve', 'approve'], ['Reject', 'reject']]) {
        const b = document.createElement('button'); b.textContent = label;
        b.onclick = async () => { await fetch(`/api/messages/${m.id}/${act}`, { method: 'POST', body: '{}' }); load(); };
        li.append(b, ' ');
      }
    }
    const hist = document.createElement('small');
    hist.textContent = m.history.map(e => e.event + ' ' + e.at.slice(0, 16).replace('T', ' ')).join(' > ');
    li.append(hist); list.append(li);
  }
}
document.getElementById('new').onsubmit = async e => {
  e.preventDefault();
  await fetch('/api/messages', { method: 'POST', body: JSON.stringify({ agent: agent.value, title: title.value, body: body.value }) });
  e.target.reset(); load();
};
load();
