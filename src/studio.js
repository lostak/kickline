// The panel of the replay editor (edit.js does the cutting): a strip with the shots, drag it to any moment, drag its ends to make
// it longer or shorter; a camera and a speed for the shot you are in; the picture's shape; and the video. Made and fetched when
// somebody opens it. main.js gives it the ways in and out. tests/browser/studio.smoke.mjs.
import { CAMS, EDIT, Edit, EditPlay, SHAPES, SPEEDS, cropOf, cutForYou, wholeTape } from './edit.js';

const CSS = `
#studio{position:absolute;left:0;right:0;bottom:0;z-index:4;pointer-events:auto;box-sizing:border-box;padding:10px calc(12px + var(--sar)) calc(10px + var(--sab)) calc(12px + var(--sal));background:rgba(12,14,32,.9);border-top:1px solid rgba(200,255,46,.35);display:grid;gap:8px;touch-action:none;user-select:none;-webkit-user-select:none}
#studio.hide,body.filming #studio,body.filming #stCrop{display:none}
#studio button{min-height:44px;border-radius:11px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.07);color:#fff;font:700 14px Manrope,system-ui,sans-serif;padding:0 10px;white-space:nowrap}
#studio button[aria-pressed=true]{border-color:var(--lime);color:var(--lime);background:rgba(200,255,46,.12)}#studio button:disabled{opacity:.4}#studio .go{background:var(--lime);color:#14160a;border-color:var(--lime);font-weight:800}
#stTape{position:relative;height:52px;margin:0 16px;border-radius:10px;background:rgba(255,255,255,.07)}
#stTape .sh{position:absolute;top:6px;bottom:6px;box-sizing:border-box;border:1px solid rgba(255,255,255,.3);border-radius:8px;background:rgba(120,140,255,.28);display:grid;place-items:center;font:700 13px Manrope,system-ui,sans-serif;color:#fff;overflow:hidden;white-space:nowrap;pointer-events:none}#stTape .sh.on{border:2px solid var(--lime);background:rgba(200,255,46,.2)}
#stTape .act{position:absolute;bottom:1px;height:3px;border-radius:2px;background:#ffb15a;pointer-events:none}
#stTape .end{position:absolute;top:0;bottom:0;width:32px;margin-left:-16px;display:grid;place-items:center}#stTape .end::before{content:"";width:9px;height:100%;border-radius:5px;background:var(--lime)}#stTape .a{transform:translateX(-7px)}#stTape .b{transform:translateX(7px)}
#stHead{position:absolute;top:-5px;bottom:-5px;width:3px;margin-left:-1.5px;border-radius:2px;background:#fff;box-shadow:0 0 6px rgba(0,0,0,.8);pointer-events:none}
#stCams{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px}#studio #stCams button{padding:0 4px}@media (max-width:380px){#studio button{font-size:13px;padding:0 6px}}#stRow,#stOut{display:flex;gap:6px}#stRow button,#stOut button{flex:1 1 auto}#stSpeed{display:flex;gap:0;flex:3 1 auto}#stSpeed button{border-radius:0;padding:0 7px;margin-left:-1px}#stSpeed button:first-child{border-radius:11px 0 0 11px;margin:0}#stSpeed button:last-child{border-radius:0 11px 11px 0}
#stCrop{position:absolute;inset:0;pointer-events:none;display:flex;justify-content:center;align-items:center;overflow:hidden}#stCrop i{flex:none;box-shadow:0 0 0 2000px rgba(0,0,0,.62)}#stCrop.hide{display:none}
@media (orientation:landscape) and (max-height:500px){#studio{gap:6px;padding-top:8px;padding-bottom:calc(6px + var(--sab))}#stTape{height:40px}#studio button{min-height:40px;font-size:13px}#stCams{grid-template-columns:repeat(8,minmax(0,1fr))}#stLow{display:flex;gap:6px}#stRow{flex:3 1 auto}#stOut{flex:2 1 auto}#stRow button,#stOut button{padding:0 8px}}
@media not all and (orientation:landscape) and (max-height:500px){#stLow{display:grid;gap:8px}}
@media (min-width:900px) and (min-height:501px){#studio{left:50%;right:auto;transform:translateX(-50%);width:min(860px,96vw);border:1px solid rgba(200,255,46,.35);border-radius:16px;bottom:14px}#stCams{grid-template-columns:repeat(8,minmax(0,1fr))}#stLow{display:flex;gap:8px}#stRow{flex:3 1 auto}#stOut{flex:2 1 auto}}
body.editing #rBars,body.editing #rTag,body.editing:not(.filming) #rSave,body.editing #rEdit,body.editing #rPart,body.editing #rCover,body.editing #tools{display:none!important}`;
const el = (tag, o = {}, ...kids) => { const e = Object.assign(document.createElement(tag), o); for (const k of kids) e.append(k); return e; };

export class Studio {
  /** h: { root, film(shape): begins the video from the top, stop(): out of it, view(px): how far up the picture goes, size(): [w, h] of it, touched() } */
  constructor(h) {
    this.h = h; this.turn = 0; this.shape = 'screen'; document.head.append(el('style', { textContent: CSS }));
    const b = (id, text, title, fn) => { const q = el('button', { type: 'button', id, textContent: text, title }); q.onclick = (e) => { e.stopPropagation(); fn(); this.draw(); }; return q; };
    this.tape = el('div', { id: 'stTape' }); this.tape.setAttribute('role', 'slider'); this.tape.setAttribute('aria-label', 'The clip: drag to any moment'); this.head = el('i', { id: 'stHead' }); this.tape.style.cursor = 'pointer';
    this.cams = CAMS.map((c) => { const q = b(`stCam-${c.id}`, c.name, `${c.name} camera for this shot`, () => this.edit.set(this.at, { cam: c.id })); q.dataset.cam = c.id; return q; });
    this.speeds = SPEEDS.map((s) => { const q = b(`stSp-${s.id}`, s.name, s.id === 'auto' ? 'Slow motion in the tricks' : 'How fast this shot plays', () => this.edit.set(this.at, { speed: s.id })); q.dataset.speed = s.id; return q; });
    const speed = el('div', { id: 'stSpeed' }, ...this.speeds); speed.setAttribute('role', 'group'); speed.setAttribute('aria-label', 'Speed of this shot');
    this.playB = b('stPlay', 'Play', 'Play or stop', () => this.toggle()); this.cutB = b('stCut', 'Cut', 'Cut here: a new shot begins', () => { if (this.edit.cut(this.play.t)) this.play.held = true; else this.h.say('Too close to another cut'); }); this.joinB = b('stJoin', 'Join', 'Take the cut before this shot away', () => this.edit.join(this.at || 1));
    this.shapeB = b('stShape', '', 'The shape of the video', () => { const i = SHAPES.findIndex((s) => s.id === this.shape); this.shape = SHAPES[(i + 1) % SHAPES.length].id; }); this.saveB = b('stSave', 'Save video', 'Play it from the top into a video', () => this.h.film(this.shape)); this.saveB.className = 'go';
    this.box = el('div', { id: 'studio' }, this.tape, el('div', { id: 'stCams' }, ...this.cams, b('stAuto', 'Cut for me', 'Cut it for you; again for another one', () => { cutForYou(this.edit, this.turn++); this.play.seek(this.edit.a); this.play.held = false; })), el('div', { id: 'stLow' }, el('div', { id: 'stRow' }, this.playB, this.cutB, this.joinB, speed), el('div', { id: 'stOut' }, this.shapeB, b('stDone', 'Done', 'Back to skating', () => this.h.stop()), this.saveB)));
    this.box.setAttribute('role', 'region'); this.box.setAttribute('aria-label', 'Replay editor'); this.crop = el('div', { id: 'stCrop', className: 'hide' }, el('i')); h.root.append(this.crop, this.box); this.box.classList.add('hide');
    for (const t of ['touchstart', 'touchmove', 'mousedown', 'wheel']) this.box.addEventListener(t, (e) => e.stopPropagation(), { passive: true });
    this.tape.addEventListener('pointerdown', (e) => this.grab(e)); this.tape.addEventListener('pointermove', (e) => this.pull(e)); for (const t of ['pointerup', 'pointercancel']) this.tape.addEventListener(t, () => { this.held = null; });
    this.key = (e) => this.press(e); this.fit = () => this.layout();
  }
  get on() { return !!this.play; }
  get at() { return this.edit.shotAt(Math.min(this.play.t, this.edit.b - 1e-6)); }
  /** Opens on a tape of frames, its clip from a to b at first. Returns what plays it (EditPlay) */
  open(frames, a, b) {
    const f = wholeTape(frames, b); this.edit = new Edit(f, Math.max(f[0].t, a), b); cutForYou(this.edit, this.turn++); this.play = new EditPlay(this.edit); document.body.classList.add('editing'); this.box.classList.remove('hide'); window.addEventListener('keydown', this.key, true); window.addEventListener('resize', this.fit); this.draw(); this.layout(); return this.play;
  }
  close() { if (!this.play) return; this.play = this.edit = null; this.held = null; document.body.classList.remove('editing'); this.box.classList.add('hide'); this.crop.classList.add('hide'); window.removeEventListener('keydown', this.key, true); window.removeEventListener('resize', this.fit); this.h.view(0); }
  toggle() { const p = this.play; if (p.held || p.done) { if (p.t >= this.edit.b - 0.02 || p.t < this.edit.a) p.seek(this.edit.a); p.held = false; p.done = false; } else p.held = true; }
  // it came to its end: back to the top, standing
  ended() { this.play.seek(this.edit.a); this.play.held = true; this.draw(); }
  press(e) {
    if (!this.play || document.querySelector('.modal:not(.hide)') || document.body.classList.contains('filming')) return; const k = e.code, t = this.play.t, go = { Space: () => this.toggle(), KeyC: () => this.cutB.click(), ArrowLeft: () => { this.play.held = true; this.play.seek(Math.max(this.edit.a, t - 1 / 30)); }, ArrowRight: () => { this.play.held = true; this.play.seek(Math.min(this.edit.b, t + 1 / 30)); }, Escape: () => this.h.stop() }[k]; if (!go && /^(Tab|Enter|F\d+)$/.test(k)) return; e.stopPropagation(); if (!go) return; e.preventDefault(); go(); if (this.play) { this.h.touched(); this.draw(); }
  }
  // ---- the strip
  timeAt(x) { const r = this.tape.getBoundingClientRect(); return this.edit.from + Math.max(0, Math.min(1, (x - r.left) / r.width)) * (this.edit.to - this.edit.from); }
  grab(e) { e.preventDefault(); e.stopPropagation(); this.tape.setPointerCapture(e.pointerId); const end = e.target.closest('.end'); this.held = end ? (end.classList.contains('a') ? 'a' : 'b') : 'head'; this.play.held = true; this.pull(e); }
  pull(e) {
    if (!this.held) return; const t = this.timeAt(e.clientX), E = this.edit; if (this.held === 'a') { E.trim(Math.min(t, E.b - EDIT.clip), E.b); this.play.seek(E.a); } else if (this.held === 'b') { E.trim(E.a, Math.max(t, E.a + EDIT.clip)); this.play.seek(E.b - 0.01); } else this.play.seek(Math.max(E.a, Math.min(E.b - 0.01, t))); this.h.touched(); this.draw();
  }
  /** The panel as the edit is now */
  draw() {
    if (!this.play) return; const E = this.edit, W = E.to - E.from || 1, pc = (t) => `${(((t - E.from) / W) * 100).toFixed(2)}%`, at = this.at, shot = E.shots[at], wide = this.tape.clientWidth || 300;
    const sig = JSON.stringify([E.a, E.b, E.shots, at, this.shape, this.play.held, wide]); if (sig !== this.sig) {
      this.sig = sig; this.tape.replaceChildren(...E.shots.map((s, i) => { const px = ((E.endOf(i) - s.t) / W) * wide, name = CAMS.find((c) => c.id === s.cam).name, q = el('span', { className: `sh${i === at ? ' on' : ''}`, textContent: px > name.length * 8.4 + 8 ? name : px > 16 ? String(i + 1) : '' }); q.style.left = pc(s.t); q.style.width = `${((E.endOf(i) - s.t) / W) * 100}%`; return q; }), ...['a', 'b'].map((k) => { const q = el('span', { className: `end ${k}` }); q.style.left = pc(E[k]); return q; }), this.head);
      for (const q of this.cams) q.setAttribute('aria-pressed', String(q.dataset.cam === shot.cam)); for (const q of this.speeds) q.setAttribute('aria-pressed', String(q.dataset.speed === String(shot.speed))); this.playB.textContent = this.play.held ? 'Play' : 'Stop'; this.joinB.disabled = E.shots.length < 2; this.shapeB.textContent = SHAPES.find((s) => s.id === this.shape).name; this.tape.setAttribute('aria-valuetext', `${E.shots.length} shots, ${E.seconds.toFixed(1)} s`); this.frame();
    }
    this.head.style.left = pc(Math.max(E.a, Math.min(E.b, this.play.t)));
  }
  // what the video will leave out, and the picture moved up from behind the panel
  frame() { const [w, h] = this.h.size(), c = cropOf(w, h, this.shape); this.crop.classList.toggle('hide', this.shape === 'screen'); Object.assign(this.crop.firstChild.style, { width: `${c.w}px`, height: `${c.h}px` }); }
  layout() { if (!this.play) return; this.sig = null; this.draw(); const up = innerWidth >= 900 && innerHeight > 500 ? 60 : this.box.offsetHeight / 2; this.crop.firstChild.style.transform = `translateY(${-up}px)`; this.h.view(up); }
}
