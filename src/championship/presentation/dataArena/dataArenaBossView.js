import { bossFill } from '../../modes/dataArena/dataArenaBossFight.js';

// Only the warning sign is vector geometry. Its vertices include the real
// clipped outer edges and safe gaps. All illustration uses PB pixel parts.
export function drawBossFloor(g, state) {
  const w = state.warning ?? state.impact;
  if (!w || w.age > 0) return;
  const left = state.warning ? state.left : 0;
  const t = Math.max(0,1-left/w.windup);
  const hot = left<=.2;
  // The full footprint never disappears behind the clock. A double edge
  // and broken light stitching retain the sign even without red perception.
  for (const points of w.areas) {
    g.poly(points).fill({color:0xa70d34,alpha:.22});
  }
  for (const points of bossFill(w,t)) {
    const xy=[];
    for (const p of points) xy.push(p.x,p.y);
    g.poly(xy).fill({color:0xff322d,alpha:hot ? .46 : .32});
    if (t<1) g.poly(xy).stroke({color:0xffbd61,width:4,alpha:.86});
  }
  for (const points of w.areas) {
    g.poly(points).stroke({color:0x47182b,width:10,alpha:.87});
    g.poly(points).stroke({color:hot?0xfff6bf:0xff9480,width:hot?6:3,alpha:1});
    let a=points.at(-1), offset=0;
    for(const b of points) {
      const dx=b.x-a.x, dy=b.y-a.y, len=Math.hypot(dx,dy);
      for(;offset<len;offset+=39) {
        const f=offset/len, x=a.x+dx*f, y=a.y+dy*f;
        const l=Math.min(14,len-offset)/len;
        g.moveTo(x,y).lineTo(x+dx*l,y+dy*l);
      }
      offset-=len; a=b;
    }
    g.stroke({width:hot?7:5,color:0xfff5cd,alpha:.96});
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
  if (event.beat==='STEP') return audio?.play('hit');
  if (event.beat==='REST') return audio?.play('level');
  if (event.beat==='PHASE') return audio?.play('roar');
  const archetype = ({ LANE:'GROUND_SPIKES', FALL:'METEOR_RAIN', GAPS:'SHOCKWAVE_RING',
    ARC:'MULTI_DASH', CHASE:'LEAP_SLAM' })[event.shape];
  const element = { LANE:'earth', FALL:'wood', GAPS:'earth', ARC:'wood', CHASE:'earth' }[event.shape];
  if (event.beat==='WARN') {
    audio?.play('warn');
    audio?.playWindup({ archetype,element,duration:event.windup });
  } else if (event.beat==='LAND') {
    // The wall voice is a resonant double knock. Foliage uses the wind cut
    // and wood grain. The other two landings use the deep ground voices.
    const options = { FALL:{material:'WOOD',step:5}, ARC:{step:3},
      LANE:{step:1}, GAPS:{}, CHASE:{ultimate:true} };
    audio?.playMove({ archetype,element,phase:'hit',...options[event.shape] });
  }
}

