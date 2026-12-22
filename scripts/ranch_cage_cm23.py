"""毒氣室: a gas works with pipes, a great fan, green vats and grates the vapour rises from."""
from ranch_cage_industry import *
import ranch_cage_kit as kit
import ranch_cage_marks as marks


def build(F):
    B = kit.B
    M = base(**{**IND, **dict(slab_a=('#8b9c93', 'speckle', '#a1b1a7', 8, 0.08), slab_b=('#7d8e86', 'speckle', '#93a49a', 8, 0.08), plate_g='#363c35', pip=('#6e8f8a', 'metal', None, 7), olive=('#8f9a4a', 'plain'), olive_d=('#737d38', 'plain'), plum=('#7a5a9c', 'plain'), plum_d=('#5e437c', 'plain'),
                              toxic=('#a8f04a', 'glow'), toxic_d=('#6fc42c', 'glow'), toxic_l=('#e4ffa0', 'glow'), violet=('#c08cff', 'glow'), rift_l=('#ffffff', 'glow'), puff=('#c4ea86', 'plain'), puff2=('#aedb6c', 'plain'), frame=('#59645a', 'plain'), frame_d=('#434d45', 'plain'))})
    slabs(F, M)

    # ---- grates in the floor with a green glow below, warning strips ----------------------------------------------------------------
    def grate(nx, ny, w, d):
        F.at(nx, ny); F.box(0, 0, 0, (w + 0.14, d + 0.14, 0.060), M['frame_d'], bev=0.010); F.box(0, 0, 0.055, (w, d, 0.007), M['toxic_d'], bev=0, vary=0); n = max(4, round(w / 0.13))
        for k in range(n):
            F.box(-w / 2 + (k + 0.5) * w / n, 0, 0.058, (w / n * 0.50, d, 0.016), M['dk'], bev=0.003)
        for q in (-1, 1):
            F.box(0, q * d * 0.25, 0.060, (w, 0.035, 0.016), M['dk'], bev=0.003)
        F.frame = Matrix.Identity(4); light(nx, ny, max(w, d) * 1.15, '#b4ff5a', 1.0, 0.1, 0.9)
        if w > 1:
            for q in (-1, 1):
                hazard(F, M, nx, ny + q * (d / 2 + 0.20) * 12.6, 0, w + 0.55, 0.13)

    fume = [vapour('gas_a', '#9be53c', 0.50), vapour('gas_b', '#b4ee62', 0.36), vapour('gas_c', '#cdf593', 0.22), vapour('gas_d', '#e0fab8', 0.11)]

    def puffs(nx, ny, seed, n=3):
        """Vapour seeping through a grate: a low haze and wisps that thin out as they rise, each a moving part."""
        q = random.Random(seed * 7); B.at(nx, ny)
        for k in range(3):
            plume(fume[1:3], -0.48 + 0.48 * k, q.uniform(-0.12, 0.12), 0.13, 0.05, 0.24, 0.27, seed * 10 + k, f'haze-{seed}-{k}', 'haze', 2, 0.05)
        for k in range(4):
            plume(fume, -0.54 + 0.36 * k + q.uniform(-0.05, 0.05), q.uniform(-0.22, 0.22), 0.12, q.uniform(0.75, 1.15), 0.085, 0.20, seed * 20 + k, f'puff-{seed}-{k}', 'puff', 9)
    for k, (nx, ny, w, d, n) in enumerate(((38, 62, 1.5, 0.9, 3), (98, 144, 1.5, 0.9, 3))):
        grate(nx, ny, w, d); puffs(nx, ny, k + 1, n)


    # ---- pipe wall on the left back edge -------------------------------------------------------------------------------------------------------
    edge_at(24, 12, EDGE, 0.30); w = 2.66
    B.box(0, 0.10, 0, (w, 0.22, 1.42), M['frame'], bev=0.02)
    for k in range(5):
        B.box((k - 2) * w / 5, -0.015, 0.10, (w / 5 - 0.05, 0.012, 1.24), M['frame_d'], bev=0.006)
        for z in (0.16, 1.28):
            for q in (-1, 1):
                B.ball((k - 2) * w / 5 + q * 0.19, -0.024, z, 0.016, M['chrome'], 6)
    B.box(0, 0.08, 1.42, (w + 0.08, 0.30, 0.06), M['olive'], bev=0.014)
    for z, m, r in ((0.40, 'pip', 0.090), (0.74, 'olive', 0.105), (1.12, 'pip', 0.080)):
        pipe(M, [(-w / 2 + 0.02, -0.15, z), (w / 2 - 0.02, -0.15, z)], r, m, (0.34, 0.67))
    pipe(M, [(-0.95, -0.15, 1.12), (-0.95, -0.15, 1.68), (-0.45, -0.15, 1.68), (-0.45, -0.15, 0.74)], 0.075, 'plum'); wheel_valve(M, 0.12, -0.24, 0.74, 0.20, 'valve-1'); wheel_valve(M, -0.72, -0.22, 0.40, 0.14, 'valve-2', 'yel')
    dial(M, 0.72, -0.235, 1.12, 0.145, 55, 'gauge-1'); dial(M, 1.06, -0.235, 1.12, 0.115, 110, 'gauge-2')

    # ---- the great fan on the right back edge ----------------------------------------------------------------------------------------------------------
    edge_at(71, 11.5, -EDGE, 0.36); w = 2.05; zc, ro, n = 1.12, 0.80, 48
    B.box(0, 0.06, 0, (w, 0.50, 0.24), M['frame_d'], bev=0.02); band_box(M, 0, 0.06, 0.04, w, 0.50, 0.12, 13); B.box(0, 0.20, 0.24, (w, 0.20, 1.76), M['dkk'], bev=0.03)
    t = bmesh.new(); mouth, plate = [], []                                              # a plate with a round mouth
    for k in range(n):
        c, s = math.cos(TAU * k / n), math.sin(TAU * k / n); m_ = max(abs(c) / (w / 2 - 0.02), abs(s) / 0.88); mouth.append((c * ro, s * ro)); plate.append((c / m_, s / m_))
    fr = [[t.verts.new((x, y_, zc + z)) for x, z in l] for l, y_ in ((mouth, -0.19), (plate, -0.19), (mouth, 0.10), (plate, 0.10))]
    for k in range(n):
        j = (k + 1) % n; t.faces.new((fr[0][k], fr[0][j], fr[1][j], fr[1][k])); t.faces.new((fr[2][j], fr[2][k], fr[0][k], fr[0][j])); t.faces.new((fr[1][k], fr[1][j], fr[3][j], fr[3][k]))
    bmesh.ops.recalc_face_normals(t, faces=t.faces); t.normal_update()
    if sum(q.normal.y for q in t.faces if abs(q.normal.y) > 0.9) > 0:
        bmesh.ops.reverse_faces(t, faces=t.faces[:])
    B.add(t, M['frame'], vary=0); B.ring(0, -0.195, zc, ro + 0.025, 0.040, M['olive'], axis='y', seg=48, rseg=8)
    for q in (-1, 1):
        for s in (-1, 1):
            B.ball(q * (w / 2 - 0.14), -0.195, zc + s * 0.76, 0.035, M['chrome'], 8)
    # The fan is the Rift emblem itself: four blades that whirl round a crack of light (Owner 2026-12-22).
    B.ring(0, 0.06, zc, 0.30, 0.030, M['frame_d'], axis='y', seg=30, rseg=6)
    for k in range(4):
        a = k * math.pi / 2; B.tube([(math.cos(a) * 0.30, 0.07, zc + math.sin(a) * 0.30), (math.cos(a) * ro, 0.07, zc + math.sin(a) * ro)], 0.022, M['frame_d'], 6)
    kit.move('fan', 'fan', B.frame @ Vector((0, -0.04, zc)), -EDGE, axis='y', rate=2.6); base_, dark_, lit_, crack_ = marks.rift(1.0); s_ = 0.572; y0, y1 = -0.115, -0.015
    for loop in base_[1]:
        t = bmesh.new(); a_ = [t.verts.new((x * s_, y0, zc + v * s_)) for x, v in loop]; b_ = [t.verts.new((x * s_, y1, zc + v * s_)) for x, v in loop]; caps = [t.faces.new(a_), t.faces.new(b_[::-1])]
        for i in range(len(loop)):
            j = (i + 1) % len(loop); t.faces.new((a_[i], b_[i], b_[j], a_[j]))
        bmesh.ops.recalc_face_normals(t, faces=t.faces); bmesh.ops.triangulate(t, faces=caps, ngon_method='EAR_CLIP'); t.normal_update(); B.add(t, dark_[0], vary=0)
    marks.lay(B, [base_, dark_, lit_], lambda u, v, l: (u * s_, y0 - 0.002 - l, zc + v * s_), 0.0016)
    B.part = GLOW; marks.lay(B, [(M['rift_l'], crack_[1])], lambda u, v, l: (u * s_, y0 - 0.009 - l, zc + v * s_), 0.001); B.part = STATIC; kit.rest()
    light(70, 26, 1.5, '#b56cff', 0.8, 1.0, 0.7)
    beacon(M, 0, 0.10, 2.00, 'alarm', 'red_l'); light(70, 30, 2.0, '#ff9a80', 0.35, 1.8, 0.5)

    # ---- tall vats with a window: what the gas is made of -----------------------------------------------------------------------------------------
    def patch(r_, a0, a1, z0, z1, mat, k_=12, x=0.0, y=0.0):
        t = bmesh.new(); vs = [[t.verts.new((x + math.cos(-math.pi / 2 + a0 + (a1 - a0) * i / k_) * r_, y + math.sin(-math.pi / 2 + a0 + (a1 - a0) * i / k_) * r_, z)) for i in range(k_ + 1)] for z in (z0, z1)]
        for i in range(k_):
            t.faces.new((vs[0][i], vs[0][i + 1], vs[1][i + 1], vs[1][i]))
        t.normal_update(); B.add(t, M[mat], vary=0)

    def vat(nx, ny, prop, r=0.52, h=1.12, body='olive'):
        B.at(nx, ny)
        for k in range(4):
            a = TAU * k / 4 + math.pi / 4; c, s = math.cos(a), math.sin(a); B.tube([(c * r * 0.92, s * r * 0.92, 0.0), (c * r * 0.86, s * r * 0.86, 0.32)], 0.050, M['dk'], 8); B.cyl(c * r * 0.92, s * r * 0.92, 0, 0.085, 0.03, M['dk'], 12)
        B.lathe(0, 0, 0.18, [(0, 0), (r * 0.40, 0.02), (r * 0.80, 0.10), (r, 0.22), (r, 0.22 + h), (r * 0.94, 0.30 + h), (r * 0.72, 0.42 + h), (r * 0.35, 0.50 + h), (0, 0.52 + h)], M[body], 36)
        for z in (0.44, 0.34 + h):
            B.ring(0, 0, z, r + 0.006, 0.028, M[body + '_d'], seg=36, rseg=7)
        z0, z1, half = 0.60, 0.20 + h, 0.62; lv = z0 + (z1 - z0) * 0.74
        patch(r + 0.012, -half - 0.09, half + 0.09, z0 - 0.05, z1 + 0.05, 'dk'); B.part = GLOW; patch(r + 0.018, -half, half, z0, z1, 'toxic_d'); patch(r + 0.022, -half, half, z0, lv, 'toxic'); patch(r + 0.026, -half, half, lv - 0.02, lv + 0.015, 'toxic_l')
        ball = lambda k, a: (math.cos(a) * (r + 0.02), math.sin(a) * (r + 0.02), 0.05 + ((k * 0.382) % 1) * (lv - z0 - 0.10), 0.018 + 0.018 * ((k * 0.7) % 1), lv - z0 - 0.06)
        spot(prop, B.frame @ Vector((0, -r - 0.06, (z0 + lv) / 2)), r * 1.2, lv - z0, '#d9ff8a'); bubbles(prop, z0, [ball(k, -math.pi / 2 + (((k * 0.618) % 1) - 0.5) * half * 1.7) for k in range(8)], M['toxic_l'], '#e4ffa0'); B.part = STATIC; zt = 0.68 + h; B.cyl(0, 0, zt, 0.12, 0.08, M['dk'], 16, bev=0.015); return zt
    zt = vat(86, 57, 'vat-1'); pipe(M, [(0, 0, zt + 0.06), (0, 0, zt + 0.22), (0, 0.70, zt + 0.10), (0, 0.72, 0.0)], 0.060, 'pip', bend=0.10); light(84, 65, 2.0, '#b8ff62', 0.9, 0.9, 0.8)
    zt = vat(11, 48, 'vat-2', 0.44, 0.86, 'plum'); pipe(M, [(0, 0, zt + 0.06), (0, 0, zt + 0.20), (0, 0.58, zt + 0.06), (0, 0.60, 0.0)], 0.055, 'pip', bend=0.10); light(12, 56, 1.6, '#b8ff62', 0.8, 0.8, 0.7)

    # ---- the lying tank on its cradle, right hall --------------------------------------------------------------------------------------------------------------
    edge_at(121, 99.5, -EDGE, 0.52)
    for x in (-0.50, 0.50):
        B.box(x, 0, 0, (0.18, 0.72, 0.30), M['frame_d'], bev=0.016); B.box(x, 0, 0.0, (0.30, 0.84, 0.05), M['dk'], bev=0.01)
    B.lathe(-1.05, 0, 0.66, [(0, 0), (0.20, 0.02), (0.36, 0.10), (0.44, 0.24), (0.45, 0.34), (0.45, 1.76), (0.44, 1.86), (0.36, 2.00), (0.20, 2.08), (0, 2.10)], M['olive'], 34, tilt=(0, math.pi / 2, 0))
    for x in (-0.66, 0.0, 0.66):
        B.ring(x, 0, 0.66, 0.455, 0.022, M['yel'], axis='x', seg=34, rseg=6)
    B.cyl(0.30, 0, 1.09, 0.17, 0.09, M['dk'], 20, bev=0.015); wheel_valve(M, 0.30, 0, 1.34, 0.16, 'tank-valve', axis='z'); dial(M, -0.33, -0.395, 0.86, 0.125, 70, 'tank-dial')
    # A warning triangle, printed on the round side of the tank.
    side = lambda u, v, l: (0.35 + u, -math.cos(v / 0.45 + 0.30) * (0.457 + l), 0.66 + math.sin(v / 0.45 + 0.30) * (0.457 + l))
    for s_, m_, l in ((0.20, 'ink', 0.004), (0.150, 'yel', 0.009)):
        t = bmesh.new(); vs = []; tri = [(0, 1.0), (-0.95, -0.65), (0.95, -0.65)]; o = t.verts.new(side(0, 0, l + 0.004))
        for i in range(3):
            a, b = tri[i], tri[(i + 1) % 3]; vs += [t.verts.new(side((a[0] + (b[0] - a[0]) * k / 5) * s_, (a[1] + (b[1] - a[1]) * k / 5) * s_, l)) for k in range(5)]
        for i in range(len(vs)):
            t.faces.new((o, vs[i], vs[(i + 1) % len(vs)]))
        t.normal_update()
        if sum(q.normal.y for q in t.faces) > 0:
            bmesh.ops.reverse_faces(t, faces=t.faces[:])
        B.add(t, M[m_], vary=0)
    B.tube([side(0, 0.075, 0.018), side(0, -0.015, 0.018)], 0.016, M['ink'], 6, vary=0); B.ball(*side(0, -0.062, 0.016), 0.018, M['ink'], 8, vary=0); pipe(M, [(1.05, 0, 0.66), (1.28, 0, 0.66), (1.28, 0, 0.0)], 0.065, 'pip')

    # ---- pipes along the lower left side, low by the edges ------------------------------------------------------------------------------------------------------------------
    B.frame = Matrix.Identity(4); q = lambda nx, ny, z: tuple(P(nx, ny, z))
    for d, m, r in ((0, 'pip', 0.085), (4.2, 'plum', 0.070)):
        pipe(M, [q(3 + d, 68, 0.0), q(3 + d, 68, 0.20), q(3 + d, 86 - d * 0.35, 0.20), q(46.5 + d * 0.3, 107.5 - d, 0.20), q(51 + d, 114, 0.20), q(51 + d, 170, 0.20), q(51 + d, 170, 0.0)], r, m, (0.16, 0.36, 0.56, 0.74, 0.88), bend=0.22, band='yel')
    B.at(51, 146); wheel_valve(M, 0, 0, 0.44, 0.15, 'valve-3', axis='z', use=1)

    # ---- the control desk, drums and masks by the front edges -----------------------------------------------------------------------------------------------------------------
    B.frame = Matrix.Translation(P(121, 188)) @ Matrix.Rotation(EDGE, 4, 'Z') @ Matrix.Translation((0, 0.46, 0))
    B.box(0, 0, 0, (1.50, 0.46, 0.40), M['frame'], bev=0.02); B.box(0, 0, 0.40, (1.58, 0.56, 0.055), M['olive'], bev=0.016); band_box(M, 0, 0, 0.02, 1.50, 0.46, 0.09, 11)
    for k in range(4):
        B.cyl(-0.58 + k * 0.17, 0.10, 0.455, 0.052, 0.022, M['chrome'], 14); B.box(-0.58 + k * 0.17, 0.10, 0.477, (0.016, 0.08, 0.016), M['btn'], rot=(0, 0, 0.7 - k * 0.5), bev=0.003)
    B.part = GLOW
    for k in range(6):
        B.box(-0.58 + k * 0.10, -0.10, 0.455, (0.065, 0.065, 0.012), M[('green_l', 'amber_l', 'green_l', 'red_l', 'violet', 'green_l')[k]], bev=0, vary=0)
    B.part = STATIC; B.box(0.42, 0.02, 0.455, (0.48, 0.36, 0.010), M['dkk'], bev=0.003); B.part = GLOW; B.tube([(0.22 + k * 0.026, 0.02 + 0.09 * math.sin(k * 0.8), 0.468) for k in range(16)], 0.008, M['toxic'], 5, vary=0); B.part = STATIC

    def drum(x, y, m):
        B.lathe(x, y, 0, [(0, 0), (0.215, 0), (0.225, 0.02), (0.215, 0.04), (0.215, 0.20), (0.228, 0.215), (0.215, 0.23), (0.215, 0.38), (0.228, 0.395), (0.215, 0.41), (0.215, 0.56), (0.228, 0.575), (0.215, 0.59), (0.195, 0.585), (0, 0.585)], M[m], 26)
        B.cyl(x + 0.09, y - 0.05, 0.585, 0.035, 0.018, M['chrome'], 10); B.cyl(x - 0.10, y + 0.06, 0.585, 0.022, 0.014, M['chrome'], 8); patch(0.2165, -0.55, 0.55, 0.245, 0.365, 'yel', 8, x, y)
    B.at(135, 141); drum(-0.18, 0.18, 'plum'); drum(0.24, 0.02, 'olive')
    # Two masks hang on a stand by the front.
    B.at(77, 184); B.box(0, 0, 0, (0.80, 0.30, 0.05), M['dk'], bev=0.014); B.tube([(-0.36, 0.02, 0.04), (-0.36, 0.02, 0.62), (0.36, 0.02, 0.62), (0.36, 0.02, 0.04)], 0.022, M['chrome'], 7)
    for q in (-1, 1):
        x = q * 0.17; B.ball(x, -0.02, 0.44, 0.125, M['rub'], 18, scale=(1, 0.75, 1.12)); B.ring(x, -0.02, 0.57, 0.05, 0.010, M['dk'], axis='y', seg=14, rseg=5)
        for s in (-1, 1):
            B.cyl(x + s * 0.052, -0.080, 0.475, 0.042, 0.03, M['chrome'], 16, tilt=(math.pi / 2, 0, -s * 0.25)); B.cyl(x + s * 0.054, -0.098, 0.475, 0.032, 0.016, M['bin_b'], 14, tilt=(math.pi / 2, 0, -s * 0.25), vary=0)
        B.cyl(x, -0.095, 0.375, 0.050, 0.075, M['olive' if q < 0 else 'plum'], 16, tilt=(math.pi / 2 - 0.35, 0, 0), bev=0.01)
    return wall(M['yel'], M['frame'], M['dk'])
