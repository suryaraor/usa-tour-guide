"""Writes us-map.json: one SVG path per state (Albers USA, 975x610, from us-atlas states-albers-10m.json),
with a label spot. Run once; the outlines don't change.    python tools/build-map.py"""
import importlib.util
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location('bc', ROOT / 'tools' / 'build-catalog.py')
bc = importlib.util.module_from_spec(spec)
spec.loader.exec_module(bc)

topo = json.loads((ROOT / 'tools' / 'states-albers-10m.json').read_text())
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


def area(r):
    return abs(sum(x0 * y1 - x1 * y0 for (x0, y0), (x1, y1) in zip(r, r[1:] + r[:1]))) / 2


out = {}
for g in topo['objects']['states']['geometries']:
    polys = g['arcs'] if g['type'] == 'MultiPolygon' else [g['arcs']]
    rings = [ring(r) for poly in polys for r in poly]
    d = ''.join('M' + 'L'.join(f'{x:.1f},{y:.1f}' for x, y in r) + 'Z' for r in rings)
    big = max(rings, key=area)
    xs, ys = [p[0] for p in big], [p[1] for p in big]
    code = bc.POSTAL.get(g['id'], g['id'])
    out[code] = {'name': g['properties']['name'], 'd': d, 'x': round(sum(xs) / len(xs), 1), 'y': round(sum(ys) / len(ys), 1)}
(ROOT / 'us-map.json').write_text(json.dumps(out, separators=(',', ':')), encoding='utf8')
print(f'us-map.json: {len(out)} states, {(ROOT / "us-map.json").stat().st_size // 1024} KB')
