"""The toolkit of the modelled ranch cages: materials, a mesh builder, floors, edging, baking and the GLB export.

A cage script calls setup() once, builds its floor and props with `kit.B`, and ends with finish().
Space: the field's own native pixels (8 px walk tiles) with height in world units. The root is turned 45
degrees, so local +X is screen right, local -Y is toward the camera, and the export lands in the ranch's XZ plane.

Nodes the ranch reads (glTF extras -> userData):
  cageProp   'glow' for lamp, sign and screen faces; otherwise the way a moving part answers (see move())
  propId     which piece of furniture a moving part belongs to
  cageLights on the props' parent: [x, z, radius, strength, height, halo, r, g, b] per lamp, flat
  cageWater  on the same node: [x, height, z] of a dispenser's bottle
"""
import json
import math
import os
import random

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

S52 = math.sin(math.radians(52))
TAU = math.tau
EDGE = math.atan2(24 / (16 * S52), 3)            # the slope of a hexagon's upper edges on the ground
RNG = random.Random()
FIELD, FIELD_W, FIELD_H, OUTLINE, LOCAL_OUTLINE = '', 0, 0, [], []
MATS, MAT_INDEX, LIGHTS, WATER, MOVES = [], {}, [], [], []
STATIC, GLOW, HELD, MOVE = 0, 2, 3, 100                               # HELD: only keeps a place on the texture sheet, never shown (see SEW)
LIT = ('holo', 'arc', 'beacon', 'cell', 'bulb', 'charge', 'flame')              # moving parts that shine
AXES_OF_FURNITURE = False                                              # what move() means by "no rot": the map's axes (batch 2) or those of the piece it stands in
EXPORT = False                                                         # True while a game model is built: light, gas and bubbles leave as data
FLOW, VAPOUR = [], []                                                  # rows of numbers for ranchCageAmbient.js
SPOTS = {}                                                              # things to look into that have no part of their own: id -> x, y, z, w, h, r, g, b
scene = root = B = SEW = None                                          # SEW: work added to a finished cage; it borrows its colour from the sheet and takes no place on it


def setup(field, size, outline, seed):
    """One cage per run: an empty scene, the turned root and the outline in native pixels."""
    global FIELD, FIELD_W, FIELD_H, scene, root, B, SEW
    FIELD, (FIELD_W, FIELD_H) = field, size
    OUTLINE[:] = outline
    LOCAL_OUTLINE[:] = [(P(x, y).x, P(x, y).y) for x, y in outline]
    RNG.seed(seed)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    root = bpy.data.objects.new(FIELD, None)
    scene.collection.objects.link(root)
    root.rotation_euler = (0, 0, math.radians(45))
    B, SEW = Build(), Build()
    return B


def P(nx, ny, z=0.0):
    return Vector((nx / 16, -ny / (16 * S52), z))


def native(v):
    return (v.x * 16, -v.y * 16 * S52)


def move(prop, kind, pivot, rot=None, **extras):
    """Begin a moving part: everything added until rest() turns or slides as one piece about `pivot` (local XYZ).
    Its own axes are turned by `rot`; without one see AXES_OF_FURNITURE."""
    if rot is None:
        rot = math.atan2(B.frame[1][0], B.frame[0][0]) if AXES_OF_FURNITURE else 0.0
    MOVES.append(dict(prop=prop, kind=kind, frame=Matrix.Translation(pivot) @ Matrix.Rotation(rot, 4, 'Z'), extras=extras))
    B.part = MOVE + len(MOVES) - 1


def rest():
    B.part = STATIC


# ---- materials: flat colour plus painted-in surface detail (grain, speckle, wear) --------------------
def lin(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return [(v / 12.92) if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in c]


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


# ---- floors: real tiles and boards, drawn from above into one texture --------------------------------
def inside(x, y, poly):
    hit = False
    for i in range(len(poly)):
        (x0, y0), (x1, y1) = poly[i - 1], poly[i]
        if (y0 > y) != (y1 > y) and x < (x1 - x0) * (y - y0) / (y1 - y0) + x0:
            hit = not hit
    return hit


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


def light(nx, ny, r, color, k=1.0, h=0.0, halo=0.0):
    """A floor pool of radius r and, when halo > 0, a soft glow round the lamp at height h."""
    LIGHTS.append(dict(n=(nx, ny), r=r, color=color, k=k, h=h, halo=halo))


def grout(F, mat):
    x0, x1 = -1, FIELD_W / 16 + 1; y0, y1 = -FIELD_H / (16 * S52) - 1, 1
    F.box((x0 + x1) / 2, (y0 + y1) / 2, -0.05, (x1 - x0, y1 - y0, 0.075), mat, bev=0, vary=0)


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


def to_object(bm, name, angle=38):
    me = bpy.data.meshes.new(name); bm.to_mesh(me)
    for m in MATS:
        me.materials.append(m)
    me.shade_smooth(); me.set_sharp_from_angle(angle=math.radians(angle))
    o = bpy.data.objects.new(name, me); scene.collection.objects.link(o); o.parent = root
    return o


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


def take(props, group, RM, part, name, mat, frame=None):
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


def export(args, name, draco):
    path = os.path.join(args.out, name)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_yup=True, export_apply=False, export_texcoords=True,
                              export_normals=True, export_materials='EXPORT', export_image_format='WEBP', export_image_quality=92,
                              export_draco_mesh_compression_enable=draco, export_draco_mesh_compression_level=6, export_draco_position_quantization=14,
                              export_draco_normal_quantization=9, export_draco_texcoord_quantization=12,
                              export_animations=False, export_extras=True, export_cameras=False, export_lights=False)
    data = open(path, 'rb').read(); os.remove(path)
    n = int.from_bytes(data[12:16], 'little')
    return json.loads(data[20:20 + n]), data[20 + n + 8:]


def walk_hits(props, repo, definition):
    """Vertices standing 12 to 90 cm over a tile a partner walks on: a design check, printed and never fatal."""
    grid = json.load(open(os.path.join(repo, 'src/data/championship/catalogs/raising-ground.r1.json'), encoding='utf-8'))
    row = next(f for f in grid['fields'] if f['definitionIndex'] == definition)
    flat = [run[1] == 1 and run[2] == 0 for run in row['runs'] for _ in range(run[0])]     # [count, owner, type, distance]
    walk = [flat[r * row['width']:(r + 1) * row['width']] for r in range(row['height'])]
    hits = {}
    for v in props.data.vertices:
        nx, ny = native(v.co)
        cx, cy = int(nx // 8), int(ny // 8)
        if 0.12 < v.co.z < 0.9 and 0 <= cy < len(walk) and 0 <= cx < len(walk[0]) and walk[cy][cx]:
            hits[(cx, cy)] = hits.get((cx, cy), 0) + 1
    print('CAGE_WALK_HITS', {f'{k[0]},{k[1]}': n for k, n in sorted(hits.items())})


TRAVELS = ('cargo', 'arm', 'fork')                                   # what leaves its place must not leave its shade behind


def drop_held(me):
    bm = bmesh.new(); bm.from_mesh(me); pl = bm.faces.layers.int['part']
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f[pl] == HELD], context='FACES'); bm.to_mesh(me); bm.free()


def sew_on(props, sew, ao):
    """Join the added work to the props: every piece shows one spot of its own material on the sheet, the lightest and
    largest face that has it."""
    size, uv, spots = len(ao), props.data.uv_layers['UVMap'].data, {}
    for f in props.data.polygons:
        q = [Vector(uv[i].uv) for i in f.loop_indices]; area = abs(sum(a.cross(b) for a, b in zip(q, q[1:] + q[:1]))) / 2 * size * size
        at = sum(q, Vector((0, 0))) / len(q)                         # first of all room for one clean pixel and its neighbours
        rank = (area > 9, round(float(ao[int(at.y * size) % size, int(at.x * size) % size]), 1), area)
        if f.material_index not in spots or rank > spots[f.material_index][0]:
            spots[f.material_index] = (rank, at)
    uv = sew.data.uv_layers['UVMap'].data
    for f in sew.data.polygons:
        for i in f.loop_indices:
            uv[i].uv = spots[f.material_index][1]
    print('CAGE_SEW', len(sew.data.polygons), 'faces; shade, pixels and place of each spot:',
          {MATS[k].name: (spots[k][0][1], round(spots[k][0][2], 1), [round(v * size, 1) for v in spots[k][1]]) for k in {f.material_index for f in sew.data.polygons}})
    for o in scene.objects:
        o.select_set(o in (props, sew))
    bpy.context.view_layer.objects.active = props; bpy.ops.object.join()


def aside(props, dz):
    """Lift the travelling parts out of the scene while shade is baked, and bring them back."""
    bm = bmesh.new(); bm.from_mesh(props.data); pl = bm.faces.layers.int['part']
    far = {MOVE + i for i, m in enumerate(MOVES) if m['kind'] in TRAVELS}
    for v in {v for f in bm.faces if f[pl] in far for v in f.verts}:
        v.co.z += dz
    bm.to_mesh(props.data); bm.free()


def finish(args, F, definition, repo, generator, view_scale, view_size=(1800, 1400)):
    """Bake the floor and the props to one picture each, and write the GLB (plate = node 0, props compressed)."""
    global root
    floor = to_object(F.bm, 'floor-detail')
    props = to_object(B.bm, 'props-all')
    sew = to_object(SEW.bm, 'props-added') if SEW.bm.faces else None; sheet = None
    if any(p.value == HELD for p in props.data.attributes['part'].data):
        sheet = props.data.copy(); drop_held(props.data)             # `sheet` still has the places held on the texture sheet
    print('CAGE_TRIS props', sum(len(p.vertices) - 2 for p in props.data.polygons), 'floor detail', sum(len(p.vertices) - 2 for p in floor.data.polygons))
    walk_hits(props, repo, definition)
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


    if args.preview:
        sky.inputs[0].default_value = (0.55, 0.60, 0.78, 1); sky.inputs[1].default_value = 0.75
        sun = bpy.data.lights.new('sun', 'SUN'); sun.energy = 3.4; sun.color = (1.0, 0.93, 0.80); sun.angle = math.radians(3)
        so = bpy.data.objects.new('sun', sun); scene.collection.objects.link(so)
        so.rotation_euler = Vector((-15, -8, 35)).normalized().to_track_quat('Z', 'Y').to_euler()
        bpy.context.view_layer.update()
        pitch = math.radians(40)
        target = root.matrix_world @ P(FIELD_W / 2, FIELD_H / 2, 0.4)
        d = Vector((math.cos(pitch) / math.sqrt(2), -math.cos(pitch) / math.sqrt(2), math.sin(pitch)))
        scene.camera = camera('view', target + d * 60, (-d).to_track_quat('-Z', 'Y').to_euler(), view_scale)
        scene.render.resolution_x, scene.render.resolution_y = view_size
        scene.render.film_transparent = True
        scene.view_settings.view_transform = 'Standard'
        scene.render.filepath = os.path.join(args.out, f'{FIELD}_preview.png')
        bpy.ops.render.render(write_still=True)
        bpy.data.objects.remove(so)

    if args.no_bake:
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(args.out, f'{FIELD}.blend'))
        print('CAGE_DONE', FIELD, 'preview only'); return

    # ---- the floor picture: straight down, even light, with the props' contact shade ---------------------
    sky.inputs[0].default_value = (1, 1, 1, 1); sky.inputs[1].default_value = 1.0
    scene.view_settings.view_transform = 'Raw'
    scene.render.film_transparent = False
    fw, fh = FIELD_W / 16, FIELD_H / (16 * S52)
    cam = camera('top', (fw / 2, -fh / 2, 30), (0, 0, 0), max(fw, fh), root)
    scene.camera = cam
    gw, gh = args.ground, getattr(args, 'ground_h', 0) or args.ground
    scene.render.resolution_x, scene.render.resolution_y = gw, gh
    scene.render.resolution_percentage = 100
    # Square texture over an oblong field: stretch through the pixel aspect.
    ax, ay = fw / gw, fh / gh
    if ax >= ay:
        scene.render.pixel_aspect_x, scene.render.pixel_aspect_y = ax / ay, 1
    else:
        scene.render.pixel_aspect_x, scene.render.pixel_aspect_y = 1, ay / ax
    props.visible_camera = False; aside(props, 80)
    if sew:
        sew.visible_camera = False
    scene.render.image_settings.file_format = 'OPEN_EXR'; scene.render.image_settings.color_depth = '16'
    passes = {}
    for name in ('lit', 'colour'):
        if name == 'colour':
            for m in MATS:                                           # colour alone: every surface shows its base colour
                nt = m.node_tree; b = nt.nodes['Principled BSDF']; out = nt.nodes['Material Output']
                e = nt.nodes.new('ShaderNodeEmission'); nt.links.new(b.inputs['Base Color'].links[0].from_socket, e.inputs[0])
                nt.links.new(e.outputs[0], out.inputs['Surface'])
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
    props.visible_camera = True
    if sew:
        sew.visible_camera = True
    if sheet:
        props.data = sheet; aside(props, 80)

    # ---- the props picture: one atlas, unseen faces kept small ------------------------------------------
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
    if sheet:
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
    aside(props, -80); ao = np.clip(bakes['ao'].mean(-1), 0, 1)
    atlas = bakes['colour'] * (0.40 + 0.60 * ao ** 1.1)[..., None]
    atlas_png = save_png(os.path.join(args.out, f'{FIELD}_atlas.png'), encode(atlas))
    print('CAGE_ATLAS islands', islands, 'filled', float((bakes['colour'].sum(-1) > 1e-4).mean()))


    # ---- runtime materials and nodes ---------------------------------------------------------------------
    for o in list(scene.objects):
        if o.type in ('CAMERA', 'LIGHT') or o is floor:
            bpy.data.objects.remove(o)
    RM = dict(ground=runtime(f'{FIELD}-floor', ground_png, 0.82), props=runtime(f'{FIELD}-props', atlas_png, 0.62), glow=runtime(f'{FIELD}-glow', atlas_png, 0.5, emit=True))

    # The plate: the bare outline, the ground partners stand on.
    bm = bmesh.new(); uv = bm.loops.layers.uv.new('UVMap')
    W2 = Matrix.Rotation(math.radians(45), 4, 'Z')                      # plate vertices are stored turned: its node keeps no transform
    top = [bm.verts.new(W2 @ P(x, y, 0)) for x, y in OUTLINE]
    f = bm.faces.new(top)
    bmesh.ops.triangulate(bm, faces=[f], quad_method='BEAUTY', ngon_method='EAR_CLIP')
    for f in bm.faces:
        if f.normal.z < 0:
            f.normal_flip()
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
    if FLOW:
        group['cageFlows'] = [round(v, 4) for v in FLOW]
    if VAPOUR:
        group['cageVapour'] = [round(v, 4) for v in VAPOUR]
    if SPOTS:
        group['cageSpots'] = {k: [round(v, 4) for v in row] for k, row in SPOTS.items()}
    if WATER:
        v = unturn @ P(*WATER)
        group['cageWater'] = [round(v.x, 4), round(v.z, 4), round(-v.y, 4)]


    if sew:
        sew_on(props, sew, ao)
    keep = [plate, group, take(props, group, RM, STATIC, f'{FIELD}-set-props-static', 'props'), take(props, group, RM, GLOW, f'{FIELD}-set-props-glow', 'glow')]
    keep[-1]['cageProp'] = 'glow'
    for i, m in enumerate(MOVES):
        o = take(props, group, RM, MOVE + i, f"{FIELD}-set-props-{m['prop']}-{m['kind']}", 'glow' if m['kind'] in LIT else 'props', m['frame'])
        o['cageProp'], o['propId'] = m['kind'], m['prop']
        for k, v in m['extras'].items():
            o[k] = v
        keep.append(o)
    bpy.data.objects.remove(props); bpy.data.objects.remove(root)
    for o in scene.objects:
        o.select_set(o in keep)


    # The props are compressed; the plate keeps its exact float corners, because partners are placed on them.
    raw, raw_bin = export(args, 'raw.glb', False)
    doc, blob = export(args, 'draco.glb', True)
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
    doc['asset']['generator'] = generator
    js = json.dumps(doc, separators=(',', ':'), ensure_ascii=False).encode(); js += b' ' * (-len(js) % 4)
    u4 = lambda n: n.to_bytes(4, 'little')
    glb = b'glTF' + u4(2) + u4(12 + 8 + len(js) + 8 + len(blob)) + u4(len(js)) + b'JSON' + js + u4(len(blob)) + b'BIN\0' + bytes(blob)
    out = os.path.join(args.out, f'{FIELD}.glb'); open(out, 'wb').write(glb)
    print('CAGE_GLB', out, len(glb), {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in keep if o.type == 'MESH'})
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(args.out, f'{FIELD}.blend'))
    print('CAGE_DONE', FIELD)
