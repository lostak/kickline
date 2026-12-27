// Another kind of picture made ready beside the one you see (src/swap.js): a few programs a frame, the old picture untouched, nothing forgotten
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.min.js';
import { Swap, SWAP, TRY, sameKind, kindOf } from '../src/swap.js';

// a renderer that keeps a list of what is asked of it. slow: polls until a program is built; ms: what starting one costs
function fake({ slow = 2, ms = 1 } = {}) {
  const props = new Map(), programs = new Map(), log = []; let t = 0, target = null, kind = 'old';
  const R = {
    log, info: { programs: [] }, shadowMap: { enabled: false, autoUpdate: true }, now: () => t, wait: (d) => { t += d; }, kind: (k) => { kind = k; },
    properties: { get: (m) => { if (!props.has(m)) props.set(m, {}); return props.get(m); } }, getRenderTarget: () => target, setRenderTarget: (v) => { target = v; }, setScissor() {}, setScissorTest(on) { log.push(['scissor', on]); },
    compile(what, camera, scene) { assert.ok(scene.isScene); what.traverse((o) => { const key = `${kind}|${o.material.uuid}|${kindOf(o)}|${target ? 'pass' : 'canvas'}`; if (!programs.has(key)) { let left = slow; t += ms; const p = { key, isReady: () => --left < 0 }; programs.set(key, p); R.info.programs.push(p); } R.properties.get(o.material).currentProgram = programs.get(key); log.push(['compile', key]); }); },
    render(scene, camera) { const drawn = []; scene.traverseVisible((o) => { if (o.isMesh && o.layers.test(camera.layers)) drawn.push(o); }); log.push(['render', kind, drawn.map((o) => o.name), target]); },
  };
  return R;
}
const mesh = (name, mat = new THREE.MeshLambertMaterial()) => { const m = new THREE.Mesh(new THREE.BoxGeometry(), mat); m.name = name; return m; };
function town(n) { const scene = new THREE.Scene(); for (let i = 0; i < n; i++) scene.add(mesh(`m${i}`)); scene.add(new THREE.DirectionalLight()); return scene; }
const setup = (R, scene, o = {}) => new Swap(R, { as: (f) => { R.kind('new'); try { f(); } finally { R.kind('old'); } }, scene, camera: new THREE.PerspectiveCamera(), now: R.now, ...o });

test('two pictures are of one kind only if all four things that programs depend on are the same', () => {
  const a = { shadows: true, env: true, post: false, lite: false }; assert.ok(sameKind(a, { ...a })); for (const k in a) assert.equal(sameKind(a, { ...a, [k]: !a[k] }), false, k); assert.equal(sameKind(null, a), false);
});

test('a few programs a frame, each tried out once it is built, and done only when none is missing', () => {
  const R = fake(), scene = town(20), S = setup(R, scene); let frames = 0, before = 0;
  while (!S.step()) { frames++; const made = R.info.programs.length; assert.ok(made - before <= SWAP.MOST, `${made - before} in a frame`); before = made; assert.ok(frames < 200); }
  assert.equal(R.info.programs.length, 20); assert.ok(R.info.programs.every((p) => p.key.startsWith('new')));
  const tried = R.log.filter((l) => l[0] === 'render'); assert.equal(tried.length, 20); assert.ok(tried.every((l) => l[1] === 'new' && l[2].length === 1), 'one thing alone at a time'); assert.equal(new Set(tried.map((l) => l[2][0])).size, 20);
});

test('on a device that is slow to start them it is one a frame', () => {
  const R = fake({ ms: 30 }), S = setup(R, town(6)); let before = 0; while (!S.step()) { assert.ok(R.info.programs.length - before <= 1); before = R.info.programs.length; } assert.equal(before, 6);
});

test('the same material on another kind of mesh is another program; the same on the same is not asked twice', () => {
  const R = fake(), scene = new THREE.Scene(), mat = new THREE.MeshLambertMaterial(), many = new THREE.InstancedMesh(new THREE.BoxGeometry(), mat, 2), shade = mesh('c', mat); shade.receiveShadow = true;
  scene.add(mesh('a', mat), mesh('b', mat), many, shade); const S = setup(R, scene); while (!S.step()); assert.equal(R.info.programs.length, 3); assert.equal(R.log.filter((l) => l[0] === 'compile').length, 3);
});

test('what is there already costs no trial, and going back to a picture you had is nearly at once', () => {
  const R = fake(), scene = town(30); let S = setup(R, scene); while (!S.step()); const made = R.info.programs.length, tried = R.log.filter((l) => l[0] === 'render').length;
  S = setup(R, scene); let frames = 0; while (!S.step()) frames++; assert.ok(frames <= 2, `${frames}`); assert.equal(R.info.programs.length, made); assert.equal(R.log.filter((l) => l[0] === 'render').length, tried);
});

test('nothing of the picture you see is changed by a trial', () => {
  const R = fake(), scene = town(3), hidden = mesh('hidden'), camera = new THREE.PerspectiveCamera(), target = new THREE.WebGLRenderTarget(8, 6); hidden.visible = false; scene.add(hidden); scene.children[0].layers.set(8);
  const was = scene.children.filter((o) => o.isMesh).map((o) => [o.layers.mask, o.frustumCulled, o.visible]), S = setup(R, scene, { camera, target }); while (!S.step()) { assert.equal(camera.layers.mask, 1); assert.equal(R.getRenderTarget(), null); assert.equal(target.scissorTest, false); assert.deepEqual(target.scissor.toArray(), [0, 0, 8, 6]); }
  assert.deepEqual(scene.children.filter((o) => o.isMesh).map((o) => [o.layers.mask, o.frustumCulled, o.visible]), was); assert.equal(scene.matrixWorldAutoUpdate, true); assert.equal(R.shadowMap.autoUpdate, true);
  assert.ok(R.info.programs.every((p) => p.key.endsWith('pass'))); assert.equal(R.info.programs.length, 4, 'what is out of sight is made as well'); assert.ok(!R.log.some((l) => l[0] === 'render' && l[2].includes('hidden')), 'but not drawn');
});

test('the first shadow map is tried out too, by what throws a shadow', () => {
  const R = fake(), scene = town(2), sun = scene.children.find((o) => o.isLight), asked = []; scene.children[0].castShadow = true; sun.shadow.autoUpdate = true; const draw = R.render; R.render = (s, c) => { asked.push([sun.shadow.needsUpdate, sun.shadow.autoUpdate]); draw(s, c); };
  const S = setup(R, scene, { sun }); while (!S.step()); assert.deepEqual(asked, [[true, false], [false, false]]); assert.equal(sun.shadow.autoUpdate, true); assert.equal(sun.shadow.needsUpdate, false); assert.ok(sun.shadow.camera.layers.isEnabled(TRY));
});

test('what comes into the scene meanwhile is made as well, what leaves it is forgotten', () => {
  const R = fake(), scene = town(8), S = setup(R, scene); S.step(); S.step(); const late = mesh('late'); scene.add(late); scene.remove(scene.children[7]); while (!S.step());
  assert.ok(R.info.programs.some((p) => p.key.includes(late.material.uuid))); assert.equal(R.info.programs.length, 8);
});

test('the passes after the picture come too, and a driver that never finishes does not hold it for ever', () => {
  const R = fake(), pass = new THREE.ShaderMaterial(), p = { isReady: () => true }; R.properties.get(pass).currentProgram = p; let asked = 0; const S = setup(R, town(1), { more: [() => { asked++; return pass; }] }); while (!S.step()); assert.equal(asked, 1);
  const Q = fake({ slow: Infinity }), D = setup(Q, town(3)); let n = 0; while (!D.step()) { Q.wait(100); n++; assert.ok(n < 1000); } assert.ok(Q.now() > SWAP.GIVEUP && Q.now() < SWAP.GIVEUP + 500);
});
