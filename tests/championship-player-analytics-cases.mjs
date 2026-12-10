// Player analytics P1 + P2 (Owner 2026-12-10): core rules, consent record, the
// bridge against a fake app, the consent port and the GA4 transport against a
// fake window. No network, no DOM.
// Plan: docs/planning/PLAYER_ANALYTICS_PLAN_2026-12-10_ZH_TW.md; acceptance groups A and F.
import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs";

import {
  ANALYTICS_EVENTS,
  ANALYTICS_LIMITS,
  analyticsDaysBetween,
  analyticsErrorCode,
  analyticsIsoWeek,
  analyticsLoadBucket,
  analyticsModeOfScreen,
  analyticsTaipeiDay,
  analyticsTouchQuery,
  classifyAnalyticsTraffic,
  parseAnalyticsFirstTouch,
  resolveAnalyticsServiceConfig,
  sanitizeAnalyticsEvent
} from "../src/championship/online/playerAnalyticsCore.js";
import {
  ANALYTICS_CONSENT_DEFAULT,
  ANALYTICS_POLICY_VERSION,
  createAnalyticsConsentStore,
  parseAnalyticsConsent
} from "../src/championship/online/playerAnalyticsConsent.js";
import { createAnalyticsDebugSink, createPlayerAnalyticsBridge } from "../src/championship/app/playerAnalyticsBridge.js";
import { CHAMPIONSHIP_ANALYTICS_CONSENT_KEY, createChampionshipAnalyticsConsentPort } from "../src/championship/app/ChampionshipPersistentSavePort.js";

const DICTIONARY = JSON.parse(fs.readFileSync("docs/planning/player-analytics-20261210/EVENT_DICTIONARY.v1.json", "utf8"));

function memoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  const writes = [];
  return { writes, getItem: key => map.has(key) ? map.get(key) : null, setItem: (key, value) => { writes.push(key); map.set(key, String(value)); },
    removeItem: key => map.delete(key), dump: () => Object.fromEntries(map) };
}
let counter = 0;
const randomBytes = length => Uint8Array.from({ length }, (_, i) => (i * 17 + counter++) & 255);

test("the P1 event table equals the dictionary's phase P1 events and parameters", () => {
  const p1 = DICTIONARY.events.filter(event => event.phase === "P1");
  assert.deepEqual(Object.keys(ANALYTICS_EVENTS).sort(), p1.map(event => event.name).sort());
  for (const event of p1) {
    assert.deepEqual(Object.keys(ANALYTICS_EVENTS[event.name]).sort(), (event.params ?? []).map(param => param.name).sort(), event.name);
    assert.ok(event.name.length <= ANALYTICS_LIMITS.nameMax);
    assert.ok(!DICTIONARY.reservedNamesAvoided.includes(event.name), `${event.name} is a GA4 reserved name`);
  }
});

test("sanitize keeps listed values and drops free text, unknown keys and malformed values", () => {
  const kept = sanitizeAnalyticsEvent("mode_exit", { game_mode: "hunt", active_seconds: 42, exit_reason: "navigate", app_build: "main-ABC123.js" });
  assert.equal(kept.ok, true);
  assert.deepEqual({ ...kept.params }, { game_mode: "hunt", active_seconds: 42, exit_reason: "navigate", app_build: "main-ABC123.js" });
  const dirty = sanitizeAnalyticsEvent("mode_exit", { game_mode: "ranch; drop", active_seconds: -1, tamer_name: "小明", exit_reason: "navigate" });
  assert.deepEqual({ ...dirty.params }, { exit_reason: "navigate" });
  assert.deepEqual([...dirty.dropped].sort(), ["active_seconds", "game_mode", "tamer_name"]);
  assert.equal(sanitizeAnalyticsEvent("chat_message", { text: "hi" }).ok, false);
  assert.equal(sanitizeAnalyticsEvent("app_error", { error_kind: "error", error_code: "TypeError: x is undefined" }).params.error_code, undefined);
  const location = sanitizeAnalyticsEvent("page_view", { page_title: "RAISING_HOME", page_location: "https://orochi771127.github.io/championship-2026/?utm_source=meta&utm_campaign=cp_202701_install_tw#/RAISING_HOME" });
  assert.equal(location.params.page_location.endsWith("#/RAISING_HOME"), true);
  const leaky = sanitizeAnalyticsEvent("page_view", { page_title: "TITLE", page_location: "https://orochi771127.github.io/championship-2026/?qa=unlock#/TITLE" });
  assert.equal(leaky.params.page_location, undefined, "a non-utm query never passes");
});

test("traffic classes: dev, automation, internal, friends, public — first match wins", () => {
  assert.equal(classifyAnalyticsTraffic({ approvedPublic: false, search: "" }), "dev");
  assert.equal(classifyAnalyticsTraffic({ approvedPublic: false, webdriver: true }), "dev");
  assert.equal(classifyAnalyticsTraffic({ approvedPublic: true, webdriver: true }), "automation");
  assert.equal(classifyAnalyticsTraffic({ approvedPublic: true, injectedGlobal: true }), "automation");
  assert.equal(classifyAnalyticsTraffic({ approvedPublic: true, search: "?qa=unlock" }), "internal");
  assert.equal(classifyAnalyticsTraffic({ approvedPublic: true, search: "?arenaQa=1&utm_source=meta" }), "internal");
  assert.equal(classifyAnalyticsTraffic({ approvedPublic: true, search: "?analytics=internal" }), "internal");
  assert.equal(classifyAnalyticsTraffic({ approvedPublic: true, internalDevice: true }), "internal");
  assert.equal(classifyAnalyticsTraffic({ approvedPublic: true, friendsActive: true, search: "?friends=1" }), "friends_playtest");
  assert.equal(classifyAnalyticsTraffic({ approvedPublic: true, search: "?utm_source=meta&fbclid=abc" }), "public_player");
});

test("first touch keeps only utm values of the allowed shape and whether click ids were present", () => {
  const touch = parseAnalyticsFirstTouch("?utm_source=Meta&utm_medium=paid_social&utm_campaign=cp_202701_install_tw&utm_term=a%20b&fbclid=XYZ&qa=1");
  assert.deepEqual({ ...touch }, { source: "meta", medium: "paid_social", campaign: "cp_202701_install_tw", hasGclid: false, hasFbclid: true });
  assert.equal(analyticsTouchQuery(touch), "?utm_source=meta&utm_medium=paid_social&utm_campaign=cp_202701_install_tw");
  assert.equal(parseAnalyticsFirstTouch("?friends=1"), null);
  assert.equal(analyticsTouchQuery(null), "");
});

test("the service config accepts only a G- measurement id and ships the Owner's GA4 stream", () => {
  // Phase P2 (Owner 2026-12-10): the GA4 web stream "Pages playtest". A different id needs the Owner.
  assert.equal(resolveAnalyticsServiceConfig().ga4MeasurementId, "G-DCQSKV46SE");
  assert.equal(resolveAnalyticsServiceConfig({ file: { ga4MeasurementId: "G-ABC123XYZ9" } }).configured, true);
  for (const bad of ["UA-1234-1", "abc123SECRET", "G-abc", "EAAB" + "x".repeat(30), " "]) {
    assert.equal(resolveAnalyticsServiceConfig({ file: { ga4MeasurementId: bad } }).configured, false, bad);
  }
  const shipped = JSON.parse(fs.readFileSync("src/data/championship/analytics-service.v1.json", "utf8"));
  assert.deepEqual(Object.keys(shipped).sort(), ["ga4MeasurementId", "note", "schemaVersion"]);
  assert.equal(shipped.ga4MeasurementId, "G-DCQSKV46SE");
});

test("days, weeks, buckets, modes and error codes", () => {
  assert.equal(analyticsTaipeiDay(Date.UTC(2026, 11, 9, 16, 30)), "2026-12-10", "Asia/Taipei is UTC+8");
  assert.equal(analyticsDaysBetween("2026-12-10", "2027-01-09"), 30);
  assert.equal(analyticsDaysBetween("bad", "2027-01-09"), null);
  assert.equal(analyticsIsoWeek("2026-12-10"), "2026-W50");
  assert.equal(analyticsIsoWeek("2027-01-01"), "2026-W53");
  assert.deepEqual([0, 999, 1000, 2999, 3000, 7999, 8000, 29999, 30000].map(analyticsLoadBucket),
    ["lt1s", "lt1s", "1to3s", "1to3s", "3to8s", "3to8s", "8to30s", "8to30s", "gt30s"]);
  assert.equal(analyticsModeOfScreen("HUNT_FIELD"), "hunt");
  assert.equal(analyticsModeOfScreen("TITLE"), null);
  assert.equal(analyticsErrorCode({ code: "LOAD_TIMEOUT", errorName: "Error" }), "LOAD_TIMEOUT");
  assert.equal(analyticsErrorCode({ code: "OTHER", errorName: "TypeError" }), "TypeError");
  assert.equal(analyticsErrorCode({}), "OTHER");
});

test("consent: undecided by default, granting creates an id, refusing deletes everything but the refusal", () => {
  const storage = memoryStorage();
  const port = createChampionshipAnalyticsConsentPort({ storage });
  const store = createAnalyticsConsentStore({ port, now: () => Date.UTC(2026, 11, 10, 4), randomBytes });
  assert.equal(store.decided(), false);
  assert.equal(store.analyticsGranted(), false);
  assert.deepEqual(storage.writes, [], "reading never writes");
  const granted = store.decide({ analytics: true, hasSave: true, firstTouch: { source: "meta", campaign: "cp_202701_install_tw", junk: "x" } });
  assert.match(granted.analyticsId, /^[a-f0-9]{32}$/);
  assert.equal(granted.playerOrigin, "existing_save");
  assert.deepEqual({ ...granted.firstTouch }, { source: "meta", campaign: "cp_202701_install_tw" });
  assert.equal(granted.policyVersion, ANALYTICS_POLICY_VERSION);
  assert.equal(store.markFirstPlay().firstPlayDay, "2026-12-10");
  assert.equal(store.markMilestone("hatch").milestones.hatch, true);
  const id = store.read().analyticsId;
  assert.equal(store.decide({ analytics: true }).analyticsId, id, "granting again keeps the id");
  assert.notEqual(store.resetId().analyticsId, id);
  const denied = store.decide({ analytics: false });
  assert.deepEqual({ analytics: denied.analytics, analyticsId: denied.analyticsId, firstTouch: denied.firstTouch, firstPlayDay: denied.firstPlayDay,
    playerOrigin: denied.playerOrigin, hatch: denied.milestones.hatch }, { analytics: "denied", analyticsId: null, firstTouch: null, firstPlayDay: null,
    playerOrigin: null, hatch: false });
  assert.equal(store.decided(), true);
  assert.deepEqual([...new Set(storage.writes)], [CHAMPIONSHIP_ANALYTICS_CONSENT_KEY], "one key, written only on choices");
  const reloaded = createAnalyticsConsentStore({ port: createChampionshipAnalyticsConsentPort({ storage }) });
  assert.equal(reloaded.read().analytics, "denied");
});

test("consent records from another policy version, junk or oversize text are not trusted", () => {
  assert.equal(parseAnalyticsConsent("{"), ANALYTICS_CONSENT_DEFAULT);
  assert.equal(parseAnalyticsConsent("x".repeat(5000)), ANALYTICS_CONSENT_DEFAULT);
  const denied = parseAnalyticsConsent(JSON.stringify({ version: 1, policyVersion: "2026-12", analytics: "denied", analyticsId: "a".repeat(32) }));
  assert.equal(denied.analyticsId, null, "a refusal never carries an id");
  const store = createAnalyticsConsentStore({ port: { read: () => ({ text: JSON.stringify({ version: 1, policyVersion: "2020-01", analytics: "granted",
    analyticsId: "b".repeat(32) }) }), write: () => ({ ok: true }) } });
  assert.equal(store.decided(), false, "a choice under an older policy is asked again");
  assert.equal(store.analyticsGranted(), false);
  const blocked = createAnalyticsConsentStore({ port: { read: () => ({ text: null }), write: () => ({ ok: false }) }, randomBytes });
  blocked.decide({ analytics: true });
  assert.equal(blocked.persisted(), false);
  assert.equal(blocked.analyticsGranted(), true, "the choice still holds for this page");
});

function fakeWorld() {
  let screen = "TITLE", session = { id: 1 }, opening = null;
  const screenListeners = new Set(), raisingListeners = new Set();
  const app = {
    getScreen: () => screen, getSession: () => session, getOpeningState: () => opening, inspectSave: () => ({ present: true }),
    subscribeScreen: listener => { screenListeners.add(listener); return () => screenListeners.delete(listener); },
    subscribeRaising: listener => { raisingListeners.add(listener); return () => raisingListeners.delete(listener); }
  };
  const target = () => { const map = new Map(); return { visibilityState: "visible", addEventListener: (type, fn) => map.set(type, fn),
    removeEventListener: type => map.delete(type), fire: (type, event) => map.get(type)?.(event), size: () => map.size }; };
  const doc = target(), win = target();
  let clock = 0;
  return {
    app, doc, win, now: () => clock, tick: ms => { clock += ms; },
    show(next) { screen = next; for (const listener of screenListeners) listener(); },
    stage(next) { opening = next ? { version: 2, checkpoint: { stage: next } } : null; for (const listener of raisingListeners) listener(); },
    newSession() { session = { id: Math.random() }; },
    listeners: () => screenListeners.size + raisingListeners.size
  };
}
const lessonOf = stage => {
  const lessons = [["raising-intro", "raising-hatch"], ["raising-hunger", "raising-feed"], ["raising-clean"]];
  const index = lessons.findIndex(prefixes => prefixes.some(prefix => stage.startsWith(prefix)));
  return index < 0 ? (stage.startsWith("battle-") ? { index: 9 } : null) : { index };
};

function bridgeFor(world, { traffic = "public_player", configured = true, debug = false, granted = true } = {}) {
  const store = createAnalyticsConsentStore({ port: null, randomBytes, now: () => Date.UTC(2026, 11, 10) });
  if (granted) store.decide({ analytics: true, hasSave: false });
  const debugSink = createAnalyticsDebugSink();
  const bridge = createPlayerAnalyticsBridge({ app: world.app, consent: store, lessonOf, traffic, configured, debug, build: "main-ABC123.js",
    origin: "https://orochi771127.github.io", pathname: "/championship-2026/", firstTouch: { source: "meta", campaign: "cp_202701_install_tw" },
    sink: debugSink.sink, now: world.now, doc: world.doc, win: world.win });
  return { bridge, store, events: debugSink.events };
}

test("bridge: nothing leaves for dev, automation, an unconfigured site or before consent", () => {
  for (const options of [{ traffic: "dev" }, { traffic: "automation" }, { configured: false }, { granted: false }]) {
    const world = fakeWorld();
    const { bridge, events } = bridgeFor(world, options);
    bridge.noteOpen(); world.show("RAISING_HOME"); world.stage("invitation");
    bridge.observeDiagnostic({ type: "ERROR", errorName: "TypeError" });
    assert.deepEqual(events, [], JSON.stringify(options));
    assert.equal(bridge.inspect().sent, 0);
  }
});

test("bridge: consent granted later counts the waiting visit, then screens, modes and time follow", () => {
  const world = fakeWorld();
  const { bridge, store, events } = bridgeFor(world, { granted: false });
  bridge.noteOpen({ entry: "title" });
  bridge.refresh();
  assert.equal(events.length, 0);
  store.decide({ analytics: true, hasSave: false });
  bridge.noteConsentGranted("first_prompt");
  assert.deepEqual(events.map(event => event.name), ["analytics_consent", "game_open", "page_view"]);
  assert.equal(events[2].params.page_location, "https://orochi771127.github.io/championship-2026/?utm_source=meta&utm_campaign=cp_202701_install_tw#/TITLE");
  world.show("RAISING_HOME");
  world.show("RAISING_HOME");
  world.tick(65000);
  world.show("GATE_SELECT");
  world.tick(5000);
  world.show("HUNT_FIELD");
  const names = events.slice(3).map(event => [event.name, event.params.game_mode ?? event.params.page_title]);
  assert.deepEqual(names, [["mode_enter", "ranch"], ["page_view", "RAISING_HOME"], ["mode_exit", "ranch"], ["mode_enter", "hunt"],
    ["page_view", "GATE_SELECT"], ["page_view", "HUNT_FIELD"]]);
  const exit = events.find(event => event.name === "mode_exit");
  assert.equal(exit.params.active_seconds, 65);
  assert.equal(events.at(-1).params.page_location.includes("?"), false, "utm only on the first page_view");
  for (const event of events) {
    assert.equal(event.params.traffic_class, "public_player");
    assert.equal(event.params.app_build, "main-ABC123.js");
    assert.equal(event.user.userId, store.read().analyticsId);
    assert.equal(event.params.traffic_type, undefined);
  }
  bridge.dispose();
  assert.equal(world.listeners(), 0, "dispose removes every observer");
});

test("bridge: tutorial offer, begin, lessons, battle result and completion come from checkpoint changes", () => {
  const world = fakeWorld();
  const { bridge, events } = bridgeFor(world);
  world.stage("raising-feed");
  world.newSession();
  world.show("RAISING_HOME");
  world.stage("invitation");
  world.stage("raising-intro");
  world.tick(30000);
  world.stage("raising-hatch");
  world.stage("raising-feed");
  world.stage("battle-result-loss");
  world.tick(90000);
  world.stage("completed");
  const tutorial = events.filter(event => event.name.startsWith("tutorial_")).map(event => [event.name, { ...event.params }]);
  const strip = ({ app_build, traffic_class, ui_locale, display_mode, ...rest }) => rest;
  assert.deepEqual(tutorial.map(([name, params]) => [name, strip(params)]), [
    ["tutorial_offer", {}], ["tutorial_begin", {}], ["tutorial_progress", { lesson_index: 1, lesson_stage: "raising-intro" }],
    ["tutorial_progress", { lesson_index: 2, lesson_stage: "raising-feed" }], ["tutorial_progress", { lesson_index: 10, lesson_stage: "battle-result-loss" }],
    ["tutorial_complete", { tutorial_active_seconds: 120, tutorial_battle: "loss" }]
  ]);
  bridge.dispose();
});

test("bridge: a declined invitation and a mid-way exit are skips; a continued save is a baseline", () => {
  const world = fakeWorld();
  const { events } = bridgeFor(world);
  world.newSession(); world.show("RAISING_HOME");
  world.stage("invitation"); world.stage("declined");
  world.newSession(); world.stage("raising-clean");
  world.show("CAGE_EDIT");
  world.stage("declined");
  // Declining restores the real ranch like Continue: the session changes in the same step.
  world.newSession(); world.show("RAISING_HOME"); world.stage("invitation");
  world.newSession(); world.stage("declined");
  const skips = events.filter(event => event.name === "tutorial_skip").map(event => [event.params.skip_point, event.params.lesson_index]);
  assert.deepEqual(skips, [["invitation", 0], ["mid_tutorial", 3], ["invitation", 0]]);
  assert.equal(events.filter(event => event.name === "tutorial_progress").length, 0, "a resumed stage is not progress");
});

test("bridge: diagnostics rows become load errors, load times and error codes; caps hold", () => {
  const world = fakeWorld();
  const { bridge, events } = bridgeFor(world, { traffic: "internal" });
  bridge.observeDiagnostic({ type: "LOAD", area: "hunt", stage: "engine", phase: "start", elapsedMs: 1000 });
  bridge.observeDiagnostic({ type: "LOAD", area: "hunt", stage: "ready", elapsedMs: 5200 });
  bridge.observeDiagnostic({ type: "LOAD", area: "hunt", stage: "ready", elapsedMs: 9000 });
  bridge.observeDiagnostic({ type: "LOAD_FAILED", area: "battle", code: "BATTLE_CORE_ART_UNAVAILABLE" });
  bridge.observeDiagnostic({ type: "LOAD_FAILED", code: "SOMETHING_NEW" });
  bridge.observeDiagnostic({ type: "CONTEXT_LOST", renderer: "PIXI" });
  for (let i = 0; i < 8; i += 1) bridge.observeDiagnostic({ type: "REJECTION", errorName: "TypeError" });
  const rows = events.map(event => [event.name, event.params.load_area ?? event.params.error_kind, event.params.error_code ?? event.params.load_ms_bucket]);
  assert.deepEqual(rows.slice(0, 4), [["screen_load_complete", "hunt", "3to8s"], ["load_error", "battle", "BATTLE_CORE_ART_UNAVAILABLE"],
    ["load_error", "screen", "OTHER"], ["load_error", "gpu", "WEBGL_CONTEXT_LOST"]]);
  assert.equal(events.filter(event => event.name === "app_error").length, ANALYTICS_LIMITS.app_error);
  assert.ok(events.every(event => event.params.traffic_type === "internal"));
});

test("bridge: every event stays within GA4 limits and carries no forbidden data", () => {
  const world = fakeWorld();
  const { bridge, events } = bridgeFor(world, { traffic: "friends_playtest" });
  bridge.noteOpen(); bridge.noteNewGame({ overwroteSave: true }); bridge.noteContinue({ restoredBackup: false });
  for (const screen of ["RAISING_HOME", "SHOP", "DATABASE", "BATTLE_FIELD", "TITLE"]) world.show(screen);
  world.doc.visibilityState = "hidden"; world.doc.fire("visibilitychange");
  world.win.fire("pagehide", {});
  const forbidden = new Set(["tamer_name", "trainer_name", "partner_name", "display_name", "nickname", "email", "guest_id", "save_id",
    "tamer_code", "message", "text", "stack", "url", "asset", "user_agent"]);
  for (const event of events) {
    assert.ok(Object.keys(event.params).length <= ANALYTICS_LIMITS.paramsMax);
    for (const [key, value] of Object.entries(event.params)) {
      assert.ok(!forbidden.has(key), key);
      if (typeof value === "string") assert.ok(value.length <= (key === "page_location" ? ANALYTICS_LIMITS.locationMax : ANALYTICS_LIMITS.stringMax));
    }
    for (const value of Object.values(event.user.properties)) assert.ok(String(value).length <= ANALYTICS_LIMITS.userPropertyMax);
  }
  assert.ok(events.some(event => event.name === "app_hidden"));
  assert.equal(events.find(event => event.name === "game_new_start").params.overwrote_save, true);
});

test("the consent port writes only its own key and refuses a missing storage", () => {
  assert.throws(() => createChampionshipAnalyticsConsentPort({}), TypeError);
  const storage = memoryStorage({ "championshipModernSave:v1": "SAVE" });
  const port = createChampionshipAnalyticsConsentPort({ storage });
  port.write("{}");
  assert.deepEqual(storage.writes, [CHAMPIONSHIP_ANALYTICS_CONSENT_KEY]);
  assert.equal(storage.dump()["championshipModernSave:v1"], "SAVE");
});

// ---- P2: GA4 transport (fake window and document; nothing is fetched) --------

function transportWorld({ readyState = "complete", cookies = [] } = {}) {
  const jar = new Map(cookies.map(name => [name, "1"]));
  const appended = [], idle = [], writes = [];
  const doc = {
    readyState,
    head: { append: node => appended.push(node) },
    createElement: tag => ({ tag, dataset: {} }),
    get cookie() { return [...jar].map(([k, v]) => `${k}=${v}`).join("; "); },
    set cookie(text) { writes.push(text); if (/Max-Age=0/.test(text)) jar.delete(text.split("=")[0]); else jar.set(text.split("=")[0], "1"); }
  };
  const win = { location: { hostname: "orochi771127.github.io" }, requestIdleCallback: fn => idle.push(fn), addEventListener() {} };
  return { win, doc, appended, idle, writes, jar, calls: () => (win.dataLayer ?? []).map(args => [...args]) };
}
const PAGE = "https://orochi771127.github.io/championship-2026/?utm_source=meta";
const event = (name, params = {}, userId = "a".repeat(32)) => ({ name, params, user: { userId, properties: { traffic_class: "public_player" } } });

test("transport: nothing happens before the first event, and gtag.js loads once at an idle moment", async () => {
  const { createGa4Transport } = await import("../src/championship/online/playerAnalyticsTransport.js");
  const w = transportWorld();
  const transport = createGa4Transport({ measurementId: "G-DCQSKV46SE", pageLocation: PAGE, win: w.win, doc: w.doc });
  assert.equal(w.win.dataLayer, undefined);
  assert.equal(w.appended.length + w.idle.length, 0);
  transport.send(event("game_open", { has_save: false }));
  transport.send(event("page_view", { page_title: "TITLE" }));
  assert.equal(w.appended.length, 0, "the script waits for an idle moment");
  assert.equal(w.idle.length, 1);
  w.idle[0]();
  assert.equal(w.appended.length, 1);
  assert.equal(w.appended[0].src, "https://www.googletagmanager.com/gtag/js?id=G-DCQSKV46SE");
  assert.equal(w.appended[0].async, true);
  const calls = w.calls();
  const config = calls.find(call => call[0] === "config");
  assert.deepEqual(calls.find(call => call[0] === "consent")[2], { ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied",
    analytics_storage: "granted" });
  assert.equal(config[1], "G-DCQSKV46SE");
  for (const [key, value] of Object.entries({ send_page_view: false, allow_google_signals: false, allow_ad_personalization_signals: false,
    page_location: PAGE, page_referrer: "", user_id: "a".repeat(32) })) assert.equal(config[2][key], value, key);
  assert.equal(config[2].debug_mode, undefined);
  assert.deepEqual(calls.filter(call => call[0] === "event").map(call => call[1]), ["game_open", "page_view"]);
});

test("transport: revoking stops sending, sets GA's opt-out and deletes _ga cookies only", async () => {
  const { createGa4Transport } = await import("../src/championship/online/playerAnalyticsTransport.js");
  const w = transportWorld({ cookies: ["_ga", "_ga_DCQSKV46SE", "other_cookie"] });
  const transport = createGa4Transport({ measurementId: "G-DCQSKV46SE", pageLocation: PAGE, cookiePath: "/championship-2026/", win: w.win, doc: w.doc });
  transport.send(event("game_open"));
  transport.revoke();
  assert.equal(w.win["ga-disable-G-DCQSKV46SE"], true);
  assert.deepEqual(w.calls().find(call => call[0] === "consent" && call[1] === "update")[2], { analytics_storage: "denied" });
  assert.deepEqual([...w.jar.keys()], ["other_cookie"]);
  assert.ok(w.writes.some(text => /^_ga=;.*path=\/championship-2026\/; domain=\.orochi771127\.github\.io$/.test(text)));
  const before = w.calls().length;
  assert.equal(transport.send(event("mode_enter")), false);
  assert.equal(w.calls().length, before);
  transport.resume();
  assert.equal(w.win["ga-disable-G-DCQSKV46SE"], false);
  assert.equal(transport.send(event("mode_enter")), true);
});

test("transport: a revoked page never requests gtag.js, debug marks DebugView, a new id updates user_id", async () => {
  const { createGa4Transport } = await import("../src/championship/online/playerAnalyticsTransport.js");
  const w = transportWorld();
  const transport = createGa4Transport({ measurementId: "G-DCQSKV46SE", pageLocation: PAGE, debug: true, win: w.win, doc: w.doc });
  transport.send(event("game_open"));
  transport.send(event("mode_enter", {}, "b".repeat(32)));
  const calls = w.calls();
  assert.equal(calls.find(call => call[0] === "config")[2].debug_mode, true);
  assert.ok(calls.filter(call => call[0] === "event").every(call => call[2].debug_mode === true));
  assert.deepEqual(calls.find(call => call[0] === "set" && call[1]?.user_id)?.[1], { user_id: "b".repeat(32) });
  transport.revoke();
  w.idle[0]();
  assert.equal(w.appended.length, 0, "gtag.js is not requested after the player said no");
  assert.throws(() => createGa4Transport({ measurementId: "UA-1", pageLocation: PAGE }), TypeError);
  assert.throws(() => createGa4Transport({ measurementId: "G-DCQSKV46SE", pageLocation: "https://x/#/TITLE" }), TypeError);
});

test("the privacy page and the consent link agree with the policy version and the five languages", async () => {
  const html = fs.readFileSync(new URL("../privacy.html", import.meta.url), "utf8");
  const { ANALYTICS_POLICY_VERSION } = await import("../src/championship/online/playerAnalyticsConsent.js");
  for (const lang of ["zh-Hant", "en", "ja", "th", "vi"]) assert.match(html, new RegExp(`<section id="${lang}" lang="${lang}">`));
  for (const section of html.split("<section ").slice(1)) assert.match(section, new RegExp(`${ANALYTICS_POLICY_VERSION}(?!-\\d)`), "every language states the policy version");
  assert.doesNotMatch(html, /<script|待補|TODO/i);
});
