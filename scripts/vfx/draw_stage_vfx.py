"""Original pixel overlays for the existing battle presentation events.
The authoring input is filenames and sidecar bindings. No legacy mesh or image is opened.
"""
from pathlib import Path
from PIL import Image, ImageDraw
import json, math, random, struct

ROOT = Path('assets/production/vfx-original-20261210')
PUB = Path('assets/production/public-runtime/metadata')
INK = '#31283e'
CREAM = '#fff4ce'
COLOURS = {'atkup':'#f48c54','critup':'#efbd53','defup':'#78b9fa','speedup':'#68d8c0',
           'hitup':'#f3a56a','test_buff':'#a5cf73','toleup':'#bb9ce6'}

def load(path):
    return json.loads(path.read_bytes())

def burst(d,x,y,n,reach,body):
    for i in range(n):
        a = math.tau*i/n-.32
        length = reach*(1 if i%2==0 else .67)
        def pt(r,s=0):
            return (round(x+r*math.cos(a)-s*math.sin(a)),round(y+r*math.sin(a)+s*math.cos(a)))
        d.polygon([pt(2),pt(length*.42,2),pt(length),pt(length*.47,-2)],fill=body,outline=INK)
        d.line([pt(3),pt(length*.8)],fill=CREAM)
    d.polygon([(x-3,y),(x,y-4),(x+3,y),(x,y+4)],fill=CREAM)

def glyph(d,key,colour):
    # Each buff has an identifiable silhouette at its native scale.
    polys={
      'atkup':[(17,28),(24,19),(22,17),(24,15),(26,17),(34,9),(34,14),(28,21),(30,23),(28,25),(25,23),(20,30)],
      'defup':[(14,14),(24,10),(34,14),(32,24),(28,29),(24,32),(18,27),(16,23)],
      'speedup':[(12,17),(32,11),(29,16),(34,15),(28,21),(31,21),(24,28),(16,30),(21,23),(14,25),(19,19)],
      'critup':[(24,8),(27,18),(35,15),(30,22),(36,26),(27,25),(24,32),(21,25),(13,26),(18,21),(13,18),(21,18)],
      'toleup':[(24,9),(33,18),(28,27),(24,32),(16,23),(15,18)],
      'test_buff':[(20,11),(28,11),(28,17),(34,17),(34,24),(28,24),(28,31),(20,31),(20,24),(14,24),(14,17),(20,17)]}
    if key=='hitup':
        d.ellipse((15,11,33,29),outline=INK,width=4); d.ellipse((16,12,32,28),outline=colour,width=2)
        d.line((24,8,24,32),fill=CREAM);d.line((12,20,36,20),fill=CREAM)
    else:
        pts=polys[key];d.polygon(pts,fill=colour,outline=INK,width=2)
        d.line(pts[0:2],fill=CREAM)
        if key=='defup':d.line([(19,18),(23,23),(29,16)],fill=CREAM,width=2)
    for x,y in [(7,24),(40,19),(12,12)]:
        d.line([(x-2,y+2),(x,y),(x+2,y+2)],fill=colour,width=2)

def image_for(key,stem,weather):
    if weather:
        im=Image.new('RGBA',(256,192));d=ImageDraw.Draw(im);rng=random.Random('field-'+key)
        count={'rain':82,'mist':14,'snow':61,'sandstome':73,'snowstome':88,'lightup':13,'spark':9,'wind':29,'time_pl':19}[key]
        for i in range(count):
            x=rng.randrange(256);y=rng.randrange(192);r=rng.randrange(2,8)
            if key=='rain':
                d.line((x,y,x-3,y+r+2),fill=(149,214,247,130),width=1);d.point((x-3,y+r+2),fill=(222,250,253,170))
            elif key in ('snow','snowstome'):
                d.line((x-1,y,x+1,y),fill=(222,248,255,172));d.point((x,y-1),fill=(255,255,255,202))
                if key=='snowstome':d.line((x+1,y,x+r+2,y-2),fill=(161,221,245,85))
            elif key in ('wind','sandstome','mist'):
                c={'wind':(171,247,224,85),'mist':(172,215,225,30),'sandstome':(237,184,106,118)}[key]
                w=r*(5 if key=='mist' else 2);d.line([(x,y),(x+w//2,y-2),(x+w,y-2)],fill=c,width=3 if key=='mist' else 1)
                if key=='sandstome':d.point((x+3,y+2),fill=(255,214,133,165))
            elif key=='spark':
                d.line([(x,y),(x-4,y+7),(x+1,y+6),(x-4,y+14)],fill=(247,232,159,148),width=2)
            elif key=='lightup':
                d.polygon([(x,y),(x+3,y),(x-7,y+r*3),(x-9,y+r*3)],fill=(255,229,154,55))
            else:
                d.arc((x-r*2,y-r,x+r*2,y+r),25,140,fill=(177,154,230,93),width=1)
        alpha=im.getchannel('A');alpha.putdata([round(v*min(1,x/13,(255-x)/13,y/12,(191-y)/12)) for y in range(192) for x in range(256) for v in [alpha.getpixel((x,y))]]);im.putalpha(alpha)
        return im
    im=Image.new('RGBA',(48,48));d=ImageDraw.Draw(im)
    if key in COLOURS:
        glyph(d,key,COLOURS[key]);d.arc((6,27,42,39),0,175,fill=INK,width=3);d.arc((7,27,41,38),2,173,fill=COLOURS[key],width=2)
    elif key in ('circle','circle_my','hypereffect_ring') or stem=='ip_circle':
        color={'circle':'#ea9989','circle_my':'#74d7d1','hypereffect_ring':'#dab1f8'}.get(key,'#f5ba57')
        for offset in range(0,360,90):
            d.arc((4,10,43,37),offset+6,offset+79,fill=INK,width=4)
            d.arc((5,11,42,36),offset+7,offset+78,fill=color,width=2)
            d.arc((10,15,37,32),offset+10,offset+31,fill=CREAM)
    elif key=='earth_hit':
        for x,y,r in [(11,27,6),(23,22,9),(34,29,5),(16,12,3)]:
            d.polygon([(x-r,y+3),(x-r+2,y-r),(x+1,y-r-2),(x+r,y),(x+3,y+4)],fill='#bb8656',outline=INK);d.line((x-r+2,y-r,x+1,y-r-2),fill=CREAM)
    elif key=='hypereffect' and stem=='new1':
        d.polygon([(24,3),(32,22),(24,40),(17,22)],fill='#9e77dc',outline=INK,width=2);d.polygon([(24,9),(27,22),(23,30)],fill=CREAM)
    else:
        large=key in ('hitspark_big','s_impact_b','hypereffect');burst(d,24,24,10 if large else 6,22 if large else 17,'#f7a454' if 'spark' in key else '#72d8f1')
    return im

def glb(key, filenames, names, materials, weather):
    blob=bytearray();views=[];access=[]
    def attr(rows,kind):
        flat=[v for row in rows for v in row]; offset=len(blob);blob.extend(struct.pack('<'+'f'*len(flat),*flat))
        views.append(dict(buffer=0,byteOffset=offset,byteLength=len(blob)-offset))
        access.append(dict(bufferView=len(views)-1,componentType=5126,count=len(rows),type=kind,min=list(map(min,zip(*rows))),max=list(map(max,zip(*rows)))))
        return len(access)-1
    width,height=(256,192) if weather else ((45,45) if key in ('hitspark_big','s_impact_b') else (30,30))
    left,top=(0,0) if weather else (-width/2,height/2)
    corners=[(left,top,0),(left+width,top,0),(left,top-height,0),(left+width,top-height,0)]
    order=[0,2,1,1,2,3];pos=attr([corners[i] for i in order],'VEC3');uv=attr([[(0,0),(1,0),(0,1),(1,1)][i] for i in order],'VEC2')
    mats=[dict(name=name,doubleSided=True,alphaMode='BLEND',extras={'preserveTextureAlpha':True},extensions={'KHR_materials_unlit':{}},pbrMetallicRoughness=dict(baseColorTexture=dict(index=i%len(filenames)),metallicFactor=0,roughnessFactor=1)) for i,name in enumerate(materials)]
    meshes=[dict(primitives=[dict(attributes=dict(POSITION=pos,TEXCOORD_0=uv),material=i)]) for i in range(len(mats))]
    nodes=[];samplers=[];channels=[]
    # 60 Hz event clock; animate one motion pass, including original sidecar periods.
    frames=480 if key=='spark' else 26 if key=='hypereffect' else 90 if weather else 42 if key in COLOURS else 23
    tick=attr([(i/60,) for i in range(frames)],'SCALAR')
    for i,name in enumerate(names):
        node=dict(name=name,mesh=i%len(meshes));nodes.append(node)
        if key=='hypereffect':
            a=math.tau*i/len(names);node['translation']=[round(12*math.cos(a),3),round(7*math.sin(a),3),i*.012]
        elif i:node['translation']=[0,0,i*.008]
        vals=[]
        for f in range(frames):
            t=f/(frames-1);wave=math.sin(t*math.pi)
            if weather:
                # Move particles within the cover bleed; the plane size is constant.
                vals.append((round(math.sin(t*math.tau+i)*3,4),round(wave*(4 if key in ('rain','snow','snowstome') else 1.3),4),i*.008));continue
            scale=(.65+.35*wave if key in COLOURS or 'circle' in key else .32+.92*math.sin(min(1,t*3)*math.pi*.5)-.72*t*t)
            if key=='hypereffect':scale*=.28 if i>1 else .6
            if key=='spark':scale=1
            vals.append((scale,scale,1))
        val=attr(vals,'VEC3');samplers.append(dict(input=tick,output=val,interpolation='LINEAR'));channels.append(dict(sampler=i,target=dict(node=i,path='translation' if weather else 'scale')))
    data=dict(asset=dict(version='2.0',generator='Championship original stage pixels'),extensionsUsed=['KHR_materials_unlit'],scene=0,scenes=[dict(nodes=list(range(len(nodes))))],nodes=nodes,meshes=meshes,materials=mats,
              images=[dict(uri=f) for f in filenames],samplers=[dict(magFilter=9728,minFilter=9728,wrapS=33071,wrapT=33071)],textures=[dict(source=i,sampler=0) for i in range(len(filenames))],animations=[dict(name=key,samplers=samplers,channels=channels)],buffers=[dict(byteLength=len(blob))],bufferViews=views,accessors=access)
    js=json.dumps(data,separators=(',',':')).encode();js+=b' '*(-len(js)%4)
    return struct.pack('<4sII',b'glTF',2,28+len(js)+len(blob))+struct.pack('<I4s',len(js),b'JSON')+js+struct.pack('<I4s',len(blob),b'BIN\0')+blob

if __name__=='__main__':
    allow=load(Path('docs/contracts/championship/PUBLIC_RUNTIME_ALLOWLIST.v1.json'))
    for system in load(PUB/'vfx-runtime.v1.json')['systems']:
        group=system['logicalGroup'];key=group.split('/')[1];weather=group.startswith('common/')
        folder=ROOT/group;folder.mkdir(parents=True,exist_ok=True)
        files=sorted(Path(r['path']).name for r in allow['files'] if '/'+group+'/' in r['path'] and ('vfx/licensed-runtime-v1/' in r['path'] or 'vfx-original-20261210/' in r['path']) and r['path'].endswith('.png'))
        assert files,group
        for fname in files:image_for(key,Path(fname).stem,weather).save(folder/fname,optimize=True)
        materials=[Path(f).stem for f in files]
        if key=='spark':materials=[t['materialName'] for t in load(PUB/'vfx-material.v1.json')['tracks']]
        nodes=load(PUB/'vfx-visibility.v1.json')['nodeNames'] if key=='hypereffect' else [key+'_'+str(i) for i in range(len(materials))]
        (folder/(key+'.glb')).write_bytes(glb(key,files,nodes,materials,weather))
