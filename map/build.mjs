/**
 * Builds everything in src and puts it into the site.
 *   node build.mjs            updates the site in the folder above
 *   node build.mjs --out DIR  writes a full copy of the site to DIR, for previews
 */
import { build, transform } from 'esbuild';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { patchAccounts, patchApp, patchBackend, patchCalendar, patchCloud, patchCovers, patchDeletePage, patchEditButton, patchEditPage, patchExport, patchFeed, patchFeedWords, patchFriends, patchGames, patchFriendHome, patchGuest, patchGuide, patchHandles, patchHome, patchHomeList, patchLandmarkList, patchLandmarks, patchPins, patchRing, patchLandmarkSpots, patchLegal, patchBlocks, patchSafeCloud, patchSafety, patchMe, patchNewStamp, patchPages, patchPassport, patchPasswords, patchPlaces, patchProfile, patchSocialView, patchSplash, patchStamps, patchStats, patchSaveTrip, patchStore, patchTripStatus, updateApp } from './patch-app.mjs';

const here = import.meta.dirname;
const site = path.join(here, '..');
const at = process.argv.indexOf('--out');
const out = at > 0 ? path.resolve(process.argv[at + 1]) : site;
const SITE_FILES = /^(assets|map-data|[^/]+\.(html|js|txt|svg|png|jpg|webmanifest)|\.nojekyll)$/;
if (out !== site) {
  fs.rmSync(path.join(out, 'assets'), { recursive: true, force: true });
  fs.mkdirSync(out, { recursive: true });
  for (const f of fs.readdirSync(site)) if (SITE_FILES.test(f)) fs.cpSync(path.join(site, f), path.join(out, f), { recursive: true });
}
const assets = path.join(out, 'assets');
const read = (f) => fs.readFileSync(path.join(assets, f), 'utf8');
const hash = (...parts) => createHash('sha256').update(parts.join('\0')).digest('hex').slice(0, 8);
const list = () => fs.readdirSync(assets);

// 1. Files made here
const ENTRIES = { 'map-screen': 'MapScreen.tsx', covers: 'covers.tsx', splash: 'splash.tsx', games: 'games.tsx', parts: 'parts.tsx', stats: 'stats.ts', countries: 'countries.ts', 'photo-links': 'photo-links.ts', social: 'social.tsx', landmarks: 'landmarks.ts', home: 'home.ts', me: 'me.tsx', safety: 'safety.tsx', guide: 'guide.tsx', guest: 'guest.tsx' };
const oldMap = list().filter((f) => /^(map-screen|worldmap|map-worker|covers|splash|games|parts|stats|countries|us-shapes|photo-links|social|landmarks|home|me|safety|guide|guest|chunk)-/.test(f));
const libDir = path.join(here, 'node_modules/maplibre-gl');
const worker = (await transform(fs.readFileSync(path.join(libDir, 'dist/maplibre-gl-worker.mjs'), 'utf8'), { minify: true, target: 'es2022', format: 'esm', legalComments: 'inline' })).code;
const workerFile = `map-worker-${hash(worker)}.js`;
const result = await build({
  entryPoints: Object.fromEntries(Object.entries(ENTRIES).map(([name, file]) => [name, path.join(here, 'src', file)])),
  bundle: true, splitting: true, minify: true, format: 'esm', target: 'es2022', jsx: 'transform', charset: 'utf8',
  outdir: assets, entryNames: '[name]-[hash]', chunkNames: '[name]-[hash]', legalComments: 'inline', write: false,
});
for (const f of oldMap) fs.rmSync(path.join(assets, f));
fs.writeFileSync(path.join(assets, workerFile), worker);
const made = {};
for (const f of result.outputFiles) {
  const name = path.basename(f.path), entry = Object.keys(ENTRIES).find((e) => name.startsWith(`${e}-`));
  if (entry) made[entry] = name;
  fs.writeFileSync(f.path, f.text.replaceAll('__WORKER__', workerFile));
}

// 2. Files of the app that point to them
const pages = fs.readFileSync(path.join(out, 'index.html'), 'utf8').match(/assets\/(pages-[\w-]+\.js)/)[1];
const appFile = read(pages).match(/import\(`\.\/(App-[\w-]+\.js)`\)/)?.[1] ?? read(pages).match(/\.\/(App-[\w-]+\.js)/)[1];
const fileOf = (name) => list().find((f) => f.startsWith(`${name}-`) && f.endsWith('.js'));
const cities = fileOf('topCities'), known = read(appFile).match(/import\s*\{([^}]*)\}\s*from\s*["`]\.\/topCities/)[1].match(/(\w+) as Pe\b/)[1];
const from = { cloud: fileOf('cloud'), places: fileOf('PlacesView'), moderation: fileOf('moderation'), feedback: fileOf('feedback') };
const changed = {
  [appFile]: async (app) => {
    app = patchSplash(app, made.splash);
    app = /map-screen-\w+\.js/.test(app) ? await updateApp(app, made['map-screen'], fileOf('cloud')) : await patchApp(app, made['map-screen'], fileOf('cloud'));
    return patchGuest(patchGuide(patchLegal(patchDeletePage(patchMe(patchEditButton(patchLandmarkSpots(patchFeedWords(patchExport(patchPasswords(patchNewStamp(await patchProfile(app, made.parts, made.stats), made.parts)), made['photo-links'])), made.landmarks)), made.me))), made.guide), made.guest);
  },
  [fileOf('FlipBook')]: async (c) => patchPins(patchRing(patchEditPage(patchPages(await patchCovers(c, made.covers))))),
  [fileOf('PassportView')]: (c) => patchPassport(c, made.parts),
  [fileOf('cloud')]: (c) => patchHandles(patchSafeCloud(patchAccounts(patchFriendHome(patchCloud(c, made['photo-links']))))),
  [fileOf('busy')]: (c) => patchGames(c, made.games),
  [fileOf('backend')]: async (c) => patchBlocks(patchLandmarks(patchSaveTrip(await patchBackend(c, made.countries)), made.landmarks), fileOf('cloud')),
  [fileOf('moderation')]: async (c) => patchHome(await patchStore(c), made.home),
  [fileOf('PlacesView')]: async (c) => patchHomeList(patchLandmarkList(patchStamps(await patchPlaces(c, made.parts)), made.landmarks), made.home),
  [fileOf('FriendsView')]: async (c) => patchSafety(await patchFriends(c, made.social, from), made.safety),
  [fileOf('CalendarView')]: async (c) => patchTripStatus(await patchCalendar(c, made.social, from)),
  [fileOf('FeedView')]: (c) => patchFeed(c, made.social, from),
  [fileOf('SocialView')]: patchSocialView,
  [fileOf('StatsView')]: (c) => patchStats(c, made.stats, cities, known),
};
const patched = await Promise.all(Object.entries(changed).map(async ([file, patch]) => [file, await patch(read(file))]));
for (const [file, code] of patched) fs.writeFileSync(path.join(assets, file), code);

// 3. New names for every file that changed, and for every file that points at one of those
const js = list().filter((f) => f.endsWith('.js'));
const renamed = new Set(Object.keys(changed));
for (let size = 0; size !== renamed.size;) {
  size = renamed.size;
  for (const f of js) if (!renamed.has(f)) { const c = read(f); if ([...renamed].some((r) => c.includes(r))) renamed.add(f); }
}
const stamp = hash(...Object.values(made), ...patched.map(([, code]) => code));
const names = new Map([...renamed].map((f) => [f, f.replace(/-[\w-]{8}\.js$/, `-${hash(stamp, f)}.js`)]));
const swap = (c) => { for (const [a, b] of names) c = c.replaceAll(a, b); return c; };
for (const f of js) {
  const c = read(f), next = swap(c);
  if (names.has(f)) fs.rmSync(path.join(assets, f));
  if (names.has(f) || next !== c) fs.writeFileSync(path.join(assets, names.get(f) ?? f), next);
}
const index = path.join(out, 'index.html');
const html = swap(fs.readFileSync(index, 'utf8')), version = String(Date.now());

// 4. Everything the first screen needs is asked for at once, instead of one file after the other
const begin = new Set(), importsOf = (c) => [...c.matchAll(/(?:\bfrom|\bimport)\s*["'`]\.\/([\w-]+\.js)["'`]/g)].map((m) => m[1]);
const follow = (f) => { if (begin.has(f) || !fs.existsSync(path.join(assets, f))) return; begin.add(f); importsOf(read(f)).forEach(follow); };
const main = html.match(/assets\/(pages-[\w-]+\.js)/)[1];
follow(main);
follow(names.get(appFile) ?? appFile);
begin.delete(main);
const styles = list().filter((f) => /^App-.*css$/.test(f));
const links = [...[...begin].map((f) => `<link rel="modulepreload" crossorigin href="./assets/${f}">`), ...styles.map((f) => `<link rel="preload" as="style" crossorigin href="./assets/${f}">`)].join('');
fs.writeFileSync(index, html.replace(/<!--start-->.*?<!--\/start-->/s, () => `<!--start-->${links}<!--/start-->`).replace(/(<meta name="wf-build" content=")\d*/, `$1${version}`));
fs.writeFileSync(path.join(out, 'version.txt'), version);

// 5. The files that stay on the phone
const unused = /^admin1-/;
const keep = [...list().filter((f) => /\.(js|css)$/.test(f) && !unused.test(f)).map((f) => `./assets/${f}`), './manifest.webmanifest', './icon-180.png?v=globe', './icon-192.png?v=globe'];
fs.writeFileSync(path.join(out, 'sw.js'), fs.readFileSync(path.join(here, 'src/sw.js'), 'utf8').replace('__BUILD__', version).replace('__FILES__', () => JSON.stringify(keep)));

const size = (f) => `${Math.round(fs.statSync(path.join(assets, f)).size / 1024)} KB`;
for (const f of list().filter((f) => /^(App|map-screen|worldmap|map-worker|covers|splash|games|parts|stats|social|landmarks|countries|us-shapes|backend|moderation|PlacesView|FlipBook|PassportView)-.*js$/.test(f))) console.log(f, size(f));
console.log('renamed', names.size, 'files');
