"""Places the parts of a remade hunt map and paints its ground mask, from the walk grid and a recipe.

  python scripts/build-hunt-scatter.py --recipe scripts/hunt-scatter-recipes/hm03.json --parts parts.glb --out DIR
         [--ground DIR --base OLD_MANIFEST] [--preview DIR]

Writes placements.json, mask.webp and, for a flat map, land.glb (one plane). The same input gives the same files.
With --ground and --base it completes the map's folder: parts, ground pictures and the manifest with every hash; projection,
fields, clear colour and ground heights are taken over from the map's present manifest.
What it holds to, whatever the recipe says:
  tall and mid parts stand on closed tiles only, with their whole foot; a tall part covers at most `behind` rows of open
  tiles behind it; caves, their way out and the five tiles before it stay empty; open tiles carry only low and flat parts.
Space: world px of the walk grid (16 per tile, 32 per unit). Heights and sizes come from the parts file.
"""
import argparse, hashlib, json, math, os, shutil, struct
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra

N, TILE, UNIT, FINE = 180, 16, 32, 4                                    # tiles, px per tile, px per unit, mask texels per tile
REPO = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
GRIDS = 'src/data/championship/catalogs/hunt-art-expansions-20261023.json'
FLAT_55 = {'hm02', 'hm03', 'hm04', 'hm05', 'hm06', 'hm09', 'hm10', 'hm11', 'hm13'}


def grid_of(map_id):
    f = json.load(open(os.path.join(REPO, GRIDS), encoding='utf-8'))['environments'][f'field_{map_id}_01']
    g = np.concatenate([np.full(n, v, np.uint8) for n, v in f['terrainRuns']]).reshape(N, N)
    caves = {tuple(c['anchorTiles'][0]): c.get('mouthTile') for group in f.get('caveGroups') or [] for c in group['caves']}
    return g, caves


def glb_json(path):
    data = open(path, 'rb').read()
    return json.loads(data[20:20 + struct.unpack('<I', data[12:16])[0]])


def parts_of(path):
    doc = glb_json(path); nodes = [doc['nodes'][i] for i in doc['scenes'][doc.get('scene', 0)]['nodes']]
    if [n['name'] for n in nodes] == ['none'] and not doc.get('meshes'): return {}          # hm11: everything belongs to the land, the file only completes the set
    return {n['name']: n['extras'] for n in nodes}


def noise(rng, cell, size=N * FINE, octaves=2):
    """Smooth 0..1 noise over the fine grid; cell = tiles per bump."""
    out, amount, total = np.zeros((size, size)), 1.0, 0.0
    for _ in range(octaves):
        n = int(math.ceil(N / cell)) + 3
        out += amount * ndimage.zoom(rng.random((n, n)), (size + 8) / (n - 1) , order=3, mode='nearest')[:size, :size]
        total += amount; amount *= 0.5; cell /= 2.1
    out /= total
    lo, hi = np.percentile(out, (2, 98))
    return np.clip((out - lo) / (hi - lo), 0, 1)


def zones_of(recipe, seed):
    """Parts of the map with a character of their own: every place belongs to the nearest centre, the borders wander."""
    if 'zones' not in recipe:
        return None
    rng, F = np.random.default_rng(seed + 1000), N * FINE; names = list(recipe['zones']); yy, xx = np.mgrid[0:F, 0:F] / FINE; best, out = np.full((F, F), 1e9), np.zeros((F, F), np.uint8)
    sx, sy = (noise(rng, 17, F, 2) - .5) * 22, (noise(rng, 17, F, 2) - .5) * 22
    for k, name in enumerate(names):
        for x, y in recipe['zones'][name]:
            d = np.hypot(xx + sx - x, yy + sy - y); near = d < best; best[near] = d[near]; out[near] = k
    return names, out


class Field:
    """Everything the rules ask about a place, on the fine grid (FINE texels per tile)."""

    def __init__(self, recipe, seed):
        self.map, self.sin = recipe['map'], math.sin(math.radians(55 if recipe['map'] in FLAT_55 else 52))
        self.cos = math.sqrt(1 - self.sin ** 2)
        self.grid, mouths = grid_of(self.map)
        self.open = self.grid != 1
        self.keep = np.zeros((N, N), bool)
        self.caves = []
        for c in recipe['caves']:
            x, y = c['anchor']; my = c.get('mouthRow', y + 5)
            self.keep[max(0, y):my + 6, max(0, x - 1):x + 3] = True
            self.caves.append((x, y, my))
        big = np.kron(self.open, np.ones((FINE, FINE), bool))
        self.inside = ndimage.distance_transform_edt(~big) / FINE         # tiles from a closed place to the nearest open tile
        self.outside = ndimage.distance_transform_edt(big) / FINE         # tiles from an open place to the nearest closed tile
        self.keep_far = np.full(big.shape, 1e3) if not self.caves else ndimage.distance_transform_edt(~np.kron(self.keep, np.ones((FINE, FINE), bool))) / FINE
        self.rng = np.random.default_rng(seed); self.way = None
        self.zones = zones_of(recipe, seed); c = noise(np.random.default_rng(seed + 2000), recipe.get('clump', 8), N * FINE, 2); order = np.argsort(np.argsort(c.ravel(), kind='stable'), kind='stable'); self.clump = (order / order.size).reshape(c.shape)      # by rank, so that a share is a share of the map

    def at(self, layer, x, y):
        i = np.clip((np.asarray(y) * FINE / TILE).astype(int), 0, N * FINE - 1); j = np.clip((np.asarray(x) * FINE / TILE).astype(int), 0, N * FINE - 1)
        return layer[i, j]


class Placed:
    """Spots taken so far, for the smallest distance between two parts (units, on the ground)."""

    def __init__(self, sin):
        self.sin, self.cells, self.size = sin, {}, 64

    def free(self, x, y, radius, group, gap, depth=1.0):
        """depth > 1: more room behind one another than side by side, so that a trunk shows below its crown."""
        reach = max(radius + 1.9, gap * depth) * UNIT; r = int(reach // self.size) + 1; cx, cy = int(x // self.size), int(y // self.size)
        for j in range(cy - r, cy + r + 1):
            for i in range(cx - r, cx + r + 1):
                for px, py, pr, pg in self.cells.get((i, j), ()):
                    d = math.hypot(px - x, (py - y) / self.sin) / UNIT
                    if pg == group and math.hypot(px - x, (py - y) / self.sin / depth) / UNIT < gap or d < (radius + pr) * 0.92:
                        return False
        return True

    def add(self, x, y, radius, group):
        self.cells.setdefault((int(x // self.size), int(y // self.size)), []).append((x, y, radius, group))


def covers_open(field, x, y, extras, size, limit):
    """Rows of open tiles hidden behind a standing part, seen by the locked camera."""
    top, half = extras['height'] * size * UNIT * field.cos, extras['crown'] * size * UNIT * 0.7
    worst = 0
    for sx in (-half, 0, half):
        rows = 0
        for k in range(int(top // TILE) + 1):
            tx, ty = int((x + sx) // TILE), int((y - k * TILE) // TILE)
            if 0 <= tx < N and 0 <= ty < N and field.open[ty, tx]:
                rows += 1
        worst = max(worst, rows)
    return worst > limit


def foot_ok(field, x, y, radius):
    """The whole foot on closed ground."""
    if radius <= 0:
        return True
    for k in range(8):
        a = k * math.pi / 4; px, py = x + math.cos(a) * radius * UNIT, y + math.sin(a) * radius * UNIT * field.sin
        if not (0 <= px < N * TILE and 0 <= py < N * TILE):
            continue
        if field.open[int(py // TILE), int(px // TILE)]:
            return False
    return True


def spots(field, rule, patch):
    """Candidate places of one rule in a random order."""
    rng, side = field.rng, field.inside if rule['where'] == 'closed' else field.outside
    lo, hi = rule.get('edge', [0, 999])
    ok = (side > lo) & (side <= hi) & (field.inside > 0 if rule['where'] == 'closed' else field.outside > 0) & (field.keep_far > rule.get('keep', 0.2))
    if patch is not None:
        ok &= patch
    if 'clump' in rule:                                                 # > 0: only where the wood stands thick; < 0: only in the quiet ground between
        c = rule['clump']; ok &= field.clump > 1 - c if c > 0 else field.clump < -c
    if 'way' in rule and isinstance(rule['way'], list):                 # a band along the paths, in tiles: + inside, - beside
        g = field.way['into']; ok &= (g > rule['way'][0]) & (g < rule['way'][1])
    if 'zone' in rule:
        ok &= np.isin(field.zones[1], [field.zones[0].index(z) for z in rule['zone']])
    ys, xs = np.nonzero(ok)
    if not len(ys):
        return np.zeros((0, 2))
    area = len(ys) / FINE ** 2 / 4 / field.sin                           # square units
    if 'groups' in rule:
        g = rule['groups']; n = int(area / g['every'] ** 2); pick = rng.integers(0, len(ys), n); out = []
        for p in pick:
            cx, cy = (xs[p] + .5) * TILE / FINE, (ys[p] + .5) * TILE / FINE
            for _ in range(int(rng.integers(g['count'][0], g['count'][1] + 1))):
                a, r = rng.random() * math.tau, abs(rng.normal(0, .5)) * g['spread'] * UNIT; out.append((cx + math.cos(a) * r, cy + math.sin(a) * r * field.sin))
        return np.array(out)
    want = int(area / rule['gap'] ** 2 * 5 * rule.get('fill', 1)) if rule.get('gap') else int(area * rule['density'])
    pick = rng.integers(0, len(ys), max(1, want)); j = rng.random((len(pick), 2))
    return np.stack([(xs[pick] + j[:, 0]) * TILE / FINE, (ys[pick] + j[:, 1]) * TILE / FINE], 1)


def hides(field, sights, x, y, extras, size):
    """A standing part that the locked camera would draw across something that has to stay in sight (a cave)."""
    half, top = extras['crown'] * size * UNIT * .92, y - extras['height'] * size * UNIT * field.cos
    return any(y > fy - 0.4 * UNIT and x + half > fx - w * UNIT and x - half < fx + w * UNIT and top < fy + .4 * UNIT and y > fy - h * UNIT for fx, fy, w, h in sights)


def landmarks(field, recipe, parts, placed, sights):
    """The things one remembers, spread evenly: on closed ground, seen from open ground in front, two of a kind far apart."""
    plan = recipe.get('landmarks')
    if not plan:
        return []
    rng, chosen = field.rng, []; todo = {k: n for k, n in plan['kinds'].items()}; near = plan.get('near', {})
    spot = lambda x, y: (x / UNIT, y / UNIT / field.sin); taken = [(*spot(x, y), None) for x, y, *_ in sights] + [(*spot(f['tile'][0] * TILE, f['tile'][1] * TILE), f['kind']) for f in recipe.get('fixed', [])]
    ys, xs = np.nonzero(~field.open); order = rng.permutation(len(ys))
    for gap in (plan['gap'], plan['gap'] * .8, plan['gap'] * .62):             # first the wide net, then the gaps
        for i in order:
            tx, ty = int(xs[i]), int(ys[i]); x, y = (tx + .5) * TILE, (ty + .5) * TILE
            if not (3 <= tx < N - 3 and 6 <= ty < N - 3) or not any(todo.values()) or min((math.hypot(spot(x, y)[0] - a, spot(x, y)[1] - b) for a, b, _ in taken), default=99) < gap:
                continue
            best = None
            for kind, left in todo.items():
                e = parts[kind]; lo, hi = near.get(kind, plan.get('front', [0.6, 5]))
                if not left or not foot_ok(field, x, y, e['foot'] * 1.08) or covers_open(field, x, y, e, 1, recipe.get('behind', 2)) or field.at(field.keep_far, x, y) < e['crown'] * 2 + 1 or not placed.free(x, y, e['foot'], kind, 0) or hides(field, sights, x, y, e, 1):
                    continue
                ahead = next((k for k in range(1, 16) if ty + k < N and field.open[ty + k, tx]), 99)                  # tiles to the open ground before it
                if not lo <= ahead / 2 - e['foot'] * field.sin <= hi:
                    continue
                same = min((math.hypot(spot(x, y)[0] - a, spot(x, y)[1] - b) for a, b, k in taken if k == kind), default=60) + left * 1.5
                if best is None or same > best[0]:
                    best = (same, kind)
            if best:
                kind = best[1]; todo[kind] -= 1; chosen.append((kind, x, y)); taken.append((*spot(x, y), kind))
    print('landmarks', len(chosen), 'left over', {k: n for k, n in todo.items() if n}); return chosen


def scatter(field, recipe, parts):
    rng, placed, out, tall = field.rng, Placed(field.sin), {}, []
    way = trails(field, recipe, np.random.default_rng(recipe['seed'] + 3000)) if recipe.get('paths') else None      # nothing grows on a worn way
    if recipe.get('paths'):
        way_ground(field, recipe)

    def put(kind, x, y, size, turn=None, tint=None, h=0):
        out.setdefault(kind, []).append([int(round(x)), int(round(y)), h, int(turn if turn is not None else rng.integers(-127, 128)), int(round(size * 100)), int(np.clip(tint if tint is not None else rng.normal(128, recipe.get('tint', 34)), 20, 236))])

    for f in recipe.get('fixed', []):
        x, y = (f['tile'][0]) * TILE, (f['tile'][1]) * TILE
        put(f['kind'], x, y, f.get('size', 100) / 100, f.get('turn', 0), 128); placed.add(x, y, parts[f['kind']]['foot'] * f.get('size', 100) / 100, f['kind'])
        tall.append((x, y, parts[f['kind']]['crown'] * .8))
        if f.get('clear'):                                                # units before it where nothing but grass may stand, so that it stays in sight
            placed.add(x, y + f['clear'] * .75 * UNIT * field.sin, f['clear'], f['kind'])
    sights = [(f['tile'][0] * TILE, f['tile'][1] * TILE, *f['sight']) for f in recipe.get('fixed', []) if 'sight' in f]      # half width and height on the screen, in units
    for kind, x, y in landmarks(field, recipe, parts, placed, sights):
        e = parts[kind]; put(kind, x, y, 1.0, int(rng.integers(-60, 61)), 128); placed.add(x, y, e['foot'], kind); placed.add(x, y + (e['foot'] + .8) * .75 * UNIT * field.sin, .8, kind)
        sights.append((x, y, e['crown'] * .8, max(.8, e['height'] * field.cos))); tall.append((x, y, e['crown'] * .8))
    light = noise(rng, 14)
    for index, rule in enumerate(recipe['rules']):
        patch = None
        if 'patches' in rule:
            patch = noise(rng, rule['patches']['size']) > 1 - rule['patches']['share']
        share = np.cumsum(rule.get('share', [1] * len(rule['kinds'])), dtype=float); share /= share[-1]; count = 0
        for x, y in spots(field, rule, patch):
            if not (4 <= x < N * TILE - 4 and 4 <= y < N * TILE - 4):
                continue
            x, y = round(x), round(y); kind = rule['kinds'][int(np.searchsorted(share, rng.random()))]; e = parts[kind]; size = round(rng.uniform(*rule['size'])) / 100; tx, ty = int(x // TILE), int(y // TILE)
            low = e['layer'] in ('low', 'flat')
            if way is not None and rule['where'] == 'open' and not isinstance(rule.get('way'), list) and field.at(way, x, y) > rule.get('way', .12):
                continue
            if field.keep[ty, tx] or field.at(field.keep_far, x, y) < e['crown'] * size * (1.6 if not low else .8):
                continue
            if rule['where'] == 'open' and (not low or not field.open[ty, tx]) or rule['where'] == 'closed' and field.open[ty, tx] or field.grid[ty, tx] > 1:
                continue
            if not low and hides(field, sights, x, y, e, size):
                continue
            if not low and (not foot_ok(field, x, y, e['foot'] * size) or covers_open(field, x, y, e, size, recipe.get('behind', 2))):
                continue
            radius = e['foot'] * size * rule.get('foot', 1.0 if not low else .6)
            if not placed.free(x, y, radius if e['layer'] != 'flat' else 0, f'r{rule.get("family", index)}', rule.get('gap', 0) * (size if rule.get('scaleGap', True) else 1), rule.get('depth', 1.0)):
                continue
            placed.add(x, y, radius if e['layer'] != 'flat' else 0, f'r{rule.get("family", index)}'); count += 1
            put(kind, x, y, size, None, 128 + (field.at(light, x, y) - .5) * 90 + rng.normal(0, recipe.get('tint', 22)))
            if e['layer'] == 'tall':
                tall.append((x, y, e['crown'] * size))
        print(f"rule {index:2d} {'/'.join(rule['kinds'])[:46]:46s} {rule['where']:6s} {count}")
    # One thing for another in the same place, when everything is placed, so that nothing else on the map changes: a landmark of the old map that must stay.
    for row in recipe.get('swap', []):
        x, y = row['tile'][0] * TILE, row['tile'][1] * TILE; near = min(out.get(row['from'], []), key=lambda r: (r[0] - x) ** 2 + (r[1] - y) ** 2, default=None)
        if near is None or math.hypot(near[0] - x, near[1] - y) > 1.5 * TILE:
            raise SystemExit(f"swap: no {row['from']} at {row['tile']}")
        out[row['from']].remove(near); near[4] = row.get('size', near[4]); out.setdefault(row['to'], []).append(near)
    return out, tall


def way_lines(field, recipe, rng):
    """Worn paths: the easiest way through the open ground between the given tiles, wandering a little. [(points in fine texels, width)]"""
    depth = np.minimum(field.outside[FINE // 2::FINE, FINE // 2::FINE], 6); wander = noise(rng, 9, N, 2)
    cost = np.where(field.open, 1 + 5 / (1 + depth) + wander * 4.0, 1e4); ids = np.arange(N * N).reshape(N, N); r, c, w = [], [], []
    for dy, dx in ((0, 1), (1, 0), (1, 1), (1, -1)):
        a = ids[:N - dy, (0 if dx >= 0 else -dx):(N - dx if dx > 0 else N)]; b = ids[dy:, dx:] if dx >= 0 else ids[dy:, :N + dx]
        v = (cost.ravel()[a] + cost.ravel()[b]) / 2 * math.hypot(dx, dy); r += [a.ravel(), b.ravel()]; c += [b.ravel(), a.ravel()]; w += [v.ravel(), v.ravel()]
    graph = coo_matrix((np.concatenate(w), (np.concatenate(r), np.concatenate(c))), shape=(N * N, N * N)).tocsr(); out = []
    for path in recipe.get('paths', []):
        for a, b in zip(path['tiles'], path['tiles'][1:]):
            s, t = a[1] * N + a[0], b[1] * N + b[0]; _, prev = dijkstra(graph, indices=s, return_predecessors=True); line = [t]
            while line[-1] != s and prev[line[-1]] >= 0:
                line.append(prev[line[-1]])
            p = np.array([(k % N + .5, k // N + .5) for k in line], float); out.append((ndimage.gaussian_filter1d(p, 3.4, axis=0, mode='nearest') * FINE, path.get('width', 2.4)))
    return out


def trails(field, recipe, rng, soft=3.0):
    """The paths as one soft band, 0..1."""
    im = Image.new('L', (N * FINE, N * FINE)); d = ImageDraw.Draw(im)
    for p, width in way_lines(field, recipe, rng):
        wide = width * FINE; d.line([tuple(q) for q in p], fill=255, width=int(wide), joint='curve')
        for q in p:
            d.ellipse([q[0] - wide / 2, q[1] - wide / 2, q[0] + wide / 2, q[1] + wide / 2], fill=255)
    return ndimage.gaussian_filter(np.asarray(im, float) / 255, soft)


def way_ground(field, recipe):
    """What feet do to the ground: `into` = tiles inside a path (+) or beside it (-), with a width that changes; `mid` = tiles from its middle
    line; `wear` = 0..1 where most feet come by: the bends, the forks and the caves."""
    if field.way is None:
        F = N * FINE; rng = np.random.default_rng(recipe['seed'] + 3000); lines = way_lines(field, recipe, rng); im = Image.new('L', (F, F), 255); d = ImageDraw.Draw(im); wear = np.zeros((F, F)); half = np.zeros((F, F)); marks = []
        for p, width in lines:
            d.line([tuple(q) for q in p], fill=0, width=1); t = np.gradient(ndimage.gaussian_filter1d(p, 4, axis=0, mode='nearest'), axis=0); a = np.unwrap(np.arctan2(t[:, 1], t[:, 0])); turn = np.abs(ndimage.gaussian_filter1d(np.gradient(a), 3)) * 9
            marks += [(p[0], .9), (p[-1], .9)] + [(p[i], min(1, turn[i])) for i in range(3, len(p) - 3, 5) if turn[i] > .45]
        marks += [((np.array([x + 1, my + 2.5]) * FINE), 1.25) for x, y, my in field.caves]
        yy, xx = np.mgrid[0:F, 0:F]
        for (x, y), v in marks:
            wear = np.maximum(wear, v * np.exp(-(((xx - x) ** 2 + ((yy - y) / field.sin) ** 2) / (2 * (4.2 * FINE) ** 2))))
        mid = ndimage.gaussian_filter(ndimage.distance_transform_edt(np.asarray(im) > 0), 1) / FINE; width = lines[0][1] if lines else 0
        broad, small, tiny = noise(rng, 7, F, 2), noise(rng, 2.1, F, 2), noise(rng, .75, F, 1)
        half = width / 2 * (.74 + .52 * broad) + wear * .5
        field.way = dict(into=half - mid + (small - .5) * 2.2 + (tiny - .5) * 1.4, mid=mid, wear=np.clip(wear, 0, 1), rng=rng)
    return field.way


def authored(path, parts, rng):
    """Things a hand put on the map: [{kind, tx, ty, rot (radians), scale, z (units)}] -> placement rows, and what is tall."""
    out, tall = {}, []; half = math.radians(35)                         # a part turns 35 degrees to either side, its back is never modelled
    for t in json.load(open(path, encoding='utf-8'))['things']:
        turn = (t['rot'] + math.pi) % (2 * math.pi) - math.pi; round_one = parts[t['kind']]['layer'] in ('low', 'flat') or t['kind'].split('-')[0] in ('shrub', 'cactus', 'pear')
        turn = (turn + half) % (2 * half) - half if round_one else max(-half, min(half, turn)); x, y = t['tx'] * TILE, t['ty'] * TILE
        out.setdefault(t['kind'], []).append([int(round(x)), int(round(y)), int(round(t.get('z', 0) * 100)), int(round(turn / half * 127)), int(round(t['scale'] * 100)), int(np.clip(rng.normal(128, 26), 40, 215))])
        if parts[t['kind']]['layer'] in ('tall', 'mid') and not t.get('z'):
            tall.append((x, y, parts[t['kind']]['crown'] * t['scale'] * .8))
    return out, tall


def paint(field, recipe, tall, look=None):
    """The mask: shares of ground 2 to 5, the shade under crowns, the distance to a shore."""
    rng, F = field.rng, N * FINE; names = recipe['ground']; w = {n: np.zeros((F, F)) for n in names}
    broad, fine = noise(rng, 11, F, 3), noise(rng, 2.2, F, 2); signed = field.inside - field.outside     # tiles: + in the wood, - in the open
    smooth = lambda v, tiles: ndimage.gaussian_filter(v, tiles * FINE) if tiles else v                  # rounds the steps of the tile grid
    ramp = lambda v, a, b: np.clip((v - a) / (b - a), 0, 1)
    if look:                                                            # a hand-made picture says where ground 2 lies; the recipe's layers go over it
        v = np.asarray(Image.open(look).convert('L').resize((F, F), Image.BOX), float) / 255; w[names[0]] = 1 - v; w[names[1]] = v
    for layer in recipe['paint']:
        n, kind = layer['ground'], layer['by']
        if kind == 'closed':                                            # under the wood and a little way out of it
            v = ramp(smooth(signed, layer.get('round', 0)) + (broad - .5) * layer.get('wander', 3) + (fine - .5) * layer.get('ragged', 1.2), -layer.get('out', 1), layer.get('full', 1.2))
        elif kind == 'patches':
            soft = layer.get('soft', .025); v = ramp(noise(rng, layer['size'], F, 3) + (fine - .5) * .22, 1 - layer['share'] - soft, 1 - layer['share'] + soft)
        elif kind == 'trail':
            lo, hi = layer.get('fade', [.40, .62]); t = trails(field, recipe, np.random.default_rng(recipe['seed'] + 3000), layer.get('soft', 3.0)); v = ramp(t + ((fine - .5) * layer.get('ragged', .5) + (broad - .5) * .25) * np.minimum(1, t * 3), lo, hi)
            if 'broken' in layer:                                       # worn through here and there, grown over in between
                v = v * (1 - layer['broken'] * (1 - ramp(noise(rng, layer.get('piece', 7), F, 3), .30, .58)))
        elif kind == 'way':                                             # share grows from `from` tiles beside the path to `to` tiles inside it
            g = way_ground(field, recipe); v = ramp(g['into'], *layer['span'])
            if 'islands' in layer:                                      # grass that came back in the path, most at its rim
                v = v * (1 - layer['islands'] * ramp(noise(g['rng'], 1.7, F, 2), .66, .80) * ramp(-g['into'], -2.4, -.7))
        elif kind == 'wear':                                            # bare patches in the meadow, most where many feet come by
            g = way_ground(field, recipe); v = ramp(noise(g['rng'], layer['size'], F, 2) + (fine - .5) * .12 + g['wear'] * layer['near'], 1 - layer['share'] - layer.get('soft', .14) / 2, 1 - layer['share'] + layer.get('soft', .14) / 2) * ramp(field.outside, .4, 1.6)
        elif kind == 'caves':
            v = np.zeros((F, F))
            for x, y, my in field.caves:
                yy, xx = np.mgrid[0:F, 0:F] / FINE; along = np.maximum(np.maximum(y + 1 - yy, yy - my - 2), 0); wide = layer.get('wide', 1); v = np.maximum(v, 1 - np.hypot((xx - x - 1) / (2.1 * wide), along / (3.5 * wide)))
            v = ramp(v + (fine - .5) * .5 * np.minimum(1, v * 4), .2, .32)
        else:
            raise SystemExit(f'unknown paint rule {kind}')
        v = v * layer.get('most', 1)
        for other in names:
            w[other] *= 1 - v
        w[n] += v
    shade = np.zeros((F, F)); im = Image.new('L', (F, F)); d = ImageDraw.Draw(im)
    for x, y, r in tall:
        px, py, q = x * FINE / TILE, y * FINE / TILE, r * UNIT * FINE / TILE * .95; d.ellipse([px - q, py - q * field.sin, px + q, py + q * field.sin], fill=255)
    shade = np.maximum(ndimage.gaussian_filter(np.asarray(im, float) / 255, 4) * recipe.get('shade', .8), 0)
    if recipe.get('damp') and recipe.get('paths'):                      # dark damp rims and two faint ruts; the trodden middle stays light
        g = way_ground(field, recipe); into, off = g['into'], np.abs(g['mid'] - recipe.get('rut', 1.0)); broken = ramp(noise(g['rng'], 3.2, F, 2), .38, .62)
        shade = np.maximum(shade, recipe['damp'] * np.exp(-((into - .55) / .55) ** 2) * (.55 + .45 * fine)); shade = np.maximum(shade, recipe['damp'] * .62 * np.exp(-(off / .30) ** 2) * broken * ramp(into, .5, 1.1))
    shore = np.zeros((F, F)); water = np.kron(field.grid == 2, np.ones((FINE, FINE), bool))
    if water.any():
        shore = np.clip(ndimage.distance_transform_edt(water) / FINE / 6, 0, 1)
    m = np.zeros((F * 2, F, 3), np.uint8); b = lambda v: np.clip(np.round(v * 255), 0, 255).astype(np.uint8)
    for k, n in enumerate(names[1:4]):
        m[:F, :, k] = b(w[n])
    if len(names) > 4:
        m[F:, :, 0] = b(w[names[4]])
    m[F:, :, 1], m[F:, :, 2] = b(shade), b(shore)
    return m


def ground_picture(source, target):
    """Alpha tells how high the drawn things stand (groundBlend.mjs). A picture without it gets it from its own light grains."""
    im = Image.open(source)
    if im.mode == 'RGBA':
        shutil.copyfile(source, target); return
    im = im.convert('RGB'); light = np.asarray(im.convert('L'), float); high = np.clip(.5 + (light - ndimage.gaussian_filter(light, 9, mode='wrap')) / 34, .1, .95)
    im.putalpha(Image.fromarray((high * 255).astype(np.uint8))); im.save(target, quality=90, alpha_quality=70, method=6, exact=True)


def plane_glb(sin):
    """A flat map's land: one plane of the map's size, material `ground`."""
    x, z = N / 4, N / 4 / sin; pos = np.array([[-x, 0, -z], [x, 0, -z], [x, 0, z], [-x, 0, z]], '<f4'); nor = np.array([[0, 1, 0]] * 4, '<f4'); idx = np.array([0, 2, 1, 0, 3, 2], '<u2'); blob = pos.tobytes() + nor.tobytes() + idx.tobytes()
    doc = dict(asset=dict(version='2.0', generator='build-hunt-scatter'), scene=0, scenes=[dict(nodes=[0])], nodes=[dict(name='ground', mesh=0)], meshes=[dict(name='ground', primitives=[dict(attributes=dict(POSITION=0, NORMAL=1), indices=2, material=0)])],
        materials=[dict(name='ground')], buffers=[dict(byteLength=len(blob))], bufferViews=[dict(buffer=0, byteOffset=0, byteLength=48), dict(buffer=0, byteOffset=48, byteLength=48), dict(buffer=0, byteOffset=96, byteLength=12)],
        accessors=[dict(bufferView=0, componentType=5126, count=4, type='VEC3', min=[float(v) for v in pos.min(0)], max=[float(v) for v in pos.max(0)]), dict(bufferView=1, componentType=5126, count=4, type='VEC3'), dict(bufferView=2, componentType=5123, count=6, type='SCALAR')])
    js = json.dumps(doc, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4); blob += b'\0' * (-len(blob) % 4)
    return b'glTF' + struct.pack('<II', 2, 28 + len(js) + len(blob)) + struct.pack('<I', len(js)) + b'JSON' + js + struct.pack('<I', len(blob)) + b'BIN\0' + blob


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--recipe', required=True); ap.add_argument('--parts', required=True); ap.add_argument('--out', required=True); ap.add_argument('--ground'); ap.add_argument('--depth'); ap.add_argument('--land', help='the modelled land (land.glb), for a map that is not flat'); ap.add_argument('--base'); ap.add_argument('--things', help='anchors.json: everything stands where a hand put it, nothing is scattered'); ap.add_argument('--mask', help='a finished mask of a hand-made layout, taken as it is'); ap.add_argument('--look', help='grey picture of the map: share of ground 2'); ap.add_argument('--sand', help='dunes.webp of a map with blown sand'); ap.add_argument('--preview'); a = ap.parse_args()
    recipe = json.load(open(a.recipe, encoding='utf-8')); parts = parts_of(a.parts); os.makedirs(a.out, exist_ok=True)
    if recipe.get('schema') != 'HUNT_SCATTER_RECIPE.v1':
        raise SystemExit('recipe schema')
    unknown = {k for r in recipe['rules'] for k in r['kinds']} - set(parts)
    if unknown:
        raise SystemExit(f'parts missing: {sorted(unknown)}')
    field = Field(recipe, recipe['seed']); placed, tall = authored(a.things, parts, field.rng) if a.things else scatter(field, recipe, parts); mask = np.asarray(Image.open(a.mask).convert('RGB')) if a.mask else paint(field, recipe, tall, a.look)
    if mask.shape != (2 * N * FINE, N * FINE, 3):
        raise SystemExit('mask size')
    # Block by block (30 tiles), far to near, so that the file reads like the map and squeezes well.
    kinds = {k: [v for row in sorted(rows, key=lambda r: (r[1] // 480, r[0] // 480, r[1], r[0])) for v in row] for k, rows in sorted(placed.items())}
    with open(os.path.join(a.out, 'placements.json'), 'w', encoding='utf-8', newline='\n') as f:
        json.dump(dict(schema='HUNT_PLACEMENTS.v1', map=recipe['map'], block=30, kinds=kinds), f, separators=(',', ':')); f.write('\n')
    Image.fromarray(mask).save(os.path.join(a.out, 'mask.webp'), lossless=True, quality=100, method=6)
    if recipe.get('land') == 'flat':
        open(os.path.join(a.out, 'land.glb'), 'wb').write(plane_glb(field.sin))
    elif a.land:
        shutil.copyfile(a.land, os.path.join(a.out, 'land.glb'))
    print('placed', sum(len(v) for v in placed.values()), {k: len(v) for k, v in placed.items()}); print({n: os.path.getsize(os.path.join(a.out, n)) for n in os.listdir(a.out)})
    if a.base:
        old = json.load(open(a.base, encoding='utf-8')); row = lambda n: dict(file=n, sha256=hashlib.sha256(open(os.path.join(a.out, n), 'rb').read()).hexdigest(), bytes=os.path.getsize(os.path.join(a.out, n)))
        if os.path.abspath(a.parts) != os.path.abspath(os.path.join(a.out, 'parts.glb')):
            shutil.copyfile(a.parts, os.path.join(a.out, 'parts.glb'))
        for n in recipe['ground']:
            ground_picture(os.path.join(a.ground, f'ground-{n}.webp'), os.path.join(a.out, f'ground-{n}.webp'))
        new = {k: old[k] for k in ('schema', 'map', 'projection', 'fields', 'clearColor', 'flatSupport', 'groundHeights', 'actorTextureBudget') if k in old}
        new['clearColor'] = recipe.get('clearColor', new.get('clearColor'))
        new.update(assetVersion=recipe['assetVersion'], glb=row('land.glb'), kit=dict(schema='HUNT_SCENE_KIT.v1', parts=row('parts.glb'), placements=row('placements.json'), mask=row('mask.webp'), ground=[dict(id=n, **row(f'ground-{n}.webp')) for n in recipe['ground']]))
        if a.sand:
            shutil.copyfile(a.sand, os.path.join(a.out, 'dunes.webp')); new['kit']['sand'] = row('dunes.webp')
        if a.depth:                                                      # the floor of a deep sea: 720 x 720, red = depth, green = what lies on it
            shutil.copyfile(a.depth, os.path.join(a.out, 'depth.webp')); new['kit']['depth'] = row('depth.webp')
        if recipe.get('liquid'):                                         # the map's own water colours, over those of the style
            new['kit']['liquid'] = recipe['liquid']
        if recipe.get('wade'): new['kit']['wade'] = recipe['wade']           # open tiles that lie in a canal: x0, y0, x1, y1, both ends included
        if recipe.get('vents'): new['kit']['vents'] = recipe['vents']        # where smoke rises: x, y in world px, height and size in units
        if recipe.get('land') in ('flat', 'open-flat'):                 # every tile one can walk on lies at height 0
            new['flatSupport'] = dict(height=0, exclusions=[]); new.pop('groundHeights', None)
        with open(os.path.join(a.out, 'manifest.json'), 'w', encoding='utf-8', newline='\n') as f:
            json.dump(new, f, separators=(',', ':')); f.write('\n')
        print('manifest', row('manifest.json'), 'folder bytes', sum(os.path.getsize(os.path.join(a.out, n)) for n in os.listdir(a.out)))
    if a.preview:
        F = N * FINE; col = np.array(recipe.get('previewColours', [[104, 150, 70], [92, 86, 52], [150, 124, 82], [120, 120, 120], [180, 170, 120]]), float); w = np.stack([mask[:F, :, 0], mask[:F, :, 1], mask[:F, :, 2], mask[F:, :, 0]], -1) / 255.
        base = col[0] * (1 - w.sum(-1, keepdims=True)).clip(0) + sum(col[k + 1] * w[..., k:k + 1] for k in range(4)); base *= (1 - .5 * mask[F:, :, 1:2] / 255.); im = Image.fromarray(base.clip(0, 255).astype(np.uint8)).resize((F * 2, F * 2)); d = ImageDraw.Draw(im); k = F * 2 / (N * TILE)
        for kind, rows in placed.items():
            e = parts[kind]; c = {'tall': (30, 84, 40), 'mid': (70, 130, 60), 'low': (190, 220, 110), 'flat': (200, 150, 70)}[e['layer']]
            for x, y, h, t, s, tint in rows:
                r = max(1, e['crown'] * s / 100 * UNIT * k * (1 if e['layer'] in ('tall', 'mid') else .6)); d.ellipse([x * k - r, y * k - r, x * k + r, y * k + r], outline=c, fill=c if e['layer'] == 'low' else None)
        os.makedirs(a.preview, exist_ok=True); im.save(os.path.join(a.preview, f"scatter-{recipe['map']}.png"))


if __name__ == '__main__':
    main()
