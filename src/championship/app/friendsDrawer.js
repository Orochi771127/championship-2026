import { createPageMotion } from "./ui/pageMotion.js";
import { withUiIcon } from "../presentation/uiIconArt.js";
// 【👥 好友與馴獸師名片】 drawer (OWNER_APPROVED_ADAPTATION 2026-10-28).
//
// One native <dialog>: my tamer code with one-tap copy, add a friend by code,
// incoming requests, and friend cards whose raised arcade 【⚔️ 友誼切磋】 button
// loads the friend's defense team (their password-battle code) into an AI
// password battle through the injected onSpar hook. Nothing here touches the
// save or the battle runtime; it only reads cards from championshipCloudService.
//
// FRIENDS_20261219 (Owner: 「別人加好友會不會正常加好友、加了好友以後可以幹嘛」). Two accounts on the live
// site and an independent review found the gaps closed here: an open drawer never showed an incoming request,
// a failed read looked like an empty list, a failed accept / decline / remove said nothing, one damaged card
// hid the whole list, a friend was removed at one press, a request could not be taken back, and both the
// defense team and the spar took the first three partners without asking.

import { formatTamerCode, normalizeTamerCode } from "../contracts/tamerCode.js";
import { onlineText, onlineReasonText } from "../text/onlineText.js";
import { formatDateTime } from "../text/locale.js";
import { localTamerRankName } from "../text/zhHant.js";
import { lobbyMemberLabel, teamPicker } from "./onlineBattleLobby.js";

export const FRIENDS_DRAWER_OPEN_EVENT = "cm-open-friends-drawer";
/** While the drawer is open and a request of ours waits, the list is read again this often (ms). */
export const FRIENDS_DRAWER_POLL_MS = 5000;
/** The same with nothing of ours waiting: a friend's request or new team still shows up on its own. */
export const FRIENDS_DRAWER_IDLE_POLL_MS = 10000;
/** The second press of 移除 counts within this time; after it the key goes back to its first face. */
export const FRIENDS_REMOVE_CONFIRM_MS = 4000;

// Everything on a card was typed on another player's device: anything that is not plain text reads as missing.
const plainText = value => (typeof value === "string" ? value : "");
/** A friend as the player reads them: the name, else the nine digits. */
export const friendLabel = friend => plainText(friend?.tamerName) || formatTamerCode(friend?.tamerCode) || onlineText("unknown");

// 2026-12-18 official-site test (N03): when two players add each other, the server makes them friends on the
// second request. The second player now reads "已和 … 成為好友！" instead of "request sent", and the first
// player's open drawer reads the list again while its request waits, so it turns into a friend without reopening.
export function createFriendsDrawer({ service, doc = globalThis.document, onSpar = null, onSetDefense = null, teamCandidates = null, onRequests = null, clipboard = globalThis.navigator?.clipboard ?? null,
  setTimer = (fn, ms) => globalThis.setTimeout(fn, ms), clearTimer = id => globalThis.clearTimeout(id) } = {}) {
  if (!service) throw new TypeError("ONLINE_SERVICE_REQUIRED");
  const el = (tag, className, text) => { const node = doc.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
  const button = (key, extra = "", text = onlineText(key)) => { const b = el("button", `cm-online__button ${extra}`.trim(), text); b.type = "button"; b.dataset.onlineAction = key; return b; };
  const dialog = el("dialog", "cm-dialog cm-online-drawer"); dialog.dataset.variant = "friends"; dialog.setAttribute("aria-labelledby", "cm-friends-title");
  const panel = el("div", "cm-dialog__panel cm-online-drawer__panel");
  const title = el("h2", "cm-dialog__title", onlineText("friendsTitle")); title.id = "cm-friends-title";
  withUiIcon(title, "friends", doc);
  const card = el("section", "cm-online__card cm-online__card--mine");
  const codeLabel = el("p", "cm-online__label", onlineText("myCode")); const codeValue = el("strong", "cm-online__code", onlineText("unknown")); codeValue.dataset.selectable = "true";
  const copy = button("copy", "cm-online__button--ghost"); const modeTag = el("span", "cm-online__tag"); modeTag.hidden = true;
  const codeRow = el("div", "cm-online__row"); codeRow.append(codeValue, copy, modeTag);
  const defense = button("setDefense", "cm-online__button--ghost");
  const defenseLine = el("p", "cm-online__hint"); defenseLine.hidden = true;
  card.append(codeLabel, codeRow, defenseLine, defense);
  const add = el("form", "cm-online__form cm-online__form--inline");
  const input = el("input", "cm-online__input"); input.placeholder = onlineText("friendCodePlaceholder"); input.autocomplete = "off"; input.inputMode = "numeric"; input.setAttribute("aria-label", onlineText("friendCodePlaceholder")); input.maxLength = 16;
  const addButton = el("button", "cm-online__button cm-online__button--primary", onlineText("addFriend")); addButton.type = "submit";
  withUiIcon(addButton, "friends", doc);
  add.append(input, addButton);
  const status = el("p", "cm-online__status"); status.setAttribute("role", "status"); status.setAttribute("aria-live", "polite"); status.hidden = true;
  const requestsHead = el("h3", "cm-online__section", onlineText("requests")); const requests = el("ul", "cm-online__list"); requests.dataset.list = "requests"; requestsHead.hidden = requests.hidden = true;
  const friendsHead = el("h3", "cm-online__section", onlineText("friends")); const friends = el("ul", "cm-online__list"); friends.dataset.list = "friends";
  // Choosing partners takes the drawer's whole body for a moment: one question, its answer and a way back.
  const pick = el("section", "cm-online cm-online-drawer__pick"); pick.dataset.onlinePanel = "pick-team"; pick.hidden = true;
  const foot = el("div", "cm-dialog__actions"); const close = el("button", "cm-dialog__action cm-dialog__action--secondary", onlineText("close")); close.type = "button"; close.dataset.action = "close"; foot.append(close);
  panel.append(title, card, add, pick, status, requestsHead, requests, friendsHead, friends, foot);
  dialog.append(panel);
  doc.body.append(dialog);

  // `visit` changes whenever the drawer opens or closes: an answer that arrives for an earlier visit starts nothing.
  let busy = false, opened = false, visit = 0, held = [];
  const say = (text, tone = "info") => { status.hidden = !text; status.textContent = text ?? ""; status.dataset.tone = tone; };
  const fail = reason => say(onlineReasonText(reason), "error");
  // Only the keys this call switched off come back on: a key that was off for its own reason stays off.
  const setBusy = value => {
    busy = value; dialog.dataset.busy = String(value);
    if (value) { held = [...panel.querySelectorAll("button")].filter(b => b !== close && !b.disabled); for (const b of held) b.disabled = true; }
    else { for (const b of held) b.disabled = false; held = []; }
  };

  // ---- choosing partners -------------------------------------------------------
  let lastTeam = { defense: null, spar: null };
  let endPick = null;
  function showPick(open) {
    pick.hidden = !open; dialog.dataset.view = open ? "pick" : "list";
    for (const node of [card, add, friendsHead, friends, foot]) node.hidden = open;
    requestsHead.hidden = requests.hidden = open || requests.children.length === 0;
    if (!open) { title.textContent = onlineText("friendsTitle"); withUiIcon(title, "friends", doc); pick.replaceChildren(); }
  }
  /** Resolves to 1-3 instance ids, or null when the player goes back. Without a candidate list the hook picks for itself (undefined). */
  async function chooseTeam(kind, { heading, confirm }) {
    if (typeof teamCandidates !== "function") return undefined;
    const now = visit, list = await teamCandidates();
    if (now !== visit) return null;
    const ready = (Array.isArray(list) ? list : []).filter(c => !c.admission || c.admission.ok);
    if (!ready.length) { say(onlineText("reasonTEAM_REQUIRED"), "error"); return null; }
    return new Promise(resolve => {
      const picker = teamPicker(doc, ready, ids => { go.disabled = ids.length === 0; }, { preselected: lastTeam[kind] });
      const go = button("pickConfirm", kind === "spar" ? "cm-online__button--spar" : "cm-online__button--primary", confirm), back = button("pickBack", "", onlineText("cancel"));
      const row = el("div", "cm-online__row"); row.append(go, back);
      const finish = ids => { if (!endPick) return; endPick = null; showPick(false); resolve(ids); };
      endPick = () => finish(null);
      go.addEventListener("click", () => { const ids = picker.selected; if (!ids.length) return; lastTeam[kind] = ids; finish(ids); });
      back.addEventListener("click", () => finish(null));
      pick.replaceChildren(picker.element, row); say(""); showPick(true); title.textContent = heading;
      go.focus?.();
    });
  }
  const teamNames = members => members.map(m => lobbyMemberLabel(m)).join(" · ");

  // ---- cards -------------------------------------------------------------------
  let armedKey = null; // the 移除 key asking 確定移除？: a poll does not redraw the list under it
  function removeKey(friend) {
    const key = button("remove", "cm-online__button--ghost"); let timer = null;
    const rest = () => { if (timer !== null) clearTimer(timer); timer = null; if (armedKey === key) armedKey = null; key.dataset.armed = "false"; key.textContent = onlineText("remove"); };
    rest();
    key.addEventListener("click", () => {
      if (busy) return;
      if (key.dataset.armed !== "true") { key.dataset.armed = "true"; armedKey = key; key.textContent = onlineText("removeSure"); timer = setTimer(rest, FRIENDS_REMOVE_CONFIRM_MS); return; }
      rest();
      act(async () => answer(gone(await service.removeFriend(friend.friendshipId)), onlineText("removed", { name: friendLabel(friend) }), "info"));
    });
    return key;
  }
  // Taking away a row the other side already took away is done, not failed; a refusal with a reason is a failure.
  const gone = out => (out?.ok === false && !out.reason ? { ok: true } : out);
  /** 取消邀請. The server removes either kind of row, so one the other player has just accepted is read first and kept. */
  async function takeBack(friend) {
    const row = (await service.listFriends()).find(f => f?.friendshipId === friend.friendshipId);
    if (row?.status === "accepted") { say(onlineText("friendAdded", { code: friendLabel(row) }), "ok"); return; }
    answer(gone(await service.removeFriend(friend.friendshipId)), onlineText("withdrawn"), "info");
  }
  /** One reply of the server on the status line. */
  function answer(out, text, tone = "ok") {
    if (out?.ok === false) { fail(out.reason ?? "REQUEST_NOT_FOUND"); return false; }
    say(text, tone); return true;
  }
  async function startSpar(friend) {
    const now = visit, name = friendLabel(friend), away = () => now !== visit;
    say(onlineText("sparStart", { name }));
    const team = await service.getFriendDefenseTeam(friend.userId);
    if (away()) return;
    if (!team?.defenseTeam?.passwordCode) { say(onlineText("sparFailed", { reason: onlineText("noDefense") }), "error"); return; }
    const instanceIds = await chooseTeam("spar", { heading: `${onlineText("spar")} · ${name}`, confirm: onlineText("challenge") });
    if (instanceIds === null || away()) return;
    say(onlineText("sparStart", { name }));
    const started = await onSpar?.({ friend, defense: team.defenseTeam, instanceIds, isCancelled: away });
    if (away()) return;
    if (started?.ok === false) say(onlineText("sparFailed", { reason: onlineReasonText(started.reason) }), "error"); else closeDrawer();
  }
  function friendCard(friend) {
    const item = el("li", "cm-online__friend"); item.dataset.friendshipId = friend.friendshipId ?? ""; item.dataset.userId = friend.userId ?? "";
    const main = el("div", "cm-online__friend-main"), name = friendLabel(friend), code = formatTamerCode(friend.tamerCode) ?? onlineText("unknown");
    const nameLine = el("p", "cm-online__friend-name", name); if (friend.simulated) { const tag = el("span", "cm-online__tag", onlineText("simulatedTag")); nameLine.append(" ", tag); }
    const ace = plainText(friend.acePartner?.name);
    const meta = el("p", "cm-online__friend-meta", `${code} · ${onlineText("rank")} ${localTamerRankName(plainText(friend.rankTitle)) || onlineText("unknown")}${ace ? ` · ${onlineText("ace")} ${ace}` : ""}`);
    main.append(nameLine, meta);
    const seen = friend.lastSeenAt ? formatDateTime(friend.lastSeenAt) : "";
    if (seen) main.append(el("p", "cm-online__friend-seen", onlineText("lastSeen", { at: seen })));
    const side = el("div", "cm-online__friend-side");
    if (friend.status === "pending" && friend.direction === "incoming") {
      const accept = button("accept", "cm-online__button--primary"), decline = button("decline", "cm-online__button--ghost");
      accept.addEventListener("click", () => act(async () => answer(await service.respondFriendRequest(friend.friendshipId, true), onlineText("friendAdded", { code: name }))));
      decline.addEventListener("click", () => act(async () => answer(await service.respondFriendRequest(friend.friendshipId, false), onlineText("declined", { name }), "info")));
      side.append(accept, decline);
    } else if (friend.status === "pending") {
      const withdraw = button("withdraw", "cm-online__button--ghost");
      withdraw.addEventListener("click", () => act(() => takeBack(friend)));
      side.append(withUiIcon(el("span", "cm-online__pending", onlineText("pending")), "waiting", doc), withdraw);
    } else {
      if (friend.hasDefenseTeam || friend.simulated) {
        const spar = button("spar", "cm-online__button--spar"); spar.addEventListener("click", () => act(() => startSpar(friend))); side.append(withUiIcon(spar, "battle", doc));
      } else main.append(el("p", "cm-online__friend-note", onlineText("noDefense")));
      side.append(removeKey(friend));
    }
    item.append(main, side);
    return item;
  }
  /** A card that cannot be drawn never takes the others with it: it keeps its code and its keys. */
  function safeCard(friend) {
    try { return friendCard(friend); }
    catch (error) {
      console.warn(`FRIEND_CARD: ${error?.message ?? error}`);
      return friendCard({ friendshipId: friend?.friendshipId, userId: friend?.userId, tamerCode: plainText(friend?.tamerCode), status: friend?.status, direction: friend?.direction, hasDefenseTeam: friend?.hasDefenseTeam === true });
    }
  }

  // ---- reading the list ----------------------------------------------------------
  async function act(task) {
    if (busy) return; setBusy(true); say(""); readFailed = false;
    const now = visit; let done = false;
    try { await task(); done = true; if (now === visit) await refresh(); } catch (error) { if (now === visit) { fail(error?.reason ?? error?.message); readFailed = done; } } finally { setBusy(false); if (opened) schedule(); }
  }
  // friendshipId -> "status:direction" as last shown, and the list's shape, so a poll redraws only when something changed.
  // `reads` numbers the list reads: an answer that a later read has overtaken is dropped. `readFailed`: the status line is about a read, so the next good read takes it away.
  const motion = createPageMotion();
  let shown = null, shape = "", owner = null, pollTimer = null, reads = 0, readFailed = false;
  const stopPoll = () => { if (pollTimer !== null) clearTimer(pollTimer); pollTimer = null; };
  const oursWaits = () => [...(shown?.values() ?? [])].includes("pending:outgoing");
  function schedule(ms = oursWaits() ? FRIENDS_DRAWER_POLL_MS : FRIENDS_DRAWER_IDLE_POLL_MS) { stopPoll(); if (opened) pollTimer = setTimer(poll, ms); }
  function clearLists() { shown = null; shape = ""; requests.replaceChildren(); friends.replaceChildren(); requestsHead.hidden = requests.hidden = true; }
  async function refresh({ quiet = false } = {}) {
    const now = visit, identity = await service.getIdentitySummary();
    if (now !== visit) return;
    codeValue.textContent = formatTamerCode(identity.tamerCode) ?? onlineText("unknown"); dialog.dataset.tamerCode = identity.tamerCode ?? "";
    modeTag.hidden = !identity.simulated; modeTag.textContent = onlineText("simulatedTag");
    defense.textContent = onlineText(identity.hasDefenseTeam ? "changeDefense" : "setDefense");
    // The cards on screen belong to one account; another one's (or a signed-out page's) are taken down first.
    if ((identity.tamerCode ?? null) !== owner || identity.error === "SIGNED_OUT") { clearLists(); defenseLine.hidden = true; owner = identity.tamerCode ?? null; }
    const mine = ++reads, list = (await service.listFriends()).filter(f => f && typeof f === "object");
    if (now !== visit || mine !== reads) return;
    if (readFailed) { readFailed = false; say(""); }
    const before = shown, next = new Map(list.map(f => [f.friendshipId, `${f.status}:${f.direction}`]));
    const pending = list.filter(f => f.status === "pending"), accepted = list.filter(f => f.status === "accepted"), incoming = pending.filter(f => f.direction === "incoming");
    const joined = accepted.find(f => before?.get(f.friendshipId)?.startsWith("pending:")), asked = before ? incoming.find(f => !before.has(f.friendshipId)) : null;
    const goneUnanswered = before ? [...before].some(([id, was]) => was === "pending:outgoing" && !next.has(id)) : false;
    const nextShape = JSON.stringify(list.map(f => [f.friendshipId, f.status, f.direction, f.tamerName, f.tamerCode, f.rankTitle, f.hasDefenseTeam, f.acePartner, f.lastSeenAt ? formatDateTime(f.lastSeenAt) : null]));
    const hold = quiet && armedKey !== null;
    if (!hold && (!quiet || nextShape !== shape)) {
      requests.replaceChildren(...pending.map(safeCard)); requestsHead.hidden = requests.hidden = pending.length === 0 || !pick.hidden;
      friends.replaceChildren(...(accepted.length ? accepted.map(safeCard) : [el("li", "cm-online__empty", onlineText("noFriends"))]));
    }
    // PAGE_MOTION_20261224: the cards are thrown in on the first look; later only the card with news jumps.
    const cards = [...(requests.children ?? []), ...(friends.children ?? [])];
    if (!before) motion.deal(cards);
    else { const news = joined ?? asked, at = news ? cards.find(card => card.dataset?.userId === (news.userId ?? "")) : null; if (at && news.userId) motion.hop(at); }
    shown = next; if (!hold) shape = nextShape;
    if (quiet) {
      if (joined) say(onlineText("friendAdded", { code: friendLabel(joined) }), "ok");
      else if (asked) say(onlineText("requestArrived", { name: friendLabel(asked) }), "ok");
      else if (goneUnanswered) say("");
    }
    try { onRequests?.(incoming); } catch { /* the badge outside is only a hint */ }
  }
  // A quiet read: no busy keys, no redraw unless the list changed, errors kept off the status line.
  function poll() {
    pollTimer = null;
    if (!opened) return;
    if (busy || doc.hidden) { schedule(); return; }
    void refresh({ quiet: true }).catch(() => {}).then(() => { if (opened && pollTimer === null) schedule(); });
  }
  add.addEventListener("submit", event => { event.preventDefault(); if (!input.value.trim()) return; const code = normalizeTamerCode(input.value); if (!code) { fail("INVALID"); return; } act(async () => {
    const out = await service.addFriend(code);
    // The other player had already asked: the server made us friends on this request.
    const sent = out?.status === "accepted" ? "friendAdded" : "requestSent";
    say(out?.ok ? onlineText(sent, { code: formatTamerCode(code) }) : onlineText("requestFailed", { reason: onlineReasonText(out?.reason) }), out?.ok ? "ok" : "error");
    if (out?.ok) input.value = "";
  }); });
  copy.addEventListener("click", async () => {
    let copied = false;
    try { if (typeof clipboard?.writeText === "function" && owner) { await clipboard.writeText(codeValue.textContent); copied = true; } } catch { /* clipboard blocked */ }
    say(onlineText(copied ? "copied" : "copyByHand"), copied ? "ok" : "info");
  });
  defense.addEventListener("click", () => act(async () => {
    const ids = await chooseTeam("defense", { heading: onlineText("setDefense"), confirm: onlineText("confirmDefense") });
    if (ids === null) return;
    const out = await onSetDefense?.(ids);
    if (!out?.ok) { fail(out?.reason); return; }
    say(onlineText("defenseSet"), "ok");
    if (Array.isArray(out.members) && out.members.length) { defenseLine.textContent = onlineText("defenseMembers", { names: teamNames(out.members) }); defenseLine.hidden = false; }
  }));
  close.addEventListener("click", () => leave());
  dialog.addEventListener("cancel", event => { event.preventDefault(); leave(); });
  dialog.addEventListener("click", event => { if (event.target === dialog) leave(); });
  /** Back out one step: from choosing partners to the list, from the list out of the drawer. */
  function leave() { if (endPick) endPick(); else closeDrawer(); }
  // No history entry of its own: the app's session history guard owns back/popstate,
  // and a drawer that popped its own entry would step the screen stack back as well.
  function openDrawer() {
    if (opened) return; opened = true; visit++; say(""); showPick(false);
    if (typeof dialog.showModal === "function") dialog.showModal(); else dialog.setAttribute("open", "");
    // A press from the last visit may still be on its way: read as soon as it lets go.
    if (busy) schedule(400); else void act(async () => {});
  }
  function closeDrawer() {
    if (!opened) return; opened = false; visit++; stopPoll(); endPick?.();
    try { if (dialog.open) dialog.close(); } catch { /* closed */ }
  }
  /** The account changed or signed out: nothing of the old one stays on the page. */
  function forget() { reads++; clearLists(); owner = null; lastTeam = { defense: null, spar: null }; defenseLine.hidden = true; codeValue.textContent = onlineText("unknown"); }
  doc.addEventListener(FRIENDS_DRAWER_OPEN_EVENT, openDrawer);

  return Object.freeze({ element: dialog, open: openDrawer, close: closeDrawer, refresh, forget, get isOpen() { return opened; }, dispose() { doc.removeEventListener(FRIENDS_DRAWER_OPEN_EVENT, openDrawer); closeDrawer(); dialog.remove(); } });
}

/** The first look after the ranch opens waits this long, so it never competes with the screen being drawn (ms). */
export const FRIEND_REQUEST_FIRST_LOOK_MS = 6000;
/** Two looks at the waiting requests are at least this far apart (ms); a visible page looks again this often. */
export const FRIEND_REQUEST_LOOK_MS = 180000;

/**
 * Tells the player about friend requests while the drawer is closed (FRIENDS_20261219): nothing outside it did.
 * It only reads for a device that already has an online identity (service.pendingFriendRequests answers null
 * otherwise), so looking never creates an account. `onChange(count)` paints the mark; `onNew(list)` is called
 * once for requests not seen on this page before.
 */
export function createFriendRequestWatch({ service, onChange = null, onNew = null, isQuiet = () => false, isHidden = () => globalThis.document?.hidden === true, now = () => Date.now(),
  setTimer = (fn, ms) => globalThis.setTimeout(fn, ms), clearTimer = id => globalThis.clearTimeout(id) } = {}) {
  if (typeof service?.pendingFriendRequests !== "function") throw new TypeError("ONLINE_SERVICE_REQUIRED");
  // `version` moves whenever something newer than a look on its way is known: that look's answer is dropped.
  const seen = new Set(); let count = 0, lastLook = -Infinity, reading = false, timer = null, dueAt = Infinity, stopped = false, version = 0;
  const paint = list => { if (list.length !== count) { count = list.length; onChange?.(count); } };
  const fresh = list => { const out = list.filter(f => !seen.has(f.friendshipId)); for (const f of out) seen.add(f.friendshipId); return out; };
  function plan(ms) { if (timer !== null) clearTimer(timer); timer = null; dueAt = now() + ms; if (!stopped) timer = setTimer(() => { timer = null; void look(); }, ms); }
  async function look() {
    if (stopped || reading) return count;
    const wait = lastLook + FRIEND_REQUEST_LOOK_MS - now();
    if (wait > 0) { if (timer === null) plan(wait); return count; }
    if (isHidden() || isQuiet()) { plan(FRIEND_REQUEST_LOOK_MS); return count; }
    reading = true; lastLook = now(); const mine = ++version;
    try {
      const list = await service.pendingFriendRequests() ?? [];
      if (mine !== version) return count;
      paint(list);
      // A battle that started meanwhile is not interrupted: the mark is enough, and the line waits for the next look.
      if (!isQuiet()) { const arrived = fresh(list); if (arrived.length) onNew?.(arrived); }
    } catch { /* offline: the next look tries again */ }
    finally { reading = false; plan(FRIEND_REQUEST_LOOK_MS); }
    return count;
  }
  return Object.freeze({
    get count() { return count; },
    /** The ranch is on screen: look soon, then every few minutes. */
    start() {
      if (stopped || reading) return;
      const ms = Math.max(FRIEND_REQUEST_FIRST_LOOK_MS, lastLook + FRIEND_REQUEST_LOOK_MS - now());
      if (timer === null || now() + ms < dueAt) plan(ms);
    },
    look,
    /** The open drawer read the list itself. */
    adopt(incoming) { version++; lastLook = now(); fresh(incoming); paint(incoming); },
    /** Another account, or none: its requests are not this one's. */
    reset() { version++; seen.clear(); lastLook = -Infinity; paint([]); },
    stop() { stopped = true; if (timer !== null) clearTimer(timer); timer = null; }
  });
}
