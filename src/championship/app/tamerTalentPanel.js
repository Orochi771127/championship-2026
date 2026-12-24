// The tamer talent tree (OWNER_APPROVED_ADAPTATION 2026-11-17, TAMER_TALENTS_20261117), drawn as a tree
// (TALENT_TREE_20261118, Owner 2026-11-18: 「樹狀圖…有圖片人家點一下會發亮這樣，然後按著才會顯示那個天賦的功能作用」
// and 「太多字了太複雜了…直覺的系統」).
//
// JOURNEY_MAIN_LINE_TAMER_ENDGAME_20261208 (Owner 2026-12-08, 「能不能把天賦跟關卡路線做成類似這樣」): the four
// lines are one web. The partner stands at the root at the bottom; the four lines fan up from it (hunter, breeder,
// commander, trader), each climbing tier 1, 2, 3 through its point gates to its two keystones at the tip, joined by
// links that run gold as points go in. The web is dragged, pinched, wheeled or zoomed with two keys; a line tab glides
// the web to its branch. Only the layout is new: the rules, the frame and the two intents are the same as before.
//
// Three layers, nothing more on the first than a player can read at a glance:
//   glance   the tamer's level badge and gauge, point orbs, four line emblems, and the web of icons with rank pips.
//            No sentence and no number but the level, the points and the gate counts.
//   tap      a node that can be learned lights up (one rank). A node that cannot says why in the reading bar.
//   hold     press and hold (or hover, or keyboard focus) shows the node's name and what it does in the reading bar.
//
// DOM only; it reads one frame from the application and sends two intents (learn, respec). A node whose effect is
// not wired yet is drawn hatched and never takes a point.

import { talentText, talentEffectText, talentKeystoneText } from "../text/tamerTalentText.js";
import { skillCardText } from "../text/skillCardText.js";
import { tamerShownLevel } from "../contracts/productTamerTalents.js";
import { tamerRankName } from "../text/zhHant.js";
import { tamerEmblem, tamerLevelBadge } from "../presentation/tamerEmblemArt.js";
import { talentIcon } from "../presentation/talentIconArt.js";
import { createActionPortrait } from "../presentation/juicy/actionPortrait.js";
import { requestArcadeFx } from "./ui/arcadeFx.js";

/** How long a press must last before it reads instead of learns. */
export const TALENT_HOLD_MS = 320;
/** The web's own size (CSS pixels at zoom 1), the four branch columns, and the rows from the root up. */
export const TALENT_BOARD = Object.freeze({
  width: 1220, height: 780, gap: 92, node: 68, keystoneSpread: 52, fan: 16,
  columns: Object.freeze({ hunter: 140, breeder: 430, commander: 720, trader: 1040 }),
  rows: Object.freeze({ root: 716, hub: 626, tier1: 540, gate1: 462, tier2: 384, gate2: 306, tier3: 228, gate3: 150, keystone: 76 })
});
export const TALENT_ZOOM_MIN = 0.6;
export const TALENT_ZOOM_MAX = 1.6;
const DRAG_START_PX = 8;
// The SVG namespace comes from the document's own parser, so runtime code carries no URL literal.
function svgNamespace(doc) {
  try { const probe = doc.createElement("div"); probe.innerHTML = "<svg></svg>"; return probe.firstChild?.namespaceURI ?? null; }
  catch { return null; }
}

function el(doc, tag, className, text) {
  const node = doc.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}
const number = (value) => Number(value).toLocaleString("en-US");
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

/** What a node is, at a glance: `soon` not wired, `max`, `lit` learned, `ready` learnable, `locked` otherwise. */
export function talentNodeState(node) {
  if (!node.open) return "soon";
  if (node.rank >= node.max) return "max";
  if (!node.refusal) return node.rank > 0 ? "lit-ready" : "ready";
  return node.rank > 0 ? "lit" : "locked";
}

/**
 * Where everything on the web sits: the root, a hub per line, every node and keystone, the point gates and the links
 * between them. Pure: lines in ({line, nodes: [{id, tier, gate?}], keystones: [{id}], keystoneGate?}), points out.
 */
export function talentBoardLayout(lines) {
  const B = TALENT_BOARD;
  const layout = { width: B.width, height: B.height, root: { x: B.width / 2, y: B.rows.root }, hubs: {}, nodes: {}, gates: [], links: [] };
  for (const [index, entry] of (lines ?? []).entries()) {
    const line = entry.line, x = B.columns[line] ?? 150 + index * 270;
    layout.hubs[line] = { x, y: B.rows.hub };
    layout.links.push({ from: "root", to: `hub:${line}`, line });
    let below = [`hub:${line}`];
    const climb = (ids, row, gateRow, need, spread, fan) => {
      if (gateRow) {
        const gate = { id: `gate:${line}:${row}`, line, need, x, y: B.rows[gateRow] };
        layout.gates.push(gate);
        for (const from of below) layout.links.push({ from, to: gate.id, line });
        below = [gate.id];
      }
      for (const [i, id] of ids.entries()) {
        const offset = i - (ids.length - 1) / 2;
        layout.nodes[id] = { x: Math.round(x + offset * spread), y: Math.round(B.rows[row] + Math.abs(offset) * fan), line };
        for (const from of below) layout.links.push({ from, to: id, line });
      }
      below = ids;
    };
    for (const tier of [1, 2, 3]) {
      const nodes = (entry.nodes ?? []).filter((node) => node.tier === tier);
      if (!nodes.length) continue;
      climb(nodes.map((node) => node.id), `tier${tier}`, tier > 1 ? `gate${tier - 1}` : null, nodes[0].gate ?? 0, B.gap, B.fan);
    }
    const keys = (entry.keystones ?? []).map((key) => key.id);
    if (keys.length) climb(keys, "keystone", "gate3", entry.keystoneGate ?? 22, B.keystoneSpread * 2, 0);
  }
  return layout;
}

/**
 * @param {object} options
 * @param {() => object|null} options.frame  app.getTamerTalentFrame
 * @param {(id: string) => {ok: boolean, reason?: string}} options.learn
 * @param {() => {ok: boolean, reason?: string, cost?: number}} options.respec
 * @param {() => ({species: number|string}|null)} [options.partner]  the partner who stands at the root
 * @param {Document} [options.doc]
 */
export function createTamerTalentPanel({ frame, learn, respec, partner = null, doc = globalThis.document } = {}) {
  const root = el(doc, "section", "cm-talents");
  root.dataset.layout = "web";
  root.setAttribute("aria-label", talentText("title"));
  let message = "", confirming = false, selectedLine = null, justLit = null, gotCard = null, gotAt = null, reading = null, holdTimer = null, held = false;
  const setTimer = (run, ms) => globalThis.setTimeout?.(run, ms) ?? null;
  const clearTimer = (id) => { if (id !== null) globalThis.clearTimeout?.(id); };

  // ---- the board: one viewport that keeps its pan and zoom across renders ----
  const board = el(doc, "div", "cm-talents__board");
  board.setAttribute("role", "group");
  board.setAttribute("aria-label", talentText("board"));
  const web = el(doc, "div", "cm-talents__web");
  web.style.width = `${TALENT_BOARD.width}px`;
  web.style.height = `${TALENT_BOARD.height}px`;
  const zoom = el(doc, "div", "cm-talents__zoom");
  const view = { scale: 1, x: 0, y: 0, fitted: false };
  let layout = talentBoardLayout([]), dragged = false, portrait = null, portraitSpecies = null;
  const viewport = () => ({ w: board.clientWidth || 0, h: board.clientHeight || 0 });
  const zoomKey = (dir) => {
    const key = el(doc, "button", "cm-talents__zoom-key", dir === "in" ? "+" : "−");
    key.type = "button";
    key.dataset.talentZoom = dir;
    key.setAttribute("aria-label", talentText(`zoom.${dir}`));
    key.addEventListener("click", () => { const size = viewport(); zoomAt(size.w / 2, size.h / 2, dir === "in" ? 1.25 : 0.8, true); });
    return key;
  };
  zoom.append(zoomKey("in"), zoomKey("out"));
  board.append(web, zoom);

  function apply(glide = false) {
    const { w, h } = viewport();
    if (w > 0 && h > 0) {
      const cw = TALENT_BOARD.width * view.scale, ch = TALENT_BOARD.height * view.scale, pad = 24;
      view.x = cw <= w ? (w - cw) / 2 : clamp(view.x, w - cw - pad, pad);
      view.y = ch <= h ? (h - ch) / 2 : clamp(view.y, h - ch - pad, pad);
    }
    web.dataset.glide = String(glide);
    web.style.transform = `translate(${Math.round(view.x)}px, ${Math.round(view.y)}px) scale(${view.scale.toFixed(3)})`;
    board.dataset.zoom = view.scale <= zoomFloor() + 0.001 ? "min" : view.scale >= TALENT_ZOOM_MAX - 0.001 ? "max" : "mid";
  }
  /** How far out the web zooms: 0.6, or less on a board too small to show the whole web at 0.6 (a phone). */
  function zoomFloor() {
    const { w, h } = viewport();
    if (!w || !h) return TALENT_ZOOM_MIN;
    return Math.min(TALENT_ZOOM_MIN, Math.min(w / (TALENT_BOARD.width + 48), h / (TALENT_BOARD.height + 48)));
  }
  function zoomAt(px, py, factor, glide = false) {
    const next = clamp(view.scale * factor, zoomFloor(), TALENT_ZOOM_MAX);
    const cx = (px - view.x) / view.scale, cy = (py - view.y) / view.scale;
    view.scale = next; view.x = px - cx * next; view.y = py - cy * next;
    apply(glide);
  }
  /** Glide the web to a line's branch (or, with no line, to the root and its partner), resting on the board's bottom. */
  function focusLine(line, glide = false) {
    const { w, h } = viewport(), hub = line ? layout.hubs[line] : null;
    if (!w || !h) return;
    if (!view.fitted) { view.scale = clamp(h / TALENT_BOARD.height, 0.72, 1); view.fitted = true; }
    view.x = w / 2 - (hub?.x ?? layout.root.x) * view.scale;
    view.y = h - (TALENT_BOARD.height + 16) * view.scale; // a little room under the partner at the root
    apply(glide);
  }
  // The first view: the partner at the root, bottom centre; a line key then glides to that line's branch.
  const resizer = typeof globalThis.ResizeObserver === "function"
    ? new globalThis.ResizeObserver(() => { if (!view.fitted) focusLine(null); else apply(); }) : null;
  resizer?.observe?.(board);
  const fitLater = resizer ? null : setTimer(() => { if (!view.fitted) focusLine(null); }, 60);

  // A drag pans, two fingers pinch, the wheel zooms. Only the board takes these (touch-action: none in its CSS), so
  // the page itself never zooms or slides under a finger.
  const pointers = new Map();
  let gesture = null;
  const cancelHold = () => { clearTimer(holdTimer); holdTimer = null; };
  const local = (event) => { const box = board.getBoundingClientRect?.() ?? { left: 0, top: 0 }; return { x: event.clientX - box.left, y: event.clientY - box.top }; };
  board.addEventListener("pointerdown", (event) => {
    pointers.set(event.pointerId, local(event));
    if (pointers.size === 1) { dragged = false; gesture = { kind: "pan", start: local(event), x: view.x, y: view.y, moved: false }; }
    else if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      gesture = { kind: "pinch", dist: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)), scale: view.scale, mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, x: view.x, y: view.y };
      dragged = true; cancelHold();
    }
  });
  board.addEventListener("pointermove", (event) => {
    if (!pointers.has(event.pointerId) || !gesture) return;
    const at = local(event);
    pointers.set(event.pointerId, at);
    if (gesture.kind === "pan") {
      const dx = at.x - gesture.start.x, dy = at.y - gesture.start.y;
      if (!gesture.moved && Math.hypot(dx, dy) < DRAG_START_PX) return;
      if (!gesture.moved) { gesture.moved = true; dragged = true; cancelHold(); try { board.setPointerCapture?.(event.pointerId); } catch { /* the pointer is gone */ } }
      view.x = gesture.x + dx; view.y = gesture.y + dy; apply();
    } else if (pointers.size >= 2) {
      const [a, b] = [...pointers.values()];
      const next = clamp(gesture.scale * Math.hypot(a.x - b.x, a.y - b.y) / gesture.dist, zoomFloor(), TALENT_ZOOM_MAX);
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      const cx = (gesture.mid.x - gesture.x) / gesture.scale, cy = (gesture.mid.y - gesture.y) / gesture.scale;
      view.scale = next; view.x = mid.x - cx * next; view.y = mid.y - cy * next; apply();
    }
  });
  const lift = (event) => {
    pointers.delete(event.pointerId);
    if (pointers.size === 1) { const [rest] = [...pointers.values()]; gesture = { kind: "pan", start: rest, x: view.x, y: view.y, moved: true }; }
    else if (pointers.size === 0) { gesture = null; if (dragged) setTimer(() => { dragged = false; }, 0); }
  };
  for (const type of ["pointerup", "pointercancel"]) board.addEventListener(type, lift);
  board.addEventListener("wheel", (event) => {
    event.preventDefault?.();
    const at = local(event);
    zoomAt(at.x, at.y, Math.exp(-clamp(event.deltaY, -120, 120) * 0.0018));
  }, { passive: false });

  /** The one line of words a node gets, and only when asked: its name, what it does now and at the next rank. */
  function describe(node) {
    const name = talentText(node.id);
    if (!node.open) return { name, effect: talentText("TALENT_NOT_OPEN"), note: "" };
    const note = node.refusal && node.refusal !== "TALENT_MAX" ? talentText(node.refusal) : "";
    if (node.keystone) return { name, effect: talentKeystoneText(node.id), note };
    // What it gives at the rank it has (one rank's worth before it is learned); the pips say how far it can go.
    return { name, effect: talentEffectText(node, Math.max(1, node.rank)), note };
  }

  /** After a point opens a gate: the links into the nodes it opened run gold, and those nodes ring once. */
  function showNewRoutes(previousLine) {
    if (!web.querySelectorAll || !previousLine) return;
    const locked = new Set([...previousLine.nodes, ...previousLine.keystones]
      .filter((node) => node.refusal === "TALENT_TIER_LOCKED").map((node) => node.id));
    let index = 0;
    for (const key of web.querySelectorAll(".cm-talents__node")) {
      if (!locked.has(key.dataset.learn) || key.dataset.state !== "ready") continue;
      key.dataset.unlocked = "now"; key.style.setProperty("--star-delay", `${400 + index * 85}ms`); index += 1;
      for (const path of web.querySelectorAll(".cm-talents__links path")) if (path.getAttribute("data-to") === key.dataset.learn) path.setAttribute("data-flow", "now");
    }
  }

  function render() {
    const now = frame?.();
    clearTimer(holdTimer); holdTimer = null; held = false;
    root.replaceChildren();
    if (!now) { root.hidden = true; return; }
    root.hidden = false;
    if (!now.lines.some((line) => line.line === selectedLine)) selectedLine = now.lines[0]?.line ?? null;

    // ---- glance: who the tamer is and what there is to spend ----
    const head = el(doc, "header", "cm-talents__head");
    // NUMBERS_RESTRAINT_20261213: one tamer level; past Lv.50 the overdrive levels count on (Lv.51..70).
    const shownLevel = tamerShownLevel(now.level, now.overdrive?.level ?? 0);
    const badge = tamerLevelBadge({ level: shownLevel, size: 48, doc });
    badge.setAttribute("aria-label", talentText("level", { level: shownLevel }));
    const gauge = el(doc, "span", "cm-talents__bar");
    gauge.style.setProperty("--fill", String(now.next > 0 ? Math.max(0, Math.min(1, now.exp / now.next)) : 1));
    gauge.setAttribute("aria-label", now.next > 0 ? talentText("exp", { exp: number(now.exp), next: number(now.next) }) : talentText("exp.max"));
    const points = el(doc, "span", "cm-talents__points");
    points.dataset.free = String(now.free);
    points.setAttribute("aria-label", talentText("points", { free: now.free, points: now.points }));
    points.append(el(doc, "i", "cm-talents__orb"), el(doc, "b", "", String(now.free)));
    head.append(badge, gauge, points);
    // R1b: the next tamer level that opens a shop and gate rank.
    if (now.unlock?.nextLevel) {
      const unlock = el(doc, "span", "cm-talents__unlock");
      unlock.dataset.nextLevel = String(now.unlock.nextLevel);
      unlock.setAttribute("aria-label", talentText("unlock", { level: now.unlock.nextLevel, rank: tamerRankName(now.unlock.nextRank) }));
      const lockArt = tamerEmblem("lock-level", { size: 16, doc });
      if (lockArt) unlock.prepend(lockArt);
      unlock.append(el(doc, "b", "", `Lv.${now.unlock.nextLevel}`));
      head.append(unlock);
    }
    root.append(head);

    // ---- four line keys: each glides the web to its branch ----
    const tabs = el(doc, "nav", "cm-talents__tabs");
    for (const line of now.lines) {
      const tab = el(doc, "button", "cm-talents__tab");
      tab.type = "button";
      tab.dataset.line = line.line;
      tab.setAttribute("aria-pressed", String(line.line === selectedLine));
      tab.setAttribute("aria-label", `${talentText(`line.${line.line}`)} ${talentText("line.spent", { spent: line.spent })}`);
      tab.append(talentIcon(`line-${line.line}`, { size: 36, doc }), el(doc, "span", "cm-talents__tab-name", talentText(`line.${line.line}`)));
      if (line.spent > 0) tab.append(el(doc, "b", "cm-talents__tab-spent", String(line.spent)));
      tab.addEventListener("click", () => {
        if (selectedLine !== line.line) { selectedLine = line.line; reading = null; gotCard = null; requestArcadeFx(tab, "toggle"); render(); }
        focusLine(line.line, true);
      });
      tabs.append(tab);
    }
    root.append(tabs);

    // ---- the reading bar: empty until a node is held ----
    const bar = el(doc, "p", "cm-talents__reading");
    bar.setAttribute("role", "status");
    root.append(bar);
    // Its second line: the skill card this line gives next, or the one a point just gave.
    const cardLine = (line) => {
      const next = now.lines.find((entry) => entry.line === line)?.nextCard;
      const key = gotCard ? "card.got" : "card.next", card = gotCard ?? next?.id;
      if (!card) return;
      const node = el(doc, "span", "cm-talents__card", talentText(key, { need: next?.need ?? 0, card: skillCardText(`${card}.name`) }));
      node.dataset.got = String(Boolean(gotCard));
      bar.append(node);
    };
    const read = (node) => {
      reading = node?.id ?? null;
      if (node && node.id !== gotAt) gotCard = null; // the news stays while its own node is read: a mouse reads it again as it moves
      bar.replaceChildren();
      bar.dataset.empty = String(!node);
      if (!node) { bar.append(el(doc, "span", "cm-talents__hint", talentText("hint"))); cardLine(selectedLine); return; }
      const text = describe(node);
      bar.append(el(doc, "strong", "cm-talents__name", text.name), el(doc, "span", "cm-talents__effect", text.effect));
      // the card a point just gave comes before the note: the last free point leaves "not enough points" on its own node
      if (text.note && !gotCard) bar.append(el(doc, "span", "cm-talents__note", text.note));
      else cardLine(node.line);
    };

    // ---- the web: the partner at the root, the four lines fanning up to their keystones ----
    layout = talentBoardLayout(now.lines);
    web.replaceChildren();
    web.dataset.focus = selectedLine ?? "";
    const lines = now.lines.map((line) => ({ ...line,
      nodes: line.nodes.map((node) => ({ ...node, line: line.line })),
      keystones: line.keystones.map((key) => ({ ...key, line: line.line, rank: key.taken ? 1 : 0, max: 1, keystone: true })) }));
    const byId = new Map(lines.flatMap((line) => [...line.nodes, ...line.keystones]).map((node) => [node.id, node]));
    const spentIn = Object.fromEntries(lines.map((line) => [line.line, line.spent]));
    const gateOf = new Map(layout.gates.map((gate) => [gate.id, gate]));
    if (doc.createElementNS) {
      const svgNs = svgNamespace(doc);
      const links = doc.createElementNS(svgNs, "svg");
      links.setAttribute("class", "cm-talents__links");
      links.setAttribute("viewBox", `0 0 ${layout.width} ${layout.height}`);
      links.setAttribute("width", String(layout.width));
      links.setAttribute("height", String(layout.height));
      links.setAttribute("aria-hidden", "true");
      const pointOf = (id) => id === "root" ? layout.root : id.startsWith("hub:") ? layout.hubs[id.slice(4)] : gateOf.get(id) ?? layout.nodes[id];
      for (const link of layout.links) {
        const a = pointOf(link.from), b = pointOf(link.to);
        if (!a || !b) continue;
        const target = byId.get(link.to), gate = gateOf.get(link.to);
        const state = target ? (target.rank > 0 ? "lit" : target.open && target.refusal !== "TALENT_TIER_LOCKED" ? "ready" : "locked")
          : gate ? (spentIn[gate.line] >= gate.need ? "lit" : "locked") : (spentIn[link.line] > 0 ? "lit" : "ready");
        const path = doc.createElementNS(svgNs, "path");
        const my = Math.round((a.y + b.y) / 2);
        path.setAttribute("d", `M${a.x} ${a.y} C${a.x} ${my} ${b.x} ${my} ${b.x} ${b.y}`);
        path.setAttribute("data-line", link.line);
        path.setAttribute("data-state", state);
        path.setAttribute("data-to", link.to);
        links.append(path);
      }
      web.append(links);
    }
    const at = (node, point) => { node.style.left = `${point.x}px`; node.style.top = `${point.y}px`; return node; };
    // The root: the partner who stands there (its own action loop), and the tamer's level under it.
    const rootSpot = at(el(doc, "div", "cm-talents__root"), layout.root);
    const who = partner?.() ?? null;
    const species = who?.species ?? null;
    if (species !== null && species !== portraitSpecies) {
      portrait?.dispose?.(); portrait = null; portraitSpecies = species;
      try { portrait = createActionPortrait({ doc, species, className: "cm-talents__partner", lazy: false }); } catch { portrait = null; }
    }
    if (portrait?.element) rootSpot.append(portrait.element);
    rootSpot.append(el(doc, "b", "cm-talents__root-level", `Lv.${shownLevel}`));
    web.append(rootSpot);
    for (const line of lines) {
      const hub = at(el(doc, "span", "cm-talents__hub"), layout.hubs[line.line]);
      hub.dataset.line = line.line;
      hub.dataset.lit = String(line.spent > 0);
      hub.append(talentIcon(`line-${line.line}`, { size: 40, doc }));
      web.append(hub);
    }
    const nodeKey = (node) => {
      const state = talentNodeState(node);
      const key = el(doc, "button", "cm-talents__node");
      key.type = "button";
      key.dataset.talent = node.id;
      key.dataset.learn = node.id;
      key.dataset.state = state;
      key.dataset.line = node.line;
      if (node.keystone) key.dataset.keystone = "true";
      if (justLit === node.id) key.dataset.lit = "now";
      key.setAttribute("aria-disabled", String(state !== "ready" && state !== "lit-ready"));
      const text = describe(node);
      key.setAttribute("aria-label", [text.name, text.effect, text.note, talentText("rank", { rank: node.rank, max: node.max })].filter(Boolean).join("，"));
      key.append(talentIcon(node.id, { size: node.keystone ? 52 : 44, doc }));
      const pips = el(doc, "span", "cm-talents__pips");
      for (let index = 0; index < node.max; index += 1) { const pip = el(doc, "i"); pip.dataset.on = String(index < node.rank); pips.append(pip); }
      key.append(pips);
      if (state === "locked" || state === "soon") {
        const lock = tamerEmblem("lock-rank", {size:14, doc});
        if (lock) {lock.classList.add("cm-constellation-lock");key.append(lock);}
      }
      // tap learns; a press held past TALENT_HOLD_MS reads instead, and its release does not learn
      const release = () => { clearTimer(holdTimer); holdTimer = null; };
      key.addEventListener("pointerdown", () => { held = false; clearTimer(holdTimer); holdTimer = setTimer(() => { held = true; read(node); requestArcadeFx(key, "open"); }, TALENT_HOLD_MS); });
      for (const type of ["pointerup", "pointerleave", "pointercancel"]) key.addEventListener(type, release);
      key.addEventListener("pointerenter", (event) => { if (event?.pointerType === "mouse") read(node); });
      key.addEventListener("focus", () => read(node));
      key.addEventListener("blur", () => { if (reading === node.id) read(null); });
      key.addEventListener("contextmenu", (event) => event?.preventDefault?.());
      key.addEventListener("click", () => {
        if (dragged) { dragged = false; return; } // the end of a drag across the web is not a tap
        if (held) { held = false; return; }
        confirming = false; gotCard = null;
        if (state !== "ready" && state !== "lit-ready") { read(node); return; }
        read(node);
        if (!root.contains(key)) return;
        const line = now.lines.find((entry) => entry.line === node.line);
        const result = learn?.(node.id);
        message = result?.ok ? "" : talentText(result?.reason ?? "SAVE_FAILED");
        if (result?.ok) justLit = node.id;
        const next = frame?.()?.lines.find((entry) => entry.line === node.line)?.nextCard ?? null;
        gotCard = result?.ok && line?.nextCard && line.nextCard.id !== next?.id ? line.nextCard.id : null;
        gotAt = node.id;
        render();
        justLit = null;
        if(result?.ok) showNewRoutes(line);
      });
      return key;
    };
    const gateMark = (gate, line) => {
      const open = line.spent >= gate.need, strip = at(el(doc, "div", "cm-talents__gate"), gate);
      strip.dataset.open = String(open);
      strip.dataset.line = line.line;
      strip.style.setProperty("--fill", String(Math.max(0, Math.min(1, line.spent / Math.max(1, gate.need)))));
      strip.setAttribute("aria-label", talentText("tier.gate", { spent: Math.min(line.spent, gate.need), gate: gate.need }));
      if (!open) { const lock = tamerEmblem("lock-rank", { size: 16, doc }); if (lock) strip.append(lock); }
      strip.append(el(doc, "i", "cm-talents__gate-fill"), el(doc, "b", "", `${Math.min(line.spent, gate.need)}/${gate.need}`));
      return strip;
    };
    // Each line in reading order, from its tip down: keystones, tier 3, 2, 1, each gate right after the row it opens.
    for (const line of lines) {
      const rows = [["keystone", line.keystones], ...[3, 2, 1].map((tier) => [`tier${tier}`, line.nodes.filter((node) => node.tier === tier)])];
      for (const [row, nodes] of rows) {
        if (!nodes.length) continue;
        for (const node of nodes) web.append(at(nodeKey(node), layout.nodes[node.id]));
        if (row === "keystone" && nodes.length > 1) web.append(at(el(doc, "span", "cm-talents__either", talentText("either")), { x: layout.hubs[line.line].x, y: layout.nodes[nodes[0].id].y }));
        const gate = gateOf.get(`gate:${line.line}:${row}`);
        if (gate) web.append(gateMark(gate, line));
      }
    }
    root.append(board);
    if (!view.fitted) focusLine(null); else apply();
    read(reading ? byId.get(reading) ?? null : null);

    // ---- reset: one key, its price as a crystal and a number ----
    const foot = el(doc, "footer", "cm-talents__foot");
    const reset = el(doc, "button", "cm-talents__respec", talentText(confirming ? "respec.confirm" : "respec"));
    reset.type = "button";
    reset.disabled = now.spent === 0;
    reset.addEventListener("click", () => {
      if (!confirming) { confirming = true; message = ""; render(); return; }
      confirming = false;
      const result = respec?.();
      if (result?.ok) gotCard = null;
      message = result?.ok ? "" : talentText(result?.reason ?? "SAVE_FAILED");
      requestArcadeFx(reset, result?.ok ? "unsnap" : "denied");
      render();
    });
    const cost = el(doc, "span", "cm-talents__respec-cost");
    cost.setAttribute("aria-label", now.respecCost > 0 ? talentText("respec.cost", { cost: number(now.respecCost), have: number(now.crystals) }) : talentText("respec.free"));
    if (now.respecCost > 0) {
      const crystal = tamerEmblem("exp-crystal", { size: 16, doc });
      if (crystal) cost.append(crystal);
      cost.append(el(doc, "b", "", number(now.respecCost)));
      cost.dataset.short = String(now.crystals < now.respecCost);
    } else cost.append(el(doc, "b", "", talentText("respec.free")));
    foot.append(reset, cost);
    const status = el(doc, "p", "cm-talents__message", message);
    status.setAttribute("role", "status");
    foot.append(status);
    root.append(foot);
  }

  render();
  // Drawn again from outside (another preset, the sheet opened again): what the last tap won is no longer news.
  return Object.freeze({ element: root, render() { gotCard = null; render(); },
    /** Glide the web to a line's branch (tests and deep links). */
    selectLine(line) { selectedLine = line; render(); focusLine(line, true); },
    dispose() { clearTimer(holdTimer); clearTimer(fitLater); resizer?.disconnect?.(); portrait?.dispose?.(); portrait = null; root.remove(); } });
}
