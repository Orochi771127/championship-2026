"""Restate which walk tiles the furniture of a rebuilt cage closes (ranch-three-ground.r1.json).

The table was rasterised from the first 3D models. A cage whose model is replaced needs its rows again, or partners
keep walking round furniture that is no longer there. Rows start from the original ground of the field, and a tile
closes when furniture standing 12 to 45 cm high covers at least an eighth of it. Read from the shipped GLB itself.

    blender -b --factory-startup --python scripts/update-ranch-three-ground.py -- field_cm04_01 field_cm05_01 field_cm34_01

From batch 3 on (Owner 2026-12-22: 「可走範圍，搞不好可以加大之類的」) the range is planned anew from the model: every tile
of the floor is open that keeps EDGE pixels from the outline, is free of furniture 12 to 90 cm high, does not leave a
partner hidden behind something tall, and can be reached. The original ground of those fields is not used.

    blender -b --factory-startup --python scripts/update-ranch-three-ground.py -- field_cm22_01 field_cm06_01 field_cm23_01 field_cm15_01
"""
import json, math, sys
from pathlib import Path
import bpy
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

ROOT = Path(sys.argv[sys.argv.index('--root') + 1]) if '--root' in sys.argv else Path(__file__).resolve().parent.parent
FIELDS = [a for a in sys.argv[sys.argv.index('--') + 1:] if a.startswith('field_')]
S52 = math.sin(math.radians(52))
LOW, HIGH, SHARE = 0.12, 0.45, 1 / 8
EDGE, TALL, HIDDEN = 5, 0.90, 4                        # outline distance in pixels; furniture height that blocks; of nine looks at a partner, how many blocked are too many
CAMERA = Vector((0, -math.cos(math.radians(40)), math.sin(math.radians(40))))
PASSING = ('cargo', 'arc')                             # goods on a belt and lightning are no walls
CATALOGS = ROOT / 'src/data/championship/catalogs'
TABLE = CATALOGS / 'ranch-three-ground.r1.json'


def runs(values):
    out = []
    for v in values:
        if out and out[-1][1:] == v:
            out[-1][0] += 1
        else:
            out.append([1, *v])
    return out


def covered(field, high=HIGH, low=LOW, only=None):
    """Native pixels under furniture, from the props of the shipped model."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(ROOT / f'assets/production/cage/three-20261021/{field}.glb'))
    group = next(o for o in bpy.data.objects if o.name == f'{field}-set-props')
    back = Matrix.Rotation(math.radians(-45), 4, 'Z')
    pixels = set()
    for o in bpy.data.objects:
        if o.type != 'MESH' or f'{field}-set-props' not in o.name:
            continue
        if o.get('cageProp') in PASSING or (only and o.get('cageProp') != only):
            continue
        o.data.calc_loop_triangles()
        at = [back @ o.matrix_world @ v.co for v in o.data.vertices]
        for t in o.data.loop_triangles:
            a, b, c = (at[i] for i in t.vertices)
            if max(a.z, b.z, c.z) < low or min(a.z, b.z, c.z) > high:
                continue
            n = max(1, math.ceil(max((b - a).length, (c - a).length, (c - b).length) / 0.04))
            for i in range(n + 1):
                for j in range(n + 1 - i):
                    p = a + (b - a) * (i / n) + (c - a) * (j / n)
                    if low <= p.z <= high:
                        pixels.add((math.floor(p.x * 16), math.floor(-p.y * 16 * S52)))
    assert pixels and group, field
    return pixels


def planned(field, w, h):
    """Owner and wall of every tile, from the model alone: outline, furniture, view, reach."""
    under = {}
    for x, y in covered(field, TALL):
        under[(x // 8, y // 8)] = under.get((x // 8, y // 8), 0) + 1
    back = Matrix.Rotation(math.radians(-45), 4, 'Z')
    tree = {}
    for kind in ('floor', 'props'):
        vs, fs = [], []
        for o in bpy.data.objects:
            if o.type != 'MESH' or o.get('cageProp') in PASSING or (kind == 'floor') != o.name.endswith('-runtime-static') or not o.name.startswith(field):
                continue
            n = len(vs); vs += [back @ o.matrix_world @ v.co for v in o.data.vertices]; fs += [[n + i for i in p.vertices] for p in o.data.polygons]
        tree[kind] = BVHTree.FromPolygons(vs, fs)
    at = lambda nx, ny, z=0.0: Vector((nx / 16, -ny / (16 * S52), z))
    floor = lambda nx, ny: tree['floor'].ray_cast(at(nx, ny, 0.5), Vector((0, 0, -1)), 0.7)[0] is not None
    def inside(x, y):
        return all(floor(nx, ny) for nx in (x * 8 - EDGE, x * 8 + 4, x * 8 + 8 + EDGE) for ny in (y * 8 - EDGE, y * 8 + 4, y * 8 + 8 + EDGE))
    def seen(x, y):
        blocked = sum(tree['props'].ray_cast(at(x * 8 + 4, y * 8 + 4, z) + Vector((dx, 0, 0)), CAMERA, 12)[0] is not None for dx in (-0.28, 0, 0.28) for z in (0.22, 0.55, 0.90))
        return blocked < HIDDEN
    # A belt may run closer to the outline than a partner walks by itself: it has its own rail.
    belt = {}
    if any(o.get('cageProp') == 'track' for o in bpy.data.objects):
        for x, y in covered(field, 0.2, 0.0, 'track'):
            belt[(x // 8, y // 8)] = belt.get((x // 8, y // 8), 0) + 1
    ground = {(x, y) for y in range(h) for x in range(w) if inside(x, y) or (belt.get((x, y), 0) >= 24 and floor(x * 8 + 4, y * 8 + 4))}
    free = {p for p in ground if under.get(p, 0) < 64 * SHARE and seen(*p)}
    # The largest piece that hangs together; what is cut off from it is no room for a partner.
    best = set()
    left = set(free)
    while left:
        piece, todo = set(), [left.pop()]
        while todo:
            x, y = todo.pop(); piece.add((x, y))
            for q in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                if q in left:
                    left.remove(q); todo.append(q)
        best = max(best, piece, key=len)
    return [[1, 0 if (i % w, i // w) in best else 1, 0] if (i % w, i // w) in ground else [0, -1, 0] for i in range(w * h)]


text = TABLE.read_text(encoding='utf-8')
table = json.loads(text)
original = json.loads((CATALOGS / 'raising-ground.r1.json').read_text(encoding='utf-8'))
manifest = {'field_cm04_01': 3, 'field_cm05_01': 4, 'field_cm34_01': 30, 'field_cm22_01': 21, 'field_cm06_01': 5, 'field_cm23_01': 22, 'field_cm15_01': 14}
ANEW = {'field_cm22_01', 'field_cm06_01', 'field_cm23_01', 'field_cm15_01'}
for field in FIELDS:
    definition = manifest[field]
    f = next(x for x in original['fields'] if x['definitionIndex'] == definition)
    w, h = f['width'], f['height']
    cells = [list(v) for n, *v in f['runs'] for _ in range(n)]
    under, closed = {}, []
    before = sum(1 for c in cells if c[0] and c[1] != 1)
    if field in ANEW:
        cells = planned(field, w, h)
        closed = [(i % w, i // w) for i, c in enumerate(cells) if c[1] == 1]
    else:
        for x, y in covered(field):
            under[(x // 8, y // 8)] = under.get((x // 8, y // 8), 0) + 1
    for i, c in enumerate(cells):
        if c[0] and c[1] != 1 and under.get((i % w, i // w), 0) >= 64 * SHARE:
            c[1] = 1; closed.append((i % w, i // w))
    maximum = max(r[1] for r in f['clearanceRuns'])
    blocked = [(i % w, i // w) for i, c in enumerate(cells) if not c[0] or c[1] == 1]
    clearance = []
    for i, c in enumerate(cells):
        x, y = i % w, i // w
        c[2] = 0 if not c[0] or c[1] == 1 else min(maximum, x + 1, y + 1, w - x, h - y, min((max(abs(x - a), abs(y - b)) for a, b in blocked), default=maximum))
        clearance.append([c[2]])
    row = next(x for x in table['fields'] if x['definitionIndex'] == definition)
    row.update(width=w, height=h, runs=runs(cells), clearanceRuns=runs(clearance))
    print('CAGE_GROUND', field, 'open tiles: original', before, 'now', sum(1 for c in cells if c[0] and c[1] != 1), 'closed', closed)
    for y in range(h):
        line = ''.join('.' if cells[y * w + x][0] and cells[y * w + x][1] != 1 else ('x' if (x, y) in closed else '#') for x in range(w))
        if '.' in line:
            print('CAGE_GROUND', str(y).rjust(2), line)
out = json.dumps(table, indent=2) if '\n' in text.strip() else json.dumps(table, separators=(',', ':'))
TABLE.write_text(out + ('\n' if text.endswith('\n') else ''), encoding='utf-8', newline='\n')
