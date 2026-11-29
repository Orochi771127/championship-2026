// Contact shadow under every fighter on the battle field.
//
// Until 2026-11-30 a fighter stood on a hard ellipse .42 x .13 of the current frame's
// width (depth/width 0.31, 22 % black), centred on the stand point. The arenas are drawn
// from 52 degrees (all eleven canvas.json: elevationDegrees 52), where a circle on the
// floor is 0.79 as deep as it is wide, so the shadow was flatter than the floor it lay on
// and read as a sticker; it also changed width with every pose and stayed full size under
// a fighter thrown into the air.
//
// This is the rule the ranch and the hunt already use (grounding/actorFootprint.js) at the
// arena's pitch: an ellipse under the species' measured lower body, mostly behind the
// nearest foot, soft at the rim with a darker core at the feet. It is sized from the
// standing body, so it holds still through an attack pose, and a lifted fighter leaves a
// smaller, lighter shadow on the floor. Presentation only: the stand the battle owns,
// timing and collision are untouched.
import {ACTOR_FOOTPRINT,actorFootprintEllipse} from '../grounding/actorFootprint.js';

export const BATTLE_CONTACT_SHADOW=Object.freeze({
  elevationDegrees:52,
  // Share of the depth shown ahead of the nearest foot (ranch 0.4, hunt 0.6). The battle camera
  // stands as far out as the hunt's: at 0.5 nearly all of the ellipse hid under the body.
  front:0.6,
  opacity:0.46,softCore:0.55,
  coreOpacity:0.3,coreRadius:0.52,
  colour:0x06040e
});
const SIN=Math.sin(BATTLE_CONTACT_SHADOW.elevationDegrees*Math.PI/180);
const DEPTH_RATIO=SIN*ACTOR_FOOTPRINT.depth;
// The cap that keeps a lying body shallow was set on the ranch's 40-degree floor. Left as is
// on a 52-degree floor it also flattened every squat standing body (height under 0.89 of the
// width); scaled with the floor it binds where it does on the ranch (under 0.73).
export const BATTLE_DEPTH_PER_HEIGHT=ACTOR_FOOTPRINT.depthPerHeight*SIN/Math.sin(40*Math.PI/180);

/**
 * The footprint of a standing body `bodyWidth` x `bodyHeight` screen px, relative to its
 * stand point (y down). `facing` -1 when the body is drawn mirrored; `nativeScale` screen px
 * per native px; `lift` screen px off the floor. Battle poses were never measured, so every
 * pose stands on the species' idle footprint.
 */
export function battleContactEllipse({speciesId,bodyWidth,bodyHeight,facing=1,nativeScale=1,lift=0}){
  return actorFootprintEllipse({speciesId,sequenceId:0,left:-bodyWidth/2,right:bodyWidth/2,top:-bodyHeight,bottom:0,
    facing,depthRatio:DEPTH_RATIO,front:BATTLE_CONTACT_SHADOW.front,unitsPerNative:nativeScale,lift,depthPerHeight:BATTLE_DEPTH_PER_HEIGHT});
}

/** Without sprites (a test double, no canvas): the same footprint as three nested ellipses. */
export function drawBattleContactFallback(graphic,x,y,ellipse,alpha=1){
  const {opacity,colour}=BATTLE_CONTACT_SHADOW;
  for(const [radius,share] of [[1,.34],[.78,.33],[.55,.33]])
    graphic.ellipse(x+ellipse.x,y+ellipse.y,ellipse.radiusX*radius,ellipse.radiusY*radius).fill({color:colour,alpha:opacity*share*ellipse.alpha*alpha});
}

function softDisc(softCore){
  const canvas=globalThis.document?.createElement?.('canvas');
  if(!canvas)return null;
  canvas.width=canvas.height=64;
  const ctx=canvas.getContext('2d');
  if(!ctx)return null;
  const g=ctx.createRadialGradient(32,32,0,32,32,32);
  g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(softCore,'rgba(255,255,255,1)');g.addColorStop(1,'rgba(255,255,255,0)');
  ctx.fillStyle=g;ctx.fillRect(0,0,64,64);
  return canvas;
}

/**
 * Two pooled sprites a fighter (rim and core) on one generated texture. `begin` opens a
 * frame, `place` shows a slot's shadow, `end` hides the slots that were not placed.
 * Returns null where sprites cannot be made; the caller then draws the fallback.
 */
export function createBattleContactShadows({PIXI,parent}){
  if(typeof PIXI?.Sprite!=='function'||typeof PIXI?.Texture?.from!=='function')return null;
  const canvas=softDisc(BATTLE_CONTACT_SHADOW.softCore);
  if(!canvas)return null;
  const texture=PIXI.Texture.from(canvas);
  const slots=new Map(),placed=new Set(),shown=new Map();
  let disposed=false;
  const make=()=>{
    const sprite=new PIXI.Sprite(texture);
    sprite.anchor.set(.5);sprite.tint=BATTLE_CONTACT_SHADOW.colour;sprite.visible=false;sprite.eventMode='none';
    parent.addChild(sprite);
    return sprite;
  };
  return Object.freeze({
    begin(){placed.clear();shown.clear();},
    place(slot,{x,y,ellipse,alpha=1}){
      if(disposed||!ellipse)return false;
      let pair=slots.get(slot);
      if(!pair){pair={rim:make(),core:make()};slots.set(slot,pair);}
      const cx=x+ellipse.x,cy=y+ellipse.y,strength=Math.max(0,Math.min(1,ellipse.alpha*alpha));
      pair.rim.position.set(cx,cy);pair.rim.width=ellipse.radiusX*2;pair.rim.height=ellipse.radiusY*2;
      pair.rim.alpha=BATTLE_CONTACT_SHADOW.opacity*strength;
      // The core stays at the feet: it lies along the front edge of the footprint.
      const k=BATTLE_CONTACT_SHADOW.coreRadius;
      pair.core.position.set(cx,cy+ellipse.radiusY*(1-k)*.5);pair.core.width=ellipse.radiusX*2*k;pair.core.height=ellipse.radiusY*2*k;
      // A lifted body has no contact: the core fades twice as fast as the rim.
      pair.core.alpha=BATTLE_CONTACT_SHADOW.coreOpacity*strength*ellipse.alpha;
      pair.rim.visible=pair.core.visible=strength>0;
      placed.add(slot);
      shown.set(slot,Object.freeze({slot,x:cx,y:cy,radiusX:ellipse.radiusX,radiusY:ellipse.radiusY,alpha:strength}));
      return true;
    },
    end(){for(const [slot,pair] of slots)if(!placed.has(slot))pair.rim.visible=pair.core.visible=false;},
    getDiagnostics:()=>Object.freeze({sprites:slots.size*2,shown:Object.freeze([...shown.values()]),
      depthRatio:DEPTH_RATIO,elevationDegrees:BATTLE_CONTACT_SHADOW.elevationDegrees}),
    dispose(){
      if(disposed)return;
      disposed=true;
      for(const pair of slots.values())for(const sprite of [pair.rim,pair.core]){sprite.parent?.removeChild(sprite);sprite.destroy();}
      slots.clear();placed.clear();shown.clear();
      texture.destroy(true);canvas.width=canvas.height=0;
    }
  });
}
