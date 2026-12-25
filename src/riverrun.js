// Outrunning the river in Dry Fork (outrun.js has the numbers): the ring at the top of it that starts a go, the water behind you,
// what the screen says, and the same water behind a race. `d` is what it needs of the game (main.js).
import { OUTRUN, Outrun, keepRun, soaked } from './outrun.js';
import { River } from './river.js';
import { RaceView } from './raceview.js';
import { roarAt } from './flood.js';

export class RiverRun {
  constructor(d) { this.d = d; this.run = null; this.course = null; this.water = null; this.view = null; this.raced = null; this.ebb = null; this.txt = ''; this.was = null; this.flash = null; this.seen = 0; this.over = 0; }
  get on() { return !!this.run && (this.run.live || this.run.phase === 'wait'); }
  get rec() { return { stage: 1, best: 0, far: 0, ...this.d.store.get('river', null) }; }
  stageText(n = this.rec.stage) { return n > 1 ? `Stage ${n}: quicker water` : 'Outrun the river'; }

  // a place opened, or the same one again
  open(level) {
    const c = (level && level.geo && level.geo.course && level.geo.course.wet) || null; this.cancel(); this.over = 0;
    if (c === this.course) { this.seen = 0; return; } this.close(); this.course = c; this.seen = 0; this.d.$('tRiver').classList.toggle('hide', !c);
  }
  close() { if (this.water) this.water.dispose(); if (this.view) this.view.set(null); this.water = this.ebb = this.was = this.raced = null; this.d.sound.water(0); this.chip(null); this.course = null; }
  // whatever you were at is off, and what water there is runs off
  cancel() { if (this.on) this.run.end('off'); this.run = null; this.say(''); this.chip(null); }

  // onto the line, and three seconds later here it comes
  start(stage = this.rec.stage) {
    const { d, course: c } = this; if (!c) return false; const why = d.can(); if (why) { d.toast(why); return false; }
    const at = { x: c.x(OUTRUN.from), z: OUTRUN.from, yaw: Math.atan2(c.x(OUTRUN.from + 8) - c.x(OUTRUN.from), 8) }; d.put(at); this.run = new Outrun(stage); this.line = at; this.said = 0; this.flash = this.was = null; this.over = 0; this.chip(null); return true;
  }
  again() { return this.on || (this.run && this.over > 0) ? this.start(this.rec.stage) : false; }
  // a line of tricks landed: the river waits a little
  bank(points) { const m = this.run ? this.run.trick(points) : 0; if (m) this.flash = { t: 1.4, m }; }

  up(p) { return p.y + this.course.deep(p.z); }
  inside(p) { return this.course.bank(p.x, p.z) < 0; }
  // you are in it: down you go, and a moment later up on the bank with the water going by
  soak(p) { const c = this.course; this.d.soak(); this.climb = { t: 1.5, x: c.x(p.z) + (p.x < c.x(p.z) ? -1 : 1) * (c.wide(p.z) + 3), z: p.z, yaw: p.x < c.x(p.z) ? Math.PI / 2 : -Math.PI / 2 }; }

  // race: { front, racing } while a race with water in it is on (main.js raceTick), else null. -> true the moment it gets you there
  tick(dt, race) {
    const { d, course: c } = this; if (!c) return false; const p = d.s().pos, r = this.run; let got = false, front = null;
    if (this.climb && (this.climb.t -= dt) <= 0) { const at = this.climb; this.climb = null; d.dry(at); }
    if (race) { if (this.run) this.cancel(); front = race.front; if (race.racing && !this.climb && soaked(this.up(p), front - p.z)) { got = true; this.soak(p); } }
    else if (r && r.phase === 'wait') { d.hold(this.line); const n = Math.ceil(-r.t); if (n !== this.said && n > 0) { d.sound.gate(); this.said = n; } }
    // (stood somewhere else, by the map or a friend: that go is off)
    if (r && r.live && this.was && Math.hypot(p.x - this.was.x, p.z - this.was.z) > 12) { this.cancel(); }
    if (this.run && this.on) {
      const e = r.step(dt, { z: p.z, up: this.up(p), inside: this.inside(p) }); front = r.front;
      if (e === 'go') d.sound.gate(); else if (e) this.done(e, p);
    }
    this.was = { x: p.x, z: p.z };
    const free = !race && !this.on && !d.can(), near = Math.hypot(p.x - c.x(OUTRUN.from), p.z - OUTRUN.from);
    // the ring: at the top while you are free, at the finish on the way
    if (free || this.on) { if (!this.view) this.view = new RaceView(d.root()); const z = this.on ? OUTRUN.to : OUTRUN.from; this.view.set([[c.x(z - 10), z - 10], [c.x(z), z]], 0, () => -c.deep(z)); } else if (this.view) this.view.set(null);
    // (through it from outside, not by standing in it)
    if (free && !this.climb && near < 2.6 && this.armed && this.up(p) < 4) { this.armed = false; this.start(); } else if (near > 6) this.armed = free;
    this.flow(dt, front, p); this.words(dt, free, near); return got;
  }
  done(how, p) {
    const { d, run } = this, was = this.rec, now = keepRun(was, run), spare = Math.round(run.gap); d.store.set('river', now); this.over = 14;
    if (how === 'home') { d.sound.goal(); d.beat(run.stage); d.toast(`Stage ${run.stage} beaten by ${spare} m${now.best > was.best && was.best ? '. Your best yet' : ''}`, 'good', 3600); }
    else if (how === 'caught') { this.soak(p); d.toast(`The river got you after ${Math.round(run.far)} m`, 'bad', 3200); }
    else d.toast('You left the river. That one doesn\'t count.', 'bad', 2600);
  }
  // the water itself: behind you, and running off once nobody is running from it
  flow(dt, front, p) {
    const { d } = this; let deep = 0; if (front !== null) this.ebb = { front, deep: deep = OUTRUN.deep }; else if (this.ebb && (this.ebb.front += OUTRUN.race * dt, this.ebb.deep -= dt * 0.45) > 0) ({ front, deep } = this.ebb); else this.ebb = null;
    if (!deep && !this.water) return; if (!this.water) this.water = new River(d.root(), this.course.river()); const a = d.air(); this.water.set(dt, front ?? 0, deep, a.haze, a.clear);
    d.sound.water(deep ? roarAt(Math.abs(p.z - front) * (front > p.z ? 0.4 : 1)) * (deep / OUTRUN.deep) : 0);
  }
  words(dt, free, near) {
    const r = this.run; if (this.flash && (this.flash.t -= dt) <= 0) this.flash = null; let t = '';
    if (r && r.phase === 'wait') t = `<b>${Math.max(1, Math.ceil(-r.t))}</b><span>Stage ${r.stage}. Stay ahead of the river</span>`;
    else if (r && r.live) { const g = Math.round(r.gap); t = `<span${g < 14 ? ' class="bad"' : ''}>${g < 14 ? `It's right behind you! ${g} m` : `The river is ${g} m behind you`}</span><span>${this.flash ? `Held it back ${this.flash.m} m` : `${Math.ceil(r.left / 5) * 5} m to go`}</span>`; }
    this.say(t);
    // how to get at it: for a while after you come here, near the ring, and after each go
    this.over = Math.max(0, this.over - dt); this.seen += free ? dt : 0; this.chip(free && !this.climb && (this.over > 0 || this.seen < 14 || near < 30) ? (this.over > 0 && r && r.phase !== 'home' ? `Stage ${r.stage} again` : this.stageText()) : null);
  }
  say(t) { if (t === this.txt) return; const h = this.d.$('raceHud'); if (t || this.txt) { h.classList.toggle('hide', !t); h.innerHTML = t; } this.txt = t; }
  chip(t) { if (t === this.chipT) return; this.chipT = t; const b = this.d.$('riverChip'); b.classList.toggle('hide', !t); if (t) b.textContent = t; }
}
