// node --test portfolio/sim.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { System, BREAKABLE, QUEUE_MAX } from './sim.js';
const rng = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
const run = (sys, sec, each) => { for (let t = 0; t < sec; t += 1 / 60) { each?.(); sys.step(1 / 60); } };

test('chaos: nothing is lost or done twice, and everything drains', () => {
  for (let seed = 1; seed <= 25; seed++) {
    const r = rng(seed), sys = new System(rng(seed + 99)); sys.rate = 1 + r() * 5;
    run(sys, 120, () => {
      if (r() < .02) sys.break(BREAKABLE[Math.floor(r() * BREAKABLE.length)]);
      if (r() < .002) sys.approve();
      assert.equal(sys.lost, 0);
      assert.ok(sys.queue.length + sys.incoming <= QUEUE_MAX + 5);
      assert.ok(sys.servers.every(s => s.load >= 0));
    });
    sys.rate = 0; run(sys, 400);
    assert.equal(sys.done, sys.arrived, 'seed ' + seed); assert.equal(sys.duplicates, 0); assert.equal(sys.live.size, 0);
  }
});
test('a calm system keeps up without the third worker', () => {
  const s = new System(rng(5)); run(s, 90);
  assert.ok(s.waiting < 22, 'waiting ' + s.waiting); assert.equal(s.retried, 0); assert.equal(s.agents[2].awake, false);
});
test('heavy traffic wakes the third worker', () => {
  const s = new System(rng(5)); s.rate = 4; let woke = false; run(s, 40, () => { woke ||= s.agents[2].awake; }); assert.ok(woke);
});
test('the copy takes over when the main store dies', () => {
  const s = new System(rng(5)); run(s, 20); s.break('p'); run(s, 3); assert.equal(s.leader, 'r'); const d = s.done; run(s, 5); assert.ok(s.done > d);
});

test('a weak AI answer is sent back, redone and still finishes once', () => {
  const s = new System(rng(5)); let failed = null; s.onCheck = (m, ok) => { if (!ok) failed ??= m; };
  run(s, 60); assert.ok(failed, 'some answers fail'); assert.ok(s.redone > 0); assert.equal(failed.state, 'done'); assert.equal(s.duplicates, 0); assert.equal(s.lost, 0);
});
