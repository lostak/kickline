// Cached sun shadows. The level never moves, so its shadow depth is drawn once into a cache and
// copied into the shadow map each frame; only moving casters (the rider, other skaters) are drawn
// on top. The shadow camera snaps to a coarse grid that is a whole number of shadow texels, so the
// cache stays valid until the rider crosses a grid line (and static shadow edges never crawl).
import * as THREE from '../vendor/three.module.min.js';

export const SNAP_TEXELS = 192;       // grid step in shadow texels (8.4 m with a 90 m, 2048 map)
export const Z_STEPS = 4;             // along the light the grid is 4x coarser (34 m)
export const DYN_LAYER = 5;           // layer the moving casters join for the overlay pass
export const PROBE_LAYER = 6;         // nothing lives here: a main pass on it draws no objects

const PAD = 2;                        // texels around each mover's footprint
const _box = new THREE.Box3(), _v = new THREE.Vector3(), _vp = new THREE.Matrix4();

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

export class ShadowCache {
  // root() returns the group holding everything that never moves (the level)
  constructor(renderer, scene, camera, light, root) {
    this.renderer = renderer; this.scene = scene; this.camera = camera; this.light = light; this.root = root;
    this.enabled = true;
    this.dirty = true;
    this.cache = null; this.map = null; this.sig = '';
    this.rects = [];                  // texel boxes the movers covered in the last overlay
    this.depth = new THREE.MeshDepthMaterial({ side: THREE.BackSide });
    this.stats = { refreshes: 0, frames: 0 };
    this.checks = 4;                  // frames whose depth copies are checked for GL errors
  }

  invalidate() { this.dirty = true; }

  // Everything under the level that casts and is visible; a change means the cache is stale.
  signature(L) {
    if (!L) return '';
    let n = 0, tris = 0;
    L.traverseVisible((o) => { if (o.castShadow && o.geometry) { n++; tris += o.geometry.index ? o.geometry.index.count : (o.geometry.attributes.position?.count || 0); } });
    return `${L.uuid}:${n}:${tris}`;
  }

  // Moving casters: anything casting outside the level.
  movers(L) {
    const out = [];
    for (const c of this.scene.children) {
      if (c === L || !c.visible) continue;
      c.traverseVisible((o) => { if (o.castShadow && (o.isMesh || o.isLine || o.isPoints)) out.push(o); });
    }
    return out;
  }

  off() { this.light.shadow.autoUpdate = true; return false; }

  // Call once a frame before the scene is rendered. Returns true when it drew the shadow map itself.
  prepare() {
    const R = this.renderer, L = this.light, sh = L.shadow;
    if (!this.enabled || !R.shadowMap.enabled || !L.castShadow) return this.off();
    try {
      const level = this.root(), sig = this.signature(level), dyn = this.movers(level);
      const stale = this.dirty || !sh.map || sh.map !== this.map || sig !== this.sig || !this.cache
        || this.cache.width !== sh.map.width || this.cache.height !== sh.map.height;
      sh.autoUpdate = false;
      const gl = this.checks > 0 && R.getContext ? R.getContext() : null;
      if (gl) for (let i = 0; i < 8 && gl.getError() !== 0; i++);      // drain older errors
      if (stale) this.refresh(dyn, sig);
      else this.restore();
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
    const was = dyn.map((o) => o.castShadow);
    const prev = { rt: R.getRenderTarget(), auto: R.autoClear, bg: S.background, cam: cam.layers.mask, sc: sh.camera.layers.mask, light: L.layers.mask };
    if (!this.probe) this.probe = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false });
    for (const o of dyn) o.castShadow = false;
    try {
      sh.needsUpdate = true;
      sh.camera.layers.mask = 1 | (1 << PROBE_LAYER);
      cam.layers.set(PROBE_LAYER); L.layers.enable(PROBE_LAYER);
      S.background = null; R.autoClear = false;
      R.setRenderTarget(this.probe);
      R.render(S, cam);
    } finally {
      dyn.forEach((o, i) => { o.castShadow = was[i]; });
      cam.layers.mask = prev.cam; sh.camera.layers.mask = prev.sc; L.layers.mask = prev.light;
      S.background = prev.bg; R.autoClear = prev.auto; R.setRenderTarget(prev.rt);
    }
    if (!sh.map) throw new Error('no shadow pass ran');
    const m = sh.map;
    if (!this.cache || this.cache.width !== m.width || this.cache.height !== m.height || this.cache.depthTexture.type !== m.depthTexture.type) {
      this.cache?.dispose();
      const dt = new THREE.DepthTexture(m.width, m.height, m.depthTexture.type);
      dt.format = m.depthTexture.format;
      this.cache = new THREE.WebGLRenderTarget(m.width, m.height, { depthTexture: dt, depthBuffer: true });
      const prev = R.getRenderTarget(); R.setRenderTarget(this.cache); R.setRenderTarget(prev);
    }
    R.copyTextureToTexture(m.depthTexture, this.cache.depthTexture);
    this.map = m; this.sig = sig; this.dirty = false;
    this.stats.refreshes++;
  }

  // Put the cached level depth back where last frame's movers were drawn. A full-map depth copy
  // costs ~3 ms on an Intel iGPU; the rider's patch is a few dozen texels across.
  restore() {
    const R = this.renderer, map = this.light.shadow.map, W = map.width, H = map.height;
    const area = this.rects.reduce((a, r) => a + (r.max.x - r.min.x) * (r.max.y - r.min.y), 0);
    if (area > W * H * 0.4) { R.copyTextureToTexture(this.cache.depthTexture, map.depthTexture); return; }
    for (const r of this.rects) R.copyTextureToTexture(this.cache.depthTexture, map.depthTexture, r, r.min);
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
  overlay(dyn) {
    if (!dyn.length) return;
    const R = this.renderer, S = this.scene, cam = this.light.shadow.camera;
    const prev = { rt: R.getRenderTarget(), auto: R.autoClear, ov: S.overrideMaterial, bg: S.background, mask: cam.layers.mask };
    for (const o of dyn) o.layers.enable(DYN_LAYER);
    try {
      cam.layers.set(DYN_LAYER);
      S.overrideMaterial = this.depth; S.background = null;
      R.autoClear = false;
      R.setRenderTarget(this.light.shadow.map);
      R.render(S, cam);
    } finally {
      for (const o of dyn) o.layers.disable(DYN_LAYER);
      cam.layers.mask = prev.mask;
      S.overrideMaterial = prev.ov; S.background = prev.bg;
      R.autoClear = prev.auto;
      R.setRenderTarget(prev.rt);
    }
  }

  dispose() { this.cache?.dispose(); this.probe?.dispose(); this.cache = null; this.probe = null; this.map = null; this.rects = []; this.dirty = true; }
}
