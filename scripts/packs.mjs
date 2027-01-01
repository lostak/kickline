// The packs of the real parks in the offline app (src/packs.js): heights near and far and the map round each, into data/packs/<id>.json.
//   node scripts/packs.mjs [id ...]      (without ids: those that have none yet)
import { existsSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { execFile } from 'node:child_process';
import { PACK, packGrid, packTiles } from '../src/packs.js';
import { PARKS } from '../src/packlist.js';
import { HEIGHTS } from '../src/hills.js';
import { makeFrame, pxToLat, pxToLon } from '../src/geo.js';
import { loadLand, parkPlace } from '../src/geodata.js';
import { unpackPlace } from '../src/baked.js';
import { fetchSurroundTiles } from '../src/surround.js';

// (node's own fetch doesn't know this machine's proxy; curl does)
const get = (u, n = 3) => new Promise((ok, no) => execFile('curl', ['-s', '-f', '-m', '40', '--compressed', '-A', 'kickline-tools', u], { maxBuffer: 1e8, encoding: 'buffer' }, (e, b) => (e ? (n > 1 ? setTimeout(() => get(u, n - 1).then(ok, no), 800) : no(e)) : ok(b))));
globalThis.fetch = async (u) => { const b = await get(String(u)); return { ok: true, status: 200, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length), json: async () => JSON.parse(b.toString()) }; };

const root = new URL('../data/', import.meta.url), DIR = new URL('packs/', root), only = process.argv.slice(2); mkdirSync(DIR, { recursive: true });
for (const id of PARKS) {
  const file = new URL(id + '.json', DIR); if (only.length ? !only.includes(id) : existsSync(file)) continue;
  const b = unpackPlace(JSON.parse(readFileSync(new URL(`places/${id}.json`, root)))), c = parkPlace(b.park, b.lat, b.lon).center, frame = makeFrame(c.lat, c.lon, 0);
  const near = await loadLand(frame, PACK.near.R, {}), land = []; for (const [i, l] of HEIGHTS.entries()) land.push(packGrid(await loadLand(frame, l.R, l), PACK.land[i]));
  const tiles = await fetchSurroundTiles(frame, PACK.R), lost = tiles.filter((t) => !Object.keys(t.layers).length).length; if (lost) { console.log(id, 'lost', lost, 'tiles: left as it was'); continue; }
  // of each thing only the parts that reach into the square (a tile tells all houses of one height as one thing); a hole goes with what it is a hole in
  const area = (r) => r.reduce((s, [x, y], i) => { const [a, b] = r[(i + 1) % r.length]; return s + x * b - a * y; }, 0);
  const cut = (t, E, f, kind) => {
    const R = kind === 'poi' ? PACK.shops : PACK.R, sign = f.type === 3 && f.rings[0] ? Math.sign(area(f.rings[0])) : 0; let on = false;
    return f.rings.filter((r) => {
      if (sign && Math.sign(area(r)) === -sign) return on; let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
      for (const [x, y] of r) { const p = frame.toLocal(pxToLat((t.y + y / E) * 256, t.z), pxToLon((t.x + x / E) * 256, t.z)); x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); }
      return (on = x0 < R && x1 > -R && z0 < R && z1 > -R);
    });
  };
  const out = JSON.stringify({ v: PACK.v, id, lat: c.lat, lon: c.lon, made: new Date().toISOString().slice(0, 10), near: packGrid(near, PACK.near.q), land, tiles: packTiles(tiles, cut) });
  writeFileSync(file, out); console.log(id, Math.round(out.length / 1024) + ' KB', tiles.length, 'tiles');
}
