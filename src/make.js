// Building your own spot: the screen for it. You stand still, the stick moves the piece in your hand over the ground
// (or tap where you want it), a drag looks round, and one button puts it down. What there is and where it may go is
// pieces.js; pieceview.js draws it. Every place keeps what you built there on this phone; friends in a party see it.
import { KIT, MAX, TURNS, SNAP, kitById, snap, offPiece, footing, whyNot, Yard, write, read, together, writeOne, atPiece } from './pieces.js';
import { pieceIcon } from './pieceview.js';
import { SpotLine, onPieces, standing, toBeat, scoreOf } from './spotbest.js';

export const KEEP_PLACES = 60;            // places with something of yours on them that are remembered
const UNDO = 60;                         // steps back there are
const SPEED = 6.5, SOON = 700;            // m/s the piece moves at a full stick; ms before a friend's piece that would be under you is tried again

export class Maker {
  // o: { $, fmt, store, scene, toast, say, level(), s(), session(), me(), hidden(), tale(), road(), made(k), changed(), beat(v, to) }: tale() is what the story has standing here, as text; beat() when your best here goes up
  constructor(o) {
    Object.assign(this, o); this.on = false; this.mine = []; this.at = null; this.k = KIT[0].id; this.yard = null; this.sig = ''; this.v = 0; this.view = { yaw: 0, tilt: 0.5 }; this.gift = null; this.retry = 0; this.why = ''; this.past = []; this.line = new SpotLine(); this.go = '';
    this.wire();
  }
  get count() { return this.yard ? this.yard.up.length : 0; }
  key() { const L = this.level(); return !L ? '' : L.key === 'city' ? 'city' : L.key; }
  all() { return this.store.get('built', {}) || {}; }
  save() { const a = this.all(), k = this.key(), t = write(this.mine); delete a[k]; if (t) a[k] = t; const ks = Object.keys(a); while (ks.length > KEEP_PLACES) delete a[ks.shift()]; this.store.set('built', a); this.note(t ? this.where() : {}); this.v++; }
  // what else is known of a place: { n: its name, la, lo, s: where in the city, best: { v, p }, dare: { v, p } }
  notes() { return this.store.get('builtAt', {}) || {}; }
  note(o) { const a = this.notes(), k = this.key(); a[k] = { ...a[k], ...o }; const has = this.all(); for (const q of Object.keys(a)) if (q !== k && !has[q]) delete a[q]; this.store.set('builtAt', a); }
  where() { const L = this.level(); return { n: (L.key === 'city' ? 'Kickline City' : L.spot.name || L.name || '').slice(0, 60), ...(L.key === 'city' ? { s: L.spot.id } : { la: L.lat, lo: L.lon }) }; }
  /** The places with something of yours on them, the latest first: { key, name, n, best, lat, lon, spot }. */
  places() { const a = this.all(), m = this.notes(); return Object.keys(a).reverse().map((key) => ({ key, n: read(a[key]).length, name: '', ...(m[key] ? { name: m[key].n, lat: m[key].la, lon: m[key].lo, spot: m[key].s, best: (m[key].best || {}).v || 0, to: (m[key].dare || {}).v || 0 } : {}) })).filter((p) => p.n); }

  // ---- the best line here ----
  get best() { const b = (this.notes()[this.key()] || {}).best; return b && this.yard && standing(b.p, this.yard.up) ? b.v : 0; }
  target() { const ses = this.session(), mine = this.bestV || 0; return { mine, ...toBeat({ mine, dare: this.dare, friends: ses && ses.bests ? [...ses.bests].map(([id, v]) => [(ses.peers.get(id) || {}).name || 'A friend', v]) : [], up: this.yard ? this.yard.up : [] }) }; }
  // every frame you ride, before the line can be banked
  ride(t, s, going) { this.line.tick(t, this.count && !this.hidden() ? onPieces(this.yard.up, s.pos) : [], going); }
  // a line was banked
  landed(value) {
    const r = this.line.bank(value); if (!r || this.hidden() || !this.count) return; const was = this.target(); if (r.v <= was.mine) return;
    this.note({ ...(this.mine.length ? {} : this.where()), best: r }); this.bestV = r.v; this.v++; this.beat(r.v, was);
  }
  text() { return write(this.mine); }

  // every frame: what stands here is what you and your friends have built, and nothing of it during a story mission or the daily
  tick(now) {
    const L = this.level(); if (!L) return;
    if (this.lev !== L) { this.lev = L; this.yard = new Yard(L.world); this.sig = ''; this.mine = read(this.all()[this.key()]); this.past = []; this.dare = (this.notes()[this.key()] || {}).dare || null; if (this.mine.length) this.note(this.where()); this.drawn = 0; this.v++; if (this.on) this.close(); this.scene().setPieces([]); }
    if (this.gift && this.gift.key === this.key()) { const more = read(this.gift.text), n = this.mine.length, to = scoreOf(this.gift.to); this.step1(); this.mine = together([['a', this.mine], ['b', more]]).slice(0, MAX); if (this.mine.length === n) this.past.pop(); this.gift = null; this.v++; if (to && more.length) { this.dare = { v: to, p: write(more) }; this.note({ ...this.where(), dare: this.dare }); } if (more.length) { this.go = this.key(); this.save(); }
      if (this.mine.length > n || to) this.toast(`${more.length} ${more.length === 1 ? 'piece' : 'pieces'} built here. ${to ? `${this.fmt(to)} in one line to beat` : 'Have a go'}`, 'good', 3200); }
    const ses = this.session(), hide = this.hidden(); if (ses && ses.shareBuild) ses.shareBuild(hide ? ses.buildText : this.text(), hide ? ses.buildBest : this.bestV || 0);
    const tale = (hide && this.tale && this.tale()) || '', sig = `${hide}|${this.v}|${ses ? ses.buildV : ''}|${!!(L.geo && L.geo.settled)}|${tale}`;
    if (sig === this.sig && !(this.retry && now > this.retry)) return;
    // (the sidewalks came in after the pieces: stand them on those)
    const again = this.sig && this.sig.split('|')[3] !== sig.split('|')[3]; this.sig = sig; this.retry = 0;
    let list = hide ? read(tale) : together([[this.me(), this.mine], ...(ses ? [...ses.builds].map(([id, t]) => [id, read(t)]) : [])]);
    const s = this.s(), up = new Set(this.yard.up.map((u) => u.key)), own = new Set(this.mine.map(writeOne));
    if (s) list = list.filter((p) => { const k = writeOne(p); if (own.has(k) || up.has(k) || offPiece(p, s.pos.x, s.pos.z) > 0.7) return true; this.retry = now + SOON; return false; });
    if (this.yard.set(list, again)) this.scene().setPieces(this.yard.up);
    this.bestV = hide ? 0 : this.best; this.changed(this.yard);
  }

  // job: one piece to put down for somebody else, { k, title, tip, ok(p): '' or why not, done(p) }. It isn't yours, and there is nothing to choose
  open(heading, job = null) {
    const s = this.s(), L = this.level(); if (this.on || !L) return; this.on = true; this.job = job; if (job) this.k = job.k; document.body.classList.add('making'); this.$('make').classList.toggle('job', !!job); this.$('make').querySelector('b').textContent = job ? job.title : 'Build'; this.$('mkDone').textContent = job ? 'Not now' : 'Skate it'; this.$('make').classList.remove('hide');
    this.view.yaw = heading; this.at = { x: s.pos.x + Math.sin(heading) * 6, z: s.pos.z + Math.cos(heading) * 6, yaw: s.yaw }; this.cam = null; this.roads = this.road(); this.kit();
    // it starts where there is room for it: ahead of you, or as near that as can be
    search: for (const far of [6, 4.5, 8, 11]) for (const a of [0, 0.4, -0.4, 0.8, -0.8, 1.3, -1.3, 2, -2, 3.1]) { const x = s.pos.x + Math.sin(heading + a) * far, z = s.pos.z + Math.cos(heading + a) * far; if (!whyNot(L.world, snap({ k: this.k, x, z, yaw: s.yaw }), { rider: s.pos, road: this.roads }) && !(job && job.ok({ x, z }))) { this.at.x = x; this.at.z = z; break search; } }
    this.look(true);
  }
  close() { if (!this.on) return; this.on = false; this.scene().ghostPiece(null); document.body.classList.remove('making'); this.$('make').classList.add('hide'); this.lastLook = ''; this.job = null; }
  piece() { return snap({ k: this.k, x: this.at.x, z: this.at.z, yaw: this.at.yaw }); }
  // one of mine that the piece in your hand is on top of: the last put down first
  under() { const p = this.piece(); for (let i = this.mine.length - 1; i >= 0; i--) if (offPiece(this.mine[i], p.x, p.z) < 0.3) return i; return -1; }
  look(force = false) {
    const p = this.piece(), k = writeOne(p) + this.v; if (!force && k === this.lastLook) return; this.lastLook = k;
    const W = this.level().world, s = this.s(); this.why = whyNot(W, p, { rider: { x: s.pos.x, z: s.pos.z }, road: this.roads, mine: this.job ? 0 : this.mine.length, all: this.yard.up.length }) || (this.job ? this.job.ok(p) : ''); const i = this.job ? -1 : this.under();
    this.scene().ghostPiece(p, footing(W, p).lift, !this.why);
    const b = this.$('mkPut'); b.disabled = !!this.why; b.textContent = this.why || 'Put it here'; this.$('mkOver').classList.toggle('hide', i < 0); this.$('mkUndo').classList.toggle('hide', !!this.job || !this.past.length); this.$('mkN').textContent = this.job ? '' : `${this.mine.length} of ${MAX}`; this.$('mkClear').classList.toggle('hide', !!this.job || !this.mine.length); this.$('mkShare').classList.toggle('none', !!this.job || !this.mine.length);
  }
  put() {
    this.look(true); if (this.why) return; const p = this.piece(); if (this.job) { const { done } = this.job; this.close(); done(p); return; } this.step1(); this.mine.push(p); this.save(); this.made(p.k); this.tick(performance.now());
    this.on1(p); this.look(true);
  }
  // the next one a step on: a row of ledges is a row of taps, and quarter pipes stand side by side. any: or on any side of it, a little way off if it must be
  on1(p, any = false) {
    const [a, b, c, d] = kitById(p.k).size, W = this.level().world, len = Math.ceil((b - a) / SNAP) * SNAP, wid = Math.ceil((d - c) / SNAP) * SNAP, side = p.k === 'quarter', to = side ? [[0, wid]] : [[len, 0]];
    if (any) for (const g of [0, 0.25, 0.5, 1, 2]) to.push([len + g, 0], [0, wid + g], [0, -wid - g], [-len - g, 0]);
    for (const [u, v] of to) { const [x, z] = atPiece(p, u, v), q = snap({ ...p, x, z }); if (whyNot(W, q, { road: this.roads })) continue; this.at.x = q.x; this.at.z = q.z; return; }
  }
  take() { if (this.job) return; const i = this.under(); if (i < 0) return; this.step1(); const [p] = this.mine.splice(i, 1); this.k = p.k; this.at = { x: p.x, z: p.z, yaw: p.yaw }; this.save(); this.tick(performance.now()); this.kit(); this.look(true); }
  // another one like the one you're over, a step on from it and the same way round
  copy() { if (this.job) return; const i = this.under(); if (i < 0) return; const p = this.mine[i]; this.k = p.k; this.at = { x: p.x, z: p.z, yaw: p.yaw }; this.on1(p, true); this.kit(); this.look(true); }
  // one step back: what was here before the last thing you did
  step1() { this.past.push(this.text()); if (this.past.length > UNDO) this.past.shift(); }
  undo() { if (this.job || !this.past.length) return; this.mine = read(this.past.pop()); this.save(); this.tick(performance.now()); this.look(true); }
  clear() { const b = this.$('mkClear'); if (!this.sure) { this.sure = setTimeout(() => { this.sure = 0; b.textContent = 'Clear'; }, 2500); b.textContent = 'Sure?'; return; } clearTimeout(this.sure); this.sure = 0; b.textContent = 'Clear'; this.step1(); this.mine = []; this.save(); this.tick(performance.now()); this.look(true); }
  turn(d) { const T = (Math.PI * 2) / TURNS; this.at.yaw = (Math.round(this.at.yaw / T) + d) * T; this.look(); }
  pick(k) { if (!kitById(k) || (this.job && k !== this.job.k)) return; this.k = k; this.kit(); this.look(true); }
  step(d) { const i = KIT.findIndex((q) => q.id === this.k); this.pick(KIT[(i + d + KIT.length) % KIT.length].id); }

  // the camera: behind and above the piece; mv: { x, y } the stick, -1 to 1, y away from you
  frame(dt, mv, cam) {
    const W = this.level().world, c = Math.cos(this.view.yaw), n = Math.sin(this.view.yaw), l = Math.hypot(mv.x, mv.y);
    if (l > 0.12) { const v = SPEED * dt * Math.min(1, l) * Math.min(1, l); this.at.x += ((n * mv.y - c * mv.x) / l) * v; this.at.z += ((c * mv.y + n * mv.x) / l) * v; const lim = W.size - 3, r = W.round ? Math.hypot(this.at.x, this.at.z) : Math.max(Math.abs(this.at.x), Math.abs(this.at.z)); if (r > lim) { this.at.x *= lim / r; this.at.z *= lim / r; } }
    const K = kitById(this.k).size, far = 6.2 + (K[1] - K[0]) * 0.55, y = W.height(this.at.x, this.at.z), g = this.cam || (this.cam = { x: this.at.x, y, z: this.at.z }), e = 1 - Math.exp(-dt * 9); g.x += (this.at.x - g.x) * e; g.z += (this.at.z - g.z) * e; g.y += (Math.min(y, g.y + 3) - g.y) * e;
    let px = g.x - n * far * Math.cos(this.view.tilt), pz = g.z - c * far * Math.cos(this.view.tilt), py = g.y + far * Math.sin(this.view.tilt) + 0.6;
    // (never inside a house or under the ground)
    for (let i = 0; i < 12 && W.height(px, pz) + 0.7 > py; i++) { px += (g.x - px) * 0.12; pz += (g.z - pz) * 0.12; py += 0.25; }
    cam.position.set(px, py, pz); cam.lookAt(g.x, g.y + 0.4, g.z); this.look();
  }
  orbit(dx, dy) { this.view.yaw -= dx * 0.006; this.view.tilt = Math.max(0.22, Math.min(1.25, this.view.tilt + dy * 0.004)); }
  // tapped the ground: the piece goes there. ray: { x, y, z, dx, dy, dz }
  aim(ray) {
    const W = this.level().world; for (let t = 1; t < 90; t += 0.15) { const x = ray.x + ray.dx * t, z = ray.z + ray.dz * t, y = ray.y + ray.dy * t; if (W.height(x, z) >= y) { const lim = W.size - 3; if (Math.max(Math.abs(x), Math.abs(z)) < lim) { this.at.x = x; this.at.z = z; this.look(); } return true; } }
    return false;
  }
  hit(code) {
    const f = { KeyJ: () => this.turn(-1), KeyL: () => this.turn(1), Space: () => this.put(), KeyK: () => this.take(), KeyO: () => this.copy(), KeyZ: () => this.undo(), KeyI: () => this.step(1), KeyU: () => this.step(-1), Escape: () => this.close(), Enter: () => this.close() }[code]; if (f) f(); return !!f;
  }

  kit() { const box = this.$('mkKit'); if (!box.children.length) box.innerHTML = KIT.map((k) => `<button type="button" data-p="${k.id}">${pieceIcon(k.id)}<span>${k.name}</span></button>`).join(''); for (const b of box.children) { const on = b.dataset.p === this.k; if (on && !b.classList.contains('on') && b.scrollIntoView) b.scrollIntoView({ block: 'nearest', inline: 'center' }); b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); } }
  wire() {
    const $ = this.$; $('mkKit').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) this.pick(b.dataset.p); }); $('mkPut').onclick = () => this.put(); $('mkTake').onclick = () => this.take(); $('mkCopy').onclick = () => this.copy(); $('mkUndo').onclick = () => this.undo(); $('mkDone').onclick = () => this.close(); $('mkClear').onclick = () => this.clear(); $('mkShare').onclick = (e) => this.share(e.currentTarget);
    // held down, it goes on turning
    for (const [id, d] of [['mkLeft', -1], ['mkRight', 1]]) { const b = $(id); let t = 0; const stop = () => { clearInterval(t); t = 0; }; b.addEventListener('pointerdown', (e) => { e.preventDefault(); this.turn(d); stop(); t = setInterval(() => (this.on ? this.turn(d) : stop()), 170); }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(n, stop); }
  }
}
