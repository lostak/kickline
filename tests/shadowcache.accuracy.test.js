// Cached sun shadows: the snap grid lines up with shadow texels, the level is redrawn only when
// something about it changes, and moving casters are drawn on top every frame.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.min.js';
import { snapShadow, shadowAxes, ShadowCache, SNAP_TEXELS, DYN_LAYER, SLICE_LAYER, SLICE_TRIS, FAR_JUMP, Z_STEPS, ASIDE_LAYER, aside, back, castAside, solidShadow, solidGap, SOLID } from '../src/shadowcache.js';

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const OFFSETS = [new THREE.Vector3(-80, 40, -30), new THREE.Vector3(35, 75, -45)];   // dusk, day

test('shadow axes are the shadow camera axes three builds with lookAt', () => {
  for (const o of OFFSETS) {
    const cam = new THREE.OrthographicCamera();
    cam.position.copy(o); cam.lookAt(0, 0, 0); cam.updateMatrixWorld();
    const e = cam.matrixWorld.elements, ax = shadowAxes(o);
    for (const [k, col] of [['x', 0], ['y', 4], ['z', 8]]) {
      for (let i = 0; i < 3; i++) assert.ok(Math.abs(ax[k][i] - e[col + i]) < 1e-9, `${k}[${i}]`);
    }
  }
});

test('snapped centres sit on a whole-texel grid and stay within half a step of the rider', () => {
  const texel = 90 / 2048, step = texel * SNAP_TEXELS;
  assert.ok(step > 8 && step < 9, 'about 8.4 m with the 90 m, 2048 map');
  for (const o of OFFSETS) {
    const ax = shadowAxes(o);
    for (let i = 0; i < 400; i++) {
      const p = { x: Math.sin(i * 1.3) * 380, y: Math.cos(i * 0.7) * 12, z: Math.cos(i * 2.1) * 380 };
      const q = snapShadow(p, o, step), d = [q.x, q.y, q.z];
      for (const k of ['x', 'y', 'z']) {
        const t = dot(d, ax[k]) / texel;
        assert.ok(Math.abs(t - Math.round(t)) < 1e-6, 'whole texels along ' + k);
        const off = dot([p.x - q.x, p.y - q.y, p.z - q.z], ax[k]);
        const s = k === 'z' ? step * Z_STEPS : step;
        assert.ok(Math.abs(off) <= s / 2 + 1e-9, 'rider within half a step along ' + k);
      }
      // the rider is always well inside the 90 m box, so nothing near them loses its shadow
      const across = Math.hypot(dot([p.x - q.x, p.y - q.y, p.z - q.z], ax.x), dot([p.x - q.x, p.y - q.y, p.z - q.z], ax.y));
      assert.ok(across <= step / Math.SQRT2 + 1e-9 && 45 - across > 39, 'at least 39 m of shadow around the rider');
    }
  }
});

test('the snap key only changes when the rider crosses a grid line', () => {
  const step = 90 / 2048 * SNAP_TEXELS, o = OFFSETS[0];
  let key = snapShadow({ x: 0, y: 0, z: 0 }, o, step).key, changes = 0;
  // skate 100 m in a straight line in 5 cm steps
  for (let s = 0.05; s <= 100; s += 0.05) {
    const k = snapShadow({ x: s * 0.8, y: 0, z: s * 0.6 }, o, step).key;
    if (k !== key) { changes++; key = k; }
  }
  // the path's extent along the image axes bounds the number of grid lines it can cross
  const ax = shadowAxes(o), dir = [0.8, 0, 0.6];
  const lines = ['x', 'y', 'z'].reduce((n, k) => n + Math.ceil(Math.abs(dot(dir, ax[k])) * 100 / (k === 'z' ? step * Z_STEPS : step)) + 1, 0);
  assert.ok(changes > 0 && changes <= lines, `${changes} refreshes for 100 m (max ${lines})`);
  assert.ok(changes <= 20, `${changes} level redraws per 100 m skated, was one every frame`);
  assert.notEqual(snapShadow({ x: 0, y: 0, z: 0 }, OFFSETS[0], step).key, snapShadow({ x: 0, y: 0, z: 0 }, OFFSETS[1], step).key, 'a new sun means new shadows');
});

// A renderer stand-in that follows three r187's rules for what each render call draws: lights and
// objects are picked by the camera's layers; a light's shadow pass runs inside render() unless the
// shadow has autoUpdate and needsUpdate both off; casters are tested against the shadow camera's
// layers when those carry any bit besides layer 0, else against the main camera's.
function fakeRenderer() {
  const log = [];
  const R = {
    log, autoClear: true, rt: null, fail: false, glErrors: [],
    getContext: () => ({ getError: () => (R.glErrors.length ? R.glErrors.shift() : 0) }),
    shadowMap: { enabled: true },
    getRenderTarget: () => R.rt,
    setRenderTarget: (t) => { R.rt = t; },
    copyTextureToTexture: (a, b, region = null, at = null) => log.push({ pass: 'copy', from: a, to: b, region: region && region.clone(), at: at && at.clone() }),
    render(scene, cam) {
      scene.updateMatrixWorld();                 // three does this at the start of every render
      const lights = []; scene.traverseVisible((o) => { if (o.isLight && o.castShadow && o.layers.test(cam.layers)) lights.push(o); });
      for (const L of lights) {
        const sh = L.shadow;
        if (sh.autoUpdate === false && sh.needsUpdate === false) continue;
        if (R.fail) throw new Error('boom');
        if (!sh.map) { sh.map = new THREE.WebGLRenderTarget(sh.mapSize.x, sh.mapSize.y); sh.map.depthTexture = new THREE.DepthTexture(sh.mapSize.x, sh.mapSize.y); }
        L.updateMatrixWorld(); L.target.updateMatrixWorld(); sh.updateMatrices(L);
        const by = (sh.camera.layers.mask & ~1) !== 0 ? sh.camera.layers : cam.layers;
        const drawn = []; scene.traverseVisible((o) => { if (o.isMesh && o.castShadow && o.layers.test(by)) drawn.push(o.name); });
        log.push({ pass: 'static', drawn, rt: R.rt });
        sh.needsUpdate = false;
      }
      const drawn = []; scene.traverseVisible((o) => { if (o.isMesh && o.layers.test(cam.layers)) drawn.push(o.name); });
      log.push({ pass: cam.isOrthographicCamera ? 'overlay' : 'main', drawn, rt: R.rt, autoClear: R.autoClear, override: scene.overrideMaterial });
    },
  };
  return R;
}

function rig() {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera();
  const sun = new THREE.DirectionalLight(); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  sun.position.set(10, 20, 5);
  Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 1, far: 60 }); sun.shadow.camera.updateProjectionMatrix();
  scene.add(sun, sun.target);
  const level = new THREE.Group(); scene.add(level);
  const box = () => new THREE.BoxGeometry(1, 1, 1);
  const ground = new THREE.Mesh(box()); ground.name = 'ground'; ground.castShadow = true; level.add(ground);
  const wall = new THREE.Mesh(box()); wall.name = 'wall'; wall.castShadow = true; level.add(wall);
  const decal = new THREE.Mesh(box()); decal.name = 'decal'; level.add(decal);                 // casts nothing
  const rider = new THREE.Group(); scene.add(rider);
  const body = new THREE.Mesh(box()); body.name = 'body'; body.castShadow = true; rider.add(body);
  rider.position.set(2, 0.5, 1); body.position.set(0, 0.4, 0); body.scale.set(0.5, 1.8, 0.3);
  const tag = new THREE.Mesh(box()); tag.name = 'tag'; rider.add(tag);                            // casts nothing
  const sky = new THREE.Mesh(box()); sky.name = 'sky'; scene.add(sky);
  const R = fakeRenderer();
  const cache = new ShadowCache(R, scene, camera, sun, () => level);
  return { scene, sun, level, rider, body, R, cache, box };
}

test('first frame draws the level alone, keeps a copy, then draws the rider on top', () => {
  const { R, cache, sun, body } = rig();
  assert.equal(cache.prepare(), true);
  const [st, probe, cp, ov] = R.log;
  assert.deepEqual(st.drawn, ['ground', 'wall'], 'rider left out of the cached pass');
  assert.equal(probe.pass, 'main'); assert.deepEqual(probe.drawn, [], 'the probe pass draws no objects');
  assert.equal(probe.rt, cache.probe, 'probe pass goes to a 1x1 target, not the screen'); assert.equal(probe.autoClear, false);
  assert.equal(cp.pass, 'copy'); assert.equal(cp.from, sun.shadow.map.depthTexture); assert.equal(cp.to, cache.cache.depthTexture);
  assert.equal(ov.pass, 'overlay'); assert.deepEqual(ov.drawn, ['body'], 'only moving casters in the overlay');
  assert.equal(ov.rt, sun.shadow.map); assert.equal(ov.autoClear, false, 'overlay must not wipe the cached depth');
  assert.equal(ov.override, cache.depth);
  assert.equal(sun.shadow.autoUpdate, false, "three's own pass is off while the cache runs it");
  assert.equal(body.castShadow, true, 'rider still casts');
  assert.equal(body.layers.isEnabled(DYN_LAYER), false, 'overlay layer cleaned up');
  assert.equal(sun.shadow.camera.layers.mask, 1, 'shadow camera layers restored');
  assert.equal(R.autoClear, true); assert.equal(R.rt, null);
  const { camera } = cache; assert.equal(camera.layers.mask, 1, 'main camera layers restored');
  assert.equal(sun.layers.mask, 1, 'sun layers restored');
  const n = R.log.length;
  R.render(cache.scene, camera);
  assert.equal(R.log.length, n + 1, "three's own shadow pass stays off in the real frame");
  assert.deepEqual(R.log.at(-1).drawn.sort(), ['body', 'decal', 'ground', 'sky', 'tag', 'wall'], 'the real frame still draws everything');
});

test('later frames copy the cache instead of redrawing the level', () => {
  const { R, cache, sun } = rig();
  for (let i = 0; i < 30; i++) cache.prepare();
  assert.equal(R.log.filter((e) => e.pass === 'static').length, 1, 'one level pass in 30 frames');
  const copies = R.log.filter((e) => e.pass === 'copy');
  assert.equal(copies.length, 30, 'one keep-copy on the first frame, then one rider patch a frame');
  assert.ok(copies.slice(1).every((c) => c.from === cache.cache.depthTexture && c.to === sun.shadow.map.depthTexture));
  assert.ok(copies.slice(1).every((c) => c.region && c.at.equals(c.region.min)), 'patches copy in place, never the whole map');
  assert.equal(R.log.filter((e) => e.pass === 'overlay').length, 30, 'rider drawn every frame');
  assert.deepEqual(cache.stats, { refreshes: 1, frames: 30 });
});

test('the level is redrawn when the box moves, the level changes, or the map is rebuilt', () => {
  const { R, cache, sun, level, box, scene } = rig();
  const statics = () => R.log.filter((e) => e.pass === 'static').length;
  cache.prepare(); cache.prepare(); assert.equal(statics(), 1);
  cache.invalidate(); cache.prepare(); assert.equal(statics(), 2, 'snap key changed');
  const ramp = new THREE.Mesh(box()); ramp.castShadow = true; level.add(ramp);
  cache.prepare(); assert.equal(statics(), 3, 'a new caster in the level');
  ramp.visible = false; cache.prepare(); assert.equal(statics(), 4, 'a caster hidden');
  cache.prepare(); assert.equal(statics(), 4);
  sun.shadow.map.dispose(); sun.shadow.map = null; sun.shadow.mapSize.set(1024, 1024);
  cache.prepare(); assert.equal(statics(), 5, 'quality change rebuilt the map');
  assert.equal(cache.cache.width, 1024, 'cache follows the map size');
  const next = new THREE.Group(); const g = new THREE.Mesh(box()); g.castShadow = true; next.add(g);
  scene.remove(level); scene.add(next); cache.root = () => next;
  cache.prepare(); assert.equal(statics(), 6, 'new level');
});

test('a new skater joining is drawn without touching the cached level', () => {
  const { R, cache, scene, box } = rig();
  cache.prepare();
  const peer = new THREE.Group(); const pb = new THREE.Mesh(box()); pb.name = 'peer'; pb.castShadow = true; peer.add(pb); scene.add(peer);
  cache.prepare();
  assert.equal(R.log.filter((e) => e.pass === 'static').length, 1);
  assert.deepEqual(R.log.at(-1).drawn, ['body', 'peer']);
});

test('shadows off (low quality) hands the map back to three and does nothing', () => {
  const { R, cache, sun } = rig();
  R.shadowMap.enabled = false;
  assert.equal(cache.prepare(), false);
  assert.equal(sun.shadow.autoUpdate, true); assert.equal(R.log.length, 0);
  R.shadowMap.enabled = true; sun.castShadow = false;
  assert.equal(cache.prepare(), false); assert.equal(R.log.length, 0);
});

test('a failure turns the cache off for good and restores normal shadows', () => {
  const { R, cache, sun, body } = rig();
  R.fail = true;
  const warn = console.warn; console.warn = () => {};
  try { assert.equal(cache.prepare(), false); } finally { console.warn = warn; }
  assert.equal(cache.enabled, false); assert.equal(sun.shadow.autoUpdate, true);
  assert.equal(body.castShadow, true, 'rider casting restored after the failed pass');
  R.fail = false; assert.equal(cache.prepare(), false, 'stays off');
});

const texelOf = (cam, W, H, p) => {
  const v = p.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
  return [(v.x * 0.5 + 0.5) * W, (v.y * 0.5 + 0.5) * H];
};

test('the patch put back each frame is exactly where the rider was drawn the frame before', () => {
  const { R, cache, sun, rider, body } = rig();
  cache.prepare();
  const cam = sun.shadow.camera, W = 2048, H = 2048;
  const was = cache.rects; assert.equal(was.length, 1);
  // every corner of the rider (as drawn) is inside the patch
  body.updateMatrixWorld(true);
  const pos = body.geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const [x, y] = texelOf(cam, W, H, new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(body.matrixWorld));
    assert.ok(x >= was[0].min.x && x <= was[0].max.x && y >= was[0].min.y && y <= was[0].max.y, 'vertex inside patch');
  }
  const area = (was[0].max.x - was[0].min.x) * (was[0].max.y - was[0].min.y);
  assert.ok(area < W * H * 0.01, `patch is ${area} texels, under 1% of the map`);
  // the rider moves 3 m: next frame wipes the OLD patch, then the new one is remembered
  const old = was[0].clone();
  rider.position.x += 3;
  cache.prepare();
  const copy = R.log.filter((e) => e.pass === 'copy').at(-1);
  assert.ok(copy.region.equals(old), 'old patch restored from the cache');
  assert.ok(cache.rects[0].min.x > old.min.x + 100, 'new patch follows the rider (3 m = 307 texels)');
});

test('each skater gets its own patch, and a huge mover falls back to one full copy', () => {
  const { R, cache, scene, box } = rig();
  const peer = new THREE.Group(); const pb = new THREE.Mesh(box()); pb.castShadow = true; peer.add(pb); peer.position.set(-4, 0.5, -3); scene.add(peer);
  cache.prepare(); assert.equal(cache.rects.length, 2);
  cache.prepare();
  assert.equal(R.log.filter((e) => e.pass === 'copy' && e.region).length, 2, 'two small patches');
  pb.scale.setScalar(40);                       // something covering most of the box
  cache.prepare(); cache.prepare();
  const last = R.log.filter((e) => e.pass === 'copy').at(-1);
  assert.equal(last.region, null, 'whole-map copy when patches would cover most of it');
});

test('a GPU whose depth copy fails (GL error) turns the cache off instead of leaving shadow trails', () => {
  const { R, cache, sun } = rig();
  cache.prepare();
  R.glErrors = [0, 1282];                       // nothing stale, then INVALID_OPERATION after the copy
  const warn = console.warn; console.warn = () => {};
  try { assert.equal(cache.prepare(), false); } finally { console.warn = warn; }
  assert.equal(cache.enabled, false); assert.equal(sun.shadow.autoUpdate, true, "three's own shadow pass takes over");
});

test('an old unrelated GL error is drained first, and checks stop after a few frames', () => {
  const { R, cache } = rig();
  R.glErrors = [1280];                          // left over from something else
  assert.equal(cache.prepare(), true);
  assert.equal(cache.enabled, true);
  for (let i = 0; i < 6; i++) cache.prepare();
  assert.equal(cache.checks, 0, 'no getError (a GPU sync) once the copies proved fine');
  R.glErrors = [1282, 1282]; cache.prepare();
  assert.equal(cache.enabled, true);
});

test('when the box moves on, the next cache is drawn a slice a frame and swapped in when it is whole', () => {
  const { R, cache, sun, level } = rig();
  // three heavy casters: a slice each
  for (const n of ['a', 'b', 'c']) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SLICE_TRIS * 9 * 0.8), 3)); const m = new THREE.Mesh(g); m.name = n; m.castShadow = true; m.frustumCulled = false; level.add(m); }
  cache.prepare(); const cam = sun.shadow.camera, before = cam.position.clone(), old = cache.cache;
  sun.position.x += 4; sun.target.position.x += 4; sun.updateMatrixWorld(); sun.target.updateMatrixWorld();
  cache.slide(); const drawn = [];
  for (let f = 0; f < 3; f++) {
    R.log.length = 0; assert.equal(cache.prepare(), true);
    assert.equal(R.log.some((l) => l.pass === 'static'), false, 'the level is never redrawn in one go');
    const s = R.log.filter((l) => l.rt === cache.next || l.rt === old && f === 2 || l.rt === cache.cache).filter((l) => l.pass === 'overlay');
    assert.equal(s.length, 1, 'one slice a frame'); drawn.push(...s[0].drawn); assert.equal(s[0].autoClear, f === 0, 'wiped once, before the first slice');
    if (f < 2) { assert.equal(cache.cache, old, 'the old picture stays up'); assert.ok(cam.position.distanceTo(before) < 1e-6, 'and so does its camera'); }
  }
  assert.deepEqual(drawn.sort(), ['a', 'b', 'c', 'ground', 'wall'], 'every caster once, the rider in none');
  assert.notEqual(cache.cache, old); assert.ok(Math.abs(cam.position.x - before.x - 4) < 1e-6, 'the camera moves with its picture');
  assert.equal(cache.stats.refreshes, 1); assert.equal(cache.stats.swaps, 1);
  level.traverse((o) => assert.equal(o.layers.isEnabled(SLICE_LAYER), false, 'slice layer cleaned up'));
  R.log.length = 0; cache.prepare(); assert.equal(R.log.filter((l) => l.pass === 'overlay').length, 1, 'then only the rider again');
});

test('a teleport redraws at once, and moving on during a slide starts the next one', () => {
  const { cache, sun } = rig();
  cache.prepare(); const by = (d) => { sun.position.x += d; sun.target.position.x += d; sun.updateMatrixWorld(); sun.target.updateMatrixWorld(); cache.slide(); };
  by(FAR_JUMP * 2); cache.prepare(); assert.equal(cache.stats.refreshes, 2, 'no old shadows after a jump'); assert.equal(cache.job, null);
  by(4); cache.prepare(); assert.equal(cache.stats.refreshes, 2); assert.equal(cache.stats.swaps, 1);
  by(4); cache.due = false; cache.begin(cache.root()); by(4); cache.prepare(); assert.equal(cache.stats.swaps, 2); cache.prepare(); assert.equal(cache.stats.swaps, 3);
  assert.ok(Math.abs(sun.shadow.camera.position.x - sun.position.x) < 1e-6, 'it catches up with the rider');
});

test('what the picture leaves out still throws its shadow, with the stored map and without', () => {
  const { R, cache, sun, level, scene } = rig(), wall = level.children[1]; castAside(sun); aside(wall);
  const cast = () => R.log.filter((e) => e.pass === 'static').pop().drawn, seen = () => R.log.filter((e) => e.pass === 'main').pop().drawn;
  cache.prepare(); assert.deepEqual(cast(), ['ground', 'wall'], 'the first map, and the one after a jump');
  R.render(scene, cache.camera); assert.ok(!seen().includes('wall') && seen().includes('ground'));
  assert.equal(sun.shadow.camera.layers.mask, 1 | (1 << ASIDE_LAYER), 'put back as it was');
  cache.enabled = false; cache.prepare(); R.render(scene, cache.camera); assert.ok(cast().includes('wall') && cast().includes('body'), 'and each picture anew'); assert.ok(!seen().includes('wall'));
  back(wall); assert.equal(wall.layers.mask, 1); R.render(scene, cache.camera); assert.ok(seen().includes('wall'));
});

test('a ledge shades the ground right up to its foot: a copy of its lit sides, set in, is in the map and in no picture', () => {
  // however low the light falls on a side, the copy stays farther behind it than the map can be off there, so nothing shades itself
  for (let deg = 0; deg < 89.5; deg += 0.5) { const [gap, step] = solidGap(deg); assert.ok(gap > step, `${deg}°: ${gap} m behind, steps of ${step}`); }
  const box = new THREE.Mesh(new THREE.BoxGeometry(6, 0.45, 0.6), new THREE.MeshBasicMaterial()), m = solidShadow(box), cam = new THREE.PerspectiveCamera(), sun = new THREE.DirectionalLight(); castAside(sun);
  assert.equal(m.parent, box); assert.equal(m.geometry, box.geometry, 'no second copy of its corners'); assert.ok(m.castShadow && !m.layers.test(cam.layers) && m.layers.test(sun.shadow.camera.layers)); assert.ok(!m.material.colorWrite && !m.material.depthWrite, 'and if it were drawn, nothing would show');
  assert.equal(m.customDepthMaterial.side, THREE.FrontSide); assert.equal(m.material.shadowSide, THREE.FrontSide, 'three asks that one, whatever the depth material says');
  const sh = { vertexShader: THREE.ShaderLib.depth.vertexShader }; m.customDepthMaterial.onBeforeCompile(sh); assert.match(sh.vertexShader, /transformed -= normal \* 0\.080;\s*#include <project_vertex>/); assert.equal(solidShadow(new THREE.Mesh(box.geometry)).customDepthMaterial, m.customDepthMaterial, 'one program for all of them');
  // a spot on the ground 2 cm from the foot of a ledge, toward a sun 40° up across it: what shades it is the top's copy, far nearer to the sun than the spot, where the dark wall is 3 cm off
  const a = (40 * Math.PI) / 180, wall = 0.02 / Math.cos(a), top = (0.45 - SOLID.INSET) / Math.sin(a), bias = 0.03; assert.ok(wall - bias < SOLID.TEXEL * Math.tan(Math.PI / 2 - a) && top - bias > 0.5, `${wall} ${top}`);
});
