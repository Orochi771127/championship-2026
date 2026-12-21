"""Name-tree hill. Run with Blender -b --factory-startup --python-exit-code 1
--python scripts/battle-canvas/arenas/field_zb01_01.py -- WORK
then python -B scripts/battle-canvas/arenas/field_zb01_01.py WORK join.
The entire canvas, including the soil and the valley, is a single Cycles shot.
"""
import random
import sys
from math import cos, sin, tau, hypot, atan2, pi
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import canvaslib as C

FIELD_ID = 'field_zb01_01'
X, Y = 832, 608
# The turf edge is projected 21 px below Y (-34 * cos(52 degrees)).
# At 1.25 world px/texel leave a narrow skirt outside the collision ellipse.
RX, RY = 932, 598


def height(x, y):
    return 21 - 55 * (((x-X)/RX)**2 + ((y-Y)/RY)**2)**1.65


def rim(a):
    return 1 + .003*sin(13*a) + .003*cos(23*a) + .002*sin(65*a)


def court(a):
    return 508 + 19*sin(7*a) + 12*sin(13*a) + 10*cos(26*a) + 6*sin(84*a)


class Batch:
    """Coordinates in base pixels, including height. Batch each material family."""
    def __init__(self, kit):
        self.k = kit
        self.v, self.f, self.ids, self.mats = [], [], [], []

    def face(self, mat, indices):
        if mat not in self.mats:
            self.mats.append(mat)
        self.f.append(indices)
        self.ids.append(self.mats.index(mat))

    def sheet(self, points, mat):
        n = len(self.v)
        self.v.extend(points)
        self.face(mat, tuple(range(n, len(self.v))))

    def rings(self, rows, side, top, bottom=True):
        n, m = len(self.v), len(rows[0])
        self.v.extend(rows[0])
        if bottom:
            self.face(side(0, 0), tuple(range(n, n+m)))
        for j, row in enumerate(rows[1:]):
            self.v.extend(row)
            for i in range(m):
                a, b = n+i, n+(i+1)%m
                self.face(side(j, i), (a, b, b+m, a+m))
            n += m
        if top:
            self.face(top, tuple(range(n, n+m)))

    def flush(self, name):
        from kit import world
        obj = self.k.mesh(name, [world(x/4, y/4, z/64) for x,y,z in self.v],
                          self.f, self.mats, self.ids)
        print('HILL', name, len(self.f))
        self.__init__(self.k)
        return obj


def build(k):
    import bpy
    from kit import world, lin
    rng = random.Random(145)
    u, pick = rng.uniform, rng.choice
    b = Batch(k)
    scene = k.scene
    if scene.cycles.device != 'GPU':
        raise RuntimeError('OptiX required')
    scene.cycles.use_auto_tile = True
    scene.cycles.tile_size = 512
    scene.cycles.max_bounces = 2
    scene.cycles.adaptive_threshold = .035
    sun = bpy.data.objects['sun']
    sun.rotation_euler = world(240, 180, -10).to_track_quat('-Z', 'Y').to_euler()
    sun.data.energy, sun.data.angle, sun.data.color = 2.62, .125, (1, .79, .49)
    scene.world.node_tree.nodes.get('Background').inputs[0].default_value = (.27,.37,.49,1)
    print('OPTIX_TILES', scene.cycles.tile_size)

    def surface(name, low, high, scale):
        # Large changes in grass species follow the land. Fine grain is distinct
        # from the silhouettes, which all come from actual geometry.
        mat = k.matte(name, high, .17, 3.6, .11)
        nodes, links = mat.node_tree.nodes, mat.node_tree.links
        noise = nodes.new('ShaderNodeTexNoise')
        noise.inputs['Scale'].default_value = scale
        noise.inputs['Detail'].default_value = 3
        links.new(nodes.get('Geometry').outputs['Position'], noise.inputs['Vector'])
        ramp = nodes.new('ShaderNodeValToRGB')
        for e, rgb, pos in zip(ramp.color_ramp.elements, (low, high), (.32, .68)):
            e.position = pos
            e.color = (*lin(rgb), 1)
        links.new(noise.outputs['Fac'], ramp.inputs[0])
        for link in list(next(n for n in nodes if n.bl_idname == 'ShaderNodeRGB').outputs[0].links):
            links.new(ramp.outputs[0], link.to_socket)
        return mat

    def oval(x, y, z, rx, ry, n=9, rot=0, rough=.08):
        return [(x+rx*cos(a)*r, y+ry*sin(a)*r, z) for i in range(n)
                for a, r in [(rot+tau*i/n, u(1-rough,1+rough))]]

    # Valley in three depths. Clustered crowns, blue-green aerial perspective
    # and breaks between ridges. Project the valley far below the grass lip.
    fog = k.glow('valley haze', (130,173,158))
    b.sheet([(-1200,-2500,-2600),(2900,-2500,-2600),(2900,400,-2600),(-1200,400,-2600)], fog)
    layers = [((51,109,103),(122,161,130)), ((31,85,80),(87,137,85)),
              ((23,68,57),(72,112,61))]
    for j, (shade, light) in enumerate(layers):
        leaf = k.ramp('mist%d'%j, shade, light, mottle=.015, grain=0, own=1, share=0)
        for i in range(246 if not j else 68):
            cx, cy = u(-1080,2700), u(-760,1900)
            if hypot((cx-X)/RX,(cy-Y)/RY)<.67:
                continue
            for _ in range(24):
                x, y = rng.gauss(cx,114), rng.gauss(cy,65)
                r = u(28,62)+j*5
                z = -2320 + 510*j + u(0,100)
                y += C.COS_E*z
                b.rings([oval(x,y,z,r*.69,r*.58,8),oval(x,y,z+r*.45,r,r*.8,8,.17,.18),
                         oval(x-5,y,z+r,r*.52,r*.48,8,.36,.24)],
                        lambda l,i: leaf, leaf)
        obj = b.flush('valley %d'%j)
        obj.visible_shadow = False

    # Ribbons of low cloud between the crowns. These are the distant planes,
    # separated from the live mist along the upper lip.
    for j in range(3):
        veil = k.glow('cloud bank%d'%j, [(152,186,164),(133,171,150),(141,181,159)][j])
        for i in range(8):
            x, y = u(-840,2470),u(-630,1780)
            z = -2120 + j*274
            for _ in range(14):
                dx = u(-241,241)
                b.sheet(oval(x+dx,y+dx*.23+u(-30,30)+C.COS_E*z,z,u(80,225),u(10,28),15),veil)
    b.flush('valley cloud ribbons').visible_shadow = False

    grass = surface('sward',(42,101,71),(132,165,57),.36)
    clay = surface('worn loam',(132,103,72),(163,133,96),.91)
    humus = k.matte('cut soil',(84,56,49),.35)
    sod = k.matte('sod',(56,90,44),.32)
    strata = [k.ramp('ledge%d'%i, (49,43,58), c, mottle=.24)
              for i,c in enumerate([(114,78,58),(147,97,61),(121,83,72)])]
    def summit(a,t,drop=0):
        x,y = X+RX*t*cos(a), Y+RY*t*sin(a)
        return x,y,height(x,y)-drop
    angles = [tau*i/384 for i in range(384)]
    b.rings([[summit(a,rim(a)*s,d+u(-7,7)) for a in angles]
             for s,d in [( .66,1000),(.88,215),(.974,75),(1,24),(.998,0)]] +
            [[summit(a,rim(a)*j/16) for a in angles] for j in range(15,0,-1)],
            lambda l,i: pick(strata) if l<2 else humus if l==2 else sod if l==3 else grass, grass)
    b.flush('summit and turf ledge')
    for i in range(134):
        a = i*tau/134
        x,y,z = summit(a,rim(a)*.966)
        r = u(41,79)
        stone = pick(strata)
        b.rings([oval(x-40*cos(a),y-33*sin(a),z-u(550,980),r*.68,r*.5,7),
                 oval(x+45*cos(a),y+27*sin(a),z-u(110,260),r,r*.77,7), oval(x+9*cos(a),y+6*sin(a),z-u(41,92),r*.88,r*.7,7)],
                lambda l,i: stone, humus)
    b.flush('broken shale undercut')

    # Wind-cut shelves, thin roots and near mist break up the shaded face.
    # Keep the old seed position for the court and tag drifts.
    old = rng.getstate()
    lichen = k.matte('verdigris',(87,123,69),.25)
    bark = k.matte('hanging roots',(143,82,48),.18)
    for i in range(69):
        a = pi*i/68
        x,y,z = summit(a,rim(a))
        for j in range(3):
            d = 114+j*149+u(-35,69)
            t = u(.98,1.13)-j*.026
            xx,yy = X+(x-X)*t,Y+(y-Y)*t
            r = u(43,112)
            stone = pick(strata)
            b.rings([oval(xx-36*cos(a),yy-34*sin(a),z-d-210,r*.51,r*.36,7),
                     oval(xx,yy,z-d-26,r,r*.78,7),
                     oval(xx,yy,z-d,r*.9,r*.69,7)],lambda l,i:stone,
                    lichen if rng.random()<.47 else pick(strata))
            if j==0 and rng.random()<.63:
                b.rings([oval(xx+(r+18)*cos(a)+sin(h*.85)*14,
                              yy+(r*.78+4)*sin(a)+h*3,z-d+8-h*32,14-h,12-h*.87,6)
                         for h in range(12)],lambda l,i:bark,bark)
    b.flush('cantilevered moss and roots')
    for j,rgb in enumerate([(77,117,108),(106,148,128),(134,166,145)]):
        mist=k.glow('rising mist%d'%j,rgb)
        for _ in range(17):
            cx=u(-300,1960)
            cy=1490+121*j-220*((cx-X)/1080)**2+u(-51,42)
            for i in range(10):
                dx=u(-138,138)
                b.sheet(oval(cx+dx,cy+.14*dx+u(-33,33),0,u(36,135),u(14,55),13),mist)
    b.flush('mist below the roots').visible_shadow=False
    rng.setstate(old)

    # The practice circle is an irregular cut through the turf. Inset paving
    # follows the original circle even where turf has reclaimed whole stones.
    def radial(a, r, dz=0):
        x, y = X+r*cos(a), Y+.769*r*sin(a)
        return x, y, height(x,y)+dz
    b.rings([[radial(a,court(a)*s,z) for a in angles]
             for s,z in [(1,-3),(1,2),(.96,3),(.75,3),(.48,3),(.25,3)]],
            lambda l,i: humus if not l else clay, clay)
    b.flush('tamped earth')
    stones = [k.ramp('slate%d'%i,(65,63,61),c, mottle=.23) for i,c in enumerate(
        [(157,146,115),(154,152,125),(131,135,112),(184,165,122)])]
    moss = k.matte('moss',(108,145,46),.33)
    for i in range(51):
        a = i*tau/51
        if i in (2,3,14,21,22,23,31,37,45,46):
            continue
        da, r, w = u(.038,.058), u(509,524), u(20,34)
        points = [(-1,-.73),(-.67,-1),(.83,-1),(1,-.53),(.9,.89),(.48,1),(-.84,.94),(-1,.38)]
        def pave(s,h):
            return [radial(a+da*t*s, r+w*v*s, h) for t,v in points]
        t = pick(stones)
        b.rings([pave(1,-4),pave(1,5),pave(.84,10)],lambda j,l: humus if j==0 else t,t)
        if rng.random()<.52:
            x,y,z=radial(a-da*.6,r+w*.47,11)
            for _ in range(5):
                b.sheet(oval(x+u(-9,9),y+u(-7,7),z+u(0,1),u(5,10),u(3,7),7,rough=.27),moss)
    for i in range(780):
        a,r=u(0,tau),u(120,595)
        if i>300:
            r = rng.gauss(court(a),39)
        x,y,z=radial(a,r,4)
        w=u(1,7)
        b.rings([oval(x,y,z-2,w,w*.65,5),oval(x-1,y,z+w*.41,w*.7,w*.4,5)],
                lambda j,l: humus,pick(stones))
    b.flush('worn paving, moss and grit')

    bark = [k.ramp('bark%d'%i,(58,40,44),c,mottle=.21) for i,c in enumerate(
        [(125,76,46),(162,103,48),(104,64,43),(139,90,50)])]
    heart = k.matte('end grain',(219,155,78),.21)
    cord = k.matte('vermilion cord',(184,49,28))
    def root(path, buried=.48):
        rows = []
        for i,(x,y,z,w) in enumerate(path):
            p,q = path[max(0,i-1)],path[min(len(path)-1,i+1)]
            a = atan2(q[1]-p[1],q[0]-p[0])
            rows.append([(x-sin(a)*w*cos(t), y+cos(a)*w*cos(t), z+w*(sin(t)*buried-.07))
                         for t in [j*tau/10 for j in range(10)]])
        b.rings(rows,lambda j,i: bark[(0,3,1,3,2,0,0,0,0,2)[i]], bark[2])
    for i in range(10):
        a, length = tau*i/10 + u(-.13,.13), u(511,663)
        path = []
        for j in range(36):
            t=j/35
            r = 106+length*t
            theta = a+.14*sin(t*6+i)+.042*sin(t*15+i)
            x,y,z=radial(theta,r,3)
            path.append((x,y,z+5*sin(t*19+i), (1-t)**.68*(u(23,35)+6*sin(t*17))))
        root(path,.40)
        for j in (6,14,22):
            x,y,z,w = path[j]
            sign=pick([-1,1])
            root([(x+cos(a+sign*(.43+t*.79))*t*202,y+sin(a+sign*(.43+t*.79))*t*144,
                   z-7*t+4*sin(t*11),w*.56*(1-t)+.3) for t in [l/11 for l in range(12)]])
    b.flush('half-buried runners')

    # Root cradle above the far edge. Stepped cut, annular growth rings,
    # asymmetric split bark. The little plaque leans inside the hollow.
    sx,sy = 440,76
    sz = height(sx,sy)
    for i in range(14):
        a = i*tau/14
        spread=u(116,201)
        path=[]
        for j in range(15):
            t=j/14
            r=55+spread*t*t
            theta=a+.9*t+.14*sin(t*7)
            x,y=sx+cos(theta)*r,sy+.63*sin(theta)*r
            drop=max(0,hypot((x-X)/RX,(y-Y)/RY)-.99)*850
            path.append((x,y,height(x,y)+119*(1-t)**3-drop,36*(1-t)+3))
        root(path,.89)
    angles = [j*tau/42 for j in range(42)]
    def bole(s,h,ragged):
        return [(sx+s*cos(a)*r,sy+s*sin(a)*r*.78,sz+h+ragged*(10*sin(5*a)+8*cos(9*a)))
                for a in angles for r in [1+.046*sin(9*a)+.04*sin(4*a)]]
    b.rings([bole(114,-17,0),bole(87,61,.5),bole(85,145,1),
             bole(72,150,1),bole(64,144,1),bole(58,146,1),bole(48,142,1),bole(44,138,1),bole(33,118,.1)],
            lambda j,i: bark[(i*7+i//3)%4] if j<2 else (heart if j in (2,4,6) else bark[0]),bark[2])
    # Narrow root ends wrap over the near scarp, below the playable shelf.
    for i in range(29):
        a, length = u(.03, pi), u(145,570)
        path=[]
        for j in range(17):
            t=j/16
            theta=a+.054*sin(t*9+i)
            x,y,z=summit(theta,rim(theta)*(.95+.12*sin(pi*t)))
            path.append((x,y,z+18-t*length,22*(1-t)+1))
        root(path,.76)
    b.flush('tree of names')
    def stick(x,y,z,xx,yy,zz,w,mat):
        k.pole('timber',[(x,y,z/64),(xx,yy,zz/64)],w/64,mat)
    for i,(x,y,dx) in enumerate([(208,166,-17),(339,113,10),(532,61,-6),(655,31,14)]):
        z=height(x,y)
        stick(x,y,z-13,x+dx,y,z+131,10,bark[1])
        stick(x+dx,y,z+128,x+dx,y,z+134,11,heart)
        if i%2:
            def line(t):
                return (px+(x+dx-px)*t,py+(y-py)*t,(pz+(z-pz)*t+114-111*t*(1-t))/64)
            k.pole('hemp',[line(j/18) for j in range(19)],.034,bark[2])
            for j in range(1,5):
                tx,ty,tz=line(j/5)
                top=tz*64-14
                stick(tx,ty,tz*64+4,tx,ty,top-7,2,cord)
                k.box('hanging tag',tx,ty-(top-41)*C.COS_E,21,5,(top-41)/64,top/64,bark[0],heart)
                k.box('blank face',tx,ty+3-(top-38)*C.COS_E,18,2,(top-38)/64,(top-2)/64,heart)
        px,py,pz=x+dx,y,z
    k.box('first tag',sx,sy-127*C.COS_E,26,7,127/64,185/64,heart)
    stick(sx,sy+5,175,sx+3,sy+6,196,3,cord)

    tags=[k.matte('tag%d'%i,tint,.16) for i,tint in enumerate(
        [(202,141,76),(222,170,96),(181,114,55),(204,144,87)])]
    # Loose drifts by the spokes and the turf lip. Leave the approach bare.
    placed = []
    for i in range(94):
        group = i//6
        for attempt in range(200):
            a = group*2.4 + rng.gauss(0,.104)
            if group%3:
                x,y,z = summit(a,u(.79,.955))
            else:
                x,y,z = radial(a,u(375,625))
            if (abs(x-X)>78 or y<Y) and all(hypot(x-p,y-q)>33 for p,q in placed):
                break
        else:
            raise ValueError('no room for tag drift')
        placed.append((x,y))
        z+=6
        phi=u(0,tau)
        w=u(8,12)
        def tagpoint(dx,dy,h):
            return (x+w*(cos(phi)*dx-sin(phi)*dy), y+.8*w*(sin(phi)*dx+cos(phi)*dy), z+h)
        shape=[(-1,-2),(1,-2),(1,1.44),(.53,2),(-.53,2),(-1,1.44)]
        b.rings([[tagpoint(dx*s,dy*s,h) for dx,dy in shape] for h,s in [(-2,1),(4,1),(6,.9)]],
                lambda j,l: bark[j],pick(tags))
        b.sheet(oval(*tagpoint(0,1.21,6.4),3.5,2.9,7),bark[2])
        if i%3:
            for dx,dy,ex,ey,h in [(0,1.21,.21,2.45,7),(.21,2.45,-.46,3.22,7),(-.46,3.22,.4,3.64,6),(-.46,3.22,-.69,3.74,6)]:
                b.sheet([tagpoint(dx-.15,dy,h),tagpoint(dx+.15,dy,h),tagpoint(ex+.13,ey,h),tagpoint(ex-.13,ey,h)],cord)
    b.flush('94 blank name tags')

    green = [k.matte('blade%d'%i,c) for i,c in enumerate(
        [(64,116,51),(118,159,46),(149,183,59),(190,195,71),(63,124,67)])]
    white, yellow = k.matte('daisies',(249,246,204)),k.matte('pollen',(253,187,42))
    cap = k.matte('scarlet',(214,65,25))
    for i in range(5120):
        a=u(0,tau)
        t=u(.38,.99)**.72 if i<3810 else .98+u(-.04,.02)
        x,y,z=summit(a,t*rim(a))
        if i<680:
            x,y,z=radial(a,court(a)+u(-32,52),3)
        elif hypot(x-X,(y-Y)/.769)<court(atan2((y-Y)/.769,x-X)):
            continue
        size=u(9,17) if i%4 else u(22,37)
        m=pick(green)
        for _ in range(rng.randint(4,9)):
            dx,dy=x+u(-14,14),y+u(-10,10)
            w,h=u(1,4.5),u(.45,1.12)*size
            b.sheet([(dx-w,dy,z-3),(dx+w,dy,z-3),(dx+u(-.87,.94)*h,dy+u(-6,6),z+h)],pick(green) if _%3 else m)
        if t>.84 and i%16==2 and i>=680:
            for _ in range(rng.randint(1,4)):
                xx,yy=x+u(-18,18),y+u(-12,12)
                zz=z+u(9,25)
                b.sheet([(xx-1,yy,z),(xx+1,yy,z),(xx+2,yy,zz)],m)
                for j in range(5):
                    b.sheet(oval(xx+4*cos(1.26*j),yy+3*sin(1.26*j),zz,3.8,3,5),white if i%2 else yellow)
                b.sheet(oval(xx,yy,zz+1,3,2.5,6),yellow)
    b.flush('meadow')
    for i in range(19):
        x,y,z=summit(u(0,tau),u(.9,.96))
        for _ in range(3):
            xx,yy=x+u(-35,35),y+u(-19,19)
            r=u(7,17)
            b.rings([oval(xx,yy,z+h*r,w*r,w*.78*r) for h,w in
                     [(-.6,.34),(1.08,.33),(1.13,1),(1.43,.99),(2,.46)]],
                    lambda j,l: white if j<2 else cap, cap)
            b.sheet(oval(xx-4,yy,z+r*2.01,3,2.3),white)
    b.flush('mushrooms')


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
    centre = base/'frame-00.webp'
    Image.open(frame).crop((C.OX, C.OY, C.OX+C.BASE_W, C.OY+C.BASE_H)).save(centre, quality=92, method=6)
    blend = out/'master-canvas.blend'
    shutil.copyfile(work/blend.name, blend)
    info = dict(fieldId=FIELD_ID, canvasWorldPx=full.size, playOffsetWorldPx=[C.OX, C.OY],
                texelWorldPx=1.25, summitTexel=[C.OX+X, C.OY+Y+21], worldScale=4, camera=dict(elevationDegrees=52, nativePixelsPerUnit=16, centreNative=[208, 136]),
                frame=dict(src=frame.name, sha256=J.sha(frame), bytes=frame.stat().st_size, quality=q),
                centreCropSha256=J.sha(centre), sourceBlend=blend.relative_to(C.ROOT).as_posix(),
                sourceBlendSha256=J.sha(blend), producersLfSha256={f:J.sha_text(C.ROOT/'scripts/battle-canvas'/f)
                    for f in ('arenas/'+FIELD_ID+'.py', 'make.py', 'kit.py', 'canvaslib.py', 'props_blender.py', 'joinlib.py')},
                rightsStatus='PROJECT_ORIGINAL', romDerivedPixels=False, status='LOCAL_REVIEW')
    (out/'canvas.json').write_bytes((json.dumps(info, indent=2)+'\n').encode())
    print(info['frame'])


if __name__ == '__main__':
    if '--' in sys.argv:
        render(Path(sys.argv[sys.argv.index('--')+1]))
    elif sys.argv[2] == 'join':
        join(Path(sys.argv[1]))