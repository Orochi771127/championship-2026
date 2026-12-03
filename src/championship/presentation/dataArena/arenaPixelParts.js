// Original pixel combat art. Draw into the Pixi v8 Graphics supplied by the scene.
const TAU = Math.PI * 2;
const clamp = n => Math.max(0, Math.min(1, n));
const mix = (a, b, t) => a + (b - a) * t;
const frac = n => n - Math.floor(n);
const noise = (seed, i) => frac(Math.sin(seed * 39.3 + i * 78.233) * 43758.5453);

// x is forward along the move and y is perpendicular to it, in world pixels.
export function brush(graphics, origin, angle = 0, scale = 1) {
  const c = Math.cos(angle) * scale, s = Math.sin(angle) * scale;
  function point(x, y) {
    return [Math.round(origin.x + x*c - y*s), Math.round(origin.y + x*s + y*c)];
  }
  return {
    point,
    poly(coords, color, alpha = 1) {
      if (coords.length < 6 || alpha <= 0) return;
      const pts = [];
      for (let i = 0; i < coords.length; i += 2) pts.push(...point(coords[i], coords[i+1]));
      graphics.poly(pts).fill({color, alpha});
    }
  };
}
function shard(b,x,y,width,height,color,alpha=1) {
  b.poly([x-width,y,x-1,y-1,x,y-height,x+1,y-1,x+width,y,x+1,y+1,x,y+height,x-1,y+1],color,alpha);
}
function chip(b,x,y,r,color,alpha=1) {
  b.poly([x-r,y-r*.4,x-r*.4,y-r,x+r*.5,y-r,x+r,y-r*.35,x+r,y+r*.4,x+r*.35,y+r,x-r*.55,y+r,x-r,y+r*.35],color,alpha);
}
export function flameTongue(b,x,y,size,side=1) {
  const shape=[-10,1,-7,-2,-10,-5,-14,-10,-7,-9,-1,-6,3,-3,6,-4,7,-7,10,-4,8,1,3,4,-4,4];
  for(const [k,col] of [[1,0xc54b32],[.78,0xff8533],[.48,0xffc752]]) {
    b.poly(shape.map((n,i)=>i%2 ? y+n*k*size*side : x+n*k*size),col);
  }
}
function ribbon(b,length,start,end,step,edges) {
  if (end<=start || length<=0) return;
  const samples=Math.max(2,Math.min(72,Math.ceil((end-start)*length/step)));
  for(const [color,edge] of edges) {
    const top=[], bottom=[];
    for(let i=0;i<=samples;i++) {
      const q=mix(start,end,i/samples), [y,rad]=edge(q,i/samples);
      top.push(q*length,y-rad);bottom.unshift(q*length,y+rad);
    }
    b.poly(top.concat(bottom),color);
  }
}
// front/back are normalized travel positions. Advance back after emission stops.
export function flameJet(b,length,time,front=1,back=0) {
  front=clamp(front);back=clamp(back);
  const wave=q=>Math.sin(q*18-time*20);
  const band=factor=>(q,u)=>{
    const radius=(2+10*Math.sqrt(q))*(1+.20*wave(q)+.11*Math.sin(q*39-time*28));
    const cap=.2+.8*Math.min(1,(1-u)*11,u*18+.40);
    return [q*(2.2*wave(q)+1.3*Math.cos(q*28-time*17)), radius*cap*factor];
  };
  ribbon(b,length,back,front,2,[[0xb84431,band(1)],[0xff772a,band(.84)],[0xffb43d,band(.58)],[0xffe88c,band(.31)]]);
  ribbon(b,length,back,Math.min(front,.58),3,[[0xfff4c7,(q,u)=>[wave(q)*q,2.3*(1-u)+.25]]]);
  for(let j=0;j<9;j++) {
    const q=frac(time*1.16+j*.133);
    if(q>Math.max(back+.04,.16)&&q<front-.015)
      flameTongue(b,q*length,wave(q)*q*3,(.4+.65*q)*(1+.15*wave(q)),j%3===0?-1:1);
  }
}
// Fixed birth positions keep each glint on a readable inward trajectory.
const sunMotes = Array.from({length: 48}, (_, i) => {
  const lane = i % 3, angle = i * 2.39996323;
  return {
    angle, radius: 35 + 44 * noise(93, i), bend: (noise(41, i) - 0.5) * 0.68,
    start: 0.015 + lane * 0.094 + noise(32, i) * 0.095,
    finish: 0.54 + lane * 0.145 + noise(77, i) * 0.13,
    size: 0.95 + noise(28, i) * 0.85, lane
  };
});

export function sunlight(b, progress, time) {
  const p = clamp(progress);
  for (const mote of sunMotes) {
    if (p >= mote.finish) continue;
    const travel = clamp((p-mote.start)/(mote.finish-mote.start));
    const distance = (1-travel)*(1-travel*0.6)*mote.radius;
    const a = mote.angle + mote.bend*travel;
    const dx = Math.cos(a), dy = Math.sin(a)*0.82;
    const x = dx*distance, y = dy*distance;
    const alpha = clamp((p+0.035-mote.start+0.10)*9) * (0.83+0.17*Math.cos(time*17+mote.angle));
    if (alpha <= 0) continue;
    const r = mote.size;
    // Amber edge against pale floors, ivory center against dark floors.
    shard(b,x,y,r+1.2,r+1.5,0xb78025,alpha);
    shard(b,x,y,r,r+0.45,mote.lane===1?0xffffdf:0xffed94,alpha);
    if (mote.lane===2 && travel>0.08) {
      const tail = 3.5 + 3*Math.sin(travel*Math.PI);
      chip(b,x+dx*tail,y+dy*tail,r*0.65,0xfcdf76,alpha*0.72);
    }
  }
  const r = 1.5 + 7.2*p*p;
  chip(b,0,0,r+1.2,0xa49b3b);
  chip(b,0,0,r,0xffd45b);
  chip(b,0,0,r*0.68,0xfff0a5);
  if(p>0.45)shard(b,0,0,r*1.35,r*1.5,0xffffdf);
}


export function solarRay(b,length,time,width=1) {
  if(width<=0 || length<=0)return;
  for(const [w,col] of [[5.3,0x90b64e],[4.3,0xc6ef64],[3.1,0xffe98b],[1.7,0xffffdf]]) {
    const r=w*width;
    b.poly([0,-r*.64,length-2,-r,length,0,length-2,r,0,r*.64],col);
  }
  for(let i=0;i<7;i++){
    const q=frac(i/7+time*1.7),x=q*length,sign=i%2?1:-1;
    b.poly([x,sign*width*3.7,Math.min(length,x+6),sign*width*6.6,Math.min(length,x+12),sign*width*4],0xdafa81);
  }
  shard(b,0,0,6*width,9*width,0xffffc3);
  shard(b,length,0,6*width,7*width,0xffffc3);
}
export function waterArrow(b,x=0) {
  b.poly([x-16,0,x-7,-3,x-11,-5,x-2,-4,x+2,-6,x+14,0,x+2,6,x-3,4,x-9,5,x-7,2],0x17568c);
  b.poly([x-13,0,x-3,-2,x+2,-4,x+12,0,x+1,4,x-4,2],0x41c6e5);
  b.poly([x-6,0,x+3,-2,x+11,0,x+1,1],0xe2ffff);
}
export function waterBead(b,x,y,r) {
  chip(b,x,y,r,0x246391);chip(b,x,y-r*.12,r*.77,0x58d0e5);
  b.poly([x-r*.48,y-r*.3,x-r*.2,y-r*.65,x+r*.2,y-r*.65,x,y-r*.25],0xe4ffff);
}
export function waterShot(b,length,progress) {
  if(progress<0||progress>1)return;
  for(let i=9;i>0;i--){
    const q=progress-i*.022;
    if(q>=0)waterBead(b,q*length,Math.sin(i*7.8)*q*7,1.6+(i%3)*.65);
  }
  waterArrow(b,length*progress);
}
export function waterStream(b,length,time,front=1,back=0) {
  const band=(w,off)=>(q,u)=>{
    const phase=q*23-time*16, r=(3.1+3.2*q+.9*Math.sin(phase))*(.25+.75*Math.min(1,(1-u)*15+.25));
    return [1.5*q*Math.sin(phase*.83)+r*off,w*r];
  };
  ribbon(b,length,clamp(back),clamp(front),2,[[0x21588d,band(1,0)],[0x238eb9,band(.84,-.07)],[0x55cfe1,band(.57,-.19)],[0xbcf7fa,band(.17,-.30)]]);
  for(let i=0;i<8;i++){
    const q=frac(time*1.7+i*.137);
    if(q>back+.03&&q<front-.03)waterBead(b,q*length,(i%2?1:-1)*(4+q*5),1.3+q);
  }
}
// Ground parts take WORLD positions. Their clock starts when contact occurs.
export function scorch(b,life,seed=1) {
  if(life<0||life>=1)return;
  const fade=clamp((1-life)*4), r=4.8+noise(seed,1)*2;
  const rim=[-r*1.4,-1,-r,-2,-r*1.02,-4,-r*.22,-3,r*.4,-4,r*.6,-2,r*1.3,-1,r,2,r*.4,2,r*.1,3,-r*.7,2];
  b.poly(rim,0x423c3a,fade*.85);
  b.poly(rim.map(n=>n*.69),0x282929,fade*.94);
  b.poly([-r*.85,0,-r*.25,-1,r*.5,0,0,.8],0xffa846,clamp(1-life*4));
}
export function fracture(b,life,seed=1) {
  if(life<0||life>=1)return;
  const growth=clamp(life/.2),fade=clamp((1-life)*4);
  for(let j=0;j<6;j++){
    const a=j*TAU/6+.5*noise(seed,j), len=(11+noise(seed,j+6)*12)*growth;
    const x=Math.cos(a)*len,y=Math.sin(a)*len*.68;
    const bend=(noise(seed,j+15)-.5)*.5;
    const kx=x*.48-y*bend,ky=y*.48+x*bend;
    b.poly([0,1,kx-1,ky+2,x,y+1,kx+1,ky+2,0,3],0x9f9d89,.66*fade);
    b.poly([0,-1,kx-1,ky-1,x,y,kx+1,ky+1,0,2],0x343a39,fade);
    if(j%2===0)b.poly([kx,ky,kx+x*.12-y*.24,ky+y*.26+x*.13,kx+1,ky],0x414442,fade);
  }
}
export function dust(b,life,seed=1) {
  if(life<0||life>=1)return;
  const f=clamp((1-life)*2.5),spread=1-(1-life)**2;
  for(let j=0;j<9;j++){
    const side=(j%2?1:-1),x=side*(3+noise(seed,j)*16)*spread;
    const y=-(5+noise(seed,j+9)*19)*life+noise(seed,j+18)*5;
    const r=(1+Math.sin(life*Math.PI)*2.8)*(1+noise(seed,j+27)*.35);
    chip(b,x,y,r,0x77786e,f*.7);chip(b,x-1,y-1,r*.76,0xb7b4a0,f*.82);
  }
}
export function impact(b,life,kind='sun',seed=1) {
  if(life<0||life>=1)return;
  const colors=kind==='water'?[0x7ae3f3,0xd9ffff]:kind==='fire'?[0xff9033,0xffe989]:[0xd9ec77,0xfffbc9];
  if(life<.33)shard(b,0,0,9*(1-life*3),11*(1-life*3),colors[1]);
  for(let i=0;i<8;i++){
    const a=i*TAU/8+noise(seed,i)*.6,r=2+(8+noise(seed,i+8)*8)*life;
    shard(b,Math.cos(a)*r,Math.sin(a)*r+life*life*4,1+(1-life),1.4*(1-life)+.7,colors[i%2],1-life);
  }
}
// One instance per continuous stroke. Units and spacing are in ground world pixels.
// Advance from the existing scene ticker, even after the beam ends. Break at teleports/misses.
export function createScorchTrail({spacing=8,lifetime=2.2,limit=32}={}) {
  if(!(spacing>0 && lifetime>0 && Number.isInteger(limit) && limit>0))throw new RangeError('Invalid scorch trail settings');
  let previous=null, carry=0, serial=0;
  const marks=[];
  function place(x,y,angle,age=0){
    if(marks.length===limit)marks.shift();
    marks.push({x,y,angle,age,seed:++serial});
  }
  return {
    sample(point) {
      if(!point){previous=null;carry=0;return;}
      if(!previous){place(point.x,point.y,0);previous={...point};return;}
      const dx=point.x-previous.x,dy=point.y-previous.y,dist=Math.hypot(dx,dy);
      if(dist>0){
        const angle=Math.atan2(dy,dx);
        const first=spacing-carry;
        // Oldest over-budget points would already have been evicted.
        const skip=Math.max(0,Math.floor((dist-first)/spacing)+1-limit);
        for(let d=first+skip*spacing;d<=dist;d+=spacing)place(previous.x+dx*d/dist,previous.y+dy*d/dist,angle);
        carry=(carry+dist)%spacing;
      }
      previous={...point};
    },
    tick(dt) {
      for(const m of marks)m.age+=Math.max(0,dt);
      while(marks.length && marks[0].age>=lifetime)marks.shift();
    },
    draw(under) {
      for(const m of marks)scorch(brush(under,m,m.angle),m.age/lifetime,m.seed);
    },
    clear(){marks.length=0;previous=null;carry=0;serial=0;},
    get count(){return marks.length;}
  };
}
