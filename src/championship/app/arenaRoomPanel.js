// The 3v3 room panel (ONLINE_ARENA_3V3_20261217): open a room or type a friend's number, see both teams, get ready.
//
// It draws `link.state` (online/arenaRoomLink.js) and presses its keys; the match itself belongs to dataArenaScreen.js.
// `readPeer(hello)` answers { name, team, problem }: problem is null, "VERSION" or "TEAM".
import { createPageMotion, pageMotionReduced } from "./ui/pageMotion.js";

export function createArenaRoomPanel({ link, t, el, button, signal, myName, myTeam, readPeer, portrait, partnerName, onTeam, onLeave, note = null, clipboard = globalThis.navigator?.clipboard ?? null }) {
  const panel = el("div", "da-panel da-panel--room");
  const status = el("p", "da-room__status"); status.setAttribute("role", "status"); status.setAttribute("aria-live", "polite");

  // Outside a room: open one, or type a number.
  const outside = el("div", "da-room__outside");
  const open = button("da-btn da-btn--primary", t("room.open"), () => enter(() => link.open()), signal);
  open.dataset.autofocus = "1"; open.dataset.room = "open";
  const input = el("input", "da-room__input");
  Object.assign(input, { type: "text", inputMode: "numeric", autocomplete: "off", maxLength: 6, placeholder: "000000" });
  input.dataset.room = "number"; input.setAttribute("aria-label", t("room.number")); input.setAttribute("enterkeyhint", "go");
  const join = button("da-btn", t("room.join"), () => enter(() => link.join(input.value)), signal); join.dataset.room = "join";
  input.addEventListener("input", () => { input.value = input.value.replace(/[０-９]/g, digit => String.fromCharCode(digit.charCodeAt(0) - 0xfee0)).replace(/\D/g, "").slice(0, 6); paint(); }, { signal });
  input.addEventListener("keydown", event => { event.stopPropagation(); if (event.key === "Enter" && !join.disabled) join.click(); }, { signal });
  const typed = el("div", "da-room__typed"); typed.append(input, join);
  outside.append(open, el("p", "da-room__or", t("room.or")), typed);

  // Inside: the number, the two players, ready.
  const inside = el("div", "da-room__inside");
  const number = el("strong", "da-room__code"); number.dataset.room = "code";
  const copy = button("da-btn da-room__copy", t("room.copy"), async () => { try { await clipboard.writeText(link.state.code ?? ""); copy.textContent = t("room.copied"); } catch { /* the number is on the screen */ } }, signal);
  const codeRow = el("div", "da-room__coderow"); codeRow.append(el("span", "da-room__label", t("room.number")), number, copy);
  const card = who => {
    const node = el("div", "da-room__card"); node.dataset.who = who;
    const name = el("strong", "da-room__name"), faces = el("div", "da-room__faces"), mark = el("span", "da-room__mark");
    // ESPORTS_BOOTH_20261224 (Owner: 「數位電競房的感覺」): each side stands in its own lit booth, blue here, red there.
    const booth = el("i", "da-room__booth"), beam = el("i", "da-room__beam"); booth.setAttribute("aria-hidden", "true");
    booth.append(el("i", "da-room__wall"), el("i", "da-room__floor"), beam);
    node.append(booth, name, faces, mark); let shown = null, light = null, lit = null;
    // The beam moves by script: the arena's low quality tier (a phone's default) stops style sheet animations.
    const shine = state => {
      if (lit === state) return; lit = state; light?.cancel(); light = null; node.dataset.booth = state;
      if (pageMotionReduced() || state === "dim" || typeof beam.animate !== "function") return;
      light = beam.animate([{ transform: "translateX(-120%) skewX(-18deg)" }, { transform: "translateX(320%) skewX(-18deg)", offset: state === "wait" ? 1 : .45 }, { transform: "translateX(320%) skewX(-18deg)" }],
        { duration: state === "wait" ? 1700 : 3200, iterations: Infinity, easing: "ease-in-out" });
    };
    return { node, dark: () => light?.cancel(), set({ title, ids, text, ready, away = false }) {
      name.textContent = title; mark.textContent = text; node.dataset.ready = String(ready); shine(away ? "dim" : !ids?.length ? "wait" : ready ? "lit" : "dim");
      const key = ids?.join() ?? "";
      if (key === shown) return; shown = key;
      faces.replaceChildren(...(ids ?? []).map(id => { const face = el("span", "da-room__face"); face.title = partnerName(id); face.append(portrait(id, "da-partner__art", { still: true, snug: true })); return face; }));
    } };
  };
  const mine = card("me"), theirs = card("peer");
  const versus = el("div", "da-room__versus"), sign = el("span", "da-room__vs", "VS"); versus.append(mine.node, sign, theirs.node);
  const ready = button("da-btn da-btn--primary", t("room.ready"), () => { link.ready(!link.state.ready); paint(); }, signal); ready.dataset.room = "ready";
  inside.append(codeRow, versus);

  const actions = el("div", "da-actions");
  const team = button("da-btn", t("room.team"), onTeam, signal); team.dataset.room = "team";
  const leave = button("da-btn da-btn--quiet", t("room.back"), onLeave, signal); leave.dataset.room = "leave";
  actions.append(ready, team, leave);
  panel.append(el("h2", "da-title", t("room.title")), el("p", "da-note", t("room.sub")), outside, inside, status, actions);

  let said = note;
  // PAGE_MOTION_20261224: only news moves -- the number arrives, the friend comes in, a player gets ready.
  const motion = createPageMotion(), seen = { room: false, peer: false, me: false, them: false };
  function moveIn(inRoom, peerHere, me, them) {
    if (inRoom && !seen.room) { motion.slam(number); motion.turn([mine.node]); }
    if (inRoom && peerHere && !seen.peer) { motion.turn([theirs.node]); motion.slam(sign, { delay: 160 }); }
    if (inRoom && me && !seen.me) motion.hop(mine.node);
    if (inRoom && them && !seen.them) motion.hop(theirs.node);
    Object.assign(seen, { room: inRoom, peer: inRoom && peerHere, me: inRoom && me, them: inRoom && them });
  }
  async function enter(run) { said = null; const answer = run(); paint(); if (!(await answer).ok) paint(); }
  function paint() {
    const { phase, code, peer, reason } = link.state, inRoom = phase === "ROOM" || phase === "LOST", busy = phase === "CONNECTING";
    panel.dataset.phase = phase;
    outside.hidden = inRoom || busy; inside.hidden = !inRoom; ready.hidden = !inRoom; team.hidden = !inRoom;
    join.disabled = input.value.length !== 6;
    leave.textContent = t(inRoom ? "room.leave" : "room.back");
    let text = "", tone = "info";
    if (busy) text = t("room.connecting");
    else if (phase === "LOST") { text = t("room.lost"); tone = "warn"; }
    else if (phase === "CLOSED" && reason) { text = t(["NO_ROOM", "ROOM_FULL"].includes(reason) ? `room.err.${reason}` : "room.err.NO_LINE"); tone = "warn"; }
    if (inRoom) {
      const other = peer ? readPeer(peer.hello) : null, usable = Boolean(other?.team) && peer.online;
      number.textContent = code;
      mine.set({ title: myName, ids: myTeam, text: t(link.state.ready ? "room.isReady" : "room.notReady"), ready: link.state.ready });
      theirs.set({ title: other?.name ?? t("room.guest"), ids: other?.team?.ids ?? null, ready: usable && peer.ready, away: Boolean(peer) && !peer.online,
        text: !peer ? t("room.waiting") : !peer.online ? t("room.dark") : !usable ? t("room.choosing") : t(peer.ready ? "room.isReady" : "room.notReady") });
      ready.disabled = phase === "LOST" || !usable;
      ready.textContent = t(link.state.ready ? "room.unready" : "room.ready");
      if (!text && other?.problem) { text = t(`room.err.${other.problem}`); tone = "warn"; }
    }
    text ||= said ?? "";
    status.textContent = text; status.hidden = !text; status.dataset.tone = tone;
    moveIn(inRoom, Boolean(peer), Boolean(link.state.ready), Boolean(peer?.online && peer.ready));
  }
  const off = link.subscribe(({ type }) => { if (type !== "start") paint(); });
  const dispose = () => { off(); mine.dark(); theirs.dark(); motion.dispose(); };
  signal.addEventListener("abort", dispose, { once: true });
  paint();
  return Object.freeze({ element: panel, paint, dispose });
}
