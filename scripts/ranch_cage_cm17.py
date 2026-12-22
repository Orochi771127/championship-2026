"""醫院: an operating theatre at the back, open care capsules, a ring scanner and two healing pads."""
from ranch_cage_medical import *
import ranch_cage_kit as kit


def build(F):
    B = kit.B
    M = base(**{**MED, **dict(tile_a=('#b4cfcf', 'speckle', '#9fbdbe', 9, 0.05), tile_b=('#9fbfc1', 'speckle', '#8badb0', 9, 0.05), tile_g='#6d8f94', pad_d=('#2f6f80', 'plain'), mint_d=('#3f93a0', 'fabric', None, 8), mint=('#66b7c0', 'fabric', None, 8), curtain=('#6db8c6', 'fabric', None, 7, 0.1), curtain_d=('#58a4b3', 'fabric', None, 7, 0.1),
                              op=('#3f7fc4', 'leather', None, 7), op_d=('#2f67a6', 'leather', None, 7), shell=('#f3f5f4', 'plain'), shell_d='#c9d6d8', lid=('#9fd9e6', 'metal', None, 9), heal=('#7dffd0', 'glow'), heal2=('#d8fff0', 'glow'), scan=('#79dcff', 'glow'), xray=('#cfeaff', 'glow'), xr_d='#1d3c55', tank_o='#3c8f5c', tank_n='#3a6fb5')})
    kit.LIT = (*kit.LIT, 'pad', 'scan', 'lamplight')                               # moving parts of this hall that shine
    floor(F, M)
    marks.seal(F, 96, 121, 1.70, 'faction.LUMEN', tile=0.5, grout=M['tile_g'])
    # The clean zone round the operating table is marked on the floor.
    z_ = even(rounded(G(66, 0).x, G(0, 78).y, G(118, 0).x, G(0, 40).y, 0.35, 8), 0.16)
    for k in range(0, len(z_) - 1, 2):
        stroke(F, [z_[k], z_[k + 1]], 0.075, 0.0538, M['op'])
    # ---- two healing pads at the front: a partner stands in the ring of light -------------------------------------------------
    for k, (nx, ny) in enumerate(((50, 163), (142, 163))):
        B.at(nx, ny); B.lathe(0, 0, 0, [(0, 0), (0.80, 0), (0.80, 0.045), (0.74, 0.075), (0.68, 0.080), (0, 0.080)], M['shell_d'], 48, vary=0); B.lathe(0, 0, 0.0802, [(0.66, 0), (0, 0.0002)], M['pad_d'], 48, vary=0)
        for a in range(4):
            B.box(math.cos(a * math.pi / 2 + R0) * 0.77, math.sin(a * math.pi / 2 + R0) * 0.77, 0.0, (0.20, 0.16, 0.088), M['mint_d'], rot=(0, 0, a * math.pi / 2 + R0), bev=0.018)
        kit.move(f'pad-{k + 1}', 'pad', B.frame @ Vector((0, 0, 0.08)))
        for r0, r1, m in ((0.52, 0.58, 'heal'), (0.36, 0.39, 'heal')):
            B.lathe(0, 0, 0.0805, [(r1, 0), (r1, 0.004), (r0, 0.004), (r0, 0)], M[m], 48, vary=0)
        for sx, sy in ((0.36, 0.12), (0.12, 0.36)):
            B.box(0, 0, 0.0805, (sx, sy, 0.004), M['heal2'], bev=0, vary=0)
        kit.rest(); light(nx, ny, 1.7, '#8dffd8', 0.9, 0.15, 0.35)
    # ---- the theatre ----------------------------------------------------------------------------------------------------------------
    cabinet(M, 71, 12.5, EDGE, w=1.80)
    # Scrub sink along the other back edge, a mirror and lit strip over it.
    edge_at(121, 12.5, -EDGE, 0.34)
    B.box(0, 0.02, 0, (1.70, 0.40, 0.07), M['kick'], bev=0.006); B.box(0, 0, 0.07, (1.70, 0.46, 0.46), M['cab'], bev=0.014); B.box(0, 0, 0.53, (1.76, 0.52, 0.05), M['steel_l'], bev=0.014)
    for k in range(4):
        B.box((k - 1.5) * 0.42, -0.236, 0.10, (0.385, 0.018, 0.40), M['cab' if k % 2 else 'cab_d'], bev=0.010); B.tube([((k - 1.5) * 0.42 + 0.12, -0.258, 0.38), ((k - 1.5) * 0.42 + 0.12, -0.258, 0.47)], 0.009, M['steel_l'], 6)
    for q in (-1, 1):
        B.box(q * 0.42, -0.02, 0.572, (0.56, 0.32, 0.010), M['shell_d'], bev=0.05 if False else 0.004); B.box(q * 0.42, -0.02, 0.583, (0.48, 0.25, 0.003), M['glass'], bev=0, vary=0)
        B.tube([(q * 0.42, 0.17, 0.58), (q * 0.42, 0.17, 0.80), (q * 0.42, 0.08, 0.84), (q * 0.42, 0.0, 0.79)], 0.016, M['chrome'], 8); B.ball(q * 0.42 - 0.09, 0.17, 0.60, 0.026, M['med_b'], 8); B.ball(q * 0.42 + 0.09, 0.17, 0.60, 0.026, M['med_r'], 8)
    B.box(0, 0.22, 0.58, (1.70, 0.035, 0.92), M['cab'], bev=0.008); B.box(0, 0.198, 0.90, (1.52, 0.012, 0.46), M['lid'], bev=0.004); B.part = GLOW; B.box(0, 0.190, 1.40, (1.46, 0.02, 0.05), M['xray'], bev=0, vary=0); B.part = STATIC
    B.cyl(-0.76, 0.06, 0.58, 0.045, 0.15, M['mint'], 12, bev=0.01); B.tube([(-0.76, 0.06, 0.73), (-0.76, 0.06, 0.78), (-0.76, 0.0, 0.78)], 0.009, M['steel_l'], 6)
    # Operating table: a jointed blue pad on a pedestal, turned to the player.
    B.at(92, 56, -EDGE * 0.9); B.box(0, 0, 0, (0.86, 0.56, 0.055), M['rubber'], bev=0.02); B.box(0, 0, 0.05, (0.30, 0.26, 0.28), M['steel_l'], bev=0.03, seg=2); B.box(0, 0, 0.32, (1.94, 0.72, 0.045), M['steel_l'], bev=0.012)
    for q in (-1, 1):
        B.tube([(-0.90, q * 0.39, 0.345), (0.90, q * 0.39, 0.345)], 0.014, M['chrome'], 6)
    kit.move('op-table', 'bed', B.frame @ Vector((0, 0, 0.36)), -EDGE * 0.9)
    for x, w, m in ((-0.76, 0.40, 'op_d'), (-0.20, 0.70, 'op'), (0.53, 0.72, 'op')):
        B.box(x, 0, 0.365, (w - 0.02, 0.74, 0.115), M[m], bev=0.038, seg=3)
    B.box(-0.80, 0, 0.475, (0.26, 0.50, 0.05), M['pillow'], bev=0.022, seg=2); B.box(0.42, 0, 0.476, (0.72, 0.765, 0.022), M['mint'], bev=0.010); kit.rest()
    drip(M, -1.02, 0.50, 1.50, 'med_r')
    # The lamp: a column behind the table, a jointed arm and a wide head of seven lamps.
    B.at(62, 38); B.cyl(0, 0, 0, 0.24, 0.05, M['rubber'], 24, bev=0.014); B.cyl(0, 0, 0.05, 0.052, 1.92, M['shell'], 14); B.cyl(0, 0, 1.94, 0.085, 0.10, M['shell_d'], 14, bev=0.014)
    turn_ = (B.frame @ Vector((0, 0, 1.99)), 0.0); kit.move('op-lamp', 'lamp', *turn_, near='op-table')
    B.tube([(0, 0, 2.0), (0.70, -0.10, 2.12), (1.22, -0.22, 1.98)], 0.036, M['shell'], 10); B.ball(0.70, -0.10, 2.12, 0.062, M['shell_d'], 12)
    f = B.frame.copy(); B.frame = f @ Matrix.Translation((1.30, -0.26, 1.83)) @ Matrix.Rotation(math.radians(-24), 4, 'X') @ Matrix.Rotation(math.radians(-8), 4, 'Y')
    B.lathe(0, 0, 0, [(0.56, 0.0), (0.585, 0.02), (0.57, 0.07), (0.38, 0.145), (0.12, 0.175), (0, 0.178)], M['shell'], 40, vary=0); B.ring(0, 0, 0.02, 0.578, 0.014, M['mint_d'], seg=40, rseg=6); B.tube([(-0.12, -0.60, 0.02), (-0.12, -0.70, -0.02), (0.12, -0.70, -0.02), (0.12, -0.60, 0.02)], 0.015, M['rubber'], 7)
    B.lathe(0, 0, 0, [(0.55, 0.0), (0, -0.002)], M['shell_d'], 40, vary=0); kit.move('op-lamp-light', 'lamplight', *turn_, near='op-table')
    for k in range(7):
        a = TAU * k / 6; r = 0.0 if k == 6 else 0.34; B.lathe(math.cos(a) * r, math.sin(a) * r, -0.004, [(0.115, 0), (0.105, -0.012), (0, -0.014)], M['lamp'], 18, vary=0)
    B.frame = f; kit.rest(); light(92, 56, 2.6, '#fff6dc', 1.1, 1.2, 0.0)
    monitor(M, 122, 40, 0.0, h=0.98, w=0.58)
    # Breathing machine with its two bottles, then the instrument trolley.
    B.at(135, 54); B.box(0, 0, 0.06, (0.52, 0.42, 0.70), M['cab'], bev=0.022, seg=2); B.box(0, -0.215, 0.12, (0.42, 0.012, 0.20), M['mint_d'], bev=0.004); B.box(0, -0.05, 0.76, (0.54, 0.36, 0.05), M['steel_l'], bev=0.012); B.box(0, 0.06, 0.81, (0.42, 0.14, 0.30), M['cab'], bev=0.018); B.box(0, -0.014, 0.85, (0.34, 0.008, 0.21), M['scr_d'], bev=0, vary=0)
    B.part = GLOW; B.tube([(-0.15 + k * 0.02, -0.021, 0.95 + 0.055 * abs(math.sin(k * 0.55))) for k in range(16)], 0.006, M['line_c'], 5, vary=0); B.part = STATIC
    for q in (-1, 1):
        B.lathe(0.40 * q if q > 0 else -0.40, 0.08, 0.02, [(0, 0), (0.095, 0), (0.10, 0.03), (0.10, 0.62), (0.055, 0.72), (0.03, 0.74), (0.03, 0.80), (0, 0.80)], M['tank_o' if q > 0 else 'tank_n'], 18); B.ring(0.40 * q, 0.08, 0.84, 0.040, 0.010, M['chrome'], seg=14, rseg=5); B.cyl(0.40 * q, 0.08, 0.80, 0.022, 0.06, M['brass'], 8)
        for x in (-0.2, 0.2):
            B.ball(x, 0.15 * q, 0.03, 0.032, M['rubber'], 8)
    B.tube([(0.10, -0.18, 0.66), (0.10, -0.34, 0.62), (-0.10, -0.42, 0.40), (-0.28, -0.42, 0.44)], 0.018, M['glass'], 7)
    B.at(120, 71)
    for x in (-0.36, 0.36):
        for y in (-0.19, 0.19):
            B.tube([(x, y, 0.05), (x, y, 0.60)], 0.014, M['steel_l'], 6); B.ball(x, y, 0.028, 0.028, M['rubber'], 8)
    for z in (0.18, 0.56):
        B.box(0, 0, z, (0.80, 0.46, 0.022), M['steel_l'], bev=0.008)
    B.box(0, 0, 0.582, (0.70, 0.38, 0.008), M['mint'], bev=0.002, vary=0)
    for k in range(7):
        x = -0.28 + k * 0.075; B.tube([(x, -0.12, 0.598), (x + 0.01, 0.10 - 0.03 * (k % 3), 0.598)], 0.008, M['chrome'], 5); B.box(x + 0.01, 0.10 - 0.03 * (k % 3), 0.592, (0.026, 0.05, 0.008), M['steel_l' if k % 2 else 'mint_d'], bev=0.002)
    B.lathe(0.27, 0.0, 0.59, [(0, 0), (0.055, 0), (0.085, 0.05), (0.078, 0.052), (0, 0.012)], M['chrome'], 16)
    for k in range(3):
        B.cyl(-0.22 + k * 0.16, 0.02, 0.20, 0.058, 0.10, M[('cab', 'glass', 'med_y')[k]], 12, bev=0.01)
    # A lit panel with two pictures of bones.
    B.at(55.5, 66); B.box(0, 0, 0, (0.56, 0.34, 0.035), M['steel_l'], bev=0.012); B.tube([(0, 0.02, 0.03), (0, 0.02, 0.62)], 0.022, M['steel_l'], 8); B.box(0, 0, 0.58, (0.74, 0.07, 0.66), M['cab'], bev=0.018, seg=2); B.part = GLOW; B.box(0, -0.037, 0.62, (0.66, 0.006, 0.58), M['xray'], bev=0, vary=0); B.part = STATIC
    for q in (-1, 1):
        B.box(q * 0.165, -0.042, 0.65, (0.29, 0.005, 0.52), M['xr_d'], bev=0, vary=0)
    B.part = GLOW
    B.tube([(-0.165, -0.047, 0.72), (-0.165, -0.047, 1.12)], 0.011, M['xray'], 5, vary=0)
    for k in range(4):
        z = 0.84 + k * 0.070; w = 0.085 - 0.010 * abs(k - 1.5); B.tube([(-0.165 - w, -0.047, z - 0.03), (-0.165 - w * 0.7, -0.047, z + 0.01), (-0.165, -0.047, z + 0.018), (-0.165 + w * 0.7, -0.047, z + 0.01), (-0.165 + w, -0.047, z - 0.03)], 0.0065, M['xray'], 4, vary=0)
    B.tube([(0.10, -0.047, 0.74), (0.23, -0.047, 1.08)], 0.018, M['xray'], 6, vary=0)
    for x, z in ((0.085, 0.75), (0.12, 0.72), (0.215, 1.10), (0.25, 1.07)):
        B.ball(x, -0.047, z, 0.028, M['xray'], 8, scale=(1, 0.3, 1), vary=0)
    B.part = STATIC
    # ---- two open capsules on the left ----------------------------------------------------------------------------------------------------------
    def capsule(nx, ny, rot, prop):
        B.at(nx, ny, rot); l, w = 1.96, 0.92
        pill = lambda a, b, n=14: [(a - b + b * math.cos(t), b * math.sin(t)) for t in [-math.pi / 2 + math.pi * i / n for i in range(n + 1)]] + [(-(a - b) + b * math.cos(t), b * math.sin(t)) for t in [math.pi / 2 + math.pi * i / n for i in range(n + 1)]]
        B.prism(pill(l / 2 - 0.06, w / 2 - 0.05), 0.0, 0.09, M['rubber'], bev=0.01); B.prism(pill(l / 2, w / 2), 0.07, 0.36, M['shell'], bev=0.045)
        B.prism(pill(l / 2 + 0.012, w / 2 + 0.012), 0.20, 0.235, M['mint_d'], bev=0.006); B.part = GLOW; B.prism(pill(l / 2 - 0.075, w / 2 - 0.075), 0.355, 0.366, M['heal'], bev=0, vary=0); B.part = STATIC
        kit.move(prop, 'bed', B.frame @ Vector((0, 0, 0.34)), rot); B.prism(pill(l / 2 - 0.115, w / 2 - 0.115), 0.34, 0.390, M['mint'], bev=0.020); B.box(-l / 2 + 0.36, 0, 0.385, (0.30, 0.42, 0.055), M['pillow'], bev=0.024, seg=2); kit.rest()
        # The lid stands open behind: a curved pane in a white frame.
        f = B.frame.copy(); B.frame = f @ Matrix.Translation((0, w / 2 - 0.03, 0.36)) @ Matrix.Rotation(math.radians(74), 4, 'X')
        B.prism([(x, y + w / 2) for x, y in pill(l / 2, w / 2)], -0.035, 0.035, M['shell'], bev=0.018); B.prism([(x, y + w / 2) for x, y in pill(l / 2 - 0.10, w / 2 - 0.10)], 0.0, 0.040, M['lid'], bev=0.006, vary=0)
        for k in range(2):
            B.box(-0.30 + k * 0.17, w / 2, 0.0405, (0.075 - 0.03 * k, w * 0.62, 0.003), M['shell'], rot=(0, 0, -0.5), bev=0, vary=0)
        B.frame = f; B.box(l / 2 - 0.40, -w / 2 - 0.004, 0.10, (0.30, 0.02, 0.085), M['scr_d'], bev=0.004); B.part = GLOW; B.box(l / 2 - 0.44, -w / 2 - 0.016, 0.125, (0.14, 0.006, 0.030), M['heal'], bev=0, vary=0); B.box(l / 2 - 0.30, -w / 2 - 0.016, 0.125, (0.05, 0.006, 0.030), M['line_y'], bev=0, vary=0); B.part = STATIC
        light(nx, ny, 1.5, '#8dffd8', 0.6, 0.4, 0.4)
    capsule(32, 107, EDGE, 'capsule-1'); capsule(18.7, 143, EDGE, 'capsule-2')
    # ---- the ring scanner on the right: its table slides in ---------------------------------------------------------------------------------------------
    B.at(160, 111)
    B.box(0, 0.10, 0, (1.86, 0.74, 0.12), M['shell_d'], bev=0.03); n = 48; ro, ri = 0.86, 0.50; zc = 0.94
    prof = [(ri, -0.26), (ri + 0.05, -0.32), (ro - 0.08, -0.32), (ro, -0.24), (ro, 0.36), (ro - 0.06, 0.42), (ri + 0.04, 0.42), (ri, 0.36), (ri, -0.26)]
    B.lathe(0, 0.05, zc, prof, M['shell'], n, tilt=(-math.pi / 2, 0, 0), vary=0)      # this way round its faces look outwards: the game lights only that side
    B.box(0, 0.08, 0.05, (1.10, 0.60, 0.34), M['shell'], bev=0.04, seg=2)
    B.lathe(0, 0.44, zc, [(ri + 0.01, 0), (0, 0.001)], M['scr_d'], 40, tilt=(math.pi / 2, 0, 0), vary=0)
    kit.move('scanner', 'scan', B.frame @ Vector((0, -0.28, zc)), None, near='scan-bed'); B.ring(0, -0.283, zc, ri + 0.095, 0.020, M['scan'], axis='y', seg=48, rseg=6, vary=0)
    B.ring(0, 0.18, zc, ri - 0.012, 0.012, M['scan'], axis='y', seg=40, rseg=5, vary=0); kit.rest()
    marks.lay(B, [(M['mint_d'], marks.emblem('faction.LUMEN')[0][1])], lambda u, v, q: (u * 0.10, -0.276 - q, zc + ro - 0.155 + v * 0.10), 0.001)
    B.box(0.60, -0.29, 0.30, (0.20, 0.03, 0.14), M['scr_d'], bev=0.006); B.part = GLOW; B.box(0.60, -0.308, 0.335, (0.15, 0.005, 0.07), M['line_c'], bev=0, vary=0); B.part = STATIC
    B.box(0, -1.02, 0, (0.52, 1.20, 0.30), M['shell_d'], bev=0.03, seg=2); B.box(0, -1.02, 0.02, (0.56, 1.24, 0.05), M['mint_d'], bev=0.01)
    kit.move('scan-bed', 'bed', B.frame @ Vector((0, -0.80, 0.32))); B.box(0, -0.72, 0.30, (0.66, 1.86, 0.055), M['shell'], bev=0.022, seg=2); B.box(0, -0.76, 0.35, (0.58, 1.70, 0.060), M['op'], bev=0.026, seg=2); B.box(0, -0.10, 0.405, (0.40, 0.26, 0.045), M['pillow'], bev=0.02, seg=2); kit.rest()
    light(160, 118, 1.6, '#8fe0ff', 0.7, 0.9, 0.5)
    # ---- front edges: a waiting bench, a stretcher, plants ---------------------------------------------------------------------------------------------------
    B.frame = Matrix.Translation(P(24, 188)) @ Matrix.Rotation(-EDGE, 4, 'Z') @ Matrix.Translation((0, 0.42, 0))
    for x in (-0.62, 0.62):
        B.box(x, 0, 0, (0.07, 0.36, 0.26), M['steel_l'], bev=0.014)
    B.box(0, 0, 0.25, (1.56, 0.42, 0.05), M['oak'], bev=0.014)
    for k in range(3):
        B.box((k - 1) * 0.50, 0, 0.30, (0.47, 0.38, 0.075), M['mint' if k % 2 else 'blanket'], bev=0.028, seg=2)
    B.frame = Matrix.Translation(P(168, 188)) @ Matrix.Rotation(EDGE, 4, 'Z') @ Matrix.Translation((0, 0.56, 0)); f = B.frame.copy()
    for x in (-0.66, 0.66):
        for y in (-0.24, 0.24):
            B.cyl(x, y - 0.018, 0.07, 0.07, 0.036, M['rubber'], 14, tilt=(-math.pi / 2, 0, 0))
        B.tube([(x, -0.24, 0.07), (x, -0.24, 0.12), (-x * 0.8, -0.24, 0.36)], 0.016, M['steel_l'], 6); B.tube([(x, 0.24, 0.07), (x, 0.24, 0.12), (-x * 0.8, 0.24, 0.36)], 0.016, M['steel_l'], 6)
    B.box(0, 0, 0.36, (1.70, 0.62, 0.035), M['steel_l'], bev=0.012); kit.move('stretcher', 'bed', B.frame @ Vector((0, 0, 0.39)), EDGE); B.box(0, 0, 0.39, (1.62, 0.58, 0.085), M['sheet'], bev=0.032, seg=3); B.box(-0.60, 0, 0.47, (0.30, 0.42, 0.055), M['pillow'], bev=0.024, seg=2); B.box(0.25, 0, 0.40, (0.98, 0.60, 0.090), M['med_o'] if False else M['blanket'], bev=0.030, seg=2); kit.rest()
    B.tube([(0.86, -0.24, 0.38), (1.00, -0.24, 0.46), (1.00, 0.24, 0.46), (0.86, 0.24, 0.38)], 0.015, M['steel_l'], 7)
    big_leaf_plant(M, 96, 168.5, r=0.21, h=0.30, count=12, reach=0.44, pot_mat='pot_w'); big_leaf_plant(M, 185, 124, r=0.20, h=0.32, count=11, reach=0.44, pot_mat='pot_b'); snake_plant(M, 138, 80, r=0.16, h=0.26, count=9, pot_mat='pot_b')
    return wall(M['shell'], M['mint_d'], M['iron'])


R0 = math.pi / 4
