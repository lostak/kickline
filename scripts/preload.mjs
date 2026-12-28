// Writes the list of the game's files into index.html (<link rel="modulepreload">), so that the browser fetches them all at once.
// Run it after adding or removing a file that src/main.js or its imports name: node scripts/preload.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../', import.meta.url)), FIRST = 'vendor/three.module.min.js', AT = '\n<style>';
/** Every file that entry needs before it runs, those that others need first; what is only imported on demand is not among them */
export function needed(entry = 'src/main.js', root = ROOT) {
  const seen = new Set(), out = [];
  const walk = (f) => {
    if (seen.has(f)) return; seen.add(f);
    for (const m of readFileSync(f, 'utf8').matchAll(/^\s*import\s[^'"]*?from\s*'([^']+)'|^\s*import\s*'([^']+)'|^\s*export\s[^'"]*?from\s*'([^']+)'/gm)) { const p = m[1] || m[2] || m[3]; if (p.startsWith('.')) walk(resolve(dirname(f), p)); }
    out.push(relative(root, f).split(sep).join('/'));
  };
  walk(resolve(root, entry)); return [FIRST, ...out.filter((f) => f !== FIRST)];   // (the biggest file starts first)
}
export function withPreloads(html, files) {
  const bare = html.replace(/<link rel="modulepreload"[^>]*>\r?\n/g, ''), at = bare.indexOf(AT); if (at < 0) throw new Error('index.html: no <style> to put the list before');
  return bare.slice(0, at) + files.map((f) => `\n<link rel="modulepreload" href="${f}">`).join('') + bare.slice(at);
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { const p = resolve(ROOT, 'index.html'), files = needed(); writeFileSync(p, withPreloads(readFileSync(p, 'utf8'), files)); console.log(files.length + ' files'); }
