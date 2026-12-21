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
// RANCH_GAP_YIELD_20261207 (Owner: two partners crossing the same gap from both ends block each other): one lane,
// one way at a time. The partner that gives way backs out of the gap, steps off the other's path and waits until
// it has gone by; the other follows it closely. Both keep their destinations.
const RANCH_WALKING_STATES=[2,3,16];
export const RANCH_YIELD_MAX_FRAMES=300;
const RANCH_PASSING_MAX_WAIT=360,RANCH_STEERED_FRAMES=90,RANCH_TRAIL_STEP_Q12=3*4096,RANCH_TRAIL_REACH_Q12=6144,RANCH_TRAIL_MAX=160,RANCH_YIELD_OFFSET_Q12=8*4096,RANCH_FOLLOW_CLEARANCE_Q12=6*4096,RANCH_YIELD_STUCK_FRAMES=30,RANCH_NO_YIELD_FRAMES=120;
const NO_YIELD=Object.freeze({yieldTo:null,yieldFrames:0,yieldStuck:0});
// Only a partner still walking can be giving way: a mark left on one that stopped means nothing.
const givesWayTo=(peer,slot)=>peer.ranchYieldTo===slot&&!peer.detached&&peer.mode===0&&RANCH_WALKING_STATES.includes(peer.state);
// The partner given way to has gone by (or stopped walking, left, or reached its goal).
function ranchYieldDone(input,peer){
  if(!peer||peer.detached||!peer.positionQ12||!peer.destinationQ12||peer.mode!==0||!RANCH_WALKING_STATES.includes(peer.state))return true;
  const dirx=peer.destinationQ12[0]-peer.positionQ12[0],diry=peer.destinationQ12[1]-peer.positionQ12[1],length=Math.hypot(dirx,diry);
  if(length<4096)return true;
  return ((input.positionQ12[0]-peer.positionQ12[0])*dirx+(input.positionQ12[1]-peer.positionQ12[1])*diry)/length<-4*4096;
}
// A partner walking toward this position (head on), not one going the same way ahead of it.
function ranchComingAt(peer,position){
  if(!peer.destinationQ12)return false;
  return (peer.destinationQ12[0]-peer.positionQ12[0])*(position[0]-peer.positionQ12[0])+(peer.destinationQ12[1]-peer.positionQ12[1])*(position[1]-peer.positionQ12[1])>0;
}
// A walking partner close by that is giving way or walking back after it: the crowd around a gap is passing.
const RANCH_PASSING_NEAR_Q12=24*4096;
function ranchPassingNear(peer,input){
  if(peer.poolSlot===input.poolSlot||peer.detached||!peer.positionQ12||peer.mode!==0||!RANCH_WALKING_STATES.includes(peer.state))return false;
  if(!(Number.isInteger(peer.ranchYieldTo)||peer.ranchTrail?.length||peer.ranchYieldTo===input.poolSlot))return false;
  return Math.hypot(peer.positionQ12[0]-input.positionQ12[0],peer.positionQ12[1]-input.positionQ12[1])<=RANCH_PASSING_NEAR_Q12;
}
// One give-way step: off the other partner's path if there is room beside it, else straight back along it.
function ranchGiveWayStep(input,ground,peer,speed,canTake){
  const [x,y]=input.positionQ12,[px,py]=peer.positionQ12;
  let dirx=peer.destinationQ12[0]-px,diry=peer.destinationQ12[1]-py;const length=Math.hypot(dirx,diry)||1;dirx/=length;diry/=length;
  const offset=(x-px)*diry-(y-py)*dirx,ahead=(x-px)*dirx+(y-py)*diry;
  if(Math.abs(offset)>=RANCH_YIELD_OFFSET_Q12||ahead<0)return {delta:[0,0],clear:true};
  const side=offset?Math.sign(offset):(input.poolSlot%2?1:-1);
  const out=s=>[diry*s,-dirx*s];
  const tries=[out(side),[out(side)[0]+dirx,out(side)[1]+diry],[dirx,diry],[out(-side)[0]+dirx,out(-side)[1]+diry],out(-side)];
  for(const [vx,vy] of tries){
    const norm=Math.hypot(vx,vy),sx=Math.round(vx/norm*speed),sy=Math.round(vy/norm*speed);
    if((sx||sy)&&canTake(sx,sy)&&ground.readTerrain(...ranchTile([x+sx*4,y+sy*4]))!==1)return {delta:[sx,sy],clear:false};
  }
  return {delta:[0,0],clear:false,stuck:true};
}
// Product-only local steering. Preserve the destination and existing animation
// speed; a temporary lane choice never becomes a new exploration waypoint.
function ranchYieldStep(input, ground, peers, delta) {
  const result=ranchYieldSteer(input,ground,peers,delta);
  return Array.isArray(result)?{delta:result,...NO_YIELD}:result;
}
function ranchYieldSteer(input, ground, peers, delta) {
  const [x,y]=input.positionQ12, speed=Math.hypot(...delta.slice(0,2));
  const yielding=input.mode===0&&Number.isInteger(input.ranchYieldTo)?peers.find(peer=>peer.poolSlot===input.ranchYieldTo&&peer.poolSlot!==input.poolSlot):undefined;
  if(!speed&&!yielding)return delta;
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
    // A partner giving way to this one is followed closely (RANCH_GAP_YIELD_20261207).
    const followed=givesWayTo(peer,input.poolSlot);
    nearby.push({dx,dy,distance:Math.hypot(dx,dy),clearance:followed?RANCH_FOLLOW_CLEARANCE_Q12:closeToStation?5*4096:radius,slot:peer.poolSlot,peer});
  }
  const canTake=(sx,sy)=>{
    if(ground.readTerrain(...ranchTile([x+sx,y+sy]))===1)return false;
    return nearby.every(({dx,dy,distance,clearance})=>{
      const projection=(sx*dx+sy*dy)/Math.hypot(sx,sy);
      if(projection<=0)return true;
      const approach=Math.min(projection,Math.max(speed*3,4*4096));
      return Math.hypot(dx-approach*sx/Math.hypot(sx,sy),dy-approach*sy/Math.hypot(sx,sy))>=Math.min(clearance,distance);
    });
  };
  if(yielding!==undefined){
    const frames=(input.ranchYieldFrames|0)+1;
    if(!ranchYieldDone(input,yielding)&&frames<=RANCH_YIELD_MAX_FRAMES&&speed){
      const step=ranchGiveWayStep(input,ground,yielding,speed,canTake);
      const stuck=step.stuck?(input.ranchYieldStuck|0)+1:0;
      // Boxed in (a wall or a third partner behind): stop giving way, so the other one does.
      if(stuck<RANCH_YIELD_STUCK_FRAMES)return {delta:[...step.delta,delta[2]],yieldTo:yielding.poolSlot,yieldFrames:frames,yieldStuck:stuck};
    }
    // Boxed in or waited too long: stop giving way for a while, so the other partner gives way instead.
    if(frames>RANCH_YIELD_MAX_FRAMES||(speed&&!ranchYieldDone(input,yielding)))return {delta:[0,0,delta[2]],...NO_YIELD,noYield:RANCH_NO_YIELD_FRAMES};
  }
  if(!speed||!nearby.length)return delta;
  if(canTake(delta[0],delta[1]))return delta;
  // Try the same relative side for both partners, so head-on encounters
  // naturally use opposite lanes. Try the other side if the floor is blocked.
  for(const degrees of [55,85,-55,-85]){
    const a=degrees*Math.PI/180;
    const sx=Math.round(delta[0]*Math.cos(a)-delta[1]*Math.sin(a));
    const sy=Math.round(delta[0]*Math.sin(a)+delta[1]*Math.cos(a));
    if(canTake(sx,sy)&&ground.readTerrain(...ranchTile([x+sx*4,y+sy*4]))!==1)return [sx,sy,delta[2]];
  }
  // Head on with no room to pass (a gap): the higher pool slot gives way, unless it is boxed in; the other waits.
  const inFront=nearby.filter(({dx,dy})=>dx*delta[0]+dy*delta[1]>0).sort((a,b)=>a.distance-b.distance);
  const blocker=inFront[0];
  if(input.mode===0&&blocker&&!givesWayTo(blocker.peer,input.poolSlot)&&!((input.ranchNoYield|0)>0)
    &&blocker.peer.mode===0&&RANCH_WALKING_STATES.includes(blocker.peer.state)&&ranchComingAt(blocker.peer,input.positionQ12)
    &&(blocker.slot<input.poolSlot||(blocker.peer.ranchNoYield|0)>0)){
    const step=ranchGiveWayStep(input,ground,blocker.peer,speed,canTake);
    return {delta:[...step.delta,delta[2]],yieldTo:blocker.slot,yieldFrames:1,yieldStuck:step.stuck?1:0};
  }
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
  // RANCH_GAP_YIELD_20261207: after giving way, walk back the way it backed out (a straight line from beside the
  // gap would clip its edge), then on to the destination. The destination itself never changes.
  let ranchTrail=ranchPeers&&mode===0&&Array.isArray(input.ranchTrail)&&input.ranchTrail.length?input.ranchTrail.slice():null;
  if(ranchTrail&&!Number.isInteger(input.ranchYieldTo)){
    while(ranchTrail.length&&Math.hypot(ranchTrail.at(-1)[0]-position[0],ranchTrail.at(-1)[1]-position[1])<=RANCH_TRAIL_REACH_Q12)ranchTrail.pop();
    if(ranchTrail.length)direction=[ranchTrail.at(-1)[0]-position[0],ranchTrail.at(-1)[1]-position[1],0];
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
  let ranchYield=null,ranchSteered=0;
  if(ranchPeers){
    // A yield lookup must leave every neighbour visible for clearance and stall checks.
    if(!Array.isArray(ranchPeers))ranchPeers=[...ranchPeers];
    ranchYield=ranchYieldStep(input,environment,ranchPeers,delta);
    // Frames since other partners last bent this walk off its own line (sidestep, give way).
    ranchSteered=ranchYield.delta[0]!==delta[0]||ranchYield.delta[1]!==delta[1]?RANCH_STEERED_FRAMES:Math.max(0,(input.ranchSteered|0)-1);
    delta=ranchYield.delta;
  }
  let flipBits=delta[0]<0?0:1;
  if(ranchPeers&&delta[0]===0)flipBits=input.flipBits??1;
  let candidate=position.map((n,i)=>(n+delta[i])|0);
  // RANCH_GAP_YIELD_20261207 (product ranch only): a walk that other partners pushed off its line (or that walks
  // back after giving way) slides along the wall toward its destination instead of ending at the first touch; the
  // stall check below still ends it after RANCH_WALK_STALL_FRAMES without progress. Any other walk meets walls
  // exactly as before (the native obstruction turn).
  if(ranchPeers&&mode===0&&(ranchSteered>0||ranchTrail)&&(delta[0]||delta[1])&&environment.readTerrain(...ranchTile(candidate))===1){
    for(const degrees of [30,-30,55,-55,80,-80,90,-90]){
      const turn=degrees*Math.PI/180,sx=Math.round(delta[0]*Math.cos(turn)-delta[1]*Math.sin(turn)),sy=Math.round(delta[0]*Math.sin(turn)+delta[1]*Math.cos(turn));
      const slide=[(position[0]+sx)|0,(position[1]+sy)|0,(position[2]+delta[2])|0];
      if(environment.readTerrain(...ranchTile(slide))!==1){candidate=slide;break;}
    }
  }
  if(environment.readTerrain(...(ranchPeers?ranchTile(candidate):tile(candidate)))===1) {
    if(mode===0){destination=candidate;mode=1;ticks=60;threshold=environment.readClearance(...tile(position));}
    else {desiredAngleQ12=angleQ12>180*4096?angleQ12-180*4096:angleQ12+180*4096;angleQ12=desiredAngleQ12;}
  } else position=candidate;
  if(ranchPeers&&mode===0&&ranchYield?.yieldTo!=null){
    // Breadcrumbs of the way out, from where it began giving way.
    if(!ranchTrail?.length)ranchTrail=[[input.positionQ12[0],input.positionQ12[1]]];
    if(Math.hypot(ranchTrail.at(-1)[0]-position[0],ranchTrail.at(-1)[1]-position[1])>=RANCH_TRAIL_STEP_Q12&&ranchTrail.length<RANCH_TRAIL_MAX)ranchTrail.push([position[0],position[1]]);
  }
  if(mode!==0||!ranchTrail?.length)ranchTrail=null;
  let ranchStall=0,ranchMark=null,ranchGoal=null;
  // Giving way, or following a partner that gives way, is not being stuck (RANCH_GAP_YIELD_20261207). Walking back
  // after giving way is measured toward the trail point it heads for.
  // However the crowd passes, a walk waits at most RANCH_PASSING_MAX_WAIT frames without progress; then the stall
  // check runs again, so no walk can wait forever.
  const ranchPassingWanted=ranchPeers&&mode===0&&(ranchYield?.yieldTo!=null||ranchPeers.some(peer=>peer.poolSlot!==input.poolSlot&&givesWayTo(peer,input.poolSlot)||ranchPassingNear(peer,input)));
  let ranchWait=ranchPassingWanted?(input.ranchWait|0)+1:0;
  const ranchPassing=ranchPassingWanted&&ranchWait<=RANCH_PASSING_MAX_WAIT;
  if(ranchPassing){ranchMark=Number.isFinite(input.ranchMark)?input.ranchMark:null;ranchStall=input.ranchStall|0;ranchGoal=Array.isArray(input.ranchGoal)?input.ranchGoal:null;}
  else if(ranchPeers&&mode===0){
    const goal=ranchTrail?.length?ranchTrail.at(-1):destination;
    const distance=Math.hypot(goal[0]-position[0],goal[1]-position[1]);
    const sameGoal=Array.isArray(input.ranchGoal)&&input.ranchGoal[0]===goal[0]&&input.ranchGoal[1]===goal[1]&&Number.isFinite(input.ranchMark);
    ranchGoal=[goal[0],goal[1]];
    if(!sameGoal||distance<=input.ranchMark-RANCH_PROGRESS_Q12){ranchMark=distance;ranchStall=0;if(sameGoal)ranchWait=0;}
    else {ranchMark=input.ranchMark;ranchStall=(input.ranchStall|0)+1;}
    if(ranchStall>=(input.hasFood?RANCH_FOOD_WALK_STALL_FRAMES:RANCH_WALK_STALL_FRAMES)){
      // Turn a quarter aside from the destination (the side follows the pool slot, so two partners facing each
      // other step to opposite sides) and let the native recovery timer end the walk.
      // Integers only: a stroll waypoint can sit between pixels (RANCH_GAP_YIELD_20261207; a fraction threw here).
      const toward=Math.trunc(battleAngleIndex(Math.trunc(destination[1]-position[1]),Math.trunc(destination[0]-position[0]))*360/65535);
      const aside=((toward+((input.poolSlot|0)%2?90:270))%360+360)%360;
      mode=1;ticks=60;threshold=environment.readClearance(...tile(position));destination=[...position];
      angleQ12=aside*4096;desiredAngleQ12=angleQ12;ranchStall=0;ranchMark=null;ranchGoal=null;ranchTrail=null;
    }
  }
  if(position[0]<0)position[0]=environment.pixelWidth*4096;
  else if(position[0]>environment.pixelWidth*4096)position[0]=0;
  const result={...input,positionQ12:position,destinationQ12:destination,directionQ12:direction,mode,ticks,threshold,angleQ12,desiredAngleQ12,flipBits};
  if(ranchPeers)Object.assign(result,{ranchStall,ranchMark,ranchGoal,ranchTrail:mode===0?ranchTrail:null,ranchSteered:mode===0?ranchSteered:0,ranchWait:mode===0?ranchWait:0,
    ranchYieldTo:mode===0?ranchYield.yieldTo:null,ranchYieldFrames:mode===0?ranchYield.yieldFrames:0,ranchYieldStuck:mode===0?ranchYield.yieldStuck:0,
    ranchNoYield:ranchYield.noYield??Math.max(0,(input.ranchNoYield|0)-1)});
  return result;
}
export function nativeRaisingMovementArrived(actor) {
  return actor.mode===0 ? nativeVectorLengthQ12(actor.positionQ12.map((n,i)=>n-actor.destinationQ12[i]))<20480 : actor.ticks<=0;
}
