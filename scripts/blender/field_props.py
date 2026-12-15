"""Blender 5.2 producer. Original prop meshes, one orthographic camera per shot.

Run with blender -b --factory-startup --python-exit-code 1 -P scripts/blender/field_props.py -- <output> <family>
The saved file opens on the contact sheet. Select a named Take scene for playback.
"""
import bpy
import math
import sys
import json
from pathlib import Path
from mathutils import Vector, Matrix
from math import sin, cos, pi, radians as rad

dest = Path(sys.argv[sys.argv.index('--') + 1])
family = sys.argv[sys.argv.index('--') + 2]
dest.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.name = 'Sheet ' + family
bpy.context.preferences.filepaths.save_version = 0
prefs = bpy.context.preferences.addons['cycles'].preferences
prefs.compute_device_type = 'OPTIX'
prefs.get_devices()
gpu = False
for dev in prefs.devices:
    dev.use = dev.type == 'OPTIX'
    gpu |= bool(dev.use)

TAU = 2*pi
I = Matrix.Identity(4)
def translate(x=0, y=0, z=0):
    return Matrix.Translation((x, y, z))

def rotate(a, axis):
    return Matrix.Rotation(a, 4, axis)

def scale(x, y, z):
    return Matrix.Diagonal((x, y, z, 1))

mat_cache = {}
def mat(code):
    if code in mat_cache:
        return mat_cache[code]
    glow = code.startswith('+')
    color = code.lstrip('+')
    rgb = tuple((v/255)**2.2 for v in bytes.fromhex(color))
    m = bpy.data.materials.new('Glaze '+code)
    m.diffuse_color = (*rgb, 1)
    m.use_nodes = True
    shader = m.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value = (*rgb, 1)
    shader.inputs['Roughness'].default_value = .36
    shader.inputs['Specular IOR Level'].default_value = .21
    if glow:
        shader.inputs['Emission Color'].default_value = (*rgb, 1)
        shader.inputs['Emission Strength'].default_value = 1.35
    mat_cache[code] = m
    return m

def shape(name, verts, faces, code, transform=I, smooth=False):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([transform @ Vector(v) for v in verts], [], faces)
    mesh.materials.append(mat(code))
    if smooth:
        for f in mesh.polygons:
            f.use_smooth = True
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    group.objects.link(obj)
    obj.parent = parent
    return obj

def lathe(profile, code, pose=I, n=28, name='Turned', smooth=False, start=0, sweep=TAU):
    # Closed profiles support an open wedge (cake portions).
    full = abs(sweep-TAU)<.0001
    steps = n if full else n+1
    verts = [(r*cos(start+sweep*j/n), r*sin(start+sweep*j/n), z) for z,r in profile for j in range(steps)]
    faces = []
    for i in range(len(profile)-1):
        for j in range(n):
            a = i*steps+j
            b = i*steps+(j+1)%steps
            faces.append((a,b,b+steps,a+steps))
    if not full:
        faces += [list(range(0,len(verts),steps)),list(range(steps-1,len(verts),steps))[::-1]]
    return shape(name,verts,faces,code,pose,smooth)

def orb(c, size, code, pose=I, name='Bead', n=20):
    r = size if isinstance(size,tuple) else (size,)*3
    return lathe([(sin(a*pi/12),cos(a*pi/12)) for a in range(-6,7)],code,pose@translate(*c)@scale(*r),n,name,True)

def disk(z,r,h,code,pose=I,b=.03,n=32):
    b = min(b,h*.44,r*.5)
    return lathe([(z,0),(z,r-b),(z+b,r),(z+h-b,r),(z+h,r-b),(z+h,0)],code,pose,n)

def tube(path, r, code, pose=I, name='Trim', loop=False):
    n=8
    pts = list(map(Vector,path))
    L=len(pts)
    verts=[]
    faces=[]
    axis=None
    radii = r if isinstance(r,list) else [r]*L
    for i,p in enumerate(pts):
        d=(pts[(i+1)%L if loop else min(i+1,L-1)]-pts[i-1 if i or loop else 0]).normalized()
        if axis is None:
            axis=Vector((0,0,1)) if abs(d.z)<.9 else Vector((0,1,0))
        norm=d.cross(axis).normalized()
        axis=norm.cross(d).normalized()
        verts += [p+(axis*cos(TAU*j/n)+norm*sin(TAU*j/n))*radii[i] for j in range(n)]
        if i or loop:
            a=((i-1)%L)*n
            b=i*n
            faces += [(a+j,a+(j+1)%n,b+(j+1)%n,b+j)for j in range(n)]
    if not loop: faces += [list(reversed(range(n))),list(range((L-1)*n,L*n))]
    return shape(name,verts,faces,code,pose,True)

def ring(z, radius, width, code, pose=I, span=TAU, a=0):
    loop=abs(TAU-span)<.001
    tube([(radius*cos(a+span*i/40),radius*sin(a+span*i/40),z) for i in range(40 if loop else 41)],width,code,pose,'Orbit',loop)

def slab(c, half, code, pose=I, bevel=.045):
    x,y,z=half
    obj=shape('Panel',[(a*x,b*y,d*z) for d in (-1,1)for b in (-1,1)for a in (-1,1)],
        [(0,2,3,1),(4,5,7,6),(0,1,5,4),(1,3,7,5),(3,2,6,7),(2,0,4,6)],code,pose@translate(*c))
    if bevel:
        mod=obj.modifiers.new('Soft edge','BEVEL')
        mod.width=min(bevel,min(half)*.9)
        mod.segments=2

def badge(points,y,code,pose=I):
    L=len(points)
    shape('Badge',[(x,yy,z)for yy in (y,y+.055) for x,z in points],
        [list(range(L)),list(reversed(range(L,2*L)))]+[(i,(i+1)%L,L+(i+1)%L,L+i)for i in range(L)],code,pose)

def star(x,y,z,r,code,pose=I):
    badge([(r*(1 if i%2==0 else .38)*sin(i*pi/4),r*(1 if i%2==0 else .38)*cos(i*pi/4)) for i in range(8)],0,code,pose@translate(x,y,z)@rotate(rad(-32),'X'))

bolt=[(-.04,.32),(.23,.32),(.05,.065),(.21,.065),(-.16,-.34),(-.04,-.045),(-.22,-.045)]
ink='201632'
cream='FFEAC1'
gold='F89521'
amber='FFCA47'
ice='+7AFFF8'

def ham(code, bite, pose=I, phase=0):
    meat,crust,band,shine=[
        ('D74A16','852314','FB8026','FFCB65'),
        ('55A523','285326','A0D32F','EEFF81'),
        ('F5A009','B54908','FFCD27','FFF8A1'),
        ('805237','472625','B57543','B8AD6D')][code]
    # Bone-in rolled roast. Local X is its long axis.
    p=pose@rotate(rad(32),'Z')@rotate(rad(-13),'Y')
    tube([(-1.23,0,0),(1.23,0,0)],.107,'F7D8A4',p)
    for s in (-1,1):
        for sign in (-1,1):
            orb((s*1.185,sign*.085,sign*.081),(.136,.131,.14),cream,p,'Knuckle')
    far=.922-.425*bite
    mid=(far-.9)/2
    length=far+.9
    q=p@translate(mid)@rotate(rad(90),'Y')
    r=(.74 if code in (0,3) else .69)*(1-bite*.048)
    def radius(u):
        return r*(.932+.074*cos((u-.46)*pi*1.75)+.016*sin(u*14))
    profile=[(-length/2,0),(-length/2,.41*r),(-length/2+.04,.65*r)]
    profile+=[((i/20-.5)*length,radius(i/20)*min(1,.69+min(i,20-i)*.115))for i in range(1,20)]
    profile+=[(length/2,r*.5),(length/2,0)]
    lathe(profile,meat,q,28,'Roast',True)
    disk(-length/2-.012,r*.535,.035,crust,q,.012)
    ring(-length/2-.022,r*.354,.038,band,q)
    for j in range(4):
        u=.18+.21*j
        if u*1.822>length-.11:continue
        z=u*1.822-length/2
        w=radius((z+length/2)/length)
        ring(z,w-.019,.045,crust,q,4.74,.34)
        ring(z+.052,w-.012,.029,band,q,3.0,2.09)
    for x in [-.41,-.13,.23]:
        if x<far-.14:
            orb((x,-.402*r,.886*r),(.077,.072,.042),shine,p,'Glaze')
    if bite:
        disk(length/2-.018,.59*r,.045,band,q)
        for j in range(3):
            a=2.7+j*1.24
            orb((far-.02,.45*r*sin(a),.47*r*cos(a)),(.095,.15,.13),band,p,'Torn edge')
    if code==3:
        for j,x in enumerate([-.62,-.25,.16,.55]):
            if x+.14>far:continue
            for k,t in enumerate((.64,1.31)):
                if family=='pantry' and pose.to_scale().x<.8 and (j+k)%2==1:continue
                a=t+.15*sin(4*j)
                mount=p@translate(x,-r*sin(a),r*cos(a))@rotate(a,'X')
                bloom(mount,.241 if (j+k)%2==0 else .146,phase if j+k==0 else 0)
    if code==1:
        for j,x in enumerate([-.53,min(.31,far-.16)]):
            z=-.29-.08*j
            tube([(x,-r*.72,.14),(x+.06,-r*.89,-.06),(x,-r*.8,z)],[.105,.082,.091],'8721AF',p)
            orb((x,-r*.8,z),.137,'CE48F6',p)
        orb((-.45,.04,r+.08),.15,'A3E41E',p)
        orb((-.15,.09,r+.19),.078,'D4FF70',p)
    if code==2:
        face=p@translate(mid,-.865*r,.4*r)@rotate(rad(-32),'X')
        badge(bolt,0,'91300C',face@scale(1.34,1,1.4))
        badge(bolt,-.07,'+FFFBD0',face@scale(.91,1,1.04))

def model_food(name,i):
    ham({'meat-large':0,'meat-poison':1,'meat-paralysis':2}[name],i,translate(0,0,.8))


def pastry(code, pose, serving, off):
    # The front-facing wedge opens from the right.
    cut = serving*TAU*.218
    start = -.88
    sponge,frost,jam = ('AD9164','91AAA0','6D535C') if off else ('F7A449','FFEBDB','BC0E34')
    for i,(z,h,r,c) in enumerate([(.2,.25,.815,sponge),(.45,.106,.83,jam),(.556,.164,.817,sponge),(.72,.12,.85,frost)]):
        lathe([(z,0),(z,r-.04),(z+.03,r),(z+h-.025,r),(z+h,r-.034),(z+h,0)],c,
              pose,40,'Slice',False,start,TAU-cut)
    for i in range(10):
        t=start+TAU*(i+.5)/10
        if t>start+TAU-cut:continue
        x,y=cos(t),sin(t)
        orb((.783*x,.783*y,.77),(.081,.081,.085+.066*(i%3==0)),frost,pose)
    for i in range(6):
        a=-.36+TAU*i/6
        if ((a-start)%TAU)>TAU-cut-.09:continue
        x,y=.576*cos(a),.576*sin(a)
        orb((x,y,.85),(.171,.171,.08),frost,pose)
        q=pose@translate(x,y,.89)@rotate(.19,'Y')
        lathe([(0,0),(.025,.11),(.11,.158),(.238,.104),(.29,.02),(.29,0)],jam,q,14,'Berry',True)
        orb((-.065,-.079,.194),.032,'FFD6AA',q)
        for s in [-1,1]:
            orb((x+s*.11,y+.04,.907),(.09,.06,.04),'49852F',pose)
    if not serving and not off:
        for x in [-.18,.14]:
            q=pose@translate(x,.12,0)
            disk(.84,.054,.36,'4BBCC8' if x<0 else 'FF5F91',q)
            orb((0,0,1.31),(.058,.058,.102),'+FF9A1C',q)

active_spores = []

def bloom(pose, radius, phase):
    # A few colonies on the remaining edible surface. Never on the cut-away part.
    plate = pose @ scale(radius,radius,radius)
    orb((0,0,.01),(1,.74,.24),'405934',plate,'Mould')
    orb((-.18,.12,.14),(.66,.57,.22),'84A84D',plate,'Moss')
    orb((.42,-.31,.24),(.35,.32,.26),'D5E592',plate,'Spore')
    moving=orb((-.4,.25,.25+.32*phase),(.27+.25*phase,.30+.12*phase,.22+.55*phase),'D2DC9D',plate,'Spore')
    if phase:
        # Export the precise moving area in camera pixels. The companion
        # image can then share the first pose's static sample noise.
        verts=[tilt.to_3x3().transposed() @ v.co for v in moving.data.vertices]
        xs=[tile/2+v.x*pixels for v in verts]
        ys=[tile/2+(.84-v.y)*pixels for v in verts]
        active_spores.append([parent.name,min(xs),min(ys),max(xs),max(ys)])


def tablet(bite, off, phase):
    # Score groove and progressively deeper scallops in a compressed round tablet.
    pose = rotate(rad(34),'Z') @ rotate(rad(17),'X') @ translate(0,0,.23)
    stone = 'AAA784' if off else 'FFF1DB'
    edge = '716F58' if off else 'D5A787'
    groove = '565643' if off else 'AE795A'
    # Cross-sections along the score. The bite removes actual volume from the right.
    n=48
    verts=[]
    def limits(y):
        r=math.sqrt(max(0,1-y*y))
        cut=(1.1,.61,.09,-.41)[bite]
        right=min(r,cut+.065*cos(14*y)+.035*sin(7*y)+.15*y*y) if bite else r
        return -r,max(-r,right)
    def rim(t):
        y=math.sin(t)
        l,r=limits(y)
        return (r if math.cos(t)>=0 else l,y)
    for z,s in [(0,.91),(.045,.996),(.29,1),(.377,.94),(.4,.885)]:
        for j in range(n):
            x,y=rim(TAU*j/n)
            verts.append(((x+.52*bite/3)*s-.52*bite/3,y*s,z))
    faces=[]
    for k in range(4):
        for j in range(n):
            a,b=k*n+j,k*n+(j+1)%n
            faces.append((a,b,b+n,a+n))
    faces.extend((list(range(n))[::-1],list(range(4*n,5*n))))
    ob=shape('Chewable tablet',verts,faces,stone,pose)
    ob.data.materials.append(mat(edge))
    for poly in ob.data.polygons[:2*n]:poly.material_index=1
    l,r=limits(0)
    if r-l>.4:
        tube([(l+.098,0,.40),(r-.097,0,.40)],.03,groove,pose,'Score')
        tube([(l+.12,-.045,.403),(r-.12,-.045,.403)],.019,'DED8A4' if off else 'FFFFF2',pose,'Lip')
    if off:
        for j,(x,y,radius) in enumerate([(-.688,.206,.184),(-.52,-.32,.14),(.02,.41,.17),(.49,-.23,.23),(.61,.31,.11)]):
            if j==0 or x+radius<limits(y)[1]:
                bloom(pose@translate(x,y,.405),radius,phase if j==0 else 0)


def pantry(name, index):
    off=index>=4
    portion=(index-4)//2 if off else index
    phase=index%2 if off else 0
    if name=='protein':
        tablet(portion,off,phase)
    elif name=='meat':
        ham(3 if off else 0,portion,translate(0,0,.8),phase)
    else:
        model_table(name,portion,spoiled=off,phase=phase)


def model_table(name,i,spoiled=None,phase=0):
    off=i>=4 if spoiled is None else spoiled
    serving=0 if i>=4 else i
    if name=='waste':
        # Broad, low, tapered coil, dark tip. The fly is a separate moving shape.
        pts=[];rr=[]
        for j in range(106):
            t=j/105
            a=2.6+t*TAU*2.63
            radius=.55*(1-t**1.3)
            pts.append((radius*cos(a)-.21*t**14,radius*sin(a),.25+t*.89+.31*t**9))
            rr.append((.316-.121*t)*(1-t**13))
        tube(pts,rr,'80503A',I,'Coil')
    else:
        tray=I
        lathe([(.04,0),(.04,.72),(.085,1),(.145,1.08),(.21,1.08),(.23,1.0),(.18,.88),(.17,0)],'F9F3DA',tray,40,'Porcelain')
        ring(.166,1.067,.041,'DB7918')
        ring(.205,.95,.02,'3A6B89')
        if name=='cake':
            pastry(name,I,serving,off)
            if off and spoiled is not None:
                # Only locations within this serving's angular span.
                for j in range(4):
                    a=-.88+.43+j*1.45
                    if a+.24<-.88+TAU*(1-serving*.218):
                        bloom(translate(.35*cos(a),.35*sin(a),.85),.142,phase if j==0 else 0)
                for t in ((.35,.61) if serving else ()):
                    a=-.88
                    bloom(translate(t*cos(a),t*sin(a),.615)@rotate(a,'Z')@rotate(rad(90),'X'),.112,phase)
        else:
            for j in range(12):
                a=j*TAU/12
                q=rotate(a,'Z')@translate(.69,0,.224)
                if j%4<serving:continue
                orb((0,0,0),(.215,.185,.105),'688453' if off else ['63A530','85B52A','77A123'][j%3],q)
                if j%2==1:orb((0,.1,.126),.114,'948056' if off else 'ED3825',q)
            for j in range(3):
                if j<serving:continue
                q=translate(.16*(j-1),.21*(j-1),.49+.085*(j-serving))@rotate(rad(8-32*j),'Z')@scale(.51,.41,.45)
                ham((3 if spoiled is not None else 1) if off else 0,0,q,phase)
            if serving==3:ham(3 if off else 0,3,translate(-.1,0,.39)@scale(.55,.52,.47),phase)
        if serving:
            for j in range(serving+2):
                orb((.66*cos(j*1.34),-.58+.25*sin(j*1.11),.221),(.061,.041,.038),'CA6C33')
        if off and spoiled is None:
            for j in range(3):
                orb((-.38+.28*j,-.65,.62+.053*j),(.148,.072,.106),'445D43')
    if (off and spoiled is None) or name=='waste':
        fly=translate(.59-.29*(i%2),.05,1.26+.15*(i%2))
        orb((0,0,0),.075,ink,fly)
        for s in (-1,1):orb((s*.083,0,.072),(.072,.05,.078),'A9D4F6',fly)

navy='192546'
steel='45547D'
cerulean='189FC3'
def model_device(name,i):
    if name=='decoy-evolved':
        # A watermelon rocker on a striped coil and a brass counterweight.
        a=TAU*(i/8 if i<8 else (i-8)/10 if i<18 else (i-18)/6)
        swing=.18*sin(a)*(1.7 if 8<=i<18 else 1)
        hop=max(0,sin(a))*(.21 if i<8 else .39)
        lathe([(0,0),(0,.51),(.09,.57),(.19,.49),(.23,.32),(.23,0)],navy)
        ring(.14,.513,.046,amber)
        tube([(.15*cos(j*TAU/10),.15*sin(j*TAU/10),.23+(.31+hop)*j/20)for j in range(21)],.048,ice)
        p=translate(0,0,.48+hop)@rotate(swing,'Y')@rotate(.24*cos(a),'Z')
        for y,r,col in [(0,1,'11895C'),(-.016,.89,'A7E13C'),(-.028,.82,'FFE7A0'),(-.042,.755,'EF2840')]:
            z=1.18
            verts=[(sin(j*.94/16)*r*1.23,z-cos(j*.94/16)*r*1.2)for j in range(-16,17)]
            badge(verts+[(0,z)],y-.12,col,p)
        for x,z in [(-.34,.59),(.34,.59),(0,.76),(-.12,.42),(.12,.42)]:
            orb((x,-.178,z),(.049,.046,.081),ink,p)
        orb((0,-.06,1.18),.063,'FFEF99',p)
    elif name.startswith('lamp'):
        yellow=name=='lamp-yellow'
        neon='+FFDC48' if yellow else '+40DFFF'
        lens='FFAB09' if yellow else '1369ED'
        t=TAU*i/12
        disk(.02,.85,.18,navy)
        disk(.18,.76,.13,steel)
        ring(.175,.79,.05,amber if yellow else 'F35FAC')
        ring(.302,.605,.044,neon)
        disk(.29,.435,.045,ink)
        disk(.335,.213,.07,neon)
        z=1.15+.153*sin(t)
        orb((0,0,z),.493,lens)
        ring(z,.49,.04,neon,translate(0,0,z)@rotate(rad(17)*sin(t),'Y')@translate(0,0,-z))
        orb((-.189,-.322,z+.298),(.115,.075,.089),'+FFFEDB')
        for j in range(3):
            u=t+TAU*j/3
            star(.723*cos(u),.63*sin(u),z+.395*sin(u*2),.061+.036*cos(u),neon)
    else:
        # Separate floor, front rails, overhead rings and lights. All share one fixed camera.
        if i==10:return
        if i<=9 or i>=37:
            t={37:.72,38:.86}.get(i,min(i/6,1))
            disk(0,1.24,.15,navy)
            ring(.15,1.17,.072,steel)
            disk(.145,1.11,.058,'224561')
            ring(.2,1.02,.041,cerulean)
            if i:
                disk(.207,.98,.04,'15415E')
                ring(.244,.79,.028,ice)
                for j in range(6):
                    q=rotate(j*TAU/6+t,'Z')
                    slab((0,.695,.265),(.105,.16,.025),'+DFFF59',q)
            else:
                for j in range(4):
                    q=rotate(j*pi/2,'Z')
                    slab((0,.56,.23),(.22,.31,.055),steel,q)
                disk(.28,.345,.076,navy)
                ring(.345,.295,.044,ice)
            return
        if i==36:
            ring(.24,1.192,.055,ice,span=pi,a=pi)
            return
        rail=i<=22
        t=(i-10)/12 if rail else (i-22)/13
        lift=min(1,t*1.46)
        H=.21+1.47*(1-(1-lift)**2)+.064*sin(t*TAU*2)
        if rail:
            for angle in [-.04,pi+.04,pi+.82,TAU-.82]:
                q=rotate(angle,'Z')@translate(1.139,0,0)
                disk(.2,.067,H-.167,navy,q)
                disk(.2,.044,H-.143,cerulean,q@translate(0,-.046,0))
                disk(.21,.094,.19,amber,q)
            # The central viewing window stays clear even for the smallest resident.
            for a in (pi,TAU-.82):
                ring(.31+.41*(H-.27),1.13,.047,cerulean,span=.82,a=a)
            if t>.57:
                p=translate(.775,-.85,.24+.37*H)@scale(.88,.88,.88)
                slab((0,0,0),(.213,.073,.163),navy,p)
                slab((0,-.065,0),(.168,.05,.123),amber,p)
                orb((0,-.12,.01),.053,ink,p)
        else:
            ring(H,1.133,.093,navy)
            ring(H+.03,1.147,.056,ice)
            for j in range(4):
                q=rotate(pi*j/2,'Z')@translate(1.137,0,H)
                disk(-.07,.119,.144,amber,q)
            if t<.8:
                for j in range(3):
                    u=t*TAU+j*TAU/3
                    star(cos(u),sin(u),H+.08,.13,'+FFDF7A')



def model_signal(name,i):
    # Fantasy props only. Visual cues follow the existing game phases.
    prime=i>=7
    t=TAU*((i-7)/6 if prime else i/7)
    if name=='mine-giant':
        p=I
        for x in (-.902,.902):
            slab((x,0,.248),(.176,.457,.228),navy,p,.089)
            slab((x,0,.449),(.132,.322,.056),steel,p)
            slab((x,0,.521),(.078,.183,.031),'+FF5142'if prime else '+5DECE3',p)
        slab((0,0,.225),(.877,.421,.175),steel,p)
        slab((0,0,.403),(.82,.387,.077),ink,p)
        for j in range(-2,3):
            q=p@translate(j*.314,0,.481)
            badge([(-.155,-.08),(.003,-.08),(.154,.076),(-.002,.076)],0,'FFDD42',q@rotate(-pi/2,'X')@scale(1,.91,4.1))
            badge([(-.158,-.081),(.008,-.081),(.155,.075),(-.002,.075)],-.419,amber,q)
        slab((0,-.44,.22),(.76,.025,.049),navy,p)
        slab((.49*cos(t),-.47,.232),(.136,.027,.034),'+FF6243' if prime else ice,p)
        if prime:star(.42*sin(t),-.14,.81,.134,'+FFF196')
        return
    kind=name.split('-')[1]
    cols={'normal':('302952','FF782B'),'sleep':('812FC8','F6CBFF'),
          'paralysis':('FFAF0B','FFF176'),'flash':('136AEC','A6FAFF')}
    c,edge=cols[kind]
    r=.652+(.04*sin(t) if prime else .012*sin(t))
    orb((0,0,r),r,c)
    q=translate(0,0,r)@rotate(rad(-31),'X')
    ring(0,r,.036,edge,q@rotate(rad(57),'X')@rotate(-.35,'Y'))
    face=q@translate(0,-r,0)
    orb((0,0,0),(.343,.056,.343),navy,face)
    if kind=='paralysis':badge(bolt,-.078,'+FFDC37',face@scale(.8,1,.8))
    elif kind=='sleep':
        orb((0,-.062,0),(.237,.024,.232),'+FFE3EC',face)
        orb((.099,-.084,.061),(.203,.017,.193),navy,face)
    else:
        star(0,-.065,0,.265,'+FFF484' if kind=='normal' else ice,face@rotate(rad(32),'X'))
    orb((-.372,-.376,r+.363),(.111,.065,.093),'FFFBB9')
    q=translate(0,0,2*r-.049)@rotate(rad(19),'Y')
    disk(0,.231,.156,navy,q)
    ring(.134,.194,.041,amber,q)
    u=.46+.095*sin(t)
    tube([(0,0,.15),(.045,0,.317),(.196,0,.365),(.24,0,.322)],.046,'D4742F',q)
    star(.24,-.07,.327,.19+.054*cos(t),'+FF7138',q)
    star(.24,-.093,.327,.106,'+FFFFA0',q)
    star(u,.035,.516-.09*sin(t),.055+.023*sin(t),'+FFE167',q)
    if prime:star(-.184,-.096,.445,.105+.029*cos(t),'+FFF089',q)


def lighting(s, width, height):
    s.render.engine='CYCLES'
    s.cycles.device='GPU' if gpu else 'CPU'
    s.cycles.samples=36 if family=='pantry' else 12
    s.cycles.max_bounces=2
    s.cycles.seed=37
    s.cycles.use_denoising=False
    s.cycles.use_adaptive_sampling=False
    s.render.film_transparent=True
    s.render.resolution_x=width
    s.render.resolution_y=height
    s.render.resolution_percentage=100
    s.render.image_settings.file_format='PNG'
    s.render.image_settings.color_mode='RGBA'
    s.view_settings.view_transform='Standard'
    world=bpy.data.worlds.new('Blue fill')
    world.color=(.37,.39,.57)
    s.world=world
    for name,angle,power,rgb in [('Honey',(-32,-38,0),3.8,(1,.88,.78)),('Rim',(65,25,0),2.8,(.67,.81,1))]:
        sun=bpy.data.lights.new(name,'SUN')
        sun.energy=power
        sun.angle=rad(11)
        sun.color=rgb
        lamp=bpy.data.objects.new(name,sun)
        s.collection.objects.link(lamp)
        lamp.rotation_euler=tuple(map(rad,angle))
    lens=bpy.data.cameras.new('Portrait')
    lens.type='ORTHO'
    lens.ortho_scale=max(width,height)/pixels
    lens.clip_end=450
    cam=bpy.data.objects.new('Look',lens)
    s.collection.objects.link(cam)
    cam.matrix_world=tilt@translate(0,0,140)
    s.camera=cam

def bake(plans):
    global group,parent
    cols=math.ceil(math.sqrt(sum(len(keys) for keys in plans.values())))
    rows=math.ceil(sum(len(keys)for keys in plans.values())/cols)
    lighting(scene,cols*tile,rows*tile)
    cells=[]
    for name,keys in plans.items():
        for i in keys:
            idx=len(cells)
            group=bpy.data.collections.new(f'{name}-{i:02d}')
            scene.collection.children.link(group)
            parent=bpy.data.objects.new(group.name,None)
            group.objects.link(parent)
            parent.location=tilt.to_3x3() @ Vector(((idx%cols-cols/2+.5)*spacing,(rows/2-idx//cols-.5)*spacing-.84,0))
            if family=='roast':model_food(name,i)
            elif family=='table':model_table(name,i)
            elif family=='pantry':pantry(name,i)
            elif family=='device':model_device(name,i)
            elif family=='signals':model_signal(name,i)
            cells.append([name,i,idx%cols,idx//cols])
    scene.render.filepath=str(dest/(family+'.png'))
    scene.render.use_file_extension=True
    scene.world['production']='Original geometry / Cycles orthographic prop study'
    # Per-family editable playback scenes instance the same authored meshes.
    for name,keys in plans.items():
        take=bpy.data.scenes.new('Take '+name)
        take.render.fps=12
        take.frame_end=len(keys)
        lighting(take,tile,tile)
        for k,i in enumerate(keys):
            src=bpy.data.collections[f'{name}-{i:02d}']
            ob=bpy.data.objects.new('Pose '+str(i),None)
            take.collection.objects.link(ob)
            ob.instance_type='COLLECTION'
            ob.instance_collection=src
            ob.location=-src.objects[0].location+tilt.to_3x3()@Vector((0,-.84,0))
            for f,hide in [(0,True),(k+1,False),(k+2,True)]:
                ob.hide_render=ob.hide_viewport=hide
                ob.keyframe_insert(data_path='hide_render',frame=f)
                ob.keyframe_insert(data_path='hide_viewport',frame=f)
        take.frame_set(1)
    bpy.ops.wm.save_as_mainfile(filepath=str(dest/(family+'.blend')),compress=True)
    (dest/(family+'.json')).write_text(json.dumps(dict(tile=tile,pixels=pixels,cells=cells)),encoding='utf8')
    if family=='pantry':
        (dest/'spores.json').write_text(json.dumps(active_spores),encoding='utf8')
    print('SHEET',family,len(cells),'OptiX',gpu,flush=True)
    bpy.ops.render.render(write_still=True)

tilt=rotate(rad(57),'X')
tile=240
spacing=4.8
pixels=tile/spacing
if family=='roast':
    bake({n:range(4)for n in ('meat-large','meat-poison','meat-paralysis')})

elif family=='pantry':
    bake({n:range(12) for n in ('meat','protein','feast','cake')})
elif family=='table':
    bake({'cake':range(6),'feast':range(6),'waste':range(2)})
elif family=='device':
    bake({'lamp-yellow':range(12),'lamp-blue':range(12),'decoy-evolved':range(24),'prison':range(39)})
elif family=='signals':
    bake({name:range(13)for name in ('bomb-normal','bomb-sleep','bomb-paralysis','bomb-flash','mine-giant')})
