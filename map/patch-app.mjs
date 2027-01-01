/**
 * Plugs this folder's screens into the built app: the map screen, and the passport covers.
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
