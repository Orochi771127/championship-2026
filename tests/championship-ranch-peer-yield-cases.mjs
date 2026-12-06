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

// RANCH_GAP_YIELD_20261207 (Owner): two partners crossing the same gap from both ends used to block each other.
// Two rooms (8 px tiles) split by a wall with one gap; one gives way, the other goes through, then the first.
for(const gapTiles of [1,2]){
  test(`two partners crossing a ${gapTiles}-tile gap from both ends both get through and keep their goals`,()=>{
    const gapRows=new Set(Array.from({length:gapTiles},(_,i)=>4+i));
    const g={pixelWidth:1024,readClearance:()=>4,readTerrain:(x,y)=>x<0||x>=20||y<0||y>=10||((x===9||x===10)&&!gapRows.has(y))?1:0};
    const gapY=32+gapTiles*4;
    let a={...actor(0,30,gapY,130),destinationQ12:[130*Q,gapY*Q,0]},b={...actor(1,130,gapY,30),destinationQ12:[30*Q,gapY*Q,0]};
    let spacing=Infinity,arrived={a:null,b:null},gaveWay=false;
    for(let frame=0;frame<900&&(arrived.a===null||arrived.b===null);frame++){
      if(arrived.a===null){a=stepNativeRaisingMovement(a,g,{ranchPeers:[a,b]});if(nativeRaisingMovementArrived(a)){arrived.a=frame;a={...a,state:1};}}
      if(arrived.b===null){b=stepNativeRaisingMovement(b,g,{ranchPeers:[a,b]});if(nativeRaisingMovementArrived(b)){arrived.b=frame;b={...b,state:1};}}
      gaveWay||=a.ranchYieldTo!=null||b.ranchYieldTo!=null;
      assert.equal(a.mode,0,'partner 0 never gives up its walk');assert.equal(b.mode,0,'partner 1 never gives up its walk');
      spacing=Math.min(spacing,Math.hypot(a.positionQ12[0]-b.positionQ12[0],a.positionQ12[1]-b.positionQ12[1])/Q);
    }
    if(gapTiles===1)assert.ok(gaveWay,'in a one-lane gap one of them gives way');
    assert.notEqual(arrived.a,null,'partner 0 gets through');
    assert.notEqual(arrived.b,null,'partner 1 gets through');
    assert.ok(spacing>=5,`bodies never overlap (closest ${spacing.toFixed(1)} px)`);
  });
}

test('three or four partners crowding one gap from both sides all get through without giving up',()=>{
  const g={pixelWidth:1024,readClearance:()=>4,readTerrain:(x,y)=>x<0||x>=20||y<0||y>=10||((x===9||x===10)&&y!==4)?1:0};
  for(const crowd of [[[0,30,130],[1,130,30],[2,14,140]],[[2,30,130],[0,130,30],[1,14,140]],[[0,30,130],[1,130,30],[2,146,20]],
    [[0,30,130],[1,130,30],[2,14,140],[3,146,20]]]){
    let walkers=crowd.map(([slot,x,goal])=>actor(slot,x,36,goal));const arrived=walkers.map(()=>null);let spacing=Infinity;
    for(let frame=0;frame<1200&&arrived.includes(null);frame++){
      for(let i=0;i<walkers.length;i++){
        if(arrived[i]!==null)continue;
        walkers[i]=stepNativeRaisingMovement(walkers[i],g,{ranchPeers:walkers});
        assert.equal(walkers[i].mode,0,`slot ${walkers[i].poolSlot} never gives up its walk`);
        if(nativeRaisingMovementArrived(walkers[i])){arrived[i]=frame;walkers[i]={...walkers[i],state:1};}
      }
      for(let i=0;i<walkers.length;i++)for(let j=i+1;j<walkers.length;j++)
        spacing=Math.min(spacing,Math.hypot(walkers[i].positionQ12[0]-walkers[j].positionQ12[0],walkers[i].positionQ12[1]-walkers[j].positionQ12[1])/Q);
    }
    assert.ok(!arrived.includes(null),`everyone gets through (${arrived})`);
    assert.ok(spacing>=5,`bodies never overlap (closest ${spacing.toFixed(1)} px)`);
  }
});

test('a stalled stroll toward a waypoint between pixels turns aside without throwing',()=>{
  // Stroll waypoints come from the passage planner in pixels with fractions (e.g. 1242.4 px); the turn aside threw on them.
  const g=ground(),sleeper={...actor(0,60,32,60),state:4};
  let walker={...actor(1,40,32,61),destinationQ12:[60.4*Q,32.4*Q,0]},frames=0;
  while(walker.mode===0&&frames<RANCH_WALK_STALL_FRAMES*3){walker=stepNativeRaisingMovement(walker,g,{ranchPeers:[sleeper,walker]});frames++;}
  assert.equal(walker.mode,1,'the walk turns aside instead of waiting');
});
