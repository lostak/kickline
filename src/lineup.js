// Skating behind a line: the part of it you see. It keeps the tape while you ride, your best line at every park, the
// ones people sent you and the ones friends in your party land; puts them on the Top sheet; and runs one: you at its
// start, its skater just ahead, a card that says what there is to beat and, once you're home, how it went.
import { GL, LineTape, Behind, writeLine, readLine, keepBest, verdict } from './ghostline.js';

const GHOST = '~line', SHOW = 3.2;                       // s the card says what there is to beat before it is only its top row
export class Lineup {
  // o: { $, fmt, esc, store, toast, park(), world(), s(), me(): { name, color, look }, can(): why not or '', pieces(): text of what you built here, up(text): do those pieces stand, session(), place(start), card(), won(line), link(line), copy(url, b, data), grav() }
  constructor(o) { Object.assign(this, o); this.tape = new LineTape(); this.run = null; this.hold = false; this.due = null; this.v = 0; this.memo = ['']; this.msg = ''; this.free = false; }
  all(k) { return this.store.get(k, {}) || {}; }
  read([v, text, pieces] = []) { const l = readLine(text); return l && l.value === v ? { ...l, text, pieces: pieces || '' } : null; }
  /** What can be skated behind here: [{ kind: 'mine' | 'sent' | 'party', id, line }]. */
  list() {
    const k = this.park(), ses = this.session(); if (!k) return []; const at = `${k}|${this.v}|${ses ? ses.lineV : ''}`; if (this.memo[0] === at) return this.memo[1]; const out = [];
    const add = (kind, id, e, more) => { const line = e && this.read(e); if (line) out.push({ kind, id, line: { ...line, ...more } }); };
    add('mine', 'mine', this.all('lines')[k], { mine: true }); add('sent', 'sent', this.all('linesSent')[k], {});
    if (ses) for (const [id, e] of ses.lines) if (e[3] === k) add('party', id, e, { name: (ses.peers.get(id) || {}).name || 'A friend' }); this.memo = [at, out]; return out;
  }
  /** Your best one here, for friends in your party: [value, text, pieces, park] or null. */
  mine() { const q = this.list()[0]; return q && q.kind === 'mine' ? (q.say = q.say || [q.line.value, q.line.text, q.line.pieces, this.park()]) : null; }
  // every frame you ride
  ride(f, n) { if (!this.can()) this.tape.push(f, n); else if (this.tape.f.length) this.tape.clear(); if (this.run && !this.hold) this.settle(false, n > 0); }
  // a line was banked
  bank(res) {
    if (this.run && !this.hold) { const r = this.run.banked(res.value); if (r) this.told(r); } const k = this.park(); if (this.can() || !k || res.value < GL.least || res.value > GL.most || this.grav() !== 1) return; const had = this.all('lines')[k]; if (had && had[0] >= res.value && this.read(had)) return;
    const c = this.tape.cut(); if (!c) return; const me = this.me(), text = writeLine(c, { ...me, value: res.value, count: res.count, ground: this.world().height(c[0].pos.x, c[0].pos.z) }), all = keepBest(had && had[0] >= res.value ? { ...this.all('lines'), [k]: undefined } : this.all('lines'), k, res.value, text, this.pieces()); if (!all) return;
    this.store.set('lines', all); this.v++; if (!this.run && !this.all('lineTip').v) { this.store.set('lineTip', { v: true }); this.toast(`Best line here: ${this.fmt(res.value)}. Skate behind it from Top`, 'good', 3600); }
  }
  // somebody sent one: e = [value, text, pieces]
  sent(k, text, pieces = '') { const l = readLine(text); if (!l) return false; const a = this.all('linesSent'); delete a[k]; a[k] = [l.value, text, pieces]; const ks = Object.keys(a); while (ks.length > GL.places) delete a[ks.shift()]; this.store.set('linesSent', a); this.v++; this.due = { k, t: 0 }; return true; }

  // ---- skating one ----
  start(line) {
    const no = this.can(); if (no) { this.toast(no); return false; } if (line.pieces && !this.up(line.pieces)) { this.toast('That line used pieces that are not here any more'); return false; }
    this.run = new Behind(line, this.world()); this.again(); return true;
  }
  again() { const b = this.run; if (!b) return; this.run = new Behind(b.line, this.world()); this.hold = true; this.free = false; this.msg = ''; this.shut = false; this.tape.clear(); this.place(this.run.start); this.card(); }
  // off you go: as fast as they were
  go() { if (!this.hold) return; this.hold = false; const s = this.s(), a = this.run.start; s.vel.x = Math.sin(a.yaw) * a.speed; s.vel.z = Math.cos(a.yaw) * a.speed; s.switchStance = a.fakie; this.card(); }
  stop() { if (!this.run) return; this.run = null; this.hold = false; this.msg = ''; this.card(); }
  settle(done, going) { const r = this.run.settle(done, going); if (r) this.told(r); }
  told(r) { const L = this.run.line, v = verdict(L, r.mine, this.fmt); this.msg = v.text; this.shut = false; this.card(v.won); if (v.won) this.won(L, r.mine); else this.toast(v.text, '', 2600); }
  // pushing: is the rider asking to roll (stick, a key)? Let go of it once first, so a held stick doesn't start you
  tick(dt, pushing) {
    if (this.due && this.due.k === this.park()) { const e = this.all('linesSent')[this.due.k]; this.due.t += dt; if (!e || this.due.t > 6) this.due = null; else if (!this.can() && this.due.t > 0.2 && (!e[2] || this.up(e[2]))) { this.due = null; const l = this.read(e); if (l) this.start(l); } }
    const b = this.run; if (!b) return null; if (this.hold) { if (!pushing) this.free = true; else if (this.free) this.go(); }
    const t = b.tick(dt, !this.hold); if (!this.hold && !this.msg && !this.shut && b.t > SHOW) { this.shut = true; this.card(); } if (b.gone && !this.hold) return null;
    const L = b.line; return { id: GHOST, name: L.mine ? 'Your best' : L.name || 'Skater', air: true, color: L.color, look: L.look, s: b.at(t) };
  }
  /** What the card says: { head, text, go } (text '' = only its top row). */
  says() {
    const L = this.run.line, who = L.mine ? 'your best line' : L.name ? `${L.name}'s line` : 'their line';
    if (this.msg) return { head: this.msg, text: '', go: 'Again' };
    return { head: this.shut ? `Beat ${this.fmt(L.value)}` : `Behind ${who}`, text: this.shut ? '' : this.hold ? `${this.fmt(L.value)} to beat, in one line. Follow them, or do it your way.` : `${this.fmt(L.value)} to beat`, go: this.hold ? 'Go' : 'Again' };
  }
  press() { if (this.hold) this.go(); else this.again(); }
  // the top of the Top sheet
  html() {
    const L = this.list(); return L.length ? `<div class="crew-list" id="lineRows">${L.map(({ kind, line }, i) => `<div><i style="background:${this.esc(line.color)}"></i><span class="ln">${kind === 'mine' ? 'Your best line' : `${this.esc(line.name || 'Somebody')}'s line`}</span><b>${this.fmt(line.value)}</b><button class="btn go" data-behind="${i}">Skate it</button>${kind === 'mine' && this.link ? `<button class="btn" data-send="${i}" data-label="Send">Send</button>` : ''}</div>`).join('')}</div>` : `<p class="ln0">Bank a line of ${this.fmt(GL.least)} or more here and you can skate behind it${this.link ? ', or send it to a friend to beat' : ''}.</p>`;
  }
  wire(box, close) {
    const L = this.list(); box.querySelectorAll('[data-behind]').forEach((b) => { b.onclick = () => { close(); this.start(L[+b.dataset.behind].line); }; });
    box.querySelectorAll('[data-send]').forEach((b) => { b.onclick = () => { const l = L[+b.dataset.send].line, url = this.link(l); this.copy(url, b, { title: 'Kickline', text: `Beat my line on Kickline: ${this.fmt(l.value)}`, url }); }; });
  }
}
