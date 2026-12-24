// The record of an online 3v3 (SERVER_RECORDS_20261224): one row per side in online_match_log.
//
// The room server knows no accounts and keeps nothing, so each side says how the match ended, in the room's own
// words. A statistic and a help for support: it pays nothing, holds nobody up and never makes an account.
// Both sides must build the same key, so it is made of what the room told both: its number, the seed, the match.

const REASONS = new Set(["KO", "TIME", "GIVE_UP", "LEFT", "LOST", "LOAD"]);
const OUTCOMES = Object.freeze({ me: "win", peer: "lose", draw: "draw" });
const PARTNER = /^[a-z0-9-]{1,48}$/;
const partners = ids => (Array.isArray(ids) ? ids : []).filter(id => typeof id === "string" && PARTNER.test(id)).slice(0, 3);

/**
 * What log_arena_match takes, or null when there is nothing to tell. `result` is the room's: { winner: me | peer | draw,
 * reason }. `began`: the room said "go". A friend who leaves while the match still loads has lost no fight, so that is
 * not written down. LOAD is, with 0 seconds: the room waited too long for a side to load (a load that breaks off is a LEFT).
 */
export function arenaMatchReport({ code, seed, match, seat, began = false, result, seconds = 0, team = [], rivalTeam = [], build = "" } = {}) {
  const outcome = OUTCOMES[result?.winner];
  if (!outcome || !REASONS.has(result.reason) || (!began && result.reason !== "LOAD") || !/^\d{6}$/.test(code ?? "") || (seat !== 0 && seat !== 1)
    || !Number.isInteger(match) || match < 1 || !Number.isFinite(seed)) return null;
  return Object.freeze({
    p_match_key: `a3:${code}-${(seed >>> 0).toString(36)}-${match}`, p_side: seat, p_outcome: outcome, p_end_reason: result.reason,
    p_seconds: Math.max(0, Math.min(7200, Math.round(Number(seconds) || 0))),
    p_team: partners(team), p_rival_team: partners(rivalTeam), p_app_version: String(build ?? "").slice(0, 48)
  });
}

/**
 * Sends a report and forgets it: never throws, never waits for the player. A line that is down is tried again twice,
 * the second time late enough for a phone that lost its signal; the server keeps one row per side, so telling it
 * more than once changes nothing.
 */
export async function sendArenaMatchReport(report, send, { wait = ms => new Promise(resolve => setTimeout(resolve, ms)), pausesMs = [5000, 30000] } = {}) {
  if (!report || typeof send !== "function") return false;
  for (let attempt = 0; attempt <= pausesMs.length; attempt++) {
    if (attempt) await wait(pausesMs[attempt - 1]);
    try {
      const answer = await send(report);
      if (answer?.ok === true) return true;
      if (["INVALID_MATCH", "TOO_MANY"].includes(answer?.reason)) return false;
    } catch { /* again, if a try is left */ }
  }
  return false;
}
