"""Bake native-resolution original art into the registered battle cell geometry."""
import base64
import json
import math
import subprocess
from pathlib import Path
from PIL import Image, ImageChops, ImageDraw, ImageFilter
from bake_normal_pixel_moves import part, pack

PRODUCTION = Path("assets/production")
OUT = PRODUCTION / "battle-effects-original-20261210/effects.png"
NEAREST = Image.Resampling.NEAREST
# Shared action sequences that do not already have a drawn shared-bank emblem.
COMMON = {
    0: ("motion-ink/hit-spark","neutral"), 1: ("martial/triple-scar","fire"),
    2: ("psion/ward","water"), 3: ("arc-contact/contact-splinters","thunder"),
    4: ("blades/cut-flash","metal"), 5: ("martial/focus-core","light"),
    6: ("martial/dust-shear","earth"), 7: ("psion/eye","psychic"),
    8: ("tidal/foam-ring","water"), 9: ("forge/flare-burst","fire"),
    21: ("martial/focus-lines","light"), 22: ("psion/ward","metal"),
    23: ("martial/thrust-flare","wind"), 24: ("forge/ember","fire"),
    25: ("fae-prism/glint","light"), 26: ("psion/lens","psychic"),
    27: ("martial/palm-pulse","earth"), 28: ("blades/crescent","metal"),
    29: ("psion/nova-star","thunder"),
}

def source_layers():
    proc = subprocess.run(["node",Path(__file__).with_name("battle_atlas_layers.mjs")],
                          capture_output=True,check=True)
    result = {}
    for line in proc.stdout.splitlines():
        row = json.loads(line)
        img = Image.frombytes("RGBA",(row["width"],row["height"]),base64.b64decode(row["pixels"]))
        result[row["bank"],row["cell"]] = (img, row["origin"], 2)
    return result

def shared_glyphs():
    data=json.loads((PRODUCTION/"public-runtime/shared-vfx.render.v1.json").read_bytes())
    result={}
    for sheet in [data,data["localizedText"]["sets"]["zh-Hant"]]:
        with Image.open(sheet["image"]["src"]) as atlas:
            for row in sheet["cells"]:
                if row["bankId"]!=1 or row["blank"]:continue
                x,y,w,h=row["frame"]
                result[1,row["cell"]]=(atlas.crop((x,y,x+w,y+h)).convert("RGBA"),
                                        row["origin"],row["pixelsPerNativePixel"])
    return result

def fit(cell, artwork):
    image,anchor,density=artwork
    _,_,w,h=cell["frame"];ox,oy=cell["origin"]
    box=image.getchannel("A").getbbox()
    if not box:return None
    crop=image.crop(box)
    scale=min(1/density,(w-2)/crop.width,(h-2)/crop.height)
    dimensions=(max(1,round(crop.width*scale)),max(1,round(crop.height*scale)))
    ink=crop.resize(dimensions,NEAREST)
    if not ink.getbbox():ink=crop.resize(dimensions,Image.Resampling.BOX)
    x=max(1,min(w-dimensions[0]-1,round(ox+(box[0]-anchor[0])*scale)))
    y=max(1,min(h-dimensions[1]-1,round(oy+(box[1]-anchor[1])*scale)))
    frame=Image.new("RGBA",(w,h));frame.alpha_composite(ink,(x,y))
    return frame

def part_frame(cell,key,palette,progress):
    data,_=pack(key.split("/")[0]);length=len(data["clips"][key.split("/")[1]])
    tile=part(key,round(progress*(length-1)),palette)
    box=tile.getbbox()
    if not box:raise ValueError((key,progress))
    tile=tile.crop(box)
    _,_,w,h=cell["frame"]
    pulse=.65+.30*math.sin(progress*math.pi)
    scale=min((w-2)/tile.width,(h-2)/tile.height)*pulse
    ink=tile.resize((max(1,round(tile.width*scale)),max(1,round(tile.height*scale))),NEAREST)
    if not ink.getbbox():
        ink=tile.filter(ImageFilter.MaxFilter(3)).resize(ink.size,Image.Resampling.BOX)
    out=Image.new("RGBA",(w,h))
    ox,oy=cell["origin"]
    x=max(1,min(w-ink.width-1,round(ox-ink.width/2)))
    y=max(1,min(h-ink.height-1,round(oy-ink.height/2)))
    out.alpha_composite(ink,(x,y));return out

def finish(frame):
    # Collapse soft coverage to 3 opacity levels and give the silhouette a one-pixel edge.
    alpha=frame.getchannel("A").point(lambda v:0 if v<12 else 125 if v<90 else 205 if v<170 else 255)
    if not alpha.getbbox():return None
    frame.putalpha(alpha)
    rim=ImageChops.subtract(alpha.filter(ImageFilter.MaxFilter(3)),alpha)
    rim=rim.point(lambda a:min(a,215))
    border=Image.new("RGBA",frame.size,(40,35,56,0));border.putalpha(rim)
    border.alpha_composite(frame)
    return border

def main():
    descriptor=json.loads((PRODUCTION/"public-runtime/battle-effects.render.v1.json").read_bytes())
    profiles=json.loads(Path("src/data/championship/battleEffectProfiles.json").read_bytes())
    places={}
    for bank in profiles["banks"]:
        for seq in bank["sequences"]:
            for i,f in enumerate(seq["frames"]):
                places.setdefault((bank["id"],f["cell"]),(seq["id"],i/max(1,len(seq["frames"])-1)))
    artwork=source_layers();artwork.update(shared_glyphs())
    atlas=Image.new("RGBA",(1024,1024))
    occupied=Image.new("1",atlas.size);mask=ImageDraw.Draw(occupied)
    for row in descriptor["cells"]:
        x,y,w,h=row["frame"];key=(row["bankId"],row["cell"])
        assert not occupied.crop((x,y,x+w,y+h)).getbbox(),key
        mask.rectangle((x,y,x+w-1,y+h-1),fill=1)
        if row["blank"]:continue
        seq,t=places.get(key,(0,0))
        frame=fit(row,artwork[key]) if key in artwork else None
        if frame is not None:frame=finish(frame)
        if frame is None:
            motif,color=COMMON.get(seq,("motion-ink/hit-spark","light")) if key[0]==1 else ("forge/flare-burst","light")
            frame=finish(part_frame(row,motif,color,t))
        if frame is None:raise ValueError(("empty visible cell",key))
        atlas.alpha_composite(frame,(x,y))
    OUT.parent.mkdir(parents=True,exist_ok=True);atlas.save(OUT,optimize=True)

if __name__=="__main__":main()
