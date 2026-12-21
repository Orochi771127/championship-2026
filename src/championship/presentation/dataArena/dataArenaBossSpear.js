import { FAR_SIGHT } from '../../modes/dataArena/dataArenaBossData.js';
import { court, courtRatio, rimReach, bossFill } from '../../modes/dataArena/dataArenaBossFight.js';

const pack='boss-spear', tau=2*Math.PI, range=FAR_SIGHT.wind.range;
export const spearField=FAR_SIGHT.field;
export const spearKit={packs:[pack,'boss-common']};
const unit=t=>Math.min(1,Math.max(0,t));
const ease=t=>1-(1-unit(t))**3;
const cel=i=>(i+.5)/6;
const at=(p,a,r)=>({x:p.x+r*Math.cos(a),y:p.y+r*Math.sin(a)});
const landing=age=>age<.08?2:age<.32?3:age<.45?4:5;
const direction=['E','SE','S','SE','E','NE','N','NE'];

export function farHit(s,b,p) {
  return !s.submerged && s.action!=='REST' && Math.hypot(b.x-p.x,b.y-p.y)>range;
}

// AW04: idle glances, a short hop, the low forward thrust, then a
// two-footed brace. Hold the first seated faint cel through the result.
export function spearGesture(s,opening,time,aim,still) {
  const pose=(pose,phase,angle=s.face??aim)=>({pose,phase,angle});
  const glance=still?0:[0,0,1,0,-1,0,0][Math.floor(time*4)%7]*tau/8;
  const t=unit(s.age/(s.age+s.left||1));
  if(opening) return pose('idle',time%1,aim+glance);
  if(s.action==='DOWN') return s.age<.23?pose('hurt',1):pose('faint',s.age<.62?0:.34);
  if(s.action==='PHASE') return pose('melee',.16+.23*Math.abs(Math.sin(t*tau)),(s.face??aim)+(still?0:t*tau));
  if(s.action==='WALK') {
    if(s.flit) return pose('melee',t<.2?.24:t<.82?.35:.15);
    return pose('move',(t*2)%1,s.face+glance);
  }
  if(s.action==='REST') {
    if(s.kneel) return s.left>.6?pose('faint',.34):pose('faint',0);
    if(s.move==='dive') {
      if(s.left<=.6) return pose('melee',s.left>.3?.25:.17);
      return pose('melee',still?.41:[.41,.39,.28,.38,.41][Math.floor(s.age*7)%5]);
    }
    return pose('idle',s.age%1,(s.face??aim)+glance);
  }
  if(s.action==='WARN') {
    if(s.move==='dive') return pose('melee',t<.3?.3:.47);
    if(s.move==='javelin') return pose('ranged',s.left>.52?0:s.left>.21?.1:.38);
    if(s.move==='downdraft') return pose('melee',s.left>.4?.16:s.left>.09?.23:.3);
    return pose('special',t<.36?0:t<.91?.1:.2);
  }
  if(s.action==='LAND') return s.move==='javelin'?pose('ranged',.42+.5*t):pose('melee',s.move==='dive'?.48:.37);
  return pose('idle',0,aim);
}

export function spearPose(sprite,s,still) {
  const tex=sprite.texture,box=tex.trim??tex.orig;
  sprite.y-=(box.y+box.height-sprite.anchor.y*tex.orig.height)*sprite.scale.y;
  if(s.action==='DOWN') sprite.alpha=1;
  if(still) return;
  const t=unit(s.age/(s.age+s.left||1));
  let lift=0;
  if(s.action==='WALK') lift=s.flit?190*Math.sin(Math.PI*t):29*Math.sin(t*tau)**2;
  if(s.action==='PHASE') {
    lift=192*Math.sin(Math.PI*t);
    sprite.x+=Math.round(43*Math.sin(t*tau))*3;
    sprite.y+=Math.round(15*(Math.cos(t*tau)-1))*3;
  }
  if(s.submerged) lift=940*Math.min(ease(t/.17),1-unit(1-s.left/.18)**3);
  if(s.action==='WARN' && s.move==='downdraft') lift=89*Math.sin(t*Math.PI)**.6;
  if(s.action==='REST' && s.move==='dive') {
    const tug=s.left<.6?ease(1-s.left/.6):Math.max(0,Math.sin(s.age*9))**2;
    lift=tug*35;
    sprite.x-=3*Math.round(11*tug*Math.cos(s.face));
  }
  sprite.y-=3*Math.round(lift/3);
}

// The court mask is the simulation's array, including the live subset
// of CLOSE. No radial approximation, no ink over a lane that has cleared.
export function spearFloor(g,s,w) {
  const warn=!!s.warning, all=w.shape==='ALL', gust=w.shape==='DISC';
  const next=w.parts?.find(p=>!p.done);
  const hot=warn && (next?next.at-w.clock:s.left)<.2;
  for(const a of w.areas) {
    const imminent=next?.areas.includes(a);
    const spent=!warn && w.shape==='DIVE';
    const color=all?0x532335:gust?0x064658:imminent?0x8d2138:0x65182e;
    g.poly(a).fill({color,alpha:spent?0:warn?(all||imminent?1:.7):w.age<.32?.5:.25});
  }
  if(!warn || all) return;
  if(next) {
    // The leading edge travels inward. Leave later rings dark and the
    // completed band untouched; the rising sand is confined to this band.
    if(hot) for(const a of next.areas) g.poly(a).fill({color:0xffae46,alpha:.7});
    return;
  }
  for(const a of bossFill(w,unit(1-s.left/w.windup)))
    g.poly(a).fill({color:gust?0x2ee8ff:hot?0xffdf83:0xff4b24,alpha:hot?.74:.45});
}

// Before the attack stencil, pin the wind break to the actor's feet.
// The sky and airborne weapons are independent of the floor clip.
export function windBreak(stamp,s,b,time,still) {
  const w=s.warning??s.impact;
  if(w?.shape==='ALL' || s.action==='DOWN') return;
  const clock=still?0:time;
  if(!s.submerged) {
    for(let i=0;i<42;i++) {
      const a=tau*i/42,p=at(b,a,range);
      if(courtRatio(p.x,p.y)>1) continue;
      const u=(clock*.83+i*.379)%1;
      stamp(pack,'scour',i%6,p.x,p.y,u<.72?1:.5,Math.sin(2*a)>0);
    }
    if(!still) for(let i=0;i<12*s.phase;i++) {
      const a=2.4*i,u=(i*.67+clock*.62)%1;
      const p=at(b,a,408+ease(u)*482);
      if(courtRatio(p.x,p.y)<.98) stamp(pack,'scour',Math.floor(6*u),p.x,p.y,u>.65?.25:.5,i%2===0);
    }
  }
  if(s.phase>1) for(let i=0;i<7;i++) {
    const a=i*tau/7+.38;
    stamp(pack,'pin',i%2?3:4,court.x+court.rx*1.044*Math.cos(a),court.y+court.ry*1.044*Math.sin(a),.5,i%2===0);
  }
  if(s.phase===3) for(let i=0;i<15;i++) {
    const a=i*tau/15+clock*.32;
    stamp(pack,'cyclone'+(i%2),1+(i+Math.floor(clock*6))%3,court.x+court.rx*1.135*Math.cos(a),court.y+court.ry*1.135*Math.sin(a),.5,Math.cos(a)<0);
  }
}

function volley(g,k,w,age) {
  const frame=age<-.92?1:age<-.22?2:3;
  for(let i=0;i<w.count;i++) {
    const a=w.aim+i*tau/w.count,end=Math.min(rimReach(w,a),w.outer);
    for(let j=0,r=w.inner+145;r<end;r+=239,j++) {
      const p=at(w,a,r);
      if(age<0) g.mat?.stamp(pack,'omen',frame,p.x,p.y);
      else g.mat?.stamp(pack,'pin',landing(age),p.x,p.y+15);
      if(j || age<-.28 || age>.5) continue;
      const fall=g.still?0:550*(1-unit(1+age/.28)**2);
      g.stand(pack+(age<0?'/shaft':'/drop'),cel(age<0?1:landing(age)),p.x,p.y-fall,3,1,p.y);
    }
  }
}

function javelin(g,k,w,age) {
  const a=w.aim, end=rimReach(w,a),sign=Math.cos(a)<0?-3:3;
  const octant=(Math.round(a*8/tau)+8)%8;
  const from=FAR_SIGHT.moves.javelin.from;
  const t=unit(1+age/.33);
  // Do not send the spear through the target during the warning.
  const plane=Math.max(from,Math.min(end,g.contactDepth));
  const reach=age<0 ? from+(plane-from)*t*t : plane+(end-plane)*ease(age/.21);
  for(let i=0,r=from+44;r<end;r+=108,i++) {
    const p=at(w,a,r);
    g.mat?.stamp(pack,'scour',i%6,p.x,p.y+12,age<0 && r<reach?1:.5,i%2===0);
  }
  const p=at(w,a,reach);
  if(age<.21) {
    g.part(pack+'/flight'+direction[octant],cel(t<.2?0:t<.63?1:2),p.x,p.y-32-90*(1-t*t),sign,1,3001);
    return;
  }
  g.stand(pack+'/drop',cel(age<.11?2:age<.52?3:4),p.x,p.y,3,1,p.y);
}

function storm(g,k,w) {
  const next=w.parts.find(p=>!p.done);
  if(next) {
    const u=unit(1-(next.at-w.clock)/(next.at-next.born));
    const width=next.r1-next.r0;
    const r=next.r0+Math.min(width,w.parts[1].r1-w.parts[1].r0)*(1-u*u);
    for(let i=0;i<33;i++) {
      const a=tau*(i+(g.still?0:u))/33,p=at(w,a,r);
      if(courtRatio(p.x,p.y)>1.12) continue;
      g.mat?.stamp(pack,i%5?'cyclone0':'cyclone1',u>.82?2:1+(i%2),p.x,p.y+70,1,Math.cos(a)>0);
    }
    for(const part of w.parts) if(!part.done) {
      const n=Math.ceil(part.r0*tau/111);
      for(let j=0;j<n;j++) {
        const p=at(w,tau*j/n,part.r0+18);
        g.mat?.stamp(pack,'scour',j%6,p.x,p.y+8);
      }
    }
  }
  const hit=g.state.impact;
  if(hit?.shape!=='CLOSE' || hit.serial!==w.serial || hit.age>=.2) return;
  const r=hit.parts[hit.part].r0;
  for(let i=0;i<14;i++) {
    const a=tau*i/14,p=at(w,a,r+86*(1-ease(hit.age/.26)));
    if(courtRatio(p.x,p.y)>1.04) continue;
    g.stand(pack+'/wake',cel(2+Math.floor(hit.age*19)),p.x,p.y+12,Math.cos(a)>0?-3:3,1,p.y);
  }
}

function downdraft(g,k,w,age) {
  const t=age<0?unit(1+age/w.windup):1;
  for(let j=0;j<14;j++) {
    const p=at(w,tau*j/14,w.radius*(age<0?.94:.27+.73*ease(age/.23)));
    if(age<0) g.mat?.stamp(pack,'wingbeat',t>.84?2:1,p.x,p.y+53);
    else g.stand(pack+'/wingbeat',cel(landing(age)),p.x,p.y+39,3,1,p.y);
  }
  if(age>=-.21 && age<.39) g.part(pack+'/downdraft',cel(age<0?1:2+Math.floor(age*10)),w.x,w.y+34,3,1,w.y+1);
}

function dive(g,k,w,age) {
  const p=w.centres[0];
  if(age<0) {
    const t=unit(1+age/w.windup);
    g.mat?.stamp(pack,'wingShadow',0,p.x,p.y);
    g.mat?.stamp(pack,t<.45?'distant':'silhouette',t<.28?2:t<.71?0:1,p.x,p.y-12);
    return;
  }
  if(age<.39) g.part(pack+'/dive',cel(2+Math.floor(age*10)),p.x,p.y+41,3,1,p.y+1);
}

export const spearMoves={GAPS:{draw:volley},LANE:{draw:javelin},CLOSE:{draw:storm},DISC:{draw:downdraft},DIVE:{draw:dive}};

// The purple storm stops short of the unpainted golden track. All rows
// collide at LAND, hold, then turn to loose grains on the same beat.
export function spearfall(g,w,age,t) {
  const {x,y,rx,ry}=court;
  const width=rx*w.reach,height=ry*w.reach;
  const stamp=g.mat?.stamp;
  for(let i=0;i<52;i++) {
    const a=i*tau/52;
    const px=x+(width-24)*Math.cos(a),py=y+(height-16)*Math.sin(a);
    const foot=py+Math.max(0,-Math.sin(a))*139;
    stamp?.(pack,'pin',age<0?3:landing(age),px,foot,1,i%2===0);
  }
  if(age<0) {
    for(let i=0;i<34;i++) {
      const a=i*2.4+.09*Math.sin(i),r=Math.sqrt((i+.3)/34);
      const px=x+width*r*Math.cos(a),py=y+height*r*Math.sin(a);
      stamp?.(pack,'omen',t<.72?0:1,px,py,.5);
      if(i%3===0) stamp?.(pack,'gust',1+(i+Math.floor(t*8))%3,px,py+98,.5,i%2===0);
    }
    for(let j=0;j<18;j++) {
      const r=Math.sqrt((j+.5)/18),a=j*2.4;
      const fall=g.still?0:(1-unit(1+age/.35)**3)*(265+89*(j%4));
      const px=x+width*r*.92*Math.cos(a),py=y+height*r*.92*Math.sin(a);
      g.part(pack+'/shaft',cel(1),px,py-fall,3,t<.86?.5:1,py);
    }
    return;
  }
  const f=age<.29?2:age<.42?3:age<.53?4:5;
  for(let j=-4;j<=4;j++) for(let i=-1;i<=1;i++) {
    g.wall(pack,'wall',f,x+i*width*.65+39*(j%2),y+height*j*.246+61,(i+j)%2===0);
  }
  if(age<.56) for(let i=0;i<3;i++) {
    const p=at(court,tau*i/3+.17,327);
    g.part(pack+'/drop',cel(f),p.x,p.y,3,1,p.y);
  }
}

export function spearLife(g,b,time,hit,block) {
  const s=g.state;
  if(s.action==='DOWN') {
    if(s.age>=1.3) return;
    const u=unit((s.age-.18)/1.07);
    if(u>0) g.part(pack+'/notch',cel(Math.min(5,Math.floor(6*u))),
      b.x+213+(g.still?0:45*Math.sin(8*u)),b.y-396+373*u*u,3,1,b.y+1);
    return;
  }
  if(s.action==='WALK' && s.flit && s.preview) {
    const p=s.preview;
    g.part(pack+'/wind',cel(0),p.x,p.y,3,1);
    g.part(pack+'/silhouette',.51,b.x,b.y,3,.5);
  }
  if(s.action==='PHASE' || s.kneel && s.age<.52) {
    const t=unit(s.age/(s.kneel ? .52 : .82));
    for(let i=0;i<8;i++) {
      const p=at(b,tau*i/8,78+152*ease(t));
      g.part(pack+(s.kneel?'/dust':'/drift'),t,p.x,p.y-15-(s.kneel?0:150*(1-t*t)),i%2?-3:3,1,p.y);
    }
  }
  if(s.move==='dive' && (s.action==='LAND' || s.action==='REST')) {
    const loose=s.action==='REST' && s.left<=.6;
    const sign=Math.cos(s.face)<-.01?-1:1;
    // An upright pole must not fade with the much wider dust at its foot.
    // If the player crosses it, sort the pole just behind the player.
    const x=b.x+sign*101,y=b.y+28;
    const overlap=g.player && Math.abs(g.player.x-x)<65 && g.player.y<y+65 && g.player.y>y-256;
    const depth=overlap?g.player.y-1:3000;
    g.part(pack+(loose?'/lever':'/stake'),loose?1-s.left/.6:g.still?0:(s.age*2)%1,x,y,3*sign,1,depth);
    if(!loose && !g.still) g.part(pack+'/dust',(s.age*2)%1,b.x-sign*67,b.y+19,-3*sign,1,b.y+2);
  }
  if(s.submerged) return;
  if(block && time-block.time<.28) {
    const p=at(b,block.angle,155);
    g.part(pack+'/fizzle',.33+.67*(time-block.time)/.28,p.x,p.y-101,3,1,3001);
  }
  if(hit && !hit.far && time-hit.time<.26) {
    const p=at(b,hit.angle,92);
    g.part(pack+(hit.open?'/closeHit':'/scatter'),.33+.67*(time-hit.time)/.26,p.x,p.y-107,3,1,3001);
  }
}

const voices={
  volley:['claw','VOLLEY_BARRAGE','metal','dash'],
  javelin:['dash','UTURN_STRIKE','metal','claw'],
  storm:['surge','VORTEX_PULL','earth','crack'],
  downdraft:['dash','SHOCKWAVE_RING','wind','surge'],
  dive:['surge','LEAP_SLAM','wind','slam'],
  spearfall:['crack','METEOR_RAIN','metal','surge']
};
export function spearSound(audio,{beat,move,part,windup}) {
  if(beat==='BLOCK') return audio?.play('dash');
  if(beat==='PHASE') return audio?.play('surge');
  if(beat==='STEP') return audio?.play('dash');
  if(beat==='KNEEL') return audio?.play('perfect');
  if(beat==='REST' && move==='dive') return audio?.play('block');
  if(!voices[move]) return;
  const [start,archetype,element,finish]=voices[move], fieldSweep=move==='spearfall';
  if(beat==='WARN') {
    audio?.play(start);
    audio?.playWindup({archetype,element,duration:windup,fieldSweep});
  } else if(beat==='LAND') {
    audio?.play(finish);
    audio?.playMove({archetype,element:move==='dive'?'metal':element,step:part??0,phase:'hit',ultimate:fieldSweep,fieldSweep});
  }
}
