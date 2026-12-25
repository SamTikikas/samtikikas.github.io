// The reliability lab. No drawing here: this file only decides what happens to each request.
// Assumptions: the email service remembers every request number it has seen, and nothing that was accepted is held only in memory that can vanish.
export const LINE_MAX = 12, TRIES_MAX = 4;
const T = { in: .8, toW: .5, work: .45, toB: .7, lost: 1.3, back: .6, toL: .8, fromL: .6, toD: .8, bounce: .5, out: .6, away: .8 };

export class Lab {
  constructor(random = Math.random) {
    this.random = random; this.time = 0; this.next = 1; this.copy = 0; this.carry = 0; this.keys = true;
    this.live = new Set(); this.queue = []; this.loop = []; this.hold = [];
    this.workers = [0, 1, 2, 3].map(i => ({ i, on: i < 2, down: 0, job: null })); this.idle = 0; this.cool = 0;
    this.breaker = { state: 'closed', fails: 0, until: 0 };
    this.seen = new Set(); this.emailed = new Map(); this.saved = new Set();
    this.db = [{ down: 0 }, { down: 0 }]; this.leader = 0; this.promote = 0;
    this.silent = 0; this.flood = 0;
    this.accepted = 0; this.done = 0; this.refused = 0; this.repeats = 0; this.log = [];
  }
  get waiting() { return this.live.size; }
  get twice() { let n = 0; for (const c of this.emailed.values()) if (c > 1) n++; return n; }
  get healthy() { return !this.silent && !this.flood && this.breaker.state === 'closed' && this.workers.every(w => !w.down) && this.db.every(d => !d.down) && !this.loop.length; }
  say(text, tag = '') { if (this.log.some(l => l.text === text && this.time - l.at < 9)) return; this.log.push({ at: this.time, text, tag }); if (this.log.length > 40) this.log.shift(); }
  go(r, st) { r.from = r.at; r.st = st; r.t = 0; }

  /* what visitors can do */
  send(op = `op${this.next}`, mark = false) { const r = { id: this.next++, op, mark, tries: 0, st: 'in', t: 0, w: null, at: null, from: null }; this.live.add(r); return r; }
  twin() { const op = `twin${this.next}`; this.send(op, true); this.late = { op, at: this.time + .45 }; this.say('The same request arrived twice. Two marbles, one number.', 'same request'); }
  crash(i) {
    const up = this.workers.filter(w => w.on && !w.down); const w = i === undefined ? up.find(w => w.job) ?? up[0] : this.workers[i];
    if (!w || !w.on || w.down) return false; w.down = 8;
    if (w.job) { const r = w.job; w.job = null; r.w = null; this.go(r, 'back'); this.say(`Server ${w.i + 1} crashed mid-job. Its request goes back to the front of the line.`, 'recovery'); } else this.say(`Server ${w.i + 1} crashed. The others carry on.`, 'recovery');
    return true;
  }
  mute() { this.silent = 9; this.say('Emails are still going out, but the service’s replies are getting lost.', 'unclear failure'); }
  stopDb(i = this.leader) {
    const d = this.db[i]; if (d.down) return false; d.down = 10;
    if (i !== this.leader) this.say('The spare database stopped. Nothing was using it.'); else if (this.db[1 - i].down) this.say('Both databases are down. Finished work waits until one is back.', 'failover'); else { this.promote = 1.4; this.say('The main database stopped. The track is switching to the copy.', 'failover'); }
    return true;
  }
  rush() { this.flood = 9; this.say('Traffic is five times higher.', 'overload'); }
  fix() { for (const w of this.workers) w.down = 0; for (const d of this.db) d.down = 0; this.silent = this.flood = 0; if (this.breaker.state === 'open') this.breaker.until = this.time; this.say('Everything is switched back on.'); }

  free(r) { if (r.w) { r.w.job = null; r.w = null; } }
  fail(r) {
    this.free(r); r.tries++; const b = this.breaker;
    if (b.state === 'half' || ++b.fails >= 3 && b.state === 'closed') { b.state = 'open'; b.until = this.time + 4; b.probe = null; this.say('Three requests in a row got no reply, so new ones pause for a moment.', 'circuit breaker'); }
    r.check = r.tries >= TRIES_MAX; const wait = r.check ? 3 : 2 ** (r.tries - 1) + this.random() * .4; r.due = this.time + T.toL + wait; r.wait = wait; this.go(r, 'toL');
    this.say(r.check ? `Request ${r.id} has had four tries. Now I ask the email service what happened instead of guessing.` : `No reply for request ${r.id}. It tries again in ${Math.round(wait)}s.`, r.check ? 'reconciliation' : 'backoff');
  }
  toService(r) {
    const key = this.keys ? r.op : `${r.op}#${++this.copy}`;
    if (this.seen.has(key)) { this.repeats++; this.say(`The service already had request ${r.id}. No second email.`, 'idempotency'); }
    else { this.seen.add(key); const n = (this.emailed.get(r.op) ?? 0) + 1; this.emailed.set(r.op, n); if (n > 1) { r.bad = true; this.say(`Request ${r.id} was sent again. The customer gets two emails.`, 'no request number'); } }
    if (this.silent > 0) { this.go(r, 'lost'); return; }
    const b = this.breaker; if (b.state === 'half') this.say('A test request got through. Everything flows again.', 'circuit breaker'); b.state = 'closed'; b.fails = 0; b.probe = null;
    this.free(r); this.save(r);
  }
  save(r) { if (this.db[this.leader].down) { r.st = 'hold'; r.t = 0; this.hold.push(r); } else { r.d = this.leader; this.go(r, 'toD'); } }
  end(r) { this.live.delete(r); r.st = 'gone'; }

  step(dt) {
    this.time += dt; const heal = (o, k, text, tag) => { if (o[k] > 0 && (o[k] -= dt) <= 0) { o[k] = 0; this.say(text, tag); } };
    for (const w of this.workers) heal(w, 'down', `Server ${w.i + 1} restarted by itself.`, 'recovery');
    this.db.forEach((d, i) => heal(d, 'down', i === this.leader ? 'The database is back.' : 'The old database is back. It’s the spare now.', 'failover'));
    heal(this, 'silent', 'The email service’s replies are getting through again.'); heal(this, 'flood', 'Traffic is back to normal.');
    if (this.db[this.leader].down && !this.db[1 - this.leader].down && (this.promote -= dt) <= 0) { this.leader = 1 - this.leader; this.promote = 1.4; this.say('The copy took over. Work is being saved again.', 'failover'); }
    if (!this.db[this.leader].down) for (const r of this.hold.splice(0)) this.save(r);
    const b = this.breaker; if (b.state === 'open' && this.time >= b.until) { b.state = 'half'; b.probe = null; }

    for (this.carry += dt * (this.flood ? 4.2 : .8); this.carry >= 1; this.carry--) this.send();
    if (this.late && this.time >= this.late.at) { this.send(this.late.op, true); this.late = null; }

    for (const r of [...this.live]) {
      if (r.st === 'queue' || r.st === 'loop' || r.st === 'hold') continue;
      if ((r.t += dt / T[r.st]) < 1) continue; r.t = 1;
      if (r.st === 'in') {
        if (this.queue.length >= LINE_MAX) { this.refused++; this.go(r, 'away'); this.say('The line is full, so new requests are told “busy, try again” straight away.', 'backpressure'); }
        else { this.accepted++; r.ok = true; r.st = 'queue'; r.pos = 0; this.queue.push(r); }
      } else if (r.st === 'away' || r.st === 'out') this.end(r);
      else if (r.st === 'back' || r.st === 'fromL') { r.st = 'queue'; r.pos = 1; const k = this.queue.findIndex(q => q.id > r.id); this.queue.splice(k < 0 ? this.queue.length : k, 0, r); } // oldest first, so nobody waits forever
      else if (r.st === 'toW') this.go(r, 'work'); else if (r.st === 'work') this.go(r, 'toB'); else if (r.st === 'toB') this.toService(r); else if (r.st === 'lost') this.fail(r);
      else if (r.st === 'toL') { r.st = 'loop'; this.loop.push(r); }
      else if (r.st === 'toD') { if (this.db[r.d].down) { this.go(r, 'bounce'); } else { this.saved.add(r.op); this.done++; this.go(r, 'out'); } }
      else if (r.st === 'bounce') this.save(r);
    }
    for (const r of [...this.loop]) if (this.time >= r.due) {
      if (r.check && this.silent > 0) { r.due = this.time + 2; r.wait = 2; continue; }
      this.loop.splice(this.loop.indexOf(r), 1);
      if (r.check && this.emailed.has(r.op)) { this.say(`The service confirms request ${r.id} was sent. Saved, without sending it again.`, 'reconciliation'); this.save(r); } else { r.check = false; this.go(r, 'fromL'); }
    }
    this.queue.forEach((r, i) => { r.pos = Math.min(Math.max(r.pos, 0) + dt * .9, 1 - Math.min(i, LINE_MAX + 2) / (LINE_MAX + 2)); });

    // more servers when the line is long, fewer when it's short
    this.cool -= dt; const on = this.workers.filter(w => w.on).length;
    if (this.queue.length >= 6 && on < 4 && this.cool <= 0) { this.workers[on].on = true; this.cool = 1; this.idle = 0; this.say(`The line is long, so server ${on + 1} woke up.`, 'scaling'); }
    this.idle = this.queue.length < 2 ? this.idle + dt : 0;
    if (this.idle > 4 && on > 2 && !this.workers[on - 1].job && !this.workers[on - 1].down) { this.workers[on - 1].on = false; this.idle = 2; this.say(`The line is short, so server ${on} went back to sleep.`, 'scaling'); }
    for (const w of this.workers) {
      const r = this.queue[0]; if (!w.on || w.down || w.job || !r || r.pos < .97 || b.state === 'open' || b.state === 'half' && b.probe && this.live.has(b.probe) && b.probe.w) continue;
      if (b.state === 'half') b.probe = r; this.queue.shift(); w.job = r; r.w = w; this.go(r, 'toW'); r.lane = w.i;
    }
  }
}
