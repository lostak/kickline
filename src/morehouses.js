// Fetches the outlines of the houses a town has and the map doesn't (footprints.js) for a park: the near ones to skate past, the far ones
// for the view. Three small requests (a list, the file's directory, a tile or two); what was found is kept for the next visit.
import { TileFile } from './pmtiles.js';
import { footprints, tilesRound, newest, LIST } from './footprints.js';
import { timeoutSignal, cacheGet, cachePut } from './geodata.js';

export const MORE = { wait: 5000, all: 25000, far: 800, id: 8e12 };       // ms you wait for them at the most, ms for all of it; m; their ids start here (baked ones have them too)
export const isMore = (e) => e.id >= MORE.id && e.id < 9e12;
const e6 = (v) => Math.round(v * 1e6);
export const pack = (l) => l.map((h) => [h.id, h.height, ...h.geometry.flatMap((g) => [e6(g.lat), e6(g.lon)])]);
export const unpack = (l) => l.map(([id, height, ...g]) => { const geometry = []; for (let i = 0; i < g.length; i += 2) geometry.push({ lat: g[i] / 1e6, lon: g[i + 1] / 1e6 }); return { id, height, geometry }; });

let file = null;
async function ask(url, signal, from = -1, n = 0) {
  const r = await fetch(url, { signal, ...(from >= 0 ? { headers: { Range: `bytes=${from}-${from + n - 1}` } } : {}) });
  if (r.status !== (from >= 0 ? 206 : 200)) { if (r.body) r.body.cancel().catch(() => {}); throw new Error('houses ' + r.status); } return r;         // (a server that would send all 200 GB is told no)
}
/** The outlines within R metres (as a square) of c, square-cornered as far as `square`: [{ id, geometry, height }]. Throws when they can't be had */
export async function moreHouses(c, R, { signal = null, square = R } = {}) {
  const key = `houses:${c.lat.toFixed(4)},${c.lon.toFixed(4)}:${R}:${square}`, had = await cacheGet(key); if (had) return unpack(had);
  const t = timeoutSignal(signal, MORE.all);
  try {
    if (!file) { const url = newest(await (await ask(LIST, t.signal)).text()); if (!url) throw new Error('houses: no file'); file = { url, dirs: null }; }
    const f = new TileFile(file.url, async (u, a, n) => new Uint8Array(await (await ask(u, t.signal, a, n)).arrayBuffer())), out = []; if (file.dirs) { f.head = file.head; f.dirs = file.dirs; }
    for (const [b, at] of (await Promise.all(tilesRound(c, R).map(async (q) => [await f.tile(q.z, q.x, q.y), q])))) { if (b) out.push(...footprints(b, at, c, R, square)); await new Promise((r) => setTimeout(r)); }      // (a pause after each: a tile takes a phone a few frames)
    Object.assign(file, { head: f.head, dirs: f.dirs }); cachePut(key, pack(out)); return out;
  } catch (e) { file = null; throw e; } finally { t.done(); }
}
