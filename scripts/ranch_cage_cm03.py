"""競技場: an athletics stadium: stands, a blue track, field events, podium and flame."""
from ranch_cage_parts import *
import ranch_cage_marks as marks
import ranch_cage_kit as kit


def build(F):
    B = kit.B
    M = base(ink='#1d2350', tartan=('#4476b8', 'speckle', '#7fa5d8', 9, 0.06), tartan2=('#3d6cac', 'speckle', '#7299cf', 9, 0.06), red_t=('#c9573c', 'speckle', '#de8468', 9, 0.07), kerb=('#e9e4d6', 'speckle', '#bdb6a4', 8),
             concrete=('#a9adb3', 'speckle', '#c9ccd0', 7, 0.08), concrete2=('#8d9299', 'speckle', '#abafb5', 7, 0.08), sand=('#e8cf94', 'speckle', '#f7e6b8', 8, 0.08), sand2=('#dcbd7c', 'speckle', '#efd8a0', 8),
             seat_c='#e2674c', seat_w='#f2efe6', seat_t='#35a39b', seat_b='#3f78c4', seat_y='#eeb53c', mat_b=('#3f78c4', 'leather', None, 5, 0.06), mat_l=('#5b92d8', 'leather', None, 5, 0.06),
             flame=('#ff8a2e', 'glow'), flame2=('#ffd45a', 'glow'), stage=('#d9d4c6', 'speckle', '#b5ae9d', 8), hedge=('#4f8a3a', 'leaf', '#86bb50', 6))
    N = lambda pts: [tuple(G(*p)) for p in pts]
    outer = even(round_poly(N([(9, 50), (279, 50), (279, 89), (234, 111), (234, 173), (54, 173), (54, 111), (9, 89)]), 1.88, 16), 0.09)
    Wt = 1.34; inner = grow(outer, -Wt)
    keepout = lambda x, y: inside(x, y, OUT) and not inside(x, y, INN)
    OUT, INN = grow(outer, 0.09), grow(inner, -0.09)
    jump = P(106.5, 122); hx = P(181, 100); run0, run1 = P(118, 79), P(199, 79); pit = P(222, 79.5); circ = P(58, 79); mid = P(144, 112); BIG = 3.3
    def bare(x, y):
        return ((x - jump.x) ** 2 + (y - jump.y) ** 2 < 1.78 ** 2 and y < jump.y + 0.05) or (abs(x - hx.x) < 0.56 and hx.y - 4.05 < y < hx.y) \
            or (run0.x - 0.05 < x < run1.x + 0.6 and abs(y - run0.y) < 0.27) or (abs(x - pit.x) < 1.32 and abs(y - pit.y) < 0.66) or (x - circ.x) ** 2 + (y - circ.y) ** 2 < 0.55 ** 2
    # The Rift emblem is painted on the turf over the whole infield; everything of the field events stands on top of it.
    paint = marks.rift(0.95); EDGE_W = 0.075
    def spot(x, y):
        """Which paint lies here: the index of the shape, -1 for the white rim, None for bare turf."""
        u, v = (x - mid.x) / BIG, (y - mid.y) / BIG
        if abs(u) > 1.05 or abs(v) > 1.05:
            return None
        for k in range(len(paint) - 1, -1, -1):
            if any(inside(u, v, l) for l in paint[k][1]):
                return k
        w = (EDGE_W / BIG) ** 2
        for l in paint[0][1]:
            for (x0, y0), (x1, y1) in zip(l, l[1:] + l[:1]):
                dx, dy = x1 - x0, y1 - y0; s = max(0.0, min(1.0, ((u - x0) * dx + (v - y0) * dy) / (dx * dx + dy * dy)))
                if (u - x0 - s * dx) ** 2 + (v - y0 - s * dy) ** 2 < w:
                    return -1
        return None
    sheet(F, M['grass'], 0.028); marks.on_floor(F, paint, mid.x, mid.y, 0.0320, BIG, M['line'], EDGE_W)
    for k, n_ in ((-1, 3600), (0, 5200), (1, 2600), (2, 4200), (3, 500)):
        blades(F, n_, lambda x, y, k=k: spot(x, y) == k and not bare(x, y), M['line'] if k < 0 else paint[k][0], h=0.040, w=0.018, z=0.032, tone=(0.98, 1.30), box=(mid.x - BIG * 1.03, mid.y - BIG * 1.03, mid.x + BIG * 1.03, mid.y + BIG * 1.03))
    blades(F, 26000, lambda x, y: not inside(x, y, OUT), M['blade'], h=0.075, w=0.018)
    band = 0.95; diag = lambda x, y: int(math.floor((x + y * 0.0) / band)) % 2
    for par, tone in ((0, (0.98, 1.22)), (1, (0.68, 0.88))):
        blades(F, 26000, lambda x, y: inside(x, y, INN) and diag(x, y) == par and not bare(x, y) and spot(x, y) is None, M['blade'], h=0.050, w=0.018, tone=tone, box=(1.5, -13, 16.5, -5))
    # ---- the track --------------------------------------------------------------------------------------------------
    n = len(outer)
    for i in range(0, n, 4):
        idx = [(i + k) % n for k in range(5)] if i + 4 < n else [k % n for k in range(i, n + 1)]
        F.prism([outer[k] for k in idx] + [inner[k] for k in reversed(idx)], 0.0, 0.050, M['tartan' if (i // 8) % 2 else 'tartan2'], bev=0, vary=0.03)
    for j in range(4):
        stroke(F, grow(inner, 0.06 + (Wt - 0.12) * j / 3), 0.052, 0.0525, M['line'], closed=True)
    curb(F, inner, -0.09, 0.085, M['kerb'], 0.42); curb(F, outer, 0.09, 0.070, M['kerb'], 0.48)
    yb = P(0, 173).y
    for i in range(9):
        for j in range(2):
            F.box(P(146, 0).x + j * 0.14, yb + 0.06 + (Wt - 0.12) * (i + 0.5) / 9, 0.0515, (0.138, (Wt - 0.12) / 9 - 0.002, 0.003), M['white' if (i + j) % 2 else 'dark'], bev=0, vary=0)
    # ---- high jump, hurdle lane, runway, pit, throwing circle: what lies flat ---------------------------------------------
    F.prism([(jump.x + 1.75 * math.cos(math.radians(a)), jump.y + 1.75 * math.sin(math.radians(a))) for a in range(180, 361, 6)], 0, 0.050, M['red_t'], bev=0.01, vary=0)
    stroke(F, arc(jump.x, jump.y, 1.66, 180, 360, 50), 0.05, 0.053, M['line'])
    F.box(hx.x, hx.y - 2.0, 0.0, (1.08, 4.0, 0.050), M['red_t'], bev=0.01, vary=0)
    for q in (-1, 1):
        F.box(hx.x + q * 0.49, hx.y - 2.0, 0.0505, (0.05, 3.94, 0.002), M['line'], bev=0, vary=0)
    F.box((run0.x + run1.x) / 2, run0.y, 0.0, (run1.x - run0.x, 0.50, 0.050), M['red_t'], bev=0.01, vary=0)
    for q in (-1, 1):
        F.box((run0.x + run1.x) / 2, run0.y + q * 0.22, 0.0505, (run1.x - run0.x, 0.04, 0.002), M['line'], bev=0, vary=0)
    F.box(run1.x - 0.12, run0.y, 0.0505, (0.12, 0.44, 0.006), M['white'], bev=0.002, vary=0); F.box(run1.x - 0.03, run0.y, 0.0505, (0.04, 0.44, 0.008), M['seat_c'], bev=0.002, vary=0)
    F.box(pit.x, pit.y, 0.0, (2.36, 1.04, 0.040), M['sand'], bev=0, vary=0)
    for k in range(22):
        F.tube([(pit.x - 1.1 + k * 0.105 + 0.02 * math.sin(j), pit.y - 0.46 + j * 0.115, 0.040) for j in range(9)], 0.012, M['sand2'], 4, vary=0.08)
    for q in (-1, 1):
        for k in range(6):
            F.box(pit.x + (k - 2.5) * 0.42, pit.y + q * 0.575, 0, (0.41, 0.10, 0.085), M['wood' if k % 2 else 'wood2'], bev=0.014)
        for k in range(3):
            F.box(pit.x + q * 1.235, pit.y + (k - 1) * 0.40, 0, (0.10, 0.385, 0.085), M['wood' if k % 2 else 'wood2'], bev=0.014)
    F.lathe(circ.x, circ.y, 0, [(0.50, 0), (0.50, 0.055), (0.46, 0.060), (0.44, 0.052), (0, 0.052)], M['concrete'], 40, vary=0); disc_ring(F, circ.x, circ.y, 0.44, 0.48, 0.0615, M['line'])
    for s in (-1, 1):
        stroke(F, [(circ.x + 0.55 * math.cos(s * 0.30), circ.y + 0.55 * math.sin(s * 0.30)), (circ.x + 3.2 * math.cos(s * 0.30), circ.y + 3.2 * math.sin(s * 0.30))], 0.05, 0.083, M['line'])
    for r in (1.3, 1.9, 2.5, 3.1):
        stroke(F, arc(circ.x, circ.y, r, -17, 17, 14), 0.04, 0.083, M['line'])

    # ---- stands: poured steps, single seats, a rail and lit boards in front -----------------------------------------------------
    stand(M, 24, 12, EDGE, -1.05, 1.02, ('seat_c', 'seat_w')); stand(M, 72, 12, -EDGE, -1.02, 1.62, ('seat_c', 'seat_w'))
    stand(M, 120, 12, EDGE, -1.62, 1.02, ('seat_b', 'seat_w')); stand(M, 168, 12, -EDGE, -1.02, 1.62, ('seat_b', 'seat_w'))
    stand(M, 216, 12, EDGE, -1.62, 1.02, ('seat_t', 'seat_w')); stand(M, 264, 12, -EDGE, -1.02, 1.05, ('seat_t', 'seat_w'))
    # The big screen over the middle peak, flags over the others.
    B.at(144, 9.5)
    for q in (-1, 1):
        B.box(q * 0.62, 0, 0, (0.11, 0.11, 1.55), M['steel'], bev=0.02); B.box(q * 0.62, -0.06, 0, (0.24, 0.40, 0.07), M['steel'], bev=0.015)
        B.tube([(q * 0.62, 0, 1.10), (q * 0.20, 0, 1.55)], 0.026, M['steel'], 6)
    B.box(0, 0, 1.50, (1.98, 0.17, 1.12), M['dark'], bev=0.03, seg=2); B.box(0, 0.0, 2.60, (2.06, 0.22, 0.05), M['mustard'], bev=0.014)
    B.part = GLOW; B.box(0, -0.090, 1.56, (1.86, 0.012, 1.00), M['screen'], bev=0, vary=0, tint=(0.30, 0.42, 0.62))
    # Three factions on the board, each with its score.
    for k, (key, pts) in enumerate((('LUMEN', '7'), ('RIFT', '11'), ('IRON', '27'))):
        x = (k - 1) * 0.61
        marks.lay(B, marks.emblem('faction.' + key, k=1.0), lambda u, v, q_, x=x: (x + u * 0.235, -0.099 - q_, 2.275 + v * 0.235), 0.0010)
        digits(pts, x, -0.098, 1.80, 0.062, 0.032, gap=0.205, mat=kit.material('score_w', '#fff6d0', 'glow'))
        if k:
            B.box(x - 0.305, -0.097, 1.62, (0.012, 0.006, 0.86), M['cyan_l'], bev=0, vary=0)
    B.part = STATIC; light(144, 30, 3.4, '#8fd4ff', 0.7, 2.0, 0.9)
    fab = lambda n_, c: kit.material(n_, c, 'fabric', None, 7)
    marks.banner(44, 9.0, fab('flag_lumen', '#f3ead6'), marks.emblem('faction.LUMEN', k=0.95), 'flag', M=M, h=2.35, size=0.25, w=0.92, drop=0.62)
    marks.banner(236, 9.0, fab('flag_iron', '#2f5fa8'), marks.emblem('faction.IRON', k=1.0), 'flag-2', M=M, h=2.35, size=0.25, w=0.92, drop=0.62)

    # ---- high jump ------------------------------------------------------------------------------------------------------------------
    nx, ny = native(jump); B.at(nx, ny)
    B.box(0, 0.74, 0.0, (1.78, 1.06, 0.10), M['navy'], bev=0.03, seg=2)
    for q in (-1, 1):
        B.box(q * 0.435, 0.74, 0.10, (0.86, 1.04, 0.20), M['mat_b' if q < 0 else 'mat_l'], bev=0.045, seg=3)
    B.box(0, 0.74, 0.30, (1.76, 1.05, 0.055), M['mat_l'], bev=0.022, seg=2)
    B.box(0, 0.74, 0.3555, (0.10, 1.03, 0.003), M['white'], bev=0, vary=0)
    for q in (-1, 1):
        B.lathe(q * 0.98, 0.06, 0, [(0, 0), (0.15, 0), (0.15, 0.03), (0.05, 0.05)], M['steel'], 14); B.cyl(q * 0.98, 0.06, 0.04, 0.026, 1.22, M['white'], 10)
        for k in range(6):
            B.cyl(q * 0.98, 0.06, 0.42 + k * 0.12, 0.0275, 0.03, M['seat_c'], 10, vary=0)
        B.box(q * 0.93, 0.04, 0.905, (0.10, 0.05, 0.02), M['steel'], bev=0.004)
    kit.move('high-jump', 'bar', B.frame @ Vector((0, 0.04, 0.945)))
    for k in range(9):
        B.tube([(-0.95 + k * 0.2111, 0.04, 0.945), (-0.95 + (k + 1) * 0.2111, 0.04, 0.945)], 0.021, M['mustard' if k % 2 else 'dark'], 8, vary=0)
    kit.rest()
    # ---- hurdles --------------------------------------------------------------------------------------------------------------------------
    for k in range(3):
        nx, ny = native(hx + Vector((0, -0.75 - k * 1.22, 0))); B.at(nx, ny); kit.move(f'hurdle-{k}', 'tip', B.frame @ Vector((0, 0.16, 0.05)))
        for q in (-1, 1):
            B.box(q * 0.36, 0.0, 0.05, (0.045, 0.36, 0.035), M['steel'], bev=0.01); B.box(q * 0.36, 0.14, 0.07, (0.036, 0.036, 0.50), M['chrome'], bev=0.006)
        B.box(0, 0.125, 0.545, (0.86, 0.035, 0.115), M['white'], bev=0.012)
        for j in range(3):
            B.box(-0.30 + j * 0.30, 0.1055, 0.55, (0.15, 0.006, 0.105), M['seat_c'], bev=0, vary=0)
        B.tube([(-0.36, 0.14, 0.32), (0.36, 0.14, 0.32)], 0.012, M['chrome'], 6); kit.rest()
    # ---- shot rack, distance flags, rake, cones -------------------------------------------------------------------------------------------------
    B.at(45, 69, 0.2); B.box(0, 0, 0, (0.52, 0.22, 0.05), M['wood2'], bev=0.012)
    for k, m in enumerate(('steel', 'brass', 'steel')):
        B.ball(-0.16 + k * 0.16, 0, 0.115, 0.072, M[m], 14)
    for r in (1.3, 1.9, 2.5, 3.1):
        nx, ny = native(circ + Vector((r * math.cos(0.33), r * math.sin(0.33), 0))); B.at(nx, ny); B.tube([(0, 0, 0), (0, 0, 0.26)], 0.008, M['white'], 5)
        t = bmesh.new(); t.faces.new([t.verts.new(v) for v in ((0, 0, 0.26), (0, 0, 0.16), (0.13, 0, 0.21))]); t.normal_update(); B.add(t, M['seat_c'], vary=0)
    B.at(246, 74, 0.0); B.tube([(-0.05, -0.55, 0.05), (0.02, 0.42, 0.06)], 0.013, M['wood'], 6); B.box(-0.055, -0.58, 0.02, (0.34, 0.03, 0.035), M['steel'], bev=0.006)
    def cone(nx, ny):
        B.at(nx, ny); B.box(0, 0, 0, (0.21, 0.21, 0.022), M['seat_c'], bev=0.008); B.lathe(0, 0, 0.02, [(0.082, 0), (0.060, 0.10)], M['seat_c'], 14, vary=0); B.lathe(0, 0, 0.12, [(0.060, 0), (0.044, 0.07)], M['white'], 14, vary=0); B.lathe(0, 0, 0.19, [(0.044, 0), (0.018, 0.115), (0, 0.118)], M['seat_c'], 14, vary=0)
    for p in ((163, 96.5), (200, 96.5), (163, 150), (200, 150)):
        cone(*p)
    # ---- podium and flame at the front corners ---------------------------------------------------------------------------------------------------------
    B.at(96, 187)
    for x, h, ch in ((0, 0.42, '1'), (-0.63, 0.30, '2'), (0.63, 0.21, '3')):
        B.box(x, 0, 0, (0.61, 0.50, h), M['stage'], bev=0.022, seg=2); B.box(x, 0, h, (0.63, 0.52, 0.035), M[{'1': 'mustard', '2': 'white', '3': 'seat_c'}[ch]], bev=0.012)
        a_, h_ = 0.045, 0.045
        pos = dict(a=(0, 2 * h_), g=(0, 0), d=(0, -2 * h_), f=(-a_, h_), b=(a_, h_), e=(-a_, -h_), c=(a_, -h_))
        for c in SEGS[ch]:
            dx, dz = pos[c]; hor = c in 'agd'; k = min(1, (h - 0.07) / 0.27)
            B.box(x + dx, -0.253, 0.035 + h / 2 + dz * k - (0.012 if hor else 0.045 * k), (0.115 if hor else 0.025, 0.010, 0.025 if hor else 0.09 * k), M['navy'], bev=0, vary=0)
    B.lathe(0, 0.02, 0.455, [(0, 0), (0.10, 0), (0.10, 0.03), (0.035, 0.05), (0.022, 0.13), (0.05, 0.16), (0.115, 0.22), (0.135, 0.33), (0.120, 0.335), (0.10, 0.24), (0, 0.18)], M['gold'], 20)
    for q in (-1, 1):
        B.tube([(q * 0.125, 0.02, 0.76), (q * 0.20, 0.02, 0.76), (q * 0.20, 0.02, 0.68), (q * 0.10, 0.02, 0.645)], 0.013, M['gold'], 6)
    for q in (-1, 1):
        bush(M, 96 + q * 21, 183.0, 0.20, 80, ('flower_y' if q < 0 else 'flower_p'), size=0.11)
    B.at(192, 186.5)
    B.lathe(0, 0, 0, [(0, 0), (0.46, 0), (0.46, 0.10), (0.40, 0.12), (0.40, 0.20), (0.34, 0.22), (0.20, 0.30), (0.15, 0.62), (0.15, 0.80), (0.24, 0.86), (0.42, 0.98), (0.47, 1.06), (0.44, 1.07), (0.30, 0.98), (0, 0.95)], M['stage'], 28)
    for z, r in ((0.12, 0.415), (0.80, 0.165), (1.055, 0.468)):
        B.ring(0, 0, z, r, 0.018, M['gold'], seg=28, rseg=6)
    kit.move('flame', 'flame', B.frame @ Vector((0, 0, 0.98)))
    for x, y, s, h, m in ((0, 0.05, 0.24, 0.78, 'flame'), (-0.17, 0, 0.16, 0.50, 'flame'), (0.17, 0.02, 0.17, 0.56, 'flame'), (0.03, -0.12, 0.15, 0.46, 'flame2'), (-0.09, -0.12, 0.10, 0.30, 'flame2')):
        B.lathe(x, y, 0.98, [(0, 0), (s * 0.80, 0.05 * h), (s, 0.20 * h), (s * 0.82, 0.42 * h), (s * 0.42, 0.70 * h), (0, h)], M[m], 9, tilt=(0.05 - x * 0.3, x * 0.7, x * 3), vary=0.05)
    kit.rest(); light(192, 190, 2.6, '#ff9a4c', 1.1, 1.3, 1.4)
    # ---- light towers, clipped hedges, planting -------------------------------------------------------------------------------------------------------------
    floodlight(M, 7.2, 40, h=3.1, heads=(3, 3), pool=5.0, dx=40, dy=36); floodlight(M, 280.8, 40, h=3.1, heads=(3, 3), pool=5.0, dx=-40, dy=36)
    def hedge(nx, ny, rot, w):
        B.at(nx, ny, rot); B.box(0, 0, 0, (w, 0.24, 0.25), M['leaf_d'], bev=0.05, seg=2)
        for k in range(int(w * 150)):
            f = k % 3; x = RNG.uniform(-w / 2, w / 2)
            q, nrm = ((x, RNG.uniform(-0.11, 0.11), 0.25), (0, 0, 1)) if f else ((x, -0.12, RNG.uniform(0.04, 0.24)), (0, -1, 0.2))
            v = Vector(nrm) * 0.5 + Vector((RNG.uniform(-1, 1), RNG.uniform(-1, 1), RNG.uniform(-0.3, 0.6))) * 0.7
            B.leaf(q, v, 0.075, 0.028, 0.6, M['leaf_l' if k % 4 == 0 else 'leaf'], seg=1)
    for nx, ny, r in ((61, 180, -EDGE), (227, 180, EDGE), (131, 181, EDGE), (157, 181, -EDGE)):
        hedge(nx, ny, r, 1.05)
    for nx, ny, k in ((26, 98.5, 0), (262, 98.5, 1), (144, 175.5, 0)):
        flowers(M, nx, ny - 0.5, 0.26, 7, (('flower_o', 'flower_y', 'flower_w'), ('flower_p', 'flower_w'))[k])
    for nx, ny in ((3, 60), (285, 60), (50, 135), (50, 160), (238, 135), (238, 160), (72, 186), (120, 185), (168, 186), (216, 185), (4, 84), (284, 84), (38, 104), (250, 104)):
        tuft(M, nx, ny, 0.14, 9, h=0.18)
    return wall(M['kerb'], M['soil'], M['steel'])
