/** The shape of every country, for the games, the travel card and the passport. The map itself draws from its own tiles. */
import packed from './countries.json';

type Ring = [lon: number, lat: number][];
export interface Shape { type: 'Feature'; properties: { 'hc-key': string }; geometry: { type: 'MultiPolygon'; coordinates: Ring[][] } }
type Packed = [key: string, unit: number, polygons: string[][]];

/** The other way around from letters() in make-countries.mjs. */
function ring(text: string, unit: number): Ring {
  const out: Ring = [];
  let i = 0, x = 0, y = 0;
  const next = () => {
    let v = 0, shift = 0, c;
    do { c = text.charCodeAt(i++) - 63; v |= (c & 31) << shift; shift += 5; } while (c >= 32);
    return v & 1 ? ~(v >>> 1) : v >>> 1;
  };
  while (i < text.length) { x += next(); y += next(); out.push([x / unit, y / unit]); }
  return out;
}
const unpack = (list: unknown) => (list as Packed[]).map(([key, unit, polygons]): Shape => ({
  type: 'Feature', properties: { 'hc-key': key },
  geometry: { type: 'MultiPolygon', coordinates: polygons.map((rings) => rings.map((r) => ring(r, unit))) },
}));
export const ownShapes = () => unpack(packed.own);
export const otherShapes = () => unpack(packed.other);
