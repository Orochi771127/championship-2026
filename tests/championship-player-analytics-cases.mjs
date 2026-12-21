// Phase 01 Web Playtest Telemetry, Consent, Transport & Privacy Tests (2026-12-15).
//
// Verifies all 18 required operational events, strict PII rejection, event_id
// deduplication, Supabase outbox persistence & retry backoff, 60s heartbeat,
// 30-min session rollover, GA4 lazy load & cookie revoke, 5-locale privacy.html,
// and game RNG / save invariance.

import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

import {
  ANALYTICS_EVENTS,
  PHASE01_REQUIRED_EVENTS,
  analyticsBattleOutcome,
  classifyAnalyticsTraffic,
  generateAnalyticsUuid,
  isValidAnalyticsUuid,
  parseAnalyticsFirstTouch,
  resolveAnalyticsServiceConfig,
  sanitizeAnalyticsEvent
} from "../src/championship/online/playerAnalyticsCore.js";
import {
  ANALYTICS_POLICY_VERSION,
  createAnalyticsConsentStore,
  parseAnalyticsConsent
} from "../src/championship/online/playerAnalyticsConsent.js";
import {
  createCompositeAnalyticsTransport,
  createGa4Transport,
  createSupabaseTelemetryTransport,
  deleteGoogleAnalyticsCookies
} from "../src/championship/online/playerAnalyticsTransport.js";
import { analyticsPolicyHref } from "../src/championship/app/playerAnalyticsConsentUi.js";
import {
  CHAMPIONSHIP_ANALYTICS_CONSENT_KEY,
  CHAMPIONSHIP_ANALYTICS_OUTBOX_KEY,
  createChampionshipAnalyticsConsentPort,
  createChampionshipAnalyticsOutboxPort
} from "../src/championship/app/ChampionshipPersistentSavePort.js";
import {
  createAnalyticsDebugSink,
  createPlayerAnalyticsBridge
} from "../src/championship/app/playerAnalyticsBridge.js";
import { openPlaytestFeedbackDialog, resetPlaytestFeedbackCooldown } from "../src/championship/app/playtestFeedbackDialog.js";
import {PUBLIC_PLAYTEST_ORIGIN, PUBLIC_PLAYTEST_HOST, PUBLIC_PLAYTEST_HTML, PUBLIC_PLAYTEST_BASE_PATH } from "./lib/publicPlaytestUrl.mjs";

function memoryStorage() {
  const data = new Map();
  return {
    data,
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => { data.set(String(key), String(value)); },
    removeItem: key => { data.delete(key); }
  };
}

function fakeDoc() {
  const listeners = new Map();
  const makeEl = tag => {
    const el = {
      tagName: String(tag).toUpperCase(),
      className: "",
      dataset: {},
      attributes: new Map(),
      children: [],
      textContent: "",
      value: "",
      type: "",
      hidden: false,
      disabled: false,
      listeners: new Map(),
      setAttribute(k, v) { this.attributes.set(k, String(v)); },
      getAttribute(k) { return this.attributes.get(k) ?? null; },
      append(...nodes) { this.children.push(...nodes); },
      addEventListener(type, fn) {
        if (!this.listeners.has(type)) this.listeners.set(type, new Set());
        this.listeners.get(type).add(fn);
      },
      removeEventListener(type, fn) { this.listeners.get(type)?.delete(fn); },
      click() { for (const fn of this.listeners.get("click") ?? []) fn({}); }
    };
    return el;
  };
  return {
    visibilityState: "visible",
    head: makeEl("head"),
    body: makeEl("body"),
    cookie: "",
    createElement: makeEl,
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(fn);
    },
    removeEventListener(type, fn) { listeners.get(type)?.delete(fn); },
    dispatch(type, event = {}) { for (const fn of listeners.get(type) ?? []) fn(event); }
  };
}

function fakeWin() {
  const listeners = new Map();
  const timers = new Map();
  let nextTimerId = 1;
  return {
    innerWidth: 390,
    location: { hostname: PUBLIC_PLAYTEST_HOST },
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(fn);
    },
    removeEventListener(type, fn) { listeners.get(type)?.delete(fn); },
    dispatch(type, event = {}) { for (const fn of listeners.get(type) ?? []) fn(event); },
    setInterval(fn, ms) { const id = nextTimerId++; timers.set(id, { fn, ms }); return id; },
    clearInterval(id) { timers.delete(id); },
    triggerIntervals() { for (const { fn } of [...timers.values()]) fn(); }
  };
}

test("all 18 Phase 01 required operational events are defined in the strict allowlist", () => {
  assert.equal(PHASE01_REQUIRED_EVENTS.length, 18);
  for (const name of PHASE01_REQUIRED_EVENTS) {
    assert.ok(Object.prototype.hasOwnProperty.call(ANALYTICS_EVENTS, name), `missing allowlist schema for ${name}`);
  }
  const cfg = resolveAnalyticsServiceConfig();
  assert.equal(cfg.configured, true);
  assert.equal(cfg.ga4Configured, true);
  assert.equal(cfg.supabaseTelemetryEnabled, true);
  assert.equal(cfg.heartbeatSeconds, 60);
  assert.equal(cfg.sessionTimeoutSeconds, 1800);
});

test("sanitizer attaches required envelope fields and strips unknown or PII fields", () => {
  const sessionId = generateAnalyticsUuid();
  const anonId = "0123456789abcdef0123456789abcdef";
  const ev = sanitizeAnalyticsEvent(
    "new_game_start",
    { egg_element: "fire", overwrote_save: false, player_name: "Alice", email: "a@b.com", raw_save: "{secret}" },
    { analytics_schema: "v1", app_build: "main-ABC123.js", locale: "zh-Hant", display_mode: "browser", device_class: "mobile", traffic_class: "public_player" },
    { sessionId, anonPlayerId: anonId, appVersion: "main-ABC123.js", nowMs: Date.parse("2026-12-19T12:30:00Z"), trafficClass: "public_player", playerOrigin: "new_after_consent" }
  );
  assert.ok(ev);
  assert.equal(isValidAnalyticsUuid(ev.event_id), true);
  assert.equal(ev.anon_player_id, anonId);
  assert.equal(ev.session_id, sessionId);
  assert.equal(ev.app_version, "main-ABC123.js");
  assert.equal(ev.taipei_day, "2026-12-19");
  assert.equal(ev.params.egg_element, "fire");
  assert.equal(ev.params.overwrote_save, false);
  assert.equal("player_name" in ev.params, false);
  assert.equal("email" in ev.params, false);
  assert.equal("raw_save" in ev.params, false);
  assert.equal(sanitizeAnalyticsEvent("unlisted_custom_event", {}, {}), null);
});

test("traffic classification isolates dev and automation from public playtest data", () => {
  assert.equal(classifyAnalyticsTraffic({ approvedPublic: false }), "dev");
  assert.equal(classifyAnalyticsTraffic({ approvedPublic: true, webdriver: true }), "automation");
  assert.equal(classifyAnalyticsTraffic({ approvedPublic: true, injectedGlobal: true }), "automation");
  assert.equal(classifyAnalyticsTraffic({ approvedPublic: true, internalDevice: true }), "internal");
  assert.equal(classifyAnalyticsTraffic({ approvedPublic: true, friendsActive: true }), "friends_playtest");
  assert.equal(classifyAnalyticsTraffic({ approvedPublic: true }), "public_player");

  const utm = parseAnalyticsFirstTouch("?utm_source=Discord&utm_medium=Social&email=drop@me.test&gclid=xyz");
  assert.equal(utm.source, "discord");
  assert.equal(utm.medium, "social");
  assert.equal(utm.hasGclid, true);
  assert.equal("email" in utm, false);
});

test("consent store enforces opt-in, wipes ID on revoke, and writes only through the save port", () => {
  const storage = memoryStorage();
  const port = createChampionshipAnalyticsConsentPort({ storage });
  const store = createAnalyticsConsentStore({ port, now: () => Date.parse("2026-12-19T12:00:00Z") });
  assert.equal(store.decided(), false);
  assert.equal(store.analyticsGranted(), false);
  assert.equal(storage.data.size, 0, "no storage key written before player decides");

  const g = store.grantAnalytics({ hasExistingSave: false });
  assert.equal(g.saved, true);
  assert.equal(store.analyticsGranted(), true);
  assert.equal(store.read().policyVersion, ANALYTICS_POLICY_VERSION);
  assert.equal(store.read().playerOrigin, "new_after_consent");
  assert.match(store.read().analyticsId, /^[a-f0-9]{32}$/);
  assert.deepEqual([...storage.data.keys()], [CHAMPIONSHIP_ANALYTICS_CONSENT_KEY]);

  const firstId = store.read().analyticsId;
  store.resetAnalyticsId();
  assert.notEqual(store.read().analyticsId, firstId);

  store.denyAnalytics();
  assert.equal(store.decided(), true);
  assert.equal(store.analyticsGranted(), false);
  assert.equal(store.read().analyticsId, null);
});

test("analytics bridge reliably emits all 18 Phase 01 events, heartbeat, and 30-min session rollover", () => {
  const storage = memoryStorage();
  const consent = createAnalyticsConsentStore({
    port: createChampionshipAnalyticsConsentPort({ storage }),
    now: () => Date.parse("2026-12-19T12:00:00Z")
  });
  consent.grantAnalytics({ hasExistingSave: false });

  let screen = "TITLE";
  let tutorial = { stage: "invitation", finished: false };
  const screenListeners = new Set(), raisingListeners = new Set(), milestoneListeners = new Set(), saveListeners = new Set();
  const fakeApp = {
    getScreen: () => screen,
    getInteractiveTutorial: () => tutorial,
    inspectSave: () => ({ present: true }),
    subscribeScreen: fn => { screenListeners.add(fn); return () => screenListeners.delete(fn); },
    subscribeRaising: fn => { raisingListeners.add(fn); return () => raisingListeners.delete(fn); },
    subscribeMilestones: fn => { milestoneListeners.add(fn); return () => milestoneListeners.delete(fn); },
    persistenceFacade: () => ({ subscribe: fn => { saveListeners.add(fn); return () => saveListeners.delete(fn); } })
  };

  let perfMs = 0;
  let wallMs = Date.parse("2026-12-19T12:00:00Z");
  const doc = fakeDoc();
  const win = fakeWin();
  const debugSink = createAnalyticsDebugSink();
  let flushCount = 0;

  const bridge = createPlayerAnalyticsBridge({
    app: fakeApp,
    consent,
    currentView: () => screen,
    traffic: "public_player",
    configured: true,
    build: "main-PHASE01.js",
    origin: PUBLIC_PLAYTEST_ORIGIN,
    pathname: `${PUBLIC_PLAYTEST_BASE_PATH}championship.html`,
    heartbeatMs: 60_000,
    sessionTimeoutMs: 1_800_000,
    sink: debugSink.sink,
    onFlush: () => { flushCount += 1; },
    now: () => perfMs,
    wallNow: () => wallMs,
    doc,
    win
  });

  bridge.noteOpen({ entry: "title" });
  bridge.noteEggSelected({ eggElement: "fire", eggSpeciesIndex: 1 });
  bridge.noteNewGame({ overwroteSave: false, eggElement: "fire" });
  screen = "RAISING_HOME";
  for (const fn of screenListeners) fn();
  for (const fn of milestoneListeners) fn({ type: "hatch", eggElement: "fire", inTutorial: true });
  for (const fn of milestoneListeners) fn({ type: "hunt_start", tutorial: true, gateId: "gate_01" });
  for (const fn of milestoneListeners) fn({ type: "capture_success", tutorial: true, count: 1 });
  tutorial = { stage: "completed", finished: true };
  for (const fn of raisingListeners) fn();
  for (const fn of milestoneListeners) fn({ type: "evolution", targetSpeciesIndex: 21 });
  bridge.noteBattleStart({ battleMode: "journey" });
  bridge.noteBattleComplete({ battleMode: "journey", outcome: "win", activeSeconds: 42 });
  for (const fn of milestoneListeners) fn({ type: "core_loop_complete", hasCapture: true, hasHatch: true });
  bridge.noteBattleStart({ battleMode: "data_arena" });
  for (const fn of saveListeners) fn({ phase: "SAVED", revision: 1, bytes: 12000, reason: "auto" });
  for (const fn of saveListeners) fn({ phase: "SAVE_FAILED", lastCode: "QUOTA_EXCEEDED", reason: "auto" });
  bridge.observeDiagnostic({ type: "ERROR", area: "raising", error: { name: "TypeError", message: "boom" } });
  bridge.noteFeedbackSubmitted({ rating: 5, category: "fun", stageContext: "settings", hasNote: true });
  bridge.notePurchaseInterest({ offerId: "ranch_expansion_10", priceTierHint: "undecided" });

  // Advance 65s and trigger foreground heartbeat
  perfMs += 65_000;
  wallMs += 65_000;
  win.triggerIntervals();

  // Hide document -> session_end + keepalive flush
  doc.visibilityState = "hidden";
  doc.dispatch("visibilitychange");
  assert.ok(flushCount >= 1);

  const emittedNames = new Set(debugSink.events().map(e => e.name));
  for (const required of PHASE01_REQUIRED_EVENTS) {
    assert.ok(emittedNames.has(required), `required Phase 01 event was not emitted: ${required}`);
  }
  assert.ok(emittedNames.has("session_heartbeat"), "60s foreground heartbeat emitted");

  // Verify 30-minute inactivity rolls over to a new session_id
  const firstSessionId = bridge.inspect().sessionId;
  doc.visibilityState = "visible";
  wallMs += 1_850_000;
  doc.dispatch("visibilitychange");
  assert.notEqual(bridge.inspect().sessionId, firstSessionId, "30-min inactivity must start a new session_id");
  bridge.dispose();
});

test("every finished main-line fight is recorded, won or lost, and only after the player agreed", () => {
  const bridgeWith = granted => {
    const consent = createAnalyticsConsentStore({ port: createChampionshipAnalyticsConsentPort({ storage: memoryStorage() }), now: () => Date.parse("2026-12-22T12:00:00Z") });
    if (granted) consent.grantAnalytics({ hasExistingSave: false });
    const debugSink = createAnalyticsDebugSink({ max: 1000 });
    const none = () => () => {};
    const bridge = createPlayerAnalyticsBridge({
      app: { getScreen: () => "DATA_ARENA", getInteractiveTutorial: () => ({ stage: "completed", finished: true }), inspectSave: () => ({ present: true }),
        subscribeScreen: none, subscribeRaising: none, subscribeMilestones: none, persistenceFacade: () => ({ subscribe: none }) },
      consent, currentView: () => "DATA_ARENA", traffic: "public_player", configured: true, build: "main-STAGE.js",
      origin: PUBLIC_PLAYTEST_ORIGIN, pathname: `${PUBLIC_PLAYTEST_BASE_PATH}championship.html`,
      heartbeatMs: 60_000, sessionTimeoutMs: 1_800_000, sink: debugSink.sink, onFlush: () => {}, now: () => 0, wallNow: () => Date.parse("2026-12-22T12:00:00Z"), doc: fakeDoc(), win: fakeWin()
    });
    return { bridge, rows: () => debugSink.events().filter(event => event.name === "stage_result").map(event => event.params) };
  };
  const play = bridge => {
    for (let zone = 1; zone <= 6; zone += 1) for (let stage = 1; stage <= 6; stage += 1) {
      bridge.noteStageResult({ stageId: `${zone}-${stage}`, outcome: "TIME_UP", activeSeconds: 180.4 });
      bridge.noteStageResult({ stageId: `${zone}-${stage}`, outcome: "VICTORY", activeSeconds: 61.6, firstClear: true });
    }
    bridge.noteStageResult({ stageId: "6-6", tier: "APEX", outcome: "VICTORY", activeSeconds: 200 });
  };
  const agreed = bridgeWith(true);
  play(agreed.bridge);
  const rows = agreed.rows();
  assert.equal(rows.length, 73);
  assert.equal(new Set(rows.map(row => row.stage_id)).size, 36);
  const lost = rows.find(row => row.stage_id === "1-1" && row.battle_outcome === "lose"), won = rows.find(row => row.stage_id === "1-1" && row.battle_outcome === "win");
  assert.deepEqual([lost.stage_tier, lost.active_seconds, lost.first_clear], ["NORMAL", 180, false]);
  assert.deepEqual([won.stage_tier, won.active_seconds, won.first_clear], ["NORMAL", 62, true]);
  assert.equal(rows.at(-1).stage_tier, "APEX");
  // A page that has used up its 300 other events still records its fights.
  for (let i = 0; i < 400; i += 1) agreed.bridge.notePurchaseInterest();
  assert.ok(agreed.bridge.inspect().dropped > 0, "the page's allowance is spent");
  agreed.bridge.noteStageResult({ stageId: "4-2", outcome: "DEFEAT", activeSeconds: 90 });
  assert.equal(agreed.rows().at(-1)?.stage_id, "4-2");
  agreed.bridge.dispose();
  const undecided = bridgeWith(false);
  play(undecided.bridge);
  assert.equal(undecided.rows().length, 0, "nobody is recorded without agreeing");
  undecided.bridge.dispose();
  // main.js records it where the stage is settled, before anything that builds the result card.
  const main = fs.readFileSync("src/championship/app/main.js", "utf8");
  assert.match(main, /analyticsBridge\?\.noteStageResult\(\{ stageId, tier: begun\.tier, outcome: result\?\.outcome/);
});

test("the first battle keeps its outcome whichever word the game uses for a defeat", () => {
  assert.deepEqual(["win", "VICTORY", "loss", "TIME_UP", "DEFEAT", "draw", "level", "abandon", undefined].map(analyticsBattleOutcome),
    ["win", "win", "lose", "lose", "lose", "level", "level", "abandon", "lose"]);
});

test("the database draft accepts exactly the events the game can send", () => {
  const sql = fs.readFileSync("supabase/migrations/009_stage_result_event.sql", "utf8");
  const list = sql.slice(sql.indexOf("select p_name in ("), sql.indexOf(");", sql.indexOf("select p_name in (")));
  const accepted = new Set([...list.matchAll(/'([a-z_]+)'/g)].map(match => match[1]));
  assert.deepEqual([...accepted].sort(), Object.keys(ANALYTICS_EVENTS).sort());
  assert.match(sql, /revoke all on function public\.get_playtest_stage_results\(text, text, int\) from public, anon;/);
  assert.match(sql, /OPS_ADMIN_REQUIRED/);
});

test("Supabase telemetry transport deduplicates by event_id, retries offline outbox, and wipes on revoke", async () => {
  const storage = memoryStorage();
  const outboxPort = createChampionshipAnalyticsOutboxPort({ storage });
  const calls = [];
  let failNetwork = true;
  const fakeFetch = async (url, init) => {
    calls.push({ url, body: JSON.parse(init.body), keepalive: init.keepalive === true });
    if (failNetwork) return { ok: false, status: 503 };
    return { ok: true, status: 200 };
  };
  const timers = [];
  const transport = createSupabaseTelemetryTransport({
    supabaseUrl: "https://abcdefghijklmnopqrst.supabase.co",
    supabaseAnonKey: "sb_publishable_test_key_123",
    outboxPort,
    fetchFn: fakeFetch,
    setTimer: (fn, ms) => { timers.push({ fn, ms }); return timers.length; },
    clearTimer: () => {}
  });

  const eventId = generateAnalyticsUuid();
  const sessionId = generateAnalyticsUuid();
  const sampleEvent = {
    event_id: eventId,
    anon_player_id: "0123456789abcdef0123456789abcdef",
    session_id: sessionId,
    app_version: "main-TEST.js",
    name: "game_open",
    event_ts: "2026-12-19T12:00:00.000Z",
    taipei_day: "2026-12-19",
    traffic_class: "public_player",
    player_origin: "new_after_consent",
    locale: "zh-Hant",
    display_mode: "browser",
    device_class: "mobile",
    params: { entry: "title" }
  };

  transport.send(sampleEvent);
  transport.send(sampleEvent); // duplicate event_id ignored
  assert.equal(transport.inspect().pending, 1);
  assert.ok(storage.data.has(CHAMPIONSHIP_ANALYTICS_OUTBOX_KEY), "outbox persisted locally while offline");

  // First flush fails -> remains persisted in outbox with backoff scheduled
  const failRes = await transport.flush();
  assert.equal(failRes.ok, false);
  assert.equal(transport.inspect().pending, 1);

  // Network recovers -> flush delivers exactly 1 row and clears outbox key
  failNetwork = false;
  const okRes = await transport.flush({ keepalive: true });
  assert.equal(okRes.ok, true);
  assert.equal(okRes.sent, 1);
  assert.equal(transport.inspect().pending, 0);
  assert.equal(storage.data.has(CHAMPIONSHIP_ANALYTICS_OUTBOX_KEY), false);
  assert.equal(calls.at(-1).keepalive, true);
  assert.equal(calls.at(-1).body.p_events.length, 1);

  // Revoking immediately wipes queued events and rejects further sends
  failNetwork = true;
  transport.send({ ...sampleEvent, event_id: generateAnalyticsUuid() });
  assert.equal(transport.inspect().pending, 1);
  transport.revoke();
  assert.equal(transport.inspect().pending, 0);
  assert.equal(storage.data.has(CHAMPIONSHIP_ANALYTICS_OUTBOX_KEY), false);
  assert.equal(transport.send({ ...sampleEvent, event_id: generateAnalyticsUuid() }), false);
});

test("GA4 transport lazy-loads only on first event and composite transport coordinates revoke", () => {
  const doc = fakeDoc();
  doc.readyState = "complete";
  const win = fakeWin();
  win.requestIdleCallback = fn => fn();
  const ga = createGa4Transport({
    measurementId: "G-DCQSKV46SE",
    pageLocation: PUBLIC_PLAYTEST_HTML,
    doc,
    win
  });
  assert.equal(doc.head.children.length, 0, "no gtag script before first consented event");
  const composite = createCompositeAnalyticsTransport([ga]);
  const sent = composite.send({
    name: "game_open",
    params: { entry: "title" },
    user: { userId: "0123456789abcdef0123456789abcdef", properties: { traffic_class: "public_player" } }
  });
  assert.equal(sent, true);
  assert.equal(doc.head.children.length, 1, "gtag script injected on first consented event");
  composite.revoke();
  assert.equal(win["ga-disable-G-DCQSKV46SE"], true);
});

test("anonymous feedback dialog enforces zero-PII contract and 60s client cooldown", async () => {
  resetPlaytestFeedbackCooldown();
  const doc = fakeDoc();
  let submitted = null;
  let clock = 1_000_000;
  const res1 = await openPlaytestFeedbackDialog({
    doc,
    stageContext: "settings",
    now: () => clock,
    ask: async (opts) => {
      if (opts.content) {
        const noteInput = opts.content.children.at(-1)?.children?.at(-1);
        if (noteInput) noteInput.value = "  Great first session flow!  ";
        return "submit";
      }
      return "close";
    },
    onSubmit: async payload => { submitted = payload; return { ok: true }; }
  });
  assert.equal(res1.ok, true);
  assert.equal(submitted.rating, 5);
  assert.equal(submitted.category, "fun");
  assert.equal(submitted.note, "Great first session flow!");
  assert.equal(isValidAnalyticsUuid(submitted.event_id), true);

  // Immediate second attempt hits 60s cooldown
  const res2 = await openPlaytestFeedbackDialog({
    doc,
    now: () => clock + 10_000,
    ask: async () => "close"
  });
  assert.equal(res2.ok, false);
  assert.equal(res2.reason, "COOLDOWN");
});

test("privacy.html ships all 6 locales, zero scripts, policy version 2026-12-p03 (accounts and cloud saves), and Owner contact", () => {
  const html = fs.readFileSync("privacy.html", "utf8");
  assert.doesNotMatch(html, /<script/i, "privacy.html must remain zero-script");
  assert.match(html, /2026-12-p03/);
  assert.doesNotMatch(html, /draft|noindex/i, "the published page carries no draft marker");
  assert.match(html, /nexuslink1321@gmail\.com/);
  for (const id of ["zh-Hant", "zh-Hans", "en", "ja", "th", "vi"]) {
    assert.match(html, new RegExp(`id="${id}"`), `missing locale section ${id}`);
    assert.equal(analyticsPolicyHref(id), `./privacy.html#${id}`);
  }
  assert.equal(analyticsPolicyHref("unknown"), "./privacy.html#zh-Hant");
});

test("malformed, oversized, or stale-policy consent records are refused and GA cookie deletion keeps non-GA cookies", () => {
  assert.equal(parseAnalyticsConsent("{broken").analytics, null);
  assert.equal(parseAnalyticsConsent("x".repeat(5000)).analytics, null);
  const storage = memoryStorage();
  const port = createChampionshipAnalyticsConsentPort({ storage });
  port.write(JSON.stringify({
    version: 1,
    policyVersion: "2026-12", // older policy version before 2026-12-p03
    analytics: "granted",
    analyticsId: "0123456789abcdef0123456789abcdef"
  }));
  const store = createAnalyticsConsentStore({ port });
  assert.equal(store.decided(), false, "older policyVersion requires re-consent");
  assert.equal(store.analyticsGranted(), false);

  // Revoked GA4 transport never loads gtag.js and deletes only _ga* cookies
  const doc = fakeDoc();
  doc.readyState = "complete";
  const cookieWrites = [];
  let rawCookie = "_ga=GA1.1.123.456; _ga_DCQSKV46SE=GS1.1.999; theme=arcade";
  Object.defineProperty(doc, "cookie", {
    get: () => rawCookie,
    set: value => { cookieWrites.push(value); }
  });
  const win = fakeWin();
  win.requestIdleCallback = fn => fn();
  const ga = createGa4Transport({
    measurementId: "G-DCQSKV46SE",
    pageLocation: PUBLIC_PLAYTEST_HTML,
    doc,
    win
  });
  ga.revoke();
  assert.equal(ga.send({ name: "game_open", params: {} }), false);
  assert.equal(doc.head.children.length, 0, "revoked page never injects gtag.js");
  assert.ok(cookieWrites.some(w => w.startsWith("_ga=")));
  assert.ok(cookieWrites.some(w => w.startsWith("_ga_DCQSKV46SE=")));
  assert.equal(cookieWrites.some(w => w.startsWith("theme=")), false, "unrelated cookies untouched");
  assert.equal(deleteGoogleAnalyticsCookies({ doc, hostname: PUBLIC_PLAYTEST_HOST }), 2);
});
