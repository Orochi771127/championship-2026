import { describeTitle, matchTitleKey, TITLE_MATCH_COUNT } from "../contracts/tamerTitles.js";
import { renderTamerBragCard, releaseBragCardCanvas, titlePlateSrc, titlePlateDrop } from "../presentation/tamerBragCardGenerator.js";
import { withUiIcon } from "../presentation/uiIconArt.js";
import { titleText as t } from "../text/tamerTitleText.js";
import { titleEventText } from "../text/zhHant.js";
import { showHant } from "../text/zhHans.js";
import { socialText } from "../text/socialText.js";
import { showChoiceDialog } from "./uiDialog.js";

function node(tag, cls, text = "") {
  const el = document.createElement(tag);
  el.className = cls;
  el.textContent = text;
  return el;
}

function button(label, click) {
  const el = node("button", "cm-wear-key cm-arcade-key", t(label));
  el.type = "button";
  el.addEventListener("click", click);
  return el;
}

export function titleEntry(label, open) {
  const key = withUiIcon(button(label, open), "titles");
  key.dataset.openTitles = label;
  return key;
}

function plate(title, locked = false) {
  const el = node("span", "cm-wear-plate", title ? showHant(title.name) : "");
  if (!title) el.classList.add("is-empty");
  else {
    el.style.borderImageSource = "url(" + titlePlateSrc(title.plate) + ")";
    if (title.plate !== "gold") el.classList.add("is-pale");
    el.style.setProperty("--plate-drop", String(titlePlateDrop(title.plate)));
  }
  if (locked) {
    el.classList.add("is-locked");
    withUiIcon(el, "lock", document, 20);
  }
  return el;
}

export function profileTitle(titles) {
  const row = node("div", "cm-wear-profile");
  const current = node("div", "cm-wear-current");
  const update = () => current.replaceChildren(plate(titles.app.getTamerTitles().shown));
  update();
  row.append(current, titleEntry("change", () => titles.open()));
  // Card preview can also change the title without leaving Tamer Info.
  titles.refresh = update;
  return row;
}

export function medalTitle(titles, id, earned, result = false) {
  const key = matchTitleKey(id), title = describeTitle(key);
  const row = node("div", "cm-wear-award");
  if (!title) return row;
  const art = plate(title, !earned);
  row.append(art);
  if (!earned) {
    row.append(node("span", "", t("locked")));
    return row;
  }
  const active = () => titles.app.getTamerTitles().worn === key;
  const note = node("div", "cm-wear-status");
  note.setAttribute("role", "status");
  const wear = button("wear", () => {
    const next = active() ? null : key;
    const saved = titles.app.wearTitle(next).ok;
    note.textContent = saved ? "" : t("notSaved");
    if (!saved) return;
    refresh();
    titles.refresh?.();
    art.classList.remove("is-stamped");
    if (next && !titles.reduced()) {
      void art.offsetWidth;
      art.classList.add("is-stamped");
    }
  });
  function refresh() {
    wear.textContent = t(result ? active() ? "active" : "putOn" : active() ? "remove" : "wear");
    wear.disabled = result && active();
    wear.setAttribute("aria-pressed", String(active()));
  }
  refresh();
  if (result) {
    row.append(node("strong", "cm-wear-earned", t("earned")));
    titles.refresh = refresh; // the card opened from the same page can change the title too
  }
  row.append(wear, note);
  return row;
}

export async function openTitles({ app, reduced, buildData }) {
  const page = node("div", "cm-wear-page");
  const preview = node("div", "cm-wear-preview");
  const card = node("div", "cm-wear-card");
  const side = node("div", "cm-wear-side");
  const controls = node("div", "cm-wear-controls");
  const status = node("div", "cm-wear-status");
  status.setAttribute("role", "status");
  const list = node("div", "cm-wear-list");
  const held = new Set(app.getTamerTitles().held);
  const groups = [{ id: "matches", keys: Array.from({ length: TITLE_MATCH_COUNT }, (_, i) => matchTitleKey(i))
    .sort((a, b) => Number(held.has(b)) - Number(held.has(a))) }];
  let frames = false, onlyHeld = false, version = 0;
  const input = buildData();
  const clearCard = () => card.querySelectorAll("canvas").forEach(releaseBragCardCanvas);

  async function redraw(stamp) {
    const ticket = ++version;
    const wornTitle = app.getTamerTitles().worn;
    const layer = wornTitle ? node("canvas", "") : null;
    try {
      const data = await input;
      if (ticket !== version) return;
      const { canvas } = await renderTamerBragCard({ ...data, wornTitle, frame: app.getBragCardFrame() },
        { scale: 1, titleLayer: layer });
      if (ticket !== version) { releaseBragCardCanvas(canvas); releaseBragCardCanvas(layer); return; }
      clearCard();
      canvas.setAttribute("role", "img");
      canvas.setAttribute("aria-label", socialText("imageAlt", { name: data.tamerName }));
      card.replaceChildren(canvas);
      if (layer) {
        layer.setAttribute("aria-hidden", "true");
        const stampBox = node("div", "cm-wear-layer");
        stampBox.style.cssText = layer.style.cssText;
        layer.removeAttribute("style");
        stampBox.append(layer);
        if (stamp && !reduced()) stampBox.classList.add("is-stamped");
        card.append(stampBox);
      }
    } catch (error) {
      if (ticket === version) status.textContent = socialText("failed", { reason: error.message });
    }
  }

  function mark() {
    const current = frames ? app.getBragCardFrame() ?? "PLAIN" : app.getTamerTitles().worn ?? "";
    for (const key of list.querySelectorAll("[data-choice]")) {
      const active = key.dataset.choice === current;
      key.setAttribute("aria-pressed", String(active));
      key.querySelector("small").hidden = !active;
    }
  }

  function choice(key, label, title = null) {
    const locked = title && !held.has(key);
    const el = button(label, () => {
      if (locked) {
        status.textContent = t("win", titleEventText(title.recordIndex, "name", title.name));
        return;
      }
      status.textContent = "";
      if (el.getAttribute("aria-pressed") === "true") return;
      const result = frames ? app.wearFrame(key) : app.wearTitle(key || null);
      if (!result.ok) { status.textContent = t("notSaved"); return; }
      mark();
      void redraw(!frames && !!key);
    });
    el.dataset.choice = key;
    if (title) el.replaceChildren(plate(title, locked));
    if (locked) el.setAttribute("aria-label", showHant(title.name) + " · " + t("locked"));
    el.append(node("small", "cm-wear-active", t("active")));
    return el;
  }

  function paint() {
    list.replaceChildren();
    list.scrollTop = 0;
    status.textContent = "";
    controls.hidden = frames;
    for (const tab of preview.querySelectorAll("[data-frame-tab]"))
      tab.setAttribute("aria-pressed", String(tab.dataset.frameTab === String(frames)));
    if (frames) {
      list.append(choice("PLAIN", "plain"), choice("FOUNDER_GOLD", "founder"));
    } else {
      all.setAttribute("aria-pressed", String(!onlyHeld));
      owned.setAttribute("aria-pressed", String(onlyHeld));
      list.append(choice("", "none"));
      for (const group of groups) {
        const section = node("section", "cm-wear-group");
        section.dataset.group = group.id;
        for (const key of group.keys) if (!onlyHeld || held.has(key)) section.append(choice(key, "titles", describeTitle(key)));
        list.append(section);
      }
    }
    mark();
  }

  preview.append(card);
  if (app.hasFounderFrame()) {
    const tabs = node("div", "cm-wear-tabs");
    for (const frame of [false, true]) {
      const tab = button(frame ? "frames" : "titles", () => { frames = frame; paint(); });
      tab.dataset.frameTab = String(frame);
      tabs.append(tab);
    }
    preview.append(tabs);
  }
  const all = button("all", () => { onlyHeld = false; paint(); });
  const owned = button("held", () => { onlyHeld = true; paint(); });
  controls.append(node("strong", "", t("held") + " " + held.size + " / " + TITLE_MATCH_COUNT), all, owned);
  side.append(controls, status, list);
  page.append(preview, side);
  paint();
  void redraw(false);
  try {
    await showChoiceDialog({ title: t("titles"), titleIcon: "titles", variant: "titles", content: page,
      actions: [{ id: "done", label: socialText("done"), tone: "primary" }], cancelId: "done" });
  } finally {
    version++;
    clearCard();
  }
}
