// World map: the 16 entrants of a trip (WORLD_SIXTEEN_20261218).
//
// Owner 2026-12-18: the world map is a 16-entrant mode. Seats no real player takes are played by the
// game, and nothing on screen tells the two apart: an entrant has a name as a player would type it
// (never translated, like any player's name), one of the 16 walkers, and a seat. Only the record's
// `ai` flag says who plays it; it stays in the rules' data (for the trip's settlement and, later,
// the server) and is never drawn.
//
// Pure: no DOM, no Pixi, no clock. One seeded generator in, the same roster out.

import { WORLD_TAMER_COUNT } from './worldTamerArt.js';
import { WORLD_ENTRANT_NAMES as NAMES } from '../text/worldEntrantNames.js';

export const WORLD_ENTRANT_COUNT = 16;

// Which kind of name an entrant has, by where the player is: most share the player's language.
const MIX = Object.freeze({
  zh: Object.freeze([[6, 'han'], [3, 'latin'], [1, 'kana']]),
  ja: Object.freeze([[6, 'kana'], [3, 'latin'], [1, 'han']]),
  other: Object.freeze([[7, 'latin'], [2, 'han'], [1, 'kana']])
});
const homeOf = locale => (String(locale ?? '').startsWith('zh') ? 'zh' : locale === 'ja' ? 'ja' : 'other');

/**
 * The other entrants of a trip: `count` of them, seats 1..count (the player is seat 0).
 * taken: the player's own name and look, which no other entrant repeats; a shared trip: `names` and `looks` of
 * every person on it.
 * Returns [{ seat, name, look, ai }].
 */
export function rollWorldEntrants(random, { count = WORLD_ENTRANT_COUNT - 1, locale = 'zh-Hant', taken = {} } = {}) {
  const pools = { han: random.shuffle([...NAMES.han]), kana: random.shuffle([...NAMES.kana]), latin: random.shuffle([...NAMES.latin]) };
  const used = new Set([taken.name, ...(taken.names ?? [])].filter(Boolean).map(name => String(name).trim().toLowerCase()));
  const takenLooks = new Set([taken.look, ...(taken.looks ?? [])]);
  const looks = random.shuffle([...Array(WORLD_TAMER_COUNT).keys()].filter(look => !takenLooks.has(look)));
  const mix = MIX[homeOf(locale)], entrants = [];
  for (let seat = 1; seat <= count; seat++) {
    let name = null;
    for (let tries = 0; tries < 8 && !name; tries++) {
      const pool = pools[random.weighted(mix)] ?? pools.latin;
      const next = pool.pop();
      if (next && !used.has(next.toLowerCase())) name = next;
    }
    name ??= [...pools.latin, ...pools.han, ...pools.kana].find(entry => !used.has(entry.toLowerCase())) ?? `P${seat}`;
    used.add(name.toLowerCase());
    entrants.push({ seat, name, look: looks[(seat - 1) % looks.length], ai: true });
  }
  return entrants;
}

/** How many entrants are still on the trip: the player (while standing) and every team not out or gone home. */
export function worldEntrantsLeft(rivals, playerIn = true) {
  let left = playerIn ? 1 : 0;
  for (const record of rivals ?? []) if (record.status === 'ACTIVE') left++;
  return left;
}

/** The trip's seats for its record: how many were played by people and how many by the game. Never drawn. */
export function worldSeatCount(rivals) {
  const ai = (rivals ?? []).filter(record => record.ai !== false).length;
  return { seats: (rivals?.length ?? 0) + 1, people: (rivals?.length ?? 0) + 1 - ai, ai };
}
