"""Repaint inventory tiles on their authored native pixel grids (integer x4 export)."""
import json, math
from pathlib import Path
from PIL import Image, ImageDraw
from draw_tiny_pixel_ui import sprite, badge, icon, star, heart, INK, BLUE, ICE, MILK, GOLD, RED, ROSE, MINT, GREEN, VIOLET, BROWN
from draw_hunt_pixel_items import bait, lure, ordnance, trap, glyph, PALETTES

ROOT=Path('assets/production/items-pixel-original-20261210')
NEAR=Image.Resampling.NEAREST
TONES=[GOLD,MINT,ICE,ROSE,VIOLET,'#f58e58']

def centered(art,size,margin=2,factor=1,base=None):
    tile=sprite(*size); art=art.crop(art.getbbox())
    scale=min((size[0]-2*margin)/art.width,(size[1]-2*margin)/art.height)*factor
    art=art.resize((max(1,round(art.width*scale)),max(1,round(art.height*scale))),NEAR)
    x=(size[0]-art.width)//2;y=(size[1]-art.height)//2 if base is None else min(size[1]-art.height,max(0,base-art.height+1))
    tile.alpha_composite(art,(x,y));return tile

def care(row,size):
    name=Path(row['src']).stem
    if name.endswith('-rest'):return centered(icon(name[:-5]),size,1)
    role,pose=name.split('-')[0],int(name[-1]);rot='-rot-' in name
    if role=='waste':
        art=sprite(24,24);d=ImageDraw.Draw(art);body='#997447' if pose==0 else '#927257'
        for x,y,r in [(11,16,9),(12,12,6),(13,9,3)]:
            d.ellipse((x-r,y-r//2,x+r,y+r//2+2),fill=body,outline=INK);d.line((x-r+2,y-1,x-r//2+2,y-1),fill='#d6b680')
        d.polygon([(11,9),(12,4),(15,7),(16,10)],fill=body,outline=INK)
    elif role=='broom':
        art=icon('clean').rotate(-18 if pose else 0,resample=NEAR,expand=True)
    elif role=='protein':
        art=icon('protein');d=ImageDraw.Draw(art)
        if pose and not rot:
            d.rectangle((0,0,31,7+pose*2),fill=(0,0,0,0));d.line((12,8+pose*2,20,8+pose*2),fill=INK)
        if rot:art=art.rotate(45+90*pose,expand=True,resample=NEAR)
    else:
        art=icon('feed')
        if rot:art=art.rotate(55+85*pose,expand=True,resample=NEAR)
        elif pose:
            d=ImageDraw.Draw(art)
            for k in range(pose):
                x=3+2*k;y=9+3*k
                d.ellipse((x-6,y-3,x+4,y+4),fill=(0,0,0,0))
    return centered(art,size,1,.95 if rot or role=='broom' else 1-.09*pose, row['origin'][1])

def rope(index):
    im=sprite(40,40);d=ImageDraw.Draw(im);c=TONES[index%6]
    if index>=6:
        d.ellipse((6,5,32,25),outline=INK,width=5);d.ellipse((7,6,31,24),outline=c,width=2)
    d.ellipse((4,9,31,29),outline=INK,width=6);d.ellipse((5,10,30,28),outline=BROWN,width=4)
    d.arc((6,11,29,27),160,325,fill=GOLD,width=2)
    for x,y in [(7,14),(11,11),(17,10),(25,12),(6,20),(14,27)]:d.line((x,y,x+1,y+2),fill=MILK)
    pts=[(23,26),(27,30),(33,29),(34,25),(32,23),(30,25),(31,30),(34,33)]
    d.line(pts,fill=INK,width=5);d.line(pts,fill=c,width=2)
    badge(d,(18,23,23+index%3,28),c);return im

def wire(index):
    im=sprite(40,40);d=ImageDraw.Draw(im);c=TONES[index]
    d.line([(10,27),(24,14),(32,17),(32,24),(28,26)],fill=INK,width=3);d.line([(10,27),(24,14),(32,17),(32,24),(28,26)],fill=ICE)
    for x,y in [(7,24),(23,8)]:
        badge(d,(x,y,x+8,y+9),BLUE);d.line((x+2,y+2,x+6,y+2),fill=c,width=2)
        for a in range(1+index%3):d.point((x+2+a*2,y+6),fill=MILK)
    return im

def chip_mark(d,x,y,kind,col):
    if kind=='cross':
        d.rectangle((x-1,y-4,x+1,y+4),fill=col);d.rectangle((x-4,y-1,x+4,y+1),fill=col)
    elif kind=='scope':
        d.ellipse((x-4,y-4,x+4,y+4),outline=col);d.point((x,y),fill=MILK)
    elif kind=='pulse':d.line([(x-6,y),(x-3,y),(x-1,y-3),(x+1,y+3),(x+3,y-2),(x+6,y-2)],fill=col)
    elif kind=='family':
        for dx,dy in [(0,-3),(-3,2),(3,2)]:d.rectangle((x+dx-1,y+dy-1,x+dx+1,y+dy+1),fill=col)
        d.line([(x,y-2),(x,y),(x-3,y+1),(x+3,y+1)],fill=col)
    elif kind=='diamond':d.polygon([(x,y-4),(x+4,y),(x,y+4),(x-4,y)],outline=col);d.point((x,y),fill=MILK)
    elif kind=='heart':heart(d,x,y,.8)
    elif kind=='memory':badge(d,(x-4,y-4,x+4,y+4),col);d.rectangle((x-2,y-2,x+2,y+1),fill=INK)
    elif kind=='trap':d.line([(x-4,y-3),(x-4,y+2),(x,y+4),(x+4,y+2),(x+4,y-3)],fill=col,width=2)
    elif kind=='bolt':d.polygon([(x+1,y-4),(x-4,y+1),(x,y+1),(x-1,y+4),(x+4,y-1),(x,y-1)],fill=col)
    else:
        for i in range(3):d.rectangle((x-4+i*3,y+1-i*2,x-3+i*3,y+3),fill=col)

def plugin(row):
    im=sprite(64,16);d=ImageDraw.Draw(im);group=row['subcategory'];i=row['itemIndex']
    color={'ANALYZER':MINT,'RADAR_SEARCH':ICE,'CHECKER':GOLD,'MEMORY_CHECKER':VIOLET}[group]
    badge(d,(1,1,58,14),BLUE);badge(d,(3,2,54,12),GREEN if group=='ANALYZER' else '#4c4d69')
    for x in [11,16,21,39,44,49]:d.rectangle((x,13,x+2,14),fill=GOLD)
    for y in [3,6,9,12]:d.rectangle((58,y,62,y+1),fill=INK);d.point((61,y),fill=GOLD)
    badge(d,(4,2,18,12),INK);badge(d,(34,2,51,12),INK)
    group_icon={'ANALYZER':'pulse','RADAR_SEARCH':'scope','CHECKER':'trap','MEMORY_CHECKER':'memory'}[group]
    chip_mark(d,11,7,group_icon,color)
    kinds=['family','diamond','scope','heart','pulse','memory','bolt','cross','bars','trap']
    if group=='CHECKER':kind=['scope','pulse','trap','bolt','bars'][i]
    elif group=='ANALYZER':kind=['bars','family','diamond','heart','pulse','memory','scope','bolt','cross'][i]
    else:kind=kinds[i%len(kinds)]
    chip_mark(d,43,7,kind,color)
    # Binary pin pattern identifies individual modules even in grayscale.
    for bit in range(4):
        y=3+bit*2;offset=3 if (i+1)&(1<<bit) else 0
        d.line([(20,y),(25,y),(27,y+1),(30+offset,y+1)],fill=color if offset else BLUE)
    return im

def field(row,size):
    k=row['subcategory'];i=row['itemIndex']
    if k=='ROPE':art=rope(i)
    elif k=='WIRE':art=wire(i)
    elif k=='MEAT':art=bait(i,0)
    elif k in ('DECOY','LIGHT'):art=lure(k,i,0)
    elif k in ('MINE','BOMB'):art=ordnance(k,i,0)
    elif k=='CAPTURE_TRAP':art=trap(i,11 if not i else 13)
    elif k=='SHOT':
        art=sprite(36,36);d=ImageDraw.Draw(art);c,light=PALETTES[i%4];length=i//4
        d.polygon([(5,24),(18,10),(25,8),(29,11),(27,18),(13,30),(8,30)],fill=c,outline=INK,width=2)
        d.line([(10,23),(19,14),(24,12)],fill=light,width=2)
        for j in range(length+1):d.line((7+j*3,24-j*3,13+j*3,29-j*3),fill=INK,width=2)
        glyph(d,25,10,4,i%4,(c,light))
    elif k=='MEMORY_CARD':
        art=sprite(28,32);d=ImageDraw.Draw(art);badge(d,(3,2,24,29),BLUE);badge(d,(6,5,21,20),TONES[i])
        chip_mark(d,13,12,['memory','family','diamond'][i],INK)
        for xx in (7,11,15,19):d.rectangle((xx,23,xx+1,27),fill=GOLD)
    else:raise ValueError(k)
    return centered(art,size,2)

if __name__=='__main__':
    items=json.loads(Path('src/data/championship/public-ui-selection.v1.json').read_bytes())['items']
    for row in items:
        size=tuple(row['nativeSize']);family=row['assetId'].split('/')[0]
        im=plugin(row) if family=='plugin30' else field(row,size) if family=='hunt49' else care(row,size)
        assert im.size==size and tuple(4*n for n in size)==tuple(row['rasterSize'])
        file=ROOT/(row['assetId']+'.png');file.parent.mkdir(parents=True,exist_ok=True)
        im.resize(tuple(row['rasterSize']),NEAR).save(file,optimize=True)
