import test from 'node:test'; import assert from 'node:assert/strict'; import { Lab, LINE_MAX, TRIES_MAX } from './chaos.js';
const rng = s => () => (s = s * 16807 % 2147483647) / 2147483647;
const run = (l, s, each) => { for (let i = 0; i < s * 50; i++) { l.step(.02); each?.(l); } };
const inside = l => [...l.live].filter(r => r.ok && r.st !== 'out').length;
const noLoss = l => assert.equal(l.accepted, l.done + inside(l), 'every accepted order is finished or still inside');

test('random chaos for ten minutes, 30 times: nothing accepted is lost and nobody gets two emails', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const r = rng(seed * 7919), l = new Lab(r);
    run(l, 600, l => { if (r() < .008) [() => l.crash(), () => l.mute(), () => l.stopDb(), () => l.rush(), () => l.twin(), () => l.crash(r() * 4 | 0)][r() * 6 | 0](); noLoss(l); assert.equal(l.twice, 0); });
    l.fix(); run(l, 60); assert.equal(l.twice, 0); assert.ok(l.done > 100); assert.ok(inside(l) < 6, `drains, left ${inside(l)}`);
    for (const op of l.saved) assert.equal(l.emailed.get(op), 1);
  }
});
test('with the request numbers removed, lost replies really do send two emails', () => { const l = new Lab(rng(5)); l.keys = false; run(l, 5); l.mute(); run(l, 40); assert.ok(l.twice > 0); noLoss(l); });
test('the same request twice sends one email', () => { const l = new Lab(rng(3)); l.twin(); run(l, 15); const op = [...l.emailed.keys()].find(k => k.startsWith('twin')); assert.equal(l.emailed.get(op), 1); assert.ok(l.repeats >= 1); });
test('waits grow between tries, and tries are limited', () => { const l = new Lab(() => 0), waits = {}; l.mute(); l.silent = 60; run(l, 58, l => { for (const r of l.live) if (r.wait) (waits[r.id] ??= new Set()).add(`${r.tries}:${r.wait}`); assert.ok([...l.live].every(r => r.tries <= TRIES_MAX)); }); const w = [...waits[1]]; assert.deepEqual(w.slice(0, 3), ['1:1', '2:2', '3:4']); });
test('the breaker opens after three silent replies, then closes after one test request', () => { const l = new Lab(rng(2)), s = new Set(); l.mute(); run(l, 45, l => s.add(l.breaker.state)); assert.deepEqual([...s], ['closed', 'open', 'half']); assert.equal(l.breaker.state, 'closed'); });
test('a flood is turned away at the door and wakes servers, then they sleep again', () => { const l = new Lab(rng(4)); let most = 0; l.rush(); l.flood = 25; run(l, 25, l => { most = Math.max(most, l.workers.filter(w => w.on).length); }); assert.equal(most, 4); assert.ok(l.refused > 0); run(l, 60); assert.equal(l.workers.filter(w => w.on).length, 2); });
test('the copy takes over when the main database stops', () => { const l = new Lab(rng(6)); run(l, 6); l.stopDb(); run(l, 2); assert.equal(l.leader, 1); const d = l.done; run(l, 6); assert.ok(l.done > d); });
