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
// ROOM_ENDS_20261224: the server closes an open room ten minutes after it was made and tells nobody, so the number on the
// host's screen was dead while the page still said "waiting". The host's own clock now ends it.
export const PVP_OPEN_MS = 600000;
// ROOM_GONE_20261224 (Owner: 「其中一個玩家中離太久…就是自動判他輸」, 20 seconds like the 3v3 room server): both devices play the same battle by
// themselves, so nothing used to notice an opponent who had walked away. The one who stayed calls it, and the other one's
// device takes that word when it comes back, so the two pages never show two winners.
export const PVP_GONE_MS = 20000;
/** The friend is there but its result has not come after this long: the page says so, and still takes it if it comes later. */
export const PVP_REPORT_MS = 90000;
/** The last look at the room before a result is shown waits no longer than this. */
export const PVP_LAST_LOOK_MS = 2500;

export function createPvpRoomSession({ adapter, game, codeLength = 4, setTimer = globalThis.setTimeout, clearTimer = globalThis.clearTimeout, now = () => Date.now(), page = globalThis.document } = {}) {
  if (!adapter?.createRoom || !adapter.joinRoom) throw new TypeError("PVP_ADAPTER_REQUIRED");
  if (!game?.createInvite || !game.prepareGuest || !game.prepareHost) throw new TypeError("PVP_GAME_HOOKS_REQUIRED");
  const listeners = new Set();
  // peerOnline (Owner 2026-10-29): the other player's Presence in the room channel; null until known.
  let state = Object.freeze({ phase: "idle", role: null, matchId: null, roomCode: null, seed: null, reason: null, prepared: null, opponent: null, hostId: null, guestId: null, simulated: false, countdownEndsAt: null, peerOnline: null, peerGoneSince: null, verdict: null, reportStatus: null, reportedWinnerId: null });
  let unsubscribe = null, countdown = null, readyRetry = null, exchange = null, invite = null, prepared = null, team = [], started = false, disposed = false, reportPromise = null, reportReceipt = null, reportLimit = null, goneTimer = null, peerSeen = false, peerReported = false, claiming = false, over = false;
  const waits = new Set();

  const emit = patch => { state = Object.freeze({ ...state, ...patch }); for (const fn of listeners) { try { fn(state); } catch { /* listener */ } } };
  const fail = (reason, extra = {}) => { cleanup(); if (disposed) return state; emit({ phase: "failed", reason, ...extra }); return state; };
  function cleanup() { unsubscribe?.(); unsubscribe = null; clearTimer(countdown); countdown = null; clearTimer(readyRetry); readyRetry = null; clearTimer(exchange); exchange = null; clearTimer(reportLimit); reportLimit = null; clearTimer(goneTimer); goneTimer = null; page?.removeEventListener?.("visibilitychange", pageTurned); }
  const watch = matchId => adapter.subscribeMatch(matchId, match => { void onMatch(match); }, {
    presence: { role: state.role }, onPresence: roles => { if (disposed) return; const here = roles.includes(state.role === "host" ? "guest" : "host"); emit({ peerOnline: here }); if (here) peerSeen = true; if (started) peerHere(here); } });
  function startCountdown() {
    if (started || state.phase === "countdown") return;
    clearTimer(readyRetry); readyRetry = null; clearTimer(exchange); exchange = null;
    emit({ phase: "countdown", countdownEndsAt: now() + PVP_COUNTDOWN_MS });
    // The room stays open through the battle: it is how this side sees the other one leave.
    countdown = setTimer(() => { if (disposed) return; countdown = null; started = true; page?.addEventListener?.("visibilitychange", pageTurned); emit({ phase: "playing", prepared }); if (peerSeen && state.peerOnline === false) peerHere(false); if (page?.hidden) pageTurned(); }, PVP_COUNTDOWN_MS);
  }
  // ---- one of the two walks away in the battle ------------------------------------------------------------------
  /** This page went off the screen, or came back: the friend counts it, and the count of the friend starts again here. */
  function pageTurned() {
    if (disposed || !started) return;
    unsubscribe?.present?.(!page.hidden);
    if (!page.hidden && state.peerGoneSince !== null) { emit({ peerGoneSince: now() }); lookAfter(PVP_GONE_MS); }
  }
  function peerHere(here) {
    if (state.verdict || peerReported || over) return;
    if (here) { clearTimer(goneTimer); goneTimer = null; if (state.peerGoneSince !== null) emit({ peerGoneSince: null }); settleWaits(); return; }
    // Never seen in the room channel (a network that lets only the plain requests through): nothing can be said about it.
    if (!peerSeen || state.peerGoneSince !== null) return;
    emit({ peerGoneSince: now() }); lookAfter(PVP_GONE_MS);
  }
  function lookAfter(ms) { clearTimer(goneTimer); goneTimer = setTimer(() => { goneTimer = null; void callGone(); }, ms); }
  async function callGone() {
    if (disposed || state.verdict || peerReported || claiming || over || state.peerGoneSince === null) return;
    // This page is off the screen itself, or its own line is down: it is in no place to judge.
    const match = page?.hidden ? null : await readMatch(state.matchId);
    if (disposed || state.verdict || over || state.peerGoneSince === null) return;
    if (!match) { lookAfter(PVP_READY_RETRY_MS); return; }
    heard(match);
    if (peerReported || state.verdict || state.peerGoneSince === null) return;
    if (now() - state.peerGoneSince < PVP_GONE_MS) { lookAfter(PVP_GONE_MS - (now() - state.peerGoneSince)); return; }
    await claimGone();
  }
  /**
   * The room hears the call before this player does, and takes the first of two: an opponent who comes back finds it there,
   * so the two pages never both say "you win".
   */
  async function claimGone() {
    claiming = true;
    const receipt = await reportOnce({ winningTeam: teamOf("me"), outcome: "FORFEIT", reason: "PEER_GONE" }, 1);
    // No answer: the call may have arrived all the same. An ended room: the other side had spoken a moment earlier.
    const lost = !receipt || receipt.ok === false, row = lost || ["finished", "disputed"].includes(receipt.status) ? await lastLook() : null;
    claiming = false;
    if (disposed || state.verdict || over) { settleWaits(); return; }
    if (row) heard(row);
    if (state.verdict || peerReported) return;
    if (lost) { if (state.peerGoneSince !== null) lookAfter(PVP_READY_RETRY_MS); settleWaits(); return; }
    judge("me", "PEER_GONE");
  }
  const teamOf = winner => (winner === null ? null : (winner === "me") === (state.role === "host") ? 0 : 1);
  const lastLook = () => Promise.race([readMatch(state.matchId), new Promise(resolve => setTimer(() => resolve(null), PVP_LAST_LOOK_MS))]);
  const told = match => (state.role === "host" ? match?.guestResult : match?.hostResult) ?? null;
  const own = match => (state.role === "host" ? match?.hostResult : match?.guestResult) ?? null;
  function judge(winner, reason) { clearTimer(goneTimer); goneTimer = null; emit({ verdict: Object.freeze({ winner, reason }), peerGoneSince: null }); settleWaits(); }
  /** What the other side has told the room about the battle: it is over there, or it gave up, or it called this side gone. */
  function heard(match) {
    const said = told(match);
    // While this side's own call is on its way, the room's answer to it says which of the two came first.
    if (peerReported || claiming) return;
    // The call had arrived although its answer got lost: the friend has read it, or will.
    if (!state.verdict && !over && own(match)?.reason === "PEER_GONE" && (!said || ["SELF_GONE", "GIVE_UP"].includes(said.reason))) { judge("me", "PEER_GONE"); return; }
    if (!said) return;
    peerReported = true; clearTimer(goneTimer); goneTimer = null;
    // The battle is over on this device: what the other one does from here changes nothing.
    if (!state.verdict && !over && said.reason === "GIVE_UP") { judge("me", "PEER_LEFT"); return; }
    if (!state.verdict && !over && said.reason === "PEER_GONE") { judge("peer", "SELF_GONE"); return; }
    if (state.peerGoneSince !== null) emit({ peerGoneSince: null });
    settleWaits();
  }
  function settleWaits() { for (const done of [...waits]) done(); }
  /** Gives the room back, so the other side reads "closed" instead of waiting for a battle that will not come. */
  async function giveBack(matchId, tries = 3) {
    let out = null;
    try { out = await adapter.cancelRoom(matchId); } catch { out = { ok: false, reason: "NETWORK" }; }
    if (out?.ok === false && tries > 1 && unanswered(out)) setTimer(() => { void giveBack(matchId, tries - 1); }, PVP_READY_RETRY_MS);
  }
  /** The server did not answer, which says nothing about whether it did what was asked. */
  const unanswered = out => /^RPC_|NETWORK/.test(out?.reason ?? "");
  const readMatch = async matchId => { try { return await adapter.getMatch?.(matchId) ?? null; } catch { return null; } };
  /** Nobody came, or the friend left before showing a team. */
  function endsAfter(ms) { clearTimer(exchange); exchange = setTimer(() => { exchange = null; void roomOver(); }, ms); }
  async function roomOver() {
    const matchId = state.matchId, match = await readMatch(matchId);
    if (disposed || started || prepared || !["waiting", "joined"].includes(state.phase)) return;
    // Somebody came in at the last moment: the room lives on.
    if (match?.replyCode || (match?.status === "joined" && state.phase === "waiting")) { await onMatch(match); return; }
    fail("ROOM_EXPIRED"); void giveBack(matchId);
  }
  /** Both sides have shown their teams: from here the battle starts, or the room is given back. */
  function exchanging() {
    clearTimer(exchange);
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
    if (disposed) return;
    if (started) { heard(match); called(match); return; }
    if (["cancelled", "expired"].includes(match.status)) { fail(match.status === "expired" ? "ROOM_EXPIRED" : state.role === "host" ? "ROOM_LEFT" : "ROOM_CANCELLED"); return; }
    const idsPatch = {};
    if (match.hostId && match.hostId !== state.hostId) idsPatch.hostId = match.hostId;
    if (match.guestId && match.guestId !== state.guestId) idsPatch.guestId = match.guestId;
    if (Object.keys(idsPatch).length) emit(idsPatch);
    if (state.role === "host") {
      if (match.status === "joined" && state.phase === "waiting") { emit({ phase: "joined", opponent: match.guestId ?? null, guestId: match.guestId ?? state.guestId }); endsAfter(PVP_EXCHANGE_MS); }
      if (match.replyCode && !prepared) {
        let result = null;
        try { result = await game.prepareHost(invite.inviteCode, match.replyCode, team); } catch (error) { result = { ok: false, reason: "HOST_PREPARE_FAILED", message: error?.message ?? null }; }
        if (disposed || prepared) return;
        if (!result?.ok) { fail(result?.reason ?? "HOST_PREPARE_FAILED", { message: result?.message ?? null }); await giveBack(match.matchId); return; }
        prepared = result; exchanging();
        await sendReady(match.matchId);
      } else if (match.status === "playing" && prepared) startCountdown();
    } else if (match.status === "playing" && prepared) startCountdown();
  }

  // A result the server never got is sent again, also after the player has closed the page of the result: the friend waits for it.
  async function sendReport(result, tries = PVP_READY_TRIES) {
    let receipt = null;
    try { receipt = await adapter.reportResult(state.matchId, result); } catch (error) { receipt = Object.freeze({ ok: false, reason: error?.reason ?? "NETWORK" }); }
    if (receipt?.ok !== false || tries <= 1 || !unanswered(receipt)) return receipt;
    await new Promise(resolve => setTimer(resolve, PVP_READY_RETRY_MS));
    return sendReport(result, tries - 1);
  }
  /** The room after this side has reported: both agree, they do not, or nobody will say any more. */
  function called(match) {
    if (!["WAITING_PEER", "UNCONFIRMED"].includes(state.reportStatus)) return;
    const status = { finished: "AGREED", disputed: "DISPUTED", expired: "UNCONFIRMED", cancelled: "UNCONFIRMED" }[match.status];
    if (!status) return;
    clearTimer(reportLimit); reportLimit = null; unsubscribe?.(); unsubscribe = null;
    emit(status === "UNCONFIRMED" ? { reportStatus: status } : { reportStatus: status, reportedWinnerId: match.winnerId ?? null, phase: "finished" });
  }
  async function reportOnce(input, tries = PVP_READY_TRIES) {
    if (!state.matchId) return null;
    if (reportReceipt) return reportReceipt;
    // A call of "gone" is tried once; what comes after it is not lost with it.
    if (reportPromise) return claiming ? reportPromise.then(receipt => (receipt?.ok === false ? reportOnce(input, tries) : receipt)) : reportPromise;
    const team = input?.winningTeam ?? null, idOf = match => (team === null ? null : team === 0 ? match?.hostId : match?.guestId) ?? null;
    let result = { ...input, winningTeam: team, winnerId: input?.winnerId ?? idOf(state) };
    emit({ reportStatus: "PENDING", reportedWinnerId: result.winnerId });
    reportPromise = Promise.resolve().then(async () => {
      try {
        // A guest that never read the room's row does not know the host yet; a winner without an id would never be agreed on.
        if (team !== null && !result.winnerId) result = { ...result, winnerId: idOf(await lastLook()) };
        const receipt = await sendReport(result, tries);
        if (receipt?.ok === false) { emit({ reportStatus: "FAILED" }); reportPromise = null; return receipt; }
        const status = receipt?.status === "finished" ? "AGREED"
          : receipt?.status === "disputed" ? "DISPUTED"
          : "WAITING_PEER";
        reportReceipt = receipt;
        emit({
          reportStatus: status,
          reportedWinnerId: receipt?.winnerId ?? result?.winnerId ?? null,
          phase: status === "AGREED" || status === "DISPUTED" ? "finished" : state.phase
        });
        // The room is still being watched (`onMatch`): the friend's result, or its absence, is heard there.
        if (status === "WAITING_PEER" && !disposed) {
          clearTimer(reportLimit); reportLimit = setTimer(() => { reportLimit = null; if (!disposed && state.reportStatus === "WAITING_PEER") emit({ reportStatus: "UNCONFIRMED" }); }, PVP_REPORT_MS);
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
      emit({ phase: "creating", role: "host" }); team = [...(instanceIds ?? [])];
      invite = await game.createInvite(instanceIds, { transportVersion: 2 });
      if (!invite?.ok) return fail(invite?.reason ?? "INVITE_FAILED", { message: invite?.message ?? null });
      if (disposed) return state;
      const room = await adapter.createRoom(invite.inviteCode, codeLength, "room");
      if (!room?.ok) return fail(room?.reason ?? "ROOM_CREATE_FAILED", { message: room?.message ?? null });
      if (disposed) { void giveBack(room.matchId); return state; }
      const self = await adapter.currentIdentity?.().catch?.(() => null) ?? null;
      if (disposed) { void giveBack(room.matchId); return state; }
      emit({ phase: "waiting", matchId: room.matchId, roomCode: room.roomCode, seed: room.seed ?? null, hostId: room.hostId ?? self?.userId ?? null, simulated: Boolean(room.simulated) });
      endsAfter(PVP_OPEN_MS);
      unsubscribe = watch(room.matchId);
      return state;
    },
    /** Guest: join by room code, answer the invite, and wait for the host. */
    async join({ roomCode, instanceIds }) {
      if (state.phase !== "idle") return state;
      emit({ phase: "creating", role: "guest" });
      const room = await adapter.joinRoom(String(roomCode ?? "").trim());
      if (!room?.ok) return fail(room?.reason ?? "ROOM_JOIN_FAILED", { message: room?.message ?? null });
      const gone = () => { if (!disposed) return false; void giveBack(room.matchId); return true; };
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
     * The battle has ended on this device. Answers who won: `simulated` ("me", "peer" or null) as fought, unless one of the
     * two walked away. While the friend is gone and the fight was lost, it waits for the friend to come back, or for the time
     * to be up; `state.peerGoneSince` says since when.
     */
    async conclude(simulated) {
      if (!state.verdict) {
        const match = await lastLook();
        if (match && !disposed) heard(match);
      }
      if (!state.verdict && simulated !== "me" && (state.peerGoneSince !== null || claiming) && !disposed)
        await new Promise(resolve => {
          const end = () => { waits.delete(done); clearTimer(limit); resolve(); };
          const done = () => { if (disposed || state.verdict || (state.peerGoneSince === null && !claiming)) end(); };
          // Its own line went down meanwhile: then nobody can say more, and the battle counts as it was fought.
          const limit = setTimer(end, PVP_GONE_MS * 2);
          waits.add(done);
        });
      const call = state.verdict ?? Object.freeze({ winner: simulated, reason: null });
      // The room hears it now, not when the result page is up: a friend who leaves in between finds the battle decided.
      over = true; clearTimer(goneTimer); goneTimer = null;
      if (!disposed) void reportOnce({ winningTeam: teamOf(call.winner), outcome: call.winner === null ? "DRAW" : "SETTLED", reason: call.reason });
      return call;
    },
    /** Walks out of the battle: the friend is told at once and wins. */
    async giveUp() {
      if (!started || over || state.verdict || reportPromise || reportReceipt) return null;
      over = true;
      // The friend may have fought it to the end already (a faster playback): then its word stands, and nobody disagrees.
      const said = told(await lastLook());
      return reportOnce(said ? { winnerId: said.winnerId ?? null, winningTeam: said.winningTeam ?? null, outcome: "FORFEIT", reason: "GIVE_UP" }
        : { winningTeam: teamOf("peer"), outcome: "FORFEIT", reason: "GIVE_UP" });
    },
    /**
     * Report the settled deterministic link-battle outcome once.
     * In the shared link battle, team 0 is always the host and team 1 is always the guest.
     */
    async reportOutcome({ winningTeam = null, reason = null, verdict = null } = {}) {
      over = true;
      return reportOnce({ winningTeam, outcome: verdict ?? (winningTeam === null ? "DRAW" : "SETTLED"), reason: state.verdict?.reason === "PEER_GONE" ? "PEER_GONE" : reason });
    },
    // Final at once, also while the server's first answer is still on its way: the waiting host() or join() then gives that late room back.
    // Not in the last three seconds: the server has started the battle for both, and the friend would fight on alone.
    async cancel() { if (disposed || started || state.phase === "countdown") return; disposed = true; const id = state.matchId; cleanup(); emit({ phase: "cancelled" }); if (id) await giveBack(id); },
    /** Leaving the lobby: a room that never started is given back, so its number and the host's room count are free again. */
    dispose() {
      if (disposed) { listeners.clear(); return; }
      disposed = true; settleWaits();
      if (state.matchId && !started && !["finished", "failed", "cancelled"].includes(state.phase)) void Promise.resolve(adapter.cancelRoom(state.matchId)).catch(() => {});
      cleanup(); listeners.clear();
    }
  });
}
