"""溫泉: a milky pool between rocks, a bath house gate, a waterfall, a tatami deck under a red parasol."""
from ranch_cage_parts import *
import ranch_cage_kit as kit


def cells(box, size, seed, jitter=0.36):
    """Irregular flagstones: the Voronoi cells of a jittered grid."""
    q = random.Random(seed); x0, y0, x1, y1 = box; nx, ny = round((x1 - x0) / size), round((y1 - y0) / size); pts = {}
    for i in range(-1, nx + 2):
        for j in range(-1, ny + 2):
            pts[i, j] = Vector((x0 + (i + 0.5 + (0.5 if j % 2 else 0) + q.uniform(-jitter, jitter)) * size, y0 + (j + 0.5 + q.uniform(-jitter, jitter)) * size))
    for (i, j), c in pts.items():
        poly = [c + Vector(v) * size * 1.6 for v in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        for di in range(-2, 3):
            for dj in range(-2, 3):
                o = pts.get((i + di, j + dj))
                if o is None or (di == 0 and dj == 0):
                    continue
                m, n = (c + o) / 2, (o - c); out = []
                for a, b in zip(poly, poly[1:] + poly[:1]):
                    da, db = (a - m).dot(n), (b - m).dot(n)
                    if da <= 0:
                        out.append(a)
                    if (da < 0) != (db < 0) and abs(da - db) > 1e-9:
                        out.append(a + (b - a) * (da / (da - db)))
                poly = out
                if len(poly) < 3:
                    break
            if len(poly) < 3:
                break
        if len(poly) > 2:
            yield c, poly


YUZU = ((128, 48), (137, 66), (150, 73), (196, 58), (218, 40), (222, 72), (252, 47), (262, 62), (248, 74), (144, 38))
RIPPLES = ((163, 52, 0.52), (236, 66, 0.44), (206, 47, 0.40), (184, 66, 0.30), (146, 29, 0.55), (146, 29, 0.75))
BATHS = ((148, 57), (208, 64), (267, 49))                                       # where a partner sits in the water


def water_data(pool):
    """The pool for the game, which lets it move: its outline twice (at the stones, and where the open water begins), and a ring round everything in it."""
    o = even(pool, 0.34); flat_ = lambda pts: [round(v, 3) for p in pts for v in (lambda q: (q[0], q[2]))(turned((p[0], p[1], 0)))]
    rings = [(*YUZU[k], 0.13) for k in range(len(YUZU))] + list(RIPPLES)
    return dict(pool=flat_(grow(o, -0.13)), pool_in=flat_(grow(o, -0.46)), rings=[round(v, 3) for nx, ny, r in rings for v in (lambda q: (q[0], q[2], r))(turned(P(nx, ny)))])


def build(F):
    B = kit.B; kit.LIT = (*kit.LIT, 'lantern')
    M = base(flag_a=('#a39c8c', 'speckle', '#bab3a2', 7, 0.09), flag_b=('#948d7e', 'speckle', '#aca595', 7, 0.09), flag_c=('#aea48e', 'speckle', '#c4baa3', 7, 0.09), moss_g=('#57614a', 'speckle', '#7a8a58', 9, 0.14), rim=('#8b8980', 'speckle', '#a9a79c', 6, 0.10), rim2=('#767570', 'speckle', '#94938c', 6, 0.10), moss=('#7d9a4c', 'speckle', '#97b45e', 7, 0.1),
             w0='#cfeee6', w1='#b0e0da', w2='#95d2cf', w3='#80c5c6', w4='#72bac0', caus='#a3dbd8', foam='#eefaf6', fall=('#bff0f0', 'glow'), fall2=('#effdfb', 'glow'), cedar=('#a8683c', 'wood', None, 5), cedar_d=('#7f4b2b', 'wood', None, 5), cedar_l=('#cf9b62', 'wood', None, 5), tub=('#d6a565', 'wood', None, 5), hoop=('#8a5a33', 'plain'),
             bam=('#c3b45a', 'leaf', '#d8cb7c', 5), bam_g=('#7fae4e', 'leaf', '#a2ca68', 5), rope='#4a3c30', roof=('#4a6078', 'plain'), roof_d=('#3a4c60', 'plain'), indigo=('#35568f', 'fabric', None, 7), indigo_d=('#2b4677', 'fabric', None, 7), crimson=('#c8443c', 'fabric', None, 7), crimson_d=('#a5342f', 'fabric', None, 7), cloth_w=('#f7f3e8', 'fabric', None, 7),
             tatami=('#b5b566', 'fabric', None, 9, 0.10), tatami_b=('#3d5b46', 'fabric', None, 7), washi=('#ffe3a0', 'glow'), slate=('#5a5f66', 'speckle', '#74797f', 7, 0.08), yuzu=('#f0b02e', 'speckle', '#f7c95a', 9, 0.06), milk='#fbf8ee', cap_b='#3f78c4', mist=('#f4fbfa', 'plain'), map_r=('#d9573a', 'leaf', '#f08a4e', 4), map_l=('#ee8a3f', 'leaf', '#f8b862', 4), map_d=('#b23c30', 'leaf', '#d2603f', 4), ink='#23303c', skin_w='#f6efdf', ember=('#ffb45a', 'glow'))
    W, D = kit.FIELD_W / 16, kit.FIELD_H / (16 * S52)
    pool = even(smooth([tuple(G(*p)) for p in ((101, 56), (112, 36), (134, 25), (163, 26), (192, 33), (222, 25), (250, 25), (273, 37), (283, 56), (273, 75), (251, 87), (222, 87), (192, 80), (162, 88), (134, 87), (112, 76))], 10), 0.14)
    out_ = grow(pool, 0.10)
    # ---- flagstones with moss between them; the pool lies in their middle -------------------------------------------------------------
    grout(F, M['moss_g']); q = random.Random(9)
    for c, poly in cells((-0.6, -D - 0.6, W + 0.6, 0.6), 0.80, 4):
        if inside(c.x, c.y, grow(pool, -0.55)):
            continue
        m = sum(poly, Vector((0, 0))) / len(poly); s = 1 - 0.030 / 0.40; F.prism([(m + (p - m) * s)[:] for p in poly], 0, 0.046 + q.uniform(0, 0.006), M[('flag_a', 'flag_b', 'flag_c', 'flag_a')[q.randrange(4)]], bev=0.014, vary=0.10)
    for k, d in enumerate((0.0, -0.17, -0.36, -0.58, -0.84)):
        flat(F, [p[:] for p in (grow(pool, d) if d else pool)], 0.0580 + k * 0.0006, M['w%d' % k])
    for c, poly in () if kit.EXPORT else cells((5.5, -8, 18.5, -1), 0.74, 21, 0.40):  # light nets on the water; in the game they move
        if inside(c.x, c.y, grow(pool, -0.34)) and (math.sin(c.x * 2.3) + math.sin(c.y * 3.1 + c.x)) > -0.15:
            m = sum(poly, Vector((0, 0))) / len(poly); r_ = [m + (p - m) * 0.86 for p in poly]
            if all(inside(p.x, p.y, pool) for p in r_):
                stroke(F, smooth([p[:] for p in r_], 5), 0.026, 0.0618, M['caus'], closed=True)
    # Rim stones, baked with the floor: low enough to step over.
    kit.B = F; n = 0; acc = 0.0; loop = even(pool, 0.05)
    for a, b in zip(loop, loop[1:] + loop[:1]):
        acc += math.dist(a[:2], b[:2])
        if acc > 0.36:
            p = Vector(a[:2]); nn = native(Vector((p.x, p.y, 0))); acc = 0.0
            if abs(nn[1] - 57) < 10 and (nn[0] < 116 or nn[0] > 268):
                continue
            F.at(*nn); rock(M, 0, 0, 0.205 + 0.045 * math.sin(n * 2.3), 'rim' if n % 3 else 'rim2', 0.02, 0.52, n); acc = 0.0; n += 1
            if n % 4 == 0:
                F.ball(0.03, 0.05, 0.095, 0.085, M['moss'], 8, scale=(1.2, 0.8, 0.45))
    F.frame = Matrix.Identity(4); kit.B = B

    # ---- helpers --------------------------------------------------------------------------------------------------------------------
    def bamboo(p, h, r=0.036, mat='bam', knots=3):
        x, y, z = p; prof = [(r, 0)]
        for k in range(knots):
            c = h * (k + 0.6) / knots; prof += [(r, c - 0.015), (r * 1.22, c), (r, c + 0.015)]
        B.lathe(x, y, z, prof + [(r, h), (r * 0.55, h), (0, h - 0.03)], M[mat], 8, vary=0.10)

    def fence(nx, ny, rot, w, h, inset=0.10, mat='bam'):
        edge_at(nx, ny, rot, inset); k_ = int(w / 0.083)
        for k in range(k_):
            bamboo((-w / 2 + (k + 0.5) * w / k_, 0, 0), h + 0.05 * math.sin(k * 1.9), 0.037, mat, 2)
        for z in (0.24, h * 0.55, h - 0.14):
            B.tube([(-w / 2 - 0.03, -0.055, z), (w / 2 + 0.03, -0.055, z)], 0.028, M['bam_g' if mat == 'bam' else 'bam'], 8)
            for k in range(0, k_, 4):
                x = -w / 2 + (k + 1.0) * w / k_; B.tube([(x - 0.03, -0.088, z - 0.03), (x + 0.03, -0.088, z + 0.03)], 0.009, M['rope'], 4, vary=0); B.tube([(x + 0.03, -0.088, z - 0.03), (x - 0.03, -0.088, z + 0.03)], 0.009, M['rope'], 4, vary=0)
        for s in (-1, 1):
            B.cyl(s * (w / 2 + 0.05), 0, 0, 0.055, h + 0.14, M['cedar_d'], 10, bev=0.012)

    def pail(x, y, z=0.0, r=0.17, h=0.15, water=False, handle=True, mat='tub'):
        n = 14
        for k in range(n):
            a = TAU * k / n; B.box(x + math.cos(a) * r, y + math.sin(a) * r, z, (0.028, TAU * r / n - 0.002, h), M[mat], rot=(0, 0, a), bev=0.004, vary=0.12)
        for k in (0.24, 0.74):
            B.ring(x, y, z + h * k, r + 0.013, 0.010, M['hoop'], seg=24, rseg=5)
        B.lathe(x, y, z + (h * 0.72 if water else 0.02), [(r - 0.01, 0), (0, 0.001)], M['w1' if water else 'cedar_l'], 20, vary=0)
        if handle:
            B.tube([(x - r, y, z + h - 0.02), (x - r, y, z + h + 0.11), (x + r, y, z + h + 0.11), (x + r, y, z + h - 0.02)], 0.013, M['cedar_l'], 6)

    def toro(nx, ny, s=1.0):
        """A stone lantern with a lit fire box."""
        B.at(nx, ny); L = lambda z, p, sg=6: B.lathe(0, 0, z * s, [(r * s, h * s) for r, h in p], M['slate'], sg, vary=0.03)
        L(0, [(0, 0), (0.30, 0), (0.30, 0.08), (0.22, 0.14), (0, 0.14)]); L(0.12, [(0.12, 0), (0.095, 0.10), (0.095, 0.44), (0.13, 0.52)], 14); L(0.62, [(0, 0), (0.16, 0), (0.27, 0.08), (0.27, 0.13), (0, 0.13)]); L(0.98, [(0, 0), (0.36, 0.0), (0.37, 0.05), (0.16, 0.19), (0.07, 0.22), (0, 0.22)])
        for k in range(6):
            a = TAU * k / 6; B.box(math.cos(a) * 0.165 * s, math.sin(a) * 0.165 * s, 0.75 * s, (0.05 * s, 0.05 * s, 0.24 * s), M['slate'], rot=(0, 0, a), bev=0.008)
        B.part = GLOW; B.lathe(0, 0, 0.76 * s, [(0.145 * s, 0), (0.145 * s, 0.22 * s)], M['ember'], 6, vary=0); B.part = STATIC; B.ball(0, 0, 1.24 * s, 0.055 * s, M['slate'], 10, scale=(1, 1, 1.4)); B.ball(0.12 * s, -0.10 * s, 1.10 * s, 0.08 * s, M['moss'], 9, scale=(1.3, 1, 0.45)); light(nx, ny + 4, 1.7, '#ffc070', 1.0, 0.9, 0.9)

    fog = [vapour('steam_a', '#f7fcfb', 0.30), vapour('steam_b', '#fbfefd', 0.20), vapour('steam_c', '#ffffff', 0.10)]

    def mist(nx, ny, seed, s=0.15):
        q_ = random.Random(seed); B.at(nx, ny)
        for k in range(2):
            plume(fog, -0.22 + 0.44 * k, q_.uniform(-0.1, 0.1), 0.12, q_.uniform(0.55, 0.85), s * 0.7, s * 1.5, seed * 10 + k, f'steam-{seed}-{k}', 'steam', 7)

    # ---- the bath house gate with its curtain, left back edge -----------------------------------------------------------------------------
    edge_at(24.5, 12, EDGE, 0.66); w = 2.36
    for x in (-w / 2, w / 2):
        for y in (-0.20, 0.24):
            B.box(x, y, 0, (0.12, 0.12, 1.62), M['cedar_d'], bev=0.012); B.box(x, y, 0, (0.18, 0.18, 0.08), M['slate'], bev=0.012)
    B.box(0, 0.24, 0.06, (w - 0.1, 0.05, 1.50), M['cedar'], bev=0.004)
    for k in range(17):
        B.box(-w / 2 + 0.14 + k * (w - 0.28) / 16, 0.205, 0.10, (0.040, 0.030, 1.40), M['cedar_l' if k % 2 else 'cedar'], bev=0.005)
    B.box(0, 0.02, 0.0, (w - 0.10, 0.46, 0.09), M['cedar_l'], bev=0.012)
    for y in (-0.20, 0.24):
        B.box(0, y, 1.50, (w + 0.34, 0.10, 0.13), M['cedar_d'], bev=0.012)
    f = B.frame.copy()
    for s in (-1, 1):
        B.frame = f @ Matrix.Translation((0, 0.02, 2.02)) @ Matrix.Rotation(-s * 0.56 if s > 0 else 0.56, 4, 'X'); B.box(0, s * 0.33, -0.03, (w + 0.58, 0.68, 0.06), M['roof_d'], bev=0.012)
        for k in range(20):
            x = -(w + 0.46) / 2 + k * (w + 0.46) / 19; B.tube([(x, s * 0.02, 0.040), (x, s * 0.68, 0.040)], 0.040, M['roof'], 8, vary=0.06)
        for k in range(5):
            B.box(0, s * (0.10 + k * 0.13), 0.028, (w + 0.56, 0.018, 0.020), M['roof'], bev=0, vary=0)
    B.frame = f; B.tube([(-(w + 0.62) / 2, 0.02, 2.07), ((w + 0.62) / 2, 0.02, 2.07)], 0.075, M['roof'], 12);
    for s in (-1, 1):
        B.ball(s * (w + 0.62) / 2, 0.02, 2.07, 0.105, M['roof_d'], 12)
    B.tube([(-w / 2, -0.24, 1.46), (w / 2, -0.24, 1.46)], 0.022, M['bam'], 8)
    for k in range(4):
        x = (k - 1.5) * 0.54; kit.move(f'noren-{k + 1}', 'noren', B.frame @ Vector((x, -0.25, 1.46))); t = bmesh.new(); m_ = 8; vs = [[t.verts.new((x - 0.255 + 0.51 * i / m_, -0.265 + 0.022 * math.sin(i * 1.7 + k) * (1 - j / 3), 0.80 + 0.67 * j / 3)) for i in range(m_ + 1)] for j in range(4)]
        for j in range(3):
            for i in range(m_):
                t.faces.new((vs[j][i], vs[j][i + 1], vs[j + 1][i + 1], vs[j + 1][i]))
        t.normal_update(); B.add(t, M['indigo' if k % 2 else 'indigo_d'], vary=0.02); B.box(x, -0.292, 0.86, (0.50, 0.006, 0.045), M['cloth_w'], bev=0, vary=0)
        for q_ in (-0.16, 0.16):
            B.box(x + q_, -0.255, 1.44, (0.07, 0.055, 0.06), M['indigo'], bev=0.006)
        kit.rest()
    # The sign hangs before the eave: the hot-spring mark, a bowl with three rising wisps.
    B.frame = f @ Matrix.Translation((0, -0.42, 0.10)); B.cyl(0, -0.27, 1.62, 0.30, 0.07, M['cedar_d'], 32, tilt=(math.pi / 2, 0, 0), bev=0.012); B.lathe(0, -0.342, 1.62, [(0.262, 0), (0, 0.001)], M['skin_w'], 32, tilt=(math.pi / 2, 0, 0), vary=0); y = -0.350
    taper([(0.155 * math.cos(a), y, 1.575 + 0.105 * math.sin(a)) for a in [math.radians(158 + 224 * i / 18) for i in range(19)]], [0.012 + 0.013 * math.sin(math.pi * i / 18) for i in range(19)], M['crimson'], 7, vary=0)
    for k in range(3):
        x = (k - 1) * 0.075; h = 0.165 if k == 1 else 0.125; taper([(x + 0.017 * math.sin(i * 0.95), y, 1.565 + h * i / 7) for i in range(8)], [0.008, 0.013, 0.015, 0.015, 0.015, 0.013, 0.010, 0.006], M['crimson'], 6, vary=0)
    B.frame = f
    for s in (-1, 1):                                                                                       # paper lanterns under the eaves
        x = s * (w / 2 + 0.02); kit.move(f'chochin-{s + 2}', 'lantern', B.frame @ Vector((x, -0.36, 1.46))); B.tube([(x, -0.36, 1.50), (x, -0.36, 1.40)], 0.008, M['rope'], 5); prof = [(0.07, 0)]
        for i in range(7):
            u = (i + 0.5) / 7; prof += [(0.128 * math.sin(math.pi * (0.16 + 0.68 * u)), 0.30 * u), (0.118 * math.sin(math.pi * (0.16 + 0.68 * (u + 0.07))), 0.30 * (u + 0.07))]
        B.lathe(x, -0.36, 1.08, prof, M['washi'], 18, vary=0); B.cyl(x, -0.36, 1.055, 0.075, 0.03, M['ink'], 16); B.cyl(x, -0.36, 1.385, 0.075, 0.03, M['ink'], 16); kit.rest()
    light(26, 26, 2.3, '#ffcf80', 0.9, 1.3, 0.8)

    # ---- shelf with baskets, right back edge of the first court ---------------------------------------------------------------------------------
    fence(72, 12, -EDGE, 2.62, 1.18); edge_at(69, 10.5, -EDGE, 0.40)
    for x in (-0.84, -0.28, 0.28, 0.84):
        B.box(x, 0, 0, (0.045, 0.40, 0.88), M['cedar_d'], bev=0.006)
    for z in (0.05, 0.45, 0.86):
        B.box(0, 0, z, (1.76, 0.42, 0.040), M['cedar_l'], bev=0.008)
    for k in range(3):
        for j in range(2):
            x, z = (k - 1) * 0.56, 0.09 + j * 0.40; m = ('indigo', 'cloth_w', 'crimson')[(k + 2 * j) % 3]
            B.lathe(x, -0.03, z, [(0, 0), (0.17, 0), (0.205, 0.15), (0.185, 0.155), (0.16, 0.03), (0, 0.03)], M['tub'], 20)
            for i in range(3):
                B.ring(x, -0.03, z + 0.03 + i * 0.045, 0.178 + i * 0.012, 0.012, M['hoop'], seg=22, rseg=5)
            B.box(x, -0.03, z + 0.08, (0.25, 0.22, 0.10), M[m], bev=0.035, seg=2)
    for k in range(4):
        B.box(-0.52, 0, 0.90 + k * 0.058, (0.40 - 0.01 * k, 0.28, 0.055), M[('cloth_w', 'indigo', 'cloth_w', 'crimson')[k]], bev=0.018, seg=2)
    pail(0.10, 0, 0.90, 0.14, 0.13, handle=False); pail(0.45, 0, 0.90, 0.14, 0.13, handle=False); pail(0.275, 0, 1.03, 0.14, 0.13, handle=False)

    # ---- waterfall over the rocks at the first back peak --------------------------------------------------------------------------------------------------
    B.at(144, 16.5)
    for x, y, r, z, sd, m in ((-0.62, 0.05, 0.52, 0, 1, 'rim'), (0.66, 0.0, 0.50, 0, 2, 'rim2'), (0.0, 0.30, 0.66, 0, 3, 'rim2'), (-0.42, 0.22, 0.46, 0.42, 4, 'rim2'), (0.46, 0.22, 0.44, 0.42, 5, 'rim'), (0.02, 0.36, 0.44, 0.78, 6, 'rim'), (-1.10, -0.22, 0.32, 0, 7, 'rim2'), (1.14, -0.25, 0.30, 0, 8, 'rim'), (-0.28, -0.52, 0.22, 0, 9, 'rim'), (0.36, -0.55, 0.20, 0, 10, 'rim2')):
        rock(M, x, y, r, m, z, 0.80, sd)
    for x, y, z, r in ((-0.55, 0.0, 0.40, 0.24), (0.52, 0.0, 0.80, 0.22), (-0.45, 0.10, 0.82, 0.24), (1.12, -0.28, 0.24, 0.16)):
        B.ball(x, y, z, r, M['moss'], 12, scale=(1.2, 0.9, 0.42))
    prof = [(0.16, 1.12), (-0.04, 1.13), (-0.22, 1.02), (-0.34, 0.70), (-0.42, 0.36), (-0.52, 0.06)]; m_ = 6; t = bmesh.new()
    # The sheet of water; in the game the streaks in it run down, so they leave as numbers: left and right edge from top to foot.
    sheet = [round(v, 3) for j, (y_, z_) in enumerate(prof) for s in (-0.5, 0.5) for v in turned(B.frame @ Vector((s * (0.34 + 0.05 * j) * 0.96, y_ - 0.035, z_ + 0.012)))]
    kit.move('waterfall', 'fall', B.frame @ Vector((0, -0.30, 0.9)), None, sheet=sheet, **water_data(pool))
    if not kit.EXPORT:
        B.part = GLOW
    vs = [[t.verts.new(((i / m_ - 0.5) * (0.34 + 0.05 * j), y_ - 0.02 * math.cos((i / m_ - 0.5) * math.pi), z_)) for i in range(m_ + 1)] for j, (y_, z_) in enumerate(prof)]
    for j in range(len(prof) - 1):
        for i in range(m_):
            t.faces.new((vs[j + 1][i], vs[j + 1][i + 1], vs[j][i + 1], vs[j][i]))
    t.normal_update(); B.add(t, M['fall'], vary=0)
    for k in range(0 if kit.EXPORT else 5):
        x = (k - 2) * 0.075; B.tube([(x * (1 + 0.12 * j), y_ - 0.030, z_ + 0.004) for j, (y_, z_) in enumerate(prof[1 + k % 2:])], 0.010, M['fall2'], 5, vary=0)
    B.part = STATIC; kit.rest()
    for k in range(7):
        a = math.pi * (k + 0.5) / 7; B.ball(math.cos(a) * 0.30, -0.62 - math.sin(a) * 0.10, 0.075, 0.055 + 0.02 * (k % 2), M['foam'], 10, scale=(1, 1, 0.6), vary=0)
    # Maples in autumn leaf on both sides, bamboo behind the second peak.
    tree(M, 118, 25, 1.70, 0.70, 390, 0.4, leaf=('map_l', 'map_r', 'map_d'), size=0.21); tree(M, 262, 23, 1.50, 0.60, 310, 1.7, leaf=('map_l', 'map_r', 'map_d'), size=0.20)
    B.at(236, 9)
    for k in range(9):
        x, y_ = -0.95 + k * 0.235 + 0.05 * math.sin(k * 3.1), 0.05 - 0.22 * abs(k - 4) / 4 + 0.10 * math.sin(k * 2.2); h = 1.75 + 0.45 * math.sin(k * 1.7); bamboo((x, y_ - 0.12, 0), h, 0.042, 'bam_g', 6)
        for j in range(12):
            a = j * 2.399 + k; z = h * (0.52 + 0.46 * (j % 6) / 6); B.leaf((x, y_ - 0.12, z), (math.cos(a), math.sin(a) * 0.8 - 0.25, 0.30), 0.30, 0.034, 0.9, M[('leaf_l', 'leaf', 'leaf_l')[j % 3]], seg=3)
    toro(212, 19, 0.95); toro(94, 82.5, 0.80)
    rock(M, 0.62, -0.38, 0.30, 'rim', 0, 0.7, 12) if False else None

    # ---- things in the water: a sitting rock, a tray, a tub, floating yuzu ---------------------------------------------------------------------------
    B.at(163, 52); rock(M, 0, 0, 0.42, 'rim2', 0.0, 0.52, 14); B.ball(-0.10, 0.06, 0.215, 0.20, M['moss'], 12, scale=(1.3, 1, 0.35)); rock(M, 0.46, -0.12, 0.20, 'rim', 0.0, 0.5, 15)
    B.at(236, 66); rock(M, 0, 0, 0.34, 'rim', 0.0, 0.5, 16); rock(M, -0.36, 0.10, 0.18, 'rim2', 0.0, 0.5, 17)
    B.at(206, 47); kit.move('tray', 'float', B.frame @ Vector((0, 0, 0.06))); B.box(0, 0, 0.05, (0.56, 0.38, 0.035), M['cedar_l'], bev=0.008)
    for s in (-1, 1):
        B.box(0, s * 0.18, 0.075, (0.56, 0.025, 0.05), M['cedar'], bev=0.005); B.box(s * 0.27, 0, 0.075, (0.025, 0.38, 0.05), M['cedar'], bev=0.005)
    B.lathe(-0.10, 0.03, 0.085, [(0, 0), (0.060, 0), (0.066, 0.05), (0.058, 0.13), (0.028, 0.18), (0.034, 0.215), (0, 0.215)], M['cloth_w'], 16); B.ring(-0.10, 0.03, 0.16, 0.066, 0.006, M['indigo'], seg=16, rseg=4)
    for s in (-1, 1):
        B.lathe(0.10 + s * 0.055, -0.03 + s * 0.05, 0.085, [(0, 0), (0.026, 0), (0.038, 0.045), (0.032, 0.045), (0, 0.012)], M['cloth_w'], 12)
    kit.rest(); B.at(184, 66); kit.move('tub', 'float', B.frame @ Vector((0, 0, 0.06))); pail(0, 0, 0.04, 0.20, 0.16, handle=False); B.box(0, 0, 0.14, (0.26, 0.20, 0.075), M['cloth_w'], bev=0.03, seg=2); kit.rest()
    for k, (nx, ny) in enumerate(YUZU):
        B.at(nx, ny); kit.move(f'yuzu-{k + 1}', 'float', B.frame @ Vector((0, 0, 0.09))); B.ball(0, 0, 0.115, 0.083, M['yuzu'], 14, scale=(1, 1, 0.90)); B.ball(0.01, 0.01, 0.190, 0.014, M['cedar_d'], 6); B.leaf((0.01, 0.01, 0.19), (0.8, 0.2, 0.3), 0.09, 0.022, 0.6, M['leaf'], seg=2); kit.rest(); p = P(nx, ny)
        if not kit.EXPORT:
            stroke(F, arc(p.x, p.y, 0.15, 0, 360, 24)[:-1], 0.014, 0.0625, M['foam'], closed=True)
    for k, (nx, ny) in enumerate(BATHS):
        spot(f'bath-{k + 1}', P(nx, ny, 0.12), 1.5, 0.30, '#f2fffd')
    for nx, ny, r in () if kit.EXPORT else RIPPLES:
        p = P(nx, ny); stroke(F, arc(p.x, p.y, r, 0, 360, 48)[:-1], 0.018, 0.0625, M['foam'], closed=True)
    for k, (nx, ny) in enumerate(((122, 58), (176, 40), (214, 62), (258, 56), (150, 60 + 4))):
        mist(nx, ny, k + 1, 0.13 + 0.02 * (k % 2))
    # Wooden steps into the water on both sides.
    for nx, s in ((103, 1), (281, -1)):
        B.at(nx, 57)
        for k in range(3):
            B.box(s * (k - 1) * 0.30, 0, 0.02, (0.275, 1.10, 0.095 - 0.012 * k), M['cedar_l' if k % 2 else 'tub'], bev=0.012)
        for y_ in (-0.58, 0.58):
            B.tube([(-s * 0.36, y_, 0), (-s * 0.36, y_, 0.50), (s * 0.34, y_, 0.36), (s * 0.34, y_, 0.0)], 0.030, M['cedar'], 8)

    # ---- washing place by the front edge of the first court ----------------------------------------------------------------------------------------------
    B.frame = Matrix.Translation(P(70, 101)) @ Matrix.Rotation(EDGE, 4, 'Z') @ Matrix.Translation((0, 0.36, 0))
    B.box(0, 0, 0, (1.70, 0.36, 0.30), M['slate'], bev=0.03, seg=2); B.box(0, 0, 0.292, (1.52, 0.20, 0.012), M['w1'], bev=0.003, vary=0)
    for k in range(3):
        x = (k - 1) * 0.55; bamboo((x + 0.16, -0.06, 0.28), 0.26, 0.026, 'bam_g', 1); B.tube([(x + 0.16, -0.08, 0.50), (x + 0.16, 0.10, 0.44)], 0.024, M['bam_g'], 8)
    B.tube([(-0.36, 0.0, 0.32), (0.02, 0.05, 0.34)], 0.013, M['cedar_l'], 6); B.cyl(-0.42, -0.01, 0.30, 0.055, 0.06, M['tub'], 12)
    B.frame = Matrix.Identity(4); B.at(52, 86)
    pail(0, 0, 0, 0.17, 0.15, True); pail(-0.50, -0.05, 0, 0.17, 0.15, False)
    for x, y_ in ((0.42, 0.10), (-0.24, -0.42)):
        B.box(x, y_, 0.12, (0.30, 0.22, 0.045), M['tub'], bev=0.010)
        for s in (-1, 1):
            B.box(x + s * 0.10, y_, 0, (0.035, 0.20, 0.13), M['tub'], bev=0.006)
    # A bench with towels and milk along the left front edge.
    B.frame = Matrix.Translation(P(22, 99.5)) @ Matrix.Rotation(-EDGE, 4, 'Z') @ Matrix.Translation((0, 0.40, 0))
    for x in (-0.66, 0.66):
        B.box(x, 0, 0, (0.09, 0.36, 0.25), M['cedar_d'], bev=0.012)
    for k in range(3):
        B.box(0, (k - 1) * 0.135, 0.25, (1.66, 0.125, 0.045), M['cedar_l'], bev=0.012)
    B.box(-0.30, 0, 0.296, (0.62, 0.42, 0.014), M['crimson'], bev=0.004)
    for k in range(3):
        x = 0.24 + k * 0.13; B.lathe(x, 0.02 * (-1) ** k, 0.295, [(0, 0), (0.038, 0), (0.040, 0.09), (0.022, 0.13), (0.024, 0.15), (0, 0.15)], M['milk'], 14); B.cyl(x, 0.02 * (-1) ** k, 0.445, 0.026, 0.018, M['cap_b'], 12)
    for k in range(2):
        B.box(-0.52 + k * 0.02, 0, 0.31 + k * 0.055, (0.30, 0.24, 0.052), M['cloth_w' if k else 'indigo'], bev=0.018, seg=2)

    # ---- the resting court: deck, low table, red parasol ----------------------------------------------------------------------------------------------------
    fence(312, 12, EDGE, 2.62, 1.18); fence(360, 12, -EDGE, 2.62, 1.18)
    p = P(337, 61); wd, dp = 3.0, 2.05; F.box(p.x, p.y, 0, (wd + 0.20, dp + 0.20, 0.085), M['cedar_d'], bev=0.012)
    for s in (-1, 1):
        F.box(p.x, p.y + s * (dp / 2 + 0.03), 0, (wd + 0.22, 0.12, 0.108), M['cedar'], bev=0.012); F.box(p.x + s * (wd / 2 + 0.03), p.y, 0, (0.12, dp + 0.18, 0.108), M['cedar'], bev=0.012)
    for i, (x, y_, a, b) in enumerate(((-1.0, 0.0, 0.98, 1.98), (0.51, 0.51, 1.98, 0.96), (0.51, -0.49, 1.98, 0.96))):
        F.box(p.x + x, p.y + y_, 0.05, (a, b, 0.055), M['tatami'], bev=0.006)
        for s in (-1, 1):
            if a < b:
                F.box(p.x + x + s * (a / 2 - 0.03), p.y + y_, 0.1045, (0.06, b, 0.003), M['tatami_b'], bev=0, vary=0)
            else:
                F.box(p.x + x, p.y + y_ + s * (b / 2 - 0.03), 0.1045, (a, 0.06, 0.003), M['tatami_b'], bev=0, vary=0)
    B.at(337, 52); B.box(0, 0, 0.32, (1.05, 0.60, 0.045), M['cedar'], bev=0.016)
    for x in (-0.44, 0.44):
        for y_ in (-0.22, 0.22):
            B.box(x, y_, 0.10, (0.06, 0.06, 0.23), M['cedar_d'], bev=0.008)
    B.lathe(-0.16, 0.05, 0.365, [(0, 0), (0.07, 0), (0.105, 0.05), (0.10, 0.11), (0.05, 0.145), (0, 0.15)], M['slate'], 18); B.tube([(-0.06, 0.05, 0.42), (0.02, 0.04, 0.48)], 0.016, M['slate'], 7); B.ball(-0.16, 0.05, 0.525, 0.018, M['slate'], 8); B.ring(-0.16, 0.05, 0.52, 0.075, 0.010, M['cedar_l'], axis='y', seg=16, rseg=5)
    for x, y_ in ((0.18, 0.08), (0.24, -0.12)):
        B.lathe(x, y_, 0.365, [(0, 0), (0.035, 0), (0.045, 0.06), (0.038, 0.06), (0, 0.015)], M['cloth_w'], 14)
    B.lathe(-0.36, -0.10, 0.365, [(0, 0), (0.10, 0), (0.12, 0.018), (0, 0.012)], M['indigo'], 18)
    for k, m in enumerate(('map_l', 'cloth_w', 'moss')):
        B.ball(-0.40 + k * 0.045, -0.10 + 0.03 * (k % 2), 0.405, 0.030, M[m], 9)
    for k, (nx, ny, m) in enumerate(((319, 71, 'crimson'), (337, 73, 'indigo'), (355, 71, 'crimson'))):
        B.at(nx, ny, (k - 1) * 0.12); kit.move(f'cushion-{k + 1}', 'bed', B.frame @ Vector((0, 0, 0.10))); B.box(0, 0, 0.103, (0.60, 0.52, 0.095), M[m], bev=0.042, seg=3); B.ball(0, 0, 0.198, 0.022, M['cloth_w'], 8, scale=(1, 1, 0.5)); kit.rest()
    # Parasol: red paper on bamboo ribs.
    B.at(352, 25); B.cyl(0, 0, 0, 0.20, 0.12, M['slate'], 18, bev=0.03); B.tube([(0, 0, 0.1), (0, 0, 1.98)], 0.030, M['bam'], 10); kit.move('parasol', 'parasol', B.frame @ Vector((0, 0, 1.6))); R = 1.02; n = 20; z0 = 1.52
    t = bmesh.new(); top = t.verts.new((0, 0, z0 + 0.46)); rings = []
    for r_, z_ in ((0.34, 0.375), (0.68, 0.225), (1.0, 0.0)):
        rings.append([t.verts.new((math.cos(TAU * k / n) * R * r_, math.sin(TAU * k / n) * R * r_, z0 + z_)) for k in range(n)])
    for k in range(n):
        j = (k + 1) % n; t.faces.new((rings[0][k], rings[0][j], top)); t.faces.new((rings[1][k], rings[1][j], rings[0][j], rings[0][k])); t.faces.new((rings[2][k], rings[2][j], rings[1][j], rings[1][k]))
    t.normal_update(); B.add(t, M['crimson'], vary=0.03)
    for k in range(n):
        a = TAU * k / n; c, s = math.cos(a), math.sin(a); B.tube([(0, 0, z0 + 0.465), (c * R * 0.34, s * R * 0.34, z0 + 0.382), (c * R * 0.68, s * R * 0.68, z0 + 0.232), (c * R * 1.02, s * R * 1.02, z0 + 0.004)], 0.009, M['crimson_d'], 5, vary=0)
    B.ring(0, 0, z0 + 0.232, R * 0.68, 0.016, M['cloth_w'], seg=40, rseg=5); B.ring(0, 0, z0 + 0.002, R, 0.014, M['crimson_d'], seg=40, rseg=5); B.cyl(0, 0, z0 + 0.43, 0.075, 0.10, M['ink'], 14, bev=0.02); kit.rest()
    # Bamboo that tips when it is full, by its stone basin.
    B.at(304, 86); B.lathe(0, 0, 0, [(0, 0), (0.26, 0), (0.33, 0.08), (0.32, 0.20), (0.25, 0.22), (0.21, 0.13), (0, 0.12)], M['slate'], 22); B.lathe(0, 0, 0.17, [(0.235, 0), (0, 0.001)], M['w1'], 22, vary=0)
    for s in (-1, 1):
        B.cyl(0.42, s * 0.10, 0, 0.026, 0.42, M['cedar_d'], 8)
    B.tube([(0.42, -0.13, 0.33), (0.42, 0.13, 0.33)], 0.014, M['cedar_d'], 6); kit.move('tipper', 'tipper', B.frame @ Vector((0.42, 0, 0.33))); B.tube([(-0.06, 0, 0.42), (0.80, 0, 0.255)], 0.050, M['bam_g'], 12)
    for u in (0.28, 0.72):
        c = Vector((-0.06, 0, 0.42)).lerp(Vector((0.80, 0, 0.255)), u); B.tube([c - Vector((0.012, 0, -0.002)), c + Vector((0.012, 0, -0.002))], 0.057, M['bam_g'], 12, vary=0)
    kit.rest(); bamboo((-0.10, 0.36, 0), 0.72, 0.045, 'bam', 2); B.tube([(-0.10, 0.38, 0.66), (-0.04, 0.04, 0.55)], 0.034, M['bam'], 10); rock(M, 0.80, -0.02, 0.15, 'rim', 0, 0.6, 21); rock(M, -0.42, -0.10, 0.17, 'rim2', 0, 0.6, 22)
    # Planting and stones that finish the front edges.
    toro(374, 41, 0.92)
    for nx, ny, r, sd in ((144, 101, 0.34, 31), (158, 98.5, 0.22, 32), (236, 101, 0.30, 33), (250, 100, 0.40, 34), (330, 103, 0.30, 35)):
        B.at(nx, ny); rock(M, 0, 0, r, 'rim' if sd % 2 else 'rim2', 0, 0.72, sd); B.ball(-0.03, 0.05, r * 0.66, r * 0.55, M['moss'], 11, scale=(1.2, 0.9, 0.40))
    for nx, ny, r in ((128, 97.5, 0.24), (222, 97.5, 0.24), (265, 95, 0.26), (346, 101, 0.26), (372, 88, 0.26), (8, 40, 0.24)):
        bush(M, nx, ny, r, 90, None, nx * 0.1, size=0.12)
    for nx, ny in ((172, 95), (207, 95), (118, 92), (318, 98), (358, 97), (6, 82), (90, 27), (292, 27), (196, 90)):
        tuft(M, nx, ny, 0.14, 10, h=0.22)
    return wall(M['rim'], M['slate'], M['cedar_d'])
