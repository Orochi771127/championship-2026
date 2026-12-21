// Data Arena -- the mode's own local records, isolated from the game's economy.
//
// Schema `dataArena.v1`, read and written as text through the port the host hands
// in. In the game that port keeps the player's part in the save, so it follows the
// account, and the screen settings on the device (app/arenaRecordPort.js). Nothing
// stored here feeds the Championship economy: arena results are records (best score,
// wins), not currency or items, so replaying the arena cannot farm progress.

import { DATA_ARENA_PARTNERS, DATA_ARENA_VERSION } from "./dataArenaConfig.js";

import { RELAY_ROSTER } from './dataArenaRelayRoster.js';
import { RELAY_MAP_IDS } from './dataArenaRelayMaps.js';
import { relayKit, RELAY_TRIAL_KIT_SIZE } from './dataArenaRelay.js';

export const DATA_ARENA_RECORD_SCHEMA = DATA_ARENA_VERSION;
export const DATA_ARENA_TOUCH_LAYOUTS = Object.freeze(["standard", "compact", "wide", "leftHand"]);
export const DATA_ARENA_RANKS = Object.freeze([
  Object.freeze({ id: "BRONZE", minRp: 0, aiDifficulty: "easy", badge: "rank-bronze" }),
  Object.freeze({ id: "SILVER", minRp: 150, aiDifficulty: "normal", badge: "rank-silver" }),
  Object.freeze({ id: "GOLD", minRp: 350, aiDifficulty: "normal", badge: "rank-gold" }),
  Object.freeze({ id: "PLATINUM", minRp: 650, aiDifficulty: "hard", badge: "rank-platinum" }),
  Object.freeze({ id: "MASTER", minRp: 1050, aiDifficulty: "hard", badge: "rank-master" }),
  Object.freeze({ id: "CHAMPION", minRp: 1600, aiDifficulty: "hard", badge: "rank-champion" })
]);
export function pbRankForPoints(rp = 0) {
  const pts = Number.isFinite(rp) ? Math.max(0, Math.floor(rp)) : 0;
  let current = DATA_ARENA_RANKS[0];
  for (const tier of DATA_ARENA_RANKS) {
    if (pts >= tier.minRp) current = tier;
  }
  const idx = DATA_ARENA_RANKS.indexOf(current);
  const next = DATA_ARENA_RANKS[idx + 1] ?? null;
  return Object.freeze({ ...current, rp: pts, index: idx, nextMinRp: next ? next.minRp : null });
}
export function applyPbRankMatch(prev = {}, { won = false, fainted = 0 } = {}) {
  const rp0 = count(prev?.rp ?? 0);
  const peak0 = Math.max(rp0, count(prev?.peakRp ?? 0));
  const streak0 = count(prev?.streak ?? 0);
  const bestStreak0 = Math.max(streak0, count(prev?.bestStreak ?? 0));
  const before = pbRankForPoints(rp0);
  let rp = rp0, streak = streak0;
  if (won) {
    streak = streak0 + 1;
    const winGain = 35 + Math.min(streak, 5) * 8 + (fainted === 0 ? 12 : 0);
    rp = count(rp0 + winGain);
  } else {
    streak = 0;
    const floor = before.index <= 0 ? 0 : before.minRp;
    rp = Math.max(floor, rp0 - 15);
  }
  const after = pbRankForPoints(rp);
  return {
    next: { rp, peakRp: Math.max(peak0, rp), streak, bestStreak: Math.max(bestStreak0, streak) },
    before, after, rpDelta: rp - rp0, promoted: after.index > before.index
  };
}
const QUALITY = new Set(["auto", "high", "low"]);
const TOUCH_LAYOUTS = new Set(DATA_ARENA_TOUCH_LAYOUTS);
const MODES = ["TOURNAMENT", "HARBOR", "RELAY", "SURVIVAL"];
/** Kit-pool revision of saved relay loadouts: 2 = own original moves first (2026-11-26). */
const RELAY_LOADOUTS_REV = 2;
const PARTNER_IDS = new Set(RELAY_ROSTER.map((partner) => partner.id));
const count = (value) => (Number.isSafeInteger(value) && value >= 0 ? Math.min(value, 1e9) : 0);

export function defaultDataArenaRecords() {
  return {
    schemaVersion: 1, kind: "DATA_ARENA_RECORDS", runs: 0, wins: 0, bestScore: 0, bestVictorySeconds: null,
    lastPartnerId: DATA_ARENA_PARTNERS[0].id, lastMode: "RELAY", relayLoadouts: {}, relayLoadoutsRev: RELAY_LOADOUTS_REV, relayReserveId: null, relayThirdId: null, relayArenaId: RELAY_MAP_IDS[0], partners: {}, modes: {},
    rank: { rp: 0, peakRp: 0, streak: 0, bestStreak: 0 },
    settings: { shake: true, quality: "auto", touchLayout: "standard" }, briefingSeen: false
  };
}

/** Accept only the known shape; anything else falls back to defaults field by field. */
export function sanitizeDataArenaRecords(raw) {
  const base = defaultDataArenaRecords();
  if (!raw || typeof raw !== "object" || raw.schemaVersion !== 1 || raw.kind !== "DATA_ARENA_RECORDS") return base;
  const partners = {};
  for (const id of PARTNER_IDS) {
    const entry = raw.partners?.[id];
    if (entry && typeof entry === "object") partners[id] = { runs: count(entry.runs), wins: count(entry.wins), bestScore: count(entry.bestScore) };
  }
  const modes = {};
  for (const id of MODES) {
    const entry = raw.modes?.[id];
    if (entry && typeof entry === "object") modes[id] = { runs: count(entry.runs), wins: Math.min(count(entry.wins), count(entry.runs)), bestScore: count(entry.bestScore), bestRound: Math.min(count(entry.bestRound), 9) };
  }
  const relayLoadouts = {};
  // Loadouts picked before the partners' own original moves came back (rev 1, pool-only)
  // are dropped once, so every partner opens with its own moves (2026-11-26).
  if (raw.relayLoadoutsRev === RELAY_LOADOUTS_REV) for(const id of PARTNER_IDS)if(Array.isArray(raw.relayLoadouts?.[id]))relayLoadouts[id]=relayKit(id,raw.relayLoadouts[id],RELAY_TRIAL_KIT_SIZE).moves;
  const best = raw.bestVictorySeconds;
  const rawRank = raw.rank && typeof raw.rank === "object" ? raw.rank : {};
  const rp = count(rawRank.rp);
  const streak = count(rawRank.streak);
  return {
    ...base,
    runs: count(raw.runs), wins: Math.min(count(raw.wins), count(raw.runs)), bestScore: count(raw.bestScore),
    bestVictorySeconds: Number.isFinite(best) && best > 0 && best < 3600 ? best : null,
    lastPartnerId: PARTNER_IDS.has(raw.lastPartnerId) ? raw.lastPartnerId : base.lastPartnerId,
    partners, modes, relayLoadouts, relayReserveId:PARTNER_IDS.has(raw.relayReserveId)?raw.relayReserveId:null, relayThirdId:PARTNER_IDS.has(raw.relayThirdId)?raw.relayThirdId:null, relayArenaId:RELAY_MAP_IDS.includes(raw.relayArenaId)?raw.relayArenaId:base.relayArenaId, lastMode: MODES.includes(raw.lastMode) ? raw.lastMode : base.lastMode,
    rank: { rp, peakRp: Math.max(rp, count(rawRank.peakRp)), streak, bestStreak: Math.max(streak, count(rawRank.bestStreak)) },
    settings: { shake: raw.settings?.shake !== false, quality: QUALITY.has(raw.settings?.quality) ? raw.settings.quality : "auto", touchLayout: TOUCH_LAYOUTS.has(raw.settings?.touchLayout) ? raw.settings.touchLayout : "standard" },
    briefingSeen: raw.briefingSeen === true
  };
}

/** `port` is { storageKey, read() -> {text,error}, write(text) -> {ok,error} } or null (records kept for this visit). */
export function createDataArenaRecordStore({ port = null } = {}) {
  let records = defaultDataArenaRecords();
  let persistent = Boolean(port);
  let lastError = null;
  if (port) {
    const { text, error } = port.read();
    if (error) { persistent = false; lastError = "STORAGE_UNAVAILABLE"; }
    else if (text) {
      try { records = sanitizeDataArenaRecords(JSON.parse(text)); }
      catch { lastError = "CORRUPT_RECORD_IGNORED"; }
    }
  }

  function write() {
    if (!port || !persistent) return false;
    const { ok } = port.write(JSON.stringify({ ...records, schema: DATA_ARENA_RECORD_SCHEMA }));
    lastError = ok ? null : "WRITE_FAILED";
    return ok;
  }

  return Object.freeze({
    key: port?.storageKey ?? null,
    get: () => structuredClone(records),
    get persistent() { return persistent; },
    get lastError() { return lastError; },
    setSettings(patch) {
      records.settings = sanitizeDataArenaRecords({ ...records, settings: { ...records.settings, ...patch } }).settings;
      return write();
    },
    setRelayTeam(reserveId,arenaId,thirdId=null) { records.relayReserveId=PARTNER_IDS.has(reserveId)?reserveId:null;records.relayThirdId=PARTNER_IDS.has(thirdId)?thirdId:records.relayThirdId;records.relayArenaId=RELAY_MAP_IDS.includes(arenaId)?arenaId:RELAY_MAP_IDS[0];return write(); },
    setRelayLoadout(id, moves) { if (!PARTNER_IDS.has(id)) return false; delete records.relayLoadouts[id]; /* newest last: the save keeps the latest */ records.relayLoadouts[id] = relayKit(id,moves,RELAY_TRIAL_KIT_SIZE).moves; return write(); },
    markBriefingSeen() { if (!records.briefingSeen) { records.briefingSeen = true; return write(); } return true; },
    setLastPartner(id) { if (PARTNER_IDS.has(id)) { records.lastPartnerId = id; return write(); } return false; },
    setLastMode(mode) { if (MODES.includes(mode)) { records.lastMode = mode; return write(); } return false; },
    /** Record one finished match. Returns whether it set a new best score. */
    recordResult(result) {
      if (!result || !PARTNER_IDS.has(result.partnerId)) return { saved: false, newBest: false };
      const victory = result.outcome === "VICTORY";
      const score = count(Math.round(result.score));
      const newBest = score > records.bestScore;
      records.runs = count(records.runs + 1);
      if (victory) records.wins = count(records.wins + 1);
      records.bestScore = Math.max(records.bestScore, score);
      if (victory && Number.isFinite(result.timeSeconds) && (records.bestVictorySeconds === null || result.timeSeconds < records.bestVictorySeconds)) {
        records.bestVictorySeconds = result.timeSeconds;
      }
      const partner = records.partners[result.partnerId] ?? { runs: 0, wins: 0, bestScore: 0 };
      records.partners[result.partnerId] = { runs: partner.runs + 1, wins: partner.wins + (victory ? 1 : 0), bestScore: Math.max(partner.bestScore, score) };
      records.lastPartnerId = result.partnerId;
      const mode = MODES.includes(result.mode) ? result.mode : "HARBOR";
      const entry = records.modes[mode] ?? { runs: 0, wins: 0, bestScore: 0, bestRound: 0 };
      const reached = result.tournament ? (victory ? result.tournament.rounds : result.tournament.reachedRound) : 0;
      const newModeBest = score > entry.bestScore;
      records.modes[mode] = { runs: entry.runs + 1, wins: entry.wins + (victory ? 1 : 0), bestScore: Math.max(entry.bestScore, score), bestRound: Math.max(entry.bestRound, reached) };
      records.lastMode = mode;
      let rankUpdate = null;
      if (mode === "RELAY" && result.outcome !== "DRAW") {
        const applied = applyPbRankMatch(records.rank, { won: victory, fainted: count(result.relayFainted ?? 0) });
        records.rank = applied.next;
        rankUpdate = { before: applied.before, after: applied.after, rpDelta: applied.rpDelta, promoted: applied.promoted, streak: applied.next.streak };
      }
      return { saved: write(), newBest: newModeBest, overallBest: newBest, rankUpdate };
    }
  });
}
