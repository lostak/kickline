// Minimal Mapbox Vector Tile (MVT v2) decoder: just what Kickline needs (polygons + their properties). Pure module.

function reader(buf) {
  const b = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  let pos = 0;
  const r = {
    get end() { return pos >= b.length; }, b, dv,
    pos: () => pos, seek: (p) => { pos = p; },
    varint() {
      let v = 0, s = 1, byte;
      do { byte = b[pos++]; v += (byte & 0x7f) * s; s *= 128; } while (byte & 0x80);
      return v;
    },
    wire: 0, tag() { const t = r.varint(); r.wire = t & 7; return Math.floor(t / 8); },         // the field; how it is stored in wire
    bytes() { const n = r.varint(); const out = b.subarray(pos, pos + n); pos += n; return out; },
    string() { return text(r.bytes()); },
    skip(w) { if (w === 0) r.varint(); else if (w === 1) pos += 8; else if (w === 2) pos += r.varint(); else if (w === 5) pos += 4; else throw new Error('mvt: wire ' + w); },
    packed() { const end = r.varint() + pos, out = []; while (pos < end) out.push(r.varint()); return out; },
  };
  return r;
}
const zz = (n) => (n % 2 ? -(n + 1) / 2 : n / 2);

function value(bytes) {
  const r = reader(bytes);
  let v = null;
  while (!r.end) {
    const f = r.tag(), w = r.wire;
    if (f === 1) v = r.string();
    else if (f === 2) { v = r.dv.getFloat32(r.pos(), true); r.seek(r.pos() + 4); }
    else if (f === 3) { v = r.dv.getFloat64(r.pos(), true); r.seek(r.pos() + 8); }
    else if (f === 4 || f === 5) v = r.varint();
    else if (f === 6) v = zz(r.varint());
    else if (f === 7) v = !!r.varint();
    else r.skip(w);
  }
  return v;
}

// (most strings are a few plain letters: a decoder for each cost more than the rest of the tile)
const utf8 = new TextDecoder();
function text(b) {
  if (b.length > 24) return utf8.decode(b);
  let s = ''; for (let i = 0; i < b.length; i++) { if (b[i] > 127) return utf8.decode(b); s += String.fromCharCode(b[i]); }
  return s;
}

// geometry commands -> rings of [x, y] (tile units)
export function rings(cmds) {
  const out = []; let x = 0, y = 0, cur = null, i = 0;
  while (i < cmds.length) {
    const c = cmds[i++], id = c & 7, n = c >> 3;
    if (id === 7) { if (cur) out.push(cur); cur = null; continue; }
    for (let k = 0; k < n; k++) {
      x += zz(cmds[i++]); y += zz(cmds[i++]);
      if (id === 1) { if (cur) out.push(cur); cur = [[x, y]]; } else if (cur) cur.push([x, y]);
    }
  }
  if (cur && cur.length) out.push(cur);
  return out;
}
export function ringArea(r) { let a = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += r[j][0] * r[i][1] - r[i][0] * r[j][1]; return a / 2; }

// decode(buf, ['building']) -> { building: { extent, features: [{ type, props, rings }] } }
// near(x, y, extent): only features whose first corner it says yes to; only: just these properties (of a tile with ten thousand houses most lie
// too far off, and each has a name of its own that nobody asks for: a third of the time)
export function decode(buf, want = null, { near = null, only = null } = {}) {
  const r = reader(buf), layers = {};
  while (!r.end) {
    const f = r.tag(), w = r.wire;
    if (f !== 3) { r.skip(w); continue; }
    const lb = r.bytes(), L = reader(lb);
    let name = '', extent = 4096; const keys = [], vals = [], feats = [];
    while (!L.end) {
      const lf = L.tag(), lw = L.wire;
      if (lf === 1) name = L.string();
      else if (lf === 2) feats.push(L.bytes());
      else if (lf === 3) keys.push(L.bytes());
      else if (lf === 4) vals.push(L.bytes());
      else if (lf === 5) extent = L.varint();
      else L.skip(lw);
    }
    if (want && !want.includes(name)) continue;
    const values = only ? [] : vals.map(value), names = keys.map(text), worth = (i) => (i in values ? values[i] : (values[i] = value(vals[i])));       // (after the look at its name: a tile has a dozen layers nobody asked for)
    const features = feats.map((fb) => {
      const F = reader(fb); let type = 0, tags = [], geom = [];
      while (!F.end) {
        const ff = F.tag(), fw = F.wire;
        if (ff === 2) tags = F.packed(); else if (ff === 3) type = F.varint(); else if (ff === 4) { geom = F.packed(); if (near && !near(zz(geom[1]), zz(geom[2]), extent)) return null; } else F.skip(fw);
      }
      const props = {};
      for (let i = 0; i + 1 < tags.length; i += 2) if (!only || only.includes(names[tags[i]])) props[names[tags[i]]] = worth(tags[i + 1]);
      return { type, props, rings: rings(geom) };
    });
    layers[name] = { extent, features: near ? features.filter(Boolean) : features };
  }
  return layers;
}
