/**
 * Photos are private: a link only works for a day, and only you and your friends can get one.
 * What is saved on the account keeps the plain address of each photo. In the app that address is swapped for a link that works.
 */
interface Bucket {
  createSignedUrls(paths: string[], seconds: number): Promise<{ data: { path: string | null; signedUrl: string | null }[] | null; error: unknown }>;
  upload(path: string, file: Blob, options: object): Promise<{ error: unknown }>;
  remove(paths: string[]): Promise<unknown>;
  getPublicUrl(path: string): { data: { publicUrl: string } };
}
interface Deps {
  bucket(): Bucket;
  getStore(): any;
  setStore(change: (state: any) => any): void;
  /** Puts everything on the account now. Fails when that did not work. */
  saveNow(user: string): Promise<void>;
}

const DAY = 86400, KEEP = 'wayfarer.photo-links', SEEN = 'wayfarer.photos-checked';
const LINK = /(https?:\/\/[^"\\\s]+?\/storage\/v1\/object\/)(?:public|sign)(\/trip-photos\/)([^"\\\s?]+)(?:\?[^"\\\s]*)?/g;
const now = () => Date.now() / 1000;
const readKeep = (key: string, empty: any) => { try { return JSON.parse(localStorage.getItem(key) ?? '') ?? empty; } catch { return empty; } };
const writeKeep = (key: string, value: unknown) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* full or private storage: links are asked for again next time */ } };
const pathOf = (raw: string) => { try { return decodeURIComponent(raw); } catch { return raw; } };

/** Whether a JPEG says where it was taken. */
export function hasPlace(bytes: Uint8Array) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  for (let i = 0; i + 14 < bytes.length; i++) {
    // "Exif\0\0", then the list of what is in there. 0x8825 is the place.
    if (bytes[i] === 0x45 && bytes[i + 1] === 0x78 && bytes[i + 2] === 0x69 && bytes[i + 3] === 0x66 && !bytes[i + 4] && !bytes[i + 5]) {
      const start = i + 6, little = bytes[start] === 0x49;
      try {
        const list = start + view.getUint32(start + 4, little), count = view.getUint16(list, little);
        for (let k = 0; k < count; k++) if (view.getUint16(list + 2 + k * 12, little) === 0x8825) return true;
      } catch { /* not a real list */ }
    }
    // The same in the newer text form: "GPSL" of exif:GPSLatitude
    if (bytes[i] === 0x47 && bytes[i + 1] === 0x50 && bytes[i + 2] === 0x53 && bytes[i + 3] === 0x4c && bytes[i + 4] === 0x61) return true;
  }
  return false;
}
/** The same picture, drawn anew, so nothing but the picture is left. */
async function redraw(file: Blob) {
  const picture = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const scale = Math.min(1, 2048 / Math.max(picture.width, picture.height)), canvas = document.createElement('canvas');
  canvas.width = Math.round(picture.width * scale); canvas.height = Math.round(picture.height * scale);
  canvas.getContext('2d')!.drawImage(picture, 0, 0, canvas.width, canvas.height);
  picture.close();
  return new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.88));
}

/** For "Export my data": your photos themselves, since their links end. Friends' photos stay with your friends. */
export async function packPhotos(data: any) {
  const packed = new Map<string, string>(), { friends, ...mine } = data;
  const urls = [...new Set([...JSON.stringify(mine).matchAll(LINK)].map((m) => m[0]))];
  await Promise.all([0, 1, 2, 3, 4, 5].map(async () => {
    for (let url = urls.pop(); url; url = urls.pop()) {
      try {
        const answer = await fetch(url);
        if (!answer.ok) throw new Error(`${answer.status}`);
        const file = await answer.blob();
        packed.set(url, await new Promise<string>((done, fail) => { const r = new FileReader(); r.onload = () => done(r.result as string); r.onerror = fail; r.readAsDataURL(file); }));
      } catch { throw new Error('Some photos could not be loaded. Check your connection and try again.'); }
    }
  }));
  return { ...JSON.parse(JSON.stringify(mine).replace(LINK, (all) => packed.get(all) ?? all)), ...(friends && { friends: JSON.parse(JSON.stringify(friends).replace(LINK, '$1public$2$3')) }) };
}

export function makePhotoLinks({ bucket, getStore, setStore, saveNow }: Deps) {
  let links: Record<string, [url: string, until: number]> = readKeep(KEEP, {});
  let asked: Promise<unknown> = Promise.resolve();
  const good = (path: string, left = 0) => links[path]?.[1] > now() + left;
  const pathsIn = (data: unknown) => [...new Set([...(JSON.stringify(data) ?? '').matchAll(LINK)].map((m) => pathOf(m[3])))];
  /** Every link in `data` that is known to work, in place of the address. */
  const swap = <T,>(data: T): T => (data == null ? data : JSON.parse(JSON.stringify(data).replace(LINK, (all, _a, _b, raw) => (good(pathOf(raw)) ? links[pathOf(raw)][0] : all))));

  /** Asks for the links that are missing or about to end. A photo without one keeps its address, so nothing gets lost. */
  const ask = (paths: string[], left: number) => (asked = asked.then(async () => {
    const need = paths.filter((p) => !good(p, left));
    for (let i = 0; i < need.length; i += 200) {
      const { data } = await bucket().createSignedUrls(need.slice(i, i + 200), DAY);
      for (const one of data ?? []) if (one.path && one.signedUrl) links[one.path] = [one.signedUrl, now() + DAY - 60];
    }
    if (need.length) { links = Object.fromEntries(Object.entries(links).filter(([, [, until]]) => until > now())); writeKeep(KEEP, links); }
  }).catch((error) => console.warn('Photo links could not be renewed', error)));
  const fresh = async <T,>(data: T): Promise<T> => { const paths = pathsIn(data); if (!paths.length) return data; await ask(paths, DAY / 4); return swap(data); };

  const inApp = (s: any) => ({ photos: s.photos, profile: s.profile, friends: s.friends });
  const change = (edit: (part: any) => any) => setStore((s) => ({ ...s, ...edit(inApp(s)) }));
  /** An app that stays open for days gets new links in time. */
  const renew = async () => {
    const paths = pathsIn(inApp(getStore()));
    if (!paths.some((p) => !good(p, DAY / 4))) return;
    await ask(paths, DAY / 4);
    change(swap);
  };

  /** Photos from before the app always removed the place: put a clean copy on the account, then drop the old one. */
  const clean = async (user: string) => {
    const seen = new Set<string>(readKeep(SEEN, []));
    for (const path of pathsIn({ photos: getStore().photos })) {
      if (seen.has(path) || !path.startsWith(`${user}/`) || !good(path)) continue;
      try {
        const answer = await fetch(links[path][0]);
        if (!answer.ok) continue;
        const file = await answer.blob();
        if (hasPlace(new Uint8Array(await file.arrayBuffer()))) {
          const copy = await redraw(file), next = `${path.slice(0, path.lastIndexOf('/'))}/${crypto.randomUUID()}.jpg`;
          if (!copy || copy.size < 400 || (await bucket().upload(next, copy, { contentType: 'image/jpeg', upsert: false })).error) continue;
          const url = await one(bucket().getPublicUrl(next).data.publicUrl);
          let used = false;
          change((part) => ({ ...part, photos: JSON.parse(JSON.stringify(part.photos ?? {}).replace(LINK, (all, _a, _b, raw) => (pathOf(raw) === path ? (used = true, url) : all))) }));
          if (!used) { await bucket().remove([next]); continue; } // removed meanwhile
          await saveNow(user);
          await bucket().remove([path]);
          seen.add(next);
        }
        seen.add(path);
        writeKeep(SEEN, [...seen]);
      } catch (error) { console.warn('A photo could not be checked', error); }
    }
  };

  const one = async (url: string) => { await ask(pathsIn(url), DAY / 4); return swap(url); };
  /** Before the account has loaded: no broken pictures from links that ended. The account still has every photo. */
  const hide = () => {
    const ended = (x: unknown) => typeof x === 'string' && pathsIn(x).some((p) => !good(p));
    const face = (p: any) => (p ? { ...p, ...(ended(p.avatar) && { avatar: null }), ...(ended(p.passportPhoto) && { passportPhoto: null }) } : p);
    const album = (all: any) => (all ? Object.fromEntries(Object.entries<any>(all).map(([k, list]) => [k, Array.isArray(list) ? list.filter((u) => !ended(u)) : list])) : all);
    if (pathsIn(inApp(getStore())).some((p) => !good(p))) {
      change((part) => ({ photos: album(part.photos), profile: face(part.profile), friends: Array.isArray(part.friends) ? part.friends.map((f: any) => ({ ...face(f), ...(f.photos && { photos: album(f.photos) }) })) : part.friends }));
    }
  };
  return {
    fresh, one, hide, clean, renew,
    /** What goes to the account: addresses, never links that end. */
    plain: <T,>(data: T): T => JSON.parse(JSON.stringify(data).replace(LINK, '$1public$2$3')),
    forget: () => { links = {}; try { localStorage.removeItem(KEEP); localStorage.removeItem(SEEN); } catch { /* nothing was kept */ } },
  };
}
