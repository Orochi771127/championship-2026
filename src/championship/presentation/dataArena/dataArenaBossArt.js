import { lampField, lampKit, lampMoves, lampPose, lampLife, lampShade, darkHit } from './dataArenaBossLamp.js';
import { spearField, spearKit, spearMoves, spearPose, spearLife, farHit } from './dataArenaBossSpear.js';
import { oathField, oathKit, oathMoves, oathPose, oathShield, iceWeather, shieldFront } from './dataArenaBossOath.js';
import { conquestPose, conquestEffects, playerWard, tierFlakes } from './dataArenaBossConquest.js';
import { createBossMat } from './dataArenaBossMat.js';
import { breathAngle } from './dataArenaBossView.js';
import { createUltimate, ultimatePose } from './dataArenaBossUltimate.js';
import { createPbPartLibrary } from './dataArenaPbPartLibrary.js';
import { createPbPixelBrush } from './dataArenaPbPixelBrush.js';
import { court, courtRatio, bossWet, rimReach as reach, bossContains } from '../../modes/dataArena/dataArenaBossFight.js';

// Move ids are preload keys for the shared PB library, never attacks given to
// a fighter. A row may mix kits (e.g. a last boss borrowing earlier attacks).
const grove = {
  tag:'boss-grove/tag', mist:'boss-grove/haze', earth:'boss-grove/loose-earth',
  shelf:'boss-grove/shelf', husk:'boss-grove/husk',
  packs:['boss-grove','boss-common'], spike:'boss-grove/thornwood', fork:'boss-grove/root-fork',
  blade:'boss-grove/sickle', glow:'boss-grove/sap-light',
  sources:['pb-321','pb-077','pb-078','pb-307','pb-242','pb-261','pb-199'],
  crack:'terrain/fault', turf:'grove/turf', wave:'terrain/seismic-front',
  root:'seeds/creeping-root', pillar:'granite/strata-pillar', binding:'seeds/coil-front',
  shadow:'rocks/shadow', dust:'granite/salt-dust', splinters:'granite/shale-spray',
  chips:'rocks/bounce', flash:'foliage/bark-snap', fruit:'grove/bud-core',
  crown:'grove/leaf-crown', shell:'seeds/split-pod', mote:'spores/amber-specks',
  seeds:['seeds/seed','foliage/willow','grove/sap','foliage/copper'],
  blades:['foliage/willow','foliage/ochre','foliage/willow','foliage/copper'],
  edge:'foliage/racing-edge', thorn:'foliage/thorn', tip:'foliage/whip-tip',
  maul:'grove/log-maul',
  light:'petals/ring-front', back:'petals/ring-back', flake:'petals/flip',
  hot:0xffed94, rim:0xf59f44, weak:0x86ffdd
};
const sea = {
  packs:['boss-tide','boss-common'],
  sources:['pb-312','pb-315','pb-010','pb-298'],
  pool:'tidal/undertow', foam:'tidal/foam-ring', jet:'tidal/fountain', splash:'tidal/crown',
  bubble:'tidal/globule',
  wash:'surf-breaker/wash', lace:'surf-breaker/rail-foam', spray:'estuary/bow-spray',
  rain:'estuary/rain', blade:'estuary/water-cut',
  spark:'arc-contact/charge-flecks', core:'arc-contact/split-core', arc:'arc-contact/coil-wake',
  mote:'arc-contact/contact-splinters', hot:0xfff6c7, weak:0xffed7e
};
const lava = {
  packs:['boss-caldera','boss-common'],
  sources:['pb-020','pb-077','pb-078'],
  flame:'forge/flame-wake', plume:'forge/sacred-plume',
  orb:'forge/cinder-orb', bomb:'forge/lava-bomb', ash:'granite/salt-dust',
  boulder:'granite/basalt-core', shadow:'rocks/shadow', mote:'forge/dust',
  hot:0xffefbe,weak:0x80ffe5
};
const fields = {
  [lampField]:{kit:lampKit,moves:{...lampMoves,ALL:{draw:wholeCourt}}},
  [spearField]:{kit:spearKit,moves:{...spearMoves,ALL:{draw:wholeCourt}}},
  [oathField]:{kit:oathKit,moves:{...oathMoves,ALL:{draw:wholeCourt}}},
  field_zb03_01:{
    kit:lava,
    moves:{FEET:{draw:stomp},ROLL:{draw:fireWave},FAN:{draw:fireBreath},
      FALL:{draw:rockfall},CHASE:{draw:crater},ALL:{draw:wholeCourt}}
  },
  field_zb02_01:{
    kit:sea,
    moves:{UNDERTOW:{draw:undertow}, CHAIN:{draw:breakers}, TRAIL:{draw:breakers},
      TAIL:{draw:tail}, BREACH:{draw:breach},ALL:{draw:wholeCourt}}
  },
  field_zb01_01:{
    kit:grove,
    moves:{
      ALL:{draw:wholeCourt},
      LANE:{ draw:lane, lean:-.14, lift:14, push:.23 },
      FALL:{ draw:fruit, lean:.08, lift:28, push:-.09 },
      ARC:{ draw:sweep, lean:-.24, lift:6, push:.29 },
      GAPS:{ draw:circle, lean:-.06, lift:38, push:.10 },
      CHASE:{ draw:slam, lean:-.21, lift:80, push:.36 }
    }
  }
};
// Each sequence ends on its own ground. The clocks here are playback
// seconds, converted once from the simulation's slowed victory clock.
function farewell(g,k,b,t) {
  if (t<.3) g.part('boss-common/hit2',.34+.66*t/.3,b.x,b.y-105,3,1,b.y+3);
  if (k===grove) {
    for (let i=0;i<6;i++) {
      const u=clamp((t-.38-i*.14)/.78), dx=(i%2?-1:1)*(96+48*(i>>1));
      if (u<1) g.part(k.spike,1-u,b.x+dx,b.y+26,3,1,b.y+1,0,1-u*u);
    }
    for (let i=0;i<16;i++) {
      const u=(t-.15-i*.054)/1.12;
      if (u<=0 || u>=1) continue;
      const dx=151*Math.sin(i*3.62)+(g.still?0:55*Math.sin(7*u+i));
      g.part(k.blades[i%4],u,b.x+dx,b.y+40-(g.still?0:270*(1-u**1.4)),i%2?3:-3,1-u**5,b.y+4);
    }
  } else if (k===sea) {
    for (let i=0;i<5;i++) {
      const u=(t-.28-i*.37)/1.3;
      if (u<0 || u>=1) continue;
      g.part(k.pool,u,b.x,b.y+26,3,1-u*u);
      for (const side of [-1,1]) {
        const x=b.x+side*(g.still?88:186*ease(u));
        g.part(k.wash,u,x,b.y+67,3*side,1-u**3,b.y+4);
        g.part(k.spray,u,x,b.y+30-65*Math.sin(Math.PI*u),3*side,1-u,b.y+5);
      }
    }
  } else if (k===lava) {
    for (let i=0;i<15;i++) {
      const side=i%2?1:-1,u=(t-(i<6?.74:1.32)-i*.035)/1.36;
      if (u<=0 || u>=1) continue;
      const x=b.x+(i<6?91:-48)+side*(g.still?81:(54+i*12)*ease(u));
      g.part(i%3?k.mote:k.ash,u,x,b.y+50-(g.still?0:160*u*u),side*3,1-u*u,b.y+4);
    }
  } else if (k===oathKit) {
    const u=clamp((t-.42)/2.65);
    if (u>0) for(let i=0;i<7;i++) g.part('boss-oath/seam'+i%3,u,b.x-170+i*61,b.y+54,3,1-u*u);
  } else if (k===spearKit) {
    for (let i=0;i<10;i++) {
      const u=(t-1.34-i*.061)/1.41,side=i%2?1:-1;
      if (u>=0 && u<1) g.part('boss-spear/'+(i<4?'dust':'drift'),u,b.x+side*(g.still?120:(118+27*i)*ease(u)),b.y-42*Math.sin(u*Math.PI),3*side,1-u*u,b.y+3);
    }
  }
}
function wholeCourt(g,k,w,age) { g.ultimate.draw(g,k,w,age); }
export function bossArtSources(field) {
  const row=fields[field];
  return [...new Set([row.kit,...Object.values(row.moves).map(m=>m.kit)].flatMap(k=>k?.sources??[])), ...bossArtPacks(field)];
}
// Pack-only additions have no selectable move id. Warm the library's shared
// decoded source after preloadPbMoveParts selects this match. No retained GPU
// resources in the loading panel, including on cancellation.
export function bossArtPacks(field) {
  const row=fields[field];
  return [...new Set([row.kit,...Object.values(row.moves).map(m=>m.kit)].flatMap(k=>k?.packs??[]))];
}
export async function prepareBossPacks(PIXI,field) {
  const warm=createPbPartLibrary(PIXI);
  try {
    for (const pack of bossArtPacks(field)) {
      await warm.preparePack(pack);
      if (!warm.ready(pack)) throw new Error('Missing Journey pack '+pack);
    }
  } finally { warm.dispose(); }
}
const tau=Math.PI*2, clamp=n=>Math.max(0,Math.min(1,n));
const snap=n=>Math.round(n/3)*3;
const ease=t=>1-(1-clamp(t))**3;
const at=(o,a,r)=>({x:o.x+Math.cos(a)*r,y:o.y+Math.sin(a)*r});
// One library per encounter. Its under pool lives just over the warning.
// Route its other pool into Pixi's existing sortable actors, by ground Y.
// The library still owns all sprites, frame textures and atlas sources.
export function createBossArt({PIXI,ground,objects,front,field,backdrop,rich,reducedMotion}) {
  const row=fields[field], sprites=[], cuts=[], names=new Map();
  const library=createPbPartLibrary(PIXI,ground,{addChild(sprite){sprites.push(sprite); objects.addChild(sprite);}});
  const floor=new PIXI.Graphics();
  ground.addChild(floor);
  const under=floor;
  for (const id of bossArtSources(field)) library.prepare(id);
  const limit=field!==lampField && rich && !reducedMotion ? 48 : 32;
  let used=0, count=0, peak=0, stands=0, player, disposed=false, reward=null, foot=null, contacts=0;
  let riseTexture, original, ambient=0, hit=null, block=null, wound=null;
  const opacity=a=>a<.36?.25:a<.76?.5:1;
  const air=(key,x,y,scale,alpha,rotation=0,phase=0)=>{
    if (!key || alpha<=.02) return;
    if (!names.has(key)) names.set(key,key.split('/'));
    const [pack,clip]=names.get(key);
    if (library.draw(pack,clip,phase,snap(x),snap(y),{scale:3,alpha:opacity(alpha),layer:'under'})) ambient++;
  };
  function part(key,phase,x,y,scale=2,alpha=1,z=null,rotation=0,show=1,tint=0xffffff) {
    if (count>=limit || (count>=32 && (g.state.warning??g.state.impact)?.shape==='ALL') || alpha<=.015 || show<=0) return;
    // Existing PB parts keep their native texels. Only the authored axial
    // passes (e.g. falling fire) turn. Off-axis travel follows the stamps.
    scale=scale<0?-3:3;
    rotation=key==='boss-night/coil' || key==='flight/pressure-ribbon' || Math.abs(rotation)===Math.PI/2 || key.startsWith('boss-common/ward') && rotation===Math.PI ? rotation : 0;
    if (!names.has(key)) names.set(key,key.split('/'));
    const [pack,clip]=names.get(key);
    const ok=library.draw(pack,clip,clamp(phase),snap(x),snap(y),{
      scale:Math.abs(scale),flip:Math.sign(scale),alpha:opacity(alpha),rotation,layer:z==null?'under':'top'
    });
    if (!ok) return;
    count++;
    if (z==null) return;
    const s=sprites[used];
    s.zIndex=z;
    s.tint=tint;
    // Reveal upright artwork from the tip down without stretching pixels or
    // changing the PB atlas frames. Only the cropped window belongs to us.
    if (show<1) {
      const src=s.texture, f=src.frame;
      const cut=cuts[used]??=new PIXI.Texture({source:src.source,frame:f.clone(),dynamic:true});
      cut.source=src.source;
      cut.frame.copyFrom(f);
      cut.frame.height=Math.max(1,Math.round(f.height*show));
      cut.update();
      s.texture=cut;
      s.pivot.y-=f.height-cut.frame.height;
    }
    if (z<3000 && z>=player.y && Math.abs(player.x-x)<54+s.texture.width*Math.abs(scale)*.45 &&
        y>player.y-105 && y-player.y<s.texture.height*Math.abs(scale)+24) s.alpha=.25;
    used++;
    return true;
  }
  function standingPart(...args) {
    if (part(...args)) stands++;
  }
  // Custom pixel silhouettes share the attack budget and actor depth pass.
  const relief=row.kit===lava ? createCalderaArt(PIXI,ground,objects,library) : null;
  function show(node,x,y,alpha,z=null,height=0) {
    if(count>=limit || alpha<=.015) return;
    node.visible=true;
    node.x=snap(x);
    node.y=snap(y);
    node.alpha=opacity(alpha);
    if(z!=null) {
      node.zIndex=z;
      if(z>=player.y && Math.abs(player.x-x)<122 && y>player.y-114 && y-player.y<height+24)
        node.alpha=.25;
      stands++;
    }
    count++;
  }
  const ultimate=createUltimate(), mat=createBossMat(PIXI,ground,library,field,row.kit.packs[0],reducedMotion);
  // Wide walls share the masked, native-resolution surface. Charge every
  // placement to the same pool even when composited in a single upload.
  function wall(pack,clip,frame,x,y,mirror) {
    if(count>=32) return;
    if(!mat) return standingPart(pack+'/'+clip,frame/6,x,y,mirror?-3:3,1,0);
    mat.stamp(pack,clip,frame,x,y,1,mirror);
    count++;
    stands++;
  }
  // ink: the pixel brush the 3-6 basalt and rockfall are cut with (Owner 2026-12-21, see createCalderaArt).
  const g={mat,part,air,wall,stand:standingPart,show,relief,under,ink:createPbPixelBrush(floor),ultimate,rich:limit===48,still:reducedMotion};
  return {
    // Restore before the reviewed controller samples even a held cel. Never
    // modify an atlas frame or give ownership of its source to the crop.
    restore(sprite) {
      if (original && sprite.texture===riseTexture) sprite.texture=original;
      original=null;
    },
    deploy(view,body,time) {
      if (reducedMotion || field===lampField || field===oathField || field===spearField) return;
      const {sprite,container}=view;
      if (!body.zoneBoss) {
        container.visible=true;
        container.alpha=1;
        return;
      }
      const t=.69+.31*clamp((time-.28)/1.25);
      container.visible=t>0;
      if (!t || t>=1) return;
      const src=original=sprite.texture;
      const box=src.trim??src.orig;
      const cut=riseTexture??=new PIXI.Texture({source:src.source,frame:src.frame.clone(),
        orig:src.orig.clone(),trim:box.clone(),dynamic:true});
      const hidden=Math.min(src.frame.height-1,Math.floor(src.frame.height*(1-t*t*(3-2*t))));
      cut.source=src.source;
      cut.frame.copyFrom(src.frame);
      cut.orig.copyFrom(src.orig);
      cut.trim.copyFrom(box);
      cut.frame.height-=hidden;
      cut.trim.height-=hidden;
      cut.trim.y+=hidden;
      cut.update();
      sprite.texture=cut;
    },
    observe(event,time,state) {
      ultimate.observe(event,state);
      if(event.type==='RIVAL_HIT') {
        hit={time,open:state?.action==='REST'};
        if(field===lampField && player) {
          hit.dark=event.dark ?? darkHit(state,player);
          if (!hit.dark) block=null;
          hit.angle=Math.atan2(player.y-event.y,player.x-event.x);
        }
        if(field===spearField && player) {
          hit.far=farHit(state,event,player);
          hit.angle=Math.atan2(player.y-event.y,player.x-event.x);
        }
        if(field===oathField && player) {
          hit.front=shieldFront(state,event,player);
          hit.angle=Math.atan2(player.y-event.y,player.x-event.x);
        }
      }
      if(event.type==='BOSS_BEAT' && event.beat==='BLOCK') block={time,angle:event.angle};
      if (event.type==='PERFECT_DODGE') reward={time};
      if (event.type==='BOSS_BEAT' && event.beat==='STEP') foot={...event,time};
      if (event.type==='PLAYER_HIT' && event.source==='BOSS_AREA' && !event.guarded && event.amount>0) {
        contacts++;
        wound={time, side:event.x<event.fromX?-1:1, shape:state?.impact?.shape, heavy:state?.impact?.shape==='ALL'};
      }
    },
    pose(sprite,state,body) {
      if (state.action==='DOWN') {
        const t=state.age/.6;
        const texture=sprite.texture, box=texture.trim??texture.orig;
        sprite.y-=(box.y+box.height-sprite.anchor.y*texture.orig.height)*sprite.scale.y;
        sprite.alpha=1;
        if (state.upright) {
          // UL03's palm is at the forward edge of the extended special
          // cel. Pitch the whole body about the planted foot until it rests.
          const side=Math.cos(state.face??0)<0?-1:1;
          const bend=reducedMotion?Number(t>=.94):clamp((t-.38)/.56)**2;
          const reach=box.width*Math.abs(sprite.scale.x)*.43;
          sprite.rotation=side*Math.atan2(100,reach)*bend;
          sprite.y+=bend*12;
          return;
        }
        if (row.kit===sea) {
          const sink=clamp((t-.72)/1.92);
          sprite.y+=Math.round((reducedMotion?0:138*sink*sink)/3)*3;
          sprite.alpha=1-ease((sink-.39)/.61);
        } else if (row.kit===lava) {
          sprite.x+=reducedMotion?0:Math.round(11*ease((t-.36)/.43)-4*ease((t-.88)/.3))*3;
          sprite.y+=33*ease((t-.45)/.3)+27*ease((t-1.12)/.23);
        } else if (field===spearField) {
          if (!reducedMotion) sprite.y-=105*Math.sin(Math.PI*clamp((t-.26)/1.1));
        } else if (field===oathField) oathPose(sprite,state,reducedMotion);
        else sprite.y+=24*ease((t-.39)/.48);
        return;
      }
      if(field===lampField) return lampPose(sprite,state,reducedMotion);
      if(field===spearField) return spearPose(sprite,state,reducedMotion);
      if(field===oathField) return oathPose(sprite,state,reducedMotion);
      if(conquestPose(sprite,state,reducedMotion)) return;
      if((state.warning??state.impact)?.shape==='ALL' && state.action!=='REST' && state.action!=='DOWN')
        return ultimatePose(sprite,state,field,reducedMotion);
      if(row.kit===lava) return lavaPose(sprite,state,reducedMotion,body);
      if(row.kit===sea) {
        const tex=sprite.texture, box=tex.trim??tex.orig;
        sprite.y-=(box.y+box.height-sprite.anchor.y*tex.orig.height)*sprite.scale.y;
        if(!reducedMotion && state.action==='LAND' && state.move==='breach') {
          sprite.y-=46*Math.sin(Math.PI*clamp(state.age/.32));
        }
        if(!reducedMotion && state.action==='REST' && state.move!=='breach') {
          sprite.rotation+=body.facing*(.22+.026*Math.sin(state.age*5));
        }
        return;
      }
      const cue=state.warning??state.impact, move=row.moves[cue?.shape];
      // AW13's melee has a full advance baked into its cel. The trunk is
      // anchored during casts. Allow arm reach without leaving the shadow.
      if (cue && (cue.shape==='ARC'||cue.shape==='CHASE')) {
        const tex=sprite.texture, box=tex.trim??tex.orig;
        const dx=(box.x+box.width*.5-sprite.anchor.x*tex.orig.width)*sprite.scale.x;
        const dy=(box.y+box.height-sprite.anchor.y*tex.orig.height)*sprite.scale.y;
        sprite.x-=Math.sign(dx)*Math.max(0,Math.abs(dx)-54);
        sprite.y-=dy;
      }
      if (reducedMotion) return;
      if (move && (state.warning || cue.age<.32)) {
        const load=state.warning ? ease((.59-state.left)/.38) : 0;
        const drop=state.warning ? clamp(state.left/.17) : 0;
        const punch=state.warning ? load*(1-drop)**3 : (1-clamp(cue.age/.32))**2;
        sprite.rotation+=body.facing*(load*drop*move.lean+punch*move.push);
        sprite.y-=load*(1-(1-drop)**3)*move.lift;
        sprite.scale.y*=1-.12*punch;
      } else if (state.action==='REST') {
        const breath=.5-.5*Math.cos(state.age*tau*1.2);
        sprite.rotation+=body.facing*(.08+.085*breath);
        sprite.scale.y*=1-.095*breath;
      } else if (state.action==='WALK') {
        sprite.y-=Math.abs(Math.sin((state.age+.137)*Math.PI/.57))*11;
      } else if (state.action==='PHASE') sprite.y-=42*Math.sin(Math.PI*state.age/.82);
    },
    draw(battle,body,partner,time,waist,opening=false,partnerWaist=null,view=null) {
      g.state=battle;
      g.player=partner;
      g.partnerWaist=partnerWaist;
      ultimate.reset(battle);
      if(battle.rescue) mat?.hide(); else mat?.begin(battle,body,time);
      g.waist=waist;
      g.body=body;
      library.beginFrame(); floor.clear();
      player=partner; used=stands=ambient=0;
      // Charge the visible mat and actor edge to the attack pool.
      count=(mat?.visible?1:0)+(battle.action!=='DOWN' && battle.tier && battle.tier!=='NORMAL'?1:0);
      const w=battle.warning??battle.impact, move=row.moves[w?.shape], kit=move?.kit??row.kit;
      relief?.reset();
      const sweep=w?.shape==='ALL' && battle.action!=='DOWN';
      // Reserve these stamps before the optional scenery spends the pool.
      // The contact cel (2/6) and the fragments share the struck body's anchor.
      if (battle.action==='TRANSFORM' || battle.action==='LOCK') wound=hit=block=null;
      if (wound && time-wound.time>=.28) wound=null;
      if (wound) {
        const t=clamp((time-wound.time)/.28), sign=wound.side;
        const x=wound.x??=partnerWaist?.waistX??partner.x;
        const y=wound.y??=partnerWaist?.waistY??partner.y-30;
        const phase=.36+.64*t;
        // The outer ranks of a wave may roll on for several more frames.
        // Put its first crest under the feet actually struck, behind the body.
        if (!reducedMotion && t<.86) {
          const crest=row.kit===lava ? 'boss-caldera/vent0'
            : row.kit===sea ? 'boss-tide/geyser0'
            : row.kit===oathKit && wound.heavy ? 'boss-oath/pillar0'
            : row.kit===spearKit && wound.shape==='DISC' ? 'boss-spear/wingbeat'
            : null;
          if (crest) {
            const foot=wound.foot??=partner.y;
            part(crest,.39+.6*t,x+sign*ease(t)*45,foot+22,sign*3,1-t,foot-1);
          }
        }
        part(reducedMotion?'boss-common/hit0':'boss-common/hit1',phase,x,y,sign*3,1-t,3100);
        if(!reducedMotion) {
          const dx=sign*((wound.heavy?65:46)+68*ease(t));
          part('boss-common/fleck0',phase,x+dx,y-12-132*t*(1-t),sign*3,1-t*t,3101);
          part('boss-common/fleck0',phase,x-dx*.8,y+9+46*t*t,-sign*3,1-t*t,3101);
        }
      }
      if(field===lampField) {
        if(backdrop) backdrop.tint=battle.action==='DOWN'||sweep?0xffffff:lampShade(battle);
        lampLife(g,body,time,hit,block);
        if(battle.rescue) { peak=Math.max(count,peak); return; }
      } else if(field===spearField) {
        if(backdrop) backdrop.tint=battle.phase<3 || battle.action==='DOWN' || sweep ? 0xffffff : 0xc8a4b3;
        if(block && time-block.time>=.28) block=null;
        spearLife(g,body,time,hit,block);
      } else if(field===oathField) {
        if(block && time-block.time>=.28) block=null;
        oathShield(g,body,time,opening,hit,block);
        iceWeather(g,battle,time);
      } else if(sweep) {
        if(backdrop) backdrop.tint=0xffffff;
      } else {
        const level=(battle.phase??1)-1;
        if(backdrop) backdrop.tint=level===0?0xffffff:row.kit===sea?(level===1?0xb7ccec:0x838abd):
          row.kit===lava?(level===1?0xffcda6:0xe39178):level===1?0xeadbff:0xcfa8f4;
        if(row.kit===sea) shoal(g,kit,battle,body,time);
      }
      if (!sweep && battle.action!=='DOWN' && !reducedMotion && row.kit.tag) {
        hillLife(air,kit,battle,body,time,opening,foot,rich);

      }
      if (w && battle.action!=='DOWN') {
        const age=battle.warning ? -battle.left : w.age;
        // Distance along the locked tell, never a change of aim or hit area.
        // Keep the landing plane still once the victim starts recoiling.
        if (age<=0 || g.castSerial!==w.serial) {
          g.castSerial=w.serial;
          g.contactDepth=(partner.x-w.x)*Math.cos(w.aim)+(partner.y-w.y)*Math.sin(w.aim);
        }
        g.warning=w;
        move.draw(g,kit,w,age);
      }
      if (battle.action==='DOWN' && kit!==lampKit) farewell(g,kit,body,battle.age/.6);
      if (kit!==lampKit && kit!==oathKit && kit!==spearKit && battle.action==='REST' && !battle.impact) rest(g,kit,body,battle.age);
      if (foot && time-foot.time>=.29) foot=null;
      if (foot && kit.dust && !reducedMotion) part(kit.dust,(time-foot.time)/.29,foot.x,foot.y,2,.68);
      if (reward && time-reward.time>=.44) reward=null;
      if (reward) rewardGlint(g,kit,player,(time-reward.time)/.44);
      if(hit && time-hit.time>=.29) hit=null;
      if(kit===lampKit || kit===oathKit || kit===spearKit) {
        if(battle.action!=='DOWN' && battle.action!=='TRANSFORM') playerWard(g);
      } else if (battle.action!=='DOWN') conquestEffects(g,kit,body,time,opening,hit);
      if(battle.action!=='TRANSFORM' && (field!==spearField || !battle.submerged)) tierFlakes(g,body,time);
      mat?.flush(battle,time,view);
      peak=Math.max(count,peak);
    },
    retire() {
      library.beginFrame();
      floor.clear();
      mat?.hide();
      relief?.reset();
      hit=block=wound=reward=foot=null;
      count=ambient=stands=used=0;
    },
    warmPages() {
      library.beginFrame();
      const kit=row.kit;
      for(const name of bossArtPacks(field)) {
        const source=library.sheet(name);
        if(!source) continue;
        for(const [clip,ids] of Object.entries(source.data.clips)) {
          for(let i=0;i<ids.length;i++) library.frame(name,clip,(i+.5)/ids.length);
        }
        air(name+'/'+Object.keys(source.data.clips)[0],court.x,court.y,3,1);
      }
      for(const key of Object.values(kit).flat()) {
        if(typeof key==='string' && key.includes('/')) air(key,court.x,court.y,1,1);
      }
    },
    diagnostics:()=>({live:count,ambient,stands,peak,limit,contacts,misses:library.misses(),draws:library.drawCount(),
      guardCue:ultimate.cue(),packs:bossArtPacks(field).filter(name=>library.ready(name)),...(relief && {columns:relief.columns})}),
    dispose(){
      if(disposed)return;
      disposed=true;
      if (backdrop) backdrop.tint=0xffffff;
      riseTexture?.destroy(false);
      original=riseTexture=wound=hit=block=null;
      for(const tex of cuts) tex?.destroy(false);
      ultimate.dispose();
      mat?.dispose();
      relief?.dispose();
      library.dispose(); floor.destroy();
      sprites.length=cuts.length=count=ambient=0; names.clear();
    }
  };
}

// Only the existing simulation clock moves the hill. Air uses the same PB
// pool, separately counted from attack parts (at most 22 ambient sprites).
function hillLife(air,k,battle,body,time,opening,step,rich) {
  const wind=battle.phase===3;
  for (let i=0;i<(rich?5:3);i++) {
    const a=-2.56+i*(rich ? .50 : 1)+.16*Math.sin(time*.19+i*3);
    air(k.mist,court.x+Math.cos(a)*1430,court.y+Math.sin(a)*980,3,.56+.21*Math.sin(time*.46+i));
  }
  // Coordinates follow the two sagging cords in field_zb01_01.py.
  for (const [x,y] of [[485,146],[525,133],[565,120],[603,96],[562+270,45],[865,44],[902,38],[937,19]]) {
    air(k.tag,x,y,1,.96,(wind ? .59 : .26)*Math.sin(time*2.7+x*.023));
  }
  const age=step ? time-step.time : 1;
  for (let i=0;i<(rich?9:6);i++) {
    const a=i*2.4;
    const p=at(body,a,376+i%3*74);
    const gust=wind ? (time*.52+i*.618)%1 : 0;
    const shake=opening ? Math.sin(time*51+i)*8*clamp((time-.16)*6)*clamp((1.54-time)*3) : 0;
    const hop=age<.29 ? Math.sin(Math.PI*age/.29)*(22+i%4*7) : 0;
    const x=p.x+gust*196, y=p.y-hop-shake-318*gust*gust;
    if (battle.warning && bossContains(battle.warning,{x,y})) continue;
    const fade=wind ? Math.sin(gust*Math.PI) : opening ? clamp((1.8-time)*3) : hop/46;
    air(k.tag,x,y,2,fade,a+.014*(hop+shake)+gust*7);
  }
}
// All times are offsets to the simulation's one LAND step. The same clock
// stops for hit-stop, a swap film, pause and replay. No queued animation work.
function anticipate(g,k,p,age,windup,angle,index) {
  const t=clamp(1+age/windup);
  const tremor=g.still ? 0 : Math.sin(age*74+index)*t*t*7;
  const side=index%2 ? -1 : 1;
  const tilt=angle+.42*Math.sin(index*4.7+p.y*.016);
  const q=at(p,tilt+side*1.39,11+index%3*7);
  g.part(k.crack,t,p.x,p.y,index%3===1?2:3,.26+.66*t,null,tilt);
  g.part(k.turf,t,q.x+tremor,q.y,2,.34+.56*t,null,tilt*.38);
  if(t>.32) {
    g.part('boss-grove/seam1',t*.4,q.x,q.y,3,t);
    if(!g.still) g.part(k.dust,t*.77,q.x,q.y,1,.7*t);
  }
}
function debris(g,list,p,age,n,radius,phase=0,seeds=false) {
  const t=clamp(age/.58), travel=1-(1-t)**2;
  for (let i=0;i<n;i++) {
    const a=phase+i*2.4, d=(.18+travel)*radius*(.66+i%3*.16);
    const z=p.y+Math.sin(a)*d*.57;
    const seed=seeds && i%2===0;
    const h=seed ? Math.abs(Math.sin(t*4.6))*(1-t)*(140+i%4*35) : 4*t*(1-t)*(74+i%4*24);
    g.part(list[seed?0:i%list.length],(t*1.8+i*.2)%1,p.x+Math.cos(a)*d,z-h-15,seed&&i%4===0?3:2,1-t*t,z,a+t*4);
  }
}
function impact(g,k,p,age,size) {
  const t=clamp(age/.48);
  g.part(k.crack,1,p.x,p.y,size,1-t**3);
  if (g.still) return;
  g.part(k.dust,t,p.x,p.y,2,1-t*t);
  g.part(k.splinters,clamp(.12+age*2),p.x,p.y-32,2,1-t,p.y+3);
}
function stand(g,k,p,age,delay,i,scale,clip) {
  const t=age+delay;
  const rise=g.still ? 1 : ease(t/.14)*clamp((.53-t)/.19);
  const fade=clamp((.61-age)/.15);
  g.part(k.shadow,.85,p.x,p.y,4,fade*.85);
  if (t<0) g.part(k.crack,1,p.x,p.y,4,fade);
  else g.part(k.glow,0,p.x,p.y,2,clamp(1-t*3)*.76);
  if (rise>0) g.stand(clip,i%2,p.x,p.y,scale,fade,p.y,0,rise);
  if (t<0) return;
  const s=clamp(t/.44);
  g.part(k.turf,s,p.x+Math.cos(i*5)*66*s,p.y-104*4*s*(1-s),2,1-s*s,p.y+2,s*4);
  if(g.rich) g.part(k.chips,s,p.x,p.y,3,fade,p.y+2);
}
function lane(g,k,w,age) {
  const length=Math.min(w.length,reach(w,w.aim))-54;
  const n=Math.min(g.rich?8:7,Math.max(2,Math.round(length/113)));
  for(let i=0;i<n;i++) {
    const u=i/(n-1), p=at(w,w.aim,Math.min(100,length*.38)+(length-Math.min(100,length*.38))*u);
    if(age<0) {
      anticipate(g,k,p,age,w.windup,w.aim,i);
      if (i%2===0) g.part(k.root,clamp(1+age/w.windup-u*.32),p.x,p.y,2,.91,null,w.aim+.18*Math.sin(i*5));
    } else {
      const t=age+.24-.15*u;
      p.x+=Math.sin(w.aim)*(i%2?17:-17);
      p.y-=Math.cos(w.aim)*(i%2?17:-17);
      const last=i===n-1;
      stand(g,k,p,age,.24-.15*u,i,last?4:i%3===1?3:2,k.spike);
      if (last && t>=0 && t<.42 && !g.still) {
        const s=t/.42;
        g.part(k.earth,0,p.x,p.y-84*4*s*(1-s),3,1-s*s,p.y+4,s*.52);
        g.part(k.splinters,s,p.x,p.y-47,3,1-s,p.y+5);
      }
      if (i%2===0 && t>=0) g.part(k.dust,t*2,p.x,p.y,2,1-t*2);
    }
  }
}
function circle(g,k,w,age) {
  // Reserve the six danger sectors before optional debris. Even the
  // 32-sprite tier always has room for a wave + four parts per sector.
  for(let i=0;i<6;i++) {
    const a=w.aim+tau*i/6, end=Math.min(reach(w,a)-14,w.outer);
    if (end<w.inner) continue;
    const p=at(w,a,end-Math.min(60,(end-w.inner)*.23));
    if(age<0) {
      anticipate(g,k,p,age,w.windup,a,i);
      const q=at(w,a,w.inner+(end-w.inner)*.23);
      g.part(k.root,clamp(1+age/w.windup),q.x,q.y,3,.9,null,a);
    } else {
      const wave=at(w,a,w.inner+(end-w.inner)*(.25+.68*ease((age+.08)/.24)));
      g.part(k.wave,age*2,wave.x,wave.y,5,1-age*2,null,a);
      stand(g,k,p,age,.095,i,Math.sin(a)>.15 && i%2===0 ? 5 : 4,k.fork);
      if (g.rich) {
        const q=at(w,a,w.inner+80);
        g.part(k.spike,.6,q.x,q.y,2,clamp(1-age*2),q.y);
        g.part(k.dust,age*2,p.x,p.y,3,.8-age*1.6);
      }
      const q=at(w,a,w.inner+19);
      g.mat?.stamp('boss-grove','seam1',Math.min(5,2+Math.floor(age*7)),(q.x+p.x)/2,(q.y+p.y)/2);
    }
  }
}
function fruit(g,k,w,age) {
  for (const [i,p] of w.centres.entries()) {
    if(age<0) {
      const t=clamp(1+age/w.windup), fall=clamp(1+age/.45);
      anticipate(g,k,p,age,w.windup,i,i);
      g.part(k.shadow,t,p.x,p.y,3+Math.round(t*4),.45+.55*t);
      const lift=g.still?84:206*(1-fall**3);
      const y=p.y-lift-54;
      g.part(k.fruit,t,p.x,y,5,.65+.35*t,p.y);
      g.part(k.crown,t,p.x,y-54,4,1,p.y+1);
      if (!g.still && fall>.26) for (const dx of [-29,31]) g.part(k.edge,0,p.x+dx,y-43,2,fall,p.y+2,Math.PI/2);
    } else {
      g.part(k.glow,0,p.x,p.y,5,1-age*3);
      impact(g,k,p,age,4);
      g.part(k.shell,.47+age*2,p.x,p.y-32,6,1-age*2,p.y+1);
      const t=clamp(age/.54);
      for (const d of [-1,1]) {
        const x=p.x+d*(36+91*ease(t));
        g.part(k.husk,d<0?0:1,x,p.y-24-(96+22*d)*4*t*(1-t),3,1-t*t,p.y+4,d*(.21+t*3.9));
      }
      debris(g,k.seeds,p,age+.046,g.rich?13:8,172,i,true);
    }
  }
}
function sweep(g,k,w,age) {
  const u=clamp((age+.21)/.42), edge=w.aim-w.arc*.5, arc=w.arc;
  const t=u*u*(3-2*u), end=edge+arc*t;
  const fade=clamp(1-age/.44);
  if(age<0) for (let i=0;i<5;i++) {
    const a=edge+arc*(i+.5)/5;
    anticipate(g,k,at(w,a,Math.min(reach(w,a),w.radius)*.76),age,w.windup,a,i);
  }
  if (age<-.46 || fade<=0) return;
  // Leaf clusters follow the forelimb. Their direction comes from the path.
  const extension=ease((age+.46)/.36)*clamp((.30-age)/.16);
  const sx=g.waist?.handX??w.x, sy=g.waist?.handY??w.y-122;
  const tip=at(w,end,Math.min(reach(w,end)-14,w.radius-18));
  if(extension>.05) for(let i=1;i<=10;i++) {
    const v=i/10,bend=Math.sin(v*Math.PI)*extension;
    const x=sx+(tip.x-sx)*v*extension+Math.sin(end)*bend*56;
    const y=sy+(tip.y-sy)*v*extension-Math.cos(end)*bend*46-26*bend;
    g.part(i===10?k.tip:i%2?k.thorn:k.blades[i%4],u,x,y,3,fade,2000);
  }
  for (let i=0;i<3;i++) {
    const a=end-.03-i*.32;
    if (a<edge) continue;
    const p=at(w,a,Math.min(w.radius,reach(w,a))*(.9-i*.065));
    g.part(k.blade,0,p.x,p.y-9,4,fade,2000,a+2.11);
  }
  // The contact travels on the outside lip of the fan. Bark and torn
  // leaves mark both ends even on the exact simulation frame of the hit.
  if(age>=0) for(let i=0;i<7;i++) {
    const a=edge+arc*(i+.5)/7;
    const p=at(w,a,Math.min(reach(w,a),w.radius)-42);
    g.part(k.flash,age*2,p.x,p.y,3,fade,p.y,a);
  }
  const n=g.rich?20:12;
  for (let i=0;i<n;i++) {
    const a=end-arc*((i*.618)%1)*.94;
    if(a<edge) continue;
    const r=Math.min(w.radius,reach(w,a))*(.57+(i*7%11)*.037);
    const p=at(w,a,r), y=p.y-18-Math.sin(i*4+u*4)*20;
    g.part(k.blades[i%4],(u+i*.34)%1,p.x,y,4,fade,p.y+4,a+1.57);
    if (i%3===0) g.part(k.blade,0,p.x,y,1,fade*.86,p.y+3,a+2.08);
  }
}
function slam(g,k,w,age) {
  const fade=clamp(1-age/.53), side=Math.cos(w.aim)>0?1:-1;
  const drop=g.still ? 1 : clamp(1+age/.31)**3;
  if (age>-.66 && age<.26) {
    const a=-1.33+1.72*drop;
    const sx=(g.waist?.waistX??w.x)+side*24;
    const sy=g.waist?.waistY??w.y-116;
    if (age>=0 && g.strike?.serial!==w.serial) {
      g.strike={serial:w.serial,x:sx+side*146,y:sy+155};
    }
    g.part(k.maul,age>=0&&age<.08?1:0,sx,sy,5,clamp((.26-age)/.14),w.y+1,side>0?a:Math.PI-a);
  }
  // The reviewed grip moves with the cel. Keep the first fracture under
  // the descending face, then run branching faults from there to the rim.
  const point=g.strike?.serial===w.serial ? g.strike : {x:w.x+side*191,y:w.y+20};
  if(age>=0) {
    g.part(k.glow,0,point.x,point.y,4,1-age*3);
    impact(g,k,point,age,6);
  }
  const n=g.rich?10:7;
  for(let i=0;i<n;i++) {
    const a=i*tau/n+.15+.19*Math.sin(i*4), r=Math.min(reach(w,a)-38,w.radius-34-i%3*24);
    const p=at(w,a,r*(.69+.31*ease(age/.22)));
    if(age<0) anticipate(g,k,p,age,w.windup,a,i);
    else {
      const lift=clamp(1-age/.52), h=(.38+Math.sin(lift*Math.PI))*lift*(75+i%3*26);
      g.mat?.stamp('boss-grove','seam1',Math.min(5,2+Math.floor(age*8)),(p.x+point.x)/2,(p.y+point.y)/2);
      g.part(k.wave,age*2,p.x,p.y,3,fade,null,a);
      // Keep the strata face upright while the shelf tips away from the crater.
      g.part(k.shelf,i%2,p.x,p.y-h,i%3===1?3:2,Math.sqrt(fade),p.y,Math.cos(a)*(.16+age));
      if (!g.still && i%2===0) {
        const flight=clamp(age/.56), q=at(w,a+.21,r*(.48+.62*ease(flight)));
        g.part(k.tag,0,q.x,q.y-35-176*4*flight*(1-flight),2,1-flight*flight,q.y+2,a+flight*8);
      }
      g.part(k.dust,age*2,p.x,p.y+9,2,fade,p.y+1);
      if(i%2) g.part(k.chips,age*2,p.x,p.y,3,fade,p.y+2);
    }
  }
}
function rest(g,k,b,age) {
  for(const d of [-1,1]) {
    const t=g.still?.45:(age*1.3+.18*d+1)%1;
    g.part('boss-common/fleck1',.67+.3*t,b.x+d*136,b.y-72-36*t,3,1,b.y+4);
  }
}

function undertow(g,k,w,age) {
  const t=clamp(1+age/w.windup), fade=age<0?1:clamp(1-age/.59);
  const wet=bossWet(w,t);
  for(const [i,p] of w.dry.entries()) {
    const size=p.r<109?0:1, frame=age<0?2:Math.min(5,2+Math.floor(age*7));
    if(fade>0) g.part('boss-tide/bank'+size,frame/6,p.x,p.y,i===1?-3:3,fade);
    for(let j=0;j<7;j++) {
      const a=tau*j/7+i*.62, q=at(p,a,p.r+26);
      if(courtRatio(q.x,q.y)>1 || wet.holes.some(h=>h!==p && Math.hypot(h.x-q.x,h.y-q.y)<h.r+4)) continue;
      g.part('boss-tide/rim0',((j+Math.floor(t*8))%4)/6,q.x,q.y,3,fade);
    }
  }
}

// A small, fixed glint joins two successive electric splashes.
function bolt(g,a,b,t) {
  const n=Math.max(2,2*Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)/122));
  for(let j=1;j<n;j++) {
    const x=snap(a.x+(b.x-a.x)*j/n),y=snap(a.y+(b.y-a.y)*j/n);
    g.mat?.stamp('boss-tide','seam0',(j+Math.floor(t*9))%4,x,y);
    g.under.rect(x-3,y,9,3).rect(x,y-3,3,9).fill({color:0xffef88});
  }
}

function breakers(g,k,w,age) {
  const chain=w.shape==='CHAIN', clock=w.clock+Math.max(0,age);
  for(let i=0;i<w.parts.length;i++) {
    const p=w.parts[i], dt=Math.max(0,clock-p.at);
    const duration=chain ? .115:.56;
    if(!p.done || dt>=duration) continue;
    const t=clamp(dt/duration), fade=chain?(1-t)**2:1-t*t;
    g.part(k.foam,t,p.x,p.y,3,fade);
    if(chain) {
      if(dt<.085) {
        const prior=w.parts[i-1]??w;
        bolt(g,prior,p,t);

        g.part(k.core,t,p.x,p.y-7,4,fade);
      }
      g.part(k.spark,t,p.x,p.y-23,3,fade);
    } else {
      g.part(k.splash,t,p.x,p.y,2,fade);
      // Fountain pivots are 104–106 texels above the foot. Keep the crown
      // below the belly in front and sort overlapping spouts behind the body.
      const dy=p.y-g.body.y, near=Math.abs(p.x-g.body.x)<188;
      const room=near ? clamp((dy-38)/324) : 1;
      const behind=near && dy<94;
      const height=behind ? .44:room;
      g.stand(k.jet,t,p.x,p.y,3,fade,behind?g.body.y-1:p.y-12,0,
        Math.min(height,g.still?1:clamp((1-t)*2.4)));
      g.part(k.splash,t,p.x,p.y,2,fade,p.y+1);
      if(!g.still) for(const d of [-1,1]) {
        g.part(k.spray,t,p.x+d*(48+48*ease(t)),p.y-84*t*(1-t),1,fade,p.y+3,d*1.2);
      }
    }
  }
  if(age>=0) return;
  let previous=null;
  for(const [i,p] of w.parts.entries()) {
    if(p.born>clock) continue;
    if(p.done) {previous=p;continue;}
    const t=clamp((clock-p.born)/(p.at-p.born));
    if(chain) {
      const next=i===0 || previous.done;
      g.part(k.pool,t,p.x,p.y,1,.57);
      g.part(k.spark,t,p.x,p.y-14,2,next?1:.22);
      if(next) {
        // Point one beat ahead, even while the first pool is charging.
        // A short fork at the far end keeps the direction legible on a crop.
        const dest=w.parts[i+1];
        if(dest) {
          bolt(g,p,dest,t);
        }
        const src=previous??w, angle=Math.atan2(p.y-src.y,p.x-src.x);
        const lead=previous?clamp(1+(clock-p.at)/(p.at-previous.at)):ease(t);
        const q=at(src,angle,Math.hypot(p.x-src.x,p.y-src.y)*lead);
        bolt(g,src,q,t);
        g.part(k.arc,t,q.x,q.y,2,1,null,angle);
        g.part(k.core,t,q.x,q.y,3,1);
      }
      previous=p;
    } else {
      g.part(k.pool,t,p.x,p.y,2,.63);
      if(p.at-clock<.31) g.part(k.splash,t,p.x,p.y,2,ease((clock-p.at+.31)/.31));
      for(let j=0;j<4;j++) {
        const u=g.still ? .5:(t*2+j*.36)%1;
        const q=at(p,j*2.4+i,19+j*12);
        g.part(k.bubble,t,q.x,q.y-u*u*50,1,.95-u*.45);
      }
    }
  }
}

function whip(g,w,end,speed,alpha,age) {
  const length=Math.min(w.outer,reach(w,end))-36;
  let q=w;
  for(let i=1;i<=12;i++) {
    const u=i/12,a=end-.62*speed*u*u;
    q=at(w,a,30+(length-30)*u);
    g.mat?.stamp('boss-tide','rim'+(i<4?0:i<9?1:2),age==null?0:1+(i%3),q.x,q.y,alpha>.5?1:.25);
  }
  return q;
}

function tail(g,k,w,age) {
  // The drawn whip trails its leading angle by .62*u² at radius u.
  const reachRatio=clamp((g.contactDepth-30)/Math.max(1,Math.min(w.outer,reach(w,w.aim))-66));
  const u=clamp((age+.21)/.42), a0=w.aim-w.arc/2;
  const bend=g.still?0:.62*reachRatio**2*4*u*(1-u);
  const end=a0+w.arc*(g.still ? .5:u*u*(3-2*u))+bend, fade=clamp(1-age/.48);
  const n=g.rich?12:9;
  for(let i=0;i<n;i++) {
    const a=a0+w.arc*(i+.5)/n, edge=Math.min(w.outer,reach(w,a));
    if(edge<w.inner) continue;
    const q=at(w,a,edge-26);
    g.part(k.lace,(i*.41+age+2)%1,q.x,q.y,3,fade,null,a+Math.PI/2);
    if(age>=0) {
      const crest=at(w,a,edge-90+54*ease(age*4));
      g.part(k.spray,age*2,crest.x,crest.y,2,fade,null,a);
    }
  }
  if(age<-.27 || age>.39) return;
  // The sea follows its own tail round: one heavy whip of water with two thinner ones behind it.
  const speed=g.still ? .35:4*u*(1-u);
  if(!g.still) for(const i of [2,1]) if(end-.21*i>a0) whip(g,w,end-.21*i,speed,fade*(.42-.14*i),null);
  const tip=whip(g,w,end,speed,fade,age);
  g.part(k.splash,u,tip.x,tip.y,3,fade,null,end);
  g.part(k.spray,u,tip.x,tip.y,3,fade,null,end+Math.PI/2);
  for(let i=0;i<5;i++) {
    const a=end-.22*i;
    if(a<a0) break;
    const q=at(w,a,Math.min(w.outer,reach(w,a))-49-8*i);
    if(Math.hypot(q.x-w.x,q.y-w.y)>w.inner+45)
      g.part(k.blade,u,q.x,q.y,i?2:3,fade*(1-i*.16),null,a+Math.PI/2);
  }
}

function breach(g,k,w,age) {
  const t=clamp(age/.6), fade=1-t*t;
  if(age<0) {
    const u=clamp(1+age/w.windup);
    for(let i=0;i<8;i++) {
      const a=i*tau/8+(g.still?0:u*u*1.7);
      const p=at(w,a,w.radius*(.92-.5*u));
      g.part(k.wash,u,p.x,p.y,2,.86,null,a+1.2);
    }
    return;
  }
  for(let i=0;i<9;i++) {
    const a=i*tau/9+.17*Math.cos(i*7);
    const p=at(w,a,(w.radius-46+25*Math.sin(i*13))*(.56+.44*ease(t*3)));
    const behind=p.y<w.y;
    g.part(k.splash,t,p.x,p.y,behind?2:1,fade,behind?p.y:null);
    if(behind && Math.abs(p.x-w.x)>136) g.stand(k.jet,t,p.x,p.y,2,fade,p.y,.64*Math.cos(a),clamp(2-2*t));
    g.part(k.foam,t,p.x,p.y,3,fade,null,a+1.57);
    if(!g.still) g.part(k.spray,t,p.x,p.y-176*t*(1-t),2,fade,null,a);
  }
}

function shoal(g,k,b,body,time) {
  if(b.action==='DOWN') return;
  if(!g.still && b.phase>1) for(let i=0;i<12;i++) {
    const t=(time*1.7+i*.618)%1;
    g.air(k.rain,body.x-634+i*693%1420-112*t,body.y-490+860*t,3,.5);
  }
  const cycle=g.still?.3:time*1.34%1;
  if(b.submerged) g.part('boss-tide/fin0',cycle,body.x,body.y,3);
  else g.part(k.foam,cycle,body.x,body.y,3,.5);
}

function rewardGlint(g,k,p,t) {
  g.part('boss-common/hit1',.51+t*.49,p.x,p.y-154-30*ease(t),3,1,2010);
}

// These fixed slots cannot be displaced by the optional spray pool.
// scaleX/Y describe the authored footprint in cells, independently of the
// display transform (always ±3). Both stomp beats share a baseline.
function createCalderaArt(PIXI,ground,objects,library) {
  const slots=[];
  function slot(parent,label) {
    const sprite=new PIXI.Sprite();
    parent.addChild(sprite);
    sprite.visible=false;
    sprite.label=label;
    slots.push(sprite);
    return sprite;
  }
  // Owner 2026-12-21 (「3-6的王本來踏地然後會有那個石頭跑出來…我本來很喜歡那個石頭耶」, 「恢復當時那版」, the new
  // eruption parts 「看起來很雜亂」): the heaved basalt and the rockfall fragments are the faceted stone of the
  // second round (ddf6961ac) again, cut on the pixel brush. Only these two are painted here; the footprint stays a part.
  function make(parent,label,paint) {
    const node=new PIXI.Graphics();
    node.label=label;
    paint(createPbPixelBrush(node));
    parent.addChild(node);
    node.visible=false;
    slots.push(node);
    return node;
  }
  const slabs=Array.from({length:27},(_,i)=>make(objects,'heaved basalt',ink=>{
    // Break the slab diagonally, then split the cap and exposed face.
    const lip=7+(i*19)%38, tilt=3+(i*13)%42, notch=(i*11)%30-20;
    const face=(color,...points)=>ink.poly(points).fill(color);
    face(0x211829,-47,0,-42,-38,-52+tilt,-79,lip,-100,54+tilt,-88,49+tilt,-54,44,-27,50,-5,25,3);
    face(0x423349,-39,-9,-34,-43,-46+tilt,-74,16,-66,14,-39,-3,-12);
    face(0x705766,-39+tilt,-71,8,-64,-18,-52,-34,-21);
    face(0x342739,17,-61,48+tilt,-82,40+tilt,-55,37,-37,12,-14,-5,-8);
    face(0x604d60,21,-54,41+tilt,-72,38,-51,7,-27);
    face(0xab8580,-47+tilt,-78,lip,-96,48+tilt,-87,15,-62,notch,-69);
    face(0xe5bd98,-43+tilt,-78,lip,-96,48+tilt,-87,lip,-85,notch,-74);
    face(0xffedbf,-46+tilt,-79,lip,-99,lip+22,-92,lip,-92);
    face(0x2b1f32,lip,-97,lip-15,-83,lip-6,-83,notch,-66,lip+4,-85,lip-4,-85);
    face(0x967777,-43,-4,-25,-22,-9,-25,-28,-13);
    face(0x160f26,-29,-2,2,-17,15,-9,39,-24,28,0);
    if(i%3!==1) {
      face(0x251d30,-57,0,-53,-26,-35,-38,-21,-30,-18,-2);
      face(0x755867,-51,-25,-35,-36,-24,-30,-36,-21);
      face(0xce9b89,-51,-25,-35,-36,-29,-33);
    }
  }));
  const chunks=Array.from({length:12},(_,i)=>make(objects,'bomb fragment',ink=>{
    const r=[32,15,24,38,20,11][i%6], u=i%2?.52:.15;
    const facet=(color,...pts)=>ink.poly(pts.map(v=>v*r)).fill(color);
    facet(0x281827,-1,-.38,-u,-1,.61,-.82,1,.22,.36,.89,-.68,.69);
    facet(0x664453,-.84,-.32,-u,-.87,.63,-.64,.25,.38,-.53,.56);
    facet(0x996052,-.82,-.34,-u,-.91,.54,-.66,.16,-.14);
    facet(0xffb351,-.83,-.32,-u,-.93,.62,-.7,-u,-.65);
    facet(0x412c40,.14,-.09,.61,-.64,.83,.2,.28,.74,-.44,.59);
    facet(0xffe398,-.83,-.38,-u,-.91,-u,-.71);
  }));
  return {
    columns:0,
    print:slot(ground,'three talons'),
    slabs,
    chunks,
    pose(s,key,f,sign=1) {
      const cel=library.frame('boss-caldera',key,f/6);
      if(!cel) return;
      s.texture=cel.texture;
      s.pivot.set(cel.pivotX,cel.pivotY);
      s.scale.set(sign*3,3);
      s.scaleX=sign*s.texture.width;
      s.scaleY=s.texture.height;
    },
    reset(){for(const node of slots) node.visible=false;this.columns=0;},
    dispose(){for(const node of slots) node.destroy();slots.length=slabs.length=chunks.length=0;}
  };
}

// Footprint and release share a clock, even while a later part is winding up.
function lavaPose(sprite,b,still,body) {
  const tex=sprite.texture, box=tex.trim??tex.orig;
  sprite.y-=(box.y+box.height-sprite.anchor.y*tex.orig.height)*sprite.scale.y;
  const w=b.warning??b.impact;
  if(b.action==='DOWN'||still) return;
  if(b.action==='WALK') {
    const t=b.age/(b.age+b.left);
    const step=t<.38?t/.38:(t-.38)/.62;
    const sway=Math.sin(Math.PI*step);
    sprite.rotation+=(t<.38?-.055:.135)*sway;
    sprite.y-=(t<.38?12:5)*sway;
  } else if(b.action==='REST') {
    sprite.rotation-=(.19+.025*Math.sin(5*b.age))*body.facing;
  } else if(w?.shape==='FEET') {
    const [right,left]=w.parts, dx=Math.sin(right.from);
    if(left.done) {
      const age=b.impact.age;
      const buckle=ease(age/.12)*(1-ease((age-.22)/.39));
      sprite.rotation+=dx*(.14+.34*buckle);
      sprite.x+=dx*(15+43*buckle);
      sprite.y+=23*buckle;
    } else {
      const step=right.done?left:right;
      const load=ease((w.clock-(right.done?right.at+.1:0))/.42);
      const lift=load*(1-clamp(1-(step.at-w.clock)/.19)**3);
      const sway=(right.done?-1:1)*dx*lift;
      sprite.rotation+=.25*sway;
      sprite.x+=26*sway;
      sprite.y-=(right.done?22:34)*lift;
    }
  } else if(b.warning && w.shape==='CHASE') {
    sprite.y-=155*Math.sin(Math.PI*clamp(b.left/.85));
  }
}

function steam(g,p,t) {
  if(t>=0 && t<1 && !g.still) g.part('boss-common/roll1',t,p.x,p.y,3,.5);
}
function shock(g,p,age,radius) {
  if(age>=.54) return;
  const t=clamp(age/.54);
  for(let i=0;i<13;i++) {
    const q=at(p,tau*i/13,radius*(g.still?.8:ease(t)));
    g.mat?.stamp('boss-caldera','rim'+(q.y>p.y?1:0),Math.min(5,2+Math.floor(t*4)),q.x,q.y);
  }
}

const terraces=[
  {start:0, count:6, radius:152, height:150},
  {start:6, count:9, radius:261, height:110},
  {start:15,count:12,radius:365, height:70}
];
function stomp(g,k,w) {
  const live=w.parts.find(p=>!p.done);
  if(live) {
    const p=at(live,live.from+live.arc/2,live.r1*.547);
    const start=live===w.parts[0]?live.born:w.parts[0].at;
    const t=clamp((w.clock-start)/(live.at-start));
    const print=g.relief.print;
    const size=g.still?2:Math.min(2,Math.floor(t*3));
    g.relief.pose(print,'print'+size,size,live===w.parts[0]?1:-1);
    g.show(print,p.x,p.y,g.still?.91:.23+.77*t);
  }
  for(const [i,p] of w.parts.entries()) if(p.done) {
    const age=Math.max(0,w.clock-p.at+(w.age??0));
    if(age>=.5-1e-8) continue;
    const sink=clamp((age-.2)/(i?.3:.22));
    const fade=1-sink*sink;
    if(!fade) continue;
    for(const [row,band] of terraces.entries()) {
      const elapsed=age-row*.06;
      if(elapsed< -1e-8) break;
      const rise=g.still?1:(.55+.45*ease(elapsed/.07))*(1-sink**2);
      for(let j=0;j<band.count;j++) {
        const a=p.from+(j+.5+.1*Math.sin(j*4.8+row))*p.arc/band.count;
        const base=at(p,a,(band.radius+19*Math.sin(9*j+row))*p.r1/430);
        if(courtRatio(base.x,base.y)>1) continue;
        const h=snap(band.height*(i?1.25:1)*rise*(1+.13*Math.sin(4*j+row)));
        const slab=g.relief.slabs[band.start+j];
        const width=1+.17*Math.sin(j*13.98+row*4);
        slab.scale.set(Math.cos(a)<0?-width:width,h/102);
        slab.tint=age<.1?0xffffff:row===2?0x9caed0:row?0xbdd0df:0xe4ecff;
        if(!row && age<.12) {
          const u=1-(age/.12)**2;
          const x=base.x,y=base.y;
          g.ink.poly([x-89,y-19,x+13,y-28,x+94,y+6,x+4,y+25,x-68,y+8])
            .fill({color:0xff7719,alpha:.94*u});
          g.ink.poly([x-71,y-6,x+43,y-19,x+71,y+3,x+10,y+19])
            .fill({color:0xffec95,alpha:u});
        }
        const cover=base.y>=g.body.y && Math.abs(base.x-g.body.x)<(i?194:128) && base.y-g.body.y<h+25;
        g.show(slab,base.x,base.y,fade*(cover?.23:1),base.y,h);
        if(slab.visible) g.relief.columns++;
      }
    }
    steam(g,at(p,p.from+p.arc*.61,267),age/.5);
  }
}

function fireWave(g,k,w) {
  const lead=w.parts.find(p=>!p.done);
  for(const p of w.parts) {
    const age=w.clock-p.at+(w.age??0);
    if(p!==lead && (!p.done || age>=.45)) continue;
    const t=clamp((w.clock-p.born)/(p.at-p.born));
    const r=p.r0+t*(p.r1-p.r0), n=Math.ceil(tau*r/86)+8;
    for(let i=0;i<n;i++) {
      const q=at(p,tau*i/n,r);
      if(courtRatio(q.x,q.y)>.99) continue;
      const size=q.y<p.y-90?0:q.y>p.y+90?2:1;
      const f=age<0?(g.still?1:Math.floor(t*9+i%3)%3):Math.min(5,2+Math.floor(age*9));
      if(i%5===0) g.part('boss-caldera/rim'+size,f/6,q.x,q.y,3,1);
      else g.mat?.stamp('boss-caldera','rim'+size,f,q.x,q.y);
    }
  }
}

function fireBreath(g,k,w) {
  const angle=breathAngle(w);
  if(!w.parts.at(-1).done) {
    const t=clamp((w.clock-w.parts[0].at+.32)/.32);
    const start=g.waist?.muzzle??at({x:w.x,y:w.y-135},angle,80);
    const rear=Math.sin(angle)<-.38;
    const end=at(w,angle,Math.min(w.radius-59,reach(w,angle)-46));
    const dx=end.x-start.x,dy=end.y-start.y;
    const heading=Math.atan2(dy,dx);
    const front=t**3;
    g.part(k.orb,clamp(w.clock),start.x,start.y,1,.94,rear?null:w.y+1);
    for(let i=0;i<11 && t>0;i++) {
      const f=i/10, u=f*front;
      const sway=13*Math.sin(16*u-21*w.clock)*Math.sin(Math.PI*f);
      const x=start.x+dx*u-sway*Math.sin(heading), y=start.y+dy*u+sway*Math.cos(heading);
      const z=rear?null:Math.max(w.y+1,y);
      const scale=u<.16?1:u<.49?2:3;
      g.part(k.flame,(w.clock*3+i*.17)%1,x,y,scale,.96,z,heading);
      if(i%2 && i>1) g.part(k.plume,(w.clock*2+i*.13)%1,x,y-18,scale,.85,z,heading);
    }
  }
  for(const p of w.parts) if(p.done) {
    const age=Math.max(0,w.clock-p.at+(w.age??0)), a=p.from+p.arc/2;
    const end=at(p,a,Math.min(p.r1-18,reach(p,a)-33));
    if(age<.14) {
      const t=age/.14;
      for(let side=-2;side<=2;side++) {
        const dir=a+side*.39,pos=at(end,dir,g.still?36:18+94*ease(t));
        g.part(k.flame,.23+t*.57,pos.x,pos.y-27,3,1-t*t,null,dir);
      }
    }
    steam(g,at(p,a,346),age/.48);
  }
}

// Second-round rockfall (ddf6961ac), restored with the basalt (Owner 2026-12-21). The wave starts on the first frame
// of contact; the ash stays close to the ground while the pale underside of the lifted crust catches light.
function rockShock(g,p,age,radius) {
  if(age<0 || age>=.3) return;
  const t=age/.3, r=radius*(g.still?.9:.38+.67*ease(t*1.7));
  const a=(1-t)**2;
  if(age<.12) {
    g.ink.ellipse(p.x,p.y,r*.86,r*.47).stroke({color:0xffedbf,width:21,alpha:a});
    g.ink.ellipse(p.x,p.y,r*.72,r*.36).fill({color:0xffffed,alpha:1-ease(age/.12)});
  }
  for(let i=0;i<13;i++) {
    const angle=i*tau/13;
    const edge=r*(1+.1*Math.sin(i*8));
    const x=p.x+edge*Math.cos(angle),y=p.y+edge*.59*Math.sin(angle);
    const w=radius*(.135+.037*Math.cos(i*5))*(1+t);
    g.ink.ellipse(x,y,w,w*.41).fill({color:0xb8acac,alpha:.94*a});
    g.ink.ellipse(x,y-w*.24,w*.85,w*.18).fill({color:0xfff5d3,alpha:a});
  }
}
function splitBomb(g,p,age) {
  if(age>=.16) return;
  const t=age/.16, u=g.still?.34:ease(t);
  // Tear the last airborne fireball open above the ash. Its white interior
  // shows between the six faces, then only the tumbling rock remains.
  for(let i=-3;i<=3;i++) {
    const side=i/3, x=p.x+side*(21+97*u);
    const y=p.y-14-41*u*(1-side*side);
    const height=(94+24*Math.sin(i*5.1)-37*side*side)*(1-.57*t);
    const tip=side*(46+30*u)+11*Math.cos(i);
    const flame=(scale,color)=>{
      const w=32*scale*(1-.75*t), h=height*scale, dx=tip*scale;
      g.ink.poly([x-w,y,x-w+dx*.38,y-h*.55,x+dx*.49,y-h*.47,
        x+dx,y-h,x+w+dx*.76,y-h*.44,x+w,y+4,x,y+11]).fill({color,alpha:1-t*t});
    };
    flame(1.13,0xe14212);flame(1,0xff9517);flame(.79,0xffdf3d);flame(.58,0xffffda);
  }
}

function rockfall(g,k,w,age) {
  for(const [index,p] of w.centres.entries()) {
    if(age<0) {
      const t=1+age/w.windup;
      const y=p.y-(g.still?94:31+243*(1-t**4));
      g.part(k.shadow,t,p.x,p.y,4,.8);
      const depth=Math.abs(p.x-w.x)<156 && y<w.y-20?w.y-1:p.y;
      g.stand(k.flame,t,p.x,y-94,4,.91,depth,-Math.PI/2);
      g.stand(k.plume,t,p.x,y-43,4,.98,depth,-Math.PI/2);
      g.stand(k.bomb,t,p.x,y,4,1,depth);
    } else if(age<.58) {
      const t=age/.58;
      rockShock(g,p,age,155);
      splitBomb(g,p,age);
      for(let i=0;i<6;i++) {
        const a=(i+.14)*tau/6+index*.43;
        const r=g.still?79:33+(90+29*Math.cos(i*4))*ease(t);
        const x=p.x+r*Math.cos(a),y=p.y+r*.64*Math.sin(a);
        const f=g.still?0:age/(.36+.04*Math.cos(i*7));
        const flight=f<=1?4*f*(1-f):.19*Math.max(0,1-((f-1.2)/.2)**2);
        const lift=flight*(87+36*Math.sin(i*5.7));
        const rock=g.relief.chunks[index*6+i];
        rock.rotation=a+(i%2?1:-1)*Math.min(f,1.4)*2.8;
        rock.tint=age<.1?0xffffff:0xc4d3fa;
        g.ink.ellipse(x,y,18,8).fill({color:0x1a1425,alpha:.67*(1-t)});
        g.show(rock,x,y-lift,1-t**4,y,44);
      }
      steam(g,p,t);
    }
  }
}

function crater(g,k,w,age) {
  if(age<0) {
    const t=1+age/w.windup;
    g.part(k.shadow,t,w.x,w.y,5,1);
    for(let i=0;i<9;i++) {
      const a=tau*i/9+t*.45, p=at(w,a,80+(1-t)*182);
      g.part(k.flame,t,p.x,p.y-50,3,.97,null,a+Math.PI);
    }
    g.part(k.plume,t,w.x,w.y-30,5,1);
    return;
  }
  const t=age/.62;
  for(let i=0;i<9;i++) {
    const a=tau*i/9+.14*Math.cos(i*7),p=at(w,a,107+48*Math.sin(i*5)+157*ease(t));
    g.stand(k.boulder,t,p.x,p.y-(54+5*i)*Math.sin(Math.PI*t),i%4?1:2,1-t,p.y,a+t);
  }
  shock(g,w,age,317);
  steam(g,at(w,.4,110),t);
  steam(g,at(w,3.6,171),t);
}
