"""Bake the normal battle's local pixel atlases. Requires Pillow; run from the repository root.
The existing timing sheets remain the authority for pivots, frame rectangles and durations.
"""
import argparse
import csv
import json
import math
from functools import lru_cache
from pathlib import Path

from PIL import Image, ImageDraw, ImageOps

ATLAS = Path("assets/production/vfx/auto-moves")
PARTS = Path("assets/production/data-arena/pb-pixel-parts")
RECIPES = Path(__file__).with_name("normal-pixel-recipes.csv")
NEAREST = Image.Resampling.NEAREST

# Silhouette, secondary material and action. Both clips come from the reviewed Arena pixel sets.
MOTIFS = dict(line.split(" ", 1) for line in """
bamboo motion-ink/staff-sweep foliage/willow sweep
beak flight/beak-drill flight/plume-burst thrust
beam dragon-sigil/beam-gold dragon-sigil/chime-scale lance
bind seeds/coil-front seeds/coil-back close
bite fangs/upper fangs/lower close
blade martial/sunblade blades/cut-flash sweep
bloom fae-prism/flower fae-prism/petal orbit
bolt arc-contact/lance-head arc-contact/contact-splinters lance
buff martial/focus-core martial/focus-lines rise
cleanse psion/lumen fae-prism/shards rise
clinch insect-wing/mandibles martial/clinch close
cloak motion-ink/wing-rising wraith/shadow-seam sweep
core dragon-sigil/horned-core dragon-sigil/spirit-pearl pulse
cut dragon-sigil/talons martial/triple-scar sweep
drill wind/tornado-loop wind/ground-dust-loop whirl
eye psion/eye psion/lens pulse
feather flight/pinion motion-ink/feather sweep
fist martial/fist-arm motion-ink/hit-spark thrust
flamejet forge/flame-wake forge/flare-burst lance
flare forge/cinder-orb forge/ember pulse
gear alloy-mill/toothed-wheel alloy-mill/rivet whirl
guard psion/ward psion/screen guard
hammer normal-ink/sonic-head forge/stone-splinter slam
haste normal-ink/speed-wake normal-ink/speed-tap thrust
heal psion/prayer martial/return-seed rise
heel martial/heel martial/dust-shear sweep
hop grove/bud-core normal-ink/rim slam
horn insect-wing/beetle-horn martial/thrust-flare thrust
ice glacier/lance glacier/ice-shards thrust
lance alloy-mill/alloy-lance martial/thrust-flare thrust
leaf foliage/racing-edge foliage/willow sweep
levitate psion/lens psion/dream orbit
meteor forge/lava-bomb forge/coal-scar slam
mire venom-mire/mire-core venom-mire/mire-splash slam
mist venom-mire/vapor venom-mire/smoke cloud
night wraith/wraith wraith/shadow-seam orbit
palm martial/palm-pulse motion-ink/jab-right thrust
pearl dragon-sigil/spirit-pearl psion/lumen orbit
pierce insect-wing/needle insect-wing/rapier thrust
pinch estuary/pincer insect-wing/mandibles close
quake terrain/fault-slab burrow/eruption-clods slam
ram normal-ink/speed-breaker normal-ink/speed-wake thrust
revive motion-ink/wing-rising psion/prayer rise
rock granite/basalt-core granite/shale-spray slam
salvo fire-salvo/missile-direction fire-salvo/fireball salvo
seed seeds/seed seeds/split-pod pulse
shell normal-ink/spiral-shell normal-ink/shell whirl
skid normal-ink/speed-breaker normal-ink/speed-skid thrust
snapshot blades/crescent blades/wind-shards thrust
sonic motion-ink/sound-front normal-ink/note wave
spirit forge/wisp forge/sacred-plume pulse
spray arc-contact/split-core arc-contact/coil-wake salvo
staff motion-ink/staff-sweep martial/hit-petals sweep
star psion/nova-star fae-prism/glint pulse
sun forge/sun-crown martial/thrust-flare pulse
sweep insect-wing/claw-arc insect-wing/contact sweep
tail estuary/tail-scale martial/sweep sweep
taunt nocturne/jeer nocturne/shiver pulse
thorn foliage/thorn foliage/whip-tip sweep
tide tidal/globule tidal/foam-ring wave
torrent surf-breaker/wave-face surf-breaker/breaking-lip wave
twin blades/crescent fae-prism/moon orbit
vine seeds/creeping-root foliage/whip-tip sweep
wheel blades/rotor alloy-mill/flywheel whirl
whirl blades/rotor blades/cast-curls whirl
wing flight/airfoil motion-ink/wingtip-wake sweep
""".strip().splitlines())

# Four-value ramps retain the dark contour, body, light plane and white-hot contact.
RAMPS = {
    "dark":"261833 613375 ad60bd e6b2ed", "earth":"362630 875747 cd9265 ffeaaf",
    "fire":"491f39 bd3830 ff902d fff09e", "ice":"223c6b 447da8 8ddfed edffff",
    "light":"4c3044 b0792f f5c75b fff8bf", "metal":"30364d 647088 a8c0cc eef8ff",
    "nature":"203a38 3d7856 92c769 ecfabc", "neutral":"342839 87695d e4b178 fff0c2",
    "psychic":"382052 8045b6 cf7dfa fbdfff", "thunder":"473347 b97e30 ffde46 fffae1",
    "toxic":"322039 874576 c083a3 f4cdcf", "water":"1f3654 286c99 59c5dc d7ffff",
    "wind":"263c50 4f8d99 99dccd ebfff1",
}
PALETTES = {k:[tuple(bytes.fromhex(v)) for v in ramp.split()] for k,ramp in RAMPS.items()}
PALETTES.update(heal=PALETTES["nature"], cleanse=PALETTES["water"])
TAU = math.tau

@lru_cache(None)
def pack(name):
    data = json.loads((PARTS / (name + ".json")).read_text())
    return data, Image.open(PARTS / (name + ".png")).convert("RGBA")

@lru_cache(maxsize=4000)
def part(key, index, color):
    name, clip = key.split("/")
    data, sheet = pack(name)
    seq = data["clips"][clip]
    rect = data["frames"][seq[index % len(seq)]]
    x, y, w, h = rect[:4]
    tile = sheet.crop((x,y,x+w,y+h))
    if tile.getbbox() is None and index > 0:
        return part(key, index-1, color)
    mask = tile.getchannel("A")
    palette = PALETTES[color]
    levels = [palette[0] if i < 55 else palette[1] if i < 126 else palette[2] if i < 208 else palette[3] for i in range(256)]
    gray = ImageOps.grayscale(tile)
    ink = Image.merge("RGB", tuple(gray.point([rgb[c] for rgb in levels]) for c in range(3)))
    ink.putalpha(mask)
    return ink

def stamp(canvas, key, age, color, x, y, width, height, angle=0, mirror=False):
    data, _ = pack(key.split("/")[0])
    count = len(data["clips"][key.split("/")[1]])
    tile = part(key, min(count-1,int(max(0,age)*count)), color)
    factor = min(width/tile.width, height/tile.height)
    if factor <= 0:
        return
    size = tuple(max(1,round(d*factor)) for d in tile.size)
    image = tile.resize(size, NEAREST)
    if image.getbbox() is None:
        bounds = tile.getbbox()
        if bounds:
            x0,y0,x1,y1=bounds
            image.putpixel((min(size[0]-1,round((x0+x1)*.5*factor)),min(size[1]-1,round((y0+y1)*.5*factor))),PALETTES[color][2]+(255,))
    if mirror:
        image = ImageOps.mirror(image)
    if angle:
        image = image.rotate(round(angle/8)*8, resample=NEAREST, expand=True)
    canvas.alpha_composite(image,(round(x-image.width/2),round(y-image.height/2)))

def bloom_bind(draw, px, ground, t, colors):
    ink, green, light, _ = colors
    # The two stems twist in opposite directions, then the outer lash snaps across them.
    rise = math.sin(min(1, t * 1.7) * math.pi / 2)
    for side in (-1, 1):
        spine = []
        for step in range(22):
            u = step / 21
            turn = u * 5.4 + t * 1.8
            spine.append((round(px + side * (4 + 7 * math.sin(turn)) * u),
                          round(ground - u * (5 + 28 * rise))))
        draw.line(spine, fill=ink, width=4)
        draw.line(spine, fill=green, width=2)
        draw.line(spine[11:20], fill=light, width=1)
        for index in (8, 17):
            x, y = spine[index]
            leaf = [(x, y), (x + side * 4, y - 1), (x + side * 5, y - 5), (x + side, y - 4)]
            draw.polygon(leaf, fill=ink)
            draw.line([(x + side, y - 1), (x + side * 3, y - 3)], fill=light, width=2)
    swing = math.sin(min(1, t * 1.55) * math.pi / 2)
    lash = []
    for step in range(27):
        u = step / 26
        lash.append((round(px - 12 + u * (6 + 23 * swing)),
                     round(ground - 1 - u * (6 + 23 * swing) - 6 * math.sin(5 * u - 4 * t) * u)))
    draw.line(lash, fill=ink, width=4)
    draw.line(lash, fill=green, width=2)
    draw.line(lash[13:23], fill=light, width=1)
    for index in (11, 19):
        x, y = lash[index]
        draw.polygon([(x - 1, y), (x - 2, y - 5), (x + 2, y - 2)], fill=green)
    # Front lip anchors the rising vines on the struck partner's floor tile.
    rim = [(px-12,ground-2),(px-9,ground-4),(px-2,ground-4),(px+3,ground-3),
           (px+10,ground-4),(px+13,ground-2),(px+10,ground),(px+3,ground+1),
           (px-6,ground+1),(px-12,ground-2)]
    draw.line(rim, fill=ink, width=4)
    draw.line(rim, fill=green, width=2)
    draw.line(rim[6:9], fill=light, width=1)

def build_frame(r, phase, frame, t):
    w,h = frame['w'],frame['h']
    canvas = Image.new('RGBA',(w,h))
    draw = ImageDraw.Draw(canvas)
    motif = r['motif']
    primary, detail, action = MOTIFS[motif].split()
    if move_parts := {30: ('martial/aura-core','forge/sun-crown'), 308: ('firebird/front-wing-spread','forge/wisp'), 638: ('normal-ink/bubble','tidal/foam-ring'), 380: ('motion-ink/staff-sweep','foliage/racing-edge')}.get(int(r['id'])):
        primary, detail = move_parts
    color = motif if motif in ('heal','cleanse') else r['palette']
    ink, shade, lit, white = PALETTES[color]
    tier = r['tier']
    px, py = frame['pivot']['x'],frame['pivot']['y']
    family = r['family']
    phasekey = phase['key']
    level = min(3, int(r['volley']))
    combo = min(3, int(r['combo']))
    move = int(r['id'])
    # Place a physical contact forward of the limb, but keep ground and target effects centred.
    cx = px if .27*w < px < .73*w else .48*w
    cy = min(.7*h,max(.28*h,py))
    if phasekey == 'beam':
        x0 = px + phase['span']['left']
        x1 = x0 + phase['span']['width']
        thickness = max(1,min(py,h-1-py,h*(.11 if tier=='ultimate' else .08)))
        # The native endpoint is already moving. Keep both ends exact at every age.
        upper=[]; lower=[]
        for x in range(round(x0),round(x1)+1,2):
            u=(x-x0)/max(1,x1-x0)
            neck=.32+.68*math.sin(math.pi*max(0,min(1,u)))**.45
            phase_angle=TAU*(3*u-2*t)
            ripple=.82+.18*math.sin(phase_angle)
            radius=max(1,thickness*neck*ripple)
            upper.append((x,round(py-radius)));lower.append((x,round(py+radius)))
        draw.polygon(upper+lower[::-1],fill=shade)
        draw.line([(x0,py),(x1,py)],fill=lit,width=max(1,round(thickness*.9)))
        draw.line([(x0,py),(x1,py)],fill=white,width=max(1,round(thickness*.36)))
        for j in range(3):
            u=(j/3+t*.8)%1
            sx=x0+u*(x1-x0)
            stamp(canvas,primary,(t+u*.3)%1,color,sx,py,w*.25,h*.56)
        stamp(canvas,detail,t,color,x1-min(5,.045*w),py,w*.19,h*.78)
        return canvas
    cycle = math.sin(math.pi*t)
    punch = max(.13,1-t**1.65)
    weight = .78 if tier=='basic' else .94 if tier=='ultimate' else .88
    width,height=w*weight,h*.93
    group = move in (5,6,7,9,11,13,15,17,19,21,23,25,27)
    if group:
        # A linked pair at the recipient's feet identifies a party-wide cast even in a duel.
        for side in (-1,1):
            stamp(canvas,'tidal/pulse-hoop',t,color,cx+side*w*(.17+.09*t),cy+h*.27,w*.44,h*.33)
    # Travel art is attached to the native projectile. Small echoes describe its
    # shape without adding extra simulated projectiles or a second hit.
    if move == 112 and phasekey == 'contact':
        bloom_bind(draw, px, py, t, PALETTES[color])
        return canvas
    if motif=='bind' and move == 669 and phasekey in ('contact','target_single'):
        # Two thin vines climb opposite sides of the body from a common ground root.
        base_y=min(h-2,cy+h*.36)
        extension=.25+.70*math.sin(min(1,t*1.8)*math.pi/2)
        for side in (-1,1):
            points=[]
            for j in range(20):
                u=j/19*extension
                root=cx+side*w*.11
                x=root+side*w*(.06+.24*math.sin(u*TAU*1.17+t*1.8))
                y=base_y-u*h*.72
                points.append((round(x),round(y)))
            draw.line(points,fill=ink,width=3)
            draw.line(points,fill=lit,width=1)
            for j in (7,15):
                x,y=points[j]
                draw.polygon([(x,y),(x+side*4,y-1),(x+side*5,y-4),(x+side,y-3)],fill=shade)
                draw.point((x+side*3,y-2),fill=lit)
        return canvas
    if phasekey=='recipient' and (motif=='eye' or action=='guard'):
        # Keep the partner visible inside the emblem at mobile battle zoom.
        rx=round(w*(.16+.04*cycle))
        ry=round(h*(.07+.04*cycle)) if motif=='eye' else round(h*(.15+.025*cycle))
        ex,ey=round(cx),round(cy-h*.07)
        if motif=='eye':
            outline=[(-rx,0),(-rx//2,-ry),(rx//2,-ry),(rx,0),(rx//2,ry),(-rx//2,ry),(-rx,0)]
            pupil=max(1,round(ry*.35))
            draw.ellipse((ex-pupil,ey-pupil,ex+pupil,ey+pupil),fill=lit,outline=ink)
        else:
            outline=[(-rx,-ry),(-rx//3,-ry),(0,-ry-1),(rx//3,-ry),(rx,-ry),(rx,0),(rx//2,ry//2),(0,ry),(-rx//2,ry//2),(-rx,0),(-rx,-ry)]
        points=[(ex+x,ey+y) for x,y in outline]
        draw.line(points,fill=ink,width=3)
        draw.line(points,fill=lit,width=1)
        if .25<t<.78:
            draw.point((ex-rx//2,ey-ry),fill=white)
        return canvas
    if phasekey == 'travel':
        main_x=w*(.48+.06*math.sin(TAU*t))
        count = 3 if motif in ('salvo','spray') else min(level,2)
        for j in range(count):
            y=cy+(j-(count-1)*.5)*h*.26
            x=main_x-(j%2)*w*.13
            draw.line([(max(0,x-w*.39),y+1),(x,y)],fill=shade,width=2)
            stamp(canvas,detail,(t+j*.13)%1,color,x-w*.2,y,w*.39,h*.48)
            stamp(canvas,primary,(t+j*.1)%1,color,x+w*.10,y,width*.74,height/(1+.32*(count-1)))
        return canvas
    contact = phasekey=='contact' and family in ('beam','travel','contact')
    if contact:
        stamp(canvas,detail,t,color,cx,cy,width*(.52+.48*cycle),height*(.67+.32*cycle))
        if t<.54:
            stamp(canvas,'motion-ink/hit-spark',min(.96,t*1.6),color,cx,cy,width*.48*punch,height*.73*punch)
    elif action == 'rise':
        rings = 1+(move-2)%3 if motif=='heal' else (2 if group or move==29 else 1)
        for j in range(rings):
            u=(t*.75+j/rings)%1
            stamp(canvas,detail,u,color,cx+math.sin(TAU*u)*w*.14,cy+h*(.33-.7*u),w*.38,h*.31)
        stamp(canvas,primary,t,color,cx,cy+h*(.18-.39*t),width*(.57+.32*cycle),height*.78)
    elif action == 'guard':
        stamp(canvas,detail,t,color,cx,cy,width*(.62+.27*cycle),height*.85)
        stamp(canvas,primary,t,color,cx,cy+h*.05,width*(.57+.23*cycle),height*.94)
    elif action == 'wave':
        for j in range(3):
            u=(t*.83+j/3)%1
            if motif=='sonic':
                stamp(canvas,primary,u,color,cx+w*(u-.5)*.82,cy,w*(.2+.29*u),h*(.34+.61*u))
            else:
                stamp(canvas,primary,u,color,cx+w*(u-.5)*.62,cy+h*.09,w*.57,h*(.52+.4*cycle))
        stamp(canvas,detail,t,color,cx+w*.11,cy-h*.16,w*.38,h*.52)
    elif action in ('sweep','thrust','lance'):
        sweeping=action=='sweep'
        bias=-1 if r['swing'] in ('down','backhand','overhead') else 1
        angle=(53-99*t)*bias if sweeping else 0
        tip=cx+w*(-.16+.34*min(1,t*2))
        stamp(canvas,detail,t,color,tip-w*.16,cy+h*.1,width*.68,height*.7,angle)
        stamp(canvas,primary,t,color,tip,cy,width*(.65+.31*punch),height,angle)
        if combo>1 and tier!='basic' and t>.38:
            stamp(canvas,primary,(t-.38)/.62,color,cx+w*.05,cy+h*.10,width*.64,height*.66,-angle,True)
    elif action == 'close':
        distance=(.06+.27*(1-min(1,t*2.6))+.10*max(0,t-.7))*h
        stamp(canvas,detail,t,color,cx,cy+distance,width*.85,height*.72)
        stamp(canvas,primary,t,color,cx,cy-distance,width*.90,height*.73)
    elif action == 'slam':
        landing=min(1,t*3.2)
        stamp(canvas,primary,t,color,cx,cy+h*(landing*.29-.23),width*.81,height*(1-.38*t))
        if t>.18:
            stamp(canvas,detail,(t-.18)/.82,color,cx,cy+h*.21,width*(.45+.52*t),height*.60)
    elif action == 'salvo':
        for j in range(3 if move!=432 else 5):
            u=max(0,min(1,t*1.9-j*.13))
            dest=(j%3-1)*w*.26
            if u<.72:
                stamp(canvas,primary,u,color,cx+dest*u,cy+h*(u-.35)*.76,w*.40,h*.42,-55+j*18)
            else:
                stamp(canvas,detail,min(.79,(u-.72)/.28),color,cx+dest,cy+(j%2)*h*.13,w*.52,h*.64)
    elif action in ('orbit','whirl'):
        for j in range(2):
            a=TAU*(t*.72+j*.5)
            stamp(canvas,detail,t,color,cx+w*.27*math.cos(a),cy+h*.20*math.sin(a),w*.35,h*.4,25*math.sin(a))
        stamp(canvas,primary,t,color,cx,cy,width*(.68+.26*cycle),height,t*195 if action=='whirl' else 0)
    elif action == 'cloud':
        for j in range(3):
            u=(t*.82+j*.23)%1
            stamp(canvas,detail if j==1 else primary,u,color,cx+(j-1)*w*(.14+.08*t),cy+h*(.22-.44*u),width*.62,height*(.61+.29*u))
    else:
        stamp(canvas,detail,t,color,cx,cy,width*(.58+.4*t),height*(.55+.39*t))
        stamp(canvas,primary,t,color,cx,cy,width*(.61+.37*cycle),height*(.72+.24*cycle))
    # Sparse material flecks separate the swift contact from its quieter release.
    if phasekey not in ('recipient','release','cue') and .10 < t < .92:
        count = 4 if tier=='ultimate' else 2
        for j in range(count):
            a = (j+.33)*TAU/count + (int(r['id'])%7)*.17
            x=round(cx+math.cos(a)*w*(.12+.34*t))
            y=round(cy+math.sin(a)*h*(.11+.32*t))
            draw.line([(x,y),(x+round(math.cos(a)*2),y+round(math.sin(a)*2))],fill=white if t<.48 else lit)
    return canvas

def batch(r):
    if int(r['id'])>=623: return 8
    if r['tier']=='support': return 1
    if r['family']=='melee': return 2 if r['tier']=='basic' else 3
    return {'travel':4,'beam':5,'target_single':6,'contact':7}[r['family']]

def bake(r):
    move = int(r['id'])
    base_id = int(r['donor']) if move>=623 else move
    base = json.loads((ATLAS/f'{base_id}.json').read_text())
    if move>=623:
        base.update(key=move,battleRecord=move)
        (ATLAS/f'{move}.json').write_text(json.dumps(base,indent=2)+'\n', encoding='utf-8',newline='\n')
    with Image.open(ATLAS/f'{base_id}.png') as source:
        size=source.size
    sheet=Image.new('RGBA',size)
    for phase in base['phases']:
        seq=phase['frames']
        for i,frame in enumerate(seq):
            tile=build_frame(r,phase,frame,(i+.24)/len(seq))
            if tile.getbbox() is None:
                raise ValueError(f"Blank {move} {phase['key']} frame {i}")
            sheet.paste(tile,(frame['x'],frame['y']))
    sheet.save(ATLAS/f'{move}.png')

if __name__ == '__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--batch',type=int,choices=range(1,9))
    args=parser.parse_args()
    with RECIPES.open(encoding='utf-8-sig') as source:
        recipes=list(csv.DictReader(source))
    for group in range(1,9):
        if args.batch and args.batch!=group: continue
        moves=[r for r in recipes if batch(r)==group]
        for r in moves:
            bake(r)
        print(f"Batch {group}: {len(moves)} moves",flush=True)
