// Cached sun shadows. The level never moves, so its shadow depth is drawn once into a cache and
// copied into the shadow map each frame; only moving casters (the rider, other skaters) are drawn
// on top. The shadow camera snaps to a coarse grid that is a whole number of shadow texels, so the
// cache stays valid until the rider crosses a grid line (and static shadow edges never crawl).
// Crossing a line doesn't redraw the level in that one frame (a hitch every 8 m on a weak graphics
// card): the next cache is drawn a slice a frame behind the scenes while the old one, which still
// reaches 36 m past the rider, stays on screen, and the two swap when it is done.
import * as THREE from '../vendor/three.module.min.js';

export const SNAP_TEXELS = 192;       // grid step in shadow texels (8.4 m with a 90 m, 2048 map)
export const Z_STEPS = 4;             // along the light the grid is 4x coarser (34 m)
export const DYN_LAYER = 5;           // layer the moving casters join for the overlay pass
export const PROBE_LAYER = 6;         // nothing lives here: a main pass on it draws no objects
export const SLICE_LAYER = 7;         // layer a slice of the level joins while it is drawn into the next cache
export const ASIDE_LAYER = 8;         // what the picture leaves out (behind you, behind a house): its shadow may well be in it
/** Leave o out of the picture, but not out of the shadows. three tests what casts against the shadow camera's layers: castAside() adds this one to them */
export const aside = (o) => { o.layers.disable(0); o.layers.enable(ASIDE_LAYER); };
export const back = (o) => { o.layers.enable(0); o.layers.disable(ASIDE_LAYER); };
// The shadow map holds the side of a thing that is turned away from the sun, so that a lit side never shades itself. Of a ledge that is its dark wall, which the map sees almost edge on, in steps
// of 4 cm: at its foot, where the ground is nearest, the sun came through in teeth. So a solid thing casts with its lit sides as well, each of them INSET metres further in: whatever way the light
// falls, a lit side stays farther in front of that than the steps of the map are tall (they grow with the tangent of the angle, the gap with one over its cosine), and the edge of its shadow
// ends short of what lies flush with it. box: a mesh that is closed all round, with normals
export const SOLID = { INSET: 0.08, TEXEL: 90 / 2048 };
/** How far a lit side stands in front of its own inset copy, and how far one step of the map can be off there, for light that falls in at so many degrees from square */
export const solidGap = (deg, r = 1.5) => { const a = (deg * Math.PI) / 180; return [SOLID.INSET / Math.cos(a), r * SOLID.TEXEL * Math.tan(a)]; };
let solidMats = null;
export function solidShadow(box) {
  if (!solidMats) {
    const cast = new THREE.MeshDepthMaterial({ side: THREE.FrontSide }); cast.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', `transformed -= normal * ${SOLID.INSET.toFixed(3)};\n#include <project_vertex>`); }; cast.customProgramCacheKey = () => 'solid shadow';
    solidMats = { cast, none: new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, shadowSide: THREE.FrontSide }) };
  }
  const m = new THREE.Mesh(box.geometry, solidMats.none); m.name = 'solid'; m.customDepthMaterial = solidMats.cast; m.castShadow = true; aside(m); m.raycast = () => {}; box.add(m); return m;
}
export const castAside = (light) => light.shadow.camera.layers.enable(ASIDE_LAYER);
export const SLICE_TRIS = 60000;      // triangles of the level drawn into the next cache per frame
export const FAR_JUMP = 28;           // m: moved further than this at once (a teleport): redraw now

const PAD = 2;                        // texels around each mover's footprint
const _box = new THREE.Box3(), _v = new THREE.Vector3(), _vp = new THREE.Matrix4(), _fr = new THREE.Frustum();

const norm = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// The shadow camera's axes, as three's lookAt builds them (z points from the target to the light).
export function shadowAxes(offset) {
  const z = norm([offset.x, offset.y, offset.z]);
  let x = cross([0, 1, 0], z);
  if (Math.hypot(x[0], x[1], x[2]) < 1e-6) x = [1, 0, 0];      // sun straight overhead
  x = norm(x);
  return { x, y: cross(z, x), z };
}

// Snap the follow point p to multiples of `step` across the shadow image, and of `zStep` along
// the light (that axis only shifts depth, and the camera's 260 m depth range has room to spare).
export function snapShadow(p, offset, step, zStep = step * Z_STEPS) {
  const { x, y, z } = shadowAxes(offset), d = [p.x, p.y, p.z];
  const a = Math.round(dot(d, x) / step), b = Math.round(dot(d, y) / step), c = Math.round(dot(d, z) / zStep);
  const s = [0, 1, 2].map((i) => (x[i] * a + y[i] * b) * step + z[i] * c * zStep);
  return { x: s[0], y: s[1], z: s[2], key: `${a},${b},${c}|${offset.x},${offset.y},${offset.z}|${step},${zStep}` };
}

// Copying depth by drawing it: a picture-wide triangle writes what the cache holds. For the Android app, where some
// phones' drivers don't survive depth blits. Exact for float and whole-number depth alike.
const depthCopy = () => new THREE.ShaderMaterial({
  uniforms: { tex: { value: null } }, colorWrite: false, depthTest: true, depthWrite: true, depthFunc: THREE.AlwaysDepth,
  vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }',
  fragmentShader: 'uniform highp sampler2D tex; void main() { gl_FragDepth = texelFetch(tex, ivec2(gl_FragCoord.xy), 0).r; gl_FragColor = vec4(1.0); }',
});

export class ShadowCache {
  // root() returns the group holding everything that never moves (the level)
  constructor(renderer, scene, camera, light, root) {
    this.renderer = renderer; this.scene = scene; this.camera = camera; this.light = light; this.root = root;
    this.enabled = true;
    this.dirty = true;
    this.cache = null; this.map = null; this.sig = '';
    this.muted = [];
    this.rects = [];                  // texel boxes the movers covered in the last overlay
    this.depth = new THREE.MeshDepthMaterial({ side: THREE.BackSide });
    this.stats = { refreshes: 0, frames: 0 };
    this.checks = 4;                  // frames whose depth copies are checked for GL errors
    this.next = null; this.job = null; this.due = false;
    this.byDraw = false;              // copy by drawing (depthCopy) instead of by blitting
    this.depthOf = new Map([[THREE.BackSide, this.depth]]);
  }

  invalidate() { this.dirty = true; }
  // the box moved on with the rider: draw its new cache over the next few frames
  slide() { this.due = true; }

  // Everything under the level that casts and is visible; a change means the cache is stale.
  signature(L) {
    if (!L) return '';
    let tris = 0;
    L.traverseVisible((o) => { if (o.castShadow && o.geometry) { tris += (o.geometry.index ? o.geometry.index.count : (o.geometry.attributes.position?.count || 0)) * (o.isInstancedMesh ? o.count : 1); } });
    return `${L.uuid}:${tris}`;             // (not how many meshes: cells.js cuts them up while you skate)
  }

  // Moving casters: anything casting outside the level. A fused rider (fuse.js) casts as one mesh;
  // the ones it is seen as only cast when three draws the shadows itself (`muted`: not in the level's pass).
  movers(L) {
    const out = []; this.muted = [];
    for (const c of this.scene.children) {
      if (c === L || !c.visible) continue;
      c.traverseVisible((o) => {
        if (o.userData.caster) { out.push(o); return; }
        if (!o.castShadow || !(o.isMesh || o.isLine || o.isPoints)) return;
        if (o.userData.fused) this.muted.push(o); else out.push(o);
      });
    }
    return out;
  }

  off() { this.light.shadow.autoUpdate = true; return false; }

  // Call once a frame before the scene is rendered. Returns true when it drew the shadow map itself.
  prepare() {
    const R = this.renderer, L = this.light, sh = L.shadow;
    if (!this.enabled || !R.shadowMap.enabled || !L.castShadow) return this.off();
    try {
      if (this.scene.matrixWorldAutoUpdate) this.scene.updateMatrixWorld();      // everything where it is this frame
      const level = this.root(), sig = this.signature(level), dyn = this.movers(level);
      const stale = this.dirty || !sh.map || sh.map !== this.map || sig !== this.sig || !this.cache
        || this.cache.width !== sh.map.width || this.cache.height !== sh.map.height;
      sh.autoUpdate = false;
      const gl = this.checks > 0 && R.getContext ? R.getContext() : null;
      if (gl) for (let i = 0; i < 8 && gl.getError() !== 0; i++);      // drain older errors
      if (stale) { this.job = null; this.due = false; this.refresh(dyn, sig); }
      else {
        if (this.due && !this.job) {
          this.due = false;
          if (this.jump() > FAR_JUMP) this.refresh(dyn, sig); else this.begin(level);
        }
        if (!this.job || !this.advance()) this.restore();
      }
      // a GPU that can't blit depth fails silently: the rider's old shadows would never be erased
      if (gl) { this.checks--; const e = gl.getError(); if (e !== 0) throw new Error(`GL error ${e} copying shadow depth`); }
      this.overlay(dyn);
      this.rects = this.footprints(dyn);
      this.stats.frames++;
      return true;
    } catch (e) {
      console.warn('shadow cache off:', e);
      this.enabled = false; this.dispose();
      return this.off();
    }
  }

  // Draw the level alone into the shadow map with three's own shadow pass, then keep a copy.
  // three only runs that pass inside renderer.render, so render once with the main camera looking
  // at an empty layer (into a 1x1 target): the sun still gets its shadow pass, nothing else draws.
  // An extra bit on the shadow camera's layers makes three test casters against those (layer 0).
  refresh(dyn, sig) {
    const R = this.renderer, L = this.light, sh = L.shadow, S = this.scene, cam = this.camera;
    const still = [...dyn, ...this.muted], was = still.map((o) => o.castShadow);
    const prev = { rt: R.getRenderTarget(), auto: R.autoClear, bg: S.background, cam: cam.layers.mask, sc: sh.camera.layers.mask, light: L.layers.mask };
    if (this.byDraw && sh.map && this.cache && this.cache.width === sh.mapSize.x && this.cache.height === sh.mapSize.y) {
      // the level goes straight into the cache, all slices at once, and is drawn over from there
      this.begin(this.root()); while (!this.advance());
      this.map = sh.map; this.sig = sig; this.dirty = this.due = false; this.stats.refreshes++;
      return;
    }
    if (!this.probe) this.probe = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false });
    for (const o of still) o.castShadow = false;
    try {
      sh.needsUpdate = true;
      sh.camera.layers.mask = prev.sc | 1 | (1 << PROBE_LAYER);
      cam.layers.set(PROBE_LAYER); L.layers.enable(PROBE_LAYER);
      S.background = null; R.autoClear = false;
      R.setRenderTarget(this.probe);
      R.render(S, cam);
    } finally {
      still.forEach((o, i) => { o.castShadow = was[i]; });
      cam.layers.mask = prev.cam; sh.camera.layers.mask = prev.sc; L.layers.mask = prev.light;
      S.background = prev.bg; R.autoClear = prev.auto; R.setRenderTarget(prev.rt);
    }
    if (!sh.map) throw new Error('no shadow pass ran');
    const m = sh.map;
    if (!this.cache || this.cache.width !== m.width || this.cache.height !== m.height || this.cache.depthTexture.type !== m.depthTexture.type) {
      this.cache?.dispose(); this.cache = this.target(m.depthTexture);
    }
    // (the map is new here. Its picture can't be blitted into the cache by drawing alone: draw the level there once more)
    if (this.byDraw) { this.begin(this.root()); while (!this.advance()); this.stats.swaps--; } else this.copy(m.depthTexture, this.cache);
    this.map = m; this.sig = sig; this.dirty = false;
    this.stats.refreshes++;
  }

  // How far the box has moved over the ground its picture covers (metres; along the light it only shifts depth).
  jump() {
    const cam = this.light.shadow.camera, d = this.light.getWorldPosition(_v).sub(cam.position), e = cam.matrixWorld.elements;
    return Math.hypot(d.x * e[0] + d.y * e[1] + d.z * e[2], d.x * e[4] + d.y * e[5] + d.z * e[6]);
  }

  // three draws casters with the opposite faces (Front -> Back), so a lit face never shadows itself
  depthFor(mat) {
    const m = Array.isArray(mat) ? mat[0] : mat, side = m && m.side === THREE.DoubleSide ? THREE.DoubleSide : m && m.side === THREE.BackSide ? THREE.FrontSide : THREE.BackSide;
    if (!this.depthOf.has(side)) this.depthOf.set(side, new THREE.MeshDepthMaterial({ side }));
    return this.depthOf.get(side);
  }

  // Plan the next cache: where the light is now, and the level's casters cut into slices by triangle count.
  begin(level) {
    const L = this.light, c = this.cache, list = [];
    const at = L.getWorldPosition(new THREE.Vector3()), to = L.target.getWorldPosition(new THREE.Vector3());
    const cam = L.shadow.camera.clone(); cam.position.copy(at); cam.lookAt(to); cam.updateMatrixWorld();
    _vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); _fr.setFromProjectionMatrix(_vp);
    level.traverseVisible((o) => {
      if (!o.castShadow || !(o.isMesh || o.isLine || o.isPoints) || !o.geometry || (o.frustumCulled && !_fr.intersectsObject(o))) return;
      list.push({ o, mat: o.customDepthMaterial || this.depthFor(o.material), n: ((o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position?.count || 0) / 3) * (o.isInstancedMesh ? o.count : 1) });
    });
    const slices = [];
    for (const mat of new Set(list.map((e) => e.mat))) {
      let cur = null;
      for (const e of list) {
        if (e.mat !== mat) continue;
        if (!cur || cur.n + e.n > SLICE_TRIS) slices.push(cur = { mat, list: [], n: 0 });
        cur.list.push(e.o); cur.n += e.n;
      }
    }
    if (!this.next || this.next.width !== c.width || this.next.height !== c.height || this.next.depthTexture.type !== c.depthTexture.type) { this.next?.dispose(); this.next = this.target(c.depthTexture); }
    this.job = { at, to, cam, slices, i: 0 };
  }

  // One frame's share of the next cache. Returns true on the frame the finished cache takes over.
  advance() {
    const J = this.job, R = this.renderer;
    if (J.i < J.slices.length) {
      const s = J.slices[J.i];
      this.draw(s.list, J.cam, this.next, s.mat, SLICE_LAYER, J.i === 0);
      J.i++; this.stats.slices = (this.stats.slices || 0) + 1;
      if (J.i < J.slices.length) return false;
    } else this.draw([], J.cam, this.next, this.depth, SLICE_LAYER, true);        // nothing casts here: an empty map
    // the shadow camera and matrix move with the picture they belong to
    const L = this.light, sh = L.shadow, was = [L.position.clone(), L.target.position.clone()];
    const place = (o, p) => { o.position.copy(p); if (o.parent) o.parent.worldToLocal(o.position); o.updateMatrixWorld(); };
    place(L, J.at); place(L.target, J.to); sh.updateMatrices(L);
    const moved = L.position.distanceTo(was[0]) > 1e-3;
    L.position.copy(was[0]); L.target.position.copy(was[1]); L.updateMatrixWorld(); L.target.updateMatrixWorld();
    [this.cache, this.next] = [this.next, this.cache];
    this.copy(this.cache.depthTexture, sh.map);
    this.job = null; this.rects = []; this.stats.swaps = (this.stats.swaps || 0) + 1;
    if (moved) this.due = true;                                                    // the rider is another step on already
    return true;
  }

  // a depth target like the shadow map's own
  target(like) {
    const R = this.renderer, W = like.image.width, H = like.image.height, dt = new THREE.DepthTexture(W, H, like.type);
    dt.format = like.format;
    const t = new THREE.WebGLRenderTarget(W, H, { depthTexture: dt, depthBuffer: true });
    const prev = R.getRenderTarget(); R.setRenderTarget(t); R.setRenderTarget(prev);
    return t;
  }

  // depth from a texture into a target: all of it, or one box (texels)
  copy(from, target, box = null) {
    const R = this.renderer;
    if (!this.byDraw) { if (box) R.copyTextureToTexture(from, target.depthTexture, box, box.min); else R.copyTextureToTexture(from, target.depthTexture); return; }
    if (!this.quad) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
      const m = new THREE.Mesh(g, depthCopy()); m.frustumCulled = false; this.quad = new THREE.Scene(); this.quad.add(m); this.quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    }
    const prev = R.getRenderTarget(), auto = R.autoClear, W = target.width, H = target.height;
    this.quad.children[0].material.uniforms.tex.value = from;
    if (box) { target.scissor.set(box.min.x, box.min.y, box.max.x - box.min.x, box.max.y - box.min.y); target.scissorTest = true; }
    try { R.autoClear = false; R.setRenderTarget(target); R.render(this.quad, this.quadCam); }
    finally { target.scissorTest = false; target.scissor.set(0, 0, W, H); R.autoClear = auto; R.setRenderTarget(prev); }
  }

  // Put the cached level depth back where last frame's movers were drawn. A full-map depth copy
  // costs ~3 ms on an Intel iGPU; the rider's patch is a few dozen texels across.
  restore() {
    const R = this.renderer, map = this.light.shadow.map, W = map.width, H = map.height;
    const area = this.rects.reduce((a, r) => a + (r.max.x - r.min.x) * (r.max.y - r.min.y), 0);
    if (area > W * H * 0.4) { this.copy(this.cache.depthTexture, map); return; }
    for (const r of this.rects) this.copy(this.cache.depthTexture, map, r);
  }

  // The shadow-map texel box each mover (grouped by its top-level object) covers, padded a little.
  footprints(dyn) {
    const sh = this.light.shadow, cam = sh.camera, W = sh.map.width, H = sh.map.height;
    const byRoot = new Map();
    for (const o of dyn) {
      let root = o; while (root.parent && root.parent !== this.scene) root = root.parent;
      const g = o.geometry; if (!g) continue;
      if (!g.boundingBox) g.computeBoundingBox();
      _box.copy(g.boundingBox).applyMatrix4(o.matrixWorld);
      const b = byRoot.get(root); if (b) b.union(_box); else byRoot.set(root, _box.clone());
    }
    _vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    const out = [];
    for (const b of byRoot.values()) {
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (let i = 0; i < 8; i++) {
        _v.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).applyMatrix4(_vp);
        const x = (_v.x * 0.5 + 0.5) * W, y = (_v.y * 0.5 + 0.5) * H;
        x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      }
      x0 = Math.max(0, Math.floor(x0) - PAD); y0 = Math.max(0, Math.floor(y0) - PAD);
      x1 = Math.min(W, Math.ceil(x1) + PAD); y1 = Math.min(H, Math.ceil(y1) + PAD);
      if (x1 > x0 && y1 > y0) out.push(new THREE.Box2(new THREE.Vector2(x0, y0), new THREE.Vector2(x1, y1)));
    }
    return out;
  }

  // Draw the moving casters into the shadow map on top of the cached level depth.
  overlay(dyn) { if (dyn.length) this.draw(dyn, this.light.shadow.camera, this.light.shadow.map, this.depth, DYN_LAYER, false); }

  // Draw these meshes, and nothing else, as depth into a target. They are drawn from a list of their own,
  // not from the scene: three keeps its lights per scene, and a pass of the scene without its sun made it
  // look up the shader of every single material again in the real pass (a third of the processor's work).
  draw(list, cam, target, mat, layer, clear) {
    const R = this.renderer, prev = { rt: R.getRenderTarget(), auto: R.autoClear, mask: cam.layers.mask };
    const S = this.only || (this.only = Object.assign(new THREE.Scene(), { matrixWorldAutoUpdate: false }));
    for (const o of list) o.layers.enable(layer);
    try {
      const bit = 1 << layer, under = (o) => { for (let p = o.parent; p; p = p.parent) if (p.isMesh && p.layers.mask & bit) return true; return false; };
      S.children = list.filter((o) => !under(o));           // (what hangs under a listed mesh comes with it)
      cam.layers.set(layer);
      S.overrideMaterial = mat;
      R.autoClear = clear;
      R.setRenderTarget(target);
      R.render(S, cam);
    } finally {
      S.children = [];
      for (const o of list) o.layers.disable(layer);
      cam.layers.mask = prev.mask;
      R.autoClear = prev.auto;
      R.setRenderTarget(prev.rt);
    }
  }

  dispose() { this.cache?.dispose(); this.next?.dispose(); this.probe?.dispose(); this.cache = this.next = this.job = null; this.due = false; this.probe = null; this.map = null; this.rects = []; this.dirty = true; }
}
