// The ground mark uses the contact's world position. Projectiles read their own
// live heading, including after a homing turn. All durations run on the arena clock.
import { drawTaperedPixelRibbon } from './dataArenaPbVfxPrimitives.js';

export function stamp(g, clip, phase, x, y, options) {
  return g.part?.('forge', clip, phase, x, y, options);
}

const fireLooks = {
  'pb-020': ['cinder-orb', 'flare-burst', 1.75],
  'pb-021': ['heel-arc', 'flare-burst', 1.40],
  'pb-084': ['lava-bomb', 'flare-burst', 1.85],
  'pb-091': ['flare-wheel', 'sacred-plume', 1.20],
  'pb-093': ['cinder-orb', 'fire-cross', 1.50],
  'pb-095': ['blaze-fist', 'flare-burst', 1.20],
  'pb-096': ['ember', 'flare-burst', 1.35],
  'pb-101': ['flame-wake', 'flare-burst', 1.85],
  'pb-130': ['flame-wake', 'coal-scar', 1.55],
  'pb-131': ['flame-wave', 'sacred-plume', 1.50],
  'pb-158': ['lava-bomb', 'sacred-plume', 1.45],
  'pb-188': ['wisp', 'wisp', 1.30],
  'pb-194': ['sun-crown', 'flare-burst', 1.75],
  'pb-238': ['sacred-plume', 'sacred-plume', 1.45],
  'pb-282': ['sun-crown', 'sun-crown', 1.15],
  'pb-318': ['wisp', 'wisp', 1.10]
};
const TAU = Math.PI * 2;

export function createForgeFire(live) {
  const scripts = {};
  for (const [id, [body, contact, size]] of Object.entries(fireLooks)) {
    function groundBurst(x, y, radius) {
      live(.55, (h,t,dt,g) => {
        for (let i = 0; i < 5; i++) {
          const a = i * TAU / 5;
          const r = radius * .48 * (1 - (1-t)**3);
          stamp(g, body === 'wisp' ? 'wisp' : 'ember', t, x + Math.cos(a)*r, y + Math.sin(a)*r*.55 - 5,
            {scale:size*(1.15-.45*t),alpha:1-t*t});
        }
      });
    }
    scripts[id] = {
      requiresForge: true,
      cast({x,y,follow,foe,angle = 0,windup = .22}) {
        live(windup, (h,t,dt,g) => {
          const p = follow?.() ?? {x,y};
          if (id === 'pb-020') {
            stamp(g,'cinder-orb',h.age*3%1,p.x+23*Math.cos(angle),p.y+23*Math.sin(angle),{scale:.53+1.04*t});
            return;
          }
          if (id === 'pb-101') {
            for (const side of [-1, 1]) {
              const orbit = side * (9+4*t) * Math.cos(h.age*11);
              stamp(g,'flame-wake',h.age*3%1,p.x+orbit,p.y+side*Math.sin(h.age*11)*7,{rotation:angle-.28*side,scale:.48+1.03*t});
            }
            return;
          }
          if (id === 'pb-091') {
            const fy = (p.footY ?? p.y + 24) + 2;
            const ringR = 44 * (1.12 - 0.36 * t * t);
            (g.under ?? g.top)?.ellipse(p.x, fy, ringR, ringR * 0.42).stroke({ color: 0xff6e1a, width: 4, alpha: 0.85 * Math.min(1, t * 3) });
            for (let k = 0; k < 4; k++) {
              const a = h.age * 7.2 + (k / 4) * TAU;
              const rx = Math.cos(a) * (36 - 12 * t), ry = Math.sin(a) * (18 - 6 * t);
              stamp(g, 'ember', (h.age * 3 + k * 0.25) % 1, p.x + rx, p.y - 6 + ry, { scale: (0.58 + 0.55 * t) * size, alpha: 0.94 });
            }
            stamp(g, 'flare-wheel', (h.age * 3) % 1, p.x + 14 * Math.cos(angle), p.y + 14 * Math.sin(angle), { scale: (0.42 + 0.68 * t) * size });
            return;
          }
          if (id === 'pb-084') {
            const target = foe?.();
            if (target) stamp(g,'coal-scar',t,target.x,target.footY ?? target.y+22,{layer:'under',scale:.75+1.15*t,alpha:.44+.48*t});
          }
          stamp(g, body === 'sun-crown' ? body : body === 'wisp' ? 'wisp' : 'ember', t,
            p.x+10*Math.cos(angle),p.y+10*Math.sin(angle),{scale:(.38+.60*t*t)*size});
        });
      },
      release({x,y,follow,angle = 0}) {
        const c = Math.cos(angle), s = Math.sin(angle);
        live(body === 'sun-crown' ? .56 : .32, (h,t,dt,g) => {
          const p = follow ? follow() : {x,y};
          if (!p) return;
          const atX=p.x+c*16, atY=p.y+s*16;
          if (id === 'pb-091') {
            const fade = 1 - t;
            stamp(g, 'flare-burst', t, atX, atY, { scale: size * (0.95 + 0.35 * t), alpha: fade });
            for (let k = -1; k <= 1; k++) {
              const fa = angle + k * 0.44;
              const d = 14 + 34 * t;
              stamp(g, 'ember', t, atX + Math.cos(fa) * d, atY + Math.sin(fa) * d, { scale: size * 0.72 * fade, alpha: fade });
            }
          } else if (id === 'pb-282') {
            stamp(g,'sun-crown',t,p.x,p.y-21-20*t,{scale:(.65+.5*Math.sin(t*Math.PI))*size,alpha:1-t*t});
          } else if (id === 'pb-130') {
            const lift = 32 * (1 - t*t);
            stamp(g, 'flame-wake', t, atX, atY - lift, {rotation:Math.PI/2, scaleX:size, scaleY:size*.68, alpha:1-t*t});
          } else if (['heel-arc','blaze-fist','flame-wake','sacred-plume'].includes(body)) {
            stamp(g,body,t,atX,atY,{scale:size,rotation:body==='sacred-plume'?0:angle,alpha:1-t*t});
          } else {
            stamp(g,'ember',t,atX,atY,{scale:(.85-.4*t)*size,alpha:1-t});
          }
        });
      },
      projectile({follow,angle=0,life=1.2}) {
        live(life,(h,t,dt,g)=>{
          const p=follow(); if(!p){h.age=h.life;return}
          const a=p.angle??angle, phase=h.age*3%1;
          if(id==='pb-091'){
            const nx=-Math.sin(a), ny=Math.cos(a);
            const sway=Math.sin(h.age*24)*14;
            const px=p.x+nx*sway, py=p.y+ny*sway;
            h.pts=(h.pts??[]).concat([[px,py]]).slice(-9);
            drawTaperedPixelRibbon({g,pts:h.pts,mainColor:0xff6e1a,coreColor:0xfff4b0,deepColor:0x9c1c08,headWidth:18,alpha:.94,sparkle:false,clock:h.age});
            stamp(g,'flame-wake',phase,px-14*Math.cos(a),py-14*Math.sin(a),{rotation:a,scale:.88*size});
            stamp(g,body,phase,px,py,{scale:size*1.12});
            for(const side of [-1,1]){
              const oa=h.age*14+side*Math.PI*.5;
              stamp(g,'ember',(phase+.35)%1,px+Math.cos(oa)*18,py+Math.sin(oa)*12,{scale:.62*size,alpha:.9});
            }
          } else if(body==='flame-wave'){
            for(let i=-2;i<=2;i++){
              const dx=-i*i*3, dy=i*11;
              stamp(g,'sacred-plume',phase,p.x+dx*Math.cos(a)-dy*Math.sin(a),p.y+dx*Math.sin(a)+dy*Math.cos(a),{scale:size*(1-.12*Math.abs(i))});
            }
          } else {
            stamp(g,'flame-wake',phase,p.x-12*Math.cos(a),p.y-12*Math.sin(a),{rotation:a,scale:.70*size});
            stamp(g,body,phase,p.x,p.y,{scale:size});
          }
        });
      },
      hit({x,y,groundY=y,angle=0,heavy=false}) {
        live(.38,(h,t,dt,g)=>{
          const scale=size*(heavy?1.22:1)*(.92+.30*Math.sin(t*Math.PI));
          if(contact==='fire-cross'){
            for(let i=0;i<4;i++){
              const a=i*Math.PI/2+angle,d=21*(1-(1-t)**3)*size;
              stamp(g,'flame-wake',t,x+Math.cos(a)*d,y+Math.sin(a)*d,{scale,rotation:a,alpha:1-t*t});
            }
          }else if (id === 'pb-095' || id === 'pb-021') {
            const dx = Math.cos(angle), dy = Math.sin(angle);
            stamp(g, body, t, x - dx * 8, y - dy * 8, {rotation: angle, scale: size * (1 - t * 0.28), alpha: 1 - t});
            stamp(g, 'flare-burst', t, x, y, {scale: scale * 0.78, alpha: 1 - t*t});
          }else if(contact==='coal-scar'){
            const distance = 27 * (1-(1-t)**3);
            for (const side of [-1, 1]) {
              stamp(g,'flare-burst',t,x+side*distance,groundY-3,{scaleX:scale*1.15,scaleY:scale*(.6-.23*t),alpha:1-t*t});
            }
          }else if(id==='pb-091'){
            const fade=1-t*t;
            (g.under??g.top)?.ellipse(x,groundY+3,24+52*t,(24+52*t)*.42).stroke({color:0xff741c,width:4.5,alpha:.86*fade});
            stamp(g,contact,t,x,y,{scale:scale*1.18,alpha:fade});
            for(let k=0;k<4;k++){
              const pa=k*Math.PI*.5+t*2.4+angle, d=16+34*(1-(1-t)**3);
              stamp(g,'ember',t,x+Math.cos(pa)*d,y+Math.sin(pa)*d*.72,{scale:scale*.76*(1-t*.35),alpha:fade});
            }
          }else stamp(g,contact,t,x,y,{scale,alpha:1-t*t});
        });
        if(contact!=='wisp' && contact!=='sun-crown')live(.76,(h,t,dt,g)=>{
          stamp(g,'coal-scar',t,x,groundY,{layer:'under',scale:size*1.25,alpha:.79*(1-t*t)});
        });
      },
      area({x,y,radius=80}){
        if(id==='pb-282')return true;
        groundBurst(x,y,radius);
        if(id==='pb-158') live(.48,(h,t,dt,g)=>{
          stamp(g,'sacred-plume',t,x,y-6,{scaleX:1.7,scaleY:1.8+1.6*Math.sin(t*Math.PI),alpha:1-t*t});
        });
        return true;
      },
      markMeteorSite({x,y,delay}) {
        if (id !== 'pb-084' && id !== 'pb-158') return;
        live(delay+.055,(h,t,dt,g)=>{
          stamp(g,'coal-scar',t,x,y,{layer:'under',scale:size*(.76+.38*t),alpha:.83});
          stamp(g,'ember',h.age*3%1,x,y-2,{scale:.36+.36*t});
        });
      },
      meteorDrop({x,y,radius=75}){
        // The scene queues a falling meteor 0.4 seconds before the placed zone bursts.
        live(.4,(h,t,dt,g)=>{
          const lift=120*(1-t*t);
          stamp(g,'coal-scar',t,x,y,{layer:'under',scale:size*(.5+.8*t),alpha:.5});
          stamp(g,'flame-wake',t,x-8,y-lift-16,{rotation:1.27,scale:size*1.16});
          stamp(g,'lava-bomb',t,x-(1-t)*radius*.25,y-lift,{scale:size*(.7+.3*t),rotation:t*1.7});
        });return true;
      },
      vortex({x,y,radius=90,durationSec=.95}){
        live(durationSec+.045,(h,t,dt,g)=>{
          if (h.age >= durationSec) {
            stamp(g,'ember',.65,x,y-4,{scale:.66,alpha:.75});
            return;
          }
          if(id==='pb-318'){
            for(let i=0;i<4;i++){
              const a=h.age*5+i*Math.PI/2;
              const remaining = Math.min(1, Math.max(0, (1-t)/.36));
              stamp(g,'wisp',h.age*3%1,x+remaining*radius*.45*Math.cos(a),y+remaining*radius*.23*Math.sin(a)-9,{scale:1.2,alpha:Math.min(1,(1-t)*6)});
            }
          } else {
            // Both planes sample the same original tornado pose around the same fixed foot.
            const edge = Math.min(.24, durationSec*.26), left = durationSec-h.age;
            const stage = h.age<edge ? 'start' : left<edge ? 'end' : 'loop';
            const frame = stage==='start' ? h.age/edge : stage==='end' ? 1-left/edge : ((h.age-edge)*32)%32/32;
            const scale = Math.max(.9,Math.min(2.15,radius/49));
            stamp(g,'funnel-rear-'+stage,frame,x,y,{layer:'under',scale});
            stamp(g,'funnel-front-'+stage,frame,x,y,{scale});
          }
        });return true;
      },
      surfWave({follow,angle=0}){
        live(.55,(h,t,dt,g)=>{
          const p=follow();if(!p)return;
          for(let j=-2;j<=2;j++)stamp(g,'sacred-plume',(t+j*.1+1)%1,p.x-12*j*Math.sin(angle),p.y+12*j*Math.cos(angle)-4,
            {scale:size*(1.4-.17*Math.abs(j)),alpha:1-t*t});
        });return true;
      },
      ult({center,angle=0}){
        if(!center)return false;
        this.release({...center,angle});
        return true;
      }
    };
  }
  return scripts;
}
