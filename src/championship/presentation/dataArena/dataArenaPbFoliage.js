// Ground-plane heading and leaf altitude are independent so a fan also reads from behind.
const fan = [-0.10, 0.63, -0.71, 0.96, -1, 0.30, -0.40];
const leaves = ['ochre', 'willow', 'copper', 'willow', 'ochre', 'copper', 'willow'];
const clamp = value => Math.max(0, Math.min(1, value));
const mix = (a, b, t) => a + (b - a) * t;
const turn = Math.PI * 2;

function canopy(at, angle, age, i) {
  const side = fan[i], up = clamp(age / (0.09 + i * 0.005));
  const burst = 1 - (1 - up) ** 2;
  const fall = clamp((age - 0.10 - i * 0.004) / 0.48);
  const sway = Math.sin(fall * 8 + i) * 7 * Math.min(1, fall * 4);
  const sideOffset = (side * 66 + sway) * burst;
  const forward = 14 + burst * (26 + ((i * 3) % 7) * 10);
  return {
    x: at.x + Math.cos(angle) * forward - Math.sin(angle) * sideOffset,
    y: at.y + Math.sin(angle) * forward + Math.cos(angle) * sideOffset * 0.70
      - burst * (64 + (i % 3) * 13) + fall * (52 + (i % 2) * 8),
    roll: (age * (2.2 + i * 0.13) + i * 0.21) % 1,
    rotation: side * 0.86 - 0.38 + Math.sin(fall * 9 + i) * 0.44
  };
}

function leaf(g, index, pose, scale, alpha = 1) {
  const {x, y, roll, rotation} = pose;
  if (g.part?.('foliage', leaves[index], roll, x, y, {scale, rotation, alpha})) return;
  const dx = Math.cos(rotation) * scale * 12, dy = Math.sin(rotation) * scale * 12;
  const w = 0.12 + Math.abs(Math.cos(roll * turn)) * 0.32;
  g.top.poly([x-dx,y-dy,x-dy*w,y+dx*w,x+dx,y+dy,x+dy*w,y-dx*w])
    .fill({color: [0xd59848,0x8fa94a,0xc16e4a][index%3], alpha});
}

function cut(g, phase, x, y, angle, scale, alpha) {
  if (g.part?.('foliage','incision',phase,x,y,{rotation:angle,scale,alpha})) return;
  const dx = 29 * scale * Math.cos(angle), dy = 29 * scale * Math.sin(angle);
  g.top.moveTo(x-dx,y-dy).lineTo(x+dx,y+dy).stroke({width:3,color:0xffedba,alpha});
}

function whip(g, from, to, lift, extension, alpha, sharedInk) {
  const dx = to.x - from.x, dy = to.y - from.y;
  const side = dx >= 0 ? 1 : -1;
  const line = [[from.x, from.y]];
  for (let i=1; i<=18; i++) {
    const t = i / 18, u = t * extension, wave = Math.sin(t * Math.PI) * lift * extension;
    line.push([from.x+dx*u + Math.sin(t*turn)*wave*0.16*side, from.y+dy*u-wave]);
  }
  if (sharedInk?.limb(g.top, line, 0.95, {alpha})) {
    const [x, y] = line[18], [px, py] = line[17];
    g.part?.('foliage','whip-tip',0,x,y,{rotation:Math.atan2(y-py,x-px),scale:1,alpha});
    return;
  }
  let prev = from;
  for (let i=1; i<=18; i++) {
    const t = i / 18, u = t * extension;
    const wave = Math.sin(t * Math.PI) * lift * extension;
    const p = {x:from.x+dx*u + Math.sin(t*turn)*wave*0.16*side, y:from.y+dy*u-wave};
    const width = (1-u) * 5 + 2;
    const rotation = Math.atan2(p.y-prev.y,p.x-prev.x);
    for (const [offset,thick,color] of [[1,width+3,0x1d382b],[0,width,0x537546],[-1,width*0.40,0xb2c570]]) {
      g.top.moveTo(prev.x,prev.y+offset).lineTo(p.x,p.y+offset).stroke({color,width:thick,alpha});
    }
    if (i%4===1 && i<15) g.part?.('foliage','thorn',0,p.x,p.y,{rotation:rotation+(i%8===1?0.35:1.6),scale:0.9*(1-u*0.5),alpha});
    if (i===18) g.part?.('foliage','whip-tip',0,p.x,p.y,{rotation,scale:1,alpha});
    prev=p;
  }
}

export function createPbFoliageScripts(live, sharedInk = null) {
  // Per action: each physical projectile takes exactly its own leaf out of the canopy.
  const casts = new Map();
  return {
    razorLeaf: {
      cast({follow,angle=0,windup=0.18}) {
        const origin=follow?.();
        if (!origin) return;
        const cast={origin,angle,age:0,fired:new Set()};
        casts.set(origin.casterId,cast);
        live(windup+0.60,(h,t,dt,g)=>{
          cast.age=h.age;
          const at=follow?.() ?? origin;
          cast.origin=at;
          for(let i=0;i<7;i++) {
            if(cast.fired.has(i)) continue;
            const pose=canopy(at,angle,h.age,i);
            leaf(g,i,pose,(0.55+clamp(h.age*12)*1.03)*(0.92+i%3*0.06),clamp((1-t)*12));
          }
          if(h.age+dt>=h.life && casts.get(origin.casterId)===cast) casts.delete(origin.casterId);
        });
      },
      projectile({follow,angle=0,life=1}) {
        const start=follow?.(); if(!start)return;
        const i=start.burstIndex ?? 0, candidate=casts.get(start.casterId);
        const cast=candidate?.origin.actionId===start.actionId ? candidate : null;
        const launch=cast ? canopy(cast.origin,cast.angle,cast.age,i) : {...start,rotation:angle,roll:0};
        cast?.fired.add(i);
        live(life,(h,t,dt,g)=>{
          const at=follow?.(); if(!at){h.age=h.life;return;}
          const blend=clamp(h.age/0.095);
          const x=mix(launch.x,at.x,blend), y=mix(launch.y,at.y-12,blend);
          const heading=Math.atan2(at.y-12-launch.y,at.x-launch.x);
          const rotation=blend<1 ? heading : (at.angle ?? angle);
          g.part?.('foliage','racing-edge',0,x,y,{rotation,scale:0.8+0.45*blend,alpha:blend});
          leaf(g,i,{x,y,rotation,roll:0.12+blend*0.095},1.38);
        });
      },
      hit({x,y,angle=0,hitIndex=0,final}) {
        const i=hitIndex ?? 0, a=angle+(i%2 ? 0.38 : -0.48);
        live(final?0.28:0.135,(h,t,dt,g)=>{
          cut(g,t,x,y,a,(final?1.68:1.06),1-t*t);
          if(final && t<0.66) cut(g,t*1.5,x,y,angle+0.69,1.25,1-t*1.4);
          for(let k=0;k<(final?5:2);k++){
            const r=a+k*2.31+i;
            leaf(g,(i+k)%7,{x:x+Math.cos(r)*(6+42*t),y:y+Math.sin(r)*27*t-12*t+22*t*t,
              rotation:r+t*3,roll:(t+k*0.2)%1},0.23+0.10*(k%2),1-t);
          }
        });
      }
    },
    vineWhip: {
      cast({follow,angle=0,windup=0.22}) {
        live(windup,(h,t,dt,g)=>{
          const at=follow?.(); if(!at)return;
          const c=Math.cos(angle),s=Math.sin(angle);
          const from={x:at.x+6*c,y:at.y+6*s};
          whip(g,from,{x:from.x-19*c-7*s,y:from.y-14-8*s},15,Math.min(1,t*3),1,sharedInk);
        });
      },
      projectile(){},
      hit({x,y,caster,angle=0,final}) {
        const duration=final?0.30:0.22;
        live(duration,(h,t,dt,g)=>{
          const from=caster?.(); if(!from)return;
          const ext=1-clamp((t-(final?0.44:0.32))/(final?0.56:0.68))**1.3;
          whip(g,from,{x,y},final?53:25,ext,clamp((1-t)*6),sharedInk);
          if(t<0.76) {
            if(!g.part?.('foliage','bark-snap',t/0.76,x,y,{rotation:angle+(final?-0.45:0.15),scale:final?1.75:1.14,alpha:1-t})){
              cut(g,t,x,y,angle-0.55,1.0,1-t);
            }
          }
        });
      }
    }
  };
}
