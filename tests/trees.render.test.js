// Tree drawing budget (render.js buildTrees): every tree drawn once, cheap far crowns, shadows near only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Scene3D } from '../src/render.js';

function build(trees, quality = 'high') {
  const ctx = { world: { height: () => 0 }, settings: { quality }, L: { kids: [], add(...o) { this.kids.push(...o); } } };
  Scene3D.prototype.buildTrees.call(ctx, { trees });
  return ctx.L.kids;
}
const tris = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;

test('every tree is drawn once, in slices; near crowns detailed with shadows, far ones cheap', () => {
  const trees = [];
  for (let i = 0; i < 600; i++) { const a = i * 2.39996, d = 10 + (i % 60) * 6; trees.push({ x: Math.cos(a) * d, z: Math.sin(a) * d, r: 1.6 + (i % 7) * 0.5 }); }
  const kids = build(trees);
  const crowns = kids.filter((m) => m.material.flatShading);
  assert.equal(crowns.reduce((s, m) => s + m.count, 0), 600);
  assert.ok(crowns.length >= 8 && crowns.length <= 16, `${crowns.length} crown groups`);
  let total = 0;
  for (const m of crowns) {
    const near = m.castShadow;
    assert.ok(tris(m.geometry) <= (near ? 400 : 60), `crown ${tris(m.geometry)} triangles`);
    total += tris(m.geometry) * m.count;
  }
  assert.ok(total < 600 * 170, `crown triangles ${total}`);   // about 160 per tree on average
  // the same tree looks the same every time (size, turn and colour come from its position)
  const again = build(trees);
  assert.deepEqual([...again[1].instanceMatrix.array].slice(0, 32), [...kids[1].instanceMatrix.array].slice(0, 32));
});

test('low quality: cheap crowns, no tree shadows', () => {
  const kids = build([{ x: 5, z: 5, r: 3 }, { x: 300, z: 0, r: 2 }], 'low');
  for (const m of kids) { assert.equal(m.castShadow, false); if (m.material.flatShading) assert.ok(tris(m.geometry) <= 60); }
});
