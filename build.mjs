// node build.mjs
// The site needs no build: GitHub Pages serves the repo as it is. This makes a
// single-file copy in dist/ and refreshes the extension's shared modules.
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs';

// in import order, so every name exists before it is used
const FILES = ['subdigons', 'poly', 'solver', 'text', 'viz', 'dom', 'stone', 'pictures', 'solve', 'paneling', 'identity', 'powers', 'words', 'array', 'tips', 'app'];
const js = FILES.map(f => readFileSync(`js/${f}.js`, 'utf8')
  .replace(/^import[\s\S]*?;\n/gm, '')
  .replace(/^export /gm, '')).join('\n');
const css = readFileSync('css/style.css', 'utf8');
const html = readFileSync('index.html', 'utf8');

mkdirSync('dist', { recursive: true });
writeFileSync('dist/bundle.mjs', js);
writeFileSync('dist/single.html', html
  .replace('<link rel="stylesheet" href="css/style.css">', () => `<style>\n${css}\n</style>`)
  .replace('<script type="module" src="js/app.js"></script>', () => `<script type="module">\n${js}\n</script>`)
  .replace(/<link rel="(?:icon|apple-touch-icon|manifest)"[^>]*>\n/g, ''));

for (const f of ['subdigons.js', 'viz.js']) copyFileSync(`js/${f}`, `extension/${f}`);
console.log('dist/single.html written, extension modules refreshed');
