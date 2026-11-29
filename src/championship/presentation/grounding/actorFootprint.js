// Where a drawn body touches the ground, for every scene that stands a 2D partner on a
// tilted floor (ranch 40 degrees, hunt 51-55, battle 52).
//
// On a tilted ground the lowest drawn pixel is the NEAREST foot, so the body stands mostly
// BEHIND it. A shadow centred on that pixel lies half in front of the partner and reads as
// a sticker. The footprint here is an ellipse under the measured lower body:
//   centre x  the species' lower-body mass centre for this sequence, mirrored with the facing;
//   width     its lower-body width, clamped to 25-46 % of the drawn width each side;
//   depth     that of a ground circle seen at the scene's elevation, capped by the drawn
//             height (a lying body is shallow), never under `minDepth` native px;
//   position  only `front` of the depth shows ahead of the nearest foot;
//   lift      a body off the ground keeps its shadow on the ground, smaller and lighter.
// Pure numbers: the ranch, hunt and battle renderers each draw the result their own way.
// The table is rebuilt from the live artwork by `npm run art:footprints:build`.
import table from '../../../data/championship/raising-contact-footprints.v1.json' with {type:'json'};

export const ACTOR_FOOTPRINT=Object.freeze({front:table.front,depth:table.depth,depthPerHeight:table.depthPerHeight,
  minDepth:table.minDepth,sequences:Object.freeze([...table.sequences])});
const rows=new Map(table.rows.map(([id,sequence,offset,lower])=>[`${id}:${sequence}`,Object.freeze([offset,lower])]));
const measured=new Set(table.sequences);

/**
 * [offset, width] of the lower body as fractions of the drawn width.
 * A measured sequence without a row measured as the default. A sequence that was never
 * measured (an attack, a bound pose) stands on the species' idle footprint, which is far
 * closer than a centred default for a body with a long tail or one wing.
 */
export function actorFootprintRow(speciesId,sequenceId){
  const id=speciesId?.replace(/^championship:creature:/,'');
  return rows.get(`${id}:${sequenceId}`)??(measured.has(sequenceId)?null:rows.get(`${id}:0`))??table.default;
}

/**
 * `left`/`right`/`top`/`bottom`: the drawn bounds in actor-local units, ground at y = 0, y down.
 * `facing`: -1 when the drawing is mirrored. `depthRatio`: sin(elevation) x ACTOR_FOOTPRINT.depth.
 * `unitsPerNative`: local units per native pixel. `lift`: extra height off the ground, local units.
 * `depthPerHeight`: the cap that keeps a lying body shallow, as a share of the drawn height.
 * Returns the ellipse in the same units, or null without a drawing.
 */
export function actorFootprintEllipse({speciesId,sequenceId,left,right,top,bottom,facing=1,depthRatio,
  front=ACTOR_FOOTPRINT.front,unitsPerNative=1,lift=0,depthPerHeight=ACTOR_FOOTPRINT.depthPerHeight}){
  const width=right-left,height=bottom-top;
  if(![left,top,width,height,depthRatio].every(Number.isFinite)||width<=0||height<=0||!(depthRatio>0))return null;
  const [offset,lower]=actorFootprintRow(speciesId,sequenceId);
  const hover=1/(1+(Math.max(0,-bottom)+Math.max(0,Number.isFinite(lift)?lift:0))/height);
  const radiusX=Math.min(Math.max(lower/2,.25),.46)*width*hover;
  const radiusY=Math.max(Math.min(radiusX*depthRatio,height*depthPerHeight),ACTOR_FOOTPRINT.minDepth*unitsPerNative);
  return {x:left+width/2+offset*width*(facing<0?-1:1),y:Math.max(bottom,0)-(1-front)*radiusY,radiusX,radiusY,alpha:hover,bodyWidth:width};
}
