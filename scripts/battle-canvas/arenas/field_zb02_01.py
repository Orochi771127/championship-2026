"""Ping An's shoal. The court, tide pools, boats and storm are one Cycles shot.
blender -b --factory-startup --python-exit-code 1 --python scripts/battle-canvas/arenas/field_zb02_01.py -- WORK
python -B scripts/battle-canvas/arenas/field_zb02_01.py WORK join
"""
import random
import sys
from math import cos, sin, tau, hypot, exp
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import canvaslib as C
from arenas.field_zb01_01 import Batch

FIELD_ID = 'field_zb02_01'
X, Y = 832, 629
RX, RY = 1152/1.25, 736/1.25


def mix(a, b, t):
    t = max(0, min(1, t))
    return tuple(x+(y-x)*t for x,y in zip(a,b))


def shelf(x, y):
    # Sand ribs turn into pools in the lee of the coral. The pale breaker
    # follows the actual movement limit even where the shoal slopes away.
    r = hypot((x-X)/RX, (y-Y)/RY)
    gap = exp(-((x-551-.055*y)/(174+.21*max(0,y)))**2)
    ripple = y+23*sin(x*.009+y*.004)+11*sin(.026*x+.012*y)+6*sin(.051*x-.018*y)
    cross = sin(.007*x-.019*y)+.56*cos(.016*x+.023*y)+.31*sin(.032*x-.041*y)
    wave = sin(.097*ripple)+.38*cos(.203*ripple+.059*x)
    if y < -303:
        sky = mix((42,63,100),(128,171,180),(y+570)/265)
        return -9, mix(sky,(255,230,163),gap*(y+614)/255)
    deep = mix((21,53,89),(44,121,146),.46+.17*cross+.1*wave)
    if y < -130:
        deep = mix(deep,(91,147,166),(-130-y)/164)
    sea = mix(deep,(70,189,183),(1.33-r)*3.5+.098*cross)
    bed = .56+.32*sin(.009*x+.017*ripple)+.18*cos(.027*x-.011*y)+.09*wave
    sand = mix((149,134,114),(213,182,130),bed)
    wet = .11+.19*sin(ripple*.017-.005*x)+.13*cross+.045*wave
    pool = max(0,min(1,wet*1.28+min(0,r-.71)*.45+max(0,r-.71)))
    flats = mix(sand,(62,151,161),.17+.82*pool)
    flats = mix(flats,(139,215,204),max(0,1-abs(pool-.48)*23)*.42)
    colour = mix(flats,sea,(r-.945)*11+.12*cross)
    mirror = gap*(.09+.22*pool+.046*wave if r<1 else .16+.13*wave+.42*exp(-((y+303)/224)**2))
    colour = mix(colour,(255,237,181),mirror)
    if abs(y+303)<6:
        colour = mix(colour,(251,234,173),gap)
    z = -1.8-6.3*max(0,min(1,(r-.94)*12)) + wave*(1.1 if r<1 else 1.6)
    return z, colour


def build(k):
    from kit import world, lin, LIGHT_FLAT
    rng = random.Random(20261220)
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

    # Continuous, shallow relief with colour at the vertices. The water and
    # the wet part of the beach share the very same wave function.
    mat = k.matte('Wet tidal sand', (171,148,120), .10, 2.7, .08)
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
            z, rgb = shelf(x, y)
            n = len(verts)
            verts.append(world(x/4,y/4,z/64))
            colours.extend([*(v/f for v,f in zip(lin(rgb),LIGHT_FLAT)), 1])
            if i and j:
                faces.append((n-stride-1,n-stride,n,n-1))
    bank = k.mesh('Tidal flats',verts,faces,mat,smooth=True)
    depth = bank.data.color_attributes.new(name='Depth',type='FLOAT_COLOR',domain='POINT')
    depth.data.foreach_set('color',colours)

    def oval(x,y,z,rx,ry,steps=9,rough=.08):
        return [(x+rx*cos(a)*r,y+ry*sin(a)*r,z) for i in range(steps)
                for a,r in [(i*tau/steps,u(1-rough,1+rough))]]

    # A break in three staggered cloud banks and a path of reflected sun.
    for j, (dark, bright) in enumerate([((62,87,127),(194,205,203)),
                                        ((54,76,119),(147,175,193)),
                                        ((35,58,96),(93,124,162))]):
        cloud = k.ramp('Rain bank %d'%j,dark,bright,own=.92,share=.09,smooth=True)
        for i in range(85):
            x=u(-1050,2730)
            y=-358-j*91-u(10,89)-156*exp(-((x-551)/248)**2)
            for m in range(6):
                cx,cy=x+u(-117,117),y+u(-30,32)
                r=u(50,145)
                z=12+j*146
                b.rings([oval(cx,cy+C.COS_E*z,z,r*.82,r*.31),
                         oval(cx,cy+C.COS_E*z,z+r*.42,r,r*.54),
                         oval(cx,cy+C.COS_E*z,z+r*.9,r*.54,r*.25)],lambda l,i:cloud,cloud)
        clouds = b.flush('Storm layer %d'%j)
        clouds.visible_shadow = False
        for face in clouds.data.polygons:
            face.use_smooth = True
    sun=k.glow('Cloud break',(255,248,199),1.25)
    b.sheet(oval(551,-336,2,40,40,48,0),sun)
    b.flush('Low sun').visible_shadow=False

    def strip(x,y,z,length,depth,material,angle=0,bend=0):
        def pt(t,h):
            d=(t-.5)*length
            s=h+4*t*(1-t)*bend
            return (x+d*cos(angle)-s*sin(angle),y+d*sin(angle)+s*cos(angle),z)
        b.sheet([pt(0,0),pt(.42,-depth*.6),pt(.78,-depth*.44),pt(1,0),
                 pt(.63,depth*.38),pt(.25,depth*.35)], material)

    glints=[k.glow('Ripple %d'%i,c) for i,c in enumerate(
        [(99,190,192),(207,245,225),(255,233,170),(255,252,218),(51,127,153),(195,179,144)])]
    for i in range(3900):
        x,y=u(-899,2564),u(-300,1668)
        r=hypot((x-X)/RX,(y-Y)/RY)
        shine=abs(x-551-.055*y)<u(45,226)+y*.15
        if r<.92 and not shine and rng.random()<.82:
            continue
        z,_=shelf(x,y)
        idx=pick([2,2,3]) if shine else pick([0,0,1,4]) if r>1 else 5
        strip(x,y,z+1.8,u(7,65),u(1,4.1),glints[idx],u(-.12,.12),u(-2,2))
    b.flush('Wind streaks').visible_shadow=False

    # Foam scallops, tide wrack and grooved coral in broken groups.
    coral=[k.matte('Coral %d'%i,c,.23,3,.11) for i,c in enumerate(
        [(39,79,99),(64,111,123),(105,158,155),(206,186,142),(205,108,80),(239,155,112)])]
    def rock(x,y,z,r,h,index):
        rows=[oval(x,y,z-6,r*.95,r*.75,7,.21),oval(x,y,z+h*.63,r,r*.68,7,.23),
              oval(x-r*.13,y,z+h,r*.73,r*.54,7,.2)]
        b.rings(rows,lambda l,i:coral[index+l],coral[index+1])
    for j in range(49):
        a=j*tau/49+u(-.03,.03)
        d=u(1.072,1.29)
        for i in range(rng.randrange(8,32)):
            x=X+RX*d*cos(a)+rng.gauss(0,45)
            y=Y+RY*d*sin(a)+rng.gauss(0,20)
            if hypot((x-X)/RX,(y-Y)/RY)<1.025:
                continue
            rock(x,y,-9,u(8,38),u(8,25),pick([0,0,1,1,2]))
            if i%5==0:
                for n in range(6):
                    rock(x+u(-12,12),y+u(4,19),-7,u(3,6),u(13,25),4)
    b.flush('Submerged reef')
    for i in range(640):
        a=i*tau/640
        d=1.004+.005*sin(a*31)+.003*sin(a*118)
        x,y=X+RX*cos(a)*d,Y+RY*sin(a)*d
        strip(x,y,-2,u(10,32),u(2,8),glints[1],a+tau/4,-1.6)
        for j in range(3):
            f=d+u(.003,.044)
            strip(X+RX*cos(a)*f,Y+RY*sin(a)*f,-3,u(3,17),u(1,4),pick(glints[:2]),a+tau/4)
    b.flush('Low water mark').visible_shadow=False
    for i in range(65):
        a=u(0,tau)
        r=u(.8,.98)
        for j in range(rng.randrange(4,22)):
            x=X+RX*cos(a)*r+rng.gauss(0,23)
            y=Y+RY*sin(a)*r+rng.gauss(0,14)
            rock(x,y,-3,u(1,6),u(2,6),pick([1,2,2,2,4]))
        if i%4==0:
            for j in range(5):
                strip(x+6*cos(j*tau/5),y+6*sin(j*tau/5),1,17,6,coral[4],j*tau/5)
    b.flush('Shell drifts')

    wood=[k.matte('Hull %d'%i,c,.16,3,.06) for i,c in enumerate(
        [(63,44,44),(121,66,43),(179,108,57),(238,180,99),(39,99,119),(211,66,45),(251,221,156)])]

    def post(x,y,h,r):
        rows=[oval(x,y,z,r,r*.78,10,.02) for z in (-13,h-12,h-7,h)]
        b.rings(rows,lambda l,i:wood[3 if l==1 else i%3],wood[3])
        b.sheet(oval(x,y,h+.5,r*.63,r*.49),wood[1])

    for i in range(13):
        x,y=1106+i*4,-137+i*12
        strip(x,y,-3,176,17,wood[pick([1,2,2,3])],-.21)
        if i%4==0:
            for side in [-1,1]:
                post(x+side*67,y-14*side,u(30,58),9)
    for x,y in [(362,50),(430,17),(1292,67),(1351,89),(1440,124)]:
        post(x,y,59,12)
    b.flush('Launch ramp and moorings')

    def boat(x,y,angle,size,paint):
        def p(a,d,z):
            return (x+size*(a*cos(angle)-d*sin(angle)),y+size*(d*cos(angle)+a*sin(angle)),size*z)
        def shape(w,h,s):
            return [p(a*s,d*w,h+16*(a/121)**4) for a,d in
                    [(-94,-30),(-58,-42),(4,-47),(68,-33),(103,-16),(130,0),
                     (103,16),(68,33),(4,47),(-58,42),(-94,30)]]
        rows=[shape(.52,-16,.76),shape(.78,7,.9),shape(.92,19,.95),shape(.98,29,1),
              shape(1,37,1),shape(.89,37,.96),shape(.82,21,.91)]
        b.rings(rows,lambda l,i:wood[[0,paint,6,paint,3,0][l]],wood[1])
        for j in range(3):
            a=-69+j*53
            b.sheet([p(a,-40,37),p(a+18,-40,37),p(a+18,40,37),p(a,40,37)],wood[2])
        for j in range(4):
            b.sheet([p(-68+j*10,4,44),p(-60+j*10,4,44),p(-60+j*10,26,44),p(-68+j*10,26,44)],wood[6])
        for d in [-1,1]:
            b.sheet([p(11,d*21,48),p(15,d*20,48),p(-41,d*69,38),p(-62,d*75,34),
                     p(-48,d*58,37)],wood[3])
        b.sheet([p(111,0,44),p(120,0,42),p(114,0,96),p(109,0,97)],wood[0])
        b.sheet([p(114,0,96),p(157,0,84),p(114,0,71)],wood[5])
    boat(465,-25,-.38,1.14,5)
    boat(228,-9,.20,.83,4)
    boat(1385,42,.63,.92,5)
    b.flush('The stranded fleet')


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