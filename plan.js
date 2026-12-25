// Works out who starts when. Every job waits only for the jobs it needs. Seconds are illustrative.
export const JOBS = {
  research: [2, []], history: [2, []], rules: [1, []], record: [1, ['research']], team: [1, ['record']],
  write: [3, ['research', 'history', 'rules']], check: [2, ['write']], ask: [1, ['check', 'record']],
};
export const SLOWER = 3;
export function plan(together, slow = new Set()) {
  const out = {}; let last = 0;
  for (const [id, [secs, needs]] of Object.entries(JOBS)) {
    const time = secs + (slow.has(id) ? SLOWER : 0), start = together ? Math.max(0, ...needs.map(n => out[n].end)) : last;
    out[id] = { start, time, end: last = start + time, key: !together };
  }
  if (together) (function mark(id) { out[id].key = true; for (const n of JOBS[id][1]) if (out[n].end === out[id].start) mark(n); })('ask');
  return { jobs: out, wait: out.ask.end, end: Math.max(...Object.values(out).map(j => j.end)) };
}
