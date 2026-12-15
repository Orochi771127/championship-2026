// Player analytics bridge (Owner 2026-12-10, plan §4–§7, event dictionary phase P1).
//
// Watches seams the game already has — the screen observer, the raising
// observer, the local diagnostics recorder and page visibility — and turns
// them into dictionary events. It only reads: it never changes game state,
// timing, randomness or the save, it adds no timer, and every callback is
// wrapped so a failure here cannot reach the game. Events leave through one
// `sink`, and only when the traffic class may be measured, a measurement id is
// configured (or the local debug mode is on), and the player granted analytics.
// Phase P1 ships no network sink: the only sink is the local debug recorder.

import {
  ANALYTICS_LIMITS,
  ANALYTICS_LOAD_ERROR_CODES,
  ANALYTICS_SCHEMA,
  analyticsDaysBetween,
  analyticsErrorCode,
  analyticsIsoWeek,
  analyticsLoadBucket,
  analyticsModeOfScreen,
  analyticsTaipeiDay,
  analyticsTouchQuery,
  sanitizeAnalyticsEvent
} from "../online/playerAnalyticsCore.js";

const MEASURED = new Set(["internal", "friends_playtest", "public_player"]);
const LOAD_AREA = Object.freeze({ raising: "ranch", hunt: "hunt", battle: "battle" });
const APP_HIDDEN_MIN_VISIBLE_MS = 30000;

/** Collects sanitized events in memory for local tests (?analyticsDebug=1 on a development host). Never sends. */
export function createAnalyticsDebugSink({ limit = ANALYTICS_LIMITS.perPage } = {}) {
  const events = [];
  return Object.freeze({
    events,
    sink(event) { if (events.length < limit) events.push(event); }
  });
}

export function createPlayerAnalyticsBridge({
  app,
  consent,
  currentView = () => app?.getScreen?.() ?? "TITLE",
  lessonOf = () => null,
  traffic = "dev",
  configured = false,
  debug = false,
  build = "source",
  locale = () => "zh-Hant",
  displayMode = () => "browser",
  origin = "",
  pathname = "/",
  firstTouch = null,
  sink = null,
  now = () => globalThis.performance.now(),
  win = globalThis.window,
  doc = globalThis.document
} = {}) {
  if (!consent || typeof consent.analyticsGranted !== "function") throw new TypeError("ANALYTICS_CONSENT_STORE_REQUIRED");
  const measurable = debug === true || (MEASURED.has(traffic) && configured === true);
  const trafficClass = MEASURED.has(traffic) ? traffic : "internal";
  const counts = new Map();
  const cleanups = [];
  let sent = 0, dropped = 0, firstPageView = true, disposed = false;
  let pendingOpen = null;
  // Visible time: a running total that stops while the page is hidden.
  let visibleTotal = 0, visibleSince = doc?.visibilityState === "hidden" ? null : now(), lastHiddenAt = -Infinity;
  const visibleMs = () => visibleTotal + (visibleSince === null ? 0 : now() - visibleSince);
  let view = null, mode = null, modeStart = 0;
  let tutorialSession, tutorialStage, tutorialLesson = 0, tutorialStart = null, tutorialBattle = "unknown";
  const loadStarts = new Map();

  const active = () => !disposed && measurable && consent.analyticsGranted();
  function userContext() {
    const record = consent.read();
    const firstWeek = analyticsIsoWeek(record.firstPlayDay);
    const touch = record.firstTouch ?? {};
    const properties = { traffic_class: trafficClass, analytics_schema: ANALYTICS_SCHEMA };
    if (record.playerOrigin) properties.player_origin = record.playerOrigin;
    if (firstWeek) properties.first_play_week = firstWeek;
    for (const field of ["source", "medium", "campaign"]) {
      if (typeof touch[field] === "string") properties[`first_utm_${field}`] = touch[field].slice(0, ANALYTICS_LIMITS.userPropertyMax);
    }
    return Object.freeze({ userId: record.analyticsId, properties: Object.freeze(properties) });
  }
  function emit(name, params = {}) {
    if (!active()) { dropped += 1; return false; }
    const cap = ANALYTICS_LIMITS[name];
    const count = counts.get(name) ?? 0;
    if (sent >= ANALYTICS_LIMITS.perPage || (Number.isInteger(cap) && count >= cap)) { dropped += 1; return false; }
    let localeValue = "zh-Hant", display = "browser";
    try { localeValue = locale(); } catch {}
    try { display = displayMode(); } catch {}
    const common = { app_build: build, traffic_class: trafficClass, ui_locale: localeValue, display_mode: display,
      ...(trafficClass === "internal" ? { traffic_type: "internal" } : {}) };
    const clean = sanitizeAnalyticsEvent(name, { ...params, ...common });
    if (!clean.ok) { dropped += 1; return false; }
    counts.set(name, count + 1); sent += 1;
    try { sink?.(Object.freeze({ name, params: clean.params, dropped: clean.dropped, user: userContext() })); } catch {}
    return true;
  }
  const guard = fn => (...args) => { try { return fn(...args); } catch { return undefined; } };

  // ---- Screens, overlays and modes ------------------------------------------
  function closeMode(reason) {
    if (!mode) return;
    emit("mode_exit", { game_mode: mode, active_seconds: Math.max(0, Math.round((visibleMs() - modeStart) / 1000)), exit_reason: reason });
    mode = null;
  }
  const refresh = guard(() => {
    if (disposed) return;
    // The screen observer also fires on every Hunt and Battle frame: an unchanged view costs one comparison.
    const next = currentView();
    if (typeof next !== "string" || next === view) return;
    view = next;
    checkTutorial();
    const nextMode = analyticsModeOfScreen(next);
    if (nextMode !== mode) {
      closeMode(next === "TITLE" ? "title_return" : "navigate");
      if (nextMode) { mode = nextMode; modeStart = visibleMs(); emit("mode_enter", { game_mode: mode }); }
    }
    const query = firstPageView ? analyticsTouchQuery(firstTouch) : "";
    if (emit("page_view", { page_title: next, page_location: `${origin}${pathname}${query}#/${next}` })) firstPageView = false;
  });

  // ---- Tutorial (checkpoint stage changes, read without touching gameplay) ----
  function checkTutorial() {
    const session = app?.getSession?.() ?? null;
    const opening = app?.getOpeningState?.() ?? null;
    const stage = opening?.version === 2 ? opening.checkpoint?.stage ?? null : null;
    if (session !== tutorialSession) {
      // Declining or finishing the tutorial restores the real ranch the way
      // Continue does, so the session changes in the same step: that end is
      // still reported against the stage before it.
      const ending = (stage === "declined" || stage === "completed") && typeof tutorialStage === "string"
        && !["declined", "completed"].includes(tutorialStage);
      tutorialSession = session;
      if (!ending) {
        // A new game or a continued save: its stage is the baseline. Only a
        // waiting invitation is reported, because it is on screen now.
        tutorialStage = stage;
        tutorialLesson = stage ? (lessonOf(stage)?.index ?? -1) + 1 : 0; tutorialStart = null; tutorialBattle = "unknown";
        if (stage === "invitation") { tutorialLesson = 0; emit("tutorial_offer"); }
        return;
      }
    }
    if (stage === tutorialStage) return;
    const previous = tutorialStage;
    tutorialStage = stage;
    if (!stage) return;
    if (stage === "invitation") { tutorialLesson = 0; tutorialStart = null; tutorialBattle = "unknown"; emit("tutorial_offer"); return; }
    if (stage === "declined") {
      emit("tutorial_skip", previous === "invitation" ? { skip_point: "invitation", lesson_index: 0 }
        : { skip_point: "mid_tutorial", lesson_index: Math.max(0, Math.min(10, tutorialLesson)) });
      return;
    }
    if (stage === "completed") {
      emit("tutorial_complete", { tutorial_active_seconds: tutorialStart === null ? 0 : Math.round((visibleMs() - tutorialStart) / 1000),
        tutorial_battle: tutorialBattle });
      return;
    }
    if (previous === "invitation") { tutorialStart = visibleMs(); emit("tutorial_begin"); }
    const result = /^battle-result-(win|loss|draw)$/.exec(stage);
    if (result) tutorialBattle = result[1];
    const lesson = lessonOf(stage);
    const index = lesson ? lesson.index + 1 : 0;
    if (index > tutorialLesson) { tutorialLesson = index; emit("tutorial_progress", { lesson_index: index, lesson_stage: stage }); }
  }

  // ---- Local diagnostics rows (already sanitized by runtimeRecoveryDiagnostics) ----
  const observeDiagnostic = guard(row => {
    if (!row || disposed) return;
    const area = LOAD_AREA[row.area] ?? null;
    if (row.type === "LOAD" && area) {
      const starting = (row.stage === "engine" && row.phase === "start") || (row.area === "raising" && row.stage === "loading");
      if (starting && !loadStarts.has(row.area)) loadStarts.set(row.area, row.elapsedMs);
      else if (row.stage === "ready" && loadStarts.has(row.area)) {
        emit("screen_load_complete", { load_area: area, load_ms_bucket: analyticsLoadBucket(row.elapsedMs - loadStarts.get(row.area)) });
        loadStarts.delete(row.area);
      }
      return;
    }
    const loadError = (loadArea, code) => emit("load_error", { load_area: loadArea,
      error_code: ANALYTICS_LOAD_ERROR_CODES.includes(code) ? code : "OTHER" });
    if (row.type === "LOAD_FAILED") { loadStarts.delete(row.area); loadError(area ?? "screen", row.code); }
    else if (row.type === "CONTINUE_FAILED") loadError("continue", "CONTINUE_FAILED");
    else if (row.type === "ASSET_FAILED") loadError("asset", "ASSET_FAILED");
    else if (row.type === "CONTEXT_LOST") loadError("gpu", "WEBGL_CONTEXT_LOST");
    else if (row.type === "ERROR" || row.type === "REJECTION") {
      emit("app_error", { error_kind: row.type === "ERROR" ? "error" : "rejection", error_code: analyticsErrorCode(row) });
    }
  });

  // ---- Lifecycle -------------------------------------------------------------
  function openPayload(entry) {
    const record = consent.markFirstPlay();
    const days = analyticsDaysBetween(record.firstPlayDay, analyticsTaipeiDay(Date.now()));
    let hasSave = false;
    try { hasSave = app?.inspectSave?.()?.present === true; } catch {}
    return { has_save: hasSave, entry, ...(Number.isInteger(days) && days >= 0 ? { days_since_first_play: days } : {}) };
  }
  const noteOpen = guard(({ entry = "title" } = {}) => {
    if (active()) { emit("game_open", openPayload(entry)); pendingOpen = null; }
    else pendingOpen = { entry };
  });
  /** The player granted analytics on `surface`; the visit that was waiting for it is counted now. */
  const noteConsentGranted = guard(surface => {
    if (!active()) return;
    emit("analytics_consent", { marketing_granted: false, consent_surface: surface });
    if (pendingOpen) { const entry = pendingOpen.entry; pendingOpen = null; emit("game_open", openPayload(entry)); }
    firstPageView = true; view = null; mode = null; refresh();
  });
  const noteNewGame = guard(({ overwroteSave = false, eggElement = null } = {}) => {
    emit("game_new_start", { overwrote_save: overwroteSave === true, ...(eggElement ? { egg_element: eggElement } : {}) });
  });
  const noteContinue = guard(({ restoredBackup = false } = {}) => { emit("game_continue", { restored_backup: restoredBackup === true }); });

  const onVisibility = guard(() => {
    if (doc?.visibilityState === "hidden") {
      if (visibleSince !== null) { visibleTotal += now() - visibleSince; visibleSince = null; }
      if (visibleTotal - lastHiddenAt >= APP_HIDDEN_MIN_VISIBLE_MS) {
        lastHiddenAt = visibleTotal;
        emit("app_hidden", { session_active_seconds: Math.round(visibleTotal / 1000), ...(mode ? { game_mode: mode } : {}) });
      }
    } else if (visibleSince === null) visibleSince = now();
  });
  const onPageHide = guard(() => { closeMode("page_hidden"); view = null; });
  const onPageShow = guard(event => { if (event?.persisted) refresh(); });
  const listen = (target, type, fn) => { target?.addEventListener?.(type, fn); cleanups.push(() => target?.removeEventListener?.(type, fn)); };
  listen(doc, "visibilitychange", onVisibility);
  listen(win, "pagehide", onPageHide);
  listen(win, "pageshow", onPageShow);
  try { const stop = app?.subscribeScreen?.(refresh); if (typeof stop === "function") cleanups.push(stop); } catch {}
  try { const stop = app?.subscribeRaising?.(guard(checkTutorial)); if (typeof stop === "function") cleanups.push(stop); } catch {}

  return Object.freeze({
    refresh,
    observeDiagnostic,
    noteOpen,
    noteConsentGranted,
    noteNewGame,
    noteContinue,
    /** Counts for tests and the local debug view; never includes event contents. */
    inspect: () => Object.freeze({ measurable, trafficClass: traffic, active: active(), sent, dropped, view, mode }),
    dispose() { if (disposed) return; disposed = true; for (const cleanup of cleanups.splice(0)) { try { cleanup(); } catch {} } }
  });
}
