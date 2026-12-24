// Draws the system in sim.js as a marble run. Every marble is a real request in the simulation.
import * as T from './vendor/three.module.min.js';
import { RoundedBoxGeometry } from './vendor/RoundedBoxGeometry.js';
import { RoomEnvironment } from './vendor/RoomEnvironment.js';
import { QUEUE_MAX, label } from './sim.js';

const V = (x, y, z) => new T.Vector3(x, y, z);
const Z = [-5, 0, 5];
const AT = { src: V(-16, 5.4, 0), lb: V(-10.5, 4.3, 0), s: Z.map(z => V(-3.6, 3.4, z)), qin: V(1.4, 2.9, 0), qout: V(9.6, 2.3, 0),
  a: Z.map(z => V(14.4, 2, z)), g: V(20.4, 1.8, 0), h: V(23.2, 1.5, 6.2), p: V(28, 1.5, -3), r: V(28, 1.5, 3) };

export function createScene(canvas, sys, labelBox, onBreak) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
  let ratio = Math.min(devicePixelRatio || 1, 1.75); renderer.setPixelRatio(ratio);
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(24, 1, 1, 260);
  const pm = new T.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .42; pm.dispose();
  scene.add(new T.HemisphereLight('#ffffff', '#ffffff', 1.15));
  const sun = new T.DirectionalLight('#fff4e0', 2.5); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .04; sun.shadow.radius = 5;
  scene.add(sun, sun.target);

  const mat = (c, o = {}) => new T.MeshStandardMaterial({ color: c, roughness: .5, metalness: 0, ...o });
  const M = { body: mat('#ffc44d'), deep: mat('#e88a00'), white: mat('#fff8ea', { roughness: .35 }), ink: mat('#1d1206', { roughness: .4 }) };
  const ground = new T.Mesh(new T.PlaneGeometry(400, 400), new T.ShadowMaterial({ opacity: .2 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

  const put = (g, geo, m, x = 0, y = 0, z = 0) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  const box = (w, h, d, r = .28) => new RoundedBoxGeometry(w, h, d, 4, r);
  const cyl = (a, b, h, n = 40) => new T.CylinderGeometry(a, b, h, n);
  const ball = (r, n = 24) => new T.SphereGeometry(r, n, n / 2);
  const machines = {};
  function machine(id, x, z, top) {
    const g = new T.Group(); g.position.set(x, 0, z); scene.add(g);
    return machines[id] = { id, g, x, z, top, fall: 0, v: 0, lamp: mat('#fff8ea', { emissive: '#fff8ea', emissiveIntensity: .5 }), hit: false, lift: 0 };
  }

  /* front door: a funnel */
  { const g = new T.Group(); g.position.set(AT.src.x, 0, 0); scene.add(g);
    const f = put(g, new T.CylinderGeometry(2.5, .55, 2.6, 48, 1, true), M.body, 0, 7.6, 0); f.material = M.body.clone(); f.material.side = T.DoubleSide; M.body2 = f.material;
    const rim = put(g, new T.TorusGeometry(2.5, .16, 12, 60), M.white, 0, 8.9, 0); rim.rotation.x = Math.PI / 2;
    put(g, cyl(.6, .6, .9), M.deep, 0, 6, 0);
    for (const [x, z] of [[1.7, 1.7], [-1.7, 1.7], [1.7, -1.7], [-1.7, -1.7]]) { const l = put(g, cyl(.13, .13, 7.6, 12), M.deep, x, 3.8, z); l.rotation.set(-z * .03, 0, x * .03); } }
  /* balancer: a turntable */
  const arm = new T.Group();
  { const g = new T.Group(); g.position.set(AT.lb.x, 0, 0); scene.add(g);
    put(g, cyl(.55, .95, 3.6), M.deep, 0, 1.8, 0); put(g, cyl(1.65, 1.65, .5, 56), M.body, 0, 3.75, 0);
    arm.position.y = 4.1; g.add(arm); put(arm, box(2, .3, .55, .14), M.ink, .65, 0, 0); put(arm, cyl(.42, .42, .5), M.white, 0, .1, 0); }
  /* servers */
  AT.s.forEach((p, i) => { const k = machine('s' + i, p.x, p.z, 6.2), g = k.g;
    put(g, box(3, 5.4, 3, .42), M.body, 0, 2.7, 0);
    for (let n = 0; n < 4; n++) { put(g, box(2.1, .34, .2, .1), M.deep, 0, 1.1 + n * .72, 1.5); put(g, ball(.11, 12), M.white, .78, 1.1 + n * .72, 1.62); }
    put(g, cyl(.62, .62, .5), M.ink, -1.5, 3.55, 0).rotation.z = Math.PI / 2; put(g, cyl(.62, .62, .5), M.ink, 1.5, 3.55, 0).rotation.z = Math.PI / 2;
    put(g, cyl(.42, .5, .22), M.deep, 0, 5.45, 0); put(g, ball(.42), k.lamp, 0, 5.72, 0); });
  /* queue: a sloping tray */
  { const mx = (AT.qin.x + AT.qout.x) / 2, k = machine('q', mx, 0, 4.2), g = k.g, len = AT.qout.x - AT.qin.x + 1.3, tray = new T.Group();
    tray.position.y = 2.28; tray.rotation.z = -Math.atan2(AT.qin.y - AT.qout.y, AT.qout.x - AT.qin.x); g.add(tray);
    put(tray, box(len, .34, 1.5, .16), M.body); for (const z of [-.68, .68]) put(tray, box(len, .85, .24, .11), M.deep, 0, .3, z);
    for (const x of [-3.4, 0, 3.4]) put(g, cyl(.3, .42, 2.1, 20), M.deep, x, 1.05, 0);
    put(g, cyl(.09, .09, 1.3, 10), M.ink, 0, 3, -.95); put(g, ball(.34), k.lamp, 0, 3.8, -.95); }
  /* AI workers */
  const bots = AT.a.map((p, i) => { const k = machine('a' + i, p.x, p.z, 5.9), g = k.g;
    put(g, box(2.7, 2.9, 2.6, .5), M.body, 0, 1.5, 0); put(g, box(1.5, .9, .2, .1), M.deep, 0, 1.2, 1.28);
    for (const x of [-1.35, 1.35]) put(g, cyl(.58, .58, .45), M.ink, x, 2.15, 0).rotation.z = Math.PI / 2;
    const head = new T.Group(); head.position.y = 3.95; g.add(head); put(g, cyl(.4, .5, .5), M.deep, 0, 3.1, 0);
    put(head, box(2.5, 1.65, 1.8, .6), M.white); put(head, box(1.95, 1.05, .3, .15), M.ink, 0, 0, .84);
    const eyes = [-.45, .45].map(x => put(head, ball(.21, 16), M.white, x, 0, 1)); eyes.forEach(e => { e.scale.z = .4; });
    for (const x of [-1.3, 1.3]) put(head, cyl(.32, .32, .25), M.deep, x, 0, 0).rotation.z = Math.PI / 2;
    put(head, cyl(.06, .06, .6, 8), M.ink, 0, 1.05, 0); put(head, ball(.2, 16), k.lamp, 0, 1.42, 0);
    return { k, head, eyes, i }; });
  /* the check: an arch */
  { const g = new T.Group(); g.position.set(AT.g.x, 0, 0); scene.add(g);
    for (const z of [-1.15, 1.15]) put(g, box(.8, 3.8, .7, .25), M.body, 0, 1.9, z); put(g, box(.95, .8, 3.3, .3), M.deep, 0, 3.7, 0); put(g, ball(.36), M.white, 0, 4.4, 0); }
  /* a person with a desk */
  { const g = new T.Group(); g.position.set(AT.h.x + 1.5, 0, AT.h.z + .4); scene.add(g);
    put(g, cyl(.5, .95, 2.4), M.ink, .4, 1.6, 0); put(g, ball(.72, 32), M.white, .4, 3.3, 0);
    put(g, box(2.2, .3, 2.7, .12), M.body, -1.7, 1.12, -.2); for (const z of [-1.2, .8]) put(g, cyl(.13, .13, 1.1, 10), M.deep, -1.7, .5, z); }
  /* stores */
  const crown = put(scene, new T.TorusGeometry(1.95, .17, 14, 64), M.white); crown.rotation.x = Math.PI / 2;
  for (const id of ['p', 'r']) { const k = machine(id, AT[id].x + 1.2, AT[id].z, 4.9), g = k.g;
    for (let n = 0; n < 3; n++) { put(g, cyl(1.7, 1.7, 1.05, 56), M.body, 0, .62 + n * 1.25, 0); put(g, cyl(1.5, 1.5, .3, 48), M.deep, 0, 1.24 + n * 1.25, 0); }
    put(g, ball(.36), k.lamp, 0, 4.1, 0); for (let n = 0; n < 3; n++) put(g, ball(.13, 12), M.white, 0, .62 + n * 1.25, 1.68); }

  /* rails */
  const curves = {};
  const bend = (a, b) => { const d = (b.x - a.x) * .5; return new T.CubicBezierCurve3(a, V(a.x + d, a.y, a.z), V(b.x - d, b.y, b.z), b); };
  const add = (n, a, b) => { curves[n] = bend(a, b); };
  add('src-lb', AT.src, AT.lb);
  Z.forEach((_, i) => { add('lb-s' + i, AT.lb, AT.s[i]); add('s-q' + i, AT.s[i], AT.qin); add('q-a' + i, AT.qout, AT.a[i]); add('a-g' + i, AT.a[i], AT.g); });
  add('g-h', AT.g, AT.h); add('g-p', AT.g, V(AT.p.x + .6, AT.p.y, AT.p.z)); add('g-r', AT.g, V(AT.r.x + .6, AT.r.y, AT.r.z));
  const posts = [], postRise = [], rails = [];
  for (const c of Object.values(curves)) {
    for (const side of [-.2, .2]) {
      const pts = Array.from({ length: 25 }, (_, i) => { const p = c.getPoint(i / 24), t = c.getTangent(i / 24); return V(p.x - t.z * side, p.y - .24, p.z + t.x * side); });
      rails.push({ o: put(scene, new T.TubeGeometry(new T.CatmullRomCurve3(pts), 36, .065, 8), M.white), x: pts[0].x });
    }
    for (const u of [.36, .68]) { const p = c.getPoint(u); posts.push(p); postRise.push(0); }
  }
  const dummy = new T.Object3D();
  const post = new T.InstancedMesh(cyl(.08, .08, 1, 10), M.deep, posts.length); post.castShadow = true; scene.add(post);
  posts.forEach((p, i) => { const h = p.y - .26; dummy.position.set(p.x, h / 2, p.z); dummy.scale.set(1, h, 1); dummy.updateMatrix(); post.setMatrixAt(i, dummy.matrix); });
  dummy.scale.set(1, 1, 1);

  /* before the visitor pushes the marble, nothing is built. Parts rise as the marble reaches them */
  const parts = []; let front = -1e9, rising = true;
  const pop = r => r >= 1 ? 1 : 1 + 2.7 * (r - 1) ** 3 + 1.7 * (r - 1) ** 2;
  for (const o of scene.children) if (o.isGroup) parts.push({ o, x: o.position.x - (o === machines.q.g ? 5 : 2), r: 0 });
  for (const { o, x } of rails) parts.push({ o, x, r: 0, flat: true });
  function raise(dt) {
    if (!rising) return;
    let left = 0;
    for (const p of parts) {
      if (front > p.x) p.r = Math.min(1, p.r + dt / .6);
      if (p.r < 1) left++;
      const v = Math.max(.001, pop(p.r)); p.o.visible = p.r > 0; p.flat ? p.o.scale.set(1, v, 1) : p.o.scale.setScalar(v);
    }
    posts.forEach((p, i) => { const q = postRise[i] = Math.min(1, postRise[i] + (front > p.x ? dt / .6 : 0)), h = Math.max(.001, (p.y - .26) * pop(q)); if (q < 1) left++; dummy.position.set(p.x, h / 2, p.z); dummy.scale.set(q > 0 ? 1 : 0, h, q > 0 ? 1 : 0); dummy.updateMatrix(); post.setMatrixAt(i, dummy.matrix); });
    dummy.scale.set(1, 1, 1); post.instanceMatrix.needsUpdate = true; crown.visible = parts.find(p => p.o === machines.p.g).r > .7;
    rising = left > 0;
  }

  /* the visitor's order rolls through as the pizza they picked: the drawing on the phone, laid on a disc */
  const art = document.createElement('canvas'); art.width = art.height = 512;
  const skin = new T.CanvasTexture(art); skin.colorSpace = T.SRGBColorSpace; skin.anisotropy = 8;
  const crust = new T.MeshStandardMaterial({ color: '#e08a2b', roughness: .6 }), pearl = new T.Mesh(new T.CylinderGeometry(1, .92, .26, 56), [crust, new T.MeshStandardMaterial({ map: skin, roughness: .55 }), crust]);
  pearl.castShadow = true; pearl.rotation.x = .3; scene.add(pearl);
  function topping(svg, n) {
    const copy = svg.cloneNode(true); copy.querySelectorAll(`g:not(.p${n})`).forEach(g => g.remove()); copy.setAttribute('width', 512); copy.setAttribute('height', 512); copy.setAttribute('viewBox', '4 4 192 192');
    const img = new Image(); img.onload = () => { art.getContext('2d').drawImage(img, 0, 0, 512, 512); skin.needsUpdate = true; }; img.src = 'data:image/svg+xml,' + encodeURIComponent(new XMLSerializer().serializeToString(copy));
  }

  /* marbles and debris */
  const MAX = 90, marbles = new T.InstancedMesh(ball(.34, 26), new T.MeshPhysicalMaterial({ roughness: .16, clearcoat: 1, clearcoatRoughness: .08 }), MAX);
  marbles.castShadow = true; marbles.frustumCulled = false; scene.add(marbles);
  const C = { ok: new T.Color('#fffdf6'), risky: new T.Color('#1d1206'), again: new T.Color('#e0115f') }; marbles.setColorAt(0, C.ok);
  const bits = Array.from({ length: 70 }, () => ({ p: V(0, -9, 0), v: V(0, 0, 0), r: V(0, 0, 0), life: 0 })); let nextBit = 0;
  const debris = new T.InstancedMesh(box(.3, .3, .3, .06), M.deep, bits.length); debris.castShadow = true; debris.frustumCulled = false; scene.add(debris);
  const burst = k => { for (let i = 0; i < 16; i++) { const b = bits[nextBit++ % bits.length]; b.life = 1.9; b.p.set(k.x + Math.random() - .5, k.top * .6, k.z + 1); b.v.set((Math.random() - .5) * 9, 4 + Math.random() * 6, 1 + Math.random() * 6); b.r.set(Math.random() * 6, Math.random() * 6, 0); } };

  /* labels are real buttons, so the keyboard can break things too */
  const labels = Object.values(machines).map(k => { const b = document.createElement('button'); b.type = 'button'; b.textContent = label(k.id); b.onclick = () => onBreak(k.id); labelBox.append(b); return { k, b }; });

  /* camera */
  const view = { target: V(6, 1, 0), dist: 70, ox: 0, oy: 0 }, want = { target: V(6, 1, 0), dist: 70, ox: 0, oy: 0 };
  const dirWide = V(-.3, .74, 1).normalize(), dirTall = V(1, 1.05, .62).normalize(), dir = dirWide.clone();
  let W = 1, H = 1, tall = false, px = 0, py = 0, sx = 0, sy = 0;
  function resize() { W = canvas.clientWidth; H = canvas.clientHeight; tall = W / H < .8; dir.copy(tall ? dirTall : dirWide); renderer.setPixelRatio(ratio); renderer.setSize(W, H, false); cam.aspect = W / H; }
  const ray = new T.Raycaster(), mouse = new T.Vector2();
  let hover = null;
  function pick(e) {
    if (rising) return null;
    const r = canvas.getBoundingClientRect(); mouse.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
    ray.setFromCamera(mouse, cam);
    let best = null, d = 1e9;
    for (const k of Object.values(machines)) { const h = ray.intersectObject(k.g, true)[0]; if (h && h.distance < d) { d = h.distance; best = k; } }
    return best;
  }
  canvas.addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; hover = pick(e); canvas.style.cursor = hover ? 'pointer' : ''; const r = canvas.getBoundingClientRect(); px = (e.clientX - r.left) / r.width - .5; py = (e.clientY - r.top) / r.height - .5; });
  canvas.addEventListener('pointerleave', () => { hover = null; px = py = 0; });
  canvas.addEventListener('click', e => { const k = pick(e); if (k) onBreak(k.id); });

  const color = new T.Color(), pos = V(0, 0, 0), pr = V(0, 0, 0);
  function locate(m) {
    if (m.state === 'move') return curves[m.path].getPoint(m.back ? 1 - m.t : m.t, pos);
    if (m.state === 'queue') return pos.lerpVectors(AT.qin, AT.qout, m.pos);
    return null; // inside a machine
  }
  let slow = 0, frames = 0;
  return {
    resize, burst: id => machines[id] && burst(machines[id]),
    vec: () => V(0, 0, 0),
    /* everything left of x exists; Infinity builds the lot, now = no animation */
    build(x, now) { front = x; if (now) { for (const p of parts) p.r = 1; postRise.fill(1); rising = true; } },
    topping, pearl(o) { pearl.visible = !!o; if (o) { pearl.position.set(o.x, o.y, o.z); pearl.scale.set(o.r * (o.squash ?? 1), o.r / (o.squash ?? 1), o.r * (o.squash ?? 1)); pearl.rotation.y = o.spin; } },
    jump() { view.target.copy(want.target); view.dist = want.dist; view.ox = want.ox; view.oy = want.oy; },
    want(o) { Object.assign(want, o); },
    where(m) { const p = locate(m); return p ? p.clone() : null; },
    paint(set) { for (const [k, c] of Object.entries(set)) { M[k].color.set(c); if (k === 'body') M.body2.color.set(c); } },
    draw(dt, near, still, focus, mine) {
      raise(dt);
      const k = still ? 1 : 1 - Math.exp(-dt * 4.2);
      view.target.lerp(want.target, k); for (const n of ['dist', 'ox', 'oy']) view[n] += (want[n] - view[n]) * k;
      sx += (px - sx) * Math.min(1, dt * 3); sy += (py - sy) * Math.min(1, dt * 3);
      const D = view.dist;
      cam.position.copy(view.target).addScaledVector(dir, D); if (!still) { cam.position.x += sx * D * .09; cam.position.y -= sy * D * .05; }
      cam.lookAt(view.target); cam.setViewOffset(W, H, -view.ox * W, -view.oy * H, W, H); cam.updateMatrixWorld();
      const s = Math.min(34, D * .5); sun.target.position.copy(view.target); sun.position.copy(view.target).add(V(-16, 30, 14));
      const sc = sun.shadow.camera; if (Math.abs(sc.right - s) > .5) { sc.left = -s; sc.right = s; sc.top = s; sc.bottom = -s; sc.far = 90; sc.updateProjectionMatrix(); }

      for (const q of Object.values(machines)) {
        const down = sys.isDown(q.id), goal = down ? 1 : 0;
        if (still) { q.fall = goal; q.v = 0; } else { q.v += ((goal - q.fall) * 120 - q.v * 11) * dt; q.fall += q.v * dt; }
        q.lift += ((q === hover && !down ? 1 : 0) - q.lift) * Math.min(1, dt * 14);
        const lean = q.id === 'q' ? .05 : .3; q.g.rotation.z = -q.fall * lean; q.g.rotation.x = q.fall * .08; q.g.position.y = -q.fall * .22 + q.lift * .3;
        q.lamp.color.set(down ? '#1d1206' : '#fff8ea'); q.lamp.emissiveIntensity = down ? 0 : .5;
      }
      const t = sys.time;
      for (const b of bots) {
        const a = sys.agents[b.i], busy = a.job?.state === 'in', on = a.awake && !a.down;
        const e = Math.min(1, dt * 8);
        b.head.rotation.x += ((on ? (busy ? .16 : sy * .5) : .5) - b.head.rotation.x) * e; b.head.rotation.y += ((on ? sx * .9 - .12 : 0) - b.head.rotation.y) * e;
        b.head.position.y = 3.95 + (busy ? Math.abs(Math.sin(t * 13)) * .13 : 0) - (on ? 0 : .22);
        const blink = Math.sin(t * .9 + b.i * 2.1) > .992; for (const y of b.eyes) y.scale.y += ((on && !blink ? 1 : .12) - y.scale.y) * Math.min(1, dt * 22);
      }
      const ty = Z[sys.target], ta = Math.atan2(-ty, AT.s[0].x - AT.lb.x); arm.rotation.y += (ta - arm.rotation.y) * Math.min(1, dt * 14);
      const L = machines[sys.leader]; crown.position.lerp(pr.set(L.x, 3.75, L.z), Math.min(1, dt * 6));

      let n = 0;
      for (const m of sys.live) {
        const p = locate(m); if (!p || n >= MAX || m === mine) continue;
        dummy.position.copy(p); dummy.position.y += .12; dummy.scale.setScalar(m === focus ? 1.35 : 1); dummy.updateMatrix(); marbles.setMatrixAt(n, dummy.matrix);
        marbles.setColorAt(n++, m.risky ? C.risky : m.tries ? C.again : C.ok);
      }
      // a few marbles sit in the funnel, one for each request waiting outside
      for (let i = 0; i < Math.min(sys.door, 16) && n < MAX; i++) { const a = i * 2.4, r = .35 + .32 * Math.sqrt(i); dummy.position.set(AT.src.x + Math.cos(a) * r, 7.5 + i * .09, Math.sin(a) * r); dummy.scale.setScalar(1); dummy.updateMatrix(); marbles.setMatrixAt(n, dummy.matrix); marbles.setColorAt(n++, C.ok); }
      dummy.scale.setScalar(1); marbles.count = n; marbles.instanceMatrix.needsUpdate = true; marbles.instanceColor.needsUpdate = true;
      bits.forEach((b, i) => { if (b.life > 0) { b.life -= dt; b.v.y -= 24 * dt; b.p.addScaledVector(b.v, dt); if (b.p.y < .15) { b.p.y = .15; b.v.y *= -.35; b.v.x *= .7; b.v.z *= .7; } }
        dummy.position.copy(b.p); dummy.rotation.set(b.r.x + b.p.x * 2, b.r.y + b.p.y, 0); dummy.scale.setScalar(Math.max(0, Math.min(1, b.life * 2))); dummy.updateMatrix(); debris.setMatrixAt(i, dummy.matrix); });
      dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(1); debris.instanceMatrix.needsUpdate = true;

      for (const { k: q, b } of labels) {
        const show = q === hover || near.includes(q.id) || document.activeElement === b;
        pr.set(q.x, q.top + .5, q.z).project(cam); const x = (pr.x + 1) / 2 * W, y = (1 - pr.y) / 2 * H;
        b.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`;
        const off = x < 40 || x > W - 40 || y < 70 || y > H - 90;
        b.style.opacity = show && !off ? 1 : 0; b.style.pointerEvents = show && !off ? 'auto' : 'none'; b.classList.toggle('down', sys.isDown(q.id));
      }
      renderer.render(scene, cam);
      // if this device struggles, trade sharpness and then shadows for speed
      if (dt > .034) slow++; if (++frames >= 90) { if (slow > 45) { if (ratio > 1) { ratio = 1; resize(); } else if (sun.castShadow && dt > .049) sun.castShadow = false; } frames = slow = 0; }
    }
  };
}
