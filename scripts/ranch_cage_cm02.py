"""運動場: a running track round a football pitch, and a batting corner in the front hex."""
from ranch_cage_parts import *
import ranch_cage_marks as marks
import ranch_cage_kit as kit


def build(F):
    B = kit.B
    M = base(tartan=('#c9573c', 'speckle', '#de8468', 9, 0.07), tartan2=('#bd4f36', 'speckle', '#d57a5e', 9, 0.07), kerb=('#e9e4d6', 'speckle', '#bdb6a4', 8),
             clay=('#b98153', 'speckle', '#d3a276', 7, 0.10), clay2=('#a87246', 'speckle', '#c79468', 7, 0.10), blade2='#79ab3d', chalk=('#fbf8ee', 'worn', '#cfa57c', 10),
             leather=('#8f5a34', 'leather', None, 7), helmet='#c93a32', rubber=('#363d48', 'speckle', '#5c6675', 9))
    C = P(96, 70.5); cx, cy = C.x, C.y; A, Bb = 5.52, 3.52; Wt = 1.32; ax, by = A - Wt, Bb - Wt
    ell = lambda x, y, a, b: ((x - cx) / a) ** 2 + ((y - cy) / b) ** 2
    E = lambda a, b, n=120: [(cx + a * math.cos(TAU * i / n), cy + b * math.sin(TAU * i / n)) for i in range(n)]
    plate_, mound = P(70, 172), P(121, 124)
    d = Vector((mound.x - plate_.x, mound.y - plate_.y)); L = d.length; d /= L; nrm = Vector((-d.y, d.x))
    def along(x, y):
        q = Vector((x - plate_.x, y - plate_.y)); return q.dot(d), q.dot(nrm)
    def clay(x, y, m=0.0):
        u, v = along(x, y)
        return math.hypot(u, v) < 1.22 + m or math.hypot(u - L, v) < 0.92 + m or (0 < u < L and abs(v) < 0.40 + m)
    sheet(F, M['grass'], 0.028)
    outside = lambda x, y: ell(x, y, A + 0.12, Bb + 0.12) > 1 and not clay(x, y, 0.03)
    blades(F, 30000, outside, M['blade'], h=0.080, w=0.015)
    # ---- the pitch: mown in stripes -----------------------------------------------------------------------------
    stripe = 0.70
    for k in range(-7, 7):
        x0 = cx + k * stripe
        pts = []
        for i in range(13):
            x = x0 + stripe * i / 12
            if abs(x - cx) < ax:
                pts.append((x, by * math.sqrt(1 - ((x - cx) / ax) ** 2)))
        if len(pts) > 1:
            flat(F, [(x, cy + h) for x, h in pts] + [(x, cy - h) for x, h in reversed(pts)], 0.031, M['grass'], tint=(0.80, 0.85, 0.80) if k % 2 else (1.0, 1.0, 1.0))
    for par, tone in ((0, (0.98, 1.22)), (1, (0.66, 0.86))):
        blades(F, 15000, lambda x, y: ell(x, y, ax - 0.03, by - 0.03) < 1 and int((x - cx) // stripe) % 2 == par, M['blade2'], h=0.045, w=0.015, tone=tone, box=(cx - ax, cy - by, cx + ax, cy + by))
    z = 0.082; lw = 0.062; px, py = 3.02, 1.40
    stroke(F, [(cx - px, cy - py), (cx + px, cy - py), (cx + px, cy + py), (cx - px, cy + py)], lw, z, M['line'], closed=True)
    stroke(F, [(cx, cy - py), (cx, cy + py)], lw, z, M['line']); stroke(F, arc(cx, cy, 0.62, 0, 360, 60)[:-1], lw, z, M['line'], closed=True)
    flat(F, arc(cx, cy, 0.075, 0, 360, 20)[:-1], z, M['line'])
    for s in (-1, 1):
        for dx, dy in ((0.86, 0.95), (0.36, 0.55)):
            stroke(F, [(cx + s * px, cy - dy), (cx + s * (px - dx), cy - dy), (cx + s * (px - dx), cy + dy), (cx + s * px, cy + dy)], lw, z, M['line'])
        flat(F, arc(cx + s * (px - 0.60), cy, 0.045, 0, 360, 14)[:-1], z, M['line'])
        for t in (-1, 1):
            a0 = {(-1, -1): 0, (1, -1): 90, (1, 1): 180, (-1, 1): 270}[(s, t)]
            stroke(F, arc(cx + s * px, cy + t * py, 0.16, a0, a0 + 90, 8), lw, z, M['line'])
    # ---- the track: four lanes in rubber panels ------------------------------------------------------------------
    n = 96
    for k in range(n):
        a0, a1 = TAU * k / n, TAU * (k + 1) / n - 0.0016
        sub = [a0 + (a1 - a0) * i / 3 for i in range(4)]
        ring_ = [(cx + A * math.cos(a), cy + Bb * math.sin(a)) for a in sub] + [(cx + ax * math.cos(a), cy + by * math.sin(a)) for a in reversed(sub)]
        F.prism(ring_, 0.0, 0.050, M['tartan' if (k // 2) % 2 else 'tartan2'], bev=0.0, vary=0.03)
    for j in range(5):
        r = ax + 0.06 + (A - ax - 0.12) * j / 4; q = by + 0.06 + (Bb - by - 0.12) * j / 4
        stroke(F, E(r, q), 0.050, 0.0525, M['line'], closed=True)
    curb(F, E(ax, by), -0.09, 0.085, M['kerb'], 0.34)
    curb(F, E(A, Bb), 0.09, 0.070, M['kerb'], 0.40)
    # Start and finish: a chequered line on the near straight, lane numbers beside it.
    for i in range(8):
        for j in range(2):
            y = cy - Bb + 0.06 + (Bb - by - 0.12) * (i + 0.5) / 8; x = cx + 0.9 + j * 0.15
            F.box(x, y, 0.0515, (0.147, (Bb - by - 0.12) / 8 - 0.002, 0.003), M['white' if (i + j) % 2 else 'dark'], bev=0, vary=0)
    # ---- the batting corner: raked clay with chalk boxes ------------------------------------------------------------
    keep = F.frame; F.frame = Matrix.Translation((plate_.x, plate_.y, 0)) @ Matrix.Rotation(math.atan2(d.y, d.x), 4, 'Z')
    blob = lambda u0, r, seed, m=44: [(u0 + (r + 0.05 * math.sin(5 * TAU * i / m + seed) + 0.03 * math.sin(9 * TAU * i / m)) * math.cos(TAU * i / m), (r + 0.05 * math.sin(5 * TAU * i / m + seed)) * math.sin(TAU * i / m)) for i in range(m)]
    F.box(L / 2, 0, -0.01, (L, 0.80, 0.055), M['clay'], bev=0, vary=0)
    F.prism(blob(0, 1.22, 1), 0, 0.048, M['clay'], bev=0.02, vary=0); F.prism(blob(L, 0.92, 2), 0, 0.050, M['clay'], bev=0.02, vary=0)
    F.lathe(L, 0, 0.045, [(0.62, 0), (0.40, 0.030), (0, 0.045)], M['clay2'], 30, vary=0)
    for k in range(16):
        F.ring(0, 0, 0.049, 0.30 + k * 0.055, 0.006, M['clay2'], seg=48, rseg=3, vary=0.05)
    for s in (-1, 1):
        stroke(F, [(-0.42, s * 0.20), (0.42, s * 0.20), (0.42, s * 0.62), (-0.42, s * 0.62)], 0.045, 0.058, M['chalk'], closed=True)
    F.prism([(0.15, 0.0), (0.03, 0.13), (-0.13, 0.13), (-0.13, -0.13), (0.03, -0.13)][::-1], 0.03, 0.068, M['white'], bev=0.01, vary=0)
    F.box(L - 0.0, 0, 0.085, (0.10, 0.36, 0.022), M['white'], bev=0.006, vary=0)
    for s in (-1, 1):
        stroke(F, [(0.62, s * 0.62), (1.55, s * 1.55)], 0.055, 0.086, M['chalk'])
    F.frame = keep
    pebbles(F, 90, lambda x, y: clay(x, y, -0.1), M['clay2'], (0.010, 0.022), 0.046)

    # ---- goals: white frames, the net is its own part ------------------------------------------------------------------
    def goal(s, prop):
        nx, ny = native(Vector((cx + s * px, cy, 0))); B.at(nx, ny, 0 if s > 0 else math.pi)
        w, h, dep, r = 0.72, 0.98, 0.56, 0.032
        for q in (-1, 1):
            B.tube([(0, q * w, 0.0), (0, q * w, h)], r, M['white'], 10); B.tube([(0, q * w, h), (dep * 0.42, q * w, h * 0.98), (dep, q * w, 0.03), (0, q * w, 0.03)], 0.018, M['chrome'], 6)
        B.tube([(0, -w, h), (0, w, h)], r, M['white'], 10); B.tube([(dep, -w, 0.03), (dep, w, 0.03)], 0.018, M['chrome'], 6); B.tube([(dep * 0.42, -w, h * 0.98), (dep * 0.42, w, h * 0.98)], 0.014, M['chrome'], 6)
        for q in (-1, 1):
            B.cyl(dep, q * w * 0.92, 0, 0.07, 0.05, M['coral'], 10, bev=0.012)
        kit.move(prop, 'net', B.frame @ Vector((0, 0, h)), 0 if s > 0 else math.pi, pull='x')
        wires(quad((dep, -w, 0.03), (dep, w, 0.03), (dep * 0.42, w, h * 0.97), (dep * 0.42, -w, h * 0.97)), 13, 9, 0.0062, M['net'])
        wires(quad((dep * 0.42, -w, h * 0.97), (dep * 0.42, w, h * 0.97), (0, w, h - 0.02), (0, -w, h - 0.02)), 13, 3, 0.0062, M['net'])
        for q in (-1, 1):
            wires(quad((0, q * w, 0.03), (dep, q * w, 0.03), (dep * 0.42, q * w, h * 0.97), (0, q * w, h - 0.02)), 5, 9, 0.0062, M['net'])
        kit.rest()
    goal(-1, 'goal'); goal(1, 'goal-2')
    def football(r):
        B.ball(0, 0, r, r, M['white'], 20, vary=0)
        for q in ((0, 0, 1), (0, -0.9, 0.35), (0.85, -0.28, 0.35), (-0.85, -0.28, 0.35), (0.53, 0.72, 0.35), (-0.53, 0.72, 0.35), (0.5, -0.7, -0.5), (-0.5, -0.7, -0.5)):
            v = Vector(q).normalized(); B.lathe(v.x * r * 0.97, v.y * r * 0.97, r + v.z * r * 0.97, [(r * 0.33, 0), (r * 0.30, r * 0.045), (0, r * 0.05)], M['dark'], 5, tilt=v.to_track_quat('Z', 'Y').to_euler(), vary=0)
    nx, ny = native(Vector((cx - 0.0, cy, 0))); B.at(nx, ny); kit.move('goal', 'ball', B.frame @ Vector((0, 0, 0.185)), 0); football(0.125); kit.rest()

    # ---- the pitching machine on the mound, feeding the plate -------------------------------------------------------------
    nx, ny = native(mound.to_3d() + Vector((0.10, 0.06, 0))); B.at(nx, ny, math.atan2(-d.y, -d.x), 0.07)
    for a in (0.6, 2.7, 4.7):
        taper([(0, 0, 0.50), (math.cos(a) * 0.32, math.sin(a) * 0.32, 0.0)], [0.028, 0.022], M['steel'], 8); B.ball(math.cos(a) * 0.32, math.sin(a) * 0.32, 0.02, 0.035, M['black'], 8)
    B.box(0, 0, 0.48, (0.40, 0.20, 0.22), M['teal'], bev=0.03, seg=2); B.box(0.0, -0.105, 0.53, (0.16, 0.012, 0.11), M['white'], bev=0.006)
    for zz in (0.50, 0.82):
        B.cyl(0.18, 0.055, zz + 0.0, 0.135, 0.09, M['black'], 22, bev=0.02, tilt=(math.pi / 2, 0, 0)); B.cyl(0.18, 0.062, zz, 0.07, 0.105, M['orange'], 16, tilt=(math.pi / 2, 0, 0))
    B.tube([(0.36, 0, 0.665), (-0.02, 0, 0.70), (-0.24, 0, 0.98)], 0.050, M['chrome'], 10)
    B.lathe(-0.27, 0, 0.98, [(0.05, 0), (0.19, 0.14), (0.205, 0.20), (0.19, 0.20), (0.05, 0.03)], M['teal'], 18)
    for k in range(9):
        a = k * 2.399; B.ball(-0.27 + math.cos(a) * 0.022 * k ** 0.8, math.sin(a) * 0.022 * k ** 0.8, 1.13 + (0.03 if k < 4 else 0), 0.050, M['white'], 10)
    B.part = GLOW; B.ball(0.05, -0.07, 0.725, 0.026, M['green_l'], 8, vary=0); B.part = STATIC
    kit.move('pitch', 'ball', B.frame @ Vector((0.34, 0, 0.665))); B.ball(0.34, 0, 0.665, 0.058, M['white'], 12, vary=0); B.ring(0.34, 0, 0.665, 0.0585, 0.006, M['coral'], seg=18, rseg=4, vary=0); kit.rest()

    spot('pitch', Vector((plate_.x, plate_.y, 0.05)), 0.5, 0.4, '#fff3d0')                                   # where the batter meets the ball
    # ---- backstop behind the plate, equipment along the other front edge ------------------------------------------------------
    mesh_fence(M, 61.5, 180.6, -EDGE, 1.55, 1.18, bays=2)
    B.at(122.5, 184.6, EDGE)                                            # bats and helmets
    B.box(0, 0.06, 0, (1.30, 0.30, 0.06), M['wood2'], bev=0.012)
    for q in (-1, 1):
        B.box(q * 0.62, 0.10, 0.05, (0.06, 0.06, 0.80), M['wood2'], bev=0.012)
    B.box(0, 0.10, 0.46, (1.24, 0.10, 0.04), M['wood'], bev=0.01); B.box(0, 0.10, 0.80, (1.36, 0.22, 0.045), M['wood'], bev=0.012)
    for k, m in enumerate(('wood', 'wood', 'mustard', 'wood', 'navy')):
        x = -0.46 + k * 0.17
        B.lathe(x, -0.02, 0.06, [(0, 0), (0.040, 0.01), (0.045, 0.14), (0.034, 0.32), (0.018, 0.52), (0.017, 0.64), (0.028, 0.655), (0.026, 0.675), (0, 0.68)], M[m], 12, tilt=(math.radians(-7), 0, 0))
    for k, m in enumerate(('helmet', 'navy', 'helmet')):
        x = -0.38 + k * 0.32; B.ball(x, 0.10, 0.88, 0.115, M[m], 16, scale=(1, 1.05, 0.88)); B.box(x, -0.045, 0.855, (0.17, 0.11, 0.020), M[m], bev=0.008)
    B.at(137.5, 171, 0.2); B.lathe(0, 0, 0, [(0, 0), (0.15, 0), (0.19, 0.28), (0.20, 0.29), (0.175, 0.29), (0.14, 0.05), (0, 0.05)], M['blue'], 20)
    for k in range(12):
        a = k * 2.399; B.ball(math.cos(a) * 0.034 * k ** 0.6, math.sin(a) * 0.034 * k ** 0.6, 0.265 + 0.03 * (k < 5), 0.052, M['white'], 10)

    # ---- a bench by each side, water, hurdles stacked ----------------------------------------------------------------------------
    def bench(nx, ny, rot, w=1.4):
        B.at(nx, ny, rot)
        for q in (-1, 1):
            B.box(q * w * 0.38, 0, 0, (0.06, 0.34, 0.045), M['steel'], bev=0.012); B.box(q * w * 0.38, 0, 0.04, (0.05, 0.10, 0.26), M['steel'], bev=0.012); B.tube([(q * w * 0.38, 0.12, 0.28), (q * w * 0.38, 0.22, 0.68)], 0.022, M['steel'], 6)
        for k in range(3):
            B.box(0, -0.10 + k * 0.11, 0.30, (w, 0.095, 0.036), M['wood' if k % 2 else 'wood2'], bev=0.01, vary=0.1)
        for k in range(2):
            B.box(0, 0.185 + k * 0.035, 0.44 + k * 0.13, (w, 0.03, 0.10), M['wood2' if k % 2 else 'wood'], rot=(math.radians(-14), 0, 0), bev=0.01, vary=0.1)
    bench(17.5, 19.5, EDGE); bench(127.5, 13.0, EDGE)
    B.at(17.5, 19.5, EDGE); B.box(-0.35, -0.02, 0.338, (0.26, 0.30, 0.02), M['towel'], bev=0.008); B.cyl(0.40, 0.0, 0.338, 0.036, 0.15, M['bottle'], 12, bev=0.008); B.cyl(0.40, 0, 0.485, 0.020, 0.03, M['white'], 8)
    B.at(127.5, 13.0, EDGE); v = B.frame @ Vector((0.42, 0.02, 0.54)); kit.WATER[:] = [*native(v), v.z]; B.cyl(0.42, 0.02, 0.336, 0.13, 0.27, M['orange'], 20, bev=0.02); B.cyl(0.42, 0.02, 0.60, 0.137, 0.05, M['white'], 20, bev=0.014)
    # ---- the flag of the Iron faction in the middle notch ---------------------------------------------------------------------------
    marks.banner(76.0, 24.6, kit.material('flag_iron', '#2f5fa8', 'fabric', None, 7), marks.emblem('faction.IRON', k=1.0), 'flag', M=M, h=2.40, size=0.25, w=0.92, drop=0.62)
    # ---- trees, light towers, planting ---------------------------------------------------------------------------------------------------
    tree(M, 47, 15.5, h=1.95, r=0.98, leaves=620, turn=0.3, size=0.25); tree(M, 155, 17, h=1.75, r=0.74, leaves=480, turn=1.4, size=0.23)
    floodlight(M, 7.5, 27.5, h=2.75, heads=(3, 2), pool=4.2, dx=26, dy=30); floodlight(M, 184.5, 27.5, h=2.75, heads=(3, 2), pool=4.2, dx=-26, dy=30)
    bush(M, 70, 15.8, 0.30, 120, 'flower_w', size=0.13); bush(M, 178, 21.8, 0.28, 110, 'flower_p', size=0.13); bush(M, 30, 13.5, 0.26, 100, None, size=0.13); bush(M, 6, 86, 0.26, 100, 'flower_o', size=0.12); bush(M, 186.5, 86, 0.26, 100, 'flower_w', size=0.12)
    bush(M, 138.5, 120, 0.26, 100, None, size=0.13); bush(M, 97, 193.5, 0.26, 100, 'flower_p', size=0.12)
    flowers(M, 78, 18.4, 0.30, 8); flowers(M, 146, 9.5, 0.26, 6, ('flower_o', 'flower_y', 'flower_w')); flowers(M, 107, 188, 0.28, 7); flowers(M, 53, 119.5, 0.28, 7, ('flower_b', 'flower_w'))
    for nx, ny in ((58, 8), (38, 8.5), (86, 24), (106, 24), (140, 6), (172, 17), (4, 40), (188, 40), (3.4, 74), (188.6, 74), (52, 132), (52, 145), (140, 134), (140, 150), (88, 194.5), (60, 124), (133, 119), (84, 190), (21, 97), (171, 97)):
        tuft(M, nx, ny, 0.15, 10, h=0.20)
    B.at(63, 23.5); rock(M, 0, 0, 0.20, seed=1); rock(M, 0.26, -0.06, 0.12, seed=4)
    return wall(M['stone'], M['soil'], M['steel'])
