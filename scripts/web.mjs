// The website in few files. GitHub Pages serves the repo as it is, and 300 modules one by one cost a first visit a third of its time. So a release
// (and nothing else) puts the packed game (scripts/pack.mjs) into pack/ and points index.html at it; the code is worked on and tested as it is written.
//   node scripts/web.mjs          pack, and point the page at it
//   node scripts/web.mjs --off    point the page at src/ again (npm test does it first)
//   node scripts/web.mjs --check  a page that points at a pack has to point at one made of exactly this code
// pack/list.json names every file of the pack: the service worker keeps them all (src/swcore.js). Those of the pack before stay for one release, for pages that are still open.
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { needed, withPreloads } from './preload.mjs';

const ROOT = fileURLToPath(new URL('../', import.meta.url)), SCRIPT = '<script type="module" src="src/main.js"></script>', META = /<meta name="kl-pack" content="([0-9a-f]+)">\r?\n/;
const sha = (b) => createHash('sha256').update(b).digest('hex'), under = (dir) => readdirSync(dir, { recursive: true }).map((f) => join(dir, f)).filter((f) => statSync(f).isFile());
/** What the code is, in 16 letters: of every module in src/ and vendor/ */
export function codeOf(root = ROOT) { const h = createHash('sha256'); for (const f of ['src', 'vendor'].flatMap((d) => under(join(root, d))).filter((f) => f.endsWith('.js')).map((f) => relative(root, f).split(sep).join('/')).sort()) h.update(f + '\n' + sha(readFileSync(join(root, f))) + '\n'); return h.digest('hex').slice(0, 16); }
export const packedOf = (html) => (html.match(META) || [])[1] || '';
/** The page as it is written: src/main.js and the modules it names */
export function unpacked(html, files = null) { if (!packedOf(html)) return html; return withPreloads(html.replace(META, '').replace(/<script type="module" src="pack\/main-[0-9a-f]+\.js"><\/script>/, SCRIPT), files || needed()); }
export function packedPage(html, { code, main, first }) { if (!html.includes(SCRIPT)) throw new Error('index.html: no src/main.js to put the pack in place of'); return withPreloads(html.replace(SCRIPT, `<script type="module" src="${main}"></script>`), first).replace('<link rel="modulepreload"', `<meta name="kl-pack" content="${code}">\n<link rel="modulepreload"`); }

/** Packs the game of `root` into out/pack and writes out/index.html. -> { code, main, files } */
export async function webPack(out = ROOT, { root = ROOT } = {}) {
  const { pack } = await import('./pack.mjs'), tmp = mkdtempSync(join(tmpdir(), 'kl-web-')), to = resolve(out, 'pack'), list = join(to, 'list.json');
  try {
    const r = pack(tmp, { root, page: unpacked }), js = readFileSync(join(tmp, 'src/main.js')), main = `pack/main-${sha(js).slice(0, 8)}.js`; for (const f of r.files) if (/(?:\bfrom|\bimport)\s*\(?\s*["'](\.\.?\/)+main\.js["']/.test(readFileSync(join(tmp, f), 'utf8'))) throw new Error(f + ' names main.js, which gets another name');
    renameSync(join(tmp, 'src/main.js'), join(tmp, 'src', main.slice(5))); const name = (f) => (f === 'src/main.js' ? main : 'pack' + f.slice(3)), files = r.files.map(name).sort();
    const old = existsSync(list) ? JSON.parse(readFileSync(list, 'utf8')) : [], keep = new Set([...old, ...files]); if (existsSync(to)) for (const f of under(to)) if (!keep.has('pack/' + relative(to, f).split(sep).join('/'))) rmSync(f);
    for (const f of files) { const d = resolve(out, f); mkdirSync(dirname(d), { recursive: true }); cpSync(join(tmp, 'src', f.slice(5)), d); } writeFileSync(list, JSON.stringify(files) + '\n');
    const code = codeOf(root); writeFileSync(resolve(out, 'index.html'), packedPage(unpacked(readFileSync(join(root, 'index.html'), 'utf8')), { code, main, first: r.first.map(name) })); return { code, main, files, first: r.first.map(name) };
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const page = join(ROOT, 'index.html'), html = readFileSync(page, 'utf8'), had = packedOf(html), what = process.argv[2];
  if (what === '--off') { if (had) { writeFileSync(page, unpacked(html)); console.log('index.html points at src/ again'); } }
  else if (what === '--check') { if (had && had !== codeOf()) { console.error('index.html points at a pack of other code than this. Run: node scripts/web.mjs --off (or without --off to pack it anew)'); process.exit(1); } console.log(had ? 'the pack is of this code' : 'the page points at src/'); }
  else if (!what) webPack().then((r) => console.log(`packed for the web: ${r.files.length} files, ${r.first.length} at the start, code ${r.code}`));      // (no await up here: pack.mjs imports this file)
  else { console.error('web.mjs [--off | --check]'); process.exit(1); }
}
