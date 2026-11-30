"""Builds places.json, the list of every place Roadtrip LiveRoad has captured, sorted into US states.

Input is the trip sheet's data in the shape the sheet's Apps Script returns for action=getData:
{"trips": [{"Trip ID", "Status", ...}], "places": [{"Trip ID", "Place ID", "Name", "Kind", "Mile", "Lat", "Lng", ...}]}

    python tools/build-catalog.py sheet.json            # writes places.json
    python tools/build-catalog.py --values places.txt   # a Sheets API values dump of the Places tab instead

Only public facts are written: the place's name, kind, position, population, Wikipedia title and summary, and
the sheet's guide note. Trip names, start/end addresses, played times and live positions are left out, and so
are small places (parks, sights; not towns) within 3 miles of a trip end typed as a street address, like a home. Each trip
becomes a "route": its places in road order, named after the first and last town on it.
The state comes from the place's position (US Census state outlines, us-atlas states-10m.json).
"""
import json
import math
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
POSTAL = {'01': 'AL', '02': 'AK', '04': 'AZ', '05': 'AR', '06': 'CA', '08': 'CO', '09': 'CT', '10': 'DE', '11': 'DC',
          '12': 'FL', '13': 'GA', '15': 'HI', '16': 'ID', '17': 'IL', '18': 'IN', '19': 'IA', '20': 'KS', '21': 'KY',
          '22': 'LA', '23': 'ME', '24': 'MD', '25': 'MA', '26': 'MI', '27': 'MN', '28': 'MS', '29': 'MO', '30': 'MT',
          '31': 'NE', '32': 'NV', '33': 'NH', '34': 'NJ', '35': 'NM', '36': 'NY', '37': 'NC', '38': 'ND', '39': 'OH',
          '40': 'OK', '41': 'OR', '42': 'PA', '44': 'RI', '45': 'SC', '46': 'SD', '47': 'TN', '48': 'TX', '49': 'UT',
          '50': 'VT', '51': 'VA', '53': 'WA', '54': 'WV', '55': 'WI', '56': 'WY', '60': 'AS', '66': 'GU', '69': 'MP',
          '72': 'PR', '78': 'VI'}
TOWNS = {'city', 'town', 'village'}


def states():
    """[(postal, name, bbox, [rings])] from the TopoJSON (rings as lists of (lng, lat))."""
    topo = json.loads((ROOT / 'tools' / 'states-10m.json').read_text())
    sx, sy = topo['transform']['scale']
    tx, ty = topo['transform']['translate']
    arcs = []
    for arc in topo['arcs']:
        x = y = 0
        pts = []
        for dx, dy in arc:
            x += dx
            y += dy
            pts.append((x * sx + tx, y * sy + ty))
        arcs.append(pts)

    def ring(ids):
        out = []
        for i in ids:
            pts = arcs[i] if i >= 0 else arcs[~i][::-1]
            out.extend(pts if not out else pts[1:])
        return out

    out = []
    for g in topo['objects']['states']['geometries']:
        polys = g['arcs'] if g['type'] == 'MultiPolygon' else [g['arcs']]
        rings = [ring(r) for poly in polys for r in poly]
        xs = [p[0] for r in rings for p in r]
        ys = [p[1] for r in rings for p in r]
        out.append((POSTAL.get(g['id'], g['id']), g['properties']['name'], (min(xs), min(ys), max(xs), max(ys)), rings))
    return out


def inside(x, y, rings):
    """Even-odd rule over all rings (holes included)."""
    c = False
    for r in rings:
        j = len(r) - 1
        for i in range(len(r)):
            xi, yi = r[i]
            xj, yj = r[j]
            if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi) + xi:
                c = not c
            j = i
    return c


def state_of(lng, lat, shapes):
    for code, name, (x0, y0, x1, y1), rings in shapes:
        if x0 <= lng <= x1 and y0 <= lat <= y1 and inside(lng, lat, rings):
            return code, name
    # On a border river or just offshore: the nearest outline point
    best = None
    for code, name, (x0, y0, x1, y1), rings in shapes:
        if not (x0 - 0.5 <= lng <= x1 + 0.5 and y0 - 0.5 <= lat <= y1 + 0.5):
            continue
        d = min((px - lng) ** 2 + (py - lat) ** 2 for r in rings for px, py in r)
        if best is None or d < best[0]:
            best = (d, code, name)
    return (best[1], best[2]) if best else (None, None)


ADDRESS = re.compile(r'\d|\b(street|st|avenue|ave|road|rd|lane|ln|drive|dr|court|ct|way|place|pl|boulevard|blvd|circle|cir|'
                     r'terrace|ter|parkway|pkwy|trail|trl|highway|hwy)\b', re.I)
PRIVATE_MILES = 3


def private_spots(trips):
    """Trip ends typed as a street address (a home, say), as (lat, lng): small places around them are left out."""
    out = []
    for t in trips:
        try:
            stops = json.loads(t.get('Stops JSON') or '{}')
        except ValueError:
            continue
        for s in [stops.get('start'), stops.get('end')] + list(stops.get('via') or []):
            if s and s.get('lat') is not None and ADDRESS.search(str(s.get('label', '')).split(',')[0]):
                out.append((float(s['lat']), float(s['lng'])))
    return out


def miles_between(a, b):
    dlat = math.radians(b[0] - a[0])
    dlng = math.radians(b[1] - a[1]) * math.cos(math.radians((a[0] + b[0]) / 2))
    return 3958.8 * math.hypot(dlat, dlng)


def num(v):
    try:
        return float(v)
    except (TypeError, ValueError):
        return None


def build(data):
    shapes = states()
    trips = [t for t in data.get('trips', []) if str(t.get('Deleted', '')).lower() != 'yes']
    keep = {t['Trip ID'] for t in trips} if trips else None
    rows = [r for r in data['places'] if r.get('Place ID') and (keep is None or r.get('Trip ID') in keep)]
    homes = private_spots(trips)
    places, routes = {}, {}
    for r in rows:
        lat, lng = num(r.get('Lat')), num(r.get('Lng'))
        if lat is None or lng is None:
            continue
        if r.get('Kind') not in TOWNS and any(miles_between((lat, lng), h) < PRIVATE_MILES for h in homes):
            continue
        pid = r['Place ID']
        p = places.get(pid)
        if not p:
            code, sname = state_of(lng, lat, shapes)
            if not code:
                continue
            p = places[pid] = {'id': pid, 'name': r.get('Name', ''), 'kind': r.get('Kind') or 'attraction',
                               'lat': round(lat, 5), 'lng': round(lng, 5), 'state': code}
            pop = num(r.get('Population'))
            if pop:
                p['population'] = int(pop)
            for src, dst in (('Wikipedia', 'wikipedia'), ('Summary', 'summary')):
                if r.get(src):
                    p[dst] = r[src]
        if r.get('Note') and not p.get('note'):
            p['note'] = r['Note']
        mile = num(r.get('Mile'))
        if mile is not None:
            routes.setdefault(r['Trip ID'], {})[pid] = mile
    out_routes = []
    for tid, ms in routes.items():
        order = sorted(ms, key=lambda i: ms[i])
        towns = [places[i]['name'] for i in order if i in places and places[i]['kind'] in TOWNS] or [places[i]['name'] for i in order if i in places]
        if not towns:
            continue
        name = f'{towns[0]} → {towns[-1]}'
        if any(r['name'] == name for r in out_routes):
            continue
        out_routes.append({'id': f'r{len(out_routes) + 1}', 'name': name, 'places': [i for i in order if i in places]})
    names = {s[0]: s[1] for s in shapes}
    return {'states': {c: names[c] for c in sorted({p['state'] for p in places.values()})},
            'routes': out_routes,
            'places': sorted(places.values(), key=lambda p: (p['state'], p['name'].lower()))}


def from_values(path):
    v = json.loads(Path(path).read_text(encoding='utf8'))['values']
    head = v[0]
    return {'trips': [], 'places': [dict(zip(head, r)) for r in v[1:]]}


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf8')
    a = sys.argv[1:]
    if not a:
        sys.exit(__doc__)
    data = from_values(a[1]) if a[0] == '--values' else json.loads(Path(a[0]).read_text(encoding='utf8'))
    if data.get('success') is False:
        sys.exit(f'sheet error: {data.get("error")}')
    cat = build(data)
    (ROOT / 'places.json').write_text(json.dumps(cat, ensure_ascii=False, separators=(',', ':')), encoding='utf8')
    by = {}
    for p in cat['places']:
        by[p['state']] = by.get(p['state'], 0) + 1
    print(f'places.json: {len(cat["places"])} places in {len(by)} states {by}, {len(cat["routes"])} routes')
