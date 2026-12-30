// node build.mjs            bundles the game into dist/ (one tree-shaken, minified script). Needs: npm i -D esbuild
// node build.mjs --portal   the game-portal build (CrazyGames) in dist-portal/: see buildPortal below
import { readFileSync, writeFileSync, mkdirSync, cpSync, rmSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execSync } from 'node:child_process';
import { bare } from './scripts/bare.mjs';

const ROOT = dirname(fileURLToPath(import.meta.url));
export const SDK_TAG = '<script src="https://sdk.crazygames.com/crazygames-sdk-v3.js"></script>';

// (CrazyGames, requirements/gameplay: text is 11 px or more)
export const MIN_TEXT = 11;
export const readable = (html) => html.replace(/(font(?:-size)?:[^;{}"]*?)(?<![\d.])(\d+(?:\.\d+)?)px/g, (all, before, n) => (Number(n) < MIN_TEXT ? `${before}${MIN_TEXT}px` : all));

// index.html for a portal: no Google Fonts (self-hosted copies in vendor/fonts), the globe's library left
// for when the globe opens (globe.js loads it), no "Loading the globe" on the way into a map, the
// portal flag (src/portal.js) and the portal's SDK script in <head>, as its docs ask.
export function portalHtml(html, portal = 'crazygames') {
  const cut = (re, what) => { if (!re.test(html)) throw new Error('portal build: could not find ' + what + ' in index.html'); html = html.replace(re, ''); };
  cut(/<link rel="preconnect" href="https:\/\/fonts\.googleapis\.com">\s*/, 'the Google Fonts preconnect');
  cut(/<link href="https:\/\/fonts\.googleapis\.com\/css2[^>]*>\s*/, 'the Google Fonts stylesheet');
  cut(/<link rel="stylesheet" href="vendor\/maplibre-gl\.css">\s*/, 'the globe stylesheet');
  cut(/<script>if \(!location\.hash[^\n]*maplibre-gl\.js[^\n]*<\/script>\s*/, 'the globe preload');
  if (!html.includes('<p>Loading the globe…</p>')) throw new Error('portal build: loading line missing');
  html = readable(html.replace('<p>Loading the globe…</p>', '<p>Loading…</p>\n<p style="font-size:12px">In a session or party, others see your skater name. <a href="privacy.html" target="_blank" rel="noopener" style="color:inherit">Privacy notice</a></p>'));
  const flag = `<script>window.KL_PORTAL = ${JSON.stringify(portal)};</script>\n${SDK_TAG}\n`;
  if (!html.includes('<link href="vendor/fonts/fonts.css" rel="stylesheet">')) throw new Error('portal build: fonts.css link missing');
  return html.replace('<link href="vendor/fonts/fonts.css" rel="stylesheet">', '<link href="vendor/fonts/fonts.css" rel="stylesheet">\n' + flag);
}

// Comments and the blanks lines start with (a fifth of the game's code) stay here: the player's download has no use for them
export { bare };

// Notes on the map's things that the game never reads: whose survey, addresses (but for the number on the house), the name in other languages, encyclopedias, web pages. A tenth of a park's file.
export const UNREAD = /^(?:source|addr(?!:housenumber)|contact|website|phone|email|panoramax|mapillary|check_date|survey|wikimedia_commons|created_by|note|fixme|start_date|architect|disused|abandoned|ref|name:etymology|was|old_name|alt_name|official_name)(?::|$)|(?:^|:)(?:wikidata|wikipedia)$|^name:(?!latin$|en$)/;
/** A baked park without them (src/baked.js: [kind, id, tags, points]). The park itself keeps all it says: its features are read from its own words */
export function slimPlace(d) { return { ...d, around: d.around.map((e) => e.map((q) => (q && typeof q === 'object' && !Array.isArray(q) && !q.sport && !q.leisure ? Object.fromEntries(Object.entries(q).filter(([k]) => !UNREAD.test(k))) : q))) }; }

// The portal build: the same ES modules GitHub Pages serves (relative paths throughout), the vendored
// libraries the game uses (three, supabase, fonts, the globe's MapLibre), and the featured parks'
// baked map data (data/places) plus their baked photos (data/imagery) when there are any. No service
// worker, no world park index (the globe shows the featured parks only). CrazyGames: <= 250 MB, <= 1,500 files, relative paths.
export function buildPortal(out = join(ROOT, 'dist-portal'), { portal = 'crazygames', root = ROOT } = {}) {
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, 'index.html'), portalHtml(readFileSync(join(root, 'index.html'), 'utf8'), portal));
  cpSync(join(root, 'privacy.html'), join(out, 'privacy.html'));
  cpSync(join(root, 'src'), join(out, 'src'), { recursive: true }); for (const f of listFiles(join(out, 'src'))) if (f.path.endsWith('.js')) { const p = join(out, 'src', f.path); writeFileSync(p, bare(readFileSync(p, 'utf8'))); }
  mkdirSync(join(out, 'vendor'), { recursive: true });
  for (const f of ['three.module.min.js', 'supabase.js', 'supabase.LICENSE', 'fonts', 'maplibre-gl.js', 'maplibre-gl.css', 'maplibre-LICENSE.txt']) cpSync(join(root, 'vendor', f), join(out, 'vendor', f), { recursive: true });
  for (const d of ['places', 'imagery', 'skylines']) if (existsSync(join(root, 'data', d))) cpSync(join(root, 'data', d), join(out, 'data', d), { recursive: true });
  for (const f of existsSync(join(out, 'data/places')) ? listFiles(join(out, 'data/places')) : []) { const p = join(out, 'data/places', f.path); writeFileSync(p, JSON.stringify(slimPlace(JSON.parse(readFileSync(p, 'utf8'))))); }
  mkdirSync(join(out, 'data'), { recursive: true });
  writeFileSync(join(out, 'data', 'parks.json'), '[]'); writeFileSync(join(out, 'data', 'cities.json'), '[]');
  let commit = 'dev'; try { commit = execSync('git rev-parse --short HEAD', { cwd: root, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { /* not a checkout */ }
  writeFileSync(join(out, 'build.json'), JSON.stringify({ portal, commit, built: new Date().toISOString() }) + '\n');
  return out;
}

// every file under dir: [{ path (relative, / separated), size }]
export function listFiles(dir, base = dir) {
  const out = [];
  for (const n of readdirSync(dir)) {
    const p = join(dir, n), st = statSync(p);
    if (st.isDirectory()) out.push(...listFiles(p, base)); else out.push({ path: p.slice(base.length + 1).split('\\').join('/'), size: st.size });
  }
  return out;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--portal')) {
    const out = buildPortal();
    const files = listFiles(out), mb = files.reduce((n, f) => n + f.size, 0) / 1048576;
    console.log(`built ${out}: ${files.length} files, ${mb.toFixed(1)} MB (zip the folder's contents for the upload)`);
  } else {
    const { build } = await import('esbuild');
    mkdirSync('dist', { recursive: true });
    await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'esm', target: 'es2022', outfile: 'dist/app.js' });
    const html = readFileSync('index.html', 'utf8').replace('<script type="module" src="src/main.js"></script>', '<script type="module" src="app.js"></script>').replace(/<link rel="modulepreload"[^>]*>\n/g, '');   // (one file: nothing to fetch ahead)
    writeFileSync('dist/index.html', html);
    console.log('built dist/index.html + dist/app.js');
  }
}
