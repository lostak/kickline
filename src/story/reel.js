// What Pim's camera got: small pictures of the game taken while you skate a step that has a `reel`, a take for each,
// and what the sheet on the lot shows of them. Nothing here knows about the DOM: a picture is whatever `grab` gives (view.js).
export const REEL = {
  max: 20,              // pictures a take
  every: 0.25,          // s between them at first; a long take keeps every other one and goes on half as often
  fps: 5,               // on the sheet: a bit quicker than it happened
  leader: 2.4,          // s of 3, 2, 1 before a film
  w: 192, h: 108,
};
// the part of a picture w x h that a camera held on somebody would get, in its shape: them, a bit below the middle, with
// room above, and stepped aside from you (x), who hold the camera. foot, head: where they are in the picture, in pixels
export function framed(w, h, foot, head, you = null) {
  const tall = Math.abs(foot.y - head.y), H = Math.min(h, w * REEL.h / REEL.w, Math.max(h * 0.14, tall * 1.6)), W = H * REEL.w / REEL.h, mid = (foot.x + head.x) / 2, off = you == null ? 0 : Math.max(-0.32, Math.min(0.32, (mid - you) * 2 / W)) * W;
  return { x: Math.max(0, Math.min(w - W, mid + off - W / 2)), y: Math.max(0, Math.min(h - H, (foot.y + head.y) / 2 - H * 0.54)), w: W, h: H };
}
export class Reel {
  constructor() { this.takes = new Map(); this.on = null; }
  get count() { let n = 0; for (const t of this.takes.values()) n += t.pics.length; return n; }
  // `t`: seconds into the step. A step begun again is a new take; the old one stays until the new one has pictures
  roll(tag, t, grab) {
    let k = this.on; if (!k || k.tag !== tag || t < k.last - 1e-6) k = this.on = { tag, pics: [], every: REEL.every, next: 0, last: 0 };
    k.last = t; if (t < k.next) return false;
    const pic = grab(); if (!pic) return false;
    k.pics.push(pic); k.next = t + k.every; this.takes.set(tag, k);
    if (k.pics.length >= REEL.max) { k.pics = k.pics.filter((_, i) => i % 2 === 0); k.every *= 2; k.next = t + k.every; }
    return true;
  }
  stop() { this.on = null; }
  // the pictures of a showing, in order: 'pim' that take, 'all' every one but Pim's (that is the surprise), 'end' its last picture
  pics(film) {
    const of = (tag) => (this.takes.get(tag) || { pics: [] }).pics;
    if (film === 'all') return [...this.takes.keys()].filter((k) => k !== 'pim').flatMap(of);
    return film === 'end' ? of('pim').slice(-1) : of(film);
  }
  // what the sheet shows `t` seconds into it: { pic }, { count: 3|2|1, turn: 0..1 } or { card: true } (nothing was filmed)
  at(film, t, loop = false) {
    const P = this.pics(film); if (film === 'end') return P.length ? { pic: P[0] } : { card: true };
    const lead = film === 'all' ? REEL.leader : 0; if (t < lead) { const u = (t / lead) * 3; return { count: 3 - Math.floor(u), turn: u % 1 }; }
    if (!P.length) return { card: true };
    const i = Math.floor((t - lead) * REEL.fps); return { pic: P[loop ? i % P.length : Math.min(P.length - 1, i)] };
  }
}
