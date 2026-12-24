// Draws chaos.js as a flat marble track. Positions are in a 1200 x 520 space that turns on its side for phones.
const BLUE = '#3450ee', RED = '#e4002b', INK = '#151a45', SUN = '#ffd21f', MINT = '#cdf3e2';
const LANE = [70, 180, 290, 400], WX = 530, GATE = [700, 235], KITCHEN = [805, 235], SW = [905, 235], DB = [[1050, 120], [1050, 350]], LOOP = [235, 420], Q0 = [110, 235], Q1 = [385, 235];
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const bez = (a, b, c, d, t) => { const u = 1 - t; return [0, 1].map(i => u * u * u * a[i] + 3 * u * u * t * b[i] + 3 * u * t * t * c[i] + t * t * t * d[i]); };
const soft = (a, b) => t => bez(a, [(a[0] + b[0]) / 2, a[1]], [(a[0] + b[0]) / 2, b[1]], b, t), line = (a, b) => t => mix(a, b, t);
const W = i => [WX, LANE[i]], back = t => bez(KITCHEN, [800, 560], [480, 500], [LOOP[0] + 52, LOOP[1]], t), lift = t => bez([LOOP[0], LOOP[1] - 52], [LOOP[0], 300], [330, 300], Q1, t);
const PATHS = [line([-60, 235], Q0), line(Q0, Q1), ...LANE.flatMap((_, i) => [soft(Q1, W(i)), soft(W(i), GATE)]), line(GATE, SW), ...DB.flatMap(d => [soft(SW, d), line(d, [1260, d[1]])]), back, lift];

export function createView(canvas, lab, onBreak) {
  const g = canvas.getContext('2d'); let k = 1, w = 0, h = 0, tall = false, arm = 0, gate = 0, hover = null; const tip = [0, 0, 0, 0, 0, 0];
  const P = ([u, v]) => tall ? [v * k + (w - 520 * k) / 2, u * h / 1200] : [u * k, v * k];
  const nodes = [...LANE.map((v, i) => ({ at: [WX, v], r: 50, go: () => onBreak('server', i) })), ...DB.map((at, i) => ({ at, r: 56, go: () => onBreak('db', i) })), { at: KITCHEN, r: 54, go: () => onBreak('bank') }];
  const hit = e => { const b = canvas.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top; return nodes.find(n => { const p = P(n.at); return Math.hypot(p[0] - x, p[1] - y) < n.r * Math.max(k, .6); }) ?? null; };
  canvas.onpointermove = e => { hover = hit(e); canvas.style.cursor = hover ? 'pointer' : ''; }; canvas.onpointerleave = () => { hover = null; }; canvas.onclick = e => hit(e)?.go();
  const stroke = (f, wid, col, n = 26) => { g.beginPath(); for (let i = 0; i <= n; i++) g.lineTo(...P(f(i / n))); g.lineWidth = wid; g.strokeStyle = col; g.stroke(); };
  const say = (t, at, dy, col = INK, dx = 0) => { const p = P(at); g.fillStyle = col; g.font = `650 ${tall ? 14 : Math.max(14, 17 * k)}px "Funnel Sans",sans-serif`; g.textAlign = 'center'; const x = Math.max(g.measureText(t).width / 2 + 2, Math.min(w - g.measureText(t).width / 2 - 2, p[0] + dx)); g.lineWidth = 6; g.strokeStyle = MINT; g.strokeText(t, x, p[1] + dy); g.fillText(t, x, p[1] + dy); };
  function place(r) { // where a marble is, in track space
    const t = r.t, e = t * t * (3 - 2 * t);
    switch (r.st) {
      case 'in': return mix([-60, 235], Q0, t); case 'queue': return mix(Q0, Q1, r.pos); case 'away': return bez(Q0, [90, 60], [20, 60], [-60, 120], t);
      case 'toW': return soft(Q1, W(r.lane))(e); case 'work': return W(r.lane); case 'toB': return t < .7 ? soft(W(r.lane), GATE)(t / .7) : mix(GATE, KITCHEN, (t - .7) / .3); case 'lost': return KITCHEN;
      case 'back': return mix(r.from ?? Q1, Q1, e); case 'toL': return back(e); case 'fromL': return lift(e);
      case 'loop': { const a = lab.time * 2.4 + r.id * 1.9; return [LOOP[0] + Math.cos(a) * 52, LOOP[1] + Math.sin(a) * 52]; }
      case 'toD': return t < .35 ? mix(KITCHEN, SW, t / .35) : soft(SW, DB[r.d])((t - .35) / .65); case 'bounce': return soft(SW, DB[r.d])(1 - t); case 'hold': return mix(SW, KITCHEN, Math.min(lab.hold.indexOf(r), 6) * .09); case 'out': return mix(DB[r.d], [1270, DB[r.d][1]], t);
    }
    return [-99, -99];
  }
  function pizza(x, y, s) { // a whole pizza with one slice pulled out
    g.save(); g.translate(x, y); g.scale(s, s); for (const [from, to, dx, dy] of [[.1, 5.4, 0, 0], [5.5, 6.28, 6, -3]]) { g.fillStyle = '#ff8a00'; g.beginPath(); g.moveTo(dx, dy); g.arc(dx, dy, 32, from, to); g.fill(); g.fillStyle = SUN; g.beginPath(); g.moveTo(dx, dy); g.arc(dx, dy, 26, from, to); g.fill(); }
    g.fillStyle = RED; for (const [a, b] of [[-12, -12], [8, 13], [-13, 8], [2, -17], [20, -5]]) { g.beginPath(); g.arc(a, b, 4.6, 0, 7); g.fill(); } g.restore();
  }
  function block(i, at, wd, ht, state, body) { // shared tilt for anything that breaks
    tip[i] += ((state === 'down' ? 1 : 0) - tip[i]) * .16; const p = P(at), s = Math.max(k, .62); g.save(); g.translate(p[0], p[1] + tip[i] * 7 * s); g.rotate(tip[i] * .24); g.scale(s, s); if (hover && hover.at[0] === at[0] && hover.at[1] === at[1]) g.scale(1.07, 1.07);
    g.lineWidth = 4; g.strokeStyle = state === 'down' ? RED : BLUE; g.fillStyle = state === 'down' ? RED : state === 'off' ? MINT : BLUE; body(state, wd, ht); g.restore();
  }
  return {
    resize() { const d = Math.min(2, devicePixelRatio || 1); w = canvas.clientWidth; h = canvas.clientHeight; tall = h > w; k = tall ? w / 520 : Math.min(w / 1200, h / 520); canvas.width = w * d; canvas.height = h * d; g.setTransform(d, 0, 0, d, 0, 0); },
    draw() {
      g.clearRect(0, 0, w, h); g.lineCap = 'round'; g.lineJoin = 'round'; const rail = Math.max(9, 14 * k);
      for (const f of PATHS) stroke(f, rail, BLUE); stroke(t => [LOOP[0] + Math.cos(t * 6.2832) * 52, LOOP[1] + Math.sin(t * 6.2832) * 52], rail, BLUE, 40);
      for (const f of PATHS) stroke(f, rail * .52, MINT); stroke(t => [LOOP[0] + Math.cos(t * 6.2832) * 52, LOOP[1] + Math.sin(t * 6.2832) * 52], rail * .52, MINT, 40);
      // the circuit breaker is a bridge that lifts
      const open = lab.breaker.state === 'open' ? 1 : lab.breaker.state === 'half' ? .45 : 0; gate += (open - gate) * .14; const A = P([672, 235]), B = P([738, 235]), a = Math.atan2(B[1] - A[1], B[0] - A[0]) - gate * .95, l = Math.hypot(B[0] - A[0], B[1] - A[1]);
      if (gate > .03) { g.lineWidth = rail * 1.5; g.strokeStyle = MINT; g.beginPath(); g.moveTo(...A); g.lineTo(...B); g.stroke(); } g.lineWidth = rail; g.strokeStyle = gate > .3 ? RED : BLUE; g.beginPath(); g.moveTo(...A); g.lineTo(A[0] + Math.cos(a) * l, A[1] + Math.sin(a) * l); g.stroke();
      // the switch points at whichever database is in charge
      arm += (lab.leader - arm) * .12; { const s = P(SW), q = soft(SW, mix(DB[0], DB[1], arm)), e = P(q(.42)); g.lineWidth = rail * .62; g.strokeStyle = INK; g.beginPath(); g.moveTo(...s); g.quadraticCurveTo(...P(q(.2)), ...e); g.stroke(); g.fillStyle = INK; g.beginPath(); g.arc(...s, rail * .7, 0, 7); g.fill(); }

      const rad = Math.max(6.5, 11 * k), marbles = [...lab.live].map(r => { r.at = place(r); return r; }), under = r => r.st === 'work' || r.st === 'lost', dot = r => {
        const p = P(r.at), bad = r.bad || ['lost', 'toL', 'loop', 'away'].includes(r.st), jit = r.st === 'lost' ? Math.sin(r.t * 40) * 2 : 0; g.globalAlpha = r.st === 'away' ? 1 - r.t : 1;
        g.beginPath(); g.arc(p[0] + jit, p[1], rad, 0, 7); g.fillStyle = bad ? RED : r.mark ? SUN : INK; g.fill(); if (r.mark) { g.lineWidth = 2.5; g.strokeStyle = INK; g.stroke(); } g.beginPath(); g.arc(p[0] + jit - rad * .32, p[1] - rad * .34, rad * .26, 0, 7); g.fillStyle = '#ffffffcc'; g.fill(); g.globalAlpha = 1; };
      marbles.filter(r => !under(r)).forEach(dot);

      lab.workers.forEach((n, i) => block(i, W(i), 92, 66, n.down ? 'down' : n.on ? 'on' : 'off', (s, a, b) => {
        g.beginPath(); g.roundRect(-a / 2, -b / 2, a, b, 18); g.fill(); g.stroke(); const c = s === 'off' ? BLUE : '#fff'; g.fillStyle = g.strokeStyle = c; g.lineWidth = 5; const busy = n.job?.st === 'work';
        for (const x of [-17, 17]) { g.beginPath(); if (s === 'down') { g.moveTo(x - 6, -6); g.lineTo(x + 6, 6); g.moveTo(x + 6, -6); g.lineTo(x - 6, 6); g.stroke(); } else if (s === 'off') { g.moveTo(x - 7, 2); g.lineTo(x + 7, 2); g.stroke(); } else { g.ellipse(x, busy ? 4 : 0, 7, Math.sin(lab.time * .9 + i * 2) > .99 ? 1.5 : 10, 0, 0, 7); g.fill(); } }
      }));
      lab.workers.forEach((n, i) => say(n.down ? 'Crashed' : n.on ? `Server ${i + 1}` : 'Asleep', W(i), tall ? 42 : 56 * Math.max(k, .72) + 2, n.down ? '#b3001f' : INK));
      { const p = P(KITCHEN), s = Math.max(k, .62); if (lab.silent) { g.strokeStyle = RED; g.lineWidth = 4; for (const q of [0, .5]) { const t = (lab.time * .8 + q) % 1; g.globalAlpha = 1 - t; g.beginPath(); g.arc(...p, (46 + t * 26) * s, 0, 7); g.stroke(); } g.globalAlpha = 1; } g.fillStyle = BLUE; g.beginPath(); g.arc(...p, (hover?.at === KITCHEN ? 49 : 46) * s, 0, 7); g.fill(); pizza(p[0], p[1], s); say(lab.silent ? 'Replies lost' : 'Kitchen', KITCHEN, tall ? 5 : 70 * s, lab.silent ? '#b3001f' : INK, tall ? (lab.silent ? -92 : -66) : 0); }
      DB.forEach((at, i) => { const d = lab.db[i]; block(4 + i, at, 92, 26, d.down ? 'down' : lab.leader === i ? 'on' : 'off', (s, a, b) => { for (const y of [-31, 0, 31]) { g.beginPath(); g.roundRect(-a / 2, y - b / 2, a, b, 13); g.fill(); g.stroke(); } }); say(d.down ? 'Stopped' : lab.leader === i ? 'Main database' : 'Copy', at, tall ? 56 : 74 * Math.max(k, .62), d.down ? '#b3001f' : INK); });
      marbles.filter(r => r.st === 'lost').forEach(r => { r.at = [KITCHEN[0], KITCHEN[1] - 46]; dot(r); });
      say('The line', [230, 235], tall ? 0 : -24 * k - 4, INK, tall ? -56 : 0); say('Retry', LOOP, 6); if (gate > .3) say('Paused', [705, 235], tall ? 4 : 46 * k, '#b3001f', tall ? -52 : 0);
    },
  };
}
