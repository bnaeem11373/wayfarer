/*
 * Keeps the files of the app on the phone, so that it opens fast and also without internet. Made by map/build.mjs.
 * Only files that are the same for everyone: no photos, no accounts and nothing from the server with the travel logs.
 */
const BUILD = '1798867658928', FILES = ["./assets/AchievementsView-035c6356.js","./assets/App-f7edde69.js","./assets/App-iyY6E-tp.css","./assets/CalendarView-90f6124b.js","./assets/FeedView-37a654ec.js","./assets/FlipBook-bb397d83.js","./assets/FriendsView-902a6699.js","./assets/PassportView-edf3f41f.js","./assets/PlacesView-190cda73.js","./assets/SocialView-a5d74efe.js","./assets/StatsView-af8ddc11.js","./assets/backend-9c2d1bfb.js","./assets/busy-0841fda1.js","./assets/chunk-3PJVEQZN.js","./assets/chunk-PXBB45GI.js","./assets/chunk-QO33P64S.js","./assets/chunk-R4KIGPCD.js","./assets/chunk-TYL2CM4M.js","./assets/chunk-UJY2GC4M.js","./assets/chunk-V3WN4WGW.js","./assets/chunk-VUIUX7WK.js","./assets/client-852e0822.js","./assets/cloud-189bbcfc.js","./assets/countries-74DA5AIB.js","./assets/covers-25543OX6.js","./assets/feedback-9ec9310e.js","./assets/games-PNFM53RM.js","./assets/guest-SFKO6NDQ.js","./assets/guide-3ZRWBOUX.js","./assets/home-XCPJ5I3C.js","./assets/landmarks-XGHY246I.js","./assets/map-screen-EDGPVPTX.js","./assets/map-worker-5ae8ff4a.js","./assets/me-SCDKTZSR.js","./assets/moderation-557ed806.js","./assets/pages-C6ZqFO22.css","./assets/pages-d6221b5a.js","./assets/parts-VEB6XHTE.js","./assets/photo-links-TS2ETWNQ.js","./assets/react-3f764ddf.js","./assets/safety-5VU4EU4Q.js","./assets/social-Z3GOH7LY.js","./assets/splash-RNCLTLFP.js","./assets/stats-7UBMJWRE.js","./assets/topCities-CasaeJCs.js","./assets/us-shapes-6IVB2BZQ.js","./assets/worldmap-4GOQIFNO.js","./manifest.webmanifest","./icon-180.png?v=globe","./icon-192.png?v=globe"];
const APP = 'safarpolis-app-', MAP = 'safarpolis-map-', NOW = APP + BUILD, ROOT = new URL('./', self.location).pathname;
const appCaches = async () => (await caches.keys()).filter((name) => name.startsWith(APP));

/** The page goes in last: a set of files with a page is complete. */
async function save() {
  const cache = await caches.open(NOW);
  const have = new Set((await cache.keys()).map((r) => r.url)), todo = FILES.map((f) => new URL(f, self.location).href).filter((url) => !have.has(url));
  const one = async () => {
    for (let url = todo.pop(); url; url = todo.pop()) {
      // A name never gets other contents, so a copy from the version before is just as good.
      const answer = await caches.match(url) ?? await fetch(url);
      if (!answer.ok) throw new Error(`${url} ${answer.status}`);
      await cache.put(url, answer);
    }
  };
  await Promise.all([one(), one(), one(), one()]);
  const page = await fetch('./', { cache: 'no-store' });
  // Right after an update the host can still give the old page. Then this is tried again later.
  if (!page.ok || !(await page.clone().text()).includes(BUILD)) throw new Error('The page is from another version');
  await cache.put('./', page);
}
async function savedPage() {
  for (const name of (await appCaches()).reverse()) {
    const page = await (await caches.open(name)).match('./');
    if (page) return page;
  }
  return undefined;
}
/** Always the newest page. The saved one is for when there is no internet, or hardly any. */
async function page(request) {
  const online = fetch(request, { cache: 'no-store' });
  online.catch(() => {});
  const slow = new Promise((done) => setTimeout(done, 3000));
  const answer = await Promise.race([online.catch(() => undefined), slow]);
  if (answer && answer.status < 500) return answer;
  return await savedPage() ?? online;
}
/** Pieces of the map that were looked at, without the small ones from up close. */
async function piece(request, version) {
  const name = MAP + version, known = await caches.match(request, { cacheName: name });
  if (known) return known;
  const answer = await fetch(request);
  if (answer.ok) {
    const copy = answer.clone();
    caches.open(name).then((cache) => cache.put(request, copy)).catch(() => {});
    caches.keys().then((all) => all.filter((n) => n.startsWith(MAP) && n !== name).forEach((n) => caches.delete(n)));
  }
  return answer;
}

self.addEventListener('install', (event) => { self.skipWaiting(); event.waitUntil(save()); });
self.addEventListener('activate', (event) => event.waitUntil((async () => {
  // The version before stays too, for a page that is still open.
  const old = (await appCaches()).filter((name) => name !== NOW);
  await Promise.all(old.slice(0, -1).map((name) => caches.delete(name)));
  await self.clients.claim();
})()));
self.addEventListener('fetch', (event) => {
  const { request } = event, url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || !url.pathname.startsWith(ROOT)) return;
  const path = url.pathname.slice(ROOT.length), tile = path.match(/^map-data\/tiles\/[0-4]\//);
  if (request.mode === 'navigate') { if (!path || path === 'index.html') event.respondWith(page(request)); return; }
  if (tile && url.searchParams.get('v')) event.respondWith(piece(request, url.searchParams.get('v')));
  else if (/^assets\//.test(path) || FILES.includes(`./${path}${url.search}`)) event.respondWith(caches.match(request, { ignoreVary: true }).then((known) => known ?? fetch(request)));
});
