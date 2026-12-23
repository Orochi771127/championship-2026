import { formatList } from "../text/locale.js";
import { uiText } from "../text/uiText.js";
import { shopGoodsPresentation, shopItemIcon, huntToolIcon } from '../presentation/shopGoodsUiArt.js';
import { huntWeatherGlyph } from '../presentation/huntWeatherGlyph.js';
import { getHuntCatalogItem } from '../hunt/loadout/huntEquipmentCatalog.js';
import { playCeremony, ceremonyEnvironment, CEREMONY_TIMING } from '../presentation/ceremony/ceremonyRunner.js';
import { mountLoadingWalker } from './ui/loadingWalker.js';
import { mountAmbience, ambienceTheme } from './ui/ambienceLayer.js';
import { buildGateEntry, buildCapture } from '../presentation/ceremony/ceremonyScenes.js';
import { VS2_UI_AUTHORITY, VS2_PRESENTATION_MODES, developerPresentation } from './vs2PresentationAuthority.js';
import { mountHuntTacticalDock, huntDockDeployable, HUNT_DOCK_TOOL_TAGS } from './huntTacticalDock.js';
export { VS2_UI_AUTHORITY, VS2_PRESENTATION_MODES } from './vs2PresentationAuthority.js';
// VS2-P -- Championship Modern P1R presentation for Gate Select, Hunt Loadout
// and the Hunt HUD.
//
// This module consumes only the injected VS2 presentation source. It owns no
// screen lifecycle, gameplay state, field logic, save data, Pixi bootstrap or
// ticker. Every action below is one of the intents published by
// VS2_GATE_HUNT_RUNTIME_PRESENTATION_CONTRACT.

/** The sky over the chosen map: picture, name, and when it ends on the player's own clock. */
function skyLine(sky) {
  const line = element("span", "cm-vs2-preview__sky"), end = new Date(sky.endsAtMs), two = value => String(value).padStart(2, "0");
  line.dataset.weather = sky.id ?? "CLEAR";
  line.append(huntWeatherGlyph(sky.id, 18), element("b", "", uiText(`HUNT_WEATHER_${sky.id ?? "CLEAR"}`)),
    element("small", "", uiText("HUNT_WEATHER_UNTIL", { time: `${two(end.getHours())}:${two(end.getMinutes())}` })));
  return line;
}

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = uiText(text);
  return node;
}

function appendEquipmentIcon(button, itemId) {
  const art = shopItemIcon(getHuntCatalogItem(itemId)?.shopRecordIndex);
  if (!art?.src) return;
  const image = element('img', 'cm-vs2-loadout__icon');
  image.src = art.src; image.alt = ''; image.loading = 'lazy';
  button.append(image);
  button.dataset.hasArt = 'true';
}

// The label reads "name ×count · cooling" as one line; the arcade dock lifts the
// count and the cooling out of the line into the slot's corner and its mask.
function labelPart(copy, part, text) {
  let node = copy.querySelector(`.cm-hunt-tools__${part}`);
  if (!text) { node?.remove(); return; }
  if (!node) { node = element('span', `cm-hunt-tools__${part}`); copy.append(node); }
  if (node.textContent !== text) node.textContent = text;
}
function renderHuntTool(button, tool, { label = uiText(tool.label), count = '', cooling = '' } = {}) {
  let copy = button.querySelector('.cm-hunt-tools__label');
  if (!copy) {
    copy = element('span', 'cm-hunt-tools__label');
    button.replaceChildren(copy);
  }
  labelPart(copy, 'name', label);
  labelPart(copy, 'count', count);
  labelPart(copy, 'cool', cooling);
  const art = huntToolIcon(tool);
  let image = button.querySelector('.cm-hunt-tools__icon');
  if (!art?.src) {
    image?.remove();
    button.dataset.hasToolArt = 'false';
    return;
  }
  if (!image) {
    image = element('img', 'cm-hunt-tools__icon');
    image.alt = ''; image.draggable = false;
    image.addEventListener('error', () => { image.hidden = true; button.dataset.hasToolArt = 'false'; });
    button.prepend(image);
  }
  if (image.getAttribute('src') !== art.src) {
    image.hidden = false;
    button.dataset.hasToolArt = 'true';
    image.src = art.src;
  }
}

function presentationMode() {
  return developerPresentation() ? VS2_PRESENTATION_MODES.DEVELOPER : VS2_PRESENTATION_MODES.PLAYER;
}

function developerOnly(mode, text) {
  if (mode !== VS2_PRESENTATION_MODES.DEVELOPER) return null;
  return element("p", "cm-vs2-evidence", text);
}

function screenShell(root, { frame, kicker, title, subtitle, signal }) {
  const mode = presentationMode();
  root.replaceChildren();
  root.className = "cm-vs2-root";
  root.dataset.uiAuthority = VS2_UI_AUTHORITY;
  root.dataset.presentationMode = mode;
  root.dataset.screen = frame.screen;

  const shell = element("section", "cm-vs2-shell");
  shell.setAttribute("aria-label", uiText(title));
  const header = element("header", "cm-vs2-header");
  const copy = element("div", "cm-vs2-header__copy");
  copy.append(
    element("span", "cm-vs2-kicker", kicker),
    element("h1", "cm-vs2-title", title),
    element("p", "cm-vs2-subtitle", subtitle)
  );
  const status = element("div", "cm-vs2-signal", signal);
  status.setAttribute("aria-hidden", "true");
  header.append(copy, status);

  const body = element("div", "cm-vs2-body");
  const footer = element("footer", "cm-vs2-footer");
  shell.append(header, body, footer);
  root.append(shell);
  return { body, footer, mode };
}

function actionButton(label, { primary = false } = {}) {
  const button = element("button", `cm-vs2-action${primary ? " cm-vs2-action--primary" : ""}`, label);
  button.type = "button";
  return button;
}

// The same line every held mode reads (ui/firstStepLocks.js); built here because this screen imports display copy only.
const goalLockLine = (lock) => uiText("FIRST_STEPS_LOCKED", { goal: uiText(`FIRST_STEPS_NEED_${lock.id}`) });

function gateAdmissionMessage(admission) {
  // GOAL_CHAIN_20261211: the rank would let this field open; a new player's goal still holds it.
  if (admission?.reason === "GATE_LOCKED" && admission.firstStepLock) return goalLockLine(admission.firstStepLock);
  if (admission?.reason === "GATE_LOCKED") return admission.unlockKind === 1
    ? uiText("{rank}（Lv.{level}）", { rank: admission.unlockRankName ?? admission.unlockParameter, level: admission.unlockLevel }) // short: it sits beside the padlock sticker
    : "取得對應比賽勝利後開放。";
  if (admission?.reason === "INSUFFICIENT_FUNDS") {
    return uiText("持有金額不足，入場需要 {bits} 位元幣。", { bits: admission.chargeBits });
  }
  return "";
}

/** Eight verified shell positions with zero invented meaning. */
function toolbarShell(toolbar, mode) {
  const section = element("section", "cm-vs2-toolbar");
  section.setAttribute("aria-label", uiText("Unavailable contextual controls"));
  section.dataset.toolbarMode = String(toolbar.mode.value);
  section.dataset.assetFamily = toolbar.assetFamily.value;

  const heading = element("div", "cm-vs2-toolbar__heading");
  heading.append(element("span", "cm-vs2-kicker", "CONTEXT BAR"));
  if (mode === VS2_PRESENTATION_MODES.DEVELOPER) {
    heading.append(element("span", "cm-vs2-toolbar__evidence", `MODE ${toolbar.mode.value} · ROM VERIFIED`));
  }

  const rail = element("div", "cm-vs2-toolbar__rail");
  for (const slot of toolbar.slots) {
    const button = element("button", "cm-vs2-slot");
    button.type = "button";
    button.disabled = true;
    button.dataset.slot = String(slot.slot);
    button.dataset.state = slot.state;
    button.setAttribute("aria-label", uiText(`Unavailable field control ${slot.slot + 1}`));
    button.append(element("span", "cm-vs2-slot__cell"));
    if (mode === VS2_PRESENTATION_MODES.DEVELOPER) {
      button.append(element("span", "cm-vs2-slot__raw", `RAW_SLOT_${String(slot.slot).padStart(2, "0")}`));
    }
    rail.append(button);
  }

  section.append(heading, rail);
  const evidence = developerOnly(mode, "Commands, icons, submenu population, enable mask and slot 7 identity remain UNKNOWN_REQUIRES_TRACE.");
  if (evidence) section.append(evidence);
  return section;
}

export async function createGateSelectView({ root, source, mountWorld }) {
  const initial = source.getFrame();
  if (!initial?.gateSelect) throw new Error("CHAMPIONSHIP_GATE_SELECT_NOT_ACTIVE");
  const { body, footer, mode } = screenShell(root, {
    frame: initial,
    kicker: "HUNT",
    title: "選擇狩獵場",
    subtitle: initial.gateSelect.tutorial ? "選擇目的地" : "轉動地球，選擇要前往的場地。",
    signal: String(initial.gateSelect.gates.length)
  });
  body.classList.add("cm-vs2-body--gate");
  // Owner 2026-10-27 holo navigator: one screen, the globe on top with the chosen
  // destination's visor on its lower edge, a sideways cartridge carousel below.
  // Globe and carousel follow each other; the toggle shows every card at once.
  const GATE_LAYOUT = "HOLO_NAV_R1";
  root.dataset.gateLayout = GATE_LAYOUT;

  const worldPanel = element("section", "cm-vs2-gate3d");
  worldPanel.dataset.sceneAuthority = "ORIGINAL_CREATED_2026_GATE_WORLD";
  const worldBar = element("div", "cm-vs2-gate3d__bar");
  const worldCopy = element("div", "cm-vs2-gate3d__bar-copy");
  worldCopy.append(
    element("span", "cm-vs2-kicker", "WORLD MODE"),
    element("strong", "cm-vs2-gate3d__bar-title", "16 BIOME LINKS")
  );
  const dragHint = element("p", "cm-vs2-gate3d__hint", "拖曳轉動 · 輕觸地點選擇");

  const viewToggle = actionButton("場地列表");
  viewToggle.classList.add("cm-vs2-gate3d__toggle");
  viewToggle.setAttribute("aria-pressed", "false");
  worldBar.append(worldCopy, viewToggle);
  const worldHost = element("div", "cm-vs2-gate3d__host");
  worldHost.append(dragHint);
  worldHost.dataset.cameraAuthority = "PRODUCT_AUTHORED_TECHNICAL_PLACEHOLDER";
  worldPanel.append(worldBar, worldHost);

  const preview = element("section", "cm-vs2-preview");
  preview.setAttribute("aria-label", uiText("狩獵場資訊"));
  const previewImage = element("img", "cm-vs2-preview__image");
  previewImage.alt = "";
  previewImage.hidden = true;
  const previewCopy = element("div", "cm-vs2-preview__copy");
  const previewName = element("strong", "cm-vs2-preview__name", "請選擇目的地");
  const previewId = element("span", "cm-vs2-preview__id", "");
  const previewHeading = element("div", "cm-vs2-preview__heading");
  previewHeading.append(previewName);
  previewCopy.append(previewHeading, previewId);
  const costs = element("dl", "cm-vs2-preview__costs");
  const fee = element("dd", "", "—");
  const wallet = element("dd", "", "—");
  costs.append(element("dt", "", "入場費"), fee, element("dt", "", "持有金額"), wallet);
  const previewHabitat = element("div", "cm-vs2-preview__habitat");
  previewHabitat.hidden = true;
  preview.append(previewImage, previewCopy, costs, previewHabitat);
  const admissionStatus = element("span", "cm-vs2-status cm-vs2-gate-admission");
  admissionStatus.setAttribute("role", "status");

  const fallbackPanel = element("section", "cm-vs2-gate-fallback");
  const fallbackHeading = element("div", "cm-vs2-gate-fallback__heading");
  fallbackHeading.append(
    element("span", "cm-vs2-kicker", "選擇目的地")
  );
  const list = element("div", "cm-vs2-gates");
  list.setAttribute("role", "listbox");
  list.setAttribute("aria-label", uiText("Biome destinations"));
  // The carousel scrolls sideways: a wheel turns it, a mouse can drag it.
  list.addEventListener?.("wheel", (event) => {
    if (root.dataset.gatePresentation !== "THREE_BOUNDED_WORLD_MODE" || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
    event.preventDefault();
    list.scrollLeft += event.deltaY;
  }, { passive: false });
  let carouselDrag = null;
  list.addEventListener?.("pointerdown", (event) => {
    if (event.pointerType !== "mouse" || event.button !== 0) return;
    carouselDrag = { x: event.clientX, left: list.scrollLeft, moved: false };
  });
  list.addEventListener?.("pointermove", (event) => {
    if (!carouselDrag) return;
    const rect = list.getBoundingClientRect(), k = rect.width / (list.offsetWidth || rect.width || 1) || 1;
    const dx = (event.clientX - carouselDrag.x) / k;
    if (!carouselDrag.moved && Math.abs(dx) < 6) return;
    carouselDrag.moved = true;
    list.dataset.dragging = "true";
    list.scrollLeft = carouselDrag.left - dx;
  });
  const endCarouselDrag = () => { setTimeout(() => { delete list.dataset.dragging; }, 0); carouselDrag = null; };
  list.addEventListener?.("pointerup", endCarouselDrag);
  list.addEventListener?.("pointerleave", endCarouselDrag);
  list.addEventListener?.("click", (event) => { if (list.dataset.dragging === "true") { event.stopPropagation(); event.preventDefault(); } }, true);
  fallbackPanel.append(fallbackHeading, list);
  previewHeading.append(admissionStatus);
  body.append(preview, worldPanel, fallbackPanel);
  const evidence = developerOnly(mode, "16 biome identities and paired world_day/world_night structure are ROM_VERIFIED. Camera, rotation, input, hit-test, node placement and active preview state are PRODUCT_AUTHORED_TECHNICAL_PLACEHOLDER. Exact original display copy/order remain unclaimed.");
  if (evidence) body.append(evidence);

  const back = actionButton("返回牧場");
  // The button names where it goes next, not just the next screen's title.
  const confirm = actionButton("前往狩獵設定", { primary: true });
  footer.append(back, confirm);
  back.addEventListener("click", () => source.intents.leaveScreen());
  confirm.addEventListener("click", () => source.intents.confirmGate());
  const buttons = new Map();
  let worldPresentation = null;
  let worldFailure = null;
  let disposed = false;
  let fallbackVisible = initial.gateSelect.tutorial || mode === VS2_PRESENTATION_MODES.DEVELOPER;
  if(initial.gateSelect.tutorial){worldPanel.hidden=true;back.hidden=true;confirm.textContent=uiText("開始狩獵");}
  try {
    fallbackVisible ||= new URLSearchParams(globalThis.location?.search ?? "").get("gateMode") === "fallback";
  } catch { /* a URL parser failure must not block the default 3D attempt */ }

  function applyViewMode() {
    worldPanel.dataset.view = fallbackVisible ? "fallback" : "world";
    worldHost.hidden = fallbackVisible;
    dragHint.hidden = fallbackVisible;
    fallbackPanel.hidden = !fallbackVisible && root.dataset.gateLayout !== GATE_LAYOUT;
    viewToggle.textContent = uiText(fallbackVisible ? "返回地球" : "場地列表");
    viewToggle.setAttribute("aria-pressed", String(fallbackVisible));
    root.dataset.gatePresentation = fallbackVisible
      ? (worldFailure ? "LOW_CAPABILITY_FALLBACK" : "ACCESSIBILITY_FALLBACK")
      : "THREE_BOUNDED_WORLD_MODE";
  }

  async function ensureWorld() {
    if (disposed) return false;
    if (worldPresentation) return true;
    if (typeof mountWorld !== "function") {
      worldFailure = new Error("CHAMPIONSHIP_GATE_3D_MOUNTER_UNAVAILABLE");
      return false;
    }
    try {
      const mounted = await mountWorld({
        host: worldHost,
        gates: source.getFrame().gateSelect.gates,
        onSelect: (gateId) => source.intents.selectGate(gateId)
      });
      if (disposed) {
        mounted?.dispose?.();
        return false;
      }
      worldPresentation = mounted;
      worldFailure = null;
      worldPresentation.render(source.getFrame());
      return true;
    } catch (error) {
      worldFailure = error;
      console.warn(`CHAMPIONSHIP_GATE_3D_FALLBACK: ${error.message}`);
      return false;
    }
  }

  viewToggle.addEventListener("click", () => {
    void (async () => {
      if (!fallbackVisible) {
        fallbackVisible = true;
      } else {
        fallbackVisible = !(await ensureWorld());
      }
      applyViewMode();
    })();
  });

  let shownGateId = null, gatePainted = false;
  const reducedMotion = () => globalThis.document?.documentElement?.dataset.motion === "reduced"
    || Boolean(globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
  // Bring a card to the middle of the carousel (or, where the cards stack, of the
  // panel that scrolls them) without scrolling the page.
  function centreCard(button) {
    if (!button?.getBoundingClientRect || typeof list.scrollTo !== "function") return;
    const behavior = reducedMotion() ? "auto" : "smooth", card = button.getBoundingClientRect();
    if (list.scrollWidth > list.clientWidth + 1) {
      const box = list.getBoundingClientRect();
      list.scrollTo({ left: list.scrollLeft + card.left + card.width / 2 - (box.left + box.width / 2), behavior });
    } else if (fallbackPanel.scrollHeight > fallbackPanel.clientHeight + 1) {
      const box = fallbackPanel.getBoundingClientRect();
      fallbackPanel.scrollTo({ top: fallbackPanel.scrollTop + card.top + card.height / 2 - (box.top + box.height / 2), behavior });
    }
  }
  function render(frame) {
    const block = frame.gateSelect;
    if (!block) return;
    for (const gate of block.gates) {
      let button = buttons.get(gate.gateId);
      if (!button) {
        button = element("button", "cm-vs2-gate");
        button.type = "button";
        button.setAttribute("role", "option");
        button.dataset.gateId = gate.gateId;
        button.style.setProperty("--gate-phase", String((gate.ordinal - 1) % 8));
        const aperture = element("span", "cm-vs2-gate__aperture");
        aperture.setAttribute("aria-hidden", "true");
        // The card shows the destination's own map, like the rebuild's art cards.
        const thumbnail = gate.art?.thumbnail;
        if (thumbnail?.src) {
          const art = element("img", "cm-vs2-gate__art");
          art.alt = "";
          art.loading = "lazy";
          art.decoding = "async";
          art.src = thumbnail.src;
          aperture.append(art);
          button.dataset.hasArt = "true";
        }
        button.append(
          aperture,
          // The lesson's gate is not one of the numbered fields.
          element("span", "cm-vs2-gate__ordinal", block.tutorial ? "" : String(gate.ordinal).padStart(2, "0")),
          element("span", "cm-vs2-gate__name", uiText(gate.displayName)),
          element("span", "cm-vs2-gate__fee")
        );
        button.addEventListener("click", () => source.intents.selectGate(gate.gateId));
        buttons.set(gate.gateId, button);
        list.append(button);
      }
      const fusionCount = gate.habitat?.fusionMatches?.length ?? 0;
      button.dataset.hasFusionMatch = String(fusionCount > 0);
      const apertureNode = button.querySelector?.(".cm-vs2-gate__aperture");
      if (apertureNode) {
        let fusionBadge = apertureNode.querySelector?.(".cm-vs2-gate__fusion");
        if (fusionCount > 0) {
          if (!fusionBadge) {
            fusionBadge = element("span", "cm-vs2-gate__fusion");
            apertureNode.append(fusionBadge);
          }
          fusionBadge.textContent = uiText("GATE_FUSION_MATCH_COUNT", { count: fusionCount });
        } else {
          fusionBadge?.remove?.();
        }
      }
      // A small sky on the card when it is not the usual one, so the maps can be compared at a glance.
      const sky = gate.state !== "LOCKED" && gate.weather?.id ? gate.weather : null;
      if (button.dataset.weather !== (sky?.id ?? "")) {
        button.dataset.weather = sky?.id ?? "";
        apertureNode?.querySelector?.(".cm-vs2-gate__sky")?.remove?.();
        if (sky && apertureNode) { const mark = element("span", "cm-vs2-gate__sky"); mark.append(huntWeatherGlyph(sky.id, 20)); apertureNode.append(mark); }
      }
      button.setAttribute("aria-selected", String(gate.selected));
      button.dataset.selected = String(gate.selected);
      const feeLabel = button.querySelector?.(".cm-vs2-gate__fee");
      if (feeLabel) feeLabel.textContent = Number.isSafeInteger(gate.entranceFeeBits) ? uiText("{bits} 位元幣", { bits: gate.entranceFeeBits }) : "";
      button.dataset.availability = gate.state;
      if (gate.selected) {
        previewName.textContent = uiText(gate.displayName);
        // HUNT_WEATHER_20261223: no gate code is shown to a player. The sky leads the list of who lives there: beside
        // the fee a phone has no room for its name in any language.
        previewId.replaceChildren();
        fee.textContent = Number.isSafeInteger(gate.entranceFeeBits) ? uiText("{bits} 位元幣", { bits: gate.entranceFeeBits }) : "—";
        fee.dataset.free = String(gate.entranceFeeBits === 0);
        if (!block.tutorial) preview.dataset.ordinal = String(gate.ordinal).padStart(2, "0");
        preview.style.setProperty("--gate-phase", String((gate.ordinal - 1) % 8));
        const thumbnail = gate.art?.thumbnail;
        previewImage.hidden = !thumbnail;
        if (thumbnail) {
          if (previewImage.getAttribute('src') !== thumbnail.src) previewImage.src = thumbnail.src;
          previewImage.alt = uiText("{gate}・日間場地預覽", { gate: uiText(gate.displayName) });
        } else previewImage.removeAttribute('src');
        const habitat = gate.habitat;
        if (habitat?.sampleSpecies?.length) {
          previewHabitat.hidden = false;
          previewHabitat.replaceChildren();
          const labelText = habitat.fusionMatches.length > 0
            ? uiText("GATE_FUSION_TARGETS", { partners: formatList(habitat.partnerTargets.slice(0, 3)) })
            : uiText("GATE_WILD_HABITAT", { count: habitat.totalSpecies });
          const heading = element("span", "cm-vs2-preview__habitat-label", labelText);
          heading.dataset.fusion = String(habitat.fusionMatches.length > 0);
          const chips = element("div", "cm-vs2-preview__chips");
          for (const sp of habitat.sampleSpecies) {
            const chip = element("span", "cm-vs2-preview__chip", sp.displayName);
            if (sp.inWeather) { chip.dataset.weather = sp.inWeather; chip.title = uiText(`HUNT_WEATHER_${sp.inWeather}`); chip.prepend(huntWeatherGlyph(gate.weather?.id, 13)); }
            if (sp.isFusionMatch) {
              chip.dataset.fusion = "true";
              chip.title = uiText("GATE_FUSION_TARGETS", { partners: formatList(sp.forPartners) });
            }
            chips.append(chip);
          }
          const extra = habitat.totalSpecies - habitat.sampleSpecies.length;
          if (extra > 0) chips.append(element("span", "cm-vs2-preview__chip cm-vs2-preview__chip--more", uiText("GATE_WILD_MORE", { count: extra })));
          const head = element("div", "cm-vs2-preview__habitat-head");
          if (gate.weather) head.append(skyLine(gate.weather));
          head.append(heading);
          previewHabitat.append(head, chips);
        } else {
          previewHabitat.hidden = true;
          previewHabitat.replaceChildren();
        }
      }
    }
    // Globe and carousel follow each other: a new choice centres its card with a
    // jelly pop, turns the globe to it, and springs the visor in.
    const chosen = block.selection.gateId ?? null;
    if (chosen !== shownGateId) {
      const previous = shownGateId;
      shownGateId = chosen;
      preview.dataset.selected = String(Boolean(chosen));
      if (chosen) {
        const button = buttons.get(chosen);
        centreCard(button);
        if (button && previous !== null) { button.dataset.pop = "false"; void button.offsetWidth; button.dataset.pop = "true"; }
        if (previous !== null) { preview.dataset.pop = "false"; void preview.offsetWidth; preview.dataset.pop = "true"; }
        worldPresentation?.focus?.(chosen, { animate: previous !== null && !reducedMotion() });
        // GOAL_CHAIN_20261211: the heading keeps one line and may cut the reason short on a phone, so a field
        // a new player's goal still holds says it whole, once, when it is picked (not when the screen opens on it).
        if (gatePainted && block.admission?.firstStepLock) {
          const Event = preview.ownerDocument?.defaultView?.CustomEvent ?? globalThis.CustomEvent;
          try { preview.dispatchEvent(new Event('cm-fx', { bubbles: true, detail: { kind: 'denied', text: goalLockLine(block.admission.firstStepLock) } })); } catch { /* optional */ }
        }
      }
    }
    gatePainted = true;
    if (!block.selection.gateId) {
      previewName.textContent = uiText("請選擇目的地");
      previewId.textContent = uiText("");
      previewImage.hidden = true;
      previewImage.removeAttribute('src');
      fee.textContent = uiText("—");
      delete fee.dataset.free;
      previewHabitat.hidden = true;
      previewHabitat.replaceChildren();
    }
    wallet.textContent = Number.isSafeInteger(block.walletBits) ? uiText("{bits} 位元幣", { bits: block.walletBits }) : "—";
    confirm.disabled = !block.canConfirm;
    admissionStatus.textContent = uiText(gateAdmissionMessage(block.admission));
    admissionStatus.hidden = !admissionStatus.textContent;
    admissionStatus.setAttribute("data-reason", block.admission?.reason ?? ""); // the padlock sticker rides on GATE_LOCKED (vs2Styles.css)
    admissionStatus.title = admissionStatus.textContent;
    admissionStatus.setAttribute("aria-label", admissionStatus.textContent);
    previewName.title = previewName.textContent;
    previewName.setAttribute("aria-label", previewName.textContent);
    worldPresentation?.render?.(frame);
  }

  if (!fallbackVisible && !(await ensureWorld())) fallbackVisible = true;
  applyViewMode();
  render(initial);
  return Object.freeze({
    render,
    inspect() {
      return Object.freeze({
        presentation: root.dataset.gatePresentation,
        fallbackReason: worldFailure?.message ?? null,
        world: worldPresentation?.getDiagnostics?.() ?? null
      });
    },
    dispose() {
      disposed = true;
      worldPresentation?.dispose?.();
      worldPresentation = null;
      buttons.clear();
      root.replaceChildren();
      root.className = "";
      delete root.dataset.uiAuthority;
      delete root.dataset.presentationMode;
      delete root.dataset.screen;
      delete root.dataset.gatePresentation;
      delete root.dataset.gateLayout;
    }
  });
}

/**
 * Hunt Loadout.
 *
 * Rebuilt for VS2-R2 onto the recovered original structure: five equipment
 * classes over a Shop-owned inventory. The four plugin positions stay in the
 * loadout runtime but have no rows here since 2026-12-21: no player can own a
 * plugin. The companion picker this replaces was a prototype and is no longer
 * on the Player Mode path.
 *
 * This is a NEUTRAL RUNTIME SHELL using the existing screen chrome. DOM screen UI
 * is Codex's lane; a P1R loadout family replaces this without a runtime change,
 * because it consumes only the published seam.
 */
export function createHuntLoadoutView({ root, source }) {
  const initial = source.getFrame();
  if (!initial?.huntLoadout) throw new Error("CHAMPIONSHIP_HUNT_LOADOUT_NOT_ACTIVE");
  const { body, footer, mode } = screenShell(root, {
    frame: initial,
    kicker: "HUNT",
    title: "狩獵設定",
    subtitle: "選擇攜帶的工具。",
    signal: "01"
  });
  root.dataset.loadoutAuthority = "ORIGINAL_STRUCTURE_ROM_VERIFIED";

  const gatePlate = element("section", "cm-vs2-destination");
  gatePlate.append(element("span", "cm-vs2-kicker", "目的地"));
  const gateName = element("strong", "cm-vs2-destination__name");
  const gateNumber = root.querySelector?.(".cm-vs2-signal") ?? null;
  const gateFee = element("span", "cm-vs2-destination__fee");
  gatePlate.append(gateName, gateFee);

  const equipmentList = element("div", "cm-vs2-loadout");
  equipmentList.setAttribute("role", "group");
  equipmentList.setAttribute("aria-label", uiText("Equipment classes"));
  // No plug-in rows (Owner 2026-12-21: 「這個外掛可不可以拿掉啊？」). The shop's plug-in tab became the
  // gachapon on 2026-10-29 and no save starts with a plug-in, so the four rows could only read 尚未持有.

  // Cyber Gachapon cartridges (Owner 2026-11-02): tap one to load it for this
  // hunt, tap it again to put it back in the bag. Hidden while none are held.
  const cartridgeList = element("div", "cm-vs2-loadout cm-vs2-loadout--gacha");
  cartridgeList.setAttribute("role", "group");
  cartridgeList.setAttribute("aria-label", uiText("狩獵戰術卡匣"));
  const cartridgeRow = element("div", "cm-vs2-loadout__row");
  const cartridgeOptions = element("div", "cm-vs2-loadout__options");
  cartridgeRow.append(element("span", "cm-vs2-loadout__label", "轉蛋卡匣"), cartridgeOptions);
  cartridgeList.append(cartridgeRow);
  cartridgeList.hidden = true;

  const entryStatus = element("p", "cm-vs2-status");
  entryStatus.setAttribute("role", "status");
  entryStatus.hidden = true;
  body.append(gatePlate, equipmentList, cartridgeList, entryStatus);
  const evidence = developerOnly(mode, "Five equipment classes and four plugin positions are ROM_VERIFIED. Native item and plugin effects use the existing Hunt runtime. The empty-loadout confirmation rule remains PRODUCT_AUTHORED; individual icon parity is incomplete.");
  if (evidence) body.append(evidence);

  const back = actionButton("返回選場");
  const begin = actionButton("開始狩獵", { primary: true });
  footer.append(back, begin);
  back.addEventListener("click", () => source.intents.leaveScreen());
  begin.addEventListener("click", () => { void source.intents.beginHunt(); });

  const classRows = new Map();
  const cartridgeButtons = new Map();

  function renderCartridges(slots = []) {
    cartridgeList.hidden = slots.length === 0;
    for (const [id, button] of cartridgeButtons) {
      if (!slots.some((slot) => slot.id === id)) { button.remove(); cartridgeButtons.delete(id); }
    }
    for (const slot of slots) {
      let button = cartridgeButtons.get(slot.id);
      if (!button) {
        button = element("button", "cm-vs2-loadout__option cm-vs2-loadout__option--gacha");
        button.type = "button";
        button.dataset.gachaChip = slot.id;
        button.dataset.rarity = slot.rarity;
        const art = slot.art ? { src: slot.art } : shopGoodsPresentation(slot.shopRecordIndex);
        if (art?.src) {
          const image = element("img", "cm-vs2-loadout__icon");
          image.src = art.src; image.alt = ""; image.loading = "lazy";
          button.append(image);
          button.dataset.hasArt = "true";
        }
        const effect = slot.effectLines?.[0];
        const effectText = element("span", "cm-vs2-loadout__effect");
        effectText.textContent = effect ? uiText(effect.text, effect.params) : "";
        button.append(element("span", "cm-vs2-loadout__name", slot.name), effectText, element("span", "cm-vs2-loadout__detail"));
        button.addEventListener("click", () => {
          const current = source.getFrame().huntLoadout?.gachaCartridges?.find((entry) => entry.id === slot.id);
          if (current?.armed) source.intents.gachaDisarmItem(slot.id); else source.intents.gachaArmItem(slot.id);
        });
        cartridgeButtons.set(slot.id, button);
        cartridgeOptions.append(button);
      }
      button.dataset.selected = String(slot.armed);
      button.setAttribute("aria-pressed", String(slot.armed));
      button.querySelector(".cm-vs2-loadout__detail").textContent = slot.armed ? uiText("已裝填") : uiText("持有 {n} 個", { n: slot.owned });
    }
  }

  /** One row per recovered equipment class. Empty is empty, never disabled. */
  function renderClass(entry, selected) {
    let row = classRows.get(entry.equipmentClass);
    if (!row) {
      row = element("div", "cm-vs2-loadout__row");
      row.dataset.equipmentClass = entry.equipmentClass;
      const classNames = { ROPE: '繩索', SHOT: '射擊', WIRE: '鋼索', ENTRAP: '誘引道具', DAMAGE_TRAP: '傷害陷阱' };
      const label = element("span", "cm-vs2-loadout__label", classNames[entry.equipmentClass] ?? entry.equipmentClass.replace(/_/g, " "));
      const options = element("div", "cm-vs2-loadout__options");
      row.append(label, options);
      classRows.set(entry.equipmentClass, { row, options, buttons: new Map() });
      equipmentList.append(row);
      row = classRows.get(entry.equipmentClass);
    }
    if (entry.items.length === 0) {
      row.options.replaceChildren(element("span", "cm-vs2-loadout__empty", "尚未持有"));
      return;
    }
    for (const item of entry.items) {
      let button = row.buttons.get(item.itemId);
      if (!button) {
        button = element("button", "cm-vs2-loadout__option");
        button.type = "button";
        button.dataset.itemId = item.itemId;
        appendEquipmentIcon(button, item.itemId);
        button.append(element("span", "cm-vs2-loadout__name", item.displayName));
        // Quantity for the countable classes; durability for the rope.
        const detail = entry.countable
          ? `x${item.quantity}`
          : (item.durability === null ? "" : `${entry.statLabel} ${item.durability}`);
        if (detail) button.append(element("span", "cm-vs2-loadout__detail", detail));
        button.addEventListener("click", () => {
          const current = source.getFrame().huntLoadout.selectedEquipment
            .find((slot) => slot.equipmentClass === entry.equipmentClass);
          // Tapping the equipped item clears the class. Nothing must be equipped.
          source.intents.selectEquipment(entry.equipmentClass, current?.itemId === item.itemId ? null : item.itemId);
        });
        row.buttons.set(item.itemId, button);
        row.options.append(button);
      }
      const isSelected = selected?.itemId === item.itemId;
      button.dataset.selected = String(isSelected);
      button.setAttribute("aria-pressed", String(isSelected));
    }
  }

  function render(frame) {
    const block = frame.huntLoadout;
    if (!block) return;
    gateName.textContent = uiText(block.gate?.displayName ?? "");
    if (gateNumber && Number.isInteger(block.gate?.ordinal)) gateNumber.textContent = String(block.gate.ordinal).padStart(2, "0");
    gateFee.textContent = block.admission
      ? uiText("入場費 {fee} 位元幣 · 持有 {wallet} 位元幣", { fee: block.admission.chargeBits, wallet: block.admission.walletBits }) : "";
    for (const entry of block.availableEquipment) {
      const selected = block.selectedEquipment.find((slot) => slot.equipmentClass === entry.equipmentClass);
      renderClass(entry, selected);
    }
    renderCartridges(block.gachaCartridges ?? []);
    begin.disabled = !block.canBegin;
    const admissionMessage = gateAdmissionMessage(block.admission);
    const entryError = block.entryError === "INSUFFICIENT_FUNDS" && block.admission?.canEnter ? null : block.entryError;
    entryStatus.textContent = uiText(admissionMessage || (!entryError ? "" : entryError === "HUNT_ENTRY_LEGACY_HISTORY_UNKNOWN"
      ? "此存檔缺少狩獵歷史，暫時無法進入狩獵。"
      : "狩獵進場未完成，遊戲狀態已保留。請重試。"));
    entryStatus.hidden = !entryStatus.textContent;
  }

  render(initial);
  return Object.freeze({
    render,
    dispose() {
      classRows.clear();
      cartridgeButtons.clear();
      root.replaceChildren();
      root.className = "";
      delete root.dataset.uiAuthority;
      delete root.dataset.presentationMode;
      delete root.dataset.screen;
      delete root.dataset.loadoutAuthority;
    }
  });
}

// Without an injected watchdog the view keeps a plain deadline, which is what
// every Hunt load had before slow links were told apart from stalled ones.
function fixedDeadlineWatchdog({ onExpire, maxMs }) {
  let state = 'WAITING';
  const timer = setTimeout(() => { if (state === 'WAITING') { state = 'TOO_LONG'; onExpire(state); } }, maxMs);
  return { activity() {}, stop() { if (state === 'WAITING') state = 'STOPPED'; clearTimeout(timer); }, state: () => state };
}

/** One round fewer of the same gun is a shot; the newest impact says whether it struck. This screen paints on changes, not every tick. */
export function huntShotSounds(before, gun, objects = []) {
  if (!before || !gun || before.itemId !== gun.itemId || !(gun.quantity < before.quantity)) return [];
  const impacts = objects.filter((object) => object.kind === "SHOT_IMPACT");
  const newest = Math.max(...impacts.map((impact) => impact.remaining));
  return impacts.some((impact) => impact.hit && impact.remaining === newest) ? ["shot", "struck"] : ["shot"];
}

export async function createHuntFieldView({ root, source, mountField, watchLoad = null,
  stallTimeoutMs = 30000, maxLoadMs = 240000, slowNoticeMs = 8000 }) {
  if (typeof mountField !== "function") throw new TypeError("The Hunt field view requires the published field mounter");
  const frame = source.getFrame();
  const block = frame.huntField;
  if (!block) throw new Error("CHAMPIONSHIP_HUNT_FIELD_NOT_ACTIVE");
  const mode = presentationMode();

  root.replaceChildren();
  root.className = "cm-vs2-root cm-vs2-root--field";
  root.dataset.uiAuthority = VS2_UI_AUTHORITY;
  root.dataset.presentationMode = mode;
  root.dataset.screen = frame.screen;

  const shell = element("section", "cm-vs2-field");
  shell.setAttribute("aria-label", uiText("Hunt field"));
  const hud = element("header", "cm-vs2-hud");
  const hudSignal = element("span", "cm-vs2-hud__signal");
  hudSignal.setAttribute("aria-hidden", "true");
  const hudCopy = element("div", "cm-vs2-hud__copy");
  const gateName = element("strong", "cm-vs2-hud__gate", uiText(block.hud.gateName ?? ""));
  const companion = element("span", "cm-vs2-hud__companion", block.hud.companionName ?? "");
  // The cartridges this hunt started with ride the gate row, the partner the
  // rare lure called rides the clock row, so the HUD keeps its two lines.
  const gachaIcons = element("span", "cm-vs2-hud__gacha");
  const gachaLure = element("span", "cm-vs2-hud__gacha-lure");
  gachaIcons.hidden = gachaLure.hidden = true;
  let gachaKey = "";
  function paintGachaLine(gacha) {
    const key = JSON.stringify(gacha ?? null);
    if (key === gachaKey) return;
    gachaKey = key;
    gachaIcons.replaceChildren();
    for (const chip of gacha?.boosts ?? []) {
      const art = chip.art ? { src: chip.art } : shopGoodsPresentation(chip.shopRecordIndex);
      if (!art?.src) continue;
      const image = element("img", "cm-vs2-hud__gacha-icon");
      image.src = art.src; image.alt = uiText(chip.name); image.title = uiText(chip.name);
      gachaIcons.append(image);
    }
    gachaIcons.hidden = gachaIcons.childElementCount === 0;
    gachaLure.textContent = gacha?.rareLure ? uiText("誘餌引來：{name}", { name: uiText(gacha.rareLure.name ?? "") }) : "";
    gachaLure.hidden = !gacha?.rareLure;
    // Owner 2026-11-10: the chrono key, while one sits in the bag.
    const chrono = gacha?.chrono;
    chronoKey.hidden = !chrono || chrono.owned < 1;
    chronoKey.textContent = chrono ? uiText("時鐘 +{n} 秒（{owned}）", { n: chrono.seconds, owned: chrono.owned }) : "";
  }
  const chronoKey = element("button", "cm-vs2-hud__chrono");
  chronoKey.type = "button";
  chronoKey.hidden = true;
  chronoKey.addEventListener("click", (event) => { event.stopPropagation(); source.intents.useHuntChrono?.(); });
  paintGachaLine(block.hud.gacha);
  const gateRow = element("span", "cm-vs2-hud__row");
  const clockRow = element("span", "cm-vs2-hud__row");
  gateRow.append(gateName, gachaIcons);
  clockRow.append(companion, gachaLure, chronoKey);
  hudCopy.append(gateRow, clockRow);
  const exit = actionButton("返回牧場");
  exit.classList.add("cm-vs2-hud__exit");
  hud.append(hudSignal, hudCopy, exit);

  const viewport = element("div", "cm-vs2-field__viewport");
  viewport.append(element("span", "cm-vs2-field__corner cm-vs2-field__corner--a"), element("span", "cm-vs2-field__corner cm-vs2-field__corner--b"));
  const fieldHost = element("div", "cm-vs2-field__canvas");
  fieldHost.setAttribute("aria-busy", "true");
  fieldHost.setAttribute("aria-label", uiText("Exploration field. Drag empty ground to look around. Touch a creature to select it."));
  viewport.append(fieldHost);
  // HD-2D ambience over the field (Owner 2026-10-27): a diorama vignette in the
  // biome's light and a few drifting particles; it never takes input.
  const ambience = mountAmbience(viewport, { theme: ambienceTheme(block.hud.biomeId, 'sun', block.hud.weather) });
  viewport.dataset.biome = block.hud.biomeId ?? '';
  // Loading reads as a sentence, a bar once the download size is known, and a
  // note if it is slow. The status role only speaks at whole tens of percent.
  const loading = element('div', 'cm-vs2-field__loading');
  loading.setAttribute('role', 'status');
  const loadingText = element('p', 'cm-vs2-field__loading-text', '正在準備狩獵場…');
  const loadingBar = element('span', 'cm-vs2-field__progress');
  loadingBar.setAttribute('role', 'progressbar');
  loadingBar.setAttribute('aria-label', uiText('狩獵場下載進度'));
  loadingBar.setAttribute('aria-valuemin', '0');
  loadingBar.setAttribute('aria-valuemax', '100');
  loadingBar.hidden = true;
  const loadingFill = element('span', 'cm-vs2-field__progress-fill');
  loadingBar.append(loadingFill);
  const loadingBytes = element('p', 'cm-vs2-field__loading-bytes');
  loadingBytes.setAttribute('aria-hidden', 'true');
  loadingBytes.hidden = true;
  const loadingNote = element('p', 'cm-vs2-field__loading-note');
  loadingNote.hidden = true;
  // Owner 2026-10-27: the loading screen is a compact dashboard -- where, how
  // long, a partner walking the bar -- not a stack of panels.
  const loadingTitle = element('p', 'cm-vs2-field__loading-title');
  const loadingGate = element('strong', 'cm-vs2-field__loading-gate', uiText(block.hud.gateName ?? ''));
  const loadingLimit = element('span', 'cm-vs2-field__loading-limit');
  loadingTitle.append(loadingGate, loadingLimit);
  const walkLane = element('span', 'cm-vs2-field__walk-lane');
  walkLane.setAttribute('aria-hidden', 'true');
  loading.append(loadingTitle, walkLane, loadingText, loadingBar, loadingBytes, loadingNote);
  viewport.append(loading);
  const walker = frame.tutorial ? null : mountLoadingWalker(walkLane);
  // Ceremony (2026-10-15): 傳送門連線 covers the download and opens onto the
  // live field. It decorates the entry the app has already made; the field
  // runs underneath from its first frame, and a tap settles it.
  const entryEnv = ceremonyEnvironment();
  const entryStarted = performance.now();
  let entryTimer = null;
  // mm:ss of real seconds in a real-time hunt, hh:mm of the hunt clock otherwise (Owner 2026-11-10).
  const clockText = (n) => `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;
  const remainingText = (minutes) => minutes == null ? '' : uiText('限時 {time}', {
    time: `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}` });
  const entryGate = uiText(block.hud.gateName ?? '');
  loadingGate.textContent = entryGate;
  loadingLimit.textContent = remainingText(block.hud.time?.remainingSeconds ?? block.hud.time?.remainingMinutes);
  let entry = frame.tutorial ? null : playCeremony({ host: viewport, kind: 'gate-entry', cue: 'gate', autoDismiss: false,
    label: uiText('傳送門連線：{gate}', { gate: entryGate }),
    build: (stage, env) => buildGateEntry(stage, env, { kicker: uiText('傳送門連線'), gateName: entryGate,
      meta: remainingText(block.hud.time?.remainingSeconds ?? block.hud.time?.remainingMinutes), hint: uiText('輕觸略過') }) });
  const closeEntry = () => { clearTimeout(entryTimer); entryTimer = null; entry?.dispose(); entry = null; walker?.dispose(); };
  const replay = (node, key) => { node.dataset[key] = 'false'; void node.offsetWidth; node.dataset[key] = 'true'; };
  // The orb is the portal: the download charges it (its rings speed up and draw
  // in), and when the field is ready it splits open onto the live field.
  const portalCharge = (value) => viewport.style.setProperty('--portal-progress', String(Math.max(0, Math.min(1, value))));
  portalCharge(0);
  function breachEntry() {
    const node = entry?.element;
    if (!node || entryEnv.reduced) { entry?.dismiss(); walker?.dispose(); return; }
    portalCharge(1);
    node.dataset.breach = 'true';
    viewport.dataset.entering = 'true';
    const Event = viewport.ownerDocument?.defaultView?.CustomEvent ?? globalThis.CustomEvent;
    try { viewport.dispatchEvent(new Event('cm-fx', { bubbles: true, detail: { kind: 'open' } })); } catch { /* optional */ }
    entryTimer = setTimeout(() => {
      entryTimer = null;
      closeEntry();
      setTimeout(() => { delete viewport.dataset.entering; }, 160);
    }, 900); // the breach in screenLayout.css runs 900 ms (Owner 2026-10-27: make it unmistakable)
  }
  // 捕獲成功: a toast over the live field when a catch lands on the card.
  const seenCaptures = new Set((block.hud.onCard ?? []).map((entry) => entry.wildId));
  let captureToast = null;
  // A lure -> disable -> rope chain (OWNER_APPROVED_ADAPTATION 2026-10-28)
  // crowns the catch; its bonus bits are credited by the Home commit.
  const COMBO_KICKERS = { PERFECT: '完美連攜捕獲！', GOOD: '連攜捕獲！' };
  function announceCapture(caught, total) {
    captureToast?.dispose();
    replay(viewport, 'shake');
    const combo = caught.combo;
    const kicker = COMBO_KICKERS[combo?.rank] ?? (combo?.imprint ? '數據拓印成功！' : '捕獲成功');
    const chip = combo?.bits ? uiText('連攜獎勵 +{bits} 位元幣 · 回牧場時入帳', { bits: combo.bits }) : uiText('已收入記憶卡 · {count}', { count: total });
    if (combo?.rank) viewport.dataset.combo = combo.rank; else delete viewport.dataset.combo;
    captureToast = playCeremony({ host: viewport, kind: 'capture', cue: 'capture',
      build: (stage, env) => buildCapture(stage, env, { kicker: uiText(kicker), name: caught.name ?? '', chip }),
      onDone: () => { captureToast = null; delete viewport.dataset.combo; } });
  }
  // No target readout (Owner 2026-11-03): the analyzer plug-ins became gacha
  // chips, so the 「輕觸夥伴查看」 capsule and its all-??? card are gone. A tap on
  // a partner belongs to the tool in hand (rope, shot, lure, hand).
  const pluginHud=element('aside','cm-hunt-plugin-hud');
  const memory=element('span','cm-hunt-memory');memory.hidden=true;memory.setAttribute('aria-label',uiText('記憶卡容量'));
  const radar=element('div','cm-hunt-radar');radar.hidden=true;radar.setAttribute('role','img');radar.setAttribute('aria-label',uiText('狩獵雷達'));
  pluginHud.append(memory,radar);
  const toolbar = toolbarShell(block.toolbar, mode);
  // Tactical dock (Owner 2026-10-28): hand and rope stay put, the other tools
  // ride a belt that scrolls sideways (huntTacticalDock.js). Outside the arcade
  // skin the belt has no box, so every theme keeps one row in the same order.
  const tools = element("nav","cm-hunt-tools");
  tools.setAttribute("aria-label",uiText("狩獵工具"));
  tools.dataset.dock = "tactical";
  const belt = element("div","cm-hunt-dock__belt");
  belt.setAttribute("role","group");
  belt.setAttribute("aria-label",uiText("戰術道具"));
  const toolButtons = new Map();
  for (const tool of block.toolState?.tools ?? []) {
    const button = actionButton(tool.label);
    button.disabled = true;
    // The original shows these as icons on the same hexagon plate the care rail
    // uses, not as words. `data-tool` names which glyph; the skin paints it and
    // the label stays in the DOM for assistive technology.
    button.dataset.tool = tool.id;
    const fixed = tool.id === "HAND" || tool.id === "ROPE";
    button.dataset.slot = tool.id === "ROPE" ? "primary" : tool.id === "HAND" ? "hand" : "belt";
    if (huntDockDeployable(tool.id)) button.dataset.deploy = "drag";
    renderHuntTool(button, tool);
    const tag = element("span", "cm-hunt-dock__tag", HUNT_DOCK_TOOL_TAGS[tool.id] ?? "道具");
    tag.setAttribute("aria-hidden", "true");
    button.append(tag);
    button.setAttribute("aria-pressed",String(block.toolState.activeTool===tool.id));
    let checkpoint=null;
    button.addEventListener("pointerdown",()=>{checkpoint=source.getFrame().tutorial?.checkpoint??null;});
    button.addEventListener("keydown",()=>{checkpoint=source.getFrame().tutorial?.checkpoint??null;});
    button.addEventListener("click",()=>{
      replay(button,"pop");
      // Every rope snapped: the rope key buys five more on the spot (HUNT_TOOL_TIERS_20261103).
      if(tool.id==="ROPE"&&button.dataset.exhausted==="true"){
        fx(source.intents.buyEmergencyHuntRopes?.()?.ok?"snap":"denied");
        return;
      }
      source.intents.selectHuntTool(tool.id,checkpoint);});
    if (tool.id === "ROPE") {
      // The rope in hand: how many are left (corner badge) and how worn this one is.
      const stock = element("span", "cm-hunt-rope-stock");
      stock.setAttribute("aria-hidden", "true");
      const wear = element("span", "cm-hunt-rope-wear");
      wear.setAttribute("aria-hidden", "true");
      wear.append(element("i"));
      button.append(stock, wear);
    }
    toolButtons.set(tool.id,button);
    if (fixed) tools.append(button);
    else { if (belt.parentNode !== tools) tools.append(belt); belt.append(button); }
  }
  // Spare ropes (OWNER_APPROVED_ADAPTATION 2026-10-28): a broken rope overheats
  // for this hunt, so a second owned rope can be swapped in on the spot. The
  // arcade dock wears it as the rope slot's corner tag.
  const ropeSwap = actionButton('⇄');
  ropeSwap.classList.add('cm-hunt-rope-swap');
  ropeSwap.hidden = true;
  ropeSwap.setAttribute('aria-label', uiText('切換繩索'));
  const swapRole = element('span', 'cm-hunt-rope-swap__role'), swapName = element('span', 'cm-hunt-rope-swap__name'), swapMark = element('span', 'cm-hunt-rope-swap__mark', '⇄');
  swapRole.setAttribute('aria-hidden', 'true');
  ropeSwap.replaceChildren(swapRole, swapName, swapMark);
  ropeSwap.addEventListener('click', () => { replay(ropeSwap, 'pop'); source.intents.cycleHuntRope?.(); });
  if (block.toolState) tools.append(ropeSwap);
  const movementHint = element("p", "cm-vs2-field__hint", "拖曳地面移動視野 · 目標倒地後輕觸抓取");
  const info = element('div', 'cm-hunt-info');
  info.append(pluginHud);
  // display:contents in legacy; one scrollable controls column when wide.
  const controlsPanel = element('aside', 'cm-hunt-controls-panel');
  controlsPanel.append(info, movementHint);
  if(block.toolState) controlsPanel.append(tools);
  shell.append(viewport, hud, controlsPanel);
  if (mode === VS2_PRESENTATION_MODES.DEVELOPER) shell.append(toolbar);
  root.append(shell);

  // Drag-to-deploy: a lure or trap dragged up off the belt lands where the
  // finger lifts, through the field's own tap path. Not during the tutorial,
  // whose gestures are scripted.
  let field = null, deployHint = null, latestFrame = frame;
  // A rope count that drops in hand is a snap: spark the rope key once (HUNT_TOOL_TIERS_20261103).
  let ropeSeen = null;
  function paintRopeKey(button, tool) {
    const stock = tool.stock ?? 0, wear = Math.max(0, Math.min(1, tool.wear ?? 0));
    button.dataset.exhausted = String(Boolean(tool.exhausted));
    button.dataset.refillLabel = uiText("補 5 根");
    button.dataset.swapping = String(Boolean(tool.swapping));
    const badge = button.querySelector(".cm-hunt-rope-stock"), bar = button.querySelector(".cm-hunt-rope-wear");
    if (badge) badge.textContent = `×${stock}`;
    if (bar) {
      bar.style.setProperty("--wear", wear.toFixed(3));
      bar.dataset.level = wear <= 0.25 ? "low" : wear <= 0.6 ? "worn" : "fresh";
      bar.hidden = stock <= 0;
    }
    button.setAttribute("aria-label", tool.exhausted
      ? uiText("繩索耗盡，緊急補充 5 根（{bits} 位元幣）", { bits: (tool.emergencyBits ?? 0).toLocaleString("en-US") })
      : uiText("繩索：{name}，剩 {n} 根，這根還有 {pct}%", { name: uiText(tool.ropeLabel ?? tool.ropeName ?? tool.label), n: stock, pct: Math.round(wear * 100) }));
    // Same rope, one fewer; or the last of a colour snapped and the next colour came in.
    const snapped = ropeSeen && ((ropeSeen.itemId === tool.itemId && stock < ropeSeen.stock)
      || (ropeSeen.itemId !== tool.itemId && ropeSeen.stock === 1 && latestFrame?.huntField?.toolState?.notice === "ROPE_SWITCHED"));
    if (snapped) {
      replay(button, "snap");
      const burst = element("span", "cm-hunt-rope-snap", uiText("啪嚓！"));
      burst.setAttribute("aria-hidden", "true");
      button.append(burst);
      setTimeout(() => burst.remove(), 900);
      fx("snapped");
    }
    ropeSeen = { itemId: tool.itemId, stock };
  }
  const fieldIsLive = () => Boolean(field && field.isPlayable !== false && typeof field.deployAt === 'function');
  const overField = (x, y) => {
    const hit = root.ownerDocument?.elementFromPoint?.(x, y);
    return Boolean(hit && fieldHost.contains(hit) && !tools.contains(hit));
  };
  const deployName = (toolId) => {
    const tool = latestFrame?.huntField?.toolState?.tools?.find((t) => t.id === toolId);
    return tool ? uiText(tool.label) : '';
  };
  const dock = block.toolState ? mountHuntTacticalDock({ dock: tools, belt, layer: shell,
    isWide: () => Boolean(root.ownerDocument?.body?.hasAttribute('data-hunt-wide')),
    enabled: () => fieldIsLive() && !source.getFrame().tutorial,
    canDeployAt: (x, y) => fieldIsLive() && overField(x, y) && field.canDeployAt(x, y),
    onDeployStart: ({ tool }) => {
      const state = source.getFrame().huntField?.toolState;
      if (state?.activeTool !== tool) source.intents.selectHuntTool(tool, source.getFrame().tutorial?.checkpoint ?? null);
      viewport.dataset.deploying = 'true';
    },
    onDeployMove: ({ tool, valid }) => {
      deployHint = { text: uiText(valid ? '放開手指部署：{item}' : '這裡無法部署 · 拖到地面上', { item: deployName(tool) }), valid };
      paintHint(latestFrame);
    },
    onDeploy: ({ clientX, clientY }) => fieldIsLive() && field.deployAt(clientX, clientY),
    onDeployEnd: ({ placed, dropped }) => {
      delete viewport.dataset.deploying; deployHint = null;
      if (dropped) fx(placed ? 'snap' : 'denied');
      paintHint(latestFrame);
    } }) : null;
  function fx(kind) {
    const Event = viewport.ownerDocument?.defaultView?.CustomEvent ?? globalThis.CustomEvent;
    try { viewport.dispatchEvent(new Event('cm-fx', { bubbles: true, detail: { kind } })); } catch { /* optional */ }
  }

  const load = new AbortController();
  let expired = null;
  exit.addEventListener("click", () => {
    // The native controller can refuse return while card insertion is active.
    // Keep the live scene's textures until the router actually accepts exit.
    source.intents.exitHunt();
    if (source.getFrame().screen === 'HUNT_FIELD') return;
    // Only a field still loading is cancelled here (so Home can open if a request hangs).
    // A mounted field keeps drawing under the hunt end gate until the router disposes this
    // view, which aborts and tears the scene down together. Aborting it here released the
    // wilds' textures (the roster and asset scope follow this signal) while they were still
    // drawn: Pixi threw on every frame of the gate, which stopped the shared ticker and left
    // the next screens frozen (memory audit 2026-11-17).
    if (fieldHost.getAttribute('aria-busy') !== 'true') return;
    loadingText.textContent = uiText('正在返回牧場…');
    loadingBar.hidden = true;
    loadingBytes.hidden = true;
    loadingNote.hidden = true;
    exit.disabled = true;
    load.abort();
  });
  // Network time belongs to this view, not to the native Hunt timer. Releasing
  // the mount queue on cancellation also lets Home open if a request hangs.
  // A slow link keeps loading as long as bytes keep arriving; only a load that
  // has stopped moving (or run past the outer limit) is given up.
  const cancelled = new Promise(resolve => load.signal.addEventListener('abort', () => resolve(null), { once: true }));
  const onExpire = (reason) => { expired = reason; load.abort(); };
  const watchdog = watchLoad?.({ onExpire, stallMs: stallTimeoutMs, maxMs: maxLoadMs })
    ?? fixedDeadlineWatchdog({ onExpire, maxMs: maxLoadMs });
  // A server that sends the file size gets a percentage. One that streams
  // without it (the local development server) gets the bytes received so far
  // and a bar that only says "moving"; neither invents a number.
  let spokenStep = null;
  // Every byte is here but the field is still being built (models, textures): say so instead of
  // a percentage that stopped, and do not blame the network (seen 2026-12-16: 8.6 / 8.6 MB, 90%).
  let downloaded = false;
  const slowNote = () => uiText(downloaded ? '下載好了，場地佈置中；也可以先返回牧場。' : '網路較慢，仍在下載中；也可以先返回牧場。');
  const sizeText = (bytes) => (bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);
  function showProgress(progress) {
    watchdog.activity();
    if (!(progress?.loaded > 0) || load.signal.aborted) return;
    loadingBar.hidden = false;
    loadingBar.dataset.loadedBytes = String(progress.loaded);
    // The byte count is for the eyes only; the status line speaks in steps.
    loadingBytes.hidden = false;
    let step, text;
    if (progress.total > 0) {
      const percent = Math.max(0, Math.min(99, Math.floor(progress.loaded / progress.total * 100)));
      loadingBar.removeAttribute('data-indeterminate');
      loadingFill.style.width = `${percent}%`;
      loadingBar.setAttribute('aria-valuenow', String(percent));
      loadingBytes.textContent = `${sizeText(progress.loaded)} / ${sizeText(progress.total)}`;
      walker?.setProgress(percent / 100);
      portalCharge(percent / 100);
      const done = progress.loaded >= progress.total;
      step = done ? 'placing' : `p${Math.floor(percent / 10)}`;
      text = done ? uiText('下載完成，正在佈置狩獵場…') : uiText('正在下載狩獵場 {percent}%', { percent: Math.floor(percent / 10) * 10 });
      if (done !== downloaded) { downloaded = done; if (!loadingNote.hidden) loadingNote.textContent = slowNote(); }
    } else {
      loadingBar.dataset.indeterminate = 'true';
      loadingFill.style.removeProperty('width');
      loadingBar.removeAttribute('aria-valuenow');
      loadingBytes.textContent = uiText('已下載 {size}', { size: sizeText(progress.loaded) });
      walker?.setProgress(null);
      step = 'bytes';
      text = uiText('正在下載狩獵場…');
    }
    if (step !== spokenStep) { spokenStep = step; loadingText.textContent = text; }
  }
  // Any finished download also counts as the load being alive.
  let resources = null;
  try {
    resources = new PerformanceObserver(() => watchdog.activity());
    resources.observe({ type: 'resource' });
  } catch { resources = null; }
  const slowNotice = setTimeout(() => {
    if (fieldHost.getAttribute('aria-busy') !== 'true' || load.signal.aborted) return;
    loadingNote.textContent = slowNote();
    loadingNote.hidden = false;
  }, slowNoticeMs);
  try {
    const pending = Promise.resolve().then(() => mountField({ host: fieldHost, source, signal: load.signal,
    onProgress: showProgress,
    // Tutorial positions are a read-only render projection, never a progression input.
    onActorFrame:mode===VS2_PRESENTATION_MODES.DEVELOPER||frame.tutorial
      ? (positions,toolState)=>{fieldHost.dataset.wildScreenPositions=JSON.stringify(positions);
        fieldHost.dataset.huntToolState=JSON.stringify(toolState);} : null }));
    // A late result belongs to the abandoned view even if another Hunt is open.
    field = await Promise.race([pending.then(result => {
      if (load.signal.aborted) { result?.dispose?.(); return null; }
      return result;
    }), cancelled]);
  } catch (error) {
    closeEntry();
    ambience.dispose();
    dock?.dispose();
    throw error;
  } finally {
    watchdog.stop();
    resources?.disconnect();
    clearTimeout(slowNotice);
  }
  if (!field && load.signal.aborted) {
    closeEntry();
    fieldHost.setAttribute('aria-busy', 'false');
    if (expired) {
      loadingText.textContent = uiText(expired === 'STALLED'
        ? '狩獵場下載沒有回應，請返回牧場後再試一次。'
        : '狩獵場載入時間過長，請返回牧場後再試一次。');
      loadingBar.hidden = true;
      loadingBytes.hidden = true;
      loadingNote.hidden = true;
    }
    return Object.freeze({ isPlayable: false, render() {}, dispose() { closeEntry(); ambience.dispose(); dock?.dispose(); load.abort(); shell.remove(); } });
  }
  if (!field || typeof field.render !== "function" || typeof field.dispose !== "function") {
    throw new TypeError("Published field presenter must expose render(frame) and dispose()");
  }
  fieldHost.setAttribute('aria-busy', 'false');
  loading.remove();
  if (!entry) walker?.dispose();
  if (entry) {
    const hold = entryEnv.reduced ? 0 : Math.max(0, CEREMONY_TIMING['gate-entry'].minHold - (performance.now() - entryStarted));
    walker?.setProgress(1);
    entryTimer = setTimeout(() => { entryTimer = null; breachEntry(); }, hold);
  }

  // A notice (the rope broke, the card is full) is feedback and always shows;
  // an instruction names the tool in hand and is a hint the compact HUD may
  // leave out. A lift off the dock speaks for itself while it lasts.
  const NOTICES={OVER_CAPACITY:"記憶卡容量不足",ROPE_BROKEN:"繩索斷了",ON_CARD:"已收入記憶卡",EMPTY:"道具已用完",
    BLOCKED_TERRAIN:"無法放在這個位置",FOOD_POOL_FULL:"場上的肉餌已滿",TOOL_POOL_FULL:"場上的道具已滿",
    // Rope roles, combos and overheat (2026-10-28).
    ROPE_TOO_HEAVY:"繩索出力過大，請換用輕型捕捉繩！",ROPE_TOO_WEAK:"這條繩索拉不動這個階段，請換用更高階的繩索",
    ROPE_FRAGILE:"克隆繩：清醒的夥伴容易掙斷，先用陷阱、睡眠彈或肉餌",RAGE_GUARD:"狂暴警戒中：先用連發槍、肉餌或陷阱破防",
    GUARD_BROKEN:"狂暴警戒已解除！",ROPE_OVERHEATED:"繩索纏繞冷卻中 · 切換備用繩索或稍候",PERFECT_COMBO:"完美連攜捕獲！",
    GOOD_COMBO:"連攜捕獲！",DATA_IMPRINT:"數據拓印成功！",ROPE_SWITCHED:"已切換繩索",SURE_CAPTURE:"量子必中鋼索：一擊捕獲！",
    // 連獵 (the hunter keystone, JOURNEY_MAIN_LINE_TAMER_ENDGAME_20261208 Batch B).
    CHAIN_HUNT:"連獵！時間 +5 秒",
    // Why a rope loop failed (HUNT_ROPE_FEEDBACK_20261211); the original shape rule is unchanged.
    ROPE_STROKE_SLOW:"太慢了！一筆快速畫一圈",ROPE_STROKE_SMALL:"圈太小了！畫大一點",ROPE_STROKE_OPEN:"要繞完一整圈",
    ROPE_STROKE_SHAPE:"圈歪了！畫圓一點",ROPE_STROKE_MISS:"沒圈到！把目標圈在中間",
    // Counted ropes (HUNT_TOOL_TIERS_20261103).
    ROPE_REPLACED:"啪嚓！繩索拉斷了 · 已換上新繩索（剩 {n} 根）",ROPE_EXHAUSTED:"繩索耗盡 · 點繩索鍵緊急補充 5 根（{bits} 位元幣）"};
  const INSTRUCTIONS={ROPE:"快速畫圈綑綁：{item} · 按住目標拉動繩索",SHOT:"按住目標射擊：{item}",WIRE:"拖曳拉出鋼索：{item} · 放手完成",
    MEAT:"點擊地面部署：{item}",DECOY:"點擊地面部署：{item} · 再輕觸指定移動方向",LIGHT:"點擊地面部署：{item} · 夜間吸引目標",
    CAPTURE_TRAP:"點擊地面部署：{item} · 困住後切【捕獲移動】收取",BOMB:"點擊地面部署：{item}",MINE:"點擊地面部署：{item} · 目標經過時引爆"};
  function paintHint(nextFrame) {
    const state = nextFrame?.huntField?.toolState;
    if (!state) return;
    const notice = state.notice && Object.hasOwn(NOTICES, state.notice) ? state.notice : null;
    const selectedTool = state.tools.find(t => t.id === state.activeTool);
    let kind = notice ? "notice" : "instruction", text;
    if (deployHint) { kind = deployHint.valid ? "deploy" : "notice"; text = deployHint.text; }
    else if (notice) {
      const ropeTool = state.tools.find(t => t.id === 'ROPE');
      text = uiText(NOTICES[notice], { n: ropeTool?.stock ?? 0, bits: (ropeTool?.emergencyBits ?? 0).toLocaleString('en-US') });
    }
    else {
      const template = INSTRUCTIONS[selectedTool?.subtype ?? selectedTool?.id];
      const item = uiText(selectedTool?.id === 'ROPE' ? selectedTool.ropeLabel ?? selectedTool.label : selectedTool?.label ?? '');
      text = template ? uiText(template, { item }) : uiText("拖曳地面移動視野 · 目標倒地後輕觸抓取");
    }
    movementHint.dataset.kind = kind;
    if (notice && !deployHint) movementHint.dataset.notice = notice; else delete movementHint.dataset.notice;
    if (selectedTool) movementHint.dataset.hintTool = selectedTool.id; else delete movementHint.dataset.hintTool;
    if (movementHint.textContent !== text) movementHint.textContent = text;
  }

  let lastBeat = null, gunSeen = null;
  function render(nextFrame) {
    const next = nextFrame?.huntField;
    if (!next) return;
    exit.disabled = !next.hud.exitAvailable;
    gateName.textContent = uiText(next.hud.gateName ?? "");
    paintGachaLine(next.hud.gacha);
    const remaining=next.hud.time?.remainingMinutes, seconds=next.hud.time?.remainingSeconds;
    companion.textContent = uiText(remaining == null ? next.hud.companionName ?? "" :
      uiText('剩餘 {time}', { time: clockText(seconds ?? remaining) }));
    // The last ten seconds tick; the half-minute mark ticks once.
    const beat = seconds == null || nextFrame.tutorial || field?.isPlayable === false ? null : Math.ceil(seconds);
    if (beat !== null && beat !== lastBeat) {
      if (lastBeat !== null && beat > 0 && beat < lastBeat && (beat <= 10 || (beat <= 30 && lastBeat > 30))) fx("hurry");
      lastBeat = beat;
    }
    const gun = next.toolState?.tools.find((tool) => tool.id === "SHOT") ?? null;
    for (const kind of huntShotSounds(gunSeen, gun, next.toolState?.objects)) fx(kind);
    gunSeen = gun && { itemId: gun.itemId, quantity: gun.quantity };
    // The last hour of the field's clock (the last 30 s of a real-time hunt) beats amber, then red.
    hud.dataset.urgent = remaining == null ? 'false' : seconds != null ? (seconds <= 10 ? 'critical' : seconds < 30 ? 'warning' : 'false')
      : remaining <= 15 ? 'critical' : remaining < 60 ? 'warning' : 'false';
    const onCard = next.hud.onCard ?? [];
    for (const caught of onCard) {
      if (seenCaptures.has(caught.wildId)) continue;
      seenCaptures.add(caught.wildId);
      // The scripted tutorial speaks for itself at this moment.
      if (!nextFrame.tutorial) announceCapture(caught, onCard.length);
    }
    const plugins=next.hud.plugins;
    memory.hidden=!plugins?.memory;memory.textContent=uiText(plugins?.memory?`${plugins.memory.usedG} / ${plugins.memory.maxG} G`:'');
    radar.hidden=!plugins?.radar;radar.replaceChildren();
    for(const marker of plugins?.radar??[]){const dot=element('i');dot.style.left=`${marker.x*100}%`;dot.style.top=`${marker.y*100}%`;radar.append(dot);}
    if(next.toolState){
      for(const tool of next.toolState.tools){const button=toolButtons.get(tool.id);if(button){button.disabled=field.isPlayable===false||(!tool.enabled&&!(tool.id==='ROPE'&&tool.exhausted&&!nextFrame.tutorial));button.setAttribute("aria-pressed",String(next.toolState.activeTool===tool.id));
        const counter=plugins?.counters.find(c=>c.id===tool.id);
        const cooling=tool.id==='ROPE'&&tool.overheatSeconds>0?` · ${uiText('冷卻 {seconds} 秒',{seconds:tool.overheatSeconds})}`:'';
        renderHuntTool(button,tool,{label:uiText(tool.label),count:counter?` ×${counter.quantity}`:'',cooling});
        if(counter)button.dataset.quantity=String(counter.quantity);else delete button.dataset.quantity;
        if(tool.id==='ROPE'){button.dataset.ropeRole=tool.role??'';button.dataset.overheat=String(tool.overheatSeconds??0);paintRopeKey(button,tool);}}}
      const ropeTool=next.toolState.tools.find(t=>t.id==='ROPE');
      ropeSwap.hidden=!(ropeTool?.spares>0);
      ropeSwap.disabled=field.isPlayable===false||!ropeTool;
      if(ropeTool){const name=ropeTool.ropeLabel??'';
        swapName.textContent=name?`${name} `:'';ropeSwap.dataset.ropeRole=ropeTool.role??'';}
      const selectedTool=next.toolState.tools.find(t=>t.id===next.toolState.activeTool);
      // Rope primed: the field's corners frame a scope. A target that can be
      // collected makes the hand key pulse (the hand is what collects).
      viewport.dataset.tool=selectedTool?.id??'';
      const hand=toolButtons.get('HAND');if(hand)hand.dataset.ready=String(Boolean(nextFrame.huntField?.affordances?.canCollect));
      dock?.refresh();
    }
    latestFrame=nextFrame;
    paintHint(nextFrame);
    field.render(nextFrame);
    // Developer Mode already exists to publish field evidence the player never
    // sees (the RAW_SLOT rail, the gate evidence lines). Live actor positions
    // join it, because the native controller moves the wilds every frame and
    // nothing outside the running field can work out where they are -- which is
    // what stopped the VS3 capture gate from being able to aim at one. Player
    // Mode writes no general diagnostics; active tutorials expose only the render projection above.
    if (mode === VS2_PRESENTATION_MODES.DEVELOPER) {
      fieldHost.dataset.huntToolState = JSON.stringify(next.toolState);
      // Which drawing and motion layer each partner shows (hunt four fixes), a few times a second.
      const now = performance.now();
      if (now - motionPublishedAt > 250) {
        motionPublishedAt = now;
        fieldHost.dataset.huntActorMotion = JSON.stringify(field.getDiagnostics?.()?.actorMotion ?? []);
      }
    }
  }
  let motionPublishedAt = 0;

  render(frame);
  return Object.freeze({
    isPlayable: field.isPlayable !== false,
    render,
    getDiagnostics() { return field.getDiagnostics?.() ?? null; },
    dispose() {
      closeEntry();
      captureToast?.dispose();
      ambience.dispose();
      dock?.dispose();
      load.abort();
      field.dispose();
      root.replaceChildren();
      root.className = "";
      delete root.dataset.uiAuthority;
      delete root.dataset.presentationMode;
      delete root.dataset.screen;
    }
  });
}

