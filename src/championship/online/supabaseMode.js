// Supabase adapter (OWNER_APPROVED_ADAPTATION 2026-10-28): the cloud twin of
// localSimulationMode.js with the same surface. Every write goes through the
// SECURITY DEFINER RPCs of supabase/migrations/001_championship_online.sql,
// so RLS and the server's own checks apply; the game never writes tables
// directly. Room updates arrive over a private Broadcast channel
// (`pvp:<matchId>`) with a slow poll as the fallback.

import { ONLINE_OAUTH_PROVIDERS, ONLINE_RUNTIME_CONFIG_KEY } from "./onlineServiceConfig.js";

export const SUPABASE_MODE = "SUPABASE";
export const ONLINE_SESSION_STORAGE_KEY = "championship-online";
// Owner 2026-10-29: the OAuth providers a guest pass can be linked to (Supabase manual linking).
export const OAUTH_PROVIDERS = ONLINE_OAUTH_PROVIDERS;
// LINE is not built into Supabase Auth: it is a custom provider there, and its id carries the prefix.
const supabaseProviderId = provider => provider === "line" ? "custom:line" : provider;
const providerOfIdentity = id => id === "custom:line" ? "line" : id;
const POLL_MS = 3000;

/**
 * Where an OAuth round trip returns: this page without its query or hash, plus
 * `cm_link=<provider>` so an error return still names the provider (the
 * Redirect URLs allow-list entry ends in `**`, see the setup guide).
 */
/** Who is in the room, by the role each page tracked; the key it is filed under is only the fallback. */
export const rolesPresent = (state) => [...new Set(Object.entries(state ?? {}).flatMap(([key, metas]) => (Array.isArray(metas) && metas.length ? metas.map((meta) => meta?.role ?? key) : [key])))];

export function oauthReturnUrl(win = globalThis, provider = null) {
  const location = win?.location;
  if (!location?.origin || !location.pathname) return undefined;
  return `${location.origin}${location.pathname}${provider ? `?cm_link=${encodeURIComponent(provider)}` : ""}`;
}

function failure(error) {
  const code = error?.code ?? error?.status ?? null;
  const reason = code === "42501" || code === 401 ? "AUTH_REQUIRED" : code === "PGRST202" ? "RPC_MISSING" : `RPC_${String(code ?? "ERROR").replace(/[^A-Z0-9_]/gi, "_").toUpperCase()}`;
  return Object.freeze({ ok: false, reason, message: String(error?.message ?? error ?? "") });
}

// A browser drops a page's open requests when the page closes, unless they are marked keepalive; it takes
// at most 64 KB of those at a time. A larger save goes out as before and is sent again at the next visit.
export const KEEPALIVE_BODY_LIMIT = 60_000;
const KEEPALIVE_REFUSAL_MS = 2000;
export function keepCloudSaveAlive(fetchFn) {
  return (input, init = {}) => {
    const url = typeof input === "string" ? input : input?.url ?? String(input ?? "");
    const small = typeof init.body === "string" && new TextEncoder().encode(init.body).length <= KEEPALIVE_BODY_LIMIT;
    if (!small || !url.includes("/rpc/upload_cloud_save")) return fetchFn(input, init);
    // Refused at once when other closing requests filled the room: sent once more as an ordinary one. An error that
    // comes later (a phone that slept meanwhile) is a lost connection: that save may be old by now and is not repeated.
    const sentAt = Date.now();
    return Promise.resolve(fetchFn(input, { ...init, keepalive: true })).catch((error) => { if (init.signal?.aborted || Date.now() - sentAt > KEEPALIVE_REFUSAL_MS) throw error; return fetchFn(input, init); });
  };
}

/**
 * `sessionStorage` is the guarded product port ({ getItem, setItem, removeItem })
 * so the auth session never reaches localStorage behind the firewall's back.
 */
export function createSupabaseAdapter({ library, url, anonKey, sessionStorage = null, win = globalThis, setTimer = globalThis.setTimeout, clearTimer = globalThis.clearTimeout, setIntervalFn = globalThis.setInterval, clearIntervalFn = globalThis.clearInterval } = {}) {
  if (!library?.createClient) throw new TypeError("SUPABASE_LIBRARY_REQUIRED");
  const client = library.createClient(url, anonKey, {
    auth: {
      storage: sessionStorage ?? undefined, storageKey: ONLINE_SESSION_STORAGE_KEY,
      persistSession: Boolean(sessionStorage), autoRefreshToken: true, detectSessionInUrl: true, flowType: "pkce"
    },
    realtime: { params: { eventsPerSecond: 5 } },
    global: { headers: { "x-championship-client": "web" }, ...(typeof win?.fetch === "function" ? { fetch: keepCloudSaveAlive(win.fetch.bind(win)) } : {}) }
  });
  let identity = null;
  // Room channels subscribeMatch holds open, by topic: a nudge must not close them.
  const liveTopics = new Map();

  async function rpc(name, args = {}) {
    try {
      const { data, error } = await client.rpc(name, args);
      if (error) return failure(error);
      return data;
    } catch (error) { return failure(error); }
  }
  function userToIdentity(user, profile) {
    const providers = Array.isArray(user?.identities) ? user.identities.map(i => providerOfIdentity(i.provider)).filter(p => p && p !== "anonymous") : [];
    return Object.freeze({
      userId: user?.id ?? profile?.userId ?? null, tamerCode: profile?.tamerCode ?? null, tamerName: profile?.tamerName ?? "", rankTitle: profile?.rankTitle ?? "",
      acePartner: profile?.acePartner ?? {}, isAnonymous: user?.is_anonymous === true || (!user?.email && providers.length === 0),
      email: user?.email ?? null, providers: Object.freeze(providers), hasDefenseTeam: profile?.hasDefenseTeam === true,
      bindRewardClaimed: profile?.bindRewardClaimed === true, simulated: false
    });
  }
  async function currentUser() {
    const { data, error } = await client.auth.getSession();
    // A refresh that failed on the way is not "signed out": signing in again here would replace the player's account.
    if (!data?.session && error && (error.name === "AuthRetryableFetchError" || error.status === 0 || error.status >= 500))
      throw Object.assign(new Error(error.message), { reason: "NETWORK" });
    return data?.session?.user ?? null;
  }

  return Object.freeze({
    mode: SUPABASE_MODE,
    client,
    /** `allowGuest: false` (this device holds a linked account): an ended session asks for a sign-in, never becomes a new guest. */
    async ensureIdentity({ preferredCode = null, tamerName = "", rankTitle = "", acePartner = null, allowGuest = true } = {}) {
      let user = await currentUser();
      if (!user) {
        if (!allowGuest) throw Object.assign(new Error("SIGNED_OUT"), { reason: "SIGNED_OUT" });
        // A driven browser on the shipped project is one of our own page checks, never a player: no guest account for it.
        // A check that needs an account names its own project in the page config.
        const own = win?.[ONLINE_RUNTIME_CONFIG_KEY];
        if (win?.navigator?.webdriver === true && !(own?.url ?? own?.supabaseUrl)) throw Object.assign(new Error("AUTOMATED"), { reason: "NETWORK" });
        const { data, error } = await client.auth.signInAnonymously();
        if (error) throw Object.assign(new Error(error.message), { reason: "ANONYMOUS_SIGNIN_FAILED" });
        user = data.user;
      }
      // The server issues the tamer code (migration 005): a code this device made up could be registered first by anyone who saw it.
      const profile = await rpc("ensure_tamer_profile", { p_tamer_name: tamerName, p_rank_title: rankTitle, p_preferred_code: null, p_ace_partner: acePartner });
      if (profile?.ok === false) throw Object.assign(new Error(profile.message ?? profile.reason), { reason: profile.reason });
      identity = userToIdentity(user, profile);
      return identity;
    },
    /** Whom the browser's stored session belongs to right now: every tab shares it, and requests go out under it. */
    async sessionUser() { const user = await currentUser(); if (!user) return null; const { userId, isAnonymous } = userToIdentity(user, null); return Object.freeze({ userId, isAnonymous }); },
    async currentIdentity() { const user = await currentUser(); return user ? (identity ?? userToIdentity(user, null)) : null; },
    /** Guest → permanent: the uid is kept, so cloud rows and the local save stay the player's. */
    async bindEmail(email) {
      const { error } = await client.auth.updateUser({ email });
      return error ? failure(error) : Object.freeze({ ok: true, step: "OTP_SENT", email });
    },
    async verifyEmailOtp(email, token) {
      const { data, error } = await client.auth.verifyOtp({ email, token, type: "email_change" });
      if (error) return failure(error);
      const profile = await rpc("ensure_tamer_profile", {});
      identity = userToIdentity(data?.user ?? await currentUser(), profile?.ok === false ? null : profile);
      return Object.freeze({ ok: true, identity });
    },
    /** Guest → Google / Facebook / Discord. The uid is kept; the browser leaves for the provider and comes back here. */
    async bindProvider(provider, { redirectTo = oauthReturnUrl(win, provider) } = {}) {
      if (!OAUTH_PROVIDERS.includes(provider)) return Object.freeze({ ok: false, reason: "PROVIDER_UNSUPPORTED" });
      const { error } = await client.auth.linkIdentity({ provider: supabaseProviderId(provider), options: { redirectTo } });
      return error ? failure(error) : Object.freeze({ ok: true, redirect: true, provider });
    },
    /** A provider account that already owns a tamer: sign in to it (this device's save stays until the player chooses). */
    async signInWithProvider(provider, { redirectTo = oauthReturnUrl(win, provider) } = {}) {
      if (!OAUTH_PROVIDERS.includes(provider)) return Object.freeze({ ok: false, reason: "PROVIDER_UNSUPPORTED" });
      const { error } = await client.auth.signInWithOAuth({ provider: supabaseProviderId(provider), options: { redirectTo } });
      return error ? failure(error) : Object.freeze({ ok: true, redirect: true, provider });
    },
    async bindGoogle(options = {}) { return this.bindProvider("google", options); },
    /** First-bind gift: the server ledger answers once per account (and again only for the same save). */
    async claimBindReward(saveRef) { return rpc("claim_bind_reward", { p_save_ref: saveRef }); },
    async bindRewardStatus() { const data = await rpc("get_bind_reward_status"); return data?.ok === false ? null : data; },
    /** New device: sign in to an existing email account (guest progress on this device stays local). */
    async signInWithEmailOtp(email) {
      const { error } = await client.auth.signInWithOtp({ email, options: { shouldCreateUser: true } });
      return error ? failure(error) : Object.freeze({ ok: true, step: "OTP_SENT", email });
    },
    async verifyLoginOtp(email, token) {
      const { data, error } = await client.auth.verifyOtp({ email, token, type: "email" });
      if (error) return failure(error);
      const profile = await rpc("ensure_tamer_profile", {});
      identity = userToIdentity(data?.user ?? await currentUser(), profile?.ok === false ? null : profile);
      return Object.freeze({ ok: true, identity });
    },
    /** This device only: the player's other devices stay signed in. */
    async signOut() { const { error } = await client.auth.signOut({ scope: "local" }); identity = null; return error ? failure(error) : Object.freeze({ ok: true }); },

    async uploadSave(envelope, expectedRevision = null, { force = false } = {}) {
      return rpc("upload_cloud_save", { p_payload: envelope.payload, p_content_sha256: envelope.contentSha256, p_game_revision: envelope.gameRevision,
        p_summary: envelope.summary, p_device_label: envelope.deviceLabel, p_expected_revision: expectedRevision, p_force: Boolean(force) });
    },
    async downloadSave() { return rpc("download_cloud_save"); },
    async createTransferCode() { return rpc("create_transfer_code"); },
    async redeemTransferCode(code) { return rpc("redeem_transfer_code", { p_code: code }); },

    async findTamer(code) { const data = await rpc("find_tamer_by_code", { p_code: code }); return data?.ok === false ? null : data; },
    async sendFriendRequest(code) { return rpc("send_friend_request", { p_code: code }); },
    async respondFriendRequest(friendshipId, accept) { return rpc("respond_friend_request", { p_friendship_id: friendshipId, p_accept: Boolean(accept) }); },
    async removeFriend(friendshipId) { return rpc("remove_friend", { p_friendship_id: friendshipId }); },
    // FRIENDS_20261219: a read that failed is an error, never an empty list or "no team yet".
    async listFriends() { const data = await rpc("list_friend_cards"); if (Array.isArray(data)) return data; throw Object.assign(new Error("FRIENDS_UNREAD"), { reason: data?.reason ?? "NETWORK" }); },
    async setDefenseTeam(team) { return rpc("set_defense_team", { p_team: team }); },
    async getFriendDefenseTeam(userId) { const data = await rpc("get_friend_defense_team", { p_user_id: userId }); if (data?.ok === false) throw Object.assign(new Error("DEFENSE_UNREAD"), { reason: data.reason ?? "NETWORK" }); return data ?? null; },
    async pickLadderOpponents(limit = 5) { const data = await rpc("pick_ladder_opponents", { p_limit: limit }); return Array.isArray(data) ? data : []; },

    async createRoom(inviteCode, codeLength = 4, mode = "room") { return rpc("create_pvp_room", { p_invite_code: inviteCode, p_code_length: codeLength, p_mode: mode }); },
    async joinRoom(roomCode) { return rpc("join_pvp_room", { p_room_code: roomCode }); },
    async submitReply(matchId, replyCode) { const out = await rpc("submit_pvp_reply", { p_match_id: matchId, p_reply_code: replyCode }); await this.announce(matchId); return out; },
    async setReady(matchId) { const out = await rpc("set_pvp_ready", { p_match_id: matchId }); await this.announce(matchId); return out; },
    async getMatch(matchId) { const data = await rpc("get_pvp_match", { p_match_id: matchId }); return data?.ok === false ? null : data; },
    async reportResult(matchId, result) { const out = await rpc("report_pvp_result", { p_match_id: matchId, p_result: result }); await this.announce(matchId); return out; },
    async logArenaMatch(report) { return rpc("log_arena_match", report); },
    async cancelRoom(matchId) { const out = await rpc("cancel_pvp_room", { p_match_id: matchId }); await this.announce(matchId); return out; },
    /** Tells the other side to re-read the match row. */
    async announce(matchId) {
      // `client.channel(topic)` hands back the channel subscribeMatch already joined: removing that one would end presence and broadcasts for the room.
      // One opened only for this nudge is gone before the caller goes on: subscribeMatch would be handed it back, without a role to be present under.
      try { const topic = `pvp:${matchId}`, channel = client.channel(topic, { config: { private: true } }); await channel.httpSend?.("state", { at: Date.now() }); if (!liveTopics.has(topic)) await client.removeChannel(channel); } catch { /* polling covers it */ }
    },
    /**
     * Room updates: a Broadcast nudge re-reads the row (a slow poll covers a lost
     * socket). With `presence` the same private channel also tracks who is in the
     * room and reports the roles present through `onPresence(roles)`.
     */
    subscribeMatch(matchId, listener, { presence = null, onPresence = null } = {}) {
      let last = null, disposed = false;
      const push = match => { if (disposed || !match) return; const key = JSON.stringify([match.status, match.hostReady, match.guestReady, Boolean(match.replyCode), match.winnerId, Boolean(match.hostResult), Boolean(match.guestResult)]); if (key !== last) { last = key; listener(match); } };
      const refresh = async () => { try { push(await this.getMatch(matchId)); } catch { /* next tick */ } };
      let channel = null, here = true;
      try {
        channel = client.channel(`pvp:${matchId}`, { config: { private: true, broadcast: { self: false }, ...(presence ? { presence: { key: presence.role ?? "player" } } : {}) } });
        liveTopics.set(`pvp:${matchId}`, (liveTopics.get(`pvp:${matchId}`) ?? 0) + 1);
        channel.on("broadcast", { event: "state" }, () => { void refresh(); });
        if (presence && typeof onPresence === "function") channel.on("presence", { event: "sync" }, () => {
          if (disposed) return;
          try { onPresence(rolesPresent(channel.presenceState?.())); } catch { /* presence is advisory */ }
        });
        const join = () => channel.subscribe(status => { if (status === "SUBSCRIBED" && presence && here && !disposed) void channel.track?.({ role: presence.role ?? "player", at: Date.now() }); });
        // A private channel needs the session's JWT first; join either way so a missing setAuth never leaves the room unsubscribed.
        const auth = client.realtime?.setAuth?.();
        if (typeof auth?.then === "function") auth.then(join, join); else join();
      } catch { channel = null; }
      const poll = setIntervalFn(refresh, POLL_MS);
      void refresh();
      const leave = () => {
        if (disposed) return;
        disposed = true; clearIntervalFn(poll);
        if (!channel) return;
        const topic = `pvp:${matchId}`, left = (liveTopics.get(topic) ?? 1) - 1;
        if (left > 0) liveTopics.set(topic, left); else { liveTopics.delete(topic); client.removeChannel(channel); }
      };
      /** The page went off the screen (or came back): the other player sees this one gone (or here). */
      leave.present = on => {
        if (disposed || !channel || !presence || on === here) return;
        here = on;
        try { void (on ? channel.track?.({ role: presence.role ?? "player", at: Date.now() }) : channel.untrack?.()); } catch { /* presence is advisory */ }
        if (on) void refresh();
      };
      return leave;
    },
    async deleteMyData() { return rpc("delete_my_online_data"); },
    /** Paid goods (Owner 2026-12-21): the ECPay card form for one product; the server sets the price. */
    async startCheckout(product) {
      try {
        const { data, error } = await client.functions.invoke("ecpay-checkout", { body: { product } });
        if (!error) return data;
        let reason = "NETWORK";
        try { reason = (await error.context?.json?.())?.reason ?? reason; } catch { /* not JSON */ }
        return Object.freeze({ ok: false, reason });
      } catch (error) { return failure(error); }
    },
    /** This account's paid orders (the owner-only rows of purchase_orders). */
    async paidPurchases() {
      const { data, error } = await client.from("purchase_orders").select("trade_no,product_key,amount,environment,status,paid_at").eq("status", "paid");
      if (error) throw Object.assign(new Error(error.message), { reason: "NETWORK" });
      return Array.isArray(data) ? data : [];
    },
    /** One of this account's orders by trade number (owner-only, the granted columns), or null: tells a late notice from a failed or duplicate payment. */
    async purchaseOrder(tradeNo) {
      const { data, error } = await client.from("purchase_orders").select("trade_no,product_key,environment,status").eq("trade_no", tradeNo).maybeSingle();
      if (error) throw Object.assign(new Error(error.message), { reason: "NETWORK" });
      return data ?? null;
    },
    dispose() { try { client.removeAllChannels?.(); } catch { /* fine */ } }
  });
}
