import { LAST_LAMP } from '../../modes/dataArena/dataArenaBossData.js';
import { LAMP_RISE as rise, court, courtRatio, rimReach, bossFill, bossWet } from '../../modes/dataArena/dataArenaBossFight.js';

const pack='boss-night', tau=Math.PI*2, lamps=LAST_LAMP.lamps;
export const lampField=LAST_LAMP.field;
export const lampKit={packs:[pack,'boss-common'],sources:['pb-075','pb-004','pb-026']};
const unit=t=>Math.max(0,Math.min(t,1));
const ease=t=>1-(1-unit(t))**3;
const cel=i=>(i+.5)/6;
const land=t=>t<.08?2:t<.22?3:t<.36?4:5;
const at=(p,a,r)=>({x:p.x+r*Math.cos(a),y:p.y+r*Math.sin(a)});
const rim=(a,r)=>({x:court.x+court.rx*r*Math.cos(a),y:court.y+court.ry*r*Math.sin(a)});
const sockets=Array.from({length:lamps.count},(_,i)=>rim(tau*(.25+i/lamps.count),lamps.ring));
const snuffAt=i=>.09+i*.182;

export function darkHit(s,p) {
  // Position only. Actual hit receipts carry the cast-time result, including blackout.
  return s.action!=='REST' && !!s.lamp && Math.hypot(s.lamp.x-p.x,s.lamp.y-p.y)>s.lamp.r;
}

// Keep the head on the light. The locked attack direction belongs to the tell.
export function lampGesture(s,b,time,still) {
  const l=s.lamp??sockets[0], angle=s.rage || s.action==='TRANSFORM' ? s.face??Math.PI/2 : Math.atan2(l.y-b.y,l.x-b.x);
  const pose=(pose,phase)=>({pose,phase,angle});
  const t=unit(s.age/(s.age+s.left||1));
  if(s.rescue) {
    const u=rescueTime(s);
    const form=(pose,phase)=>({pose,phase,angle:Math.PI});
    if(u<0) return form('melee',.16+.32*ease((s.age-.68)/.63));
    if(u<1.6) return form('hurt',.82);
    if(u<2.75) return form('charge',unit((u-1.6)/1.15));
    return form('special',.18+.39*ease((u-2.75)/.56));
  }
  if(s.action==='DOWN') {
    const u=s.age/.6;
    if (s.upright) return {pose:u<.35?'hurt':'special',phase:u<.35?.85:.18+.39*ease((u-.35)/.56),angle:Math.cos(angle)<0?Math.PI:0};
    return u<.35?pose('hurt',.85):pose('melee',.17+.26*ease((u-.35)/.58));
  }
  if(s.action==='TRANSFORM') {
    if(s.age<rise.push) return pose('hurt',.82);
    if(s.age<rise.drink) return pose('melee',.43-.32*ease((s.age-rise.push)/.78));
    if(!s.upright) return pose('charge',unit((s.age-rise.drink)/1.47));
    return pose('special',.2+.65*ease((s.age-rise.burst)/1.28));
  }
  if(s.action==='REST') {
    if(s.left<.6) return pose('hurt',s.left/.6);
    return s.kneel?pose('melee',.43):pose('hurt',still?.8:.76+.17*Math.cos(s.age*4));
  }
  if(s.action==='WALK') return pose('move',t<.36?.4*ease(t/.36):t<.6?.4:.4+.6*ease((t-.6)/.4));
  if(s.action==='PHASE') return pose('special',t<.56?.26:ease(t-.56));
  if(s.action==='WARN'||s.action==='LAND') {
    const w=s.warning??s.impact;
    const part=w?.parts?.find(p=>!p.done);
    const left=part?part.at-w.clock:s.warning?s.left:-s.age;
    if(s.rage) {
      const poseKey=s.move==='wings'?'melee':s.move==='cannons'?'ranged':'special';
      const swing=unit(1-left/.3)**3;
      if (s.move==='wings') return pose(poseKey,(part===w.parts?.[0] ? .14 : .56)+.32*swing);
      return pose(poseKey,.12+.16*unit(s.age/.8)+.48*swing+.21*unit(-left/.25));
    }
    const close=s.move==='feet'||s.move==='shield';
    if(s.move==='goodnight') return pose('special',left>.16?.18:.29+.6*ease((.16-left)/.43));
    return pose(close?'melee':'ranged',left>.21?.12:.12+.81*ease((.21-left)/.52));
  }
  return pose('idle',still?0:time*.64%1);
}

export function lampPose(sprite,s,still) {
  // Keep the feet planted as the chest loads, braces and finally straightens.
  if(s.action==='TRANSFORM' && !still && !s.upright) {
    const t=s.age, push=unit((t-rise.push)/(rise.drink-rise.push));
    const load=ease(t/.18)*(1-push*push*(3-2*push));
    sprite.scale.y*=1-.46*load+.06*Math.sin(Math.PI*unit((t-.9)/.28));
    sprite.scale.x*=1+.09*load;
  }
  const tex=sprite.texture,box=tex.trim??tex.orig;
  sprite.y-=(box.y+box.height-sprite.anchor.y*tex.orig.height)*sprite.scale.y;
  if(s.action==='DOWN') sprite.alpha=1;
  if(still) return;
  const t=unit(s.age/(s.age+s.left||1));
  const lift=s.action==='TRANSFORM'?0:
    s.move==='snuff' && s.action==='WARN'?45*ease(s.age/.72)*(1-unit(1-s.left/.35)**3):
    s.action==='WALK'?12*Math.sin(Math.PI*t)**2:s.action==='PHASE'?21*Math.sin(Math.PI*t):
    s.action==='WARN'?9*ease(s.age/.32)*unit(s.left/.13):s.action==='REST'||s.action==='DOWN'?Math.sin(5*s.age):0;
  sprite.y-=3*Math.round(lift);
}

export function lampFloor(g,s,w) {
  const tell=!!s.warning, t=tell?unit(1-s.left/w.windup):1;
  const next=tell?w.parts?.find(p=>!p.done):null, all=w.shape==='ALL';
  for(const a of next?[...w.areas.filter(p=>!next.areas.includes(p)),...next.areas]:w.areas) {
    const lead=next?.areas.includes(a);
    const color=all?0x201939:lead?0x8b52b5:0x492670;
    g.poly(a).fill({color,alpha:tell||w.age<.29?1:.5});
  }
  if(w.dry) {
    for(const p of w.dry) g.circle(p.x,p.y,p.r);
    g.cut();
  } else if(tell) {
    if(next) {
      if(next.at-w.clock<.19) for(const a of next.areas) g.poly(a).fill({color:0xd8bcff,alpha:.5});
    } else for(const a of bossFill(w,all?ease(t):t))
      g.poly(a).fill({color:all?0x020109:s.left<.18?0xe7c7ff:0x9865db,alpha:all?1:.5});
  }
}

// Draw on the existing ground surface before the live attack clip. Keep
// the light at the rule radius even on the first flicker of a change.
export function lampGround(stamp,s,time,still) {
  if(s.action==='TRANSFORM') return;
  const w=s.warning??s.impact, down=s.action==='DOWN', night=w?.shape==='ALL'&&!down;
  const clock=still?0:time, pulse=Math.floor(clock*8);
  if(!down && !night && s.phase>1) for(let i=0;i<25;i++) {
    const a=tau*i/25, p=rim(a,1.04-(s.phase-1)*(.05+.06*Math.sin(i*3+clock)));
    stamp(pack,'mist',1+(pulse+i)%3,p.x,p.y+41,.5,i%2===1);
  }
  if(night && (s.warning || w.age<.24)) return;
  for(const [i,p] of sockets.entries()) {
    if(down ? s.age/.6>=.83+i*.51 : i!==(s.lamp?.index??0)) continue;
    stamp(pack,'pool',2,p.x,p.y,.5);
    if(!down) continue;
    for(let j=0;j<24;j++) {
      const q=at(p,tau*j/24,(s.lamp?.r??lamps.radius)-6);
      stamp(pack,'spark',3+(j+pulse)%3,q.x,q.y,.5);
    }
  }
}

// The rim can extend beyond the fixed camera. Carry just the lights to the
// frame edge in those directions. Never punch a safe hole into the court.
export function lampWicks(stamp,s,time,still,change,view) {
  if(s.action==='TRANSFORM') return;
  const w=s.warning??s.impact, down=s.action==='DOWN', night=w?.shape==='ALL'&&!down;
  const pulse=still?0:Math.floor(time*8),age=Math.max(0,time-change.time);
  if(night) {
    const flame=(p,i)=>stamp(pack,'wick',4+(i+pulse)%2,p.x,p.y+20);
    for(let i=0;i<72;i++) {
      const p=rim(tau*i/72,w.reach+.028);
      flame(p,i);
      if(i%2===0) stamp(pack,'spark',3+(i+pulse)%3,p.x,p.y,.5);
    }
    if(view) for(const sign of [-1,1]) for(let j=-3;j<=3;j++) {
      const {centerX:x,centerY:y,halfW:u,halfH:v}=view;
      for(const p of [{x:x+sign*(u-7),y:y+j*42},{x:x-u*.53+j*43,y:y+sign*(v-8)}])
        if(courtRatio(p.x,p.y)<w.reach-.04) flame(p,j+3);
    }
  }
  for(const [i,p] of sockets.entries()) {
    const live=i===(s.lamp?.index??0);
    const off=night?(s.warning?1-s.left/w.windup:1)-snuffAt((i+9-(s.lamp?.index??0))%5):0;
    const dying=(s.age??0)/.6-(.83+i*.51);
    if(down && dying>.3) continue;
    if(!down && !night && s.nextLamp?.index===i) {
      const jump=s.wickAge<.5?Math.sin(Math.PI*(s.wickAge%.25)/.25):0;
      const x=view?Math.max(view.centerX-view.halfW+30,Math.min(view.centerX+view.halfW-30,p.x)):p.x;
      const y=view?Math.max(view.centerY-view.halfH+90,Math.min(view.centerY+view.halfH-30,p.y)):p.y;
      stamp(pack,'wick',jump>.4?5:4,x,y-22-(still?0:jump*38),jump>.4?1:.5);
    }
    if(live && !down && !night && s.previousLamp && !still) for(let j=0;j<3;j++) {
      const k=ease((s.changeAge-.07*j)/.61);
      stamp(pack,'spark',3+j,p.x*k+s.previousLamp.x*(1-k),p.y*k+s.previousLamp.y*(1-k));
    }
    const lit=down ? dying<0 : (night?off<0||!s.warning&&live&&w.age>.24:live);
    if(!night && live && !down) for(let j=0;j<24;j++) {
      const q=at(p,tau*j/24,(s.lamp?.r??lamps.radius)-6);
      stamp(pack,'spark',3+(j+pulse)%3,q.x,q.y,j%2 && w ? .5 : 1);
    }
    if(night && s.warning && !still && off>0 && off<.23) for(let j=0;j<4;j++) {
      const a=tau*(.25+i/lamps.count), t=unit(off*5-.05*j);
      const q=rim(a,lamps.ring+(w.reach-lamps.ring)*ease(t));
      stamp(pack,'spark',Math.min(5,2+j),q.x,q.y);
    }
    if(night && !lit && off*w.windup>=.32) continue;
    const blink=live&&!night&&!down&&age<.52;
    const smoke=down?dying:night?off*w.windup:change.previous===i?age:1;
    const key=lit?blink?'ignite':'flicker':smoke>=0&&smoke<.32?'snuff':'lampOff';
    const f=blink?[5,0,5,1,4,5][Math.floor(age*11)]??5:lit?(i+pulse)%4:key==='snuff'?Math.floor(smoke*12):0;
    stamp(pack,key,f,p.x,p.y-9,night && s.warning ? .5 : lit||key==='snuff'?1:.5);
  }
}

function root(g,k,w,age) {
  const end=Math.min(w.length,rimReach(w,w.aim));
  for(let i=0,r=49;r<end;r+=97,i++) {
    const p=at(w,w.aim,r),lag=age-r/end*.24;
    g.mat?.stamp(pack,'seam1',age<0?1:land(age),p.x,p.y+44,1,i%2===0);
    if(age<0 && r>end*unit(1+age/w.windup)) continue;
    const f=lag<0?1:land(lag);
    g.stand(pack+(age<0?'/briar0':'/blackRoot'),cel(f),p.x,p.y+18,i%2?-3:3,1,p.y);
  }
}

const directions=['E','SE','S','SE','E','NE','N','NE'];
function step(g,k,w) {
  const next=w.parts.find(p=>!p.done), foot=w.shape==='FEET';
  for(const [i,p] of w.parts.entries()) {
    const age=w.clock-p.at+(w.age??0);
    if(p!==next && (!p.done || age>.39)) continue;
    const mid=p.from+p.arc*.5, dir=directions[(Math.round(mid*8/tau)%8+8)%8];
    const a=foot?mid:mid+p.arc*(.5-ease((age+.23)/.42));
    const q=at(p,a,p.r1*.61), f=age<-.35?0:age<0?1:land(age);
    const part=foot?'blackClaw':dir==='E'?'blackSweep':'sweep'+dir;
    g.part(pack+'/'+part,cel(f),q.x,q.y,foot?(i?-3:3):Math.cos(a)<0?-3:3,1,p.y+1);
    for(let j=0;j<11;j++) {
      const r=age<0?.95:.46+.45*ease(age/.19);
      const v=at(p,p.from+p.arc*(j+.5)/11,r*p.r1);
      if(age<0) g.mat?.stamp(pack,'rim0',f+1,v.x,v.y);
      else if(foot) g.stand(pack+'/slab0',cel(f),v.x,v.y,j%2?-3:3,1,v.y);
    }
  }
}

function tide(g,k,w,age) {
  const t=unit(1+age/w.windup), wet=bossWet(w,t);
  for(const [i,p] of wet.holes.entries()) {
    for(let j=0;j<16;j++) {
      const a=tau*j/16,q=at(p,a,p.r+52);
      if(courtRatio(q.x,q.y)>1.12) continue;
      g.mat?.stamp(pack,'mist',age<0?1+(i+j)%2:land(age),q.x,q.y+44,1,j%2===0);
    }
    const q=at(p,i*tau/3,p.r+154);
    g.mat?.stamp(pack,'blackWave',age<0?1:land(age),q.x,q.y+48);
  }
}

function spears(g,k,w,age) {
  for(let i=0;i<w.count;i++) {
    const a=w.aim+tau*i/w.count,end=Math.min(w.outer,rimReach(w,a));
    for(let r=w.inner+140;r<end;r+=222) {
      const p=at(w,a,r);
      g.mat?.stamp(pack,age<0?'omen':'pin',age<-.26?1:age<0?2:land(age),p.x,p.y+24);
      if(r>w.inner+141 || age<-.36 || age>.45) continue;
      const fall=g.still?0:481*(1-unit(1+age/.36)**2);
      g.stand(pack+(age<0?'/shaft':'/drop'),cel(age<0?1:land(age)),p.x,p.y-fall,3,1,p.y);
    }
  }
}
// Main silhouette first, then debris. Geometry and the tile mask come
// from the same locked warning, even while the player changes direction.
function shatter(g,p,t) {
  if(t<0 || t>=.48) return;
  const u=t/.48;
  g.part('boss-common/hit1',u,p.x,p.y,3,1-u*u,p.y+1);
  for(let i=0;i<6;i++) {
    const q=at(p,i*tau/6,(g.still?65:16+115*ease(u)));
    g.part('boss-common/fleck0',u,q.x,q.y-(g.still?0:215*u*(1-u)),i%2?3:-3,1-u*u,p.y+2);
  }
}
function wings(g,k,w) {
  for(const [i,p] of w.parts.entries()) {
    const dt=w.clock-p.at+(w.age??0);
    if(dt<-.31 || dt>=.48) continue;
    const sign=i?1:-1, u=unit(1+dt/.30)**3;
    const a=w.aim+sign*Math.PI*(.47-.24*u),contact=at(p,a,231);
    for(let j=0;j<4;j++) {
      const q=at(p,a+sign*j*.12,(117+j*63)*(g.still?1:.57+.43*u));
      g.part('motion-ink/'+(i?'wing-falling':'wing-rising'),u,q.x,q.y-(g.still?0:96*(1-u)),sign*3,1-unit(dt/.27),p.y+1);
      g.part('motion-ink/wingtip-wake',u,q.x,q.y-57,sign*3,.5*(1-unit(dt/.18)),p.y+2);
    }
    if(dt>=0) {
      g.part(pack+'/blackClaw',cel(land(dt)),contact.x,contact.y,sign*3,1-unit(dt/.44),p.y+3);
      shatter(g,contact,dt);
    }
  }
}
function cannons(g,k,w,age) {
  if(age<-.3 || age>=.48) return;
  const u=unit(1+age/.3)**3;
  for(const sign of [-1,1]) {
    const start=at(w,w.aim+sign*Math.PI/2,170);
    const end=rimReach(start,w.aim);
    for(let i=0;i<8;i++) {
      const q=at(start,w.aim,(i+.5)*end/8);
      if(!g.still && (i+.5)/8>u) continue;
      g.part('flight/pressure-ribbon',unit(.55*u+age),q.x,q.y-18,3*sign,1-unit(age/.37),q.y,w.aim);
    }
    const p=at(start,w.aim,Math.max(80,Math.min(end,g.contactDepth)));
    if(age>=0) {
      g.part(pack+'/blackWave',cel(land(age)),p.x,p.y,3*sign,1-age/.42,p.y);
      for(let i=0;i<3;i++){
        const q=at(p,w.aim+sign*(.2+i*.7),143*ease(age/.4));
        g.part('boss-common/fleck1',age/.48,q.x,q.y,sign*3,1-age/.48,p.y+2);
      }
    }
  }
}
function snuff(g,k,w,age) {
  if(age<0 || age>=.48) return;
  const u=age/.48;
  for(let i=0;i<14;i++) {
    const a=tau*i/14, q=at(w,a,172*(g.still?1:ease(u*1.6)));
    g.part('normal-ink/sonic-pressure-wave',u,q.x,q.y,3,1-u*u,q.y);
  }
  g.part(pack+'/blackWave',cel(land(age)),w.x,w.y,3,1-u,w.y+3);
  shatter(g,w,age);
}
export const lampMoves={WINGS:{draw:wings},CANNONS:{draw:cannons},SNUFF:{draw:snuff},LANE:{draw:root},FEET:{draw:step},FAN:{draw:step},UNDERTOW:{draw:tide},GAPS:{draw:spears}};

export function goodnight(g,w,age,t) {
  const {x,y,rx,ry}=court;
  if(age<0) {
    if(!g.still && t<.86) for(let i=0;i<20;i++) {
      const a=tau*i/20,f=(t*2+.1*(i%3))%1,q=rim(a,w.reach*(.34+.65*ease(f)));
      g.mat?.stamp(pack,'spark',3+Math.floor(f*3),q.x,q.y,.5);
    }
  } else if(age<.46) {
    const f=land(age);
    for(let j=-3;j<=3;j++) for(let i=-1;i<=1;i++)
      g.wall(pack,'wall'+(j+3)%3,f,x+i*rx*w.reach*.66,y+j*ry*w.reach*.282,(j+i)%2===0);
  }
}

// The court stays put. Frame all five sockets until the comic covers the cut
// back to the live camera, including when the last hit came from the rim.
export function lampFrame(view,viewport,s,still) {
  if(s.rescue) {
    const k=still?1:ease((s.age-.38)/.94);
    const zoom=view.zoom+(Math.min(viewport.width/1220,viewport.height/680)-view.zoom)*k;
    const centerX=view.centerX+(court.x-view.centerX)*k;
    const centerY=view.centerY+(court.y-96-view.centerY)*k;
    const halfW=viewport.width/(2*zoom),halfH=viewport.height/(2*zoom);
    return {...view,centerX,centerY,zoom,halfW,halfH,x:(halfW-centerX)*zoom,y:(halfH-centerY)*zoom};
  }
  if(s.skippedRise || s.age>=rise.burst) return view;
  const k=still?1:ease(s.age/.83);
  const zoom=view.zoom+(Math.min(viewport.width/1210,viewport.height/780)-view.zoom)*k;
  const centerX=view.centerX+(court.x-view.centerX)*k;
  const centerY=view.centerY+(court.y-54-view.centerY)*k;
  const halfW=viewport.width/(2*zoom),halfH=viewport.height/(2*zoom);
  return {...view,centerX,centerY,zoom,halfW,halfH,x:(halfW-centerX)*zoom,y:(halfH-centerY)*zoom};
}

export function lampFlash(t) {
  for(const at of rise.pulses) {
    const u=(t-at)/.18;
    if(u>=0 && u<1) return .99*Math.sin(Math.PI*u)**.65;
  }
  return 0;
}

export function lampShade(s) {
  if(s.rescue) return rescueTime(s)>=2.75?0xffffff:0x38314f;
  const base=[0xffffff,0x9c9abb,0x393552][s.phase-1];
  if(s.action!=='TRANSFORM' || s.skippedRise || s.upright) return base;
  const light=ease(s.age/.72)*(1-unit((s.age-rise.drink)/1.38));
  const dim=unit((s.age-rise.drink)/1.38);
  let tint=0;
  for(const shift of [0,8,16]){
    const from=base>>shift&255;
    tint|=Math.round(from*(1-light-dim)+255*light+(shift===0?50:14)*dim)<<shift;
  }
  return tint;
}

function drink(g,b,s) {
  const t=s.age;
  if(s.upright) {
    shatter(g,b,t-rise.exit);
    return;
  }
  const cx=b.x,cy=b.y-122;
  for(const [i,p] of sockets.entries()){
    const dt=t-rise.drink-.125*i;
    const f=g.still?2:(i+Math.floor(t*8))%4;
    const key=dt<0?'flicker':dt<.29?'snuff':'lampOff';
    // These foreground wicks remain legible even behind a wing.
    g.part(pack+'/'+key,key==='lampOff'?0:cel(key==='snuff'?Math.floor(dt*13):f),p.x,p.y-9,3,key==='lampOff'?.5:1,3002);
    if(dt<0 || dt>1) continue;
    for(let j=0;j<4;j++) {
      const u=(dt-.085*j)/.72;
      if(u<0 || u>1) continue;
      const k=g.still?.2+j*.18:u*(.55+.45*u);
      const bow=4*k*(1-k);
      const x=p.x+(cx-p.x)*k+bow*(i===0?-138:i%2?68:-68);
      const y=p.y-53+(cy-p.y+53)*k-bow*(i===2||i===3?36:116);
      g.part(pack+(j?'/spark':'/wick'),cel(j?6-j:5),x,y,3,j>2?.5:1,3003);
    }
  }
  const pull=unit((t-rise.drink)/1.5);
  if(pull>0) {
    for(const sign of [-1,1]) {
      const u=g.still?.65:pull;
      g.part(pack+'/coil',cel(1+Math.floor(3*u)),cx+sign*(158-115*u),cy,3*sign,pull,b.y-2,sign*u*2,1,0xffb44b);
    }
    if(pull<1) g.part(pack+'/litHit',cel(1+Math.floor(3*pull)),cx,cy,3,.55*pull,3004);
  }
}

// Presentation coordinates only. The relay bodies and their targeting stay frozen.
export function rescueTime(s) {
  return s.rescue.release==null ? -1 : (s.rescue.tick-s.rescue.release)/60;
}
export function rescuePose(s,still) {
  const f=s.rescue,t=s.age,u=rescueTime(s);
  const k=still?1:ease((t-.38)/.94);
  const lift=ease((t-1.2)/1.04)*(1-ease((u-3.02)/.9));
  const struggle=still?0:lift*Math.sin(t*15)*Math.max(0,Math.sin(t*3.6));
  const recoil=still?0:Math.sin(Math.PI*unit((u-2.75)/.37));
  return {
    x:f.fromX+(court.x-236-f.fromX)*k+13*struggle,
    y:f.fromY+(court.y+54-f.fromY)*k,
    lift:lift*154+11*struggle,
    bx:f.bossX+(court.x+154-f.bossX)*k+22*recoil,
    by:f.bossY+(court.y+52-f.bossY)*k,
    struggle
  };
}

// Draw into the encounter's cleared warning layer. A double winding from
// the possessed claw, then one intact, receding spiral outside the body.
export function rescueSpiral(g,s,p,still) {
  const t=s.age,u=rescueTime(s),spin=still?0:t;
  const x=p.bx-65,y=p.by-147,tx=p.x,ty=p.y-p.lift-64;
  const line=(n,point,width,color,alpha=1)=>{
    for(let i=0;i<=n;i++){
      const [a,b]=point(i/n);
      if(!i) g.moveTo(a,b); else g.lineTo(a,b);
    }
    g.stroke({width,color,alpha,cap:'round',join:'round'});
  };
  if(t>.7 && u<2.96){
    const reach=ease((t-.7)/.7),pull=ease((u-2.74)/.22);
    for(const sign of [-1,1]){
      const cord=i=>{
        const k=reach*(pull+i*(1-pull)),wave=Math.sin(5*Math.PI*k-spin*6)*sign;
        return [x+(tx-x)*k,y+(ty-y)*k+Math.sin(Math.PI*k)*(29+wave*21)];
      };
      line(52,cord,17,0x130c23);
      line(52,cord,5,sign>0?0xb262fd:0x753ac6);
    }
    const bind=ease((t-1.03)/.44)*(1-pull);
    if(bind>0) for(let i=0;i<2;i++){
      const coil=k=>[tx+108*Math.cos(k*tau+spin),ty+21*Math.sin(k*tau+spin)+i*82-36];
      line(40,coil,14,0x170b2d,bind);line(40,coil,4,0xdf8aff,bind);
    }
  }
  if(u<4.15) {
    const fly=ease((u-2.75)/1.55),cx=p.bx+80+fly*254,cy=p.by-108-fly*125;
    const spiral=i=>{
      const a=i*16-spin*3,rad=(13+82*i)*(.43+.87*fly);
      return [cx+rad*Math.cos(a),cy+rad*Math.sin(a)];
    };
    const fade=1-ease((u-3.47)/.68);
    line(122,spiral,15+23*fly,0x130923,fade);
    line(122,spiral,4+6*fly,0x9147cd,fade);
    if(fly>.25) for(const side of [-1,1]) g.rect(cx+side*22-8,cy-6,16,9).fill({color:0xff568d,alpha:fade});
  }
  const f=s.rescue;
  if(!still) for(const tick of [360,383,f.echo]){
    const d=(f.tick-tick)/30;
    if(tick && d>=0 && d<1) g.circle(tx,ty,48+95*ease(d)).stroke({width:8,color:0xffe079,alpha:1-d});
  }
  if(u>=2.75) {
    for(let i=-2;i<=2;i++){
      const x=court.x+i*223,y=court.y-338+15*i*i;
      const power=still?.6:1-.57*ease((u-2.75)/1.32);
      for(let j=1;j<5;j++) g.circle(x,y,22*j).fill({color:0xffb835,alpha:.13*power});
      g.circle(x,y,14).fill(0xfff8bd);
    }
  }
  if(u>1.64 && u<3.54){
    const burst=ease((u-2.75)/.54),power=ease((u-1.64)/1.11)*(1-ease((u-3.05)/.49));
    for(let i=0;i<12;i++){
      const a=tau*i/12,r=(still?128:92+burst*(i%2?160:320))*power;
      line(1,k=>[p.bx+Math.cos(a)*(25+k*r),y+Math.sin(a)*(25+k*r)],i%2?5:11,0xffde73,power);
    }
    g.circle(p.bx,y,26+burst*210).stroke({width:14,color:0xfff4af,alpha:power});
  }
}
export function lampLife(g,b,time,hit,block) {
  const s=g.state,down=s.action==='DOWN',rest=s.action==='REST';
  if(s.rescue) {
    const u=rescueTime(s),p=rescuePose(s,g.still);
    if(u<2.75) g.part(pack+'/coil',cel(2),p.bx,p.by-110,3,.8,p.by+1,g.still?0:s.age);
    if(u>1.7 && u<3.35) g.part(pack+'/litHit',unit((u-2.53)/.74),p.bx,p.by-132,3,1,3200);
    for(let i=-2;i<=2;i++){
      const x=court.x+i*223,y=court.y-301+15*i*i;
      const on=u>=2.75;
      g.part(pack+(on?u<3.19?'/ignite':'/flicker':'/lampOff'),cel(on?g.still?3:Math.floor(s.age*9+i+3)%4:0),x,y,3,on?1:.55,3100);
      if(on) {
        const flare=unit((u-2.75)/.92);
        g.part(pack+'/wick',cel(4),x,y-37,3,1,3101);
        if(!g.still && flare<1) for(const sign of [-1,1])
          g.part(pack+'/spark',cel(4),x+sign*64*flare,y-62-81*flare,3,1-flare,3102);
      }
    }
    return;
  }
  if(down) {
    const t=ease(s.age/.55);
    g.part(pack+'/unravel',.36+.35*t,b.x,b.y-96,3,.5,b.y-1);
    for(const sign of [-1,1]) g.part(pack+'/coil',.18+.57*t,b.x+sign*(g.still?49:71*t),b.y-87,3*sign,.5,b.y+2);
    if(s.age<.3) g.part(pack+'/litHit',s.age/.3,b.x,b.y-105,3,1,b.y+4);
    return;
  }
  if(s.action==='TRANSFORM') return drink(g,b,s);
  const phase=g.still?0:Math.floor(time*6);
  const side=Math.sign(b.x-(s.lamp?.x??court.x))||1;
  const x=b.x+side*35,y=(g.waist?.waistY??b.y-131)-5;
  g.part(pack+'/unravel',cel(rest?3:1+phase%2),x,y,3*side,rest?.5:1,b.y-1);
  const breath=g.still?0:Math.sin(time*1.83);
  g.part(pack+'/coil',cel(rest?4:phase%3),b.x+side*(27+21*breath),y+47+9*breath,3*side,rest?.25:.76,b.y+1,g.still?0:time*.43,1,0x69468f);
  if(s.kneel) g.part(pack+'/warmth',ease(s.age/.48),b.x,b.y,3,.5*unit(s.left/.42));
  if(s.warning?.shape!=='ALL') {
    const p=g.player;
    if (s.ash && !s.lit) for(let i=0;i<3;i++){
      const u=g.still?.44:(time*1.6+i/3)%1;
      g.part(pack+'/ash',u,p.x+(i-1)*24,p.y-68*u,3,1-u,p.y+1);
    }
    else if(!s.lit && s.tier!=='NORMAL' || time<2.6) {
      for(let i=0;i<(s.lit?2:s.sparks);i++) g.part(pack+'/spark',cel(3+i),p.x+(i-1)*35,p.y+12-(g.still?0:10*Math.sin(time*9+i)),3,1,2999);
    }
  }
  if(s.warning && s.move && voices[s.move]) {
    const t=unit(s.age/s.warning.windup);
    const rise=g.still?1:ease(s.age/.33);
    const dx=b.x+side*268,dy=b.y-32-56*rise;
    g.part(pack+'/'+s.move,ease(t*.85),dx,dy,side*3,t>.8?.5:1,Math.min(b.y,g.player.y)-1);
    g.part(pack+'/spark',t,dx-side*66,dy-117,-3,1,b.y);
  }
  if(block && time-block.time<.28 || hit && !hit.dark && time-hit.time<.28) {
    const stopped=block && time-block.time<.28, cue=stopped?block:hit;
    const p=at(b,cue.angle,122);
    g.part(pack+(stopped?'/swallow':'/litHit'),(time-cue.time)/.28,p.x,p.y-127,3,1,3001);
  }
}

const voices={
  root:['warn','GROUND_SPIKES','earth'], feet:['crack','GROUND_SPIKES','earth'],
  shield:['claw','MULTI_DASH','metal','freezeSnap'], tide:['surge','DRAG_WAVE','water'],
  spears:['claw','VOLLEY_BARRAGE','metal','dash']
};
export function lampSound(audio,{beat,move,part,windup}) {
  if(beat==='PULSE') return audio?.cue?.('PULSE'+part);
  if(beat==='LAMP') {
    if(move!=='snuff') { audio?.cue?.('OUT'); audio?.playLamp?.(); }
    return;
  }
  if(beat==='KNEEL') { audio?.cue?.('KNEE'); return audio?.playLamp?.(); }
  if(beat==='REST') return audio?.cue?.('BREATH');
  if(beat==='RELEASE') return audio?.cue?.(move==='wings'?'SWISH':move==='cannons'?'FIRE':'DROP');
  if(beat==='LAND' && move==='shield' && part===4) audio?.cue?.('LOW');
  if(beat==='WARN' && move==='cannons') return audio?.cue?.('CHARGE');
  if(beat==='WARN' && move==='snuff') return audio?.cue?.('ARM');
  if(beat==='LAND' && move==='wings') return audio?.cue?.(part?'RIGHT':'LEFT');
  if(beat==='LAND' && move==='cannons') return audio?.cue?.('GUST');
  if(beat==='LAND' && move==='snuff') return audio?.cue?.('STOMP');
  if(!['BLOCK','WARN','LAND'].includes(beat)) return audio?.cue?.(beat);
  if(beat==='BLOCK') { audio?.cue?.('CLINK'); return audio?.play('block'); }

  if(move==='goodnight') {
    if(beat==='LAND') audio?.play('hit');
    return;
  }
  if(!voices[move]) return;
  const [start,archetype,element,finish]=voices[move];
  const options={archetype,element,pitch:.81};
  if(move==='tide') options.moveId='pb-315';
  if(beat==='WARN') {
    audio?.play(start);
    audio?.playWindup({...options,duration:windup});
  } else if(beat==='LAND') {
    if(finish) audio?.play(finish);
    if(move==='feet'&&part===1) Object.assign(options,{archetype:'GUARD_BREAK_SLAM',ultimate:true});
    audio?.playMove({...options,phase:'hit',step:move==='root'?1:move==='feet'?part:0});
  }
}

export function lampAudioClock(audio,s) {
  const w=s?.warning;
  audio?.setBossWarning?.(w);
  const t=w?.shape==='ALL'?1-s.left/w.windup:null;
  audio?.quiet?.(t===null?null:s.serial,t===null?0:sockets.filter((_,i)=>t>=snuffAt(i)).length);
}
