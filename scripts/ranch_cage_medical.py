"""Pieces shared by the infirmaries and the hospital: beds, curtains, cabinets, scales, desks, monitors."""
from ranch_cage_parts import *
import ranch_cage_marks as marks
import ranch_cage_kit as kit

MED = dict(tile_a=('#d8c8a6', 'speckle', '#c3b28d', 9, 0.05), tile_b=('#cbb98f', 'speckle', '#b5a27a', 9, 0.05), tile_m=('#a9d3c4', 'speckle', '#8dbdac', 9, 0.05), tile_g='#9d8f78', mint=('#6fbfa8', 'fabric', None, 8), mint_d=('#4c9c88', 'fabric', None, 8),
           cab=('#f1eee4', 'plain'), cab_d=('#d5d6cf', 'plain'), kick='#6c5a48', oak=('#c79a66', 'wood', None, 5), oak_d=('#a97c4c', 'wood', None, 5), glass='#a9d8dc', shelf='#c3dede', steel_l=('#dfe5e8', 'metal', None, 9),
           sheet=('#f6f4ee', 'fabric', None, 7), blanket=('#7fb8e0', 'fabric', None, 7), blanket_d=('#5f9acb', 'fabric', None, 7), pillow=('#fffdf6', 'fabric', None, 6), curtain=('#79c3b0', 'fabric', None, 7, 0.10), curtain_d=('#62ad9a', 'fabric', None, 7, 0.10),
           cross='#2f9d6e', med_r='#d8564c', med_b='#4c8fd0', med_y='#efb93d', med_g='#59b57c', med_v='#8f6fc4', med_o='#ee8e44', ink='#1c3a44', disc='#1c4650', rubber='#38424c', leather=('#3f5d66', 'leather', None, 7), paper='#faf6ea',
           pot='#c9734a', pot_w='#f1ede2', pot_b='#4f86a8', leaf_y=('#b5c957', 'leaf', '#d8e487', 4), iron='#2f3740', shade=('#ffe9c0', 'glow'), scr_d='#10242c', line_g=('#7dffb0', 'glow'), line_c=('#7de8ff', 'glow'), line_y=('#ffd86a', 'glow'))
BOTTLES = ('med_r', 'med_b', 'med_y', 'med_g', 'med_v', 'med_o', 'cab_d')


def floor(F, M, s=0.62, border=0.42, ring=True):
    """Warm tiles laid square to the ranch's own diamond, a mint course round the edge."""
    grout(F, M['tile_g']); keep = (88 / (16 * S52)) / 14
    floor_tiles(F, 0.5, keep, offset_outline(-0.8), lambda i, j, x, y: ((M['tile_a'], None) if (i + j) % 2 else (M['tile_b'], None)), gap=0.007, bev=0.008)
    o = offset_outline(border); q = offset_outline(border + 0.11)
    n = len(o)
    for i in range(n):
        F.prism([o[i][:], o[(i + 1) % n][:], q[(i + 1) % n][:], q[i][:]], 0.0, 0.0535, M['mint_d'], bev=0.004, vary=0)


def crest(F, M, nx, ny, r=0.95, key='faction.LUMEN'):
    p = P(nx, ny); flat(F, arc(p.x, p.y, r, 0, 360, 96)[:-1], 0.0540, M['line']); flat(F, arc(p.x, p.y, r - 0.055, 0, 360, 96)[:-1], 0.0544, M['disc'])
    marks.on_floor(F, marks.emblem(key, k=0.86), p.x, p.y, 0.0548, r * 0.80, M['line'], 0.026)


def bed(M, nx, ny, rot, prop, L=2.0, W=1.0, sheet_='blanket', side=1, low=True):
    """A care bed with the head at local -X. Its mattress is one part and gives a little when somebody lies down."""
    B = kit.B; B.at(nx, ny, rot); h = 0.30 if low else 0.44
    for x in (-L / 2 + 0.10, L / 2 - 0.10):
        for y in (-W / 2 + 0.07, W / 2 - 0.07):
            B.cyl(x, y, 0.0, 0.040, 0.045, M['rubber'], 12, bev=0.01); B.cyl(x, y, 0.045, 0.022, h - 0.07, M['steel_l'], 8)
    B.box(0, 0, h - 0.06, (L, W, 0.055), M['steel_l'], bev=0.014)
    for x, hh in ((-L / 2 - 0.01, 0.46), (L / 2 + 0.01, 0.26)):                 # head and foot boards
        B.box(x, 0, h - 0.02, (0.055, W, hh), M['oak'], bev=0.022, seg=2); B.box(x, 0, h - 0.02 + hh - 0.03, (0.075, W + 0.03, 0.045), M['oak_d'], bev=0.016)
    B.box(-L / 2 - 0.045, 0, h + 0.13, (0.012, 0.26, 0.20), M['cab'], bev=0.004)
    kit.move(prop, 'bed', B.frame @ Vector((0, 0, h)), rot)
    B.box(0.0, 0, h, (L - 0.09, W - 0.06, 0.15), M['sheet'], bev=0.045, seg=3)
    B.box(-L / 2 + 0.29, 0, h + 0.135, (0.40, W * 0.66, 0.10), M['pillow'], bev=0.045, seg=3)
    B.box(0.24, 0, h + 0.012, (L - 0.60, W + 0.02, 0.165), M[sheet_], bev=0.040, seg=3); B.box(-0.36, 0, h + 0.150, (0.22, W + 0.03, 0.045), M['sheet'], bev=0.018, seg=2)
    for k in range(3):
        B.box(-0.02 + k * 0.30, 0, h + 0.1775, (0.045, W - 0.03, 0.0035), M['sheet'], bev=0, vary=0)
    kit.rest()
    y = -side * (W / 2 + 0.02)
    B.tube([(-0.35, y, h - 0.02), (-0.35, y, h + 0.27), (0.25, y, h + 0.27), (0.25, y, h - 0.02)], 0.015, M['steel_l'], 7) if False else None
    B.box(L / 2 + 0.055, 0.0, h + 0.02, (0.014, 0.30, 0.20), M['oak_d'], bev=0.003); B.box(L / 2 + 0.064, 0.0, h + 0.03, (0.008, 0.24, 0.165), M['paper'], bev=0, vary=0)   # the chart at the foot


def curtain(M, pts, prop, h=1.55, gap=0.0):
    """A cloth on a rail through pts (local); the folds are one moving part."""
    B = kit.B; B.tube([(x, y, h) for x, y in pts], 0.020, M['steel_l'], 8)
    for x, y in (pts[0], pts[-1]):
        B.tube([(x, y, 0.0), (x, y, h)], 0.020, M['steel_l'], 8); B.cyl(x, y, 0, 0.07, 0.03, M['steel_l'], 12)
    q = [Vector(p) for p in pts]; kit.move(prop, 'curtain', B.frame @ Vector((q[0].x, q[0].y, h)), None, rail=True)
    for a, b in zip(q, q[1:]):
        d = (b - a); n = max(3, round(d.length / 0.105)); u = d.normalized(); v = Vector((-u.y, u.x))
        for k in range(n):
            c = a + d * ((k + 0.5) / n) + v * (0.022 if k % 2 else -0.022)
            B.lathe(c.x, c.y, 0.20, [(0, 0), (0.064, 0), (0.060, 0.6), (0.052, h - 0.24), (0, h - 0.24)], M['curtain' if k % 2 else 'curtain_d'], 9, vary=0.02)
            B.ring(c.x, c.y, h, 0.030, 0.005, M['steel_l'], axis='x' if abs(u.x) < 0.5 else 'y', seg=10, rseg=4)
    kit.rest()


def cabinet(M, nx, ny, rot, w=1.7, d=0.44, h=1.36, inset=0.32, cols=3):
    """A medicine cabinet: glass above with rows of bottles, drawers below, a first-aid box on top."""
    B = kit.B; edge_at(nx, ny, rot, inset)
    B.box(0, 0.02, 0, (w, d - 0.06, 0.07), M['kick'], bev=0.006); B.box(0, 0, 0.07, (w, d, 0.50), M['cab'], bev=0.014)
    B.box(0, 0.02, 0.57, (w + 0.05, d + 0.05, 0.045), M['oak'], bev=0.012)
    cw = w / cols
    for c in range(cols):
        x = (c - (cols - 1) / 2) * cw
        for r in range(2):
            B.box(x, -d / 2 - 0.006, 0.095 + r * 0.235, (cw - 0.035, 0.020, 0.215), M['cab' if (c + r) % 2 else 'cab_d'], bev=0.010); B.tube([(x - 0.07, -d / 2 - 0.035, 0.225 + r * 0.235), (x + 0.07, -d / 2 - 0.035, 0.225 + r * 0.235)], 0.010, M['steel_l'], 6)
    dd = d * 0.72; y0 = d / 2 - dd / 2; top = h
    B.box(0, d / 2 - 0.02, 0.615, (w, 0.03, top - 0.615), M['shelf'], bev=0.004)
    for x in [(-w / 2 + 0.02) + k * (w - 0.04) / cols for k in range(cols + 1)]:
        B.box(x, y0, 0.615, (0.036, dd, top - 0.615), M['cab'], bev=0.006)
    for z in (0.615, 0.615 + (top - 0.615) / 2, top - 0.012):
        B.box(0, y0, z, (w, dd, 0.028), M['cab'], bev=0.006)
    B.box(0, y0, top + 0.01, (w + 0.05, dd + 0.05, 0.04), M['oak'], bev=0.012)
    for r in range(2):
        z = 0.645 + r * (top - 0.615) / 2; x = -w / 2 + 0.10; k = 0
        while x < w / 2 - 0.09:
            t = (k * 5 + r * 3) % 7; m = M[BOTTLES[(k * 3 + r) % 7]]; f = y0 - dd / 2 + 0.09
            if min(abs(x - ((-w / 2 + 0.02) + c * (w - 0.04) / cols)) for c in range(cols + 1)) < 0.055:
                x += 0.05; continue
            if t < 3:
                B.lathe(x, f, z, [(0, 0), (0.036, 0), (0.038, 0.10), (0.018, 0.135), (0.018, 0.155), (0, 0.156)], m, 10, vary=0.05); B.cyl(x, f, z + 0.15, 0.021, 0.028, M['cab'], 8); B.box(x, f - 0.037, z + 0.03, (0.045, 0.006, 0.045), M['paper'], bev=0, vary=0)
            elif t < 5:
                B.box(x, f, z, (0.075, 0.08, 0.13 + 0.03 * (t % 2)), m, bev=0.006); B.box(x, f - 0.042, z + 0.05, (0.076, 0.004, 0.035), M['paper'], bev=0, vary=0)
            else:
                B.cyl(x, f, z, 0.042, 0.095, M['glass'], 12, bev=0.006); B.cyl(x, f, z + 0.095, 0.044, 0.024, m, 12, bev=0.005)
            x += 0.098; k += 1
    # A pane with a sheen on each door: two thin bars and the frame keep the bottles in view.
    for c in range(cols):
        x = (c - (cols - 1) / 2) * cw; B.tube([(x + cw / 2 - 0.07, y0 - dd / 2 - 0.022, 0.93), (x + cw / 2 - 0.07, y0 - dd / 2 - 0.022, 1.05)], 0.010, M['steel_l'], 6)
        for s in (-1, 1):
            B.box(x + s * (cw / 2 - 0.028), y0 - dd / 2 - 0.004, 0.63, (0.030, 0.018, top - 0.65), M['cab'], bev=0.004)
    B.box(-w / 2 + 0.34, y0, top + 0.05, (0.40, 0.24, 0.26), M['cab'], bev=0.030, seg=2); B.tube([(-w / 2 + 0.26, y0, top + 0.31), (-w / 2 + 0.26, y0, top + 0.36), (-w / 2 + 0.42, y0, top + 0.36), (-w / 2 + 0.42, y0, top + 0.31)], 0.012, M['cross'], 6)
    for sx, sz in ((0.15, 0.050), (0.050, 0.15)):
        B.box(-w / 2 + 0.34, y0 - 0.123, top + 0.18 - sz / 2, (sx, 0.008, sz), M['cross'], bev=0, vary=0)
    for k in range(3):
        B.cyl(w / 2 - 0.22, y0, top + 0.05 + k * 0.075, 0.10, 0.07, M['sheet'], 16, bev=0.02)
    B.lathe(w / 2 - 0.50, y0, top + 0.05, [(0, 0), (0.075, 0), (0.085, 0.13), (0.065, 0.14), (0, 0.10)], M['pot_b'], 16)
    for k in range(9):
        a = k * 2.399; B.leaf((w / 2 - 0.50, y0, top + 0.15), (math.cos(a) * 0.7, math.sin(a) * 0.7, 0.9), 0.20, 0.035, 0.8, M['leaf' if k % 2 else 'leaf_l'], seg=3)


def scale(M, nx, ny, prop, face='LUMEN'):
    """A weighing plate; the needle on its round dial is the moving part."""
    B = kit.B; B.at(nx, ny)
    B.box(0, 0, 0, (0.92, 0.80, 0.060), M['mint_d'], bev=0.024, seg=2); B.box(0, -0.02, 0.055, (0.80, 0.64, 0.022), M['rubber'], bev=0.010)
    for k in range(6):
        B.box(0, -0.28 + k * 0.105, 0.076, (0.72, 0.022, 0.006), M['steel_l'], bev=0.002, vary=0)
    B.box(0, 0.42, 0, (0.24, 0.13, 0.10), M['mint_d'], bev=0.02); B.box(0, 0.42, 0.08, (0.085, 0.07, 1.08), M['steel_l'], bev=0.018, seg=2)
    B.cyl(0, 0.42, 1.30, 0.235, 0.11, M['mint_d'], 30, tilt=(math.pi / 2, 0, 0), bev=0.02)
    B.cyl(0, 0.302, 1.30, 0.205, 0.012, M['paper'], 30, tilt=(math.pi / 2, 0, 0)) if False else B.lathe(0, 0.308, 1.30, [(0.205, 0), (0, 0.004)], M['paper'], 30, tilt=(math.pi / 2, 0, 0), vary=0)
    B.ring(0, 0.308, 1.30, 0.205, 0.016, M['steel_l'], axis='y', seg=30, rseg=6)
    for k in range(13):
        a = math.radians(-120 + k * 20); r0 = 0.150 if k % 3 else 0.135; c, s = math.sin(a), math.cos(a)
        B.tube([(c * r0, 0.301, 1.30 + s * r0), (c * 0.180, 0.301, 1.30 + s * 0.180)], 0.0055 if k % 3 else 0.009, M['ink' if k < 10 else 'med_r'], 4, vary=0)
    kit.move(prop, 'needle', B.frame @ Vector((0, 0.296, 1.30)), None, use=True)
    B.prism([(-0.013, 0), (0.013, 0), (0, 0.15)], 0, 0.006, M['med_r'], vary=0) if False else B.tube([(0.035, 0.294, 1.265), (-0.095, 0.294, 1.395)], 0.0085, M['med_r'], 5, vary=0)
    B.ball(0, 0.292, 1.30, 0.024, M['ink'], 10); kit.rest()


def stool(M, nx, ny, mat='leather'):
    B = kit.B; B.at(nx, ny)
    for k in range(5):
        a = TAU * k / 5 + 0.3; B.tube([(0, 0, 0.09), (math.cos(a) * 0.22, math.sin(a) * 0.22, 0.05)], 0.018, M['steel_l'], 6); B.ball(math.cos(a) * 0.22, math.sin(a) * 0.22, 0.028, 0.028, M['rubber'], 8)
    B.cyl(0, 0, 0.09, 0.028, 0.27, M['steel_l'], 10); B.ring(0, 0, 0.20, 0.13, 0.010, M['steel_l'], seg=18, rseg=5)
    B.lathe(0, 0, 0.36, [(0, 0), (0.18, 0), (0.20, 0.03), (0.185, 0.085), (0, 0.095)], M[mat], 22)


def desk(M, nx, ny, rot, inset=0.46, w=1.65):
    """The keeper's low desk against a front edge; the player looks at its back."""
    B = kit.B; edge_at(nx, ny, rot, 0); d = 0.62
    B.frame = B.frame @ Matrix.Translation((0, inset, 0)) if False else B.frame
    q = P(nx, ny); B.frame = Matrix.Translation(q) @ Matrix.Rotation(rot, 4, 'Z') @ Matrix.Translation((0, inset, 0))
    for x in (-w / 2 + 0.22, w / 2 - 0.22):
        B.box(x, 0, 0.0, (0.38, d - 0.08, 0.46), M['cab'], bev=0.012)
        for z in (0.03, 0.17, 0.31):
            B.box(x, -d / 2 + 0.036, z, (0.32, 0.012, 0.125), M['cab_d'], bev=0.005)
    B.box(0, 0.0, 0.10, (w - 0.80, 0.03, 0.34), M['cab_d'], bev=0.004)
    B.box(0, 0, 0.46, (w, d, 0.050), M['oak'], bev=0.014)
    B.box(-0.12, 0.02, 0.511, (0.62, 0.40, 0.006), M['mint_d'], bev=0.002, vary=0)
    B.box(-0.20, 0.04, 0.517, (0.22, 0.29, 0.008), M['paper'], rot=(0, 0, 0.12), bev=0.001, vary=0); B.box(0.05, 0.0, 0.517, (0.20, 0.27, 0.006), M['paper'], rot=(0, 0, -0.15), bev=0.001, vary=0)
    for k in range(5):
        B.box(-0.20 + 0.01 * k, 0.12 - k * 0.042, 0.5255, (0.15 - 0.02 * (k % 2), 0.008, 0.001), M['ink'], rot=(0, 0, 0.12), bev=0, vary=0)
    B.tube([(0.10, -0.10, 0.530), (0.20, 0.03, 0.530)], 0.008, M['med_r'], 6)
    for k, (m, a) in enumerate((('med_b', 0.10), ('med_y', -0.08), ('med_r', 0.05), ('med_g', 0.0))):
        B.box(0.56, 0.06, 0.511 + k * 0.045, (0.32, 0.23, 0.040), M[m], rot=(0, 0, a), bev=0.006); B.box(0.565, 0.055, 0.517 + k * 0.045, (0.31, 0.236, 0.028), M['paper'], rot=(0, 0, a), bev=0.0, vary=0)
    # An angled lamp.
    x = -w / 2 + 0.20; B.cyl(x, 0.12, 0.51, 0.085, 0.022, M['rubber'], 18, bev=0.008); B.tube([(x, 0.12, 0.53), (x - 0.06, 0.12, 0.76), (x + 0.14, 0.08, 0.93)], 0.012, M['rubber'], 7); B.ball(x - 0.06, 0.12, 0.76, 0.020, M['steel_l'], 8)
    B.lathe(x + 0.17, 0.07, 0.86, [(0.095, 0), (0.100, 0.006), (0.050, 0.095), (0.024, 0.11), (0, 0.112)], M['med_y'], 18, tilt=(0, 0.35, 0), vary=0); B.part = GLOW; B.lathe(x + 0.165, 0.07, 0.864, [(0, 0.012), (0.085, 0.004)], M['lamp'], 16, tilt=(0, 0.35, 0), vary=0); B.part = STATIC
    n = native(B.frame @ Vector((x + 0.2, 0.05, 0))); light(n[0], n[1] - 2, 1.5, '#ffdf9c', 0.9, 0.9, 0.7)
    B.lathe(w / 2 - 0.16, -0.12, 0.51, [(0, 0), (0.045, 0), (0.050, 0.09), (0.042, 0.09), (0, 0.02)], M['pot_w'], 14)
    for k in range(4):
        B.tube([(w / 2 - 0.16, -0.12, 0.53), (w / 2 - 0.16 + 0.05 * math.cos(k * 1.7), -0.12 + 0.05 * math.sin(k * 1.7), 0.67)], 0.007, M[BOTTLES[k]], 5)


def eye_chart(M, nx, ny):
    """The sight test on a stand: rings with a gap, smaller row by row, over a lit panel."""
    B = kit.B; B.at(nx, ny); B.box(0, 0, 0, (0.50, 0.34, 0.035), M['steel_l'], bev=0.012); B.tube([(0, 0.02, 0.03), (0, 0.02, 0.70)], 0.022, M['steel_l'], 8)
    B.box(0, 0, 0.66, (0.62, 0.07, 0.94), M['cab'], bev=0.020, seg=2); B.box(0, -0.037, 0.70, (0.54, 0.008, 0.86), M['paper'], bev=0, vary=0); B.part = STATIC
    z = 1.44
    for row, (r, n) in enumerate(((0.070, 1), (0.052, 2), (0.040, 3), (0.029, 4), (0.021, 5))):
        z -= r + 0.042
        for k in range(n):
            x = (k - (n - 1) / 2) * r * 3.1; g = ((k * 7 + row * 3) % 4) * 90
            B.tube([(x + r * math.cos(math.radians(g + 28 + i * 16.9)), -0.045, z + r * math.sin(math.radians(g + 28 + i * 16.9))) for i in range(19)], r * 0.22, M['ink'], 5, vary=0)
        z -= r + 0.012


def drip(M, x, y, h=1.62, bag='med_y'):
    """A drip stand in the present frame."""
    B = kit.B
    for k in range(4):
        a = TAU * k / 4 + 0.4; B.tube([(x, y, 0.09), (x + math.cos(a) * 0.19, y + math.sin(a) * 0.19, 0.045)], 0.014, M['steel_l'], 6); B.ball(x + math.cos(a) * 0.19, y + math.sin(a) * 0.19, 0.024, 0.024, M['rubber'], 7)
    B.tube([(x, y, 0.08), (x, y, h)], 0.014, M['steel_l'], 8); B.tube([(x - 0.11, y, h - 0.05), (x - 0.11, y, h), (x + 0.11, y, h), (x + 0.11, y, h - 0.05)], 0.010, M['steel_l'], 6)
    B.box(x - 0.11, y, h - 0.33, (0.13, 0.045, 0.25), M['glass'], bev=0.020, seg=2); B.box(x - 0.11, y, h - 0.33, (0.125, 0.048, 0.14), M[bag], bev=0.018, seg=2); B.box(x - 0.11, y - 0.026, h - 0.22, (0.075, 0.004, 0.08), M['paper'], bev=0, vary=0)
    B.tube([(x - 0.11, y, h - 0.33), (x - 0.12, y - 0.02, h - 0.62), (x - 0.02, y - 0.06, h - 0.86), (x + 0.12, y - 0.12, h - 0.98)], 0.007, M['glass'], 5)


def monitor(M, nx, ny, rot=0.0, h=0.92, w=0.52):
    """A heart monitor on a trolley."""
    B = kit.B; B.at(nx, ny, rot)
    for x in (-0.17, 0.17):
        for y in (-0.14, 0.14):
            B.ball(x, y, 0.032, 0.032, M['rubber'], 8)
    B.box(0, 0, 0.06, (0.44, 0.36, 0.035), M['steel_l'], bev=0.012); B.box(0, 0.08, 0.09, (0.07, 0.07, h - 0.09), M['steel_l'], bev=0.014); B.box(0, 0, 0.36, (0.38, 0.30, 0.18), M['cab'], bev=0.018); B.box(0, -0.152, 0.39, (0.32, 0.010, 0.05), M['mint_d'], bev=0.003)
    B.box(0, 0.0, h, (w, 0.15, 0.40), M['cab'], bev=0.035, seg=2); B.box(0, -0.077, h + 0.045, (w - 0.09, 0.010, 0.30), M['scr_d'], bev=0.006, vary=0)
    B.part = GLOW; y = -0.085
    pts = [(-0.20, 0), (-0.13, 0), (-0.105, 0.018), (-0.08, 0), (-0.06, -0.02), (-0.035, 0.105), (-0.01, -0.05), (0.01, 0), (0.05, 0.025), (0.09, 0), (0.20, 0)]
    B.tube([(px * w / 0.52, y, h + 0.225 + pz * 0.8) for px, pz in pts], 0.0070, M['line_g'], 5, vary=0)
    B.tube([(w * (-0.38 + 0.043 * i), y, h + 0.110 + 0.022 * math.sin(i * 1.05)) for i in range(16)], 0.0055, M['line_c'], 5, vary=0); B.box(w * 0.36, y, h + 0.085, (0.035, 0.004, 0.05), M['line_y'], bev=0, vary=0)
    B.part = STATIC
    for k in range(3):
        B.ball(-0.12 + k * 0.12, -0.080, h + 0.022, 0.013, M[('med_g', 'med_y', 'med_r')[k]], 7)
    q = native(B.frame @ Vector((0, -0.2, 0))); light(q[0], q[1], 1.1, '#8dffc0', 0.6, h + 0.2, 0.5)


def basket(M, nx, ny, r=0.62, prop='basket', cloth='mint'):
    """A padded nest for a partner that waits: a fat stitched rim round a soft cushion that gives."""
    B = kit.B; B.at(nx, ny); q = r * 0.80
    B.lathe(0, 0, 0, [(0, 0), (r * 0.96, 0), (r * 0.98, 0.03), (0, 0.04)], M['oak_d'], 36)
    n = 14
    for k in range(n):                                                          # the rim is sewn in fat sections, open at the front
        a0 = -math.pi / 2 + 0.52 + (TAU - 1.04) * k / n; a1 = -math.pi / 2 + 0.52 + (TAU - 1.04) * (k + 1) / n
        taper([(math.cos(a0 + (a1 - a0) * u) * q, math.sin(a0 + (a1 - a0) * u) * q, 0.125) for u in (0.0, 0.18, 0.5, 0.82, 1.0)], [0.082, 0.112, 0.122, 0.112, 0.082], M[cloth if k % 2 else cloth + '_d'], 12)
    for a in (-math.pi / 2 + 0.52, -math.pi / 2 - 0.52):
        B.ball(math.cos(a) * q, math.sin(a) * q, 0.115, 0.098, M[cloth], 14)
    kit.move(prop, 'bed', B.frame @ Vector((0, 0, 0.05)))
    B.lathe(0, 0, 0.035, [(0, 0), (q * 0.92, 0), (q * 0.97, 0.035), (q * 0.84, 0.088), (q * 0.45, 0.100), (0, 0.092)], M['pillow'], 36)
    for k in range(5):
        a = TAU * k / 5 + 0.3; B.ball(math.cos(a) * q * 0.45, math.sin(a) * q * 0.45, 0.135, 0.026, M[cloth], 8, scale=(1, 1, 0.45))
    B.ball(0, 0, 0.128, 0.026, M[cloth], 8, scale=(1, 1, 0.45)); kit.rest()
