"""Pieces shared by the factory, the power plant and the gas works."""
from ranch_cage_parts import *
import ranch_cage_kit as kit

IND = dict(plate_g='#454d52', slab_a=('#a79f90', 'speckle', '#bdb6a7', 8, 0.07), slab_b=('#9b9384', 'speckle', '#b2aa9b', 8, 0.07), haz_y='#e9b233', haz_k='#2b2f35', body=('#2f8088', 'plain'), body_d=('#25666f', 'plain'), body_l=('#55a5a8', 'plain'),
           yel=('#e8ae2e', 'plain'), yel_d=('#c78e1e', 'plain'), arm=('#ee8237', 'plain'), arm_d=('#cc6524', 'plain'), shell=('#eceae1', 'plain'), shell_d=('#cbcac2', 'plain'), rub=('#30353c', 'leather', None, 7), dk=('#3b444e', 'metal', None, 7), dkk='#23292f', copper=('#c9784a', 'metal', None, 7),
           card=('#cf9b62', 'speckle', '#b98550', 9, 0.05), card_d=('#b98550', 'speckle', '#a37243', 9, 0.05), tape='#eadfbd', pal=('#c89c63', 'wood', None, 5), pal_d=('#a97f4c', 'wood', None, 5), dial='#f7f3e6', ink='#22303a', btn='#d9423a', bin_b='#3f78c4', bin_g='#4fa56b', bin_r='#d8564c', bin_y='#e8ae2e')


def slabs(F, M, s=1.5, a='slab_a', b='slab_b', g='plate_g', line='haz_y'):
    grout(F, M[g]); floor_tiles(F, s / 2, (88 / (16 * S52)) * s / 14, offset_outline(-0.9), lambda i, j, x, y: (M[a] if (i + j) % 2 else M[b], None), gap=0.010, bev=0.010)


def hazard(F, M, nx, ny, rot, w, h=0.16, z=0.0535, step=0.17):
    """A yellow and black warning strip on the floor."""
    F.at(nx, ny, rot); F.box(0, 0, z - 0.002, (w, h, 0.003), M['haz_y'], bev=0, vary=0); n = int(w / step / 2)
    for k in range(n):
        x = -w / 2 + (k + 0.25) * w / n; q = h * 0.5
        flat(F, [(x, -q), (x + step * 0.92, -q), (x + step * 0.92 + h, q), (x + h, q)] if x + step + h < w / 2 else [(x, -q), (min(w / 2, x + step), -q), (w / 2, q), (min(w / 2, x + h), q)], z + 0.0016, M['haz_k'])
    F.frame = Matrix.Identity(4)


def band_box(M, x, y, z, w, d, h=0.09, n=9):
    """Warning paint round the front of a machine's foot."""
    B = kit.B
    for k in range(n):
        B.box(x - w / 2 + (k + 0.5) * w / n, y - d / 2 - 0.004, z, (w / n, 0.010, h), M['haz_y' if k % 2 else 'haz_k'], bev=0, vary=0)


def carton(M, x, y, z, w, d, h, rot=0.0, mark=0):
    B = kit.B; f = B.frame.copy(); B.frame = f @ Matrix.Translation((x, y, z)) @ Matrix.Rotation(rot, 4, 'Z')
    B.box(0, 0, 0, (w, d, h), M['card'], bev=0.012); B.box(0, 0, h - 0.002, (w * 0.18, d + 0.004, 0.006), M['tape'], bev=0, vary=0); B.box(0, -d / 2 - 0.002, h * 0.62, (w * 0.18, 0.005, h * 0.38), M['tape'], bev=0, vary=0)
    B.box(0, 0, h + 0.0035, (0.006, d, 0.002), M['card_d'], bev=0, vary=0); B.box(w * 0.26, -d / 2 - 0.003, h * 0.16, (w * 0.28, 0.004, h * 0.26), M['dial'], bev=0, vary=0)
    for k in range(3):
        B.box(w * 0.26, -d / 2 - 0.0055, h * (0.20 + 0.06 * k), (w * (0.20 - 0.05 * (k % 2)), 0.003, h * 0.025), M['ink'], bev=0, vary=0)
    B.frame = f


def pallet(M, x, y, z=0.0, w=1.0, d=0.80):
    B = kit.B
    for k in range(3):
        B.box(x, y + (k - 1) * (d / 2 - 0.05), z, (w, 0.09, 0.075), M['pal_d'], bev=0.008)
    for k in range(6):
        B.box(x + (k - 2.5) * w / 6, y, z + 0.075, (w / 6 - 0.022, d, 0.028), M['pal' if k % 2 else 'pal_d'], bev=0.006)
    return z + 0.103


def dial(M, x, y, z, r=0.12, a=40, prop=None):
    """A round gauge facing the player; its needle can be a moving part."""
    B = kit.B; B.lathe(x, y, z, [(r * 1.16, 0), (r * 1.16, 0.045), (r, 0.052), (0, 0.052)][::1], M['dk'], 24, tilt=(math.pi / 2, 0, 0), vary=0); B.lathe(x, y - 0.053, z, [(r * 0.98, 0), (0, 0.001)], M['dial'], 24, tilt=(math.pi / 2, 0, 0), vary=0); B.ring(x, y - 0.050, z, r * 1.06, r * 0.10, M['chrome'], axis='y', seg=24, rseg=6)
    for k in range(9):
        t = math.radians(225 - k * 33.75); B.tube([(x + math.cos(t) * r * 0.70, y - 0.056, z + math.sin(t) * r * 0.70), (x + math.cos(t) * r * 0.88, y - 0.056, z + math.sin(t) * r * 0.88)], r * 0.035, M['btn' if k > 6 else 'ink'], 4, vary=0)
    if prop:
        kit.move(prop, 'needle', B.frame @ Vector((x, y - 0.06, z)), axis='y')
    t = math.radians(a); B.tube([(x - math.cos(t) * r * 0.18, y - 0.061, z - math.sin(t) * r * 0.18), (x + math.cos(t) * r * 0.72, y - 0.061, z + math.sin(t) * r * 0.72)], r * 0.055, M['btn'], 5, vary=0); B.ball(x, y - 0.062, z, r * 0.12, M['ink'], 8)
    if prop:
        kit.rest()


def wheel_valve(M, x, y, z, r=0.17, prop='valve', mat='btn', axis='y', **more):
    B = kit.B; B.tube([(x, y, z), (x, y - 0.16, z)] if axis == 'y' else [(x, y, z - 0.16), (x, y, z)], 0.024, M['chrome'], 8)
    q = (x, y - 0.16, z) if axis == 'y' else (x, y, z); kit.move(prop, 'valve', B.frame @ Vector(q), axis=axis, **more); B.ring(*q, r, 0.026, M[mat], axis=axis, seg=26, rseg=8)
    for k in range(4):
        a = k * math.pi / 2 + 0.4; B.tube([q, (q[0] + math.cos(a) * r, q[1], q[2] + math.sin(a) * r) if axis == 'y' else (q[0] + math.cos(a) * r, q[1] + math.sin(a) * r, q[2])], 0.016, M[mat], 6)
    B.ball(*q, 0.040, M['chrome'], 10); kit.rest()


def flange(M, p, d, r, mat='dk'):
    """A bolted collar on a pipe through p, along d."""
    B = kit.B; p, d = Vector(p), Vector(d).normalized(); B.tube([p - d * 0.030, p + d * 0.030], r, M[mat], 16, vary=0)


def pipe(M, pts, r, mat, collars=(), bend=0.14, band=None, cap=True):
    """A round pipe with soft corners, collars at the given shares of its length."""
    B = kit.B; pts = [Vector(p) for p in pts]; out = [pts[0]]
    for a, b, c in zip(pts, pts[1:], pts[2:]):
        u, v = (a - b), (c - b); k = min(bend, u.length * 0.45, v.length * 0.45); p0, p1 = b + u.normalized() * k, b + v.normalized() * k
        out += [p0 * (1 - t) ** 2 + b * 2 * t * (1 - t) + p1 * t * t for t in (0, 0.25, 0.5, 0.75, 1)]
    out.append(pts[-1]); B.tube(out, r, M[mat], 16)
    L = [0.0]
    for a, b in zip(out, out[1:]):
        L.append(L[-1] + (b - a).length)
    for s in list(collars) + ([0.0, 1.0] if cap else []):
        t = s * L[-1]; i = max(k for k in range(len(out) - 1) if L[k] <= t + 1e-6); d = out[i + 1] - out[i]; q = out[i] + d * ((t - L[i]) / max(1e-6, L[i + 1] - L[i])); flange(M, q, d, r * 1.38, band or 'dk')
    return out


def beacon(M, x, y, z, prop, col='red_l', glass='btn'):
    B = kit.B; B.cyl(x, y, z, 0.085, 0.05, M['dk'], 16, bev=0.01); B.part = GLOW; kit.move(prop, 'beacon', B.frame @ Vector((x, y, z + 0.05))); B.lathe(x, y, z + 0.05, [(0.070, 0), (0.070, 0.09), (0.045, 0.135), (0, 0.145)], M[col], 16, vary=0); kit.rest(); B.part = STATIC


def bolt(b, x, y, s, place, mat, lift=0.0):
    """A lightning flash as a flat mark; place(u, v) -> point."""
    p = [(0.16, 1.0), (-0.52, -0.12), (-0.06, -0.12), (-0.18, -1.0), (0.52, 0.22), (0.06, 0.22), (0.40, 1.0)]
    t = bmesh.new(); f = t.faces.new([t.verts.new(place(x + u * s, y + v * s, lift)) for u, v in p]); f.normal_update(); bmesh.ops.triangulate(t, faces=[f], ngon_method='EAR_CLIP'); t.normal_update(); b.add(t, mat, vary=0)
