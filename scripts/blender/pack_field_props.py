"""Pack the original Blender film into the game's existing HD-2D cells.

The input is the Blender output directory. No game pictures are inputs. All the
alignment is in relation to a fixed origin, never a per-frame visible bounding box.
"""
from pathlib import Path
import argparse
import hashlib
import io
import json
import numpy as np
from PIL import Image, ImageFilter

parser = argparse.ArgumentParser()
parser.add_argument('source', type=Path)
parser.add_argument('--apply', action='store_true')
parser.add_argument('--pantry', action='store_true',help='Update only ranch food from the pantry sheet')
args = parser.parse_args()
source = args.source
root = Path(__file__).resolve().parents[2]
items = root/'assets/production/items'
floor = items/'ranch-food-r1'
lures = items/'hunt-placed-r1'

def read(path):
    return json.loads(path.read_text(encoding='utf8'))

def digest(b):
    return hashlib.sha256(b).hexdigest()

def write(path,value):
    if args.apply:
        path.write_text(json.dumps(value,ensure_ascii=False,indent=2)+'\n',encoding='utf8',newline='\n')

table=read(floor/'manifest.json')
icon=read(items/'icon-style-r1/manifest.json')
index=read(items.parent/'ART_PRODUCTION_INDEX.json')
placed=read(lures/'manifest.json')
art={row['path']:row for row in icon['files']}
banks={b['name']:b['cells'] for b in placed['banks']}
receipts=[]
# pixels per Blender sample, and the Y coordinate of the picture pivot on the film.
def projection(name):
    if name=='meat':return .66,155
    if name=='protein':return .59,172
    if name=='button':return 2,40
    if name=='meat-large':return .808,175
    if name.startswith('meat-'):return .525,159
    if name.startswith('lamp'):return 1.02,176
    if name.startswith('bomb'):return .88,164
    return {'decoy-evolved':(.74,171),'mine-giant':(1.12,131),'prison':(1.53,162),
            'waste':(.80,164),'feast':(.934,185),'cake':(.934,185)}[name]

def emit(img,name,cell,wh,anchor,step=2):
    # Downsample in premultiplied alpha. A one-pixel warm outline keeps the
    # light bone tips and neon rails visible on snow and sand.
    w,h=wh
    ratio,base=projection(name)
    sz=round(img.width*ratio/step)
    film=img.resize((sz,sz),Image.Resampling.LANCZOS)
    pixels=np.array(film)
    rgb=pixels[:,:,:3].astype('float32')
    rgb=np.clip((rgb-104)*1.16+110,0,255)
    if step==1:
        # The ranch camera samples a plate at about 54 pixels across. Emphasize
        # occlusion between the layers to keep icing, glaze and berries distinct.
        blurred=np.array(film.convert('RGB').filter(ImageFilter.GaussianBlur(2.15)))
        rgb=np.clip(rgb+1.16*(pixels[:,:,:3].astype('float32')-blurred),0,255)
        rgb=np.clip((rgb-124)*1.14+117,0,255)
    rgb=np.minimum(255,np.floor(rgb/13+.5)*13)
    alpha=Image.fromarray(np.where(pixels[:,:,3]>114,255,0).astype('uint8'))
    pixels[:,:,:3]=rgb.astype('uint8')
    pixels[:,:,3]=np.array(alpha)
    outline=Image.new('RGBA',(sz,sz),(41,20,43) if name.startswith('meat') or name in ('cake','feast','waste')else (23,19,50))
    outline.putalpha(alpha.filter(ImageFilter.MaxFilter(5 if step==1 else 3)))
    outline.alpha_composite(Image.fromarray(pixels))
    cx,cy=anchor
    x=round(cx/step-sz/2)
    y=round(cy/step-base*sz/img.height)
    frame=Image.new('RGBA',(w,h))
    raw=outline.resize((sz*step,sz*step),Image.Resampling.NEAREST)
    box=raw.getbbox()
    if box:
        left,top,right,bottom=box
        assert left+x*step>=0 and top+y*step>=0 and right+x*step<=w and bottom+y*step<=h,(name,cell,box,x*step,y*step,wh)
    else:
        assert name=='prison' and cell==10
    frame.alpha_composite(raw,(x*step,y*step))
    return frame

def publish(frame,row,artist):
    buf=io.BytesIO()
    frame.save(buf,format='WEBP',lossless=True,method=6)
    b=buf.getvalue()
    path=row['src']
    target=root/path if args.apply else source/'preview'/path
    target.parent.mkdir(parents=True,exist_ok=True)
    target.write_bytes(b)
    row['sha256']=digest(b)
    artist['sha256']=row['sha256']
    rgba=frame.tobytes()
    artist['masterSha256']=digest(rgba)
    receipts.append((path,digest(rgba),row['sha256'],len(b),frame.getbbox()))

credits='Original Blender 5.2 geometry, Cycles lighting and orthographic pixel bake by scripts/blender/field_props.py and scripts/blender/pack_field_props.py. The master hash is over the baked RGBA plane in raster order. No ROM frame, research-library file or external artwork was used.'

def write_table():
    write(floor/'manifest.json',table)
    fields='src sha256 role pose nativeWidth nativeHeight nativeAnchorX nativeAnchorY'.split()
    write(root/'src/data/championship/ranch-food-cells.v1.json',
          dict(schemaVersion=1,cells=[{k:v[k] for k in fields} for v in table['cells']],
               scenery=[{k:v[k] for k in fields} for v in table['scenery']]))
    for row in index['entries']:
        if row.get('manifestPath')!='assets/production/items/ranch-food-r1/manifest.json':
            continue
        row['manifestSha256']=digest((floor/'manifest.json').read_bytes())
        row['count']=len(table['cells'])+len(table['scenery'])
        row['scope']=table['scope']


def pack_pantry():
    # Bake only the field dishes. Keep the original inventory and the hunt banks.
    recipe=read(source/'pantry.json')
    sheet=Image.open(source/'pantry.png').convert('RGBA')
    spores=read(source/'spores.json')
    still={}
    s=recipe['tile']
    # Do not change the previously approved fresh platter/cake or the waste.
    originals={(v['role'],v['pose']):v for v in table['cells']}
    cells=[]
    bases={}
    for name,i,x,y in recipe['cells']:
        assert name in ('meat','protein','feast','cake') and 0<=i<12
        spoiled=i>=4
        portion=(i-4)//2 if spoiled else i
        role=name+'-rot' if spoiled else name
        pose=i-4 if spoiled else i
        if not spoiled and name in ('feast','cake'):
            row=originals[name,i]
            assert digest((root/row['src']).read_bytes())==row['sha256']
            image=Image.open(root/row['src']).convert('RGBA')
        else:
            row=dict(role=role,pose=pose,src=f'assets/production/items/ranch-food-r1/{role}-{pose}.webp',
                     nativeWidth=32,nativeHeight=32,nativeAnchorX=16,nativeAnchorY=27)
            tile=sheet.crop((s*x,s*y,s*x+s,s*y+s))
            if spoiled and pose%2:
                # Keep the body, bone and porcelain pixel-stable. Only sample
                # the animated mesh regions of the paired render.
                base=still[name,portion].copy()
                for key,left,top,right,bottom in spores:
                    if key!=f'{name}-{i:02d}':
                        continue
                    bounds=(int(left)-3,int(top)-3,int(right)+4,int(bottom)+4)
                    base.paste(tile.crop(bounds),bounds)
                tile=base
            elif spoiled:
                still[name,portion]=tile
            image=emit(tile,name,i,(128,128),(64,108),1)
            publish(image,row,row)
        cells.append(row)
        if not spoiled:
            # Measure the contact in the lowest 35% of the silhouette.
            left,top,right,bottom=image.getbbox()
            base=image.crop((0,round(bottom-(bottom-top)*.35),128,bottom)).getbbox()
            bases[name,portion]=[(base[0]+base[2]-128)/8,(bottom-108)/4,(base[2]-base[0])/8]
    assert len(cells)==48 and len(bases)==16
    assert len({row['sha256'] for row in cells})==48, 'duplicate pantry art'
    table['cells']=cells
    table['note']='Four remaining portions per food. Fresh pose = portion. Spoiled pose = 2 * portion + phase. The fly moves independently.'
    table['scope']='Field food portions, spoilage and dropping poses only. Retain original daily care UI.'
    table['provenance']=credits
    # Same ground contact before and after spoiling. Neither the spores nor
    # the fly can displace the cast shadow. A plate has a fixed contact.
    path=root/'src/data/championship/raising-care-ground.v1.json'
    rows=[r for r in read(path)['rows'] if r[0].startswith('waste-')]
    for v in cells:
        name=v['role'].split('-')[0]
        portion=v['pose']//2 if v['role'].endswith('-rot') else v['pose']
        contact=bases[name,portion] if name in ('meat','protein') else [0.,1.,13.5]
        rows.append([f"{v['role']}-{v['pose']}",*contact])
    if args.apply:
        path.write_text('{\n  "schemaVersion": 1,\n  "rows": [\n    '+
                        ',\n    '.join(json.dumps(row) for row in rows)+'\n  ]\n}\n',encoding='utf8',newline='\n')
    write_table()
    write(items.parent/'ART_PRODUCTION_INDEX.json',index)
    write(source/'receipt.json',receipts)
    print(len(cells),'portions including',len(receipts),'baked cells',sum(r[3] for r in receipts),'new bytes')


if args.pantry:
    pack_pantry()
    raise SystemExit

has_pantry=any(v['role']=='protein' for v in table['cells'])
table['scenery']=[]
tiles={}
for family in ('roast','table','device','signals'):
    sheet=Image.open(source/(family+'.png')).convert('RGBA')
    recipe=read(source/(family+'.json'))
    s=recipe['tile']
    for name,i,x,y in recipe['cells']:
        if name=='waste':
            row=dict(src=f'assets/production/items/ranch-food-r1/dropping-{i}.webp',pose=i)
            table['scenery'].append(row)
            # Native placements, retained separately from the toolbar pictures.
            wh,anchor=(96,128),(48,108)
            row.update(role='waste',nativeWidth=24,nativeHeight=32,nativeAnchorX=12,nativeAnchorY=27)
            artist=row
        elif name in ('cake','feast'):
            if has_pantry:continue
            row=next(v for v in table['cells'] if v['role']==name+('-rot' if i>=4 else '') and v['pose']==i%4)
            artist=row
            wh,anchor=(128,128),(64,108)
        else:
            row=banks[name][i]
            assert row['cell']==i
            artist=art[row['src']]
            wh=(row['rasterWidth'],row['rasterHeight'])
            anchor=tuple(v*4 for v in row['origin'])
        tile=sheet.crop((s*x,s*y,s*x+s,s*y+s))
        if i==0 or (name=='prison' and i in (22,35)):
            tiles[name,i]=tile
        frame=emit(tile,name,i,wh,anchor,1 if family=='table' else 2)
        publish(frame,row,artist)
# Only the twelve buttons observed on the public hunt bar. The daily
# care goods (shop records 0-3) and starting equipment are outside this set.
icons={'meat-large':35,'meat-poison':36,'meat-paralysis':37,'decoy-evolved':39,
       'lamp-yellow':40,'lamp-blue':41,'bomb-normal':42,'bomb-sleep':43,
       'bomb-paralysis':44,'bomb-flash':45,'mine-giant':47,'prison':49}
for name,record in icons.items():
    # In inventory the cage must show the assembled object, not a loose layer.
    picture=tiles[name,0].copy()
    if name=='prison':
        for pose in (22,35):
            picture.alpha_composite(tiles[name,pose])
    box=picture.getbbox()
    picture=picture.crop(box)
    length=65 if name!='meat-large' else 70
    unit=length/max(picture.size)
    raster=picture.resize(tuple(round(n*unit) for n in picture.size),Image.Resampling.LANCZOS)
    card=Image.new('RGBA',(80,80))
    card.alpha_composite(raster,((80-raster.width)//2,(80-raster.height)//2))
    frame=emit(card,'button',0,(160,160),(80,80))
    path='assets/production/items/hunt-tools-r1/tool-%02d_160.webp'%record
    artist=art[path]
    assert artist['size']==[160,160]
    publish(frame,dict(src=path),artist)

print(len(receipts),'lossless cells',sum(entry[3] for entry in receipts),'bytes')
write(source/'receipt.json',receipts)

table['provenance']=credits
if not has_pantry:table['scope']='Celebration foods and the two field-only dropping poses. No toolbar, shop, inventory or simulation changes.'
note=' Field props revision 20261215 covers MEAT 1–3 cells 0–3, DECOY 1, both LIGHT banks, BOMB 0–3 and MINE 1 cells 0–12, CAPTURE_TRAP 1, hunt icons 35–37, 39–45, 47 and 49. '+credits
icon['provenance']=icon['provenance'].split(' Field props revision 20261215')[0]+note
write_table()
write(lures/'manifest.json',placed)
write(items/'icon-style-r1/manifest.json',icon)
for row in index['entries']:
    if row.get('manifestPath')=='assets/production/items/icon-style-r1/manifest.json':
        row['manifestSha256']=digest((root/row['manifestPath']).read_bytes())
write(items.parent/'ART_PRODUCTION_INDEX.json',index)
