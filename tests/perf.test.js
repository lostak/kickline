// High fits itself to the device (perf.js Fit): what it gives up, in what order, how fast it gets there,
// and that it neither hunts up and down nor blurs the picture for nothing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Fit, FIT, rungs, startRung, costOf, sameRung, beatOf } from '../src/perf.js';

// a make-believe device: frame time from the rung's cost, shown on a 60 Hz screen (whole refreshes)
const device = (fullMs, { fixed = 0, hz = 60, wobble = 0.06 } = {}) => {
  let n = 0, carry = 0; const v = 1000 / hz;
  return (fit) => {
    const ms = fixed + fullMs * (costOf(fit.rung) / costOf(fit.list[0])) * (1 + wobble * Math.sin(n++ * 1.7));
    const due = Math.max(v, ms) + carry, shown = Math.max(1, Math.floor(due / v + 0.02)) * v; carry = Math.max(0, due - shown); return shown;
  };
};
function play(fit, dev, secs) {
  let t = 0, late = 0, n = 0; const moves = [];
  while (t < secs * 1000) { const ms = dev(fit); t += ms; n++; if (ms > 25) late++; const r = fit.sample(ms); if (r) moves.push([+(t / 1000).toFixed(1), fit.at]); }
  return { late: late / n, moves };
}

test('the list gives up unseen sharpness first, then edge samples, then softness and bloom', () => {
  for (const s of [{ w: 1280, h: 720, dpr: 1 }, { w: 412, h: 915, dpr: 2.6 }, { w: 1920, h: 1080, dpr: 2 }, { w: 1366, h: 768, dpr: 1 }]) {
    const L = rungs(s);
    assert.deepEqual(L[0], { pr: Math.min(2, s.dpr), msaa: 4, bloom: true }, 'full High on top');
    for (let i = 1; i < L.length; i++) {
      assert.ok(costOf(L[i]) < costOf(L[i - 1]), 'every step down is cheaper');
      assert.ok(L[i].pr <= L[i - 1].pr && L[i].msaa <= L[i - 1].msaa && L[i].bloom <= L[i - 1].bloom, 'and never gives anything back');
    }
    const soft = L.findIndex((r) => r.pr < 1);
    assert.ok(L.slice(0, soft).every((r) => r.bloom), 'the glow stays while the picture is as sharp as the screen');
    assert.ok(L.at(-1).pr * Math.min(s.w, s.h) >= FIT.FLOOR - 1, 'never fewer lines than the floor');
  }
  assert.ok(rungs({ dpr: 1, cap: 1, post: false }).every((r) => !r.bloom && !r.msaa), 'Medium and Low: sharpness only');
});

test('a device that keeps up is left alone at full High', () => {
  const f = new Fit(rungs({ w: 1920, h: 1080, dpr: 1 }));
  const r = play(f, device(9), 60);
  assert.equal(f.at, 0); assert.deepEqual(r.moves, []);
});

test('weak devices: smooth within 5 seconds, and steady from then on', () => {
  for (const full of [20, 26, 34, 45, 52]) {
    const f = new Fit(rungs({ w: 1920, h: 1080, dpr: 1 })), dev = device(full);
    play(f, dev, 5);
    const a = f.at, r = play(f, dev, 120);
    assert.ok(a > 0, `${full} ms at full High has to give something up`);
    assert.ok(r.late < 0.03, `${full} ms at full High: ${(r.late * 100).toFixed(1)}% late frames in the next 2 minutes`);
    assert.ok(r.moves.length <= 8, `${full} ms: ${r.moves.length} changes in 2 minutes (${JSON.stringify(r.moves)})`);
  }
});

test('half the frames late used to pass for fine; now it is fixed', () => {
  const f = new Fit(rungs({ w: 1920, h: 1080, dpr: 1 })), dev = device(23.5);      // about 42 a second, unevenly
  assert.ok(play(f, dev, 1.4).late > 0.25);
  play(f, dev, 3); assert.ok(play(f, dev, 30).late < 0.03);
});

test('only as far down as it has to: a device just short of 60 loses next to nothing', () => {
  const f = new Fit(rungs({ w: 1440, h: 900, dpr: 2 })), dev = device(19);
  play(f, dev, 60);
  assert.ok(f.rung.pr >= 1.4 && f.rung.bloom && f.rung.msaa === 4, JSON.stringify(f.rung));
});

test('it climbs back when there is room, and a step that proves too much is not tried over and over', () => {
  const L = rungs({ w: 1920, h: 1080, dpr: 1 }), f = new Fit(L, L.length - 1);
  play(f, device(9), 90); assert.equal(f.at, 0, 'a fast device gets everything back');
  const g = new Fit(L), dev = device(26);
  const r = play(g, dev, 600), ups = r.moves.filter(([, at], i) => i && at < r.moves[i - 1][1]).length;
  assert.ok(ups <= 5, `${ups} tries in 10 minutes`);
});

test('a screen held at 30, or a slow processor: the full picture comes back instead of a blur that helps nothing', () => {
  const f = new Fit(rungs({ w: 412, h: 915, dpr: 2.6 }), 1);
  const at0 = f.at;
  for (let t = 0; t < 14; t += 1 / 30) f.sample(33.4);
  assert.equal(f.at, at0); assert.equal(f.futile, 1);
  for (let t = 0; t < 40; t += 1 / 30) f.sample(33.4);
  assert.equal(f.at, at0, 'and it stays');
});

test('a hitch, a tab switch or a loading park changes nothing', () => {
  const f = new Fit(rungs({ w: 1920, h: 1080 }));
  for (let i = 0; i < 600; i++) assert.equal(f.sample(i % 60 === 0 ? 120 : 16.7), null);
  for (let i = 0; i < 200; i++) assert.equal(f.sample(i % 10 === 0 ? 4000 : 16.7), null, 'away in another tab, and back');
  f.sample(30000); assert.equal(f.sample(16.7), null);
  f.rest(); for (let t = 0; t < FIT.GRACE - 0.1; t += 0.05) assert.equal(f.sample(50), null, 'the first moments count for nothing');
});

test('a device that needs seconds for every frame gives up sharpness soon, keeps what helped, and gets it back when it is fast again', () => {
  for (const steady of [true, false]) for (const full of [420, 800, 1300, 2500, 4500]) {
    const L = rungs({ w: 412, h: 915, dpr: 2.6, steady }), f = new Fit(L, 2), cost0 = costOf(f.rung), ms = () => full / 10 + full * costOf(f.rung) / cost0; let t = 0, n = 0, first = 0;
    while (t < 60000) { const m = ms(); t += m; n++; if (f.sample(m) && !first) first = n; }
    assert.ok(first > 1 && first <= 10, `the first step after ${first} frames of ${full} ms`);
    assert.ok(costOf(f.rung) < cost0 * 0.62, `${full} ms, ${steady}: still at rung ${f.at} of ${L.length}`); assert.equal(f.futile, 0);
    for (let i = 0; i < 60 * 60; i++) f.sample(16.7); assert.ok(f.at <= 2, 'back up once there is room');
  }
  // the drawing isn't what takes so long: a blur would help nothing, so the picture stays
  const g = new Fit(rungs({ w: 412, h: 915, dpr: 2.6 }), 1); for (let i = 0; i < 40; i++) g.sample(700); assert.equal(g.at, 1); assert.equal(g.futile, 1);
  // ... but not at over a second a picture: Android's graphics watchdog is near, so it stays at the least there is
  const h = new Fit(rungs({ w: 412, h: 915, dpr: 2.6, steady: true }), 0); let back = 0; for (let i = 0, was = 0; i < 200; i++) { h.sample(2500 + (i % 7) * 900); if (h.at < was) back++; was = h.at; } assert.equal(back, 0, 'never more pixels'); assert.equal(h.at, h.list.length - 1);
});

test('it starts where this device settled last time; a new one starts within its means', () => {
  const s = { w: 412, h: 915, dpr: 2.6 }, L = rungs(s);
  assert.equal(startRung(L, { ...s, note: { q: 'high', day: 100, rung: { ...L[3] } }, day: 104 }), 3);
  const fresh = startRung(L, { ...s, touch: true, day: 104 });
  assert.equal(startRung(L, { ...s, touch: true, note: { q: 'high', day: 100, rung: { ...L[3] } }, day: 100 + FIT.DAYS }), fresh, 'forgotten after a while');
  assert.equal(startRung(L, { ...s, touch: true, note: { q: 'low', day: 104, rung: { ...L[3] } }, day: 104 }), fresh, "another quality's note doesn't count");
  assert.ok(L[fresh].pr >= 1 && 412 * 915 * L[fresh].pr ** 2 <= FIT.START.touch);
  const k4 = { w: 3840, h: 2160, dpr: 1 }; assert.ok(rungs(k4)[startRung(rungs(k4), k4)].pr === 1);
  const hd = { w: 1920, h: 1080, dpr: 1 }; assert.equal(startRung(rungs(hd), hd), 0, 'an ordinary screen starts on full High');
  assert.ok(sameRung(L[1], { ...L[1] }) && !sameRung(L[1], L[2]) && !sameRung(null, L[0]));
});

test('the beat: 60 on fast screens, the screen itself at 50 Hz, never 30', () => {
  assert.equal(beatOf(8.3), 16.7); assert.equal(beatOf(20), 20); assert.equal(beatOf(33.3), 21); assert.equal(beatOf(undefined), 16.7);
});

test('a town still being built is no verdict: a device at a crawl is asked again, by the clock, and then keeps what helps', () => {
  // as measured on GitHub's emulator, Dec 27 2026: the drawing takes 0.5 s and 2.5 s more for the pixels of the full picture; for the first 45 s
  // the town being built takes ever more of each frame. Less sharpness was tried at 24 s, seemed no help, and the full picture stayed for three minutes
  const L = rungs({ w: 412, h: 915, dpr: 2.6, steady: true }), f = new Fit(L, 0), full = costOf(L[0]); let t = 0, sharp = 0;
  while (t < 180) { const ms = 500 + 2500 * costOf(f.rung) / full + (t < 45 ? 1000 + t * 120 : 0); f.sample(ms); t += ms / 1000; if (t > 90 && f.at === 0) sharp += ms / 1000; }
  assert.equal(f.futile, 0, 'it is not fooled'); assert.equal(sharp, 0, `${sharp} s at the full picture after the first minute and a half`);
  assert.ok(costOf(f.rung) < full * 0.4, `still at rung ${f.at} of ${L.length}`);
});
test('where less sharpness never helps it is asked ever more seldom, and the picture is the full one most of the time', () => {
  const f = new Fit(rungs({ w: 412, h: 915, dpr: 2.6 }), 1); let t = 0, sharp = 0; for (; t < 900; t += 0.7) { f.sample(700); if (f.at === 1) sharp += 0.7; }
  assert.ok(sharp / t > 0.75, `${(sharp / t).toFixed(2)} of the time`); assert.ok(f.futile >= 3 && f.futile <= 7, `asked ${f.futile} times in 15 minutes`);
});
