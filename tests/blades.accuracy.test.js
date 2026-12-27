// Shop signs over the sidewalk (src/blades.js): over every head, on the front of the shop they name, clear of awnings, fire
// escapes and balconies, and their names the right way round and in proportion for whoever walks toward them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as F from '../src/facade.js';
import * as T from '../src/trim.js';
import { BLADE, bladesOf, drawBlades, newBlades, nameShare, squares, kindOf, waysOf, onSheet } from '../src/blades.js';
import { BLANK, SHOPS, OWN } from '../src/shops.js';

const CLIMATES = ['city', 'mixed', 'dry', 'euro', 'london', 'paris', 'med', 'asia', 'tropic', 'nordic', 'africa', 'isles'];
// a street of shops: buildings 9 to 26 m wide, one storey to seven
function* street(climate, n = 60, extra = {}) {
  for (let i = 0; i < n; i++) {
    const id = 5000 + i * 17, w = 9 + (i % 7) * 2.8, h = [4.4, 8, 11.5, 15, 22][i % 5], y = (i % 3) * 1.5, b = { id, h, kind: i % 4 ? 'shop' : 'apartments', pts: [{ x: 0, z: 0 }, { x: w, z: 0 }, { x: w, z: 12 }, { x: 0, z: 12 }], ...extra };
    if (i % 4 === 0) b.shops = [{ name: 'Pharmacie du Parc', kind: 'shop', sub: 'pharmacy', x: 2, z: 0, slot: OWN + 3 }, { name: '海峡', kind: 'food', x: w - 2, z: 0, slot: OWN + 4 }, { name: 'Upstairs Darts', kind: 'shop', x: w - 2, z: 1, slot: OWN + 5 }];
    const look = F.buildingLook(b, climate), plan = F.planWalls(b, look, { ground: y, foot: 1, roof: y + h, para: 0.6, blank: (m, e) => Math.abs(e.nx) > 0.5, street: (m, e) => e.nz < -0.5 }), hung = T.hangings(plan, look, b, { ground: y, climate });
    yield { b, look, plan, y, hung, roof: y + h, signs: bladesOf(plan, look, b, { climate, roof: y + h, hung }) };
  }
}
const drawn = (list) => { const B = newBlades(); drawBlades(B, list); return { B }; };
const verts = (P) => { const o = []; for (let i = 0; i < P.length; i += 3) o.push(P.slice(i, i + 3)); return o; };

test('every kind of sign is there, more of them and taller in Asia, and none where there is no shop', () => {
  const kinds = {}, seen = {};
  for (const c of CLIMATES) for (const { b, plan, signs } of street(c)) { for (const s of signs) { (kinds[c] ||= {})[s.kind] = (kinds[c][s.kind] || 0) + 1; seen[s.kind] = 1; } if (!plan.units.length) assert.equal(signs.length, 0); }
  assert.deepEqual(Object.keys(seen).sort(), ['arm', 'cross', 'pole', 'tower', 'wall']);
  assert.ok(kinds.asia.tower > 15 && !kinds.asia.cross && kinds.city.wall > 10 && kinds.city.arm > 10 && !kinds.city.tower && !kinds.city.cross && kinds.euro.cross > 3 && !kinds.euro.wall && !kinds.paris.tower, JSON.stringify(kinds));
  for (const extra of [{ far: true }, { h0: 3 }, { ridden: true }, { shops: [] }]) for (const { signs } of street('asia', 20, extra)) if (!extra.shops || extra.far) assert.equal(signs.length, 0);
  assert.equal(waysOf('euro').up, 0); assert.ok(waysOf('asia').share > waysOf('city').share);
});

test('they hang over every head, out from the wall and no farther than an awning, under the roof', () => {
  for (const c of CLIMATES) for (const { signs, plan, roof } of street(c)) for (const s of signs) {
    const u = plan.units.find((q) => q.e === s.e), { B } = drawn([s]);
    for (const [x, y, z] of verts(B.pos)) {
      const d = (x - s.e.a.x) * s.nx + (z - s.e.a.z) * s.nz, along = (x - s.e.a.x) * s.tx + (z - s.e.a.z) * s.tz;
      assert.ok(y >= u.y + BLADE.low - 1e-6 && y <= roof + 1e-6, `${c} ${s.kind} ${y - u.y} of ${roof - u.y}`);
      assert.ok(d > -1e-6 && d <= BLADE.most + 1e-6, `${c} ${s.kind} ${d} out`); assert.ok(along > 0 && along < s.e.l, `past the end of the front: ${along} of ${s.e.l}`);
    }
  }
});

test('each says what the shop it hangs at says; the tall ones in Asia name the others in the building too', () => {
  let others = 0;
  for (const c of CLIMATES) for (const { b, signs, plan } of street(c)) for (const s of signs) {
    const u = plan.units.find((q) => q.e === s.e), i = Math.round((s.s + u.at) / u.bay), shop = u.shops[i]; assert.ok(shop && shop.slot !== BLANK);
    s.panels.forEach((p, j) => { assert.equal(p.slot, j ? (b.shops || u.shops).find((q) => q && q.name === p.name).slot : shop.slot); if (!j) assert.equal(p.name, shop.name); else others++; });
    assert.equal(new Set(s.panels.map((p) => p.slot)).size, s.panels.length); for (let j = 1; j < s.panels.length; j++) assert.ok(s.panels[j].y0 >= s.panels[j - 1].y1);
  }
  assert.ok(others > 10);
  // (a shop whose name has no room on the sheet has no sign)
  const e = { a: { x: 0, z: 0 }, c: { x: 10, z: 0 }, l: 10, tx: 1, tz: 0, nx: 0, nz: -1 }, plan = { units: [{ e, at: 0, bay: 5, bays: 2, y: 0, shops: [{ name: 'X', slot: BLANK, kind: 'shop' }, null] }], edges: [e], floors: 2, quads: [], ring: [] };
  for (let id = 0; id < 30; id++) assert.equal(bladesOf(plan, { style: 'mid', kind: 'shop' }, { id, h: 9 }, { climate: 'asia', roof: 9 }).length, 0);
});

test('clear of the awnings, the fire escapes and the balconies', () => {
  const box = (V) => [0, 1, 2].map((k) => [Math.min(...V.map((v) => v[k])), Math.max(...V.map((v) => v[k]))]), meet = (a, b) => a.every(([lo, hi], k) => lo < b[k][1] - 1e-6 && hi > b[k][0] + 1e-6); let awnings = 0, bands = 0, esc = 0;
  for (const c of CLIMATES) for (const { b, look, plan, hung, signs, y } of street(c)) {
    const A = T.newTrim(); T.awnings(A, plan, b); const all = verts(A.pos), clear = signs.filter((s) => s.kind === 'tower'), N = T.newTrim(); T.bandBalconies(N, plan, look, b, { ground: y, climate: c, clear }); const slabs = []; { const V = verts(N.pos); for (let i = 0; i < V.length; i += 4) slabs.push(V.slice(i, i + 4)); }
    for (const s of signs) {
      const { B } = drawn([s]), me = box(verts(B.pos));
      for (let i = 0; i < all.length; i += 4) { awnings++; assert.ok(!meet(me, box(all.slice(i, i + 4))), `${c} ${s.kind} through an awning at ${s.s}`); }
      for (const q of slabs) { bands++; assert.ok(!meet(me, box(q)), `${c} ${s.kind} through a balcony`); }
      if (s.kind === 'wall' || s.kind === 'tower') { for (const q of hung.escapes) { esc++; assert.ok(Math.hypot(q.x - s.x, q.z - s.z) >= 2.3); } for (const q of hung.balconies) { esc++; assert.ok(Math.hypot(q.x - s.x, q.z - s.z) >= 1.4); } }
    }
  }
  assert.ok(awnings > 1000 && bands > 200 && esc > 30, `${awnings} ${bands} ${esc}`);
});

test('from either side the name reads the right way round, in proportion, and all of it is on the board', () => {
  let turned = 0, flat = 0;
  for (const c of CLIMATES) for (const { signs } of street(c)) for (const s of signs) for (const P of s.panels) {
    const { B } = drawn([{ ...s, panels: [P] }]), V = verts(B.pos), N = verts(B.nor), Q = verts(B.name); let sides = 0;
    for (let i = 0; i < V.length; i++) if (Q[i][0] >= 0 && Q[i + 1] && Q[i + 1][0] >= 0 && (i === 0 || Q[i - 1][0] < 0 || N[i - 1][0] !== N[i][0] || N[i - 1][2] !== N[i][2])) {
      sides++; const n = N[i], right = [n[2], 0, -n[0]], F_ = []; for (let j = i; j < V.length && Q[j][0] >= 0 && N[j][0] === n[0] && N[j][2] === n[2]; j++) F_.push(j);      // (whoever faces it looks against n: their right hand is (nz, -nx))
      const a = F_.map((j) => ({ r: V[j][0] * right[0] + V[j][2] * right[2], y: V[j][1], u: Q[j][1], v: Q[j][2] })), far = (k, m) => a.reduce((x, q) => (q[k] * m > x[k] * m ? q : x));
      const [lo, hi] = P.turned ? [far('y', 1), far('y', -1)] : [far('r', -1), far('r', 1)], du = (hi.u - lo.u) / (P.turned ? lo.y - hi.y : hi.r - lo.r); assert.ok(du > 0, 'mirrored or upside down');
      const [dn, up] = P.turned ? [far('r', -1), far('r', 1)] : [far('y', -1), far('y', 1)], dv = (up.v - dn.v) / (P.turned ? up.r - dn.r : up.y - dn.y); assert.ok(dv > 0, 'mirrored or upside down');
      const stretch = (du * 8) / dv; assert.ok(stretch > 0.8 && stretch < 1.25, `letters ${stretch} times too narrow`); 
    }
    assert.equal(sides, 2); if (P.turned) turned++; else flat++;
    // the part of the sheet the name can be on lies on the board
    const [u0] = P.turned ? onSheet(P, 0, 1) : onSheet(P, -1, 0), [u1] = P.turned ? onSheet(P, 0, -1) : onSheet(P, 1, 0); assert.ok(u0 <= 0.5 - P.share / 2 + 1e-9 && u1 >= 0.5 + P.share / 2 - 1e-9); if (squares(P.name)) assert.ok(!P.turned);
  }
  assert.ok(turned > 40 && flat > 40);
});

test('a name is given its room: longer ones more, wide scripts more, never more than its place', () => {
  assert.ok(nameShare('PIZZA') < 0.5 && nameShare('PIZZA') > 0.3 && nameShare('ピザの店') > nameShare('pizz') && nameShare('A'.repeat(SHOPS.LETTERS)) === 1 && nameShare('Illi') < nameShare('MMMM'));
  assert.equal(kindOf({ name: 'BARBER', kind: 'shop' }, 'city'), 'pole'); assert.equal(kindOf({ name: 'Boots', sub: 'pharmacy', kind: 'shop' }, 'london'), 'cross'); assert.equal(kindOf({ name: 'PHARMACY', kind: 'shop' }, 'city'), null);
});

test('every face looks the way it says it does, and a building\'s signs are cheap', () => {
  for (const c of CLIMATES) for (const { signs } of street(c, 30)) for (const s of signs) {
    const { B } = drawn([s]); for (const M of [B]) { const V = verts(M.pos), N = verts(M.nor); for (let i = 0; i < M.idx.length; i += 3) { const [a, b, d] = [0, 1, 2].map((k) => V[M.idx[i + k]]), n = N[M.idx[i]], u = b.map((v, k) => v - a[k]), w = d.map((v, k) => v - a[k]), x = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...x); if (l > 1e-9) assert.ok(Math.abs(x[0] * n[0] + x[1] * n[1] + x[2] * n[2]) / l / Math.hypot(...n) > 0.9, `${s.kind}: a normal that is not its face's`); } }
    assert.ok(B.idx.length / 3 < (s.kind === 'pole' ? 170 : s.kind === 'cross' ? 60 : s.kind === 'arm' ? 48 : 8 + s.panels.length * 24), `${s.kind} ${B.idx.length / 3}`);
  }
  assert.match(readFileSync(new URL('../src/bladeview.js', import.meta.url), 'utf8'), /kCol\.a \* kPower/);      // (dark in the blackout)
});
