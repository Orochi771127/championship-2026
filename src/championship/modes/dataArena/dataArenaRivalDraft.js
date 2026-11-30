// The rival team of a 3v3 trial match, drafted fresh each match (RELAY_3V3_PB_TRIAL_20261130, trial rules only).
//
// Owner 2026-11-30: 「能不能讓每場對方 AI 隨機配隊伍，跟招式，或是你可以研究有沒有什麼流派的打法可以有策略的那種組隊」.
// The reference's practice bot brings a different team each match (its team is chosen on its server, not readable).
// Ours: each match draws one style (流派); the style scores every roster species and every move in that species' own
// move pool (the same pool a player's partner picks from) with 0..1 considerations, and picks by weighted chance
// (utility scoring with softmax), so a style has a clear plan but no two drafts are the same.
//
//   RUSH     速攻突擊  fast, hard-hitting species; dashes, claws and slams; attacks a little sooner
//   KITE     遠程消耗  high-wisdom species; the longest-reaching shots and beams; keeps its distance
//   COUNTER  屬性反制  species whose element beats the player's team (the teams are shown before a match)
//   STATUS   狀態干擾  burn, slow and root moves, then damage
//   TANK     鐵壁持久  high HP and defence; a self-buff or recovery move, then solid damage; attacks a little later
//   MIXED    隨機混搭  anything from the band, any moves
//
// Strength follows the player's team: the rivals come from the stage of the player's three on every difficulty (the AI
// player is matched at the player's level; difficulty is its skill), so a team of 成長期 does not meet three 究極體. Pure: numbers in,
// numbers out; the caller passes a seeded random.
import { RELAY_ROSTER } from './dataArenaRelayRoster.js';
import { RELAY_LOADOUTS, relayMove } from './dataArenaRelay.js';
import { relaySpeciesStats } from './dataArenaSpeciesStats.js';
import { speciesTaxonomyForId, elementMatchup } from '../../contracts/speciesTaxonomy.js';
import { chainStarterTag, chainLinkTag } from './dataArenaChain.js';

const MELEE = new Set(['MULTI_DASH', 'FLURRY_COMBO', 'GRAB_SLAM', 'LEAP_SLAM', 'GUARD_BREAK_SLAM', 'SHADOW_BACKSTAB', 'BURROW_AMBUSH']);
const SUPPORT = new Set(['SELF_BUFF', 'RECOVERY_SUPPORT', 'PROTECT_COUNTER']);
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const mechanicOf = (m) => String(m?.mechanic ?? '').split(':').at(-1);
const reachOf = (m) => Math.max(Number(m?.range) || 0, Number(m?.distance) || 0);
const damaging = (m) => (m?.damage ?? 0) > 0;
const isMelee = (m) => m?.type === 'LUNGE' || m?.type === 'BLINK' || MELEE.has(mechanicOf(m));
const elementOf = (speciesId) => speciesTaxonomyForId(speciesId)?.element ?? null;

/** Each style: who it wants (0..1), which moves (0..1), and how its AI leans. */
export const RIVAL_STYLES = Object.freeze([
  { id: 'RUSH', zh: '速攻突擊', en: 'Rush', ai: { wait: 0.85 },
    team: (s) => clamp01((s.atk - 0.6) / 1.1) * 0.6 + clamp01((s.spd - 0.85) / 0.3) * 0.4,
    move: (m) => damaging(m) ? (isMelee(m) ? 0.7 : 0.15) + clamp01(m.damage / 45) * 0.3 : 0 },
  { id: 'KITE', zh: '遠程消耗', en: 'Ranged', ai: { wait: 1, kite: true },
    team: (s) => clamp01((s.wis - 0.6) / 1.1),
    move: (m) => damaging(m) && !isMelee(m) ? clamp01(reachOf(m) / 700) * 0.75 + clamp01(m.damage / 45) * 0.25 : 0 },
  { id: 'COUNTER', zh: '屬性反制', en: 'Counter', ai: { wait: 1 },
    team: (s, speciesId, ctx) => ctx.counter(speciesId),
    move: (m) => damaging(m) ? 0.3 + clamp01(m.damage / 45) * 0.7 : 0 },
  { id: 'STATUS', zh: '狀態干擾', en: 'Status', ai: { wait: 1 },
    team: (s) => clamp01((s.wis - 0.6) / 1.1) * 0.5 + 0.25,
    move: (m) => damaging(m) ? (['IGNITE', 'SLOW', 'ROOT'].includes(m.effect) ? 0.85 : 0.2) + clamp01(m.damage / 45) * 0.15 : 0 },
  { id: 'TANK', zh: '鐵壁持久', en: 'Tank', ai: { wait: 1.1 },
    team: (s) => clamp01((s.hp - 0.75) / 0.7) * 0.5 + clamp01((s.def - 0.6) / 1.1) * 0.5,
    move: (m) => SUPPORT.has(mechanicOf(m)) ? 0.8 : damaging(m) ? 0.3 + clamp01(m.damage / 45) * 0.4 : 0 },
  { id: 'MIXED', zh: '隨機混搭', en: 'Mixed', ai: { wait: 1 },
    team: () => 0.5, move: (m) => damaging(m) ? 0.5 : 0.25 }
]);
const STYLE_BY_ID = new Map(RIVAL_STYLES.map((s) => [s.id, s]));
// How often each style comes up, by difficulty (easy leans on mixed teams, hard on plans and counters).
const STYLE_ODDS = Object.freeze({
  easy: { MIXED: 4, RUSH: 1, KITE: 1, STATUS: 1, TANK: 1, COUNTER: 0 },
  normal: { MIXED: 1, RUSH: 2, KITE: 2, STATUS: 2, TANK: 2, COUNTER: 1 },
  hard: { MIXED: 0, RUSH: 2, KITE: 2, STATUS: 1, TANK: 1, COUNTER: 3 }
});

/** Weighted pick: weight = e^(score x sharpness), so higher scores win more often but not always. */
function softPick(items, scoreOf, random, sharpness = 6) {
  const weights = items.map((it) => Math.exp(scoreOf(it) * sharpness));
  const total = weights.reduce((a, b) => a + b, 0);
  let roll = random() * total;
  for (let i = 0; i < items.length; i++) { roll -= weights[i]; if (roll <= 0) return items[i]; }
  return items.at(-1);
}
function pickStyle(difficulty, random) {
  const odds = STYLE_ODDS[difficulty] ?? STYLE_ODDS.normal;
  const ids = Object.keys(odds).filter((id) => odds[id] > 0);
  const total = ids.reduce((a, id) => a + odds[id], 0);
  let roll = random() * total;
  for (const id of ids) { roll -= odds[id]; if (roll <= 0) return STYLE_BY_ID.get(id); }
  return STYLE_BY_ID.get(ids.at(-1));
}

/** `count` moves (the trial's four) from the species' own pool for the style; at least two of them do damage. */
export function draftRivalMoves(rosterId, style, random, count = 4) {
  const pool = (RELAY_LOADOUTS[rosterId] ?? []).map((id) => ({ id, m: relayMove(id, false) })).filter((x) => x.m);
  const chosen = [];
  const left = [...pool];
  while (chosen.length < count && left.length) {
    const stillNeeded = Math.max(0, 2 - chosen.filter((x) => damaging(x.m)).length);
    const needDamage = stillNeeded >= count - chosen.length;
    const options = needDamage ? left.filter((x) => damaging(x.m)) : left;
    if (!options.length) break;
    // A move that chains with one already chosen (either way) is worth more: kits come out able to combo.
    const chains = (x) => chosen.some((c) => chainLinkTag(chainStarterTag(c.id), x.id) || chainLinkTag(chainStarterTag(x.id), c.id));
    const pick = softPick(options, (x) => style.move(x.m) + (chains(x) ? 0.3 : 0), random);
    chosen.push(pick); left.splice(left.indexOf(pick), 1);
    // One support move is enough for any style.
    if (SUPPORT.has(mechanicOf(pick.m))) for (let i = left.length - 1; i >= 0; i--) if (SUPPORT.has(mechanicOf(left[i].m))) left.splice(i, 1);
  }
  return chosen.map((x) => x.id);
}

// The AI player's name: an epithet and a given name, the same pair in Chinese and English.
const EPITHETS = Object.freeze([['疾風的', 'Gale '], ['鐵壁的', 'Ironwall '], ['夜行的', 'Nightwalk '], ['烈焰的', 'Blaze '], ['霜月的', 'Frostmoon '],
  ['雷鳴的', 'Thunder '], ['深海的', 'Deepsea '], ['流星的', 'Meteor '], ['荒野的', 'Wildland '], ['星塵的', 'Stardust ']]);
const GIVEN = Object.freeze([['阿翔', 'Sho'], ['小葵', 'Aoi'], ['凱', 'Kai'], ['美羽', 'Miu'], ['大河', 'Taiga'], ['琉璃', 'Ruri'], ['蓮', 'Ren'],
  ['小町', 'Komachi'], ['迅', 'Jin'], ['雪奈', 'Yukina'], ['剛', 'Go'], ['星', 'Sei']]);
export function draftPersona(random) {
  const [ez, ee] = EPITHETS[Math.floor(random() * EPITHETS.length)], [gz, ge] = GIVEN[Math.floor(random() * GIVEN.length)];
  return Object.freeze({ zh: `${ez}${gz}`, en: `${ee}${ge}` });
}

/**
 * The rival team for one match. `playerTeam` is the player's three partners (roster entries, as shown before the
 * match). Returns { style, persona: { zh, en }, stages: [3 stages], band: [lo, hi], rivals: [definition x3] } in the shape
 * createRival reads.
 */
export function draftRivalTeam({ random, difficulty = 'normal', playerTeam = [], styleId = null } = {}) {
  if (typeof random !== 'function') throw new TypeError('RIVAL_DRAFT_RANDOM');
  const style = (styleId && STYLE_BY_ID.get(styleId)) || pickStyle(difficulty, random);
  // The AI player's own team (Owner 2026-11-30: 「隨機創造出一個 AI 角色玩家，帶著他隨機配出來的角色跟進化型態」): each
  // of its three stands at a stage of its own. It starts from the player's three stages, then one random member goes a
  // stage up and another a stage down (a team of mixed stages, the same total), and difficulty shifts the total: easy one
  // stage lower, hard one higher. Stages stay between 成長期 and 究極體.
  const gens = playerTeam.map((p) => p?.generationIndex).filter(Number.isFinite).sort((a, b) => a - b);
  const g = gens.length ? gens[gens.length >> 1] : 3;
  const stages = [0, 1, 2].map((i) => gens[i] ?? g);
  if (random() < 0.6) {
    const up = Math.floor(random() * 3), down = (up + 1 + Math.floor(random() * 2)) % 3;
    if (stages[up] < 6 && stages[down] > 3) { stages[up]++; stages[down]--; } // only when both can move: the total stays
  }
  const shift = difficulty === 'easy' ? -1 : difficulty === 'hard' ? 1 : 0;
  if (shift) stages[Math.floor(random() * 3)] += shift;
  for (let i = 0; i < 3; i++) stages[i] = Math.max(3, Math.min(6, stages[i]));
  const band = [Math.min(...stages), Math.max(...stages)];
  const usableAt = (stage) => RELAY_ROSTER.filter((p) => p.generationIndex === stage && (RELAY_LOADOUTS[p.id]?.length ?? 0) >= 3);
  let candidates = RELAY_ROSTER.filter((p) => (RELAY_LOADOUTS[p.id]?.length ?? 0) >= 3);
  const playerElements = playerTeam.map((p) => elementOf(p?.speciesId)).filter(Boolean);
  const ctx = {
    // Share of the player's team this element beats, minus the share that beats it, mapped to 0..1.
    counter: (speciesId) => {
      const m = elementMatchup(elementOf(speciesId));
      if (!m || !playerElements.length) return 0.3;
      const beats = playerElements.filter((e) => e === m.beats).length, beaten = playerElements.filter((e) => e === m.beatenBy).length;
      return clamp01(0.4 + (beats - beaten) / playerElements.length * 0.6);
    }
  };
  const picked = [];
  for (let slot = 0; slot < 3 && candidates.length; slot++) {
    const atStage = usableAt(stages[slot]);
    const base = atStage.length >= 3 ? atStage : candidates;
    const pool = base.filter((p) => !picked.includes(p) && !playerTeam.some((q) => q?.speciesId === p.speciesId));
    const usable = pool.length ? pool : base.filter((p) => !picked.includes(p));
    // Variety: a second fighter of an element already in the team counts a little less (not for a counter plan).
    const scoreOf = (p) => style.team(relaySpeciesStats(p.speciesId), p.speciesId, ctx)
      - (style.id !== 'COUNTER' && picked.some((q) => elementOf(q.speciesId) === elementOf(p.speciesId)) ? 0.25 : 0);
    picked.push(softPick(usable, scoreOf, random));
  }
  const rivals = picked.map((p, i) => Object.freeze({
    id: p.id, speciesId: p.speciesId, kit: 'draft', moves: Object.freeze(draftRivalMoves(p.id, style, random)),
    hp: 720, speed: p.speed, radius: 26, preferredRange: style.ai.kite ? 420 : 340, canSwim: p.canSwim === true, champion: i === 2,
    style: style.ai
  }));
  const persona = draftPersona(random);
  return Object.freeze({ style: Object.freeze({ id: style.id, zh: style.zh, en: style.en, ai: style.ai }), band, stages: Object.freeze(stages),
    persona, rivals: Object.freeze(rivals) });
}
