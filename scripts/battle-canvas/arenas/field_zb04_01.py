"""The empty polar qualifier. A single Cycles shot in overcast daylight.
blender -b --factory-startup --python-exit-code 1 --python scripts/battle-canvas/arenas/field_zb04_01.py -- WORK
python -B scripts/battle-canvas/arenas/field_zb04_01.py WORK join
"""
import random
import sys
from math import cos, sin, tau, hypot, exp
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import canvaslib as C
from arenas.field_zb01_01 import Batch

FIELD_ID = 'field_zb04_01'
X, Y = 832, 629
RX, RY = 1152/1.25, 736/1.25


def mix(a, b, t):
    t = max(0, min(1, t))
    return tuple(x+(y-x)*t for x,y in zip(a,b))


def plateau(x, y):
    r = hypot((x-X)/RX,(y-Y)/RY)
    swell = sin(y*.078+.7*cos(x*.021))+.45*sin(y*.19+x*.031)+.21*cos(x*.078+y*.31)
    cloud = sin(y*.018+x*.002)+.4*cos(x*.013-y*.022)+.2*sin(y*.042+x*.027)
    if y < -246:
        haze = mix((116,149,174),(207,223,227),.51+.14*cloud+.002*(y+480))
        for i in range(3):
            top = -413+i*53+32*sin(x*.005+i*5)+13*cos(x*.019+i)+6*cloud
            if y>top:
                haze = mix([(171,197,211),(128,158,185),(86,116,144)][i],(194,214,221),.008*(y-top))
        return -34,haze
    sea = mix((14,37,66),(64,116,137),.32+.12*swell+.058*cloud+.11*cos(x*.017+y*.009))
    grain = sin(x*.012+y*.019)+.57*cos(x*.032-y*.008)+.15*sin(x*.135+y*.081)
    snow = mix((90,121,147),(149,178,191),.46+.107*grain+.065*cloud)
    # Clear, turquoise shelves correspond to the court boundary and safe track.
    snow = mix(snow,(103,201,213),(r-.84)*7.3)
    edge = r+.008*grain+.006*sin(.052*x)+.005*cos(.08*y)
    snow = mix(snow,(171,216,223),(edge-.993)*18)
    snow = mix(snow,(36,115,152),(edge-1.039)*50)
    return -2-32*max(0,min(1,(edge-1.039)*31)),mix(snow,sea,(edge-1.067)*35)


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

    mat = k.matte('Glacial silt', (96,79,83), .18, 4.7, .09)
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
    bank = k.mesh('Sea and pack ice',verts,faces,mat,smooth=True)
    depth = bank.data.color_attributes.new(name='Depth',type='FLOAT_COLOR',domain='POINT')
    depth.data.foreach_set('color',colours)

    def oval(x,y,z,rx,ry,steps=9,rough=.08):
        return [(x+rx*cos(a)*r,y+ry*sin(a)*r,z) for i in range(steps)
                for a,r in [(i*tau/steps,u(1-rough,1+rough))]]

    deep,blue,cyan,frost,steel,slate,glass,track,silver = [
        k.matte('Ice and steel %d'%i,c,.08,3,.06) for i,c in enumerate([
            (21,55,85),(39,103,140),(82,159,179),(164,202,213),
            (41,66,97),(74,100,128),(107,146,172),(111,145,165),(133,163,181)])]
    amber = k.glow('Unattended bleacher lights',(255,191,97),1.15)
    lamp = k.glow('Cold beacons',(151,224,235),1.07)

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

    # Striated low floes with bevelled rims and dark submerged shelves.
    for i in range(630):
        x,y=u(-990,2640),u(-160,1730)
        r=hypot((x-X)/RX,(y-Y)/RY)
        size=u(12,89)
        if r<1.08+size/610 or y< -83: continue
        z=u(-22,3)
        base=oval(x,y,-39,size,size*u(.32,.8),rng.randrange(6,10),.25)
        rows=[[(x+(a-x)*f,y+(c-y)*f,h) for a,c,_ in base]
              for f,h in [(1,-39),(.96,z-8),(.82,z)]]
        b.rings(rows,lambda l,i: [blue,cyan][l],pick([silver,glass,frost]))
    b.flush('Low drift ice')
    for i in range(2650):
        x,y=u(-906,2590),u(-235,1680)
        if hypot((x-X)/RX,(y-Y)/RY)>1.105:
            b.sheet(oval(x,y,-31,u(4,29),u(.5,2.8),5,.42),pick([blue,deep,cyan]))
    b.flush('Sea ripples').visible_shadow=False

    # Scoring from blades in the ice and shallow veins inside the lip.
    for i in range(140):
        a,r=u(0,tau),u(.14,1)
        x,y=X+r*RX*cos(a),Y+r*RY*sin(a)
        d=u(-.7,.7)
        for j in range(rng.randrange(3,14)):
            xx,yy=x+11*cos(d),y+7*sin(d)
            if hypot((xx-X)/RX,(yy-Y)/RY)>.85: break
            b.sheet([(x,y,0),(xx,yy,0),(xx,yy+1.4,0),(x,y+1.4,0)],silver)
            x,y,d=xx,yy,d+.025
    for i in range(106):
        a=i*tau/106
        r=1.032
        for j in range(rng.randrange(3,10)):
            x,y=X+r*RX*cos(a),Y+r*RY*sin(a)
            a,r=a+u(-.019,.019),r-u(.006,.014)
            xx,yy=X+r*RX*cos(a),Y+r*RY*sin(a)
            b.sheet([(x-2,y-2,0),(x+2,y+2,0),(xx+1,yy+1,0),(xx-1,yy-1,0)],cyan if j>1 else blue)
    for i in range(1750):
        a,r=u(0,tau),u(.09,.98)**.5
        x,y=X+r*RX*cos(a),Y+r*RY*sin(a)
        b.sheet(oval(x,y,1,u(1,8),u(.6,2.2),5,.38),pick([silver,track] if r<.86 else [frost,cyan]))
    b.flush('Skate traces and rime').visible_shadow=False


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