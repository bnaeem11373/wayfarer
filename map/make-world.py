"""Prepares the map data: borders, coastlines, lakes, state lines, cities and the search lists.

Usage: python3 -I make-world.py SOURCES_DIR APP_DATA.json CITIES.json CITY_KINDS.json OUT_DIR
Sources: Natural Earth 1:10m (public domain), GeoNames cities (CC BY 4.0), and the app's own
country list, including its geoBoundaries outline of Palestine (CC BY 4.0).
"""
import json, sys, math, unicodedata, collections, pathlib
import numpy as np, shapefile
from shapely import STRtree, points, make_valid, unary_union
from shapely.geometry import shape, mapping, Point

SRC, APP, CITIES, KINDS, OUT = sys.argv[1:6]
out = pathlib.Path(OUT); out.mkdir(parents=True, exist_ok=True)
app = {s['key']: s for s in json.load(open(APP))['shapes']}
BY_NAME = {'Kosovo': 'kv', 'Somaliland': 'sx', 'Northern Cyprus': 'nc', 'US Naval Base Guantanamo Bay': 'cu'}
polygons = lambda g: [p for p in (g.geoms if hasattr(g, 'geoms') else [g]) if p.geom_type == 'Polygon' and p.area > 0]
read = lambda name: shapefile.Reader(f'{SRC}/{name}.zip')

# 1. Countries. A place the app does not list joins the country that holds it in the app today, or stays as unlisted land.
app_shape = {k: make_valid(shape(s['geometry'])) for k, s in app.items()}
parts, names, label, size = collections.defaultdict(list), {}, {}, collections.Counter()
joined, unlisted = [], []
for sr in read('ne_10m_admin_0_countries').iterShapeRecords():
    d, g = sr.record.as_dict(), make_valid(shape(sr.shape.__geo_interface__))
    iso = d['ISO_A2_EH'] if d['ISO_A2_EH'] != '-99' else d['ISO_A2']
    key = BY_NAME.get(d['ADMIN'], iso.lower())
    main = key in app and d['ADMIN'] != 'US Naval Base Guantanamo Bay'
    if key not in app:
        big = max(polygons(g), key=lambda p: p.area)
        home = next((k for k, s in app_shape.items() if s.intersection(big).area > 0.5 * big.area), None)
        if home: joined.append((d['ADMIN'], home)); key = home
        else: key = '~' + d['ADMIN']; unlisted.append(d['ADMIN']); names[key] = d['NAME_LONG']; main = True
    parts[key] += polygons(g)
    if main and g.area > size[key]: size[key] = g.area; label[key] = (d['LABEL_X'], d['LABEL_Y'])
land = {k: unary_union(v) if len({*map(id, v)}) > 1 else v[0] for k, v in parts.items()}
missing = set(app) - set(land)
assert not missing, missing
# Palestine keeps the outline the app uses today. Israel's shape meets it exactly.
ps = app_shape['ps'].difference(unary_union([land['jo'], land['eg']]))
land['il'] = make_valid(unary_union([land['il'], land['ps']]).difference(ps))
land['ps'] = ps
land = {k: shape({'type': 'MultiPolygon', 'coordinates': [mapping(p)['coordinates'] for p in polygons(g)]}) for k, g in land.items()}
print('joined:', joined); print('unlisted:', unlisted)
for k, s in app_shape.items():
    a = land[k]; iou = a.intersection(s).area / max(a.union(s).area, 1e-9)
    if iou < 0.6 and s.area > 0.3: print('check', k, app[k]['name'], round(iou, 2))

def save(name, features):
    with open(out / f'{name}.json', 'w') as f:
        json.dump({'type': 'FeatureCollection', 'features': features}, f, separators=(',', ':'))
    print(name, len(features))
feat = lambda g, **p: {'type': 'Feature', 'properties': p, 'geometry': g}
save('land', [feat(mapping(g), key=k) for k, g in land.items()])

# 2. Borders, each drawn once, apart from coastlines.
uses = collections.Counter(); rings = []
r6 = lambda p: (round(p[0], 6), round(p[1], 6))
for k, g in land.items():
    for p in g.geoms:
        for ring in (p.exterior, *p.interiors):
            pts = [r6(c) for c in ring.coords]; rings.append((k, pts))
            for a, b in zip(pts, pts[1:]): uses[(a, b) if a < b else (b, a)] += 1
near = unary_union([land[k] for k in ('il', 'jo', 'eg')]).buffer(0.003); ps_near = land['ps'].buffer(0.003)
cut = lambda a, b: (abs(a[0]) > 179.99 and abs(b[0]) > 179.99) or (a[1] < -84 and b[1] < -84)
segs, done = [], set()
for k, pts in rings:
    run, kind = [], None
    for a, b in zip(pts, pts[1:]):
        e = (a, b) if a < b else (b, a)
        now = None
        if e not in done and not cut(a, b) and a != b:
            done.add(e); now = 'border' if uses[e] > 1 else 'coast'
            if now == 'coast' and k in ('ps', 'il'):
                mid = Point((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
                if k == 'ps' and near.contains(mid): now = 'border'
                elif k == 'il' and ps_near.contains(mid): now = None
        if now != kind or not run:
            if len(run) > 1: segs.append((kind, run))
            run, kind = ([a] if now else []), now
        if now: run.append(b)
    if len(run) > 1: segs.append((kind, run))
save('borders', [feat({'type': 'LineString', 'coordinates': c}, kind=k) for k, c in segs])

# 3. Lakes, and state and province lines (United States first).
save('lakes', [feat(s.shape.__geo_interface__, rank=s.record['scalerank']) for s in read('ne_10m_lakes').iterShapeRecords()])
save('regions', [feat(s.shape.__geo_interface__, us=int(s.record['ADM0_A3'] == 'USA'), rank=float(s.record['MIN_ZOOM']))
                 for s in read('ne_10m_admin_1_states_provinces_lines').iterShapeRecords() if s.shape.points])
states, state_shapes = [], []
for s in read('ne_10m_admin_1_states_provinces').iterShapeRecords():
    d = s.record
    if d['iso_a2'] == 'US':
        g = shape(s.shape.__geo_interface__); x, y = d['longitude'], d['latitude']
        if not g.contains(Point(x, y)): p = max(polygons(g), key=lambda p: p.area).representative_point(); x, y = p.x, p.y
        states.append([d['name'], d['postal'], round(x, 3), round(y, 3), round(g.area, 2), [round(v, 2) for v in max(polygons(g), key=lambda p: p.area).bounds]])
        state_shapes.append(feat(mapping(g), code=d['postal'].lower()))
save('states', state_shapes)
assert len(states) == 51, len(states)

# 4. What the map needs to know about each place: where its name goes and what to show when it is picked.
places = {}
for k, g in land.items():
    big = max(g.geoms, key=lambda p: p.area)
    box = unary_union([p for p in g.geoms if p.area >= big.area * 0.1 and abs(p.centroid.x - big.centroid.x) < 45]).bounds
    x, y = label.get(k, (0, 0))
    if k == 'ps' or not g.buffer(0.05).contains(Point(x, y)): q = big.representative_point(); x, y = q.x, q.y
    places[k] = [names.get(k, ''), round(x, 3), round(y, 3), round(g.area, 3), [round(v, 2) for v in box]]
json.dump({'places': places, 'states': states}, open(out / 'world.json', 'w'), separators=(',', ':'), ensure_ascii=False)

# 5. Cities. Country comes from the shape the city stands in, so the map and the card always agree.
raw = list(json.load(open(CITIES)).values()); kinds = json.load(open(KINDS))
keys = list(land); tree = STRtree([land[k] for k in keys])
ci, gi = tree.query(points([(c['longitude'], c['latitude']) for c in raw]), predicate='within')
inside = dict(zip(ci.tolist(), gi.tolist()))
FIX = {'xk': 'kv'}
DISPUTED = {'ps', 'il', 'kv', 'rs', 'cy', 'nc', 'so', 'sx', 'ma', 'eh', 'ua', 'ru', 'sy'}
rows = []
for i, c in enumerate(raw):
    cc = c['countrycode'].lower(); cc = FIX.get(cc, cc)
    here = keys[inside[i]] if i in inside else ''
    key = here or (cc if cc in land else '')
    # Right next to a border the city list is more exact than the outline, except where the two disagree about the country itself.
    if here and here != cc and cc in land and not {here, cc} & DISPUTED and land[cc].distance(Point(c['longitude'], c['latitude'])) < 0.05: key = cc
    rows.append([c['name'].strip(), round(c['longitude'], 4), round(c['latitude'], 4), c['population'], key,
                 c['admin1code'] if cc == 'us' else '', kinds.get(str(c['geonameid']), '')])
# Parts of a bigger city (Manhattan, Hollywood) stay, behind the real cities around them.
order = lambda r: (-(r[3] * (0.02 if r[6] == 'PPLX' else 1) + (3e5 if r[6] == 'PPLC' else 0)), r[0])
rows.sort(key=order)
taken = [set() for _ in range(12)]; zooms = collections.Counter(); feats = []
for n, r in enumerate(rows):
    mx = (r[1] + 180) / 360; my = 0.5 - math.log(math.tan(math.pi / 4 + math.radians(max(-85, min(85, r[2]))) / 2)) / (2 * math.pi)
    z = 10
    for t in range(3, 10):
        cell = (int(mx * 2 ** t * 7), int(my * 2 ** t * 10))
        if cell not in taken[t]: z = t; break
    for t in range(z, 10): taken[t].add((int(mx * 2 ** t * 7), int(my * 2 ** t * 10)))
    zooms[z] += 1
    feats.append(feat({'type': 'Point', 'coordinates': r[1:3]}, name=r[0], z=z, n=n))
save('cities', feats); print('first zoom:', sorted(zooms.items()))

# 6. Search lists, one small file per first two letters.
SPELL = str.maketrans({'ø': 'o', 'ł': 'l', 'đ': 'd', 'ß': 'ss', 'æ': 'ae', 'ı': 'i', 'ð': 'd', 'þ': 'th', 'œ': 'oe', 'ə': 'a'})
def plain(s): return ''.join(c for c in unicodedata.normalize('NFKD', s.lower().translate(SPELL)) if c.isascii() and c.isalnum())
shards = collections.defaultdict(list)
for r in rows:
    p = plain(r[0])
    if len(p) >= 2 and r[4]: shards[p[:2]].append([r[0], r[4], r[1], r[2], r[3], *([r[5]] if r[5] else [])])
(out / 'search').mkdir(exist_ok=True)
for k, v in shards.items(): (out / 'search' / f'{k}.json').write_text(json.dumps(v, separators=(',', ':'), ensure_ascii=False))
sizes = sorted((p.stat().st_size for p in (out / 'search').iterdir()), reverse=True)
print('cities', len(rows), 'searchable', sum(map(len, shards.values())), 'files', len(sizes), 'largest KB', sizes[0] // 1024, 'total KB', sum(sizes) // 1024)
print('countries with a city:', len({r[4] for r in rows} & set(app)), 'without:', sorted(set(app) - {r[4] for r in rows}))
