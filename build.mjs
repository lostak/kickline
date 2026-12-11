// Bundles the game into dist/ (one tree-shaken, minified script). Needs: npm i -D esbuild
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

mkdirSync('dist', { recursive: true });
await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'esm', target: 'es2020', outfile: 'dist/app.js' });
const html = readFileSync('index.html', 'utf8').replace('<script type="module" src="src/main.js"></script>', '<script type="module" src="app.js"></script>');
writeFileSync('dist/index.html', html);
console.log('built dist/index.html + dist/app.js');
