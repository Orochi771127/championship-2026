"""Original pixel geometry. Pillow uses integer pixels with no antialiasing.
Run from the repository root with toolbar, raising or hunt as the argument.
Only geometry/timing descriptors are read; no source art is sampled.
"""
import json
import math
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageChops

BASE = Path('assets/production')
INK = '#242037'
BLUE = '#47749d'
ICE = '#a1e6e5'
MILK = '#fff3cf'
GOLD = '#f5bd59'
RED = '#de6454'
ROSE = '#f49b8f'
MINT = '#73cba2'
GREEN = '#377f76'
VIOLET = '#9c79ce'
BROWN = '#945742'
ROLES = ('hand','feed','protein','clean','woundMedicine','medicine','manage','system')

def sprite(w,h):
    return Image.new('RGBA',(w,h))

def star(d,x,y,r,body=GOLD):
    d.polygon([(x,y-r),(x+1,y-1),(x+r,y),(x+1,y+1),(x,y+r),(x-1,y+1),(x-r,y),(x-1,y-1)],fill=body)
    d.point((x,y),fill=MILK)

def heart(d,x,y,s):
    points=[(-4,-2),(-3,-3),(-1,-3),(0,-2),(1,-3),(3,-3),(4,-2),(4,0),(0,4),(-4,0)]
    d.polygon([(x+round(a*s),y+round(b*s)) for a,b in points],fill=ROSE,outline=INK)
    d.line((x-round(2*s),y-round(2*s),x-round(s),y-round(2*s)),fill=MILK)

def badge(d,coords,fill,outline=INK):
    x,y,X,Y=coords
    d.polygon([(x+2,y),(X-2,y),(X,y+2),(X,Y-2),(X-2,Y),(x+2,Y),(x,Y-2),(x,y+2)],fill=fill,outline=outline)

def icon(role):
    tile=sprite(32,32); d=ImageDraw.Draw(tile)
    if role=='hand':
        d.polygon([(6,16),(8,15),(12,18),(9,10),(9,7),(11,6),(14,12),(13,5),(15,4),(17,6),(18,12),(18,4),(20,4),(22,7),(22,13),(23,7),(25,8),(26,12),(25,22),(22,26),(13,27),(9,23),(5,19)],fill='#e8ae80',outline=INK,width=2)
        d.line([(12,18),(15,21),(19,20)],fill=BROWN)
        badge(d,(12,24,23,28),GREEN);d.line((14,25,20,25),fill=ICE)
    elif role=='feed':
        d.polygon([(17,18),(21,15),(26,20),(28,19),(30,21),(30,24),(28,25),(27,28),(23,27),(23,25)],fill=MILK,outline=INK,width=2)
        d.polygon([(4,12),(6,8),(13,5),(18,5),(23,10),(24,15),(22,20),(15,24),(10,23),(5,18)],fill=BROWN,outline=INK,width=2)
        d.polygon([(6,13),(9,9),(15,7),(19,8),(21,12),(19,17),(13,20),(9,19)],fill=RED)
        d.line([(8,13),(12,10),(16,9)],fill=ROSE,width=2);d.line([(11,17),(15,14),(18,14)],fill=MILK)
    elif role=='protein':
        badge(d,(10,4,22,10),BLUE);d.line((12,6,20,6),fill=ICE)
        d.polygon([(12,10),(20,10),(20,12),(25,16),(25,25),(22,28),(9,28),(6,25),(6,16),(12,12)],fill=GOLD,outline=INK,width=2)
        d.rectangle((8,17,23,23),fill=GREEN);d.polygon([(17,16),(12,21),(15,21),(14,25),(20,19),(17,19)],fill=MILK)
        d.line((9,15,13,12),fill=MILK)
    elif role=='clean':
        d.line((12,20,25,5),fill=INK,width=5);d.line((12,19,25,5),fill='#dca168',width=2)
        d.polygon([(10,14),(17,16),(19,20),(16,24),(10,28),(4,28),(3,24),(7,17)],fill=GOLD,outline=INK,width=2)
        d.line([(9,15),(17,20)],fill=GREEN,width=3);d.line((5,25,10,19),fill=BROWN);d.line((10,25,14,20),fill=BROWN)
    elif role=='woundMedicine':
        badge(d,(2,10,29,22),'#e4a67c')
        badge(d,(10,9,21,23),MILK)
        d.rectangle((13,12,18,19),outline=BROWN)
        for x in (5,8,23,26):
            for y in (14,18): d.point((x,y),fill=BROWN)
    elif role=='medicine':
        d.polygon([(4,20),(6,16),(18,4),(23,4),(27,8),(27,13),(14,26),(10,28),(6,27),(3,24)],fill=MILK,outline=INK,width=2)
        d.polygon([(13,11),(19,5),(22,5),(26,9),(26,12),(20,18)],fill=RED)
        d.line((14,11,20,17),fill=INK);d.line((18,9,21,6),fill=ROSE,width=2)
    elif role=='manage':
        badge(d,(6,6,25,28),BROWN);badge(d,(9,5,27,25),GREEN)
        d.rectangle((11,8,24,22),fill='#d4edd5')
        for y in (12,18):
            d.ellipse((12,y-2,15,y+1),fill=BLUE);d.line((17,y,22,y),fill=GREEN,width=2)
        d.rectangle((12,3,21,7),fill=GOLD,outline=INK)
    elif role=='system':
        points=[]
        for k in range(8):
            for offset,r in ((-.49,9),(-.29,12),(.29,12),(.49,9)):
                a=(k+offset)*math.tau/8
                points.append((round(16+r*math.cos(a)),round(16+r*math.sin(a))))
        d.polygon(points,fill=BLUE,outline=INK,width=2);d.arc((8,8,24,24),190,295,fill=ICE,width=2)
        d.ellipse((11,11,21,21),fill=INK);d.ellipse((13,13,19,19),fill=ICE);d.ellipse((15,15,17,17),fill=INK)
    return tile

def toolbar():
    root=BASE/'toolbar-original-20261209';root.mkdir(exist_ok=True)
    for role in ROLES:
        rest=icon(role)
        rest.resize((64,64),Image.Resampling.NEAREST).save(root/(role+'-rest.png'))
        down=sprite(32,32);down.alpha_composite(rest,(0,1))
        alpha=down.getchannel('A')
        glow=Image.new('RGBA',down.size,GOLD);glow.putalpha(ImageChops.subtract(alpha.filter(ImageFilter.MaxFilter(3)),alpha))
        glow.alpha_composite(down);star(ImageDraw.Draw(glow),26,4,3)
        glow.resize((64,64),Image.Resampling.NEAREST).save(root/(role+'-selected.png'))

def note(d,x,y):
    d.line([(x-3,y+2),(x-3,y-4),(x+3,y-5),(x+3,y+1)],fill=INK,width=3)
    d.line([(x-3,y+2),(x-3,y-4),(x+3,y-5),(x+3,y+1)],fill=BLUE)
    for dx,dy in ((-4,3),(2,2)): d.ellipse((x+dx-2,y+dy-1,x+dx+1,y+dy+1),fill=GREEN)

def status_cell(i):
    im=sprite(24,24);d=ImageDraw.Draw(im)
    d.polygon([(2,4),(5,1),(18,1),(21,4),(21,15),(18,18),(12,18),(8,22),(8,18),(4,18),(2,15)],fill='#fff2cc',outline=INK)
    if i in (30,31,34):
        tile=icon({30:'woundMedicine',31:'medicine',34:'feed'}[i]).resize((17,17),Image.Resampling.NEAREST)
        im.alpha_composite(tile,(3,1))
    elif i==35:note(d,12,10)
    elif i==32:heart(d,12,10,1.45)
    elif i==33:
        d.line([(6,7),(12,7),(7,13),(13,13)],fill=BLUE,width=2)
        d.line([(14,4),(17,4),(14,7),(17,7)],fill=BLUE)
    else:
        d.polygon([(12,3),(19,15),(5,15)],fill=GOLD,outline=INK)
        d.line((12,7,12,10),fill=INK,width=2);d.point((12,12),fill=INK)
    return im

def reaction(row):
    i=row['cell'];w,h=row['width'],row['height'];ox,oy=row['origin']
    if 30<=i<=36:return status_cell(i)
    im=sprite(w,h);d=ImageDraw.Draw(im)
    def point(dx,dy,pad):
        return (round(max(pad,min(w-1-pad,ox+dx))),round(max(pad,min(h-1-pad,oy+dy))))
    if i<4:
        r=(2,3,4,2)[i];x,y=point(2-i,-11-i,r+1)
        d.ellipse((x-r,y-r,x+r,y+r),fill=ICE,outline=INK);d.point((x-1,y-1),fill=MILK)
    elif i<8:
        k=i-4;x,y=point(0,-9-k,2);star(d,x,y,2+(k==1),GOLD);d.point((x-1,y),fill=BROWN)
    elif i<14:
        k=i-8;x,y=point(k-2,-5-k*2,3)
        d.polygon([(x,y-3),(x+3,y+1),(x+2,y+3),(x-2,y+3),(x-3,y+1)],fill=ICE,outline=BLUE)
        if k>0:d.arc((max(0,x-7),y-2,min(w-1,x+7),y+3),12,155,fill=BLUE)
    elif i<18:
        k=i-14;x,y=point(-2+k,-9-5*k,6);heart(d,x,y,1.55-k*.12)
        star(d,x+7,y+5,2,GOLD)
    elif i<24:
        k=i-18;x,y=point(0,-10-k,6)
        d.arc((x-10,y-3,x+10,y+4),10+k*18,300+k*8,fill=GREEN,width=2)
        dx=round(8*math.cos(k*1.1));star(d,x+dx,y-2,3,MINT)
        d.line((x-2,y,x+2,y),fill=ICE,width=2);d.line((x,y-2,x,y+2),fill=ICE,width=2)
    elif i<30:
        k=(i-24)%3;x,y=point(3 if ox==0 else 0,5 if oy==0 else -8,4)
        star(d,x,y,4-k,GOLD);d.line((x-3,y+4,x-5,y+5),fill=BROWN)
        if i>=27:star(d,min(w-3,x+5),max(2,y-5),2,ROSE)
    elif i<148:
        k=i-144;x,y=point(0,-4-k*2,3);d.line((x-2,y-2,x,y+1,x+3,y-3),fill=GREEN,width=2)
        if k>0:star(d,min(w-3,x+5),max(2,y-3),2,GOLD)
    else:
        k=i-148;x,y=point(round(4*math.sin(k)), -9-3*k,3)
        star(d,x,y,[2,4,5,4,3,2,2][k],GOLD)
        if 0<k<6:star(d,max(2,x-7),min(h-3,y+4),2,MINT)
    return im

def raising():
    root=BASE/'raising-feedback-original-20261209';root.mkdir(exist_ok=True)
    data=json.loads((BASE/'public-runtime/raising-feedback.render.v1.json').read_bytes())
    for row in data['cells']:
        reaction(row).save(root/Path(row['src']).name)

if __name__=='__main__':
    {'toolbar':toolbar,'raising':raising}[sys.argv[1]]()
