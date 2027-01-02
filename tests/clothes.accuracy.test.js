// What people have on for the weather (src/clothes.js, peopleview.js): warmer clothes the colder it is and never both shorts and a coat, always the same
// for the same person, as they were where there is no weather; the shader reads the numbers back; nobody changes while you look at them.
import test from 'node:test'; import assert from 'node:assert/strict'; import * as THREE from '../vendor/three.module.min.js';
import { dressed, FEEL, BIT, COATS, seaside } from '../src/clothes.js'; import { personLook } from '../src/people.js'; import { PeopleView, personGeometry, kindOf, HEAD } from '../src/peopleview.js';
const many = Array.from({ length: 600 }, (_, i) => personLook(11, i).look), has = (k, bit) => Math.floor(k / bit) % 2 === 1, at = (t) => many.map((l) => dressed(l, t)), share = (L, f) => L.filter(f).length / L.length;

test('the colder the more: shorts in the heat, sleeves when it is cool, then coats, scarves, hats', () => {
  const S = (t) => { const L = at(t); return { shorts: share(L, (q) => has(q.on, BIT.shorts)), sleeves: share(L, (q) => q.sleeves), coat: share(L, (q) => has(q.on, BIT.coat)), scarf: share(L, (q) => has(q.on, BIT.scarf)), hat: share(L, (q) => has(q.on, BIT.hat)) }; };
  assert.deepEqual(S(32), { ...S(32), sleeves: 0, coat: 0, scarf: 0, hat: 0 }); assert.ok(Math.abs(S(32).shorts - 0.6) < 0.06); assert.deepEqual(S(-8), { ...S(-8), shorts: 0, sleeves: 1, coat: 1, hat: 1 }); assert.ok(Math.abs(S(-8).scarf - 0.5) < 0.06);
  let was = S(-20); for (let t = -19; t < 40; t++) { const q = S(t); assert.ok(q.shorts >= was.shorts && q.coat <= was.coat && q.hat <= was.hat && q.scarf <= was.scarf && q.sleeves <= was.sleeves, `${t}`); assert.ok(at(t).every((p) => !(has(p.on, BIT.shorts) && (p.sleeves || has(p.on, BIT.coat))) && (!has(p.on, BIT.hat) || (has(p.on, BIT.coat) && !p.cap)) && (!has(p.on, BIT.coat) || p.sleeves)), `${t}`); was = q; }
  // on a day in between not everybody agrees; a mild one is as it always was
  for (const k of ['coat', 'hat']) { const v = S(FEEL[k])[k]; assert.ok(v > 0.35 && v < 0.65, `${k} ${v}`); } const mild = at(16.9); assert.ok(share(mild, (q) => !q.on || q.on < BIT.wool * 8) === 1 && share(mild, (q) => has(q.on, BIT.coat) || has(q.on, BIT.shorts)) === 0);
});

test('the same person has the same on; without weather nothing changes; colors are real ones', () => {
  for (const l of many.slice(0, 50)) { assert.deepEqual(dressed(l, 2), dressed({ ...l }, 2)); assert.deepEqual(dressed(l, null), { ...l, on: 0 }); assert.equal(kindOf(dressed(l, null)), kindOf(l)); assert.equal(dressed(l, undefined).on, 0); const c = dressed(l, -5); assert.ok(COATS.includes(c.top)); assert.deepEqual([c.skin, c.hair, c.legs, c.bag, c.cut], [l.skin, l.hair, l.legs, l.bag, l.cut]); }
  assert.ok(new Set(at(-5).map((q) => q.top)).size === COATS.length); assert.equal(has(dressed({ ...many[0], helmet: true }, -9).on, BIT.hat), false, 'a helmet, no hat under it');
});

test('one number carries it all: exact in a 32-bit float, and the shader asks for the same bits', () => {
  for (const t of [-9, 5, 30]) for (const q of at(t)) { const k = kindOf(q) + 64 + 128 + 256 + 1024 + 2048; assert.equal(Math.fround(k), k); assert.ok(k < 2 ** 24); for (const b in BIT) if (b !== 'wool') assert.equal(has(k, BIT[b]), has(q.on, BIT[b])); assert.equal(has(k, 4), !!q.sleeves); assert.equal(has(k, 16), !!q.bag); }
  const V = new PeopleView({ max: 2 }), sh = { vertexShader: '#include <common>\n#include <beginnormal_vertex>\n#include <begin_vertex>', fragmentShader: '#include <common>\n#include <color_fragment>\n#include <roughnessmap_fragment>\n#include <lights_fragment_begin>', uniforms: {} }; V.mesh.material.onBeforeCompile(sh);
  for (const b of ['shorts', 'coat', 'scarf', 'hat']) assert.match(sh.vertexShader, new RegExp(`has\\(${BIT[b]}\\.0\\)`), b); assert.match(HEAD, new RegExp(`aWalk\\.w / ${BIT.wool}\\.0\\), 8\\.0`));
});

test('the coat hangs from the jacket round the thighs, the scarf round the neck, the hat over the hair', () => {
  for (const far of [false, true]) {
    const g = personGeometry(false, far).attributes, box = (slot, part = null) => { const b = new THREE.Box3(), v = new THREE.Vector3(); for (let i = 0; i < g.position.count; i++) if (g.aTag.getX(i) === slot && (part === null || g.aTag.getY(i) === part)) b.expandByPoint(v.fromBufferAttribute(g.position, i)); return b; }, top = box(1, 0), hem = box(10), scarf = box(11), hat = box(12), hair = box(3), eyes = 1.56;
    assert.ok(hem.max.y > top.min.y + 0.01 && hem.min.y > 0.6 && hem.min.y < 0.75, 'no gap, above the knee'); assert.ok(hem.max.x > box(2, 1).max.x - 0.012 && hem.max.x < 0.23, 'round both thighs');
    assert.ok(scarf.min.y > 1.1 && scarf.max.y < 1.56 && scarf.max.z > 0.1, 'one end down the front'); assert.ok(hat.min.y > eyes + 0.06 && hat.max.y > hair.max.y && hat.max.y < 1.86, `${hat.min.y} ${hat.max.y} ${hair.max.y}`);
  }
});

test('nobody changes while you look at them', () => {
  const cam = new THREE.PerspectiveCamera(60, 1.5, 0.1, 200), V = new PeopleView({ max: 4 }), P = (i, x, z) => ({ ...personLook(3, i), x, z, dx: 0, dz: 1, phase: 0, amp: 0, alarm: 0 }), near = P(0, 0, -6), behind = P(1, 0, 8), far = P(2, 0, -60), F = [near, behind, far];
  cam.position.set(0, 1.6, 0); cam.updateMatrixWorld(true); const coat = (w) => has(V.wears.get(w).c.on, BIT.coat), look = () => { V.update(F, () => 0, cam.position); V.cull(cam); };
  V.temp = 30; look(); assert.deepEqual(F.map(coat), [false, false, false]); V.temp = -10; look(); assert.deepEqual(F.map(coat), [false, true, true]); near.z = 6; look(); assert.equal(coat(near), true); near.z = -6; look(); assert.equal(coat(near), true); assert.equal(V.mesh.count, 1);
  const c = new THREE.Color().setStyle(V.wears.get(near).c.top); assert.ok(Math.abs(V.wear.top.array[0] - c.r) < 1e-6, 'and the coat is drawn in its color');
});

test('how warm it usually is, by latitude and month', () => { const on = (lat, m) => seaside(lat, new Date(Date.UTC(2027, m, 15))); assert.ok(on(34, 7) > 24 && on(34, 0) < 20); assert.ok(on(60, 0) < 5 && on(60, 6) > 15); assert.ok(on(-34, 0) > on(-34, 6) + 8); });
