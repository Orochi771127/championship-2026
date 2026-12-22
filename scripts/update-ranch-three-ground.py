"""Restate which walk tiles the furniture of a rebuilt cage closes (ranch-three-ground.r1.json).

The table was rasterised from the first 3D models. A cage whose model is replaced needs its rows again, or partners
keep walking round furniture that is no longer there. Rows start from the original ground of the field, and a tile
closes when furniture standing 12 to 45 cm high covers at least an eighth of it. Read from the shipped GLB itself.

    blender -b --factory-startup --python scripts/update-ranch-three-ground.py -- field_cm04_01 field_cm05_01 field_cm34_01

From batch 3 on (Owner 2026-12-22: 「可走範圍，搞不好可以加大之類的」) the range is planned anew from the model: every tile
of the floor is open that keeps EDGE pixels from the outline, is free of furniture 12 to 90 cm high, does not leave a
partner hidden behind something tall, and can be reached. The original ground of those fields is not used. A stage to
stand on (the ring) is measured from its own top, and its edge is closed: the stairs are the only way up.

    blender -b --factory-startup --python scripts/update-ranch-three-ground.py -- field_cm22_01 field_cm06_01 field_cm23_01 field_cm15_01
    blender -b --factory-startup --python scripts/update-ranch-three-ground.py -- field_cm30_01 field_cm02_01 field_cm03_01 field_cm27_01
    blender -b --factory-startup --python scripts/update-ranch-three-ground.py -- field_cm16_01 field_cm31_01 field_cm17_01 field_cm19_01

The outdoor cages of batch 4 (OUTDOOR) are planned the same way with three differences. Low flowers and grass are walked
through. A tile that was open stays open although a tree stands in front of it (the view makes the tree see-through).
What the floor's picture shows as water stays water to wade in where the cage had such tiles, and is closed elsewhere.
The lava of the two volcanoes is open ground: a hot bath that hurts nobody.
What stands at an outer edge goes when that edge joins a neighbour, and the tiles it closed open with it: `edges` names
them for every edge by its middle (native pixels), as tile and word in turn.

    blender -b --factory-startup --python scripts/update-ranch-three-ground.py -- field_cm08_01 field_cm01_01 field_cm18_01 field_cm32_01
"""
import array, json, math, sys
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
PASSING = ('cargo', 'arc', 'float')                    # goods on a belt, lightning and what drifts on the water are no walls
STAGE = {'field_cm27_01'}                             # walk-surfaces.json holds its deck and stairs
NARROW = {'field_cm27_01': (2, 14)}                    # EDGE in the rows above the second number: the way behind the ring is a tight one
OUTDOOR = {'field_cm08_01': 7, 'field_cm01_01': 0, 'field_cm18_01': 17, 'field_cm32_01': 29, 'field_cm11_01': 10, 'field_cm12_01': 11, 'field_cm26_01': 25, 'field_cm25_01': 24,
           'field_cm09_01': 8, 'field_cm39_01': 33, 'field_cm21_01': 20, 'field_cm10_01': 9, 'field_cm37_01': 32, 'field_cm20_01': 19, 'field_cm40_01': 34,
           'field_cm07_01': 6, 'field_cm35_01': 31, 'field_cm13_01': 12, 'field_cm24_01': 23, 'field_cm14_01': 13, 'field_royal_ranch_01': 36, 'field_stellar_zoo_01': 37}
GACHA = {'field_royal_ranch_01', 'field_stellar_zoo_01'}   # no ground of the first game: planned from the model alone
FLYING = ('flutter', 'drift', 'cloud', 'wander', 'bubble', 'flip')   # over the ground or part of it
WADE = 0.50                                            # leaves lower than this are walked through
LAVA = {'field_cm07_01', 'field_cm35_01'}
DRY = {'field_stellar_zoo_01', 'field_cm14_01'}        # no water: its blue is moon dust and the window onto the galaxy; the graveyard's is grass at night
CATALOGS = ROOT / 'src/data/championship/catalogs'
TABLE = CATALOGS / 'ranch-three-ground.r1.json'


EDGES = {}                                             # by field: what opens with an edge that joins a neighbour


def runs(values):
    out = []
    for v in values:
        if out and out[-1][1:] == v:
            out[-1][0] += 1
        else:
            out.append([1, *v])
    return out


def height_of(field):
    """How high a partner stands at a native pixel, as the game reads it (ranchSurfaceHeight)."""
    table = json.loads((ROOT / 'assets/production/cage/three-20261021/walk-surfaces.json').read_text(encoding='utf-8'))[field] if field in STAGE else []
    known = {}
    def at(nx, ny):
        p = (math.floor(nx), math.floor(ny))
        if p not in known:
            x, y, best = p[0] + 0.5, p[1] + 0.5, 0.0
            for a, b, c in table:
                d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
                u = ((b[1] - c[1]) * (x - c[0]) + (c[0] - b[0]) * (y - c[1])) / d
                v = ((c[1] - a[1]) * (x - c[0]) + (a[0] - c[0]) * (y - c[1])) / d
                if min(u, v, 1 - u - v) >= 0:
                    best = max(best, u * a[2] + v * b[2] + (1 - u - v) * c[2])
            known[p] = best
        return known[p]
    return at


def edge_of(o):
    """The outer edge each vertex of a thing belongs to, from 1; 0 stands for good."""
    if 'cageEdge' in o:
        return [int(o['cageEdge']) + 1] * len(o.data.vertices)
    tag = next((a for a in o.data.attributes if a.name.lower() == '_edge'), None)
    return [round(v.value) for v in tag.data] if tag else [0] * len(o.data.vertices)


def covered(field, high=HIGH, low=LOW, only=None, by=None):
    """Native pixels under furniture, from the props of the shipped model. `by` takes the edges each pixel owes it to."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(ROOT / f'assets/production/cage/three-20261021/{field}.glb'))
    group = next(o for o in bpy.data.objects if o.name == f'{field}-set-props')
    back = Matrix.Rotation(math.radians(-45), 4, 'Z')
    pixels, up = set(), height_of(field)
    for o in bpy.data.objects:
        if o.type != 'MESH' or f'{field}-set-props' not in o.name:
            continue
        if o.get('cageProp') in PASSING or (only and o.get('cageProp') != only) or (field in OUTDOOR and o.get('cageProp') in FLYING):
            continue
        floor = WADE if field in OUTDOOR and o.get('cageProp') == 'leaves' else low
        o.data.calc_loop_triangles()
        at, edge = [back @ o.matrix_world @ v.co for v in o.data.vertices], edge_of(o)
        for t in o.data.loop_triangles:
            a, b, c = (at[i] for i in t.vertices)
            if max(a.z, b.z, c.z) < floor or (field not in STAGE and min(a.z, b.z, c.z) > high):
                continue
            n = max(1, math.ceil(max((b - a).length, (c - a).length, (c - b).length) / 0.04))
            for i in range(n + 1):
                for j in range(n + 1 - i):
                    p = a + (b - a) * (i / n) + (c - a) * (j / n)
                    x, y = p.x * 16, -p.y * 16 * S52
                    if field in STAGE:                  # the skirt and the ropes of a stage are its edge, which planned() closes itself
                        here = [up(x + i, y + j) for i in (-3, 0, 3) for j in (-3, 0, 3)]
                        if max(here) - min(here) > 0.2:
                            continue
                    if floor <= p.z - (up(x, y) if field in STAGE else 0) <= high:
                        pixels.add((math.floor(x), math.floor(y)))
                        if by is not None:
                            by.setdefault((math.floor(x), math.floor(y)), set()).add(edge[t.vertices[0]])
    assert pixels and group, field
    return pixels


def liquid(field):
    """Whether the floor's own picture shows water (or lava) at a tile."""
    floor = next(o for o in bpy.data.objects if o.type == 'MESH' and o.name.startswith(f'{field}-runtime-static'))
    image = next(n.image for n in floor.data.materials[0].node_tree.nodes if n.type == 'TEX_IMAGE' and n.image)
    iw, ih = image.size
    pixels = array.array('f', [0.0]) * (iw * ih * 4)
    image.pixels.foreach_get(pixels)
    back = Matrix.Rotation(math.radians(-45), 4, 'Z')
    rows = [((back @ floor.matrix_world @ floor.data.vertices[l.vertex_index].co), floor.data.uv_layers[0].data[l.index].uv) for l in floor.data.loops]
    low, high = min(rows, key=lambda r: (r[0].x, r[0].y)), max(rows, key=lambda r: (r[0].x, r[0].y))
    top, foot = max(rows, key=lambda r: r[0].y), min(rows, key=lambda r: r[0].y)
    su = (high[1].x - low[1].x) / (high[0].x - low[0].x); sv = (top[1].y - foot[1].y) / (top[0].y - foot[0].y)
    def shows(x, y):
        hits = 0
        for i in range(8):
            for j in range(8):
                u = low[1].x + ((x * 8 + i + .5) / 16 - low[0].x) * su; v = foot[1].y + (-(y * 8 + j + .5) / (16 * S52) - foot[0].y) * sv
                k = (min(ih - 1, max(0, int(v * ih))) * iw + min(iw - 1, max(0, int(u * iw)))) * 4
                r, g, b = (255 * pixels[k + n] for n in range(3)); most, least = max(r, g, b), min(r, g, b); rich = (most - least) / max(most, 1)
                hits += (rich > .70 and most > 150 and r > b + 90) if field in LAVA else (b > r + 35 and rich > .28)
        return hits > (20 if field in LAVA else 32)
    return shows


def planned(field, w, h, old=None):
    """Owner and wall of every tile, from the model alone: outline, furniture, view, reach."""
    under, up, owed = {}, height_of(field), {}
    for x, y in covered(field, TALL, by=owed):
        under[(x // 8, y // 8)] = under.get((x // 8, y // 8), 0) + 1
    back = Matrix.Rotation(math.radians(-45), 4, 'Z')
    tree = {}
    outer = next((list(o['cageEdges']) for o in bpy.data.objects if 'cageEdges' in o.keys()), []) if field in OUTDOOR else []
    for kind in ('floor', 'props', *range(1, len(outer) // 4 + 1)):   # a number: the props without what stands at that edge
        vs, fs = [], []
        for o in bpy.data.objects:
            if o.type != 'MESH' or o.get('cageProp') in PASSING or (kind == 'floor') != o.name.endswith('-runtime-static') or not o.name.startswith(field):
                continue
            edge = edge_of(o) if isinstance(kind, int) else None
            n = len(vs); vs += [back @ o.matrix_world @ v.co for v in o.data.vertices]; fs += [[n + i for i in p.vertices] for p in o.data.polygons if edge is None or edge[p.vertices[0]] != kind]
        tree[kind] = BVHTree.FromPolygons(vs, fs)
    at = lambda nx, ny, z=0.0: Vector((nx / 16, -ny / (16 * S52), z))
    floor = lambda nx, ny: tree['floor'].ray_cast(at(nx, ny, 0.5), Vector((0, 0, -1)), 0.7)[0] is not None
    tight, rows = NARROW.get(field, (EDGE, 0))
    def inside(x, y):
        edge = tight if y < rows else EDGE
        return all(floor(nx, ny) for nx in (x * 8 - edge, x * 8 + 4, x * 8 + 8 + edge) for ny in (y * 8 - edge, y * 8 + 4, y * 8 + 8 + edge))
    def seen(x, y, props='props'):
        blocked = sum(tree[props].ray_cast(at(x * 8 + 4, y * 8 + 4, z + up(x * 8 + 4, y * 8 + 4)) + Vector((dx, 0, 0)), CAMERA, 12)[0] is not None for dx in (-0.28, 0, 0.28) for z in (0.22, 0.55, 0.90))
        return blocked < HIDDEN + (2 if field in STAGE else 0)   # who walks behind the ring shows between its ropes
    # A belt may run closer to the outline than a partner walks by itself: it has its own rail.
    belt = {}
    if any(o.get('cageProp') == 'track' for o in bpy.data.objects):
        for x, y in covered(field, 0.2, 0.0, 'track'):
            belt[(x // 8, y // 8)] = belt.get((x // 8, y // 8), 0) + 1
    ground = {(x, y) for y in range(h) for x in range(w) if inside(x, y) or (belt.get((x, y), 0) >= 24 and floor(x * 8 + 4, y * 8 + 4))}
    was = {(i % w, i // w): c[1] for i, c in enumerate(old or []) if c[0] and c[1] != 1}
    free = {p for p in ground if under.get(p, 0) < 64 * SHARE and (p in was or seen(*p))}
    kind = {}
    if field in OUTDOOR:
        ground |= set(was)                             # the first floor may reach a tile further than the new edge rule
        shows = (lambda x, y: False) if field in DRY else liquid(field); wading = 2 in was.values()
        wet = {p for p in free if shows(*p)}
        free = {p for p in free if p not in wet or field in LAVA or wading or p in was}
        kind = {p: 2 if p in wet and wading and field not in LAVA else 3 if was.get(p) == 3 else 0 for p in free}
    if field in STAGE:
        top = max(p[2] for t in json.loads((ROOT / 'assets/production/cage/three-20261021/walk-surfaces.json').read_text(encoding='utf-8'))[field] for p in t)
        level = {p: up(p[0] * 8 + 4, p[1] * 8 + 4) for p in ground}
        part = lambda p, test: sum(test(up(p[0] * 8 + i, p[1] * 8 + j)) for i in range(8) for j in range(8)) / 64
        stair = {p for p in ground if part(p, lambda z: 0.02 < z < top - 0.02) >= 1 / 3}
        near = lambda p: [(p[0] + 1, p[1]), (p[0] - 1, p[1]), (p[0], p[1] + 1), (p[0], p[1] - 1)]
        def rim(p):
            share = part(p, lambda z: z > top - 0.02)
            return share > 0.36 if level[p] < 0.02 else share < 0.9
        free = {p for p in free | stair if p in stair or not rim(p) or (level[p] > top - 0.02 and stair & set(near(p)))}   # through the ropes only at the stairs
        # No step from the floor straight onto the deck: one of the two tiles gives way, behind the ring the deck's.
        deck = lambda p: p in free and level[p] > top - 0.02 and p not in stair
        low = lambda p: p in free and level[p] < 0.02 and p not in stair
        free -= {q for p in free if low(p) for q in near(p) if deck(q) and p[1] < rows}
        free -= {p for p in free if low(p) and any(deck(q) for q in near(p))}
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
    for e in range(1, len(outer) // 4 + 1):
        rest = {}
        for (x, y), edges in owed.items():
            if edges != {e}:
                rest[(x // 8, y // 8)] = rest.get((x // 8, y // 8), 0) + 1
        dry = {p for p in ground - best if rest.get(p, 0) < 64 * SHARE and (not shows(*p) or field in LAVA or wading or p in was)}
        a, b, c, d = outer[e * 4 - 4:e * 4]
        ax, ay, bx, by = (a - b) * math.sqrt(0.5) * 16, (a + b) * math.sqrt(0.5) * 16 * S52, (c - d) * math.sqrt(0.5) * 16, (c + d) * math.sqrt(0.5) * 16 * S52
        def beside(p, reach):                          # as ranchConnections.js looks for its way across
            x, y, l = p[0] * 8 + 4 - ax, p[1] * 8 + 4 - ay, math.hypot(bx - ax, by - ay); along = (x * (bx - ax) + y * (by - ay)) / l
            return 10 <= along <= l - 10 and abs(x * (by - ay) - y * (bx - ax)) / l <= reach
        def spread(more):
            opened, todo = set(), list(best)
            while todo:
                x, y = todo.pop()
                for q in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                    if q in more and q not in opened:
                        opened.add(q); todo.append(q)
            return opened
        opened = spread({p for p in dry if p in was or seen(*p, e)})
        # No way across: then one that leads behind something tall for a moment, close to this edge only.
        if not any(beside(q, 28) and q not in ground for p in best | opened if beside(p, 28) for q in ((p[0] + 1, p[1]), (p[0] - 1, p[1]), (p[0], p[1] + 1), (p[0], p[1] - 1))):
            opened = spread({p for p in dry if p in opened or p in was or seen(*p, e) or beside(p, 44)})
        middle = f'{round((a - b + c - d) * math.sqrt(0.5) * 8)},{round((a + b + c + d) * math.sqrt(0.5) * 8 * S52)}'
        if opened:
            EDGES.setdefault(field, {})[middle] = [v for x, y in sorted(opened, key=lambda p: (p[1], p[0])) for v in (y * w + x, 2 if shows(x, y) and wading and field not in LAVA else 3 if was.get((x, y)) == 3 else 0)]
    # A tile that lies in the water keeps the ground's own word for it (2).
    pool = next((list(o['pool']) for o in bpy.data.objects if 'pool' in o.keys()), None)
    def wet(x, y):
        turn = Matrix.Rotation(math.radians(45), 4, 'Z') @ at(x * 8 + 4, y * 8 + 4); q, odd = (turn.x, -turn.y), False
        ring = list(zip(pool[::2], pool[1::2]))
        for a, b in zip(ring, ring[1:] + ring[:1]):
            if (a[1] > q[1]) != (b[1] > q[1]) and q[0] < a[0] + (b[0] - a[0]) * (q[1] - a[1]) / (b[1] - a[1]):
                odd = not odd
        return odd
    word = lambda x, y: 1 if (x, y) not in best else 2 if pool and wet(x, y) else kind.get((x, y), 0)
    return [[1, word(i % w, i // w), 0] if (i % w, i // w) in ground else [0, -1, 0] for i in range(w * h)]


text = TABLE.read_text(encoding='utf-8')
table = json.loads(text)
original = json.loads((CATALOGS / 'raising-ground.r1.json').read_text(encoding='utf-8'))
manifest = {'field_cm04_01': 3, 'field_cm05_01': 4, 'field_cm34_01': 30, 'field_cm22_01': 21, 'field_cm06_01': 5, 'field_cm23_01': 22, 'field_cm15_01': 14,
            'field_cm30_01': 27, 'field_cm02_01': 1, 'field_cm03_01': 2, 'field_cm27_01': 26,
            'field_cm16_01': 15, 'field_cm31_01': 28, 'field_cm17_01': 16, 'field_cm19_01': 18}
ANEW = {'field_cm22_01', 'field_cm06_01', 'field_cm23_01', 'field_cm15_01', 'field_cm30_01', 'field_cm02_01', 'field_cm03_01', 'field_cm27_01',
        'field_cm16_01', 'field_cm31_01', 'field_cm17_01', 'field_cm19_01'}
manifest.update(OUTDOOR); ANEW |= set(OUTDOOR)
for field in FIELDS:
    definition = manifest[field]
    f = next(x for x in (table if field in GACHA else original)['fields'] if x['definitionIndex'] == definition)
    w, h = f['width'], f['height']
    cells = [list(v) for n, *v in f['runs'] for _ in range(n)]
    under, closed = {}, []
    before = sum(1 for c in cells if c[0] and c[1] != 1)
    if field in ANEW:
        cells = planned(field, w, h, cells if field in OUTDOOR and field not in GACHA else None)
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
    if field in EDGES:
        row['edges'] = [[*map(int, middle.split(',')), *tiles] for middle, tiles in EDGES[field].items()]   # plain rows: every field name of a public file is listed by hand
    print('CAGE_EDGES', field, {k: len(v) // 2 for k, v in EDGES.get(field, {}).items()})
    print('CAGE_GROUND', field, 'open tiles: original', before, 'now', sum(1 for c in cells if c[0] and c[1] != 1), 'closed', closed)
    for y in range(h):
        line = ''.join('.' if cells[y * w + x][0] and cells[y * w + x][1] != 1 else ('x' if (x, y) in closed else '#') for x in range(w))
        if '.' in line:
            print('CAGE_GROUND', str(y).rjust(2), line)
out = json.dumps(table, indent=2) if '\n' in text.strip() else json.dumps(table, separators=(',', ':'))
TABLE.write_text(out + ('\n' if text.endswith('\n') else ''), encoding='utf-8', newline='\n')
