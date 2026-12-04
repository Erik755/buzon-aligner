// Rule engine: a pure reducer. State is derived only from the ordered events,
// so replaying the same log always gives the same result.
//
// Events:
//   { type:'submit',  req, agent, action, risk:'low'|'high' }
//   { type:'approve', req, by }
//   { type:'reject',  req, by, reason }
// Rules:
//   low risk  -> auto-approved at submit
//   high risk -> needs 2 approvals from 2 DIFFERENT humans (the submitting agent cannot approve)
//   reject needs a reason and is final; decisions on a closed request are ignored (logged as a violation)
export const REQUIRED_APPROVALS = { low: 0, high: 2 };

export function initialState() { return { requests: {}, violations: [] }; }

export function reduce(state, ev, seq) {
  const s = structuredClone(state);
  const bad = why => { s.violations.push({ seq, type: ev.type, req: ev.req, why }); return s; };
  if (ev.type === 'submit') {
    if (s.requests[ev.req]) return bad('duplicate request');
    if (!(ev.risk in REQUIRED_APPROVALS)) return bad('unknown risk');
    const r = { req: ev.req, agent: ev.agent, action: ev.action, risk: ev.risk,
                approvals: [], status: 'pending', reason: null };
    if (ev.risk === 'low') { r.status = 'approved'; r.auto = true; }
    s.requests[ev.req] = r;
    return s;
  }
  const r = s.requests[ev.req];
  if (!r) return bad('unknown request');
  if (r.status !== 'pending') return bad('request already ' + r.status);
  if (ev.type === 'approve') {
    if (ev.by === r.agent) return bad('agent cannot approve its own request');
    if (r.approvals.includes(ev.by)) return bad('same approver twice');
    r.approvals.push(ev.by);
    if (r.approvals.length >= REQUIRED_APPROVALS[r.risk]) r.status = 'approved';
    return s;
  }
  if (ev.type === 'reject') {
    if (!ev.reason) return bad('reject needs a reason');
    r.status = 'rejected'; r.reason = ev.reason; r.rejectedBy = ev.by;
    return s;
  }
  return bad('unknown event type');
}

export function replay(entries) {
  return entries.reduce((st, e) => reduce(st, e.event, e.seq), initialState());
}
