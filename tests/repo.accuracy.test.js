// The website is this repository as it stands: a link in it that leads nowhere stops GitHub from publishing anything at all (it did, on Dec 26 2026, for two rounds).
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';

test('nothing in the repository is a link, and no packages are in it', (t) => {
  let list; try { list = execFileSync('git', ['ls-files', '-s'], { cwd: new URL('..', import.meta.url), encoding: 'utf8', maxBuffer: 1 << 26 }).trim().split('\n'); } catch { return t.skip('not a git checkout'); }
  assert.ok(list.length > 100); assert.deepEqual(list.filter((l) => l.startsWith('120000')), []); assert.deepEqual(list.filter((l) => /\tnode_modules(\/|$)/.test(l)), []);
});
