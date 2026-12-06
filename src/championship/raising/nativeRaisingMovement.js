// OVL18 02111A40 modes 0/1/2: approach, obstruction recovery and peer following.
// Same shared Nitro math used by the original ARM9, no Hunt AI rules reused.
import {nativeNormalizeQ12,nativeVectorLengthQ12} from "../hunt/capture/nativeCapturePhases.js";
import {battleAngleIndex} from "../battle/battleNativeMath.js";
import {nativeRaisingHeadings} from "./nativeRaisingGround.js";
import {BATTLE_CHARACTER_PROFILES,BATTLE_SPECIES_ENTITIES} from '../../data/championship/battleCharacterProfiles.js';
const mul=(a,b)=>Number(BigInt.asIntN(32,(BigInt(a)*BigInt(b)+2048n)>>12n));
const tile=p=>p.slice(0,2).map(n=>Math.trunc((n>>12)/8)||0);
const ranchTile=p=>p.slice(0,2).map(n=>Math.floor(n/32768));
// RANCH_CROWD_20261206 (product-only, ranch only): a walk that has not come 1 px closer to its destination for
// this many frames is treated like a native terrain obstruction (mode 1, 60 ticks), so two partners that block
// each other, or one pushed back by the spacing pass, turn aside and pick a new activity instead of waiting forever.
export const RANCH_WALK_STALL_FRAMES=60;
export const RANCH_FOOD_WALK_STALL_FRAMES=120;
const RANCH_PROGRESS_Q12=4096;
export function nativeRaisingPeerStopDistanceQ12(peer){
  const cell=BATTLE_CHARACTER_PROFILES[BATTLE_SPECIES_ENTITIES[peer.speciesIndex]]?.cells[0];
  return cell?Math.trunc((cell[2]-cell[0])/2)*3*4096:null;
}
// Product-only local steering. Preserve the destination and existing animation
// speed; a temporary lane choice never becomes a new exploration waypoint.
function ranchYieldStep(input, ground, peers, delta) {
  const [x,y]=input.positionQ12, speed=Math.hypot(...delta.slice(0,2));
  if(!speed)return delta;
  const nearby=[];
  const radius=9*4096;
  for(const peer of peers){
    if(peer.poolSlot===input.poolSlot||peer.detached||!peer.positionQ12||peer.positionQ12[2]>0)continue;
    const dx=peer.positionQ12[0]-x,dy=peer.positionQ12[1]-y;
    if(dx*dx+dy*dy>=(radius+6*4096)**2)continue;
    // A partner on the far side of a wall or fence is not in the way (RANCH_CROWD_20261206).
    if([0.25,0.5,0.75].some(s=>ground.readTerrain(...ranchTile([x+dx*s,y+dy*s]))===1))continue;
    // Leave room to approach an assigned food station between resting residents.
    // Moving peers and ordinary walks keep the full passing distance.
    const closeToStation=input.hasFood && input.mode===0 && peer.state===1 &&
      Math.hypot(peer.positionQ12[0]-input.destinationQ12[0],peer.positionQ12[1]-input.destinationQ12[1])<=radius;
    nearby.push({dx,dy,distance:Math.hypot(dx,dy),clearance:closeToStation?5*4096:radius,slot:peer.poolSlot});
  }
  if(!nearby.length)return delta;
  const canTake=(sx,sy)=>{
    if(ground.readTerrain(...ranchTile([x+sx,y+sy]))===1)return false;
    return nearby.every(({dx,dy,distance,clearance})=>{
      const projection=(sx*dx+sy*dy)/Math.hypot(sx,sy);
      if(projection<=0)return true;
      const approach=Math.min(projection,Math.max(speed*3,4*4096));
      return Math.hypot(dx-approach*sx/Math.hypot(sx,sy),dy-approach*sy/Math.hypot(sx,sy))>=Math.min(clearance,distance);
    });
  };
  if(canTake(delta[0],delta[1]))return delta;
  // Try the same relative side for both partners, so head-on encounters
  // naturally use opposite lanes. Try the other side if the floor is blocked.
  for(const degrees of [55,85,-55,-85]){
    const a=degrees*Math.PI/180;
    const sx=Math.round(delta[0]*Math.cos(a)-delta[1]*Math.sin(a));
    const sy=Math.round(delta[0]*Math.sin(a)+delta[1]*Math.cos(a));
    if(canTake(sx,sy)&&ground.readTerrain(...ranchTile([x+sx*4,y+sy*4]))!==1)return [sx,sy,delta[2]];
  }
  const inFront=nearby.filter(({dx,dy})=>dx*delta[0]+dy*delta[1]>0);
  if(inFront.some(p=>p.slot<input.poolSlot)&&canTake(-delta[0],-delta[1]))return [-delta[0],-delta[1],delta[2]];
  return [0,0,0];
}

export function stepNativeRaisingMovement(input,environment,{ranchPeers=null}={}) {
  if(![0,1,2].includes(input.mode))throw new Error("RAISING_MOVEMENT_MODE_REQUIRES_TRACE");
  let {mode,ticks,threshold,angleQ12,desiredAngleQ12}=input;
  let position=[...input.positionQ12],destination=[...input.destinationQ12],direction=[0,0,0];
  if(mode===0)direction=destination.map((n,i)=>(n-position[i])|0);
  else {
    ticks--;const [x,y]=tile(position),value=environment.readClearance(x,y);
    if(value<threshold||value<=1) {
      const limit=value<threshold-1?180:90;
      let difference=Math.abs((desiredAngleQ12>>12)-(angleQ12>>12));if(difference>180)difference=360-difference;
      if(difference<limit) {
        const neighbors=[[1,-1],[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1],[0,-1]];
        let best=-1,maximum=0;
        neighbors.forEach(([dx,dy],i)=>{const v=environment.readClearance(x+dx,y+dy);if(v>maximum){maximum=v;best=i;}});
        const dx=best>=0&&best<=2?4096:best>=4&&best<=6?-4096:0;
        const dy=best>=2&&best<=4?4096:best===0||best===6||best===7?-4096:0;
        desiredAngleQ12=Math.trunc(battleAngleIndex(dy,dx)*360/65535)*4096;
      }
    } else if(mode===2){
      if(input.peer?.positionQ12&&![4,5,18,21,22].includes(input.peer.state))desiredAngleQ12=Math.trunc(battleAngleIndex(input.peer.positionQ12[1]-position[1],input.peer.positionQ12[0]-position[0])*360/65535)*4096;
      else ticks=0;
    }
    let current=angleQ12-Math.floor(angleQ12/(360*4096))*360*4096;
    const target=desiredAngleQ12-Math.floor(desiredAngleQ12/(360*4096))*360*4096;
    if(target-180*4096>current)current+=360*4096;
    if(target+180*4096<current)current-=360*4096;
    angleQ12+=Math.max(-40960,Math.min(40960,mul(target-current,0x333)));
    if(angleQ12<0)angleQ12+=360*4096;
    if(angleQ12>=360*4096)angleQ12-=360*4096;
    const [sin,cos]=nativeRaisingHeadings[angleQ12>>12];direction=[cos,sin,0];
  }
  if(direction.some(Boolean))direction=nativeNormalizeQ12(direction);
  let delta=direction.map((n,i)=>i<2?mul(n,0xb33):n);
  if(input.state===3||input.state===16)delta=delta.map((n,i)=>i<2?n*2:n);
  if(input.slow===1)delta=delta.map((n,i)=>i<2?Math.trunc(n/3)||0:n);
  else if(input.fast===1)delta=delta.map((n,i)=>i<2?mul(n,input.hasFood===false?0x4cd:0x1800):n);
  // Keep mode2's existing timer/turning. Stop continuously at the same peer
  // width used by idle selection; a peer moving away permits movement again.
  if(mode===2&&input.peer?.positionQ12&&nativeRaisingPeerStopDistanceQ12(input.peer)!==null&&![4,5,18,21,22].includes(input.peer.state)){
    const remaining=nativeVectorLengthQ12(input.peer.positionQ12.slice(0,2).map((n,i)=>n-position[i]).concat(0))-nativeRaisingPeerStopDistanceQ12(input.peer);
    const length=nativeVectorLengthQ12(delta);
    if(remaining<=0)delta=[0,0,0];
    else if(length>remaining)delta=delta.map(n=>Math.trunc(n*remaining/length));
  }
  if(ranchPeers)delta=ranchYieldStep(input,environment,ranchPeers,delta);
  let flipBits=delta[0]<0?0:1;
  if(ranchPeers&&delta[0]===0)flipBits=input.flipBits??1;
  const candidate=position.map((n,i)=>(n+delta[i])|0);
  if(environment.readTerrain(...(ranchPeers?ranchTile(candidate):tile(candidate)))===1) {
    if(mode===0){destination=candidate;mode=1;ticks=60;threshold=environment.readClearance(...tile(position));}
    else {desiredAngleQ12=angleQ12>180*4096?angleQ12-180*4096:angleQ12+180*4096;angleQ12=desiredAngleQ12;}
  } else position=candidate;
  let ranchStall=0,ranchMark=null,ranchGoal=null;
  if(ranchPeers&&mode===0){
    const distance=Math.hypot(destination[0]-position[0],destination[1]-position[1]);
    const sameGoal=Array.isArray(input.ranchGoal)&&input.ranchGoal[0]===destination[0]&&input.ranchGoal[1]===destination[1]&&Number.isFinite(input.ranchMark);
    ranchGoal=[destination[0],destination[1]];
    if(!sameGoal||distance<=input.ranchMark-RANCH_PROGRESS_Q12){ranchMark=distance;ranchStall=0;}
    else {ranchMark=input.ranchMark;ranchStall=(input.ranchStall|0)+1;}
    if(ranchStall>=(input.hasFood?RANCH_FOOD_WALK_STALL_FRAMES:RANCH_WALK_STALL_FRAMES)){
      // Turn a quarter aside from the destination (the side follows the pool slot, so two partners facing each
      // other step to opposite sides) and let the native recovery timer end the walk.
      const toward=Math.trunc(battleAngleIndex(destination[1]-position[1],destination[0]-position[0])*360/65535);
      const aside=((toward+((input.poolSlot|0)%2?90:270))%360+360)%360;
      mode=1;ticks=60;threshold=environment.readClearance(...tile(position));destination=[...position];
      angleQ12=aside*4096;desiredAngleQ12=angleQ12;ranchStall=0;ranchMark=null;ranchGoal=null;
    }
  }
  if(position[0]<0)position[0]=environment.pixelWidth*4096;
  else if(position[0]>environment.pixelWidth*4096)position[0]=0;
  const result={...input,positionQ12:position,destinationQ12:destination,directionQ12:direction,mode,ticks,threshold,angleQ12,desiredAngleQ12,flipBits};
  if(ranchPeers)Object.assign(result,{ranchStall,ranchMark,ranchGoal});
  return result;
}
export function nativeRaisingMovementArrived(actor) {
  return actor.mode===0 ? nativeVectorLengthQ12(actor.positionQ12.map((n,i)=>n-actor.destinationQ12[i]))<20480 : actor.ticks<=0;
}
