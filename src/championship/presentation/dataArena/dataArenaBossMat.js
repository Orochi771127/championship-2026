import { lampField, lampGround, lampWicks } from './dataArenaBossLamp.js';
import { spearField, windBreak } from './dataArenaBossSpear.js';
import { oathField } from './dataArenaBossOath.js';
import { courtRatio, court } from '../../modes/dataArena/dataArenaBossFight.js';
import { createPbPixelBrush } from './dataArenaPbPixelBrush.js';
import { drawBossFloor } from './dataArenaBossView.js';

// One reusable PB-resolution staging texture. Only the simulation mask is
// rasterized. Surface details are integer copies of already decoded frames.
export function createBossMat(PIXI,ground,library,field,pack,still) {
  if(!globalThis.document?.createElement) return null;
  const canvas=document.createElement('canvas');
  canvas.width=790; canvas.height=512;
  const ctx=canvas.getContext('2d');
  ctx.imageSmoothingEnabled=false;
  const texture=PIXI.Texture.from(canvas,true);
  texture.source.scaleMode='nearest';
  const sprite=new PIXI.Sprite(texture);
  sprite.label='boss floor';
  sprite.scale.set(3);
  sprite.visible=false;
  ground.addChild(sprite);
  // One cached stair-step clip at cell centres. The court is convex and
  // stationary for a sweep, and LAND shares the same polygon as WARN.
  let footprint=null, boundary=null, clipped=false;
  const stencil=createPbPixelBrush({
    rect(x,y,w,h){boundary.rect(x/3,y/3,w/3,h/3);},
    fill(){}
  });
  const brush=createPbPixelBrush({
    rect(x,y,w,h){ctx.fillRect(x/3,y/3,w/3,h/3);},
    fill(){}
  });
  const holes=[];
  let border, pulses;
  const change={index:0,previous:-1,time:0};
  const circle=(x,y,r,cut=false,path=null)=>{
    if(cut) ctx.globalCompositeOperation='destination-out';
    for(let j=Math.floor((y-r)/3);j<=(y+r)/3;j++){
      const dx=Math.sqrt(r*r-(j*3+1.5-y)**2);
      if(!(dx>0)) continue;
      const left=Math.round((x-dx)/3),width=Math.round((x+dx)/3)-left;
      if(path) path.rect(left,j,width,1);
      else ctx.fillRect(left,j,width,1);
    }
    if(cut) ctx.globalCompositeOperation='source-over';
  };
  const mask={
    tiled:true,
    rect(x,y,w,h) {brush.rect(x,y,w,h);return mask;},
    circle(x,y,r) {holes.push([x,y,r]);return mask;},
    cut() {
      ctx.globalAlpha=1;
      for(const [x,y,r] of holes) circle(x,y,r,true);
      holes.length=0;
    },
    // Logical perimeter commands carry the exact same circle/path as the
    // hit test. Only atlas segments are copied, with no vector outlines.
    stroke({color}) {
      const hot=[0xfff6ca,0xffffed,0xfff6bf].includes(color);
      const frame=hot?2:1;
      if(holes.length) {
        for(const [x,y,r] of holes) {
          const n=Math.ceil(2*Math.PI*r/65);
          for(let i=0;i<n;i++) {
            const a=2*Math.PI*i/n,dx=x+r*Math.cos(a),dy=y+r*Math.sin(a);
            if(courtRatio(dx,dy)<1.01) crest(dx,dy,frame,i);
          }
        }
        holes.length=0;
      } else if(border) {
        let left=0,index=0;
        for(let i=0;i<border.length;i+=2) {
          const j=(i+2)%border.length;
          const dx=border[j]-border[i],dy=border[j+1]-border[i+1],len=Math.hypot(dx,dy);
          for(;left<len;left+=54) crest(border[i]+dx*left/len,border[i+1]+dy*left/len,frame,index++);
          left-=len;
        }
      }
      border=null;
    },
    poly(points){
      const xy=typeof points[0]==='number'?points:points.flatMap(p=>[p.x,p.y]);
      border=xy;
      return mask;
    },
    fill({color,alpha}){
      ctx.globalAlpha=alpha<=0?0:alpha<.4?.25:alpha<.76?.5:1;
      ctx.fillStyle='#'+color.toString(16).padStart(6,'0');
      if(clipped) {
        ctx.fillRect(0,0,canvas.width,canvas.height);
        border=null;
        return;
      }
      if(border) brush.poly(border);
      if(holes.length) for(const [x,y,r] of holes) circle(x,y,r);
      else brush.fill({color});
      border=null;
      holes.length=0;
    }
  };
  function stamp(pack,key,frame,x,y,alpha=1,mirror=false) {
    const sheet=library.sheet(pack);
    if(!sheet) return;
    const {frames,clips}=sheet.data;
    const [sx,sy,width,height,ox,oy]=frames[clips[key][frame]];
    ctx.globalAlpha=alpha;
    const col=Math.round(x/3);
    if(mirror) ctx.setTransform(-1,0,0,1,2*col,0);
    ctx.drawImage(sheet.image,sx,sy,width,height,col-ox,Math.round(y/3)-oy,width,height);
    if(mirror) ctx.resetTransform();
  }
  function crest(x,y,f,i) {
    stamp(pack,'rim0',f===2?2:1+(pulses+i%3)%2,x,y+12);
  }
  return {
    stamp,
    shelter(x,y) {
      ctx.globalAlpha=1;
      circle(x,y,159,true);
    },
    get visible() {return sprite.visible;},
    begin(state,body,time) {
      const w=state.warning??state.impact;
      sprite.visible=field===lampField ? Boolean(state.lamp || w) : Boolean((field===spearField || w || state.dry?.length || state.phase>1) && state.action!=='DOWN');
      if(!sprite.visible) return;
      pulses=still?1:Math.floor((state.age??0)*7);
      ctx.clearRect(0,0,canvas.width,canvas.height);
      if(field===spearField) windBreak(stamp,state,body,time,still);
      if(field===lampField) {
        if(state.lamp && change.index!==state.lamp.index) {
          change.previous=change.index;
          change.index=state.lamp.index;
          change.time=time;
        }
        lampGround(stamp,state,time,still);
      }
      if(field===oathField || field===spearField || field===lampField) {
        const rage=field===lampField && state.rage;
        if (!rage) drawBossFloor(mask,state,field,{reducedMotion:still});
        if(!w || state.action==='DOWN') return;
        // Multi-part strike arrays are replaced on every step. Key the
        // stencil on the first live polygon, which changes at each beat.
        if(footprint!==w.areas[0]) {
          footprint=w.areas[0];
          boundary=new Path2D();
          for(const area of w.areas)
            stencil.poly(area.flatMap(p=>[p.x,p.y])).fill({color:0xffffff});
        }
        ctx.save();
        ctx.clip(boundary);
        if(rage) {
          // Reuse only the collision stencil. The planks and teeth are
          // native pixels copied from the night sheet, including the rim.
          const f=state.warning ? (state.left<.3?1:0) : Math.min(5,2+Math.floor(w.age*9));
          for(let y=96;y<1728;y+=192) for(let x=96;x<2496;x+=192)
            stamp(pack,'floor'+((x+y)/192%3),f,x,y,1);
          if(w.shape==='WINGS' && state.warning) {
            const lead=w.parts.find(p=>!p.done);
            if(lead) {
              const angle=lead.from+lead.arc*.5;
              for(let j=-1;j<=1;j++){
                const a=angle+j*.42;
                stamp(pack,'slab0',lead.at-w.clock<.3?2:1,w.x+245*Math.cos(a),w.y+245*Math.sin(a)+53);
              }
            }
          }
          for(const poly of w.areas) for(let i=0;i<poly.length;i++) {
            const a=poly[i], b=poly[(i+1)%poly.length], dx=b.x-a.x,dy=b.y-a.y;
            const key=Math.abs(dx)>Math.abs(dy)?dx>0?'edgeN':'edgeS':dy>0?'edgeE':'edgeW';
            const n=Math.ceil(Math.hypot(dx,dy)/156);
            for(let j=0;j<n;j++) stamp(pack,key,f,a.x+dx*(j+.5)/n,a.y+dy*(j+.5)/n);
          }
        }
        if(field===lampField && w.dry) {
          const wet=new Path2D();
          wet.rect(0,0,canvas.width,canvas.height);
          for(const p of w.dry) circle(p.x,p.y,p.r,false,wet);
          ctx.clip(wet,'evenodd');
        }
        clipped=true;
        return;
      }
      if(w?.shape==='ALL') {
        if(footprint!==w.areas[0]) {
          footprint=w.areas[0];
          boundary=new Path2D();
          stencil.poly(footprint.flatMap(p=>[p.x,p.y])).fill({color:0xffffff});
        }
        ctx.save();
        ctx.clip(boundary);
        clipped=true;
      } else if(state.phase>1) {
        for(let i=0;i<(state.phase-1)*18;i++) {
          const a=i*2.4, r=.50+(i*17%23)*.017;
          stamp(pack,'seam'+(i%3),i%2?5:0,court.x+court.rx*r*Math.cos(a),court.y+court.ry*r*Math.sin(a),.25);
        }
      }
      drawBossFloor(mask,state,field,{reducedMotion:still});
    },
    hide() { sprite.visible=false; },
    flush(state,time,view) {
      if(clipped) {
        ctx.restore();
        clipped=false;
      }
      if(sprite.visible && field===lampField) lampWicks(stamp,state,time,still,change,view);
      if(sprite.visible) texture.source.update();
    },
    dispose(){sprite.destroy();texture.destroy(true);canvas.width=canvas.height=0;}
  };
}
