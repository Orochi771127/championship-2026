import { goodnight } from './dataArenaBossLamp.js';
import { spearfall } from './dataArenaBossSpear.js';
import { whiteout } from './dataArenaBossOath.js';
import { bossContains, bossFill, court } from '../../modes/dataArena/dataArenaBossFight.js';


const tau = 2*Math.PI;
const unit = n => Math.min(1,Math.max(0,n));
const ease = n => 1-(1-unit(n))**3;
// Tint shifted copies of the current cel behind it. The untouched central
// sprite occludes their interiors, including during a directional change.
export function createTierEdge(PIXI,parent,sprite,tier,still) {
  const rank=['NORMAL','HARD','HELL','APEX'].indexOf(tier);
  if(rank<1) return null;
  const color=[0,0xffcf56,0xff532e,0xff167e][rank];
  // Project only the actor's current alpha onto one PB grid. The four
  // offsets share a single backing store, including while the actor leans.
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=256;
  const ctx=canvas.getContext('2d');
  ctx.imageSmoothingEnabled=false;
  const texture=PIXI.Texture.from(canvas,true);
  texture.source.scaleMode='nearest';
  const edge=new PIXI.Sprite(texture);
  edge.label='gatekeeper edge';
  edge.scale.set(3);
  edge.pivot.set(128,192);
  edge.visible=false;
  parent.addChildAt(edge,parent.getChildIndex(sprite));
  return {
    sync(time,alive) {
      const tex=sprite.texture,img=tex.source.resource;
      edge.visible=Boolean(alive && sprite.visible && sprite.alpha>.5 && img?.width);
      if(!edge.visible) return;
      edge.alpha=still?.5:rank===3?1:.5;
      const dx=Math.round(parent.x/3)*3-parent.x,dy=Math.round(parent.y/3)*3-parent.y;
      edge.position.set(dx,dy);
      const box=tex.trim??tex.orig, f=tex.frame;
      const x=box.x-sprite.anchor.x*tex.orig.width,y=box.y-sprite.anchor.y*tex.orig.height;
      ctx.clearRect(0,0,256,256);
      ctx.save();
      ctx.translate(128+(sprite.x-dx)/3,192+(sprite.y-dy)/3);
      // Sample the existing body, never apply its continuous transforms to
      // a part node. Snap the halo offsets on the destination side.
      const c=Math.cos(sprite.rotation),s=Math.sin(sprite.rotation);
      for(const [u,v] of [[rank,0],[-rank,0],[0,rank],[0,-rank]]) {
        ctx.save();
        ctx.translate(u,v);
        ctx.transform(c*sprite.scale.x/3,s*sprite.scale.x/3,-s*sprite.scale.y/3,c*sprite.scale.y/3,0,0);
        ctx.drawImage(img,f.x,f.y,f.width,f.height,x,y,box.width,box.height);
        ctx.restore();
      }
      ctx.restore();
      ctx.globalCompositeOperation='source-in';
      ctx.fillStyle='#'+color.toString(16);
      ctx.fillRect(0,0,256,256);
      ctx.globalCompositeOperation='source-over';
      texture.source.update();
    },
    destroy(){edge.destroy();texture.destroy(true);canvas.width=canvas.height=0;}
  };
}
const {x:cx,y:cy,rx,ry} = court;
const plant=(x,y)=>Math.hypot((x-cx)/rx,(y-cy)/ry);
const shore = 'field_zb02_01', rock = 'field_zb03_01';

// The last 450 ms are absolute even when the rest of the gesture speeds up.
export function guardCue(state,player) {
  const w=state.warning;
  if(w?.shape!=='ALL' || state.left>.45+1e-9 || state.left<=0 || !bossContains(w,player)) return null;
  return unit(state.left/.45);
}

export function ultimateGesture(state,field) {
  const w=state.warning??state.impact;
  if(w?.shape!=='ALL' || state.action==='DOWN' || state.action==='REST') return null;
  const t=state.warning ? 1-state.left/w.windup : 1;
  const a=state.impact?.age??0;
  const pose=(pose,phase,angle=Math.PI/2)=>({pose,phase,angle});
  if(t<.06) return pose('idle',0);
  if(field===shore) return t<1 ? pose('melee',.55*ease((t-.06)*4)) : pose('special',.18+a);
  if(field===rock) {
    // Left leg loaded, then MA34's raised muzzle and forward strike.
    const angle=Math.PI*.75;
    if(t<.36) return pose('move',1,angle);
    return pose('ranged',t<1 ? .18*ease((t-.36)*6) : .34+.35*ease(a*5),angle);
  }
  return pose('special',t<.31 ? .31*ease((t-.06)*5) : .54);
}

export function ultimatePose(sprite,state,field,still) {
  const w=state.warning??state.impact;
  const t=state.warning ? 1-state.left/w.windup : 1;
  const tex=sprite.texture, box=tex.trim??tex.orig;
  sprite.x-=(box.x+box.width*.5-sprite.anchor.x*tex.orig.width)*sprite.scale.x;
  sprite.y-=(box.y+box.height-sprite.anchor.y*tex.orig.height)*sprite.scale.y;
  const a=state.impact?.age??0;
  if(field===shore && t<1) {
    const dive=ease((t-.14)/.19);
    sprite.alpha*=1-dive;
    if(!still) sprite.y+=92*dive;
  }
  if(still) return;
  const recoil=(1-unit(a/.32))**2;
  if(field===shore && t===1) sprite.y+=82*recoil-14*Math.sin(Math.PI*unit(a/.32));
  if(field===rock) {
    const lean=t<1 ? ease((t-.08)*4)*(1-unit(1-state.left/.16)**3) : 0;
    sprite.rotation+=.19*lean-(t===1?.21*recoil:0);
    sprite.x+=21*lean;
    sprite.y+=58*lean;
  } else if(field!==shore) {
    const lift=ease((t-.06)*6)*(1-ease((t-.29)*16));
    sprite.y+=t===1 ? 36*recoil : 32*ease((t-.29)*20)-14*lift;
  }
}

// The tiled pass needs only a stationary undercoat. Polygon-only consumers
// still receive the continuous warning extent and the spent footprint.
export function ultimateFloor(g,w,left,warning,field) {
  if(!warning && w.age>=.66) return;
  const color=field===shore?0x0b1637:field===rock?0x260f24:0x281529;
  if(g.tiled===true) {
    g.poly(w.areas[0]).fill({color,alpha:warning || w.age<.4 ? .5 : .25});
    return;
  }
  g.poly(w.areas[0]).fill({color:warning ? 0x542036 : 0x281529,alpha:.25});
  if(warning && left<w.windup) {
    const [front]=bossFill(w,unit(1-left/w.windup));
    g.poly(front.flatMap(p=>[p.x,p.y])).fill({color:0xc83a1b,alpha:.25});
  }
}

// Each surface advances one 80-texel patch at a time. Different arrival
// times follow the roots, breakers or basalt faults, inside the same mask.
function surface(g,pack,w,age,t) {
  const tile=g.mat?.stamp;
  if(!tile) {
    // Without a compositing surface use only the inner strip, where
    // uncropped tiles fit at every tier. Reserve the rest for the walls.
    for(let i=-1;i<=1;i++)
      g.part(pack+'/bed'+(1+i),age<0?t*.5:.5,cx+240*i,cy,3,.5);
    return;
  }
  const tide=pack==='boss-tide', lava=pack==='boss-caldera';
  for(let j=-3;j<=3;j++) for(let i=-5;i<=5;i++) {
    const x=cx+240*i, y=cy+240*j;
    const r=plant(x,y)/w.reach;
    if(r>1.34) continue;
    const variant=(i*i+7*i+17*j+2*i*j+61)%3;
    const lag=tide ? .04*Math.abs(j) : lava ? .08*Math.abs((i+j)%2) : variant*.035;
    const ahead=t-r*.80-lag;
    const f=age>=0 ? age<.28?3:age<.43?4:5
      : ahead<-.12?0:ahead<0?1:ahead<.09?3:2;
    // Only outward-facing endcaps may have a torn edge. Keep the same
    // alpha at both sides of every seam, including across animation cels.
    const key=r>.96 && Math.abs(i)>=3?'edge':'bed'+variant;
    tile(pack,key,f,x,y,.5,i<0 && key==='edge');
  }
  // Low ridges follow the true boundary even before the front gets there.
  for(let i=0;i<56;i++) {
    const a=tau*i/56;
    const x=cx+rx*(w.reach-.027)*Math.cos(a), y=cy+ry*(w.reach-.027)*Math.sin(a);
    const frame=age<0 ? g.still?1:1+((i+Math.floor(t*7))%3===0?1:0) : Math.min(5,2+Math.floor(age*6+i%3*.35));
    tile(pack,'rim'+(y<cy-180?0:y<cy+160?1:2),frame,x,y+12);
  }
}

// The ward is in front of the current drawn torso, leaving the head and
// the overhead meter in the pocket. Only its four axial poses turn.
export function ward(g,size,frame) {
  const p=g.player, focus=g.partnerWaist, x=focus?.waistX??p.x, y=focus?.waistY??p.y-42;
  const dx=g.body.x-p.x,dy=g.body.y-p.y;
  const side=Math.abs(dx)>Math.abs(dy);
  const dir=side?Math.sign(dx):dy>0?1:-1;
  const ox=side?dir*Math.max(116,(focus?.halfWidth??0)+64):0;
  const oy=side?0:dir*(dir<0?Math.max(133,(focus?.topOffset??0)+92):99);
  const flip=!side && dir>0;
  const atX=x+ox,atY=y+oy;
  if(frame<6) g.part('boss-common/ward'+size,frame/6,atX,atY,3,1,3000,
    side?dir*Math.PI/2:flip?Math.PI:0);
  return {x:x+ox*.37,y:y+oy*.37};
}

// Positions are fractions of the current tier's footprint. Author in depth
// order, independent of the order in which the three waves break ground.
const forest=[
  [-.49,-.39,2],[-.12,-.46,1],[.28,-.42,1],[.58,-.29,2],
  [-.78,-.01,2],[-.41,.05,1],[-.05,-.04,0],[.39,.06,1],[.79,.01,2],
  [-.69,.46,2],[-.30,.36,1],[.07,.42,0],[.46,.39,1],[.78,.5,2],
  [-.46,.78,2],[-.08,.92,1],[.35,.86,2]
];
const faults=[
  [-.49,-.30,2],[-.09,-.44,1],[.33,-.35,2],
  [-.74,.08,2],[-.33,-.04,1],[.09,.08,0],[.54,-.03,1],[.84,.13,2],
  [-.82,.49,2],[-.49,.32,1],[-.12,.41,0],[.29,.28,1],[.68,.44,2],
  [-.49,.73,2],[-.18,.84,1],[.23,.92,1],[.56,.72,2]
];
const banks=[
  [.19,-.36,0],[.61,-.23,1],[.93,.01,2],
  [.20,.12,0],[.59,.26,1],[.88,.42,2],
  [.16,.53,0],[.54,.65,1],[.82,.76,2],[.24,.95,2]
];

function surge(g,pack,w,age) {
  const tide=pack==='boss-tide', lava=pack==='boss-caldera';
  const rows=tide?banks:lava?faults:forest;
  const width=rx*w.reach,depth=ry*w.reach;
  // All walls fold on a common clock. The leading rows break through
  // just before contact. No second timer or frame-rate dependent motion.
  if(age<-.12 || age>=.61) return;
  function raise(x,y,group,variant,mirror,delay=0) {
    const at=group*.077+delay, local=age-at;
    if(local<-.12) return;
    const frame=local<-.06?0:local<0?1:age<.285?2:age<.39?3:age<.49?4:5;
    const amount=g.still?1:ease((local+.11)/.21);
    if(tide) x+=Math.sign(x)*(1-amount)*.34;
    else if(!lava) {
      x*=1+.20*(1-amount);
      y+=.16*(1-amount);
    }
    g.wall(pack,'wall'+variant,frame,cx+x*width,cy+y*depth,mirror);
  }
  for(let i=0;i<rows.length;i++) {
    const [x,y,group]=rows[i];
    if(tide) {
      for(const sign of [-1,1]) {
        const near=group===0 && age>.19 && !g.still ? .065*ease((age-.19)/.12) : 0;
        raise(sign*(x+near),y+(sign>0 ? .045 : 0),group,(i+group)%2,sign===1);
      }
    } else if(lava) {
      raise(x,y,group,i%2,x>0,.019*(i%4));
    } else {
      raise(x,y,group,i%3===1?1:0,x>0);
    }
  }
  if(lava) raise(0,.19,2,2,false,.076);
  if(tide && age>=.08 && age<.38) {
    const f=Math.min(5,Math.floor((age-.08)/.05));
    for(const side of [-1,1]) g.wall(pack,'thunder',f,cx+side*162,cy+108,side===1);
  }
}

export function createUltimate() {
  let block=null, cue=null;
  function draw(g,k,w,age) {
    if(age>=.66) return;
    const tell=age<0, t=tell?unit(1+age/w.windup):1;
    const hole=!tell && block!==null && block.serial===w.serial;
    const tile=g.mat?.stamp;
    const pack=k.packs[0], tide=pack==='boss-tide', lava=pack==='boss-caldera';
    if(pack==='boss-night') goodnight(g,w,age,t);
    else if(pack==='boss-spear') spearfall(g,w,age,t);
    else if(pack==='boss-oath') whiteout(g,w,age,t);
    else surface(g,pack,w,age,t);
    if(tide && tell && t>.16) {
      const lap=unit((t-.18)/.82);
      const a=g.still?0:tau*(lap-.055*Math.sin(lap*tau));
      const r=unit((t-.18)*6)*unit((1-t)*6);
      const f=t<.28?0:t<.35?1:t<.85?2:t<.94?3:t<.98?4:5;
      g.part(pack+'/fin0',f/6,cx+324*r*Math.cos(a),cy+195*r*Math.sin(a),3,1,1890);
      for(let j=1;j<=5;j++) {
        const q=a-.16*j;
        tile?.(pack,'seam1',5,cx+324*r*Math.cos(q),cy+195*r*Math.sin(q),.5);
      }
    }
    if(lava && tell && g.waist) {
      g.part(k.orb,t,g.waist.waistX-16,g.waist.waistY-4,3,1,1890);
    }
    cue=guardCue(g.state,g.player);
    if(pack!=='boss-oath' && pack!=='boss-spear' && pack!=='boss-night') surge(g,pack,w,age);
    if(cue!==null || hole) {
      const size=hole?1:Math.min(2,Math.floor(cue*3));
      const f=hole?2+Math.floor(age*10):cue>.73?0:1;
      const pocket=ward(g,size,f);
      if(hole) g.mat?.shelter(pocket.x,pocket.y);
    }
  }

  return {
    draw, cue:()=>cue, shielded:()=>cue!==null || Boolean(block),
    observe(event,state) {
      if(event.type==='GUARD_BLOCK' && event.side==='player' && state?.impact?.shape==='ALL' && state.impact.age<.05)
        block={serial:state.impact.serial};
    },
    reset(state) {
      cue=null;
      if(!state.impact) block=null;
    },
    dispose(){ block=null; }
  };
}
