"""Draw original hunt item sprites; the public descriptor supplies only registration geometry."""
from math import cos, sin, tau
from pathlib import Path
import json
from PIL import Image, ImageDraw
from draw_tiny_pixel_ui import sprite, star, badge, BASE, INK, BLUE, ICE, MILK, GOLD, RED, ROSE, MINT, GREEN, VIOLET, BROWN

PALETTES = [(RED,GOLD),('#8353a2','#e2b0ef'),(BLUE,'#8ef6f7'),('#d7a94c','#fff4ad')]
def glyph(d,x,y,r,variant,colors):
    body,light=colors
    if r<=1:
        d.point((x,y),fill=light);return
    if variant==1:
        d.ellipse((x-r,y-r,x+r,y+r),fill=body,outline=INK)
        d.line([(x-r//2,y-r//2),(x+r//2,y-r//2),(x-r//2,y+r//2),(x+r//2,y+r//2)],fill=light)
    elif variant==2:
        d.polygon([(x+1,y-r),(x-r,y+1),(x,y+1),(x-1,y+r),(x+r,y-1),(x,y-1)],fill=light,outline=body if r>3 else None)
    else:
        star(d,x,y,r,light)

def spread(d,x,y,r,t,variant,colors):
    """Expanding directional petals, followed by detached debris and clear negative space."""
    body,light=colors
    spokes=(8,5,6,10)[variant]
    for k in range(spokes):
        a=(k/spokes+.07)*tau
        reach=r*(.79+.18*((k*3)%5)/4)
        u,v=cos(a),sin(a)
        def pt(rad,side=0):return (round(x+u*rad-v*side),round(y+v*rad+u*side))
        outer=pt(reach);inner=reach*(.24+.125*t)
        if variant==1:
            cx,cy=pt(reach*.68);q=max(1,round(r*(.21-.019*t)))
            d.ellipse((cx-q,cy-q,cx+q,cy+q),fill=body,outline=INK)
            d.arc((cx-q+1,cy-q+1,cx+q,cy+q),205,280,fill=light)
        elif variant==2:
            d.line([pt(inner),pt(reach*.62,2),pt(reach*.61,-2),outer],fill=body,width=3 if r>9 else 1)
            d.line([pt(inner),pt(reach*.62,2),pt(reach*.61,-2),outer],fill=light)
        else:
            wing=max(1,round(r*(.15 if variant==0 else .09)*(1-.1*t)))
            d.polygon([pt(inner),pt((inner+reach)/2,wing),outer,pt((inner+reach)/2,-wing)],fill=body,outline=INK if r>10 else None)
            d.line([pt(inner+1),pt(reach*.85)],fill=light)
    if t<4:glyph(d,x,y,max(2,int(r*(.35-.066*t))),variant,colors)

def ordnance(kind,index,i):
    mine=kind=='MINE'
    variant=0 if mine else index
    colors=(('#a5553e','#ffda86') if index==0 else ('#be503b','#ffd060')) if mine else PALETTES[index]
    im=sprite(62,62);d=ImageDraw.Draw(im);x=y=30
    if i<3:
        if mine:
            r=11 if index==0 else 14
            d.polygon([(x-r,y),(x-r+4,y-4),(x+r-4,y-4),(x+r,y),(x+r-2,y+4),(x-r+2,y+4)],fill=BLUE,outline=INK,width=2)
            badge(d,(x-r+3,y-5,x+r-3,y+1),BROWN if index else GREEN)
            d.line((x-r+5,y-3,x+r-5,y-3),fill=GOLD if i!=1 else MILK,width=2)
            if index:
                for dx in (-9,9):
                    badge(d,(x+dx-2,y-10,x+dx+2,y-3),BLUE)
                    d.line((x+dx-1,y-9,x+dx+1,y-9),fill=GOLD)
                    d.line([(x+dx,y+2),(x+dx+(3 if dx>0 else -3),y+6)],fill=INK,width=3)
                d.line((x-5,y+2,x+5,y+2),fill=GOLD)
            if i==2:star(d,x+4,y-7,3)
        else:
            r=6
            if variant==3:
                d.polygon([(x,y-r-2),(x+r,y),(x,y+r),(x-r,y)],fill=colors[0],outline=INK,width=2)
            else:
                badge(d,(x-r,y-r+1,x+r,y+r),colors[0]);d.line((x-r+2,y+3,x+r-2,y+3),fill=INK)
            d.line([(x-1,y-r),(x+1,y-r-3),(x+3,y-r-3)],fill=BROWN,width=2)
            glyph(d,x+4,y-r-3,2+i%2,0,(GOLD,ROSE if i==2 else MILK))
            glyph(d,x,y,3,variant,colors)
    elif i<15:
        t=(i-3)%6;large=i>=9
        r=([10,17,21,24,26,22] if large else [4,6,9,10,11,9])[t]
        if mine and index:r+=2
        spread(d,x,y,r,t,variant,colors)
        if mine and large:
            for k in range(3):
                dx=(k-1)*int(r*.65);dy=int(r*.55)-k%2*3
                d.polygon([(x+dx-3,y+dy),(x+dx,y+dy-4),(x+dx+3,y+dy-1),(x+dx+1,y+dy+2)],fill=BROWN,outline=INK)
    else:
        t=i-15
        for k in range(3 if mine else 2):
            dx=k*4-t;dy=k*2+t%3
            glyph(d,x+dx,y+dy,max(1,4-t//2-k//2),variant,colors)
    return im

def shot(index,i):
    im=sprite(38,38);d=ImageDraw.Draw(im);x=y=18;t=i%6
    if i//6==1:
        for k in range(2):glyph(d,x+k*(3+t%2),y-k-t//2,max(1,3-k-(t+2)//3),index,PALETTES[index])
    else:
        r=([3,6,9,8,2,0] if i<6 else [4,8,12,14,12,10])[t]
        spread(d,x,y,r,t,index,PALETTES[index])
    return im

def bait(index,i):
    im=sprite(50,44);d=ImageDraw.Draw(im);x=24;y=25
    r=(14 if index==1 else 10)-min(i,3)
    meat=[RED,'#bf6246','#9871b5','#c78644'][index]
    d.polygon([(x-r,y-4),(x-r+3,y-8),(x+1,y-10),(x+r-3,y-7),(x+r,y),(x+r-3,y+5),(x-2,y+7),(x-r,y+3)],fill=BROWN,outline=INK,width=2)
    d.polygon([(x-r+2,y-4),(x-r+5,y-7),(x+1,y-8),(x+r-4,y-5),(x+r-2,y-1),(x+1,y+3),(x-r+2,y+1)],fill=meat)
    d.line([(x-r+4,y-3),(x-2,y-5),(x+2,y-3),(x+5,y-4)],fill=ROSE,width=2)
    if index==1:
        d.line((x+2,y-7,x+6,y-12),fill=INK,width=4);d.line((x+3,y-7,x+6,y-12),fill=MILK,width=2)
    if index in (2,3):glyph(d,x+3,y-1,4,index-1,PALETTES[index-1])
    if i>=4:
        for k in range(2):star(d,x-r+k*19,y-11+(k^i%2)*2,2+i%2,MINT if index==2 else GOLD)
    return im

def lure(kind,index,i):
    im=sprite(40,38);d=ImageDraw.Draw(im);x=18;y=20
    if kind=='LIGHT':
        badge(d,(x-6,y+2,x+6,y+8),BLUE);d.line([(x-5,y-7),(x-5,y-11),(x+4,y-11),(x+4,y-7)],fill=INK,width=2)
        badge(d,(x-6,y-8,x+6,y+3),GREEN if index else BROWN);badge(d,(x-4,y-6,x+4,y+1),ICE if index else GOLD)
        if i:
            for dx,dy in ((-8,-8),(8,-8),(9,-2),(-9,-2)):d.line((x+dx,y+dy,x+round(dx*1.3),y+dy-1),fill=MINT if index else GOLD)
    else:
        y-= (i%2)*2
        base=MINT if index else ROSE
        d.ellipse((x-8,y-3,x+7,y+5),fill=base,outline=INK)
        if index:
            d.polygon([(x-6,y-3),(x-6,y-10),(x-2,y-7),(x+2,y-10),(x+3,y-3)],fill=VIOLET,outline=INK)
            d.line([(x+6,y),(x+9,y-3),(x+8,y-6)],fill=INK,width=2)
        else:
            d.ellipse((x-7,y-11,x+2,y-2),fill=GOLD,outline=INK)
            d.polygon([(x-7,y-7),(x-11,y-5),(x-7,y-4)],fill=RED)
            d.arc((x-1,y-4,x+5,y+2),10,170,fill=BROWN)
        d.point((x-4,y-7),fill=INK)
        if i in (2,3):d.line((x+2,y-2,x+6,y-4),fill=INK,width=2)
        for dx in (-5,4):d.line((x+dx,y+5,x+dx+(i%2),y+6),fill=INK,width=2)
    return im

def trap(index,i):
    im=sprite(70,76);d=ImageDraw.Draw(im);x=34;y=63
    device=i<= (7 if index else 0) or (index and i in (20,22))
    if device:
        r=18 if index else 11
        d.polygon([(x-r,y),(x-r+5,y-5),(x+r-4,y-5),(x+r,y),(x+r-4,y+4),(x-r+4,y+4)],fill=BLUE,outline=INK,width=2)
        d.line((x-r+4,y,x+r-4,y),fill=ICE,width=2)
        for dx in (-r+5,r-5):
            d.polygon([(x+dx,y-1),(x+dx-2,y-5),(x+dx,y-9-i%3),(x+dx+2,y-5)],fill=VIOLET if index else MINT,outline=INK)
        star(d,x+i%5-2,y-3,2,ICE)
    elif not index:
        r=(14 if i==11 else 10) if i>=11 else 8+min(i,9);height=(13 if i==11 else 8) if i>=11 else 9+min(i,10)
        rim=[(x-r,y-3),(x,y-height),(x+r,y-3),(x,y+3)]
        d.line(rim+[rim[0]],fill=INK,width=3);d.line(rim+[rim[0]],fill=MINT)
        for n in (.25,.5,.75):
            for sign in (-1,1):
                d.line([(round(x+sign*r*n),round(y-height+(height-3)*n)),(round(x+sign*r*(n-1)),round(y-3+6*n))],fill=ICE)
        for a,b in rim:star(d,a,b,2,GOLD)
    else:
        phase=i-9 if i<14 else max(0,i-15)
        r=min(24,11+3*phase);ht=min(46,13+9*phase)
        bottom=[(x-r,y-4),(x-5,y-10),(x+r,y-4),(x+5,y+3)]
        top=[(a,b-ht) for a,b in bottom]
        for a,b in zip(top,bottom):
            d.line([a,b],fill=INK,width=3);d.line([a,b],fill=VIOLET)
        for rim in (bottom,top):
            d.line(rim+[rim[0]],fill=BLUE,width=3);d.line(rim+[rim[0]],fill=ICE)
        d.line([(x-r,y-4-ht//2),(x+5,y+3-ht//2),(x+r,y-4-ht//2)],fill=MINT)
        for n in (0,3):
            a,b=top[n],bottom[n]
            d.line([a,b],fill=INK,width=4)
            d.line([(a[0]+1,a[1]),(b[0]+1,b[1])],fill=VIOLET,width=2)
            for px,py in (a,b):
                d.line([(px-2,py-1),(px,py+1),(px+3,py)],fill=BLUE,width=3)
        for a,b in top:star(d,a,b,2,MILK)
    return im

def frame(kind,index,row):
    i=row['cell'];w,h=row['width'],row['height'];ox,oy=row['origin'];out=sprite(w,h)
    if (kind=='SHOT' and i in (5,11)) or (kind=='CAPTURE_TRAP' and i in ((8,14) if index else (7,))):
        return out  # Empty hold cells in the existing animation.
    if kind in ('BOMB','MINE'):
        im=ordnance(kind,index,i);pivot=(30,30);shift=(0,-4 if i<3 and kind=='BOMB' else 0)
    elif kind=='SHOT':
        im=shot(index,i);pivot=(18,18);shift=(0,2 if i>=12 else 0)
    elif kind=='MEAT':
        im=bait(index,i);pivot=(24,32);shift=(0,0)
    elif kind in ('DECOY','LIGHT'):
        im=lure(kind,index,i);pivot=(15,26);shift=(0,0)
    else:
        im=trap(index,i);pivot=(34,63);shift=(0,0)
    box=im.getbbox();cropped=im.crop(box)
    # Preserve the registration point; compact only when the drawing exceeds the native canvas.
    ratio=min(1,(w-2)/cropped.width,(h-2)/cropped.height)
    size=(max(1,round(cropped.width*ratio)),max(1,round(cropped.height*ratio)))
    offset=(round(ox+shift[0]+(box[0]-pivot[0])*ratio),round(oy+shift[1]+(box[1]-pivot[1])*ratio))
    pos=tuple(max(1,min(p,dim-length-1)) for p,dim,length in zip(offset,(w,h),size))
    out.alpha_composite(cropped.resize(size,Image.Resampling.NEAREST),pos)
    return out

def main():
    root=BASE/'hunt-feedback-original-20261209'
    data=json.loads((BASE/'public-runtime/hunt-feedback.render.v1.json').read_bytes())
    for bank in data['banks']:
        for row in bank['cells']:
            path=Path(row['src'])
            if path.parent.name=='care19':continue
            destination=root/path.parent.name/path.name;destination.parent.mkdir(parents=True,exist_ok=True)
            frame(bank['kind'],bank['itemIndex'],row).save(destination)

if __name__=='__main__':main()
