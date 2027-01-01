// The map of where you're skating (Map, or X): the park and its streets from above. Tap a point and you're there.
// Drag to move, pinch or scroll to zoom. Real places lie on their satellite photo, north up.
const TAP = 9;                       // px a finger may wander and still be tapping
const INK = 'rgba(8,10,26,.85)';

// photo pixel -> metres, as canvas transform numbers, from the photo's own uv (one flat map: three points fix it)
export function photoTransform(uv, w, h) {
  const q = (x, z) => { const [u, v] = uv(x, z); return [u * w, (1 - v) * h]; }, o = q(0, 0), px = q(100, 0), pz = q(0, 100);
  const a = (px[0] - o[0]) / 100, b = (px[1] - o[1]) / 100, c = (pz[0] - o[0]) / 100, d = (pz[1] - o[1]) / 100, D = a * d - b * c;
  return [d / D, -b / D, -c / D, a / D, (c * o[1] - d * o[0]) / D, (b * o[0] - a * o[1]) / D];
}
// the bar in the corner: a round length of at least 56 px. k: px a metre -> { px, text }
export function scaleBar(k, feet = false) {
  const unit = feet ? 0.3048 : 1, steps = feet ? [30, 50, 100, 200, 300, 500, 1000] : [10, 25, 50, 100, 200], n = steps.find((q) => q * unit * k > 56) || steps.at(-1);
  return { px: n * unit * k, text: `${n} ${feet ? 'ft' : 'm'}` };
}
// The view: which point is in the middle, how many px to a metre, how far the place is turned from north.
export class MapView {
  constructor() { this.x = 0; this.z = 0; this.k = 1; this.w = 1; this.h = 1; this.R = 100; this.rot = 0; }
  fit(w, h, R, rot = 0) { Object.assign(this, { w, h, R, rot, x: 0, z: 0 }); this.k = this.min; }
  size(w, h) { this.w = w; this.h = h; this.keep(); }
  get min() { return Math.min(this.w, this.h) / (2.06 * this.R); }
  keep() { this.k = Math.max(this.min, Math.min(12, this.k)); const l = Math.hypot(this.x, this.z), m = Math.max(0, this.R * 1.42 - Math.min(this.w, this.h) / 2 / this.k); if (l > m) { this.x *= m / (l || 1); this.z *= m / (l || 1); } }
  toScreen(x, z) { const c = Math.cos(this.rot), s = Math.sin(this.rot), dx = x - this.x, dz = z - this.z; return [this.w / 2 + (dx * c - dz * s) * this.k, this.h / 2 + (dx * s + dz * c) * this.k]; }
  toWorld(sx, sy) { const c = Math.cos(this.rot), s = Math.sin(this.rot), a = (sx - this.w / 2) / this.k, b = (sy - this.h / 2) / this.k; return [this.x + a * c + b * s, this.z - a * s + b * c]; }
  // the point under (sx0, sy0) ends up under (sx, sy), f times as big
  move(sx0, sy0, sx, sy, f = 1) { const [x, z] = this.toWorld(sx0, sy0); this.k = Math.max(this.min, Math.min(12, this.k * f)); const [a, b] = this.toWorld(sx, sy); this.x += x - a; this.z += z - b; this.keep(); }
}

export class AreaMap {
  constructor(canvas, onTap) {
    this.cv = canvas; this.v = new MapView(); this.ptrs = new Map(); this.wide = false;
    const at = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    canvas.addEventListener('pointerdown', (e) => {
      try { canvas.setPointerCapture(e.pointerId); } catch { /* already up */ }
      if (!this.ptrs.size) this.wide = false; else this.wide = true;    // (the last finger of a pinch is no tap)
      const [x, y] = at(e); this.ptrs.set(e.pointerId, { x, y, x0: x, y0: y });
    });
    canvas.addEventListener('pointermove', (e) => {
      const p = this.ptrs.get(e.pointerId); if (!p) return; const [x, y] = at(e);
      if (!this.wide && Math.hypot(x - p.x0, y - p.y0) < TAP) return;
      this.wide = true;
      const o = [...this.ptrs.values()].find((q) => q !== p);
      if (!o) this.v.move(p.x, p.y, x, y);
      else { const d0 = Math.hypot(p.x - o.x, p.y - o.y), d1 = Math.hypot(x - o.x, y - o.y); if (d0 > 10) this.v.move((p.x + o.x) / 2, (p.y + o.y) / 2, (x + o.x) / 2, (y + o.y) / 2, d1 / d0); }
      p.x = x; p.y = y; this.soon();
    });
    canvas.addEventListener('pointerup', (e) => { const p = this.ptrs.get(e.pointerId); this.ptrs.delete(e.pointerId); if (p && !this.wide && !this.ptrs.size) onTap(...this.v.toWorld(...at(e))); });
    canvas.addEventListener('pointercancel', (e) => { this.ptrs.delete(e.pointerId); this.wide = true; });
    canvas.addEventListener('wheel', (e) => { e.preventDefault(); const [x, y] = at(e); this.v.move(x, y, x, y, Math.exp(-e.deltaY * 0.0015)); this.soon(); }, { passive: false });
    addEventListener('resize', () => { if (canvas.offsetWidth) { this.v.size(canvas.clientWidth, canvas.clientHeight); this.draw(); } });
  }
  // what: { world, geo, town, spot, city, me, riders, mark }
  open(what) { Object.assign(this, { what, ptrs: new Map() }); const w = what.world; this.v.fit(this.cv.clientWidth, this.cv.clientHeight, w.size, (what.geo && what.geo.rot) || 0); this.draw(); }
  soon() { if (!this.due) this.due = requestAnimationFrame(() => { this.due = 0; this.draw(); }); }
  draw() {
    const { cv, v } = this, { world, geo, town, spot, city, me, riders, mark, found = {}, gaps = [], feet = false } = this.what, g = cv.getContext('2d'), dpr = Math.min(2, devicePixelRatio || 1);
    if (cv.width !== Math.round(v.w * dpr) || cv.height !== Math.round(v.h * dpr)) { cv.width = Math.round(v.w * dpr); cv.height = Math.round(v.h * dpr); }
    const px = 1 / v.k, path = (pts, shut) => { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p.x, p.z) : g.moveTo(p.x, p.z))); if (shut) g.closePath(); };
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.fillStyle = '#12152e'; g.fillRect(0, 0, v.w, v.h);
    g.save(); g.translate(v.w / 2, v.h / 2); g.rotate(v.rot); g.scale(v.k, v.k); g.translate(-v.x, -v.z); g.lineJoin = 'round';
    const photo = (im) => { if (!im || !im.canvas || !im.canvas.width) return false; g.save(); g.transform(...photoTransform(im.uv, im.canvas.width, im.canvas.height)); g.drawImage(im.canvas, 0, 0); g.restore(); return true; };
    const shown = geo && [photo(geo.surround && geo.surround.imagery), photo(geo.imagery)].some(Boolean), from = geo || town || {};
    g.lineCap = 'butt';
    if (shown) { g.fillStyle = 'rgba(8,10,26,.18)'; g.fillRect(-world.size * 6, -world.size * 6, world.size * 12, world.size * 12); }
    else {
      g.strokeStyle = '#3d4373'; for (const r of from.roads || []) { g.lineWidth = r.hw * 2; path(r.pts); g.stroke(); }
      g.fillStyle = '#262a52';
      for (const b of from.buildings || []) { if (b.pts) { path(b.pts, true); g.fill(); } else g.fillRect(b.x - b.sx / 2, b.z - b.sz / 2, b.sx, b.sz); }
    }
    // (a place made by hand has no photo with its bridges on it)
    if (geo && geo.view && geo.bridges) for (const d of geo.bridges.decks) for (const [w, c] of [[d.hw * 2, '#cfc8ba'], [d.hw * 2 - 1.6, '#55534f']]) { g.strokeStyle = c; g.lineWidth = w; path(d.line); g.stroke(); }
    const spots = city ? world.spots : spot ? [spot] : [], pockets = city ? world.pockets || [] : [];
    // street spots: a hint of something there until you have ridden it, then all of it
    for (const q of pockets) { const b = q.bounds, k = found[q.id]; g.fillStyle = k ? 'rgba(255,154,77,.22)' : 'rgba(255,255,255,.05)'; g.fillRect(b[0], b[2], b[1] - b[0], b[3] - b[2]); }
    for (const q of [...spots, ...pockets.filter((p) => found[p.id])]) {
      const b = q.bounds, on = q === spot;
      if (!shown && q.kind) { g.fillStyle = on ? 'rgba(200,255,46,.2)' : 'rgba(200,255,46,.09)'; g.fillRect(b[0], b[2], b[1] - b[0], b[3] - b[2]); }
      // what there is to skate: ramps and boxes, bowls, every rail and lip
      g.fillStyle = 'rgba(243,241,236,.3)';
      for (const f of q.features) {
        const F = f.type === 'turned' ? f.inner : f, box = F.type === 'box' || F.type === 'wedge' ? [F.x0, F.x1, F.z0, F.z1] : F.type === 'quarter' ? (F.ax === 'x' ? [Math.min(F.start, F.start + F.s * F.L), Math.max(F.start, F.start + F.s * F.L), F.a0, F.a1] : [F.a0, F.a1, Math.min(F.start, F.start + F.s * F.L), Math.max(F.start, F.start + F.s * F.L)]) : null;
        if (box) { g.save(); if (f !== F) { g.translate(f.cx, f.cz); g.rotate(Math.atan2(f.s, f.c)); } g.fillRect(box[0], box[2], box[1] - box[0], box[3] - box[2]); g.restore(); } else if (F.type === 'poly') { path(F.pts, true); g.fill(); }
      }
      g.strokeStyle = '#c8ff2e'; g.lineWidth = Math.max(0.12, 1.3 * px);
      for (const r of q.rails) { g.beginPath(); r.pts.forEach((p, i) => (i ? g.lineTo(p[0], p[2]) : g.moveTo(p[0], p[2]))); if (r.loop) g.closePath(); g.stroke(); }
    }
    // the edge of what you can skate; past it is only scenery
    g.beginPath(); g.rect(-world.size * 6, -world.size * 6, world.size * 12, world.size * 12);
    if (world.round) g.arc(0, 0, world.size, 0, Math.PI * 2, true); else { const s = world.size; g.moveTo(-s, -s); g.lineTo(-s, s); g.lineTo(s, s); g.lineTo(s, -s); g.closePath(); }
    g.fillStyle = 'rgba(8,10,26,.6)'; g.fill('evenodd');
    g.strokeStyle = 'rgba(255,255,255,.45)'; g.lineWidth = 1.5 * px; g.beginPath(); if (world.round) g.arc(0, 0, world.size, 0, 7); else g.rect(-world.size, -world.size, world.size * 2, world.size * 2); g.stroke();
    g.restore();
    // names, you and the others: the same size however far in you are
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    const label = (t, x, y, color, font) => { g.font = font; const w = g.measureText(t).width / 2 + 4, a = Math.max(w, Math.min(v.w - w, x)); g.lineWidth = 3.5; g.strokeStyle = INK; g.strokeText(t, a, y); g.fillStyle = color; g.fillText(t, a, y); };
    for (const q of pockets) { const k = found[q.id], [x, y] = v.toScreen(q.center[0], q.center[1]); if (k) { if (v.k > v.min * 1.3) label((k === 2 ? '★ ' : '') + q.name, x, y, '#ffb27a', '700 11.5px "Chakra Petch", sans-serif'); else label(k === 2 ? '★' : '•', x, y, '#ffb27a', '700 14px sans-serif'); } else label('?', x, y, '#aeb4dd', '700 14px "Chakra Petch", sans-serif'); }
    // the gap hunt (gaps.js): from where to where each named jump goes, with its name once it is in your book
    // (the whole city on one screen: a dot each)
    const whole = city && v.k < v.min * 1.6;
    for (const q of gaps) {
      const a = v.toScreen(q.from[0], q.from[1]), b = v.toScreen(q.to[0], q.to[1]), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = (b[0] - a[0]) / l, uy = (b[1] - a[1]) / l, c = q.found ? '#ffd84d' : '#9be8ff'; if (Math.max(a[0], b[0]) < 0 || Math.min(a[0], b[0]) > v.w || Math.max(a[1], b[1]) < 0 || Math.min(a[1], b[1]) > v.h) continue;
      if (whole) { g.fillStyle = c; g.strokeStyle = INK; g.lineWidth = 1.5; g.beginPath(); g.arc((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 2.8, 0, 7); g.stroke(); g.fill(); continue; }
      if (l > 14) { const e = [b[0] - ux * 7, b[1] - uy * 7]; for (const [w, k] of [[5, INK], [2.2, c]]) { g.strokeStyle = g.fillStyle = k; g.lineWidth = w; g.setLineDash(q.found ? [] : [5, 4]); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(e[0], e[1]); g.stroke(); g.setLineDash([]); g.beginPath(); g.moveTo(b[0], b[1]); g.lineTo(b[0] - ux * 9 - uy * 5, b[1] - uy * 9 + ux * 5); g.lineTo(b[0] - ux * 9 + uy * 5, b[1] - uy * 9 - ux * 5); g.closePath(); g.fill(); } }
      const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2; if (q.found && l > 26) label(q.name, mx, my - 12, c, '700 11.5px "Chakra Petch", sans-serif'); else label(q.found ? '✓' : '?', mx, my - (l > 14 ? 11 : 0), c, '700 13px sans-serif');
    }
    if (city) for (const q of spots) { const [x, y] = v.toScreen((q.bounds[0] + q.bounds[1]) / 2, (q.bounds[2] + q.bounds[3]) / 2); label(q.name, x, y, q === spot ? '#c8ff2e' : '#f3f1ec', '700 12.5px "Chakra Petch", sans-serif'); }
    if (mark) { const [x, y] = v.toScreen(mark.x, mark.z); g.strokeStyle = INK; g.fillStyle = '#ffd84d'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - 17); g.lineTo(x + 11, y - 12.5); g.lineTo(x + 1.5, y - 8); g.closePath(); g.stroke(); g.fill(); }
    for (const r of riders || []) { const [x, y] = v.toScreen(r.pos.x, r.pos.z); g.fillStyle = r.color || '#58c4ff'; g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 6.5, 0, 7); g.fill(); g.stroke(); label(r.name || 'Skater', x, y - 16, '#fff', '700 12px Manrope, sans-serif'); }
    const [mx, my] = v.toScreen(me.x, me.z); g.save(); g.translate(mx, my); g.rotate(-me.yaw + Math.PI + v.rot);
    g.fillStyle = '#ff9a4d'; g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(0, -13); g.lineTo(9, 10); g.lineTo(0, 5); g.lineTo(-9, 10); g.closePath(); g.stroke(); g.fill(); g.restore();
    const bar = scaleBar(v.k, feet), m = bar.px; g.fillStyle = INK; g.fillRect(12, v.h - 29, m + 8, 21); g.fillStyle = '#f3f1ec'; g.fillRect(16, v.h - 14, m, 2.5); g.font = '700 11px Manrope, sans-serif'; g.textAlign = 'left'; g.fillText(bar.text, 16, v.h - 21);
  }
}
