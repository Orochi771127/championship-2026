import { bossFill, bossContains } from '../../modes/dataArena/dataArenaBossFight.js';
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

export function drawBossFloor(g, state) {
  const w=state.warning??state.impact;
  if (!w || state.action==='DOWN') return;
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
  for (const poly of state.warning.areas) {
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

export function bossSound(audio, event) {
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

