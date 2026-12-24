import { draft, fixed, careful, check, start, hurt, TESTS, ASK_FIRST } from './build.js';
import { plan } from './plan.js';
const $ = id => document.getElementById(id);
const still = matchMedia('(prefers-reduced-motion: reduce)');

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
const layers = [...document.querySelectorAll('.layer')], names = [...document.querySelectorAll('.names a')];
let here = -2;
function place() {
  let i = -1; layers.forEach((l, k) => { if (l.getBoundingClientRect().top < innerHeight * .45) i = k; }); if ($('contact').getBoundingClientRect().top < innerHeight * .45) i = 6;
  if (i === here) return; here = i; names.forEach((n, k) => { n.classList.toggle('on', k === i); k === i ? n.setAttribute('aria-current', 'true') : n.removeAttribute('aria-current'); });
  const nm = names[i]?.textContent ?? ''; $('where').textContent = nm; document.querySelector('.mini').setAttribute('aria-label', nm ? `${nm}, back to the six layers` : 'Back to the six layers'); $('ball').style.transform = `translateY(${i < 0 ? 2 : Math.min(i, 5) * 6 + 7}px)`;
  document.querySelectorAll('.mini path').forEach(p => { p.style.opacity = i < 0 || i > 5 || p.dataset.k === layers[i].id ? 1 : .3; });
}
addEventListener('scroll', place, { passive: true }); addEventListener('resize', place); place();
const near = (el, fn, margin = '0px') => new IntersectionObserver(([e]) => fn(e.isIntersecting), { rootMargin: margin }).observe(el);
const wait = ms => new Promise(r => setTimeout(r, ms));

/* ---------- 1 experience: one request, chosen by the visitor and carried through every layer ---------- */
const days = [...document.querySelectorAll('.days button')], NOTE = {
  ready: 'The screen answers straight away. The work happens underneath.', booked: 'Ordered. The screen moved first, then the server agreed.',
  offline: 'No internet. Now try to order.', saved: 'Nothing was lost. Your order is saved on the phone until the internet is back.', synced: 'Back online, and your order sent itself. Once.' };
function phone(s, note = s) {
  $('phone').dataset.s = s; $('pnote').textContent = NOTE[note]; $('net').textContent = $('offline').checked ? 'Offline' : 'Online';
  $('pstate').textContent = { ready: '30 minutes away', saved: 'Saved, will send', booked: 'Ordered' }[s]; $('book').disabled = s !== 'ready'; $('book').textContent = { ready: 'Order it', saved: 'Waiting for internet', booked: 'On its way down' }[s];
}
days.forEach((b, i) => b.onclick = () => {
  $('phone').dataset.p = i; days.forEach(x => x.setAttribute('aria-pressed', x === b)); document.querySelectorAll('[data-pizza]').forEach(e => { e.textContent = b.textContent; });
  phone('ready', $('offline').checked ? 'offline' : 'ready');
});
$('book').onclick = () => phone($('offline').checked ? 'saved' : 'booked');
$('offline').onchange = () => { const s = $('phone').dataset.s, off = $('offline').checked; if (s === 'saved' && !off) phone('booked', 'synced'); else phone(s, s === 'booked' ? 'booked' : off ? 'offline' : 'ready'); };

/* ---------- 2 intelligence: scripted agents, real code and real tests (build.js) ---------- */
const steps = $('steps'), five = [...steps.children]; let crewRun = 0, cancel = fixed, app, taps = 0;
function showCode(fn, before) { // prints the function that actually runs, marking the lines that are new
  const old = before ? before.toString().split('\n').map(l => l.trim()) : null;
  $('code').replaceChildren(...fn.toString().replace(/^function \w+/, 'function cancel').split('\n').map((l, i) => { const s = document.createElement('span'); s.textContent = l || ' '; if (old && i && !old.includes(l.trim())) s.className = 'new'; return s; }));
}
function showTests(fn, tests = TESTS) {
  const r = fn ? check(fn, tests) : tests.map(([name]) => ({ name }));
  $('tests').replaceChildren(...r.map(t => { const li = document.createElement('li'); li.className = t.ok === undefined ? '' : t.ok ? 'ok' : 'no'; const m = document.createElement('b'); m.textContent = t.ok === undefined ? 'waiting' : t.ok ? 'pass' : 'FAIL'; const n = document.createElement('span'); n.textContent = t.name; li.append(n, m); return li; }));
  return `${r.filter(t => t.ok).length} of ${r.length} pass.`;
}
const ACTS = [() => showTests(), () => showCode(draft), () => { $('tried1').textContent = `${showTests(draft)} Tap twice, and ${hurt(draft)[0]}’s pizza disappears too.`; }, () => { showCode(fixed, draft); showTests(); }, () => { $('tried2').textContent = showTests(fixed); }];
const bossOn = on => { $('boss').classList.toggle('off', !on); $('yes').disabled = $('no').disabled = !on; };
async function crew(quick = false) {
  const me = ++crewRun; cancel = fixed; [...steps.children].slice(5).forEach(e => e.remove()); $('card').hidden = true; $('boss').hidden = false; $('no').hidden = false; $('askt').textContent = 'Put it live?';
  if (quick || still.matches) { ACTS.forEach(f => f()); five.forEach(r => r.classList.add('in')); bossOn(true); return; }
  steps.classList.add('live'); five.forEach(r => r.classList.remove('in')); bossOn(false); $('code').replaceChildren(); $('tests').replaceChildren();
  for (let i = 0; i < 5; i++) { await wait(i ? 1250 : 250); if (me !== crewRun) return; ACTS[i](); five[i].classList.add('in'); }
  await wait(700); if (me === crewRun) bossOn(true);
}
const addStep = (who, text) => { const li = document.createElement('li'), b = document.createElement('b'), s = document.createElement('span'); b.textContent = who; s.textContent = text; li.append(b, s); steps.append(li); requestAnimationFrame(() => requestAnimationFrame(() => li.classList.add('in'))); return s; };
$('no').onclick = async () => {
  const me = ++crewRun, pause = still.matches ? 0 : 1100; cancel = careful; bossOn(false); $('no').hidden = true; $('askt').textContent = 'Sent back to the team.'; addStep('Builder', 'Waits for a yes before anything happens.'); showCode(careful, fixed); showTests(null, [...TESTS, ASK_FIRST]);
  await wait(pause); if (me !== crewRun) return; addStep('Tester', showTests(careful, [...TESTS, ASK_FIRST])); await wait(pause / 2); if (me !== crewRun) return; $('askt').textContent = 'Changed. Put it live?'; bossOn(true); $('yes').focus({ preventScroll: true });
};
const plainCancel = () => { $('cancel').textContent = 'Cancel my pizza'; $('keep').hidden = true; };
$('yes').onclick = () => { app = start(); taps = 0; plainCancel(); $('cstate').textContent = `${app.length} pizzas on the list. One is yours.`; $('boss').hidden = true; $('card').hidden = false; $('cancel').focus({ preventScroll: true }); };
$('cancel').onclick = () => {
  if (cancel === careful && app.includes('You') && $('keep').hidden) { cancel('You', app, false); $('cstate').textContent = 'Are you sure?'; $('cancel').textContent = 'Yes, cancel it'; $('keep').hidden = false; return; }
  cancel('You', app, true); taps++; plainCancel(); $('cstate').textContent = taps > 1 ? `${taps} taps, and the other ${app.length} pizzas are safe.` : `Cancelled. ${app.length} pizzas left on the list. Tap it again.`;
};
$('keep').onclick = () => { plainCancel(); $('cstate').textContent = 'Still coming. Nothing changed.'; $('cancel').focus({ preventScroll: true }); };
$('rerun').onclick = () => { crew(); };
if (still.matches || $('crew').getBoundingClientRect().top < innerHeight) crew(true); else { crew(true); steps.classList.add('live'); five.forEach(r => r.classList.remove('in')); bossOn(false); let ran = false; near($('crew'), on => { if (on && !ran) { ran = true; crew(); } }, '0px 0px -25% 0px'); }

/* ---------- 3 orchestration: eight jobs in order. plan.js works out the times ---------- */
const slow = new Set(), jobs = [...document.querySelectorAll('[data-j]')]; let together = true, fills = [];
function playPlan(p, delay) { // fills each bar when its turn comes
  fills.forEach(r => r.cancel()); if (still.matches) return;
  fills = jobs.map(b => { const j = p.jobs[b.dataset.j]; return b.querySelector('u').animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { delay: delay + j.start * 230, duration: j.time * 230, fill: 'backwards' }); });
}
function showPlan(delay = 420) {
  const p = plan(together, slow), full = plan(false, slow).end; $('took').textContent = p.wait;
  for (const b of jobs) { const j = p.jobs[b.dataset.j], bar = b.querySelector('b'); bar.style.left = `${j.start / full * 100}%`; bar.style.width = `${j.time / full * 100}%`; b.classList.toggle('key-job', j.key); b.setAttribute('aria-pressed', slow.has(b.dataset.j)); b.querySelector('small').textContent = `${j.time}s`; }
  document.querySelectorAll('[data-m]').forEach(m => m.setAttribute('aria-pressed', (m.dataset.m === 'all') === together)); playPlan(p, delay); return p;
}
document.querySelectorAll('[data-m]').forEach(m => { m.onclick = () => { together = m.dataset.m === 'all'; const p = showPlan(), one = plan(false, slow).wait; $('plan-note').textContent = together ? `Same work, ${one - p.wait} seconds sooner. Nothing starts before it’s ready.` : 'Every job waits for the one before it, even when it doesn’t need to.'; }; });
jobs.forEach(b => { b.onclick = () => {
  const id = b.dataset.j, name = b.querySelector('span').textContent, was = plan(together, slow).wait; slow.has(id) ? slow.delete(id) : slow.add(id); const d = showPlan().wait - was;
  $('plan-note').textContent = !slow.has(id) ? `“${name}” is back to normal.` : d ? `“${name}” got slower, so you wait ${d} ${d === 1 ? 'second' : 'seconds'} longer.` : `“${name}” got slower, and you wouldn’t notice. It had time to spare.`;
}; });
showPlan(0); let planSeen = false; near($('plan'), on => { if (on && !planSeen) { planSeen = true; playPlan(plan(together, slow), 150); } }, '0px 0px -25% 0px');

/* ---------- 4 infrastructure: the marble machine, loaded only when it's close ---------- */
let sys, scene, paused = still.matches, runOn = false, mine = null, spin = 0, prev = 0, loading, pushed = 0;
const box3 = document.querySelector('.run'), tell = t => { $('say').textContent = t; };
async function machine() {
  const [{ System, BREAKABLE }, { createScene }] = await Promise.all([import('./sim.js'), import('./scene.js')]);
  sys = new System(); for (let i = 0; i < 60 * 24; i++) sys.step(1 / 60); sys.log.length = 0;
  const breakIt = id => { if (paused) pause(false); if (sys.break(id)) scene.burst(id); };
  $('chaos').onclick = () => { const up = BREAKABLE.filter(id => !sys.isDown(id)); if (up.length) breakIt(up[Math.random() * up.length | 0]); };
  scene = createScene($('view'), sys, $('labels'), breakIt); scene.paint({ body: '#ffc750', deep: '#ea8a00' }); scene.build(Infinity, true); scene.pearl(null);
  const size = () => { scene.resize(); const w = box3.clientWidth, h = box3.clientHeight, tall = w / h < .8; scene.want({ target: Object.assign(scene.vec(), { x: 5.6, y: 2, z: tall ? -2.4 : 0 }), dist: tall ? 104 : 62 * Math.max(1, 1.95 / (w / h)), ox: 0, oy: tall ? 0 : .02 }); scene.jump(); };
  new ResizeObserver(size).observe(box3); size(); box3.classList.add('on'); loop3();
  $('view').addEventListener('webglcontextlost', e => { e.preventDefault(); scene = null; box3.classList.remove('on'); });
}
function pause(p) { paused = p; $('pause').textContent = p ? 'Run' : 'Pause'; } pause(paused); $('pause').onclick = () => pause(!paused);
$('push').onclick = () => { if (!sys || mine) return; pause(false); const n = sys.live.size; sys.arrived++; sys.enter(); mine = [...sys.live].at(-1); pushed = performance.now(); $('push').disabled = true; scene.topping(document.querySelector('.pizza'), $('phone').dataset.p); tell(`Yours is the ${document.querySelector('.days [aria-pressed=true]').textContent}. Follow it.`); };
let lastLog = '';
function loop3() { if (!runOn || !scene) return; prev = performance.now(); requestAnimationFrame(frame3); }
function frame3(t) {
  if (!runOn || !scene) return; const dt = Math.min(.05, Math.max(.001, (t - prev) / 1000)); prev = t;
  if (!paused) for (let left = dt; left > 0; left -= .02) sys.step(Math.min(left, .02));
  $('n-done').textContent = sys.done; $('n-again').textContent = sys.retried + sys.redone; $('n-lost').textContent = sys.lost;
  const l = sys.log.at(-1); if (l && l.text !== lastLog) { lastLog = l.text; tell(l.text); }
  if (mine) { const p = scene.where(mine); spin += paused ? 0 : dt * 7; scene.pearl(p && { x: p.x, y: p.y + .5, z: p.z, r: 1.25, spin }); if (mine.state === 'done') { tell(`Yours arrived safely${mine.tries ? `, after ${mine.tries === 1 ? 'one retry' : mine.tries + ' retries'}` : ''}.`); mine = null; scene.pearl(null); $('push').disabled = false; } }
  scene.draw(dt, [], still.matches, null, mine); requestAnimationFrame(frame3);
}
near(box3, on => { if (on) loading ??= machine().catch(e => { console.error(e); tell('This device can’t draw the 3D machine, so here’s a picture of it.'); for (const id of ['push', 'chaos', 'pause']) $(id).hidden = true; document.querySelectorAll('.count').forEach(c => { c.hidden = true; }); }); }, '700px');
near(box3, on => { if (on === runOn) return; runOn = on; loop3(); });

/* ---------- 5 reliability: the lab. The rules live in chaos.js, the drawing in chaos-view.js ---------- */
let lab, view, labOn = false, labLoad, labPrev = 0, labShown = -1;
const track = $('track');
function labHud() {
  $('c-done').textContent = lab.done; $('c-live').textContent = lab.waiting; $('c-ref').textContent = lab.refused; $('c-twice').textContent = lab.twice; $('c-bad').classList.toggle('bad', lab.twice > 0);
  const l = lab.log.at(-1); if (!l || l.at === labShown) return; labShown = l.at;
  $('events').replaceChildren(...lab.log.slice(-5).reverse().map(e => { const li = document.createElement('li'), s = document.createElement('span'), i = document.createElement('i'); s.textContent = e.text; i.textContent = e.tag; li.append(s, i); return li; }));
}
function labDo(what, i) {
  if (!lab) return; ({ server: () => lab.crash(i), bank: () => lab.mute(), db: () => lab.stopDb(i), rush: () => lab.rush(), twin: () => lab.twin(), fix: () => lab.fix() })[what]();
  if (still.matches) { for (let n = 0; n < 200; n++) lab.step(.02); view.draw(); } labHud(); // without motion, show the result four seconds later
}
document.querySelectorAll('[data-b]').forEach(b => { b.onclick = () => labDo(b.dataset.b); });
$('nokeys').onchange = () => { const off = $('nokeys').checked; if (lab) lab.keys = !off; $('keynote').textContent = off ? 'No order numbers now. Lose the kitchen’s replies and watch the extra pizzas.' : 'The numbers are back. From here on, a repeat is never cooked again.'; };
async function openLab() {
  const [{ Lab }, { createView }] = await Promise.all([import('./chaos.js'), import('./chaos-view.js')]); await document.fonts.ready;
  lab = new Lab(); lab.keys = !$('nokeys').checked; for (let n = 0; n < 400; n++) lab.step(.02); lab.log.length = 0; view = createView(track, lab, labDo);
  new ResizeObserver(() => { view.resize(); view.draw(); }).observe(track); view.resize(); view.draw(); labHud(); labRun();
}
function labRun() { if (labOn && lab && !still.matches) { labPrev = performance.now(); requestAnimationFrame(labFrame); } }
function labFrame(t) { if (!labOn) return; let dt = Math.min(.05, Math.max(0, (t - labPrev) / 1000)); labPrev = t; for (; dt > 0; dt -= .02) lab.step(Math.min(dt, .02)); view.draw(); labHud(); requestAnimationFrame(labFrame); }
near(track, on => { if (on) labLoad ??= openLab().catch(console.error); }, '700px'); near(track, on => { if (on === labOn) return; labOn = on; labRun(); });

const FATE = { again: 'Two pizzas arrive. The first order had worked all along.', stop: 'You cook dinner. Then a pizza turns up anyway.', key: 'One pizza, hot and on time. That’s how I build it.' };
document.querySelectorAll('.choices button').forEach(b => b.onclick = () => { document.querySelectorAll('.choices button').forEach(x => x.setAttribute('aria-pressed', x === b)); $('verdict').textContent = FATE[b.dataset.o]; });

/* ---------- contact: writes an email, sends nothing itself ---------- */
const message = () => {
  const who = $('who').value.trim(), more = $('more').value.trim(), f = new FormData($('brief')), need = f.getAll('need').join(', '), at = f.get('at');
  return ['Hi Sam,', need && `I need help with: ${need}`, at && `Right now I have: ${at.toLowerCase()}`, more || 'I have a problem I’d like to talk about.', who].filter(Boolean).join('\n\n');
};
function sync() { $('send').href = `mailto:samtikikas@gmail.com?subject=${encodeURIComponent('A problem for you')}&body=${encodeURIComponent(message())}`; }
$('brief').oninput = $('brief').onchange = sync; $('brief').onsubmit = e => e.preventDefault(); sync();
$('copy').onclick = async () => {
  try { await navigator.clipboard.writeText(message()); $('sent').textContent = 'Copied. Paste it into an email to samtikikas@gmail.com.'; }
  catch { $('sent').textContent = 'Copying was blocked. You can write to samtikikas@gmail.com directly.'; }
};
