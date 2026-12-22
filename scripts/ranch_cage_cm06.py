"""研究所: the Iron faction's laboratory: culture tanks, a server wall, a hologram table and work benches."""
from ranch_cage_parts import *
import ranch_cage_kit as kit
import ranch_cage_marks as marks

MED = dict(tile_a=('#d8c8a6', 'speckle', '#c3b28d', 9, 0.05), tile_b=('#cbb98f', 'speckle', '#b5a27a', 9, 0.05), tile_m=('#a9d3c4', 'speckle', '#8dbdac', 9, 0.05), tile_g='#9d8f78', mint=('#6fbfa8', 'fabric', None, 8), mint_d=('#4c9c88', 'fabric', None, 8),
           cab=('#f1eee4', 'plain'), cab_d=('#d5d6cf', 'plain'), kick='#6c5a48', oak=('#c79a66', 'wood', None, 5), oak_d=('#a97c4c', 'wood', None, 5), glass='#a9d8dc', shelf='#c3dede', steel_l=('#dfe5e8', 'metal', None, 9),
           sheet=('#f6f4ee', 'fabric', None, 7), blanket=('#7fb8e0', 'fabric', None, 7), blanket_d=('#5f9acb', 'fabric', None, 7), pillow=('#fffdf6', 'fabric', None, 6), curtain=('#79c3b0', 'fabric', None, 7, 0.10), curtain_d=('#62ad9a', 'fabric', None, 7, 0.10),
           cross='#2f9d6e', med_r='#d8564c', med_b='#4c8fd0', med_y='#efb93d', med_g='#59b57c', med_v='#8f6fc4', med_o='#ee8e44', ink='#1c3a44', disc='#1c4650', rubber='#38424c', leather=('#3f5d66', 'leather', None, 7), paper='#faf6ea',
           pot='#c9734a', pot_w='#f1ede2', pot_b='#4f86a8', leaf_y=('#b5c957', 'leaf', '#d8e487', 4), iron='#2f3740', shade=('#ffe9c0', 'glow'), scr_d='#10242c', line_g=('#7dffb0', 'glow'), line_c=('#7de8ff', 'glow'), line_y=('#ffd86a', 'glow'))
BOTTLES = ('med_r', 'med_b', 'med_y', 'med_g', 'med_v', 'med_o', 'cab_d')


def stool(M, nx, ny, mat='leather'):
    B = kit.B; B.at(nx, ny)
    for k in range(5):
        a = TAU * k / 5 + 0.3; B.tube([(0, 0, 0.09), (math.cos(a) * 0.22, math.sin(a) * 0.22, 0.05)], 0.018, M['steel_l'], 6); B.ball(math.cos(a) * 0.22, math.sin(a) * 0.22, 0.028, 0.028, M['rubber'], 8)
    B.cyl(0, 0, 0.09, 0.028, 0.27, M['steel_l'], 10); B.ring(0, 0, 0.20, 0.13, 0.010, M['steel_l'], seg=18, rseg=5)
    B.lathe(0, 0, 0.36, [(0, 0), (0.18, 0), (0.20, 0.03), (0.185, 0.085), (0, 0.095)], M[mat], 22)


def build(F):
    B = kit.B
    M = base(**{**MED, **dict(pan_a=('#8da8c6', 'speckle', '#a1bad5', 9, 0.05), pan_b=('#7b96b5', 'speckle', '#8fa8c4', 9, 0.05), pan_g='#3a4a56', edge_=('#4d606e', 'metal', None, 7), cyan=('#5fe6f0', 'glow'), hull=('#e6ebee', 'plain'), hull_d='#b4c0c8', case=('#33404d', 'metal', None, 7), case_d='#222c36',
                              liq=('#7dfa9a', 'glow'), liq_d=('#4fe07c', 'glow'), liq_l=('#e2ffdc', 'glow'), liq2=('#7feaff', 'glow'), liq2_d=('#4fc8ee', 'glow'), liq2_l=('#e4fdff', 'glow'), liq_c=('#1f9a58', 'glow'), liq2_c=('#1f7fb4', 'glow'), warn='#e8ad3a', holo=('#6ff0ff', 'glow'), holo_d=('#1f8fb8', 'glow'), holo_l=('#a8f6ff', 'glow'), holo_w=('#eaffff', 'glow'), scr=('#1c5f78', 'glow'), scr2=('#1f6d55', 'glow'), led_r=('#ff6a4d', 'glow'), led_y=('#ffd35a', 'glow'))})
    # ---- floor: steel plates, light strips that run from the tanks to the hologram table ---------------------------------------------
    grout(F, M['pan_g']); floor_tiles(F, 0.75, (88 / (16 * S52)) * 1.5 / 14, offset_outline(-0.9), lambda i, j, x, y: ((M['pan_a'] if (i + j) % 2 else M['pan_b']), None), gap=0.012, bev=0.012)
    o, q_ = offset_outline(0.30), offset_outline(0.42); n = len(o)
    for i in range(n):
        F.prism([o[i][:], o[(i + 1) % n][:], q_[(i + 1) % n][:], q_[i][:]], 0.0, 0.056, M['edge_'], bev=0.004, vary=0)
    L = lambda *p: [G(*q) for q in p]
    strip = lambda pts, ph=0.0: fibre(F, M, L(*pts), '#5fe6f0', '#164a5c', 'case_d', ph)
    strip([(192, 47), (192, 86), (172, 98), (172, 118)]); strip([(222, 52), (222, 74), (262, 74), (262, 50)], 0.3); strip([(60, 128), (60, 146), (106, 146), (118, 139)], 0.55); strip([(302, 47), (302, 74), (262, 74)], 0.8)
    # A drain grate, and hazard paint before the tanks.
    p = P(66, 170); F.box(p.x, p.y, 0.0, (1.20, 0.72, 0.058), M['case_d'], bev=0.008)
    for k in range(9):
        F.box(p.x - 0.50 + k * 0.125, p.y, 0.056, (0.055, 0.60, 0.010), M['edge_'], bev=0.003)

    # ---- culture tanks ---------------------------------------------------------------------------------------------------------------------
    def tank(nx, ny, prop, r=0.56, h=1.42, c='liq', shape='egg'):
        B.at(nx, ny); z0 = 0.30
        B.lathe(0, 0, 0, [(0, 0), (r * 1.24, 0), (r * 1.26, 0.05), (r * 1.18, 0.09), (r * 1.14, 0.22), (r * 1.06, 0.30), (0, 0.30)], M['case'], 32); B.ring(0, 0, 0.15, r * 1.165, 0.014, M['chrome'], seg=32, rseg=6)
        for k in range(8):
            a = TAU * k / 8 + 0.39; B.box(math.cos(a) * r * 1.17, math.sin(a) * r * 1.17, 0.0, (0.12, 0.10, 0.13), M['case_d'], rot=(0, 0, a), bev=0.02)
        B.part = GLOW
        B.lathe(0, 0, z0, [(r * 0.985, 0), (r, 0.02), (r, h * 0.30)], M[c + '_d'], 36, vary=0); B.lathe(0, 0, z0 + h * 0.30, [(r, 0), (r, h * 0.62)], M[c], 36, vary=0); B.lathe(0, 0, z0 + h * 0.92, [(r, 0), (r, h * 0.05), (0, h * 0.05)], M[c + '_l'], 36, vary=0)
        # What grows inside, drawn as a soft darker shape close to the glass.
        y = -r * 0.965; e = 1.55
        if shape == 'egg':
            B.lathe(0, y, z0 + h * 0.26, [(a_ * e, b_ * e) for a_, b_ in ((0, 0), (0.13, 0.03), (0.21, 0.15), (0.21, 0.27), (0.14, 0.42), (0.05, 0.49), (0, 0.50))], M[c + '_c'], 26, scale=(1, 0.30, 1), vary=0)
            for sx, sz, sr in ((-0.07, 0.30, 0.045), (0.08, 0.20, 0.06), (0.02, 0.40, 0.035)):
                B.ball(sx * e, y - 0.088, z0 + h * 0.26 + sz * e, sr * e, M[c + '_d'], 12, scale=(1, 0.25, 1.1), vary=0)
        else:
            pts = [(0.10, 0.62), (-0.03, 0.70), (-0.14, 0.58), (-0.16, 0.40), (-0.07, 0.24), (0.08, 0.22), (0.13, 0.32), (0.05, 0.38)]
            taper([(x * 1.45, y - 0.02, z0 + h * 0.02 + z * 1.40) for x, z in pts], [r_ * 1.25 for r_ in (0.105, 0.125, 0.105, 0.115, 0.095, 0.065, 0.040, 0.018)], M[c + '_c'], 12); B.ball(0.150, y - 0.150, z0 + h * 0.02 + 0.92, 0.030, M[c + '_l'], 10, vary=0)
        ball = lambda k, a: (math.cos(a) * r * 0.985, math.sin(a) * r * 0.985, 0.12 + ((k * 0.382) % 1) * h * 0.78, 0.016 + 0.018 * ((k * 0.73) % 1), h * 0.86)
        spot(prop, B.frame @ Vector((0, -r - 0.06, z0 + h * 0.5)), r * 1.5, h * 0.9, '#b6ffc4' if c == 'liq' else '#b4f2ff'); bubbles(prop, z0, [ball(k, -math.pi / 2 + (((k * 0.618) % 1) - 0.5) * 2.0) for k in range(11)], M[c + '_l'], '#e2ffdc' if c == 'liq' else '#e4fdff'); B.part = GLOW
        for a in (-2.35, -2.18):
            B.tube([(math.cos(a) * r * 1.002, math.sin(a) * r * 1.002, z0 + h * (0.14 if a < -2.3 else 0.50)), (math.cos(a) * r * 1.002, math.sin(a) * r * 1.002, z0 + h * 0.86)], 0.017 if a < -2.3 else 0.010, M[c + '_l'], 5, vary=0)
        B.part = STATIC
        for a in (-0.72, math.pi + 0.72, 0.9, math.pi - 0.9):
            B.box(math.cos(a) * r * 1.03, math.sin(a) * r * 1.03, z0 - 0.02, (0.075, 0.065, h + 0.04), M['case'], rot=(0, 0, a), bev=0.012)
        zt = z0 + h
        B.lathe(0, 0, zt, [(0, 0), (r * 1.08, 0), (r * 1.12, 0.03), (r * 1.10, 0.13), (r * 0.92, 0.22), (r * 0.45, 0.30), (0, 0.32)], M['case'], 32); B.ring(0, 0, zt + 0.075, r * 1.115, 0.014, M['chrome'], seg=32, rseg=6); B.cyl(0, 0, zt + 0.29, 0.13, 0.09, M['chrome'], 16, bev=0.02)
        B.tube([(0, 0, zt + 0.36), (0, 0, zt + 0.48), (0.10, 0.18, zt + 0.52), (0.18, 0.52, zt + 0.40), (0.18, 0.62, 0.0)], 0.045, M['hull_d'], 9)
        B.box(0, -r * 1.16, 0.10, (0.30, 0.06, 0.15), M['case_d'], bev=0.01); B.part = GLOW; B.box(-0.05, -r * 1.16 - 0.032, 0.135, (0.14, 0.005, 0.075), M['cyan'], bev=0, vary=0); B.box(0.09, -r * 1.16 - 0.032, 0.150, (0.035, 0.005, 0.035), M['led_y'], bev=0, vary=0); B.part = STATIC
        light(nx, ny + 5, 1.9, '#7dffa0' if c == 'liq' else '#7de8ff', 1.0, 0.9, 0.8)
    tank(167, 27, 'tank-1'); tank(192, 19, 'tank-2', shape='curl'); tank(217, 27, 'tank-3')
    tank(20, 121, 'tank-4', r=0.50, h=1.20, c='liq2', shape='curl'); tank(42, 110, 'tank-5', r=0.50, h=1.20, c='liq2')
    # ---- server racks along the back edge, then the console wall ------------------------------------------------------------------------------
    edge_at(264, 12, EDGE, 0.40)
    for k in range(4):
        x = (k - 1.5) * 0.72; kit.B.box(x, 0, 0, (0.69, 0.66, 1.62), M['case'], bev=0.018); B.box(x, -0.335, 0.06, (0.60, 0.012, 1.50), M['case_d'], bev=0.003); B.box(x, 0, 1.62, (0.70, 0.67, 0.035), M['edge_'], bev=0.008)
        for r in range(9):
            z = 0.10 + r * 0.160; B.box(x, -0.346, z, (0.56, 0.018, 0.135), M['edge_' if (r + k) % 3 else 'case'], bev=0.006)
            for g in range(4):
                B.box(x + 0.02 + g * 0.055, -0.357, z + 0.03, (0.030, 0.004, 0.075), M['case_d'], bev=0, vary=0)
            B.part = GLOW
            for g in range(3):
                B.box(x - 0.23 + g * 0.055, -0.359, z + 0.05 + 0.022 * ((g + r) % 2), (0.028, 0.006, 0.024), M[('green_l', 'cyan', 'led_y', 'green_l', 'led_r', 'cyan', 'green_l')[(r * 3 + g * 2 + k) % 7]], bev=0, vary=0)
            B.part = STATIC
    B.tube([(-1.35, 0.15, 1.66), (-1.35, 0.15, 1.80), (1.40, 0.15, 1.80), (1.40, 0.15, 1.66)], 0.038, M['hull_d'], 8); B.tube([(-1.20, 0.02, 1.66), (-1.20, 0.02, 1.75), (1.25, 0.02, 1.75), (1.25, 0.02, 1.66)], 0.026, M['warn'], 7)
    edge_at(312, 12, -EDGE, 0.36)
    B.box(0, 0.02, 0, (2.66, 0.50, 0.08), M['case_d'], bev=0.01); B.box(0, 0.0, 0.08, (2.66, 0.52, 0.48), M['hull'], bev=0.018); B.prism([(-1.33, -0.40), (1.33, -0.40), (1.33, 0.0), (-1.33, 0.0)], 0.55, 0.60, M['case'], bev=0.012); B.box(0, 0.14, 0.56, (2.66, 0.20, 1.02), M['hull'], bev=0.022); B.box(0, 0.14, 1.58, (2.72, 0.26, 0.05), M['edge_'], bev=0.012)
    for k in range(5):
        B.box((k - 2) * 0.52, -0.268, 0.12, (0.48, 0.016, 0.38), M['hull' if k % 2 else 'hull_d'], bev=0.010)
    B.box(0, 0.034, 0.70, (2.50, 0.016, 0.80), M['case_d'], bev=0.006); B.part = GLOW
    for x, w, m in ((-0.92, 0.58, 'scr'), (0.0, 1.10, 'scr'), (0.92, 0.58, 'scr2')):
        B.box(x, 0.022, 0.75, (w, 0.006, 0.70), M[m], bev=0, vary=0)
    B.tube([(-1.16 + k * 0.032, 0.014, 1.26 + 0.09 * math.sin(k * 0.9) * math.exp(-0.05 * k)) for k in range(16)], 0.0075, M['line_g'], 5, vary=0)
    for k in range(6):
        B.box(-1.14 + k * 0.088, 0.014, 0.80, (0.055, 0.005, 0.07 + 0.05 * ((k * 5) % 6)), M['cyan' if k % 2 else 'line_y'], bev=0, vary=0)
    for r in range(8):
        B.box(0.72 + 0.05 * ((r * 3) % 4), 0.014, 1.36 - r * 0.072, (0.10 + 0.045 * ((r * 5) % 5), 0.005, 0.024), M['line_g' if r % 3 else 'cyan'], bev=0, vary=0)
    marks.lay(B, marks.emblem('faction.IRON', k=1.0), lambda u, v, d: (u * 0.27, 0.012 - d, 1.10 + v * 0.27), 0.0010)
    for q in (-1, 1):
        B.tube([(q * 0.50, 0.013, 0.82), (q * 0.50, 0.013, 1.38), (q * 0.40, 0.013, 1.38)], 0.006, M['cyan'], 4, vary=0); B.tube([(q * 0.40, 0.013, 0.82), (q * 0.50, 0.013, 0.82)], 0.006, M['cyan'], 4, vary=0)
    for k in range(20):
        B.box(-1.18 + (k % 10) * 0.115, -0.31 + (k // 10) * 0.10, 0.600, (0.075, 0.062, 0.012), M[('cyan', 'hull', 'hull', 'led_y', 'hull', 'hull', 'led_r', 'hull', 'hull')[k % 9]], bev=0, vary=0)
    B.part = STATIC; B.cyl(0.38, -0.22, 0.60, 0.075, 0.03, M['hull_d'], 16, bev=0.008); B.cyl(0.38, -0.22, 0.63, 0.014, 0.10, M['chrome'], 7); B.ball(0.38, -0.22, 0.74, 0.030, M['med_r'], 10)
    for k in range(3):
        B.box(0.66 + k * 0.15, -0.20, 0.60, (0.055, 0.20, 0.010), M['case_d'], bev=0.002); B.box(0.66 + k * 0.15, -0.24 + 0.05 * k, 0.61, (0.075, 0.045, 0.028), M['hull_d'], bev=0.006)
    light(310, 26, 2.4, '#8fe6ff', 0.9, 1.0, 0.6); light(264, 26, 1.8, '#8fd8ff', 0.5, 0.8, 0.3)
    stool(M, 304, 34, 'leather')
    # ---- the hologram table in the bay between the two halls -----------------------------------------------------------------------------------------------
    B.at(121, 121)
    B.lathe(0, 0, 0, [(0, 0), (0.80, 0), (0.82, 0.04), (0.76, 0.08), (0.42, 0.12), (0.38, 0.30), (0.62, 0.40), (0.78, 0.43), (0.78, 0.50), (0.68, 0.51), (0.66, 0.47), (0, 0.46)], M['case'], 40, vary=0); B.ring(0, 0, 0.465, 0.785, 0.015, M['chrome'], seg=40, rseg=6)
    B.part = GLOW; B.lathe(0, 0, 0.462, [(0.62, 0), (0.62, 0.002), (0, 0.002)], M['scr_d'], 40, vary=0)
    for r in (0.22, 0.42, 0.58):
        B.ring(0, 0, 0.468, r, 0.008, M['holo'], seg=40, rseg=5, vary=0)
    kit.move('hologram', 'holo', B.frame @ Vector((0, 0, 1.50)))
    # The Iron emblem as a hologram is this cage's sign (Owner 2026-12-22: so none on the floor). Its own facets, in light.
    iron = marks.emblem('faction.IRON', k=1.0); tone = [M['holo_d'], M['holo'], M['holo_l'], M['holo_w']]; face = [(tone[min(n_, 3)], s_[1]) for n_, s_ in enumerate(iron)]
    marks.lay(B, face, lambda u, v, q: (u * 0.60, -0.014 - q, 1.50 + v * 0.60), 0.0016, M['holo_w'], 0.030)
    marks.lay(B, [(m_, [[(-x, y) for x, y in l][::-1] for l in ls]) for m_, ls in face], lambda u, v, q: (-u * 0.60, 0.014 + q, 1.50 + v * 0.60), 0.0016, M['holo_w'], 0.030)
    B.ring(0, 0, 0.66, 0.50, 0.009, M['holo'], seg=40, rseg=5, vary=0); B.ring(0, 0, 0.80, 0.44, 0.006, M['holo'], seg=40, rseg=5, vary=0)
    for k in range(8):
        a = TAU * k / 8; B.ball(math.cos(a) * 0.50, math.sin(a) * 0.50, 0.66, 0.022, M['holo'], 7, vary=0)
    kit.rest(); B.part = STATIC; light(121, 126, 2.3, '#6fe8ff', 1.1, 1.0, 1.1)
    # ---- low work benches at the front edges -------------------------------------------------------------------------------------------------------------------
    def bench(nx, ny, rot, w=2.1, inset=0.46):
        B.frame = Matrix.Translation(P(nx, ny)) @ Matrix.Rotation(rot, 4, 'Z') @ Matrix.Translation((0, inset, 0)); d = 0.62
        B.box(0, 0.0, 0, (w - 0.10, d - 0.12, 0.06), M['case_d'], bev=0.006); B.box(0, 0, 0.06, (w, d - 0.04, 0.42), M['hull'], bev=0.016); B.box(0, 0, 0.48, (w + 0.04, d, 0.045), M['case'], bev=0.012)
        for k in range(4):
            B.box((k - 1.5) * w / 4, -d / 2 + 0.012, 0.10, (w / 4 - 0.035, 0.014, 0.33), M['hull' if k % 2 else 'hull_d'], bev=0.008)
    def flask(x, y, m, s=1.0, z=0.525):
        B.lathe(x, y, z, [(0, 0), (0.085 * s, 0), (0.090 * s, 0.015 * s), (0.034 * s, 0.13 * s), (0.030 * s, 0.20 * s), (0.036 * s, 0.205 * s), (0, 0.206 * s)], M['glass'], 16, vary=0); B.lathe(x, y, z + 0.004, [(0.088 * s, 0), (0.091 * s, 0.012 * s), (0.060 * s, 0.078 * s), (0, 0.080 * s)], M[m], 16, scale=(1.02, 1.02, 1), vary=0)
    def tubes(x, y):
        B.box(x, y, 0.525, (0.36, 0.13, 0.02), M['oak'], bev=0.004); B.box(x, y, 0.625, (0.36, 0.11, 0.016), M['oak'], bev=0.004)
        for q in (-1, 1):
            B.box(x + q * 0.172, y, 0.53, (0.016, 0.11, 0.11), M['oak_d'], bev=0.003)
        for k in range(5):
            B.cyl(x - 0.132 + k * 0.066, y, 0.545, 0.021, 0.10, M[BOTTLES[(k * 2 + 1) % 6]], 8, vary=0); B.cyl(x - 0.132 + k * 0.066, y, 0.645, 0.021, 0.055, M['glass'], 8, vary=0)
    def micro(x, y):
        B.box(x, y, 0.525, (0.22, 0.27, 0.030), M['hull'], bev=0.010); B.box(x, y + 0.10, 0.55, (0.07, 0.06, 0.26), M['hull'], bev=0.016); B.box(x, y - 0.02, 0.625, (0.17, 0.15, 0.018), M['case_d'], bev=0.004); B.tube([(x, y + 0.10, 0.79), (x, y - 0.02, 0.83)], 0.034, M['hull'], 9); B.tube([(x, y - 0.02, 0.67), (x, y - 0.02, 0.83)], 0.030, M['case'], 9); B.tube([(x, y - 0.01, 0.83), (x, y + 0.12, 0.94)], 0.027, M['case'], 9); B.cyl(x + 0.05, y + 0.10, 0.63, 0.030, 0.04, M['chrome'], 10, tilt=(0, math.pi / 2, 0))
    def screen_(x, y, m='scr'):
        B.box(x, y, 0.525, (0.22, 0.16, 0.014), M['case_d'], bev=0.004); B.box(x, y - 0.02, 0.53, (0.05, 0.04, 0.12), M['case'], bev=0.006); B.box(x, y - 0.03, 0.62, (0.50, 0.045, 0.32), M['case'], bev=0.012); B.box(x, y - 0.056, 0.70, (0.14, 0.006, 0.10), M['hull_d'], bev=0.002)
    bench(312, 100, EDGE, 2.1); tubes(-0.72, 0.02); flask(-0.36, 0.06, 'med_g'); flask(-0.18, -0.08, 'med_v', 0.8); micro(0.16, 0.0); screen_(0.68, -0.06)
    bench(24, 188, -EDGE, 2.1); screen_(-0.66, -0.06); tubes(-0.12, 0.05); flask(0.28, 0.02, 'med_b', 1.05); flask(0.50, 0.10, 'med_o', 0.8); B.box(0.80, 0.0, 0.525, (0.26, 0.34, 0.02), M['paper'], rot=(0, 0, 0.15), bev=0.004)
    bench(168, 188, EDGE, 2.1); micro(-0.74, 0.0); flask(-0.42, 0.05, 'med_r', 0.9); screen_(0.10, -0.06); tubes(0.66, 0.04)
    # Gas bottles in a rack, a waste drum, two sealed crates.
    B.at(9.5, 146); B.box(0, 0.14, 0, (0.66, 0.08, 0.86), M['case'], bev=0.014); B.box(0, 0.0, 0, (0.70, 0.36, 0.05), M['case_d'], bev=0.01)
    for q, m in ((-1, 'med_b'), (1, 'cross')):
        B.lathe(q * 0.165, 0, 0.05, [(0, 0), (0.12, 0), (0.125, 0.03), (0.125, 0.78), (0.07, 0.90), (0.035, 0.92), (0.035, 0.99), (0, 0.99)], M[m], 20); B.ring(q * 0.165, 0, 1.04, 0.045, 0.011, M['chrome'], seg=14, rseg=5); B.cyl(q * 0.165, 0, 1.0, 0.024, 0.07, M['brass'], 8); B.lathe(q * 0.165, 0, 0.45, [(0.1255, 0), (0.129, 0.006), (0.129, 0.12), (0.1255, 0.126)], M['hull'], 20, vary=0)
    B.tube([(-0.34, -0.10, 0.62), (0.34, -0.10, 0.62)], 0.012, M['chrome'], 6)
    B.at(327, 62)
    for x, y, s, z in ((0, 0.10, 0.62, 0), (-0.05, 0.12, 0.46, 0.52)):
        h = 0.52 if z == 0 else 0.38; B.box(x, y, z, (s, s * 0.85, h - 0.01), M['hull'], bev=0.026, seg=2); B.box(x, y, z + h * 0.40, (s + 0.02, s * 0.85 + 0.02, 0.06), M['warn'], bev=0.006); B.box(x, y - s * 0.43, z + h * 0.36, (0.10, 0.03, 0.12), M['case'], bev=0.008)
        for a in (-1, 1):
            for b in (-1, 1):
                B.box(x + a * (s / 2 - 0.03), y + b * (s * 0.425 - 0.03), z, (0.085, 0.085, h), M['case'], bev=0.016)
    snake_plant(M, 232, 37, r=0.17, h=0.28, count=9, pot_mat='pot_w'); snake_plant(M, 184, 124, r=0.17, h=0.28, count=9, pot_mat='pot_w')
    return wall(M['chrome'], M['case'], M['iron'])
