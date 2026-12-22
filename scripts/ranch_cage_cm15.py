"""工廠: a belt low enough to walk on runs through the hall; arms, a gear wall, stores and a loading bay."""
from ranch_cage_industry import *
import ranch_cage_kit as kit
import ranch_cage_marks as marks


def build(F):
    B = kit.B; M = base(**{**IND, 'bay_j': '#2c5f63'}); slabs(F, M)
    R = -EDGE; cx, cy = 114, 108.5; L = 13.92; W = 1.16
    # ---- marks on the floor -------------------------------------------------------------------------------------------------
    for s, x0, x1 in ((-1, -5.9, 6.6), (1, -4.6, 6.6)):
        c = Matrix.Translation(P(cx, cy)) @ Matrix.Rotation(R, 4, 'Z') @ Vector(((x0 + x1) / 2, s * 0.86, 0)); n = native(c); hazard(F, M, n[0], n[1], R, x1 - x0, 0.15)
    F.at(94.5, 159.2, R); w, h = 3.9, 1.9; F.box(0, 0, 0.0515, (w, h, 0.002), M['body_l'], bev=0, vary=0)
    for q in (-1, 1):
        for k in range(8):
            F.box(-w / 2 + (k + 0.5) * w / 8, q * h / 2, 0.053, (w / 8 * 0.62, 0.075, 0.002), M['line'], bev=0, vary=0)
        for k in range(5):
            F.box(q * w / 2, -h / 2 + (k + 0.5) * h / 5, 0.053, (0.075, h / 5 * 0.62, 0.002), M['line'], bev=0, vary=0)
    bay = [(F.frame @ Vector((x, y, 0)))[:2] for x, y in ((-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2))]
    F.frame = Matrix.Identity(4); p = P(109, 165)
    marks.on_floor(F, marks.emblem('race.MECHANOID', '#eef2f4', 0.96), p.x, p.y, 0.0545, 0.62, M['ink'], 0.032)
    marks.joints(F, [bay], 0.0592, 0.75, M['bay_j'])                                                  # painted on the tiles: their joints run through
    # ---- the belt ------------------------------------------------------------------------------------------------------------------
    B.at(cx, cy, R); B.box(0, 0, 0, (L, W + 0.16, 0.055), M['dkk'], bev=0.01)
    for s in (-1, 1):
        n = 12
        for k in range(n):
            B.box(-L / 2 + (k + 0.5) * L / n, s * (W / 2 + 0.05), 0.0, (L / n - 0.012, 0.10, 0.115), M['yel' if k % 2 else 'yel_d'], bev=0.014)
            B.cyl(-L / 2 + (k + 0.5) * L / n, s * (W / 2 + 0.05), 0.113, 0.022, 0.010, M['chrome'], 8, vary=0)
    pitch = 0.29; n = int(L / pitch); kit.move('belt', 'track', B.frame @ Vector((0, 0, 0.055)), R, pitch=L / n)
    for k in range(n - 1):                                                     # it runs one slat's width and starts again: the free place is inside the press
        x = -L / 2 + (k + 0.5) * L / n; B.box(x, 0, 0.050, (L / n - 0.030, W - 0.02, 0.045), M['rub'], bev=0.010); B.box(x, 0, 0.0945, (0.050, W - 0.16, 0.004), M['shell_d'], bev=0, vary=0)
    kit.rest()
    for q in (-1, 1):
        B.cyl(q * L / 2, W / 2 + 0.02, 0.055, 0.052, W + 0.04, M['chrome'], 14, tilt=(math.pi / 2, 0, 0))
    base_ = B.frame.copy()
    # Goods on the belt.
    for k, x in enumerate((-5.22, -1.74, 1.74, 5.22)):
        B.frame = base_; kit.move(f'cargo-{k + 1}', 'cargo', B.frame @ Vector((x, 0.05, 0.1)), R, start=x + L / 2, run=L)
        carton(M, x, 0.05, 0.10, 0.52, 0.44, 0.34, 0.12 * (k % 3 - 1)); kit.rest()
    # ---- the press the belt comes out of ------------------------------------------------------------------------------------------------
    B.at(18.5, 60.5, R); band_box(M, 0, 0, 0.0, 1.30, 1.66, 0.10)
    for s in (-1, 1):
        B.box(0, s * 0.70, 0, (1.24, 0.24, 1.04), M['body'], bev=0.03, seg=2)
    B.box(-0.50, 0, 0, (0.24, 1.4, 1.04), M['body_d'], bev=0.02); B.box(0, 0, 0.62, (1.30, 1.66, 0.50), M['body'], bev=0.045, seg=2); B.box(0, 0, 1.12, (1.18, 1.52, 0.07), M['body_d'], bev=0.02); B.box(0.20, 0, 0.14, (0.70, 1.14, 0.48), M['dkk'], bev=0)
    for k in range(6):
        B.box(0.645, (k - 2.5) * 0.19, 0.30, (0.016, 0.17, 0.32), M['rub'], bev=0.004)
    B.box(0.1, -0.835, 0.72, (0.72, 0.014, 0.30), M['dkk'], bev=0.006); dial(M, -0.12, -0.835, 0.87, 0.10, 60, 'press-dial')
    B.part = GLOW
    for k in range(3):
        B.box(0.12 + k * 0.12, -0.846, 0.82, (0.075, 0.010, 0.09), M[('green_l', 'amber_l', 'red_l')[k]], bev=0, vary=0)
    B.part = STATIC; kit.move('press', 'press', B.frame @ Vector((0, 0.1, 1.19)))
    B.cyl(0, 0.1, 1.15, 0.26, 0.30, M['chrome'], 24, bev=0.02); B.cyl(0, 0.1, 1.44, 0.34, 0.12, M['yel'], 24, bev=0.03); kit.rest(); beacon(M, 0.44, -0.55, 1.19, 'press-lamp', 'amber_l')

    # ---- the store along the back edge ---------------------------------------------------------------------------------------------------------
    edge_at(25, 12, EDGE, 0.38); w, d = 2.45, 0.60
    for x in (-w / 2, 0, w / 2):
        for y in (-d / 2, d / 2):
            B.box(x, y, 0, (0.065, 0.065, 1.56), M['bin_b'], bev=0.008)
    for z in (0.10, 0.60, 1.10):
        B.box(0, 0, z, (w + 0.06, d, 0.045), M['pal'], bev=0.008); B.box(0, -d / 2 - 0.012, z - 0.03, (w + 0.10, 0.045, 0.085), M['arm'], bev=0.010)
    for q in (-1, 1):
        B.tube([(q * w / 2, d / 2, 0.15), (q * w / 2, -d / 2, 1.05)], 0.014, M['bin_b'], 5)
    carton(M, -0.90, 0, 0.145, 0.46, 0.44, 0.34); carton(M, -0.36, 0.02, 0.145, 0.50, 0.42, 0.30, 0.06); carton(M, 0.36, 0, 0.145, 0.54, 0.46, 0.36, -0.05); carton(M, 0.93, 0.02, 0.145, 0.42, 0.42, 0.28)
    for k in range(7):
        x = -1.02 + k * 0.34; m = ('bin_r', 'bin_y', 'bin_b', 'bin_g')[k % 4]; B.prism([(x - 0.145, -0.24), (x + 0.145, -0.24), (x + 0.145, 0.20), (x - 0.145, 0.20)], 0.645, 0.80, M[m], bev=0.014); B.box(x, -0.02, 0.795, (0.24, 0.36, 0.006), M['dkk'], bev=0, vary=0); B.box(x, -0.246, 0.70, (0.14, 0.008, 0.055), M['dial'], bev=0, vary=0)
        for j in range(3):
            B.cyl(x - 0.06 + 0.06 * j, -0.08 + 0.08 * (j % 2), 0.795, 0.035, 0.03, M['chrome' if (k + j) % 2 else 'copper'], 8)
    carton(M, -0.78, 0, 1.145, 0.62, 0.44, 0.32, 0.03); carton(M, -0.80, 0, 1.47, 0.40, 0.36, 0.24, -0.12); carton(M, 0.86, 0, 1.145, 0.52, 0.44, 0.36, -0.04)
    for k in range(3):
        B.ring(0.10, 0.0, 1.20 + k * 0.075, 0.20, 0.045, M['rub'], seg=22, rseg=8)
    # ---- the gear wall: three wheels turn behind the frame ---------------------------------------------------------------------------------------------
    edge_at(72, 12, -EDGE, 0.30); w = 2.62
    B.box(0, 0.02, 0, (w, 0.46, 0.34), M['body_d'], bev=0.02); band_box(M, 0, 0.02, 0.02, w, 0.46, 0.10, 14); B.box(0, 0.16, 0.34, (w, 0.16, 1.14), M['dk'], bev=0.01)
    for x, ww in ((-w / 2 + 0.09, 0.18), (w / 2 - 0.09, 0.18)):
        B.box(x, 0.02, 0.32, (ww, 0.44, 1.16), M['body'], bev=0.025, seg=2)
    B.box(0, 0.02, 1.44, (w, 0.48, 0.17), M['body'], bev=0.03, seg=2); B.box(0, 0.02, 1.61, (w + 0.06, 0.52, 0.04), M['yel'], bev=0.012)
    def gear(x, y, z, r, teeth, mat, prop, t=0.12, hub='chrome', turn=0.0, way=1):
        f = B.frame.copy(); kit.move(prop, 'gear', f @ Vector((x, y, z)), -EDGE, rate=way * 8.4 / teeth); B.frame = f @ Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.pi / 2, 4, 'X') @ Matrix.Rotation(turn, 4, 'Z')
        poly = []
        for k in range(teeth):
            for da, rr in ((-0.30, r * 0.86), (-0.17, r), (0.17, r), (0.30, r * 0.86)):
                a = TAU * (k + da) / teeth; poly.append((math.cos(a) * rr, math.sin(a) * rr))
        B.prism(poly, 0, t, M[mat], bev=0.012); B.lathe(0, 0, t, [(r * 0.66, 0), (r * 0.62, 0.02), (r * 0.30, 0.02), (r * 0.26, 0.05), (0, 0.05)], M[mat], 28, vary=0); B.lathe(0, 0, t + 0.045, [(r * 0.16, 0), (r * 0.14, 0.035), (0, 0.04)], M[hub], 14)
        for k in range(5):
            a = TAU * k / 5; B.lathe(math.cos(a) * r * 0.46, math.sin(a) * r * 0.46, t + 0.021, [(r * 0.105, 0), (0, 0.001)], M['dkk'], 14, vary=0)
        kit.rest(); B.frame = f
    gear(-0.58, 0.07, 0.90, 0.46, 14, 'yel', 'gear-1'); gear(0.20, 0.07, 0.78, 0.36, 11, 'arm', 'gear-2', turn=0.14, way=-1); gear(0.74, 0.07, 1.10, 0.29, 9, 'copper', 'gear-3', turn=0.18, way=1)
    dial(M, 0.98 - 0.30, -0.215, 0.20, 0.10, 100, 'wall-dial-1'); dial(M, 0.98, -0.215, 0.20, 0.10, 20, 'wall-dial-2')
    pipe(M, [(-1.14, 0.16, 1.62), (-1.14, 0.16, 1.86), (0.30, 0.16, 1.86), (0.30, 0.16, 1.63)], 0.055, 'copper', (0.5,)); beacon(M, 1.12, 0.02, 1.65, 'wall-lamp', 'green_l')
    # ---- arms ------------------------------------------------------------------------------------------------------------------------------------
    def robot(nx, ny, rot, prop, bend=1.0, load=None):
        B.at(nx, ny); B.box(0, 0, 0, (0.80, 0.80, 0.055), M['haz_k'], bev=0.012)
        for a in range(4):
            for k in range(3):
                c, s = math.cos(a * math.pi / 2), math.sin(a * math.pi / 2); u = (k - 1) * 0.26; B.box(c * 0.355 - s * u, s * 0.355 + c * u, 0.055, (0.085, 0.13, 0.004), M['haz_y'], rot=(0, 0, a * math.pi / 2), bev=0, vary=0)
        B.lathe(0, 0, 0.05, [(0, 0), (0.30, 0), (0.30, 0.05), (0.24, 0.10), (0.23, 0.20), (0, 0.20)], M['dk'], 26)
        B.at(nx, ny, rot); kit.move(prop, 'arm', B.frame @ Vector((0, 0, 0.25)), rot)
        B.lathe(0, 0, 0.25, [(0, 0), (0.25, 0), (0.26, 0.03), (0.24, 0.17), (0.16, 0.22), (0, 0.23)], M['arm'], 26)
        for s in (-1, 1):
            B.box(0, s * 0.155, 0.40, (0.26, 0.075, 0.28), M['arm'], bev=0.03, seg=2)
        def link(a, b, r0, r1, m):
            taper([a, tuple((Vector(a) * 2 + Vector(b)) / 3), b], [r0, (r0 + r1) / 2, r1], M[m], 14)
        def joint(p, r, w_):
            B.cyl(p[0], p[1] + w_ / 2, p[2], r, w_, M['dk'], 20, tilt=(math.pi / 2, 0, 0), bev=0.02); B.cyl(p[0], p[1] - w_ / 2 + 0.002, p[2], r * 0.55, 0.012, M['chrome'], 14, tilt=(math.pi / 2, 0, 0))
        s0, e0, w0 = (0, 0, 0.60), (-0.16, 0, 1.22), (0.66, 0, 1.22 - 0.16 * bend); joint(s0, 0.145, 0.40); link(s0, e0, 0.125, 0.095, 'arm'); joint(e0, 0.125, 0.27); link(e0, w0, 0.105, 0.070, 'arm'); B.box(0.18, 0, 1.24 - 0.05 * bend, (0.20, 0.17, 0.035), M['dkk'], bev=0.008)
        joint(w0, 0.085, 0.19); g = Vector(w0); B.cyl(g.x, 0, g.z - 0.22, 0.060, 0.18, M['chrome'], 14); B.box(g.x, 0, g.z - 0.27, (0.34, 0.12, 0.055), M['dk'], bev=0.012)
        for s in (-1, 1):
            B.box(g.x + s * 0.155, 0, g.z - 0.46, (0.030, 0.10, 0.20), M['yel'], bev=0.008)
        if load:
            carton(M, g.x, 0, g.z - 0.60, 0.27, 0.26, 0.26)
        B.tube([(-0.10, 0.12, 0.42), (-0.30, 0.12, 0.80), (-0.26, 0.12, 1.24), (0.05, 0.10, 1.34)], 0.022, M['dkk'], 7); kit.rest()
    robot(76, 54, -2.05, 'arm-1', 1.0, True); robot(171, 118, -1.25, 'arm-2', 1.2)
    robot(224, 129, -2.45, 'arm-3', 0.8, True)
    # ---- boiler with its pipes along the far edge -----------------------------------------------------------------------------------------------------------
    edge_at(211, 97.5, -EDGE, 0.42)
    for x in (-0.42, 0.52):
        B.box(x, 0, 0, (0.16, 0.56, 0.30), M['dk'], bev=0.014)
    B.lathe(-0.80, 0, 0.66, [(0, 0), (0.24, 0.02), (0.37, 0.09), (0.41, 0.19), (0.41, 1.50), (0.37, 1.60), (0.24, 1.67), (0, 1.69)], M['copper'], 30, tilt=(0, math.pi / 2, 0))
    for x in (-0.44, 0.05, 0.54):
        B.ring(x, 0, 0.66, 0.415, 0.022, M['brass'], axis='x', seg=30, rseg=6)
    dial(M, -0.20, -0.375, 0.76, 0.115, 75, 'boiler-dial'); wheel_valve(M, 0.30, -0.36, 0.64, 0.13, 'boiler-valve', use=1)
    pipe(M, [(-0.20, 0.05, 1.05), (-0.20, 0.05, 1.46), (0.42, 0.05, 1.46), (0.42, 0.05, 1.05)], 0.070, 'shell_d', (0.5,)); pipe(M, [(0.88, 0, 0.66), (1.10, 0, 0.66), (1.10, 0, 0.0)], 0.070, 'shell_d'); B.cyl(-0.52, 0.05, 1.02, 0.11, 0.42, M['dk'], 16, r2=0.09); B.cyl(-0.52, 0.05, 1.42, 0.14, 0.07, M['brass'], 16, bev=0.01)
    # A parts bench on the near side of the same hall.
    edge_at(160, 104, EDGE, 0.30)
    B.box(0, 0, 0.0, (1.30, 0.42, 0.50), M['body'], bev=0.016); B.box(0, 0, 0.50, (1.38, 0.48, 0.05), M['pal'], bev=0.012)
    for k in range(3):
        for j in range(2):
            B.box((k - 1) * 0.42, -0.215, 0.06 + j * 0.215, (0.38, 0.014, 0.19), M['body_l'], bev=0.008); B.box((k - 1) * 0.42, -0.230, 0.17 + j * 0.215, (0.14, 0.018, 0.022), M['chrome'], bev=0.004)
    B.box(0.42, 0.02, 0.55, (0.30, 0.20, 0.10), M['btn'], bev=0.02); B.box(0.42, -0.02, 0.65, (0.26, 0.05, 0.06), M['chrome'], bev=0.008); B.box(-0.15, 0.0, 0.55, (0.36, 0.22, 0.13), M['btn'], bev=0.02); B.tube([(-0.27, 0, 0.68), (-0.27, 0, 0.75), (-0.03, 0, 0.75), (-0.03, 0, 0.68)], 0.012, M['chrome'], 6); B.tube([(-0.55, -0.12, 0.565), (-0.42, 0.10, 0.565)], 0.018, M['chrome'], 6); B.ring(-0.41, 0.125, 0.565, 0.035, 0.013, M['chrome'], seg=12, rseg=5)
    # ---- loading bay: a small fork lift with its load -----------------------------------------------------------------------------------------------------------------
    B.at(75, 153, R); 
    for x, r in ((-0.46, 0.165), (0.34, 0.19)):
        for s in (-1, 1):
            B.cyl(x, s * 0.30 + 0.065, r, r, 0.13, M['rub'], 20, tilt=(math.pi / 2, 0, 0), bev=0.02); B.cyl(x, s * 0.30 + (-0.066 if s < 0 else 0.076), r, r * 0.52, 0.012, M['yel'], 14, tilt=(math.pi / 2, 0, 0))
    B.box(-0.10, 0, 0.15, (1.16, 0.52, 0.22), M['yel'], bev=0.035, seg=2); B.box(-0.50, 0, 0.32, (0.42, 0.58, 0.28), M['yel'], bev=0.07, seg=3); B.box(-0.72, 0, 0.22, (0.06, 0.50, 0.20), M['dk'], bev=0.015); band_box(M, -0.1, 0, 0.17, 1.0, 0.525, 0.06, 9)
    B.box(-0.22, 0, 0.42, (0.30, 0.38, 0.08), M['rub'], bev=0.025, seg=2); B.box(-0.38, 0, 0.48, (0.08, 0.38, 0.28), M['rub'], bev=0.025, seg=2); B.tube([(0.18, 0, 0.36), (0.08, 0, 0.64)], 0.018, M['dk'], 6); B.ring(0.07, 0, 0.65, 0.095, 0.014, M['dkk'], seg=16, rseg=5)
    for x, y in ((-0.62, 0.24), (-0.62, -0.24), (0.28, 0.24), (0.28, -0.24)):
        B.tube([(x, y, 0.35), (x * 0.92, y, 1.12)], 0.022, M['dk'], 7)
    B.box(-0.16, 0, 1.11, (0.88, 0.56, 0.035), M['dk'], bev=0.012)
    for k in range(4):
        B.box(-0.16, (k - 1.5) * 0.12, 1.145, (0.80, 0.035, 0.016), M['yel'], bev=0.004)
    for s in (-1, 1):
        B.box(0.53, s * 0.17, 0.04, (0.060, 0.055, 1.12), M['dk'], bev=0.010); B.part = GLOW; B.ball(0.40, s * 0.21, 0.46, 0.045, M['lamp'], 10, scale=(0.6, 1, 1)); B.part = STATIC
    B.box(0.53, 0, 1.12, (0.07, 0.42, 0.05), M['dk'], bev=0.01); kit.move('fork', 'fork', B.frame @ Vector((0.6, 0, 0.1)), R)
    B.box(0.585, 0, 0.10, (0.04, 0.44, 0.26), M['yel_d'], bev=0.008)
    for s in (-1, 1):
        B.box(0.97, s * 0.15, 0.085, (0.78, 0.075, 0.028), M['chrome'], bev=0.006)
    f = B.frame.copy(); B.frame = f @ Matrix.Translation((1.06, 0, 0.115)) @ Matrix.Rotation(math.pi / 2, 4, 'Z'); z = pallet(M, 0, 0, 0, 0.74, 0.74); carton(M, -0.17, 0.0, z, 0.32, 0.62, 0.30); carton(M, 0.18, 0.02, z, 0.32, 0.60, 0.38); B.frame = f; kit.rest()
    # Stacks on pallets by the front edge; a low console with one big button.
    B.frame = Matrix.Translation(P(121, 187.5)) @ Matrix.Rotation(EDGE, 4, 'Z') @ Matrix.Translation((-0.70, 0.40, 0)); z = pallet(M, 0, 0, 0, 1.30, 0.72)
    carton(M, -0.40, 0.04, z, 0.46, 0.50, 0.32); carton(M, 0.10, 0.0, z, 0.46, 0.54, 0.28, 0.05); carton(M, 0.46, 0.05, z, 0.26, 0.40, 0.22, -0.08)
    B.frame = Matrix.Translation(P(168, 188)) @ Matrix.Rotation(-EDGE, 4, 'Z') @ Matrix.Translation((0, 0.44, 0))
    B.box(0, 0, 0, (1.40, 0.44, 0.38), M['body'], bev=0.02); band_box(M, 0, 0, 0.02, 1.40, 0.44, 0.09, 11); B.box(0, 0.0, 0.38, (1.46, 0.52, 0.055), M['shell'], bev=0.016)
    B.cyl(-0.42, 0, 0.435, 0.155, 0.035, M['yel'], 26, bev=0.008); kit.move('button', 'button', B.frame @ Vector((-0.42, 0, 0.47))); B.lathe(-0.42, 0, 0.465, [(0, 0), (0.105, 0), (0.105, 0.045), (0.085, 0.075), (0, 0.085)], M['btn'], 24); kit.rest()
    for k in range(3):
        B.box(-0.02 + k * 0.17, 0, 0.435, (0.05, 0.26, 0.010), M['dkk'], bev=0.002); B.tube([(-0.02 + k * 0.17, -0.02, 0.44), (-0.02 + k * 0.17, -0.06 + 0.06 * k, 0.58)], 0.013, M['chrome'], 6); B.ball(-0.02 + k * 0.17, -0.06 + 0.06 * k, 0.60, 0.032, M[('btn', 'yel', 'bin_g')[k]], 10)
    B.part = GLOW
    for k in range(4):
        B.box(0.50 + (k % 2) * 0.10, -0.07 + (k // 2) * 0.13, 0.435, (0.065, 0.085, 0.010), M[('green_l', 'amber_l', 'cyan_l', 'red_l')[k]], bev=0, vary=0)
    B.part = STATIC
    B.at(222, 166); z = pallet(M, 0, 0, 0, 1.0, 0.80); carton(M, -0.24, 0.10, z, 0.44, 0.46, 0.32); carton(M, 0.24, 0.08, z, 0.44, 0.50, 0.32, 0.04); carton(M, 0.0, 0.12, z + 0.325, 0.44, 0.44, 0.28, -0.1)
    for nx, ny in ((52, 122), (142, 172)):
        B.at(nx, ny); B.cyl(0, 0, 0, 0.13, 0.03, M['dk'], 18, bev=0.008)
        for k in range(5):
            B.cyl(0, 0, 0.03 + k * 0.085, 0.072, 0.085, M['yel' if k % 2 == 0 else 'haz_k'], 16, vary=0)
        B.ball(0, 0, 0.455, 0.072, M['yel'], 14, scale=(1, 1, 0.6))
    for nx, ny, r, c in ((48, 40, 3.0, '#ffe7b0'), (190, 118, 2.8, '#ffe7b0'), (110, 160, 2.6, '#ffe7b0')):
        light(nx, ny, r, c, 0.45, 2.0, 0.0)
    return wall(M['yel'], M['body_d'], M['dk'])
