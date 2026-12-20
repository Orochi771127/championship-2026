"""The sandstone final. Wind-scoured court and empty bleachers at dusk.
blender -b --factory-startup --python-exit-code 1 --python scripts/battle-canvas/arenas/field_zb05_01.py -- WORK
python -B scripts/battle-canvas/arenas/field_zb05_01.py WORK join
"""
import random
import sys
from math import cos, sin, tau, hypot, exp
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import canvaslib as C
from arenas.field_zb01_01 import Batch

FIELD_ID = 'field_zb05_01'
X, Y = 832, 629
RX, RY = 1152/1.25, 736/1.25


def mix(a, b, t):
    t = max(0, min(1, t))
    return tuple(x+(y-x)*t for x,y in zip(a,b))


def plateau(x, y):
    r = hypot((x-X)/RX,(y-Y)/RY)
    folds = sin(y*.035+.65*cos(.009*x))+.46*sin(.021*x+y*.047)
    ripples = sin(.11*y+sin(x*.014)*2+.012*x)+.44*cos(.22*y+.031*x)
    if y < -209:
        # Layers of distant mesas seen through blowing ochre.
        color = mix((208,101,78),(255,203,126),(y+578)/225+.045*folds)
        for i in range(3):
            top = -385+50*i+40*sin(x*.0045+5*i)+23*cos(.014*x+i)+9*folds
            if y>top:
                color = mix([(214,124,77),(169,83,64),(116,56,56)][i],(255,173,92),.004*(y-top))
        return -31,color
    shade = .4+.12*folds+.085*ripples+.08*cos(x*.007-y*.009)
    dune = mix((127,58,45),(222,139,69),shade)
    dune = mix(dune,(94,44,46),.55*exp(-((r-1.08)*14)**2))
    sand = mix((156,92,63),(199,144,87),.48+.1*folds+.033*ripples-.16*(y-Y)/RY)
    # A broad band of pale sand is left uncovered by the last barrage.
    sand = mix(sand,(232,173,92),.93*(r-.851)*17)
    sand = mix(sand,(173,95,54),(r-.98)*32)
    edge = r+.003*folds+.003*ripples
    return -2-29*max(0,min(1,(edge-1.013)*22)),mix(sand,dune,(edge-1.01)*34)


def build(k):
    from kit import world, lin, LIGHT_FLAT
    rng = random.Random(20261221)
    u, pick = rng.uniform, rng.choice
    b = Batch(k)
    scene = k.scene
    if scene.cycles.device != 'GPU':
        raise RuntimeError('OptiX required')
    scene.render.film_transparent = False
    scene.cycles.use_auto_tile = True
    scene.cycles.tile_size = 512
    scene.cycles.max_bounces = 2
    scene.cycles.adaptive_threshold = .035
    print('OPTIX_TILES', scene.cycles.tile_size)

    mat = k.matte('Fine sand', (96,79,83), .18, 4.7, .09)
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    attr = nodes.new('ShaderNodeVertexColor')
    attr.layer_name = 'Depth'
    base = next(n for n in nodes if n.bl_idname == 'ShaderNodeRGB')
    for link in list(base.outputs[0].links):
        links.new(attr.outputs[0], link.to_socket)
    verts, faces, colours = [], [], []
    stride = 437
    for j in range(285):
        for i in range(stride):
            x, y = C.X0+(i-2)*8, C.Y0+(j-2)*8
            z, rgb = plateau(x, y)
            n = len(verts)
            verts.append(world(x/4,y/4,z/64))
            colours.extend([*(v/f for v,f in zip(lin(rgb),LIGHT_FLAT)), 1])
            if i and j:
                faces.append((n-stride-1,n-stride,n,n-1))
    bank = k.mesh('Court and badlands',verts,faces,mat,smooth=True)
    depth = bank.data.color_attributes.new(name='Depth',type='FLOAT_COLOR',domain='POINT')
    depth.data.foreach_set('color',colours)

    def oval(x,y,z,rx,ry,steps=9,rough=.08):
        return [(x+rx*cos(a)*r,y+ry*sin(a)*r,z) for i in range(steps)
                for a,r in [(i*tau/steps,u(1-rough,1+rough))]]

    deep,clay,copper,ochre,steel,slate,brass,gold,glint = [
        k.matte('Sandstone and hammered metal %d'%i,c,.085,3,.065) for i,c in enumerate([
            (72,37,40),(124,54,42),(169,81,49),(214,125,67),
            (75,44,51),(126,68,56),(168,99,37),(239,165,52),(255,215,113)])]
    amber = k.glow('Aisle lights',(255,163,58),1.23)
    lamp = k.glow('Footlights',(255,224,147),1.36)

    # No spectators, only long ranks of empty seats and paired aisle lights.
    for j in range(-7,8):
        x = X+228*j
        y = -191+abs(j)**2*1.15
        for i in range(5):
            t,z = y+i*18,31-11*i
            for left,right,colour in [(-108,-11,slate),(11,108,slate),(-10,10,steel)]:
                b.sheet([(x+left,t,z),(x+right,t,z),(x+right,t+18,z),(x+left,t+18,z)],colour)
                b.sheet([(x+left,t+18,z),(x+right,t+18,z),(x+right,t+18,z-12),(x+left,t+18,z-12)],deep)
            for side in (-1,1):
                for n in range(6):
                    xx=x+side*(21+15*n)
                    b.sheet([(xx-6,t+4,z+2),(xx+6,t+4,z+2),(xx+6,t+12,z+2),(xx-6,t+12,z+2)],steel)
                b.sheet(oval(x+side*7,t+13,z+2,3,3,7,0),amber)
        for h in (-91,-73,73,91):
            b.sheet(oval(x+h,y+4,34,7,5,9,0),lamp)
    b.flush('Silent grandstand')

    # Low stepped sandstone shelves. Keep their tops below the sightline.
    for i in range(720):
        a=u(0,tau)
        size=u(12,84)
        r=u(1.058,1.14 if i<130 else 2.3)+size/700
        x,y=X+RX*r*cos(a),Y+RY*r*sin(a)
        if y< -78: continue
        base=oval(x,y,-36,size,size*u(.3,.75),rng.randrange(6,10),.23)
        z=u(-19,4)
        rows=[[(x+(v-x)*f,y+(w-y)*f,h) for v,w,_ in base]
              for f,h in [(1,-37),(.97,z-12),(.99,z-9),(.93,z-6),(.84,z)]]
        b.rings(rows,lambda l,i: [deep,copper,clay,copper][l],pick([copper,ochre,ochre]))
    b.flush('Weathered redbeds')

    # A half-buried segmented gold torc. The breaks reveal the sand below.
    def lip(a,r,z):
        return X+RX*r*cos(a),Y+RY*r*sin(a),z
    for i in range(64):
        a=i*tau/64
        for j in range(9):
            t=a+j*tau/640
            h=3+6*sin(8*t)+2.5*cos(21*t)
            for lo,hi,z,c in [(1,1.005,0,deep),(1.005,1.012,1,glint),
                              (1.012,1.026,0,gold),(1.026,1.033,-3,brass),(1.033,1.039,-5,clay)]:
                b.sheet([lip(t,lo,h+z),lip(t+.01,lo,h+z),lip(t+.01,hi,h+z),lip(t,hi,h+z)],c)
    b.flush('Buried crown')
    dust=[k.matte('Wind drift %d'%i,c,.05,3,.06) for i,c in enumerate([
        (191,127,80),(161,99,64),(203,142,83),(228,162,87)])]
    for i in range(1180):
        a,r=u(0,tau),u(.02,1)**.5
        x,y=X+r*RX*cos(a),Y+r*RY*sin(a)
        if r<.8 and i%3: continue
        b.sheet(oval(x,y,0,u(1,7),u(.6,2),5,.33),pick(dust[:2] if r<.86 else dust[2:]))
    for i in range(75):
        a,r=u(0,tau),u(.4,1)
        x,y=X+r*RX*cos(a),Y+r*RY*sin(a)
        for j in range(rng.randrange(3,12)):
            t=.19*cos(x*.01)+.11
            xx,yy=x+9,y+8*t
            if hypot((xx-X)/RX,(yy-Y)/RY)>.985: break
            b.sheet([(x,y,0),(xx,yy,0),(xx,yy+1.5,0),(x,y+1.5,0)],dust[0 if r<.86 else 3])
            x,y=xx,yy
    b.flush('Wind scour').visible_shadow=False


def render(work):
    from kit import Kit
    k = Kit(work,48)
    build(k)
    k.save(work/'master-canvas.blend')
    k.render(work/'field.png')


def join(work):
    import json
    import shutil
    from PIL import Image
    import joinlib as J
    out = C.ROOT / C.OUT_ROOT / FIELD_ID
    base = C.ROOT / 'assets/production/battle/original-opus-v1/fields' / FIELD_ID
    base.mkdir(parents=True, exist_ok=True)
    out.mkdir(parents=True, exist_ok=True)
    full = Image.open(work/'field.png')
    if full.size != (C.CANVAS_W, C.CANVAS_H) or full.getchannel('A').getextrema()[0] != 255:
        raise ValueError('incomplete canvas')
    full = full.convert('RGB')
    frame = out/'frame-00.webp'
    for q in (84, 78, 72, 66, 60, 54, 48, 42):
        full.save(frame, quality=q, method=6)
        if frame.stat().st_size <= 690000:
            break
    if frame.stat().st_size > 700000:
        raise ValueError('oversize canvas')
    centre = base/'frame-00.webp'
    Image.open(frame).crop((C.OX, C.OY, C.OX+C.BASE_W, C.OY+C.BASE_H)).save(centre, quality=92, method=6)
    blend = out/'master-canvas.blend'
    shutil.copyfile(work/blend.name, blend)
    info = dict(fieldId=FIELD_ID, canvasWorldPx=full.size, playOffsetWorldPx=[C.OX, C.OY],
                texelWorldPx=1.25, summitTexel=[C.OX+X, C.OY+Y], worldScale=4, camera=dict(elevationDegrees=52, nativePixelsPerUnit=16, centreNative=[208, 136]),
                frame=dict(src=frame.name, sha256=J.sha(frame), bytes=frame.stat().st_size, quality=q),
                centreCropSha256=J.sha(centre), sourceBlend=blend.relative_to(C.ROOT).as_posix(),
                sourceBlendSha256=J.sha(blend), producersLfSha256={f:J.sha_text(C.ROOT/'scripts/battle-canvas'/f)
                    for f in ('arenas/'+FIELD_ID+'.py', 'arenas/field_zb01_01.py', 'make.py', 'kit.py', 'canvaslib.py', 'props_blender.py', 'joinlib.py')},
                rightsStatus='PROJECT_ORIGINAL', romDerivedPixels=False, status='LOCAL_REVIEW')
    (out/'canvas.json').write_bytes((json.dumps(info, indent=2)+'\n').encode())
    print(info['frame'])


if __name__ == '__main__':
    if '--' in sys.argv:
        render(Path(sys.argv[sys.argv.index('--')+1]))
    elif sys.argv[2] == 'join':
        join(Path(sys.argv[1]))