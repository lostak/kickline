// The panel of your part (part.js cuts it): which of your lines are in it, another cut, its song, the picture's shape, and the video. What is written
// over the picture is drawn by the very function the video is made with, so that you see what you will send. Made and fetched when somebody opens it;
// main.js gives it the ways in and out. tests/browser/part.smoke.mjs.
import { SHAPES, cropOf } from './edit.js';
import { PART, PartPlay, cardAt, cutPart, songStart } from './part.js';
import { write } from './clipper.js';

const CSS = `
#partRoom{position:absolute;left:0;right:0;bottom:0;z-index:4;pointer-events:auto;box-sizing:border-box;padding:10px calc(12px + var(--sar)) calc(10px + var(--sab)) calc(12px + var(--sal));background:rgba(12,14,32,.9);border-top:1px solid rgba(200,255,46,.35);display:grid;gap:8px;user-select:none;-webkit-user-select:none}
#partRoom.hide,body.filming #partRoom{display:none}#partRoom button{min-height:44px;border-radius:11px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.07);color:#fff;font:700 14px Manrope,system-ui,sans-serif;padding:0 10px}
#partRoom .go{background:var(--lime);color:#14160a;border-color:var(--lime);font-weight:800}
#prBar{height:4px;border-radius:2px;background:rgba(255,255,255,.2);overflow:hidden}#prBar i{display:block;height:100%;width:0;background:var(--lime)}
#prLines{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}#partRoom #prLines button{display:grid;align-content:center;gap:1px;padding:5px 6px;line-height:1.2;text-align:center}#prLines b{font-size:13px;overflow-wrap:anywhere}#prLines small{font:600 12px Manrope,system-ui,sans-serif;color:var(--dim)}
#partRoom #prLines button[aria-pressed=true]{border-color:var(--lime);background:rgba(200,255,46,.12)}#partRoom #prLines button[aria-pressed=false]{opacity:.55}
#prRow{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}
#prOver{position:absolute;left:50%;top:50%;pointer-events:none;z-index:2}#prShade{position:absolute;inset:0;pointer-events:none;display:flex;justify-content:center;align-items:center;overflow:hidden}#prShade i{flex:none;box-shadow:0 0 0 2000px rgba(0,0,0,.62)}#prOver.hide,#prShade.hide{display:none}body.filming #prShade{visibility:hidden}
@media (orientation:landscape) and (max-height:500px){#partRoom{gap:6px;padding-top:8px;padding-bottom:calc(6px + var(--sab))}#prLines,#prRow{grid-template-columns:repeat(6,minmax(0,1fr))}#partRoom button{font-size:13px;padding:0 4px}#prLines b{font-size:12px}#prLines small{font-size:11px}}
@media (min-width:900px) and (min-height:501px){#partRoom{left:50%;right:auto;transform:translateX(-50%);width:min(920px,96vw);border:1px solid rgba(200,255,46,.35);border-radius:16px;bottom:14px}#prLines,#prRow{grid-template-columns:repeat(6,minmax(0,1fr))}}
body.parting #rBars,body.parting #rTag,body.parting:not(.filming) #rSave,body.parting #rEdit,body.parting #rPart,body.parting #rCover,body.parting #tools,body.parting #unlock{display:none!important}`;
const el = (tag, o = {}, ...kids) => { const e = Object.assign(document.createElement(tag), o); for (const k of kids) e.append(k); return e; };
const WAIT = 6;      // s a song has to begin; then it goes on without

export class PartRoom {
  /** h: { root, takes(): part.js Takes, who(): { name, place }, sound, radio: () => the radio modules, station: one to start with, film(shape), stop(), view(px), size(), say(), cut(): the sounds of a cut } */
  constructor(h) {
    this.h = h; this.turn = 0; this.shape = 'screen'; this.station = h.station || 'nightbus'; this.without = new Set(); document.head.append(el('style', { textContent: CSS }));
    const b = (id, text, title, fn) => { const q = el('button', { type: 'button', id, textContent: text, title }); q.onclick = (e) => { e.stopPropagation(); fn(); }; return q; };
    this.bar = el('i'); this.lines = el('div', { id: 'prLines' }); this.lines.setAttribute('role', 'group'); this.lines.setAttribute('aria-label', 'The lines in it');
    this.playB = b('prPlay', 'Stop', 'Play it or stop', () => (this.play.held && !this.wait ? this.begin() : this.halt())); this.turnB = b('prTurn', 'Another cut', 'Other cameras, another order, another song', () => { this.turn++; this.make(); }); this.songB = b('prSong', '', 'The music: four stations, or none', () => this.next()); this.shapeB = b('prShape', '', 'The shape of the video', () => { this.shape = SHAPES[(SHAPES.findIndex((s) => s.id === this.shape) + 1) % SHAPES.length].id; this.layout(); });
    this.saveB = b('prSave', 'Save video', 'Play it from the top into a video', () => this.begin(true)); this.saveB.className = 'go'; this.box = el('div', { id: 'partRoom', className: 'hide' }, el('div', { id: 'prBar' }, this.bar), this.lines, el('div', { id: 'prRow' }, this.playB, this.turnB, this.songB, this.shapeB, b('prDone', 'Done', 'Back to skating', () => h.stop()), this.saveB));
    this.box.setAttribute('role', 'region'); this.box.setAttribute('aria-label', 'Your part'); this.over = el('canvas', { id: 'prOver', className: 'hide' }); this.shade = el('div', { id: 'prShade', className: 'hide' }, el('i')); h.root.append(this.shade, this.over, this.box);
    for (const t of ['touchstart', 'touchmove', 'mousedown', 'wheel']) this.box.addEventListener(t, (e) => e.stopPropagation(), { passive: true });
    this.key = (e) => { if (!this.play || document.querySelector('.modal:not(.hide)') || document.body.classList.contains('filming')) return; if (/^(Tab|Enter|F\d+)$/.test(e.code)) return; e.stopPropagation(); if (e.code === 'Space') { e.preventDefault(); this.playB.click(); } else if (e.code === 'Escape') { e.preventDefault(); this.h.stop(); } }; this.fit = () => this.layout();
  }
  get on() { return !!this.play; }
  /** Opens it and begins to play. Returns what plays it (part.js PartPlay) */
  async open() {
    this.without.clear(); this.air = await this.h.radio().catch(() => null); if (!this.air || !this.h.sound.live()) this.station = null; document.body.classList.add('parting'); this.box.classList.remove('hide'); this.over.classList.remove('hide'); window.addEventListener('keydown', this.key, true); window.addEventListener('resize', this.fit); this.make(); this.layout(); return this.play;
  }
  close() {
    if (!this.play) return; this.play = null; this.hush(); document.body.classList.remove('parting'); for (const e of [this.box, this.over, this.shade]) e.classList.add('hide'); window.removeEventListener('keydown', this.key, true); window.removeEventListener('resize', this.fit); this.h.view(0);
  }
  // ---- cutting it
  /** The part as it is to be now, from the top */
  make() {
    const list = this.h.takes().list; this.song = null; if (this.station) { const n = Math.floor(Date.now() / 864e5) % 5000 * 1000 + this.turn % 12; this.song = this.air.song(this.station, n); }
    this.part = cutPart(list, { beat: this.song ? this.song.bar / 4 : PART.free / 2, turn: this.turn, without: [...this.without] }); this.start = this.song ? songStart(this.song, this.part) : 0; this.hush();
    const p = new PartPlay(this.part, () => this.clock()); if (this.play) Object.assign(this.play, p, { clock: p.clock }); else this.play = p; this.cards(); this.begin();
  }
  cards() {
    const list = this.h.takes().list; this.lines.replaceChildren(...list.slice(0, PART.lines + this.without.size).slice(0, PART.lines).map((t) => { const on = !this.without.has(t.id), q = el('button', { type: 'button', title: on ? 'Leave this line out' : 'Put this line back' }, el('b', { textContent: nameOf(t) }), el('small', { textContent: t.value.toLocaleString('en-US') + dayOf(t.when) })); q.setAttribute('aria-pressed', String(on)); q.onclick = (e) => { e.stopPropagation(); if (on && this.part.lines < 2) return this.h.say('One line has to stay'); if (on) this.without.add(t.id); else this.without.delete(t.id); this.make(); }; return q; }));
  }
  next() { if (!this.air || !this.h.sound.live()) return this.h.say('Turn the sound on for music'); const S = [...this.air.STATIONS.map((s) => s.id), null]; this.station = S[(S.indexOf(this.station) + 1) % S.length]; this.make(); }
  // ---- the music: a radio of its own, which plays this song from where the part begins
  clock() { const t = this.radio && this.radio.heard(); return t === null || t === undefined ? null : t - this.start; }
  music() {
    this.hush(); const ctx = this.h.sound.ctx; if (!this.song || !this.h.sound.live()) return; const at = this.air.airAt(this.station, this.song.n, this.start), c0 = ctx.currentTime; this.radio = new this.air.Radio({ now: () => at - 1.199 + ctx.currentTime - c0 }); this.radio.volume(0.6); this.radio.tune(this.station, ctx, this.h.sound.master);
  }
  hush() { if (this.radio) { this.radio.off(); this.radio = null; } }
  /** From the top: the picture waits for the song's first beat. film: into a video */
  begin(film = false) { this.play.seek(0); this.play.held = true; this.music(); this.film = film; this.wait = performance.now(); this.h.cut(); this.draw(); }
  halt() { this.wait = 0; this.film = false; this.play.held = true; this.hush(); this.draw(); }
  ended() { this.halt(); this.play.seek(0); }
  /** Once a picture, after the camera is set */
  draw() {
    const p = this.play; if (!p) return; if (this.radio) { this.radio.volume(0.6 * Math.max(0, Math.min(1, (this.part.long - p.s) / 0.9))); this.radio.tick({ air: p.rate < 0.75 && !p.held ? 0.66 : 0, line: 6 }); }
    if (this.wait) { const c = this.clock(), late = performance.now() - this.wait > WAIT * 1000; if (!this.radio || (c !== null && c >= 0) || late) { if (late && c === null) this.hush(); this.wait = 0; p.held = false; if (this.film) { this.film = false; this.h.film(this.shape); } } }
    this.bar.style.width = `${(p.progress * 100).toFixed(1)}%`; const say = [this.playB, p.held && !this.wait ? 'Play' : 'Stop', this.songB, this.song ? this.air.stationOf(this.station).name : 'No music', this.shapeB, SHAPES.find((s) => s.id === this.shape).name]; for (let i = 0; i < say.length; i += 2) if (say[i].textContent !== say[i + 1]) say[i].textContent = say[i + 1];
    const c = this.over, x = c.getContext('2d'); x.clearRect(0, 0, c.width, c.height); if (!document.body.classList.contains('filming')) write(x, c.width, c.height, this.words());
  }
  /** What is written over the picture now (clipper.js write) */
  words() { const p = this.play, who = this.h.who(), S = p.scene; return { calls: S.again ? null : S.take.sheet.at(p.t, p.end), place: who.place, card: cardAt(this.part, p.s, who) }; }
  layout() {
    if (!this.play) return; const up = innerWidth >= 900 && innerHeight > 500 ? 70 : this.box.offsetHeight / 2, [w, h] = this.h.size(), c = cropOf(w, h, this.shape), k = Math.min(2, devicePixelRatio || 1); this.h.view(up); this.shade.classList.toggle('hide', this.shape === 'screen'); Object.assign(this.shade.firstChild.style, { width: `${c.w}px`, height: `${c.h}px`, transform: `translateY(${-up}px)` });
    this.over.width = Math.round(c.w * k); this.over.height = Math.round(c.h * k); Object.assign(this.over.style, { width: `${c.w}px`, height: `${c.h}px`, marginLeft: `${-c.w / 2}px`, marginTop: `${-c.h / 2 - up}px` }); this.draw();
  }
}
/** The day a line of another visit was landed, or nothing */
export const dayOf = (when, now = Date.now()) => (!when || new Date(when).toDateString() === new Date(now).toDateString() ? '' : ` · ${new Date(when).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`);
/** What to call a line: by the trick in it that was worth the most, and how many more there are */
export const nameOf = (t) => `${t.sheet.c.reduce((a, e) => (e.name && (!a || e.points > a.points) ? e : a), null)?.name || t.names[0]}${t.names.length > 1 ? ` +${t.names.length - 1}` : ''}`;
