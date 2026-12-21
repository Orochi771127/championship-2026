// Player analytics bridge (Owner 2026-12-10 & Phase 01 Playtest 2026-12-15).
//
// Read-only observer sitting at the app shell boundary. Turns existing screen,
// raising/tutorial, milestone, save, and diagnostics observations into the
// allowlisted Phase 01 18-event stream + supporting mode/heartbeat telemetry.
// - Never mutates game state, RNG, or the canonical save.
// - Enforces per-page caps, event_id deduplication, 30-min inactivity session
//   rollover, and 60s visible foreground heartbeat so sudden tab close / iOS
//   Jetsam never erases session duration.

import {
  ANALYTICS_LIMITS,
  ANALYTICS_LOAD_ERROR_CODES,
  ANALYTICS_SCHEMA,
  ANALYTICS_SCREEN_IDS,
  analyticsBytesBucket,
  analyticsDaysBetween,
  analyticsErrorCode,
  analyticsIsoWeek,
  analyticsLoadBucket,
  analyticsModeOfScreen,
  analyticsTaipeiDay,
  analyticsTouchQuery,
  classifyDeviceClass,
  classifySaveErrorCode,
  generateAnalyticsUuid,
  sanitizeAnalyticsEvent,
  sanitizeUserProperties,
  analyticsBattleOutcome
} from "../online/playerAnalyticsCore.js";

const LOAD_AREA = Object.freeze({ raising: "ranch", hunt: "hunt", battle: "battle" });
const DEFAULT_HEARTBEAT_MS = 60_000;
const DEFAULT_SESSION_TIMEOUT_MS = 1_800_000;
const SESSION_END_MIN_VISIBLE_MS = 5_000;

/** Local-only memory sink for tests and ?analyticsDebug=1 on development hosts. */
export function createAnalyticsDebugSink({ max = ANALYTICS_LIMITS.perPage } = {}) {
  const list = [];
  return Object.freeze({
    sink(event) {
      if (list.length >= max) return false;
      list.push(event);
      return true;
    },
    events: () => Object.freeze([...list]),
    clear: () => { list.length = 0; }
  });
}

function stageLabelOf(speciesIndex) {
  if (!Number.isInteger(speciesIndex)) return "OTHER";
  if (speciesIndex >= 20 && speciesIndex <= 42) return "B2";
  if (speciesIndex >= 43 && speciesIndex <= 105) return "GR";
  if (speciesIndex >= 106 && speciesIndex <= 172) return "MA";
  if (speciesIndex >= 173 && speciesIndex <= 210) return "AW";
  if (speciesIndex >= 211) return "UL";
  return "OTHER";
}

export function createPlayerAnalyticsBridge({
  app,
  consent,
  currentView,
  lessonOf = () => null,
  traffic = "dev",
  configured = false,
  debug = false,
  build = "source",
  locale = () => "zh-Hant",
  displayMode = () => "browser",
  viewportWidth = () => globalThis.window?.innerWidth ?? 375,
  origin = "",
  pathname = "/",
  firstTouch = null,
  heartbeatMs = DEFAULT_HEARTBEAT_MS,
  sessionTimeoutMs = DEFAULT_SESSION_TIMEOUT_MS,
  sink = null,
  onFlush = null,
  now = () => globalThis.performance?.now?.() ?? Date.now(),
  wallNow = () => Date.now(),
  doc = globalThis.document,
  win = globalThis.window
} = {}) {
  const measurable = (configured && ["internal", "friends_playtest", "public_player"].includes(traffic))
    || (debug && traffic === "dev");
  const active = () => measurable && !disposed && consent.analyticsGranted();

  let disposed = false, sent = 0, dropped = 0, view = null, mode = null, modeAt = 0;
  let visibleSince = doc?.visibilityState === "hidden" ? null : now(), visibleTotal = 0;
  let lastSessionEndAt = -Infinity, lastHeartbeatAt = 0, lastActivityWallMs = wallNow();
  let sessionId = generateAnalyticsUuid(), sessionStartedWallMs = wallNow();
  let firstPageView = true, pendingOpen = null;
  let tutorialStage = null, tutorialLesson = 0, tutorialStart = null, tutorialBattle = "none", tutorialSkippedAny = false;
  let lastEggElement = null;
  let firstBattleSessionId = null;
  const counts = { load_error: 0, runtime_error: 0, save_success: 0, save_error: 0, stage_result: 0 };
  const loadStarts = new Map(), cleanups = [];
  let heartbeatTimer = null;

  const guard = fn => (...args) => { try { return fn(...args); } catch { return undefined; } };
  const visibleMs = () => visibleTotal + (visibleSince === null ? 0 : Math.max(0, now() - visibleSince));
  const sessionActiveSec = () => Math.max(0, Math.round(visibleMs() / 1000));

  function ensureFreshSession() {
    const t = wallNow();
    if (t - lastActivityWallMs >= sessionTimeoutMs) {
      sessionId = generateAnalyticsUuid();
      sessionStartedWallMs = t;
      visibleTotal = 0;
      visibleSince = doc?.visibilityState === "hidden" ? null : now();
      lastHeartbeatAt = 0;
      lastSessionEndAt = -Infinity;
    }
    lastActivityWallMs = t;
  }

  function emit(name, params = {}, { eventId = null } = {}) {
    if (!active()) return false;
    ensureFreshSession();
    const limit = counts[name] !== undefined ? ANALYTICS_LIMITS[name] : null;
    const own = name === "stage_result";
    if ((!own && sent >= ANALYTICS_LIMITS.perPage) || (limit !== null && counts[name] >= limit)) {
      dropped += 1;
      return false;
    }
    const record = consent.read();
    const effectiveTraffic = traffic === "dev" ? "public_player" : traffic;
    const common = {
      analytics_schema: ANALYTICS_SCHEMA,
      app_build: build,
      locale: locale(),
      display_mode: displayMode(),
      device_class: classifyDeviceClass(viewportWidth()),
      traffic_class: effectiveTraffic,
      ...(traffic === "internal" ? { traffic_type: "internal" } : {})
    };
    const sanitized = sanitizeAnalyticsEvent(name, params, common, {
      eventId,
      sessionId,
      anonPlayerId: record.analyticsId,
      appVersion: build,
      nowMs: wallNow(),
      trafficClass: effectiveTraffic,
      playerOrigin: record.playerOrigin
    });
    if (!sanitized) { dropped += 1; return false; }
    const user = Object.freeze({
      userId: record.analyticsId,
      properties: sanitizeUserProperties({
        trafficClass: effectiveTraffic,
        playerOrigin: record.playerOrigin,
        firstPlayWeek: analyticsIsoWeek(record.firstPlayDay),
        firstTouch: record.firstTouch
      })
    });
    const event = Object.freeze({ ...sanitized, user });
    if (typeof sink === "function") { try { sink(event); } catch {} }
    if (!own) sent += 1;
    if (limit !== null) counts[name] += 1;
    return true;
  }

  function closeMode(reason) {
    if (!mode) return;
    emit("mode_exit", { game_mode: mode, active_seconds: Math.max(0, Math.round((visibleMs() - modeAt) / 1000)), exit_reason: reason });
    mode = null;
  }

  function maybeHeartbeat() {
    if (!active() || doc?.visibilityState === "hidden") return;
    const elapsed = visibleMs();
    if (elapsed - lastHeartbeatAt >= heartbeatMs) {
      lastHeartbeatAt = elapsed;
      const sec = Math.max(1, Math.round(elapsed / 1000));
      emit("session_heartbeat", {
        active_seconds: sec,
        ...(mode ? { game_mode: mode } : {}),
        ...(view && ANALYTICS_SCREEN_IDS.includes(view) ? { screen_id: view } : {})
      });
    }
  }

  function pageLocationForView() {
    if (!origin) return null;
    const query = firstPageView ? analyticsTouchQuery(firstTouch) : "";
    firstPageView = false;
    return `${origin}${pathname}${query}`;
  }

  const refresh = guard(() => {
    if (!active()) return;
    maybeHeartbeat();
    const next = typeof currentView === "function" ? currentView() : app?.getScreen?.();
    if (!ANALYTICS_SCREEN_IDS.includes(next) || next === view) return;
    const prevMode = mode, nextMode = analyticsModeOfScreen(next);
    view = next;
    const pageLocation = pageLocationForView();
    emit("page_view", { screen_id: next, ...(pageLocation ? { page_location: pageLocation } : {}) });
    if (nextMode !== prevMode) {
      if (prevMode) closeMode(next === "TITLE" ? "title" : "navigate");
      if (nextMode) {
        mode = nextMode;
        modeAt = visibleMs();
        emit("mode_enter", { game_mode: nextMode, ...(prevMode ? { previous_mode: prevMode } : {}) });
      }
    }
  });

  // ---- Interactive tutorial progression ----
  function checkTutorial() {
    const tutorial = app?.getInteractiveTutorial?.();
    const stage = tutorial?.stage ?? null;
    if (!stage || stage === tutorialStage) return;
    const prev = tutorialStage;
    tutorialStage = stage;
    if (stage === "invitation") { tutorialLesson = 0; tutorialStart = null; tutorialBattle = "none"; tutorialSkippedAny = false; emit("tutorial_offer"); return; }
    if (stage === "declined") { tutorialSkippedAny = true; emit("tutorial_skip", { skip_point: prev === "invitation" ? "invitation" : "mid_tutorial", lesson_index: tutorialLesson }); return; }
    if (stage === "completed") {
      if (consent.claimMilestone("tutorial")) {
        emit("tutorial_complete", {
          tutorial_battle: tutorialBattle,
          active_seconds: tutorialStart === null ? sessionActiveSec() : Math.max(0, Math.round((visibleMs() - tutorialStart) / 1000)),
          skipped_any: tutorialSkippedAny
        });
      }
      return;
    }
    if (tutorialStart === null) { tutorialStart = visibleMs(); emit("tutorial_begin"); }
    const result = /^battle-result-(win|loss|draw)$/.exec(stage);
    if (result) tutorialBattle = result[1];
    const lesson = lessonOf(stage);
    const index = lesson ? lesson.index + 1 : 0;
    if (index > tutorialLesson) { tutorialLesson = index; emit("tutorial_progress", { lesson_index: index, lesson_stage: stage }); }
  }

  // ---- Milestone events (Phase 01 required funnel) ----
  const observeMilestone = guard(event => {
    if (!event || disposed || !active()) return;
    if (event.type === "hatch") {
      if (consent.claimMilestone("hatch")) {
        emit("first_hatch", {
          ...(event.eggElement || lastEggElement ? { egg_element: event.eggElement ?? lastEggElement } : {}),
          in_tutorial: event.inTutorial === true,
          elapsed_session_sec: sessionActiveSec()
        });
      }
      return;
    }
    if (event.type === "hunt_start") {
      if (consent.claimMilestone("hunt")) {
        emit("first_hunt_start", {
          hunt_kind: event.tutorial === true ? "tutorial" : "normal",
          ...(typeof event.gateId === "string" ? { gate_id: event.gateId.slice(0, 64) } : {})
        });
      }
      return;
    }
    if (event.type === "capture_success") {
      if (consent.claimMilestone("capture")) {
        emit("first_capture_success", {
          hunt_kind: event.tutorial === true ? "tutorial" : "normal",
          caught_count: Math.max(1, Number(event.count) || 1),
          elapsed_session_sec: sessionActiveSec()
        });
      }
      return;
    }
    if (event.type === "evolution") {
      if (consent.claimMilestone("evolve")) {
        const record = consent.read();
        const days = analyticsDaysBetween(record.firstPlayDay, analyticsTaipeiDay(wallNow())) ?? 0;
        emit("first_evolution", {
          target_stage: stageLabelOf(event.targetSpeciesIndex),
          days_since_first_play: days,
          elapsed_session_sec: sessionActiveSec()
        });
      }
      return;
    }
    if (event.type === "battle_start") {
      noteBattleStart({ battleMode: event.battleMode ?? "other" });
      return;
    }
    if (event.type === "battle_complete") {
      noteBattleComplete({
        battleMode: event.battleMode ?? "other",
        outcome: event.outcome ?? "win",
        activeSeconds: event.activeSeconds ?? 0
      });
      return;
    }
    if (event.type === "core_loop_complete") {
      if (consent.claimMilestone("core_loop")) {
        const ms = consent.read().milestones;
        emit("core_loop_complete", {
          elapsed_session_sec: sessionActiveSec(),
          has_capture: ms.capture === true || event.hasCapture === true,
          has_hatch: ms.hatch === true || event.hasHatch === true
        });
      }
    }
  });

  // ---- Save port status (save_success / save_error) ----
  let lastSaveRevision = -1, lastSavePhase = null;
  const observeSaveStatus = guard(status => {
    if (!status || disposed || !active()) return;
    if (status.phase === "SAVED" && (status.revision !== lastSaveRevision || lastSavePhase !== "SAVED")) {
      lastSaveRevision = status.revision;
      lastSavePhase = "SAVED";
      emit("save_success", {
        save_reason: status.reason ?? "auto",
        bytes_bucket: analyticsBytesBucket(status.bytes ?? 0)
      });
    } else if (status.phase === "SAVE_FAILED") {
      lastSavePhase = "SAVE_FAILED";
      emit("save_error", {
        error_code: classifySaveErrorCode(status),
        save_reason: status.reason ?? "auto"
      });
    }
  });

  // ---- Local diagnostics rows (load_error / screen_load_complete / runtime_error) ----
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
    const loadError = (loadArea, code) => emit("load_error", {
      load_area: loadArea,
      error_code: ANALYTICS_LOAD_ERROR_CODES.includes(code) ? code : "OTHER"
    });
    if (row.type === "LOAD_FAILED") {
      loadStarts.delete(row.area);
      const a = area ?? "screen";
      loadError(a, row.code);
      emit("runtime_error", { error_kind: "load_failed", load_area: a, error_code: analyticsErrorCode(row) });
    } else if (row.type === "CONTINUE_FAILED") {
      loadError("continue", "CONTINUE_FAILED");
      emit("runtime_error", { error_kind: "continue_failed", load_area: "continue", error_code: "CONTINUE_FAILED" });
    } else if (row.type === "ASSET_FAILED") {
      loadError("asset", "ASSET_FAILED");
    } else if (row.type === "CONTEXT_LOST") {
      loadError("gpu", "WEBGL_CONTEXT_LOST");
      emit("runtime_error", { error_kind: "context_lost", load_area: "gpu", error_code: "WEBGL_CONTEXT_LOST" });
    } else if (row.type === "ERROR" || row.type === "REJECTION") {
      emit("runtime_error", {
        error_kind: row.type === "ERROR" ? "error" : "rejection",
        load_area: area ?? "screen",
        error_code: analyticsErrorCode(row)
      });
    }
  });

  // ---- Lifecycle & Explicit Action Notes ----
  function openPayload(entry) {
    const record = consent.markFirstPlay();
    const days = analyticsDaysBetween(record.firstPlayDay, analyticsTaipeiDay(wallNow()));
    let hasSave = false;
    try { hasSave = app?.inspectSave?.()?.present === true; } catch {}
    return {
      has_save: hasSave,
      entry,
      ...(record.playerOrigin ? { player_origin: record.playerOrigin } : {}),
      ...(Number.isInteger(days) && days >= 0 ? { days_since_first_play: days } : {})
    };
  }

  const noteOpen = guard(({ entry = "title" } = {}) => {
    if (active()) { emit("game_open", openPayload(entry)); pendingOpen = null; }
    else pendingOpen = { entry };
  });

  const noteConsentGranted = guard(surface => {
    if (!active()) return;
    emit("analytics_consent", { marketing_granted: false, consent_surface: surface });
    if (pendingOpen) { const entry = pendingOpen.entry; pendingOpen = null; emit("game_open", openPayload(entry)); }
    firstPageView = true; view = null; mode = null; refresh();
  });

  const noteEggSelected = guard(({ eggElement = null, eggSpeciesIndex = null } = {}) => {
    if (eggElement) lastEggElement = eggElement;
    emit("egg_selected", {
      ...(eggElement ? { egg_element: eggElement } : {}),
      ...(Number.isInteger(eggSpeciesIndex) ? { egg_species_index: eggSpeciesIndex } : {})
    });
  });

  const noteNewGame = guard(({ overwroteSave = false, eggElement = null } = {}) => {
    if (eggElement) lastEggElement = eggElement;
    emit("new_game_start", { overwrote_save: overwroteSave === true, ...(eggElement ? { egg_element: eggElement } : {}) });
  });

  const noteContinue = guard(({ restoredBackup = false } = {}) => {
    emit("game_continue", { restored_backup: restoredBackup === true });
  });

  const noteBattleStart = guard(({ battleMode = "other" } = {}) => {
    if (!active()) return;
    const ordinal = consent.recordBattleStartOrdinal();
    if (ordinal === 1) {
      firstBattleSessionId = sessionId;
      emit("first_battle_start", { battle_mode: battleMode, elapsed_session_sec: sessionActiveSec() });
    } else if (ordinal === 2) {
      emit("second_battle_start", { battle_mode: battleMode, same_session: firstBattleSessionId === sessionId });
    }
  });

  const noteBattleComplete = guard(({ battleMode = "other", outcome = "win", activeSeconds = 0 } = {}) => {
    if (!active()) return;
    if (consent.claimMilestone("battle_complete")) {
      emit("first_battle_complete", {
        battle_mode: battleMode,
        battle_outcome: analyticsBattleOutcome(outcome),
        active_seconds: Math.max(0, Math.round(Number(activeSeconds) || 0))
      });
    }
  });

  /** STAGE_RESULT_20261222: every finished main-line fight, not only the first. `guard` keeps a fault here out of the game. */
  const noteStageResult = guard(({ stageId, tier = "NORMAL", outcome = "lose", activeSeconds = 0, firstClear = false } = {}) => {
    emit("stage_result", {
      stage_id: stageId,
      stage_tier: tier,
      battle_outcome: analyticsBattleOutcome(outcome),
      active_seconds: Math.max(0, Math.round(Number(activeSeconds) || 0)),
      first_clear: firstClear === true
    });
  });

  const noteSaveResult = guard(({ ok = true, reason = "auto", bytes = 0, errorCode = "SAVE_FAILED" } = {}) => {
    if (ok) emit("save_success", { save_reason: reason, bytes_bucket: analyticsBytesBucket(bytes) });
    else emit("save_error", { error_code: errorCode, save_reason: reason });
  });

  const noteFeedbackSubmitted = guard(({ rating, category = "other", stageContext = "settings", hasNote = false, eventId = null } = {}) => {
    emit("feedback_submitted", { rating, category, stage_context: stageContext, has_note: hasNote === true }, { eventId });
  });

  const notePurchaseInterest = guard(({ offerId = "ranch_expansion_10", priceTierHint = "undecided" } = {}) => {
    emit("purchase_interest", { offer_id: offerId, price_tier_hint: priceTierHint });
  });

  function emitSessionEnd(reason) {
    const elapsed = visibleMs();
    if (elapsed - lastSessionEndAt >= SESSION_END_MIN_VISIBLE_MS || reason === "pagehide") {
      lastSessionEndAt = elapsed;
      emit("session_end", {
        active_seconds: Math.max(0, Math.round(elapsed / 1000)),
        ...(mode ? { last_mode: mode } : {}),
        end_reason: reason
      });
    }
    try { onFlush?.({ keepalive: true }); } catch {}
  }

  const onVisibility = guard(() => {
    if (doc?.visibilityState === "hidden") {
      if (visibleSince !== null) { visibleTotal += Math.max(0, now() - visibleSince); visibleSince = null; }
      emitSessionEnd("hidden");
    } else {
      ensureFreshSession();
      if (visibleSince === null) visibleSince = now();
    }
  });
  const onPageHide = guard(() => {
    if (visibleSince !== null) { visibleTotal += Math.max(0, now() - visibleSince); visibleSince = null; }
    closeMode("page_hidden");
    emitSessionEnd("pagehide");
    view = null;
  });
  const onPageShow = guard(event => {
    ensureFreshSession();
    if (visibleSince === null && doc?.visibilityState !== "hidden") visibleSince = now();
    if (event?.persisted) refresh();
  });

  const listen = (target, type, fn) => { target?.addEventListener?.(type, fn); cleanups.push(() => target?.removeEventListener?.(type, fn)); };
  listen(doc, "visibilitychange", onVisibility);
  listen(win, "pagehide", onPageHide);
  listen(win, "pageshow", onPageShow);

  if (typeof win?.setInterval === "function" && heartbeatMs > 0) {
    heartbeatTimer = win.setInterval(guard(maybeHeartbeat), heartbeatMs);
    cleanups.push(() => { if (heartbeatTimer !== null) { win.clearInterval(heartbeatTimer); heartbeatTimer = null; } });
  }

  try { const stop = app?.subscribeScreen?.(refresh); if (typeof stop === "function") cleanups.push(stop); } catch {}
  try { const stop = app?.subscribeRaising?.(guard(checkTutorial)); if (typeof stop === "function") cleanups.push(stop); } catch {}
  try { const stop = app?.subscribeMilestones?.(observeMilestone); if (typeof stop === "function") cleanups.push(stop); } catch {}
  try { const stop = app?.persistenceFacade?.()?.subscribe?.(observeSaveStatus); if (typeof stop === "function") cleanups.push(stop); } catch {}

  return Object.freeze({
    refresh,
    observeDiagnostic,
    observeMilestone,
    observeSaveStatus,
    noteOpen,
    noteConsentGranted,
    noteEggSelected,
    noteNewGame,
    noteContinue,
    noteBattleStart,
    noteBattleComplete,
    noteStageResult,
    noteSaveResult,
    noteFeedbackSubmitted,
    notePurchaseInterest,
    sessionContext: () => Object.freeze({
      sessionId,
      anonPlayerId: consent.read().analyticsId,
      appVersion: build,
      trafficClass: traffic === "dev" ? "public_player" : traffic,
      taipeiDay: analyticsTaipeiDay(wallNow()),
      locale: locale(),
      activeSeconds: sessionActiveSec(),
      startedAtMs: sessionStartedWallMs
    }),
    inspect: () => Object.freeze({ measurable, trafficClass: traffic, active: active(), sent, dropped, view, mode, sessionId }),
    dispose() {
      if (disposed) return;
      disposed = true;
      for (const cleanup of cleanups.splice(0)) { try { cleanup(); } catch {} }
    }
  });
}
