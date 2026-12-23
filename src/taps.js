// Taps the browser loses. Chrome makes no click of a tap by a second finger while the first is on the stick, nor of one
// that comes just after a drag on the view. Both are normal here: push with one thumb, Mark with the other. So a finger
// that goes down and comes up on the same button is a tap: when the browser's own click has not come shortly after, we
// click, and if that click then turns up late (a slow frame) it is dropped. (Dirtline has the same in its src/taps.js.)

export const TAP = { SLOP: 14, LONG: 500, WAIT: 90, LATE: 1500 };   // px a finger may wander, ms before a tap is a long press, ms to wait for the browser, ms its own click may still come
const BUTTONS = 'button, a[href], summary, #hCenter, #stBox, #stCine';   // the last three: the goals card, and story mode's talk and film (tap to go on)
const HELD = '#tbtns';                                                    // the trick pads act as the finger lands, not on a click

export class Taps {
  constructor(later = (f, ms) => setTimeout(f, ms), now = () => performance.now()) { this.later = later; this.now = now; this.down = new Map(); this.wait = new Map(); this.done = new Map(); }
  press(id, el, x, y, t) { if (el) { this.done.delete(el); this.down.set(id, { el, x, y, t }); } }
  cancel(id) { this.down.delete(id); }
  // a finger up: click for the browser unless it does so itself. Each button waits on its own: two thumbs can tap two at once
  lift(id, el, x, y, t) {
    const d = this.down.get(id); this.down.delete(id);
    if (!d || d.el !== el || Math.hypot(x - d.x, y - d.y) > TAP.SLOP || t - d.t > TAP.LONG) return false;
    const w = {}; this.wait.set(el, w);
    this.later(() => {
      if (this.wait.get(el) !== w) return;
      this.wait.delete(el); if (el.isConnected === false) return;
      const at = this.now(); for (const [k, was] of this.done) if (at - was >= TAP.LATE) this.done.delete(k);
      this.done.set(el, at); el.click();
    }, TAP.WAIT);
    return true;
  }
  // a click by the browser itself; false: we already made this one
  click(el) {
    const at = this.done.get(el); this.done.delete(el);
    if (at !== undefined && this.now() - at < TAP.LATE) return false;
    this.wait.delete(el);
    return true;
  }
}

export function keepTaps(doc) {
  const taps = new Taps(), of = (e) => (e.target.closest && !e.target.closest(HELD) ? e.target.closest(BUTTONS) : null), finger = (f) => (e) => { if (e.pointerType === 'touch') f(e); };
  doc.addEventListener('pointerdown', finger((e) => taps.press(e.pointerId, of(e), e.clientX, e.clientY, e.timeStamp)), true);
  doc.addEventListener('pointerup', finger((e) => taps.lift(e.pointerId, of(e), e.clientX, e.clientY, e.timeStamp)), true);
  doc.addEventListener('pointercancel', finger((e) => taps.cancel(e.pointerId)), true);
  doc.addEventListener('click', (e) => { if (e.isTrusted && !taps.click(of(e))) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);
  return taps;
}
