import { ward } from './dataArenaBossUltimate.js';
import { rimReach } from '../../modes/dataArena/dataArenaBossFight.js';

// Victory has already been decided. Stretch the existing 1.3 s KO playback,
// never the encounter clock, with the arena's single time-scale authority.
export const fallRate=.60;
const tau=2*Math.PI;
const unit=n=>Math.max(0,Math.min(1,n));
const ease=t=>1-(1-unit(t))**3;
export function conquestGesture(state,field,opening,time,angle,still) {
  const down=state.action==='DOWN', kneel=state.kneel;
  if(!opening && !down && !kneel && state.action!=='PHASE') return null;
  const sea=field==='field_zb02_01', rock=field==='field_zb03_01';
  const pose=(pose,phase)=>({pose,phase,angle:angle??Math.PI/2});
  const bow=amt=>sea?pose('melee',amt*.54):rock?pose('melee',amt*.36):pose('special',amt*.57);
  if(opening) return time<.1 || time>1.62?pose('idle',0):bow(1-ease((time-1.25)/.4));
  if(state.action==='PHASE') return pose('ranged',unit(state.age/.8));
  if(kneel && !sea && !rock && state.left>.48) return pose('hurt',still?1:(.5+.5*Math.cos(state.age*8)));
  if(kneel) return bow((still?1:.92+.08*Math.cos(8*state.age))*unit(state.left/.6));
  const t=state.age/fallRate;
  if(t<.36) return pose('hurt',still?1:unit(t/.3));
  return t<.89?bow(ease((t-.36)/.33)):null;
}

// Keep the soles on the same tile across clips with different canvas trims.
export function conquestPose(sprite,b,still) {
  const down=b.action==='DOWN';
  if(!b.kneel && !down) return false;
  const tex=sprite.texture,box=tex.trim??tex.orig;
  sprite.y-=(box.y+box.height-sprite.anchor.y*tex.orig.height)*sprite.scale.y;
  const t=down?b.age/fallRate:b.age;
  const lower=down?ease((t-.34)/.34):ease(t/.2)*unit(b.left/.6);
  const breath=still||down?0:Math.round(Math.cos(8*t)*2)*3;
  sprite.y+=lower*(34+breath);
  if(down) {
    if(!still && t<.6) sprite.x+=Math.round(4*Math.sin(t*32)*(1-t/.6))*3;
    sprite.y+=36*ease((t-.83)/.25);
    sprite.alpha=1; // Hold the loaded faint cel through the results transition.
  }
  return true;
}

function dust(g,b,t,far) {
  if(t<0||t>=1) return;
  const n=far?19:11;
  for(let i=0;i<n;i++) {
    const a=i*tau/n+.1*Math.sin(i*7), front=Math.sin(a)>0;
    const u=unit(t*(1.1+.11*Math.sin(i*3)));
    const r=far?rimReach(b,a)-21:170+i%4*26;
    const travel=56+(r-56)*(g.still?.45:ease(u*.84));
    const x=b.x+travel*Math.cos(a),y=b.y+travel*Math.sin(a)*(far?1:.52);
    // Falling bodies extend 70 units below their rule anchor. Keep the
    // roll on the ground plane, behind both actors even at take-off.
    const falling=g.state.action==='DOWN';
    const key=far && front?'fall0':'roll'+(far?2:front?1:0);
    const f=Math.min(5,Math.floor(6*u));
    g.part('boss-common/'+key,f/6,x,y+(falling?70*(1-u):0),Math.cos(a)>0?3:-3,1,falling?null:y);
  }
}

export function conquestEffects(g,k,b,time,opening,hit) {
  const s=g.state,pack=k.packs[0];
  if(s.action==='DOWN') {
    const t=s.age/fallRate;
    if(t<.32) g.part('boss-common/hit2',.34+.65*t/.32,b.x,b.y-112,3,1,b.y+5);
    dust(g,b,(t-.39)/.54,false);
    dust(g,b,(t-.83)/1.01,true);
    if(t>=.85 && t<1.5) {
      const u=unit((t-.85)/.65);
      for(const sign of [-1,1]) {
        const x=b.x+sign*(85+300*ease(u));
        g.part('boss-common/roll1',u,x,b.y+78,sign*3);
      }
    }
    return;
  }
  const phase=s.action==='PHASE';
  if(phase) {
    // Shed individual plates, one per take-off. Front and back faces
    // tumble in flight, touch the floor, rebound once, then chip apart.
    for(let i=0;i<8;i++) {
      const u=(s.age-[0,.07,.025,.114,.093,.04,.145,.129][i])/.665;
      if(u<0 || u>=1) continue;
      const side=i%2?1:-1;
      const takeoff=g.waist?.waistY??b.y-144;
      const ground=b.y+((i*73)%165)-57;
      const flight=unit(u/.57),bounce=unit((u-.57)/.25);
      const lift=g.still?0:4*(flight*(1-flight)*(58+i*12)+bounce*(1-bounce)*(30+3*i));
      const x=b.x+side*(23+i*6+(g.still?110:(152+(i*97)%213)*(1-(1-u)**2)));
      const y=ground+(takeoff+(i%3-1)*49-ground)*(1-flight*flight)-lift;
      const f=u<.57?(i+Math.floor(u*8))%3:u<.82?2:Math.min(5,3+Math.floor((u-.82)/.06));
      g.part(pack+'/shard',f/6,x,y,side*3,1,b.y+12+i);
    }
    dust(g,b,(s.age-.39)/.43,false);
  } else if(opening && time<1.53) {
    const t=unit(time/1.53);
    for(let i=0;i<9;i++) {
      const sign=i%2?1:-1,u=unit((t-.05*(i%4))*1.29);
      const x=b.x+sign*(55+(67+10*i)*ease(u));
      const y=b.y-(g.still?0:4*u*(1-u)*(32+7*i));
      const f=Math.min(5,Math.floor(6*u));
      if(u===1) continue;
      g.part(pack+'/plate0',f/6,x,y,sign*3,1,b.y+12+i);
    }
    dust(g,b,t,false);
  }
  if(s.kneel) dust(g,b,s.age/.64,false);
  if(hit) {
    const t=unit((time-hit.time)/.29);
    if(t<1) {
      const dx=g.player.x>b.x?1:-1;
      const x=b.x+dx*(hit.open?42:75+57*ease(t));
      const y=b.y-116-(g.still?0:22*4*t*(1-t));
      g.part('boss-common/hit'+(hit.open?2:0),.34+t*.65,x,y,3,1,2040);
    }
  }
  playerWard(g);
}

export function playerWard(g) {
  // Active Guard now renders the unified 3D hexagonal honeycomb shield in dataArenaPixiScene;
  // keep legacy boss ward strictly for non-guard barrier states so shields never stack.
  if(g.player.barrier>0 && !(g.player.guardTimer>0) && !g.ultimate.shielded()) {
    ward(g,0,1);
  }
}

export function tierFlakes(g,body,time) {
  const rank=['NORMAL','HARD','HELL','APEX'].indexOf(g.state.tier);
  if(rank<1 || g.state.action==='DOWN') return;
  for(let i=0;i<2+rank;i++) {
    const u=(i*.381+(g.still?0:time*.8))%1;
    const x=body.x+(i%2?1:-1)*(96+24*Math.sin(i+u*4));
    g.part('boss-common/fleck1',.51+u*.48,x,body.y-235*ease(u*.66),3,1,body.y+1,
      0,1,[0,0xffdf75,0xff7334,0xff2984][rank]);
  }
}
