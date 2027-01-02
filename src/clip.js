// A replay as a video you can keep and send: which format this device can write, how big, what is written over the
// picture and when, and what a replay sounds like. Pure (tests/clip.accuracy.test.js); clipper.js does the recording.
import { fmt } from './tricks.js';

// Best first. MP4 with H.264 and AAC opens in every phone's gallery and every chat; WebM is what is left.
export const TYPES = ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/mp4;codecs=avc1.42E01F,opus', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
export function clipType(ok) { for (const t of TYPES) { try { if (ok(t)) return t; } catch { /* never heard of it */ } } return null; }
export const endingOf = (type) => (/jpe?g/.test(type) ? 'jpg' : /mp4/.test(type) ? 'mp4' : 'webm');
export const FPS = 30, LONGEST = 1280;            // px on the long side
// The game's picture, at most LONGEST long; whole macroblock pairs, because encoders want even sides.
export function clipSize(w, h, max = LONGEST) { const k = Math.min(1, max / Math.max(w, h)), even = (v) => Math.max(2, Math.round((v * k) / 2) * 2); return { w: even(w), h: even(h) }; }
export const clipBits = (w, h) => Math.round(Math.max(2.5e6, Math.min(9e6, w * h * FPS * 0.22)));
export function clipName(place, type, d = new Date()) {
  const p = (v) => String(v).padStart(2, '0'), at = String(place || '').split(',')[0].normalize('NFD').replace(/[^\w\s-]/g, '').trim().toLowerCase().replace(/[\s_]+/g, '-').slice(0, 30);
  return `kickline${at ? '-' + at : ''}-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}.${endingOf(type)}`;
}

// ---- what is written over it
export const HOLD = 1.6;                          // s the total stays up
// What happened while you skated, on the game's own clock: a trick, a combo banked, a fall.
export class CallSheet {
  constructor(keep = 60) { this.keep = keep; this.c = []; }
  push(t, e) { this.c.push({ t, ...e }); while (this.c.length && t - this.c[0].t > this.keep) this.c.shift(); }
  clear() { this.c.length = 0; }
  // however a combo is lost (a fall, the water, being put somewhere else), its names are gone from here too
  follow(combo, clock) { for (const k of ['bail', 'reset']) { const was = combo[k].bind(combo); combo[k] = () => { this.push(clock(), { bail: true }); return was(); }; } }
  // the line you are in: { names, t: its first trick }, or null
  line() { let names = [], t = 0; for (const e of this.c) { if (e.bail || e.bank) names = []; else { if (!names.length) t = e.t; names.push(e.name); } } return names.length ? { names, t } : null; }
  // `end`: where the clip stops; with no time left for the bank to come, the line counts as done.
  // What to show at time t: { names (oldest first), text, new: s since the last change, done: the total, once banked }.
  at(t, end = Infinity) {
    let names = [], base = 0, last = null, bank = null;
    for (const e of this.c) {
      if (e.t > t + 1e-6) break;
      if (e.bail) { names = []; base = 0; bank = null; last = null; continue; }
      if (e.bank) { bank = { t: e.t, value: e.bank, names }; names = []; base = 0; last = null; continue; }
      names = [...names, e.name]; base += e.points; last = e.t; bank = null;
    }
    if (names.length && t - last > 0.7 && end - last < 2.4 && !this.c.some((e) => e.t > last && e.t <= end)) { bank = { t: last + 0.7, value: base * names.length, names }; names = []; return { names: bank.names, value: bank.value, text: fmt(bank.value), fresh: t - bank.t, done: true, fade: 1 }; }
    if (names.length) return { names, value: base * names.length, text: names.length > 1 ? `${fmt(base)} × ${names.length}` : fmt(base), fresh: t - last, done: false, fade: 1 };
    if (bank && t - bank.t < HOLD) return { names: bank.names, value: bank.value, text: fmt(bank.value), fresh: t - bank.t, done: true, fade: Math.min(1, (HOLD - (t - bank.t)) / 0.35) };
    return null;
  }
}
// The names on at most two lines of `width`, the newest ones kept whole; measure(text) → px.
export function fitNames(names, measure, width) {
  const lines = ['']; let i = names.length - 1;
  for (; i >= 0; i--) { const s = names[i] + (i === names.length - 1 ? '' : ' + '), l = lines[0]; if (measure(s + l) <= width || !l) lines[0] = s + l; else if (lines.length === 1) lines.unshift(s); else break; }
  if (i >= 0) lines[0] = '… ' + lines[0];
  return lines;
}

// ---- what it sounds like: the difference between two of its frames
const rail = (f) => (f.grind ? (/^Coping/.test(f.grind.name) ? 'coping' : f.grind.kind === 'slide' ? 'ledge' : 'rail') : null);
export function clipSounds(a, b) {
  const out = []; if (!a || !b) return out; const down = (f) => f.grounded && !f.grind, name = (f) => (f.flip && f.flip.spec ? f.flip.spec.name : null);
  if (down(a) && !b.grounded && !b.grind && b.vel.y > 1.5 && !b.walk) out.push(['pop']);
  if (!a.grounded && !a.grind && down(b) && !(b.bail > 0)) out.push(['land', Math.max(1, -a.vel.y)]);
  if (name(a) && !name(b) && !(b.bail > 0)) out.push(['flick']);
  if (!a.grind && b.grind) out.push(['clack'], ['grind', true, rail(b)]); else if (a.grind && !b.grind) out.push(['grind', false]);
  if (!!a.powerslide !== !!b.powerslide) out.push(['scrape', !!b.powerslide]);
  if (a.manual && b.manual && a.manual.name !== b.manual.name) out.push(['clack']);
  if (!(a.bail > 0) && b.bail > 0) out.push(['bail']);
  return out;
}
