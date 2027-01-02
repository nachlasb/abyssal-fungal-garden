// Bundles src/*.js into one self-contained page per level: public/index.html (Forest Floor) and public/dome/index.html (Dome Station)
//   npm run build            minified
//   npm run build:readable   unminified, for debugging
//   npm run build:dev        dev.html and dev-dome.html: unminified, plus the development tools in src/dev.js
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { transformSync } from 'esbuild';

const here = path.dirname(fileURLToPath(import.meta.url));
// files: concatenation order matters. page: fills the {{names}} in template.html
const LEVELS = [
  { dir: '', dev: 'dev.html', files: ['quality.js', 'scene.js', 'math.js', 'shaders.js', 'game.js', 'audio.js', 'main.js'],
    page: { level: 'forest', title: 'SporeFlight', href: 'dome/', other: 'Fly Dome Station' } },
  { dir: 'dome', dev: 'dev-dome.html', files: ['quality.js', 'scene.js', 'math.js', 'station.js', 'shaders.js', 'game-dome.js', 'audio.js', 'main.js'],
    page: { level: 'dome', title: 'Dome Station', href: '../', other: 'Fly the Forest Floor' } },
];
const dev = process.argv.includes('--dev'), readable = dev || process.argv.includes('--readable');
const template = readFileSync(path.join(here, 'template.html'), 'utf8');
// everything runs inside one async function; startup errors are shown on screen
const wrap = (body) => `(async()=>{${body}\n})().catch(e=>{console.error(e);document.body.className='l e';document.getElementById('s').textContent=(e.cause?'':'Failed to start: ')+e.message});`;

for (const level of LEVELS) {
  const files = dev ? [...level.files, 'dev.js'] : level.files;
  let js = `const DOME = ${level.page.level === 'dome'};\n` + files.map((f) => readFileSync(path.join(here, 'src', f), 'utf8')).join('\n');
  const tpl = template.replace(/\{\{(\w+)\}\}/g, (_, k) => level.page[k]);
  let html;
  if (readable) {
    html = tpl.replace('/*SCRIPT*/', () => wrap(js));
  } else {
    // shrink the WGSL inside /*wgsl*/ template literals, then minify the JS and the page's CSS
    const minWgsl = (s) => s.replace(/\/\/[^\n]*/g, '').replace(/\s+/g, ' ').replace(/ ?([{}()\[\];,:=+\-*\/<>&|!%@]) ?/g, '$1').trim();
    js = js.replace(/\/\*wgsl\*\/`([^`]*)`/g, (_, w) => '`' + minWgsl(w) + '`');
    const code = transformSync(wrap(js), { minify: true, target: 'es2022', legalComments: 'none' }).code.trim();
    const css = (_, s) => '<style>' + transformSync(s, { loader: 'css', minify: true }).code.trim();
    html = tpl.replace(/<style>([^]*?)(?=<\/style>)/, css).replace(/>\s+</g, '><').replace('/*SCRIPT*/', () => code).replace(/<script>\s+/, '<script>').replace(/\s+<\/script>/, '</script>');
  }
  const out = dev ? level.dev : path.join('public', level.dir, 'index.html');
  mkdirSync(path.dirname(path.join(here, out)), { recursive: true });
  writeFileSync(path.join(here, out), html);
  const gz = gzipSync(Buffer.from(html), { level: 9 }).length;
  console.log(`${out}: ${(html.length / 1024).toFixed(1)} kB${readable ? ' (readable)' : ''}, ${(gz / 1024).toFixed(1)} kB gzipped`);
}
