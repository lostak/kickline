// The best lines you landed at a park, kept on the device until you are back there: your part (part.js) is cut from all your visits, not just this one.
// A take is a few hundred frames of some sixty values: laid in columns here (numbers as floats, the rest as runs of what it was), a tenth of what they
// are as objects. Whoever was in the street then is not kept: the street is empty in an old line. packTake and openTake are pure; Album is the shelf
// (IndexedDB), and without one (a private window) nothing is kept and nothing is said. tests/album.accuracy.test.js.
export const ALBUM = { parks: 40, off: 0.4, most: 0.08 };      // parks kept, the ones you were at last; m a wheel may be off the ground of today, and the share of a line's frames that may be: a park that was built another way since
const SOLID = new Set(['spec']);      // (shared by all frames of a trick: kept whole, and one again when it is opened)
const plain = (v) => v !== null && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length > 0;

/** Frames in columns: { n, t (to the microsecond), cols: [[path, Float32Array] | [path, runs: [how many, which], words]] } */
export function packFrames(frames) {
  const n = frames.length, seen = new Map(), walk = (o, pre, i) => { for (const k in o) { const v = o[k], path = pre + k; if (v === undefined || (!pre && k === 't')) continue; if (plain(v) && !SOLID.has(k)) walk(v, path + '.', i); else { let c = seen.get(path); if (!c) seen.set(path, (c = new Array(n))); c[i] = v; } } };
  frames.forEach((f, i) => walk(f, '', i));
  const cols = []; for (const [path, c] of seen) {
    let num = true; for (let i = 0; i < n; i++) if (c[i] !== undefined && typeof c[i] !== 'number') { num = false; break; }
    if (num) { const a = new Float32Array(n).fill(NaN); let same = true; for (let i = 0; i < n; i++) { if (c[i] !== undefined) a[i] = c[i]; if (c[i] !== c[0]) same = false; } cols.push(same ? [path, a.slice(0, 1)] : [path, a]); continue; }
    const words = [], at = new Map(), runs = []; for (let i = 0; i < n; i++) { const w = c[i] === undefined ? '' : JSON.stringify(c[i]); let k = at.get(w); if (k === undefined) { at.set(w, (k = words.length)); words.push(w); } if (runs.length && runs[runs.length - 1] === k) runs[runs.length - 2]++; else runs.push(1, k); }
    cols.push([path, runs, words]);
  }
  return { n, t: Float64Array.from(frames, (f) => f.t), cols };
}
export function openFrames(P) {
  const out = Array.from({ length: P.n }, (_, i) => ({ t: P.t[i] })), put = (f, keys, v) => { let o = f; for (let k = 0; k < keys.length - 1; k++) o = plainOr(o, keys[k]); o[keys[keys.length - 1]] = v; };
  // what a thing was not (null) comes first: what it was is then put in its place
  const cols = P.cols.slice().sort((a, b) => a[0].split('.').length - b[0].split('.').length);
  for (const [path, a, words] of cols) { const keys = path.split('.'); if (!words) { for (let i = 0; i < P.n; i++) { const v = a.length === 1 ? a[0] : a[i]; if (v === v) put(out[i], keys, v); } continue; } const vals = words.map((w) => (w === '' ? undefined : JSON.parse(w))); let i = 0; for (let r = 0; r < a.length; r += 2) for (let k = 0; k < a[r]; k++, i++) if (a[r + 1] < vals.length && words[a[r + 1]] !== '') put(out[i], keys, vals[a[r + 1]]); }
  return out;
}
function plainOr(o, k) { const v = o[k]; return v !== null && typeof v === 'object' ? v : (o[k] = {}); }

/** What is kept of a take (takes.js); when: the day it was landed, ms */
export const packTake = (take, when = Date.now()) => ({ value: take.value, names: take.names.slice(), from: take.from, at: take.at, when: take.when || when, calls: take.sheet.c.map((e) => ({ ...e })), frames: packFrames(take.frames) });
export const openTake = (p, Sheet) => { const sheet = new Sheet(Infinity); sheet.c = p.calls; return { frames: openFrames(p.frames), street: null, sheet, from: p.from, at: p.at, value: p.value, names: p.names, when: p.when, kept: p }; };
/** Whether the ground is still where the board rolled on it. ground(x, z, y): its height there */
export function stillThere(frames, ground) { let n = 0, off = 0; for (const f of frames) { if (!f.grounded || f.grind || f.lip || f.wallride || f.bail > 0) continue; n++; if (!(Math.abs(ground(f.pos.x, f.pos.z, f.pos.y) - f.pos.y) < ALBUM.off)) off++; } return n < 5 || off / n <= ALBUM.most; }

const ask = (r) => new Promise((yes, no) => { r.onsuccess = () => yes(r.result); r.onerror = () => no(r.error); });
export class Album {
  constructor(db = globalThis.indexedDB) { this.idb = db; }
  async shelf(mode) { this.base = this.base || new Promise((yes, no) => { if (!this.idb) return no(new Error('none')); const r = this.idb.open('kickline-album', 1); r.onupgradeneeded = () => r.result.createObjectStore('parks', { keyPath: 'id' }).createIndex('seen', 'seen'); r.onsuccess = () => yes(r.result); r.onerror = () => no(r.error); }); return (await this.base).transaction('parks', mode).objectStore('parks'); }
  /** The takes of a park, packed; [] where there are none, or no shelf */
  async get(id) { try { const r = await ask((await this.shelf('readonly')).get(id)); return r ? r.list : []; } catch { return []; } }
  /** Keeps them, and lets go of the parks you have not been to for longest */
  async put(id, list) {
    try { const S = await this.shelf('readwrite'); S.put({ id, list, seen: Date.now() }); const ids = await ask(S.index('seen').getAllKeys()); for (const k of ids.slice(0, Math.max(0, ids.length - ALBUM.parks))) if (k !== id) S.delete(k); return true; } catch { return false; }
  }
}
