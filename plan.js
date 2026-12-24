// Works out who starts when. Every job waits only for the jobs it needs. Seconds are illustrative.
export const JOBS = {
  stock: [2, []], address: [2, []], allergy: [1, []], oven: [1, ['stock']], driver: [1, ['oven']],
  write: [3, ['stock', 'address', 'allergy']], check: [2, ['write']], send: [1, ['check', 'oven']],
};
export const SLOWER = 3;
export function plan(together, slow = new Set()) {
  const out = {}; let last = 0;
  for (const [id, [secs, needs]] of Object.entries(JOBS)) {
    const time = secs + (slow.has(id) ? SLOWER : 0), start = together ? Math.max(0, ...needs.map(n => out[n].end)) : last;
    out[id] = { start, time, end: last = start + time, key: !together };
  }
  if (together) (function mark(id) { out[id].key = true; for (const n of JOBS[id][1]) if (out[n].end === out[id].start) mark(n); })('send');
  return { jobs: out, wait: out.send.end, end: Math.max(...Object.values(out).map(j => j.end)) };
}
