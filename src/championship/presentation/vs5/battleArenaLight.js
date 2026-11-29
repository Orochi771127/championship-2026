// The arena's own light on the fighters standing in it.
//
// The eleven arenas share one sun (scripts/battle-canvas/canvaslib.py SUN_FROM/SUN_AT): a
// shadow falls 21.1 px right and 24.4 px down for every world unit of height, where a unit
// of height rises 39.4 px on screen. The play-area pictures' painted shadows agree with it.
// Fighters were drawn in their raw colours with only a contact shadow, so they did not take
// the arena's light. Three presentation-only touches put them in it:
//   cast shadow  the current frame, flattened onto the floor along that sun direction;
//   ambient      a slight shift toward the floor colour of the arena (10 % at most), and
//                a brightness of 0.90-1.0 from the floor's luminance;
//   breathing    a standing fighter breathes about its feet (1.4 % on 1.6 s).
// The battle's stands, timing and collision are untouched. Reduced motion stops breathing.

/** Screen shift of the cast shadow per screen px of height above the floor. */
export const BATTLE_SUN=Object.freeze({x:21.1/39.4,y:24.4/39.4});
export const BATTLE_CAST_SHADOW=Object.freeze({colour:0x000000,opacity:0.26});

// Measured by scripts/qa/battle-light/measure_arena_floor.py from each live arena picture:
// the median floor colour where fighters stand, without the darkest and brightest fifth.
// tint = brightness x (0.9 + 0.1 x floor / max(floor)); brightness from the floor luminance.
const FLOOR=Object.freeze({
  field_bm01_01:[0xaa792a,0.493], field_bm02_01:[0x79a70f,0.574], field_bm03_01:[0x3b3540,0.216],
  field_bm04_01:[0x4b98b1,0.539], field_bm05_01:[0xd2e3f1,0.880], field_bm06_01:[0xdfb374,0.721],
  field_bm07_01:[0x535482,0.342], field_bm08_01:[0x4a6695,0.390], field_bm09_01:[0xb8a071,0.634],
  field_bm10_01:[0xb56311,0.433], field_bm11_01:[0x1b943b,0.454]
});
export const BATTLE_AMBIENT=Object.freeze({share:0.10,minBrightness:0.90,maxBrightness:1.0});

export function battleArenaBrightness(luminance){
  return Math.min(BATTLE_AMBIENT.maxBrightness,Math.max(BATTLE_AMBIENT.minBrightness,0.93+0.15*(luminance-0.45)));
}

/** The tint (0xRRGGBB) a fighter takes on this arena; white on an unknown one. */
export function battleArenaTint(fieldId){
  const floor=FLOOR[fieldId];
  if(!floor)return 0xffffff;
  const [colour,luminance]=floor,bright=battleArenaBrightness(luminance);
  const channels=[colour>>16&255,colour>>8&255,colour&255],top=Math.max(1,...channels);
  return channels.reduce((tint,c)=>(tint<<8)|Math.round(255*Math.min(1,bright*(1-BATTLE_AMBIENT.share+BATTLE_AMBIENT.share*c/top))),0);
}
export const BATTLE_ARENA_FIELDS=Object.freeze(Object.keys(FLOOR));

/**
 * Transform of the container that flattens an upright drawing onto the floor: a point v px
 * above the feet lands BATTLE_SUN x v to the right and below. Pixi computes c = sin(skewX) x
 * scaleY and d = cos(skewX) x scaleY, so scaleY = -|sun| and skewX = atan2(sun.x, sun.y)
 * give c = -sun.x, d = -sun.y; a and b stay 1 and 0.
 */
export function battleCastTransform(sun=BATTLE_SUN){
  return Object.freeze({scaleX:1,scaleY:-Math.hypot(sun.x,sun.y),skewX:Math.atan2(sun.x,sun.y),skewY:0});
}

/** Breath scale of a standing fighter at `ms`, `phase` in radians (spread per slot). */
export function battleIdleBreath(ms,phase=0){
  const s=Math.sin(ms*2*Math.PI/1600+phase);
  return Object.freeze({x:1-0.007*s,y:1+0.014*s});
}

/**
 * One pooled cast shadow a fighter: a container on the stand point carrying the
 * floor transform, holding a black copy of the drawn frame. `begin`/`place`/`end` as the
 * contact shadows; null where Pixi sprites cannot be made.
 */
export function createBattleCastShadows({PIXI,parent}){
  if(typeof PIXI?.Sprite!=='function'||typeof PIXI?.Container!=='function')return null;
  const floor=battleCastTransform(),slots=new Map(),placed=new Set();
  let disposed=false;
  const make=()=>{
    const holder=new PIXI.Container();
    holder.scale.set(floor.scaleX,floor.scaleY);holder.skew.set(floor.skewX,floor.skewY);holder.eventMode='none';
    const body=new PIXI.Sprite();body.tint=BATTLE_CAST_SHADOW.colour;
    holder.addChild(body);parent.addChild(holder);
    return {holder,body};
  };
  return Object.freeze({
    begin(){placed.clear();},
    /** `x`,`y`: the stand point; `sprite`: the fighter as drawn this frame. */
    place(slot,{x,y,sprite,opacity=BATTLE_CAST_SHADOW.opacity}){
      if(disposed||!sprite?.texture)return false;
      let pair=slots.get(slot);
      if(!pair){pair=make();slots.set(slot,pair);}
      const {holder,body}=pair;
      holder.position.set(x,y);
      body.texture=sprite.texture;body.anchor.copyFrom(sprite.anchor);body.scale.copyFrom(sprite.scale);
      body.rotation=sprite.rotation;body.position.set(sprite.x-x,sprite.y-y);
      holder.alpha=opacity*sprite.alpha;holder.visible=holder.alpha>0.005;
      placed.add(slot);
      return true;
    },
    end(){for(const [slot,pair] of slots)if(!placed.has(slot))pair.holder.visible=false;},
    getDiagnostics:()=>Object.freeze({shadows:slots.size,shown:placed.size,sun:BATTLE_SUN}),
    dispose(){
      if(disposed)return;
      disposed=true;
      for(const {holder} of slots.values()){holder.parent?.removeChild(holder);holder.destroy({children:true});}
      slots.clear();placed.clear();
    }
  });
}
