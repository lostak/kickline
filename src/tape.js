// A tape of frames: the one at a moment, the stretch with no jump in it, what is done on it; and the shapes of a picture. What the game needs
// of the edit (edit.js) before anybody edits. Pure (tests/edit.accuracy.test.js).
import { CUT_JUMP, blendFrames, isAction } from './replay.js';

/** The frame at t (and where it lies among them) */
export function frameAt(frames, t) {
  let a = 0, b = frames.length - 1; if (t <= frames[0].t) return { frame: frames[0], i: 0 }; if (t >= frames[b].t) return { frame: frames[b], i: b };
  while (b - a > 1) { const m = (a + b) >> 1; if (frames[m].t <= t) a = m; else b = m; } const k = (t - frames[a].t) / (frames[b].t - frames[a].t || 1); return { frame: k <= 0 ? frames[a] : blendFrames(frames[a], frames[b], k), i: a };
}
/** The longest stretch of the tape up to its end with no jump in it: what there is to cut */
export function wholeTape(frames, at = Infinity) {
  const jump = (i) => Math.hypot(frames[i].pos.x - frames[i - 1].pos.x, frames[i].pos.y - frames[i - 1].pos.y, frames[i].pos.z - frames[i - 1].pos.z) > CUT_JUMP;
  let a = frames.length - 1; while (a > 0 && frames[a].t > at) a--; let b = a; while (a > 0 && !jump(a)) a--; while (b < frames.length - 1 && !jump(b + 1)) b++; return frames.slice(a, b + 1);
}
/** A picture that stands still: what to show the rider first so that a hand that is on its way to the board gets there, [[time, seconds since the one before]], ending at t. was: where they stood last (the same tape), or null */
export function runUp(frames, was, t, long = 0.6, step = 1 / 30) {
  if (was !== null && Math.abs(t - was) < 1e-4) return []; const near = was !== null && t > was && t - was <= 0.2, from = near ? was : Math.max(frames[0].t, t - long), n = Math.max(1, Math.ceil((t - from) / step - 1e-6)), d = (t - from) / n, out = near ? [] : [[from, 0]]; for (let i = 1; i <= n; i++) out.push([i === n ? t : from + d * i, d]); return out;
}
// ---- cut for you
/** What happens in it: [{ kind: 'air' | 'grind' | 'manual' | 'bail', a, b, high }] in order */
export function actsOf(frames, a = -Infinity, b = Infinity) {
  const kindOf = (f) => (f.bail > 0 ? 'bail' : f.grind || f.lip ? 'grind' : f.manual ? 'manual' : !f.grounded ? 'air' : null), out = []; let y0 = 0;
  for (const f of frames) { if (f.t < a || f.t > b) continue; const k = kindOf(f), last = out.at(-1); if (!k || (k === 'air' && !isAction(f))) { if (last) last.open = false; y0 = f.pos.y; continue; } if (last && last.open && last.kind === k) { last.b = f.t; last.high = Math.max(last.high, f.pos.y - last.y0); } else { if (last) last.open = false; out.push({ kind: k, a: f.t, b: f.t, high: 0, y0, open: true }); } if (k !== 'air') y0 = f.pos.y; }
  return out.filter((e) => e.b - e.a > 0.12).map(({ kind, a, b, high }) => ({ kind, a, b, high }));
}
/** The picture's shape: what of a W x H one is kept, { w, h } */
export const SHAPES = [{ id: 'screen', name: 'As it is' }, { id: 'tall', name: 'Tall 9:16', k: 9 / 16 }, { id: 'square', name: 'Square', k: 1 }, { id: 'wide', name: 'Wide 16:9', k: 16 / 9 }];
export function cropOf(W, H, id) { const s = SHAPES.find((q) => q.id === id), k = s && s.k; if (!k) return { w: W, h: H }; return W / H > k ? { w: H * k, h: H } : { w: W, h: W / k }; }
