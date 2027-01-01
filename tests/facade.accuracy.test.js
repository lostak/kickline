// Buildings (Dec 24 2026): whole windows on every wall, walls facing out, shop fronts on the street side, party
// walls blank, one front door, and what hangs on a wall hanging at a real window or roof edge.
import test from 'node:test';
import assert from 'node:assert/strict';
const ctx2d = new Proxy({}, { get: (t, k) => (k in t ? t[k] : (k === 'createLinearGradient' ? () => ({ addColorStop() {} }) : () => {})), set: (t, k, v) => { t[k] = v; return true; } });
globalThis.document = globalThis.document || { createElement: () => ({ width: 0, height: 0, getContext: () => ctx2d }) };
const F = await import('../src/facade.js'), T = await import('../src/trim.js');
const { Scene3D } = await import('../src/render.js');
const THREE = await import('../vendor/three.module.min.js');
const { createCity } = await import('../src/citystreets.js');
const { pointInPoly } = await import('../src/geo.js');

const rect = (x, z, w, d) => [{ x: x - w / 2, z: z - d / 2 }, { x: x + w / 2, z: z - d / 2 }, { x: x + w / 2, z: z + d / 2 }, { x: x - w / 2, z: z + d / 2 }];
const L_SHAPE = [{ x: 0, z: 0 }, { x: 20, z: 0 }, { x: 20, z: 9 }, { x: 9, z: 9 }, { x: 9, z: 20 }, { x: 0, z: 20 }];
const round = (r, n) => [...Array(n)].map((_, i) => ({ x: r * Math.cos((i / n) * 2 * Math.PI), z: r * Math.sin((i / n) * 2 * Math.PI) }));
const len = (q) => Math.hypot(q.c.x - q.a.x, q.c.z - q.a.z);
const whole = (v) => Math.abs(v - Math.round(v)) < 1e-6;

test('every wall faces out, whichever way its footprint was drawn', () => {
  for (const pts of [rect(5, 5, 12, 8), rect(5, 5, 12, 8).reverse(), L_SHAPE, L_SHAPE.slice().reverse(), round(12, 24)]) {
    const b = { id: 3, h: 14, pts, kind: 'apartments' }, look = F.buildingLook(b), W = F.newWalls(), p = F.planWalls(b, look, {});
    for (const q of p.quads) {
      const mid = { x: (q.a.x + q.c.x) / 2, z: (q.a.z + q.c.z) / 2 };
      assert.ok(!pointInPoly(mid.x + q.nx * 0.05, mid.z + q.nz * 0.05, pts), 'a step out of the wall is outside');
      assert.ok(pointInPoly(mid.x - q.nx * 0.05, mid.z - q.nz * 0.05, pts), 'a step in is inside');
    }
    // and the triangles are wound to be seen from there (they were drawn inside out before)
    F.pushPlan(W, p.quads, look, b.id); const g = F.wallGeometry(W), P = g.attributes.position, N = g.attributes.normal, v = (i) => new THREE.Vector3().fromBufferAttribute(P, i);
    for (let i = 0; i < g.index.count; i += 3) {
      const [a, c, d] = [0, 1, 2].map((k) => g.index.getX(i + k)), n = v(c).sub(v(a)).cross(v(d).sub(v(a))).normalize();
      assert.ok(n.dot(new THREE.Vector3(N.getX(a), N.getY(a), N.getZ(a))) > 0.99);
    }
  }
});

test('no window is cut by a corner, the pavement or the roof: whole bays along, whole floors up', () => {
  for (let id = 1; id < 300; id++) {
    const h = 3 + (id % 60), b = { id: id * 7919, h, pts: rect(0, 0, 6 + (id % 23), 7 + (id % 17)), kind: ['yes', 'shop', 'office', 'apartments', 'house', 'industrial'][id % 6] }, look = F.buildingLook(b);
    const p = F.planWalls(b, look, { ground: 2, para: 0.8 });
    for (const q of p.quads) {
      assert.ok(whole(q.u0) && whole(q.u1) && q.u1 - q.u0 > 1 - 1e-6, `bays ${q.u0}..${q.u1}`);
      assert.ok(Math.abs((q.u1 - q.u0) * q.bay - len(q)) < 1e-6, 'bays fill the wall');
      const o = F.opening(q.row, q.bay, q.floor), zero = q.y0 - q.v0 * q.floor;
      if (q.row === F.ROW.shop) assert.ok(zero + 3.78 <= q.y1, 'the shop sign fits under the roof');
      else if (!look.shopfront || h > F.SHOP_H + 1.5) assert.ok(zero + q.floors * q.floor <= 2 + h + 1e-6, `top windows (${zero + q.floors * q.floor}) end under the roof line (${2 + h})`);
      if (F.ROWS[q.row].kind === 0) assert.ok(2 * o.hw <= q.bay * 0.93 && 2 * o.hh <= q.floor * 0.75, 'wall is left between windows');
    }
    if (p.floors && !look.shopfront) assert.ok(p.floor > 2 && p.floor < 5.4, `floor height ${p.floor}`);
  }
});

test('a round tower keeps its windows: its many short walls share one row of bays', () => {
  const b = { id: 9, h: 60, pts: round(10, 48), kind: 'office' }, p = F.planWalls(b, F.buildingLook(b), {}); assert.equal(p.quads.length, 96);
  for (const Q of [p.quads.filter((q) => q.row === F.ROW.lobby), p.quads.filter((q) => q.row !== F.ROW.lobby)]) {                     // the hall it stands on, and all above
    assert.equal(Q.length, 48); assert.ok(Q.every((q) => !(q.flags & F.FLAG.blank)));
    const by = Q.map((q) => [q.u0, q.u1]).sort((a, c) => a[0] - c[0]);
    for (let i = 1; i < by.length; i++) assert.ok(Math.abs(by[i][0] - by[i - 1][1]) < 1e-6, 'each wall carries on where the last stopped');
    assert.ok(whole(by[47][1]) && Math.abs(by[47][1] * Q[0].bay - 48 * 2 * 10 * Math.sin(Math.PI / 48)) < 1e-6);
  }
});

test('a two-storey shop: a 4.2 m shop front on the street, windows above, plain sides', () => {
  const b = { id: 7, h: 9, pts: rect(0, 0, 14, 10), kind: 'shop' }, look = F.buildingLook(b), street = F.streetSide([{ pts: [{ x: -50, z: -12 }, { x: 50, z: -12 }], hw: 4 }]);
  const p = F.planWalls(b, look, { street }), shops = p.quads.filter((q) => q.row === F.ROW.shop);
  assert.equal(shops.length, 3, 'only the side on the street, a wall a shop'); assert.ok(shops.every((q) => q.nz < -0.99)); assert.equal(new Set(shops.map((q) => q.door)).size, 3, 'three shops, three names');
  assert.deepEqual([shops[0].y0, shops[0].y1], [-1, 4.2]); assert.equal(shops[0].bays, 3);
  const up = p.quads.filter((q) => q.y0 === 4.2); assert.equal(up.length, 4); assert.ok(up.every((q) => q.y1 === 9 && q.row === look.row));
  assert.equal(p.units.length, 1);
  // off any street, a shop still has a front
  assert.ok(F.planWalls(b, look, { street: () => false }).quads.some((q) => q.row === F.ROW.shop));
});

test('homes get one front door, on the street; a wall against a neighbour has no windows', () => {
  const a = { id: 21, h: 12, pts: rect(0, 0, 12, 10), kind: 'apartments' }, c = { id: 22, h: 12, pts: rect(12.3, 0, 12, 10), kind: 'apartments' }, low = { id: 23, h: 3, pts: rect(0, 10.4, 12, 10), kind: 'garage' };
  const against = F.neighbours([a, c, low]), street = F.streetSide([{ pts: [{ x: -50, z: -12 }, { x: 50, z: -12 }], hw: 4 }]);
  const p = F.planWalls(a, F.buildingLook(a), { blank: against(a), street }), blank = p.quads.filter((q) => q.flags & F.FLAG.blank), door = p.quads.filter((q) => q.flags & F.FLAG.door);
  assert.equal(blank.length, 1); assert.ok(blank[0].nx > 0.99, 'the side against the next building, not the one over a garage');
  assert.equal(door.length, 1); assert.ok(door[0].nz < -0.99); assert.ok(door[0].door >= 0 && door[0].door < door[0].bays);
  const tower = { id: 24, h: 80, pts: rect(0, 0, 12, 10), kind: 'office' };
  assert.ok(F.planWalls(tower, F.buildingLook(tower), { blank: F.neighbours([tower, { ...c, h: 70 }])(tower) }).quads.every((q) => !(q.flags & F.FLAG.blank)), 'towers have windows all round');
});

test('walls are made of what their colour and place say: red walls brick, stucco country stucco', () => {
  const col = (h) => new THREE.Color(h), n = (f) => [...Array(400)].filter((_, i) => f(i * 7919)).length;
  assert.equal(n((id) => F.wallMat(id, 'mid', 'apartments', col('#9a573f')) === F.MAT.brick), 400);
  assert.ok(n((id) => F.wallMat(id, 'house', 'house', col('#ece6d8'), 'dry') === F.MAT.stucco) > 320);
  assert.equal(n((id) => F.wallMat(id, 'house', 'house', col('#ece6d8'), 'dry') === F.MAT.boards), 0);
  assert.ok(n((id) => F.wallMat(id, 'house', 'house', col('#e8e0cf')) === F.MAT.boards) > 180);
  assert.ok(n((id) => F.wallMat(id, 'industrial', 'industrial', col('#a9adb0')) === F.MAT.metal) > 200);
});

test('the wall texture averages to the wall\'s own colour, so distant walls keep it', () => {
  const px = F.wallTexels(), N = 256 * 256;
  assert.equal(px.length, N * 4 * F.WALL_LAYERS);
  F.MATS.slice(0, F.WALL_LAYERS).forEach((m, L) => { let s = 0; for (let o = 0; o < N; o++) s += px[(L * N + o) * 4]; assert.ok(Math.abs(s / N - 128) < 3, `${m} ${s / N}`); });
});

test('wall bytes: bay, floor and counts survive the trip to the graphics chip', () => {
  const b = { id: 5, h: 33, pts: rect(0, 0, 31, 17), kind: 'apartments' }, look = F.buildingLook(b), p = F.planWalls(b, look, {}), W = F.newWalls();
  F.pushPlan(W, p.quads, look, b.id); const g = F.wallGeometry(W);
  assert.equal(g.attributes.position.count, p.quads.length * 4); assert.equal(g.index.count, p.quads.length * 6);
  p.quads.forEach((q, i) => {
    assert.ok(Math.abs(g.attributes.aFb.getX(i * 4) / 32 - q.bay) <= 1 / 64 && Math.abs(g.attributes.aFb.getY(i * 4) / 32 - q.floor) <= 1 / 64);
    assert.equal(g.attributes.aFb.getZ(i * 4), q.bays); assert.equal(g.attributes.aFb.getW(i * 4), q.floors); assert.equal(g.attributes.aFa.getX(i * 4), q.row);
  });
  const bytes = Object.values(g.attributes).reduce((s, a) => s + a.array.byteLength, g.index.array.byteLength);
  assert.ok(bytes / p.quads.length < 200, `${bytes / p.quads.length} bytes a wall (it was 264)`);
});

test('a tall building stands on a glass hall: all round, its doors on the street under a canopy, the floors above unmoved', () => {
  const b = { id: 21, kind: 'office', h: 60, pts: [{ x: 0, z: 0 }, { x: 0, z: 24 }, { x: 30, z: 24 }, { x: 30, z: 0 }] }, look = F.buildingLook(b, 'city'), street = (m) => m.z > 23, plan = F.planWalls(b, look, { ground: 2, street });
  const halls = plan.quads.filter((q) => q.row === F.ROW.lobby), above = plan.quads.filter((q) => q.row !== F.ROW.lobby); assert.equal(halls.length, 4); assert.equal(above.length, 4);
  for (const q of halls) { assert.equal(q.y1, 2 + F.LOBBY_H); assert.equal(q.floor, F.LOBBY_H); assert.ok(q.bay > 4 && q.bay < 9, `${q.bay} m a pane`); assert.ok(Math.abs((q.u1 - q.u0) - Math.round(q.u1 - q.u0)) < 1e-6, 'whole bays'); }
  for (const q of above) { assert.equal(q.y0, 2 + F.LOBBY_H); assert.equal(q.y1, 62); assert.ok(q.floor > 2.8 && q.floor < 3.9); assert.ok(Math.abs(q.floors * q.floor + F.HEAD - (60 - F.LOBBY_H)) < 1e-6, 'whole floors'); }
  const door = halls.filter((q) => q.flags & F.FLAG.door); assert.equal(door.length, 1); assert.ok(door[0].nz > 0.99, 'on the street');
  // the canopy: over the doors, out from the wall, higher than anybody riding under it
  const M = T.newTrim(); assert.equal(T.entrances(M, plan), 1); const P = []; for (let i = 0; i < M.pos.length; i += 3) P.push(M.pos.slice(i, i + 3)); const out = P.filter((p) => p[2] > 24.3), mid = (door[0].door + 0.5 - door[0].u0) * door[0].bay, x = door[0].a.x + (door[0].c.x - door[0].a.x) / 30 * mid;
  assert.ok(Math.min(...out.map((p) => p[1])) >= 5 && Math.max(...out.map((p) => p[2])) < 24 + T.CANOPY.out + 0.01); assert.ok(Math.abs((Math.min(...out.map((p) => p[0])) + Math.max(...out.map((p) => p[0]))) / 2 - x) < 0.01, 'over its doors'); assert.ok(M.nor.every(Number.isFinite));
  // not under a shop's name, on a low house or far off in the skyline
  for (const o of [{ ...b, h: 20 }, { ...b, far: true }, { ...b, shops: [{ x: 5, z: 24, slot: 1 }] }]) assert.ok(!F.planWalls(o, F.buildingLook(o, 'city'), { street }).quads.some((q) => q.row === F.ROW.lobby));
});

test('the shader splices land in this three.js, both qualities', () => {
  for (const lite of [false, true]) {
    F.FACADE_LITE.value = lite; const m = F.facadeMaterial(), sh = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader };
    m.onBeforeCompile(sh);
    assert.equal(sh.uniforms.uGlow, F.WINDOW_GLOW); assert.equal(/^#define FACADE_LITE/.test(sh.fragmentShader), lite); assert.equal(m.customProgramCacheKey(), lite ? 'facade-lite' : 'facade');
    for (const s of ['diffuseColor.rgb = kCol;', 'float roughnessFactor = mix(kRough', 'totalEmissiveRadiance += kGlow;', 'material.specularColorBlended = mix(', 'if (UNROLLED_LOOP_INDEX > 0) directLight.color *= 1.0 - kGlass;', 'radiance *= kSees;']) assert.ok(sh.fragmentShader.includes(s), s);
    assert.match(sh.vertexShader, /vFuv = uv/);
  }
  F.FACADE_LITE.value = false;
});

test('mouldings run round the ring: pushed out evenly, up and over facing the sky', () => {
  const ring = F.wallRing(rect(0, 0, 10, 6)), out = T.offsetRing(ring, 0.5);
  for (const p of out) assert.ok(Math.abs(Math.abs(p.x) - 5.5) < 1e-9 && Math.abs(Math.abs(p.z) - 3.5) < 1e-9);
  const M = T.newTrim(); T.sweep(M, ring, [[0, 5], [0.5, 5], [0.5, 6], [-0.3, 6]], [1, 1, 1]);
  assert.equal(M.idx.length / 6, 12);
  const up = (k) => M.nor[k * 12 + 1]; for (let i = 0; i < 4; i++) { assert.ok(up(i) < -0.99, 'underside faces down'); assert.ok(Math.abs(up(4 + i)) < 0.01); assert.ok(up(8 + i) > 0.99, 'top faces up'); }
});

test('fire escapes, balconies and air conditioners hang at real windows, never at street level or on blank walls', () => {
  const n = { ac: 0, escapes: 0, balconies: 0 };
  for (let id = 1; id < 400; id++) {
    const b = { id: id * 104729, h: 10 + (id % 22), pts: rect(0, 0, 9 + (id % 14), 11), kind: ['apartments', 'shop', 'yes'][id % 3] }, climate = ['city', 'brick', 'dry', 'mixed'][id % 4], look = F.buildingLook(b, climate);
    const p = F.planWalls(b, look, { ground: 1 }), H = T.hangings(p, look, b, { ground: 1, climate });
    for (const k in H) for (const o of H[k]) {
      n[k]++;
      assert.ok(o.y > 1 + 2.4, `${k} at ${o.y - 1} m is over head height`); assert.ok(o.y < 1 + b.h - 0.5, `${k} below the roof`);
      const q = p.quads.find((w) => !(w.flags & F.FLAG.blank) && w.row === look.row && Math.abs((o.x - w.a.x) * w.nx + (o.z - w.a.z) * w.nz) < 1e-6 && Math.abs(Math.sin(o.yaw) - w.nx) < 1e-6 && Math.abs(Math.cos(o.yaw) - w.nz) < 1e-6);
      assert.ok(q, 'on a wall with windows, turned to face out of it');
      const u = q.u0 + Math.hypot(o.x - q.a.x, o.z - q.a.z) / q.bay; assert.ok(Math.abs((u % 1) - 0.5) < 1e-6, 'in the middle of a bay');
    }
    if (climate === 'dry') assert.equal(H.escapes.length, 0);
  }
  assert.ok(n.ac > 100 && n.escapes > 100 && n.balconies > 100, JSON.stringify(n));
});

test('rooftop units stand on the roof, clear of its edge and of each other, also on an L-shaped one', () => {
  let n = 0;
  for (let id = 1; id < 120; id++) {
    const b = { id: id * 31, h: 12, pts: L_SHAPE, kind: 'office' }, p = F.planWalls(b, F.buildingLook(b), {}), G = T.roofGear(b, p, 12);
    for (const g of G) {
      n++; assert.equal(g.y, 12); const c = Math.cos(g.yaw), s = Math.sin(g.yaw);
      for (const [i, k] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) assert.ok(pointInPoly(g.x + (c * i * g.w + s * k * g.d) / 2, g.z + (-s * i * g.w + c * k * g.d) / 2, L_SHAPE), 'every corner on the roof');
      for (const o of G) if (o !== g) assert.ok(Math.hypot(o.x - g.x, o.z - g.z) > (Math.min(o.w, o.d) + Math.min(g.w, g.d)) / 2);
    }
  }
  assert.ok(n > 120, `${n}`);
});

test('pitched roofs: a ridge along the long side with an overhang; other outlines slope in; no room, no pitch', () => {
  const R = T.pitchedRoof(F.wallRing(rect(0, 0, 12, 8)), 6);
  assert.equal(R.gables.length, 2); assert.ok(Math.abs(R.ridge - (6 + 8 * 0.36)) < 1e-9);
  for (const g of R.gables) { assert.ok(Math.abs(g.apex.z) < 1e-9 && Math.abs(Math.abs(g.apex.x) - 6) < 1e-9, 'ridge over the middle, gables on the short ends'); assert.ok(Math.abs(g.a.x - g.c.x) < 1e-9); }
  const P = R.tris.flat(), xs = P.map((p) => Math.abs(p.x)), zs = P.map((p) => Math.abs(p.z)); assert.ok(Math.abs(Math.max(...xs) - 6.32) < 1e-6 && Math.abs(Math.max(...zs) - 4.32) < 1e-6, 'overhang');
  // the slope passes through the top of the wall: at the wall line it is at eaves height
  const [A, , rB] = R.tris[0], t = 0.32 / 4.32; assert.ok(Math.abs(A.y + (rB.y - 0.04 - A.y) * t - 6) < 0.02);
  const EIGHT = [...Array(8)].map((_, i) => ({ x: 8 * Math.cos((i * Math.PI) / 4), z: 8 * Math.sin((i * Math.PI) / 4) })), L = T.pitchedRoof(F.wallRing(EIGHT), 6); assert.ok(L && L.cap.length === 8 && L.ridge > 6.8); for (const p of L.cap) assert.ok(pointInPoly(p.x, p.z, EIGHT));
  assert.equal(T.pitchedRoof(F.wallRing([{ x: 0, z: 0 }, { x: 9, z: 0 }, { x: 9, z: 2 }, { x: 5, z: 2 }, { x: 5, z: 2.6 }, { x: 0, z: 2.6 }]), 4), null);
});

test('Kickline City: many kinds of front, shop fronts on its streets, a varied skyline', () => {
  const { blocks, town } = createCity(), street = F.streetSide(town.roads), against = F.neighbours(blocks.near), rows = new Set(), mats = new Set(); let shops = 0, off = 0;
  for (const b of blocks.near) {
    const look = F.buildingLook(b, 'city'), p = F.planWalls(b, look, { blank: against(b), street }); mats.add(look.mat);
    for (const q of p.quads) { rows.add(q.row); if (q.row === F.ROW.shop) { shops++; if (!street({ x: (q.a.x + q.c.x) / 2, z: (q.a.z + q.c.z) / 2 }, { ...q, l: len(q) }) && p.edges.some((e) => street({ x: (e.a.x + e.c.x) / 2, z: (e.a.z + e.c.z) / 2 }, e) && !e.blank)) off++; } }
  }
  assert.ok(shops > 60, `${shops} shop fronts`); assert.equal(off, 0, 'none round the back');
  assert.ok(rows.size >= 6 && mats.size >= 4, `${rows.size} fronts, ${mats.size} materials`);
});

test('one draw for all the walls, one for the mouldings, and a budget for the rest', () => {
  const ctx = { world: { base: () => 0 }, settings: { quality: 'medium' }, L: { kids: [], add(...o) { this.kids.push(...o); } }, buildHung: Scene3D.prototype.buildHung, buildTanks: Scene3D.prototype.buildTanks, buildSkyLights: Scene3D.prototype.buildSkyLights, buildCranes: Scene3D.prototype.buildCranes, swingCranes: Scene3D.prototype.swingCranes };
  const buildings = [...Array(480)].map((_, i) => ({ id: i * 7919 + 1, h: 5 + (i % 30), kind: ['yes', 'shop', 'apartments', 'house'][i % 4], pts: rect((i % 24) * 22, Math.floor(i / 24) * 20, 12, 11) }));
  Scene3D.prototype.buildBuildings.call(ctx, { buildings, imagery: null, climate: 'brick' });
  const by = Object.fromEntries(ctx.L.kids.map((m) => [m.name, (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3 * (m.isInstancedMesh ? m.count : 1)]));
  assert.ok(ctx.L.kids.length <= 10, `${ctx.L.kids.length} draws`); assert.ok(by.signArms > 500 && by.signArms < 9000 && by.blades < 5500, JSON.stringify(by));      // (8 until the shop signs over the sidewalk: two more, one of them left out from 130 m on; High measured the same, Low within a hundredth)
  { const by = (n) => ctx.L.kids.filter((k) => k.name === n), [roofs] = by('roofs'), [flats] = by('flats'); assert.ok(flats && by('flats').length === 1 && by('roofs').length <= 1 && !flats.castShadow && flats.receiveShadow, 'flat roofs: one draw, no shadow of their own, or they stripe themselves when the sun is low'); if (roofs) assert.ok(roofs.castShadow); } assert.ok(by.walls < 9000 && by.trim < 66000, JSON.stringify(by));      // (6,000 and 60,000 before the bay windows, here on all four sides; 64,000 before the moldings on brick houses, 12 to 24 each: New York measured the same on Low)
  assert.ok(Object.values(by).reduce((a, c) => a + c, 0) < 156000, JSON.stringify(by));      // (151,000 until the moldings on brick houses; 130,000 until the little roofs over front doors came: 28 to 32 each, and the flower boxes, 60 each; both measured even in speed on Low and High; 135,000 until the bay windows: 18 to 20 each; 140,000 until the shop signs: 18 to 46 each, left out from afar)
  // (New York: the tanks on the roofs are two draws more, and light)
  assert.ok(!by.tanks); ctx.L.kids = []; Scene3D.prototype.buildBuildings.call(ctx, { buildings, imagery: null, climate: 'brick', tanks: true }); const T = ctx.L.kids.filter((m) => /anks$/.test(m.name)); assert.deepEqual(T.map((m) => m.name), ['tanks', 'farTanks']); assert.ok(T[0].count + T[1].count > 60); assert.ok(T.reduce((n, m) => n + m.count * m.geometry.index.count / 3, 0) < 30000);
});

test('arches and the stone foot have room: no window starts below the top of the foot, no arch comes down past half its window', async () => {
  const { ROWS, ROW, opening, facadeRhythm, ARCH, BASE } = await import('../src/facade.js');
  for (let id = 1; id < 400; id++) { const { bay, floor } = facadeRhythm(id); ROWS.forEach((r, i) => {
    if (r.kind !== 0) return; const o = opening(i, bay, floor), foot = r.trim > 0.9 ? BASE.house : BASE.other; assert.ok(floor / 2 - o.hh > foot, `${r.name}: glass at ${(floor / 2 - o.hh).toFixed(2)}, foot ${foot}`);
    if (r.ledge && r.trim < 0.9) assert.ok(ARCH.rise < o.hh * 0.5);
  }); }
  assert.ok(ROW.dressed > 0);
});

test('a shop one storey high: its side windows sit in the middle of the wall, not low down on a tall blank one', async () => {
  const { planWalls, buildingLook, HEAD, SHOP_H } = await import('../src/facade.js'); let seen = 0;
  for (let id = 1; id < 60; id++) for (const h of [4.2, 5, 5.6]) { const b = { id, h, kind: 'shop', pts: [{ x: 0, z: 0 }, { x: 12, z: 0 }, { x: 12, z: 9 }, { x: 0, z: 9 }] }, look = buildingLook(b), p = planWalls(b, look, { ground: 0, roof: h, street: (m) => m.z < 1 }); if (!look.shopfront) continue; seen++; const side = p.quads.filter((q) => q.row === look.row && !(q.flags & 1)); assert.ok(side.length >= 3); for (const q of side) { assert.equal(q.floors, 1); assert.ok(Math.abs(q.floor - Math.max(SHOP_H, h - HEAD)) < 1e-9, `${h}: ${q.floor}`); } }
  assert.ok(seen > 60, String(seen));
});

test('the lamp by a front door hangs on wall: between the door and the next window, whatever the windows are', async () => {
  const { ROWS, opening, facadeRhythm, PORCH } = await import('../src/facade.js');
  for (let id = 1; id < 400; id++) { const { bay, floor } = facadeRhythm(id); ROWS.forEach((r, i) => { if (r.kind !== 0) return; const door = r.ledge && r.trim > 0.9 ? 0.5 : 0.85, at = door + PORCH.off, shut = r.shut ? opening(i, bay, floor).hw * 0.96 + 0.03 : 0; assert.ok(at - 0.085 > door + 0.05); assert.ok(at + 0.085 < bay * 0.93 - opening(i, bay, floor).hw - shut || r.name === 'ribbon' && at + 0.085 < bay - opening(i, bay, floor).hw, `${r.name} bay ${bay.toFixed(2)}`); }); }
  assert.ok(PORCH.up > 1.7 && PORCH.up < 2.4 && PORCH.on > 0.5 && PORCH.on < 1);
});

test('plaster is sandy: its lumps are a centimeter wide, lean less than brick edges do, and do not repeat in rows', () => {
  const px = F.wallTexels(), W = 256, at = (L, x, y, c) => px[(L * W * W + (y & 255) * W + (x & 255)) * 4 + c] - 128, mean = (f) => { let s = 0; for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) s += f(x, y); return s / (W * W); };
  const lean = mean((x, y) => Math.hypot(at(1, x, y, 1), at(1, x, y, 2))) / 127, alike = (d) => mean((x, y) => at(1, x, y, 1) * at(1, x + d, y, 1)) / mean((x, y) => at(1, x, y, 1) ** 2);
  assert.ok(lean > 0.015 && lean < 0.07, `${lean.toFixed(3)}`); assert.ok(alike(2) < 0.35, `16 mm on it is another lump: ${alike(2).toFixed(2)}`); assert.ok(Math.abs(alike(64)) < 0.2, `${alike(64).toFixed(2)}`);
  assert.ok(F.GRAIN.seen[0] < F.GRAIN.seen[1] && 1 / (F.GRAIN.at * W) < 0.002, 'the close-up grain is under 2 mm a pixel');
});

test('Low\'s windows give back the sky: a tenth of it seen straight on, no wall that shines edge-on; glass towers the real sky', async () => {
  const s = (await import('node:fs')).readFileSync(new URL('../src/facade.js', import.meta.url), 'utf8'), lite = s.slice(s.indexOf("// (a window's sky is pale"), s.indexOf('totalEmissiveRadiance += fogColor * vec3(0.72, 0.86, 1.05)'));
  const v = [...lite.matchAll(/vec3\(([\d.]+), ([\d.]+), ([\d.]+)\)/g)].map((m) => m.slice(1).map(Number)), [low, high] = v, flat = +lite.match(/kFr \* ([\d.]+)\)/)[1];
  // (a pane's own share, kF0, is 0.10)
  for (const c of low) assert.ok(0.10 * c > 0.085 && 0.10 * c < 0.10); assert.ok(high[2] > high[1] && high[1] > high[0] && high[2] > low[2] && high[0] < low[0] * 0.6, 'bluer higher up');
  assert.ok(0.10 + 0.9 * flat < 0.4, 'most of a pane is behind its reveal there');
  // a tower: the sky the dome has at that height, weaker the lower it looks, so it is never brighter than the sky itself (F0 of clear glass 0.34, of the bluest 0.34 + 1.6 x tint)
  const [, lo, up] = lite.match(/kSkyAt\(max\(kR\.y, 0\.0\), dot\(kR, uSkySunDir\)\) \* \(kF0 \/ kSky \+ \(1\.0 - kF0\) \* kFr\) \* \(([\d.]+) \+ ([\d.]+) \* kSky\)/).map(Number); assert.ok(lo + up < 0.5 && lo + 0.22 * up > 0.5 * (lo + up), 'dark at its foot, or a mirror');
  assert.match(s, /kHang \*= kSheer \? 0\.0 : 1\.0 - smoothstep\(0\.10, 0\.30, max\(kFw\.x, kFw\.y\)\)/);
});

test('Low has goods and people in its shops too, from a few steps away: clothes, tables and fruit, and boxes for the rest; High has all of them', async () => {
  const s = (await import('node:fs')).readFileSync(new URL('../src/facade.js', import.meta.url), 'utf8'), a = s.indexOf('vec3 fRoom('), end = s.indexOf('#endif', a), stock = s.indexOf('vec4 fStock(');
  assert.ok(end > a && stock > end);
  // (what each of them is given to build: all the kinds are most of the shader, and on a slow phone the first picture waited for them)
  const code = s.slice(stock, s.indexOf('`;', stock)), given = (lite) => { let on = true; return code.split('\n').filter((l) => { if (/^\s*#ifndef FACADE_LITE/.test(l)) { on = !lite; return false; } if (/^\s*#endif/.test(l)) { on = true; return false; } return on; }).join('\n'); };
  const kinds = (g) => [...new Set([...g.matchAll(/if \(((?:k == \d+(?: \|\| )?)+)\) \{/g)].flatMap((m) => m[1].match(/\d+/g).map(Number)))].sort((p, q) => p - q), few = given(true), all = given(false);
  assert.deepEqual(kinds(few), [1, 3, 6]); assert.deepEqual(kinds(all), Array.from({ length: 22 }, (_, i) => i + 1)); assert.ok(few.length < all.length * 0.4, `${few.length} of ${all.length}`);
  for (const g of [few, all]) { assert.equal(g.split('{').length, g.split('}').length, 'every bracket has its other half'); assert.match(g, /\}\s+else \{\s+\/\/ boxes and tins in stacks/); }
  const [low, high] = [...s.matchAll(/const float kFrom = ([\d.]+);/g)].map((m) => +m[1]); assert.ok(low > high && low >= 40 && low <= 60);
  // (points to a meter: at 48, on a phone 900 points high with the usual lens, that is 13 m and nearer)
  const far = 900 / 2 / Math.tan(36 * Math.PI / 180) / low; assert.ok(far > 10 && far < 16, `${far}`);
});

test('ground floors have iron bars before their windows where people put them up, and nowhere else', async () => {
  const { BUILT, builtIn, climateOf } = await import('../src/region.js'), fs = await import('node:fs'), s = fs.readFileSync(new URL('../src/facade.js', import.meta.url), 'utf8'), r = fs.readFileSync(new URL('../src/render.js', import.meta.url), 'utf8');
  assert.ok(builtIn(climateOf(-22.86, -43.34)).bars > 0.5, 'Rio'); assert.ok(builtIn(climateOf(41.38, 2.17)).bars > 0.2, 'Barcelona'); for (const k of ['city', 'mixed', 'brick', 'london', 'oldbrick', 'euro', 'paris', 'nordic', 'asia', 'bayarea']) assert.ok(!builtIn(k).bars, k); assert.ok(Object.values(BUILT).every((q) => !(q.bars > 1)));
  assert.match(r, /WINDOW_BARS\.value = builtIn\(geo\.climate\)\.bars \|\| 0;/); assert.equal(F.WINDOW_BARS.value, 0);
  const m = F.facadeMaterial(), sh = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader }; m.onBeforeCompile(sh); assert.equal(sh.uniforms.uBars, F.WINDOW_BARS);
  const g = s.match(/bool kGrille = ([^;]+);/)[1]; for (const need of ['kGround', 'kCell.y < 0.5', 'kKind == 0.0', 'kShop < 0.5', '!kLobby', 'uBars']) assert.ok(g.includes(need), need);
  // which house has them goes by its own number: about the share asked for (kSeed is a byte)
  let n = 0; for (let i = 0; i < 256; i++) n += (i / 255 * 7.7) % 1 < 0.7 ? 1 : 0; assert.ok(Math.abs(n / 256 - 0.7) < 0.06, `${n / 256}`);
});

test('a front door has the measures of a real one, and what is on it finds room', async () => {
  const { DOOR: D, PORCH, facadeRhythm, ROWS, opening } = await import('../src/facade.js');
  assert.ok(D.leaf >= 1.98 && D.leaf <= 2.1); assert.ok(D.handle >= 0.9 && D.handle <= 1.1, 'a hand finds the handle'); assert.ok(D.slot >= 0.7 && D.slot <= 1.7);
  for (const half of [D.half - D.jamb, D.wide / 2 - 0.03]) assert.ok(2 * half >= 0.75 && 2 * half <= 1, `a leaf is ${2 * half} m wide`);
  // six panels: one over the other with wood between them, the letter slot on that wood; the light sits over the leaf, inside the opening
  D.panels.forEach(([m, h], i) => { assert.ok(m - h > (i ? D.panels[i - 1][0] + D.panels[i - 1][1] + 0.06 : 0.15), `panel ${i}`); assert.ok(m + h < D.leaf - 0.06); assert.ok(Math.abs(m - D.slot) > h + 0.02, 'letters go through wood'); });
  assert.ok(D.light[0] - D.light[1] >= D.leaf + 0.03 && D.light[0] + D.light[1] <= 2 * D.tall - 0.05);
  assert.ok(D.makes.every((m, i) => m > (D.makes[i - 1] || 0.1) && m < 0.95)); assert.ok(1 - D.steel > 0.2);
  // the band and the ledge round it end before the lamp beside it, and before the next window
  assert.ok(PORCH.off - 0.085 > D.led, `${PORCH.off}`);
  for (let id = 1; id < 400; id++) { const { bay, floor } = facadeRhythm(id); ROWS.forEach((r, i) => { if (r.kind !== 0 || r.name === 'ribbon') return; const half = r.ledge && r.trim > 0.9 ? D.half : D.wide; assert.ok(half + D.led < bay - opening(i, bay, floor).hw, `${r.name} ${bay}`); }); }
});

test('a low sun blazes in a few panes of a tower, and from afar in their mean: as bright on the whole at any distance', async () => {
  const { readFileSync } = await import('node:fs'), src = readFileSync(new URL('../src/facade.js', import.meta.url), 'utf8'), m = src.match(/kPane = mix\(([\d.]+) \+ ([\d.]+) \* q \* q, ([\d.]+),/); assert.ok(m); const [a, b, far] = m.slice(1).map(Number); let sum = 0, bright = 0; const n = 1000;
  for (let i = 0; i < n; i++) { const q = ((i + 0.5) / n) ** 2, v = a + b * q * q; sum += v / n; if (v > 2 * far) bright++; } assert.ok(Math.abs(sum - far) < 0.01, `${sum.toFixed(3)} near, ${far} afar`); assert.ok(bright > n * 0.1 && bright < n * 0.3, `${bright} of ${n} panes`); assert.match(src, /directSpecular \*= mix\(1\.0, kPane, kGlass\)/);
});
