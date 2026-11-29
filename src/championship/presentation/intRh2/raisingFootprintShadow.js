// Contact shadow for every resident without a pixel-reviewed contact (shadow audit 2026-10-30).
// On a 40-degree ground the lowest drawn pixel is the NEAREST foot, so the footprint lies behind
// it: the ellipse sits mostly under the body and only `front` of its depth shows in front of the
// feet. The rule and the measured table are shared by every scene (grounding/actorFootprint.js);
// this is the ranch's view of it: native pixels at the ranch pitch.
import {ACTOR_FOOTPRINT,actorFootprintEllipse,actorFootprintRow} from '../grounding/actorFootprint.js';
import {RANCH_DEFAULT_VIEW_PITCH} from '../ranchThreeCoordinates.js';

export const RAISING_FOOTPRINT=Object.freeze({front:ACTOR_FOOTPRINT.front,depthPerHeight:ACTOR_FOOTPRINT.depthPerHeight,
  minDepth:ACTOR_FOOTPRINT.minDepth,ratio:Math.sin(RANCH_DEFAULT_VIEW_PITCH*Math.PI/180)*ACTOR_FOOTPRINT.depth});
export const raisingFootprintRow=actorFootprintRow;
// visible: drawn bounds in actor-local native px, ground at y = 0, already flipped when flipX.
export function getRaisingFootprintShadow(speciesId,sequenceId,visible,flipX=false){
  const {x,y,width,height}=visible??{};
  const ellipse=actorFootprintEllipse({speciesId,sequenceId,left:x,right:x+width,top:y,bottom:y+height,
    facing:flipX?-1:1,depthRatio:RAISING_FOOTPRINT.ratio});
  return ellipse&&{x:ellipse.x,y:ellipse.y,radiusX:ellipse.radiusX,radiusY:ellipse.radiusY,alpha:ellipse.alpha};
}
