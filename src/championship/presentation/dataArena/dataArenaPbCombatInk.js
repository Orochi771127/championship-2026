import { drawTaperedPixelRibbon } from './dataArenaPbVfxPrimitives.js';

const PACK = 'motion-ink';
const clamp = (n) => Math.max(0, Math.min(1,n));
export function ink(g,name,t,x,y,tint,scale=1,rotation=0,alpha=1,layer='top') {
  return g.part?.(PACK,name,clamp(t),x,y,{tint,scale,rotation,alpha:clamp(alpha),layer}) ?? false;
}

export function bindTarget(g,target,age,binding) {
  const foot=target.footY, x=target.x;
  const height=target.airZ ?? 0;
  const cy=foot-height-28;
  const tight=clamp(age/.17);
  if(!ink(g,'bind-back',tight,x,cy-9,0x9f8aff,1.32,0,.94,'under'))return false;
  ink(g,'bind-front',tight,x,cy-9,0xdab2ff,1.32);
  ink(g,'bind-back',tight,x,cy+11,0xb092ff,.93,0,.89,'under');
  ink(g,'bind-front',tight,x,cy+11,0xf2ccff,.93);
  ink(g,'rise-stones',clamp(age/.3),x,foot-height*.37,0xffffff,1.18,0,1,'under');
  if(binding && height>5)g.under.ellipse(x,foot+1,17+height*.05,5).fill({color:0x342944,alpha:.32});
  return true;
}

// Used by the character preview and the arena release handler. Capture a socket once;
// sound propagates from the strike and does not slide along with a moving actor.
export function signatureStyle(speciesId,moveId) {
  if(speciesId==='species-156' && ['pb-074','pb-307','pb-321'].includes(moveId))return 'staff';
  if(['species-139','species-211','species-229'].includes(speciesId) &&
     ['pb-074','pb-248','pb-281','pb-019','pb-321'].includes(moveId))return speciesId==='species-211'?'speakers':'wrist';
  return null;
}

export function characterAccent(live,style,follow,x,y,angle) {
  if(!style)return;
  const c=Math.cos(angle),s=Math.sin(angle);
  const at=follow?.() ?? {x,y};
  const cx=at.waistX ?? at.x,cy=at.waistY ?? at.y;
  const sx=cx+c*(style==='speakers'?6:19);
  const sy=cy+s*12-(style==='speakers'?15:2);
  if(style==='staff'){
    live(.27,(h,t,dt,g)=>{
      ink(g,'staff-sweep',t,sx+c*9,sy,0xbcd990,1.25,angle,.98-t*.58);
      if(t>.34)ink(g,'hit-spark',(t-.34)/.66,sx+c*28,sy+s*17,0xe7ef98,.58,angle,1-t);
    });
    return;
  }
  live(.63,(h,t,dt,g)=>{
    for(let i=0;i<3;i++){
      const p=(h.age-i*.085)/.45;
      if(p<0||p>1)continue;
      const range=(style==='speakers'?112:91)*p;
      const px=sx+c*range, py=sy+s*range;
      const fade=clamp((1-p)*4);
      const width=.83+p*1.10;
      if(style==='speakers'){
        // Independent shoulders merge into one wavefront downrange.
        const offset=10*(1-p);
        ink(g,'sound-front',p,px-s*offset,py+c*offset*.60,0xb578ff,width,angle,fade*.94);
        ink(g,'sound-front',p,px+s*offset-c*3,py-c*offset*.60,0xe5b6ff,width*.79,angle,fade*.86);
      }else{
        ink(g,'sound-front',p,px,py,i===1?0xedb8ff:0xc48aff,width,angle,fade);
      }
    }
  });
}

export function slamInk(live,x,y,follow) {
  live(.43,(h,t,dt,g)=>{
    // Both components begin on the simulation's TK_SLAM_HIT event.
    ink(g,'slam-dust',t,x,y+1,0xffffff,1.55,0,1-t*t,'under');
    if(t<.44) {
      const at = follow?.() ?? {x,y:y-3};
      ink(g,'hit-spark',t/.44,at.x,at.y,0xe2baff,1.47,0,1-t/.44);
    }
  });
}

// PB Normal-family sprite recipes. All positions and contact phases come from the arena.
export function createNormalEffects(live) {
  const tau = Math.PI * 2;
  const put = (g,clip,t,x,y,scale,rotation=0,alpha=1,layer='top',tint=0xffffff) =>
    g.part('normal-ink',clip,clamp(t),x,y,{scale,rotation,alpha:clamp(alpha),layer,tint});
  function attach(life,args,paint) {
    live(life,(slot,t,dt,g)=>{
      const p=args.follow?args.follow():args;
      if (!p) {slot.age=slot.life;return;}
      paint(g,t,p.waistX??p.x,p.waistY??p.y,p.angle??args.angle??0,slot.age,p);
    });
  }
  function charge(clip,size,tint) {
    return args=>attach(args.windup,args,(g,t,x,y,a)=>{
      const r=13+6*t;
      put(g,clip,t,x+Math.cos(a)*r,y+Math.sin(a)*r,size*(.37+.38*t),a,.73+.27*t,'top',tint);
    });
  }
  function contact(args,mark,size,tint,heavy=false) {
    const p=args.follow?.(), x=p?.x??args.x, y=p?.y??args.y, a=args.angle??0;
    live(heavy?.32:.19,(slot,t,dt,g)=>{
      const dx=Math.cos(a),dy=Math.sin(a), fade=1-t*t, s=size*(heavy?1.20:1);
      put(g,'hit',t,x,y,.83*s,a,fade);
      put(g,mark,t,x+dx*(3+11*t),y+dy*(3+11*t),s,a,fade,'top',tint);
      if (heavy) {
        for (const side of [-1,1]) {
          const advance=19+31*t, span=side*(9+18*t);
          put(g,'chip',t,x+dx*advance-dy*span,y+dy*advance+dx*span,.48*s,side*(.4+t),fade);
        }
      }
    });
  }
  function melee(edge,mark,size,tint,style) {
    return {
      cast:charge(edge,size,tint),
      release(args) {
        attach(style==='flurry'?.21:.28,args,(g,t,x,y,a,age,p)=>{
          const gap=12+7*t;
          put(g,style==='spin'?'rotor':'speed-wake',t,x-Math.cos(a)*gap,y-Math.sin(a)*gap,.65+.27*size,a,1-t*t);
          if (style==='heavy') put(g,'speed-skid',t,x,p.footY??y+18,.88,a,1-t,'under');
        });
      },
      hit(args) {
        const heavy=style==='heavy'||(style==='flurry'&&args.final);
        const which=style==='flurry'&&!args.final ? (mark==='jab'&&args.hitIndex%2?'cross':mark) : mark;
        contact(args,which,style==='flurry'&&!args.final?size*.72:size,tint,heavy);
      }
    };
  }
  function missile(head,trail,mark,size,tint,rotate=true) {
    return {
      cast:charge(head,size,tint),
      projectile(args) {
        attach(args.life,args,(g,t,x,y,a,age)=>{
          const phase=age*4%1,dx=Math.cos(a),dy=Math.sin(a);
          put(g,trail,phase,x-dx*(17*size),y-dy*(17*size),size*.70,a,.82,'top',tint);
          put(g,head,phase,x,y,size,rotate?a:0,1,'top',tint);
        });
      },
      hit(args) { contact(args,mark,size,tint); }
    };
  }
  // The eight-frame band is centred on its horizontal axis; lay it between live actor anchors.
  function bandBetween(g, x1, y1, x2, y2, tint, thickness, alpha) {
    const dx = x2-x1, dy = y2-y1, length = Math.hypot(dx, dy);
    if (length < 1) return;
    g.part('normal-ink', 'band', 0.5, (x1+x2)/2, (y1+y2)/2, {
      scaleX:length/64, scaleY:thickness, rotation:Math.atan2(dy,dx), alpha, tint, layer:'top'
    });
  }
  function breathGlyph(g,x,y,size,alpha) {
    const edge=size*.55, tint=0xeac8ff;
    bandBetween(g,x-edge,y-edge,x+edge,y-edge,tint,.35,alpha);
    bandBetween(g,x+edge,y-edge,x-edge,y+edge,tint,.35,alpha);
    bandBetween(g,x-edge,y+edge,x+edge,y+edge,tint,.35,alpha);
  }
  function triad(g,x,y,angle,radius,t) {
    const colors=[0xff9055,0x92dcff,0xffde66];
    const points=colors.map((color,i)=>{
      const a=angle+i*tau/3;
      return {x:x+radius*Math.cos(a),y:y+radius*Math.sin(a),color};
    });
    for (let i=0;i<3;i++) {
      const p=points[i], next=points[(i+1)%3];
      bandBetween(g,p.x,p.y,next.x,next.y,p.color,.34,.92);
    }
    for (const p of points) put(g,'star',t,p.x,p.y,.86,angle,1,'top',p.color);
  }
  function aura(icon,accent,size,tint,formation) {
    return {
      cast:charge(icon,size,tint),
      bloom({x,y}) {
        const ring=formation==='orbit',split=formation==='split',lift=formation==='rise';
        live(ring?.68:.53,(slot,t,dt,g)=>{
          const bodyY=y-26, fade=1-t*t, beat=Math.sin(Math.PI*t);
          const count=split?2:ring?5:3;
          for(let i=0;i<count;i++) {
            const a=tau*i/count+(ring?2.4*t:-Math.PI/2);
            const reach=split?9+31*t:ring?32+18*beat:28-17*t;
            put(g,accent,(t+i*.16)%1,x+Math.cos(a)*reach,bodyY+Math.sin(a)*reach*.56-(lift?24*t:0),
              size*(split?.67:ring?.62:.40),a+.35*t,fade,'top',tint);
          }
          put(g,icon,t,x,bodyY-(lift?23*t:7*beat),size*(.79+.38*beat),0,fade,'top',tint);
        });
      }
    };
  }
  function field(icon,accent,tint) {
    return {
      cast:charge(icon,1,tint),
      placed({x,y,radius,delay}) {
        live(delay,(s,t,dt,g)=>{
          for(let i=0;i<6;i++) {
            const a=tau*i/6+t*.8,r=radius*(.64+.15*t);
            const px=x+Math.cos(a)*r, py=y+Math.sin(a)*r*.68;
            put(g,accent,(t+i*.11)%1,px,py,.79,a,.97,'under',0xffffff);
          }
          put(g,icon,t,x,y-19-7*Math.sin(t*Math.PI),.93,0,.9,'top',tint);
        });
      },
      burst(args) {
        live(.4,(s,t,dt,g)=>{
          put(g,'rim',t,args.x,args.y,1.7+.85*t,0,1-t,'under');
          put(g,'hit',t,args.x,args.y-17,1.44-.36*t,0,1-t*t);
          put(g,'sound',t,args.x,args.y-17,1.20+.45*t,-Math.PI/2,1-t*t);
          for(let i=0;i<6;i++) {
            const a=i*tau/6,r=22+39*t;
            put(g,icon,(t+i*.1)%1,args.x+Math.cos(a)*r,args.y-16+Math.sin(a)*r*.60,1.00-.25*t,0,1-t*t,'top');
          }
        });
      }
    };
  }
  function detonate(mark,size,tint) {
    return {
      cast:charge(mark,size,tint),
      burst({x,y,radius}) {
        live(.54,(slot,t,dt,g)=>{
          const reach=Math.min(144,radius)*(.50+.50*Math.min(1,3.6*t)), fade=1-t*t;
          // The simulation applies the area immediately. Give its leading edge a silhouette on that frame.
          put(g,'hit',Math.min(1,t+.10),x,y-20,size*(2.15-.64*t),0,fade);
          put(g,'burst',Math.min(1,t+.12),x,y-19,size*(1.55+.53*t),0,fade,'top',tint);
          if (t<.42) {
            for(let i=0;i<6;i++) {
              const a=tau*(i+.32)/6, r=reach*(.58+.14*t);
              put(g,'speed-breaker',.24+t,x+Math.cos(a)*r,y-17+Math.sin(a)*r*.68,
                size*.83,a,1-t/.42);
            }
          }
          for(let i=0;i<8;i++) {
            const a=tau*i/8;
            const px=x+Math.cos(a)*reach, py=y-16+Math.sin(a)*reach*.70;
            put(g,mark,Math.min(1,t+.12),px,py,size*.87,a,fade,'top',tint);
            if (t<.36) put(g,'star',t,px,py,size*(.61-.64*t),a,1-t/.36);
          }
          put(g,'rim',t,x,y,size*(1+1.4*t),0,fade,'under');
        });
      }
    };
  }
  function cannon(head,tint) {
    const effect=missile(head,'band','burst',1.16,tint);
    effect.beam=({followStart,followEnd,durationSec})=>{
      live(durationSec,(slot,t,dt,g)=>{
        const end=followEnd(), start=end&&followStart(end);
        if (!start||!end) {slot.age=slot.life;return;}
        const dx=end.x-start.x,dy=end.y-start.y,length=Math.hypot(dx,dy),angle=Math.atan2(dy,dx);
        const n=Math.min(18,Math.max(1,Math.ceil(length/43)));
        for(let i=0;i<n;i++){
          const u=(i+.5)/n;
          const x=start.x+dx*u,y=start.y+dy*u,scale=Math.max(.69,length/n/57),phase=(slot.age*6+i*.19)%1;
          if (head==='rotor') {
            g.part('normal-ink','band',phase,x,y,{scale:scale*1.04,crossScale:2.8,
              rotation:angle,alpha:.87,layer:'top',tint:0xb6eaff});
            g.part('normal-ink','band',(phase+.35)%1,x,y,{scale:scale*1.02,crossScale:1.15,
              rotation:angle,alpha:1,layer:'top',tint:0xffffff});
          } else {
            g.part('normal-ink','band',phase,x,y,{scale:scale*1.04,crossScale:2.65,
              rotation:angle,alpha:1,layer:'top',tint:0xffbdcc});
            // Ivory pulses stay inside the conduit and run from muzzle to gear.
            const runner=(slot.age*5)%1;
            const uPulse=(i+runner)/n;
            g.part('normal-ink','band',(phase+.48)%1,start.x+dx*uPulse,start.y+dy*uPulse,
              {scale:scale*.86,crossScale:1.28,rotation:angle,alpha:1,layer:'top',tint:0xfff4df});
          }
        }
        put(g,head,(slot.age*5)%1,end.x,end.y,head==='gear'?1.28:1,angle,1,'top',tint);
      });
      return true;
    };
    return effect;
  }
  const gold=0xffe6ad,blue=0xaee4ff,rose=0xffb4bf,mint=0xb4f5dd,lilac=0xe1c6ff,white=0xffffff;
  return {
    'pb-018':{
      cast:charge('drum',1.12,gold),
      release(args) {
        attach(1.05,args,(g,t,x,y,a,age,p)=>{
          const beat=Math.min(5,Math.floor(age/.175)),u=clamp((age-beat*.175)/.175);
          put(g,'drum',u,x,y+5,1.03+.17*(1-u),0,clamp((1-t)*8));
          put(g,'rim',u,x,p.footY??y+23,.65+.45*u+.044*beat,0,1-u,'under',gold);
          for (const side of [-1,1]) {
            put(g,'pulse',u,x+side*(13+11*u),y-4-beat*1.2,.48+.045*beat,
              side*.45,1-u,'top',gold);
          }
        });
      }
    },
    'pb-024':melee('shell','sonic-impact',1.15,gold,'heavy'),
    'pb-026':{
      ...missile('sonic-head','pulse','sonic-pressure-wave',1.25,lilac),
      hit(args) {
        contact(args,'sonic-pressure-wave',1.54,lilac);
        // One expanding pressure front, centred on the original impact.
        live(.29,(slot,t,dt,g)=>put(g,'pulse',t,args.x,args.y,1.3+1.9*t,args.angle,1-t*t,'top',lilac));
      },
      projectile(args) {
        const pts=[];
        attach(args.life,args,(g,t,x,y,a,age)=>{
          pts.push([x,y]); if(pts.length>7) pts.shift();
          drawTaperedPixelRibbon({g,pts,mainColor:0xc79eff,coreColor:0xf8f0ff,deepColor:0x583692,headWidth:16,alpha:.86,sparkle:false,clock:age});
          const dx=Math.cos(a),dy=Math.sin(a),phase=age*4%1;
          put(g,'pulse',phase,x-dx*39,y-dy*39,.85,a,.84);
          put(g,'sonic-head',(phase+.40)%1,x-dx*19,y-dy*19,.89,a,.73);
          put(g,'sonic-head',phase,x,y,1.23,a,1);
        });
      }
    },
    'pb-045':melee('claw','claw',1.20,white,'cut'),
    'pb-046':{
      ...melee('jab','sonic-impact',1.12,blue,'heavy'),
      lift(args) { live(.23,(s,t,dt,g)=>put(g,'claw',t,args.x,args.y-22-16*t,1.05,-Math.PI/2,1-t)); },
      hit() {},
      slam(args) { contact({...args,y:args.y-14},'sonic-impact',1.19,blue,true); }
    },
    'pb-048':melee('arc','arc',1.06,mint,'cut'),
    'pb-056':melee('jab','star',1.12,gold,'punch'),
    'pb-058':aura('gust','speed-wake',.95,blue,'split'),
    'pb-059':melee('speed-breaker','speed-breaker',1.24,rose,'heavy'),
    'pb-079':{
      cast:charge('egg',1.12,gold),
      projectile(args) {
        const trail=[];
        attach(args.life,args,(g,t,x,y,a,age,p)=>{
          // Keep the authored early apex, spin and world-space ground projection.
          const arc=Math.sin(Math.PI*Math.pow(t,.74)), highY=y-148*arc;
          const shadowScale=1-.36*Math.sin(Math.PI*t);
          put(g,'egg-shadow',t,x,(p.footY??y+22)+2,.86*shadowScale,0,.66,'under');
          const last=trail[trail.length-1];
          if (!last || Math.hypot(x-last.x,highY-last.y)>=24) {
            if (trail.length===4) trail.shift();
            trail.push({x,y:highY,born:age});
          }
          for (const dot of trail) {
            const opacity=1-(age-dot.born)/.34;
            if (opacity>0) put(g,'bubble',t,dot.x,dot.y,.21,0,.75*opacity,'top',0xa3a3a3);
          }
          put(g,'egg',t,x,highY,1.03,age*10);
        });
      },
      hit(args) {
        contact(args,'burst',1.48,gold,true);
        const floor=args.groundY??args.y+22;
        live(.57,(slot,t,dt,g)=>{
          put(g,'rim',t,args.x,floor,1.05+.65*t,0,1-t,'under',gold);
          for(let i=0;i<3;i++) {
            const sign=i%2?-1:1;
            put(g,'chip',t,args.x+sign*(11+18*i)*t,floor-9-19*Math.sin(Math.PI*t),.48,sign*(1+t),1-t*t,'top',gold);
          }
        });
      }
    },
    'pb-081':field('note','target',gold),
    'pb-082':melee('horn','horn',.95,rose,'thrust'),
    'pb-085':detonate('sonic-pressure-wave',1.22,gold),
    'pb-087':melee('speed-wake','speed-tap',1.01,blue,'flurry'),
    'pb-088':melee('jab','cross',1.21,rose,'heavy'),
    'pb-089':melee('cross','speed-tap',1.05,gold,'punch'),
    'pb-090':melee('arc','claw',.86,blue,'cut'),
    'pb-108':aura('target','star',1.02,gold,'in'),
    'pb-110': {
      cast: charge('star', 1.05, rose),
      bloom({ x, y, caster, foe }) {
        live(1.48, (slot, t, dt, g) => {
          const hand = caster?.() ?? {x, y:y-26};
          const other = foe?.();
          const fade = Math.min(1, (1-t)*9);
          put(g,'star',t,hand.x,hand.y-42,1.1,0,fade);
          if (!other || slot.age < 0.42) return;
          const dx=hand.x-other.x, dy=hand.y-other.y, span=Math.hypot(dx,dy);
          if (span < 32) return;
          const count=Math.max(2, Math.min(10, Math.floor(span/29)));
          const head=(slot.age-0.42)/0.65*(count-1);
          const angle=Math.atan2(dy,dx);
          for (let i=0;i<count && i<=head;i++) {
            const u=(i+0.6)/(count+0.2), bright=Math.max(0,1-Math.abs(head-i)*0.5);
            const mx=other.x+dx*u, my=other.y+dy*u;
            put(g,'sound',0.32,mx,my,0.60+0.32*bright,angle,fade*(0.76+0.24*bright),'top',0xffe897);
            if (i===Math.min(count-1,Math.floor(head)))
              put(g,'target',0.38,mx,my,0.50,0,fade,'top',0xffda72);
          }
        });
      }
    },
    'pb-116':melee('horn','horn',.93,gold,'flurry'),
    'pb-121':{
      ...melee('gear','speed-breaker',1.52,blue,'heavy'),
      cast(args) {
        attach(args.windup,args,(g,t,x,y,a,age)=>{
          for(let j=0;j<3;j++) {
            const turn=j*Math.PI/3+age*2.8;
            put(g,'arc',(t+j*.19)%1,x+Math.cos(turn)*8,y+Math.sin(turn)*7,
              1.2+.4*t,turn,.87);
          }
          put(g,'star',t,x,y,.43+.26*t,age*4);
        });
      },
      release(args) {
        const trail=[];
        live(1.05,(slot,t,dt,g)=>{
          const p=args.follow?.();
          if (p) {
            const x=p.x,y=p.y+6,prev=trail[trail.length-1];
            if (!prev||Math.hypot(prev.x-x,prev.y-y)>15) {
              if(trail.length===6)trail.shift();
              trail.push({x,y,born:slot.age});
            }
          }
          for(const point of trail) {
            const u=(slot.age-point.born)/.33;
            if(u<1) put(g,'star',u,point.x,point.y,.64-.35*u,0,.87*(1-u*u),'top',0xffd5ab);
          }
          if (p) put(g,'rotor',(slot.age*6)%1,p.x,p.y+6,1.27,slot.age*4,.98);
        });
      }
    },
    'pb-128':melee('shell','speed-tap',1.07,gold,'thrust'),
    'pb-136':melee('horn','horn',1.31,blue,'thrust'),
    'pb-140':cannon('rotor',blue),
    'pb-141':missile('sound','gust','pulse',1.08,gold),
    'pb-166': {
      cast: charge('gear', 1.17, blue),
      bloom({caster, foe}) {
        live(3.15,(slot,t,dt,g)=>{
          const at=caster?.(), mark=foe?.(), age=slot.age;
          if (!mark) return;
          if (at && age<0.78) {
            const reach=clamp((age-0.06)/0.22);
            bandBetween(g,at.x,at.y,at.x+(mark.x-at.x)*reach,at.y+(mark.y-at.y)*reach,
              0xff737e,0.45,Math.min(1,(0.78-age)*9));
          }
          if (age>=0.25) put(g,'target',age*2%1,mark.x,mark.y,
            1.55+0.55*(1-clamp((age-0.25)/0.22)),age<0.49?(0.49-age)*3:0,Math.min(1,(1-t)*12),'top',0xffaba1);
        });
      }
    },
    'pb-179':missile('gear','star','chip',1.08,lilac),
    'pb-184':aura('star','rim',1.16,gold,'rise'),
    'pb-195': {
      cast: charge('pulse', 1.05, lilac),
      bloom({caster,foe}) {
        live(1.32,(slot,t,dt,g)=>{
          const a=caster?.(), b=foe?.(); if (!a || !b) return;
          const dx=b.x-a.x, dy=b.y-a.y, length=Math.hypot(dx,dy)||1;
          const opening=clamp(slot.age/0.20), gap=clamp((slot.age-0.90)/0.28);
          const fade=Math.min(1,(1-t)*9);
          for (const side of [-1,1]) {
            let x=a.x,y=a.y;
            for(let i=1;i<=10;i++) {
              const u=i/10*opening, bend=side*Math.sin(Math.PI*u)*Math.min(21,length/7);
              const px=a.x+dx*u-dy/length*bend, py=a.y+dy*u+dx/length*bend;
              if (!gap || Math.abs(u-0.55)>gap*0.53)
                bandBetween(g,x,y,px,py,0xd38bff,0.55,fade);
              x=px;y=py;
            }
            if (opening===1 && !gap) {
              const travel=(slot.age*1.45)%1, u=side>0?travel:1-travel;
              const bend=side*Math.sin(Math.PI*u)*Math.min(21,length/7);
              put(g,'star',t,a.x+dx*u-dy/length*bend,a.y+dy*u+dx/length*bend,0.58,0,1,'top',0xcfffac);
            }
          }
          if (gap>0) for (const end of [a,b]) put(g,'pulse',gap,end.x,end.y-9,1+0.25*gap,0,fade,'top',0xe9b1ff);
        });
      }
    },
    'pb-196':{
      cast:charge('coin',.96,gold),
      projectile({life,follow,angle=0}) {
        let last=null,ended=null;
        live(life+.72,(slot,t,dt,g)=>{
          const at=follow();
          if (at && ended===null) {
            last={x:at.x,y:at.y,footY:at.footY??at.y+18};
            const u=clamp(slot.age/life), loft=Math.sin(Math.PI*u);
            for(let i=-1;i<=1;i++) {
              const spread=i*24*u, phase=(slot.age*4.5+(i+1)*.29)%1;
              put(g,'coin',phase,at.x-Math.sin(angle)*spread,
                at.y+Math.cos(angle)*spread*.6-loft*(40+10*i),i===0?.82:.53);
            }
          } else if (last) {
            if (ended===null) ended=slot.age;
            const fall=clamp((slot.age-ended)/.36), fade=clamp(1-(slot.age-ended-.34)/.36);
            for(let i=-1;i<=1;i++) {
              const drift=i*(9+12*fall);
              put(g,'coin',(.17+.62*fall+i*.12+1)%1,last.x-Math.sin(angle)*drift,
                last.y+(last.footY-last.y)*fall+Math.cos(angle)*drift*.58-11*Math.sin(Math.PI*fall),
                .40,0,fade,fall>.86?'under':'top');
            }
          } else { slot.age=slot.life; }
        });
      },
      hit(args) { contact(args,'coin',.69,gold); }
    },
    'pb-198': {
      cast: charge('note', 1.1, lilac),
      bloom({caster,foe}) {
        live(1.68,(slot,t,dt,g)=>{
          const a=caster?.(), b=foe?.(); if (!a || !b) return;
          for (let i=0;i<6;i++) {
            const u=(slot.age-i*0.145)/0.65;
            if (u<0 || u>1) continue;
            const x=a.x+(b.x-a.x)*u, y=a.y+(b.y-a.y)*u-22*Math.sin(u*Math.PI);
            put(g,'note',u,x,y,0.68+0.28*u,0.10*Math.sin(2*Math.PI*u),1);
          }
        });
      },
      placed({x,y}) {
        // Relay lays a switch-in hazard here; it has no seconds-left counter.
        live(1.45,(slot,t,dt,g)=>{
          if (slot.age<0.64) return;
          const u=(slot.age-0.64)/0.81;
          put(g,'rim',u,x,y,1.2+0.6*u,0,1-u,'under',0xb1dbff);
          put(g,'note',u,x,y-36-11*u,1.25,0,1-u);
        });
      }
    },
    'pb-211':aura('guard','shell',1.24,mint,'in'),
    'pb-218':melee('speed-wake','speed-breaker',1.03,white,'flurry'),
    'pb-220':{
      ...melee('horn','sonic-rattling-stones',1.37,gold,'heavy'),
      release(args) {
        const prints=[];
        live(1.75,(slot,t,dt,g)=>{
          const p=args.follow?.(),a=args.angle??0;
          if (p) {
            const x=p.x, y=(p.footY??p.y+22)+2, prev=prints[prints.length-1];
            if ((!prev||Math.hypot(x-prev.x,y-prev.y)>40) && prints.length<16) {
              prints.push({x,y,side:prints.length%2?1:-1});
            }
            if (slot.age<.29) put(g,'speed-wake',clamp(slot.age/.29),p.waistX??x,p.waistY??p.y,1.13,a,.92);
          }
          for (const mark of prints) put(g,'hoofprint',.5,mark.x-Math.sin(a)*mark.side*5,
            mark.y+Math.cos(a)*mark.side*5,.53,a,clamp((1-t)*3),'under',0xffad90);
        });
      }
    },
    'pb-222':melee('rotor','arc',1.02,mint,'spin'),
    'pb-224':{
      ...missile('rotor','gust','arc',1.22,mint),
      hit(args) {
        contact(args,'arc',1.35,mint);
        // Clear the blade between successive cuts.
        live(.22,(slot,t,dt,g)=>put(g,'rotor',t,args.x,args.y,1.7-.55*t,(args.angle??0)+t*Math.PI,1-t*t,'top',mint));
      }
    },
    'pb-225':aura('pulse','bubble',1.06,mint,'in'),
    'pb-227':{
      ...aura('bubble','star',1.05,blue,'rise'),
      burst:field('bubble','star',blue).burst
    },
    'pb-229':melee('cross','claw',1.21,rose,'punch'),
    'pb-231':{
      ...melee('chip','sonic-rattling-stones',1.12,gold,'heavy'),
      cast({follow,windup,angle=0}) {
        const origin=follow?.();
        if (!origin) return;
        const x=origin.x,y=(origin.footY??origin.y+22)+4;
        live(2.6,(slot,t,dt,g)=>{
          const rise=clamp(slot.age/Math.max(.2,windup)),crumble=clamp((slot.age-1.4)/.6);
          const height=(22+62*rise)*(1-.8*crumble);
          for(let j=-1;j<=1;j++) {
            const colHeight=height*(1-.12*Math.abs(j));
            if (crumble<1) {
              // Build bottom-up at the fixed takeoff point, with the cap just below the rising feet.
              const layers=Math.max(1,Math.ceil(colHeight/16));
              for(let level=0;level<layers;level++) {
                const u=(level+.5)/layers;
                put(g,'pillar-stone',.13*(j+1),x+j*16,y-u*colHeight,.55,0,1,'under');
              }
            }
            if (crumble>0) put(g,'chip',crumble,x+j*(16+9*crumble),y-5,.77,angle+j,1-t,'under');
          }
        });
      }
    },
    'pb-244': {
      cast(args) {
        attach(args.windup+.11,args,(g,phase,x,y,angle,age)=>{
          const t=clamp(age/Math.max(.01,args.windup));
          const radius=57*(1-t)+8;
          for (let i=0;i<6;i++) {
            const a=tau*(i/6+.8*t);
            put(g,'star',t,x+radius*Math.cos(a),y+radius*Math.sin(a),.42+.32*t,a,t);
          }
          if (t>.58) {
            const glow=(t-.58)/.42;
            put(g,'burst',.08,x,y,.4+1.55*glow,0,glow);
            put(g,'hit',.22,x,y,1+2*glow,0,glow);
          }
        });
      },
      burst({x,y,radius}) {
        live(1.28,(slot,t,dt,g)=>{
          const fade=1-t*t;
          const spread=clamp(slot.age/.19);
          put(g,'hit',.24,x,y-20,4+5*spread,0,clamp(1-slot.age/.28));
          put(g,'burst',t,x,y-20,3+radius/29*spread,0,fade);
          for (let i=0;i<8;i++) {
            const a=tau*i/8, reach=radius*(.16+.43*spread);
            put(g,'burst',t,x+Math.cos(a)*reach,y-18+Math.sin(a)*reach,
              2.2+2.5*spread,a,fade,'top',0xffde94);
          }
          for (let i=0;i<16;i++) {
            const a=tau*i/16, reach=radius*(.75+.17*(i%2)+.15*t);
            const px=x+Math.cos(a)*reach, py=y-18+Math.sin(a)*reach;
            put(g,'burst',t,px,py,1.45+.55*t,a,fade,'top',0xffc56d);
            if (t<.24) put(g,'hit',.24,px,py,1.5,a,1-t/.24);
          }
        });
      }
    },
    'pb-250': {
      cast:charge('shell',1.25,gold),
      bloom({x,y}) {
        live(2.2,(slot,t,dt,g)=>{
          const u=clamp(slot.age/.55), fade=clamp((1-t)*5);
          if (slot.age<.20) put(g,'shell',u,x,y-25,1.6+.4*u,0,1-slot.age/.20);
          if (u<1) put(g,'rim',u,x,y,.65+1.8*u,0,1-u,'under');
          for (let i=0;i<9;i++) {
            const a=tau*i/9, r=(33+(i%3)*12)*u;
            const h=(1-u)*24+Math.sin(Math.PI*u)*(27+7*(i%2));
            put(g,'chip',u*.65,x+r*Math.cos(a),y+r*.55*Math.sin(a)-h,.94-.25*u,a+2*u,fade,u<1?'top':'under');
          }
        });
      }
    },
    'pb-254': {
      cast:charge('note',.7,rose),
      bloom({x=0,y=0,angle:aim=0,caster,foe}) {
        // With nobody left standing opposite, the song still goes out ahead of the singer.
        const start=caster?.() ?? {x,y}, target=foe?.() ?? {x:start.x+190*Math.cos(aim),y:start.y+190*Math.sin(aim)};
        const dx=target.x-start.x, dy=target.y-start.y, angle=Math.atan2(dy,dx);
        live(1.75,(slot,t,dt,g)=>{
          for (let i=0;i<6;i++) {
            const u=(slot.age-i*.15)/.94;
            if (u<0 || u>1) continue;
            const side=(i%2?1:-1)*Math.sin(Math.PI*u)*(17+3*i);
            const x=start.x+dx*(.06+.89*u)-Math.sin(angle)*side;
            const y=start.y+dy*(.06+.89*u)+Math.cos(angle)*side-12*Math.sin(Math.PI*u);
            put(g,'note',u,x,y,.74+.24*Math.sin(Math.PI*u),.16*Math.sin(tau*u),clamp((1-u)*7),'top',i%2?0xaedbff:rose);
          }
        });
      }
    },
    'pb-255':{
      ...melee('spiral-shell','sonic-impact',1.43,white,'heavy'),
      cast(args) {
        attach(args.windup,args,(g,t,x,y,a,age)=>{
          put(g,'spiral-shell',(age*5)%1,x,y+2,.93+.43*t,age*14);
        });
      },
      release(args) {
        const trail=[];
        live(1,(slot,t,dt,g)=>{
          const p=args.follow?.();
          if (p) {
            const x=p.x,y=p.y+2,prev=trail[trail.length-1];
            if (!prev||Math.hypot(prev.x-x,prev.y-y)>=18) {
              if (trail.length===4) trail.shift();
              trail.push({x,y,at:slot.age});
            }
          }
          for (const ghost of trail) {
            const age=slot.age-ghost.at;
            if (age<.24) put(g,'spiral-shell',t,ghost.x,ghost.y,.56,slot.age*12,.48*(1-age/.24));
          }
          if (p) put(g,'spiral-shell',(slot.age*5)%1,p.x,p.y+2,1.38,slot.age*16);
        });
      }
    },
    'pb-258': {
      cast: charge('bubble',.8,lilac),
      bloom({x,y}) {
        live(1.55,(slot,t,dt,g)=>{
          const beat=slot.age/.55, phase=beat%1, fade=clamp((1-t)*5);
          put(g,'rim',phase,x,y,.56+.80*phase,0,(1-phase)*fade,'under',rose);
          for (let i=0;i<3;i++)
            put(g,'bubble',phase,x+(i-1)*(12+8*phase),y-14-28*phase,.48,0,(1-phase)*fade,'top',lilac);
        });
      }
    },
    'pb-259': {
      ...melee('jab','dust',1.34,gold,'heavy'),
      hit(args) {
        contact(args,'dust',1.34,gold,true);
        const y=args.groundY??args.y;
        live(.58,(slot,t,dt,g)=>{
          put(g,'rim',t,args.x,y,.64+2*t,0,1-t,'under',gold);
          for(let i=0;i<7;i++) {
            const a=tau*i/7, r=14+62*t;
            put(g,'dust',t,args.x+r*Math.cos(a),y+.5*r*Math.sin(a),.81,a,1-t,'under');
          }
        });
      }
    },
    'pb-260':melee('claw','claw',1.27,rose,'cut'),
    'pb-262':field('bubble','note',lilac),
    'pb-267':missile('arc','sonic-pressure-wave','arc',1.92,white),
    'pb-272':{
      cast(args) {
        attach(args.windup,args,(g,t,x,y,a)=>{
          const swallow=Math.min(2,Math.floor(t*3)),beat=(t*3)%1;
          const reach=15+swallow*5;
          put(g,'egg',beat,x+Math.cos(a)*reach,y+Math.sin(a)*reach,.51+.26*swallow,0,1,'top',0xffe7bc);
          if (beat<.35) put(g,'star',beat,x,y,.46+.15*swallow,0,1-beat/.35);
        });
      },
      projectile(args) {
        const pts=[];
        attach(args.life,args,(g,t,x,y,a,age)=>{
          pts.push([x,y]); if(pts.length>7) pts.shift();
          drawTaperedPixelRibbon({g,pts,mainColor:0x76d6ff,coreColor:0xf2fdff,deepColor:0x2c6896,headWidth:14,alpha:.88,sparkle:false,clock:age});
          const phase=age*5%1;
          put(g,'gust',phase,x-Math.cos(a)*33,y-Math.sin(a)*33,1.33,a,.86,'top',0xc2edff);
          put(g,'hail-core',phase,x,y,1.53,age*6);
        });
      },
      hit(args) {
        const floor=(args.groundY??args.y+20)+4;
        contact(args,'ice-shards',1.32,blue);
        live(1.04,(slot,t,dt,g)=>{
          const rise=clamp(slot.age/.12),fade=clamp((1-t)*3.4);
          for(let i=-2;i<=2;i++) {
            const height=rise*(1.18-.15*Math.abs(i));
            put(g,'ice-pillar',Math.min(.7,rise*.65),args.x+i*14,floor,
              height,i*.105,fade);
          }
          if(t>.67)put(g,'ice-shards',(t-.67)/.33,args.x,floor-37,1.63,0,fade);
        });
      }
    },
    'pb-273':{
      cast:charge('bubble',.86,blue),
      release(args) {
        attach(1.99,args,(g,t,x,y,a,age,p)=>{
          const footY=p.footY??y+22;
          const land=Math.min(4,Math.floor(age/.4));
          if (!land) return;
          const beat=clamp((age-.4*land)/.36);
          put(g,'rim',beat,x,footY,.68+.17*land,0,.58*(1-t*t),'under',0x96d4ff);
          for(let i=0;i<5;i++) {
            const turn=tau*i/5,reach=(14+land*2+22*beat);
            put(g,'bubble',beat,x+Math.cos(turn)*reach,footY+Math.sin(turn)*reach*.44-15*Math.sin(Math.PI*beat),
              .30-.12*beat,0,1-beat,'top',blue);
          }
        });
      }
    },
    'pb-279':{
      ...melee('cross','sonic-impact',1.26,gold,'flurry'),
      hit(args) {
        if (!args.final) {contact(args,'cross',.82,gold);return;}
        contact(args,'sonic-impact',1.54,gold,true);
        const y=args.groundY??args.y+18;
        live(.42,(slot,t,dt,g)=>{
          put(g,'rim',t,args.x,y,1.74+.92*t,0,1-t*t,'under');
          for(let i=0;i<6;i++) {
            const a=i*tau/6,r=20+41*t;
            put(g,'pillar-stone',t,args.x+Math.cos(a)*r,y+.46*Math.sin(a)*r-9*Math.sin(t*Math.PI),
              .62-.30*t,a,1-t*t);
          }
        });
      }
    },
    'pb-280': {
      cast:charge('bubble',.6,lilac),
      bloom({caster,foe,standing}) {
        const a=caster?.(), b=foe?.();
        if (!a) return;
        const angle=b?Math.atan2(b.y-a.y,b.x-a.x):0;
        let x=a.x+56*Math.cos(angle), y=(a.footY??a.y+22)+56*Math.sin(angle), broken=0;
        // It takes the blows until it breaks (`standing`), so it stays that long and keeps between its owner and the foe.
        live(3.65,(slot,t,dt,g)=>{
          if (standing && !broken) {
            slot.keep=standing();
            if (slot.keep) slot.life=slot.age+3; else if (slot.age>.3) { broken=slot.age; slot.life=broken+.45; }
            const own=caster?.(), other=foe?.();
            if (own) {
              const to=other?Math.atan2(other.y-own.y,other.x-own.x):angle, pull=Math.min(1,dt*7);
              x+=(own.x+48*Math.cos(to)-x)*pull; y+=((own.footY??own.y+22)+30*Math.sin(to)-y)*pull;
            }
          }
          if (broken) { put(g,'burst',(slot.age-broken)/.45,x,y-22,1.5,0,1,'top',0xb7ffa0); return; }
          const rise=clamp(slot.age/.21), fade=standing?1:clamp((1-t)*8);
          put(g,'egg-shadow',.4,x,y,.94,0,.7*fade,'under');
          put(g,'decoy',.22,x,y-22*rise,1.28,0,fade,'top',rise<.45?0x715642:0xb7ffa0);
        });
      }
    },
    'pb-284':aura('sound','pulse',1.34,blue,'orbit'),
    'pb-286': {
      ...missile('star','speed-wake','star',1.12,gold,false),
      projectile(args) {
        const pts=[];
        attach(args.life,args,(g,t,x,y,a,age)=>{
          pts.push([x,y]); if(pts.length>7) pts.shift();
          drawTaperedPixelRibbon({g,pts,mainColor:0xffd862,coreColor:0xffffec,deepColor:0xa86b14,headWidth:14,alpha:.88,sparkle:false,clock:age});
          for(let i=2;i>=0;i--) {
            const gap=i*Math.min(27,age*340), u=(age*5+.13*i)%1;
            put(g,'star',u,x-gap*Math.cos(a),y-gap*Math.sin(a),1.18-i*.18,age*4,.98-i*.23,'top',gold);
          }
        });
      }
    },
    'pb-287': {
      cast(args) {
        attach(args.windup,args,(g,t,x,y)=>{
          const lift=clamp((t-.58)/.42), r=53-37*lift;
          for(let i=0;i<8;i++){
            const a=tau*(i/8+t);
            put(g,'horn',t,x+r*Math.cos(a),y+20+r*.36*Math.sin(a)-66*lift,
              1.32,a*(1-lift)-Math.PI/2*lift,1,'top',0xcdedff);
          }
        });
      },
      bloom({x,y}) {
        live(.63,(slot,t,dt,g)=>{
          put(g,'rim',t,x,y,1+1.5*t,0,1-t,'under');
          g.part('normal-ink','band',.45,x,y-89,{scaleX:2.6,scaleY:1.2,rotation:-Math.PI/2,alpha:1-t,tint:0xd4f2ff});
          put(g,'star',t,x,y-63,1.6,0,1-t);
        });
      }
    },
    'pb-289':melee('gust','speed-tap',.88,white,'thrust'),
    'pb-291':melee('speed-wake','sonic-impact',1.30,gold,'heavy'),
    'pb-293':cannon('gear',rose),
    'pb-304': {
      cast(args) {
        attach(args.windup,args,(g,t,x,y,a)=>{
          triad(g,x+Math.cos(a)*24,y+Math.sin(a)*24-5,a+t*2.4,8+t*25,t);
        });
      },
      projectile(args) {
        attach(args.life,args,(g,t,x,y,a,age)=>triad(g,x,y,a+2.4+age*7,34+18*clamp(age*5),t));
      },
      hit(args) {
        live(.52,(slot,t,dt,g)=>{
          for(let i=0;i<3;i++) {
            const a=tau*i/3+args.angle, reach=8+33*t;
            put(g,'hit',t,args.x+reach*Math.cos(a),args.y+reach*Math.sin(a),
              1.85-.55*t,a,1-t*t,'top',[0xff9055,0x92dcff,0xffde66][i]);
          }
        });
      }
    },
    'pb-320': {
      cast(args) {
        attach(args.windup,args,(g,t,x,y)=>{
          const lift=clamp(t/.24)*(1-clamp((t-.66)/.34));
          put(g,'star',.23,x,y-9-91*lift,1.34,0,1,'top',gold);
          if(t>.66)g.part('normal-ink','band',.3,x,y-51,{scaleX:1.35,scaleY:.65,rotation:-Math.PI/2,alpha:.82,tint:gold});
        });
      },
      bloom({x,y}) {
        live(.54,(slot,t,dt,g)=>{
          put(g,'hit',t,x,y-26,2.1-.4*t,0,1-t,'top',gold);
          put(g,'rim',t,x,y,1+1.5*t,0,1-t,'under',gold);
        });
      }
    },
    'pb-323': {
      cast(args) {
        attach(args.windup,args,(g,t,x,y,a)=>{
          const mouth=16+9*t;
          put(g,'bubble',t,x+Math.cos(a)*mouth,y+Math.sin(a)*mouth-5,.35+.5*t,0,t,'top',lilac);
        });
      },
      projectile(args) {
        attach(args.life,args,(g,t,x,y,a,age)=>{
          const grow=clamp(age*4), dx=Math.cos(a), dy=Math.sin(a);
          for(let i=0;i<3;i++) {
            const gap=i*Math.min(39,age*380);
            put(g,'sound',grow,x-dx*gap,y-dy*gap,1.14+1.85*grow-i*.28,a,.96-i*.12,'top',lilac);
          }
          breathGlyph(g,x-dx*18,y-dy*18-12,6+4*grow,.91);
        });
      },
      hit({x,y,angle=0}) {
        live(.88,(slot,t,dt,g)=>{
          const travel=clamp(slot.age/.34);
          for(let i=0;i<3;i++) {
            const gap=i*34*(1-travel);
            const opacity=clamp(1-(slot.age-i*.09)/.32);
            if(opacity>0) put(g,'sound',.42,x-Math.cos(angle)*gap,y-Math.sin(angle)*gap,
              2.45-i*.32,angle,opacity,'top',lilac);
          }
          // The glyph rises out of the last breath on impact. It has no status duration.
          breathGlyph(g,x+9+13*t,y-14-38*t,12-4*t,clamp((1-t)*3));
        });
      }
    }
  };
}

// Sprite ink for the seven fairy-reference moves in the PB catalogue.
export function createFairyEffects(live) {
  const tau = Math.PI * 2;
  const stamp = (g, clip, t, x, y, scale, rotation = 0, alpha = 1, layer = 'top') =>
    g.part('fae-prism', clip, clamp(t), x, y, {scale, rotation, alpha: clamp(alpha), layer});
  function attached(life, args, paint) {
    live(life, (slot, t, dt, g) => {
      const p = args.follow ? args.follow() : args;
      if (!p) { slot.age = slot.life; return; }
      paint(g, t, p.waistX ?? p.x, p.waistY ?? p.y, p.angle ?? args.angle ?? 0, slot.age);
    });
  }
  function charge(clip) {
    return args => attached(args.windup, args, (g,t,x,y,a) => {
      const distance = 9 + 7*t;
      stamp(g,clip,t,x+Math.cos(a)*distance,y+Math.sin(a)*distance,.42+.35*t,clip==='prism'?a:0,.75+.24*t);
    });
  }
  function impact(args, clip, size) {
    const p = args.follow?.(), x = p?.x ?? args.x, y = p?.y ?? args.y;
    live(.23, (slot,t,dt,g) => {
      stamp(g,'spark',t,x,y,size*(1-.18*t),args.angle,1-t*t);
      stamp(g,clip,t,x,y,size*(.68+.58*t),args.angle,1-t*t);
    });
  }
  function shot(clip) {
    return {
      cast: charge(clip),
      projectile(args) {
        attached(args.life,args,(g,t,x,y,a,age) => {
          const phase = (age*4)%1, dx=Math.cos(a), dy=Math.sin(a);
          for (let i=2;i>0;i--) {
            const gap=i*(clip==='prism'?13:10);
            stamp(g,'glint',(phase+i*.24)%1,x-dx*gap,y-dy*gap,.58-i*.13,a+Math.PI/2,.77-i*.12);
          }
          stamp(g,clip,phase,x,y,clip==='prism'?1.08:.98,clip==='prism'?a:0);
        });
      },
      hit(args) { impact(args,clip==='prism'?'shards':'heart',clip==='prism'?1.19:.9); }
    };
  }
  function heal(clip) {
    return {
      cast(args) {
        attached(args.windup,args,(g,t,x,y) => {
          for (let i=0;i<5;i++) {
            const a=i*tau/5+t*.85, r=31-15*t;
            stamp(g,clip==='flower'?'petal':'glint',(t+i*.14)%1,x+Math.cos(a)*r,y+Math.sin(a)*r*.42+5,clip==='flower'?.55:.36,a);
          }
          stamp(g,clip,t,x,y-29+9*t,.60+.31*t);
        });
      },
      bloom(args) {
        live(.56,(slot,t,dt,g) => {
          const x=args.x, y=args.y-23;
          stamp(g,clip,t,x,y-18*Math.sin(t*Math.PI),.83+.45*Math.sin(t*Math.PI),0,1-t*t);
          for (let i=0;i<5;i++) {
            const a=i*tau/5-.3, r=10+28*t;
            stamp(g,clip==='flower'?'petal':'glint',(t+i*.11)%1,x+r*Math.cos(a),y+.53*r*Math.sin(a)-13*t,clip==='flower'?.57:.38,a,1-t*t);
          }
        });
      }
    };
  }
  function combo(crystal) {
    return {
      cast: charge(crystal?'facet':'glint'),
      hit(args) {
        const last=Boolean(args.final), side=(args.hitIndex??0)%2?1:-1;
        const p=args.follow?.(), x=p?.x??args.x, y=p?.y??args.y, a=args.angle??0;
        const dx=Math.cos(a), dy=Math.sin(a);
        live(last?.32:.19,(slot,t,dt,g) => {
          const sweep=side*(1-t)*.56, size=last?1.55:.88, fade=1-t*t;
          stamp(g,crystal?'cut':side<0?'left':'right',t,x-dx*(12-8*t),y-dy*(12-8*t),size,a+sweep,fade);
          stamp(g,'spark',t,x,y,size*(1-.16*t),a,fade);
          if (crystal || last) {
            const reach=crystal && last ? 32+31*t : last ? 8+28*t : 5+9*t;
            stamp(g,crystal?'shards':'glint',t,x+dx*reach,y+dy*reach,size*(.78+.28*t),a,fade);
            if (crystal && last) {
              // Split on the contact frame; keep both chips clear of the victim's silhouette.
              for (const wing of [-1,1]) {
                const width = wing*(13+13*t);
                stamp(g,'facet',t,x+dx*reach-dy*width,y+dy*reach+dx*width,
                  .44-.19*t,a+wing*(.43+t),fade);
              }
            }
          }
        });
      }
    };
  }
  return {
    'pb-051': shot('prism'),
    'pb-070': {
      ...shot('heart'),
      drain({from,to}) {
        live(.49,(slot,t,dt,g) => {
          const origin=from(), end=to();
          if (!origin||!end) return;
          for (let i=0;i<3;i++) {
            const u=t*1.28-i*.13;
            if (u<0 || u>1) continue;
            const x=origin.x+(end.x-origin.x)*u, y=origin.y+(end.y-origin.y)*u-29*Math.sin(u*Math.PI);
            stamp(g,i===0?'heart':'glint',u,x,y,i===0?.50:.32,0,1-.32*u);
          }
        });
      }
    },
    'pb-104': heal('flower'),
    'pb-182': {
      cast: charge('moon'),
      placed({x,y,delay,radius}) {
        live(delay,(slot,t,dt,g) => {
          for (let i=0;i<6;i++) {
            const a=i*tau/6;
            stamp(g,'glint',t,x+Math.cos(a)*radius*.79,y+Math.sin(a)*radius*.65,.32+.08*t,a,.71,'under');
          }
          const fall=clamp((t-.24)/.76);
          stamp(g,'facet',t,x,y-77+70*fall*fall,1.05+.22*t,0,.97);
        });
      },
      burst({x,y}) {
        live(.40,(slot,t,dt,g) => {
          stamp(g,'shards',t,x,y-7,1.45+.80*t,0,1-t*t);
          for (let i=0;i<6;i++) {
            const a=i*tau/6+.12, r=13+40*t;
            stamp(g,'glint',t,x+Math.cos(a)*r,y+Math.sin(a)*r*.6-7,.55-.25*t,a+Math.PI/2,1-t);
          }
        });
      },
      hit(args) { impact(args,'cut',1.1); }
    },
    'pb-183': heal('moon'),
    'pb-204': combo(false),
    'pb-271': combo(true)
  };
}

// World-space ink for the nine poison-reference moves in the PB catalogue.
export function createPoisonEffects(live) {
  const tau = Math.PI * 2;
  const acid=0xeef8b9, pearl=0xffe8fa;
  function stamp(g, clip, frame, x, y, scale, rotation=0, alpha=1, layer='top', tint=0xffffff) {
    g.part('venom-mire',clip,clamp(frame),x,y,{scale,rotation,alpha:clamp(alpha),layer,tint});
  }
  function attach(life,args,paint) {
    live(life,(slot,t,dt,g)=>{
      const p=args.follow ? args.follow() : args;
      if (!p || !Number.isFinite(p.x)) {slot.age=slot.life;return;}
      paint(g,t,p.waistX??p.x,p.waistY??p.y,p.angle??args.angle??0,slot.age);
    });
  }
  function charge(clip,size=1) {
    return args=>attach(args.windup,args,(g,t,x,y,a)=>{
      const d=10+9*t;
      stamp(g,clip,t,x+Math.cos(a)*d,y+Math.sin(a)*d,size*(.57+.4*t),a,.65+.33*t);
    });
  }
  function contact(args,weight,detail) {
    const p=args.follow?.();
    const x=p?.waistX??p?.x??args.x,y=p?.waistY??p?.y??args.y,a=args.angle??0;
    live(.22,(slot,t,dt,g)=>{
      stamp(g,'contact',t,x,y,weight*(1-.18*t),a,1-t*t,'top',pearl);
      detail?.(g,t,x,y,a);
    });
  }
  function scatter(args,scale) {
    live(.40,(h,t,dt,g)=>stamp(g,'mire-splash',t,args.x,args.y,scale*(.85+.36*t),0,1-t*t));
  }
  function melee(clip,type,size) {
    return {
      cast:charge(clip,type==='slam'?.64:size),
      release(args) {
        attach(type==='cross'?1.09:.38,args,(g,t,x,y,a,age)=>{
          const dist=type==='slam'?31:19;
          stamp(g,clip,(age*7)%1,x+Math.cos(a)*dist,y+Math.sin(a)*dist,size,a,Math.min(1,(1-t)*5));
        });
      },
      hit(args) {
        const last=Boolean(args.final), side=args.hitIndex%2 ? -1 : 1;
        contact(args,type==='slam'?1.7:type==='cross'?(last?1.25:.86):.77,(g,t,x,y,a)=>{
          if(type==='cross') {
            const turn=side*(.86-.42*t);
            stamp(g,'claws',t,x-Math.cos(a)*11-Math.sin(a)*side*12,y-Math.sin(a)*11+Math.cos(a)*side*12,last?1.34:1.11,a+turn,1-t*t);
          } else if(type==='fang') {
            for(const s of [-1,1]) {
              const gap=15*(1-clamp(t*2))+4;
              stamp(g,'fang',t,x-Math.sin(a)*s*gap,y+Math.cos(a)*s*gap,.93,a-s*.90,1-t*t);
            }
          } else if(type==='jab') {
            stamp(g,'needle',t,x-Math.cos(a)*(11-9*t),y-Math.sin(a)*(11-9*t),1.24,a,1-t*t);
          } else {
            stamp(g,'mire-splash',t,x,y+4,1.92,a,1-t*t);
            for(const side of [-1,1]){
              const reach=16+20*t;
              stamp(g,'scrap',t,x-Math.cos(a)*12-Math.sin(a)*side*reach,y-14-19*Math.sin(t*Math.PI)+Math.cos(a)*side*reach,.39-.14*t,side*(.54+t),1-t*t);
            }
          }
        });
      }
    };
  }
  function vortex(thick) {
    return {
      cast:charge(thick?'mire-core':'vapor',.73),
      vortex({x,y,radius,durationSec}) {
        live(durationSec,(h,t,dt,g)=>{
          const radiusNow=radius*(.73-.47*t);
          stamp(g,'seep',t,x,y,Math.min(2.15,radius/50),0,.72,'under');
          for(let i=0;i<6;i++) {
            const a=i*tau/6+t*(thick?3.8:5.7);
            const px=x+Math.cos(a)*radiusNow,py=y+Math.sin(a)*radiusNow*.61-(thick?8:15)-12*t;
            stamp(g,thick?'mire-core':'smoke',(t+i/6)%1,px,py,thick?.66:.88,thick?a:0,thick?.93:.83);
          }
          // Match the rise over the real zone, so even an empty vortex has a fixed world-space centre.
          const height=15+70*Math.sin(t*Math.PI/2);
          for(let i=0;i<7;i++){
            const u=(i+.5)/7, a=t*6.7+u*tau*1.32, r=14+u*radius*.25;
            const px=x+Math.cos(a)*r,py=y-8-height*u+Math.sin(a)*r*.32;
            stamp(g,thick?'wave-crest':'smoke',(t*1.4+u)%1,px,py,thick?.69:.81,thick?a*.6:0,.70+.19*(1-u));
          }
          stamp(g,thick?'wave-crest':'vapor',t,x,y-14-10*t,thick?.88:1.05,thick?t*3:0,.85);
        });
      },
      area(args) {
        const {x,y}=args;
        live(.40,(h,t,dt,g)=>{
          stamp(g,'seep',t,x,y,1.38+t*.85,0,1-t*t,'under');
          for(let i=0;i<5;i++) {
            const a=i*tau/5+.33,r=13+48*t;
            stamp(g,thick?'mire-splash':'vapor',t,x+Math.cos(a)*r,y-12+Math.sin(a)*r*.53,thick?1.34:1.25,thick?a:0,1-t*t);
            stamp(g,'spores',t,x+Math.cos(a)*(r+8),y-14+Math.sin(a)*r*.37,.97,0,1-t*t);
          }
        });
        return true;
      },
      hit(args) { contact(args,.83); }
    };
  }
  return {
    'pb-043':melee('claws','cross',.84),
    'pb-123':melee('scrap','slam',.86),
    'pb-205':melee('fang','fang',.84),
    'pb-206':vortex(false),
    'pb-207':melee('needle','jab',1.03),
    'pb-263':{
      cast:charge('mire-core',.94),
      release({x,y,zone,angle=0}) {
        if (!zone || !(zone.delay > 0)) return;
        const duration=zone.delay;
        live(duration,(h,t,dt,g)=>{
          const px=x+(zone.x-x)*t,py=y+(zone.y-y)*t-78*4*t*(1-t);
          stamp(g,'spores',t,px-12*Math.cos(angle),py-4,.75,angle);
          stamp(g,'mire-core',t,px,py,1.1,angle);
        });
      },
      projectile(args) {
        const pts=[];
        attach(args.life,args,(g,t,x,y,a,age)=>{
          pts.push([x,y]); if(pts.length>8) pts.shift();
          drawTaperedPixelRibbon({g,pts,mainColor:0x9640cc,coreColor:0xecc8ff,deepColor:0x2b0f42,headWidth:16,alpha:.9,dark:true,sparkle:false,clock:age});
          const phase=(age*6)%1;
          stamp(g,'spores',phase,x-Math.cos(a)*19,y-Math.sin(a)*19,.73,a,.88);
          stamp(g,'mire-core',phase,x,y,1.1,a);
        });
      },
      hit(args){contact(args,1.13);scatter(args,1.58);}
    },
    'pb-264':{
      cast:charge('wave-crest',.92),
      release({follow}) {
        const wave=follow?.()?.groundWave;
        if (!wave) return;
        live(wave.duration,(h,t,dt,g)=>{
          for (let i=0;i<12;i++) {
            const a=i*tau/12, r=wave.radius, px=wave.x+Math.cos(a)*r, py=wave.y+Math.sin(a)*r;
            stamp(g,'wave-crest',t,px,py-6,1.12,a+Math.PI/2);
            if (i%3===0) {
              stamp(g,'mire-core',t,px-6*Math.cos(a),py-8,.72,a);
              stamp(g,'spores',t,px-12*Math.cos(a),py-6,.68,a);
            }
          }
        });
      },
      beam({followStart,followEnd,durationSec}) {
        live(durationSec,(h,t,dt,g)=>{
          const end=followEnd(),start=end && followStart(end);
          if(!start||!end){h.age=h.life;return;}
          const dx=end.x-start.x,dy=end.y-start.y,len=Math.hypot(dx,dy);
          if(len<2)return;
          const a=Math.atan2(dy,dx),n=Math.min(22,Math.ceil(len/30));
          for(let i=0;i<n;i++){
            const u=(i+.5)/n,phase=(h.age*6+1-(i*.22)%1)%1;
            stamp(g,'wave-crest',phase,start.x+dx*u,start.y+dy*u,Math.min(1.5,.58+len/n/55),a,.93);
          }
          for(let i=0;i<2;i++) {
            const u=(h.age*2.7+i*.5)%1;
            const px=start.x+dx*u,py=start.y+dy*u;
            stamp(g,'mire-core',u,px,py-3,.77,a,.94);
            stamp(g,'spores',u,px-Math.cos(a)*10,py-Math.sin(a)*10,.65,a,.9);
          }
          stamp(g,'wave-crest',(h.age*8)%1,end.x,end.y,1.06,a);
        });
        return true;
      },
      hit(args){
        const a=args.angle??0,dx=Math.cos(a),dy=Math.sin(a);
        const px=args.x-dx*5,py=args.y-4;
        live(.084,(h,t,dt,g)=>{
          const fade=1-t*t;
          for(const side of [-1,1]){
            // Keep each fleck outside the opaque wave body and the hit-number column.
            const r=24+13*t;
            const x=px-dy*side*r-dx*8,y=py+dx*side*r-7;
            stamp(g,'needle',t,x,y,.77,a+side*1.09,fade);
            stamp(g,'contact',t,x,y,.80,a,fade,'top',0xffedff);
          }
        });
      }
    },
    'pb-302':vortex(true),
    'pb-303':{
      cast:charge('spike',.83),
      spike({x,y,angle=0}) {
        live(.45,(h,t,dt,g)=>{
          const rise=Math.min(1,t*4),fade=1-t*t;
          stamp(g,'seep',t,x,y,1.08,0,fade,'under');
          stamp(g,'spike',t,x,y+4-15*rise,1.26*rise,0,fade);
          stamp(g,'spores',t,x,y-5,1.02,angle,fade*.8);
        });
      },
      placed({x,y}) {
        live(.35,(h,t,dt,g)=>{
          for(const side of [-1,0,1])stamp(g,'needle',t,x+side*14,y-8-Math.abs(side)*3,.68,-1.48+side*.37,1-t*t);
          stamp(g,'seep',t,x,y,1.42,0,1-t*t,'under');
        });
      },
      hit(args){contact(args,.83);}
    }
  };
}

// Replay the existing arena events with the insect atlas. All positions are in world space.
export function createInsectEffects(live) {
  const tau = Math.PI * 2;
  const mint = 0xc6ffd4, amber = 0xffdfa0, pink = 0xffb3b3, silver = 0xd5f6ff;
  function part(g, clip, progress, x, y, scale, rotation, alpha = 1, tint = 0xffffff) {
    g.part('insect-wing', clip, clamp(progress), x, y, {scale, rotation, alpha: clamp(alpha), tint, layer: 'top'});
  }
  function attached(seconds, args, draw) {
    live(seconds, (slot,t,dt,g) => {
      const p = args.follow ? args.follow() : args;
      if (!p || !Number.isFinite(p.x)) { slot.age = slot.life; return; }
      draw(g,t,p.waistX ?? p.x,p.waistY ?? p.y,p.angle ?? args.angle ?? 0,slot,p);
    });
  }
  function prepare(clip, size, reach=10) {
    return args => attached(args.windup,args,(g,t,x,y,a) => {
      const d = reach + 8*t;
      part(g,clip,t,x+Math.cos(a)*d,y+Math.sin(a)*d,size*(.49+.49*t),a,.54+.43*t);
    });
  }
  function impact(args, scale, tint, detail) {
    const p = args.follow?.();
    const x = p?.waistX ?? p?.x ?? args.x, y = p?.waistY ?? p?.y ?? args.y, a = args.angle ?? 0;
    live(.21,(slot,t,dt,g) => {
      part(g,'contact',t,x,y,scale*(1-.18*t),a,1-t*t,tint);
      detail?.(g,t,x,y,a);
    });
  }
  function projectile(clip, size, tint) {
    return {
      cast: clip==='pollen-sac' ? args => attached(args.windup,args,(g,t,x,y) => {
        part(g,clip,t,x,y-32-Math.sin(t*Math.PI)*7,.84+.42*t,0);
      }) : prepare(clip,.88),
      projectile(args) {
        const pts=[];
        attached(args.life,args,(g,t,x,y,a,h,p) => {
          const phase = (h.age*8)%1;
          const dx = Math.cos(a), dy = Math.sin(a);
          if (clip==='cicada-wave' || clip==='wind-cut') {
            const depart=1-clamp(h.age/.14);
            y-=26+((p.launchLift ?? 26)-26)*depart;
          }
          if (clip==='pollen-sac') {
            // Retain the height of the original pollen toss above its simulation footprint.
            const flight=clamp(h.age/.40);
            y-=25+(1-flight)*37+Math.sin(flight*Math.PI)*56;
            part(g,'pollen-dust',phase,x-dx*16,y-dy*16,.68,a,.76);
          } else if (clip==='wind-cut') {
            part(g,'wing-scale',phase,x-dx*17,y-dy*17,.81,a,.94);
          }
          pts.push([x,y]); if(pts.length>7) pts.shift();
          drawTaperedPixelRibbon({g,pts,mainColor:tint,coreColor:0xffffff,deepColor:0x2d6844,headWidth:12,alpha:.84,sparkle:false,clock:h.age});
          part(g,clip,phase,x,y,size,a);
        });
      },
      hit(args) {
        const size = clip==='needle' ? .53 : clip==='pollen-sac' ? 1.17 : .87;
        impact(args,size,tint);
        if (clip==='pollen-sac') {
          const target=args.follow?.();
          const x=target?.waistX ?? target?.x ?? args.x, y=target?.waistY ?? target?.y ?? args.y;
          live(.38,(h,t,dt,g)=>part(g,'pollen-dust',t,x,y,1.25+t*.72,0,1-t*t));
        }
      }
    };
  }
  function melee(clip, approach, contact, tint, size=1) {
    return {
      cast: approach==='ram' ? prepare(clip,.90,24) : prepare(clip,size),
      release(args) {
        let lastX, lastY, facing=args.angle;
        attached(1.5,args,(g,t,x,y,a,h) => {
          if (lastX!==undefined && Math.hypot(x-lastX,y-lastY)>1.6) {
            facing = Math.atan2(y-lastY,x-lastX);
          }
          lastX=x; lastY=y;
          const angle=approach==='return' ? facing : a;
          const dx=Math.cos(angle),dy=Math.sin(angle),phase=(h.age*6)%1;
          const offset=approach==='ram'?34:15;
          if (approach==='pounce' || approach==='return') {
            part(g,'wake',phase,x-dx*18,y-dy*18,size,angle,.82);
          }
          part(g,clip,phase,x+dx*offset,y+dy*offset,size,angle,Math.min(1,(1-t)*6));
        });
      },
      hit(args) {
        const index=args.hitIndex ?? 0, last=Boolean(args.final);
        const angle=args.angle ?? 0;
        const weight=contact==='horn'?1.60:contact==='cross'?1.27:contact==='fury'? (last?1.02:.68):contact==='bite'?(last?1.15:.67):.95;
        impact(args,weight,tint,(g,t,x,y,a)=>{
          const fade=1-t*t;
          if (contact==='cross') {
            for (const side of [-1,1]) part(g,'wind-cut',t,x,y,1.30,a+side*.89,fade,mint);
          } else if (contact==='fury') {
            const side=index%2 ? -1 : 1;
            const arcTime=last ? t : t*1.65;
            if (arcTime<1) {
              const reach=16+6*arcTime, offset=side*(12-21*arcTime);
              const px=x-Math.cos(a)*reach-Math.sin(a)*offset;
              const py=y-Math.sin(a)*reach+Math.cos(a)*offset;
              part(g,'wind-cut',arcTime,px,py,last?1.60:1.24,a+side*(.86-.22*arcTime),1-arcTime*arcTime,0xe7ffd1);
            }
          } else if (contact==='bite') {
            part(g,'mandibles',Math.min(1,t*1.6),x,y,last?1.35:1.04,a,fade);
            if(last) part(g,'vital-drop',t,x-Math.cos(a)*(9+21*t),y-Math.sin(a)*(9+21*t),.87,a,fade);
          } else if (contact==='stab') {
            part(g,'rapier',t,x-Math.cos(angle)*(16-8*t),y-Math.sin(angle)*(16-8*t),1.35,a,fade);
          }
        });
      }
    };
  }
  return {
    'pb-030':projectile('cicada-wave',1.23,mint),
    'pb-097':melee('rapier','thrust','stab',mint),
    'pb-117':melee('claw-arc','cut','fury',mint,.83),
    'pb-161':melee('mandibles','bite','bite',pink,.79),
    'pb-168':melee('wing-scale','pounce','pounce',mint,1.1),
    'pb-174':melee('beetle-horn','ram','horn',amber,1.05),
    'pb-202':projectile('needle',.91,0xe2caff),
    'pb-208':projectile('pollen-sac',1.27,amber),
    'pb-219':{
      cast(args) {
        attached(args.windup,args,(g,t,x,y) => {
          for(let i=0;i<3;i++) {
            const a=i*tau/3+t*5.3;
            part(g,'wing-scale',t,x+Math.cos(a)*(19+8*t),y+Math.sin(a)*12,.67+.16*t,a,.86);
          }
        });
      },
      gain({x,y,gain}) {
        if (!gain || !Object.values(gain).some(n=>n>0)) return;
        live(.57,(h,t,dt,g)=>{
          for(let i=0;i<3;i++) {
            const a=i*tau/3+t*1.19,px=x+Math.cos(a)*(22+8*t),py=y-22+Math.sin(a)*11-32*t;
            part(g,'wing-scale',t,px,py,.85,a,1-t*t);
            part(g,'pollen-dust',t,px,py+8,.68,a,(1-t)*.8);
          }
        });
      }
    },
    'pb-253':projectile('wind-cut',1.44,silver),
    'pb-306':melee('wing-scale','return','return',silver,.91),
    'pb-322':melee('claw-arc','cut','cross',mint,.94)
  };
}

// Dragon atlas frames include the original attack-part pivots used in the other preview sets.
export function createDragonEffects(live) {
  const tau = Math.PI * 2;
  const ember = 0xffd2a3, ice = 0xd9f6ff, lilac = 0xf1c8ff;
  function part(g,clip,t,x,y,scale=1,rotation=0,alpha=1,layer='top',tint=0xffffff) {
    g.part('dragon-sigil',clip,clamp(t),x,y,{scale,rotation,alpha:clamp(alpha),layer,tint});
  }
  function bind(seconds,args,draw) {
    live(seconds,(h,t,dt,g)=>{
      const p=args.follow ? args.follow() : args;
      if (!p || !Number.isFinite(p.x)) { h.age=h.life; return; }
      draw(g,t,p.waistX??p.x,p.waistY??p.y,p.angle??args.angle??0,h.age,p);
    });
  }
  function charge(clip,tint=0xffffff,offset=15) {
    return args=>bind(args.windup,args,(g,t,x,y,a)=>{
      const dx=Math.cos(a),dy=Math.sin(a);
      for(let i=0;i<3;i++) {
        const b=t*1.45+i*tau/3,r=27*(1-t)+7;
        part(g,'chime-scale',t,x+dx*offset+Math.cos(b)*r,y+dy*offset+Math.sin(b)*r*.68,.39,b,.5+.45*t,'top',tint);
      }
      part(g,clip,t,x+dx*offset,y+dy*offset,.38+.48*t,a,.58+.42*t,'top',tint);
    });
  }
  function spark({x,y,angle=0},size,tint) {
    live(.20,(h,t,dt,g)=>part(g,'hit-spark',t,x,y,size*(1-.15*t),angle,1-t*t,'top',tint));
  }
  function flying(clip,scale,kind) {
    return ({follow,angle,life})=>bind(life,{follow,angle},(g,t,x,y,a,age,p)=>{
      const dx=Math.cos(a),dy=Math.sin(a);
      const phase=(age*4)%1;
      if (kind==='scale') {
        for(let j=0;j<3;j++) {
          const b=age*9+j*tau/3;
          const trail=j*8+6,fan=Math.sin(b)*(13+j*3);
          part(g,'chime-scale',(phase+j/3)%1,x-dx*trail-dy*fan,y-dy*trail+dx*fan,.95,b,1);
        }
        for(const side of [-1,1]) {
          const offset=12+3*Math.sin(age*15);
          part(g,'talons',.23,x-dx*8-dy*offset*side,y-dy*8+dx*offset*side,.68,a+side*.50,.96,'top',0xffe2a4);
        }
      } else if (kind==='dart') {
        part(g,'rush-fin',phase,x-dx*14,y-dy*14,.54,a,.64);
      } else if (kind==='pulse') {
        part(g,'fume-coil',phase,x-dx*19,y-dy*19,.76,a,.81);
      }
      part(g,clip,phase,x,y,scale,a);
    });
  }
  function beam(style) {
    return ({followStart,followEnd,durationSec})=>{
      live(durationSec,(h,t,dt,g)=>{
        const tip=followEnd(),start=tip&&followStart(tip);
        if(!tip||!start){h.age=h.life;return;}
        const dx=tip.x-start.x,dy=tip.y-start.y,len=Math.hypot(dx,dy);
        if(len<2)return;
        const ux=dx/len,uy=dy/len,a=Math.atan2(dy,dx),phase=(h.age*7)%1;
        if (style==='spiral') {
          // A single bright wave front travels through two oppositely phased strands.
          const leadingFlash=Math.max(0,1-h.age/.44);
          const pieces=Math.min(13,Math.max(5,Math.ceil(len/17)));
          for(let strand=0;strand<2;strand++) {
            for(let i=0;i<pieces;i++) {
              const u=i/pieces,v=(i+1)/pieces;
              const angleAt=k=>k*tau*1.55-h.age*9+strand*Math.PI;
              const offsetAt=k=>Math.sin(angleAt(k))*Math.sin(k*Math.PI)*Math.min(21,len*.085);
              const b=offsetAt(u),c=offsetAt(v);
              const vx=dx*(v-u)-uy*(c-b),vy=dy*(v-u)+ux*(c-b);
              const rise=Math.max(0,(u-.66)/.34)*leadingFlash;
              const back=Math.cos(angleAt(u))<0;
              const opacity=(back?.30:.53)+rise*(back?.34:.47);
              const x=start.x+dx*u-uy*b,y=start.y+dy*u+ux*b;
              part(g,'beam-azure',(phase+u)%1,x,y,Math.hypot(vx,vy)/32,Math.atan2(vy,vx),
                opacity*(1-.7*Math.max(0,(t-.5)*2)),'top',back?0x8793d3:0xe5ffff);
            }
          }
          if(leadingFlash>0)part(g,'fume-coil',1-leadingFlash,tip.x,tip.y,1.13,a,leadingFlash);
          return;
        }
        const rear=style==='salvo'?Math.max(0,len-155):0;
        const count=Math.min(22,Math.ceil((len-rear)/31)),step=(len-rear)/count;
        for(let i=0;i<count;i++) {
          const d=rear+i*step+step*.1;
          const taper=style==='salvo'?.58+.32*(i+1)/count:1;
          part(g,style==='salvo'?'beam-gold':'beam-azure',(phase+i*.2)%1,
            start.x+ux*d,start.y+uy*d,step/33*taper,a,style==='salvo'?.75:.94);
        }
        if(style!=='salvo') {
          const n=3;
          for(let i=0;i<n;i++) {
            const u=(h.age*2.4+i/n)%1;
            part(g,'fume-coil',(phase+i/n)%1,start.x+dx*u,start.y+dy*u,.53,a,Math.sin(u*Math.PI)*.90);
          }
        }
      });
      return true;
    };
  }
  function melee(clip,style,tint) {
    return {
      cast:charge(clip,tint),
      release(args) {
        bind(style==='riot'?2.05:.53,args,(g,t,x,y,a,age)=>{
          const d=style==='ram'?17:12;
          part(g,clip,(age*5)%1,x+Math.cos(a)*d,y+Math.sin(a)*d,style==='ram'?1.18:.83,a,
            Math.min(1,(1-t)*6),'top',tint);
        });
      },
      hit(args) {
        const p=args.follow?.(), x=p?.waistX??p?.x??args.x, y=p?.waistY??p?.y??args.y;
        const a=args.angle??0, size=args.final?1.38:.86;
        if(style!=='ram')live(.24,(h,t,dt,g)=>{
          const twist=(args.hitIndex%2?-1:1)*(.28+.25*t);
          part(g,style==='claw'?'talons':'back-cut',t,x,y,size,a+twist,1-t*t,'top',tint);
        });
        spark({x,y,angle:a},style==='ram'?1.48:size,tint);
      }
    };
  }
  function ritual(cycle) {
    return {
      cast:charge(cycle?'rush-fin':'chime-scale',cycle?lilac:ember,0),
      gain({x,y,gain}) {
        if(!gain || !Object.values(gain).some(n=>n>0))return;
        live(.66,(h,t,dt,g)=>{
          const n=cycle?2:5;
          for(let i=0;i<n;i++) {
            const a=i*tau/n+t*(cycle?3.7:1.35), r=18+12*Math.sin(Math.PI*t);
            part(g,cycle?'rush-fin':'chime-scale',t,x+Math.cos(a)*r,y-22+Math.sin(a)*r*.55-24*t,
              cycle?.85:.69,cycle?a+Math.PI/2:a*.15,1-t*t);
          }
        });
      }
    };
  }
  const finalMeteorIds=new Set();
  return {
    'pb-035':{cast:charge('chime-scale'),projectile:flying('horned-core',1.26,'scale'),hit:a=>spark(a,1.16,ember)},
    'pb-036':ritual(false),
    'pb-060':{
      cast:charge('falling-star'),
      release({zones=[]}) {
        for(const z of zones) {
          const last=z.pulseIndex===z.pulseCount-1, window=last?.48:.27;
          if(last) {
            finalMeteorIds.add(z.id);
            live(z.delay+.6,(h,t)=>{if(t>=.99)finalMeteorIds.delete(z.id);});
          }
          const skew=(z.pulseIndex%2?-1:1)*(last?38:64);
          live(z.delay+.10,(h,t,dt,g)=>{
            const left=z.delay-z.t;
            if(left<=0){h.age=h.life;return;}
            if(left>window)return;
            const u=left/window;
            part(g,'falling-star',1-u,z.x+skew*u,z.y-12-u*(last?160:97),
              last?1.54:.79,Math.atan2(last?160:97,-skew),1);
            if(last)part(g,'ground-ring',1-u,z.x,z.y,1.08,0,.45+.35*(1-u),'under');
          });
        }
      },
      burst({x,y,instanceId}) {
        if(finalMeteorIds.delete(instanceId)) {
          live(.43,(h,t,dt,g)=>{
            const span=12+46*Math.min(1,t*4),fade=1-t*t;
            part(g,'ground-ring',t,x,y,1.85,0,fade*.87,'under');
            for(const side of [-1,1]) {
              part(g,'ground-splinter',t,x+side*span*.72,y+3,1.38,side*.19,fade,'under',0xffce78);
              part(g,'chime-scale',t,x+side*span,y-21*Math.sin(t*Math.PI),.57,side*t*2,fade);
            }
          });
          return;
        }
        live(.26,(h,t,dt,g)=>part(g,'ground-splinter',t,x,y,.98,0,1-t*t,'under'));
      },
      hit(a){spark(a,a.final?1.66:.79,ember);}
    },
    'pb-061':{cast:charge('fume-coil',ice),beam:beam('breath'),hit:a=>spark(a,a.final?1.14:.77,ice)},
    'pb-062':melee('talons','claw',lilac),
    'pb-063':ritual(true),
    'pb-064':{cast:charge('dragon-dart',ice),projectile:flying('dragon-dart',1.02,'dart'),hit:a=>spark(a,a.final?1.15:.87,ice)},
    'pb-065':{cast:charge('horned-core',ember),release:args=>bind(.22,args,(g,t,x,y,a)=>part(g,'fume-coil',t,x+Math.cos(a)*15,y+Math.sin(a)*15,1.06,a,1-t)),
      projectile:flying('lance',.99,'salvo'),beam:beam('salvo'),hit:a=>spark(a,1.08,ember)},
    'pb-066':{cast:charge('spirit-pearl',lilac),projectile:flying('spirit-pearl',1.31,'pulse'),hit:a=>spark(a,1.3,lilac)},
    'pb-067':{cast:charge('fume-coil',ice),beam:beam('spiral'),hit:a=>spark(a,1.32,ice)},
    'pb-068':melee('rush-fin','ram',ice),
    'pb-193':melee('horned-core','riot',ember)
  };
}

const tau = Math.PI * 2;

const fade = t => Math.min(1, (1-t)*5);
const silver = 0xd4edf5;
const warm = 0xffdea4;

function plate(g, clip, t, x, y, scale = 1, rotation = 0, alpha = 1, layer = 'top') {
  g.part('alloy-mill', clip, clamp(t), x, y, {scale, rotation, alpha:clamp(alpha), layer});
}

export function createSteelEffects(live) {
  // The stage owns age, hit-stop and disposal. A missing live socket ends its attachment.
  function attached(duration, args, paint) {
    live(duration, (h,t,dt,g) => {
      const p = args.follow ? args.follow() : args;
      if (!p || !Number.isFinite(p.x)) { h.age = h.life; return; }
      paint(g,t,p.waistX ?? p.x,p.waistY ?? p.y,p.angle ?? args.angle ?? 0,p,h.age);
    });
  }
  function charge(clip, size, offset=17) {
    return args => attached(args.windup,args,(g,t,x,y,a) => {
      plate(g,clip,t,x+Math.cos(a)*offset,y+Math.sin(a)*offset,size*(.46+.54*t),a,.45+.55*t);
    });
  }
  function spark({x,y,angle=0},size,tint=warm) {
    live(.22, (h,t,dt,g) => {
      ink(g,'hit-spark',t,x,y,tint,size,angle,1-t*t);
      plate(g,'shock-chip',t,x+Math.cos(angle)*7,y+Math.sin(angle)*7,size,angle,1-t);
    });
  }
  function edge(args,size) {
    const {x,y,angle=0} = args;
    live(.23,(h,t,dt,g) => ink(g,'back-cut',t,x,y,silver,size,angle,1-t*t));
  }
  function melee(clip,size,style) {
    return {
      cast:charge(clip,size*.85),
      release(args) {
        attached(style==='spin'?.76:.42,args,(g,t,x,y,a) => {
          const sweep = style==='tail' ? (t-.5)*1.95 : 0;
          const axis = a+sweep, d = style==='spin' ? 0 : 19;
          plate(g,clip,t,x+Math.cos(axis)*d,y+Math.sin(axis)*d,size,style==='spin'?0:axis,fade(t));
          if (style==='wing' || style==='meteor') {
            ink(g,'wingtip-wake',t,x-Math.cos(a)*15,y-Math.sin(a)*15,
              style==='meteor'?warm:silver,size*.86,a,fade(t),'under');
          }
        });
      },
      hit(args) {
        const {x,y,angle=0} = args;
        if (style==='tail'||style==='wing'||style==='claw') edge(args,size);
        if (style==='claw') {
          live(.19,(h,t,dt,g) => {
            for (const n of [-1,1]) ink(g,'back-cut',t,x-Math.sin(angle)*n*11,y+Math.cos(angle)*n*11,silver,.67,angle+.13*n,fade(t));
          });
        }
        if (style==='slam') live(.43,(h,t,dt,g) =>
          ink(g,'slam-dust',t,x,args.groundY??y+16,0xbac1bc,1.52,0,fade(t),'under'));
        spark(args,style==='combo'?(args.final?1.24:.68):size,style==='head'?silver:warm);
      }
    };
  }
  function shot(clip,size) {
    return ({follow,angle,life}) => attached(life,{follow,angle},(g,t,x,y,a,p,age) => {
      if(clip==='toothed-wheel') {
        const side = p.burstIndex%2===1?-1:1;
        plate(g,clip,(age*2.4)%1,x,y,size,side*age*8);
      } else {
        const long = clip==='alloy-lance';
        plate(g,clip,(age*4)%1,x,y,size,a);
        if (long) plate(g,'rivet',(age*4)%1,x-Math.cos(a)*36,y-Math.sin(a)*36,.75,a,.8);
      }
    });
  }
  function muzzle(args,size) {
    attached(.20,args,(g,t,x,y,a) => plate(g,'muzzle-iris',1-t,x+Math.cos(a)*20,y+Math.sin(a)*20,size*(1+.35*t),a,fade(t)));
  }
  function buff(clip,mode) {
    return {
      cast:charge(clip,.66,0),
      release(args) {
        attached(.74,args,(g,t,x,y) => {
          if (mode==='shed') {
            for (let j=0;j<4;j++) {
              const a=j*tau/4+.4, r=13+47*t;
              plate(g,clip,t,x+Math.cos(a)*r,y+Math.sin(a)*r*.48-17*Math.sin(t*Math.PI)+18*t*t,.75,a+t*1.5,fade(t));
            }
          } else if (mode==='wall') {
            for(let j=0;j<3;j++) {
              const a=(j-1)*1.86-1.57,r=39-11*Math.min(1,t*3);
              plate(g,clip,t,x+Math.cos(a)*r,y+Math.sin(a)*r*.76,.90,Math.cos(a)*.3,fade(t));
            }
          } else {
            for (const side of [-1,1])
              plate(g,clip,t,x+side*17,y+side*6-9*t,side<0?.85:.65,t*side*3.5,fade(t));
          }
        });
      }
    };
  }
  function gird(clip,counter) {
    return {
      release(args) {
        attached(counter?1.95:1.4,args,(g,t,x,y,a,p,age) => {
          if(counter) {
            if (!p.braceActive && age>.06) return;
            const span=p.braceHit?14:22;
            for (const side of [-1,1]) plate(g,clip,t,x+side*span,y+3,.76,side*.48,p.braceHit ? 1 : fade(t));
          } else {
            plate(g,'flywheel',(age*2)%1,x,p.footY??y+20,1.32,0,.78*fade(t),'under');
            plate(g,clip,t,x+Math.cos(a)*28,y+Math.sin(a)*23,.95,0,fade(t));
          }
        });
      },
      hit(args) {
        spark(args,counter?1.56:1.02,counter?warm:silver);
        if (!counter) return;
        const a=args.angle??0, caster=args.caster?.();
        if (!caster) return;
        const x=caster.waistX??caster.x, y=caster.waistY??caster.y;
        live(.18,(h,t,dt,g)=>{
          for(const side of [-1,1]) {
            const travel=21+27*t;
            plate(g,'recoil-spring',1-t,x+Math.cos(a)*travel-Math.sin(a)*side*10,
              y+Math.sin(a)*travel+Math.cos(a)*side*10,.7,a,1-t);
          }
        });
      }
    };
  }
  return {
    'pb-015':buff('armor-scale','shed'),
    'pb-032':melee('gauntlet',.96,'combo'),
    'pb-102':{cast:charge('muzzle-iris',1.28),release:a=>muzzle(a,1.18),projectile:shot('rivet',1.19),hit:a=>spark(a,a.final?1.24:.8,silver)},
    'pb-119':{cast:charge('toothed-wheel',.95),release:a=>muzzle(a,.8),projectile:shot('toothed-wheel',1.19),hit:a=>{edge(a,a.final?1.1:.83);spark(a,a.final?1.24:.88);}},
    'pb-124':melee('flywheel',1.36,'spin'),
    'pb-132':melee('ram-face',1.35,'slam'),
    'pb-151':buff('armor-scale','wall'),
    'pb-152':melee('ram-face',1.14,'head'),
    'pb-153':melee('feather-blade',1.22,'tail'),
    'pb-155':gird('crowned-guard',false),
    'pb-175':gird('recoil-spring',true),
    'pb-176':melee('vent-shard',.93,'claw'),
    'pb-177':{
      contact({x,y,angle}) {
        const dx=Math.cos(angle),dy=Math.sin(angle);
        live(.18,(h,t,dt,g)=>{
          for (let i=0;i<2;i++) {
            const d=27-i*10+4*t;
            plate(g,'sound-ridge',t,x-dx*d,y-25-dy*d,.61+i*.13,angle,1-t*t);
          }
        });
      },
      cast:charge('sound-ridge',.75,12),
      release(args) {
        const p=args.follow?.()??args, x=p.waistX??p.x, y=p.waistY??p.y, a=args.angle??0;
        live(.47,(h,t,dt,g)=>{
          for(let j=0;j<6;j++) {
            const u=t*1.75-j*.14;
            if(u<0||u>1)continue;
            const r=12+u*456;
            plate(g,'sound-ridge',u,x+Math.cos(a)*r,y+Math.sin(a)*r,.54+u*1.65,a,(1-u*u)*.94);
          }
        });
      }
    },
    'pb-178':melee('gauntlet',1.46,'meteor'),
    'pb-251':buff('toothed-wheel','shift'),
    'pb-276':{
      cast:charge('muzzle-iris',1.65,0),
      release:a=>muzzle(a,1.65),
      projectile:shot('alloy-lance',1.15),
      beam({followStart,followEnd,durationSec}) {
        live(durationSec,(h,t,dt,g)=>{
          const end=followEnd(),start=end && followStart(end);
          if(!start || !end){h.age=h.life;return;}
          const dx=end.x-start.x,dy=end.y-start.y,length=Math.hypot(dx,dy);
          if(length<1)return;
          const a=Math.atan2(dy,dx);
          // Fan the original three lance silhouettes around the one live beam.
          for (const spread of [-.16,0,.16]) {
            const angle = a + spread, ux = Math.cos(angle), uy = Math.sin(angle);
            const tipX = start.x + ux*length, tipY = start.y + uy*length;
            plate(g,'alloy-lance',t,tipX,tipY,spread===0?1.34:1.05,angle,spread===0?1:.82);
            for(let i=0;i<4;i++) {
              const d=53+i*19;
              if(d>=length)break;
              plate(g,'rivet',(t+i*.24)%1,tipX-ux*d,tipY-uy*d,.62-i*.09,angle,.84-i*.15);
            }
          }
        });
        return true;
      },
      hit:a=>spark(a,1.1,silver)
    },
    'pb-277':melee('feather-blade',1.28,'wing')
  };
}

/** Draw each move from the existing caster, emitter or confirmed contact socket. */
export function createDarkEffects(live) {
  const tau=Math.PI*2;
  const noCue=()=>{};
  function part(g,clip,t,x,y,scale=1,angle=0,alpha=1,layer='top') {
    return g.part?.('nocturne',clip,clamp(t),x,y,{scale,rotation:angle,alpha:clamp(alpha),layer});
  }
  function smoke(x,y,size) {
    live(.32,(h,t,dt,g)=>ink(g,'vanish-smoke',t,x,y,0xcdacda,size,0,1-t*t));
  }
  function contact({x,y,angle=0},size=1) {
    live(.24,(h,t,dt,g)=>part(g,'impact',t,x,y,size,angle,1-t*t));
  }
  function socket(from,x,y) {
    const at=from?.();return {x:at?.waistX??at?.x??x,y:at?.waistY??at?.y??y};
  }
  function charge(clip,size,forward=13) {
    return ({follow,x,y,windup,angle=0})=>{
      live(windup,(h,t,dt,g)=>{
        const p=socket(follow,x,y),d=forward*(.7+.3*t);
        part(g,clip,t,p.x+Math.cos(angle)*d,p.y+Math.sin(angle)*d-5,
          size*(.5+.52*t),clip==='scheme'||clip==='eclipse'?0:angle,.48+.52*t);
      });
    };
  }
  function handStrike(clip,size,twist,style) {
    return {
      cast:charge(clip,size*.80),
      release({follow,angle=0}) {
        live(.25,(h,t,dt,g)=>{
          const at=follow?.();if(!at){h.age=h.life;return;}
          const x=at.waistX??at.x,y=at.waistY??at.y;
          part(g,clip,t,x+Math.cos(angle)*14,y+Math.sin(angle)*14,size,angle+twist*(1-t),1-t*t);
        });
      },
      hit(args) {
        const {x,y,angle=0,caster,follow}=args;
        const pos=socket(follow,x,y),source=socket(caster,x-Math.cos(angle)*29,y-Math.sin(angle)*29);
        const axis=Math.atan2(pos.y-source.y,pos.x-source.x),c=Math.cos(axis),s=Math.sin(axis);
        contact({x:pos.x,y:pos.y,angle:axis},size);
        live(.29,(h,t,dt,g)=>{
          const reach=style==='slap'?12-24*(1-t)**2:6-19*(1-t)**2;
          const z=style==='slap'?-17*t:0;
          part(g,clip,t,pos.x+c*reach,pos.y+s*reach+z,size*(1.18-.21*t),axis+twist*(1-t),1-t*t);
          if(style==='cross' && t<.82)
            ink(g,'back-cut',t,pos.x,pos.y,0xf5cc83,1.23,axis-.64,1-t);
        });
      }
    };
  }
  function shadowStep(clip,scale) {
    return {
      cast({x,y}) {smoke(x,y,1.14);},
      release(){},
      hit({x,y,caster,follow,angle=0}) {
        const origin=caster?.();if(origin)smoke(origin.x,origin.y,.82);
        const p=socket(follow,x,y);
        const a=origin?Math.atan2(p.y-origin.y,p.x-origin.x):angle;
        live(.28,(h,t,dt,g)=>{
          part(g,clip,t,p.x-Math.cos(a)*6*(1-t),p.y-Math.sin(a)*6*(1-t),scale,a-.21,1-t*t);
          if(clip==='talons')ink(g,'back-cut',t,p.x,p.y,0xbc88bf,.88,a+.26,1-t);
          if(t<.65)part(g,'impact',t/.65,p.x,p.y,scale*.91,a,1-t);
        });
      }
    };
  }
  function thorns(g,t,x,y,r,count,scale) {
    for(let i=0;i<count;i++) {
      const a=i*tau/count+.3,side=Math.sin(a);
      part(g,'thorn',t,x+Math.cos(a)*r,y+side*r*.4-19*scale,scale,Math.cos(a)*.19,
        .95,side<0?'under':'top');
    }
  }
  // Used only to distinguish the first and second actual field-burst receipts.
  const firstPulses=new Set();
  return {
    'pb-049':{
      release({follow,x=0,y=0,angle=0}){
        const p=socket(follow,x,y);
        const c=Math.cos(angle),s=Math.sin(angle);
        live(.22,(h,t,dt,g)=>{
          const fade=1-t;
          if(g.under){
            const rr=20+32*t;
            g.under.ellipse(p.x,(follow?.()?.footY??p.y+24)+2,rr,rr*.42).stroke({color:0x2b104c,width:4.5,alpha:.82*fade});
            g.under.ellipse(p.x,(follow?.()?.footY??p.y+24)+2,rr*.84,rr*.35).stroke({color:0x8c4ce8,width:2.5,alpha:.76*fade});
          }
          ink(g,'vanish-smoke',t,p.x+c*12,p.y+s*10,0x3c1a66,.95*(.7+.4*t),angle,.85*fade);
          part(g,'impact',t,p.x+c*18,p.y+s*14,.85*(.65+.45*t),angle,.92*fade);
        });
      },
      projectile({follow,angle=0,life}){
        live(life,(h,t,dt,g)=>{
          const p=follow();if(!p){h.age=h.life;return;}
          const a=p.angle??angle,c=Math.cos(a),s=Math.sin(a);
          h.pts=(h.pts??[]).concat([[p.x,p.y]]).slice(-8);
          // Opaque dark-violet tapered umbra wake (normal blend only so silhouette stays crisp on bright ocean!)
          drawTaperedPixelRibbon({g,pts:h.pts,mainColor:0x6d2ce0,coreColor:0xe4c4ff,deepColor:0x17062c,headWidth:20,alpha:.94,dark:true,sparkle:false,clock:h.age});
          const pulseScale=.86+Math.min(1,h.age/.44)*1.12;
          part(g,'pulse',((h.age*4)+.45)%1,p.x-c*16,p.y-s*16,pulseScale*.76,a,.74);
          part(g,'pulse',(h.age*4)%1,p.x,p.y,pulseScale,a,.98);
          if(h.pts.length>=3){
            const [wx,wy]=h.pts[Math.floor(h.pts.length*.45)];
            ink(g,'vanish-smoke',(h.age*3)%1,wx,wy,0x3a1664,.64,a,.46);
          }
        });
      },
      hit(args){
        const p=socket(args.follow,args.x,args.y),a=args.angle??0;
        const gy=args.groundY??(p.y+24);
        const edgeX=p.x-Math.cos(a)*18,edgeY=p.y-Math.sin(a)*18+3;
        live(.28,(h,t,dt,g)=>{
          const fade=1-t*t;
          if(g.under){
            const rr=22+56*t;
            g.under.ellipse(p.x,gy+3,rr,rr*.42).stroke({color:0x18072e,width:5,alpha:.86*fade});
            g.under.ellipse(p.x,gy+3,rr*.86,rr*.36).stroke({color:0x9b5cf2,width:2.8,alpha:.88*fade});
          }
          if(t<.48)part(g,'contact-notch',t/.48,edgeX,edgeY,(args.final?1.32:1.06)*(1-.18*t),a,1-t);
          ink(g,'vanish-smoke',t,p.x,p.y,0x36145e,(args.final?1.35:1.05)*(.75+.45*t),a,.72*fade);
        });
        contact({...p,angle:a},args.final?1.58:1.12);
      }
    },
    'pb-050':{
      cast:charge('eclipse',.91),hit:noCue,
      release({zone,foe}) {
        if (!zone || !foe) return;
        this.vortex({x:zone.x,y:zone.y,radius:zone.radius,durationSec:zone.delay});
        const initiallyAsleep=foe()?.asleep;
        live(zone.delay+.18,(h)=>{
          const target=foe();
          if (zone.done && !initiallyAsleep && target?.asleep && !h.pulsed) {
            h.pulsed=true;
            this.area({x:target.x,y:target.footY});
          }
        });
      },
      vortex({x,y,radius,durationSec}) {
        live(durationSec,(h,t,dt,g)=>{
          const r=radius*(.76-.42*t);
          for(let i=0;i<5;i++){
            const a=i*tau/5+h.age*3.8,dy=Math.sin(a)*r*.48;
            part(g,'eclipse',(t*2+i*.17)%1,x+Math.cos(a)*r,y+dy-9-Math.sin(t*Math.PI)*9,
              .97,0,dy<0?.95:1,dy<0?'under':'top');
          }
        });return true;
      },
      area({x,y}) {
        live(.31,(h,t,dt,g)=>{
          if(t<.56)part(g,'impact',t/.56,x,y-8,1.34,0,1-t);
          for(let i=0;i<6;i++){
            const a=i*tau/6,r=8+(1-(1-t)**2)*32;
            part(g,'shiver',t,x+Math.cos(a)*r,y+Math.sin(a)*r*.48-8,.64-.28*t,a,1-t*t);
          }
        });return true;
      }
    },
    'pb-092':{
      release:noCue,hit:noCue,
      place({x,y,delay=.27}){
        live(delay,(h,t,dt,g)=>thorns(g,t,x,y,32+7*t,6,.46+.52*t));
      },
      burst({x,y,actionId}){
        const second=firstPulses.delete(actionId);
        if(!second){if(firstPulses.size>=16)firstPulses.delete(firstPulses.values().next().value);firstPulses.add(actionId);}
        const size=second?.74:1.16;
        live(second?.25:.32,(h,t,dt,g)=>{
          thorns(g,t,x,y,(24+24*t)*size,6,size*(1.22-.61*t));
          part(g,'impact',t,x,y-13,1.48*size,0,1-t*t);
        });
      }
    },
    'pb-112':{
      ...handStrike('talons',1.05,-.52,'rake'),
      release({follow,angle=0}){
        const at=follow?.();if(!at)return;
        smoke(at.x,at.y,.83);
        live(.21,(h,t,dt,g)=>{
          const p=follow?.();if(p)ink(g,'wingtip-wake',t,p.x,p.y,0xbb7999,1.23,angle,1-t);
        });
      }
    },
    'pb-156':handStrike('palm',1.12,-.71,'slap'),
    'pb-157':handStrike('cleaver',1.34,.6,'cross'),
    'pb-189':{
      cast:charge('scheme',1.05,0),hit:noCue,
      release({x,y,follow}) {
        live(.89,(h,t,dt,g)=>{
          const at=socket(follow,x,y);
          part(g,'scheme',t,at.x+16,at.y-20-15*t,.95,0,1-t*t);
          for(let i=0;i<4;i++){
            const u=clamp((t-i*.09)*1.6);
            if(u>0&&u<1)part(g,'shiver',u,at.x+(i-1.5)*(8+8*u),at.y-9-36*u,.52,0,1-u*u);
          }
        });
      }
    },
    'pb-190':{
      release({follow}){
        const wave=follow?.()?.groundWave;if(!wave)return;
        const pts=new Array(128), outer=new Array(128),directions=[];
        for(let i=0;i<64;i++)directions.push([Math.cos(i*tau/64),Math.sin(i*tau/64)]);
        live(wave.duration,(h,t,dt,g)=>{
          const r=wave.radius;if(r<2)return;
          // The combat test accepts abs(distance - radius) <= 34 plus the body radius.
          const edge=r+34,fade=Math.min(1,(1-t)*7),count=24;
          for(let i=0;i<64;i++){
            const [c,s]=directions[i];
            pts[i*2]=Math.round((wave.x+c*r)/2)*2;
            pts[i*2+1]=Math.round((wave.y+s*r)/2)*2;
            outer[i*2]=Math.round((wave.x+c*edge)/2)*2;
            outer[i*2+1]=Math.round((wave.y+s*edge)/2)*2;
          }
          g.under.poly(pts).stroke({color:0x442739,width:9,alpha:fade});
          g.under.poly(pts).stroke({color:0xc05a71,width:3,alpha:fade});
          g.under.poly(outer).stroke({color:0x552843,width:5,alpha:fade*.82});
          g.under.poly(outer).stroke({color:0xf1ae92,width:2,alpha:fade*.92});
          for(let i=0;i<count;i++){
            const a=i*tau/count,crest=edge-5;
            part(g,'wave-segment',(t*3+i*.16)%1,wave.x+Math.cos(a)*crest,wave.y+Math.sin(a)*crest,
              Math.min(1.12,edge*.007),a+Math.PI/2,fade,'under');
          }
        });
      },
      hit(args){contact(args,1.48);}
    },
    'pb-197':{
      cast:charge('shiver',.98),
      hit(args){
        const p=socket(args.follow,args.x,args.y),boost=(args.caster?.()?.struckAgo??Infinity)<=2;
        contact({...p,angle:args.angle},boost?1.7:1.15);
        live(boost?.45:.32,(h,t,dt,g)=>thorns(g,t,p.x,args.groundY??p.y+20,boost?32:21,boost?6:3,
          (boost?1.12:.73)*Math.sin(Math.PI*(.14+.86*t))));
      }
    },
    'pb-217':shadowStep('talons',1.29),
    'pb-281':shadowStep('palm',1.24),
    'pb-292':{
      cast:charge('jeer',1.02),release:noCue,hit:noCue,
      taunted({x,y}){
        live(.34,(h,t,dt,g)=>{
          for(let i=0;i<3;i++){
            const a=-1.8+i*.56;
            part(g,'shiver',t,x+Math.cos(a)*(21+10*t),y-34+Math.sin(a)*12,.58,a+.7,1-t*t);
          }
        });
      }
    },
    'pb-294':handStrike('hook',1.20,-.46,'chop')
  };
}

// Ghost presentation samples the simulation's sockets and events. Timers expire on the arena ticker.
export function createGhostEffects(live) {
  const tau = Math.PI * 2;
  const sprite = (g, clip, t, x, y, scale, rotation=0, alpha=1, layer='top') =>
    g.part?.('wraith', clip, clamp(t), x, y, { scale, rotation, alpha:clamp(alpha), layer });
  function smoke(g,t,x,y,scale,angle=0) {
    ink(g,'vanish-smoke',t,x,y,0xc1b0de,scale,angle,1-t*t);
  }
  function bloom(g,t,x,y,scale,angle) {
    ink(g,'hit-spark',t,x,y,0xf5d4ff,scale,angle,1-t*t);
  }
  function cue(clip,scale=.72) {
    return ({x,y,follow,angle=0,windup=.24}) => {
      live(windup,(h,t,dt,g)=>{
        const at=follow?.() ?? {x,y};
        const d=14+4*t;
        sprite(g,clip,t,at.x+Math.cos(angle)*d,at.y+Math.sin(angle)*d,
          scale*(.48+.56*t),clip==='lantern'?0:angle,Math.min(1,t*9));
      });
    };
  }
  function dash(clip,size,impactSize) {
    return {
      cast:cue(clip,size*.76),
      release({follow,angle=0}) {
        live(.27,(h,t,dt,g)=>{
          const at=follow?.(); if(!at){h.age=h.life;return;}
          const c=Math.cos(angle),s=Math.sin(angle),dist=14+7*Math.sin(Math.PI*t);
          sprite(g,clip,t,at.x+c*dist,at.y+s*dist,size,angle,1-t*t);
          if(clip==='wraith')ink(g,'wingtip-wake',t,at.x-c*10,at.y-s*10,0x95dcd0,1.22,angle,1-t);
        });
      },
      hit({x,y,follow,angle=0,hitIndex=0}) {
        const at=follow?.(); x=at?.x??x; y=at?.y??y;
        const turn=(hitIndex%2?-.17:.11);
        live(.23,(h,t,dt,g)=>{
          const push=(1-t)*(1-t)*9;
          sprite(g,clip,t,x-Math.cos(angle)*push,y-Math.sin(angle)*push,
            size*(1.18-.33*t),angle+turn,(1-t*t)*.96);
          if(t<.72)bloom(g,t/.72,x+Math.cos(angle)*5,y+Math.sin(angle)*5,impactSize,angle);
        });
      }
    };
  }
  function well(clip) {
    const chains=clip==='shackle';
    return {
      cast:cue(clip), release(){}, hit(){},
      vortex({x,y,radius,durationSec}) {
        live(durationSec,(h,t,dt,g)=>{
          const spread=radius*(.65-.28*t)*Math.min(1,.34+t*5);
          sprite(g,'shadow-seam',t,x,y,.85+1.1*Math.sin(t*Math.PI),0,.86,'under');
          for(let i=0;i<(chains?6:4);i++){
            const a=i*tau/(chains?6:4)+t*(chains?3.2:5.1);
            const dy=Math.sin(a)*spread*.43;
            sprite(g,clip,(t*2+i*.19)%1,x+Math.cos(a)*spread,y+dy-9-12*t,
              chains?.69:.67+Math.cos(a)*.09,chains?a+.4:0,dy<0?.79:1,dy<0?'under':'top');
          }
        });
        return true;
      },
      area({x,y}) {
        live(.34,(h,t,dt,g)=>{
          if(t<.51)bloom(g,t/.51,x,y-9,1.31,chains?.55:0);
          for(let i=0;i<4;i++){
            const a=i*tau/4+.35,d=9+(chains?34:29)*(1-(1-t)**2);
            sprite(g,clip,t,x+Math.cos(a)*d,y-14+Math.sin(a)*d*.5-12*t,
              .86-.46*t,chains?a-.35*t:0,1-t*t);
          }
        });return true;
      }
    };
  }
  function ambush(clip,scale) {
    return {
      cast:cue(clip,.68),
      release({x,y,follow,angle=0}) {
        // Keep the smoke at take-off and let the seam follow the existing blink.
        this.burrow({follow:() => follow?.() ?? {x,y},durationSec:.36,angle});
      },
      burrow({follow,durationSec,angle}) {
        const origin=follow();
        live(durationSec,(h,t,dt,g)=>{
          const at=follow(); if(!at){h.age=h.life;return;}
          if(t<.56)smoke(g,t/.56,origin.x,origin.y-8,1.02);
          sprite(g,'shadow-seam',(t*2)%1,at.x,at.y,scale,angle,.92,'under');
          if(clip==='lantern')sprite(g,clip,t,at.x,at.y-3,.35,0,.76);
        });return true;
      },
      erupt({x,y,angle}) {
        live(.34,(h,t,dt,g)=>{
          smoke(g,t,x,y-7,1.35);
          sprite(g,clip,t,x+Math.cos(angle)*7*t,y-8-27*(1-(1-t)**2),
            scale*.87,clip==='lantern'?0:angle-.63,1-t*t);
        });return true;
      },
      hit({x,y,angle=0}) {
        live(.20,(h,t,dt,g)=>bloom(g,t,x,y,1.02,angle));
      }
    };
  }
  return {
    'pb-038':well('lantern'), 'pb-053':well('shackle'),
    'pb-047':{
      cast:cue('curse-nail'), hit(){},
      release({x,y,follow}) {
        live(.63,(h,t,dt,g)=>{
          const at=follow?.()??{x,y};
          for(let i=0;i<3;i++){
            const a=i*tau/3+t*2.1;
            sprite(g,'curse-nail',t,at.x+Math.cos(a)*25,at.y+Math.sin(a)*10-16*t,.68,Math.cos(a)*.3,1-t*t);
          }
        });
      },
      area({x,y,radius}) {
        live(.36,(h,t,dt,g)=>{
          for(let i=0;i<8;i++){
            const a=tau*i/8,r=radius*(.18+.66*(1-(1-t)**2));
            sprite(g,'shadow-seam',t,x+r*Math.cos(a),y+18+Math.sin(a)*r*.62,.49,a+.8,1-t,'under');
          }
        });return true;
      }
    },
    'pb-133':ambush('lantern',1.13), 'pb-201':ambush('talon',1.28),
    'pb-163':dash('tongue',.93,.81), 'pb-209':dash('wraith',1.20,1.45),
    'pb-246':dash('talon',.92,1.03), 'pb-247':dash('knuckle',1.01,1.16),
    'pb-191':{
      cast:cue('jaw'),release(){},
      hit({x,y,groundY}) { this.slam({x,y:groundY ?? y}); },
      lift({follow}) {
        live(.42,(h,t,dt,g)=>{
          const at=follow?.(); if(!at|| (t>.22 && !at.airZ)){h.age=h.life;return;}
          sprite(g,'jaw',t,at.x,at.footY-at.airZ-21,1.10,0,.95);
        });
      },
      slam({x,y}){
        live(.43,(h,t,dt,g)=>{
          if (!ink(g,'slam-dust',t,x,y,0xcdaccd,1.68,0,1-t*t,'under')) {
            // Preserve the ground impact on a slow first texture load.
            for(let i=0;i<6;i++){
              const a=i*tau/6,r=8+24*t;
              g.under.rect(Math.round(x+Math.cos(a)*r),Math.round(y+Math.sin(a)*r*.4),5,3)
                .fill({color:0xd3adc4,alpha:1-t});
            }
          }
          if(t<.53)bloom(g,t/.53,x,y-7,1.55,-.5);
        });return true;
      }
    },
    // The original smoke, travel and contact slash remain in shadowSneakInk.
    'pb-248':{
      burrow({follow,durationSec,angle}) {
        live(durationSec,(h,t,dt,g)=>{
          const at=follow(); if(!at){h.age=h.life;return;}
          sprite(g,'shadow-seam',t,at.x,at.y+1,.90+.16*Math.sin(Math.PI*t),angle,.85,'under');
        });return true;
      },
      erupt({x,y,angle}) {
        const c=Math.cos(angle),s=Math.sin(angle);
        live(.30,(h,t,dt,g)=>{
          for(const side of [-1,1]){
            const d=6+10*t;
            const bx=x+c*d-s*side*(4+8*t),by=y+s*d+c*side*(4+8*t)-5;
            // The diagonal tips clear the feet first; the contact slash stays in front.
            if(t<.68)sprite(g,'shadow-seam',t,bx,by-18*t,.72-.23*t,angle-.82*side,1-t*t,'under');
            else g.under.rect(Math.round(bx),Math.round(by-14*t),3,2).fill({color:0xb998c7,alpha:(1-t)*2});
          }
        });return true;
      }
    },
    'pb-245':{
      cast:cue('shadow-seam',.70),
      release({x,y}) { this.vanish({x,y}); },
      hit({x,y,groundY,angle=0,caster}) {
        const footY=groundY ?? y;
        const from=caster?.();
        this.backstab({x,y:footY,fromX:from?.x ?? x,fromY:from?.footY ?? footY,angle});
      },
      vanish({x,y}) {live(.33,(h,t,dt,g)=>smoke(g,t,x,y-17,1.39));},
      backstab({x,y,fromX,fromY,angle=0}) {
        live(.29,(h,t,dt,g)=>{
          smoke(g,t,fromX,fromY-18,.89);
          ink(g,'back-cut',t,x,y-23,0xf3c7ef,1.69,angle+.44,1-t*t);
          if(t<.53)bloom(g,t/.53,x,y-22,1.14,angle);
        });
      }
    }
  };
}

// Every position is sampled from the existing battle view. These scripts only paint.
export function createPsionicEffects(live) {
  const part=(g,clip,phase,x,y,scale=1,rotation=0,alpha=1,layer='top',tint=0xffffff)=>
    g.part?.('psion',clip,clamp(phase),x,y,{scale,rotation,alpha,layer,tint});
  const tau=Math.PI*2;
  const fade=t=>Math.min(1,t*12,(1-t)*5);
  const point=(follow,x,y)=>{
    const at=follow?.();
    return at ? {x:at.waistX??at.x,y:at.waistY??at.y,foot:at.footY??at.y+18} : {x,y,foot:y+18};
  };
  function self(draw,duration) {
    return {
      release({follow,x,y,angle=0}) {
        live(duration,(h,t,dt,g)=>draw(g,point(follow,x,y),t,angle,fade(t)));
      }
    };
  }
  function barrier(clip,count,radius,standing) {
    const screen=clip==='screen';
    return self((g,p,t,angle,alpha)=>{
      const open=Math.min(1,t*4),turn=t*.56;
      for (let i=0;i<count;i++) {
        const a=i*tau/count+turn, near=Math.sin(a);
        const x=p.x+Math.cos(a)*radius*open, y=p.foot-17+near*10-open*(standing?13:3);
        part(g,clip,(t+i/count)%1,x,y,(screen ? 0.89 : standing ? 0.64 : 0.45)*open,standing?Math.cos(a)*.08:a+.82,
          alpha*(near<0 ? (screen ? 0.86 : 0.62) : 0.96),near<0?'under':'top',screen ? 0xc196ff : 0xffffff);
      }
    },.81);
  }
  function ornament(clip,x,y,g,t,alpha,scale) {part(g,clip,(t*1.5)%1,x,y,scale,0,alpha);}
  const effects={
    'pb-005':self((g,p,t,a,alpha)=>{
      const c=Math.cos(a),s=Math.sin(a);
      for(let i=0;i<3;i++){
        const phase=clamp(t*1.55-i*.16),d=10+i*8+phase*25;
        part(g,'swift',phase,p.x-c*d,p.foot-7-s*d,0.46+i*.09,a,alpha*(1-phase*.52),'under');
      }
    },.52),
    'pb-008':self((g,p,t,a,alpha)=>{
      const close=Math.min(1,t*2.8);
      part(g,'lens',t,p.x,p.y-9-15*close,.80-.22*close,0,alpha);
      for(const side of [-1,1])part(g,'seal',t,p.x+side*(25-14*close),p.y+5,0.33,0,alpha*.78);
    },.86),
    'pb-017':barrier('ward',5,30,true),
    'pb-034':self((g,p,t,a,alpha)=>{
      const turn=t*tau*.67;
      for(const side of [-1,1]){
        const rx=Math.cos(turn)*33*side,ry=Math.sin(turn)*13*side;
        part(g,side<0?'seal':'spindle',t,p.x+rx,p.y+ry-7,side<0 ? 0.76 : 0.69,side>0?-1.2:0,alpha,ry<0?'under':'top',0xd5b2ff);
      }
      if(t>.32)ornament('prayer',p.x,p.y-32,g,t,alpha,.62);
    },.85),
    'pb-039':self((g,p,t,a,alpha)=>{
      for(let i=0;i<3;i++){
        const ang=i*tau/3-.76+t*.47;
        const d=31+12*Math.sin(Math.PI*t);
        ornament('nova-star',p.x+Math.cos(ang)*d,p.y-5+Math.sin(ang)*d*.63,g,t+i*.17,alpha,i===1?.86:.70);
      }
    },.92),
    'pb-129':self((g,p,t,a,alpha)=>{
      part(g,'prayer',t,p.x,p.y-12-20*t,.77,0,alpha);
      for(const side of [-1,1])part(g,'star',t,p.x+side*(24-10*t),p.y-10-14*t,.29,0,alpha*.8);
    },.85),
    'pb-142':self((g,p,t,a,alpha)=>{
      for(let i=0;i<3;i++){
        const ang=i*tau/3+3.6*t, r=35+6*Math.sin(Math.PI*t);
        const x=p.x+Math.cos(ang)*r,y=p.foot-15+Math.sin(ang)*17;
        part(g,'drowse',t,x,y,.61,ang-.7,alpha);
        part(g,'prayer',t,x+Math.cos(ang)*5,y-5,.21,0,alpha*.89);
      }
    },.81),
    'pb-164':barrier('screen',4,46,true),
    'pb-226':self((g,p,t,a,alpha)=>{
      const c=Math.cos(a),s=Math.sin(a);
      const close=clamp((t-.46)/.45),offset=27*(1-close);
      part(g,'mirror',t,p.x+c*offset,p.y+s*offset,1.14-.53*close,0,alpha);
      if(close>0)for(const side of [-1,1])part(g,'ward',t,p.x+side*21*close,p.foot-12,.4*close,side*.36,alpha);
    },.88),
    'pb-228':self((g,p,t,a,alpha)=>{
      const side=Math.cos(a)<0?-1:1;
      for(let i=0;i<3;i++){
        const u=clamp(t*1.45-i*.22);
        const x=p.x+side*(26+22*Math.sin(u*Math.PI*.55));
        if(u>0 && u<1)part(g,'drowse',u,x,p.foot-20-31*u*u,.46+.23*u,-side*.28*u,alpha*(1-u*u));
      }
    },1.05)
  };
  // Each bolt reads the real missile position. The cast ornament remains at the caster.
  function missile({charge,shot,scale=0.68,fan=1,tint=0xffffff,tail='pulse',burst=0.78,beamTail=false}) {
    return {
      cast({follow,x,y,angle=0,windup=.38}) {
        live(windup,(h,t,dt,g)=>{
          const p=point(follow,x,y),c=Math.cos(angle),s=Math.sin(angle);
          for(let i=0;i<fan;i++){
            const side=(i-(fan-1)*.5)*10;
            part(g,charge,t,p.x+c*(15+5*t)-s*side,p.y+s*(15+5*t)+c*side-3,
              scale*(.48+.44*t),charge==='spindle'?angle:0,Math.min(1,t*12), 'top',tint);
          }
        });
      },
      release({follow,x,y,angle=0}){
        const p=point(follow,x,y),c=Math.cos(angle),s=Math.sin(angle);
        live(.105,(h,t,dt,g)=>part(g,tail,t,p.x+c*(20+9*t),p.y+s*(20+9*t),.57-.19*t,angle,1-t*t,'top',tint));
      },
      projectile({follow,angle=0,life=1.2}){
        live(life,(h,t,dt,g)=>{
          const p=follow?.();if(!p){h.age=h.life;return;}
          const a=p.angle??angle,c=Math.cos(a),s=Math.sin(a);
          h.pts=(h.pts??[]).concat([[p.x,p.y]]).slice(-7);
          drawTaperedPixelRibbon({g,pts:h.pts,mainColor:tint??0xd0a4ff,coreColor:0xffffff,deepColor:0x4b2478,headWidth:14,alpha:.86,sparkle:false,clock:h.age});
          part(g,tail,(h.age*4)%1,p.x-c*18,p.y-s*18,scale*.58,a,.78,'top',tint);
          part(g,shot,(h.age*2.9)%1,p.x,p.y,scale,a,1,'top',tint);
        });
      },
      hit({x,y,angle=0,final=false,caster}){
        const origin=beamTail && caster?.();
        const dx=origin?x-origin.x:Math.cos(angle)*64,dy=origin?y-origin.y:Math.sin(angle)*64;
        const distance=Math.max(1,Math.hypot(dx,dy));
        live(.29,(h,t,dt,g)=>{
          if (beamTail && h.age<0.12) {
            const fade=1-h.age/.12, reach=Math.min(92,Math.max(0,distance-16))*(.38+.62*fade);
            const sx=x-dx/distance*reach,sy=y-dy/distance*reach;
            drawTaperedPixelRibbon({g,pts:[[sx,sy],[(sx+x)*.5,(sy+y)*.5],[x,y]],mainColor:0x60b9d6,coreColor:0xe9fff6,deepColor:0x1a5678,headWidth:11*fade,alpha:fade,sparkle:false,clock:h.age});
          }
          if(h.age<.09)part(g,shot,t,x-Math.cos(angle)*10,y-Math.sin(angle)*10,scale*(1-h.age/.09),angle,1,'top',tint);
          part(g,'shock',t,x,y,(final?1.20:1)*burst,angle,1-t*t,'top',tint);
        });
      }
    };
  }
  Object.assign(effects,{
    'pb-071':missile({charge:'drowse',shot:'dream',fan:3,scale:.63,tail:'drowse',tint:0xe8bdff,burst:.64}),
    'pb-086':missile({charge:'eye',shot:'pulse',scale:.83,tail:'lens',burst:.90}),
    'pb-114':missile({charge:'lens',shot:'lumen',fan:3,scale:.64,tail:'pulse',tint:0xc0fff2,burst:.70,beamTail:true}),
    'pb-118':missile({charge:'star',shot:'comet',scale:1.02,tail:'spindle',tint:0xffdfc7,burst:1.34}),
    'pb-169':missile({charge:'prayer',shot:'lumen',scale:.89,tail:'star',tint:0xfff8da,burst:.89}),
    'pb-180':missile({charge:'mirror',shot:'mirror',scale:.77,tail:'lumen',burst:.93}),
    'pb-215':missile({charge:'spindle',shot:'spindle',fan:4,scale:.72,tail:'spindle',tint:0xffabd9,burst:.86})
  });
  effects['pb-118'].cast=({follow,foe,x,y,angle=0,windup=.56})=>{
    const origin=point(follow,x,y),target=foe?.();
    const tx=target?.x??origin.x+Math.cos(angle)*75,ty=target?.footY??target?.y??origin.y+Math.sin(angle)*75;
    live(windup,(h,t,dt,g)=>{
      const p=point(follow,x,y),radius=43-18*t*t,alpha=Math.min(1,t*9);
      part(g,'nova-star',t,p.x+Math.cos(angle)*22,p.y+Math.sin(angle)*22-6,.60+.19*t,0,alpha);
      for(let i=0;i<3;i++){
        const a=i*tau/3-.69+t*.28;
        part(g,'nova-star',t,tx+Math.cos(a)*radius,ty-9+Math.sin(a)*radius*.51,.43+.13*t,0,alpha);
      }
    });
  };
  effects['pb-213']={
    ...missile({charge:'lens',shot:'spindle',scale:.54}),
    release(){},
    hit({x,y,angle=0}){
      live(.32,(h,t,dt,g)=>{
        const dy=3+(1-Math.min(1,t*4))*14+Math.max(0,t-.5)*13;
        for (const [clip,sign] of [['upper',-1],['lower',1]]) {
          g.part?.('fangs',clip,t,x,y+sign*dy,{scale:1.03,rotation:Math.sin(angle)*.25,tint:0xef95ed,alpha:1-t*t});
        }
        part(g,'shock',t,x,y,.79,angle,1-t*t);
      });
    }
  };
  effects['pb-324']={
    cast:missile({charge:'seal',shot:'spindle',scale:.76}).cast,
    release({follow,x,y,angle=0}) {
      live(.22,(h,t,dt,g)=>{
        const p=point(follow,x,y),c=Math.cos(angle),s=Math.sin(angle);
        part(g,'pulse',t,p.x+c*19,p.y+s*19,.83,angle,1-t);
        part(g,'swift',t,p.x-c*17,p.y-s*17,.72,angle,1-t);
      });
    },
    hit:missile({charge:'seal',shot:'pulse',scale:.84,burst:1.12}).hit
  };
  // The capture and slam come from TK_LIFT and TK_SLAM_HIT. A missed charge leaves only its reticle.
  effects['pb-071'].release=({x,y,zone,foe})=>{
    if (!zone || !foe) return;
    live(zone.delay,(h,t,dt,g)=>{
      const target=foe();
      if (!target || !target.asleep) return;
      const a=Math.atan2(target.y-y,target.x-x);
      part(g,'dream',t,x+(target.x-x)*t,y+(target.y-y)*t,.78,a);
    });
  };
  effects['pb-216']={
    cast:missile({charge:'seal',shot:'pulse',scale:.76}).cast,
    release({zone,foe}) {
      if (!zone || !foe) return;
      live(zone.move.crownBeats.at(-1),(h,t,dt,g)=>{
        const target=foe();
        if (!target || zone.done) return;
        bindTarget(g,target,h.age,true);
      });
    },
    hit({x,y,groundY,final,follow}) {
      if (final) slamInk(live,x,groundY ?? y,follow);
      else live(.13,(h,t,dt,g)=>{
        const at = follow?.() ?? {x,y};
        ink(g,'hit-spark',t,at.x,at.y,0xe2baff,.84,0,1-t);
      });
    }
  };
  return effects;
}
