// Player analytics core (Owner 2026-12-10 & Phase 01 Playtest 2026-12-15).
//
// Pure functions only: no DOM, no Storage, no network, no timers. Defines the
// Phase 01 anonymous event dictionary (all 18 required operational events plus
// mode, tutorial, heartbeat and load instrumentation), traffic classification,
// UTM parsing, envelope metadata (event_id, anon_player_id, session_id,
// app_version, event_ts, taipei_day), and strict allowlist sanitization.
// Free text, partner/tamer names, save content, raw error stacks, asset URLs
// and non-UTM query parameters never pass.

import fileConfig from "../../data/championship/analytics-service.v1.json" with { type: "json" };

export const ANALYTICS_SCHEMA = "v1";

const MEASUREMENT_ID = /^G-[A-Z0-9]{6,12}$/;
const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ANON_ID = /^[a-f0-9]{32}$/;
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Resolve analytics config; refuses anything resembling a secret or api_secret. */
export function resolveAnalyticsServiceConfig({ file = fileConfig } = {}) {
  const raw = typeof file?.ga4MeasurementId === "string" ? file.ga4MeasurementId.trim() : "";
  const ga4Valid = MEASUREMENT_ID.test(raw);
  const supabaseTelemetryEnabled = file?.supabaseTelemetryEnabled === true;
  const heartbeatSeconds = Number.isInteger(file?.heartbeatSeconds) && file.heartbeatSeconds >= 15 && file.heartbeatSeconds <= 600
    ? file.heartbeatSeconds : 60;
  const sessionTimeoutSeconds = Number.isInteger(file?.sessionTimeoutSeconds) && file.sessionTimeoutSeconds >= 300 && file.sessionTimeoutSeconds <= 7200
    ? file.sessionTimeoutSeconds : 1800;
  return Object.freeze({
    schemaVersion: 1,
    configured: ga4Valid || supabaseTelemetryEnabled,
    ga4Configured: ga4Valid,
    ga4MeasurementId: ga4Valid ? raw : "",
    supabaseTelemetryEnabled,
    heartbeatSeconds,
    sessionTimeoutSeconds,
    reason: ga4Valid ? null : raw ? "MEASUREMENT_ID_SHAPE" : "MEASUREMENT_ID_EMPTY"
  });
}

export const ANALYTICS_LIMITS = Object.freeze({
  perPage: 300,
  stage_result: 200, // an allowance of its own: a long evening of heartbeats must not push the late stages out
  load_error: 10,
  runtime_error: 10,
  save_success: 20,
  save_error: 10,
  nameMax: 40,
  paramsMax: 25,
  stringMax: 100,
  locationMax: 420,
  userPropertyMax: 36,
  outboxMaxEvents: 100,
  outboxTtlMs: 72 * 3600 * 1000
});

/** Generate an RFC-4122 UUID v4 using Web Crypto or injected randomBytes(16). */
export function generateAnalyticsUuid(randomBytes = null) {
  if (!randomBytes && typeof globalThis.crypto?.randomUUID === "function") {
    return globalThis.crypto.randomUUID().toLowerCase();
  }
  const bytes = randomBytes ? randomBytes(16) : (() => {
    const out = new Uint8Array(16);
    globalThis.crypto.getRandomValues(out);
    return out;
  })();
  const copy = Uint8Array.from(bytes);
  copy[6] = (copy[6] & 0x0f) | 0x40;
  copy[8] = (copy[8] & 0x3f) | 0x80;
  const hex = [...copy].map(b => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function isValidAnalyticsUuid(value) {
  return typeof value === "string" && UUID_V4.test(value);
}

export const ANALYTICS_SCREEN_IDS = Object.freeze([
  "TITLE", "RAISING_HOME", "SHOP", "DATABASE", "MEDALS", "CAGE_EDIT", "PARTNER_LIST",
  "SCHEDULE", "HELP", "TAMER_INFO", "GATE_SELECT", "HUNT_LOADOUT", "HUNT_FIELD", "HUNT_RESULT",
  "BATTLE_SELECT", "CHAMPIONSHIP", "BATTLE_FIELD", "BATTLE_RESULT",
  "V_DATA_ARENA", "V_JOURNEY", "V_WORLD_MAP", "V_STORY", "V_GACHA", "V_SETTINGS"
]);

const MODE_SCREENS = Object.freeze({
  ranch: ["RAISING_HOME", "CAGE_EDIT", "PARTNER_LIST"],
  hunt: ["GATE_SELECT", "HUNT_LOADOUT", "HUNT_FIELD", "HUNT_RESULT"],
  battle: ["BATTLE_SELECT", "CHAMPIONSHIP", "BATTLE_FIELD", "BATTLE_RESULT", "SCHEDULE"],
  data_arena: ["V_DATA_ARENA"],
  journey: ["V_JOURNEY"],
  world_map: ["V_WORLD_MAP"],
  story: ["V_STORY"],
  shop: ["SHOP"],
  gacha: ["V_GACHA"],
  dex: ["DATABASE"],
  medals: ["MEDALS"],
  tamer: ["TAMER_INFO", "HELP"],
  settings: ["V_SETTINGS"]
});
export const ANALYTICS_GAME_MODES = Object.freeze(Object.keys(MODE_SCREENS));
const MODE_OF_SCREEN = new Map(Object.entries(MODE_SCREENS).flatMap(([mode, screens]) => screens.map(screen => [screen, mode])));
export function analyticsModeOfScreen(screen) { return MODE_OF_SCREEN.get(screen) ?? null; }

export const ANALYTICS_LOAD_AREAS = Object.freeze([
  "boot", "title", "ranch", "hunt", "battle", "data_arena", "world_map", "screen",
  "module", "asset", "continue", "gpu"
]);
export const ANALYTICS_LOAD_ERROR_CODES = Object.freeze([
  "HUNT_LOAD_STALLED", "HUNT_LOAD_TOO_LONG", "HUNT_ENTRY_FAILED",
  "FIELD_LOAD_TIMEOUT", "FIELD_LOAD_STALLED", "FIELD_LOAD_ERROR", "LOAD_STALLED", "LOAD_TIMEOUT",
  "MODULE_LOAD_ERROR", "SCREEN_LOAD_ERROR", "CHAMPIONSHIP_SCREEN_LOAD",
  "BATTLE_CORE_ART_UNAVAILABLE", "BATTLE_CORE_VFX_UNAVAILABLE", "BATTLE_LOAD_FAILED",
  "BATTLE_PREPARATION_STALE", "DATA_ARENA_OPEN_FAILED", "DATA_ARENA_START_FAILED",
  "WORLD_MAP_OPEN_FAILED", "WORLD_MAP_GLOBE_UNAVAILABLE", "WEBGL_CONTEXT_LOST",
  "ASSET_FAILED", "CONTINUE_FAILED", "SAVE_FAILED", "BOOT_ERROR", "STYLESHEET_LOAD_TIMEOUT", "OTHER"
]);
export const ANALYTICS_SAVE_ERROR_CODES = Object.freeze([
  "QUOTA_EXCEEDED", "SAVE_CONFLICT", "CORRUPT", "NEWER_SCHEMA", "LOCKED", "STORAGE_UNAVAILABLE", "SAVE_FAILED", "IMPORT_INVALID", "OTHER"
]);
export const ANALYTICS_LOAD_BUCKETS = Object.freeze(["lt1s", "1to3s", "3to8s", "8to30s", "gt30s"]);
export const ANALYTICS_BYTES_BUCKETS = Object.freeze(["lt8k", "8to16k", "16to32k", "32to48k", "gt48k"]);
export const ANALYTICS_EGG_ELEMENTS = Object.freeze(["star", "fire", "water", "forest", "thunder", "moon", "crystal", "holy"]);
export const ANALYTICS_BATTLE_MODES = Object.freeze([
  "journey", "free", "practice", "title", "championship", "password", "link", "online", "data_arena", "wave", "tower", "dungeon", "tutorial", "other"
]);
export const ANALYTICS_BATTLE_OUTCOMES = Object.freeze(["win", "lose", "level", "abandon"]);
export const ANALYTICS_STAGE_TIERS = Object.freeze(["NORMAL", "HARD", "HELL", "APEX"]);
/** The game says loss, draw, VICTORY or TIME_UP in its own words; the event dictionary has one set. */
export function analyticsBattleOutcome(value) {
  const word = String(value ?? "").toLowerCase();
  if (word === "win" || word === "victory") return "win";
  if (word === "level" || word === "draw") return "level";
  return word === "abandon" ? "abandon" : "lose";
}
export const ANALYTICS_FEEDBACK_CATEGORIES = Object.freeze(["fun", "ui", "bug", "difficulty", "other"]);
export const ANALYTICS_PURCHASE_OFFERS = Object.freeze(["ranch_expansion_10", "starter_cosmetic", "cloud_convenience", "diamond_pack_preview"]);

export function analyticsLoadBucket(ms) {
  const value = Number.isFinite(ms) ? Math.max(0, ms) : 0;
  return value < 1000 ? "lt1s" : value < 3000 ? "1to3s" : value < 8000 ? "3to8s" : value < 30000 ? "8to30s" : "gt30s";
}

export function analyticsBytesBucket(bytes) {
  const value = Number.isFinite(bytes) ? Math.max(0, bytes) : 0;
  return value < 8192 ? "lt8k" : value < 16384 ? "8to16k" : value < 32768 ? "16to32k" : value < 49152 ? "32to48k" : "gt48k";
}

export function classifyDeviceClass(width) {
  const w = Number(width);
  if (!Number.isFinite(w) || w <= 0) return "mobile";
  if (w < 640) return "mobile";
  if (w < 1024) return "tablet";
  return "desktop";
}

const bool = Object.freeze({ type: "boolean" });
const int = (min = 0, max = 2147483647) => Object.freeze({ type: "integer", min, max });
const oneOf = values => Object.freeze({ type: "enum", values: Object.freeze([...values]) });
const shape = (pattern, max = ANALYTICS_LIMITS.stringMax) => Object.freeze({ type: "pattern", pattern, max });
const MODE = oneOf(ANALYTICS_GAME_MODES);

// Canonical Phase 01 required 18 events list (verified by unit tests).
export const PHASE01_REQUIRED_EVENTS = Object.freeze([
  "game_open",
  "new_game_start",
  "egg_selected",
  "first_hatch",
  "tutorial_complete",
  "first_hunt_start",
  "first_capture_success",
  "first_evolution",
  "first_battle_start",
  "first_battle_complete",
  "core_loop_complete",
  "second_battle_start",
  "session_end",
  "save_success",
  "save_error",
  "runtime_error",
  "feedback_submitted",
  "purchase_interest"
]);

// Complete allowlisted event dictionary. Every emitted event and param must match.
export const ANALYTICS_EVENTS = Object.freeze({
  // ---- 18 Required Phase 01 Events ----
  game_open: Object.freeze({
    has_save: bool,
    days_since_first_play: int(0, 3650),
    entry: oneOf(["title", "auto_resume"]),
    player_origin: oneOf(["new_after_consent", "existing_save"])
  }),
  new_game_start: Object.freeze({
    egg_element: oneOf(ANALYTICS_EGG_ELEMENTS),
    overwrote_save: bool
  }),
  egg_selected: Object.freeze({
    egg_element: oneOf(ANALYTICS_EGG_ELEMENTS),
    egg_species_index: int(0, 300)
  }),
  first_hatch: Object.freeze({
    egg_element: oneOf(ANALYTICS_EGG_ELEMENTS),
    in_tutorial: bool,
    elapsed_session_sec: int(0, 86400)
  }),
  tutorial_complete: Object.freeze({
    tutorial_battle: oneOf(["win", "loss", "draw", "none"]),
    active_seconds: int(0, 86400),
    skipped_any: bool
  }),
  first_hunt_start: Object.freeze({
    hunt_kind: oneOf(["tutorial", "normal"]),
    gate_id: shape(/^[a-z0-9:_-]{1,64}$/, 64)
  }),
  first_capture_success: Object.freeze({
    hunt_kind: oneOf(["tutorial", "normal"]),
    caught_count: int(1, 32),
    elapsed_session_sec: int(0, 86400)
  }),
  first_evolution: Object.freeze({
    target_stage: oneOf(["B2", "GR", "MA", "AW", "UL", "OTHER"]),
    days_since_first_play: int(0, 3650),
    elapsed_session_sec: int(0, 86400)
  }),
  first_battle_start: Object.freeze({
    battle_mode: oneOf(ANALYTICS_BATTLE_MODES),
    elapsed_session_sec: int(0, 86400)
  }),
  first_battle_complete: Object.freeze({
    battle_mode: oneOf(ANALYTICS_BATTLE_MODES),
    battle_outcome: oneOf(ANALYTICS_BATTLE_OUTCOMES),
    active_seconds: int(0, 86400)
  }),
  core_loop_complete: Object.freeze({
    elapsed_session_sec: int(0, 86400),
    has_capture: bool,
    has_hatch: bool
  }),
  second_battle_start: Object.freeze({
    battle_mode: oneOf(ANALYTICS_BATTLE_MODES),
    same_session: bool
  }),
  session_end: Object.freeze({
    active_seconds: int(0, 86400),
    last_mode: MODE,
    end_reason: oneOf(["hidden", "pagehide", "timeout"])
  }),
  save_success: Object.freeze({
    save_reason: oneOf(["manual", "auto", "import", "recovery", "new_game"]),
    bytes_bucket: oneOf(ANALYTICS_BYTES_BUCKETS)
  }),
  save_error: Object.freeze({
    error_code: oneOf(ANALYTICS_SAVE_ERROR_CODES),
    save_reason: oneOf(["manual", "auto", "import", "recovery", "new_game"])
  }),
  runtime_error: Object.freeze({
    error_kind: oneOf(["error", "rejection", "load_failed", "context_lost", "continue_failed"]),
    load_area: oneOf(ANALYTICS_LOAD_AREAS),
    error_code: shape(/^[A-Z0-9_]{2,40}$/, 40)
  }),
  feedback_submitted: Object.freeze({
    rating: int(1, 5),
    category: oneOf(ANALYTICS_FEEDBACK_CATEGORIES),
    stage_context: shape(/^[a-z0-9_-]{1,40}$/, 40),
    has_note: bool
  }),
  purchase_interest: Object.freeze({
    offer_id: oneOf(ANALYTICS_PURCHASE_OFFERS),
    price_tier_hint: oneOf(["undecided", "low", "mid", "high", "free_unlock"])
  }),

  // ---- Supporting Telemetry & Funnel Events ----
  // STAGE_RESULT_20261222: one row for every finished fight of the main line's 36 stages.
  stage_result: Object.freeze({
    stage_id: shape(/^[1-6]-[1-6]$/, 3),
    stage_tier: oneOf(ANALYTICS_STAGE_TIERS),
    battle_outcome: oneOf(ANALYTICS_BATTLE_OUTCOMES),
    active_seconds: int(0, 86400),
    first_clear: bool
  }),
  analytics_consent: Object.freeze({
    marketing_granted: bool,
    consent_surface: oneOf(["entry_prompt", "settings"])
  }),
  game_continue: Object.freeze({
    restored_backup: bool
  }),
  page_view: Object.freeze({
    screen_id: oneOf(ANALYTICS_SCREEN_IDS),
    page_location: shape(/^https?:\/\/[^\s#]{1,420}$/, ANALYTICS_LIMITS.locationMax)
  }),
  mode_enter: Object.freeze({
    game_mode: MODE,
    previous_mode: MODE
  }),
  mode_exit: Object.freeze({
    game_mode: MODE,
    active_seconds: int(0, 86400),
    exit_reason: oneOf(["navigate", "title", "page_hidden"])
  }),
  session_heartbeat: Object.freeze({
    active_seconds: int(1, 86400),
    game_mode: MODE,
    screen_id: oneOf(ANALYTICS_SCREEN_IDS)
  }),
  tutorial_offer: Object.freeze({}),
  tutorial_begin: Object.freeze({}),
  tutorial_progress: Object.freeze({
    lesson_index: int(1, 30),
    lesson_stage: shape(/^[a-z0-9_-]{1,40}$/, 40)
  }),
  tutorial_skip: Object.freeze({
    skip_point: oneOf(["invitation", "mid_tutorial"]),
    lesson_index: int(0, 30)
  }),
  screen_load_complete: Object.freeze({
    load_area: oneOf(ANALYTICS_LOAD_AREAS),
    load_ms_bucket: oneOf(ANALYTICS_LOAD_BUCKETS)
  }),
  load_error: Object.freeze({
    load_area: oneOf(ANALYTICS_LOAD_AREAS),
    error_code: oneOf(ANALYTICS_LOAD_ERROR_CODES)
  })
});

export const ANALYTICS_TRAFFIC_CLASSES = Object.freeze(["dev", "automation", "internal", "friends_playtest", "public_player"]);
export const ANALYTICS_AUTOMATION_GLOBALS = Object.freeze([
  "__CHAMPIONSHIP_FRIENDS_PLAYTEST__", "__CHAMPIONSHIP_PARTNER_LIFE__", "__CHAMPIONSHIP_SUPABASE_CONFIG__"
]);
export const ANALYTICS_INTERNAL_QUERY_FLAGS = Object.freeze([
  "qa", "arenaQa", "arenaSeed", "arenaAi", "worldSoak", "clock", "battleAi", "battleTaxonomy",
  "battleBurst", "battlePolicy", "vfxOriginal", "moveSystem", "relay3v3", "relaySide", "modes",
  "tacticRecord", "playtest", "characterArtReview", "battleReview", "ranchExpansion"
]);

export function classifyAnalyticsTraffic({
  approvedPublic = false, webdriver = false, injectedGlobal = false, search = "",
  internalDevice = false, friendsActive = false
} = {}) {
  if (!approvedPublic) return "dev";
  if (webdriver || injectedGlobal) return "automation";
  let params;
  try { params = new URLSearchParams(search); } catch { params = new URLSearchParams(); }
  if (internalDevice || params.get("analytics") === "internal" || params.get("presentation") === "developer"
    || ANALYTICS_INTERNAL_QUERY_FLAGS.some(flag => params.has(flag))) return "internal";
  if (friendsActive) return "friends_playtest";
  return "public_player";
}

export function analyticsInternalMarkRequested(search = "") {
  try { return new URLSearchParams(search).get("analytics") === "internal"; } catch { return false; }
}

const UTM_VALUE = /^[A-Za-z0-9_.~-]+$/;
const UTM_FIELDS = Object.freeze([
  ["utm_source", "source"], ["utm_medium", "medium"], ["utm_campaign", "campaign"],
  ["utm_content", "content"], ["utm_term", "term"], ["utm_id", "id"]
]);

export function parseAnalyticsFirstTouch(search = "") {
  let params;
  try { params = new URLSearchParams(search); } catch { return null; }
  const touch = {};
  for (const [query, field] of UTM_FIELDS) {
    const raw = (params.get(query) ?? "").trim();
    if (raw && raw.length <= ANALYTICS_LIMITS.stringMax && UTM_VALUE.test(raw)) touch[field] = raw.toLowerCase();
  }
  if (params.get("gclid")) touch.hasGclid = true;
  if (params.get("fbclid")) touch.hasFbclid = true;
  return Object.keys(touch).length ? Object.freeze(touch) : null;
}

export function analyticsTouchQuery(touch) {
  if (!touch || typeof touch !== "object") return "";
  const out = new URLSearchParams();
  for (const [query, field] of UTM_FIELDS) {
    if (typeof touch[field] === "string" && UTM_VALUE.test(touch[field])) out.set(query, touch[field]);
  }
  const text = out.toString();
  return text ? `?${text}` : "";
}

export function analyticsTaipeiDay(nowMs = Date.now()) {
  const shifted = new Date(Number(nowMs) + 8 * 3600 * 1000);
  if (!Number.isFinite(shifted.getTime())) return null;
  return shifted.toISOString().slice(0, 10);
}

export function analyticsDaysBetween(fromDay, toDay) {
  if (typeof fromDay !== "string" || typeof toDay !== "string" || !DAY_RE.test(fromDay) || !DAY_RE.test(toDay)) return null;
  const days = Math.round((Date.parse(`${toDay}T00:00:00Z`) - Date.parse(`${fromDay}T00:00:00Z`)) / 86400000);
  return Number.isInteger(days) && days >= 0 ? days : null;
}

export function analyticsIsoWeek(day) {
  if (typeof day !== "string" || !DAY_RE.test(day)) return null;
  const date = new Date(`${day}T00:00:00Z`);
  const thursday = new Date(date.getTime() + (3 - ((date.getUTCDay() + 6) % 7)) * 86400000);
  const yearStart = Date.UTC(thursday.getUTCFullYear(), 0, 1);
  const week = Math.ceil((((thursday.getTime() - yearStart) / 86400000) + 1) / 7);
  return `${thursday.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

export function analyticsErrorCode(row) {
  const code = typeof row?.code === "string" ? row.code : "";
  if (code && code !== "OTHER" && /^[A-Z0-9_]{2,40}$/.test(code)) return code;
  const name = typeof row?.errorName === "string" ? row.errorName.replace(/[^A-Za-z0-9]/g, "").toUpperCase() : "";
  return name && name.length >= 2 ? name.slice(0, 40) : "OTHER";
}

export function classifySaveErrorCode(status) {
  const code = String(status?.lastCode ?? "");
  const err = String(status?.error ?? "");
  if (code === "CHAMPIONSHIP_MODERN_SAVE_CONFLICT") return "SAVE_CONFLICT";
  if (/QUOTA/i.test(err) || /QUOTA/i.test(code)) return "QUOTA_EXCEEDED";
  if (/STORAGE_UNAVAILABLE/i.test(err)) return "STORAGE_UNAVAILABLE";
  if (/NEWER/i.test(err) || /NEWER/i.test(code)) return "NEWER_SCHEMA";
  if (/LOCK/i.test(err) || /LOCK/i.test(code)) return "LOCKED";
  if (/CORRUPT|INVALID|SYNTAX/i.test(err)) return "CORRUPT";
  return "SAVE_FAILED";
}

function cleanValue(spec, value) {
  if (value === undefined || value === null) return undefined;
  if (spec.type === "boolean") return typeof value === "boolean" ? value : undefined;
  if (spec.type === "integer") {
    const rounded = typeof value === "number" && Number.isFinite(value) ? Math.round(value) : NaN;
    return Number.isSafeInteger(rounded) && rounded >= spec.min && rounded <= spec.max ? rounded : undefined;
  }
  if (spec.type === "enum") return typeof value === "string" && spec.values.includes(value) ? value : undefined;
  if (spec.type === "pattern") {
    if (typeof value !== "string" || value.length === 0 || value.length > spec.max) return undefined;
    return spec.pattern.test(value) ? value : undefined;
  }
  return undefined;
}

const COMMON_SPECS = Object.freeze({
  analytics_schema: oneOf([ANALYTICS_SCHEMA]),
  app_build: shape(/^(?:main-[A-Za-z0-9_-]{1,32}\.js|source)$/, 48),
  locale: oneOf(["zh-Hant", "zh-Hans", "en", "ja", "th", "vi"]),
  display_mode: oneOf(["browser", "standalone"]),
  device_class: oneOf(["mobile", "tablet", "desktop"]),
  traffic_type: oneOf(["internal"]),
  traffic_class: oneOf(["public_player", "friends_playtest", "internal"]),
  session_id: shape(UUID_V4, 40),
  event_id: shape(UUID_V4, 40)
});

/**
 * Validate and sanitize one event plus its required Phase 01 envelope.
 * Returns null if the event name is unknown, a required envelope field is
 * invalid, or the parameter count exceeds GA4's 25-param cap.
 */
export function sanitizeAnalyticsEvent(name, params = {}, common = {}, envelope = {}) {
  const schema = ANALYTICS_EVENTS[name];
  if (!schema || typeof name !== "string" || name.length > ANALYTICS_LIMITS.nameMax) return null;
  if (!params || typeof params !== "object" || Array.isArray(params)) return null;

  const eventId = isValidAnalyticsUuid(envelope.eventId) ? envelope.eventId.toLowerCase() : generateAnalyticsUuid();
  const sessionId = isValidAnalyticsUuid(envelope.sessionId) ? envelope.sessionId.toLowerCase() : null;
  const anonPlayerId = typeof envelope.anonPlayerId === "string" && ANON_ID.test(envelope.anonPlayerId) ? envelope.anonPlayerId : null;
  const appVersion = cleanValue(COMMON_SPECS.app_build, envelope.appVersion ?? common.app_build) ?? "source";
  const nowMs = Number.isFinite(envelope.nowMs) ? envelope.nowMs : Date.now();
  const eventTs = new Date(nowMs).toISOString();
  const taipeiDay = analyticsTaipeiDay(nowMs);
  const trafficClass = cleanValue(COMMON_SPECS.traffic_class, envelope.trafficClass ?? common.traffic_class) ?? "public_player";
  const playerOrigin = ["new_after_consent", "existing_save"].includes(envelope.playerOrigin) ? envelope.playerOrigin : null;

  const clean = {};
  for (const [key, spec] of Object.entries(COMMON_SPECS)) {
    const val = key === "event_id" ? eventId : key === "session_id" ? sessionId : common[key];
    const ok = cleanValue(spec, val);
    if (ok !== undefined) clean[key] = ok;
  }
  for (const [key, spec] of Object.entries(schema)) {
    if (!Object.hasOwn(params, key)) continue;
    const ok = cleanValue(spec, params[key]);
    if (ok !== undefined) clean[key] = ok;
  }
  if (Object.keys(clean).length > ANALYTICS_LIMITS.paramsMax) return null;

  return Object.freeze({
    name,
    event_id: eventId,
    anon_player_id: anonPlayerId,
    session_id: sessionId,
    app_version: appVersion,
    event_ts: eventTs,
    taipei_day: taipeiDay,
    traffic_class: trafficClass,
    player_origin: playerOrigin,
    locale: clean.locale ?? "zh-Hant",
    display_mode: clean.display_mode ?? "browser",
    device_class: clean.device_class ?? "mobile",
    params: Object.freeze(clean)
  });
}

/** Sanitize user-scoped properties (36-char GA4 limit). */
export function sanitizeUserProperties({ trafficClass, playerOrigin, firstPlayWeek, firstTouch } = {}) {
  const out = {};
  const cut = value => (typeof value === "string" && value.length > 0 ? value.slice(0, ANALYTICS_LIMITS.userPropertyMax) : null);
  if (["public_player", "friends_playtest", "internal"].includes(trafficClass)) out.traffic_class = trafficClass;
  if (["new_after_consent", "existing_save"].includes(playerOrigin)) out.player_origin = playerOrigin;
  if (typeof firstPlayWeek === "string" && /^\d{4}-W\d{2}$/.test(firstPlayWeek)) out.first_play_week = firstPlayWeek;
  if (firstTouch && typeof firstTouch === "object") {
    for (const [field, prop] of [["source", "first_utm_source"], ["medium", "first_utm_medium"], ["campaign", "first_utm_campaign"]]) {
      const value = cut(firstTouch[field]);
      if (value && UTM_VALUE.test(value)) out[prop] = value;
    }
  }
  return Object.freeze(out);
}
