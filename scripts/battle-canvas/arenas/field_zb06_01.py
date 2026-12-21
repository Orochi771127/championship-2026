"""Last lamp. Raked gravel, five sunken lanterns and an empty slate court.
blender -b --factory-startup --python-exit-code 1 --python scripts/battle-canvas/arenas/field_zb06_01.py -- WORK
python -B scripts/battle-canvas/arenas/field_zb06_01.py WORK join
"""
import random
import sys
from math import cos, sin, tau, hypot, exp
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import canvaslib as C
from arenas.field_zb01_01 import Batch

FIELD_ID = 'field_zb06_01'
X, Y = 832, 629
RX, RY = 1152/1.25, 736/1.25


def mix(a, b, t):
    t = max(0, min(1, t))
    return tuple(x+(y-x)*t for x,y in zip(a,b))


def plateau(x, y):
    r = hypot((x-X)/RX,(y-Y)/RY)
    drift = sin(.006*x+.012*y)+.4*cos(.022*x+.007*y)
    if y < -215:
        sky = mix((16,27,57),(83,112,145),(y+566)/320+.042*drift)
        for i in range(3):
            crest = -400+i*49+31*cos(x*.007+i*2)+17*sin(.015*x+3*i)+3*cos(.057*x)
            if y>crest:
                sky = mix([(48,71,105),(31,51,81),(19,34,61)][i],(72,97,126),.003*(y-crest))
        return -19,sky
    furrow = cos((y+13*sin(.013*x)+35*cos(.003*x))*.275)
    gravel = mix((25,39,63),(66,86,113),.51+.14*drift+.23*furrow)
    return -6,mix((15,24,44),gravel,(r-.98)*15)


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

    mat = k.matte('Twilight', (96,79,83), .18, 4.7, .09)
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
    bank = k.mesh('Raked gravel and blue hills',verts,faces,mat,smooth=True)
    depth = bank.data.color_attributes.new(name='Depth',type='FLOAT_COLOR',domain='POINT')
    depth.data.foreach_set('color',colours)

    def oval(x,y,z,rx,ry,steps=9,rough=.08):
        return [(x+rx*cos(a)*r,y+ry*sin(a)*r,z) for i in range(steps)
                for a,r in [(i*tau/steps,u(1-rough,1+rough))]]

    deep,shadow,pine,needle,steel,slate,rim,edge,silver = [
        k.matte('Indigo granite %d'%i,c,.085,3,.065) for i,c in enumerate([
            (9,15,32),(14,26,48),(19,36,55),(30,50,70),
            (25,39,62),(43,59,83),(63,84,108),(91,114,133),(147,163,173)])]
    # Inclined pine branches disappear into the last band of hills.
    for j in range(60):
        x,y=u(-870,2550),u(-316,-188)
        h=u(45,146)
        lean=u(-37,37)
        b.sheet([(x-4,y,-12),(x+4,y,-12),(x+lean,y-h,-12)],shadow)
        for i in range(9):
            f=.32+i*.079
            dx=x+lean*f+(-1)**i*(1-f)*h*u(.09,.43)
            b.sheet(oval(dx,y-f*h,-11+i*.1,(1.14-f)*h*.34,h*u(.04,.10),13,.28),pick([shadow,pine,needle]))
    b.flush('Pines in the pass').visible_shadow=False

    # No spectators, only long ranks of empty seats and stone steps.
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
                b.sheet(oval(x+side*7,t+13,z+2,3,3,7,0),rim)
        for h in (-91,-73,73,91):
            b.sheet(oval(x+h,y+4,34,7,5,9,0),slate)
    b.flush('Silent grandstand')

    # Shallow stones arranged in uneven groups, combed gravel drawn around each.
    for j in range(68):
        a,r=u(0,tau),u(1.11,1.91)
        x,y=X+RX*r*cos(a),Y+RY*r*sin(a)
        if y< -72: continue
        size=u(18,56)
        for m in range(3):
            base=oval(x,y,-7,size,size*.53,8,.18)
            h=size*u(.25,.61)
            rows=[[(x+(v-x)*f,y+(w-y)*f,z) for v,w,_ in base]
                  for f,z in [(1,-7),(.92,1),(.71,h),(.57,h+3)]]
            b.rings(rows,lambda l,i:[deep,steel,slate][l],rim)
            x+=size*u(.88,1.36)
            y+=u(-23,28)
            size*=.53
    b.flush('Dry banks')
    for i in range(10):
        r=1.019+.014*i
        for j in range(184):
            a=tau*j/184
            if abs(cos(a))<.12 and sin(a)<0 and i>6: continue
            def lip(a,v):
                d=r+v+.005*i*sin(6*a)
                return X+RX*d*cos(a),Y+RY*d*sin(a),-4.8
            b.sheet([lip(a,0),lip(a+tau/184,0),lip(a+tau/184,.004),lip(a,.004)],slate if i%2 else steel)
    b.flush('Sand comb').visible_shadow=False

    # Mortise the old pavers to a single elliptical sill.
    tiles=[k.matte('Blue flag %02d'%i,(39+v,55+v,79+v),.16,3,.12) for i,v in enumerate(range(0,15,2))]
    def trim(poly):
        for j in range(144):
            a=tau*(j+.5)/144
            def d(p): return (p[0]-X)/RX*cos(a)+(p[1]-Y)/RY*sin(a)-.998
            if not poly: break
            left=poly[-1]
            clipped=[]
            for right in poly:
                u,v=d(left),d(right)
                if (u<0)!=(v<0):
                    clipped.append(tuple(x+(y-x)*u/(u-v) for x,y in zip(left,right)))
                if v<0: clipped.append(right)
                left=right
            poly=clipped
        return poly
    for j in range(-7,8):
        y=Y+90*j-45
        x=X-RX-190+u(0,175)
        while x<X+RX:
            w=pick([124,150,168,208,228])
            a,c=x+1,x+w-1
            d,e=y+1,y+89
            x+=w
            pts=trim([(a+3,d),(c-4,d),(c,d+u(1,8)),(c,e-3),(c-u(2,11),e),
                      (a+4,e),(a,e-u(1,8)),(a,d+4)])
            if len(pts)<3: continue
            cx,cy=[sum(v)/len(v) for v in zip(*pts)]
            rows=[[(cx+(v-cx)*f,cy+(q-cy)*g,z) for v,q in pts]
                  for f,g,z in [(1,1,-6),(1,1,-2.3),(.977,.956,0)]]
            r=hypot((cx-X)/RX,(cy-Y)/RY)
            b.rings(rows,lambda l,i: steel if l==0 else rim if i<4 else slate,pick(tiles[4:] if r>.87 else tiles[:6]))
    b.flush('Worn flagstones')
    for i in range(120):
        for r,d,z,c in [(.99,.008,1,rim),(.998,.009,0,steel),(1.007,.012,0,edge),(1.019,.003,-2,shadow)]:
            def curb(k,s):
                a=tau*(i+k)/120
                return X+RX*s*cos(a),Y+RY*s*sin(a),z
            b.sheet([curb(0,r),curb(.98,r),curb(.98,r+d),curb(0,r+d)],c)
    b.flush('Curb')

    # Same feet and order as LAST_LAMP. The socket is dark even during an outage.
    for i in range(5):
        a=tau*(.25+i/5)
        x,y=X+RX*.35*cos(a),Y+RY*.35*sin(a)
        print('LAMP',i,x,y)
        rows=[oval(x,y,z,r,r*.74,8,0) for z,r in
              [(0,38),(3,38),(6,34),(7,25),(19,22),(20,25),(24,31),(27,28),(30,23),(32,9)]]
        sides=[steel,rim,edge,shadow,deep,rim,edge,slate,rim]
        b.rings(rows,lambda l,j:sides[l] if l!=3 or j%2 else steel,slate)
    b.flush('Five extinguished lanterns')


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