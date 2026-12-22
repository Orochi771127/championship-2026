"""擂台: a title fight in a small arena. The ring keeps its place and size, its open top and its two stairs (Owner)."""
from ranch_cage_parts import *
import ranch_cage_marks as marks
import ranch_cage_kit as kit

R45 = math.pi / 4


def build(F):
    B = kit.B
    M = base(par_a=('#b98350', 'wood', None, 5), par_b=('#a97444', 'wood', None, 5), par_c=('#c8935c', 'wood', None, 5), under='#5f3f26',
             carpet=('#a92a35', 'fabric', None, 9, 0.10), carpet_d=('#86202c', 'fabric', None, 9, 0.10), trim=('#e3b04b', 'fabric', None, 8),
             canvas=('#4fb0b8', 'fabric', None, 9, 0.05), disc='#17324a', apron=('#22406b', 'fabric', None, 7, 0.08), apron_d=('#1b3357', 'fabric', None, 7, 0.08),
             pad_r=('#d13c35', 'leather', None, 7), pad_b=('#2f6fc0', 'leather', None, 7), pad_w=('#f0ead9', 'leather', None, 7), rope_r='#d8443c', rope_w='#f6f1e2', rope_b='#3b78c8',
             seat_r='#d4483f', seat_rw='#f2e3cf', seat_bl='#3a74c4', seat_bw='#dfe8f2', concrete=('#a9adb3', 'speckle', '#c9ccd0', 7, 0.08), concrete2=('#8d9299', 'speckle', '#abafb5', 7, 0.08),
             curtain=('#7d1f2e', 'fabric', None, 6, 0.12), curtain_d=('#651825', 'fabric', None, 6, 0.12), leather=('#5a2f22', 'leather', None, 7), bag=('#c7362f', 'leather', None, 7, 0.14), bagb=('#2f6fc0', 'leather', None, 7, 0.14),
             belt=('#2a2530', 'leather', None, 7), glow_r=('#ff5a4a', 'glow'), glow_b=('#5ab0ff', 'glow'), glow_v=('#b98cff', 'glow'), glove=('#d63a33', 'leather', None, 8, 0.12), gloveb=('#2f6fc0', 'leather', None, 8, 0.12))
    c = P(96, 115.6); half = 4.788 / 2
    diamond = lambda r: [(c.x + r, c.y), (c.x, c.y + r), (c.x - r, c.y), (c.x, c.y - r)]
    # ---- parquet, carpet round the ring and the walk from the gate ---------------------------------------------------
    sheet(F, M['under'], 0.004)
    herringbone(F, [M['par_a'], M['par_b'], M['par_c'], M['par_a']])
    F.prism(diamond(4.42), 0.0, 0.052, M['trim'], bev=0.006, vary=0); F.prism(diamond(4.29), 0.0, 0.056, M['carpet'], bev=0.004, vary=0)
    stroke(F, diamond(4.05), 0.045, 0.0575, M['trim'], closed=True)
    top = P(96, 27).y; low = P(96, 71.4).y
    F.box(c.x, (top + low) / 2, 0.0, (1.86, top - low, 0.050), M['trim'], bev=0.006, vary=0); F.box(c.x, (top + low) / 2 - 0.2, 0.0, (1.66, top - low + 0.4, 0.0562), M['carpet'], bev=0.004, vary=0)
    for q in (-1, 1):
        F.box(c.x + q * 0.70, (top + low) / 2 + 0.05, 0.0563, (0.035, top - low, 0.0010), M['trim'], bev=0, vary=0)
    # The two corners: the faction that stands there, printed on the parquet itself (Owner 2026-12-22: no disc round a mark).
    for nx, ny, key in ((21, 151, 'LUMEN'), (171, 151, 'IRON')):
        p = P(nx, ny)
        marks.on_floor(F, marks.emblem('faction.' + key, k=0.9), p.x, p.y, 0.0432, 0.90, M['line'], 0.032)

    # ---- the ring ------------------------------------------------------------------------------------------------------
    B.at(96, 115.6, R45)
    B.box(0, 0, 0.0, (4.70, 4.70, 0.26), M['apron'], bev=0.01)
    for s, (dx, dy, lx, ly) in enumerate(((0, -1, 1, 0), (-1, 0, 0, 1))):
        n = 22                                                              # pleats of the skirt on the two sides the player sees
        for k in range(n):
            u = (k + 0.5) / n * 4.72 - 2.36; o = 2.352 + (0.014 if k % 2 else 0.0)
            B.box(dx * o + lx * u, dy * o + ly * u, 0.02, ((0.215 if lx else 0.05), (0.05 if lx else 0.215), 0.225), M['apron' if k % 2 else 'apron_d'], bev=0.012, vary=0.02)
        B.box(dx * 2.385, dy * 2.385, 0.05, (4.74 if lx else 0.016, 4.74 if ly else 0.016, 0.022), M['trim'], bev=0.003, vary=0)
    B.box(0, 0, 0.255, (4.788, 4.788, 0.035), M['disc'], bev=0.012)
    # The canvas is one stretched sheet: seams across it read as the game's own grid (Owner 2026-12-22).
    B.box(0, 0, 0.285, (4.62, 4.62, 0.035), M['canvas'], bev=0.006, vary=0)
    sq = lambda r: [(-r, -r), (r, -r), (r, r), (-r, r)]
    B.frame = Matrix.Translation(P(96, 115.6)) @ Matrix.Rotation(R45, 4, 'Z')
    for r, w, mt in ((2.10, 0.05, 'line'),):
        for a in range(4):
            x, y = ((0, -r), (r, 0), (0, r), (-r, 0))[a]; B.box(x, y, 0.3203, (2 * r + w if a % 2 == 0 else w, w if a % 2 == 0 else 2 * r + w, 0.001), M[mt], bev=0, vary=0)
    B.at(96, 115.6)
    marks.lay(B, marks.rift(0.92), lambda u, v, q: (u * 1.34, v * 1.34, 0.3212 + q), 0.0010, M['line'], 0.026)
    # Posts with a padded corner each: red for Lumen, blue for Iron.
    B.frame = Matrix.Translation(P(96, 115.6)) @ Matrix.Rotation(R45, 4, 'Z'); e = 2.27; H = 1.22; levels = (0.56, 0.78, 1.00)
    corner = {(-1, 1): 'pad_r', (1, -1): 'pad_b', (1, 1): 'pad_w', (-1, -1): 'pad_w'}       # local (-1,1) = left on the screen, (1,-1) = right
    for (sx, sy), pad in corner.items():
        x, y = sx * e, sy * e
        B.cyl(x, y, 0.0, 0.066, H, M['steel'], 14, bev=0.01); B.ball(x, y, H + 0.03, 0.075, M['gold'], 12); B.cyl(x, y, 0.29, 0.12, 0.05, M['steel'], 14, bev=0.012)
        a = math.atan2(-sy, -sx)
        for z in levels:
            B.box(x + math.cos(a) * 0.105, y + math.sin(a) * 0.105, z - 0.085, (0.10, 0.20, 0.17), M[pad], rot=(0, 0, a), bev=0.028, seg=2)
        B.box(x + math.cos(a) * 0.085, y + math.sin(a) * 0.085, 0.42, (0.045, 0.10, 0.68), M[pad], rot=(0, 0, a), bev=0.018, seg=2)
    base_ = B.frame.copy()
    for k in range(4):                                                      # each side's ropes swing as one part
        B.frame = base_ @ Matrix.Rotation(k * math.pi / 2, 4, 'Z')
        kit.move(f'rope-{k}', 'rope', B.frame @ Vector((0, -e, 0.78)), R45 + k * math.pi / 2)
        for z, mt in zip(levels, ('rope_b', 'rope_w', 'rope_r')):
            B.tube([(x_, -e, z - 0.018 * (1 - (x_ / 2.12) ** 2)) for x_ in (-2.12, -1.4, -0.7, 0, 0.7, 1.4, 2.12)], 0.026, M[mt], 8, vary=0)
            for q in (-1, 1):
                B.cyl(q * 2.15, -e, z, 0.017, 0.10, M['chrome'], 8, tilt=(0, q * math.pi / 2, 0))
        for x_ in (-0.75, 0.75):
            B.box(x_, -e, levels[0] - 0.05, (0.030, 0.062, levels[2] - levels[0] + 0.09), M['rope_w'], bev=0.008)
        kit.rest()
    # Stairs: steel treads, a strip of carpet, a side rail.
    for (nx, ny), rot in (((57.2, 132.5), -R45), ((134.8, 132.5), R45)):
        B.at(nx, ny, rot)
        for k, h in enumerate((0.093, 0.187, 0.28)):
            y = (k - 1) * 0.162
            B.box(0, y, 0, (0.945, 0.166, h - 0.02), M['steel'], bev=0.008); B.box(0, y, h - 0.02, (0.955, 0.170, 0.020), M['chrome'], bev=0.006); B.box(0, y, h, (0.60, 0.150, 0.007), M['carpet'], bev=0.003, vary=0)
        for q in (-1, 1):
            B.tube([(q * 0.50, -0.25, 0.0), (q * 0.50, -0.25, 0.36), (q * 0.50, 0.22, 0.62), (q * 0.50, 0.22, 0.26)], 0.018, M['chrome'], 7)

    # ---- the gate at the top: curtain, lit frame, board, banners ----------------------------------------------------------
    B.at(96, 21)
    B.box(0, 0.10, 0, (2.40, 0.10, 2.02), M['dark'], bev=0.01)
    for q in (-1, 1):                                                       # the curtain, drawn a little to each side
        kit.move('curtain-' + ('l' if q < 0 else 'r'), 'curtain', B.frame @ Vector((q * 0.88, 0, 1.92)))
        for k in range(8):
            x = q * (0.88 - k * 0.088); B.cyl(x, 0.0 + 0.016 * (k % 2), 0.03, 0.052, 1.88, M['curtain' if k % 2 else 'curtain_d'], 10, scale=(1, 1, 1) if False else None) if False else B.lathe(x, 0.016 * (k % 2), 0.03, [(0, 0), (0.056, 0), (0.050, 0.9), (0.046, 1.88), (0, 1.88)], M['curtain' if k % 2 else 'curtain_d'], 10, vary=0.03)
        kit.rest()
        B.box(q * 1.10, -0.02, 0, (0.34, 0.36, 2.12), M['steel'], bev=0.025, seg=2); B.box(q * 1.10, -0.02, 0, (0.44, 0.46, 0.10), M['gold'], bev=0.015)
        B.part = GLOW
        for z in range(9):
            B.box(q * 1.10, -0.203, 0.18 + z * 0.205, (0.22, 0.012, 0.155), M['glow_r' if q < 0 else 'glow_b'], bev=0.0, vary=0.0)
        B.part = STATIC
    B.box(0, -0.04, 2.02, (2.66, 0.44, 0.10), M['gold'], bev=0.018); B.box(0, 0.0, 2.12, (2.56, 0.26, 0.66), M['dark'], bev=0.03, seg=2); B.box(0, 0.0, 2.76, (2.64, 0.32, 0.06), M['gold'], bev=0.014)
    B.part = GLOW; B.box(0, -0.134, 2.16, (2.42, 0.012, 0.58), M['screen'], bev=0, vary=0, tint=(0.20, 0.26, 0.42))
    for q, key in ((-1, 'LUMEN'), (1, 'IRON')):
        marks.lay(B, marks.emblem('faction.' + key, k=1.0), lambda u, v, d, q=q: (q * 0.78 + u * 0.245, -0.142 - d, 2.45 + v * 0.245), 0.0010)
    for pts in ([(-0.24, 2.60), (-0.12, 2.31), (0.0, 2.60)], [(0.24, 2.58), (0.19, 2.61), (0.08, 2.60), (0.06, 2.52), (0.10, 2.465), (0.20, 2.435), (0.24, 2.38), (0.20, 2.315), (0.10, 2.30), (0.05, 2.335)]):
        B.tube([(x, -0.146, z) for x, z in pts], 0.021, M['amber_l'], 6, vary=0)
    B.part = STATIC; light(96, 30, 3.0, '#ffd9b0', 0.8, 1.6, 0.8); light(82, 26, 1.8, '#ff6a5a', 0.8, 1.0, 0.6); light(110, 26, 1.8, '#6ab4ff', 0.8, 1.0, 0.6)
    # Spotlights on two towers at the inner corners of the hall, looking down at the canvas.
    for q, nx in ((-1, 53.5), (1, 138.5)):
        B.at(nx, 80); B.box(0, 0, 0, (0.42, 0.42, 0.06), M['steel'], bev=0.012)
        for x in (-0.11, 0.11):
            for y in (-0.11, 0.11):
                B.tube([(x, y, 0.05), (x, y, 2.55)], 0.020, M['chrome'], 6)
        for k in range(9):
            z = 0.14 + k * 0.27
            for (x0, y0), (x1, y1) in (((-0.11, -0.11), (0.11, -0.11)), ((0.11, -0.11), (0.11, 0.11)), ((-0.11, 0.11), (-0.11, -0.11))):
                B.tube([(x0, y0, z), (x1, y1, z + 0.27)], 0.010, M['chrome'], 5)
        B.box(0, 0, 2.55, (0.34, 0.34, 0.05), M['steel'], bev=0.01); B.box(-q * 0.20, -0.02, 2.62, (1.02, 0.07, 0.07), M['steel'], bev=0.012)
        for k in range(3):
            x = -q * (0.20 + (k - 1) * 0.34); B.lathe(x, -0.06, 2.55, [(0, 0), (0.085, 0), (0.125, 0.20), (0.115, 0.21), (0, 0.17)], M['dark'], 14, tilt=(math.radians(128), 0, -q * 0.35))
            B.part = GLOW; B.lathe(x - q * 0.055, -0.205, 2.445, [(0.105, 0), (0, 0.004)], M['lamp'], 14, tilt=(math.radians(128), 0, -q * 0.35), vary=0); B.part = STATIC
    light(96, 112, 5.6, '#fff1d0', 0.85, 2.6, 0.0)

    # ---- a rack of three hanging bags on each side, every bag its own part -------------------------------------------------------
    def rack(nx, ny, mt, band_, prop):
        B.at(nx, ny); w = 1.72; h = 1.66
        for q in (-1, 1):
            B.box(q * w / 2, 0, 0, (0.13, 0.62, 0.055), M['steel'], bev=0.016); B.box(q * w / 2, 0, 0.05, (0.085, 0.085, h), M['steel'], bev=0.014); B.tube([(q * w / 2, -0.26, 0.05), (q * w / 2, 0, 0.42)], 0.020, M['steel'], 6)
            B.tube([(q * w / 2, 0, h - 0.30), (q * (w / 2 - 0.26), 0, h)], 0.018, M['steel'], 6); B.box(q * w / 2, 0, h + 0.03, (0.12, 0.12, 0.05), M['gold'], bev=0.012)
        B.box(0, 0, h - 0.03, (w, 0.085, 0.085), M['steel'], bev=0.014); B.box(0, 0, 0.24, (w, 0.05, 0.05), M['steel'], bev=0.010)
        for k in range(3):
            x = (k - 1) * 0.52; kit.move(f'{prop}-{k + 1}', 'speed', B.frame @ Vector((x, 0, h - 0.04)))
            B.cyl(x, 0, h - 0.09, 0.032, 0.06, M['chrome'], 10); B.tube([(x, 0, h - 0.08), (x, 0, h - 0.32)], 0.010, M['chrome'], 6)
            z = h - 0.88
            B.lathe(x, 0, z, [(0, 0), (0.07, 0.010), (0.145, 0.085), (0.170, 0.185), (0.150, 0.310), (0.085, 0.430), (0.040, 0.505), (0.034, 0.555), (0, 0.56)], M[mt], 22, vary=0.02)
            B.lathe(x, 0, z + 0.155, [(0.166, 0), (0.1735, 0.008), (0.1735, 0.062), (0.166, 0.070)], M[band_], 22, vary=0)
            for a in range(6):
                ca, sa = math.cos(a * math.pi / 3 + 0.5), math.sin(a * math.pi / 3 + 0.5)
                B.tube([(x + ca * r, sa * r, z + y) for r, y in ((0.150, 0.082), (0.173, 0.185), (0.152, 0.310), (0.087, 0.430))], 0.0055, M[band_], 4, vary=0)
            kit.rest()
    rack(65.4, 48, 'bag', 'pad_w', 'speed-r'); rack(126.6, 48, 'bagb', 'pad_w', 'speed-b')

    # ---- seats for the crowd along the back edges, red side and blue side ----------------------------------------------------------
    stand(M, 24, 100, EDGE, -1.62, 0.80, ('seat_r', 'seat_rw'), rows=2, boards=False, front=(-1.62, 0.15)); stand(M, 168, 100, -EDGE, -0.80, 1.62, ('seat_bl', 'seat_bw'), rows=2, boards=False, front=(-0.15, 1.62))
    # The front row ends short of the ring: that is the way to the bags behind it.
    # Corner men: stool, bucket, towel stand.
    def corner_kit(nx, ny, q, pad, gl):
        B.at(nx, ny)
        B.lathe(0, 0, 0.42, [(0, 0), (0.19, 0), (0.20, 0.02), (0.19, 0.06), (0, 0.065)], M[pad], 20)
        for a in range(3):
            t = TAU * a / 3 + 0.5; B.tube([(math.cos(t) * 0.10, math.sin(t) * 0.10, 0.42), (math.cos(t) * 0.20, math.sin(t) * 0.20, 0.0)], 0.017, M['steel'], 6)
        B.ring(0, 0, 0.16, 0.155, 0.010, M['steel'], seg=18, rseg=5)
        x = q * 0.52
        B.lathe(x, -0.02, 0, [(0, 0), (0.13, 0), (0.165, 0.26), (0.15, 0.262), (0.12, 0.03), (0, 0.03)], M['chrome'], 20); B.lathe(x, -0.02, 0.19, [(0.142, 0), (0, 0.001)], M['bottle'], 20, vary=0); B.ring(x, -0.02, 0.262, 0.165, 0.009, M['chrome'], seg=20, rseg=5)
        B.lathe(x, -0.03, 0.19, [(0, 0), (0.05, 0.0), (0.055, 0.05), (0.03, 0.07), (0, 0.072)], M['mustard'], 8)
        for s in (-1, 1):
            B.tube([(-x + s * 0.24, 0.05, 0), (-x + s * 0.24, 0.05, 0.86)], 0.017, M['chrome'], 7); B.box(-x + s * 0.24, 0.05, 0, (0.05, 0.30, 0.025), M['chrome'], bev=0.006)
        B.tube([(-x - 0.24, 0.05, 0.86), (-x + 0.24, 0.05, 0.86)], 0.017, M['chrome'], 7)
        B.box(-x - 0.07, 0.022, 0.50, (0.24, 0.016, 0.375), M['towel'], bev=0.005); B.box(-x - 0.07, 0.010, 0.55, (0.24, 0.008, 0.035), M[pad], bev=0.0, vary=0)
        for s in (0, 1):                                                    # gloves hung by their laces
            B.ball(-x + 0.13 + s * 0.07, -0.01 - s * 0.02, 0.60 - s * 0.05, 0.066, M[gl], 12, scale=(0.85, 0.9, 1.25)); B.ball(-x + 0.10 + s * 0.07, -0.05 - s * 0.02, 0.61 - s * 0.05, 0.030, M[gl], 8, scale=(0.8, 0.8, 1.3)); B.box(-x + 0.13 + s * 0.07, -0.01 - s * 0.02, 0.655 - s * 0.05, (0.085, 0.085, 0.07), M['pad_w'], bev=0.015)
            B.tube([(-x + 0.13 + s * 0.07, 0.0, 0.71 - s * 0.05), (-x + 0.15, 0.03, 0.86)], 0.006, M['pad_w'], 4)
    corner_kit(13, 120, 1, 'pad_r', 'glove'); corner_kit(179, 120, -1, 'pad_b', 'gloveb')

    # ---- the judges' table with the bell and the champion's belt -----------------------------------------------------------------------------
    B.at(96, 170)
    B.box(0, 0, 0.40, (1.90, 0.56, 0.05), M['wood2'], bev=0.012); B.box(0, 0.0, 0.03, (1.84, 0.50, 0.38), M['curtain'], bev=0.012)
    for k in range(13):
        B.box(-0.86 + k * 0.1433, -0.258, 0.03, (0.10, 0.03, 0.40), M['curtain' if k % 2 else 'curtain_d'], bev=0.012, vary=0.02)
    B.box(0, -0.278, 0.385, (1.92, 0.012, 0.045), M['trim'], bev=0.003, vary=0); B.box(0, 0, 0.45, (1.92, 0.40, 0.008), M['carpet_d'], bev=0.003, vary=0)
    B.box(-0.70, 0.02, 0.455, (0.30, 0.26, 0.03), M['wood'], bev=0.008); kit.move('bell', 'bell', B.frame @ Vector((-0.70, 0.05, 0.62)))
    B.lathe(-0.72, 0.02, 0.50, [(0.150, 0), (0.158, 0.008), (0.150, 0.020), (0.118, 0.034), (0.105, 0.085), (0.075, 0.125), (0.030, 0.140), (0, 0.142)], M['gold'], 26, vary=0); B.cyl(-0.72, 0.02, 0.638, 0.026, 0.030, M['steel'], 10); kit.rest()
    B.cyl(-0.72, 0.02, 0.48, 0.05, 0.03, M['steel'], 12); B.tube([(-0.56, -0.09, 0.505), (-0.40, -0.03, 0.505)], 0.012, M['wood'], 6); B.cyl(-0.565, -0.095, 0.480, 0.028, 0.05, M['steel'], 10)
    for k in range(9):                                                      # the belt, laid in a shallow curve
        u = (k - 4) / 4; B.box(0.10 + u * 0.36, 0.02 - 0.05 * u * u, 0.458, (0.10, 0.13, 0.022), M['belt'], rot=(0, 0, -0.27 * u), bev=0.006)
    B.lathe(0.10, 0.02, 0.476, [(0, 0), (0.115, 0), (0.12, 0.010), (0.10, 0.022), (0, 0.024)], M['gold'], 24, vary=0); B.lathe(0.10, 0.02, 0.499, [(0.07, 0), (0.06, 0.008), (0, 0.010)], M['red'], 16, vary=0)
    for q in (-1, 1):
        B.lathe(0.10 + q * 0.20, 0.008, 0.476, [(0, 0), (0.055, 0), (0.055, 0.012), (0, 0.016)], M['gold'], 16, vary=0)
    B.box(0.62, -0.02, 0.457, (0.24, 0.18, 0.010), M['towel'], rot=(0, 0, 0.2), bev=0.002); B.tube([(0.55, -0.05, 0.474), (0.68, 0.02, 0.474)], 0.007, M['navy'], 5)
    B.cyl(0.86, 0.06, 0.455, 0.045, 0.02, M['steel'], 12); B.tube([(0.86, 0.06, 0.47), (0.86, 0.06, 0.62), (0.80, 0.03, 0.68)], 0.008, M['steel'], 5); B.ball(0.785, 0.02, 0.69, 0.028, M['dark'], 8)
    for nx in (84, 108):
        B.at(nx, 177.2); B.box(0, 0, 0.24, (0.36, 0.34, 0.045), M['leather'], bev=0.016, seg=2)
        for x in (-0.15, 0.15):
            for y in (-0.14, 0.14):
                B.tube([(x, y, 0), (x, y, 0.24)], 0.015, M['steel'], 6)
            B.tube([(x, -0.15, 0.24), (x, -0.18, 0.50)], 0.014, M['steel'], 6)
        B.box(0, -0.18, 0.38, (0.36, 0.030, 0.15), M['leather'], bev=0.012)
    # A pair of gloves and a skipping rope left on the boards at the front.
    B.at(143, 186)
    for x, y, a in ((-0.12, 0.05, 0.3), (0.17, -0.02, -0.5)):
        k = B.frame.copy(); B.frame = k @ Matrix.Translation((x, y, 0)) @ Matrix.Rotation(a, 4, 'Z')
        B.ball(0, 0.03, 0.115, 0.115, M['glove'], 16, scale=(0.95, 1.2, 0.95)); B.ball(0.105, 0.0, 0.12, 0.048, M['glove'], 10, scale=(0.8, 1.35, 0.8)); B.lathe(0, -0.09, 0.105, [(0.0, 0), (0.078, 0), (0.088, 0.10), (0.0, 0.10)], M['pad_w'], 14, tilt=(math.pi / 2, 0, 0)); B.frame = k
    B.at(49, 187); B.tube([(0.42 * math.cos(t) * (1 + 0.18 * math.sin(3 * t)), 0.20 * math.sin(t) * (1 + 0.2 * math.cos(2 * t)), 0.055) for t in [TAU * i / 40 * 0.94 for i in range(41)]], 0.013, M['pad_b'], 6)
    for x, y, a in ((0.42, 0.0, 0.2), (0.38, -0.12, -0.3)):
        B.tube([(x, y, 0.062), (x + 0.16 * math.cos(a), y + 0.16 * math.sin(a), 0.062)], 0.022, M['red'], 8)
    return wall(M['gold'], M['curtain'], M['dark'])
