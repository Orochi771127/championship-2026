// A stand-in for the online project, answered at the network: the account, cloud save and room rules of
// supabase/migrations, so browser tests never touch a real project and several "devices" share one account.
// Used by championship-cloud-account-browser.cjs and championship-cloud-modes-browser.cjs.
const HOST = "https://abcdefghijklmnopqrst.supabase.co";

function createFakeOnlineProject() {
  const cloud = { users: new Map(), google: null, row: null, log: [], codes: new Map(), rooms: new Map(), down: false, serial: 0 };
  const b64 = value => Buffer.from(JSON.stringify(value)).toString("base64url");
  function session(user) {
    const exp = Math.floor(Date.now() / 1000) + 3600;
    return { access_token: `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: user.id, exp, role: "authenticated", is_anonymous: user.is_anonymous })}.sig`, token_type: "bearer", expires_in: 3600, expires_at: exp, refresh_token: `r-${user.id}`, user };
  }
  function newUser() { const id = `00000000-0000-4000-8000-${String(++cloud.serial).padStart(12, "0")}`; const user = { id, aud: "authenticated", role: "authenticated", is_anonymous: true, identities: [], app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() }; cloud.users.set(id, user); return user; }
  function linkGoogle(user) { user.is_anonymous = false; user.email = "player@example.com"; user.identities = [{ id: "g", provider: "google", user_id: user.id, identity_id: "g" }]; cloud.google = user.id; }
  function rpc(name, args, uid) {
    const at = new Date().toISOString();
    if (name === "ensure_tamer_profile") { const user = cloud.users.get(uid); user.code ??= "555000111"; return { userId: uid, tamerCode: user.code, tamerName: args.p_tamer_name ?? "", bindRewardClaimed: false }; }
    if (name === "upload_cloud_save") {
      const rows = cloud.row ??= {}, row = rows[uid];
      if (row && !args.p_force && row.serverRevision !== args.p_expected_revision) return { ok: false, reason: "CONFLICT", serverRevision: row.serverRevision, contentSha256: row.contentSha256, summary: row.summary, deviceLabel: row.deviceLabel, updatedAt: row.updatedAt };
      rows[uid] = { serverRevision: (row?.serverRevision ?? 0) + 1, contentSha256: args.p_content_sha256, gameRevision: args.p_game_revision, summary: args.p_summary, payload: args.p_payload, deviceLabel: args.p_device_label, updatedAt: at };
      return { ok: true, serverRevision: rows[uid].serverRevision, contentSha256: args.p_content_sha256, updatedAt: at };
    }
    if (name === "download_cloud_save") { const row = cloud.row?.[uid]; return row ? { ok: true, ...row } : { ok: false, reason: "NO_CLOUD_SAVE" }; }
    if (name === "list_friend_cards") return [];
    // 001/004: a transfer code points at the maker's cloud copy, works once, and only hands the save over.
    if (name === "create_transfer_code") { if (!cloud.row?.[uid]) return { ok: false, reason: "BACKUP_REQUIRED" }; cloud.transfer = { code: "K7M2QX", from: uid }; return { ok: true, transferCode: "K7M-2QX", expiresAt: at }; }
    if (name === "redeem_transfer_code") {
      const made = cloud.transfer, typed = String(args.p_code ?? "").toUpperCase().replace(/[^0-9A-Z]/g, "");
      if (!made || typed !== made.code) return { ok: false, reason: "TRANSFER_CODE_INVALID" };
      if (made.from === uid) return { ok: false, reason: "SAME_ACCOUNT" };
      cloud.transfer = null; const row = cloud.row[made.from];
      return { ok: true, contentSha256: row.contentSha256, gameRevision: row.gameRevision, summary: row.summary, payload: row.payload, updatedAt: row.updatedAt };
    }
    const room = args.p_match_id ? cloud.rooms.get(args.p_match_id) : null;
    if (name === "create_pvp_room") { const id = `10000000-0000-4000-8000-${String(++cloud.serial).padStart(12, "0")}`, made = { matchId: id, roomCode: "4821", mode: "room", status: "open", seed: 7, hostId: uid, guestId: null, inviteCode: args.p_invite_code, replyCode: null, hostReady: false, guestReady: false, winnerId: null, results: {} }; cloud.rooms.set(id, made); return { ok: true, matchId: id, roomCode: made.roomCode, seed: 7, status: "open" }; }
    if (name === "join_pvp_room") { const found = [...cloud.rooms.values()].find(m => m.roomCode === args.p_room_code && m.status === "open"); if (!found) return { ok: false, reason: "ROOM_NOT_FOUND" }; Object.assign(found, { guestId: uid, status: "joined" }); return { ok: true, matchId: found.matchId, roomCode: found.roomCode, seed: 7, status: "joined", inviteCode: found.inviteCode, host: { tamerCode: "1", tamerName: "阿光", rankTitle: "" } }; }
    if (name === "submit_pvp_reply") { Object.assign(room, { replyCode: args.p_reply_code, status: "ready", guestReady: true }); return { ok: true, matchId: room.matchId, status: "ready" }; }
    if (name === "set_pvp_ready") { if (!room.replyCode) return { ok: false, reason: "REPLY_PENDING" }; room[uid === room.hostId ? "hostReady" : "guestReady"] = true; if (room.hostReady && room.guestReady) room.status = "playing"; return { ok: true, status: room.status, hostReady: room.hostReady, guestReady: room.guestReady }; }
    if (name === "get_pvp_match") { const { results, ...row } = room; return row; }
    if (name === "report_pvp_result") { room.results[uid === room.hostId ? "host" : "guest"] = args.p_result; const { host, guest } = room.results; if (host && guest) { room.status = host.winnerId === guest.winnerId ? "finished" : "disputed"; room.winnerId = room.status === "finished" ? host.winnerId : null; } return { ok: true, status: room.status, winnerId: room.winnerId }; }
    if (name === "cancel_pvp_room") { if (room) room.status = "cancelled"; return { ok: Boolean(room) }; }
    if (name === "send_friend_request") return { ok: true, status: "pending", friendshipId: "f1" };
    return { ok: false, reason: "UNEXPECTED_RPC" };
  }
  async function handle(route) {
    const request = route.request(), url = new URL(request.url()), cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
    if (cloud.down) return route.abort("internetdisconnected");
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    const json = (body, status = 200) => route.fulfill({ status, headers: { ...cors, "content-type": "application/json" }, body: JSON.stringify(body) });
    const go = location => route.fulfill({ status: 302, headers: { location } });
    const uid = (() => { try { return JSON.parse(Buffer.from(request.headers().authorization.split(" ")[1].split(".")[1], "base64url")).sub; } catch { return null; } })();
    const body = (() => { try { return request.postDataJSON() ?? {}; } catch { return {}; } })();
    cloud.log.push(`${request.method()} ${url.pathname}`);
    const back = (target, params) => { const to = new URL(target); for (const [key, value] of Object.entries(params)) to.searchParams.set(key, value); return to.href; };
    const issue = user => { const code = `code-${++cloud.serial}`; cloud.codes.set(code, user.id); return code; };
    if (url.pathname === "/auth/v1/signup") return json(session(newUser()));
    if (url.pathname === "/auth/v1/user/identities/authorize") return json({ url: `${HOST}/consent?uid=${uid}&to=${encodeURIComponent(url.searchParams.get("redirect_to"))}` });
    if (url.pathname === "/consent") {
      const user = cloud.users.get(url.searchParams.get("uid")), to = url.searchParams.get("to");
      if (cloud.google && cloud.google !== user.id) return go(back(to, { error: "server_error", error_code: "identity_already_exists", error_description: "Identity is already linked to another user" }));
      linkGoogle(user); return go(back(to, { code: issue(user) }));
    }
    if (url.pathname === "/auth/v1/authorize") { if (!cloud.google) linkGoogle(newUser()); return go(back(url.searchParams.get("redirect_to"), { code: issue(cloud.users.get(cloud.google)) })); }
    if (url.pathname === "/auth/v1/token") { const id = url.searchParams.get("grant_type") === "pkce" ? cloud.codes.get(body.auth_code) : String(body.refresh_token).slice(2); return json(session(cloud.users.get(id))); }
    if (url.pathname === "/auth/v1/user") return json(cloud.users.get(uid));
    if (url.pathname === "/auth/v1/logout") return route.fulfill({ status: 204, headers: cors });
    if (url.pathname.startsWith("/rest/v1/rpc/")) { const name = url.pathname.split("/").pop(); cloud.log.push(`${name} ${JSON.stringify(body).slice(0, 120)}`); return json(rpc(name, body, uid)); }
    return json({ message: "not faked" }, 404);
  }
  return { cloud, handle, row: () => cloud.row?.[cloud.google] };
}
module.exports = { HOST, createFakeOnlineProject };
