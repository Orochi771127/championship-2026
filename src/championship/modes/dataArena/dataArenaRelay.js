// Owner-authored rules for RELAY only. No source-game IDs, PP, stats or code.
// The existing creature binding and the canonical save remain authoritative.
import { DATA_ARENA_PARTNERS, DATA_ARENA_MOVES, DATA_ARENA_KITS } from './dataArenaConfig.js';
import { RELAY_ROSTER, relayPartner } from './dataArenaRelayRoster.js';
import { speciesElement } from '../../contracts/speciesTaxonomy.js';
import { RELAY_POOL_MOVE_ELEMENT, relayOwnMove, relayOwnMoveInfo, relayOwnUltimateStandIn, relaySpeciesKit } from './dataArenaRelayKits.js';
import { RELAY_PALETTE_ELEMENT } from './dataArenaRelayElements.js';
import { pb324Move, pb324PartnerKit, pb324ToRelayMove, pbMovePlayOut } from './dataArenaPb324Catalog.js';
import {SPECIAL_SKILL_II_PASSIVES, getPassiveSkillII} from '../../gacha/skillScrolls.js';

import { burstShowFrames } from '../../contracts/burstEvolutionTimeline.js';

// How long a burst holds the fight (Owner 2026-12-24: evolution I 4 s, evolution II 5 s, 「全場暫停」). The approved shell
// plays all of its frames at 60 fps (Owner 2026-12-08: 「爆裂進化I跟II的特效都要完整呈現」); the timeline adds the cracking
// and the new form's own moment around it.
export const relayBurstPerformanceSeconds = burst => burstShowFrames({ chained: burst?.via != null }) / 60;
// A partner coming in (a switch or the next one after a knock-out) is its own short film (Owner 2026-12-08: 「換隻的
// 特效演完」): the fight stops, the camera closes in on the newcomer's own end, a light column sets it down by
// RELAY_SWAP_LAND_SECONDS, its entry effects burst there and clear, the close-up holds on the newcomer, and the camera
// hands back over the last 0.4 s of RELAY_SWAP_SECONDS.
export const RELAY_SWAP_SECONDS = 0.90;
export const RELAY_SWAP_LAND_SECONDS = 0.40;
/**
 * A partner called back in the middle of a fight (Owner 2026-12-29 「換人的時候不會停止戰鬥…對戰會有子彈時間不會完全暫停」): the
 * fight goes on at `rate` while the one on the field turns to light (`recall`), its light flies to the starting end and
 * the next one lands there (`arrive`), both in fight seconds; about 1.4 s to watch in all. A knock-out keeps the paused film.
 */
export const RELAY_SWITCH_SHOW = Object.freeze({
  normal: Object.freeze({ rate: 0.25, recall: 0.125, arrive: 0.175 }),
  perfect: Object.freeze({ rate: 0.16, recall: 0.08, arrive: 0.112 }),
  ease: 0.2 // back to full speed over this long
});

/**
 * How fast a move is shown. Every move has its own pace, worked out from its own beats (Owner 2026-12-29: the fight reads
 * well at the readable pace, but 狂怒亂衝 ran round the foe too slowly, 「每一招可能都還是要分開調整」): what would flash by is
 * slowed until it can be read, what is long enough as it is runs at full speed.
 *   gather  seconds a volley takes at least to take shape before it leaves; stars, leaves and needles then fly at full speed
 *   gap     seconds between two blows of a combo at which each one reads; a faster combo is slowed towards it, at most to `combo`
 *   show    seconds a single blow, a throw, a slam or a burst of an area is seen; a shorter one is slowed towards it, at most
 *           to `blow` or `field`
 * The way to the foe is never slowed; beams and specials last long enough as they are. At most `longest` fight seconds a
 * move; damage, reach and cooldowns are counted in fight time.
 */
export const RELAY_SHOW_PACE = Object.freeze({ gather: 0.45, gap: 0.26, combo: 0.64, show: 0.75, blow: 0.72, field: 0.8, longest: 1.6, turn: 0.1 });
const showPaces = new Map();
/** The pace of this move while it is shown, 1 = full speed. `hits`: its combo, when it has one. */
export function relayShowPace(moveId, hits = null) {
  if (!showPaces.has(moveId)) {
    const { gap, combo, show, blow, field } = RELAY_SHOW_PACE, row = relayMove(moveId), at = (value, least) => Math.min(1, Math.max(least, value));
    const gaps = (hits ?? row?.comboHits ?? []).slice(1).map(hit => hit.shown ?? hit.dt ?? 0);
    showPaces.set(moveId, gaps.length ? at(gaps.reduce((sum, dt) => sum + dt, 0) / gaps.length / gap, combo)
      : at(pbMovePlayOut(moveId) / show, row?.type === 'LUNGE' ? blow : field));
  }
  return showPaces.get(moveId);
}

export const DATA_ARENA_RELAY = Object.freeze({
  seconds: 180, teamSize: 3, switchCooldown: 6, knockoutSeconds: 1.1,
  tpMax: 100, tpRegen: 12, tpDelay: 0.8, basicTpGain: 9,
  ultimateTp: 80, ultimateCooldown: 12,
  tagShockwaveRadius: 145, perfectShockwaveRadius: 240, tagShockwaveDamage: 30, tagShieldSeconds: 1.2,
  perfectSwitchTp: 30, perfectSwitchWindow: 0.45,
  tapMemory: 1.2, // a tapped move whose cooldown is longer than this (or than the show that is on) is refused at once (3v3 only)
  triLinkDamage: 92, triLinkTpGain: 30, triLinkTimes: Object.freeze([60, 120]),
  playerHpScale: 1.8, rivalHpScale: 0.55
});

// Anatomy-specific intentions, using approved existing action clips. These are
// presentation adapters, not claims that new eight-direction drawings exist.
export const RELAY_ACTION_PROFILES = Object.freeze({
  ...Object.fromEntries(RELAY_ROSTER.map(p=>[p.id,p.action])),
  'ember-lizard': Object.freeze({ basic: 'relayClaw', intent: 'claw-and-bite', thrust: 10, lift: 0, releaseSlot: 1, melee: 7, ranged: 8, burst: 10 }),
  'corona-cub': Object.freeze({ basic: 'relayRay', intent: 'crest-projection', thrust: 2, lift: 4, releaseSlot: 1, melee: 9, ranged: 8, burst: 7 }),
  'frost-drake': Object.freeze({ basic: 'relayBreath', intent: 'breath', thrust: 4, lift: 1, releaseSlot: 1, melee: 7, ranged: 8, burst: 10 })
});
const basics = Object.freeze({
  relaySlash: { type:'LUNGE',energy:0,cooldown:.60,windup:.16,recovery:.22,distance:88,speed:460,width:86,damage:18 },
  relayPunch: { type:'LUNGE',energy:0,cooldown:.52,windup:.14,recovery:.20,distance:68,speed:500,width:62,damage:17 },
  relayShot: { type:'BOLT',energy:0,cooldown:.68,windup:.20,recovery:.24,range:620,speed:660,radius:10,damage:16 },
  relayGust: { type:'SPREAD',energy:0,cooldown:.76,windup:.18,recovery:.26,range:410,speed:590,radius:8,damage:8,count:2,spread:.25 },
  relaySweep: { type:'NOVA',energy:0,cooldown:.80,windup:.22,recovery:.26,radius:96,damage:18,effect:'NONE' },
  relayRam: { type:'LUNGE',energy:0,cooldown:.76,windup:.22,recovery:.28,distance:112,speed:520,width:68,damage:18 },
  relayClaw: { type: 'LUNGE', energy: 0, cooldown: 0.56, windup: 0.14, recovery: 0.22, distance: 76, speed: 460, width: 72, damage: 18 },
  relayRay: { type: 'BOLT', energy: 0, cooldown: 0.64, windup: 0.18, recovery: 0.24, range: 560, speed: 640, radius: 9, damage: 15 },
  relayBreath: { type: 'SPREAD', energy: 0, cooldown: 0.76, windup: 0.20, recovery: 0.26, range: 370, speed: 550, radius: 9, damage: 6, count: 3, spread: 0.38 }
});
const extraMoves = Object.freeze({
  arcBolt:{type:'BOLT',energy:18,cooldown:1.2,windup:.22,range:650,speed:900,radius:10,damage:28},
  arcFan:{type:'SPREAD',energy:26,cooldown:3.5,windup:.24,range:500,speed:850,radius:8,damage:12,count:5,spread:.85},
  arcField:{type:'ZONE',energy:28,cooldown:6,windup:.25,range:520,radius:110,delay:.8,damage:32,effect:'SLOW',slow:.4,slowSeconds:1.2},
  arcStorm:{type:'LANCE',windup:.6,range:800,speed:1000,radius:16,damage:36,count:5,spread:.65,pierce:3},
  seedBolt:{type:'BOLT',energy:16,cooldown:1,windup:.2,range:570,speed:630,radius:11,damage:28},
  vineSnare:{type:'ZONE',energy:28,cooldown:6,windup:.22,range:500,radius:105,delay:.8,damage:30,effect:'ROOT',rootSeconds:1.2},
  leafFan:{type:'SPREAD',energy:24,cooldown:3,windup:.24,range:480,speed:700,radius:9,damage:12,count:4,spread:.65},
  grovePulse:{type:'NOVA',windup:.65,radius:250,damage:94,effect:'ROOT',rootSeconds:1.3},
  shadeBolt:{type:'BOLT',energy:18,cooldown:1.2,windup:.22,range:640,speed:690,radius:12,damage:28},
  shadeStep:{type:'BLINK',energy:22,cooldown:4.5,windup:.16,distance:260},
  shadeField:{type:'ZONE',energy:28,cooldown:6,windup:.24,range:520,radius:120,delay:.85,damage:32,effect:'SLOW',slow:.4,slowSeconds:1.5},
  nightPulse:{type:'NOVA',windup:.65,radius:250,damage:92,effect:'SLOW',slow:.4,slowSeconds:1.5},
  impactShot:{type:'BOLT',energy:18,cooldown:1.3,windup:.24,range:520,speed:640,radius:13,damage:30,knockback:170},
  impactNova:{type:'NOVA',windup:.7,radius:240,damage:104,effect:'NONE'},
  cinderGuard: { type:'BARRIER', energy:20, cooldown:7, windup:.16, duration:1.2, radius:60, arc:2.2 },
  clawSweep: { type:'NOVA', energy:18, cooldown:3, windup:.2, radius:105, damage:28, effect:'NONE' },
  radiantDash: { type:'LUNGE', energy:22, cooldown:4.5, windup:.2, distance:230, speed:1050, width:56, damage:30, invulnerable:true },
  haloPulse: { type:'NOVA', energy:28, cooldown:5, windup:.3, radius:155, damage:34, effect:'NONE' },
  frostFan: { type:'SPREAD', energy:22, cooldown:2.6, windup:.24, range:450, speed:650, radius:9, damage:11, count:4, spread:.65, onHit:{slow:.3,slowSeconds:1.2}, onTerrain:'FREEZE' },
  glacierGuard: { type:'BARRIER', energy:20, cooldown:7, windup:.16, duration:1.4, radius:64, arc:2.2 },
  // Same-element replacements for the guards and dashes pools used to borrow
  // from other elements (2026-10-28): numbers copied from the borrowed move.
  tideGuard: { type:'BARRIER', energy:20, cooldown:7, windup:.16, duration:1.4, radius:64, arc:2.2 },
  rockGuard: { type:'BARRIER', energy:20, cooldown:7, windup:.16, duration:1.2, radius:60, arc:2.2 },
  stormGuard: { type:'BARRIER', energy:20, cooldown:7, windup:.16, duration:1.4, radius:64, arc:2.2 },
  barkGuard: { type:'BARRIER', energy:20, cooldown:7, windup:.16, duration:1.4, radius:64, arc:2.2 },
  duskGuard: { type:'BARRIER', energy:20, cooldown:7, windup:.16, duration:1.2, radius:60, arc:2.2 },
  ironGuard: { type:'BARRIER', energy:20, cooldown:7, windup:.16, duration:1.4, radius:64, arc:2.2 },
  boltDash: { type:'LUNGE', energy:22, cooldown:4.5, windup:.2, distance:230, speed:1050, width:56, damage:30, invulnerable:true },
  thornRush: { type:'LUNGE', energy:22, cooldown:6, windup:.55, distance:300, speed:950, width:56, damage:28 }
});
// Wave 8-B: Every RELAY partner exclusively equips the new 324 PB-Rank moves across 10 Canonical Elements.
// Owner 2026-12-21: the kit is the element the partner's card shows (p.element10), never a guess from its old move colours.
const RELAY_SPECIES_KITS = Object.freeze(Object.fromEntries(RELAY_ROSTER.map(p => [p.id, relaySpeciesKit(p.speciesIndex, p.element10)])));
// The three tournament pilots carry their own original moves too (species 34, 64, 61).
const PILOT_PB324_KITS = Object.freeze({
  'ember-lizard': relaySpeciesKit(34, speciesElement(34, 'fire')),
  'corona-cub': relaySpeciesKit(64, speciesElement(64, 'light')),
  'frost-drake': relaySpeciesKit(61, speciesElement(61, 'frost'))
});
export const RELAY_LOADOUTS = Object.freeze({
  ...Object.fromEntries(RELAY_ROSTER.map(p => [p.id, RELAY_SPECIES_KITS[p.id].pool])),
  'ember-lizard': PILOT_PB324_KITS['ember-lizard'].pool,
  'corona-cub': PILOT_PB324_KITS['corona-cub'].pool,
  'frost-drake': PILOT_PB324_KITS['frost-drake'].pool
});
// A kit holds three moves; the 3v3 trial (RELAY_3V3_PB_TRIAL_20261130, Owner 2026-11-30 「我們帶四招可以嗎」, as the
// reference's four move buttons) holds four. Past the default moves the partner's own pool fills the slots in order.
export const RELAY_KIT_SIZE = 3, RELAY_TRIAL_KIT_SIZE = 4;
export function relayKit(partnerId, selection, size = RELAY_KIT_SIZE) {
  const allowed = RELAY_LOADOUTS[partnerId], base = PILOT_PB324_KITS[partnerId] ?? RELAY_SPECIES_KITS[partnerId] ?? DATA_ARENA_KITS[partnerId];
  if (!allowed || !base) throw new RangeError('RELAY_UNKNOWN_PARTNER');
  const moves = [...new Set((Array.isArray(selection) ? selection : []).filter(id => allowed.includes(id)))];
  for (const id of base.moves) if (!moves.includes(id)) moves.push(id);
  if (moves.length < size) for (const id of allowed) if (moves.length < size && !moves.includes(id)) moves.push(id);
  return { moves: moves.slice(0, size), ultimate: base.ultimate };
}
// Three pilot characters have visually reviewed slots. The other anatomy-based
// mappings remain provisional; new art does not change simulation or species IDs.
export function relaySequence(partnerId, moveId) {
  const p = RELAY_ACTION_PROFILES[partnerId]; if (!p) return 7;
  const pb = pb324Move(moveId);
  if (pb) {
    const pose = pb.motion?.pose;
    if (pose === 'strike' || pose === 'charge' || pose === 'slam') return p.melee;
    if (pose === 'shoot') return p.ranged;
    if (pose === 'hop' || pose === 'spin' || pose === 'guard') return p.burst;
  }
  const type = relayMove(moveId)?.type;
  return type === 'LUNGE' ? p.melee : ['BOLT', 'SPREAD', 'LANCE', 'WAVE'].includes(type) ? p.ranged : p.burst;
}
// 3v3 trial (RELAY_3V3_PB_TRIAL_20261130): which of a fighter's own arena attack clips a move plays. Contact moves
// swing ('melee'), shots and beams fire ('ranged'), ground, area, self and ultimate moves use the big 'special' pose.
// A set without the clip falls back to melee / ranged by move type (reviewedCharacterAnimation), and a fighter without
// a reviewed set keeps its body form's slot (relaySequence). Presentation only.
export function relayAttackPose(moveId, ultimate = false) {
  return relayAnimPlan(moveId, ultimate)?.release ?? null;
}
// The 205 fighters' arena sets follow one Pokemon-Arena-2D-style body plan each: move, idle, melee, ranged, special,
// charge, hurt, faint, win, sleep, drawn in five headings from the four-view sheets (three mirrored). A reference move
// names its action frames in that same vocabulary (pb324 motion.anims, e.g. Charge > Shoot > Idle). This maps them onto
// the fighter's own clips: a leading Charge holds the charge loop through the windup, the first attack frame names the
// release clip. Own moves and basics (no frame list) fall back to the move type. A dash never plays a shooting pose.
const PA2D_MELEE = new Set(['Attack', 'Strike', 'Swing', 'Slice', 'QuickStrike', 'MultiScratch', 'Scratch', 'Kick', 'Slam', 'Lick', 'Double', 'Bite', 'Punch']);
const PA2D_RANGED = new Set(['Shoot', 'Emit', 'Sound', 'Sing', 'Shock']);
const PA2D_SPECIAL = new Set(['SpAttack', 'Special0', 'Rotate', 'Hop', 'RearUp', 'Stomp', 'Twirl', 'Dance', 'Pose', 'Rumble', 'HitGround', 'Tumble', 'FlapAround', 'Hover', 'Shake', 'Withdraw']);
export function relayAnimPlan(moveId, ultimate = false) {
  const move = relayMove(moveId, ultimate);
  if (!move) return null;
  const contact = move.type === 'LUNGE' || move.type === 'BLINK';
  const byType = contact ? 'melee' : ['BOLT', 'SPREAD', 'LANCE', 'WAVE'].includes(move.type) ? (ultimate ? 'special' : 'ranged') : 'special';
  const anims = (move.pb324?.motion?.anims ?? []).filter((name) => name !== 'Idle' && name !== 'Walk' && name !== 'Hurt' && name !== 'Sleep');
  // The release is the first striking frame (melee or ranged); a lead-in such as RearUp or Hop before it stays a
  // lead-in, and a move with only big-body frames releases on special.
  const strike = anims.find((name) => PA2D_MELEE.has(name) || PA2D_RANGED.has(name));
  const body = anims.find((name) => PA2D_SPECIAL.has(name));
  const named = strike ?? body ?? null;
  let release = named ? (PA2D_MELEE.has(named) ? 'melee' : PA2D_RANGED.has(named) ? 'ranged' : 'special') : byType;
  if (contact && release === 'ranged') release = 'melee';
  const windup = anims[0] === 'Charge' && named ? 'charge' : null;
  return { windup, release, source: named ? 'pa2d' : 'type', anims };
}
const styles = Object.freeze({
  storm: Object.freeze({tint:0xbfc4ff,texture:'relayLance',cue:'ray'}),
  nature: Object.freeze({tint:0x98e694,texture:'relayCrystal',cue:'frost'}),
  shadow: Object.freeze({tint:0xc18aff,texture:'relayFlame',cue:'flame'}),
  earth: Object.freeze({tint:0xd5b18a,texture:'relayCrystal',cue:'claw'}),
  fire: Object.freeze({tint:0xff9646,texture:'relayFlame',cue:'flame'}),
  light: Object.freeze({tint:0xffe48e,texture:'relayLance',cue:'ray'}),
  frost: Object.freeze({tint:0x9fe8ff,texture:'relayCrystal',cue:'frost'}),
  claw: Object.freeze({tint:0xffba73,texture:'relaySlash',cue:'claw'}),
  water: Object.freeze({tint:0x7cdace,texture:'wave',cue:'splash'}),
  toxic: Object.freeze({tint:0xb98ae6,texture:'relayCrystal',cue:'splash'})
});
// Stage two looks (2026-10-28): every move draws as one of the 23 approved VFX
// styles. `impact` names the hit burst, `tether` draws a beam from the caster
// to the shot. Presentation only: no rule reads this table.
const STYLE_LOOKS = Object.freeze({
  strike:{texture:'relaySlash',impact:'star'}, claw:{texture:'relaySlash',impact:'star'}, slash:{texture:'relaySlash',impact:'star'},
  pierce:{texture:'relayLance',impact:'star'}, vine:{texture:'relayThorn',impact:'leaf'}, thorn:{texture:'relayThorn',impact:'leaf'},
  leaf:{texture:'relayLeaf',impact:'leaf'}, seed:{texture:'relaySeed',impact:'leaf'}, spore:{texture:'relaySpore',impact:'puff'},
  missile:{texture:'relayMissile',impact:'blast'}, gatling:{texture:'relayBullet',impact:'spark'}, shell:{texture:'relayCrystal',impact:'spark'},
  fireball:{texture:'relayFlame',impact:'ember'}, flame:{texture:'relayFlame',impact:'ember'}, water:{texture:'relayDrop',impact:'drop'},
  ice:{texture:'relayCrystal',impact:'shard'}, thunder:{texture:'relayBolt',impact:'spark',tether:true}, quake:{texture:'relayRock',impact:'rock'},
  wind:{texture:'relayWind',impact:'puff'}, holy:{texture:'relayLance',impact:'star',tether:true}, dark:{texture:'relayOrb',impact:'puff'},
  sound:{texture:'relayRing',impact:'ring'}, beam:{texture:'relayLance',impact:'star',tether:true},
  throw:{texture:'relayMissile',impact:'blast'}, lob:{texture:'relayMissile',impact:'blast'}
});
const POOL_STYLE = Object.freeze({
  emberBolt:'fireball', fangRush:'pierce', flameRing:'flame', cinderGuard:'shell', clawSweep:'claw', coreNova:'flame',
  iceShard:'ice', frostStep:'ice', iceCage:'ice', frostFan:'ice', glacierGuard:'shell', whiteout:'ice',
  sunSpear:'holy', sunShield:'shell', scatterLight:'holy', radiantDash:'pierce', haloPulse:'holy', dawnLance:'beam',
  tideBolt:'water', tideWave:'water', foamZone:'water', surfRush:'strike', tideGuard:'shell', vortex:'water',
  shardVolley:'ice', quakeSlam:'quake', brutalCharge:'strike', rockGuard:'shell', shardStorm:'ice',
  arcBolt:'thunder', arcFan:'thunder', arcField:'thunder', boltDash:'pierce', stormGuard:'shell', arcStorm:'thunder',
  seedBolt:'seed', vineSnare:'vine', leafFan:'leaf', thornRush:'thorn', barkGuard:'shell', grovePulse:'vine',
  shadeBolt:'dark', shadeStep:'dark', shadeField:'dark', duskGuard:'shell', nightPulse:'dark',
  impactShot:'missile', ironGuard:'shell', impactNova:'quake',
  relaySlash:'slash', relayPunch:'strike', relaySweep:'claw', relayRam:'strike', relayClaw:'claw'
});
// Ranged basics are shared by many partners, so they take the caster's element.
const ELEMENT_SHOT = Object.freeze({ fire:'fireball', frost:'ice', light:'holy', water:'water', earth:'quake', storm:'thunder', nature:'seed', shadow:'dark', physical:'gatling' });
const ELEMENT_LOOK = Object.freeze({ fire:'fire', frost:'frost', light:'light', water:'water', earth:'earth', storm:'storm', nature:'nature', shadow:'shadow', physical:'claw' });
const RANGED_BASICS = new Set(['relayShot','relayRay','relayBreath','relayGust']);
const paletteStyle = Object.freeze({ fire:'fire', water:'water', ice:'frost', thunder:'storm', wind:'storm', light:'light', dark:'shadow',
  nature:'nature', toxic:'toxic', earth:'earth', metal:'earth', neutral:'claw', psychic:'light' });
const look = (base, style) => Object.freeze({ ...base, style, ...STYLE_LOOKS[style] });
/**
 * The element a hit carries against cover (stage three): an own move's colour,
 * a pool move's element, ranged basics take the caster's; body moves are physical.
 */
const PB324_ARCH_STYLE = Object.freeze({
  FLURRY_COMBO: 'claw', MULTI_DASH: 'pierce', SHADOW_BACKSTAB: 'dark', UTURN_STRIKE: 'slash',
  LEAP_SLAM: 'quake', SHOCKWAVE_RING: 'quake', GRAB_SLAM: 'strike', TELEKINESIS_SLAM: 'holy',
  GUARD_BREAK_SLAM: 'slash', STREAM_BEAM: 'beam', VOLLEY_BARRAGE: 'thorn', HOMING_ORB: 'fireball',
  METEOR_RAIN: 'flame', DRAG_WAVE: 'water', VORTEX_PULL: 'wind', BURROW_AMBUSH: 'quake',
  GROUND_SPIKES: 'quake', SELF_BUFF: 'holy', PROTECT_COUNTER: 'shell', RECOVERY_SUPPORT: 'seed'
});
const PB324_PAL_STYLE = Object.freeze({
  metal: 'earth', wood: 'nature', earth: 'earth', water: 'water', fire: 'fire',
  sun: 'light', ice: 'frost', wind: 'storm', thunder: 'storm', moon: 'shadow'
});
export function relayMoveElement(id, casterElement = null) {
  const pb = pb324Move(id);
  if (pb) return pb.relayElement;
  const own = relayOwnMoveInfo(id);
  if(own)return RELAY_PALETTE_ELEMENT[own.palette] ?? 'physical';
  const element = RELAY_POOL_MOVE_ELEMENT[id];
  if(element)return element === 'neutral' ? 'physical' : element;
  if(RANGED_BASICS.has(id))return casterElement ?? 'physical';
  return basics[id] ? 'physical' : casterElement ?? 'physical';
}
/** Colour, texture, cue, style, impact and tether for a move; `element` is the caster's (for basics). */
export function relayEffectStyle(id, element = null) {
  const pb = pb324Move(id);
  if (pb) return look(styles[PB324_PAL_STYLE[pb.palette] ?? 'claw'], PB324_ARCH_STYLE[pb.archetype] ?? 'fireball');
  const own = relayOwnMoveInfo(id);
  if(own)return look(styles[paletteStyle[own.palette] ?? 'claw'], own.style);
  if(element && styles[ELEMENT_LOOK[element]] && (RANGED_BASICS.has(id) || /^relay/.test(id)))
    return look(styles[ELEMENT_LOOK[element]], RANGED_BASICS.has(id) ? (id === 'relayGust' && element === 'physical' ? 'wind' : ELEMENT_SHOT[element]) : POOL_STYLE[id]);
  const legacy = relayLegacyStyle(id);
  return POOL_STYLE[id] ? look(legacy, POOL_STYLE[id]) : legacy;
}
function relayLegacyStyle(id) {
  const element = RELAY_POOL_MOVE_ELEMENT[id];
  if(styles[element])return styles[element];
  if(/^arc/.test(id))return styles.storm;
  if(/seed|vine|leaf|grove/.test(id))return styles.nature;
  if(/shade|night/.test(id))return styles.shadow;
  if(/shard|quake|brutal|impact|relayShot|relayRam/.test(id))return styles.earth;
  if(/relaySlash|relayPunch|relaySweep/.test(id))return styles.claw;
  if(['relayClaw','fangRush','clawSweep'].includes(id))return styles.claw;
  if(/ice|frost|whiteout|glacier|relayBreath/i.test(id))return styles.frost;
  if(/tide|foam|surf|vortex/.test(id))return styles.water;
  return /sun|Light|dawn|relayRay|radiant|halo/.test(id)?styles.light:styles.fire;
}
export function relayTeamIds(firstId, reserveId = null, thirdId = null) {
  if (!relayPartner(firstId)) throw new RangeError('RELAY_UNKNOWN_PARTNER');
  const team = [firstId];
  if (reserveId && reserveId !== firstId && relayPartner(reserveId)) team.push(reserveId);
  if (thirdId && !team.includes(thirdId) && relayPartner(thirdId)) team.push(thirdId);
  const firstIdx = Math.max(0, DATA_ARENA_PARTNERS.findIndex(p => p.id === firstId));
  for (let i = 1; i <= DATA_ARENA_PARTNERS.length && team.length < DATA_ARENA_RELAY.teamSize; i++) {
    const candidate = DATA_ARENA_PARTNERS[(firstIdx + i) % DATA_ARENA_PARTNERS.length].id;
    if (!team.includes(candidate)) team.push(candidate);
  }
  for (const p of RELAY_ROSTER) {
    if (team.length >= DATA_ARENA_RELAY.teamSize) break;
    if (!team.includes(p.id)) team.push(p.id);
  }
  return team.slice(0, DATA_ARENA_RELAY.teamSize);
}
export { relayHeldBeam } from './dataArenaPb324Catalog.js';

export function relayMove(id, ultimate = false) {
  const pb = pb324ToRelayMove(id, ultimate);
  if (pb) return pb;
  // Legacy fallback for basics and non-RELAY modes.
  const standIn = relayOwnUltimateStandIn(id);
  // ORIGINAL_MOVES_ARENA_20261126: an own ultimate keeps its own shape (a lion head still
  // flies, a bomb is still lobbed); the pool ultimate lends only its damage, split over
  // a volley and widened for an area, so the slot's power stays where the pool set it.
  const lent = standIn ? (pb324ToRelayMove(standIn, true) ?? extraMoves[standIn] ?? DATA_ARENA_MOVES[standIn]) : null;
  const shape = lent ? relayOwnMove(id) : null;
  const ownUltimate = shape ? { ...shape, mechanic: `own ultimate (${standIn} damage)`,
    damage: shape.type === 'BARRIER' ? undefined : Math.round(['SPREAD', 'LANCE'].includes(shape.type) ? Math.min(lent.damage, lent.damage * 1.5 / Math.max(1, shape.count ?? 1)) : lent.damage),
    ...(['ZONE', 'NOVA'].includes(shape.type) ? { radius: Math.round(Math.max(shape.radius ?? 0, lent.radius ?? 0, (shape.radius ?? 100) * 1.3)) } : {}),
    // An ultimate always knocks the target back (PB: a finisher sends the body sliding).
    knockback: shape.type === 'BARRIER' ? undefined : Math.max(shape.knockback ?? 0, lent.knockback ?? 0, 300) } : null;
  const base = ownUltimate ?? basics[id] ?? extraMoves[id] ?? DATA_ARENA_MOVES[id] ?? relayOwnMove(id);
  if (!base) return null;
  return { ...base, ...(id==='iceCage'?{freezeWater:true}:{}), windup: Math.max(base.windup ?? 0, 0.14),
    recovery: base.recovery ?? (base.type === 'LUNGE' ? 0.32 : base.type === 'NOVA' ? 0.48 : 0.28),
    ...(ultimate ? { energy: DATA_ARENA_RELAY.ultimateTp, cooldown: DATA_ARENA_RELAY.ultimateCooldown } : {}) };
}
/** 0=south, then southeast/east/northeast/north/northwest/west/southwest. */
export function relayFacing8(angle) { return (Math.round((Math.PI / 2 - angle) / (Math.PI / 4)) + 8) % 8; }

// Optional passive Skill II pool. These ids are separate from native move records.
export const DATA_ARENA_ABILITIES = Object.freeze({
  FLASH_FIRE: Object.freeze({ id: "FLASH_FIRE", element: "fire", palette: "fire" }),
  WATER_ABSORB: Object.freeze({ id: "WATER_ABSORB", element: "water", palette: "water" }),
  VOLT_ABSORB: Object.freeze({ id: "VOLT_ABSORB", element: "storm", palette: "thunder" }),
  THICK_FAT: Object.freeze({ id: "THICK_FAT", element: "frost", palette: "ice" }),
  STURDY: Object.freeze({ id: "STURDY", element: "earth", palette: "earth" }),
  REGENERATOR: Object.freeze({ id: "REGENERATOR", element: "nature", palette: "nature" }),
  INTIMIDATE: Object.freeze({ id: "INTIMIDATE", element: "light", palette: "light" }),
  SPEED_BOOST: Object.freeze({ id: "SPEED_BOOST", element: "shadow", palette: "dark" }),
  GUTS: Object.freeze({ id: "GUTS", element: "physical", palette: "fire" }),
  NATURAL_CURE: Object.freeze({ id: "NATURAL_CURE", element: "neutral", palette: "light" })
});
export const ARENA_PASSIVE_SKILL_II_POOL = SPECIAL_SKILL_II_PASSIVES;
export function equippedArenaPassiveSkillII(id) {
  return DATA_ARENA_ABILITIES[getPassiveSkillII(id)?.abilityId] ?? null;
}
