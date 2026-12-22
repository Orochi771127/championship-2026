"""Restate which walk tiles the furniture of a rebuilt cage closes (ranch-three-ground.r1.json).

The table was rasterised from the first 3D models. A cage whose model is replaced needs its rows again, or partners
keep walking round furniture that is no longer there. Rows start from the original ground of the field, and a tile
closes when furniture standing 12 to 45 cm high covers at least an eighth of it. Read from the shipped GLB itself.

    blender -b --factory-startup --python scripts/update-ranch-three-ground.py -- field_cm04_01 field_cm05_01 field_cm34_01
"""
import json, math, sys
from pathlib import Path
import bpy
from mathutils import Matrix, Vector

ROOT = Path(sys.argv[sys.argv.index('--root') + 1]) if '--root' in sys.argv else Path(__file__).resolve().parent.parent
FIELDS = [a for a in sys.argv[sys.argv.index('--') + 1:] if a.startswith('field_')]
S52 = math.sin(math.radians(52))
LOW, HIGH, SHARE = 0.12, 0.45, 1 / 8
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


def covered(field):
    """Native pixels under furniture, from the props of the shipped model."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(ROOT / f'assets/production/cage/three-20261021/{field}.glb'))
    group = next(o for o in bpy.data.objects if o.name == f'{field}-set-props')
    back = Matrix.Rotation(math.radians(-45), 4, 'Z')
    pixels = set()
    for o in bpy.data.objects:
        if o.type != 'MESH' or f'{field}-set-props' not in o.name:
            continue
        o.data.calc_loop_triangles()
        at = [back @ o.matrix_world @ v.co for v in o.data.vertices]
        for t in o.data.loop_triangles:
            a, b, c = (at[i] for i in t.vertices)
            if max(a.z, b.z, c.z) < LOW or min(a.z, b.z, c.z) > HIGH:
                continue
            n = max(1, math.ceil(max((b - a).length, (c - a).length, (c - b).length) / 0.04))
            for i in range(n + 1):
                for j in range(n + 1 - i):
                    p = a + (b - a) * (i / n) + (c - a) * (j / n)
                    if LOW <= p.z <= HIGH:
                        pixels.add((math.floor(p.x * 16), math.floor(-p.y * 16 * S52)))
    assert pixels and group, field
    return pixels


text = TABLE.read_text(encoding='utf-8')
table = json.loads(text)
original = json.loads((CATALOGS / 'raising-ground.r1.json').read_text(encoding='utf-8'))
manifest = {'field_cm04_01': 3, 'field_cm05_01': 4, 'field_cm34_01': 30}
for field in FIELDS:
    definition = manifest[field]
    f = next(x for x in original['fields'] if x['definitionIndex'] == definition)
    w, h = f['width'], f['height']
    cells = [list(v) for n, *v in f['runs'] for _ in range(n)]
    under = {}
    for x, y in covered(field):
        under[(x // 8, y // 8)] = under.get((x // 8, y // 8), 0) + 1
    closed = []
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
    print('CAGE_GROUND', field, 'closed', closed)
    for y in range(h):
        line = ''.join('.' if cells[y * w + x][0] and cells[y * w + x][1] != 1 else ('x' if (x, y) in closed else '#') for x in range(w))
        if '.' in line:
            print('CAGE_GROUND', str(y).rjust(2), line)
out = json.dumps(table, indent=2) if '\n' in text.strip() else json.dumps(table, separators=(',', ':'))
TABLE.write_text(out + ('\n' if text.endswith('\n') else ''), encoding='utf-8', newline='\n')
