import { createPageMotion } from "./ui/pageMotion.js";
import { withUiIcon } from "../presentation/uiIconArt.js";
// Online lobbies on the Battle menu (OWNER_APPROVED_ADAPTATION 2026-10-28).
//
//   密碼對戰 → mountRoomLobby:  a 4-digit room carries the existing link-battle
//               invite/reply codes (pvpRoomSession) and hands both sides the
//               prepared link battle the menu already starts with 'LINK_BATTLE'.
//   通訊對戰 → mountQuickMatchLobby: quick match / ladder mirror draws another
//               player's defense team (their password-battle code) and starts
//               the existing PASSWORD_BATTLE with the player's own team code.
//
// Both are DOM sections prepended to the mode panel; the manual code exchange
// below them is unchanged. No battle logic lives here.
//
// 2026-10-29: both lobbies show the same passport identity (one account for
// binding, friends and rooms); the room lobby shows the opponent's Presence,
// copies the room code (which the brag card prints while the room is open)
// and lists friends whose AI defense team can be challenged right here.

//
// UX_POLISH_20261208: a picker key reads "name Lv.N" (the nickname, else the
// species in the display language) and never the save's instance id; the
// passport and connection mode share one short status line under the title.

import { formatTamerCode } from "../contracts/tamerCode.js";
import { onlineText, onlineReasonText } from "../text/onlineText.js";
import { raisingDisplayName } from "../text/zhHant.js";
import { createPvpRoomSession, PVP_GONE_MS } from "../online/pvpRoomSession.js";

function helpers(doc) {
  const el = (tag, className, text) => { const node = doc.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
  const button = (key, extra = "", text = onlineText(key)) => { const b = el("button", `cm-online__button ${extra}`.trim(), text); b.type = "button"; b.dataset.onlineAction = key; return b; };
  return { el, button };
}

/** One account across binding, friends and rooms: the passport and connection mode on one short line. */
function statusBar(doc, service) {
  const { el } = helpers(doc);
  const bar = el("div", "cm-online__statusbar");
  const line = el("span", "cm-online__identity"); line.dataset.passport = "guest";
  const modeTag = el("span", "cm-online__mode");
  bar.append(line, modeTag);
  void service.getIdentitySummary().then(id => {
    const guest = id.isAnonymous !== false;
    line.dataset.passport = guest ? "guest" : "linked"; line.dataset.tamerCode = id.tamerCode ?? "";
    line.textContent = onlineText("lobbyIdentity", { pass: onlineText(guest ? "guestShort" : "linkedShort"), code: formatTamerCode(id.tamerCode) ?? onlineText("unknown") });
    line.title = onlineText(guest ? "guestPass" : "linkedAccount");
    const mode = id.simulated ? "Local" : id.online && !id.error ? "Cloud" : "Offline";
    modeTag.textContent = onlineText(`mode${mode}Short`); modeTag.title = onlineText(`mode${mode}`); modeTag.dataset.mode = id.mode;
  }).catch(() => {});
  return bar;
}

/** A partner as the lobby names it: its nickname, else its species in the display language, then its level. */
export function lobbyMemberLabel(entry) {
  const name = raisingDisplayName({ displayName: entry?.displayName ?? null, speciesId: entry?.speciesId ?? null, source: entry?.source ?? null });
  const level = Number(entry?.level);
  return Number.isInteger(level) && level > 0 ? `${name} Lv.${level}` : name;
}

/** A compact 1–3 partner picker over the battle candidates the app supplies; `preselected` (the last choice) wins over the first three. */
export function teamPicker(doc, candidates, onChange, { preselected = null } = {}) {
  const { el } = helpers(doc);
  const wrap = el("div", "cm-online__team"); const selected = [];
  wrap.append(el("p", "cm-online__label", onlineText("pickTeam")));
  const buttons = candidates.map(entry => {
    const b = el("button", "cm-online__member", lobbyMemberLabel(entry)); b.type = "button"; b.dataset.instanceId = entry.instanceId; b.setAttribute("aria-pressed", "false");
    b.disabled = entry.admission && !entry.admission.ok;
    b.addEventListener("click", () => { const at = selected.indexOf(entry.instanceId); if (at < 0) { if (selected.length >= 3) return; selected.push(entry.instanceId); } else selected.splice(at, 1); paint(); onChange?.([...selected]); });
    wrap.append(b); return b;
  });
  function paint() { for (const b of buttons) { const picked = selected.includes(b.dataset.instanceId); b.setAttribute("aria-pressed", String(picked)); if (!picked && selected.length >= 3) b.disabled = true; else if (!b.dataset.locked) b.disabled = candidates.find(c => c.instanceId === b.dataset.instanceId)?.admission?.ok === false; } }
  // Preselect the first admissible partners so one tap can start.
  // The order is the order on the field, so the last choice comes back as it was made.
  for (const id of preselected ?? []) { const entry = candidates.find(c => c.instanceId === id); if (entry && selected.length < 3 && (!entry.admission || entry.admission.ok)) selected.push(id); }
  if (!selected.length) for (const entry of candidates) { if (selected.length >= 3) break; if (!entry.admission || entry.admission.ok) selected.push(entry.instanceId); }
  paint();
  return { element: wrap, get selected() { return [...selected]; }, lock(value) { for (const b of buttons) { b.dataset.locked = value ? "1" : ""; b.disabled = value || b.disabled; } if (!value) paint(); } };
}

export function mountRoomLobby(panel, { service, game, codeLength = 4, start, onFriendSpar = null, brag = null, doc = globalThis.document, setTimer = globalThis.setTimeout, clearTimer = globalThis.clearTimeout,
  clipboard = globalThis.navigator?.clipboard ?? null } = {}) {
  const { el, button } = helpers(doc);
  const root = el("section", "cm-online cm-online--lobby"); root.dataset.onlinePanel = "room";
  root.append(el("h3", "cm-online__title", onlineText("roomTitle")), statusBar(doc, service), el("p", "cm-online__hint", onlineText("roomHint")));
  const status = el("p", "cm-online__status"); status.setAttribute("role", "status"); status.setAttribute("aria-live", "polite"); status.hidden = true;
  // ROOM_TICKET_20261224: while a room is open its number is the page: digits that flip in one by one, a radar that
  // looks for the friend, and the three-second count. The rows for opening a room stand aside (ui/online.css).
  const codeBox = el("p", "cm-online__roomcode"); codeBox.hidden = true;
  const copyRoom = button("copyRoom", "cm-online__button--ghost"); copyRoom.hidden = true;
  const radar = el("span", "cm-online__radar"); radar.setAttribute("aria-hidden", "true"); radar.append(el("i"), el("i"), el("i"));
  const count = el("strong", "cm-online__count"); count.setAttribute("aria-hidden", "true"); count.hidden = true;
  const codeRow = el("div", "cm-online__coderow"); codeRow.hidden = true; codeRow.append(radar, codeBox, count, copyRoom);
  const rule = el("p", "cm-online__rule", onlineText("roomLeaveRule")); rule.hidden = true;
  const presence = el("p", "cm-online__presence"); presence.hidden = true;
  const onCard = el("p", "cm-online__oncard", onlineText("roomOnCard")); onCard.hidden = true;
  const row = el("div", "cm-online__row");
  const create = button("createRoom", "cm-online__button--primary"), join = button("joinRoom");
  const input = el("input", "cm-online__input cm-online__input--code"); input.inputMode = "numeric"; input.placeholder = onlineText("roomPlaceholder"); input.maxLength = 6; input.setAttribute("aria-label", onlineText("roomPlaceholder"));
  const cancel = button("leaveRoom", "cm-online__button--ghost"); cancel.hidden = true;
  row.append(create, input, join, cancel);
  let picker = null, session = null, countdownTimer = null, handedOff = false;
  const say = (text, tone = "info") => { status.hidden = !text; status.textContent = text ?? ""; status.dataset.tone = tone; };
  // While the host waits, the brag card carries the room code to the friend who will type it in.
  const bragKey = typeof brag?.onOpen === "function" ? el("button", "cm-brag-cta cm-arcade-key", brag.label ?? "") : null;
  if (bragKey) { withUiIcon(bragKey, "camera", doc); bragKey.type = "button"; bragKey.dataset.onlineAction = "brag-card"; bragKey.hidden = true; bragKey.addEventListener("click", () => { brag.onOpen(bragKey); }); }
  root.append(row, codeRow, presence, rule, onCard, ...(bragKey ? [bragKey] : []), status);
  // A friend's saved defense team, played by the AI against the player's own team code.
  if (typeof onFriendSpar === "function") {
    const friendsBox = el("section", "cm-online__friendspar");
    const list = el("ul", "cm-online__list"); list.dataset.list = "friend-defense";
    friendsBox.append(withUiIcon(el("h4", "cm-online__section", onlineText("friendDefenseTitle")), "friends", doc), el("p", "cm-online__hint", onlineText("friendDefenseHint")), list);
    root.append(friendsBox);
    void service.listFriends().then(friends => {
      const ready = friends.filter(friend => friend.status === "accepted" && (friend.hasDefenseTeam || friend.simulated));
      if (!ready.length) { list.replaceChildren(el("li", "cm-online__empty", onlineText("friendDefenseEmpty"))); return; }
      list.replaceChildren(...ready.map(friend => {
        const item = el("li", "cm-online__friend"); item.dataset.userId = friend.userId ?? "";
        const main = el("div", "cm-online__friend-main");
        const name = el("p", "cm-online__friend-name", friend.tamerName || friend.tamerCode); if (friend.simulated) name.append(" ", el("span", "cm-online__tag", onlineText("simulatedTag")));
        main.append(name, el("p", "cm-online__friend-meta", `${friend.tamerCode} · ${onlineText("rank")} ${friend.rankTitle || onlineText("unknown")}`));
        const challenge = button("spar", "cm-online__button--spar");
        withUiIcon(challenge, "battle", doc);
        challenge.addEventListener("click", async () => {
          challenge.disabled = true; say(onlineText("sparStart", { name: friend.tamerName || friend.tamerCode }));
          try {
            const team = await service.getFriendDefenseTeam(friend.userId);
            if (!team?.defenseTeam?.passwordCode) { say(onlineText("sparFailed", { reason: onlineText("noDefense") }), "error"); return; }
            const started = await onFriendSpar({ friend, defense: team.defenseTeam });
            if (started?.ok === false) say(onlineText("sparFailed", { reason: onlineReasonText(started.reason) }), "error");
          } catch (error) { say(onlineText("sparFailed", { reason: onlineReasonText(error?.reason ?? error?.message) }), "error"); } finally { challenge.disabled = false; }
        });
        item.append(main, challenge); return item;
      }));
    }).catch(() => { list.replaceChildren(el("li", "cm-online__empty", onlineText("friendDefenseEmpty"))); });
  }
  panel.prepend(root);
  void Promise.resolve(game.candidates?.()).then(list => { if (Array.isArray(list) && list.length) { picker = teamPicker(doc, list); root.insertBefore(picker.element, row); } });
  copyRoom.addEventListener("click", async () => { try { await clipboard?.writeText?.(codeBox.dataset.roomCode ?? ""); say(onlineText("roomCopied"), "ok"); } catch { say(onlineText("roomCode", { code: codeBox.dataset.roomCode ?? "" })); } });

  // PAGE_MOTION_20261224: the room number lands once, and the friend's arrival is seen.
  const motion = createPageMotion(), seen = { code: null, peer: false, open: false, count: null };
  function moveIn(state) {
    if (state.roomCode && state.roomCode !== seen.code) motion.deal(codeBox.querySelectorAll?.("b") ?? [], { step: 70 });
    // The number is what the friend needs: it comes to the top of the page, whatever was scrolled to before.
    if (!codeRow.hidden && !seen.open) root.scrollIntoView?.({ block: "start", behavior: motion.reduced ? "auto" : "smooth" });
    seen.open = !codeRow.hidden;
    if (state.peerOnline && !seen.peer && !presence.hidden) motion.hop(presence);
    seen.code = state.roomCode ?? null; seen.peer = Boolean(state.peerOnline);
  }

  function paint(state) {
    root.dataset.phase = state.phase;
    create.hidden = join.hidden = input.hidden = !["idle", "failed", "cancelled"].includes(state.phase);
    cancel.hidden = ["idle", "failed", "cancelled", "countdown", "playing"].includes(state.phase);
    const open = ["waiting", "joined", "ready", "countdown"].includes(state.phase);
    codeBox.hidden = !(open && state.roomCode); codeRow.hidden = codeBox.hidden; rule.hidden = !open;
    if (state.roomCode && codeBox.dataset.roomCode !== state.roomCode) {
      codeBox.replaceChildren(...[...state.roomCode].map((digit) => el("b", "", digit))); codeBox.setAttribute("aria-label", onlineText("roomCode", { code: state.roomCode })); codeBox.setAttribute("role", "text");
    }
    codeBox.dataset.roomCode = state.roomCode ?? "";
    root.dataset.open = String(open && Boolean(state.roomCode)); codeRow.dataset.peer = String(Boolean(state.peerOnline)); count.hidden = state.phase !== "countdown";
    copyRoom.hidden = !(open && state.roomCode); onCard.hidden = !(open && state.roomCode && state.role === "host");
    if (bragKey) bragKey.hidden = onCard.hidden;
    presence.hidden = !open || state.peerOnline === null; presence.textContent = onlineText(state.peerOnline ? "presenceOnline" : "presenceWaiting"); presence.dataset.online = String(Boolean(state.peerOnline));
    if (!presence.hidden && !state.peerOnline) withUiIcon(presence, "waiting", doc);
    moveIn(state);
    // While a room is open the brag card can print its code for the friend to type in.
    service.setActiveRoom?.(open && state.role === "host" ? { roomCode: state.roomCode, matchId: state.matchId } : null);
    picker?.lock(!["idle", "failed", "cancelled"].includes(state.phase));
    clearTimer(countdownTimer);
    switch (state.phase) {
      case "creating": say(onlineText("exchanging")); break;
      case "waiting": say(onlineText("waitingGuest")); break;
      case "joined": say(onlineText("guestJoined")); break;
      case "ready": say(onlineText("exchanging")); break;
      case "countdown": {
        const tick = () => { const left = Math.max(0, Math.ceil((state.countdownEndsAt - Date.now()) / 1000)); say(left ? onlineText("countdown", { n: left }) : onlineText("starting"), "ok"); if (left !== seen.count) { seen.count = left; count.textContent = left ? String(left) : ""; if (left) motion.slam(count); } if (left) countdownTimer = setTimer(tick, 250); };
        tick(); break;
      }
      case "playing":
        say(onlineText("starting"), "ok");
        // Hand ownership of the active room session to the battle lifecycle so the real post-battle
        // winner is reported once the deterministic battle settles (never pre-reported before play).
        if (!handedOff) {
          handedOff = true;
          void start(state.prepared, { session, state });
        }
        break;
      // A guest who typed a room number failed to join, not to open a room (2026-12-18 official-site test N01).
      case "failed": say(onlineText(state.role === "guest" ? "joinFailed" : "roomFailed", { reason: onlineReasonText(state.reason) }), "error"); break;
      case "cancelled": say(onlineText("roomCancelled")); break;
      default: say("");
    }
  }
  async function begin(role) {
    const ids = picker?.selected ?? [];
    if (!ids.length) { say(onlineText("ownTeamNeeded"), "error"); return; }
    let adapter = null;
    try { adapter = await service.roomAdapter(); }
    catch (error) { say(onlineText(role === "guest" ? "joinFailed" : "roomFailed", { reason: onlineReasonText(error?.reason ?? error?.message) }), "error"); return; }
    session?.dispose(); handedOff = false;
    session = createPvpRoomSession({ adapter, game, codeLength, setTimer, clearTimer });
    session.subscribe(paint);
    if (role === "host") await session.host({ instanceIds: ids });
    else await session.join({ roomCode: input.value.trim(), instanceIds: ids });
  }
  create.addEventListener("click", () => { void begin("host"); });
  join.addEventListener("click", () => { if (!/^[0-9]{4,6}$/.test(input.value.trim())) { say(onlineReasonText("INVALID"), "error"); return; } void begin("guest"); });
  cancel.addEventListener("click", () => { void session?.cancel(); });
  return Object.freeze({ element: root, get session() { return session; }, dispose() { motion.dispose(); clearTimer(countdownTimer); if (!handedOff) session?.dispose(); service.setActiveRoom?.(null); root.remove(); } });
}

/** Why a room battle was decided by somebody walking away; null when it was fought out. */
export function roomVerdictText(verdict) {
  if (!verdict?.reason) return null;
  return onlineText(verdict.winner === "peer" ? "pvpSelfGone" : verdict.reason === "PEER_LEFT" ? "pvpPeerLeftWin" : "pvpPeerGoneWin");
}

/** A short drop of the line passes unseen; after this the battle stands still and the seconds show. */
export const ROOM_HOLD_AFTER_MS = 2000;
/**
 * ROOM_WATCH_20261224 (Owner: 「對手如果離開應該會停住」): the battle stands still while the friend is away and once somebody
 * walking away has decided it. A page that cannot reach the room itself never gets that word: it plays on after the count.
 */
export function roomHolds(state, now = Date.now()) {
  if (state?.verdict?.reason) return true;
  const away = state?.peerGoneSince == null ? null : now - state.peerGoneSince;
  return away !== null && away >= ROOM_HOLD_AFTER_MS && away < PVP_GONE_MS + 5000;
}

/**
 * The word in the middle of the held battle (Owner: 「把那個提示放在畫面中間就好了」): the friend is away and the seconds left
 * of the 20, or who won by it. Nothing on the screen while both are there.
 */
export function mountRoomWatch(host, session, { doc = globalThis.document, setTimer = globalThis.setTimeout, clearTimer = globalThis.clearTimeout, now = () => Date.now() } = {}) {
  const { el } = helpers(doc), motion = createPageMotion();
  const layer = el("div", "cm-room-watch"), card = el("div", "cm-room-watch__card"), count = el("strong", "cm-room-watch__count"), line = el("span", "cm-room-watch__line");
  layer.hidden = true; layer.setAttribute("role", "status"); count.setAttribute("aria-hidden", "true"); card.append(count, line); layer.append(card); host.append(layer);
  let timer = null, shown = null;
  function paint(state) {
    clearTimer(timer); timer = null;
    const said = roomVerdictText(state.verdict), gone = said ? null : state.peerGoneSince ?? null, held = roomHolds(state, now());
    layer.hidden = !held;
    if (gone !== null) timer = setTimer(() => paint(session.state), 200);
    if (!held) { shown = null; return; }
    const tone = said ? (state.verdict.winner === "me" ? "won" : "lost") : "gone", left = gone === null ? "" : String(Math.max(1, Math.ceil((gone + PVP_GONE_MS - now()) / 1000)));
    layer.dataset.tone = tone; count.hidden = gone === null;
    if (count.textContent !== left) { count.textContent = left; if (shown === tone && left) motion.hop(count); }
    // The line is written once, so a screen reader hears it once; the figure above it counts.
    if (shown !== tone) { shown = tone; line.textContent = said ?? onlineText("pvpPeerGone"); motion.slam(card); }
  }
  const off = session.subscribe(paint);
  return Object.freeze({ element: layer, dispose() { clearTimer(timer); off?.(); motion.dispose(); layer.remove(); } });
}

export function mountQuickMatchLobby(panel, { service, game, start, doc = globalThis.document } = {}) {
  const { el, button } = helpers(doc);
  const root = el("section", "cm-online cm-online--lobby"); root.dataset.onlinePanel = "quick";
  root.append(withUiIcon(el("h3", "cm-online__title", onlineText("quickTitle")), "battle", doc), statusBar(doc, service), el("p", "cm-online__hint", onlineText("quickHint")));
  const status = el("p", "cm-online__status"); status.setAttribute("role", "status"); status.setAttribute("aria-live", "polite"); status.hidden = true;
  const row = el("div", "cm-online__row"); const quick = button("quickMatch", "cm-online__button--primary"), ladder = button("ladder"); row.append(withUiIcon(quick, "battle", doc), withUiIcon(ladder, "trophy", doc));
  const list = el("ul", "cm-online__list"); list.dataset.list = "opponents";
  let picker = null, busy = false;
  const say = (text, tone = "info") => { status.hidden = !text; status.textContent = text ?? ""; status.dataset.tone = tone; };
  root.append(row, status, list);
  panel.prepend(root);
  void Promise.resolve(game.candidates?.()).then(entries => { if (Array.isArray(entries) && entries.length) { picker = teamPicker(doc, entries); root.insertBefore(picker.element, row); } });

  async function search(limit) {
    if (busy) return; busy = true; quick.disabled = ladder.disabled = true; say(onlineText("searching")); list.replaceChildren();
    try {
      const ids = picker?.selected ?? [];
      if (!ids.length) { say(onlineText("ownTeamNeeded"), "error"); return; }
      // The service needs our own team to mirror when it simulates; the real cloud ignores it.
      const own = await game.createPassword(ids);
      if (!own?.ok) { say(onlineText("matchFailed", { reason: onlineReasonText(own?.reason) }), "error"); return; }
      const opponents = await service.ladderOpponents(limit);
      if (!opponents.length) { say(onlineText("noOpponents"), "error"); return; }
      if (limit === 1) { say(onlineText("opponentFound", { name: opponents[0].tamerName || opponents[0].tamerCode }), "ok"); await start([own.password, opponents[0].defenseTeam.passwordCode], opponents[0]); return; }
      say("");
      for (const opponent of opponents) {
        const item = el("li", "cm-online__friend"); item.dataset.userId = opponent.userId ?? "";
        const main = el("div", "cm-online__friend-main");
        const name = el("p", "cm-online__friend-name", opponent.tamerName || opponent.tamerCode); if (opponent.simulated) name.append(" ", el("span", "cm-online__tag", onlineText("simulatedTag")));
        main.append(name, el("p", "cm-online__friend-meta", `${opponent.tamerCode} · ${onlineText("rank")} ${opponent.rankTitle || onlineText("unknown")}`));
        const challenge = button("challenge", "cm-online__button--spar"); challenge.addEventListener("click", () => { void start([own.password, opponent.defenseTeam.passwordCode], opponent); });
        item.append(main, challenge); list.append(item);
      }
      createPageMotion().deal(list.children ?? []);
    } catch (error) { say(onlineText("matchFailed", { reason: onlineReasonText(error?.reason ?? error?.message) }), "error"); }
    finally { busy = false; quick.disabled = ladder.disabled = false; }
  }
  quick.addEventListener("click", () => { void search(1); });
  ladder.addEventListener("click", () => { void search(3); });
  return Object.freeze({ element: root, dispose() { root.remove(); } });
}
