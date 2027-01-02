// The game in few files, for a build people install: its 300 modules and three.js become some 30 that start the game and
// some 30 that are fetched when something asks for them, each minified. Opening 300 small files one by one is what a
// phone spent a good part of the start on. Needs esbuild (npm install).
//   node scripts/pack.mjs <out>      writes <out>/src and <out>/index.html (the Android app: android/build.sh; the portal build: build.mjs)
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, sep } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { bare } from './bare.mjs';
import { withPreloads } from './preload.mjs';
import { unpacked } from './web.mjs';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
export const ENTRIES = ['src/main.js', 'src/radio/worker.js', 'src/painter.js'];      // (a worker starts from a file of its own)
// A module may ask where it is, to find a file next to it. In the packed game it is somewhere in src/, so it gets the address it has in the code
export const placed = (js, file) => js.replaceAll('import.meta.url', `new URL(${JSON.stringify('./' + file)}, import.meta.url).href`);

export function pack(out, { root = ROOT, page = (html) => html, esbuild = createRequire(import.meta.url)('esbuild') } = {}) {
  const tmp = mkdtempSync(join(tmpdir(), 'kl-pack-')), dest = resolve(out, 'src'); rmSync(dest, { recursive: true, force: true }); mkdirSync(dest, { recursive: true });
  try {
    for (const d of ['src', 'vendor']) cpSync(join(root, d), join(tmp, d), { recursive: true });
    for (const n of readdirSync(join(tmp, 'src'), { recursive: true })) if (n.endsWith('.js') && statSync(join(tmp, 'src', n)).isFile()) { const p = join(tmp, 'src', n); writeFileSync(p, placed(bare(readFileSync(p, 'utf8')), n.split(sep).join('/'))); }
    const r = esbuild.buildSync({ absWorkingDir: tmp, entryPoints: ENTRIES, outbase: 'src', outdir: dest, bundle: true, splitting: true, minify: true, format: 'esm', target: 'es2022', metafile: true, logLevel: 'error' });
    const made = Object.fromEntries(Object.entries(r.metafile.outputs).map(([f, o]) => ['src' + resolve(tmp, f).slice(dest.length).split(sep).join('/'), o]));
    const at = (p) => 'src' + resolve(tmp, p).slice(dest.length).split(sep).join('/');
    // what the page needs before it starts, those that others need first: the browser fetches them all at once
    const seen = new Set(), first = []; const walk = (f) => { if (seen.has(f)) return; seen.add(f); for (const i of made[f].imports) if (i.kind === 'import-statement') walk(at(i.path)); first.push(f); }; walk('src/main.js');
    writeFileSync(resolve(out, 'index.html'), withPreloads(page(unpacked(readFileSync(join(root, 'index.html'), 'utf8'))), first));
    return { files: Object.keys(made), first, inputs: Object.keys(r.metafile.inputs), bytes: first.reduce((n, f) => n + made[f].bytes, 0) };
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { const out = process.argv[2]; if (!out) throw new Error('where to?'); const r = pack(out); console.log(`packed: ${r.first.length} files at the start (${(r.bytes / 1048576).toFixed(2)} MB), ${r.files.length} in all`); }
