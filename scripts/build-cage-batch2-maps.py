"""Ranch cage batch 2 (Owner 2026-12-22): the gym and the dojo, modelled in full.

Original art built from primitives with scripts/ranch_cage_kit.py; no scan, download or traced picture is used.

  blender -b --factory-startup --python scripts/build-cage-batch2-maps.py -- \
      --field cm05|cm04 --out DIR [--preview] [--samples 48] [--no-bake]

Moving parts (userData.cageProp) and what they do when a partner uses them:
  bag    hangs from its hook and swings        belt   slats of a treadmill, slide along local X by `pitch`
  wheel  a flywheel, turns about local Z       spin   the wooden dummy, turns about its post
  sway   the straw rival, bends from its foot  drum   the big drum, its skin jumps
"""
import argparse
import contextlib
import math
import os
import sys

import bmesh
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import ranch_cage_kit as kit
from ranch_cage_kit import *                                              # noqa: F401,F403  the kit is this script's language

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
ap = argparse.ArgumentParser()
ap.add_argument('--field', choices=['cm05', 'cm04'], required=True)
ap.add_argument('--out', required=True)
ap.add_argument('--repo', default=os.path.join(HERE, '..'))
ap.add_argument('--preview', action='store_true')
ap.add_argument('--no-bake', action='store_true')
ap.add_argument('--samples', type=int, default=48)
ap.add_argument('--atlas', type=int, default=1024)
ap.add_argument('--ground', type=int, default=1024)
args = ap.parse_args(argv)
os.makedirs(args.out, exist_ok=True)

GYM = args.field == 'cm05'
if GYM:
    B = kit.setup('field_cm05_01', (240, 200), [(96, 0), (144, 24), (192, 0), (240, 24), (240, 88), (192, 112), (192, 176), (144, 200),
                                                (96, 176), (48, 200), (0, 176), (0, 112), (48, 88), (48, 24)], 20261224)
else:
    B = kit.setup('field_cm04_01', (288, 112), [(48, 0), (96, 24), (144, 0), (192, 24), (240, 0), (288, 24), (288, 88), (240, 112),
                                                (192, 88), (144, 112), (96, 88), (48, 112), (0, 88), (0, 24)], 20261225)


def spot(x, y, z):
    """A point of the current frame, for a moving part's pivot."""
    return B.frame @ Vector((x, y, z))


# No paw marks (Owner 2026-12-23). The dots of the old marks stay in the code as HELD pieces: they only hold their places on
# the texture sheet, so every other piece in the room keeps the pixels it had, and are taken out before anything is drawn,
# baked or saved. What came in their stead is added with `sewing`, which leaves the run of random shades as it was.
@contextlib.contextmanager
def held():
    part, B.part = B.part, kit.HELD
    yield
    B.part = part


@contextlib.contextmanager
def sewing(turn=Matrix.Identity(4)):
    """The builder for added work: in B's own frame (turned by `turn`) and moving part."""
    after = RNG.getstate(); kit.SEW.part, kit.SEW.frame = B.part, B.frame @ turn
    yield kit.SEW
    RNG.setstate(after)


def brushed(S, line, z, thick, mat):
    """One stroke of a brush: a flat ribbon along `line` = [(x, y, half width)...]."""
    p = [Vector(v[:2]) for v in line]; edge = ([], [])
    for i, (x, y, w) in enumerate(line):
        d = (p[min(i + 1, len(p) - 1)] - p[max(i - 1, 0)]).normalized(); n = Vector((-d.y, d.x)) * w
        edge[0].append(tuple(p[i] + n)); edge[1].append(tuple(p[i] - n))
    for i in range(len(p) - 1):
        S.prism([edge[0][i], edge[0][i + 1], edge[1][i + 1], edge[1][i]], z, z + thick, mat, vary=0)


# ======================================================================================================
# Shared pieces
# ======================================================================================================
def punching_bag(M, nx, ny, prop, plates=('navy', 'mustard', 'coral')):
    """A free-standing frame and the bag; the bag is its own part, so it can swing."""
    B.at(nx, ny)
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
        for k, (m, r) in enumerate(zip([M[p] for p in plates], (0.27, 0.23, 0.17))):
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
    H = 2.04
    kit.move(prop, 'bag', P(nx, ny, H))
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
    # The cream band with two rows of stitches round it, and the strip of tape over the worn part.
    B.lathe(0, 0, 0.72, [(r * 1.0, 0), (r * 1.03, 0.01), (r * 1.03, 0.25), (r * 1.0, 0.26)], M['cream'], 28, vary=0)
    with held():
        for px, pz, pr in ((0, 0.815, 0.062), (-0.072, 0.895, 0.026), (-0.026, 0.925, 0.028), (0.026, 0.925, 0.028), (0.072, 0.895, 0.026)):
            a = -math.pi / 2 + px / (r * 1.03)
            B.lathe(math.cos(a) * r * 1.02, math.sin(a) * r * 1.02, pz, [(pr, 0), (pr * 0.9, 0.016), (0, 0.018)], M['redd'], 12,
                    tilt=(math.pi / 2, 0, a + math.pi / 2), scale=(1, 0.86 if pr > 0.05 else 1.15, 1), vary=0)
    with sewing() as S:
        for z in (0.755, 0.945):
            for k in range(26):
                a = TAU * k / 26
                S.box(math.cos(a) * r * 1.031, math.sin(a) * r * 1.031, z - 0.006, (0.036, 0.010, 0.012), M['redd'], rot=(0, 0, a + math.pi / 2), bev=0, vary=0)
    B.lathe(0, 0, 1.10, [(r * 0.96, 0), (r * 0.985, 0.006), (r * 0.985, 0.105), (r * 0.965, 0.11)], M['tape'], 28, vary=0)
    B.lathe(0, 0, 1.19, [(r * 0.97, 0), (r * 0.995, 0.006), (r * 0.995, 0.085), (r * 0.975, 0.09)], M['tape'], 28, vary=0, tint=(0.9, 0.9, 0.92))
    # The back seam and its lacing.
    for k in range(9):
        z = bottom + 0.24 + k * 0.105
        for s in (-1, 1):
            B.box(s * 0.018 + 0.0, r * 0.985, z, (0.055, 0.014, 0.012), M['stitch'], rot=(0, s * 0.5, 0), bev=0, vary=0)
    kit.rest()


def dumbbell(M, x, y, z, m, size=1.0, along='y'):
    r = 0.068 * size; L = 0.10 * size
    for s in (-1, 1):
        tilt = (math.pi / 2, 0, 0) if along == 'y' else (0, math.pi / 2, 0)
        ox, oy = (0, s * (0.06 + L / 2) + L / 2) if along == 'y' else (s * (0.06 + L / 2) - L / 2, 0)
        B.cyl(x + ox, y + oy, z, r, L, m, 6, bev=0.014, tilt=tilt)
    a, b = ((x, y - 0.08, z), (x, y + 0.08, z)) if along == 'y' else ((x - 0.08, y, z), (x + 0.08, y, z))
    B.tube([a, b], 0.018 * size, M['chrome'], 8)


def dispenser(M, nx, ny, rot=0.0):
    B.at(nx, ny, rot)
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
    light(nx - 2, ny + 6, 1.25, '#8fe0ff', 0.7, 1.25, 0.62)
    WATER[:] = [nx, ny, 1.22]


# ======================================================================================================
# The gym
# ======================================================================================================
def gym_materials():
    return dict(
        slate=material('rubber-slate', '#5d6877', 'speckle', '#93a0ae', 6), clay=material('rubber-clay', '#b0705a', 'speckle', '#cf9c86', 6),
        grout=material('grout', '#262c35', 'plain'), line=material('floor-line', '#d8cfba', 'worn', '#8f8a80', 9),
        steel=material('steel-dark', '#3a424f', 'metal', scale=7), chrome=material('chrome', '#b9c3cf', 'metal', scale=9),
        yellow=material('safety-yellow', '#efb32f', 'plain'), black=material('black-rubber', '#262b33', 'plain'),
        red=material('bag-leather', '#c7362f', 'leather', scale=7, amount=0.16), redd=material('bag-leather-dark', '#8e2422', 'leather', scale=7),
        cream=material('bag-band', '#f3e7cf', 'leather', scale=7), stitch=material('stitch', '#ffe2ae', 'plain'),
        tape=material('tape', '#8b929c', 'fabric', scale=6), teal=material('locker-teal', '#2f9a94', 'plain'),
        mustard=material('locker-mustard', '#e0a63a', 'plain'), coral=material('locker-coral', '#d96650', 'plain'),
        navy=material('locker-navy', '#3b5f9c', 'plain'), mat_a=material('mat-blue', '#3f6fae', 'leather', scale=5, amount=0.07),
        mat_b=material('mat-blue-light', '#4f82c2', 'leather', scale=5, amount=0.07), mat_c=material('mat-coral', '#d9604c', 'leather', scale=5, amount=0.07),
        wood=material('wood', '#b98352', 'wood', scale=5), oak=material('oak', '#c79560', 'wood', scale=5),
        towel=material('towel', '#f4f1ea', 'fabric', scale=7), towel_b=material('towel-blue', '#6fb1d8', 'fabric', scale=7),
        white=material('enamel', '#f1f3f2', 'plain'), grey=material('enamel-grey', '#c3cbd1', 'plain'), dark=material('dark', '#2b323d', 'plain'),
        glass=material('mirror', '#a9cbd8', 'plain', scale=3, amount=0.05), shine=material('mirror-shine', '#d9eef3', 'plain', amount=0.02),
        paper=material('paper', '#fbf7ea', 'plain'), pot_b=material('pot-blue', '#476f98', 'plain'), pot_w=material('pot-white', '#eee8dc', 'speckle', '#b9ae98', 8),
        soil=material('soil', '#54392a', 'speckle', '#7d5a42', 9), leaf=material('leaf', '#3f8f4a', 'leaf', '#8cc862', 5), brass=material('brass', '#dcae55', 'metal', scale=6),
        leaf_d=material('leaf-dark', '#2b6b46', 'leaf', '#5fa964', 5), leaf_y=material('leaf-lime', '#7bb84a', 'leaf', '#c6de72', 5),
        green=material('ball-green', '#5fae57', 'leather', scale=6), bottle=material('bottle', '#69c7e8', 'plain'), chalk=material('chalk', '#fbfaf5', 'plain'),
        water=material('water-bottle', '#8bd4f2', 'glow'), can_r=material('can-red', '#ff6b57', 'glow'), can_b=material('can-blue', '#66b5ff', 'glow'),
        neon=material('neon-orange', '#ff9a3c', 'glow'), neon_b=material('neon-cyan', '#7df0ff', 'glow'), lamp=material('lamp-warm', '#ffdf9a', 'glow'),
        screen=material('screen', '#bff3ff', 'glow'), screen_y=material('screen-bar', '#ffd257', 'glow'))


BAGS = [(172, 44), (214, 86)]
TREADMILLS = [(66, 41), (95, 41), (124, 41)]
BIKES = [(120, 92.5), (168, 92.5), (100, 116.5), (148, 116.5)]


def gym_floor(F, M):
    # The small gym's own rubber checker, so the two rooms belong together.
    grout(F, M['grout'])
    floor_tiles(F, 0.5, (88 / (16 * S52)) / 14, offset_outline(-0.8), lambda i, j, x, y: (M['clay'] if (i + j) % 2 else M['slate'], None), gap=0.011)
    for nx, ny in BAGS:
        c = P(nx, ny)
        disc_ring(F, c.x, c.y, 1.30, 1.36, 0.0515, M['line'])
    # The training mat: folding panels, a coral border and a ring sewn on with two rows of stitches.
    c = P(52, 151); w, d, n, m = 5.1, 3.75, 4, 3
    F.frame = Matrix.Translation(c)
    F.box(0, 0, 0.03, (w + 0.10, d + 0.10, 0.03), M['black'], bev=0.01, vary=0)
    for i in range(n):
        for j in range(m):
            F.box((i - (n - 1) / 2) * w / n, (j - (m - 1) / 2) * d / m, 0.04, (w / n - 0.022, d / m - 0.022, 0.035), M['mat_a'] if (i + j) % 2 else M['mat_b'], bev=0.016, vary=0.03)
    for sx, sy, lx, ly in ((0, 1, w, 0.24), (0, -1, w, 0.24), (1, 0, 0.24, d), (-1, 0, 0.24, d)):
        F.box(sx * (w - 0.24) / 2, sy * (d - 0.24) / 2, 0.072, (lx - 0.02, ly - 0.02, 0.006), M['mat_c'], bev=0.003, vary=0.02)
    disc_ring(F, 0, 0, 1.12, 1.20, 0.0785, M['cream'])
    for _ in range(15):                                              # the shades after it stay as they were with the five dots of the old mark
        RNG.random()
    after = RNG.getstate()
    for r, n in ((1.02, 44), (1.30, 56)):
        for k in range(n):
            a = TAU * k / n
            F.box(math.cos(a) * r, math.sin(a) * r, 0.0755, (0.090, 0.030, 0.003), M['cream'], rot=(0, 0, a + math.pi / 2), bev=0, vary=0)
    RNG.setstate(after)
    F.frame = Matrix.Identity(4)


def treadmill(M, k, nx, ny, shroud):
    """Side on to the player, so a partner can be seen running. The belt's slats are their own part."""
    B.at(nx, ny)
    B.box(0, 0, 0.055, (1.42, 0.50, 0.050), M['black'], bev=0.01)
    for y in (-0.285, 0.285):
        B.box(0, y, 0.03, (1.62, 0.085, 0.105), M['steel'], bev=0.022, seg=2)
        B.box(-0.10, y, 0.135, (1.18, 0.050, 0.008), M['yellow'], bev=0.003)
        for x in (-0.68, 0.68):
            B.cyl(x, y, 0, 0.045, 0.035, M['black'], 10)
    B.box(-0.755, 0, 0.03, (0.15, 0.55, 0.125), M['steel'], bev=0.03, seg=2)
    B.box(0.755, 0, 0.03, (0.22, 0.60, 0.21), M[shroud], bev=0.05, seg=3)
    B.box(0.80, 0, 0.22, (0.10, 0.36, 0.02), M['black'], bev=0.006)
    # Two raked posts, the console and its lit screen, a rail on the far side only.
    for y in (-0.27, 0.27):
        B.tube([(0.74, y, 0.12), (0.80, y, 0.55), (0.76, y, 1.00)], 0.034, M['steel'], 8)
    B.tube([(0.76, 0.27, 0.80), (0.40, 0.29, 0.80), (0.12, 0.29, 0.76)], 0.027, M['chrome'], 8)
    B.ball(0.12, 0.29, 0.76, 0.034, M['black'], 10)
    B.tube([(0.76, -0.27, 0.84), (0.60, -0.28, 0.84)], 0.027, M['chrome'], 8)
    B.box(0.735, 0, 0.93, (0.34, 0.62, 0.065), M[shroud], rot=(0, math.radians(-28), 0), bev=0.022, seg=2)
    B.box(0.705, 0, 0.99, (0.25, 0.50, 0.018), M['dark'], rot=(0, math.radians(-28), 0), bev=0.006)
    for y in (-0.22, 0.22):
        B.cyl(0.86, y, 1.0, 0.05, 0.03, M['black'], 12, bev=0.006)
    B.cyl(0.86, 0.22, 1.02, 0.036, 0.13, M['bottle'], 12, bev=0.01)
    B.part = GLOW
    B.box(0.70, -0.03, 1.006, (0.17, 0.34, 0.012), M['screen'], rot=(0, math.radians(-28), 0), bev=0, vary=0)
    for j in range(5):
        B.box(0.715, -0.14 + j * 0.052, 1.018, (0.03 + 0.022 * ((j * 3) % 4), 0.030, 0.008), M['screen_y'], rot=(0, math.radians(-28), 0), bev=0, vary=0)
    B.part = STATIC
    pitch = 0.14
    kit.move(f'treadmill-{k}', 'belt', spot(0, 0, 0), pitch=pitch)
    for j in range(11):                                              # all alike: the belt slides one slat and starts again
        B.box(-0.60 + j * pitch, 0, 0.103, (pitch - 0.034, 0.475, 0.012), M['tape'], bev=0.003, vary=0)
        B.box(-0.60 + j * pitch, 0, 0.1145, (0.050, 0.060, 0.002), M['chalk'], bev=0, vary=0)
    kit.rest()


def bike(M, k, nx, ny, colour):
    """A spin bike, side on. The flywheel is its own part."""
    B.at(nx, ny)
    for x in (-0.50, 0.52):
        B.box(x, 0, 0, (0.09, 0.50, 0.055), M['steel'], bev=0.018)
        for y in (-0.25, 0.25):
            B.box(x, y, 0, (0.11, 0.06, 0.065), M['yellow'], bev=0.012)
    B.tube([(-0.50, 0, 0.06), (-0.16, 0, 0.16), (0.52, 0, 0.08)], 0.036, M['steel'], 8)
    B.tube([(-0.12, 0, 0.16), (-0.26, 0, 0.62)], 0.042, M[colour], 10)
    B.tube([(-0.255, 0, 0.60), (-0.29, 0, 0.72)], 0.028, M['chrome'], 10)
    B.tube([(-0.02, 0, 0.26), (0.30, 0, 0.66), (0.36, 0, 0.88)], 0.044, M[colour], 10)
    B.tube([(-0.17, 0, 0.36), (0.22, 0, 0.58)], 0.034, M[colour], 8)
    # Seat, bars, console.
    B.ball(-0.33, 0, 0.755, 0.125, M['black'], 14, scale=(1.18, 0.95, 0.36)); B.ball(-0.19, 0, 0.752, 0.070, M['black'], 10, scale=(1.5, 0.8, 0.44))
    for s in (-1, 1):
        B.tube([(0.36, 0, 0.88), (0.38, s * 0.20, 0.92), (0.54, s * 0.22, 0.97)], 0.024, M['black'], 8)
    B.box(0.42, 0, 0.955, (0.15, 0.20, 0.035), M['dark'], rot=(0, math.radians(-32), 0), bev=0.012)
    B.part = GLOW; B.box(0.412, 0, 0.982, (0.10, 0.14, 0.010), M['screen'], rot=(0, math.radians(-32), 0), bev=0, vary=0); B.part = STATIC
    # Crank and pedals; the wheel's guard above it.
    B.cyl(-0.02, -0.075, 0.27, 0.085, 0.03, M['chrome'], 16, tilt=(math.pi / 2, 0, 0))
    for s in (-1, 1):
        B.tube([(-0.02, s * 0.10, 0.27), (-0.02 + s * 0.12, s * 0.10, 0.27 - s * 0.05)], 0.014, M['chrome'], 6)
        B.box(-0.02 + s * 0.13, s * 0.15, 0.25 - s * 0.05, (0.12, 0.08, 0.025), M['black'], bev=0.006)
    guard = [(0.34 + math.cos(a) * 0.285, 0, 0.30 + math.sin(a) * 0.285) for a in [math.radians(20 + 20 * i) for i in range(8)]]
    B.tube(guard, 0.030, M[colour], 6)
    kit.move(f'bike-{k}', 'wheel', spot(0.34, 0, 0.30))
    B.ring(0.34, 0, 0.30, 0.205, 0.040, M['steel'], axis='y', seg=26, rseg=8)
    B.cyl(0.34, 0.03, 0.30, 0.060, 0.06, M['chrome'], 14, tilt=(math.pi / 2, 0, 0), bev=0.01)
    for j in range(5):
        a = TAU * j / 5
        B.tube([(0.34, 0, 0.30), (0.34 + math.cos(a) * 0.19, 0, 0.30 + math.sin(a) * 0.19)], 0.017, M['chrome'], 6)
    for j in range(3):
        a = TAU * j / 3
        B.box(0.34 + math.cos(a) * 0.205, -0.030, 0.30 + math.sin(a) * 0.205 - 0.02, (0.085, 0.030, 0.040), M['yellow'], rot=(0, -a + math.pi / 2, 0), bev=0.006, vary=0)
    kit.rest()


def mirrors(M):
    """Three mirrors with a lit strip: the calm wall behind the first bag."""
    B.at(167.5, 15.6, EDGE)
    for k in range(3):
        x = (k - 1) * 1.04
        B.box(x, 0.04, 0.0, (1.02, 0.07, 1.42), M['steel'], bev=0.018)
        B.box(x, -0.002, 0.07, (0.93, 0.03, 1.28), M['glass'], bev=0.006, vary=0.02)
        for sx, w in ((-0.18, 0.13), (0.03, 0.05)):
            t = bmesh.new()
            q = [t.verts.new(p) for p in ((x + sx - 0.20, -0.0185, 0.10), (x + sx - 0.20 + w, -0.0185, 0.10), (x + sx + 0.20 + w, -0.0185, 1.32), (x + sx + 0.20, -0.0185, 1.32))]
            f = t.faces.new(q); f.normal_update()
            if f.normal.y > 0:
                f.normal_flip()
            B.add(t, M['shine'], vary=0)
    B.part = GLOW; B.box(0, -0.02, 1.445, (3.08, 0.05, 0.035), M['neon_b'], bev=0.008, vary=0); B.part = STATIC
    # A stretching bar in front.
    for x in (-1.35, 0, 1.35):
        B.tube([(x, -0.005, 0.74), (x, -0.13, 0.74)], 0.020, M['chrome'], 6)
    B.tube([(-1.5, -0.13, 0.74), (1.5, -0.13, 0.74)], 0.028, M['oak'], 10)
    light(171, 28, 2.6, '#7fd8ff', 0.75, 1.45, 0.0)


def pegboard(M):
    """Bands, ropes and gloves on a board along the next edge."""
    B.at(121, 15.6, -EDGE)
    B.box(0, 0.04, 0.42, (2.9, 0.06, 1.02), M['oak'], bev=0.02)
    for s in (-1, 1):
        B.box(s * 1.36, 0.05, 0, (0.09, 0.09, 1.52), M['steel'], bev=0.015); B.box(s * 1.36, 0.0, 0, (0.14, 0.34, 0.05), M['steel'], bev=0.012)
    B.box(0, 0.03, 1.44, (2.95, 0.10, 0.05), M['steel'], bev=0.012)
    for i in range(14):
        for j in range(4):
            B.cyl(-1.22 + i * 0.188, 0.008, 0.52 + j * 0.24, 0.013, 0.004, M['steel'], 6, tilt=(math.pi / 2, 0, 0), vary=0)
    for x, m, r in ((-1.10, 'teal', 0.15), (-0.80, 'coral', 0.17), (-0.50, 'mustard', 0.14)):
        B.tube([(x, 0.0, 1.27), (x, -0.07, 1.27)], 0.016, M['chrome'], 6)
        for q in range(2):
            B.ring(x + q * 0.02, -0.035 - q * 0.025, 1.25 - r * 1.35, r * 0.72, 0.017, M[m], axis='y', seg=20, rseg=6, scale=(1, 1.75))
    # Two pairs of boxing gloves by their laces.
    for x, m in ((-0.05, 'red'), (0.42, 'navy')):
        B.tube([(x, 0.0, 1.27), (x, -0.07, 1.27)], 0.016, M['chrome'], 6)
        for s in (-1, 1):
            gx = x + s * 0.10
            B.tube([(x, -0.05, 1.26), (gx, -0.07, 1.06)], 0.008, M['cream'], 5)
            B.cyl(gx, -0.09, 0.96, 0.052, 0.11, M['cream'], 12, bev=0.01)
            B.ball(gx, -0.10, 0.86, 0.098, M[m], 14, scale=(0.9, 0.85, 1.18)); B.ball(gx - s * 0.075, -0.13, 0.90, 0.044, M[m], 10, scale=(0.9, 1, 1.5))
    B.box(1.0, -0.09, 0.60, (0.62, 0.24, 0.035), M['oak'], bev=0.01)
    for q, m in enumerate(('towel', 'towel_b', 'towel')):
        B.cyl(0.80 + q * 0.18, 0.02, 0.715, 0.080, 0.22, M[m], 14, bev=0.02, tilt=(math.pi / 2, 0, 0))
    B.box(1.0, -0.005, 0.98, (0.50, 0.02, 0.30), M['paper'], bev=0.004)
    for q in range(4):
        B.box(0.84 + q * 0.105, -0.018, 1.0, (0.06, 0.012, 0.06 + 0.045 * q), M[('teal', 'mustard', 'coral', 'navy')[q]], bev=0, vary=0)


def long_rack(M):
    """Dumbbells, two shelves, along the upper-left edge, behind the treadmills."""
    B.at(71, 17.4, EDGE)
    w = 2.75
    for s in (-1, 0, 1):
        x = s * (w / 2 - 0.05)
        B.box(x, 0.10, 0, (0.07, 0.09, 0.90), M['steel'], bev=0.014)
        B.box(x, -0.04, 0, (0.09, 0.46, 0.06), M['steel'], bev=0.014)
        B.box(x, -0.25, 0, (0.11, 0.06, 0.075), M['yellow'], bev=0.014); B.box(x, 0.10, 0.90, (0.08, 0.10, 0.03), M['yellow'], bev=0.008)
    for z, names, size in ((0.64, ('coral', 'coral', 'mustard', 'mustard', 'teal', 'teal', 'navy', 'navy', 'coral', 'mustard'), 0.94),
                           (0.25, ('navy', 'navy', 'coral', 'coral', 'black', 'black', 'teal', 'teal'), 1.24)):
        B.box(0, -0.06, z, (w - 0.06, 0.34, 0.03), M['steel'], rot=(math.radians(14), 0, 0), bev=0.008)
        B.box(0, -0.225, z - 0.035, (w - 0.06, 0.02, 0.055), M['steel'], bev=0.006)
        n = len(names)
        for k, name in enumerate(names):
            dumbbell(M, (k - (n - 1) / 2) * (w - 0.34) / (n - 1), -0.065, z + 0.03 + 0.07 * size, M[name], size)


def lockers(M):
    B.at(216, 17.6, -EDGE)
    w, d, h = 0.50, 0.40, 1.34
    for k, name in enumerate(('teal', 'mustard', 'coral', 'navy', 'teal', 'mustard')):
        x, m = (k - 2.5) * (w + 0.012), M[name]
        B.box(x, 0, 0.07, (w, d, h), m, bev=0.022, seg=2)
        for fx in (-1, 1):
            B.box(x + fx * (w / 2 - 0.06), -d / 2 + 0.05, 0, (0.06, 0.06, 0.08), M['black'], bev=0.01)
        dw, dh, base = w - 0.07, h - 0.09, B.frame.copy()
        if k == 3:                                                   # one stands ajar, a towel inside
            B.box(x, -d / 2 - 0.001, 0.115, (dw, 0.012, dh), M['black'], bev=0)
            B.box(x + 0.02, -d / 2 - 0.012, 0.62, (dw - 0.16, 0.02, 0.5), M['towel'], bev=0.008)
            B.frame = base @ Matrix.Translation((x - dw / 2, -d / 2 - 0.01, 0)) @ Matrix.Rotation(math.radians(-34), 4, 'Z') @ Matrix.Translation((dw / 2, 0, 0))
        else:
            B.frame = base @ Matrix.Translation((x, -d / 2, 0))
        B.box(0, -0.012, 0.115, (dw, 0.034, dh), m, bev=0.012, vary=0.02)
        for v in range(5):
            B.box(0, -0.031, 1.16 + v * 0.036, (dw - 0.17, 0.012, 0.016), M['black'], bev=0)
        for v in range(3):
            B.box(0, -0.031, 0.19 + v * 0.036, (dw - 0.17, 0.012, 0.016), M['black'], bev=0)
        B.box(dw / 2 - 0.075, -0.046, 0.70, (0.035, 0.034, 0.15), M['chrome'], bev=0.01)
        B.box(-0.05, -0.032, 0.965, (0.15, 0.012, 0.085), M['towel'], bev=0.004)
        B.frame = base
    top = 0.07 + h
    B.lathe(-0.95, 0.0, top + 0.13, [(0, -0.33), (0.10, -0.325), (0.135, -0.29), (0.138, 0), (0.135, 0.29), (0.10, 0.325), (0, 0.33)], M['navy'], 16, tilt=(0, math.pi / 2, 0.06))
    for x in (-1.13, -0.77):
        B.ring(x, 0, top + 0.13, 0.142, 0.014, M['cream'], axis='x', seg=18, rseg=5)
    for x, m in ((0.10, 'towel'), (0.28, 'towel_b'), (0.46, 'towel')):
        B.cyl(x, 0.12, top + 0.075, 0.075, 0.26, M[m], 14, bev=0.02, tilt=(math.pi / 2, 0, 0))
    B.ball(1.05, 0, top + 0.155, 0.155, M['green'], 16); B.ring(1.05, 0, top + 0.155, 0.157, 0.007, M['cream'], seg=22, rseg=4)


def neon(M):
    """The neon dumbbell in the notch between the two back rooms."""
    B.at(145, 32)
    for s in (-1, 1):
        B.box(s * 0.36, 0.05, 0, (0.055, 0.055, 1.30), M['steel'], bev=0.01); B.box(s * 0.36, 0.0, 0, (0.12, 0.30, 0.05), M['steel'], bev=0.012)
    B.box(0, 0.02, 1.12, (1.06, 0.075, 0.56), M['black'], bev=0.03, seg=2); B.box(0, -0.022, 1.15, (0.99, 0.02, 0.50), M['steel'], bev=0.02)
    B.part = GLOW
    y, z = -0.05, 1.40
    for s in (-1, 1):
        for x, hh in ((0.25, 0.155), (0.345, 0.095)):
            B.tube([(s * x - 0.03, y, z - hh), (s * x + 0.03, y, z - hh), (s * x + 0.03, y, z + hh), (s * x - 0.03, y, z + hh)], 0.0145, M['neon'], 6, closed=True, vary=0)
    B.tube([(-0.215, y, z), (0.215, y, z)], 0.016, M['neon'], 6, vary=0); B.tube([(-0.46, y, 1.18), (0.46, y, 1.18)], 0.011, M['neon_b'], 6, vary=0)
    B.part = STATIC
    light(145, 40, 2.0, '#ff9a4c', 0.95, 1.40, 0.95)


def bench_press(M):
    B.at(173, 170)
    for s in (-1, 1):
        B.box(s * 0.44, 0.40, 0, (0.09, 0.42, 0.055), M['steel'], bev=0.015); B.box(s * 0.44, 0.42, 0.05, (0.075, 0.075, 0.86), M['steel'], bev=0.014)
        B.box(s * 0.44, 0.36, 0.83, (0.08, 0.13, 0.045), M['yellow'], bev=0.012); B.box(s * 0.44, 0.31, 0.86, (0.08, 0.03, 0.09), M['yellow'], bev=0.008)
        for k, (m, r) in enumerate((('navy', 0.25), ('coral', 0.20), ('mustard', 0.14))):
            B.cyl(s * (0.63 + k * 0.058), 0.36, 0.905, r, 0.05, M[m], 24, bev=0.013, tilt=(0, s * math.pi / 2, 0))
            B.cyl(s * (0.68 + k * 0.058), 0.36, 0.905, 0.05, 0.012, M['chrome'], 12, tilt=(0, s * math.pi / 2, 0))
    B.tube([(-0.92, 0.36, 0.905), (0.92, 0.36, 0.905)], 0.022, M['chrome'], 10)
    B.box(0, 0.44, 0.24, (0.86, 0.05, 0.05), M['steel'], bev=0.01)
    B.box(0, -0.10, 0.36, (0.36, 1.10, 0.09), M['red'], bev=0.035, seg=3); B.box(0, -0.10, 0.325, (0.30, 1.04, 0.04), M['black'], bev=0.01)
    for y in (-0.50, 0.22):
        B.box(0, y, 0.04, (0.07, 0.07, 0.30), M['steel'], bev=0.012); B.box(0, y, 0, (0.50, 0.085, 0.045), M['steel'], bev=0.014)
    for k in range(9):
        for s in (-1, 1):
            B.box(s * 0.155, -0.58 + k * 0.12, 0.451, (0.007, 0.05, 0.003), M['stitch'], bev=0, vary=0)


def gym_small_things(M):
    def kettle(nx, ny, m, s=1.0):
        B.at(nx, ny)
        B.lathe(0, 0, 0, [(0, 0), (0.085 * s, 0), (0.118 * s, 0.03 * s), (0.135 * s, 0.10 * s), (0.118 * s, 0.17 * s), (0.07 * s, 0.215 * s), (0, 0.225 * s)], M[m], 18)
        B.tube([(-0.075 * s, 0, 0.185 * s), (-0.088 * s, 0, 0.27 * s), (-0.05 * s, 0, 0.325 * s), (0.05 * s, 0, 0.325 * s), (0.088 * s, 0, 0.27 * s), (0.075 * s, 0, 0.185 * s)], 0.021 * s, M['steel'], 8)
        B.lathe(0, -0.128 * s, 0.10 * s, [(0.045 * s, 0), (0.04 * s, 0.012), (0, 0.013)], M['cream'], 12, tilt=(math.pi / 2, 0, 0), vary=0)

    for nx, ny, m, s in ((188, 119, 'coral', 1.05), (188.2, 126, 'teal', 1.12), (188, 133.5, 'mustard', 1.2)):
        kettle(nx, ny, m, s)
    # Tyre and hammer in the front corner.
    B.at(145, 187)
    B.lathe(0, 0, 0, [(0.27, 0.02), (0.40, 0.0), (0.50, 0.035), (0.53, 0.10), (0.53, 0.20), (0.50, 0.265), (0.40, 0.30), (0.27, 0.28), (0.25, 0.20), (0.25, 0.09), (0.27, 0.02)], M['black'], 32, vary=0)
    for k in range(20):
        a = TAU * k / 20
        for z, off in ((0.045, 0), (0.165, 0.5)):
            b = a + off * TAU / 20
            B.box(math.cos(b) * 0.535, math.sin(b) * 0.535, z, (0.055, 0.075, 0.09), M['black'], rot=(0, 0, b), bev=0.01, vary=0.1)
    B.ring(0, 0, 0.292, 0.43, 0.011, M['yellow'], seg=32, rseg=4)
    B.tube([(-0.62, 0.16, 0.315), (0.30, -0.08, 0.33)], 0.022, M['wood'], 8); B.box(0.36, -0.095, 0.275, (0.15, 0.25, 0.12), M['steel'], rot=(0, 0, -0.26), bev=0.02)
    # The ball tower by the right edge.
    B.at(233.5, 82)
    B.box(0, 0, 0, (0.40, 0.36, 0.05), M['steel'], bev=0.014)
    for sx in (-1, 1):
        B.box(sx * 0.17, 0.10, 0.04, (0.035, 0.035, 1.02), M['steel'], bev=0.006)
    for k, m in enumerate(('navy', 'green', 'coral')):
        z = 0.20 + k * 0.345
        B.ring(0, -0.01, z - 0.09, 0.145, 0.014, M['chrome'], seg=20, rseg=5); B.ball(0, -0.01, z, 0.165 - k * 0.012, M[m], 18)
        B.ring(0, -0.01, z, 0.167 - k * 0.012, 0.007, M['cream'], seg=24, rseg=4)
    # Two wooden jump boxes on the closed corner at the left, and plants.
    B.at(38, 102.5, 0.10)
    B.box(0, 0, 0, (0.66, 0.50, 0.50), M['oak'], bev=0.02); B.box(0.0, -0.253, 0.30, (0.20, 0.012, 0.06), M['dark'], bev=0.004)
    for sx in (-1, 1):
        B.box(sx * 0.29, -0.254, 0.04, (0.03, 0.01, 0.42), M['yellow'], bev=0)
    B.at(37, 102.0, -0.14, 0.50); B.box(0, 0, 0, (0.50, 0.40, 0.34), M['wood'], bev=0.018); B.box(0, -0.203, 0.20, (0.15, 0.012, 0.05), M['dark'], bev=0.004)
    B.ball(0.02, 0, 0.44, 0.10, M['mustard'], 14, scale=(1, 1, 0.92))
    big_leaf_plant(M, 14, 112.5, 0.24, 0.36, 13, 0.50, 'pot_b', 'leaf')
    snake_plant(M, 236, 57, 0.18, 0.30, pot_mat='pot_w')
    # Ropes and a bottle at the very front.
    B.at(48, 191)
    for k in range(3):
        B.ring(-0.16 + k * 0.012, 0.0, 0.03 + k * 0.040, 0.24 - k * 0.018, 0.024, M['tape' if k % 2 else 'black'], seg=28, rseg=6, scale=(1.15, 1))
    B.tube([(0.10, -0.06, 0.05), (0.34, -0.03, 0.045)], 0.036, M['coral'], 8)
    B.lathe(0.52, 0.05, 0, [(0, 0), (0.055, 0), (0.058, 0.19), (0.034, 0.24), (0.026, 0.27)], M['bottle'], 12); B.cyl(0.52, 0.05, 0.265, 0.033, 0.045, M['chalk'], 10, bev=0.006)
    for nx, ny, dx in ((52.6, 34, 3), (187.6, 146, -3), (4.6, 128, 3)):
        B.at(nx, ny)
        B.cyl(0, 0, 0, 0.10, 0.05, M['steel'], 14, bev=0.012); B.cyl(0, 0, 0.05, 0.035, 0.42, M['steel'], 10); B.cyl(0, 0, 0.62, 0.105, 0.03, M['steel'], 14, bev=0.01)
        B.part = GLOW; B.cyl(0, 0, 0.47, 0.078, 0.15, M['lamp'], 14, bev=0.02, vary=0); B.part = STATIC
        light(nx + dx, ny + 4, 1.7, '#ffd08a', 0.85, 0.55, 0.6)


# ======================================================================================================
# The dojo
# ======================================================================================================
def dojo_materials():
    return dict(
        tat_a=material('tatami', '#b8ba86', 'wood', scale=11, amount=0.055), tat_b=material('tatami-turned', '#a6aa77', 'wood', scale=11, amount=0.055),
        heri=material('tatami-cloth', '#2f4d46', 'fabric', scale=7), gold=material('gold-thread', '#cda552', 'plain'), grout=material('grout', '#3b2a1c', 'plain'),
        oak=material('floor-oak', '#b47a47', 'wood', scale=5), oak_d=material('floor-oak-dark', '#8f5b34', 'wood', scale=5), oak_l=material('floor-oak-light', '#c99160', 'wood', scale=5),
        beam=material('beam', '#5d3a24', 'wood', scale=5), beam_l=material('beam-light', '#7d5133', 'wood', scale=5), wall=material('plaster', '#e8dcc0', 'plain', scale=5, amount=0.06),
        paper=material('washi', '#faf2dc', 'glow'), scroll=material('scroll-paper', '#fbf5e4', 'plain'), silk=material('scroll-silk', '#5b7f8c', 'fabric', scale=7),
        ink=material('ink', '#22242a', 'plain'), seal=material('seal-red', '#c23b2f', 'plain'), line=material('court-tape', '#efe9d8', 'worn', '#b9b08f', 9),
        red=material('lacquer-red', '#b5392e', 'plain', amount=0.08), drum=material('drum-wood', '#a24a2a', 'wood', scale=5), skin=material('drum-skin', '#f4e6c8', 'leather', scale=4, amount=0.05),
        stud=material('studs', '#d8b25c', 'metal', scale=8), black=material('black-lacquer', '#2a2624', 'plain'), iron=material('iron', '#3b3f46', 'metal', scale=7),
        straw=material('straw', '#d8b46c', 'wood', scale=9, amount=0.13), rope=material('rope', '#e9d3a0', 'fabric', scale=9), log=material('dummy-log', '#c18a55', 'wood', scale=5),
        log_d=material('dummy-arm', '#9b6538', 'wood', scale=6), navy=material('indigo', '#32466f', 'fabric', scale=7), navy_l=material('indigo-light', '#4d6796', 'fabric', scale=7),
        grille=material('grille', '#c9d0d8', 'metal', scale=9), white=material('cotton', '#f3efe4', 'fabric', scale=7), stone=material('stone', '#8d9190', 'speckle', '#c5c8c2', 6),
        pot_b=material('pot-blue', '#476f98', 'plain'), soil=material('soil', '#54392a', 'speckle', '#7d5a42', 9),
        brass=material('brass', '#dcae55', 'metal', scale=6), leaf=material('leaf', '#4b8a45', 'leaf', '#8cc862', 5), leaf_d=material('leaf-dark', '#2e6540', 'leaf', '#5fa964', 5),
        leaf_y=material('leaf-lime', '#7bb84a', 'leaf', '#c6de72', 5), bark=material('bark', '#6f4b31', 'wood', scale=6), blossom=material('blossom', '#ff9db4', 'plain'),
        moss=material('moss', '#6f9a48', 'speckle', '#96bd62', 9), tea=material('tea', '#6f8f5a', 'plain'))


DUMMY, RIVAL, DRUM = (96, 28.6), (192, 28.6), (280.2, 60)


def dojo_floor(F, M):
    """Tatami in pairs, each pair turned against the next, inside a walk of oak boards."""
    grout(F, M['grout'])
    border_boards(F, 0.66, 3, 1.7, [M['oak'], M['oak'], M['oak_d'], M['oak_l']], thick=0.060)
    L, W = 2.4, 1.2
    c = P(144, 56)
    for i in range(-5, 6):
        for j in range(-3, 4):
            cx, cy = c.x + i * L, c.y + j * L
            turned = (i + j) % 2
            for s in (-0.5, 0.5):
                x, y = (cx + s * W, cy) if turned else (cx, cy + s * W)
                F.frame = Matrix.Translation((x, y, 0)) @ Matrix.Rotation(math.pi / 2 if turned else 0, 4, 'Z')
                F.box(0, 0, 0, (L - 0.018, W - 0.018, 0.050), M['tat_b'] if turned else M['tat_a'], bev=0.012, vary=0.05, grain=0)
                for e in (-1, 1):
                    F.box(0, e * (W / 2 - 0.040), 0.048, (L - 0.020, 0.062, 0.005), M['heri'], bev=0.002, vary=0.03)
                    F.box(0, e * (W / 2 - 0.040), 0.0532, (L - 0.020, 0.010, 0.0006), M['gold'], bev=0, vary=0)
    # The court: corner marks, two starting lines and the centre cross.
    a, b = P(84, 40), P(212, 80); mid = (a + b) / 2; hw, hd = (b.x - a.x) / 2, (a.y - b.y) / 2
    F.frame = Matrix.Translation(mid)
    for sx in (-1, 1):
        for sy in (-1, 1):
            F.box(sx * (hw - 0.30), sy * hd, 0.0535, (0.66, 0.065, 0.002), M['line'], bev=0, vary=0); F.box(sx * hw, sy * (hd - 0.24), 0.0535, (0.065, 0.54, 0.002), M['line'], bev=0, vary=0)
        F.box(sx * 1.15, 0, 0.0535, (0.065, 0.90, 0.002), M['line'], bev=0, vary=0)
    for r in (math.pi / 4, -math.pi / 4):
        F.box(0, 0, 0.0535, (0.36, 0.055, 0.002), M['line'], rot=(0, 0, r), bev=0, vary=0)
    F.frame = Matrix.Identity(4)


def alcove(M):
    """The seat of honour: a raised floor, a hanging scroll, wooden swords and a branch in a vase."""
    B.frame = Matrix.Identity(4)
    q = [P(2.5, 27.5), P(45.5, 6.0), P(45.5, 34.5), P(2.5, 56.0)]
    mid = sum(q, Vector()) / 4
    shrink = lambda k: [p.lerp(mid, k) for p in q]
    flat = lambda pts: [(p.x, p.y) for p in pts]
    B.prism(flat(q), 0.0, 0.17, M['beam'], bev=0.02)
    B.prism(flat(shrink(0.055)), 0.165, 0.190, M['oak_l'], bev=0.01)
    r, r2 = shrink(0.16), shrink(0.115)
    B.prism(flat(r), 0.185, 0.215, M['tat_a'], bev=0.01)
    for i in range(4):
        x, y = (r[i] + r2[i]) / 2, (r[(i + 1) % 4] + r2[(i + 1) % 4]) / 2; d = y - x
        B.box((x.x + y.x) / 2, (x.y + y.y) / 2, 0.188, (d.length, 0.060, 0.029), M['heri'], rot=(0, 0, math.atan2(d.y, d.x)), bev=0.004)
    B.at(24.5, 17.5, EDGE)
    for x in (-1.60, 0.62, 1.60):
        B.box(x, 0.05, 0, (0.12, 0.12, 1.92), M['beam'], bev=0.018)
    B.box(0, 0.07, 0.17, (3.2, 0.05, 1.62), M['wall'], bev=0.006)
    B.box(0, 0.03, 1.60, (3.46, 0.16, 0.11), M['beam'], bev=0.02); B.box(0, 0.02, 1.80, (3.62, 0.20, 0.09), M['beam_l'], bev=0.02); B.box(0, 0.03, 0.17, (3.2, 0.11, 0.08), M['beam'], bev=0.012)
    # The scroll: silk, paper, one brushed circle with a brushed hill in it, and a seal.
    x0 = -0.50
    B.box(x0, 0.025, 0.42, (0.66, 0.018, 1.12), M['silk'], bev=0.003); B.box(x0, 0.012, 0.56, (0.52, 0.012, 0.82), M['scroll'], bev=0.002)
    for z in (0.40, 1.53):
        B.cyl(x0 - 0.38, 0.015, z, 0.026, 0.76, M['beam'], 10, tilt=(0, math.pi / 2, 0), bev=0.006)
    pts = [(x0 + math.cos(a) * 0.175, 0.001, 1.02 + math.sin(a) * 0.175) for a in [math.radians(110 + i * 14) for i in range(24)]]
    B.tube(pts, 0.019, M['ink'], 6, vary=0)
    with held():
        for px, pz, pr in ((0, 0.985, 0.052), (-0.060, 1.05, 0.021), (-0.022, 1.078, 0.023), (0.022, 1.078, 0.023), (0.060, 1.05, 0.021)):
            B.lathe(x0 + px, 0.006, pz, [(pr, 0), (pr, 0.010), (0, 0.010)], M['ink'], 12, tilt=(math.pi / 2, 0, 0), vary=0)
    with sewing(Matrix.Translation((x0, 0.007, 0)) @ Matrix.Rotation(math.pi / 2, 4, 'X')) as S:      # X along the wall, Y up it
        brushed(S, [(-0.115, 0.945, 0.010), (-0.085, 0.965, 0.019), (-0.050, 1.005, 0.022), (-0.015, 1.040, 0.019), (0.020, 1.030, 0.014),
                    (0.055, 0.995, 0.011), (0.090, 0.972, 0.008), (0.122, 0.965, 0.003)], 0, 0.010, M['ink'])
        brushed(S, [(-0.040, 0.915, 0.004), (0.000, 0.921, 0.009), (0.045, 0.918, 0.007), (0.085, 0.924, 0.002)], 0, 0.010, M['ink'])
    B.box(x0 + 0.17, 0.0, 0.63, (0.065, 0.012, 0.065), M['seal'], bev=0.002, vary=0)
    # Three wooden swords on pegs.
    for k, z in enumerate((0.72, 0.98, 1.24)):
        for px in (0.86, 1.36):
            B.box(px, -0.03, z - 0.045, (0.035, 0.16, 0.05), M['beam_l'], bev=0.008)
        B.tube([(0.74, -0.075, z + 0.030), (1.08, -0.075, z + 0.018), (1.52, -0.075, z + 0.045)], 0.021, M[('log', 'beam_l', 'black')[k]], 8)
        B.tube([(0.66, -0.075, z + 0.036), (0.86, -0.075, z + 0.026)], 0.026, M[('navy', 'red', 'navy')[k]], 8); B.cyl(0.87, -0.075, z + 0.026, 0.050, 0.014, M['black'], 14, tilt=(0, math.pi / 2, 0))
    # The vase with a blossoming branch, and an offering stand.
    B.at(9.5, 36, 0, 0.21)
    B.lathe(0, 0, 0, [(0, 0), (0.09, 0), (0.15, 0.08), (0.155, 0.17), (0.09, 0.28), (0.055, 0.33), (0.075, 0.37), (0.055, 0.365), (0, 0.30)], M['pot_b'], 20)
    B.tube([(0, 0, 0.32), (0.05, 0, 0.55), (-0.02, 0, 0.74), (0.12, 0, 0.98)], 0.015, M['bark'], 6); B.tube([(0.03, 0, 0.60), (0.20, -0.02, 0.76), (0.26, 0, 0.90)], 0.011, M['bark'], 5); B.tube([(0, 0, 0.72), (-0.17, 0, 0.86)], 0.010, M['bark'], 5)
    twigs = [(Vector((0.0, 0, 0.62)), Vector((0.12, 0, 0.99))), (Vector((0.07, 0, 0.64)), Vector((0.26, 0, 0.92))), (Vector((0, 0, 0.73)), Vector((-0.18, 0, 0.87)))]
    for k in range(17):
        base = twigs[k % 3][0].lerp(twigs[k % 3][1], k / 16)
        B.ball(base.x + RNG.uniform(-0.035, 0.035), RNG.uniform(-0.05, 0.03), base.z + RNG.uniform(-0.03, 0.04), RNG.uniform(0.026, 0.042), M['blossom' if k % 4 else 'white'], 7)
    B.at(37, 25, EDGE, 0.21)
    B.box(0, 0, 0.13, (0.42, 0.30, 0.03), M['log'], bev=0.008); B.box(0, 0, 0, (0.26, 0.20, 0.14), M['log'], bev=0.008)
    for x in (-0.09, 0.09):
        B.lathe(x, 0, 0.16, [(0, 0), (0.05, 0), (0.06, 0.05), (0.035, 0.10), (0.02, 0.13), (0, 0.13)], M['white'], 14)
    B.ball(0, 0, 0.205, 0.045, M['blossom'], 10)
    andon(M, 41, 33, 0.21, 0.50, 2.0)


def andon(M, nx, ny, z=0.0, h=0.55, pool=1.9):
    """A paper lantern in a dark frame."""
    B.at(nx, ny, 0, z); w = 0.27
    B.box(0, 0, 0, (w + 0.09, w + 0.09, 0.05), M['beam'], bev=0.012); B.box(0, 0, h, (w + 0.07, w + 0.07, 0.035), M['beam'], bev=0.01)
    for sx in (-1, 1):
        for sy in (-1, 1):
            B.box(sx * w / 2, sy * w / 2, 0.03, (0.032, 0.032, h), M['beam'], bev=0.006)
    for zz in (h * 0.36, h * 0.70):
        B.box(0, -w / 2 - 0.004, zz, (w, 0.014, 0.016), M['beam'], bev=0); B.box(w / 2 + 0.004, 0, zz, (0.014, w, 0.016), M['beam'], bev=0); B.box(-w / 2 - 0.004, 0, zz, (0.014, w, 0.016), M['beam'], bev=0)
    B.tube([(-0.09, 0, h + 0.03), (-0.06, 0, h + 0.10), (0.06, 0, h + 0.10), (0.09, 0, h + 0.03)], 0.012, M['iron'], 6)
    B.part = GLOW; B.box(0, 0, 0.055, (w - 0.014, w - 0.014, h - 0.055), M['paper'], bev=0.004, vary=0); B.part = STATIC
    light(nx, ny + 3, pool, '#ffc06a', 0.95, z + h * 0.6, 0.85)


def shoji(M, nx, ny, rot, panels=3, w=0.98, h=1.42):
    """Sliding paper screens in one frame; the paper shows light at night."""
    B.at(nx, ny, rot); W = panels * w
    for s in (-1, 1):
        B.box(s * (W / 2 + 0.05), 0.02, 0, (0.10, 0.12, h + 0.16), M['beam'], bev=0.016)
    B.box(0, 0.02, h + 0.06, (W + 0.32, 0.15, 0.09), M['beam'], bev=0.018); B.box(0, 0.02, 0, (W + 0.08, 0.13, 0.055), M['beam'], bev=0.012)
    for k in range(panels):
        x, y = (k - (panels - 1) / 2) * w, 0.028 if k % 2 else -0.008
        for s in (-1, 1):
            B.box(x + s * (w / 2 - 0.028), y, 0.05, (0.050, 0.034, h), M['beam_l'], bev=0.006)
        for z in (0.05, 0.40, h):
            B.box(x, y, z, (w - 0.05, 0.034, 0.050), M['beam_l'], bev=0.006)
        B.box(x, y, 0.095, (w - 0.10, 0.020, 0.31), M['oak'], bev=0.004)
        for i in range(1, 4):
            B.box(x + (i / 4 - 0.5) * (w - 0.10), y - 0.006, 0.44, (0.017, 0.018, h - 0.43), M['beam_l'], bev=0)
        for j in range(1, 5):
            B.box(x, y - 0.006, 0.44 + j * (h - 0.44) / 5, (w - 0.09, 0.018, 0.017), M['beam_l'], bev=0)
        B.lathe(x + (0.36 if k % 2 else -0.36), y - 0.018, 0.62, [(0.036, 0), (0.030, 0.006), (0, 0.004)], M['iron'], 14, tilt=(math.pi / 2, 0, 0), vary=0)
        B.part = GLOW; B.box(x, y + 0.004, 0.44, (w - 0.09, 0.008, h - 0.43), M['paper'], bev=0, vary=0.02); B.part = STATIC


def name_board(M):
    """The members' wooden name tags in rows; every tag carries a mark, no words."""
    B.at(216, 15.4, EDGE)
    for s in (-1, 1):
        B.box(s * 1.48, 0.04, 0, (0.11, 0.11, 1.62), M['beam'], bev=0.016)
    B.box(0, 0.05, 0.40, (2.9, 0.05, 1.06), M['oak_d'], bev=0.01); B.box(0, 0.02, 1.52, (3.28, 0.18, 0.09), M['beam_l'], bev=0.018)
    for row in range(3):
        z = 0.47 + row * 0.335
        B.box(0, 0.0, z - 0.035, (2.8, 0.055, 0.035), M['beam_l'], bev=0.006)
        for k in range(13):
            if (k * 5 + row * 7) % 11 == 3:
                continue
            x = (k - 6) * 0.208
            B.box(x, -0.002, z, (0.135, 0.026, 0.262), M['log'], bev=0.006, vary=0.12)
            m = M['seal'] if (k + row) % 6 == 0 else M['ink']
            for q in range(2 + (k * 3 + row) % 2):
                B.box(x + (0.008 if q % 2 else -0.006), -0.017, z + 0.045 + q * 0.064, (0.052 + 0.012 * ((k + q) % 3), 0.006, 0.026), m, bev=0, vary=0)


def weapon_rack(M):
    """Staffs and training spears upright in a stand."""
    B.at(72, 14.8, -EDGE)
    for z in (0.16, 0.86):
        B.box(0, 0.0, z, (2.10, 0.13, 0.065), M['beam_l'], bev=0.014)
    for s in (-1, 1):
        B.box(s * 1.04, 0, 0, (0.10, 0.13, 1.04), M['beam'], bev=0.016); B.box(s * 1.04, -0.02, 0, (0.13, 0.44, 0.055), M['beam'], bev=0.014)
    for k in range(7):
        x = (k - 3) * 0.285
        h = (1.50, 1.62, 1.36, 1.74, 1.40, 1.60, 1.48)[k]
        B.tube([(x, -0.085, 0.03), (x + 0.012 * (k - 3), -0.075, h)], 0.024, M[('log', 'beam_l', 'log_d')[k % 3]], 8)
        for z in (0.55, 0.62):
            B.cyl(x + 0.004 * (k - 3), -0.082, z, 0.031, 0.045, M[('red', 'navy', 'white')[k % 3]], 10)
        if k % 2:
            B.ball(x + 0.012 * (k - 3), -0.075, h + 0.035, 0.055, M['red' if k % 4 == 1 else 'white'], 12, scale=(1, 1, 1.15))
        else:
            B.cyl(x + 0.012 * (k - 3), -0.075, h - 0.01, 0.026, 0.03, M['stud'], 10, bev=0.006)


def wooden_dummy(M):
    """The training dummy: a post with arms that whirls round when it is hit."""
    B.at(*DUMMY)
    B.cyl(0, 0, 0, 0.34, 0.07, M['beam'], 8, bev=0.02); B.cyl(0, 0, 0.065, 0.24, 0.05, M['iron'], 20, bev=0.012)
    for k in range(4):
        a = TAU * k / 4 + TAU / 8
        B.cyl(math.cos(a) * 0.27, math.sin(a) * 0.27, 0.07, 0.024, 0.016, M['stud'], 8)
    kit.move('dummy', 'spin', spot(0, 0, 0))
    B.lathe(0, 0, 0.11, [(0, 0), (0.135, 0), (0.150, 0.03), (0.150, 1.26), (0.135, 1.31), (0.06, 1.34), (0, 1.345)], M['log'], 14, vary=0)
    for z in (0.30, 1.16):
        B.lathe(0, 0, z, [(0.150, 0), (0.160, 0.008), (0.160, 0.055), (0.150, 0.063)], M['red'], 16, vary=0)
    B.lathe(0, 0, 0.56, [(0.150, 0), (0.172, 0.012), (0.172, 0.20), (0.150, 0.212)], M['straw'], 16, vary=0)
    for z in (0.585, 0.665, 0.745):
        B.ring(0, 0, z, 0.172, 0.013, M['rope'], seg=18, rseg=5)
    # Arms at three heights, thick at the post and thin at the hand.
    for a, z, L in ((-100, 1.06, 0.50), (-20, 1.02, 0.50), (120, 0.98, 0.50), (-150, 0.88, 0.44), (40, 0.86, 0.44)):
        d = Vector((math.cos(math.radians(a)), math.sin(math.radians(a)), 0.05)); p = Vector((0, 0, z)) + d * 0.12
        B.tube([p, p + d * L * 0.5], 0.044, M['log_d'], 10); B.tube([p + d * L * 0.48, p + d * L], 0.031, M['log_d'], 10); B.ball(*(p + d * L), 0.037, M['log_d'], 8)
        B.tube([p + d * L * 0.60, p + d * L * 0.74], 0.037, M['white'], 10)
    d = Vector((math.cos(math.radians(-70)), math.sin(math.radians(-70)), 0)); B.tube([Vector((0, 0, 0.42)) + d * 0.12, Vector((0, 0, 0.36)) + d * 0.36, Vector((0, 0, 0.13)) + d * 0.46], 0.042, M['log_d'], 10)
    # A straw hat, so it reads as somebody.
    B.lathe(0, 0, 1.43, [(0.36, -0.02), (0.37, 0.0), (0.20, 0.11), (0.05, 0.20), (0, 0.215)], M['straw'], 20, vary=0); B.lathe(0, 0, 1.41, [(0, 0.02), (0.36, 0.0)], M['log_d'], 20, vary=0)
    for r, z in ((0.29, 1.475), (0.185, 1.542), (0.095, 1.60)):
        B.ring(0, 0, z, r, 0.008, M['rope'], seg=20, rseg=4)
    kit.rest()


def chest_plate(S, M):
    """A plain steel plate with cut corners, bent round the chest and a little proud in the middle, held by four rivets."""
    half, low, mid, high, cut = 0.44, 0.725, 0.800, 0.915, 0.028      # half its angle round the chest; its foot, middle and head
    across = [-half, -half + cut / 0.27, -half / 3, half / 3, half - cut / 0.27, half]
    t = bmesh.new(); rows = []
    for u in across:
        a, c = -math.pi / 2 + u, cut if abs(u) == half else 0
        rows.append([t.verts.new((math.cos(a) * q, math.sin(a) * q, z)) for q, z in ((0.250, low + c), (0.266, low + c), (0.277, mid), (0.264, high - c), (0.250, high - c))])
    for a, b in zip(rows, rows[1:]):
        for i in range(5):
            t.faces.new((a[i], b[i], b[(i + 1) % 5], a[(i + 1) % 5]))
    t.faces.new(rows[0][::-1]); t.faces.new(rows[-1])
    bmesh.ops.recalc_face_normals(t, faces=t.faces); t.normal_update(); S.add(t, M['grille'], vary=0)
    for u in (-0.31, 0.31):
        for z in (0.755, 0.885):
            a = -math.pi / 2 + u
            S.lathe(math.cos(a) * 0.265, math.sin(a) * 0.265, z, [(0.012, 0), (0.009, 0.007), (0, 0.009)], M['iron'], 8, tilt=(math.pi / 2, 0, a + math.pi / 2), vary=0)


def straw_rival(M):
    """A straw fighter in practice armour on a springy post."""
    B.at(*RIVAL)
    B.box(0, 0, 0, (0.72, 0.13, 0.075), M['beam'], bev=0.02); B.box(0, 0, 0, (0.13, 0.66, 0.075), M['beam'], bev=0.02); B.cyl(0, 0, 0.07, 0.10, 0.09, M['iron'], 14, bev=0.016)
    kit.move('rival', 'sway', spot(0, 0, 0.10))
    B.cyl(0, 0, 0.10, 0.050, 0.55, M['log'], 12)
    B.lathe(0, 0, 0.44, [(0, 0), (0.17, 0), (0.205, 0.05), (0.215, 0.30), (0.235, 0.52), (0.18, 0.62), (0.08, 0.66), (0, 0.66)], M['straw'], 20, vary=0)
    for z, r in ((0.47, 0.20), (0.53, 0.214)):
        B.ring(0, 0, z, r, 0.015, M['rope'], seg=20, rseg=5)
    # Breastplate with a plain metal plate on it, skirt plates, shoulder cords.
    B.lathe(0, 0, 0.66, [(0.215, 0), (0.250, 0.02), (0.262, 0.20), (0.245, 0.33), (0.215, 0.35)], M['navy'], 22, vary=0); B.lathe(0, 0, 0.965, [(0.238, 0), (0.258, 0.008), (0.250, 0.040), (0.232, 0.048)], M['stud'], 22, vary=0)
    with held():
        for px, pz, pr in ((0, 0.785, 0.055), (-0.064, 0.856, 0.022), (-0.024, 0.884, 0.024), (0.024, 0.884, 0.024), (0.064, 0.856, 0.022)):
            a = -math.pi / 2 + px / 0.262
            B.lathe(math.cos(a) * 0.258, math.sin(a) * 0.258, pz, [(pr, 0), (pr, 0.012), (0, 0.014)], M['white'], 12, tilt=(math.pi / 2, 0, a + math.pi / 2), vary=0)
    with sewing() as S:
        chest_plate(S, M)
    for k in range(5):
        a = -math.pi / 2 + (k - 2) * 0.62
        B.box(math.cos(a) * 0.245, math.sin(a) * 0.245, 0.45, (0.135, 0.030, 0.215), M['navy_l' if k % 2 else 'navy'], rot=(0, 0, a + math.pi / 2), bev=0.010)
    B.tube([(-0.60, 0, 0.94), (0.60, 0, 0.94)], 0.036, M['log'], 10)
    for s in (-1, 1):
        B.tube([(s * 0.24, 0, 0.94), (s * 0.44, 0, 0.94)], 0.072, M['straw'], 12); B.ring(s * 0.43, 0, 0.94, 0.074, 0.011, M['rope'], axis='x', seg=14, rseg=5)
        B.ball(s * 0.57, -0.01, 0.94, 0.098, M['navy'], 14, scale=(1.15, 1, 0.95)); B.tube([(s * 0.44, 0, 0.94), (s * 0.50, 0, 0.94)], 0.078, M['navy_l'], 12)
        B.tube([(s * 0.13, -0.19, 1.02), (s * 0.17, -0.02, 1.13), (s * 0.13, 0.17, 1.04)], 0.016, M['white'], 6)
    # The helmet: shell, side flaps, a bright grille.
    B.ball(0, 0.015, 1.27, 0.182, M['navy'], 20, scale=(1, 1, 1.05))
    B.box(0, -0.01, 1.075, (0.24, 0.24, 0.06), M['navy_l'], bev=0.02)
    for s in (-1, 1):
        B.box(s * 0.205, 0.02, 1.085, (0.030, 0.27, 0.23), M['navy'], rot=(0, s * -0.42, 0), bev=0.010)
    B.ring(0, -0.118, 1.265, 0.122, 0.017, M['red'], axis='y', seg=22, rseg=6, scale=(1, 1.12))
    for k in range(5):
        z = 1.175 + k * 0.045; half = 0.118 * math.sqrt(max(0.05, 1 - ((z - 1.265) / 0.137) ** 2))
        B.tube([(-half, -0.120, z), (0, -0.178, z), (half, -0.120, z)], 0.0085, M['grille'], 5, vary=0)
    B.tube([(0, -0.165, 1.14), (0, -0.184, 1.265), (0, -0.165, 1.39)], 0.009, M['grille'], 5, vary=0)
    for s in (-1, 1):
        B.tube([(s * 0.05, 0.19, 1.27), (s * 0.12, 0.25, 1.12)], 0.011, M['red'], 5)
    kit.rest()


def big_drum(M):
    """The big drum on its stand, its skin turned to the partner and the player."""
    yaw = math.radians(-128)                                         # the skin looks to the front left
    B.at(*DRUM)
    base = B.frame.copy()
    B.frame = base @ Matrix.Rotation(yaw, 4, 'Z')
    # Here local X is the drum's axis (towards the skin). A stand of two trestles.
    for x in (-0.20, 0.20):
        B.box(x, 0, 0, (0.09, 0.86, 0.075), M['beam'], bev=0.018)
        for s in (-1, 1):
            B.tube([(x, s * 0.38, 0.05), (x, s * 0.24, 0.52)], 0.038, M['beam_l'], 8)
        B.box(x, 0, 0.30, (0.075, 0.62, 0.065), M['beam_l'], bev=0.014)
    for s in (-1, 1):
        B.box(0, s * 0.31, 0.14, (0.44, 0.055, 0.060), M['beam_l'], bev=0.012)
    kit.move('drum', 'drum', spot(0, 0, 0.84), yaw)
    R, H = 0.46, 0.66
    pro = [(R * 0.90, -H / 2)] + [(R * (0.90 + 0.17 * math.cos(u * math.pi / 2)), u * H / 2) for u in (-0.8, -0.55, -0.28, 0, 0.28, 0.55, 0.8)] + [(R * 0.90, H / 2)]
    B.lathe(0, 0, 0.84, pro, M['drum'], 28, tilt=(0, math.pi / 2, 0), vary=0)
    for s in (-1, 1):
        B.lathe(s * (H / 2 - 0.045), 0, 0.84, [(R * 0.94, 0), (R * 0.965, 0.022), (R * 0.925, 0.058), (R * 0.86, 0.064), (0, 0.058)], M['skin'], 28, tilt=(0, s * math.pi / 2, 0), vary=0)
        for k in range(24):
            a = TAU * k / 24
            B.ball(s * (H / 2 - 0.070), math.cos(a) * R * 0.985, 0.84 + math.sin(a) * R * 0.985, 0.020, M['stud'], 6, vary=0)
        B.ring(0, s * R * 1.09, 0.84, 0.060, 0.013, M['iron'], axis='y', seg=14, rseg=5)
    # One plain painted ring on the skin.
    x = H / 2 + 0.014
    with held():
        for py, pz, pr in ((0, 0.788, 0.132), (-0.155, 0.938, 0.055), (-0.058, 1.007, 0.060), (0.058, 1.007, 0.060), (0.155, 0.938, 0.055)):
            B.lathe(x, py, pz, [(pr, 0), (pr, 0.006), (0, 0.007)], M['red'], 18, tilt=(0, math.pi / 2, 0), vary=0)
    with sewing() as S:
        S.lathe(x, 0, 0.84, [(0.245, 0), (0.245, 0.0085), (0.185, 0.0075), (0.185, 0)], M['red'], 40, tilt=(0, math.pi / 2, 0), vary=0)
    kit.rest()
    # Two sticks leaning at the side.
    B.frame = base
    for k in range(2):
        B.tube([(0.30 + k * 0.05, 0.20, 0.02), (0.34 + k * 0.05, 0.16, 0.54)], 0.018, M['log'], 8)


def bonsai(M, nx, ny):
    B.at(nx, ny)
    B.box(0, 0, 0.0, (0.72, 0.44, 0.05), M['beam'], bev=0.012); B.box(0, 0, 0.05, (0.56, 0.34, 0.12), M['pot_b'], bev=0.03, seg=2)
    B.box(0, 0, 0.155, (0.50, 0.28, 0.02), M['soil'], bev=0.004); B.ball(-0.10, -0.02, 0.165, 0.10, M['moss'], 12, scale=(1.4, 0.9, 0.32)); B.ball(0.16, 0.03, 0.165, 0.055, M['stone'], 8, scale=(1.2, 0.9, 0.9))
    B.tube([(-0.12, 0, 0.16), (-0.02, 0, 0.30), (-0.12, 0.01, 0.42), (0.04, 0, 0.54)], 0.036, M['bark'], 8); B.tube([(-0.05, 0, 0.36), (0.18, -0.02, 0.42)], 0.020, M['bark'], 6); B.tube([(-0.11, 0, 0.42), (-0.28, 0, 0.47)], 0.018, M['bark'], 6)
    for (x, y, z), r in (((0.05, 0, 0.60), 0.20), ((0.24, -0.03, 0.46), 0.15), ((-0.31, 0, 0.51), 0.15)):
        B.ball(x, y, z, r * 0.74, M['leaf_d'], 10, scale=(1.15, 1, 0.52), tint=(0.6, 0.66, 0.6))
        for k in range(46):
            zz = 1 - 1.5 * ((k * 0.61803) % 1); a = k * 2.399; s = math.sqrt(max(0, 1 - zz * zz)); n = Vector((math.cos(a) * s, math.sin(a) * s, zz))
            lit = 0.82 + 0.25 * max(0, zz)
            B.leaf(Vector((x, y, z)) + Vector((n.x * 1.15, n.y, n.z * 0.52)) * r * RNG.uniform(0.7, 0.95), n + Vector((0, 0, 0.35)), RNG.uniform(0.06, 0.09), 0.030, 0.4, M['leaf' if k % 2 else 'leaf_y' if zz > 0.5 else 'leaf_d'], seg=2, tint=(lit, lit, lit))


def dojo_small_things(M):
    # Straw sandals in a row at the near corner, left where the mats begin.
    B.at(48, 102.6, 0, 0.06)
    B.box(0, 0.02, 0, (1.86, 0.44, 0.05), M['beam_l'], bev=0.014)
    for k in range(3):
        for s in (-1, 1):
            x = (k - 1) * 0.58 + s * 0.098; m = M[('red', 'navy', 'white')[k]]
            B.ball(x, 0.02, 0.070, 0.160, M[('straw', 'log', 'straw')[k]], 12, scale=(0.50, 1, 0.16))
            for e in (-1, 1):
                B.tube([(x, 0.115, 0.088), (x + e * 0.044, 0.03, 0.112), (x + e * 0.064, -0.05, 0.086)], 0.016, m, 6)
    bonsai(M, 144, 103)
    # A stack of sitting cushions and a tea tray.
    B.at(236, 102.0, 0, 0.06)
    for k, m in enumerate(('navy', 'red', 'navy_l')):
        B.box(-0.18, 0, k * 0.085, (0.46, 0.42, 0.085), M[m], rot=(0, 0, (k - 1) * 0.06), bev=0.038, seg=3)
    B.ball(-0.18, 0, 0.257, 0.020, M['white'], 8, scale=(1, 1, 0.5))
    B.box(0.50, 0.0, 0, (0.62, 0.42, 0.04), M['black'], bev=0.012)
    B.lathe(0.38, 0.05, 0.04, [(0, 0), (0.095, 0), (0.130, 0.07), (0.100, 0.135), (0.04, 0.155), (0, 0.165)], M['iron'], 16)
    B.ring(0.38, 0.05, 0.205, 0.075, 0.011, M['iron'], axis='y', seg=14, rseg=5); B.tube([(0.27, 0.05, 0.10), (0.21, 0.05, 0.165)], 0.018, M['iron'], 6)
    for x, y in ((0.60, 0.09), (0.66, -0.09)):
        B.lathe(x, y, 0.04, [(0, 0), (0.038, 0), (0.056, 0.075), (0.047, 0.075), (0, 0.048)], M['white'], 12); B.lathe(x, y, 0.098, [(0, 0.0), (0.047, 0.0)], M['tea'], 10, vary=0)
    # The left walk: a barrel of bamboo swords and lanterns.
    B.at(7.6, 67)
    B.lathe(0, 0, 0, [(0, 0), (0.185, 0), (0.205, 0.03), (0.215, 0.24), (0.205, 0.46), (0.185, 0.48), (0.170, 0.47), (0.17, 0.10), (0, 0.09)], M['oak'], 18, vary=0)
    for z in (0.09, 0.37):
        B.ring(0, 0, z, 0.212, 0.012, M['iron'], seg=22, rseg=5)
    for k in range(6):
        a = TAU * k / 6 + 0.3; x, y = math.cos(a) * 0.09, math.sin(a) * 0.09
        B.tube([(x, y, 0.10), (x * 2.0, y * 1.6 + 0.02, 1.02 + 0.05 * (k % 3))], 0.019, M['log' if k % 2 else 'straw'], 7)
        B.tube([(x * 1.62, y * 1.4, 0.74), (x * 1.98, y * 1.6 + 0.018, 1.00 + 0.05 * (k % 3))], 0.024, M['white'], 7); B.cyl(x * 1.62, y * 1.4, 0.725, 0.043, 0.014, M['black'], 12)
    andon(M, 7.5, 82, 0.0, 0.50, 1.8)
    andon(M, 281, 82, 0.0, 0.50, 1.8)


# ======================================================================================================
# Assembly
# ======================================================================================================
FL = Build()
GENERATOR = 'Championship scripts/build-cage-batch2-maps.py'
if GYM:
    M = gym_materials()
    gym_floor(FL, M)
    mirrors(M); pegboard(M); long_rack(M); lockers(M); neon(M)
    for k, (nx, ny) in enumerate(BAGS):
        punching_bag(M, nx, ny, 'bag' if not k else f'bag-{k + 1}', ('navy', 'mustard', 'coral') if k else ('coral', 'teal', 'mustard'))
    for k, (nx, ny) in enumerate(TREADMILLS):
        treadmill(M, k, nx, ny, ('teal', 'coral', 'mustard')[k])
    for k, (nx, ny) in enumerate(BIKES):
        bike(M, k, nx, ny, ('coral', 'teal', 'mustard', 'navy')[k])
    dispenser(M, 231.5, 40)
    bench_press(M); gym_small_things(M)
    skirt(M['yellow'], M['steel'], M['black'])
    kit.finish(args, FL, 4, args.repo, GENERATOR, 17.0, (1900, 1500))
else:
    M = dojo_materials()
    dojo_floor(FL, M)
    alcove(M); weapon_rack(M)
    shoji(M, 120.5, 14.2, EDGE); shoji(M, 167.5, 14.2, -EDGE); shoji(M, 263.5, 14.2, -EDGE); name_board(M)
    for nx in (120, 168, 264):
        light(nx, 24, 2.2, '#ffcf8c', 0.62, 0.9, 0.0)
    wooden_dummy(M); straw_rival(M); big_drum(M); dojo_small_things(M)
    skirt(M['brass'], M['beam_l'], M['beam'])
    kit.finish(args, FL, 3, args.repo, GENERATOR, 19.6, (2200, 1100))
