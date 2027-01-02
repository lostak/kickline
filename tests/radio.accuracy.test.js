// Kickline Radio (src/radio): every instrument in tune, as long as its note and never too loud; songs that keep to their key,
// their chords and their beat; all stations about as loud as each other; and the same song on the air for everybody.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as D from '../src/radio/dsp.js';
import { STATIONS, airAt, onAir, song, songHead } from '../src/radio/compose.js';
import { KITS, LAYERS, Mixer } from '../src/radio/mix.js';
import { PIECE, Press } from '../src/radio/press.js';
import { FOLLOW, follow } from '../src/radio/radio.js';

const { RATE, hz } = D, near = (a, b, e, m) => assert.ok(Math.abs(a - b) <= e, `${m || ''} ${a} is not ${b}`), rms = (o, a = 0, b = o.length) => { let e = 0; for (let i = a; i < b; i++) e += o[i] * o[i]; return Math.sqrt(e / (b - a)); }, top = (o) => o.reduce((m, v) => Math.max(m, Math.abs(v)), 0), db = (v) => 20 * Math.log10(v + 1e-9);
// how much of a tone of f Hz is in it
const has = (o, f, a, b) => { let x = 0, y = 0; for (let i = a; i < b; i++) { const w = 0.5 - 0.5 * Math.cos((Math.PI * 2 * (i - a)) / (b - a)), p = (Math.PI * 2 * f * i) / RATE; x += o[i] * w * Math.cos(p); y += o[i] * w * Math.sin(p); } return Math.hypot(x, y); };
const cents = (o, f, from = 0.08, to = 0.75) => { let best = 0, at = 0; for (let c = -60; c <= 60; c += 2) { const v = has(o, f * 2 ** (c / 1200), Math.round(from * RATE), Math.round(to * RATE)); if (v > best) { best = v; at = c; } } return at; };

test('in tune: every instrument with notes, over the range it plays', () => {
  const plays = { keys: [(f, d) => D.keys(f, d), 53, 62, 74], vibes: [(f, d) => D.vibes(f, d), 69, 78, 86], bass: [(f, d) => D.bass(f, d), 36, 43, 50], pickBass: [(f, d) => D.pickBass(f, d), 28, 35, 42], synth: [(f, d) => D.synth(f, d, { voices: 1 }), 33, 57, 81], wide: [(f, d) => D.synth(f, d, { voices: 3, apart: 0.004 }), 45, 64], guitar: [(f, d) => D.guitar([f, f * 2], d), 40, 47, 54] };
  for (const [name, [make, ...at]] of Object.entries(plays)) for (const m of at) { const o = make(hz(m), 0.9); near(cents(o, hz(m)), 0, 6, `${name} ${m}, cents:`); }
});
test('every sound: no click at its ends, nothing but numbers, over when its note is', () => {
  for (const [id, kit] of Object.entries(KITS)) for (const [name, q] of Object.entries(kit)) { if (!q.make) continue; const c = [hz(45), hz(52), hz(57)], got = q.hit ? q.make() : q.make(hz(50), 0.4, c), sides = Array.isArray(got) ? got : [got]; for (const o of sides) { assert.ok(o.every(Number.isFinite), `${id} ${name}`); assert.ok(top(o) > 0.15 && top(o) < 2.6, `${id} ${name}: ${top(o)}`); assert.ok(Math.abs(o[0]) < 0.06 && Math.abs(o.at(-1)) < 0.02, `${id} ${name}: ends ${o[0]} ${o.at(-1)}`); let dc = 0; for (const v of o) dc += v; assert.ok(Math.abs(dc / o.length) < 0.06, `${id} ${name}: leans ${dc / o.length}`); assert.ok(o.length / RATE < 6.5); assert.ok(rms(o, Math.floor(o.length * 0.97)) < rms(o) * 0.5 + 1e-4, `${id} ${name}: dies away`); } }
});
const SCALE = { curb: [0, 2, 4, 5, 7, 9, 11], garage: [0, 2, 4, 5, 7, 9, 11], nightbus: [0, 2, 3, 5, 7, 8, 10], jungle: [0, 2, 3, 5, 7, 8, 10] }, TUNES = ['vibes', 'lead', 'neon', 'bell'], LOW = ['bass', 'pick', 'sawbass', 'reese'];
test('the songs: the tune in its key, the bass on the chord at the start of a bar, everything within the song, all of it known to the kit', () => {
  for (const S of STATIONS) for (let n = 0; n < 25; n++) {
    const q = song(S.id, n), h = songHead(S.id, n); assert.equal(q.long, h.long); assert.ok(q.bpm >= S.bpm[0] && q.bpm <= S.bpm[1]); assert.equal(q.parts.reduce((k, p) => k + p.bars, 0), q.bars); assert.ok(q.long > 100 && q.long < 190, `${S.id} ${q.long}`); let t = 0;
    for (const e of q.notes) { assert.ok(e.t >= t - 1e-9, 'in order'); t = e.t; assert.ok(KITS[S.id][e.i] && KITS[S.id][e.i].make, `${S.id}: ${e.i}`); assert.ok(e.t < q.bars * q.bar && e.v > 0 && e.v <= 1 && e.d > 0); if (e.m !== null) assert.ok(Number.isInteger(e.m) && e.m >= 24 && e.m <= 96, `${e.i} ${e.m}`); if (TUNES.includes(e.i)) { const s = ((e.m - q.key) % 12 + 12) % 12; assert.ok(SCALE[S.id].includes(s) || q.notes.some((k) => k.i === 'keys' && Math.floor(k.t / q.bar) === Math.floor(e.t / q.bar) && (k.m - e.m) % 12 === 0), `${S.id} ${n}: ${e.i} plays ${s}`); } }
    // the lowest note on the first beat is the root of its chord
    for (let b = 0; b < q.bars; b++) { const at = q.notes.filter((e) => Math.abs(e.t - b * q.bar) < 0.03), low = at.find((e) => LOW.includes(e.i)), ch = at.find((e) => e.c); if (low && ch && S.id !== 'curb') assert.equal(((low.m - ch.m) % 12 + 12) % 12, 0, `${S.id} ${n} bar ${b}`); }
    // the snare on two and four where the whole band plays
    const B = q.parts.find((p) => p.name === 'B'), hits = q.notes.filter((e) => e.i === 'snare' && e.v > 0.6 && e.t >= (B.bar + 1) * q.bar - 0.01 && e.t < (B.bar + 2) * q.bar - 0.05).map((e) => Math.round(((e.t / q.bar) % 1) * 16)); assert.ok(hits.includes(4) && hits.some((s) => s === 12 || (S.id === 'jungle' && s > 12)), `${S.id} ${n}: ${hits}`);
  }
});
test('no two songs alike, and each the same whenever it is played', () => {
  for (const S of STATIONS) { const a = JSON.stringify(song(S.id, 5)); assert.equal(a, JSON.stringify(song(S.id, 5))); assert.notEqual(a, JSON.stringify(song(S.id, 6))); const T = new Set(Array.from({ length: 60 }, (_, n) => songHead(S.id, n).title)); assert.ok(T.size > 30, `${S.id}: ${T.size} titles`); }
});
test('the air: everybody hears the same song at the same place, one follows the other, and a new day brings others', () => {
  const now = 1798800000 + 40000; for (const S of STATIONS) { const a = onAir(S.id, now), b = onAir(S.id, now + 10); assert.ok(a.into >= 0 && a.into < a.long); if (b.n === a.n) near(b.into - a.into, 10, 1e-6); const c = onAir(S.id, now + a.long - a.into + 0.5); assert.equal(c.n, a.next); near(c.into, 0.5, 1e-6); assert.notEqual(onAir(S.id, now + 86400).n, a.n); }
});
test('mixed: no station louder than the next, none too loud, the beat under, the tune to be heard', () => {
  const loud = {}; for (const S of STATIONS) { const q = song(S.id, 3), M = new Mixer(q), B = q.parts.find((p) => p.name === 'B'); M.from(B.bar * q.bar); M.next(RATE); const o = M.next(RATE * 8), L = new Float32Array(RATE * 8), part = {}; for (const k of LAYERS) { part[k] = db(rms(o[k][0])); for (let i = 0; i < L.length; i++) L[i] += o[k][0][i]; } assert.ok(L.every(Number.isFinite)); loud[S.id] = db(rms(L)); assert.ok(top(L) < 1.5, `${S.id} ${top(L)}`); assert.ok(part.beat > part.top && part.top > part.beat - 15, `${S.id} ${JSON.stringify(part)}`); assert.ok(part.body > part.beat - 8, `${S.id} ${JSON.stringify(part)}`); }
  const all = Object.values(loud); assert.ok(Math.max(...all) - Math.min(...all) < 4, JSON.stringify(loud));
});
test('from the middle of a song it goes on just as it does from its start', () => {
  const q = song('nightbus', 2), t = 9 * q.bar, a = new Mixer(q).from(0), n = Math.round(t * RATE); let left = n; while (left > 0) { a.next(Math.min(left, RATE)); left -= RATE; } const b = new Mixer(q).from(t), x = a.next(RATE), y = b.next(RATE); let e = 0, s = 0; for (let i = 0; i < RATE; i++) { e += (x.beat[0][i] - y.beat[0][i]) ** 2; s += x.beat[0][i] ** 2; } assert.ok(e < s * 0.02, `${e / s}`);
});
test('cut into pieces that fit: laid end to end they are the song itself, and then the next song', () => {
  const S = songHead('garage', 3), make = (id, n) => new Mixer(song(id, n)), P = new Press(make, LAYERS), into = S.long - 5, n = PIECE.long * RATE, whole = make('garage', 3).from(into).next(n * 2 + PIECE.over), a = P.ask({ tag: 1, tune: { id: 'garage', n: 3, into } }), b = P.ask({ tag: 1 }); assert.equal(a.sides.length, 6); assert.equal(a.sides[0].length, n + PIECE.over); assert.equal(a.tag, 1);
  for (const [j, l] of LAYERS.entries()) for (const k of [0, 1]) { const A = a.sides[j * 2 + k], B = b.sides[j * 2 + k]; for (let i = 0; i < PIECE.over; i++) assert.equal(A[n + i], B[i], 'the end of one is the start of the next'); let e = 0; for (let i = 0; i < n * 2; i++) e = Math.max(e, Math.abs((i < n ? A[i] : B[i - n]) - whole[l][k][i])); assert.ok(e < 2e-3, `${l}: ${e}`); }
  const c = P.ask({ tag: 1 }), from = Math.round((5 - 4) * RATE), next = make('garage', 4).from(0).next(RATE); let e = 0; for (let i = 0; i < RATE - 200; i++) e = Math.max(e, Math.abs(c.sides[0][from + i] - next.beat[0][i])); assert.equal(P.n, 4); assert.ok(e < 2e-3, `the next song begins on time: ${e}`);
});
test('it follows the ride: open on the ground, under water in the air, dull after a slam and in a menu, the tune forward in a long line', () => {
  const F = FOLLOW; assert.equal(follow().cut, F.open); assert.equal(follow({ air: 0.3 }).cut, F.open, 'an ollie changes nothing'); assert.ok(follow({ air: 0.7 }).cut < F.open / 2); assert.ok(Math.abs(follow({ air: 3 }).cut - F.air) < 1); assert.equal(follow({ slam: true }).cut, F.slam); assert.equal(follow({ away: true, slam: true }).cut, F.menu); assert.ok(follow({ line: 3 }).top > follow().top && follow({ line: 20 }).top === F.top[1]); assert.equal(follow({ line: 20 }).body, F.body[1]);
});
test('a song of your choice: when it is on the air, and where in it you are', async () => {
  const { Radio } = await import('../src/radio/radio.js');
  for (const S of STATIONS) for (const n of [0, 7, 1234003]) { const a = onAir(S.id, airAt(S.id, n, 12.5)); assert.equal(a.n, n % 5000000); near(a.into, 12.5, 1e-4); }
  // (a stand-in for the sound card: only its clock counts)
  const node = () => ({ gain: P(), frequency: P(), Q: P(), threshold: P(), ratio: P(), attack: P(), release: P(), connect() {}, disconnect() {}, start() {}, stop() {} }), P = () => ({ value: 0, cancelScheduledValues() {}, setTargetAtTime() {} }), ctx = { currentTime: 40, sampleRate: 48000, state: 'running', createGain: node, createBiquadFilter: node, createDynamicsCompressor: node, createBufferSource: node, createBuffer: (c, n) => ({ getChannelData: () => new Float32Array(n) }) };
  const asks = [], at = airAt('garage', 4003, 20), R = new Radio({ now: () => at - 1.199 + ctx.currentTime - 40, engine: { post: (q) => asks.push(q), stop() {} } }); R.tune('garage', ctx, node()); assert.equal(R.heard(), null, 'nothing yet'); assert.equal(asks[0].tune.n, 4003); near(asks[0].tune.into, 20, 0.01);
  const sides = Array.from({ length: 6 }, () => new Float32Array(64000)); ctx.currentTime = 40.5; R.got({ tag: asks[0].tag, sides }); near(R.heard(), 20 - 0.7, 0.01, 'it begins at 41.2'); ctx.currentTime = 43.2; near(R.heard(), 22, 0.01);
  const L = new Radio({ now: () => at - 1.199 + ctx.currentTime - 43.2, engine: { post: (q) => asks.push(q), stop() {} } }); L.tune('garage', ctx, node()); ctx.currentTime = 46; L.got({ tag: asks.at(-1).tag, sides }); ctx.currentTime = 47.25; near(L.heard(), 21, 0.01, 'late from a slow phone: the same bar, only later'); R.off(); assert.equal(R.heard(), null);
});
