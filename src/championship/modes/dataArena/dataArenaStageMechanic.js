// Journey stage mechanics (Owner 2026-12-15: 一關一場＋特殊機制).
//
// One special field rule per main-line stage, run on top of the same 3v3 fight.
// The stage table lives in contracts/productCampaign.js (CAMPAIGN_MECHANICS); this
// module only runs a row. Every kind is built from rules the 3v3 already has
// (timed field zones, ground patches, weather, entry hazards, the late damage
// ramp), so both sides play under it and the scene already knows how to draw it.
//
// Pure: no DOM, no randomness. The simulation hands in a small host.

export const STAGE_MECHANIC_KINDS = Object.freeze(["ZONE_PACE", "PATCHES", "WEATHER", "ENTRY_HAZARD", "DAMAGE_RAMP", "BOSS"]);

/** How long a field-laid patch or a fixed weather is asked to last: longer than any match. */
export const STAGE_MECHANIC_HOLD_SECONDS = 9999;

const clamp01 = (value) => Math.max(0, Math.min(1, value));

/** A row the runner can trust, or null. Unknown kinds are refused rather than guessed. */
export function normalizeStageMechanic(spec) {
  if (!spec || typeof spec !== "object" || !STAGE_MECHANIC_KINDS.includes(spec.kind) || typeof spec.id !== "string") return null;
  return spec;
}

/** Field-event pacing a ZONE_PACE row asks for (merged over RELAY_ARENA_RULES), else null. */
export function stageMechanicArenaRules(spec) {
  const row = normalizeStageMechanic(spec);
  if (row?.kind !== "ZONE_PACE") return null;
  const rules = {};
  for (const key of ["firstWarning", "intervalSeconds", "activeSeconds", "healShare"]) if (Number.isFinite(row[key])) rules[key] = row[key];
  return rules;
}

/** The damage multiplier a DAMAGE_RAMP row holds at this round time (1 before it starts). */
export function stageMechanicDamageRamp(spec, roundTime) {
  const row = normalizeStageMechanic(spec);
  if (row?.kind !== "DAMAGE_RAMP" || !(roundTime >= row.start)) return 1;
  const ratio = clamp01((roundTime - row.start) / Math.max(1, row.full - row.start));
  return Math.round((1 + ratio * (row.max - 1)) * 100) / 100;
}

/**
 * Runs one stage mechanic.
 * host: { emit, width, height, portrait, walkable(x, y), patches(), spawnPatch(spec), weather(), setWeather(kind), hazards() }
 */
export function createStageMechanic(spec, host) {
  const row = normalizeStageMechanic(spec);
  if (!row) return null;
  const state = { id: row.id, kind: row.kind, started: false };
  const centre = { x: host.width / 2, y: host.height / 2 };
  const announce = (phase, extra = {}) => host.emit({ type: "STAGE_MECHANIC", id: row.id, kind: row.kind, phase, ...centre, ...extra });

  // PATCHES: fixed spots on the field; a spot whose patch was burnt, frozen over or crowded out grows back.
  // Spots are written for the field lying on its side; an upright field is that one turned (relayRotateCell).
  const place = ([fx, fy]) => host.portrait ? { x: (1 - fy) * host.width, y: fx * host.height } : { x: fx * host.width, y: fy * host.height };
  const spots = row.kind !== "PATCHES" ? [] : row.spots.map((spot) => ({ ...place(spot), patchId: null, regrowAt: null }))
    .filter((spot) => host.walkable(spot.x, spot.y));
  function lay(spot, phase) {
    const patch = host.spawnPatch({ kind: row.patch, x: spot.x, y: spot.y, radius: row.radius, ttl: STAGE_MECHANIC_HOLD_SECONDS, team: "field" });
    // A spot growing back under a move's leftover patch of the same kind merges into it: the ground is the field's again.
    if (patch) patch.team = "field";
    spot.patchId = patch?.id ?? null;
    spot.regrowAt = null;
    if (patch) announce(phase, { x: spot.x, y: spot.y, radius: row.radius, patch: row.patch });
  }
  function stepPatches(time) {
    const live = host.patches();
    for (const spot of spots) {
      const standing = live.some((patch) => patch.id === spot.patchId && !patch.done && patch.kind === row.patch);
      if (standing) continue;
      if (spot.regrowAt === null) spot.regrowAt = time + row.regrow;
      else if (time >= spot.regrowAt) lay(spot, "REGROW");
    }
  }

  // ENTRY_HAZARD: both sides' entry points hold spikes; a move that clears them only buys time.
  const regrowHazard = { player: null, rival: null };
  function stepHazard(time) {
    const hazards = host.hazards();
    for (const side of ["player", "rival"]) {
      if ((hazards[side] ?? 0) >= row.layers) { regrowHazard[side] = null; continue; }
      if (regrowHazard[side] === null) regrowHazard[side] = time + row.regrow;
      else if (time >= regrowHazard[side]) { hazards[side] = row.layers; regrowHazard[side] = null; announce("REGROW", { side }); }
    }
  }

  return {
    state,
    /** The fight has started: put the rule on the field. */
    start() {
      if (state.started) return;
      state.started = true;
      announce("START");
      if (row.kind === "PATCHES") for (const spot of spots) lay(spot, "LAY");
      if (row.kind === "WEATHER") host.setWeather(row.weather);
      if (row.kind === "ENTRY_HAZARD") { const hazards = host.hazards(); hazards.player = row.layers; hazards.rival = row.layers; }
    },
    /** Once a simulation step while the fight runs. */
    step(time) {
      if (!state.started) return;
      if (row.kind === "PATCHES") stepPatches(time);
      // A weather move takes the sky for its own time; the stage's weather returns when that ends.
      if (row.kind === "WEATHER" && !host.weather().kind) host.setWeather(row.weather);
      if (row.kind === "ENTRY_HAZARD") stepHazard(time);
    },
    damageRamp: (roundTime) => stageMechanicDamageRamp(row, roundTime)
  };
}
