import { bossContains, bossFill, court } from '../../modes/dataArena/dataArenaBossFight.js';
import { createPbPixelBrush } from './dataArenaPbPixelBrush.js';

const tau = 2*Math.PI;
const unit = n => Math.min(1,Math.max(0,n));
const ease = n => 1-(1-unit(n))**3;
// Tint shifted copies of the current cel behind it. The untouched central
// sprite occludes their interiors, including during a directional change.
export function createTierEdge(PIXI,parent,sprite,tier,still) {
  const rank=['NORMAL','HARD','HELL','APEX'].indexOf(tier);
  if(rank<1) return null;
  const color=[0,0xffcf56,0xff532e,0xff167e][rank];
  const ring=new PIXI.Container({label:'gatekeeper edge'});
  parent.addChildAt(ring,parent.getChildIndex(sprite));
  const copies=Array.from({length:4},()=>ring.addChild(new PIXI.Sprite(sprite.texture)));
  const dust=ring.addChild(new PIXI.Graphics());
  const filter=new PIXI.ColorMatrixFilter();
  filter.matrix=[0,0,0,0,(color>>16)/255,0,0,0,0,(color>>8&255)/255,0,0,0,0,(color&255)/255,0,0,0,1,0];
  ring.filters=[filter];
  return {
    sync(time,alive) {
      ring.visible=alive && sprite.visible && sprite.alpha>.01;
      if(!ring.visible) return;
      const t=still?0:time;
      ring.alpha=sprite.alpha*(.55+.12*rank+.08*Math.sin(5*t));
      const d=2+rank*2;
      copies.forEach((s,i)=>{
        s.texture=sprite.texture;
        s.anchor.copyFrom(sprite.anchor);
        s.scale.copyFrom(sprite.scale);
        s.rotation=sprite.rotation;
        s.position.set(sprite.x+(i===0?d:i===1?-d:0),sprite.y+(i===2?d:i===3?-d:0));
      });
      dust.clear();
      for(let i=0;i<2+rank*2;i++) {
        const u=(t*(.6+rank*.17)+.387*i)%1;
        const x=sprite.x+(i%2?1:-1)*(96+22*Math.sin(i*3+u*4));
        const y=sprite.y-u*270;
        dust.poly([x,y,x+rank*2,y-15,x+rank*4,y-4,x+3,y+8]).fill({color:0xffffff,alpha:Math.sin(u*Math.PI)});
      }
    },
    destroy(){ring.filters=null;filter.destroy();ring.destroy({children:true,texture:false,textureSource:false});}
  };
}
const {x:cx,y:cy,rx,ry} = court;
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

// A quiet, uninterrupted escape ring. Only the original 96 vertices may
// carry danger to its edge. All trim is inset, even on the short axis.
export function ultimateFloor(g,w,left,warning,field,still) {
  const tide=field===shore, lava=field===rock;
  const age=warning?0:w.age, t=warning?unit(1-left/w.windup):1;
  if(age>=.66) return;
  const close=unit((t-.8125)/.1875), fade=1-unit(age/.62)**2;
  const ring=tide?0xefd39e:lava?0x899dbe:0xb7f8bf;
  g.ellipse(cx,cy,rx,ry).fill({color:ring,alpha:fade*.94});
  g.ellipse(cx,cy,rx-12,ry-12).fill({color:lava?0x202332:tide?0xcaa484:0x77b47a,alpha:.84*fade});
  for(let i=0;i<55;i++) {
    const a=tau*i/55,k=.958+.014*Math.sin(i*27);
    const x=cx+rx*k*Math.cos(a),y=cy+ry*k*Math.sin(a);
    g.ellipse(x,y,5+i%5*3,2+i%4).fill({color:lava?0x5a637b:tide?0xffefd4:0xcbffd8,alpha:.62*fade});
  }
  const poly=w.areas[0];
  g.poly(poly).fill({color:!warning?0x24334b:tide?0x062d52:lava?0x522033:0x661e29,alpha:.96*fade});
  if(warning && t>0) {
    const [fill]=bossFill(w,t);
    g.poly(fill.flatMap(p=>[p.x,p.y])).fill({color:tide?0x118ddb:lava?0xff5316:0xef4e21,alpha:.12+.16*t+.21*close});
  }
  if(!warning && !still) {
    const flash=1-ease(age/.32);
    g.poly(poly).fill({color:tide?0xa5ffff:lava?0xffe8ff:0xd2ffd5,alpha:.89*flash});
  }
  const outline=(k,color,width,alpha)=>{
    const path=poly.flatMap(p=>[cx+(p.x-cx)*k,cy+(p.y-cy)*k]);
    g.poly(path).stroke({color,width,alpha,join:'round'});
  };
  if(warning) {
    outline(.982,tide?0x3de5ff:0xff4719,18,.95);
    outline(.982,0xffface,4+6*close,.92);
    const front=unit((t-.3125)/.6875);
    if(front>0) outline(.982*front**1.65,0xffffc2,6+6*close,.82);
  } else if(!still && age<.15) {
    const front=.12+.84*ease(age/.15);
    outline(front,tide?0x139cf5:lava?0xff6c18:0x56c451,39,.85);
    outline(front,0xffffff,19,1);
  }
}

// A group is one depth-sorted silhouette. Its four or five stems share
// their root ball, but have different bends, widths and forks.
function thicket(ink,i) {
  for(let j=0;j<5;j++) {
    const x=(j-2)*38, side=j<2?-1:1, h=62+(i*41+j*57)%86;
    const lean=side*(15+18*Math.sin(i+j*7)), d=9+(j*7+i*3)%13;
    const bark=[x-d,0,x-d*1.4,-h*.33,x+lean-d*.83,-h*.64,
      x+lean-6,-h*.84,x+lean+side*21,-h,x+lean+7,-h*.82,
      x+lean+d,-h*.54,x+d*.72,-h*.34,x+d,0];
    ink.poly(bark).fill(0x311637);
    ink.poly([x-d*.8,-4,x-d,-h*.31,x+lean,-h*.79,x+lean+d*.51,-h*.54,x+3,-h*.3,x+5,-4]).fill(0x97411f);
    ink.poly([x-d*.6,-7,x-d*.8,-h*.3,x+lean,-h*.72,x-3,-h*.3]).fill(0xffb042);
    ink.moveTo(x+7,-h*.28).lineTo(x+lean+6,-h*.63).lineTo(x+lean+side*21,-h)
      .stroke({color:0xcfff83,width:5});
    ink.poly([x,-h*.44,x+side*29,-h*.59,x+side*39,-h*.79,x+side*31,-h*.5]).fill(0x74d32b);
    ink.poly([x-29,-1,x-18,-16,x+4,-22,x+23,-11,x+19,6,x-16,8]).fill(0x522331);
    ink.poly([x-23,-7,x-15,-16,x,-19,x+16,-13,x+3,-7]).fill(0xbc7432);
  }
}

function fountain(ink,i) {
  for(let j=-1;j<=1;j++) {
    const x=j*43, h=165-71*Math.abs(j)+26*Math.sin(i*5+j);
    ink.poly([x-34,0,x-18,-h*.56,x-31,-h*.89,x+3,-h,x+19,-h*.64,x+35,-6]).fill(0x07529e);
    ink.poly([x-24,0,x-11,-h*.58,x-21,-h*.86,x,-h,x+11,-h*.56,x+22,-4]).fill(0x0acdfa);
    ink.poly([x-11,0,x-4,-h*.6,x-29,-h*.92,x,-h,x+23,-h*.81,x+4,-h*.86,x+8,-h*.44]).fill(0xe3ffff);
    ink.rect(x-21,-h-20,12,12).fill(0xa3fffe);
    ink.rect(x+20,-h-3,9,15).fill(0xfff4ab);
    ink.poly([x-42,1,x-51,-33,x-18,-14,x+3,-32,x+25,-12,x+49,-28,x+37,2,x-9,8]).fill(0x79f5ff);
    ink.poly([x-46,-27,x-20,-18,x+4,-31,x+25,-12,x+5,-19,x-24,-8]).fill(0xe9ffff);
  }
}

function vent(ink,i) {
  for(const side of [-1,1]) {
    const h=115+42*Math.sin(7*i+side);
    const fire=(width,color,scale)=>ink.poly([0,0,side*width,-h*.39,side*width*.7,-h*.59,
      side*width*1.36,-h*scale,side*width*1.8,-h*.43,side*width*2,0]).fill(color);
    fire(40,0xef3815,1);
    fire(36,0xffaa17,.92);
    fire(31,0xffffa1,.78);
    ink.rect(side*48,-h-22,12,14).fill(0xffd64e);
  }
  ink.poly([-52,-6,-61,-62,-28,-93,24,-82,46,-48,31,1]).fill(0x22152c);
  ink.poly([-51,-57,-27,-84,21,-77,-5,-51]).fill(0xb77864);
  ink.poly([-49,-52,-9,-46,-24,-12,-44,-23]).fill(0x68475a);
  ink.poly([-27,-84,-55,-60,-58,-32,-63,-66]).fill(0xffdf86);
}

function fissures(ink,tide,lava,layer) {
  const color=tide?0x7effff:lava?0xffc037:0x98ff54;
  const n=tide?11:lava?17:14;
  for(let i=0;i<n;i++) {
    let last;
    for(let j=0;j<=8;j++) {
      const k=(layer+j/8)/4;
      const a=(i+.2*Math.sin(i*5))*tau/n+(tide?k*3.4:
        .052*Math.sin((layer*8+j)*4.31+i*47)+.21*k*Math.sin(i*21));
      const x=rx*.94*k*Math.cos(a), y=ry*.94*k*Math.sin(a);
      if(last) {
        const [u,v]=last;
        const trace=(width,color)=>ink.moveTo(u,v).lineTo(x,y).stroke({color,width});
        const width=1+.41*Math.sin(i*3.6+j*.51);
        trace(19*width,tide?0x074573:lava?0x3d172a:0x371627);
        trace(11*width,tide?0x1ab1de:lava?0xff4f16:0x629f32);
        trace(4*width,lava?0xfffee1:(j+i)%3?color:0xffffcd);
        if(lava && layer>0 && j===4) {
          const dx=Math.sin(a)*54,dy=-Math.cos(a)*43;
          ink.moveTo(x-dx,y-dy).lineTo(x,y).lineTo(x+dx,y+dy).stroke({width:8,color:0xff7624});
          ink.moveTo(x,y).lineTo(x+dx,y+dy).stroke({width:4,color:0xfffee1});
        }
        if(!tide && (i+j)%3===1 && k<.9) {
          const dx=42*Math.cos(a+.88),dy=32*Math.sin(a+.88);
          ink.moveTo(x,y).lineTo(x+dx,y+dy).lineTo(x+dx*1.65,y+dy*.6).stroke({width:6,color});
        }
      }
      last=[x,y];
    }
  }
}

function shield(ink,x,y,r,split,bottom) {
  // Keep the point of the shield below the feet at the southern crop.
  const low=Number.isFinite(bottom)?Math.max(16,Math.min(r,bottom-y-12)):r;
  const path=[0,-1,.82,-.69,.75,.24,.49,.67,0,1,-.49,.67,-.75,.24,-.82,-.69]
    .map((n,i)=>i%2 ? y+(n>0?low:r)*n : x+r*n);
  ink.poly(path).fill({color:0x0a3761,alpha:split?.47:.21});
  for(const [width,color] of [[20,0x102549],[13,0x24eaff],[6,0xffffff]])
    ink.poly(path).stroke({color,width});
  if(split) for(const s of [-1,1]) {
    ink.moveTo(x+s*r*.54,y+r*.57).lineTo(x+s*r*1.29,y+r*.05)
      .lineTo(x+s*r*1.59,y-r*.6).stroke({width:9,color:0xb9ffff});
  }
}

export function createUltimate(PIXI,field,ground,objects) {
  const tide=field===shore,lava=field===rock;
  const pool=[];
  function make(parent,label,paint) {
    const node=new PIXI.Graphics();
    node.label=label;
    paint(createPbPixelBrush(node));
    node.visible=false;
    parent.addChild(node);
    pool.push(node);
    return node;
  }
  const seams=Array.from({length:4},(_,i)=>make(ground,'court fissures',ink=>fissures(ink,tide,lava,i)));
  const groups=Array.from({length:24},(_,i)=>make(objects,'court relief',ink=>
    (tide?fountain:lava?vent:thicket)(ink,i)));
  let block=null, cue=null;
  function draw(g,k,w,age) {
    if(age>=.66) return;
    const tell=age<0, t=tell?unit(1+age/w.windup):1;
    const charge=unit((t-.3125)/.6875)**1.65;
    const fade=tell?1:1-unit((age-.15)/.49)**2;
    const hole=!tell && block && block.serial===w.serial ? block : null;
    const focus=g.partnerWaist;
    const px=focus?.waistX??g.player.x,py=focus?.waistY??g.player.y-54;
    if(tide && tell) {
      const lap=unit((t-.18)/.82);
      const orbit=g.still?0:lap-.055*Math.sin(lap*tau);
      const a=tau*orbit, r=unit((t-.18)*6)*unit((1-t)*6);
      const x=cx+324*Math.cos(a)*r,y=cy+195*Math.sin(a)*r;
      const alpha=unit((t-.16)*8);
      g.under.ellipse(x,y,125,45).fill({color:0x032b51,alpha:alpha*.8});
      g.under.ellipse(x,y,129,43).stroke({color:0x81fffb,width:10,alpha});
      g.top.poly([x-81,y,x-25,y-54,x+31,y-113,x+27,y-63,x+69,y-83,x+51,y])
        .fill({color:0x042449,alpha});
      g.top.poly([x-69,y-8,x+24,y-104,x+8,y-38,x+53,y-73,x+37,y-9])
        .fill({color:0x28c6ff,alpha});
      g.top.moveTo(x-69,y-8).lineTo(x+24,y-104).stroke({color:0xffeca7,width:8,alpha});
      g.top.poly([x-39,y-14,x+10,y-70,x-13,y-18,x+36,y-46,x+24,y-12]).fill({color:0x1177bd,alpha});
      for(let j=0;j<6;j++) {
        const q=a-j*.088;
        g.under.ellipse(cx+324*r*Math.cos(q),cy+195*r*Math.sin(q),118-j*10,19+j*3)
          .stroke({width:4,color:0xb5ffff,alpha:alpha*(1-j/6)});
      }
    }
    for(let i=0;i<4;i++) {
      const s=seams[i];
      const power=.16+.12*t+.72*unit((charge-i*.24)*5);
      g.show(s,cx,cy,fade*power*(tell?1:1-.74*ease(age/.33)));
      s.x=cx; s.y=cy;
      s.scale.set(w.reach,w.reach);
      s.tint=!tell||tide?0xffffff:lava?(charge>i*.24?0xffffff:0xc34a53):0xe6ffac;
    }
    if(tide) {
      for(let i=0;i<Math.floor(3+29*t*t);i++) {
        const a=i*2.4, r=(.19+.58*((i*13)%29)/29)*w.reach;
        const x=cx+rx*r*Math.cos(a),y=cy+ry*r*Math.sin(a);
        const s=i%2?1:-1;
        const v=32*Math.sin(i*73+.8);
        const bolt=color=>g.under.moveTo(x,y).lineTo(x+37*s,y-v).lineTo(x+31*s,y+8)
          .lineTo(x+68*s,y-17).lineTo(x+86*s,y-6).lineTo(x+115*s,y+v)
          .stroke({color,width:color===0x1463dc?13:tell?5:9,alpha:fade});
        bolt(0x1463dc); bolt(tell?0xffed79:0xffffff);
      }
    }
    if(lava && tell && g.waist) {
      const {waistX:x,waistY:y}=g.waist;
      for(const [r,color,alpha] of [[59,0xff4c14,.42],[37,0xffa81d,.82],[19,0xffface,1]])
        g.top.circle(x-16,y-4,r*(.36+.64*t)).fill({color,alpha:alpha*t});
    }
    // A staggered front reaches the last terrace at 150 ms. Pull the
    // far side inward enough for its full raised silhouette to clear sand.
    for(let i=0;i<groups.length;i++) {
      const row=i<5?0:i<13?1:2,n=[5,8,11][row];
      const a=i*tau/n+row*.71+.12*Math.sin(i*7);
      const r=[.30,.51,.77][row]+.053*Math.sin(13*i);
      const x=cx+rx*r*w.reach*Math.cos(a),y=cy+ry*r*w.reach*Math.sin(a);
      const size=(.88+.18*Math.sin(17*i)+.36*(y-cy)/ry);
      const crest=unit((age-.048*row)/.054);
      const sink=unit((age-.23-.033*row)/.33);
      const h=tell ? .09+.2*unit(5*(charge-.28*row)) :
        g.still?1:(1-(.27+.16*row)*(1-ease(crest)))*(1-sink*sink);
      if(tide && tell || h<.01) continue;
      const piece=groups[i], sign=i%2?1:-1;
      // Fit the projected crest inside the inscribed polygon, including
      // PB snapping. Keep a generous skirt of the safe ring uncovered.
      let scale=size*(row===0?.93:1.2);
      while(scale>.1 && Math.hypot((Math.abs(x-cx)+134*scale+4)/rx,
        (Math.max(Math.abs(y-cy),Math.abs(y-cy-218*scale))+4)/ry) > w.reach*.998) scale*=.91;
      if(!tide) {
        const lift=tell?charge:fade;
        const hue=lava?0x2d1c2e:0x44222d;
        const width=(lava?108:126)*scale;
        const top=y-(18+lift*(25+17*Math.sin(i)))*scale;
        const d=Math.sin(i*31)*.27*width;
        g.under.poly([x-width,y-9,x-width*.53,top,x+d,top-8,x+width,top+14,x+.57*width,y+8,x-.33*width,y+11])
          .fill({color:hue,alpha:.89*fade});
        g.under.poly([x-width,y-9,x-width*.53,top,x+d,top-8,x+width,top+14,x+.26*width,top+25,x-.52*width,top+15])
          .fill({color:lava?0x886072:0xa1623f,alpha:.89*fade});
        g.under.moveTo(x-width,y-6).lineTo(x-.64*width,y+5).lineTo(x+.27*width,y+13).lineTo(x+width*.88,y-12)
          .stroke({color:lava?0xffdd6a:0xbcff60,width:7,alpha:fade*(.35+.65*lift)});
      }
      piece.scale.set(sign*scale,scale*h);
      piece.rotation=(!g.still && lava && !tell && row<2) ? sign*crest*(.19+.31*sink) : 0;
      piece.tint=tell?lava?0xa57878:0xb18879:0xffffff;
      const cover=y>=cy && y-cy<210 && Math.abs(x-cx)<185;
      const split=hole && Math.hypot(x-hole.x,y-hole.y)<215;
      if(!split) g.show(piece,x,y,fade*(cover?.36:1)*(!tell?1:.4+.5*t),y,230*scale);
    }
    cue=guardCue(g.state,g.player);
    if(cue!==null) shield(g.top,px,py,63+71*cue**1.35,false,focus?.bottom);
    if(hole && age<.39) {
      const r=109+35*ease(age/.25);
      g.under.ellipse(hole.x,hole.y-33,r*1.35,r).fill({color:0x06284e,alpha:.97*(1-unit(age/.39)**3)});
      shield(g.top,hole.x,hole.y-51,r*.69,true,focus?.bottom);
    }
  }
  return {
    draw, cue:()=>cue,
    observe(event,state) {
      if(event.type==='GUARD_BLOCK' && event.side==='player' && state?.impact?.shape==='ALL' && state.impact.age<.05)
        block={serial:state.impact.serial,x:event.x,y:event.y};
    },
    reset(state) {
      cue=null;
      for(const node of pool) node.visible=false;
      if(!state.impact) block=null;
      if(!state.impact && state.action==='REST' && ['overgrowth','maelstrom','eruption'].includes(state.move)) {
        for(const s of seams) {
          s.tint=0x535469;
          s.alpha=.085*unit(state.left);
          s.visible=true;
        }
      }
    },
    dispose(){ for(const node of pool) node.destroy(); pool.length=0; block=null; }
  };
}
