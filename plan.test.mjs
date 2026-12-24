import test from 'node:test'; import assert from 'node:assert/strict'; import { plan, JOBS, SLOWER } from './plan.js';
const ids = Object.keys(JOBS), sets = [...Array(2 ** ids.length).keys()].map(n => new Set(ids.filter((_, i) => n >> i & 1)));
test('no job ever starts before the jobs it needs, for every mix of slow jobs', () => { for (const s of sets) for (const t of [true, false]) { const { jobs } = plan(t, s); for (const id of ids) for (const n of JOBS[id][1]) assert.ok(jobs[id].start >= jobs[n].end); } });
test('together is never slower than one by one', () => { assert.equal(plan(false).wait, 13); assert.equal(plan(true).wait, 8); for (const s of sets) assert.ok(plan(true, s).wait <= plan(false, s).wait); });
test('slowing a highlighted job always makes the customer wait longer', () => { for (const s of sets) { const p = plan(true, s); for (const id of ids) if (!s.has(id) && p.jobs[id].key) assert.equal(plan(true, new Set([...s, id])).wait, p.wait + SLOWER); } });
test('telling the driver can be slow without the customer noticing', () => assert.equal(plan(true, new Set(['driver'])).wait, 8));
