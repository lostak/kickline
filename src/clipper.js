// Records a replay while it plays (clip.js says how): the game's picture with the tricks and the place written on it,
// and the game's own sound, into a video file. Then a card to watch it, send it or keep it.
import { FPS, clipType, clipSize, clipBits, clipName, fitNames } from './clip.js';
import { cropOf } from './edit.js';

const FONT = '"Chakra Petch",sans-serif';
/** What is written over the picture, W x H: { calls: CallSheet.at(), place, card: part.js cardAt() } */
export function write(x, W, H, { calls: c, place, card }) {
  const u = Math.min(W, H) / 100; x.save(); if (card && card.dark > 0) { x.fillStyle = `rgba(6,7,16,${card.dark.toFixed(3)})`; x.fillRect(0, 0, W, H); }
  x.shadowColor = 'rgba(0,0,0,.75)'; x.shadowBlur = 2.2 * u; x.textBaseline = 'alphabetic';
  if (c) {
    const pop = 1 + 0.22 * Math.max(0, 1 - c.fresh / 0.16), y = H * (W > H ? 0.15 : 0.17); x.textAlign = 'center'; x.globalAlpha = c.fade;
    x.font = `700 ${4.6 * u}px ${FONT}`; x.fillStyle = '#fff'; const lines = fitNames(c.names, (s) => x.measureText(s).width, W * 0.88); lines.forEach((l, i) => x.fillText(l, W / 2, y + i * 5.6 * u));
    x.font = `800 ${(c.done ? 11 : 7.5) * u * pop}px ${FONT}`; x.fillStyle = '#c8ff2e'; x.fillText(c.text, W / 2, y + lines.length * 5.6 * u + (c.done ? 6.5 : 3.6) * u); x.globalAlpha = 1;
  }
  if (card && card.k > 0) {      // (a long name gets smaller letters, never cut ones)
    const fit = (s, px, font) => { x.font = font(px); const w = x.measureText(s).width; if (w > W * 0.9) x.font = font((px * W * 0.9) / w); }, y = H * (card.end ? 0.5 : 0.7); x.textAlign = 'center'; x.globalAlpha = card.k; fit(card.big, 13 * u, (p) => `italic 800 ${p}px ${FONT}`); x.fillStyle = card.end ? '#c8ff2e' : '#fff'; x.fillText(card.big, W / 2, y); fit(card.small, 4.6 * u, (p) => `700 ${p}px Manrope,sans-serif`); x.fillStyle = card.end ? '#fff' : '#c8ff2e'; x.fillText(card.small, W / 2, y + 7.5 * u); x.globalAlpha = 1;
  }
  if (!(card && card.end)) { x.textAlign = 'left'; x.font = `italic 800 ${5 * u}px ${FONT}`; x.fillStyle = '#c8ff2e'; x.fillText('KICKLINE', 4 * u, H - 8.6 * u); x.font = `700 ${3.1 * u}px Manrope,sans-serif`; x.fillStyle = 'rgba(255,255,255,.92)'; x.fillText(place, 4 * u, H - 4.4 * u); }
  x.restore();
}
export class Clipper {
  // h: { canvas(), sound, sheet: CallSheet, place(), toast(text, kind), done() }
  constructor(h) { this.h = h; this.rec = null; this.last = null; const C = globalThis.MediaRecorder, el = globalThis.HTMLCanvasElement; this.type = C && el && el.prototype.captureStream ? clipType((t) => C.isTypeSupported(t)) : null; }
  get can() { return !!this.type; }
  get on() { return !!this.rec; }
  // shape: edit.js SHAPES, what of the picture it keeps
  start(shape = 'screen') {
    if (this.rec || !this.type) return false; const g = this.h.canvas(), cut = cropOf(g.width, g.height, shape), sz = clipSize(cut.w, cut.h), cv = document.createElement('canvas'); cv.width = sz.w; cv.height = sz.h;
    try {
      const stream = cv.captureStream(FPS), ear = this.h.sound.listen(); if (ear) for (const t of ear.stream.getAudioTracks()) stream.addTrack(t);
      const r = new MediaRecorder(stream, { mimeType: this.type, videoBitsPerSecond: clipBits(sz.w, sz.h), audioBitsPerSecond: 128000 }), me = { r, cv, x: cv.getContext('2d', { alpha: false }), parts: [], ear, keep: false, drawn: 0 };
      r.ondataavailable = (e) => { if (e.data && e.data.size) me.parts.push(e.data); };
      r.onerror = () => { me.keep = false; this.end(me); };
      r.onstop = () => this.end(me);
      this.rec = me; r.start(1000); return true;
    } catch (e) { console.warn('clip', e); this.rec = null; this.h.toast('This phone can\'t record video', 'bad'); return false; }
  }
  // right after the game's picture is drawn, `t` being the replay's time; over: a part's own calls and card (partroom.js)
  frame(t, end, over = null) {
    const m = this.rec; if (!m) return; const { cv, x } = m, W = cv.width, H = cv.height, g = this.h.canvas(), k = Math.max(W / g.width, H / g.height);
    x.drawImage(g, (W - g.width * k) / 2, (H - g.height * k) / 2, g.width * k, g.height * k); m.drawn++;
    write(x, W, H, over || { calls: this.h.sheet.at(t, end), place: this.h.place() });
  }
  // the replay is over (keep), or was left half way
  stop(keep = true) { const m = this.rec; if (!m) return; this.rec = null; m.keep = keep; if (m.r.state !== 'inactive') m.r.stop(); else this.end(m); }
  end(m) {
    if (this.rec === m) this.rec = null; if (m.over) return; m.over = true; if (m.ear) m.ear.off(); for (const t of m.r.stream.getTracks()) t.stop();
    const blob = new Blob(m.parts, { type: this.type.split(';')[0] }); if (!m.keep) return; if (blob.size < 2000 || m.drawn < 5) { this.h.toast('The video came out empty. Try once more', 'bad'); return; }
    this.last = { blob, name: clipName(this.h.place(), this.type), w: m.cv.width, h: m.cv.height }; this.h.done(this.last);
  }
}

// ---- a picture or a video out of the game: the phone's share sheet, its gallery, or a download
const app = () => { const a = globalThis.KicklineApp; return a && a.mediaBegin ? a : null; };
// what this device can do with a file, for the buttons
export function mediaWays(file, nav = navigator) { const share = !!app() || !!(nav.canShare && nav.canShare({ files: [file] })); return { share, save: true, app: !!app() }; }
const STEP = 384 * 1024;                           // bytes a call into the app (a multiple of 3, so base64 needs no padding in between)
export async function mediaOut(blob, name, how) {
  const a = app();
  if (a) {
    const id = a.mediaBegin(name, blob.type); if (!id) return 'failed';
    for (let i = 0; i < blob.size; i += STEP) {
      const b64 = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] || ''); r.onerror = no; r.readAsDataURL(blob.slice(i, i + STEP)); });
      if (!a.mediaChunk(id, b64)) return 'failed';
    }
    return a.mediaEnd(id, how === 'share') ? (how === 'share' ? 'shared' : 'saved') : 'failed';
  }
  if (how === 'share') { try { await navigator.share({ files: [new File([blob], name, { type: blob.type })], title: 'Kickline' }); return 'shared'; } catch (e) { if (e && e.name === 'AbortError') return 'left'; } }
  const url = URL.createObjectURL(blob), l = document.createElement('a'); l.href = url; l.download = name; document.body.appendChild(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000); return 'saved';
}
