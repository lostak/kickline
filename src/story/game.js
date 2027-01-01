// Story mode, tied to the game: main.js feeds it what happens on the board (tricks, banks, slams) and one
// tick a frame; it runs the missions (engine.js), the people and lights in the city (view.js) and the cards
// (ui.js). App only: main.js loads this file when it runs inside Kickline Offline.
import { GEAR, ACHIEVEMENTS } from '../progress.js';
import { placeSkater, wrapAngle } from '../physics.js';
import { startWalk } from '../walk.js';
import { polyFeature } from '../world.js';
import { msg, said } from '../controls.js';
import { edgeSpot } from '../spectate.js';
import { BOOK, CAST, CHAPTERS, JOB_GEAR, STORY_GEAR, chapterOf } from './book.js';
import { OVER, TOWNS, stopsFrom, townOf } from './towns.js';
import { StoryLog, Run, Trail, GROUP_LABEL, MEDALS, inZone, offLot } from './engine.js';
import { kitById, read, write } from '../pieces.js';
import { EASIER, easeOf, tuned } from './tune.js';
import { StoryView } from './view.js';
import { River } from '../river.js';
import { roarAt } from '../flood.js';
import { rivers } from '../drytown.js';
import { linesNow } from './chalk.js';
import { storySky } from './sky.js';
import { Been, beenFrom, canJump } from './been.js';
import { Grid } from '../dynamo.js';
import { ROUND } from './chapter12.js';
import { landing } from '../teleport.js';
import { pocketAt } from '../pocketspots.js';
import { Reel, framed } from './reel.js';
import { snap } from './screen.js';
import { StoryBus, atBay } from './storybus.js';
import { addStyles, buildUI, drawMap, el } from './ui.js';

// The story's own gear joins the Locker (before the saved progress is read, so a worn piece stays worn).
export function registerGear() {
  for (const { how, ...g } of STORY_GEAR) {
    if (GEAR.some((x) => x.id === g.id)) continue;
    GEAR.push({ ...g, unlock: { ach: 'story-' + g.id } });
    ACHIEVEMENTS.push({ id: 'story-' + g.id, name: g.name, desc: how + '.', stat: 'story-' + g.id, goal: 1, xp: 50, gear: g.id });
  }
}
const TUNE_UP = [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3, 2, 9 / 4, 5 / 2];      // the notes of waking lamps
const BUILD = ' build';                 // (who is near: nobody, the lot)
const FADE = 0.17, TALK_R = 9, NEAR_R = 4.4, CPS = 48, SEE_STICKER = 1.7;
const ease = (k) => k * k * (3 - 2 * k), mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);

export { atBay };
// a name in the middle of a sentence
const named = (id) => CAST[id].the || CAST[id].name;

export class StoryGame {
  constructor(d) { this.d = d; this.coach = new StoryBus(); this.reel = new Reel(); this.filmT = 0; this.log = new StoryLog(BOOK, d.store.get('story', null)); this.on = false; this.gifts(); addStyles(); }
  // gear already earned is unlocked again if the Locker's save was lost
  gifts() {
    const { log, d } = this, give = (id) => d.prog.best('story-' + id, 1);
    for (const m of BOOK.missions) if (m.gear && log.has(m.id)) give(m.gear);
    for (const [n, id] of Object.entries(BOOK.stickerGear)) if (log.d.stickers.length >= +n) give(id);
    for (const c of CHAPTERS) if (c.jobs.every((j) => log.has(j.id))) give(JOB_GEAR[c.id]);
  }
  // the chapter you're in: the next mission's, or the last one when they're all done
  get ch() { const m = this.log.next(); return m ? chapterOf(m.id) : CHAPTERS[CHAPTERS.length - 1]; }
  get jobsLeft() { return BOOK.jobs.filter((j) => !this.log.has(j.id)).length; }
  get stickersLeft() { return BOOK.stickers.length - this.log.d.stickers.length; }
  homes() { const o = {}; for (const id of Object.keys(CAST)) o[id] = this.log.home(CAST[id], this.here); return o; }
  // ---------- the towns (towns.js) ----------
  get here() { return this.log.d.town || 'city'; }
  get T() { return TOWNS[this.here]; }
  // where the 24 goes from here, by now
  get stops() { return stopsFrom(this.here, (id) => this.log.has(id)); }
  // the next mission is in another town
  get away() { const m = this.log.next(); return !!m && townOf(m) !== this.here; }
  get bus24() { return this.stops.length > 0; }
  // whoever has something for you here; Bev, when it is over there
  markOf(id) { return this.log.mark(id, this.here) || (id === 'bev' && this.away && this.bus24 ? 'main' : null); }
  // what is kept of each town: where you stood, and what you have seen of it
  get mine() { const { d } = this.log; return this.here === 'city' ? d : ((d.away ||= {})[this.here] ||= {}); }
  // on the 24, to that town
  ride(to) { if (!TOWNS[to] || to === this.here) return; this.fade(() => { this.leave(); this.log.d.town = to === 'city' ? undefined : to; this.been = null; delete this.mine.pos; this.save(); this.d.travel(); }); }
  save() { if (this.been) this.mine.been = this.been.toString(); this.d.store.set('story', this.log.d); }

  // ---------- the menu's card ----------
  menuHTML() {
    const { log, ch } = this, pc = log.percent(ch), m = log.next(), fresh = !log.d.intro;
    const line = fresh ? 'Five friends drew one line across the whole city and never finished it. Skate anywhere, meet the crew, find out why.' : m ? `Next: ${m.name}` : `Every chapter finished. ${this.jobsLeft} side jobs and ${this.stickersLeft} stickers left.`;
    return `<button class="st-start" type="button" id="stStart"><small>Story mode · Chapter ${ch.number}${fresh ? '' : ` · ${pc}%`}</small><b>${ch.title}</b><span>${line}</span><i class="btn go" style="font-style:normal">${fresh ? 'Start the story' : 'Continue'}</i></button>`;
  }

  // ---------- in and out ----------
  enter() {
    const { d, log, T } = this, level = d.level(), { world } = level, town = T.town(level), first = !this.mine.been;
    buildUI(); this.bind();
    this.world = world; this.town = town; this.on = true; this.spots = T.spots(world); if (this.here !== 'city') world.storySpots = this.spots;
    this.been = !first ? new Been(this.mine.been, T.half) : this.here === 'city' ? beenFrom(log.d, BOOK, world.spots) : new Been('', T.half);
    if (first && T.seen) T.seen.forEach((p, i, L) => i && this.been.line(L[i - 1], p));
    // the van and the cart are solid while the story runs
    if (!world.storyProps) world.storyProps = T.props.map((p) => { const f = polyFeature([{ x: p.x - p.hx, z: p.z - p.hz }, { x: p.x - p.hx, z: p.z + p.hz }, { x: p.x + p.hx, z: p.z + p.hz }, { x: p.x + p.hx, z: p.z - p.hz }], p.h, 'car'); world.add(f); return f; });
    this.bars();
    if (this.view) this.view.dispose();
    this.view = new StoryView(d.scene, world, { stickers: this.here === 'city' ? BOOK.stickers : [] }, CAST, T.props, this.homes());
    document.body.classList.add('story');
    Object.assign(this, { run: null, talk: null, cine: null, count: 0, card: false, fading: null, radioQ: [], radioT: 0, hudT: 0, posT: 0, place: '', armed: true, sayT: 6, cheered: new Set(), shown: null, mood: null, rival: null, crew: null, cutting: false, misses: {}, opened: null, woke: { t: 9, n: 0 } });
    this.grid = town.lamps ? new Grid(town.lamps, log.d.lamps) : null; this.round = null;
    this.gather();
    const at = this.mine.pos || (this.here !== 'city' || this.bus24 ? T.off : null); if (at) this.put({ ...at, speed: 0 }); if (at === T.off) this.armed = false;      // (just off the bus: no talking to Bev again at once)
    for (const id of ['stMap', 'stResult']) el(id).classList.add('hide'); el('stWin').classList.add('off');
    this.resume();
    this.hud(true);
  }
  // your first look at a town, then on with it
  resume() { const { T } = this, id = 'arrive:' + T.id; if (OVER[T.id] && !this.log.d.seen.includes(id)) this.play(OVER[T.id], () => { this.log.see(id); this.save(); this.goOn(); }); else this.goOn(); }
  goOn() { const a = this.log.d.active, m = a && this.log.find(a.id); if (m) this.start(m, a.stage); else { this.auto(); if (!this.cine) this.sky(); } }
  leave() {
    if (!this.on) return;
    this.keepPos(); this.save(); this.setSky(null); this.on = false; this.unstage(); if (this.d.scene.fence) this.d.scene.fence.visible = true;
    this.world.storyProps.forEach((f) => { f.h = -99; });
    this.view.dispose(); this.view = null; this.water = this.ebb = null; this.d.sound.water(0); this.run = null; this.cine = null; this.talk = null; this.fading = null;
    document.body.classList.remove('story', 'talking');
    for (const id of ['stBox', 'stCine', 'stMap', 'stResult', 'stTalk', 'stPtr', 'stCount']) el(id).classList.add('hide');
    el('stFade').style.opacity = 0;
  }
  bind() {
    if (this.bound) return; this.bound = true;
    const tap = (id, f) => { el(id).addEventListener('click', (e) => { e.stopPropagation(); this.d.sound.wake(this.d.settings.sound); f(e); }); };
    tap('stNext', () => this.next()); tap('stBox', () => this.next()); tap('stSkip', () => this.endTalk());
    tap('stCine', () => this.shot(1)); tap('stCineSkip', () => this.shot(99));
    tap('stTalk', () => this.doNear()); tap('stCard', () => this.openMap()); tap('tCity', () => this.openMap());
    el('stMap').addEventListener('click', (e) => { if (e.target.id === 'stMap' || e.target.closest('[data-close]')) el('stMap').classList.add('hide'); });
    el('stMapC').addEventListener('click', (e) => this.mapTap(e));
    el('stSide').addEventListener('click', (e) => this.sideTap(e));
    el('stResBtns').addEventListener('click', (e) => { const b = e.target.closest('[data-do]'); if (b) this.cardDo(b.dataset.do); });
    addEventListener('keydown', (e) => {
      if (!this.on || e.repeat) return;
      if (e.code === 'Enter' || (e.code === 'Space' && (this.talk || this.cine))) {
        if (this.talk) this.next(); else if (this.cine) this.shot(1); else if (this.near && !this.frozen && !this.d.anyModal()) this.doNear(); else return;
        e.preventDefault(); e.stopImmediatePropagation();
      }
    }, true);
  }
  get frozen() { return this.on && !!(this.fading || this.talk || this.cine || this.count > 0 || this.card || this.d.building()); }
  // what you have put down for people so far, as text (make.js stands it up)
  pieces() { return (this.here === 'city' && this.log.d.yard) || ''; }
  // what the sky does (sky.js). now: it changed while the screen was dark
  weather(how) {
    const now = !!this.newSky, c = this.cine; this.newSky = false;
    return { ...storySky({ shot: c && c.shots[Math.min(Math.max(0, c.i), c.shots.length - 1)], run: this.run, next: this.log.next(), how }), now };
  }

  // Pim's camera (reel.js): right after the game's picture is drawn
  shoot(canvas) {
    const { run, reel } = this, tag = run && !run.over && run.live && !this.frozen && run.st.reel;
    if (!tag) { if (this.on && reel.on && !this.frozen) reel.stop(); return; }
    reel.roll(tag, run.t, () => {
      const q = run.st.type === 'follow' && run.rider(); if (!q) return snap(canvas);
      const c = this.d.scene.camera, v = c.position.clone(), W = canvas.width, H = canvas.height, me = this.d.s().pos, y = this.world.height(q.x, q.z), on = (x, y, z) => { v.set(x, y, z).project(c); return { x: (v.x + 1) / 2 * W, y: (1 - v.y) / 2 * H, z: v.z }; };
      const foot = on(q.x, y, q.z), head = on(q.x, y + 1.8, q.z), you = on(me.x, me.y + 1, me.z); return foot.z > 1 || foot.x < 0 || foot.x > W ? null : snap(canvas, framed(W, H, foot, head, you.z > 1 ? null : you.x));
    });
  }
  // who is standing about near enough to high five (highfive.js): not whoever you are riding with, and nobody without hands
  standing() { if (!this.view) return []; const L = []; for (const [id, q] of this.view.people) if (q.sk.root.visible && !q.riding && q.s.walk) L.push({ id: '@' + id, s: q.s }); return L; }
  // the sheet: the ending's own film, what the camera sees while it runs, and otherwise at night whatever was filmed, over and over
  showing(dt, p) {
    const { cine: c, reel, log } = this, q = c && c.shots[Math.min(Math.max(0, c.i), c.shots.length - 1)]; this.filmT += dt;
    if (q && q.film && this.film !== q.film) { this.film = q.film; this.filmT = 0; } else if (!c) this.film = null;
    const live = this.run && this.run.st.reel === 'you' && reel.pics('you').at(-1), on = this.film ? reel.at(this.film, this.filmT) : live ? { pic: live } : this.view.dark ? (reel.count && log.has('saturday-night') ? reel.at('all', this.filmT, true) : { card: true }) : null;
    this.view.film(this.here === 'city' && log.has('dont-look-round'), on, c ? { x: 75.5, z: 170 } : p);
  }

  // what the story puts in the way is solid as long as it stands there: the gate over the river only until it is up
  bars() { this.world.storyProps.forEach((f, i) => { const p = this.T.props[i]; f.h = p.kind === 'gate' && this.log.has('high-water') ? -99 : p.h; }); }
  // the river: behind you while a mission has it coming, as high as a picture says it stands, and otherwise dry
  flow(dt, p) {
    const { cine: c, run } = this, q = c && c.shots[Math.min(Math.max(0, c.i), c.shots.length - 1)], fl = !c && run && run.st.flood, ebb = this.ebb; let deep = q ? q.water || 0 : fl ? fl.deep : 0, front = fl ? run.front : Infinity;
    // (a mission that is over leaves its water to run off)
    if (fl) this.ebb = { front, deep }; else if (q || !ebb || (ebb.deep -= dt * 0.7) <= 0) this.ebb = null; else ({ front, deep } = ebb);
    this.view.gate(this.log.has('high-water'), q ? dt : 1); if (!deep && !this.water) return;
    if (!this.water) this.water = new River(this.view.root, rivers()[0]);
    const S = this.d.scene; this.water.set(dt, front, deep, S.scene.fog && S.scene.fog.color, this.mood === 'night' ? 0 : 1 - S.weather.grey); this.d.sound.water(!deep ? 0 : fl ? roarAt(p.z - front) : 0.35);
  }

  // where people wait for the mission that is up next, when that isn't at home
  gather() { const m = this.log.next(); this.view.move(m && !this.away && m.meet, this.homes()); }

  // ---------- moving you about ----------
  put(at) { const { d } = this, s = d.s(); s.walk = null; s.powerslide = null; placeSkater(this.world, s, at); d.chase.reset(at.yaw || 0); this.jumped = true; d.combo.bail(); d.cut(); this.name(s.pos); if (this.crew) this.lineUp(); }
  // the name of where you are, up in the corner
  name(p) { const q = this.T.spotAt(this.world, p), pk = q ? null : pocketAt(this.world.pockets, p.x, p.z), at = q ? q.name : pk ? pk.name : this.street(p); if (at && at !== this.place) { this.place = at; el('hSpot').textContent = at; } return q; }
  fade(fn) { if (this.fading) { this.fading.fns.push(fn); return; } this.fading = { t: 0, fns: [fn], done: false }; }
  // the light of your wheels is on: in the dark, from the moment somebody has given you some
  get shines() { return this.on && this.mood === 'dark' && !this.cine && (this.log.has('nine-oh-four') || (!!this.run && this.run.m.id === 'nine-oh-four')); }
  keepPos() { const s = this.d.s(); if (s && s.grounded && !(s.bail > 0) && Math.abs(s.pos.y - this.T.ground(s.pos.x, s.pos.z)) < 0.4 && !(this.run && this.run.st.start)) this.mine.pos = { x: s.pos.x, z: s.pos.z, yaw: s.yaw }; }
  // a clear spot beside somebody, facing them
  beside(id, from = null, r = 2.1) {
    const a = this.view.at(id), y = this.world.height(a.x, a.z), base = from ? Math.atan2(from.x - a.x, from.z - a.z) : a.yaw;
    for (const o of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.3, -2.3, 3.1]) {
      const x = a.x + Math.sin(base + o) * r, z = a.z + Math.cos(base + o) * r;
      if ([0.4, 0.75, 1, 1.35].every((k) => Math.abs(this.world.height(a.x + (x - a.x) * k, a.z + (z - a.z) * k) - y) < 0.2)) return { x, z, yaw: base + o + Math.PI };
    }
    return { x: a.x + Math.sin(base) * r, z: a.z + Math.cos(base) * r, yaw: base + Math.PI };
  }
  // back to the last safe place: this step's start, or the nearest spot's
  safe() {
    if (this.cp) return this.cp;
    const s = this.d.s(); return this.spots.map((q) => q.start).sort((a, b) => Math.hypot(a.x - s.pos.x, a.z - s.pos.z) - Math.hypot(b.x - s.pos.x, b.z - s.pos.z))[0];
  }
  restart() { if (this.frozen) return; if (this.run) this.again(); else this.d.toast('Nothing to restart. Follow the light, or skate.'); }
  goBack() { if (!this.frozen) this.fade(() => this.put({ ...this.safe(), speed: 0 })); }

  // ---------- missions ----------
  start(m, stage = 0) { if (!m.auto) this.hush(); this.run = this.begin(m, stage); this.log.d.active = { id: m.id, stage: this.run.i }; this.cheered.clear(); this.save(); this.stage(); }
  // (the Round, and a job once the power is back: it is all off, for just that)
  dim(m) { if (this.grid && m.mood === 'dark' && (m.job || m.finale)) this.grid = new Grid(this.grid.lamps, m.finale || chapterOf(m.id).missions.every((q) => this.log.has(q.id)) ? '' : this.log.d.lamps); }
  begin(m, stage) { this.dim(m); return new Run(tuned(m, easeOf(m.id, this.log.d.ease[m.id])), stage); }
  // the step that is up: its lights, its start line
  stage() {
    const { run } = this, st = run.st, s = this.d.s();
    this.cp = st.start ? { ...st.start } : { x: s.pos.x, z: s.pos.z, yaw: s.yaw }; this.shown = st.shows || null; this.rival = null; this.crew = null; this.view.move({ ...run.m.place, ...st.place }, this.homes());
    this.log.d.active = { id: run.m.id, stage: run.i };
    this.lights(); this.sky(); if (run.i === 0) this.newSky = this.newSky || (this.fading && !this.fading.done);
    if (st.start) this.toLine(); else this.hud(true);
  }
  // a start line: you're put on it, 3, 2, 1
  toLine() {
    el('stWin').classList.add('off');
    const st = this.run.st, a = st.start, long = (st.rival && st.rival.long) || 0, side = long ? st.side ?? 3.2 : st.type === 'race' ? 1.8 : st.type === 'follow' ? 1.3 : 0;
    this.fade(() => { this.crew = null; this.put({ x: a.x + Math.cos(a.yaw) * side, z: a.z - Math.sin(a.yaw) * side, yaw: a.yaw, speed: 0 }); this.run.begin(); if (st.with) { this.crew = st.with.map(([who, from]) => ({ who, from, t: 0, pose: null })); this.lineUp(); } this.count = 3; this.lights(); this.hud(true); });
  }
  // friends who ride with you wait in a row beside you, then drop in behind one by one
  lineUp() {
    const s = this.d.s(); this.trail = new Trail(); this.line0 = { x: s.pos.x, z: s.pos.z, yaw: s.yaw };
    for (const c of this.crew) { c.joined = this.run.n >= c.from; if (c.joined) c.from = 0; c.t = 0; c.pose = null; c.dir = s.yaw; }
  }
  // Riding, the first two are at your shoulders and the next two outside them; the rest are behind the camera.
  // Where it's too narrow beside you (a wall, a drop), they fall in behind until there's room again.
  follow(dt) {
    const s = this.d.s(), { crew, trail, run, line0: a, world: W } = this; if (run.live && !this.frozen) trail.add(s.pos.x, s.pos.y, s.pos.z);
    crew.forEach((c, i) => {
      const o = c.pose, sign = i % 2 ? 1 : -1, slot = sign * (1.5 + Math.floor(i / 2) * 1.6), wide = i < 4 ? { gap: 0.5 + i * 0.6, lane: sign * (i < 2 ? 1.45 : 2.9) } : null;
      if (CAST[c.who].bird) {
        // out in front, showing the way
        const n = run.st.pts[Math.min(run.n, run.st.pts.length - 1)], yaw = Math.atan2(n[0] - s.pos.x, n[1] - s.pos.z), x = s.pos.x + Math.sin(yaw) * 7, z = s.pos.z + Math.cos(yaw) * 7, k = o ? Math.min(1, dt * 3.5) : 1;
        c.pose = o ? { x: o.x + (x - o.x) * k, y: s.pos.y, z: o.z + (z - o.z) * k, yaw: o.yaw + wrapAngle(yaw - o.yaw) * k, v: 1, quiet: run.live } : { x, y: s.pos.y, z, yaw, v: 1 }; return;
      }
      if (!c.joined) { if (run.n < c.from) return; c.joined = true; const w = this.view.at(c.who); c.stand = { x: w.x, z: w.z }; }
      const side = (q, off) => ({ x: q.x + Math.cos(c.dir) * off, z: q.z - Math.sin(c.dir) * off });
      if (wide) {
        const q = trail.behind(wide.gap) || a, clear = [0.6, 1, 1.25].every((k) => { const e = side(q, wide.lane * k); return Math.abs(W.height(e.x, e.z) - W.height(q.x, q.z)) < 0.6; });
        c.room = Math.max(0, Math.min(1, (c.room ?? 1) + (clear ? dt * 0.7 : -dt * 2.2)));
      } else c.room = 0;
      const r = ease(c.room), gap = wide ? 8 + i * 3 + (wide.gap - 8 - i * 3) * r : 8 + i * 3, lane = wide ? sign * 0.7 + (wide.lane - sign * 0.7) * r : sign * 0.7;
      let q = trail.behind(gap); const lift = q ? Math.max(0, q.y - W.height(q.x, q.z)) : 0;   // how high you were off the ground there
      if (q) c.dir += wrapAngle(q.yaw - c.dir) * Math.min(1, dt * 4);   // (their lane swings over gently when you turn)
      if (c.from === 0) {
        const k = q ? ease(Math.min(1, (trail.len - gap) / 25)) : 0; q = q || { ...a, y: W.height(a.x, a.z) }; q = { ...q, ...side(q, slot + (lane - slot) * k) };
      } else if (q) {
        q = { ...q, ...side(q, lane) }; c.t += dt; const k = ease(Math.min(1, c.t / 2.5)); q.x = c.stand.x + (q.x - c.stand.x) * k; q.z = c.stand.z + (q.z - c.stand.z) * k;
      } else return;
      // (catching up, never faster than a hard push past you)
      if (o) { const far = Math.hypot(q.x - o.x, q.z - o.z), most = (Math.hypot(s.vel.x, s.vel.z) * 1.35 + 3) * dt; if (far > most) { q.x = o.x + (q.x - o.x) * most / far; q.z = o.z + (q.z - o.z) * most / far; } }
      q.y = W.height(q.x, q.z) + lift;
      const dx = o ? q.x - o.x : 0, dz = o ? q.z - o.z : 0, m = Math.hypot(dx, dz), v = dt > 0 ? m / dt : 0, want = m > 0.02 ? Math.atan2(dx, dz) : o ? o.yaw : q.yaw;
      c.pose = { x: q.x, y: q.y, z: q.z, yaw: o ? o.yaw + wrapAngle(want - o.yaw) * Math.min(1, dt * 9) : q.yaw, v: o ? o.v + (v - o.v) * Math.min(1, dt * 6) : 0, quiet: run.live };
    });
  }
  // the one you race, or the one you follow
  lead(run) { const q = run ? run.rider() : null; this.rival = q ? { who: q.who, pose: q } : null; if (this.view) this.view.aboard = q ? CAST[q.who].driver || null : null; }
  // the story's own bus as one of the street's cars, or null: under way (the rest of the street stays clear of it), or parked
  bus(dt = 0) {
    if (!this.on || !this.view) return null; const r = this.rival && CAST[this.rival.who].bus ? this.rival.pose : null, id = Object.keys(CAST).find((k) => CAST[k].bus), h = r ? null : this.view.at(id);
    return r ? this.coach.put(r, false, dt) : h.here ? this.coach.put(h, true) : null;
  }
  // the chalk on the streets: what the story has drawn by now, or what a picture in it shows
  chalk(q = null) {
    const M = BOOK.missions, at = q ? M.findIndex((m) => m.id === q.chalk) : -1, ms = at >= 0 ? M.slice(0, at + 1).filter((m) => m.chalk && chapterOf(m.id) === chapterOf(q.chalk)) : linesNow(this.log, M, this.run ? this.run.m.id : null).filter((m) => townOf(m) === this.here);
    if (q && q.marks) return this.view.setChalk([], q.marks, chapterOf(this.log.next()?.id ?? BOOK.missions.at(-1).id).ink);
    this.view.setChalk(ms.flatMap((m) => [m.chalk, ...(m.also || [])]), ms.flatMap((m) => m.doodles || []), (q && q.ink) || (ms.length ? chapterOf(ms[0].id).ink : null));
  }
  // whoever is on a board just now: the rival, the friends behind you
  get riders() { return [...(this.rival ? [this.rival] : []), ...(this.crew || []).filter((c) => c.pose)]; }
  lights() {
    const { run, view } = this, st = run && !run.over ? run.st : null;
    view.setItems(st && st.type === 'get' ? st.items.filter((_, i) => !run.got.includes(i)).map(([x, z, y]) => ({ x, z, y })) : []);
    view.setRings(st && (st.type === 'gates' || st.type === 'race') ? st.pts.slice(run.n, run.n + 2) : null);
    this.lead(st && run); this.chalk();
  }
  // what the engine said came of the last thing that happened
  came(r, st) {
    if (!r) return;
    const { d, run } = this;
    if (r === 'tick') { d.sound.gate(); this.lights(); this.hud(true); return; }
    if (r === 'fail') { this.lost(); return; }
    if (st.done) this.radio(st.done);
    if (r === 'step') { d.sound.goal(); this.save(); if (run.st.cut) { this.cutting = true; this.fade(() => { this.cutting = false; if (this.run !== run) return; this.stage(); this.put({ ...run.st.cut, speed: 0 }); }); } else this.stage(); return; }
    this.won(st);
  }
  won(last) {
    if (this.run.m.blows || this.run.m.finale || this.run.m.job) this.blow(this.run.m);
    const { d, log, run } = this, m = run.m, res = log.finish(m.id, run.total), xp = res.first ? m.xp : 20; delete log.d.ease[m.id];
    d.prog.addXp(xp); if (m.gear && res.first) d.prog.best('story-' + m.gear, 1);
    this.gifts(); d.saveProgress(); d.sound.goal();
    const t = run.total; this.unstage(); this.save();
    if (m.finale) { this.finale(chapterOf(m.id), t); return; }
    if (m.job) { this.jobCard(m, t, res, xp); return; }
    this.banner(m.name, `Mission complete · +${xp} XP`);
    if (last.type !== 'talk') this.radio(m.outro);
    this.auto(); this.hud(true);
    // (Bev has the engine running)
    if (m.off) this.ride(this.away ? townOf(log.next()) : null);
  }
  // everything goes out again: too much at once, and it is as it was; and once the Round is done it is all back for good
  blow(m) { if (!this.grid || (m.job && m.mood !== 'dark')) return; const { log } = this; if (!m.job) { this.grid.off(); this.d.spark.k = 0; delete log.d.lamps; } else this.grid = new Grid(this.grid.lamps, log.d.lamps); this.power(); }
  // a new chapter opens by itself, and some missions follow straight on
  auto() {
    const m = this.log.next(); if (!m || this.run || this.away) return;
    const c = chapterOf(m.id), first = c === CHAPTERS[0], id = 'opening:' + c.id;
    if (m === c.missions[0] && !(first ? this.log.d.intro : this.log.d.seen.includes(id))) this.opening(c, () => { this.log.d.intro = true; if (!first) this.log.see(id); });
    else if (m.auto) this.start(m);
  }
  // the light: a mission's own, or the one the city is set to. Changed while the screen is dark
  // (a chapter can have one, too, from its opening to its end: while the power is off it stays dark between missions)
  get light() { if (this.run) return this.run.m.mood || null; const m = this.away ? null : this.log.next(), c = m && chapterOf(m.id); return c && c.mood && (this.opened === c.id || this.log.d.seen.includes('opening:' + c.id)) ? c.mood : null; }
  sky() { if (this.light !== this.mood) this.fade(() => { if (!this.cine) this.setSky(this.light); }); }
  setSky(m) { if (m === this.mood) return; this.mood = m; this.d.mood(m); this.view.night(m === 'night' || m === 'dark'); if (m === 'dark') this.power(); }
  // ---------- the night the power went off (dynamo.js) ----------
  // which lamps are awake: the ones you have woken, or as many of them as a picture says, in the order of the Round
  power() {
    if (this.mood !== 'dark' || !this.grid) return; const c = this.cine, q = c && c.shots[Math.min(Math.max(0, c.i), c.shots.length - 1)]; let on = this.grid.on;
    if (q && q.power) { this.round ||= this.grid.order(ROUND); const k = Math.min(1, c.t / (q.dur * 0.9)); on = this.round.slice(0, Math.round(this.round.length * (q.power[0] + (q.power[1] - q.power[0]) * k))); }
    this.d.scene.setPower(on);
  }
  // the lamps this step wants, breathing, and the wheels of the friends behind you; the lever: up when there is power
  glows(spark) {
    const { view, run, world } = this, L = []; if (this.view.lever) { view.lever.arm.rotation.x = this.mood === 'dark' ? 2.6 : 0.35; }
    if (this.mood === 'dark') {
      const st = run && !run.over && !this.cine ? run.st : null; if (st && st.type === 'wake') st.pts.forEach(([x, z], i) => { if (!run.got.includes(i)) L.push({ x, z, y: world.height(x, z, true) + 7.4, k: 0.35 + 0.3 * Math.sin(this.view.t * 3 + i) }); });
      for (const q of this.riders) if (q.pose && !CAST[q.who].bird) L.push({ x: q.pose.x, z: q.pose.z, y: (q.pose.y ?? world.height(q.pose.x, q.pose.z)) + 0.16, k: 0.55 * Math.min(1, (q.pose.v || 0) / 5) });
      if (this.shines) { const p = this.d.s().pos; L.push({ x: p.x, z: p.z, y: p.y + 0.14, k: 0.4 * spark.k }); }
    }
    view.setGlows(L);
  }
  // rolling by under one with your wheels shining: it comes on, and stays on. One after another they make a tune
  wake(dt, p, spark) {
    const { grid, d, log, woke } = this, was = woke.at || p; woke.t += dt; woke.at = { x: p.x, z: p.z }; if (!this.shines || !grid || !spark.hot) return; const L = grid.under(p, undefined, was); if (!L.length) return;
    if (woke.t > 5) woke.n = 0; woke.t = 0; for (const i of L) { grid.wake(i); d.sound.tone(TUNE_UP[woke.n % TUNE_UP.length] * 262, 0.5, 0.07, 'sine'); woke.n++; }
    if (!(this.run && this.run.m.job)) log.d.lamps = grid.toString(); const n = grid.on.length, of = grid.lamps.length; if (n === of) this.banner(`All ${of} lamps`, 'Every one of them awake. By hand, so to speak');
    else if (!(this.run && this.run.live && this.run.st.start) && Math.floor(n / 25) > Math.floor((n - L.length) / 25)) this.banner(`${n} of ${of} lamps`, 'They stay on, once they\'re awake');
  }
  unstage() { this.run = null; this.cp = null; this.rival = null; this.crew = null; this.shown = null; if (this.view) { this.gather(); this.lights(); this.sky(); } }
  lost() {
    const { run, d } = this, st = run.st; d.sound.bail();
    const [h, p] = run.why === 'lost' ? [`You lost ${named(st.lead.who)}`, `Stay within ${st.r} meters. ${CAST[st.lead.who].bus ? 'It eases' : 'They ease'} off when you drop back.`] : run.why === 'wet' ? ['The river got there first', 'Brown, cold, and very pleased to see you. Push on the flat, and don\'t look round.'] : run.why === 'dark' ? ['The light went out', 'It only shines while you roll. Slow is fine. Stopped isn\'t.'] : run.why === 'gone' ? [`${CAST[st.lead.who].name} got to the end`, 'Get up behind it, and hold on.'] : run.why === 'beaten' ? [`${CAST[st.rival.who].name} got there first`, 'So close it was rude.'] : ['Out of time', st.type === 'gates' ? `You made ${run.n} of ${st.pts.length}.` : 'The clock beat you, not the city.'];
    // a few misses in, it offers an easier try
    const id = run.m.id, own = this.log.d.ease[id] || 1, n = (this.misses[id] = (this.misses[id] || 0) + 1), soft = n >= EASIER.after && own < EASIER.max;
    this.show(`<h2>${h}</h2><p class="sub">${p}</p>`, [['again', 'Try again', 1], ...(soft ? [['ease', st.flood ? 'Slow the river down a bit' : st.rival || st.lead ? `Slow ${named((st.rival || st.lead).who)} down a bit` : 'Give me more time']] : []), ['quit', 'Leave it for now']]);
  }
  easier() { const { run, log } = this, id = run.m.id; log.d.ease[id] = Math.min(EASIER.max, (log.d.ease[id] || 1) * EASIER.step); this.save(); const r = this.begin(log.find(id), run.i); r.total = run.total; this.run = r; this.again(); }
  again() { const { run } = this; if (!run) return; run.retry(); this.dim(run.m); this.lights(); if (run.st.start) this.toLine(); else this.fade(() => { this.put({ ...this.cp, speed: 0 }); this.hud(true); }); }
  quit() { if (this.run && this.run.m.job) this.blow(this.run.m); this.log.d.active = null; this.unstage(); this.save(); this.hud(true); }
  jobCard(m, t, res, xp) {
    const f = (v) => this.d.clock(v), best = this.log.d.best[m.id];
    this.show(`<h2>${m.name}</h2><p class="sub">"${m.win}" ${CAST[m.giver].name}</p><div class="time">${f(t)}</div><p class="sub">${res.best ? 'Your best yet' : `Best ${f(best)}`} · +${xp} XP</p>
      <div class="st-medals">${MEDALS.map((k, i) => `<span><i class="medal ${res.medal && MEDALS.indexOf(res.medal) <= i ? k : ''}" style="font-style:normal">${i + 1}</i>${f(m.medals[i])}</span>`).join('')}</div>`, [['done', 'Keep skating', 1], ['replay:' + m.id, 'Go again']]);
  }
  show(html, btns) {
    this.card = true; el('stResBody').innerHTML = html; el('stResBtns').innerHTML = btns.map(([k, t, go]) => `<button class="btn${go ? ' go' : ''}" type="button" data-do="${k}">${t}</button>`).join('');
    el('stResult').classList.remove('hide'); el('stResBtns').querySelector('button').focus();
  }
  cardDo(k) {
    el('stResult').classList.add('hide'); this.card = false;
    if (k === 'again') this.again(); else if (k === 'ease') this.easier(); else if (k === 'quit') this.quit(); else if (k.startsWith('bus:')) this.ride(k.slice(4)); else if (k.startsWith('replay:')) { const m = this.log.find(k.slice(7)); this.fade(() => { if (!m.stages[0].start) this.put(this.beside(m.giver)); this.start(m); }); } else { this.auto(); this.hud(true); }
  }
  banner(title, sub) { const w = el('stWin'); w.innerHTML = `<b>${title}</b><span>${sub}</span>`; w.classList.remove('off'); this.winT = 2.8; }

  // ---------- building ----------
  doNear() { if (this.near === BUILD) this.build(); else if (this.near) this.meet(this.near); }
  // the piece in your hand; put it down and the step is done
  build() {
    const { run, d, world } = this; if (!run || this.frozen || run.st.type !== 'build') return; const st = run.st, K = kitById(st.k); this.armed = false;
    d.build({ k: st.k, title: K.name, ok: (p) => offLot(world, st.zone, { yaw: 0, ...p, k: st.k }), done: (p) => { this.log.d.yard = write([...read(this.pieces()), p]); this.came(run.built(p.k), st); } });
  }

  // ---------- people ----------
  // what tapping "Talk to" does with somebody
  meet(who) {
    const { run, log } = this; if (this.frozen) return;
    this.armed = false;
    if (run) { if (run.st.type === 'talk' && run.st.who === who) { const st = run.st, last = run.i === run.m.stages.length - 1; this.chat(who, last ? run.m.outro : st.lines || [], () => this.came(run.talked(who), st)); } else this.gossip(who); return; }
    if (who === 'bev' && this.away && this.bus24) return this.board();
    const m = log.offer(who, this.here); if (!m) return who === 'bev' && this.bus24 ? this.board() : this.gossip(who);
    if (m.job) this.chat(who, [{ who, text: m.ask }], () => this.start(m), m); else this.chat(who, m.intro, () => this.start(m));
  }
  // Bev, at the front of the 24: to where the next mission is, or to that town, or else to wherever you say
  board(to = this.away ? townOf(this.log.next()) : null) {
    const m = this.log.next(), all = this.stops, L = this.away && to === townOf(m) && m.board; if (!to && all.length === 1) to = all[0].id;
    if (!to) return this.show('<h2>The 24</h2><p class="sub">"Where to? I know all the stops now." Bev</p>', [...all.map((t, i) => ['bus:' + t.id, t.name, i === 0]), ['done', 'Stay here']]);
    this.chat('bev', L || [{ who: 'bev', text: `${TOWNS[to].name}? I can do that. Hold on to something that isn't me.` }], () => this.ride(to), L ? null : { ride: true });
  }
  gossip(who) { const L = CAST[who].idle; if (!L.length) return; this.view.say(who, L[Math.floor(Math.random() * L.length)]); this.blip(who, 3); }
  chat(who, lines, then, job = null) {
    if (!lines.length) return then();
    this.hush();
    this.fade(() => {
      const s = this.d.s(), at = this.beside(who, s.pos); this.wasWalk = !!s.walk; this.put(at); startWalk(this.world, s);
      this.talk = { who, lines, i: 0, n: 0, then, job, t: 0 }; document.body.classList.add('talking'); this.line();
    });
  }
  line() {
    const t = this.talk, L = t.lines[t.i], c = CAST[L.who], b = el('stBox'); t.n = 0; t.blip = 0;
    b.style.setProperty('--c', c.color); b.classList.remove('hide'); b.children[0].innerHTML = `${c.name}<small>${c.role}</small>`; b.children[1].textContent = '';
    const last = t.i === t.lines.length - 1; el('stNext').textContent = last && t.job ? 'I\'m in' : last ? 'Let\'s go' : 'Next'; el('stSkip').textContent = t.job ? 'Not now' : 'Skip';
  }
  next() {
    const t = this.talk; if (!t || this.fading) return; const L = t.lines[t.i].text;
    if (t.n < L.length) { t.n = L.length; el('stBox').children[1].textContent = L; return; }
    if (t.i + 1 < t.lines.length) { t.i++; this.line(); } else this.endTalk(true);
  }
  endTalk(yes = false) {
    const t = this.talk; if (!t || this.fading) return;
    this.fade(() => { const s = this.d.s(); this.talk = null; el('stBox').classList.add('hide'); document.body.classList.remove('talking'); if (!this.wasWalk) s.walk = null; this.d.chase.reset(s.yaw); this.d.cut(); if (!(t.job && !yes)) t.then(); this.hud(true); });
  }
  blip(who, k = 1) { this.d.sound.tone(CAST[who].voice * (0.92 + Math.random() * 0.2), 0.045, 0.05 * Math.min(1.4, k), 'triangle'); }
  // old messages stop when something new begins
  hush() { this.radioQ = []; this.radioT = 0; el('stRadio').classList.add('off'); }
  radio(lines) { this.radioQ.push(...(lines || [])); }

  // ---------- opening, ending ----------
  opening(ch, seen) {
    this.opened = ch.id;
    this.play(ch.shots, () => { seen(); this.save(); if (ch.hail) this.radio([ch.hail]); this.auto(); });
  }
  finale(ch, t) {
    const E = ch.ending; if (E.place) this.view.move(E.place); this.bars();
    this.play(E.shots.map((q) => ({ ...q, text: q.text.replace('{time}', this.d.clock(t)) })), () => {
      const L = this.log, n = L.d.stickers.length, done = ch.jobs.filter((j) => L.has(j.id)).length; this.gather();
      this.show(`<h2>Chapter ${ch.number} complete</h2><p class="sub">${ch.title} · ${Math.max(1, Math.round(L.d.time / 60))} min of story</p><p>The city stays open. Side jobs ${done}/${ch.jobs.length}, stickers ${n}/${BOOK.stickers.length}. ${E.card}</p>`, [['done', this.log.finished ? 'Keep skating' : `Start Chapter ${this.ch.number}`, 1]]); this.armed = false;      // (whoever you ended up beside lets you go first)
    });
  }
  setShot(q) {
    this.shown = q.show || null; this.chalk(q); this.view.washOff(!!q.wash, q.dur); this.newSky = true; el('stCine').classList.toggle('wet', !!q.rain);
    this.setSky(q.mood || null); if (q.place) this.view.move(q.place); if (q.at) this.put({ ...this.spots.find((w) => w.id === q.at).start, speed: 0 }); if (q.you) this.put({ x: q.you[0], z: q.you[1], yaw: q.you[2], speed: 0 });
  }
  play(shots, then) { el('stWin').classList.add('off'); this.cine = { shots, i: -1, t: 0, then }; document.body.classList.add('talking'); el('stCine').classList.remove('hide'); this.shot(1, true); }
  shot(n, first = false) {
    const c = this.cine; if (!c || (this.fading && !first)) return;
    const go = () => {
      if (n > 1) while (c.i < c.shots.length) { const q = c.shots[++c.i]; if (q) this.setShot(q); } else c.i++;
      if (c.i >= c.shots.length) { this.cine = null; this.shown = null; this.view.washOff(false); this.newSky = true; this.setSky(this.light); this.chalk(); el('stCine').classList.add('hide'); document.body.classList.remove('talking'); const s = this.d.s(); this.d.chase.reset(s.yaw); this.d.cut(); c.then(); this.hud(true); return; }
      const q = c.shots[c.i]; c.t = 0; this.setShot(q); el('stCine').children[0].innerHTML = q.title || ''; el('stCine').children[1].textContent = q.text;
    };
    if (first) go(); else this.fade(go);
  }

  // ---------- from the board ----------
  trick(t) { const { run } = this; if (!run || this.frozen || !t) return; const st = run.st; this.came(run.trick(t, this.world, this.d.s().pos), st); }
  bank(res) { const { run } = this; if (!run || this.frozen || !res) return; const st = run.st; this.came(run.bank(res, this.world, this.d.s().pos), st); }
  event(ev) {
    const { run } = this; if (!run || this.frozen) return; const st = run.st;
    if (ev.type === 'land') this.came(run.land(ev.height || 0, this.world, this.d.s().pos, ev.air || {}), st);
    if (ev.type === 'bail' && run.bail()) { this.banner(`−${st.slip} seconds`, 'Stay on your feet'); this.winT = 1.1; this.hud(true); }
  }

  // ---------- every frame ----------
  // (says whether you were put somewhere else in it)
  tick(dt) {
    if (!this.on) return;
    // the card was closed some other way than by its buttons
    if (this.card && el('stResult').classList.contains('hide')) this.cardDo(this.run && this.run.over ? 'quit' : 'done');
    const { d, run, view, log } = this, s = d.s(), p = s.pos;
    if (this.fading) {
      const f = this.fading; f.t += dt;
      if (!f.done && f.t >= FADE) { f.done = true; const fns = f.fns; f.fns = []; for (const fn of fns) fn(); if (!this.on) { el('stFade').style.opacity = 0; return; } }   // (off on the 24)
      el('stFade').style.opacity = Math.max(0, 1 - Math.abs(f.t - FADE) / FADE).toFixed(2);
      if (f.t >= FADE * 2) { el('stFade').style.opacity = 0; const more = f.fns; this.fading = null; for (const fn of more) this.fade(fn); }
    }
    if (d.scene.fence) d.scene.fence.visible = !this.cine;      // (no edge of the map in a picture)
    if (!this.cine && !this.fading) this.been.mark(p.x, p.z);   // (the opening's tour of the city doesn't count)
    if (this.count > 0 && !this.fading) {
      const was = Math.ceil(this.count); this.count -= dt / 0.75; const n = Math.ceil(this.count), c = el('stCount');
      if (n !== was || c.classList.contains('hide')) { c.textContent = n > 0 ? n : 'Go'; c.classList.remove('hide'); d.sound.tone(n > 0 ? 520 : 880, 0.16, 0.13, 'sine'); }
      if (this.count <= 0 && this.run) { this.run.live = true; this.goT = 0.6; }
    } else if (this.goT > 0 && (this.goT -= dt) <= 0) el('stCount').classList.add('hide');
    if (this.winT > 0 && (this.winT -= dt) <= 0) el('stWin').classList.add('off');
    this.tickTalk(dt); this.tickRadio(dt);
    if (this.cine && !this.fading) { this.cine.t += dt; if (this.cine.t > this.cine.shots[this.cine.i].dur) this.shot(1); }
    if (!this.frozen) {
      log.d.time += dt;
      if (run) { const st = run.st, r = run.tick(dt, p, this.world, !!run.st.hold && d.holding() === this.coach.car, d.spark.k); if (r) this.came(r, st); }
      this.wake(dt, p, d.spark); this.look(dt, s);
    } else if (this.near) { this.near = null; el('stTalk').classList.add('hide'); }
    if (this.run && this.rival && !this.cutting) this.lead(this.run);
    if (this.run && this.crew && !this.fading) this.world.as(p.y, () => this.follow(dt));
    const riders = this.riders;
    if (this.view) view.update(dt, p, { five: this.d.five, marks: (id) => (this.run ? (this.run.st.type === 'talk' && this.run.st.who === id ? 'main' : null) : this.markOf(id)), found: (i) => log.d.stickers.includes(i), show: this.shown, lit: !!(this.cine && this.cine.shots[Math.min(Math.max(0, this.cine.i), this.cine.shots.length - 1)].lit), face: this.talk ? this.talk.who : null, speak: this.talk && this.talk.n < this.talk.lines[this.talk.i].text.length ? this.talk.lines[this.talk.i].who : null, talking: !!(this.talk || this.cine), riders });
    if (this.view) { this.showing(dt, p); this.flow(dt, p); }
    this.power(); if (this.view) this.glows(d.spark);
    if ((this.hudT -= dt) <= 0) this.hud();
    this.pointer();
    const j = this.jumped; this.jumped = false; return j;
  }
  // who and what is around you
  look(dt, s) {
    const { log, d } = this, p = s.pos, sp = Math.hypot(s.vel.x, s.vel.z);
    let near = null, nd = TALK_R;
    for (const id of Object.keys(CAST)) { const a = this.view.at(id); if (!a.here || CAST[id].bus || (this.rival && this.rival.who === id) || (this.crew && this.crew.some((c) => c.who === id && c.pose))) continue; const r = Math.hypot(a.x - p.x, a.z - p.z); if (r < nd) { nd = r; near = id; } }
    const r = this.run, wants = near && (r ? r.st.type === 'talk' && r.st.who === near : this.markOf(near)), show = near && s.grounded && (wants || !r) && (wants || nd < 5);
    if (!near || nd > 7) this.armed = true;
    if (r && r.st.type === 'build') {
      const on = s.grounded && !s.grind && inZone(this.world, r.st.zone, p); if (on !== (this.near === BUILD) || (!on && this.near)) { this.near = on ? BUILD : null; const b = el('stTalk'); b.classList.toggle('hide', !on); if (on) b.textContent = `Put the ${kitById(r.st.k).name.toLowerCase()} down`; }
      if (!on) this.armed = true; else if (this.armed && sp < 1.2 && s.bail <= 0) { this.build(); return; }
    } else if (show !== !!this.near || (show && near !== this.near)) { this.near = show ? near : null; const b = el('stTalk'); b.classList.toggle('hide', !show); if (show) b.textContent = `Talk to ${CAST[near].name}`; }
    if (show && wants && this.armed && nd < NEAR_R && sp < 1.4 && s.bail <= 0) { this.meet(near); return; }
    this.sayT -= dt;
    const far = r && r.m.hear, shout = !r || !r.m.cheer ? null : far ? Object.keys(r.m.cheer).find((id) => { const a = this.view.at(id); return a.here && !this.cheered.has(id) && Math.hypot(a.x - p.x, a.z - p.z) < far; }) : near && nd < 8 && r.m.cheer[near] && !this.cheered.has(near) ? near : null;      // (`hear`: how far off you hear them)
    if (shout) { this.cheered.add(shout); this.view.say(shout, r.m.cheer[shout]); this.blip(shout, 2); } else if (near && !wants && nd < 7 && this.sayT < 0) { this.sayT = 22; this.gossip(near); }
    if (this.here === 'city') BOOK.stickers.forEach(([x, z], i) => {
      if (Math.abs(x - p.x) > SEE_STICKER || Math.abs(z - p.z) > SEE_STICKER || Math.abs(p.y - this.world.height(x, z)) > 2 || !log.sticker(i)) return;
      const n = log.d.stickers.length, of = BOOK.stickers.length; d.sound.goal(); d.prog.addXp(25); this.gifts(); this.save();
      this.banner(`Sticker ${n} of ${of}`, n === 1 ? 'Five marks on one line. Somebody hid these all over the city.' : n === of ? 'Every last one.' : 'Stuck there twenty years');
    });
    if ((this.posT -= dt) <= 0) {
      this.posT = 0.6; this.saveN = (this.saveN || 0) + 1; this.keepPos(); if (this.saveN % 8 === 0) this.save();
      const spot = this.name(p);
      if (spot && log.see(spot.id)) { this.save(); if (log.d.seen.length > 1) this.banner(spot.name, 'New spot on your map'); }
    }
  }
  street(p) {
    let best = null, bd = 16;
    for (const r of this.town.roads) for (let i = 1; i < r.pts.length; i++) { const a = r.pts[i - 1], b = r.pts[i], L = (b.x - a.x) ** 2 + (b.z - a.z) ** 2 || 1, t = Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.z - a.z) * (b.z - a.z)) / L)), q = Math.hypot(p.x - a.x - (b.x - a.x) * t, p.z - a.z - (b.z - a.z) * t); if (q < bd) { bd = q; best = this.T.street(r); } }
    return best || this.T.name;
  }
  tickTalk(dt) {
    const t = this.talk; if (!t || this.fading) return; t.t += dt; const L = t.lines[t.i]; if (t.n >= L.text.length) return;
    t.n = Math.min(L.text.length, t.n + dt * CPS); el('stBox').children[1].textContent = L.text.slice(0, Math.floor(t.n));
    if (t.n > t.blip) { t.blip = t.n + 4; if (/\w/.test(L.text[Math.floor(t.n)] || '')) this.blip(L.who); }
  }
  tickRadio(dt) {
    const r = el('stRadio');
    if (this.radioT > 0) { this.radioT -= dt; if (this.radioT <= 0.25) r.classList.add('off'); return; }
    if (this.talk || this.cine || this.card || !this.radioQ.length) return;
    const L = this.radioQ.shift(), c = CAST[L.who]; r.style.setProperty('--c', c.color); r.innerHTML = `<b>${c.name}</b><span></span>`; r.lastChild.textContent = L.text; r.classList.remove('off'); this.radioT = 1.7 + L.text.length * 0.052; this.blip(L.who, 2);
  }
  // the camera while you talk or watch; false: the game's own
  camera(dt) {
    const cam = this.d.scene.camera, set = (pos, at, fov, see) => { cam.position.set(...pos); if (Math.abs(cam.fov - fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix(); } cam.lookAt(...at); this.d.scene.setHeading && this.d.scene.setHeading(Math.atan2(at[0] - pos[0], at[2] - pos[2])); this.d.scene.skater.root.visible = see; this.d.scene.followShadow({ x: at[0], y: this.T.ground(at[0], at[2]), z: at[2] }); };
    const tall = innerHeight > innerWidth;
    if (this.cine) { const c = this.cine, q = c.shots[Math.min(c.i, c.shots.length - 1)], k = ease(Math.min(1, c.t / q.dur)); set(mix(q.a, q.b, k), mix(q.la, q.lb, k), tall ? 74 : 52, true); return true; }
    if (this.talk) {
      // over your shoulder, them in the upper half of the picture, clear of the words
      const s = this.d.s(), n = this.view.at(this.talk.who), y = this.world.height(n.x, n.z), dx = s.pos.x - n.x, dz = s.pos.z - n.z, l = Math.hypot(dx, dz) || 1, fx = dx / l, fz = dz / l, drift = Math.min(1, this.talk.t / 14) * 0.35;
      for (const [side, back] of [[1, 1.25], [-1, 1.25], [1, 0.3], [-1, 0.3]]) {
        const x = s.pos.x + fx * back + fz * side * (0.85 + drift), z = s.pos.z + fz * back - fx * side * (0.85 + drift);
        if (this.world.height(x, z) > y + 1.3 && !(side === -1 && back < 1)) continue;
        set([x, y + 1.66, z], [n.x, y + (tall ? 1.12 : 1.14) * (CAST[this.talk.who].size || 1), n.z], tall ? 38 : 30, true); break;
      }
      return true;
    }
    return false;
  }

  // ---------- the card, the pointer ----------
  // where to head: this step's place, or whoever has the next piece of the story
  aim() {
    const { run, log } = this, p = this.d.s().pos, at = (id) => this.view.at(id);
    if (run) { const t = run.target(p, at, this.world); return t && ['trick', 'line', 'score', 'air'].includes(run.st.type) && inZone(this.world, run.st.zone, p) ? null : t; }
    const m = log.next(); return m ? at(this.away ? 'bev' : m.giver) : null;
  }
  hud(now = false) {
    this.hudT = 0.1; if (!this.on) return;
    const { run, log } = this, m = log.next(), c = el('stCard'); let k, html;
    if (run) {
      const st = run.st, left = run.left, pr = run.progress(this.d.fmt), lost = run.losing, back = st.flood && run.live ? Math.max(0, Math.round((this.d.s().pos.z - run.front) / 5) * 5) : null, tip = lost !== null ? `Too far back! ${Math.ceil(lost)}` : back !== null ? (back < 20 ? `It's right behind you! ${back} m` : `The river is ${back} m behind you`) : st.tip ? msg(st.tip, this.d.CTL) : st.note || '';
      const chips = st.list ? `<div class="chips">${st.list.map((g, i) => `<i class="${run.got.includes(i) ? 'ok' : ''}">${GROUP_LABEL[g] || g}</i>`).join('')}</div>` : '';
      html = `<small>${run.m.name}<span>${left != null ? this.d.clock(left).slice(0, -1) : st.list ? '' : pr}</span></small><b>${said(st.text)}${left != null && pr && !st.list ? ` <span style="color:var(--dim)">${pr}</span>` : ''}</b>${chips}${tip ? `<p>${tip}</p>` : ''}${left != null ? `<div class="tb${left < 10 ? ' low' : ''}"><i style="transform:scaleX(${(left / st.time).toFixed(3)})"></i></div>` : ''}`; k = run.m.id + run.i;
    } else if (m && this.away) { html = `<small>Next up<span>${log.percent(this.ch)}%</span></small><b>Take the 24 to ${TOWNS[townOf(m)].name}</b><p>Bev is waiting by the bus</p>`; k = 'over' + m.id; } else if (m) { html = `<small>${log.d.done['new-wheels'] ? 'Next up' : 'Story'}<span>${log.percent(this.ch)}%</span></small><b>${log.d.done['new-wheels'] ? `Find ${CAST[m.giver].name}` : `Skate over to ${CAST[m.giver].name}`}</b><p>${CAST[m.giver].role}</p>`; k = 'next' + m.id; } else {
      const j = this.jobsLeft, n = this.stickersLeft;
      html = `<small>Free roam<span>${log.percent(this.ch)}%</span></small><b>${j || n ? `${j} side jobs, ${n} stickers left` : 'You found everything'}</b><p>Open the map to pick one</p>`; k = 'free';
    }
    if (html !== this.html) { c.innerHTML = html; this.html = html; }
    if (k !== this.cardKey) { this.cardKey = k; c.classList.remove('flash'); void c.offsetWidth; c.classList.add('flash'); }
    if (now) { el('hMode').textContent = `Story · Chapter ${this.ch.number}`; if (this.place) el('hSpot').textContent = this.place; }
  }
  pointer() {
    const b = el('stPtr'), t = this.frozen || this.d.anyModal() ? null : this.aim(), p = this.d.s().pos;
    if (this.view) this.view.setTarget(t && !(this.run && ['gates', 'race', 'get', 'follow'].includes(this.run.st.type)) ? t : null);
    const far = t ? Math.hypot(t.x - p.x, t.z - p.z) : 0;
    if (!t || far < 5) { b.classList.add('hide'); return; }
    const q = this.d.scene.screenOf({ x: t.x, y: (t.y ?? this.world.height(t.x, t.z)) + 2.9, z: t.z }), now = performance.now(), w = innerWidth, h = innerHeight;
    if (!this.box || now - this.boxAt > 1000) { this.box = this.d.openBox(); this.boxAt = now; }
    const B = { l: this.box.l + 42, r: this.box.r - 42, t: this.box.t + 18, b: this.box.b - 18 };
    let e = edgeSpot(q.n, w, h, B), x, y, a;
    if (e) ({ x, y, angle: a } = e); else { x = Math.max(B.l, Math.min(B.r, q.x)); y = Math.max(B.t, Math.min(B.b, q.y)); a = Math.PI / 2; }
    b.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px) translate(-50%,-50%)`; b.children[0].style.transform = `rotate(${a.toFixed(2)}rad)`;
    const txt = `${far < 100 ? Math.round(far) : Math.round(far / 10) * 10} m`; if (b.children[1].textContent !== txt) b.children[1].textContent = txt;
    b.classList.remove('hide');
  }

  // ---------- the map ----------
  openMap() {
    if (this.frozen) return; this.note = ''; this.been.mark(this.d.s().pos.x, this.d.s().pos.z); el('stMap').classList.remove('hide'); this.drawMap(); this.side();
    // the letters may still be loading the first time
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (!el('stMap').classList.contains('hide')) this.drawMap(); });
  }
  drawMap() {
    const { log } = this, s = this.d.s(), t = this.aim();
    const { T } = this, MAP_R = T.half, streets = this.town.roads.filter((r) => !T.unnamed.includes(r.id)).map((r) => { const a = r.pts[0], b = r.pts[r.pts.length - 1], c = (v) => Math.max(-MAP_R, Math.min(MAP_R, v)), up = Math.abs(b.z - a.z) > Math.abs(b.x - a.x), ax = c(a.x), bx = c(b.x), az = c(a.z), bz = c(b.z), k = up ? 0.88 : 0.5; return { name: T.street(r), up, x: up ? a.x : ax + (bx - ax) * k, z: up ? az + (bz - az) * k : a.z }; });
    const mine = this.d.prog.d.pockets, pockets = (this.world.pockets || []).map((p) => ({ bounds: p.bounds, found: !!mine[p.id], own: mine[p.id] === 2 }));
    el('stMapC').setAttribute('aria-label', 'Map of ' + T.name);
    drawMap(el('stMapC'), { pockets, half: MAP_R, water: T.water, rivers: this.town.rivers, town: this.town, streets, stickers: BOOK.stickers, found: this.here === 'city' ? log.d.stickers : [], target: t, me: { x: s.pos.x, z: s.pos.z, yaw: s.yaw },
      places: this.spots.map((q) => ({ id: q.id, name: q.name, bounds: q.bounds, seen: log.d.seen.includes(q.id) })), been: this.been,
      people: Object.entries(CAST).filter(([id]) => this.view.at(id).here).map(([id, c]) => ({ ...this.view.at(id), name: c.name, color: c.color, mark: !this.run && this.markOf(id) })) });
  }
  side() {
    const { log, run, ch } = this, m = log.next(), row = (cls, dot, b, sp, btn) => `<div class="st-it ${cls}">${dot}<div><b>${b}</b><span>${sp}</span></div>${btn}</div>`, dot = (id) => `<i class="dot" style="background:${CAST[id].color}"></i>`;
    const out = [`<div class="st-row"><h2>Chapter ${ch.number}: ${ch.title}</h2><button class="btn go" data-close type="button">Skate</button></div><div class="st-pb"><i style="width:${log.percent(ch)}%"></i></div><p class="sum">${log.percent(ch)}% · missions ${ch.missions.filter((x) => log.has(x.id)).length}/${ch.missions.length} · stickers ${log.d.stickers.length}/${BOOK.stickers.length}</p>`];
    out.push(`<p class="sum${this.note ? ' note' : ''}" id="stNote" role="status">${this.note || 'Tap anywhere you\'ve been to go there. The dark parts you still have to skate to.'}</p>`);
    // going to somebody follows the same rule as the map: only where you've been
    const near = (id) => { const a = this.view.at(id); return this.been.has(a.x, a.z); };
    if (run) out.push(row('main', dot(run.m.giver), run.m.name, said(run.st.text), '<button class="btn" data-quit type="button">Drop it</button>'));
    else if (m && this.away) out.push(row('main', dot('bev'), `Take the 24 to ${TOWNS[townOf(m)].name}`, near('bev') ? 'Bev is waiting by the bus' : 'Skate over to Bev: follow the arrow', near('bev') ? '<button class="btn go" data-who="bev" type="button">Go</button>' : ''));
    else if (m) out.push(row('main', dot(m.giver), m.name, near(m.giver) ? `${CAST[m.giver].name} is waiting` : `Skate over to ${CAST[m.giver].name}: follow the arrow`, near(m.giver) ? `<button class="btn go" data-who="${m.giver}" type="button">Go</button>` : ''));
    // the 24, any time
    if (!run) for (const t of this.stops) if (!(this.away && t.id === townOf(m))) out.push(row('', dot('bev'), `The 24 to ${t.name}`, t.trip, near('bev') ? `<button class="btn" data-bus="${t.id}" type="button">Get on</button>` : '<span>Skate there first</span>'));
    // the jobs in this town first, and this chapter's before the others
    const first = (j) => 2 * (townOf(j) === this.here) + ch.jobs.includes(j); for (const j of log.jobs().sort((a, b) => first(b) - first(a))) { const md = log.medal(j.id); out.push(row('', `<i class="medal ${md || ''}" style="font-style:normal">${md ? MEDALS.indexOf(md) + 1 : '–'}</i>`, j.name, log.d.best[j.id] ? `Best ${this.d.clock(log.d.best[j.id])}` : `Side job from ${CAST[j.giver].name}`, run ? '' : townOf(j) !== this.here ? `<span>In ${TOWNS[townOf(j)].name}</span>` : near(j.giver) ? `<button class="btn" data-job="${j.id}" type="button">Go</button>` : '<span>Skate there first</span>')); }
    const locked = BOOK.jobs.length - log.jobs().length; if (locked) out.push(`<p class="sum">${locked} more side jobs open as the story goes on.</p>`);
    el('stSide').innerHTML = out.join('');
  }
  mapTap(e) {
    const MAP_R = this.T.half, r = el('stMapC').getBoundingClientRect(), z = Math.min(r.width, r.height), x = ((e.clientX - r.left - (r.width - z) / 2) / z) * MAP_R * 2 - MAP_R, y = ((e.clientY - r.top - (r.height - z) / 2) / z) * MAP_R * 2 - MAP_R;
    const s = this.d.s(), been = (a, b) => this.been.has(a, b), say = (n) => { this.note = n; this.side(); };
    if (Math.abs(x) > MAP_R || Math.abs(y) > MAP_R) return;
    if (!canJump(this.run)) return say('Not in the middle of this one. Finish it, or drop it first.');
    if (!been(x, y)) return say('You haven\'t been there yet. Skate over once and it\'s on your map for good.');
    const at = landing(this.world, x, y, { yaw: s.yaw, ok: been, avoid: this.d.cars() }); if (!at) return say('No room to stand there. Tap somewhere more open.');
    el('stMap').classList.add('hide'); this.armed = false; this.fade(() => { const walk = !!s.walk; this.put({ ...at, speed: 0 }); if (walk) startWalk(this.world, s); });
  }
  sideTap(e) {
    const b = e.target.closest('button'); if (!b || b.hasAttribute('data-close')) return; const shut = () => el('stMap').classList.add('hide'), go = (fn) => { shut(); this.fade(fn); };
    if (b.dataset.who) go(() => { this.armed = false; this.put(this.beside(b.dataset.who, null, 4.6)); });
    if (b.dataset.job) { const j = this.log.find(b.dataset.job); go(() => { this.put(this.beside(j.giver, null, 4)); this.chat(j.giver, [{ who: j.giver, text: j.ask }], () => this.start(j), j); }); }
    if (b.hasAttribute('data-bus')) go(() => { this.armed = false; this.put(this.beside('bev', null, 4.6)); this.board(b.dataset.bus); });
    if (b.hasAttribute('data-quit')) { shut(); this.quit(); }
  }
}
