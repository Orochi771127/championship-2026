import { pb324BodyTraits } from '../../modes/dataArena/dataArenaPb324Catalog.js';

export function usesFirebird(moveId, speciesId) {
  if (moveId !== 'pb-098') return false;
  const traits = pb324BodyTraits(String(speciesId).replace(/^species-/, '')) ?? '';
  return traits.includes('W') && traits.includes('K');
}

const unit = n => Math.max(0, Math.min(1, n));

// Lift and transformation share the caster's anticipation clock. Land before release
// so a point-blank collision and a long lunge can both use their real contact frame.
export function firebirdPose(progress) {
  const rise = unit(progress / 0.42);
  const land = unit((progress - 0.66) / 0.34);
  return { lift: 40 * (1 - (1-rise)**2) * (1-land*land),
    cover: unit((progress-0.19)/0.22) };
}

export function createFirebirdEffect(live) {
  function flight(g, clip, frame, x, y, angle, scale, alpha = 1) {
    const left = Math.cos(angle) < 0;
    // Keep the painted dorsal feathers on top when flying towards the left.
    const tilt = Math.atan2(Math.sin(angle)*0.72, Math.abs(Math.cos(angle)));
    return g.part('firebird',clip,unit(frame),x,y,{rotation:left?-tilt:tilt,
      flip:left?-1:1,scale,alpha});
  }
  return {
    cast({follow,windup,angle}) {
      const origin=follow?.();
      if (!origin) return;
      live(windup,(h,t,dt,g)=>{
        const at=follow();
        if (!at) { h.age=h.life; return; }
        if(t<0.53) g.part('firebird','takeoff-dust',t/0.53,origin.x,origin.footY,{layer:'under',scale:0.84});
        const clip=t<0.4?'ignite':t<0.72?'spread':'fold';
        const phase=t<0.4?t/0.4:t<0.72?(t-0.4)/0.32:(t-0.72)/0.28;
        flight(g,'phoenix-'+clip,phase,at.x,at.y,angle,0.74,unit(t/0.18));
      });
    },
    release({follow,angle}) {
      live(0.46,(h,t,dt,g)=>{
        const at=follow?.();
        if (!at || !at.firebirdDashing) { h.age=h.life; return; }
        const dx=Math.cos(angle),dy=Math.sin(angle);
        flight(g,'trail-feathers',t,at.x-dx*24,at.y-dy*24,angle,0.84);
        flight(g,'phoenix-dive',t,at.x,at.y,angle,0.74);
      });
    },
    hit({x,y,angle}) {
      live(0.34,(h,t,dt,g)=>{
        if(t<0.44) flight(g,'phoenix-shed',t/0.44,x,y,angle,0.66,1-t/0.44);
        flight(g,'hit-feathers',t,x,y,angle,1.15);
      });
    }
  };
}
