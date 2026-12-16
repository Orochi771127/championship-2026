// What the save keeps for the Data Arena and the evolution pins, so both follow the player's account
// (Owner 2026-12-17: 「把整個連線都做好」, 3v3 included).
//
// Until now the arena's records lived under their own device key and the pinned evolution under another, so a
// player who signed in on a second device kept the partners but lost the 3v3 rank, the chosen moves and the team.
// `progression.arenaRecord` is the part that is the player's: rank, wins, moves, team. What belongs to the device
// (screen shake, quality, touch layout) stays under the device key (app/arenaRecordPort.js).
//
// Pure rules. The shape is checked here without loading the arena; modes/dataArena/dataArenaSave.js still checks
// every id against its own roster when the arena opens.

/** Chosen move sets kept in the save: the most recently changed ones. A partner without one opens with its own moves. */
export const ARENA_RECORD_LOADOUTS = 32;
const MODES = Object.freeze(["TOURNAMENT", "HARBOR", "RELAY", "SURVIVAL"]);
const ID = /^[\w:.-]{1,48}$/;
const plain = value => Boolean(value) && typeof value === "object" && !Array.isArray(value);
const count = value => (Number.isSafeInteger(value) && value > 0 ? Math.min(value, 1e9) : 0);
const id = value => (typeof value === "string" && ID.test(value) ? value : null);

/** A well-formed record whatever was stored; null when nothing was played or chosen yet. */
export function normalizeArenaRecord(value) {
  if (!plain(value) || value.schemaVersion !== 1 || value.kind !== "DATA_ARENA_RECORDS") return null;
  const modes = {};
  for (const mode of MODES) {
    const entry = plain(value.modes) ? value.modes[mode] : null;
    if (!plain(entry) || !count(entry.runs)) continue;
    modes[mode] = { runs: count(entry.runs), wins: Math.min(count(entry.wins), count(entry.runs)), bestScore: count(entry.bestScore), bestRound: Math.min(count(entry.bestRound), 9) };
  }
  const relayLoadouts = {};
  if (plain(value.relayLoadouts)) {
    const chosen = Object.entries(value.relayLoadouts).filter(([key, moves]) => id(key) && Array.isArray(moves) && moves.length && moves.length <= 8 && moves.every(id));
    for (const [key, moves] of chosen.slice(-ARENA_RECORD_LOADOUTS)) relayLoadouts[key] = [...moves];
  }
  const rank = plain(value.rank) ? value.rank : {}, rp = count(rank.rp), streak = count(rank.streak), best = value.bestVictorySeconds;
  const out = {
    schemaVersion: 1, kind: "DATA_ARENA_RECORDS",
    runs: count(value.runs), wins: Math.min(count(value.wins), count(value.runs)), bestScore: count(value.bestScore),
    bestVictorySeconds: Number.isFinite(best) && best > 0 && best < 3600 ? Math.round(best * 1000) / 1000 : null,
    lastPartnerId: id(value.lastPartnerId), lastMode: MODES.includes(value.lastMode) ? value.lastMode : null, modes,
    relayLoadouts, relayLoadoutsRev: count(value.relayLoadoutsRev),
    relayReserveId: id(value.relayReserveId), relayThirdId: id(value.relayThirdId), relayArenaId: id(value.relayArenaId),
    rank: { rp, peakRp: Math.max(rp, count(rank.peakRp)), streak, bestStreak: Math.max(streak, count(rank.bestStreak)) },
    briefingSeen: value.briefingSeen === true
  };
  const untouched = !out.runs && !Object.keys(relayLoadouts).length && !out.relayReserveId && !out.relayThirdId && !out.rank.peakRp && !out.briefingSeen;
  return untouched ? null : out;
}

/** { instanceId: { speciesIndex, branchIndex } }: the evolution a player set as a partner's goal; null when there is none. */
export function normalizeEvolutionPins(value, held = null) {
  if (!plain(value)) return null;
  const pins = {}, keep = held ? new Set(held) : null;
  for (const [key, pin] of Object.entries(value)) {
    if (key.length > 96 || !plain(pin) || (keep && !keep.has(key))) continue;
    const { speciesIndex, branchIndex } = pin;
    if (Number.isInteger(speciesIndex) && speciesIndex >= 0 && speciesIndex < 1024 && Number.isInteger(branchIndex) && branchIndex >= 0 && branchIndex < 64) pins[key] = { speciesIndex, branchIndex };
  }
  return Object.keys(pins).length ? pins : null;
}

export function pinnedEvolutionBranch(pins, instanceId, speciesIndex) {
  const pin = plain(pins) && typeof instanceId === "string" && Object.hasOwn(pins, instanceId) ? pins[instanceId] : null;
  return pin && pin.speciesIndex === speciesIndex && Number.isInteger(pin.branchIndex) ? pin.branchIndex : null;
}

/** Press again to take the goal away. */
export function toggleEvolutionPin(pins, instanceId, speciesIndex, branchIndex) {
  const next = { ...(normalizeEvolutionPins(pins) ?? {}) };
  if (pinnedEvolutionBranch(next, instanceId, speciesIndex) === branchIndex) delete next[instanceId];
  else next[instanceId] = { speciesIndex, branchIndex };
  return normalizeEvolutionPins(next);
}
