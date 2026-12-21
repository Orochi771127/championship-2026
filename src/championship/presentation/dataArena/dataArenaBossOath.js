import { bossContains, bossFill, court, rimReach } from '../../modes/dataArena/dataArenaBossFight.js';
import { SHIELD_OATH } from '../../modes/dataArena/dataArenaBossData.js';

const pack='boss-oath', tau=Math.PI*2;
const unit=t=>Math.min(1,Math.max(0,t));
const out=t=>1-(1-unit(t))**3;
const point=(p,a,r)=>({x:p.x+r*Math.cos(a),y:p.y+r*Math.sin(a)});
const cel=f=>(f+.5)/6;
const frame=t=>Math.min(5,Math.floor(unit(t)*6));
export const oathField=SHIELD_OATH.field;
export const knockTimes=[.54,1.11];

// The sim emits a clang at most once per .3 s. Classify every number,
// including the intervening hits of a single rapid attack, at contact.
export function shieldFront(s,b,p) {
  if(s.action==='REST') return false;
  const d=Math.atan2(p.y-b.y,p.x-b.x)-s.face;
  return Math.abs(Math.atan2(Math.sin(d),Math.cos(d)))<=SHIELD_OATH.shield.arc/2;
}

export function oathGesture(s,opening,still) {
  const pose=(pose,phase)=>({pose,phase,angle:s.face});
  if(opening) return pose('idle',0);
  if(s.action==='DOWN') return s.age<.18?pose('hurt',1):s.age<.56?pose('melee',.6):pose('faint',1);
  if(s.action==='PHASE') return pose('hurt',unit(s.age/.24));
  if(s.action==='REST') {
    if(s.kneel) return pose('melee',s.left>.6?.6:.6*unit(s.left/.6));
    // Reach, brace and draw the gauntlet back. Keep the grip until release.
    if(s.move==='slam') return pose('ranged',s.left<.6?.42+.54*(1-s.left/.6):still?.45:[.43,.69,.73,.62][Math.floor(s.age*5)%4]);
    return pose('hurt',1);
  }
  if(s.action==='WALK') {
    const t=s.age/(s.age+s.left);
    return pose('move',[0,1/3,1/3,2/3,2/3,1,1,0][Math.min(7,Math.floor(t*8))]);
  }
  if(s.action==='LAND' && s.move==='rush') return pose('move',Math.min(3,Math.floor(4*s.age/(s.age+s.left)))/3);
  const w=s.warning;
  if(w) {
    const left=w.parts?w.parts[0].at-w.clock:s.left;
    if(left<=0) return pose('melee',.64);
    return pose(s.move==='bash'?'melee':'ranged',left>.55?0:left>.13?.17:.34);
  }
  return pose('melee',.62);
}

export function oathPose(sprite,s,still) {
  const tex=sprite.texture,box=tex.trim??tex.orig;
  sprite.y-=(box.y+box.height-sprite.anchor.y*tex.orig.height)*sprite.scale.y;
  if(s.action==='DOWN') {
    sprite.alpha=1;
    sprite.y+=s.age<.56?36*out(s.age/.24):24;
  } else if(s.kneel) sprite.y+=36*unit(s.left/.6);
  else if(!still && s.action==='REST' && s.move==='slam')
    sprite.x+=Math.round(Math.cos(s.face)*(s.left<.6?-12:6))*3;
}

// All timing comes from the live warning. In particular the seven fissures
// are present before born, and only the struck disc leaves the mask at beat 1.
export function oathFloor(g,s,w) {
  const active=!!s.warning;
  if(w.shape==='ALL') {
    g.poly(w.areas[0]).fill({color:0xf1fbff,alpha:!active && w.age>.37?.5:1});
    return;
  }
  const parts=active?w.parts:null;
  for(const a of w.areas) {
    const later=parts && !parts[0].done && parts[1].areas.includes(a);
    g.poly(a).fill({color:active?(later?0x163671:0x073675):0x1c5175,alpha:active?.72:w.age<.34?.5:.25});
  }
  if(!active) return;
  const t=w.parts?w.clock/w.span:1-s.left/w.windup;
  const due=parts?.find(p=>!p.done);
  const hot=(due?due.at-w.clock:s.left)<=.2;
  for(const a of bossFill(w,unit(t))) g.poly(a).fill({color:hot?0xf7ffff:0x61deff,alpha:hot?1:.5});
}

function traces(g,w,a,start,end,age) {
  // Separate gouges along the frozen strip, masked back to the actual lane.
  for(let j=0,d=start;d<end;d+=105,j++) {
    const p=point(w,a,d);
    g.mat?.stamp(pack,'trench',age<0?1:age<.28?2:age<.45?3:4,p.x,p.y,.5,j%2===0);
  }
}

function crack(g,k,w,age) {
  const [disc,rays]=w.parts;
  const hit=g.state.impact;
  const first=hit?.part===0 && hit.serial===w.serial?hit.age:Infinity;
  const beat=disc.at-w.clock;
  if((age<0 && !disc.done) || first<.42) {
    for(let i=0;i<16;i++) {
      const a=tau*i/16,p=point(w,a,w.radius*(first<.42?.56+.44*out(first/.28):.96));
      const f=first<.42?Math.min(5,2+Math.floor(first*10)):beat<=.2?2:i%2;
      if(first<.42) g.part(pack+'/arc0',cel(f),p.x,p.y,Math.cos(a)<0?-3:3,1,p.y);
      else g.mat?.stamp(pack,'pillar0',f,p.x,p.y+18,1,i%2===0);
    }
  }
  for(let i=0;i<rays.n;i++) {
    const a=rays.aim+tau*i/rays.n, end=rimReach(w,a);
    for(let j=0,d=w.radius;d<end;d+=112,j++) {
      const p=point(w,a,d);
      g.mat?.stamp(pack,'seam'+((i+j)%3),disc.done?3:1,p.x,p.y,1,Math.sin(2*a)>0);
    }
    for(let j=0,d=w.radius*.9;d<end;d+=145,j++) {
      const p=point(w,a,d);
      if(age<0) {
        g.mat?.stamp(pack,'pillar0',age>-.2?2:1,p.x,p.y+42,disc.done?1:.5,j%2===0);
        continue;
      }
      const u=age-.22*d/end;
      if(u<0 || u>=.44) continue;
      const f=u<.07?1:u<.23?2:u<.30?3:u<.38?4:5;
      const key='pillar'+(j%3===0?1:j%3===1?2:0);
      g.mat?.stamp(pack,'pillar0',f,p.x,p.y+35);
      if(j<3) g.stand(pack+'/'+key,cel(f),p.x,p.y,Math.cos(a)<0?-3:3,1,p.y);
      else g.mat?.stamp(pack,'pillar0',f,p.x,p.y+36);
    }
  }
}

function bash(g,k,w,age) {
  for(let i=0;i<10;i++) {
    const a=w.aim+w.arc*((i+.5)/10-.5);
    const u=age+.13-i*.009;
    const p=point(w,a,w.radius*(age<0?.93:.42+.56*out(u/.17)));
    if(age<0) g.mat?.stamp(pack,'arc0',age>-.2?2:1,p.x,p.y+33,1,Math.cos(a)<0);
    else if(u>=0 && u<.49) g.stand(pack+'/arc'+(p.y<w.y?0:1),cel(frame((u+.08)/.57)),p.x,p.y,Math.cos(a)<0?-3:3,1,p.y);
  }
}

function rush(g,k,w,age) {
  const end=Math.min(w.length,rimReach(w,w.aim));
  traces(g,w,w.aim,90,end,age);
  if(age<0) return;
  const p=point(g.body,w.aim,155);
  const f=age<.27?2:Math.min(5,3+Math.floor((age-.27)*9));
  g.stand(pack+'/plow',cel(f),p.x,p.y+56,Math.cos(w.aim)<0?-3:3,1,p.y+12);
  for(let i=0;i<9;i++) {
    const u=age+.08-i*.009;
    if(u<0 || u>.35) continue;
    const q=point(w,w.aim,end*(i+1)/10);
    g.mat?.stamp(pack,'arc0',frame(u/.35),q.x,q.y+48,1,i%2===0);
  }
}

function wall(g,k,w,age) {
  // Recover each surviving lane from the clipped polygon. No shield is
  // instantiated in the omitted slot, even at the edge of the court.
  const dx=Math.cos(w.aim),dy=Math.sin(w.aim);
  for(const poly of w.areas) {
    let end=0,side=0;
    for(const p of poly) {
      const x=p.x-w.x,y=p.y-w.y;
      side+=(y*dx-x*dy)/poly.length;
      end=Math.max(end,x*dx+y*dy);
    }
    const lane=Math.round(side/w.width)*w.width;
    const base={x:w.x-dy*lane,y:w.y+dx*lane};
    const t=age<0?unit(1+age/w.windup):1;
    // The advancing shields cross the strike plane on the damaging beat.
    const plane=Math.min(end,Math.max(105,g.contactDepth));
    const distance=age<0 ? 35+out(t)*70+(plane-105)*unit(1+age/.24)**3
      : plane+(end-plane)*out(age/.32);
    const p=point(base,w.aim,distance);
    const f=age<0?(t<.28?1:2):age<.3?2:Math.min(5,3+Math.floor((age-.3)*9));
    for(let d=100;d<end;d+=188) {
      const q=point(base,w.aim,d);
      g.mat?.stamp(pack,'pillar0',age<0?1:f,q.x,q.y+49,.5);
    }
    if(bossContains(w,p)) g.stand(pack+'/iceGuard',cel(f),p.x,p.y+40,3,1,p.y);
  }
}

export const oathKit={packs:[pack,'boss-common']};
export const oathMoves={CRACK:{draw:crack},ARC:{draw:bash},RUSH:{draw:rush},WALL:{draw:wall}};

// No square tiles: a white ice sheet, broken from underneath in successive
// bands. All floor stamps, even the near crowns, use the same clipped mask.
export function whiteout(g,w,age,t) {
  const {x,y,rx,ry}=court;
  const width=rx*w.reach, height=ry*w.reach;
  const stamp=g.mat?.stamp;
  for(let i=0;i<45;i++) {
    const a=i*2.4,r=Math.sqrt((i+.5)/45);
    // Cel zero is still solid ice across all four edges of the source tile.
    stamp?.(pack,'seam'+(i%3),t<r*.86?1:3,x+width*r*Math.cos(a),y+height*r*Math.sin(a),.5,i%2===0);
    const f=age<0?(t<r*.86?1:2):Math.min(5,2+Math.floor(age*7));
    stamp?.(pack,i%3?'pillar0':'arc0',f,x+width*r*Math.cos(a),y+height*r*Math.sin(a),.5,i%2===0);
  }
  for(let i=0;i<50;i++) {
    const a=tau*i/50,dx=x+width*Math.cos(a),dy=y+height*Math.sin(a);
    const f=age<0?(t>.91?3:2):Math.min(5,2+Math.floor(age*7));
    stamp?.(pack,i%3?'arc0':'pillar1',f,dx,dy+21,1,dx<x);
  }
  if(age<-.1 || age>=.6) return;
  for(let j=-3;j<=4;j++) for(let i=-1;i<=1;i++) {
    const lag=.036*(Math.abs(j)+Math.abs(i));
    const u=age-lag;
    if(u<-.1) continue;
    const f=u<0?(u<-.05?0:1):age<.29?2:age<.39?3:age<.49?4:5;
    const drift=g.still?0:(1-out((u+.1)/.26))*67;
    g.wall(pack,'wall'+((j+i+6)%3),f,
      x+width*i*.65+(j%2)*46,y+height*j*.24+drift+85,i<0);
  }
}

export function iceWeather(g,s,time) {
  if(s.phase<2 || s.action==='DOWN' || (s.warning??s.impact)?.shape==='ALL') return;
  const night=s.phase===3;
  const clock=g.still?0:time;
  for(let i=0;i<12;i++) {
    const a=i*2.4, r=.53+(i*7%11)*.029;
    const x=court.x+court.rx*r*Math.cos(a),y=court.y+court.ry*r*Math.sin(a);
    g.mat?.stamp(pack,'seam'+(i%3),night?3:1,x,y,night?1:.5,i%2===0);
  }
  for(let i=0;i<4;i++) {
    const a=i*1.87+.35;
    const drift=g.still?1:out(s.action==='PHASE'?s.age/.82:1);
    const x=court.x+court.rx*(.98+.09*drift)*Math.cos(a);
    const y=court.y+court.ry*(.98+.10*drift)*Math.sin(a);
    g.mat?.stamp(pack,'pillar0',1,x,y,.5,i%2===0);
  }
  if(!g.still) for(let i=0;i<(night?52:12);i++) {
    const u=(i*.618+clock*(.18+i%3*.04))%1;
    g.mat?.stamp(pack,'parry',i%5?5:0,(i*359)%2368-81*u+18*Math.cos(6*u+i),1536*u,.5);
  }
}

// AW22's own arm is raised just behind the shield. Use the locked octant
// during recovery, never track the player while their back attack lands.
export function oathShield(g,b,time,opening,hit,block) {
  const s=g.state, a=s.face??s.warning?.aim??s.impact?.aim??Math.PI/2;
  const dir=Math.round(a*8/tau);
  const angle=dir*tau/8,dx=Math.cos(angle),dy=Math.sin(angle);
  const sign=dx<-.1?-3:3;
  const down=s.action==='DOWN',rest=s.action==='REST';
  if(down && s.age>2.05) return;
  const w=s.warning??s.impact;
  let x=b.x+dx*156, y=b.y+dy*142, z=dy<-.1?b.y-1:b.y+2;
  let clip='held', phase=0, rotation=0;
  // Keep the pointed guard over the forearm. Shift to the open hand as
  // the shield is driven in and leave its tip fixed for the whole pull.
  const anchored=s.move==='slam' && (rest || s.action==='LAND' || s.warning?.parts?.[0].done);
  if(anchored) {
    if(dy<-.1) {
      x=b.x+(Math.abs(dx)<.1?126:Math.sign(dx)*159);
      y=b.y-39;
    } else {
      x-=dy*75;
      y+=33;
    }
  } else if(!down && !rest) y-=36;
  if(down || rest && s.move!=='slam') {
    const t=down?s.age/.6:s.age;
    const fall=out(t/.47);
    x+=sign*32*fall;
    y=b.y+30-48*(1-fall);
    if(t>=.42 && (down || s.left>.24)) {
      rotation=sign>0?Math.PI/2:-Math.PI/2;
      x-=Math.sign(sign)*97;
      z=b.y-1;
    }
    if(t>.35 && t<.67) g.part(pack+'/plow',(t-.35)/.32,x,y,sign);
  } else if(s.action==='PHASE') {
    clip='handFracture';
    phase=unit(s.age/.63);
  } else if(rest) {
    if(s.left>.6) {
      clip='handPlanted';
      phase=g.still?0:(s.age*2)%1;
    } else {
      clip='handLoose';
      phase=1-s.left/.6;
      g.part(pack+'/backHit',phase,x,y-21,sign,1,z+1);
    }
  } else if(opening) {
    for(const beat of knockTimes) {
      const u=time-beat;
      if(u>=-.24 && u<.27) {
        if(!g.still && u<0) y-=60*Math.sin(-u*Math.PI/.24);
        if(u>=0) g.part(pack+'/plow',u/.27,x,y,sign,1,z+1);
      }
    }
  } else if(s.action==='WALK') {
    const t=s.age/(s.age+s.left);
    g.part(pack+'/arc0',cel(frame((2*t+.24)%1)),x-42*dx,y+9,-sign,.5);
  } else if(w && (w.shape==='CRACK'||w.shape==='ALL')) {
    const left=s.warning?(w.parts?w.parts[0].at-w.clock:s.left):-w.age;
    const raised=unit((.74-left)/.37)*unit(left/.15);
    if(left>0) {
      y-=raised*(g.still?69:223);
      x-=raised*(dx*58+dy*107);
    } else {
      clip='handSlam';
      const age=w.parts && !s.warning?1:-left;
      phase=cel(age<.11?2:age<.25?3:4);
    }
  } else if(w?.shape==='ARC') {
    const t=s.warning?-s.left:w.age;
    if(t>=-.17 && t<.29) {
      const swing=a+w.arc*(out((t+.17)/.38)-.5);
      const p=point(b,swing,188);
      x=p.x;y=p.y-95;
      clip='sweep'+['E','SE','S','SW','W','NW','N','NE'][(dir+8)%8].replace('W','E');
      phase=cel(t<-.07?0:t<0?1:t<.14?2:3);
    }
  }
  // A nearby partner must stay readable. Sort the prop behind them
  // instead of fading the only cue that tells the player where to aim.
  if(Math.abs(g.player.x-x)<165 && Math.abs(g.player.y-y)<210) z=Math.min(z,g.player.y-1);
  g.part(pack+'/'+clip,phase,x,y,sign,1,z,rotation);
  if(down) return;
  if(block && time-block.time<.28) {
    const p=point(b,block.angle,162);
    g.part(pack+'/parry',cel(2+Math.min(3,Math.floor((time-block.time)*15))),x+(p.x-x)*.35,y-117,sign,1,3001);
  }
  if(hit && !hit.front && time-hit.time<.29) {
    const p=point(b,hit.angle,99);
    g.part(pack+'/backHit',cel(2+Math.min(3,Math.floor((time-hit.time)*14))),p.x,p.y-115,sign,1,3001);
  }
}

const voices={
  slam:['block','GUARD_BREAK_SLAM','metal','slam'],
  bash:['claw','MULTI_DASH','metal','freezeSnap'],
  rush:['dash','UTURN_STRIKE','ice','surge'],
  wall:['frost','GROUND_SPIKES','ice','crack'],
  whiteout:['freezeSnap','SHOCKWAVE_RING','ice','shatter']
};
export function oathSound(audio,event) {
  const {beat,move,part}=event;
  if(beat==='BLOCK') return audio?.play('block');
  if(beat==='PHASE') return audio?.play('shatter');
  if(beat==='STEP') return audio?.play('hit');
  if(beat==='KNEEL' || beat==='REST') return audio?.play(move==='slam'?'crack':'slam');
  const voice=voices[move];
  if(!voice) return;
  const [start,archetype,element,finish]=voice;
  const sweep=move==='whiteout';
  if(beat==='WARN') {
    audio?.play(start);
    audio?.playWindup({archetype,element,duration:event.windup,fieldSweep:sweep});
  } else if(beat==='LAND') {
    if(move==='slam' && part===1) return audio?.play('shatter');
    audio?.play(finish);
    audio?.playMove({archetype,element,phase:'hit',ultimate:sweep,fieldSweep:sweep});
  }
}
