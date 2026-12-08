// Product-authored arena roles. Original species identity is read-only.
// Stage controls eligibility, never a stat advantage. Art resolves separately
// through the approved public catalog; unreviewed motion stays provisional.
import roster from '../../../data/championship/data-arena-relay-roster.v1.json' with { type: 'json' };
import { DATA_ARENA_PARTNERS } from './dataArenaConfig.js';
import { RELAY_TIDE_SWIM_ELEMENTS } from './dataArenaRelayTide.js';
import bodyTraits from '../../../data/championship/data-arena-relay-body-traits.v1.json' with { type: 'json' };

// Winged partners (body trait W) fly over the island tide's flood (Owner 2026-12-08 Q1 = C). A water type swims instead.
const winged = new Set(bodyTraits.entries.filter((e) => e.traits.includes('W')).map((e) => e.speciesIndex));

const forms = Object.freeze({
  weapon: { basic:'relaySlash', intent:'weapon-swing', thrust:8, lift:0, melee:7, ranged:8, burst:10 },
  cannon: { basic:'relayShot', intent:'mounted-projector', thrust:2, lift:0, melee:9, ranged:8, burst:10 },
  fist: { basic:'relayPunch', intent:'arm-strike', thrust:12, lift:1, melee:7, ranged:8, burst:10 },
  wing: { basic:'relayGust', intent:'wing-projection', thrust:3, lift:6, melee:9, ranged:8, burst:10 },
  quadruped: { basic:'relayClaw', intent:'four-leg-pounce', thrust:14, lift:2, melee:9, ranged:8, burst:10 },
  jaw: { basic:'relayBreath', intent:'jaw-breath', thrust:4, lift:1, melee:7, ranged:8, burst:10 },
  tail: { basic:'relaySweep', intent:'tail-body-sweep', thrust:6, lift:0, melee:9, ranged:8, burst:10 },
  core: { basic:'relayRay', intent:'core-projection', thrust:0, lift:4, melee:7, ranged:8, burst:10 },
  body: { basic:'relayRam', intent:'body-charge', thrust:16, lift:0, melee:9, ranged:8, burst:10 }
});
export const RELAY_ROSTER = Object.freeze(roster.entries.map(row => {
  const speciesId=`species-${String(row.speciesIndex).padStart(3,'0')}`;
  const legacy=DATA_ARENA_PARTNERS.find(p=>p.speciesId===speciesId);
  const heavy=['cannon','fist','body'].includes(row.body);
  return Object.freeze({id:`relay-${speciesId}`,speciesId,hp:heavy?135:120,speed:heavy?235:260,
    laserDps:44,startingUpgrades:{},canSwim:row.element==='water',...legacy,...row,
    canFly:row.element!=='water'&&winged.has(row.speciesIndex),
    tideSwim:RELAY_TIDE_SWIM_ELEMENTS.includes(row.element)&&!(row.element!=='water'&&winged.has(row.speciesIndex)),
    motionStatus:[34,61,64].includes(row.speciesIndex)?'REVIEWED_EXISTING_CLIPS':'PROVISIONAL',
    action:Object.freeze({...forms[row.body],releaseSlot:1})});
}));
const byId=new Map(RELAY_ROSTER.map(p=>[p.id,p]));
export function relayPartner(id) { return byId.get(id) ?? null; }

// Element pools now hold only their own element's moves (2026-10-28); they
// live with the per-partner kit rules.
export { RELAY_ELEMENT_KITS } from './dataArenaRelayKits.js';
