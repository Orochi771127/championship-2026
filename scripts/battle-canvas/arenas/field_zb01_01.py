"""The name tree, greenwood practice court. Original full-frame producer.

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
    y = (y.astype('f') - C.OY - 608)
    def noise(n):
        a = rng.normal(size=(h // n, w // n)).astype('f')
        return np.asarray(Image.fromarray(a).resize((w, h), Image.Resampling.BICUBIC))
    # A broad, broken annulus of trampled grass, not painted lines. The
    # change in the sward follows the four collision edges, even in the wings.
    n = .62*noise(87) + .33*noise(32) + .19*noise(9)
    verge = np.clip((np.maximum(abs(x)-800, abs(y)-416) + 54 + n*27)/100, 0, 1)
    distance = np.hypot(x, y/.79) + n*30
    worn = .78*np.exp(-((distance-349)/92)**2) + .37*np.exp(-(distance/190)**2)
    worn = np.clip(worn + n*.14 + .08*noise(13) - .25*verge, 0, 1)
    sun = np.clip(.44 + .47*noise(288) + .13*noise(103), 0, 1)
    value = n*5 + noise(3)*1.9 + (sun-.5)*28
    img = Image.fromarray(np.stack([np.clip(c + value + verge*e + worn*d, 0, 255)
        for c, e, d in [(96, -24, 75), (139, -11, -10), (79, 10, 3)]], axis=-1).astype('uint8'))
    ink = ImageDraw.Draw(img, 'RGBA')
    rand = random.Random(6)
    for _ in range(5100):
        px, py = rand.randrange(w), rand.randrange(h)
        if rand.random() < worn[py,px]*.92:
            ink.rectangle((px,py,px+rand.randint(4,18),py+2),(253,214,128,47))
            continue
        tint = rand.choice([(207,223,95,63), (48,100,67,60), (249,222,118,58)])
        ink.rectangle((px-6,py,px+9,py+3),(32,76,53,45))
        for dx in (-5,0,6):
            size = rand.randint(3,9)
            ink.rectangle((px+dx,py-size,px+dx+3,py),tint)
            ink.rectangle((px+dx+dx//2,py-size-2,px+dx+dx//2+3,py-size+1),tint)
        flower = rand.random()
        if flower < .025:
            ink.rectangle((px-3,py-10,px+5,py-6),(247,236,168,195))
            ink.rectangle((px,py-12,px+2,py-4),(255,247,191,217))
        elif flower < .06:
            ink.polygon([(px,py),(px+6,py-7),(px+16,py-6),(px+10,py)],(224,162,58,144))
    img.save(work / 'ground.png')
    img.resize((w//2, h//2)).save(work / 'ground-view.jpg', quality=88)


def build(k):
    if k.scene.cycles.device != 'GPU':
        raise RuntimeError('OptiX required')
    k.scene.cycles.use_auto_tile = True
    k.scene.cycles.tile_size = 512
    print('OPTIX_TILES', k.scene.cycles.tile_size)
    rand = random.Random(145)
    bark = k.ramp('chestnut', (68,39,37), (142,83,43), mottle=.18, scale=5)
    cedar = k.ramp('cedar', (108,59,34), (209,145,73), mottle=.16)
    maple = k.matte('maple', (229,178,104), .12)
    cord = k.matte('hemp', (118,79,42), .14)
    foliage = [k.ramp('distant leaf'+str(i), a, b, mottle=.12, scale=3, grain=.06)
               for i,(a,b) in enumerate([((39,76,72),(90,133,91)),
                                         ((34,68,67),(76,118,85)),
                                         ((51,84,63),(108,148,74))])]
    # The canopy stops well north of the play space, including at either end.
    for i,x in enumerate(range(-875,2580,59)):
        y = -19 + rand.randrange(-13,14)
        k.pole('distant trunk', [(x,y,0),(x+5,y,1.7)], .14, bark)
        for j in range(3):
            k.lump('crown', x+rand.randrange(-28,29), y-j*52-34, 69, 47, 1.0+rand.random(),
                   foliage[(i+j)%3], seed=i+j, jag=.21, z0=.65)
    # Twisted buttresses and a shallow hollow around a small, unmarked plaque.
    x, y = 432, 101
    for i in range(12):
        a = math.tau*i/12
        path = []
        for j in range(13):
            t = j/12
            r = 46 + 55*t*t + 12*math.sin(t*math.pi)
            theta = a + t*t*.98
            path.append((x+r*math.cos(theta),y+.71*r*math.sin(theta),1.16*(1-t)**2+.09))
        k.pole('curl',path,.24+.06*(i%2),bark if i%3 else cedar,.13)
    k.pole('hollow',[(x,y,.04),(x,y,.65)],.69,bark)
    for j in range(3):
        ring = []
        for i in range(33):
            a = math.tau*i/32
            r = 53-7*j + 4*math.sin(a*5+j)
            ring.append((x+r*math.cos(a),y+.78*r*math.sin(a),.74+.16*j+.11*math.sin(a*3)))
        k.pole('rim',ring,.115,cedar if j==1 else bark)
    k.pole('stake',[(x,y,.54),(x-14,y,2.04)],.066,cedar)
    k.box('little sign',x-11,y-1.44*C.LIFT,57,9,1.44,2.12,maple,cedar)
    for side in (-1,1):
        k.pole('peg',[(x-11+side*21,y,1.78),(x-11+side*21,y+6,1.78)],.038,bark)
    # Two catenaries. Small differences in drop and timber keep each tag separate.
    for i in range(3):
        px = 556+i*157
        k.pole('post',[(px,95,0),(px,95,2.34)],.139,cedar)
        k.pole('cap',[(px,95,2.34),(px,95,2.4)],.146,maple)
        if not i:
            continue
        def height(u):
            return 2.13 - 1.7*u*(1-u)
        k.pole('string',[(px-157*j/20,95,height(j/20)) for j in range(21)],.031,cord)
        for j in range(1,6):
            u = j/6
            tx = px-157*u
            top = height(u)-rand.uniform(.12,.32)
            k.pole('loop',[(tx,95,height(u)),(tx,95,top-.07)],.024,cord)
            k.box('name tag',tx,95-(top-.69)*C.LIFT,17,5,top-.69,top,maple if j%3 else cedar)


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

