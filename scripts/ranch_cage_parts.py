"""Batch 3 additions to ranch_cage_kit: outlines from hexes, outdoor ground, trees, wire mesh, lamps, court lines,
and a preview that is cut to the cage's own outline."""
import math
import os
import random

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

import ranch_cage_kit as kit
from ranch_cage_kit import *                                              # noqa: F401,F403

kit.AXES_OF_FURNITURE = True

S40, C40 = math.sin(math.radians(40)), math.cos(math.radians(40))
HEX = [(48, 0), (96, 24), (96, 88), (48, 112), (0, 88), (0, 24)]


def hex_outline(cells):
    """The outer loop of a group of hexes, given by their top-left corners."""
    edges = {}
    for ox, oy in cells:
        c = [(x + ox, y + oy) for x, y in HEX]
        for a, b in zip(c, c[1:] + c[:1]):
            if (b, a) in edges:
                del edges[(b, a)]
            else:
                edges[(a, b)] = 1
    nxt = {a: b for a, b in edges}
    start = min(nxt, key=lambda p: (p[1], p[0]))
    loop, p = [start], nxt[start]
    while p != start:
        loop.append(p); p = nxt[p]
    return loop


def palette(rows):
    """name: (colour, kind, colour2, scale, amount) with the tail optional."""
    out = {}
    for name, v in rows.items():
        v = (v,) if isinstance(v, str) else v
        out[name] = material(name, *v)
    return out


def G(nx, ny):
    p = P(nx, ny); return Vector((p.x, p.y))


def in_field(x, y):
    return inside(x, y, LOCAL_OUTLINE)


# ---- many small faces at once, each with its own colour ----------------------------------------------
def raw(b, verts, faces, mat, tints):
    """verts: [(x, y, z)], faces: [indices], tints: one (r, g, b) per face or per face corner."""
    me = bpy.data.meshes.new('raw'); me.from_pydata([tuple(v) for v in verts], [], faces)
    t = bmesh.new(); t.from_mesh(me); bpy.data.meshes.remove(me)
    part = t.faces.layers.int.new('part'); col = t.loops.layers.color.new('tint')
    t.loops.layers.uv.new('UVMap'); gr = t.loops.layers.uv.new('grain')
    for f, c in zip(t.faces, tints):
        f[part] = b.part; f.material_index = mat
        for k, lp in enumerate(f.loops):
            q = c[k] if isinstance(c[0], (tuple, list)) else c
            lp[col] = (*q, 1); lp[gr].uv = (lp.vert.co.x * 0.35, lp.vert.co.y * 3.2)
    t.transform(b.frame); t.normal_update()
    me = bpy.data.meshes.new('raw'); t.to_mesh(me); t.free(); b.bm.from_mesh(me); bpy.data.meshes.remove(me)


def blades(F, count, where, mat, h=0.055, w=0.016, z=0.03, tone=(0.80, 1.12), box=None, lean=0.9):
    """Grass blades over the field wherever `where(x, y)` holds (local units)."""
    x0, y0, x1, y1 = box or (0, -kit.FIELD_H / (16 * S52), kit.FIELD_W / 16, 0)
    vs, fs, ts = [], [], []
    tries = 0
    while len(fs) < count and tries < count * 12:
        tries += 1
        x, y = RNG.uniform(x0, x1), RNG.uniform(y0, y1)
        if not in_field(x, y) or not where(x, y):
            continue
        a = RNG.random() * TAU; L = h * RNG.uniform(0.6, 1.3); ww = w * RNG.uniform(0.7, 1.2)
        dx, dy = math.cos(a), math.sin(a)
        k = len(vs)
        vs += [(x - dy * ww, y + dx * ww, z), (x + dy * ww, y - dx * ww, z), (x + dx * L * lean, y + dy * L * lean, z + L)]
        n = RNG.uniform(*tone); warm = RNG.uniform(-0.05, 0.07)
        lo = (n * (0.80 + warm), n * 0.82, n * 0.74); hi = (min(1, n * (1.02 + warm)), min(1, n * 1.04), n * 0.86)
        fs.append((k, k + 1, k + 2)); ts.append((lo, lo, hi))
    if fs:
        keep, F.frame = F.frame, Matrix.Identity(4)
        raw(F, vs, fs, mat, ts); F.frame = keep


def pebbles(F, count, where, mat, r=(0.015, 0.04), z=0.03):
    keep, F.frame = F.frame, Matrix.Identity(4)
    n = 0
    for _ in range(count * 10):
        x, y = RNG.uniform(0, kit.FIELD_W / 16), RNG.uniform(-kit.FIELD_H / (16 * S52), 0)
        if in_field(x, y) and where(x, y):
            q = RNG.uniform(*r)
            F.ball(x, y, z, q, mat, 6, scale=(1, RNG.uniform(0.6, 1), 0.6), vary=0.18); n += 1
            if n >= count:
                break
    F.frame = keep


# ---- flat shapes on the floor --------------------------------------------------------------------------
def sheet(F, mat, z=0.03, margin=1.0, tint=None):
    """The ground everywhere: one plate over the whole field."""
    x1, y0 = kit.FIELD_W / 16, -kit.FIELD_H / (16 * S52)
    keep, F.frame = F.frame, Matrix.Identity(4)
    F.box(x1 / 2, y0 / 2, z - 0.06, (x1 + 2 * margin, -y0 + 2 * margin, 0.06), mat, bev=0, vary=0, tint=tint); F.frame = keep


def flat(F, poly, z, mat, tint=None, vary=0.0):
    t = bmesh.new(); vs = [t.verts.new((x, y, z)) for x, y in poly]; f = t.faces.new(vs); f.normal_update()
    if f.normal.z < 0:
        f.normal_flip()
    F.add(t, mat, vary=vary, tint=tint)


def stroke(F, pts, w, z, mat, closed=False, vary=0.0):
    """A painted line of constant width, mitred at the corners."""
    pts = [Vector((p[0], p[1])) for p in pts]; n = len(pts); L, R = [], []
    for i, p in enumerate(pts):
        a = pts[i - 1] if (i or closed) else None; b = pts[(i + 1) % n] if (i < n - 1 or closed) else None
        d0 = (p - a).normalized() if a is not None else None; d1 = (b - p).normalized() if b is not None else None
        d = ((d0 or d1) + (d1 or d0)).normalized(); nn = Vector((-d.y, d.x))
        ref = d1 or d0; k = 1 / max(0.35, nn.dot(Vector((-ref.y, ref.x))))
        L.append(p + nn * w / 2 * k); R.append(p - nn * w / 2 * k)
    vs = [(q.x, q.y, z) for q in L] + [(q.x, q.y, z) for q in R]
    fs = [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n if closed else n - 1)]
    t = bmesh.new(); bv = [t.verts.new(v) for v in vs]
    for f in fs:
        g = t.faces.new([bv[i] for i in f]); g.normal_update()
        if g.normal.z < 0:
            g.normal_flip()
    F.add(t, mat, vary=vary)


def arc(cx, cy, r, a0, a1, n=48, ry=None):
    ry = r if ry is None else ry
    return [(cx + r * math.cos(math.radians(a0 + (a1 - a0) * i / n)), cy + ry * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]


def rounded(x0, y0, x1, y1, r, n=20):
    """A rounded rectangle as a closed loop."""
    out = []
    for cx, cy, a in ((x1 - r, y1 - r, 0), (x0 + r, y1 - r, 90), (x0 + r, y0 + r, 180), (x1 - r, y0 + r, 270)):
        out += arc(cx, cy, r, a, a + 90, n)
    return out


def grow(loop, d):
    """A closed loop moved outward by d (inward when negative)."""
    p = [Vector((q[0], q[1])) for q in loop]; n = len(p)
    area = sum(p[i - 1].x * p[i].y - p[i].x * p[i - 1].y for i in range(n))
    s = 1 if area > 0 else -1; out = []
    for i in range(n):
        t = p[(i + 1) % n] - p[i - 1]
        t = t.normalized() if t.length > 1e-6 else Vector((1, 0))
        out.append((p[i].x + t.y * d * s, p[i].y - t.x * d * s))
    return out


def round_poly(points, r, n=10):
    """A closed polygon with every corner rounded by radius r (outward and inward corners alike)."""
    p = [Vector((q[0], q[1])) for q in points]; out = []
    for i, c in enumerate(p):
        a, b = (p[i - 1] - c).normalized(), (p[(i + 1) % len(p)] - c).normalized()
        half = math.acos(max(-1, min(1, a.dot(b)))) / 2; cut = r / math.tan(half)
        s, e = c + a * cut, c + b * cut; m = c + (a + b).normalized() * (r / math.sin(half))
        a0, a1 = math.atan2(s.y - m.y, s.x - m.x), math.atan2(e.y - m.y, e.x - m.x); d = (a1 - a0 + math.pi) % TAU - math.pi
        out += [(m.x + r * math.cos(a0 + d * k / n), m.y + r * math.sin(a0 + d * k / n)) for k in range(n + 1)]
    return out


def even(loop, step):
    """The closed loop again, with points at an even distance."""
    p = [Vector((q[0], q[1])) for q in loop]; L = [0.0]
    for i in range(len(p)):
        L.append(L[-1] + (p[(i + 1) % len(p)] - p[i]).length)
    n = max(3, round(L[-1] / step)); out, j = [], 0
    for k in range(n):
        d = L[-1] * k / n
        while L[j + 1] < d:
            j += 1
        out.append(p[j].lerp(p[(j + 1) % len(p)], (d - L[j]) / max(1e-9, L[j + 1] - L[j]))[:])
    return out


def edge_at(nx, ny, rot, inset):
    """Stand on the inside of an outer edge: local +X runs along it, -Y looks into the cage."""
    q = P(nx, ny) + Matrix.Rotation(rot, 4, 'Z') @ Vector((0, -inset, 0)); a, b = native(q); kit.B.at(a, b, rot)


def smooth(points, n=10, closed=True):
    """Catmull-Rom through the points."""
    p = [Vector((*q, 0)[:3]) if len(q) == 2 else Vector(q) for q in points]; m = len(p); out = []
    for i in range(m if closed else m - 1):
        a, b, c, d = (p[(i + k) % m] if closed else p[min(m - 1, max(0, i + k))] for k in (-1, 0, 1, 2))
        for j in range(n):
            t = j / n
            out.append(0.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    if not closed:
        out.append(p[-1])
    return out


def herringbone(F, mats, L=0.96, W=0.16, rot=math.pi / 4, z=0.0, thick=0.04, gap=0.006, bev=0.004):
    """A parquet of wooden blocks laid in a zigzag over the whole field."""
    keep = F.frame; c = P(kit.FIELD_W / 2, kit.FIELD_H / 2); F.frame = Matrix.Translation(c) @ Matrix.Rotation(rot, 4, 'Z'); R = 12
    for j in range(-int(R / L) - 1, int(R / L) + 2):
        for k in range(-int(R / W), int(R / W) + 1):
            for x, y, sx, sy in ((k * W + j * L + L / 2, k * W - j * L + W / 2, L, W), (k * W + j * L + L + W / 2, k * W - j * L + W - L / 2, W, L)):
                q = F.frame @ Vector((x, y, 0))
                if -0.5 < q.x < kit.FIELD_W / 16 + 0.5 and -kit.FIELD_H / (16 * S52) - 0.5 < q.y < 0.5:
                    F.box(x, y, z, (sx - gap, sy - gap, thick), mats[RNG.randrange(len(mats)) if hasattr(RNG, 'randrange') else int(RNG.uniform(0, len(mats) - 0.001))], bev=bev, vary=0.07)
    F.frame = keep


def tiles(F, x0, y0, nx, ny, s, pick, gap=0.008, thick=0.03, z=0.03, bev=0.006):
    """Square tiles in the current frame, lower left corner at (x0, y0)."""
    for i in range(nx):
        for j in range(ny):
            m, tint = pick(i, j)
            if m is not None:
                F.box(x0 + (i + 0.5) * s, y0 + (j + 0.5) * s, z, (s - gap, s - gap, thick), m, bev=bev, vary=0.05, tint=tint)


def curb(F, loop, w, h, mat, length=0.5, gap=0.012, z=0.0):
    """Stone edging along a closed loop, laid as single blocks."""
    p = [Vector((q[0], q[1])) for q in loop]; o = [Vector(q) for q in grow(loop, w)]
    n = len(p); acc, start = 0.0, 0
    for i in range(1, n + 1):
        acc += (p[i % n] - p[i - 1]).length
        if acc >= length or i == n:
            idx = [k % n for k in range(start, i + 1)]
            ring_ = [p[k] for k in idx] + [o[k] for k in reversed(idx)]
            c = sum(ring_, Vector((0, 0))) / len(ring_)
            F.prism([((q - c) * (1 - gap / max(0.05, (q - c).length)) + c)[:] for q in ring_], z, z + h, mat, bev=0.012, vary=0.12)
            start, acc = i, 0.0


# ---- wire, nets, tapering branches -----------------------------------------------------------------------
def taper(pts, rs, mat, seg=8, **kw):
    b = kit.B; pts = [Vector(p) for p in pts]; t, rings, s = bmesh.new(), [], None
    for i, p in enumerate(pts):
        d = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        # Carry the first ring's direction along: worked out anew for each ring it flips on an upright trunk and wrings it.
        s = (s - d * s.dot(d)) if s else d.cross(Vector((0, 0, 1)))
        if s.length < 1e-3:
            s = d.cross(Vector((0, 1, 0)))
        s.normalize(); u = s.cross(d).normalized()
        rings.append([t.verts.new(p + (s * math.cos(TAU * k / seg) + u * math.sin(TAU * k / seg)) * rs[i]) for k in range(seg)])
    for a, c in zip(rings, rings[1:]):
        for k in range(seg):
            j = (k + 1) % seg; t.faces.new((a[k], a[j], c[j], c[k]))
    t.faces.new(rings[0][::-1]); t.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(t, faces=t.faces); t.normal_update(); kw.setdefault('grain', 2); b.add(t, mat, **kw)


def wires(surface, nu, nv, r, mat, diagonal=True, steps=1, seg=3):
    """A lattice of thin wires on surface(u, v) -> point, u and v in 0..1."""
    b = kit.B
    def run(f, k):
        b.tube([f(i / k) for i in range(k + 1)], r, mat, seg, vary=0)
    if not diagonal:
        for i in range(nu + 1):
            run(lambda t, u=i / nu: surface(u, t), steps)
        for j in range(nv + 1):
            run(lambda t, v=j / nv: surface(t, v), steps)
        return
    # Diagonals of a nu x nv grid; each wire is cut at the panel's edges.
    for s in range(-nv + 1, nu):
        a, e = max(0, s), min(nu, s + nv)
        if e - a > 0:
            run(lambda t, s=s, a=a, e=e: surface((a + (e - a) * t) / nu, (a + (e - a) * t - s) / nv), steps * max(1, (e - a) // 4))
            run(lambda t, s=s, a=a, e=e: surface((a + (e - a) * t) / nu, 1 - (a + (e - a) * t - s) / nv), steps * max(1, (e - a) // 4))


def quad(p0, p1, p2, p3):
    a, b, c, d = map(Vector, (p0, p1, p2, p3))
    return lambda u, v: (a.lerp(b, u)).lerp(d.lerp(c, u), v)


def mesh_fence(M, nx, ny, rot, w, h, post='green_d', wire='wire', bays=2, z=0.0, rail=True):
    b = kit.B; b.at(nx, ny, rot, z)
    for i in range(bays + 1):
        x = (i / bays - 0.5) * w
        b.cyl(x, 0, 0, 0.034, h + 0.05, M[post], 10); b.ball(x, 0, h + 0.06, 0.044, M[post], 10)
        b.box(x, 0, 0, (0.15, 0.15, 0.03), M[post], bev=0.008)
    if rail:
        for zz in (0.07, h):
            b.tube([(-w / 2, 0, zz), (w / 2, 0, zz)], 0.020, M[post], 8)
    for i in range(bays):
        x0, x1 = (i / bays - 0.5) * w, ((i + 1) / bays - 0.5) * w
        wires(quad((x0, 0, 0.07), (x1, 0, 0.07), (x1, 0, h), (x0, 0, h)), max(2, round((x1 - x0) / 0.13)), max(2, round((h - 0.07) / 0.13)), 0.0065, M[wire])


# ---- plants ------------------------------------------------------------------------------------------------
def crown(M, lobes, count, size, leaf=('leaf_l', 'leaf', 'leaf_d'), core='leaf_d', flat_=0.82):
    b = kit.B
    for c, r in lobes:
        b.ball(*c, r * 0.70, M[core], 12, scale=(1, 1, flat_), tint=(0.66, 0.76, 0.62))
    total = sum(r * r for _, r in lobes)
    for (cx, cy, cz), r in lobes:
        num = max(16, int(count * 1.25 * r * r / total))
        for k in range(num):
            z = 1 - 2 * (k + 0.5) / num; a = k * 2.399 + cy; s = math.sqrt(max(0, 1 - z * z))
            n = Vector((math.cos(a) * s, math.sin(a) * s, z))
            if n.z < -0.70 or (n.y > 0.75 and n.z < 0.1):
                continue
            q = Vector((n.x, n.y, n.z * flat_)) * r * RNG.uniform(0.72, 0.98)
            p = Vector((cx, cy, cz)) + q
            if any((p - Vector(c2)).length < r2 * 0.70 for c2, r2 in lobes if c2 != (cx, cy, cz)):
                continue
            tang = n.cross(Vector((RNG.uniform(-1, 1), RNG.uniform(-1, 1), RNG.uniform(-0.4, 0.6)))).normalized()
            lit = 0.78 + 0.26 * max(0, n.z) + RNG.uniform(-0.04, 0.05)
            m = leaf[0] if n.z > 0.35 and k % 5 < 3 else leaf[1] if k % 3 else leaf[2]
            b.leaf(p, tang * 1.0 + n * 0.45, size * RNG.uniform(0.85, 1.25), size * 0.38, 0.7, M[m], seg=2, tint=(lit, lit, lit))


def tree(M, nx, ny, h=2.0, r=0.95, leaves=520, turn=0.0, leaf=('leaf_l', 'leaf', 'leaf_d'), size=0.24):
    """A broad-leaved tree: root flare, a forked trunk and a crown of several lobes."""
    b = kit.B; b.at(nx, ny, turn)
    taper([(0, 0, 0), (0.02, 0, 0.10), (0.03, 0.01, 0.45 * h), (-0.02, 0, 0.72 * h)], [0.20, 0.135, 0.105, 0.075], M['bark'], 10)
    for k in range(5):
        a = TAU * k / 5 + 0.4
        taper([(math.cos(a) * 0.08, math.sin(a) * 0.08, 0.14), (math.cos(a) * 0.19, math.sin(a) * 0.19, 0.035), (math.cos(a) * 0.30, math.sin(a) * 0.30, 0.0)], [0.07, 0.05, 0.02], M['bark'], 6)
    for a, u, L in ((0.5, 0.45, 0.62), (2.5, 0.52, 0.66), (4.3, 0.58, 0.55), (5.6, 0.40, 0.45)):
        taper([(0.02, 0, u * h), (math.cos(a) * L * 0.5 * r, math.sin(a) * L * 0.5 * r, (u + 0.18) * h), (math.cos(a) * L * r, math.sin(a) * L * r, (u + 0.32) * h)], [0.06, 0.042, 0.02], M['bark'], 7)
    lobes = [((0, 0, h + 0.10 * r), 0.74 * r), ((0.52 * r, -0.10 * r, h - 0.24 * r), 0.52 * r), ((-0.54 * r, -0.06 * r, h - 0.20 * r), 0.54 * r),
             ((0.06 * r, -0.46 * r, h - 0.30 * r), 0.50 * r), ((0.0, 0.42 * r, h - 0.10 * r), 0.50 * r), ((0.26 * r, 0.05 * r, h + 0.48 * r), 0.44 * r)]
    crown(M, lobes, leaves, size, leaf)


def bush(M, nx, ny, r=0.36, leaves=150, flowers=None, turn=0.0, size=0.15):
    b = kit.B; b.at(nx, ny, turn)
    lobes = [((0, 0, r * 0.62), r * 0.80), ((r * 0.72, -r * 0.08, r * 0.42), r * 0.56), ((-r * 0.74, 0, r * 0.45), r * 0.60), ((r * 0.10, -r * 0.55, r * 0.34), r * 0.50)]
    crown(M, lobes, leaves, size)
    if flowers:
        for k in range(16):
            (cx, cy, cz), q = lobes[k % 4]; a = k * 2.399; z = 0.25 + 0.6 * ((k * 0.618) % 1); s = math.sqrt(1 - z * z)
            if math.sin(a) > 0.6:
                continue
            blossom(M, cx + math.cos(a) * s * q, cy + math.sin(a) * s * q, cz + z * q * 0.85, 0.042, flowers)


def blossom(M, x, y, z, r, petal, heart='flower_y'):
    b = kit.B
    for k in range(5):
        a = TAU * k / 5
        b.ball(x + math.cos(a) * r * 0.75, y + math.sin(a) * r * 0.62, z + math.sin(a) * r * 0.45, r * 0.62, M[petal], 6, scale=(1, 0.9, 0.55), vary=0.08)
    b.ball(x, y - r * 0.2, z + r * 0.28, r * 0.42, M[heart], 6, vary=0)


def tuft(M, nx, ny, r=0.16, n=13, mat='grass_b', h=0.26):
    b = kit.B; b.at(nx, ny)
    for k in range(n):
        a = k * 2.399; q = r * math.sqrt(k / n) * 0.55
        b.leaf((math.cos(a) * q, math.sin(a) * q, 0.0), (math.cos(a) * 0.45, math.sin(a) * 0.45, 1), h * RNG.uniform(0.7, 1.15), 0.016, 0.9, M[mat], fold=0.2, seg=3)


def flowers(M, nx, ny, spread=0.4, n=7, petals=('flower_w', 'flower_p', 'flower_o'), h=0.20):
    b = kit.B; b.at(nx, ny)
    for k in range(n):
        a = k * 2.399; q = spread * math.sqrt((k + 0.3) / n); x, y = math.cos(a) * q, math.sin(a) * q * 0.8; hh = h * RNG.uniform(0.7, 1.2)
        b.tube([(x, y, 0), (x + 0.012, y, hh * 0.6), (x, y - 0.01, hh)], 0.007, M['grass_b'], 4)
        b.leaf((x, y, 0.02), (math.cos(a * 2), math.sin(a * 2), 0.9), hh * 0.7, 0.022, 0.8, M['grass_b'], seg=2)
        b.leaf((x, y, 0.02), (-math.cos(a * 2), -math.sin(a * 2), 0.8), hh * 0.6, 0.020, 0.8, M['grass_b'], seg=2)
        blossom(M, x, y - 0.01, hh + 0.01, 0.046, petals[k % len(petals)])


def rock(M, x, y, r, mat='rock', z=0.0, squash=0.62, seed=0, seg=9):
    """An angular boulder in the current frame."""
    b = kit.B; t = bmesh.new(); bmesh.ops.create_icosphere(t, subdivisions=2, radius=r)
    for v in t.verts:
        k = 1 + 0.17 * math.sin(v.co.x * 7 / r + seed * 1.7) * math.cos(v.co.y * 5 / r + seed) + 0.10 * math.sin(v.co.z * 9 / r + seed * 2.1)
        v.co *= k; v.co.z *= squash
        if v.co.z < -r * 0.15:
            v.co.z = -r * 0.15
    t.normal_update(); b.add(t, M[mat], Matrix.Translation((x, y, z + r * 0.12)) @ Matrix.Rotation(seed * 1.3, 4, 'Z'), vary=0.08)


# ---- lamps -------------------------------------------------------------------------------------------------
def floodlight(M, nx, ny, h=2.9, heads=(3, 2), rot=0.0, pool=3.0, post='steel', dx=0, dy=14):
    """A sports-ground light on its pole; the lamps are lit faces."""
    b = kit.B; b.at(nx, ny, rot)
    b.box(0, 0, 0, (0.30, 0.30, 0.07), M[post], bev=0.02); b.cyl(0, 0, 0.06, 0.055, h - 0.1, M[post], 12, r2=0.038)
    for a in range(4):
        b.box(math.cos(TAU * a / 4 + 0.785) * 0.085, math.sin(TAU * a / 4 + 0.785) * 0.085, 0.07, (0.03, 0.03, 0.05), M['chrome'], bev=0.006)
    b.box(0.0, -0.045, 0.75, (0.10, 0.05, 0.16), M['grey'], bev=0.01)
    w, d = heads; tilt = math.radians(-32); base = b.frame.copy()
    b.frame = base @ Matrix.Translation((0, 0, h)) @ Matrix.Rotation(tilt, 4, 'X')
    b.box(0, 0.04, -0.03, (w * 0.25 + 0.06, 0.04, 0.05), M[post], bev=0.01); b.box(0, 0.04, d * 0.22 - 0.02, (w * 0.25 + 0.06, 0.04, 0.05), M[post], bev=0.01)
    for i in range(w):
        for j in range(d):
            x, z = (i - (w - 1) / 2) * 0.25, 0.10 + j * 0.23
            b.box(x, 0, z - 0.10, (0.225, 0.12, 0.205), M['steel'], bev=0.03, seg=2)
            b.part = GLOW; b.box(x, -0.066, z - 0.08, (0.175, 0.012, 0.160), M['lamp'], bev=0.004, vary=0); b.part = STATIC
    b.frame = base
    light(nx + dx, ny + dy, pool, '#ffe9bd', 0.95, h, 0)                    # what it lights on the ground ...
    light(nx, ny, 0.4, '#ffe9bd', 0.95, h + 0.1 + (d - 1) * 0.115, 0.7 + 0.2 * max(w, d))   # ... and the shine around the lamps themselves


BASE = dict(
    soil=('#8a6a45', 'speckle', '#b08d62', 6), grass=('#6f9f3c', 'speckle', '#9cc257', 3.2, 0.14), blade='#86b846', grass_b=('#6fa53a', 'leaf', '#a8cf5a', 5),
    stone=('#c9c3b4', 'speckle', '#8f897c', 8), stone2=('#b5ad9d', 'speckle', '#857e71', 8), rock=('#9d9a90', 'speckle', '#c4c1b5', 5),
    steel=('#3a4452', 'metal', None, 7), chrome=('#c3ccd6', 'metal', None, 9), grey='#c3cbd1', white='#f4f3ee', black='#262b33', dark='#2b323d',
    green_d='#2e6b57', wire=('#b9c4c4', 'metal'), net=('#fbf6e6', 'plain'), line=('#f6efdc', 'worn', '#d5cfbd', 11),
    wood=('#c08a55', 'wood', None, 5), wood2=('#b27b48', 'wood', None, 5), bark=('#7d5a3d', 'wood', None, 4),
    leaf=('#5a9a3c', 'leaf', '#8fc552', 4), leaf_l=('#83bb47', 'leaf', '#b9dc6c', 4), leaf_d=('#3c7a38', 'leaf', '#5f9f46', 4),
    flower_w='#fff7ea', flower_p='#f58fb0', flower_o='#f7a44a', flower_y='#f9d64c', flower_b='#7fa8f0',
    towel=('#f4f1ea', 'fabric', None, 7), blue='#3b74b8', orange='#ee7d35', coral='#dc6a4c', teal='#2f9a94', mustard='#e8ad3a', red='#c93a32', navy='#34517e', bottle='#69c7e8',
    brass=('#dcae55', 'metal', None, 6), gold=('#e9b949', 'metal', None, 6), lamp=('#ffe6a8', 'glow'), red_l=('#ff6a4d', 'glow'), screen=('#bff3ff', 'glow'), green_l=('#8ff2a0', 'glow'), cyan_l=('#7df0ff', 'glow'), amber_l=('#ffb84a', 'glow'))


# ---- light that runs along the floor like data in a glass fibre (Owner 2026-12-22) ---------------------------------------------
FLOWS = []


def round_path(pts, r=0.30, n=8):
    """The path with soft bends: a fibre is never kinked."""
    p = [Vector(q[:2]) for q in pts]; out = [p[0]]
    for a, b, c in zip(p, p[1:], p[2:]):
        u, v = (a - b), (c - b); d = min(r, u.length * 0.45, v.length * 0.45); s, e = b + u.normalized() * d, b + v.normalized() * d
        out += [s.lerp(b, i / n).lerp(b.lerp(e, i / n), i / n) for i in range(n + 1)]
    return out + [p[-1]]


def turned(v):
    """A point of the cage in the game model's own axes (x right, y up, z towards the camera's side)."""
    q = Matrix.Rotation(math.radians(45), 4, 'Z') @ Vector(v); return q.x, q.z, -q.y


def rise(kind, spot, h, r0, r1, color, strength, rate, seed):
    """One source of gas (0), low haze (1) or bubbles (2) for the game: thirteen numbers."""
    kit.VAPOUR.extend([kind, *turned(spot), h, r0, r1, strength, rate, seed, *kit.lin(color)])


def fibre(F, M, pts, hue, dark, case, phase=0.0, gap=1.70, w=0.19, z=0.0535):
    """A glass fibre in a slot: a dark channel, a dim core, sockets at both ends. The light itself runs in the direction of `pts` (see draw_flows)."""
    path = round_path(pts); core = kit.material(f'fibre_{dark[1:]}', dark, 'glow'); hair = kit.material(f'fibre_{hue[1:]}_h', hue, 'glow')
    stroke(F, path, w, z, M[case]); stroke(F, path, w * 0.50, z + 0.0010, core); stroke(F, path, w * 0.07, z + 0.0016, hair)
    for e in (path[0], path[-1]):
        F.lathe(e.x, e.y, 0.05, [(w * 0.76, 0), (w * 0.76, 0.0062), (0, 0.0062)], M[case], 26, vary=0); F.lathe(e.x, e.y, 0.0564, [(w * 0.46, 0), (0, 0.0005)], core, 22, vary=0); F.lathe(e.x, e.y, 0.0572, [(w * 0.24, 0), (0, 0.0004)], hair, 18, vary=0)
    FLOWS.append(dict(path=path, hue=hue, dark=dark, phase=phase, gap=gap, w=w))
    kit.FLOW.extend([len(path), w, phase, gap, *kit.lin(hue)])
    for q in path:
        x, _, y = turned((q.x, q.y, 0)); kit.FLOW.extend([x, y])


def _tone(a, b, t):
    v = [round(int(a[i:i + 2], 16) * (1 - t) + int(b[i:i + 2], 16) * t) for i in (1, 3, 5)]; return '#%02x%02x%02x' % tuple(v)


def draw_flows(time, speed=1.7):
    """The running lights at one moment: a white head with a long tail that fades into the core."""
    b = Build()
    for k, f in enumerate(FLOWS):
        path = f['path']; cum = [0.0]
        for p, q in zip(path, path[1:]):
            cum.append(cum[-1] + (q - p).length)
        end = cum[-1]; tail = 0.95; steps = 24; count = max(1, round((end + tail) / f['gap'])); gap = (end + tail) / count      # the tail runs out at the end

        def at(s):
            i = next((j for j in range(1, len(cum)) if cum[j] >= s), len(cum) - 1); return path[i - 1].lerp(path[i], (s - cum[i - 1]) / max(1e-6, cum[i] - cum[i - 1]))

        def tone(n, c, e):
            i = kit.material(f'flow_{n}_{c[1:]}', c, 'glow'); m = kit.MATS[i]; next(q for q in m.node_tree.nodes if q.type == 'BSDF_PRINCIPLED').inputs['Emission Strength'].default_value = e; return i
        for j in range(count):
            head = ((j + f['phase'] + time * round(speed * 4 / gap) / 4) % count) * gap               # whole gaps in four seconds: the loop has no seam
            for i in range(steps):
                s0, s1 = head - tail * (1 - i / steps), head - tail * (1 - (i + 1) / steps); t = (i + 1) / steps
                s0, s1 = max(0.0, s0), min(end, s1)
                if s1 - s0 < 0.004:
                    continue
                mid = [q for q, c in zip(path, cum) if s0 < c < s1]; c = _tone(f['dark'], f['hue'], min(1, t * 1.25)) if t < 0.8 else _tone(f['hue'], '#ffffff', (t - 0.8) * 4)
                stroke(b, [at(s0)] + mid + [at(s1)], f['w'] * (0.20 + 0.36 * t), 0.0590 + 0.00008 * i, tone(i, c, 0.25 + 0.75 * t))
            if head > end:
                continue
            p = at(head); b.lathe(p.x, p.y, 0.0612, [(f['w'] * 0.42, 0), (0, 0.0004)], tone('h', _tone(f['hue'], '#ffffff', 0.45), 0.8), 18, vary=0); b.lathe(p.x, p.y, 0.0618, [(f['w'] * 0.26, 0), (0, 0.0004)], tone('w', '#ffffff', 1.0), 16, vary=0)
    return to_object(b.bm, 'flows')


GAS = {}


def vapour(name, color, k, soft=1.4, shine=0.22):
    """Gas or steam: see-through, thin at its edges, no shadow of its own (Owner 2026-12-22: never solid lumps)."""
    i = kit.material(name, color); GAS[i] = (color, k); nt = kit.MATS[i].node_tree; n = nt.nodes; b = next(q for q in n if q.type == 'BSDF_PRINCIPLED')
    if b.inputs['Alpha'].links:
        return i
    face, ray = n.new('ShaderNodeLayerWeight'), n.new('ShaderNodeLightPath'); face.inputs[0].default_value = 0.5

    def calc(op, x, y):
        m = n.new('ShaderNodeMath'); m.operation = op
        for s, v in zip(m.inputs, (x, y)):
            if isinstance(v, (int, float)):
                s.default_value = v
            else:
                nt.links.new(v, s)
        return m.outputs[0]
    a = calc('MULTIPLY', calc('POWER', calc('SUBTRACT', 1.0, face.outputs['Facing']), soft), k)
    nt.links.new(calc('MULTIPLY', a, calc('SUBTRACT', 1.0, ray.outputs['Is Shadow Ray'])), b.inputs['Alpha'])
    nt.links.new(b.inputs['Base Color'].links[0].from_socket, b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = shine
    return i


def plume(tones, x, y, z, h, r0, r1, seed, prop, kind='puff', n=8, sway=0.09):
    """One rising wisp: it widens, drifts and thins out as it climbs. One moving part. tones: from dense to faint."""
    B = kit.B; q = random.Random(seed); ph = q.uniform(0, 6.28); lean = q.uniform(-0.12, 0.12)
    if kit.EXPORT:
        color, k = GAS[tones[0]]; rise(1 if kind == 'haze' else 0, B.frame @ Vector((x, y, z)), h, r0, r1, color, k, 0.10 if kind == 'haze' else 0.26 / max(0.5, h), q.random()); return
    kit.move(prop, kind, B.frame @ Vector((x, y, z)))
    for i in range(n):
        t = i / (n - 1); r = r0 + (r1 - r0) * t ** 0.8
        B.ball(x + lean * t + sway * math.sin(ph + t * 4.4) * (0.3 + t), y + q.uniform(-0.03, 0.03), z + h * t, r, tones[min(len(tones) - 1, int(t * len(tones)))], 22, scale=(1.15, 0.9, 1.0), vary=0)
    kit.rest()


def spot(prop, at, w, h, color):
    """Something a partner can look into although nothing of it moves: where its middle is and how big."""
    kit.SPOTS[prop] = [*turned(at), w, h] + [int(color[i:i + 2], 16) / 255 for i in (1, 3, 5)]


def bubbles(prop, z0, balls, mat, color):
    """Bubbles behind glass: (x, y, z above z0, radius, height of the liquid). In the game each one rises for itself."""
    B = kit.B
    if kit.EXPORT:
        for x, y, z, r, h in balls:
            rise(2, B.frame @ Vector((x, y, z0 + 0.03)), h, r, r * 1.25, color, 0.85, 0.16 + 0.10 * ((z * 7.3) % 1), (z / max(0.01, h)) % 1)
        return
    kit.move(prop, 'bubbles', B.frame @ Vector((0, 0, z0)))
    for x, y, z, r, h in balls:
        B.ball(x, y, z0 + z, r, mat, 8, vary=0)
    kit.rest()


def base(**more):
    return palette({**BASE, **more})


SEGS = {'0': 'abcdef', '1': 'bc', '2': 'abged', '3': 'abgcd', '4': 'fgbc', '5': 'afgcd', '6': 'afgedc', '7': 'abc', '8': 'abcdefg', '9': 'abcdfg'}


def digits(text, x, y, z, a=0.055, t=0.020, gap=0.19, mat=None):
    """Seven-segment figures facing the player (local -Y), z at mid height."""
    b = kit.B; x0 = x - gap * (len(text) - 1) / 2
    for i, ch in enumerate(text):
        q = x0 + i * gap; h = a * 1.36
        if ch == ':':
            for dz in (-a, a):
                b.box(q, y, z + dz - t / 2, (t, 0.012, t), mat, bev=0, vary=0)
            continue
        pos = dict(a=(0, 2 * h), g=(0, 0), d=(0, -2 * h), f=(-a, h), b=(a, h), e=(-a, -h), c=(a, -h))
        for c in SEGS[ch]:
            dx, dz = pos[c]; hor = c in 'agd'
            b.box(q + dx, y, z + dz - (t / 2 if hor else h - 0.012), ((2 * a - t * 0.7, 0.012, t) if hor else (t, 0.012, 2 * h - 0.024)), mat, bev=0, vary=0)


# ---- preview ------------------------------------------------------------------------------------------------
def stand(M, mx, my, rot, x0, x1, colours, rows=3, boards=True, front=None):
    """Poured steps with single seats, a rail behind and lit boards in front, on the inside of an outer edge.
    `front` = the ends of the lowest row when it leaves room to walk past."""
    B = kit.B
    edge_at(mx, my, rot, 0.10); dep = 0.36
    front = front or (x0, x1)
    for r in range(rows):
        y = -dep * (rows - r - 0.5) ; z = 0.14 + 0.21 * r; a, b = (x0, x1) if r else front; w = b - a; c = (a + b) / 2
        B.box(c, y, 0, (w, dep + 0.01, z), M['concrete' if r % 2 else 'concrete2'], bev=0.012, vary=0.03)
        B.box(c, y - dep / 2 + 0.03, z, (w, 0.05, 0.012), M['mustard'], bev=0.003, vary=0)
        m = int((w - 0.16) / 0.245)
        for k in range(m):
            x = c + (k - (m - 1) / 2) * 0.245
            if k == m // 2 and m % 2:
                B.box(x, y - 0.06, z - 0.10, (0.23, dep * 0.5, 0.106), M['concrete2'], bev=0.01); continue
            col = M[colours[(k // 2 + r) % len(colours)]]
            B.box(x, y - 0.01, z + 0.055, (0.205, 0.17, 0.034), col, bev=0.012, vary=0.05); B.box(x, y + 0.095, z + 0.065, (0.205, 0.032, 0.19), col, rot=(math.radians(-10), 0, 0), bev=0.012, vary=0.05)
            B.box(x, y + 0.02, z, (0.05, 0.10, 0.06), M['steel'], bev=0)
    w = x1 - x0; c = (x0 + x1) / 2
    B.box(c, 0.02, 0, (w + 0.10, 0.07, 1.02), M['concrete2'], bev=0.015)
    B.tube([(x0 - 0.02, 0.02, 1.02), (x0 - 0.02, 0.02, 1.20), (x1 + 0.02, 0.02, 1.20), (x1 + 0.02, 0.02, 1.02)], 0.018, M['chrome'], 6)
    for s, whole, low in ((-1, x0, front[0]), (1, x1, front[1])):
        for x, y0, y1 in ((whole + s * 0.03, -dep * rows, 0.0),) if whole == low else ((whole + s * 0.03, -dep * (rows - 1), 0.0), (low + s * 0.03, -dep * rows, -dep * (rows - 1))):
            B.prism([(x - 0.03, y0), (x + 0.03, y0), (x + 0.03, y1), (x - 0.03, y1)], 0, 0.30, M['concrete2'])
    yb_ = -dep * rows - 0.10
    if not boards:
        return
    B.box(c, yb_, 0.0, (w + 0.10, 0.07, 0.30), M['dark'], bev=0.014)
    kit.B.part = GLOW
    p = max(1, round(w / 0.62))
    for k in range(p):
        B.box(c + (k - (p - 1) / 2) * w / p, yb_ - 0.036, 0.045, (w / p - 0.03, 0.010, 0.21), M[('cyan_l', 'amber_l', 'red_l', 'green_l')[(k + int(mx / 24)) % 4]], bev=0, vary=0)
    kit.B.part = STATIC


def show(args, F, S, headroom=2.4, ppu=112):
    """The ranch camera's view with everything outside the outline cut away. S holds the outer wall."""
    scene = bpy.context.scene
    floor, props, wall = (to_object(x.bm, n) for x, n in ((F, 'floor-detail'), (kit.B, 'props-all'), (S, 'wall')))
    lit, part = {}, props.data.attributes['part'].data                      # lamps, signs and screens shine as in the game (emission 0.35)
    for f in props.data.polygons:
        v = part[f.index].value
        if v == kit.GLOW or v >= kit.MOVE and kit.MOVES[v - kit.MOVE]['kind'] in kit.LIT:
            i = f.material_index
            if i not in lit:
                m = props.data.materials[i].copy(); e = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'); props.data.materials.append(m); lit[i] = len(props.data.materials) - 1
                m.node_tree.links.new(e.inputs['Base Color'].links[0].from_socket, e.inputs['Emission Color']); e.inputs['Emission Strength'].default_value = 0.35
            f.material_index = lit[i]
    bm = bmesh.new(); hi, lo = ([bm.verts.new(P(x, y, z)) for x, y in OUTLINE] for z in (0.045, -0.004)); bm.faces.new(hi)
    for i in range(len(hi)):
        bm.faces.new((hi[i - 1], hi[i], lo[i], lo[i - 1]))
    bmesh.ops.triangulate(bm, faces=bm.faces[:]); plate = to_object(bm, 'plate')
    tri = lambda o: sum(len(p.vertices) - 2 for p in o.data.polygons)
    print('CAGE_TRIS props', tri(props), 'floor detail', tri(floor), 'materials', len(MATS))
    walk_hits(props, args.repo, args.definition)
    world = bpy.data.worlds.new('w'); world.use_nodes = True; scene.world = world; sky = world.node_tree.nodes['Background']
    sky.inputs[0].default_value = (0.55, 0.60, 0.78, 1); sky.inputs[1].default_value = 0.75
    scene.render.engine = 'CYCLES'
    try:
        prefs = bpy.context.preferences.addons['cycles'].preferences; prefs.compute_device_type = 'OPTIX'; prefs.get_devices()
        for dv in prefs.devices:
            dv.use = dv.type == 'OPTIX'
        scene.cycles.device = 'GPU'
    except Exception as exc:
        print('GPU unavailable', exc)
    scene.cycles.transparent_max_bounces = 64; scene.cycles.use_denoising = True; scene.cycles.use_auto_tile = True; scene.cycles.tile_size = 512
    sun = bpy.data.lights.new('sun', 'SUN'); sun.energy = 3.4; sun.color = (1.0, 0.93, 0.80); sun.angle = math.radians(3)
    so = bpy.data.objects.new('sun', sun); scene.collection.objects.link(so)
    so.rotation_euler = Vector((-15, -8, 35)).normalized().to_track_quat('Z', 'Y').to_euler()
    bpy.context.view_layer.update()
    w = kit.FIELD_W / 16 + 1.0; depth = kit.FIELD_H / (16 * S52) * S40; h = depth + headroom * C40 + 0.6
    d = Vector((C40 / math.sqrt(2), -C40 / math.sqrt(2), S40))
    up = Vector((-S40 / math.sqrt(2), S40 / math.sqrt(2), C40))
    target = kit.root.matrix_world @ P(kit.FIELD_W / 2, kit.FIELD_H / 2, 0) + up * (headroom * C40 - 0.2) / 2
    k = min(200.0, (3200 if w > 23 else 2300) / w)
    rx, ry = round(w * k), round(h * k)
    scene.camera = camera('view', target + d * 60, (-d).to_track_quat('-Z', 'Y').to_euler(), max(w, h))
    scene.render.resolution_x, scene.render.resolution_y, scene.render.resolution_percentage = rx, ry, 100
    scene.render.film_transparent = True; scene.view_settings.view_transform = 'Standard'
    scene.render.image_settings.file_format = 'PNG'; scene.render.image_settings.color_mode = 'RGBA'

    def shot(name, samples, **vis):
        for o in (floor, props, wall, plate):
            o.hide_render = not vis.get(o.name, False)
        scene.cycles.samples = samples
        path = os.path.join(args.out, f'_{args.cage}_{name}.png'); scene.render.filepath = path; bpy.ops.render.render(write_still=True)
        img = bpy.data.images.load(path); a = np.empty(rx * ry * 4, np.float32); img.pixels.foreach_get(a); bpy.data.images.remove(img); os.remove(path)
        return a.reshape(ry, rx, 4)
    if args.film:
        return film(args, scene, floor, props, wall, plate, rx, ry)
    if FLOWS:
        draw_flows(0.35)
    full = shot('a', args.samples, **{'floor-detail': True, 'props-all': True, 'wall': True})
    if FLOWS:
        bpy.data.objects['flows'].hide_render = True
    mask = shot('b', 8, **{'plate': True, 'props-all': True})[..., 3:4]
    rest_ = shot('c', 16, **{'props-all': True, 'wall': True, 'plate': True})
    under = rest_.copy(); a = under[..., 3:4] * (1 - mask)
    rgb = full[..., :3] * mask + under[..., :3] * a
    alpha = np.clip(mask + a, 0, 1)
    out = np.concatenate([rgb / np.maximum(alpha, 1e-4), alpha], -1).astype(np.float32)
    img = bpy.data.images.new('preview', rx, ry, alpha=True); img.pixels.foreach_set(out.ravel())
    img.filepath_raw = os.path.join(args.out, f'{args.cage}_preview.png'); img.file_format = 'PNG'; img.save()
    if args.blend:
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(args.out, f'{args.cage}.blend'))
    print('CAGE_DONE', args.cage, rx, ry)


def film(args, scene, floor, props, wall_, plate, rx, ry, seconds=4, fps=15, width=1000):
    """A short loop of the cage with its parts moving, to judge the motion before it is built in the game."""
    q = min(1.0, width / rx); scene.render.resolution_percentage = 100; scene.render.resolution_x, scene.render.resolution_y = (int(v * q) // 2 * 2 for v in (rx, ry)); rx, ry = scene.render.resolution_x, scene.render.resolution_y
    scene.render.use_persistent_data = True; parts = []
    for i, m in enumerate(kit.MOVES):                                       # every moving part becomes an object of its own
        bm = bmesh.new(); bm.from_mesh(props.data); pl = bm.faces.layers.int['part']; bmesh.ops.delete(bm, geom=[f for f in bm.faces if f[pl] != kit.MOVE + i], context='FACES'); bm.transform(m['frame'].inverted())
        me = bpy.data.meshes.new(m['prop']); bm.to_mesh(me); bm.free()
        for mat in props.data.materials:
            me.materials.append(mat)
        o = bpy.data.objects.new(m['prop'], me); scene.collection.objects.link(o); o.parent = kit.root; o.matrix_local = m['frame']; parts.append((o, m))
    bm = bmesh.new(); bm.from_mesh(props.data); pl = bm.faces.layers.int['part']; bmesh.ops.delete(bm, geom=[f for f in bm.faces if f[pl] >= kit.MOVE], context='FACES'); bm.to_mesh(props.data); bm.free()
    q_ = random.Random(5); n = seconds * fps; T = Matrix.Translation; R = Matrix.Rotation; folder = os.path.join(args.out, f'film_{args.cage}'); os.makedirs(folder, exist_ok=True)

    def pose(k):
        t = k / n; s = math.sin
        for i, (o, m) in enumerate(parts):
            ph = i * 1.7; kind = m['kind']; a = Matrix.Identity(4); w = TAU * t
            if kind == 'wheel':
                a = R(-math.radians(240) * t, 4, 'Y')
            elif kind == 'fan':
                a = R(-TAU * 2 * t, 4, m['extras'].get('axis', 'z').upper())
            elif kind == 'holo':
                a = T((0, 0, 0.05 * s(w))) @ R(0.62 * s(w), 4, 'Z')
            elif kind == 'arc':
                o.hide_render = q_.random() < 0.12; a = Matrix.Diagonal((q_.choice((-1, 1)), 1, q_.choice((-1, 1)) * q_.uniform(0.7, 1.25), 1))
            elif kind in ('puff', 'steam', 'haze'):
                a = T((0.05 * s(w + ph), 0, 0.05 * s(w * 2 + ph))) @ Matrix.Diagonal((1 + 0.10 * s(w + ph * 2), 1, 1 + 0.14 * s(w * 2 + ph), 1))
            elif kind == 'float':
                a = T((0.02 * s(w + ph), 0, 0.018 * s(w * 2 + ph))) @ R(0.10 * s(w + ph), 4, 'Z')
            elif kind == 'pad':
                a = T((0, 0, 0.004 * s(w * 2)))
            o.matrix_local = m['frame'] @ a

    def shot(name, samples, path=None, **vis):
        for o in (floor, props, wall_, plate):
            o.hide_render = not vis.get(o.name, False)
        scene.cycles.samples = samples; path = os.path.join(args.out, f'_{args.cage}_{name}.png'); scene.render.filepath = path; bpy.ops.render.render(write_still=True)
        img = bpy.data.images.load(path); a = np.empty(rx * ry * 4, np.float32); img.pixels.foreach_get(a); bpy.data.images.remove(img); os.remove(path); return a.reshape(ry, rx, 4)
    pose(0); rest_ = shot('fc', 16, **{'props-all': True, 'wall': True, 'plate': True}); bg = np.array([0.055, 0.065, 0.10], np.float32)
    lights = []; q_.seed(5)                                                # all pictures first, then all masks: Cycles keeps the scene between two frames
    for k in range(n):
        pose(k); o = draw_flows(k / fps) if FLOWS else None
        lights.append((shot('fa', 24, **{'floor-detail': True, 'props-all': True, 'wall': True}) * 255).clip(0, 255).astype(np.uint8))
        if o:
            me = o.data; bpy.data.objects.remove(o); bpy.data.meshes.remove(me)
    q_.seed(5); mask = None; still = not any(m['kind'] in ('arc', 'wheel', 'puff', 'steam', 'holo') for _, m in parts)
    for k in range(n):
        pose(k); full = lights[k].astype(np.float32) / 255
        if mask is None or not still:
            mask = shot('fb', 6, **{'plate': True, 'props-all': True})[..., 3:4]
        a = rest_[..., 3:4] * (1 - mask); rgb = full[..., :3] * mask + rest_[..., :3] * a + bg * (1 - np.clip(mask + a, 0, 1))
        img = bpy.data.images.new('f', rx, ry, alpha=False); img.pixels.foreach_set(np.concatenate([rgb, np.ones_like(mask)], -1).astype(np.float32).ravel()); img.filepath_raw = os.path.join(folder, f'{k:03d}.png'); img.file_format = 'PNG'; img.save(); bpy.data.images.remove(img)
    print('CAGE_FILM', args.cage, n, rx, ry)


def wall(trim, panel, base):
    """The outer wall into its own builder, so the preview can cut the ground without cutting the wall."""
    if kit.EXPORT:
        skirt(trim, panel, base); return None
    S = Build(); keep, kit.B = kit.B, S; skirt(trim, panel, base); kit.B = keep
    return S
