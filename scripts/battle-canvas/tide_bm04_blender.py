"""Blender step of the BM04 tide pilot: the seven round stone daises that rise out of the flooded lagoon,
the two coral walls that rise out of the water with them, and the ice floes that ice moves freeze
(Owner 2026-12-08: cover made in Blender in the field's own style, rising with the field effect and
breakable; 「7個小圓臺當作跳台」「圓台可以不規則排列嗎」; a reference of round stands of every size in an
open sea, 「像這種感覺」; 「水要能導電跟結冰」).

    blender -b --factory-startup --python scripts/battle-canvas/tide_bm04_blender.py -- \
        --work <work dir> --blend <tide-master.blend> [--samples 96]

Same locked 52 degree orthographic camera, sun and stylised ramps as the arena canvases (kit.py), so the
pieces sit in the lagoon picture as if they were painted with it.  Every render is one small border
crop of the canvas at the base scale (1 px = 1 game px) on a transparent film, and render.json gives
where each crop sits in the play area:

  dais-<id>.png          one dais, no shadow (the game raises it out of the water by revealing it)
  dais-<id>-shadow.png   its shadow on the water, alone
  dais-<id>-rise-<j>.png j = 1..5: the dais j/6 of the way out of the water, waterline and shadow included
                         (the game steps through them as the tide warns, and back as the water drains)
  wall-<k>-<state>.png   a coral wall standing in the water: intact, cracked (below half), rubble
  wall-<k>-shadow.png    the intact wall's shadow on the water
  wall-<k>-rise-<j>.png  the intact wall part way out of the water, as for the daises
  floe-<k>-slab.png      a cell of floe ice (whole: 0-5, cracking: 6-7), drawn a little over its cell
  floe-<k>-top.png       the same cell's flat top alone, drawn over every slab so a floe reads as one piece

A dais's walkable top shows exactly on its cells (a circle of its radius around its centre); its faces
hang below it down to the water.  A wall's foot shows on its own cells at the waterline.
"""
import argparse
import json
import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector
from mathutils import geometry as mgeo

sys.path.insert(0, str(Path(__file__).resolve().parent))
import canvaslib as C  # noqa: E402
from kit import Kit, P  # noqa: E402

CELL = 32
WET = .17           # the water-darkened band at the foot of a dais
# RELAY_TIDE_PLATFORMS (centre in cell corners, radius in cells, rise in world units) and RELAY_TIDE_COVER, landscape.
DAISES = [('H1', (11, 18), 3, .5), ('P1', (18.5, 21.5), 2.5, .6), ('Q1', (21, 15), 2, .45), ('C', (26, 20), 3, .95),
          ('Q2', (31, 25), 2, .45), ('P2', (33.5, 18.5), 2.5, .6), ('H2', (41, 22), 3, .5)]
WALLS = [(14, 11, 2, 1), (36, 28, 2, 1)]
FLOE_TOP = .07      # a floe's top over the water
RISE_FRAMES = 6     # dais-<id>-rise-1..5 and wall-<k>-rise-1..5 show a piece part way out of the water
WALL_TALL = 1.45    # a coral wall's height, world units (the tallest finger)
FLOE_SPOTS = [(80 + 70 * k, 70) for k in range(8)]   # where the floe tiles are modelled (off in a corner)
FLOE_WHOLE = 6      # floe tiles 0-5 are whole ice, 6-7 cracking


def under(X, Y, z_top, z, ox=0.0, oy=0.0):
    """World point at height z straight under the point that shows at (X, Y) at height z_top, pushed (ox, oy) screen px."""
    return P(X + ox, Y + oy + C.LIFT * (z_top - z), z)


def radial(cx, cy, X, Y, px):
    """A push of ``px`` screen px straight out from the centre (depth squashed as the ground is)."""
    dx, dy = X - cx, Y - cy
    d = math.hypot(dx, dy) or 1.0
    return dx / d * px, dy / d * px * .78


def flagstone(K, name, shade_rgb, lit_rgb, cells=1.5, seam=.05, seam_dark=.66, mottle=.07):
    """K.ramp with the lagoon floor's own cracked-slab pattern laid over it: the daises are the floor, raised.

    A Voronoi distance-to-edge darkens thin seams between plates, and each plate gets its own slight
    tone, so the level top reads as cut stone instead of one flat colour.
    """
    mat = K.ramp(name, shade_rgb, lit_rgb, ramp=(-.25, .75), mottle=mottle, scale=3.0, grain=.03)
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    light = next(n for n in nodes if n.bl_idname == 'ShaderNodeEmission')
    colour = light.inputs['Color'].links[0].from_socket
    geometry = nodes.new('ShaderNodeTexCoord')       # object space: the pattern moves with a dais as it rises
    voronoi = nodes.new('ShaderNodeTexVoronoi')
    voronoi.feature = 'DISTANCE_TO_EDGE'
    voronoi.inputs['Scale'].default_value = cells
    voronoi.inputs['Randomness'].default_value = .85
    links.new(geometry.outputs['Object'], voronoi.inputs['Vector'])
    seams = nodes.new('ShaderNodeMapRange')
    seams.inputs['From Min'].default_value = 0.0
    seams.inputs['From Max'].default_value = seam
    seams.inputs['To Min'].default_value = seam_dark
    seams.inputs['To Max'].default_value = 1.0
    links.new(voronoi.outputs['Distance'], seams.inputs['Value'])
    plates = nodes.new('ShaderNodeTexVoronoi')
    plates.inputs['Scale'].default_value = cells
    plates.inputs['Randomness'].default_value = .85
    links.new(geometry.outputs['Object'], plates.inputs['Vector'])
    tone = nodes.new('ShaderNodeMapRange')
    tone.inputs['From Min'].default_value = 0.0
    tone.inputs['From Max'].default_value = 1.0
    tone.inputs['To Min'].default_value = .9
    tone.inputs['To Max'].default_value = 1.06
    bw = nodes.new('ShaderNodeRGBToBW')
    links.new(plates.outputs['Color'], bw.inputs['Color'])
    links.new(bw.outputs['Val'], tone.inputs['Value'])
    both = nodes.new('ShaderNodeMath')
    both.operation = 'MULTIPLY'
    links.new(seams.outputs['Result'], both.inputs[0])
    links.new(tone.outputs['Result'], both.inputs[1])
    targets = [link.to_socket for link in mat.node_tree.links if link.from_socket == colour]
    scaled = nodes.new('ShaderNodeVectorMath')
    scaled.operation = 'SCALE'
    links.new(colour, scaled.inputs[0])
    links.new(both.outputs['Value'], scaled.inputs['Scale'])
    for socket in targets:
        links.new(scaled.outputs['Vector'], socket)
    return mat


def ring_faces(K, n, rings, slots, name, faces, mats, base=0):
    """Quads (split into triangles) between consecutive rings of ``n`` points each."""
    for ring, slot in zip(range(rings - 1), slots):
        a = base + ring * n
        for k in range(n):
            j = (k + 1) % n
            for tri in K.split(a + k, a + j, a + n + j, a + n + k, C.hash01(name, ring, k) < .5):
                faces.append(tri)
                mats.append(slot)


def cap(name, verts, faces, mats, ring, ring_z, inner_z, cx, cy, radius, slot, step=(28.0, 24.0), z_wobble=.06):
    """A cut top of shallow facets inside ``ring`` (constrained Delaunay over a jittered grid)."""
    n = len(ring)
    pts2 = [Vector(p) for p in ring]
    inner = []
    gx, gy = step
    for iy in range(-int(radius / gy) - 1, int(radius / gy) + 2):
        for ix in range(-int(radius / gx) - 1, int(radius / gx) + 2):
            X = cx + ix * gx + (C.hash01(name, ix, iy, 'x') - .5) * 10
            Y = cy + iy * gy + (C.hash01(name, ix, iy, 'y') - .5) * 8
            if math.hypot(X - cx, Y - cy) < radius - 9:
                inner.append(Vector((X, Y)))
    cdt = mgeo.delaunay_2d_cdt(pts2 + inner, [(k, (k + 1) % n) for k in range(n)], [list(range(n))], 1, 1e-6)
    out_verts, out_faces, orig_verts = cdt[0], cdt[2], cdt[3]
    base = len(verts)
    for k, v in enumerate(out_verts):
        source = orig_verts[k][0] if orig_verts[k] else None
        z = ring_z if source is not None and source < n else inner_z + z_wobble * (C.hash01(name, round(v.x), round(v.y), 'z') - .5)
        verts.append(P(v.x, v.y, z))
    for face in out_faces:
        faces.append(tuple(base + i for i in face))
        mats.append(slot)


def dais(K, name, centre, radius, rise, rock, top, wet, coral, barnacle):
    """One round stone dais: a flagstone top on its cells, faceted faces down to a wet, weedy foot."""
    cx, cy = centre[0] * CELL, centre[1] * CELL
    R = radius * CELL - 2
    n = max(22, round(math.tau * R / 12))
    rim = []
    for k in range(n):
        a = (k + .5 * C.hash01(name, k, 'a')) / n * math.tau
        r = R + (C.hash01(name, k, 'w') - .5) * 2 * 2.2
        rim.append((cx + math.cos(a) * r, cy + math.sin(a) * r))
    bevel = [(cx + (X - cx) * (1 - 6 / R), cy + (Y - cy) * (1 - 6 / R)) for X, Y in rim]    # 6 px in, on the ground
    z_bevel = rise + .035
    verts, faces, mats = [], [], []
    verts += [P(X, Y, z_bevel + .012 * (C.hash01(name, k, 'b') - .5)) for k, (X, Y) in enumerate(bevel)]
    verts += [P(X, Y, rise) for X, Y in rim]
    # Faces: a tall dais bulges a little at its middle, then every dais has the wet line and the foot at the water.
    bands = ([(rise * .55, 2.0, 'h')] if rise > .7 else []) + [(WET, 2.6, 'm'), (0.0, 5.5, 'f')]
    for z, flare, tag in bands:
        for k, (X, Y) in enumerate(rim):
            ox, oy = radial(cx, cy, X, Y, flare + 2.2 * (C.hash01(name, k, tag) - .5))
            verts.append(under(X, Y, rise, z + (.03 * (C.hash01(name, k, tag, 'z') - .5) if z > 0 else 0.0), ox, oy))
    slots = [1, 0] + [0] * (len(bands) - 2) + [2]
    ring_faces(K, n, 2 + len(bands), slots, name, faces, mats)
    cap(name, verts, faces, mats, bevel, z_bevel, rise + .05, cx, cy, R - 6, 1)
    K.mesh(f'{name}-dais', verts, faces, [rock, top, wet], mats)
    # Barnacle stones and a coral tuft or two along the foot, at the waterline.
    picks = sorted(range(n), key=lambda k: C.hash01(name, k, 'pick'))
    for i, k in enumerate(picks[:max(5, n // 4)]):
        X, Y = rim[k]
        ox, oy = radial(cx, cy, X, Y, 4.0)
        fx, fy = X + ox, Y + oy + C.LIFT * rise
        if i < 2:
            K.lump(f'{name}-coral-{i}', fx, fy, 6 + 3 * C.hash01(name, i, 'cr'), 5.0, .2, coral, seed=i, jag=.42, sink=.3)
        else:
            K.lump(f'{name}-barnacle-{i}', fx, fy, 4.5 + 3.5 * C.hash01(name, i, 'br'), 4.0, .13, barnacle, seed=i, jag=.38, sink=.3)
    return {'x': cx, 'y': cy, 'r': R, 'rise': rise, 'face': C.LIFT * rise}


def coral_wall(K, name, cells, state, rock, brain, branch, fresh):
    """A coral wall standing in the water on its cells: rock lumps, brain domes and branching fingers."""
    col, row, w, h = cells
    x0, y0, x1, y1 = col * CELL, row * CELL, (col + w) * CELL, (row + h) * CELL
    cy = (y0 + y1) / 2
    span = x1 - x0
    squash = {'intact': 1.0, 'cracked': .8, 'rubble': .3}[state]
    jag = {'intact': .3, 'cracked': .44, 'rubble': .55}[state]
    spread = 1.18 if state == 'rubble' else 1.0
    for k, t in enumerate((.2, .5, .8)):
        rx = (13 + 4 * C.hash01(name, k, 'rx')) * spread
        hh = (.78 + .18 * C.hash01(name, k, 'h')) * squash
        K.lump(f'{name}-{state}-rock-{k}', x0 + span * t, cy + (C.hash01(name, k, 'y') - .5) * 6, rx, 12.5 * spread, hh, rock,
               seed=k + (7 if state != 'intact' else 0), jag=jag, sink=.18)
    if state != 'rubble':
        for k, t in enumerate((.34, .7)):
            K.lump(f'{name}-{state}-brain-{k}', x0 + span * t, cy + 7 + (C.hash01(name, k, 'by') - .5) * 4, 10.5, 8.0,
                   (.3 + .06 * C.hash01(name, k, 'bh')) * (1 if state == 'intact' else .85), brain, seed=20 + k, jag=.1, smooth=True, sink=.4)
    fingers = 7
    for k in range(fingers):
        t = .1 + .8 * (k + .5 * C.hash01(name, k, 'ft')) / fingers
        fx, fy = x0 + span * t, cy - 2 + (C.hash01(name, k, 'fy') - .5) * 10
        z_base = .55 + .2 * C.hash01(name, k, 'fz')
        tall = .5 + .35 * C.hash01(name, k, 'fh')
        lean = (C.hash01(name, k, 'fl') - .5) * 14
        if state == 'intact' or (state == 'cracked' and k % 2 == 0):
            K.pole(f'{name}-{state}-finger-{k}', [(fx, fy, z_base), (fx + lean * .4, fy, z_base + tall * .55), (fx + lean, fy - 2, z_base + tall)],
                   .062 + .016 * C.hash01(name, k, 'fr'), branch, taper=.35)
            if k % 2 == 0:
                side = 1 if C.hash01(name, k, 'sd') < .5 else -1
                K.pole(f'{name}-{state}-twig-{k}', [(fx + lean * .4, fy, z_base + tall * .5),
                                                    (fx + lean * .4 + side * 7, fy + 1, z_base + tall * .72),
                                                    (fx + lean * .4 + side * 9, fy, z_base + tall * .9)], .045, branch, taper=.35)
        elif state == 'cracked':
            # A snapped finger: a stub with a pale fresh break on its end.
            K.pole(f'{name}-{state}-stub-{k}', [(fx, fy, z_base - .05), (fx + lean * .2, fy, z_base + .14)], .09, branch, taper=.85)
            K.lump(f'{name}-{state}-break-{k}', fx + lean * .2, fy + .5 - C.LIFT * (z_base + .1), 3.2, 2.6, .07, fresh, seed=k, jag=.2, z0=z_base + .1, sink=.2)
    chips = {'intact': 0, 'cracked': 3, 'rubble': 8}[state]
    for k in range(chips):
        a = C.hash01(name, state, k, 'ca') * math.tau
        r = (span * .55 if state == 'rubble' else span * .42) * (.6 + .4 * C.hash01(name, state, k, 'cr'))
        cx = (x0 + x1) / 2 + math.cos(a) * r
        cyy = cy + math.sin(a) * r * .45 + 4
        K.lump(f'{name}-{state}-chip-{k}', cx, cyy, 3.5 + 2.5 * C.hash01(name, k, 'cs'), 3, .12, fresh if k % 3 == 0 else rock,
               seed=30 + k, jag=.5, sink=.35)
    if state == 'rubble':
        for k in range(2):
            fx = x0 + span * (.3 + .4 * k)
            K.pole(f'{name}-rubble-branch-{k}', [(fx - 9, cy + 6 - 4 * k, .05), (fx + 9, cy + 9 - 4 * k, .07)], .07, branch, taper=.7)
    return {'x0': x0, 'y0': y0, 'x1': x1, 'y1': y1}


def floe(K, name, X, Y, top, side, part):
    """One cell of floe ice: a thin, rounded, slightly ragged slab a little larger than its cell.

    ``part`` 'slab' is the whole slab, 'top' its flat top alone: the game draws every slab, then every top over
    them, so the tops hide the edges between neighbouring cells and a run of cells reads as one floe.
    """
    n = 16
    rx, ry = 18.5 + 1.5 * C.hash01(name, 'rx'), 17.5 + 1.5 * C.hash01(name, 'ry')
    rim = []
    for k in range(n):
        a = (k + .4 * C.hash01(name, k, 'a')) / n * math.tau
        squarish = 1 + .3 * abs(math.sin(2 * a))        # nearly square: four tiles that meet leave no hole at the corner
        r = squarish * (1 + (C.hash01(name, k, 'w') - .5) * .22)
        rim.append((X + math.cos(a) * rx * r, Y + math.sin(a) * ry * r))
    verts, faces, mats = [], [], []
    verts += [P(px, py, FLOE_TOP) for px, py in rim]
    if part == 'slab':
        for px, py in rim:
            ox, oy = radial(X, Y, px, py, 1.0)
            verts.append(under(px, py, FLOE_TOP, 0.0, ox, oy))
        ring_faces(K, n, 2, [1], name, faces, mats)
    else:
        # The top alone, pulled in by a pixel so it never covers the slab's own outer edge.
        verts[:] = [P(X + (px - X) * .94, Y + (py - Y) * .94, FLOE_TOP) for px, py in rim]
    flat = [(X + (px - X) * (.94 if part == 'top' else 1), Y + (py - Y) * (.94 if part == 'top' else 1)) for px, py in rim]
    cap(name, verts, faces, mats, flat, FLOE_TOP, FLOE_TOP, X, Y, 18, 0, step=(13.0, 12.0), z_wobble=0.0)
    K.mesh(f'{name}-{part}', verts, faces, [top, side], mats)
    return {'x': X, 'y': Y}


def catcher(K, name, z, x0=-40, y0=-40, x1=C.BASE_W + 40, y1=C.BASE_H + 40):
    obj = K.mesh(name, [P(x0, y0, z), P(x1, y0, z), P(x1, y1, z), P(x0, y1, z)], [(0, 1, 2, 3)], K.matte(f'{name}-plain', (200, 200, 200)))
    obj.is_shadow_catcher = True
    return obj


def collection(name):
    col = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(col)
    return col


def gather(col, before):
    """Move every object made since ``before`` (kit links them to the active collection) into ``col``."""
    for obj in list(bpy.data.objects):
        if obj.name in before:
            continue
        for owner in list(obj.users_collection):
            owner.objects.unlink(obj)
        col.objects.link(obj)


def border(scene, x0, y0, x1, y1):
    """Render only the play-area box (x0, y0)-(x1, y1), in base px; returns it snapped to whole px."""
    x0, y0, x1, y1 = math.floor(x0), math.floor(y0), math.ceil(x1), math.ceil(y1)
    scene.render.use_border = True
    scene.render.use_crop_to_border = True
    scene.render.border_min_x = (C.OX + x0) / C.CANVAS_W
    scene.render.border_max_x = (C.OX + x1) / C.CANVAS_W
    scene.render.border_min_y = 1 - (C.OY + y1) / C.CANVAS_H
    scene.render.border_max_y = 1 - (C.OY + y0) / C.CANVAS_H
    return [x0, y0, x1 - x0, y1 - y0]


def main():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    parser = argparse.ArgumentParser()
    parser.add_argument('--work', required=True)
    parser.add_argument('--blend', required=True)
    parser.add_argument('--samples', type=int, default=96)
    parser.add_argument('--only', default='')
    args = parser.parse_args(argv)
    work = Path(args.work)
    work.mkdir(parents=True, exist_ok=True)
    K = Kit(work, args.samples)
    scene = K.scene
    # The arena's own shore-rock ramp for the faces; a sun-bleached sandstone top; wet, weedy rock at the waterline.
    rock = K.ramp('tide-rock', (104, 96, 84), (208, 198, 174), ramp=(-.1, .8), mottle=.08, scale=4.0)
    top = flagstone(K, 'tide-top', (138, 126, 102), (218, 206, 176))
    wet = K.ramp('tide-wet', (54, 72, 66), (120, 134, 112), ramp=(-.1, .8), mottle=.12, scale=6.0)
    coral = K.ramp('tide-coral', (176, 84, 84), (252, 160, 142), ramp=(-.2, .8), mottle=.1, scale=8.0)
    barnacle = K.ramp('tide-barnacle', (86, 84, 78), (196, 190, 172), ramp=(-.1, .8), mottle=.14, scale=12.0)
    coral_rock = K.ramp('coral-rock', (150, 118, 106), (242, 216, 194), ramp=(-.15, .8), mottle=.1, scale=7.0, grain=.04)
    brain = K.ramp('coral-brain', (164, 104, 66), (238, 186, 118), ramp=(-.2, .8), mottle=.16, scale=14.0, smooth=True)
    branch = K.ramp('coral-branch', (190, 78, 70), (255, 164, 132), ramp=(-.2, .8), mottle=.08, scale=10.0)
    fresh = K.ramp('coral-fresh', (196, 184, 170), (255, 250, 240), ramp=(-.2, .8), mottle=.04, scale=10.0)
    # Floe ice: a frosted, faintly plated top; clear blue-green edges where the slab meets the water.
    ice_top = K.ramp('floe-top', (92, 168, 196), (196, 236, 248), ramp=(-.25, .75), mottle=.06, scale=5.0, grain=.02)
    ice_crack = flagstone(K, 'floe-crack', (84, 150, 180), (184, 226, 240), cells=2.6, seam=.045, seam_dark=.5, mottle=.09)
    ice_side = K.ramp('floe-side', (40, 112, 138), (122, 200, 218), ramp=(-.1, .8), mottle=.05, scale=6.0)

    groups, boxes = {}, {}

    def group(name, build):
        before = {o.name for o in bpy.data.objects}
        result = build()
        gather(groups.setdefault(name, collection(name)), before)
        return result

    group('catcher-water', lambda: catcher(K, 'catcher-water', 0.0))
    for name, centre, radius, rise in DAISES:
        boxes[f'dais-{name}'] = group(f'dais-{name}', lambda: dais(K, f'tide-{name}', centre, radius, rise, rock, top, wet, coral, barnacle))
    for state in ('intact', 'cracked', 'rubble'):
        for k, cells in enumerate(WALLS):
            boxes[f'wall-{k}'] = group(f'wall-{k}-{state}', lambda: coral_wall(K, f'wall-{k}', cells, state, coral_rock, brain, branch, fresh))
    for k, (X, Y) in enumerate(FLOE_SPOTS):
        for part in ('slab', 'top'):
            boxes[f'floe-{k}'] = group(f'floe-{k}-{part}', lambda: floe(K, f'floe-{k}', X, Y, ice_top if k < FLOE_WHOLE else ice_crack, ice_side, part))
    K.save(args.blend)
    print('TIDE_SCENE_SAVED', args.blend, 'objects', K.count)

    def show(names, shadow_only=False):
        for name, col in groups.items():
            col.hide_render = name not in names
            for obj in col.objects:
                obj.visible_camera = not (shadow_only and name != 'catcher-water')

    renders = {}

    def shot(out, names, box, shadow_only=False, sink=0.0):
        if args.only and not out.startswith(args.only):
            return
        renders[out] = border(scene, *box)
        show(names, shadow_only)
        moved = [obj for name in names if name != 'catcher-water' for obj in groups[name].objects]
        for obj in moved:
            obj.location.z -= sink
        K.render(work / f'{out}.png')
        for obj in moved:
            obj.location.z += sink
        print('TIDE_RENDERED', out, renders[out])

    for name, *_ in DAISES:
        d = boxes[f'dais-{name}']
        x0, x1 = d['x'] - d['r'] - 12, d['x'] + d['r'] + 12
        y0, y1 = d['y'] - d['r'] * .86 - 10, d['y'] + d['r'] + d['face'] + 14
        shot(f'dais-{name}', [f'dais-{name}'], (x0, y0, x1, y1))
        shadow_box = (x0, y0, x1 + d['face'] * 1.4 + 10, y1 + d['face'] * .9 + 8)
        shot(f'dais-{name}-shadow', ['catcher-water', f'dais-{name}'], shadow_box, shadow_only=True)
        # Part way out of the water: the water (the shadow catcher) hides what is still under it, so the waterline
        # runs round the dais as it does in the finished picture; the shadow comes with it.
        for j in range(1, RISE_FRAMES):
            shot(f'dais-{name}-rise-{j}', ['catcher-water', f'dais-{name}'], shadow_box, sink=d['rise'] * (1 - j / RISE_FRAMES) + .04)
    for k in range(len(WALLS)):
        w = boxes[f'wall-{k}']
        box = (w['x0'] - 18, w['y0'] - 52, w['x1'] + 18, w['y1'] + 18)
        for state in ('intact', 'cracked', 'rubble'):
            shot(f'wall-{k}-{state}', [f'wall-{k}-{state}'], box)
        for j in range(1, RISE_FRAMES):
            shot(f'wall-{k}-rise-{j}', ['catcher-water', f'wall-{k}-intact'], (box[0], box[1], box[2] + 40, box[3] + 16), sink=WALL_TALL * (1 - j / RISE_FRAMES))
        shot(f'wall-{k}-shadow', ['catcher-water', f'wall-{k}-intact'], (w['x0'] - 8, w['y0'] - 8, w['x1'] + 60, w['y1'] + 34), shadow_only=True)
    for k in range(len(FLOE_SPOTS)):
        f = boxes[f'floe-{k}']
        for part in ('slab', 'top'):
            shot(f'floe-{k}-{part}', [f'floe-{k}-{part}'], (f['x'] - 26, f['y'] - 26, f['x'] + 26, f['y'] + 26))

    meta = {'daises': {name: boxes[f'dais-{name}'] for name, *_ in DAISES},
            'walls': [boxes[f'wall-{k}'] for k in range(len(WALLS))],
            'floes': [boxes[f'floe-{k}'] for k in range(len(FLOE_SPOTS))],
            'renders': renders}
    previous = work / 'render.json'
    if args.only and previous.exists():
        old = json.loads(previous.read_text())
        old['renders'].update(renders)
        meta['renders'] = old['renders']
    previous.write_text(json.dumps(meta, indent=1))
    print('TIDE_RENDER_META', previous)


if __name__ == '__main__':
    main()
