import { battleGlyph } from "./battleGlyphs.js";
import { withGameIcon, withUiIcon } from "../presentation/uiIconArt.js";
import { createTeamPickerMotion } from "./ui/teamPickerMotion.js";
// Data Arena -- the DOM screen, input and lifecycle (OWNER_APPROVED_ADAPTATION 2026-10-15).
//
// Opened from the title menu without a Championship session; it never touches
// the save, the router/screen stack or the standalone app. Layer contract:
//  * DOM (this file): menus, HUD, touch controls, toasts, focus and text.
//  * Pixi (presentation/dataArena): the field, as one scene on the shared
//    stage; ensureStage() hands over the product's one Application.
//  * Simulation (modes/dataArena): stepped here at a fixed 60 Hz from ONE
//    callback on that Application's ticker; levels, pause and hidden tabs stop
//    stepping. close() removes the callback, every listener (one
//    AbortController), the scene, sounds and the character bundles.

import { moveIcon, moveIconSrc } from './moveIcons.js';
import { createDataArenaSimulation } from "../modes/dataArena/dataArenaSimulation.js";
import { DATA_ARENA_KITS, DATA_ARENA_MATE, DATA_ARENA_MAX_STEPS_PER_FRAME, DATA_ARENA_PARTNERS, DATA_ARENA_STEP_SECONDS, DATA_ARENA_TIMELINE,
  DATA_ARENA_MOVES, DATA_ARENA_TOURNAMENT } from "../modes/dataArena/dataArenaConfig.js";
import { dataArenaUpgrade, previewDataArenaUpgrade, createArenaRandom } from "../modes/dataArena/dataArenaUpgrades.js";
import { draftRivalTeam } from "../modes/dataArena/dataArenaRivalDraft.js";
import { loadStylesheet } from './loadStylesheet.js';
import { createLoadAttempt, LOAD_MAX_MS } from './loadWatchdog.js';
import { gachaTicketImage } from "./cyberGachaIcons.js";
import { createDataArenaRecordStore, DATA_ARENA_TOUCH_LAYOUTS, pbRankForPoints } from "../modes/dataArena/dataArenaSave.js";
import { createChampionshipDataArenaPort } from "./ChampionshipPersistentSavePort.js";
import { dataArenaCast, loadDataArenaCharacter } from "../presentation/dataArena/dataArenaRoster.js";
import { mountDataArenaScene } from "../presentation/dataArena/dataArenaPixiScene.js";
import { missingPbMoveParts, preloadPbMoveParts, releasePbMoveParts } from "../presentation/dataArena/dataArenaPbPartLibrary.js";
import { fieldedFighters, preloadOwnSpecials } from "../presentation/dataArena/dataArenaSignatureShow.js";
import { TEAM_METER, ownSpecialRecord, withOwnSpecial } from "../modes/dataArena/dataArenaSignature.js";
import { loadDataArenaEnvironment } from "../presentation/dataArena/dataArenaEnvironment.js";
import { loadDataArenaInteractionArt } from "../presentation/dataArena/dataArenaInteractionArt.js";
import { createDataArenaAudio, meteorHasImpact, playMoveBlow, playRelayImpact, relayAudioFrame } from "../presentation/dataArena/dataArenaAudio.js";
import { sceneSoundOf } from "../presentation/dataArena/dataArenaFightSounds.js";
import { selectDataArenaMusic } from "../presentation/originalMusicCatalog.js";
import { createPixiAssetScope, loadPixiCharacterRuntimeBundle } from "../presentation/pixiCharacterRuntimeBundle.js";
import { arenaText as t } from "../text/dataArenaText.js";
import { createSkillCutInLayer } from "../presentation/juicy/skillCutIn.js";
import { juicyPresentationEnabled } from "../presentation/juicy/juicyArt.js";

import { RELAY_ROSTER, relayPartner } from '../modes/dataArena/dataArenaRelayRoster.js';
import { bossArtSources, prepareBossPacks } from '../presentation/dataArena/dataArenaBossArt.js';
import { storyStageText } from '../text/storyStageText.js';
import { STORY_STAGES } from '../data/storyStages.js';
import { STORY_VN_SPEAKERS } from '../data/storyVnCampaign.js';
import { storyVnText } from '../text/storyVnText.js';
import { lampField, lampAudioClock, rescueTime } from '../presentation/dataArena/dataArenaBossLamp.js';
import { oathField, knockTimes, shieldFront } from '../presentation/dataArena/dataArenaBossOath.js';
import { bossContains, LAMP_RISE, riseMusicFrom, EXPEL_MUSIC_LEAD } from '../modes/dataArena/dataArenaBossFight.js';
import { bossSound } from '../presentation/dataArena/dataArenaBossView.js';
import { RELAY_MAP_IDS } from '../modes/dataArena/dataArenaRelayMaps.js';
import { databaseHeroPortrait, databaseHeroFace, databaseHeroHead } from '../presentation/databaseHeroPortraits.js';
import { DATA_ARENA_RELAY, RELAY_ACTION_PROFILES, relayTeamIds, RELAY_LOADOUTS, relayKit, RELAY_KIT_SIZE, RELAY_TRIAL_KIT_SIZE, relayMove, relayEffectStyle, relayMoveElement, equippedArenaPassiveSkillII } from '../modes/dataArena/dataArenaRelay.js';
import { kitCombo, suggestedKit } from "../modes/dataArena/dataArenaChain.js";
import { relayOwnMoveInfo, relayBasicRecord, relayKnownMove, relayOwnUltimateStandIn } from '../modes/dataArena/dataArenaRelayKits.js';
import { battleMoveName } from '../text/battleMoveNames.js';
import { dataArenaMoveElement } from '../presentation/dataArena/dataArenaElementFx.js';
import { drawOriginalMovePreview, loadOriginalMovePreview, loadSalvoPreview } from '../presentation/dataArena/dataArenaOriginalMovePreview.js';
import { speciesTaxonomyForId, elementMatchup, elementMultiplierPercent, factionResonance } from '../contracts/speciesTaxonomy.js';
import { burstBasesFor, burstFormsFor, isBurstForm } from '../contracts/productBurstEvolution.js';
import { speciesName } from '../text/zhHant.js';
import { uiText } from '../text/uiText.js';
import { bindOverLimitPress } from './ui/overLimitPress.js';
import { OVER_LIMIT_RULES } from '../contracts/productAwakeningOverdrive.js';
import { taxonomyText } from '../text/taxonomyText.js';
import { taxonomyBadgeRow, resonanceStrip, taxonomyGlyph, TAXONOMY_COLORS, svgElement } from '../presentation/taxonomyBadgeArt.js';
import { elementChartButton, withElementStrength, ELEMENT_TRIAL_STRENGTH } from './elementChartModal.js';
import { loadOriginalVfxCellArt } from '../presentation/vfx/originalVfxCellArt.js';
import { dataArenaEntries, dataArenaEntryUsable, dataArenaPartnerPower } from '../modes/dataArena/dataArenaEligibility.js';
import { partnerTendencyText } from '../contracts/productPartnerTendency.js';
import { createResultCard } from "./ui/resultCard.js";
import { createPageMotion } from "./ui/pageMotion.js";
import { newsText } from "../text/newsText.js";
import { ACTION_PORTRAIT_SEQUENCES, createActionPortrait, setActionPortrait, warmActionPortraits } from "../presentation/juicy/actionPortrait.js";
import { loadReviewedDomFrames } from "../presentation/reviewedSelection.js";
import { CONTROL_MODES, DEFAULT_AI_SETTINGS } from "../modes/dataArena/dataArenaUnifiedAI.js";
import { DATA_ARENA_TACTICAL_ARTS, TACTICAL_ART_IDS, tacticalArtById } from "../modes/dataArena/dataArenaTacticalArts.js";
import { ARENA_NET_VERSION, arenaLoadout, readArenaLoadout } from "../modes/dataArena/dataArenaRemote.js";
import { partnerLookOf } from "../contracts/championshipContracts.js";
import { createArenaRoomLink } from "../online/arenaRoomLink.js";
import { createArenaMatchSync } from "../online/arenaMatchSync.js";
import { createArenaRoomPanel } from "./arenaRoomPanel.js";
import { isChoiceDialogOpen } from "./uiDialog.js";
import { createRelayReplayRecorder, createRelayReplayPlayer } from "../modes/dataArena/dataArenaReplay.js";
import { resolveMoveSpecV2 } from "../modes/dataArena/dataArenaMoveCatalogV2.js";
import { moveFacts } from "../modes/dataArena/dataArenaMoveFacts.js";
import { moveFactText } from "../text/dataArenaMoveFactText.js";
import { pb324Move, pb324MoveName, pb324MoveDesc, PB324_ELEMENT_META } from "../modes/dataArena/dataArenaPb324Catalog.js";
import { getLocale, formatList, formatPair } from "../text/locale.js";
import { moveVfxChoreography } from "../presentation/vfx/moveVfxChoreography.js";
import { moveVfxSignature } from "../presentation/vfx/moveVfxSignatures.js";
import { loadMoveVfxPieceSprites, paintBakedPieceFrames } from "../presentation/vfx/moveVfxSetPieces.js";
import { BATTLE_FX_PALETTES } from "../presentation/battleFx/battleFxPalettes.js";
import { createGamepadInputMapper, GAMEPAD_PROMPTS, RELAY_FOUR_MOVE_GAMEPAD_BINDINGS, RELAY_FOUR_MOVE_PROMPTS } from "./gamepadInputMapper.js";

const STEP_MS = DATA_ARENA_STEP_SECONDS * 1000;
// 6-6 from Hard: the upright form's track creeps in once the first bar is down to its last 30% (riseMusicFrom sets it
// onto the burst at the break).
const RAGE_MUSIC_AT = .3;
// 6-6's transformation and true ending play whole the first time they are seen on this page; after that a tap skips
// them. The save has one writer (ChampionshipPersistentSavePort), so the marks live here and a reload shows them whole once more.
const LAMP_SEEN = { rise: false, rescue: false };
const MOVE_KEYS = Object.freeze({ KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] });
const GAME_KEYS = new Set([...Object.keys(MOVE_KEYS), "Digit5", "KeyV", "Space", "ShiftLeft", "ShiftRight", "Tab", "KeyQ", "KeyE", "KeyR", "KeyF", "KeyC", "KeyB",
  "KeyG", "KeyT", "KeyJ", "KeyK", "KeyL", "KeyX", "Escape", "KeyP", "Digit1", "Digit2", "Digit3", "Digit4"]);
// Skill keys -> kit slot (moves 2-4). Slot 1 (the beam) is held: left mouse, 1 or J.
const SKILL_KEYS = Object.freeze({ Digit2: 0, KeyK: 0, Digit3: 1, KeyL: 1, KeyQ: 1, Digit4: 2, KeyE: 2, Digit5: 3, KeyV: 3 });
const BEAM_KEYS = new Set(["Digit1", "KeyJ"]);
const SLOT_KEYS = Object.freeze(["RMB·2", "Q·3", "E·4", "V·5"]);
// The last few 3v3 opponents, kept across arena visits so the next match meets someone else.
const RIVAL_DRAFT_MEMORY = { recent: [] };
// Keyboard and mouse names only where a mouse plays; touch names the wheel's discs (Owner 2026-11-02).
const KIT_KEYS = Object.freeze({ basic: "LMB·1", ult: "R" });
const kitKey = (touch, slot) => touch ? (slot === "basic" ? t("kit.basic") : slot === "ult" ? t("kit.ult") : t("kit.slot", { n: slot + 1 }))
  : (KIT_KEYS[slot] ?? SLOT_KEYS[slot]);
const MODES = Object.freeze(["TOURNAMENT", "HARBOR", "RELAY", "SURVIVAL"]);
// SURVIVAL (P4 prototype) is the harbor match with a storm and rival tamers: it seats, briefs and loads like the harbor.
const harborLike = (mode) => mode === "HARBOR" || mode === "SURVIVAL";
// Mode cartridge glyphs (stroked SVG paths in a 24 grid): crossed blades, a wave, a relay bolt.
const MODE_GLYPHS = Object.freeze({
  TOURNAMENT: "M4 20 15 9M15 9l1-5 4 4-5 1M20 20 9 9M9 9 8 4 4 8l5 1M6 15l3 3M18 15l-3 3",
  HARBOR: "M3 15c2-2 4-2 6 0s4 2 6 0 4-2 6 0M3 19c2-2 4-2 6 0s4 2 6 0 4-2 6 0M12 3v8M8 7l4-4 4 4",
  RELAY: "M13 2 5 13h6l-2 9 9-12h-6l1-8z",
  // SURVIVAL: the closing storm ring around a safe circle, with four inward ticks.
  SURVIVAL: "M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 1 0 0-7M12 0v4M12 20v4M0 12h4M20 12h4"
});
// The pictures on the upgrade cards: the game's own item, talent and skill card icons, and how each one moves.
const PICK_ART = "assets/production/ui/";
const PICK_ICON = `${PICK_ART}skill-cards-r1/basic.focus_128.webp`;
const PICK_LOOKS = Object.freeze({
  skillAmp: { look: "power", icon: `${PICK_ART}skill-cards-r1/commander.critDrill_128.webp` },
  relayBarrage: { look: "power", icon: `${PICK_ART}ui-icons-r2/campfire.webp` },
  coolingChip: { look: "time", icon: `${PICK_ART}ui-icons-r2/snow.webp` },
  relayRapid: { look: "time", icon: `${PICK_ART}ui-icons-r1/waiting.webp` },
  relayThunder: { look: "thunder", icon: `${PICK_ART}ui-icons-r2/lightning.webp` },
  phaseDash: { look: "speed", icon: `${PICK_ART}skill-cards-r1/commander.charge_128.webp` },
  relayGale: { look: "speed", icon: `${PICK_ART}talent-icons-r1/hunter.swift_96.webp` },
  swiftStep: { look: "speed", icon: `${PICK_ART}talent-icons-r1/hunter.swift_96.webp` },
  patch: { look: "heal", icon: `${PICK_ART}skill-cards-r1/basic.firstAid_128.webp` }
});
function glyph(path, className = "da-glyph") {
  const svg = svgElement("svg");
  svg.setAttribute("viewBox", "0 0 24 24"); svg.setAttribute("aria-hidden", "true"); svg.setAttribute("class", className);
  const stroke = svgElement("path");
  stroke.setAttribute("d", path);
  svg.appendChild(stroke);
  return svg;
}
// Wave 8-B: PB-324 original 10-element move text resolves first; legacy own/pool moves stay supported for non-RELAY modes.
const pb324Text = (id) => {
  if (typeof pb324Move !== 'function') return null;
  const pb = pb324Move(id);
  if (!pb) return null;
  const loc = typeof getLocale === 'function' ? getLocale() : 'zh-Hant';
  return `${pb324MoveName(id, loc)}｜${pb324MoveDesc(id, loc)}`;
};
const ownMoveText = (id) => { const own = relayOwnMoveInfo(id); if (!own) return null; const lent = relayOwnUltimateStandIn(id);
  return `${battleMoveName(own.record) ?? id}｜${lent ? (t(`move.${lent}`).split(/\s*[｜|]\s*/)[1] ?? '') : `${t(`relay.style.${own.style}`)}${t(`relay.palette.${own.palette}`)}`}`; };
// RELAY_PB_ONLY_20261208 (Owner: 「3v3招式應該只留那326招」): a basic attack is named 普攻, never a move of its own.
const RELAY_BASIC_IDS = new Set(Object.values(RELAY_ACTION_PROFILES).map((profile) => profile.basic));
const basicText = (id) => RELAY_BASIC_IDS.has(id) ? `${t("kit.basic")}｜${t(`move.${id}`).split(/\s*[｜|]\s*/)[1] ?? ""}` : null;
// OWN_SPECIALS_20261226: the power key's move is the partner's own special of the normal battle: its name, icon and element.
const specialRecord = (id) => typeof ownSpecialRecord === "function" ? ownSpecialRecord(id) : null;
const specialText = (id) => { const record = specialRecord(id); return record === null ? null : `${battleMoveName(record) ?? id}｜${t("relay.touch.ult")}`; };
const specialKit = (id, moves, size) => { const kit = relayKit(id, moves, size); return typeof withOwnSpecial === "function" ? withOwnSpecial(kit, `species-${relayPartner(id)?.speciesIndex}`) : kit; };
const moveText = (id) => specialText(id) ?? pb324Text(id) ?? basicText(id) ?? ownMoveText(id) ?? t(`move.${id}`);
// Ten-element tag of a skill card: a pool move's own element, an own original move's effect element (2026-11-26).
const moveEl10 = (id) => {
  const pb = typeof pb324Move === 'function' ? pb324Move(id) : null;
  if (pb) return pb.element;
  const element = relayOwnMoveInfo(id) && typeof dataArenaMoveElement === 'function' ? dataArenaMoveElement(id) : null;
  return PB324_ELEMENT_META[element] ? element : null;
};
const el10Tag = (id, el10 = moveEl10(id)) => { return el10 ? [el("span", "da-skill__el10", taxonomyText(`element.${el10}`))] : []; };
const moveName = (id) => moveText(id).split(/\s*[｜|]\s*/)[0];
// UNIFIED_MOVES_20261118: the move's icon (shared with the auto battle and the Dex), none for a basic attack.
const arenaMoveIcon = (id) => { const icon = id && typeof moveIcon === 'function' && !/^relay/.test(String(id)) ? moveIcon(specialRecord(id) ?? id, 'cm-move-icon da-move-icon') : null; return icon ? [icon] : []; };
const moveEffect = (id) => moveText(id).split(/\s*[｜|]\s*/)[1] ?? "";
const basicName = (partnerId) => { const record = relayBasicRecord(relayPartner(partnerId)?.speciesIndex); return (record !== null && battleMoveName(record)) || t(`move.${RELAY_ACTION_PROFILES[partnerId].basic}`); };
// Skill-button colour key only: relay partners carry their roster element.
const LEGACY_ELEMENTS = Object.freeze({ "ember-lizard": "fire", "corona-cub": "light", "frost-drake": "frost" });
const partnerElement = (id) => relayPartner(id)?.element ?? LEGACY_ELEMENTS[id] ?? "physical";
/** A short haptic tick on Android; iOS and desktop ignore it. */
function tick() { try { globalThis.navigator?.vibrate?.(8); } catch { /* unsupported */ } }

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}
function button(className, text, onClick, signal) {
  const node = el("button", className, text);
  node.type = "button";
  node.addEventListener("click", onClick, { signal });
  return node;
}
// Original single-colour contours for the live RELAY controls. Skill and reserve artwork keep their own images.
const RELAY_CONTROL_PATHS = {
  attack: 'M4 10V6l2-2 3 1 2-3 3 1 2-1 3 2 2 6-2 5-2 2v5H7v-5l-4-4V9l3 1 3 3 2-2-3-3-2 2z',
  dash: 'M1 7h8l-2 2H1zm2 5h5l-2 2H2zm7-8h5l6 8-10 8H5l10-8z',
  guard: 'M12 2l8 3v6c0 5-4 8-8 11-4-3-8-6-8-11V5zm0 4v12c3-2 5-4 5-8V7z',
  power: 'M13 1l-9 13h6l-1 9 11-15h-7z M3 3l4 2-2 3z M19 16l4 1-4 3z',
  burst: 'M12 2l8 8-3 2-5-5-5 5-3-2zm0 8l9 6-9 7-9-7zm0 4l-4 2 4 3 4-3z',
  pause: 'M5 3h5v18H5zm9 0h5v18h-5z',
  menu: 'M3 4h18v4H3zm0 6h18v4H3zm0 6h18v4H3z',
  MANUAL: 'M6 13V7c0-2 3-2 3 0v5h1V4c0-2 3-2 3 0v8h1V6c0-2 3-2 3 0v7h1V9c0-2 3-2 3 0v7l-4 6H9l-6-8c-1-2 1-4 3-1z',
  AUTO: 'M11 2h2v3h5l3 3v11l-3 2H6l-3-2V8l3-3h5z M6 10v4h4v-4zm8 0v4h4v-4zm-6 7v1h8v-1z',
  COMMANDER: 'M3 4l6 3 3-5 4 5 5-3-2 12H5zm2 14h14v3H5z',
  swap: 'M2 8l5-5v3h13v4H7v3zm20 8l-5 5v-3H4v-4h13v-3z',
  stick: 'M12 1l3 4H9zm11 11l-4 3V9zM12 23l-3-4h6zM1 12l4-3v6zm11-5a5 5 0 1 1 0 10 5 5 0 0 1 0-10z',
  skill: 'M12 2l9 10-9 10-9-10zm0 6l-4 4 4 4 4-4z'
};
/** One of the contours above as a picture of its own. */
function controlGlyph(kind) {
  const template = document.createElement('template');
  template.innerHTML = '<svg class="da-control-glyph" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill-rule="evenodd"></path></svg>';
  const icon = template.content.firstElementChild;
  icon.firstChild.setAttribute('d', RELAY_CONTROL_PATHS[kind]);
  return icon;
}
function relayControlGlyph(node, kind, label, readout = '') {
  node.setAttribute('aria-label', label);
  node.title ||= label;
  // Older controls update their label via textContent. Keep their live feedback and paint the symbol above it.
  for (const child of [...node.childNodes]) if (child.nodeType === 3) child.remove();
  let icon = node.querySelector('.da-control-glyph');
  if (!icon) node.appendChild(icon = controlGlyph(kind));
  icon.firstChild.setAttribute('d', RELAY_CONTROL_PATHS[kind]);
  node.dataset.glyph = kind;
  if (readout) {
    let badge = node.querySelector('.da-glyph-readout');
    if (!badge) { badge = el('span','da-glyph-readout'); node.appendChild(badge); }
    badge.textContent = readout;
  } else node.querySelector('.da-glyph-readout')?.remove();
}
/** Cooldown share for the pie mask; past half a turn the second half shows. */
function setCool(node, value) {
  node.style.setProperty("--cool", value);
  node.classList.toggle("is-cool-late", Number(value) > 0.5);
}
/** A key that waits, and the one short flash when its wait is over (not when the key only changed hands: `quiet`). */
function setCooling(node, cooling, quiet = false) {
  if (cooling || quiet) node.classList.remove("is-fresh");
  else if (node.classList.contains("is-cooling")) node.classList.add("is-fresh");
  node.classList.toggle("is-cooling", cooling);
}
function formatTime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** A small phone that turns on its side, and why we ask (Owner 2026-12-24). */
function rotateHint() {
  const hint = el("div", "da-rotate__hint"), stage = el("div", "da-rotate__stage"), phone = el("i", "da-rotate__phone");
  stage.setAttribute("aria-hidden", "true");
  const drawn = document.createElement("template");
  drawn.innerHTML = '<svg class="da-rotate__arrow" viewBox="0 0 34 34"><path d="M30 28C30 16 22 8 9 8M16 1 8 8l8 7" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"></path></svg>';
  stage.append(phone, drawn.content);
  hint.append(stage, el("p", "da-rotate__why", newsText("rotateWhy")));
  return hint;
}

function ensureStylesheet() {
  return Promise.all([
    loadStylesheet(new URL('./dataArena.css', import.meta.url).href),
    loadStylesheet(new URL('./ui/resultCard.css', import.meta.url).href),
    loadStylesheet(new URL('./ui/juicyShowcase.css', import.meta.url).href)
  ]);
}

/**
 * Open the arena. `ensureStage(host, signal)` returns the shared Championship
 * Pixi stage attached to `host`; `audioBus`/`music` are the product's.
 */
export async function openDataArena({ ensureStage, audioBus = null, music = null, storage = null, recordPort = null, reducedMotion = false,
  resolutionCap = 2, onExit = () => {}, onVictory = null, href = globalThis.location?.href, qa = false, seed = null, progress = null,
  burstPlanOf = null, gradeOf = null, starOf = null, sponsor = null, syncPowerOf = null, arenaSpeedOf = null, arenaProfileOf = null, rivalRaisingOf = null, personalityOf = null, tamerRankOf = null, aiDifficultyParam = null, onSyncResult = null, syncPanelFor = null, campaign = null, onCampaignResult = null,
  // Online 3v3 (ONLINE_ARENA_3V3_20261217): { server, tamerName, enterRoom } when a room server is set, else null.
  // enterRoom: opened from 連線對戰, so team select leads with the room key.
  online = null }) {
  await ensureStylesheet();
  const lifetime = new AbortController();
  const { signal } = lifetime;
  // The game hands in a port that keeps the player's part in the save (app/arenaRecordPort.js); QA pages may pass a bare storage.
  let port = recordPort;
  if (!port) try { port = storage ? createChampionshipDataArenaPort({ storage }) : null; } catch { port = null; }
  const records = createDataArenaRecordStore({ port });
  const cast = dataArenaCast(href, {includeRelay:true});
  const coarse = globalThis.matchMedia?.("(pointer: coarse)")?.matches ?? false;
  const settings = records.get().settings;
  let shake = settings.shake && !reducedMotion;
  let quality = settings.quality === "auto" ? (coarse || Math.min(innerWidth, innerHeight) < 500 ? "low" : "high") : settings.quality;
  let touchLayout = DATA_ARENA_TOUCH_LAYOUTS.includes(settings.touchLayout) ? settings.touchLayout : "standard";
  // Burst evolution (OWNER_APPROVED_ADAPTATION 2026-11-02): former 覺醒體/究極體 are a 成熟期's burst forms in the
  // relay too, so they are not picked; a saved pick of one becomes the 成熟期 that bursts into it.
  const relayIndexOf = id => Number(String(relayPartner(id)?.speciesId ?? '').split('-').at(-1));
  // Stage 5/6 entries (the ROM's 224-227 duplicates too) and the alternate forms are never picked.
  const relayBurstOnly = p => (p?.generationIndex ?? 0) >= 5 || isBurstForm(p?.speciesIndex);
  const relayPickable = id => {
    if (!String(id ?? '').startsWith('relay-') || !relayPartner(id) || !relayBurstOnly(relayPartner(id))) return id;
    const base = burstBasesFor(relayIndexOf(id)).map(i => `relay-species-${String(i).padStart(3, '0')}`).find(b => relayPartner(b));
    return base ?? RELAY_ROSTER.find(p => !relayBurstOnly(p))?.id ?? id;
  };
  // Awakening raising (Owner 2026-11-02): a relay entry raised on the ranch bursts into the form that partner
  // learned. Owner 2026-11-08: only that -- a Dex-only or rental entry, or a partner that learned no form, never
  // bursts (null), as in the auto battle.
  const relayBurstPlanOf = id => {
    const instanceId = entryOf('RELAY', id)?.instanceId ?? null;
    return instanceId && typeof burstPlanOf === 'function' ? burstPlanOf(instanceId) ?? null : null;
  };
  /** The form this partner bursts into, as a 3v3 partner of its own: it fights with its own moves. */
  const relayBurstFormOf = id => { const form = relayBurstPlanOf(id)?.form; return Number.isInteger(form) ? relayPartner(`relay-species-${String(form).padStart(3, '0')}`) ?? null : null; };
  const relayBurstMembers = id => {
    const plan = relayBurstPlanOf(id);
    return [plan?.via, plan?.form].filter(Number.isInteger)
      .map(form => cast.partners.find(m => m.partnerId === `relay-species-${String(form).padStart(3, '0')}` || m.speciesId === `species-${String(form).padStart(3, '0')}`) ?? null);
  };
  let partnerId = relayPickable(records.get().lastPartnerId);
  const relayLoadouts = records.get().relayLoadouts ?? {};
  let relayReserveId=relayPickable(records.get().relayReserveId),relayThirdId=relayPickable(records.get().relayThirdId),relayArenaId=records.get().relayArenaId;
  const urlMode = (() => {
    try {
      const search = href ? (href.includes("?") ? href.slice(href.indexOf("?")) : "") : (globalThis.location?.search ?? "");
      const raw = new URLSearchParams(search).get("mode");
      return raw && MODES.includes(raw.toUpperCase()) ? raw.toUpperCase() : null;
    } catch { return null; }
  })();
  // Plan A (Owner 2026-11-23): Manual Battle converges into ONE unified PB-Rank 3v3 real-time arena (RELAY + V2 PixelFX).
  // Legacy mode strings stay reachable only via an explicit ?mode= QA override.
  let gameMode = campaign ? "RELAY" : (urlMode ?? "RELAY");
  const slotKeyLabel = slot => gameMode === "RELAY" ? SLOT_KEYS[slot].split("·")[1] : SLOT_KEYS[slot];
  if (campaign) { gameMode = "RELAY"; relayArenaId = campaign.field; }
  const bossStage = campaign?.mechanic?.kind === 'BOSS';
  const BOSS_STAGE_ID_BY_FIELD = Object.freeze({
    field_zb01_01: '1-6',
    field_zb02_01: '2-6',
    field_zb03_01: '3-6',
    field_zb04_01: '4-6',
    field_zb05_01: '5-6',
    field_zb06_01: '6-6',
  });
  const bossStoryId = bossStage ? (campaign?.stageId ?? BOSS_STAGE_ID_BY_FIELD[campaign?.mechanic?.field] ?? null) : null;
  const bossStory = bossStoryId ? (STORY_STAGES[bossStoryId]?.boss ?? null) : null;
  let bossRestCuePhase = 0;
  function bossStorySpeakerLabel(speakerId, locale) {
    if (!speakerId || speakerId === 'narrator') return '';
    if (speakerId === 'partner') {
      const activeSpecies = sim?.getState?.()?.player?.speciesId;
      const activePartner = activeSpecies != null ? cast.partners.find((p) => p.speciesId === activeSpecies)?.name : null;
      return activePartner || storyVnText('SPEAKER_PARTNER', locale) || '';
    }
    const nameKey = STORY_VN_SPEAKERS[speakerId]?.nameKey;
    if (!nameKey) return '';
    return storyVnText(nameKey, locale) ?? storyStageText(nameKey, locale) ?? '';
  }
  function formatBossStoryCue(cue, multiline = false) {
    if (!cue?.key) return '';
    const locale = getLocale();
    const line = storyStageText(cue.key, locale);
    if (!line) return '';
    const speaker = bossStorySpeakerLabel(cue.speaker, locale);
    if (!speaker) return line;
    const cjk = locale.startsWith('zh') || locale === 'ja';
    if (multiline) return cjk ? `${speaker}\n「${line}」` : `${speaker}\n"${line}"`;
    return cjk ? `${speaker}：「${line}」` : `${speaker}: "${line}"`;
  }
  function bossDisplayName(fallback) {
    if (bossStory?.nameKey) {
      const named = storyStageText(bossStory.nameKey, getLocale());
      if (named) return named;
    }
    return fallback;
  }
  const lamp=bossStage && campaign.mechanic.field===lampField;
  let skipBeat=false, padDashWas=false, rageCued=false, voiceHeld=false, lockSettled=false;
  let replies=0, rescuePanel=null, rescueWin=null, endingDirector=null;
  function bossInterlude() {
    const st=sim?.getState();
    return st?.tournament?.status==='INTRO' || ['DOWN','TRANSFORM','LOCK'].includes(st?.relay?.boss?.action);
  }
  function skipInterlude() {
    const action=sim.getState().relay.boss.action;
    if (action==='LOCK') {
      // While the prompt asks for two taps, a tap answers it, on a repeat view too; before it, a repeat view skips.
      const film=sim.getState().relay.boss.rescue;
      if(film.tick>=390 && film.release===null) { replies=Math.min(2,replies+1); return; }
      if(!LAMP_SEEN.rescue) return;
    }
    if (action==='TRANSFORM' && !LAMP_SEEN.rise) return;
    releaseInputs();
    skipBeat=true;
  }
  const campaignTeam = bossStage ? campaign.rivals.filter(r => r.speciesId === campaign.mechanic.speciesId) : campaign?.rivals;
  const campaignCast = campaign ? campaignTeam.map((r) => cast.partners.find((p) => p.speciesId === r.speciesId) ?? null) : null;
  const rivalName = (rivalId) => cast.rivals.find((rival) => rival.rivalId === rivalId)?.name
    ?? campaignCast?.[campaignTeam.findIndex((r) => r.id === rivalId)]?.name
    // 3v3 trial: a drafted rival is a roster partner (its id is the partner id).
    ?? cast.partners.find((p) => p.partnerId === rivalId)?.name ?? "";
  // Entry rights (Owner 2026-11-02): partners raised on the ranch or lit in the
  // Dex fight; a thin save is lent practice partners. Tournament and harbor share three kits.
  const roster = (list) => list.map(({ id, speciesId }) => ({ id, speciesId }));
  // P0 (2026-11-21): explicit per-species instanceId selection when the player owns
  // multiple individuals of the same species (never silently overwrite or mix twins).
  const selectedInstancesBySpecies = {};
  // Owner 2026-11-08: of several held individuals of one species, default to one that learned a burst form unless player explicitly picked another.
  const learnedFirst = progress?.ownedInstances && typeof burstPlanOf === "function"
    ? { ...progress, ownedInstances: [...progress.ownedInstances].sort((x, y) => Number(!burstPlanOf(x.instanceId)) - Number(!burstPlanOf(y.instanceId))) }
    : progress;
  const tournamentRoster = roster(DATA_ARENA_PARTNERS);
  const relayRoster = roster(RELAY_ROSTER.filter((p) => !relayBurstOnly(p)));
  let entryLists = {};
  const rebuildEntryLists = () => {
    const tList = dataArenaEntries(tournamentRoster, learnedFirst, selectedInstancesBySpecies);
    const rList = dataArenaEntries(relayRoster, learnedFirst, selectedInstancesBySpecies);
    entryLists = { TOURNAMENT: tList, HARBOR: tList, RELAY: rList };
  };
  rebuildEntryLists();
  const entriesFor = (mode) => entryLists[mode] ?? entryLists.TOURNAMENT;
  const entryOf = (mode, id) => entriesFor(mode).find((row) => row.id === id) ?? null;
  let partnerPower = {};
  // Trial: each held team member walks up to 8 % faster for its raised speed (once; nothing else reads it).
  const relaySpeedScaleOf = () => {
    if (typeof arenaSpeedOf !== "function") return {};
    const scale = {};
    for (const row of entriesFor("RELAY")) if (row.instanceId) { const v = Number(arenaSpeedOf(row.instanceId)); if (Number.isFinite(v) && v > 1) scale[row.id] = v; }
    return Object.freeze(scale);
  };
  // Trial: each held team member's whole raising profile; members without one fight at their stage (simulation).
  // ARENA_PERSONALITY_20261201: each held member's own personality (native word 018) for its auto play.
  const relayPersonalitiesOf = () => {
    if (typeof personalityOf !== "function") return {};
    const out = {};
    for (const row of entriesFor("RELAY")) if (row.instanceId) { const p = Number(personalityOf(row.instanceId)); if (Number.isInteger(p) && p >= 0 && p <= 8) out[row.id] = p; }
    return Object.freeze(out);
  };
  const relayProfilesOf = () => {
    if (typeof arenaProfileOf !== "function") return {};
    const out = {};
    for (const row of entriesFor("RELAY")) if (row.instanceId) { const prof = arenaProfileOf(row.instanceId); if (prof) out[row.id] = { life: prof.life, energy: prof.energy, melee: prof.melee, guard: prof.guard, ranged: prof.ranged, speed: prof.speed, resist: prof.resist ?? null, stage: prof.stage, passiveSkillII: prof.passiveSkillII ?? null }; }
    return Object.freeze(out);
  };
  // Sync Level (Owner 2026-11-09): a ranch partner's level multiplies its entry power.
  const withSyncPower = (power) => {
    if (typeof syncPowerOf !== "function") return power;
    const next = { ...power };
    for (const row of entriesFor(gameMode)) if (row.instanceId && next[row.id] !== undefined) next[row.id] *= syncPowerOf(row.instanceId) ?? 1;
    return Object.freeze(next);
  };
  const fighterInstances = () => [...new Set((gameMode === "RELAY" ? [partnerId, relayReserveId, relayThirdId] : [partnerId])
    .map((id) => entryOf(gameMode, id)?.instanceId ?? null).filter(Boolean))];

  // ------------------------------------------------------------------ DOM skeleton
  const root = el("div", "da-root");
  if (bossStage) root.classList.add('da-gatekeeper');
  root.dataset.state = "SELECT";
  root.dataset.mode = gameMode;
  root.dataset.quality = quality;
  root.dataset.touchLayout = touchLayout;
  if (reducedMotion) root.dataset.motion = "reduced";
  root.setAttribute("role", "application");
  root.setAttribute("aria-label", t("mode.title"));
  const field = el("div", "da-field");
  // Arcade theme (Owner 2026-10-28): a power skill's cut-in strip with a 35 %
  // spotlight on the caster. DOM only; the arena keeps stepping underneath.
  const cutIn = juicyPresentationEnabled(document) ? createSkillCutInLayer({ host: field, spotlight: gameMode !== "RELAY", queue: gameMode === "RELAY", staleMs: Infinity }) : null;
  const hud = el("div", "da-hud");
  // The banner shows a power move; the same words stay here for screen readers, which cannot read the banner.
  const performanceStrip = el("div", cutIn ? "da-spoken" : "da-performance-strip");
  performanceStrip.hidden = !cutIn;
  performanceStrip.setAttribute("role", "status");
  const overlay = el("div", "da-overlay");
  // Menus and result cards wear the game's arcade paper (ui/tokens.css) under any theme.
  overlay.dataset.palette = "arcade";
  const touch = el("div", "da-touch");
  touch.hidden = true;
  root.append(field, hud, touch, performanceStrip, overlay);
  // Owner 2026-12-19: a Journey zone is fought on the same landscape field and HUD as the 3v3, so both take this class.
  root.classList.add("da-standalone");
  const rotateDuringPlay = el("div", "da-rotate-live");
  rotateDuringPlay.setAttribute("role", "status");
  rotateDuringPlay.append(rotateHint(), el("strong", "da-title", newsText("rotate")), el("span", "", t("relay.rotateLive")));
  root.appendChild(rotateDuringPlay);
  // Mounted on <html>, not <body>: in landscape the product scales <body> into
  // its 9:16 frame (portraitFrame.js), and that transform would trap this
  // fixed full-viewport field inside the frame. The title stays framed below.
  document.documentElement.appendChild(root);
  document.documentElement.classList.add("da-open");
  document.addEventListener("gesturestart", (event) => event.preventDefault(), { signal });
  root.addEventListener("contextmenu", (event) => event.preventDefault(), { signal });

  let stage = null, scene = null, sim = null, audio = null;
  let environment = null;
  let interactionArt = null;
  const qaRecentEvents=[];
  const bundles = new Map();
  let bundleScope = null;
  let tickerCallback = null;
  let accumulator = 0;
  let reviewFrozen = false, reviewCast = null, reviewInput = null;
  let paused = false;
  let qualityReloading = false;
  let matchId = 0;
  let result = null, staked = null;

  // ------------------------------------------------------------------ input
  const keys = new Set();
  const NO_COMMAND = Object.freeze({ dash: false, guard: false, tactical: false, surge: false, ride: false, cast: null, ult: false, castAuto: false, castAim: null, switchPartner: false, burst: false, overLimit: false });
  const latch = { ...NO_COMMAND };
  // RELAY_3V3_PB_TRIAL_20261130: the 3v3 plays the reference-style rules (fighters start on Auto, Auto -> Commander ->
  // Manual, four moves, the player picks who comes in after a knock-out). Owner 2026-11-30 (「這個任務的所有都要上去」):
  // they are the default; `?relay3v3=classic` still plays the earlier rules for comparison.
  const relayRulesPref = (() => {
    try {
      const search = href ? (href.includes("?") ? href.slice(href.indexOf("?")) : "") : (globalThis.location?.search ?? "");
      return new URLSearchParams(search).get("relay3v3") === "classic" ? "classic" : "pb";
    } catch { return "pb"; }
  })();
  const relayTrial = relayRulesPref === "pb";
  const arenaKit = relayTrial ? specialKit : relayKit; // the classic rules (QA) keep their own power move
  // Owner 2026-12-08 「每一場我方應該要隨機在左邊或右邊」: each match picks our end from its seed; QA (loopback) may pin it.
  const relaySidePin = (() => {
    if (!qa) return null;
    try {
      const search = href ? (href.includes("?") ? href.slice(href.indexOf("?")) : "") : (globalThis.location?.search ?? "");
      const side = new URLSearchParams(search).get("relaySide");
      return side === "left" || side === "right" ? side : null;
    } catch { return null; }
  })();
  // The trial carries four moves a fighter (the reference's four buttons); the public rules three.
  const kitSizeUi = () => (typeof relayTrial !== "undefined" && relayTrial ? RELAY_TRIAL_KIT_SIZE : RELAY_KIT_SIZE);
  // Gamepad (Owner 2026-11-30: 「電腦版可以支援手把」): one mapper, polled with each simulation input. The 3v3 trial uses
  // the four-move console-MOBA layout (RT attack, X/Y/B/RB moves, LB power move, A dash, LT guard, D-pad bench, View
  // Auto, Menu pause). While a pad is in use the key hints read as its buttons; a keyboard key switches them back.
  const gamepad = createGamepadInputMapper(relayTrial ? { bindings: RELAY_FOUR_MOVE_GAMEPAD_BINDINGS, dpadMove: false } : {});
  let padFamily = null;
  const padPrompt = (kind) => padFamily ? ((relayTrial ? RELAY_FOUR_MOVE_PROMPTS : GAMEPAD_PROMPTS)[padFamily]?.[kind] ?? "") : "";
  const padText = (label, kind) => padFamily ? `${String(label).replace(/\s+[A-Z]$/, "")} ${padPrompt(kind)}`.trim() : label;
  // Owner 2026-12-19: every battle opens with the player in control; the mode key changes it and a rematch keeps the choice.
  let controlModePref = "MANUAL";
  // ARENA_PERSONALITY_20261201 (Owner 2026-12-01: 「簡單中等高手也都可以取消」): no difficulty chips. The AI's skill follows
  // the tamer rank (ranks 0-2 easy, 3-6 normal, 7-9 hard; skill 0.55 + 0.05 a rank inside the trial); variety comes from
  // each rival's personality. `?arenaAi=easy|normal|hard` pins a band for QA.
  const rankNow = () => { const r = Number(typeof tamerRankOf === "function" ? tamerRankOf() : 0); return Number.isSafeInteger(r) && r > 0 ? Math.min(9, r) : 0; };
  const arenaAiDifficulty = () => ["easy", "normal", "hard"].includes(aiDifficultyParam) ? aiDifficultyParam : rankNow() <= 2 ? "easy" : rankNow() <= 6 ? "normal" : "hard";
  const arenaAiSkill = () => ["easy", "normal", "hard"].includes(aiDifficultyParam) ? null : Math.min(1, 0.55 + 0.05 * rankNow());
  let aiDifficultyPref = arenaAiDifficulty();
  let tacticalArtPref = "rallyCry";
  let aiSettingsPref = { ...DEFAULT_AI_SETTINGS };
  let moveSystemPref = (() => {
    try {
      const search = href ? (href.includes("?") ? href.slice(href.indexOf("?")) : "") : (globalThis.location?.search ?? "");
      const raw = new URLSearchParams(search).get("moveSystem");
      return raw === "legacy" ? "legacy" : "v2";
    } catch { return "v2"; }
  })();
  function cycleControlMode() {
    // Plan A (PbRank): crisp 1-tap toggle between Manual control and AI Auto/Spectator mode.
    const current = sim?.getControlMode?.() ?? controlModePref;
    // Trial: Auto (it fights alone) -> Commander (it moves, you call) -> Manual (you move and call) -> Auto.
    if (relayTrial) controlModePref = current === "AUTO" ? "COMMANDER" : current === "COMMANDER" ? "MANUAL" : "AUTO";
    else controlModePref = current === "MANUAL" ? "AUTO" : "MANUAL";
    sim?.setControlMode?.(controlModePref);
    tactical(t(`relay.control.${controlModePref}`), { tone: "good", key: "control-mode", ms: 1600 });
  }
  const pointer = { x: null, y: null, fire: false };
  let firePointer = null; // the pointer that is down on the desktop attack key
  const sticks = { move: null, aim: null };
  let aimVector = { x: 1, y: 0 };
  let touchActive = coarse;
  let basicPointerId = null;
  // Touch aim (Owner 2026-11-04): a tapped move auto-aims at the nearest rival; held and dragged, the move or the basic
  // points where the thumb pulls (a zone lands as far as the pull) and casts on release.
  const AIM_DEAD = 14, AIM_PULL = 60;
  // One entry per finger on a move key: two thumbs can point two moves.
  const holds = new Map();
  const heldAim = () => { let last = null; for (const hold of holds.values()) if (hold.aim) last = hold; return last; };
  let basicOrigin = null, basicAim = null;
  const aimOf = (origin, event) => { const dx = event.clientX - origin.ox, dy = event.clientY - origin.oy, length = Math.hypot(dx, dy);
    return length < AIM_DEAD ? null : { x: dx / length, y: dy / length, power: Math.min(1, length / AIM_PULL) }; };
  const heldMove = key => {
    if (key === 'tactical') return { type: 'LUNGE', distance: 260, range: 260 };
    const kit = sim?.getState().player.kit, id = key === 'ult' ? kit?.ultimate : kit?.moves?.[key];
    return id ? sim.moveInfo(id, key === 'ult') : null;
  };
  const aimReach = (move, power) => { const range = move?.range ?? move?.distance ?? 320; return move?.type === 'ZONE' ? Math.max(70, range * power) : range; };
  // The one aim guide drawn while a thumb points a move: its direction and where it lands, nothing else.
  function aimGuide() {
    const state = sim?.getState();
    const held = heldAim(), aim = held?.aim ?? basicAim;
    if (!state || !aim) return null;
    const move = held ? heldMove(held.key) : sim.moveInfo(RELAY_ACTION_PROFILES[state.player.partnerId]?.basic ?? '');
    if (!move) return null;
    const angle = Math.atan2(aim.y, aim.x);
    if (move.type === 'NOVA') return { angle: null, length: 0, radius: move.radius };
    if (move.type === 'ZONE') return { angle, length: aimReach(move, aim.power), radius: move.radius };
    return { angle, length: move.type === 'LUNGE' ? move.distance : Math.min(move.range ?? 400, 520), radius: 0 };
  }
  root.dataset.input = touchActive ? 'touch' : 'mouse';
  touch.hidden = !touchActive;

  function buildInput() {
    let mx = 0, my = 0;
    for (const code of keys) { const v = MOVE_KEYS[code]; if (v) { mx += v[0]; my += v[1]; } }
    if (sticks.move?.vector) { mx += sticks.move.vector.x; my += sticks.move.vector.y; }
    const state = sim.getState();
    const body = state.player.state === "RIDING" ? state.mate : state.player;
    let aimX = null, aimY = null, fire = pointer.fire || basicPointerId !== null || [...BEAM_KEYS].some((code) => keys.has(code));
    if (sticks.aim?.vector && Math.hypot(sticks.aim.vector.x, sticks.aim.vector.y) > 0.28) {
      const v = sticks.aim.vector, length = Math.hypot(v.x, v.y);
      aimVector = { x: v.x / length, y: v.y / length };
      fire = true;
    }
    const pointed = latch.castAim ?? basicAim;
    if (pointed) aimVector = { x: pointed.x, y: pointed.y };
    const reach = latch.castAim?.reach ?? 320;
    if (touchActive && !pointer.mouse) { aimX = body.x + aimVector.x * reach; aimY = body.y + aimVector.y * reach; }
    else if (pointer.x !== null && pointer.mouse && scene) { const w = scene.screenToWorld(pointer.x, pointer.y); aimX = w.x; aimY = w.y; }
    else { const auto = sim.autoAimPoint(); aimX = auto.x; aimY = auto.y; } // keyboard only: lock onto the nearest visible target
    // Without a mouse (keyboard, or a tapped touch button) skills auto-aim; the aim stick or mouse aims by hand.
    const manualTouch = touchActive && (pointed || (sticks.aim?.vector && Math.hypot(sticks.aim.vector.x, sticks.aim.vector.y) > 0.28));
    const autoAim = latch.castAuto || (!pointer.mouse && !manualTouch);
    const input = { moveX: mx, moveY: my, aimX, aimY, fire, dash: latch.dash, guard: latch.guard, tactical: latch.tactical, surge: latch.surge, ride: latch.ride, cast: latch.cast, ult: latch.ult, autoAim, switchPartner: latch.switchPartner, burst: latch.burst, overLimit: latch.overLimit };
    const pad = gamepad.poll();
    if (pad.connected && pad.active) {
      setPadFamily(pad.family);
      if (mx === 0 && my === 0 && (pad.moveX || pad.moveY)) { input.moveX = pad.moveX; input.moveY = pad.moveY; }
      // Right stick aims by hand; without it a pad attack or move locks onto the nearest visible rival.
      if (pad.hasManualAim) { input.aimX = body.x + pad.aimX * 320; input.aimY = body.y + pad.aimY * 320; input.autoAim = false; }
      else if (pad.fire || pad.cast !== null || pad.ult) { const auto = sim.autoAimPoint(); input.aimX = auto.x; input.aimY = auto.y; input.autoAim = true; }
      input.fire = input.fire || pad.fire; input.dash = input.dash || pad.dash; input.guard = input.guard || pad.guard;
      input.ult = input.ult || pad.ult; input.burst = input.burst || pad.burst;
      if (input.cast === null && pad.cast !== null && pad.cast < kitSizeUi()) input.cast = pad.cast;
      if (pad.switchPartner) input.switchPartner = gameMode === "RELAY" ? (relayTrial ? Number(switchButton.dataset.targetSlot || 0) || "first" : "first") : true;
      if (pad.switch2 && gameMode === "RELAY") input.switchPartner = relayTrial ? Number(switchButton2.dataset.targetSlot || 0) || "second" : "second";
      if (pad.auto && gameMode === "RELAY") cycleControlMode();
      if (pad.pause) togglePause(true);
    }
    Object.assign(latch, NO_COMMAND);
    return input;
  }

  // Key hints follow the device in hand: a pad's buttons while it is used, the keyboard's once a key is pressed.
  function setPadFamily(family) {
    if (padFamily === family) return;
    padFamily = family;
    if (family) root.dataset.pad = family; else delete root.dataset.pad;
    const kinds = ["skill0", "skill1", "skill2", "skill3"];
    hudRefs.slots?.forEach((node, slot) => { const key = node.querySelector(".da-slot__key"); if (key) key.textContent = family ? padPrompt(kinds[slot]) : slotKeyLabel(slot); });
    const ultKey = hudRefs.ult?.querySelector(".da-slot__key"); if (ultKey) ultKey.textContent = family ? padPrompt("ult") : "R";
    const attackKey = hudRefs.attack?.querySelector(".da-attack__key"); if (attackKey) attackKey.textContent = family ? padPrompt("fire") : "LMB";
    hudCache.clear?.();
  }
  window.addEventListener("keydown", (event) => {
    if (isChoiceDialogOpen()) return; // the keys belong to the question over the match
    if (endingDirector) return;
    if (bossStage && root.dataset.state==='PLAY' && bossInterlude() && event.code!=='Escape' && event.code!=='KeyP') {
      if (!GAME_KEYS.has(event.code) || event.ctrlKey || event.metaKey || event.altKey) return;
      if (!event.repeat) skipInterlude();
      event.preventDefault();
      return;
    }
    if (padFamily && GAME_KEYS.has(event.code)) setPadFamily(null);
    if (!GAME_KEYS.has(event.code)) return;
    const playing = root.dataset.state === "PLAY";
    if (event.code === "Escape" || event.code === "KeyP") {
      if (event.code === "Escape" && root.dataset.state === "LOADING") { event.preventDefault(); cancelMatchLoad(); }
      else if (root.dataset.state === "PLAY" || root.dataset.state === "PAUSE") { event.preventDefault(); togglePause(); }
      return;
    }
    if (root.dataset.state === "LEVEL" && /^Digit[123]$/.test(event.code)) {
      event.preventDefault();
      overlay.querySelectorAll(".da-card")[Number(event.code.slice(5)) - 1]?.click();
      return;
    }
    if (!playing) return;
    event.preventDefault();
    if (event.repeat) return;
    if (touchActive && gameMode === "RELAY") {
      touchActive = false;
      touch.hidden = true;
      root.dataset.input = "mouse";
    }
    keys.add(event.code);
    if (event.code === "Space" || event.code.startsWith("Shift") || event.code === "Tab") latch.dash = true;
    if (event.code === "KeyG") latch.guard = true;
    if (event.code === "KeyT" && gameMode === "RELAY") cycleControlMode();
    // Owner 2026-12-01 (「不顯示的自動鎖定…自己按著還是可以有指向」): a quick tap of a move key casts at the rival
    // (hidden auto-lock); held past HOLD_AIM_MS it casts toward the mouse when let go.
    if (holdAimMode()) {
      if (event.code in SKILL_KEYS) keyHold.set(event.code, { cast: SKILL_KEYS[event.code], t: performance.now() });
      if (event.code === "KeyR") keyHold.set(event.code, { cast: "ult", t: performance.now() });
    } else {
      if (event.code in SKILL_KEYS) latch.cast = SKILL_KEYS[event.code];
      if (event.code === "KeyR") latch.ult = true;
    }
    if (event.code === "KeyX") latch.switchPartner = gameMode === "RELAY" ? (relayTrial ? Number(switchButton.dataset.targetSlot || 0) || "first" : "first") : true;
    // B taps the burst; holding it for the over-limit time calls the over-limit burst (AWAKENING_OVERDRIVE_20261109).
    if (event.code === "KeyB") { clearTimeout(burstKeyTimer); burstKeyTimer = setTimeout(() => { burstKeyTimer = null; latch.overLimit = true; }, OVER_LIMIT_RULES.holdMs); }
    if (event.code === "KeyF") { if (gameMode === "RELAY") latch.tactical = true; else latch.surge = true; }
    if (event.code === "KeyC") { if (gameMode === "RELAY") latch.switchPartner = relayTrial ? Number(switchButton2.dataset.targetSlot || 0) || "second" : "second"; else latch.ride = true; }
  }, { signal, capture: true });
  let burstKeyTimer = null;
  const HOLD_AIM_MS = 220;
  const keyHold = new Map();
  // The hidden auto-lock and hold-to-aim belong to the 3v3 trial only.
  function holdAimMode() { return gameMode === "RELAY" && typeof relayTrial !== "undefined" && relayTrial; }
  function releaseHold(code) {
    const hold = keyHold.get(code);
    if (!hold) return;
    keyHold.delete(code);
    if (root.dataset.state !== "PLAY") return;
    if (hold.cast === "ult") latch.ult = true; else latch.cast = hold.cast;
    latch.castAuto = performance.now() - hold.t < HOLD_AIM_MS || !pointer.mouse;
  }
  window.addEventListener("keyup", (event) => {
    keys.delete(event.code);
    releaseHold(event.code);
    if (event.code === "KeyB" && burstKeyTimer) { clearTimeout(burstKeyTimer); burstKeyTimer = null; latch.burst = true; }
  }, { signal, capture: true });
  window.addEventListener("blur", releaseInputs, { signal });
  // The desktop attack key is made again with the bar: the finger or mouse on it is let go wherever it is by then.
  for (const type of ["pointerup", "pointercancel"]) window.addEventListener(type, (event) => { if (event.pointerId === firePointer) { pointer.fire = false; firePointer = null; } }, { signal, capture: true });
  // Another body takes the field: what was asked of the one that leaves is dropped, the stick and the attack key stay
  // in hand. (A finger that is already down sends no second press: cleared, they stayed dead until it was lifted.)
  function dropCommands() {
    keyHold.clear(); holds.clear(); clearTimeout(burstKeyTimer); burstKeyTimer = null; Object.assign(latch, NO_COMMAND);
  }
  function releaseInputs() {
    dropCommands(); keys.clear(); basicOrigin = basicAim = null; pointer.fire = false; sticks.move = sticks.aim = null;
    basicPointerId = null;
    for (const node of touch.querySelectorAll('.is-pressed')) node.classList.remove('is-pressed');
    for (const knob of touch.querySelectorAll(".da-stick")) knob.hidden = true;
  }

  field.addEventListener("pointermove", (event) => {
    if (event.pointerType === "mouse" || event.pointerType === "pen") {
      // Screen pixels to the field's own pixels (they differ by the desktop interface zoom).
      const rect = field.getBoundingClientRect(), k = rect.width / (field.offsetWidth || rect.width || 1) || 1;
      pointer.x = (event.clientX - rect.left) / k; pointer.y = (event.clientY - rect.top) / k; pointer.mouse = true;
      // A press that began over HUD chrome still fires once it drags onto the field.
      if (root.dataset.state === "PLAY") pointer.fire = (event.buttons & 1) === 1;
    }
  }, { signal });
  if (bossStage) {
    let skipPointer;
    root.addEventListener("pointerdown", event => {
      skipPointer=null;
      if (root.dataset.state !== 'PLAY' || !bossInterlude() ||
          event.target.closest('.da-overlay, .da-rotate-live, .da-hud__pause')) return;
      skipPointer=event.pointerId;
      event.preventDefault();
      event.stopPropagation();
      skipInterlude();
    }, { signal, capture:true });
    root.addEventListener("click", event => {
      if (skipPointer==null || event.pointerId!==skipPointer) return;
      skipPointer=null;
      event.preventDefault();
      event.stopPropagation();
    }, { signal, capture:true });
  }
  field.addEventListener("pointerdown", (event) => {
    if (event.pointerType !== "mouse" && event.pointerType !== "pen") return;
    if (root.dataset.state !== "PLAY") return;
    const rect = field.getBoundingClientRect(), k = rect.width / (field.offsetWidth || rect.width || 1) || 1;
    pointer.x = (event.clientX - rect.left) / k; pointer.y = (event.clientY - rect.top) / k; pointer.mouse = true;
    if (touchActive) { touchActive = false; touch.hidden = true; root.dataset.input = 'mouse'; }
    if (event.button === 0) pointer.fire = true;
    if (event.button === 2) { if (holdAimMode()) keyHold.set("RMB", { cast: 0, t: performance.now() }); else latch.cast = 0; }
    field.setPointerCapture?.(event.pointerId);
  }, { signal });
  field.addEventListener("pointerup", (event) => { if (event.button === 0) pointer.fire = false; if (event.button === 2) releaseHold("RMB"); }, { signal });
  field.addEventListener("pointercancel", () => { pointer.fire = false; keyHold.delete("RMB"); }, { signal });

  // Touch: two floating sticks (left half moves, right half aims and fires) and buttons.
  const moveStick = makeStick("da-stick--move"), aimStick = makeStick("da-stick--aim");
  const touchButtons = el("div", "da-touch__buttons");
  const moveHint = el('div', 'da-move-hint', t('relay.touch.move'));
  moveHint.setAttribute('aria-hidden', 'true');
  const basicButton = button('da-tbtn da-tbtn--basic', '', () => {}, signal);
  basicButton.append(el('span', 'da-tbtn__label', t('relay.touch.basic')), el('span', 'da-tbtn__meta', ''));
  basicButton.setAttribute('aria-label', t('relay.touch.attack'));
  basicButton.addEventListener('pointerdown', event => {
    event.preventDefault(); event.stopPropagation();
    if (root.dataset.state !== 'PLAY' || basicPointerId !== null) return;
    basicPointerId = event.pointerId; pointer.mouse = false; basicOrigin = { ox: event.clientX, oy: event.clientY }; basicAim = null;
    basicButton.setPointerCapture?.(event.pointerId);
    basicButton.classList.add('is-pressed');
    tick();
  }, {signal});
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) basicButton.addEventListener(type, event => {
    if (basicPointerId === event.pointerId) { basicPointerId = null; basicOrigin = basicAim = null; basicButton.classList.remove('is-pressed'); }
  }, {signal});
  basicButton.addEventListener('pointermove', event => { if (basicPointerId === event.pointerId && basicOrigin) basicAim = aimOf(basicOrigin, event); }, {signal});
  const dashButton = button("da-tbtn da-tbtn--dash", t("touch.dash"), () => {}, signal);
  const guardTouchButton = button("da-tbtn da-tbtn--guard", t("relay.touch.guard"), () => {}, signal);
  const tacticalTouchButton = button("da-tbtn da-tbtn--tactical", t("relay.touch.tactical"), () => {}, signal);
  tacticalTouchButton.hidden = true;
  const surgeButton = button("da-tbtn da-tbtn--surge", t("touch.surge"), () => {}, signal);
  const rideButton = button("da-tbtn da-tbtn--ride", t("touch.ride"), () => {}, signal);
  const switchButton = button("da-tbtn da-tbtn--switch", t("relay.switch"), () => {}, signal);
  const switchButton2 = button("da-tbtn da-tbtn--switch2", t("relay.switch"), () => {}, signal);
  // The player's call for a full burst gauge, beside the switch (awakening raising, 2026-11-02).
  const burstButton = button("da-tbtn da-tbtn--burst", '', () => {}, signal);
  burstButton.append(el('span', 'da-tbtn__burst', t('relay.touch.burst')));
  // It comes up over the stick: a thumb already there must not set it off.
  let burstShownAt = 0, burstShown = false;
  const burstCanBePressed = () => performance.now() - burstShownAt >= 300;
  const ultButton = button("da-tbtn da-tbtn--ult", t("touch.ult"), () => {}, signal);
  const skillButtons = [0, 1, 2, 3].map((slot) => button(`da-tbtn da-tbtn--skill da-tbtn--s${slot + 1}`, String(slot + 2), () => {}, signal));
  // A tapped skill auto-aims at the nearest visible rival; a held one is pointed by hand (see aimGuide).
  const press = (key) => () => {
    if (key === "ult") latch.ult = true;
    else if (typeof key === "number") latch.cast = key;
    else if (key === "switch1") latch.switchPartner = Number(switchButton.dataset.targetSlot || 0) || "first";
    else if (key === "switch2") latch.switchPartner = Number(switchButton2.dataset.targetSlot || 0) || "second";
    else latch[key] = true;
    if (key === "ult" || key === "tactical" || typeof key === "number") latch.castAuto = true;
  };
  for (const [node, key] of [[switchButton, "switch1"], [switchButton2, "switch2"], [burstButton, "burst"], [guardTouchButton, "guard"], [tacticalTouchButton, "tactical"], [dashButton, "dash"], [surgeButton, "surge"], [rideButton, "ride"], [ultButton, "ult"], ...skillButtons.map((node, slot) => [node, slot])]) {
    const fire = press(key), aimed = key === "ult" || key === "tactical" || typeof key === "number";
    // The burst key: a tap bursts, a long press or a double tap goes over the limit (AWAKENING_OVERDRIVE_20261109).
    if (key === "burst") signal.addEventListener("abort", bindOverLimitPress(node, { holdMs: OVER_LIMIT_RULES.holdMs, doubleTapMs: OVER_LIMIT_RULES.doubleTapMs,
      tapSlop: e => gameMode === "RELAY" && e.pointerType === "touch" && !isPortrait() ? 12 : null,
      ready: () => root.dataset.state === "PLAY" && burstCanBePressed(), onStandard: () => { latch.burst = true; tick(); }, onOverLimit: () => { latch.overLimit = true; tick(); } }), { once: true });
    else node.addEventListener("pointerdown", (event) => { event.preventDefault(); event.stopPropagation(); if (root.dataset.state === "PLAY") {
      if (aimed) holds.set(event.pointerId, { key, ox: event.clientX, oy: event.clientY, aim: null }); else { fire(); tick(); }
      node.setPointerCapture?.(event.pointerId); node.classList.add("is-pressed"); } }, { signal });
    if (aimed) {
      node.addEventListener("pointermove", (event) => { const hold = holds.get(event.pointerId); if (hold?.key === key) hold.aim = aimOf(hold, event); }, { signal });
      node.addEventListener("pointerup", (event) => {
        const hold = holds.get(event.pointerId);
        if (hold?.key !== key) return;
        const aim = hold.aim; holds.delete(event.pointerId);
        if (root.dataset.state !== "PLAY") return;
        fire(); tick();
        if (aim) { latch.castAuto = false; latch.castAim = { x: aim.x, y: aim.y, reach: aimReach(heldMove(key), aim.power) }; }
      }, { signal });
      node.addEventListener("pointercancel", (event) => { holds.delete(event.pointerId); }, { signal });
    }
    for (const end of ["pointerup", "pointercancel", "pointerleave"]) node.addEventListener(end, () => node.classList.remove("is-pressed"), { signal });
    const ring = el("span", "da-tbtn__cooldown");
    node.replaceChildren(el('span', 'da-tbtn__label', node.textContent), ring, el('span', 'da-tbtn__meta'));
    touchButtons.appendChild(node);
  }
  // Dual reserve tag buttons show each reserve partner's portrait, element ring, advantage badge and HP gauge.
  for (const btn of [switchButton, switchButton2]) {
    const avatar = el('span', 'da-tbtn__avatar');
    avatar.alt = ''; avatar.decoding = 'async';
    const adv = el('span', 'da-tbtn__adv', t('relay.touch.advantage'));
    adv.setAttribute('aria-hidden', 'true');
    const gauge = el('span', 'da-tbtn__reserve');
    gauge.setAttribute('aria-hidden', 'true');
    const held = el('span', 'da-tbtn__held');
    held.setAttribute('aria-hidden', 'true');
    btn.append(avatar, adv, gauge, held);
  }
  // A bench key that cannot answer says so under the thumb: a short shake, never a word. (A move key shakes when the fight
  // itself refuses the move, see buttonFlag: a tap close to the end of its wait is remembered and does go out.)
  touchButtons.addEventListener("pointerdown", (event) => {
    const key = event.target.closest?.(".da-tbtn");
    if (gameMode !== "RELAY" || reducedMotion || root.dataset.state !== "PLAY" || !key?.matches(":is(.da-tbtn--switch, .da-tbtn--switch2).is-cooling")) return;
    key.animate?.([{ translate: "0" }, { translate: "-3px" }, { translate: "3px" }, { translate: "-2px" }, { translate: "0" }], { duration: 130 });
  }, { capture: true, signal });
  // The flash is over: a key that is hidden and shown again does not flash a second time.
  touchButtons.addEventListener("animationend", (event) => { if (event.animationName === "da-key-fresh") event.target.closest?.(".da-tbtn")?.classList.remove("is-fresh"); }, { signal });
  touchButtons.appendChild(basicButton);
  touch.append(moveHint, moveStick.base, aimStick.base, touchButtons);
  function makeStick(className) {
    const base = el("div", `da-stick ${className}`);
    const knob = el("div", "da-stick__knob");
    base.appendChild(knob);
    base.hidden = true;
    return { base, knob };
  }
  root.addEventListener("pointerdown", (event) => {
    if (event.pointerType !== "touch" || root.dataset.state !== "PLAY") return;
    if (event.target.closest(".da-tbtn, .da-hud button, .da-overlay, .da-rotate-live")) return;
    event.preventDefault();
    if (!touchActive) { touchActive = true; touch.hidden = false; root.dataset.input = 'touch'; }
    pointer.mouse = false;
    const rect = root.getBoundingClientRect();
    const left = event.clientX - rect.left < rect.width * 0.5;
    const isMove = touchLayout === "leftHand" ? !left : left;
    // The "drag to move" ring is a first-time hint: it goes once the player has moved.
    if (isMove && root.dataset.moved !== "1") root.dataset.moved = "1";
    const slot = isMove ? "move" : "aim";
    if (sticks[slot]) return;
    const visual = isMove ? moveStick : aimStick;
    sticks[slot] = { id: event.pointerId, ox: event.clientX, oy: event.clientY, vector: { x: 0, y: 0 }, visual };
    visual.base.hidden = false;
    if (bossStage) measureControlsAt=0;
    // Screen pixels to the arena's own pixels (they differ by the interface zoom).
    const k = rect.width / (root.offsetWidth || rect.width || 1) || 1;
    sticks[slot].k = k;
    visual.base.style.transform = `translate(${(event.clientX - rect.left) / k - 56}px, ${(event.clientY - rect.top) / k - 56}px)`;
    visual.knob.style.transform = "translate(0px, 0px)";
    root.setPointerCapture?.(event.pointerId);
  }, { signal, passive: false });
  root.addEventListener("pointermove", (event) => {
    if (event.pointerType !== "touch") return;
    for (const slot of ["move", "aim"]) {
      const stick = sticks[slot];
      if (!stick || stick.id !== event.pointerId) continue;
      event.preventDefault();
      let dx = (event.clientX - stick.ox) / (stick.k || 1), dy = (event.clientY - stick.oy) / (stick.k || 1);
      const length = Math.hypot(dx, dy), max = 52;
      if (length > max) { dx = (dx / length) * max; dy = (dy / length) * max; }
      stick.vector = { x: dx / max, y: dy / max };
      stick.visual.knob.style.transform = `translate(${dx}px, ${dy}px)`;
    }
  }, { signal, passive: false });
  const endTouch = (event) => {
    holds.delete(event.pointerId); // a finger lifted anywhere points no move any more
    for (const slot of ["move", "aim"]) {
      const stick = sticks[slot];
      if (stick && stick.id === event.pointerId) { stick.visual.base.hidden = true; sticks[slot] = null; }
    }
  };
  root.addEventListener("pointerup", endTouch, { signal });
  root.addEventListener("pointercancel", endTouch, { signal });

  // Victory is irrevocable at DOWN. A lost canvas cannot tick the
  // remaining frames. Drain the same RESULT once before the host saves.
  function finishLostVictory(why) {
    // A hidden page (another app, a locked phone) only stops the clock: the ending and a lock whose win is already
    // saved wait for the player. Leaving the page or losing the picture still finishes the fight.
    const hidden=why==='hidden';
    if (endingDirector) { if (!hidden) endingDirector.stop(); return; }
    if (hidden && rescueWin && sim?.getState().relay?.boss?.action==='LOCK') return;
    if (!bossStage || !['PLAY','PAUSE'].includes(root.dataset.state) || !['DOWN','LOCK'].includes(sim?.getState().relay?.boss?.action) || sim.getState().mode==='ENDED') return;
    const input={dash:true};
    replayRecorder?.record(input, sim.getControlMode());
    sim.step(input);
    handleEvents(sim.drainEvents());
  }
  if (bossStage) {
    field.addEventListener('webglcontextlost',finishLostVictory,{capture:true,signal});
    window.addEventListener('pagehide',finishLostVictory,{signal});
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { finishLostVictory('hidden'); cutIn?.hold(true); }
    if (onlineMatch) { if (document.hidden) { releaseInputs(); audio?.suspend(); } roomLink.away(document.hidden); }
    else if (document.hidden) { releaseInputs(); audio?.suspend(); if (root.dataset.state === "PLAY") togglePause(true); }
    accumulator = 0;
  }, { signal });

  // ------------------------------------------------------------------ HUD
  const hudRefs = {};
  let controlBoxes = [], measureControlsAt = 0;
  // Fade just the controls covering a fighter. Measure DOM layout infrequently,
  // then intersect it with the sprites as actually drawn (including jumps and recovery).
  // Convert the live controls to stage pixels. Retain the most recent
  // thumb footprint when released so repeated taps do not pump the lens.
  let thumb=null, lastLayout='', safeProbe=null, measureKeysAt=0;
  function measureKeys() {
    if(gameMode!=='RELAY' || isPortrait() || !scene) return;
    const layout=[root.dataset.input,root.dataset.touchLayout,stage.screen.width,stage.screen.height].join('/');
    if(layout!==lastLayout) { lastLayout=layout; thumb=null; measureControlsAt=measureKeysAt=0; }
    if(performance.now()<measureKeysAt) return;
    const rect=field.getBoundingClientRect();
    if(!rect.width || !rect.height) return;
    measureKeysAt=performance.now()+250;
    const sx=stage.screen.width/rect.width, sy=stage.screen.height/rect.height;
    const boxes=[];
    // Measure the unlockable disc in the real layout, even before it is
    // ready. Restore hidden synchronously, before paint or hit testing.
    const hidden=ultButton.hidden;
    if(hidden) ultButton.hidden=false;
    for(const node of root.querySelectorAll('.da-tbtn,.da-move-hint,.da-stick,.da-slot,.da-chip,.da-hud__pause,.da-hud__mode,.da-boss,.da-hud__timer')) {
      const b=node.getBoundingClientRect();
      if(!b.width || !b.height || getComputedStyle(node).visibility==='hidden') continue;
      const box={left:(b.left-rect.left)*sx,right:(b.right-rect.left)*sx,top:(b.top-rect.top)*sy,bottom:(b.bottom-rect.top)*sy,
        bar:node.matches('.da-boss,.da-hud__timer'),deck:node.matches('.da-slot,.da-chip')};
      if(node.matches('.da-move-hint,.da-stick--move')) thumb={...box,stick:true};
      else boxes.push(box);
    }
    ultButton.hidden=hidden;
    if(thumb) boxes.push(thumb);
    // What the phone itself covers: the cut-out at the side and the home bar.
    if(!safeProbe) { safeProbe=el('span'); safeProbe.setAttribute('aria-hidden','true');
      safeProbe.style.cssText='position:absolute;visibility:hidden;pointer-events:none;inset:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)'; }
    if(!safeProbe.isConnected) root.appendChild(safeProbe);
    const s=safeProbe.getBoundingClientRect(), over=value=>Math.max(0,value);
    scene.setControls(boxes, s.width ? {left:over(s.left-rect.left)*sx,right:over(rect.right-s.right)*sx,top:over(s.top-rect.top)*sy,bottom:over(rect.bottom-s.bottom)*sy} : null);
  }
  /** The words of the fight: ours on the left of the clock, the rival's on the right, one line each. */
  function showCalls() {
    for (const side of ['player', 'rival']) {
      const node = hudRefs.calls?.[side];
      if (!node) continue;
      const word = root.dataset.state === "PLAY" ? scene?.callWord?.(side) : null, id = word ? String(word.id) : "";
      if (node.dataset.word === id) continue;
      node.dataset.word = id;
      if (!word) { node.classList.remove("is-shown"); continue; }
      node.textContent = word.message;
      node.dataset.tone = word.tone;
      node.classList.add("is-shown");
      if (!reducedMotion) node.animate?.([{ transform: `translateX(${side === 'player' ? -14 : 14}px)`, opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 120, easing: "cubic-bezier(.2,.8,.2,1)" });
    }
  }
  function revealFightersUnderHud() {
    showCalls();
    if (gameMode !== "RELAY" || root.dataset.state !== "PLAY" || isPortrait()) return;
    const now = performance.now();
    if (now >= measureControlsAt) {
      measureControlsAt = now + 250;
      const box = field.getBoundingClientRect();
      if (!box.width || !box.height) return;
      const sx = stage.screen.width / box.width, sy = stage.screen.height / box.height;
      const nodes = root.querySelectorAll(".da-tbtn, .da-move-hint, .da-hud__vitals, .da-boss, .da-hud__timer, .da-hud__pause, .da-hud__mode, .da-tactical__line");
      controlBoxes = [];
      for (const node of nodes) {
        const rect = node.getBoundingClientRect();
        if (rect.width && rect.height) controlBoxes.push({ node, left: (rect.left - box.left) * sx,
          top: (rect.top - box.top) * sy, right: (rect.right - box.left) * sx, bottom: (rect.bottom - box.top) * sy });
      }
    }
    const fighters = scene.fighterScreenBounds({ includeVitals: true });
    for (const box of controlBoxes) {
      // Journey already reserves the measured strip above the crown.
      const covered = !(bossStage && box.node===hudRefs.boss) && fighters.some(b => b.minX <= box.right + 3 && b.maxX >= box.left - 3
        && b.minY <= box.bottom + 3 && b.maxY >= box.top - 3);
      box.node.classList.toggle("da-over-fighter", covered);
    }
  }
  function buildHud() {
    measureControlsAt = measureKeysAt = 0;
    hud.replaceChildren();
    const top = el("div", "da-hud__top");
    const left = el("div", "da-hud__vitals");
    hudRefs.hpFill = el("span", "da-bar__fill");
    // The white ghost holds the old value and shrinks after the hit (CSS delay).
    hudRefs.hpGhost = el("span", "da-bar__ghost");
    const hpBar = el("div", "da-bar da-bar--hp"); hpBar.append(el("span", "da-bar__label", t("hud.hp")), hudRefs.hpGhost, hudRefs.hpFill);
    hudRefs.hpText = el("span", "da-bar__value");
    hpBar.appendChild(hudRefs.hpText);
    hudRefs.mateFill = el("span", "da-bar__fill");
    const mateBar = el("div", "da-bar da-bar--mate"); mateBar.append(el("span", "da-bar__label", t("hud.mate")), hudRefs.mateFill);
    hudRefs.revives = el("span", "da-hud__revives");
    const overheadVitals = gameMode === "RELAY";
    if (!overheadVitals) left.append(hpBar, mateBar);
    left.appendChild(hudRefs.revives);
    const center = el("div", "da-hud__center");
    hudRefs.timer = el("div", "da-hud__timer");
    hudRefs.suddenDeath = el("div", "da-hud__sd");
    hudRefs.suddenDeath.hidden = true;
    hudRefs.weather = el("div", "da-hud__weather");
    hudRefs.weather.hidden = true;
    hudRefs.phase = el("div", "da-hud__phase");
    hudRefs.objective = el("div", "da-hud__objective");
    hudRefs.hitTelemetry = el("div", "da-hud__hit");
    hudRefs.hitTelemetry.hidden = true;
    hudRefs.calls = { player: el("div", "da-call da-call--own"), rival: el("div", "da-call da-call--foe") };
    const clock = el("div", "da-hud__clock");
    clock.append(hudRefs.calls.player, hudRefs.timer, hudRefs.calls.rival);
    center.append(clock, hudRefs.suddenDeath, hudRefs.phase, hudRefs.objective);
    // STAGE_MECHANICS_20261215: the stage's rule stays named on the HUD for the whole fight.
    if (campaign?.mechanic && campaign.mechanicLabel) {
      hudRefs.mechanic = el("div", "da-hud__weather da-hud__mechanic");
      hudRefs.mechanic.append(el("b", "", campaign.mechanicLabel.name), el("span", "da-hud__mechanic-rule", lamp ? "" : campaign.mechanicLabel.rule));
      hudRefs.mechanic.dataset.mechanic = campaign.mechanic.id;
      if(!lamp) hudRefs.mechanic.title = campaign.mechanicLabel.rule;
      center.append(hudRefs.mechanic);
    }
    const right = el("div", "da-hud__right");
    hudRefs.score = el("div", "da-hud__score");
    hudRefs.level = el("div", "da-hud__level");
    hudRefs.xpFill = el("span", "da-bar__fill");
    const xp = el("div", "da-bar da-bar--xp"); xp.appendChild(hudRefs.xpFill);
    hudRefs.hypeFill = el("span", "da-bar__fill");
    const hype = el("div", "da-bar da-bar--hype"); hype.append(el("span", "da-bar__label", t("hud.hype")), hudRefs.hypeFill);
    // An online match never pauses: there the key opens the small menu with the way out, and looks like one.
    const online = typeof onlineMatch !== "undefined" && Boolean(onlineMatch);
    const pause = button("da-hud__pause", online ? "☰" : "Ⅱ", () => togglePause(), signal);
    pause.setAttribute("aria-label", t(online ? "online.menu" : "hud.pause"));
    hudRefs.touchControlMode = button("da-hud__mode", t(`relay.control.${sim?.getControlMode?.() ?? controlModePref}`).replace(/\s+[A-Z]$/, ""), () => { if (root.dataset.state === "PLAY") cycleControlMode(); }, signal);
    hudRefs.touchControlMode.title = t("relay.control.hint");
    hudRefs.touchControlMode.hidden = gameMode !== "RELAY";
    right.append(hudRefs.score, hudRefs.level, xp, hype, hudRefs.weather, hudRefs.hitTelemetry);
    hudRefs.combo = el("div", "da-hud__combo");
    hudRefs.combo.hidden = true;
    top.append(left, center, right, hudRefs.touchControlMode, pause, hudRefs.combo);
    // The rival's bar is a slim strip tucked under the top bar, never over the field (Owner 2026-11-02).
    hudRefs.boss = el("div", "da-boss");
    hudRefs.bossElement = el("span", "da-boss__element");
    hudRefs.bossName = el("span", "da-boss__name", gameMode === "TOURNAMENT" ? "" : cast.boss.name);
    hudRefs.bossFill = el("span", "da-bar__fill");
    hudRefs.bossGhost = el("span", "da-bar__ghost");
    hudRefs.bossFlash = el("span", "da-bar__flash");
    const bossBar = el("div", "da-bar da-bar--boss"); bossBar.append(hudRefs.bossGhost, hudRefs.bossFill, hudRefs.bossFlash);
    hudRefs.bossTeam = el("span", "da-boss__team");
    hudRefs.bossTeamRows = [0, 1, 2].map((index) => {
      const pip = el("span", "da-boss__pip");
      pip.append(el("span", "da-boss__pip-no", String(index + 1)), el("span", "da-boss__pip-hp"), el("span", "da-boss__pip-face"));
      return pip;
    });
    hudRefs.bossTeam.append(...hudRefs.bossTeamRows);
    hudRefs.bossShield = el("span", "da-boss__shield");
    hudRefs.powerNotice = el("span", "da-power-notice");
    hudRefs.powerNotice.hidden = true;
    hudRefs.powerNotice.setAttribute("role", "status");

    hudRefs.boss.append(hudRefs.bossElement, hudRefs.powerNotice, hudRefs.bossName, ...(overheadVitals && !bossStage ? [] : [bossBar]), hudRefs.bossTeam, hudRefs.bossShield);
    if (bossStage) {
      if (lamp && campaign.mechanic.rage) {
        const seal=hudRefs.seal=el('i','da-rage-seal');
        seal.setAttribute('aria-hidden','true');
        seal.style.cssText='position:absolute;right:0;top:0;height:100%;width:19%;background:#1d5596;border:2px ridge #8adfff;box-sizing:border-box;pointer-events:none';
        bossBar.append(seal);
      }
      const face = el('span','da-boss__face');
      setActionPortrait(face, campaign.mechanic.speciesId, { still: true, lazy: false, snug: true, crop: 2.1 });
      hudRefs.boss.prepend(face);
      for (const phase of campaign.mechanic.phases.slice(1)) {
        const mark = el('i','da-gate-mark');
        mark.style.left = (phase.hp*100)+'%';
        bossBar.append(mark);
      }
    }
    hudRefs.boss.hidden = true;
    const bottom = el("div", "da-hud__bottom");
    hudRefs.heatFill = el("span", "da-bar__fill");
    hudRefs.heat = el("div", "da-bar da-bar--heat"); hudRefs.heat.append(el("span", "da-bar__label", t("hud.heat")), hudRefs.heatFill);
    hudRefs.energyFill = el("span", "da-bar__fill");
    hudRefs.energy = el("div", "da-bar da-bar--energy"); hudRefs.energy.append(el("span", "da-bar__label", gameMode === "RELAY" ? "TP" : t("hud.energy")), hudRefs.energyFill);
    hudRefs.energyText = el("span", "da-bar__value"); hudRefs.energy.appendChild(hudRefs.energyText);
    const gauges = el("div", "da-gauges"); gauges.append(hudRefs.heat, hudRefs.energy);
    if (overheadVitals) hudRefs.energy.remove();
    else if (gameMode === 'RELAY') left.appendChild(hudRefs.energy);
    // Kit: three skills (energy + cooldown) and the ultimate (charge). The beam is the heat gauge.
    hudRefs.slots = [];
    const kit = el("div", "da-kit");
    // A burst fighter uses its form's relay role (Owner 2026-11-08, BURST_TRUE_FORM_20261108).
    const currentPartner = sim?.getState().player.formPartnerId ?? sim?.getState().player.partnerId ?? partnerId;
    root.dataset.element = partnerElement(currentPartner);
    const activeKit = gameMode === "RELAY" ? arenaKit(currentPartner, relayLoadouts[currentPartner], kitSizeUi()) : DATA_ARENA_KITS[currentPartner];
    const kitMoves = activeKit?.moves ?? [];
    kitMoves.forEach((id, slot) => {
      const node = button("da-slot", "", () => { if (root.dataset.state === "PLAY") { latch.cast = slot; latch.castAuto = holdAimMode() || !pointer.mouse; } }, signal);
      const cool = el("span", "da-slot__cool");
      const eff = el("span", "da-slot__eff");
      const rangeTag = el("span", "da-slot__range");
      node.append(el("span", "da-slot__key", padFamily ? padPrompt(["skill0", "skill1", "skill2", "skill3"][slot]) : slotKeyLabel(slot)), ...arenaMoveIcon(id), el("span", "da-slot__name", moveName(id)), eff, rangeTag, cool);
      node.title = `${moveName(id)} — ${moveEffect(id)}`;
      hudRefs.slots.push(node);
      kit.appendChild(node);
    });
    hudRefs.ult = button("da-slot da-slot--ult", "", () => { if (root.dataset.state === "PLAY") { latch.ult = true; latch.castAuto = holdAimMode() || !pointer.mouse; } }, signal);
    hudRefs.ult.append(el("span", "da-slot__key", padFamily ? padPrompt("ult") : "R"), ...arenaMoveIcon(activeKit?.ultimate), el("span", "da-slot__name", moveName(activeKit?.ultimate ?? "")), el("span", "da-slot__eff"), el("span", "da-slot__range"), el("span", "da-slot__charge"), el('span', 'da-slot__meta'));
    kit.appendChild(hudRefs.ult);
    // Touch keys show the move's icon where one exists (Owner 2026-11-30: 「招式有圖示，為什麼不直接用圖示」); the name stays
    // as the key's accessible label and shows only for a move with no icon yet (an icon that fails to load removes
    // itself and the name comes back).
    for (const [slot, node] of skillButtons.entries()) {
      const id = kitMoves[slot];
      node.firstChild.textContent = id ? moveName(id) : "";
      node.hidden = slot >= kitMoves.length;
      node.querySelector(".da-tbtn__icon")?.remove();
      node.classList.remove("has-icon");
      if (id) node.setAttribute("aria-label", moveName(id));
      const icon = gameMode === "RELAY" ? arenaMoveIcon(id)[0] : null;
      if (icon) {
        icon.className = "cm-move-icon da-tbtn__icon";
        icon.loading = "eager";
        icon.addEventListener("error", () => node.classList.remove("has-icon"), { once: true });
        node.classList.add("has-icon");
        node.insertBefore(icon, node.firstChild.nextSibling);
      }
    }
    root.dataset.kit = String(kitMoves.length);
    ultButton.firstChild.textContent = t(gameMode === 'RELAY' ? 'relay.touch.ult' : 'touch.ult');
    hudRefs.dash = button("da-chip da-chip--dash", t("hud.dash"), () => { if (root.dataset.state === "PLAY") latch.dash = true; }, signal);
    // Desktop 3v3: the attack is the bar's biggest key (art review 2026-11-30: the bar had no attack key). Held, it
    // attacks the nearest rival like the touch attack key; the left mouse button on the field still aims by hand.
    hudRefs.attack = button("da-chip da-chip--attack", "", () => {}, signal);
    hudRefs.attack.append(el("span", "da-attack__name", t("relay.touch.basic")), el("span", "da-attack__key", padFamily ? padPrompt("fire") : "LMB"));
    hudRefs.attack.hidden = gameMode !== "RELAY";
    hudRefs.attack.addEventListener("pointerdown", (event) => { if (event.button !== 0 || root.dataset.state !== "PLAY") return; event.preventDefault(); pointer.fire = true; pointer.mouse = false; firePointer = event.pointerId; }, { signal });
    for (const type of ["pointerup", "pointerleave", "pointercancel"]) hudRefs.attack.addEventListener(type, () => { pointer.fire = false; }, { signal });
    hudRefs.guard = button("da-chip da-chip--guard", t("relay.guard"), () => { if (root.dataset.state === "PLAY") latch.guard = true; }, signal);
    hudRefs.guard.hidden = gameMode !== "RELAY";
    hudRefs.tacticalArt = button("da-chip da-chip--tactical", "", () => { if (root.dataset.state === "PLAY") latch.tactical = true; }, signal);
    hudRefs.tacticalArt.hidden = true;
    hudRefs.controlMode = button("da-chip da-chip--mode", t(`relay.control.${sim?.getControlMode?.() ?? controlModePref}`), () => { if (root.dataset.state === "PLAY") cycleControlMode(); }, signal);
    hudRefs.controlMode.title = t("relay.control.hint");
    hudRefs.controlMode.hidden = gameMode !== "RELAY";
    hudRefs.statStages = el("div", "da-hud__stages");
    hudRefs.statStages.hidden = true;
    left.appendChild(hudRefs.statStages);
    hudRefs.surge = el("div", "da-chip da-chip--harbor", t("hud.surge"));
    hudRefs.ride = el("div", "da-chip da-chip--harbor", t("hud.ride"));
    hudRefs.switch = button('da-relay-switch', t('relay.switch'), () => { if (root.dataset.state === 'PLAY') latch.switchPartner = true; }, signal);
    hudRefs.burst = button('da-relay-burst', t('relay.burst.button'), () => {}, signal);
    bindOverLimitPress(hudRefs.burst, { holdMs: OVER_LIMIT_RULES.holdMs, doubleTapMs: OVER_LIMIT_RULES.doubleTapMs,
      ready: () => root.dataset.state === 'PLAY', onStandard: () => { latch.burst = true; }, onOverLimit: () => { latch.overLimit = true; } });
    hudRefs.overLimit = el('p', 'da-over-limit');
    hudRefs.overLimit.hidden = true;
    hudRefs.overLimit.setAttribute('role', 'status');
    hudRefs.team = el('div', 'da-relay-team');
    // Mini tags for seats 1, 2 and 3 (number, name, a health sliver) and the trio's
    // faction resonance as one small badge on the same row, inside the top bar.
    hudRefs.teamRows = [0, 1, 2].map((index) => {
      const tag = el('div', 'da-mini');
      tag.append(el('span', 'da-mini__no', String(index + 1)), el('span', 'da-mini__name'), el('span', 'da-mini__hp'), el('span', 'da-mini__state'));
      return tag;
    });
    hudRefs.team.append(...hudRefs.teamRows);
    const resonance = sim?.getState().relay?.resonance ?? [];
    if (resonance.length) { hudRefs.resonance = resonanceStrip(resonance, {hint: false}); hudRefs.resonance.classList.add('da-hud__resonance'); hudRefs.team.appendChild(hudRefs.resonance); }
    left.appendChild(hudRefs.team);
    bottom.append(hudRefs.switch, hudRefs.burst, hudRefs.controlMode, hudRefs.guard, hudRefs.tacticalArt, gauges, kit, hudRefs.dash, hudRefs.attack, hudRefs.surge, hudRefs.ride);
    hudRefs.banner = el("div", "da-banner");
    hudRefs.banner.hidden = true;
    // Track three: one tactical line under the rival strip (see tactical()).
    hudRefs.tactical = el("div", "da-tactical");
    hudRefs.tactical.setAttribute("aria-live", "polite");
    tacticalLast = null;
    hudRefs.vignette = el("div", "da-vignette");
    hud.append(hudRefs.vignette, top, hudRefs.boss, hudRefs.tactical, hudRefs.banner, bottom);
    if (hudRefs.overLimit) hud.append(hudRefs.overLimit);
    if (overheadVitals) {
      for (const [node, kind, label] of [
        [basicButton, 'attack', t('relay.touch.attack')], [guardTouchButton, 'guard', t('relay.guard')],
        [dashButton, 'dash', t('touch.dash')], [ultButton, 'power', t('relay.touch.ult')],
        [burstButton, 'burst', t('relay.touch.burst')], [pause, online ? 'menu' : 'pause', pause.getAttribute('aria-label')],
        [hudRefs.attack, 'attack', t('relay.touch.attack')], [hudRefs.burst, 'burst', t('relay.burst.button')],
        [moveHint, 'stick', t('relay.touch.move')], [hudRefs.ult, 'power', moveName(activeKit?.ultimate ?? '')]
      ]) relayControlGlyph(node, kind, label);
      hudRefs.attack.title += ' (LMB)';
      hudRefs.ult.title += ' (R)';
      for (const [slot, node] of hudRefs.slots.entries()) {
        node.setAttribute('aria-label', moveName(kitMoves[slot]));
        node.title += ' (' + SLOT_KEYS[slot] + ')';
        relayControlGlyph(node, 'skill', moveName(kitMoves[slot]));
      }
      for (const node of skillButtons) if (!node.hidden) relayControlGlyph(node, 'skill', node.getAttribute('aria-label'));
    }
    hudCache.clear();
  }
  const hudCache = new Map();
  let shownFighter = null;
  function put(key, node, apply, value) {
    if (hudCache.get(key) === value) return;
    hudCache.set(key, value);
    apply(node, value);
  }
  const width = (node, share) => { node.style.transform = `scaleX(${Math.max(0, Math.min(1, share)).toFixed(3)})`; };
  function bossStatus(node, value) {
    node.removeAttribute('aria-label');
    node.textContent = '';
    if (value === 'frozen') {
      node.setAttribute('aria-label', t('status.FREEZE'));
      withGameIcon(node, 'snow', 18);
    } else if (value === 'shield') {
      node.setAttribute('aria-label', t('objective.GUARDIAN.shield'));
      node.append(battleGlyph('skill_guard', 'cm-ui-icon'));
    } else node.textContent = value;
  }
  const text = (node, value) => { node.textContent = value; };
  // The rival bar drops at once, its ghost follows late, and a hit flashes it white.
  const bossWidth = (node, share) => {
    const previous = Number(node.dataset.share ?? 1);
    width(node, share); width(hudRefs.bossGhost, share); node.dataset.share = String(share);
    if (share < previous && !reducedMotion) hudRefs.bossFlash.animate?.([{ opacity: 0.85 }, { opacity: 0 }], { duration: 180, easing: "cubic-bezier(.2,.8,.2,1)" });
  };
  function updateHud() {
    if (bossStage) hudRefs.vignette.classList.toggle('is-hit',sim.getState().player.hitFlash>.09);
    const film = sim.getState().relay?.performance;
    const cues = film?.cues.filter(c => c.kind === "POWER" && film.elapsed < c.duration) ?? [];
    const stripKey = cues.map(c => c.actionId).join(",");
    if (performanceStrip.dataset.cues !== stripKey) {
      performanceStrip.dataset.cues = stripKey;
      performanceStrip.textContent = cues.map(c => t(c.side === "player" ? "relay.power.mine" : "relay.power.foe",
        { move: moveName(c.moveId) })).join("　／　");
      performanceStrip.hidden = !cues.length && !cutIn;
    }
    const snap = sim.getSnapshot();
    const changedHands = Boolean(snap.relay) && snap.relay.active !== shownFighter; // the keys show another fighter's waits now
    if (snap.relay) shownFighter = snap.relay.active;
    const p = snap.player, m = snap.mate;
    put("hp", hudRefs.hpFill, width, Math.round((p.hp / p.maxHp) * 200) / 200);
    put("hpGhost", hudRefs.hpGhost, width, Math.round((p.hp / p.maxHp) * 200) / 200);
    put("hpText", hudRefs.hpText, text, `${p.hp}/${p.maxHp}`);
    put("mate", hudRefs.mateFill, width, Math.round((m.hp / m.maxHp) * 100) / 100);
    put("mateDown", hudRefs.mateFill.parentElement, (node, v) => node.classList.toggle("is-down", v), m.state === "DOWNED");
    put("revives", hudRefs.revives, text, t("hud.revives", { count: p.revives }));
    const objective = snap.objective;
    // 3v3 trial: the hit count rides on the body and the chain count over the caster; the corner capsule was a third
    // number (and covered the AI button at 375 px), so it stays off (review 2026-11-30).
    const comboCount = snap.relay?.rules === "pb" ? 0 : snap.combo?.active && snap.combo.count >= 2 ? snap.combo.count : 0;
    put("combo", hudRefs.combo, (node, count) => {
      node.hidden = count < 2;
      if (count >= 2) {
        node.textContent = t("hud.combo", { count });
        node.dataset.tier = count >= 8 ? "max" : count >= 4 ? "high" : "mid";
      }
    }, comboCount);
    if (objective.id === 'RELAY') {
      // A gatekeeper has no time limit: its clock counts up from one second (Owner 2026-12-20).
      const untimed = objective.timeLeft === null, low = !untimed && objective.timeLeft <= 30;
      put('timer', hudRefs.timer, text, formatTime(untimed ? Math.floor(objective.elapsed) + 1 : objective.timeLeft));
      put('timerLow', hudRefs.timer, (node, v) => node.classList.toggle('is-low', v), low || snap.suddenDeath?.active);
      put('lowTimeVignette', hudRefs.vignette, (node, v) => node.classList.toggle('is-final30', v), low || snap.suddenDeath?.active);
      if (hudRefs.suddenDeath) {
        const sdActive = Boolean(snap.suddenDeath?.active);
        const sdMult = snap.suddenDeath?.multiplier ? snap.suddenDeath.multiplier.toFixed(1) : '1.0';
        put('suddenDeath', hudRefs.suddenDeath, (node, val) => {
          const [on, mult] = val.split('|');
          node.hidden = on !== '1';
          if (on === '1') node.textContent = t('relay.suddenDeathBanner', { mult });
        }, `${sdActive ? 1 : 0}|${sdMult}`);
      }
      if (hudRefs.weather) {
        const w = snap.weather;
        // A stage's own weather is held for the whole fight (STAGE_MECHANICS_20261215): no countdown to show.
        const wStr = w?.kind ? (w.remaining > 900 ? t(`weather.${w.kind}`) : `${t(`weather.${w.kind}`)} ${Math.ceil(w.remaining)}s`) : '';
        put('weatherPill', hudRefs.weather, (node, val) => {
          node.hidden = !val;
          node.dataset.weather = w?.kind ?? '';
          node.textContent = val;
          if (val) withGameIcon(node, { SUN: 'sun', RAIN: 'rain', SAND: 'sandstorm', HAIL: 'snow' }[w.kind], 18);
        }, wStr);
      }
      if (hudRefs.hitTelemetry) {
        const lh = snap.lastHit;
        const fresh = Boolean(lh && snap.time - lh.at < 1.8 && lh.amount > 0);
        const hitStr = fresh ? `${lh.target === 'rival' ? '▶' : '◀'} -${lh.amount}${lh.guarded ? ` · ${t('fct.blocked')}` : lh.hitstun ? ' · STUN' : ''}` : '';
        put('hitTelemetry', hudRefs.hitTelemetry, (node, val) => {
          node.hidden = !val;
          if (val) node.textContent = val;
        }, hitStr);
      }
      if (hudRefs.controlMode || hudRefs.touchControlMode) {
        const cm = snap.controlMode ?? controlModePref;
        if (hudRefs.controlMode) {
          put('controlMode', hudRefs.controlMode, (node, mode) => {
            const label = padText(t(`relay.control.${mode}`), 'auto');
            relayControlGlyph(node, mode, label);
            node.dataset.controlMode = mode;
          }, cm);
        }
        if (hudRefs.touchControlMode) {
          put('touchControlMode', hudRefs.touchControlMode, (node, mode) => {
            const label = t(`relay.control.${mode}`).replace(/\s+[A-Z]$/, "");
            relayControlGlyph(node, mode, label);
            node.dataset.controlMode = mode;
          }, cm);
        }
      }
      if (hudRefs.guard) {
        const g = p.guard ?? { active: false, cooldown: 0 };
        const gKey = g.active ? 'active' : g.cooldown > 0 ? `cd|${Math.ceil(g.cooldown * 10) / 10}` : 'ready';
        put('guardBtn', hudRefs.guard, (node, val) => {
          node.classList.toggle('is-active', val === 'active');
          node.classList.toggle('is-cooling', val.startsWith('cd|'));
          relayControlGlyph(node, 'guard', padText(t('relay.guard'), 'guard'), val.startsWith('cd|') ? Number(val.slice(3)).toFixed(1) : '');
        }, gKey);
        if (touchActive && guardTouchButton) {
          const gCool = p.guard.cooldown > 0 ? Math.min(1, Math.round((p.guard.cooldown / 3) * 40) / 40) : 0;
          put('tguardBtn', guardTouchButton, (node, val) => {
            const [st, cdStr, coolStr] = val.split('|');
            setCool(node, Number(coolStr));
            node.classList.toggle('is-active', st === 'active');
            setCooling(node, st === 'cd', changedHands);
            node.classList.toggle('is-ready', st === 'ready');
            const metaEl = node.querySelector('.da-tbtn__meta');
            if (metaEl) metaEl.textContent = st === 'cd' ? String(Math.ceil(Number(cdStr))) : '';
          }, `${p.guard.active ? 'active' : p.guard.cooldown > 0 ? 'cd' : 'ready'}|${p.guard.cooldown}|${gCool}`);
        }
      }
      if (hudRefs.tacticalArt && p.tactical) {
        const tac = p.tactical;
        const tName = t(`tactical.${tac.artId}`);
        const tShort = t(`tactical.short.${tac.artId}`);
        const tState = tac.counterActive || tac.flurryActive ? 'active' : tac.spent ? 'spent' : tac.cooldown > 0 ? 'cd' : tac.ready ? 'ready' : 'noenergy';
        put('tacticalBtn', hudRefs.tacticalArt, (node, val) => {
          const [artLabel, st, cdStr] = val.split('|');
          node.classList.toggle('is-active', st === 'active');
          node.classList.toggle('is-cooling', st === 'cd' || st === 'spent' || st === 'noenergy');
          node.classList.toggle('is-ready', st === 'ready');
          node.textContent = st === 'cd' ? `${artLabel} ${Number(cdStr).toFixed(0)}s` : st === 'spent' ? `${artLabel} ${t('btn.spent')}` : `${artLabel} F`;
          node.title = t(`tactical.${tac.artId}.desc`);
        }, `${tName}|${tState}|${tac.cooldown}`);
        if (touchActive && tacticalTouchButton) {
          const cdMax = Math.max(1, tac.cooldownMax ?? 10);
          const tCool = tac.spent ? 1 : tac.cooldown > 0 ? Math.min(1, Math.round((tac.cooldown / cdMax) * 40) / 40) : 0;
          const tMeta = tac.spent ? t('btn.spent') : tac.cooldown > 0 ? `${Math.ceil(tac.cooldown)}s` : `${tac.energy} TP`;
          put('ttacticalBtn', tacticalTouchButton, (node, val) => {
            const [shortLabel, st, metaStr, coolStr] = val.split('|');
            setCool(node, Number(coolStr));
            node.classList.toggle('is-active', st === 'active');
            node.classList.toggle('is-cooling', st === 'cd' || st === 'spent');
            node.classList.toggle('is-noenergy', st === 'noenergy');
            node.classList.toggle('is-ready', st === 'ready');
            if (node.firstChild) node.firstChild.textContent = shortLabel;
            const metaEl = node.querySelector('.da-tbtn__meta');
            if (metaEl) metaEl.textContent = metaStr;
          }, `${tShort}|${tState}|${tMeta}|${tCool}`);
        }
      }
      if (hudRefs.statStages && p.statStages) {
        const st = p.statStages;
        const parts = [];
        if (st.atk) parts.push(`${t("stat.atk")}${st.atk > 0 ? '+' : ''}${st.atk}`);
        if (st.def) parts.push(`${t("stat.def")}${st.def > 0 ? '+' : ''}${st.def}`);
        if (st.spd) parts.push(`${t("stat.spd")}${st.spd > 0 ? '+' : ''}${st.spd}`);
        const stageText = parts.join(' ');
        put('statStages', hudRefs.statStages, (node, val) => {
          node.hidden = !val;
          if (val) node.textContent = val;
        }, stageText);
      }
      put('phase', hudRefs.phase, text, t('mode.RELAY'));
      const rivalsAlive = snap.relay.rivalsAlive ?? (3 - snap.relay.enemyIndex);
      put('objective', hudRefs.objective, text, t('relay.remaining', { count: rivalsAlive }));
      snap.relay.team.forEach((member, index) => {
        if (!hudRefs.teamRows[index]) return;
        // Burst evolution: the form's name while burst; the gauge or a mark in the tag's own state slot.
        const name = member.burst?.phase === 'BURST' ? speciesName(member.burst.form) : cast.partners.find(p => p.partnerId === member.partnerId)?.name ?? '';
        // The 3v3's one team meter stands once, by the partner on the field.
        const meter = snap.relay.meter?.own, filling = meter != null && (!member.burst || ['CHARGING', 'READY', 'SPENT', 'WEAK'].includes(member.burst.phase));
        const phaseShown = !filling ? member.burst?.phase ?? '' : index !== snap.relay.active ? '' : meter >= 100 ? 'READY' : 'CHARGING';
        const state = phaseShown === 'CHARGING' ? `${filling ? meter : member.burst.gauge}%` : phaseShown === 'READY' ? t('relay.burst.ready')
          : phaseShown === 'BURST' ? t('relay.burst.mark') : '';
        const share = Math.round(Math.max(0, member.hp) / member.maxHp * 20) / 20;
        put(`team${index}`, hudRefs.teamRows[index], (node, value) => {
          const [active, hp, label, shown, phase] = value.split('|');
          node.classList.toggle('is-active', active === '1'); node.classList.toggle('is-down', Number(hp) <= 0);
          node.children[1].textContent = label; node.children[2].style.setProperty('--hp', hp); node.children[3].textContent = shown;
          if (phase === 'CHARGING') withGameIcon(node.children[3], 'lightning', 14);
          node.dataset.burst = phase; node.title = label;
        }, `${index === snap.relay.active ? 1 : 0}|${share}|${name}|${state}|${phaseShown}`);
      });
      if (Array.isArray(snap.relay.rivalTeam)) {
        snap.relay.rivalTeam.forEach((rm, idx) => {
          if (!hudRefs.bossTeamRows[idx]) return;
          const rShare = Math.round(Math.max(0, rm.hp) / Math.max(1, rm.maxHp) * 20) / 20;
          put(`bossTeam${idx}`, hudRefs.bossTeamRows[idx], (node, val) => {
            const [act, hpShare] = val.split('|');
            node.classList.toggle('is-active', act === '1');
            node.classList.toggle('is-down', Number(hpShare) <= 0);
            node.children[1].style.setProperty('--hp', hpShare);
          }, `${rm.active ? 1 : 0}|${rShare}`);
          if (!bossStage) put(`bossFace${idx}`, hudRefs.bossTeamRows[idx], (node, speciesId) => {
            if (speciesId) setActionPortrait(node.children[2], speciesId, { still: true, lazy: false, snug: true, centred: true, crop: 1.12 });
          }, rm.speciesId ?? '');
        });
      }
      // The stage's rule stands in full under the clock as the fight opens, then folds to its name.
      if (hudRefs.mechanic) put('mechanicOpen', hudRefs.mechanic, (node, open) => node.classList.toggle('is-open', open), snap.time < 7);
      put('tpFull', hudRefs.energy, (node, v) => node.classList.toggle('is-full', v), !snap.relay.meter && snap.kit.energy >= DATA_ARENA_RELAY.ultimateTp);
      // The burst call: the button fills with the gauge and glows while READY until pressed (Owner 2026-11-08).
      const own = snap.relay.burst;
      const burstState = !own || own.phase === 'SPENT' || own.phase === 'WEAK' ? 'none' : own.phase;
      const burstFill = own?.phase === 'CHARGING' ? Math.round(own.gauge / 5) * 5 / 100 : 1;
      for (const [key, node] of [['burstBtn', hudRefs.burst], ['tburst', burstButton]])
        put(key, node, (n, value) => { const [phase, fill] = value.split('|'); n.dataset.burst = phase; n.hidden = phase === 'none'; n.style.setProperty('--burst', fill);
          n.classList.toggle('is-ready', phase === 'READY'); }, `${burstState}|${burstFill}`);
      burstButton.hidden = !snap.kit.burstReady;
      if (burstShown !== snap.kit.burstReady) { burstShown = snap.kit.burstReady; burstShownAt = performance.now(); }
      hudRefs.burst.classList.toggle('da-unavailable', !snap.kit.burstReady);
      // The over-limit countdown, then the exhaustion it may end in.
      const overState = own?.phase === 'BURST' && own.overLimit ? 'over' : own?.phase === 'EXHAUSTED' ? 'exhausted' : 'none';
      const overLeft = overState === 'none' || !Number.isFinite(own.until) ? 0 : Math.max(0, Math.ceil(own.until - snap.time));
      put('overLimit', hudRefs.overLimit, (n, value) => { const [state, left] = value.split('|'); n.hidden = state === 'none'; n.dataset.state = state;
        n.textContent = state === 'none' ? '' : uiText(state === 'exhausted' ? 'BATTLE_EXHAUSTED' : 'BATTLE_OVER_LIMIT_LEFT', { name: '', seconds: Number(left) }); }, `${overState}|${overLeft}`);
      // A full meter is a burst or a special: the call does not say which.
      const rivalNear = snap.relay.meter ? snap.relay.meter.foe >= TEAM_METER.warn : Boolean(snap.relay.rivalBurst?.warn);
      if (rivalNear && !rivalBurstWarned) { rivalBurstWarned = true; audio?.fight?.rivalBurstNear(); fightSound({ type: 'ARENA_WARNING' }, () => audio?.play('warn')); tactical(t('relay.burst.rivalWarn'), { tone: 'warn', key: 'burst-warn' }); }
      if (!rivalNear) rivalBurstWarned = false;
      const choosing = snap.relay.choosing;
      const cooldown = choosing ? 0 : snap.relay.switchCooldown;
      // Trial: after a knock-out the bench keys glow until the automatic pick (prompt: RELAY_CHOOSE banner).
      const label = cooldown > 0 ? `${padText(t('relay.switch'), 'switchPartner')} ${Math.ceil(cooldown)}s` : padText(t('relay.switch'), 'switchPartner');
      put('switch', hudRefs.switch, (node,v) => relayControlGlyph(node, 'swap', v, cooldown > 0 ? String(Math.ceil(cooldown)) : ''), label);
      put('switchChoose', hudRefs.switch, (node, v) => node.classList.toggle('is-choose', v), Boolean(choosing));
      const reserves = snap.relay.team
        .map((member, index) => ({ member, index }))
        .filter((entry) => entry.index !== snap.relay.active);
      const activeRival = snap.rivals[0];
      const rivalElement = activeRival ? speciesTaxonomyForId(activeRival.speciesId)?.element ?? null : null;
      [switchButton, switchButton2].forEach((btn, btnIdx) => {
        const entry = reserves[btnIdx];
        if (!entry) {
          btn.hidden = true;
          return;
        }
        btn.hidden = false;
        const { member, index } = entry;
        const slotNo = index + 1;
        const pArt = partnerArt(member.partnerId)?.speciesId ?? '';
        const pName = member.burst?.phase === 'BURST' ? speciesName(member.burst.form) : (cast.partners.find(cp => cp.partnerId === member.partnerId)?.name ?? t('relay.touch.switch'));
        const elKey = partnerElement(member.partnerId);
        const memberTaxElement = speciesTaxonomyForId(member.speciesId)?.element ?? null;
        const hpShare = Math.round(Math.max(0, member.hp) / Math.max(1, member.maxHp) * 20) / 20;
        const down = member.hp <= 0;
        const counters = !down && Boolean(rivalElement && ((memberTaxElement && elementMultiplierPercent(memberTaxElement, rivalElement) > 100) || (elKey === 'nature' && rivalElement === 'WATER')));
        // Owner 2026-11-30 (portrait declutter): a bench key shows only what stops a switch - KO or the wait.
        // A burst waits on the bench: its seconds stand still there and are shown between two switches.
        const waiting = !down && member.burst?.phase === 'BURST' && member.burst.left != null ? Math.ceil(member.burst.left) : 0;
        // The number in the middle is always the wait; the burst's seconds have their own small mark.
        const metaText = down ? 'KO' : cooldown > 0 ? `${Math.ceil(cooldown)}s` : '';
        const coolShare = down ? 1 : Math.round(cooldown / DATA_ARENA_RELAY.switchCooldown * 40) / 40;
        put(`tswitch_${btnIdx}`, btn, (node, value) => {
          const [slotStr, nameStr, metaStr, hpStr, downStr, advStr, elStr, artUrl, chooseStr] = value.split('|');
          node.dataset.targetSlot = slotStr;
          node.classList.toggle('is-burst', waiting > 0);
          node.classList.toggle('is-perfect', snap.kit.perfectSwitch && !down);
          node.dataset.element = elStr;
          node.dataset.advantage = advStr;
          node.classList.toggle('is-down', downStr === '1');
          setCooling(node, cooldown > 0 || downStr === '1');
          node.classList.toggle('is-choose', chooseStr === '1' && downStr !== '1');
          node.firstChild.textContent = nameStr;
          node.setAttribute('aria-label', [t('relay.switch'), nameStr, metaStr, waiting > 0 ? `${t('relay.touch.burst')} ${waiting}s` : ''].filter(Boolean).join(' '));
          node.querySelector('.da-tbtn__meta').textContent = metaStr === 'KO' ? '×' : metaStr.replace(/s$/, '');
          node.querySelector('.da-tbtn__reserve')?.style.setProperty('--reserve-hp', hpStr);
          // The switch key's round avatar: the partner's own body (artUrl carries its species).
          const avatar = node.querySelector('.da-tbtn__avatar');
          if (avatar && artUrl) setActionPortrait(avatar, artUrl, { still: true, lazy: false, snug: true, centred: true, crop: 1.12 });
        }, `${slotNo}|${pName}|${metaText}|${hpShare}|${down ? 1 : 0}|${counters ? 1 : 0}|${elKey}|${pArt}|${choosing ? 1 : 0}|${waiting}|${snap.kit.perfectSwitch ? 1 : 0}`);
        put(`tswitchHeld_${btnIdx}`, btn.querySelector('.da-tbtn__held'), text, waiting > 0 ? String(waiting) : '');
        put(`tswitchCool_${btnIdx}`, btn, (node, value) => setCool(node, value), coolShare);
      });
    } else if (objective.id === "SURVIVAL") {
      // The storm countdown in the timer slot, the field in the objective slot, and a red edge outside the circle.
      put("timer", hudRefs.timer, text, objective.stormIn === null ? "—" : formatTime(objective.stormIn));
      put("timerLow", hudRefs.timer, (node, v) => node.classList.toggle("is-low", v), objective.closing || objective.outside);
      put("lowTimeVignette", hudRefs.vignette, (node, v) => node.classList.toggle("is-final30", v), objective.outside);
      put("phase", hudRefs.phase, text, objective.outside ? t("survival.outside") : objective.closing ? t("survival.closing") : t("survival.storm", { stage: objective.stage }));
      put("objective", hudRefs.objective, text, t("objective.SURVIVAL", { count: objective.left + 1 }));
    } else if (objective.id === "DUEL") {
      const final = objective.round === objective.rounds;
      put("timer", hudRefs.timer, text, formatTime(objective.timeLeft));
      put("timerLow", hudRefs.timer, (node, v) => node.classList.toggle("is-low", v), objective.status === "FIGHT" && objective.timeLeft <= 10);
      put("phase", hudRefs.phase, text, final ? t("bracket.final") : t("hud.round", objective));
      put("objective", hudRefs.objective, text, objective.rivalId ? `VS ${rivalName(objective.rivalId)}` : "");
    } else {
      put("timer", hudRefs.timer, text, formatTime(DATA_ARENA_TIMELINE.limit - snap.time));
      put("phase", hudRefs.phase, text, t(`phase.${snap.phase}`));
      const objectiveText = objective.done ? `${t(`objective.${objective.id}`, objective)} ✓`
        : objective.id === "GUARDIAN" && objective.shielded ? t("objective.GUARDIAN.shield") : t(`objective.${objective.id}`, objective);
      put("objective", hudRefs.objective, text, objectiveText);
    }
    put("score", hudRefs.score, text, snap.score.toLocaleString());
    put("level", hudRefs.level, text, t("hud.level", { level: snap.level }));
    put("xp", hudRefs.xpFill, width, Math.round((snap.xp / snap.xpToNext) * 100) / 100);
    put("hype", hudRefs.hypeFill, width, snap.cheer ? 1 : snap.hype / 100);
    put("cheer", hudRefs.hypeFill.parentElement, (node, v) => node.classList.toggle("is-cheer", v), snap.cheer);
    const heatShare = snap.laser.heat / snap.laser.heatCapacity;
    put("heat", hudRefs.heatFill, width, Math.round(heatShare * 100) / 100);
    put("overheat", hudRefs.heat, (node, v) => { node.classList.toggle("is-overheat", v); node.firstChild.textContent = t(v ? "hud.overheat" : "hud.heat"); }, snap.laser.overheated);
    const dashReady = p.dashCharges > 0;
    const pips = "●".repeat(p.dashCharges) + "○".repeat(Math.max(0, p.dashMax - p.dashCharges));
    put("dash", hudRefs.dash, (node, v) => { node.classList.toggle("is-cooling", v.startsWith("0")); if (gameMode === "RELAY") relayControlGlyph(node, "dash", t("hud.dash"), v.slice(2)); else node.textContent = `${t("hud.dash")}${padFamily ? ` ${padPrompt("dash")}` : ""} ${v.slice(2)}`; }, `${dashReady ? 1 : 0}|${pips}`);
    const surgeShare = m.state === "DOWNED" ? 1 : m.surgeCooldown / m.surgeMax;
    put("surge", hudRefs.surge, (node, v) => { node.classList.toggle("is-cooling", v > 0); node.style.setProperty("--cool", v.toFixed(2)); }, Math.round(surgeShare * 50) / 50);
    const riding = p.state === "RIDING" || p.state === "MOUNTING";
    const rideReady = riding || (m.state === "FOLLOW" && Math.hypot(p.x - m.x, p.y - m.y) <= DATA_ARENA_MATE.ride.reach);
    put("ride", hudRefs.ride, (node, v) => { node.textContent = t(v[0] === "1" ? "hud.dismount" : "hud.ride"); node.classList.toggle("is-cooling", v[2] === "0"); }, riding ? "1|1" : `0|${rideReady ? 1 : 0}`);
    if (touchActive) {
      put("tdash", dashButton, (node, v) => setCooling(node, !v, changedHands), dashReady);
      if (gameMode === 'RELAY') {
        // One dash reads like the guard: a sweep and its seconds. Dots only when there is more than one to count.
        const counted = p.dashMax > 1, wait = dashReady ? 0 : Math.max(0, p.dashRecharge);
        put('tdashCount', dashButton, (node, v) => node.classList.toggle('has-pips', v), counted);
        put('tdashCool', dashButton, (node, v) => setCool(node, v), Math.round(wait / Math.max(.1, p.dashWait) * 40) / 40);
        put('tdashPips', dashButton.querySelector('.da-tbtn__meta'), text, counted ? pips : wait > 0 ? String(Math.ceil(wait)) : '');
      }
      put("tsurge", surgeButton, (node, v) => { node.classList.toggle("is-cooling", v > 0); setCool(node, v.toFixed(2)); }, Math.round(surgeShare * 50) / 50);
      put("tride", rideButton, (node, v) => { node.firstChild.textContent = t(v[0] === "1" ? "hud.dismount" : "touch.ride"); node.classList.toggle("is-cooling", v[2] === "0"); }, riding ? "1|1" : `0|${rideReady ? 1 : 0}`);
    }
    const kit = snap.kit;
    put("tpText", hudRefs.energyText, text, `${kit.energy}/${kit.energyMax}`);
    put("energy", hudRefs.energyFill, width, Math.round((kit.energy / kit.energyMax) * 100) / 100);
    kit.moves.forEach((move, slot) => {
      const cool = move.cooldownMax > 0 ? Math.round((move.cooldown / move.cooldownMax) * 40) / 40 : 0;
      const mu = gameMode === 'RELAY' ? snap.relay?.matchups?.moves?.[slot] ?? null : null;
      const effCode = mu?.effectiveness ?? 'NEUTRAL';
      const inRange = mu ? mu.inRange : true;
      const hudState = snap.relay?.moveStates?.[slot] ?? "";
      // 3v3: while a combo is open, the one key that carries it on is lit (never two at once, and none once a move waits to go).
      const link = gameMode === 'RELAY' && snap.relay?.comboSlot === slot && !snap.relay.moveStates?.includes("QUEUED");
      const value = `${cool}|${move.ready ? 1 : 0}|${kit.energy >= move.energy ? 1 : 0}|${kit.casting === move.id ? 1 : 0}|${effCode}|${inRange ? 1 : 0}|${link && hudState !== "QUEUED" ? "LINK" : hudState}`;
      const apply = (node, v) => {
        const [c, ready, energy, casting, eff, rng, hs] = v.split("|");
        // Trial: a called move shows it is waiting to go; a target behind cover reads as blocked, not out of range.
        node.classList.toggle("is-queued", hs === "QUEUED");
        node.classList.toggle("is-link", hs === "LINK");
        if (hs === "LINK") node.setAttribute("aria-current", "true"); else node.removeAttribute("aria-current");
        node.classList.toggle("is-blocked", hs === "SIGHT" || hs === "SPENT");
        setCool(node, c);
        setCooling(node, Number(c) > 0, changedHands);
        node.classList.toggle("is-noenergy", energy === "0");
        node.classList.toggle("is-ready", ready === "1");
        node.classList.toggle("is-casting", casting === "1");
        node.classList.toggle("is-out-of-range", gameMode === "RELAY" && rng === "0");
        node.classList.toggle("is-inrange-ready", gameMode === "RELAY" && ready === "1" && rng === "1");
        const effEl = node.querySelector(".da-slot__eff");
        if (effEl) {
          effEl.dataset.eff = eff;
          effEl.textContent = eff === "SUPER" ? t("relay.eff.SUPER") : eff === "RESIST" ? t("relay.eff.RESIST") : "";
        }
        const rangeEl = node.querySelector(".da-slot__range");
        if (rangeEl) rangeEl.textContent = hs === "QUEUED" ? t("relay.state.QUEUED") : hs === "LINK" ? t("relay.combo") : hs === "SIGHT" ? t("relay.state.SIGHT") : hs === "SPENT" ? t("btn.spent")
          : gameMode === "RELAY" && rng === "0" ? t("relay.eff.OOR") : "";
        if (effEl && rangeEl && (rng === "0" || hs === "QUEUED" || hs === "LINK" || hs === "SIGHT" || hs === "SPENT")) effEl.textContent = ""; // one clean bottom badge (OOR beats matchup to prevent crowding)
      };
      if (hudRefs.slots[slot]) put(`slot${slot}`, hudRefs.slots[slot], apply, value);
      if (touchActive && skillButtons[slot]) put(`tslot${slot}`, skillButtons[slot], apply, value);
      // Touch discs: whole seconds while cooling, nothing when ready (TP shortage dims the disc instead of a number).
      if (gameMode === 'RELAY' && touchActive) put(`tslotMeta${slot}`, skillButtons[slot].querySelector('.da-tbtn__meta'), text, move.cooldown > 0 ? String(Math.ceil(move.cooldown)) : '');
    });
    const ultReady = gameMode === 'RELAY' ? kit.powerReady : kit.ult >= kit.ultMax;
    if (gameMode === 'RELAY') {
      ultButton.hidden = !ultReady;
      hudRefs.ult.classList.toggle('da-unavailable', !ultReady);
    }
    const ultMu = gameMode === 'RELAY' ? snap.relay?.matchups?.ultimate ?? null : null;
    const ultEff = ultMu?.effectiveness ?? 'NEUTRAL';
    const ultInRange = ultMu ? ultMu.inRange : true;
    const teamMeter = gameMode === 'RELAY' ? snap.relay.meter?.own ?? null : null; // shared with the burst; a zone boss's stage still asks TP
    const ultValue = `${gameMode === 'RELAY' ? teamMeter !== null ? Math.round(teamMeter / 5) / 20 : Math.min(1, kit.energy / DATA_ARENA_RELAY.ultimateTp) : Math.round((kit.ult / kit.ultMax) * 40) / 40}|${ultReady ? 1 : 0}|${ultEff}|${ultInRange ? 1 : 0}`;
    if (gameMode === 'RELAY') {
      put('ultMeta', hudRefs.ult.querySelector('.da-slot__meta'), text, kit.ultimateCooldown > 0 ? String(Math.ceil(kit.ultimateCooldown)) : teamMeter !== null ? `${teamMeter}%` : String(DATA_ARENA_RELAY.ultimateTp));
      put('ultCooling', hudRefs.ult, (node, v) => node.classList.toggle('is-cooling', v), kit.ultimateCooldown > 0);
      put('tultMeta', ultButton.querySelector('.da-tbtn__meta'), text, kit.ultimateCooldown > 0 ? String(Math.ceil(kit.ultimateCooldown)) : '');
      put('tultLabel', ultButton.firstChild, text, t('relay.touch.ult'));
      put('tultCooldown', ultButton, (node, value) => { setCool(node, value); node.classList.toggle('is-cooling', value > 0); }, Math.round(kit.ultimateCooldown / 12 * 50) / 50);
    }
    const applyUlt = (node, v) => {
      const [charge, ready, eff, rng] = v.split("|");
      node.style.setProperty("--charge", charge);
      node.classList.toggle("is-ready", ready === "1");
      node.classList.toggle("is-out-of-range", gameMode === "RELAY" && rng === "0");
      node.classList.toggle("is-inrange-ready", gameMode === "RELAY" && ready === "1" && rng === "1");
      const effEl = node.querySelector(".da-slot__eff");
      if (effEl) { effEl.dataset.eff = eff; effEl.textContent = eff === "SUPER" ? t("relay.eff.SUPER") : eff === "RESIST" ? t("relay.eff.RESIST") : ""; }
      const rangeEl = node.querySelector(".da-slot__range");
      if (rangeEl) rangeEl.textContent = gameMode === "RELAY" && rng === "0" ? t("relay.eff.OOR") : "";
      if (effEl && rangeEl && rng === "0") effEl.textContent = "";
    };
    put("ult", hudRefs.ult, applyUlt, ultValue);
    if (touchActive) put("tult", ultButton, applyUlt, ultValue);
    const boss = snap.boss;
    const rival = snap.rivals[0];
    if (rival) {
      put("bossShown", hudRefs.boss, (node, v) => { node.hidden = !v; }, true);
      // Burst evolution: a burst relay rival goes by its form's name.
      const rivalBurst = snap.relay?.rivalBurst;
      put("bossName", hudRefs.bossName, text, rivalBurst?.phase === 'BURST'
        ? speciesName(rivalBurst.form)
        : (bossStage ? bossDisplayName(rivalName(rival.id)) : rivalName(rival.id)));
      put("bossElement", hudRefs.bossElement, (node, speciesId) => {
        const element = speciesTaxonomyForId(speciesId)?.element ?? null;
        node.replaceChildren(...(element ? [taxonomyGlyph(`element.${element}`, 16)] : []));
        node.style.setProperty('--tax-color', element ? TAXONOMY_COLORS[`element.${element}`] ?? '#cbd5e1' : 'transparent');
      }, rival.speciesId ?? '');
      put("bossHp", hudRefs.bossFill, bossWidth, bossStage ? rival.hp / rival.maxHp : Math.round((rival.hp / rival.maxHp) * 200) / 200);
      const battle = snap.relay?.boss;
      if (battle) {
        if (hudRefs.seal) {
          const sealed=battle.reserve>0;
          hudRefs.seal.hidden=!sealed;
          hudRefs.seal.style.borderStyle=battle.action==='TRANSFORM'?'dashed':'ridge';
          hudRefs.bossFill.style.background=sealed?'':'#45c6ff';
          for (const mark of hudRefs.bossFill.parentNode.querySelectorAll('.da-gate-mark')) mark.hidden=!sealed;
        }
        put('bossAction',hudRefs.boss,(node,value)=>{node.dataset.action=value;},battle.action);
        put('bossPhase',hudRefs.boss,(node,value)=>{node.dataset.phase=value;},battle.phase);
        put('bossShield',hudRefs.bossShield,bossStatus,battle.action==='REST' ? '×'+battle.multiplier : ['Ⅰ','Ⅱ','Ⅲ'][battle.phase-1]);
      } else put("bossShield", hudRefs.bossShield, bossStatus, rival.rooted ? "frozen" : rival.slowed ? "≋" : rival.casting ? "!" : "");
    } else {
      put("bossShown", hudRefs.boss, (node, v) => { node.hidden = !v; }, Boolean(boss && boss.state !== "DOWN"));
      if (boss) {
        put("bossHp", hudRefs.bossFill, bossWidth, Math.round((boss.hp / boss.maxHp) * 200) / 200);
        put("bossShield", hudRefs.bossShield, bossStatus, boss.shielded ? "shield" : boss.enraged ? "!!" : "");
      }
    }
    put("lowHp", hudRefs.vignette, (node, v) => node.classList.toggle("is-low", v), p.hp / p.maxHp < 0.3 && p.state !== "DOWNED");
    root.dataset.playerState = p.state;
  }

  // ------------------------------------------------------------------ combat telemetry (Owner 2026-11-02)
  // Three tracks, and no boxed text over the field:
  //  1. beside a body: frameless outlined words and numbers drawn by the scene;
  //  2. on a skill button: a short flag, a shake and the TP bar flashing red;
  //  3. one tactical line under the rival strip: at most one at a time, a
  //     repeat within 1.8 s counts up (×2) instead of stacking a second line.
  const toastThrottle = new Map();
  function toast(message, { x = null, y = null, tone = "info", key = message, gap = 900, side = null } = {}) {
    const now = performance.now();
    if (now - (toastThrottle.get(key) ?? -1e9) < gap) return;
    toastThrottle.set(key, now);
    if (x !== null && scene?.floatText) scene.floatText(x, y, message, tone, 0, side);
    else tactical(message, { tone, key });
  }
  const TACTICAL_MERGE_MS = 1800;
  let tacticalLast = null, tacticalTimer = null;
  /** ARENA_PERSONALITY_20261201: name the stepping-in rival's temper, so the player can read how it will fight. */
  function rivalTemper() {
    const id = sim?.getSnapshot?.()?.relay?.rivalPersonality ?? null;
    if (id) tactical(t(`relay.temper.${id}`), { tone: 'warn', key: 'relay-temper', ms: 2600 });
  }
  function tactical(message, { tone = "warn", key = message, ms = 2200 } = {}) {
    const strip = hudRefs.tactical;
    if (!strip) return;
    const now = performance.now();
    clearTimeout(tacticalTimer);
    if (tacticalLast && tacticalLast.key === key && now - tacticalLast.at < TACTICAL_MERGE_MS && tacticalLast.node.isConnected) {
      tacticalLast.count++; tacticalLast.at = now;
      tacticalLast.node.querySelector(".da-tactical__count").textContent = t("tactical.count", { count: tacticalLast.count });
      if (!reducedMotion) tacticalLast.node.animate?.([{ transform: "scale(1)" }, { transform: "scale(1.14)" }, { transform: "scale(0.97)" }, { transform: "scale(1)" }],
        { duration: 260, easing: "cubic-bezier(.2,.8,.2,1)" });
    } else {
      // The previous line leaves upward at once; the new one slides in.
      for (const old of strip.querySelectorAll(".da-tactical__line:not(.is-leaving)")) {
        old.classList.add("is-leaving");
        const leave = reducedMotion ? null : old.animate?.([{ opacity: 0.6, transform: "translateY(-4px)" }, { opacity: 0, transform: "translateY(-16px)" }], { duration: 120, easing: "ease-in", fill: "forwards" });
        if (leave) leave.onfinish = () => old.remove(); else old.remove();
      }
      const line = el("div", "da-tactical__line");
      line.dataset.tone = tone;
      line.append(el("span", "da-tactical__mark"), el("span", "da-tactical__text", message), el("span", "da-tactical__count"));
      strip.appendChild(line);
      if (!reducedMotion) line.animate?.([{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "translateY(0)" }], { duration: 180, delay: 60, easing: "cubic-bezier(.2,.8,.2,1)", fill: "backwards" });
      measureControlsAt = 0;
      tacticalLast = { key, count: 1, at: now, node: line };
    }
    tacticalTimer = setTimeout(() => { for (const line of strip.querySelectorAll(".da-tactical__line")) line.remove(); tacticalLast = null; }, ms);
  }
  /** Track two: a flag on the skill's own button (desktop slot and touch disc), plus a shake when refused. */
  function buttonFlag(slot, message, { tone = "warn", shake = false } = {}) {
    const nodes = slot === "ult" ? [hudRefs.ult, ultButton] : slot === "switch" ? [hudRefs.switch, switchButton]
      : slot === "tactical" ? [hudRefs.tacticalArt, tacticalTouchButton] : slot === "guard" ? [hudRefs.guardBtn, guardTouchButton]
        : slot === "surge" ? [hudRefs.surge, surgeButton] : slot === "ride" ? [hudRefs.ride, rideButton] : [hudRefs.slots?.[slot], skillButtons[slot]];
    for (const node of nodes) {
      // Buttons clip their cooldown pie, so the flag sits on the button's positioned parent, just above it.
      const host = node?.offsetParent;
      if (!node?.isConnected || !host || node.offsetWidth === 0) continue;
      let flag = buttonFlags.get(node);
      if (!flag?.isConnected) { flag = el("span", "da-flag"); flag.setAttribute("aria-hidden", "true"); host.appendChild(flag); buttonFlags.set(node, flag); }
      flag.textContent = message; flag.dataset.tone = tone;
      flag.style.left = `${node.offsetLeft + node.offsetWidth / 2}px`;
      flag.style.top = `${node.offsetTop}px`;
      flag.classList.remove("is-showing"); void flag.offsetWidth; flag.classList.add("is-showing");
      node.classList.toggle("is-boost", tone === "good");
      node.classList.toggle("is-refused", tone !== "good");
      // Timers end the flag, so it still shows (statically) where low quality turns CSS animation off.
      clearTimeout(flagTimers.get(node));
      flagTimers.set(node, setTimeout(() => { node.classList.remove("is-boost", "is-refused"); flag.classList.remove("is-showing"); }, 900));
      if (shake && !reducedMotion) node.animate?.([{ translate: "0 0" }, { translate: "-4px 0" }, { translate: "4px 0" }, { translate: "-3px 0" }, { translate: "0 0" }],
        { duration: 180, easing: "ease-out" });
    }
  }
  const buttonFlags = new WeakMap(), flagTimers = new WeakMap();
  function flashTp() {
    const bar = hudRefs.energy;
    if (!bar) return;
    bar.classList.remove("is-short"); void bar.offsetWidth; bar.classList.add("is-short");
    clearTimeout(tpFlashTimer); tpFlashTimer = setTimeout(() => bar.classList.remove("is-short"), 360);
  }
  let tpFlashTimer = null;
  let bannerTimer = null;
  let rivalBurstWarned = false;
  function banner(message, tone = "warn", ms = 2600, { story = false } = {}) {
    const node = hudRefs.banner;
    node.textContent = message; node.dataset.tone = tone; node.hidden = false;
    if (story) node.dataset.story = "1"; else delete node.dataset.story;
    node.classList.remove("is-showing"); void node.offsetWidth; node.classList.add("is-showing");
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(() => { node.hidden = true; delete node.dataset.story; }, ms);
  }

  // ------------------------------------------------------------------ events -> DOM/audio/music
  let audioComboCount = 0, audioComboAt = 0, spikeAudioStep = 0;
  function panOf(x) {
    if (!Number.isFinite(x)) return 0;
    const width = sim?.map ? (sim.map.cols * sim.map.cell) : 1200;
    return Math.max(-0.42, Math.min(0.42, ((x / Math.max(1, width)) * 2 - 1) * 0.42));
  }
  function moveAudioSpec(moveId, team = "player") {
    const state = sim?.getState?.();
    const fallbackEl = team === "player"
      ? relayPartner(state?.player?.formPartnerId ?? state?.player?.partnerId)?.element
      : state?.rivals?.[0]?.element;
    const move = gameMode === "RELAY" ? relayMove(moveId) : DATA_ARENA_MOVES[moveId];
    const spec = moveId != null ? resolveMoveSpecV2(moveId, move) : null;
    return {
      archetype: spec?.v2Archetype ?? "VOLLEY_BARRAGE",
      element: spec?.paletteKey ?? fallbackEl ?? "neutral",
      moveId: moveId ?? null
    };
  }
  // One of the 326 PB moves with its own sounds: the engine's general effect voices would play over them.
  const ownSound = (moveId) => moveId != null && audio?.moves?.covers(moveId) === true;
  const ownSupport = () => audio?.moves?.supportNow() === true;
  // The 3v3 fight's own sound for an event of the rules. `older`: the engine's voice, for other modes and for a file that is not here yet.
  const fightSound = (event, older) => { if (audio?.fight?.answer(event, panOf(event.x), older) !== true) older(); };
  const voiceOf = (event) => ({ moveId: event.moveId, actionId: event.actionId, pan: panOf(event.x) });
  // The two on the field, [basic attack, element of its card]: a basic attack sounds after the one who throws it.
  const fieldBasics = (state = sim.getState()) => {
    const rival = state.rivals?.find((entry) => entry.active) ?? state.rivals?.[0], partner = relayPartner(state.player?.formPartnerId ?? state.player?.partnerId);
    const foe = RELAY_ROSTER.find((entry) => entry.speciesId === rival?.speciesId);
    // An online rival in its burst form throws the form's own basic attack.
    return [[RELAY_ACTION_PROFILES[partner?.id]?.basic, partner?.element10], [rival?.basic, foe?.element10], [RELAY_ACTION_PROFILES[foe?.id]?.basic, foe?.element10]];
  };
  // A beam strikes for as long as it burns and somebody stands in it: does another blow fit after this one?
  const beamLeft = (event) => {
    const contact = event.contact;
    if (!contact?.beam || contact.final === true) return null;
    const state = sim.getState(), beam = state.beams?.find((entry) => entry.actionId === contact.actionId);
    if (!beam) return null;
    return beam.duration - beam.t + (state.time - event.t) > beam.tickInterval ? "more" : "last";
  };
  // A 3v3 ultimate holds the field first; its wind-up sound ends on the release after that hold.
  const ultimateLead = (event) => {
    if (!event.performance) return 0;
    const hold = sim.getState().relay?.performance;
    return Math.max(0, (hold?.duration ?? 0) - (hold?.elapsed ?? 0)) + Math.max(0.18, event.windup ?? 0);
  };
  // The whole-field move: a gold ring closes on the guard key and reaches it the moment a guard will hold until the blow.
  // The first one of a fight also says what to do.
  let sweepTold=false, guardRing=null;
  function tellSweep() {
    sweepTold=true;
    const line=el('div','da-sweep-line',t('relay.bossSweep'));
    root.append(line);
    setTimeout(()=>line.remove(),3200);
  }
  function guardTiming(state) {
    const boss=state.relay?.boss, w=boss?.action==='WARN' ? boss.warning : null, p=state.player;
    const sweep=w?.shape==='ALL' && state.controlMode!=='AUTO';
    if(sweep && !lamp && !sweepTold) tellSweep();
    const key=touchActive ? guardTouchButton : hudRefs.guard;
    const due=sweep && key && boss.left>0 && boss.left<=1.5 && !(p.guardCooldown>0) && bossContains(w,p);
    if(!due) { if(guardRing) guardRing.hidden=true; return; }
    if(!guardRing?.isConnected) { guardRing=el('i','da-guard-ring'); guardRing.hidden=true; root.append(guardRing); }
    if(guardRing.hidden) {
      // Beside the key, not in it: the key is cut to its shield shape and would cut the ring too.
      const box=key.getBoundingClientRect(), own=root.getBoundingClientRect(), size=Math.max(box.width,box.height)+10;
      Object.assign(guardRing.style,{width:`${size}px`,height:`${size}px`,left:`${box.x+box.width/2-own.x-size/2}px`,top:`${box.y+box.height/2-own.y-size/2}px`});
      guardRing.hidden=false;
    }
    const k=Math.max(0,(boss.left-.45)/1.05);
    guardRing.classList.toggle('is-now',k===0);
    guardRing.style.transform=`scale(${(1+1.2*k).toFixed(3)})`;
    guardRing.style.opacity=String(1-.4*k);
  }
  const relayFilmed = () => gameMode === "RELAY" && relayTrial;
  const oath=bossStage && campaign.mechanic.field===oathField;
  let bossLandingPlayed=false, knocks=0, lastWick=0;
  // An illustrated page on the existing HUD. Load the two approved portraits
  // only for this encounter. The sim owns every cut, including pause and skip.
  let risePage;
  function drawRisePage(boss) {
    if(!risePage) {
      const sheet=el('div','da-rise');
      sheet.setAttribute('aria-hidden','true');
      const frame=el('div','da-rise__frame');
      const portrait=(index,part)=>{
        const art=databaseHeroPortrait(index);
        const img=el('img','da-rise__'+part);
        img.alt='';
        img.draggable=false;
        img.src=art.src;
        return img;
      };
      const old=portrait(222,'old'), next=portrait(230,'new');
      const slit=el('div','da-rise__slit');
      slit.append(portrait(230,'eye'));
      const burst=el('div','da-rise__burst');
      frame.append(old,burst,slit,next);
      sheet.append(frame);
      overlay.before(sheet);
      risePage={sheet,frame,old,next,slit,burst};
    }
    const {sheet,frame,old,next,slit,burst}=risePage;
    const t=boss.age;
    const hide=boss.action!=='TRANSFORM' || !!boss.skippedRise || t<LAMP_RISE.panel;
    if(sheet.hidden!==hide) sheet.hidden=hide;
    if(sheet.hidden) return;
    const ease=u=>1-(1-Math.max(0,Math.min(1,u)))**3;
    const enter=ease((t-LAMP_RISE.panel)/.2), leave=ease((t-LAMP_RISE.exit)/.24);
    const strike=t-LAMP_RISE.burst, pop=ease(strike/.14);
    sheet.style.opacity=String(enter*(1-leave));
    frame.style.transform=reducedMotion?'':`translateX(${-12*(1-enter)+9*leave}%)`;
    old.style.transform=reducedMotion?'scaleX(-1)':`translateX(${-12*pop}%) scaleX(-1)`;
    slit.style.opacity=String(ease((t-LAMP_RISE.panel-.12)/.2));
    const reveal=reducedMotion?ease(strike/.24):(boss.upright ? 1 : 0);
    next.style.opacity=String(reveal);
    burst.style.opacity=String(.48+.52*reveal);
    next.style.transform=reducedMotion?'':`scale(${.75+.32*pop-.07*ease((strike-.14)/.34)})`;
  }

  function drawRescue(boss) {
    const f=boss.rescue, u=rescueTime(boss);
    if(!rescuePanel) {
      const sheet=el('div','da-rescue'), bar=el('div','da-rescue__bar');
      const box=el('div','da-rescue__box'), who=el('strong',''), line=el('span','');
      box.setAttribute('role','status');
      box.append(who,line);
      sheet.append(bar,box);
      overlay.before(sheet);
      rescuePanel={sheet,bar,box,who,line};
    }
    const {bar,box,who,line}=rescuePanel;
    // Show, don't label (Owner 2026-12-21): the bar's sliver says the boss holds, the bounced hit and its sound say it is
    // blocked, the pulses and knocks on the partner say it is knocking. Only speech, the reply prompt and the close get a box.
    const key=u>=3.76?'SAFE':u>=2.75?'':u>=1.37?'OUT':u>=0?'FREE':
      f.tick>=390?'REPLY':f.tick>=335?'':f.tick>=213?'NAME':f.tick>=139?'LOCK':'';
    const id=key+f.knocks;
    if(box.dataset.beat===id) return;
    box.dataset.beat=id;
    const copy=name=>storyStageText('RESCUE_'+name,getLocale());
    const voice=key==='LOCK'||key==='NAME'?'LORD':key==='FREE'||key==='OUT'?'DRAGON':'';
    bar.hidden=u>=2.75;
    box.hidden=!key;
    box.dataset.voice=voice;
    who.textContent=voice?copy(voice):'';
    line.textContent=key==='REPLY'?storyStageText('NM_ST6_6_DEFEAT_15',getLocale())+'  '+f.knocks+'/2':key?copy(key):'';
  }

  function bossClock(state) {
    const boss=state.relay?.boss;
    if(!boss) return;
    if(lamp) lampAudioClock(audio,boss);
    const down=boss.action==='DOWN', time=boss.age/.60;
    const rising=boss.action==='TRANSFORM';
    if(lamp && campaign.mechanic.rage) drawRisePage(boss);
    if(boss.rescue && state.mode!=='ENDED') drawRescue(boss);
    for (const node of [hud,touch,performanceStrip]) node.style.visibility=down||rising||boss.rescue?'hidden':'';
    if(lamp) {
      field.style.background=down?'black':'';
      const canvas=field.querySelector('canvas');
      if(canvas) canvas.style.opacity=down?String(Math.max(0,1-(time<2.8?.15*Math.floor(Math.max(0,time-.32)/.51):.6+2*(time-2.8)))):'';
    }
    if(!down) return;
    const id=campaign.mechanic.id;
    if(!bossLandingPlayed && time>=({DUEL:.54,TIDE:1.12,FOOT:.74,SHIELD:.42,FARSIGHT:1.36,LAMP:.94})[id]) {
      bossLandingPlayed=true;
      audio?.cue?.(id);
    }
    if(lamp && time>=.83+.51*lastWick && lastWick<5) audio?.playLamp?.(++lastWick);
  }
  // Follow the actual tier's countdown, including the first beat of
  // multipart attacks. A stalled/paused warning cannot repeat the cue.
  let releasedWarning = null;
  function bossRelease() {
    const boss = sim.getState().relay?.boss, w = boss?.warning;
    if (!w || releasedWarning === w || (lamp && (boss.rage || w.shape === 'ALL'))) return;
    const left = w.parts ? w.parts[0].at - w.clock : boss.left;
    if (left > .16 || left <= 0) return;
    releasedWarning = w;
    audio?.playBossStroke?.({ shape:w.shape, move:boss.move, release:true });
  }
  function handleEvents(events) {
    if (qa && events.length) {
      qaRecentEvents.push(...events.map(event => ({ ...event, matchId })));
      if (qaRecentEvents.length > 128) qaRecentEvents.splice(0, qaRecentEvents.length - 128);
    }
    scene?.handleEvents(events);
    // Each zone emits its damage events immediately before its own ZONE_BURST.
    let meteorImpact = null;
    if (gameMode === "RELAY") audio?.moves?.primeField(sim.getState(), fieldBasics());
    audio?.moves?.setPace((root.dataset.state === "REPLAY" ? replaySpeed : spectatorMode ? spectatorSpeed : 1) * (sim.getState().relay?.clock?.now ?? 1));
    const relayAudio = gameMode === "RELAY" && events.length ? relayAudioFrame(events) : null;
    for (const event of events) {
      switch (event.type) {
        // A filmed send-in (public 3v3) chimes and booms on its own landing beat in the scene.
        case 'RELAY_SWITCH': dropCommands(); buildHud(); if (!relayFilmed() && sim.getState().relayRules !== 'pb') fightSound(event, () => audio?.play('capture')); toast(t('relay.switched'), { x: event.x, y: event.y - 70, tone: 'good', key: 'relay-switch' }); break;
        case 'RELAY_RECALL': fightSound(event, () => audio?.play('dash')); if (sim.getState().relay?.slow) audio?.fight?.play('slowin', { gain: .8 }); break;
        case 'RELAY_ARRIVE': case 'RELAY_LANDED': fightSound(event, () => audio?.play('capture')); break;
        case 'CHARGE_BREAK': fightSound(event, () => audio?.play('warn')); break;
        case 'RELAY_TAG_BURST': if (!relayFilmed()) fightSound(event, () => audio?.playMove({ archetype: 'SHOCKWAVE_RING', element: 'light' })); break;
        case 'GUARD_START': fightSound(event, () => audio?.playMove({ archetype: 'PROTECT_COUNTER', element: 'light' })); break;
        case 'GUARD_BLOCK': fightSound(event, () => audio?.playImpact({ guarded: true })); break;
        case 'GUARD_PARRY': fightSound(event, () => audio?.playImpact({ parry: true })); break;
        case 'GUARD_BROKEN': fightSound(event, () => audio?.playImpact({ guardBreak: true })); break;
        case 'STAT_BUFF': if (!ownSound(event.moveId)) audio?.playMove({ archetype: 'SELF_BUFF', element: 'light' }); break;
        case 'TACTICAL_HEAL': if (!ownSound(event.moveId)) audio?.playMove({ archetype: 'RECOVERY_SUPPORT', element: 'nature' }); break;
        case 'SUPPORT_HEAL': if (event.amount > 0 && !ownSound(event.moveId)) audio?.playMove({ archetype: 'RECOVERY_SUPPORT', element: 'nature' }); break;
        case 'TACTICAL_REFUSED':
          fightSound(event, () => audio?.play('refused'));
          buttonFlag('tactical', t(event.reason === 'ENERGY' ? 'btn.noTp' : event.reason === 'SPENT' ? 'btn.spent' : 'btn.cooling'), { shake: true });
          if (event.reason === 'ENERGY') flashTp();
          break;
        case 'ZONE_TRANSFORM':
          fightSound(event, () => audio?.play('combo'));
          tactical(t(`react.${event.kind}`), { tone: 'chain', key: `combo-${event.kind}` });
          break;
        case 'WALL_SHATTER': fightSound(event, () => audio?.play('shatter')); break;
        case 'WALL_REACT':
          fightSound(event, () => audio?.play(event.kind === 'CONDUCT' ? 'shockArc' : event.kind === 'WOOD_BURN' ? 'igniteBoom' : 'combo'));
          tactical(t(`react.${event.kind}`), { tone: 'chain', key: `wall-${event.kind}` });
          break;
        case 'SURFACE_REACT':
          fightSound(event, () => audio?.play(event.kind === 'POISON_IGNITE' || event.kind === 'WILDFIRE_IGNITE' ? 'igniteBoom'
            : event.kind === 'WATER_FREEZE' || event.kind === 'TOXIC_FROST' ? 'freezeSnap'
              : event.kind === 'WATER_ELECTRIFY' ? 'shockArc' : 'combo'));
          tactical(t(`react.${event.kind}`), { tone: 'chain', key: `surf-${event.kind}` });
          break;
        case 'STATUS_REACT':
          fightSound(event, () => audio?.play(event.kind === 'TOXIC_BLAST' ? 'igniteBoom'
            : event.kind === 'FLASH_FREEZE' || event.kind === 'SHATTER_CRIT' ? 'freezeSnap'
              : event.kind === 'ELECTRO_CHARGE' ? 'shockArc' : 'combo'));
          break;
        case 'PARALYZE_TWITCH': fightSound(event, () => audio?.play('paralyze')); break;
        case 'STATUS':
          // A burn or a slow that only lasts longer now was heard when it began.
          if (event.refresh && (event.status === 'BURN' || event.status === 'SLOW')) break;
          fightSound(event, () => {
            if (event.status === 'SLEEP') audio?.play('sleep');
            else if (event.status === 'POISON') audio?.play('poison');
            else if (event.status === 'PARALYZE') audio?.play('paralyze');
            else if (event.status === 'ROOT' || event.status === 'FREEZE') audio?.play('freezeSnap', { pan: panOf(event.x) });
            else if (event.status === 'BURN') audio?.play('burn', { pan: panOf(event.x) });
            else if (event.status === 'SLOW') audio?.play('slow', { pan: panOf(event.x) });
          });
          break;
        case 'COUNTER_UP': if (!ownSupport()) audio?.playMove({ archetype: 'PROTECT_COUNTER', element: 'metal' }); break;
        case 'COUNTER_RIPOSTE': fightSound(event, () => { audio?.playImpact({ amount: 34, clash: false }); audio?.playMove({ archetype: 'SHADOW_BACKSTAB', element: 'metal', phase: 'hit' }); }); break;
        case 'FLURRY_HIT': if (!ownSound(event.moveId)) audio?.playMove({ archetype: 'FLURRY_COMBO', element: moveAudioSpec(event.moveId, event.side).element, step: event.hitIndex ?? 0 }); break;
        case 'BACKSTAB_VANISH': audio?.playMove({ archetype: 'SHADOW_BACKSTAB', element: 'dark', phase: 'vanish' }); break;
        case 'BACKSTAB_HIT': audio?.playMove({ archetype: 'SHADOW_BACKSTAB', element: 'dark', phase: 'hit' }); break;
        case 'BURROW_START': if (!ownSound(event.moveId)) audio?.playMove({ archetype: 'BURROW_AMBUSH', element: moveAudioSpec(event.moveId, event.team).element, phase: 'start' }); break;
        case 'BURROW_ERUPT': if (!ownSound(event.moveId)) audio?.playMove({ archetype: 'BURROW_AMBUSH', element: moveAudioSpec(event.moveId, event.team).element, phase: 'erupt' }); break;
        case 'GROUND_SPIKE_ERUPT': if (!ownSound(event.moveId)) audio?.playMove({ archetype: 'GROUND_SPIKES', element: moveAudioSpec(event.moveId, event.team).element, step: spikeAudioStep++ }); break;
        case 'TEMP_PROP_SPAWN': audio?.playMove({ archetype: 'PROTECT_COUNTER', element: event.element ?? 'earth', phase: 'wall', material: event.material ?? 'STONE' }); break;
        case 'SHOCKWAVE_START':
        case 'LEAP_SLAM_HIT':
        case 'GRAB_SLAM_HIT': if (!ownSound(event.moveId)) audio?.playMove({ archetype: 'SHOCKWAVE_RING', element: moveAudioSpec(event.moveId, event.team).element }); break;
        case 'TK_LIFT': if (!ownSound(event.moveId)) audio?.playMove({ archetype: 'TELEKINESIS_SLAM', element: 'psychic', phase: 'lift' }); break;
        case 'TK_SLAM_HIT': if (!ownSound(event.moveId)) audio?.playMove({ archetype: 'TELEKINESIS_SLAM', element: 'psychic', phase: 'slam' }); break;
        case 'ZONE_PLACED': {
          if (ownSound(event.moveId)) break;
          const spec = moveAudioSpec(event.moveId, event.team);
          if (event.vortexLift) {
            const isCage = event.moveId === 'iceCage' || event.moveId === 'vineSnare';
            audio?.playMove({ archetype: isCage ? 'TELEKINESIS_SLAM' : 'VORTEX_PULL', element: spec.element, phase: isCage ? 'cage' : 'release' });
          } else {
            audio?.playMove({ archetype: 'METEOR_RAIN', element: spec.element, phase: 'drop',
              moveId: event.moveId === 'pb-060' ? event.moveId : null });
          }
          break;
        }
        case 'CLASH': fightSound(event, () => audio?.playImpact({ clash: true })); break;
        case 'REACTION':
          fightSound(event, () => audio?.play(event.kind === 'LEAF_BURN' ? 'ignite' : 'splash'));
          // The beaten stream runs dry: its own roar stops with it.
          if (event.kind === 'DUEL_END') for (const side of ['water', 'fire']) if (event.winner !== side) audio?.moves?.interrupt({ actionId: event[side] });
          break;
        case 'WEATHER_START': if (!ownSupport() && !audio?.moves?.spokeNow()) audio?.playMove({ archetype: 'VORTEX_PULL', element: event.kind === 'SUN' ? 'fire' : event.kind === 'RAIN' ? 'water' : event.kind === 'HAIL' ? 'ice' : 'earth' }); break;
        case 'DECOY_SPAWN': if (!ownSupport()) audio?.playMove({ archetype: 'TELEKINESIS_SLAM', element: 'light', phase: 'cage' }); break;
        case 'DECOY_BREAK': fightSound(event, () => audio?.playImpact({ guardBreak: true })); break;
        case 'SUDDEN_DEATH': fightSound(event, () => audio?.play('warn')); banner(t('relay.suddenDeathShort'), 'warn', 2000); break;
        // STAGE_MECHANICS_20261215: the stage's rule is named as the fight opens; a patch or thorn row that grows back is heard.
        case 'BOSS_BEAT':
          if(lamp && event.beat==='LOCK') {
            releaseInputs();
            replies=0;
            // settleBossTier flushes the canonical Journey save synchronously.
            // Keep its receipt for the card. A replay never earns a second one.
            if(['PLAY','PAUSE'].includes(root.dataset.state) && !spectatorEverUsed && !lockSettled) {
              // Settled once: the card is built inside a catch (main.js), so only a failed settle is tried again at the result.
              try { rescueWin=onCampaignResult?.(event.victory); lockSettled=true; }
              catch(error) { console.warn('Journey lock save unavailable',error); }
            }
          }
          if (lamp && event.beat==='BREAK') {
            releaseInputs();
            // Its first full hit lands on the comic panel's burst, wherever the creeping track had got to.
            if (campaign.mechanic.rageMusic) { rageCued=true; music?.setScene(campaign.mechanic.rageMusic,`arena:${matchId}`,'arena-rise',riseMusicFrom(campaign.mechanic)); }
          }
          // The true ending: the held music comes back on the same hit as the Lord is forced out.
          if (lamp && event.beat==='CHARGE' && campaign.mechanic.rageMusic) music?.setScene(campaign.mechanic.rageMusic,`arena:${matchId}`,'arena-rise',riseMusicFrom(campaign.mechanic,EXPEL_MUSIC_LEAD));
          // A skipped transformation still opens on the hit, half a second after the tap.
          if (lamp && event.beat==='SKIP' && event.part!=='late' && campaign.mechanic.rageMusic) music?.setScene(campaign.mechanic.rageMusic,`arena:${matchId}`,'arena-rise',riseMusicFrom(campaign.mechanic,.5));
          // The Lord's lines hold the music low until he is forced out; a pause lets go of the hold, so it is kept here.
          if (lamp && event.beat==='VOICE') voiceHeld=true;
          if (lamp && event.beat==='EXPEL') voiceHeld=false;
          if (lamp && event.beat==='READY') {
            LAMP_SEEN.rise=true;
            releaseInputs();
          }
          if (event.beat === 'PHASE' && bossStory?.phase) {
            const phaseBanner = formatBossStoryCue(bossStory.phase, false);
            if (phaseBanner) banner(phaseBanner, 'boss', 3200, { story: true });
          }
          if ((event.beat === 'REST' || event.beat === 'KNEEL') && bossStory?.rest) {
            const phaseNow = event.phase ?? 1;
            if (bossRestCuePhase !== phaseNow) {
              bossRestCuePhase = phaseNow;
              const restBanner = formatBossStoryCue(bossStory.rest, false);
              if (restBanner) banner(restBanner, 'good', 2800, { story: true });
            }
          }
          bossSound(audio, event, campaign?.mechanic?.field, panOf(event.x));
          break;
        case 'STAGE_MECHANIC':
          if (event.phase === 'START' && campaign?.mechanicLabel) {
            if (event.kind === 'PATCHES') audio?.playMove({ archetype: 'GROUND_SPIKES', element: event.id === 'MUD' ? 'earth' : 'nature' });
            else if (event.kind === 'ENTRY_HAZARD') audio?.playMove({ archetype: 'GROUND_SPIKES', element: 'nature', step: 1 });
            else if (event.kind === 'ZONE_PACE') audio?.playMove({ archetype: 'RECOVERY_SUPPORT', element: 'nature' });
            else if (event.kind === 'DAMAGE_RAMP') fightSound(event, () => audio?.play('warn'));
          } else if (event.phase === 'REGROW') audio?.playMove({ archetype: 'GROUND_SPIKES', element: event.patch === 'MUD_PATCH' ? 'earth' : 'nature', step: 2 });
          break;
        case 'RELAY_CHOOSE': fightSound(event, () => audio?.play('warn')); banner(t('relay.choose', { seconds: event.seconds ?? 3 }), 'warn', 2400); break;
        case 'TRAINER_CALLOUT': if (relayTrial && event.ultimate) break; tactical(t('relay.callout', { move: moveName(event.moveId) }), { tone: 'good', key: `callout-${event.moveId}`, ms: 1300 }); break;
        case 'RELAY_PERFECT_SWITCH': fightSound(event, () => audio?.play('perfect')); toast(t('relay.perfectSwitchShort'), { x: event.x, y: event.y - 84, tone: 'crit', key: 'perfect-switch', gap: 400, side: event.side === 'rival' ? 'rival' : 'player' }); break;
        case 'TRI_LINK_RUSH': fightSound(event, () => audio?.play('roar')); banner(t('relay.triLink'), 'good', 1800); break;
        case 'SUPER_CORE_WARNING': fightSound(event, () => audio?.play('warn')); tactical(t('arena.SUPER_CORE.warn'), { tone: 'warn', ms: 2400 }); break;
        case 'SUPER_CORE_ACTIVE': fightSound(event, () => audio?.play('level')); tactical(t('arena.SUPER_CORE.active'), { tone: 'good', ms: 2400 }); break;
        case 'RIVAL_KO': if(!lamp) fightSound(event, () => audio?.play('kill')); break;
        // The player's own partner falls: only the 3v3 set has a sound for it.
        case 'PLAYER_DOWN': fightSound(event, () => {}); break;
        case 'RELAY_INTRO': {
          if (bossStage) {
            bossLandingPlayed=skipBeat=sweepTold=rageCued=voiceHeld=lockSettled=false; lastWick=0; bossRestCuePhase=0;
            knocks=0;
            const older=()=>lamp||oath?null:audio?.play('slam');
            if(lamp) audio?.playLamp?.();
            if(!audio?.bossEnter?.(older)) older();
            break;
          }
          // 3v3 trial: name the rival's style (流派) for this match.
          // ...and the AI player who brings it (its name from the text dictionary, in the reader's language).
          const rs = sim?.getSnapshot?.()?.relay?.rivalStyle ?? null, style = rs?.id ?? null;
          // The AI player is just another player: its name only (its style stays inside its play).
          const who = onlineMatch ? onlineMatch.name : rs?.persona ? t(`relay.persona.given.${rs.persona.given}`) : null;
          banner(who ? t('relay.rivalIntro', { name: who }) : style ? t(`relay.style.${style}`) : t('relay.ready'), 'phase', 2200); rivalTemper(); break;
        }
        // 3v3 trial move chains: the count over the caster, numbers first.
        case 'CHAIN': toast(t('fct.chain', { count: event.count }), { x: event.x, y: event.y - 96, tone: event.side === 'player' ? 'crit' : 'warn', key: `chain-${event.side}`, gap: 120, side: event.side });
          fightSound(event, () => audio?.playImpact?.({ amount: 18 + 6 * (event.count ?? 2), effectiveness: 'super', element: null, pan: 0 })); break;
        case 'RELAY_RIVAL': fightSound(event, () => audio?.play('warn')); tactical(t('relay.rival'), { tone: 'warn', key: 'relay-rival' }); rivalTemper(); break;
        // A rival swapping mid-fight names the incoming temper too (ARENA_PERSONALITY_20261201).
        case 'RELAY_RIVAL_SWITCH': rivalTemper(); break;
        // Awakening raising (2026-11-02): a full gauge waits for the player's call.
        case 'BURST_READY': if (event.side === 'player') { fightSound(event, () => audio?.play('pickup')); tactical(t('relay.burst.readyCall'), { tone: 'good', key: 'burst-ready' }); } break;
        // Burst evolution (2026-11-02): the call-out names the form.
        case 'BURST': fightSound(event, () => audio?.play(event.side === 'player' ? 'pickup' : 'warn')); if (event.side === 'player' && gameMode === 'RELAY') { dropCommands(); buildHud(); }
          if (!sim.getState().relay?.performance) banner(t(`relay.burst.${event.side}`, { name: speciesName(event.form) }), event.side === 'player' ? 'good' : 'warn', 1600); break;
        // The form's kit leaves with it.
        case 'BURST_END': if (event.side === 'player' && gameMode === 'RELAY') { dropCommands(); buildHud(); } break;
        // Stage three arena zones and cover (2026-10-28).
        case 'ARENA_WARNING': fightSound(event, () => audio?.play('warn')); if (sim.grid.map.basaltPilot) break; tactical(t(`arena.${event.kind}.warn`), { tone: 'warn', ms: 2400 }); break;
        case 'ARENA_ACTIVE': if (sim.grid.map.basaltPilot) break; tactical(t(`arena.${event.kind}.active`), { tone: 'good' }); break;
        case 'ARENA_CLAIM':
          fightSound(event, () => audio?.play('pickup'));
          // A cooldown cut belongs on the buttons it shortens, not beside the partner.
          if (event.kind === 'ECHO' && event.team === 0) { for (const slot of [0, 1, 2]) buttonFlag(slot, t('fct.cooldown', { amount: event.amount }), { tone: 'good' }); break; }
          toast(t(`arena.${event.kind}.claim`, { amount: event.amount }), { x: event.x, y: event.y - 60, tone: event.team === 0 ? 'good' : 'warn', key: `arena-claim-${event.team}` }); break;
        case 'EFFECTIVE': toast(t(`fct.${event.mult > 1 ? 'effective' : 'resisted'}.${event.target}`), { x: event.x, y: event.y - 64,
          tone: event.mult > 1 ? 'crit' : 'info', key: `effective-${event.target}-${event.mult > 1}`, gap: 700 }); break;
        case 'ARENA_PRESSURE': if (sim.grid.map.basaltPilot) break; tactical(t('arena.VENT.pressure'), { tone: 'warn', key: 'arena-pressure' }); break;
        case 'PROP_DESTROYED': if (gameMode === 'RELAY' && !sim.grid.map.basaltPilot) tactical(t('arena.coverBroken'), { tone: 'warn', key: 'cover-broken' }); break;
        case 'RELAY_END':
          if(bossStage && event.winner==='player') {
            audio?.cue?.('ENDING');
          }
          releaseInputs(); break;
        case "LASER_HIT": audio?.play("hit"); break;
        case "ENEMY_KILLED": audio?.play("kill"); break;
        case "PLAYER_HIT":
          if (bossStage && event.source==='BOSS_AREA' && !event.guarded && event.amount>0) {
            const boss = sim.getState().relay.boss;
            audio?.playBossStroke?.({ shape:boss.impact?.shape, move:boss.move, pan:panOf(event.x) });
            break;
          }
          if (gameMode === "RELAY") {
            const moveId = event.contact?.moveId ?? null;
            const spec = moveId ? moveAudioSpec(moveId, "rival") : null;
            meteorImpact = playRelayImpact(audio, event, { amount: event.amount ?? 16, guarded: Boolean(event.guarded),
              moveId, archetype: spec?.archetype, element: spec?.element ?? null, pan: panOf(event.x), effectiveness: relayAudio?.modifiers.get(event), beam: beamLeft(event), owner: relayAudio?.owners.get(event) }) ?? meteorImpact;
          }
          else audio?.play("hurt");
          if (!bossStage) flashVignette();
          break;
        case "DASH": fightSound(event, () => audio?.play("dash")); break;
        case "PERFECT_DODGE": fightSound(event, () => audio?.play("perfect")); if (!bossStage) toast(t("fct.perfect"), { x: event.x, y: event.y - 64, tone: "dodge", key: "perfect", gap: 600 }); break;
        case "ELEMENT_CHAIN": tactical(t(`toast.chain.${event.kind}`), { tone: "chain", key: `chain-${event.kind}` }); break;
        case "FIRE_IGNITE": if (event.source !== "SPREAD") fightSound(event, () => audio?.play("ignite")); break;
        case "FIRE_OUT": fightSound(event, () => audio?.play("splash")); break;
        case "ICE_FORM": if (event.source === "POD") audio?.play("burst"); break;
        case "ICE_CRACK_WARN": {
          fightSound(event, () => audio?.play("crack"));
          const state = sim.getState();
          if (Math.hypot(state.player.x - event.x, state.player.y - event.y) < 260) tactical(t("toast.iceWarn"), { tone: "warn", key: "ice" });
          break;
        }
        case "FELL_IN_WATER": fightSound(event, () => audio?.play("splash")); toast(t("toast.fall"), { x: event.x, y: event.y - 60, tone: "warn", key: "fall", gap: 1500 }); break;
        case "RECOVERED": audio?.play("ui"); break;
        case "SURGE": audio?.play("surge"); break;
        case "SURGE_REFUSED": if (event.reason === "COOLDOWN") buttonFlag("surge", t("btn.cooling"), { shake: true }); break;
        case "RIDE_REFUSED": buttonFlag("ride", t("btn.far"), { shake: true }); break;
        case "MOUNTED": audio?.play("ui"); break;
        case "DISMOUNT": if (event.mode === "THROWN") { const p = sim.getState().player; toast(t("toast.thrown"), { x: p.x, y: p.y - 70, tone: "warn" }); } break;
        case "POD_BURST": audio?.play("burst"); break;
        case "SHARD_BLOCK": audio?.play("block"); break;
        case "OVERHEAT": audio?.play("overheat"); toast(t("toast.overheat"), { x: sim.getState().player.x, y: sim.getState().player.y - 70, tone: "warn", key: "overheat", gap: 1500 }); break;
        case "MATE_DOWN": tactical(t("toast.mateDown"), { tone: "warn", key: "mate-down" }); break;
        case "MATE_REVIVED": if (event.rescued) { audio?.play("capture"); toast(t("toast.rescue"), { x: event.x, y: event.y - 60, tone: "good" }); } break;
        case "CORE_OUT": audio?.play("capture"); toast(t("toast.core"), { x: event.x, y: event.y - 40, tone: "good" }); break;
        case "BEACON_CAPTURED": audio?.play("capture"); toast(t("toast.beacon"), { x: event.x, y: event.y - 40, tone: "good" }); break;
        case "BEACON_PROGRESS": audio?.play("pickup"); break;
        case "BOSS_SHIELD_DOWN": tactical(t("toast.shieldDown"), { tone: "good" }); break;
        case "LEVEL_UP": audio?.play("level"); break;
        case "PICKUP": fightSound(event, () => audio?.play("pickup")); break;
        case "ENERGY_ORB_PICKUP": fightSound(event, () => audio?.play("pickup")); break;
        case "CHEER": fightSound(event, () => audio?.play("cheer")); tactical(t("hud.cheer"), { tone: "good", key: "cheer" }); break;
        case "CROWD": if (event.source !== "BOSS_DOWN") fightSound(event, () => audio?.play("cheer")); break;
        case "PHASE_WARNING":
          if (gameMode === "TOURNAMENT") break;
          audio?.play("warn");
          tactical(t(`warn.${event.id}`, { name: cast.boss.name }), { tone: "warn", ms: Math.max(2000, event.inSeconds * 1000) });
          break;
        case "PHASE":
          if (event.id !== "WARMUP") tactical(t(`phase.${event.id}`), { tone: event.id === "GUARDIAN" ? "boss" : "phase" });
          if (event.id === "GUARDIAN") music?.setScene(selectDataArenaMusic(gameMode === "RELAY" ? "TOURNAMENT" : gameMode), `arena:${matchId}`);
          break;
        case "BRIDGE_LIFTED": tactical(t("toast.bridge"), { tone: "warn", key: "bridge" }); break;
        case "BOSS_SPAWN": audio?.play("roar"); break;
        case "SURVIVAL_ENCOUNTER": audio?.play("warn"); tactical(t("survival.encounter", { n: event.tamer + 1 }), { tone: "boss", key: "survival-encounter" }); break;
        case "SURVIVAL_OUT":
          if (event.by === "PLAYER") { audio?.play("capture"); banner(t("survival.out.PLAYER", { n: event.tamer + 1 }), "good", 1600); }
          else tactical(t(`survival.out.${event.by}`, { n: event.tamer + 1, left: event.left + 1 }), { tone: "phase", key: `survival-out-${event.tamer}` });
          break;
        case "STORM_CLOSE": if (event.stage > 0) { audio?.play("warn"); tactical(t("survival.closing"), { tone: "warn", key: "storm" }); } break;
        case "STORM_HIT": tactical(t("survival.outside"), { tone: "warn", key: "storm-hit", ms: 900 }); break;
        case "SURVIVAL_WIN": audio?.play("burst"); banner(t("survival.win"), "good", 2000); break;
        case "BOSS_ENRAGE": audio?.play("roar"); tactical(t("toast.bossEnrage"), { tone: "boss" }); break;
        case "SLAM": fightSound(event, () => audio?.play("slam")); break;
        case "WALL_SLAM": fightSound(event, () => audio?.play("slam")); toast(t(event.target === "rival" ? "fct.wallSlamRival" : "fct.wallSlam"), { x: event.x, y: event.y - 60, tone: event.target === "rival" ? "crit" : "warn", key: `slam-${event.target}`, gap: 800 }); break;
        case "BOSS_DOWN": audio?.play("burst"); break;
        case "PLAYER_RESPAWN": tactical(t("toast.respawn"), { tone: "good" }); break;
        case "ROUND_INTRO": {
          const final = event.round === event.rounds - 1;
          if(!lamp && !oath) fightSound(event, () => audio?.play("warn"));
          banner(t(final ? "round.final" : "round.intro", { round: event.round + 1, name: rivalName(event.rivalId) }), final ? "boss" : "phase", DATA_ARENA_TOURNAMENT.introSeconds * 1000 - 300);
          music?.setScene(selectDataArenaMusic(gameMode === "RELAY" ? "TOURNAMENT" : gameMode, campaign?.mechanic), `arena:${matchId}`);
          break;
        }
        case "ROUND_START": if(!lamp && !oath) fightSound(event, () => audio?.play("roar")); if (!bossStage) banner(t("round.fight"), "good", 900); break;
        case "ROUND_WON": audio?.play("capture"); banner(t(event.reason === "TIME" ? "round.wonTime" : "round.won"), "good", 2000); break;
        case "ROUND_LOST": audio?.play("slam"); banner(t(event.reason === "TIME" ? "round.lostTime" : "round.lost"), "boss", 2000); break;
        case "CAST_REFUSED": {
          if (event.reason !== "BUSY") fightSound(event, () => audio?.play("refused"));
          const slot = Number.isInteger(event.slot) ? event.slot : "ult";
          if (event.reason === "ENERGY") { buttonFlag(slot, t("btn.noTp"), { shake: true }); flashTp(); }
          else if (event.reason === "COOLDOWN") buttonFlag(slot, t("btn.cooling"), { shake: true });
          else if (event.reason === "SPENT") buttonFlag(slot, t("btn.spent"), { shake: true });
          else if (event.reason === "NO_EFFECT") buttonFlag(slot, t("fct.noEffect"), { shake: true });
          else if (event.reason === "ULT_NOT_READY") { const tp = gameMode === "RELAY" && !sim?.getState().relay?.meters; buttonFlag("ult", t(tp ? "btn.noTp" : "btn.charging"), { shake: true }); if (tp) flashTp(); }
          break;
        }
        case "ULT_READY": fightSound(event, () => audio?.play("level")); buttonFlag("ult", t("btn.ready"), { tone: "good" }); break;
        case "CAST":
          if (gameMode === "RELAY" && event.moveId) {
            if (audio?.moves?.cast({ ...voiceOf(event), windup: event.windup, element: RELAY_BASIC_IDS.has(event.moveId) ? fieldBasics()[event.team === "player" ? 0 : 1][1] : null })) break;
            const spec = moveAudioSpec(event.moveId, event.team);
            audio?.playWindup?.({ ...spec, duration: event.windup ?? 0.2, pan: panOf(event.x) });
          }
          break;
        case "CAST_RELEASE":
          if (gameMode === "RELAY" && event.moveId) {
            if (audio?.moves?.release(voiceOf(event))) break;
            const spec = moveAudioSpec(event.moveId, event.team);
            // ZONE_PLACED already plays the falling cue before the first meteor lands.
            if (event.moveId !== 'pb-060') audio?.playMove({ ...spec, phase: "release", ultimate: Boolean(event.ultimate), pan: panOf(event.x) });
          } else if (event.team === "player") {
            audio?.play(event.moveType === "LUNGE" ? "dash" : "burst", { pan: panOf(event.x) });
          }
          break;
        case "CAST_INTERRUPTED": audio?.moves?.interrupt(event); break;
        case "BEAM_END": if (event.reason !== "DONE") audio?.moves?.interrupt(event); break;
        case "ULT_CAST": {
          const spec = moveAudioSpec(event.moveId, event.team);
          const p = panOf(event.x);
          fightSound(event, () => audio?.play("ultimate", { pan: p }));
          if (gameMode === "RELAY" && audio?.moves?.cast({ ...voiceOf(event), windup: ultimateLead(event) })) { /* its own wind-up */ }
          else if (event.performance) audio?.playWindup?.({ ...spec, duration: event.windup, pan: p });
          else audio?.playMove({ ...spec, phase: "release", ultimate: true, pan: p });
          // Owner 2026-12-25: a 3v3 power move stops the fight under the regular battle's banner, on both sides.
          if (event.performance && cutIn) { ultCutIn(event); break; }
          if (gameMode === "RELAY" && relayTrial) {
            if (sim.getState().relay?.performance) break;
            const label = hudRefs.powerNotice;
            if (label) {
              label.textContent = t(event.team === "player" ? "relay.power.mine" : "relay.power.foe", { move: moveName(event.moveId) });
              label.hidden = false;
              label.dataset.until = String(performance.now() + 950);
            }
          } else ultCutIn(event);
          break;
        }
        case "NOVA":
        case "ZONE_BURST":
          if (gameMode === "RELAY" && event.moveId) {
            // A blow that met a body already sounded: this burst is the same blow.
            if (audio?.moves?.blow({ ...voiceOf(event), at: event.t })) break;
            if (meteorHasImpact(event, meteorImpact)) break;
            const spec = moveAudioSpec(event.moveId, event.team);
            audio?.playMove({ archetype: event.type === "ZONE_BURST" ? "METEOR_RAIN" : spec.archetype, element: spec.element, moveId: spec.moveId, phase: "burst", pan: panOf(event.x) });
          } else audio?.play("burst", { pan: panOf(event.x) });
          break;
        case "CANCEL": if (event.rule === "BARRIER_BLOCKS_SHOT") { fightSound({ ...event, type: "GUARD_BLOCK" }, () => audio?.playImpact({ guarded: true, pan: panOf(event.x) })); toast(t("fct.blocked"), { x: event.x, y: event.y - 40, tone: "good", key: "blocked", gap: 1200 }); } break;
        case "RIVAL_HIT": {
          if(bossStage) {
            const strike = () => playMoveBlow(audio, event, { pan: panOf(event.x), beam: beamLeft(event), owner: relayAudio?.owners.get(event) }) || audio?.playBossStroke?.({ move:event.contact?.moveId ?? 'partner', pan:panOf(event.x) });
            if(lamp) {
              if(!event.dark) strike();
              else playMoveBlow(audio, event, { guarded: true, owner: relayAudio?.owners.get(event) });
              break;
            }
            if(oath) {
              const {player,relay}=sim.getState();
              if(!shieldFront(relay.boss,event,player)) {
                strike();
                audio?.play('crack');
              } else playMoveBlow(audio, event, { guarded: true, owner: relayAudio?.owners.get(event) });
              break;
            }
            const exposed=sim.getState().relay.boss.action==='REST';
            // The armour answers instead of the blow; the move still counts it.
            if (!exposed) playMoveBlow(audio, event, { guarded: true, beam: beamLeft(event), owner: relayAudio?.owners.get(event) });
            if(exposed) audio?.play('crack');
            if (exposed) strike();
            else audio?.playImpact({amount:6,guarded:true,pan:panOf(event.x)});
            break;
          }
          const nowT = sim?.getState?.()?.time ?? 0;
          audioComboCount = nowT - audioComboAt <= 1.85 ? audioComboCount + 1 : 1;
          audioComboAt = nowT;
          const mId = event.contact?.moveId ?? null;
          const spec = mId ? moveAudioSpec(mId, "player") : null;
          meteorImpact = playRelayImpact(audio, event, { amount: event.amount ?? 14, guarded: Boolean(event.guarded),
            combo: audioComboCount, archetype: spec?.archetype, effectiveness: relayAudio?.modifiers.get(event), beam: beamLeft(event), owner: relayAudio?.owners.get(event), element: spec?.element ?? null, moveId: mId, pan: panOf(event.x) }) ?? meteorImpact;
          break;
        }
        case "SKILL_HIT": {
          if (event.contact && relayAudio?.contacts.has(event.contact) || ownSound(event.moveId)) break;
          const spec = event.moveId ? moveAudioSpec(event.moveId, "player") : null;
          audio?.playImpact({ amount: event.amount ?? 12, archetype: spec?.archetype, element: spec?.element ?? null, moveId: event.moveId ?? null, pan: panOf(event.x) });
          break;
        }
        case "RIVAL_DODGE": toast(t("fct.dodge"), { x: event.x, y: event.y - 64, tone: "dodge", key: "rival-dodge", gap: 450 }); break;
        case "OFFER": if (root.dataset.state !== "REPLAY") showLevelUp(event.options); break; // a replay picks what was picked
        case "RESULT": cutIn?.clear(); if (root.dataset.state === "REPLAY") { replayPaused = true; if (replayPauseBtn) replayPauseBtn.textContent = t("replay.play"); } else if (onlineMatch) showOnlineResult(); else showResult(); break;
        default: break;
      }
    }
  }
  // The banner is gone 0.4 s before the fight goes on; two moves at one moment share the hold.
  function bannerLength(film) {
    if (!film) return undefined;
    // An evolution on the same step holds longer than the move itself: the banner keeps to the move.
    const powers = film.cues.filter(c => c.kind === "POWER"), speed = root.dataset.state === "REPLAY" ? replaySpeed : spectatorMode ? spectatorSpeed : 1;
    if (!powers.length) return undefined;
    // A partner's own special already plays in the second half of the hold: its banner makes room for it.
    const until = powers.some(c => c.show) ? 1.05 : powers[0].duration - 0.4;
    return Math.round(Math.max(0.5, until - film.elapsed) * 1000 / powers.length / speed);
  }
  function ultCutIn(event) {
    if (!cutIn || !sim) return;
    const state = sim.getState();
    const mine = event.team === "player";
    // Rival casters are matched by id, else by position; the cast names them
    // by their definition id.
    const rival = mine ? null : state.rivals.find((r) => r.id === event.casterId) ?? state.rivals.filter((r) => r.hp > 0)
      .sort((a, b) => Math.hypot(a.x - event.x, a.y - event.y) - Math.hypot(b.x - event.x, b.y - event.y))[0];
    const activeBurstForm = mine ? state.relay?.team?.[state.relay.active]?.burst : state.relay?.rivalBurst;
    const speciesId = activeBurstForm?.phase === "BURST" && activeBurstForm.form
      ? `species-${String(activeBurstForm.form).padStart(3, "0")}`
      : (mine ? state.player.speciesId : rival?.speciesId);
    const focus = scene?.worldToScreen(event.x, event.y - 30);
    const element = speciesTaxonomyForId(speciesId)?.element ?? (mine ? partnerElement(state.player.partnerId) : null);
    const casterName = activeBurstForm?.phase === "BURST" && activeBurstForm.form
      ? speciesName(activeBurstForm.form)
      : (mine ? cast.partners.find((p) => p.speciesId === speciesId)?.name ?? "" : rivalName(rival?.definitionId ?? rival?.id));
    cutIn.play({ team: mine ? "ally" : "enemy", species: speciesId, moveName: moveName(event.moveId), moveIcon: /^relay/.test(String(event.moveId)) ? null : moveIconSrc(specialRecord(event.moveId) ?? event.moveId),
      casterName, palette: element ?? (mine ? "light" : "dark"), focus, ...(event.performance ? { length: bannerLength(state.relay?.performance) } : {}) });
  }
  let vignetteTimer = null;
  function flashVignette() {
    hudRefs.vignette?.classList.add("is-hit");
    clearTimeout(vignetteTimer);
    vignetteTimer = setTimeout(() => hudRefs.vignette?.classList.remove("is-hit"), 180);
  }

  // ------------------------------------------------------------------ loop
  const frameCost = [];
  let frameFault = null;
  let replayRecorder = null, lastReplay = null, replayPlayer = null, replaySpeed = 1, replayPaused = false, replayBar = null, replayProgressFill = null, replayPauseBtn = null, replayConfig = null;
  let spectatorMode = false, spectatorSpeed = 1, spectatorBar = null, spectatorEverUsed = false;
  function clearReplayUi() {
    replayBar?.remove(); replayBar = null; replayProgressFill = null; replayPauseBtn = null;
  }
  function clearSpectatorUi() {
    spectatorBar?.remove(); spectatorBar = null;
    delete root.dataset.spectator;
  }
  function mountSpectatorBar() {
    clearSpectatorUi();
    if (!spectatorMode) return;
    root.dataset.spectator = "1";
    spectatorBar = el("div", "da-spectator-bar");
    const tag = el("span", "da-spectator-bar__tag", t("spectator.badge"));
    const speedBtns = [1, 1.5, 2].map((spd) => {
      const b = button("da-chip-btn da-spectator-bar__spd", `${spd}×`, () => {
        spectatorSpeed = spd;
        for (const sb of speedBtns) sb.classList.toggle("is-active", Number(sb.dataset.spd) === spectatorSpeed);
      }, signal);
      b.dataset.spd = String(spd);
      b.classList.toggle("is-active", spd === spectatorSpeed);
      return b;
    });
    const takeoverBtn = button("da-chip-btn da-spectator-bar__takeover", t("spectator.takeover"), () => {
      spectatorMode = false;
      spectatorSpeed = 1;
      clearSpectatorUi();
      scene?.setSpectator?.(false);
      controlModePref = "MANUAL";
      sim?.setControlMode?.("MANUAL");
      tactical(t("spectator.takeoverCall"), { tone: "good", key: "spectator-takeover", ms: 2000 });
    }, signal);
    const exitBtn = button("da-chip-btn da-spectator-bar__exit", t("spectator.exit"), () => {
      spectatorMode = false;
      spectatorSpeed = 1;
      spectatorEverUsed = false;
      clearSpectatorUi();
      void releaseMatch({ keepCast: true, keepEffects: true, keepAudio: true });
      showSelect();
    }, signal);
    spectatorBar.append(tag, ...speedBtns, takeoverBtn, exitBtn);
    root.appendChild(spectatorBar);
  }
  function startReplay(replay) {
    if (!replay?.config || !stage) return;
    clearReplayUi();
    spectatorMode = false;
    clearSpectatorUi();
    replayPlayer = createRelayReplayPlayer(replay);
    replaySpeed = 1;
    replayPaused = false;
    cutIn?.clear();
    sim = createDataArenaSimulation(replay.config);
    scene?.dispose(); scene = null;
    mountScene();
    releaseInputs();
    buildHud();
    hideOverlay();
    root.dataset.state = "REPLAY";
    accumulator = 0;
    // Floating replay control bar
    replayBar = el("div", "da-replay-bar");
    const tag = el("span", "da-replay-bar__tag", t("replay.label"));
    replayPauseBtn = button("da-chip-btn", t("replay.pause"), () => {
      replayPaused = !replayPaused;
      replayPauseBtn.textContent = t(replayPaused ? "replay.play" : "replay.pause");
    }, signal);
    const speedBtns = [0.5, 1, 2].map((spd) => {
      const b = button("da-chip-btn da-replay-bar__spd", `${spd}×`, () => {
        replaySpeed = spd;
        for (const sb of speedBtns) sb.classList.toggle("is-active", Number(sb.dataset.spd) === replaySpeed);
      }, signal);
      b.dataset.spd = String(spd);
      b.classList.toggle("is-active", spd === 1);
      return b;
    });
    const track = el("div", "da-replay-bar__track");
    replayProgressFill = el("span", "da-replay-bar__fill");
    track.appendChild(replayProgressFill);
    const exitBtn = button("da-chip-btn da-replay-bar__exit", t("replay.exit"), () => {
      replayPlayer = null;
      replayPaused = false;
      cutIn?.clear();
      clearReplayUi();
      showResult(true);
    }, signal);
    replayBar.append(tag, replayPauseBtn, ...speedBtns, track, exitBtn);
    root.appendChild(replayBar);
    handleEvents(sim.drainEvents());
  }
  // The ticker is the product's shared one: an exception thrown from a listener
  // would stop its loop for everything. Contain it, report it once, keep going.
  function frame(ticker) {
    try { frameBody(ticker); }
    catch (error) {
      if (!frameFault) { frameFault = error; console.error("DATA_ARENA_FRAME_FAULT", error); }
    }
  }
  function frameBody(ticker) {
    if (!sim || !scene || endingDirector) return;
    // Review stage (loopback QA): the clock only moves through __dataArenaQA.review.step().
    if (reviewFrozen) return;
    // A pad's Menu button also resumes (the input is not built while paused).
    if (paused && root.dataset.state === "PAUSE" && gamepad.poll().pause) togglePause(false);
    const started = performance.now();
    if (hudRefs.powerNotice && !hudRefs.powerNotice.hidden && started >= Number(hudRefs.powerNotice.dataset.until)) hudRefs.powerNotice.hidden = true;
    const dtMs = Math.min(ticker.deltaMS, 250);
    const netSync = onlineMatch?.sync ?? null;
    if (netSync) netSync.tick();
    const netWait = netSync?.waitingFor() ?? null;
    paintOnlineWait(netWait);
    if (netWait) { // both fights stand still until the other player is heard again
      accumulator = 0;
      if (!onlineNotice.hidden) Object.assign(latch, NO_COMMAND); // keys tapped at the notice are not kept for later
    }
    else if (root.dataset.state === "PLAY" && !paused && !document.hidden) {
      const timeScale = scene.getTimeScale?.() ?? 1;
      const speedMult = spectatorMode ? spectatorSpeed : 1;
      // Two devices must run at one speed: the slow-motion beats are for the solo fight.
      accumulator += netSync ? dtMs : dtMs * timeScale * speedMult;
      const maxSteps = Math.max(DATA_ARENA_MAX_STEPS_PER_FRAME, Math.ceil(DATA_ARENA_MAX_STEPS_PER_FRAME * speedMult));
      let steps = 0;
      while (accumulator >= STEP_MS && steps < maxSteps) {
        const filmBefore = sim.getState().relay?.performance;
        const inp = buildInput();
        if (bossStage && bossInterlude()) {
          // A pad's dash press skips like a key or a tap (the first transformation still plays whole).
          if (inp.dash && !padDashWas) skipInterlude();
          padDashWas=Boolean(inp.dash);
          if(sim.getState().relay.boss.rescue) {
            inp.fire=replies>0;
            if(inp.fire) replies--;
          }
          inp.dash=skipBeat;
          skipBeat=false;
        } else padDashWas=Boolean(inp.dash);   // only a fresh press inside the interlude skips it
        replayRecorder?.record(inp, sim.getControlMode());
        netSync?.before();
        sim.step(inp);
        netSync?.after();
        if (lamp && !rageCued && campaign.mechanic.rageMusic) {
          // Hard and above: the upright form's track creeps in over the last stretch of the first bar.
          const st=sim.getState(), rival=st.rivals?.[0];
          if (st.relay?.boss?.reserve>0 && rival && rival.hp<=rival.maxHp*RAGE_MUSIC_AT) {
            rageCued=true;
            music?.setScene(campaign.mechanic.rageMusic,`arena:${matchId}`,'arena-rage');
          }
        }
        accumulator -= STEP_MS;
        steps++;
        if (filmBefore !== sim.getState().relay?.performance) { accumulator = 0; break; }
        if (paused) { accumulator = 0; break; } // a pad's Menu paused inside this frame: no further steps
        if (sim.getState().mode === "LEVEL_UP" || sim.getState().mode === "ENDED") { accumulator = 0; break; }
      }
      if (steps >= maxSteps) accumulator = 0; // drop time instead of spiralling
    } else if (root.dataset.state === "REPLAY" && replayPlayer && !replayPaused && !document.hidden) {
      accumulator += dtMs * replaySpeed;
      let steps = 0;
      const maxSteps = Math.max(DATA_ARENA_MAX_STEPS_PER_FRAME, Math.ceil(DATA_ARENA_MAX_STEPS_PER_FRAME * replaySpeed));
      while (accumulator >= STEP_MS && steps < maxSteps) {
        if (sim.getState().mode === "ENDED" || !replayPlayer.step(sim)) {
          replayPaused = true;
          if (replayPauseBtn) replayPauseBtn.textContent = t("replay.play");
          accumulator = 0;
          break;
        }
        accumulator -= STEP_MS;
        steps++;
      }
      if (replayProgressFill) replayProgressFill.style.transform = `scaleX(${replayPlayer.getProgress().ratio.toFixed(3)})`;
    } else accumulator = 0;
    const events = sim.drainEvents();
    if (bossStage) bossRelease();
    if (bossStage) bossClock(sim.getState());
    if (events.length) handleEvents(events);
    const state = sim.getState();
    audio?.setLaser(state.laser.firing && root.dataset.state === "PLAY" && !paused, state.laser.heat / sim.stats.heatCapacity);
    scene.setAimGuide?.(touchActive && root.dataset.state === "PLAY" ? aimGuide() : null);
    measureKeys();
    if (bossStage) {
      const boss=state.relay?.boss;
      if(oath && state.tournament?.status==='INTRO' && state.time>=knockTimes[knocks]) {
        knocks++;
        if(!audio?.bossBeat?.({beat:'BLOCK'})) audio?.play('block');
      }
      guardTiming(state);
    }
    cutIn?.hold(paused || replayPaused);
    // The menu of an online fight does not stop it: the strip runs on, unseen under the menu.
    if (cutIn) cutIn.element.style.visibility = overlay.hidden ? "" : "hidden";
    scene.render(dtMs, paused || replayPaused || document.hidden);
    revealFightersUnderHud();
    if (root.dataset.state !== "SELECT") updateHud();
    frameCost.push(performance.now() - started);
    if (frameCost.length > 240) frameCost.shift();
  }

  // ------------------------------------------------------------------ assets
  let pendingRivalDraft = null;
  async function loadCast(selectedPartnerId, owner) {
    owner.signal.throwIfAborted();
    const partner = cast.partners.find((p) => p.partnerId === selectedPartnerId);
    // A relay fighter's burst form (and each rival's) is drawn mid-match, so its art loads up front.
    const relayTeam = gameMode === 'RELAY' ? relayTeamIds(selectedPartnerId, relayReserveId, relayThirdId) : [];
    // 3v3 trial: the rival team is drafted here, before loading, so its art loads with the rest; the match gets the
    // same draft (makeConfig, relayRivalDraftResult).
    // Every match meets a different opponent (Owner 2026-11-30: 「每一局進去都可以有不一樣的對手」): a draft whose name or
    // three fighters match the previous match's is drawn again (up to six tries).
    const draftMemory = typeof RIVAL_DRAFT_MEMORY !== 'undefined' ? RIVAL_DRAFT_MEMORY : { recent: [] };
    const teamKey = (d) => d?.rivals?.map((r) => r.speciesId).join(',') ?? '';
    const seen = (d) => draftMemory.recent.some((p) => p.persona?.given === d.persona?.given || teamKey(p) === teamKey(d));
    let nextDraft = null;
    const netTeam = typeof onlineMatch !== 'undefined' ? onlineMatch?.team ?? null : null;
    if (gameMode === 'RELAY' && typeof relayTrial !== 'undefined' && relayTrial && !campaign && !netTeam) {
      const base = (seed ?? Date.now()) >>> 0;
      for (let attempt = 0; attempt < 12; attempt++) {
        nextDraft = draftRivalTeam({ random: createArenaRandom(((base * 2654435761) + 97 + attempt * 7919) >>> 0),
          difficulty: arenaAiDifficulty(), playerTeam: relayTeam.map((id) => relayPartner(id)) });
        if (!seen(nextDraft)) break;
      }
      if (nextDraft) draftMemory.recent = [nextDraft, ...draftMemory.recent].slice(0, 4);
    }
    pendingRivalDraft = nextDraft;
    const draftCast = netTeam ? netTeam.ids.map((id) => cast.partners.find((p) => p.partnerId === id)).filter(Boolean) : pendingRivalDraft ? pendingRivalDraft.rivals.map((r) => cast.partners.find((p) => p.speciesId === r.speciesId)).filter(Boolean) : null;
    const rivalCast = campaignCast ? campaignCast.filter(Boolean) : draftCast ?? cast.rivals.slice(0, 3);
    const rivalForms = netTeam ? netTeam.bursts.flatMap(burst => [burst?.via, burst?.form]).filter(Number.isInteger).map(form => cast.partners.find(m => m.speciesId === `species-${String(form).padStart(3, '0')}`) ?? null) : gameMode === 'RELAY' ? rivalCast.map(r => { const form = burstFormsFor(Number(String(r.speciesId).split('-').at(-1))).find(f => f.tier === 1)?.form;
      return form === undefined ? null : cast.partners.find(m => m.speciesId === `species-${String(form).padStart(3, '0')}`) ?? null; }) : [];
    const candidates = (gameMode === 'RELAY' ? [...cast.partners.filter(p => relayTeam.includes(p.partnerId)), ...relayTeam.flatMap(relayBurstMembers), ...rivalCast, ...rivalForms, lamp && campaign.mechanic.rage && cast.partners.find(p=>p.speciesId==='species-230')] : gameMode === "TOURNAMENT" ? [partner, ...cast.rivals] : [partner, cast.mate, cast.boss]).filter((member) => member?.art);
    // A relay partner or burst form can also be a rival. Deduplicate before
    // starting parallel loads so one species always has one owning bundle.
    const wanted = [...new Map(candidates.map(member => [member.speciesId, member])).values()];
    bundleScope ??= createPixiAssetScope(stage.PIXI, href, { signal });
    let failed = false;
    // Release a partner no longer on the field.
    for (const [speciesId, bundle] of bundles) {
      if (!wanted.some((member) => member.speciesId === speciesId)) {
        bundles.delete(speciesId);
        await owner.wait(releaseArenaResource(bundle));
        owner.signal.throwIfAborted();
      }
    }
    await Promise.all(wanted.filter((member) => !bundles.has(member.speciesId)).map(async (member) => {
      try {
        const bundle = await owner.own(loadDataArenaCharacter({PIXI:bundleScope,art:member.art,signal:owner.signal}));
        owner.signal.throwIfAborted();
        bundles.set(member.speciesId, bundle);
        owner.transfer(bundle);
      } catch (error) {
        owner.signal.throwIfAborted();
        failed = true;
        if (!signal.aborted) console.warn("DATA_ARENA_ART_FALLBACK", member.speciesId, error?.message);
      }
    }));
    return !failed;
  }

  function mountScene() {
    scene?.dispose();
    // Grade aura: the grade of the owned partner behind a roster id (a Dex-only or rental entry has none).
    const partnerGradeOf = id => { const instanceId = entryOf(gameMode, id)?.instanceId ?? entryOf('RELAY', id)?.instanceId ?? null;
      try { return instanceId && typeof gradeOf === 'function' ? gradeOf(instanceId) ?? null : null; } catch { return null; } };
    scene = mountDataArenaScene({ stage, sim, cast, bundles, quality, reducedMotion, shake, partnerId, environment, interactionArt, effectArt, gradeOf: partnerGradeOf, starOf:id=>{const entry=entryOf(gameMode,id)??entryOf('RELAY',id);return entry?.instanceId?starOf?.(entry.instanceId):1;},
      // RIVAL_LOOK_20261224: the other player's UR, S and 5-star shine, as their page sent it.
      rivalLookOf: body => { const team = typeof onlineMatch !== "undefined" ? onlineMatch?.team : null; return team?.looks?.[team.ids.indexOf(body?.definitionId)] ?? null; }, landscapeRelay: gameMode === "RELAY",
      // Burst shell beats and send-in films play their own sounds (the screen's `audio` may be replaced between matches).
      sound: {
        cue: (name, opts) => { const older = () => audio?.play?.(name, opts); if (name === "wing" && audio?.moves?.wing(opts)) return; if (audio?.fight?.play(sceneSoundOf(name), { pan: opts?.pan, fallback: older }) !== true) older(); },
        // The shockwave of a tag-in belongs to the landing that has just sounded.
        move: spec => { const older = () => audio?.playMove?.(spec); if (audio?.fight?.play('landin', { fallback: older }) !== true) older(); }
      } });
    scene.setSpectator?.(spectatorMode);
    root.dataset.quality = quality;
    stage.setResolutionCap(quality === "low" ? 1 : Math.min(2, resolutionCap));
  }

  let startingMatch = false;
  let matchLoad = null;
  // Original remade effect cells (VFX_FIVE_LAYER_20261101), loaded once per screen and kept across matches.
  let effectArt = null;
  const arenaDisposals = new WeakMap();
  // Release display objects synchronously, then let their asynchronous asset
  // cleanup finish independently. Recovery must not wait on a stuck unload.
  function releaseArenaResource(resource) {
    if (!resource) return Promise.resolve();
    if (arenaDisposals.has(resource)) return arenaDisposals.get(resource);
    let pending;
    try { pending = Promise.resolve(resource.dispose?.()); }
    catch (error) { pending = Promise.reject(error); }
    const settled = pending.catch(error => console.error("DATA_ARENA_CLEANUP_FAILED", error));
    arenaDisposals.set(resource, settled);
    return settled;
  }
  function releaseMatch({ keepCast = false, keepEffects = false, keepAudio = false } = {}) {
    const clean = action => { try { action(); } catch (error) { console.error("DATA_ARENA_CLEANUP_FAILED", error); } };
    clean(() => { if (tickerCallback && stage) stage.app.ticker.remove(tickerCallback); });
    tickerCallback = null;
    // A replay watched to its end leaves its pause on, and a banner may still stand: neither belongs to the next match.
    if (typeof replayPaused !== "undefined") replayPaused = false;
    if (typeof cutIn !== "undefined") clean(() => cutIn?.clear?.());
    if (bossStage) {
      endingDirector?.stop();
      rescuePanel?.sheet.remove();
      rescuePanel=rescueWin=null;
      voiceHeld=lockSettled=false;
      replies=0;
      risePage?.sheet.remove();
      risePage=null;
    }
    const resources = [scene, environment, interactionArt];
    scene = null; environment = null; interactionArt = null;
    audio?.quiet?.(null);
    if (bossStage) {
      const canvas=field.querySelector('canvas');
      if(canvas) canvas.style.opacity='';
      field.style.background='';
      for(const node of [hud,touch,performanceStrip]) node.style.visibility='';
    }
    audio?.moves?.stop();
    audio?.fight?.stop();
    if (!keepAudio || bossStage) { resources.push(audio); audio = null; }
    if (!keepEffects) { resources.push(effectArt); effectArt = null; }
    if (!keepCast) { resources.push(...bundles.values()); bundles.clear(); bundleScope = null; }
    sim = null; result = null; paused = false; accumulator = 0; qaRecentEvents.length = 0;
    if (typeof clearSpectatorUi === "function") clearSpectatorUi();
    if (typeof clearReplayUi === "function") clearReplayUi();
    clearTimeout(bannerTimer); clearTimeout(vignetteTimer);
    clean(releaseInputs);
    clean(() => stage?.setResolutionCap(resolutionCap));
    return Promise.all(resources.map(releaseArenaResource));
  }
  function cancelMatchLoad() {
    const owner = matchLoad;
    if (!owner || signal.aborted) return;
    if (typeof onlineMatch !== "undefined" && onlineMatch) { leaveRoom(); return; }
    // Retire the attempt before aborting it. A retry can start immediately;
    // the old catch/finally must not clear that retry's state or resources.
    matchLoad = null; startingMatch = false;
    owner.cancel();
    void releaseMatch();
    showSelect();
  }
  async function optionalMatchArt(owner, pending, warning) {
    try { return await owner.own(pending); }
    catch (error) {
      owner.signal.throwIfAborted();
      console.warn(warning, error?.message);
      return null;
    }
  }
  const isPortrait = () => globalThis.innerHeight > globalThis.innerWidth;
  // The other modes keep their own map orientation. Every 3v3 is landscape, a Journey zone too (Owner 2026-12-19:
  // 「把它改成橫向戰鬥跟3v3模式一致」).
  const usePortraitMap = () => isPortrait() && gameMode !== "RELAY"
    && (!relayTrial || new URLSearchParams(globalThis.location?.search).get("relayLayout") === "portrait");
  const needsLandscape = () => isPortrait() && gameMode === "RELAY";
  let previousPortrait = isPortrait();
  let resumeAfterRotate = null;
  globalThis.addEventListener?.("resize", () => {
    const portrait = isPortrait();
    if (portrait !== previousPortrait && gameMode === "RELAY" && root.dataset.state === "PLAY") {
      releaseInputs();
      pointer.x = pointer.y = null;
      pointer.mouse = false;
    }
    previousPortrait = portrait;
    measureControlsAt = 0;
    if (root.dataset.state === "ROTATE" && resumeAfterRotate && !needsLandscape()) {
      const resume = resumeAfterRotate;
      resumeAfterRotate = null;
      resume();
    }
  }, { signal });
  function waitForLandscape(resume, cancel) {
    resumeAfterRotate = resume;
    root.dataset.state = "ROTATE";
    const panel = el("div", "da-panel da-rotate");
    const prompt = el("h2", "da-title", newsText("rotate"));
    prompt.setAttribute("role", "status");
    panel.append(rotateHint(), prompt, button("da-btn", t("select.back"), () => {
      resumeAfterRotate = null;
      cancel();
    }, signal));
    showOverlay(panel);
  }
  async function startMatch({ spectator = false } = {}) {
    if (startingMatch || qualityReloading || signal.aborted) return;
    const netMatch = typeof onlineMatch !== "undefined" ? onlineMatch : null;
    if (needsLandscape()) {
      waitForLandscape(() => { void startMatch({ spectator }); }, netMatch ? leaveRoom : showSelect);
      return;
    }
    startingMatch = true;
    // Owner 2026-12-01 (「場地的話也是每場隨機好了」): every 3v3 match, a retry too, draws a different field -- after the
    // guard, so a second tap while loading cannot change the field under the load already running.
    if (netMatch) relayArenaId = RELAY_MAP_IDS[netMatch.seed % RELAY_MAP_IDS.length];
    else if (gameMode === "RELAY" && !campaign && typeof relayTrial !== "undefined" && relayTrial && RELAY_MAP_IDS.length > 1) {
      const others = RELAY_MAP_IDS.filter((id) => id !== relayArenaId);
      relayArenaId = others[Math.floor(Math.random() * others.length)];
    }
    if (typeof spectatorMode !== "undefined") {
      spectatorMode = Boolean(spectator) && gameMode === "RELAY" && !campaign;
      spectatorSpeed = 1;
      spectatorEverUsed = spectatorMode;
    }
    const owner = matchLoad = createLoadAttempt({ timeoutMs: LOAD_MAX_MS });
    const abort = () => owner.cancel(signal.reason);
    signal.addEventListener("abort", abort, { once: true });
    try {
      await startMatchBody(owner);
    } catch (error) {
      if (matchLoad !== owner || signal.aborted) return;
      // A failed asynchronous start must not strand the player in LOADING.
      // Report the original failure, but keep cleanup failures from hiding it.
      console.error("DATA_ARENA_START_FAILED", error);
      owner.cancel(error);
      void releaseMatch();
      if (netMatch) { leaveRoom(t("room.loadFailed")); return; }
      root.dataset.state = "ERROR";
      const panel = el("div", "da-panel");
      const notice = el("p", "da-note", t(error?.message === "LOAD_TIMEOUT" ? "loading.timeout" : "loading.error"));
      notice.setAttribute("role", "status");
      panel.append(el("h2", "da-title", t("mode.title")), notice);
      const retry = button("da-btn da-btn--primary", t("result.retry"), () => void startMatch({ spectator: typeof spectatorMode !== "undefined" ? spectatorMode : false }), signal);
      retry.dataset.autofocus = "1";
      const actions = el("div", "da-actions");
      actions.append(retry, button("da-btn", t("select.back"), () => close(), signal));
      panel.appendChild(actions);
      showOverlay(panel);
    } finally {
      signal.removeEventListener("abort", abort);
      owner.stopTimer();
      if (matchLoad === owner) { matchLoad = null; startingMatch = false; }
    }
  }

  const MOVE_ART_WAIT_MS = 12000;
  async function startMatchBody(owner) {
    root.dataset.state = "LOADING";
    const panel = el("div", "da-panel da-panel--loading");
    const notice = el("p", "da-note", t("loading"));
    notice.setAttribute("role", "status");
    const cancel = button("da-btn da-btn--primary", t("loading.cancel"), cancelMatchLoad, signal);
    cancel.dataset.autofocus = "1";
    const actions = el("div", "da-actions");
    actions.append(cancel, button("da-btn", t("select.back"), () => close(), signal));
    panel.append(notice, actions);
    showOverlay(panel);
    // The stage belongs to the application, not this attempt. Its existing
    // signal gate prevents a late init from reattaching over another screen.
    stage ??= await owner.wait(ensureStage(field, owner.signal));
    owner.signal.throwIfAborted();
    // Drop the previous match's scene BEFORE loadCast releases bundles it may
    // still draw from (mode or partner change from the result screen).
    await owner.wait(releaseMatch({ keepCast: true, keepEffects: true, keepAudio: true }));
    const ok = await owner.wait(loadCast(partnerId, owner));
    owner.signal.throwIfAborted();
    matchId++;
    const netMatch = typeof onlineMatch !== "undefined" ? onlineMatch : null;
    const matchSeed = netMatch ? (netMatch.seed + netMatch.seat) >>> 0 : seed ?? ((Date.now() ^ (matchId * 2654435761)) >>> 0);
    const relayBurstPlans = gameMode === "RELAY" ? Object.fromEntries(relayTeamIds(partnerId, relayReserveId, relayThirdId).map(id => [id, relayBurstPlanOf(id)]).filter(([, plan]) => plan !== undefined)) : {};
    // A Journey zone stage carries no contract: it pays its own stars and prizes.
    // A sponsor contract armed in the battle menu takes its stake as a tournament or relay starts (AWAKENING_OVERDRIVE_20261109).
    // `fullRival`: a fight with a stake on it meets the rival at full strength, so a contract stays a real bet.
    const makeConfig = (rivalBoostPercent, fullRival = rivalBoostPercent > 0) => ({ seed: matchSeed, partnerId, quality, mode: gameMode,
      controlMode: (typeof spectatorMode !== "undefined" && spectatorMode) ? "AUTO" : (gameMode === "RELAY" && typeof controlModePref !== "undefined" ? controlModePref : "MANUAL"),
      // The rank-led band is for the trial rules; the classic relay keeps its old "normal".
      aiDifficulty: gameMode === "RELAY" ? (aiDifficultyPref = typeof relayTrial !== "undefined" && relayTrial ? arenaAiDifficulty() : "normal") : "normal",
      aiSettings: gameMode === "RELAY" && typeof aiSettingsPref !== "undefined" ? { ...aiSettingsPref } : null,
      tacticalArt: gameMode === "RELAY" && typeof tacticalArtPref !== "undefined" ? tacticalArtPref : null,
      moveSystem: gameMode === "RELAY" && typeof moveSystemPref !== "undefined" ? moveSystemPref : "legacy",
      partnerPower, rivalBoostPercent,
      ...(gameMode==="RELAY"?{relayRules: typeof relayRulesPref !== "undefined" ? relayRulesPref : "classic",
      relaySpeedScale: typeof relayTrial !== "undefined" && relayTrial && typeof relaySpeedScaleOf === "function" ? relaySpeedScaleOf() : {},
      relayProfiles: gameMode === "RELAY" ? relayProfilesOf() : {}, relayLoadouts,relayReserveId,relayThirdId,relayArenaId,portrait:usePortraitMap(),
      relayBurstPlans, relayManualBurst: true, relayFieldControls: gameMode === "RELAY",
      // Journey zones fight the same 3v3: swaps and bursts are held and filmed there too (Owner 2026-12-08).
      relayFilms: typeof relayTrial !== "undefined" && relayTrial,
      relayPlayerSide: (typeof relaySidePin !== "undefined" && relaySidePin) || (((matchSeed >>> 5) & 1) ? "left" : "right"), relayRivals: campaign?.rivals ?? null, relayBuffPicks: Boolean(campaign), relayMechanic: campaign?.mechanic ?? null,
      relayRivalDraftResult: typeof pendingRivalDraft !== "undefined" ? pendingRivalDraft : null,
      // A gatekeeper and a fight with a stake keep the full rival (Owner 2026-12-28 and 2026-11-10).
      relayRivalRaising: typeof rivalRaisingOf === "function" ? rivalRaisingOf(fullRival || Boolean(campaign && !campaign.rivalRules)) : null,
      relayPersonalities: typeof relayTrial !== "undefined" && relayTrial ? relayPersonalitiesOf() : {},
      relayAiSkill: typeof relayTrial !== "undefined" && relayTrial && typeof arenaAiSkill === "function" ? arenaAiSkill() : null,
      // A main-line stage plays by its own rules, not by the player's rank (Owner 2026-12-28); the player's own auto
      // fighter keeps the pace of the rank. An overclocked stage pays crystals for a hard fight, so it stays one.
      ...(fullRival ? { relayRivalEase: "none" }
        : campaign?.rivalRules && typeof relayTrial !== "undefined" && relayTrial ? { ...campaign.rivalRules, relayAutoDifficulty: aiDifficultyPref } : {})}:{}),
      // The other player's three stand as the rivals; both devices play the same rules, field and ends.
      ...(netMatch ? { moveSystem: "v2", relayRules: "pb", portrait: false, relayPlayerSide: netMatch.seat ? "right" : "left", relayRivalDraftResult: null, relayRivalRaising: null,
        relayRemote: { team: netMatch.team, host: netMatch.seat === 0 } } : {}) });
    const makeSim = (rivalBoostPercent, fullRival) => {
      const cfg = makeConfig(rivalBoostPercent, fullRival);
      if (typeof replayConfig !== "undefined") replayConfig = cfg;
      return createDataArenaSimulation(cfg);
    };
    // 超頻協議 (JOURNEY_MAIN_LINE_TAMER_ENDGAME_20261208): an overclocked zone stage fights stronger rivals.
    const campaignBoost = campaign?.rivalBoost?.() ?? 0;
    sim = makeSim(campaignBoost);
    if (typeof replayPlayer !== "undefined") replayPlayer = null;
    if (typeof clearReplayUi === "function") clearReplayUi();
    if (typeof replayRecorder !== "undefined" && typeof createRelayReplayRecorder === "function") {
      replayRecorder = gameMode === "RELAY" && !netMatch ? createRelayReplayRecorder(makeConfig(campaignBoost)) : null;
    }
    if (typeof lastReplay !== "undefined") lastReplay = null;
    staked = null;
    // A Journey zone stage or Spectator match carries no sponsor contract.
    if (!campaign && !netMatch && !(typeof spectatorMode !== "undefined" && spectatorMode) && (gameMode === "RELAY" || gameMode === "TOURNAMENT") && sponsor?.begin) {
      // Arena rivals are a fixed bracket built tougher than any seat, so the sponsor keeps plain odds here; the stake
      // cap and the daily limit still hold (Owner 2026-11-10).
      staked = sponsor.begin({});
      if (staked?.ok && (staked.foeBoostPercent > 0 || gameMode === "RELAY")) {
        sim = makeSim(staked.foeBoostPercent ?? 0, true);
        if (typeof replayRecorder !== "undefined" && typeof createRelayReplayRecorder === "function") {
          replayRecorder = gameMode === "RELAY" ? createRelayReplayRecorder(makeConfig(staked.foeBoostPercent ?? 0, true)) : null;
        }
      }
    }
    // The match's move art loads alongside the field (Owner 2026-12-14 「招式動畫有時候都不顯示」): every move the three
    // partners, their burst forms and the rivals can cast has its pack before the first cast, not seconds after it.
    const onHill = sim.grid.map.bossCourt;
    let moveArt = null;
    if (gameMode === "RELAY" && typeof preloadPbMoveParts === "function") {
      moveArt = onHill
        ? preloadPbMoveParts([...(sim.relayMoveIds?.() ?? []), ...bossArtSources(campaign.mechanic.field)])
        : preloadPbMoveParts(sim.relayMoveIds?.() ?? []);
      if (typeof preloadOwnSpecials === "function" && sim.relaySpecials) moveArt = Promise.all([moveArt, preloadOwnSpecials(sim.relaySpecials(), fieldedFighters(sim.getState()))]);
    }
    // Harbor art is loaded on entry only; a failed pack keeps the playable
    // geometry and existing presentation available. No character texture changes.
    const scopedMatchPIXI = typeof createPixiAssetScope === "function" ? createPixiAssetScope(stage.PIXI, href, { signal: owner.signal }) : stage.PIXI;
    if (gameMode === 'HARBOR' || gameMode === 'SURVIVAL' || gameMode === 'TOURNAMENT' || gameMode === 'RELAY') {
      const next = await optionalMatchArt(owner, loadDataArenaEnvironment({ PIXI: scopedMatchPIXI, renderer:stage.app.renderer, map: sim.grid.map, quality, href, signal:owner.signal }), "DATA_ARENA_ENVIRONMENT_FALLBACK");
      owner.signal.throwIfAborted(); environment = next; owner.transfer(next);
    }
    const nextInteraction = await optionalMatchArt(owner, loadDataArenaInteractionArt({PIXI:scopedMatchPIXI,map:sim.grid.map,quality,href,signal:owner.signal}), "DATA_ARENA_INTERACTION_ART_FALLBACK");
    owner.signal.throwIfAborted(); interactionArt = nextInteraction; owner.transfer(nextInteraction);
    // Controlled harnesses load this screen without its imports: no original cells there.
    if (!effectArt && typeof loadOriginalVfxCellArt === "function") {
      const next = await optionalMatchArt(owner, loadOriginalVfxCellArt({
        PIXI: createPixiAssetScope(stage.PIXI, href, { signal: owner.signal }), href, fetchImpl: owner.fetch
      }), "DATA_ARENA_ORIGINAL_VFX_FALLBACK");
      owner.signal.throwIfAborted(); effectArt = next; owner.transfer(next);
    }
    if (moveArt && onHill) {
      // Boss tells are mandatory. Never start this encounter on the versus timeout.
      await owner.wait(Promise.all([moveArt, prepareBossPacks(stage.PIXI, campaign.mechanic.field)]));
      // Only the boss's own blows are mandatory; a partner pack that failed falls back as in any 3v3 match.
      if (missingPbMoveParts(bossArtSources(campaign.mechanic.field)).length) throw new Error('BOSS_ART_UNAVAILABLE');
    } else if (moveArt) {
      // A dead link must not hold the fight: after MOVE_ART_WAIT_MS it starts, and a late pack joins mid-match as before.
      let capTimer = null;
      try { await owner.wait(Promise.race([moveArt, new Promise((resolve) => { capTimer = setTimeout(resolve, MOVE_ART_WAIT_MS); })])); }
      finally { clearTimeout(capTimer); }
    }
    owner.signal.throwIfAborted();
    root.dataset.seed = String(matchSeed);
    root.dataset.mode = gameMode;
    // The 3v3 sounds belong to that mode: another mode chosen on this screen gets a mix of its own.
    if (audio?.moves && Boolean(audio.fight) !== (gameMode === "RELAY")) { audio.dispose(); audio = null; }
    audio ??= createDataArenaAudio({ bus: audioBus, bossStage, relay: gameMode === "RELAY", bossId: campaign?.mechanic?.id });
    // The fielded partners' move sounds load behind the start; a blow whose file is not here yet keeps the engine's voice.
    if (gameMode === "RELAY") { audio.moves?.primeField(sim.getState(), fieldBasics()); void audio.fight?.prime(); }
    mountScene();
    result = null;
    paused = false;
    accumulator = 0;
    releaseInputs();
    buildHud();
    if (onHill) {
      // Under the loading panel, allow rasterisation and shader compilation
      // to finish before the first INTRO tick. No simulated input or damage.
      const ticker=stage.app.ticker, key=skillButtons[0];
      const old=[hud.style.display,touch.style.visibility,touch.style.opacity,hud.style.opacity];
      const meta=key.querySelector('.da-tbtn__meta');
      const oldClass=key.className,oldCool=key.style.getPropertyValue('--cool'),oldText=meta?.textContent;
      const stickHidden=moveStick.base.hidden;
      let wait;
      try {
        hud.style.display='block';
        touch.style.visibility='visible';
        touch.style.opacity=hud.style.opacity='.01';
        updateHud();
        measureKeys();
        scene.warmBoss(campaign.mechanic);
        if(lamp && campaign.mechanic.rage) {
          // Prime the same composited layers as the reveal, underneath loading.
          drawRisePage({action:'TRANSFORM',age:LAMP_RISE.burst+.1,upright:true});
          risePage.sheet.style.opacity='.01';
          await owner.wait(Promise.allSettled(Array.from(risePage.frame.querySelectorAll('img'),img=>img.decode?.())));
        }
        // Rasterise a pressed key, the pie mask and digits during loading.
        key.classList.add('is-cooling','is-pressed');
        key.classList.remove('is-ready','is-inrange-ready');
        setCool(key,.92);
        if(meta) meta.textContent='3';
        if(touchActive) moveStick.base.hidden=false;
        // Sample both sides of the reveal. A single still leaves the first
        // translucent composition to compile during the music downbeat.
        const riseSamples=[3.62,3.7,3.83,3.98,4.25,4.36];
        await owner.wait(new Promise(resolve=>{
          let frames=0;
          wait=()=>{
            if(risePage && frames<riseSamples.length) {
              const age=riseSamples[frames];
              drawRisePage({action:'TRANSFORM',age,upright:age>=LAMP_RISE.burst});
              risePage.sheet.style.opacity='.01';
            }
            if(++frames===3) { key.classList.remove('is-pressed'); setCool(key,.42); }
            if(frames===6) resolve();
          };
          ticker.add(wait);
        }));
      } finally {
        if(wait) ticker.remove(wait);
        if(risePage) risePage.sheet.hidden=true;
        key.className=oldClass;
        key.style.setProperty('--cool',oldCool);
        if(meta) meta.textContent=oldText;
        moveStick.base.hidden=stickHidden;
        [hud.style.display,touch.style.visibility,touch.style.opacity,hud.style.opacity]=old;
        hudCache.clear();
        measureControlsAt=0;
      }
      owner.signal.throwIfAborted();
    }
    if (typeof mountSpectatorBar === "function") mountSpectatorBar();
    hideOverlay();
    if (netMatch) netMatch.sync = createArenaMatchSync({ link: roomLink, sim });
    root.dataset.state = "PLAY";
    if (!tickerCallback) { tickerCallback = frame; stage.app.ticker.add(tickerCallback); }
    music?.setScene(selectDataArenaMusic(gameMode, campaign?.mechanic), `arena:${matchId}`);
    if (!ok) tactical(t("loading.failed"), { tone: "warn", key: "art" });
    if (gameMode === "HARBOR") banner(t("phase.WARMUP"), "phase", 2200);
    else if (gameMode === "SURVIVAL") banner(t("survival.start"), "phase", 2200);
    else handleEvents(sim.drainEvents()); // the first ROUND_INTRO was queued at construction
    // Loading can span a rotation. Hold only the initial countdown, before the ticker's first step.
    if (needsLandscape()) {
      waitForLandscape(() => { hideOverlay(); root.dataset.state = "PLAY"; if (netMatch) roomLink.loaded(); field.focus?.({ preventScroll: true }); },
        netMatch ? leaveRoom : () => { void releaseMatch({ keepCast: true, keepEffects: true, keepAudio: true }); showSelect(); });
      return;
    }
    if (netMatch) roomLink.loaded();
    field.focus?.({ preventScroll: true });
  }

  // ------------------------------------------------------------------ overlays
  // The result card on show (ui/resultCard.js): its bodies and hops end with it.
  let resultCard = null;
  signal.addEventListener("abort", () => dropResultCard(), { once: true });
  // The team page holds a card and a picture for every partner: its listeners and its observer end when the player leaves it.
  let selectLife = null;
  // The room key's painter holds the whole list of the lobby: kept through a match it was some 100 MB of pictures.
  function leaveSelect() { selectLife?.abort(); selectLife = null; paintRoomKey = null; }
  signal.addEventListener("abort", leaveSelect, { once: true });
  function showOverlay(panel, life = null, rise = true) {
    if (life !== selectLife) leaveSelect();
    overlay.replaceChildren(panel);
    overlay.hidden = false;
    if (rise && !reducedMotion && quality !== 'low') panel.animate?.(
      [{opacity:0, transform:'translateY(8px)'}, {opacity:1, transform:'translateY(0)'}],
      {duration:180, easing:'cubic-bezier(.2,.8,.2,1)'});
    const first = panel.querySelector("[data-autofocus]") ?? panel.querySelector("button");
    first?.focus({ preventScroll: true });
  }
  function hideOverlay() { leaveSelect(); endPick(); overlay.hidden = true; overlay.replaceChildren(); dropResultCard(); }

  // Select (Owner 2026-11-02, one page since 2026-12-24): a fixed head and the three seats, a scrolling body (the
  // chosen seat's moves, every usable partner) and a fixed action bar. No native <select>: the stage tabs and the
  // chip rows are buttons, so phones never open the system wheel.
  const partnerName = (id) => cast.partners.find((p) => p.partnerId === id)?.name ?? (relayPartner(id)?.speciesIndex ? speciesName(relayPartner(id).speciesIndex) : "");
  const partnerArt = (id) => cast.partners.find((p) => p.partnerId === id)?.art ?? null;
  const usableIds = (mode) => entriesFor(mode).filter(dataArenaEntryUsable).map((row) => row.id);
  const stageOf = (id) => relayPartner(id)?.generationIndex ?? 3;
  function portrait(id, className = "da-partner__art", { still = true, snug = false, greet = false } = {}) {
    const art = partnerArt(id);
    if (!art) return el("span", `${className} da-partner__art--fallback`);
    // The partner itself on its first idle cell (Owner 2026-11-12: the Database illustration stays in the Database).
    // A chosen 3v3 seat plays its idle loop (Owner 2026-12-01 「選了以後才是角色的動作動畫圖，要有待機用待機的動作」).
    if (art.speciesId) {
      const body = createActionPortrait({ species: art.speciesId, still, snug, className: `${className} da-partner__body`, reducedMotion, retry: true });
      // A partner that was just picked cheers once, then waits like the others.
      if (greet && !reducedMotion) void body.ready.then((ok) => {
        if (!ok || !body.element.isConnected) return;
        body.play(ACTION_PORTRAIT_SEQUENCES.cheer, { loop: false, onEnd: () => { if (body.element.isConnected) body.play(ACTION_PORTRAIT_SEQUENCES.idle); } });
      });
      return body.element;
    }
    const img = el("img", className);
    img.alt = ""; img.decoding = "async"; img.loading = "lazy";
    img.addEventListener("error", () => img.replaceWith(el("span", `${className} da-partner__art--fallback`)), { once: true, signal });
    img.src = art.portraitUrl;
    return img;
  }
  function entryTag(entry) {
    const tag = el("span", "da-entry", t(`entry.${entry}`));
    tag.dataset.entry = entry;
    return tag;
  }
  /** Keep the chosen partners inside the mode's entry list; the relay trio stays three different partners. */
  function settleTeam() {
    const rows = entriesFor(gameMode).filter(dataArenaEntryUsable);
    const preferred = [
      ...rows.filter((row) => row.entry !== "RENTAL").map((row) => row.id),
      ...rows.filter((row) => row.entry === "RENTAL").map((row) => row.id)
    ];
    const open = rows.map((row) => row.id);
    if (!open.includes(partnerId) || (gameMode === "RELAY" && !relayReserveId && entryOf(gameMode, partnerId)?.entry === "RENTAL" && preferred[0])) {
      partnerId = preferred[0] ?? open[0];
    }
    if (gameMode === "RELAY") {
      if (!open.includes(relayReserveId) || relayReserveId === partnerId) {
        relayReserveId = preferred.find((id) => id !== partnerId) ?? null;
      }
      if (!open.includes(relayThirdId) || relayThirdId === partnerId || relayThirdId === relayReserveId) {
        relayThirdId = preferred.find((id) => id !== partnerId && id !== relayReserveId) ?? null;
      }
    }
    if (!RELAY_MAP_IDS.includes(relayArenaId)) relayArenaId = RELAY_MAP_IDS[0];
  }
  const teamIds = () => gameMode === "RELAY" ? [partnerId, relayReserveId, relayThirdId].filter(Boolean) : [partnerId];

  function showSelect() {
    leaveSelect();
    selectLife = new AbortController();
    drawSelect(selectLife);
  }
  function drawSelect(life) {
    const { signal } = life;
    root.dataset.state = "SELECT";
    const panel = el("div", "da-panel da-panel--select");
    const head = el("header", "da-panel__head");
    const eyebrow = el("p", "da-eyebrow");
    const rankRec = records.get().rank ?? { rp: 0, streak: 0 };
    const rankInfo = pbRankForPoints(rankRec.rp);
    const rankBadge = el("span", "da-rank-pill", `${t("rank.pill", { tier: t(`rank.${rankInfo.id}`), rp: rankInfo.rp })}${rankRec.streak >= 2 ? ` · ${t("rank.streak", { streak: rankRec.streak })}` : ""}`);
    withGameIcon(rankBadge, rankInfo.badge);
    rankBadge.dataset.rankTier = rankInfo.id;
    head.append(eyebrow, el("h2", "da-title", campaign ? campaign.title : gameMode === "RELAY" && !urlMode ? t("mode.RELAY") : t("mode.title")), rankBadge);
    // STAGE_MECHANICS_20261215: the stage's one special rule is on the team screen before the fight is.
    if (campaign?.mechanicLabel) {
      const mechanicLine = el("p", "da-mechanic");
      mechanicLine.dataset.mechanic = campaign.mechanic.id;
      mechanicLine.append(el("b", "", campaign.mechanicLabel.name), el("span", "", lamp ? "" : campaign.mechanicLabel.rule));
      head.append(mechanicLine);
    }
    // Plan A (2026-11-23): Manual Battle is ONE single PB-Rank 3v3 real-time mode; hide legacy mode cartridges unless explicitly requested via ?mode=.
    const modes = el("div", "da-modes");
    if (campaign || !urlMode) modes.hidden = true;
    modes.setAttribute("role", "radiogroup");
    modes.setAttribute("aria-label", t("mode.heading"));
    for (const id of MODES) {
      const card = button("da-mode", "", () => { if (gameMode === id) return; gameMode = id; tick(); refresh(); }, signal);
      card.setAttribute("role", "radio");
      card.dataset.mode = id;
      card.title = t(`mode.${id}.desc`);
      card.append(glyph(MODE_GLYPHS[id], "da-mode__glyph"), el("strong", "da-mode__name", t(`mode.${id}`)), el("span", "da-mode__desc", t(`mode.${id}.short`)));
      modes.appendChild(card);
    }
    const intel = el("p", "da-intel");
    intel.setAttribute("aria-live", "polite");
    const maps = el("div", "da-maps");
    if (campaign) maps.hidden = true;
    maps.setAttribute("role", "radiogroup");
    maps.setAttribute("aria-label", t("relay.map"));
    RELAY_MAP_IDS.forEach((id, index) => {
      const chip = button("da-chip-btn da-map", t(`relay.map.${index + 1}`), () => { relayArenaId = id; refresh(); }, signal);
      chip.setAttribute("role", "radio");
      chip.dataset.map = id;
      maps.appendChild(chip);
    });
    // TEAM_PICKER_20261224 (Owner: 「選角的部分好像有點多」): the three seats stay in view above the scrolling part, so a
    // tap on any partner shows at once whom it replaced; every usable partner is on the page, and there is no second picker.
    const squad = el("div", "da-squad");
    squad.setAttribute("role", "group");
    squad.setAttribute("aria-label", t("seat.heading"));
    let stageFilter = null, listKey = null, kitShown = null, seatShown = null, entered = false;
    const moves = createTeamPickerMotion({ reduced: reducedMotion });
    // The part that scrolls: the page's body, or on a desk the list itself (its body is `display: contents` there).
    const listFrame = () => { const box = body.getBoundingClientRect(); return box.height ? box : list.getBoundingClientRect(); };
    // Squad dock: the chosen seat's moves, the lit resonance and the swap control.
    const dock = el("section", "da-dock");
    dock.setAttribute("aria-label", t("seat.heading"));
    const list = el("div", "da-partners");
    list.setAttribute("role", "radiogroup");
    list.setAttribute("aria-label", t("select.heading"));
    const listHead = el("div", "da-listhead");
    const kitPreview = el("div", "da-kitview");
    const note = el("p", "da-note"), best = el("p", "da-note"), goal = el('p', 'da-next-goal');
    const summary = el("div", "da-summary");
    summary.append(note, best, goal);
    const kitOfForm = new Set(); // the partners whose burst form's moves are shown instead of their own
    let openChips = null; // `${partnerId}:${slot}` of the skill slot showing its choices
    let fillSeat = 0;     // relay list taps fill the first seat, then the second
    let previewSlow = false;
    let previewStop = null;
    const stopMovePreview = () => { if (previewStop) { previewStop(); previewStop = null; } };
    signal.addEventListener("abort", stopMovePreview, { once: true });

    function buildMovePreviewBox(moveId, partnerIdForMove, closePreview) {
      stopMovePreview();
      const box = el("div", "da-vfx-preview");
      const headRow = el("div", "da-vfx-preview__head");
      const tacArt = DATA_ARENA_TACTICAL_ARTS[moveId] ?? null;
      const displayName = tacArt ? t(`tactical.${tacArt.id}`) : moveName(moveId);
      const displayEffect = tacArt ? t(`tactical.${tacArt.id}.desc`) : moveEffect(moveId);
      const title = el("strong", "da-vfx-preview__title", displayName);
      let acc = 0;
      const replayBtn = button("da-chip-btn da-vfx-preview__replay", t("relay.previewReplay"), () => { acc = 0; }, signal);
      const slowBtn = button("da-chip-btn da-vfx-preview__slow", t("relay.previewSlow"), () => { previewSlow = !previewSlow; slowBtn.classList.toggle("is-active", previewSlow); }, signal);
      slowBtn.classList.toggle("is-active", previewSlow);
      const closeBtn = button("da-chip-btn da-vfx-preview__close", t("relay.previewClose"), closePreview, signal);
      headRow.append(title, replayBtn, slowBtn, closeBtn);
      const canvas = document.createElement("canvas");
      canvas.className = "da-vfx-preview__canvas";
      canvas.width = 340; canvas.height = 160;
      const move = tacArt ?? relayMove(moveId);
      const sig = tacArt ? null : moveVfxSignature(moveId);
      const choreo = tacArt ? null : moveVfxChoreography(moveId);
      const v2Spec = !tacArt && moveSystemPref === "v2" ? resolveMoveSpecV2(moveId, move) : null;
      const archLabel = v2Spec ? t(`v2.arch.${v2Spec.v2Archetype}`) : (sig?.archetype ?? "");
      const meta = el("p", "da-vfx-preview__meta", `${displayEffect} · ${move?.energy ?? 0} TP${move?.cooldown ? ` · ${move.cooldown}s` : ""}${archLabel ? ` · ${archLabel}` : ""}`);
      box.append(headRow, canvas, meta);
      const ctx = canvas.getContext("2d");
      if (ctx) {
        const palKey = tacArt?.palette ?? v2Spec?.paletteKey ?? sig?.paletteKey ?? "fire";
        const pal = BATTLE_FX_PALETTES[palKey] ?? BATTLE_FX_PALETTES.fire;
        const pieceName = tacArt?.piece ?? v2Spec?.contactLook ?? choreo?.contact?.piece ?? "core";
        const moveKind = tacArt ? tacArt.kind : (v2Spec?.v2Archetype === "SHADOW_BACKSTAB" ? "BACKSTAB" : v2Spec?.v2Archetype === "FLURRY_COMBO" ? "FLURRY" : v2Spec?.v2Archetype === "PROTECT_COUNTER" ? "BARRIER" : v2Spec?.v2Archetype === "SELF_BUFF" ? "BUFF" : v2Spec?.v2Archetype === "RECOVERY_SUPPORT" ? "HEAL" : (move?.type ?? "BOLT"));
        const isMelee = moveKind === "LUNGE" || moveKind === "FLURRY" || moveKind === "BACKSTAB";
        const isSelf = moveKind === "BUFF" || moveKind === "HEAL" || moveKind === "COUNTER" || moveKind === "BARRIER" || moveKind === "HAZARD";
        let frames = null;
        const radial = v2Spec?.v2Archetype === "RADIAL_SALVO";
        let drawSalvo = null;
        if (radial) loadSalvoPreview(moveId).then(draw => {
          if (box.isConnected && draw) { drawSalvo = draw; acc = 0; }
        }).catch(() => {
          if (box.isConnected) meta.textContent = displayEffect + " · " + t("relay.previewUnavailable");
        });
        let originalPreview = null;
        if (!radial && !tacArt && typeof loadOriginalMovePreview === "function") loadOriginalMovePreview(moveId, { doc: document, href }).then((p) => { originalPreview = p; }).catch(() => {});
        loadMoveVfxPieceSprites().then(() => {
          const painted = paintBakedPieceFrames(pieceName, pal, { doc: document });
          frames = painted?.frames ?? null;
        }).catch(() => {});
        // The partner's own chibi idle cell (OLD_ART_LEAKS_20261211: this used to draw the retired October HUD cell).
        let actorImg = null;
        const pArt = partnerArt(partnerIdForMove);
        if (pArt?.speciesId) loadReviewedDomFrames(pArt.speciesId, { href, sequences: [0] }).then((dom) => {
          const step = dom?.sequences.get(0)?.[0];
          if (!step || !box.isConnected) return;
          const img = new Image();
          try {
            const base = document?.baseURI ?? globalThis.location?.href;
            if (base && new URL(step.url, base).origin !== new URL(base).origin) img.crossOrigin = "anonymous";
          } catch { /* ignore */ }
          img.onload = () => { actorImg = { img, step, facesRight: dom.facesRight === true }; };
          img.src = step.url;
        }).catch(() => {});
        let last = performance.now();
        const hexStr = (c) => `#${(c >>> 0).toString(16).padStart(6, "0")}`;
        const draw = () => {
          if (!box.isConnected) { stopMovePreview(); return; }
          const now = performance.now();
          const dt = Math.min(0.08, (now - last) / 1000) * (previewSlow ? 0.5 : 1);
          last = now; acc += dt;
          const loopSec = radial ? 3.7 : 2.0;
          const phase = (acc % loopSec) / loopSec;
          const W = canvas.width, H = canvas.height;
          ctx.clearRect(0, 0, W, H);
          // Mini-arena floor + chalk lines + center circle
          ctx.fillStyle = "#141e30";
          ctx.fillRect(0, 0, W, H);
          ctx.strokeStyle = "rgba(255, 255, 255, 0.1)";
          ctx.lineWidth = 1;
          for (let gx = 34; gx < W; gx += 34) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H); ctx.stroke(); }
          for (let gy = 32; gy < H; gy += 32) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke(); }
          ctx.strokeStyle = "rgba(255, 255, 255, 0.25)";
          ctx.strokeRect(32, 16, W - 64, H - 32);
          ctx.beginPath(); ctx.arc(W / 2, H / 2, 30, 0, Math.PI * 2); ctx.stroke();
          // Sideline Tamers (left & right) + calling speech bubble
          const drawMiniTamer = (tx, ty, col, capCol) => {
            ctx.fillStyle = col; ctx.fillRect(tx - 5, ty - 6, 10, 14);
            ctx.fillStyle = "#fde0c4"; ctx.beginPath(); ctx.arc(tx, ty - 11, 5, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = capCol; ctx.fillRect(tx - 6, ty - 17, 12, 4);
          };
          drawMiniTamer(16, H / 2 + 8, "#0ea5e9", "#fde047");
          drawMiniTamer(W - 16, H / 2 + 8, "#dc2626", "#c79bff");
          if (phase < 0.72) {
            ctx.fillStyle = "rgba(15, 23, 42, 0.88)";
            ctx.strokeStyle = "#fde047";
            ctx.lineWidth = 1.5;
            ctx.font = "bold 10px sans-serif";
            const bubbleText = `${displayName}!`;
            const bw = Math.min(132, ctx.measureText(bubbleText).width + 14);
            ctx.fillRect(26, H / 2 - 36, bw, 18);
            ctx.strokeRect(26, H / 2 - 36, bw, 18);
            ctx.fillStyle = "#ffffff";
            ctx.fillText(bubbleText, 33, H / 2 - 23);
          }
          // Compute fighter & dummy positions (melee auto-sprints into contact!)
          let fx = radial ? 156 : 96, fy = H / 2 + 12, fAlpha = 1;
          let tx = 248, ty = H / 2 + 12;
          let hitShake = 0, popLabel = "";
          if (moveKind === "BACKSTAB") {
            if (phase < 0.25) { fx = 96 + phase * 120; }
            else if (phase < 0.45) { fAlpha = 0.22; fx = 126 + ((phase - 0.25) / 0.2) * 150; }
            else if (phase < 0.78) { fx = 282; hitShake = Math.sin(phase * 90) * 4; popLabel = t("fct.backstab"); }
            else { fx = 282 - ((phase - 0.78) / 0.22) * 186; }
          } else if (isMelee) {
            if (phase < 0.36) {
              const k = phase / 0.36;
              fx = 96 + (tx - 38 - 96) * k;
              // Sprint dust puffs
              ctx.fillStyle = "rgba(226, 232, 240, 0.45)";
              ctx.beginPath(); ctx.arc(fx - 14, fy + 10, 5, 0, Math.PI * 2); ctx.fill();
            } else if (phase < 0.76) {
              fx = tx - 36 + Math.sin(phase * 65) * 6;
              hitShake = Math.sin(phase * 110) * 5;
              popLabel = moveKind === "FLURRY" ? "4 HIT!" : "HIT!";
            } else {
              fx = tx - 36 - ((phase - 0.76) / 0.24) * (tx - 36 - 96);
            }
          }
          // White range ring around fighter
          ctx.strokeStyle = "rgba(255, 255, 255, 0.45)";
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.ellipse(fx, fy + 12, isSelf ? 28 : isMelee ? 42 : 74, isSelf ? 12 : isMelee ? 18 : 30, 0, 0, Math.PI * 2);
          ctx.stroke();
          // Target dummy (original cyber-drone dummy)
          const dtx = tx + hitShake;
          ctx.fillStyle = "rgba(255, 92, 138, 0.26)";
          ctx.beginPath(); ctx.ellipse(dtx, ty + 14, 18, 7, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = hitShake !== 0 ? "#fca5a5" : "#475569";
          ctx.strokeStyle = "#f8fafc"; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(dtx, ty - 4, 15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.fillStyle = "#38bdf8"; ctx.fillRect(dtx - 8, ty - 8, 16, 5);
          // Fighter marker / real sprite
          ctx.save();
          ctx.globalAlpha = fAlpha;
          ctx.fillStyle = "rgba(56, 189, 248, 0.3)";
          ctx.beginPath(); ctx.ellipse(fx, fy + 14, 18, 7, 0, 0, Math.PI * 2); ctx.fill();
          if (actorImg) {
            // Fit the crop in the old 40 px box, feet on the same line, facing the target.
            const [sx, sy, sw, sh] = actorImg.step.rect, k = Math.min(40 / sw, 40 / sh), dw = sw * k, dh = sh * k;
            const flip = ((fx <= dtx) !== actorImg.facesRight) !== actorImg.step.mirror;
            ctx.translate(fx, fy + 12);
            if (flip) ctx.scale(-1, 1);
            ctx.drawImage(actorImg.img, sx, sy, sw, sh, -dw / 2, -dh, dw, dh);
          } else {
            ctx.fillStyle = hexStr(pal.main);
            ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.arc(fx, fy - 5, 14, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          }
          ctx.restore();
          // Wave 9 Hero Volumetric Preview VFX (matches live combat 1:1 — ZERO empty circle spam!)
          const arch = v2Spec?.v2Archetype ?? "HOMING_ORB";
          const mainCol = hexStr(pal.main);
          const coreCol = hexStr(pal.core);
          const edgeCol = hexStr(pal.edge ?? pal.main);
          const drawPuff2d = (px, py, rad) => {
            ctx.fillStyle = edgeCol;
            ctx.beginPath(); ctx.arc(px + rad * 0.16, py + rad * 0.18, rad, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = mainCol;
            ctx.beginPath(); ctx.arc(px, py, rad * 0.86, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = coreCol;
            ctx.beginPath(); ctx.arc(px - rad * 0.24, py - rad * 0.26, rad * 0.46, 0, Math.PI * 2); ctx.fill();
          };
          if (radial) {
            drawSalvo?.(ctx, phase * loopSec - (move.windup ?? 0.44), fx, fy + 10);
          } else if (originalPreview && drawOriginalMovePreview(ctx, originalPreview, { phase, from: { x: fx + 14, y: fy - 10 }, to: { x: dtx, y: ty - 8 }, melee: isMelee })) {
            // The move's own original cells drew this instant (lion head, missile, lobbed bomb).
          } else if (moveKind === "BUFF" || moveKind === "HEAL") {
            const k = Math.min(1, phase / 0.78);
            const col = moveKind === "HEAL" ? "#5aff9c" : mainCol;
            ctx.save();
            ctx.globalCompositeOperation = "lighter";
            for (let i = 0; i < 6; i++) {
              const a = acc * 3.2 + (i * Math.PI) / 3;
              const px = fx + Math.cos(a) * 20;
              const ph = (24 + (i % 3) * 14) * (0.4 + 0.7 * k);
              ctx.globalAlpha = (1 - k * 0.75) * 0.65;
              ctx.fillStyle = col;
              ctx.fillRect(px - 3, fy + 10 - ph, 6, ph);
              ctx.fillStyle = "#ffffff";
              ctx.fillRect(px - 1, fy + 10 - ph, 2, ph);
            }
            ctx.restore();
            popLabel = moveKind === "HEAL" ? "+30% HP" : t("fct.statBuff");
          } else if (moveKind === "BARRIER" || moveKind === "COUNTER") {
            const col = moveKind === "COUNTER" ? "#c79bff" : "#7fe9ff";
            ctx.fillStyle = moveKind === "COUNTER" ? "rgba(199,155,255,0.22)" : "rgba(127,233,255,0.22)";
            ctx.strokeStyle = col; ctx.lineWidth = 2.5;
            ctx.beginPath();
            for (let s = 0; s < 6; s++) {
              const ang = acc * 2 + (s / 6) * Math.PI * 2;
              const hx = fx + Math.cos(ang) * 24, hy = fy - 6 + Math.sin(ang) * 24;
              if (s === 0) ctx.moveTo(hx, hy); else ctx.lineTo(hx, hy);
            }
            ctx.closePath(); ctx.fill(); ctx.stroke();
            if (moveKind === "BARRIER") {
              const rise = Math.min(1, phase * 3.5);
              const bh = Math.round(32 * rise);
              ctx.fillStyle = mainCol;
              ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2;
              ctx.fillRect(fx + 32, fy + 12 - bh, 18, bh);
              ctx.strokeRect(fx + 32, fy + 12 - bh, 18, bh);
            }
            popLabel = moveKind === "COUNTER" ? t("fct.counter") : "WALL!";
          } else if (moveKind === "HAZARD" || arch === "GROUND_SPIKES" || arch === "BURROW_AMBUSH") {
            const rise = Math.min(1, phase * 3.2);
            for (let i = 0; i < 5; i++) {
              const hx = tx - 28 + i * 14, hy = ty + 10 + (i % 2 ? 6 : -4);
              const sh = (18 + (i % 2) * 8) * rise;
              ctx.fillStyle = mainCol;
              ctx.beginPath(); ctx.moveTo(hx, hy - sh); ctx.lineTo(hx + 8, hy + 4); ctx.lineTo(hx - 8, hy + 4); ctx.closePath(); ctx.fill();
              ctx.fillStyle = coreCol;
              ctx.beginPath(); ctx.moveTo(hx, hy - sh); ctx.lineTo(hx + 2, hy + 4); ctx.lineTo(hx - 5, hy + 4); ctx.closePath(); ctx.fill();
            }
            popLabel = "SPIKES!";
          } else if (arch === "STREAM_BEAM") {
            const k = Math.min(1, phase / 0.72);
            const ex = fx + 14 + (tx - fx - 14) * Math.min(1, k * 2.2);
            ctx.save();
            ctx.globalCompositeOperation = "lighter";
            ctx.strokeStyle = mainCol; ctx.lineWidth = 18; ctx.lineCap = "round"; ctx.globalAlpha = 0.52;
            ctx.beginPath(); ctx.moveTo(fx + 14, fy - 6); ctx.lineTo(ex, ty - 6); ctx.stroke();
            ctx.strokeStyle = coreCol; ctx.lineWidth = 8; ctx.globalAlpha = 0.92;
            ctx.beginPath();
            ctx.moveTo(fx + 14, fy - 6);
            for (let s = 1; s <= 10; s++) {
              const f = s / 10;
              const bx = fx + 14 + (ex - (fx + 14)) * f;
              const by = fy - 6 + Math.sin(f * Math.PI * 4 - acc * 28) * (palKey === "thunder" ? 9 : 5);
              ctx.lineTo(bx, by);
            }
            ctx.stroke();
            ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 3.5; ctx.globalAlpha = 0.98;
            ctx.beginPath(); ctx.moveTo(fx + 14, fy - 6); ctx.lineTo(ex, ty - 6); ctx.stroke();
            ctx.restore();
            for (let c = 0; c < 4; c++) drawPuff2d(fx + 28 + (ex - fx - 28) * (c / 4), fy - 6 + Math.sin(acc * 14 + c) * 5, 7);
            if (phase > 0.35) popLabel = "BEAM!";
          } else if (arch === "METEOR_RAIN") {
            if (palKey === "water") {
              // Towering foaming water geyser column!
              const rise = Math.min(1, phase / 0.42);
              const colH = 74 * rise;
              for (let i = 0; i < 6; i++) drawPuff2d(dtx + Math.sin(acc * 12 + i) * 4, ty + 6 - (i / 5) * colH, 13 - i * 1.1);
              drawPuff2d(dtx - 16, ty - colH + 8, 9);
              drawPuff2d(dtx + 16, ty - colH + 8, 9);
              popLabel = "GEYSER!";
            } else if (phase < 0.46) {
              // Giant falling meteors streaking diagonally from sky!
              const f = phase / 0.46;
              for (let m = 0; m < 3; m++) {
                const mx = tx - 56 * (1 - f) + (m - 1) * 20;
                const my = ty - 95 * (1 - f) + (m % 2) * 8;
                drawPuff2d(mx - 10, my - 16, 10);
                drawPuff2d(mx, my, 12);
              }
            } else {
              // Billowing multi-cloud pixel fireball explosion!
              const k = (phase - 0.46) / 0.54;
              ctx.globalAlpha = Math.max(0.15, 1 - k * 0.85);
              for (let c = 0; c < 7; c++) {
                const a = (c / 7) * Math.PI * 2;
                drawPuff2d(dtx + Math.cos(a) * (8 + k * 28), ty - 6 + Math.sin(a) * (6 + k * 18) - k * 10, 14 * (1 - k * 0.45));
              }
              ctx.globalAlpha = 1;
              popLabel = "METEOR!";
            }
          } else if (arch === "VORTEX_PULL") {
            // 3D swirling pixel tornado funnel!
            for (let tier = 0; tier < 5; tier++) {
              const tf = tier / 4;
              const rr = 8 + tf * 22;
              const yOff = ty + 8 - tf * 68;
              for (let p = 0; p < 3; p++) {
                const ang = acc * 8 + tier + (p / 3) * Math.PI * 2;
                drawPuff2d(dtx + Math.cos(ang) * rr, yOff + Math.sin(ang) * rr * 0.35, 7 + tf * 4);
              }
            }
            popLabel = "VORTEX!";
          } else if (arch === "DRAG_WAVE") {
            const k = Math.min(1, phase / 0.72);
            const wx = fx + 18 + (tx - fx - 10) * k;
            for (let i = -3; i <= 3; i++) {
              const bow = (9 - i * i) * 1.4;
              drawPuff2d(wx + bow, fy - 6 + i * 9, 10 - Math.abs(i));
            }
            ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 3;
            ctx.beginPath(); ctx.arc(wx - 4, fy - 6, 30, -0.85, 0.85); ctx.stroke();
            if (phase > 0.42) popLabel = "WAVE!";
          } else if (!isMelee && phase < 0.48) {
            const k = phase / 0.48;
            const px = fx + (tx - fx) * k, py = fy - 6 - Math.sin(k * Math.PI) * 12;
            drawPuff2d(px - 10, py, 7);
            drawPuff2d(px, py, 11);
          } else if (phase >= 0.36 && phase < 0.84) {
            // Bold Hero Slash / Volumetric Cloud Impact Preview (ZERO empty wireframe circle!)
            const k = (phase - 0.36) / 0.48;
            const pb = typeof pb324Move === "function" ? pb324Move(moveId) : null;
            ctx.save();
            ctx.globalCompositeOperation = "lighter";
            if (isMelee) {
              // Wide filled anime X-cross crescent slash arcs!
              for (const dir of [-1, 1]) {
                ctx.strokeStyle = mainCol; ctx.lineWidth = 10 * (1 - k * 0.6); ctx.lineCap = "round";
                ctx.globalAlpha = 1 - k * 0.75;
                ctx.beginPath(); ctx.arc(dtx - 6, ty - 6, 26 + k * 14, dir * 0.3 - 0.9, dir * 0.3 + 0.9); ctx.stroke();
                ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 4 * (1 - k * 0.6);
                ctx.beginPath(); ctx.arc(dtx - 6, ty - 6, 26 + k * 14, dir * 0.3 - 0.7, dir * 0.3 + 0.7); ctx.stroke();
              }
            } else {
              // Billowing volumetric cloud + starburst impact!
              ctx.globalAlpha = 1 - k * 0.8;
              for (let c = 0; c < 6; c++) {
                const a = (c / 6) * Math.PI * 2 + k * 0.5;
                drawPuff2d(dtx + Math.cos(a) * (6 + k * 24), ty - 6 + Math.sin(a) * (4 + k * 16), 11 * (1 - k * 0.45));
              }
            }
            if (k < 0.55) {
              const sk = 1 - k / 0.55;
              ctx.fillStyle = coreCol; ctx.globalAlpha = sk;
              const sr = 20 * sk;
              ctx.beginPath();
              ctx.moveTo(dtx, ty - 6 - sr); ctx.lineTo(dtx + sr * 0.25, ty - 6 - sr * 0.25);
              ctx.lineTo(dtx + sr, ty - 6); ctx.lineTo(dtx + sr * 0.25, ty - 6 + sr * 0.25);
              ctx.lineTo(dtx, ty - 6 + sr); ctx.lineTo(dtx - sr * 0.25, ty - 6 + sr * 0.25);
              ctx.lineTo(dtx - sr, ty - 6); ctx.lineTo(dtx - sr * 0.25, ty - 6 - sr * 0.25);
              ctx.closePath(); ctx.fill();
            }
            ctx.restore();
            if (!popLabel) popLabel = pb?.hitFeel?.impact ? "CRIT!" : "HIT!";
          }
          if (popLabel && phase > 0.36 && phase < 0.88) {
            ctx.font = "900 12px sans-serif";
            ctx.fillStyle = "#0f172a";
            ctx.fillText(popLabel, (isSelf ? fx : dtx) - 21, ty - 31);
            ctx.fillStyle = "#fde047";
            ctx.fillText(popLabel, (isSelf ? fx : dtx) - 22, ty - 32);
          }
        };
        draw();
        if (stage?.app?.ticker) {
          stage.app.ticker.add(draw);
          previewStop = () => stage.app.ticker.remove(draw);
        } else {
          // PL-018 (prelaunch batch 2): without the stage's ticker the preview rides the display's own frames (paused
          // with a hidden tab, in step with the screen) instead of a 33 ms timer; leaving cancels the one pending frame.
          // `draw` measures its own time step, so the loop keeps the same speed at any refresh rate.
          const view = box.ownerDocument?.defaultView ?? globalThis;
          let frame = 0;
          const loop = () => { frame = view.requestAnimationFrame(loop); draw(); };
          frame = view.requestAnimationFrame(loop);
          previewStop = () => view.cancelAnimationFrame(frame);
        }
      }
      return box;
    }

    // Owner 2026-12-01 (3v3 lobby: 「選角的時候不用寫他們是什麼族…頂多就是屬性跟陣營就好」「上面…下面有一次選角已經重複
    // 了」「選擇的那個也可以小一點」): a partner shows only its element and faction marks; the three seats are small
    // tiles (tap one to make it the seat the list fills), the chosen seat's moves open below, and the list under them
    // is a grid of small portraits -- one place to pick, no second picker on the seats.
    // Owner 2026-12-24 (「每一隻只要留屬性，陣營可以另外找地方放」): a card carries its element alone, and in the list an own
    // partner's +10 %. The factions count for the whole team, so they stand together under the moves (`teamFactions`).
    const taxonomyOf = (id) => speciesTaxonomyForId((cast.partners.find((p) => p.partnerId === id) ?? relayPartner(id) ?? DATA_ARENA_PARTNERS.find((p) => p.id === id))?.speciesId);
    function markGlyph(key, size) {
      const glyph = taxonomyGlyph(key, size);
      glyph.style.setProperty("--tax-color", TAXONOMY_COLORS[key] ?? "#cbd5e1");
      glyph.dataset.mark = key.split(".")[0];
      const holder = el("span", "da-marks__one");
      holder.title = taxonomyText(key);
      holder.append(glyph);
      return holder;
    }
    function partnerMarks(id, size = 18, entry = null) {
      const marks = el("span", "da-marks"), element = taxonomyOf(id)?.element;
      if (element) marks.append(markGlyph(`element.${element}`, size));
      if (entry) { const boost = el("span", "da-boost"); boost.dataset.entry = entry; marks.append(boost); }
      return marks;
    }
    /** The three seats' factions in seat order; those that resonate are lit, the others stand back. */
    function teamFactions() {
      const factions = teamIds().map((id) => taxonomyOf(id)?.faction ?? null);
      const active = factionResonance(factions), strip = resonanceStrip(active, { hint: false });
      strip.classList.add("da-factions");
      for (const glyph of strip.querySelectorAll(".cm-resonance-chip svg, .cm-resonance-chip .cm-tax-glyph")) glyph.remove();
      const marks = factions.filter(Boolean).map((faction) => {
        const mark = markGlyph(`faction.${faction}`, 18);
        mark.classList.toggle("is-lit", active.includes(faction) || active.includes("TRI"));
        return mark;
      });
      strip.querySelector(".cm-resonance-strip__title").after(...marks);
      strip.title = [...strip.querySelectorAll(".cm-resonance-chip")].map((chip) => chip.title).join("\n");
      return strip;
    }
    function seatTile(id, seat, index) {
      const tile = button("da-seat da-seat--tile", "", () => { if (fillSeat === index) return; fillSeat = index; openChips = null; tick(); refresh(); }, signal);
      tile.dataset.seat = seat;
      tile.dataset.partner = id ?? "";
      tile.setAttribute("aria-pressed", String(fillSeat === index));
      tile.setAttribute("aria-label", id ? formatPair(t(`seat.${seat}`), partnerName(id)) : t(`seat.${seat}`));
      const label = el("span", "da-seat__label", t(`seat.badge.${seat}`));
      if (gameMode === "RELAY") withGameIcon(label, `seat-${index + 1}`, 16);
      if (!id) { tile.classList.add("is-empty"); tile.append(label, el("span", "da-seat__plus", "+")); return tile; }
      const art = el("span", "da-seat__art");
      art.append(portrait(id, "da-seat__img", { still: false, snug: true, greet: entered }));
      tile.append(label, art, el("strong", "da-seat__name", partnerName(id)), partnerMarks(id, 18));
      return tile;
    }
    function passiveSkillBadge(id) {
      const row = entryOf("RELAY", id);
      const skill = row?.instanceId && typeof arenaProfileOf === "function" ? arenaProfileOf(row.instanceId)?.passiveSkillII : null;
      const passive = equippedArenaPassiveSkillII(skill);
      return passive ? el("span", "da-entry da-entry--ability", t("ability.skillII", { name: t(`ability.${passive.id}`) })) : null;
    }
    function seatKit(id, seat) {
      const kit = el("section", "da-seat-kit");
      kit.dataset.seat = seat;
      kit.dataset.partner = id ?? "";
      if (!id) { kit.append(el("p", "da-note", t("seat.empty"))); return kit; }
      const form = typeof relayTrial !== "undefined" && relayTrial ? relayBurstFormOf(id) : null, shown = form && kitOfForm.has(id) ? form.id : id;
      const taxonomy = shown === id ? speciesTaxonomyForId(cast.partners.find((p) => p.partnerId === id)?.speciesId) : speciesTaxonomyForId(form.speciesId);
      const head = el("div", "da-seat-kit__head");
      head.append(el("strong", "da-seat-kit__name", partnerName(id)));
      const passive = passiveSkillBadge(id); if (passive) head.append(passive);
      head.append(elementChartButton(taxonomy?.element ?? null, { strength: typeof relayTrial !== "undefined" && relayTrial ? ELEMENT_TRIAL_STRENGTH : null }));
      const foot = el("div", "da-seat-kit__foot");
      foot.append(teamFactions());
      kit.append(head, ...(form ? [formKeys(id, form.id, shown)] : []), skillChips(shown), foot);
      // Said until the player has changed a move once (the saved loadouts tell), or has fought ten 3v3 matches without wanting to.
      if (!openChips && !Object.keys(relayLoadouts).length && (records.get().modes.RELAY?.runs ?? 0) < 10) foot.append(el("p", "da-seat-kit__tip", t("select.swapMoves")));
      return kit;
    }
    /** Whose four moves are on the page: the partner's own, or those of the form it bursts into (Owner 2026-12-29:
     *  「爆裂進化沒有辦法有介面幫他們配3V3的使用招式」). */
    function formKeys(id, formId, shown) {
      const row = el("div", "da-form-keys");
      row.setAttribute("role", "group"); row.setAttribute("aria-label", t("relay.form.label"));
      for (const [who, label] of [[id, t(`relay.stage.${stageOf(id)}`)], [formId, t("relay.burst.button")]]) {
        const key = button("da-form-key", "", () => {
          if (shown === who) return;
          if (who === id) kitOfForm.delete(id); else kitOfForm.add(id);
          openChips = null; tick(); refresh();
          dock.querySelector(`.da-form-key[data-form="${who}"]`)?.focus({ preventScroll: true });
        }, signal);
        key.dataset.form = who; key.dataset.kind = who === id ? "own" : "burst";
        key.setAttribute("aria-pressed", String(shown === who));
        const text = el("span", "da-form-key__text");
        text.append(el("span", "da-form-key__label", label), el("strong", "da-form-key__name", partnerName(who)));
        key.append(createActionPortrait({ species: relayPartner(who)?.speciesId, still: true, snug: true, className: "da-form-key__img da-partner__body", reducedMotion, retry: true }).element, text);
        row.append(key);
      }
      return row;
    }
    function seatCard(id, seat) {
      const row = entryOf(gameMode, id);
      const card = el("article", "da-seat");
      card.dataset.seat = seat;
      card.dataset.partner = id ?? "";
      const label = el("span", "da-seat__label", t(`seat.${seat}`));
      if (!id) { card.classList.add("is-empty"); card.append(label, el("p", "da-note", t("seat.empty"))); return card; }
      const taxonomy = speciesTaxonomyForId(cast.partners.find((p) => p.partnerId === id)?.speciesId);
      const art = el("div", "da-seat__art");
      art.append(portrait(id, "da-seat__img"));
      const body = el("div", "da-seat__body");
      const title = el("div", "da-seat__title");
      title.append(el("span", "da-seat__stage", t(`relay.stage.${stageOf(id)}`)), el("strong", "da-seat__name", partnerName(id)));
      if (row) title.appendChild(entryTag(row.entry));
      const tags = el("div", "da-taxonomy");
      // 3v3 trial: the chart and the matchup line give the trial's x2 / x0.5.
      const strength = gameMode === 'RELAY' && typeof relayTrial !== 'undefined' && relayTrial ? ELEMENT_TRIAL_STRENGTH : null;
      tags.append(taxonomyBadgeRow(taxonomy), elementChartButton(taxonomy?.element ?? null, { strength }));
      if (gameMode === "RELAY") {
        const passive = passiveSkillBadge(id); if (passive) tags.appendChild(passive);
      }
      body.append(label, title);
      if (harborLike(gameMode) && relayPartner(id)?.canSwim) tags.appendChild(el("span", "da-entry da-entry--swim", t("harbor.swim")));
      // Badges, the matchup and the skill chips run the card's full width under the portrait row.
      card.append(art, body, tags);
      const matchup = taxonomy ? elementMatchup(taxonomy.element) : null;
      // Owner 2026-11-30: the 3v3 card shows the moves; the matchups live in the element chart (its button stays).
      if (matchup && gameMode !== "RELAY") card.append(el("p", "da-matchup", withElementStrength(taxonomyText("chart.focus", { element: taxonomyText(`element.${taxonomy.element}`),
        beats: taxonomyText(`element.${matchup.beats}`), beatenBy: taxonomyText(`element.${matchup.beatenBy}`) }), strength)));
      if (gameMode === "RELAY") card.appendChild(skillChips(id));
      return card;
    }
    /** TP cost and cooldown as two short tokens that never wrap mid-value. */
    function cost(move) {
      const line = el("span", "da-skill__cost");
      line.append(el("span", "", `${move.energy} TP`), ...(move.cooldown ? [el("span", "", `${move.cooldown}s`)] : []));
      return line;
    }
    const bestKits = new Map(); // working one out takes a few milliseconds
    const ownKits = new Map(); // what the player had before the suggested one, to go back to
    /** The combo these moves play, as their pictures in the order to press, and one tap to set up the best one (or to go back). */
    function comboLine(id, moves) {
      const line = el("div", "da-combo"), order = kitCombo(moves);
      if (!bestKits.has(id)) bestKits.set(id, relayKit(id, suggestedKit(RELAY_LOADOUTS[id], { size: kitSizeUi(), element: relayPartner(id)?.element10 ?? null, keep: relayKnownMove(relayPartner(id)?.speciesIndex) }), kitSizeUi()).moves);
      const best = bestKits.get(id);
      const route = el("span", "da-combo__route");
      route.append(el("span", "da-combo__label", t(order.length ? "relay.combo" : "relay.combo.none")));
      order.forEach((slot, i) => { if (i) route.append(el("span", "da-combo__then", "▸")); const icon = arenaMoveIcon(moves[slot]), key = el("span", "da-combo__key", icon.length ? "" : moveName(moves[slot])); key.append(...icon); route.append(key); });
      if (order.length) route.setAttribute("role", "img"), route.setAttribute("aria-label", `${t("relay.combo")} ${order.map((slot) => moveName(moves[slot])).join(" → ")}`);
      line.append(route);
      const isBest = best.every((moveId, slot) => moves[slot] === moveId), back = isBest ? ownKits.get(id) : null;
      if (!isBest || back) line.append(button("da-btn da-combo__set", t(back ? "relay.combo.undo" : "relay.combo.set"), () => {
        if (back) ownKits.delete(id); else ownKits.set(id, [...moves]);
        relayLoadouts[id] = [...(back ?? best)]; records.setRelayLoadout(id, relayLoadouts[id]); openChips = null; tick(); refresh();
      }, signal));
      return line;
    }
    /** Relay loadout: three tappable skill slots and the power move; a slot opens its choices as chips. */
    function skillChips(id) {
      const selected = arenaKit(id, relayLoadouts[id], kitSizeUi());
      const wrap = el("div", "da-chips");
      const slots = el("div", "da-chips__slots");
      selected.moves.forEach((moveId, slot) => {
        const move = relayMove(moveId);
        const pb = typeof pb324Move === "function" ? pb324Move(moveId) : null;
        const chip = button("da-skill", "", () => { openChips = openChips === `${id}:${slot}` ? null : `${id}:${slot}`; refresh(); }, signal);
        chip.dataset.element = relayMoveElement(moveId, partnerElement(id));
        if (moveEl10(moveId)) chip.dataset.el10 = moveEl10(moveId);
        chip.dataset.slot = String(slot);
        chip.setAttribute("aria-expanded", String(openChips === `${id}:${slot}`));
        chip.setAttribute("aria-label", `${partnerName(id)} ${kitKey(true, slot)} ${moveName(moveId)}`);
        const elTag = el10Tag(moveId);
        const archBadge = moveSystemPref === "v2" ? [el("span", "da-skill__arch", t(`v2.arch.${resolveMoveSpecV2(moveId, move).v2Archetype}`))] : [];
        chip.append(el("span", "da-skill__key", kitKey(touchActive, slot)), ...elTag, ...arenaMoveIcon(moveId), el("strong", "da-skill__name", moveName(moveId)), ...archBadge, cost(move));
        slots.appendChild(chip);
      });
      const ultPb = typeof pb324Move === "function" ? pb324Move(selected.ultimate) : null;
      const ultEl10 = moveEl10(selected.ultimate) ?? (specialRecord(selected.ultimate) !== null ? speciesTaxonomyForId(`species-${relayPartner(id)?.speciesIndex}`)?.element ?? null : null);
      const ult = el("div", "da-skill da-skill--ult");
      if (ultEl10) ult.dataset.el10 = ultEl10;
      const ultElTag = el10Tag(selected.ultimate, ultEl10);
      ult.append(el("span", "da-skill__key", kitKey(touchActive, "ult")), ...ultElTag, ...arenaMoveIcon(selected.ultimate), el("strong", "da-skill__name", moveName(selected.ultimate)), ...(specialRecord(selected.ultimate) !== null && !bossStage ? [] : [cost({ energy: DATA_ARENA_RELAY.ultimateTp })]));
      slots.appendChild(ult);
      wrap.appendChild(slots);
      if (relayTrial) wrap.appendChild(comboLine(id, selected.moves));
      const [openId, openSlot] = (openChips ?? "").split(":");
      if (openId === id) {
        const slot = Number(openSlot);
        const choices = el("div", "da-chips__choices");
        choices.setAttribute("role", "listbox"); choices.dataset.of = String(slot);
        choices.setAttribute("aria-label", `${partnerName(id)} ${kitKey(true, slot)}`);
        for (const moveId of RELAY_LOADOUTS[id]) {
          const move = relayMove(moveId);
          const pb = typeof pb324Move === "function" ? pb324Move(moveId) : null;
          const at = selected.moves.indexOf(moveId);
          const pickMove = () => {
            const moves = [...selected.moves], other = moves.indexOf(moveId);
            if (other >= 0) moves[other] = moves[slot];
            moves[slot] = moveId;
            relayLoadouts[id] = relayKit(id, moves, kitSizeUi()).moves; records.setRelayLoadout(id, relayLoadouts[id]);
            openChips = null; tick(); refresh();
          };
          // Wave 8.1: Non-nested choice card (<div role="option">) so ▶ 預覽 button is 100% independently clickable & never clipped!
          const choice = el("div", "da-skill da-skill--choice");
          choice.setAttribute("role", "option");
          choice.setAttribute("tabindex", "0");
          choice.setAttribute("aria-selected", String(at === slot));
          choice.dataset.element = relayMoveElement(moveId, partnerElement(id));
          if (moveEl10(moveId)) choice.dataset.el10 = moveEl10(moveId);
          choice.dataset.move = moveId;
          choice.addEventListener("click", (ev) => {
            if (ev.target?.closest?.(".da-skill__preview")) return;
            pickMove();
          }, { signal });
          choice.addEventListener("keydown", (ev) => {
            if ((ev.key === "Enter" || ev.key === " ") && !ev.target?.closest?.(".da-skill__preview")) {
              ev.preventDefault(); pickMove();
            }
          }, { signal });
          const headLine = el("div", "da-skill__head");
          const elTag = el10Tag(moveId);
          headLine.append(...elTag, ...arenaMoveIcon(moveId), el("strong", "da-skill__name", moveName(moveId)));
          const footLine = el("div", "da-skill__foot");
          // Owner 2026-12-21: the ▶ 預覽 button is off (「這個預覽要關掉」); tapping a card picks the move.
          // Owner 2026-12-29 (「那個招式說明也要講清楚」): the numbers first, then how it attacks, then what happens to the one it strikes.
          const known = moveFacts(moveId), say = (key, n) => moveFactText(key, getLocale(), n);
          const numbers = el("div", "da-skill__facts");
          numbers.append(...[known.kind && say(known.kind), known.power && say("power", known.power), move.cooldown && say("seconds", move.cooldown), `${move.energy} TP`, known.reach && say(known.reach)]
            .filter(Boolean).map((text) => el("span", "", text)));
          const facts = bossStage ? [] : known.facts; // a gatekeeper has its own answers to a blow
          footLine.append(...facts.map((key) => { const tag = el("span", "da-skill__fact", say(key)); tag.dataset.fact = key; return tag; }));
          choice.append(headLine, numbers, el("span", "da-skill__effect", moveEffect(moveId).replace(/^\[[^\]]*\]\s*/, "")), ...(facts.length ? [footLine] : []),
            ...(at >= 0 && at !== slot ? [el("span", "da-skill__key", kitKey(touchActive, at))] : []));
          choices.appendChild(choice);
        }
        wrap.append(choices, ...(bossStage ? [] : [el("p", "da-chips__hint", moveFactText("hint", getLocale()))]));
        // Keep both scroll containers and the original skill button mounted.
        // Rebuilding the dock here loses the player's place in long lists.
        let preview = null;
        function closePreview() {
          if (!preview) return;
          const {box, trigger, scrollTop} = preview;
          preview = null;
          stopMovePreview();
          box.remove();
          body.scrollTop = scrollTop;
          trigger.focus({preventScroll: true});
        }
        function togglePreview(trigger, moveId) {
          if (preview?.trigger === trigger) return closePreview();
          if (preview) { stopMovePreview(); preview.box.remove(); }
          const box = buildMovePreviewBox(moveId, id, closePreview);
          preview = {box, trigger, scrollTop: body.scrollTop};
          wrap.appendChild(box);
          box.querySelector(".da-vfx-preview__replay").focus({preventScroll: true});
          centerMovePreview(body, box);
        }
      }
      return wrap;
    }
    // Owner 2026-12-01 (「選擇出戰拍檔…用每一隻的圖鑑的立繪的頭部，像格鬥遊戲選角的大頭特寫，頭部邊邊用霧狀」): the
    // 3v3 list shows a close-up of the partner's encyclopedia illustration, framed on the measured head box and
    // feathered at the edges. An exception to the 11-12 "illustration only in the Dex" rule for this screen only;
    // a partner without an illustration keeps its pixel portrait.
    const sightWaits = new Map();
    const sight = typeof IntersectionObserver === "function" ? new IntersectionObserver((entries) => {
      for (const { isIntersecting, target } of entries) {
        if (!isIntersecting) continue;
        const wait = sightWaits.get(target); sightWaits.delete(target); sight.unobserve(target);
        if (wait) setTimeout(() => { if (!signal.aborted) wait(); }, 300);
      }
    }) : null;
    signal.addEventListener("abort", () => { sight?.disconnect(); sightWaits.clear(); }, { once: true });
    /** Once, a moment after `node` first comes into view. */
    function onFirstSight(node, then) {
      if (!sight) { setTimeout(() => { if (!signal.aborted) then(); }, 300); return; }
      sightWaits.set(node, then); sight.observe(node);
    }
    function headCloseUp(id) {
      const speciesIndex = (relayPartner(id) ?? DATA_ARENA_PARTNERS.find((p) => p.id === id))?.speciesIndex;
      const hero = databaseHeroPortrait(speciesIndex);
      const face = hero ? databaseHeroFace(hero) : null;
      if (!hero || !face) return null;
      const [cx, cy, size] = face;
      const k = 0.8 / size; // the head box fills 80 % of the tile
      const small = databaseHeroHead(hero), picture = small?.src ?? hero.src; // the tile's own cut, else the whole illustration
      const head = el("span", "da-head");
      // Reserve the full image before lazy loading. A face crop may place its top
      // outside the tile, where a zero-height image never intersects the viewport.
      const img = Object.assign(el("img", "da-head__img"), {
        alt: "", width: small?.size ?? hero.width, height: small?.size ?? hero.height, loading: "lazy", decoding: "async", draggable: false, src: picture
      });
      img.style.width = small ? "100%" : `${(hero.width * k * 100).toFixed(2)}%`;
      img.style.left = small ? "0" : `${(50 - cx * k * 100).toFixed(2)}%`;
      img.style.top = small ? "0" : `${(54 - cy * k * 100).toFixed(2)}%`;
      // Loaded is not drawn yet: the shade stays until the picture is decoded, so no tile blinks white. Only a picture
      // that is still missing a moment after its card came into view borrows the pixel portrait, and gives it back.
      let pixel = null;
      const show = () => { head.classList.add("is-loaded"); pixel?.dispose(); pixel = null; };
      img.addEventListener("load", () => { if (img.decode) void img.decode().then(show, show); else show(); }, { once: true, signal });
      onFirstSight(head, () => {
        const species = partnerArt(id)?.speciesId;
        if (!species || !head.isConnected || head.classList.contains("is-loaded")) return;
        pixel = createActionPortrait({ species, still: true, lazy: false, className: "da-head__pixel da-partner__body", reducedMotion });
        head.prepend(pixel.element);
      });
      // A dropped request is asked for again; after three misses the pixel portrait keeps the tile.
      let misses = 0;
      img.addEventListener("error", () => {
        if (++misses > 3) { img.remove(); return; }
        const again = setTimeout(() => { if (img.isConnected) img.src = `${picture}${picture.includes("?") ? "&" : "?"}again=${misses}`; }, 800 * misses);
        signal.addEventListener("abort", () => clearTimeout(again), { once: true });
      }, { signal });
      head.append(img);
      return head;
    }
    function partnerTile(row) {
      const id = row.id;
      const usable = dataArenaEntryUsable(row);
      const card = button("da-partner da-partner--tile", "", () => pickFromList(row), signal);
      card.setAttribute("role", "radio");
      card.dataset.partner = id;
      card.dataset.entry = row.entry;
      const art = el("span", "da-partner__frame");
      const head = usable ? headCloseUp(id) : null;
      if (head) card.classList.add("has-head");
      art.append(head ?? portrait(id), el("span", "da-partner__seat"));
      const chosenInst = row.selectedInstance ?? null;
      const name = usable ? (chosenInst?.displayName || partnerName(id)) : t("entry.unknownName");
      card.setAttribute("aria-label", usable ? `${name} · ${t(`entry.${row.entry}`)}` : t("entry.lockedHint"));
      card.append(art, el("strong", "da-partner__name", name), ...(usable ? [partnerMarks(id, 16, row.entry)] : []));
      return card;
    }
    function partnerCard(row) {
      if (gameMode === "RELAY") return partnerTile(row);
      const id = row.id, partner = DATA_ARENA_PARTNERS.find((p) => p.id === id) ?? relayPartner(id);
      const usable = dataArenaEntryUsable(row);
      const card = button("da-partner", "", () => pickFromList(row), signal);
      card.setAttribute("role", "radio");
      card.dataset.partner = id;
      card.dataset.entry = row.entry;
      const art = el("span", "da-partner__frame");
      art.append(portrait(id), el("span", "da-partner__seat"));
      const taxonomy = speciesTaxonomyForId(partner.speciesId);
      const head = el("span", "da-partner__head");
      const chosenInst = row.selectedInstance ?? null;
      const titleText = usable
        ? (chosenInst?.displayName && chosenInst.displayName !== partnerName(id) ? `${chosenInst.displayName} · ${partnerName(id)}` : partnerName(id))
        : t("entry.unknownName");
      head.append(el("strong", "da-partner__name", titleText), entryTag(row.entry));
      if (usable && chosenInst?.trainingTendency) {
        head.append(el("span", "da-entry da-entry--tendency", partnerTendencyText(`tag.${chosenInst.trainingTendency}`)));
      }
      card.append(art, head);
      if (!usable) { card.append(el("span", "da-partner__perk", t("entry.lockedHint"))); return card; }
      if (row.ownedInstances?.length > 1) {
        const picker = el("span", "da-instance-picker");
        picker.setAttribute("aria-label", partnerTendencyText("arena.pickIndividual"));
        for (let idx = 0; idx < row.ownedInstances.length; idx++) {
          const inst = row.ownedInstances[idx];
          const labelParts = [inst.displayName || `${partnerName(id)} #${idx + 1}`];
          if (inst.trainingTendency) labelParts.push(partnerTendencyText(`tag.${inst.trainingTendency}`));
          const pill = button("da-instance-pill", labelParts.join(" · "), (ev) => {
            ev?.stopPropagation?.();
            selectedInstancesBySpecies[row.speciesId] = inst.instanceId;
            rebuildEntryLists();
            pickFromList(entryOf(gameMode, row.id) ?? row);
          }, signal);
          pill.dataset.instanceId = inst.instanceId;
          pill.setAttribute("aria-pressed", String(inst.instanceId === row.instanceId));
          picker.appendChild(pill);
        }
        card.append(picker);
      }
      card.append(taxonomyBadgeRow(taxonomy));
      if (harborLike(gameMode) && partner.canSwim) card.append(el("span", "da-entry da-entry--swim", t("harbor.swim")));
      if (partner.perk) card.append(el("span", "da-partner__perk", t(`perk.${partner.perk}`)));
      const stats = el("span", "da-partner__stats");
      const meter = (label, value, max) => { const line = el("span", "da-meter"); line.append(el("span", "", label)); const bar = el("span", "da-meter__bar"); bar.style.setProperty("--v", Math.min(1, value / max).toFixed(2)); line.append(bar); return line; };
      stats.append(meter(t("stat.hp"), partner.hp, 140), meter(t("stat.laser"), partner.laserDps, 60), meter(t("stat.speed"), partner.speed, 280));
      const own = gameMode === "RELAY" ? arenaKit(id, relayLoadouts[id], kitSizeUi()) : DATA_ARENA_KITS[id];
      const pills = el("span", "da-partner__skills");
      pills.setAttribute("aria-hidden", "true");
      pills.append(...(own?.moves ?? []).map((move) => el("span", "da-pill", moveName(move))),
        ...(own?.ultimate ? [el("span", "da-pill da-pill--ult", `${moveName(own.ultimate)}${gameMode === "RELAY" && (bossStage || specialRecord(own.ultimate) === null) ? ` · ${DATA_ARENA_RELAY.ultimateTp} TP` : ""}`)] : []));
      card.append(stats, pills);
      return card;
    }
    function pickFromList(row) {
      if (!dataArenaEntryUsable(row)) { hint(t("entry.lockedHint")); return; }
      tick();
      const seated = [partnerId, relayReserveId, relayThirdId], from = seated.indexOf(row.id), places = moves.places(squad);
      if (gameMode !== "RELAY") partnerId = row.id;
      else {
        // A partner that already stands in another seat changes places with the chosen one.
        if (from >= 0) seated[from] = seated[fillSeat];
        seated[fillSeat] = row.id;
        [partnerId, relayReserveId, relayThirdId] = seated;
        // Stay on the chosen seat (its moves are open below); move on only while a seat is still empty.
        const empty = seated.findIndex((seatId) => !seatId);
        if (empty >= 0) fillSeat = empty;
        openChips = null;
      }
      const cardOf = () => [...list.children].find((node) => node.dataset.partner === row.id);
      const top = cardOf()?.getBoundingClientRect?.().top;
      refresh();
      if (gameMode !== "RELAY") return;
      // Open move choices close with a pick, above the list: the tapped card stays under the finger.
      const card = cardOf(), jump = (card?.getBoundingClientRect?.().top ?? 0) - (top ?? 0);
      if (top !== undefined && Math.abs(jump) > 1) body.scrollTop += jump;
      if (from >= 0) moves.slide(squad, places);
      else moves.fly(card?.querySelector(".da-head, .da-partner__art"), [...squad.children].find((node) => node.dataset.partner === row.id), panel);
      moves.drop(card?.querySelector(".da-partner__seat"));
    }
    let hintTimer = null;
    const hintLine = el("p", "da-hint");
    hintLine.setAttribute("role", "status");
    hintLine.hidden = true;
    function hint(message) {
      hintLine.textContent = message; hintLine.hidden = false;
      clearTimeout(hintTimer); hintTimer = setTimeout(() => { hintLine.hidden = true; }, 2600);
    }

    /** The three seats keep their nodes: only a seat whose partner changed is drawn again, so the idle bodies never restart. */
    function paintSquad(trio) {
      const tiles = trio.map(([id, seat], index) => {
        const old = squad.children[index];
        if (!old || old.dataset.partner !== (id ?? "")) {
          // A partner that only changed seats does not cheer again.
          const knew = entered; entered = knew && ![...squad.children].some((node) => node.dataset.partner === id);
          const tile = seatTile(id, seat, index); entered = knew; return tile;
        }
        old.setAttribute("aria-pressed", String(fillSeat === index));
        return old;
      });
      if (tiles.some((tile, index) => squad.children[index] !== tile)) squad.replaceChildren(...tiles);
    }
    /** 全部 / 成長體 / 成熟體, shown only when the player has partners of more than one stage. */
    function stageTabs(rows) {
      const stages = [...new Set(rows.map((row) => stageOf(row.id)))].sort((a, b) => a - b);
      const tabs = el("div", "da-stage-tabs");
      if (stages.length < 2) { stageFilter = null; tabs.hidden = true; return tabs; }
      for (const stage of [null, ...stages]) {
        const tab = button("da-chip-btn", stage === null ? t("select.stageAll", { count: rows.length }) : t(`relay.stage.${stage}`), () => {
          if (stageFilter === stage) return;
          stageFilter = stage; tick(); refresh();
          moves.deal(list.children, { step: 18, rise: 12, duration: 180, frame: listFrame() });
          listHead.querySelector('[aria-pressed="true"]')?.focus({ preventScroll: true });
        }, signal);
        tab.setAttribute("aria-pressed", String(stageFilter === stage));
        tabs.appendChild(tab);
      }
      return tabs;
    }

    function refresh() {
      settleTeam();
      root.dataset.mode = gameMode;
      panel.dataset.mode = gameMode;
      music?.setScene(selectDataArenaMusic(gameMode), `arena-select:${gameMode}`);
      eyebrow.textContent = bossStage ? bossDisplayName(campaignCast[0]?.name) : t(`mode.${gameMode}`);
      for (const node of modes.children) node.setAttribute("aria-checked", String(node.dataset.mode === gameMode));
      const relayPage = gameMode === "RELAY";
      intel.hidden = relayPage; summary.hidden = relayPage; squad.hidden = !relayPage;
      eyebrow.hidden = relayPage && !bossStage;
      intel.textContent = relayPage ? '' : t(`intel.${gameMode}`);
      // Owner 2026-12-01 (「場地的話也是每場隨機好了」): the 3v3 trial draws its field at the start of every match.
      maps.hidden = Boolean(campaign) || gameMode !== "RELAY" || (typeof relayTrial !== "undefined" && relayTrial);
      for (const node of maps.children) node.setAttribute("aria-checked", String(node.dataset.map === relayArenaId));
      // The dock: one ace seat in the tournament, the partner plus the fixed harbor mate, or the relay pair.
      const seats = el("div", "da-dock__seats");
      if (gameMode === "TOURNAMENT") seats.append(seatCard(partnerId, "ace"));
      else if (harborLike(gameMode)) {
        const mate = el("article", "da-seat da-seat--mate");
        mate.dataset.seat = "mate";
        const art = el("div", "da-seat__art"); art.appendChild(cast.mate.art?.speciesId ? createActionPortrait({ species: cast.mate.art.speciesId, className: "da-seat__img da-partner__body", lazy: false }).element
          : cast.mate.art ? Object.assign(el("img", "da-seat__img"), { alt: "", src: cast.mate.art.portraitUrl }) : el("span", "da-seat__img da-partner__art--fallback"));
        const body = el("div", "da-seat__body");
        body.append(el("span", "da-seat__label", t("seat.mate")), el("strong", "da-seat__name", cast.mate.name), el("p", "da-matchup", t(gameMode === "SURVIVAL" ? "seat.mateNote.SURVIVAL" : "seat.mateNote")));
        mate.append(art, body);
        seats.append(seatCard(partnerId, "first"), mate);
      } else {
        const trio = [[partnerId, "first"], [relayReserveId, "reserve"], [relayThirdId, "third"]];
        paintSquad(trio);
        dock.dataset.seat = (trio[fillSeat] ?? trio[0])[1];
        const swap = button("da-dock__swap", t("seat.swap"), () => {
          const before = moves.places(squad);
          [partnerId, relayReserveId, relayThirdId] = [relayReserveId, relayThirdId, partnerId]; tick(); refresh(); moves.slide(squad, before);
        }, signal);
        swap.setAttribute("aria-label", t("seat.swapLabel"));
        swap.disabled = !relayReserveId || !relayThirdId;
        const [activeId, activeSeat] = trio[fillSeat] ?? trio[0];
        const kit = seatKit(activeId, activeSeat);
        const kitHead = kit.querySelector(".da-seat-kit__head") ?? kit;
        kitHead.append(swap);
        seats.append(kit);
      }
      const side = el("div", "da-dock__side");
      if (gameMode === "RELAY") {
        // ARENA_PERSONALITY_20261201: the difficulty chips are gone; the AI follows the tamer rank (arenaAiDifficulty).
      }
      const rental = teamIds().some((id) => entryOf(gameMode, id)?.entry === "RENTAL");
      if (rental) side.append(el("p", "da-rental-note", t("entry.rentalHint")));
      // The keys in the dock are made again: the one that held the focus hands it to its successor.
      const held = dock.contains(document.activeElement) ? document.activeElement : null;
      // A chosen move hands the focus back to the key whose choices it stood in.
      const heldSlot = held?.dataset.slot ?? held?.closest(".da-chips__choices")?.dataset.of;
      const heldKey = held?.matches(".da-dock__swap") ? ".da-dock__swap" : heldSlot ? `.da-chips__slots > [data-slot="${heldSlot}"]` : null;
      dock.replaceChildren(seats, side);
      if (heldKey) dock.querySelector(heldKey)?.focus({ preventScroll: true });
      const kitNow = relayPage ? `${teamIds()[fillSeat] ?? ""}${kitOfForm.has(teamIds()[fillSeat]) ? ":burst" : ""}` : null;
      if (entered && relayPage && seatShown !== fillSeat) moves.rise(squad.children[fillSeat]);
      seatShown = fillSeat;
      if (entered && kitNow !== null && kitNow !== kitShown) moves.turn(dock.querySelectorAll(".da-chips__slots > .da-skill"));
      kitShown = kitNow;
      // The list: every partner the mode can use (raised ones lead). In the 3v3 a pick only repaints the marks: the
      // order, the scroll place and the loaded pictures stay.
      const team = teamIds();
      const usableRows = entriesFor(gameMode).filter(dataArenaEntryUsable);
      const rows = relayPage ? usableRows : entriesFor(gameMode);
      const nextKey = relayPage ? rows.map((row) => `${row.id}:${row.entry}`).join() : null;
      if (nextKey === null || nextKey !== listKey) list.replaceChildren(...rows.map(partnerCard));
      listKey = nextKey;
      for (const node of list.children) {
        // A stage tab only hides: building a hundred cards again held a slow phone for half a second.
        node.hidden = relayPage && stageFilter !== null && stageOf(node.dataset.partner) !== stageFilter;
        const seat = team.indexOf(node.dataset.partner), seatKey = seat < 0 ? "" : seat === 2 ? "third" : seat === 1 ? "reserve" : "first";
        if (node.dataset.seat === seatKey) continue;
        node.setAttribute("aria-checked", String(seat >= 0));
        const seatBadgeKey = seat === 2 ? "seat.badge.third" : seat === 1 ? "seat.badge.reserve" : "seat.badge.first";
        node.querySelector(".da-partner__seat").textContent = seat < 0 ? "" : t(gameMode === "RELAY" ? seatBadgeKey : "seat.badge.ace");
        node.dataset.seat = seatKey;
      }
      const fillSeatKey = fillSeat === 2 ? "seat.badge.third" : fillSeat === 1 ? "seat.badge.reserve" : "seat.badge.first";
      listHead.replaceChildren(el("h3", "da-subtitle", relayPage ? t("select.fill", { seat: t(fillSeatKey) }) : t("select.heading")), ...(relayPage ? [stageTabs(usableRows)] : []));
      // The kit list stays for the tournament and harbor kits; relay shows its slots on the seat cards.
      kitPreview.hidden = gameMode === "RELAY";
      if (gameMode !== "RELAY") {
        const kit = DATA_ARENA_KITS[partnerId];
        const rows = [[kitKey(touchActive, "basic"), t(`move.beam.${partnerId}`), t("kit.beam")],
          ...kit.moves.map((id, slot) => [kitKey(touchActive, slot), moveName(id), moveEffect(id)]), [kitKey(touchActive, "ult"), moveName(kit.ultimate), moveEffect(kit.ultimate)]];
        kitPreview.replaceChildren(el("h3", "da-subtitle", t("kit.heading")));
        for (const [key, name, effect] of rows) {
          const row = el("div", "da-kitview__row");
          row.append(el("span", "da-kitview__key", key), el("strong", "", name), el("span", "da-kitview__effect", effect));
          kitPreview.appendChild(row);
        }
      }
      note.hidden = gameMode === "RELAY";
      note.textContent = gameMode === "RELAY" ? t("relay.team", { names: formatList(team.map(partnerName)) }) : gameMode === "TOURNAMENT" ? t("select.rivals", { names: formatList(cast.rivals.map((r) => r.name)) }) : t("select.mate", { name: cast.mate.name });
      const entry = records.get().modes[gameMode] ?? { bestScore: 0, wins: 0, runs: 0 };
      best.textContent = t(gameMode === "TOURNAMENT" ? "select.best.T" : "select.best", { score: entry.bestScore.toLocaleString(), wins: entry.wins, runs: entry.runs });
      goal.textContent = t(entry.runs === 0 ? `goal.first.${gameMode}` : entry.wins === 0 ? `goal.win.${gameMode}` : 'goal.best', {score:entry.bestScore.toLocaleString()});
      start.disabled = gameMode === "RELAY" ? team.length < 3 : !partnerId;
      paintRoomKey?.();
    }
    const actions = el("div", "da-actions");
    const commitSquadChoice = () => {
      partnerPower = withSyncPower(dataArenaPartnerPower(entriesFor(gameMode)));
      records.setLastPartner(partnerId); if (!campaign) { records.setLastMode(gameMode); if(gameMode==="RELAY")records.setRelayTeam(relayReserveId,relayArenaId,relayThirdId); } audio?.play?.("ui");
    };
    const start = button("da-btn da-btn--primary", t("select.start"), () => {
      commitSquadChoice();
      if (roomLink) roomLink.leave(); // a match against the AI: the room is not kept waiting
      // Plan A (PbRank): jump straight into combat once the player has seen the 10-second controls guide.
      if (records.get().briefingSeen) void startMatch();
      else showBriefing();
    }, signal);
    start.dataset.autofocus = "1";
    // Owner 2026-12-01 (「AI觀戰拿掉」): the lobby no longer offers the AI-vs-AI spectate match; the in-match Auto key
    // stays. The spectator engine is kept but unreachable from the lobby.
    const roomKey = roomsOpen ? button("da-btn da-btn--room", "", () => { commitSquadChoice(); showRoom(); }, signal) : null;
    // 連線對戰 → 3v3 競技場 (Owner 2026-12-17): the player came to play a friend, so the room key is the main key.
    const roomFirst = Boolean(roomKey && online?.enterRoom);
    if (roomFirst) { roomKey.classList.add("da-btn--primary"); start.classList.remove("da-btn--primary"); delete start.dataset.autofocus; roomKey.dataset.autofocus = "1"; }
    if (roomKey) { roomKey.dataset.room = "enter"; paintRoomKey = () => { roomKey.hidden = gameMode !== "RELAY"; roomKey.disabled = start.disabled; roomKey.textContent = inRoom() ? t("room.backIn", { code: roomLink.state.code }) : t("room.key"); }; }
    actions.append(...(roomFirst ? [roomKey, start] : [start, ...(roomKey ? [roomKey] : [])]), button("da-btn", t("select.back"), () => close(), signal));
    // The head and the action bar stay put; only the body scrolls, with room
    // under its last card so the bar never covers it.
    const body = el("div", "da-panel__body");
    body.append(modes, intel, maps, dock, listHead, list, kitPreview, summary);
    refresh();
    panel.append(head, squad, body, hintLine, actions);
    showOverlay(panel, life);
    if (gameMode === "RELAY") {
      moves.deal(squad.children, { step: 70, rise: 30, duration: 300 });
      moves.deal([dock, listHead], { delay: 170, step: 50, rise: 16, duration: 240 });
      moves.deal(list.children, { delay: 260, step: 30, frame: listFrame() });
    }
    entered = true;
    // Upright, the moves scroll away under the seats: the chosen tab closes its lower edge once it has let go of them.
    body.addEventListener("scroll", () => squad.classList.toggle("is-loose", body.scrollTop > 6), { passive: true, signal });
  }

  // FIRST_CARD_20261222: the 3v3 card is six pictures with a word each. Every picture is the contour of the real
  // control, with the key that plays it on a keyboard. The burst key is taught when its gauge fills (relay.burst.readyCall).
  const BRIEF_CONTROLS = [
    ["stick", "relay.brief.move", "WASD"], ["attack", "relay.brief.attack", "LMB"], ["skill", "relay.brief.skills", "RMB Q E"],
    ["power", "relay.touch.ult", "R"], ["dash", "relay.brief.dash", "Space"], ["swap", "relay.touch.switch", "X C"]
  ];
  function briefPictures() {
    const list = el("ul", "da-brief");
    list.dataset.input = touchActive ? "touch" : "mouse";
    for (const [kind, label, keys] of BRIEF_CONTROLS) {
      const item = el("li", "da-brief__item"), key = el("span", "da-brief__key");
      item.dataset.control = kind;
      key.appendChild(controlGlyph(kind));
      item.append(key, el("span", "da-brief__name", t(label)));
      if (!touchActive) item.appendChild(el("kbd", "da-brief__kbd", keys));
      list.appendChild(item);
    }
    return list;
  }

  function showBriefing() {
    root.dataset.state = "BRIEF";
    const panel = el("div", "da-panel da-panel--brief");
    const duel = !harborLike(gameMode);
    panel.append(el("h2", "da-title", t("brief.heading")), el("p", "da-goal", bossStage ? (lamp ? "" : campaign.mechanicLabel.rule) : t(gameMode === "RELAY" ? "relay.goal" : duel ? "brief.T.goal" : "brief.goal")));
    const listing = el("ul", "da-controls");
    const lines = duel
      ? (touchActive ? ["brief.T.touch.move", "brief.T.touch.buttons"] : ["brief.T.kb.move", "brief.T.kb.beam", "brief.T.kb.skills", "brief.T.kb.ult", "brief.T.kb.dash", "brief.T.kb.aim", "brief.kb.pause"])
      : (touchActive ? ["brief.touch.move", "brief.touch.aim", "brief.touch.buttons"] : ["brief.kb.move", "brief.kb.aim", "brief.kb.dash", "brief.kb.surge", "brief.kb.ride", "brief.kb.pause"]);
    for (const key of lines) listing.appendChild(el("li", "", t(key)));
    const go = button("da-btn da-btn--primary", t("brief.go"), () => { records.markBriefingSeen(); void startMatch(); }, signal);
    go.dataset.autofocus = "1";
    if (gameMode === "RELAY") panel.append(briefPictures(), ...(bossStage ? [el("p", "da-tips", bossDisplayName(campaignCast[0]?.name))] : []), go);
    else panel.append(listing, el("p", "da-tips", t(duel ? "brief.T.tips" : "brief.tips")), go);
    showOverlay(panel);
  }

  // UPGRADE_PICK_20261229 (Owner: the pick after a win was still the first version and looked like another game). It is
  // built like every other page now: the dotted purple stage, the outlined page title, ticket cards with a pill on the
  // upper edge, the game's own icons and pageMotion.js. The field stays in sight behind it.
  let pickMotion = null;
  function endPick() { pickMotion?.dispose(); pickMotion = null; }
  signal.addEventListener("abort", endPick, { once: true });
  function showLevelUp(options) {
    root.dataset.state = "LEVEL";
    releaseInputs();
    endPick();
    const motion = pickMotion = createPageMotion({ reduced: reducedMotion });
    const panel = el("div", "da-panel da-panel--level"), openedAt = performance.now();
    const snap = sim.getSnapshot(), tournament = snap.tournament;
    const head = el("div", "da-pick__head"), title = el("h2", "da-title");
    // "You advance! Choose an upgrade": the shout is the title, the rest stands beside it.
    const [, shout, ask] = /^(.*?[！!])\s*(.+)$/.exec(t(campaign || tournament ? "bracket.heading" : "level.heading")) ?? [null, t("level.heading"), ""];
    title.append(el("span", "da-pick__shout", shout), document.createTextNode(" "), el("span", "da-pick__ask", ask));
    head.append(title);
    if (campaign || tournament) {
      const steps = campaign
        ? campaignTeam.map((rival, index) => ({ name: campaignCast[index]?.name ?? "", speciesId: rival.speciesId, done: index < (snap.relay?.enemyIndex ?? 0), next: index === (snap.relay?.enemyIndex ?? 0) }))
        : tournament.order.map((rivalId, index) => ({ name: rivalName(rivalId), speciesId: null, done: tournament.results.some((entry) => entry.round === index && entry.won), next: index === tournament.round + 1 }));
      const team = snap.relay?.rivalTeam;
      const bracket = el("ol", "da-bracket");
      steps.forEach((step, index) => {
        // Who fell is what the fight says: the rival also swaps, so the order alone does not tell.
        const down = team?.[index] ? team[index].hp <= 0 : step.done;
        const item = el("li", `da-bracket__step${down ? " is-done" : ""}${step.next ? " is-next" : ""}`);
        if (step.speciesId) {
          const face = el("span", "da-pick__face");
          setActionPortrait(face, step.speciesId, { still: true, lazy: false, snug: true, centred: true, crop: 1.12 });
          item.append(face);
        }
        item.append(el("span", "da-pick__who", down ? t("bracket.done", { name: step.name }) : step.next ? t("bracket.next", { name: step.name }) : step.name));
        bracket.appendChild(item);
      });
      head.append(bracket);
    }
    panel.append(head);
    const cards = el("div", "da-cards");
    let picked = false;
    options.forEach((id, index) => {
      const upgrade = dataArenaUpgrade(id);
      const [name, effect = ""] = t(`up.${id}`).split(/\s*[｜|]\s*/);
      const preview = previewDataArenaUpgrade(sim.getState().upgrades, id);
      const card = button(`da-card da-card--${upgrade.track.toLowerCase()}`, "", () => {
        // A tap still meant for the fight must not pick a card.
        if (picked || performance.now() - openedAt < 350 || root.dataset.state !== "LEVEL" || !sim.choose(id)) return;
        replayRecorder?.pick(id);
        picked = true;
        for (const control of cards.children) control.disabled = true;
        audio?.play("ui");
        card.classList.add("is-picked");
        const close = () => {
          if (signal.aborted || pickMotion !== motion) return;
          endPick();
          if (sim.getState().mode === "PLAY") { hideOverlay(); root.dataset.state = "PLAY"; if (document.hidden) togglePause(true); }
        };
        // The chosen card comes forward, the others fall away, then the fight goes on.
        if (motion.reduced) { close(); return; }
        motion.take(card, [...cards.children].filter((other) => other !== card), panel).then(close);
      }, signal);
      card.dataset.upgrade = id;
      card.dataset.look = PICK_LOOKS[id]?.look ?? upgrade.track.toLowerCase();
      const art = el("span", "da-pick__art"), picture = el("img", "da-pick__icon");
      picture.src = PICK_LOOKS[id]?.icon ?? PICK_ICON; picture.alt = ""; picture.addEventListener("error", () => picture.remove(), { once: true });
      art.append(picture);
      // "+20%" large, what it is for in small.
      const figure = /[+−×-]?\s?\d+(?:\.\d+)?%?/.exec(effect)?.[0]?.trim() ?? "";
      const what = figure ? effect.replace(figure, " ").replace(/\s+/g, " ").trim() : effect;
      card.classList.toggle("has-figure", Boolean(figure));
      card.append(el("span", "da-card__track", name), art);
      if (figure) card.append(el("strong", "da-card__figure", figure));
      card.append(el("span", "da-card__effect", what));
      const rank = el("span", "da-card__rank");
      if (Number.isFinite(upgrade.max)) {
        for (let level = 1; level <= upgrade.max; level++) rank.append(el("i", level <= preview.before ? "is-on" : level === preview.after ? "is-new" : ""));
      }
      card.append(rank);
      card.setAttribute("aria-label", [`${name}: ${effect}`, Number.isFinite(upgrade.max) ? t("level.change", { before: preview.before, after: preview.after, max: upgrade.max }) : t("level.healNow")].join(", "));
      if (!touchActive) card.append(el("span", "da-card__key", String(index + 1)));
      if (index === 0) card.dataset.autofocus = "1";
      cards.appendChild(card);
    });
    panel.appendChild(cards);
    showOverlay(panel, null, false);
    motion.sweep(overlay);
    motion.title(title);
    motion.deal(head.querySelectorAll(".da-bracket__step"), { delay: 120, step: 60 });
    motion.deal(cards.children, { delay: 180, step: 80 });
    [...cards.children].forEach((card, index) => {
      const icon = card.querySelector(".da-pick__icon");
      motion.slam(card.querySelector(".da-card__figure"), { delay: 520 + index * 80 });
      motion.idle(icon, card.dataset.look, { delay: 700 + index * 160 });
      motion.shine(card, { delay: 900 + index * 420 });
    });
  }

  function togglePause(force = null) {
    if (qualityReloading) return;
    if (typeof onlineMatch !== "undefined" && onlineMatch) { if (root.dataset.state === "PLAY") toggleOnlineMenu(); return; }
    const next = force ?? root.dataset.state !== "PAUSE";
    if (next && root.dataset.state === "PLAY") {
      paused = true; root.dataset.state = "PAUSE"; releaseInputs(); audio?.suspend(); showPause();
    } else if (!next && root.dataset.state === "PAUSE") {
      paused = false; hideOverlay(); root.dataset.state = sim?.getState().mode === "LEVEL_UP" ? "LEVEL" : "PLAY"; accumulator = 0;
      if (voiceHeld) audio?.cue?.('HOLD');
      if (root.dataset.state === "LEVEL") showLevelUp(sim.getState().offer);
    }
  }
  function showPause() {
    const panel = el("div", "da-panel da-panel--pause");
    panel.appendChild(el("h2", "da-title", t("pause.heading")));
    const resume = button("da-btn da-btn--primary", t("pause.resume"), () => togglePause(false), signal);
    resume.dataset.autofocus = "1";
    const shakeToggle = button("da-btn da-toggle", formatPair(t("pause.shake"), t(shake ? "pause.on" : "pause.off")), () => {
      if (reducedMotion) return;
      shake = !shake; records.setSettings({ shake }); scene?.setShake(shake);
      shakeToggle.textContent = formatPair(t("pause.shake"), t(shake ? "pause.on" : "pause.off"));
    }, signal);
    shakeToggle.disabled = reducedMotion;
    const qualityToggle = button("da-btn da-toggle", formatPair(t("pause.quality"), t(`pause.quality.${quality}`)), async () => {
      if(qualityReloading||signal.aborted)return;
      qualityReloading=true;
      const controls=[...panel.querySelectorAll('button:not(.da-btn--quiet)')].map(control=>[control,control.disabled]);
      for(const[control]of controls)control.disabled=true;
      try{
      quality = quality === "high" ? "low" : "high"; records.setSettings({ quality });
      scene?.dispose();scene=null;
      await interactionArt?.dispose();interactionArt=null;
      const scopedQualityPIXI = typeof createPixiAssetScope === "function" ? createPixiAssetScope(stage.PIXI, href, { signal }) : stage.PIXI;
      if (environment) {
        // A quality change swaps environment pixels as well as renderer scale.
        // The paused scene releases its objects before its textures are unloaded.
        scene?.dispose(); scene = null;
        await environment.dispose(); environment = null;
        try { environment = await loadDataArenaEnvironment({ PIXI: scopedQualityPIXI, renderer:stage.app.renderer, map: sim.grid.map, quality, href, signal }); }
        catch (error) { if (!signal.aborted) console.warn("DATA_ARENA_ENVIRONMENT_FALLBACK", error?.message); }
        if (signal.aborted) { await environment?.dispose(); environment = null; return; }
      }
      try{interactionArt=await loadDataArenaInteractionArt({PIXI:scopedQualityPIXI,map:sim.grid.map,quality,href,signal});}
      catch(error){if(!signal.aborted)console.warn("DATA_ARENA_INTERACTION_ART_FALLBACK",error?.message);}
      if(signal.aborted){await interactionArt?.dispose();interactionArt=null;return;}
      mountScene();
      qualityToggle.textContent = formatPair(t("pause.quality"), t(`pause.quality.${quality}`));
      }finally{
        qualityReloading=false;
        if(!signal.aborted)for(const[control,disabled]of controls)control.disabled=disabled;
      }
    }, signal);
    const touchLayoutToggle = button("da-btn da-toggle", formatPair(t("pause.touchLayout"), t(`pause.touchLayout.${touchLayout}`)), () => {
      const idx = DATA_ARENA_TOUCH_LAYOUTS.indexOf(touchLayout);
      touchLayout = DATA_ARENA_TOUCH_LAYOUTS[(idx + 1) % DATA_ARENA_TOUCH_LAYOUTS.length];
      root.dataset.touchLayout = touchLayout;
      records.setSettings({ touchLayout });
      touchLayoutToggle.textContent = formatPair(t("pause.touchLayout"), t(`pause.touchLayout.${touchLayout}`));
    }, signal);
    const row = el("div", "da-actions da-actions--column");
    row.append(resume, shakeToggle, qualityToggle, touchLayoutToggle,
      button("da-btn", t("pause.restart"), () => { hideOverlay(); void startMatch({ spectator: spectatorMode }); }, signal),
      button("da-btn da-btn--quiet", t("pause.exit"), () => close(), signal));
    panel.appendChild(row);
    if (reducedMotion) panel.appendChild(el("p", "da-note", t("pause.motionNote")));
    showOverlay(panel);
  }

  let lastCampaignOutcome = null;
  /** What a Journey stage earned, as the result card's plain data. */
  function campaignCard(outcome) {
    // A harder gatekeeper gives no stars: its name is stamped instead (BOSS_TIERS_20261220).
    const tier = outcome.stars === null, [said, ...earned] = outcome.lines ?? [];
    // After the stage's own line comes the best so far; a stage never won has none to tell (Owner 2026-12-24).
    if (!tier && !outcome.stars && !outcome.best) earned.shift();
    return { stars: outcome.stars, stamp: tier ? outcome.stamp ?? null : null, caption: said || null, chips: earned.map((text) => ({ text, tone: "gold" })), extra: outcome.nodes ?? [] };
  }
  /** The party of this match for the card: its own bodies, each with its EXP row when it has one. */
  function resultParty(syncPanel = null) {
    const rows = new Map([...(syncPanel?.node.querySelectorAll(".cm-sync-row") ?? [])].map((row) => [row.dataset.instanceId, row]));
    const notes = el("div", "cm-rc__notes");
    const party = teamIds().map((id) => {
      const row = rows.get(entryOf(gameMode, id)?.instanceId) ?? null;
      row?.querySelector(".cm-sync-row__face")?.remove();
      // Long cards (a breakthrough, a full level) read across the card, not inside one narrow column.
      const said = [...(row?.querySelectorAll(".cm-sync-breakthroughs, .cm-sync-row__overflow") ?? [])].filter(node => node.childElementCount || node.textContent);
      if (said.length) { const note = el("div", "cm-rc__note"); note.append(el("b", "", partnerName(id)), ...said); notes.append(note); }
      return { key: id, species: partnerArt(id)?.speciesId ?? null, name: partnerName(id), growth: row };
    });
    return { party, notes: notes.childElementCount ? notes : null };
  }
  function dropResultCard() { resultCard?.dispose(); resultCard = null; }
  function buildResultCard(panel, options) {
    dropResultCard();
    resultCard = createResultCard({ ...options, titleClass: "da-title", reducedMotion, doc: document });
    panel.append(resultCard.element);
    return resultCard;
  }

  // These tiers are unlocked after the main line. Replay the existing
  // stage and chapter without a second chapter claim or a second knock.
  async function playRescueEnding({partnerId:id}) {
    const lost=()=>signal.aborted || stage?.contextLost || !stage?.app.ticker.started;
    if(lost()) return;
    LAMP_SEEN.rescue=true;
    const entry=entryOf('RELAY',id);
    const owned=progress?.ownedInstances?.find(p=>p.instanceId===entry?.instanceId);
    const member=cast.partners.find(p=>p.partnerId===id);
    const params={partner:owned?.displayName || member?.name || '', tamer:progress?.trainerName ?? '',
      partnerSpecies:Number(member?.speciesId?.slice(8))};
    const prior=root.style.visibility;
    root.inert=true;
    try {
      const [{createStoryVnDirector},{storyStageScene},{playStoryVnCue}]=await Promise.all([
        import('../presentation/story/storyVnDirector.js'),import('../data/storyStages.js'),import('../presentation/story/storyVnAudio.js')
      ]);
      if(lost()) return;
      root.style.visibility='hidden';
      const output=()=>audioBus?.output('sfx');
      endingDirector=createStoryVnDirector({ticker:stage.app.ticker,locale:getLocale(),reducedMotion,speciesName,
        output,music,cue:name=>playStoryVnCue(name,output())});
      const after=await endingDirector.playScene({id:'6-6:after',stageId:'6-6',part:'after',title:campaign.title,
        beats:storyStageScene('6-6','after')},params);
      if(after.outcome==='completed' && !lost()) await endingDirector.play('vn3-c6',params);
    } catch(error) { console.warn('Journey ending unavailable',error); }
    finally {
      endingDirector=null;
      root.inert=false;
      root.style.visibility=prior;
      if(!signal.aborted) music?.setScene('victory',`arena-result:${matchId}`);
    }
  }
  function showResult(fromReplay = false) {
    rescuePanel?.sheet.remove();
    rescuePanel=null;
    if (bossStage) scene?.retireBoss?.();
    if (!fromReplay) {
      result = sim.getState().result;
      if (replayRecorder) { lastReplay = replayRecorder.finalize(result); replayRecorder = null; }
    }
    const wasSpectator = spectatorEverUsed;
    const skipScoring = fromReplay || wasSpectator;
    spectatorMode = false;
    spectatorSpeed = 1;
    clearReplayUi();
    clearSpectatorUi();
    scene?.setSpectator?.(false);
    replayPlayer = null;
    root.dataset.state = "RESULT";
    root.dataset.outcome = result.outcome;
    releaseInputs();
    audio?.suspend();
    const { newBest, saved, rankUpdate } = skipScoring ? { newBest: false, saved: null, rankUpdate: null } : records.recordResult(result);
    // P0 (2026-11-21): settle rewards onto the exact selected owned instanceIds (never silently fall back to first-of-species).
    const snap = sim.getSnapshot?.() ?? null;
    const partyIds = fighterInstances();
    // Cyber Gachapon: the host settles a win like an AI match (a ticket 60% of the time, a cup 2-4 more) and
    // spends an armed bounty beacon on it (Owner 2026-11-10).
    let gachaTickets = 0;
    // A replay ends on the card its own fight earned.
    let campaignOutcome = fromReplay ? lastCampaignOutcome : null;
    if (!skipScoring && campaign && typeof onCampaignResult === "function") {
      try { campaignOutcome = rescueWin ?? (lockSettled ? null : onCampaignResult({ outcome: result.outcome, timeSeconds: result.timeSeconds, fainted: result.relayFainted ?? 0 })); } catch { campaignOutcome = null; }
    }
    lastCampaignOutcome = campaignOutcome;
    if (!skipScoring && !campaign && result.outcome === "VICTORY" && typeof onVictory === "function") {
      try { gachaTickets = onVictory({ tournament: Boolean(result.tournament), partyIds })?.granted ?? 0; } catch { gachaTickets = 0; }
    }
    // Sync EXP for the ranch partners that fought; the host settles it into the save.
    let syncPanel = null;
    if (!skipScoring && typeof onSyncResult === "function") {
      try {
        const record = onSyncResult({ instanceIds: fighterInstances(), won: result.outcome === "VICTORY", attemptId: `arena:${matchId}` });
        syncPanel = record && typeof syncPanelFor === "function" ? syncPanelFor(record) : null;
      } catch { syncPanel = null; }
    }
    // The staked contract settles on this result: downs are relay partners left at 0 HP.
    let sponsorResult = null;
    if (!skipScoring && staked?.ok) {
      const downs = (snap?.relay?.team ?? []).filter((member) => member.hp <= 0).length;
      try { sponsorResult = sponsor.settle({ won: result.outcome === "VICTORY", partnerDowns: downs, seconds: result.timeSeconds, partyIds }); } catch { sponsorResult = null; }
      staked = null;
    }
    const best = records.get().modes[result.mode]?.bestScore ?? records.get().bestScore;
    const rescue=sim.getState().relay?.boss?.rescue, rescueAhead=!!rescue && !skipScoring && !rescue.skipped;
    // After the true ending the victory jingle plays once, when the ending is over (playRescueEnding).
    if (!rescueAhead) music?.setScene(result.outcome === "VICTORY" ? "victory" : "defeat", `arena-result:${matchId}`);
    const panel = el("div", `da-panel da-panel--result da-result--${result.outcome.toLowerCase()}`);
    const cup = result.tournament, won = result.outcome === "VICTORY";
    // Owner 2026-12-24: one small card -- the verdict, the party playing its result pose, its EXP, one row of
    // chips, the keys. What only fed the score (kills, chains, cheers) is not read out any more.
    const stage3 = campaignOutcome ? campaignCard(campaignOutcome) : { stars: null, stamp: null, caption: null, chips: [], extra: [] };
    const chips = [{ text: t("result.time", { time: formatTime(result.timeSeconds) }) }], extra = [];
    if (result.survival) chips.unshift({ text: t("survival.rank", { rank: result.survival.rank, of: result.survival.of }), tone: "gold", data: { rank: String(result.survival.rank) } });
    if (!campaignOutcome) chips.push({ text: `${t("result.score")} ${result.score.toLocaleString()}` });
    if (newBest && !campaignOutcome) chips.push({ text: t("result.newBest"), tone: "gold" });
    if (rankUpdate) {
      const tier = t(`rank.${rankUpdate.after.id}`), icon = withGameIcon(el("span", "cm-rc__chip-icon"), rankUpdate.after.badge, 20);
      chips.push({ text: `${tier} ${rankUpdate.rpDelta >= 0 ? "+" : ""}${rankUpdate.rpDelta}\u00a0RP`, tone: rankUpdate.rpDelta < 0 ? "down" : rankUpdate.rpDelta > 0 ? "up" : "plain", icon, data: { rankTier: rankUpdate.after.id } });
      if (rankUpdate.promoted) chips.push({ text: t("rank.promoted", { tier }), tone: "gold" });
      if (rankUpdate.streak >= 2) chips.push({ text: t("rank.streak", { streak: rankUpdate.streak }), tone: "gold" });
    }
    if (cup) {
      const rounds = el("ol", "da-bracket da-bracket--result");
      for (const entry of cup.results) {
        rounds.appendChild(el("li", `da-bracket__step${entry.won ? " is-done" : " is-lost"}`,
          t("result.rounds", { name: rivalName(entry.rivalId), state: t(entry.won ? "result.roundWon" : "result.roundLost"), time: formatTime(entry.seconds) })));
      }
      extra.push(rounds);
    }
    if (gachaTickets > 0) chips.push({ text: `+${gachaTickets}`, tone: "gold", icon: gachaTicketImage("cm-gacha-drop-ticket"), data: { gachaTickets: String(gachaTickets) } });
    if (sponsorResult?.ok) chips.push({ text: sponsorResult.met ? uiText("SPONSOR_WON", { bits: sponsorResult.payout }) : uiText("SPONSOR_LOST", { bits: sponsorResult.stake }),
      tone: sponsorResult.met ? "gold" : "down", data: { met: String(sponsorResult.met) } });
    if (syncPanel) signal.addEventListener("abort", () => syncPanel.dispose(), { once: true });
    const leave = () => { syncPanel?.dispose(); dropResultCard(); };
    const actions = el("div", "da-actions");
    const retry = button("da-btn da-btn--primary", t(wasSpectator ? "spectator.rematch" : "result.retry"), () => { leave(); void startMatch({ spectator: wasSpectator }); }, signal);
    retry.dataset.autofocus = "1";
    if (gameMode === "RELAY" && lastReplay?.totalSteps > 0) {
      actions.appendChild(button("da-btn da-btn--replay", t("replay.watch"), () => { leave(); startReplay(lastReplay); }, signal));
    }
    actions.append(retry, button("da-btn", t("room.team"), () => { leave(); spectatorEverUsed = false; void releaseMatch({ keepCast: true, keepEffects: true, keepAudio: true }); showSelect(); }, signal), button("da-btn da-btn--quiet", campaign?.exitLabel?.() ?? t("result.exit"), () => close(), signal));
    if (!skipScoring && !saved) extra.push(el("p", "da-fineprint", t("result.recordOff")));
    if (wasSpectator) extra.push(el("p", "da-note", t("spectator.resultNote")));
    const { party, notes } = resultParty(syncPanel);
    const verdict = t(`result.${result.outcome}`);
    const card = buildResultCard(panel, { won, title: wasSpectator ? `${t("spectator.resultTitle")} · ${verdict}` : cup ? (won ? t("result.champion") : t("result.out", { round: cup.reachedRound })) : verdict,
      stars: stage3.stars, stamp: stage3.stamp, caption: stage3.caption, chips: [...stage3.chips, ...chips], party, extra: [notes, ...stage3.extra, ...extra], actions });
    // The word and the bodies first, then the bars fill.
    const reveal = () => { showOverlay(panel); card.play(); syncPanel?.play(); };
    if(rescueAhead) {
      void playRescueEnding(rescue).finally(()=>{
        if(!signal.aborted && root.dataset.state==='RESULT') reveal();
      });
      return;
    }
    // A short beat so the crowd reaction and the last hit read before the panel.
    setTimeout(() => { if (!signal.aborted && root.dataset.state === "RESULT") reveal(); }, 900);
  }

  // ------------------------------------------------------------------ online 3v3 by room number (ONLINE_ARENA_3V3_20261217)
  const roomsOpen = Boolean(online?.server) && !campaign && relayTrial;
  // Shown here as "you" when the player has no name yet; the other device is sent no name and shows its own word for a rival.
  const myTamerName = String(online?.tamerName ?? "").replace(/[\p{C}\s]+/gu, " ").trim().slice(0, 16), myRoomName = myTamerName || t("room.you");
  let roomLink = null, onlineMatch = null, paintRoomKey = null, onlineWaitSince = 0, onlineWaitKind = null;
  const onlineNotice = el("p", "da-online-wait"); onlineNotice.hidden = true; onlineNotice.setAttribute("role", "status");
  root.appendChild(onlineNotice);
  const inRoom = () => ["ROOM", "LOST"].includes(roomLink?.state.phase);
  /** Who sits opposite: a name to show and three partners that exist in this build, or why not. */
  function readPeer(hello) {
    const name = (typeof hello?.name === "string" ? hello.name.replace(/[\p{C}\s]+/gu, " ").trim().slice(0, 16) : "") || t("room.guest");
    if (!hello) return { name, team: null, problem: null };
    if (hello.v !== ARENA_NET_VERSION) return { name, team: null, problem: "VERSION" };
    const team = readArenaLoadout(hello.team);
    return { name, team, problem: team ? null : "TEAM" };
  }
  const partnerLookOfEntry = id => { const instanceId = (entryOf("RELAY", id) ?? entryOf(gameMode, id))?.instanceId ?? null;
    try { return instanceId ? partnerLookOf(gradeOf?.(instanceId) ?? null, starOf?.(instanceId) ?? 1) : null; } catch { return null; } };
  const myHello = () => {
    const team = relayTeamIds(partnerId, relayReserveId, relayThirdId);
    return { v: ARENA_NET_VERSION, name: myTamerName, team: arenaLoadout({ teamIds: team, relayLoadouts, partnerPower, relayProfiles: relayProfilesOf(), tacticalArt: tacticalArtPref,
      looks: Object.fromEntries(team.map(id => [id, partnerLookOfEntry(id)])),
      relayBurstPlans: Object.fromEntries(team.map(id => [id, relayBurstPlanOf(id)]).filter(([, plan]) => plan)) }) };
  };
  function hearRoom({ type, result: called, wasPlaying }) {
    if (signal.aborted) return;
    paintRoomKey?.();
    if ((type === "go" || type === "back") && onlineMatch && document.hidden) roomLink.away(true);
    if (type === "go" && onlineMatch) onlineMatch.began = true;
    if (type === "start") {
      const { seat, seed: roomSeed, peer, code, match } = roomLink.state, { name, team } = readPeer(peer?.hello);
      if (!team) { leaveRoom(); return; }
      onlineMatch = { seat, seed: roomSeed, code, match, name, team, began: false, sync: null, result: null };
      void startMatch();
    } else if (type === "result" || (type === "closed" && wasPlaying)) {
      if (!onlineMatch) return;
      const result = called ?? { winner: "peer", reason: "LOST" }, { seat, seed: roomSeed, code, match, began, team } = onlineMatch, seconds = began ? sim?.getState().time ?? 0 : 0;
      if (onlineMatch.sync && root.dataset.state === "PLAY" && result.reason !== "LOAD") { onlineMatch.result = result; onlineMatch.sync.end(result); if (!overlay.hidden) hideOverlay(); }
      else { dropOnlineMatch(); showRoom({ note: t(result.reason === "LEFT" || result.reason === "LOST" ? "room.gone" : "room.loadFailed") }); }
      // The record of the match (SERVER_RECORDS_20261224): told as soon as it is called, and nobody waits for it.
      online.onMatch?.({ code, seed: roomSeed, match, seat, began, result, seconds, team: relayTeamIds(partnerId, relayReserveId, relayThirdId), rivalTeam: team.ids });
    }
  }
  /** Puts down an online match that will not be played on, loading or not. */
  function dropOnlineMatch() {
    if (!onlineMatch) return;
    const owner = matchLoad; matchLoad = null; startingMatch = false; resumeAfterRotate = null;
    onlineMatch.sync?.dispose(); onlineMatch = null; onlineNotice.hidden = true; onlineWaitSince = 0;
    owner?.cancel();
    void releaseMatch({ keepCast: !owner, keepEffects: !owner, keepAudio: true });
  }
  function leaveRoom(note = null) {
    dropOnlineMatch(); roomLink?.leave();
    if (signal.aborted) return;
    if (typeof note === "string") showRoom({ note }); else showSelect();
  }
  function showRoom({ note = null, ready = false } = {}) {
    if (onlineMatch) dropOnlineMatch();
    if (!roomLink) { roomLink = createArenaRoomLink({ server: online.server }); roomLink.subscribe(hearRoom); }
    leaveSelect();
    const life = selectLife = new AbortController(); // the room page's own: its light and its listeners end with it
    root.dataset.state = "ROOM";
    roomLink.hello(myHello());
    if (ready) roomLink.ready(true);
    const roomPanel = createArenaRoomPanel({ link: roomLink, t, el, button, signal: life.signal, myName: myRoomName, myTeam: relayTeamIds(partnerId, relayReserveId, relayThirdId), readPeer, portrait, partnerName, note,
      onTeam: () => { roomLink.hello(null); showSelect(); }, onLeave: () => leaveRoom() });
    showOverlay(roomPanel.element, life);
  }
  function paintOnlineWait(wait) {
    const now = performance.now();
    if (!wait || root.dataset.state !== "PLAY") { onlineWaitSince = 0; onlineWaitKind = null; if (!onlineNotice.hidden) onlineNotice.hidden = true; return; }
    // Another reason is another wait: its countdown starts from the top.
    if (wait !== onlineWaitKind) { onlineWaitKind = wait; if (!onlineNotice.hidden) onlineWaitSince = now; }
    onlineWaitSince ||= now;
    if (now - onlineWaitSince < 350) return; // a hiccup is not worth a word
    const text = t(`online.wait.${wait}`, { n: Math.max(0, Math.ceil(20 - (now - onlineWaitSince) / 1000)) });
    if (onlineNotice.textContent !== text) onlineNotice.textContent = text;
    onlineNotice.hidden = false;
  }
  // The other player cannot be paused: the menu opens over the running match.
  function toggleOnlineMenu() {
    if (!overlay.hidden) { hideOverlay(); return; }
    releaseInputs();
    const panel = el("div", "da-panel da-panel--pause");
    const resume = button("da-btn da-btn--primary", t("pause.resume"), hideOverlay, signal); resume.dataset.autofocus = "1";
    const row = el("div", "da-actions da-actions--column");
    // While the other one still loads there is no fight to give up: the way out is to leave the room.
    const loading = roomLink.state.phase === "LOADING";
    row.append(resume, button("da-btn da-btn--quiet", t(loading ? "room.leave" : "online.giveUp"), () => { hideOverlay(); if (roomLink.state.phase === "LOADING") leaveRoom(); else roomLink.claim({ reason: "GIVE_UP" }); }, signal));
    panel.append(el("h2", "da-title", t("online.menu")), el("p", "da-note", t("online.menuNote")), row);
    showOverlay(panel);
  }
  function showOnlineResult() {
    const { name, team, result: called } = onlineMatch;
    result = sim.getState().result;
    root.dataset.state = "RESULT"; root.dataset.outcome = result.outcome;
    releaseInputs(); audio?.suspend();
    music?.setScene(result.outcome === "VICTORY" ? "victory" : "defeat", `arena-result:${matchId}`);
    const panel = el("div", `da-panel da-panel--result da-panel--online da-result--${result.outcome.toLowerCase()}`);
    const { relay, player: active } = sim.getState(), mine = relay.team.map((member, i) => (i === relay.active ? active.hp : member.hp) > 0), theirs = relay.rivals.map(member => member.hp > 0);
    const left = (alive) => alive.filter(Boolean).length;
    // Your three stand on the card's stage; the other side is one row: the name, its faces, who is still up.
    const rival = el("div", "da-room__card da-rc-rival"), faces = el("div", "da-room__faces");
    team.ids.forEach((id, i) => { const face = el("span", "da-room__face"); face.title = partnerName(id); if (theirs[i] === false) face.dataset.down = "1"; face.append(portrait(id, "da-partner__art", { still: true, snug: true })); faces.append(face); });
    rival.append(el("span", "da-room__vs", "VS"), el("strong", "da-room__name", name), faces);
    const why = called?.winner === "me" ? `online.won.${called.reason}` : called?.winner === "peer" ? `online.lost.${called.reason}` : null;
    const actions = el("div", "da-actions");
    const again = button("da-btn da-btn--primary", t("online.again"), () => { dropResultCard(); showRoom({ ready: inRoom() }); }, signal); again.dataset.autofocus = "1";
    actions.append(again, button("da-btn", t("room.team"), () => { dropResultCard(); roomLink.hello(null); dropOnlineMatch(); showSelect(); }, signal), button("da-btn da-btn--quiet", t("room.leave"), () => { dropResultCard(); leaveRoom(); }, signal));
    const card = buildResultCard(panel, { won: result.outcome === "VICTORY", title: t(`result.${result.outcome}`), party: resultParty().party, actions, extra: [rival],
      caption: why && ["GIVE_UP", "LEFT", "LOST"].includes(called.reason) ? t(why, { name }) : t("online.friendly"),
      chips: [{ text: `${left(mine)} : ${left(theirs)}`, tone: "gold" }, { text: t("result.time", { time: formatTime(result.timeSeconds) }) }] });
    setTimeout(() => { if (!signal.aborted && root.dataset.state === "RESULT" && onlineMatch) { showOverlay(panel); card.play(); } }, 900);
  }

  // ------------------------------------------------------------------ teardown
  let closed = false;
  async function close() {
    if (closed) return;
    closed = true;
    const owner = matchLoad; matchLoad = null; startingMatch = false;
    owner?.cancel();
    if (typeof roomLink !== "undefined" && roomLink) { onlineMatch?.sync?.dispose(); onlineMatch = null; roomLink.leave(); }
    lifetime.abort();
    // Let the arena's textures and canvases go before the next screen loads
    // (iOS 2026-11-16: arena -> story stacked both peaks). Capped, so a stuck
    // release never keeps the player in the arena.
    const released = Promise.allSettled([releaseArenaResource(cutIn), releaseMatch()]);
    const capped = typeof setTimeout === "function"
      ? new Promise(resolve => { const id = setTimeout(resolve, 1500); void released.then(() => { clearTimeout(id); resolve(); }); })
      : released;
    await capped;
    if (typeof releasePbMoveParts === "function") releasePbMoveParts();
    root.remove();
    document.documentElement.classList.remove("da-open");
    if (qa) delete globalThis.__dataArenaQA;
    onExit();
  }

  if (qa) {
    // Read-only observation for automated browser QA; it cannot drive the match.
    globalThis.__dataArenaQA = Object.freeze({
      snapshot: () => (sim ? sim.getSnapshot() : null),
      events:()=>JSON.parse(JSON.stringify(qaRecentEvents)),
      state: () => root.dataset.state,
      spectator: () => ({ active: spectatorMode, speed: spectatorSpeed, everUsed: spectatorEverUsed }),
      online: () => roomLink ? { ...roomLink.state, waiting: onlineMatch?.sync?.waitingFor() ?? null, lag: onlineMatch?.sync?.lag ?? null } : null,
      diagnostics: () => {
        const sorted = [...frameCost].sort((a, b) => a - b);
        return { frameFault: frameFault ? String(frameFault.message ?? frameFault) : null, tickerListeners: stage?.app.ticker.count ?? null, scene: scene?.getDiagnostics() ?? null, stage: stage?.getDiagnostics() ?? null, bundles: [...bundles.keys()],
          arenaUpdateMs: sorted.length ? { median: sorted[Math.floor(sorted.length / 2)], p95: sorted[Math.floor(sorted.length * 0.95)] } : null };
      },
      worldToScreen: (x, y) => (scene ? scene.worldToScreen(x, y) : null),
      // Loopback review only (Journey zones, 2026-11-10): end the current relay wave so the
      // between-wave buff pick and the stage result can be checked. Public hosts never get it.
      ...(["localhost", "127.0.0.1", "[::1]", "::1"].includes(globalThis.location?.hostname) ? { endRelayWave: () => {
        const state = sim?.getState(); if (!state?.relay || !state.rivals[0]) return false; state.rivals[0].hp = 0; return true; },
        // Move filming (combat-skill polish workflow): stage caster and dummy, freeze the clock,
        // cast one move, then step the world a fixed slice at a time and shoot each frame.
        setControlMode: (mode) => sim?.setControlMode?.(mode) ?? null,
        review: Object.freeze({
          stage({ moveId = null, ultimate = false, px = null, py = null, rx = null, ry = null } = {}) {
            const st = sim?.getState(); if (!st || !st.player || !st.rivals?.[0]) return false;
            if (!st.reviewPuppetRivals) sim.reviewHoldRivals?.(true);
            const rival = st.rivals.find((r) => r.active && r.hp > 0) ?? st.rivals[0];
            if (Number.isFinite(px)) { st.player.x = px; st.player.y = py; }
            if (Number.isFinite(rx)) { rival.x = rx; rival.y = ry; }
            st.player.vx = st.player.vy = st.player.kbx = st.player.kby = 0; rival.vx = rival.vy = rival.kbx = rival.kby = 0;
            rival.hp = rival.maxHp = 99999; st.player.cast = null; st.player.recovery = 0;
            // A clean stage: no shot, zone, beam or warning left over from the live match.
            for (const body of [st.player, rival]) { body.lunge = null; body.beam = null; body.cast = null; body.recovery = 0; body.hitstun = 0; body.guardTimer = 0;
              // no burn, poison or other condition carried over from the move filmed before
              body.burn = 0; body.poison = 0; body.poisonStacks = 0; body.paralyze = 0; body.sleep = 0; body.root = 0; body.slow = 0; body.slowTimer = 0; body.wet = 0; }
            st.projectiles.length = 0; st.zones.length = 0; st.telegraphs.length = 0; if (st.beams) st.beams.length = 0;
            if (moveId) st.player.kit = ultimate ? { ...st.player.kit, ultimate: moveId } : { ...st.player.kit, moves: [moveId, ...st.player.kit.moves.slice(1)] };
            if (ultimate && st.relay?.meters) st.relay.meters.player.gauge = 100;
            st.player.energy = 100; st.player.cooldowns = {}; st.player.dashCharges = Math.max(1, st.player.dashCharges ?? 1); st.player.dashRecharge = 0; st.player.guardCooldown = 0;
            return { player: { x: st.player.x, y: st.player.y }, rival: { x: rival.x, y: rival.y }, kit: st.player.kit };
          },
          freeze(on) { reviewFrozen = Boolean(on); accumulator = 0; return reviewFrozen; },
          // 3v3 trial filming: a puppet rival plays only the moves it is handed; effects can be switched off.
          puppet(on) { const st = sim?.getState(); if (!st) return false; sim.reviewHoldRivals?.(false); return sim.reviewPuppetRivals?.(Boolean(on)) ?? false; },
          rivalCast(moveId, ultimate = false) {
            const st = sim?.getState(); const rival = st?.rivals.find((r) => r.active && r.hp > 0); if (!rival) return false;
            rival.energy = 100; rival.cooldowns = {}; rival.cast = null; rival.recovery = 0;
            if (ultimate && st.relay?.meters) st.relay.meters.rival.gauge = 100;
            return sim.internals.beginCast(rival, moveId, st.player.x, st.player.y, { ultimate: Boolean(ultimate) });
          },
          fx(on) { return scene?.setEffectsVisible?.(Boolean(on)) ?? false; },
          /** 3v3 trial check: knock the active fighter out (the choose window and bench keys can be looked at). */
          faint() { const st = sim?.getState(); if (!st?.player) return false; st.player.hp = 0; return true; },
          /** Burst filming: make the active fighter's planned burst ready (false when it has no plan). */
          burstReady() { const st = sim?.getState(); const burst = st?.relay?.team?.[st.relay.active]?.burst; if (!burst) return false; burst.gauge = 100; burst.phase = "READY"; if (st.relay.meters) st.relay.meters.player.gauge = 100; return true; },
          /** Film state: the running performance cues (EVOLVE, SWAP, POWER) and how far in. */
          film() { const film = sim?.getState()?.relay?.performance; return film ? { elapsed: film.elapsed, cues: film.cues.map(({ kind, side, duration }) => ({ kind, side, duration })) } : null; },
          /** Hand the player's fighter an input for the next step (walk, dash or guard answers). */
          input(next) { reviewInput = next && typeof next === "object" ? { ...next } : null; return true; },
          cast(slot = 0) { reviewCast = slot; return true; },
          /** Advance the world `seconds` in fixed steps (the cast, if queued, goes in on the first). */
          step(seconds = 0.05) {
            if (!sim || !scene) return null;
            const n = Math.max(1, Math.round((seconds * 1000) / STEP_MS));
            for (let i = 0; i < n; i++) {
              const st = sim.getState(), rival = st.rivals.find((r) => r.active && r.hp > 0) ?? st.rivals[0];
              const inp = { aimX: rival?.x ?? null, aimY: rival?.y ?? null, autoAim: true };
              if (reviewCast !== null) { if (reviewCast === "ult") inp.ult = true; else inp.cast = reviewCast; reviewCast = null; }
              if (reviewInput) { const { once = false, ...held } = reviewInput; Object.assign(inp, held); if (once) reviewInput = null; }
              // The scene's hit-stop holds the field: step the simulation only when it lets time pass.
              if ((scene.getTimeScale?.() ?? 1) > 0) sim.step(inp);
              if (bossStage) { bossRelease(); bossClock(st); guardTiming(st); }
              const events = sim.drainEvents(); if (events.length) handleEvents(events);
              if(i===0) measureKeys();
              scene.render(STEP_MS, false);
            }
            updateHud();
            revealFightersUnderHud();
            const st = sim.getState();
            return { time: st.time, cast: st.player.cast?.moveId ?? null, hitStop: scene.getDiagnostics?.()?.hitStop ?? 0 };
          }
        }) } : {}),
      entities: () => {
        if (!sim) return null;
        const state = sim.getState();
        return { enemies: state.enemies.map(({ x, y, kind }) => ({ x, y, kind })),
          projectiles: state.projectiles.map(({ x, y, vx, vy, owner, kind, radius }) => ({ x, y, vx, vy, owner, kind, radius })),
          surfaceUnderPlayer: sim.grid.surfaceAt(state.player.x, state.player.y) };
      },
      telegraphs: () => (sim ? sim.getState().telegraphs.map(({ kind, x, y, radius, angle, t: age, duration }) => ({ kind, x, y, radius, angle, age, duration })) : []),
      // Presentation only: plays the worst-case telemetry burst (two hits and a dodge
      // beside the rival, cover broken then a steam chain twice, a cooldown cut on
      // the skills) through the same three tracks. The simulation is not touched.
      telemetryProbe: () => {
        if (!sim || !scene || root.dataset.state !== "PLAY") return false;
        const state = sim.getState(), rival = state.rivals.find((r) => r.hp > 0) ?? state.player;
        scene.damageNumber?.(rival.x, rival.y - 56, 14, 0xffffff); scene.damageNumber?.(rival.x, rival.y - 56, 42, 0xffffff);
        toast(t("fct.dodge"), { x: rival.x, y: rival.y - 64, tone: "dodge", key: "probe-dodge", gap: 0 });
        tactical(t("arena.coverBroken"), { tone: "warn", key: "cover-broken" });
        tactical(t("toast.chain.STEAM"), { tone: "chain", key: "chain-STEAM" });
        tactical(t("toast.chain.STEAM"), { tone: "chain", key: "chain-STEAM" });
        for (const slot of [0, 1, 2]) buttonFlag(slot, t("fct.cooldown", { amount: 2 }), { tone: "good" });
        return true;
      }
    });
  }

  showSelect();
  return Object.freeze({ close, get state() { return root.dataset.state; } });
}

// The picker reserves scroll padding for navigation. On a short phone that
// would shift the canvas under the header. Centre within the visible body.
export function centerMovePreview(body, box) {
  const target = box.offsetHeight <= body.clientHeight ? box : box.querySelector("canvas");
  const {top, height} = target.getBoundingClientRect();
  body.scrollTop += top - body.getBoundingClientRect().top - body.clientTop + (height - body.clientHeight) / 2;
}
