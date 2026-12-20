import { bossFill, bossContains, bossWet, court, courtRatio } from '../../modes/dataArena/dataArenaBossFight.js';
import { createPbPixelBrush } from './dataArenaPbPixelBrush.js';
import { ultimateFloor } from './dataArenaBossUltimate.js';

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

// Keep the rule circle separate from the windward slope. The same shoal
// persists between waves as a faint tide mark, never as a second safe rim.
function sand(g,p,index,alpha,live,hot=false,sink=0) {
  const {x,y,r}=p, ink=createPbPixelBrush(g);
  const scale=r*(1-sink*sink), wind=[-.23,.12,-.06][index%3];
  const put=(color,opacity=1)=>({color,alpha:opacity*alpha});
  const point=(u,v)=>[x+scale*u,y+scale*(v+wind*u)];
  const bank=(color,points,opacity)=>ink.poly(points.flatMap(([u,v])=>point(u,v))).fill(put(color,opacity));
  if(live) {
    g.circle(x,y,r).fill(put(0x945339));
    // The incoming wave eats in from the edges, leaving a last sunny ridge.
    if(sink>0) g.circle(x,y,r).fill(put(0x006a88,Math.min(1,4*sink)));
    ink.circle(x,y,scale*.96).fill(put(0xe89a54));
    const bias=(index%3-1)*.11;
    ink.ellipse(...point(bias,-.06),scale*.81,scale*.84).fill(put(0xffcc76));
    bank(0xffe191,[[-.83,-.12],[-.74,-.38],[-.36,-.67],[.12,-.78],[.46,-.64],
      [.74,-.32],[.57,.02],[.27,.1],[.04,.37],[-.48,.46],[-.71,.27]]);
  }
  // Two-tone crescents. Wind angle, offshore pool and shell change by bank,
  // never by frame (no boiling pixels when the camera tracks the partner).
  for(let i=0;i<5;i++) {
    const v=-.55+i*.25, u=.12*Math.sin(i*2+index*3);
    const span=(.73-.62*v*v)*(i%2 ? .78:1);
    const curl=(i%2 ? .09:-.09)+.055*Math.cos(i+index);
    const crest=(t,h)=>[u+span*t,v+curl*Math.sin(t*3+index)+h];
    bank(0xc17839,[crest(-1,0),crest(-.54,-.02),crest(.05,0),crest(.6,.01),
      crest(1,0),crest(.45,.07),crest(-.12,.1),crest(-.52,.05)],.68);
    bank(0xfff4bd,[crest(-1,0),crest(-.4,-.08),crest(.15,-.05),crest(.79,0),
      crest(.15,.01),crest(-.43,-.01)],.94);
  }
  if(!live) return;
  const poolX=index===1?-.49:.44, poolY=index===2?-.34:.48;
  if(index!==2) {
    const [u,v]=point(poolX,poolY);
    for(const [off,a,b,c] of [[3,.25,.113,0xffedac],[0,.24,.105,0xae6739],[2,.21,.074,0x319aa7],[-1,.14,.032,0x93f2e6]]) {
      ink.ellipse(u,v+off,a*scale,b*scale).fill(put(c));
    }
  }
  const [sx,sy]=point(-poolX,index===2 ? .28:-.31);
  ink.ellipse(sx,sy+6,12,6).fill(put(0xaa522d));
  ink.poly([sx-10,sy,sx-7,sy-7,sx+4,sy-10,sx+11,sy-4,sx+9,sy+3,sx,sy+8]).fill(put(0xfffaf1));
  ink.poly([sx-7,sy-3,sx-1,sy+6,sx+4,sy-7,sx+6,sy]).fill(put(0xfc9471));
  for(let i=0;i<13;i++) {
    const a=i*2.4+index;
    ink.rect(x+Math.cos(a)*scale*.85,y+Math.sin(a)*scale*.84,3+i%3*3,3)
      .fill(put(i%2?0xffefae:0xb26337));
  }
  if(sink>0) {
    ink.arc(x,y,scale*.95,.15,2.5).stroke(put(0xc9fff6));
    ink.arc(x,y,scale*.96,2.9,5.9).stroke(put(0x73e6f2));
  }
  const rim=Math.max(0,1-3*sink);
  if(rim) {
    g.circle(x,y,r).stroke({...put(deep,rim),width:15});
    g.circle(x,y,r).stroke({...put(cream,rim),width:hot?8:6});
  }
}

// While the holes overlap each other and cross the shore, take the union
// on each pair of PB rows. Never punch overlapping rings through earcut.
// The exact landing polygon and circular holes are present from frame one.
function flood(g,w,t,fade) {
  const wet=bossWet(w,t);
  g.poly(wet.areas[0]).fill({color:deep,alpha:(.48+.29*t)*fade});
  // Pixi 8 can append a repeated cut to the preceding fill too. Group
  // the islands so each ocean layer triangulates exactly three holes.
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
  // Streaks behind the breaking wave. Check against the *moving* union of
  // holes, including at their intersections, before drawing a single fleck.
  const ink=createPbPixelBrush(g);
  for(let i=0;i<148;i++) {
    const x=court.left+48+(i*577.3+104*t)%(court.rx*2-96);
    const y=court.top+30+(i*317.7+32*Math.sin(i*13+t*3))%(court.ry*2-60);
    const n=20+43*(.5+.5*Math.cos(i*3.8));
    if(courtRatio(x,y,n)>1 || wet.holes.some(p=>Math.hypot(x-p.x,y-p.y)<p.r+n)) continue;
    const h=Math.sin(i+4*t)*11;
    ink.poly([x-n,y,x-.34*n,y+h,x+n,y-4,x+.12*n,y+6+h,x-.32*n,y+7+h])
      .fill({color:[0x032648,0x3aa9b8,0x5bbdc3,0x073153][i%4],alpha:fade*(i%4===2 ? .21:.44)});
  }
  for(const [i,p] of w.dry.entries()) sand(g,p,i,fade,true,t>1-.2/w.windup,1-fade);
}

// Broken bands track the same radial clock as bossFill. Trace only short
// pieces well inside the clipped edge, leaving the inner bore transparent.
function surf(g,w,t,fade) {
  const ink=createPbPixelBrush(g), tail=w.shape==='TAIL';
  const arc=tail?w.arc:Math.PI*2, a0=tail?w.aim-arc/2:0;
  const inner=tail?w.inner:0, span=(tail?w.outer:w.radius)-inner;
  const front=inner+span*t;
  if(front-inner<16) return;
  for(let i=0;i<4;i++) {
    const radius=front-(front-inner)*[.045,.20,.44,.70][i];
    const count=tail?13:16;
    for(let j=0;j<count;j++) {
      const seed=j*7.47+i*13;
      const start=(j+.09+.08*Math.sin(seed+t*5))/count;
      const length=(.77+.15*Math.cos(seed))/count;
      const near=[],far=[];
      for(let k=0;k<=5;k++) {
        const u=k/5, a=a0+arc*(start+length*u);
        const swell=Math.sin(seed+u*4+t*3);
        const r=radius+Math.min(10,(front-inner)*.04)*swell;
        const width=Math.min(i===0?11:26,(front-inner)*.11)*Math.sin(Math.PI*u);
        const dx=Math.cos(a),dy=Math.sin(a);
        const x=w.x+dx*r,y=w.y+dy*r;
        if(courtRatio(x,y,4)>1 || courtRatio(x-dx*width,y-dy*width,4)>1) break;
        near.push(x,y);far.unshift(x-dx*width,y-dy*width);
      }
      if(near.length<6) continue;
      ink.poly(near.concat(far)).fill({color:[0xe7fff6,0x21dddb,0x064874,0x6cebdd][i],alpha:fade*[.98,.76,.4,.33][i]});
      if(i===1 && j%2) ink.poly(near,false).stroke({color:0xb5fffc,width:3,alpha:.78*fade});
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
    g.poly(poly).stroke({color:deep,width:13});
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

function basalt(g,part,t,lead,cold,fade) {
  // Short branching seams in polar coordinates. Project each tip back
  // inside the band so light never crosses a straight split or a safe bore.
  const {x,y,from,arc,r0,r1}=part;
  const n=Math.ceil(arc*r1/128);
  const start=r0+9, span=r1-start-10;
  const paths=[];
  for(let i=0;i<n;i++) {
    const path=[], phase=i*4.53+from+r0;
    const noise=j=>Math.sin(phase*71+j*13.51+Math.cos(j*6.77+i*15)*7);
    const offset=.1+.16*(1+noise(11));
    for(let j=0;j<=6;j++) {
      const u=j/6;
      const angle=from+arc*(i+.5+.32*noise(j)+.12*noise(j+8))/n;
      const r=start+span*(offset+u*(.91-offset+.08*noise(17)));
      const a=x+r*Math.cos(angle),b=y+r*Math.sin(angle);
      if(courtRatio(a,b,7)>1) break;
      path.push(a,b);
    }
    if(path.length>=4) paths.push(path);
    if(path.length>9) {
      const join=path.slice(0,6);
      const angle=from+arc*(i+.52+.38*noise(23))/n;
      const r=start+span*.65;
      const a=x+r*Math.cos(angle),b=y+r*Math.sin(angle);
      if(courtRatio(a,b,8)<=1) paths.push([...join,a,b]);
    }
  }
  const lines=(color,width,alpha,length)=>{
    if(length<2 || alpha<.02) return;
    for(const path of paths) {
      g.moveTo(path[0],path[1]);
      for(let j=1;j<Math.min(length,path.length/2);j++) g.lineTo(path[j*2],path[j*2+1]);
    }
    g.stroke({color,width,alpha:alpha*fade,join:'bevel'});
  };
  lines(0x201927,lead?15:7,cold ? .38:.56,7);
  if(cold) return lines(0x899bb0,3,.26,7);
  const front=Math.round(t*6)+1;
  if(lead) lines(0xff7212,32,.22,front);
  lines(0xff4319,12,lead ? .87:.27,front);
  lines(0xffbd37,6,lead ? .55+.45*t:.18,front);
  if(lead) lines(0xffffbd,3,t*t,front);
}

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
    const cold=!active||p.done, lead=!w.parts||p===next;
    const k=w.parts?Math.min(1,Math.max(0,(w.clock-p.born)/(p.at-p.born))):t;
    basalt(g,p,k,lead,cold,fade);
  }
  // Draw the next rim last, over the adjoining dimmer one. Circles
  // have no radial stroke along the polygon triangulation cut.
  for(let i=parts.length-1;i>=0;i--) {
    const p=parts[i];
    if(!active||p.done) continue;
    const lead=!w.parts||p===next, hot=lead && (w.parts?p.at-w.clock:left)<=.2;
    const trace=(color,width,alpha)=>{
      const stroke={color,width,alpha,join:'round'};
      if(ring) {
        for(const r of [p.r0,p.r1]) {
          if(courtRatio(p.x,p.y,r)<=1) g.circle(p.x,p.y,r).stroke(stroke);
          else {
            let drawing=false;
            for(let j=0;j<=144;j++) {
              const a=p.from+p.arc*j/144,x=p.x+r*Math.cos(a),y=p.y+r*Math.sin(a);
              if(courtRatio(x,y)>1) {drawing=false;continue;}
              if(!drawing) g.moveTo(x,y);
              else g.lineTo(x,y);
              drawing=true;
            }
            g.stroke(stroke);
          }
        }
      } else for(const poly of p.areas) g.poly(poly).stroke(stroke);
    };
    trace(0x301526,lead?15:9,.95);
    trace(lead?0xff4816:0xe79165,lead?11:4,lead?1:.82);
    if(lead) trace(hot?0xffffed:0xffdb60,hot?8:4,1);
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
  for (const [a,b] of edge) g.moveTo(a.x,a.y).lineTo(b.x,b.y);
  if(state.warning.shape==='FEET') {
    g.stroke({color:0x231023,width:10,alpha:.95});
    for(const [a,b] of edge) g.moveTo(a.x,a.y).lineTo(b.x,b.y);
    return g.stroke({color:0xffffcc,width:5});
  }
  if(waterMoves[state.warning.shape]) return g.stroke({color:cream,width:4,alpha:.96});
  g.stroke({color:state.left<=.2?0xfff6bf:0xffcb64,width:3,alpha:.85});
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

export function bossSound(audio, event) {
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

