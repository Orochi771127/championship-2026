// The field ring with the ranch expansion prototype's annex (2026-10-05).
//
// nativeRaisingGround.js composes the original board and is hash-locked by the
// cage authoring contract, so it is not edited. A ranch without the prototype
// grant goes straight to it. A ranch with the annex needs the same composition
// over a ring longer than twenty slots, which the original helpers refuse (they
// range-check the board slot), so this module repeats the composition and the
// spawn sampler with ring-slot origins. Tests replay both repeats over every
// original layout and require identical results, so the two cannot drift.

import source from "../../data/championship/catalogs/raising-ground.r1.json" with { type: "json" };
import { cageRuleDefinitionIndex, getCageDefinitionByModuleId } from "../cage/productCageCatalog.js";
import { RANCH_DECKS_LAYOUT, ranchRing, ringFieldTileOrigin, validateRanchLayout } from "../cage/ranchExpansion.js";
import { createNativeRaisingGround, findNativeRaisingOpenTile, nativeRaisingEntryPosition, nativeRaisingSpawnPosition } from "./nativeRaisingGround.js";

import { PRODUCT_RANCH_GRID, PRODUCT_RANCH_WORLD_WIDTH, PRODUCT_RANCH_WORLD_HEIGHT, PRODUCT_RANCH_CELL_CAP,
  productFieldTileOrigin, productLandCapacity, productOccupiedCellCount, validateProductRanch } from '../cage/productRanchGrid.js';

import { reviewGroundField,parseRaisingGroundField } from "./raisingGroundReview.js";
import sportsGround from '../../data/championship/catalogs/ranch-sports-ground.r1.json' with {type:'json'};
import threeGround from '../../data/championship/catalogs/ranch-three-ground.r1.json' with {type:'json'};
import { connectRanchGround } from "../cage/ranchConnections.js";
import { cageDefinitionShape } from '../cage/cageShapes.js';
const fields = source.fields.map((field) => {
  const cells = field.runs.flatMap(([count, ...v]) => Array.from({ length: count }, () => v));
  const clearance = field.clearanceRuns.flatMap(([count, v]) => Array(count).fill(v));
  if (cells.length !== field.width * field.height || clearance.length !== cells.length) throw new Error("INVALID_RAISING_GROUND_SOURCE");
  return { ...field, cells, clearance };
});
const selectedSportsGround=new Map(sportsGround.fields.map(f=>[f.definitionIndex,parseRaisingGroundField(f)]));
const modelContactGround=new Map(threeGround.fields.map(f=>[f.definitionIndex,parseRaisingGroundField(f)]));

/** 020502D8's origin for a ring slot. */
export function ringCageOrigin(definitionIndex, ringSlot) {
  const p = ringFieldTileOrigin(ringSlot, cageDefinitionShape(definitionIndex));
  return [p.tileX * 8, p.tileY * 8 - (ringSlot % 2 === 0 ? 24 : 0), 0];
}

/** The original composition loop, over ranchRing()'s placements and empty bays. */
export function composeRanchRingGround(ring) {
  const width = ring.ringCount * 6, height = 24, size = width * height;
  const terrain = new Uint8Array(size).fill(1), clearance = new Uint8Array(size), owners = new Int16Array(size).fill(-1);
  const placements = ring.placements.map((p) => ({ ...p, definitionIndex: getCageDefinitionByModuleId(p.moduleId).cageDefinitionIndex }));
  const steps = [...placements, ...ring.uncovered.map((slotIndex) => ({ definitionIndex: 36, slotIndex }))];
  for (const p of steps) {
    const f = reviewGroundField(p.definitionIndex) ?? fields[p.definitionIndex], row = p.slotIndex % 2, col = Math.floor(p.slotIndex / 2);
    const x = p.definitionIndex === 36 ? col * 12 + row * 6 : ringFieldTileOrigin(p.slotIndex, cageDefinitionShape(p.definitionIndex)).tileX;
    const y = row * 8, crop = row === 0 ? 3 : 0;
    for (let sy = crop; sy < f.height; sy++) for (let sx = 0; sx < f.width; sx++) {
      const i = (y + sy - crop) * width + ((x + sx) % width), [owner, type, distance] = f.cells[sy * f.width + sx];
      if (i >= size) throw new Error("RAISING_NATIVE_GROUND_BOUNDS");
      if (owner) { owners[i] = p.definitionIndex; terrain[i] = type; }
      if (distance) clearance[i] = distance;
    }
  }
  const map = new Map(placements.map((p) => [p.definitionIndex, p]));
  const read = (values, x, y, fallback) => x < 0 || y < 0 || x >= width || y >= height ? fallback : values[y * width + x];
  const wrap = (n, n2) => ((n % n2) + n2) % n2;
  return Object.freeze({ width, height, pixelWidth: width * 8, placements, terrain, clearance, owners,
    // Where the annex columns begin on the ring, in native pixels.
    ...(ring.annexStart !== null ? { annexStartPixel: ring.annexStart * 48 } : {}),
    readTerrain: (x, y) => terrain[wrap(y, height) * width + wrap(x, width)], readClearance: (x, y) => read(clearance, x, y, 0),
    cageAt(x, y) {
      if (!Number.isFinite(x) || !Number.isFinite(y) || y < 0 || y >= 192) return null;
      const tx = Math.trunc((((Math.trunc(x) % (width * 8)) + width * 8) % (width * 8)) / 8), ty = Math.trunc(y / 8);
      return map.get(read(owners, tx, ty, -1)) ?? null;
    },
    placement: (definition) => map.get(definition) ?? null,
    origin: (definition) => { const p = map.get(definition); return p ? ringCageOrigin(definition, p.slotIndex) : null; }
  });
}

/** The raising ground for any ranch: the original board, or the ring with its annex. */
export function createRanchRaisingGround(frame) {
  if (frame?.layoutVersion === PRODUCT_RANCH_GRID) return composeProductRanchGround(frame);
  if (frame?.layoutVersion !== RANCH_DECKS_LAYOUT) return createNativeRaisingGround(frame);
  if (![14, 16, 18, 20].includes(frame.unlockedCount) || !validateRanchLayout(frame.placements, {
    layoutVersion: frame.layoutVersion, mainUnlocked: frame.unlockedCount, expansion: frame.expansion ?? null })) {
    throw new Error("INVALID_RAISING_NATIVE_RANCH");
  }
  return composeRanchRingGround(ranchRing(frame));
}

/** 020500BC's sampler with ring-slot origins (repeat of nativeRaisingSpawnPosition). */
export function ringRaisingSpawnPosition(ground, definition, rng) {
  const p = ground.placement(definition), f = reviewGroundField(definition) ?? fields[definition];
  if (!p || !f || typeof rng?.next !== "function") throw new TypeError("NATIVE_RAISING_SPAWN_CONTEXT_REQUIRED");
  const origin = ringFieldTileOrigin(p.slotIndex, cageDefinitionShape(definition));
  const max = f.width * f.height - 1;
  let threshold = [0, 15, 23, 27, 29, 30, 31, 32, 33, 34].includes(definition) ? 1 : 2, rejections = 0;
  for (let guard = 0; guard < 100000; guard++) {
    const index = Math.trunc(max * rng.next(1) / 102);
    if (f.clearance[index] > threshold && (p.slotIndex % 2 !== 0 || index > f.width * 3))
      return [(index % f.width + origin.tileX) * 8 * 4096 + 16384, (Math.floor(index / f.width) + origin.tileY) * 8 * 4096 + 16384, 0];
    rng.next(1); if (++rejections > max) { rejections = 0; if (threshold > 0) threshold--; }
  }
  throw new Error("NATIVE_RAISING_SPAWN_RNG_EXHAUSTED");
}

export function ranchRaisingSpawnPosition(ground, definition, rng) {
  if (ground?.layoutVersion === PRODUCT_RANCH_GRID) return productRaisingSpawnPosition(ground, definition, rng);
  return ground?.annexStartPixel === undefined ? nativeRaisingSpawnPosition(ground, definition, rng) : ringRaisingSpawnPosition(ground, definition, rng);
}

/** nativeRaisingEntryPosition over the ring (repeat, with the ring sampler). */
export function ranchRaisingEntryPosition(ground, definition, rng, poolSlot) {
  if (ground?.layoutVersion === PRODUCT_RANCH_GRID) return productRaisingSpawnPosition(ground, definition, rng);
  if (ground?.annexStartPixel === undefined) return nativeRaisingEntryPosition(ground, definition, rng, poolSlot);
  const position = ringRaisingSpawnPosition(ground, definition, rng);
  const x = Math.trunc((position[0] >> 12) / 8), y = Math.trunc((position[1] >> 12) / 8);
  if (ground.readTerrain(x, y) !== 1) return position;
  const tile = findNativeRaisingOpenTile(ground, x, y, { centralBand: true, rng, poolSlot });
  return tile.distance > 0 ? [tile.x * 32768, tile.y * 32768, position[2]] : position;
}

// Product adaptation (hex cage world, 2026-10-26): source terrain stays
// unscaled and shares the exact art origin. Only placed cages are ground; an
// empty world position is void, and the world does not wrap.
export function composeProductRanchGround(frame) {
  const capacity = frame.landCapacity ?? (frame.gridAccess ? productLandCapacity(frame.gridAccess, frame.mainUnlockedCount ?? frame.unlockedCount ?? 20, frame.testAccessOverride) : PRODUCT_RANCH_CELL_CAP);
  if (!validateProductRanch(frame.placements, Math.max(capacity, productOccupiedCellCount(frame.placements)))) throw new Error('INVALID_PRODUCT_RAISING_RANCH');
  const width = PRODUCT_RANCH_WORLD_WIDTH / 8, height = PRODUCT_RANCH_WORLD_HEIGHT / 8;
  const terrain = new Uint8Array(width * height).fill(1), clearance = new Uint8Array(width * height);
  const owners = new Int16Array(width * height).fill(-1);
  // A gachapon royal cage (Owner 2026-11-03) lays out its own map (fieldDefinitionIndex) while the
  // simulation runs it by its base cage's rules (definitionIndex); for the 36 originals both agree.
  const placements = frame.placements.map((p,ownerIndex)=>{const fieldDefinitionIndex=getCageDefinitionByModuleId(p.moduleId).cageDefinitionIndex;
    return {...p,ownerIndex,definitionIndex:cageRuleDefinitionIndex(fieldDefinitionIndex),fieldDefinitionIndex};});
  for (const p of placements) {
    const f = p.fieldDefinitionIndex;
    const field = modelContactGround.get(f) ?? reviewGroundField(f) ?? selectedSportsGround.get(f) ?? fields[f];
    const origin = productFieldTileOrigin(p.slotIndex, cageDefinitionShape(f));
    for (let sy=origin.cropTopTiles; sy<field.height; sy++) for (let sx=0; sx<field.width; sx++) {
      const y=origin.tileY+sy, x=origin.tileX+sx;
      if (y<0 || y>=height || x<0 || x>=width) continue;
      const [owner,type,distance]=field.cells[sy*field.width+sx], index=y*width+x;
      if (owner) { owners[index]=p.ownerIndex??-1; terrain[index]=type; }
      if (distance) clearance[index]=distance;
    }
  }
  const map = new Map(placements.map(p=>[p.ownerIndex,p]));
  const byInstance=new Map(placements.map(p=>[p.instanceId,p]));
  const placement=reference=>typeof reference==='string'?byInstance.get(reference)??null:placements.find(p=>p.definitionIndex===reference)??null;
  const read = (values,x,y,fallback)=>!Number.isInteger(x)||!Number.isInteger(y)||y<0||y>=height||x<0||x>=width ? fallback : values[y*width+x];
  // The tiles a map opens when this edge of it joins a neighbour (`edges`: middle of the edge in its own pixels, then tile, word, ...).
  const edgeFloor=(ownerIndex,[mx,my])=>{const p=map.get(ownerIndex),edges=modelContactGround.get(p?.fieldDefinitionIndex)?.edges;if(!edges)return null;
    const o=productFieldTileOrigin(p.slotIndex,cageDefinitionShape(p.fieldDefinitionIndex)),w=modelContactGround.get(p.fieldDefinitionIndex).width;
    const row=edges.find(([x,y])=>x===mx-o.tileX*8&&y===my-o.tileY*8);
    return row?.slice(2).flatMap((v,n,all)=>n%2?[]:[(o.tileY+Math.floor(v/w))*width+o.tileX+v%w,all[n+1]])??null;};
  return Object.freeze(connectRanchGround({layoutVersion:PRODUCT_RANCH_GRID,width,height,pixelWidth:width*8,pixelHeight:height*8,
    placements,terrain,clearance,owners,
    readTerrain:(x,y)=>read(terrain,x,y,1), readClearance:(x,y)=>read(clearance,x,y,0),
    cageAt:(x,y)=>Number.isFinite(x)&&Number.isFinite(y)?map.get(read(owners,Math.floor(x/8),Math.floor(y/8),-1))??null:null,
    placement,edgeFloor,
    origin:reference=>{const p=placement(reference);if(!p)return null;
      const o=productFieldTileOrigin(p.slotIndex,cageDefinitionShape(p.fieldDefinitionIndex));return [o.tileX*8,o.tileY*8,0];}
  }));
}

function productSpawnPieces(ground,ownerIndex){
  const nav=ground.navigation,component=nav?.component,owners=ground.owners;
  if(!component||!owners||typeof nav.connectedOwners!=='function')return null;
  const joined=new Set(nav.connectedOwners(ownerIndex)),room=new Map(),mine=new Set();
  for(let i=0;i<component.length;i++){
    const c=component[i];if(c<0||!joined.has(owners[i])||ground.clearance[i]<=1)continue;
    room.set(c,(room.get(c)??0)+1);if(owners[i]===ownerIndex)mine.add(c);
  }
  let best=-1,size=-1;
  for(const c of [...mine].sort((a,b)=>a-b))if(room.get(c)>size){size=room.get(c);best=c;}
  return best<0?null:{component,best};
}
function productRaisingSpawnPosition(ground,definition,rng) {
  const p=ground.placement(definition), field=reviewGroundField(p?.definitionIndex) ?? fields[p?.definitionIndex];
  if(!p||!field||typeof rng?.next!=='function')throw new TypeError('NATIVE_RAISING_SPAWN_CONTEXT_REQUIRED');
  const candidates=[];
  for(let y=0;y<ground.height;y++)for(let x=0;x<ground.width;x++){
    if(ground.readClearance(x,y)>1 && ground.readTerrain(x,y)!==1 && ground.cageAt(x*8,y*8)?.ownerIndex===p.ownerIndex)candidates.push([x,y]);
  }
  if(!candidates.length)throw new Error('PRODUCT_RANCH_NO_SPAWN_GROUND');
  // RANCH_REACHABLE_20261221 (Owner 2026-12-21, RM-2): a cage's floor can be split into pieces by its own
  // rocks and walls. A new partner starts on the piece with the most room across this cage and the cages joined
  // to it (so it can walk to them too), not in a closed pocket. Still one draw; a one-piece floor is unchanged.
  const pieces=productSpawnPieces(ground,p.ownerIndex);
  if(pieces){
    const chosen=pieces.best,kept=candidates.filter(([cx,cy])=>pieces.component[cy*ground.width+cx]===chosen);
    if(kept.length&&kept.length<candidates.length)candidates.splice(0,candidates.length,...kept);
  }
  const [x,y]=candidates[Math.min(candidates.length-1,Math.max(0,Math.trunc(candidates.length*rng.next(1)/102)))];
  return [(x*8+4)*4096,(y*8+4)*4096,0];
}

/** Reconcile a saved contact point after Owner-approved prop relocation.
 * Valid positions and native layouts keep their original bytes/RNG sequence.
 * The nearest safe point stays in the actor's assigned instance.
 */
export function alignRanchRaisingPosition(ground,position,reference) {
  if(ground?.layoutVersion!==PRODUCT_RANCH_GRID)return position;
  const owner=ground.placement(reference);if(!owner)return position;
  const x=position[0]/4096,y=position[1]/4096;
  if(ground.readTerrain(Math.floor(x/8),Math.floor(y/8))!==1&&ground.cageAt(x,y)?.ownerIndex===owner.ownerIndex)return position;
  let best=null;
  for(let ty=0;ty<ground.height;ty++)for(let tx=0;tx<ground.width;tx++){
    if(ground.readTerrain(tx,ty)===1||ground.cageAt(tx*8,ty*8)?.ownerIndex!==owner.ownerIndex)continue;
    const px=tx*8+4,py=ty*8+4;
    const distance=(px-x)**2+(py-y)**2;
    const safe=ground.readClearance(tx,ty)>1;
    if(!best||(safe&&!best.safe)||(safe===best.safe&&distance<best.distance))best={px,py,distance,safe};
  }
  if(!best)throw Error('PRODUCT_RANCH_NO_OPEN_GROUND');
  return [best.px*4096,best.py*4096,position[2]??0];
}

// The native fallback is restricted to y=3..18. Product rows use a bounded
// nearest-owner search instead, never wrapping vertically onto another row.
export function findRanchRaisingOpenTile(ground,x,y,options={}) {
  if(ground?.layoutVersion!==PRODUCT_RANCH_GRID)return findNativeRaisingOpenTile(ground,x,y,options);
  let best=null;
  for(let ty=0;ty<ground.height;ty++)for(let tx=0;tx<ground.width;tx++){
    if(ground.readTerrain(tx,ty)===1 || !ground.cageAt(tx*8,ty*8))continue;
    const distance=Math.max(Math.abs(tx-x),Math.abs(ty-y));
    if(!best||distance<best.distance)best={x:tx,y:ty,distance};
  }
  if(!best)throw new Error('PRODUCT_RANCH_NO_OPEN_GROUND');
  return best;
}
