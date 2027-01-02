/*
 * Keeps the files of the app on the phone, so that it opens fast and also without internet. Made by map/build.mjs.
 * Only files that are the same for everyone: no photos, no accounts and nothing from the server with the travel logs.
 */
const BUILD = '__BUILD__', FILES = __FILES__;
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
