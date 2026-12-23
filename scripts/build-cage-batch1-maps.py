"""Ranch cage batch 1 (Owner 2026-12-22): the waiting room and the small gym, modelled in full.

Original art, built here from primitives; no scan, download or traced picture is used. Each run
builds one cage from nothing, bakes its two textures (floor, props) and writes the GLB the ranch
loads, so a later change is a rerun and never a hand edit.

  blender -b --factory-startup --python scripts/build-cage-batch1-maps.py -- \
      --field cm34|cm28 --out DIR [--preview] [--samples 48] [--no-bake]

Space: the field's own native pixels (8 px walk tiles) with height in world units, as in
build-royal-cage-maps.py. The root is turned 45 degrees, so local +X is screen right, local -Y is
toward the camera, and the export lands in the ranch's XZ plane.

Nodes the ranch reads (glTF extras -> userData.cageProp):
  bag        the hanging bag; its origin is the hook, so a rotation there is a swing
  glow       lamp, sign and screen faces; brighter at night
  cageLights on the props' parent: [x, z, radius, strength, height, halo, r, g, b] per lamp, flat
  cageWater  on the same node: [x, height, z] of the dispenser's bottle
  *-rim-joint-e#  one edging strip per outer edge, hidden where two cages of one kind meet
"""
import argparse
import math
import os
import random
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
ap = argparse.ArgumentParser()
ap.add_argument('--field', choices=['cm34', 'cm28'], required=True)
ap.add_argument('--out', required=True)
ap.add_argument('--preview', action='store_true')
ap.add_argument('--no-bake', action='store_true')
ap.add_argument('--samples', type=int, default=48)
ap.add_argument('--atlas', type=int, default=1024)
ap.add_argument('--logo-turn', type=float, default=0.0)
ap.add_argument('--logo-wide', type=float, default=7.0)
ap.add_argument('--ground', type=int, default=1024)
args = ap.parse_args(argv)
os.makedirs(args.out, exist_ok=True)

GYM = args.field == 'cm34'
FIELD = f'field_{args.field}_01'
S52 = math.sin(math.radians(52))
TAU = math.tau
RNG = random.Random(20261222 if GYM else 20261223)
FIELD_W, FIELD_H = (96, 112) if GYM else (240, 200)
EDGE = math.atan2(24 / (16 * S52), 3)            # the slope of a hexagon's upper edges on the ground


def P(nx, ny, z=0.0):
    return Vector((nx / 16, -ny / (16 * S52), z))


def native(v):
    return (v.x * 16, -v.y * 16 * S52)


# ---- the outline: one hexagon, or the waiting room's four -------------------------------------------
if GYM:
    OUTLINE = [(48, 0), (96, 24), (96, 88), (48, 112), (0, 88), (0, 24)]
else:
    OUTLINE = [(48, 0), (96, 24), (144, 0), (192, 24), (192, 88), (240, 112), (240, 176), (192, 200), (144, 176),
               (96, 200), (48, 176), (48, 112), (0, 88), (0, 24)]

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
root = bpy.data.objects.new(FIELD, None)
scene.collection.objects.link(root)
root.rotation_euler = (0, 0, math.radians(45))


# ---- materials: flat colour plus painted-in surface detail (grain, speckle, wear) --------------------
def lin(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return [(v / 12.92) if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in c]


MATS, MAT_INDEX = [], {}


def material(name, color, kind='plain', color2=None, scale=6.0, amount=0.12):
    """kind: plain | speckle | wood | leather | metal | fabric | leaf | worn | glow."""
    if name in MAT_INDEX:
        return MAT_INDEX[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    n = nt.nodes
    bsdf = n['Principled BSDF']
    bsdf.inputs['Roughness'].default_value = 0.7
    base = n.new('ShaderNodeRGB'); base.outputs[0].default_value = (*lin(color), 1)
    out = base.outputs[0]
    geo = n.new('ShaderNodeNewGeometry')
    tex = n.new('ShaderNodeTexCoord')

    def mix(a, b, fac, blend='MIX'):
        x = n.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = blend
        nt.links.new(a, x.inputs[6])
        if isinstance(b, (tuple, list)):
            x.inputs[7].default_value = (*b, 1)
        else:
            nt.links.new(b, x.inputs[7])
        if isinstance(fac, (int, float)):
            x.inputs[0].default_value = fac
        else:
            nt.links.new(fac, x.inputs[0])
        return x.outputs[2]

    def ramp(src, lo, hi):
        r = n.new('ShaderNodeMapRange'); r.clamp = True
        r.inputs[1].default_value, r.inputs[2].default_value = lo, hi
        nt.links.new(src, r.inputs[0])
        return r.outputs[0]

    def noise(sc, detail=3.0, stretch=None, rough=0.55):
        t = n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = sc
        t.inputs['Detail'].default_value = detail; t.inputs['Roughness'].default_value = rough
        vec = tex.outputs['Object']
        if stretch:
            mp = n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = stretch
            nt.links.new(vec, mp.inputs[0]); vec = mp.outputs[0]
        nt.links.new(vec, t.inputs['Vector'])
        return t.outputs[0]

    dark = tuple(v * (1 - amount * 2.2) for v in lin(color))
    light = tuple(min(1, v * (1 + amount * 1.6) + amount * 0.06) for v in lin(color))
    if kind == 'speckle':
        out = mix(out, lin(color2 or '#ffffff'), ramp(noise(scale * 3.6, 1.0), 0.61, 0.66))
        out = mix(out, dark, ramp(noise(scale * 4.3, 1.0, rough=0.4), 0.60, 0.66))
        out = mix(out, dark, ramp(noise(scale * 0.35, 5.0), 0.44, 0.72))
    elif kind == 'wood':
        uvn = n.new('ShaderNodeUVMap'); uvn.uv_map = 'grain'
        w = n.new('ShaderNodeTexNoise'); w.inputs['Scale'].default_value = scale
        w.inputs['Detail'].default_value = 5; w.inputs['Distortion'].default_value = 0.8
        nt.links.new(uvn.outputs[0], w.inputs['Vector'])
        out = mix(out, dark, ramp(w.outputs[0], 0.48, 0.66))
        out = mix(out, light, ramp(w.outputs[0], 0.46, 0.30))
    elif kind == 'leather':
        v = n.new('ShaderNodeTexVoronoi'); v.inputs['Scale'].default_value = scale * 5
        nt.links.new(tex.outputs['Object'], v.inputs['Vector'])
        out = mix(out, dark, ramp(v.outputs[0], 0.35, 0.85))
        out = mix(out, light, ramp(noise(scale * 0.5, 4), 0.52, 0.74))
    elif kind == 'metal':
        out = mix(out, light, ramp(noise(scale, 2, (1, 1, 14)), 0.5, 0.75))
        out = mix(out, dark, ramp(noise(scale * 0.4, 4), 0.5, 0.8))
    elif kind == 'fabric':
        w = n.new('ShaderNodeTexWave'); w.inputs['Scale'].default_value = scale * 4
        w.inputs['Distortion'].default_value = 1.2
        nt.links.new(tex.outputs['Object'], w.inputs['Vector'])
        out = mix(out, dark, ramp(w.outputs[1], 0.45, 1.0))
        out = mix(out, light, ramp(noise(scale * 0.6, 3), 0.5, 0.75))
    elif kind == 'leaf':
        out = mix(out, lin(color2 or '#b9d96a'), ramp(noise(scale * 0.55, 2), 0.42, 0.66))
    elif kind == 'worn':
        out = mix(out, lin(color2 or '#8a93a0'), ramp(noise(scale, 6, rough=0.7), 0.54, 0.62))
    elif kind == 'plain':
        out = mix(out, dark, ramp(noise(scale * 0.4, 4), 0.46, 0.8))
    # Edges that stick out catch the light; hollows collect dirt.
    if kind not in ('glow', 'leaf'):
        out = mix(out, light, ramp(geo.outputs['Pointiness'], 0.515, 0.60))
        out = mix(out, dark, ramp(geo.outputs['Pointiness'], 0.485, 0.42))
    tint = n.new('ShaderNodeVertexColor'); tint.layer_name = 'tint'
    out = mix(out, tint.outputs[0], 1.0, 'MULTIPLY')
    nt.links.new(out, bsdf.inputs['Base Color'])
    if kind == 'glow':
        nt.links.new(out, bsdf.inputs['Emission Color']); bsdf.inputs['Emission Strength'].default_value = 0.0
    MAT_INDEX[name] = len(MATS)
    MATS.append(m)
    return MAT_INDEX[name]


# ---- a mesh builder with a frame stack ---------------------------------------------------------------
STATIC, BAG, GLOW, HELD, RIM = 0, 1, 2, 3, 10          # HELD: only keeps a place on the texture sheet, never shown


class Build:
    def __init__(self):
        self.bm = bmesh.new()
        self._layers(self.bm)
        self.frame = Matrix.Identity(4)
        self.part = STATIC

    @staticmethod
    def _layers(bm):
        bm.faces.layers.int.new('part')
        bm.loops.layers.color.new('tint')
        bm.loops.layers.uv.new('UVMap')
        bm.loops.layers.uv.new('grain')

    def at(self, nx, ny, rot=0.0, z=0.0):
        self.frame = Matrix.Translation(P(nx, ny, z)) @ Matrix.Rotation(rot, 4, 'Z')
        return self

    def add(self, t, mat, local=Matrix.Identity(4), tint=None, vary=0.05, grain=None):
        """Merge the temporary bmesh `t`, placed by `local` inside the current frame."""
        part = t.faces.layers.int.get('part') or t.faces.layers.int.new('part')
        col = t.loops.layers.color.get('tint') or t.loops.layers.color.new('tint')
        uv = t.loops.layers.uv.get('UVMap') or t.loops.layers.uv.new('UVMap')
        gr = t.loops.layers.uv.get('grain') or t.loops.layers.uv.new('grain')
        k = 1 - vary * RNG.random() * 2 + vary * 0.6
        c = tuple(min(1, max(0, v * k)) for v in (tint or (1, 1, 1))) + (1,)
        ox, oy = RNG.random() * 40, RNG.random() * 40
        axis = grain if grain is not None else 0
        others = [i for i in range(3) if i != axis]
        for f in t.faces:
            f[part] = self.part
            if mat is not None:
                f.material_index = mat
            nrm = f.normal
            cross = others[0] if abs(nrm[others[1]]) >= abs(nrm[others[0]]) else others[1]
            for lp in f.loops:
                lp[col] = c
                co = lp.vert.co
                lp[uv].uv = (0, 0)
                lp[gr].uv = (co[axis] * 0.35 + ox, co[cross] * 3.2 + oy)
        t.transform(self.frame @ local)
        if (self.frame @ local).determinant() < 0:
            bmesh.ops.reverse_faces(t, faces=t.faces)
        me = bpy.data.meshes.new('t'); t.to_mesh(me); t.free()
        self.bm.from_mesh(me)
        bpy.data.meshes.remove(me)

    # -- primitives; every z is the bottom unless it says centre --
    def box(self, x, y, z, size, mat, rot=(0, 0, 0), bev=0.015, seg=1, **kw):
        t = bmesh.new()
        bmesh.ops.create_cube(t, size=1)
        t.transform(Matrix.Diagonal((*size, 1)))
        if bev:
            bmesh.ops.bevel(t, geom=t.edges[:], offset=min(bev, min(size) * 0.45), segments=seg, affect='EDGES', profile=0.6)
        t.normal_update()
        r = rot if isinstance(rot, (tuple, list)) else (0, 0, rot)
        from mathutils import Euler
        kw.setdefault('grain', max(range(3), key=lambda i: size[i]))
        self.add(t, mat, Matrix.Translation((x, y, z + size[2] / 2)) @ Euler(r).to_matrix().to_4x4(), **kw)

    def lathe(self, x, y, z, profile, mat, seg=20, tilt=(0, 0, 0), scale=(1, 1, 1), **kw):
        """profile: [(radius, height)...] from bottom to top; a zero radius closes the end."""
        t = bmesh.new(); rings = []
        for r, h in profile:
            if r < 1e-5:
                rings.append([t.verts.new((0, 0, h))])
            else:
                rings.append([t.verts.new((r * math.cos(TAU * i / seg), r * math.sin(TAU * i / seg), h)) for i in range(seg)])
        for a, b in zip(rings, rings[1:]):
            for i in range(seg):
                j = (i + 1) % seg
                if len(a) == 1 and len(b) == 1:
                    continue
                if len(a) == 1:
                    t.faces.new((a[0], b[j], b[i]))
                elif len(b) == 1:
                    t.faces.new((a[i], a[j], b[0]))
                else:
                    t.faces.new((a[i], a[j], b[j], b[i]))
        t.normal_update()
        from mathutils import Euler
        kw.setdefault('grain', 2)
        self.add(t, mat, Matrix.Translation((x, y, z)) @ Euler(tilt).to_matrix().to_4x4() @ Matrix.Diagonal((*scale, 1)), **kw)

    def cyl(self, x, y, z, r, h, mat, seg=16, r2=None, bev=0.0, **kw):
        r2 = r if r2 is None else r2
        b = min(bev, h * 0.45, r * 0.6)
        pro = [(0, 0), (r - b, 0), (r, b), (r2, h - b), (r2 - b, h), (0, h)] if b else [(0, 0), (r, 0), (r2, h), (0, h)]
        self.lathe(x, y, z, pro, mat, seg, **kw)

    def ball(self, x, y, z, r, mat, seg=14, scale=(1, 1, 1), **kw):
        """z is the centre."""
        rings = max(5, seg // 2)
        pro = [(r * math.sin(math.pi * i / rings), -r * math.cos(math.pi * i / rings)) for i in range(rings + 1)]
        pro[0], pro[-1] = (0, -r), (0, r)
        self.lathe(x, y, z, pro, mat, seg, scale=scale, **kw)

    def tube(self, pts, r, mat, seg=8, closed=False, **kw):
        """A round bar along a polyline, in the current frame."""
        pts = [Vector(p) for p in pts]
        n, t, rings = len(pts), bmesh.new(), []
        up = Vector((0, 0, 1))
        for i, p in enumerate(pts):
            a = pts[i - 1] if (i or closed) else p
            b = pts[(i + 1) % n] if (i < n - 1 or closed) else p
            d = (b - a).normalized()
            s = d.cross(up)
            if s.length < 1e-3:
                s = d.cross(Vector((0, 1, 0)))
            s.normalize(); u = s.cross(d).normalized()
            rings.append([t.verts.new(p + (s * math.cos(TAU * k / seg) + u * math.sin(TAU * k / seg)) * r) for k in range(seg)])
        for i in range(n if closed else n - 1):
            a, b = rings[i], rings[(i + 1) % n]
            for k in range(seg):
                j = (k + 1) % seg
                t.faces.new((a[k], a[j], b[j], b[k]))
        if not closed:
            t.faces.new(rings[0][::-1]); t.faces.new(rings[-1])
        bmesh.ops.recalc_face_normals(t, faces=t.faces)
        t.normal_update()
        self.add(t, mat, **kw)

    def ring(self, x, y, z, R, r, mat, axis='z', seg=24, rseg=8, scale=(1, 1), **kw):
        pts = []
        for i in range(seg):
            c, s = math.cos(TAU * i / seg) * R * scale[0], math.sin(TAU * i / seg) * R * scale[1]
            pts.append({'z': (x + c, y + s, z), 'y': (x + c, y, z + s), 'x': (x, y + c, z + s)}[axis])
        self.tube(pts, r, mat, rseg, closed=True, **kw)

    def prism(self, poly, z0, z1, mat, bev=0.0, **kw):
        t = bmesh.new()
        lo = [t.verts.new((x, y, z0)) for x, y in poly]; hi = [t.verts.new((x, y, z1)) for x, y in poly]
        t.faces.new(lo[::-1]); t.faces.new(hi)
        for i in range(len(poly)):
            j = (i + 1) % len(poly)
            t.faces.new((lo[i], lo[j], hi[j], hi[i]))
        bmesh.ops.recalc_face_normals(t, faces=t.faces)
        if bev:
            bmesh.ops.bevel(t, geom=[e for e in t.edges if e.verts[0].co.z > (z0 + z1) / 2 and e.verts[1].co.z > (z0 + z1) / 2],
                            offset=bev, segments=1, affect='EDGES')
        t.normal_update()
        self.add(t, mat, **kw)

    def leaf(self, base, direction, length, width, droop, mat, fold=0.25, seg=4, **kw):
        """A bent, folded leaf drawn from both sides."""
        t = bmesh.new()
        d = Vector(direction).normalized(); side = d.cross(Vector((0, 0, 1)))
        if side.length < 1e-3:
            side = Vector((1, 0, 0))
        side.normalize()
        rows, p = [], Vector(base)
        for i in range(seg + 1):
            u = i / seg
            w = width * math.sin(math.pi * min(0.97, 0.12 + u * 0.88)) ** 0.8
            up = side.cross(d).normalized()
            rows.append((t.verts.new(p - side * w + up * w * fold), t.verts.new(p), t.verts.new(p + side * w + up * w * fold)))
            d = (d + Vector((0, 0, -droop / seg))).normalized()
            p = p + d * (length / seg)
        for a, b in zip(rows, rows[1:]):
            t.faces.new((a[0], a[1], b[1], b[0])); t.faces.new((a[1], a[2], b[2], b[1]))
        t.normal_update()
        up = sum((f.normal for f in t.faces), Vector())
        if up.z < 0:
            bmesh.ops.reverse_faces(t, faces=t.faces)
        self.add(t, mat, vary=0.10, **kw)


B = Build()
SEW = Build()                       # stitches added later: they borrow a colour from the sheet and take no place on it


# ---- floors: real tiles and boards, drawn from above into one texture --------------------------------
def inside(x, y, poly):
    hit = False
    for i in range(len(poly)):
        (x0, y0), (x1, y1) = poly[i - 1], poly[i]
        if (y0 > y) != (y1 > y) and x < (x1 - x0) * (y - y0) / (y1 - y0) + x0:
            hit = not hit
    return hit


LOCAL_OUTLINE = [(P(x, y).x, P(x, y).y) for x, y in OUTLINE]


def offset_outline(d):
    """The outline moved inward by d world units."""
    pts = [Vector(p) for p in LOCAL_OUTLINE]
    n, lines, out = len(pts), [], []
    for i in range(n):
        a, b = pts[i], pts[(i + 1) % n]
        t = (b - a).normalized(); nrm = Vector((-t.y, t.x))
        mid = (a + b) / 2 + nrm * 0.02
        if not inside(mid.x, mid.y, LOCAL_OUTLINE):
            nrm = -nrm
        lines.append((a + nrm * d, t))
    for i in range(n):
        (p1, t1), (p2, t2) = lines[i - 1], lines[i]
        s = ((p2.x - p1.x) * t2.y - (p2.y - p1.y) * t2.x) / (t1.x * t2.y - t1.y * t2.x)
        out.append(p1 + t1 * s)
    return out


def border_boards(F, width, rows, length, mats, gap=0.012, thick=0.058):
    """Boards that follow the outline, mitred at every corner."""
    n = len(LOCAL_OUTLINE)
    for r in range(rows):
        o0, o1 = offset_outline(width * r / rows), offset_outline(width * (r + 1) / rows)
        for e in range(n):
            a, b, c, d = o0[e], o0[(e + 1) % n], o1[(e + 1) % n], o1[e]
            count = max(1, round((b - a).length / length))
            cut = [0] + [min(0.98, max(0.02, (k + (0.5 if r % 2 else 0) + RNG.uniform(-0.12, 0.12)) / count)) for k in range(1, count)] + [1]
            for u0, u1 in zip(cut, cut[1:]):
                if u1 <= u0:
                    continue
                q = [a.lerp(b, u0), a.lerp(b, u1), d.lerp(c, u1), d.lerp(c, u0)]
                mid = sum(q, Vector((0, 0))) / 4
                q = [p + (mid - p).normalized() * gap for p in q]
                t = bmesh.new()
                lo = [t.verts.new((p.x, p.y, 0)) for p in q]; hi = [t.verts.new((p.x, p.y, thick)) for p in q]
                t.faces.new(hi)
                for i in range(4):
                    t.faces.new((lo[i], lo[(i + 1) % 4], hi[(i + 1) % 4], hi[i]))
                bmesh.ops.recalc_face_normals(t, faces=t.faces)
                bmesh.ops.bevel(t, geom=[x for x in t.edges if all(v.co.z > thick / 2 for v in x.verts)], offset=0.012, segments=1, affect='EDGES')
                t.normal_update()
                ang = math.atan2((b - a).y, (b - a).x)
                t.transform(Matrix.Rotation(-ang, 4, 'Z'))
                F.add(t, mats[RNG.randrange(len(mats))], Matrix.Rotation(ang, 4, 'Z'), vary=0.10, grain=0)


def floor_tiles(F, a, b, inner, pick, gap=0.014, thick=0.05, bev=0.014):
    """Diamond tiles with half-diagonals a (across) and b (deep), over the polygon `inner`."""
    poly = [(p.x, p.y) for p in inner]
    span = int(24 / min(a, b)) + 2
    for i in range(-span, span):
        for j in range(-span, span):
            q = [((i + u - j - v) * a, (i + u + j + v) * b) for u, v in ((0, 0), (1, 0), (1, 1), (0, 1))]
            mid = (sum(p[0] for p in q) / 4, sum(p[1] for p in q) / 4)
            # Tiles run on under the border boards, which lie a little higher.
            if not any(inside(*p, poly) for p in q) and not inside(*mid, poly):
                continue
            cx, cy = sum(p[0] for p in q) / len(q), sum(p[1] for p in q) / len(q)
            shrunk = []
            for x, y in q:
                d = Vector((cx - x, cy - y)); L = d.length
                if L < gap * 3:
                    continue
                d = d / L * gap * 1.4
                shrunk.append((x + d.x, y + d.y))
            if len(shrunk) < 3:
                continue
            mat, tint = pick(i, j, cx, cy)
            t = bmesh.new()
            hi = [t.verts.new((x, y, thick)) for x, y in shrunk]; lo = [t.verts.new((x, y, 0)) for x, y in shrunk]
            try:
                t.faces.new(hi)
                for k in range(len(hi)):
                    m = (k + 1) % len(hi)
                    t.faces.new((lo[k], lo[m], hi[m], hi[k]))
            except ValueError:
                t.free(); continue
            bmesh.ops.recalc_face_normals(t, faces=t.faces)
            bmesh.ops.bevel(t, geom=[x for x in t.edges if all(v.co.z > thick / 2 for v in x.verts)], offset=bev, segments=1, affect='EDGES')
            t.normal_update()
            F.add(t, mat, vary=0.07, tint=tint)


def disc_ring(F, cx, cy, r0, r1, z, mat, seg=72, **kw):
    t = bmesh.new()
    a = [t.verts.new((cx + r0 * math.cos(TAU * i / seg), cy + r0 * math.sin(TAU * i / seg), z)) for i in range(seg)] if r0 > 0 else None
    b = [t.verts.new((cx + r1 * math.cos(TAU * i / seg), cy + r1 * math.sin(TAU * i / seg), z)) for i in range(seg)]
    if a:
        for i in range(seg):
            t.faces.new((a[i], b[i], b[(i + 1) % seg], a[(i + 1) % seg]))
    else:
        t.faces.new(b)
    t.normal_update()
    for f in t.faces:
        if f.normal.z < 0:
            f.normal_flip()
    F.add(t, mat, vary=0.0, **kw)


LIGHTS = []
WATER = []           # where a drink makes the water bubble: native x, y and height


def light(nx, ny, r, color, k=1.0, h=0.0, halo=0.0):
    """A floor pool of radius r and, when halo > 0, a soft glow round the lamp at height h."""
    LIGHTS.append(dict(n=(nx, ny), r=r, color=color, k=k, h=h, halo=halo))


# ======================================================================================================
# The small gym
# ======================================================================================================
def gym_materials():
    return dict(
        slate=material('rubber-slate', '#56616f', 'speckle', '#8d9aa8', 6), clay=material('rubber-clay', '#c4714a', 'speckle', '#e3a37d', 6),
        kerb=material('rubber-kerb', '#353d49', 'speckle', '#5b6675', 6), grout=material('grout', '#262c35', 'plain'), line=material('floor-line', '#d8cfba', 'worn', '#8f8a80', 9),
        steel=material('steel-dark', '#3a424f', 'metal', scale=7), chrome=material('chrome', '#b9c3cf', 'metal', scale=9),
        yellow=material('safety-yellow', '#efb32f', 'plain'), black=material('black-rubber', '#262b33', 'plain'),
        red=material('bag-leather', '#c7362f', 'leather', scale=7, amount=0.16), redd=material('bag-leather-dark', '#8e2422', 'leather', scale=7),
        cream=material('bag-band', '#f3e7cf', 'leather', scale=7), stitch=material('stitch', '#ffe2ae', 'plain'),
        tape=material('tape', '#8b929c', 'fabric', scale=6), teal=material('locker-teal', '#2f9a94', 'plain'),
        mustard=material('locker-mustard', '#e0a63a', 'plain'), coral=material('locker-coral', '#d96650', 'plain'),
        navy=material('locker-navy', '#3b5f9c', 'plain'), mat_a=material('mat-red', '#cf4238', 'leather', scale=5, amount=0.08),
        mat_b=material('mat-red-light', '#e2604f', 'leather', scale=5, amount=0.08), wood=material('wood', '#b98352', 'wood', scale=5),
        towel=material('towel', '#f4f1ea', 'fabric', scale=7), towel_b=material('towel-blue', '#6fb1d8', 'fabric', scale=7),
        bag_n=material('duffel', '#33507d', 'fabric', scale=6), gold=material('trophy', '#f0bf4a', 'metal', scale=6),
        chalk=material('chalk', '#fbfaf5', 'plain'), ply=material('plywood', '#d6aa72', 'wood', scale=5),
        bottle=material('bottle', '#69c7e8', 'plain'), green=material('ball-green', '#5fae57', 'leather', scale=6),
        neon=material('neon-orange', '#ff9a3c', 'glow'), neon_b=material('neon-cyan', '#7df0ff', 'glow'), lamp=material('lamp-warm', '#ffdf9a', 'glow'))


BAG_NATIVE, BAG_HOOK = (52, 40), 2.04


def grout(F, mat):
    x0, x1 = -1, FIELD_W / 16 + 1; y0, y1 = -FIELD_H / (16 * S52) - 1, 1
    F.box((x0 + x1) / 2, (y0 + y1) / 2, -0.05, (x1 - x0, y1 - y0, 0.075), mat, bev=0, vary=0)


def gym_floor(F, M):
    # The checker's step divides the hexagon grid, so two small gyms side by side continue one floor.
    grout(F, M['grout'])
    outer = offset_outline(-0.8)
    floor_tiles(F, 0.5, (88 / (16 * S52)) / 14, outer, lambda i, j, x, y: (M['clay'] if (i + j) % 2 else M['slate'], None), gap=0.011)
    # The striking circle under the bag, its foot marks, and a start line in front of the mat.
    c = P(*BAG_NATIVE)
    disc_ring(F, c.x, c.y, 1.38, 1.44, 0.0515, M['line'])
    for sx in (-1, 1):
        for sy in (-1, 1):
            F.frame = Matrix.Translation((c.x + sx * 1.06, c.y - 0.12 + sy * 0.15, 0)) @ Matrix.Rotation(math.radians(90 - sx * 8), 4, 'Z')
            F.box(0, 0, 0.0495, (0.13, 0.27, 0.003), M['line'], bev=0)
    F.frame = Matrix.Identity(4)


def gym_bag(M):
    """A free-standing frame and the bag; the bag is its own part, so it can swing."""
    B.at(*BAG_NATIVE)
    back, side = 0.80, 0.66
    for s in (-1, 1):
        B.box(s * side, back / 2 - 0.12, 0.02, (0.11, back + 0.46, 0.075), M['steel'], bev=0.02)
        for y in (-0.30, back + 0.10):
            B.box(s * side, y, 0.0, (0.15, 0.12, 0.10), M['yellow'], bev=0.02)
        B.box(s * side, back, 0.09, (0.10, 0.10, 2.06), M['steel'], bev=0.018)
        B.box(s * side, back - 0.055, 0.50, (0.115, 0.02, 0.10), M['yellow'], bev=0.004)
        # Foot gusset and its bolts.
        B.prism([(s * side - 0.02, back - 0.05), (s * side + 0.02, back - 0.05), (s * side + 0.02, back - 0.34), (s * side - 0.02, back - 0.34)], 0.09, 0.15, M['steel'])
        B.tube([(s * side, back - 0.36, 0.11), (s * side, back - 0.03, 0.52)], 0.028, M['steel'], 6)
        for z in (0.17, 0.30):
            B.cyl(s * side, back - 0.05, z, 0.018, 0.014, M['chrome'], 6, tilt=(math.pi / 2, 0, 0))
        # Weight plates hold the frame down.
        for k, (m, r) in enumerate(((M['navy'], 0.27), (M['mustard'], 0.23), (M['coral'], 0.17))):
            B.cyl(s * (side - 0.062 - k * 0.062), back + 0.02, 0.30, r, 0.055, m, 22, bev=0.014, tilt=(0, -s * math.pi / 2, 0))
            B.cyl(s * (side - 0.115 - k * 0.062), back + 0.02, 0.30, 0.052, 0.012, M['chrome'], 12, tilt=(0, -s * math.pi / 2, 0))
        B.tube([(s * side, back + 0.02, 0.30), (s * (side - 0.33), back + 0.02, 0.30)], 0.024, M['chrome'], 8)
        # Knee braces to the top beam.
        B.tube([(s * side, back, 1.72), (s * (side - 0.36), back, 2.14)], 0.03, M['steel'], 6)
    B.box(0, back, 2.12, (side * 2 + 0.14, 0.12, 0.11), M['steel'], bev=0.02)
    B.box(0, back, 0.03, (side * 2, 0.09, 0.06), M['steel'], bev=0.015)
    B.box(0, back / 2 - 0.02, 2.135, (0.10, back + 0.14, 0.09), M['steel'], bev=0.02)
    B.box(0, -0.10, 2.125, (0.13, 0.08, 0.11), M['yellow'], bev=0.02)
    B.tube([(0, back - 0.02, 1.74), (0, 0.26, 2.14)], 0.03, M['steel'], 6)
    B.cyl(0, 0, 2.06, 0.05, 0.075, M['chrome'], 12, bev=0.01)
    # ---- the bag, measured from the hook ----
    B.part = BAG
    H = BAG_HOOK
    B.ring(0, 0, H - 0.03, 0.035, 0.012, M['chrome'], axis='y', seg=12, rseg=6)
    top, r = 1.66, 0.25
    for k in range(4):
        a = TAU * k / 4 + TAU / 8
        p0, p1 = Vector((0, 0, H - 0.07)), Vector((math.cos(a) * r * 0.86, math.sin(a) * r * 0.86, top + 0.015))
        for j in range(6):
            q = p0.lerp(p1, (j + 0.5) / 6)
            d = (p1 - p0).normalized() * 0.034
            B.tube([q - d, q + d], 0.0125 if j % 2 else 0.016, M['chrome'], 5)
        B.box(p1.x, p1.y, top - 0.10, (0.065, 0.03, 0.15), M['black'], rot=(0, 0, a + math.pi / 2), bev=0.006)
    bottom = 0.30
    pro = [(0, bottom), (r * 0.62, bottom + 0.012), (r * 0.90, bottom + 0.05), (r * 0.985, bottom + 0.12)]
    # The filling settles: a slightly fuller lower half, and dents where it is always hit.
    for i in range(1, 12):
        u = i / 12
        z = bottom + 0.12 + (top - bottom - 0.24) * u
        pro.append((r * (1.0 + 0.030 * math.cos(u * math.pi) - 0.045 * math.exp(-((u - 0.60) / 0.13) ** 2)), z))
    pro += [(r * 0.97, top - 0.11), (r * 0.90, top - 0.04), (r * 0.66, top), (0, top + 0.004)]
    B.lathe(0, 0, 0, pro, M['red'], 28, vary=0)
    for z, m in ((bottom + 0.15, M['redd']), (top - 0.15, M['redd'])):
        B.lathe(0, 0, z - 0.055, [(r * 0.99, 0), (r * 1.035, 0.012), (r * 1.035, 0.098), (r * 0.99, 0.11)], m, 28, vary=0)
        for dz in (-0.040, 0.040):
            for k in range(26):
                a = TAU * k / 26
                B.box(math.cos(a) * r * 1.036, math.sin(a) * r * 1.036, z + dz - 0.004, (0.034, 0.010, 0.009), M['stitch'], rot=(0, 0, a + math.pi / 2), bev=0, vary=0)
    # The cream band with two rows of stitches round it, and the strip of tape over the worn part. No paw mark (Owner
    # 2026-12-23): its five dots only hold their old places on the texture sheet, so every other piece in the room keeps
    # the pixels it had. They are taken out before anything is drawn, baked or saved.
    B.lathe(0, 0, 0.72, [(r * 1.0, 0), (r * 1.03, 0.01), (r * 1.03, 0.25), (r * 1.0, 0.26)], M['cream'], 28, vary=0)
    B.part = HELD
    for px, pz, pr in ((0, 0.815, 0.062), (-0.072, 0.895, 0.026), (-0.026, 0.925, 0.028), (0.026, 0.925, 0.028), (0.072, 0.895, 0.026)):
        a = -math.pi / 2 + px / (r * 1.03)
        B.lathe(math.cos(a) * r * 1.02, math.sin(a) * r * 1.02, pz, [(pr, 0), (pr * 0.9, 0.016), (0, 0.018)], M['redd'], 12,
                tilt=(math.pi / 2, 0, a + math.pi / 2), scale=(1, 0.86 if pr > 0.05 else 1.15, 1), vary=0)
    B.part = SEW.part = BAG; SEW.frame = B.frame; after = RNG.getstate()
    for z in (0.755, 0.945):
        for k in range(26):
            a = TAU * k / 26
            SEW.box(math.cos(a) * r * 1.031, math.sin(a) * r * 1.031, z - 0.006, (0.036, 0.010, 0.012), M['redd'], rot=(0, 0, a + math.pi / 2), bev=0, vary=0)
    RNG.setstate(after)
    B.lathe(0, 0, 1.10, [(r * 0.96, 0), (r * 0.985, 0.006), (r * 0.985, 0.105), (r * 0.965, 0.11)], M['tape'], 28, vary=0)
    B.lathe(0, 0, 1.19, [(r * 0.97, 0), (r * 0.995, 0.006), (r * 0.995, 0.085), (r * 0.975, 0.09)], M['tape'], 28, vary=0, tint=(0.9, 0.9, 0.92))
    # The back seam and its lacing.
    for k in range(9):
        z = bottom + 0.24 + k * 0.105
        for s in (-1, 1):
            B.box(s * 0.018 + 0.0, r * 0.985, z, (0.055, 0.014, 0.012), M['stitch'], rot=(0, s * 0.5, 0), bev=0, vary=0)
    B.part = STATIC


def gym_lockers(M):
    B.at(75, 18.2, -EDGE)
    w, d, h = 0.50, 0.40, 1.34
    for k, m in enumerate((M['teal'], M['mustard'], M['coral'], M['navy'])):
        x = (k - 1.5) * (w + 0.012)
        B.box(x, 0, 0.07, (w, d, h), m, bev=0.022, seg=2)
        for fx in (-1, 1):
            B.box(x + fx * (w / 2 - 0.06), -d / 2 + 0.05, 0, (0.06, 0.06, 0.08), M['black'], bev=0.01)
        ajar = k == 1
        dw, dh = w - 0.07, h - 0.09
        if ajar:
            B.box(x, -d / 2 - 0.001, 0.115, (dw, 0.012, dh), M['black'], bev=0)
            B.box(x + 0.02, -d / 2 - 0.012, 0.62, (dw - 0.16, 0.02, 0.5), M['towel'], bev=0.008)
            base = B.frame.copy()
            B.frame = base @ Matrix.Translation((x - dw / 2, -d / 2 - 0.01, 0)) @ Matrix.Rotation(math.radians(-38), 4, 'Z') @ Matrix.Translation((dw / 2, 0, 0))
        else:
            base = B.frame.copy(); B.frame = base @ Matrix.Translation((x, -d / 2, 0))
        B.box(0, -0.012, 0.115, (dw, 0.034, dh), m, bev=0.012, tint=(1.0, 1.0, 1.0), vary=0.02)
        for v in range(5):
            B.box(0, -0.031, 1.16 + v * 0.036, (dw - 0.17, 0.012, 0.016), M['black'], bev=0)
        for v in range(3):
            B.box(0, -0.031, 0.19 + v * 0.036, (dw - 0.17, 0.012, 0.016), M['black'], bev=0)
        B.box(dw / 2 - 0.075, -0.046, 0.70, (0.035, 0.034, 0.15), M['chrome'], bev=0.01)
        B.box(dw / 2 - 0.075, -0.034, 0.90, (0.055, 0.014, 0.055), M['steel'], bev=0.006)
        B.box(-0.05, -0.032, 0.965, (0.15, 0.012, 0.085), M['towel'], bev=0.004)
        B.box(-0.05, -0.039, 0.988, (0.10 - 0.02 * k, 0.008, 0.012), M['steel'], bev=0, vary=0)
        B.box(-0.05, -0.039, 1.012, (0.06 + 0.012 * k, 0.008, 0.012), M['steel'], bev=0, vary=0)
        B.frame = base
    top = 0.07 + h
    # On top: a duffel, two rolled towels, a cup.
    B.lathe(-0.62, 0.0, top + 0.13, [(0, -0.33), (0.10, -0.325), (0.135, -0.29), (0.138, 0), (0.135, 0.29), (0.10, 0.325), (0, 0.33)], M['bag_n'], 16, tilt=(0, math.pi / 2, 0.06))
    for x in (-0.80, -0.44):
        B.ring(x, 0, top + 0.13, 0.142, 0.014, M['cream'], axis='x', seg=18, rseg=5)
    B.tube([(-0.78, -0.10, top + 0.21), (-0.72, -0.16, top + 0.30), (-0.52, -0.16, top + 0.30), (-0.46, -0.10, top + 0.21)], 0.014, M['cream'], 6)
    for x, m in ((0.06, M['towel']), (0.24, M['towel_b'])):
        B.cyl(x, 0.12, top + 0.075, 0.075, 0.26, m, 14, bev=0.02, tilt=(math.pi / 2, 0, 0))
        B.ring(x, -0.142, top + 0.075, 0.036, 0.007, M['steel'], axis='y', seg=12, rseg=4)
    B.cyl(0.70, 0, top, 0.075, 0.05, M['black'], 12, bev=0.01)
    B.lathe(0.70, 0, top + 0.05, [(0.028, 0), (0.02, 0.05), (0.05, 0.09), (0.082, 0.17), (0.086, 0.21), (0.07, 0.205), (0, 0.15)], M['gold'], 16)
    for s in (-1, 1):
        B.ring(0.70 + s * 0.085, 0, top + 0.19, 0.036, 0.009, M['gold'], axis='y', seg=12, rseg=5)


def dumbbell(M, x, y, z, m, size=1.0, along='y'):
    r = 0.068 * size; L = 0.10 * size
    for s in (-1, 1):
        tilt = (math.pi / 2, 0, 0) if along == 'y' else (0, math.pi / 2, 0)
        ox, oy = (0, s * (0.06 + L / 2) + L / 2) if along == 'y' else (s * (0.06 + L / 2) - L / 2, 0)
        B.cyl(x + ox, y + oy, z, r, L, m, 6, bev=0.014, tilt=tilt)
    a, b = ((x, y - 0.08, z), (x, y + 0.08, z)) if along == 'y' else ((x - 0.08, y, z), (x + 0.08, y, z))
    B.tube([a, b], 0.018 * size, M['chrome'], 8)


def gym_rack(M):
    B.at(23, 17.8, EDGE)
    w = 1.86
    for s in (-1, 1):
        x = s * (w / 2 - 0.05)
        B.box(x, 0.10, 0, (0.07, 0.09, 0.86), M['steel'], bev=0.014)
        B.box(x, -0.04, 0, (0.09, 0.46, 0.06), M['steel'], bev=0.014)
        B.box(x, -0.25, 0, (0.11, 0.06, 0.075), M['yellow'], bev=0.014)
        B.box(x, 0.10, 0.86, (0.08, 0.10, 0.03), M['yellow'], bev=0.008)
    for z, m_list, size in ((0.62, ('coral', 'mustard', 'teal', 'navy', 'coral', 'mustard', 'teal'), 0.92),
                            (0.24, ('navy', 'navy', 'coral', 'coral', 'black', 'black'), 1.22)):
        B.box(0, -0.06, z, (w - 0.06, 0.34, 0.03), M['steel'], rot=(math.radians(14), 0, 0), bev=0.008)
        B.box(0, -0.225, z - 0.035, (w - 0.06, 0.02, 0.055), M['steel'], bev=0.006)
        n = len(m_list)
        for k, name in enumerate(m_list):
            dumbbell(M, (k - (n - 1) / 2) * (w - 0.30) / (n - 1), -0.065, z + 0.03 + 0.07 * size, M[name], size)


def gym_sign(M):
    """The neon dumbbell over the back corner."""
    B.at(48, 9)
    for s in (-1, 1):
        B.box(s * 0.36, 0.05, 0, (0.055, 0.055, 1.24), M['steel'], bev=0.01)
        B.box(s * 0.36, 0.0, 0, (0.12, 0.30, 0.05), M['steel'], bev=0.012)
    B.box(0, 0.02, 1.06, (1.06, 0.075, 0.56), M['black'], bev=0.03, seg=2)
    B.box(0, -0.022, 1.09, (0.99, 0.02, 0.50), M['steel'], bev=0.02)
    B.part = GLOW
    y, z = -0.05, 1.34
    for s in (-1, 1):
        for x, hh in ((0.25, 0.155), (0.345, 0.095)):
            pts = [(s * x - 0.03, y, z - hh), (s * x + 0.03, y, z - hh), (s * x + 0.03, y, z + hh), (s * x - 0.03, y, z + hh)]
            B.tube(pts, 0.0145, M['neon'], 6, closed=True, vary=0)
    B.tube([(-0.215, y, z), (0.215, y, z)], 0.016, M['neon'], 6, vary=0)
    B.tube([(-0.46, y, 1.12), (0.46, y, 1.12)], 0.011, M['neon_b'], 6, vary=0)
    B.part = STATIC
    light(48, 15, 1.7, '#ff9a4c', 0.9, 1.34, 0.95)


def gym_corner(M):
    """Tyre, box, kettlebells and balls on the closed tiles at the right."""
    B.at(80, 84)
    B.lathe(0, 0, 0, [(0.27, 0.02), (0.40, 0.0), (0.50, 0.035), (0.53, 0.10), (0.53, 0.20), (0.50, 0.265), (0.40, 0.30), (0.27, 0.28), (0.25, 0.20), (0.25, 0.09), (0.27, 0.02)], M['black'], 32, vary=0)
    for k in range(20):
        a = TAU * k / 20
        for z, off in ((0.045, 0), (0.165, 0.5)):
            b = a + off * TAU / 20
            B.box(math.cos(b) * 0.535, math.sin(b) * 0.535, z, (0.055, 0.075, 0.09), M['black'], rot=(0, 0, b), bev=0.01, tint=(1.0, 1.0, 1.0), vary=0.1)
    B.ring(0, 0, 0.292, 0.43, 0.011, M['yellow'], seg=32, rseg=4)
    # A sledge grip across the tyre.
    B.tube([(-0.62, 0.16, 0.315), (0.30, -0.08, 0.33)], 0.022, M['wood'], 8)
    B.box(0.36, -0.095, 0.275, (0.15, 0.25, 0.12), M['steel'], rot=(0, 0, -0.26), bev=0.02)

    def kettle(nx, ny, m, s=1.0):
        B.at(nx, ny)
        B.lathe(0, 0, 0, [(0, 0), (0.085 * s, 0), (0.118 * s, 0.03 * s), (0.135 * s, 0.10 * s), (0.118 * s, 0.17 * s), (0.07 * s, 0.215 * s), (0, 0.225 * s)], m, 18)
        B.tube([(-0.075 * s, 0, 0.185 * s), (-0.088 * s, 0, 0.27 * s), (-0.05 * s, 0, 0.325 * s), (0.05 * s, 0, 0.325 * s), (0.088 * s, 0, 0.27 * s), (0.075 * s, 0, 0.185 * s)], 0.021 * s, M['steel'], 8)
        B.lathe(0, -0.128 * s, 0.10 * s, [(0.045 * s, 0), (0.04 * s, 0.012), (0, 0.013)], M['cream'], 12, tilt=(math.pi / 2, 0, 0), vary=0)

    kettle(69, 81, M['coral'], 1.12); kettle(70, 89, M['teal'], 0.98); kettle(75, 95, M['mustard'], 0.86)
    # The ball tower by the right edge.
    B.at(91.4, 52)
    B.box(0, 0, 0, (0.40, 0.36, 0.05), M['steel'], bev=0.014)
    for sx in (-1, 1):
        B.box(sx * 0.17, 0.10, 0.04, (0.035, 0.035, 1.02), M['steel'], bev=0.006)
    for k, m in enumerate((M['navy'], M['green'], M['coral'])):
        z = 0.20 + k * 0.345
        B.ring(0, -0.01, z - 0.09, 0.145, 0.014, M['chrome'], seg=20, rseg=5)
        B.ball(0, -0.01, z, 0.165 - k * 0.012, m, 18)
        B.ring(0, -0.01, z, 0.167 - k * 0.012, 0.007, M['cream'], seg=24, rseg=4)
    # Low things on the left and at the front: a bucket of bottles, the box, cones, a rope.
    B.at(6.2, 84)
    B.lathe(0, 0, 0, [(0, 0), (0.17, 0), (0.205, 0.30), (0.215, 0.30), (0.215, 0.33), (0.19, 0.33), (0.18, 0.28), (0, 0.27)], M['yellow'], 20)
    for a, m, hh in ((0.4, M['bottle'], 0.0), (2.4, M['coral'], 0.03), (4.4, M['bottle'], 0.02)):
        x, y = math.cos(a) * 0.09, math.sin(a) * 0.08
        B.lathe(x, y, 0.20 + hh, [(0, 0), (0.05, 0), (0.052, 0.18), (0.03, 0.23), (0.024, 0.26)], m, 12)
        B.cyl(x, y, 0.455 + hh, 0.03, 0.045, M['chalk'], 10, bev=0.006)
    B.at(48, 102)
    for k in range(3):
        B.ring(-0.25 + k * 0.012, 0.02, 0.02 + k * 0.026, 0.17 - k * 0.012, 0.014, M['navy'], seg=24, rseg=6, scale=(1.15, 1))
    for y0 in (0.10, -0.09):
        B.tube([(-0.12, y0, 0.035), (0.08, y0 - 0.03, 0.035)], 0.026, M['coral'], 8)
    for x, m in ((0.42, M['coral']), (0.62, M['mustard'])):
        B.box(x, 0.06, 0, (0.17, 0.17, 0.02), m, bev=0.006)
        B.cyl(x, 0.06, 0.018, 0.062, 0.17, m, 14, r2=0.014)
        B.cyl(x, 0.06, 0.075, 0.049, 0.032, M['chalk'], 14, r2=0.040)
    # Two low corner lamps so the front of the room reads at night.
    for nx, ny in ((4.6, 30), (91.4, 34)):
        B.at(nx, ny)
        B.cyl(0, 0, 0, 0.10, 0.05, M['steel'], 14, bev=0.012)
        B.cyl(0, 0, 0.05, 0.035, 0.42, M['steel'], 10)
        B.cyl(0, 0, 0.62, 0.105, 0.03, M['steel'], 14, bev=0.01)
        B.part = GLOW
        B.cyl(0, 0, 0.47, 0.078, 0.15, M['lamp'], 14, bev=0.02, vary=0)
        B.part = STATIC
        light(nx + (3 if nx < 48 else -3), ny + 4, 1.35, '#ffd08a', 0.85, 0.55, 0.6)


# The two triangles a partner stands on (physical-ground-tops.r2.json): same corners, same height.
MAT_TOP = 0.04995611310005188
MAT_XZ = [(4.260221481323242, 2.918332815170288), (5.691854953765869, 2.5982697010040283),
          (5.882643222808838, 1.7442877292633057), (4.451009750366211, 2.064831018447876)]


def world_to_local(x, z):
    """glTF XZ -> this file's local XY (the root's 45 degree turn undone)."""
    v = Matrix.Rotation(math.radians(-45), 4, 'Z') @ Vector((x, -z, 0))
    return v.x, v.y


def gym_mat(M):
    B.frame = Matrix.Identity(4)
    c = [Vector((*world_to_local(x, z), 0)) for x, z in MAT_XZ]
    o = sum(c, Vector()) / 4
    ux, uy = (c[1] - c[0]), (c[3] - c[0])
    # Four folding panels, their piping and stitches, all inside 0.6 cm above the walk height.
    n = 4
    for k in range(n):
        q = [c[0] + ux * (k / n), c[0] + ux * ((k + 1) / n), c[0] + ux * ((k + 1) / n) + uy, c[0] + ux * (k / n) + uy]
        mid = sum(q, Vector()) / 4
        poly = [(p + (mid - p).normalized() * 0.012) for p in q]
        B.prism([(p.x, p.y) for p in poly], 0.004, MAT_TOP + 0.004, M['mat_a'] if k % 2 else M['mat_b'], bev=0.012, vary=0.02)
        for (a, b) in ((0, 1), (3, 2)):
            p0, p1 = poly[a].lerp(mid, 0.10), poly[b].lerp(mid, 0.10)
            for j in range(9):
                p = p0.lerp(p1, (j + 0.5) / 9); d = (p1 - p0)
                B.box(p.x, p.y, MAT_TOP + 0.0035, (0.030, 0.007, 0.002), M['stitch'], rot=(0, 0, math.atan2(d.y, d.x)), bev=0, vary=0)


# ======================================================================================================
# The waiting room
# ======================================================================================================
def lounge_materials():
    return dict(
        tile_a=material('tile-teal', '#5fa3a8', 'speckle', '#a9d6d4', 5, 0.09), tile_b=material('tile-blue', '#4d7ea6', 'speckle', '#93bcd8', 5, 0.09),
        grout=material('grout', '#36627b', 'plain'), tile_c=material('tile-cream', '#e6dcc4', 'speckle', '#c9b48c', 5, 0.08),
        oak=material('oak', '#c08a56', 'wood', scale=5), oak_d=material('oak-dark', '#93623a', 'wood', scale=5), oak_l=material('oak-light', '#d6a672', 'wood', scale=5),
        brass=material('brass', '#dcae55', 'metal', scale=6),
        iron=material('iron', '#36404e', 'metal', scale=7), white=material('enamel', '#f1f3f2', 'plain'), grey=material('enamel-grey', '#c3cbd1', 'plain'),
        teal=material('cushion-teal', '#2f9390', 'fabric', scale=6), mustard=material('cushion-mustard', '#e6ab3d', 'fabric', scale=6),
        coral=material('cushion-coral', '#df6d58', 'fabric', scale=6), navy=material('cushion-navy', '#3c5f97', 'fabric', scale=6),
        cork=material('cork', '#cf9d66', 'speckle', '#8f6234', 9), paper=material('paper', '#fbf7ea', 'plain'),
        pot=material('pot-clay', '#cb7650', 'plain'), pot_w=material('pot-white', '#eee8dc', 'speckle', '#b9ae98', 8), pot_b=material('pot-blue', '#476f98', 'plain'),
        soil=material('soil', '#54392a', 'speckle', '#7d5a42', 9), leaf=material('leaf', '#3f8f4a', 'leaf', '#8cc862', 5),
        leaf_d=material('leaf-dark', '#2b6b46', 'leaf', '#5fa964', 5), leaf_y=material('leaf-lime', '#7bb84a', 'leaf', '#c6de72', 5),
        bark=material('bark', '#7b5537', 'wood', scale=6), flower=material('flower', '#ff8fa6', 'plain'), flower_y=material('flower-yellow', '#ffd257', 'plain'),
        water=material('water-bottle', '#8bd4f2', 'glow'), red=material('machine-red', '#d2463e', 'plain'), dark=material('dark', '#2b323d', 'plain'),
        lamp=material('lamp-warm', '#ffdf9a', 'glow'), shade=material('lamp-shade', '#ffe9b8', 'glow'), screen=material('screen', '#cdf3ff', 'glow'),
        can_r=material('can-red', '#ff6b57', 'glow'), can_y=material('can-yellow', '#ffcf4f', 'glow'), can_g=material('can-green', '#7ddb77', 'glow'),
        can_b=material('can-blue', '#66b5ff', 'glow'), case=material('suitcase', '#d98f45', 'leather', scale=5), case_b=material('suitcase-blue', '#46719b', 'leather', scale=5))


LOGO_NATIVE = (120, 100)
LOGO, LOGO_BOX = 'assets/production/title-multilingual-r1/logo-en.png', (4, 94, 1772, 832)
CUSHIONS = [(44, 50), (156, 48), (76, 150), (216, 148)]          # the same spots as in ranchCagePropUse.js


def lounge_floor(F, M):
    grout(F, M['grout'])
    border_boards(F, 0.60, 3, 1.5, [M['oak'], M['oak'], M['oak_d'], M['oak_l']])
    inner = offset_outline(0.68)
    # A brass line between the boards and the tiles.
    n = len(inner); a_out, a_in = offset_outline(0.615), offset_outline(0.665)
    for e in range(n):
        q = [a_out[e], a_out[(e + 1) % n], a_in[(e + 1) % n], a_in[e]]
        t = bmesh.new(); t.faces.new([t.verts.new((p.x, p.y, 0.0585)) for p in q]); t.normal_update()
        for f in t.faces:
            if f.normal.z < 0:
                f.normal_flip()
        F.add(t, M['brass'], vary=0)
    floor_tiles(F, math.sqrt(0.5), math.sqrt(0.5), inner, lambda i, j, x, y: (M['tile_a'] if (i + j) % 2 else M['tile_b'], None))
    # Small cream inserts where four tiles meet.
    ca = math.cos(math.radians(45))
    poly = [(p.x, p.y) for p in offset_outline(0.95)]
    for i in range(-26, 27):
        for j in range(-26, 27):
            x, y = (i - j) * ca, (i + j) * ca
            if inside(x, y, poly):
                F.frame = Matrix.Translation((x, y, 0))
                F.box(0, 0, 0.0, (0.20, 0.20, 0.0535), M['tile_c'], bev=0.006, vary=0.05)
    F.frame = Matrix.Identity(4)
    print_logo()
    # Everything built after the floor keeps the shades and angles the Owner approved: a rug, since taken out, drew 681
    # numbers here.
    for _ in range(681):
        RNG.random()


INKS = ('#f4cd6c', '#e3a53c', '#a96a28', '#38cdd2', '#1b8f9c', '#f0e0be', '#123a4c', '#0b2937')
LOGO_CELLS = 956                    # two cells of ink to a pixel of the floor picture, so the letters keep clean edges
# The floor in the ink: noise scale and detail as in the tiles' wear and speckle, the noise range, and the shade at its ends.
LOGO_GRAIN = ((1.75, 5.0, 0.40, 0.66, 0.86, 1.05), (18.0, 1.0, 0.36, 0.64, 0.95, 1.05))
PRINTS = []


def flat_logo(path, box, across):
    """The game's own English logo as a floor print: eight flat inks, no gloss. The few closed gaps in it get a plain
    tile colour, so that no joint shows inside the logo."""
    src = bpy.data.images.load(os.path.abspath(path)); w, h = src.size
    px = np.empty(w * h * 4, np.float32); src.pixels.foreach_get(px); bpy.data.images.remove(src)
    px = px.reshape(h, w, 4)[::-1]; left, top, right, bottom = box; px = px[top:bottom, left:right].copy()
    rows = round(across * px.shape[0] / px.shape[1]); px[..., :3] *= px[..., 3:]
    ys, xs = (np.linspace(0, n, k + 1).astype(int) for n, k in ((px.shape[0], rows), (px.shape[1], across)))
    cell = np.add.reduceat(np.add.reduceat(px, ys[:-1], 0), xs[:-1], 1)
    bare = cell[..., 3] < 0.5 * np.diff(ys)[:, None] * np.diff(xs)     # bare floor (this also drops the cut-out's stray specks)
    rgb = cell[..., :3] / np.maximum(cell[..., 3:], 1e-6)
    ink = np.array([[int(c[k:k + 2], 16) / 255 for k in (1, 3, 5)] for c in INKS], np.float32)
    pick = ((ink - rgb[:, :, None]) ** 2 * (0.30, 0.45, 0.25)).sum(-1).argmin(-1)
    # What each ink came to on the tiles in the print the Owner approved: a little of the floor's colour in it.
    tile = (np.array(lin('#5fa3a8')) + lin('#4d7ea6')) / 2
    laid = [0.97 * (0.94 * np.array(lin(c)) + 0.06 * tile) for c in INKS] + [0.97 * tile]
    laid = np.array([[1.055 * v ** (1 / 2.4) - 0.055 for v in c] for c in laid], np.float32)
    outside = np.pad(np.zeros_like(bare), 1, constant_values=True); free = np.pad(bare, 1, constant_values=True)
    while True:                                                        # the floor round the logo, spread in from its frame
        wide = outside.copy()
        for axis, way in ((0, 1), (0, -1), (1, 1), (1, -1)):
            wide |= np.roll(outside, way, axis)
        wide &= free
        if (wide == outside).all():
            break
        outside = wide
    pick[bare] = len(INKS); out = np.ones((rows, across, 4), np.float32)
    out[..., :3] = laid[pick]; out[..., 3] = ~outside[1:-1, 1:-1]
    img = bpy.data.images.new('floor-logo', across, rows, alpha=True)
    img.pixels.foreach_set(out[::-1].ravel()); img.pack(); return img


def print_logo():
    """Print the game's logo on the floor (Owner 2026-12-22): flat, in true floor measures, never stretched to face the
    camera. One even coat covers tiles, joints and corner stones alike (Owner 2026-12-23: the floor's pattern cut the
    letters into squares). The tiles' own wear and grain run on through the ink, very softly and never as a line, so it
    reads as paint on this floor and not as a sticker. Outside its outline the coat is clear, and only the camera sees
    it: no edge, no shadow, and the floor round it stays as it was."""
    c = P(*LOGO_NATIVE, 0.0538); left, top, right, bottom = LOGO_BOX
    size = (args.logo_wide, args.logo_wide * (bottom - top) / (right - left))
    m = bpy.data.materials.new('floor-print'); m.use_nodes = True; nt = m.node_tree; n = nt.nodes; bsdf = n['Principled BSDF']
    bsdf.inputs['Roughness'].default_value = 0.7
    t = n.new('ShaderNodeTexImage'); t.image = flat_logo(LOGO, LOGO_BOX, LOGO_CELLS); t.extension = 'CLIP'
    clear, x = n.new('ShaderNodeBsdfTransparent'), n.new('ShaderNodeMixShader'); x.name = 'COAT'
    spot = n.new('ShaderNodeMapping'); spot.inputs['Location'].default_value = c      # the tiles' coordinates: their clouds go on
    spot.inputs['Rotation'].default_value = (0, 0, math.radians(args.logo_turn)); ink = t.outputs['Color']
    nt.links.new(n.new('ShaderNodeTexCoord').outputs['Object'], spot.inputs[0])
    for scale, detail, lo, hi, dim, bright in LOGO_GRAIN:
        w = n.new('ShaderNodeTexNoise'); w.inputs['Scale'].default_value = scale; w.inputs['Detail'].default_value = detail
        w.inputs['Roughness'].default_value = 0.55; nt.links.new(spot.outputs[0], w.inputs['Vector'])
        r = n.new('ShaderNodeMapRange'); nt.links.new(w.outputs[0], r.inputs[0])
        for k, v in enumerate((lo, hi, bright, dim), 1):
            r.inputs[k].default_value = v
        y = n.new('ShaderNodeMix'); y.data_type = 'RGBA'; y.blend_type = 'MULTIPLY'; y.inputs[0].default_value = 1.0
        nt.links.new(ink, y.inputs[6]); nt.links.new(r.outputs[0], y.inputs[7]); ink = y.outputs[2]
    nt.links.new(ink, bsdf.inputs['Base Color']); nt.links.new(t.outputs['Alpha'], x.inputs[0])
    nt.links.new(clear.outputs[0], x.inputs[1]); nt.links.new(bsdf.outputs[0], x.inputs[2])
    nt.links.new(x.outputs[0], n['Material Output'].inputs['Surface'])
    corners = ((0, 0), (1, 0), (1, 1), (0, 1)); me = bpy.data.meshes.new('floor-print')
    me.from_pydata([((u - 0.5) * size[0], (v - 0.5) * size[1], 0) for u, v in corners], [], [(0, 1, 2, 3)])
    uv = me.uv_layers.new(name='UVMap')
    for k, p in enumerate(corners):
        uv.data[k].uv = p
    me.materials.append(m); o = bpy.data.objects.new('floor-print', me); scene.collection.objects.link(o); o.parent = root
    o.matrix_local = Matrix.Translation(c) @ Matrix.Rotation(math.radians(args.logo_turn), 4, 'Z')
    o.visible_shadow = o.visible_diffuse = o.visible_glossy = False
    PRINTS.append(o)
    print('CAGE_LOGO', [round(v, 3) for v in size], 'turn', args.logo_turn)


def bench(M, nx, ny, rot, length=2.3, cushions=('teal', 'mustard'), plush=False):
    B.at(nx, ny, rot)
    for s in (-1, 1):
        x = s * (length / 2 - 0.12)
        for y in (-0.22, 0.20):
            B.tube([(x, y, 0), (x, y * 0.92, 0.36)], 0.026, M['iron'], 8)
        B.tube([(x, 0.17, 0.34), (x, 0.27, 0.62), (x, 0.31, 0.92)], 0.026, M['iron'], 8)
        B.tube([(x, -0.24, 0.02), (x, -0.25, 0.60), (x, -0.16, 0.66), (x, 0.26, 0.64)], 0.024, M['iron'], 8)
        B.box(x, 0.0, 0.655, (0.085, 0.46, 0.035), M['oak_d'], bev=0.012)
        B.tube([(x, -0.22, 0.14), (x, 0.19, 0.14)], 0.016, M['iron'], 6)
    for k in range(5):
        B.box(0, -0.22 + k * 0.106, 0.365, (length, 0.090, 0.042), M['oak'], bev=0.012, vary=0.12)
    for k in range(3):
        B.box(0, 0.255 + k * 0.026, 0.52 + k * 0.135, (length, 0.035, 0.108), M['oak'], rot=(math.radians(-13), 0, 0), bev=0.012, vary=0.12)
    n = len(cushions)
    for k, name in enumerate(cushions):
        x = (k - (n - 1) / 2) * (length - 0.62) / max(1, n - 1)
        pillow(M, x, 0.10, 0.60, 0.20, M[name], tilt=(math.radians(62), 0, RNG.uniform(-0.2, 0.2)))
    if plush:
        B.ball(0.08, 0.02, 0.52, 0.13, M['paper'], 14, scale=(1, 0.9, 1)); B.ball(0.08, -0.02, 0.70, 0.105, M['paper'], 14)
        for s in (-1, 1):
            B.ball(0.08 + s * 0.045, 0.0, 0.84, 0.035, M['paper'], 8, scale=(0.8, 0.6, 2.0))
            B.ball(0.08 + s * 0.038, -0.115, 0.715, 0.013, M['dark'], 6)


def pillow(M, x, y, z, r, mat, tilt=(0, 0, 0), thick=0.075):
    """A square, stuffed cushion with a piped edge."""
    t = bmesh.new(); n = 8
    grid = {}
    for face in (1, -1):
        for i in range(n + 1):
            for j in range(n + 1):
                u, v = i / n * 2 - 1, j / n * 2 - 1
                pinch = 1 - 0.10 * (1 - abs(u)) * abs(v) ** 3 - 0.10 * (1 - abs(v)) * abs(u) ** 3
                h = thick * ((1 - u ** 4) * (1 - v ** 4)) ** 0.5
                edge = max(abs(u), abs(v)) > 0.999
                key = (i, j, 0 if edge else face)
                if key not in grid:
                    grid[key] = t.verts.new((u * r * pinch, v * r * pinch, 0 if edge else face * h))
        for i in range(n):
            for j in range(n):
                vs = [grid.get((a, b, face)) or grid[(a, b, 0)] for a, b in ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))]
                t.faces.new(vs if face > 0 else vs[::-1])
    t.normal_update()
    from mathutils import Euler
    B.add(t, mat, Matrix.Translation((x, y, z)) @ Euler(tilt).to_matrix().to_4x4(), vary=0.03)
    loc = Matrix.Translation((x, y, z)) @ Euler(tilt).to_matrix().to_4x4()
    k = r * 0.985
    B.tube([loc @ Vector(p) for p in ((-k, -k, 0), (0, -k * 0.94, 0), (k, -k, 0), (k * 0.94, 0, 0), (k, k, 0), (0, k * 0.94, 0), (-k, k, 0), (-k * 0.94, 0, 0))],
           0.011, M['paper'], 5, closed=True, vary=0)


def pot(M, mat, r, h, rim=0.03):
    B.lathe(0, 0, 0, [(0, 0), (r * 0.70, 0), (r * 0.76, 0.02), (r * 0.97, h - 0.07), (r * 1.05, h - 0.065), (r * 1.07, h - 0.01), (r * 1.03, h), (r * 0.90, h), (r * 0.88, h - 0.04), (0, h - 0.05)], mat, 24)
    B.lathe(0, 0, h - 0.052, [(r * 0.88, 0), (r * 0.5, 0.016), (0, 0.02)], M['soil'], 18)
    B.lathe(0, 0, h * 0.42, [(r * 0.885, 0), (r * 0.93, 0.008), (r * 0.945, 0.055), (r * 0.915, 0.062)], M['brass'], 24, vary=0)


def big_leaf_plant(M, nx, ny, r=0.27, h=0.42, count=15, reach=0.62, pot_mat='pot_w', leaf='leaf_d'):
    B.at(nx, ny); pot(M, M[pot_mat], r, h)
    for k in range(count):
        a = k * 2.399 + RNG.uniform(-0.2, 0.2)
        ring = k / count
        up = 0.95 - ring * 0.75
        stem = 0.44 - ring * 0.22 + RNG.uniform(-0.04, 0.04)
        d = Vector((math.cos(a) * (1 - up * 0.72), math.sin(a) * (1 - up * 0.72), up)).normalized()
        p0 = Vector((math.cos(a) * 0.05, math.sin(a) * 0.05, h - 0.04)); p1 = p0 + d * stem
        B.tube([p0, (p0 + p1) / 2 + Vector((0, 0, 0.02)), p1], 0.011, M['leaf'], 5)
        out = Vector((math.cos(a), math.sin(a), 0.42 - ring * 0.5))
        B.leaf(p1 - d * 0.03, out, reach * RNG.uniform(0.62, 0.86), 0.135 * RNG.uniform(0.9, 1.2), 0.95, M[leaf if k % 3 else 'leaf'], seg=5)


def snake_plant(M, nx, ny, r=0.22, h=0.36, count=11, pot_mat='pot_b'):
    B.at(nx, ny); pot(M, M[pot_mat], r, h)
    for k in range(count):
        a = k * 2.399; q = 0.03 + 0.10 * (k / count)
        L = 0.78 - 0.34 * (k / count)
        B.leaf((math.cos(a) * q, math.sin(a) * q, h - 0.04), (math.cos(a) * 0.16, math.sin(a) * 0.16, 1), L, 0.052, 0.02, M['leaf_y' if k % 4 == 0 else 'leaf_d'], fold=0.5, seg=5)


def ficus(M, nx, ny, height=1.22, crown=0.46, pot_mat='pot', leaves=300):
    B.at(nx, ny); pot(M, M[pot_mat], 0.27, 0.40)
    trunk = [(0, 0, 0.34), (0.03, 0.01, 0.62), (-0.02, 0.0, 0.88), (0.02, 0, height)]
    B.tube(trunk, 0.034, M['bark'], 8)
    for a in (0.4, 2.5, 4.4):
        B.tube([(0.0, 0, height - 0.32), (math.cos(a) * 0.14, math.sin(a) * 0.14, height - 0.10), (math.cos(a) * 0.24, math.sin(a) * 0.24, height + 0.10)], 0.017, M['bark'], 6)
    lobes = [((0, 0, height + 0.18), crown), ((0.24, 0.02, height + 0.02), crown * 0.70), ((-0.24, -0.04, height - 0.02), crown * 0.72), ((0.03, -0.18, height - 0.02), crown * 0.66)]
    # A dark core keeps the crown solid; the leaves on it make the outline.
    for c, r in lobes:
        B.ball(*c, r * 0.66, M['leaf_d'], 10, scale=(1, 1, 0.82), tint=(0.55, 0.62, 0.55))
    for k in range(leaves):
        (cx, cy, cz), r = lobes[k % len(lobes)]
        z = 1 - 2 * ((k * 0.61803) % 1); a = k * 2.399; s = math.sqrt(max(0, 1 - z * z))
        n = Vector((math.cos(a) * s, math.sin(a) * s, z))
        if n.z < -0.65:
            continue
        p = Vector((cx, cy, cz)) + Vector((n.x, n.y, n.z * 0.82)) * r * RNG.uniform(0.66, 0.97)
        tangent = n.cross(Vector((RNG.uniform(-1, 1), RNG.uniform(-1, 1), RNG.uniform(-0.4, 0.6)))).normalized()
        lit = 0.80 + 0.28 * max(0, n.z)
        B.leaf(p, (tangent + n * 0.55), RNG.uniform(0.15, 0.21), 0.056, 0.7, M['leaf_y' if n.z > 0.45 and k % 3 == 0 else 'leaf' if k % 2 else 'leaf_d'], seg=2, tint=(lit, lit, lit))


def floor_lamp(M, nx, ny, h=1.42, pool=2.2):
    B.at(nx, ny)
    B.cyl(0, 0, 0, 0.17, 0.045, M['iron'], 22, bev=0.014)
    B.cyl(0, 0, 0.04, 0.018, h - 0.16, M['brass'], 10)
    B.cyl(0, 0, h * 0.46, 0.028, 0.05, M['iron'], 10, bev=0.008)
    B.tube([(0.10, 0, h - 0.18), (0.10, 0, h - 0.34)], 0.005, M['brass'], 5); B.ball(0.10, 0, h - 0.355, 0.016, M['brass'], 8)
    B.part = GLOW
    B.lathe(0, 0, h - 0.24, [(0.205, 0), (0.212, 0.01), (0.135, 0.27), (0.128, 0.27), (0.196, 0.012), (0.205, 0)], M['shade'], 24, vary=0)
    B.lathe(0, 0, h - 0.24, [(0, 0.255), (0.128, 0.262)], M['lamp'], 24, vary=0)
    B.part = STATIC
    for z, r in ((h - 0.245, 0.210), (h + 0.028, 0.133)):
        B.ring(0, 0, z, r, 0.010, M['brass'], seg=26, rseg=5)
    light(nx, ny + 2, pool, '#ffc879', 1.0, h - 0.10, 1.15)


def lounge_board(M):
    """The notice board with a clock: pictures only, no words."""
    B.at(48, 11)
    for s in (-1, 1):
        B.box(s * 0.80, 0.02, 0, (0.075, 0.075, 1.52), M['oak_d'], bev=0.014)
        B.box(s * 0.80, 0.0, 0, (0.13, 0.36, 0.055), M['oak_d'], bev=0.014)
        B.ball(s * 0.80, 0.02, 1.545, 0.05, M['brass'], 10)
    B.box(0, 0.02, 0.56, (1.66, 0.06, 0.86), M['oak'], bev=0.018)
    B.box(0, -0.014, 0.62, (1.52, 0.02, 0.74), M['cork'], bev=0.004)
    sheets = [(-0.58, 0.98, 0.22, 0.28, 'paper', 0.05), (-0.31, 1.02, 0.24, 0.20, 'mustard', -0.04), (-0.58, 0.72, 0.24, 0.17, 'can_b', -0.03),
              (-0.29, 0.77, 0.20, 0.24, 'paper', 0.03), (0.60, 1.01, 0.20, 0.23, 'coral', 0.05), (0.60, 0.73, 0.23, 0.18, 'paper', -0.06), (0.35, 0.72, 0.19, 0.20, 'teal', 0.04)]
    for x, z, w, h, m, r in sheets:
        B.box(x, -0.028, z - h / 2, (w, 0.008, h), M[m], rot=(0, r, 0), bev=0, vary=0.02)
        B.ball(x, -0.036, z + h / 2 - 0.022, 0.014, M['red'], 8)
        for k in range(3):
            B.box(x - 0.01 * k, -0.034, z - 0.02 - k * 0.035, (w * (0.66 - 0.12 * k), 0.004, 0.011), M['dark'], rot=(0, r, 0), bev=0, vary=0, tint=(1.6, 1.6, 1.6))
    B.lathe(0.20, -0.03, 1.06, [(0, 0), (0.185, 0), (0.195, 0.02), (0.185, 0.055), (0.165, 0.055)], M['brass'], 28, tilt=(math.pi / 2, 0, 0))
    B.part = GLOW
    B.lathe(0.20, -0.030, 1.06, [(0.166, 0.040), (0, 0.041)], M['shade'], 28, tilt=(math.pi / 2, 0, 0), vary=0)
    B.part = STATIC
    for k in range(12):
        a = TAU * k / 12
        B.box(0.20 + math.sin(a) * 0.138, -0.074, 1.06 + math.cos(a) * 0.138 - 0.014, (0.010, 0.006, 0.028), M['dark'], rot=(0, a, 0), bev=0, vary=0)
    for a, L, w in ((math.radians(-52), 0.082, 0.016), (math.radians(48), 0.115, 0.011)):
        B.box(0.20 + math.sin(a) * L / 2, -0.078, 1.06 + math.cos(a) * L / 2 - L / 2, (w, 0.006, L), M['dark'], rot=(0, a, 0), bev=0, vary=0)
    # The little roof and its strip light.
    B.box(0, -0.06, 1.44, (1.80, 0.28, 0.045), M['oak_d'], rot=(math.radians(9), 0, 0), bev=0.014)
    B.part = GLOW
    B.box(0, -0.10, 1.402, (1.50, 0.035, 0.022), M['lamp'], bev=0.004, vary=0)
    B.part = STATIC
    light(48, 19, 1.7, '#ffd493', 0.75, 1.15, 0.8)


def lounge_dispenser(M):
    B.at(76, 19.6, -EDGE)
    B.box(0, 0, 0.03, (0.46, 0.42, 0.98), M['white'], bev=0.045, seg=3)
    B.box(0, -0.205, 0.10, (0.36, 0.03, 0.34), M['grey'], bev=0.014)
    B.box(0, -0.200, 0.56, (0.36, 0.05, 0.36), M['teal'], bev=0.02)
    B.box(0, -0.232, 0.575, (0.29, 0.02, 0.24), M['dark'], bev=0.012)
    for x, m in ((-0.075, 'can_b'), (0.075, 'can_r')):
        B.box(x, -0.262, 0.755, (0.050, 0.06, 0.040), M['white'], bev=0.01)
        B.cyl(x, -0.272, 0.715, 0.014, 0.045, M['grey'], 8)
        B.part = GLOW; B.box(x, -0.228, 0.845, (0.042, 0.02, 0.026), M[m], bev=0.005, vary=0); B.part = STATIC
    B.box(0, -0.275, 0.545, (0.27, 0.12, 0.028), M['grey'], bev=0.008)
    B.cyl(0.0, -0.275, 0.573, 0.036, 0.075, M['paper'], 12, r2=0.045)
    # The bottle.
    B.cyl(0, 0, 1.0, 0.10, 0.05, M['grey'], 18, bev=0.012)
    B.part = GLOW
    B.lathe(0, 0, 1.04, [(0.06, 0), (0.075, 0.03), (0.155, 0.10), (0.165, 0.13), (0.158, 0.20), (0.166, 0.22), (0.166, 0.30), (0.158, 0.32), (0.166, 0.34), (0.160, 0.42), (0.12, 0.455), (0, 0.46)], M['water'], 22, vary=0)
    B.part = STATIC
    # The cup tube at the side.
    B.cyl(0.275, -0.02, 0.42, 0.045, 0.36, M['grey'], 12)
    for k in range(5):
        B.cyl(0.275, -0.02, 0.395 - k * 0.016, 0.036, 0.018, M['paper'], 12, r2=0.042)
    light(78, 25, 1.25, '#8fe0ff', 0.7, 1.25, 0.62)
    WATER[:] = [76, 19.6, 1.22]


def lounge_vending(M):
    B.at(121, 17.2, EDGE)
    w, d, h = 1.06, 0.50, 1.46
    B.box(0, 0, 0.04, (w, d, h), M['red'], bev=0.04, seg=2)
    for s in (-1, 1):
        B.box(s * (w / 2 - 0.10), -0.05, 0, (0.10, d - 0.16, 0.05), M['dark'], bev=0.01)
    y = -d / 2
    B.box(-0.13, y - 0.006, 0.44, (0.72, 0.03, 0.90), M['dark'], bev=0.014)
    B.part = GLOW
    B.box(-0.13, y - 0.014, 0.475, (0.655, 0.02, 0.83), M['screen'], bev=0, vary=0, tint=(0.80, 0.86, 0.90))
    kinds = ('can_r', 'can_y', 'can_b', 'can_g', 'can_y', 'can_r', 'can_g', 'can_b', 'can_r', 'can_b', 'can_g', 'can_y')
    for row in range(3):
        for col in range(4):
            x, z = -0.13 + (col - 1.5) * 0.155, 0.535 + row * 0.275
            m = M[kinds[(row * 4 + col) % 12]]
            B.lathe(x, y - 0.045, z, [(0, 0), (0.044, 0), (0.050, 0.014), (0.050, 0.150), (0.038, 0.175), (0, 0.177)], m, 12, vary=0.02)
            B.lathe(x, y - 0.045, z + 0.055, [(0.0505, 0), (0.0525, 0.004), (0.0525, 0.044), (0.0505, 0.048)], M['shade'], 12, vary=0)
    B.part = STATIC
    for row in range(3):
        B.box(-0.13, y - 0.045, 0.51 + row * 0.275, (0.655, 0.085, 0.018), M['grey'], bev=0.004)
    for s in (-1, 1):
        B.box(-0.13 + s * 0.345, y - 0.03, 0.44, (0.03, 0.06, 0.90), M['grey'], bev=0.008)
    B.box(-0.13, y - 0.012, 0.15, (0.62, 0.03, 0.21), M['dark'], bev=0.014)
    B.box(-0.13, y - 0.030, 0.235, (0.56, 0.02, 0.105), M['grey'], bev=0.008, rot=(math.radians(-10), 0, 0))
    # The panel at the right: screen, keys, coin slot.
    B.box(0.385, y - 0.008, 0.44, (0.20, 0.026, 0.90), M['grey'], bev=0.012)
    B.part = GLOW; B.box(0.385, y - 0.022, 1.13, (0.135, 0.012, 0.10), M['can_g'], bev=0.004, vary=0); B.part = STATIC
    for r in range(4):
        for c in range(3):
            B.box(0.385 + (c - 1) * 0.046, y - 0.025, 0.86 + r * 0.055, (0.032, 0.014, 0.034), M['paper'], bev=0.005, vary=0.04)
    B.box(0.385, y - 0.025, 0.74, (0.07, 0.016, 0.05), M['dark'], bev=0.006)
    B.box(0.385, y - 0.032, 0.755, (0.010, 0.012, 0.030), M['brass'], bev=0)
    # The lit crown: a drop between two bars.
    B.part = GLOW
    B.box(0, y - 0.004, 1.36, (w - 0.14, 0.022, 0.095), M['shade'], bev=0.008, vary=0)
    B.part = STATIC
    B.lathe(0, y - 0.014, 1.395, [(0.032, 0), (0.028, 0.012), (0, 0.013)], M['can_b'], 14, tilt=(math.pi / 2, 0, 0), vary=0)
    for s in (-1, 1):
        for k in range(3):
            B.box(s * (0.12 + k * 0.09), y - 0.018, 1.397, (0.05, 0.008, 0.022), M['red'], bev=0, vary=0)
    light(119, 25, 1.9, '#bfeaff', 0.85, 0.95, 1.05)


def suitcase(M, nx, ny, rot, w, d, h, mat, handle=True):
    B.at(nx, ny, rot)
    B.box(0, 0, 0.045, (w, d, h), mat, bev=0.05, seg=3)
    for x in (-w * 0.28, w * 0.28):
        B.box(x, 0, 0.040, (0.055, d + 0.014, h + 0.012), M['oak_d'], bev=0.012)
        B.box(x, -d / 2 - 0.014, h * 0.62, (0.075, 0.018, 0.055), M['brass'], bev=0.006)
    for sx in (-1, 1):
        for sy in (-1, 1):
            for z in (0.04, h - 0.02):
                B.box(sx * (w / 2 - 0.035), sy * (d / 2 - 0.035), z, (0.085, 0.085, 0.07), M['brass'], bev=0.02)
        B.cyl(sx * (w / 2 - 0.08), 0, 0, 0.032, 0.05, M['dark'], 10)
    if handle:
        B.tube([(-0.10, 0, h + 0.05), (-0.09, 0, h + 0.13), (0.09, 0, h + 0.13), (0.10, 0, h + 0.05)], 0.016, M['dark'], 7)


def bollard(M, nx, ny):
    B.at(nx, ny)
    B.cyl(0, 0, 0, 0.095, 0.04, M['iron'], 16, bev=0.01)
    B.cyl(0, 0, 0.04, 0.060, 0.20, M['iron'], 14)
    B.part = GLOW; B.cyl(0, 0, 0.24, 0.056, 0.10, M['lamp'], 14, vary=0); B.part = STATIC
    B.lathe(0, 0, 0.34, [(0.075, 0), (0.082, 0.012), (0.05, 0.045), (0, 0.055)], M['iron'], 16)
    light(nx, ny - 2, 1.15, '#ffcf8a', 0.7, 0.30, 0.42)


def flower_box(M, nx, ny, w=1.5, rot=0.0):
    B.at(nx, ny, rot)
    for s in (-1, 1):
        B.box(0, s * 0.15, 0.03, (w, 0.035, 0.24), M['oak'], bev=0.01)
        B.box(s * (w / 2 - 0.02), 0, 0.03, (0.035, 0.30, 0.24), M['oak_d'], bev=0.01)
        B.box(s * (w / 2 - 0.05), 0, 0, (0.09, 0.28, 0.04), M['iron'], bev=0.01)
    B.box(0, 0, 0.18, (w - 0.05, 0.27, 0.05), M['soil'], bev=0)
    for k in range(int(w * 26)):
        x = -w / 2 + 0.08 + (w - 0.16) * ((k * 0.61803) % 1); y = RNG.uniform(-0.11, 0.11); a = RNG.uniform(0, TAU)
        B.leaf((x, y, 0.21), (math.cos(a) * 0.6, math.sin(a) * 0.6, 1), RNG.uniform(0.13, 0.20), 0.030, 0.9, M['leaf' if k % 3 else 'leaf_y'], seg=2)
    for k in range(int(w * 8)):
        x = -w / 2 + 0.10 + (w - 0.20) * ((k * 0.7549) % 1); y = RNG.uniform(-0.10, 0.08); z = RNG.uniform(0.35, 0.42)
        B.tube([(x, y, 0.22), (x, y, z)], 0.006, M['leaf'], 4)
        m = M['flower' if k % 3 else 'flower_y']
        for j in range(5):
            a = TAU * j / 5
            B.ball(x + math.cos(a) * 0.026, y + math.sin(a) * 0.026, z, 0.021, m, 6, scale=(1, 1, 0.55), vary=0.06)
        B.ball(x, y, z + 0.008, 0.014, M['flower_y' if k % 3 else 'pot'], 6)


def lounge_props(M):
    lounge_board(M); lounge_dispenser(M); lounge_vending(M)
    bench(M, 21, 20.0, EDGE, 2.15, ('coral', 'teal'), plush=True)
    bench(M, 168, 18.5, -EDGE, 2.25, ('mustard', 'navy'))
    # The hollows between the hexagons and the closed tiles along the sides.
    ficus(M, 185, 47, 1.10, 0.44)
    floor_lamp(M, 185.5, 65, 1.36)
    snake_plant(M, 186, 82, 0.20, 0.32)
    big_leaf_plant(M, 7.5, 40)
    snake_plant(M, 7, 72, 0.20, 0.32, pot_mat='pot_w')
    big_leaf_plant(M, 53.5, 120, 0.25, 0.38, 13, 0.56, 'pot_b', 'leaf')
    floor_lamp(M, 55, 142, 1.36)
    ficus(M, 218, 107.5, 1.02, 0.42, 'pot_b', 280)
    snake_plant(M, 231, 118, 0.20, 0.32, pot_mat='pot')
    suitcase(M, 232, 138, 0.14, 0.52, 0.26, 0.46, M['case'])
    suitcase(M, 233, 150, -0.10, 0.44, 0.24, 0.34, M['case_b'])
    floor_lamp(M, 233.5, 164, 1.30, 1.9)
    flower_box(M, 144, 171.5, 1.25)
    for q in ((96, 193), (192, 193), (55, 171)):
        bollard(M, *q)
    # Low floor cushions, well clear of the logo: a partner sits on one (the walk height does not change).
    for (nx, ny), name in zip(CUSHIONS, ('teal', 'mustard', 'navy', 'coral')):
        B.at(nx, ny, RNG.uniform(-0.3, 0.3) + math.pi / 4)
        B.lathe(0, 0, 0.0, [(0, 0), (0.33, 0), (0.385, 0.022), (0.395, 0.048), (0.375, 0.076), (0.28, 0.094), (0.10, 0.088), (0, 0.078)], M[name], 28, vary=0.02)
        B.ring(0, 0, 0.049, 0.397, 0.012, M['paper'], seg=32, rseg=5, vary=0)
        B.ball(0, 0, 0.084, 0.026, M['paper'], 8, scale=(1, 1, 0.5), vary=0)
        for k in range(8):
            a = TAU * k / 8
            B.tube([(math.cos(a) * 0.05, math.sin(a) * 0.05, 0.089), (math.cos(a) * 0.22, math.sin(a) * 0.22, 0.099), (math.cos(a) * 0.36, math.sin(a) * 0.36, 0.084)], 0.004, M['paper'], 4, vary=0)


# ======================================================================================================
# Assembly
# ======================================================================================================
M = gym_materials() if GYM else lounge_materials()
FL = Build()
(gym_floor if GYM else lounge_floor)(FL, M)
if GYM:
    gym_bag(M); gym_lockers(M); gym_rack(M); gym_sign(M); gym_corner(M); gym_mat(M)
else:
    lounge_props(M)


def skirt(trim, panel, base):
    """The outer wall: a bright edge, a panel and a dark foot, down to the plinth."""
    B.frame = Matrix.Identity(4)
    pts = [Vector((*p, 0)) for p in LOCAL_OUTLINE]
    for i, a in enumerate(pts):
        b = pts[(i + 1) % len(pts)]
        for z0, z1, m in ((0.0, -0.035, trim), (-0.035, -0.19, panel), (-0.19, -0.248, base)):
            t = bmesh.new()
            q = [t.verts.new((p.x, p.y, z)) for p, z in ((a, z0), (a, z1), (b, z1), (b, z0))]
            f = t.faces.new(q); f.normal_update()
            mid = (a + b) / 2 + f.normal * 0.05
            if inside(mid.x, mid.y, LOCAL_OUTLINE):
                f.normal_flip()
            B.add(t, m, vary=0.03, grain=0)


RIMS = []


def rim(M):
    """Edging strips, each in its own turned frame so its box hugs the edge."""
    pts = [Vector((*p, 0)) for p in LOCAL_OUTLINE]
    for i, a in enumerate(pts):
        b = pts[(i + 1) % len(pts)]; d = b - a
        fr = Matrix.Translation((a + b) / 2) @ Matrix.Rotation(math.atan2(d.y, d.x), 4, 'Z')
        side = 1 if inside(*(fr @ Vector((0, 0.05, 0))).xy, LOCAL_OUTLINE) else -1
        B.frame, B.part = fr, RIM + i
        L = d.length
        B.box(0, side * 0.055, 0, (L - 0.02, 0.10, 0.034), M['kerb'], bev=0.012)
        for k in range(int(L / 0.55)):
            B.box((k + 0.5) / int(L / 0.55) * L - L / 2, side * 0.055, 0.030, (0.16, 0.035, 0.009), M['yellow'], bev=0.003)
        RIMS.append(fr)
    B.part, B.frame = STATIC, Matrix.Identity(4)


if GYM:
    skirt(M['yellow'], M['steel'], M['black']); rim(M)
else:
    skirt(M['brass'], M['oak'], M['oak_d'])


def to_object(bm, name, angle=38):
    me = bpy.data.meshes.new(name); bm.to_mesh(me)
    for m in MATS:
        me.materials.append(m)
    me.shade_smooth(); me.set_sharp_from_angle(angle=math.radians(angle))
    o = bpy.data.objects.new(name, me); scene.collection.objects.link(o); o.parent = root
    return o


floor = to_object(FL.bm, 'floor-detail')
props = to_object(B.bm, 'props-all')
sew = to_object(SEW.bm, 'bag-stitches') if SEW.bm.faces else None


def drop_held(me):
    bm = bmesh.new(); bm.from_mesh(me); pl = bm.faces.layers.int['part']
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f[pl] == HELD], context='FACES'); bm.to_mesh(me); bm.free()


sheet = props.data.copy(); drop_held(props.data)                 # `sheet` still has the places held on the texture sheet
print('CAGE_TRIS props', sum(len(p.vertices) - 2 for p in props.data.polygons), 'floor detail', sum(len(p.vertices) - 2 for p in floor.data.polygons))

# Nothing taller than 12 cm of a walk tile may stand on ground a partner walks on.
import json
grid = json.load(open(os.path.join(os.path.dirname(__file__), '..', 'src', 'data', 'championship', 'catalogs', 'raising-ground.r1.json'), encoding='utf-8'))
field_row = next(f for f in grid['fields'] if f['definitionIndex'] == (30 if GYM else 35))
flat = [run[1] == 1 and run[2] == 0 for run in field_row['runs'] for _ in range(run[0])]     # [count, owner, type, distance]
WALK = [flat[r * field_row['width']:(r + 1) * field_row['width']] for r in range(field_row['height'])]
hits = {}
for v in props.data.vertices:
    nx, ny = native(v.co)
    cx, cy = int(nx // 8), int(ny // 8)
    if 0.12 < v.co.z < 0.9 and 0 <= cy < len(WALK) and 0 <= cx < len(WALK[0]) and WALK[cy][cx]:
        hits[(cx, cy)] = hits.get((cx, cy), 0) + 1
print('CAGE_WALK_HITS', {f'{k[0]},{k[1]}': n for k, n in sorted(hits.items())})

world = bpy.data.worlds.new('w'); world.use_nodes = True; scene.world = world
sky = world.node_tree.nodes['Background']
scene.render.engine = 'CYCLES'
try:
    prefs = bpy.context.preferences.addons['cycles'].preferences
    prefs.compute_device_type = 'OPTIX'; prefs.get_devices()
    for dv in prefs.devices:
        dv.use = dv.type == 'OPTIX'
    scene.cycles.device = 'GPU'
except Exception as exc:
    print('GPU unavailable', exc)
scene.cycles.samples = args.samples
scene.cycles.use_denoising = True
scene.cycles.use_auto_tile = True
scene.cycles.tile_size = 512


def camera(name, location, rotation, scale, parent=None):
    cd = bpy.data.cameras.new(name); cd.type = 'ORTHO'; cd.ortho_scale = scale; cd.clip_end = 200
    o = bpy.data.objects.new(name, cd); scene.collection.objects.link(o); o.parent = parent
    o.location, o.rotation_euler = location, rotation
    return o


def encode(a):
    a = np.clip(a, 0, 1)
    return np.where(a <= 0.0031308, a * 12.92, 1.055 * np.power(np.maximum(a, 1e-8), 1 / 2.4) - 0.055)


def save_png(path, rgb):
    """rgb: float array (H, W, 3), already display-encoded, row 0 at the bottom."""
    h, w = rgb.shape[:2]
    img = bpy.data.images.new(os.path.basename(path), w, h, alpha=False)
    px = np.ones((h, w, 4), dtype=np.float32); px[..., :3] = rgb
    img.pixels.foreach_set(px.ravel()); img.filepath_raw = path; img.file_format = 'PNG'; img.save()
    return img


if args.preview:
    sky.inputs[0].default_value = (0.55, 0.60, 0.78, 1); sky.inputs[1].default_value = 0.75
    sun = bpy.data.lights.new('sun', 'SUN'); sun.energy = 3.4; sun.color = (1.0, 0.93, 0.80); sun.angle = math.radians(3)
    so = bpy.data.objects.new('sun', sun); scene.collection.objects.link(so)
    so.rotation_euler = Vector((-15, -8, 35)).normalized().to_track_quat('Z', 'Y').to_euler()
    bpy.context.view_layer.update()
    pitch = math.radians(40)
    target = root.matrix_world @ P(FIELD_W / 2, FIELD_H / 2, 0.4)
    d = Vector((math.cos(pitch) / math.sqrt(2), -math.cos(pitch) / math.sqrt(2), math.sin(pitch)))
    scene.camera = camera('view', target + d * 60, (-d).to_track_quat('-Z', 'Y').to_euler(), 7.2 if GYM else 16.0)
    scene.render.resolution_x, scene.render.resolution_y = (1500, 1500) if GYM else (1800, 1400)
    scene.render.film_transparent = True
    scene.view_settings.view_transform = 'Standard'
    scene.render.filepath = os.path.join(args.out, f'{FIELD}_preview.png')
    bpy.ops.render.render(write_still=True)
    bpy.data.objects.remove(so)

if args.no_bake:
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(args.out, f'{FIELD}.blend'))
    print('CAGE_DONE', FIELD, 'preview only'); sys.exit(0)

# ---- the floor picture: straight down, even light, with the props' contact shade ---------------------
sky.inputs[0].default_value = (1, 1, 1, 1); sky.inputs[1].default_value = 1.0
scene.view_settings.view_transform = 'Raw'
scene.render.film_transparent = False
fw, fh = FIELD_W / 16, FIELD_H / (16 * S52)
cam = camera('top', (fw / 2, -fh / 2, 30), (0, 0, 0), max(fw, fh), root)
scene.camera = cam
gw, gh = args.ground, args.ground
scene.render.resolution_x, scene.render.resolution_y = gw, gh
scene.render.resolution_percentage = 100
# Square texture over an oblong field: stretch through the pixel aspect.
ax, ay = fw / gw, fh / gh
if ax >= ay:
    scene.render.pixel_aspect_x, scene.render.pixel_aspect_y = ax / ay, 1
else:
    scene.render.pixel_aspect_x, scene.render.pixel_aspect_y = 1, ay / ax
props.visible_camera = False
if sew:
    sew.visible_camera = False
scene.render.image_settings.file_format = 'OPEN_EXR'; scene.render.image_settings.color_depth = '16'
passes = {}
for name in ('lit', 'colour'):
    if name == 'colour':
        for m in [*MATS, *(o.data.materials[0] for o in PRINTS)]:  # colour alone: every surface shows its base colour
            nt = m.node_tree; b = nt.nodes['Principled BSDF']; coat = nt.nodes.get('COAT')
            e = nt.nodes.new('ShaderNodeEmission'); nt.links.new(b.inputs['Base Color'].links[0].from_socket, e.inputs[0])
            nt.links.new(e.outputs[0], coat.inputs[2] if coat else nt.nodes['Material Output'].inputs['Surface'])
    path = os.path.join(args.out, f'{FIELD}_floor_{name}.exr')
    scene.render.filepath = path; bpy.ops.render.render(write_still=True)
    img = bpy.data.images.load(path); a = np.empty(gw * gh * 4, dtype=np.float32); img.pixels.foreach_get(a)
    passes[name] = a.reshape(gh, gw, 4)[..., :3].copy(); bpy.data.images.remove(img); os.remove(path)
shade = passes['lit'].mean(-1) / np.maximum(passes['colour'].mean(-1), 1e-3)
shade = np.clip(shade, 0, 1.05)
ground = passes['colour'] * (0.34 + 0.66 * np.clip(shade, 0, 1) ** 1.25)[..., None]
# Outside the outline: spread the edge colour, so filtering never brings in the void.
mask = passes['colour'].sum(-1) < 2.999
ys, xs = np.mgrid[0:gh, 0:gw]
poly = [((x / FIELD_W) * gw, (1 - y / FIELD_H) * gh) for x, y in OUTLINE]
ins = np.zeros((gh, gw), bool)
for i in range(len(poly)):
    (x0, y0), (x1, y1) = poly[i - 1], poly[i]
    cond = (y0 > ys + 0.5) != (y1 > ys + 0.5)
    with np.errstate(divide='ignore', invalid='ignore'):
        cross = (x1 - x0) * (ys + 0.5 - y0) / ((y1 - y0) or 1e-9) + x0
    ins ^= cond & (xs + 0.5 < cross)
fill, known = ground.copy(), ins.copy()
for _ in range(10):
    acc, cnt = np.zeros_like(fill), np.zeros(known.shape, np.float32)
    for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
        k = np.roll(known, (dy, dx), (0, 1)); acc += np.roll(fill, (dy, dx), (0, 1)) * k[..., None]; cnt += k
    new = (~known) & (cnt > 0)
    fill[new] = acc[new] / cnt[new][:, None]; known |= new
fill[~known] = ground[ins].mean(0)
ground_png = save_png(os.path.join(args.out, f'{FIELD}_ground.png'), encode(fill))
print('CAGE_GROUND', gw, gh)
for o in PRINTS:                                                 # it is in the picture now
    bpy.data.objects.remove(o)
props.visible_camera = True
if sew:
    sew.visible_camera = True

# ---- the props picture: one atlas, unseen faces kept small ------------------------------------------
props.data = sheet
bpy.context.view_layer.objects.active = props
for o in scene.objects:
    o.select_set(False)
props.select_set(True)
props.data.uv_layers.active = props.data.uv_layers['UVMap']
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=math.radians(62), island_margin=0.0, area_weight=0.0, correct_aspect=False, scale_to_bounds=False)
bpy.ops.uv.average_islands_scale()
bpy.ops.object.mode_set(mode='OBJECT')
bm = bmesh.new(); bm.from_mesh(props.data); bm.faces.ensure_lookup_table()
uvl = bm.loops.layers.uv['UVMap']; view = Vector((0, -math.cos(math.radians(40)), math.sin(math.radians(40))))
seen, islands = set(), 0
for f0 in bm.faces:
    if f0.index in seen:
        continue
    stack, isl = [f0], []; seen.add(f0.index)
    while stack:
        f = stack.pop(); isl.append(f)
        for lp in f.loops:
            other = lp.link_loop_radial_next
            g = other.face
            if g.index in seen:
                continue
            if (lp[uvl].uv - other.link_loop_next[uvl].uv).length < 1e-5 and (lp.link_loop_next[uvl].uv - other[uvl].uv).length < 1e-5:
                seen.add(g.index); stack.append(g)
    islands += 1
    best = max(f.normal.dot(view) for f in isl)
    top = max(v.co.z for f in isl for v in f.verts)
    k = 1.0 if best > 0.12 else 0.18
    if best > 0.12 and best < 0.35:
        k = 0.6
    if top < 0.03 and best > 0.9:
        k = 0.2
    if k < 1:
        c = sum((lp[uvl].uv for f in isl for lp in f.loops), Vector((0, 0))) / sum(len(f.loops) for f in isl)
        for f in isl:
            for lp in f.loops:
                lp[uvl].uv = c + (lp[uvl].uv - c) * k
bm.to_mesh(props.data); bm.free()
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT')
bpy.ops.uv.pack_islands(rotate=True, margin_method='ADD', margin=0.0016, shape_method='CONCAVE' if islands < 4000 else 'AABB')
bpy.ops.object.mode_set(mode='OBJECT')
drop_held(props.data)
SIZE = args.atlas
bakes = {}
floor.visible_camera = False
for m in MATS:
    nt = m.node_tree
    t = nt.nodes.new('ShaderNodeTexImage'); t.name = 'BAKE'
for name, kind in (('colour', 'EMIT'), ('ao', 'AO')):
    img = bpy.data.images.new(f'{FIELD}-{name}', SIZE, SIZE, alpha=False, float_buffer=True); img.colorspace_settings.name = 'Non-Color'
    for m in MATS:
        nt = m.node_tree; t = nt.nodes['BAKE']; t.image = img
        for x in nt.nodes:
            x.select = False
        t.select = True; nt.nodes.active = t
    scene.cycles.samples = 8 if name == 'colour' else 96
    scene.world.light_settings.distance = 0.9
    bpy.ops.object.bake(type=kind, margin=6, use_clear=True)
    a = np.empty(SIZE * SIZE * 4, dtype=np.float32); img.pixels.foreach_get(a); bakes[name] = a.reshape(SIZE, SIZE, 4)[..., :3].copy()
ao = np.clip(bakes['ao'].mean(-1), 0, 1)
atlas = bakes['colour'] * (0.40 + 0.60 * ao ** 1.1)[..., None]
atlas_png = save_png(os.path.join(args.out, f'{FIELD}_atlas.png'), encode(atlas))
print('CAGE_ATLAS islands', islands, 'filled', float((bakes['colour'].sum(-1) > 1e-4).mean()))


# ---- runtime materials and nodes ---------------------------------------------------------------------
def runtime(name, image=None, rough=0.7, metal=0.0, emit=False, flat=None):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    b.inputs['Roughness'].default_value, b.inputs['Metallic'].default_value = rough, metal
    if image:
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = image
        nt.links.new(t.outputs[0], b.inputs['Base Color'])
        if emit:
            nt.links.new(t.outputs[0], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = 0.35
    elif flat:
        b.inputs['Base Color'].default_value = (*lin(flat), 1)
    m.use_backface_culling = True
    return m


for o in list(scene.objects):
    if o.type in ('CAMERA', 'LIGHT') or o is floor:
        bpy.data.objects.remove(o)
RM = dict(ground=runtime(f'{FIELD}-floor', ground_png, 0.82), props=runtime(f'{FIELD}-props', atlas_png, 0.62), glow=runtime(f'{FIELD}-glow', atlas_png, 0.5, emit=True))

# The plate. In the gym this mesh is also what partners stand on, so the mat's two triangles live here,
# at the same corners and height as before; the padded mat covers them.
bm = bmesh.new(); uv = bm.loops.layers.uv.new('UVMap')
W2 = Matrix.Rotation(math.radians(45), 4, 'Z')                      # plate vertices are stored turned: its node keeps no transform
top = [bm.verts.new(W2 @ P(x, y, 0)) for x, y in OUTLINE]
f = bm.faces.new(top)
bmesh.ops.triangulate(bm, faces=[f], quad_method='BEAUTY', ngon_method='EAR_CLIP')
for f in bm.faces:
    if f.normal.z < 0:
        f.normal_flip()
if GYM:
    vs = [bm.verts.new((x, -z, MAT_TOP)) for x, z in MAT_XZ]
    for tri in ((1, 2, 0), (2, 3, 0)):                              # the published order: [b, c, a], [c, d, a]
        t = bm.faces.new([vs[i] for i in tri]); t.normal_update()
        if t.normal.z < 0:
            t.normal_flip()
inv = W2.inverted()
for f in bm.faces:
    for lp in f.loops:
        q = inv @ lp.vert.co
        lp[uv].uv = (q.x * 16 / FIELD_W, 1 + q.y * 16 * S52 / FIELD_H)
me = bpy.data.meshes.new(f'{FIELD}-runtime-static'); bm.to_mesh(me); bm.free()
me.materials.append(RM['ground'])
plate = bpy.data.objects.new(f'{FIELD}-runtime-static', me); scene.collection.objects.link(plate)

group = bpy.data.objects.new(f'{FIELD}-set-props', None); scene.collection.objects.link(group)
group.rotation_euler = (0, 0, math.radians(45))
unturn = Matrix.Rotation(math.radians(45), 4, 'Z')
lights = []
for l in LIGHTS:
    v = unturn @ P(*l['n']); c = lin(l['color'])
    lights += [round(v.x, 4), round(-v.y, 4), l['r'], l['k'], l['h'], l['halo'], *[round(x, 4) for x in c]]
group['cageLights'] = lights
if WATER:
    v = unturn @ P(*WATER)
    group['cageWater'] = [round(v.x, 4), round(v.z, 4), round(-v.y, 4)]


def take(part, name, mat, frame=None):
    bm = bmesh.new(); bm.from_mesh(props.data); pl = bm.faces.layers.int['part']
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f[pl] != part], context='FACES')
    if not bm.faces:
        bm.free(); return None
    for f in bm.faces:
        f.material_index = 0
    if frame is not None:
        bm.transform(frame.inverted())
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    for layer in ('grain',):
        if layer in me.uv_layers:
            me.uv_layers.remove(me.uv_layers[layer])
    for a in [a.name for a in me.attributes if a.name in ('part', 'tint')]:
        me.attributes.remove(me.attributes[a])
    me.materials.clear(); me.materials.append(RM[mat])
    me.set_sharp_from_angle(angle=math.radians(38))
    o = bpy.data.objects.new(name, me); scene.collection.objects.link(o); o.parent = group
    if frame is not None:
        o.matrix_local = frame
    return o


if sew:                                                          # every stitch shows one spot of the bag's own dark red
    uv = props.data.uv_layers['UVMap'].data; part = props.data.attributes['part'].data; best = (0, None)
    for f in props.data.polygons:
        if part[f.index].value == BAG and f.material_index == M['redd']:
            q = [Vector(uv[i].uv) for i in f.loop_indices]; size = abs(sum(a.cross(b) for a, b in zip(q, q[1:] + q[:1]))) / 2
            if size > best[0]:
                best = (size, sum(q, Vector((0, 0))) / len(q))
    for lp in sew.data.uv_layers['UVMap'].data:
        lp.uv = best[1]
    print('CAGE_SEW', len(sew.data.polygons), 'faces at', [round(v * SIZE, 1) for v in best[1]], 'from a face of', round(best[0] * SIZE * SIZE, 1), 'pixels')
    for o in scene.objects:
        o.select_set(o in (props, sew))
    bpy.context.view_layer.objects.active = props; bpy.ops.object.join()

keep = [plate, group, take(STATIC, f'{FIELD}-set-props-static', 'props'), take(GLOW, f'{FIELD}-set-props-glow', 'glow')]
keep[-1]['cageProp'] = 'glow'
if GYM:
    bag = take(BAG, f'{FIELD}-set-props-bag', 'props', Matrix.Translation(P(*BAG_NATIVE, BAG_HOOK))); bag['cageProp'] = 'bag'; keep.append(bag)
    keep += [take(RIM + i, f'{FIELD}-set-props-rim-joint-e{i}', 'props', fr) for i, fr in enumerate(RIMS)]
bpy.data.objects.remove(props); bpy.data.objects.remove(root)
for o in scene.objects:
    o.select_set(o in keep)


def export(name, draco):
    path = os.path.join(args.out, name)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_yup=True, export_apply=False, export_texcoords=True,
                              export_normals=True, export_materials='EXPORT', export_image_format='WEBP', export_image_quality=92,
                              export_draco_mesh_compression_enable=draco, export_draco_mesh_compression_level=6, export_draco_position_quantization=14,
                              export_draco_normal_quantization=9, export_draco_texcoord_quantization=12,
                              export_animations=False, export_extras=True, export_cameras=False, export_lights=False)
    data = open(path, 'rb').read(); os.remove(path)
    n = int.from_bytes(data[12:16], 'little')
    return json.loads(data[20:20 + n]), data[20 + n + 8:]


# The props are compressed; the plate keeps its exact float corners, because partners are placed on them.
raw, raw_bin = export('raw.glb', False)
doc, blob = export('draco.glb', True)
node0 = doc['nodes'][doc['scenes'][0]['nodes'][0]]
if node0.get('name') != f'{FIELD}-runtime-static' or doc['scenes'][0]['nodes'][0] != 0:
    order = doc['scenes'][0]['nodes']; k = next(i for i, n in enumerate(doc['nodes']) if n.get('name') == f'{FIELD}-runtime-static')
    print('CAGE_NODE_ORDER', order, 'plate at', k); raise SystemExit('The plate must be node 0')
pr, src = doc['meshes'][node0['mesh']]['primitives'][0], raw['meshes'][raw['nodes'][0]['mesh']]['primitives'][0]
assert node0['mesh'] == 0 and raw['nodes'][0]['name'] == node0['name']
pr['extensions'].pop('KHR_draco_mesh_compression')
if not pr['extensions']:
    del pr['extensions']
blob = bytearray(blob)
for sem, ai in [*pr['attributes'].items(), ('INDEX', pr['indices'])]:
    a = raw['accessors'][src['indices'] if sem == 'INDEX' else src['attributes'][sem]]; v = raw['bufferViews'][a['bufferView']]
    chunk = raw_bin[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']]
    blob += b'\0' * (-len(blob) % 4)
    doc['bufferViews'].append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': len(chunk), 'target': 34963 if sem == 'INDEX' else 34962})
    blob += chunk
    acc = {k: v for k, v in a.items() if k != 'bufferView'}; acc['bufferView'] = len(doc['bufferViews']) - 1
    doc['accessors'][ai] = acc
blob += b'\0' * (-len(blob) % 4)
doc['buffers'][0]['byteLength'] = len(blob)
doc['asset']['generator'] = 'Championship scripts/build-cage-batch1-maps.py'
js = json.dumps(doc, separators=(',', ':'), ensure_ascii=False).encode(); js += b' ' * (-len(js) % 4)
u4 = lambda n: n.to_bytes(4, 'little')
glb = b'glTF' + u4(2) + u4(12 + 8 + len(js) + 8 + len(blob)) + u4(len(js)) + b'JSON' + js + u4(len(blob)) + b'BIN\0' + bytes(blob)
out = os.path.join(args.out, f'{FIELD}.glb'); open(out, 'wb').write(glb)
print('CAGE_GLB', out, len(glb), {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in keep if o.type == 'MESH'})
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(args.out, f'{FIELD}.blend'))
print('CAGE_DONE', FIELD)
