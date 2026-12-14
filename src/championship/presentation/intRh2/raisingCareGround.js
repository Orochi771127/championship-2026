// Where a ranch care picture (food, dropping) touches the floor. Owner 2026-12-15: props must look
// placed in the map, not like a sticker on top of it. So each one gets the partners' contact shadow
// (same colour, same soft rim, drawn on the 3D floor by ranchGroundShadows.js) under its own base,
// instead of one thin fixed oval, and droppings, which had none, get one too.
import ground from '../../../data/championship/raising-care-ground.v1.json' with {type:'json'};

// A care picture lies on the floor, so unlike a standing partner its lowest row IS its near edge and
// the picture itself covers its footprint. What a player can see is the shade that creeps out from
// under that edge: a wide, shallow ellipse a little wider than the base (`widen`), `depth` of its
// width deep within [minDepth, maxDepth] native px, with `front` of its depth ahead of the base row
// once the 3D floor has raised it by `raise` (RANCH_CONTACT_SHADOW_RAISE). The shader's dark core
// ends at 0.55 of the radius, so with front above 0.45 the core just clears the base row.
export const CARE_GROUND=Object.freeze({widen:1.25,depth:.42,minDepth:3.2,maxDepth:5.5,front:.62,raise:.5});

// Rows are [key, centre x of the base, lowest drawn row, half width of the base], measured from the
// pictures (lower 35% of the largest shape, so flies do not count), in native px from the floor point.
const ROWS=new Map(ground.rows.map(([key,...row])=>[key,row]));
export const careGroundRow=key=>ROWS.get(key)??null;

// key: `${role}-${pose}` as the scene names its care art. Native px from the picture's floor point.
export function careGroundEllipse(key){
  const row=ROWS.get(key);
  if(!row)return null;
  const [x,base,half]=row,radiusX=half*CARE_GROUND.widen;
  const radiusY=Math.min(CARE_GROUND.maxDepth,Math.max(CARE_GROUND.minDepth,radiusX*CARE_GROUND.depth));
  return {x,y:base+radiusY*(CARE_GROUND.front-1+CARE_GROUND.raise),radiusX,radiusY};
}

// The flat-scene drawing of the same shadow (the partners' three nested passes).
export function drawCareGroundShadow(graphics,ellipse){
  graphics.clear();
  if(!ellipse)return;
  for(const k of [1,.8,.62]){
    graphics.ellipse(ellipse.x,ellipse.y,ellipse.radiusX*k,ellipse.radiusY*k);
    graphics.fill({color:0x02070a,alpha:.11});
  }
}
