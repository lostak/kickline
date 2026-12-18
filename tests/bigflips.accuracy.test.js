// More tricks (Bradley, Dec 18 2026: "being able to do a tray flip would be awesome as well as just more
// tricks even if they get a bit crazy as far as what to hold") and the moon gravity fun mode.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FLIPS, FLIPS_DIAG, DIAGS, flipFor, diagOf, moveBook } from '../src/tricks.js';
import { createWorld } from '../src/world.js';
import { createSkater, step, emptyInput, G, MOON } from '../src/physics.js';

const w = createWorld();
const DT = 1 / 120;

test('the tre flip is A + L (a kickflip with a 360 shove-it)', () => {
  assert.equal(FLIPS.shove.l.name, 'Tre Flip');
  assert.deepEqual(FLIPS.shove.l.anim, { roll: 1, yaw: 1 });
  assert.ok(moveBook().some((r) => r.name === 'Tre Flip' && r.input === 'A + L'));
});

test('two directions held pick one of twelve big flips; one direction keeps the classic ones', () => {
  assert.equal(diagOf(true, false, true, false), 'ul');
  assert.equal(diagOf(false, true, false, true), 'dr');
  assert.equal(diagOf(true, true, true, false), null, 'up and down cancel');
  assert.equal(diagOf(true, false, false, false), null);
  assert.equal(flipFor('flip', 'u', null).name, 'Heelflip');
  assert.equal(flipFor('flip', 'l', 'ul').name, 'Casper Flip');
  assert.equal(flipFor('shove', 'r', 'dr').name, 'Double Tre Flip');
  assert.equal(flipFor('special', 'n', null).name, 'Impossible');
  const names = [];
  for (const k of ['flip', 'shove', 'special']) for (const d of DIAGS) {
    const t = FLIPS_DIAG[k][d];
    assert.ok(t.pts >= 1000 && t.dur >= 0.5, `${t.name}: worth more and takes longer than the basics`);
    names.push(t.name);
  }
  assert.equal(new Set(names).size, 12, 'twelve different tricks');
  const book = moveBook().filter((r) => r.group === 'Big flips (hold two directions)');
  assert.equal(book.length, 12);
  assert.ok(book.some((r) => r.input === 'S+D + L' && r.name === 'Double Tre Flip'));
  const all = moveBook().map((r) => r.name);
  assert.equal(new Set(all).size, all.length, 'no trick name used twice in the book');
});

test('in the air: holding S+D and pressing L lands a Double Tre Flip', () => {
  const s = createSkater(w, { x: 0, z: 60, yaw: 0, speed: 6 });
  const flips = [];
  let k = 0;
  for (let t = 0; t < 2.2; t += DT) {
    const inp = { ...emptyInput(), ollie: t < 0.4 };
    if (!s.grounded && !k++) { inp.press = 'shove'; inp.dir = 'r'; inp.diag = 'dr'; }
    for (const e of step(w, s, inp, DT)) if (e.type === 'flip') flips.push(e.name);
  }
  assert.deepEqual(flips, ['Double Tre Flip']);
});

test('moon gravity: the same ollie hangs about 2.6x longer (air time scales with 1/g)', () => {
  const air = (grav) => {
    const s = createSkater(w, { x: 0, z: 60, yaw: 0, speed: 5 });
    s.grav = grav;
    let up = 0, t = 0;
    for (; t < 6; t += DT) {
      step(w, s, { ...emptyInput(), ollie: t < 0.4 }, DT);
      if (!s.grounded) up += DT; else if (up > 0) break;
    }
    return up;
  };
  const earth = air(1), moon = air(MOON);
  assert.equal(G, 12.5); assert.equal(MOON, 0.38);
  const ratio = moon / earth;
  assert.ok(Math.abs(ratio - 1 / MOON) < 0.15, `air time ratio ${ratio.toFixed(2)} (ballistic: ${(1 / MOON).toFixed(2)})`);
});
