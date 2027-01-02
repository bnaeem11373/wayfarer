/**
 * Plugs this folder's screens into the built app: the map screen, the passport, the game maps and the stats.
 * The rest of the app only exists as built files, so single-letter names below are the built names.
 */
import { parse } from 'acorn';
import MagicString from 'magic-string';
import { transform } from 'esbuild';

const depsWith = (cloudFile) => `{
  React: I, useStore: n, setStore: y, themeOf: v, countries: m, landmarkById: me, landmarkSpots: dn, tripsOf: r, tripSummary: x, knownCities: Pe, places: fe.places, friendName: d, saveFile: Ge,
  markCountry: (code, as) => fe.places.mark(code, as),
  daily: { closeExpired: rn, read: an, modeNames: Ht },
  signUp: () => Qe(),
  takeFindRequest: () => { const wanted = ln; ln = !1; return wanted; },
  isOwner: async () => { const { n: cloud } = await import("./${cloudFile}"), { data: { session } } = await cloud.auth.getSession(); if (!session) return !1; const { data } = await cloud.auth.getUser(); return (data?.user ?? session.user).app_metadata?.owner === !0; },
  sound: P, headingFont: f, TripSheet: w, DailyChallenge: cn, LegendChip: pn, MarkButton: mn,
  nameOf: g
}`;

const squeeze = async (code) => (await transform(code, { format: 'esm', target: 'esnext', treeShaking: true, minifyWhitespace: true, charset: 'utf8', legalComments: 'none' })).code;
const parsed = (code) => parse(code, { ecmaVersion: 'latest', sourceType: 'module' });

/** The map screen is in already: give it the newest file and the newest list of what it needs. */
export async function updateApp(code, screenFile, cloudFile) {
  const s = new MagicString(code);
  for (const node of parsed(code).body) {
    if (node.type === 'ImportDeclaration' && /\/map-screen-/.test(node.source.value)) s.overwrite(node.source.start, node.source.end, `"./${screenFile}"`);
    if (node.type === 'VariableDeclaration') for (const d of node.declarations) {
      if (d.id.name === 'fn' && d.init?.callee?.name === '__makeMapScreen') s.overwrite(d.init.arguments[0].start, d.init.arguments[0].end, depsWith(cloudFile));
    }
  }
  return squeeze(s.toString());
}

/** Puts in the opening screen. Later builds only point to its newest file. */
export function patchSplash(code, splashFile) {
  if (/splash-\w+\.js/.test(code)) return code.replace(/splash-\w+\.js/, splashFile);
  const s = new MagicString(code);
  let screens = 0, icons = 0;
  for (const node of parsed(code).body) {
    if (node.type !== 'FunctionDeclaration') continue;
    const text = code.slice(node.start, node.end);
    if (node.id.name === 'V' && text.includes('theme-color')) icons++;
    if (!text.includes('wf-splash-word')) continue;
    s.overwrite(node.start, node.end, `var ${node.id.name}=__makeSplash({React:I,useStore:n,themeOf:v,headingFont:f,prepare:()=>V()});`); screens++;
  }
  if (screens !== 1 || icons !== 1) throw new Error(`The opening screen is not the one this was written for (${screens}, ${icons})`);
  s.prepend(`import{makeSplash as __makeSplash}from"./${splashFile}";`);
  return s.toString();
}

/** Replaces the list of passport covers and the drawing of a cover. Everything else in that file stays. */
export async function patchCovers(code, coversFile) {
  if (/covers-\w+\.js/.test(code)) return code.replace(/covers-\w+\.js/, coversFile);
  const s = new MagicString(code);
  let list = 0, draw = 0;
  for (const node of parsed(code).body) {
    const text = code.slice(node.start, node.end);
    if (node.type === 'VariableDeclaration') for (const d of node.declarations) {
      if (d.init?.type === 'ArrayExpression' && code.slice(d.init.start, d.init.end).includes('badge:`lm-wonders`')) { s.overwrite(d.init.start, d.init.end, '__COVERS'); list++; }
    }
    if (node.type === 'FunctionDeclaration' && text.includes('`WAYFARER`') && text.includes('passport cover')) {
      s.overwrite(node.start, node.end, `var ${node.id.name}=__makeCover(${text.match(/\(0,(\w+)\.useId\)/)[1]});`); draw++;
    }
  }
  if (list !== 1 || draw !== 1) throw new Error(`The passport file is not the one this was written for (${list}, ${draw})`);
  s.prepend(`import{COVERS as __COVERS,makeCover as __makeCover}from"./${coversFile}";`);
  return squeeze(s.toString());
}

export async function patchApp(code, screenFile, cloudFile) {
  const s = new MagicString(code);
  const ast = parsed(code);
  const fns = new Map(), vars = new Map();
  for (const node of ast.body) {
    if (node.type === 'FunctionDeclaration') fns.set(node.id.name, node);
    if (node.type === 'VariableDeclaration') for (const d of node.declarations) if (d.id.type === 'Identifier') vars.set(d.id.name, d);
  }
  const text = (node) => code.slice(node.start, node.end);
  const must = (ok, what) => { if (!ok) throw new Error(`This is not the App file the patch was written for: ${what}`); };

  const screen = fns.get('fn'), globe = fns.get('Rt'), library = vars.get('bt');
  must(screen && text(screen).includes('mapChart') && text(screen).includes('Find a country'), 'map screen');
  must(globe && text(globe).includes('bt.default.Map'), 'globe');
  must(library && text(library).includes('MapLibre'), 'map library');
  must((code.match(/\bbt\.default\b/g) ?? []).length === (text(globe).match(/\bbt\.default\b/g) ?? []).length, 'library used elsewhere');

  const credit = 'Map data: Highcharts Maps (Natural Earth). ';
  must(code.split(credit).length === 2, 'map credit');
  s.appendLeft(code.indexOf(credit) + credit.length, 'Cities: GeoNames (CC BY 4.0). ');
  s.overwrite(screen.start, screen.end, `var fn = __makeMapScreen(${depsWith(cloudFile)});`);
  s.remove(globe.start, globe.end);
  // Emptying these lets the unused-code pass below drop the old library and its helpers.
  for (const name of ['bt', 'Mt', 'Pt', 'Ft', 'Tt', 'wt']) s.overwrite(vars.get(name).init.start, vars.get(name).init.end, '0');
  s.prepend(`import { makeMapScreen as __makeMapScreen } from "./${screenFile}";\n`);
  return squeeze(s.toString());
}

/** Overwrites top-level parts of a built file. `edits` maps what to look for to what goes there; each must be found exactly once. */
async function patchFile(code, files, what, build) {
  const names = Object.keys(files);
  if (names.every((n) => new RegExp(`\\./${n}-\\w+\\.js`).test(code))) return names.reduce((c, n) => c.replace(new RegExp(`\\./${n}-\\w+\\.js`, 'g'), `./${files[n]}`), code);
  const s = new MagicString(code), ast = parsed(code), text = (n) => code.slice(n.start, n.end);
  const vars = new Map(), fns = new Map();
  for (const node of ast.body) {
    if (node.type === 'FunctionDeclaration') fns.set(node.id.name, node);
    if (node.type === 'VariableDeclaration') for (const d of node.declarations) if (d.id.type === 'Identifier') vars.set(d.id.name, d);
  }
  const must = (ok, part) => { if (!ok) throw new Error(`${what} is not the file this was written for: ${part}`); };
  /** The smallest parts of this kind in `root` that pass the test. */
  const inside = (root, type, test) => {
    const hits = [];
    const walk = (n) => {
      if (!n || typeof n !== 'object') return;
      if (Array.isArray(n)) { n.forEach(walk); return; }
      if (n.type === type && test(text(n), n)) hits.push(n);
      for (const k in n) if (k !== 'type') walk(n[k]);
    };
    walk(root);
    return hits;
  };
  build({
    s, ast, vars, fns, text, must, inside,
    fn(name, mark, next) { const n = fns.get(name); must(n && text(n).includes(mark), name); s.overwrite(n.start, n.end, next); },
    init(name, mark, next) { const d = vars.get(name); must(d?.init && text(d.init).slice(0, 400).includes(mark), name); s.overwrite(d.init.start, d.init.end, next); },
    only(root, type, test, part) { const hits = inside(root, type, test); must(hits.length === 1, `${part} (${hits.length})`); return hits[0]; },
  });
  return squeeze(s.toString());
}

/** The colors of the paper, where a passport can give its own. Canvas drawings do not use these. */
const PAPER = { F4EEDC: 'paper', EDE5CC: 'back', D9CFB2: 'edge', E3D9BD: 'lines', E6DCC1: 'lines', '8C7F5E': 'soft', '6B6046': 'soft' };
const tinted = (code) => code.replace(/(?<!,)#(\w{6})\b/g, (all, c) => (PAPER[c] ? `var(--pp-${PAPER[c]},${all})` : all));
/** Puts the paper colors of cover `cover` around a built part. */
const inPaper = (jsx, cover, part) => ` (0,${jsx}.jsx)("div",{style:{display:"contents",...__paperVars(${cover})},children:${part}})`;

/** The inside of the passport: the ID page with its own photo, paper that goes with the cover, and stamps that only show real dates. */
export const patchPassport = (code, parts) => patchFile(code, { parts }, 'The passport file', ({ s, fns, only, text, must }) => {
  const file = (name) => { const m = code.match(new RegExp(`\\./${name}-[\\w-]+\\.js`)); must(m, `${name} import`); return m[0]; };
  const mine = fns.get('k'), friend = fns.get('j'), page = fns.get('A');
  must(mine && friend && page && text(page).includes('`BEARER`'), 'pages');
  const call = (root, name, test = () => true) => only(root, 'CallExpression', (c, n) => c.startsWith(`(0,E.jsx)(${name},{`) && n.arguments.length === 2 && test(c), name);
  const props = (node) => new Map(node.arguments[1].properties.map((q) => [q.key.name, text(q.value)]));
  for (const [root, cover, store] of [[mine, 'C', 'e'], [friend, 'x', 'e']]) {
    const own = root === mine, id = call(root, 'A'), p = props(id);
    s.overwrite(id.start, id.end, ` (0,E.jsx)(__IdPage,{${own ? 'mine' : 'friend'}:${store},name:${p.get('name')},cities:${p.get('cities')},achievements:${p.get('achievements')}${own ? `,onPhoto:${p.get('onPhoto')}` : ''}})`);
    const stamps = call(root, 'M').arguments[1].properties.find((q) => q.key.name === 'dates').value;
    s.overwrite(stamps.start, stamps.end, `__stampDates(${store}.trips)`);
    for (const part of [call(root, 'h'), call(root, 'y')]) { s.appendLeft(part.start, inPaper('E', cover, '').slice(0, -2)); s.appendRight(part.end, '})'); }
  }
  // The list to change the order of the stamps shows the same dates.
  const row = only(mine, 'ConditionalExpression', (c) => /^e\.visitedAt\?\.\[t\]\?new Intl/.test(c), 'dates in the list');
  s.overwrite(row.start, row.end, text(row).replace(/e\.visitedAt(\?\.)?\[t\]/g, '__stampDates(e.trips)[t]'));
  const crop = call(mine, 'p'), q = props(crop), close = q.get('onCancel');
  s.overwrite(crop.start, crop.end, ` (0,E.jsx)(__IdPhoto,{file:${q.get('file')},t:${q.get('t')},old:e.profile.passportPhoto,onDone:${close}})`);
  s.overwrite(page.start, page.end, '');
  s.append(';var __deps={React:T,headingFont:a,countries:__countries,Lines:_,PhotoButton:x,setStore:c,sound:l,readPhoto:__readPhoto,keepPhoto:__keepPhoto,dropPhoto:__dropPhoto},__IdPage=__makeIdPage(__deps),__IdPhoto=__makeIdPhoto(__deps);');
  s.prepend(`import{makeIdPage as __makeIdPage,makeIdPhoto as __makeIdPhoto,paperVars as __paperVars,stampDates as __stampDates}from"./${parts}";import{r as __countries}from"${file('moderation')}";import{__readPhoto,__keepPhoto,__dropPhoto}from"${file('FlipBook')}";`);
}).then(tinted);

/** The pages that turn: paper in the color of the cover, and the photo reader for the ID photo. */
export function patchPages(code) {
  if (!code.includes('__readPhoto')) {
    if (!/async function x\(\w+\)\{.{0,80}createImageBitmap/.test(code)) throw new Error('The photo reader is not where it was');
    const cloud = code.match(/import\{f as p\}from"(\.\/cloud-[\w-]+\.js)"/);
    if (!cloud) throw new Error('The photo storage is not where it was');
    code = `import{l as __dropPhoto}from"${cloud[1]}";${code};export{x as __readPhoto,p as __keepPhoto,__dropPhoto};`;
  }
  return tinted(code);
}
export const patchStamps = tinted;

/** The page that shows a new stamp is a page of your passport too, and a friend's ID page comes along with the friend. */
export function patchNewStamp(code, parts) {
  if (!code.includes('__paperVars')) {
    const page = code.match(/onClick:\(\)=>(\w+)\(`fly`\),style:\{position:`absolute`,inset:0,zIndex:58,/), date = code.match(/date:(\w+)\.visitedAt\?\.\[(\w+)\]\?\?Date\.now\(\),size:168/);
    if (!page || !date) throw new Error('The new stamp page is not where it was');
    code = code.replace(date[0], `date:__stampDates(${date[1]}.trips)[${date[2]}],size:168`).replace(page[0], `${page[0]}...__paperVars(ye(${date[1]}.profile.passportCover)),`);
    code = `import{paperVars as __paperVars,stampDates as __stampDates}from"./${parts}";${code}`;
    const kept = '`Your profile, photo and bio`', told = 'home country, passport note, countries,';
    if (code.split(kept).length !== 2 || code.split(told).length !== 2) throw new Error('The privacy text is not where it was');
    code = code.replace(told, 'home country, passport note, passport photo, country of origin, citizenship, countries,').replace(kept, '`Your profile, photos, passport and bio`');
  }
  return tinted(code);
}
export function patchCloud(code, linksFile) {
  if (/photo-links-\w+\.js/.test(code)) return code.replace(/photo-links-\w+\.js/, linksFile);
  const swap = (from, to, part) => {
    const found = typeof from === 'string' ? code.split(from).length - 1 : (code.match(new RegExp(from, 'g')) ?? []).length;
    if (found !== 1) throw new Error(`The account file is not the one this was written for: ${part} (${found})`);
    code = code.replace(from, to);
  };
  if (!code.includes('passportOrigin')) swap(/passportNote:typeof (\w+)\.passportNote==`string`\?\1\.passportNote:void 0,/, (all) => all + ['passportPhoto', 'passportOrigin', 'passportCitizen'].map((k) => all.replaceAll('passportNote', k)).join(''), 'friends');
  // Photos are private: links that end in the app, plain addresses on the account.
  swap('data:Ua(a()),', 'data:__links.plain(Ua(a())),', 'save');
  swap('let i=r.data?.data??null;', 'let i=await __links.fresh(r.data?.data??null);', 'load');
  swap('i=n.length?await Q.from(`atlases`).select(`user_id, data`).in(`user_id`,n):{data:[]},', 'i={data:n.length?await __links.fresh((await Q.from(`atlases`).select(`user_id, data`).in(`user_id`,n)).data??[]):[]},', 'load friends');
  swap('return Q.storage.from(`trip-photos`).getPublicUrl(a).data.publicUrl}', 'return __links.one(Q.storage.from(`trip-photos`).getPublicUrl(a).data.publicUrl)}', 'new photo');
  swap('?null:Q.storage.from(`trip-photos`).getPublicUrl(i).data.publicUrl}', '?null:await __links.one(Q.storage.from(`trip-photos`).getPublicUrl(i).data.publicUrl)}', 'new profile photo');
  // Every photo is drawn anew, so the place it was taken never leaves the phone.
  swap('if(e.type===`image/jpeg`&&e.size>0&&e.size<38e4)return e;', '', 'small photos');
  swap('`image/jpeg`,.72)', '`image/jpeg`,.8)', 'photo quality');
  swap('typeof window<`u`&&(Q.auth.onAuthStateChange((e,t)=>{', 'typeof window<`u`&&(__links.hide(),document.addEventListener(`visibilitychange`,()=>{Ba&&!document.hidden&&__links.renew()}),setInterval(()=>{Ba&&__links.renew()},18e5),Q.auth.onAuthStateChange((e,t)=>{e===`SIGNED_OUT`&&__links.forget();', 'start');
  swap('try{await _o(e),await vo()}catch{}', 'try{await _o(e),await vo()}catch{}setTimeout(()=>{Ba&&__links.clean(e.id)},4e3)', 'after loading');
  swap('async function Ga(e){', 'var __links=__makePhotoLinks({bucket:()=>Q.storage.from(`trip-photos`),getStore:a,setStore:l,saveNow:e=>Ga(e)});async function Ga(e){', 'links');
  return `import{makePhotoLinks as __makePhotoLinks}from"./${linksFile}";${code}`;
}

/** New accounts need a longer password. Logging in with an older, shorter one still works. */
export function patchPasswords(code) {
  const rule = /if\((\w+)\.length<6\)throw Error\(`Password must be at least 6 characters\.`\);if\((\w+)===`signup`/;
  const m = code.match(rule);
  if (!m) { if (code.includes('at least 8 characters')) return code; throw new Error('The password rule is not where it was'); }
  const label = /(\w+)\(`Password`,/g;
  if ((code.match(label) ?? []).length !== 1) throw new Error('The password field is not where it was');
  code = code.replace(label, (_all, field) => `${field}(${m[2]}===\`signup\`?\`Password, at least 8 characters\`:\`Password\`,`);
  return code.replace(rule, `if($2===\`signup\`&&$1.length<8)throw Error(\`Password must be at least 8 characters.\`);if($2===\`signup\``);
}

/** "Export my data" saves the photos themselves, and the privacy text says what happens to the place a photo was taken. */
export function patchExport(code, linksFile) {
  if (/photo-links-\w+\.js/.test(code)) return code.replace(/photo-links-\w+\.js/, linksFile);
  const rule = /JSON\.stringify\((\{exportedAt:.*?wayfarer\.games`\)\?\?`\[\]`\)\}),null,2\)/, told = 'Friends you add can open them. Other people cannot.';
  if (!rule.test(code) || code.split(told).length !== 2) throw new Error('The export or the privacy text is not where it was');
  code = code.replace(rule, 'JSON.stringify(await __packPhotos($1),null,2)').replace(told, `${told} The place a photo was taken is removed before it is uploaded.`);
  return `import{packPhotos as __packPhotos}from"./${linksFile}";${code}`;
}

/** The profile: the big passport, and how many countries were new this year. */
export const patchProfile = (code, parts, stats) => patchFile(code, { parts, stats }, 'The App file', ({ s, fns, only, text, must }) => {
  const me = fns.get('hn'), card = fns.get('En');
  must(me && card, 'profile');
  const book = only(me, 'CallExpression', (c) => /^\(0,\w+\.jsxs\)\([`"]button/.test(c) && c.includes('Open my passport'), 'passport');
  const pick = (from, re, part) => { const m = from.match(re); must(m, part); return m[1]; };
  const old = text(book), cover = pick(old, /cover:(\w+),name:/, 'cover'), name = pick(old, /cover:\w+,name:(\w+)/, 'name'), stamps = pick(old, /(\w+)===1\?/, 'stamps'), go = pick(old, /(\w+)\([`"]passport[`"]\)/, 'open');
  const theme = pick(text(me), /(\w+)=v\(\w+\.theme\)/, 'theme');
  s.overwrite(book.start, book.end, ` (0,L.jsx)(__PassportCard,{cover:${cover},name:${name},stamps:${stamps},t:${theme},onOpen:()=>${go}("passport")})`);
  const fresh = only(me, 'VariableDeclarator', (c) => /^\w+=Object\.values\(\w+\.visitedAt/.test(c), 'new this year');
  s.overwrite(fresh.init.start, fresh.init.end, `__newIn(${pick(text(fresh), /\((\w+)\.visitedAt/, 'store')},new Date().getFullYear()).length`);
  const list = only(card, 'VariableDeclarator', (c) => /^\w+=\w+\.visited\.filter\(.{1,30}visitedAt/.test(c), 'year card');
  s.overwrite(list.init.start, list.init.end, `__newIn(${pick(text(list), /=(\w+)\.visited\./, 'store')},${pick(text(list), /getFullYear\(\)===(\w+)/, 'year')})`);
  s.append(';var __PassportCard=__makePassportCard(I,ge,f);');
  s.prepend(`import{makePassportCard as __makePassportCard}from"./${parts}";import{newIn as __newIn}from"./${stats}";`);
});

/** The game maps no longer need the old map library. */
export const patchGames = (code, games) => patchFile(code, { games }, 'The games file', ({ s, fn }) => {
  fn('w', 'mapChart', 'var w=__makeGameMap(S,_);');
  s.prepend(`import{makeGameMap as __makeGameMap}from"./${games}";`);
});

/** The old map library and its shapes leave; the same shapes come back in a much smaller file. */
export const patchBackend = (code, countries) => patchFile(code, { countries }, 'The data file', ({ s, ast, text, fn, init, must }) => {
  init('y', 'Highcharts', '0'); init('fs', 'y.default', '0'); init('ps', 'Polygon', '0'); init('ms', 'Palestine', '0'); init('ds', 'WGS84', '0');
  const start = ast.body.filter((n) => n.type === 'ExpressionStatement' && text(n).includes('globalThis.proj4'));
  must(start.length === 1, 'projections');
  s.remove(start[0].start, start[0].end);
  fn('ws', 'geojson', '');
  fn('Ts', 'gs||=', 'function Ts(){return gs||=__own()}');
  fn('Es', '_s||=', 'function Es(){return _s||=__other()}');
  s.prepend(`import{ownShapes as __own,otherShapes as __other}from"./${countries}";`);
});

/** Two world maps of the old library. The app still reads the names of the countries from them, so only their outlines go. */
export async function patchStore(code) {
  const s = new MagicString(code);
  let n = 0;
  for (const node of parsed(code).body) if (node.type === 'VariableDeclaration') for (const d of node.declarations) {
    if (!d.init || !/^\{type:`Topology`/.test(code.slice(d.init.start, d.init.start + 40))) continue;
    const { objects } = new Function(`return ${code.slice(d.init.start, d.init.end)}`)();
    const geometries = Object.values(objects).flatMap((o) => o.geometries ?? []).map(({ properties: q = {} }) => ({ properties: { 'hc-key': q['hc-key'], name: q.name, continent: q.continent } }));
    s.overwrite(d.init.start, d.init.end, JSON.stringify({ objects: { names: { geometries } } })); n++;
  }
  return n ? squeeze(s.toString()) : code;
}

/** The map of the 50 states. */
export const patchPlaces = (code, parts) => patchFile(code, { parts }, 'The places file', ({ s, init, fns, only, must }) => {
  const list = fns.get('B');
  must(list, 'states');
  init('F', 'United States of America', '0'); init('z', 'features', '0');
  const draw = only(list, 'CallExpression', (c) => /^\(0,\w+\.useEffect\)/.test(c), 'state map');
  s.overwrite(draw.start, draw.end, ' 0');
  const box = only(list, 'CallExpression', (c) => /^\(0,\w+\.jsx\)\([`"]div[`"],\{ref:a/.test(c), 'state map box');
  s.overwrite(box.start, box.end, ' (0,S.jsx)(__StatesMap,{t:e,on:r.states??[],onPick:o})');
  s.append(';var __StatesMap=__makeStatesMap(x);');
  s.prepend(`import{makeStatesMap as __makeStatesMap}from"./${parts}";`);
});

/** The stats page counts from your trips and your cities. */
export const patchStats = (code, stats, cities, citiesName) => patchFile(code, { stats }, 'The stats file', ({ s, fn, fns, only }) => {
  fn('g', 'visitedAt', 'var g=__makeTravels({React:f,useStore:t,knownCities:__known,nameOf:o,continentOf:i,continents:m});');
  const page = fns.get('v'), year = fns.get('y');
  const swap = (root, type, test, next, part) => { const n = only(root, type, test, part); s.overwrite(n.start, n.end, next); };
  swap(page, 'CallExpression', (c) => c === 'n(r.dist,i)', 'r.ready?n(r.dist,i):`…`', 'distance');
  swap(page, 'TemplateLiteral', (c) => c === '`${i} between trips`', '`${i} traveled`', 'distance label');
  swap(page, 'ConditionalExpression', (c) => /^r\.far\?n\(r\.far\.d,i\)/.test(c), 'r.far?n(r.far.d,i):r.ready?`—`:`…`', 'farthest');
  swap(page, 'CallExpression', (c) => c === 'o(r.far.c)', 'r.far.name', 'farthest name');
  swap(page, 'TemplateLiteral', (c) => c.startsWith('`Distance is estimated'), 'r.note(i)', 'footnote');
  swap(year, 'ForStatement', (c) => c.includes('v.length'), 'y=r.yearKm[s]??0;', 'year distance');
  swap(year, 'CallExpression', (c) => c === 'g.map(e=>c(e))', '0', 'year middles');
  s.prepend(`import{makeTravels as __makeTravels}from"./${stats}";import{${citiesName} as __known}from"./${cities}";`);
});

/** Where a built file gets one of the app's own things from: `import{a as b}` of `file`, with the name it has here. */
const partsOf = (jsx, react, more) => `{React:${react},sound:__sound,Stamp:__Stamp,continentOf:__continentOf,nameOf:${more.nameOf},friendName:${more.friendName},headingFont:${more.font},useStore:${more.store},themeOf:${more.theme},sync:()=>__cloud().then(e=>e.syncFriends())`;
const socialImports = (social, { cloud, places, moderation, feedback }) => `import{makeSocial as __makeSocial}from"./${social}";import{r as __Stamp}from"./${places}";import{l as __continentOf,m as __friendName}from"./${moderation}";import{t as __sound}from"./${feedback}";const __cloud=()=>import(\`./${cloud}\`).then(e=>e.c);`;

/** The friends page: a podium of passports, and you against one friend. Adding, accepting, nicknames and games stay the app's own. */
export const patchFriends = (code, social, files) => patchFile(code, { social }, 'The friends file', ({ s, fns, only, text, must }) => {
  const list = fns.get('ae'), one = fns.get('re');
  must(list && one, 'pages');
  const root = only(list, 'ReturnStatement', (c) => c.includes('`Games`') && c.includes('padding:`0 16px`'), 'list').argument.arguments[1].properties.find((q) => q.key.name === 'children').value;
  const game = root.elements.find((n) => text(n).startsWith('s&&')), friend = root.elements.find((n) => text(n).startsWith('E&&'));
  must(game && friend && text(game).includes('onExit:()=>c(!1)'), 'what opens on top');
  s.overwrite(root.start, root.end, `[${text(friend)},${text(game)},(0,B.jsx)(__social.Ranking,{state:e,t:a,loggedIn:C,covered:s||!!E,text:u,setText:e=>{d(e),h(null)},note:p,add:D,pending:C?x:[],accept:O,open:v,games:e=>{try{e&&sessionStorage.setItem(\`wayfarer.open-match\`,e)}catch{}c(!0)}})]`);

  const kids = only(one, 'ArrayExpression', (c, n) => n.elements.length > 9 && c.includes('Back to friends') && c.includes('Remove friend'), 'friend page'), parts = kids.elements.map(text);
  const find = (mark, part) => { const hits = parts.filter((c) => c.includes(mark)); must(hits.length === 1, `${part} (${hits.length})`); return hits[0]; };
  const old = [find('Back to friends', 'top'), find('(ie,{', 'circles'), find('Ask `', 'wish list'), find('Head to head', 'games'), find("'s passport`", 'passport')];
  const names = [find('placeholder:`Nickname`', 'nickname'), find('Only you see this', 'nickname hint')], end = find('Remove friend', 'remove');
  const middle = parts.filter((c) => !old.includes(c) && !names.includes(c) && c !== end && !/^[xy]&&/.test(c)), over = parts.filter((c) => /^[xy]&&/.test(c));
  must(middle.length === 5 && over.length === 2, `friend parts ${middle.length} ${over.length}`);
  s.overwrite(kids.start, kids.end, `[(0,B.jsx)(__social.Versus,{state:r,friend:e,codes:D,t:s,won:N,lost:R,back:n,challenge:()=>f(!0),passport:()=>g(!0),photo:()=>S(!0)}),${[...middle, ...names.map((c) => c.replace('flex:1,height:38', 'flex:1,minWidth:0,height:38')), end, ...over].join(',')}]`);
  s.append(`;var __social=__makeSocial(${partsOf('B', 'z', { nameOf: 'c', friendName: '__friendName', font: 'o', store: 't', theme: 'l' })},matches:E});`);
  s.prepend(socialImports(social, files));
});

/** The calendar becomes a departures board, with the app's own sheets to add and remove a trip. */
export const patchCalendar = (code, social, files) => patchFile(code, { social }, 'The calendar file', ({ s, fn, fns, text, must }) => {
  must(text(fns.get('T')).includes('Plan a trip') && text(fns.get('w')).includes('Removing…'), 'sheets');
  fn('S', 'visibilitychange', `var S=__makeSocial(${partsOf('m', 'p', { nameOf: 's', friendName: '__friendName', font: 'a', store: 't', theme: 'c' })},AddSheet:T,RemoveSheet:w}).Departures;`);
  s.prepend(socialImports(social, files));
});

/** Real trips of friends in place of the made-up travelers. */
export const patchFeed = (code, social, files) => patchFile(code, { social }, 'The feed file', ({ s, fn }) => {
  fn('b', 'feed.list', `var b=__makeSocial(${partsOf('', 'd', { nameOf: 'r', friendName: '__friendName', font: 'n', store: 't', theme: 'i' })},places:s.places,likes:{load:async()=>{let{n:e}=await import("./${files.cloud}"),t=await e.rpc("card_likes_near_me");if(t.error)throw t.error;return t.data},give:async(e,t,n)=>{let{n:r}=await import("./${files.cloud}"),i=await r.rpc("like_card",{owner_handle:e,card_id:t,liked:n});if(i.error)throw i.error}}}).Postcards;`);
  s.prepend(socialImports(social, files));
});

/** The three pages of the Social tab. Another page can ask for one of them. */
export function patchSocialView(code) {
  if (code.includes('`wayfarer-social`')) return code;
  const from = 'return window.addEventListener(`wayfarer-play-match`,e),()=>window.removeEventListener(`wayfarer-play-match`,e)';
  for (const part of [from, '[`calendar`,`Calendar`]']) if (code.split(part).length !== 2) throw new Error(`The Social file is not the file this was written for: ${part}`);
  return code.replace('[`calendar`,`Calendar`]', '[`calendar`,`Trips`]')
    .replace(from, 'let __go=e=>d(e.detail);return window.addEventListener(`wayfarer-social`,__go),window.addEventListener(`wayfarer-play-match`,e),()=>{window.removeEventListener(`wayfarer-social`,__go),window.removeEventListener(`wayfarer-play-match`,e)}');
}

/** What the app says about the Feed, now that it shows trips of friends. */
export function patchFeedWords(code) {
  if (code.includes('Hearts you gave')) return code;
  const words = [
    ['[`Community feed`,`No harassment, hate speech, spam or sexual content. Report posts or comments that break these rules, and block anyone you don\'t want to hear from. Reported content is hidden and reviewed; we remove content and suspend accounts that break the rules.`]',
      '[`Postcards`,`Trips you give a month show up as postcards for the friends you accepted, with your first photo from there. No hate speech, spam or sexual content in names, notes or photos. Remove a friend to stop sharing with them. We remove content and suspend accounts that break the rules.`]'],
    ['friends, game scores, and settings', 'friends, hearts on postcards, game scores, and settings'],
    ['`Your Feed posts, comments and likes`', '`Hearts you gave and got on postcards`'],
  ];
  for (const [from, to] of words) { if (code.split(from).length !== 2) throw new Error(`The App file does not say: ${from.slice(0, 40)}`); code = code.replace(from, () => to); }
  return code;
}

const swapAll = (code, what, pairs) => { for (const [from, to] of pairs) { if (code.split(from).length !== 2) throw new Error(`${what} does not have: ${from.slice(0, 60)}`); code = code.replace(from, () => to); } return code; };
/** A trip that is still to come is a plan or confirmed: `booked` on the trip. The sheet asks, the board can change it. */
export const patchTripStatus = (code) => (code.includes('StatusPick') ? code : swapAll(code, 'The calendar file', [
  ['var S=__makeSocial(', 'var __social=__makeSocial('],
  ['RemoveSheet:w}).Departures;', 'RemoveSheet:w,confirm:async(e,t,n)=>{let i=r().trips?.[e]??[];for(let r=0;r<i.length;r++)i[r].month===t&&await l.places.saveTripAt(e,r,{...i[r],booked:n})}}),S=__social.Departures;'],
  ['[C,w2]=(0,p.useState)(``)', '[C,w2]=(0,p.useState)(``),[__sure,__setSure]=(0,p.useState)(!1)'],
  ['{cities:y,month:e2,nights:null,rating:0,notes:``}', '{cities:y,month:e2,nights:null,rating:0,notes:``,...e2>=n2&&{booked:__sure}}'],
  ['!g&&E.length>0&&(0,m.jsx)(`div`,{style:{', '!g&&E.length>0&&(0,m.jsx)(`div`,{style:{flexShrink:0,'],
  ['onClick:()=>{A()},style:{height:46,', 'onClick:()=>{A()},style:{flexShrink:0,height:46,'],
  ['C&&(0,m.jsx)(`div`,{style:{fontSize:13,color:d2.danger}', 'e2>=n2&&g&&(0,m.jsx)(`div`,{style:{display:`flex`,flexShrink:0},children:(0,m.jsx)(__social.StatusPick,{t:d2,on:__sure,set:__setSure})}),C&&(0,m.jsx)(`div`,{style:{fontSize:13,color:d2.danger}'],
]));
/** Saving a trip keeps whether it is confirmed, also from sheets that do not know about it. */
export const patchSaveTrip = (code) => (code.includes('.booked') ? code : swapAll(code, 'The data file', [
  ['notes:n2.notes.slice(0,280)}', 'notes:n2.notes.slice(0,280),...typeof n2.booked==`boolean`&&{booked:n2.booked}}'],
  ['(r3[t2]=o2,c2=t2)', '(r3[t2]={...typeof r3[t2].booked==`boolean`&&{booked:r3[t2].booked},...o2},c2=t2)'],
]));

const newest = (code, name, file) => (new RegExp(`\\./${name}-\\w+\\.js`).test(code) ? code.replace(new RegExp(`\\./${name}-\\w+\\.js`, 'g'), `./${file}`) : null);
/** 100 more landmarks at the end of the app's own list. */
export const patchLandmarks = (code, file) => newest(code, 'landmarks', file) ?? `import{moreLandmarks as __moreLandmarks}from"./${file}";${swapAll(code, 'The data file', [
  ['p(`waitangi`,`Waitangi Treaty Grounds`,`Bay of Islands`,`nz`,`Oceania`,`built`)]', 'p(`waitangi`,`Waitangi Treaty Grounds`,`Bay of Islands`,`nz`,`Oceania`,`built`),...__moreLandmarks.map(e=>p(...e))]'],
])}`;
/** Where landmarks are on the map. The daily question picks a country first, so that the many in the USA do not come up more often. */
export const patchLandmarkSpots = (code, file) => newest(code, 'landmarks', file) ?? `import{moreSpots as __moreSpots}from"./${file}";${swapAll(code, 'The App file', [
  ['var dn={eiffel:', 'var dn={...__moreSpots,eiffel:'],
  ['a3=oe(e4,n2)[0],o3=Array.from(r2)', 'c3=oe([...new Set(e4.map(e5=>e5.country))],n2)[0],a3=oe(e4.filter(e5=>e5.country===c3),n2)[0],o3=Array.from(r2)'],
])}`;
/** The list of landmarks: a button for the USA and a field to search. */
export const patchLandmarkList = (code, file) => newest(code, 'landmarks', file) ?? `import{LANDMARK_GROUPS as __groups,landmarkFits as __fits}from"./${file}";${swapAll(code, 'The places file', [
  ['[p2,m2]=(0,x.useState)(null),h2=new Set(e2.landmarks??[])', '[p2,m2]=(0,x.useState)(null),[__q,__setQ]=(0,x.useState)(``),h2=new Set(e2.landmarks??[])'],
  ['d.filter(e3=>r2===`All`||e3.region===r2)', 'd.filter(e3=>__fits(e3,r2,__q,s(e3.country)))'],
  ['(0,S.jsx)(`div`,{style:{display:`flex`,gap:6},children:[`All`,...u].map(e3=>(0,S.jsx)(`button`,{onClick:()=>{i2(e3),l2(0)},style:{flex:e3===`All`?.7:1,height:32,padding:0,',
    '(0,S.jsx)(`input`,{value:__q,onChange:e3=>__setQ(e3.target.value),placeholder:`Search landmarks`,"aria-label":`Search landmarks`,type:`search`,autoComplete:`off`,autoCorrect:`off`,spellCheck:false,enterKeyHint:`search`,name:`wf-landmark-search`,style:{height:40,flexShrink:0,borderRadius:12,border:`1px solid ${n2.line}`,background:n2.surface,color:n2.ink,padding:`0 12px`,fontSize:16,width:`100%`,boxSizing:`border-box`}}),(0,S.jsx)(`div`,{role:`group`,"aria-label":`Part of the world`,className:`wf-scroll`,style:{display:`flex`,gap:6,overflowX:`auto`,flexShrink:0,margin:`0 -16px`,padding:`0 16px`},children:__groups.map(e3=>(0,S.jsx)(`button`,{"aria-pressed":r2===e3,onClick:()=>{i2(e3),l2(0)},style:{flex:`none`,height:34,padding:`0 13px`,'],
  ['children:e3===`Americas`?`Amer.`:e3===`Oceania`?`Ocea.`:e3},e3))', 'children:e3},e3))'],
  ['children:[e3.place,`, `,s(e3.country)]', 'children:[e3.place,`, `,e3.country===`us`?`USA`:s(e3.country)]'],
  ['overscrollBehavior:`contain`},children:y2.map((e3,t2)=>{let r3=h2.has(e3.id)', 'overscrollBehavior:`contain`},children:!y2.length?(0,S.jsx)(`div`,{style:{padding:`24px 0`,textAlign:`center`,fontSize:14,color:n2.muted},children:`No landmark found. Try a city, state or country.`}):y2.map((e3,t2)=>{let r3=h2.has(e3.id)'],
])}`;

/** Home counts as traveled: every change of what is saved on the phone goes through `withHome`. */
export const patchHome = (code, file) => newest(code, 'home', file) ?? `import{withHome as __withHome}from"./${file}";${swapAll(code, 'The store file', [
  ['O={...t2??w(O.theme),user:{name:e2.name.trim()||`Traveler`,email:e2.email,handle:N(e2.name,e2.email)},theme:t2?.theme??O.theme};', 'O=__withHome({...t2??w(O.theme),user:{name:e2.name.trim()||`Traveler`,email:e2.email,handle:N(e2.name,e2.email)},theme:t2?.theme??O.theme});'],
  ['O=e2(O);', 'O=__withHome(e2(O));'],
])}`;
/** A friend's home counts too, also before they have opened this version. */
export const patchFriendHome = (code) => (code.includes('f.push(h.home)') ? code : swapAll(code, 'The account file', [
  ['c.push({handle:a,name:l,visited:f.length,countries:f,', 'typeof h.home==`string`&&h.home&&!f.includes(h.home)&&f.push(h.home);c.push({handle:a,name:l,visited:f.length,countries:f,'],
]));
/** The list of countries says which one is home, and does not offer to remove it. */
export const patchHomeList = (code, file) => newest(code, 'home', file) ?? `import{homeCountry as __home}from"./${file}";${swapAll(code, 'The places file', [
  ['onRemove:()=>{I2(_2),v2(null)}', 'onRemove:_2===__home(e2)?void 0:()=>{I2(_2),v2(null)}'],
  ['u3=H(l3)||(y2===`visited`?`Tap for details`', 'u3=H(l3)||(y2===`visited`?t2===__home(e2)?`Home`:`Tap for details`'],
])}`;

/** The profile card gets a button to edit it, and the pencil sits on the photo it belongs to. */
export const patchEditButton = (code) => (code.includes('"Edit profile"') || /\.\/me-\w+\.js/.test(code) ? code : swapAll(code, 'The App file', [
  ['onFiles:e4=>O2(e4[0]),style:{cursor:`pointer`,flexShrink:0}', 'onFiles:e4=>O2(e4[0]),style:{cursor:`pointer`,flexShrink:0,position:`relative`}'],
  ['children:d2.bio||`Add a short bio`})]})]}),', 'children:d2.bio||`Add a short bio`})]}),(0,L.jsxs)(`button`,{"aria-label":"Edit profile",onClick:()=>{P(`tap`);l2(true)},style:{alignSelf:`flex-start`,flexShrink:0,height:36,minWidth:36,padding:window.innerWidth<350?0:`0 12px`,justifyContent:`center`,display:`inline-flex`,alignItems:`center`,gap:6,borderRadius:999,border:`1.5px solid ${o2.accent}`,background:`transparent`,color:o2.ink,fontSize:13,fontWeight:700,cursor:`pointer`},children:[(0,L.jsx)(`svg`,{width:14,height:14,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:2.2,strokeLinecap:`round`,strokeLinejoin:`round`,"aria-hidden":true,children:(0,L.jsx)(`path`,{d:`M4 20h4L19 9l-4-4L4 16z`})}),window.innerWidth<350?null:`Edit`]})]}),'],
]));
/** The edit page: the fields scroll, so Save is always in view, and a home that is not set says so. */
export const patchEditPage = (code) => (code.includes('`Not set`') ? code : swapAll(code, 'The profile file', [
  ['gap:12,padding:`0 16px 12px`},children:[(0,v.jsxs)(`div`,{style:{display:`flex`,alignItems:`center`,gap:14},children:[(0,v.jsx)(b,{size:72,', 'gap:12,padding:`0 16px 12px`},children:[(0,v.jsxs)(`div`,{className:`wf-scroll`,style:{flex:1,minHeight:0,display:`flex`,flexDirection:`column`,gap:12,overflowY:`auto`,WebkitOverflowScrolling:`touch`,overscrollBehavior:`contain`,margin:`0 -16px`,padding:`0 16px 4px`},children:[(0,v.jsxs)(`div`,{style:{display:`flex`,alignItems:`center`,gap:14},children:[(0,v.jsx)(b,{size:72,'],
  ['children:s.map(e3=>(0,v.jsx)(`option`,{value:e3.code,children:e3.name},e3.code))', 'children:[(0,v.jsx)(`option`,{value:``,children:`Not set`},``),...s.map(e3=>(0,v.jsx)(`option`,{value:e3.code,children:e3.name},e3.code))]'],
  ['(0,v.jsxs)(`div`,{style:{flex:1,minHeight:0},children:[(0,v.jsx)(`div`,{style:{fontSize:12,color:x2.muted,marginBottom:6},children:`Pin up to 3 badges`})', '(0,v.jsxs)(`div`,{style:{flexShrink:0},children:[(0,v.jsx)(`div`,{style:{fontSize:12,color:x2.muted,marginBottom:6},children:`Pin up to 3 badges`})'],
  ['children:e3.name},e3.id)})})]}),(0,v.jsxs)(`div`,{style:{display:`flex`,gap:8},children:[(0,v.jsx)(`button`,{onClick:()=>{M2(S2),', 'children:e3.name},e3.id)})})]})]}),(0,v.jsxs)(`div`,{style:{display:`flex`,gap:8,flexShrink:0},children:[(0,v.jsx)(`button`,{onClick:()=>{M2(S2),'],
]));

/** One ring around your photo, in the color of the theme. There is no color to choose anymore. */
export const patchRing = (code) => (code.includes('__ring') ? code : swapAll(code, 'The profile file', [
  ['function b({size:e2=48,name:t2,avatar:n2,color:r2}){let ', 'function b({size:e2=48,name:t2,avatar:n2}){let __ring=l(n().theme),r2=__ring.accent,'],
  ['borderRadius:`50%`,objectFit:`cover`,boxShadow:`0 0 18px ${r2}88`', 'display:`block`,borderRadius:`50%`,objectFit:`cover`,boxShadow:`0 0 18px ${r2}88`'],
  ['border:`2px solid ${r2}`}}):', 'border:`${e2>60?3:2}px solid ${r2}`}}):'],
  ['background:r2,color:`#0B1026`', 'background:r2,color:__ring.accentInk'],
  ['(0,v.jsxs)(`div`,{children:[(0,v.jsx)(`div`,{style:{fontSize:12,color:x2.muted,marginBottom:6},children:`Color`}),(0,v.jsx)(`div`,{style:{display:`flex`,gap:10},children:y.map(e3=>(0,v.jsx)(`button`,{"aria-label":`Color ${e3}`,"aria-pressed":j2.color===e3,onClick:()=>M2(t3=>({...t3,color:e3})),style:{width:32,height:32,borderRadius:`50%`,background:e3,border:`3px solid ${j2.color===e3?x2.ink:`transparent`}`,cursor:`pointer`}},e3))})]}),', ''],
]));

/** No badges to pin: they all have their place under Awards. */
export const patchPins = (code) => {
  if (!code.includes('`Pin up to 3 badges`')) return code;
  const from = ',(0,v.jsxs)(`div`,{style:{flexShrink:0},children:[(0,v.jsx)(`div`,{style:{fontSize:12,color:x2.muted,marginBottom:6},children:`Pin up to 3 badges`})', to = 'children:e3.name},e3.id)})})]})';
  const a = code.indexOf(from), b = code.indexOf(to, a);
  if (a < 0 || b < 0) throw new Error('The pinned badges are not where they were');
  return code.slice(0, a) + code.slice(b + to.length);
};

/** The Me tab from me.tsx. Editing, the photo and its cropping stay the app's own. */
export const patchMe = (code, file) => {
  const again = newest(code, 'me', file);
  if (again) return again;
  const cut = (from, to) => { const a = code.indexOf(from), b = code.indexOf(to, a); if (a < 0 || b < 0 || code.indexOf(from, a + 1) >= 0) throw new Error(`The App file does not have: ${from.slice(0, 60)}`); return [a, b]; };
  const [p1, p2] = cut('(0,L.jsxs)(A,{ariaLabel:d2.avatar?', ',(0,L.jsxs)(`div`,{style:{flex:1,minWidth:0}');
  const photo = code.slice(p1, p2).replace('size:72', 'size:__size');
  const [a, b] = cut('(0,L.jsxs)(`div`,{className:`wf-glass`,style:{borderRadius:24,padding:16,display:`flex`,flexDirection:`column`,gap:12,position:`relative`}', ']})}function gn({');
  code = `${code.slice(0, a)}(0,L.jsx)(__me.Me,{t:o2,state:a2,name:p2,continents:h2,badges:_2,cover:S2,newThisYear:C2,problem:w2,go:e3,photo:__size=>${photo}})${code.slice(b)}`;
  const buttons = '_2===`me`&&!w2&&(0,L.jsx)(__me.MeButtons,{t:t2,onShare:()=>C2(true),onEdit:()=>{T2(true),D2(e4=>e4+1)}})';
  const menu = code.split('(0,L.jsx)(Hn,{t:t2,name:s(e3)');
  if (menu.length !== 3) throw new Error('The App file does not have both account menus');
  code = `${menu[0]}${buttons},(0,L.jsx)(Hn,{t:t2,name:s(e3)${menu[1].replace(/children:$/, `children:[${buttons},`)}(0,L.jsx)(Hn,{t:t2,name:s(e3)${menu[2].replace('onLogout:()=>{Qe()}})', 'onLogout:()=>{Qe()}})]')}`;
  return `import{makeMe as __makeMe}from"./${file}";${code};var __me=__makeMe({React:I,headingFont:f,nameOf:g,sound:P,PassportCard:__PassportCard});`;
};

/**
 * Safarpolis shares its login with Saap Seedhi and Imposter. Logging out is for this app on this phone only, and a phone
 * that is still logged in after the account was deleted elsewhere logs out instead of saving it all again. Deleting also
 * clears the copy of the map on the phone, because the same login can come back.
 * The server side is in server/supabase/migrations/0005_separate_accounts.sql.
 */
export const patchAccounts = (code) => (code.includes('__endLogin') ? code : swapAll(code, 'The account file', [
  ['async function Ga(e){let{error:t}=await Q.from(`atlases`).upsert({user_id:e,data:__links.plain(Ua(a())),updated_at:new Date().toISOString()});$(t)}',
    'async function __endLogin(e,t){Ba=!1;try{await Q.auth.signOut({scope:`local`})}catch{}try{t&&sessionStorage.setItem(`wayfarer.auth-note`,t)}catch{}s(),i(null);try{for(let t of Object.keys(localStorage))t.startsWith(`wayfarer`)&&t.endsWith(`.${e}`)&&localStorage.removeItem(t)}catch{}}async function Ga(e){let{error:t}=await Q.from(`atlases`).upsert({user_id:e,data:__links.plain(Ua(a())),updated_at:new Date().toISOString()});if(t?.message===`safarpolis_deleted`){let t=`This account was deleted. Log in again to start a new one.`;await __endLogin(e,t);throw Error(t)}$(t)}'],
  ['async function ro(){Ba=!1,await Q.auth.signOut()}', 'async function ro(){Ba=!1,await Q.auth.signOut({scope:`local`})}'],
  // It used to delete only the map when the server could not delete the account, and then say it was done.
  ['if(!(await Q.functions.invoke(`delete-account`,{method:`POST`})).error){Ba=!1;try{await Q.auth.signOut()}catch{}s(),i(null);return}await Q.rpc(`delete_my_data`);let n=await Q.from(`atlases`).delete().eq(`user_id`,t);if(n.error&&!/does not exist|schema cache/i.test(n.error.message))throw Error(Ha(n.error.message));await Co(t),Ba=!1,await Q.auth.signOut(),s(),i(null)}',
    'window.clearTimeout(Va);if((await Q.functions.invoke(`delete-account`,{method:`POST`})).error)throw Error(`The account could not be deleted. Check your connection and try again.`);await __endLogin(t)}'],
]));
/** Some handles are longer than 10 letters, from before that rule, or were made from a name of 1 or 2. Friends could not add them. */
export const patchHandles = (code) => (code.includes('.atlas`') ? code : swapAll(code, 'The account file', [
  ['async function yo(e){let t=e.trim().replace(/^@/,``).toLowerCase();if(!/^[a-z0-9._]{3,10}$/.test(t))throw Error(`Handles are 3–10 letters, numbers, dots or underscores.`)',
    'async function yo(e){let t=e.trim().replace(/^@/,``).toLowerCase();if(!/^[a-z0-9._]{1,20}$/.test(t))throw Error(`Handles have only letters, numbers, dots or underscores.`)'],
  ['var so=(e,t)=>(e||', 'var so=(e,t)=>{let n=__slug(e,t);return n.length<3?`${n}.atlas`:n},__slug=(e,t)=>(e||'],
]));
/** The page to delete the account, and the privacy page, say what happens to the other games. */
export const patchDeletePage = (code) => (code.includes('Saap Seedhi') ? code : swapAll(code, 'The App file', [
  ['children:`This can\'t be undone.`})', 'children:`This can\'t be undone. Your Saap Seedhi and Imposter accounts are not touched.`})'],
  ['and profile from your account and from this phone, then signs you out. You can', 'and profile from your account and from this phone, then signs you out. Saap Seedhi and Imposter accounts on the same login are kept, and the login is deleted with the last of them. You can'],
]));

/**
 * Privacy and safety. Friends and handles come from functions that only answer what the app shows,
 * names and notes of friends go through the word filter, and there is report and block.
 * The server side is in server/supabase/migrations/0006_safety.sql.
 */
export const patchSafeCloud = (code) => {
  if (code.includes('blockCloud')) return code;
  const words = code.match(/from"(\.\/moderation-[\w-]+\.js)"/)?.[1];
  if (!words) throw new Error('The account file does not use the word filter');
  return `import{t as __words}from"${words}";${swapAll(code, 'The account file', [
    ['removeFriendCloud:()=>xo,', 'removeFriendCloud:()=>xo,blockCloud:()=>__block,unblockCloud:()=>__unblock,blockedCloud:()=>__blocked,'],
    ['(await Q.from(`atlases`).select(`user_id, data`).in(`user_id`,n)).data??[]', '(await Q.rpc(`safarpolis_friend_atlases`)).data??[]'],
    ['l=r?.name??`Traveler`;if(n.status===`pending`', 'l=__clean(r?.name??`Traveler`);if(n.status===`pending`'],
    ['m=d?.trips&&typeof d.trips==`object`?d.trips:{},h=d?.profile&&typeof d.profile==`object`?d.profile:{},', 'm=__cleanTrips(d?.trips),h=d?.profile&&typeof d.profile==`object`?{...d.profile,bio:__clean(d.profile.bio),passportNote:__clean(d.profile.passportNote)}:{},'],
    ['name:t?.name??`A traveler`}', 'name:__clean(t?.name??`A traveler`)}'],
    ['r=await Q.from(`profiles`).select(`user_id, handle, name`).eq(`handle`,t).maybeSingle();', 'r=await Q.rpc(`safarpolis_find`,{their_handle:t}).maybeSingle();'],
    ['let n=await co();if(!n)throw Error(`Log in first.`);', 'let n=await co();if(!n)throw Error(`Log in first.`);__polite(t);'],
    ['async function eo(e,t,n,r){', 'async function eo(e,t,n,r){__polite(r);__polite(e);'],
    ['async function xo(e){', 'var __clean=e=>typeof e==`string`?__words(e).text:e,__cleanTrips=e=>e&&typeof e==`object`?Object.fromEntries(Object.entries(e).map(([e,t])=>[e,Array.isArray(t)?t.map(e=>({...e,notes:__clean(e?.notes)})):t])):{},__polite=e=>{if(__words(String(e??``)).filtered)throw Error(`Please pick a different name or handle. Your friends will see it.`)};async function __block(e){$((await Q.rpc(`safarpolis_block`,{their_handle:e})).error),await vo()}async function __unblock(e){$((await Q.rpc(`safarpolis_unblock`,{their_handle:e})).error)}async function __blocked(){let e=await Q.rpc(`safarpolis_blocked`);return $(e.error),(e.data??[]).map(e=>({handle:e.handle,first:__clean(e.name).split(` `)[0]||e.handle}))}async function xo(e){'],
  ])}`;
};
/** The list of blocked people in Settings is the one on the server, unless you play as a guest. */
export const patchBlocks = (code, cloudFile) => {
  if (code.includes('blockCloud')) return code;
  const online = (name, args) => `{let e9=n().user;if(e9&&e9.email!==\`guest@wayfarer.app\`)return(await import("./${cloudFile}")).c.${name}(${args})}`;
  return swapAll(code, 'The data file', [
    ['async block(e2,t2){', `async block(e2,t2){${online('blockCloud', 'e2')}`],
    ['async unblock(e2){', `async unblock(e2){${online('unblockCloud', 'e2')}`],
    ['async blocked(){', `async blocked(){${online('blockedCloud', '')}`],
  ]);
};
export const patchSafety = (code, file) => newest(code, 'safety', file) ?? `import{makeSafety as __makeSafety}from"./${file}";${swapAll(code, 'The friends file', [
  ['children:`Remove friend`})]}),x2&&', 'children:`Remove friend`})]}),(0,B.jsx)(__Safety,{t:s2,friend:e2,onBack:n2}),x2&&'],
  ['function re({friend:e2,onBack:n2}){', 'var __Safety=__makeSafety({React:z,cloud:__cloud});function re({friend:e2,onBack:n2}){'],
])}`;
/** The policy and the terms are one page each, for the app, the website and the stores. */
export const patchLegal = (code) => {
  if (code.includes('./terms.html')) return code;
  const cut = (c, from, to, put) => { const a = c.indexOf(from), b = c.indexOf(to, a); if (a < 0 || b < 0) throw new Error(`The App file does not have: ${from}`); return c.slice(0, a) + put + c.slice(b + to.length); };
  let c = cut(code, 'Ke={privacy:{title:', 'latest version.`]]}}', 'Ke={}');
  c = cut(c, '(0,L.jsxs)(`div`,{style:{borderTop:`1px solid ${r2.line}`,paddingTop:12},children:[(0,L.jsxs)(`div`,{style:{display:`flex`,alignItems:`center`,gap:8,color:r2.ink,fontWeight:600,marginBottom:6,fontSize:14},children:[(0,L.jsx)(T,{s:16}),` GitHub repository`', ':`Not linked`})]}),', '');
  const link = (page, name) => `(0,L.jsx)(\`a\`,{href:\`./${page}.html\`,style:{color:\`inherit\`,textDecoration:\`underline\`},children:\`${name}\`})`;
  return swapAll(c, 'The App file', [
    ['if(l2===`privacy`||l2===`terms`)return(0,L.jsx)(Ye,{t:r2,kind:l2,onBack:()=>u2(`about`)});', ''],
    ['(0,L.jsx)(`button`,{onClick:()=>u2(`privacy`),style:tt(r2),children:`Privacy policy`}),(0,L.jsx)(`button`,{onClick:()=>u2(`terms`),style:tt(r2),children:`Terms of use`})',
      '(0,L.jsx)(`button`,{onClick:()=>window.open(`./privacy.html`),style:tt(r2),children:`Privacy policy`}),(0,L.jsx)(`button`,{onClick:()=>window.open(`./terms.html`),style:tt(r2),children:`Terms of use`}),(0,L.jsx)(`button`,{onClick:()=>window.open(`./support.html`),style:tt(r2),children:`Help and contact`})'],
    ['`Version, privacy policy, terms`', '`Version, privacy policy, terms, help`'],
    ['`Export, reset, GitHub, delete account`', '`Export, reset, delete account`'],
    ['You won\'t see posts or comments from people you block. They aren\'t told.', 'People you block can\'t find or add you, see your trips and photos, or play you. They aren\'t told.'],
    ['(0,L.jsx)(`a`,{href:`./privacy.html`,style:{textAlign:`center`,fontSize:12,color:t2.muted,textDecoration:`none`},children:`Privacy policy`})',
      `(0,L.jsxs)(\`div\`,{style:{textAlign:\`center\`,fontSize:12,lineHeight:1.4,color:t2.muted},children:[\`By continuing you agree to the \`,${link('terms', 'terms')},\` and the \`,${link('privacy', 'privacy policy')},\`. You must be 13 or older.\`]})`],
  ]);
};
/**
 * The home screen guide. It used to be the last welcome page, with a picture that covered its own button. Now it comes
 * before the sign-in page, because an iPhone keeps the home screen app apart from Safari, and the account menu opens it again.
 */
export const patchGuide = (code, file) => {
  const again = newest(code, 'guide', file);
  if (again) return again;
  const from = code.indexOf('var On=new URL(`install-ios-'), to = code.indexOf('var Fn=[{title:`This passport is empty`');
  if (from < 0 || to < from) throw new Error('The App file does not have the old home screen page');
  let c = code.slice(0, from) + code.slice(to);
  const last = c.indexOf('if(a2)return(0,L.jsxs)(`div`', c.indexOf('function In({t:e3})')), then = c.indexOf('let v2=Fn[r2];', last);
  if (last < 0 || then < last) throw new Error('The welcome pages do not end with the home screen page');
  c = c.slice(0, last) + c.slice(then);
  c = swapAll(c, 'The App file', [
    ['i2(r2+1):jn()&&!Mn()?o2(true):m2()},g2=()=>{!a2&&jn()&&!Mn()?o2(true):(Nn(),m2())}', 'i2(r2+1):m2()},g2=()=>m2()'],
    ['let t2=n(),[r2,i2]=(0,I.useState)(0),[a2,o2]=(0,I.useState)(false),[s2,c2]=(0,I.useState)(``),[l2,u2]=(0,I.useState)(``),[d2,p2]=(0,I.useState)(false),m2=()=>y(', 'let t2=n(),[r2,i2]=(0,I.useState)(0),[s2,c2]=(0,I.useState)(``),[l2,u2]=(0,I.useState)(``),[d2,p2]=(0,I.useState)(false),m2=()=>y('],
    ['children:r2<Fn.length-1||jn()&&!Mn()?`Next`', 'children:r2<Fn.length-1?`Next`'],
    ['if(!e3.user)return ae2((0,L.jsx)($e,{}))', 'if(!e3.user)return ae2((0,L.jsxs)(L.Fragment,{children:[(0,L.jsx)($e,{}),(0,L.jsx)(__guide.Guide,{t:t2,who:`out`,wait:!!(o2||m2)})]}))'],
    ['(0,L.jsx)(S,{s:18}),`Settings`]}),', '(0,L.jsx)(S,{s:18}),`Settings`]}),__guide.canAdd()&&(0,L.jsxs)(`button`,{role:`menuitem`,style:{...p2,borderTop:`1px solid ${e3.line}`},onClick:()=>f2(__guide.open),children:[m2((0,L.jsx)(`path`,{d:`M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM8 12h8M12 8v8`})),`Add to Home Screen`]}),'],
  ]);
  const old = 'e3.onboarded&&(0,L.jsx)(Pn,{t:t2})';
  if (c.split(old).length !== 3) throw new Error('The App file does not show the old home screen page in two places');
  c = c.replaceAll(old, '(0,L.jsx)(__guide.Guide,{t:t2,who:e3.user.email===l.email?`guest`:`member`,wait:!e3.onboarded})');
  if (/\b(jn|Mn|Nn|Pn|An|On|kn)\(\)|\(Pn,/.test(c)) throw new Error('Something still uses the old home screen page');
  return `import{makeGuide as __makeGuide}from"./${file}";${c};var __guide=__makeGuide({React:I,headingFont:f,sound:P});`;
};
/**
 * The guest is not signed in, so the menu and Settings offer to sign up instead of to log out. An old guest map no longer
 * comes back without asking. "Reset to sample data" is gone: it put made-up trips over the map of a real account.
 */
export const patchGuest = (code, file) => {
  const again = newest(code, 'guest', file);
  if (again) return again;
  const call = '(0,L.jsx)(Hn,{t:t2,name:s(e3),';
  if (code.split(call).length !== 3) throw new Error('The App file does not show the account menu in two places');
  const enter = '`M9 4H5v16h4M13 8l4 4-4 4M17 12H9`';
  const c = swapAll(code.replaceAll(call, '(0,L.jsx)(Hn,{guest:e3.user?.email===l.email,t:t2,name:s(e3),'), 'The App file', [
    ['function Hn({t:e3,', 'function Hn({guest:__guest0,t:e3,'],
    ['children:`Signed in`', 'children:__guest0?`Not signed in`:`Signed in`'],
    ['color:e3.danger},onClick:()=>{u2(true),P(`tap`)},children:[m2((0,L.jsxs)(', `color:__guest0?e3.visited:e3.danger},onClick:()=>{__guest0?f2(o2):(u2(true),P(\`tap\`))},children:[m2(__guest0?(0,L.jsx)(\`path\`,{d:${enter}}):(0,L.jsxs)(`],
    ['(0,L.jsx)(`path`,{d:`M10 8l-4 4 4 4M6 12h10`})]})),`Log out`]', '(0,L.jsx)(`path`,{d:`M10 8l-4 4 4 4M6 12h10`})]})),__guest0?`Sign up or log in`:`Log out`]'],
    ['onClick:()=>g2(true),style:{...tt(r2),width:`100%`,display:`flex`,alignItems:`center`,justifyContent:`center`,gap:8,color:r2.danger,borderColor:`${r2.danger}66`}', 'onClick:()=>{t2.user?.email===l.email?(P(`tap`),Qe()):g2(true)},style:{...tt(r2),width:`100%`,display:`flex`,alignItems:`center`,justifyContent:`center`,gap:8,...t2.user?.email===l.email?{color:r2.visited}:{color:r2.danger,borderColor:`${r2.danger}66`}}'],
    ['{d:`M15 4h4v16h-4M10 8l-4 4 4 4M6 12h11`})}),`Log out`]', `{d:t2.user?.email===l.email?${enter}:\`M15 4h4v16h-4M10 8l-4 4 4 4M6 12h11\`})}),t2.user?.email===l.email?\`Sign up or log in\`:\`Log out\`]`],
    ['d2?(0,L.jsx)(`button`,{onClick:()=>{b(),p2(false),S2(`Data reset to the sample set`)},style:{...tt(r2),background:r2.danger,color:r2.dark?`#1A0505`:`#FFFFFF`,border:0,fontWeight:700},children:`Tap again to reset`}):(0,L.jsx)(`button`,{onClick:()=>{p2(true),setTimeout(()=>p2(false),4e3)},style:tt(r2),children:`Reset to sample data`})', 't2.user?.email===l.email&&(0,L.jsx)(__guest.EmptyMap,{t:r2,style:tt(r2)})'],
    ['(0,L.jsx)(`button`,{onClick:()=>u2(`delete`),', 't2.user?.email!==l.email&&(0,L.jsx)(`button`,{onClick:()=>u2(`delete`),'],
    ['`Export, reset, delete account`', 't2.user?.email===l.email?`Export, start with an empty map`:`Export, delete account`'],
    ['(0,L.jsx)(`button`,{onClick:H,style:{height:40,border:0,background:`transparent`,color:t2.visited,fontSize:15,fontWeight:700,cursor:`pointer`},children:`Continue as guest`})', '(0,L.jsx)(__guest.GuestButton,{t:t2,style:{height:40,border:0,background:`transparent`,color:t2.visited,fontSize:15,fontWeight:700,cursor:`pointer`}})'],
  ]);
  return `import{makeGuest as __makeGuest}from"./${file}";${c};var __guest=__makeGuest({React:I,headingFont:f,sound:P,nameOf:g,enter:H});`;
};
