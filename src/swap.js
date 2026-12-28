// Another kind of picture of the same scene (with a shadow map, with the sky in it, finished by post.js, with plainer fronts) made ready beside the
// one you see. Nearly every graphics program depends on those four, and a phone takes 20 to 200 ms for each: made in one go they stopped the game for
// seconds, on Windows for half a minute. So the picture stays as it was, a few programs are started each frame, the driver builds them on the side
// (KHR_parallel_shader_compile), and the new picture is put on when nothing of it is missing. (Dirtline does the same: its src/ready.js.)

export const SWAP = { MS: 4, MOST: 3, DRAWN: 2, SPARE: 6, GIVEUP: 20000 };   // MS: a frame starts programs until this much time has gone (one at least, MOST at most);
// DRAWN: how many are tried out in a frame, until SPARE ms have gone; GIVEUP: ms without any getting on after which the new picture is put on as it is
export const TRY = 30;                                        // the layer such a trial is drawn in: nothing else is in it

export const sameKind = (a, b) => !!a && !!b && a.shadows === b.shadows && a.env === b.env && a.post === b.post && a.lite === b.lite;
/** what else a program depends on, besides its material: how the mesh is made */
export const kindOf = (o) => { const g = o.geometry.attributes; return (o.isInstancedMesh ? 1 : 0) | (o.instanceColor ? 2 : 0) | (o.isSkinnedMesh ? 4 : 0) | (o.receiveShadow ? 8 : 0) | (g.color ? 16 : 0) | (g.color && g.color.itemSize === 4 ? 32 : 0) | (g.uv1 ? 64 : 0) | (g.tangent ? 128 : 0) | (g.normal ? 256 : 0) | (o.isPoints ? 512 : 0) | (o.isLine ? 1024 : 0) | (g.uv ? 2048 : 0) | (o.isSprite ? 4096 : 0) | (o.castShadow ? 8192 : 0); };
const drawn = (o) => (o.isMesh || o.isPoints || o.isLine || o.isSprite) && o.material && o.geometry;
const shown = (o) => { for (let q = o; q; q = q.parent) if (!q.visible) return false; return true; };
const rooted = (o, scene) => { let q = o; while (q.parent) q = q.parent; return q === scene; };
const each = (m, f) => { if (Array.isArray(m)) for (const x of m) f(x); else f(m); };

export class Swap {
  /** as(f): runs f with everything set for the new picture and puts it back; target: what the scene is drawn into in it (null: the canvas);
   *  sun: the light, if the new picture has a shadow map and this one has none; more: [() => material], the programs of the passes after it */
  constructor(renderer, { as, scene, camera, target = null, sun = null, more = [], now = () => performance.now() }) {
    Object.assign(this, { r: renderer, as, scene, camera, target, sun, now, more: [...more] });
    this.known = new WeakMap(); this.todo = []; this.going = []; this.t0 = now(); this.started = 0;
    if (sun) sun.shadow.camera.layers.enable(TRY);
  }
  first(o) { const k = kindOf(o); let is = false; each(o.material, (m) => { let s = this.known.get(m); if (!s) this.known.set(m, (s = new Set())); if (!s.has(k)) { s.add(k); is = true; } }); return is; }
  /** what the scene has that the new picture has no program for: what is in the picture first (more may have come in since the last look) */
  scan() {
    const seen = [], rest = []; this.scene.traverse((o) => { if (o.isLight) { o.layers.enable(TRY); return; } if (drawn(o)) (shown(o) ? seen : rest).push(o); });
    for (const o of [...seen, ...rest]) if (this.first(o)) this.todo.push(o); return this.todo.length;
  }
  count() { return this.r.info.programs.length; }
  program(m) { return this.r.properties.get(m).currentProgram; }
  /** once a frame, before the drawing. true: nothing is missing any more */
  step() {
    if (!this.todo.length && !this.going.length && !this.more.length && !this.scan()) return true; const t0 = this.now(); if (t0 - this.t0 > SWAP.GIVEUP) return true;
    const isUp = (g) => g.programs.every((p) => !p || p.isReady()), up = []; while (up.length < SWAP.DRAWN && this.going.length && isUp(this.going[0])) up.push(this.going.shift());
    if (!this.todo.length && !this.more.length && !up.length) return false; this.t0 = t0;
    this.as(() => {
      for (let n = 0, k = 0; n < SWAP.MOST && (this.todo.length || this.more.length); k++) { if (k && this.now() - t0 > SWAP.MS) break; const had = this.count(); if (this.todo.length) this.start(this.todo.shift(), had); else this.going.push({ programs: [this.program(this.more.shift()())] }); if (this.count() > had) { n++; this.started++; } }
      // (where the browser builds none on the side, the trial waits for it here: then one a frame)
      const t = this.now(); while (up.length) { this.draw(up.shift().o); if (this.now() - t > SWAP.SPARE) break; } this.going.unshift(...up);
    });
    return false;
  }
  // (a program that was there already, from a picture you had before or another thing like it, needs no trial)
  start(o, had) {
    if (!rooted(o, this.scene)) return; const R = this.r, was = R.getRenderTarget(), programs = []; R.setRenderTarget(this.target);
    try { R.compile({ traverse: (f) => f(o), traverseVisible() {} }, this.camera, this.scene); } finally { R.setRenderTarget(was); }
    each(o.material, (m) => { programs.push(this.program(m)); m.needsUpdate = true; }); if (this.count() > had) this.going.push({ o, programs });      // (three doesn't see that the fronts are plainer: told to look again, it finds the one it had)
  }
  /** one thing alone, a pixel of it, as the new picture will have it: some drivers finish a program only when it is drawn with */
  draw(o) {
    if (!o || !shown(o) || !rooted(o, this.scene)) return; const { r: R, scene, camera, target, sun } = this, was = R.getRenderTarget(), mask = o.layers.mask, cam = camera.layers.mask, cull = o.frustumCulled, auto = scene.matrixWorldAutoUpdate, sh = sun && sun.shadow, own = sh && sh.autoUpdate;
    const again = () => each(o.material, (m) => { m.needsUpdate = true; }), quiet = R.shadowMap.autoUpdate; again(); o.layers.set(TRY); camera.layers.set(TRY); o.frustumCulled = false; scene.matrixWorldAutoUpdate = false;
    if (sh) { sh.autoUpdate = false; sh.needsUpdate = !!o.castShadow; } else R.shadowMap.autoUpdate = false;
    R.setRenderTarget(target); if (target) { target.scissorTest = true; target.scissor.set(0, 0, 1, 1); R.setRenderTarget(target); } else { R.setScissor(0, 0, 1, 1); R.setScissorTest(true); }
    try { R.render(scene, camera); } finally {
      o.layers.mask = mask; camera.layers.mask = cam; o.frustumCulled = cull; scene.matrixWorldAutoUpdate = auto; if (sh) { sh.autoUpdate = own; sh.needsUpdate = false; } else R.shadowMap.autoUpdate = quiet; again();
      if (target) { target.scissorTest = false; target.scissor.set(0, 0, target.width, target.height); } else R.setScissorTest(false); R.setRenderTarget(was);
    }
  }
}
