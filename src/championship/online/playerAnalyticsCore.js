// Player analytics core (Owner 2026-12-10, docs/planning/PLAYER_ANALYTICS_PLAN_2026-12-10_ZH_TW.md).
//
// Pure functions only: no DOM, no Storage, no network, no timers. They decide
// which traffic may ever be measured, which events and parameters exist
// (docs/planning/player-analytics-20261210/EVENT_DICTIONARY.v1.json, phase P1),
// and they clean every value before it can leave the bridge. Anything not
// listed here is dropped: free text, names, save content, raw error messages,
// asset URLs and URL queries (utm_* aside) never pass.

import fileConfig from "../../data/championship/analytics-service.v1.json" with { type: "json" };

export const ANALYTICS_SCHEMA = "v1";

// ---- Service configuration (src/data/championship/analytics-service.v1.json) ----
// A GA4 Measurement ID is a public identifier. Empty — the shipped default —
// means analytics is off: no consent question, no settings switch, nothing sent.
const MEASUREMENT_ID = /^G-[A-Z0-9]{6,12}$/;
/** Refuses anything that looks like a secret (api_secret, tokens): only a G- measurement id passes. */
export function resolveAnalyticsServiceConfig({ file = fileConfig } = {}) {
  const raw = typeof file?.ga4MeasurementId === "string" ? file.ga4MeasurementId.trim() : "";
  const valid = MEASUREMENT_ID.test(raw);
  return Object.freeze({ schemaVersion: 1, configured: valid, ga4MeasurementId: valid ? raw : "",
    reason: valid ? null : raw ? "MEASUREMENT_ID_SHAPE" : "MEASUREMENT_ID_EMPTY" });
}
export const ANALYTICS_LIMITS = Object.freeze({ perPage: 300, load_error: 10, app_error: 5, nameMax: 40, paramsMax: 25,
  stringMax: 100, locationMax: 420, userPropertyMax: 36 });

export const ANALYTICS_SCREEN_IDS = Object.freeze(["TITLE", "RAISING_HOME", "SHOP", "DATABASE", "MEDALS", "CAGE_EDIT", "PARTNER_LIST",
  "SCHEDULE", "HELP", "TAMER_INFO", "GATE_SELECT", "HUNT_LOADOUT", "HUNT_FIELD", "HUNT_RESULT", "BATTLE_SELECT", "CHAMPIONSHIP",
  "BATTLE_FIELD", "BATTLE_RESULT", "V_DATA_ARENA", "V_JOURNEY", "V_WORLD_MAP", "V_STORY", "V_GACHA", "V_SETTINGS"]);

const MODE_SCREENS = Object.freeze({
  ranch: ["RAISING_HOME", "CAGE_EDIT", "PARTNER_LIST"], hunt: ["GATE_SELECT", "HUNT_LOADOUT", "HUNT_FIELD", "HUNT_RESULT"],
  battle: ["BATTLE_SELECT", "CHAMPIONSHIP", "BATTLE_FIELD", "BATTLE_RESULT", "SCHEDULE"], data_arena: ["V_DATA_ARENA"],
  journey: ["V_JOURNEY"], world_map: ["V_WORLD_MAP"], story: ["V_STORY"], shop: ["SHOP"], gacha: ["V_GACHA"], dex: ["DATABASE"],
  medals: ["MEDALS"], tamer: ["TAMER_INFO", "HELP"], settings: ["V_SETTINGS"]
});
export const ANALYTICS_GAME_MODES = Object.freeze(Object.keys(MODE_SCREENS));
const MODE_OF_SCREEN = new Map(Object.entries(MODE_SCREENS).flatMap(([mode, screens]) => screens.map(screen => [screen, mode])));
/** The mode group a screen belongs to; null for TITLE and unknown ids. */
export function analyticsModeOfScreen(screen) { return MODE_OF_SCREEN.get(screen) ?? null; }

export const ANALYTICS_LOAD_AREAS = Object.freeze(["boot", "title", "ranch", "hunt", "battle", "data_arena", "world_map", "screen",
  "module", "asset", "continue", "gpu"]);
export const ANALYTICS_LOAD_ERROR_CODES = Object.freeze(["HUNT_LOAD_STALLED", "HUNT_LOAD_TOO_LONG", "HUNT_ENTRY_FAILED",
  "FIELD_LOAD_TIMEOUT", "FIELD_LOAD_STALLED", "FIELD_LOAD_ERROR", "LOAD_STALLED", "LOAD_TIMEOUT", "MODULE_LOAD_ERROR",
  "SCREEN_LOAD_ERROR", "CHAMPIONSHIP_SCREEN_LOAD", "BATTLE_CORE_ART_UNAVAILABLE", "BATTLE_CORE_VFX_UNAVAILABLE", "BATTLE_LOAD_FAILED",
  "BATTLE_PREPARATION_STALE", "DATA_ARENA_OPEN_FAILED", "DATA_ARENA_START_FAILED", "WORLD_MAP_OPEN_FAILED",
  "WORLD_MAP_GLOBE_UNAVAILABLE", "WEBGL_CONTEXT_LOST", "ASSET_FAILED", "CONTINUE_FAILED", "SAVE_FAILED", "BOOT_ERROR",
  "STYLESHEET_LOAD_TIMEOUT", "OTHER"]);
export const ANALYTICS_LOAD_BUCKETS = Object.freeze(["lt1s", "1to3s", "3to8s", "8to30s", "gt30s"]);
export function analyticsLoadBucket(ms) {
  const value = Number.isFinite(ms) ? Math.max(0, ms) : 0;
  return value < 1000 ? "lt1s" : value < 3000 ? "1to3s" : value < 8000 ? "3to8s" : value < 30000 ? "8to30s" : "gt30s";
}

const bool = Object.freeze({ type: "boolean" });
const int = (min = 0, max = 2147483647) => Object.freeze({ type: "integer", min, max });
const oneOf = values => Object.freeze({ type: "enum", values: Object.freeze([...values]) });
const shape = (pattern, max = ANALYTICS_LIMITS.stringMax) => Object.freeze({ type: "pattern", pattern, max });
const MODE = oneOf(ANALYTICS_GAME_MODES);

// Phase P1 of the event dictionary. A test holds this table equal to the dictionary.
export const ANALYTICS_EVENTS = Object.freeze({
  game_open: Object.freeze({ has_save: bool, days_since_first_play: int(0, 3650), entry: oneOf(["title", "auto_resume"]) }),
  game_new_start: Object.freeze({ egg_element: oneOf(["star", "fire", "water", "forest", "thunder", "moon", "crystal", "holy"]),
    overwrote_save: bool }),
  game_continue: Object.freeze({ restored_backup: bool }),
  page_view: Object.freeze({ page_title: oneOf(ANALYTICS_SCREEN_IDS), page_location: Object.freeze({ type: "location" }) }),
  mode_enter: Object.freeze({ game_mode: MODE }),
  mode_exit: Object.freeze({ game_mode: MODE, active_seconds: int(0, 86400), exit_reason: oneOf(["navigate", "page_hidden", "title_return"]) }),
  app_hidden: Object.freeze({ session_active_seconds: int(0, 86400), game_mode: MODE }),
  tutorial_offer: Object.freeze({}),
  tutorial_begin: Object.freeze({}),
  tutorial_progress: Object.freeze({ lesson_index: int(1, 10), lesson_stage: shape(/^[a-z0-9-]{1,40}$/) }),
  tutorial_skip: Object.freeze({ skip_point: oneOf(["invitation", "mid_tutorial"]), lesson_index: int(0, 10) }),
  tutorial_complete: Object.freeze({ tutorial_active_seconds: int(0, 86400), tutorial_battle: oneOf(["win", "loss", "draw", "unknown"]) }),
  load_error: Object.freeze({ load_area: oneOf(ANALYTICS_LOAD_AREAS), error_code: oneOf(ANALYTICS_LOAD_ERROR_CODES), retry_count: int(0, 100) }),
  screen_load_complete: Object.freeze({ load_area: oneOf(ANALYTICS_LOAD_AREAS), load_ms_bucket: oneOf(ANALYTICS_LOAD_BUCKETS) }),
  app_error: Object.freeze({ error_kind: oneOf(["error", "rejection"]), error_code: shape(/^[A-Z0-9_]{1,48}$/i, 48) }),
  analytics_consent: Object.freeze({ marketing_granted: bool, consent_surface: oneOf(["first_prompt", "settings"]) })
});

export const ANALYTICS_COMMON_PARAMS = Object.freeze({
  app_build: shape(/^(?:main-[A-Z0-9]{1,16}\.js|source)$/, 24),
  traffic_class: oneOf(["public_player", "friends_playtest", "internal"]),
  traffic_type: oneOf(["internal"]),
  ui_locale: oneOf(["zh-Hant", "en", "ja", "th", "vi"]),
  display_mode: oneOf(["browser", "standalone"])
});

function cleanValue(spec, value) {
  if (spec.type === "boolean") return typeof value === "boolean" ? value : undefined;
  if (spec.type === "integer") return Number.isInteger(value) && value >= spec.min && value <= spec.max ? value : undefined;
  if (spec.type === "enum") return spec.values.includes(value) ? value : undefined;
  if (spec.type === "pattern") return typeof value === "string" && value.length <= spec.max && spec.pattern.test(value) ? value : undefined;
  if (spec.type === "location") return typeof value === "string" && value.length <= ANALYTICS_LIMITS.locationMax
    && /^https?:\/\/[^\s?#]+(?:\?(?:utm_(?:source|medium|campaign|content|term|id)=[A-Za-z0-9_.~-]{1,100}&?)+)?#\/[A-Z_]{1,24}$/.test(value)
    ? value : undefined;
  return undefined;
}

/**
 * Keeps only the listed event and its listed, well-formed parameters. Returns
 * the dropped parameter names so the local debug sink can report them.
 */
export function sanitizeAnalyticsEvent(name, params = {}) {
  const spec = Object.hasOwn(ANALYTICS_EVENTS, name) ? ANALYTICS_EVENTS[name] : null;
  if (!spec || name.length > ANALYTICS_LIMITS.nameMax) return Object.freeze({ ok: false, reason: "EVENT_NOT_LISTED", name, params: null, dropped: [] });
  const out = {}, dropped = [];
  for (const [key, value] of Object.entries(params && typeof params === "object" ? params : {})) {
    const rule = spec[key] ?? ANALYTICS_COMMON_PARAMS[key];
    const clean = rule ? cleanValue(rule, value) : undefined;
    if (clean === undefined) { if (value !== undefined) dropped.push(key); continue; }
    out[key] = clean;
  }
  if (Object.keys(out).length > ANALYTICS_LIMITS.paramsMax) return Object.freeze({ ok: false, reason: "TOO_MANY_PARAMS", name, params: null, dropped });
  return Object.freeze({ ok: true, reason: null, name, params: Object.freeze(out), dropped: Object.freeze(dropped) });
}

// ---- Traffic classes (plan §6): the first match wins. ------------------------

// Query parameters a real player can arrive with. Any other parameter is a
// QA, review or developer switch, so the visit counts as internal traffic.
export const ANALYTICS_PLAYER_QUERY_KEYS = Object.freeze(["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term",
  "utm_id", "gclid", "fbclid", "friends", "cm_link", "code", "state", "error", "error_code", "error_description", "lang"]);
export const ANALYTICS_AUTOMATION_GLOBALS = Object.freeze(["__CHAMPIONSHIP_FRIENDS_PLAYTEST__", "__CHAMPIONSHIP_PARTNER_LIFE__",
  "__CHAMPIONSHIP_SUPABASE_CONFIG__"]);
export const ANALYTICS_TRAFFIC_CLASSES = Object.freeze(["dev", "automation", "internal", "friends_playtest", "public_player"]);

function queryKeys(search) {
  try { return [...new URLSearchParams(typeof search === "string" ? search : "").keys()]; } catch { return []; }
}
/** True when the URL asks to mark this device as internal (?analytics=internal). */
export function analyticsInternalMarkRequested(search) {
  try { return new URLSearchParams(typeof search === "string" ? search : "").get("analytics") === "internal"; } catch { return false; }
}

/**
 * dev        — not the approved public site (loopback, desktop file, preview hosts): never measured.
 * automation — a browser driven by a test (navigator.webdriver) or a page that injected a test global: never measured, never asked.
 * internal   — QA/review query switches or a device marked with ?analytics=internal: measured with traffic_type=internal.
 * friends_playtest / public_player — the two player populations, reported apart.
 */
export function classifyAnalyticsTraffic({ approvedPublic = false, webdriver = false, injectedGlobal = false, search = "",
  internalDevice = false, friendsActive = false } = {}) {
  if (approvedPublic !== true) return "dev";
  if (webdriver === true || injectedGlobal === true) return "automation";
  const keys = queryKeys(search);
  if (internalDevice === true || analyticsInternalMarkRequested(search) || keys.some(key => !ANALYTICS_PLAYER_QUERY_KEYS.includes(key))) return "internal";
  if (friendsActive === true) return "friends_playtest";
  return "public_player";
}

// ---- First touch (plan §8.1) -------------------------------------------------

const UTM_KEYS = Object.freeze({ source: "utm_source", medium: "utm_medium", campaign: "utm_campaign", content: "utm_content",
  term: "utm_term", id: "utm_id" });
const UTM_VALUE = /^[A-Za-z0-9_.~-]{1,100}$/;

/** Allowlisted utm_* values (each [A-Za-z0-9_.~-], ≤ 100) plus whether a click id was present; null when the URL has none. */
export function parseAnalyticsFirstTouch(search) {
  let params;
  try { params = new URLSearchParams(typeof search === "string" ? search : ""); } catch { return null; }
  const touch = {};
  for (const [field, key] of Object.entries(UTM_KEYS)) {
    const value = params.get(key);
    if (typeof value === "string" && UTM_VALUE.test(value)) touch[field] = value.toLowerCase();
  }
  const hasGclid = params.has("gclid"), hasFbclid = params.has("fbclid");
  if (!Object.keys(touch).length && !hasGclid && !hasFbclid) return null;
  return Object.freeze({ ...touch, hasGclid, hasFbclid });
}

/** The utm_* query to append to the first page_view's page_location (never any other parameter). */
export function analyticsTouchQuery(touch) {
  if (!touch) return "";
  const parts = Object.entries(UTM_KEYS).filter(([field]) => typeof touch[field] === "string" && UTM_VALUE.test(touch[field]))
    .map(([field, key]) => `${key}=${touch[field]}`);
  return parts.length ? `?${parts.join("&")}` : "";
}

// ---- Days in Asia/Taipei (retention keys) -----------------------------------

const TAIPEI_OFFSET_MS = 8 * 3600 * 1000;
/** YYYY-MM-DD of an epoch time in Asia/Taipei (UTC+8, no daylight saving). */
export function analyticsTaipeiDay(epochMs) {
  if (!Number.isFinite(epochMs)) return null;
  return new Date(epochMs + TAIPEI_OFFSET_MS).toISOString().slice(0, 10);
}
/** Whole days from one YYYY-MM-DD to another; null when either is malformed. */
export function analyticsDaysBetween(fromDay, toDay) {
  const parse = day => typeof day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(day) ? Date.parse(`${day}T00:00:00Z`) : NaN;
  const a = parse(fromDay), b = parse(toDay);
  return Number.isFinite(a) && Number.isFinite(b) ? Math.round((b - a) / 86400000) : null;
}
/** ISO week YYYY-Www of a YYYY-MM-DD day. */
export function analyticsIsoWeek(day) {
  const time = typeof day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(day) ? Date.parse(`${day}T00:00:00Z`) : NaN;
  if (!Number.isFinite(time)) return null;
  const date = new Date(time), weekday = (date.getUTCDay() + 6) % 7;
  date.setUTCDate(date.getUTCDate() - weekday + 3);
  const year = date.getUTCFullYear(), firstThursday = new Date(Date.UTC(year, 0, 4));
  const week = 1 + Math.round(((date - firstThursday) / 86400000 - 3 + ((firstThursday.getUTCDay() + 6) % 7)) / 7);
  return `${year}-W${String(week).padStart(2, "0")}`;
}

/** A sanitized error code: UPPER_SNAKE when the error carries one, else its constructor name, else OTHER. */
export function analyticsErrorCode({ code = null, errorName = null } = {}) {
  if (typeof code === "string" && /^[A-Z0-9_]{1,48}$/.test(code) && code !== "OTHER") return code;
  if (typeof errorName === "string" && /^[A-Za-z0-9_]{1,48}$/.test(errorName)) return errorName;
  return "OTHER";
}
