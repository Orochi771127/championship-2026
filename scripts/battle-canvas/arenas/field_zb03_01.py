"""A Rong's interrupted prize ceremony. A single Cycles shot over a basalt rift.
blender -b --factory-startup --python-exit-code 1 --python scripts/battle-canvas/arenas/field_zb03_01.py -- WORK
python -B scripts/battle-canvas/arenas/field_zb03_01.py WORK join
"""
import random
import sys
from math import cos, sin, tau, hypot, exp
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import canvaslib as C
from arenas.field_zb01_01 import Batch

FIELD_ID = 'field_zb03_01'
X, Y = 832, 629
RX, RY = 1152/1.25, 736/1.25


def mix(a, b, t):
    t = max(0, min(1, t))
    return tuple(x+(y-x)*t for x,y in zip(a,b))


def plateau(x, y):
    # Distant ridges behind the caldera. The court stays matte even at sunset.
    r = hypot((x-X)/RX,(y-Y)/RY)
    light = exp(-((x-486)/553)**2)
    grain = sin(x*.014+y*.025)+.52*cos(x*.051-y*.009)+.28*sin(x*.125+y*.085)
    if y < -150:
        sky = mix((53,40,89),(241,102,74),(y+585)/266)
        sky = mix(sky,(255,200,99),light*(y+583)/271)
        for i in range(3):
            ridge = -368+i*87+51*sin(.006*x+i*3)+23*cos(.016*x+i)+8*grain
            if y>ridge:
                sky = mix([(148,61,79),(95,44,72),(51,32,55)][i],(255,137,79),.2*light+.001*(y-ridge))
        return -24,sky
    flow = y+27*sin(x*.012+y*.01)+14*grain
    magma = mix((131,26,39),(255,100,19),.54+.37*sin(.047*flow)+.12*grain)
    magma = mix(magma,(255,212,71),max(0,cos(flow*.063)-.57)*1.7)
    cool = mix((79,66,77),(152,124,107),.45+.105*grain+.14*light+.09*cos(y*.019))
    cool = mix(cool,(60,41,55),(r-.66)*1.9)
    edge = r+.014*grain+.009*sin(.062*x)
    return -2-25*max(0,min(1,(edge-1.035)*20)),mix(cool,magma,(edge-1.061)*39)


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

    mat = k.matte('Weathered lava', (96,79,83), .18, 4.7, .09)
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
    bank = k.mesh('Crater and dusk',verts,faces,mat,smooth=True)
    depth = bank.data.color_attributes.new(name='Depth',type='FLOAT_COLOR',domain='POINT')
    depth.data.foreach_set('color',colours)

    def oval(x,y,z,rx,ry,steps=9,rough=.08):
        return [(x+rx*cos(a)*r,y+ry*sin(a)*r,z) for i in range(steps)
                for a,r in [(i*tau/steps,u(1-rough,1+rough))]]

    sun = k.glow('Amber sun',(255,231,134),1.45)
    b.sheet(oval(486,-423,0,51,51,52,0),sun)
    b.flush('Setting sun').visible_shadow = False
    dark, basalt, violet, slate, clay, pale, gold, red, teal = [
        k.matte('Stone and enamel %d'%i,c,.12,3,.08) for i,c in enumerate([
            (36,25,42),(53,39,56),(76,54,69),(107,88,99),(125,75,63),
            (255,222,159),(253,169,44),(202,44,58),(18,135,150)])]
    coal,fire,core = [k.glow('Rift %d'%i,c) for i,c in enumerate([
        (198,39,22),(255,97,16),(255,219,87)])]

    def ribbon(points,z,width,mat):
        for (x,y),(xx,yy) in zip(points,points[1:]):
            f = width/max(.1,hypot(xx-x,yy-y))
            dx,dy = (yy-y)*f,(x-xx)*f
            b.sheet([(x-dx,y-dy,z),(x+dx,y+dy,z),(xx+dx,yy+dy,z),(xx-dx,yy-dy,z)],mat)

    # Broken dark raft above incandescent channels, lit edges facing the rift.
    for j in range(19):
        for i in range(34):
            x,y = -983+i*112+(j%2)*56+u(-19,19),-132+j*102+u(-16,16)
            r = hypot((x-X)/RX,(y-Y)/RY)
            if r<1.175:
                continue
            size,h = u(46,94),u(-16,23)
            row = oval(x,y,-32,size,size*.83,7,.23)
            rows = [[(x+(a-x)*f,y+(c-y)*f,z) for a,c,_ in row]
                    for f,z in [(1,-32),(.93,h-12),(.85,h-8),(.78,h)]]
            b.rings(rows,lambda l,i:[clay,coal,basalt][l],pick([basalt,dark,violet]))
    b.flush('Rafts of cooled lava')
    for j in range(3):
        pts=[]
        for i in range(401):
            a = tau*i/400
            d = 1+j*.028+.003*sin(53*a)+j*.003*cos(71*a)
            pts.append((X+RX*d*cos(a),Y+RY*d*sin(a)))
        ribbon(pts,1, [3,8,4][j],[slate,dark,coal][j])
    for j in range(76):
        a = j*tau/76
        pts = []
        for i in range(9):
            d = 1.12-.022*i
            a += u(-.022,.022)
            pts.append((X+RX*d*cos(a),Y+RY*d*sin(a)))
        ribbon(pts,2,5,dark)
        ribbon(pts[:7],3,3,fire)
        ribbon(pts[:4],4,1.4,core)
    b.flush('Luminous outer fractures').visible_shadow = False

    # Shallow joints, long cooling swirls and scuffs. No orange on the court.
    joint,edge,ash = [k.glow('Lichen %d'%i,c) for i,c in enumerate([
        (87,69,77),(130,106,103),(158,130,113)])]
    for j in range(104):
        a,r = u(0,tau),u(.13,.95)
        x,y = X+RX*r*cos(a),Y+RY*r*sin(a)
        pts=[(x,y)]
        for i in range(6):
            x+=u(-33,36)
            y+=u(2,28)
            pts.append((x,y))
        ribbon(pts,0,1.5,joint)
        ribbon([(x+2,y+2) for x,y in pts],.5,.84,edge)
    for i in range(2150):
        a,r=u(0,tau),u(.06,.99)**.5
        x,y=X+RX*r*cos(a),Y+RY*r*sin(a)
        b.sheet(oval(x,y,1,u(1,9),u(1,3),5,.42),pick([joint,edge,edge,ash]))
    for d in [.78,.795,.97]:
        for j in range(36):
            a=j*tau/36
            pts=[(X+RX*d*cos(a+i*.011),Y+RY*d*sin(a+i*.011)) for i in range(rng.randrange(5,16))]
            ribbon(pts,1.5,2.4,edge)
    b.flush('Cold seams and worn track').visible_shadow = False

    def plinth(x,y,w,h,z,col):
        rows=[[(x+sx*w*f,y+sy*h*f,t) for sx,sy in [(-1,-1),(1,-1),(1,1),(-1,1)]]
              for t,f in [(-3,1),(z-9,1),(z-4,1),(z,.92)]]
        b.rings(rows,lambda l,i:[basalt,gold,col][l],col)
    for j,h in [(-1,42),(1,30),(0,63)]:
        x = X+j*128
        plinth(x,19,63,32,h,[red,teal,teal][j])
        b.sheet(oval(x,19,h+1,21,14,8,.01),gold)
        for i in range(j+2):
            a=x+(i-(j+1)*.5)*11
            b.sheet([(a-3,52,h-11),(a+3,52,h-11),(a+3,52,h-26),(a-3,52,h-26)],pale)
    for side in [-1,1]:
        for i in range(6):
            a=-tau/4+side*(.32+.46*i)
            x,y=X+1.035*RX*cos(a),Y+1.035*RY*sin(a)
            plinth(x,y,28,18,19,violet)
            b.rings([oval(x,y,t,4,3,8,0) for t in (16,79)],lambda l,i:pale,gold)
            def flag(dx,z):
                return x+side*dx,y,z
            b.sheet([flag(0,77),flag(67,63),flag(0,38)],red if i%2 else teal)
            b.sheet([flag(9,71),flag(42,63),flag(9,50)],pale)
    b.flush('Local tournament podium and pennants')

    # Cup on its side with a flared lip, stem, foot and two loop handles.
    for x,y,d in [(1057,53,1),(357,140,-1),(785,1197,-1)]:
        def section(t,r):
            return [(x+d*t,y+r*cos(a),24+r*sin(a)) for a in (tau*i/16 for i in range(16))]
        b.rings([section(t,r) for t,r in [(-42,19),(-36,18),(-30,5),(-7,5),(1,18),(33,27),(36,28),(36,22)]],
                lambda l,i:pale if l in (0,5,6) else gold,clay)
        for side in [-1,1]:
            ribbon([(x+d*t,y+side*r) for t,r in [(1,13),(0,32),(20,40),(25,22)]],27,3,gold)
    for i in range(63):
        a=u(0,tau)
        x,y=X+RX*.963*cos(a),Y+RY*.966*sin(a)
        ribbon([(x+j*6,y+8*sin(j+i)) for j in range(11)],6,2.2,pick([red,gold,teal]))
    for i in range(415):
        a,r=u(0,tau),u(.89,1.27)
        x,y=X+RX*r*cos(a),Y+RY*r*sin(a)
        b.sheet(oval(x,y,8,u(2,6),2,4),pick([teal,red,pale,gold]))
    b.flush('Spilled cups, ribbons and confetti')
    for i in range(470):
        a,r=u(0,tau),u(1.17,2.2)
        x,y=X+RX*r*cos(a),Y+RY*r*sin(a)
        b.sheet(oval(x,y,38,2,u(2,7),4),pick([core,fire]))
    b.flush('Sparks on the thermals').visible_shadow=False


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