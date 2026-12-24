// Tamer skill cards in one auto battle (ROADMAP_R4_20261118, OWNER_APPROVED_ADAPTATION; rules in
// contracts/productTamerSkillCards.js). Opt-in like the taxonomy and the burst: with no hand the module does nothing,
// so parity fixtures and replays keep the original rules.
//
// The player throws a card (request); the effect lands on the next battle step, after the native step, where the
// taxonomy's regeneration and the burst already write HP -- never inside AI dispatch. It writes only fields product
// rules already write: HP, TP (metricLimit) and the status code. Damage and critical changes ride the runtime's existing
// scaling chain. A stopped foe is asked for at the session's action gate (holdsAction): written into its cooldown, the stop
// was lost whenever that foe was mid-attack or was hit (CARD_TALENT_BALANCE_20261224). Reward cards change nothing in the fight; the settlement reads them.
import {getSkillCard, skillCardsAllowedAt, skillCardNextFrame, SKILL_CARD_FPS, SKILL_CARD_REWARD_KINDS} from '../contracts/productTamerSkillCards.js';
import {BATTLE_RNG_MODULUS} from './battleRngChannel.js';

const REGEN_EVERY_FRAMES = 2 * SKILL_CARD_FPS;

/**
 * @param {object} options
 * @param {string[]} [options.hand]   card ids, at most 3; empty or missing turns the module off
 * @param {number} [options.team]     the local team index
 * @param {(slot:number)=>number} options.teamOf
 * @param {(slot:number)=>void} [options.clearStatus] the battle's own status clear: a partner held by a status also has
 *   to leave the waiting state, or it stands still for the rest of the match
 */
export function createBattleSkillCards({hand = [], playedIds = [], team = 0, teamOf, clearStatus = null} = {}) {
  const cards = (Array.isArray(hand) ? hand : []).map(getSkillCard).filter(Boolean).slice(0, 3);
  const on = cards.length > 0 && typeof teamOf === 'function';
  const priorPlayed = new Set((Array.isArray(playedIds) ? playedIds : []).filter(id => cards.some(c => c.id === id)));
  const played = new Map([...priorPlayed].map(id => [id, -1])); // id -> frame it landed (-1 = earlier wave)
  const queue = [];
  const effects = []; // {card, until, slot?}
  const holds = []; // {slot, frames, from}: from = the frame the foe first came to choose an action
  let signatureBoost = 0, guts = false;
  const mine = slot => teamOf(slot) === team;
  const alive = c => c && c.currentHp > 0;
  const active = (kind, frame) => effects.filter(e => e.card.kind === kind && e.until > frame);
  let lastFrame = 0;
  const usedThisWave = () => (played.size - priorPlayed.size) + queue.length;
  const remainingCount = () => Math.max(0, cards.length - priorPlayed.size);

  function land(card, frame, slots) {
    let changed = false;
    const locals = slots.map((c, slot) => (c && mine(slot) && alive(c) ? slot : -1)).filter(slot => slot >= 0);
    const foes = slots.map((c, slot) => (c && !mine(slot) && alive(c) ? slot : -1)).filter(slot => slot >= 0);
    const heal = (slot, percent) => { const c = slots[slot]; const before = c.currentHp;
      c.currentHp = Math.min(c.maxHp, c.currentHp + Math.max(1, Math.trunc(c.maxHp * percent / 100))); changed ||= c.currentHp !== before; };
    // the foe with the most HP (ties: the lowest slot): on the one closest to falling the effect died with it
    const target = () => foes.reduce((best, slot) => (best < 0 || slots[slot].currentHp > slots[best].currentHp ? slot : best), -1);
    const hold = slot => holds.push({slot, frames: card.seconds * SKILL_CARD_FPS, from: null});
    switch (card.kind) {
      case 'FOE_TP': for (const slot of foes) { const c = slots[slot]; c.metricLimit = Math.max(0, c.metricLimit - Math.trunc(c.metricBase * card.amount / 100)); } break;
      case 'TEAM_TP': for (const slot of locals) { const c = slots[slot]; c.metricLimit = Math.min(c.metricBase * 2, c.metricLimit + Math.trunc(c.metricBase * card.amount / 100)); } break;
      case 'HEAL_LOWEST': { const slot = locals.reduce((best, s) => (best < 0 || slots[s].currentHp * slots[best].maxHp < slots[best].currentHp * slots[s].maxHp ? s : best), -1);
        if (slot >= 0) heal(slot, card.amount); break; }
      case 'TEAM_HEAL': for (const slot of locals) heal(slot, card.amount); break;
      case 'CLEANSE': for (const slot of locals) { const c = slots[slot]; if (!c.statusCode) continue; if (clearStatus) clearStatus(slot); else c.statusCode = c.statusRemaining = 0; }
        for (const slot of locals) heal(slot, card.amount); break;
      case 'NEXT_SIGNATURE': signatureBoost += card.amount; break;
      case 'GUTS': guts = true; break;
      case 'FOE_DELAY': { const slot = target(); if (slot >= 0) hold(slot); break; }
      case 'FOES_DELAY': for (const slot of foes) hold(slot); break;
      case 'MARK': { const slot = target(); if (slot >= 0) effects.push({card, slot, until: frame + card.seconds * SKILL_CARD_FPS}); break; }
      case 'BURST_GAUGE': break; // the runtime pays it through its burst module (burstGaugePercent)
      default:
        if (card.seconds) effects.push({card, until: frame + card.seconds * SKILL_CARD_FPS, next: frame + REGEN_EVERY_FRAMES});
    }
    return changed;
  }

  return Object.freeze({
    on,
    /** The player throws a card. Refused when it is not in the hand, already played, or not yet allowed. */
    request(id, frame = lastFrame) {
      if (!on) return Object.freeze({ok: false, reason: 'NO_HAND'});
      const card = cards.find(entry => entry.id === id);
      if (!card) return Object.freeze({ok: false, reason: 'NOT_IN_HAND'});
      if (played.has(id) || queue.includes(card)) return Object.freeze({ok: false, reason: 'ALREADY_PLAYED'});
      if (usedThisWave() >= skillCardsAllowedAt(frame, remainingCount())) return Object.freeze({ok: false, reason: 'NOT_READY'});
      queue.push(card);
      return Object.freeze({ok: true, id});
    },
    /** After a native battle step. Returns {changed, landed, burstGaugePercent}; `changed` means HP moved. */
    step(frame, slots) {
      lastFrame = frame;
      if (!on) return {changed: false, landed: [], burstGaugePercent: 0};
      let changed = false, burstGaugePercent = 0;
      const landed = [];
      while (queue.length) {
        const card = queue.shift();
        played.set(card.id, frame);
        landed.push(card.id);
        if (card.kind === 'BURST_GAUGE') burstGaugePercent += card.amount;
        changed = land(card, frame, slots) || changed;
      }
      for (const effect of effects) {
        if (effect.card.kind !== 'REGEN') continue;
        // The battle clock runs on through special scenes, when this step is not called: every heal that came due is paid.
        for (; effect.next <= Math.min(frame, effect.until); effect.next += REGEN_EVERY_FRAMES) slots.forEach((c, slot) => { if (c && mine(slot) && alive(c) && c.currentHp < c.maxHp) {
          c.currentHp = Math.min(c.maxHp, c.currentHp + Math.max(1, Math.trunc(c.maxHp * effect.card.amount / 100))); changed = true; } });
      }
      return {changed, landed, burstGaugePercent};
    },
    /** One resolved hit, after the taxonomy and the burst. */
    scaleDamage({attackerSlot, defenderSlot, damage, signature = false, defenderHp = null}) {
      if (!on || !(damage > 0)) return damage;
      let scaled = damage;
      if (mine(attackerSlot)) {
        const up = active('TEAM_DAMAGE', lastFrame).reduce((sum, e) => sum + e.card.amount, 0)
          + active('MARK', lastFrame).filter(e => e.slot === defenderSlot).reduce((sum, e) => sum + e.card.amount, 0)
          + (signature ? signatureBoost : 0);
        if (signature && signatureBoost) signatureBoost = 0;
        if (up) scaled = scaled * (100 + up) / 100;
      } else {
        const guard = active('GUARD', lastFrame).reduce((sum, e) => sum + e.card.amount, 0);
        if (guard) scaled = scaled * Math.max(0, 100 - guard) / 100;
      }
      scaled = Math.max(1, Math.trunc(scaled));
      // 毅力: the next hit that would knock a local partner out leaves it 1 HP, once.
      if (guts && mine(defenderSlot) && Number.isFinite(defenderHp) && defenderHp > 1 && scaled >= defenderHp) { guts = false; scaled = defenderHp - 1; }
      return scaled;
    },
    critBonus(slot) {
      if (!on || !mine(slot)) return 0;
      // The card counts points of 100; the original roll runs 0..102 (216 is its channel, not its size). Never negative: the resolver takes only a bonus.
      const points = active('TEAM_CRIT', lastFrame).reduce((sum, e) => sum + e.card.amount, 0);
      return Math.round(points * BATTLE_RNG_MODULUS / 100);
    },
    /** Asked each time a partner is about to choose an action. A stop runs from the first time it is asked. */
    holdsAction(slot) {
      let held = false;
      for (const hold of holds) {
        if (hold.slot !== slot) continue;
        hold.from ??= lastFrame;
        held ||= lastFrame - hold.from < hold.frames;
      }
      return held;
    },
    /** For the hand on screen: each card's state and when the next one becomes playable. */
    snapshot(frame = lastFrame) {
      const rem = remainingCount(), waveUsed = usedThisWave(), allowed = skillCardsAllowedAt(frame, rem);
      const totalUsed = played.size + queue.length;
      return Object.freeze({on, frame, nextFrame: waveUsed < rem ? skillCardNextFrame(waveUsed) : null, allowed, used: totalUsed,
        cards: Object.freeze(cards.map(card => Object.freeze({id: card.id, line: card.line, kind: card.kind,
          state: played.has(card.id) || queue.includes(card) ? 'PLAYED' : waveUsed < allowed ? 'READY' : 'WAIT'})))});
    },
    /** Cross-wave carry-over state: restore cards already played in earlier waves of the same run. */
    restorePlayed(ids = []) {
      if (!on || !Array.isArray(ids)) return;
      for (const id of ids) {
        if (cards.some(card => card.id === id) && !played.has(id)) {
          priorPlayed.add(id);
          played.set(id, -1);
        }
      }
    },
    /** Cross-wave carry-over state: exact drawn hand and which cards are already spent (never redrawn or refilled). */
    exportState() {
      return Object.freeze({
        hand: Object.freeze(cards.map(card => card.id)),
        playedIds: Object.freeze([...new Set([...played.keys(), ...queue.map(card => card.id)])])
      });
    },
    /**
     * The reward cards played this battle, for a won settlement: {bitsPercent, syncPercent, crystals, ticketPercent}.
     * A card thrown during the winning blow never lands, and still counts: the hand showed it as played.
     */
    rewards() {
      const thrown = [...new Set([...played.keys(), ...queue.map(card => card.id)])];
      const sum = kind => thrown.map(getSkillCard).filter(card => card?.kind === kind).reduce((total, card) => total + card.amount, 0);
      return Object.freeze({bitsPercent: sum('BITS'), syncPercent: sum('SYNC_EXP'), crystals: sum('CRYSTALS'), ticketPercent: sum('TICKET'),
        played: Object.freeze(thrown)});
    }
  });
}
export {SKILL_CARD_REWARD_KINDS};
