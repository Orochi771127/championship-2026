// Championship cloud service (OWNER_APPROVED_ADAPTATION 2026-10-28): the one
// facade the account panel, the friends drawer and the PvP lobby talk to.
//
// Offline first: the game never depends on an answer and the local save stays
// the authority. Without a configured cloud every call is answered by the local
// simulation. With a cloud configured the simulation never answers (Owner
// 2026-12-16): a lost network or a library that did not load is an error with
// reason NETWORK, so no panel can say "backed up" when nothing left the device.
// "已同步" is only shown after the server echoed the hash (confirmsSync).
//
// Two small entries live beside the auth session in the online session port:
// the account this device uses, and the cloud revision its save descends from.
// The revision counts only for the same account, the same save (flags.saveId)
// and a save that did not go backwards; anything else is the player's choice.

import { resolveOnlineServiceConfig, ONLINE_OAUTH_PROVIDERS, ONLINE_RUNTIME_CONFIG_KEY } from "./onlineServiceConfig.js";
import { createLocalSimulationAdapter, LOCAL_SIMULATION_MODE } from "./localSimulationMode.js";
import { buildCloudSaveEnvelope, confirmsSync, sha256Hex, summarizeSaveText } from "./cloudSaveEnvelope.js";
import { chooseAccountSave, sentFromHere, withSentHash } from "./accountSaveFollow.js";
import { loadSupabaseLibrary } from "./supabaseLoader.js";
import { createSupabaseAdapter, SUPABASE_MODE } from "./supabaseMode.js";
import { onlineText } from "../text/onlineText.js";

// Entries of the online session map: the account this device uses, the cloud revision its save descends from,
// a first-bind claim this device has not paid yet, and a link this device started (the provider it left for).
export const CLOUD_ACCOUNT_ENTRY = "championship-cloud-account";
export const CLOUD_BASELINE_ENTRY = "championship-cloud-baseline";
export const BIND_REWARD_PENDING_ENTRY = "championship-bind-reward-pending";
export const LINK_ATTEMPT_ENTRY = "championship-link-attempt";
const LINK_ATTEMPT_MS = 15 * 60 * 1000;
export const GUEST_BACKUP_OFF_ENTRY = "championship-guest-backup-off";
// This computer, the home network and the test site hold test copies of the game: their games never fill the live project with guests.
const TEST_HOST = /^(localhost|127\.|\[|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|test\.)|\.local(host)?$|^[^.]+$/;
const BIND_REWARD_FINAL_REFUSALS = new Set(["BIND_REWARD_ALREADY_CLAIMED", "ACCOUNT_NOT_LINKED", "SAVE_REF_REQUIRED"]);

export const CLOUD_SYNC_STATES = Object.freeze(["LOCAL_ONLY", "SYNCING", "SYNCED", "OFFLINE", "FAILED", "CHOICE"]);

/** The save's own fixed id (flags.saveId), or null. */
export function saveIdOfText(text) {
  try { const id = JSON.parse(text)?.flags?.saveId; return typeof id === "string" && id ? id : null; } catch { return null; }
}

/** Why a provider sent the player back without a session, as one of the reasons the online text knows. */
export function authReturnReason({ errorCode = "", description = "" } = {}) {
  const said = `${errorCode} ${description}`;
  if (errorCode === "access_denied" && !/email/i.test(description)) return "CANCELLED";
  // The login belongs to another tamer: its own identity, or an email another account already holds.
  if (/identity.?already.?exists|email.?exists|email.?address.?already|already.?registered/i.test(said)) return "IDENTITY_ALREADY_EXISTS";
  // The provider gave no email (LINE without the email permission, a Facebook account made with a phone number).
  if (/email/i.test(said)) return "PROVIDER_EMAIL_MISSING";
  return "NETWORK";
}

export function createChampionshipCloudService({
  config = resolveOnlineServiceConfig(), sessionStorage = null, win = globalThis, nav = globalThis.navigator,
  loadLibrary = loadSupabaseLibrary, createSupabase = createSupabaseAdapter, createLocal = createLocalSimulationAdapter,
  hooks = {}
} = {}) {
  const listeners = new Set();
  function readEntry(name) {
    try { const value = JSON.parse(sessionStorage?.getItem?.(name) ?? "null"); return value?.version === 1 ? Object.freeze(value) : null; } catch { return null; }
  }
  function writeEntry(name, value) {
    try { if (value) sessionStorage?.setItem?.(name, JSON.stringify({ version: 1, ...value })); else sessionStorage?.removeItem?.(name); } catch { /* blocked storage: this page only */ }
  }
  let state = Object.freeze({ mode: LOCAL_SIMULATION_MODE, configured: config.configured, configReason: config.reason, online: nav?.onLine !== false,
    identity: null, account: config.configured ? readEntry(CLOUD_ACCOUNT_ENTRY) : null, syncState: "LOCAL_ONLY", lastSync: null, conflict: null, libraryError: null, activeRoom: null });
  const local = createLocal({ ownDefenseCode: hooks.ownDefenseCode, simulateGuestReply: hooks.simulateGuestReply,
    rivalNames: [onlineText("simRivalA"), onlineText("simRivalB"), onlineText("simRivalC")], rivalRanks: [onlineText("simRankCoach"), onlineText("simRankRookie"), onlineText("simRankRookie")] });
  let supabase = null, supabaseLoading = null;
  const emit = patch => { state = Object.freeze({ ...state, ...patch }); for (const fn of listeners) { try { fn(state); } catch { /* listener */ } } };
  const onOnline = () => emit({ online: true, syncState: state.syncState === "OFFLINE" ? "LOCAL_ONLY" : state.syncState });
  const onOffline = () => emit({ online: false, syncState: state.lastSync ? "OFFLINE" : "LOCAL_ONLY" });
  win?.addEventListener?.("online", onOnline); win?.addEventListener?.("offline", onOffline);

  // Guests are backed up by themselves on the game's own sites; a driven browser or a test copy only with a project of its own.
  const ownProject = win?.[ONLINE_RUNTIME_CONFIG_KEY];
  const guestSite = Boolean(ownProject?.url ?? ownProject?.supabaseUrl) || (win?.navigator?.webdriver !== true && !TEST_HOST.test(win?.location?.hostname ?? ""));
  /** Whom the background backup works for on this device: "linked", "guest", or null for nobody. */
  function backsUp() {
    if (!config.configured) return null;
    if (state.account?.linked === true) return "linked";
    // Without a kept session every page would become one more guest. Who signed out or deleted their data gets nothing new until they go online themselves.
    return sessionStorage && guestSite && !readEntry(GUEST_BACKUP_OFF_ENTRY) ? "guest" : null;
  }

  const unreachable = () => Object.assign(new Error("NETWORK"), { reason: "NETWORK" });
  async function adapter() {
    if (!config.configured) return local;
    if (!state.online) throw unreachable();
    if (supabase) return supabase;
    if (!supabaseLoading) {
      supabaseLoading = (async () => {
        const library = await loadLibrary();
        supabase = createSupabase({ library, url: config.url, anonKey: config.anonKey, sessionStorage, win });
        emit({ mode: SUPABASE_MODE, libraryError: null });
        return supabase;
      })().catch(error => { supabaseLoading = null; emit({ libraryError: error?.message ?? String(error) }); throw unreachable(); });
    }
    return supabaseLoading;
  }
  // First-bind gift in flight (2026-11-08): written to this device's online session map just before the cloud
  // claim, removed once the open save is paid or the ledger refuses for good. Only this marker lets a later page
  // ask again. The ledger's save reference is the same for every save, so without it any unpaid save of the
  // account would be paid on its own; with it, each claim this device made is paid at most once.
  function pendingBindReward() {
    try { const value = JSON.parse(sessionStorage?.getItem?.(BIND_REWARD_PENDING_ENTRY) ?? "null"); return value?.version === 1 ? value : null; }
    catch { return null; }
  }
  function markBindRewardPending(userId) {
    try { sessionStorage?.setItem?.(BIND_REWARD_PENDING_ENTRY, JSON.stringify({ version: 1, userId: userId ?? null })); } catch { /* blocked storage: no recovery */ }
  }
  function clearBindRewardPending() {
    try { sessionStorage?.removeItem?.(BIND_REWARD_PENDING_ENTRY); } catch { /* nothing stored */ }
  }
  /** Adopts an answered identity; a cloud one is remembered for this device, with the cloud revision its save descends from. */
  function adoptIdentity(identity, extra = {}) {
    if (!identity || identity.simulated === true || !config.configured) { emit({ identity, ...extra }); return; }
    if (readEntry(GUEST_BACKUP_OFF_ENTRY)) writeEntry(GUEST_BACKUP_OFF_ENTRY, null);
    const before = state.account, same = before?.userId === identity.userId;
    // The logins of a linked account are kept, so a device whose session ended can still say which account it was.
    const providers = Object.freeze(identity.isAnonymous === false ? ONLINE_OAUTH_PROVIDERS.filter(id => identity.providers?.includes(id)) : []);
    const account = Object.freeze({ version: 1, userId: identity.userId, tamerCode: identity.tamerCode ?? (same ? before.tamerCode : null), linked: identity.isAnonymous === false, providers });
    if (!same || before.tamerCode !== account.tamerCode || before.linked !== account.linked || String(before.providers ?? "") !== String(providers)) writeEntry(CLOUD_ACCOUNT_ENTRY, account);
    const baseline = readEntry(CLOUD_BASELINE_ENTRY), lastSync = baseline?.userId === account.userId && baseline.serverRevision > 0
      ? Object.freeze({ serverRevision: baseline.serverRevision, contentSha256: baseline.contentSha256, at: baseline.at, simulated: false }) : null;
    emit({ identity, account, ...(same && state.lastSync ? {} : { lastSync }), ...extra });
  }
  /** The server holds this exact save: the only place the sync baseline moves. */
  function adoptSync(result, { saveId = null, gameRevision = null } = {}) {
    const lastSync = Object.freeze({ serverRevision: result.serverRevision, contentSha256: result.contentSha256, at: result.updatedAt ?? new Date().toISOString(), simulated: state.mode !== SUPABASE_MODE });
    if (state.mode === SUPABASE_MODE) writeEntry(CLOUD_BASELINE_ENTRY, { userId: state.identity?.userId ?? null, serverRevision: lastSync.serverRevision,
      contentSha256: lastSync.contentSha256, at: lastSync.at, saveId, gameRevision });
    emit({ syncState: "SYNCED", conflict: null, lastSync });
  }
  /** What this device last knew about the cloud copy of THIS save, or null when that says nothing about it. */
  function baselineFor(envelope, saveId) {
    if (state.mode !== SUPABASE_MODE) return state.lastSync ? { serverRevision: state.lastSync.serverRevision } : null;
    const baseline = readEntry(CLOUD_BASELINE_ENTRY);
    if (!baseline || !saveId || baseline.userId !== (state.identity?.userId ?? null) || baseline.saveId !== saveId) return null;
    if (Number.isInteger(baseline.gameRevision) && envelope.gameRevision < baseline.gameRevision) return null;
    return baseline;
  }
  /** The stored baseline when this account's cloud copy is an earlier state of this very save, else null. */
  function matchedBaseline(saveText) {
    const baseline = state.account?.userId ? readEntry(CLOUD_BASELINE_ENTRY) : null, saveId = baseline ? saveIdOfText(saveText) : null;
    return baseline?.serverRevision > 0 && baseline.userId === state.account.userId && saveId && baseline.saveId === saveId ? baseline : null;
  }
  /** True when this account was sent this very save and no answer ever confirmed it. */
  function unconfirmedFirstUpload(saveText) {
    const note = state.account?.linked === true ? readEntry(CLOUD_BASELINE_ENTRY) : null, saveId = note ? saveIdOfText(saveText) : null;
    return Boolean(note && !(note.serverRevision > 0) && note.sentSha256 && note.userId === state.account.userId && saveId && note.saveId === saveId);
  }
  /** Another device went on with this account: play stored here after this moment is the old page idling, not progress. */
  function noteSuperseded() {
    const baseline = readEntry(CLOUD_BASELINE_ENTRY);
    if (baseline && !baseline.supersededAt) writeEntry(CLOUD_BASELINE_ENTRY, { ...baseline, supersededAt: new Date().toISOString() });
  }
  // FRIENDS_20261219: a page with no game open (no tamer name yet) says nothing about rank or ace, so the card the
  // server holds keeps them; it used to be written back as the lowest rank on every cold start.
  const cardArgs = () => { const tamerName = hooks.tamerName?.() ?? ""; return { tamerName, rankTitle: tamerName ? hooks.rankTitle?.() ?? "" : "", acePartner: tamerName ? hooks.acePartner?.() ?? null : null }; };
  let sentCard = null, signing = Promise.resolve();
  /** One at a time: a key pressed while the background backup signs in must find that guest, not make a second one. */
  function ensureIdentity() { const run = signing.then(signIn, signIn); signing = run.catch(() => {}); return run; }
  async function signIn() {
    const a = await adapter(), card = cardArgs();
    const identity = await a.ensureIdentity({ allowGuest: state.account?.linked !== true, preferredCode: hooks.preferredCode?.() ?? null, ...card });
    sentCard = JSON.stringify(card);
    adoptIdentity(identity, { mode: a.mode });
    return identity;
  }

  function forgetAccount() {
    writeEntry(CLOUD_ACCOUNT_ENTRY, null); writeEntry(CLOUD_BASELINE_ENTRY, null);
    emit({ identity: null, account: null, syncState: "LOCAL_ONLY", lastSync: null, conflict: null });
  }
  const restGuestBackup = () => writeEntry(GUEST_BACKUP_OFF_ENTRY, { at: Date.now() });
  async function identityFor() {
    await adapter();
    return state.identity ?? ensureIdentity();
  }
  /** The identity with today's card on the server: the name, rank or ace a friend reads is sent again once it changed. */
  async function cardIdentity() {
    const identity = await identityFor(), card = cardArgs();
    return card.tamerName && JSON.stringify(card) !== sentCard ? ensureIdentity() : identity;
  }

  // One upload at a time: two with the same baseline would make the second look like another device.
  let uploads = Promise.resolve();
  const queued = task => { const run = uploads.then(task, task); uploads = run.catch(() => {}); return run; };
  /** `ownCopy`: this device alone writes that cloud copy (a guest's), so a save that does not descend from it, a new game, takes its place. */
  async function uploadSave(saveText, { force = false, ownCopy = false } = {}) {
    const a = await adapter();
    await identityFor();
    emit({ syncState: "SYNCING" });
    let envelope;
    try { envelope = await buildCloudSaveEnvelope(saveText); } catch (error) { emit({ syncState: "FAILED" }); return Object.freeze({ ok: false, reason: error?.message ?? "ENVELOPE_FAILED" }); }
    const saveId = saveIdOfText(saveText), baseline = baselineFor(envelope, saveId), about = { saveId, gameRevision: envelope.gameRevision };
    if (ownCopy && !baseline) force = true;
    // Noted before sending: a page closed mid-upload must recognise its own copy next time, not call it another device's.
    // An upload the server can only refuse (a known cloud copy this save does not descend from) changes no note.
    const userId = state.identity?.userId ?? null;
    if (a.mode === SUPABASE_MODE && (baseline || force || readEntry(CLOUD_BASELINE_ENTRY)?.userId !== userId)) writeEntry(CLOUD_BASELINE_ENTRY, { userId, serverRevision: 0, contentSha256: null, at: null, ...about,
      ...(baseline ?? {}), ...withSentHash(baseline, envelope.contentSha256) });
    let result = await a.uploadSave(envelope, force ? null : baseline?.serverRevision || null, { force });
    if (result?.ok === false && result.reason === "CONFLICT" && sentFromHere(baseline, result.contentSha256) && result.contentSha256 !== envelope.contentSha256)
      result = await a.uploadSave(envelope, result.serverRevision, { force: false });
    if (result?.ok === false && result.reason === "CONFLICT") {
      // Identical content on both sides is not a conflict: adopt the cloud revision as the baseline.
      if (result.contentSha256 === envelope.contentSha256) { adoptSync(result, about); return Object.freeze({ ok: true, serverRevision: result.serverRevision, contentSha256: result.contentSha256, updatedAt: result.updatedAt }); }
      noteSuperseded();
      emit({ syncState: "CHOICE", conflict: result }); return result;
    }
    if (!confirmsSync(result, envelope)) { emit({ syncState: state.online ? "FAILED" : "OFFLINE" }); return Object.freeze({ ok: false, reason: result?.reason ?? "SYNC_UNCONFIRMED", message: result?.message ?? null }); }
    adoptSync(result, about);
    return result;
  }
  /**
   * Asked in the queue, right before an automatic upload: is this still the player it was meant for? A sign-out, a
   * deletion or a sign-in may have come first, and another tab may have changed the login both tabs share.
   */
  async function samePlayer(kind, who) {
    if (backsUp() !== kind || (state.account?.userId ?? null) !== who) return false;
    const identity = await identityFor(), kept = await (await adapter()).sessionUser();
    if (who && identity?.userId !== who) return false; // the page has just learned of another login
    if (kept && kept.userId === identity?.userId && kept.isAnonymous === (kind === "guest")) return true;
    emit({ identity: null });
    return false;
  }
  /**
   * The automatic backup of a guest (Owner 2026-12-25). The guest pass is issued here, with its first copy. It lives on
   * this device alone, so the save played here is the one to keep. Only a copy that support put back is newer than what
   * this device knows: that one is answered CONFLICT, and the player chooses. A real account is never touched here.
   */
  async function backUpGuest(saveText) {
    if (!state.online) return Object.freeze({ ok: false, reason: "NETWORK" });
    if (!saveText || !saveIdOfText(saveText)) return Object.freeze({ ok: false, reason: "NOT_MATCHED" });
    if (state.syncState === "CHOICE") return Object.freeze({ ok: false, reason: "CHOICE_OPEN" });
    const who = state.account?.userId ?? null, baseline = matchedBaseline(saveText);
    if (baseline && await sha256Hex(saveText) === baseline.contentSha256) {
      if (state.syncState === "LOCAL_ONLY") emit({ syncState: "SYNCED", lastSync: Object.freeze({ serverRevision: baseline.serverRevision, contentSha256: baseline.contentSha256, at: baseline.at, simulated: false }) });
      return Object.freeze({ ok: true, unchanged: true });
    }
    return queued(async () => await samePlayer("guest", who) ? uploadSave(saveText, { ownCopy: true }) : Object.freeze({ ok: false, reason: "NOT_MATCHED" }));
  }

  return Object.freeze({
    get state() { return state; },
    backsUp,
    subscribe(fn) { listeners.add(fn); fn(state); return () => listeners.delete(fn); },
    adapter,
    /** The licence badge and the panels read this: never throws. */
    async getIdentitySummary() {
      try {
        const identity = await identityFor();
        return Object.freeze({ mode: state.mode, online: state.online, configured: config.configured, tamerCode: identity?.tamerCode ?? null, isAnonymous: identity?.isAnonymous !== false,
          email: identity?.email ?? null, providers: identity?.providers ?? [], simulated: identity?.simulated === true, syncState: state.syncState, lastSync: state.lastSync,
          bindRewardClaimed: identity?.bindRewardClaimed === true, hasDefenseTeam: identity?.hasDefenseTeam === true });
      } catch (error) {
        return Object.freeze({ mode: state.mode, online: state.online, configured: config.configured, tamerCode: state.account?.tamerCode ?? null, isAnonymous: state.account?.linked !== true, email: null, providers: [], simulated: !config.configured, syncState: state.syncState, lastSync: state.lastSync, error: error?.reason ?? error?.message ?? String(error) });
      }
    },
    ensureGuest: ensureIdentity,
    async bindEmail(email) { const a = await adapter(); return a.bindEmail(email); },
    async verifyEmailOtp(email, token) { const a = await adapter(); const out = await a.verifyEmailOtp(email, token); if (out?.ok && out.identity) adoptIdentity(out.identity); return out; },
    async bindGoogle() { return this.bindProvider("google"); },
    /**
     * Owner 2026-10-29: link the guest pass to Google / Facebook / Discord. The
     * cloud leaves the page for the provider (redirect: true); the simulation
     * links in memory and answers with the new identity at once.
     */
    async bindProvider(provider) {
      const a = await adapter(); await identityFor();
      // The page leaves for the provider: only a return that follows this press may go on to sign in (takeLinkAttempt).
      if (a.mode === SUPABASE_MODE) writeEntry(LINK_ATTEMPT_ENTRY, { provider, at: Date.now() });
      const out = await a.bindProvider(provider);
      if (a.mode === SUPABASE_MODE && out?.ok !== true) writeEntry(LINK_ATTEMPT_ENTRY, null);
      if (out?.ok && out.identity) adoptIdentity(out.identity);
      return out;
    },
    async signInWithProvider(provider) {
      const a = await adapter();
      const out = await a.signInWithProvider(provider);
      if (out?.ok && out.identity) adoptIdentity(out.identity, { conflict: null, syncState: "LOCAL_ONLY" });
      return out;
    },
    /** First-bind gift. `saveRef` is the hashed save id the ledger keeps (claim_bind_reward). */
    async claimBindReward({ saveRef = null } = {}) {
      const a = await adapter(); await identityFor();
      if (a.mode === SUPABASE_MODE) markBindRewardPending(state.identity?.userId);
      const out = await a.claimBindReward(saveRef);
      if (out?.ok && !out.preview && state.identity) emit({ identity: Object.freeze({ ...state.identity, bindRewardClaimed: true }) });
      if (out?.ok === false && BIND_REWARD_FINAL_REFUSALS.has(out.reason)) clearBindRewardPending();
      return out ?? Object.freeze({ ok: false, reason: "BIND_REWARD_UNAVAILABLE" });
    },
    /** The open save holds the gift (paid now, or already before): nothing is owed for this device's claim. */
    settleBindReward() { clearBindRewardPending(); },
    /**
     * First-bind gift recovery (Owner 2026-11-08): a claim this device sent may be in the ledger while no save
     * was paid (the page closed mid-claim, or the local write was refused or failed). Only with this device's
     * pending marker, only for the account that sent it, and never signing anyone in, it asks the ledger
     * again; the ledger repeats its answer, and the caller pays the open save and settles the marker.
     */
    async recoverBindReward({ saveRef = null } = {}) {
      if (!config.configured || !state.online) return Object.freeze({ ok: false, reason: "CLOUD_NOT_CONFIGURED" });
      const pending = pendingBindReward();
      if (!pending) return Object.freeze({ ok: false, reason: "NOTHING_PENDING" });
      if (!saveRef) return Object.freeze({ ok: false, reason: "SAVE_REF_REQUIRED" });
      const a = await adapter();
      if (a.mode !== SUPABASE_MODE) return Object.freeze({ ok: false, reason: "CLOUD_NOT_CONFIGURED" });
      const current = await a.currentIdentity();
      if (!current || current.isAnonymous !== false) return Object.freeze({ ok: false, reason: "ACCOUNT_NOT_LINKED" });
      if (pending.userId && current.userId && pending.userId !== current.userId) { clearBindRewardPending(); return Object.freeze({ ok: false, reason: "ACCOUNT_CHANGED" }); }
      const out = await a.claimBindReward(saveRef);
      if (out?.ok && !out.preview && state.identity) emit({ identity: Object.freeze({ ...state.identity, bindRewardClaimed: true }) });
      if (out?.ok === false && BIND_REWARD_FINAL_REFUSALS.has(out.reason)) clearBindRewardPending();
      return out ?? Object.freeze({ ok: false, reason: "BIND_REWARD_UNAVAILABLE" });
    },
    /** Signs in again after an OAuth return or a provider change, so the identity reflects the linked account. */
    async refreshIdentity() { emit({ identity: null }); return ensureIdentity(); },
    async signInWithEmailOtp(email) { const a = await adapter(); return a.signInWithEmailOtp(email); },
    async verifyLoginOtp(email, token) { const a = await adapter(); const out = await a.verifyLoginOtp(email, token); if (out?.ok && out.identity) adoptIdentity(out.identity, { conflict: null, syncState: "LOCAL_ONLY" }); return out; },
    async signOut() { const a = await adapter(); const out = await a.signOut(); if (out?.ok !== false) { forgetAccount(); restGuestBackup(); } return out; },
    /** True once, when this device itself left to link that provider a moment ago. A link that only arrived says nothing. */
    takeLinkAttempt(provider) {
      const note = readEntry(LINK_ATTEMPT_ENTRY); writeEntry(LINK_ATTEMPT_ENTRY, null);
      return Boolean(note && provider && note.provider === provider && Number.isFinite(note.at) && Date.now() - note.at >= 0 && Date.now() - note.at < LINK_ATTEMPT_MS);
    },
    /**
     * The player signed in to another account than the one this device used and wants the old one back: this
     * session ends, and the device remembers the old account again, so its next sign-in is asked for as before.
     */
    async returnToAccount(account) {
      const a = await adapter(); const out = await a.signOut();
      if (out?.ok === false) return out;
      if (account?.userId) writeEntry(CLOUD_ACCOUNT_ENTRY, { userId: account.userId, tamerCode: account.tamerCode ?? null, linked: account.linked === true, providers: [...(account.providers ?? [])] });
      else writeEntry(CLOUD_ACCOUNT_ENTRY, null);
      emit({ identity: null, account: readEntry(CLOUD_ACCOUNT_ENTRY), syncState: "LOCAL_ONLY", lastSync: null, conflict: null });
      return Object.freeze({ ok: true });
    },

    /** Uploads the serialized save; a revision mismatch becomes a CHOICE, never an overwrite. */
    backupNow(saveText, { force = false } = {}) { return queued(() => uploadSave(saveText, { force })); },
    /**
     * The automatic backup of a linked account (Owner 2026-12-16). It only ever moves forward the cloud copy this
     * save already descends from: a save the player has not matched with the cloud yet (a new game, an older file)
     * or an open choice is left alone. A guest's goes its own way (backUpGuest).
     */
    async backupInBackground(saveText) {
      const kind = backsUp();
      if (!kind) return Object.freeze({ ok: false, reason: "NOT_LINKED" });
      if (kind === "guest") {
        try { return await backUpGuest(saveText); }
        catch (error) { emit({ syncState: state.online ? "FAILED" : "OFFLINE" }); return Object.freeze({ ok: false, reason: error?.reason ?? "NETWORK" }); }
      }
      if (!state.online) return Object.freeze({ ok: false, reason: "NETWORK" });
      if (state.syncState === "CHOICE") return Object.freeze({ ok: false, reason: "CHOICE_OPEN" });
      const who = state.account.userId, baseline = matchedBaseline(saveText);
      // A first upload of this save that never arrived is tried again. It is sent without a known revision, so
      // the server takes it only while the account still has no copy; otherwise it answers CONFLICT and the player chooses.
      if (!baseline && !unconfirmedFirstUpload(saveText)) return Object.freeze({ ok: false, reason: "NOT_MATCHED" });
      if (baseline && await sha256Hex(saveText) === baseline.contentSha256) return Object.freeze({ ok: true, unchanged: true });
      try { return await queued(async () => await samePlayer("linked", who) ? uploadSave(saveText) : Object.freeze({ ok: false, reason: "NOT_MATCHED" })); }
      catch (error) { emit({ syncState: state.online ? "FAILED" : "OFFLINE" }); return Object.freeze({ ok: false, reason: error?.reason ?? "NETWORK" }); }
    },
    /**
     * The player put the choice off, or the account's copy cannot be opened here: automatic backups stand
     * still for this page (they answer CHOICE_OPEN) and the account page shows the choice.
     */
    holdForChoice(cloud) {
      if (!cloud || state.account?.linked !== true) return;
      emit({ syncState: "CHOICE", conflict: Object.freeze({ ok: false, reason: "CONFLICT", serverRevision: cloud.serverRevision ?? null, contentSha256: cloud.contentSha256 ?? null, updatedAt: cloud.updatedAt ?? null }) });
    },
    /** When the cloud last took a copy of this save ({ at, serverRevision }), or null when it never did. */
    lastBackupOf(saveText) { const found = matchedBaseline(saveText); return found ? Object.freeze({ at: found.at, serverRevision: found.serverRevision }) : null; },
    /** True when another device moved the cloud copy of this save since this device last saw it. Never signs anyone in. */
    async cloudMovedOn(saveText) {
      const baseline = matchedBaseline(saveText);
      if (!baseline || !state.online) return false;
      const a = await adapter(); await identityFor();
      const cloud = await a.downloadSave();
      const moved = cloud?.ok === true && cloud.serverRevision !== baseline.serverRevision && !sentFromHere(baseline, cloud.contentSha256) && cloud.contentSha256 !== await sha256Hex(saveText);
      if (moved) noteSuperseded();
      return moved;
    },
    /**
     * Opening the game with a linked account (Owner 2026-12-16): which progress goes on (see accountSaveFollow).
     * Answers { action, cloud }; nothing is written here. An unreachable cloud throws, it never looks like "no copy".
     */
    async compareWithCloud(saveText) {
      const a = await adapter(); await identityFor();
      const found = await a.downloadSave();
      if (found && found.ok !== true && found.reason !== "NO_CLOUD_SAVE") throw Object.assign(new Error(found.message ?? found.reason ?? "NETWORK"), { reason: state.online ? found.reason ?? "NETWORK" : "NETWORK" });
      const cloud = found?.ok === true ? found : null, note = readEntry(CLOUD_BASELINE_ENTRY), saveId = saveText ? saveIdOfText(saveText) : null;
      // An older state of this save (an imported backup file) does not descend from what this device last sent: the player is asked.
      // The cloud may hold a later upload of this device than the note knows: its answer was lost.
      const reached = Math.max(note?.gameRevision ?? 0, cloud && sentFromHere(note, cloud.contentSha256) ? cloud.gameRevision ?? 0 : 0);
      const older = saveId && reached > 0 && (await buildCloudSaveEnvelope(saveText)).gameRevision < reached;
      const baseline = note && saveId && !older && note.userId === (state.identity?.userId ?? null) && note.saveId === saveId ? note : null;
      const local = saveText ? { sha256: await sha256Hex(saveText), updatedAt: summarizeSaveText(saveText).updatedAt ?? null } : null;
      return Object.freeze({ action: chooseAccountSave({ local, baseline, cloud }), cloud });
    },
    /**
     * The cloud copy for the side-by-side chooser, without adopting it: the sync
     * baseline only moves once the player picked a side (adoptCloudBaseline / backupNow).
     */
    async peekCloudSave() {
      const a = await adapter();
      await identityFor();
      const result = await a.downloadSave();
      return result?.ok ? result : Object.freeze({ ok: false, reason: result?.reason ?? "NO_CLOUD_SAVE" });
    },
    /** The player kept the cloud copy (or both are the same): it is now the baseline future backups must match. */
    adoptCloudBaseline(result) {
      if (!Number.isInteger(result?.serverRevision)) return;
      adoptSync(result, { saveId: saveIdOfText(result.payload), gameRevision: Number.isInteger(result.gameRevision) ? result.gameRevision : null });
    },
    /** A backup file replaced this device's save: what was sent before says nothing about it, so the next start asks the player. */
    forgetBaseline() { if (readEntry(CLOUD_BASELINE_ENTRY)) writeEntry(CLOUD_BASELINE_ENTRY, null); },
    /** The open room the lobby is waiting in (the brag card prints its code), or null. */
    setActiveRoom(room) {
      const next = room?.roomCode ? Object.freeze({ roomCode: String(room.roomCode), matchId: room.matchId ?? null }) : null;
      if (next?.roomCode !== state.activeRoom?.roomCode) emit({ activeRoom: next });
    },
    /**
     * A code hands over the account's cloud copy, so it is only made once the server has confirmed this very save in
     * this same press. A refused or lost backup answers { ok:false, stage:"BACKUP", reason } and makes no code.
     * Without a save on this device the cloud copy is all there is.
     */
    async createTransferCode(saveText = null) {
      if (saveText) {
        let sent;
        try {
          // A guest's own copy may be another game's (a new game takes its place); then this save is confirmed by the server itself.
          sent = backsUp() === "guest" ? await this.backupInBackground(saveText) : null;
          if (!sent || sent.unchanged || sent.reason === "NOT_MATCHED") {
            // Another tab may have changed the login both tabs share: this game never goes to that account unasked.
            const kind = backsUp(), who = state.account?.userId ?? null;
            sent = await queued(async () => !kind || !who || await samePlayer(kind, who) ? uploadSave(saveText) : { reason: "NOT_MATCHED" });
          }
        } catch (error) { emit({ syncState: state.online ? "FAILED" : "OFFLINE" }); sent = { reason: error?.reason ?? "NETWORK" }; }
        if (sent?.ok !== true) return Object.freeze({ ok: false, stage: "BACKUP", reason: sent?.reason ?? "SYNC_UNCONFIRMED" });
      } else if (config.configured && !state.account?.userId) return Object.freeze({ ok: false, reason: "NO_LOCAL_SAVE" });
      const a = await adapter(); await identityFor(); return a.createTransferCode();
    },
    async redeemTransferCode(code) { const a = await adapter(); await identityFor(); return a.redeemTransferCode(code); },

    async findTamer(code) { const a = await adapter(); return a.findTamer(code); },
    async listFriends() { const a = await adapter(); await cardIdentity(); return a.listFriends(); },
    /** Requests waiting for this player's answer; null on a device with no online identity yet, where asking would create a guest account. */
    async pendingFriendRequests() {
      if (!config.configured || !state.account?.userId) return null;
      const a = await adapter();
      if (!state.identity && !await a.currentIdentity()) return null;
      return (await this.listFriends()).filter(f => f?.status === "pending" && f.direction === "incoming");
    },
    async addFriend(code) { const a = await adapter(); await cardIdentity(); return a.sendFriendRequest(code); },
    async respondFriendRequest(id, accept) { const a = await adapter(); return a.respondFriendRequest(id, accept); },
    async removeFriend(id) { const a = await adapter(); return a.removeFriend(id); },
    async setDefenseTeam(team) {
      const a = await adapter(); await cardIdentity(); const out = await a.setDefenseTeam(team);
      if (out?.ok !== false && state.identity) emit({ identity: Object.freeze({ ...state.identity, hasDefenseTeam: true }) });
      return out;
    },
    async getFriendDefenseTeam(userId) { const a = await adapter(); return a.getFriendDefenseTeam(userId); },
    async ladderOpponents(limit = 3) { const a = await adapter(); await identityFor(); return a.pickLadderOpponents(limit); },
    /** The record of an online 3v3: goes out under the session there is, and never makes a guest for it. */
    async logArenaMatch(report) { if (!config.configured) return Object.freeze({ ok: false, reason: "CLOUD_NOT_CONFIGURED" }); const a = await adapter(); return a.logArenaMatch(report); },
    async roomAdapter() { const a = await adapter(); await identityFor(); return a; },
    /** After a backup that is on its way, so that copy cannot arrive behind the deletion. */
    async deleteMyData() { return queued(async () => { const a = await adapter(); const out = await a.deleteMyData(); if (out?.ok !== false) { forgetAccount(); restGuestBackup(); } return out; }); },
    /** Paid goods: the card form for one product, or { ok:false, reason }. Never signs a guest in. */
    async startCheckout(product) { const a = await adapter(); return a.startCheckout(product); },
    /** Paid orders of the account signed in now ([] for none or a guest). Throws { reason } when offline. */
    async paidPurchases() { const a = await adapter(); return a.paidPurchases(); },
    /** One of this account's orders by trade number ({ trade_no, product_key, environment, status }) or null. */
    async purchaseOrder(tradeNo) { const a = await adapter(); return a.purchaseOrder?.(tradeNo) ?? null; },

    /** Adapters for the existing future-systems ports (futureSystemsPort.js). */
    cloudAdapter() {
      return Object.freeze({
        bindAccount: async ({ provider }) => ONLINE_OAUTH_PROVIDERS.includes(provider) ? this.bindProvider(provider) : Object.freeze({ ok: false, reason: "USE_EMAIL_OTP_FLOW", provider }),
        mergeGuestSave: async ({ save }) => this.backupNow(typeof save === "string" ? save : JSON.stringify(save))
      });
    },
    socialAdapter() {
      return Object.freeze({
        listFriends: async () => this.listFriends(),
        addFriend: async ({ code }) => this.addFriend(code),
        getDefenseTeam: async code => { const found = await this.findTamer(code); return found ? this.getFriendDefenseTeam(found.userId) : null; }
      });
    },
    dispose() { win?.removeEventListener?.("online", onOnline); win?.removeEventListener?.("offline", onOffline); local.dispose?.(); supabase?.dispose?.(); listeners.clear(); }
  });
}

export { LOCAL_SIMULATION_MODE, SUPABASE_MODE };
