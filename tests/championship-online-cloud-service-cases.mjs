// Online (Owner 2026-10-28): the cloud service facade, its local simulation,
// the Supabase adapter against a fake client, the room session, the config
// guard, the save envelope and the online session port. No network, no DOM.
import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs";

import { resolveOnlineServiceConfig, refuseOnlineKeyReason, refuseOnlineUrlReason } from "../src/championship/online/onlineServiceConfig.js";
import { createLocalSimulationAdapter } from "../src/championship/online/localSimulationMode.js";
import { createSupabaseAdapter } from "../src/championship/online/supabaseMode.js";
import { createChampionshipCloudService, authReturnReason } from "../src/championship/online/championshipCloudService.js";
import { createCloudAutoBackup, GUEST_BACKUP_GAP_MAX_MS } from "../src/championship/online/cloudAutoBackup.js";
import { createPvpRoomSession, PVP_COUNTDOWN_MS } from "../src/championship/online/pvpRoomSession.js";
import { buildCloudSaveEnvelope, sha256Hex, summarizeSaveText, confirmsSync } from "../src/championship/online/cloudSaveEnvelope.js";
import { createChampionshipOnlineSessionPort, createChampionshipPersistentSavePort, CHAMPIONSHIP_ONLINE_SESSION_KEY } from "../src/championship/app/ChampionshipPersistentSavePort.js";
import { CHAMPIONSHIP_ONLINE_SESSION_STORAGE_KEY, isForbiddenChampionshipStorageKey } from "../src/championship/app/championshipStorageGuard.js";
import { CHAMPIONSHIP_MODERN_SAVE_KEY } from "../src/championship/app/championshipStandaloneSave.js";
import { createChampionshipStandaloneApp } from "../src/championship/app/championshipStandaloneApp.js";
import { ONLINE_COPY } from "../src/championship/text/onlineText.js";
import { TOOLBAR_PRODUCT_ENTRIES, TOOLBAR_MENU_GROUPS } from "../src/championship/app/championshipToolbar.js";

const catalog = JSON.parse(fs.readFileSync("src/data/championship/catalogs/creature-species.r1.json", "utf8"));
const presentation = JSON.parse(fs.readFileSync("docs/contracts/championship/raising-home-presentation.v1.json", "utf8"));
const b64 = obj => Buffer.from(JSON.stringify(obj)).toString("base64url");
const jwt = role => `eyJhbGciOiJIUzI1NiJ9.${b64({ role })}.sig`;
const PROJECT = "https://abcdefghijklmnopqrst.supabase.co";
const noWin = { addEventListener() {}, removeEventListener() {} };
function memoryStorage() { const data = new Map(); const touched = new Set(); return { getItem: k => { touched.add(k); return data.has(k) ? data.get(k) : null; }, setItem: (k, v) => { touched.add(k); data.set(k, String(v)); }, removeItem: k => { touched.add(k); data.delete(k); }, keys: () => [...data.keys()], touched: () => [...touched].sort() }; }
function fakeTimers() { let now = 0; const q = []; return { setTimer(fn, ms) { const e = { at: now + ms, fn, id: q.length + 1 }; q.push(e); return e.id; }, clearTimer(id) { const i = q.findIndex(e => e.id === id); if (i >= 0) q.splice(i, 1); }, setInterval() { return 0; }, clearInterval() {}, async tick(ms) { const until = now + ms; for (;;) { q.sort((a, b) => a.at - b.at); const n = q[0]; if (!n || n.at > until) break; now = n.at; q.shift(); await n.fn(); await Promise.resolve(); } now = until; await Promise.resolve(); await Promise.resolve(); } }; }

// ---- config guard -----------------------------------------------------------
test("the config stays offline until a Supabase URL and a browser-safe key are both present; secret keys are refused", () => {
  const file = { schemaVersion: 1, supabaseUrl: "", supabaseAnonKey: "" };
  assert.equal(resolveOnlineServiceConfig({ file, runtime: null }).configured, false);
  assert.equal(resolveOnlineServiceConfig({ file, runtime: null }).telemetryConfigured, false);
  // Filling URL + publishable key without accountFeaturesEnabled:true activates telemetry ONLY, keeping account/social offline.
  const telemetryOnly = resolveOnlineServiceConfig({ file: { ...file, supabaseUrl: PROJECT, supabaseAnonKey: "sb_publishable_abc" }, runtime: null });
  assert.equal(telemetryOnly.accountFeaturesEnabled, false);
  assert.equal(telemetryOnly.configured, false);
  assert.equal(telemetryOnly.reason, "ACCOUNT_FEATURES_DISABLED");
  assert.equal(telemetryOnly.url, "");
  assert.equal(telemetryOnly.anonKey, "");
  assert.equal(telemetryOnly.telemetryConfigured, true);
  assert.equal(telemetryOnly.telemetryUrl, PROJECT);
  assert.equal(telemetryOnly.telemetryAnonKey, "sb_publishable_abc");
  // Explicit accountFeaturesEnabled:true enables account/social/cloud-save/PvP mode.
  assert.equal(resolveOnlineServiceConfig({ file: { ...file, supabaseUrl: PROJECT, supabaseAnonKey: "sb_publishable_abc", accountFeaturesEnabled: true }, runtime: null }).configured, true);
  assert.equal(resolveOnlineServiceConfig({ file: { ...file, supabaseUrl: PROJECT, supabaseAnonKey: jwt("anon"), accountFeaturesEnabled: true }, runtime: null }).configured, true);
  assert.equal(resolveOnlineServiceConfig({ file: { ...file, supabaseUrl: PROJECT, supabaseAnonKey: "sb_secret_abc", accountFeaturesEnabled: true }, runtime: null }).reason, "SECRET_KEY_FORBIDDEN");
  assert.equal(resolveOnlineServiceConfig({ file: { ...file, supabaseUrl: PROJECT, supabaseAnonKey: jwt("service_role"), accountFeaturesEnabled: true }, runtime: null }).reason, "SERVICE_ROLE_FORBIDDEN");
  assert.equal(resolveOnlineServiceConfig({ file: { ...file, supabaseUrl: "https://evil.example.com", supabaseAnonKey: "sb_publishable_abc", accountFeaturesEnabled: true }, runtime: null }).reason, "URL_NOT_SUPABASE");
  const runtime = resolveOnlineServiceConfig({ file, runtime: { url: PROJECT + "/", anonKey: "sb_publishable_x", accountFeaturesEnabled: true, roomCodeLength: 9 } });
  assert.equal(runtime.configured, true); assert.equal(runtime.url, PROJECT); assert.equal(runtime.roomCodeLength, 6); assert.equal(runtime.source, "runtime");
  assert.equal(refuseOnlineKeyReason(""), "KEY_EMPTY"); assert.equal(refuseOnlineUrlReason("http://x"), "URL_NOT_SUPABASE");
  // The public values alone open nothing for accounts: accounts, email login and the first-bind gift each have their own switch.
  const closed = resolveOnlineServiceConfig({ file: { supabaseUrl: PROJECT, supabaseAnonKey: "sb_publishable_x", oauthProviders: ["google"], emailSignIn: true, bindRewardEnabled: true }, runtime: null });
  assert.deepEqual([closed.configured, closed.reason, closed.url, closed.anonKey, closed.emailSignIn, closed.bindReward, closed.oauthProviders.length, closed.telemetryConfigured], [false, "ACCOUNT_FEATURES_DISABLED", "", "", false, false, 0, true]);
  const open = resolveOnlineServiceConfig({ file: { supabaseUrl: PROJECT, supabaseAnonKey: "sb_publishable_x", oauthProviders: ["google"], accountFeaturesEnabled: true }, runtime: null });
  assert.deepEqual([open.configured, open.reason, open.emailSignIn, open.bindReward, [...open.oauthProviders]], [true, null, false, false, ["google"]]);
  // The simulated account screens are a page-config rehearsal, never something the shipped file can switch on.
  assert.equal(resolveOnlineServiceConfig({ file: { ...file, rehearsal: true }, runtime: null }).rehearsal, false);
  assert.equal(resolveOnlineServiceConfig({ file, runtime: { rehearsal: true } }).rehearsal, true);
  // Shipped config since the official site opened (Owner 2026-12-18): accounts on with the four logins the Owner chose
  // (no Apple until the game earns its fee), the game's own room server, and still no e-mail sign-in or bind gift.
  const shipped = JSON.parse(fs.readFileSync("src/data/championship/online-service.v1.json", "utf8"));
  assert.equal(shipped.accountFeaturesEnabled, true);
  assert.deepEqual(shipped.oauthProviders, ["google", "line", "discord"]);
  assert.equal(shipped.arenaServerUrl, "https://live.cyberpartnergame.com");
  assert.equal(shipped.emailSignIn, false);
  assert.equal(shipped.bindRewardEnabled, false);
  assert.match(String(shipped.supabaseAnonKey ?? ""), /^sb_publishable_/);
  const resolvedShipped = resolveOnlineServiceConfig({ file: shipped, runtime: null });
  assert.equal(resolvedShipped.configured, true);
  assert.equal(resolvedShipped.accountFeaturesEnabled, true);
  assert.deepEqual([...resolvedShipped.oauthProviders], ["google", "line", "discord"]);
  assert.deepEqual([...resolvedShipped.oauthProvidersClosed], ["facebook"], "its key stays and says that it is not open yet");
  assert.deepEqual([...resolveOnlineServiceConfig({ file: shipped, runtime: { oauthProviders: ["google", "facebook"] } }).oauthProvidersClosed], [], "a page with its own login list brings its own closed list");
  assert.deepEqual([...resolveOnlineServiceConfig({ file: { ...shipped, oauthProviders: ["google", "facebook"] }, runtime: null }).oauthProvidersClosed], [], "an open login is never closed");
  assert.equal(resolvedShipped.arenaServer, "https://live.cyberpartnergame.com");
  assert.equal(resolvedShipped.emailSignIn, false);
  assert.equal(resolvedShipped.bindReward, false);
  assert.equal(resolvedShipped.rehearsal, false);
  assert.equal(resolvedShipped.url, shipped.supabaseUrl);
  assert.equal(resolvedShipped.anonKey, shipped.supabaseAnonKey);
  assert.equal(resolvedShipped.telemetryConfigured, true);
  // The one switch still closes everything: the same file with it off resolves to no account features at all.
  const switchedOff = resolveOnlineServiceConfig({ file: { ...shipped, accountFeaturesEnabled: false }, runtime: null });
  assert.equal(switchedOff.configured, false);
  assert.deepEqual([...switchedOff.oauthProviders, ...switchedOff.oauthProvidersClosed], []);
  assert.equal(switchedOff.url, "");
});

test("when accountFeaturesEnabled is false, filled Supabase credentials trigger ZERO account, friends, cloud-save, bind-reward or PvP requests", async () => {
  const shipped = JSON.parse(fs.readFileSync("src/data/championship/online-service.v1.json", "utf8"));
  const configs = [
    resolveOnlineServiceConfig({ file: { supabaseUrl: PROJECT, supabaseAnonKey: "sb_publishable_abc" }, runtime: null }),
    resolveOnlineServiceConfig({ file: { supabaseUrl: PROJECT, supabaseAnonKey: "sb_publishable_abc", accountFeaturesEnabled: false, googleSignIn: true, oauthProviders: ["google", "discord"] }, runtime: null }),
    resolveOnlineServiceConfig({ file: { ...shipped, accountFeaturesEnabled: false }, runtime: null })
  ];
  for (const config of configs) {
    assert.equal(config.configured, false);
    assert.equal(config.accountFeaturesEnabled, false);
    assert.deepEqual(config.oauthProviders, []);
    let networkCalls = 0;
    const service = createChampionshipCloudService({
      config,
      win: noWin,
      nav: { onLine: true },
      sessionStorage: createChampionshipOnlineSessionPort({ storage: memoryStorage() }),
      loadLibrary: async () => { networkCalls += 1; throw new Error("FORBIDDEN_CLOUD_LIBRARY_LOAD"); },
      createSupabase: () => { networkCalls += 1; throw new Error("FORBIDDEN_SUPABASE_CLIENT_CREATE"); }
    });
    const summary = await service.getIdentitySummary();
    assert.equal(summary.mode, "LOCAL_SIMULATION");
    assert.equal(summary.configured, false);
    assert.equal(summary.simulated, true);
    await service.bindEmail("player@example.com");
    await service.bindProvider("google");
    await service.claimBindReward({ saveRef: "a".repeat(64) });
    assert.equal((await service.recoverBindReward({ saveRef: "a".repeat(64) })).reason, "CLOUD_NOT_CONFIGURED");
    await service.backupNow(JSON.stringify({ schemaVersion: 5, progression: { revision: 1 } }));
    await service.backupInBackground(JSON.stringify({ schemaVersion: 5, progression: { revision: 2 } }));
    await service.cloudMovedOn(JSON.stringify({ schemaVersion: 5, progression: { revision: 2 } }));
    await service.peekCloudSave();
    await service.createTransferCode();
    await service.findTamer("482916035");
    await service.listFriends();
    await service.addFriend("482916035");
    await service.ladderOpponents(1);
    await service.setDefenseTeam({ passwordCode: "CM26-TEST", members: [] });
    const roomAdapter = await service.roomAdapter();
    assert.equal(roomAdapter.mode, "LOCAL_SIMULATION");
    await roomAdapter.createRoom("INVITE", 4);
    await roomAdapter.joinRoom("1234");
    assert.equal(networkCalls, 0, "accountFeaturesEnabled=false must never load Supabase or issue cloud account/friends/save/room requests");
    service.dispose();
  }
});

// ---- envelope ----------------------------------------------------------------
test("the cloud envelope hashes the exact save text and only a server echo confirms a sync", async () => {
  const text = JSON.stringify({ schemaVersion: 5, progression: { revision: 42, nativeOpening: { trainerName: "小光" } }, shop: { bits: 1200 }, creature: { instances: [{}, {}] }, updatedAt: "2026-10-28T00:00:00.000Z" });
  const envelope = await buildCloudSaveEnvelope(text, { deviceLabel: "test" });
  assert.equal(envelope.contentSha256, await sha256Hex(text)); assert.match(envelope.contentSha256, /^[0-9a-f]{64}$/);
  assert.equal(envelope.gameRevision, 42); assert.equal(envelope.summary.trainerName, "小光"); assert.equal(envelope.summary.roster, 2);
  assert.equal(confirmsSync({ ok: true, serverRevision: 1, contentSha256: envelope.contentSha256 }, envelope), true);
  assert.equal(confirmsSync({ ok: true, serverRevision: 1, contentSha256: "0".repeat(64) }, envelope), false);
  assert.equal(summarizeSaveText("not json").valid, false);
  await assert.rejects(() => buildCloudSaveEnvelope("x".repeat(300000)), /TOO_LARGE/);
});

// ---- local simulation --------------------------------------------------------
test("the local simulation answers every panel in memory: identity, friends, defense mirror, rooms, backup and transfer", async () => {
  const timers = fakeTimers();
  const sim = createLocalSimulationAdapter({ random: () => 0.42, now: () => "2026-10-28T00:00:00.000Z", setTimer: timers.setTimer, clearTimer: timers.clearTimer,
    ownDefenseCode: async () => "CM26-PASSWORD-2.OWN", simulateGuestReply: async invite => invite === "INVITE" ? "REPLY" : null });
  const identity = await sim.ensureIdentity({ preferredCode: "482916035", tamerName: "T" });
  assert.equal(identity.tamerCode, "482916035"); assert.equal(identity.isAnonymous, true); assert.equal(identity.simulated, true);
  const friends = await sim.listFriends(); assert.equal(friends[0].status, "pending"); assert.equal(friends[0].direction, "incoming");
  assert.equal((await sim.respondFriendRequest(friends[0].friendshipId, true)).status, "accepted");
  const rivals = await sim.listRivals(); const added = await sim.sendFriendRequest(rivals[1].tamerCode); assert.equal(added.ok, true);
  await timers.tick(2000); assert.equal((await sim.listFriends()).find(f => f.friendshipId === added.friendshipId).status, "accepted");
  assert.equal((await sim.sendFriendRequest("100000001")).reason, "TAMER_NOT_FOUND");
  const defense = await sim.getFriendDefenseTeam(rivals[0].userId); assert.equal(defense.defenseTeam.passwordCode, "CM26-PASSWORD-2.OWN"); assert.equal(defense.defenseTeam.mirrored, true);
  assert.equal((await sim.pickLadderOpponents(2)).length, 2);
  const room = await sim.createRoom("INVITE", 4); assert.match(room.roomCode, /^[0-9]{4}$/);
  const seen = []; sim.subscribeMatch(room.matchId, m => seen.push(m.status));
  await timers.tick(2000);
  assert.deepEqual(seen, ["joined", "ready"]); assert.equal((await sim.getMatch(room.matchId)).replyCode, "REPLY");
  assert.equal((await sim.setReady(room.matchId)).status, "playing");
  assert.equal((await sim.reportResult(room.matchId, { winnerId: identity.userId })).status, "finished");
  assert.equal((await sim.joinRoom("0000")).ok, false);
  const envelope = await buildCloudSaveEnvelope(JSON.stringify({ schemaVersion: 5, progression: { revision: 1 } }), { deviceLabel: "t" });
  const up = await sim.uploadSave(envelope, null); assert.equal(up.serverRevision, 1);
  assert.equal((await sim.uploadSave(envelope, 0)).reason, "CONFLICT");
  assert.equal((await sim.uploadSave(envelope, null)).reason, "CONFLICT", "an unknown baseline never overwrites an existing cloud copy");
  assert.equal((await sim.uploadSave(envelope, null, { force: true })).serverRevision, 2, "only an explicit force replaces it");
  const code = await sim.createTransferCode(); assert.equal(code.ok, true);
  assert.equal((await sim.redeemTransferCode(code.transferCode.toLowerCase())).payload, envelope.payload);
  assert.equal((await sim.redeemTransferCode(code.transferCode)).reason, "TRANSFER_CODE_INVALID");
});

// ---- Supabase adapter against a fake client ----------------------------------
function fakeLibrary(log) {
  let session = null;
  const rpcAnswers = { ensure_tamer_profile: args => ({ userId: "u1", tamerCode: args.p_preferred_code ?? "555000111", tamerName: args.p_tamer_name, rankTitle: "", acePartner: {}, isAnonymous: true, hasDefenseTeam: false }),
    upload_cloud_save: args => args.p_expected_revision === 7 ? { ok: false, reason: "CONFLICT", serverRevision: 9 } : { ok: true, serverRevision: (args.p_expected_revision ?? 0) + 1, contentSha256: args.p_content_sha256, updatedAt: "2026-10-28T00:00:00.000Z" },
    list_friend_cards: () => [{ friendshipId: "f1", status: "accepted", tamerCode: "666000222" }], create_pvp_room: args => ({ ok: true, matchId: "m1", roomCode: "1234", seed: 5, status: "open" }),
    join_pvp_room: () => ({ ok: true, matchId: "m1", roomCode: "1234", inviteCode: "INV", seed: 5 }), submit_pvp_reply: () => ({ ok: true, status: "ready" }), set_pvp_ready: () => ({ ok: true, status: "playing" }),
    get_pvp_match: () => ({ matchId: "m1", status: "playing", replyCode: "REP", hostReady: true, guestReady: true }), delete_my_online_data: () => ({ ok: true }) };
  return { createClient(url, key, options) {
    log.push(["createClient", url, key, options.auth.storageKey, options.auth.persistSession, options.auth.flowType]);
    return {
      auth: { async getSession() { return { data: { session } }; }, async signInAnonymously() { session = { user: { id: "u1", is_anonymous: true, identities: [{ provider: "anonymous" }] } }; log.push(["anon"]); return { data: session, error: null }; },
        async updateUser(attrs) { log.push(["updateUser", attrs]); return { error: null }; }, async verifyOtp(args) { log.push(["verifyOtp", args.type]); session = { user: { id: "u1", email: args.email, is_anonymous: false, identities: [{ provider: "email" }] } }; return { data: session, error: null }; },
        async linkIdentity(args) { log.push(["link", args.provider]); return { error: null }; }, async signInWithOtp() { return { error: null }; }, async signOut() { session = null; return { error: null }; } },
      async rpc(name, args) { log.push(["rpc", name]); const answer = rpcAnswers[name]; return answer ? { data: answer(args ?? {}), error: null } : { data: null, error: { code: "PGRST202", message: "missing" } }; },
      channel() { const ch = { on() { return ch; }, subscribe() { return ch; }, async httpSend() {} }; return ch; }, removeChannel() {}, realtime: { async setAuth() {} }
    };
  } };
}

/** One account's cloud with the migration's If-Match rule, reachable from several devices; each device keeps its own storage across reloads. */
function fakeCloud({ linked = true } = {}) {
  let row = null, lose = false, drop = false, signups = 0, codes = 0;
  const now = "2026-12-16T00:00:00.000Z";
  const rpc = {
    ensure_tamer_profile: () => ({ userId: "u1", tamerCode: "555000111" }),
    upload_cloud_save(args) {
      if (drop) { drop = false; return null; }
      if (row && !args.p_force && row.serverRevision !== args.p_expected_revision) return { ok: false, reason: "CONFLICT", serverRevision: row.serverRevision, contentSha256: row.contentSha256, updatedAt: now };
      row = { serverRevision: (row?.serverRevision ?? 0) + 1, contentSha256: args.p_content_sha256, gameRevision: args.p_game_revision, payload: args.p_payload };
      if (lose) { lose = false; return null; }
      return { ok: true, serverRevision: row.serverRevision, contentSha256: row.contentSha256, updatedAt: now };
    },
    download_cloud_save: () => row ? { ok: true, ...row, updatedAt: now } : { ok: false, reason: "NO_CLOUD_SAVE" },
    delete_my_online_data() { row = null; return { ok: true }; },
    create_transfer_code() { codes++; return row ? { ok: true, transferCode: "K7M-2QX" } : { ok: false, reason: "BACKUP_REQUIRED" }; }
  };
  const user = () => ({ id: "u1", is_anonymous: !linked, identities: [{ provider: linked ? "google" : "anonymous" }] });
  function open(kept, online) {
    const nav = { onLine: online }, handlers = {}, win = { addEventListener(type, fn) { handlers[type] = fn; }, removeEventListener() {} };
    const library = { createClient: () => ({ auth: { async getSession() { return { data: { session: kept.session } }; }, async signInAnonymously() { signups++; kept.session = { user: user() }; return { data: kept.session, error: null }; },
      async signOut() { kept.session = null; return { error: null }; }, async linkIdentity() { return { error: null }; } }, async rpc(name, args) { const data = rpc[name](args ?? {}); return data ? { data, error: null } : { data: null, error: { message: "Failed to fetch" } }; } }) };
    const service = createChampionshipCloudService({ config: resolveOnlineServiceConfig({ file: { supabaseUrl: PROJECT, supabaseAnonKey: "sb_publishable_x", accountFeaturesEnabled: true }, runtime: null }),
      win, nav, sessionStorage: createChampionshipOnlineSessionPort({ storage: kept.storage }), loadLibrary: async () => library });
    return { service, kept, reload: () => open(kept, true), goOnline() { nav.onLine = true; handlers.online(); } };
  }
  return { row: () => row, signups: () => signups, codes: () => codes, loseNextAnswer() { lose = true; }, dropNextRequest() { drop = true; }, endSession(device) { device.kept.session = null; },
    clearRow() { row = null; },
    supportPutsBack(payload) { row = { ...row, serverRevision: row.serverRevision + 1, contentSha256: "f".repeat(64), payload }; },
    device: ({ online = true } = {}) => open({ storage: memoryStorage(), session: linked ? { user: user() } : null }, online) };
}
const saveText = (saveId, revision) => JSON.stringify({ schemaVersion: 5, flags: { saveId }, progression: { revision } });

test("the Supabase adapter signs in anonymously once, keeps the uid through email binding, and maps RPC answers", async () => {
  const log = [], storage = memoryStorage();
  const port = createChampionshipOnlineSessionPort({ storage });
  const adapter = createSupabaseAdapter({ library: fakeLibrary(log), url: PROJECT, anonKey: "sb_publishable_x", sessionStorage: port, win: noWin, setIntervalFn: () => 0, clearIntervalFn() {} });
  assert.deepEqual(log[0], ["createClient", PROJECT, "sb_publishable_x", "championship-online", true, "pkce"]);
  const identity = await adapter.ensureIdentity({ preferredCode: "482916035", tamerName: "T" });
  // Review 2026-12-17: the server issues the code; the one this device made up is not sent.
  assert.equal(identity.userId, "u1"); assert.equal(identity.tamerCode, "555000111"); assert.equal(identity.isAnonymous, true);
  await adapter.ensureIdentity({}); assert.equal(log.filter(e => e[0] === "anon").length, 1, "a second ensure reuses the session");
  assert.equal((await adapter.bindEmail("a@b.c")).step, "OTP_SENT");
  const bound = await adapter.verifyEmailOtp("a@b.c", "123456"); assert.equal(bound.identity.email, "a@b.c"); assert.equal(bound.identity.isAnonymous, false); assert.equal(bound.identity.userId, "u1");
  assert.ok(log.some(e => e[0] === "verifyOtp" && e[1] === "email_change"));
  assert.equal((await adapter.bindGoogle({ redirectTo: "x" })).redirect, true);
  assert.equal((await adapter.uploadSave({ payload: "p", contentSha256: "a".repeat(64), gameRevision: 1, summary: {}, deviceLabel: "d" }, 7)).reason, "CONFLICT");
  assert.deepEqual((await adapter.listFriends()).map(f => f.tamerCode), ["666000222"]);
  assert.equal(await adapter.findTamer("x"), null, "a missing RPC answers null, never a card");
  assert.equal((await adapter.createRoom("INV", 4)).roomCode, "1234");
});

test("the online session port keeps the auth session under one product key and never another", () => {
  assert.equal(CHAMPIONSHIP_ONLINE_SESSION_KEY, CHAMPIONSHIP_ONLINE_SESSION_STORAGE_KEY);
  assert.equal(isForbiddenChampionshipStorageKey(CHAMPIONSHIP_ONLINE_SESSION_KEY), false);
  assert.match(CHAMPIONSHIP_ONLINE_SESSION_KEY, /^championshipModernSave:/);
  const storage = memoryStorage(), port = createChampionshipOnlineSessionPort({ storage });
  assert.equal(port.getItem("championship-online"), null);
  port.setItem("championship-online", "{\"access_token\":\"t\"}"); port.setItem("championship-online-code-verifier", "v");
  assert.deepEqual(storage.keys(), [CHAMPIONSHIP_ONLINE_SESSION_KEY]);
  assert.equal(port.getItem("championship-online"), "{\"access_token\":\"t\"}");
  port.removeItem("championship-online"); port.removeItem("championship-online-code-verifier");
  assert.deepEqual(storage.keys(), [], "an emptied session removes the key entirely");
  assert.throws(() => createChampionshipOnlineSessionPort({}), TypeError);
});

// ---- facade ------------------------------------------------------------------
test("the facade simulates only without a cloud; a configured cloud that cannot be reached is an error, never a simulated success", async () => {
  const log = [];
  const unconfigured = createChampionshipCloudService({ config: resolveOnlineServiceConfig({ file: { supabaseUrl: "", supabaseAnonKey: "" }, runtime: null }), win: noWin, nav: { onLine: true }, loadLibrary: async () => { throw new Error("must not load"); } });
  const summary = await unconfigured.getIdentitySummary();
  assert.equal(summary.mode, "LOCAL_SIMULATION"); assert.equal(summary.simulated, true); assert.match(summary.tamerCode, /^[1-9][0-9]{8}$/); assert.equal(summary.configured, false);
  const configured = resolveOnlineServiceConfig({ file: { supabaseUrl: PROJECT, supabaseAnonKey: "sb_publishable_x", accountFeaturesEnabled: true }, runtime: null });
  const offline = createChampionshipCloudService({ config: configured, win: noWin, nav: { onLine: false }, loadLibrary: async () => { throw new Error("must not load"); } });
  const away = await offline.getIdentitySummary();
  assert.equal(away.simulated, false); assert.equal(away.error, "NETWORK");
  await assert.rejects(offline.backupNow("{}"), error => error.reason === "NETWORK");
  await assert.rejects(offline.listFriends(), error => error.reason === "NETWORK");
  const storage = memoryStorage();
  const cloud = createChampionshipCloudService({ config: configured, win: noWin, nav: { onLine: true }, sessionStorage: createChampionshipOnlineSessionPort({ storage }), loadLibrary: async () => fakeLibrary(log),
    hooks: { preferredCode: () => "777000333", tamerName: () => "T" } });
  const id = await cloud.getIdentitySummary();
  assert.equal(id.mode, "SUPABASE"); assert.equal(id.tamerCode, "555000111"); assert.equal(id.simulated, false);
  const text = JSON.stringify({ schemaVersion: 5, progression: { revision: 3 } });
  const first = await cloud.backupNow(text); assert.equal(first.ok, true); assert.equal(cloud.state.syncState, "SYNCED"); assert.equal(cloud.state.lastSync.serverRevision, 1);
  // A library that does not load answers like a lost network: no simulated backup, and the panel does not break.
  const broken = createChampionshipCloudService({ config: configured, win: noWin, nav: { onLine: true }, loadLibrary: async () => { throw new Error("SUPABASE_LOADER_FAILED"); } });
  assert.equal((await broken.getIdentitySummary()).error, "NETWORK"); assert.notEqual(broken.state.syncState, "SYNCED");
  await assert.rejects(broken.backupNow("{}"), error => error.reason === "NETWORK"); assert.equal(broken.state.libraryError, "SUPABASE_LOADER_FAILED");
});

test("an offline app cycle with the service created touches only the save key", async () => {
  const storage = memoryStorage();
  const app = createChampionshipStandaloneApp({ storage, catalog, cages: presentation.cages, now: () => "2026-08-28T12:00:00.000Z" });
  await app.newGame(); app.save();
  const service = createChampionshipCloudService({ config: resolveOnlineServiceConfig({ file: { supabaseUrl: "", supabaseAnonKey: "" }, runtime: null }), win: noWin, nav: { onLine: true },
    sessionStorage: createChampionshipOnlineSessionPort({ storage }) });
  await service.getIdentitySummary(); await service.listFriends(); await service.backupNow(app.persistenceFacade().exportRecovery().text);
  await app.dispose();
  assert.deepEqual(storage.touched(), [CHAMPIONSHIP_MODERN_SAVE_KEY]);
  const port = createChampionshipPersistentSavePort({ storage: memoryStorage() });
  assert.equal(port.adoptExternalText("nope").ok, false);
});

// ---- room session ------------------------------------------------------------
test("a room carries the invite and reply codes and hands both sides a prepared link battle after the countdown", async () => {
  const timers = fakeTimers();
  const sim = createLocalSimulationAdapter({ random: () => 0.5, setTimer: timers.setTimer, clearTimer: timers.clearTimer, simulateGuestReply: async invite => `REPLY:${invite}` });
  await sim.ensureIdentity({});
  const game = { createInvite: async ids => ({ ok: true, inviteCode: `INV:${ids.join(",")}` }), prepareGuest: async (invite, ids) => ({ ok: true, replyCode: `REPLY:${invite}`, parties: [[], []], localTeamIndex: 1 }), prepareHost: async (invite, reply) => ({ ok: true, parties: [[], []], localTeamIndex: 0, invite, reply }) };
  const session = createPvpRoomSession({ adapter: sim, game, codeLength: 4, setTimer: timers.setTimer, clearTimer: timers.clearTimer });
  const phases = []; session.subscribe(state => phases.push(state.phase));
  await session.host({ instanceIds: ["a", "b"] });
  assert.equal(session.state.phase, "waiting"); assert.match(session.state.roomCode, /^[0-9]{4}$/);
  await timers.tick(1600); await timers.tick(0);
  assert.equal(session.state.phase, "countdown"); assert.equal(session.state.prepared.reply, "REPLY:INV:a,b");
  await timers.tick(PVP_COUNTDOWN_MS);
  // Presence (2026-10-29) also notifies, so the same phase can repeat; the phase order is what matters.
  assert.equal(session.state.phase, "playing"); assert.deepEqual(phases.filter((phase, i) => phase !== phases[i - 1]), ["idle", "creating", "waiting", "joined", "ready", "countdown", "playing"]);
  const failed = createPvpRoomSession({ adapter: sim, game: { ...game, createInvite: async () => ({ ok: false, reason: "NO_TEAM" }) }, setTimer: timers.setTimer, clearTimer: timers.clearTimer });
  assert.equal((await failed.host({ instanceIds: [] })).reason, "NO_TEAM");
  session.dispose(); failed.dispose();
});

test("online copy is complete in five locales and the System menu lists friends and account", () => {
  const keys = Object.keys(ONLINE_COPY["zh-Hant"]);
  for (const locale of ["en", "ja", "th", "vi"]) assert.deepEqual(Object.keys(ONLINE_COPY[locale]).sort(), [...keys].sort(), locale);
  for (const id of ["friends", "account"]) assert.ok(TOOLBAR_PRODUCT_ENTRIES.SYSTEM.some(e => e.id === id && e.action), id);
  assert.ok(TOOLBAR_MENU_GROUPS.SYSTEM.some(group => group.entries.includes("friends") && group.entries.includes("account")));
});

test("a first backup on a device that has never synced stops at the conflict chooser instead of overwriting", async () => {
  const cloud = fakeCloud(), phone = cloud.device(), laptop = cloud.device();
  assert.equal((await phone.service.backupNow(saveText("a", 90))).ok, true);
  const blocked = await laptop.service.backupNow(saveText("a", 2));
  assert.equal(blocked.reason, "CONFLICT"); assert.equal(laptop.service.state.syncState, "CHOICE");
  assert.equal(cloud.row().payload, saveText("a", 90), "the newer cloud save is still there");
  assert.equal((await cloud.device().service.backupNow(saveText("a", 90))).ok, true, "identical content adopts the cloud revision");
  assert.equal((await laptop.service.backupNow(saveText("a", 2), { force: true })).ok, true); assert.equal(cloud.row().payload, saveText("a", 2));
});

test("the guest pass is issued when connectivity returns, and nothing simulated stood in before", async () => {
  const cloud = fakeCloud({ linked: false }), phone = cloud.device({ online: false });
  assert.equal((await phone.service.getIdentitySummary()).error, "NETWORK"); assert.equal(phone.service.state.identity, null);
  phone.goOnline();
  const online = await phone.service.getIdentitySummary();
  assert.equal(online.mode, "SUPABASE"); assert.equal(online.simulated, false); assert.equal(cloud.signups(), 1);
  assert.equal((await phone.service.backupNow(saveText("a", 1))).ok, true);
});

// ---- the cloud copy across reloads, devices and new games (Owner 2026-12-16) --
test("the sync baseline survives a reload, so the next backup goes forward without a question", async () => {
  const cloud = fakeCloud(), phone = cloud.device();
  assert.equal((await phone.service.backupNow(saveText("a", 5))).ok, true);
  const later = phone.reload();
  assert.equal((await later.service.backupNow(saveText("a", 6))).serverRevision, 2);
  assert.equal(later.service.lastBackupOf(saveText("a", 6)).serverRevision, 2);
});

test("a new game, an older save or another account never replaces the cloud copy on its own", async () => {
  const cloud = fakeCloud(), phone = cloud.device();
  await phone.service.backupNow(saveText("a", 50));
  for (const other of [saveText("b", 60), saveText("a", 49), JSON.stringify({ schemaVersion: 5, progression: { revision: 99 } })]) {
    const page = phone.reload();
    assert.equal((await page.service.backupInBackground(other)).ok, false);
    assert.equal((await page.service.backupNow(other)).reason, "CONFLICT");
    assert.equal(cloud.row().payload, saveText("a", 50));
  }
  // The refused attempts changed no note: the real save still goes forward.
  assert.equal((await phone.reload().service.backupInBackground(saveText("a", 51))).ok, true); assert.equal(cloud.row().payload, saveText("a", 51));
});

test("a first upload that never arrived is sent again, and never lets another game replace this one unasked", async () => {
  const cloud = fakeCloud(), phone = cloud.device();
  cloud.dropNextRequest();
  assert.equal((await phone.service.backupNow(saveText("a", 10))).ok, false);
  assert.equal(cloud.row(), null);
  // Reviewed 2026-12-17: the note of the failed upload used to read as "another device went on" at the next launch.
  const other = cloud.device(); await other.service.backupNow(saveText("b", 1), { force: true });
  assert.equal((await phone.reload().service.compareWithCloud(saveText("a", 500))).action, "OTHER_GAME", "the player is asked");
  assert.equal((await phone.reload().service.backupInBackground(saveText("a", 500))).reason, "CONFLICT", "and the retry cannot overwrite the account");
  assert.equal(cloud.row().payload, saveText("b", 1));
  // With the account still empty the retry is the backup that was missing.
  const empty = fakeCloud(), tablet = empty.device();
  empty.dropNextRequest();
  assert.equal((await tablet.service.backupNow(saveText("a", 10))).ok, false);
  assert.equal((await tablet.service.backupInBackground(saveText("a", 11))).ok, true); assert.equal(empty.row().payload, saveText("a", 11));
  assert.equal((await tablet.reload().service.backupInBackground(saveText("z", 1))).reason, "NOT_MATCHED", "a game that was never sent is still left alone");
});

test("a choice put off holds the automatic backup for the page", async () => {
  const cloud = fakeCloud(), phone = cloud.device();
  await phone.service.backupNow(saveText("a", 1));
  const found = await phone.service.compareWithCloud(saveText("a", 1));
  phone.service.holdForChoice(found.cloud);
  assert.equal(phone.service.state.syncState, "CHOICE");
  assert.equal((await phone.service.backupInBackground(saveText("a", 2))).reason, "CHOICE_OPEN");
  assert.equal(cloud.row().payload, saveText("a", 1));
});

test("leaving the room page gives the room back, also while it is still being opened", async () => {
  const calls = [], game = { createInvite: async () => ({ ok: true, inviteCode: "INV" }), prepareGuest: async () => ({ ok: true, replyCode: "R" }), prepareHost: async () => ({ ok: true }) };
  let release = null;
  const adapter = { createRoom: () => new Promise(resolve => { release = () => resolve({ ok: true, matchId: "m1", roomCode: "1234" }); }), joinRoom: async () => ({ ok: true, matchId: "m2", roomCode: "1234", inviteCode: "INV" }),
    cancelRoom: async id => { calls.push(`cancel:${id}`); return { ok: true }; }, subscribeMatch: () => { calls.push("watch"); return () => calls.push("unwatch"); }, submitReply: async () => ({ ok: true }), setReady: async () => ({ status: "ready" }) };
  const waiting = createPvpRoomSession({ adapter: { ...adapter, createRoom: async () => ({ ok: true, matchId: "m0", roomCode: "0000" }) }, game });
  await waiting.host({ instanceIds: ["a"] }); waiting.dispose(); waiting.dispose();
  assert.deepEqual(calls, ["watch", "cancel:m0", "unwatch"]);
  calls.length = 0;
  const opening = createPvpRoomSession({ adapter, game }), hosting = opening.host({ instanceIds: ["a"] });
  await new Promise(resolve => setTimeout(resolve, 0)); opening.dispose(); release(); await hosting;
  assert.deepEqual(calls, ["cancel:m1"], "no watcher is left behind");
  calls.length = 0;
  const guest = createPvpRoomSession({ adapter, game }); await guest.join({ roomCode: "1234", instanceIds: ["a"] }); guest.dispose();
  assert.deepEqual(calls, ["watch", "cancel:m2", "unwatch"]);
});

test("a page closed mid-upload recognises its own copy next time instead of calling it another device's", async () => {
  const cloud = fakeCloud(), phone = cloud.device();
  await phone.service.backupNow(saveText("a", 1));
  cloud.loseNextAnswer();
  assert.equal((await phone.service.backupNow(saveText("a", 2))).ok, false, "no echo, no success");
  assert.notEqual(phone.service.state.syncState, "SYNCED");
  const next = phone.reload();
  assert.equal(await next.service.cloudMovedOn(saveText("a", 3)), false);
  assert.equal((await next.service.backupInBackground(saveText("a", 3))).ok, true); assert.equal(cloud.row().payload, saveText("a", 3));
});

test("several uploads in a row that were never confirmed stay this device's own copies (2026-12-24)", async () => {
  const cloud = fakeCloud(), phone = cloud.device();
  await phone.service.backupNow(saveText("a", 1));
  cloud.loseNextAnswer(); await phone.service.backupNow(saveText("a", 2)); // stored, the answer is lost
  cloud.dropNextRequest(); await phone.service.backupNow(saveText("a", 3)); // never arrives
  const reopened = phone.reload();
  assert.equal((await reopened.service.compareWithCloud(saveText("a", 4))).action, "UPLOAD", "the older own copy never replaces this device's play");
  assert.equal(await reopened.service.cloudMovedOn(saveText("a", 4)), false);
  assert.equal((await phone.service.backupNow(saveText("a", 4))).ok, true, "no question about another device");
  assert.equal(cloud.row().payload, saveText("a", 4));
  // A confirmed upload ends the memory: from here only a copy that really is another device's counts as one.
  const laptop = cloud.device();
  laptop.service.adoptCloudBaseline(await laptop.service.peekCloudSave());
  assert.equal((await laptop.service.backupNow(saveText("a", 5))).ok, true);
  assert.equal(await phone.reload().service.cloudMovedOn(saveText("a", 4)), true);
});

test("an imported older backup asks which progress goes on, instead of reloading for ever (2026-12-24)", async () => {
  const cloud = fakeCloud(), phone = cloud.device();
  await phone.service.backupNow(saveText("a", 9));
  const page = phone.reload();
  assert.equal((await page.service.compareWithCloud(saveText("a", 4))).action, "OTHER_GAME");
  assert.equal((await page.service.backupNow(saveText("a", 4), { force: true })).ok, true, "the player kept the file");
  assert.equal((await phone.reload().service.compareWithCloud(saveText("a", 5))).action, "UPLOAD");
});

test("an older backup still asks after play went on, or when the newest upload was never confirmed (2026-12-24)", async () => {
  const cloud = fakeCloud(), phone = cloud.device();
  await phone.service.backupNow(saveText("a", 50));
  phone.service.forgetBaseline(); // what the import does
  const page = phone.reload();
  assert.equal((await page.service.backupInBackground(saveText("a", 51))).reason, "NOT_MATCHED", "the cloud copy stays as it is");
  assert.equal((await page.service.compareWithCloud(saveText("a", 51))).action, "OTHER_GAME");
  const second = fakeCloud(), tablet = second.device();
  await tablet.service.backupNow(saveText("a", 50)); second.loseNextAnswer(); await tablet.service.backupNow(saveText("a", 79));
  assert.equal((await tablet.reload().service.compareWithCloud(saveText("a", 60))).action, "OTHER_GAME", "79 arrived although its answer was lost");
  assert.equal((await tablet.reload().service.compareWithCloud(saveText("a", 80))).action, "UPLOAD");
});

test("a long time without an answer never drops the copy that got through first", async () => {
  const cloud = fakeCloud(), phone = cloud.device();
  await phone.service.backupNow(saveText("a", 1));
  cloud.loseNextAnswer(); await phone.service.backupNow(saveText("a", 2));
  for (let revision = 3; revision < 330; revision++) { cloud.dropNextRequest(); await phone.service.backupNow(saveText("a", revision)); }
  assert.equal((await phone.reload().service.compareWithCloud(saveText("a", 330))).action, "UPLOAD");
});

test("another device's progress is noticed when the save opens, and the background backup stops at the choice", async () => {
  const cloud = fakeCloud(), phone = cloud.device(), laptop = cloud.device();
  await phone.service.backupNow(saveText("a", 1));
  laptop.service.adoptCloudBaseline(await laptop.service.peekCloudSave());
  assert.equal((await laptop.service.backupNow(saveText("a", 2))).ok, true);
  const opened = phone.reload();
  assert.equal(await opened.service.cloudMovedOn(saveText("a", 1)), true);
  assert.equal((await opened.service.backupInBackground(saveText("a", 4))).reason, "CONFLICT");
  assert.equal((await opened.service.backupInBackground(saveText("a", 5))).reason, "CHOICE_OPEN");
  assert.equal(cloud.row().payload, saveText("a", 2));
});

test("an ended session of a linked account asks for a sign-in and never becomes a new guest", async () => {
  const cloud = fakeCloud(), phone = cloud.device();
  await phone.service.backupNow(saveText("a", 1));
  const before = cloud.signups(); cloud.endSession(phone);
  const page = phone.reload(), summary = await page.service.getIdentitySummary();
  assert.equal(summary.error, "SIGNED_OUT"); assert.equal(summary.isAnonymous, false); assert.equal(summary.tamerCode, "555000111");
  assert.equal((await page.service.backupInBackground(saveText("a", 2))).reason, "SIGNED_OUT"); assert.equal(cloud.signups(), before);
  await page.service.signOut();
  assert.equal(page.service.state.account, null);
  assert.equal(page.service.backsUp(), null, "who signed out gets no new guest by themselves");
  assert.equal((await page.service.backupInBackground(saveText("a", 3))).reason, "NOT_LINKED"); assert.equal(cloud.signups(), before);
});

test("Owner 2026-12-25: a guest gets an ID and a cloud copy by themselves, and the copy follows the save played here", async () => {
  const cloud = fakeCloud({ linked: false }), phone = cloud.device();
  assert.equal(phone.service.backsUp(), "guest");
  assert.equal((await phone.service.backupInBackground("{}")).reason, "NOT_MATCHED"); assert.equal(cloud.signups(), 0, "no game, no guest");
  // A key pressed while the first backup signs in finds the same guest.
  const [first, seen] = await Promise.all([phone.service.backupInBackground(saveText("a", 1)), phone.service.ensureGuest()]);
  assert.equal(first.ok, true); assert.equal(seen.tamerCode, "555000111"); assert.equal(cloud.signups(), 1);
  assert.equal(cloud.row().gameRevision, 1); assert.ok(phone.service.lastBackupOf(saveText("a", 1)));
  assert.equal((await phone.service.backupInBackground(saveText("a", 1))).unchanged, true); assert.equal(cloud.row().serverRevision, 1);
  const page = phone.reload();
  assert.equal((await page.service.backupInBackground(saveText("a", 2))).ok, true);
  // A new game and an older file both win over the copy, without a question.
  assert.equal((await page.service.backupInBackground(saveText("b", 1))).ok, true); assert.equal(cloud.row().gameRevision, 1);
  assert.equal(page.service.state.syncState, "SYNCED"); assert.equal(page.service.state.conflict, null); assert.equal(cloud.signups(), 1);
});

test("a guest without a network waits, and deleted data does not come back until the player goes online", async () => {
  const cloud = fakeCloud({ linked: false }), phone = cloud.device({ online: false });
  assert.equal((await phone.service.backupInBackground(saveText("a", 1))).reason, "NETWORK"); assert.equal(cloud.signups(), 0);
  phone.goOnline(); assert.equal((await phone.service.backupInBackground(saveText("a", 1))).ok, true);
  assert.equal((await phone.service.deleteMyData()).ok, true);
  const page = phone.reload();
  for (const service of [phone.service, page.service]) { assert.equal(service.backsUp(), null); assert.equal((await service.backupInBackground(saveText("a", 2))).reason, "NOT_LINKED"); }
  assert.equal(cloud.row(), null);
  await page.service.ensureGuest(); assert.equal(page.service.backsUp(), "guest");
});

test("review 2026-12-25: an old tab's guest never writes over the account another tab signed in to", async () => {
  const cloud = fakeCloud({ linked: false }), tab = cloud.device();
  await tab.service.backupInBackground(saveText("a", 1));
  // Both tabs read one stored session; the other one is now a real account whose copy is another game.
  tab.kept.session = { user: { id: "u2", email: "p@example.com", is_anonymous: false, identities: [{ provider: "google" }] } };
  cloud.supportPutsBack("the account's own game"); const before = cloud.row();
  for (const revision of [2, 3, 4]) assert.equal((await tab.service.backupInBackground(saveText("a", revision))).reason, "NOT_MATCHED");
  assert.deepEqual(cloud.row(), before); assert.equal(cloud.signups(), 1); assert.equal(tab.service.state.account.linked, true, "the page learns whose session it is");
});

test("review 2026-12-25: another account signed in from a second tab never receives this tab's game", async () => {
  const cloud = fakeCloud(), tab = cloud.device();
  await tab.service.backupNow(saveText("a", 1)); cloud.clearRow();
  tab.kept.session = { user: { id: "u2", email: "p@example.com", is_anonymous: false, identities: [{ provider: "google" }] } };
  for (const revision of [2, 3, 4]) assert.equal((await tab.service.backupInBackground(saveText("a", revision))).reason, "NOT_MATCHED");
  assert.equal(cloud.row(), null); assert.equal(tab.service.state.account.userId, "u2");
});

test("review 2026-12-25: a backup that waited behind a deletion or a sign-out sends nothing and makes no guest", async () => {
  const guests = fakeCloud({ linked: false }), phone = guests.device();
  await phone.service.backupInBackground(saveText("a", 1));
  const [gone, late] = await Promise.all([phone.service.deleteMyData(), phone.service.backupInBackground(saveText("a", 2))]);
  assert.equal(gone.ok, true); assert.equal(late.ok, false); assert.equal(guests.row(), null); assert.equal(phone.service.backsUp(), null);
  const cloud = fakeCloud(), player = cloud.device();
  await player.service.backupNow(saveText("a", 1));
  const slow = player.service.backupNow(saveText("a", 2)), waiting = player.service.backupInBackground(saveText("a", 3));
  await player.service.signOut(); await slow.catch(() => {});
  assert.equal((await waiting).ok, false); assert.equal(cloud.signups(), 0); assert.ok(cloud.row().gameRevision < 3);
});

test("review 2026-12-25: a save support put back for a guest is not written over; the player chooses", async () => {
  const cloud = fakeCloud({ linked: false }), phone = cloud.device();
  await phone.service.backupInBackground(saveText("a", 5)); cloud.supportPutsBack(saveText("a", 3));
  assert.equal((await phone.service.backupInBackground(saveText("a", 6))).reason, "CONFLICT");
  assert.equal((await phone.service.backupInBackground(saveText("a", 7))).reason, "CHOICE_OPEN");
  const page = phone.reload(); assert.equal((await page.service.backupInBackground(saveText("a", 8))).reason, "CONFLICT", "asked again on the next visit");
  assert.equal(cloud.row().payload, saveText("a", 3));
  assert.equal((await page.service.backupNow(saveText("a", 8), { force: true })).ok, true);
  assert.equal((await page.service.backupInBackground(saveText("a", 9))).ok, true);
});

test("a transfer code is made only after the server confirmed the newest save, for a guest and for an account (2026-12-25)", async () => {
  for (const linked of [false, true]) {
    const cloud = fakeCloud({ linked }), phone = cloud.device();
    assert.equal((await phone.service.createTransferCode(saveText("a", 1))).ok, true); assert.equal(cloud.row().gameRevision, 1, "the first code makes the first copy");
    for (const lost of ["dropNextRequest", "loseNextAnswer"]) {
      const before = cloud.codes(); cloud[lost]();
      const refused = await phone.service.createTransferCode(saveText("a", lost === "dropNextRequest" ? 2 : 3));
      assert.equal(refused.ok, false, `${lost}, linked ${linked}`); assert.equal(refused.stage, "BACKUP"); assert.ok(refused.reason); assert.equal(refused.transferCode, undefined);
      assert.equal(cloud.codes(), before, "no code was even asked for");
    }
    assert.equal((await phone.service.createTransferCode(saveText("a", 4))).ok, true); assert.equal(cloud.row().payload, saveText("a", 4));
    // Nothing new to send: the server still confirms it in this press, so a copy it no longer has is made again.
    cloud.clearRow(); await phone.service.createTransferCode(saveText("a", 4)); assert.equal(cloud.row().payload, saveText("a", 4));
    cloud.supportPutsBack(saveText("a", 2)); const before = cloud.codes();
    assert.equal((await phone.service.createTransferCode(saveText("a", 4))).reason, "CONFLICT", "another copy up there: the player chooses first"); assert.equal(cloud.codes(), before);
  }
  const guests = fakeCloud({ linked: false }), player = guests.device();
  await player.service.createTransferCode(saveText("a", 5)); assert.equal((await player.service.createTransferCode(saveText("b", 1))).ok, true);
  assert.equal(guests.row().payload, saveText("b", 1), "a guest's new game goes along, not the old one");
  const offline = fakeCloud().device({ online: false }), out = await offline.service.createTransferCode(saveText("a", 1));
  assert.deepEqual([out.ok, out.stage, out.reason], [false, "BACKUP", "NETWORK"]);
  // A new device without a game: no guest is made for a code that could hand over nothing.
  const empty = fakeCloud({ linked: false }); assert.equal((await empty.device().service.createTransferCode(null)).reason, "NO_LOCAL_SAVE"); assert.equal(empty.signups(), 0);
  // Another tab signed in to another account whose copy happens to stand at the same revision: nothing of it is replaced.
  const shared = fakeCloud(), tab = shared.device(); await tab.service.backupNow(saveText("a", 1));
  tab.kept.session = { user: { id: "u2", email: "p@example.com", is_anonymous: false, identities: [{ provider: "google" }] } };
  const theirs = shared.row(); assert.deepEqual([(await tab.service.createTransferCode(saveText("a", 2))).reason, shared.codes()], ["NOT_MATCHED", 0]); assert.equal(shared.row(), theirs);
});

test("driven browsers and test copies of the game never fill the live project with guests", () => {
  const live = { file: { supabaseUrl: PROJECT, supabaseAnonKey: "sb_publishable_x", accountFeaturesEnabled: true }, runtime: null }, own = { url: PROJECT, anonKey: "sb_publishable_x" };
  const at = (hostname, more = {}) => createChampionshipCloudService({ config: resolveOnlineServiceConfig(live), nav: { onLine: true }, sessionStorage: createChampionshipOnlineSessionPort({ storage: memoryStorage() }),
    win: { addEventListener() {}, removeEventListener() {}, location: { hostname }, navigator: {}, ...more } }).backsUp();
  assert.equal(at("cyberpartnergame.com"), "guest");
  for (const host of ["localhost", "127.0.0.1", "[::1]", "192.168.1.20", "10.0.0.5", "172.20.3.4", "my-pc.local", "MY-PC", "test.cyberpartnergame.com"]) assert.equal(at(host), null, host);
  assert.equal(at("cyberpartnergame.com", { navigator: { webdriver: true } }), null);
  assert.equal(at("127.0.0.1", { __CHAMPIONSHIP_SUPABASE_CONFIG__: own }), "guest", "a check with a project of its own");
});

test("review 2026-12-17: a device remembers its account's logins, tells another account apart, and can go back to its own", async () => {
  const cloud = fakeCloud(), phone = cloud.device();
  await phone.service.getIdentitySummary();
  const own = phone.service.state.account;
  assert.deepEqual([own.userId, own.linked, [...own.providers]], ["u1", true, ["google"]]);
  // The session ended and the player signed in with a login of another account.
  phone.kept.session = { user: { id: "u2", is_anonymous: false, identities: [{ provider: "facebook" }] } };
  const page = phone.reload(), before = page.service.state.account;
  assert.deepEqual([before.userId, [...before.providers]], ["u1", ["google"]]);
  const now = await page.service.refreshIdentity();
  assert.equal(now.userId, "u2"); assert.notEqual(before.userId, now.userId);
  assert.equal((await page.service.returnToAccount(before)).ok, true);
  assert.equal(page.kept.session, null);
  const back = page.reload(), summary = await back.service.getIdentitySummary();
  assert.deepEqual([back.service.state.account.userId, [...back.service.state.account.providers]], ["u1", ["google"]]);
  assert.equal(summary.error, "SIGNED_OUT"); assert.equal(summary.isAnonymous, false);
});

test("review 2026-12-17: only a link this device started may go on to a sign-in, once and for that login", async () => {
  const guests = fakeCloud({ linked: false }), guest = guests.device();
  assert.equal(guest.service.takeLinkAttempt("google"), false);
  assert.equal((await guest.service.bindProvider("google")).redirect, true);
  const returned = guest.reload();
  assert.equal(returned.service.takeLinkAttempt("facebook"), false);
  assert.equal(returned.service.takeLinkAttempt("google"), false, "the note is spent by the first question");
  await guest.service.bindProvider("line");
  assert.equal(guest.reload().service.takeLinkAttempt("line"), true);
  assert.equal(guest.reload().service.takeLinkAttempt("line"), false);
});

test("review 2026-12-17: a provider's refusal is named for what it is", () => {
  assert.equal(authReturnReason({ errorCode: "access_denied", description: "The user denied the request" }), "CANCELLED");
  assert.equal(authReturnReason({ errorCode: "identity_already_exists", description: "Identity is already linked to another user" }), "IDENTITY_ALREADY_EXISTS");
  assert.equal(authReturnReason({ errorCode: "email_exists", description: "A user with this email address has already been registered" }), "IDENTITY_ALREADY_EXISTS");
  assert.equal(authReturnReason({ errorCode: "unexpected_failure", description: "Error getting user email from external provider" }), "PROVIDER_EMAIL_MISSING");
  assert.equal(authReturnReason({ errorCode: "server_error", description: "" }), "NETWORK");
  for (const locale of Object.keys(ONLINE_COPY)) for (const key of ["reasonPROVIDER_EMAIL_MISSING", "otherAccountTitle", "otherAccountBody", "otherAccountBodyPlain", "otherAccountUse", "otherAccountBack", "otherAccountBackDone"])
    assert.ok(ONLINE_COPY[locale][key], `${locale} ${key}`);
});

test("automatic backup spaces uploads out, sends what waits when the page is left, and reports a choice once", async () => {
  const timers = fakeTimers(), calls = [], seen = []; let clock = 0, answer = { ok: true };
  const service = { state: { account: { linked: true, userId: "u1" } }, backsUp: () => "linked", async backupInBackground(text) { calls.push(text); return answer; } };
  let text = "1";
  const auto = createCloudAutoBackup({ service, getSaveText: () => text, onAttention: reason => seen.push(reason), settleMs: 10, gapMs: 100, now: () => clock, setTimer: timers.setTimer, clearTimer: timers.clearTimer });
  const tick = async ms => { clock += ms; await timers.tick(ms); await new Promise(done => setImmediate(done)); };
  auto.request(); auto.request(); await tick(10); assert.deepEqual(calls, ["1"]);
  text = "2"; auto.request(); await tick(50); assert.equal(calls.length, 1, "inside the gap"); await tick(50); assert.deepEqual(calls, ["1", "2"]);
  text = "3"; auto.request(); auto.flush(); await tick(0); assert.deepEqual(calls, ["1", "2", "3"]); auto.flush(); await tick(0); assert.equal(calls.length, 3, "nothing waits");
  answer = { ok: false, reason: "NETWORK" }; auto.request(); auto.flush(); await tick(0); answer = { ok: true }; await tick(100); assert.equal(calls.length, 5, "a lost network is tried again");
  answer = { ok: false, reason: "CONFLICT" }; auto.request(); await tick(100); auto.request(); await tick(100); assert.deepEqual(seen, ["CONFLICT"]);
  assert.equal(auto.inspect().armed, false);
  service.backsUp = () => null; auto.request(); assert.equal(auto.inspect().waiting, false, "nobody to back up for");
});

test("a guest's backup waits longer after every failure, and a closing page never makes a guest", async () => {
  const timers = fakeTimers(), calls = []; let clock = 0, answer = { ok: false, reason: "ANONYMOUS_SIGNIN_FAILED" };
  const service = { state: { account: null }, backsUp: () => "guest", async backupInBackground(text) { calls.push(clock); return answer; } };
  const auto = createCloudAutoBackup({ service, getSaveText: () => "1", settleMs: 10, guestGapMs: 100, now: () => clock, setTimer: timers.setTimer, clearTimer: timers.clearTimer });
  const tick = async ms => { clock += ms; await timers.tick(ms); await new Promise(done => setImmediate(done)); };
  auto.request(); auto.flush(); await tick(0); assert.equal(calls.length, 0, "the page is closing");
  await tick(10); await tick(200); await tick(400); assert.deepEqual(calls, [10, 210, 610]);
  answer = { ok: true }; await tick(800); assert.equal(calls.length, 4);
  service.state = { account: { userId: "u1", linked: false } }; auto.request(); await tick(100); assert.equal(calls.length, 5, "back to the usual pace");
  auto.request(); auto.flush(); await tick(0); assert.equal(calls.length, 6, "a known guest is sent when the page is left");
  service.state = { ...service.state, online: false }; answer = { ok: false, reason: "NETWORK" }; auto.request(); await tick(100); await tick(100); await tick(100);
  assert.equal(calls.length, 9, "no network is no refusal: the wait does not grow");
  assert.equal(GUEST_BACKUP_GAP_MAX_MS, 30 * 60_000);
});

test("an imported save must pass Continue's complete validation before it replaces the stored save", async () => {
  const storage = memoryStorage();
  const app = createChampionshipStandaloneApp({ storage, catalog, cages: presentation.cages, now: () => "2026-08-28T12:00:00.000Z" });
  await app.newGame(); app.save();
  const text = app.persistenceFacade().exportRecovery().text;
  const broken = JSON.parse(text), inner = JSON.parse(broken.raisingHome);
  inner.payload.residents = [];
  broken.raisingHome = JSON.stringify(inner);
  const before = storage.getItem(CHAMPIONSHIP_MODERN_SAVE_KEY);
  const refused = app.adoptExternalSaveText(JSON.stringify(broken));
  assert.equal(refused.ok, false); assert.match(refused.reason, /SAVE_NOT_LOADABLE|SAVE_TEXT_INVALID/);
  assert.equal(storage.getItem(CHAMPIONSHIP_MODERN_SAVE_KEY), before, "a refused import leaves the stored save untouched");
  assert.equal(app.adoptExternalSaveText("not json").ok, false);
  assert.equal(app.adoptExternalSaveText(text).ok, true);
  await app.dispose();
});
