import { createPageMotion } from "./ui/pageMotion.js";
import { withGameIcon, withUiIcon } from "../presentation/uiIconArt.js";
// Journey (征途) screen -- OWNER_APPROVED_ADAPTATION 2026-11-10.
//
// One prism face holds the product's progression instead of new menu modes:
// the patrol pod, the main line (six zones with the story chapters on their
// routes, JOURNEY_MAIN_LINE_20261208), the Sync Tower and the tamer hub. DOM only; every number comes from the app through the
// injected host, and every action goes back through it -- this view never
// grants, saves or starts anything itself.

import { formatPair, getLocale } from "../text/locale.js";
import { journeyText as t } from "../text/journeyText.js";
import { syncText } from "../text/syncLevelText.js";
import { uiText } from "../text/uiText.js";
import { taxonomyText } from "../text/taxonomyText.js";
import { partnerTendencyText } from "../contracts/productPartnerTendency.js";
import { CYBER_DUNGEON_SECTORS } from "../contracts/productCyberDungeon.js";
import { plate, frameThumb } from "./tamerTitlesPage.js";
import { describeTitle } from "../contracts/tamerTitles.js";
import { BOSS_TIERS } from "../modes/dataArena/dataArenaBossData.js";
import { CAMPAIGN_ZONE_CHEST } from "../contracts/productCampaign.js";
import { journeyTabShown, retiredJourneyTabs, JOURNEY_HOME_TAB } from "../contracts/productJourney.js";
import { tamerShownLevel, TAMER_SHOWN_LEVEL_MAX } from "../contracts/productTamerTalents.js";
import { journeyZoneStoryNodes, journeyZoneRoutePoint, journeyZoneRoutePath, journeyZoneFocusChapter, journeyChapterNeeds,
  journeyZoneMapSrc } from "../data/journeyZoneRoutes.js";
import { mainLineState, mainLineStep, mainLineNeeds, mainLineChapterNext } from "../data/storyMainLine.js";
import { storyStageText, mainLineChapterText } from "../text/storyStageText.js";
import { createTamerTalentPanel } from "./tamerTalentPanel.js";
import { talentText } from "../text/tamerTalentText.js";
import { svgElement } from "../presentation/taxonomyBadgeArt.js";
import { cyberDungeonText } from "../text/cyberDungeonText.js";
import { factionResonance, speciesTaxonomyForId } from "../contracts/speciesTaxonomy.js";
import { createActionPortrait } from "../presentation/juicy/actionPortrait.js";
import { tamerEmblem, tamerLevelBadge, flyEmblems } from "../presentation/tamerEmblemArt.js";
import { talentIcon } from "../presentation/talentIconArt.js";
import { requestArcadeFx } from "./ui/arcadeFx.js";
import { markFirstStepLock, refuseFirstStepLock } from "./ui/firstStepLocks.js";
import { supplementArt } from "../presentation/shopGoodsUiArt.js";
import { findEvolutionGateCrossings } from "./battleResultDiagnosis.js";
import { tamerRankName } from "../text/zhHant.js";

const el = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = text;
  return node;
};
const button = (className, text, onClick) => {
  const node = el("button", className, text);
  node.type = "button";
  node.addEventListener("click", onClick);
  return node;
};
const portrait = (src, className = "cm-journey__face") => {
  const frame = el("span", className);
  // A species ({species}) stands as its own body on its first idle cell (Owner 2026-11-12).
  if (src && typeof src === "object" && src.species !== undefined) frame.append(createActionPortrait({ species: src.species, still: true }).element);
  else if (src) {
    const image = el("img");
    Object.assign(image, { src, alt: "", decoding: "async", loading: "lazy" });
    image.addEventListener("error", () => image.remove(), { once: true });
    frame.append(image);
  }
  return frame;
};
// JOURNEY_MAIN_LINE_20261208: the map's own small marks, drawn in ink (original shapes, no text).
const GLYPHS = Object.freeze({
  book: ["M12 6.6C9.9 5 7 4.4 3 4.6v13.9c4-.2 6.9.4 9 2z", "M12 6.6c2.1-1.6 5-2.2 9-2v13.9c-4-.2-6.9.4-9 2z"],
  pin: ["M12 1.5a7.5 7.5 0 0 0-7.5 7.5c0 5.4 7.5 13.5 7.5 13.5s7.5-8.1 7.5-13.5A7.5 7.5 0 0 0 12 1.5z", "M12 6.2a2.8 2.8 0 1 0 0 5.6a2.8 2.8 0 1 0 0-5.6z"],
  chest: ["M3 10.5h18v8.3c0 .7-.6 1.2-1.2 1.2H4.2c-.7 0-1.2-.5-1.2-1.2z", "M4 10.5V8.3A4.3 4.3 0 0 1 8.3 4h7.4A4.3 4.3 0 0 1 20 8.3v2.2z", "M10.6 11.5h2.8v4h-2.8z"],
  crown: ["M2.5 8.5l5 4.2L12 4.5l4.5 8.2 5-4.2-2.2 10.5H4.7z"],
  // STAGE_MECHANICS_20261215: one mark per stage rule (flower, mud, sun, thorns, vine leaf, hourglass).
  BLOOM_RUSH: ["M12 2.5a3 3 0 0 1 3 3a3 3 0 0 1 5 3.2a3 3 0 0 1-2 5.3a3 3 0 0 1-4.6 3.6a3 3 0 0 1-2.8 0A3 3 0 0 1 6 14a3 3 0 0 1-2-5.3a3 3 0 0 1 5-3.2a3 3 0 0 1 3-3z", "M12 8.6a2.6 2.6 0 1 0 0 5.2a2.6 2.6 0 1 0 0-5.2z"],
  MUD: ["M3 15.5c0-2.6 4-4.5 9-4.5s9 1.9 9 4.5S17 20 12 20s-9-1.9-9-4.5z", "M8 5.5a2 2 0 1 0 0 4a2 2 0 1 0 0-4z", "M15.5 3.5a1.5 1.5 0 1 0 0 3a1.5 1.5 0 1 0 0-3z"],
  SUN: ["M12 7a5 5 0 1 0 0 10a5 5 0 1 0 0-10z", "M11 1.5h2v3h-2zM11 19.5h2v3h-2zM1.5 11h3v2h-3zM19.5 11h3v2h-3z"],
  THORNS: ["M2.5 20l3.5-11 3.5 11z", "M8.5 20L12 4l3.5 16z", "M14.5 20l3.5-9 3.5 9z"],
  VINES: ["M4 20C4 10 10 4 20 4c0 10-6 16-16 16z", "M4 20L14 10"],
  FOOT: ["M6 11c0-5 11-5 11 0 0 3-3 4-3 7s-6 4-7 0z","M5 3a2 2 0 1 0 0 4 2 2 0 1 0 0-4zM11 1a2 2 0 1 0 0 4 2 2 0 1 0 0-4zM17 3a2 2 0 1 0 0 4 2 2 0 1 0 0-4z"],
  LAMP: ["M12 2a6.5 6.5 0 0 1 4 11.6V17H8v-3.4A6.5 6.5 0 0 1 12 2z", "M8.5 19h7M10 22h4"],
  FARSIGHT: ["M1.5 12S5 5.5 12 5.5 22.5 12 22.5 12 19 18.5 12 18.5 1.5 12 1.5 12z", "M12 8.6a3.4 3.4 0 1 0 0 6.8a3.4 3.4 0 1 0 0-6.8z"],
  SHIELD: ["M12 2l8 3v7c0 5-3.5 8-8 10-4.5-2-8-5-8-10V5z", "M12 6v11M8 10h8"],
  TIDE: ["M2 15c5 0 5-10 13-10 4 0 7 3 7 7-3-3-7-2-7 1s4 4 7 3v3H2z"],
  DUEL: ["M6 3h12v3l-5 6 5 6v3H6v-3l5-6-5-6z"]
});
function glyph(name, className) {
  const svg = svgElement("svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("class", `cm-journey__glyph${className ? ` ${className}` : ""}`);
  svg.setAttribute("aria-hidden", "true");
  for (const d of GLYPHS[name] ?? []) { const path = svgElement("path"); path.setAttribute("d", d); svg.append(path); }
  return svg;
}
// JOURNEY_MAIN_LINE_TAMER_ENDGAME_20261208 Batch B: the workshop shows the game's own item art for each offer.
const WORKSHOP_ART = Object.freeze({
  "ticket:gacha": "assets/production/ui/cyber-gacha-r1/gacha_ticket.webp",
  "scroll:blank:SR": "assets/production/items/skill-scrolls-r1/imprint_scroll_blank_160.webp",
  "alloy:supernova": "assets/production/items/star-alloy/supernova-alloy.png"
});
// ALLOY_WORKSHOP_20261213: an offer whose name does not say what it does carries a short note beside its weekly count.
const WORKSHOP_NOTE = Object.freeze({ "alloy:supernova": "workshop.note.alloy:supernova" });
const workshopArt = (choice) => WORKSHOP_ART[choice] ?? (choice.startsWith("supply:") ? supplementArt(choice) : null);
/** One workshop choice's short name: a supplement's own name, the scroll's or the offer's. */
const workshopChoiceName = (choice) => choice.startsWith("supply:") ? uiText(choice) : t(`workshop.item.${choice}`);
/** Put a map mark on its route point (portrait and short-landscape positions, in percent). */
function placeOnMap(node, point) {
  if (!point) return node;
  node.classList.add("cm-journey__spot");
  node.style.setProperty("--x", `${point.x}%`); node.style.setProperty("--y", `${point.y}%`);
  node.style.setProperty("--lx", `${point.lx}%`); node.style.setProperty("--ly", `${point.ly}%`);
  return node;
}

/**
 * How far the tower's page scrolls (TOWER_KEY_IN_REACH_20261222). `room` is what shows above the challenge key. A tapped
 * floor ("PICK") brings up the first row of its team, never past the top of its card; opening the tab ("OPEN") only
 * keeps the chosen floor clear of the key. 0 = everything already shows.
 */
export function towerFollowDelta(why, room, { floor, card, team }, gap = 6) {
  if (why === "PICK" && team.bottom + gap > room.bottom) return Math.max(0, Math.min(team.bottom + gap - room.bottom, card.top - gap - room.top));
  if (floor.bottom + gap > room.bottom) return floor.bottom + gap - room.bottom;
  return Math.min(0, floor.top - gap - room.top);
}

/**
 * @param {object} host
 * @param {HTMLElement} host.parent           where the overlay mounts
 * @param {() => object} host.frame           app.getJourneyFrame()
 * @param {(floor: number) => object} host.floor   app.getTowerFloor()
 * @param {() => Promise<object[]>} host.candidates  battle party candidates
 * @param {(entry: object) => {name: string, portrait: string|null}} host.describe
 * @param {(speciesIndex: number) => string|null} host.speciesPortrait
 * @param {(id: string) => {level: number, exp: number, next: number}} host.syncOf
 * @param {() => object} host.claimPatrol
 * @param {() => object} host.quickPatrol
 * @param {(id: string, amount: number) => object} host.feed
 * @param {(floor: number, ids: string[], overclock?: boolean) => Promise<object>} host.challenge
 * @param {() => void} host.onClose
 * @param {() => object} host.campaign                     app.getCampaignFrame()
 * @param {(zone: number, stage: number, overclock?: boolean) => Promise<object>|void} host.challengeZone   opens the Data Arena stage
 * @param {object} [host.workshop]   the Lv.50 結晶工坊 and 超頻協議 (Batch B): frame/buy/overclock
 * @param {(zone: number, stage: number) => object} host.sweep
 * @param {object} [host.practice]   the practice series (TACTIC_PRACTICE_LOOP_20261116): frame/start/end/tacticOf/setTactic/challenge/text/downloadLog
 * @param {{floor?: number, team?: string[], autoStart?: boolean, tab?: string, zone?: number}} [host.prefill]
 */
export function createJourneyScreen(host) {
  const root = el("section", "cm-journey");
  // THEME_TONES_20261208: no palette pin; Journey wears the tone chosen in Settings like every arcade screen.
  root.setAttribute("role", "dialog");
  root.setAttribute("aria-label", t("title"));
  let tab = host.prefill?.tab ?? JOURNEY_HOME_TAB, candidates = [], selectedFloor = null, team = [], busy = false, disposed = false;
  // FIRST_STEPS_20261211: arriving from the ranch's goal line (`prefill.coach`), the key to press is marked.
  let coach = host.prefill?.coach ?? null, coachShown = false;
  let selectedZone = host.prefill?.zone ?? null, selectedStage = host.prefill?.stage ?? null, selectedTier = host.prefill?.tier ?? "NORMAL", dismissedWaveRunId = null, selectedDungeonSector = 1;
  // Batch B: which run the player armed the 超頻協議 for (spent only when the run starts), the supply offer's
  // chosen item and the last purchase (its effect plays on the freshly painted card).
  const overclockArmed = { TOWER: false, ZONE: false };
  // JOURNEY_MAP_FOLLOW_20261221 (Owner 2026-12-21: 「把地圖自動捲到選中的那隻王」): a stage or a strength picked on
  // the map brings that stage and its card into view together, the stage first when both do not fit.
  let followPick = false;
  // TOWER_KEY_IN_REACH_20261222: on a short landscape screen the team and the challenge key lay 500px under the floors.
  // "OPEN" brings the chosen floor clear of the key, "PICK" (a floor was tapped) brings its team up too.
  let followFloor = null;
  let workshopChoice = null, lastWorkshopBuy = null;
  // CORE_LOOP_ENTRIES_20261130: the dungeon, the challenge waves and the practice series are off the row; a run of
  // theirs that is still open keeps its tab until it is finished.
  const retiredTabs = host.retiredTabs ?? retiredJourneyTabs(globalThis.location?.search ?? "");
  const openRunTabs = () => [
    ...(host.dungeon?.frame?.() ? ["DUNGEON"] : []),
    // an open challenge run, or its debrief that has not been read yet
    ...((() => { const frame = host.wave?.frame?.(); return frame?.run?.mode === "CHALLENGE" || (frame?.finished?.mode === "CHALLENGE" && frame.finished.runId !== dismissedWaveRunId); })() ? ["CHALLENGE"] : []),
    ...(host.practice?.frame?.() ? ["PRACTICE"] : [])
  ];
  const tabShown = (id) => journeyTabShown(id, { retired: retiredTabs, openRuns: openRunTabs() });

  const head = el("header", "cm-journey__head");
  const back = button("cm-journey__back cm-arcade-key", t("close"), () => close());
  const title = el("h1", "cm-journey__title", t("title"));
  const crystals = el("span", "cm-journey__crystals");
  head.append(back, title, crystals);

  const pod = el("section", "cm-journey__pod");
  const tabs = el("nav", "cm-journey__tabs");
  tabs.setAttribute("role", "tablist");
  const body = el("div", "cm-journey__body");
  const notice = el("p", "cm-journey__notice");
  notice.setAttribute("role", "status");
  notice.setAttribute("aria-live", "polite");
  const scroll = el("div", "cm-journey__scroll");
  scroll.append(pod, tabs, body);
  root.append(head, scroll, notice);
  host.parent.append(root);

  const say = (text) => { notice.textContent = text ?? ""; notice.dataset.shown = String(Boolean(text)); };

  function paintPod() {
    const frame = host.frame(), patrol = frame.patrol;
    // JOURNEY_GLANCE_20261118: the purse is a crystal and a number; the words are its accessible name.
    crystals.replaceChildren(...[tamerEmblem("exp-crystal", { size: 18 })].filter(Boolean), el("b", "", frame.crystals.toLocaleString()));
    crystals.setAttribute("aria-label", t("crystals", { value: frame.crystals.toLocaleString() }));
    pod.replaceChildren();
    // JOURNEY_GLANCE_20261118: the pod at a glance is its icon, a gauge that carries the crystals it holds and the
    // hourly rate as a tag; the long title and sentences stay as the accessible name and the hover title.
    pod.setAttribute("aria-label", `${t("patrol.title")}・${t("patrol.rate", { rate: patrol.rate.toLocaleString() })}`);
    pod.title = pod.getAttribute("aria-label");
    const top = el("div", "cm-journey__pod-top");
    const icon = talentIcon("trader.patrol", { size: 40 });
    if (icon) top.append(icon);
    const gauge = el("div", "cm-journey__gauge");
    gauge.dataset.full = String(Boolean(patrol.full));
    const fill = el("i", "cm-journey__gauge-fill");
    fill.style.transform = `scaleX(${Math.min(1, patrol.hours / 12)})`;
    const inGauge = el("span", "cm-journey__gauge-label");
    const gem = tamerEmblem("exp-crystal", { size: 16 });
    if (gem) inGauge.append(gem);
    inGauge.append(el("b", "", patrol.crystals.toLocaleString()));
    gauge.append(fill, inGauge);
    gauge.setAttribute("aria-label", patrol.full ? t("patrol.full", { hours: 12 }) : t("patrol.held", { value: patrol.crystals.toLocaleString() }));
    top.append(gauge, el("span", "cm-journey__pod-rate", `+${patrol.rate.toLocaleString()}/h`));
    const held = el("span", "cm-journey__pod-held", patrol.full ? t("patrol.full", { hours: 12 }) : "");
    held.hidden = !patrol.full;
    const actions = el("div", "cm-journey__pod-actions");
    const claim = button("cm-journey__key cm-journey__key--primary cm-arcade-key", patrol.started ? t("patrol.claim") : t("patrol.start"), () => {
      const result = host.claimPatrol();
      if (result?.ok) say(result.crystals > 0 ? t("patrol.got", { value: result.crystals.toLocaleString() }) : "");
      paint();
    });
    claim.dataset.journeyAction = "claim";
    const quick = button("cm-journey__key cm-arcade-key", patrol.quickAvailable ? t("patrol.quick") : t("patrol.quickUsed"), () => {
      const result = host.quickPatrol();
      if (result?.ok) say(t("patrol.got", { value: result.crystals.toLocaleString() }));
      paint();
    });
    quick.disabled = !patrol.quickAvailable;
    quick.dataset.journeyAction = "quick";
    actions.append(claim, quick);
    if (host.tamer && frame.crystals > 0 && tab !== "FEED") {
      const upgrade = button("cm-journey__key cm-arcade-key cm-journey__key--tamer", uiText("TAMER_UPGRADE_SHORT"), () => { tab = "FEED"; paint(); });
      upgrade.dataset.journeyAction = "open-feed";
      actions.append(upgrade);
    }
    pod.append(top, held, actions);
  }

  function paintTabs() {
    // JOURNEY_MAIN_LINE_20261208: three tabs, the main line first, then the tower and the tamer. A retired mode's
    // tab comes back only while a run of its own is open (or with ?modes=all), after the three.
    const entries = [["ZONES", t("zones")], ["TOWER", t("tower")], ["FEED", t("feed")]];
    if (host.wave && typeof host.openStory === "function") entries.push(["STORY", host.wave.text("mode.story")]);
    if (host.wave) entries.push(["CHALLENGE", host.wave.text("mode.challenge")]);
    if (host.dungeon) entries.push(["DUNGEON", cyberDungeonText("tab")]);
    if (host.practice) entries.push(["PRACTICE", host.practice.text("practice.tab")]);
    tabs.replaceChildren(...entries.filter(([id]) => tabShown(id)).map(([id, label]) => {
      const key = button("cm-journey__tab", label, () => { tab = id; if (id === "TOWER") followFloor = "OPEN"; paint(); });
      key.setAttribute("role", "tab");
      key.setAttribute("aria-selected", String(tab === id));
      key.dataset.tab = id;
      return key;
    }));
  }

  function floorRow(floor, frame) {
    const info = host.floor(floor);
    const row = button("cm-journey__floor", "", () => { selectedFloor = floor; followFloor = "PICK"; paint(); });
    row.dataset.floor = String(floor);
    row.dataset.state = info.cleared ? "cleared" : info.open ? "open" : "locked";
    row.setAttribute("aria-pressed", String(floor === selectedFloor));
    row.disabled = !info.open;
    const label = el("span", "cm-journey__floor-no", t("tower.floor", { floor }));
    const stage = el("span", "cm-journey__floor-stage", t(`stage.${info.stage}`));
    const foes = el("span", "cm-journey__floor-foes");
    for (const species of info.species) foes.append(portrait(host.speciesPortrait(species), "cm-journey__foe"));
    const marks = el("span", "cm-journey__floor-marks");
    if (info.rewards.guardian) marks.append(el("b", "cm-journey__mark cm-journey__mark--guardian", t("tower.guardian")));
    else if (info.rewards.chest) marks.append(el("b", "cm-journey__mark", t("tower.chest")));
    if (info.cleared) marks.append(el("b", "cm-journey__mark cm-journey__mark--done", t("tower.cleared")));
    row.append(label, stage, foes, marks);
    if (floor === frame.next && !info.cleared) row.dataset.current = "true";
    return row;
  }

  const MOOD_TP_DELTA = Object.freeze({ superb: "+10% TP", good: "+5% TP", low: "-5% TP", awful: "-10% TP" });
  function moodBadge(mood) {
    if (!mood?.icon) return null;
    const delta = MOOD_TP_DELTA[mood.tier];
    const tag = el("span", "cm-journey__member-mood", delta ?? "");
    withGameIcon(tag, mood.icon, 18);
    tag.setAttribute("aria-label", [mood.label, delta].filter(Boolean).join(" "));
    tag.dataset.tier = mood.tier ?? "normal";
    tag.title = mood.label ?? "";
    return tag;
  }

  function teamResonanceBanner(selectedIds) {
    const picked = selectedIds.map((id) => candidates.find((c) => c.instanceId === id)).filter(Boolean);
    const factions = picked.map((entry) => speciesTaxonomyForId(entry.speciesId)?.faction);
    const active = factionResonance(factions);
    const bar = el("p", "cm-journey__resonance");
    bar.dataset.active = String(active.length > 0);
    if (active.length > 0) {
      bar.textContent = active.map((id) => `${uiText("CHALLENGE_TEAM_RESONANCE", { label: taxonomyText(`resonance.${id}`) })} · ${taxonomyText(`resonance.${id}.desc`)}`).join(" ／ ");
    } else {
      bar.textContent = formatPair(taxonomyText("resonance.title"), taxonomyText("resonance.none"));
    }
    return bar;
  }

  function emptyTeamCard() {
    const box = el("div", "cm-journey__empty-team");
    box.append(el("p", "cm-journey__empty-hint", uiText("JOURNEY_NO_TEAM_HINT")));
    const reasons = candidates
      .filter((c) => c.admission && !c.admission.ok)
      .slice(0, 3)
      .map((c) => {
        const look = host.describe(c);
        return c.admission?.message ? `${look.name}：${c.admission.message}` : look.name;
      });
    for (const line of reasons) box.append(el("p", "cm-journey__empty-reason", line));
    if (typeof host.onGoHunt === "function") {
      const goHunt = button("cm-journey__go cm-arcade-key cm-journey__hunt-cta", uiText("JOURNEY_NO_TEAM_CTA"), () => host.onGoHunt());
      goHunt.dataset.journeyAction = "go-hunt";
      box.append(goHunt);
    }
    return box;
  }

  function paintTower() {
    const frame = host.frame();
    if (selectedFloor === null || selectedFloor > frame.next) selectedFloor = frame.next;
    const panel = el("div", "cm-journey__tower");
    panel.append(el("p", "cm-journey__best", frame.best >= frame.floors ? t("tower.top") : t("tower.best", { floor: frame.best })));
    // A window of the tower round the next floor, top floor first.
    const list = el("div", "cm-journey__floors");
    const highest = Math.min(frame.floors, frame.next + 3), lowest = Math.max(1, frame.next - 5);
    for (let floor = highest; floor >= lowest; floor--) list.append(floorRow(floor, frame));
    panel.append(list);
    const info = host.floor(selectedFloor);
    const detail = el("div", "cm-journey__detail");
    const rewards = el("div", "cm-journey__rewards");
    rewards.append(el("span", "cm-journey__rewards-title", t("tower.rewards")),
      el("span", "cm-journey__reward", t("tower.crystals", { value: info.rewards.crystals.toLocaleString() })));
    if (info.rewards.tickets) rewards.append(el("span", "cm-journey__reward", t("tower.tickets", { value: info.rewards.tickets })));
    if (info.rewards.diamonds) rewards.append(el("span", "cm-journey__reward cm-journey__reward--gem", t("tower.diamonds", { value: info.rewards.diamonds })));
    if (info.cleared) rewards.dataset.claimed = "true";
    detail.append(rewards, el("p", "cm-journey__team-title", t("tower.team")));
    const roster = el("div", "cm-journey__team");
    const eligible = candidates.filter((c) => c.admission?.ok);
    for (const entry of eligible) {
      const look = host.describe(entry), sync = host.syncOf(entry.instanceId);
      const chip = button("cm-journey__member", "", () => {
        team = team.includes(entry.instanceId) ? team.filter((id) => id !== entry.instanceId) : team.length < 3 ? [...team, entry.instanceId] : team;
        paint();
      });
      chip.dataset.instanceId = entry.instanceId;
      chip.setAttribute("aria-pressed", String(team.includes(entry.instanceId)));
      const moodTag = moodBadge(look.mood);
      chip.append(portrait(look.portrait), el("span", "cm-journey__member-name", look.name), ...(look.styleChip ? [look.styleChip] : []),
        ...(moodTag ? [moodTag] : []),
        el("span", "cm-journey__member-lv", sync.next > 0 ? syncText("level", { level: sync.level }) : syncText("level.max")));
      roster.append(chip);
    }
    const go = button("cm-journey__go cm-arcade-key", t("tower.challenge", { floor: selectedFloor }), () => void start(selectedFloor));
    go.dataset.journeyAction = "challenge";
    go.disabled = busy || team.length === 0 || !info.open;
    const overclock = info.open ? overclockChip("TOWER", selectedFloor) : null;

    if (eligible.length === 0) detail.append(emptyTeamCard());
    else detail.append(roster, teamResonanceBanner(team), ...(overclock ? [overclock] : []));
    // The key is the panel's own last row, not the card's: it can then stay at the bottom edge while the floors show.
    const keyBar = el("div", "cm-journey__tower-key");
    keyBar.append(go);
    panel.append(detail, keyBar);
    body.replaceChildren(panel);
    if (followFloor) { const why = followFloor; followFloor = null; setTimeout(() => { if (!disposed && tab === "TOWER") followTower(why); }, 0); }
  }

  // ROADMAP_R1_20261118 (Owner 2026-11-18): the crystals raise the tamer. Shown as a pour station, not a line
  // of text (MECHANICS_AS_GAME_NOT_TEXT_20261118): the tamer's level badge, a wide EXP gauge, the crystal purse
  // and one key that pours what the next level still needs. A pour sends crystals flying into the gauge, the
  // gauge fills, a level gained pops the badge with the level-up cue, and a rank it opens is announced.
  //
  // JOURNEY_MAIN_LINE_TAMER_ENDGAME_20261208: the tab is the tamer's hub. At Lv.50 the same station pours into the
  // 超載認證 (each level one more talent point), a card opens the talent web, three keys switch the talent builds,
  // and the crystal workshop holds its place for the next batch. Lv.50 is never a grey dead page.
  /** A refusal code as a short line (the workshop's and 超頻協議's own codes have their words; others pass through). */
  /** A chapter opens on the ranch and this page closes, unless it is refused: then the page stays and says why. */
  function readChapter(key, request) {
    const refused = host.openStory(request);
    if (refused?.ok === false && !disposed) { say(reasonText(refused.reason)); requestArcadeFx(key, "denied"); }
  }

  function reasonText(reason) {
    if (!reason) return "";
    const line = t(`reason.${reason}`);
    return line || uiText(reason);
  }

  // 超頻協議 (JOURNEY_MAIN_LINE_TAMER_ENDGAME_20261208 Batch B): a key on the tower floor and the zone stage. It only
  // arms the next run; the stake is spent when that run starts. Hidden below Lv.50, greyed out with its reason
  // (ENDGAME_BALANCE_20261208: a floor or zone behind the front line reads 只限最前線).
  /** What a harder gatekeeper gives: the title plate, the frame or the glowing partner as a picture, then the numbers. */
  function tierPrize(st, tier) {
    const prize = tier.prize, chip = (text, gem = false) => el("span", `cm-journey__reward${gem ? " cm-journey__reward--gem" : ""}`, text);
    const nodes = [el("span", "cm-journey__rewards-title", t("tower.rewards"))];
    if (prize.title) nodes.push(plate(describeTitle(prize.title)));
    if (prize.frame) nodes.push(frameThumb(prize.frame), el("b", "cm-journey__prize-name", t("tier.framePrize", { name: describeTitle(prize.frame).name })));
    if (prize.glow) {
      const face = portrait(host.speciesPortrait(Number(st.lead.slice(8))), "cm-journey__face cm-journey__face--glow");
      nodes.push(face, el("b", "cm-journey__prize-name", t("tier.glowPrize", { name: host.speciesName?.(st.lead) ?? "" })));
    }
    nodes.push(chip(t("tower.crystals", { value: (tier.beaten ? prize.again : prize.crystals).toLocaleString() })));
    if (!tier.beaten && prize.tickets) nodes.push(chip(t("tower.tickets", { value: prize.tickets })));
    if (!tier.beaten && prize.diamonds) nodes.push(chip(t("tier.diamonds", { diamonds: prize.diamonds }), true));
    return nodes;
  }

  function overclockChip(mode, target = null) {
    const frame = host.workshop?.overclock?.(mode, target) ?? null;
    if (!frame?.open) { overclockArmed[mode] = false; return null; }
    const blocked = Boolean(frame.reason);
    if (blocked) overclockArmed[mode] = false;
    const chip = button("cm-journey__overclock cm-arcade-key", "", () => {
      overclockArmed[mode] = !overclockArmed[mode];
      chip.setAttribute("aria-pressed", String(overclockArmed[mode]));
      requestArcadeFx(chip, "toggle");
    });
    chip.dataset.journeyAction = "overclock";
    chip.dataset.mode = mode;
    chip.setAttribute("aria-pressed", String(overclockArmed[mode]));
    chip.disabled = busy || blocked;
    if (blocked) chip.dataset.reason = frame.reason;
    const crown = glyph("crown", "cm-journey__overclock-mark");
    chip.append(crown, el("b", "", t("overclock.key", { crystals: frame.crystals.toLocaleString() })),
      el("small", "", blocked ? reasonText(frame.reason) : t("overclock.terms", { enemy: frame.enemyPercent, left: frame.left, daily: frame.daily })));
    return chip;
  }

  // 結晶工坊 (Batch B + Batch 6 tiered unlock): weekly offers unlock progressively at Lv.15 / 25 / 35 / 50.
  function workshopCard() {
    const frame = host.workshop?.frame?.() ?? null;
    if (!frame) return null;
    const card = el("section", "cm-journey__workshop");
    card.dataset.journeyCard = "workshop";
    const top = el("div", "cm-journey__workshop-head");
    top.append(el("strong", "cm-journey__card-title", t("workshop.title")));
    if (!frame.open) {
      card.dataset.preview = "true";
      top.append(el("span", "cm-journey__workshop-reset", t("workshop.unlockAt", { level: frame.firstLevel ?? 15 })));
      card.append(top, el("p", "cm-journey__workshop-roadmap", t("workshop.preview")));
      return card;
    }
    top.append(el("span", "cm-journey__workshop-reset", t("workshop.reset", { days: frame.daysLeft })));
    card.append(top);
    const list = el("div", "cm-journey__offers");
    const ordered = [...frame.offers].sort((a, b) => (a.minLevel ?? 50) - (b.minLevel ?? 50));
    for (const offer of ordered) {
      const item = el("article", "cm-journey__offer");
      item.dataset.offer = offer.id;
      const locked = offer.unlocked === false;
      if (locked) item.dataset.locked = "true";
      if (offer.left <= 0) item.dataset.soldOut = "true";
      if (offer.choices.length > 1 && !offer.choices.includes(workshopChoice)) workshopChoice = offer.choices[0];
      const choice = offer.choices.length > 1 ? workshopChoice : offer.choices[0];
      const art = el("span", "cm-journey__offer-art");
      const image = el("img");
      Object.assign(image, { src: workshopArt(choice), alt: "", decoding: "async", loading: "lazy" });
      image.addEventListener("error", () => image.remove(), { once: true });
      art.append(image);
      const name = el("b", "cm-journey__offer-name", workshopChoiceName(choice));
      const left = el("span", "cm-journey__offer-left", locked
        ? t("workshop.unlockAt", { level: offer.minLevel })
        : t("workshop.left", { left: offer.left, weekly: offer.weekly }));
      if (WORKSHOP_NOTE[choice]) left.append(el("b", "cm-journey__offer-note", t(WORKSHOP_NOTE[choice])));
      // SUPPLEMENTS_ONE_KIND_20261213: a 補給包 says how many it holds (three, five with 行商).
      if (offer.pack > 1) left.append(el("b", "cm-journey__offer-note", `×${offer.pack}`));
      const buy = button("cm-journey__offer-buy cm-arcade-key", locked
        ? `Lv.${offer.minLevel}`
        : t("workshop.buy", { crystals: offer.crystals.toLocaleString() }), () => {
        if (busy || locked) return;
        const result = host.workshop.buy(offer.id, choice);
        if (!result?.ok) { requestArcadeFx(buy, "denied"); say(reasonText(result?.reason)); return; }
        lastWorkshopBuy = { offerId: offer.id };
        say(t("workshop.got", { name: offer.pack > 1 ? `${workshopChoiceName(choice)} ×${offer.pack}` : workshopChoiceName(choice) }));
        paint();
      });
      buy.dataset.journeyAction = "workshop-buy";
      buy.disabled = busy || locked || offer.left <= 0 || !offer.affordable;
      item.append(art, name, left, buy);
      if (!locked && offer.choices.length > 1) {
        const strip = el("div", "cm-journey__offer-choices");
        strip.setAttribute("role", "radiogroup");
        strip.setAttribute("aria-label", t("workshop.pick"));
        for (const option of offer.choices) {
          const key = button("cm-journey__offer-choice", "", () => { workshopChoice = option; paint(); });
          key.setAttribute("role", "radio");
          key.setAttribute("aria-checked", String(option === choice));
          key.setAttribute("aria-label", workshopChoiceName(option));
          key.title = workshopChoiceName(option);
          key.dataset.choice = option;
          const thumb = el("img");
          Object.assign(thumb, { src: workshopArt(option), alt: "", decoding: "async", loading: "lazy" });
          key.append(thumb, el("span", "", t(`workshop.short.${option}`)));
          strip.append(key);
        }
        item.append(strip);
      }
      list.append(item);
    }
    card.append(list);
    if (lastWorkshopBuy) {
      const bought = list.querySelector(`[data-offer="${lastWorkshopBuy.offerId}"]`);
      lastWorkshopBuy = null;
      if (bought) { bought.dataset.pop = "true"; requestFrame(() => requestArcadeFx(bought, "gacha-smelt")); }
    }
    return card;
  }

  let lastPour = null;
  function paintFeed() {
    const frame = host.frame(), tamer = host.tamer?.() ?? null;
    const panel = el("div", "cm-journey__feed");
    if (tamer) {
      const overdrive = tamer.overdrive?.open === true;
      const station = overdrive ? overdriveStation(frame, tamer) : pourStation(frame, tamer, panel);
      panel.append(station.row);
      const talents = talentCard(tamer);
      panel.append(talents.card);
      const presets = presetKeys(() => paint());
      if (presets) {
        const card = el("div", "cm-journey__preset-card");
        card.append(el("strong", "cm-journey__card-title", t("preset.title")), presets);
        panel.append(card);
      }
      const workshop = workshopCard();
      if (workshop) panel.append(workshop);
      if (lastPour) {
        // The pay-off, on the freshly painted station: crystals fly, the gauge fills from where it stood.
        const pourNow = lastPour; lastPour = null;
        const { fill, ratio, purse, gauge, badge, row } = station;
        fill.style.transition = "none";
        fill.style.transform = `scaleX(${pourNow.leveled ? 0 : pourNow.ratio})`;
        requestFrame(() => { fill.style.transition = ""; fill.style.transform = `scaleX(${ratio})`; });
        requestFrame(() => flyEmblems({ from: purse, to: gauge, kind: "exp-crystal", count: 8 }));
        if (pourNow.leveled) badge.dataset.pop = "true";
        requestArcadeFx(row, pourNow.leveled ? "levelup" : "sparkle");
        if (pourNow.overdrive && pourNow.leveled) {
          // Each overdrive level is one talent point: a +1 chip lands on the talent card and its dot pops.
          talents.card.dataset.gain = "true";
          talents.card.append(el("b", "cm-journey__od-plus", `+${pourNow.levels}`));
        }
        const opened = tamer.unlock?.rank ?? null;
        if (opened !== null && pourNow.unlockRank !== null && opened > pourNow.unlockRank) announceUnlock();
      }
    } else panel.append(el("p", "cm-journey__hint", t("feed.hint")));
    body.replaceChildren(panel);
  }
  /** Lv.1-49: the tamer's own pour station (one crystal, one EXP). */
  function pourStation(frame, tamer, panel) {
    panel.append(el("p", "cm-journey__hint", t("feed.hint")));
    const row = el("div", "cm-journey__feed-row cm-journey__pour");
    row.dataset.feedTarget = "tamer";
    const top = tamer.next === 0, need = top ? 0 : tamer.next - tamer.exp, pour = Math.min(need, frame.crystals);
    const ratio = top ? 1 : tamer.exp / tamer.next;
    const badge = tamerLevelBadge({ level: tamer.level, size: 56 });
    const gauge = el("span", "cm-journey__pour-gauge");
    gauge.dataset.top = String(top);
    const fill = el("i", "cm-journey__pour-fill");
    fill.style.transform = `scaleX(${ratio})`;
    gauge.append(fill, el("b", "cm-journey__pour-exp", top ? syncText("level.max") : `${tamer.exp.toLocaleString()} / ${tamer.next.toLocaleString()}`));
    const text = el("span", "cm-journey__feed-text");
    // TAMER_RANK_UNIFIED_20261216: the tamer's one rank sits beside the name, the same word the tamer card shows.
    const title = el("strong", "", t("feed.tamer"));
    const rankNow = tamerRankName(tamer.unlock?.rank ?? null);
    if (rankNow) title.append(el("span", "cm-journey__pour-rank", rankNow));
    text.append(title, gauge);
    // The next level that lifts the rank, drawn as a padlock, the level and the next rank's name.
    if (tamer.unlock?.nextLevel) {
      const lock = el("span", "cm-journey__pour-unlock");
      const icon = tamerEmblem("lock-level", { size: 18 });
      if (icon) lock.append(icon);
      lock.append(el("b", "", `Lv.${tamer.unlock.nextLevel}`), el("span", "", tamerRankName(tamer.unlock.nextRank) ?? ""));
      text.append(lock);
    }
    const purse = el("span", "cm-journey__pour-purse");
    const crystal = tamerEmblem("exp-crystal", { size: 22 });
    if (crystal) purse.append(crystal);
    purse.append(el("b", "", frame.crystals.toLocaleString()));
    const label = top ? t("feed.max") : pour <= 0 ? t("feed.none") : pour >= need ? `${t("feed.next")}・${need.toLocaleString()}` : `${t("feed.some")}・${pour.toLocaleString()}`;
    const key = button("cm-journey__key cm-arcade-key", label, () => {
      const before = { ratio, level: tamer.level, unlockRank: tamer.unlock?.rank ?? null };
      const result = host.feedTamer?.(pour);
      if (result?.ok) {
        say(t("feed.done", { before: result.gain.before.level, after: result.gain.after.level, spent: result.spent.toLocaleString() }));
        lastPour = { ...before, leveled: result.gain.after.level > result.gain.before.level };
      }
      paint();
    });
    key.disabled = top || pour <= 0;
    key.dataset.journeyAction = "feed";
    key.dataset.feedAmount = String(pour);
    const side = el("span", "cm-journey__pour-side");
    side.append(purse, key);
    row.append(badge, text, side);
    return { row, fill, ratio, purse, gauge, badge };
  }
  /**
   * Lv.50 and on: the same station with a prism gauge. NUMBERS_RESTRAINT_20261213: the overdrive levels read as
   * tamer levels (Lv.51..70) on the one badge; there is no second number beside it.
   */
  function overdriveStation(frame, tamer) {
    const od = tamer.overdrive, top = od.level >= od.max, need = top ? 0 : od.next - od.exp, pour = Math.min(need, frame.crystals);
    const ratio = top ? 1 : od.exp / Math.max(1, od.next);
    const row = el("div", "cm-journey__feed-row cm-journey__pour cm-journey__overdrive");
    row.dataset.feedTarget = "overdrive";
    row.dataset.top = String(top);
    const badge = tamerLevelBadge({ level: tamerShownLevel(tamer.level, od.level), size: 56 });
    const gauge = el("span", "cm-journey__pour-gauge cm-journey__od-gauge");
    gauge.dataset.top = String(top);
    const fill = el("i", "cm-journey__pour-fill");
    fill.style.transform = `scaleX(${ratio})`;
    gauge.append(fill, el("b", "cm-journey__pour-exp", top ? `Lv.${TAMER_SHOWN_LEVEL_MAX}` : `${od.exp.toLocaleString()} / ${od.next.toLocaleString()}`));
    const text = el("span", "cm-journey__feed-text");
    const gain = el("span", "cm-journey__od-gain", top ? t("feed.max") : t("od.point"));
    if (top) gain.prepend(glyph("crown", "cm-journey__od-crown"));
    text.append(el("strong", "", t("feed.tamer")), gauge, gain);
    const purse = el("span", "cm-journey__pour-purse");
    const gem = tamerEmblem("exp-crystal", { size: 22 });
    if (gem) purse.append(gem);
    purse.append(el("b", "", frame.crystals.toLocaleString()));
    const label = top ? t("feed.max") : pour <= 0 ? t("feed.none") : pour >= need ? `${t("feed.next")}・${need.toLocaleString()}` : `${t("feed.some")}・${pour.toLocaleString()}`;
    const key = button("cm-journey__key cm-arcade-key", label, () => {
      const result = host.feedTamer?.(pour);
      if (result?.ok) {
        say(t("feed.done", { before: tamerShownLevel(tamer.level, result.gain.before.level), after: tamerShownLevel(tamer.level, result.gain.after.level), spent: result.spent.toLocaleString() }));
        lastPour = { ratio, unlockRank: null, overdrive: true, leveled: result.gain.levels > 0, levels: result.gain.levels };
      }
      paint();
    });
    key.disabled = top || pour <= 0;
    key.dataset.journeyAction = "overdrive";
    key.dataset.feedAmount = String(pour);
    const side = el("span", "cm-journey__pour-side");
    side.append(purse, key);
    row.append(badge, text, side);
    return { row, fill, ratio, purse, gauge, badge };
  }
  /** The talent web at a glance: four line emblems with their points, spent / total, a red dot for points left. */
  function talentCard(tamer) {
    const card = el("div", "cm-journey__talent-card");
    card.dataset.free = String(tamer.free);
    const lines = el("span", "cm-journey__talent-lines");
    for (const line of tamer.lines ?? []) {
      const chip = el("span", "cm-journey__talent-line");
      chip.dataset.line = line.line;
      chip.setAttribute("aria-label", `${talentText(`line.${line.line}`)} ${talentText("line.spent", { spent: line.spent })}`);
      chip.append(talentIcon(`line-${line.line}`, { size: 30 }), el("b", "", String(line.spent)));
      lines.append(chip);
    }
    const points = el("span", "cm-journey__talent-points");
    points.setAttribute("aria-label", talentText("points", { free: tamer.free, points: tamer.points }));
    points.append(el("i", "cm-journey__talent-orb"), el("b", "", t("talents.spent", { spent: tamer.spent, points: tamer.points })));
    const open = button("cm-journey__go cm-arcade-key", t("talents.open"), () => openTalentSheet());
    open.dataset.journeyAction = "open-talents";
    // The red dot sits beside the key, not in it: the arcade key clips what spills over its edge.
    const openWrap = el("span", "cm-journey__talent-open");
    openWrap.append(open);
    markFirstStepLock(openWrap, host.featureLock?.("TALENTS") ?? null);
    if (tamer.free > 0) {
      const dot = el("b", "cm-journey__dot", String(tamer.free));
      dot.setAttribute("aria-label", t("talents.free", { free: tamer.free }));
      openWrap.append(dot);
    }
    card.append(el("strong", "cm-journey__card-title", t("talents.title")), lines, points, openWrap);
    return { card };
  }
  /** Three keys for the talent builds: the line a build leans on as its icon, a padlock on a slot not open yet. */
  function presetKeys(onSwitched) {
    const presets = host.tamer?.()?.presets;
    if (!presets || typeof host.switchPreset !== "function") return null;
    const row = el("div", "cm-journey__presets");
    row.setAttribute("role", "group");
    row.setAttribute("aria-label", t("preset.title"));
    for (const slot of presets.slots) {
      const n = slot.slot + 1;
      const key = button("cm-journey__preset cm-arcade-key", "", () => {
        if (slot.active) return;
        const result = slot.lock ? { ok: false, reason: "TALENT_PRESET_LOCKED" } : host.switchPreset(slot.slot);
        if (result?.ok) { say(t("preset.switched", { n })); requestArcadeFx(key, "toggle"); }
        else { say(slot.lock ? t(`preset.${slot.lock}`) : t(`preset.${result?.reason ?? "SAVE_FAILED"}`) || t("preset.SAVE_FAILED")); requestArcadeFx(key, "denied"); }
        onSwitched();
      });
      key.dataset.presetSlot = String(slot.slot);
      key.setAttribute("aria-pressed", String(slot.active));
      if (slot.lock) {
        key.dataset.lock = slot.lock;
        const lock = tamerEmblem("lock-rank", { size: 18 });
        if (lock) key.append(lock);
        key.append(el("b", "cm-journey__preset-no", String(n)), el("span", "cm-journey__preset-lock", t(`preset.${slot.lock}`)));
      } else {
        if (slot.line) key.append(talentIcon(`line-${slot.line}`, { size: 28 }));
        else key.append(el("i", "cm-journey__preset-empty"));
        key.append(el("b", "cm-journey__preset-no", String(n)), el("span", "cm-journey__preset-spent", slot.spent > 0 ? String(slot.spent) : t("preset.empty")));
      }
      const what = slot.lock ? t(`preset.${slot.lock}`) : slot.line ? `${talentText(`line.${slot.line}`)} ${slot.spent}` : t("preset.empty");
      key.setAttribute("aria-label", `${t("preset.slot", { n })}・${what}`);
      row.append(key);
    }
    return row;
  }
  /** The talent web over the Journey: the same panel as the ranch's, with the build keys on top. */
  let talentSheet = null;
  function openTalentSheet() {
    if (talentSheet || !host.tamer) return;
    const held = host.featureLock?.("TALENTS") ?? null;
    if (held) { refuseFirstStepLock(null, held); return; }
    const sheet = el("div", "cm-journey__sheet");
    sheet.setAttribute("role", "dialog");
    sheet.setAttribute("aria-label", t("talents.title"));
    const bar = el("header", "cm-journey__sheet-head");
    const shut = button("cm-journey__key cm-arcade-key", t("sheet.close"), () => closeTalentSheet());
    shut.dataset.journeyAction = "close-talents";
    const leadPartner = () => {
      const entry = candidates.find((c) => c.instanceId === team[0]) ?? candidates[0] ?? null;
      return entry ? host.describe?.(entry)?.portrait ?? null : null;
    };
    const panel = createTamerTalentPanel({ frame: () => host.tamer?.() ?? null, learn: (id) => host.learnTalent?.(id) ?? { ok: false, reason: "SAVE_FAILED" },
      respec: () => host.respecTalents?.() ?? { ok: false, reason: "SAVE_FAILED" }, partner: leadPartner });
    const keys = () => {
      const row = presetKeys(() => { panel.render(); keys(); });
      bar.replaceChildren(el("strong", "cm-journey__sheet-title", t("talents.title")), ...(row ? [row] : []), shut);
    };
    keys();
    sheet.append(bar, panel.element);
    root.append(sheet);
    // PL-016 (prelaunch batch 2): Escape closes the web wherever focus is (a key the panel already used,
    // such as closing a reading, is left alone), and the listener leaves with the sheet.
    const doc = root.ownerDocument ?? globalThis.document;
    const onKey = (event) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      event.preventDefault();
      closeTalentSheet({ returnFocus: true });
    };
    doc?.addEventListener?.("keydown", onKey);
    talentSheet = { sheet, panel, release: () => doc?.removeEventListener?.("keydown", onKey) };
    shut.focus?.({ preventScroll: true });
    host.onTalentsOpen?.();
  }
  function closeTalentSheet({ returnFocus = true } = {}) {
    if (!talentSheet) return;
    talentSheet.release();
    talentSheet.panel.dispose();
    talentSheet.sheet.remove();
    talentSheet = null;
    paint();
    // Focus goes back to the key that opened the web (painted afresh above).
    if (returnFocus) root.querySelector?.('[data-journey-action="open-talents"]')?.focus?.({ preventScroll: true });
  }

  // After the station is painted: a short timer, not a frame callback (the app has one ticker and this is not it).
  const requestFrame = (run) => globalThis.setTimeout(run, 34);
  /** A rank the pour just opened: the host plays the one rank-up ceremony (RANK_UP_CEREMONY_20261216). */
  function announceUnlock() { host.announceRank?.(); }

  function stars(n) { return "★".repeat(n) + "☆".repeat(3 - n); }

  // JOURNEY_MAIN_LINE_20261208: a zone is a map. Its six stages sit on a dotted route over the zone's own terrain
  // (a cropped Blender hunt-map render), the story chapters ride on the same route (one before the first stage,
  // zone 1's second after its boss), a red pin marks the stage to play next, and the rift chart opens from the
  // zone's header. A chapter plays on the ranch and the Journey comes back to this zone afterwards.
  function paintZones() {
    const campaign = host.campaign();
    // One main line (Owner 2026-12-19): the story and the stages share one order (data/storyMainLine.js). A stage opens
    // when the campaign opens it AND every chapter before it was watched; a cleared stage always stays open.
    const told = typeof host.openStory === "function" ? host.story?.() ?? null : null;
    const line = told ? mainLineState({ stars: Object.fromEntries(campaign.zones.flatMap((z) => z.stages.map((st) => [`${z.zone}-${st.stage}`, st.stars]))),
      clearedStory: (told.vnStates ?? []).filter((row) => row.state === "cleared").map((row) => row.id), chapter1Seen: told.chapter1Seen === true }) : null;
    const story = told ? { ...told, line } : null;
    const frame = !line ? campaign : { ...campaign, zones: campaign.zones.map((z) => ({ ...z, stages: z.stages.map((st) => {
      const id = `${z.zone}-${st.stage}`;
      return { ...st, open: st.open && mainLineStep(line, id).open, needs: st.open ? mainLineNeeds(line, id) : null };
    }) })) };
    const nextChapter = mainLineChapterNext(line);
    if (selectedZone === null) selectedZone = line?.next?.zone ?? [...frame.zones].reverse().find((z) => z.open)?.zone ?? 1;
    const zone = frame.zones[selectedZone - 1];
    if (selectedStage === null || !zone.stages[selectedStage - 1]?.open) selectedStage = [...zone.stages].reverse().find((st) => st.open)?.stage ?? 1;
    const panel = el("div", "cm-journey__zones");
    const strip = el("div", "cm-journey__zone-strip");
    strip.setAttribute("role", "tablist");
    for (const z of frame.zones) {
      const chip = button("cm-journey__zone-chip", "", () => { selectedZone = z.zone; selectedStage = null; paint(); });
      chip.dataset.zone = String(z.zone);
      chip.setAttribute("aria-selected", String(z.zone === selectedZone));
      chip.disabled = !z.open;
      chip.append(el("span", "cm-journey__zone-no", t("zone.label", { zone: z.zone })), el("strong", "", t(`zone.${z.zone}`)),
        el("span", "cm-journey__zone-stars", t("zone.stars", { stars: z.stars, total: frame.chestStars })));
      strip.append(chip);
    }
    // JOURNEY_GLANCE_20261118: what earns each star, as three short chips (the sentence is their accessible name).
    const legend = el("p", "cm-journey__stars-legend");
    legend.setAttribute("aria-label", t("zone.rule"));
    for (const [count, key] of [[1, "zone.star1"], [2, "zone.star2"], [3, "zone.star3"]]) {
      const chip = el("span", "cm-journey__star-chip");
      chip.append(el("b", "", "★".repeat(count)), el("span", "", t(key)));
      legend.append(chip);
    }
    panel.append(strip, legend);
    // The zone's header: its number and name, the chest's stars, and the rift chart (the whole story) as a key.
    const head = el("div", "cm-journey__map-head");
    const name = el("span", "cm-journey__map-name");
    name.append(el("span", "cm-journey__zone-no", t("zone.label", { zone: zone.zone })), el("strong", "", t(`zone.${zone.zone}`)));
    const chest = el("span", "cm-journey__map-chest");
    chest.dataset.open = String(Boolean(zone.chest));
    chest.setAttribute("aria-label", zone.chest ? t("zone.chestOpen") : t("zone.chest", { diamonds: CAMPAIGN_ZONE_CHEST.diamonds, tickets: CAMPAIGN_ZONE_CHEST.tickets }));
    chest.append(glyph("chest"), el("b", "", t("map.chest", { stars: zone.stars, total: frame.chestStars })));
    head.append(name, chest);
    if (story) {
      const chart = button("cm-journey__chart cm-arcade-key", t("map.starMap"), () => host.openStory({ map: true, zone: zone.zone, chapterId: journeyZoneFocusChapter(zone.zone, story) }));
      chart.dataset.journeyAction = "star-map";
      // GOAL_CHAIN_20261211: the story stays on the map under a padlock until its goal is claimed.
      markFirstStepLock(chart, host.featureLock?.("STORY") ?? null);
      head.append(chart);
    }
    panel.append(head);
    // Batch 6 endgame navigation: after 6-6 is cleared, show the 6 Hard Gatekeepers progress tracker with 1-tap jumps.
    const mainStoryCleared = frame.zones.length >= 6 && (frame.zones[5]?.stages?.[5]?.stars ?? 0) > 0;
    if (mainStoryCleared) {
      const hardBosses = frame.zones.map((z) => {
        const boss = z.stages[z.stages.length - 1];
        const hard = boss?.tiers?.find((row) => row.tier === "HARD") ?? null;
        return { zone: z.zone, stage: boss?.stage ?? 6, beaten: Boolean(hard?.beaten), open: Boolean(hard?.open) };
      });
      const done = hardBosses.filter((b) => b.beaten).length;
      const tracker = el("section", "cm-journey__endgame");
      tracker.dataset.journeyCard = "endgame";
      const egHead = el("div", "cm-journey__endgame-head");
      egHead.append(el("strong", "cm-journey__endgame-title", t("endgame.title")),
        el("span", "cm-journey__endgame-count", t("endgame.progress", { done, total: hardBosses.length })));
      const pips = el("div", "cm-journey__endgame-pips");
      for (const b of hardBosses) {
        const jump = button("cm-journey__endgame-pip", `${b.zone}-${b.stage}`, () => {
          selectedZone = b.zone; selectedStage = b.stage;
          if (b.open) selectedTier = "HARD";
          paint();
          setTimeout(() => { if (!disposed) root.querySelector('.cm-journey__detail')?.scrollIntoView?.({ block: "nearest" }); }, 0);
        });
        jump.dataset.beaten = String(b.beaten);
        jump.setAttribute("aria-pressed", String(selectedZone === b.zone && selectedStage === b.stage && selectedTier === "HARD"));
        pips.append(jump);
      }
      const egFoot = el("div", "cm-journey__endgame-links");
      if (done >= hardBosses.length) egFoot.append(el("span", "cm-journey__endgame-done", t("endgame.allDone")));
      const goTower = button("cm-journey__key cm-arcade-key", t("endgame.goTower"), () => { tab = "TOWER"; followFloor = "OPEN"; paint(); });
      goTower.dataset.journeyAction = "endgame-tower";
      const goWorkshop = button("cm-journey__key cm-arcade-key", t("endgame.goWorkshop"), () => { tab = "FEED"; paint(); });
      goWorkshop.dataset.journeyAction = "endgame-workshop";
      egFoot.append(goTower, goWorkshop);
      tracker.append(egHead, pips, egFoot);
      panel.append(tracker);
    }
    // The next step is a chapter: one strip with one big key above the map, where a phone shows it without scrolling.
    if (nextChapter && nextChapter.zone <= zone.zone) {
      const words = mainLineChapterText(nextChapter, getLocale());
      const card = el("section", "cm-journey__next");
      card.dataset.chapter = nextChapter.id;
      const head = el("p", "cm-journey__next-title");
      head.append(glyph("book"), el("span", "cm-journey__next-no", storyStageText("LINE_CHAPTER", getLocale(), { n: nextChapter.number })), el("b", "", words.title));
      const read = button("cm-journey__go cm-arcade-key", storyStageText("LINE_READ", getLocale()), () => {
        readChapter(read, { chapterId: nextChapter.play.vnChapterId ?? nextChapter.play.chapterId, zone: nextChapter.zone });
      });
      read.dataset.journeyAction = "read-next";
      card.setAttribute("aria-label", storyStageText("LINE_NEXT", getLocale()));
      card.append(head, read);
      panel.append(card);
    }
    const map = el("div", "cm-journey__map");
    map.dataset.zone = String(zone.zone);
    const art = journeyZoneMapSrc(zone.zone);
    if (art) {
      const image = el("img", "cm-journey__map-art");
      Object.assign(image, { src: art, alt: "", decoding: "async" });
      image.addEventListener("error", () => image.remove(), { once: true });
      map.append(image);
    }
    // The route: dotted all the way, solid gold as far as the stages already cleared.
    const cleared = zone.stages.filter((st) => st.stars > 0).length;
    const route = svgElement("svg");
    route.setAttribute("class", "cm-journey__route");
    route.setAttribute("viewBox", "0 0 100 100");
    route.setAttribute("preserveAspectRatio", "none");
    route.setAttribute("aria-hidden", "true");
    for (const orientation of ["portrait", "landscape"]) {
      for (const [kind, through] of [["trail", null], ["walked", cleared > 0 ? cleared : null]]) {
        if (kind === "walked" && through === null) continue;
        for (const layer of ["edge", kind]) {
          const path = svgElement("path");
          path.setAttribute("d", journeyZoneRoutePath(zone.zone, orientation, through));
          path.setAttribute("class", `cm-journey__route-${layer}`);
          path.setAttribute("data-orientation", orientation);
          if (kind === "trail") path.setAttribute("data-dotted", "");
          path.setAttribute("vector-effect", "non-scaling-stroke");
          route.append(path);
        }
      }
    }
    map.append(route);
    const frontier = [...zone.stages].reverse().find((st) => st.open)?.stage ?? 1;
    // A stage or chapter that still waits says what for; the map stays where it is.
    const waitsFor = (needs) => needs?.kind === "stage" ? storyStageText("LINE_NEED_STAGE", getLocale(), { stage: needs.id }) : t("chapter.needPrev", { n: needs?.number ?? 1 });
    for (const st of zone.stages) {
      const node = button("cm-journey__stage", "", () => {
        if (!st.open && st.needs) { say(waitsFor(st.needs)); requestArcadeFx(node, "denied"); return; }
        selectedStage = st.stage; followPick = true; paint();
      });
      node.dataset.stage = `${zone.zone}-${st.stage}`;
      node.dataset.stars = String(st.stars);
      node.setAttribute("aria-pressed", String(st.stage === selectedStage));
      node.disabled = !st.open && !st.needs;
      if (!st.open && st.needs) node.dataset.waits = "true";
      if (st.boss) node.dataset.boss = st.stage === 6 ? "zone" : "mid";
      node.append(portrait(host.speciesPortrait(Number(st.lead.slice(8))), "cm-journey__face"), el("span", "cm-journey__stage-no", `${zone.zone}-${st.stage}`),
        el("span", "cm-journey__stage-stars", stars(st.stars)));
      if (st.boss) {
        const mark = el("b", "cm-journey__mark cm-journey__mark--guardian");
        mark.append(glyph("crown"));
        mark.setAttribute("aria-label", t(st.stage === 6 ? "stage.boss" : "stage.mid"));
        node.append(mark);
      }
      map.append(placeOnMap(node, journeyZoneRoutePoint(zone.zone, st.stage)));
    }
    // The story on the route. A chapter not open yet says which one comes first, and stays on the map.
    const chapters = story ? journeyZoneStoryNodes(zone.zone, story) : [];
    for (const chapter of chapters) {
      const key = button("cm-journey__chapter", "", () => {
        if (chapter.state === "locked") { say(chapter.needs?.kind === "stage" ? waitsFor(chapter.needs) : t("chapter.needPrev", { n: journeyChapterNeeds(chapter) })); requestArcadeFx(key, "denied"); return; }
        readChapter(key, { chapterId: chapter.play.vnChapterId ?? chapter.play.chapterId, zone: zone.zone });
      });
      key.dataset.chapter = chapter.id;
      key.dataset.kind = chapter.kind;
      key.dataset.state = chapter.state;
      key.dataset.journeyAction = "chapter";
      if (chapter.unread) key.dataset.unread = "true";
      key.setAttribute("aria-label", `${chapter.kind === "side" ? t("map.side") : chapter.kind === "hub" ? mainLineChapterText(chapter, getLocale()).title : t("map.chapter", { n: chapter.number })}・${t(`chapter.${chapter.state}`)}`);
      key.append(glyph("book"), el("b", "cm-journey__chapter-no", chapter.kind === "side" ? t("map.side") : chapter.kind === "hub" ? "＋" : String(chapter.number)));
      if (chapter.state === "locked") { const lock = tamerEmblem("lock-rank", { size: 14 }); if (lock) key.append(lock); }
      map.append(placeOnMap(key, chapter.point));
    }
    // The route's end: a zone that ends on a chapter shows it there; otherwise it ends on the zone chest.
    if (!chapters.some((chapter) => chapter.at === "end")) {
      const goal = el("span", "cm-journey__goal");
      goal.dataset.open = String(Boolean(zone.chest));
      goal.setAttribute("role", "img");
      goal.setAttribute("aria-label", t("map.chest", { stars: zone.stars, total: frame.chestStars }));
      goal.append(glyph("chest"));
      map.append(placeOnMap(goal, journeyZoneRoutePoint(zone.zone, "end")));
    }
    const pin = el("span", "cm-journey__pin");
    // The pin stands on the next step of the main line: a stage, or the chapter waiting between two stages.
    const pinChapter = nextChapter?.zone === zone.zone ? nextChapter : null;
    pin.setAttribute("role", "img");
    pin.setAttribute("aria-label", `${t("map.here")} ${pinChapter ? t("map.chapter", { n: pinChapter.number }) : `${zone.zone}-${frontier}`}`);
    pin.append(glyph("pin"));
    map.append(placeOnMap(pin, journeyZoneRoutePoint(zone.zone, pinChapter ? pinChapter.at : frontier)));
    const st = zone.stages[selectedStage - 1];
    // BOSS_TIERS_20261220: a beaten gatekeeper can be fought again, harder. The strength picked here is what the key starts.
    const tiers = st.tiers?.[0].beaten ? st.tiers : null;
    const tier = tiers?.find((row) => row.tier === selectedTier && row.open && row.tier !== "NORMAL") ?? null;
    const tierName = (id) => t(`tier.${id}`);
    const detail = el("div", "cm-journey__detail");
    const title = el("p", "cm-journey__stage-title");
    title.append(portrait(host.speciesPortrait(Number(st.lead.slice(8))), "cm-journey__face cm-journey__face--small"), el("b", "", `${zone.zone}-${st.stage}`),
      el("span", "cm-journey__stage-stars", stars(st.stars)));
    const rewards = el("div", "cm-journey__rewards");
    rewards.append(el("span", "cm-journey__rewards-title", t("tower.rewards")), el("span", "cm-journey__reward", t("tower.crystals", { value: st.rewards.crystals.toLocaleString() })));
    if (st.rewards.tickets) rewards.append(el("span", "cm-journey__reward", t("tower.tickets", { value: st.rewards.tickets })));
    if (st.stars > 0) rewards.dataset.claimed = "true";
    if (tier) rewards.replaceChildren(...tierPrize(st, tier));
    if (tier) rewards.dataset.claimed = String(tier.beaten);
    // STAGE_MECHANICS_20261215: the stage's one special rule, read before the fight -- mark, name, one line.
    if (st.mechanic) {
      const mechanic = el("p", "cm-journey__mechanic");
      mechanic.dataset.mechanic = st.mechanic;
      mechanic.append(glyph(st.mechanic), el("b", "", t(`mechanic.${st.mechanic}.name`)), el("span", "", st.mechanic==="LAMP" ? "" : t(`mechanic.${st.mechanic}.rule`)));
      mechanic.setAttribute("aria-label", `${t("mechanic.label")}: ${t(`mechanic.${st.mechanic}.name`)}`);
      detail.append(title, mechanic, rewards);
    } else detail.append(title, rewards);
    if (tiers) {
      const picker = el("div", "cm-journey__tiers");
      picker.setAttribute("role", "group");
      picker.setAttribute("aria-label", t("tier.label"));
      for (const row of tiers) {
        const key = button("cm-journey__tier cm-arcade-key", tierName(row.tier), () => {
          if (!row.open) { say(row.waits === "STORY" ? t("tier.waitsStory") : t("tier.waitsPrev", { tier: tierName(row.waits) })); requestArcadeFx(key, "denied"); return; }
          selectedTier = row.tier; followPick = true; paint();
        });
        key.dataset.tier = row.tier;
        key.dataset.state = row.open ? row.beaten ? "beaten" : "open" : "locked";
        key.setAttribute("aria-pressed", String((tier?.tier ?? "NORMAL") === row.tier));
        if (!row.open) { const lock = tamerEmblem("lock-rank", { size: 14 }); if (lock) key.append(lock); }
        else if (row.beaten) key.setAttribute("aria-label", `${tierName(row.tier)}・${t("tier.beaten")}`);
        picker.append(key);
      }
      title.after(picker);
      if (tier) {
        const rule = BOSS_TIERS[tier.tier], more = (value) => Math.round((value - 1) * 100);
        const terms = el("p", "cm-journey__tier-terms");
        terms.dataset.tier = tier.tier;
        terms.append(el("span", "", t("tier.terms", { hp: more(rule.hp), power: more(rule.power), tempo: more(rule.tempo) })), ...(rule.lethal ? [el("b", "", t("tier.lethal"))] : []));
        rewards.before(terms);
      }
    }
    const actions = el("div", "cm-journey__pod-actions");
    const go = button(`${panel.querySelector?.(".cm-journey__next") ? "cm-journey__key" : "cm-journey__go"} cm-arcade-key`, tier ? t("tier.go", { zone: zone.zone, stage: st.stage, tier: tierName(tier.tier) }) : t("stage.challenge", { zone: zone.zone, stage: st.stage }), async () => {
      const overclock = overclockArmed.ZONE;
      overclockArmed.ZONE = false;
      const result = await host.challengeZone(zone.zone, st.stage, overclock && !tier, tier?.tier ?? "NORMAL");
      if (result?.ok === false && !disposed) { say(result.needs ? waitsFor(result.needs) : reasonText(result.reason)); requestArcadeFx(go, "denied"); paint(); }
    });
    go.dataset.journeyAction = "zone";
    go.disabled = !st.open;
    if (tier) overclockArmed.ZONE = false;
    const overclock = st.open && !tier ? overclockChip("ZONE", zone.zone) : null;
    if (overclock) detail.append(overclock);
    const sweep = button("cm-journey__key cm-arcade-key", `${t("stage.sweep")}・${t("stage.sweepLeft", { n: frame.sweepsLeft })}`, () => {
      const result = host.sweep(zone.zone, st.stage);
      if (result?.ok) say(t("sweep.got", { value: result.crystals.toLocaleString() }));
      paint();
    });
    sweep.dataset.journeyAction = "sweep";
    sweep.disabled = st.stars < 3 || frame.sweepsLeft <= 0;
    actions.append(go, ...(tier ? [] : [sweep]));
    detail.append(actions);
    const field = el("div", "cm-journey__field");
    field.append(map, detail);
    panel.append(field);
    body.replaceChildren(panel);
    // (A short timer, not a frame callback: this screen keeps to the one ticker.)
    if (followPick) { followPick = false; setTimeout(() => { if (!disposed) followPicked(); }, 0); }
    if (coach === "challenge" && st.open && st.stars === 0) {
      // On a phone the key sits under the map: bring it up once, and keep it marked until the stage is won.
      go.dataset.coach = "true";
      // (Looked up again when it runs: a repaint in between replaces the key.)
      if (!coachShown) { coachShown = true; setTimeout(() => { if (!disposed) root.querySelector('[data-coach="true"]')?.scrollIntoView?.({ block: "center" }); }, 350); }
    }
  }

  // Practice series: one partner, three rivals, the battle plan chosen (or kept) between bouts.
  let practicePick = host.prefill?.practiceInstanceId ?? null, practiceRulesOpen = false;
  function paintPractice() {
    const p = host.practice, pt = p.text, current = p.frame();
    const panel = el("div", "cm-journey__practice");
    // JOURNEY_GLANCE_20261118: the rules sit behind a ? key (tap to show, tap again to hide), not as two sentences.
    const rules = el("p", "cm-journey__practice-rule", `${pt("practice.hint")} ${pt("practice.rule")}`);
    rules.hidden = !practiceRulesOpen;
    const ask = button("cm-journey__ask cm-arcade-key", "?", () => { practiceRulesOpen = !practiceRulesOpen; paint(); });
    ask.setAttribute("aria-label", pt("practice.hint"));
    ask.setAttribute("aria-expanded", String(practiceRulesOpen));
    const askRow = el("div", "cm-journey__ask-row");
    askRow.append(el("strong", "cm-journey__team-title", pt("practice.title")), ask);
    panel.append(askRow, rules);
    const series = current?.series ?? null;
    const partnerId = series?.instanceId ?? practicePick;
    panel.append(el("p", "cm-journey__team-title", pt("practice.partner")));
    const roster = el("div", "cm-journey__team");
    const eligible = candidates.filter((c) => c.admission?.ok);
    const speciesCount = new Map();
    for (const entry of eligible) speciesCount.set(entry.speciesId, (speciesCount.get(entry.speciesId) ?? 0) + 1);
    for (const entry of eligible) {
      const look = host.describe(entry);
      const chip = button("cm-journey__member", "", () => {
        if (busy) return;
        if (series && series.instanceId !== entry.instanceId) p.end();
        practicePick = entry.instanceId; paint();
      });
      chip.dataset.instanceId = entry.instanceId;
      chip.setAttribute("aria-pressed", String(entry.instanceId === partnerId));
      const moodTag = moodBadge(look.mood);
      const tendency = p.tendencyOf?.(entry.instanceId)?.kind ?? null;
      const tendencyTag = tendency ? el("span", "cm-journey__tendency", partnerTendencyText(`tag.${tendency}`)) : null;
      const twin = (speciesCount.get(entry.speciesId) ?? 0) > 1;
      const label = twin && look.speciesLabel && look.name !== look.speciesLabel ? `${look.name} (${look.speciesLabel})` : look.name;
      chip.append(portrait(look.portrait), el("span", "cm-journey__member-name", label), ...(tendencyTag ? [tendencyTag] : []), ...(look.styleChip ? [look.styleChip] : []), ...(moodTag ? [moodTag] : []));
      roster.append(chip);
    }
    if (eligible.length === 0) { panel.append(emptyTeamCard()); body.replaceChildren(panel); return; }
    panel.append(roster);
    if (!partnerId) { body.replaceChildren(panel); return; }
    // P2: the TP this partner carries into the next bout (what a skill-heavy plan spends).
    const tp = p.tpOf?.(partnerId);
    if (tp) {
      const meter = el("div", "cm-journey__tp");
      const bar = el("span", "cm-journey__tp-bar");
      const fill = el("i");
      fill.style.transform = `scaleX(${tp.max > 0 ? Math.max(0, Math.min(1, tp.current / tp.max)) : 0})`;
      bar.append(fill);
      meter.append(el("span", "cm-journey__tp-label", pt("practice.tp", { n: tp.current, max: tp.max })), bar);
      panel.append(meter);
    }
    // The three bouts and what happened in each.
    const bouts = series?.bouts ?? null;
    const list = el("ol", "cm-journey__bouts");
    for (let n = 1; n <= 3; n++) {
      const info = bouts?.[n - 1], result = series?.results?.[n - 1];
      const row = el("li", "cm-journey__bout");
      row.dataset.bout = String(n);
      row.dataset.state = result ? (result.won ? "won" : "lost") : current?.nextBout === n ? "next" : "waiting";
      row.append(el("span", "cm-journey__bout-no", pt("practice.round", { n, foe: pt(p.foeKey(info?.kind ?? (n === 3 ? "TEAM" : n === 1 ? "NORMAL_RIVAL" : "SECOND_RIVAL"))) })));
      const foes = el("span", "cm-journey__floor-foes");
      for (const species of info?.species ?? []) foes.append(portrait(host.speciesPortrait(species), "cm-journey__foe"));
      row.append(foes);
      // The trio is the series' last bout: winning it clears the series for a bonus.
      if (n === 3 && !result) row.append(el("span", "cm-journey__bout-clear", pt("practice.clearTag", { clear: current?.clearCrystals ?? 150 })));
      if (result) {
        row.append(el("b", `cm-journey__mark${result.won ? " cm-journey__mark--done" : ""}`, pt(result.won ? "practice.won" : "practice.lost")));
        // The A side of the playtest sees outcomes only: the counts would hand it the B side's causal record.
        if (result.counts && p.variant !== "A") row.append(el("span", "cm-journey__bout-line", pt("practice.boutLine", { plan: pt(`plan.${result.tactic}`), total: result.total, skill: result.counts.skill, seconds: Math.round(result.seconds) })));
      }
      list.append(row);
    }
    panel.append(list);
    // What it remembers: one line per bout where something worth remembering actually happened.
    // Memories are kept either way; the A side sees them only after its comparison (not in this prototype).
    const memories = p.variant === "A" ? [] : (series?.results ?? []).filter((r) => r.memory);
    for (const r of memories) {
      const foe = pt(p.foeKey(r.kind)), planName = pt(`plan.${r.tactic}`);
      panel.append(withGameIcon(el("p", "cm-journey__memory", pt("practice.memory", { line: pt(`practice.memory.${r.memory.kind}`, { ...r.memory, plan: planName, foe }) })), "pen"));
    }
    panel.append(el("p", "cm-journey__hint", pt("practice.reward", { crystals: current?.crystals ?? 150, clear: current?.clearCrystals ?? 150 })));
    const actions = el("div", "cm-journey__pod-actions");
    const next = current?.nextBout ?? null;
    if (series && next === null) {
      panel.append(el("p", "cm-journey__best", pt(current?.cleared ? "practice.cleared" : "practice.done")));
      const again = button("cm-journey__go cm-arcade-key", pt("practice.again"), () => { p.start(partnerId); paint(); });
      again.dataset.journeyAction = "practice-again";
      actions.append(again);
    } else {
      const n = next ?? 1;
      const go = button("cm-journey__go cm-arcade-key", pt("practice.start", { n }), () => void startPractice(partnerId));
      go.dataset.journeyAction = "practice";
      go.disabled = busy;
      actions.append(go);
    }
    if (typeof p.downloadLog === "function") {
      const log = button("cm-journey__key cm-arcade-key", pt("practice.log"), () => p.downloadLog());
      log.dataset.journeyAction = "practice-log";
      actions.append(log);
    }
    panel.append(actions);
    body.replaceChildren(panel);
  }

  // ---- WAVE_RUN_20261118: 故事模式 and 挑戰模式 ----
  const waveArt = (name, className) => { const node = el("img", className); node.src = `${host.wave.artBase}${name}.webp`; node.alt = ""; node.draggable = false; return node; };
  function paintStoryMode() {
    const w = host.wave, panel = el("div", "cm-journey__wave cm-journey__wave--story");
    const card = el("div", "cm-journey__wave-card");
    // JOURNEY_MAIN_LINE_20261208: off the row (its chapters ride on the zone maps); with ?modes=all it opens the chart.
    card.append(waveArt("wave-flag", "cm-journey__wave-art"), el("strong", "cm-journey__wave-title", w.text("mode.story")));
    const open = button("cm-journey__go cm-arcade-key", t("map.starMap"), () => host.openStory({ map: true }));
    open.dataset.journeyAction = "story-mode";
    panel.append(card, open);
    body.replaceChildren(panel);
  }
  function paintChallenge() {
    const w = host.wave, frame = w.frame(), run = frame?.run?.mode === "CHALLENGE" ? frame.run : null;
    const panel = el("div", "cm-journey__wave cm-journey__wave--challenge");
    const card = el("div", "cm-journey__wave-card");
    card.append(waveArt("threat", "cm-journey__wave-art"), el("strong", "cm-journey__wave-title", w.text("mode.challenge")));
    if (w.best?.() > 0) card.append(el("span", "cm-journey__wave-chip", w.text("best", { n: w.best() })));
    panel.append(card);
    const meta = el("div", "cm-journey__wave-meta");
    meta.append(
      el("span", "cm-journey__wave-brief", uiText("CHALLENGE_THREAT_LINE")),
      el("span", "cm-journey__wave-safe", uiText("CHALLENGE_RULE_SAFE"))
    );
    panel.append(meta);
    if (run) {
      // A run saved between waves (a reload or the field's back): its loot, and the same two keys as the rest.
      const loot = el("div", "cm-journey__wave-loot");
      loot.append(waveArt("wave-flag", "cm-journey__wave-icon"), el("b", "", w.text("cleared", { n: run.wave })),
        waveArt("loot-bag", "cm-journey__wave-icon"), el("b", "", String(frame.picked?.bits ?? 0)));
      const keys = el("div", "cm-journey__wave-keys");
      const leave = button("cm-journey__key cm-arcade-key", w.text("leave"), () => {
        const done = w.leave();
        if (done?.ok) say(`${w.text("over.LEFT")} +${done.finished?.bits ?? 0}`);
        paint();
      });
      leave.dataset.journeyAction = "wave-leave";
      leave.disabled = busy || run.status !== "REST";
      const resume = button("cm-journey__go cm-arcade-key", w.text("resume", { n: run.wave + 1 }), () => void startChallenge(null));
      resume.dataset.journeyAction = "wave-resume";
      resume.disabled = busy;
      keys.append(leave, resume);
      panel.append(loot, keys);
      body.replaceChildren(panel);
      return;
    }
    const finished = frame?.finished?.mode === "CHALLENGE" && frame.finished.runId !== dismissedWaveRunId ? frame.finished : null;
    if (finished) {
      const debrief = el("section", "cm-journey__wave-debrief");
      debrief.dataset.status = String(finished.status ?? "");
      const headRow = el("div", "cm-journey__wave-debrief-head");
      const heading = el("strong", "cm-journey__wave-debrief-title", uiText("WAVE_DEBRIEF_TITLE"));
      headRow.append(heading);
      if (finished.waves > 0 && finished.waves >= (w.best?.() ?? 0)) {
        headRow.append(withUiIcon(el("span", "cm-journey__wave-debrief-best", uiText("WAVE_DEBRIEF_NEW_BEST")), "trophy"));
      }
      const dismiss = button("cm-journey__wave-debrief-close", "✕", () => {
        dismissedWaveRunId = finished.runId;
        paint();
      });
      dismiss.setAttribute("aria-label", uiText("WAVE_DEBRIEF_DISMISS"));
      headRow.append(dismiss);
      const outcomeLine = el("p", "cm-journey__wave-debrief-status", w.text(`over.${finished.status}`));
      const statsRow = el("div", "cm-journey__wave-debrief-stats");
      statsRow.append(el("span", "cm-journey__wave-debrief-pill", w.text("cleared", { n: finished.waves })));
      statsRow.append(el("span", "cm-journey__wave-debrief-pill cm-journey__wave-debrief-pill--bits", uiText("WAVE_DEBRIEF_BITS", { bits: (finished.bits ?? 0).toLocaleString() })));
      if ((finished.syncBonusPercent ?? 0) > 0) {
        statsRow.append(el("span", "cm-journey__wave-debrief-pill cm-journey__wave-debrief-pill--streak", uiText("WAVE_DEBRIEF_STREAK", { percent: finished.syncBonusPercent })));
      }
      const itemTotal = Object.values(finished.items ?? {}).reduce((sum, n) => sum + (Number(n) || 0), 0);
      if (itemTotal > 0) {
        statsRow.append(el("span", "cm-journey__wave-debrief-pill", uiText("WAVE_DEBRIEF_ITEMS", { count: itemTotal })));
      }
      debrief.append(headRow, outcomeLine, statsRow);
      const syncGains = w.lastSyncGains?.();
      if (finished.waves > 0 && syncGains?.gains?.length) {
        const totalExp = syncGains.gains.reduce((sum, g) => sum + (g.amount ?? 0), 0);
        const notes = [];
        if (totalExp > 0) notes.push(uiText("WAVE_DEBRIEF_SYNC_EXP", { exp: totalExp.toLocaleString() }));
        for (const g of syncGains.gains) {
          const entry = candidates.find((c) => c.instanceId === g.instanceId);
          const name = entry ? host.describe(entry).name : g.instanceId;
          if ((g.after?.level ?? 0) > (g.before?.level ?? 0)) {
            notes.push(uiText("WAVE_DEBRIEF_LEVEL_UP", { name, before: g.before.level, after: g.after.level }));
          } else if (g.capped) {
            notes.push(uiText("WAVE_DEBRIEF_CAPPED", { name }));
          }
        }
        const evoHits = findEvolutionGateCrossings({
          syncGains,
          participants: candidates.map((c) => ({ ...c, displayName: host.describe(c).name }))
        });
        for (const hit of evoHits) {
          notes.push(uiText("DIAG_EVO_GATE_CROSSED", { name: hit.name, level: hit.level }));
        }
        if (notes.length > 0) debrief.append(el("p", "cm-journey__wave-debrief-sync", notes.join(" · ")));
      }
      const nextActions = el("div", "cm-journey__wave-debrief-actions");
      if (typeof host.onGoRoster === "function") {
        const rosterBtn = button("cm-journey__key cm-arcade-key", uiText("LOOP_GO_ROSTER"), () => host.onGoRoster());
        rosterBtn.dataset.journeyAction = "debrief-roster";
        nextActions.append(rosterBtn);
      }
      if (typeof host.onGoHunt === "function") {
        const huntBtn = button("cm-journey__key cm-arcade-key", uiText("LOOP_GO_HUNT"), () => host.onGoHunt());
        huntBtn.dataset.journeyAction = "debrief-hunt";
        nextActions.append(huntBtn);
      }
      if (nextActions.childElementCount > 0) debrief.append(nextActions);
      panel.append(debrief);
    }
    panel.append(el("p", "cm-journey__team-title", w.text("team", { n: `${team.length}/3` })));
    const roster = el("div", "cm-journey__team");
    const eligible = candidates.filter((c) => c.admission?.ok);
    for (const entry of eligible) {
      const look = host.describe(entry), sync = host.syncOf(entry.instanceId);
      const chip = button("cm-journey__member", "", () => {
        team = team.includes(entry.instanceId) ? team.filter((id) => id !== entry.instanceId) : team.length < 3 ? [...team, entry.instanceId] : team;
        paint();
      });
      chip.dataset.instanceId = entry.instanceId;
      chip.setAttribute("aria-pressed", String(team.includes(entry.instanceId)));
      const lvLabel = sync.next > 0 ? `★${sync.star ?? 1} ${syncText("level", { level: sync.level })}` : `★${sync.star ?? 1} ${syncText("level.max")}`;
      const moodTag = moodBadge(look.mood);
      chip.append(portrait(look.portrait), el("span", "cm-journey__member-name", look.name), ...(look.styleChip ? [look.styleChip] : []),
        ...(moodTag ? [moodTag] : []),
        el("span", "cm-journey__member-lv", lvLabel));
      roster.append(chip);
    }
    const go = button("cm-journey__go cm-arcade-key", w.text("start"), () => void startChallenge([...team]));
    go.dataset.journeyAction = "wave-start";
    go.disabled = busy || team.length === 0;

    if (eligible.length === 0) panel.append(emptyTeamCard(), go);
    else panel.append(roster, teamResonanceBanner(team), go);
    body.replaceChildren(panel);
  }
  async function startChallenge(ids) {
    if (busy) return;
    busy = true; paint();
    try {
      const result = await host.wave.start(ids);
      if (result?.ok === false && !disposed) say(result.message ?? result.reason ?? "");
    } finally { busy = false; if (!disposed) paint(); }
  }

  async function startPractice(partnerId) {
    if (busy) return;
    const p = host.practice;
    if (!p.frame()?.series) { const begun = p.start(partnerId); if (!begun?.ok) { say(p.text("practice.pick")); return; } }
    busy = true; paint();
    try {
      const result = await p.challenge();
      if (result?.ok === false) say(result.message ?? result.reason ?? "");
    } finally { busy = false; if (!disposed) paint(); }
  }

  function paintDungeon() {
    const dg = host.dungeon;
    const panel = el("section", "cm-journey__panel cm-dungeon");
    panel.append(
      el("h2", "cm-dungeon__title", cyberDungeonText("title")),
      el("p", "cm-dungeon__sub", cyberDungeonText("subtitle"))
    );
    const run = dg.frame?.() ?? null;
    if (!run) {
      // Sector selector + Party picker + Launch CTA
      panel.append(el("h3", "cm-dungeon__label", cyberDungeonText("sector.pick")));
      const sectors = el("div", "cm-dungeon__sectors");
      for (const sec of CYBER_DUNGEON_SECTORS) {
        const card = button("cm-dungeon__sector", "", () => { selectedDungeonSector = sec.id; paint(); });
        card.dataset.sector = String(sec.id);
        card.setAttribute("aria-pressed", String(selectedDungeonSector === sec.id));
        card.append(
          el("b", "cm-dungeon__sector-name", cyberDungeonText(`sector.${sec.id}.name`)),
          el("span", "cm-dungeon__sector-desc", cyberDungeonText(`sector.${sec.id}.desc`))
        );
        sectors.append(card);
      }
      panel.append(sectors, el("h3", "cm-dungeon__label", cyberDungeonText("party.pick")));
      const eligible = candidates.filter((c) => c.admission?.ok);
      const roster = el("div", "cm-journey__roster");
      for (const entry of eligible) {
        const look = host.describe(entry), sync = host.syncOf(entry.instanceId);
        const chip = button("cm-journey__member", "", () => {
          const i = team.indexOf(entry.instanceId);
          if (i >= 0) team.splice(i, 1);
          else if (team.length < 3) team.push(entry.instanceId);
          paint();
        });
        chip.setAttribute("aria-pressed", String(team.includes(entry.instanceId)));
        const tendency = host.practice?.tendencyOf?.(entry.instanceId) ?? null;
        const lvLabel = sync.next > 0 ? `★${sync.star ?? 1} ${syncText("level", { level: sync.level })}` : `★${sync.star ?? 1} ${syncText("level.max")}`;
        chip.append(
          portrait(look.portrait),
          el("span", "cm-journey__member-name", look.name),
          ...(tendency ? [el("span", "cm-journey__tendency", partnerTendencyText(`tag.${tendency.kind}`))] : []),
          el("span", "cm-journey__member-lv", lvLabel)
        );
        roster.append(chip);
      }

      const startBtn = button("cm-journey__go cm-arcade-key", cyberDungeonText("start"), () => {
        if (busy || !team.length) return;
        dg.start(selectedDungeonSector, [...team]);
        paint();
      });
      startBtn.dataset.dungeonAction = "start";
      startBtn.disabled = busy || team.length === 0;
      if (eligible.length === 0) panel.append(emptyTeamCard(), startBtn);
      else panel.append(roster, teamResonanceBanner(team), startBtn);
      body.replaceChildren(panel);
      return;
    }

    function roomLabel(tag, className, kind) {
      const label = el(tag, className, cyberDungeonText(`room.kind.${kind}`));
      if (kind === "COMBAT") return withUiIcon(label, "battle");
      return withGameIcon(label, { ELITE: "campfire", CAMPFIRE: "campfire", ALTAR: "altar", SIGNAL: "signal", BOSS: "rank-master" }[kind], 24);
    }
    // Active / Finished Run Stepper (1..5)
    const stepper = el("div", "cm-dungeon__stepper");
    for (let i = 0; i < run.totalRooms; i++) {
      const pip = el("span", "cm-dungeon__step", i === run.totalRooms - 1 ? "" : String(i + 1));
      if (i === run.totalRooms - 1) {
        withGameIcon(pip, "rank-master", 18);
        pip.setAttribute("aria-label", cyberDungeonText("room.kind.BOSS"));
      }
      pip.dataset.state = i < run.roomIndex ? "done" : i === run.roomIndex ? "current" : "locked";
      stepper.append(pip);
    }
    const progressHead = el("div", "cm-dungeon__head");
    progressHead.append(
      el("span", "cm-dungeon__progress", cyberDungeonText("room.progress", { n: run.roomIndex + 1, total: run.totalRooms })),
      el("span", "cm-dungeon__sector-tag", cyberDungeonText(`sector.${run.sectorId}.name`))
    );
    panel.append(progressHead, stepper);

    // Equipped Data Chips strip
    const chipsBox = el("div", "cm-dungeon__chips");
    chipsBox.append(el("span", "cm-dungeon__chips-title", cyberDungeonText("chips.title", { n: run.chips.length })));
    if (run.chips.length) {
      const chipRow = el("div", "cm-dungeon__chip-row");
      for (const id of run.chips) {
        const badge = el("span", "cm-dungeon__chip-pill", cyberDungeonText(`chip.${id}.name`));
        badge.title = cyberDungeonText(`chip.${id}.desc`);
        chipRow.append(badge);
      }
      chipsBox.append(chipRow);
    } else {
      chipsBox.append(el("span", "cm-dungeon__chips-empty", cyberDungeonText("chips.empty")));
    }
    panel.append(chipsBox);

    // Party HP/TP carry-over strip
    const squadStrip = el("div", "cm-dungeon__squad");
    for (const id of run.party) {
      const entry = candidates.find((c) => c.instanceId === id);
      const look = entry ? host.describe(entry) : { name: id, portrait: null };
      const ratio = run.carryRatioById?.[id] ?? { hp: 1, tp: 1 };
      const card = el("div", "cm-dungeon__ally");
      card.append(
        portrait(look.portrait, "cm-journey__face"),
        el("span", "cm-dungeon__ally-name", look.name),
        el("span", "cm-dungeon__ally-bars", `HP ${Math.round((ratio.hp ?? 1) * 100)}% · TP ${Math.round((ratio.tp ?? 1) * 100)}%`)
      );
      squadStrip.append(card);
    }
    panel.append(squadStrip);

    // State-specific interactive card
    const stage = el("div", "cm-dungeon__stage");
    if (run.status === "CLEARED" || run.status === "DEFEATED") {
      stage.dataset.outcome = run.status;
      stage.append(
        run.status === "CLEARED"
          ? withUiIcon(el("h3", "cm-dungeon__outcome", cyberDungeonText("result.cleared")), "trophy")
          : withGameIcon(el("h3", "cm-dungeon__outcome", cyberDungeonText("result.defeated")), "sparkle"),
        el("p", "cm-dungeon__summary", cyberDungeonText("result.summary", {
          cleared: run.clearedRooms, total: run.totalRooms, crystals: run.totalCrystals, bits: run.totalBits
        }))
      );
      if (run.altarGains?.length) {
        stage.append(el("p", "cm-dungeon__altar-note", cyberDungeonText("result.altarNote")));
      }
      const again = button("cm-journey__go cm-arcade-key", cyberDungeonText("result.again"), () => {
        dg.reset();
        paint();
      });
      again.dataset.dungeonAction = "reset";
      stage.append(again);
    } else if (run.status === "CHIP_DRAFT") {
      stage.append(el("h3", "cm-dungeon__stage-title", cyberDungeonText("draft.title")));
      const grid = el("div", "cm-dungeon__draft");
      for (const chipId of run.chipDraft) {
        const card = button("cm-dungeon__draft-card", "", () => {
          dg.pickChip(chipId);
          paint();
        });
        card.dataset.chipId = chipId;
        card.append(
          el("b", "cm-dungeon__draft-name", cyberDungeonText(`chip.${chipId}.name`)),
          el("span", "cm-dungeon__draft-desc", cyberDungeonText(`chip.${chipId}.desc`))
        );
        grid.append(card);
      }
      stage.append(grid);
    } else if (run.status === "DOOR_CHOICE") {
      stage.append(el("h3", "cm-dungeon__stage-title", cyberDungeonText("door.title")));
      const doors = el("div", "cm-dungeon__doors");
      run.doors.forEach((door, index) => {
        const card = button("cm-dungeon__door", "", () => {
          dg.chooseDoor(index);
          paint();
        });
        card.dataset.doorIndex = String(index);
        card.dataset.roomKind = door.kind;
        const sideLabel = run.doors.length > 1 ? cyberDungeonText(index === 0 ? "door.left" : "door.right") : cyberDungeonText("room.kind.BOSS");
        card.append(
          el("span", "cm-dungeon__door-side", sideLabel),
          roomLabel("b", "cm-dungeon__door-kind", door.kind),
          el("span", "cm-dungeon__door-cta", cyberDungeonText("door.enter"))
        );
        doors.append(card);
      });
      stage.append(doors);
    } else if (run.status === "EVENT" && run.activeRoom) {
      const room = run.activeRoom;
      stage.append(roomLabel("h3", "cm-dungeon__stage-title", room.kind));
      const opts = el("div", "cm-dungeon__events");
      if (room.kind === "CAMPFIRE") {
        stage.append(el("p", "cm-dungeon__event-desc", cyberDungeonText("event.campfire.desc")));
        opts.append(
          button("cm-dungeon__event-btn", cyberDungeonText("event.campfire.rest"), () => { dg.resolveEvent("REST"); paint(); }),
          button("cm-dungeon__event-btn", cyberDungeonText("event.campfire.spark"), () => { dg.resolveEvent("SPARK"); paint(); })
        );
      } else if (room.kind === "ALTAR") {
        stage.append(el("p", "cm-dungeon__event-desc", cyberDungeonText("event.altar.desc")));
        (room.options ?? []).forEach((opt, idx) => {
          const label = opt.kind === "RACE" ? taxonomyText(`race.${opt.key}`) : taxonomyText(`faction.${opt.key}`);
          opts.append(button("cm-dungeon__event-btn", cyberDungeonText("event.altar.option", { label, points: opt.points }), () => {
            dg.resolveEvent(idx);
            paint();
          }));
        });
      } else {
        stage.append(el("p", "cm-dungeon__event-desc", cyberDungeonText("event.signal.desc")));
        opts.append(
          button("cm-dungeon__event-btn", cyberDungeonText("event.signal.supply", { bits: room.supplyBits ?? 120, crystals: room.supplyCrystals ?? 30 }), () => {
            dg.resolveEvent("SUPPLY");
            paint();
          }),
          button("cm-dungeon__event-btn", cyberDungeonText("event.signal.hunt"), () => {
            dg.resolveEvent("HUNT");
            host.onGoHunt?.();
          })
        );
      }
      const icons = room.kind === "CAMPFIRE" ? ["campfire", "lightning"] : ["supplies", "signal"];
      Array.from(opts.children).forEach((option, i) => withGameIcon(option, room.kind === "ALTAR" ? "altar" : icons[i], 22));
      stage.append(opts);
    } else if (run.activeRoom) {
      const room = run.activeRoom;
      const isBoss = room.kind === "BOSS";
      stage.append(
        roomLabel("h3", "cm-dungeon__stage-title", room.kind),
        el("p", "cm-dungeon__foes", cyberDungeonText("room.foes", { count: room.presets?.length ?? 1, tier: room.tier ?? 1 }))
      );


      const fight = button("cm-journey__go cm-arcade-key", cyberDungeonText(isBoss ? "room.enterBoss" : "room.enterCombat"), async () => {
        if (busy) return;
        busy = true; paint();
        try {
          const res = await dg.fight();
          if (res?.ok === false && !disposed) say(res.message ?? res.reason ?? "");
        } finally { busy = false; if (!disposed) paint(); }
      });
      fight.dataset.dungeonAction = "fight";
      fight.disabled = busy;
      stage.append(fight);
    }

    if (run.status !== "CLEARED" && run.status !== "DEFEATED") {
      const abandon = button("cm-dungeon__abandon", cyberDungeonText("abandon"), () => {
        dg.abandon();
        paint();
      });
      stage.append(abandon);
    }
    panel.append(stage);
    body.replaceChildren(panel);
  }

  /** Scroll the picked stage (its stars and crown too) and its card into view; nothing moves when both already show. */
  function followPicked() {
    const node = body.querySelector('.cm-journey__map .cm-journey__stage[aria-pressed="true"]'), card = body.querySelector(".cm-journey__detail");
    const view = scrollerOf(node);
    if (!node || !card || !view) return;
    const frame = frameOf(view);
    // The stars and crown stand above the stage and its number plate hangs below; beside a wide map the card can end
    // above the stage. When both do not fit the stage comes first, and the card's start key stays in reach (journey.css).
    const stage = node.getBoundingClientRect(), sheet = card.getBoundingClientRect();
    const top = Math.min(stage.top - 20, sheet.top - 8), bottom = Math.max(stage.bottom + 14, sheet.bottom + 8);
    const delta = bottom - top <= frame.height ? (top < frame.top ? top - frame.top : Math.max(0, bottom - frame.bottom)) : stage.top - 20 - frame.top;
    glide(view, delta);
  }

  /** The tower's chosen floor stays clear of the challenge key; a tapped floor also brings up the first row of its team. */
  function followTower(why) {
    const row = body.querySelector('.cm-journey__floor[aria-pressed="true"]'), card = body.querySelector(".cm-journey__detail");
    const view = scrollerOf(row), key = body.querySelector(".cm-journey__tower-key");
    if (!row || !card || !key || !view) return;
    const frame = frameOf(view), first = card.querySelector(".cm-journey__member") ?? card;
    glide(view, towerFollowDelta(why, { top: frame.top, bottom: frame.bottom - key.getBoundingClientRect().height },
      { floor: row.getBoundingClientRect(), card: card.getBoundingClientRect(), team: first.getBoundingClientRect() }));
  }

  /** What scrolls around a node: upright the Journey's own page, on a short landscape screen the tab body on its own. */
  function scrollerOf(node) {
    let view = node?.parentElement ?? null;
    while (view && view !== root && !(/^(auto|scroll)$/.test(getComputedStyle(view).overflowY) && view.scrollHeight > view.clientHeight + 1)) view = view.parentElement;
    return view === root ? null : view;
  }

  /** The part of a scroller that shows: the tab bar sticks to the top of the page it scrolls with and covers that edge. */
  function frameOf(view) {
    const bar = view.contains(tabs) && getComputedStyle(tabs).position === "sticky" ? tabs.getBoundingClientRect().height + 6 : 0;
    const box = view.getBoundingClientRect();
    const frame = { top: box.top + bar, bottom: box.bottom, height: box.height - bar };
    return frame;
  }

  function glide(view, delta) {
    if (Math.abs(delta) < 2) return;
    const motion = document.documentElement.dataset.motion;
    const reduced = motion === "reduced" || (motion !== "full" && matchMedia("(prefers-reduced-motion: reduce)").matches);
    view.scrollTo({ top: view.scrollTop + delta, behavior: reduced ? "auto" : "smooth" });
  }

  function paint() {
    if (disposed) return;
    if (!tabShown(tab)) tab = JOURNEY_HOME_TAB;
    root.dataset.tab = tab;
    paintPod();
    paintTabs();
    if (tab === "DUNGEON" && host.dungeon) paintDungeon();
    else if (tab === "TOWER") paintTower();
    else if (tab === "FEED") paintFeed();
    else if (tab === "PRACTICE" && host.practice) paintPractice();
    else if (tab === "STORY" && host.wave) paintStoryMode();
    else if (tab === "CHALLENGE" && host.wave) paintChallenge();
    else paintZones();
    moveIn();
  }

  // PAGE_MOTION_20261224: a zone throws its stages onto the map along the road, another stage turns its card over.
  // Every tap paints the page again, so each plays only when the zone, the tab or the stage is another one.
  const motion = createPageMotion();
  const seen = { page: null, stage: null };
  let arrived = false;
  function moveIn() {
    if (!arrived) return;
    const page = tab === JOURNEY_HOME_TAB ? `${tab}:${selectedZone}` : tab, stage = tab === "TOWER" ? selectedFloor : selectedStage;
    const freshPage = seen.page !== page, freshStage = !freshPage && seen.stage !== stage;
    Object.assign(seen, { page, stage });
    if (freshPage) {
      motion.deal(body.querySelectorAll(".cm-journey__stage, .cm-journey__floor, .cm-journey__offer, .cm-journey__feed-row"), { step: 55 });
      motion.turn(body.querySelectorAll(".cm-journey__next, .cm-journey__detail"));
    } else if (freshStage) {
      motion.turn(body.querySelectorAll(".cm-journey__detail > *"));
      motion.hop(body.querySelector('.cm-journey__stage[aria-pressed="true"], .cm-journey__floor[aria-pressed="true"]'));
    }
  }

  async function start(floor) {
    if (busy || !team.length) { if (!team.length) say(t("tower.pick")); return; }
    busy = true; paint();
    try {
      const overclock = overclockArmed.TOWER;
      overclockArmed.TOWER = false;
      const result = await host.challenge(floor, [...team], overclock);
      if (result?.ok === false) say(result.message ?? reasonText(result.reason));
    } finally { busy = false; if (!disposed) paint(); }
  }

  function close() { host.onClose?.(); }

  (async () => {
    try { candidates = await host.candidates(); } catch { candidates = []; }
    const frame = host.frame(), usable = new Set(candidates.filter((c) => c.admission?.ok).map((c) => c.instanceId));
    team = (host.prefill?.team ?? frame.team).filter((id) => usable.has(id)).slice(0, 3);
    if (team.length === 0) team = [...usable].slice(0, 3);
    if (Number.isInteger(host.prefill?.floor)) selectedFloor = host.prefill.floor;
    followFloor = "OPEN";
    if (!disposed && !arrived) { arrived = true; motion.sweep(root); motion.title(title); }
    paint();
    if (host.prefill?.autoStart && team.length) void start(selectedFloor ?? frame.next);
  })();
  paint();
  back.focus({ preventScroll: true });

  return Object.freeze({
    node: root,
    refresh: paint,
    dispose() { disposed = true; motion.dispose(); talentSheet?.release(); talentSheet?.panel.dispose(); talentSheet = null; root.remove(); }
  });
}
