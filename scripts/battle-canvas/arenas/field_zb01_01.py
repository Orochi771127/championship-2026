"""Last tape, greenwood practice court. Original full-frame producer.

From scripts/battle-canvas, run python arenas/field_zb01_01.py <work> ground,
make.py --field field_zb01_01 --steps props --work <work> --samples 48,
then python arenas/field_zb01_01.py <work> join. A single scene across the seam,
so the centre comes FROM this render rather than an existing arena.
"""
import math
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import canvaslib as C

FIELD_ID = 'field_zb01_01'


def ground(work):
    import numpy as np
    from PIL import Image, ImageDraw
    rng = np.random.default_rng(145)
    w, h = C.CANVAS_W, C.CANVAS_H
    y, x = np.ogrid[:h, :w]
    x = (x.astype('f') - w / 2)
    y = (y.astype('f') - C.OY - 596)
    def noise(n):
        a = rng.normal(size=(h // n, w // n)).astype('f')
        return np.asarray(Image.fromarray(a).resize((w, h), Image.Resampling.BICUBIC))
    # Deep moss, with an old flattened path and islands of sun through the leaves.
    n = noise(75) * .64 + noise(22) * .3 + noise(7) * .16
    r = ((abs(x) / 724)**4 + (abs(y) / 411)**4)**.25
    edge = np.clip((r - .84 + n * .06) * 5, 0, 1)
    light = np.clip(noise(230) + .5 * n, -1, 1) * (7 + 15 * edge)
    value = n * 7 + noise(2) * 3.5 + light - np.clip((r - 1.15) * 40, 0, 46)
    worn = np.exp(-((r - .89) * 11)**2) + .4 * np.exp(-r**2 * 5)
    img = Image.fromarray(np.stack([np.clip(c + value + edge * e + worn * d, 0, 255)
        for c, e, d in [(58, 23, 39), (100, 30, 14), (74, -26, -7)]], axis=-1).astype('uint8'))
    ink = ImageDraw.Draw(img, 'RGBA')
    cx, cy = w // 2, C.OY + 596
    # Weathered chalk: paired service marks and a broken centre circle.
    for a in range(0, 360, 15):
        ink.arc((cx-204, cy-161, cx+204, cy+161), a, a+13, (241, 232, 154, 44), 5)
    for sign in (-1, 1):
        for i in range(-5, 6):
            px, py = cx + sign * 556, cy + i * 48
            ink.line((px, py, px, py+36), (255, 240, 175, 42), 6)
    rand = random.Random(6)
    for _ in range(21000):
        px, py = rand.randrange(w), rand.randrange(h)
        if r[py, px] < .98 and rand.random() > .055:
            continue
        length = rand.randint(3, 13)
        ink.polygon([(px, py), (px+length, py-4), (px+4, py+2)],
                    rand.choice([(201, 225, 70, 84), (245, 184, 38, 114), (10, 33, 44, 74)]))
    img.save(work / 'ground.png')
    img.resize((w//2, h//2)).save(work / 'ground-view.jpg', quality=88)


def build(k):
    if k.scene.cycles.device != 'GPU':
        raise RuntimeError('OptiX required')
    k.scene.cycles.use_auto_tile = True
    k.scene.cycles.tile_size = 512
    print('OPTIX_TILES', k.scene.cycles.tile_size)
    rand = random.Random(145)
    bark = k.ramp('chestnut', (46, 23, 31), (132, 77, 35), mottle=.18, scale=5)
    wood = k.ramp('cedar', (77, 38, 22), (200, 130, 54), mottle=.15)
    iron = k.matte('old radio', (27, 47, 56), .15)
    teal = k.matte('patina', (33, 134, 115), .14)
    gold = k.matte('brass', (255, 181, 55), .1)
    lamp = k.glow('on air', (255, 212, 62), 2)
    rock = k.ramp('lichen', (43, 55, 60), (139, 158, 100))
    leaves = [k.ramp('leaf'+str(i), a, b, mottle=.24, scale=3, grain=.05)
              for i, (a, b) in enumerate([((12, 51, 55), (51, 144, 79)),
                                          ((18, 63, 51), (130, 185, 43)),
                                          ((45, 78, 34), (214, 204, 57))])]
    for side in (-1, 1):
        # Cable runs behind the door. A loose end coils around the western mast.
        x = 832 + side * 654
        for z in (3.55, 3.76):
            k.pole('wire', [(x-side*1308*t/32, 127, z-1.36*math.sin(math.pi*t/32)) for t in range(33)],
                   .032, iron)
        k.box('station', x, 156, 87, 64, 0, .82, iron, teal)
        k.pole('mast', [(x, 156, .55), (x, 142, 4.2)], .18, wood)
        for z in (1.2, 2.5, 3.7):
            k.pole('band', [(x, 149, z), (x, 149, z+.15)], .21, gold)
        k.box('pilot', x, 193-.42*C.LIFT, 50, 7, .42, .57, lamp)
        # Two flared, angled public-address horns, with recessed dark throats.
        for sign in (-1, 1):
            dx = sign * 69
            k.pole('horn', [(x, 146, 3), (x+dx, 187, 3.15)], .22, teal, 3.5)
            for d, radius, mat in [(1, .81, gold), (1.08, .67, iron), (1.13, .23, teal)]:
                k.pole('mouth', [(x+dx*d, 146+41*d, 3.15), (x+dx*(d+.07), 149+41*d, 3.16)], radius, mat)
        k.fence('rail', [(x-side*58, 142), (832+side*138, 142)], wood, post=104)
        k.fence('rail', [(x+side*30, 180), (x+side*112, 256), (x+side*112, 937), (x, 1044)], bark)
    # The old gate, one leaf ajar, with a narrow shaft of light behind the latch.
    for x in (694, 970):
        k.box('pier', x, 145, 58, 66, 0, 3.75, rock, teal)
        k.box('cap', x, 145-3.75*C.LIFT, 79, 77, 3.75, 3.98, teal, gold)
    k.box('lintel', 832, 135-3.38*C.LIFT, 383, 62, 3.38, 3.7, bark, teal)
    k.box('passage', 832, 108, 226, 18, 0, 3.4, iron)
    k.box('light', 856, 120, 34, 10, 0, 3.4, lamp)
    for i in range(10):
        x, y = (733+i*22, 158) if i < 5 else (941-(i-5)*14, 158+(i-5)*17)
        k.box('plank', x, y, 21, 19, 0, 3.2, wood if i%2 else bark)
        for z in (.56, 2.58):
            k.box('strap', x, y+10-z*C.LIFT, 22, 8, z, z+.18, teal)
        if i in (4, 9):
            k.lump('handle', x, y+11, 9, 8, .22, gold, z0=1.5)
    # Buttress roots curl along the banks. The entire inner court stays clear.
    for i, (x, y) in enumerate(C.scatter('forest', 75, (-224, -194, 1870, 1360), 222)
                               + [(0, 510), (1664, 675), (406, 26), (1244, 23), (218, 1250), (1302, 1255)]):
        size = rand.uniform(.62, 1.06)
        if 0 <= x <= 1664 and y < 950:
            size = .76
        k.pole('bole', [(x, y, 0), (x+18, y, 2.7), (x-35, y, 5.3)], 1.26*size, bark, .45)
        for j in range(5):
            a = 1.257*j + i
            path = [(x+math.cos(a+.21*math.sin(t))*t*46, y+math.sin(a)*t*33, z)
                    for t, z in enumerate([1.8, .86, .48, .28, .15, 0])]
            k.pole('root', path, .61*size, bark, .04)
            k.lump('crown', x+math.cos(a)*82, y+math.sin(a)*55, 119*size, 91*size,
                   2.1*size, leaves[(i+j)%2], seed=i+j, jag=.23, z0=4.75+rand.random())
    for side in (-1,1):
        for i in range(5):
            x = 832+side*(881+i*23)
            y = 445+side*76+i*101
            k.pole('exposed root', [(x,y,.85),(x-side*135,y+25,.74),(x-side*185,y-12,.46),
                                   (832+side*703,y+85,.32),(832+side*671,y+170,0)], .54, bark, .04)
    for i, (x, y) in enumerate(C.scatter('hedge', 260, (143, 202, 1521, 1020), 83)):
        r = rand.randint(31, 76)
        if -75 < x < 1740 and -40 < y < 225:
            continue
        k.lump('bank', x, y, r, r*.8, r/54, rock if i%4 == 0 else leaves[i%3], seed=i)


def join(work):
    import json
    import numpy as np
    from PIL import Image
    import joinlib as J
    out = C.ROOT / C.OUT_ROOT / FIELD_ID
    base = C.ROOT / 'assets/production/battle/original-opus-v1/fields' / FIELD_ID
    base.mkdir(parents=True, exist_ok=True)
    rgb, _ = J.lay_props(np.asarray(Image.open(work/'ground.png'), dtype='f'),
                         np.asarray(Image.open(work/'props.png').convert('RGBA')))
    full = Image.fromarray(np.clip(rgb+.5, 0, 255).astype('uint8'))
    full.save(work/'canvas.png')
    frame = out/'frame-00.webp'
    for q in (90, 86, 82, 78, 74, 70, 66):
        full.save(frame, quality=q, method=6)
        if frame.stat().st_size <= 510000:
            break
    centre = base/'frame-00.webp'
    Image.open(frame).crop((C.OX, C.OY, C.OX+C.BASE_W, C.OY+C.BASE_H)).save(centre, quality=92, method=6)
    blend = out/'master-canvas.blend'
    info = dict(fieldId=FIELD_ID, canvasWorldPx=full.size, playOffsetWorldPx=[C.OX, C.OY],
                worldScale=4, camera=dict(elevationDegrees=52, nativePixelsPerUnit=16, centreNative=[208, 136]),
                frame=dict(src=frame.name, sha256=J.sha(frame), bytes=frame.stat().st_size, quality=q),
                centreCropSha256=J.sha(centre), sourceBlend=blend.relative_to(C.ROOT).as_posix(),
                sourceBlendSha256=J.sha(blend), producersLfSha256={f:J.sha_text(C.ROOT/'scripts/battle-canvas'/f)
                    for f in ('arenas/'+FIELD_ID+'.py', 'make.py', 'kit.py', 'canvaslib.py', 'props_blender.py', 'joinlib.py')},
                rightsStatus='PROJECT_ORIGINAL', romDerivedPixels=False, status='LOCAL_REVIEW')
    (out/'canvas.json').write_bytes((json.dumps(info, indent=2)+'\n').encode())
    print(info['frame'])


if __name__ == '__main__':
    directory = Path(sys.argv[1])
    directory.mkdir(parents=True, exist_ok=True)
    {'ground': ground, 'join': join}[sys.argv[2]](directory)

