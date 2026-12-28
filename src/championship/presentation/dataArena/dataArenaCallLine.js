/** The words of a 3v3 fight, one line per side beside the clock (Owner 2026-12-29: words over the heads covered the fight and
 *  asked to be read while it went on). What the picture already shows has no word at all; what changes the next step has one. */
const QUIET_KEYS = Object.freeze(["relay.switched", "relay.tagShockwave", "relay.ko", "fct.dodge", "fct.blocked", "fct.axelMiss", "fct.wallSlam",
  "fct.wallSlamRival", "fct.shockwave", "fct.leapSlam", "fct.grabSlam", "fct.tkSlam", "fct.backstab", "fct.decoy", "fct.hazardClear", "fct.toxicSpikes",
  "react.ICE_TORNADO", "react.FIRE_TORNADO", "react.STEAM_TORNADO", "react.STORM_TORNADO", "react.MOON_TORNADO", "react.ECLIPSE_BURST", "react.WALL_SHATTER",
  "react.WOOD_BURN", "react.ICE_MELT_STEAM", "react.CONDUCT", "react.QUENCH_BLAST", "react.ROOT_CRACK", "react.POISON_IGNITE", "react.POISON_SPREAD",
  "react.TOXIC_FROST", "react.WATER_FREEZE", "react.WATER_ELECTRIFY", "react.STEAM_CLOUD", "react.MUD_BOG", "react.ICE_MELT", "react.FIRE_FAN",
  "react.WILDFIRE_IGNITE", "react.OVERGROW", "react.VINE_SHRED", "react.MELT", "react.SHATTER_CRIT", "react.STEAM", "react.TOXIC_BLAST",
  "react.FLASH_FREEZE", "react.ELECTRO_CHARGE", "react.WAKE_SLAP"]);
// Strong or weak against the foe is worth knowing once in a while, not on every blow.
const SELDOM_KEYS = Object.freeze(["fct.effective.rival", "fct.resisted.rival", "fct.effective.player", "fct.resisted.player"]);
const WEIGHT = Object.freeze({ crit: 3, warn: 2, statDown: 2, debuff: 2 });
export const CALL_LINE = Object.freeze({ shown: 1.3, least: 0.45, seldom: 8 });

export function createCallLine(translate) {
  const quiet = new Set(QUIET_KEYS.map(key => translate(key))).add("Miss");
  const seldom = new Set(SELDOM_KEYS.map(key => translate(key)));
  const sides = { player: null, rival: null }, next = { player: null, rival: null }, told = new Map();
  let id = 0;
  const show = (side, word, now) => { sides[side] = { ...word, id: ++id, at: now }; next[side] = null; };
  return {
    /** One line a side: a weightier word takes the place at once, another one waits until the first could be read. */
    say(side, message, tone, now) {
      if (!message || quiet.has(message)) return;
      if (seldom.has(message)) {
        const key = `${side}|${message}`;
        if (now - (told.get(key) ?? -Infinity) < CALL_LINE.seldom) return;
        told.set(key, now);
      }
      const word = { message, tone, weight: WEIGHT[tone] ?? 1 }, old = sides[side];
      if (old?.message === message && now - old.at < CALL_LINE.shown) { old.at = now; return; }
      if (!old || now - old.at >= CALL_LINE.least || word.weight > old.weight) show(side, word, now);
      else if (!next[side] || word.weight >= next[side].weight) next[side] = word;
    },
    /** The word a side shows now, or null. */
    read(side, now) {
      if (next[side] && now - sides[side].at >= CALL_LINE.least) show(side, next[side], now);
      if (sides[side] && now - sides[side].at >= CALL_LINE.shown) sides[side] = null;
      return sides[side];
    },
  };
}
