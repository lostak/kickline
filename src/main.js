// Kickline: game shell (map, HUD, input, loop).
import { createWorld } from './world.js';
import { createSkater, step, emptyInput, placeSkater, forward } from './physics.js';
import { ComboTracker, scoreAir, scoreGrind, fmt } from './tricks.js';
import { dailyChallenge, checkGoals, shareText, streak, dayKey, SESSION_SECONDS } from './daily.js';
import { Scene3D } from './render.js';
import { Sound } from './sound.js';

const $ = (id) => document.getElementById(id);
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = {
  get(k, d) { try { const v = localStorage.getItem('kickline.' + k); return v ? { ...d, ...JSON.parse(v) } : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('kickline.' + k, JSON.stringify(v)); } catch { /* storage off */ } },
};

const settings = store.get('settings', { units: 'kmh', quality: matchMedia('(pointer:coarse)').matches ? 'medium' : 'high', steer: 1, fov: 72, left: false, beacons: true, sound: true });
const stats = store.get('stats', { best: {}, lines: {}, daily: {} });
const loadbar = $('loadbar');
loadbar.style.width = '35%';

const world = createWorld();
const scene = new Scene3D($('c'), world, settings);
loadbar.style.width = '90%';
const sound = new Sound();
const today = dayKey();
const daily = dailyChallenge(today, world.spots);
const isTouch = matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window;
document.body.classList.toggle('touch', isTouch);

const s = createSkater(world, world.spots[0].start);
const combo = new ComboTracker();
const g = {
  view: 'map', spot: null, mode: 'free', camMode: 0, camDir: { x: 0, z: 1 }, camPos: null,
  line: { next: 0, t: 0, running: false, done: false }, sessionT: 0, check: null,
  daily: null, mapT: { x: 10, z: -30, dist: 330 }, toastT: 0, liveGrind: null, time: 0,
};
const CAMS = ['Chase', 'Far', 'Filmer', 'First person'];

// ---------------- UI: map ----------------
function renderMapUI() {
  const st = streak(stats.daily, today);
  const prev = stats.daily[today];
  $('dailyCard').innerHTML = `
    <h2>Daily #${daily.number}</h2>
    <div class="meta">${esc(daily.spotName)} · ${SESSION_SECONDS} s session${st ? ` · ${st}-day streak` : ''}</div>
    <ul class="goals">${daily.goals.map((gl) => `<li class="${prev && prev.done[gl.id] ? 'ok' : ''}">${esc(gl.label)}</li>`).join('')}</ul>
    ${prev ? `<div class="meta" style="margin-top:-4px">Today's best: <b>${fmt(prev.score)}</b></div>` : ''}
    <button class="btn go" id="playDaily" style="width:100%">${prev ? 'Play again' : 'Play the daily'}</button>`;
  $('playDaily').onclick = () => start(daily.spotId, 'daily');
  $('spotList').innerHTML = world.spots.map((sp) => {
    const best = stats.best[sp.id], line = stats.lines[sp.id];
    const bits = [best ? `Best ${fmt(best)} pts` : '', line ? `Line ${clock(line)}` : ''].filter(Boolean).join(' · ');
    return `<button class="spot" data-id="${sp.id}"><h3>${esc(sp.name)}</h3><span class="k">${esc(sp.kind)}</span><p>${esc(sp.blurb)}</p>${bits ? `<div class="best">${bits}</div>` : ''}</button>`;
  }).join('');
  document.querySelectorAll('.spot').forEach((b) => {
    b.onclick = () => start(b.dataset.id, 'free');
    b.onmouseenter = () => { const sp = world.spot(b.dataset.id); g.mapGoal = { x: sp.center[0], z: sp.center[1] }; };
  });
  $('pins').innerHTML = world.spots.map((sp) => `<button class="pin ${sp.id === daily.spotId ? 'today' : ''}" data-id="${sp.id}"><span>${esc(sp.name)}${sp.id === daily.spotId ? ' · daily' : ''}</span></button>`).join('');
  document.querySelectorAll('.pin').forEach((b) => { b.onclick = () => start(b.dataset.id, 'free'); });
}

function showMap() {
  g.view = 'map';
  g.mode = 'free';
  $('map').classList.remove('hide'); $('hud').classList.add('hide'); $('touch').classList.add('hide');
  if (g.spot) { g.mapT.x = g.spot.center[0]; g.mapT.z = g.spot.center[1]; g.mapT.dist = 150; }
  saveBest();
  renderMapUI();
  setHash('');
  sound.idle();
}

function updateMapCamera(dt) {
  const m = g.mapT;
  if (g.mapGoal) { m.x += (g.mapGoal.x - m.x) * Math.min(1, dt * 2.5); m.z += (g.mapGoal.z - m.z) * Math.min(1, dt * 2.5); }
  g.mapSpin = (g.mapSpin || 0) + dt * 0.03;
  const cam = scene.camera;
  scene.scene.fog.near = 300; scene.scene.fog.far = 1500;
  const a = g.mapSpin;
  cam.position.set(m.x + Math.sin(a) * m.dist * 0.55, m.dist * 0.72, m.z + Math.cos(a) * m.dist * 0.55);
  cam.lookAt(m.x, 0, m.z);
  const shift = innerWidth > 760 ? 180 : 0;
  if (shift) cam.setViewOffset(innerWidth + shift * 2, innerHeight, shift * 2, 0, innerWidth, innerHeight); else cam.clearViewOffset();
  scene.followShadow({ x: m.x, y: 0, z: m.z });
  // pins
  const pins = document.querySelectorAll('.pin');
  const W = innerWidth, H = innerHeight;
  pins.forEach((p) => {
    const sp = world.spot(p.dataset.id);
    const v = scene.project(sp.center[0], 4, sp.center[1]);
    const off = v.behind || Math.abs(v.x) > 1.1 || Math.abs(v.y) > 1.1;
    p.style.display = off ? 'none' : '';
    p.style.left = ((v.x + 1) / 2) * W + 'px'; p.style.top = ((1 - v.y) / 2) * H + 'px';
  });
}

// map pointer: drag to pan, wheel to zoom, click to start
(() => {
  const c = $('c');
  let down = null;
  c.addEventListener('pointerdown', (e) => { if (g.view !== 'map') return; down = { x: e.clientX, y: e.clientY, mx: g.mapT.x, mz: g.mapT.z, moved: false }; c.setPointerCapture(e.pointerId); });
  c.addEventListener('pointermove', (e) => {
    if (!down || g.view !== 'map') return;
    const dx = e.clientX - down.x, dy = e.clientY - down.y;
    if (Math.hypot(dx, dy) > 6) down.moved = true;
    const k = g.mapT.dist / innerHeight * 1.4, a = g.mapSpin || 0;
    const ca = Math.cos(a), sa = Math.sin(a);
    g.mapGoal = null;
    g.mapT.x = down.mx - (dx * ca + dy * sa) * k;
    g.mapT.z = down.mz - (-dx * sa + dy * ca) * k;
    clampMap();
  });
  c.addEventListener('pointerup', (e) => {
    if (!down || g.view !== 'map') { down = null; return; }
    if (!down.moved) {
      const p = scene.pick((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
      if (p && Math.abs(p.x) < world.size - 5 && Math.abs(p.z) < world.size - 5) startAt(p);
    }
    down = null;
  });
  c.addEventListener('wheel', (e) => { if (g.view !== 'map') return; e.preventDefault(); g.mapT.dist = Math.max(50, Math.min(520, g.mapT.dist * (e.deltaY > 0 ? 1.12 : 0.89))); }, { passive: false });
})();
function clampMap() { const L = world.size; g.mapT.x = Math.max(-L, Math.min(L, g.mapT.x)); g.mapT.z = Math.max(-L, Math.min(L, g.mapT.z)); }

// ---------------- play ----------------
function enterPlay() {
  g.view = 'play';
  $('map').classList.add('hide'); $('hud').classList.remove('hide');
  $('touch').classList.toggle('hide', !isTouch);
  g.camPos = null; edges.length = 0;
  scene.camera.clearViewOffset();
  scene.scene.fog.near = 90; scene.scene.fog.far = 520;
  sound.wake(settings.sound);
}

function start(spotId, mode) {
  const sp = world.spot(spotId);
  saveBest();
  g.spot = sp; g.mode = mode;
  placeSkater(world, s, sp.start);
  g.camDir = { x: Math.sin(sp.start.yaw), z: Math.cos(sp.start.yaw) };
  combo.reset();
  g.line = { next: 0, t: 0, running: false, done: false };
  g.sessionT = 0; g.check = null;
  g.daily = mode === 'daily' ? { done: {}, t: SESSION_SECONDS, over: false } : null;
  scene.setGates(sp.id, mode === 'free' ? 0 : 999);
  $('hMode').textContent = mode === 'daily' ? `Daily #${daily.number}` : sp.kind;
  $('hSpot').textContent = sp.name;
  $('dgoals').classList.toggle('hide', mode !== 'daily');
  renderGoals();
  $('feed').innerHTML = '';
  enterPlay();
  setHash(mode === 'daily' ? 'daily' : sp.id);
  toast(mode === 'daily' ? `${SESSION_SECONDS} seconds. Go.` : sp.gates.length ? 'Run the line: hit the beacons' : 'Session on', 'good');
}

function startAt(p) {
  saveBest();
  g.spot = world.spotAt(p.x, p.z);
  g.mode = 'free';
  placeSkater(world, s, { x: p.x, z: p.z, yaw: Math.PI, speed: 0 });
  g.camDir = { x: 0, z: -1 };
  combo.reset();
  g.line = { next: 999, t: 0, running: false, done: true };
  g.daily = null; g.sessionT = 0;
  scene.setGates(g.spot ? g.spot.id : '', 999);
  $('hMode').textContent = 'Free roam';
  $('hSpot').textContent = g.spot ? g.spot.name : 'The streets';
  $('dgoals').classList.add('hide');
  enterPlay();
}

function restart() { if (g.spot && g.mode) start(g.spot.id, g.mode); }

function saveBest() {
  if (!g.spot || g.mode === 'daily') return;
  combo.bank();
  if (combo.score > (stats.best[g.spot.id] || 0)) { stats.best[g.spot.id] = combo.score; store.set('stats', stats); }
}

function renderGoals() {
  if (!g.daily) return;
  $('dgoals').innerHTML = daily.goals.map((gl) => `<li class="${g.daily.done[gl.id] ? 'ok' : ''}">${esc(gl.label)}</li>`).join('');
}

function endDaily() {
  const d = g.daily; if (!d || d.over) return;
  d.over = true;
  combo.bank();
  checkGoals(daily, d.done, null, combo.score);
  const prev = stats.daily[today];
  const merged = { score: Math.max(combo.score, prev ? prev.score : 0), done: { ...(prev ? prev.done : {}), ...d.done } };
  stats.daily[today] = merged; store.set('stats', stats);
  const st = streak(stats.daily, today);
  $('rTitle').textContent = `Daily #${daily.number} · ${daily.spotName}`;
  $('rScore').textContent = fmt(combo.score);
  $('rBody').innerHTML = `<ul class="goals">${daily.goals.map((gl) => `<li class="${d.done[gl.id] ? 'ok' : ''}">${esc(gl.label)}</li>`).join('')}</ul>
    <p style="color:var(--dim);margin:0 0 10px">${combo.bestCombo ? `Best combo: ${esc(combo.bestCombo.label)} (${fmt(combo.bestCombo.value)})` : 'No combos landed this time.'}${prev && prev.score > combo.score ? ` · Today's best stays ${fmt(prev.score)}` : ''}</p>`;
  $('rShare').textContent = shareText(daily, { score: combo.score, done: d.done, bestCombo: combo.bestCombo, streak: st });
  open('result');
}

// ---------------- events → score ----------------
function handle(evs) {
  for (const ev of evs) {
    if (ev.type === 'pop') sound.pop();
    if (ev.type === 'land') { sound.land(ev.impact); addTrick(scoreAir(ev.air, ev.height)); }
    if (ev.type === 'grindStart') {
      if (ev.air && (ev.air.popped || ev.air.flips.length)) addTrick(scoreAir({ ...ev.air, t: 0 }, ev.height));
      g.liveGrind = ev.name; sound.grind(true);
    }
    if (ev.type === 'grindEnd') { sound.grind(false); g.liveGrind = null; if (ev.clean) addTrick(scoreGrind(ev.name, ev.time)); }
    if (ev.type === 'bail') {
      sound.bail();
      const lost = combo.bail();
      toast(`Bail · ${ev.reason}${lost && lost.value ? ` · −${fmt(lost.value)}` : ''}`, 'bad');
      if (navigator.vibrate) try { navigator.vibrate(60); } catch { /* not allowed */ }
    }
  }
}

function addTrick(t) {
  if (!t) return;
  const added = combo.add(t);
  if (g.daily && !g.daily.over && checkGoals(daily, g.daily.done, { kind: 'trick', name: t.name }, combo.score).length) { renderGoals(); toast('Goal done', 'good'); sound.goal(); }
  return added;
}

function banked(res) {
  if (!res) return;
  sound.bank();
  const f = $('feed');
  f.insertAdjacentHTML('afterbegin', `<div><b>+${fmt(res.value)}</b> ${esc(res.label)}${res.mult > 1 ? ` ×${res.mult}` : ''}</div>`);
  while (f.children.length > 4) f.lastChild.remove();
  if (g.daily && !g.daily.over && checkGoals(daily, g.daily.done, { kind: 'bank', count: res.count }, combo.score).length) { renderGoals(); toast('Goal done', 'good'); sound.goal(); }
  if (res.mult >= 3) toast(`+${fmt(res.value)}`, 'good');
}

// ---------------- lines ----------------
function updateLine(dt) {
  const sp = g.spot, L = g.line;
  if (g.mode !== 'free' || !sp || !sp.gates.length || L.done) return;
  if (!L.running && Math.hypot(s.vel.x, s.vel.z) > 1.5) L.running = true;
  if (L.running) L.t += dt;
  const gt = sp.gates[L.next];
  const gy = gt[2] !== undefined ? gt[2] : world.height(gt[0], gt[1]) + 1.6;
  if (Math.hypot(s.pos.x - gt[0], s.pos.z - gt[1]) < 2.8 && Math.abs(s.pos.y + 1 - gy) < 4) {
    L.next++;
    sound.gate();
    scene.setGates(sp.id, L.next);
    if (L.next >= sp.gates.length) {
      L.done = true;
      const best = stats.lines[sp.id];
      if (!best || L.t < best) { stats.lines[sp.id] = L.t; store.set('stats', stats); }
      toast(`Line done ${clock(L.t)}${!best || L.t < best ? ' · new best' : ` · best ${clock(best)}`}`, 'good');
      sound.goal();
    }
  }
}

// ---------------- input ----------------
const keys = new Set();
const edges = [];
const tState = { steer: 0, push: false, brake: false, ollie: false, grab: false };
addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
  const map = trickKeys();
  if (!e.repeat) {
    if (map[e.code] && map[e.code] !== 'grab') edges.push(map[e.code]);
    const k = e.code;
    if (k === 'KeyH') toggle('help');
    if (g.view === 'play' && !anyModal()) {
      if (k === 'KeyM' || k === 'Escape') showMap();
      if (k === 'KeyR') restart();
      if (k === 'KeyK') mark();
      if (k === 'KeyL') goBack();
      if (k === 'KeyC') cycleCam();
      if (k === 'KeyP') photo();
    } else if (k === 'Escape') closeAll();
  }
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code) && g.view === 'play') e.preventDefault();
  keys.add(e.code);
  sound.wake(settings.sound);
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => keys.clear());

function rideKeys() { return settings.left ? { l: 'KeyA', r: 'KeyD', u: 'KeyW', d: 'KeyS' } : { l: 'ArrowLeft', r: 'ArrowRight', u: 'ArrowUp', d: 'ArrowDown' }; }
function trickKeys() { return settings.left ? { ArrowUp: 'kick', ArrowRight: 'heel', ArrowLeft: 'shove', ArrowDown: 'grab' } : { KeyW: 'kick', KeyD: 'heel', KeyA: 'shove', KeyS: 'grab' }; }

let prevPad = {};
function readInput() {
  const r = rideKeys(), tk = trickKeys();
  const inp = emptyInput();
  inp.steer = (keys.has(r.r) ? 1 : 0) - (keys.has(r.l) ? 1 : 0);
  inp.push = keys.has(r.u); inp.brake = keys.has(r.d);
  inp.ollie = keys.has('Space');
  inp.grab = [...keys].some((k) => tk[k] === 'grab');
  // touch
  if (tState.steer) inp.steer = tState.steer;
  inp.push = inp.push || tState.push; inp.brake = inp.brake || tState.brake;
  inp.ollie = inp.ollie || tState.ollie; inp.grab = inp.grab || tState.grab;
  // gamepad
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  const p = pads && [...pads].find(Boolean);
  if (p) {
    const ax = p.axes[0] || 0, b = (i) => p.buttons[i] && p.buttons[i].pressed;
    if (Math.abs(ax) > 0.15) inp.steer = ax;
    inp.push = inp.push || b(5) || (p.axes[1] || 0) < -0.5; inp.brake = inp.brake || (p.axes[1] || 0) > 0.5;
    inp.ollie = inp.ollie || b(0); inp.grab = inp.grab || b(7);
    [[2, 'kick'], [1, 'heel'], [3, 'shove']].forEach(([i, k]) => { if (b(i) && !prevPad[i]) edges.push(k); prevPad[i] = b(i); });
  }
  inp.steer *= settings.steer;
  inp.flip = edges.shift() || null;
  if (edges.length > 2) edges.length = 0;
  return inp;
}

// touch controls
(() => {
  const stick = $('stick'), knob = $('knob');
  let id = null;
  const move = (e) => {
    const r = stick.getBoundingClientRect();
    let dx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2), dy = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
    const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; }
    knob.style.transform = `translate(${dx * r.width * 0.3}px,${dy * r.width * 0.3}px)`;
    tState.steer = Math.abs(dx) > 0.15 ? dx : 0;
    tState.push = dy < -0.35; tState.brake = dy > 0.45;
  };
  stick.addEventListener('pointerdown', (e) => { id = e.pointerId; stick.setPointerCapture(id); move(e); sound.wake(settings.sound); });
  stick.addEventListener('pointermove', (e) => { if (e.pointerId === id) move(e); });
  const end = (e) => { if (e.pointerId !== id) return; id = null; knob.style.transform = ''; tState.steer = 0; tState.push = tState.brake = false; };
  stick.addEventListener('pointerup', end); stick.addEventListener('pointercancel', end);
  document.querySelectorAll('#tbtns button').forEach((b) => {
    const k = b.dataset.k;
    const on = (e) => { e.preventDefault(); b.classList.add('on'); if (k === 'ollie') tState.ollie = true; else if (k === 'grab') tState.grab = true; else edges.push(k); sound.wake(settings.sound); };
    const off = () => { b.classList.remove('on'); if (k === 'ollie') tState.ollie = false; if (k === 'grab') tState.grab = false; };
    b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('pointerleave', off);
    b.addEventListener('contextmenu', (e) => e.preventDefault());
  });
})();

// ---------------- tools ----------------
function mark() { if (!s.grounded || s.bail > 0) return toast('Mark on the ground', 'bad'); g.check = { x: s.pos.x, z: s.pos.z, yaw: s.yaw, speed: 0 }; toast('Checkpoint marked', 'good'); }
function goBack() {
  const at = g.check || (g.spot ? g.spot.start : { x: s.pos.x, z: s.pos.z, yaw: s.yaw });
  combo.bail(); placeSkater(world, s, { ...at, speed: g.check ? 0 : at.speed }); g.camPos = null;
}
function cycleCam() { g.camMode = (g.camMode + 1) % CAMS.length; toast(CAMS[g.camMode] + ' camera'); }
function photo() { try { $('photoImg').src = scene.snapshot(); open('photo'); } catch { toast('Photo failed', 'bad'); } }
async function copy(text, btn) {
  try { await navigator.clipboard.writeText(text); btn.textContent = 'Copied'; }
  catch { btn.textContent = 'Copy blocked'; }
  setTimeout(() => { btn.textContent = btn.dataset.label || 'Copy'; }, 1600);
}
$('tMap').onclick = showMap; $('tRestart').onclick = restart; $('tMark').onclick = mark; $('tBack').onclick = goBack;
$('tCam').onclick = cycleCam; $('tPhoto').onclick = photo; $('tHelp').onclick = () => open('help');
$('tLink').onclick = (e) => { const b = e.currentTarget; b.dataset.label = 'Link'; copy(location.href.split('#')[0] + '#' + (g.spot ? g.spot.id : ''), b); };
$('mHelp').onclick = () => open('help'); $('mSet').onclick = () => open('settings');
$('rCopy').onclick = (e) => { e.currentTarget.dataset.label = 'Copy result'; copy($('rShare').textContent, e.currentTarget); };
$('rAgain').onclick = () => { closeAll(); start(daily.spotId, 'daily'); };
$('rMap').onclick = () => { closeAll(); showMap(); };

// ---------------- modals ----------------
function open(id) { $(id).classList.remove('hide'); const b = $(id).querySelector('button'); if (b) b.focus(); }
function closeAll() { document.querySelectorAll('.modal').forEach((m) => m.classList.add('hide')); }
function toggle(id) { $(id).classList.contains('hide') ? open(id) : closeAll(); }
function anyModal() { return [...document.querySelectorAll('.modal')].some((m) => !m.classList.contains('hide')); }
document.querySelectorAll('.modal').forEach((m) => m.addEventListener('click', (e) => { if (e.target === m || e.target.hasAttribute('data-close')) { m.classList.add('hide'); if (m.id === 'result') showMap(); } }));

function renderKeys() {
  const r = settings.left ? ['W', 'S', 'A / D'] : ['↑', '↓', '← / →'];
  const t = settings.left ? ['↑', '→', '←', '↓'] : ['W', 'D', 'A', 'S'];
  const rows = [[r[0], 'Push'], [r[1], 'Brake'], [r[2], 'Steer on the ground, spin in the air, balance on rails'], ['Space', 'Hold to crouch, release to ollie (also jumps off rails)'],
    [t[0], 'Kickflip'], [t[1], 'Heelflip'], [t[2], 'Shove-it'], [t[3], 'Hold to grab'],
    ['R', 'Restart the run'], ['K / L', 'Mark a checkpoint / return to it'], ['C', 'Change camera'], ['P', 'Photo'], ['M', 'Map'], ['H', 'This help']];
  $('keyList').innerHTML = rows.map(([k, v]) => `<kbd>${k}</kbd><span>${v}</span>`).join('');
}

function bindSettings() {
  const f = { sUnits: 'units', sQuality: 'quality', sSteer: 'steer', sFov: 'fov', sLeft: 'left', sBeacons: 'beacons', sSound: 'sound' };
  for (const [id, key] of Object.entries(f)) {
    const el = $(id);
    if (el.type === 'checkbox') el.checked = settings[key]; else el.value = settings[key];
    el.addEventListener('input', () => {
      settings[key] = el.type === 'checkbox' ? el.checked : el.type === 'range' ? Number(el.value) : el.value;
      store.set('settings', settings);
      scene.applySettings(settings);
      renderKeys();
      sound.enabled(settings.sound);
    });
  }
}

// ---------------- HUD ----------------
let toastTimer = 0;
function toast(msg, cls = '') {
  const t = $('toast'); t.textContent = msg; t.className = cls; t.style.opacity = 1;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.style.opacity = 0; }, 1500);
}
function clock(t) { const m = Math.floor(t / 60), sec = t - m * 60; return `${m}:${sec.toFixed(2).padStart(5, '0')}`; }

function updateHUD() {
  $('score').textContent = fmt(combo.score);
  const v = Math.hypot(s.vel.x, s.vel.y, s.vel.z) * (settings.units === 'mph' ? 2.237 : 3.6);
  $('speed').textContent = `${Math.round(v)} ${settings.units === 'mph' ? 'mph' : 'km/h'} · ${CAMS[g.camMode]}`;
  const sp = g.spot;
  let timer = '', prog = 0, showC = true;
  if (g.daily) { timer = clock(Math.max(0, g.daily.t)); prog = 1 - g.daily.t / SESSION_SECONDS; }
  else if (sp && sp.gates.length && !g.line.done) { timer = clock(g.line.t); prog = g.line.next / sp.gates.length; }
  else if (sp && sp.gates.length && g.line.done && g.line.next !== 999) { timer = clock(g.line.t); prog = 1; }
  else { timer = clock(g.sessionT); prog = 0; showC = !!sp; }
  $('hCenter').classList.toggle('hide', !showC);
  $('timer').textContent = timer;
  $('prog').style.width = (prog * 100).toFixed(1) + '%';
  let lbl = combo.label, val = combo.tricks.length ? `${fmt(combo.base)} × ${combo.mult}` : '';
  if (g.liveGrind) { lbl = (lbl ? lbl + ' + ' : '') + g.liveGrind; val = val || ' '; }
  else if (s.air && s.flip) lbl = (lbl ? lbl + ' + ' : '') + '…';
  $('cLbl').textContent = lbl; $('cVal').textContent = val;
  $('bal').classList.toggle('hide', !s.grind);
  if (s.grind) $('bal').firstElementChild.style.left = (50 + Math.max(-1, Math.min(1, s.grind.bal)) * 50) + '%';
  $('charge').classList.toggle('hide', !(s.grounded && s.charge > 0));
  $('charge').firstElementChild.style.width = (s.charge * 100) + '%';
}

// ---------------- camera ----------------
function updatePlayCamera(dt) {
  const cam = scene.camera;
  const hv = Math.hypot(s.vel.x, s.vel.z);
  let tx, tz;
  if (hv > 2 && !(s.air && s.air.vert)) { tx = s.vel.x / hv; tz = s.vel.z / hv; }
  else { const f = forward(s.yaw); const d = s.switchStance ? -1 : 1; tx = f.x * d; tz = f.z * d; if (s.air && s.air.vert) { tx = g.camDir.x; tz = g.camDir.z; } }
  const k = Math.min(1, dt * (s.grounded ? 3.2 : 1.2));
  g.camDir.x += (tx - g.camDir.x) * k; g.camDir.z += (tz - g.camDir.z) * k;
  const l = Math.hypot(g.camDir.x, g.camDir.z) || 1; g.camDir.x /= l; g.camDir.z /= l;
  const mode = g.camMode;
  const dist = [4.6, 9, 3.2, 0][mode], hgt = [2.1, 4.2, 0.55, 1.55][mode];
  const want = mode === 3
    ? { x: s.pos.x + g.camDir.x * 0.2, y: s.pos.y + hgt, z: s.pos.z + g.camDir.z * 0.2 }
    : mode === 2
      ? { x: s.pos.x - g.camDir.x * dist + g.camDir.z * 2.2, y: s.pos.y + hgt, z: s.pos.z - g.camDir.z * dist - g.camDir.x * 2.2 }
      : { x: s.pos.x - g.camDir.x * dist, y: s.pos.y + hgt, z: s.pos.z - g.camDir.z * dist };
  const hc = world.height(want.x, want.z);
  if (mode !== 3) want.y = Math.max(want.y, hc + (hc > s.pos.y + 0.5 ? 2.2 : 0.4));
  if (!g.camPos) g.camPos = { ...want };
  const c = Math.min(1, dt * (mode === 3 ? 30 : 8));
  g.camPos.x += (want.x - g.camPos.x) * c; g.camPos.y += (want.y - g.camPos.y) * Math.min(1, dt * 5); g.camPos.z += (want.z - g.camPos.z) * c;
  cam.position.set(g.camPos.x, g.camPos.y, g.camPos.z);
  if (mode === 3) cam.lookAt(s.pos.x + g.camDir.x * 6, s.pos.y + 1.1, s.pos.z + g.camDir.z * 6);
  else cam.lookAt(s.pos.x + g.camDir.x * 1.5, s.pos.y + 0.9, s.pos.z + g.camDir.z * 1.5);
  scene.skater.root.visible = mode !== 3;
  scene.followShadow(s.pos);
}

// ---------------- hash ----------------
function setHash(h) { try { history.replaceState(null, '', h ? '#' + h : location.pathname + location.search); } catch { /* sandboxed */ } }
function fromHash() {
  const h = location.hash.slice(1);
  if (h === 'daily') return start(daily.spotId, 'daily');
  if (world.spot(h)) return start(h, 'free');
}
addEventListener('hashchange', fromHash);

// ---------------- loop ----------------
function resize() { scene.resize(innerWidth, innerHeight); }
addEventListener('resize', resize);
resize();

const DT = 1 / 120;
let acc = 0, last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  g.time += dt;
  if (g.view === 'map') updateMapCamera(dt);
  else if (!anyModal()) {
    acc += dt;
    const inp = readInput();
    while (acc >= DT) {
      handle(step(world, s, inp, DT));
      inp.flip = null;
      acc -= DT;
    }
    banked(combo.tick(dt, s.grounded && !s.grind && s.bail <= 0));
    updateLine(dt);
    g.sessionT += dt;
    if (g.daily && !g.daily.over) {
      g.daily.t -= dt;
      if (checkGoals(daily, g.daily.done, null, combo.score).length) { renderGoals(); toast('Goal done', 'good'); }
      if (g.daily.t <= 0) endDaily();
    }
    if (g.spot && g.mode === 'free' && combo.score > (stats.best[g.spot.id] || 0) && Math.floor(g.time) % 5 === 0) { stats.best[g.spot.id] = combo.score; }
    sound.roll(s.grounded && !s.grind && s.bail <= 0 ? Math.hypot(s.vel.x, s.vel.z) : 0);
    updatePlayCamera(dt);
    updateHUD();
  } else acc = 0;
  scene.updateSkater(s, dt);
  scene.pulse(g.time);
  scene.render();
  requestAnimationFrame(frame);
}

renderKeys();
bindSettings();
renderMapUI();
$('load').remove();
$('map').classList.remove('hide');
fromHash();
requestAnimationFrame(frame);
if (!store.get('seen', { v: false }).v) { open('help'); store.set('seen', { v: true }); }
window.__kickline = { world, s, g, combo, start, scene };
