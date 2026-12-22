"""小運動場: a street basketball court in a small park."""
from ranch_cage_parts import *
import ranch_cage_marks as marks
import ranch_cage_kit as kit


def build(F):
    B = kit.B
    M = palette(dict(
        soil=('#8a6a45', 'speckle', '#b08d62', 6), grass=('#6f9f3c', 'speckle', '#9cc257', 3.2, 0.14), blade='#86b846', grass_b=('#6fa53a', 'leaf', '#a8cf5a', 5),
        teal=('#2f9d97', 'speckle', '#5bb8b0', 3.4, 0.10), teal_w=('#46aaa3', 'speckle', '#5bb8b0', 6, 0.06), coral=('#dc7446', 'speckle', '#e8926a', 3.4, 0.10),
        joint='#1d4b4c', ink='#17414c', line=('#f6efdc', 'worn', '#d5cfbd', 11), stone=('#c9c3b4', 'speckle', '#8f897c', 8), stone2=('#b5ad9d', 'speckle', '#857e71', 8),
        steel=('#3a4452', 'metal', None, 7), chrome=('#c3ccd6', 'metal', None, 9), grey='#c3cbd1', white='#f4f3ee', black='#262b33', green_d='#2e6b57', wire=('#b9c4c4', 'metal'),
        pad=('#e0563f', 'leather', None, 6, 0.08), rim='#f0772b', net=('#fbf6e6', 'plain'), ball=('#e8843a', 'leather', None, 9, 0.12), seam='#4a2a18', ballb=('#3f78c4', 'leather', None, 9), bally=('#f0b93a', 'leather', None, 9),
        wood=('#c08a55', 'wood', None, 5), wood2=('#b27b48', 'wood', None, 5), bark=('#7d5a3d', 'wood', None, 4), leaf=('#5a9a3c', 'leaf', '#8fc552', 4), leaf_l=('#83bb47', 'leaf', '#b9dc6c', 4), leaf_d=('#3c7a38', 'leaf', '#5f9f46', 4),
        flower_w='#fff7ea', flower_p='#f58fb0', flower_o='#f7a44a', flower_y='#f9d64c', towel=('#f4f1ea', 'fabric', None, 7), blue='#3b74b8', orange='#ee7d35', bottle='#69c7e8', bag=('#34517e', 'fabric', None, 6),
        lamp=('#ffe6a8', 'glow'), red_l=('#ff6a4d', 'glow'), rock=('#9d9a90', 'speckle', '#c4c1b5', 5)))
    STEPS = ((48, 95.5, 0.30), (45, 101.0, 0.26), (50.5, 105.5, 0.22))
    # ---- ground: a painted court with a stone border, lawn around it --------------------------------------
    s = 0.44; n = 12; W = s * n; top = P(48, 23).y; cx = 3.0; x0, y0 = cx - W / 2, top - W
    court = lambda x, y, m=0.0: x0 - m < x < x0 + W + m and y0 - m < y < top + m
    sheet(F, M['grass'], 0.028)
    blades(F, 26000, lambda x, y: not court(x, y, 0.17) and all((x - P(*c).x) ** 2 + (y - P(*c).y) ** 2 > r * r for *c, r in STEPS), M['blade'], h=0.075, w=0.014)
    F.box(cx, top - W / 2, -0.02, (W + 0.02, W + 0.02, 0.052), M['joint'], bev=0, vary=0)
    # One painted court without joints: ruled lines all over it read as the game's own grid (Owner 2026-12-22).
    F.box(cx, top - W / 2, 0.02, (W, W, 0.0370), M['teal'], bev=0.007, vary=0); F.box(cx, top - 2.5 * s, 0.0568, (4 * s, 5 * s, 0.0008), M['coral'], bev=0, vary=0)
    wear = random.Random(30)
    for k in range(26):                                                     # soles leave soft pale sweeps in the paint
        ux, uy, r_, a0 = x0 + wear.uniform(0.5, W - 0.5), y0 + wear.uniform(0.5, W - 2.6), wear.uniform(0.25, 0.7), wear.uniform(0, 360)
        stroke(F, arc(ux, uy, r_, a0, a0 + wear.uniform(20, 50), 8), wear.uniform(0.010, 0.022), 0.0578, M['teal_w'])
    z = 0.0595; lw = 0.052
    stroke(F, [(x0 + 0.05, y0 + 0.05), (x0 + W - 0.05, y0 + 0.05), (x0 + W - 0.05, top - 0.05), (x0 + 0.05, top - 0.05)], lw, z, M['line'], closed=True)
    kx, ky = 2 * s, 5 * s
    stroke(F, [(cx - kx, top - 0.05), (cx - kx, top - ky), (cx + kx, top - ky), (cx + kx, top - 0.05)], lw, z, M['line'])
    stroke(F, arc(cx, top - ky, 0.62, 180, 360, 32), lw, z, M['line'])
    for k in range(6):
        stroke(F, arc(cx, top - ky, 0.62, 8 + k * 30, 22 + k * 30, 6), lw, z, M['line'])
    hy = top - 0.62; R = 2.28; a = math.degrees(math.acos(2.12 / R))
    stroke(F, [(cx + 2.12, top - 0.05)] + arc(cx, hy, R, -a, -180 + a, 60) + [(cx - 2.12, top - 0.05)], lw, z, M['line'])
    for t in (0.5, 0.95, 1.4):
        for q in (-1, 1):
            stroke(F, [(cx + q * (kx + 0.03), top - t), (cx + q * (kx + 0.15), top - t)], lw, z, M['line'])
    # The game's own mark, printed on the court itself (Owner 2026-12-22: no paw, no disc).
    py = y0 + 1.12
    marks.on_floor(F, marks.emblem('faction.LUMEN'), cx, py, z + 0.0002, 0.92, M['line'], 0.032)
    b0 = [(x0, y0), (x0 + W, y0), (x0 + W, top), (x0, top)]
    for (ax, ay), (bx, by) in zip(b0, b0[1:] + b0[:1]):
        L = math.hypot(bx - ax, by - ay); m = 11; dx, dy = (bx - ax) / L, (by - ay) / L
        for k in range(m + (1 if True else 0)):
            u = (k + 0.5) / m * L if k < m else L + 0.08
            F.box(ax + dx * u + dy * 0.085, ay + dy * u - dx * 0.085, 0.0, (L / m - 0.014 if k < m else 0.15, 0.155, 0.062) if abs(dx) > 0.5 else (0.155, L / m - 0.014 if k < m else 0.15, 0.062), M['stone' if k % 3 else 'stone2'], bev=0.012, vary=0.12)
    # Stepping stones to the front corner.
    for k, (nx, ny, r) in enumerate(STEPS):
        c = P(nx, ny); F.lathe(c.x, c.y, 0.0, [(r, 0), (r, 0.07), (r - 0.02, 0.085), (0, 0.087)], M['stone'], 9, scale=(1.15, 0.9, 1), vary=0.08)

    # ---- the hoop ------------------------------------------------------------------------------------------
    B.at(48, 12.2)
    B.box(0, 0, 0, (0.52, 0.46, 0.08), M['steel'], bev=0.02)
    for sx in (-1, 1):
        for sy in (-1, 1):
            B.cyl(sx * 0.2, sy * 0.17, 0.08, 0.026, 0.03, M['chrome'], 6)
    B.cyl(0, 0, 0.07, 0.078, 2.02, M['steel'], 14); B.cyl(0, 0, 0.12, 0.125, 1.02, M['pad'], 18, bev=0.03)
    for zz in (0.36, 0.86):
        B.ring(0, 0, zz, 0.127, 0.010, M['white'], seg=20, rseg=5)
    ybd = (top - 0.20) - P(48, 12.2).y                               # board's face, measured from the pole
    B.tube([(0, 0, 1.98), (0, -0.22, 2.06), (0, ybd + 0.09, 1.98)], 0.050, M['steel'], 10)
    for q in (-1, 1):
        B.tube([(0, -0.02, 1.52), (q * 0.20, ybd + 0.08, 1.66)], 0.024, M['steel'], 8)
        B.tube([(0, ybd + 0.13, 1.98), (q * 0.34, ybd + 0.07, 2.16)], 0.020, M['steel'], 8)
    B.box(0, ybd + 0.03, 1.50, (1.30, 0.055, 0.86), M['white'], bev=0.02, seg=2)
    for zz in (1.485, 2.335):
        B.box(0, ybd + 0.02, zz, (1.36, 0.085, 0.045), M['orange'], bev=0.012)
    for q in (-1, 1):
        B.box(q * 0.66, ybd + 0.02, 1.49, (0.045, 0.085, 0.88), M['orange'], bev=0.012)
    yf = ybd - 0.004
    for q in (-1, 1):
        B.box(q * 0.245, yf, 1.66, (0.038, 0.012, 0.40), M['orange'], bev=0); B.box(0, yf, 1.66 + (0.0 if q < 0 else 0.365), (0.50, 0.012, 0.038), M['orange'], bev=0)
    B.box(0, ybd - 0.06, 1.60, (0.22, 0.12, 0.055), M['rim'], bev=0.012)
    ry = ybd - 0.36; rz = 1.635; Rr = 0.255
    B.ring(0, ry, rz, Rr, 0.021, M['rim'], seg=28, rseg=8)
    for q in (-1, 1):
        B.tube([(q * 0.09, ybd - 0.11, 1.62), (q * 0.20, ry + 0.17, rz)], 0.014, M['rim'], 6)
    kit.move('hoop', 'net', B.frame @ Vector((0, ry, rz)))
    rows, m = 6, 12
    pt = lambda k, j: Vector((math.cos(TAU * k / (2 * m)) * (Rr - 0.012 - 0.095 * (j / rows) ** 0.7), ry + math.sin(TAU * k / (2 * m)) * (Rr - 0.012 - 0.095 * (j / rows) ** 0.7), rz - 0.02 - 0.40 * j / rows))
    for k in range(m):
        for sgn in (1, -1):
            B.tube([pt(2 * k + sgn * j, j) for j in range(rows + 1)], 0.0072, M['net'], 4, vary=0)
    B.ring(0, ry, rz - 0.42, Rr - 0.107, 0.0085, M['net'], seg=20, rseg=5, vary=0)
    kit.rest()

    # ---- fence along the two back edges, a gap for the hoop --------------------------------------------------
    for nx, rot in ((20.5, EDGE), (75.5, -EDGE)):
        mesh_fence(M, nx, 24 - (nx if nx < 48 else 96 - nx) * 0.5 + 2.4, rot, 2.55, 1.42, bays=2)

    # ---- trees, bushes, flowers ------------------------------------------------------------------------------
    tree(M, 86.5, 27, h=1.62, r=0.60, leaves=400, turn=0.6, size=0.20)
    bush(M, 8.5, 31, 0.28, 120, 'flower_w', size=0.13); bush(M, 78, 18.2, 0.24, 90, None, size=0.12)
    bush(M, 41.5, 102.5, 0.23, 90, 'flower_p', size=0.12)
    flowers(M, 58, 103.5, 0.34, 9); flowers(M, 17, 21.6, 0.26, 6, ('flower_o', 'flower_w')); flowers(M, 70, 99.5, 0.22, 5, ('flower_p', 'flower_w'))
    for nx, ny in ((32, 11.2), (62, 9.2), (3, 88), (12, 93.5), (47, 109), (93.5, 88), (66, 13), (26, 14), (54, 107), (82, 94)):
        tuft(M, nx, ny, 0.15, 11, h=0.20)
    B.at(60, 99.5); rock(M, 0, 0, 0.13, seed=2); rock(M, -0.19, -0.06, 0.08, seed=5)

    # ---- bench with a towel and the sports cooler, lower left edge -------------------------------------------
    B.at(25.5, 97.6, -EDGE)
    for q in (-1, 1):
        B.box(q * 0.58, 0, 0, (0.07, 0.36, 0.05), M['steel'], bev=0.012); B.box(q * 0.58, 0, 0.04, (0.055, 0.10, 0.27), M['steel'], bev=0.012); B.box(q * 0.58, 0, 0.30, (0.06, 0.36, 0.035), M['steel'], bev=0.01)
    for k in range(4):
        B.box(0, -0.15 + k * 0.10, 0.335, (1.52, 0.088, 0.04), M['wood' if k % 2 else 'wood2'], bev=0.012, vary=0.10)
    B.box(-0.38, -0.02, 0.376, (0.24, 0.42, 0.022), M['towel'], bev=0.008); B.box(-0.38, -0.215, 0.18, (0.24, 0.018, 0.20), M['towel'], bev=0.006); B.box(-0.38, -0.226, 0.20, (0.24, 0.006, 0.035), M['blue'], bev=0)
    v = B.frame @ Vector((0.36, 0.02, 0.60)); kit.WATER[:] = [*native(v), v.z]
    B.cyl(0.36, 0.02, 0.375, 0.135, 0.29, M['orange'], 20, bev=0.02); B.cyl(0.36, 0.02, 0.655, 0.142, 0.055, M['white'], 20, bev=0.016); B.ring(0.36, 0.02, 0.45, 0.137, 0.008, M['white'], seg=20, rseg=5)
    B.box(0.36, -0.13, 0.42, (0.045, 0.06, 0.04), M['white'], bev=0.008); B.tube([(0.24, 0.02, 0.70), (0.36, 0.02, 0.78), (0.48, 0.02, 0.70)], 0.013, M['white'], 6)
    B.cyl(0.08, -0.08, 0.375, 0.035, 0.13, M['bottle'], 12, bev=0.008); B.cyl(0.08, -0.08, 0.505, 0.02, 0.03, M['white'], 8)
    B.lathe(-0.98, 0.0, 0.14, [(0, -0.26), (0.11, -0.25), (0.14, -0.21), (0.142, 0.21), (0.11, 0.25), (0, 0.26)], M['bag'], 16, tilt=(0, math.pi / 2, 0.25))
    for q in (-0.10, 0.10):
        B.ring(-0.98 + q, 0.0 + q * 0.25, 0.145, 0.146, 0.011, M['orange'], axis='x', seg=18, rseg=5)

    # ---- the ball cart, right edge ------------------------------------------------------------------------------
    def basketball(x, y, z, r, m='ball'):
        B.ball(x, y, z, r, M[m], 20, vary=0.03)
        for ax in ('x', 'y', 'z'):
            B.ring(x, y, z, r * 1.002, r * 0.035, M['seam'], axis=ax, seg=24, rseg=4, vary=0)
    B.at(70.5, 95.6, EDGE)
    w, d, h = 1.02, 0.34, 0.50
    for sx in (-1, 1):
        for sy in (-1, 1):
            B.tube([(sx * w / 2, sy * d / 2, 0.06), (sx * w / 2, sy * d / 2, h)], 0.018, M['blue'], 8); B.ball(sx * w / 2, sy * d / 2, 0.045, 0.045, M['black'], 10)
    for zz in (0.13, 0.30, h):
        B.tube([(-w / 2, -d / 2, zz), (w / 2, -d / 2, zz), (w / 2, d / 2, zz), (-w / 2, d / 2, zz)], 0.015, M['blue'], 6, closed=True)
    for k in range(7):
        x = -w / 2 + w * (k + 0.5) / 7; B.tube([(x, -d / 2, 0.13), (x, d / 2, 0.13)], 0.009, M['chrome'], 5)
    for k, m_ in enumerate(('ball', 'ballb', 'ball')):
        basketball(-0.33 + k * 0.33, 0, 0.29, 0.148, m_)
    for k, m_ in enumerate(('bally', 'ball')):
        basketball(-0.165 + k * 0.33, 0.01, 0.53, 0.148, m_)
    B.at(89.5, 84, 0.4)
    kit.move('hoop', 'ball', B.frame @ Vector((0, 0, 0.155))); basketball(0, 0, 0.155, 0.155); kit.rest()

    # ---- the light and a small scoreboard -------------------------------------------------------------------------
    floodlight(M, 14.6, 21.0, h=2.35, heads=(2, 1), pool=3.4, dx=16, dy=22)
    B.at(31, 13.5, EDGE)
    B.box(0, 0.0, 0.86, (0.92, 0.08, 0.50), M['black'], bev=0.02); B.box(0, 0.0, 1.35, (0.98, 0.11, 0.05), M['orange'], bev=0.012)
    seg = {'2': 'abged', '1': 'bc', '0': 'abcdef', '8': 'abcdefg'}
    B.part = GLOW
    for q, ch in ((-0.30, '1'), (-0.12, '0'), (0.12, '2'), (0.30, '8')):
        a_, b_, t_ = 0.055, 0.075, 0.020
        pos = dict(a=(0, 2 * b_), g=(0, 0), d=(0, -2 * b_), f=(-a_, b_), b=(a_, b_), e=(-a_, -b_), c=(a_, -b_))
        for c in seg[ch]:
            dx, dz = pos[c]; hor = c in 'agd'
            B.box(q + dx, -0.044, 1.11 + dz - (t_ / 2 if hor else b_ - 0.012), ((0.095, 0.012, t_) if hor else (t_, 0.012, 2 * b_ - 0.024)), M['red_l'], bev=0, vary=0)
    for dz in (-0.05, 0.05):
        B.box(0, -0.044, 1.10 + dz, (0.02, 0.012, 0.02), M['red_l'], bev=0, vary=0)
    B.part = STATIC
    return wall(M['stone'], M['soil'], M['steel'])
