// The panel of your magazine cover (covers.js says what is worth a picture, coverpage.js prints the page): which trick, the moment, where the
// photographer stands, the design, and what the editor says to it. The name of the magazine hangs in the world right behind you, so that you stand in
// front of it on the screen and in the picture. Made and fetched when somebody opens it; main.js gives it the ways in and out. tests/browser/cover.smoke.mjs.
import * as THREE from '../vendor/three.module.min.js';
import { COVER, LENSES, PAGE, judge, pickOf, screenFov, stillAt, turnFor, verdict, wordsOf } from './covers.js';
import { DESIGNS, MAST, letters, paintMast, paintWords } from './coverpage.js';
import { frameAt } from './tape.js';

const CSS = `
#coverRoom{position:absolute;left:0;right:0;bottom:0;z-index:4;pointer-events:auto;box-sizing:border-box;padding:10px calc(12px + var(--sar)) calc(10px + var(--sab)) calc(12px + var(--sal));background:rgba(12,14,32,.94);border-top:1px solid rgba(200,255,46,.35);display:grid;gap:8px;align-content:center;color:#fff;user-select:none;-webkit-user-select:none}
#coverRoom.hide{display:none}#coverRoom button{min-height:44px;border-radius:11px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.07);color:#fff;font:700 14px/1.2 Manrope,system-ui,sans-serif;padding:0 6px}
#coverRoom button[aria-pressed=true]{border-color:var(--lime);color:var(--lime);background:rgba(200,255,46,.12)}#coverRoom .go{background:var(--lime);color:#14160a;border-color:var(--lime);font-weight:800}
#cvSay{display:grid;grid-template-columns:auto minmax(0,1fr);gap:0 12px;align-items:center;min-height:42px}#cvSum{font:800 28px/1 "Chakra Petch",Manrope,sans-serif;min-width:48px;text-align:center}#cvSum.ok{color:var(--lime)}#cvSay b{display:block;font:700 14px/1.25 Manrope,system-ui,sans-serif}#cvSay small{display:block;font:600 12.5px/1.3 Manrope,system-ui,sans-serif;color:var(--dim)}
#cvTricks{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}#coverRoom #cvTricks button{padding:5px 6px;overflow-wrap:anywhere;font-size:13px}#cvTricks.hide{display:none}
#cvPull{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:0 14px}#cvPull label{display:grid;gap:0;font:600 12px Manrope,system-ui,sans-serif;color:var(--dim)}#cvPull input{width:100%;height:32px;margin:0;accent-color:var(--lime)}
#cvLens{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px}#cvOut{display:grid;grid-template-columns:1fr 1fr 1.5fr;gap:6px}
#cvShade{position:absolute;inset:0;overflow:hidden;pointer-events:none}#cvShade i{position:absolute;box-shadow:0 0 0 3000px rgba(8,9,22,.82)}#cvPage{position:absolute;z-index:2;touch-action:none;pointer-events:auto}#cvShade.hide,#cvPage.hide{display:none}
@media (orientation:landscape){#coverRoom{left:auto;top:0;width:min(46vw,420px);border-top:0;border-left:1px solid rgba(200,255,46,.35);padding:calc(10px + var(--sat)) calc(12px + var(--sar)) calc(10px + var(--sab)) 12px;overflow-y:auto}}
@media (orientation:landscape) and (max-height:500px){#coverRoom{gap:6px;padding-top:calc(6px + var(--sat));padding-bottom:calc(6px + var(--sab))}#cvPull input{height:28px}#coverRoom button{font-size:13px}#cvSum{font-size:24px}}
body.covering #rBars,body.covering #rTag,body.covering #rSave,body.covering #rEdit,body.covering #rPart,body.covering #rCover,body.covering #tools,body.covering #unlock,body.covering #attrib{display:none!important}`;
const el = (tag, o = {}, ...kids) => { const e = Object.assign(document.createElement(tag), o); for (const k of kids) e.append(k); return e; };

export class CoverRoom {
  /** h: { root, scene: render.js Scene, world(), sun(): { x, z } | null, who(): { who, park, city, no }, brief(), stop(), took({ canvas, moment, grade, design }), say() } */
  constructor(h) {
    this.h = h; this.design = DESIGNS[0].id; this.lens = LENSES[0].id; document.head.append(el('style', { textContent: CSS }));
    const b = (id, text, title, fn) => { const q = el('button', { type: 'button', id, textContent: text, title }); q.onclick = (e) => { e.stopPropagation(); fn(); this.show(); }; return q; }, pull = (id, name, min, max, step, fn) => { const q = el('input', { type: 'range', id, min, max, step }); q.oninput = () => { fn(+q.value); this.show(); }; return [q, el('label', {}, name, q)]; };
    this.sum = el('div', { id: 'cvSum' }); this.line = el('b'); this.ask = el('small'); this.tricks = el('div', { id: 'cvTricks' }); this.tricks.setAttribute('role', 'group'); this.tricks.setAttribute('aria-label', 'Which trick');
    const [when, whenL] = pull('cvWhen', 'Moment', 0, 1, 0.001, (v) => { this.play.t = this.from + (this.to - this.from) * v; }), [turn, turnL] = pull('cvTurn', 'Angle', -180, 180, 1, (v) => { this.turn = v; }), [near, nearL] = pull('cvNear', 'Distance', 0.5, 1.6, 0.01, (v) => { this.near = v; }); Object.assign(this, { when, turnI: turn, nearI: near });
    this.lenses = LENSES.map((l) => { const q = b(`cvL-${l.id}`, l.name, `${l.name}: another place to take it from`, () => { this.lens = l.id; this.near = 1; this.turn = this.startAt(); }); q.dataset.lens = l.id; return q; }); this.designB = b('cvDesign', '', 'The design of the page', () => { this.design = DESIGNS[(DESIGNS.findIndex((d) => d.id === this.design) + 1) % DESIGNS.length].id; this.print(); });
    const take = b('cvTake', 'Take the cover', 'Make this the cover', () => this.take()); take.className = 'go'; const say = el('div', { id: 'cvSay' }, this.sum, el('div', {}, this.line, this.ask)); say.setAttribute('role', 'status');
    this.box = el('div', { id: 'coverRoom', className: 'hide' }, say, this.tricks, el('div', { id: 'cvPull' }, whenL, turnL, nearL), el('div', { id: 'cvLens' }, ...this.lenses), el('div', { id: 'cvOut' }, this.designB, b('cvDone', 'Done', 'Back to skating', () => h.stop()), take)); this.box.setAttribute('role', 'region'); this.box.setAttribute('aria-label', 'Your magazine cover');
    this.hole = el('i'); this.shade = el('div', { id: 'cvShade', className: 'hide' }, this.hole); this.page = el('canvas', { id: 'cvPage', className: 'hide' }); this.page.setAttribute('role', 'img'); this.page.style.cursor = 'grab'; h.root.append(this.shade, this.page, this.box);
    for (const t of ['touchstart', 'touchmove', 'mousedown', 'wheel']) for (const q of [this.box, this.page]) q.addEventListener(t, (e) => e.stopPropagation(), { passive: true });
    // (drag the page to walk round you, two fingers or the wheel to come closer)
    const on = new Map(); let wide = 0; const gap = () => { const [p, q] = [...on.values()]; return Math.hypot(p.x - q.x, p.y - q.y); };
    this.page.addEventListener('pointerdown', (e) => { e.stopPropagation(); try { this.page.setPointerCapture(e.pointerId); } catch { /* gone again */ } on.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (on.size === 2) wide = gap(); });
    this.page.addEventListener('pointermove', (e) => { const p = on.get(e.pointerId); if (!p || !this.play) return; const dx = e.clientX - p.x; p.x = e.clientX; p.y = e.clientY; if (on.size === 2) { const n = gap(); if (wide > 20 && n > 20) this.closer(wide / n); wide = n; } else if (on.size === 1) this.turn = ((this.turn + dx * 0.5 + 540) % 360) - 180; this.show(); });
    for (const t of ['pointerup', 'pointercancel']) this.page.addEventListener(t, (e) => on.delete(e.pointerId)); this.page.addEventListener('wheel', (e) => { if (!this.play) return; this.closer(Math.exp(e.deltaY * 0.001)); this.show(); }, { passive: true });
    this.key = (e) => { if (!this.play || document.querySelector('.modal:not(.hide)')) return; if (/^(Tab|Enter|F\d+)$/.test(e.code)) return; e.stopPropagation(); if (e.code === 'Escape') { e.preventDefault(); h.stop(); } }; this.fit = () => this.layout();
    // the name behind you: a sheet across the top of the page, a step further off than you are
    this.mastC = el('canvas', { width: PAGE.w, height: Math.round(PAGE.h * MAST.high) }); this.mastT = new THREE.CanvasTexture(this.mastC); this.mastT.colorSpace = THREE.SRGBColorSpace; this.mast = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.mastT, transparent: true, depthWrite: false, toneMapped: false, fog: false })); this.mast.name = 'mast'; this.mast.frustumCulled = false; this.mast.renderOrder = 50; this.mast.raycast = () => {};
  }
  get on() { return !!this.play; }
  /** Opens it on a stretch of tape and the moments in it (covers.js momentsOf). Returns what plays it: it stands still */
  open(frames, moments) {
    const room = this; this.f = frames; this.moments = moments.slice().sort((a, b) => b.points - a.points).slice(0, 6).sort((a, b) => a.t - b.t); this.brief = this.h.brief(); this.play = { f: frames, t: frames[0].t, rate: 1, held: true, done: false, progress: 0, seek(t) { this.t = t; }, advance() { return { frame: frameAt(frames, this.t).frame, dt: 0 }; }, camera: () => room.camera() };
    const first = pickOf(this.moments, this.brief) || this.moments[0]; document.body.classList.add('covering'); for (const e of [this.box, this.page, this.shade]) e.classList.remove('hide'); window.addEventListener('keydown', this.key, true); window.addEventListener('resize', this.fit); this.h.scene.scene.add(this.mast);
    this.tricks.replaceChildren(...this.moments.map((m) => { const q = el('button', { type: 'button', textContent: m.name, title: `Take the picture of the ${m.name}` }); q.onclick = (e) => { e.stopPropagation(); this.pick(m); this.show(); }; return q; })); this.tricks.classList.toggle('hide', this.moments.length < 2);
    this.near = 1; this.pick(first); this.layout(); letters().then(() => { if (this.on) { this.print(); this.stale = ''; this.show(); } }); return this.play;
  }
  close() { if (!this.play) return; this.play = null; document.body.classList.remove('covering'); for (const e of [this.box, this.page, this.shade]) e.classList.add('hide'); window.removeEventListener('keydown', this.key, true); window.removeEventListener('resize', this.fit); this.mast.removeFromParent(); this.h.scene.camera.clearViewOffset(); }
  pick(m) { this.m = m; this.from = Math.max(this.f[0].t, m.a - COVER.nudge); this.to = Math.min(this.f.at(-1).t, m.b + COVER.nudge); this.play.t = m.t; this.turn = this.startAt(); this.print(); }
  startAt() { return turnFor(this.h.world(), this.f, this.play.t, this.lens, this.h.sun()); }
  closer(k) { this.near = Math.max(0.5, Math.min(1.6, this.near * k)); }
  /** Where the photographer is now (worked out again only when something was moved) */
  shot() { const k = [this.play.t, this.lens, this.turn, this.near].join(); if (k !== this.shotK) { this.shotK = k; this.still = stillAt(this.h.world(), this.f, this.play.t, this.lens, this.turn, this.near); } return this.still; }
  camera() { const s = this.shot(), fov = screenFov(s.fov, innerHeight, this.at.h); this.hang(s); return { pos: s.pos, look: s.look, fov: Math.min(150, fov) }; }
  /** The name on its sheet, across the top of the page */
  hang(s) {
    const d = Math.hypot(s.look.x - s.pos.x, s.look.y - s.pos.y, s.look.z - s.pos.z), D = d + 0.95 + d * 0.04, high = 2 * D * Math.tan((s.fov * Math.PI) / 360), q = this.mast; q.position.set(s.pos.x, s.pos.y, s.pos.z); q.up.set(0, 1, 0); q.lookAt(2 * s.pos.x - s.look.x, 2 * s.pos.y - s.look.y, 2 * s.pos.z - s.look.z); q.scale.set(high * PAGE.k, high * MAST.high, 1); q.translateZ(-D); q.translateY(high * (0.5 - MAST.high / 2));
  }
  print() { paintMast(this.mastC.getContext('2d'), PAGE.w, PAGE.h, this.design); this.mastT.needsUpdate = true; this.words = wordsOf(this.m, this.h.who()); this.stale = ''; }
  grade() { return judge(this.f, this.m, this.play.t, this.shot(), this.brief); }
  seal(G) { return G.cover ? 'COVER OF THE MONTH' : ''; }
  show() {
    if (!this.play) return; const G = this.grade(), seal = this.seal(G), put = (e, s) => { if (e.textContent !== s) e.textContent = s; }; put(this.sum, G.sum.toFixed(1)); this.sum.classList.toggle('ok', G.cover); put(this.line, verdict(G, this.brief)); put(this.ask, `${this.brief.name}: ${this.brief.ask.toLowerCase()}`); put(this.designB, DESIGNS.find((d) => d.id === this.design).name);
    for (const q of this.lenses) q.setAttribute('aria-pressed', String(q.dataset.lens === this.lens)); [...this.tricks.children].forEach((q, i) => q.setAttribute('aria-pressed', String(this.moments[i] === this.m))); for (const [q, v] of [[this.when, (this.play.t - this.from) / (this.to - this.from)], [this.turnI, this.turn], [this.nearI, this.near]]) if (Math.abs(+q.value - v) > 1e-3) q.value = v;
    const k = [this.design, this.m.a, seal, this.page.width].join(); if (k !== this.stale) { this.stale = k; paintWords(this.page.getContext('2d'), this.page.width, this.page.height, this.words, this.design, seal); this.page.setAttribute('aria-label', `The cover: ${this.m.name}`); }
  }
  /** The picture is steady: nothing to do in a frame (main.js calls it after the camera is set) */
  draw() {}
  ended() {}
  layout() {
    if (!this.play) return; const B = this.box.getBoundingClientRect(), side = innerWidth > innerHeight, css = getComputedStyle(document.documentElement), inset = (n) => parseFloat(css.getPropertyValue(n)) || 0, x0 = side ? inset('--sal') + 8 : 8, x1 = side ? B.left - 8 : innerWidth - 8, y0 = inset('--sat') + 8, y1 = (side ? innerHeight - inset('--sab') : B.top) - 8;
    const h = Math.max(120, Math.min(y1 - y0, (x1 - x0) / PAGE.k)), w = h * PAGE.k, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, k = Math.min(2.5, devicePixelRatio || 1); this.at = { w, h, x: cx - w / 2, y: cy - h / 2 }; for (const e of [this.page, this.hole]) Object.assign(e.style, { left: `${this.at.x}px`, top: `${this.at.y}px`, width: `${w}px`, height: `${h}px` });
    this.page.width = Math.round(w * k); this.page.height = Math.round(h * k); this.h.scene.camera.setViewOffset(innerWidth, innerHeight, Math.round(innerWidth / 2 - cx), Math.round(innerHeight / 2 - cy), innerWidth, innerHeight); this.stale = ''; this.show();
  }
  /** The page as a picture, PAGE.w x PAGE.h: the scene once more, as big as the screen has it, and the words over it */
  picture() {
    const S = this.h.scene, cam = S.camera, c = el('canvas', { width: PAGE.w, height: PAGE.h }), x = c.getContext('2d'), s = this.shot(), fov = cam.fov, ph = Math.min(innerHeight, innerWidth / PAGE.k); cam.clearViewOffset(); cam.fov = screenFov(s.fov, innerHeight, ph); cam.updateProjectionMatrix(); cam.position.set(s.pos.x, s.pos.y, s.pos.z); cam.lookAt(s.look.x, s.look.y, s.look.z); this.hang(s); S.render();
    const d = S.renderer.domElement, kx = d.width / innerWidth, ky = d.height / innerHeight, pw = ph * PAGE.k; x.imageSmoothingQuality = 'high'; x.drawImage(d, ((innerWidth - pw) / 2) * kx, ((innerHeight - ph) / 2) * ky, pw * kx, ph * ky, 0, 0, PAGE.w, PAGE.h); cam.fov = fov; cam.updateProjectionMatrix(); this.layout();
    const G = this.grade(), t = el('canvas', { width: PAGE.w, height: PAGE.h }); paintWords(t.getContext('2d'), PAGE.w, PAGE.h, this.words, this.design, this.seal(G)); x.drawImage(t, 0, 0); return { canvas: c, grade: G, moment: this.m, design: this.design };
  }
  take() { try { this.h.took(this.picture()); } catch (e) { console.warn('cover', e); this.h.say('The picture didn\'t work out. Try once more'); } }
}
