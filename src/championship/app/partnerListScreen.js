import { createPageMotion, greet } from "./ui/pageMotion.js";
import { withGameIcon } from "../presentation/uiIconArt.js";
import { uiText } from "../text/uiText.js";
import { TRAINING_BATTLE_STATS, TRAINING_BATTLE_STEP_POINTS, TRAINING_BUDGET } from "../contracts/productPartnerStats.js";
import { battleMoveName } from '../text/battleMoveNames.js';
import { moveIcon } from './moveIcons.js';
import { listMoveRecordsForSpecies } from '../battle/battleCatalogs.js';
import { arenaMoveRecordIndex } from '../contracts/productArenaMoves.js';
import { formatList } from "../text/locale.js";
import {generationName,personalityName,specialSkillName,speciesName,cageName} from '../text/zhHant.js';
import {speciesTaxonomy,TAXONOMY_RESISTANCE_AXES} from '../contracts/speciesTaxonomy.js';
import {taxonomyText} from '../text/taxonomyText.js';
import {taxonomyBadgeRow} from '../presentation/taxonomyBadgeArt.js';
import {elementChartButton} from './elementChartModal.js';
import {isKnownSpeciesIndex,productPartnerG} from '../contracts/productSpeciesData.js';
import { createActionPortrait } from "../presentation/juicy/actionPortrait.js";
import { starEmblem, starPips, starMeter, starLevelGauge } from "../presentation/starEmblemArt.js";
import { playCeremony } from "../presentation/ceremony/ceremonyRunner.js";
import { buildStarUp } from "../presentation/ceremony/ceremonyScenes.js";
import { requestArcadeFx } from "./ui/arcadeFx.js";
import {battleStyleOf,speciesSkillCount,isSpecialSkillId,SPECIAL_SKILL_GLYPHS} from '../contracts/productBattleStyle.js';
import {battleStyleText,specialSkillEffect} from '../text/battleStyleText.js';
import {partnerTendencyText} from '../contracts/productPartnerTendency.js';
import {openEvolutionText} from '../text/openEvolutionText.js';
import {syncText} from '../text/syncLevelText.js';
import {talentIcon} from '../presentation/talentIconArt.js';
import {partnerCardIcon} from './ui/partnerCardIcon.js';
import {battleGlyph,STYLE_GLYPHS} from './battleGlyphs.js';
import { syncVitalPercent, syncArenaPowerPercent, syncBreakthroughsAt } from "../contracts/productSyncLevel.js";
import { developerPresentation } from "./vs2PresentationAuthority.js";
// The Digimon roster -- the original's ui/digimon_list_* scenes.
//
// STRUCTURE COMES FROM THE ROM SCENES, NOT FROM TASTE
// ---------------------------------------------------
// Three shared NXR scenes describe this screen, and their node tables are the
// blueprint this file follows:
//
//   digimon_list_item (7)  digimon, name_text, new_mark, base,
//                          win_left / win_center / win_right
//   digimon_list_main (21) name_edit_button, delete_button, entry_button,
//                          num_cur0..2, num_limit0..2, slash, cur_unit,
//                          limit_unit, graph
//   digimon_list_sub  (19) name, nickname, HP, TP, ap, size, attack, def, wiz,
//                          spd, sp1, sp2, num_battle, win_rate, family, gen,
//                          mind, digitama, align_icon
//
// WHAT IS FILLED AND WHAT IS LEFT OUT
// -----------------------------------
// ARM9 02088480, its formatting strings and the 17-node binding table now
// close the individual HP/TP, size, combat stats, battle and rebirth counts.
// Remaining untranslated or untraced rows are ABSENT rather than shown as zero. A zero in a
// stat row reads as a real value; an absent row reads as missing, which is true.
//
// The three-digit current/limit counter and its unit labels are likewise not
// drawn: the capacity field is a candidate, not a confirmed reading, so there is
// no honest number to put in it yet.
//
// The name_edit / delete / entry buttons are drawn disabled for the same reason
// the unbuilt submenu entries are: the original has them, this build does not
// implement them, and deleting them would misrepresent the screen.

const GENERATION_EVIDENCE = "VERIFIED_BINARY";
const RESISTANCE_LABELS = Object.freeze({HEAT:'熱',COLD:'寒',THUNDER:'雷',LIGHT:'光',DARK:'闇'});

/** Rows of digimon_list_sub this build can source. Order follows the scene. */
const TRACED_DETAIL_ROWS = Object.freeze([
  { id: "nickname", label: "暱稱", read: (entry) => entry.displayName },
  // The cartridge's own name for the species, as it prints it on screen.
  { id: "species", label: "SPECIES", read: (entry) => entry.identity?.speciesName ?? null },
  // LINE_FUSION_20261117: the partner grade; "—" for one the app reports without a grade record.
  { id: "grade", label: "資質", read: (entry) => entry.grade === undefined ? null : entry.grade ?? "—" },
  { id: "HP", label: "HP", read: (entry) => vital(entry.stats?.currentHp,entry.stats?.maxHp) },
  { id: "TP", label: "TP", read: (entry) => vital(entry.stats?.currentTp,entry.stats?.maxTp) },
  // GACHA_FULL_EFFECTS_20261109: the partner's weight, the G it takes on the memory card and in the ranch.
  { id: "size", label: "容量", read: (entry) => isKnownSpeciesIndex(entry.stats?.speciesIndex) ? `${productPartnerG(entry.stats.speciesIndex)} G`
    : entry.stats?.capacityG == null ? null : `${entry.stats.capacityG} G` },
  { id: "attack", label: "攻擊", read: (entry) => entry.stats?.attack ?? null },
  { id: "def", label: "防禦", read: (entry) => entry.stats?.defense ?? null },
  { id: "wiz", label: "智力", read: (entry) => entry.stats?.wisdom ?? null },
  { id: "spd", label: "速度", read: (entry) => entry.stats?.speed ?? null },
  { id: "sp1", label: "特殊技能Ⅰ", read: (entry) => specialSkillName(entry.stats?.source12C) },
  { id: "sp2", label: "特殊技能Ⅱ", read: (entry) => specialSkillName(entry.stats?.source130) },
  { id: "num_battle", label: "戰鬥次數", read: (entry) => entry.stats?.battleCount ?? null },
  { id: "win_rate", label: "勝率", read: (entry) => entry.stats?.winPercent == null ? null : `${entry.stats.winPercent.toFixed(1)} %` },
  { id: "digitama", label: "轉生次數", read: (entry) => entry.stats?.rebirthCount ?? null },
  { id: "gen", label: "GEN.", read: (entry) => generationName(entry.identity?.generationIndex) },
  { id: "mind", label: "性格", read: (entry) => entry.identity?.generationIndex===0?'？？？':personalityName(entry.stats?.personalityIndex) },
  // Owner 2026-10-29: the raw attribute index and family give way to the three-axis taxonomy
  // (faction renames the attribute, race renames the family), drawn as emblems by appendCreatureDetail.
]);

/**
 * PARTNER_SHEET_RESTRAINT_20261213 (Owner 2026-12-13): rows a player does not read before a fight. They are marked
 * `data-fold="more"`; the roster moves them behind one key (foldPartnerDetail). An empty skill slot folds too, and
 * so does a species name that only repeats the name above it.
 */
const FOLDED_DETAIL_ROWS = Object.freeze(new Set(["size", "num_battle", "win_rate", "digitama", "sp1", "sp2"]));

/** Rows the original shows that this build has no traced source for. */
export const UNTRACED_DETAIL_ROWS = Object.freeze([
  "ap"
]);

function vital(current,maximum) {
  return current == null || maximum == null ? null : `${current}/${maximum}`;
}

/** Controls the original carries that this build has not implemented. */
export const UNIMPLEMENTED_CONTROLS = Object.freeze(["delete_button", "entry_button"]);
/** Name edit now uses the product given-name rule the Database already uses. */
export const ROSTER_CONTROLS = Object.freeze(["name_edit_button", ...UNIMPLEMENTED_CONTROLS]);
const ROSTER_NAME_MAX_LENGTH = 24;

function element(tag, className, text, localize = true) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = localize ? uiText(text) : text;
  return node;
}

/**
 * The traced detail rows and the resistance graph for one roster entry.
 * Shared by this screen and the Raising Home detail sheet (2026-09-29), so
 * both read one source and show the same rows in the same order.
 */
// Owner 2026-10-27: the roster reads as a bento of groups. Each label/value
// pair sits in one wrapper (display: contents everywhere except the arcade
// roster), so the shared detail sheet keeps its two-column list unchanged.
const ROW_GROUPS = Object.freeze({
  nickname: "identity", species: "identity", gen: "identity", mind: "identity", family: "identity", align_icon: "identity",
  HP: "vital", TP: "vital", size: "vital",
  attack: "combat", def: "combat", wiz: "combat", spd: "combat",
  style: "skill", sp1: "skill", sp2: "skill",
  num_battle: "record", win_rate: "record", digitama: "record"
});

/**
 * Awakening raising (OWNER_APPROVED_ADAPTATION 2026-11-02): one or two plain hints for a form, never the raw
 * conditions (Owner: the game keeps the full rules; players read what to do next). [{key, values}] for uiText.
 */
export function awakeningHints(form, { formName = speciesName, cageLabel = (definition) => cageName(definition, null) } = {}) {
  if (!form || form.learned) return [];
  if (form.ready) return [{ key: "AWAKENING_HINT_TAP", values: {} }];
  const hints = [];
  if (!form.viaMet && Number.isInteger(form.via)) hints.push({ key: "AWAKENING_HINT_VIA", values: { name: form.viaRevealed === false ? "????" : formName(form.via) } });
  const rebirth = (form.gates ?? []).find((row) => row.id === "REBIRTH_COUNT" && !row.met);
  if (rebirth) hints.push({ key: "AWAKENING_HINT_STARS", values: { count: Math.max(1, rebirth.value - rebirth.current) } });
  const open = (form.rows ?? []).filter((row) => !row.met);
  const points = open.filter((row) => Array.isArray(row.cages) && row.cages.length)
    .sort((a, b) => a.current / a.value - b.current / b.value)[0];
  if (points) hints.push({ key: "AWAKENING_HINT_CAGES", values: { cages: formatList(points.cages.slice(0, 2).map((cage) => cageLabel(cage.definition))) } });
  const battles = open.find((row) => row.id === "BATTLE_COUNT");
  if (battles) hints.push({ key: "AWAKENING_HINT_BATTLES", values: { count: battles.value - battles.current } });
  if (open.some((row) => row.id === "EVOLUTION_WIN_PERCENT")) hints.push({ key: "AWAKENING_HINT_WINS", values: {} });
  return hints.slice(0, 2);
}

/** The overdrive training switch with its core heat meter and one plain note. */
export function overdriveBlock(overdrive, onToggle, enabled = true) {
  const block = element("div", "cm-awakening__overdrive");
  block.dataset.on = String(overdrive.on);
  block.dataset.danger = String(overdrive.danger);
  const toggle = element("button", "cm-awakening__btn cm-awakening__overdrive-toggle", overdrive.on ? "OVERDRIVE_ON" : "OVERDRIVE_OFF");
  toggle.type = "button";
  toggle.setAttribute("aria-pressed", String(overdrive.on));
  if (enabled) toggle.addEventListener("click", () => onToggle(!overdrive.on)); else toggle.disabled = true;
  const heat = element("div", "cm-awakening__heat");
  heat.setAttribute("role", "meter"); heat.setAttribute("aria-valuemin", "0"); heat.setAttribute("aria-valuemax", "100");
  heat.setAttribute("aria-valuenow", String(overdrive.heat));
  heat.setAttribute("aria-label", uiText("OVERDRIVE_HEAT"));
  heat.style.setProperty("--heat", `${overdrive.heat}%`);
  heat.style.setProperty("--limit", `${overdrive.backlashAbove}%`);
  heat.append(element("span", "cm-awakening__heat-fill"), element("span", "cm-awakening__heat-text", uiText("OVERDRIVE_HEAT_VALUE", { heat: overdrive.heat }), false));
  const note = overdrive.fatigueSeconds > 0 ? uiText("OVERDRIVE_FATIGUED", { seconds: overdrive.fatigueSeconds })
    : overdrive.danger ? uiText("OVERDRIVE_DANGER", { limit: overdrive.backlashAbove })
    : uiText(overdrive.cooling === "inside" ? "OVERDRIVE_COOLING_INSIDE" : overdrive.cooling === "adjacent" ? "OVERDRIVE_COOLING_ADJACENT" : "OVERDRIVE_COOLING_BASE");
  block.append(toggle, heat, element("p", "cm-awakening__note cm-awakening__overdrive-note",
    `${uiText("OVERDRIVE_ABOUT", { cost: overdrive.costBits, low: overdrive.multiplier.minimum, high: overdrive.multiplier.maximum })} ${note}`, false));
  return block;
}

// The awakening path on a 成熟體's card: each form with one progress bar, a plain state and at most two hints;
// energy items, the core-transcendence star, the battle form and the ranch look are one tap each.
function appendAwakening(detail, entry, onAwakening) {
  const view = entry.awakening;
  const group = element("div", "cm-partner-stat cm-partner-burst cm-awakening");
  group.dataset.row = "burst";
  group.dataset.group = "burst";
  const head = element("dt", "cm-partner-detail__label cm-awakening__head");
  head.append(element("span", "", "AWAKENING_TITLE"));
  if (view.stars > 0) head.append(element("span", "cm-awakening__stars", "★".repeat(view.stars), false));
  group.append(head);
  const cell = element("dd", "cm-partner-detail__value");
  if (entry.bloodline?.family) {
    const perk = element("p", "cm-awakening__perk", `BLOODLINE_PERK_${entry.bloodline.family}`);
    if (entry.bloodline.color) perk.style.setProperty("--bloodline", entry.bloodline.color);
    cell.append(perk);
  }
  const act = (action, value) => onAwakening?.(action, entry.instanceId, value);
  const button = (className, text, onClick, localize = true) => {
    const node = element("button", className, text, localize);
    node.type = "button";
    if (onAwakening) node.addEventListener("click", onClick); else node.disabled = true;
    return node;
  };
  for (const form of view.forms) {
    const row = element("div", "cm-awakening__form");
    row.dataset.tier = String(form.tier);
    row.dataset.state = form.learned ? "learned" : form.ready ? "ready" : "raising";
    row.dataset.revealed = String(form.revealed !== false);
    row.dataset.focus = String(view.focus === form.form);
    const title = element("p", "cm-awakening__title");
    title.append(element("strong", "cm-awakening__tier", form.tier === 2 ? "AWAKENING_TIER_2" : "AWAKENING_TIER_1"),
      element("span", "cm-awakening__name", form.revealed === false ? "????" : speciesName(form.form), false),
      element("span", "cm-awakening__state", form.learned ? "AWAKENING_STATE_LEARNED" : form.ready ? "AWAKENING_STATE_READY" : "AWAKENING_STATE_RAISING"));
    row.append(title);
    if (!form.learned) {
      const bar = element("div", "cm-awakening__bar");
      bar.setAttribute("role", "meter"); bar.setAttribute("aria-valuemin", "0"); bar.setAttribute("aria-valuemax", "100");
      bar.setAttribute("aria-valuenow", String(form.percent));
      bar.style.setProperty("--percent", `${form.percent}%`);
      bar.append(element("span", "cm-awakening__fill"), element("span", "cm-awakening__percent", `${form.percent}%`, false));
      row.append(bar);
      const hints = awakeningHints(form);
      if (hints.length) row.append(element("p", "cm-awakening__hint", hints.map((hint) => uiText(hint.key, hint.values)).join("・"), false));
      const actions = element("div", "cm-awakening__actions");
      if (view.focus !== form.form && form.viaMet) actions.append(button("cm-awakening__btn", "AWAKENING_SET_TARGET", () => act("target", form.form)));
      if (view.focus === form.form && !form.ready) {
        const full = form.energy >= view.itemCap;
        for (const feed of view.feeds) {
          if (full && !feed.fill) continue;
          const label = uiText(feed.fill ? "AWAKENING_FEED_FILL" : "AWAKENING_FEED_ITEM", { name: feed.name, amount: feed.amount });
          const node = button("cm-awakening__btn cm-awakening__feed", `${label} ×${feed.owned}`, () => act("feed", feed.itemId), false);
          node.dataset.rarity = feed.rarity;
          actions.append(node);
        }
        if (full) actions.append(element("span", "cm-awakening__note", "AWAKENING_ENERGY_FULL"));
        if ((form.gates ?? []).some((gate) => gate.id === "REBIRTH_COUNT" && !gate.met)) {
          if (view.canTranscend) actions.append(button("cm-awakening__btn cm-awakening__transcend", "AWAKENING_TRANSCEND", () => act("transcend", view.transcendItems[0])));
          else actions.append(element("span", "cm-awakening__note", view.bond < view.bondMinimum ? "AWAKENING_TRANSCEND_BOND" : "AWAKENING_TRANSCEND_HINT"));
        }
      }
      if (actions.childElementCount) row.append(actions);
    } else {
      const actions = element("div", "cm-awakening__actions");
      for (const shown of [form.form, ...(form.alternatesUnlocked ?? [])]) {
        if (form.planned === shown) actions.append(element("span", "cm-awakening__note cm-awakening__planned", "出戰形態"));
        else actions.append(button("cm-awakening__btn", "設為爆裂形態", () => act("battle", shown)));
      }
      row.append(actions);
    }
    cell.append(row);
  }
  // Overdrive training (AWAKENING_OVERDRIVE_20261109): one switch, the core heat and where it cools.
  if (view.overdrive?.available && view.forms.some((form) => !form.learned)) cell.append(overdriveBlock(view.overdrive, (on) => act("overdrive", on), Boolean(onAwakening)));
  // The ranch look: the usual 成熟體 or any learned form, switched at any time.
  const learned = view.forms.filter((form) => form.learned).flatMap((form) => [form.form, ...(form.alternatesUnlocked ?? [])]);
  if (learned.length) {
    const looks = element("div", "cm-awakening__looks");
    looks.append(element("span", "cm-awakening__label", "AWAKENING_LOOK"));
    for (const look of [null, ...learned]) {
      const node = button("cm-awakening__btn cm-awakening__look", look === null ? "AWAKENING_LOOK_BASE" : speciesName(look), () => act("look", look), look === null);
      node.setAttribute("aria-pressed", String(view.appearance === look));
      looks.append(node);
    }
    cell.append(looks);
  }
  group.append(cell);
  detail.append(group);
}

/**
 * BATTLE_STYLE_V1 (2026-11-16): the partner's 攻擊／技能／支援 style, read from its species'
 * moves and its two special skills; null for an egg or a species with no moves.
 */
function entryBattleStyle(entry) {
  const stats = entry?.stats;
  if (!stats || !Number.isSafeInteger(stats.speciesIndex)) return null;
  return battleStyleOf({ speciesId: stats.speciesIndex, specialSkills: [stats.source12C, stats.source130].filter(isSpecialSkillId) });
}

/** One special skill: its glyph, its name and one short effect line. */
function specialSkillCell(skillId) {
  const cell = element("dd", "cm-partner-detail__value cm-skill-cell");
  const info = SPECIAL_SKILL_GLYPHS[skillId];
  if (info) cell.append(battleGlyph(info.glyph));
  cell.append(element("span", "cm-skill-cell__name", specialSkillName(skillId) ?? "", false));
  const effect = info ? specialSkillEffect(info.glyph, info.group) : "";
  if (effect) cell.append(element("span", "cm-skill-cell__effect", effect, false));
  return cell;
}

/** Species moves and the optional extra move carried by an older save. */
export function appendArenaMoveLearning(detail, entry, arenaMoves, rerender) {
  const species = entry.stats?.speciesIndex ?? entry.identity?.recordIndex;
  const records = Number.isInteger(species) && speciesSkillCount(species) !== null ? listMoveRecordsForSpecies(species) : [];
  const learned = entry.instanceId ? arenaMoves?.get(entry.instanceId)?.learned : null;
  if (!records.length && !learned) return;
  const group = element("div", "cm-partner-stat cm-arena-learn");
  group.dataset.row = "arena-move";
  group.dataset.group = "skill";
  const term = element("dt", "cm-partner-detail__label", battleStyleText("moves.species"), false);
  const cell = element("dd", "cm-partner-detail__value cm-species-moves");
  for (const record of records) {
    const row = element("span", "cm-species-move");
    const icon = moveIcon(record.recordIndex);
    if (icon) row.append(icon);
    row.append(element("strong", "", battleMoveName(record.recordIndex), false),
      element("small", "", `${uiText("威力")} ${record.power} · ${record.actionCost} TP`, false));
    cell.append(row);
  }
  if (learned) {
    const row = element("span", "cm-species-move cm-species-move--legacy");
    const id = arenaMoveRecordIndex(learned);
    row.append(element("span", "", battleStyleText("moves.legacy"), false),
      element("strong", "", battleMoveName(id) ?? learned, false));
    const remove = element("button", "cm-arena-learn__choice", battleStyleText("moves.remove"), false);
    remove.type = "button";
    remove.addEventListener("click", () => { if (arenaMoves.learn(entry.instanceId, null)?.ok) rerender(); });
    row.append(remove);
    cell.append(row);
  }
  group.append(term, cell);
  detail.append(group);
}

const ARCHETYPE_ICONS = Object.freeze({
  TANK: 'skill_guard', STRIKER: 'style_attack', CASTER: 'style_skill', SPEED: 'skill_haste'
});
const MILESTONE_ICONS = { DEEP_BOND: 'heart-full', VETERAN: 'trophy', REBIRTH: 'rebirth' };


// CORE_LOOP_CONVERGENCE_20261130: how far a partner's six stats have come between their own bounds, as one hexagon
// (clockwise from the top: HP, attack, speed, TP, wisdom, defense). The numbers stay in the system; the list shows the
// shape, the share and the stage bonus. The SVG namespace comes from the document's own parser (no URL literal).
const RAISE_AXES = Object.freeze(["HP", "ATK", "SPD", "TP", "WIS", "DEF"]);
const BATTLE_STEP_AXES = new Set(TRAINING_BATTLE_STATS.map((entry) => entry.id));
const BATTLE_STEP_AT = Math.round(100 * TRAINING_BATTLE_STEP_POINTS / TRAINING_BUDGET.perStat);
function raiseHexagonRow(profile, stats = {}) {
  const probe = document.createElement("div"); probe.innerHTML = "<svg></svg>";
  const NS = probe.firstChild.namespaceURI;
  const point = (i, r) => { const a = -Math.PI / 2 + i * Math.PI / 3; return `${(32 + Math.cos(a) * r).toFixed(1)},${(32 + Math.sin(a) * r).toFixed(1)}`; };
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "-18 -12 100 89"); svg.setAttribute("class", "cm-raise__hex"); svg.setAttribute("aria-hidden", "true");
  const shape = (points, name) => { const node = document.createElementNS(NS, "polygon"); node.setAttribute("points", points); node.setAttribute("class", name); svg.appendChild(node); };
  shape(RAISE_AXES.map((_, i) => point(i, 28)).join(" "), "cm-raise__rim");
  shape(RAISE_AXES.map((_, i) => point(i, 14)).join(" "), "cm-raise__mid");
  shape(RAISE_AXES.map((id, i) => point(i, 28 * (profile.completion?.[id] ?? 0))).join(" "), "cm-raise__fill");
  for (const [i, axis] of RAISE_AXES.entries()) {
    const [x, y] = point(i, 37).split(",");
    const label = document.createElementNS(NS, "text");
    label.setAttribute("x", x); label.setAttribute("y", y);
    label.setAttribute("text-anchor", "middle"); label.setAttribute("dominant-baseline", "central");
    label.setAttribute("class", "cm-raise__axis"); label.textContent = axis;
    svg.appendChild(label);
  }
  const raised = Math.round((profile.raised ?? 0) * 100), stage = Math.round(((profile.stage ?? 1) - 1) * 100);
  const group = element("div", "cm-partner-stat cm-partner-stat--raise");
  group.dataset.row = "raise"; group.dataset.group = "growth"; group.dataset.raised = String(raised); group.dataset.stage = String(stage);
  const term = element("dt", "cm-partner-detail__label", battleStyleText("growth.progress"), false);
  term.setAttribute("data-row", "raise");
  const cell = element("dd", "cm-partner-detail__value cm-raise");
  const read = element("span", "cm-raise__read");
  read.append(element("strong", "cm-raise__pct", `${raised}%`, false));
  if (stage > 0) read.append(element("span", "cm-raise__stage", `${battleStyleText("growth.stage")} +${stage}%`, false));
  const overview = element("div", "cm-raise__overview");
  overview.append(svg, read);
  const list = element("div", "cm-growth-stats");
  for (const [axis, label, key] of [
    ["HP", "HP", "maxHp"], ["TP", "TP", "maxTp"], ["ATK", "攻擊", "attack"],
    ["DEF", "防禦", "defense"], ["WIS", "智力", "wisdom"], ["SPD", "速度", "speed"]
  ]) {
    if (!Number.isFinite(stats[key])) continue;
    const item = element("div", "cm-growth-stat");
    item.dataset.axis = axis;
    const pct = Math.round(100 * (profile.completion?.[axis] ?? 0));
    const meter = element("span", "cm-growth-stat__meter");
    meter.style.setProperty("--progress", `${pct}%`);
    meter.setAttribute("aria-hidden", "true");
    // TRAINING_BATTLE_STEP_20261213: a battle stat trained past its line (35 of 50 points) stands one step higher in
    // the auto battle too. The meter shows the line; past it the stat reads the step in place of the percentage.
    const stepped = Array.isArray(profile.battleSteps) && profile.battleSteps.includes(axis);
    if (Array.isArray(profile.battleSteps) && BATTLE_STEP_AXES.has(axis)) {
      item.dataset.stepAt = String(BATTLE_STEP_AT);
      meter.style.setProperty("--step-at", `${BATTLE_STEP_AT}%`);
    }
    if (stepped) item.dataset.battleStep = "1";
    item.append(element("span", "", label), element("strong", "", String(stats[key]), false),
      meter, element("small", "", stepped ? uiText("PARTNER_BATTLE_STEP") : `${pct}%`, false));
    list.append(item);
  }
  cell.append(overview, list);
  group.append(term, cell);
  return group;
}

function appendPartnerIdentityCard(detail, entry) {
  const card = entry?.identityCard;
  if (!card) return;
  const wrap = element("div", "cm-partner-identity");
  wrap.dataset.archetype = card.archetype;
  const head = element("div", "cm-partner-identity__head");
  const archetype = element("span", "cm-partner-identity__archetype", `PARTNER_ARCHETYPE_${card.archetype}`);
  const glyphKey = ARCHETYPE_ICONS[card.archetype];
  archetype.prepend(glyphKey ? battleGlyph(glyphKey) : partnerCardIcon('calm'));
  head.append(archetype);
  if (card.mood) {
    const mood = element("span", "cm-partner-identity__mood", card.mood.label, false);
    mood.prepend(partnerCardIcon(card.mood.tier ?? 'normal'));
    mood.dataset.tier = card.mood.tier;
    head.append(mood);
  }
  const story = element("p", "cm-partner-identity__story", uiText(card.storyKey ?? "PARTNER_STORY_ROOKIE", {
    trait: uiText(card.traitKey ?? `PARTNER_TRAIT_${card.archetype}`),
    care: uiText(card.careKey ?? "PARTNER_CARE_PHRASE_CLEAN"),
    wins: card.wins,
    battles: card.battles,
    rebirths: card.rebirths
  }), false);
  wrap.append(head, story);
  if (Array.isArray(card.milestones) && card.milestones.length) {
    const badges = element("div", "cm-partner-identity__milestones");
    for (const id of card.milestones) {
      const b = element("span", "cm-partner-identity__badge", `PARTNER_MILESTONE_${id}`);
      if (id === 'CARE_PERFECT') b.prepend(talentIcon('breeder.care', {size: 20}));
      else if (MILESTONE_ICONS[id]) b.prepend(partnerCardIcon(MILESTONE_ICONS[id]));
      b.dataset.milestone = id;
      badges.append(b);
    }
    wrap.append(badges);
  }
  detail.append(wrap);
}

function appendOpenEvolutionAura(wrap, aura) {
  if (!aura) return;
  const card = element("div", "cm-evolution-aura");
  card.dataset.careTier = aura.careTier;
  card.dataset.hasUnknown = String(Boolean(aura.hasUnknown));
  const head = element("div", "cm-evolution-aura__head");
  head.append(element("span", "cm-evolution-aura__title", openEvolutionText("aura.title"), false));
  const signalText = aura.hasUnknown
    ? openEvolutionText("aura.unknownBadge", { count: aura.unknownCount })
    : openEvolutionText("aura.allKnown");
  head.append(withGameIcon(element("span", "cm-evolution-aura__signal", signalText, false), aura.hasUnknown ? "sparkle" : null, 16));
  const raceLabel = aura.dominantRace
    ? openEvolutionText("aura.raceValue", { race: taxonomyText(`race.${aura.dominantRace}`), points: aura.dominantRacePoints })
    : openEvolutionText("aura.raceNone");
  const factionLabel = aura.dominantFaction
    ? openEvolutionText("aura.factionValue", { faction: taxonomyText(`faction.${aura.dominantFaction}`) })
    : openEvolutionText("aura.factionNone");
  const careLabel = openEvolutionText(`care.${aura.careTier}`);
  const summary = element("p", "cm-evolution-aura__summary", openEvolutionText("aura.summary", {
    race: raceLabel,
    faction: factionLabel,
    care: careLabel
  }), false);
  const poolLine = element("p", "cm-evolution-aura__pool", openEvolutionText("aura.pool", { count: aura.poolSize }), false);
  card.append(head, summary, poolLine);
  if (aura.knownPreviewNames?.length) {
    card.append(element("p", "cm-evolution-aura__echoes", openEvolutionText("aura.knownEchoes", {
      names: formatList(aura.knownPreviewNames)
    }), false));
  }
  card.append(element("p", "cm-evolution-aura__tip", openEvolutionText("aura.tip"), false));
  wrap.append(card);
}

function appendEvolutionCompass(detail, entry, { onToggleEvolutionPin = null } = {}) {
  const compass = entry?.evolutionCompass;
  if (!compass?.branches?.length && !compass?.openAura && !compass?.evolvedRoutes?.length) return;
  const wrap = element("div", "cm-evolution-compass");
  wrap.dataset.species = String(compass.speciesIndex);
  const head = element("div", "cm-evolution-compass__head");
  head.append(element("span", "cm-evolution-compass__title", "EVOLUTION_COMPASS_TITLE"));
  if (compass.syncGate) {
    head.append(element("span", "cm-evolution-compass__gate", uiText("EVOLUTION_COMPASS_SYNC_GATE", compass.syncGate), false));
  }
  wrap.append(head);
  if (compass.evolvedRoutes?.length) {
    const evolvedBox = element("div", "cm-evolution-compass__evolved");
    evolvedBox.append(element("span", "cm-evolution-compass__evolved-head", openEvolutionText("route.evolvedHeading"), false));
    const pills = element("div", "cm-evolution-compass__evolved-pills");
    for (const route of compass.evolvedRoutes) {
      const pill = element("span", "cm-evolution-compass__evolved-pill", "", false);
      pill.dataset.evolvedTarget = String(route.targetSpeciesIndex);
      pill.dataset.routeKind = route.kind ?? "NATIVE";
      pill.append(
        element("strong", "cm-evolution-compass__evolved-name", route.targetName, false),
        element("span", "cm-evolution-compass__evolved-tag", openEvolutionText(route.kind === "OPEN" ? "route.openDiscovered" : "route.evolvedTag"), false)
      );
      pills.append(pill);
    }
    evolvedBox.append(pills);
    wrap.append(evolvedBox);
  }
  appendOpenEvolutionAura(wrap, compass.openAura);
  for (let i = 0; i < compass.branches.length; i++) {
    const branch = compass.branches[i];
    const row = element("div", "cm-evolution-compass__branch");
    row.dataset.ready = String(branch.ready);
    row.dataset.revealed = String(branch.revealed);
    row.dataset.pinned = String(Boolean(branch.pinned));
    const top = element("div", "cm-evolution-compass__row");
    const targetLabel = branch.targetName ?? uiText("EVOLUTION_COMPASS_UNKNOWN", { n: i + 1 });
    const targetWrap = element("span", "cm-evolution-compass__target-wrap");
    targetWrap.append(element("span", "cm-evolution-compass__target", targetLabel, false));
    if (branch.revealed) {
      targetWrap.append(element("span", "cm-evolution-compass__done-tag", openEvolutionText("route.evolvedTag"), false));
    }
    top.append(targetWrap);
    const actions = element("span", "cm-evolution-compass__actions");
    actions.append(element("span", "cm-evolution-compass__badge", branch.ready
      ? uiText("EVOLUTION_COMPASS_READY")
      : uiText("EVOLUTION_COMPASS_PROGRESS", { met: branch.metCount, total: branch.totalCount }), false));
    if (onToggleEvolutionPin && entry?.instanceId) {
      const pinBtn = element("button", "cm-evolution-compass__pin", branch.pinned ? "EVOLUTION_COMPASS_PINNED" : "EVOLUTION_COMPASS_PIN");
      pinBtn.type = "button";
      pinBtn.dataset.branchIndex = String(branch.branchIndex);
      pinBtn.setAttribute("aria-pressed", String(Boolean(branch.pinned)));
      pinBtn.addEventListener("click", () => onToggleEvolutionPin(entry.instanceId, compass.speciesIndex, branch.branchIndex));
      actions.append(pinBtn);
    }
    top.append(actions);
    const bar = element("div", "cm-evolution-compass__bar");
    const fill = element("span", "cm-evolution-compass__fill");
    fill.style.width = `${Math.round(Math.max(0, Math.min(1, branch.ratio)) * 100)}%`;
    bar.append(fill);
    row.append(top, bar);
    if (branch.unmet.length) {
      const gaps = branch.unmet.map((item) => {
        const label = uiText(item.labelKey);
        return item.operator === "LTE"
          ? uiText("EVOLUTION_COMPASS_GAP_LTE", { label, target: item.target, current: item.current })
          : uiText("EVOLUTION_COMPASS_GAP_GTE", { label, gap: item.gap, current: item.current, target: item.target });
      });
      row.append(element("p", "cm-evolution-compass__gaps", gaps.join(" · "), false));
    }
    wrap.append(row);
  }
  detail.append(wrap);
}

function appendTrainingTendencyCard(detail, entry, { onSetTrainingTendency = null, onOpenPracticeFor = null } = {}) {
  if (!entry?.instanceId || (!onSetTrainingTendency && !entry?.trainingTendency)) return;
  const current = entry.trainingTendency ?? null;
  const kind = current?.kind ?? null;
  const wrap = element("div", "cm-partner-tendency");
  wrap.hidden = true;
  wrap.dataset.tendency = kind ?? "NONE";
  const head = element("div", "cm-partner-tendency__head");
  const currentLabel = kind ? partnerTendencyText(`kind.${kind}`) : partnerTendencyText("none");
  const sourceLabel = current?.source === "CAGE_ECO" ? ` · ${partnerTendencyText("sourceCage")}` : current?.source === "RANCH_DRILL" ? ` · ${partnerTendencyText("sourceDrill")}` : "";
  head.append(
    element("span", "cm-partner-tendency__title", partnerTendencyText("title"), false),
    element("span", "cm-partner-tendency__current", partnerTendencyText("current", { label: `${currentLabel}${sourceLabel}` }), false)
  );
  const desc = element("p", "cm-partner-tendency__desc", partnerTendencyText(`desc.${kind ?? "NONE"}`), false);
  wrap.append(head, desc);
  if (onSetTrainingTendency) {
    const actions = element("div", "cm-partner-tendency__actions");
    actions.setAttribute("role", "radiogroup");
    actions.setAttribute("aria-label", partnerTendencyText("title"));
    for (const option of ["ENDURANCE", "SKILL"]) {
      const btn = element("button", "cm-partner-tendency__btn", partnerTendencyText(`kind.${option}`), false);
      btn.type = "button";
      btn.setAttribute("role", "radio");
      btn.dataset.tendencyOption = option;
      btn.setAttribute("aria-checked", String(kind === option));
      btn.addEventListener("click", () => onSetTrainingTendency(entry.instanceId, option));
      actions.append(btn);
    }
    if (kind) {
      const clearBtn = element("button", "cm-partner-tendency__btn cm-partner-tendency__btn--clear", partnerTendencyText("clear"), false);
      clearBtn.type = "button";
      clearBtn.dataset.tendencyOption = "CLEAR";
      clearBtn.addEventListener("click", () => onSetTrainingTendency(entry.instanceId, null));
      actions.append(clearBtn);
    }
    if (onOpenPracticeFor) {
      const sparBtn = element("button", "cm-partner-tendency__spar", partnerTendencyText("sparCta"), false);
      sparBtn.type = "button";
      sparBtn.addEventListener("click", () => onOpenPracticeFor(entry.instanceId));
      actions.append(sparBtn);
    }
    wrap.append(actions);
  }
  detail.append(wrap);
}

export function appendCreatureDetail(detail, entry, { onBurstForm = null, onAwakening = null, onToggleEvolutionPin = null, onSetTrainingTendency = null, onOpenPracticeFor = null } = {}) {
  appendPartnerIdentityCard(detail, entry);
  appendTrainingTendencyCard(detail, entry, { onSetTrainingTendency, onOpenPracticeFor });
  appendEvolutionCompass(detail, entry, { onToggleEvolutionPin });
  const style = entryBattleStyle(entry);
  for (const row of TRACED_DETAIL_ROWS) {
    if (entry.arenaProfile && row.id === "attack") detail.append(raiseHexagonRow(entry.arenaProfile, entry.stats));
    if (entry.arenaProfile && ROW_GROUPS[row.id] === "combat") continue;
    if (row.id === "sp1" && style) {
      const group = element("div", "cm-partner-stat cm-partner-stat--style");
      group.dataset.row = "style";
      group.dataset.group = "skill";
      group.dataset.style = style;
      const term = element("dt", "cm-partner-detail__label", battleStyleText("label"), false);
      term.setAttribute("data-row", "style");
      const cell = element("dd", "cm-partner-detail__value cm-skill-cell");
      const skills = [entry.stats?.source12C, entry.stats?.source130];
      const hint = style === "SUPPORT" && !skills.some(id => id >= 2 && id <= 7) ? "RECOVERY" : style;
      cell.append(battleGlyph(STYLE_GLYPHS[style]), element("span", "cm-skill-cell__name", battleStyleText(`style.${style}`), false),
        element("span", "cm-skill-cell__effect", battleStyleText(`role.${hint}`), false));
      group.append(term, cell);
      detail.append(group);
    }
    const value = row.read(entry);
    if (value === null || value === undefined) continue;
    const skillId = row.id === "sp1" ? entry.stats?.source12C : row.id === "sp2" ? entry.stats?.source130 : null;
    if (isSpecialSkillId(skillId)) {
      const term = element("dt", "cm-partner-detail__label", row.label);
      term.setAttribute("data-row", row.id);
      const group = element("div", "cm-partner-stat");
      group.dataset.row = row.id;
      group.dataset.group = "skill";
      group.append(term, specialSkillCell(skillId));
      detail.append(group);
      continue;
    }
    const term = element("dt", "cm-partner-detail__label", row.label);
    term.setAttribute("data-row", row.id);
    const cell = element("dd", "cm-partner-detail__value", String(value), row.id !== "nickname");
    const group = element("div", "cm-partner-stat");
    group.dataset.row = row.id;
    group.dataset.group = ROW_GROUPS[row.id] ?? "identity";
    // A skill row reaches this plain cell only when the slot is empty (a real skill drew its own cell above).
    // A partner without a nickname would read its species name twice; the second one folds as well.
    if (FOLDED_DETAIL_ROWS.has(row.id) || (row.id === "species" && value === entry.displayName)) group.dataset.fold = "more";
    // Vital bars read their fill from the same numbers the text shows.
    const pair = row.id === "HP" ? [entry.stats?.currentHp, entry.stats?.maxHp] : row.id === "TP" ? [entry.stats?.currentTp, entry.stats?.maxTp] : null;
    if (pair && Number.isFinite(pair[0]) && Number.isFinite(pair[1]) && pair[1] > 0) group.style.setProperty("--fill", String(Math.max(0, Math.min(1, pair[0] / pair[1]))));
    group.append(term, cell);
    detail.append(group);

  }
  const taxonomy = speciesTaxonomy(entry.identity?.recordIndex);
  if (taxonomy) {
    const group = element("div", "cm-partner-stat cm-partner-stat--taxonomy");
    group.dataset.row = "taxonomy";
    group.dataset.group = "identity";
    const term = element("dt", "cm-partner-detail__label", taxonomyText('label.element'), false);
    term.setAttribute("data-row", "taxonomy");
    const cell = element("dd", "cm-partner-detail__value cm-taxonomy-detail");
    cell.append(taxonomyBadgeRow(taxonomy), elementChartButton(taxonomy.element));
    group.append(term, cell);
    detail.append(group);
  }
  // OWNER_APPROVED_ADAPTATION 2026-11-02: a 成熟體 partner's awakening path (or, without it, its burst forms).
  if (entry.awakening?.forms?.length) appendAwakening(detail, entry, onAwakening);
  else if (Array.isArray(entry.burst) && entry.burst.length) {
    const group = element("div", "cm-partner-stat cm-partner-burst");
    group.dataset.row = "burst";
    group.dataset.group = "burst";
    group.append(element("dt", "cm-partner-detail__label", "DEX_BURST"));
    const cell = element("dd", "cm-partner-detail__value");
    for (const form of entry.burst) {
      // Each unlocked form, and each unlocked alternate of it, is a choice for the battle burst.
      for (const shown of [form.form, ...(form.unlocked ? form.alternatesUnlocked ?? [] : [])]) {
        const line = element("p", "cm-partner-burst__form");
        line.dataset.tier = String(form.tier);
        line.dataset.unlocked = String(form.unlocked);
        line.append(element("strong", "", `DEX_BURST_TIER_${form.tier}`), " ", element("span", "", speciesName(shown), false), " ");
        if (!form.unlocked) {
          line.append(element("span", "cm-partner-burst__state", form.rows.map(row => `${uiText(`DEX_CONDITION_${row.id}`)} ${row.current}/${row.value}`).join("・"), false));
        } else if (form.planned === shown) {
          line.dataset.planned = "true";
          line.append(element("span", "cm-partner-burst__state", "出戰形態"));
        } else {
          line.append(element("span", "cm-partner-burst__state", "已解鎖"));
          if (onBurstForm) {
            const choose = element("button", "cm-partner-burst__choose", "設為爆裂形態");
            choose.type = "button";
            choose.dataset.form = String(shown);
            choose.addEventListener("click", () => onBurstForm(entry.instanceId, shown));
            line.append(" ", choose);
          }
        }
        cell.append(line);
      }
    }
    group.append(cell);
    detail.append(group);
  }
  const graphValues = entry.stats?.resistanceGraph;
  if (Array.isArray(graphValues) && graphValues.length === 5) {
    const graph = element('div', 'cm-partner-resistance');
    graph.dataset.fold = 'more';
    graph.setAttribute('role', 'img');
    graph.setAttribute('aria-label', formatList(graphValues.map(part => `${uiText(RESISTANCE_LABELS[part.id] ?? part.id)} ${part.pixels}`)));
    graph.append(element('span', 'cm-partner-resistance__title', '抗性'));
    const bar = element('span', 'cm-partner-resistance__bar');
    for (const part of graphValues) {
      const segment = element('span', `cm-partner-resistance__segment cm-partner-resistance__segment--${part.id.toLowerCase()}`);
      segment.style.flexGrow = String(part.pixels);
      segment.title = `${uiText(RESISTANCE_LABELS[part.id] ?? part.id)} ${part.pixels}/78`;
      bar.append(segment);
    }
    graph.append(bar);
    // Each bar keeps its original meaning and also covers one new element (Owner 2026-10-29).
    const axes = element('span', 'cm-partner-resistance__axes');
    for (const [axis, pair] of Object.entries(TAXONOMY_RESISTANCE_AXES)) {
      const item = element('span', '', `${taxonomyText(`axis.${axis}`)}＝${pair.map(el => taxonomyText(`element.${el}`)).join('／')}`, false);
      item.dataset.axis = axis;
      axes.append(item);
    }
    graph.append(axes);
    detail.append(graph);
  }
}

/**
 * PARTNER_SHEET_RESTRAINT_20261213: the roster sheet opens on what a player reads before a fight. Everything marked
 * `data-fold="more"` (memory-card weight, the record, an empty skill slot, the resistance bar) moves to the end of
 * the sheet behind one key. Nothing is removed and no value changes; the ranch's shared sheet does not call this.
 *
 * @returns {HTMLButtonElement|null} the key, or null when the sheet holds nothing to fold
 */
export function foldPartnerDetail(detail, { open = false, onToggle = null } = {}) {
  const folded = [...detail.children].filter((child) => child.dataset?.fold === "more");
  if (!folded.length) { delete detail.dataset.more; return null; }
  let shown = open === true;
  const key = element("button", "cm-partner-more");
  key.type = "button";
  const paint = () => {
    detail.dataset.more = shown ? "open" : "closed";
    key.setAttribute("aria-expanded", String(shown));
    key.textContent = uiText(shown ? "PARTNER_LESS" : "PARTNER_MORE");
  };
  key.addEventListener("click", () => { shown = !shown; paint(); onToggle?.(shown); });
  paint();
  for (const node of folded) node.remove?.();
  detail.append(key, ...folded);
  return key;
}

/**
 * Mount the roster.
 *
 * @param {object} options
 * @param {HTMLElement} options.root
 * @param {Array<object>} options.entries roster entries with displayName, stats, identity
 * @param {() => void} options.onExit
 * @param {(instanceId: string, name: string) => ({ok: boolean, entries?: Array<object>})} [options.onRename]
 * @param {(instanceId: string) => ({ok: boolean, reason?: string, entries?: Array<object>})} [options.onRebirth]
 */
export function createPartnerListView({ root, entries = [], onExit, onRename = null, onRebirth = null, onRelease = null, onBurstForm = null, onAwakening = null, onToggleEvolutionPin = null, onSetTrainingTendency = null, onOpenPracticeFor = null, onToggleLock = null, fusion = null, initialInstanceId = null, arenaMoves = null, onGoSyncTower = null, onGoBattle = null, onGoHunt = null } = {}) {
  if (!root) throw new TypeError("The partner list requires a root element");

  root.replaceChildren();
  root.className = "cm-partner-root";
  root.dataset.uiAuthority = "CHAMPIONSHIP_MODERN_UI_SYSTEM_P1R";
  // The original's ui/digimon_list_{main,sub,item}.nxr scenes (see the header).
  // The shipped attribute leaves the franchise prefix out (PL-002 batch 2).
  root.dataset.originalScenes = "ui/*_list_main.nxr,ui/*_list_sub.nxr,ui/*_list_item.nxr";

  const shell = element("section", "cm-partner-shell");
  shell.append(element("p", "cm-partner-kicker", "管理"), element("h1", "cm-partner-title", "ROSTER"));

  const list = element("ul", "cm-partner-list");
  const detail = element("dl", "cm-partner-detail");
  // ROSTER_FUSION_UX_20261227: 44px filter & sort pills above the roster list.
  const GRADE_ORDER = Object.freeze({ UR: 5, S: 4, A: 3, B: 2, C: 1 });
  let rosterFilter = "all";
  const filterBar = element("div", "cm-partner-filters");
  filterBar.setAttribute("role", "group");
  filterBar.setAttribute("aria-label", uiText("ROSTER"));
  const filterAll = element("button", "cm-partner-filter", "ROSTER_FILTER_ALL");
  const filterFusable = element("button", "cm-partner-filter", "ROSTER_FILTER_FUSABLE");
  const filterStars = element("button", "cm-partner-filter", "ROSTER_FILTER_STARS");
  for (const [btn, key] of [[filterAll, "all"], [filterFusable, "fusable"], [filterStars, "stars"]]) {
    btn.type = "button";
    btn.dataset.rosterFilter = key;
    btn.addEventListener("click", () => {
      if (rosterFilter === key) return;
      rosterFilter = key;
      renderList();
      requestArcadeFx(btn, "toggle");
    });
  }
  filterBar.append(filterAll, filterFusable, filterStars);
  filterBar.hidden = !fusion;
  function usableFodderCount(entry) {
    if (!entry || !fusion) return 0;
    return (fusion.candidates?.(entry.instanceId)?.fodders ?? []).filter((fodder) => !fodder.refusal).length;
  }
  function sameLineFodderCount(entry) {
    if (!entry || !fusion) return 0;
    return (fusion.candidates?.(entry.instanceId)?.fodders ?? []).filter((fodder) => !fodder.refusal
      && fodder.relation !== "CROSS_LINE" && (fodder.line ?? 0) >= 0.6).length;
  }

  // The ranch card's › opens the roster on its own partner (Owner 2026-11-09: one partner page, not two).
  const initial = initialInstanceId === null ? -1 : entries.findIndex((entry) => entry.instanceId === initialInstanceId);
  let selectedIndex = initial >= 0 ? initial : entries.length > 0 ? 0 : -1;

  // PARTNER_SHEET_RESTRAINT_20261213: whether the folded rows are open; kept while the roster stays open.
  let detailMore = false;
  const motion = createPageMotion();
  // The chosen partner stands on the sheet's upper edge, large enough to be met (the row's own picture is 40 px).
  let runner = null, runnerSpecies = null;
  function dismissRunner() { runner?.dispose(); runner = null; }
  function callRunner() {
    dismissRunner();
    const species = entries[selectedIndex]?.identity?.recordIndex, box = detail.getBoundingClientRect?.();
    if (!Number.isSafeInteger(species) || !box?.width) return;
    runner = createActionPortrait({ species, width: 104, height: 84, floor: 0, lazy: false, snug: true, reducedMotion: motion.reduced, className: "cm-partner-runner" });
    runnerSpecies = species;
    detail.append(runner.element);
    motion.enter(runner);
  }
  /** A redrawn sheet (a new name, a rebirth, a fusion) keeps its partner; a changed one walks in. */
  function renderDetail() {
    renderSheet();
    if (!runner) return;
    if (entries[selectedIndex]?.identity?.recordIndex === runnerSpecies) detail.append(runner.element); else callRunner();
  }
  function renderSheet() {
    detail.replaceChildren();
    const entry = entries[selectedIndex];
    if (!entry) {
      detail.append(element("p", "cm-partner-empty", "No partner in the roster."));
      return;
    }
    if(fusion?.sync?.(entry.instanceId)?.star===5 && Number.isSafeInteger(entry.identity?.recordIndex)){
      const portrait=element("span","cm-partner-star-light");portrait.dataset.grade=entry.grade??"";
      portrait.append(createActionPortrait({species:entry.identity.recordIndex,still:true}).element);
      detail.append(portrait);
    }
    appendCreatureDetail(detail, entry, { onBurstForm: onBurstForm ? (instanceId, form) => {
      const result = onBurstForm(instanceId, form);
      if (result?.ok && Array.isArray(result.entries)) { entries = result.entries; renderDetail(); }
    } : null, onAwakening: onAwakening ? (action, instanceId, value) => {
      const result = onAwakening(action, instanceId, value);
      if (Array.isArray(result?.entries)) { entries = result.entries; renderDetail(); }
      return result;
    } : null, onToggleEvolutionPin: onToggleEvolutionPin ? (instanceId, speciesIndex, branchIndex) => {
      const result = onToggleEvolutionPin(instanceId, speciesIndex, branchIndex);
      if (result?.ok && Array.isArray(result.entries)) { entries = result.entries; renderDetail(); }
    } : null, onSetTrainingTendency: onSetTrainingTendency ? (instanceId, kind) => {
      const result = onSetTrainingTendency(instanceId, kind);
      if (result?.ok && Array.isArray(result.entries)) { entries = result.entries; renderDetail(); renderList(); }
    } : null, onOpenPracticeFor });
    appendArenaMoveLearning(detail, entry, arenaMoves, renderDetail);
    // Say what is missing rather than leaving the panel silently short.
    const note = element("p", "cm-partner-untraced",
      `${UNTRACED_DETAIL_ROWS.length} further rows the original shows are not traced yet.`);
    note.dataset.untraced = UNTRACED_DETAIL_ROWS.join(",");
    note.hidden = !developerPresentation();
    detail.append(note);
    foldPartnerDetail(detail, { open: detailMore, onToggle: (open) => { detailMore = open; } });
  }

  // The chosen partner is awake: it cheers when picked, then keeps its own idle. The others hold still.
  function thumbPortrait(entry, index) {
    if (index === selectedIndex && !motion.reduced) return greet(createActionPortrait({ species: entry.identity.recordIndex })).element;
    return createActionPortrait({ species: entry.identity.recordIndex, still: true }).element;
  }
  /** Only the two rows that change are drawn again, so the other pictures do not blink. */
  function choose(index) {
    const before = selectedIndex;
    selectedIndex = index;
    const buttons = [...list.querySelectorAll(".cm-partner-item__button")];
    for (const at of new Set([before, index])) {
      const button = buttons.find((node) => Number(node.dataset.index) === at);
      if (!button) continue;
      button.setAttribute("aria-pressed", String(at === index));
      if (before !== index && Number.isSafeInteger(entries[at]?.identity?.recordIndex)) button.firstElementChild.replaceChildren(thumbPortrait(entries[at], at));
    }
  }
  function renderList() {
    list.replaceChildren();
    const fusableMap = new Map();
    let fusableTotal = 0;
    for (const entry of entries) {
      const count = sameLineFodderCount(entry);
      fusableMap.set(entry.instanceId, count);
      if (count > 0) fusableTotal += 1;
    }
    filterBar.hidden = !fusion;
    filterFusable.textContent = uiText("ROSTER_FILTER_FUSABLE", { count: fusableTotal });
    for (const [btn, key] of [[filterAll, "all"], [filterFusable, "fusable"], [filterStars, "stars"]]) {
      btn.setAttribute("aria-pressed", String(rosterFilter === key));
    }
    const indexed = entries.map((entry, index) => ({ entry, index, usable: fusableMap.get(entry.instanceId) ?? 0 }));
    let shown = indexed;
    if (rosterFilter === "fusable") {
      shown = indexed.filter((row) => row.usable > 0).sort((a, b) => b.usable - a.usable || a.index - b.index);
    } else if (rosterFilter === "stars") {
      shown = [...indexed].sort((a, b) => {
        const sa = fusion?.sync?.(a.entry.instanceId), sb = fusion?.sync?.(b.entry.instanceId);
        return (sb?.star ?? 0) - (sa?.star ?? 0)
          || (sb?.level ?? 0) - (sa?.level ?? 0)
          || (GRADE_ORDER[b.entry.grade] ?? 0) - (GRADE_ORDER[a.entry.grade] ?? 0)
          || a.index - b.index;
      });
    }
    for (const { entry, index, usable } of shown) {
      const item = element("li", "cm-partner-item");
      const button = element("button", "cm-partner-item__button");
      button.type = "button";
      button.dataset.index = String(index);
      button.setAttribute("aria-pressed", String(index === selectedIndex));
      // The partner itself leads the name, held on its first idle cell (Owner 2026-11-12: the
      // encyclopedia's illustration stays in the encyclopedia). Loaded as the row scrolls in.
      const thumb = element("span", "cm-partner-item__thumb");
      thumb.setAttribute("aria-hidden", "true");
      const syncStar=fusion?.sync?.(entry.instanceId)?.star;
      if(syncStar===5){thumb.classList.add("cm-partner-star-light");thumb.dataset.grade=entry.grade??"";}
      if (Number.isSafeInteger(entry.identity?.recordIndex)) thumb.append(thumbPortrait(entry, index));
      const nameNode = element("span", "cm-partner-item__name", entry.displayName, false);
      if (entry.bloodline) {
        // Cyber Gachapon metal bloodline badge before the name.
        const badge = element("span", "cm-gacha-badge", `[${entry.bloodline.title}]`, false);
        badge.style.setProperty("--bloodline", entry.bloodline.color);
        nameNode.prepend(badge, " ");
        button.dataset.bloodline = entry.bloodline.family;
      }
      button.append(thumb, nameNode);
      if (entry.grade) button.dataset.grade = entry.grade;
      if (entry.locked) {
        button.dataset.locked = "true";
        const lockDot = element("span", "cm-partner-item__lock-dot", "", false);
        lockDot.setAttribute("aria-hidden", "true");
        const lockImg = document.createElement("img");
        lockImg.src = "assets/production/ui/ui-icons-r2/lock.webp";
        lockImg.alt = "";
        lockDot.append(lockImg);
        button.append(lockDot);
      }
      if(syncStar) button.append(starPips({star:syncStar,size:11}));
      if (usable > 0) {
        button.dataset.fusable = "true";
        const fuseBadge = element("span", "cm-partner-item__fuse-badge", uiText("ROSTER_FUSE_BADGE", { count: usable }), false);
        button.append(fuseBadge);
      }
      button.addEventListener("click", () => {
        choose(index);
        closeEditor();
        dismissRunner();
        renderDetail();
        refreshControls();
        motion.hop(button);
        motion.turn(detail.children);
        callRunner();
      });
      item.append(button);
      list.append(item);
    }
    if (entries.length === 0) {
      list.append(element("li", "cm-partner-empty", "Empty roster."));
    } else if (shown.length === 0 && rosterFilter === "fusable") {
      const emptyLi = element("li", "cm-partner-empty cm-partner-empty--fusable");
      emptyLi.append(element("p", "cm-partner-empty__copy", "ROSTER_FILTER_EMPTY_FUSABLE"));
      if (typeof onGoHunt === "function") {
        const huntBtn = element("button", "cm-screen-primary cm-partner-empty__hunt", "FUSION_GO_HUNT_CTA");
        huntBtn.type = "button";
        huntBtn.addEventListener("click", () => onGoHunt());
        emptyLi.append(huntBtn);
      }
      list.append(emptyLi);
    }
  }

  const controls = element("div", "cm-partner-controls");
  let nameEdit = null;
  for (const id of ROSTER_CONTROLS) {
    const button = element("button", "cm-partner-control", id.replace("_button", "").replace("_", " ").toUpperCase());
    button.type = "button";
    button.dataset.control = id;
    if (id === "name_edit_button") { nameEdit = button; continue; }
    button.disabled = true;
    button.hidden = true;
    button.dataset.state = "NOT_IMPLEMENTED";
    button.title = uiText("In the original, not yet in this build");
    controls.append(button);
  }
  controls.prepend(nameEdit);
  // OWNER_APPROVED_ADAPTATION 2026-11-02: 成熟體 no longer ages out, so rebirth is the player's choice.
  const rebirth = element("button", "cm-partner-control", "轉生");
  rebirth.type = "button";
  rebirth.dataset.control = "rebirth_button";
  controls.append(rebirth);
  // PARTNER_LOCK_20261227: 1-tap protection lock preventing accidental fusion fodder or release.
  const lockBtn = element("button", "cm-partner-control cm-partner-lock", "", false);
  lockBtn.type = "button";
  lockBtn.dataset.control = "lock_button";
  lockBtn.setAttribute("aria-pressed", "false");
  const lockBtnIcon = document.createElement("img");
  lockBtnIcon.className = "cm-partner-lock__icon";
  lockBtnIcon.src = "assets/production/ui/ui-icons-r2/lock.webp";
  lockBtnIcon.alt = "";
  lockBtnIcon.setAttribute("aria-hidden", "true");
  const lockBtnLabel = element("span", "cm-partner-lock__label", "PARTNER_LOCK_OFF");
  lockBtn.append(lockBtnIcon, lockBtnLabel);
  lockBtn.hidden = typeof onToggleLock !== "function";
  controls.append(lockBtn);
  // Lock-protected release button (FULL_LINE_FUSION_20270102): any unlocked partner except the last one can be released from the roster.
  const releaseBtn = element("button", "cm-partner-control cm-partner-release-btn", syncText("fusion.releaseBtn"), false);
  releaseBtn.type = "button";
  releaseBtn.dataset.control = "release_button";
  releaseBtn.hidden = true;
  controls.append(releaseBtn);
  // Full-line fusion (FULL_LINE_FUSION_20270102): all unlocked partners can feed this partner's Sync EXP & star meter.
  const fuse = element("button", "cm-partner-control", "FUSE");
  fuse.type = "button";
  fuse.dataset.control = "fusion_button";
  controls.append(fuse);
  // GROWTH_COMPASS_20261227: intuitive 2-track visual compass (Level -> Sync Tower | Star -> Hunt/Fusion).
  const compass = element("section", "cm-growth-compass", "", false);
  compass.hidden = true;
  compass.setAttribute("aria-label", uiText("COMPASS_HEAD_NEXT"));
  const compassHeadRow = element("div", "cm-growth-compass__head-row", "", false);
  const compassHead = element("strong", "cm-growth-compass__head", "COMPASS_HEAD_NEXT");
  const compassHint = element("span", "cm-growth-compass__hint", "COMPASS_TAP_HINT");
  compassHeadRow.append(compassHead, compassHint);
  const compassGrid = element("div", "cm-growth-compass__grid", "", false);
  function makeCompassCard(kind, iconSrc) {
    const card = element("button", "cm-growth-compass__card", "", false);
    card.type = "button";
    card.dataset.compass = kind;
    const beacon = element("i", "cm-fx-beacon", "", false);
    beacon.setAttribute("aria-hidden", "true");
    const top = element("div", "cm-growth-compass__top", "", false);
    const icon = document.createElement("img");
    icon.className = "cm-growth-compass__icon";
    icon.src = iconSrc;
    icon.alt = "";
    icon.setAttribute("aria-hidden", "true");
    const badge = element("span", "cm-growth-compass__badge", "", false);
    top.append(icon, badge);
    const title = element("span", "cm-growth-compass__title", "", false);
    const where = element("span", "cm-growth-compass__where", "", false);
    const bar = element("span", "cm-growth-compass__bar", "", false);
    bar.setAttribute("aria-hidden", "true");
    const fill = element("i", "cm-growth-compass__bar-fill", "", false);
    bar.append(fill);
    const effect = element("span", "cm-growth-compass__effect", "", false);
    card.append(beacon, top, title, where, bar, effect);
    return { card, badge, title, where, fill, effect };
  }
  const compassLevel = makeCompassCard("level", "assets/production/ui/talent-icons-r1/trader.tower_96.webp");
  const compassStar = makeCompassCard("star", "assets/production/ui/tamer-emblems-r1/star-on_96.webp");
  compassGrid.append(compassLevel.card, compassStar.card);
  compass.append(compassHeadRow, compassGrid);
  // ROADMAP_R3_20261118: the partner's stars, its level against the cap they give, and the star meter -- drawn
  // (presentation/starEmblemArt.js), not written. The words stay as the strip's accessible name.
  const starLine = element("div", "cm-partner-star", "", false);
  starLine.hidden = true;
  starLine.setAttribute("role", "img");
  controls.append(starLine); // a row of its own under the keys; the shell's wide grid has no cell to spare
  const pct = (value) => (Number.isInteger(value) ? String(value) : value.toFixed(1));
  const starText = (sync) => [uiText("STAR_LINE", { star: sync.star, level: sync.level, cap: sync.cap }),
    uiText("FUSION_POWER_BADGE", { power: pct(syncArenaPowerPercent(sync.level, sync.star, sync.starPoints)) }),
    sync.starNeed > 0 ? uiText("STAR_METER", { points: sync.starPoints, need: sync.starNeed }) : uiText("STAR_FULL")].join(" · ");
  const fusionStarText = (stars) => !stars ? null : stars.gained > 0 ? uiText("FUSION_STAR_UP", { before: stars.before.star, after: stars.after.star })
    : stars.points > 0 && stars.after.need > 0 ? uiText("STAR_METER", { points: stars.after.points, need: stars.after.need }) : null;
  const meterGroup = (points, need, preview = 0) => {
    const group = element("span", "cm-partner-star__next", "", false);
    group.append(starEmblem({ on: !(need > 0), size: 14 }), starMeter({ points, need, preview }),
      element("b", "", need > 0 ? `${Math.min(need, points + preview)}/${need}` : uiText("STAR_FULL"), false));
    return group;
  };
  /** Draw the strip for `sync`; `gained` stars stamp in (after a fusion that raised them). */
  function paintStarStrip(sync, { gained = 0 } = {}) {
    const powerPct = syncArenaPowerPercent(sync.level, sync.star, sync.starPoints);
    const key = [sync.star, sync.level, sync.cap, sync.starPoints, sync.starNeed, sync.capped, powerPct].join(":");
    if (starLine.dataset.key === key && !gained) return;
    starLine.dataset.key = key;
    starLine.dataset.star = String(sync.star);
    starLine.dataset.capped = String(Boolean(sync.capped));
    starLine.setAttribute("aria-label", starText(sync));
    starLine.title = sync.capped ? uiText("FUSION_CAPPED") : "";
    starLine.replaceChildren(starPips({ star: sync.star, gained, size: 20 }),
      starLevelGauge({ level: sync.level, cap: sync.cap, capped: sync.capped }), meterGroup(sync.starPoints, sync.starNeed));
    const powerPill = element("span", "cm-partner-star__power", uiText("FUSION_POWER_BADGE", { power: pct(powerPct) }), false);
    powerPill.dataset.boosted = String(powerPct > 0);
    starLine.append(powerPill);
  }
  // Say why two of the three stay grey instead of leaving a silent row.
  const controlsNote = element("p", "cm-partner-controls-note", "移除與報名尚未開放。");
  controlsNote.hidden = true;

  // Name edit opens in place under the controls and writes through the
  // existing rename; the starter's name comes from the opening and is fixed.
  const editor = element("form", "cm-partner-rename");
  editor.hidden = true;
  const editorLabel = element("label", "cm-partner-rename__label", "新的暱稱");
  const editorInput = element("input", "cm-partner-rename__input");
  editorInput.type = "text";
  editorInput.maxLength = ROSTER_NAME_MAX_LENGTH;
  editorInput.autocomplete = "off";
  editorInput.spellcheck = false;
  editorInput.setAttribute("aria-label", uiText("新的暱稱"));
  editorLabel.append(editorInput);
  const editorMessage = element("p", "cm-partner-rename__message");
  editorMessage.setAttribute("role", "status");
  const editorActions = element("div", "cm-partner-rename__actions");
  const editorCancel = element("button", "cm-screen-back", "取消");
  editorCancel.type = "button";
  const editorSave = element("button", "cm-screen-primary", "儲存名稱");
  editorSave.type = "submit";
  editorActions.append(editorCancel, editorSave);
  editor.append(editorLabel, editorMessage, editorActions);
  // Rebirth asks once in place, like Name Edit, and reports the result under the controls.
  const rebirthPanel = element("div", "cm-partner-rename cm-partner-rebirth");
  rebirthPanel.hidden = true;
  const rebirthQuestion = element("p", "cm-partner-rename__label", "", false);
  const rebirthActions = element("div", "cm-partner-rename__actions");
  const rebirthCancel = element("button", "cm-screen-back", "取消");
  rebirthCancel.type = "button";
  const rebirthConfirm = element("button", "cm-screen-primary", "轉生");
  rebirthConfirm.type = "button";
  rebirthActions.append(rebirthCancel, rebirthConfirm);
  const rebirthMessage = element("p", "cm-partner-rename__message");
  rebirthMessage.setAttribute("role", "status");
  rebirthPanel.append(rebirthQuestion, rebirthActions);
  const REBIRTH_REFUSALS = Object.freeze({
    PARTNER_NOT_IN_RANCH: "這隻拍檔不在牧場裡，請先讓牠住進籠舍再轉生。",
    EVOLUTION_RUNNING: "牧場裡正在進化，請稍後再試。",
    NOT_FINAL_STAGE: "只有成熟體的拍檔可以轉生。"
  });
  // Inline Release confirmation panel (FULL_LINE_FUSION_20270102), mirroring Rebirth confirmation.
  const releasePanel = element("div", "cm-partner-rename cm-partner-release");
  releasePanel.hidden = true;
  const releaseQuestion = element("p", "cm-partner-rename__label", "", false);
  const releaseHint = element("p", "cm-partner-release__hint", "", false);
  const releaseActions = element("div", "cm-partner-rename__actions");
  const releaseCancel = element("button", "cm-screen-back", "取消");
  releaseCancel.type = "button";
  const releaseConfirm = element("button", "cm-screen-primary cm-partner-release__confirm", syncText("fusion.releaseConfirm"), false);
  releaseConfirm.type = "button";
  releaseConfirm.dataset.releaseConfirm = "true";
  releaseActions.append(releaseCancel, releaseConfirm);
  const releaseMessage = element("p", "cm-partner-rename__message");
  releaseMessage.setAttribute("role", "status");
  releasePanel.append(releaseQuestion, releaseHint, releaseActions);
  // The fusion Bottom Sheet (ROSTER_FUSION_UX_20261227): sticky preview stage + 4 delta tiles,
  // high-grade S swap callout, safe 1-click select all, pixel sprite thumbs, continuous fusion & 0-fodder hunt CTA.
  const fusionPanel = element("div", "cm-partner-rename cm-partner-fusion cm-partner-fusion--sheet");
  fusionPanel.hidden = true;
  fusionPanel.setAttribute("role", "dialog");
  fusionPanel.setAttribute("aria-modal", "true");
  const fusionScrim = element("div", "cm-partner-fusion__scrim");
  fusionScrim.addEventListener("click", () => closeFusion());
  const fusionCard = element("div", "cm-partner-fusion__card");
  const fusionHandle = element("span", "cm-partner-fusion__handle");
  fusionHandle.setAttribute("aria-hidden", "true");

  const fusionStage = element("div", "cm-partner-fusion__stage");
  const fusionBaseRow = element("div", "cm-partner-fusion__base-row");
  const fusionBaseThumb = element("span", "cm-partner-fusion__base-thumb");
  fusionBaseThumb.setAttribute("aria-hidden", "true");
  const fusionBaseInfo = element("div", "cm-partner-fusion__base-info");
  const fusionBaseName = element("strong", "cm-partner-fusion__base-name", "", false);
  const fusionBaseMeta = element("span", "cm-partner-fusion__base-meta", "", false);
  fusionBaseInfo.append(fusionBaseName, fusionBaseMeta);
  const fusionCloseBtn = element("button", "cm-partner-fusion__close", "✕", false);
  fusionCloseBtn.type = "button";
  fusionCloseBtn.setAttribute("aria-label", uiText("FUSION_SHEET_CLOSE"));
  fusionCloseBtn.addEventListener("click", () => closeFusion());
  fusionBaseRow.append(fusionBaseThumb, fusionBaseInfo, fusionCloseBtn);

  // R3: what the fusion would give, drawn: stars to be gained blink, the meter shows the striped part ahead.
  const fusionViz = element("div", "cm-partner-fusion__viz", "", false);
  fusionViz.hidden = true;
  fusionViz.setAttribute("aria-hidden", "true");
  const fusionDeltas = element("div", "cm-partner-fusion__deltas", "", false);
  fusionDeltas.hidden = false;
  const fusionPreview = element("p", "cm-partner-fusion__preview", "", false);
  fusionPreview.setAttribute("role", "status");
  fusionStage.append(fusionBaseRow, fusionViz, fusionDeltas, fusionPreview);

  const fusionToast = element("p", "cm-partner-fusion__toast", "", false);
  fusionToast.setAttribute("role", "status");
  fusionToast.hidden = true;

  const fusionSwapBox = element("div", "cm-partner-fusion__swap");
  fusionSwapBox.hidden = true;
  const fusionSwapCopy = element("div", "cm-partner-fusion__swap-copy");
  const fusionSwapHead = element("strong", "cm-partner-fusion__swap-head", "", false);
  const fusionSwapHint = element("span", "cm-partner-fusion__swap-hint", "", false);
  fusionSwapCopy.append(fusionSwapHead, fusionSwapHint);
  const fusionSwapBtn = element("button", "cm-screen-primary cm-partner-fusion__swap-btn", "FUSION_SWAP_ACTION");
  fusionSwapBtn.type = "button";
  fusionSwapBtn.dataset.fusionSwap = "true";
  fusionSwapBox.append(fusionSwapCopy, fusionSwapBtn);

  const fusionToolbar = element("div", "cm-partner-fusion__toolbar");
  const fusionTitle = element("p", "cm-partner-rename__label cm-partner-fusion__count", "", false);
  const fusionSafePick = element("button", "cm-partner-fusion__safe-pick", "FUSION_SAFE_PICK");
  fusionSafePick.type = "button";
  fusionSafePick.dataset.fusionSafePick = "true";
  const fusionPickAll = element("button", "cm-partner-fusion__safe-pick cm-partner-fusion__pick-all", syncText("fusion.pickAll"), false);
  fusionPickAll.type = "button";
  fusionPickAll.dataset.fusionPickAll = "true";
  // 萃取 (the breeder keystone, JOURNEY_MAIN_LINE_TAMER_ENDGAME_20261208 Batch B): those given up become supplements
  // in the bag instead of the base's EXP. A key beside the list; only shown with the keystone.
  const fusionExtract = element("button", "cm-partner-fusion__extract", "FUSION_EXTRACT");
  fusionExtract.type = "button";
  fusionExtract.hidden = true;
  fusionExtract.setAttribute("aria-pressed", "false");
  fusionExtract.addEventListener("click", () => { fusionExtracting = !fusionExtracting; renderFusion(); requestArcadeFx(fusionExtract, "toggle"); });
  fusionToolbar.append(fusionTitle, fusionSafePick, fusionPickAll, fusionExtract);
  const fusionCrossHint = element("p", "cm-partner-fusion__cross-hint", syncText("fusion.crossHint"), false);
  fusionCrossHint.hidden = true;

  const fusionList = element("div", "cm-partner-fusion__list");
  const fusionActions = element("div", "cm-partner-rename__actions cm-partner-fusion__actions");
  const fusionCancel = element("button", "cm-screen-back", "取消");
  fusionCancel.type = "button";
  const fusionConfirm = element("button", "cm-screen-primary", "CONFIRM FUSE");
  fusionConfirm.type = "button";
  fusionActions.append(fusionCancel, fusionConfirm);

  fusionCard.append(fusionHandle, fusionStage, fusionToast, fusionSwapBox, fusionToolbar, fusionCrossHint, fusionList, fusionActions);
  fusionPanel.append(fusionScrim, fusionCard);
  const fusionMessage = element("p", "cm-partner-rename__message");
  fusionMessage.setAttribute("role", "status");
  let fusionPicked = [], fusionExtracting = false, fusionSessionFused = false, swapTargetId = null;
  let starCeremony = null, starUpGained = 0;
  const fusionPortraits = [];
  function clearFusionPortraits() {
    for (const item of fusionPortraits.splice(0)) item?.dispose?.();
  }
  /** The supplements an extraction gives, counted: "活力飲 ×2、同步錠 ×1". */
  const extractList = (ids) => formatList([...(ids ?? []).reduce((counts, id) => counts.set(id, (counts.get(id) ?? 0) + 1), new Map())]
    .map(([id, n]) => `${uiText(id)} ×${n}`));
  const number = (value) => Number(value).toLocaleString("en-US");
  function safeFoddersOf(frame) {
    const max = frame?.max ?? 20;
    return (frame?.fodders ?? [])
      .filter((f) => !f.refusal && f.grade !== "S" && f.grade !== "UR" && !(f.warnings?.length > 0))
      .sort((a, b) => (b.line ?? 0) - (a.line ?? 0) || (GRADE_ORDER[a.grade] ?? 0) - (GRADE_ORDER[b.grade] ?? 0) || (a.level ?? 0) - (b.level ?? 0))
      .slice(0, max);
  }
  function allUnlockedFoddersOf(frame) {
    const max = frame?.max ?? 20;
    return (frame?.fodders ?? []).filter((f) => !f.refusal).slice(0, max);
  }
  fusionSafePick.addEventListener("click", () => {
    const entry = entries[selectedIndex], frame = entry ? fusion?.candidates?.(entry.instanceId) : null;
    const safeIds = safeFoddersOf(frame).map((f) => f.instanceId);
    if (!safeIds.length) return;
    const allSelected = safeIds.every((id) => fusionPicked.includes(id)) && fusionPicked.length === safeIds.length;
    fusionPicked = allSelected ? [] : safeIds;
    renderFusion();
    requestArcadeFx(fusionSafePick, "toggle");
  });
  fusionPickAll.addEventListener("click", () => {
    const entry = entries[selectedIndex], frame = entry ? fusion?.candidates?.(entry.instanceId) : null;
    const unlockedIds = allUnlockedFoddersOf(frame).map((f) => f.instanceId);
    if (!unlockedIds.length) return;
    const allSelected = unlockedIds.every((id) => fusionPicked.includes(id)) && fusionPicked.length === unlockedIds.length;
    fusionPicked = allSelected ? [] : unlockedIds;
    renderFusion();
    requestArcadeFx(fusionPickAll, "toggle");
  });
  fusionSwapBtn.addEventListener("click", () => {
    if (!swapTargetId) return;
    const nextIdx = entries.findIndex((row) => row.instanceId === swapTargetId);
    if (nextIdx < 0) return;
    choose(nextIdx);
    fusionPicked = [];
    fusionToast.hidden = true;
    fusionToast.textContent = "";
    renderList();
    renderDetail();
    refreshControls();
    renderFusion();
    requestArcadeFx(fusionSwapBtn, "toggle");
  });
  function closeFusion() {
    clearFusionPortraits();
    fusionPanel.hidden = true;
    fusionPicked = [];
    fusionExtracting = false;
    fusionSessionFused = false;
    swapTargetId = null;
    fusionToast.hidden = true;
    fusionToast.textContent = "";
  }
  function renderFusion() {
    clearFusionPortraits();
    const entry = entries[selectedIndex], frame = entry ? fusion?.candidates?.(entry.instanceId) : null;
    const baseSync = entry && fusion?.sync ? fusion.sync(entry.instanceId) : null;
    fusionList.replaceChildren();
    fusionBaseThumb.replaceChildren();
    if (Number.isSafeInteger(entry?.identity?.recordIndex)) {
      const baseArt = createActionPortrait({ species: entry.identity.recordIndex, width: 42, height: 42, still: true, snug: true, lazy: false });
      fusionBaseThumb.append(baseArt.element);
      fusionPortraits.push(baseArt);
    }
    fusionBaseName.textContent = entry?.displayName ?? "";
    fusionBaseMeta.textContent = [
      entry?.grade ? `${uiText("資質")} ${entry.grade}` : null,
      baseSync ? `★${baseSync.star} · Lv.${baseSync.level}/${baseSync.cap}` : null
    ].filter(Boolean).join(" · ");

    const usable = (frame?.fodders ?? []).filter((fodder) => !fodder.refusal);
    fusionPicked = fusionPicked.filter((id) => usable.some((fodder) => fodder.instanceId === id));
    fusionTitle.textContent = uiText("FUSION_PICK", { count: fusionPicked.length, max: frame?.max ?? 5 });
    fusionCancel.textContent = uiText(fusionSessionFused ? "FUSION_DONE_CLOSE" : "取消");

    // High-grade S/UR swap callout: warn before consuming a higher-grade S/UR same-line partner
    const baseGradeRank = GRADE_ORDER[entry?.grade] ?? 0;
    const higherS = baseGradeRank < GRADE_ORDER.S
      ? usable
        .filter((f) => (f.grade === "S" || f.grade === "UR") && entries.some((e) => e.instanceId === f.instanceId))
        .sort((a, b) => (GRADE_ORDER[b.grade] ?? 0) - (GRADE_ORDER[a.grade] ?? 0) || (b.line ?? 0) - (a.line ?? 0))[0] ?? null
      : null;
    swapTargetId = higherS?.instanceId ?? null;
    fusionSwapBox.hidden = !higherS;
    if (higherS) {
      fusionSwapHead.textContent = uiText("FUSION_SWAP_HEAD", { grade: higherS.grade, name: higherS.displayName });
      fusionSwapHint.textContent = uiText("FUSION_SWAP_HINT", { grade: higherS.grade });
    }

    const safeIds = safeFoddersOf(frame).map((f) => f.instanceId);
    fusionSafePick.hidden = safeIds.length === 0;
    if (safeIds.length > 0) {
      const allSafePicked = safeIds.every((id) => fusionPicked.includes(id)) && fusionPicked.length === safeIds.length;
      fusionSafePick.textContent = uiText(allSafePicked ? "FUSION_CLEAR_PICK" : "FUSION_SAFE_PICK");
      fusionSafePick.setAttribute("aria-pressed", String(allSafePicked));
    }
    const unlockedIds = allUnlockedFoddersOf(frame).map((f) => f.instanceId);
    fusionPickAll.hidden = unlockedIds.length === 0 || (unlockedIds.length === safeIds.length && safeIds.length > 0);
    if (!fusionPickAll.hidden) {
      const allUnlockedPicked = unlockedIds.every((id) => fusionPicked.includes(id)) && fusionPicked.length === unlockedIds.length;
      fusionPickAll.textContent = allUnlockedPicked ? uiText("FUSION_CLEAR_PICK") : syncText("fusion.pickAll");
      fusionPickAll.setAttribute("aria-pressed", String(allUnlockedPicked));
    }
    fusionCrossHint.hidden = !(frame?.fodders ?? []).some((f) => f.relation === "CROSS_LINE" || (f.line > 0 && f.line < 0.6));

    for (const fodder of frame?.fodders ?? []) {
      const row = element("label", "cm-partner-fusion__row");
      if (fodder.refusal) row.dataset.disabled = "true";
      if (fodder.relation) row.dataset.relation = fodder.relation;
      if (fodder.grade === "S" || fodder.grade === "UR") row.dataset.highGrade = fodder.grade;
      const box = element("input", "cm-partner-fusion__box");
      box.type = "checkbox";
      box.checked = fusionPicked.includes(fodder.instanceId);
      box.disabled = Boolean(fodder.refusal) || (!box.checked && fusionPicked.length >= (frame?.max ?? 20));
      box.dataset.fusionFodder = fodder.instanceId;
      if (box.checked) row.dataset.checked = "true";
      row.dataset.selected = String(box.checked);
      row.dataset.disabled = String(box.disabled);
      box.addEventListener("change", () => {
        fusionPicked = box.checked ? [...fusionPicked, fodder.instanceId] : fusionPicked.filter((id) => id !== fodder.instanceId);
        renderFusion();
      });
      const thumb = element("span", "cm-partner-fusion__thumb");
      thumb.setAttribute("aria-hidden", "true");
      const fodderEntry = entries.find((e) => e.instanceId === fodder.instanceId);
      if (Number.isSafeInteger(fodderEntry?.identity?.recordIndex)) {
        const fodderArt = createActionPortrait({ species: fodderEntry.identity.recordIndex, width: 38, height: 38, still: true, snug: true, lazy: false });
        thumb.append(fodderArt.element);
        fusionPortraits.push(fodderArt);
      }
      const name = element("span", "cm-partner-fusion__name", "", false);
      name.textContent = fodder.displayName;
      const facts = element("span", "cm-partner-fusion__facts", "", false);
      if (fodder.refusal === "FUSION_LOCKED") {
        row.dataset.locked = "true";
        const lockImg = document.createElement("img");
        lockImg.className = "cm-partner-fusion__lock-icon";
        lockImg.src = "assets/production/ui/ui-icons-r2/lock.webp";
        lockImg.alt = "";
        lockImg.setAttribute("aria-hidden", "true");
        facts.append(lockImg, element("span", "", "FUSION_LOCKED"));
      } else {
        const rateLabel = fodder.line >= 1
          ? syncText("fusion.rel.same")
          : fodder.relation === "CROSS_LINE" || fodder.line < 0.6
            ? syncText("fusion.rel.cross", { rate: String(fodder.line) })
            : syncText("fusion.rel.lower", { rate: String(fodder.line) });
        facts.textContent = fodder.refusal ? uiText(fodder.refusal)
          : [fodder.grade, `Lv.${fodder.level}`, rateLabel].filter(Boolean).join(" · "); // no grade: no lone "—"
      }
      row.append(box, thumb, name, facts);
      if (box.checked) for (const warning of fodder.warnings ?? []) {
        const note = element("span", "cm-partner-fusion__warning", "", false);
        note.textContent = warning.kind === "LEVEL" ? uiText("FUSION_LOSE_LEVEL", { level: warning.level })
          : warning.kind === "STAR" ? uiText("FUSION_LOSE_STAR", { star: warning.star })
          : uiText(warning.kind === "BURST" ? "FUSION_LOSE_BURST" : "FUSION_LOSE_BLOODLINE");
        row.append(note);
      }
      fusionList.append(row);
    }
    if (!(frame?.fodders ?? []).length) {
      const emptyBox = element("div", "cm-partner-fusion__empty-box");
      emptyBox.append(element("p", "cm-partner-fusion__empty", "FUSION_NO_FODDER"));
      if (typeof onGoHunt === "function") {
        const goHuntBtn = element("button", "cm-screen-primary cm-partner-fusion__hunt-cta", "FUSION_GO_HUNT_CTA");
        goHuntBtn.type = "button";
        goHuntBtn.dataset.fusionGoHunt = "true";
        goHuntBtn.addEventListener("click", () => { closeFusion(); onGoHunt(); });
        emptyBox.append(goHuntBtn);
      }
      fusionList.append(emptyBox);
    }
    const extractOpen = Boolean(entry && fusion?.extractOpen?.());
    if (!extractOpen) fusionExtracting = false;
    fusionExtract.hidden = !extractOpen;
    fusionExtract.setAttribute("aria-pressed", String(fusionExtracting));
    if (fusionExtracting) {
      const extracted = fusionPicked.length ? fusion?.preview?.(entry.instanceId, fusionPicked, { extract: true }) : null;
      fusionConfirm.disabled = !extracted?.extract?.length;
      fusionViz.hidden = true;
      fusionDeltas.hidden = true;
      fusionPreview.textContent = extracted?.extract?.length ? uiText("FUSION_EXTRACT_PREVIEW", { items: extractList(extracted.extract) }) : "";
      return;
    }
    const preview = entry && fusionPicked.length ? fusion?.preview?.(entry.instanceId, fusionPicked) : null;
    fusionConfirm.disabled = !preview;
    fusionDeltas.hidden = false;
    if (preview?.stars) {
      const { stars, after } = preview, gained = stars.gained > 0;
      fusionViz.hidden = false;
      fusionViz.replaceChildren(starPips({ star: stars.before.star, ghost: stars.gained, size: 20 }),
        element("span", "cm-partner-fusion__arrow", "▶", false),
        starLevelGauge({ level: after.level, cap: after.cap, capped: after.capped }),
        gained ? meterGroup(0, stars.after.need, stars.after.points) : meterGroup(stars.before.points, stars.before.need, stars.after.points - stars.before.points));
      fusionViz.dataset.gained = String(stars.gained);
    } else if (baseSync) {
      fusionViz.hidden = false;
      fusionViz.dataset.gained = "0";
      fusionViz.replaceChildren(starPips({ star: baseSync.star, size: 20 }),
        starLevelGauge({ level: baseSync.level, cap: baseSync.cap, capped: baseSync.capped }),
        meterGroup(baseSync.starPoints, baseSync.starNeed));
    } else {
      fusionViz.hidden = true;
    }
    const makeChip = (labelKey, valueText, { badge = "", accent = false } = {}) => {
      const chip = element("div", "cm-partner-fusion__delta");
      if (accent) chip.dataset.accent = "true";
      chip.append(element("span", "cm-partner-fusion__delta-label", labelKey),
        element("strong", "cm-partner-fusion__delta-val", valueText, false));
      if (badge) chip.append(element("span", "cm-partner-fusion__delta-gain cm-partner-fusion__delta-pill", badge, false));
      return chip;
    };
    fusionDeltas.hidden = !preview && !baseSync;
    if (preview) {
      const powerBefore = preview.arenaPowerPercent?.before ?? syncArenaPowerPercent(preview.before.level, preview.before.star, preview.before.starPoints);
      const powerAfter = preview.arenaPowerPercent?.after ?? syncArenaPowerPercent(preview.after.level, preview.after.star, preview.after.starPoints);
      const powerGain = Math.round((powerAfter - powerBefore) * 10) / 10;
      const vitalBefore = preview.vitalPercent?.before ?? syncVitalPercent(preview.before.level, preview.before.star, preview.before.starPoints);
      const vitalAfter = preview.vitalPercent?.after ?? syncVitalPercent(preview.after.level, preview.after.star, preview.after.starPoints);
      const vitalGain = Math.round((vitalAfter - vitalBefore) * 10) / 10;
      const chips = [
        makeChip("FUSION_DELTA_POWER_LABEL", `+${pct(powerBefore)}% → +${pct(powerAfter)}%`, { badge: powerGain > 0 ? `+${pct(powerGain)}%` : "", accent: powerGain > 0 }),
        makeChip("FUSION_DELTA_VITAL_LABEL", `+${pct(vitalBefore)}% → +${pct(vitalAfter)}%`, { badge: vitalGain > 0 ? `+${pct(vitalGain)}%` : "" }),
        makeChip("FUSION_DELTA_LEVEL_LABEL", preview.after.level > preview.before.level
          ? `Lv.${preview.before.level} → Lv.${preview.after.level}` : `Lv.${preview.after.level}`,
          { badge: `+${number(preview.amount)} EXP`, accent: preview.after.level > preview.before.level })
      ];
      if (preview.stars) {
        const { stars } = preview;
        chips.push(makeChip("FUSION_DELTA_STAR_LABEL", stars.gained > 0
          ? `★${stars.before.star} → ★${stars.after.star}`
          : stars.after.need > 0 ? `★${stars.after.star} (${stars.after.points}/${stars.after.need})` : uiText("STAR_FULL"),
          { badge: stars.gained > 0 ? `Lv.${preview.after.cap}` : stars.points > 0 ? `+${stars.points}` : "", accent: stars.gained > 0 }));
      }
      fusionDeltas.replaceChildren(...chips);
    } else if (baseSync) {
      const pNow = syncArenaPowerPercent(baseSync.level, baseSync.star, baseSync.starPoints);
      const vNow = syncVitalPercent(baseSync.level, baseSync.star, baseSync.starPoints);
      fusionDeltas.replaceChildren(
        makeChip("FUSION_DELTA_POWER_LABEL", `+${pct(pNow)}%`),
        makeChip("FUSION_DELTA_VITAL_LABEL", `+${pct(vNow)}%`),
        makeChip("FUSION_DELTA_LEVEL_LABEL", `Lv.${baseSync.level}`),
        makeChip("FUSION_DELTA_STAR_LABEL", baseSync.starNeed > 0 ? `★${baseSync.star} (${baseSync.starPoints}/${baseSync.starNeed})` : uiText("STAR_FULL"))
      );
    }
    const unlockedBreakthroughs = preview
      ? syncBreakthroughsAt(preview.after.level).filter((entry) => entry.level > preview.before.level)
      : [];
    const powerBeforeText = preview ? (preview.arenaPowerPercent?.before ?? syncArenaPowerPercent(preview.before.level, preview.before.star, preview.before.starPoints)) : 0;
    const powerAfterText = preview ? (preview.arenaPowerPercent?.after ?? syncArenaPowerPercent(preview.after.level, preview.after.star, preview.after.starPoints)) : 0;
    const powerDelta = preview && powerAfterText > powerBeforeText
      ? uiText("FUSION_POWER_DELTA", { before: pct(powerBeforeText), after: pct(powerAfterText) })
      : null;
    const vitalBeforeText = preview ? (preview.vitalPercent?.before ?? syncVitalPercent(preview.before.level, preview.before.star, preview.before.starPoints)) : 0;
    const vitalAfterText = preview ? (preview.vitalPercent?.after ?? syncVitalPercent(preview.after.level, preview.after.star, preview.after.starPoints)) : 0;
    const vitalDelta = preview && vitalAfterText > vitalBeforeText
      ? uiText("FUSION_COMBAT_VITAL", { before: pct(vitalBeforeText), after: pct(vitalAfterText) })
      : null;

    fusionPreview.textContent = !preview ? ""
      : [`Lv.${preview.before.level} → Lv.${preview.after.level}`, `+${number(preview.amount)} EXP`,
        powerDelta,
        vitalDelta,
        ...unlockedBreakthroughs.map((entry) => uiText("FUSION_BREAKTHROUGH_UNLOCK", { level: entry.level })),
        fusionStarText(preview.stars),
        preview.after.capped ? uiText("FUSION_CAPPED") : preview.after.next > 0 ? uiText("FUSION_LEFT", { exp: number(preview.after.next - preview.after.exp) }) : null,
        preview.overflow > 0 ? uiText("FUSION_CRYSTALS", { count: number(preview.overflow) }) : null,
        preview.inherit?.length ? uiText("FUSION_INHERIT", { n: number(preview.inherit.length) }) : null].filter(Boolean).join(" · ");
  }
  function closeRebirth() { rebirthPanel.hidden = true; }
  function closeRelease() { releasePanel.hidden = true; }
  function closeEditor() { editor.hidden = true; editorMessage.textContent = ""; closeRebirth(); closeRelease(); closeFusion(); }
  function executeRelease(instanceId) {
    if (typeof onRelease === "function") return onRelease(instanceId);
    if (typeof fusion?.fuse === "function") return fusion.fuse(instanceId, [instanceId], { release: true });
    return { ok: false, reason: "RELEASE_NOT_AVAILABLE" };
  }
  function refreshControls() {
    const entry = entries[selectedIndex];
    const renameable = Boolean(onRename && entry && entry.renameable !== false);
    nameEdit.disabled = !renameable;
    nameEdit.dataset.state = onRename ? "READY" : "NOT_IMPLEMENTED";
    nameEdit.title = !onRename ? uiText("In the original, not yet in this build")
      : entry?.renameable === false ? uiText("初始夥伴的名字在開場時決定，無法更改。") : "";
    const mature = entry?.identity?.generationIndex === 4;
    rebirth.disabled = !(onRebirth && mature);
    rebirth.dataset.state = onRebirth ? "READY" : "NOT_IMPLEMENTED";
    rebirth.title = onRebirth && !mature ? uiText("只有成熟體的拍檔可以轉生。") : "";
    const candFrame = entry && fusion ? fusion.candidates?.(entry.instanceId) ?? null : null;
    const fodders = candFrame?.fodders ?? [];
    const usableCount = fodders.filter((fodder) => !fodder.refusal).length;
    const sync = entry && fusion?.sync ? fusion.sync(entry.instanceId) : null;
    starLine.hidden = !sync;
    if (sync) { paintStarStrip(sync, { gained: starUpGained }); starUpGained = 0; }
    lockBtn.hidden = typeof onToggleLock !== "function" || !entry;
    if (!lockBtn.hidden) {
      const isLocked = entry?.locked === true;
      lockBtn.setAttribute("aria-pressed", String(isLocked));
      lockBtn.dataset.locked = String(isLocked);
      lockBtnLabel.textContent = uiText(isLocked ? "PARTNER_LOCK_ON" : "PARTNER_LOCK_OFF");
    }
    const releaseWired = Boolean(entry && (typeof onRelease === "function" || candFrame?.release));
    releaseBtn.hidden = !releaseWired;
    if (releaseWired) {
      const relRefusal = entry.locked ? "FUSION_LOCKED"
        : entries.length <= 1 ? "LAST_PARTNER_STAYS"
        : candFrame?.release ? candFrame.release.refusal : null;
      const canRel = relRefusal === null;
      releaseBtn.disabled = !canRel;
      releaseBtn.dataset.state = canRel ? "READY" : (relRefusal ?? "BLOCKED");
      releaseBtn.title = canRel ? ""
        : relRefusal === "FUSION_LOCKED" ? syncText("fusion.releaseLocked")
        : relRefusal === "LAST_PARTNER_STAYS" ? syncText("fusion.releaseLast")
        : syncText("fusion.releaseUnavailable");
    }
    compass.hidden = !sync;
    if (sync) {
      const isCapped = Boolean(sync.capped);
      const isMaxLevel = sync.level >= 50;
      const isMaxStar = sync.star >= 5;
      compass.dataset.capped = String(isCapped);
      compassHead.textContent = uiText(isCapped ? "COMPASS_HEAD_CAPPED" : "COMPASS_HEAD_NEXT");
      const lvPct = sync.cap > 0 ? Math.min(100, Math.round((sync.level / sync.cap) * 100)) : 100;
      const starPct = sync.starNeed > 0 ? Math.min(100, Math.round((sync.starPoints / sync.starNeed) * 100)) : 100;
      compassLevel.card.dataset.priority = !isCapped && !isMaxLevel ? "now" : "idle";
      compassLevel.card.disabled = typeof onGoSyncTower !== "function" && typeof onGoBattle !== "function";
      compassLevel.badge.textContent = isCapped ? uiText("COMPASS_LEVEL_CAPPED_TAG") : `Lv.${sync.level}/${sync.cap}`;
      compassLevel.title.textContent = uiText("COMPASS_LEVEL_TITLE");
      compassLevel.where.textContent = uiText("COMPASS_LEVEL_WHERE");
      compassLevel.fill.style.width = `${lvPct}%`;
      compassLevel.effect.textContent = uiText("COMPASS_LEVEL_EFFECT");

      compassStar.card.dataset.priority = isCapped && !isMaxStar ? "now" : "idle";
      // A five-star partner still takes EXP: with material at hand this card is its only way into the fusion panel.
      compassStar.card.disabled = usableCount === 0 && (isMaxStar || typeof onGoHunt !== "function");
      compassStar.badge.textContent = isMaxStar ? uiText("STAR_FULL") : `★${sync.star} → ★${Math.min(5, sync.star + 1)}`;
      compassStar.title.textContent = uiText(usableCount > 0 ? "COMPASS_STAR_TITLE_FUSE" : "COMPASS_STAR_TITLE_HUNT");
      compassStar.where.textContent = usableCount > 0
        ? uiText("COMPASS_STAR_WHERE_FUSE", { count: usableCount })
        : uiText("COMPASS_STAR_WHERE_HUNT");
      compassStar.fill.style.width = `${starPct}%`;
      compassStar.effect.textContent = isMaxStar
        ? uiText("COMPASS_STAR_EFFECT_MAX")
        : uiText("COMPASS_STAR_EFFECT", { cap: Math.min(50, sync.cap + 10) });
    }
    fuse.hidden = !fusion;
    // Allow opening the sheet at 0 fodders when onGoHunt is wired so the player sees the 1-tap Go Hunt shortcut.
    fuse.disabled = usableCount === 0 && typeof onGoHunt !== "function";
    fuse.dataset.ready = String(usableCount > 0);
    fuse.textContent = usableCount > 0 ? uiText("FUSION_READY_COUNT", { count: usableCount }) : uiText("FUSE");
    fuse.title = fusion && usableCount === 0 ? uiText("FUSION_NO_FODDER") : "";
  }
  lockBtn.addEventListener("click", () => {
    const entry = entries[selectedIndex];
    if (!entry || typeof onToggleLock !== "function") return;
    const result = onToggleLock(entry.instanceId);
    if (!result?.ok) return;
    if (Array.isArray(result.entries)) entries = result.entries;
    else entries[selectedIndex] = { ...entry, locked: Boolean(result.locked) };
    renderList();
    renderDetail();
    refreshControls();
    lockBtn.dataset.snap = "true";
    setTimeout(() => { delete lockBtn.dataset.snap; }, 300);
    requestArcadeFx(lockBtn, result.locked ? "snap" : "unsnap");
  });
  compassLevel.card.addEventListener("click", () => {
    if (compassLevel.card.disabled) return;
    requestArcadeFx(compassLevel.card, "toggle");
    if (typeof onGoSyncTower === "function") onGoSyncTower();
    else onGoBattle?.();
  });
  compassStar.card.addEventListener("click", () => {
    if (compassStar.card.disabled) return;
    const entry = entries[selectedIndex];
    const usableCount = usableFodderCount(entry);
    requestArcadeFx(compassStar.card, "toggle");
    if (usableCount > 0) fuse.click();
    else onGoHunt?.();
  });
  releaseBtn.addEventListener("click", () => {
    const entry = entries[selectedIndex];
    if (!entry || releaseBtn.disabled) return;
    editor.hidden = true; closeRebirth(); closeFusion();
    releaseMessage.textContent = "";
    releaseQuestion.textContent = syncText("fusion.releaseTitle", { name: entry.displayName ?? "" });
    const sync = fusion?.sync ? fusion.sync(entry.instanceId) : null;
    const extras = [
      syncText("fusion.releaseWarn"),
      entry.grade === "S" || entry.grade === "UR" ? `${uiText("資質")} ${entry.grade}` : null,
      sync?.star > 1 ? uiText("FUSION_LOSE_STAR", { star: sync.star }) : null,
      sync?.level >= 10 ? uiText("FUSION_LOSE_LEVEL", { level: sync.level }) : null
    ].filter(Boolean);
    releaseHint.textContent = extras.join(" · ");
    releasePanel.hidden = false;
    releasePanel.scrollIntoView?.({ block: "center" });
    requestArcadeFx(releaseBtn, "toggle");
  });
  releaseCancel.addEventListener("click", () => closeRelease());
  releaseConfirm.addEventListener("click", () => {
    const entry = entries[selectedIndex];
    if (!entry) return;
    const releasedName = entry.displayName ?? "";
    const result = executeRelease(entry.instanceId);
    closeRelease();
    if (!result?.ok) {
      releaseMessage.textContent = result?.reason === "FUSION_LOCKED" ? syncText("fusion.releaseLocked")
        : result?.reason === "LAST_PARTNER_STAYS" ? syncText("fusion.releaseLast")
        : result?.reason === "SAVE_FAILED" ? uiText("FUSION_SAVE_FAILED")
        : syncText("fusion.releaseUnavailable");
      return;
    }
    releaseMessage.textContent = syncText("fusion.releaseDone", { name: releasedName });
    if (Array.isArray(result.entries)) entries = result.entries;
    else entries = entries.filter((row) => row.instanceId !== entry.instanceId);
    selectedIndex = entries.length > 0 ? Math.min(selectedIndex, entries.length - 1) : -1;
    renderList();
    renderDetail();
    refreshControls();
  });
  fuse.addEventListener("click", () => {
    if (!entries[selectedIndex] || fuse.disabled) return;
    editor.hidden = true; closeRebirth(); closeRelease();
    fusionMessage.textContent = "";
    fusionToast.hidden = true;
    fusionToast.textContent = "";
    fusionSessionFused = false;
    fusionPicked = [];
    renderFusion();
    fusionPanel.hidden = false;
  });
  fusionCancel.addEventListener("click", () => closeFusion());
  fusionConfirm.addEventListener("click", () => {
    const entry = entries[selectedIndex];
    if (!entry || !fusionPicked.length) return;
    const extracting = fusionExtracting;
    const result = fusion?.fuse?.(entry.instanceId, [...fusionPicked], extracting ? { extract: true } : undefined);
    if (!result?.ok) {
      const errText = uiText(result?.reason === "SAVE_FAILED" ? "FUSION_SAVE_FAILED" : result?.reason ?? "FUSION_NO_FODDER");
      fusionMessage.textContent = errText;
      fusionToast.textContent = errText;
      fusionToast.dataset.kind = "error";
      fusionToast.hidden = false;
      return;
    }
    fusionPicked = [];
    fusionSessionFused = true;
    if (result.extract) {
      // 萃取: the base keeps its EXP; the receipt lists what went into the bag, with the smelt cue.
      const msg = uiText("FUSION_EXTRACTED", { items: extractList(result.extract) });
      fusionMessage.textContent = msg;
      fusionToast.textContent = msg;
      fusionToast.dataset.kind = "success";
      fusionToast.hidden = false;
      requestArcadeFx(fusionMessage, "gacha-smelt");
      if (Array.isArray(result.entries)) {
        entries = result.entries;
        selectedIndex = Math.max(0, entries.findIndex((row) => row.instanceId === entry.instanceId));
      }
      renderList(); renderDetail(); refreshControls(); renderFusion();
      return;
    }
    // 傳承: the receipt names what the base took, as the preview did.
    const powerBefore = result.gain.arenaPowerPercent?.before ?? syncArenaPowerPercent(result.gain.before.level, result.gain.before.star, result.gain.before.starPoints);
    const powerAfter = result.gain.arenaPowerPercent?.after ?? syncArenaPowerPercent(result.gain.after.level, result.gain.after.star, result.gain.after.starPoints);
    const powerPart = powerAfter > powerBefore
      ? ` · ${uiText("FUSION_POWER_DELTA", { before: pct(powerBefore), after: pct(powerAfter) })}` : "";
    const summary = `${entry.displayName ?? ""} Lv.${result.gain.before.level} → Lv.${result.gain.after.level} · +${number(result.gain.amount)} EXP${powerPart}`
      + (fusionStarText(result.gain.stars) ? ` · ${fusionStarText(result.gain.stars)}` : "")
      + (result.inherit?.length ? ` · ${uiText("FUSION_INHERIT", { n: number(result.inherit.length) })}` : "");
    fusionMessage.textContent = summary;
    fusionMessage.dataset.surge = "true";
    setTimeout(() => { delete fusionMessage.dataset.surge; }, 950);
    fusionToast.textContent = uiText("FUSION_TOAST_SUCCESS", { summary });
    fusionToast.dataset.kind = "success";
    fusionToast.hidden = false;
    // R3: the moment it pays off. A star gained is a ceremony (the fusion is already saved); otherwise the strip
    // flashes and surges with the level-up or sparkle cue while the partner cheers.
    const stars = result.gain.stars, leveled = result.gain.after.level > result.gain.before.level;
    starUpGained = stars?.gained > 0 ? stars.gained : 0;
    if (starUpGained > 0) {
      starCeremony?.dispose();
      const label = `${entry.displayName ?? ""} ${uiText("FUSION_STAR_UP", { before: stars.before.star, after: stars.after.star })}`;
      // The roster scrolls, so the moment plays on a layer pinned to the screen, removed when it ends.
      const stage = element("div", "cm-partner-starstage", "", false);
      root.append(stage);
      starCeremony = playCeremony({ host: stage, kind: "star-up", cue: "medal", label,
        build: (stage, env) => buildStarUp(stage, env, { kicker: uiText("STAR_UP_KICKER"), title: entry.displayName ?? "",
          meta: uiText("STAR_UP_META_POWER", { star: stars.after.star, cap: result.gain.after.cap, power: pct(powerAfter) }),
          species: Number.isSafeInteger(entry.identity?.recordIndex) ? entry.identity.recordIndex : null,
          star: stars.after.star, gained: stars.gained, hint: uiText("輕觸繼續") }),
        onDone: () => { starCeremony = null; stage.remove(); } });
    } else {
      requestArcadeFx(starLine, leveled ? "levelup" : "sparkle");
      motion.hop(runner?.element);
      starLine.dataset.flash = "true";
      starLine.dataset.surge = "true";
      setTimeout(() => { delete starLine.dataset.flash; delete starLine.dataset.surge; }, 900);
    }
    if (Array.isArray(result.entries)) {
      entries = result.entries;
      selectedIndex = Math.max(0, entries.findIndex((row) => row.instanceId === entry.instanceId));
    }
    renderList();
    renderDetail();
    refreshControls();
    // Stay open in the Fusion Bottom Sheet so the player can keep fusing or tap Go Hunt immediately.
    renderFusion();
  });
  rebirth.addEventListener("click", () => {
    const entry = entries[selectedIndex];
    if (!entry || rebirth.disabled) return;
    editor.hidden = true;
    rebirthMessage.textContent = "";
    rebirthQuestion.textContent = uiText("讓 {name} 轉生回蛋嗎？轉生次數 +1，下一代的能力會得到加成。", { name: entry.displayName ?? "" });
    rebirthPanel.hidden = false;
    rebirthPanel.scrollIntoView?.({ block: "center" });
  });
  rebirthCancel.addEventListener("click", () => closeRebirth());
  rebirthConfirm.addEventListener("click", () => {
    const entry = entries[selectedIndex];
    if (!entry) return;
    const result = onRebirth?.(entry.instanceId);
    closeRebirth();
    if (!result?.ok) { rebirthMessage.textContent = uiText(REBIRTH_REFUSALS[result?.reason] ?? "現在無法轉生。"); return; }
    rebirthMessage.textContent = uiText("{name} 開始轉生，回到牧場就能看到。", { name: entry.displayName ?? "" });
    if (Array.isArray(result.entries)) entries = result.entries;
    renderList();
    renderDetail();
    refreshControls();
  });
  nameEdit.addEventListener("click", () => {
    const entry = entries[selectedIndex];
    if (!entry || nameEdit.disabled) return;
    editorInput.value = entry.displayName ?? "";
    editorMessage.textContent = "";
    editor.hidden = false;
    // The editor opens under the controls; bring it above the footer.
    editor.scrollIntoView?.({ block: "center" });
    editorInput.focus?.({ preventScroll: true });
  });
  editorCancel.addEventListener("click", () => closeEditor());
  editor.addEventListener("submit", (event) => {
    event?.preventDefault?.();
    const entry = entries[selectedIndex];
    const name = String(editorInput.value ?? "").trim();
    if (!entry || !name || name.length > ROSTER_NAME_MAX_LENGTH) {
      editorMessage.textContent = uiText("名稱需為 1 至 {max} 個字。", { max: ROSTER_NAME_MAX_LENGTH });
      return;
    }
    const result = onRename?.(entry.instanceId, name);
    if (!result?.ok) {
      editorMessage.textContent = result?.reason === "NOT_RENAMEABLE" ? uiText("這隻拍檔的名字無法更改。") : uiText("名稱需為 1 至 {max} 個字。", { max: ROSTER_NAME_MAX_LENGTH });
      return;
    }
    if (Array.isArray(result.entries)) entries = result.entries;
    closeEditor();
    renderList();
    renderDetail();
    refreshControls();
    editorMessage.textContent = "";
  });

  const footer = element("footer", "cm-screen-footer");
  const back = element("button", "cm-screen-back cm-partner-back", "返回牧場");
  back.type = "button";
  back.addEventListener("click", () => { onExit?.(); });
  footer.append(back);
  if (typeof onGoHunt === "function") {
    const goHunt = element("button", "cm-screen-back cm-partner-jump", "LOOP_GO_HUNT");
    goHunt.type = "button";
    goHunt.dataset.loopAction = "hunt";
    goHunt.addEventListener("click", () => { onGoHunt(); });
    footer.append(goHunt);
  }
  if (typeof onGoBattle === "function") {
    const goBattle = element("button", "cm-screen-primary cm-partner-jump", "LOOP_GO_BATTLE");
    goBattle.type = "button";
    goBattle.dataset.loopAction = "battle";
    goBattle.addEventListener("click", () => { onGoBattle(); });
    footer.append(goBattle);
  }

  shell.append(filterBar, list, controls, compass, controlsNote, editor, rebirthPanel, rebirthMessage, releasePanel, releaseMessage, fusionPanel, fusionMessage, detail, footer);
  root.append(shell);
  renderList();
  renderDetail();
  refreshControls();
  motion.sweep(root); motion.title(shell.querySelector?.(".cm-partner-title"));
  motion.deal(list.children, { delay: 120 });
  motion.deal(detail.children, { delay: 380 });
  callRunner();

  return Object.freeze({
    render() {},
    inspect() {
      return Object.freeze({
        entryCount: entries.length,
        tracedRows: TRACED_DETAIL_ROWS.map((row) => row.id),
        untracedRows: UNTRACED_DETAIL_ROWS,
        generationEvidence: GENERATION_EVIDENCE
      });
    },
    dispose() {
      motion.dispose(); dismissRunner(); clearFusionPortraits();
      starCeremony?.dispose(); starCeremony = null;
      root.replaceChildren();
      root.className = "";
    }
  });
}
