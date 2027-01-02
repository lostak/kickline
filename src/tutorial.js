// First-time tutorial: a short list of steps, each finished by something the player actually does.
// Pure logic (no DOM) so it can be tested; main.js feeds it skater state and game events.
import { keyed } from './keymap.js';
export const STEPS = [
  { id: 'push', pads: ['stick'], key: 'Hold <kbd>W</kbd> to push and roll.', touch: 'Push the left pad <b>up</b> to roll.', goal: 'Get rolling' },
  { id: 'turn', pads: ['stick'], key: 'Carve with <kbd>A</kbd> and <kbd>D</kbd>. Make a big turn.', touch: 'Steer with the left pad, <b>left and right</b>. Make a big turn.', goal: 'Turn around' },
  { id: 'ollie', pads: ['ollie'], key: 'Hold <kbd>Space</kbd> to crouch, let go to ollie. Longer hold, higher pop.', touch: 'Hold <b>OLLIE</b> to crouch, let go to pop.', goal: 'Ollie' },
  { id: 'flip', pads: ['ollie', 'flip'], key: 'Ollie, then press <kbd>J</kbd> in the air for a kickflip. Land it.', touch: 'Ollie, then tap <b>FLIP</b> in the air. Land it.', goal: 'Land a kickflip' },
  { id: 'grab', pads: ['ollie', 'grab'], key: 'Ollie, then hold <kbd>K</kbd> in the air to grab. Let go before you land.', touch: 'Ollie, then hold <b>GRAB</b> in the air. Let go before you land.', goal: 'Land a grab' },
  { id: 'grind', pads: ['ollie'], key: 'Roll alongside a ledge or rail and ollie onto it to grind. The gold beacons mark the ledges.', touch: 'Roll alongside a ledge or rail and ollie onto it to grind.', goal: 'Grind something' },
  { id: 'slide', pads: ['slide'], key: 'Get rolling, then press <kbd>F</kbd> to powerslide. One slide per press. It also saves crooked landings.', touch: 'Get rolling, then press <b>SLIDE</b> to powerslide. One slide per press.', goal: 'Powerslide' },
];

export class Tutorial {
  constructor(touch = false) { this.touch = touch; this.i = 0; this.turned = 0; this.prevYaw = null; this.done = false; this.justDone = null; }
  get steps() { return STEPS; }
  get step() { return STEPS[this.i] || null; }
  get text() { const s = this.step; return s ? (this.touch ? s.touch : keyed(s.key)) : ''; }
  get progress() { return { at: this.i, of: STEPS.length }; }
  advance() { this.justDone = this.step && this.step.id; this.i++; this.turned = 0; if (this.i >= STEPS.length) this.done = true; return true; }
  // per frame: skater state (speed and heading); returns true when a step finishes
  tick(s) {
    if (this.done || !s) return false;
    const st = this.step.id;
    const speed = Math.hypot(s.vel.x, s.vel.z);
    if (st === 'push' && speed > 4) return this.advance();
    if (st === 'turn') {
      if (this.prevYaw != null && s.grounded && speed > 1.5) {
        let d = s.yaw - this.prevYaw; d = Math.atan2(Math.sin(d), Math.cos(d));
        this.turned += Math.abs(d);
      }
      this.prevYaw = s.yaw;
      if (this.turned > Math.PI * 0.8) return this.advance();
    } else this.prevYaw = s.yaw;
    return false;
  }
  // game events from physics.step
  event(ev) {
    if (this.done) return false;
    const st = this.step.id;
    if (st === 'ollie' && ev.type === 'pop') return this.advance();
    if (st === 'flip' && ev.type === 'land' && ev.air && ev.air.flips.length) return this.advance();
    if (st === 'grab' && ev.type === 'land' && ev.air && ev.air.grabs.length) return this.advance();
    if (st === 'grind' && ev.type === 'grindStart') return this.advance();
    if (st === 'slide' && ev.type === 'slideStart') return this.advance();
    return false;
  }
}
