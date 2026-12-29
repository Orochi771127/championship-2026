// RELAY kits that fit each partner (OWNER_APPROVED_ADAPTATION 2026-10-28,
// docs/coordination/OWNER_DIRECTION.md ARENA_RELAY_KITS_20261028).
//
// Owner: 「幫他們配招要配適合的屬性還有招式，就像不可能草系會發飛彈」. A kit is
//   1. the partner's own special moves (move records it already owns), turned
//      into an arena mechanic by their approved VFX style, then
//   2. moves from its element's pool, which holds only that element's moves
//      (or element-neutral body moves), never another element's.
// The element itself is derived from the partner's own move colours by
// scripts/build-data-arena-relay-kits.mjs. Stage never changes a number: a
// style rule is the same for every generation, matching the RELAY roster rule.
import kitData from '../../../data/championship/data-arena-relay-kits.v1.json' with { type: 'json' };
import { pb324PartnerKit, drawPb324Kit, settlePb324Kit, pb324DrawnElement as drawn, pb324Move, pb324FitsBody, pb324BodyTraits, pb324BodyLead, pb324SpeciesWithTrait, pb324PowerMoves, PB324_MOVES, PB324_BODY_NEEDS, TOXIC_MOON_SPECIES, PB324_TOXIC_SLUDGE_IDS } from './dataArenaPb324Catalog.js';
import { FIGHTING_SETS, moveSuitsLook, movesTaughtByLook, moveWornByLook } from './dataArenaMoveLooks.js';
import rosterData from '../../../data/championship/data-arena-relay-roster.v1.json' with { type: 'json' };
import { TAXONOMY_RINGS, elementMatchup, speciesTaxonomy } from '../../contracts/speciesTaxonomy.js';
export { RELAY_ELEMENTS } from './dataArenaRelayElements.js';

// Pool moves: five per element, ultimate last. `neutral` marks body moves any
// element may carry (tinted by the partner); every other entry is that element.
export const RELAY_ELEMENT_KITS = Object.freeze({
  fire: Object.freeze({ moves: Object.freeze(['emberBolt', 'fangRush', 'flameRing', 'cinderGuard', 'clawSweep']), ultimate: 'coreNova' }),
  frost: Object.freeze({ moves: Object.freeze(['iceShard', 'frostStep', 'iceCage', 'frostFan', 'glacierGuard']), ultimate: 'whiteout' }),
  light: Object.freeze({ moves: Object.freeze(['sunSpear', 'sunShield', 'scatterLight', 'radiantDash', 'haloPulse']), ultimate: 'dawnLance' }),
  water: Object.freeze({ moves: Object.freeze(['tideBolt', 'tideWave', 'foamZone', 'surfRush', 'tideGuard']), ultimate: 'vortex' }),
  earth: Object.freeze({ moves: Object.freeze(['shardVolley', 'quakeSlam', 'brutalCharge', 'rockGuard', 'clawSweep']), ultimate: 'shardStorm' }),
  storm: Object.freeze({ moves: Object.freeze(['arcBolt', 'arcFan', 'arcField', 'boltDash', 'stormGuard']), ultimate: 'arcStorm' }),
  nature: Object.freeze({ moves: Object.freeze(['seedBolt', 'vineSnare', 'leafFan', 'thornRush', 'barkGuard']), ultimate: 'grovePulse' }),
  shadow: Object.freeze({ moves: Object.freeze(['shadeBolt', 'shadeStep', 'shadeField', 'clawSweep', 'duskGuard']), ultimate: 'nightPulse' }),
  physical: Object.freeze({ moves: Object.freeze(['impactShot', 'clawSweep', 'brutalCharge', 'quakeSlam', 'ironGuard']), ultimate: 'impactNova' })
});
export const RELAY_POOL_MOVE_ELEMENT = Object.freeze({
  emberBolt: 'fire', fangRush: 'fire', flameRing: 'fire', cinderGuard: 'fire', coreNova: 'fire',
  iceShard: 'frost', frostStep: 'frost', iceCage: 'frost', frostFan: 'frost', glacierGuard: 'frost', whiteout: 'frost',
  sunSpear: 'light', sunShield: 'light', scatterLight: 'light', radiantDash: 'light', haloPulse: 'light', dawnLance: 'light',
  tideBolt: 'water', tideWave: 'water', foamZone: 'water', surfRush: 'water', tideGuard: 'water', vortex: 'water',
  shardVolley: 'earth', rockGuard: 'earth', shardStorm: 'earth',
  arcBolt: 'storm', arcFan: 'storm', arcField: 'storm', boltDash: 'storm', stormGuard: 'storm', arcStorm: 'storm',
  seedBolt: 'nature', vineSnare: 'nature', leafFan: 'nature', thornRush: 'nature', barkGuard: 'nature', grovePulse: 'nature',
  shadeBolt: 'shadow', shadeStep: 'shadow', shadeField: 'shadow', duskGuard: 'shadow', nightPulse: 'shadow',
  impactShot: 'physical', ironGuard: 'physical', impactNova: 'physical',
  clawSweep: 'neutral', brutalCharge: 'neutral', quakeSlam: 'neutral'
});

// One arena mechanic per approved VFX style. Numbers are the tested pool moves'
// (named in the comment) or between them; no element side effect lives here.
export const RELAY_STYLE_RULES = Object.freeze({
  strike: { type: 'LUNGE', energy: 20, cooldown: 4, windup: 0.22, distance: 220, speed: 900, width: 64, damage: 26 }, // brutalCharge, shorter
  claw: { type: 'NOVA', energy: 18, cooldown: 3, windup: 0.2, radius: 105, damage: 24, effect: 'NONE' }, // clawSweep
  slash: { type: 'LUNGE', energy: 20, cooldown: 3.5, windup: 0.2, distance: 140, speed: 800, width: 96, damage: 26 },
  pierce: { type: 'LUNGE', energy: 22, cooldown: 4.5, windup: 0.2, distance: 230, speed: 1050, width: 56, damage: 27, invulnerable: true }, // radiantDash
  vine: { type: 'ZONE', energy: 28, cooldown: 6, windup: 0.22, range: 500, radius: 105, delay: 0.8, damage: 22, effect: 'ROOT', rootSeconds: 1.2 }, // vineSnare
  thorn: { type: 'SPREAD', energy: 22, cooldown: 2.8, windup: 0.22, range: 500, speed: 820, radius: 9, damage: 15, count: 3, spread: 0.4 },
  leaf: { type: 'SPREAD', energy: 24, cooldown: 3, windup: 0.24, range: 480, speed: 700, radius: 9, damage: 12, count: 4, spread: 0.65 }, // leafFan
  seed: { type: 'BOLT', energy: 16, cooldown: 1, windup: 0.2, range: 570, speed: 630, radius: 11, damage: 21 }, // seedBolt
  spore: { type: 'ZONE', energy: 24, cooldown: 6, windup: 0.3, range: 520, radius: 120, delay: 1, damage: 14, effect: 'SLOW', slow: 0.5, slowSeconds: 2 }, // foamZone
  missile: { type: 'BOLT', energy: 18, cooldown: 1.3, windup: 0.24, range: 520, speed: 640, radius: 13, damage: 25, knockback: 170 }, // impactShot
  gatling: { type: 'SPREAD', energy: 22, cooldown: 2.8, windup: 0.22, range: 560, speed: 900, radius: 8, damage: 9, count: 5, spread: 0.35 },
  shell: { type: 'BARRIER', energy: 20, cooldown: 7, windup: 0.16, duration: 1.4, radius: 64, arc: 2.2 }, // glacierGuard
  fireball: { type: 'BOLT', energy: 18, cooldown: 0.9, windup: 0.14, range: 620, speed: 620, radius: 11, damage: 20 }, // emberBolt
  flame: { type: 'ZONE', energy: 30, cooldown: 6, windup: 0.18, range: 520, radius: 110, delay: 0.85, damage: 34, effect: 'NONE' }, // flameRing
  water: { type: 'WAVE', energy: 26, cooldown: 5, windup: 0.6, range: 560, speed: 420, radius: 34, damage: 20, knockback: 320 }, // tideWave
  ice: { type: 'BOLT', energy: 16, cooldown: 0.8, windup: 0.14, range: 600, speed: 760, radius: 10, damage: 18 }, // iceShard
  thunder: { type: 'BOLT', energy: 18, cooldown: 1.2, windup: 0.22, range: 650, speed: 900, radius: 10, damage: 23 }, // arcBolt
  quake: { type: 'ZONE', energy: 26, cooldown: 4.8, windup: 0.3, range: 540, radius: 130, delay: 0.95, damage: 30, effect: 'NONE' }, // quakeSlam
  wind: { type: 'SPREAD', energy: 20, cooldown: 2.6, windup: 0.22, range: 460, speed: 680, radius: 10, damage: 11, count: 3, spread: 0.5, knockback: 160 },
  holy: { type: 'BOLT', energy: 22, cooldown: 1.6, windup: 0.28, range: 760, speed: 1100, radius: 12, damage: 30, pierce: 2 }, // sunSpear
  dark: { type: 'BOLT', energy: 18, cooldown: 1.2, windup: 0.22, range: 640, speed: 690, radius: 12, damage: 23 }, // shadeBolt
  sound: { type: 'NOVA', energy: 22, cooldown: 4.5, windup: 0.26, radius: 150, damage: 24, effect: 'SLOW', slow: 0.4, slowSeconds: 1.2 },
  beam: { type: 'BOLT', energy: 24, cooldown: 2, windup: 0.3, range: 800, speed: 1200, radius: 12, damage: 30, pierce: 2 },
  // ORIGINAL_MOVES_ARENA_20261126: a thrown weapon (fist, spear, knife, drill) flies at the foe;
  // a bomb is lobbed onto the aim point and goes off there (missile / flame numbers).
  throw: { type: 'BOLT', energy: 20, cooldown: 1.6, windup: 0.24, range: 560, speed: 760, radius: 13, damage: 26, knockback: 240 },
  lob: { type: 'ZONE', energy: 26, cooldown: 5, windup: 0.24, range: 520, radius: 110, delay: 0.75, damage: 32, effect: 'NONE' }
});

// Owner 2026-11-26 (「原作對應每一隻的招式加回去」): where a move's original effect
// throws something the style rule above did not -- a flame fist, a spear, a
// bomb read as a shield -- the arena throws it as the original did. Records are
// the partner's own move records; the reason is the record's body effect bank.
export const ORIGINAL_FORM_STYLE = Object.freeze({
  79: 'throw', 114: 'throw', 161: 'throw', 172: 'throw', 355: 'throw', 376: 'throw', 518: 'throw', // pointer, syringe, drill, flame fist, trident, spear, sword
  99: 'lob', 382: 'lob', 385: 'lob', 404: 'lob', // toy bomb, smiley bombs
  473: 'beam', 549: 'beam' // beam bodies filed under the shell style
});

// Element side effects come from the move's own colour, not its style: a fire
// fireball lights the ground, a light-coloured one does not.
function withPalette(rule, palette) {
  const shot = ['BOLT', 'SPREAD', 'LANCE'].includes(rule.type), area = ['ZONE', 'NOVA'].includes(rule.type);
  if (palette === 'fire') {
    if (shot) return { ...rule, onTerrain: 'IGNITE', ...(rule.type === 'BOLT' ? { onHit: { burn: 2.5 } } : {}) };
    if (area && rule.effect === 'NONE') return { ...rule, effect: 'IGNITE' };
  }
  if (palette === 'ice') {
    if (shot) return { ...rule, onTerrain: 'FREEZE', onHit: { slow: 0.3, slowSeconds: 1.2 } };
    if (area) return { ...rule, freezeWater: true, ...(rule.effect === 'NONE' ? { effect: 'SLOW', slow: 0.4, slowSeconds: 1.2 } : {}) };
  }
  return rule;
}

const ownBySpecies = new Map(kitData.species.map(([speciesIndex, basicRecord, own]) => [speciesIndex,
  Object.freeze({ basicRecord, own: Object.freeze(own.map(([record, style, palette, tier, ultimate]) => Object.freeze({ id: `own-${record}`, record,
    style: ORIGINAL_FORM_STYLE[record] ?? style, palette, tier, ultimate: ultimate === 1 }))) })]));
const ownById = new Map([...ownBySpecies.values()].flatMap(entry => entry.own.map(move => [move.id, move])));

export function relayOwnMoveInfo(id) { return ownById.get(id) ?? null; }
export function relayBasicRecord(speciesIndex) { return ownBySpecies.get(speciesIndex)?.basicRecord ?? null; }

// A partner's own ultimate in the arena's ultimate slot (UNIFIED_MOVES_20261118,
// Owner 2026-11-18: one move list for the auto battle and the Data Arena). The
// move is the partner's own -- its name, look and icon -- and it fights with the
// numbers of the ultimate its element pool used to lend, so balance stays as it
// was. Set while the roster kits are built (relaySpeciesKit).
const ownUltimateStandIn = new Map();
/** The pool ultimate whose numbers a partner's own ultimate fights with, or null. */
export function relayOwnUltimateStandIn(id) { return ownUltimateStandIn.get(id) ?? null; }

/** Rule for a partner's own move, or null when `id` is not one. */
export function relayOwnMove(id) {
  const info = ownById.get(id);
  if (!info) return null;
  return { ...withPalette(RELAY_STYLE_RULES[info.style], info.palette), mechanic: `own ${info.style} move`, ownRecord: info.record };
}

/** A partner's own move records as kit ids: {skills, ultimate}. */
export function relayOwnMoves(speciesIndex) {
  const own = ownBySpecies.get(speciesIndex)?.own ?? [];
  const ultimate = own.find(move => move.ultimate) ?? null;
  return Object.freeze({ skills: Object.freeze(own.filter(move => move !== ultimate).map(move => move.id)), ultimate: ultimate?.id ?? null });
}

// SECOND_ELEMENT_20261221 (Owner 2026-12-21: 「軟泥怪泥八怪他們明明就很像會放毒的角色，所以他們也可以有月屬性的毒招式」,
// 「其他的角色依此類推」): a partner fights mostly as its card element and also carries a few moves of the element its
// own original moves show, when that differs. Poison original moves bring the poison moves, which are filed under moon.
const PALETTE_ELEMENT = Object.freeze({ fire: 'FIRE', water: 'WATER', ice: 'ICE', thunder: 'THUNDER', wind: 'WIND', light: 'SUN',
  dark: 'MOON', nature: 'WOOD', toxic: 'POISON', earth: 'EARTH', metal: 'METAL' });
/** The poison moves (moon), a shot, a gas cloud and a bite first: 毒泥彈 毒氣漩渦 毒泥浪 毒牙咬 劇毒漩渦 毒刺突 毒爪交斬 毒刺陣. */
export const PB324_POISON_MOVES = Object.freeze(['pb-263', 'pb-206', 'pb-264', 'pb-205', 'pb-302', 'pb-207', 'pb-043', 'pb-303']);
/** How many second-element moves join a partner's pool; one of them is equipped. */
export const RELAY_SECOND_MOVES = 4;
/**
 * The other element a partner's own original moves show (POISON for poison moves): the heaviest one that is not the
 * card element and weighs at least half of the heaviest overall; null when there is none. Weight = 2 + tier per move;
 * a tie goes to the partner's own ultimate, then to the card's ring.
 */
export function relaySecondElement(speciesIndex, cardElement) {
  const weight = new Map();
  let signature = null;
  for (const move of ownBySpecies.get(speciesIndex)?.own ?? []) {
    const element = PALETTE_ELEMENT[move.palette];
    if (!element) continue;
    weight.set(element, (weight.get(element) ?? 0) + 2 + (move.tier ?? 1));
    if (move.ultimate) signature = element;
  }
  const ring = Object.values(TAXONOMY_RINGS).find(r => r.includes(cardElement)) ?? [];
  const rank = element => [weight.get(element), element === signature ? 1 : 0, ring.includes(element) ? 1 : 0];
  const heaviest = Math.max(0, ...weight.values());
  return [...weight.keys()].filter(element => element !== cardElement && weight.get(element) * 2 >= heaviest)
    .filter(element => relayMayBorrow(cardElement, element))   // a flower fairy never throws fire, a sea dragon never breathes it
    .filter(element => !(element === 'POISON' && cardElement === 'MOON'))   // poison moves are moon moves: nothing to add
    .sort((a, b) => { const x = rank(a), y = rank(b); return y[0] - x[0] || y[1] - x[1] || y[2] - x[2]; })[0] ?? null;
}
/** The second-element moves a partner carries (attacks or hazard zones its body can do), best first; [] for none. */
export function relaySecondMoves(speciesIndex, cardElement) {
  const second = relaySecondElement(speciesIndex, cardElement);
  if (!second) return [];
  const ids = second === 'POISON' ? PB324_POISON_MOVES : drawPb324Kit(speciesIndex, second).moves;
  return ids.filter(id => (pb324Move(id)?.power > 0 || pb324Move(id)?.type === 'ZONE') && pb324FitsBody(speciesIndex, id))
    .slice(0, RELAY_SECOND_MOVES);
}

// COVERAGE_MOVES_20261221 (Owner 2026-12-21: 「每一隻角色的配招你可以活靈活一點嗎？你可以參考寶可夢啊」). As a Pokémon
// learns moves beyond its own type, a partner also carries two coverage moves of other elements:
//   - a body move its body can do: elemental punches for arms, fangs for jaws, kicks, claws, wings, tails, horns;
//   - a move of the element that beats its threat (the element that beats its own), the way a fire type learns
//     ground moves against water. Picks rotate by species, so partners of one element do not all carry the same.
export const RELAY_COVERAGE_MOVES = 2;
// The body family of a move: the part it needs, else G for a cannon shot (砲, 全彈).
const bodyFamily = m => PB324_BODY_NEEDS[m.id] ?? (!m.ultimate && !m.powerSkill && /砲|全彈/.test(m.nameZh ?? '') ? 'G' : null);
/** Whether a body (traits string) has the part a move family uses. */
const hasPart = (traits, family) => family === 'HK' ? /[HK]/.test(traits) : family === 'DC' ? /[DC]/.test(traits) : traits.includes(family);
// Pincers and wings are the most telling parts, then cannons, weapons, drills, horns and beaks; the rest share a rank and rotate.
const BODY_RANK = Object.freeze({ P: 0, W: 0, G: 1, S: 1, D: 1, H: 1, K: 2, HK: 2, DC: 2, T: 3, A: 3, F: 3, C: 3, L: 3 });
// 雙夾重擊 (pb-041, once 蟹鉗重擊) belongs to partners with two pincers (Owner 2026-12-21: 「看有那種兩隻夾子的就可以給他用」):
// the partners whose sprite shows two pincers (P in the body traits) carry it whatever their element; nobody else can.
export const PB324_PINCER_MOVE = 'pb-041';
export const RELAY_PINCER_SPECIES = Object.freeze(pb324SpeciesWithTrait('P'));
const COVER_SKILLS = PB324_MOVES.filter(m => !m.ultimate && !m.powerSkill && m.power > 0);   // a power move is never drawn, only learned
/** A species' well-mixed pick among n options (salted), so partners close in number or in body do not land on the
 *  same move (a plain index stride repeats every few species). */
function spin(speciesIndex, salt, n) {
  if (!n) return 0;
  let h = (Number(speciesIndex) * 131 + salt * 7919) | 0;
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  return ((h ^ (h >>> 16)) >>> 0) % n;
}
// Elements a partner never borrows, whatever the matchup says (Owner 2026-10-28: 「就像不可能草系會發飛彈」): a plant
// does not throw fire punches, fire does not spray water or ice, light and dark do not lend to each other. A carried blade still
// swings any blade: 火鐮騎 reaps with 葉刃穿斬 (once 葉刃連斬) (Owner 2026-12-21: 「可是它有鐮刀啊」).
const CLASHING_ELEMENTS = Object.freeze({ WOOD: ['FIRE'], FIRE: ['WATER', 'ICE'], WATER: ['FIRE'], ICE: ['FIRE'], SUN: ['MOON'], MOON: ['SUN'] });
/** Whether a partner of `cardElement` may carry a move of `element` it borrows. */
export function relayMayBorrow(cardElement, element) {
  return element !== cardElement && !(CLASHING_ELEMENTS[cardElement] ?? []).includes(element);
}
/** The element that beats the element that beats `element` (same ring), or null. */
export function relayCounterElement(element) {
  const threat = elementMatchup(element)?.beatenBy;
  return threat ? elementMatchup(threat)?.beatenBy ?? null : null;
}
/** A partner's coverage moves: one body move of another element and one move of its counter element, [] at most 2. */
export function relayCoverageMoves(speciesIndex, cardElement) {
  const second = relaySecondElement(speciesIndex, cardElement);
  const skip = new Set([cardElement, second === 'POISON' ? 'MOON' : second]);
  const counter = relayCounterElement(cardElement);
  const traits = pb324BodyTraits(speciesIndex) ?? '';
  // Poison stays with the partners whose own moves are poison (their second element), never a coverage pick.
  const usable = COVER_SKILLS.filter(m => !skip.has(drawn(m)) && relayMayBorrow(cardElement, drawn(m)) && !PB324_POISON_MOVES.includes(m.id)
    && pb324FitsBody(speciesIndex, m.id));
  const turn = (list, salt) => list.length ? list[spin(speciesIndex, salt, list.length)] : null;
  const body = usable.filter(m => bodyFamily(m) && hasPart(traits, bodyFamily(m)));
  const rank = m => BODY_RANK[bodyFamily(m)];
  const best = (list, salt) => { const top = Math.min(...list.map(rank)); return turn(list.filter(m => rank(m) === top), salt); };
  const picks = [best(body.filter(m => drawn(m) === counter), 1) ?? best(body, 3)];
  if (picks[0] && drawn(picks[0]) !== counter) {
    const counterMoves = usable.filter(m => drawn(m) === counter);
    const ranged = counterMoves.filter(m => ['BOLT', 'SPREAD', 'LANCE', 'WAVE'].includes(m.type));
    picks.push(turn(ranged, 5) ?? turn(counterMoves, 5));
  } else if (picks[0]) picks.push(best(body.filter(m => drawn(m) !== counter && bodyFamily(m) !== bodyFamily(picks[0])), 9));
  else picks.push(turn(usable.filter(m => drawn(m) === counter && ['BOLT', 'SPREAD', 'LANCE', 'WAVE'].includes(m.type)), 5));
  // A body with too little above (its counter element is its second, and no other body move fits) takes another shot.
  const ranged = m => ['BOLT', 'SPREAD', 'LANCE', 'WAVE'].includes(m.type);
  if (picks.filter(Boolean).length < RELAY_COVERAGE_MOVES) {
    const taken = new Set(picks.filter(Boolean).map(m => drawn(m)));
    picks.push(turn(usable.filter(m => ranged(m) && !taken.has(drawn(m))), 7));
  }
  return [...new Set(picks.filter(Boolean).map(m => m.id))].slice(0, RELAY_COVERAGE_MOVES);
}

/** Whether the 3v3 kits carry a partner's original moves (off since 2026-12-01). */
export const RELAY_KITS_INCLUDE_OWN = false;

// LEARNSETS_20261221 (Owner 2026-12-21: 「不要每一隻的招式都完全一樣…有的有翅膀結果你同屬性的招式都一樣」,
// 「你有沒有辦法視覺審查每一隻的外型構造，然後再配招」). Every roster sprite was looked at and its parts written into
// data-arena-relay-body-traits.v1.json. Like a Pokémon learnset, a partner learns its own share of its element:
//   - its signature: a move made with the part it is best known by. The review's lead part comes first, then
//     pincers; then the telling parts (wings, cannon, weapon, horn, beak) with a move of its own element, then the same
//     parts with a move of another element (the way a fire bird learns Wing Attack), then fangs (any element's bite),
//     then tail, fists, claws and legs of its own element, then of another element;
//   - its lead shot, turned by species among its element's shots, the moves its element kit already rotated to it,
//     its own-element body moves, then moves turned by species;
//   - its second element and its coverage moves.
// Equipped: its lead shot, its signature, then its second element or a coverage move (its own element when the
// signature is not, so two of three are always its own); the fourth slot shows a second part when it has one.
export const RELAY_LEARNSET_SIZE = 10;
/** How many of its element's power moves a partner learns (POWER_SKILLS_20261228). */
export const RELAY_POWER_MOVES = 2;
const PART_ORDER = Object.freeze(['P', 'W', 'G', 'S', 'D', 'H', 'K', 'F', 'T', 'A', 'C', 'L']);
const TELLING_PARTS = Object.freeze(['P', 'W', 'G', 'S', 'D', 'H', 'K']);
/** A partner's parts in signature order: the review's lead part first. */
export function relayBodyParts(speciesIndex) {
  const traits = pb324BodyTraits(speciesIndex) ?? '';
  const lead = pb324BodyLead(speciesIndex);
  const parts = PART_ORDER.filter(p => hasPart(traits, p));
  return lead ? [lead, ...parts.filter(p => p !== lead)] : parts;
}
const usesPart = (m, part) => { const f = bodyFamily(m); return f === part || (f === 'HK' && (part === 'H' || part === 'K')) || (f === 'DC' && (part === 'D' || part === 'C')); };
/** The body moves a partner may carry for one part: its own element's first, else other elements' (none of poison
 *  unless poison is its second element); `own` picks which. */
function partMoves(index, cardElement, part, own) {
  const second = relaySecondElement(index, cardElement);
  return PB324_MOVES.filter(m => !m.ultimate && !m.powerSkill && m.power > 0 && pb324FitsBody(index, m.id) && usesPart(m, part)
    && (own ? drawn(m) === cardElement : relayMayBorrow(cardElement, drawn(m)) && (second === 'POISON' || !PB324_POISON_MOVES.includes(m.id))));
}
/** The steps a signature search walks: [part, own element?]. */
function signatureSteps(speciesIndex) {
  const parts = relayBodyParts(speciesIndex), lead = pb324BodyLead(speciesIndex);
  // Pincers always lead (雙夾重擊 is their move whatever the element); fangs may borrow another element's bite.
  const first = [...(lead ? [lead] : []), ...(parts.includes('P') && lead !== 'P' ? ['P'] : [])];
  const telling = parts.filter(p => TELLING_PARTS.includes(p) && !first.includes(p));
  const rest = parts.filter(p => !TELLING_PARTS.includes(p) && !first.includes(p));
  return [...first.flatMap(p => [[p, true], [p, false]]), ...telling.map(p => [p, true]), ...telling.map(p => [p, false]),
    ...(rest.includes('F') ? [['F', true], ['F', false]] : []), ...rest.filter(p => p !== 'F').map(p => [p, true]),
    ...rest.filter(p => p !== 'F').map(p => [p, false])];
}
/** The move a partner is known by, or null. */
export function relaySignatureMove(speciesIndex, cardElement) {
  const index = Number(speciesIndex);
  for (const [part, own] of signatureSteps(index)) {
    const list = partMoves(index, cardElement, part, own);
    if (list.length) return list[spin(index, 2, list.length)].id;
  }
  return null;
}
/** A second body move for the fourth slot: a part other than the signature's, own element first, or null. */
function relaySecondPartMove(index, cardElement, signature, taken) {
  const sigFamily = signature ? bodyFamily(pb324Move(signature)) : null;
  for (const [part, own] of signatureSteps(index)) {
    if (part === sigFamily || (sigFamily === 'HK' && (part === 'H' || part === 'K')) || (sigFamily === 'DC' && (part === 'D' || part === 'C'))) continue;
    const list = partMoves(index, cardElement, part, own).filter(m => !taken.includes(m.id));
    if (list.length) return list[spin(index, 4, list.length)].id;
  }
  return null;
}
const SHOT_TYPES = Object.freeze(['BOLT', 'SPREAD', 'LANCE']);
function relayLearnsetKit(speciesIndex, kit, taken = null) {
  const index = Number(speciesIndex), element = kit.element;
  const allOwn = kit.pool, kitMoves = kit.moves;
  const second = relaySecondMoves(index, element), cover = relayCoverageMoves(index, element);
  const signature = relaySignatureMove(index, element);
  const signatureOwn = signature && drawn(pb324Move(signature)) === element;
  const nonToxicMoon = element === 'MOON' && !TOXIC_MOON_SPECIES.has(index) && !(ownBySpecies.get(index)?.own ?? []).some(m => m.palette === 'toxic');
  // Lead shot: one of its element's direct shots, turned by species (non-toxic lunar/shadow MOON partners skip sludge/trash moves).
  const rawShots = allOwn.filter(id => id !== signature && pb324Move(id).power > 0 && SHOT_TYPES.includes(pb324Move(id).type));
  const cleanShots = nonToxicMoon ? rawShots.filter(id => !PB324_TOXIC_SLUDGE_IDS.includes(id)) : rawShots;
  const shots = cleanShots.length ? cleanShots : rawShots;
  const lead = shots[spin(index, 1, shots.length)] ?? kitMoves.find(id => id !== signature && (!nonToxicMoon || !PB324_TOXIC_SLUDGE_IDS.includes(id))) ?? kitMoves.find(id => id !== signature);
  // Own-element share: lead, signature, kit picks, body moves for each part it has, then a turn through the rest.
  const parts = relayBodyParts(index);
  const bodyOwn = allOwn.filter(id => parts.some(p => usesPart(pb324Move(id), p)) && pb324Move(id).power > 0);
  const preferredOwn = nonToxicMoon ? [...allOwn.filter(id => !PB324_TOXIC_SLUDGE_IDS.includes(id)), ...allOwn.filter(id => PB324_TOXIC_SLUDGE_IDS.includes(id))] : allOwn;
  const rest = preferredOwn.filter(id => !bodyOwn.includes(id));
  const turned = rest.map((_, k) => rest[(spin(index, 3, rest.length) + k * 7) % rest.length]);
  const cleanKitMoves = nonToxicMoon ? kitMoves.filter(id => !PB324_TOXIC_SLUDGE_IDS.includes(id)) : kitMoves;
  const learn = [...new Set([lead, ...(signatureOwn ? [signature] : []), ...cleanKitMoves, ...bodyOwn.slice(0, 3), ...turned, ...preferredOwn])]
    .slice(0, Math.max(RELAY_LEARNSET_SIZE, kitMoves.length + 2));
  // Equipped: lead shot, signature, then second element / coverage (own element when the signature is not).
  const offThird = second[0] ?? cover.find(id => id !== signature && id !== lead);
  const ownNext = () => learn.find(id => !moves.includes(id) && pb324Move(id).power > 0) ?? learn.find(id => !moves.includes(id));
  const moves = [lead];
  moves.push(signature ?? ownNext());
  moves.push(signature && !signatureOwn ? ownNext() : offThird ?? ownNext());
  // No two roster partners of one element start with the same three: a repeat swaps its third, then its lead shot, then both.
  const setKey = list => list.slice(0, 3).slice().sort().join();
  if (taken?.has(setKey(moves))) {
    const own = id => drawn(pb324Move(id)) === element;
    const thirds = [...second, ...cover, ...learn, ...allOwn].filter(id => !moves.slice(0, 2).includes(id) && pb324Move(id).power > 0
      && (signatureOwn || !signature || own(id)));
    const third = thirds.find(id => !taken.has(setKey([moves[0], moves[1], id])));
    if (third) moves[2] = third;
    else {
      const leadSwap = shots.find(id => id !== moves[0] && id !== moves[1] && id !== moves[2] && !taken.has(setKey([id, moves[1], moves[2]])));
      if (leadSwap) moves[0] = leadSwap;
      else {
        outer: for (const l of [...shots, ...allOwn.filter(id => pb324Move(id).power > 0)]) {
          if (l === moves[1]) continue;
          for (const th of thirds) {
            if (th === l || th === moves[1]) continue;
            if (!taken.has(setKey([l, moves[1], th]))) { moves[0] = l; moves[2] = th; break outer; }
          }
        }
      }
    }
  }
  taken?.add(setKey(moves));
  const secondPart = relaySecondPartMove(index, element, signature, moves);
  if (secondPart && kitMoves.length > 3) moves.push(secondPart);
  for (const id of [...kitMoves, ...learn]) if (moves.length < kitMoves.length && !moves.includes(id)) moves.push(id);
  const extra = [...(signatureOwn || !signature ? [] : [signature]), ...(secondPart ? [secondPart] : []), ...second, ...cover];
  // The other Guardian Boost user is a burst-only form without this move in its starting kit.
  if (index === 77 && element === 'SUN') extra.push('pb-211');
  return Object.freeze({ element, second: relaySecondElement(index, element), cover: Object.freeze(cover), signature, secondPart,
    moves: Object.freeze(moves.filter(Boolean)), ultimate: kit.ultimate,
    pool: Object.freeze([...new Set([...learn, ...extra])]), own: 0 });
}

// The roster's learnsets, built once in roster order with each partner's own element so the no-repeat rule above
// gives every call the same answer (a kit asked for another element is built on its own).
/** 太陽獅神, 半機神, 青火騎, 時鐘神, 大火人: a sword in the hand in the Dex picture; the move shows that sword (dataArenaOwnSwords.js).
 *  審判神, 黃金鷹: a sword in battle only; the move shows the golden one. */
export const SACRED_SWORD = 'pb-239', SWORD_BEARERS = Object.freeze([220, 138, 186, 198, 113, 162, 193]);
/** The kit with every move its look does not allow exchanged, and the moves its look calls for added (dataArenaMoveLooks.js). */
function suitLook(index, kit) {
  const suits = (m) => moveSuitsLook(index, m.id, drawn(m) === kit.element), swaps = new Map();
  const taught = movesTaughtByLook(index).filter(id => pb324FitsBody(index, id));
  const poison = kit.second === 'POISON' || TOXIC_MOON_SPECIES.has(index);
  for (const id of kit.pool.concat(kit.moves)) {
    const gone = pb324Move(id);
    if (swaps.has(id) || !gone || suits(gone)) continue;
    const held = new Set([...kit.pool, ...kit.moves, ...taught, ...swaps.values()]);
    const free = PB324_MOVES.filter(m => !m.ultimate && drawn(m) === drawn(gone) && Boolean(m.powerSkill) === Boolean(gone.powerSkill)
      && (m.power > 0) === (gone.power > 0) && !held.has(m.id) && suits(m) && pb324FitsBody(index, m.id)
      && (poison || !PB324_POISON_MOVES.includes(m.id) && !PB324_TOXIC_SLUDGE_IDS.includes(m.id)));
    const alike = free.filter(m => m.type === gone.type), shots = SHOT_TYPES.includes(gone.type) ? free.filter(m => SHOT_TYPES.includes(m.type)) : [];
    const list = alike.length ? alike : shots.length ? shots : free;
    swaps.set(id, list.length ? list[spin(index, Number(id.slice(3)), list.length)].id : null);
  }
  if (!swaps.size && !taught.length) return kit;
  const settle = (ids) => [...new Set(ids.map(id => swaps.has(id) ? swaps.get(id) : id).filter(Boolean))];
  const pool = [...new Set([...settle(kit.pool), ...taught])], moves = settle(kit.moves);
  for (const id of pool) if (moves.length < kit.moves.length && !moves.includes(id) && pb324Move(id).power > 0 && drawn(pb324Move(id)) === kit.element) moves.push(id);
  const fighter = FIGHTING_SETS[index];
  if (fighter) moves.splice(0, moves.length, ...[...new Set([...fighter.start, ...moves])].slice(0, kit.moves.length));
  // Its own move takes the place of the move of another element it carried, so that it never carries two.
  const worn = moveWornByLook(index);
  if (worn && !moves.includes(worn)) {
    const away = moves.findIndex(id => drawn(pb324Move(id)) !== kit.element);
    moves[away >= 0 ? away : moves.length - 1] = worn;
  }
  return Object.freeze({ ...kit, cover: Object.freeze(settle(kit.cover ?? [])), signature: swaps.has(kit.signature) || (fighter || worn) && !moves.slice(0, 3).includes(kit.signature) ? null : kit.signature,
    secondPart: swaps.has(kit.secondPart) ? null : kit.secondPart, swapped: Object.freeze([...swaps.values(), (fighter || worn) && kit.signature].filter(Boolean)), moves: Object.freeze(moves), pool: Object.freeze(pool) });
}
/** The move a partner is known by, which a suggested kit keeps: its sword, its song, its coins; else null. */
export function relayKnownMove(speciesIndex) {
  return SWORD_BEARERS.includes(Number(speciesIndex)) ? SACRED_SWORD : moveWornByLook(speciesIndex);
}
let rosterLearnsets = null;
function ROSTER_LEARNSETS() {
  if (rosterLearnsets) return rosterLearnsets;
  const built = new Map(), taken = new Map();
  for (const { speciesIndex } of rosterData.entries) {
    const element = speciesTaxonomy(speciesIndex)?.element;
    if (!element) continue;
    if (!taken.has(element)) taken.set(element, new Set());
    built.set(`${speciesIndex}|${element}`, relayLearnsetKit(speciesIndex, drawPb324Kit(speciesIndex, element), taken.get(element)));
  }
  // Every move of an element stays learnable by somebody: a move no learnset reached (support moves sit at the end of
  // the turn) joins the pool of a partner of that element whose body can do it, turned by move.
  // Reached counts per element: a borrowed copy on another element's partner leaves the move's own element without it.
  const reached = new Set([...built.values()].flatMap(kit => kit.pool.map(id => `${kit.element}|${id}`)));
  for (const move of COVER_SKILLS.concat(PB324_MOVES.filter(m => !m.ultimate && !(m.power > 0)))) {
    if (reached.has(`${drawn(move)}|${move.id}`)) continue;
    const keys = [...built.keys()].filter(key => built.get(key).element === drawn(move) && pb324FitsBody(Number(key.split('|')[0]), move.id));
    if (!keys.length) continue;
    const key = keys[spin(Number(move.id.slice(3)), 11, keys.length)], kit = built.get(key);
    built.set(key, Object.freeze({ ...kit, pool: Object.freeze([...kit.pool, move.id]) }));
    reached.add(`${drawn(move)}|${move.id}`);
  }
  // Each partner also learns RELAY_POWER_MOVES of its element's power moves, dealt in turn so that each has several users.
  const dealt = new Map();
  for (const [key, kit] of built) {
    const options = pb324PowerMoves(key.split('|')[0], kit.element).sort((a, b) => (dealt.get(a) ?? 0) - (dealt.get(b) ?? 0));
    const power = options.slice(0, RELAY_POWER_MOVES);
    for (const id of power) dealt.set(id, (dealt.get(id) ?? 0) + 1);
    built.set(key, settlePb324Kit(key.split('|')[0], { ...kit, pool: Object.freeze([...kit.pool, ...power]) }));
  }
  // What a partner's look rules out gives way to a move of the same element that suits it; what its look calls for joins.
  for (const [key, kit] of built) built.set(key, suitLook(Number(key.split('|')[0]), kit));
  // Every partner that carries a sword knows 聖劍斬 and starts with it (Owner 2026-12-29); most had it already.
  for (const index of SWORD_BEARERS) {
    const key = [...built.keys()].find(k => k.startsWith(`${index}|`)), kit = built.get(key);
    if (!kit || kit.moves.includes(SACRED_SWORD)) continue;
    const moves = [...kit.moves], gone = moves[3];
    moves[3] = SACRED_SWORD;
    built.set(key, Object.freeze({ ...kit, moves: Object.freeze(moves), pool: Object.freeze([...new Set([...kit.pool, gone, SACRED_SWORD])]) }));
  }
  return (rosterLearnsets = built);
}

/**
 * A roster partner's kit (ORIGINAL_MOVES_ARENA_20261126, Owner 2026-11-26:
 * 「原作對應每一隻的招式加回去」): its own original moves first -- the moves the
 * partner owns in the auto battle, same name, icon and look -- then moves of
 * its element from the 324-move pool (Wave 8-B, 2026-11-25) fill the slots
 * left. The ultimate is the partner's own, fighting with its pool ultimate's
 * numbers so balance stays where the pool set it.
 */
export function relaySpeciesKit(speciesIndex, element) {
  const kit = pb324PartnerKit(speciesIndex, element);
  const own = relayOwnMoves(speciesIndex);
  if (own.ultimate && !ownUltimateStandIn.has(own.ultimate)) ownUltimateStandIn.set(own.ultimate, kit.ultimate);
  // Owner 2026-12-01 (「原作的招式能先從3v3移除嗎一般模式有就好」): the 3v3 kits and
  // pools are the pool moves only; the original moves stay in the auto battle.
  if (!RELAY_KITS_INCLUDE_OWN) return ROSTER_LEARNSETS().get(`${Number(speciesIndex)}|${kit.element}`) ?? settlePb324Kit(speciesIndex, relayLearnsetKit(speciesIndex, drawPb324Kit(speciesIndex, element)));
  const moves = [...own.skills.slice(0, 3)];
  for (const id of kit.moves) if (moves.length < 3 && !moves.includes(id)) moves.push(id);
  return Object.freeze({
    element: kit.element,
    moves: Object.freeze(moves),
    ultimate: own.ultimate ?? kit.ultimate,
    pool: Object.freeze([...own.skills, ...kit.pool.filter(id => !own.skills.includes(id))]),
    own: own.skills.length + (own.ultimate ? 1 : 0)
  });
}

export function relayElementMovePool(speciesIndex, element) {
  return pb324PartnerKit(speciesIndex, element).pool;
}
