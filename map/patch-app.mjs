/**
 * Plugs this folder's screens into the built app: the map screen, the passport, the game maps and the stats.
 * The rest of the app only exists as built files, so single-letter names below are the built names.
 */
import { parse } from 'acorn';
import MagicString from 'magic-string';
import { transform } from 'esbuild';

const DEPS = `{
  React: I, useStore: n, setStore: y, themeOf: v, countries: m, landmarkById: me, landmarkSpots: dn, tripsOf: r, tripSummary: x, knownCities: Pe, places: fe.places, friendName: d, saveFile: Ge,
  markCountry: (code, as) => fe.places.mark(code, as),
  daily: { closeExpired: rn, read: an, modeNames: Ht },
  takeFindRequest: () => { const wanted = ln; ln = !1; return wanted; },
  sound: P, headingFont: f, TripSheet: w, DailyChallenge: cn, LegendChip: pn, MarkButton: mn,
  nameOf: g
}`;

const squeeze = async (code) => (await transform(code, { format: 'esm', target: 'esnext', treeShaking: true, minifyWhitespace: true, charset: 'utf8', legalComments: 'none' })).code;
const parsed = (code) => parse(code, { ecmaVersion: 'latest', sourceType: 'module' });

/** The map screen is in already: give it the newest file and the newest list of what it needs. */
export async function updateApp(code, screenFile) {
  const s = new MagicString(code);
  for (const node of parsed(code).body) {
    if (node.type === 'ImportDeclaration' && /\/map-screen-/.test(node.source.value)) s.overwrite(node.source.start, node.source.end, `"./${screenFile}"`);
    if (node.type === 'VariableDeclaration') for (const d of node.declarations) {
      if (d.id.name === 'fn' && d.init?.callee?.name === '__makeMapScreen') s.overwrite(d.init.arguments[0].start, d.init.arguments[0].end, DEPS);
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

export async function patchApp(code, screenFile) {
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
  s.overwrite(screen.start, screen.end, `var fn = __makeMapScreen(${DEPS});`);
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
