// Only the warning sign is vector geometry. Its vertices include the real
// clipped outer edges and safe gaps. All illustration uses PB pixel parts.
export function drawBossFloor(g, state) {
  const w = state.warning ?? state.impact;
  if (!w || w.age > 0) return;
  const t = state.warning ? 1-state.left/w.windup : 1;
  for (const points of w.areas) {
    g.poly(points).fill({color:0xe6223a,alpha:.31+.18*t*t});
    g.poly(points).stroke({color:0x8c1734,width:6,alpha:.86});
    g.poly(points).stroke({color:t>.8?0xffecad:0xffaaa0,width:3,alpha:1});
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

