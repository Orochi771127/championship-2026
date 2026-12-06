import test from 'node:test';
import assert from 'node:assert/strict';
import {stepNativeRaisingMovement,nativeRaisingMovementArrived,RANCH_WALK_STALL_FRAMES,RANCH_FOOD_WALK_STALL_FRAMES} from '../src/championship/raising/nativeRaisingMovement.js';

const Q=4096;
const actor=(slot,x,y,goal)=>({poolSlot:slot, state:2, mode:0, ticks:100, threshold:0,
  angleQ12:0, desiredAngleQ12:0, positionQ12:[x*Q,y*Q,0], destinationQ12:[goal*Q,y*Q,0], flipBits:1});
const ground=(width=16)=>({pixelWidth:512,readClearance:()=>4,readTerrain:(x,y)=>x<0||x>=64||y<0||y>=width?1:0});
test('product ranch peers coming head-on sidestep, pass, and keep their original destinations',()=>{
  const g=ground();
  let a=actor(0,40,32,95),b=actor(1,70,32,16),spacing=Infinity;
  for(let frame=0;frame<115;frame++){
    const prevA=a,prevB=b;
    a=stepNativeRaisingMovement(a,g,{ranchPeers:[prevA,prevB]});
    b=stepNativeRaisingMovement(b,g,{ranchPeers:[a,prevB]});
    spacing=Math.min(spacing,Math.hypot(a.positionQ12[0]-b.positionQ12[0],a.positionQ12[1]-b.positionQ12[1])/Q);
  }
  assert.ok(a.positionQ12[0]>85*Q);
  assert.ok(b.positionQ12[0]<25*Q);
  assert.ok(spacing>=8, 'bodies retain clearance');
  assert.deepEqual(a.destinationQ12,[95*Q,32*Q,0]);
  assert.deepEqual(b.destinationQ12,[16*Q,32*Q,0]);
});
test('ordinary mode follows native movement unchanged and product steering respects the walkable floor',()=>{
  const a=actor(0,40,4,95),b=actor(1,48,4,16),g=ground(1);
  assert.equal(stepNativeRaisingMovement(a,g).positionQ12[1],4*Q);
  let first=a,second=b;
  for(let frame=0;frame<80;frame++){
    first=stepNativeRaisingMovement(first,g,{ranchPeers:[first,second]});
    second=stepNativeRaisingMovement(second,g,{ranchPeers:[first,second]});
    for(const p of [first,second])assert.ok(p.positionQ12[1]>=0&&p.positionQ12[1]<8*Q);
    assert.ok(first.positionQ12[0]<second.positionQ12[0],'do not clip through the peer in an impassable lane');
  }
});

test('slot 16 reaches its food between two resting residents in at most 1200 updates',()=>{
  const g=ground(), residents=[-6,6].map((dy,slot)=>({...actor(slot,95,32+dy,95),state:1}));
  let walker={...actor(16,40,32,95),hasFood:true};
  for(let frame=0;frame<1200 && !nativeRaisingMovementArrived(walker);frame++){
    walker=stepNativeRaisingMovement(walker,g,{ranchPeers:[walker,...residents]});
    for(const peer of residents)assert.ok(Math.hypot(...walker.positionQ12.slice(0,2).map((v,i)=>(v-peer.positionQ12[i])/Q))>=5);
  }
  assert.ok(nativeRaisingMovementArrived(walker),JSON.stringify(walker.positionQ12));
});

// RANCH_CROWD_20261206 (Owner 2026-12-06: partners bump, stop and stay stuck).
test('two partners blocking each other in a one-tile lane both give up and finish their walks',()=>{
  const g=ground(1);
  let first=actor(0,40,4,95),second=actor(1,48,4,16);const finished=new Set();
  for(let frame=0;frame<RANCH_WALK_STALL_FRAMES*3+120&&finished.size<2;frame++){
    first=stepNativeRaisingMovement(first,g,{ranchPeers:[first,second]});
    second=stepNativeRaisingMovement(second,g,{ranchPeers:[first,second]});
    for(const [key,p] of [['first',first],['second',second]])if(nativeRaisingMovementArrived(p))finished.add(key);
  }
  assert.deepEqual([...finished].sort(),['first','second']);
});

test('a walk whose goal sits inside a sleeping partner gives up instead of waiting forever',()=>{
  const g=ground(),sleeper={...actor(0,60,32,60),state:4};
  let walker=actor(1,40,32,61),frames=0;
  while(!nativeRaisingMovementArrived(walker)&&frames<RANCH_WALK_STALL_FRAMES*2+120){walker=stepNativeRaisingMovement(walker,g,{ranchPeers:[sleeper,walker]});frames++;}
  assert.ok(nativeRaisingMovementArrived(walker),`still walking after ${frames} frames`);
  assert.ok(Math.hypot(walker.positionQ12[0]-sleeper.positionQ12[0],walker.positionQ12[1]-sleeper.positionQ12[1])/Q>=8,'it never walked into the sleeper');
});

test('a walk that keeps coming closer is never cut short, and a food walk waits longer',()=>{
  const g=ground();let walker=actor(0,4,32,60),frames=0,gaveUp=false;
  while(!nativeRaisingMovementArrived(walker)&&frames<400){walker=stepNativeRaisingMovement(walker,g,{ranchPeers:[walker]});if(walker.mode!==0)gaveUp=true;frames++;}
  assert.equal(gaveUp,false);assert.ok(nativeRaisingMovementArrived(walker));
  assert.ok(RANCH_FOOD_WALK_STALL_FRAMES>RANCH_WALK_STALL_FRAMES);
});
