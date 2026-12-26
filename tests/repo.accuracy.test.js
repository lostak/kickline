// The website is this repository as it stands: a link in it that leads nowhere stops GitHub from publishing anything at all (it did, on Dec 26 2026, for two rounds).
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';

test('nothing in the repository is a link, and no packages are in it', (t) => {
  let list; try { list = execFileSync('git', ['ls-files', '-s'], { cwd: new URL('..', import.meta.url), encoding: 'utf8', maxBuffer: 1 << 26 }).trim().split('\n'); } catch { return t.skip('not a git checkout'); }
  assert.ok(list.length > 100); assert.deepEqual(list.filter((l) => l.startsWith('120000')), []); assert.deepEqual(list.filter((l) => /\tnode_modules(\/|$)/.test(l)), []);
});

test('nothing is downloaded twice under two names: the fonts were once, three times over', () => {
  const list = execFileSync('git', ['ls-files', '-s', 'src', 'vendor', 'data'], { cwd: new URL('..', import.meta.url), encoding: 'utf8', maxBuffer: 1 << 26 }).trim().split('\n').map((l) => { const [meta, path] = l.split('\t'); return [meta.split(' ')[1], path]; }), seen = new Map();
  for (const [hash, path] of list) { assert.ok(!seen.has(hash), `${path} is ${seen.get(hash)} again`); seen.set(hash, path); }
});
