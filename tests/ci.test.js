// GitHub runs the page tests on several machines at once: each of them exactly once, and none left out.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
const root = new URL('../', import.meta.url);

test('every browser test runs on GitHub once, and in npm run test:browser', () => {
  const all = readdirSync(new URL('tests/browser/', root)).filter((f) => f.endsWith('.smoke.mjs')).map((f) => f.replace('.smoke.mjs', '')).sort();
  const yml = readFileSync(new URL('.github/workflows/test.yml', root), 'utf8'), list = yml.slice(yml.indexOf('smokes:'), yml.indexOf('env:', yml.indexOf('smokes:')));
  assert.deepEqual([...list.matchAll(/^\s+- (.+)$/gm)].flatMap((m) => m[1].trim().split(/\s+/)).sort(), all);
  const npm = JSON.parse(readFileSync(new URL('package.json', root), 'utf8')).scripts['test:browser'];
  assert.deepEqual([...npm.matchAll(/browser\/([\w-]+)\.smoke/g)].map((m) => m[1]).sort(), all);
});
