import { helpText } from "../text/zhHant.js";
import { uiText } from "../text/uiText.js";
import { MODE_CARD_SETS } from "./ui/modeCardSets.js";
import { BRIEFING_ICONS } from "./ui/unlockBriefingData.js";
import { createPageMotion } from "./ui/pageMotion.js";
// The in-game help -- the original's help_main_scene.
//
// THIS IS THE CARTRIDGE'S OWN TEXT
// --------------------------------
// Source records come from nitrofs/ui/txt/help_text_txt.dat; visible copy is
// PRODUCT_AUTHORED Traditional Chinese keyed by the original entry index. The
// bank holds 168 entries in two parallel blocks of 84: entry i is a title and
// entry i + 84 is its body. Sixteen bodies are the literal string "n/a" -- those
// titles are section headings the game lists with nothing to read. The other 68
// are topics.
//
// The heading/topic split is the FILE's, not a reading of the Japanese: a body of
// "n/a" is what marks a heading.
//
// WHERE THE GROUPING COMES FROM
// -----------------------------
// The bank stores the 16 headings and the 68 topics as separate runs and carries
// no parent link. No grouping table turned up in ARM9, in OVL5 (which holds the
// help resource descriptor) or in OVL16 (which holds the loader pointer). The
// nesting is guessable by reading the Japanese -- ROPE and SHOT plainly belong
// under HUNT EQUIPMENT -- but that would be a guess about the original's tree.
//
// So the catalog keeps the ROM's own order and says the grouping is untraced, and
// no record claims a parent. The screen groups the topics by their own subject
// (HELP_GROUPS below, PRODUCT_AUTHORED, 2026-12-22): on a phone the ROM's order
// put five headings in a row with nothing under them.
//
// The original is a two-screen DS layout (help_main_scene plus help_sub_scene);
// this is the single-screen remake, so the main scene's content is what it draws.
//
// NOTHING IS ADDED to the cartridge's list. There is no search box and no
// bookmarking: the original has neither.
//
// MODE_CARDS_20261212 (plan 「新手引導重整規劃」, batch 3): 「說明頁補上這些玩法的條目，並加
// 「再看一次」。」 The seven modes the remake added have no cartridge help, so they
// sit in their own PRODUCT_AUTHORED block above the list, each a key that plays
// the mode's three picture cards again. The host decides whether the block is there.

import { developerPresentation } from "./vs2PresentationAuthority.js";
import helpCatalog from "../../data/championship/catalogs/help-text.r1.json" with { type: "json" };

export const HELP_ENTRY_COUNT = helpCatalog.recordCount;
export const HELP_HEADING_COUNT = helpCatalog.headingCount;
export const HELP_TOPIC_COUNT = helpCatalog.topicCount;
export const HELP_GROUPING_EVIDENCE = helpCatalog.groupingEvidence;
export const HELP_SOURCE_FILE = helpCatalog.source.file;

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = uiText(text);
  return node;
}

/**
 * PLAY_FINDINGS_20261222: which topics stand under which heading on this screen. The cartridge lists a block of
 * headings and then all of that block's topics, so on a phone five headings stood in a row with nothing under them.
 * PRODUCT_AUTHORED reading order, by each topic's own subject: it says nothing about the original's hierarchy, which
 * stays UNKNOWN_REQUIRES_TRACE in the catalog. [heading, first topic, last topic]; a section heading has no topics.
 */
const HELP_GROUPS = Object.freeze([
  [0], [1, 5, 11], [2, 12, 15], [3, 16, 18], [4, 19, 21],
  [22], [23, 29, 34], [24, 35, 38], [25, 39, 46], [26, 47, 50], [27, 51, 59], [28, 60, 64],
  [65], [66, 69, 75], [67, 76, 78], [68, 79, 83]
]);
const HELP_SECTIONS = new Set(HELP_GROUPS.filter((group) => group.length === 1).map(([heading]) => heading));

/** The catalog's records in this screen's reading order. A record no group names keeps its place at the end. */
export function helpReadingOrder(records) {
  const byIndex = new Map(records.map((record) => [record.entryIndex, record])), ordered = [];
  const take = (index) => { const record = byIndex.get(index); if (record) { ordered.push(record); byIndex.delete(index); } };
  for (const [heading, first, last] of HELP_GROUPS) {
    take(heading);
    for (let index = first; index <= last; index += 1) take(index);
  }
  return [...ordered, ...byIndex.values()];
}

/**
 * Mount the help screen.
 *
 * @param {object} options
 * @param {HTMLElement} options.root
 * @param {number} [options.entryIndex] entry to open on, defaults to the first topic
 * @param {(id: string) => void} [options.onReplayModeCards] plays a mode's picture cards again; without it the block is left out
 * @param {() => void} [options.onExit]
 */
export function createHelpView({ root, entryIndex = null, onReplayModeCards = null, onOpenPlaybook = null, onExit } = {}) {
  if (!root) throw new TypeError("The help screen requires a root element");

  root.replaceChildren();
  root.className = "cm-help-root";
  root.dataset.uiAuthority = "CHAMPIONSHIP_MODERN_UI_SYSTEM_P1R";
  root.dataset.originalScenes = "help/help_main_scene.nxr,help/help_sub_scene.nxr";
  root.dataset.sourceFile = HELP_SOURCE_FILE;

  const records = helpCatalog.records;
  const topics = records.filter((record) => record.kind === "topic");
  const developer = developerPresentation();

  let selected =
    records.find((record) => record.entryIndex === entryIndex && record.kind === "topic")
    ?? topics[0]
    ?? null;

  // The screen is Help; the first record's title ("Hunt") is a section
  // heading and was being shown as if it were the screen's name.
  const shell = element("section", "cm-help-shell");
  shell.append(element("p", "cm-help-kicker", "系統"), element("h1", "cm-help-title", "說明"),
    element("p", "cm-screen-lede", "點選主題閱讀說明。分類與主題依原作順序排列。"));

  const motion = createPageMotion();
  const list = element("div", "cm-help-list");
  // A topic opens as a sheet over the list rather than at the end of a long
  // page, and closing it leaves the list where it was.
  const sheet = element("div", "cm-sheet");
  sheet.hidden = true;
  const scrim = element("div", "cm-sheet__scrim");
  scrim.addEventListener("click", () => closeDetail());
  const detail = element("article", "cm-help-detail cm-sheet__panel");
  detail.setAttribute("role", "dialog");
  detail.setAttribute("aria-label", uiText("說明內容"));
  sheet.append(scrim, detail);
  let opener = null;
  function closeDetail() {
    if (sheet.hidden) return;
    sheet.hidden = true;
    opener?.focus?.({ preventScroll: true });
  }
  sheet.addEventListener("keydown", (event) => { if (event.key === "Escape") closeDetail(); });

  function renderDetail() {
    detail.replaceChildren();
    if (!selected) {
      detail.append(element("p", "cm-help-empty", "No topic selected."));
      return;
    }
    detail.append(element("h2", "cm-help-detail__title", helpText(selected.entryIndex, "title", selected.title)));
    const body = element("p", "cm-help-detail__body");
    body.textContent = helpText(selected.entryIndex, "body", selected.body);
    detail.append(body);
    // String indices are for comparing with the cartridge, not for players.
    if (developer) {
      detail.append(element("p", "cm-help-detail__provenance",
        `Entry ${selected.entryIndex} — title string ${selected.titleStringIndex}, body string ${selected.bodyStringIndex}.`));
    }
    const actions = element("div", "cm-sheet__actions");
    const close = element("button", "cm-screen-back cm-sheet__close", "關閉");
    close.type = "button";
    close.addEventListener("click", () => closeDetail());
    actions.append(close);
    detail.append(actions);
  }

  function select(record, button = null) {
    selected = record;
    for (const node of list.querySelectorAll("[data-entry-index]")) {
      node.setAttribute("aria-pressed", String(Number(node.dataset.entryIndex) === record.entryIndex));
    }
    renderDetail();
    opener = button;
    sheet.hidden = false;
    motion.turn(detail.children);
    detail.querySelector?.(".cm-sheet__close")?.focus?.({ preventScroll: true });
  }

  for (const record of helpReadingOrder(records)) {
    if (record.kind === "heading") {
      const heading = element("p", "cm-help-heading", helpText(record.entryIndex, "title", record.title));
      heading.dataset.entryIndex = String(record.entryIndex);
      // A heading has no body in the cartridge, so it is a label, not a control.
      heading.dataset.kind = "heading";
      if (HELP_SECTIONS.has(record.entryIndex)) heading.dataset.level = "section";
      list.append(heading);
      continue;
    }
    const button = element("button", "cm-help-topic", helpText(record.entryIndex, "title", record.title));
    button.type = "button";
    button.dataset.entryIndex = String(record.entryIndex);
    button.dataset.kind = "topic";
    button.setAttribute("aria-pressed", String(record.entryIndex === selected?.entryIndex));
    button.addEventListener("click", () => select(record, button));
    list.append(button);
  }

  // An evidence note, not player copy. It speaks of the catalog; the list above is grouped by HELP_GROUPS.
  const note = element("p", "cm-help-note",
    uiText("依原作順序列出 {topics} 個說明主題與 {headings} 個分類標題。分類與主題的從屬關係尚待確認。", { topics: HELP_TOPIC_COUNT, headings: HELP_HEADING_COUNT }));
  note.hidden = !developer;

  const footer = element("footer", "cm-screen-footer");
  const back = element("button", "cm-screen-back", "返回牧場");
  back.type = "button";
  back.addEventListener("click", () => { onExit?.(); });
  footer.append(back);

  if (typeof onOpenPlaybook === "function") {
    const playbookWrap = element("section", "cm-help-playbook");
    playbookWrap.dataset.authority = "PRODUCT_AUTHORED";
    const openBtn = document.createElement("button");
    openBtn.type = "button";
    openBtn.className = "cm-help-playbook__btn cm-arcade-key";
    const ic = document.createElement("img");
    ic.className = "cm-help-playbook__ic";
    ic.src = BRIEFING_ICONS.tamerBadge;
    ic.alt = "";
    ic.decoding = "async";
    ic.draggable = false;
    const copy = element("span", "cm-help-playbook__copy");
    copy.append(
      element("b", "cm-help-playbook__title", "PLAYBOOK_HELP_BTN"),
      element("span", "cm-help-playbook__sub", "PLAYBOOK_HELP_SUB")
    );
    const arrow = element("span", "cm-help-playbook__cta", "PLAYBOOK_VIEW_BRIEF");
    openBtn.append(ic, copy, arrow);
    openBtn.addEventListener("click", () => onOpenPlaybook());
    playbookWrap.append(openBtn);
    shell.append(playbookWrap);
  }
  if (typeof onReplayModeCards === "function") {
    const modes = element("section", "cm-help-modes");
    modes.dataset.authority = "PRODUCT_AUTHORED";
    modes.setAttribute("aria-label", uiText("MODE_CARDS_HELP_HEADING"));
    const keys = element("div", "cm-help-modes__list");
    for (const set of Object.values(MODE_CARD_SETS)) {
      const key = element("button", "cm-help-mode");
      key.type = "button";
      key.dataset.modeCards = set.id;
      const label = element("span", "cm-help-mode__text");
      label.append(element("b", "", set.title), element("span", "cm-help-mode__again", "MODE_CARDS_REPLAY"));
      key.append(label);
      key.addEventListener("click", () => onReplayModeCards(set.id));
      keys.append(key);
    }
    // The heading wears the list's own heading look in every theme; it is not one of the cartridge's sixteen.
    modes.append(element("p", "cm-help-heading cm-help-modes__heading", "MODE_CARDS_HELP_HEADING"), keys);
    shell.append(modes);
  }
  shell.append(list, note, footer);
  root.append(shell, sheet);
  renderDetail();
  // The mode keys and the topics in sight are thrown in as the page opens; the topics further down simply stand there.
  motion.sweep(root); motion.title(shell.querySelector?.(".cm-help-title"));
  motion.deal([...(shell.querySelectorAll?.(".cm-help-mode") ?? []), ...list.children], { delay: 160, limit: 18 });

  return Object.freeze({
    render() {},
    inspect() {
      return Object.freeze({
        entryCount: HELP_ENTRY_COUNT,
        headingCount: HELP_HEADING_COUNT,
        topicCount: HELP_TOPIC_COUNT,
        selectedEntryIndex: selected?.entryIndex ?? null,
        groupingEvidence: HELP_GROUPING_EVIDENCE
      });
    },
    dispose() {
      motion.dispose();
      root.replaceChildren();
      root.className = "";
    }
  });
}
