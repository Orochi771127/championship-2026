// HUNT_TOOL_OUTCOMES_20261215 (Owner 2026-12-14: do the tools' real effects work together with catching a partner?).
// The 34-consumable integration case proves every tool reaches the partners and spends stock. These cases prove what
// the tools then do, through the normal application path: generated partners, real inventory, real ticks.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createChampionshipStandaloneApp} from '../src/championship/app/championshipStandaloneApp.js';
import {HUNT_EQUIPMENT_ITEMS,HUNT_MEMORY_CARDS} from '../src/championship/hunt/loadout/huntEquipmentCatalog.js';
const catalog=JSON.parse(fs.readFileSync('src/data/championship/catalogs/creature-species.r1.json','utf8'));
const cages=JSON.parse(fs.readFileSync('docs/contracts/championship/raising-home-presentation.v1.json','utf8')).cages;
const frame=1000*560190/33513982;
const ROPE=HUNT_EQUIPMENT_ITEMS.filter(i=>i.equipmentClass==='ROPE').at(-1);
const tool=id=>HUNT_EQUIPMENT_ITEMS.find(i=>i.itemId.endsWith(id));
const SEEDS=[3,19,35,58];

// `hour` fixes the device clock: the grass gate is a day field at 10:00 and a night field at 14:00.
async function open(item,second,hour=null){
  const saved=new Map(),storage={getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,v),removeItem:k=>saved.delete(k)};
  const at=hour===null?null:new Date(2026,11,15,hour,10,0).toISOString();
  const app=createChampionshipStandaloneApp({storage,catalog,cages,...(at?{clockPolicy:'REALTIME_V1',now:()=>at}:{}),
    rngClock:()=>({hour:13,minute:20,second}),
    huntStartingInventory:[{itemId:item.itemId,quantity:9},{itemId:ROPE.itemId,quantity:1},{itemId:HUNT_MEMORY_CARDS.at(-1).itemId,quantity:1}]});
  await app.newGame();app.openGate();app.selectGate(app.getGates().find(g=>g.biomeId==='Grass').gateId);app.confirmGate();
  app.selectHuntEquipment('ROPE',ROPE.itemId);app.selectHuntEquipment(item.equipmentClass,item.itemId);await app.beginHunt();
  return {app,runtime:app.getHuntRuntime()};
}
const tick=(r,n=1)=>{for(let i=0;i<n;i++)r.tick(frame);};
const wild=(r,id)=>r.getWildCreatures().find(w=>w.wildId===id);
const native=(w,spot)=>Math.hypot(w.worldX-spot.x,w.worldY-spot.y)/2;
const tap=(r,x,y)=>{r.toolPointerDown(x,y);tick(r);r.toolPointerUp(x,y);tick(r);};
function lasso(r,w){
  const cx=w.worldX,cy=w.worldY-12,rad=70;r.selectTool('ROPE');tick(r);r.toolPointerDown(cx+rad,cy);tick(r);
  for(let i=1;i<=22;i++){const a=i/18*Math.PI*2;r.toolPointerMove(cx+Math.cos(a)*rad,cy+Math.sin(a)*rad);tick(r);}
  r.toolPointerUp(cx+rad,cy);tick(r,30);
}
// Rope, pull until the hand can take it, then the hand: true when the memory card gained the partner.
function ropeToCard(r,id){
  for(let attempt=0;attempt<3&&!wild(r,id)?.bound;attempt++){const w=wild(r,id);if(!w)return false;lasso(r,w);}
  for(let pulls=0;pulls<12;pulls++){
    const w=wild(r,id);if(!w)return false;
    if(w.state==='HAND_READY')break;
    if(!w.bound){lasso(r,w);continue;}
    if(r.toolPointerDown(w.worldX,w.worldY-10)){
      for(let i=0;i<60&&r.getToolState().rope;i++){const q=wild(r,id);if(!q)break;r.toolPointerMove(q.worldX+120,q.worldY-10);tick(r);}
      const q=wild(r,id);if(q)r.toolPointerUp(q.worldX+120,q.worldY-10);
    }
    tick(r,20);for(let i=0;i<300&&wild(r,id)?.state==='DOWN_ANIMATION';i++)tick(r);
  }
  const w=wild(r,id);if(w?.state!=='HAND_READY')return false;
  const before=r.getToolState().usedG;r.selectTool('HAND');tap(r,w.worldX,w.worldY-8);tick(r,600);
  return r.getToolState().usedG>before;
}

test('meat: a partner nearby walks to it and eats; paralysis meat then holds the eater',async()=>{
  for(const id of ['meat-00','meat-03']){
    let ate=0,held=0;
    for(const seed of SEEDS){
      const {app,runtime}=await open(tool(id),seed);
      try{
        runtime.selectTool('ENTRAP');tick(runtime);
        const first=runtime.getWildCreatures()[0],spot={x:first.worldX+40,y:first.worldY};tap(runtime,spot.x,spot.y);
        assert.ok(runtime.getToolState().objects.some(o=>o.kind==='MEAT'),`${id} seed ${seed}: the meat lies on the field`);
        let eater=null,paralysed=false;
        for(let i=0;i<1500;i++){tick(runtime);
          if(!eater){const w=runtime.getWildCreatures().find(w=>w.aiState===5);
            if(w){eater=w.wildId;assert.ok(native(w,spot)<24,`${id} seed ${seed}: it eats standing at the meat (${Math.round(native(w,spot))} px)`);}}
          if(eater&&wild(runtime,eater)?.aiState===17)paralysed=true;}
        if(eater)ate++;
        if(paralysed)held++;
      }finally{app.exitHunt();}
    }
    assert.ok(ate>=3,`${id}: a partner ate in ${ate} of ${SEEDS.length} hunts`);
    if(id==='meat-03')assert.ok(held>=2,`paralysis meat held its eater in ${held} of ${SEEDS.length} hunts`);
  }
});

test('lure lamp: it gathers partners at night and does nothing by day',async()=>{
  const lamp=tool('light-00'),closer={10:0,14:0},after={10:[],14:[]};
  for(const hour of [10,14])for(const seed of SEEDS){
    const {app,runtime}=await open(lamp,seed,hour);
    try{
      assert.equal(runtime.getNativeEntryState().nativeHuntIndex&1,hour===14?1:0,`grass at ${hour}:00 is the ${hour===14?'night':'day'} field`);
      runtime.selectTool('ENTRAP');tick(runtime);
      const first=runtime.getWildCreatures()[0],spot={x:first.worldX+60,y:first.worldY};tap(runtime,spot.x,spot.y);
      assert.ok(runtime.getToolState().objects.some(o=>o.kind==='LIGHT'),'the lamp stands on the field');
      const near=runtime.getWildCreatures().filter(w=>native(w,spot)<128).map(w=>({id:w.wildId,d:native(w,spot)}));
      tick(runtime,900);
      for(const n of near){const w=wild(runtime,n.id);if(!w)continue;const d=native(w,spot);after[hour].push(d);if(d<n.d-8)closer[hour]++;}
    }finally{app.exitHunt();}
  }
  const mean=list=>list.reduce((a,b)=>a+b,0)/list.length;
  assert.ok(closer[14]>closer[10],`more partners moved toward the lamp at night (${closer[14]}) than by day (${closer[10]})`);
  assert.ok(mean(after[14])<mean(after[10])*0.8,`partners stay nearer the lamp at night: ${Math.round(mean(after[14]))} against ${Math.round(mean(after[10]))} px`);
});

test('shots: a plain shot scares, a sleep shot keeps the partner from running, a paralysis shot pins it',async()=>{
  const watch=async(id,seed)=>{
    const {app,runtime}=await open(tool(id),seed);
    try{
      runtime.selectTool('SHOT');tick(runtime);const t=runtime.getWildCreatures()[0];tap(runtime,t.worldX,t.worldY-8);
      const seen=new Set();let path=0,last=wild(runtime,t.wildId);const hp=last.currentHp;
      for(let i=0;i<300;i++){tick(runtime);const w=wild(runtime,t.wildId);if(!w)break;seen.add(w.aiState);path+=Math.hypot(w.worldX-last.worldX,w.worldY-last.worldY)/2;last=w;}
      assert.equal(last.currentHp,hp,`${id}: a shot takes no HP`);
      return {seen,path};
    }finally{app.exitHunt();}
  };
  let plainRan=0,sleepRan=0,plainPath=0,sleepPath=0,pinned=0;
  for(const seed of SEEDS){
    const plain=await watch('shot-i',seed),sleep=await watch('shot-04',seed),stun=await watch('shot-06',seed);
    if(plain.seen.has(3))plainRan++;if(sleep.seen.has(3))sleepRan++;
    plainPath+=plain.path;sleepPath+=sleep.path;if(stun.seen.has(17))pinned++;
  }
  assert.ok(plainRan>=3,`a plain shot made the partner run in ${plainRan} of ${SEEDS.length} hunts`);
  assert.equal(sleepRan,0,'a partner hit by a sleep shot does not run');
  assert.ok(sleepPath<plainPath*0.7,`a drowsy partner covers less ground: ${Math.round(sleepPath)} against ${Math.round(plainPath)} px`);
  assert.ok(pinned>=2,`a paralysis shot pinned the partner in ${pinned} of ${SEEDS.length} hunts`);
});

test('a paralysed partner can be roped, pulled down and put on the memory card',async()=>{
  let carded=0,pinned=0;
  for(const seed of SEEDS){
    const {app,runtime}=await open(tool('shot-06'),seed);
    try{
      runtime.selectTool('SHOT');tick(runtime);const t=runtime.getWildCreatures()[0];tap(runtime,t.worldX,t.worldY-8);
      let hit=false;for(let i=0;i<150&&!hit;i++){tick(runtime);hit=wild(runtime,t.wildId)?.aiState===17;}
      if(!hit)continue;pinned++;
      const at=wild(runtime,t.wildId);lasso(runtime,at);
      assert.equal(wild(runtime,t.wildId)?.bound,true,`seed ${seed}: the loop closes on a partner that cannot move`);
      if(ropeToCard(runtime,t.wildId))carded++;
    }finally{app.exitHunt();}
  }
  assert.ok(pinned>=2,`fixture: ${pinned} paralysed partners`);
  assert.equal(carded,pinned,`every paralysed and roped partner reached the memory card (${carded} of ${pinned})`);
});

test('flash bomb: blinded partners walk off in a straight line; a plain bomb blinds nobody',async()=>{
  const straightWalkers=async(id,seed)=>{
    const {app,runtime}=await open(tool(id),seed);
    try{
      runtime.selectTool('DAMAGE_TRAP');tick(runtime);
      const first=runtime.getWildCreatures()[0],spot={x:first.worldX+20,y:first.worldY};tap(runtime,spot.x,spot.y);
      assert.ok(runtime.getToolState().objects.some(o=>o.kind==='BOMB'),`${id}: the bomb lies on the field`);
      let gone=false,fuse=0;for(;fuse<600&&!gone;fuse++){tick(runtime);gone=fuse>30&&!runtime.getToolState().objects.some(o=>o.kind==='BOMB');}
      assert.ok(fuse>=235&&fuse<=260,`${id}: the fuse burns about four seconds (${fuse} ticks)`);
      tick(runtime,90);
      const near=runtime.getWildCreatures().filter(w=>native(w,spot)<220).map(w=>({id:w.wildId,x:w.worldX,low:w.worldY,high:w.worldY}));
      for(let i=0;i<300;i++){tick(runtime);for(const n of near){const w=wild(runtime,n.id);if(w){n.low=Math.min(n.low,w.worldY);n.high=Math.max(n.high,w.worldY);}}}
      // A blinded partner keeps walking the way it faces: its row does not change while it covers ground.
      return near.filter(n=>{const w=wild(runtime,n.id);return w&&(n.high-n.low)/2<3&&Math.abs(w.worldX-n.x)/2>30;}).length;
    }finally{app.exitHunt();}
  };
  let flash=0,plain=0;
  for(const seed of SEEDS){flash+=await straightWalkers('bomb-03',seed);plain+=await straightWalkers('bomb-00',seed);}
  assert.equal(plain,0,'nobody walks blind after a plain bomb');
  assert.ok(flash>=3,`the flash bomb blinded ${flash} partners over ${SEEDS.length} hunts`);
});
