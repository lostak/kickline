// The sheet at the far end of the empty lot: Teo's sheet on Lou's two poles. It shows what Pim's camera got (reel.js), and
// while it is getting it, what it sees. Drawn as a picture on a cloth that hangs, five times a second and only while you can see it.
import * as THREE from '../../vendor/three.module.min.js';
import { REEL } from './reel.js';
import { matter } from '../matter.js';

export const SHEET = { x: 75.5, z: 188.6, w: 9, h: 5.06, foot: 1.35, see: 90 };
const CW = 384, CH = 216;
// one picture of the game, cut to a film's shape: the middle of a tall phone's, or what is in `box` (reel.js framed)
export function snap(canvas, box = null) {
  if (!canvas || !canvas.width) return null;
  const cv = document.createElement('canvas'); cv.width = REEL.w; cv.height = REEL.h;
  const x = cv.getContext('2d', { alpha: false }); if (box) { x.drawImage(canvas, box.x, box.y, box.w, box.h, 0, 0, REEL.w, REEL.h); return cv; }
  const k = Math.max(REEL.w / canvas.width, REEL.h / canvas.height), w = canvas.width * k, h = canvas.height * k;
  x.drawImage(canvas, (REEL.w - w) / 2, (REEL.h - h) / 2, w, h); return cv;
}
export class Sheet {
  constructor(world) {
    const g = (this.root = new THREE.Group()), y = world.height(SHEET.x, SHEET.z), pole = new THREE.CylinderGeometry(0.06, 0.07, SHEET.h + SHEET.foot + 0.5, 10), steel = matter('galvanized', { color: 0x8b8f98 });
    for (const s of [-1, 1]) { const m = new THREE.Mesh(pole, steel); m.position.set(s * (SHEET.w / 2 + 0.22), (SHEET.h + SHEET.foot + 0.5) / 2, 0); m.castShadow = true; g.add(m); }
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, SHEET.w + 0.6, 8).rotateZ(Math.PI / 2), steel); bar.position.y = SHEET.h + SHEET.foot + 0.1; g.add(bar);
    this.cv = document.createElement('canvas'); this.cv.width = CW; this.cv.height = CH; this.x = this.cv.getContext('2d', { alpha: false });
    this.tex = new THREE.CanvasTexture(this.cv); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.generateMipmaps = false; this.tex.minFilter = THREE.LinearFilter;
    // (it faces the lot, which is down -z)
    const cloth = new THREE.PlaneGeometry(SHEET.w, SHEET.h, 24, 1), P = cloth.attributes.position; for (let i = 0; i < P.count; i++) { const u = P.getX(i) / SHEET.w; P.setZ(i, 0.05 * Math.sin(u * 19) * (P.getY(i) < 0 ? 1 : 0.35)); }
    this.cloth = new THREE.Mesh(cloth, new THREE.MeshBasicMaterial({ map: this.tex, side: THREE.DoubleSide, forceSinglePass: true, fog: false })); this.cloth.rotation.y = Math.PI; this.cloth.position.y = SHEET.foot + SHEET.h / 2; this.cloth.name = 'sheet'; g.add(this.cloth);
    g.position.set(SHEET.x, y, SHEET.z); this.sig = null; this.bare = false; this.blank();
  }
  // by day, or with nothing on: a white sheet with the folds still in it
  blank(dark = false) { const { x } = this; x.fillStyle = dark ? '#3c4156' : '#d9d8d2'; x.fillRect(0, 0, CW, CH); x.fillStyle = 'rgba(0,0,0,.06)'; for (const q of [1, 2, 3]) x.fillRect(CW * q / 4 - 1, 0, 2, CH); x.fillRect(0, CH / 2 - 1, CW, 2); this.tex.needsUpdate = true; }
  count(n, turn) {
    const { x } = this, cx = CW / 2, cy = CH / 2; x.fillStyle = '#c9cbd6'; x.fillRect(0, 0, CW, CH); x.fillStyle = '#9da0b2'; x.beginPath(); x.moveTo(cx, cy); x.arc(cx, cy, CW, -Math.PI / 2, -Math.PI / 2 + turn * Math.PI * 2); x.fill();
    x.strokeStyle = '#1b1d28'; x.lineWidth = 3; for (const r of [74, 86]) { x.beginPath(); x.arc(cx, cy, r, 0, 7); x.stroke(); } x.beginPath(); x.moveTo(0, cy); x.lineTo(CW, cy); x.moveTo(cx, 0); x.lineTo(cx, CH); x.stroke();
    x.fillStyle = '#1b1d28'; x.font = '800 104px "Chakra Petch",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(n), cx, cy + 6);
  }
  card() {
    const { x } = this; x.fillStyle = '#12131c'; x.fillRect(0, 0, CW, CH); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#e9ecff'; x.font = '800 46px "Chakra Petch",sans-serif'; x.fillText('THE FILMER', CW / 2, CH / 2 - 14); x.font = '600 18px Manrope,sans-serif'; x.fillText('a film by Pim, 411 hours', CW / 2, CH / 2 + 28);
  }
  pic(p) {
    const { x } = this; x.drawImage(p, 0, 0, CW, CH);
    // old light: a little warm, dark at the corners, a hair in the gate
    x.fillStyle = 'rgba(255,190,110,.10)'; x.fillRect(0, 0, CW, CH); const v = (this.vig ||= (() => { const q = x.createRadialGradient(CW / 2, CH / 2, CH * 0.45, CW / 2, CH / 2, CW * 0.62); q.addColorStop(0, 'rgba(0,0,0,0)'); q.addColorStop(1, 'rgba(0,0,0,.62)'); return q; })()); x.fillStyle = v; x.fillRect(0, 0, CW, CH);
    const r = (n) => ((Math.sin(this.n * 12.9898 + n * 78.233) * 43758.5453) % 1 + 1) % 1; x.fillStyle = 'rgba(255,255,255,.35)'; x.fillRect(r(1) * CW, 0, 1, CH); x.fillRect(r(2) * CW, r(3) * CH, 2, 2);
  }
  // w: what reel.at() says, or null for nothing on. dark: it is night
  show(w, dark, p) {
    const far = Math.hypot(p.x - SHEET.x, p.z - SHEET.z) > SHEET.see; this.root.visible = !far; if (far) return;
    const sig = !w ? 'none' + dark : w.pic ? w.pic : w.count ? w.count + ':' + Math.floor(w.turn * 6) : 'card'; if (sig === this.sig) return; this.sig = sig; this.n = (this.n || 0) + 1;
    if (!w) return this.blank(dark); if (w.pic) this.pic(w.pic); else if (w.count) this.count(w.count, w.turn); else this.card();
    this.tex.needsUpdate = true;
  }
}
