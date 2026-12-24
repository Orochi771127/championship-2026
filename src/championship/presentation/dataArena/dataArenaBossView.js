import { lampField, lampFloor, lampSound } from './dataArenaBossLamp.js';
import { spearField, spearFloor, spearSound } from './dataArenaBossSpear.js';
import { oathField, oathFloor, oathSound } from './dataArenaBossOath.js';
import { bossFill, bossWet, court, courtRatio } from '../../modes/dataArena/dataArenaBossFight.js';
import { ultimateFloor } from './dataArenaBossUltimate.js';

// Floor commands describe the actual rule masks. The PB surface maps their
// perimeter signals to discontinuous stamps. No display Graphics paths.
const cream=0xfff6ca, deep=0x052541;
const waterMoves={
  UNDERTOW:{ archetype:'DRAG_WAVE',element:'water',moveId:'pb-315',voice:'surge' },
  CHAIN:{ archetype:'VOLLEY_BARRAGE',element:'thunder',moveId:'pb-298',voice:'shockArc' },
  TAIL:{ archetype:'UTURN_STRIKE',element:'water',moveId:'pb-010',voice:'dash' },
  TRAIL:{ archetype:'GROUND_SPIKES',element:'water',moveId:'pb-312',voice:'splash' },
  BREACH:{ archetype:'METEOR_RAIN',element:'water',moveId:'pb-310',voice:'roar' }
};

// Small authored tide-pool highlights stay on the three-unit grid.
function sand(g,p,index,alpha,live,hot=false,sink=0) {
  const {x,y,r}=p;
  if(alpha<=0) return;
  if(live) g.circle(x,y,r).fill({color:0x945339,alpha});
  const radius=r*(1-sink);
  const cols=[0xbf6834,0xef994b,0xffda76,0xfff4ac,0x4ba5dc,0x98ffef,0xfffbec];
  for(let j=0;j<3;j++) {
    const a=(index+j*2)*2.39;
    const dx=3*Math.round((x+Math.cos(a)*radius*.56)/3);
    const dy=3*Math.round((y+Math.sin(a)*radius*.56)/3);
    const rows=['..333..','.31663.','0255541','122441.','.0000..'];
    for(const [v,row] of rows.entries()) for(let u=0;u<row.length;u++) {
      if(row[u]!=='.') g.rect(dx+3*(u-3),dy+3*(v-2),3,3).fill({color:cols[row[u]],alpha});
    }
  }
  if(live && sink<.33) g.circle(x,y,r).stroke({color:hot?cream:0xafffff});
}

// While the holes overlap each other and cross the shore, take the union
// on each pair of PB rows. Never punch overlapping rings through earcut.
// The exact landing polygon and circular holes are present from frame one.
function flood(g,w,t,fade) {
  const wet=bossWet(w,t);
  g.poly(wet.areas[0]).fill({color:deep,alpha:(.48+.29*t)*fade});
  // Cut all three dry footprints before and after the moving water.
  for(const p of w.dry) g.circle(p.x,p.y,p.r);
  g.cut();
  const moving={color:0x005880,alpha:.52*fade};
  for(const [i,p] of w.old.entries()) if(t<.3) sand(g,p,i,.28*(1-t/.3),false);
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
  for(const [i,p] of w.dry.entries()) sand(g,p,i,fade,true,t>1-.2/w.windup,1-fade);
}

// A tiny comb of breaking foam marks the advancing fill on top of the wash.
function surf(g,w,t,fade) {
  const tail=w.shape==='TAIL',arc=tail?w.arc:Math.PI*2,from=tail?w.aim-arc/2:0;
  const radius=tail?w.inner+(w.outer-w.inner)*t:w.radius*t;
  for(let i=0;i<12;i++) {
    const a=from+arc*(i+.5)/12,x=Math.round((w.x+radius*Math.cos(a))/3)*3,y=Math.round((w.y+radius*Math.sin(a))/3)*3;
    if(courtRatio(x,y,12)>1) continue;
    const colors=[0xe7fff6,0x21dddb,0x064874,0x6cebdd];
    for(const [j,row] of ['..0..0','301001','21112.','.22...'].entries()) {
      for(let k=0;k<row.length;k++) if(row[k]!=='.')
        g.rect(x+3*(k-3),y+j*3,3,3).fill({color:colors[row[k]],alpha:j===3?.25:.5});
    }
  }
}

function waterFloor(g,w,left,mark) {
  const t=Math.max(0,1-left/w.windup);
  const spark=w.shape==='CHAIN', flow=w.shape==='TAIL'||w.shape==='BREACH';
  const fade=mark ? Math.max(0,1-w.age/(spark ? .14:.59)) : 1;
  if(!fade) return;
  if(w.dry) return flood(g,w,t,fade);
  // Leave the sand visible through the back of the swell. The full danger
  // polygon is present from the first frame even before the crest reaches it.
  for(const poly of w.areas) g.poly(poly).fill({color:spark?0x221440:deep,alpha:(flow ? .35:.63)*fade});
  if(mark && !flow) return;
  const clock=w.clock??0;
  const fill=bossFill(w,t);
  for(const [i,poly] of fill.entries()) {
    const xy=poly.flatMap(p=>[p.x,p.y]);
    if(flow) {
      g.poly(xy).fill({color:0x0089ad,alpha:.36*fade});
      if(t<1) g.poly(xy).stroke({color:0xa5fffb,width:5,alpha:.9});
    } else {
      const lead=spark && i===0;
      g.poly(xy).fill({color:spark?(lead?0xb991ff:0x573e99):0x00bdda,alpha:lead ? .88:.50+.24*t});
      if(t<1) g.poly(xy).stroke({color:spark?(lead?0xffec6a:0xa99eff):0x83f9ff,width:5,alpha:.84});
    }
  }
  if(flow) surf(g,w,t,fade);
  if(mark) return;
  const rim=(poly,hot)=>{
    g.poly(poly).stroke({color:hot?cream:spark?0xffdb73:0xb4fff9,width:hot?7:4});
  };
  if(w.parts && left>0) {
    let lead=true;
    for(const p of w.parts) if(!p.done && p.born<=clock) {
      for(const poly of p.areas) rim(poly,(!spark||lead) && p.at-clock<=.2);
      lead=false;
    }
  } else for(const poly of w.areas) rim(poly,left<=.2);
}

// The sim keeps future footprints visible from WARN. Only the next one
// burns white. Spent parts stay on the same clock until the last one lands.
const lavaMoves = {
  FEET:  {voice:'crack', archetype:'GROUND_SPIKES',element:'earth'},
  ROLL:  {voice:'ignite',archetype:'SHOCKWAVE_RING',element:'fire'},
  FAN:   {voice:'flame', archetype:'STREAM_BEAM',element:'fire'},
  FALL:  {voice:'shatter',archetype:'METEOR_RAIN',element:'fire'},
  CHASE: {voice:'roar', archetype:'LEAP_SLAM',element:'earth'}
};
const volcanic=(shape,move)=>shape==='FEET'||shape==='ROLL'||shape==='FAN'||move==='rocks'||move==='leap';

function lavaFloor(g,w,left,active) {
  const t=active?Math.max(0,1-left/w.windup):1;
  const fade=active?1:Math.max(0,1-(w.age/.66)**2);
  const parts=w.parts??w.areas.map((area,i)=>{
    const centre=w.centres?.[i]??w;
    return {x:centre.x,y:centre.y,r0:0,r1:w.radius,from:0,arc:Math.PI*2,areas:[area],done:!active};
  });
  const next=parts.find(p=>!p.done);
  const ring=w.shape==='ROLL';
  // Same clipped polygons as strike(). The return value at t=1 contains
  // the whole tell, so never request it after contact.
  for(const p of parts) {
    const cold=!active||p.done, lead=!w.parts||p===next;
    for(const area of p.areas) g.poly(area).fill({
      // The quieter half is still pending. Keep red above blue until LAND.
      color:cold?0x27344a:lead?0xff801d:w.shape==='FEET'?0x816780:0xcb492c,
      alpha:cold ? .57*fade:lead ? .71:.63
    });
  }
  if(active) for(const poly of bossFill(w,t)) {
    const xy=poly.flatMap(p=>[p.x,p.y]);
    g.poly(xy).fill({color:0xe54414,alpha:.22});
    if(!ring && !w.parts) g.poly(xy).stroke({color:0xffb938,width:6,alpha:.75});
  }
  for(const p of parts) {
    if(!active||p.done) continue;
    const lead=!w.parts||p===next, hot=lead && (w.parts?p.at-w.clock:left)<=.2;
    const style={color:hot?0xffffed:lead?0xffdb60:0xe79165};
    if(ring) {
      for(const r of [p.r0,p.r1]) if(r>0) g.circle(p.x,p.y,r).stroke(style);
    } else for(const poly of p.areas) g.poly(poly).stroke(style);
  }
}

// MA34's move cels 3 and 1 lift the right and left foot respectively.
// Select those exact poses in the octant of the locked stomp, including
// the short transfer of weight between contacts.
export function lavaGesture(state,angle) {
  const w=state.warning??state.impact;
  if(state.action==='DOWN'||state.action==='WIN') return null;
  // The three right-facing clips mirror the opposite side. Swap
  // the lifted foot with the cel, never with the direction of travel.
  const step=(left,a)=>{
    const octant=Math.round(a*4/Math.PI);
    const mirrored=Math.cos(octant*Math.PI/4)>.5;
    return {pose:'move',phase:left!==mirrored?1/3:1,angle:a};
  };
  if(state.action==='REST') return step(true,angle);
  if(state.action==='WALK') {
    const t=state.age/(state.age+state.left);
    if(t>.08 && t<.33) return step(false,angle);
    if(t>.49 && t<.87) return step(true,angle);
    return {pose:'move',phase:t<.08||t>.87?0:2/3,angle};
  }
  if(!w) return null;
  const next=w.parts?.find(p=>!p.done);
  const left=next?next.at-w.clock:state.left;
  const age=state.impact?.serial===w.serial?state.impact.age:Infinity;
  if(w.shape==='FEET') {
    const aim=w.parts[0].from;
    if(age<(next ? .16 : .32)) return {pose:next?'melee':'hurt',phase:next ? .28:0,angle:aim};
    return step(next!==w.parts[0],aim);
  }
  if(w.shape==='FAN') {
    const a=breathAngle(w);
    return {pose:'ranged',phase:Math.min(.78,w.clock/w.parts[0].at*.48),angle:a};
  }
  if(age<.32) return {pose:w.shape==='FALL'?'special':'melee',phase:.34+age,angle:w.aim};
  return {pose:'charge',phase:Math.min(1,Math.max(0,1-left/.86)),angle:w.aim};
}

export function breathAngle(w) {
  const [first,second]=w.parts;
  // The jet exits a slice on its beat and enters the next without a gap.
  const cursor=Math.max(0,Math.min(w.parts.length,(w.clock-first.at)/(second.at-first.at)+1));
  return first.from+first.arc*(1-cursor);
}

export function drawBossFloor(g, state, field, {reducedMotion=false}={}) {
  const w=state.warning??state.impact;
  if (state.action==='DOWN') return;
  if(field===lampField) return w && lampFloor(g,state,w);
  if(w && field===spearField) return spearFloor(g,state,w);
  if(w && field===oathField) return oathFloor(g,state,w);
  if(w?.shape==='ALL') return ultimateFloor(g,w,state.left,!!state.warning,field,reducedMotion);
  if (!state.warning?.dry && state.dry) {
    for(const [i,p] of state.dry.entries()) sand(g,p,i,.26,false);
  }
  if (!w) return;
  // During the tail of FALL / CHASE, WALK already names the next move.
  // Those two shapes also exist in the grove. Keep the original field.
  if(field==='field_zb03_01'||volcanic(w.shape,state.move)) return lavaFloor(g,w,state.left,!!state.warning);
  if(waterMoves[w.shape]) {
    if(state.warning && state.impact?.parts) waterFloor(g,state.impact,0,true);
    waterFloor(g,w,state.warning?state.left:0,!state.warning);
    return;
  }
  const left=state.warning?state.left:0;
  const t=Math.max(0,1-left/w.windup), hot=left<=.2;
  const fade=w.age>0 ? Math.max(0,1-w.age/.61) : 1;
  if(!fade) return;
  // A held landing stays at age zero. Retire the tell on that very frame.
  const mark=!state.warning;
  for(const points of w.areas) {
    g.poly(points).fill({color:mark?0x301623:0xba1725,alpha:mark ? .53*fade : .65});
  }
  if(!mark) for(const points of bossFill(w,t)) {
    const xy=[];
    for(const p of points) xy.push(p.x,p.y);
    g.poly(xy).fill({color:hot?0xff8f27:0xff501b,alpha:.54});
    if(t<1) g.poly(xy).stroke({color:0xffac37,width:6,alpha:.78});
  }
  if(!mark) for(const points of w.areas) {
    g.poly(points).stroke({color:hot?0xfff6bf:0xffcb64,width:hot?6:3,alpha:1});
  }
}

/** The stretches of a live warning's border that the gatekeeper's body hides. Only these are drawn over it. */
export function bossHiddenEdge(state, body, height) {
  const out=[];
  if (!state.warning || !body) return out;
  const half=height*.41, inside=p=>Math.abs(p.x-body.x)<half && p.y<body.y && p.y>body.y-height;
  if(state.submerged || state.warning.shape==='FAN') return out;
  const w=state.warning;
  // A closed annulus has two edges. Neither one joins the other.
  const rings=w.shape==='ROLL' ? w.parts.filter(p=>!p.done).flatMap(p=>
    [p.r0,p.r1].map(r=>Array.from({length:96},(_,i)=>{
      const a=p.from+p.arc*i/96;
      return {x:p.x+r*Math.cos(a),y:p.y+r*Math.sin(a)};
    }))) : null;
  const borders=rings??state.warning.dry?.map(p=>Array.from({length:80},(_,i)=>{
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
  for(const [a] of edge) {
    const x=Math.round(a.x/3)*3,y=Math.round(a.y/3)*3;
    g.rect(x-3,y,9,3).rect(x,y-3,3,3).fill({color:state.left<=.2?0xffffed:0xffdb60});
  }
}

// The reviewed playback owns wind-up and release frames. Its action ids are
// per actor, so the serial stays stable over hit-stop and repeated renders.
export function bossPose(playback, state, time) {
  const cue = state.warning ?? state.impact;
  if (!cue || cue.shape==='ALL' || (state.warning && state.left>.44)) return null;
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

/** The gatekeeper's own sound of one beat; what follows below is the older voice, for a file that is not here yet. */
export function bossSound(audio, event, field, pan=0) {
  if(audio?.bossBeat?.(event,pan)) return;
  if(field===lampField) return lampSound(audio,event);
  if(field===spearField) return spearSound(audio,event);
  if(field===oathField) return oathSound(audio,event);
  if(event.beat==='KNEEL') { audio?.play('slam'); return audio?.play('perfect'); }
  if(event.beat==='PHASE') { audio?.play('crack'); return audio?.play('roar'); }
  if(event.shape==='ALL' && (event.beat==='WARN'||event.beat==='LAND')) {
    const element=event.move==='maelstrom'?'thunder':event.move==='eruption'?'fire':'wood';
    const sound={archetype:'GROUND_SPIKES',element};
    if(event.beat==='WARN') return audio?.playWindup({...sound,duration:event.windup,fieldSweep:true});
    return audio?.playMove({...sound,phase:'hit',ultimate:true,fieldSweep:true});
  }
  if(volcanic(event.shape,event.move)) {
    const {voice,...sound}=lavaMoves[event.shape];
    if(event.beat==='WARN') {
      audio?.play(voice);
      return audio?.playWindup({...sound,duration:event.windup});
    }
    if(event.beat==='LAND') {
      const i=event.part??0;
      if(event.shape==='FEET' && i===1) return audio?.playMove({archetype:'GUARD_BREAK_SLAM',element:'earth',phase:'hit',ultimate:true});
      // Adjacent beam tails overlap the 300 ms sweep. The three waves
      // recede from a full bass hit to smaller, higher fire accents.
      if(event.shape==='ROLL' && i===2) return audio?.play('flame');
      return audio?.playMove({...sound,phase:'hit',step:event.shape==='ROLL'?i*4:0,
        ultimate:event.shape==='CHASE'||(event.shape==='ROLL' && !i)});
    }
  }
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

