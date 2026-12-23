// Room-code PvP session (OWNER_APPROVED_ADAPTATION 2026-10-28).
//
// The game's link battle is already deterministic: both sides swap an invite
// and a reply code and simulate the same host-first battle. This session only
// carries those two codes through a room (Supabase or the local simulation),
// waits until both players are ready, counts down, and hands each side the
// `prepared` link battle the existing onEnter(…, 'LINK_BATTLE') already takes.
// No battle logic, no new transport format, no timers beyond the countdown.

export const PVP_ROOM_STATES = Object.freeze(["idle", "creating", "waiting", "joined", "ready", "countdown", "playing", "finished", "failed", "cancelled"]);
export const PVP_COUNTDOWN_MS = 3000;
/** A "ready" that did not reach the server is sent again this often, this many times (FRIENDS_20261219). */
export const PVP_READY_RETRY_MS = 2000;
export const PVP_READY_TRIES = 6;
/** Teams exchanged but no battle after this long: the other side is gone, and the room is given back. */
export const PVP_EXCHANGE_MS = 180000;

export function createPvpRoomSession({ adapter, game, codeLength = 4, setTimer = globalThis.setTimeout, clearTimer = globalThis.clearTimeout } = {}) {
  if (!adapter?.createRoom || !adapter.joinRoom) throw new TypeError("PVP_ADAPTER_REQUIRED");
  if (!game?.createInvite || !game.prepareGuest || !game.prepareHost) throw new TypeError("PVP_GAME_HOOKS_REQUIRED");
  const listeners = new Set();
  // peerOnline (Owner 2026-10-29): the other player's Presence in the room channel; null until known.
  let state = Object.freeze({ phase: "idle", role: null, matchId: null, roomCode: null, seed: null, reason: null, prepared: null, opponent: null, hostId: null, guestId: null, simulated: false, countdownEndsAt: null, peerOnline: null, reportStatus: null, reportedWinnerId: null });
  let unsubscribe = null, countdown = null, readyRetry = null, exchange = null, invite = null, prepared = null, started = false, disposed = false, reportPromise = null, reportReceipt = null, reportWatch = null;

  const emit = patch => { state = Object.freeze({ ...state, ...patch }); for (const fn of listeners) { try { fn(state); } catch { /* listener */ } } };
  const fail = (reason, extra = {}) => { cleanup(); if (disposed) return state; emit({ phase: "failed", reason, ...extra }); return state; };
  function cleanup() { unsubscribe?.(); unsubscribe = null; reportWatch?.(); reportWatch = null; clearTimer(countdown); countdown = null; clearTimer(readyRetry); readyRetry = null; clearTimer(exchange); exchange = null; }
  const watch = matchId => adapter.subscribeMatch(matchId, match => { void onMatch(match); }, {
    presence: { role: state.role }, onPresence: roles => { if (!disposed) emit({ peerOnline: roles.includes(state.role === "host" ? "guest" : "host") }); } });
  function startCountdown() {
    if (started || state.phase === "countdown") return;
    clearTimer(readyRetry); readyRetry = null; clearTimer(exchange); exchange = null;
    emit({ phase: "countdown", countdownEndsAt: Date.now() + PVP_COUNTDOWN_MS });
    countdown = setTimer(() => { if (disposed) return; started = true; cleanup(); emit({ phase: "playing", prepared }); }, PVP_COUNTDOWN_MS);
  }
  /** Gives the room back, so the other side reads "closed" instead of waiting for a battle that will not come. */
  async function giveBack(matchId, tries = 3) {
    let out = null;
    try { out = await adapter.cancelRoom(matchId); } catch { out = { ok: false, reason: "NETWORK" }; }
    if (out?.ok === false && tries > 1 && unanswered(out)) setTimer(() => { void giveBack(matchId, tries - 1); }, PVP_READY_RETRY_MS);
  }
  /** The server did not answer, which says nothing about whether it did what was asked. */
  const unanswered = out => /^RPC_|NETWORK/.test(out?.reason ?? "");
  const readMatch = async matchId => { try { return await adapter.getMatch?.(matchId) ?? null; } catch { return null; } };
  /** Both sides have shown their teams: from here the battle starts, or the room is given back. */
  function exchanging() {
    emit({ phase: "ready", prepared });
    exchange = setTimer(() => { exchange = null; void giveUp(state.matchId, "ROOM_EXPIRED"); }, PVP_EXCHANGE_MS);
  }
  // An answer lost on the way may hide a battle the server already started: the row is read before anyone walks away.
  async function giveUp(matchId, reason) {
    const match = await readMatch(matchId);
    if (disposed || started || state.phase !== "ready") return;
    if (match?.status === "playing") { startCountdown(); return; }
    fail(reason); void giveBack(matchId);
  }
  // The server tells nobody about a "ready" it never got: both sides used to stay on 交換陣容中 until the room expired.
  async function sendReady(matchId, tries = PVP_READY_TRIES) {
    let ready = null;
    try { ready = await adapter.setReady(matchId); } catch (error) { ready = { ok: false, reason: error?.reason ?? "NETWORK" }; }
    if (disposed || started || state.phase !== "ready") return;
    if (ready?.status === "playing") { startCountdown(); return; }
    if (ready && ready.ok !== false) return;
    const reason = ready?.reason ?? "NETWORK";
    if (tries <= 1 || !(unanswered(ready) || !ready || reason === "REPLY_PENDING")) { await giveUp(matchId, reason); return; }
    readyRetry = setTimer(() => { readyRetry = null; void sendReady(matchId, tries - 1); }, PVP_READY_RETRY_MS);
  }
  // The same reply may be sent twice. A room that moved on with this very reply in it took the one whose answer was lost.
  async function sendReply(matchId, replyCode, tries = PVP_READY_TRIES) {
    let sent = null;
    try { sent = await adapter.submitReply(matchId, replyCode); } catch (error) { sent = { ok: false, reason: error?.reason ?? "NETWORK" }; }
    if (sent?.ok || disposed) return sent;
    const match = await readMatch(matchId);
    if (match?.replyCode === replyCode && ["ready", "playing"].includes(match.status)) return { ok: true, status: match.status };
    if (tries <= 1 || !unanswered(sent)) return sent;
    await new Promise(resolve => setTimer(resolve, PVP_READY_RETRY_MS));
    return disposed ? sent : sendReply(matchId, replyCode, tries - 1);
  }
  async function onMatch(match) {
    if (disposed || started) return;
    if (["cancelled", "expired"].includes(match.status)) { fail(match.status === "expired" ? "ROOM_EXPIRED" : "ROOM_CANCELLED"); return; }
    const idsPatch = {};
    if (match.hostId && match.hostId !== state.hostId) idsPatch.hostId = match.hostId;
    if (match.guestId && match.guestId !== state.guestId) idsPatch.guestId = match.guestId;
    if (Object.keys(idsPatch).length) emit(idsPatch);
    if (state.role === "host") {
      if (match.status === "joined" && state.phase === "waiting") emit({ phase: "joined", opponent: match.guestId ?? null, guestId: match.guestId ?? state.guestId });
      if (match.replyCode && !prepared) {
        let result = null;
        try { result = await game.prepareHost(invite.inviteCode, match.replyCode); } catch (error) { result = { ok: false, reason: "HOST_PREPARE_FAILED", message: error?.message ?? null }; }
        if (disposed || prepared) return;
        if (!result?.ok) { fail(result?.reason ?? "HOST_PREPARE_FAILED", { message: result?.message ?? null }); await giveBack(match.matchId); return; }
        prepared = result; exchanging();
        await sendReady(match.matchId);
      } else if (match.status === "playing" && prepared) startCountdown();
    } else if (match.status === "playing" && prepared) startCountdown();
  }

  async function reportOnce(result) {
    if (!state.matchId) return null;
    if (reportReceipt) return reportReceipt;
    if (reportPromise) return reportPromise;
    emit({ reportStatus: "PENDING", reportedWinnerId: result?.winnerId ?? null });
    reportPromise = Promise.resolve().then(async () => {
      try {
        const receipt = await adapter.reportResult(state.matchId, result);
        const status = receipt?.ok === false ? "FAILED"
          : receipt?.status === "finished" ? "AGREED"
          : receipt?.status === "disputed" ? "DISPUTED"
          : "WAITING_PEER";
        reportReceipt = receipt;
        emit({
          reportStatus: status,
          reportedWinnerId: receipt?.winnerId ?? result?.winnerId ?? null,
          phase: status === "AGREED" || status === "DISPUTED" ? "finished" : state.phase
        });
        if (status === "WAITING_PEER" && !disposed && typeof adapter.subscribeMatch === "function") {
          reportWatch?.();
          reportWatch = adapter.subscribeMatch(state.matchId, (match) => {
            if (disposed || !match) return;
            if (match.status === "finished" || match.status === "disputed") {
              reportWatch?.(); reportWatch = null;
              emit({
                reportStatus: match.status === "finished" ? "AGREED" : "DISPUTED",
                reportedWinnerId: match.winnerId ?? null,
                phase: "finished"
              });
            }
          });
        }
        return receipt;
      } catch (error) {
        const failed = Object.freeze({ ok: false, reason: error?.reason ?? error?.message ?? "REPORT_FAILED" });
        emit({ reportStatus: "FAILED" });
        reportPromise = null;
        return failed;
      }
    });
    return reportPromise;
  }

  return Object.freeze({
    get state() { return state; },
    subscribe(fn) { listeners.add(fn); fn(state); return () => listeners.delete(fn); },
    /** Host: build the invite from the chosen partners and open a room. */
    async host({ instanceIds }) {
      if (state.phase !== "idle") return state;
      emit({ phase: "creating", role: "host" });
      invite = await game.createInvite(instanceIds, { transportVersion: 2 });
      if (!invite?.ok) return fail(invite?.reason ?? "INVITE_FAILED", { message: invite?.message ?? null });
      if (disposed) return state;
      const room = await adapter.createRoom(invite.inviteCode, codeLength, "room");
      if (!room?.ok) return fail(room?.reason ?? "ROOM_CREATE_FAILED", { message: room?.message ?? null });
      if (disposed) { void Promise.resolve(adapter.cancelRoom(room.matchId)).catch(() => {}); return state; }
      const self = await adapter.currentIdentity?.().catch?.(() => null) ?? null;
      if (disposed) { void Promise.resolve(adapter.cancelRoom(room.matchId)).catch(() => {}); return state; }
      emit({ phase: "waiting", matchId: room.matchId, roomCode: room.roomCode, seed: room.seed ?? null, hostId: room.hostId ?? self?.userId ?? null, simulated: Boolean(room.simulated) });
      unsubscribe = watch(room.matchId);
      return state;
    },
    /** Guest: join by room code, answer the invite, and wait for the host. */
    async join({ roomCode, instanceIds }) {
      if (state.phase !== "idle") return state;
      emit({ phase: "creating", role: "guest" });
      const room = await adapter.joinRoom(String(roomCode ?? "").trim());
      if (!room?.ok) return fail(room?.reason ?? "ROOM_JOIN_FAILED", { message: room?.message ?? null });
      const gone = () => { if (!disposed) return false; void Promise.resolve(adapter.cancelRoom(room.matchId)).catch(() => {}); return true; };
      if (gone()) return state;
      const self = await adapter.currentIdentity?.().catch?.(() => null) ?? null;
      if (gone()) return state;
      emit({ phase: "joined", matchId: room.matchId, roomCode: room.roomCode, seed: room.seed ?? null, opponent: room.host ?? null, hostId: room.host?.userId ?? room.hostId ?? null, guestId: room.guestId ?? self?.userId ?? null, simulated: Boolean(room.simulated) });
      const result = await game.prepareGuest(room.inviteCode, instanceIds);
      if (!result?.ok) { await giveBack(room.matchId); return fail(result?.reason ?? "GUEST_PREPARE_FAILED", { message: result?.message ?? null }); }
      prepared = result;
      if (gone()) return state;
      const sent = await sendReply(room.matchId, result.replyCode);
      if (gone()) return state;
      if (!sent?.ok) { await giveBack(room.matchId); return fail(sent?.reason ?? "REPLY_FAILED"); }
      exchanging();
      unsubscribe = watch(room.matchId);
      await sendReady(room.matchId);
      return state;
    },
    async report(result) { return reportOnce(result); },
    /**
     * Report the settled deterministic link-battle outcome once.
     * In the shared link battle, team 0 is always the host and team 1 is always the guest.
     */
    async reportOutcome({ winningTeam = null, reason = null, verdict = null } = {}) {
      const winnerId = winningTeam === 0 ? state.hostId : winningTeam === 1 ? state.guestId : null;
      return reportOnce({ winnerId, winningTeam, outcome: verdict ?? (winningTeam === null ? "DRAW" : "SETTLED"), reason });
    },
    // Final at once, also while the server's first answer is still on its way: the waiting host() or join() then gives that late room back.
    async cancel() { if (disposed || started) return; disposed = true; const id = state.matchId; cleanup(); emit({ phase: "cancelled" }); if (id) await giveBack(id); },
    /** Leaving the lobby: a room that never started is given back, so its number and the host's room count are free again. */
    dispose() {
      if (disposed) { listeners.clear(); return; }
      disposed = true;
      if (state.matchId && !started && !["finished", "failed", "cancelled"].includes(state.phase)) void Promise.resolve(adapter.cancelRoom(state.matchId)).catch(() => {});
      cleanup(); listeners.clear();
    }
  });
}
