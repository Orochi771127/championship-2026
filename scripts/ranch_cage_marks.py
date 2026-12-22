"""The game's own marks as flat shapes: the trophy with the net cable (from the title logo) and the emblems the
product already draws (src/championship/presentation/taxonomyBadgeArt.js). A mark is a list of (material, loops) from
back to front in a box about 2 units high round (0, 0), y up."""
import os
import re
from ranch_cage_parts import *
import ranch_cage_kit as kit
from mathutils.geometry import tessellate_polygon

SRC = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'championship', 'presentation', 'taxonomyBadgeArt.js')
INKS = dict(ink_n='#12343e', ink_w='#fbf3dc', gold_1='#f2b632', gold_2='#ffdc74', gold_3='#c07a1c', cable_1='#22c9cf', cable_2='#8ff3ee', cable_3='#0f8c98', plug_w='#dff6f4')
_js = None


def _loops(d):
    """An SVG path of straight parts (M, L, l, Z) as closed loops."""
    out, cur, x, y = [], [], 0.0, 0.0
    for cmd, nums in re.findall(r'([MLlZ])([^MLlZ]*)', d):
        v = [float(q) for q in re.findall(r'-?\d+(?:\.\d+)?', nums)]
        if cmd == 'Z':
            if len(cur) > 2:
                out.append(cur)
            cur = []; continue
        for i in range(0, len(v) - 1, 2):
            x, y = (x + v[i], y + v[i + 1]) if cmd == 'l' else (v[i], v[i + 1])
            if not cur or abs(cur[-1][0] - x) + abs(cur[-1][1] - y) > 0.01:
                cur.append((x, y))
    if len(cur) > 2:
        out.append(cur)
    return out


def tidy(loop, tol):
    """Douglas-Peucker on a closed loop: takes the tracing noise off the long edges."""
    def cut(p):
        if len(p) < 3:
            return p
        a, b = Vector(p[0]), Vector(p[-1]); d = b - a; L = d.length
        far, i = max(((abs(d.x * (q[1] - a.y) - d.y * (q[0] - a.x)) / L if L > 1e-6 else (Vector(q) - a).length), k) for k, q in enumerate(p))
        return [p[0], p[-1]] if far < tol else cut(p[:i + 1])[:-1] + cut(p[i:])
    j = max(range(len(loop)), key=lambda k: (loop[k][0] - loop[0][0]) ** 2 + (loop[k][1] - loop[0][1]) ** 2)
    out = cut(loop[:j + 1])[:-1] + cut(loop[j:] + loop[:1])[:-1]
    return out if len(out) > 2 else loop


def deep(c, k=0.80):
    """The same colour a little deeper: the ranch light lifts paint and cloth."""
    r, g, b = (int(c[i:i + 2], 16) / 255 for i in (1, 3, 5)); hi = max(r, g, b); f = lambda v: max(0.0, min(1.0, hi - (hi - v) * 1.12)) * k
    return '#%02x%02x%02x' % tuple(round(255 * f(v)) for v in (r, g, b))


def rift(k_=0.80):
    """The Rift emblem from one clean blade turned four times (the tracing in the product is ragged at this size)."""
    u = lambda *p: [((x - 1667) / 278, (333 - y) / 278) for x, y in p]; I = lambda c: kit.material('mark%d%s' % (round(k_ * 100), c), deep(c, k_))
    blade = u((1920, 60), (1641, 122), (1557, 202), (1560, 298), (1632, 308), (1613, 280), (1636, 234), (1746, 173))
    lit = u((1920, 60), (1641, 122), (1557, 202), (1560, 298), (1623, 177)); dark = u((1746, 173), (1636, 234), (1613, 280), (1632, 308), (1652, 250), (1722, 222))
    turn = lambda l, k: [((x, y), (y, -x), (-x, -y), (-y, x))[k] for x, y in l]
    crack = u((1748, 247), (1712, 262), (1700, 294), (1664, 317), (1668, 340), (1622, 349), (1543, 436), (1630, 361), (1652, 356), (1656, 362), (1686, 343), (1682, 314), (1716, 296))
    crack = [(x * 0.92, y * 0.92) for x, y in crack]
    return [(I('#a259ff'), [turn(blade, k) for k in range(4)]), (I('#5b1fa8'), [turn(dark, k) for k in range(4)]), (I('#c99bff'), [turn(lit, k) for k in range(4)]), (I('#ffffff'), [crack])]


def emblem(key, color=None, k=0.80):
    """An emblem of the product, e.g. 'faction.LUMEN' or 'race.DRAGON'."""
    if key == 'faction.RIFT':
        return rift(k)
    global _js
    _js = _js or open(SRC, encoding='utf-8').read()
    at = _js.index(f"'{key}': Object.freeze(") if key.startswith('faction') else _js.index(f"'{key}': 'M", _js.index('TAXONOMY_MARKS = '))
    part = _js[at:at + 30000]
    if key.startswith('faction'):
        end = part.index(']) })'); part = part[:end]
        sets = [(re.search(r"color: '(#\w+)'", part)[1], re.search(r"scale: [\d.]+, d: '([^']+)'", part)[1])] + re.findall(r"fill: '(#\w+)', d: '([^']+)'", part)
    else:
        sets = [(color, re.match(r"'[\w.]+': '([^']+)'", part)[1])]
    tol = 5.0 if key == 'faction.RIFT' else 1.6
    shapes = [(c, [tidy(l, tol) for l in _loops(d)]) for c, d in sets]
    pts = [p for l in shapes[0][1] for p in l]; x0, x1 = min(p[0] for p in pts), max(p[0] for p in pts); y0, y1 = min(p[1] for p in pts), max(p[1] for p in pts)
    s_ = 2 / max(x1 - x0, y1 - y0); mx, my = (x0 + x1) / 2, (y0 + y1) / 2
    return [(kit.material('mark%d%s' % (round(k * 100), c), deep(c, k)), [[((x - mx) * s_, (my - y) * s_) for x, y in l] for l in loops]) for c, loops in shapes]


def band(pts, w, cap=False):
    """A thick line as one closed loop; w: one width or one per point."""
    p = [Vector((q[0], q[1])) for q in pts]; n = len(p); L, R = [], []
    for i in range(n):
        d = (p[min(n - 1, i + 1)] - p[max(0, i - 1)]).normalized(); v = Vector((-d.y, d.x)) * ((w[i] if isinstance(w, (list, tuple)) else w) / 2)
        L.append((p[i] + v)[:]); R.append((p[i] - v)[:])
    return L + R[::-1]


def curve(pts, n=10):
    return [(q.x, q.y) for q in smooth(pts, n, closed=False)]


def trophy():
    """The gold cup with its four-pointed star, wreathed by the net cable with a plug at each end."""
    I = {k: kit.material('mark_' + k, v) for k, v in INKS.items()}; out = []
    mir = lambda l: [(-x, y) for x, y in l]
    put = lambda m, *loops: [out.append((I[m], [l])) for l in loops]
    # Everything is laid once in the dark ink, a little larger, then in colour.
    cable = curve([(-1.22, 0.42), (-1.24, 0.10), (-1.10, -0.26), (-0.72, -0.56), (0, -0.70), (0.72, -0.56), (1.10, -0.26), (1.24, 0.10), (1.22, 0.42)], 12)
    side = curve([(0.60, 1.00), (0.585, 0.62), (0.47, 0.26), (0.26, 0.02), (0.12, -0.08)], 8)
    cup = side + mir(side)[::-1]
    handle = curve([(0.56, 0.80), (0.80, 0.92), (0.95, 0.72), (0.86, 0.44), (0.64, 0.24), (0.42, 0.14)], 8)
    foot_ = curve([(0.09, -0.12), (0.10, -0.28), (0.20, -0.44), (0.36, -0.54)], 6); stem = foot_ + mir(foot_)[::-1]
    base_ = [(-0.46, -0.56), (0.46, -0.56), (0.50, -0.98), (-0.50, -0.98)]
    plug = lambda s: [(s * 1.22 + x, y) for x, y in ((-0.17, 0.42), (0.17, 0.42), (0.17, 0.80), (-0.17, 0.80))]
    tip = lambda s: [(s * 1.22 + x, y) for x, y in ((-0.125, 0.78), (0.125, 0.78), (0.125, 1.06), (-0.125, 1.06))]
    fat = 0.052
    big = lambda l, d: [(x + d * math.copysign(1, x - sum(p[0] for p in l) / len(l)), y + d * math.copysign(1, y - sum(p[1] for p in l) / len(l))) for x, y in l]
    put('ink_n', big(cup, fat), band(handle, 0.135 + 2 * fat), mir(band(handle, 0.135 + 2 * fat)), big(base_, fat), big(stem, fat))
    put('gold_3', band(handle, 0.135), mir(band(handle, 0.135))); put('gold_1', band([(x - 0.015, y + 0.018) for x, y in handle], 0.085), mir(band([(x - 0.015, y + 0.018) for x, y in handle], 0.085)))
    put('gold_1', cup, stem); lit = side[:]
    put('gold_3', [(x, y) for x, y in side] + [(x * 0.66, y) for x, y in side[::-1]]); put('gold_2', [(-x * 0.86, y - 0.04) for x, y in side[:-6]] + [(-x * 0.62, y - 0.04) for x, y in side[:-6][::-1]])
    put('ink_n', [(-0.67, 0.93), (0.67, 0.93), (0.67, 1.10), (-0.67, 1.10)]); put('gold_2', [(-0.625, 0.965), (0.625, 0.965), (0.625, 1.065), (-0.625, 1.065)])
    put('ink_n', [(-0.21, -0.17), (0.21, -0.17), (0.21, 0.02), (-0.21, 0.02)]); put('gold_2', [(-0.165, -0.13), (0.165, -0.13), (0.165, -0.02), (-0.165, -0.02)])
    put('gold_3', base_); put('gold_1', [(-0.46, -0.56), (0.46, -0.56), (0.475, -0.72), (-0.475, -0.72)])
    star = lambda r, q: [(0.0 + (r if k % 2 == 0 else q) * math.sin(TAU * k / 8) * (0.80 if k % 4 == 2 else 1), 0.50 + (r if k % 2 == 0 else q) * math.cos(TAU * k / 8)) for k in range(8)]
    put('ink_n', star(0.42, 0.15)); put('ink_w', star(0.33, 0.105))
    put('ink_n', band(cable, 0.20 + 2 * fat)); put('cable_3', band(cable, 0.20)); put('cable_1', band([(x, y + 0.022) for x, y in cable], 0.135)); put('cable_2', band([(x, y + 0.048) for x, y in cable[14:-14]], 0.034))
    for s in (-1, 1):
        put('ink_n', big(tip(s), fat), big(plug(s), fat)); put('plug_w', tip(s)); put('cable_1', plug(s))
        for k in range(4):
            x = s * 1.22 - 0.081 + k * 0.054; put('gold_3', [(x - 0.013, 0.86), (x + 0.013, 0.86), (x + 0.013, 1.045), (x - 0.013, 1.045)])
        put('cable_2', [(s * 1.22 - 0.125, 0.48), (s * 1.22 - 0.075, 0.48), (s * 1.22 - 0.075, 0.74), (s * 1.22 - 0.125, 0.74)])
    return [(m, [[(x, y - 0.05) for x, y in l] for l in ls]) for m, ls in out]


def lay(b, shapes, place, step, outline=None, width=0.0, vary=0.0, cuts=()):
    """place(u, v, lift) -> local point. Each shape lies one step in front of the shape behind it."""
    lift = 0.0
    if outline is not None:
        for loop in shapes[0][1]:
            n = len(loop)
            for i in range(n):          # round joints: no spikes at sharp points
                a, c = Vector(loop[i]), Vector(loop[(i + 1) % n]); d = c - a
                if d.length < 1e-6:
                    continue
                v = Vector((-d.y, d.x)).normalized() * width; ang = math.atan2(v.y, v.x)
                pts = [a + Vector((math.cos(ang + math.pi * k / 6), math.sin(ang + math.pi * k / 6))) * width for k in range(7)] + [c + Vector((math.cos(ang + math.pi + math.pi * k / 6), math.sin(ang + math.pi + math.pi * k / 6))) * width for k in range(7)]
                _face(b, [[p[:] for p in pts]], place, lift, outline, vary, cuts)
        lift += step
    for m, loops in shapes:
        _face(b, loops, place, lift, m, vary, cuts); lift += step


def _groups(loops):
    """Each outer loop with the holes inside it. Loops side by side are filled one by one: filling them together loses facets."""
    depth = [sum(inside(*l[0], o) for o in loops if o is not l) for l in loops]
    return [[l] + [h for h, e in zip(loops, depth) if e == d + 1 and inside(*h[0], l)] for l, d in zip(loops, depth) if d % 2 == 0]


def _face(b, loops, place, lift, m, vary, cuts=()):
    for g in _groups(loops):
        _fill(b, g, place, lift, m, vary, cuts)


def _fill(b, loops, place, lift, m, vary, cuts=()):
    flat_ = [p for l in loops for p in l]
    tris = tessellate_polygon([[Vector((x, y, 0)) for x, y in l] for l in loops]); t = bmesh.new(); vs = [t.verts.new((x, y, 0)) for x, y in flat_]
    for i, j, k in tris:
        a, c, d = Vector(flat_[i]), Vector(flat_[j]), Vector(flat_[k]); s = (c - a).cross(d - a)
        if abs(s) < 1e-9:
            continue
        try:
            t.faces.new((vs[i], vs[j], vs[k]) if s > 0 else (vs[i], vs[k], vs[j]))
        except ValueError:
            pass
    for u in cuts:
        bmesh.ops.bisect_plane(t, geom=t.verts[:] + t.edges[:] + t.faces[:], plane_co=(u, 0, 0), plane_no=(1, 0, 0))
    for v in t.verts:
        v.co = place(v.co.x, v.co.y, lift)
    t.normal_update(); b.add(t, m, vary=vary)


def on_floor(F, shapes, x, y, z, half, outline=None, width=0.0):
    """Painted flat on the ground, true ground measures; `half` is half its height."""
    lay(F, shapes, lambda u, v, q: (x + u * half, y + v * half, z + q), 0.00035, outline, width / half if width else 0)


# What a cage trains (product rule: cageEffects.js) is what its sign shows. Colours: the product's own badge colours.
TONES = {'race.MECHANOID': '#dfe7f0', 'element.THUNDER': '#ffd23a', 'element.FIRE': '#ff5a3c', 'element.ICE': '#6fd0ff', 'element.SUN': '#ffb52e', 'element.MOON': '#b06cff',
         'race.DRAGON': '#ff8a3c', 'race.BEAST': '#e0a81e', 'race.AVIAN': '#8fdcff', 'race.SYLVAN': '#a0dc3c', 'race.AQUATIC': '#2f9fe0', 'race.ASTRAL': '#ffe25a', 'race.NETHER': '#a07cff'}


def seal(F, nx, ny, r, key, line='#fbf6e8', k=0.92, z=0.0540, tile=0.75, grout=None):
    """The sign of what this cage trains, printed straight on the floor tiles (Owner 2026-12-22: no disc round it):
    true ground measures, flat, and the joints of the diamond floor (half-diagonal `tile`) run on through it."""
    p = P(nx, ny); I = lambda n, c: kit.material(f'seal_{n}_{c[1:]}', c); mark = emblem(key, TONES.get(key), k); w = 0.034
    on_floor(F, mark, p.x, p.y, z, r, I('line', line), w)
    joints(F, [[(p.x + u * r, p.y + v * r) for u, v in l] for l in mark[0][1]], z + 0.0040, tile, I('joint', '#1b252e') if grout is None else grout, w * 0.9, 0.018)


def joints(F, loops, z, tile, mat, over=0.0, width=0.020):
    """The joints of the diamond floor (half-diagonal `tile`) run on over whatever is painted inside `loops`."""
    b = (88 / (16 * S52)) * tile / 7; step = 0.012; pts = [q for l in loops for q in l]; xs, ys = [q[0] for q in pts], [q[1] for q in pts]
    mid = Vector(((min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2)); R = math.hypot(max(xs) - min(xs), max(ys) - min(ys)) / 2 + 0.05
    hit = lambda q: sum(inside(q.x, q.y, l) for l in loops) % 2 == 1
    for s in (-1, 1):                                                     # x / tile + s y / b = 2 i
        n = Vector((1 / tile, s / b)); L = n.length; n /= L; c0 = n.dot(mid); d = Vector((-n.y, n.x))
        for i in range(math.floor((c0 - R) * L / 2), math.ceil((c0 + R) * L / 2) + 1):
            m = mid + n * (2 * i / L - c0); run = None
            for e in range(int(2 * R / step) + 2):
                u = -R + e * step
                if hit(m + d * u):
                    run = [run[0] if run else u, u]
                elif run:
                    if run[1] - run[0] > 0.03:
                        stroke(F, [(m + d * (run[0] - over))[:], (m + d * (run[1] + over))[:]], width, z, mat)
                    run = None


def banner(nx, ny, cloth, shapes, prop, h=2.35, size=0.24, w=0.80, drop=0.52, trim=None, M=None):
    """A flag on a pole with a mark on both sides; the cloth is one moving part."""
    b = kit.B; b.at(nx, ny)
    b.lathe(0, 0, 0, [(0, 0), (0.13, 0), (0.13, 0.05), (0.05, 0.08)], M['stone'], 14); b.cyl(0, 0, 0.05, 0.024, h, M['white'], 10); b.ball(0, 0, h + 0.09, 0.048, M['gold'], 10)
    kit.move(prop, 'flag', b.frame @ Vector((0, 0, h - 0.3)))
    fold = [0.03 + i * w / 12 for i in range(13)]; bend = [0.040 * math.sin(x * 7.5 + nx) * min(1, x / 0.3) for x in fold]; sag = lambda x: -0.10 * x
    wave = lambda x: float(np.interp(x, fold, bend))
    t = bmesh.new(); g = []
    for i in range(13):
        x = 0.03 + i * w / 12; g.append([t.verts.new((x, wave(x), h - j * drop / 5 + sag(x))) for j in range(6)])
    for a, c in zip(g, g[1:]):
        for j in range(5):
            t.faces.new((a[j], a[j + 1], c[j + 1], c[j]))
    t.normal_update(); b.add(t, cloth, vary=0)
    mx = 0.03 + w / 2
    for side in (1, -1):
        def place(u, v, q, s=side):
            x = mx + u * size
            return (x, wave(x) - s * (0.006 + q), h - drop / 2 + v * size + sag(x))
        lay(b, shapes, place, 0.0020, cuts=[(f - mx) / size for f in fold])
    kit.rest()
