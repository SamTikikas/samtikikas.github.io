import { guard, emailOk, print, ACTIONS, PROPOSAL } from './guard.js';
import { report } from './report.js';
import { plan } from './plan.js';
const $ = id => document.getElementById(id);
const still = matchMedia('(prefers-reduced-motion: reduce)');
const night = { sent: false, proposal: null, tried: new Set(), planned: false, quiet: null, broken: [], simFrom: 0, labFrom: 0 }; // what this visitor has done; the 9 am report reads it

/* ---------- the product: six printed sheets, drawn with plain 2D matrices ----------
   t is how far apart a sheet is: 0 = flat and lined up, 1 = lifted into the stack. */
const stage = $('stage'), RAD = Math.PI / 180, W = 420, H = 560, GAP = 92;
const tags = Object.fromEntries([...stage.querySelectorAll('.tag')].map(b => [b.dataset.k, b]));
const sheets = [...stage.querySelectorAll('.sheet')].map((el, i, all) => ({ el, i, k: el.dataset.k, tag: tags[el.dataset.k], n: i - (all.length - 1) / 2, t: 0, v: 0, out: 0, fade: 1, stiff: 58 + i * 13 }));
let apart = false, picked = null, box = { w: 1, h: 1 }, turn = 0, turnTo = 0, tilt = 0, tiltTo = 0, raf = 0, last = 0;

function draw() {
  const { w, h } = box, small = w < 560, near = Math.min(w / (small ? 1010 : 900), h / 800), flat = Math.min(w / 460, h / 580, 1.2);
  for (const s of sheets) {
    const a = (-38 * s.t + turn) * RAD, b = (54 + tilt) * s.t * RAD, k = flat + (near - flat) * s.t, z = s.n * GAP * s.t;
    const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
    const m = [ca * k, sa * cb * k, -sa * k, ca * cb * k], cx = (small ? -150 : -92) * k * s.t;
    // a picked sheet slides out along its own width, away from the labels
    const y0 = -z * sb * k, x = cx - s.out * 60 * m[0], y = y0 - s.out * 60 * m[1];
    s.el.style.transform = `matrix(${m.map(v => v.toFixed(4)).join()},${x.toFixed(2)},${y.toFixed(2)})`;
    s.el.style.opacity = s.fade.toFixed(3); s.el.style.setProperty('--t', Math.max(0, Math.min(1, s.t)).toFixed(3));
    if (!s.i) { $('page').style.transform = s.el.style.transform; $('page').style.opacity = Math.max(0, 1 - s.t * 2.2).toFixed(3); }
    // the sheet's thickness: its own edge, repeated straight down the screen
    const det = m[0] * m[3] - m[1] * m[2], ex = -m[2] / det * s.t, ey = m[0] / det * s.t;
    s.el.style.boxShadow = s.t < .02 ? 'none' : [1, 2, 3, 4, 5].map(q => `${(ex * q).toFixed(2)}px ${(ey * q).toFixed(2)}px 0 color-mix(in srgb,var(--c) 62%,transparent)`).join();
    const lx = w / 2 + cx + (m[0] * W + m[2] * H) / 2 + (small ? 8 : 16), ly = h / 2 + y0 + (m[1] * W + m[3] * H) / 2 - 20;
    s.tag.style.transform = `translate(${Math.min(lx, w - s.tag.offsetWidth).toFixed(1)}px,${ly.toFixed(1)}px)`;
    const on = Math.max(0, (s.t - .7) / .3); s.tag.style.opacity = Math.min(1, on); s.tag.style.visibility = on > 0 ? 'visible' : 'hidden';
  }
}
function step(now) {
  const dt = Math.min(.032, (now - last) / 1000 || .016); last = now; let moving = false;
  const ease = (from, to, r) => { const d = to - from; if (Math.abs(d) < .002) return to; moving = true; return from + d * (1 - Math.exp(-dt * r)); };
  for (const s of sheets) {
    const to = apart ? 1 : 0; s.v += ((to - s.t) * s.stiff - s.v * 12.5) * dt; s.t += s.v * dt;
    if (Math.abs(to - s.t) < .0008 && Math.abs(s.v) < .004) { s.t = to; s.v = 0; } else moving = true;
    s.out = ease(s.out, picked === s.k ? 1 : 0, 11); s.fade = ease(s.fade, picked && picked !== s.k ? .2 : 1, 11);
  }
  turn = ease(turn, turnTo, 9); tilt = ease(tilt, tiltTo, 9); draw();
  raf = moving ? requestAnimationFrame(step) : 0;
}
function go() {
  if (still.matches) { for (const s of sheets) { s.t = apart ? 1 : 0; s.v = 0; s.out = picked === s.k ? 1 : 0; s.fade = picked && picked !== s.k ? .2 : 1; } turn = turnTo; tilt = tiltTo; draw(); return; }
  if (!raf) { last = performance.now(); raf = requestAnimationFrame(step); }
}
function pick(k) {
  picked = k; for (const s of sheets) s.tag.classList.toggle('on', s.k === k); go();
}
function open(on) { apart = on; turnTo = tiltTo = 0; $('toggle').textContent = on ? 'Put it together' : 'Take it apart'; if (!on) pick(null); go(); }
let touched = false;
$('toggle').onclick = () => { touched = true; open(!apart); };
for (const s of sheets) { s.tag.onpointerenter = s.tag.onfocus = () => { touched = true; pick(s.k); }; s.tag.onpointerleave = s.tag.onblur = () => pick(null); }

/* drag to turn it; a mouse nudges it a little */
let from = null;
stage.addEventListener('pointerdown', e => { if (e.target.closest('.tag') || !apart) return; from = { x: e.clientX, turn: turnTo }; stage.setPointerCapture(e.pointerId); });
stage.addEventListener('pointermove', e => {
  if (from) { turnTo = Math.max(-34, Math.min(30, from.turn + (e.clientX - from.x) * .16)); go(); }
  else if (e.pointerType === 'mouse' && apart) { const r = stage.getBoundingClientRect(); tiltTo = ((e.clientY - r.top) / r.height - .5) * -7; go(); }
});
for (const n of ['pointerup', 'pointercancel']) stage.addEventListener(n, () => { from = null; });

new ResizeObserver(([e]) => { box = { w: e.contentRect.width, h: e.contentRect.height }; draw(); }).observe(stage);
document.fonts.ready.then(() => setTimeout(() => { if (!touched) open(true); }, 1100)); // show the finished product first, then open it

/* ---------- three requests ---------- */
const tabs = [...document.querySelectorAll('[role=tab]')];
function show(i) { tabs.forEach((t, k) => { t.setAttribute('aria-selected', k === i); t.tabIndex = k === i ? 0 : -1; $('p' + k).classList.toggle('on', k === i); }); }
tabs.forEach((t, i) => {
  t.onclick = () => show(i);
  t.onkeydown = e => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); const n = (i + d + tabs.length) % tabs.length; show(n); tabs[n].focus(); };
});

/* ---------- where you are: the marble in the header sits on the current layer ---------- */
const layers = [...document.querySelectorAll('.layer')], TIME = ['2:14 am', '2:15 am', '2:16 am', '2:17 am', '2:18 am', '9:00 am'];
let here = -2;
function place() {
  const seen = el => el.getBoundingClientRect().top < innerHeight * .45;
  let i = -1; layers.forEach((l, k) => { if (seen(l)) i = k; }); const end = seen($('contact')); if (end) i = 6;
  if (i === here) return; here = i; $('where').textContent = TIME[i] ?? ''; document.querySelector('.mini').setAttribute('aria-label', TIME[i] ? `${TIME[i]}, back to the top` : 'Back to the top'); $('ball').style.transform = `translateY(${i < 0 ? 2 : Math.min(i, 5) * 6 + 7}px)`;
  document.querySelectorAll('.mini path').forEach(p => { p.style.opacity = i < 0 || i > 5 || p.dataset.k === layers[i].id ? 1 : .3; });
}
addEventListener('scroll', place, { passive: true }); addEventListener('resize', place); place();
const near = (el, fn, margin = '0px') => new IntersectionObserver(([e]) => fn(e.isIntersecting), { rootMargin: margin }).observe(el);
const wait = ms => new Promise(r => setTimeout(r, ms));

/* ---------- the blue light: falls through the mission and out of its point, as far as you have scrolled ---------- */
const mission = $('mission'), fall = $('fall');
function drop(always) {
  const r = mission.getBoundingClientRect(); if (!always && (r.bottom < 0 || r.top > innerHeight)) return;
  const t = still.matches ? .72 : Math.max(0, Math.min(1, (innerHeight * .62 - r.top) / (r.height * .98))), wide = r.width > 860;
  const y0 = wide ? r.height * .2 : r.height - 250, y = y0 + (r.height - y0) * t * t, side = wide ? .86 : .5, x = r.width * (.5 + (side - .5) * (1 - Math.max(0, t - .7) / .3));
  fall.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%)`;
}
addEventListener('scroll', () => drop(), { passive: true }); addEventListener('resize', () => drop(true)); document.fonts.ready.then(() => drop(true)); drop(true);

/* ---------- 1 experience: one button, seen from both sides ---------- */
const NOTE = { ready: 'Send it for them.', booked: 'One tap for them. Five jobs for the system.', offline: 'No internet. Now try to send it.', saved: 'Nothing was lost. The message waits on the phone.', synced: 'Back online, and it sent itself. Once.' };
const SCREEN = { ready: ['“Can you send a price for 40 staff by morning?”', 'A message to your business.', 'Send it'], saved: ['Saved on your phone.', 'It sends as soon as you’re back online.', 'Waiting for internet'], booked: ['Got it.', 'We’ll be back to you by morning.', 'Sent'] };
function phone(s, note = s) {
  $('phone').dataset.s = s; night.sent ||= s === 'booked'; $('pnote').textContent = NOTE[note]; $('net').textContent = $('offline').checked ? 'Offline' : 'Online';
  [$('ptext').textContent, $('psub').textContent, $('start').textContent] = SCREEN[s]; $('start').disabled = s !== 'ready';
  [...$('ops').children].forEach((li, i) => { li.className = s === 'booked' || s === 'saved' && i < 3 ? 'did' : ''; li.style.transitionDelay = `${s === 'ready' ? 0 : i * 130}ms`; });
}
$('start').onclick = () => phone($('offline').checked ? 'saved' : 'booked');
$('offline').onchange = () => { const s = $('phone').dataset.s, off = $('offline').checked; if (s === 'saved' && !off) phone('booked', 'synced'); else phone(s, s === 'booked' ? 'booked' : off ? 'offline' : 'ready'); };
const look = v => { $('phone').dataset.v = v; document.querySelectorAll('[data-v][aria-pressed]').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === v)); document.querySelector('.cust').inert = v !== 'customer'; $('ops').inert = v === 'customer'; };
document.querySelectorAll('button[data-v]').forEach(b => { b.onclick = () => look(b.dataset.v); }); look('customer'); phone('ready');

/* ---------- 2 intelligence: scripted agents, a real guard (guard.js) ---------- */
const steps = $('steps'), five = [...steps.children]; let crewRun = 0, approved;
$('code').replaceChildren(...`${emailOk}\n${guard}`.split('\n').map(l => { const s = document.createElement('span'); s.textContent = l || ' '; return s; }));
const SAY = { allowed: 'Allowed', 'needs you': 'Needs you', blocked: 'Blocked' };
const tries = ACTIONS.map(([name, action, why]) => {
  const b = document.createElement('button'), n = document.createElement('span'), v = document.createElement('b'); b.type = 'button'; b.setAttribute('aria-pressed', 'false'); n.textContent = name; b.append(n, v); $('tries').append(b);
  b.onclick = () => { const r = guard(action, approved); if (r === 'blocked') night.tried.add(name); tries.forEach(t => t.b.setAttribute('aria-pressed', t.b === b)); $('why').textContent = `${SAY[r]}. ${r === 'allowed' && action === PROPOSAL ? 'You said yes to exactly this email.' : why}`; };
  return { b, v, action };
});
function judge() { for (const t of tries) { const r = guard(t.action, approved); t.v.textContent = SAY[r]; t.v.className = r === 'allowed' ? 'ok' : r === 'blocked' ? 'no' : 'hold'; } }
function reset() { approved = undefined; judge(); $('why').textContent = 'Pick an action to see why.'; tries.forEach(t => t.b.setAttribute('aria-pressed', 'false')); $('card').hidden = true; $('boss').hidden = false; $('tried1').textContent = `${SAY[guard(ACTIONS[3][1])]}.`; $('tried2').textContent = guard(ACTIONS[2][1]) === 'needs you' ? 'Now it needs a person.' : ''; }
const bossOn = on => { $('boss').classList.toggle('off', !on); $('yes').disabled = $('no').disabled = !on; };
async function crew(quick = false) {
  const me = ++crewRun; reset();
  if (quick || still.matches) { five.forEach(r => r.classList.add('in')); bossOn(true); return; }
  steps.classList.add('live'); five.forEach(r => r.classList.remove('in')); bossOn(false);
  for (let i = 0; i < 5; i++) { await wait(i ? 1000 : 250); if (me !== crewRun) return; five[i].classList.add('in'); if (i === 3) night.tried.add(ACTIONS[3][0]); }
  await wait(500); if (me === crewRun) bossOn(true);
}
const finish = (small, text) => { $('csmall').textContent = small; $('cstate').textContent = text; $('boss').hidden = true; $('card').hidden = false; judge(); $('rerun').focus({ preventScroll: true }); };
$('yes').onclick = () => { approved = print(PROPOSAL); night.proposal = 'sent'; finish('Sent, exactly as you approved it.', 'Your yes covers this one email.'); };
$('no').onclick = () => { night.proposal = 'held'; finish('Nothing was sent.', 'The draft is kept, in case you change your mind.'); };
$('rerun').onclick = () => { crew(); };
if (still.matches || $('crew').getBoundingClientRect().top < innerHeight) crew(true); else { crew(true); steps.classList.add('live'); five.forEach(r => r.classList.remove('in')); bossOn(false); let ran = false; near($('crew'), on => { if (on && !ran) { ran = true; crew(); } }, '0px 0px -25% 0px'); }

/* ---------- 3 orchestration: eight tasks in order. plan.js works out the times ---------- */
const slow = new Set(['research']), jobs = [...document.querySelectorAll('[data-j]')]; let together = false, fills = [];
function playPlan(p, delay) { // fills each bar when its turn comes
  fills.forEach(r => r.cancel()); if (still.matches) return;
  fills = jobs.map(b => { const j = p.jobs[b.dataset.j]; return b.querySelector('u').animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { delay: delay + j.start * 230, duration: j.time * 230, fill: 'backwards' }); });
}
function showPlan(delay = 420) {
  const p = plan(together, slow), full = plan(false, slow).end; $('took').textContent = p.wait;
  for (const b of jobs) { const j = p.jobs[b.dataset.j], bar = b.querySelector('b'); bar.style.left = `${j.start / full * 100}%`; bar.style.width = `${j.time / full * 100}%`; b.classList.toggle('key-job', j.key); b.setAttribute('aria-pressed', slow.has(b.dataset.j)); b.querySelector('small').textContent = `${j.time}s`; }
  document.querySelectorAll('[data-m]').forEach(m => m.setAttribute('aria-pressed', (m.dataset.m === 'all') === together)); playPlan(p, delay); return p;
}
document.querySelectorAll('[data-m]').forEach(m => { m.onclick = () => { together = m.dataset.m === 'all'; night.planned = true; const p = showPlan(), one = plan(false, slow).wait; $('plan-note').textContent = together ? `Same work, ${one - p.wait} seconds sooner. Now tap a task to slow it down.` : 'Every task waits for the one before it, even when it doesn’t need to.'; }; });
jobs.forEach(b => { b.onclick = () => { night.planned = true;
  const id = b.dataset.j, name = b.querySelector('span').textContent, was = plan(together, slow).wait; slow.has(id) ? slow.delete(id) : slow.add(id); const d = showPlan().wait - was;
  $('plan-note').textContent = !slow.has(id) ? `“${name}” is back to normal.` : d ? `“${name}” got slower, so you wait ${d} ${d === 1 ? 'second' : 'seconds'} longer.` : `“${name}” got slower, and you wouldn’t notice. It had time to spare.`;
}; });
showPlan(0); let planSeen = false; near($('plan'), on => { if (on && !planSeen) { planSeen = true; playPlan(plan(together, slow), 150); } }, '0px 0px -25% 0px');

/* ---------- 4 infrastructure: the marble machine, loaded only when it's close ---------- */
let sys, scene, paused = still.matches, runOn = false, mine = null, spin = 0, prev = 0, loading, pushed = 0;
const box3 = document.querySelector('.run'), tell = t => { $('say').textContent = t; };
async function machine() {
  const [{ System, BREAKABLE }, { createScene }] = await Promise.all([import('./sim.js'), import('./scene.js')]);
  sys = new System(); for (let i = 0; i < 60 * 24; i++) sys.step(1 / 60); sys.log.length = 0; night.simFrom = sys.done;
  const breakIt = id => { if (paused) pause(false); if (sys.break(id)) { night.broken.push(() => sys.isDown(id)); scene.burst(id); } };
  $('chaos').onclick = () => { const up = BREAKABLE.filter(id => !sys.isDown(id)); if (up.length) breakIt(up[Math.random() * up.length | 0]); };
  scene = createScene($('view'), sys, $('labels'), breakIt); scene.paint({ body: '#ffc750', deep: '#ea8a00' }); scene.build(Infinity, true); scene.pearl(null);
  const size = () => { scene.resize(); const w = box3.clientWidth, h = box3.clientHeight, tall = w / h < .8; scene.want({ target: Object.assign(scene.vec(), { x: 5.6, y: 2, z: tall ? -2.4 : 0 }), dist: tall ? 104 : 62 * Math.max(1, 1.95 / (w / h)), ox: 0, oy: tall ? 0 : .02 }); scene.jump(); };
  new ResizeObserver(size).observe(box3); size(); box3.classList.add('on'); loop3();
  $('view').addEventListener('webglcontextlost', e => { e.preventDefault(); scene = null; box3.classList.remove('on'); });
}
document.querySelectorAll('[data-r]').forEach(b => { b.onclick = () => { surged = true; if (!sys) return; sys.rate = +b.dataset.r; pause(false); document.querySelectorAll('[data-r]').forEach(x => x.setAttribute('aria-pressed', x === b)); tell({ 1.1: 'Quiet. Two AI workers are plenty.', 1.6: 'Busy, but nobody waits long.', 3.6: 'Here they come. Watch the line grow, and a third AI worker wake up.' }[b.dataset.r]); }; });
function pause(p) { paused = p; $('pause').textContent = p ? 'Run' : 'Pause'; } pause(paused); $('pause').onclick = () => pause(!paused);
$('push').onclick = () => { if (!sys || mine) return; pause(false); const n = sys.live.size; sys.arrived++; sys.enter(); mine = [...sys.live].at(-1); pushed = performance.now(); $('push').disabled = true; tell('Yours is the blue one. Follow it.'); };
let lastLog = '', surged = false; // the crowd arrives by itself, once, a moment after you get there
function surge() { if (surged || paused || !sys) return; surged = true; document.querySelector('[data-r="3.6"]').click(); $('push').click(); }
function loop3() { if (!runOn || !scene) return; prev = performance.now(); requestAnimationFrame(frame3); }
function frame3(t) {
  if (!runOn || !scene) return; const dt = Math.min(.05, Math.max(.001, (t - prev) / 1000)); prev = t;
  if (!paused) for (let left = dt; left > 0; left -= .02) sys.step(Math.min(left, .02));
  $('n-done').textContent = sys.done; $('n-wait').textContent = sys.waiting; $('n-lost').textContent = sys.lost;
  const l = sys.log.at(-1); if (l && l.text !== lastLog) { lastLog = l.text; tell(l.text); }
  if (mine) { const p = scene.where(mine); spin += paused ? 0 : dt * 7; scene.pearl(p && { x: p.x, y: p.y + .5, z: p.z, r: 1.25, spin }); if (mine.state === 'done') { tell(`Yours arrived safely${mine.tries ? `, after ${mine.tries === 1 ? 'one retry' : mine.tries + ' retries'}` : ''}.`); mine = null; scene.pearl(null); $('push').disabled = false; } }
  scene.draw(dt, [], still.matches, null, mine); requestAnimationFrame(frame3);
}
near(box3, on => { if (on) loading ??= machine().catch(e => { console.error(e); tell('This device can’t draw the 3D machine, so here’s a picture of it.'); for (const e of [$('push'), $('chaos'), $('pause'), document.querySelector('#infrastructure .seg')]) e.hidden = true; document.querySelectorAll('#infrastructure .count').forEach(c => { c.hidden = true; }); }); }, '700px');
near(box3, on => { if (on === runOn) return; runOn = on; loop3(); });
near(box3, on => { if (on) setTimeout(surge, 1600); }, '-35% 0px');

/* ---------- 5 reliability: the lab. The rules live in chaos.js, the drawing in chaos-view.js ---------- */
let lab, view, labOn = false, labLoad, labPrev = 0, labShown = -1;
const track = $('track');
function labHud() {
  $('c-done').textContent = lab.done; $('c-live').textContent = lab.waiting; $('c-ref').textContent = lab.refused; $('c-twice').textContent = lab.twice; $('c-bad').classList.toggle('bad', lab.twice > 0);
  const l = lab.log.at(-1); if (!l || l.at === labShown) return; labShown = l.at;
  $('events').replaceChildren(...lab.log.slice(-5).reverse().map(e => { const li = document.createElement('li'), s = document.createElement('span'), i = document.createElement('i'); s.textContent = e.text; i.textContent = e.tag; li.append(s, i); return li; }));
}
function labDo(what, i) {
  if (!lab) return; const main = i ?? lab.leader, w = lab.workers, up = w.map(x => x.down);
  const hit = { server: () => lab.crash(i), bank: () => { const was = lab.silent; lab.mute(); return !was; }, db: () => lab.stopDb(i), rush: () => lab.rush(), twin: () => lab.twin(), fix: () => lab.fix() }[what]();
  if (hit && what === 'server') { const x = w.find((y, k) => y.down && !up[k]); night.broken.push(() => x.down > 0); } else if (hit && what === 'db') night.broken.push(() => lab.db[main].down > 0); else if (hit && what === 'bank') night.broken.push(() => lab.silent > 0);

  if (still.matches) { for (let n = 0; n < 200; n++) lab.step(.02); view.draw(); } labHud(); // without motion, show the result four seconds later
}
document.querySelectorAll('[data-b]').forEach(b => { b.onclick = () => { quietened = true; labDo(b.dataset.b); }; });
let quietened = false; near(track, on => { if (on && !quietened) setTimeout(() => { if (labOn && !quietened) { quietened = true; labDo('bank'); } }, 1500); }, '-30% 0px');
const keysNow = () => { const off = $('nokeys').checked; if (lab) lab.keys = !off; $('keynote').textContent = off ? 'No request numbers now. Lose the email replies and watch people get two.' : 'The numbers are back. From here on, the email service can spot a repeat.'; };
$('nokeys').onchange = keysNow;
async function openLab() {
  const [{ Lab }, { createView }] = await Promise.all([import('./chaos.js'), import('./chaos-view.js')]); await document.fonts.ready;
  lab = new Lab(); lab.keys = !$('nokeys').checked; for (let n = 0; n < 400; n++) lab.step(.02); lab.log.length = 0; night.labFrom = lab.done; view = createView(track, lab, labDo);
  new ResizeObserver(() => { view.resize(); view.draw(); }).observe(track); view.resize(); view.draw(); labHud(); labRun();
}
function labRun() { if (labOn && lab && !still.matches) { labPrev = performance.now(); requestAnimationFrame(labFrame); } }
function labFrame(t) { if (!labOn) return; let dt = Math.min(.05, Math.max(0, (t - labPrev) / 1000)); labPrev = t; for (; dt > 0; dt -= .02) lab.step(Math.min(dt, .02)); view.draw(); labHud(); requestAnimationFrame(labFrame); }
near(track, on => { if (on) labLoad ??= openLab().catch(console.error); }, '700px'); near(track, on => { if (on === labOn) return; labOn = on; labRun(); });

const FATE = { again: 'If the first one arrived, they now have two. Below, the request numbers are now off.', stop: 'It may already be in their inbox. Your team would be working from a guess.', key: 'If it was already sent, the service can say so instead of sending another.' };
document.querySelectorAll('.choices button').forEach(b => { b.onclick = () => {
  document.querySelectorAll('.choices button').forEach(x => x.setAttribute('aria-pressed', x === b)); night.quiet = b.dataset.o; $('verdict').textContent = FATE[night.quiet];
  $('nokeys').checked = night.quiet === 'again'; keysNow(); quietened = true; labDo('bank'); // the choice sets the rule the machine below runs by
}; });

/* ---------- 6 the morning: report.js turns this visitor's night into words ---------- */
let slept = 0;
function morning() {
  if (night.broken.length > slept) { slept = night.broken.length; for (let i = 0; i < 750; i++) { sys?.step(.02); lab?.step(.02); } } // the machines stop when you scroll away; let them finish the night
  const at = plan(together, slow).wait, r = report({ ...night, took: night.planned ? at : 0, slowest: plan(false, slow).wait, best: plan(true, slow).wait, finished: (sys ? sys.done - night.simFrom : 0) + (lab ? lab.done - night.labFrom : 0), lost: sys?.lost ?? 0, broke: night.broken.length, down: night.broken.filter(f => f()).length, waiting: (sys?.person.length ?? 0) + (night.proposal ? 0 : 1), twice: lab?.twice ?? 0 });
  const el = (tag, text, cls) => { const e = document.createElement(tag); if (text !== undefined) e.textContent = text; if (cls) e.className = cls; return e; };
  if (!r) { $('r-title').textContent = 'You skipped the night, so there’s nothing to report.'; const a = el('a', 'Start the night', 'btn'); a.href = '#mission'; return $('report').replaceChildren(a); }
  $('r-title').textContent = r.title; const dl = el('div', undefined, 'rows'), ul = el('ul', undefined, 'told');
  for (const x of r.rows) { const d = el('div'); d.append(el('b', x.num), el('span', x.what), el('p', x.why)); dl.append(d); }
  for (const t of r.told) ul.append(el('li', t));
  const again = document.createElement('a'); again.href = '#contact'; again.className = 'btn'; again.textContent = 'What should happen while you sleep?'; $('report').replaceChildren(dl, ul, el('p', 'Counted from what you did in these simulations. It isn’t a promise about a real system.', 'fine'), again);
}
if (still.matches) near($('crew'), on => { if (on) night.tried.add(ACTIONS[3][0]); });
near($('foundation'), on => { if (on) morning(); }); near($('foundation'), on => { if (on) $('foundation').classList.add('up'); }, '0px 0px -30% 0px');

/* ---------- contact ---------- */
const INBOX = ''; // form service key. While it is empty, Send opens the visitor's own email app instead.
const val = id => $(id).value.trim(), say = t => { $('sent').textContent = t; };
function reach() { // either field is enough; anything typed has to be right
  const tel = val('tel'), email = val('mail'), digits = tel.replace(/\D/g, '').length;
  return { tel, email, bad: tel && (!/^[+\d\s().-]+$/.test(tel) || digits < 7 || digits > 15) ? 'tel' : email && !/^[^\s,;<>@]+@[^\s,;<>@]+\.[^\s,;<>@]{2,}$/.test(email) ? 'mail' : '' };
}
const how = () => document.querySelector('[name=how]:checked').value;
const message = () => {
  const f = new FormData($('brief')), need = f.get('need'), call = how() === 'call';
  return ['Hi Sam,', { call: 'Please call me.', write: 'I’d like to talk about something by message.', review: 'I’d like you to review my system.' }[how()], [need && `What I’d change first: ${need}`, call && f.get('when') && `Good time for a call: ${f.get('when')}`].filter(Boolean).join('\n'), val('more'), [val('tel') && `Phone: ${val('tel')}`, val('mail') && `Email: ${val('mail')}`].filter(Boolean).join('\n')].filter(Boolean).join('\n\n');
};
const fine = () => ['tel', 'mail'].forEach(i => $(i).removeAttribute('aria-invalid'));
const wrong = (id, t) => { fine(); say(t); $(id).setAttribute('aria-invalid', 'true'); $(id).focus(); };
$('brief').oninput = fine;
function start() { const h = how(), call = h === 'call'; $('when').hidden = !call; $('send').textContent = call ? 'Request a call' : 'Send'; }
document.querySelectorAll('[name=how]').forEach(r => { r.onchange = start; }); start();
document.querySelectorAll('[data-call]').forEach(a => { a.onclick = e => { e.preventDefault(); document.querySelector('[value=call]').checked = true; start(); document.querySelector('.two-ways').scrollIntoView({ block: 'center' }); $('tel').focus({ preventScroll: true }); }; });
$('brief').onsubmit = async e => {
  e.preventDefault(); const { email, tel, bad } = reach();
  if (!email && !tel) return wrong(how() === 'call' ? 'tel' : 'mail', 'Add a phone number or an email, so I can reach you.');
  if (bad) return wrong(bad, bad === 'tel' ? 'That phone number doesn’t look right.' : 'That email doesn’t look right. Try name@example.com.');
  fine();
  if (!INBOX) {
    location.href = `mailto:samtikikas@gmail.com?subject=${encodeURIComponent(how() === 'call' ? 'Please call me' : 'A problem for you')}&body=${encodeURIComponent(message())}`;
    $('copy').hidden = false; return say('Your email app should open with the message ready. Press send there. If nothing opened, copy the message and email it to samtikikas@gmail.com.');
  }
  $('send').disabled = true; say('Sending…');
  try {
    const r = await fetch('https://api.web3forms.com/submit', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, signal: AbortSignal.timeout(15000), body: JSON.stringify({ access_key: INBOX, subject: 'New message from your website', name: 'Website visitor', phone: tel, ...(email && { email }), message: message() }) });
    if (!r.ok || !(await r.json()).success) throw 0;
    const call = how() === 'call' && tel; $('brief').reset(); start(); $('copy').hidden = true; say(call ? 'Got it. I’ll call you.' : 'Sent. I’ll get back to you soon.');
  } catch { $('copy').hidden = false; say('I can’t confirm that it was sent. Your message is still here. Copy it and email samtikikas@gmail.com.'); }
  $('send').disabled = false;
};
$('copy').onclick = async () => {
  try { await navigator.clipboard.writeText(message()); say('Copied. Paste it into an email to samtikikas@gmail.com.'); }
  catch { say('Copying was blocked. You can write to samtikikas@gmail.com directly.'); }
};

/* The calendar loads only when someone asks for it. Without JavaScript the link still opens Google's page. */
let opener;
document.querySelectorAll('[data-book]').forEach(a => { a.onclick = e => {
  if (e.ctrlKey || e.metaKey || e.shiftKey || !$('cal').showModal) return;
  e.preventDefault(); opener = a; $('calout').href = a.href;
  if (!$('cal').querySelector('iframe')) {
    const f = document.createElement('iframe'); f.title = 'Pick a time for a call with Sam'; f.src = a.href + '?gv=true';
    f.onload = () => { $('calwait').hidden = true; }; $('calwait').after(f);
  }
  document.documentElement.classList.add('booking'); $('cal').showModal();
}; });
$('calx').onclick = () => $('cal').close();
$('cal').onclick = e => { if (e.target === $('cal')) $('cal').close(); };
$('cal').onclose = () => { document.documentElement.classList.remove('booking'); opener?.focus({ preventScroll: true }); };
