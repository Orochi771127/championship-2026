import { court } from '../../modes/dataArena/dataArenaBossFight.js';

// Draw on the stage's existing ground layer. No independent clocks, textures,
// display objects or particles. Freeze, replay and cleanup follow the scene.
const tau = 2*Math.PI;
const stroke = (g, points, width, color, alpha) => g.poly(points, false).stroke({ width, color, alpha, cap:'round', join:'round' });

// Keep the decorative wood inside the painted hazard, including its clipped ends.
function room(x,y,a) {
  const u=Math.cos(a), v=Math.sin(a);
  return Math.min((u>0 ? court.right-x : x-court.left)/Math.max(.0001,Math.abs(u)),
    (v>0 ? court.bottom-y : y-court.top)/Math.max(.0001,Math.abs(v)));
}
function branch(g, x, y, angle, reach, alpha, leaf) {
  const length = Math.min(reach,room(x,y,angle)-24);
  if (length < 12) return;
  const dx = Math.cos(angle)*length, dy = Math.sin(angle)*length;
  const k = Math.min(.065,16/length);
  const stem = [x,y, x+dx*.36-dy*k,y+dy*.36+dx*k, x+dx*.77+dy*k*.6,y+dy*.77-dx*k*.6, x+dx,y+dy];
  stroke(g,stem,19,0x552528,alpha);
  stroke(g,stem,9,0xdd8137,alpha);
  stroke(g,stem,3,0xffdc75,alpha);
  if (leaf && length>195) {
    const sx=x+dx*.76, sy=y+dy*.76;
    for (const sign of [-1,1]) {
      const a=angle+sign, u=Math.cos(a), v=Math.sin(a);
      g.poly([sx,sy,sx+17*u-10*v,sy+17*v+10*u,sx+41*u,sy+41*v,sx+24*u+8*v,sy+24*v-8*u])
        .fill({ color:sign<0?0xc5ee56:0x6bb745, alpha });
    }
  }
}

// Testable independently of WebGL. Use the exact same vertices for the outer
// stroke, danger fill and landing. Only the interior motion changes with time.
export function drawBossFloor(g, state, body, { rich, reducedMotion }) {
  const w = state.warning ?? state.impact;
  if (!w) {
    const rest = state.action==='REST';
    if (rest || state.action==='PHASE' || state.action==='ENTER') {
      const r = rest ? 132 : 168;
      g.ellipse(body.x,body.y,r,r*.71).stroke({color:rest?0x67ffdc:0xffda54,width:8,alpha:.82});
      if (rest) {
        for (const side of [-1,1]) {
          const x=body.x+side*148;
          stroke(g,[x+side*20,body.y-24,x,body.y,x+side*20,body.y+24],9,0xbaffd2,.92);
        }
      }
    }
    return;
  }
  const hit = !state.warning, t = hit ? 1 : 1-state.left/w.windup;
  const fade = hit ? Math.max(0,1-(w.age/.42)**2) : 1;
  const tint = hit ? 0xffad38 : 0xff3648;
  const intensity = hit ? .42 : .28+.21*t*t;
  for (const points of w.areas) {
    g.poly(points).fill({color:tint,alpha:intensity*fade});
    g.poly(points).stroke({color:hit?0x824126:0x8c122e,width:12,alpha:.86*fade});
    g.poly(points).stroke({color:hit||t>.79?0xffef9b:0xff8c77,width:6,alpha:fade});
  }
  if (!hit) {
    // A constant-location clock at the foot is readable even on a small phone.
    g.moveTo(w.x,w.y-118).arc(w.x,w.y,118,-Math.PI/2,-Math.PI/2+tau*Math.max(.001,t)).stroke({width:9,color:0xfff2ac});
  }
  const grow = hit ? 1 : reducedMotion ? .18 : .15+.81*t**3;
  const leaves = rich && !reducedMotion;
  if (w.shape==='FALL') {
    for (const points of w.areas) {
      const x=points.reduce((a,p)=>a+p.x,0)/points.length;
      const y=points.reduce((a,p)=>a+p.y,0)/points.length;
      const h=hit||reducedMotion ? 0 : 132*(1-t**3);
      g.ellipse(x,y,30,12).fill({color:0x4a1724,alpha:.6*fade});
      if (hit) {
        for (let j=0;j<5;j++) branch(g,x,y,j*tau/5,72,fade,leaves);
      } else {
        if (h>0) stroke(g,[x,y-h-50,x,y-h],10,0xffd159,.42);
        g.ellipse(x,y-h,18,22).fill(0xffb034).stroke({color:0x712625,width:5});
        g.ellipse(x,y-h-14,22,10).fill(0x9bd543);
      }
    }
  } else if (w.shape==='LANE') {
    const u=Math.cos(w.aim), v=Math.sin(w.aim);
    for (const n of [-1,0,1]) {
      const x=w.x+14*u-n*w.width*.2*v, y=w.y+14*v+n*w.width*.2*u;
      branch(g,x,y,w.aim,room(x,y,w.aim)*grow,fade,leaves);
    }
  } else if (w.shape==='GAPS') {
    for (let i=0;i<6;i++) {
      const a=w.aim+i*tau/6, start=w.inner+14;
      if (room(w.x,w.y,a)<=start+32) continue;
      branch(g,w.x+start*Math.cos(a),w.y+start*Math.sin(a),a,(w.outer-start-20)*grow,fade,leaves);
    }
  } else if (w.shape==='ARC') {
    const start=w.aim-w.arc/2+.16, end=start+grow*(w.arc-.32);
    const path=[];
    for(let i=0;i<=24;i++){
      const a=start+(end-start)*i/24, r=Math.min(w.radius*.76,room(w.x,w.y,a)-24);
      path.push(w.x+r*Math.cos(a),w.y+r*Math.sin(a));
    }
    stroke(g,path,18,0xffce59,fade*.85);
    branch(g,w.x,w.y,end,w.radius-26,fade,leaves);
  } else {
    for (let i=0;i<9;i++) branch(g,w.x,w.y,i*tau/9,(w.radius-20)*grow,fade,leaves);
  }
}

// The reviewed playback owns wind-up and release frames. Its action ids are
// per actor, so the serial stays stable over hit-stop and repeated renders.
export function bossPose(playback, state, time) {
  const cue = state.warning ?? state.impact;
  if (!cue || (state.warning && state.left>.44)) return null;
  playback.observe({type:state.warning?'CAST':'CAST_RELEASE',actionId:cue.serial,t:time,angle:cue.aim,
    moveType:cue.shape==='ARC'||cue.shape==='CHASE'?'MELEE':'RANGED'});
  return cue.serial;
}

export function bossSound(audio, event) {
  if (event.beat==='REST') return audio?.play('level');
  if (event.beat==='PHASE') return audio?.play('roar');
  const archetype = ({ LANE:'GROUND_SPIKES', FALL:'METEOR_RAIN', GAPS:'SHOCKWAVE_RING',
    ARC:'MULTI_DASH', CHASE:'LEAP_SLAM' })[event.shape];
  const element = event.shape==='CHASE' ? 'earth' : 'nature';
  if (event.beat==='WARN') {
    audio?.play('warn');
    audio?.playWindup({ archetype,element,duration:event.windup });
  } else if (event.beat==='LAND') audio?.playMove({ archetype,element,phase:'hit' });
}

