"""發電廠: a tank, two coils with an arc between them, a running wheel that feeds the batteries, a charging pad."""
from ranch_cage_industry import *
import ranch_cage_kit as kit
import ranch_cage_marks as marks


def build(F):
    B = kit.B
    M = base(**{**IND, **dict(slab_a=('#8896ab', 'speckle', '#9caabd', 8, 0.07), slab_b=('#7b899e', 'speckle', '#8f9db1', 8, 0.07), plate_g='#343d46', red_b=('#c8443a', 'plain'), hull=('#eef0ec', 'plain'), hull_d=('#cdd3d3', 'plain'), hull_b=('#7fa3b8', 'plain'), hull_n=('#3f5f78', 'plain'),
                              lat=('#55677a', 'metal', None, 7), porc=('#f3efe6', 'plain'), porc_d=('#c9b9a4', 'plain'), arc=('#f4ffff', 'glow'), arc2=('#8fe9ff', 'glow'), volt=('#ffd84a', 'glow'), volt_d='#e8ae2e', off=('#40505c', 'plain'), lampg=('#fff0b0', 'glow'))})
    slabs(F, M); thunder = marks.emblem('element.THUNDER', '#ffd23a')[0][1]; G2 = lambda *p: [G(*q) for q in p]

    # ---- buried cables glow through slots and meet at the charging pad -----------------------------------------------------------
    cable = lambda pts, ph=0.0, hue='#ffd84a', dark='#5c4512': fibre(F, M, G2(*pts), hue, dark, 'dkk', ph, w=0.21)
    cable([(134, 58), (134, 86), (110, 106), (110, 124)]); cable([(40, 60), (40, 84), (82, 105), (82, 124)], 0.4); cable([(174, 40), (174, 66), (134, 86)], 0.7); cable([(96, 50), (96, 122)], 0.2, '#7fe6ff', '#184a66')
    hazard(F, M, 95, 41, 0, 3.3, 0.16)
    B.at(96, 141); B.lathe(0, 0, 0, [(0, 0), (1.18, 0), (1.18, 0.045), (1.10, 0.075), (0.96, 0.085), (0, 0.085)], M['hull_d'], 64, vary=0)
    for k in range(12):
        a = TAU * (k + 0.5) / 12; B.box(math.cos(a) * 1.10, math.sin(a) * 1.10, 0.02, (0.13, 0.26, 0.062), M['haz_y' if k % 2 else 'haz_k'], rot=(0, 0, a), bev=0.006, vary=0)
    B.lathe(0, 0, 0.0855, [(0.94, 0), (0, 0.0005)], M['hull_n'], 64, vary=0); kit.move('charge-pad', 'charge', B.frame @ Vector((0, 0, 0.09)))
    B.lathe(0, 0, 0.0865, [(0.90, 0), (0.90, 0.003), (0.82, 0.003), (0.82, 0)], M['volt'], 64, vary=0); marks.lay(B, [(M['volt'], thunder)], lambda u, v, l: (u * 0.60, v * 0.60, 0.090 + l), 0.001); B.part = STATIC; kit.rest(); light(96, 141, 2.3, '#ffe27a', 0.9, 0.2, 0.45)

    # ---- the tank, with stairs round it --------------------------------------------------------------------------------------------------------
    B.at(37, 31); R, H = 1.24, 1.72
    B.lathe(0, 0, 0, [(0, 0), (R + 0.13, 0), (R + 0.13, 0.08), (R + 0.05, 0.10)], M['dk'], 56, vary=0); B.lathe(0, 0, 0.08, [(R, 0), (R, 0.50)], M['red_b'], 56, vary=0); B.lathe(0, 0, 0.58, [(R, 0), (R, 0.07)], M['volt_d'], 56, vary=0); B.lathe(0, 0, 0.65, [(R, 0), (R, H - 0.65)], M['hull'], 56, vary=0)
    B.lathe(0, 0, H, [(R, 0), (R + 0.03, 0.02), (R + 0.03, 0.06), (R - 0.10, 0.10), (R * 0.6, 0.17), (R * 0.25, 0.21), (0, 0.215)], M['hull_d'], 56, vary=0)
    for z in (0.95, 1.32):
        B.ring(0, 0, z, R + 0.004, 0.012, M['hull_d'], seg=56, rseg=5)
    for k in range(14):
        a = TAU * k / 14; B.tube([(math.cos(a) * (R - 0.03), math.sin(a) * (R - 0.03), H + 0.05), (math.cos(a) * (R - 0.03), math.sin(a) * (R - 0.03), H + 0.33)], 0.014, M['volt_d'], 6)
    for z in (0.19, 0.33):
        B.ring(0, 0, H + z, R - 0.03, 0.015, M['volt_d'], seg=48, rseg=6)
    B.cyl(0.10, 0.1, H + 0.20, 0.20, 0.10, M['dk'], 20, bev=0.02); pipe(M, [(-0.45, 0.2, H + 0.12), (-0.45, 0.2, H + 0.46), (-0.10, 0.2, H + 0.46), (-0.10, 0.2, H + 0.12)], 0.06, 'copper')
    n = 15; st = lambda k: (math.radians(-22 - k * 8.6), 0.12 + k * (H - 0.10) / n)
    for k in range(n):
        a, z = st(k); c, s = math.cos(a), math.sin(a); B.box(c * (R + 0.155), s * (R + 0.155), z, (0.27, 0.165, 0.028), M['volt_d'], rot=(0, 0, a), bev=0.005)
    for dz, r in ((0.30, 0.013), (0.02, 0.016)):
        B.tube([(math.cos(st(k)[0]) * (R + 0.285), math.sin(st(k)[0]) * (R + 0.285), st(k)[1] + dz) for k in range(n)], r, M['dk'], 6)
    for k in range(0, n, 2):
        a, z = st(k); B.tube([(math.cos(a) * (R + 0.285), math.sin(a) * (R + 0.285), z), (math.cos(a) * (R + 0.285), math.sin(a) * (R + 0.285), z + 0.30)], 0.010, M['dk'], 5)
    # The flash is bent to the drum: every point goes on the cylinder.
    curved = lambda u, v, l: (math.cos(-math.pi / 2 + 0.40 + u / R) * (R + 0.006 + l), math.sin(-math.pi / 2 + 0.40 + u / R) * (R + 0.006 + l), 1.34 + v)
    t = bmesh.new(); m_ = 26; vs = [t.verts.new(curved(math.cos(TAU * k / m_) * 0.27, math.sin(TAU * k / m_) * 0.27, 0.0)) for k in range(m_)]; o = t.verts.new(curved(0, 0, 0.004))
    for k in range(m_):
        t.faces.new((o, vs[k], vs[(k + 1) % m_]))
    t.normal_update(); B.add(t, M['volt_d'], vary=0); marks.lay(B, [(M['ink'], thunder)], lambda u, v, l: curved(u * 0.20, v * 0.20, 0.014 + l), 0.001, cuts=(-0.6, -0.3, 0, 0.3, 0.6))
    pipe(M, [(0.95, -1.02, 0.22), (1.46, -1.34, 0.22), (1.46, -1.34, 0.0)], 0.085, 'hull_b', (0.5,)); wheel_valve(M, 1.22, -1.26, 0.34, 0.14, 'tank-valve')

    # ---- two coils on either side of the notch, an arc leaps between them ----------------------------------------------------------------------------
    def insulator(x, y, z, h=0.42, r=0.075):
        prof = [(0, 0), (r * 0.5, 0)]; k_ = 5
        for k in range(k_):
            a = h * k / k_; prof += [(r * 0.45, a + h * 0.02), (r * (1.0 - 0.06 * k), a + h * 0.07), (r * 0.45, a + h * 0.16)]
        B.lathe(x, y, z, prof + [(r * 0.30, h), (0, h)], M['porc'], 14, vary=0); B.ball(x, y, z + h + 0.015, r * 0.42, M['copper'], 8)

    def coil(nx, ny):
        B.at(nx, ny); B.box(0, 0, 0, (0.98, 0.80, 0.14), M['dk'], bev=0.02); band_box(M, 0, 0, 0.02, 0.98, 0.80, 0.09, 8); B.cyl(0, 0, 0.14, 0.40, 0.14, M['hull_d'], 30, bev=0.03)
        for k in range(4):
            B.ring(0, 0, 0.19 + k * 0.055, 0.42 - k * 0.012, 0.026, M['copper'], seg=36, rseg=8)
        prof = []; h0, h1, nn = 0.28, 1.34, 26
        for k in range(nn):
            z = h0 + (h1 - h0) * k / nn; r = 0.235 - 0.085 * k / nn; prof += [(r - 0.012, z), (r, z + (h1 - h0) / nn * 0.5)]
        B.lathe(0, 0, 0, prof + [(0.14, h1), (0, h1)], M['copper'], 24, vary=0)
        for z in (0.30, 1.32):
            B.cyl(0, 0, z, 0.255 if z < 1 else 0.185, 0.05, M['porc'], 24, bev=0.012)
        B.lathe(0, 0, 1.38, [(0, 0), (0.10, 0), (0.09, 0.05), (0.16, 0.10)], M['chrome'], 20); B.ring(0, 0, 1.53, 0.30, 0.125, M['chrome'], seg=36, rseg=16); B.lathe(0, 0, 1.45, [(0.30, 0), (0.30, 0.13), (0, 0.15)], M['lat'], 30, vary=0); B.ball(0, 0, 1.68, 0.085, M['chrome'], 14)
        for q in (-1, 1):
            B.cyl(q * 0.41, -0.25, 0.14, 0.045, 0.05, M['chrome'], 10); insulator(q * 0.41, 0.26, 0.14, 0.30)
    coil(76, 30); coil(116, 30)

    def jag(a, b, n, amp, seed):
        q = random.Random(seed); a, b = Vector(a), Vector(b)
        return [a + (b - a) * (k / n) + (Vector((0, q.uniform(-amp, amp) * 0.4, q.uniform(-amp, amp))) if 0 < k < n else Vector((0, 0, 0))) for k in range(n + 1)]
    B.at(96, 30); kit.move('arc', 'arc', B.frame @ Vector((0, 0, 1.56)))
    main = jag((-0.83, 0, 1.55), (0.83, 0, 1.55), 9, 0.20, 3); B.tube(main, 0.052, M['arc'], 7, vary=0); B.tube(jag((-0.85, -0.02, 1.60), (0.85, -0.02, 1.50), 8, 0.24, 11), 0.026, M['arc2'], 5, vary=0); B.tube(jag((-0.85, 0.02, 1.48), (0.85, 0.02, 1.62), 8, 0.26, 8), 0.024, M['arc2'], 5, vary=0)
    for k, d in ((3, (0.12, 0, -0.42)), (6, (-0.05, 0, 0.36)), (5, (0.10, 0, -0.30))):
        B.tube(jag(main[k], main[k] + Vector(d), 4, 0.07, k), 0.020, M['arc2'], 5, vary=0)
    B.part = STATIC; kit.rest(); light(96, 34, 3.2, '#8fe8ff', 1.2, 1.5, 1.3)

    # ---- the running wheel: a partner's own legs make the current --------------------------------------------------------------------------------------
    B.at(142, 40); r_, w_ = 0.98, 0.46; zc = 1.07
    for y in (-w_ - 0.07, w_ + 0.07):
        for q in (-1, 1):
            B.tube([(q * 0.62, y, 0.04), (q * 0.05, y, zc)], 0.040, M['lat'], 8)
        B.box(0, y, 0, (1.62, 0.13, 0.060), M['dk'], bev=0.016); B.cyl(0, y + 0.045, zc, 0.105, 0.09, M['volt_d'], 18, tilt=(math.pi / 2, 0, 0), bev=0.015)
    kit.move('run-wheel', 'wheel', B.frame @ Vector((0, 0, zc)), rate=2.1)
    for y in (-w_, w_):
        B.ring(0, y, zc, r_, 0.040, M['volt_d'], axis='y', seg=48, rseg=8); B.ring(0, y, zc, r_ - 0.075, 0.014, M['hull'], axis='y', seg=48, rseg=5)
    f = B.frame.copy(); n = 30
    for k in range(n):
        B.frame = f @ Matrix.Translation((0, 0, zc)) @ Matrix.Rotation(TAU * k / n, 4, 'Y'); B.box(0, 0, -r_ - 0.012, (0.155, w_ * 2, 0.026), M['pal' if k % 2 else 'pal_d'], bev=0.005)
    B.frame = f
    for k in range(6):
        a = TAU * k / 6 + 0.26; B.tube([(0, w_, zc), (math.cos(a) * r_, w_, zc + math.sin(a) * r_)], 0.020, M['hull_d'], 6)
    B.cyl(0, w_ + 0.03, zc, 0.13, 0.06, M['volt_d'], 20, tilt=(math.pi / 2, 0, 0)); kit.rest()
    B.box(0, -0.80, 0, (0.60, 0.26, 0.055), M['pal'], bev=0.012); pipe(M, [(0.62, w_ + 0.10, 0.10), (1.05, w_ + 0.10, 0.10), (1.35, w_ - 0.12, 0.10)], 0.045, 'dkk', bend=0.2)

    # ---- the battery bank on the far edge fills with light --------------------------------------------------------------------------------------------------
    edge_at(171, 13.3, -EDGE, 0.34); w = 2.30; fy = -0.255; full = (5, 5, 4, 3)
    B.box(0, 0, 0, (w + 0.10, 0.56, 0.09), M['dk'], bev=0.014)
    for k in range(4):
        x = (k - 1.5) * 0.575; B.box(x, 0, 0.09, (0.55, 0.48, 1.06), M['hull' if k % 2 else 'hull_d'], bev=0.030, seg=2); B.box(x, fy + 0.008, 0.26, (0.40, 0.016, 0.76), M['dkk'], bev=0.006); B.box(x, 0, 1.15, (0.42, 0.36, 0.05), M['hull_n'], bev=0.012); B.box(x, fy + 0.006, 0.13, (0.40, 0.014, 0.09), M['volt_d'], bev=0.004)
        insulator(x - 0.13, 0, 1.20, 0.24, 0.062); insulator(x + 0.13, 0, 1.20, 0.24, 0.062)
        for j in range(5):
            on = j < full[k]
            if not on or kit.EXPORT:                                            # the dark slot behind the light
                B.box(x, fy - 0.002, 0.295 + j * 0.142, (0.33, 0.008, 0.112), M['off'], bev=0, vary=0)
            if on or kit.EXPORT:
                kit.move(f'cell-{k + 1}-{j + 1}', 'cell', B.frame @ Vector((x, fy, 0.35 + j * 0.142)), bank=k, level=j, full=full[k]); B.box(x, fy - 0.008, 0.295 + j * 0.142, (0.33, 0.012, 0.112), M['green_l' if j < 3 else 'volt'], bev=0, vary=0); kit.rest()
    for k in range(3):
        x = (k - 1.0) * 0.575; B.tube([(x - 0.158, 0, 1.46), (x - 0.08, 0, 1.54), (x + 0.08, 0, 1.54), (x + 0.158, 0, 1.46)], 0.020, M['copper'], 7)
    last = B.frame @ Vector((1.5 * 0.575 + 0.13, 0, 1.47)); light(166, 27, 2.2, '#c4ff9a', 0.7, 0.8, 0.6)
    # Pylon at the far right; its line runs down to the bank.
    B.at(182.5, 47); hh = 2.75; b0, b1 = 0.27, 0.065; c4 = lambda z: b0 + (b1 - b0) * z / hh
    for q in (-1, 1):
        for s in (-1, 1):
            B.tube([(q * b0, s * b0, 0), (q * b1, s * b1, hh)], 0.024, M['lat'], 6); B.box(q * b0, s * b0, 0, (0.13, 0.13, 0.05), M['hull_d'], bev=0.012)
    zs = [0.0, 0.52, 0.98, 1.38, 1.72, 2.00, 2.24, 2.46]
    for a, b in zip(zs, zs[1:]):
        ra, rb = c4(a), c4(b)
        for s in (-1, 1):
            B.tube([(-ra, s * ra, a), (rb, s * rb, b)], 0.012, M['lat'], 4); B.tube([(ra, s * ra, a), (-rb, s * rb, b)], 0.012, M['lat'], 4); B.tube([(s * ra, -ra, a), (s * rb, rb, b)], 0.012, M['lat'], 4); B.tube([(-rb, s * rb, b), (rb, s * rb, b)], 0.012, M['lat'], 4)
    for z, l in ((1.98, 0.52), (2.40, 0.40)):
        B.tube([(-l, 0, z), (l, 0, z)], 0.024, M['lat'], 6)
        for q in (-1, 1):
            B.tube([(q * l, 0, z), (q * 0.05, 0, z + 0.16)], 0.013, M['lat'], 5)
            for k in range(3):
                B.cyl(q * (l - 0.03), 0, z - 0.09 - k * 0.055, 0.050, 0.035, M['porc'], 12, bev=0.008, vary=0)
    B.part = GLOW; B.ball(0, 0, hh + 0.05, 0.055, M['red_l'], 10); B.part = STATIC
    a = B.frame @ Vector((-0.49, 0, 1.78)); B.frame = Matrix.Identity(4); B.tube([a + (last - a) * (k / 10) + Vector((0, 0, -0.55 * (k / 10) * (1 - k / 10))) for k in range(11)], 0.014, M['dkk'], 5, vary=0)

    # ---- knife switch on its board at the left of the front hall --------------------------------------------------------------------------------------------
    B.at(56.5, 126); B.box(0, 0.04, 0, (0.86, 0.34, 0.08), M['dk'], bev=0.014); B.box(0, 0.06, 0.08, (0.78, 0.15, 0.92), M['hull_n'], bev=0.025, seg=2); B.box(0, -0.022, 0.13, (0.68, 0.012, 0.82), M['porc_d'], bev=0.004)
    for x in (-0.17, 0.17):
        for z in (0.30, 0.72):
            B.box(x, -0.05, z, (0.10, 0.06, 0.10), M['copper'], bev=0.010)
    kit.move('switch', 'lever', B.frame @ Vector((0, -0.07, 0.35)))
    for x in (-0.17, 0.17):
        B.tube([(x, -0.075, 0.35), (x, -0.24, 0.76)], 0.022, M['copper'], 6)
    B.tube([(-0.21, -0.24, 0.76), (0.21, -0.24, 0.76)], 0.026, M['chrome'], 7); B.tube([(0, -0.24, 0.76), (0, -0.31, 0.93)], 0.034, M['btn'], 10); B.ball(0, -0.315, 0.945, 0.045, M['btn'], 10); kit.rest()
    B.part = GLOW; B.ball(-0.27, -0.035, 0.89, 0.035, M['green_l'], 10); B.ball(0.27, -0.035, 0.89, 0.035, M['red_l'], 10); B.part = STATIC; B.box(0, 0.06, 1.0, (0.84, 0.20, 0.04), M['volt_d'], bev=0.012)

    # ---- low transformer blocks along both front edges ------------------------------------------------------------------------------------------------------------
    for nx, rot, kk in ((71, -EDGE, 0), (121, EDGE, 1)):
        B.frame = Matrix.Translation(P(nx, 187.6)) @ Matrix.Rotation(rot, 4, 'Z') @ Matrix.Translation((0, 0.42, 0)); B.box(0, 0, 0, (2.36, 0.62, 0.06), M['dk'], bev=0.012)
        for k in range(3):
            x = (k - 1) * 0.77; B.box(x, 0, 0.06, (0.72, 0.52, 0.42), M['hull_b'], bev=0.022, seg=2); B.box(x, 0, 0.48, (0.76, 0.56, 0.05), M['hull'], bev=0.018)
            for j in range(6):
                B.box(x - 0.26 + j * 0.104, -0.268, 0.12, (0.055, 0.022, 0.30), M['hull_n'], bev=0.006)
            if (k + kk) % 2:
                for q in (-1, 1):
                    insulator(x + q * 0.17, 0, 0.53, 0.26, 0.070)
                B.tube([(x - 0.17, 0, 0.80), (x, 0, 0.88), (x + 0.17, 0, 0.80)], 0.018, M['copper'], 6)
            else:
                B.lathe(x, 0, 0.53, [(0.21, 0), (0.21, 0.02), (0.17, 0.03), (0, 0.03)], M['dk'], 26, vary=0); kit.move(f'fan-{kk}-{k}', 'fan', B.frame @ Vector((x, 0, 0.565)), rot)
                for j in range(6):
                    a = TAU * j / 6; B.box(x + math.cos(a) * 0.09, math.sin(a) * 0.09, 0.560, (0.13, 0.055, 0.010), M['hull_d'], rot=(0.35, 0, a), bev=0.003, vary=0)
                B.ball(x, 0, 0.57, 0.035, M['volt_d'], 10); kit.rest(); B.ring(x, 0, 0.585, 0.19, 0.014, M['chrome'], seg=26, rseg=6); B.ring(x, 0, 0.585, 0.10, 0.007, M['chrome'], seg=20, rseg=4)
    # A row of bulbs: they light with the wheel.
    B.at(136, 132); B.box(0, 0, 0, (0.62, 0.40, 0.40), M['hull_n'], bev=0.03, seg=2); B.box(0, 0, 0.40, (0.66, 0.44, 0.04), M['volt_d'], bev=0.012); dial(M, 0, -0.205, 0.21, 0.115, 65, 'power-dial')
    for k in range(3):
        x = (k - 1) * 0.20; B.cyl(x, 0, 0.44, 0.050, 0.07, M['chrome'], 14); B.part = GLOW; kit.move(f'bulb-{k + 1}', 'bulb', B.frame @ Vector((x, 0, 0.6))); B.lathe(x, 0, 0.51, [(0.040, 0), (0.050, 0.03), (0.092, 0.11), (0.092, 0.17), (0.055, 0.225), (0, 0.24)], M['lampg'], 18, vary=0); kit.rest(); B.part = STATIC
    light(136, 138, 1.7, '#ffe9a0', 0.9, 0.7, 0.8)
    return wall(M['volt_d'], M['hull_n'], M['dk'])
