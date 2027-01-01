/**
 * Takes the old map out of the built App file and plugs in the new map screen.
 * Needed once: the rest of the app only exists as built files, so single-letter names below are the built names.
 */
import { parse } from 'acorn';
import MagicString from 'magic-string';
import { transform } from 'esbuild';

const DEPS = `{
  React: I, useStore: n, themeOf: v, countries: m, landmarkById: me, landmarkSpots: dn, tripsOf: r, tripSummary: x,
  markCountry: (code, as) => fe.places.mark(code, as),
  daily: { closeExpired: rn, read: an, modeNames: Ht },
  takeFindRequest: () => { const wanted = ln; ln = !1; return wanted; },
  sound: P, headingFont: f, TripSheet: w, DailyChallenge: cn, LegendChip: pn, MarkButton: mn,
  nameOf: g
}`;

export async function patchApp(code, screenFile) {
  const s = new MagicString(code);
  const ast = parse(code, { ecmaVersion: 'latest', sourceType: 'module' });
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
  const out = await transform(s.toString(), { format: 'esm', target: 'esnext', treeShaking: true, minifyWhitespace: true, charset: 'utf8', legalComments: 'none' });
  return out.code;
}
