/**
 * Builds the map, the passport covers and the opening screen, and puts them into the site.
 *   node build.mjs            updates the site in the folder above
 *   node build.mjs --out DIR  writes a full copy of the site to DIR, for previews
 */
import { build, transform } from 'esbuild';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { patchApp, patchCovers, patchSplash, updateApp } from './patch-app.mjs';

const here = import.meta.dirname;
const site = path.join(here, '..');
const at = process.argv.indexOf('--out');
const out = at > 0 ? path.resolve(process.argv[at + 1]) : site;
const SITE_FILES = /^(assets|map-data|[^/]+\.(html|js|txt|svg|png|jpg)|\.nojekyll)$/;
if (out !== site) {
  fs.rmSync(path.join(out, 'assets'), { recursive: true, force: true });
  fs.mkdirSync(out, { recursive: true });
  for (const f of fs.readdirSync(site)) if (SITE_FILES.test(f)) fs.cpSync(path.join(site, f), path.join(out, f), { recursive: true });
}
const assets = path.join(out, 'assets');
const read = (f) => fs.readFileSync(path.join(assets, f), 'utf8');
const hash = (...parts) => createHash('sha256').update(parts.join('\0')).digest('hex').slice(0, 8);
const list = () => fs.readdirSync(assets);

// 1. Map files
const oldMap = list().filter((f) => /^(map-screen|worldmap|map-worker|covers|splash|chunk)-/.test(f));
const libDir = path.join(here, 'node_modules/maplibre-gl');
const worker = (await transform(fs.readFileSync(path.join(libDir, 'dist/maplibre-gl-worker.mjs'), 'utf8'), { minify: true, target: 'es2022', format: 'esm', legalComments: 'inline' })).code;
const workerFile = `map-worker-${hash(worker)}.js`;
const result = await build({
  entryPoints: { 'map-screen': path.join(here, 'src/MapScreen.tsx'), covers: path.join(here, 'src/covers.tsx'), splash: path.join(here, 'src/splash.tsx') },
  bundle: true, splitting: true, minify: true, format: 'esm', target: 'es2022', jsx: 'transform', charset: 'utf8',
  outdir: assets, entryNames: '[name]-[hash]', chunkNames: '[name]-[hash]', legalComments: 'inline', write: false,
});
for (const f of oldMap) fs.rmSync(path.join(assets, f));
fs.writeFileSync(path.join(assets, workerFile), worker);
let screenFile, coversFile, splashFile;
for (const f of result.outputFiles) {
  const name = path.basename(f.path);
  if (name.startsWith('map-screen-')) screenFile = name;
  if (name.startsWith('covers-')) coversFile = name;
  if (name.startsWith('splash-')) splashFile = name;
  fs.writeFileSync(f.path, f.text.replaceAll('__WORKER__', workerFile));
}

// 2. App and passport files
const pages = fs.readFileSync(path.join(out, 'index.html'), 'utf8').match(/assets\/(pages-[\w-]+\.js)/)[1];
const appFile = read(pages).match(/import\(`\.\/(App-[\w-]+\.js)`\)/)?.[1] ?? read(pages).match(/\.\/(App-[\w-]+\.js)/)[1];
let app = patchSplash(read(appFile), splashFile);
app = /map-screen-\w+\.js/.test(app) ? await updateApp(app, screenFile) : await patchApp(app, screenFile);
fs.writeFileSync(path.join(assets, appFile), app);
const bookFile = list().find((f) => f.startsWith('FlipBook-'));
const book = await patchCovers(read(bookFile), coversFile);
fs.writeFileSync(path.join(assets, bookFile), book);

// 3. New names for every file that changed, and for every file that points at one of those
const js = list().filter((f) => f.endsWith('.js'));
const renamed = new Set([appFile, bookFile]);
for (let size = 0; size !== renamed.size;) {
  size = renamed.size;
  for (const f of js) if (!renamed.has(f)) { const c = read(f); if ([...renamed].some((r) => c.includes(r))) renamed.add(f); }
}
const stamp = hash(app, screenFile, book, coversFile, splashFile);
const names = new Map([...renamed].map((f) => [f, f.replace(/-[\w-]{8}\.js$/, `-${hash(stamp, f)}.js`)]));
const swap = (c) => { for (const [a, b] of names) c = c.replaceAll(a, b); return c; };
for (const f of js) {
  const c = read(f), next = swap(c);
  if (names.has(f)) fs.rmSync(path.join(assets, f));
  if (names.has(f) || next !== c) fs.writeFileSync(path.join(assets, names.get(f) ?? f), next);
}
const index = path.join(out, 'index.html');
fs.writeFileSync(index, swap(fs.readFileSync(index, 'utf8')));
fs.writeFileSync(path.join(out, 'version.txt'), String(Date.now()));

const size = (f) => `${Math.round(fs.statSync(path.join(assets, f)).size / 1024)} KB`;
for (const f of list().filter((f) => /^(App|map-screen|worldmap|map-worker|covers|splash|FlipBook)-.*js$/.test(f))) console.log(f, size(f));
console.log('renamed', names.size, 'files');
