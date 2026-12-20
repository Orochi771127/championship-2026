import { bossFill, bossContains, bossWet, court } from '../../modes/dataArena/dataArenaBossFight.js';
import { createPbPixelBrush } from './dataArenaPbPixelBrush.js';

// Trace the actual perimeter. Alternating broken sod and hot root veins
// follow the inward normal, with the occasional longer, branching split.
// Reuse the cracks through contact so the soil cools under the flying turf.
function fractures(g,w,heat,fade) {
  const ink=createPbPixelBrush(g);
  let seed=17;
  const random=()=>((seed=seed*16807%2147483647)/2147483647);
  for(const poly of w.areas) {
    let a=poly.at(-1), offset=0;
    for(const b of poly) {
      const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy);
      if(len<.01) continue;
      const ux=dx/len,uy=dy/len;
      for(;offset<len;offset+=25+random()*20) {
        const x=a.x+ux*offset,y=a.y+uy*offset;
        const xy=(u,v)=>({x:x+ux*u-uy*v,y:y+uy*u+ux*v});
        const start=xy(0,8),side=xy(9+random()*14,9+random()*10);
        if(!bossContains(w,start)) continue;
        if(bossContains(w,side)) {
          ink.moveTo(start.x,start.y).lineTo(side.x,side.y).stroke({color:0x361821,width:13,alpha:.88*fade});
          ink.moveTo(start.x,start.y-4).lineTo(side.x,side.y-5).stroke({color:0xd77a37,width:6,alpha:.9*fade});
        }
        if(random()<.38) continue;
        const path=[start];
        for(let i=1;i<=4;i++) {
          const p=xy((random()-.5)*52,10+i*(15+random()*14));
          if(!bossContains(w,p)) break;
          path.push(p);
        }
        if(path.length<2) continue;
        for(const [width,color,alpha] of [[13,0x330e1a,.9],[7,0xff4919,.85],[3,0xffec78,heat]]) {
          ink.moveTo(start.x,start.y);
          for(let i=1;i<path.length;i++) ink.lineTo(path[i].x,path[i].y);
          ink.stroke({color,width,alpha:alpha*fade});
        }
      }
      offset-=len;a=b;
    }
  }
}

const cream=0xfff6ca, deep=0x052541;
const waterMoves={
  UNDERTOW:{ archetype:'DRAG_WAVE',element:'water',moveId:'pb-315',voice:'surge' },
  CHAIN:{ archetype:'VOLLEY_BARRAGE',element:'thunder',moveId:'pb-298',voice:'shockArc' },
  TAIL:{ archetype:'UTURN_STRIKE',element:'water',moveId:'pb-010',voice:'dash' },
  TRAIL:{ archetype:'GROUND_SPIKES',element:'water',moveId:'pb-312',voice:'splash' },
  BREACH:{ archetype:'METEOR_RAIN',element:'water',moveId:'pb-310',voice:'roar' }
};

// Dry sand has two separate meanings: the bright, fixed refuge at impact,
// and a dull rib left on the beach after the tide. Only the former has a rim.
function sand(g,p,alpha,live,hot=false) {
  const {x,y,r}=p;
  if(live) g.circle(x,y,r).fill({color:0xffbc5d,alpha});
  const ink=createPbPixelBrush(g);
  for(let i=-3;i<=3;i++) {
    const h=y+i*r*.24, d=Math.sqrt(r*r-(y-h)**2)*.84;
    const bend=Math.sin(x*.04+y*.03+i*.65)*.11*r;
    ink.poly([x-d,h,x-d*.35,h-11+bend,x+d*.23,h-7+bend,x+d,h-4,
      x+d*.17,h+6+bend,x-d*.4,h+4+bend]).fill({color:i%2?0xffe598:0xce8844,alpha:alpha*.75});
  }
  if(live) {
    g.circle(x,y,r).stroke({color:deep,width:15,alpha});
    g.circle(x,y,r).stroke({color:cream,width:hot?8:6,alpha});
  }
}

// While the holes overlap each other and cross the shore, take the union
// on each pair of PB rows. Never punch overlapping rings through earcut.
// The exact landing polygon and circular holes are present from frame one.
function flood(g,w,t,fade) {
  const wet=bossWet(w,t);
  g.poly(wet.areas[0]).fill({color:deep,alpha:(.43+.19*t)*fade});
  // Pixi 8 can append a repeated cut to the preceding fill too. Group
  // the islands so each ocean layer triangulates exactly three holes.
  for(const p of w.dry) g.circle(p.x,p.y,p.r);
  g.cut();
  const moving={color:0x00638e,alpha:.61*fade};
  for(const p of w.old) if(t<.3) sand(g,p,.38*(1-t/.3),false);
  if(t<1) {
    const spans=[];
    for(let y=court.top+3;y<court.bottom;y+=6) {
      const dx=court.rx*Math.sqrt(1-((y-court.y)/court.ry)**2);
      let x=court.x-dx;
      const end=court.x+dx;
      spans.length=0;
      for(const p of wet.holes) {
        const d=p.r*p.r-(p.y-y)**2;
        if(d>0) spans.push([p.x-Math.sqrt(d),p.x+Math.sqrt(d)]);
      }
      spans.sort((a,b)=>a[0]-b[0]);
      for(const [l,r] of spans) {
        if(l>x && x<end) g.rect(x,y-3,Math.min(end,l)-x,6);
        x=Math.max(x,r);
      }
      if(x<end) g.rect(x,y-3,end-x,6);
    }
    g.fill(moving);
    for(const p of wet.flooded) g.circle(p.x,p.y,p.r).fill(moving);
  } else {
    g.poly(wet.areas[0]).fill(moving);
    for(const p of wet.holes) g.circle(p.x,p.y,p.r);
    g.cut();
  }
  for(const p of w.dry) sand(g,p,fade,true,t>1-.2/w.windup);
}

function waterFloor(g,w,left,mark) {
  const t=Math.max(0,1-left/w.windup);
  const fade=mark ? Math.max(0,1-w.age/.59) : 1;
  if(!fade) return;
  if(w.dry) return flood(g,w,t,fade);
  const spark=w.shape==='CHAIN';
  for(const poly of w.areas) g.poly(poly).fill({color:spark?0x28145e:deep,alpha:.63*fade});
  if(mark) return;
  const clock=w.clock??0;
  for(const poly of bossFill(w,t)) {
    const xy=poly.flatMap(p=>[p.x,p.y]);
    g.poly(xy).fill({color:spark?0x9d75ff:0x00bdda,alpha:.50+.24*t});
    if(t<1) g.poly(xy).stroke({color:spark?0xffe54a:0x83f9ff,width:5,alpha:.84});
  }
  const rim=(poly,hot)=>{
    g.poly(poly).stroke({color:deep,width:13});
    g.poly(poly).stroke({color:hot?cream:spark?0xffdb73:0xb4fff9,width:hot?7:4});
  };
  if(w.parts && left>0) {
    for(const p of w.parts) if(!p.done && p.born<=clock) for(const poly of p.areas) rim(poly,p.at-clock<=.2);
  } else for(const poly of w.areas) rim(poly,left<=.2);
}

export function drawBossFloor(g, state) {
  const w=state.warning??state.impact;
  if (state.action==='DOWN') return;
  if (!w?.dry && state.dry) for(const p of state.dry) sand(g,p,.46,false);
  if (!w) return;
  if(waterMoves[w.shape]) {
    if(state.warning && state.impact?.parts) waterFloor(g,state.impact,0,true);
    waterFloor(g,w,state.warning?state.left:0,!state.warning && w.age>0);
    return;
  }
  const left=state.warning?state.left:0;
  const t=Math.max(0,1-left/w.windup), hot=left<=.2;
  const fade=w.age>0 ? Math.max(0,1-w.age/.61) : 1;
  if(!fade) return;
  const mark=w.age>0;
  for(const points of w.areas) {
    g.poly(points).fill({color:mark?0x301623:0x671421,alpha:mark ? .53*fade : .34});
  }
  if(!mark) for(const points of bossFill(w,t)) {
    const xy=[];
    for(const p of points) xy.push(p.x,p.y);
    g.poly(xy).fill({color:hot?0xff5418:0xe63211,alpha:.24+.22*t});
    if(t<1) g.poly(xy).stroke({color:0xffac37,width:6,alpha:.78});
  }
  const broad=w.shape==='GAPS'||w.shape==='CHASE';
  fractures(g,w,.1+.9*t*t,fade*(broad ? .56+.23*t:.88));
  if(!mark) for(const points of w.areas) {
    g.poly(points).stroke({color:0x400f20,width:12,alpha:.96});
    g.poly(points).stroke({color:0xf73213,width:8,alpha:1});
    g.poly(points).stroke({color:hot?0xfff6bf:0xffcb64,width:hot?6:3,alpha:1});
  }
}

/** The stretches of a live warning's border that the gatekeeper's body hides. Only these are drawn over it. */
export function bossHiddenEdge(state, body, height) {
  const out=[];
  if (!state.warning || !body) return out;
  const half=height*.41, inside=p=>Math.abs(p.x-body.x)<half && p.y<body.y && p.y>body.y-height;
  if(state.submerged) return out;
  const borders=state.warning.dry?.map(p=>Array.from({length:80},(_,i)=>{
    const a=i*Math.PI/40;
    return {x:p.x+p.r*Math.cos(a),y:p.y+p.r*Math.sin(a)};
  })) ?? state.warning.areas;
  for (const poly of borders) {
    let a=poly.at(-1);
    for (const b of poly) {
      const n=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)/12)), at=i=>({x:a.x+(b.x-a.x)*i/n,y:a.y+(b.y-a.y)*i/n});
      for (let i=0;i<n;i++) if (inside(at(i)) && inside(at(i+1))) out.push([at(i),at(i+1)]);
      a=b;
    }
  }
  return out;
}
export function drawBossEdge(g, state, body, height) {
  const edge=bossHiddenEdge(state,body,height);
  if (!edge.length) return;
  for (const [a,b] of edge) g.moveTo(a.x,a.y).lineTo(b.x,b.y);
  if(waterMoves[state.warning.shape]) return g.stroke({color:cream,width:4,alpha:.96});
  g.stroke({color:state.left<=.2?0xfff6bf:0xffcb64,width:3,alpha:.85});
}

// The reviewed playback owns wind-up and release frames. Its action ids are
// per actor, so the serial stays stable over hit-stop and repeated renders.
export function bossPose(playback, state, time) {
  const cue = state.warning ?? state.impact;
  if (!cue || (state.warning && state.left>.44)) return null;
  playback.observe({type:state.warning?'CAST':'CAST_RELEASE',actionId:cue.serial,t:time,angle:cue.aim,
    moveType:cue.shape==='ARC'||cue.shape==='CHASE'?'MELEE':'RANGED'});
  return cue.serial;
}

// Select authored frames on the same tick as each contact. The tail points
// at the target when the head is facing the opposite octant.
export function tideGesture(state,angle) {
  const w=state.warning??state.impact;
  if(state.submerged || state.action==='DOWN') return null;
  if(state.action==='REST') return {pose:state.move==='breach'?'faint':'hurt',phase:.72,angle};
  if(!w || !waterMoves[w.shape]) return null;
  const tail=w.shape==='TAIL';
  const pending=w.parts?.find(p=>!p.done);
  const left=pending ? pending.at-w.clock : state.left;
  const age=state.impact?.serial===w.serial ? state.impact.age : Infinity;
  const facing=tail ? w.aim+Math.PI*Math.min(1,(w.windup-left)/.32) : w.aim;
  if(age<.28) return {pose:tail||w.shape==='BREACH'?'melee':'ranged',phase:.5+.5*age/.28,angle:tail?w.aim+Math.PI:w.aim};
  if(!state.warning) return null;
  return {pose:'charge',phase:Math.min(1,Math.max(0,1-left/.84)),angle:facing};
}

export function bossSound(audio, event) {
  const sea=waterMoves[event.shape];
  if(sea) {
    const {voice,...sound}=sea;
    if(event.beat==='STEP') return audio?.play(event.shape==='BREACH'?'surge':'splash');
    if(event.beat==='WARN') {
      audio?.play(voice);
      return audio?.playWindup({...sound,duration:event.windup});
    }
    if(event.beat==='LAND') return audio?.playMove({...sound,phase:'hit',step:event.part??0,
      ultimate:event.shape==='BREACH'});
  }
  if (event.beat==='STEP') return audio?.play('hit');
  if (event.beat==='REST') return audio?.play('level');
  if (event.beat==='PHASE') return audio?.play('roar');
  const archetype = ({ LANE:'GROUND_SPIKES', FALL:'METEOR_RAIN', GAPS:'SHOCKWAVE_RING',
    ARC:'MULTI_DASH', CHASE:'LEAP_SLAM' })[event.shape];
  const element = { LANE:'earth', FALL:'wood', GAPS:'earth', ARC:'wood', CHASE:'earth' }[event.shape];
  if (event.beat==='WARN') {
    audio?.play('warn');
    audio?.playWindup({ archetype,element,duration:event.windup });
  } else if (event.beat==='LAND') {
    // The wall voice is a resonant double knock. Foliage uses the wind cut
    // and wood grain. The other two landings use the deep ground voices.
    const options = { FALL:{material:'WOOD',step:5}, ARC:{step:3},
      LANE:{step:1}, GAPS:{}, CHASE:{ultimate:true} };
    audio?.playMove({ archetype,element,phase:'hit',...options[event.shape] });
  }
}

