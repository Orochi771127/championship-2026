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

// The expanding mask uses the simulation polygon even between animation cels.
export function ultimateFloor(g,w,left,warning,field) {
  if (!warning && w.age>=.66) return;
  const tide=field===shore, lava=field===rock;
  g.poly(w.areas[0]).fill({color:!warning?0x28314c:tide?0x083868:lava?0x502039:0x542036,alpha:.92});
  if (warning && left<w.windup) {
    const [fill]=bossFill(w,unit(1-left/w.windup));
    g.poly(fill.flatMap(p=>[p.x,p.y])).fill({color:tide?0x118eca:lava?0xce3818:0xc83a1b,alpha:.56});
  }
}

export function createUltimate() {
  let block=null, cue=null;
  function draw(g,k,w,age) {
    if(age>=.66) return;
    const tell=age<0, t=tell?unit(1+age/w.windup):1;
    const charge=unit((t-.3125)/.6875)**1.65;
    const hole=!tell && block?.serial===w.serial ? block : null;
    const clear=(x,y)=>hole && Math.hypot(x-hole.x,y-hole.y+36)<213;
    const focus=g.partnerWaist;
    const px=focus?.waistX??g.player.x,py=focus?.waistY??g.player.y-54;
    const tile=g.mat?.stamp;
    const pack=k.packs[0], tide=pack==='boss-tide', lava=pack==='boss-caldera';
    const plume=tide?'geyser':lava?'vent':'briar';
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

    // Each elemental crest follows the exact perimeter. Animate adjacent pieces one
    // or two cels apart. A separate, shorter front follows the fill clock.
    if(tile) {
      const edge=(r,n,front)=>{
        for(let i=0;i<n;i++) {
          const a=tau*i/n,x=cx+rx*r*Math.cos(a),y=cy+ry*r*Math.sin(a);
          if(clear(x,y)) continue;
          const size=front?0:y<cy-180?0:y<cy+160?1:2;
          const f=tell?(g.still?1:Math.min(2,Math.floor(t*2+i%3*.3))):Math.min(5,2+Math.floor(age*6+i%3*.43));
          tile(pack,'rim'+size,f,x,y+9,front?.5:1);
        }
      };
      edge(w.reach-.086,58,false);
      if(tell && charge>.05) edge((w.reach-.07)*charge,Math.ceil(46*charge),true);
      for(let i=0;i<36;i++) {
        const a=i*2.4, r=Math.sqrt((i+.5)/36)*.80;
        const x=cx+rx*w.reach*r*Math.cos(a), y=cy+ry*w.reach*r*Math.sin(a);
        if(clear(x,y)) continue;
        const f=tell?(r<charge?1:0):Math.min(5,2+Math.floor(age*7+i%2*.35));
        tile(pack,'seam'+(i%2),f,x,y,tide && !tell?1:.25);
      }
    }
    cue=guardCue(g.state,g.player);
    if(cue!==null || hole && age<.41) {
      const size=hole?1:Math.min(2,Math.floor(cue*3));
      const f=hole?Math.min(5,2+Math.floor(age*10)):cue>.73?0:1;
      const y=Math.min(py,(focus?.bottom??Infinity)-[82,103,131][size]);
      g.part('boss-common/aegis'+size,f/6,px,y,3,1,3000);
    }
    // Three staggered terraces of native-size, foot-anchored cels.
    for(let i=0;i<24;i++) {
      const row=i<5?0:i<13?1:2,n=[5,8,11][row];
      const a=i*tau/n+row*.71+.13*Math.sin(i*7);
      const r=[.31,.54,.78][row]+.055*Math.sin(13*i);
      let x=cx+rx*r*w.reach*Math.cos(a),y=cy+ry*r*w.reach*Math.sin(a);
      const size=y<cy-170?0:y<cy+100?1:i%4===1?1:2;
      const pad=[68,98,132][size];
      for(let attempt=0;attempt<32 && plant(cx+Math.abs(x-cx)+pad,cy+Math.max(Math.abs(y-cy-2*pad),Math.abs(y-cy)+pad*.2))>w.reach*.995;attempt++) {
        x+=(cx-x)*.05;y+=(cy-y)*.05;
      }
      if(clear(x,y)) continue;
      const local=age-.047*row;
      const f=tell?Number(!tide && charge>r && i%3===1):local<0?1:local<.18?2:local<.29?3:local<.39?4:5;
      if(local>.55) continue;
      const cover=y>=cy && y-cy<230 && Math.abs(x-cx)<176;
      if(tile && (tell || local<.44)) {
        const split=tell?(r<charge?1:0):Math.min(5,2+Math.floor(Math.max(local,0)*8));
        tile(pack,'seam'+size,split,x,y+15,tell&&r>charge?.5:1);
      }
      g.stand(pack+'/'+plume+size,f/6,x,y,i%2?3:-3,cover?.25:tell?.5:1,y);
    }
  }
  return {
    draw, cue:()=>cue, shielded:()=>cue!==null || Boolean(block),
    observe(event,state) {
      if(event.type==='GUARD_BLOCK' && event.side==='player' && state?.impact?.shape==='ALL' && state.impact.age<.05)
        block={serial:state.impact.serial,x:event.x,y:event.y};
    },
    reset(state) {
      cue=null;
      if(!state.impact) block=null;
    },
    dispose(){ block=null; }
  };
}
