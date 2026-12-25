// A small distributed system. No drawing here: this file only decides what happens.
// Requests are never dropped. They move, wait, get sent again, or finish.
export const QUEUE_MAX = 14;
const HEAL = 10;        // seconds until a broken machine is restarted
const FAILOVER = 1.4;   // seconds until the copy takes over from the main store
const DUR = { 'src-lb': .8, 'lb-s': .95, 's-q': .8, 'q-a': .55, 'a-g': .9, 'g-h': .8, 'g-p': 1, 'g-r': 1 };
const NAME = { s0: 'Server 1', s1: 'Server 2', s2: 'Server 3', q: 'The queue', a0: 'AI worker 1', a1: 'AI worker 2', a2: 'AI worker 3', p: 'Main store', r: 'Second store' };

export class System {
  constructor(random = Math.random) {
    this.random = random;
    this.time = 0; this.rate = 1.6; this.carry = 0; this.next = 1;
    this.arrived = 0; this.done = 0; this.retried = 0; this.door = 0;
    this.live = new Set(); this.finished = new Set(); this.duplicates = 0;
    this.balancer = []; this.spin = 0; this.target = 1;
    this.servers = [0, 1, 2].map(i => ({ id: 's' + i, i, down: 0, load: 0, inside: [] }));
    this.queue = []; this.queueDown = 0; this.incoming = 0;
    this.agents = [0, 1, 2].map(i => ({ id: 'a' + i, i, down: 0, job: null, left: 0, awake: i < 2, idle: 0 }));
    this.gate = []; this.gateWait = 0; this.person = [];
    this.stores = { p: { id: 'p', down: 0 }, r: { id: 'r', down: 0 } };
    this.leader = 'p'; this.failover = 0;
    this.log = []; this.recent = []; this.onDone = null; this.onCheck = null; this.redone = 0;
  }
  say(text) { this.log.push({ at: this.time, text }); if (this.log.length > 30) this.log.shift(); }
  get waiting() { return this.live.size + this.door; }
  get lost() { return this.arrived - this.done - this.live.size - this.door; }
  isDown(id) {
    if (id === 'q') return this.queueDown > 0;
    const n = this.node(id); return !!n && n.down > 0;
  }
  node(id) { return id[0] === 's' ? this.servers[+id[1]] : id[0] === 'a' ? this.agents[+id[1]] : this.stores[id]; }

  /* moving */
  stage(m, name) {
    const last = m.spans.at(-1);
    if (last?.name === name && last.end == null) return;
    if (last && last.end == null) last.end = this.time;
    if (name) m.spans.push({ name, start: this.time, end: null });
  }
  go(m, path, then, back = false) {
    m.state = 'move'; m.path = path; m.back = back; m.t = 0; m.then = then;
    m.dur = DUR[path.replace(/\d/, '')];
  }
  enter() {
    const m = { id: this.next++, risky: this.random() < .14, tries: 0, spans: [], born: this.time };
    this.live.add(m); this.stage(m, 'Front door');
    this.go(m, 'src-lb', () => { m.state = 'in'; this.balancer.push(m); });
  }
  again(m, where) { m.tries++; this.retried++; this.stage(m, where); }

  /* breaking and mending */
  break(id) {
    if (this.isDown(id) || !NAME[id]) return false;
    if (id === 'q') { this.queueDown = HEAL; this.say('The queue stopped. It keeps everything already in line.'); return true; }
    const n = this.node(id); n.down = HEAL;
    if (id[0] === 's') {
      for (const x of n.inside.splice(0)) this.bounce(x.m, n);
      const up = this.servers.filter(s => !s.down).length;
      this.say(up ? `${NAME[id]} is down. The other ${up === 1 ? 'one takes' : 'two take'} its work.` : 'All servers are down. Requests wait at the door.');
    } else if (id[0] === 'a') {
      if (n.job?.state === 'in') this.putBack(n);
      this.say(`${NAME[id]} is down. Its request goes back in line.`);
    } else {
      const other = id === 'p' ? 'r' : 'p';
      if (this.stores[other].down) this.say('Both stores are down. Finished work waits until one is back.');
      else if (this.leader === id) { this.failover = FAILOVER; this.say(`${NAME[id]} is down. The copy is taking over.`); }
      else this.say(`${NAME[id]} is down. Nothing was using it, so nothing changes.`);
    }
    return true;
  }
  bounce(m, s) {
    this.again(m, 'Sent again');
    this.go(m, 'lb-s' + s.i, () => { s.load--; m.state = 'in'; this.balancer.unshift(m); }, true);
  }
  putBack(a) {
    const m = a.job; a.job = null; this.again(m, 'Back in line'); this.incoming++;
    this.go(m, 'q-a' + a.i, () => { this.incoming--; m.state = 'queue'; m.pos = 1; this.queue.unshift(m); }, true);
  }
  redo(m, i) {
    m.tries++; this.redone++; this.incoming++; this.stage(m, 'Failed a check');
    this.go(m, 'a-g' + i, () => this.go(m, 'q-a' + i, () => { this.incoming--; m.state = 'queue'; m.pos = 1; this.queue.unshift(m); }, true), true);
  }
  heal(dt) {
    for (const n of [...this.servers, ...this.agents, this.stores.p, this.stores.r]) {
      if (n.down && (n.down -= dt) <= 0) { n.down = 0; this.say(`${NAME[n.id]} restarted by itself.`); }
    }
    if (this.queueDown && (this.queueDown -= dt) <= 0) { this.queueDown = 0; this.say('The queue is back, with every request still in it.'); }
  }
  fixAll() { this.heal(HEAL + 1); }
  approve() {
    const n = this.person.length;
    for (const x of this.person.splice(0)) this.go(x.m, 'g-h', () => { x.m.state = 'in'; this.gate.push(x.m); }, true);
    return n;
  }

  step(dt) {
    this.time += dt; this.heal(dt);

    for (this.carry += this.rate * dt; this.carry >= 1; this.carry--) { this.arrived++; this.door++; }
    if (this.door && this.balancer.length < 3 && (this.gap = (this.gap ?? 0) - dt) <= 0) { this.door--; this.enter(); this.gap = .16; }

    for (const m of [...this.live]) if (m.state === 'move' && (m.t += dt / m.dur) >= 1) { m.t = 1; m.then(); }

    this.spin -= dt;
    if (this.balancer.length && this.spin <= 0) {
      const s = this.servers.filter(x => !x.down && x.load < 3).sort((a, b) => a.load - b.load || (a.used ?? 0) - (b.used ?? 0))[0];
      if (s) {
        const m = this.balancer.shift(); s.load++; s.used = this.time; this.target = s.i; this.spin = .18;
        this.stage(m, `Server ${s.i + 1}`);
        this.go(m, 'lb-s' + s.i, () => { if (s.down) this.bounce(m, s); else { m.state = 'in'; s.inside.push({ m, left: .55 }); } });
      }
    }
    for (const s of this.servers) {
      if (s.down) continue;
      for (const x of s.inside) x.left -= dt;
      const x = s.inside[0];
      if (x && x.left <= 0 && !this.queueDown && this.queue.length + this.incoming < QUEUE_MAX) {
        s.inside.shift(); s.load--; this.incoming++; this.stage(x.m, 'Queue');
        this.go(x.m, 's-q' + s.i, () => { this.incoming--; x.m.state = 'queue'; x.m.pos = 0; this.queue.push(x.m); });
      }
    }
    this.queue.forEach((m, i) => { const to = 1 - i / QUEUE_MAX; m.pos = Math.min(to, m.pos + dt * .62); });

    const third = this.agents[2];
    if (!third.awake && this.queue.length >= 8) { third.awake = true; third.idle = 0; this.say('The line is long, so a third AI worker woke up.'); }
    if (third.awake && !third.job && this.queue.length < 3) { if ((third.idle += dt) > 5) { third.awake = false; this.say('The line is short again. The third AI worker went back to sleep.'); } }
    for (const a of this.agents) {
      if (a.down) continue;
      const m = a.job;
      if (!m) {
        const head = this.queue[0];
        if (a.awake && head && head.pos >= .985 && !this.queueDown) {
          this.queue.shift(); a.job = head; a.idle = 0; this.stage(head, `AI worker ${a.i + 1}`);
          this.go(head, 'q-a' + a.i, () => { if (a.down) this.putBack(a); else { head.state = 'in'; a.left = .4; } });
        }
      } else if (m.state === 'in' && (a.left -= dt) <= 0 && this.gate.length < 6) {
        a.job = null; this.stage(m, 'Check');
        this.go(m, 'a-g' + a.i, () => {
          const ok = m.tries > 0 || this.random() >= .16; this.onCheck?.(m, ok);
          if (!ok) return this.redo(m, a.i);
          if (!m.risky) { m.state = 'in'; this.gate.push(m); return; }
          this.stage(m, 'Waiting for a person');
          this.go(m, 'g-h', () => { m.state = 'in'; this.person.push({ m, left: 9 }); });
        });
      }
    }
    for (const x of this.person) x.left -= dt;
    if (this.person[0]?.left <= 0) { const x = this.person.shift(); this.go(x.m, 'g-h', () => { x.m.state = 'in'; this.gate.push(x.m); }, true); }

    if (this.stores[this.leader].down) {
      const other = this.leader === 'p' ? 'r' : 'p';
      if (!this.stores[other].down && (this.failover -= dt) <= 0) { this.leader = other; this.say(`${NAME[other]} is in charge now. No requests were lost.`); }
    }
    this.gateWait -= dt;
    if (this.gate.length && this.gateWait <= 0 && !this.stores[this.leader].down) {
      const m = this.gate.shift(), to = this.leader; this.gateWait = .2; this.stage(m, 'Saving');
      this.go(m, 'g-' + to, () => {
        if (this.stores[to].down) { this.again(m, 'Saving again'); this.go(m, 'g-' + to, () => { m.state = 'in'; this.gate.unshift(m); }, true); return; }
        if (this.finished.has(m.id)) this.duplicates++;
        this.finished.add(m.id); this.live.delete(m); this.done++; this.stage(m, null); m.state = 'done';
        this.recent.push(this.time - m.born); if (this.recent.length > 40) this.recent.shift();
        this.onDone?.(m);
      });
    }
  }
}
export const BREAKABLE = Object.keys(NAME);
export const label = id => NAME[id];
