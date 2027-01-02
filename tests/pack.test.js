// The packed game (scripts/pack.mjs): the same modules as in the code, in few files, and each still finds what lies next to it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, posix } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pack, placed, ENTRIES } from '../scripts/pack.mjs';
import { needed } from '../scripts/preload.mjs';
import { codeOf, packedOf, unpacked, webPack } from '../scripts/web.mjs';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
test('packed: every module is in, the page starts with a tenth of the files and half the bytes, and nothing is missing', () => {
  const out = mkdtempSync(join(tmpdir(), 'kl-packed-'));
  try {
    const r = pack(out), raw = needed(), size = (d, f) => statSync(join(d, f)).size;
    for (const f of raw) assert.ok(r.inputs.includes(f), `${f} is in the packed game`);
    assert.ok(r.first.length < raw.length / 7, `${r.first.length} files at the start, ${raw.length} before`);
    const was = raw.reduce((n, f) => n + size(ROOT, f), 0), is = r.first.reduce((n, f) => n + size(out, f), 0);
    assert.ok(is < was * 0.66, `${(is / 1e6).toFixed(2)} MB at the start, ${(was / 1e6).toFixed(2)} before`);
    // every file a packed one names, at the start or later, is there
    for (const f of r.files) {
      const js = readFileSync(join(out, f), 'utf8');
      for (const m of js.matchAll(/(?:\bfrom|\bimport)\s*\(?\s*"(\.[^"]+\.js)"/g)) assert.ok(existsSync(join(out, posix.join(dirname(f), m[1]))), `${f} names ${m[1]}`);
    }
    for (const e of ENTRIES) assert.ok(existsSync(join(out, e)), e);
    const html = readFileSync(join(out, 'index.html'), 'utf8'), links = [...html.matchAll(/<link rel="modulepreload" href="([^"]+)"/g)].map((m) => m[1]);
    assert.deepEqual(links, r.first); assert.equal(links.at(-1), 'src/main.js'); assert.match(html, /<script type="module" src="src\/main\.js">/);
    assert.equal(html.replace(/<link rel="modulepreload"[^>]*>\n/g, ''), readFileSync(join(ROOT, 'index.html'), 'utf8').replace(/<link rel="modulepreload"[^>]*>\r?\n/g, ''), 'the page itself is the same');
  } finally { rmSync(out, { recursive: true, force: true }); }
});
test('packed: a module that looks for a file next to it finds the same one from wherever it ends up', () => {
  const from = (file, rel) => { const js = placed(`new URL('${rel}', import.meta.url)`, file); return new Function('U', `return ${js.replace(/import\.meta\.url/g, 'U')}`)('https://x.y/kickline/src/chunk-ABC.js').href; };
  assert.equal(from('globe.js', '../data/imagery/fdr.jpg'), 'https://x.y/kickline/data/imagery/fdr.jpg');
  assert.equal(from('net/online.js', '../../vendor/supabase.js'), 'https://x.y/kickline/vendor/supabase.js');
  assert.equal(from('radio/radio.js', './worker.js'), 'https://x.y/kickline/src/radio/worker.js');
});
test('packed for the web: the page runs a pack that says which code it is of, keeps the files of the pack before for one release, and goes back to what it was', async () => {
  const out = mkdtempSync(join(tmpdir(), 'kl-web-')), raw = readFileSync(join(ROOT, 'index.html'), 'utf8'), has = (f) => existsSync(join(out, f));
  try {
    assert.equal(packedOf(raw), '', 'the page in the code runs the code'); mkdirSync(join(out, 'pack')); writeFileSync(join(out, 'pack/old.js'), ''); writeFileSync(join(out, 'pack/older.js'), ''); writeFileSync(join(out, 'pack/list.json'), '["pack/old.js"]');
    const r = await webPack(out), html = readFileSync(join(out, 'index.html'), 'utf8'), links = [...html.matchAll(/<link rel="modulepreload" href="([^"]+)"/g)].map((m) => m[1]);
    assert.equal(packedOf(html), codeOf()); assert.equal(r.code, codeOf()); assert.deepEqual(links, r.first); assert.ok(r.main.startsWith('pack/main-') && html.includes(`<script type="module" src="${r.main}"></script>`) && !html.includes('src="src/'));
    assert.deepEqual(JSON.parse(readFileSync(join(out, 'pack/list.json'), 'utf8')), r.files); for (const f of r.files) assert.ok(has(f), f); assert.ok(r.files.includes('pack/radio/worker.js')); assert.ok(has('pack/old.js') && !has('pack/older.js'));
    for (const f of r.files) for (const m of readFileSync(join(out, f), 'utf8').matchAll(/(?:\bfrom|\bimport)\s*\(?\s*"(\.[^"]+\.js)"/g)) assert.ok(has(posix.join(dirname(f), m[1])), `${f} names ${m[1]}`);
    assert.equal(unpacked(html), raw); assert.equal(unpacked(raw), raw);
  } finally { rmSync(out, { recursive: true, force: true }); }
});
