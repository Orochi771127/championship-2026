// A player for the gatekeeper tests: reads a tell `react` seconds after it appears, misses a share of them, walks to the
// nearest ground that is not marked, strikes when nothing is marked (a patient one: only while the gatekeeper is open), and pulls a hurt partner out while another is fit.
import { campaignMechanic, campaignRivals } from '../../src/championship/contracts/productCampaign.js';
import { createDataArenaSimulation } from '../../src/championship/modes/dataArena/dataArenaSimulation.js';
import { bossContains, courtRatio } from '../../src/championship/modes/dataArena/dataArenaBossFight.js';

const TAU = Math.PI*2, TEAM = ['ember-lizard','frost-drake','corona-cub'];
const marked = (part, p) => bossContains({ areas:part.areas }, p);
function wayOut(w, p, r) {
  const due = w.parts?.filter(q => !q.done && marked(q,p)).sort((a,b) => a.at-b.at)[0];
  if (w.parts && !due) return null;
  const bad = w.parts ? w.parts.filter(q => !q.done && q.at < due.at+.3) : [w];
  for (let d=14; d<=900; d+=d<330 ? 14 : 40) for (let i=0; i<24; i++) {
    const x = p.x+d*Math.cos(i*TAU/24), y = p.y+d*Math.sin(i*TAU/24);
    if (courtRatio(x,y,25) > 1 || Math.hypot(x-r.x,y-r.y) < 130 || bad.some(q => marked(q,{x,y}))) continue;
    return { moveX:(x-p.x)/d, moveY:(y-p.y)/d, left:due ? due.at-w.clock : null };
  }
  return {};
}
export function playBoss({ zone, tier='NORMAL', seed=1, power=1, react=.25, reads=.8, swap=true, patient=false, guards=false, gap=430, flank=false, close=false, lamp=false, team=TEAM }) {
  let roll = seed*7919+13;
  const random = () => (roll = (roll*48271)%2147483647)/2147483647;
  const sim = createDataArenaSimulation({ seed, mode:'RELAY', relayRules:'pb', moveSystem:'v2', relayArenaId:'field_bm02_01',
    relayMechanic:campaignMechanic(zone,6,tier), relayRivals:campaignRivals(zone,6), relayFieldControls:true, relayManualBurst:true,
    partnerId:team[0], relayReserveId:team[1], relayThirdId:team[2], relayPlayerSide:'left', controlMode:'MANUAL',
    partnerPower:Object.fromEntries(team.map(id => [id,power])) });
  const s = sim.getState(), r = s.rivals[0], p = s.player, b = s.relay.boss;
  let serial = -1, read = false, hits = 0, by = {}, tells = 0, bars = 0, kneels = 0, steps = 0;
  // What each of the player's moves took off him, from the light and from the dark, while he was not lying open.
  const acts = new Map(), blows = {};
  for (; steps<60*600 && s.mode!=='ENDED'; steps++) {
    // These fights were tuned with a power move holding 0.55 s. Now it holds 2 s (2026-12-25): the fight stands still, so
    // this player only waits out the rest and every fight stays the same, step for step.
    for (let film=s.relay.performance; film && film===s.relay.performance && film.elapsed>=.55-1e-6 && film.cues.every(c => c.kind==='POWER');) sim.step({});
    const w = b.warning, dx = r.x-p.x, dy = r.y-p.y, d = Math.hypot(dx,dy)||1;
    if (w && b.serial !== serial) { serial = b.serial; read = random() < reads; }
    const awake = w && read && w.windup-b.left > react, held = awake || b.action==='WALK' && b.left<.3 || patient && !(b.action==='REST' && b.left>.45) && !(flank && w && b.left>.7 && Math.cos(Math.atan2(-dy,-dx)-b.face)<Math.cos(1.2));
    const strike = held ? {} : { autoAim:true, fire:true, burst:true, ult:b.action==='REST', ...(steps%16===0 ? { cast:Math.floor(steps/16)%4 } : {}) };
    // A patient player keeps out of arm's length and steps in only for the opening.
    const keep = close ? 150 : patient && b.action!=='REST' ? gap : 155, go = d>keep ? 1 : d<keep-110 && courtRatio(p.x-60*dx/d,p.y-60*dy/d,25)<1 ? -1 : 0;
    let input = { moveX:go*dx/d, moveY:go*dy/d, ...strike };
    // Round to its back while the shield is up: along the circle, the shorter way.
    if (flank && b.face!=null && b.action!=='REST') {
      const a = Math.atan2(-dy,-dx), turn = Math.atan2(Math.sin(a-b.face),Math.cos(a-b.face));
      if (Math.abs(turn)<1.6) { const way = turn>=0 ? 1 : -1; input = { moveX:-Math.sin(a)*way+.25*go*dx/d, moveY:Math.cos(a)*way+.25*go*dy/d, ...strike }; }
    }
    // Into the light of the lit lamp, on the side of it towards him.
    if (lamp && b.lamp && b.action!=='REST') {
      const gx = b.lamp.x-r.x, gy = b.lamp.y-r.y, g = Math.hypot(gx,gy)||1, in_ = Math.max(-180,Math.min(180,g-(patient ? gap : 170)));
      const tx = b.lamp.x-gx/g*in_, ty = b.lamp.y-gy/g*in_, t = Math.hypot(tx-p.x,ty-p.y);
      input = { moveX:t>14 ? (tx-p.x)/t : 0, moveY:t>14 ? (ty-p.y)/t : 0, ...strike };
    }
    if (awake && bossContains(w,p)) {
      if (w.shape==='ALL') input = b.left>.8 ? { autoAim:true, fire:true } : { guard:b.left<.22 };
      else {
        const out = wayOut(w,p,r), left = out?.left ?? b.left;
        if (out) input = guards && left<.1 && !p.dashCharges && (p.guardCooldown ?? 0)<=0 ? { guard:true } : { moveX:out.moveX, moveY:out.moveY, dash:left<=.1 };
      }
    } else if (awake && bossContains(w,{ x:p.x+48*(flank||lamp ? input.moveX : go*dx/d), y:p.y+48*(flank||lamp ? input.moveY : go*dy/d) })) input = { ...strike };
    if (swap && !awake && p.hp<p.maxHp*.3) {
      const mates = s.relay.team.map((m,i) => ({ i, share:(m.hp??0)/(m.maxHp||1) })).filter(m => m.i!==s.relay.active && m.share>.5);
      if (mates.length) input.switchPartner = mates[0].i+1;
    }
    sim.step(input);
    for (const e of sim.drainEvents()) {
      if (e.beat==='WARN') tells++;
      if (e.beat==='KNEEL') kneels++;
      if ((e.type==='CAST' || e.type==='ULT_CAST') && e.casterId===p.id) acts.set(e.actionId,e.moveId);
      if (e.type==='RIVAL_HIT' && e.dark!=null && b.action!=='REST' && acts.has(e.actionId) && e.cause!=='BURN') {
        const o = blows[acts.get(e.actionId)] ??= { lit:[], dark:[] }; (e.dark ? o.dark : o.lit).push(e.amount);
      }
      if (e.type==='PLAYER_HIT') { if (e.source==='BOSS_AREA') { hits++; by[b.move] = (by[b.move] ?? 0)+1; } bars += e.amount/p.maxHp; }
    }
  }
  return { won:s.result?.outcome==='VICTORY', seconds:steps/60, hits, by, tells, bars, kneels, left:Math.max(0,r.hp/r.maxHp), blows };
}
