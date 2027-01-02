// "Show me" on screen: a little studio with the thing to skate in it, the skater doing the trick, and under them the
// keys (or the phone's buttons) along a line of time, lit as they go down. lessons.js films it on the game's own
// physics; this only plays the film: slower while it matters, held, dragged back and forth, and looked at from any side.
// Made and fetched the first time somebody asks (main.js). tests/browser/lessons.smoke.mjs.
import * as THREE from '../vendor/three.module.min.js';
import { fuse } from './fuse.js';
import './cloth.js';
import { buildSkater } from './render.js';
import { film, lessons, heldAt, saidAt, rowsOf, slowAt, STAGES, lineOf } from './lessons.js';
import { howHTML, splitName } from './moveview.js';
import { touchInput } from './controls.js';
import { keyed, keyName } from './keymap.js';
import { blendFrames } from './replay.js';
import { fmt } from './tricks.js';

const CSS = `
#lesson .glass{width:min(860px,100%);padding:0;overflow:hidden auto;display:flex;flex-direction:column}
#lsTop{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:10px;padding:14px 14px 10px 20px}#lsTop h2{margin:0;font-size:24px;line-height:1.15;overflow-wrap:anywhere}#lsTop small{display:block;color:var(--dim);font-size:13px;margin-top:2px}
#lsPic{position:relative;flex:1 1 auto;min-height:200px;height:min(46vh,430px);background:#171a33;touch-action:none}#lsPic canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
#lsSay{margin:0;padding:11px 20px 0;font-size:16px;line-height:1.45;min-height:3.3em;box-sizing:border-box}#lsSay kbd,#lsKeys b{font:700 13px "Chakra Petch",system-ui,sans-serif}#lsSay kbd{background:rgba(255,255,255,.1);border:1px solid var(--line);border-radius:6px;padding:2px 7px;white-space:nowrap}
#lsKeys{position:relative;margin:8px 20px 4px;touch-action:none;display:grid;gap:4px;padding:4px 0}#lsKeys div{display:grid;grid-template-columns:64px minmax(0,1fr);align-items:center;gap:8px;height:22px}
#lsKeys b{display:block;text-align:center;border:1px solid var(--line);border-radius:6px;background:rgba(255,255,255,.07);line-height:20px;white-space:nowrap}#lsKeys div.on b{background:var(--lime);border-color:var(--lime);color:#14160a}
#lsKeys span{position:relative;height:14px;border-radius:7px;background:rgba(255,255,255,.07)}#lsKeys i{position:absolute;top:0;bottom:0;min-width:6px;border-radius:7px;background:rgba(200,255,46,.5);font:700 12px/14px system-ui,sans-serif;text-align:center;color:#14160a;font-style:normal}#lsKeys i:not(:empty){min-width:14px}#lsKeys div.on i{background:var(--lime)}
#lsHead{position:absolute;top:0;bottom:0;left:72px;right:0;pointer-events:none}#lsHead u{position:absolute;top:0;bottom:0;width:2px;margin-left:-1px;background:#fff;border-radius:1px}
#lsRow{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,1.15fr) minmax(0,.8fr) minmax(0,.95fr);gap:8px;padding:10px 20px 16px}#lsRow .btn{min-height:44px;padding:0 6px;margin:0}#lsRow.no{grid-template-columns:repeat(3,minmax(0,1fr))}#lsRow.no #lsTry{display:none}
@media(max-width:560px){#lesson{background:#12152b;padding:var(--sat) 0 0;place-items:stretch}#lesson .glass{width:100%;max-height:none;height:100%;border-radius:0;box-sizing:border-box;padding-bottom:var(--sab)}#lsPic{height:auto}#lsRow{padding-bottom:12px}}
@media(max-height:500px){#lesson{background:#12152b;padding:0;place-items:stretch}#lesson .glass{width:100%;max-height:none;height:100%;border-radius:0;box-sizing:border-box;display:grid;grid-template:auto auto minmax(0,1fr) auto / minmax(0,1.15fr) minmax(0,1fr);padding:var(--sat) var(--sar) var(--sab) var(--sal);overflow:hidden auto}
#lsPic{grid-column:1;grid-row:1/-1;height:auto;min-height:0}#lsTop,#lsSay,#lsKeys,#lsRow{grid-column:2}#lsTop{padding:8px 10px 4px 14px}#lsTop h2{font-size:19px}#lsSay{padding:4px 14px 0;font-size:14px;min-height:2.9em}#lsKeys{margin:4px 14px;align-self:start}#lsRow{padding:4px 14px 8px;gap:6px}#lsRow .btn{font-size:13px;padding:0 2px}}`;
const el = (tag, o = {}, ...kids) => { const e = Object.assign(document.createElement(tag), o); for (const k of kids) e.append(k); return e; };
const C = { back: '#1b1f3d', floor: '#3a3f63', stone: '#9a9cb0', edge: '#c8ff2e', steel: '#d7dbe6', post: '#e0503a' };

export class LessonRoom {
  /** h: { touch, look(): what you wear, landed(): your trick book, playing(): in the game now?, tryIt(lesson), closed() } */
  constructor(h) {
    this.h = h; this.t = 0; this.slow = true; this.held = false; this.turn = 0; this.rate = 1; document.head.append(el('style', { textContent: CSS }));
    const b = (id, text, title, fn) => { const q = el('button', { type: 'button', className: 'btn', id, textContent: text, title }); q.onclick = fn; return q; };
    this.title = el('h2'); this.sub = el('small'); this.canvas = el('canvas'); this.canvas.setAttribute('aria-label', 'The trick, done for you. Drag to look at it from another side.'); this.pic = el('div', { id: 'lsPic' }, this.canvas);
    this.say = el('p', { id: 'lsSay' }); this.keys = el('div', { id: 'lsKeys' }); this.keys.setAttribute('role', 'img'); this.row = el('div', { id: 'lsRow' },
      b('lsPrev', 'Previous', 'The trick before it', () => this.step(-1)), this.slowB = b('lsSlow', 'Slow: on', 'Slower while the keys go down', () => { this.slow = !this.slow; this.labels(); }), b('lsNext', 'Next', 'The next trick', () => this.step(1)), this.tryB = b('lsTry', 'Try it', 'Back to the game to do it yourself', () => { const l = this.f; this.close(true); h.tryIt(l); }));
    this.tryB.classList.add('go'); this.box = el('div', { id: 'lesson', className: 'modal hide' }, el('div', { className: 'glass' }, el('div', { id: 'lsTop' }, el('div', {}, this.title, this.sub), b('lsDone', 'Close', 'Back to the list', () => this.close())), this.pic, this.say, this.keys, this.row));
    this.box.setAttribute('role', 'dialog'); this.box.setAttribute('aria-label', 'Show me'); this.box.addEventListener('click', (e) => { if (e.target === this.box) this.close(); }); document.body.append(this.box);
    this.pic.style.cursor = 'grab'; this.keys.style.cursor = 'ew-resize';
    // a drag over the picture goes round it, a tap holds it; a drag along the keys goes through it
    const drag = (on, move, up) => { let d = null; on.addEventListener('pointerdown', (e) => { d = { x: e.clientX, far: 0 }; on.setPointerCapture(e.pointerId); move(e, 0, d); }); on.addEventListener('pointermove', (e) => { if (!d) return; const dx = e.clientX - d.x; d.x = e.clientX; d.far += Math.abs(dx); move(e, dx, d); }); for (const q of ['pointerup', 'pointercancel']) on.addEventListener(q, () => { if (d && up) up(d); d = null; }); };
    drag(this.pic, (e, dx) => { const most = STAGES[this.f.stage].round || Math.PI; this.turn = Math.max(-most, Math.min(most, this.turn - dx * 0.008)); }, (d) => { if (d.far < 6) this.held = !this.held; });
    drag(this.keys, (e) => { const r = this.keys.querySelector('#lsHead').getBoundingClientRect(); this.held = true; this.t = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * this.f.end; }, () => { this.held = false; });
    this.onKey = (e) => { if (/^(Tab|Enter|F\d+)$/.test(e.code) || (e.code === 'Space' && e.target.closest && e.target.closest('#lesson button') && e.target.matches(':focus-visible'))) return; e.stopPropagation(); if (e.code === 'Space') { e.preventDefault(); this.held = !this.held; } else if (e.code === 'ArrowLeft') this.step(-1); else if (e.code === 'ArrowRight') this.step(1); else if (e.code === 'Escape') this.close(); };
    this.tick = (now) => { if (!this.on) return; this.raf = requestAnimationFrame(this.tick); if (this.box.classList.contains('hide')) { this.close(true); return; } const dt = Math.min(0.05, (now - (this.last || now)) / 1000); this.last = now; this.play(dt); };
  }
  get on() { return !!this.f; }
  open(id) {
    if (!this.on) { window.addEventListener('keydown', this.onKey, true); this.build(); this.last = 0; } this.box.classList.remove('hide'); this.show(id); cancelAnimationFrame(this.raf); this.raf = requestAnimationFrame(this.tick); this.box.querySelector('#lsDone').focus({ preventScroll: true });
  }
  close(away = false) {
    if (!this.on) return; this.f = null; cancelAnimationFrame(this.raf); this.box.classList.add('hide'); window.removeEventListener('keydown', this.onKey, true);
    // (a phone has room for few pictures at once: this one is given back)
    if (this.renderer) { this.scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); for (const m of [].concat(o.material || [])) { if (m.map) m.map.dispose(); m.dispose(); } }); this.renderer.dispose(); this.renderer.forceContextLoss(); this.renderer = null; const c = this.canvas; this.canvas = c.cloneNode(); c.replaceWith(this.canvas); }
    if (!away) this.h.closed();
  }
  step(d) { const all = lessons(), i = all.findIndex((l) => l.id === this.f.id); this.show(all[(i + d + all.length) % all.length].id); }
  labels() { this.slowB.textContent = this.slow ? 'Slow: on' : 'Slow: off'; this.slowB.setAttribute('aria-pressed', this.slow); this.row.classList.toggle('no', !this.h.playing()); }
  show(id) {
    const f = this.f = film(id), { name, note } = splitName(f.name), got = this.h.landed()[id]; this.t = 0; this.held = false; this.rate = 1; this.turn = 0; this.said = '';
    this.title.textContent = name; this.sub.textContent = [got ? 'In your trick book' : '', f.pts ? `${fmt(f.pts)} points` : '', note].filter(Boolean).join(' · '); this.labels();
    const rows = rowsOf(f, this.h.touch); this.keys.replaceChildren(...rows.map((r) => { const line = el('span'); for (const [a, z, word] of r.bars) { const i = el('i', { textContent: word || '' }); i.style.left = `${(a / f.end) * 100}%`; i.style.width = `${((z - a) / f.end) * 100}%`; line.append(i); } const d = el('div', {}, el('b', { textContent: this.h.touch ? r.label : keyName(r.label) }), line); r.el = d; return d; }), el('div', { id: 'lsHead', style: 'display:block;height:auto' }, this.head = el('u')));
    this.keys.setAttribute('aria-label', rows.map((r) => `${r.label}: ${r.bars.map(([a, z]) => `${a.toFixed(1)} to ${z.toFixed(1)} s`).join(', ')}`).join('; ')); this.rows = rows;
    if (this.renderer) this.set(f); this.play(0);
  }
  /** Goes on by dt seconds of yours, and draws it */
  play(dt) {
    const f = this.f; if (!this.held) { const want = this.slow ? slowAt(f, this.t) : 1; this.rate += (want - this.rate) * Math.min(1, dt * 10); this.t += dt * this.rate; if (this.t > f.end + 0.5) this.t = 0; }
    const t = Math.min(f.end, this.t), x = Math.min(f.frames.length - 1.001, (t / f.end) * (f.frames.length - 1)), i = Math.floor(x), s = blendFrames(f.frames[i], f.frames[i + 1], x - i), line = saidAt(f, t);
    if (line !== this.said) { this.said = line; this.say.innerHTML = howHTML(line, this.h.touch); } this.head.style.left = `${(t / f.end) * 100}%`; for (const r of this.rows) r.el.classList.toggle('on', r.bars.some(([a, z]) => t >= a && t < z)); this.now = { t, s, held: heldAt(f, t) };
    if (this.renderer) this.draw(s, Math.abs(t - (this.was ?? t))); this.was = t;
  }
  // ---- the studio
  build() {
    try {
      const r = this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true }); r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.15; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
      const S = this.scene = new THREE.Scene(); S.background = new THREE.Color(C.back); S.fog = new THREE.Fog(C.back, 11, 30); this.camera = new THREE.PerspectiveCamera(39, 1, 0.1, 60); S.add(new THREE.HemisphereLight('#cfd6ff', '#4a3f52', 1.5));
      const sun = this.sun = new THREE.DirectionalLight('#fff0dc', 2.6); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 16 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.02; S.add(sun, sun.target);
      this.sk = buildSkater({ fine: true }); this.sk.setGear(this.h.look()); this.sk.root.traverse((o) => { if (o.isMesh) o.castShadow = true; }); fuse(this.sk.root); S.add(this.sk.root); this.place = null;
    } catch { this.renderer = null; this.pic.classList.add('hide'); }       // (no second picture to be had: the keys and the words say it alone)
  }
  /** The thing it is done on, and the line the board will take through the air */
  set(f) {
    if (this.place) { this.scene.remove(this.place); this.place.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); } const G = this.place = new THREE.Group(), W = f.world; this.scene.add(G);
    const mat = (color, more = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...more }), add = (g, m, x = 0, y = 0, z = 0) => { const q = new THREE.Mesh(g, m); q.position.set(x, y, z); q.castShadow = q.receiveShadow = true; G.add(q); return q; };
    // the floor, as the world has it (a hill falls away), ruled in meters
    const n = 90, m = 24, g = new THREE.PlaneGeometry(m * 2, n, m * 2, n).rotateX(-Math.PI / 2).translate(0, 0, n / 2 - 22), p = g.attributes.position, hilly = f.stage === 'hill'; if (hilly) for (let i = 0; i < p.count; i++) p.setY(i, W.height(p.getX(i), p.getZ(i))); g.computeVertexNormals();
    const fm = mat(C.floor, { roughness: 0.95 }); fm.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vM;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvM = position.xz;'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vM;').replace('#include <color_fragment>', '#include <color_fragment>\nvec2 q = abs(fract(vM - 0.5) - 0.5) / fwidth(vM); diffuseColor.rgb *= 1.0 + 0.35 * (1.0 - min(min(q.x, q.y), 1.0)) * smoothstep(0.5, 0.05, max(fwidth(vM).x, fwidth(vM).y));'); };
    const floor = new THREE.Mesh(g, fm); floor.receiveShadow = true; G.add(floor);
    const edge = (a, b, r = 0.03, c = C.steel) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), q = add(new THREE.CylinderGeometry(r, r, A.distanceTo(B), 12), mat(c, { roughness: 0.3, metalness: 0.7 })); q.position.copy(A).lerp(B, 0.5); q.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.sub(A).normalize()); return q; };
    for (const q of W.features) {
      if (q.type === 'box') { add(new THREE.BoxGeometry(q.x1 - q.x0, q.h, q.z1 - q.z0), mat(C.stone), (q.x0 + q.x1) / 2, q.h / 2, (q.z0 + q.z1) / 2); if (f.stage === 'curb') edge([q.x0 + 0.02, q.h - 0.02, q.z0], [q.x0 + 0.02, q.h - 0.02, q.z1], 0.035); }
      if (q.type === 'quarter') { const k = 28, v = [], ix = []; for (let i = 0; i <= k; i++) { const d = q.L * Math.sin((i / k) * Math.PI / 2), y = q.R - Math.sqrt(Math.max(0, q.R * q.R - d * d)); v.push(q.a0, y, q.start + d, q.a1, y, q.start + d); if (i < k) ix.push(2 * i, 2 * i + 2, 2 * i + 1, 2 * i + 1, 2 * i + 2, 2 * i + 3); } const c = new THREE.BufferGeometry(); c.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); c.setIndex(ix); c.computeVertexNormals(); add(c, mat(C.stone, { side: THREE.DoubleSide })); }
      if (q.pts && q.h && q.type !== 'box') { add(new THREE.CylinderGeometry(0.13, 0.15, q.h - 0.12, 18), mat(C.post), 0, (q.h - 0.12) / 2, 9); add(new THREE.CylinderGeometry(0.1, 0.17, 0.12, 18), mat(C.post), 0, q.h - 0.06, 9); for (const s of [1, -1]) { const a = add(new THREE.CylinderGeometry(0.055, 0.055, 0.1, 12), mat(C.steel), s * 0.17, q.h * 0.62, 9); a.rotation.z = Math.PI / 2; } }
    }
    for (const q of W.rails) { const [a, b] = [q.pts[0], q.pts.at(-1)]; edge(a, b, q.kind === 'coping' ? 0.035 : 0.03, q.kind === 'coping' ? C.steel : C.edge); if (q.kind === 'rail') for (const k of [0.04, 0.5, 0.96]) edge([a[0], 0, a[2] + (b[2] - a[2]) * k], [a[0], a[1], a[2] + (b[2] - a[2]) * k], 0.024); }
    // where the board goes, bright where a key is down: so you see at which point of it you press
    const L = lineOf(f); if (L.pts.length > 3) { const c = new THREE.CatmullRomCurve3(L.pts.map((q) => new THREE.Vector3(q[0], q[1] + 0.07, q[2]))), N = Math.min(400, L.pts.length * 2), tg = new THREE.TubeGeometry(c, N, 0.014, 6), col = new Float32Array(tg.attributes.position.count * 3), on = new THREE.Color(C.edge), off = new THREE.Color('#6d73a0'); for (let i = 0; i <= N; i++) { const k = L.on[Math.min(L.on.length - 1, Math.round((i / N) * (L.on.length - 1)))] ? on : off; for (let j = 0; j <= 6; j++) k.toArray(col, (i * 7 + j) * 3); } tg.setAttribute('color', new THREE.BufferAttribute(col, 3)); G.add(new THREE.Mesh(tg, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.85 }))); }
    for (let i = 0; i < 40; i++) this.sk.update(f.frames[0], 0.05, W);       // (out of whatever they did last)
    this.was = 0;
  }
  draw(s, dt) {
    const r = this.renderer, w = this.pic.clientWidth, h = this.pic.clientHeight, pr = Math.min(devicePixelRatio || 1, 2); if (!w || !h) return; if (w !== this.w || h !== this.hh || r.getPixelRatio() !== pr) { this.w = w; this.hh = h; r.setPixelRatio(pr); r.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); }
    const f = this.f, K = STAGES[f.stage].cam, out = Math.max(1, Math.min(1.5, 1.08 / (w / h))), at = K.still || [s.pos.x * 0.5, s.pos.y * (K.lift ?? 0.78) + 0.86, s.pos.z + K.ahead * 0.35], a = Math.atan2(K.side, K.ahead) + this.turn, d = Math.hypot(K.side, K.ahead) * out;
    this.camera.position.set(at[0] + Math.sin(a) * d, at[1] + (K.up - 0.86) * out, at[2] + Math.cos(a) * d); this.camera.lookAt(...at); this.sun.position.set(s.pos.x + 2.4, s.pos.y + 7, s.pos.z - 2); this.sun.target.position.set(s.pos.x, s.pos.y, s.pos.z);
    this.sk.update(s, dt, f.world); r.render(this.scene, this.camera);
  }
}
/** What the game says when you go off to try one */
export const tryLine = (l, touch) => `${splitName(l.name).name}: ${touch ? touchInput(l.input) : keyed(l.input)}`;
