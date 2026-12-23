import { withGameIcon, withUiIcon } from "../presentation/uiIconArt.js";
import { createPageMotion } from "./ui/pageMotion.js";
import {battleTransportText} from '../text/battleTransportText.js';
import {battleOpeningText} from '../text/battleOpeningText.js';
import { bindCodePaste } from "./codeClipboard.js";
import { battleFaceLabel, titleEventText, raisingDisplayName, speciesName } from "../text/zhHant.js";
import { uiText, retranslate } from "../text/uiText.js";
import {tutorialBattleText} from '../text/interactiveTutorialBattleText.js';
import { arenaText } from '../text/dataArenaText.js';
import { onlineText } from '../text/onlineText.js';
import { battleStyleText } from '../text/battleStyleText.js';
import { battleGlyph, STATUS_GLYPHS } from './battleGlyphs.js';
// VS5-P — Championship Modern presentation for the Battle menu, the match and
// the result.
//
// This module consumes only injected data and callbacks. It owns no screen
// lifecycle, gameplay state, battle logic, save data, Pixi bootstrap or ticker,
// and imports only display copy. Runtime values arrive from the caller; this
// view never reaches into simulation behind its back.
//
// THE BATTLE IS AUTOMATIC
// -----------------------
// This milestone is VS5 Auto Battle, and the trace agrees: the AI selection
// module chooses for all six slots and no traced site reads player input between
// the start of a match and its verdict. So the match screen has exactly one
// control, which leaves, and there is no command menu anywhere in this file.
//
// EVIDENCE IS SHOWN, NOT HIDDEN
// -----------------------------
// A roster mixes the product's own three creatures with three the cartridge
// supplies. The match screen carries that distinction in a data attribute so a
// reader can always tell which numbers are traced, rather than the screen
// quietly presenting both as if they were the same kind of thing.

export const VS5_UI_AUTHORITY = "CHAMPIONSHIP_MODERN_UI_SYSTEM_P1R";

// Presentation-only compatibility hints. The transport decoder remains the
// authority on version, catalog, checksum and runtime readiness.
export const VS5_VERSIONED_CODE_MAX_LENGTH=50000;
export function battleTransportErrorMessage(reason,fallback){
  if(/SPECIES_NOT_READY$/.test(reason??''))return battleTransportText('SPECIES_NOT_READY');
  if(/CATALOG_MISMATCH$/.test(reason??''))return battleTransportText('CATALOG_MISMATCH');
  if(/V2_INVITE_REQUIRED$/.test(reason??''))return battleTransportText('V2_INVITE_REQUIRED');
  if(/V2_REQUIRED$/.test(reason??''))return battleTransportText('V2_REQUIRED');
  if(/VERSION_MISMATCH$|UNSUPPORTED_VERSION$/.test(reason??''))return battleTransportText('VERSION_MISMATCH');
  if(/^PRODUCT_BATTLE_TRANSPORT_INVALID_/.test(reason??''))return battleTransportText('VALUES_UNSUPPORTED');
  if(/^PRODUCT_BATTLE_TRANSPORT_/.test(reason??''))return battleTransportText('INVALID_CODE');
  return fallback;
}
function showTransportVersion(node,codes,kind){
  const prefix=kind==='password'?'CM26-PASSWORD-2.':'CM26-LINK-2.';
  const v2=codes.some(code=>typeof code==='string'&&code.trim().startsWith(prefix)&&code.trim().length>22);
  node.hidden=!v2;node.dataset.transportVersion=v2?'2':'';
  node.textContent=v2?battleTransportText(kind==='password'?'PASSWORD_V2_NOTICE':'LINK_V2_NOTICE'):'';
}


export const VS5_EVIDENCE_LABELS = Object.freeze({
  VERIFIED_BINARY: "ROM VERIFIED",
  PRODUCT_AUTHORED: "PRODUCT AUTHORED"
});

export const VS5_END_REASON_LABELS = Object.freeze({
  RUNNING: "進行中",
  TIME_UP: "時間到",
  TEAM_DOWN: "一方全員倒下"
});

export const VS5_VERDICT_LABELS = Object.freeze({
  RUNNING: "尚未分出勝負",
  TEAM_ZERO_AHEAD: "我方獲勝",
  TEAM_ONE_AHEAD: "對手獲勝",
  LEVEL: "雙方平手"
});

/** An amount of bits, grouped the way the display language groups numbers. */
function formatBits(value) {
  return uiText("{n}", { n: value });
}

// 連線對戰's two keys (Owner 2026-12-17): Codex's pictures, assets/production/ui/online-ways-r1 (art:ui:online-ways:r1).
const ONLINE_WAY_ART_BASE = 'assets/production/ui/online-ways-r1/';

function element(tag, className, text, localize = true) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = localize ? uiText(text) : text;
  return node;
}

/** The roster's name for a member, so every picker agrees with Raising Home. */
function memberName(entry) {
  if(entry?.nativeProfile && !entry.displayName && !entry.speciesId) return entry.nativeProfile.name || speciesName(entry.nativeProfile.fields['000']);
  return entry?.speciesId || entry?.source ? raisingDisplayName(entry) : (entry?.displayName ?? entry?.name ?? entry?.instanceId);
}

function actionButton(label, { primary = false } = {}) {
  const button = element("button", `cm-vs5-action${primary ? " cm-vs5-action--primary" : ""}`, label);
  button.type = "button";
  return button;
}

async function copyCode(field, status, success='CODE_COPIED', fallback='CODE_COPY_MANUAL') {
  const code=field.value;if(!code)return;
  let copied=false;
  try{if(globalThis.navigator?.clipboard?.writeText){await globalThis.navigator.clipboard.writeText(code);copied=true;}}catch{}
  if(field.value!==code)return;
  if(!copied){field.focus?.();field.select?.();}
  status.hidden=false;status.textContent=uiText(copied?success:fallback);
}

function teamPreview(node,entries,key) {
  node.replaceChildren(element('h3','cm-vs5-link__heading',key));
  const list=element('ul','cm-vs5-team-preview__members');
  for(const entry of entries){const item=element('li','',memberName(entry),false);item.dataset.instanceId=entry.instanceId;list.append(item);}
  if(!entries.length)list.append(element('li','','TEAM_PICK_HINT'));
  node.append(list);
}

function shell(root, screen, label) {
  root.replaceChildren();
  root.className = "cm-vs5-root";
  root.dataset.uiAuthority = VS5_UI_AUTHORITY;
  root.dataset.screen = screen;
  const section = element("section", "cm-vs5-shell");
  section.setAttribute("aria-label", uiText(label));
  root.append(section);
  return section;
}

/**
 * The battle menu. `matches` is what battleMatchSelection resolved: at most five
 * entries, each with a record index, a title, an entry fee and a reward.
 */
/**
 * The Battle menu.
 *
 * The original presents this as a rotating box whose faces are the battle KINDS
 * -- championship, title match, free battle, link battle -- proved by the node
 * table of battle_menu/launcher13.nsbmd. So the screen has two layers: pick a
 * kind on the box, then a match within it.
 *
 * Mode identity is now traced through OVL10 0210F88C's help-bank dispatch.
 * The application supplies each mode's entries; this view holds only selection.
 */
/** The pre-match sponsor contract picker: collapsed to a 1-line capsule until opened, or armed summary. */
const BEACON_TIER = Object.freeze({ alpha: "α", beta: "β", gamma: "γ", omega: "Ω" });
/**
 * Bounty beacons as compact on/off capsules: short name, Bits rate, count (UX_POLISH_20261208). They used to be
 * big cards at the top of every battle screen, where they read like battle modes. `source.read()` hands over
 * display-ready rows (name, effect, effectText, art, owned, armed); tap to load one, tap again to put it back.
 */
export function createBeaconToggleRow(source, busy = () => false) {
  const row = element("div", "cm-vs5-beacons");
  row.setAttribute("role", "group");
  row.setAttribute("aria-label", uiText("深網強敵信標"));
  const paint = () => {
    const slots = source.read() ?? [];
    const armed = slots.find((slot) => slot.armed) ?? null;
    row.hidden = slots.length === 0;
    row.dataset.armed = String(Boolean(armed));
    row.replaceChildren(element("span", "cm-vs5-beacons__label", armed ? "下一場勝利生效" : "出戰加成"));
    for (const slot of slots) {
      const key = element("button", "cm-vs5-beacon");
      key.type = "button";
      key.dataset.gachaChip = slot.id;
      key.dataset.rarity = slot.rarity;
      key.setAttribute("aria-pressed", String(slot.armed));
      const tier = BEACON_TIER[String(slot.id).split("-").pop()];
      const count = slot.armed ? uiText("已裝填") : uiText("持有 {n} 個", { n: slot.owned });
      // The capsule is short; its full name, every effect and the count stay in its label.
      key.title = [uiText(slot.name), slot.effectText, count].filter(Boolean).join("・");
      key.setAttribute("aria-label", key.title);
      if (slot.art) {
        const image = element("img", "cm-vs5-beacon__icon");
        Object.assign(image, { src: slot.art, alt: "", decoding: "async" });
        key.append(image);
      }
      key.append(element("span", "cm-vs5-beacon__name", tier ? uiText("信標 {tier}", { tier }) : uiText(slot.name), false));
      if (Number.isFinite(slot.effect?.bitsRate)) key.append(element("span", "cm-vs5-beacon__effect", uiText("獎金 ×{n}", { n: slot.effect.bitsRate }), false));
      key.append(element("span", "cm-vs5-beacon__count", slot.armed ? "✓" : String(slot.owned), false));
      key.addEventListener("click", () => {
        if (busy()) return;
        if (slot.armed) source.disarm(slot.id);
        else { if (armed) source.disarm(armed.id); source.arm(slot.id); }
        paint();
      });
      row.append(key);
    }
  };
  paint();
  return Object.freeze({ element: row, paint });
}

export function createSponsorContractStrip(source, busy = () => false) {
  const strip = element("div", "cm-vs5-sponsors");
  strip.setAttribute("role", "group");
  strip.setAttribute("aria-label", uiText("SPONSOR_TITLE"));
  let stake = null;
  let expanded = false;
  const paint = () => {
    const view = source.read();
    strip.hidden = !view;
    if (!view) return;
    const { contracts, stakes, armed, bits, today = null } = view;
    stake = armed?.stake ?? stake ?? stakes.defaultStake;
    strip.dataset.armed = String(Boolean(armed));
    strip.dataset.expanded = String(expanded);
    const armedContract = armed ? contracts.find((c) => c.id === armed.contractId) : null;
    const head = element("button", "cm-vs5-sponsors__head cm-vs5-sponsors__toggle");
    head.type = "button";
    head.setAttribute("aria-expanded", String(expanded));
    const labelText = armedContract
      ? `${uiText("SPONSOR_ARMED")} · ${uiText(`SPONSOR_${armedContract.id}_NAME`)} (${stake.toLocaleString()})`
      : uiText("SPONSOR_TITLE");
    head.append(element("span", "cm-vs5-sponsors__label", labelText, false));
    if (today) head.append(element("span", "cm-vs5-sponsors__today", uiText("SPONSOR_TODAY", { left: today.left, limit: today.limit }), false));
    head.append(element("span", "cm-vs5-sponsors__caret", expanded ? "▴" : "▾", false));
    head.addEventListener("click", () => { expanded = !expanded; paint(); });

    const body = element("div", "cm-vs5-sponsors__body");
    body.hidden = !expanded;
    const stepper = element("div", "cm-vs5-sponsors__stake");
    const minus = element("button", "cm-vs5-sponsors__step", "−", false), plus = element("button", "cm-vs5-sponsors__step", "+", false);
    minus.type = plus.type = "button";
    minus.setAttribute("aria-label", uiText("SPONSOR_STAKE_DOWN")); plus.setAttribute("aria-label", uiText("SPONSOR_STAKE_UP"));
    minus.disabled = stake <= stakes.minimum; plus.disabled = stake + stakes.step > Math.min(stakes.maximum, bits);
    const shift = (delta) => {
      if (busy()) return;
      stake = Math.max(stakes.minimum, Math.min(stakes.maximum, stake + delta));
      if (armed) source.arm(armed.contractId, stake);
      paint();
    };
    minus.addEventListener("click", () => shift(-stakes.step)); plus.addEventListener("click", () => shift(stakes.step));
    stepper.append(minus, element("span", "cm-vs5-sponsors__amount", uiText("SPONSOR_STAKE", { bits: stake }), false), plus);
    const keys = element("div", "cm-vs5-sponsors__keys");
    for (const contract of contracts) {
      const key = element("button", "cm-vs5-sponsor");
      key.type = "button";
      key.dataset.contract = contract.id; key.dataset.faction = contract.faction;
      const on = armed?.contractId === contract.id;
      key.setAttribute("aria-pressed", String(on));
      key.disabled = !on && bits < stake;
      // The game's own faction glyph (the caller draws it), the same one the partner badges use.
      const title = element("span", "cm-vs5-sponsor__name");
      const glyph = source.icon?.(contract.faction);
      if (glyph) title.append(glyph);
      title.append(element("span", "", uiText(`SPONSOR_${contract.id}_NAME`), false));
      key.append(title,
        element("span", "cm-vs5-sponsor__rule", uiText(`SPONSOR_${contract.id}_RULE`), false),
        element("span", "cm-vs5-sponsor__pay", uiText(`SPONSOR_${contract.id}_PAY`, { payout: contract.payout, bits: Math.floor(stake * contract.payout) }), false));
      key.addEventListener("click", () => { if (busy()) return; source.arm(on ? null : contract.id, stake); paint(); });
      keys.append(key);
    }
    const caps = view.caps ?? {};
    const note = element("p", "cm-vs5-sponsors__note", uiText(bits < stakes.minimum ? "SPONSOR_NEED_BITS" : "SPONSOR_NOTE", { bits: stakes.minimum,
      free: caps.FREE ?? 0, title: caps.TITLE ?? 0, cup: caps.CHAMPIONSHIP ?? 0 }), false);
    body.append(stepper, keys, note);
    strip.replaceChildren(head, body);
  };
  paint();
  return strip;
}

export function createBattleSelectView({ root, matches, onEnter, onExit, onOpenChampionship, onOpenDataArena, onOpenJourney=null, onOpenWorldMap=null, getModeLock=null, markModeLock=null, onGoHunt=null, mountCube, menuCopy, getPartySelection, getModeMatches, getPracticeSelection, getPasswordSelection, getLinkSelection, arenaChoices=[], tutorial=null, onlineLobby=null, prefill=null, gachaBeacons=null, describeMember=null, speciesBody=null, sponsorContracts=null }) {
  if (!Array.isArray(matches)) throw new TypeError("The Battle menu requires a resolved match list");
  if (typeof onEnter !== "function") throw new TypeError("The Battle menu requires an onEnter intent");

  if (!menuCopy) throw new TypeError("The Battle menu requires display copy");
  const section = shell(root, "BATTLE_SELECT", menuCopy.menu);
  const header = element("header", "cm-vs5-header");
  header.append(element("span", "cm-vs5-kicker", menuCopy.kicker));
  header.append(element("h1", "cm-vs5-title", menuCopy.chooseMatch));
  section.append(header);

  if(tutorial){
    // Same menu screen and DOM controls; the app owns each semantic predicate.
    // The original cube/party states are projected as touch-friendly panels.
    const panel=element('section','cm-vs5-party');section.append(panel);
    function render(){
      const state=tutorial.read();if(!state)return;
      const {step,individuals,match}=state,checkpoint=tutorial.checkpoint();
      const disabled=step.dialogue||tutorial.blocked();
      section.dataset.tutorialPanel=step.panel;section.dataset.nativeMenu=String(step.nativeMenu);
      panel.replaceChildren(element('p','cm-vs5-entry-notice',tutorialBattleText().policy));
      const add=(label,action,value,extra={})=>{
        const button=actionButton(label,{primary:extra.primary});button.disabled=disabled||step.action!==action;
        button.dataset.tutorialBattleAction=action;
        if(extra.slot!==undefined){button.dataset.instanceId=individuals[extra.slot].instanceId;button.setAttribute('aria-pressed',String(Boolean(step.mask&(1<<extra.slot))));}
        button.addEventListener('click',()=>{if(!button.disabled)tutorial.input(action,value,checkpoint);});panel.append(button);
      };
      if(step.panel==='kind')add('頭銜賽','kind','TITLE_MATCH');
      else if(step.panel==='list')add(titleEventText(61,'name',match.title),'match',61);
      else if(step.panel==='party'){
        panel.append(element('h2','cm-vs5-title','選擇參賽拍檔'));
        individuals.forEach((entry,slot)=>add(memberName(entry),'member',slot,{slot}));
        if(step.mask===7)add('返回','return',null,{primary:true});
      }else{
        panel.append(element('h2','cm-vs5-title',titleEventText(61,'name',match.title)));
        add(step.panel==='ready'?'開始對戰':'選擇參賽拍檔',step.panel==='ready'?'start':'party',null,{primary:true});
      }
    }
    const stop=tutorial.subscribe(render);render();
    return Object.freeze({render,inspect:()=>({screen:'BATTLE_SELECT',tutorial:true}),dispose(){stop();root.replaceChildren();}});
  }

  // One footer for the whole menu. At the top level it leaves for the ranch;
  // inside a mode's panel it holds that panel's way back and its one primary
  // action, so a level never offers two or three different exits.
  const footer = element("footer", "cm-vs5-footer");
  let exit = null;
  let conference = null;
  function setPanelFooter(back, primary = null) {
    footer.replaceChildren(...[back, primary].filter(Boolean));
    footer.dataset.level = "panel";
  }
  function setMenuFooter() {
    footer.replaceChildren(...[exit, conference].filter(Boolean));
    footer.dataset.level = "menu";
  }

  let cube = null;
  // `mountCube` is injected. The application injects a lazily-imported wrapper,
  // which is async, so the mount can land AFTER this function has returned and
  // even after dispose() has run. Holding only the raw return value meant the
  // Three.js cube was never disposed: its renderer, textures, geometry and
  // pointer listeners leaked on every exit from this screen, and dispose() threw
  // because a promise has no dispose(). A synchronous injector -- what the tests
  // use -- still assigns straight through, so the pinned synchronous factory
  // contract is unchanged.
  let cubeDisposed = false;
  // PAGE_MOTION_20261224: the doors are thrown in once; a team page deals its partners in and a picked one jumps.
  const motion = createPageMotion();
  let cubeFailed = typeof mountCube !== "function";
  let selectedMode='TITLE_MATCH',modeRequest=0,partyRequest=0,entering=false;
  // Owner 2026-10-28: online lobbies sit at the top of the password / link panels;
  // one mount lives at a time and goes with the panel it was drawn in.
  let lobbyMount=null;
  const dropLobby=()=>{lobbyMount?.dispose?.();lobbyMount=null;};
  const matchOnlyNodes = [];
  let arenaLabels = null;
  let arenaNode = null;
  if (menuCopy?.pillars && (typeof onOpenDataArena === 'function' || typeof onOpenJourney === 'function')) {
    const pCopy = menuCopy.pillars;
    const pillars = element('div', 'cm-vs5-pillars');
    pillars.setAttribute('role', 'group');
    pillars.setAttribute('aria-label', pCopy.heading);
    const mkPillar = (kind, titleText, subText, onClick, active = false) => {
      const btn = element('button', `cm-vs5-pillar cm-vs5-pillar--${kind}`);
      btn.type = 'button';
      btn.dataset.pillar = kind;
      btn.setAttribute('aria-pressed', String(active));
      btn.append(
        element('span', 'cm-vs5-pillar__title', titleText, false),
        element('span', 'cm-vs5-pillar__sub', subText, false)
      );
      btn.addEventListener('click', onClick);
      return btn;
    };
    pillars.append(
      mkPillar('auto', pCopy.autoTitle, pCopy.autoSub, () => {
        if (!entering) {
          // GOAL_CHAIN_20261211: while a goal holds the tournaments this pillar shows the title matches.
          if (typeof onOpenChampionship === 'function' && !getModeLock?.('CHAMPIONSHIP')) onOpenChampionship();
          else void selectMode('TITLE_MATCH',{show:true});
        }
      }, true)
    );
    if (typeof onOpenDataArena === 'function') {
      const arena = mkPillar('arena', pCopy.arenaTitle, pCopy.arenaSub, () => {
        if (!entering) void onOpenDataArena(arena);
      });
      arena.id = 'cm-data-arena';
      // The arena's own door wears the padlock; a Journey stage borrows this key and enters past it.
      markModeLock?.(arena, 'ARENA');
      pillars.append(arena);
    }
    // CORE_LOOP_ENTRIES_20261130: the dungeon pillar is drawn only while its copy is passed in.
    if (typeof onOpenJourney === 'function' && pCopy.dungeonTitle) {
      pillars.append(mkPillar('dungeon', pCopy.dungeonTitle, pCopy.dungeonSub, () => {
        if (!entering) onOpenJourney({ tab: 'DUNGEON' });
      }));
    }
    header.append(pillars);
    matchOnlyNodes.push(pillars);
  }
  if (typeof onOpenDataArena === 'function' && !menuCopy?.pillars) {
    const arena = actionButton('');
    arena.id = 'cm-data-arena';
    arena.classList.add('cm-vs5-data-arena', 'cm-vs5-data-arena--side');
    arenaLabels = [element('span', '', arenaText('entry'), false), element('span', 'cm-vs5-match__fee', arenaText('entry.description'), false)];
    arena.append(element('span', 'cm-vs5-data-arena__side-tag', uiText('DATA_ARENA_SIDE_TAG'), false), ...arenaLabels);
    // The LIVE badge is drawn from this attribute, so the label text stays as is.
    arena.dataset.badge = arenaText('entry.badge');
    arena.addEventListener('click', () => { if (!entering) void onOpenDataArena(arena); });
    arenaNode = arena;
    if (typeof mountCube !== 'function') header.append(arena);
    matchOnlyNodes.push(arena);
  }
  // Cyber Gachapon bounty beacons (Owner 2026-11-02): one rides the next won AI match. UX_POLISH_20261208: they
  // sit beside the start key of the AI match team panel (chooseParty), not at the top of every battle screen.
  const beaconRow = gachaBeacons ? createBeaconToggleRow(gachaBeacons, () => entering) : null;
  // Sponsor stake contracts (AWAKENING_OVERDRIVE_20261109): at most one rides the next AI title match, free battle or
  // tournament round. `read()` gives {contracts, stakes, armed, bits}; `arm(id, stake)` (null id disarms).
  if (sponsorContracts) header.append(createSponsorContractStrip(sponsorContracts, () => entering));
  async function selectMode(id,{show=false}={}){
    if(cubeDisposed||entering)return;
    if(id==='CHAMPIONSHIP'){onOpenChampionship?.();return;}
    if(id==='JOURNEY'){onOpenJourney?.();return;}
    if(id==='WORLD_MAP'){onOpenWorldMap?.();return;}
    if(id==='PRACTICE_BATTLE'&&getPracticeSelection){modeRequest++;await choosePractice();return;}
    if(id==='PASSWORD_BATTLE'&&getPasswordSelection){modeRequest++;await choosePassword();return;}
    // Owner 2026-12-17: one door for playing a friend; behind it the auto battle and the 3v3 arena.
    if(id==='LINK_BATTLE'&&onlineWays()){modeRequest++;chooseOnline();return;}
    if(id==='LINK_BATTLE'&&onlineLobby?.roomOnly){modeRequest++;chooseRoom();return;}
    if(id==='LINK_BATTLE'&&getLinkSelection){modeRequest++;await chooseLink();return;}
    if(!['TITLE_MATCH','FREE_BATTLE'].includes(id)||!getModeMatches)return;
    const request=++modeRequest;
    let next;
    try{next=await getModeMatches(id);if(!Array.isArray(next))throw new Error('BATTLE_MATCH_LIST_REQUIRED');}
    catch(error){if(!cubeDisposed&&request===modeRequest)showRefusal({ok:false,message:'對戰清單載入失敗，請重新選擇模式。'},{});return;}
    if(cubeDisposed||request!==modeRequest)return;
    partyRequest++;selectedMatch=null;selectedIds=[];
    selectedMode=id;partyPanel.hidden=true;list.hidden=false;entryNotice.hidden=true;
    section.dataset.battleMode=id;
    for(const node of matchOnlyNodes)node.hidden=false;
    setMenuFooter();
    renderMatches(next);
    // PLAY_FINDINGS_20261222: on an upright phone the machine fills the screen, so the list a pick opened started
    // below the fold. The Back keys do not move the page: the player still sees the machine to pick again.
    if(show&&list.getBoundingClientRect?.().top>(globalThis.innerHeight??0)*0.4)list.scrollIntoView?.({block:'start'});
  }
  if (typeof mountCube === "function") {
    const stage = element("div", "cm-vs5-cube");
    section.append(stage);
    const mounted = mountCube({
      host: stage,
      available: new Set([...(onOpenJourney?['JOURNEY']:[]),...(onOpenWorldMap?['WORLD_MAP']:[]),'TITLE_MATCH',...(onOpenChampionship?['CHAMPIONSHIP']:[]),...(getModeMatches?['FREE_BATTLE']:[]),...(getLinkSelection?['LINK_BATTLE']:[]),...(getPasswordSelection&&!onlineLobby?.roomOnly?['PASSWORD_BATTLE']:[]),...(getPracticeSelection?['PRACTICE_BATTLE']:[])]),
      onSelect:id=>{void selectMode(id,{show:true});}
    });
    if (mounted && typeof mounted.then === "function") {
      mounted.then((presentation) => {
        // Losing the race to dispose() is normal: the player can leave before a
        // lazily-imported renderer finishes arriving.
        if (cubeDisposed) presentation?.dispose?.();
        else cube = presentation;
      }).catch(() => { cubeFailed = true; if (conference) conference.hidden = false; });
    } else {
      cube = mounted;
    }
    const note = element("p", "cm-vs5-cube__note",
      menuCopy.faceNotice);
    section.append(note);
    matchOnlyNodes.push(stage, note);
    if (arenaNode) section.append(arenaNode);
  }

  const list = element("ul", "cm-vs5-matches");
  list.setAttribute("aria-label", uiText(menuCopy.availableMatches));
  const entryNotice = element("p", "cm-vs5-entry-notice");
  entryNotice.setAttribute("role", "status");
  entryNotice.setAttribute("aria-live", "polite");
  entryNotice.hidden = true;
  const partyPanel=element('section','cm-vs5-party');partyPanel.hidden=true;
  let selectedMatch=null,selectedIds=[];
  function arenaSelector(){
    const node=element('div','cm-vs5-arena-choice');
    node.append(element('span','cm-vs5-arena-choice__label','對戰場地'));
    const row=element('div','cm-vs5-arena-choice__row');row.setAttribute('role','radiogroup');row.setAttribute('aria-label',uiText('對戰場地'));
    let chosen=null;const chips=[];
    const paint=()=>chips.forEach(([chip,value])=>{chip.setAttribute('aria-checked',String(value===chosen));chip.tabIndex=value===chosen?0:-1;});
    for(const [label,value,identifier] of [['隨機場地',null,'RANDOM'],...arenaChoices.map(arena=>[arena.identifier.replace('BATTLE_',''),arena.index,arena.identifier])]){
      const chip=element('button','cm-vs5-arena-chip',label);chip.type='button';chip.setAttribute('role','radio');chip.dataset.arena=identifier;chip.dataset.index=value===null?'':String(value);
      chip.addEventListener('click',()=>{chosen=value;paint();});chips.push([chip,value]);row.append(chip);
    }
    paint();node.append(row);return {node,value:()=>chosen};
  }
  // A roster row: the partner's portrait, stage and three-axis badges beside
  // its name (the app supplies them), then its HP / TP as two short meters.
  function memberFace(entry,name){
    const look=typeof describeMember==='function'?describeMember(entry):null;
    const face=element('span','cm-vs5-member');
    const frame=element('span','cm-vs5-member__portrait');
    // The partner itself on its first idle cell (Owner 2026-11-12: the Database illustration is for the Database).
    const species=entry?.speciesId??look?.speciesId??null,body=species&&typeof speciesBody==='function'?speciesBody({species,still:true}):null;
    if(body)frame.append(body);
    else frame.dataset.empty='true';
    const text=element('span','cm-vs5-member__text');
    text.append(element('span','cm-vs5-member__name',name,false));
    const meta=element('span','cm-vs5-member__meta');
    if(look?.stage)meta.append(element('span','cm-vs5-member__stage',look.stage,false));
    if(look?.styleChip)meta.append(look.styleChip);
    if(look?.mood){const mood=element('span','cm-vs5-member__mood',look.mood.label,false);withGameIcon(mood,look.mood.icon,18);mood.dataset.tier=look.mood.tier;meta.append(mood);}
    if(look?.badges)meta.append(look.badges);
    if(meta.children.length)text.append(meta);
    face.append(frame,text);
    return face;
  }
  function memberMeters(profile){
    const meters=element('span','cm-vs5-member__meters');meters.setAttribute('aria-hidden','true');
    for(const [key,now,max] of [['hp',profile.currentHp,profile.maxHp],['tp',profile.currentTp,profile.maxTp]]){
      const bar=element('span',`cm-vs5-member__bar cm-vs5-member__bar--${key}`);
      bar.style.setProperty('--fill',`${Math.round(Math.max(0,Math.min(1,(Number(now)||0)/Math.max(1,Number(max)||1)))*100)}%`);
      meters.append(bar);
    }
    return meters;
  }
  function showRefusal(result,match){
    if(result?.ok!==false)return;
    entryNotice.hidden=false;entryNotice.dataset.reason=result.reason??'ENTRY_REFUSED';
    const fee=result.entryFee??match.entryFee,wallet=result.walletBits??result.wallet??result.bits;
    entryNotice.textContent=uiText(['INSUFFICIENT_FUNDS','INSUFFICIENT_BITS'].includes(result.reason)
      ?uiText('持有金額不足。報名費 {fee} 位元幣；持有 {wallet} 位元幣。',{fee,wallet:wallet??'—'})
      :battleTransportErrorMessage(result.reason,result.message??menuCopy.entryRefused??'目前無法參加這場對戰。'));
  }
  async function chooseParty(match){
    const request=++partyRequest,mode=selectedMode;
    selectedMatch=match;selectedIds=[];list.hidden=true;partyPanel.hidden=false;dropLobby();partyPanel.replaceChildren();entryNotice.hidden=true;
    for (const node of matchOnlyNodes) node.hidden = true;
    let selection;
    try{selection=await getPartySelection(match.recordIndex,mode);}
    catch(error){
      if(!cubeDisposed&&request===partyRequest){partyPanel.hidden=true;list.hidden=false;for(const node of matchOnlyNodes)node.hidden=false;showRefusal({ok:false,message:'參賽隊伍載入失敗，請再試一次。'},match);}
      return;
    }
    if(cubeDisposed||request!==partyRequest)return;
    const {candidates,limit}=selection;
    partyPanel.append(element('h2','cm-vs5-title','選擇參賽拍檔'),element('p','cm-vs5-entry-notice',uiText('最多 {limit} 隻',{limit})));
    const arena=mode==='FREE_BATTLE'?arenaSelector():null;if(arena)partyPanel.append(arena.node);
    const controls=[];
    const confirm=actionButton('決定',{primary:true});confirm.disabled=true;
    // PARTY_CARDS_20261224 (Owner: 「一隻然後橫著那麼長不能善用空間嗎？」): small cards, several to a row, those that can fight first.
    for(const entry of [...candidates].sort((a,b)=>Number(b.admission.ok)-Number(a.admission.ok))){
      // The name stays the button's own text (its accessible name); the face,
      // badges and meters sit beside it.
      const name=memberName(entry),button=actionButton(name);
      button.classList.add('cm-vs5-party-row');
      const face=memberFace(entry,name);face.querySelector?.('.cm-vs5-member__name')?.remove();
      const portrait=face.querySelector?.('.cm-vs5-member__portrait'),meta=face.querySelector?.('.cm-vs5-member__meta');
      if(portrait)button.prepend(portrait);if(meta)button.append(meta);
      button.dataset.instanceId=entry.instanceId;button.setAttribute('aria-pressed','false');
      button.disabled=!entry.admission.ok;
      if(!entry.admission.ok){button.dataset.refused='true';button.append(element('span','cm-vs5-match__fee',entry.admission.message));}
      else if(entry.profile){
        const stats=element('span','cm-vs5-match__fee',uiText('HP {hp}／{maxHp}　TP {tp}／{maxTp}',{hp:entry.profile.currentHp,maxHp:entry.profile.maxHp,tp:entry.profile.currentTp,maxTp:entry.profile.maxTp}));
        stats.classList?.add('cm-vs5-party-row__life');stats.prepend(memberMeters(entry.profile));button.append(stats);
      }
      button.addEventListener('click',()=>{
        selectedIds=selectedIds.includes(entry.instanceId)?selectedIds.filter(id=>id!==entry.instanceId):[...selectedIds,entry.instanceId];
        for(const [c,b,card] of controls){const picked=selectedIds.includes(c.instanceId);if(picked&&card.dataset.picked==='false')motion.hop(card);card.dataset.picked=String(picked);card.dataset.order=picked?String(selectedIds.indexOf(c.instanceId)+1):'';b.setAttribute('aria-pressed',String(picked));b.disabled=!c.admission.ok||(!picked&&selectedIds.length>=limit);}
        confirm.disabled=selectedIds.length===0;
      });
      const card=element('div','cm-vs5-party-card');card.dataset.picked='false';
      card.append(button);
      controls.push([entry,button,card]);partyPanel.append(card);
    }
    if(!candidates.some(c=>c.admission.ok)){
      partyPanel.append(element('p','cm-vs5-entry-notice','目前沒有符合這場比賽條件的拍檔。'));
      if(typeof onGoHunt==='function'){
        const goHunt=actionButton('JOURNEY_NO_TEAM_CTA',{primary:true});
        goHunt.dataset.loopAction='hunt';
        goHunt.addEventListener('click',()=>{if(!entering)onGoHunt();});
        partyPanel.append(goHunt);
      }
    }
    confirm.addEventListener('click',async()=>{if(confirm.disabled||entering)return;confirm.disabled=true;entering=true;back.disabled=true;
      try{showRefusal(await onEnter(match.recordIndex,[...selectedIds],mode,...(arena?[arena.value()]:[])),match);}
      catch(error){if(!cubeDisposed)showRefusal({ok:false,message:'對戰準備失敗，請再試一次。'},match);}
      finally{entering=false;if(!cubeDisposed){confirm.disabled=selectedIds.length===0;back.disabled=false;}}});
    const back=actionButton('返回賽事選擇');back.addEventListener('click',()=>{if(entering)return;partyRequest++;selectedMatch=null;selectedIds=[];partyPanel.hidden=true;list.hidden=false;entryNotice.hidden=true;for(const node of matchOnlyNodes)node.hidden=false;setMenuFooter();});
    // A title already won has no purse to multiply: the beacon is not offered and stays armed (FOUNDER_ECONOMY_20261220).
    if(beaconRow&&!match.replay){beaconRow.paint();partyPanel.append(beaconRow.element);}
    else if(beaconRow&&(gachaBeacons.read()??[]).some(slot=>slot.armed))partyPanel.append(element('p','cm-vs5-entry-notice','這場沒有獎金，信標會留著。'));
    setPanelFooter(back,confirm);
    motion.sweep(section);motion.title(partyPanel.querySelector?.('.cm-vs5-title'));motion.deal(controls.map(([,,card])=>card),{delay:120});
  }

  async function choosePractice(){
    const request=++partyRequest;selectedMode='PRACTICE_BATTLE';section.dataset.battleMode=selectedMode;
    list.hidden=true;partyPanel.hidden=false;dropLobby();partyPanel.replaceChildren();entryNotice.hidden=true;
    for(const node of matchOnlyNodes)node.hidden=true;
    const back=actionButton('返回賽事選擇');back.addEventListener('click',()=>{if(!entering)void selectMode('TITLE_MATCH');});
    partyPanel.append(element('h2','cm-vs5-title','練習對戰'),element('p','cm-vs5-entry-notice','將自己培育的拍檔分成兩隊，每隊最多 3 隻。'));
    let candidates;
    try{({candidates}=await getPracticeSelection());}
    catch(error){if(!cubeDisposed&&request===partyRequest){showRefusal({ok:false,message:'參賽隊伍載入失敗，請再試一次。'},{});setPanelFooter(back);}return;}
    if(cubeDisposed||request!==partyRequest)return;
    const teams=[[],[]],controls=[],summary=element('p','cm-vs5-entry-notice'),arena=arenaSelector();
    const confirm=actionButton('開始練習',{primary:true});confirm.disabled=true;
    const refresh=()=>{
      summary.textContent=uiText('A 隊 {a}／3　B 隊 {b}／3',{a:teams[0].length,b:teams[1].length});
      for(const {button,entry,team} of controls){const picked=teams[team].includes(entry.instanceId);
        button.setAttribute('aria-pressed',String(picked));button.disabled=entering||!entry.admission.ok
          ||teams[1-team].includes(entry.instanceId)||(!picked&&teams[team].length>=3);}
      confirm.disabled=entering||teams.some(ids=>ids.length===0);back.disabled=entering;
    };
    partyPanel.append(summary,arena.node);
    for(const entry of candidates){
      const row=element('div','cm-vs5-practice-member'),name=memberName(entry);
      const label=element('span','cm-vs5-practice-member__name');label.append(memberFace(entry,name));row.append(label);
      if(!entry.admission.ok)row.append(element('span','cm-vs5-match__fee',entry.admission.message));
      for(const team of [0,1]){const button=actionButton(uiText('{team} 隊',{team:team===0?'A':'B'}));button.setAttribute('aria-label',uiText('{name} {team} 隊',{name,team:team===0?'A':'B'}));
        button.addEventListener('click',()=>{if(button.disabled)return;const ids=teams[team],at=ids.indexOf(entry.instanceId);if(at<0)ids.push(entry.instanceId);else ids.splice(at,1);refresh();});
        controls.push({button,entry,team});row.append(button);}
      partyPanel.append(row);
    }
    if(candidates.filter(c=>c.admission.ok).length<2)partyPanel.append(element('p','cm-vs5-entry-notice','練習對戰需要至少兩隻可以參賽的拍檔。'));
    confirm.addEventListener('click',async()=>{
      if(confirm.disabled)return;entering=true;refresh();
      try{showRefusal(await onEnter(-1,teams.map(ids=>[...ids]),'PRACTICE_BATTLE',arena.value()),{});}
      catch(error){if(!cubeDisposed)showRefusal({ok:false,message:'對戰準備失敗，請再試一次。'},{});}
      finally{entering=false;if(!cubeDisposed)refresh();}
    });
    refresh();setPanelFooter(back,confirm);
  }

  async function choosePassword(){
    const request=++partyRequest;selectedMode='PASSWORD_BATTLE';section.dataset.battleMode=selectedMode;
    list.hidden=true;partyPanel.hidden=false;dropLobby();partyPanel.replaceChildren();entryNotice.hidden=true;
    for(const node of matchOnlyNodes)node.hidden=true;
    const back=actionButton('返回賽事選擇');back.addEventListener('click',()=>{if(!entering)void selectMode('TITLE_MATCH');});
    let setup;
    try{setup=await getPasswordSelection();}
    catch(error){if(!cubeDisposed&&request===partyRequest){showRefusal({ok:false,message:'密碼對戰載入失敗，請再試一次。'},{});setPanelFooter(back);}return;}
    if(cubeDisposed||request!==partyRequest)return;
    const maxLength=Number.isInteger(setup?.maxLength)?setup.maxLength:VS5_VERSIONED_CODE_MAX_LENGTH;
    partyPanel.append(element('h2','cm-vs5-title','密碼對戰'),
      element('p','cm-vs5-entry-notice','PASSWORD_LOCAL_STEPS'),
      element('p','cm-vs5-entry-notice',battleTransportText('PASSWORD_INPUT_HINT'),false));
    const versionNotice=element('p','cm-vs5-entry-notice');versionNotice.hidden=true;versionNotice.dataset.codeVersionNotice='password';versionNotice.setAttribute('role','status');partyPanel.append(versionNotice);
    const inputs=[],pasteButtons=[];
    let passwordRevision=0;
    for(const team of ['A','B']){
      const label=element('label','cm-vs5-password-label',uiText('{team} 隊密碼',{team}));
      // Spaces in a copied code do not count and the decoder checks the real
      // length, so a leading space must not push the last symbol out of the field.
      const inputCap=maxLength*3;
      const input=element('input','cm-vs5-password-input');input.value='';input.maxLength=inputCap;
      input.setAttribute('maxlength',String(inputCap));input.setAttribute('autocomplete','off');input.setAttribute('autocapitalize','none');
      input.setAttribute('spellcheck','false');input.setAttribute('aria-label',uiText('{team} 隊密碼',{team}));
      label.append(input);inputs.push(input);
      const paste=actionButton('CODE_PASTE'),pasteStatus=element('p','cm-vs5-entry-notice');
      paste.dataset.action='paste-password';paste.setAttribute('aria-label',`${uiText('CODE_PASTE')}: ${uiText('{team} 隊密碼',{team})}`);
      pasteStatus.hidden=true;pasteStatus.setAttribute('role','status');
      bindCodePaste({button:paste,field:input,status:pasteStatus,text:uiText,
        isCurrent:()=>!cubeDisposed&&request===partyRequest&&!entering,getRevision:()=>passwordRevision});
      pasteButtons.push(paste);partyPanel.append(label,paste,pasteStatus);
    }
    const confirm=actionButton('開始密碼對戰',{primary:true});confirm.disabled=true;
    const refresh=()=>{showTransportVersion(versionNotice,inputs.map(input=>input.value),'password');confirm.disabled=entering||inputs.some(input=>!input.value.trim().length);back.disabled=entering;for(const paste of pasteButtons)paste.disabled=entering;};
    for(const input of inputs)input.addEventListener('input',()=>{passwordRevision++;refresh();});
    confirm.addEventListener('click',async()=>{
      if(confirm.disabled)return;passwordRevision++;entering=true;refresh();entryNotice.hidden=true;
      try{showRefusal(await onEnter(-1,inputs.map(input=>input.value),'PASSWORD_BATTLE'),{});}
      catch(error){if(!cubeDisposed)showRefusal({ok:false,message:'密碼對戰準備失敗，請再試一次。'},{});}
      finally{entering=false;if(!cubeDisposed)refresh();}
    });
    // The original team panel prints its team's code (ARM9 020511A4). Here the
    // player picks up to three of their own Digimon and copies the code.
    let maker=null;
    if(Array.isArray(setup?.candidates)&&typeof setup.createPassword==='function'){
      maker=element('section','cm-vs5-password-maker');
      maker.append(element('h3','cm-vs5-link__heading','我的隊伍密碼'),
        element('p','cm-vs5-entry-notice','選擇最多 3 隻自己的拍檔，產生可以分享給朋友的密碼。密碼保存的是現在的狀態。'));
      const chosen=[],picks=[],preview=element('section','cm-vs5-team-preview');
      let generation=0,making=false,locked=[];
      const output=element('input','cm-vs5-password-input');output.value='';output.readOnly=true;
      output.setAttribute('readonly','');output.setAttribute('aria-label',uiText('我的隊伍密碼'));
      const make=actionButton('產生密碼',{primary:true}),copy=actionButton('複製密碼');copy.hidden=true;make.dataset.action='create-password';copy.dataset.action='copy-password';
      const status=element('p','cm-vs5-entry-notice');status.hidden=true;status.setAttribute('role','status');
      const sync=()=>{
        for(const {entry,button} of picks){const picked=chosen.includes(entry.instanceId);button.setAttribute('aria-pressed',String(picked));
          button.disabled=!entry.admission.ok||(!picked&&chosen.length>=3);}
        make.disabled=making||entering||chosen.length===0;
        teamPreview(preview,locked.length&&inputs[0].value===output.value?locked:chosen.map(id=>setup.candidates.find(e=>e.instanceId===id)),
          locked.length&&inputs[0].value===output.value?'PASSWORD_TEAM_LOCKED':'TEAM_SELECTED');
      };
      for(const entry of setup.candidates){
        const button=actionButton(memberName(entry));button.dataset.instanceId=entry.instanceId;
        if(!entry.admission.ok)button.append(element('span','cm-vs5-match__fee',entry.admission.message));
        button.addEventListener('click',()=>{
          if(button.disabled)return;const at=chosen.indexOf(entry.instanceId);
          if(at<0)chosen.push(entry.instanceId);else chosen.splice(at,1);
          passwordRevision++;generation++;if(inputs[0].value===output.value)inputs[0].value='';locked=[];
          output.value='';copy.hidden=true;status.hidden=true;sync();refresh();
        });
        picks.push({entry,button});maker.append(button);
      }
      if(!setup.candidates.some(entry=>entry.admission.ok))maker.append(element('p','cm-vs5-entry-notice','目前沒有可以密碼化的拍檔。'));
      make.addEventListener('click',async()=>{
        if(make.disabled)return;passwordRevision++;const token=++generation,ids=[...chosen];making=true;sync();
        let made;
        try{made=await setup.createPassword(ids);}catch(error){made={ok:false,reason:error?.message};}
        making=false;if(cubeDisposed||request!==partyRequest)return;
        passwordRevision++;
        if(token!==generation){sync();return;}
        if(made?.ok){output.value=made.password;inputs[0].value=made.password;locked=ids.map(id=>({...setup.candidates.find(e=>e.instanceId===id)}));copy.hidden=false;status.hidden=true;}
        else{output.value='';copy.hidden=true;status.hidden=false;status.textContent=uiText(battleTransportErrorMessage(made?.reason,made?.message??'密碼產生失敗，請再試一次。'));}
        sync();refresh();
      });
      copy.addEventListener('click',()=>{void copyCode(output,status,'已複製密碼。','請長按密碼欄位手動複製。');});
      inputs[0].addEventListener('input',()=>{generation++;refresh();sync();});
      maker.append(preview,make,output,copy,status);sync();
    }
    refresh();if(maker)partyPanel.append(maker);setPanelFooter(back,confirm);
    // Room-code connection (Owner 2026-10-28): the room carries the existing link
    // invite / reply codes and starts the same deterministic LINK_BATTLE.
    if(onlineLobby?.room&&!onlineLobby.roomOnly){
      const manualBox=element('details','cm-vs5-manual-exchange');
      if(prefill?.codes)manualBox.open=true;
      manualBox.append(element('summary','cm-vs5-manual-exchange__summary','PVP_ADVANCED_MANUAL'),...Array.from(partyPanel.childNodes));
      partyPanel.append(manualBox);
      const startLink=async prepared=>{
        if(entering||!prepared?.ok||cubeDisposed||request!==partyRequest)return;
        entering=true;refresh();entryNotice.hidden=true;
        try{showRefusal(await onEnter(-1,prepared,'LINK_BATTLE'),{});}
        catch(error){if(!cubeDisposed)showRefusal({ok:false,message:'通訊對戰準備失敗，請再交換一次通訊碼。'},{});}
        finally{entering=false;if(!cubeDisposed)refresh();}
      };
      try{lobbyMount=onlineLobby.room(partyPanel,{start:startLink});}catch(error){console.warn(`ONLINE_ROOM_LOBBY: ${error.message}`);}
    }
    if(prefill?.codes&&prefill.mode==='PASSWORD_BATTLE'){
      inputs[0].value=prefill.codes[0]??'';inputs[1].value=prefill.codes[1]??'';passwordRevision++;refresh();
      if(prefill.autoStart&&!confirm.disabled){prefill=null;confirm.click();}
    }
  }

  /** Both ways of playing a friend exist here: the room lobby of the auto battle and the arena's room server. */
  const onlineWays=()=>Boolean(onlineLobby?.arena&&typeof onOpenDataArena==='function'&&(onlineLobby.roomOnly||getLinkSelection));
  /** 連線對戰 (Owner 2026-12-17): two cards, 自走棋對戰 and 3v3 競技場; each goes on to its own room number. */
  function chooseOnline(){
    ++partyRequest;selectedMode='LINK_BATTLE';section.dataset.battleMode='ROOM';
    list.hidden=true;partyPanel.hidden=false;dropLobby();partyPanel.replaceChildren();entryNotice.hidden=true;
    for(const node of matchOnlyNodes)node.hidden=true;
    const back=actionButton('返回賽事選擇');back.addEventListener('click',()=>{if(!entering)void selectMode('TITLE_MATCH');});
    setPanelFooter(back);
    const panel=element('section','cm-online cm-online--link');panel.dataset.onlinePanel='link';
    const ways=element('div','cm-online__ways');
    const way=(kind,onClick)=>{
      const key=element('button','cm-online__way cm-arcade-key');key.type='button';key.dataset.onlineWay=kind;
      const art=element('img','cm-online__way-art');Object.assign(art,{src:`${ONLINE_WAY_ART_BASE}${kind}.webp`,alt:'',decoding:'async',width:512,height:384,draggable:false});
      const words=element('span','cm-online__way-words');
      words.append(element('span','cm-online__way-title',onlineText(kind==='auto'?'linkAuto':'linkArena'),false),element('span','cm-online__way-sub',onlineText(kind==='auto'?'linkAutoSub':'linkArenaSub'),false));
      key.append(art,words);
      key.addEventListener('click',()=>{if(entering||cubeDisposed)return;key.dispatchEvent?.(new CustomEvent('cm-fx',{bubbles:true,detail:{kind:'open'}}));onClick(key);});
      ways.append(key);return key;
    };
    way('auto',()=>{if(onlineLobby.roomOnly)chooseRoom();else void chooseLink();});
    // The arena's door keeps its padlock here too, and a goal that holds the arena answers the press itself.
    const arenaWay=way('arena',key=>{void onOpenDataArena(key,{room:true});});
    markModeLock?.(arenaWay,'ARENA');
    panel.append(element('h3','cm-online__title',onlineText('linkTitle'),false),element('p','cm-online__hint',onlineText('linkHint'),false),ways);
    partyPanel.append(panel);motion.deal(ways.children??[],{delay:80,step:90});
    queueMicrotask(()=>{if(panel.isConnected)ways.firstElementChild?.focus({preventScroll:true});});
  }

  /** Playing a friend (Owner 2026-12-16): open a room or type its number. No codes to copy, nothing else on the page. */
  function chooseRoom(){
    const request=++partyRequest;selectedMode='LINK_BATTLE';section.dataset.battleMode='ROOM';
    list.hidden=true;partyPanel.hidden=false;dropLobby();partyPanel.replaceChildren();entryNotice.hidden=true;
    for(const node of matchOnlyNodes)node.hidden=true;
    const viaDoor=onlineWays();
    const back=viaDoor?actionButton(onlineText('linkBack')):actionButton('返回賽事選擇');back.addEventListener('click',()=>{if(entering)return;if(viaDoor)chooseOnline();else void selectMode('TITLE_MATCH');});
    setPanelFooter(back);
    lobbyMount=onlineLobby.room(partyPanel,{start:async prepared=>{
      if(entering||!prepared?.ok||cubeDisposed||request!==partyRequest)return;
      entering=true;back.disabled=true;entryNotice.hidden=true;
      try{showRefusal(await onEnter(-1,prepared,'LINK_BATTLE'),{});}
      catch{if(!cubeDisposed)showRefusal({ok:false,message:onlineText('roomLoadFailed')},{});}
      finally{entering=false;if(!cubeDisposed)back.disabled=false;}
    }});
  }

  async function chooseLink(){
    const request=++partyRequest;selectedMode='LINK_BATTLE';section.dataset.battleMode=selectedMode;
    list.hidden=true;partyPanel.hidden=false;dropLobby();partyPanel.replaceChildren();entryNotice.hidden=true;
    for(const node of matchOnlyNodes)node.hidden=true;
    const back=actionButton('返回賽事選擇');back.addEventListener('click',()=>{if(!entering)void selectMode('TITLE_MATCH');});
    let setup;
    try{setup=await getLinkSelection();if(!Array.isArray(setup?.candidates))throw new Error('LINK_SELECTION_REQUIRED');}
    catch(error){if(!cubeDisposed&&request===partyRequest){showRefusal({ok:false,message:'通訊對戰載入失敗，請再試一次。'},{});setPanelFooter(back);}return;}
    if(cubeDisposed||request!==partyRequest)return;
    const rolePanel=element('section','cm-vs5-link');
    const title=element('h2','cm-vs5-title','通訊對戰');
    const note=element('p','cm-vs5-entry-notice','LINK_LOCAL_ONLY');
    const steps=element('ol','cm-vs5-exchange-steps');
    for(const key of ['LINK_STEP_1','LINK_STEP_2','LINK_STEP_3'])steps.append(element('li','',key));
    const host=actionButton('建立邀請'),guest=actionButton('加入邀請');
    partyPanel.append(title,note,element('p','cm-vs5-entry-notice',battleTransportText('LINK_VERSION_HINT'),false),steps,host,guest,rolePanel);setPanelFooter(back);
    let roleRevision=0;

    const teamPicker=(container,selected,refresh)=>{
      const controls=[];container.append(element('h3','cm-vs5-link__heading','選擇參賽拍檔（1 至 3 隻）'));
      for(const entry of setup.candidates){
        const button=actionButton(memberName(entry));button.dataset.instanceId=entry.instanceId;button.setAttribute('aria-pressed','false');
        button.disabled=!entry.admission.ok;
        if(!entry.admission.ok)button.append(element('span','cm-vs5-match__fee',entry.admission.message));
        button.addEventListener('click',()=>{if(button.disabled)return;const at=selected.indexOf(entry.instanceId);if(at<0)selected.push(entry.instanceId);else selected.splice(at,1);refresh();});
        controls.push({entry,button});container.append(button);
      }
      return ()=>{for(const {entry,button} of controls){const picked=selected.includes(entry.instanceId);button.setAttribute('aria-pressed',String(picked));button.disabled=entering||!entry.admission.ok||(!picked&&selected.length>=3);}};
    };
    const codeField=(labelText,readOnly=false)=>{
      const label=element('label','cm-vs5-password-label',labelText),field=element('textarea','cm-vs5-link-code');
      field.value='';field.maxLength=(Number.isInteger(setup?.maxLength)?setup.maxLength:VS5_VERSIONED_CODE_MAX_LENGTH)*3;field.setAttribute('maxlength',String(field.maxLength));field.setAttribute('aria-label',uiText(labelText));field.setAttribute('autocomplete','off');field.setAttribute('spellcheck','false');field.setAttribute('autocapitalize','none');
      if(readOnly){field.readOnly=true;field.setAttribute('readonly','');}
      label.append(field);return {label,field};
    };
    const start=async(prepared,refresh)=>{
      if(entering||!prepared?.ok)return;
      entering=true;host.disabled=true;guest.disabled=true;back.disabled=true;entryNotice.hidden=true;
      refresh();
      try{showRefusal(await onEnter(-1,prepared,'LINK_BATTLE'),{});}
      catch(error){if(!cubeDisposed)showRefusal({ok:false,message:'通訊對戰準備失敗，請再交換一次通訊碼。'},{});}
      finally{entering=false;if(!cubeDisposed){host.disabled=false;guest.disabled=false;back.disabled=false;refresh();}}
    };
    const renderRole=isHost=>{
      if(entering)return;
      const revision=++roleRevision,alive=()=>!cubeDisposed&&request===partyRequest&&revision===roleRevision;
      rolePanel.replaceChildren();rolePanel.dataset.role=isHost?'host':'guest';
      const selected=[],invite=codeField(isHost?'邀請碼':'對方邀請碼',isHost),reply=codeField(isHost?'對方回覆碼':'回覆碼',!isHost);
      const versionChoice=element('input');versionChoice.type='checkbox';versionChoice.checked=false;versionChoice.dataset.action='link-version-2';versionChoice.setAttribute('aria-label',battleTransportText('CREATE_V2_INVITE'));
      const versionLabel=element('label','cm-vs5-password-label',battleTransportText('CREATE_V2_INVITE_LABEL'),false);versionLabel.append(versionChoice);if(isHost)rolePanel.append(versionLabel);
      const versionNotice=element('p','cm-vs5-entry-notice');versionNotice.hidden=true;versionNotice.dataset.codeVersionNotice='link';versionNotice.setAttribute('role','status');
      const create=actionButton(isHost?'產生邀請碼':'產生回覆碼',{primary:true}),read=actionButton('LINK_READ_REPLY'),begin=actionButton('LINK_START_LOCAL',{primary:true});
      create.dataset.action='create-code';read.dataset.action='read-reply';begin.dataset.action='start-local';
      const copy=actionButton('CODE_COPY'),copyStatus=element('p','cm-vs5-entry-notice'),notice=element('p','cm-vs5-entry-notice');
      copy.dataset.action='copy-code';copyStatus.setAttribute('role','status');copyStatus.hidden=true;notice.setAttribute('role','status');notice.hidden=true;
      const own=element('section','cm-vs5-team-preview'),opponent=element('section','cm-vs5-team-preview');
      own.dataset.teamRole='local';opponent.dataset.teamRole='opponent';
      let prepared=null,locked=[],version=0,updateButtons=()=>{};
      const incoming=(isHost?reply:invite).field,paste=actionButton('CODE_PASTE'),pasteStatus=element('p','cm-vs5-entry-notice');
      paste.dataset.action='paste-code';paste.setAttribute('aria-label',`${uiText('CODE_PASTE')}: ${incoming.getAttribute('aria-label')}`);
      pasteStatus.hidden=true;pasteStatus.setAttribute('role','status');
      bindCodePaste({button:paste,field:incoming,status:pasteStatus,text:uiText,
        isCurrent:()=>alive()&&!entering,getRevision:()=>version});
      const refresh=()=>{
        updateButtons();host.disabled=guest.disabled=back.disabled=entering;versionChoice.disabled=entering;showTransportVersion(versionNotice,[invite.field.value,reply.field.value],'link');
        invite.field.disabled=reply.field.disabled=paste.disabled=entering;
        create.disabled=entering||selected.length===0||(!isHost&&!invite.field.value.trim());
        read.disabled=entering||!invite.field.value||!reply.field.value.trim();begin.disabled=entering||!prepared;
        copy.disabled=entering||!(isHost?invite:reply).field.value;
        rolePanel.dataset.codeState=prepared?'prepared':locked.length?'locked':'draft';
        const localIndex=prepared?.localTeamIndex??(isHost?0:1);
        const ownTeam=prepared?.parties?.[localIndex]?.map((entry,index)=>{
          const label=isHost?locked[index]:setup.candidates.find(candidate=>candidate.instanceId===entry.instanceId);
          return label&&entry.nativeProfile?{...entry,displayName:memberName(label)}:entry;
        })??(locked.length?locked:selected.map(id=>setup.candidates.find(e=>e.instanceId===id)));
        teamPreview(own,ownTeam,prepared||locked.length?'TEAM_LOCKED':'TEAM_SELECTED');
        opponent.hidden=!prepared;
        if(prepared)teamPreview(opponent,prepared.parties[1-localIndex],'TEAM_OPPONENT_LOCKED');
      };
      const invalidate=(clearInvite=true)=>{
        const hadSnapshot=Boolean(prepared||locked.length||reply.field.value);
        version++;prepared=null;locked=[];reply.field.value='';copyStatus.hidden=true;
        if(clearInvite){invite.field.value='';delete invite.field.dataset.arena;}
        notice.hidden=!hadSnapshot;notice.textContent=uiText('TEAM_EXCHANGE_RESET');
        refresh();
      };
      updateButtons=teamPicker(rolePanel,selected,()=>invalidate(isHost||Boolean(prepared||locked.length||reply.field.value)));
      versionChoice.addEventListener('change',()=>invalidate(true));
      if(isHost)reply.field.addEventListener('input',()=>{version++;prepared=null;copyStatus.hidden=true;refresh();});
      else invite.field.addEventListener('input',()=>invalidate(false));
      const prepare=async operation=>{
        const token=++version;entering=true;prepared=null;notice.hidden=true;copyStatus.hidden=true;refresh();
        try{
          const result=await operation();if(!alive()||token!==version)return;
          if(!result?.ok){showRefusal(result??{ok:false,message:'通訊對戰準備失敗，請重新交換通訊碼。'},{});return;}
          if(isHost&&result.inviteCode&&!result.parties){
            invite.field.value=result.inviteCode;reply.field.value='';invite.field.dataset.arena=String(result.arenaIndex);
            locked=selected.map(id=>({...setup.candidates.find(e=>e.instanceId===id)}));
          }else{prepared=result;if(!isHost)reply.field.value=result.replyCode;}
        }catch{if(alive())showRefusal({ok:false,message:'通訊對戰準備失敗，請重新交換通訊碼。'},{});}
        finally{entering=false;if(alive())refresh();}
      };
      create.addEventListener('click',()=>{
        if(create.disabled)return;const ids=[...selected],code=invite.field.value;
        if(isHost){version++;prepared=null;locked=[];invite.field.value='';reply.field.value='';}
        else reply.field.value='';
        void prepare(()=>isHost?setup.createInvite(ids,versionChoice.checked?{transportVersion:2}:{}):setup.prepareGuest(code,ids));
      });
      read.addEventListener('click',()=>{if(!read.disabled){const a=invite.field.value,b=reply.field.value;void prepare(()=>setup.prepareHost(a,b));}});
      copy.addEventListener('click',()=>{void copyCode((isHost?invite:reply).field,copyStatus);});
      begin.addEventListener('click',()=>{if(!begin.disabled)void start(prepared,refresh);});
      rolePanel.append(own);
      if(isHost)rolePanel.append(create,invite.label,copy,copyStatus,reply.label,paste,pasteStatus,read);
      else rolePanel.append(invite.label,paste,pasteStatus,create,reply.label,copy,copyStatus);
      rolePanel.append(versionNotice,opponent,notice,begin);refresh();
    };
    host.addEventListener('click',()=>renderRole(true));guest.addEventListener('click',()=>renderRole(false));renderRole(true);
    // Quick match / ladder mirror (Owner 2026-10-28): another player's defense
    // team code against the player's own, as the existing PASSWORD_BATTLE.
    if(onlineLobby?.quick){
      const manualBox=element('details','cm-vs5-manual-exchange');
      manualBox.append(element('summary','cm-vs5-manual-exchange__summary','PVP_ADVANCED_MANUAL'),...Array.from(partyPanel.childNodes));
      partyPanel.append(manualBox);
      const startPassword=async codes=>{
        if(entering||!Array.isArray(codes)||cubeDisposed||request!==partyRequest)return;
        entering=true;host.disabled=true;guest.disabled=true;back.disabled=true;entryNotice.hidden=true;
        try{showRefusal(await onEnter(-1,codes,'PASSWORD_BATTLE'),{});}
        catch(error){if(!cubeDisposed)showRefusal({ok:false,message:'密碼對戰準備失敗，請再試一次。'},{});}
        finally{entering=false;if(!cubeDisposed){host.disabled=false;guest.disabled=false;back.disabled=false;}}
      };
      try{lobbyMount=onlineLobby.quick(partyPanel,{start:startPassword});}catch(error){console.warn(`ONLINE_QUICK_LOBBY: ${error.message}`);}
    }
  }
  function renderMatches(nextMatches) {
    if (!Array.isArray(nextMatches)) return;
    matches = nextMatches;
    list.replaceChildren();
    entryNotice.hidden = true;
    // PLAY_FINDINGS_20261222: the machine above keeps its group's name, so the list says which mode it belongs to.
    list.append(element("li", "cm-vs5-matches__title", battleFaceLabel(selectedMode), false));
    if (matches.length === 0) {
      list.append(element("li", "cm-vs5-matches__empty", menuCopy.noMatch));
    }
    for (const match of matches) {
      const item = element("li", "cm-vs5-match");
      item.dataset.recordIndex = String(match.recordIndex);
      // A match is a list choice, not the screen's primary action.
      // The name is its own span, so the ticket layout can give it a full row.
      const button = actionButton("");
      button.append(element("span", "cm-vs5-match__title", selectedMode==='FREE_BATTLE'?match.title:titleEventText(match.recordIndex, "name", match.title ?? `${menuCopy.match} ${match.recordIndex}`)));
      button.classList.add("cm-vs5-match__enter");
      // The opponent crest: the lead species' silhouette when the application
      // knows it, otherwise the VS mark alone. Decoration only.
      const crest = element("span", "cm-vs5-match__crest");
      crest.setAttribute("aria-hidden", "true");
      const crestBody = Number.isSafeInteger(match.crestSpecies) && typeof speciesBody === "function"
        ? speciesBody({ species: match.crestSpecies, still: true, className: "cm-vs5-match__crest-art cm-vs5-match__crest-body" }) : null;
      if (crestBody) {
        crest.append(crestBody);
      } else if (typeof match.crest === "string" && match.crest) {
        const art = element("img", "cm-vs5-match__crest-art");
        art.alt = ""; art.decoding = "async"; art.src = match.crest;
        crest.append(art);
      }
      button.append(crest);
      // A title already won: free to enter, no second prize (FOUNDER_ECONOMY_20261220).
      if (match.replay) item.dataset.replay = "true";
      button.append(element("span", "cm-vs5-match__fee", match.replay ? uiText("已奪冠・免報名費")
        : uiText("報名費 {bits} 位元幣", { bits: Number.isSafeInteger(match.entryFee) ? match.entryFee : "—" })));
      button.append(element("span", "cm-vs5-match__payout",
        match.payout > 0 ? uiText("獎金 {bits} 位元幣", { bits: match.payout })
          : match.replay ? menuCopy.noPayout : uiText("獎金 {none}", { none: menuCopy.noPayout })));
      button.addEventListener("click", async () => {
        if(getPartySelection){await chooseParty(match);return;}
        const result = await onEnter(match.recordIndex,undefined,selectedMode);
        if (result?.ok !== false) return;
        entryNotice.hidden = false;
        entryNotice.dataset.reason = result.reason ?? "ENTRY_REFUSED";
        const fee = result.entryFee ?? match.entryFee;
        const wallet = result.walletBits ?? result.wallet ?? result.bits;
        entryNotice.textContent = uiText(["INSUFFICIENT_FUNDS", "INSUFFICIENT_BITS"].includes(result.reason)
          ? uiText("持有金額不足。 報名費 {fee} 位元幣；持有 {wallet} 位元幣。", { fee, wallet: wallet ?? "—" })
          : (result.message ?? menuCopy.entryRefused ?? "目前無法參加這場對戰。"));
      });
      item.append(button);
      list.append(item);
    }
  }
  renderMatches(matches);
  // When the 3-face hub prism opens on 征途 (Journey), keep the Title Match list hidden
  // until the player explicitly opens 頭銜賽 or 自由對戰, avoiding a stray list under Journey.
  if (typeof onOpenJourney === "function" && typeof mountCube === "function" && !prefill?.mode) {
    list.hidden = true;
  }
  section.append(list, partyPanel, entryNotice);

  // The multi-round tournaments sit in this menu in the original too:
  // ui/conference_list_item.nxr is a row here, not a screen of its own. The
  // cube's Championship face already opens them, so this row is only shown
  // when the cube could not be drawn and would otherwise be the only way in.
  if (typeof onOpenChampionship === "function") {
    conference = actionButton(menuCopy.conference);
    conference.classList.add("cm-vs5-conference");
    conference.hidden = !cubeFailed;
    conference.addEventListener("click", () => onOpenChampionship());
  }

  if (typeof onExit === "function") {
    exit = actionButton(menuCopy.returnHome);
    exit.classList.add("cm-vs5-exit");
    exit.addEventListener("click", () => onExit());
  }
  setMenuFooter();
  section.append(footer);
  if(!prefill?.mode){motion.title(header.querySelector?.(".cm-vs5-title"));motion.deal(header.querySelectorAll?.(".cm-vs5-pillar")??[],{delay:100,step:80});}
  // A friendly spar arrives with both team codes: open the password panel straight away.
  if(prefill?.mode&&prefill.mode!=='TITLE_MATCH')void selectMode(prefill.mode);

  return Object.freeze({
    render(reading = {}) { if(selectedMode==='TITLE_MATCH')renderMatches(reading.matches); },
    relabel() {
      retranslate(root);
      if (arenaLabels) { arenaLabels[0].textContent = arenaText('entry'); arenaLabels[1].textContent = arenaText('entry.description'); }
    },
    inspect() {
      return Object.freeze({
        screen: "BATTLE_SELECT",
        count: matches.length,
        mode: selectedMode,
        cube: cube?.getDiagnostics?.() ?? null
      });
    },
    dispose() {
      cubeDisposed = true;
      motion.dispose();
      dropLobby();
      cube?.dispose?.();
      cube = null;
      root.replaceChildren();
    }
  });
}

/**
 * The clock band. One bar for the 7200 frames and one pip per 900-frame tier,
 * which is what the traced counter at +0x5E98 and its tier at +0x5E9C are.
 */
function clockBand(tierMax) {
  const band = element("div", "cm-vs5-clock");
  band.setAttribute("aria-label", uiText("Match clock"));
  const track = element("div", "cm-vs5-clock__track");
  const fill = element("span", "cm-vs5-clock__fill");
  track.append(fill);
  const pips = element("div", "cm-vs5-clock__pips");
  const marks = [];
  for (let index = 0; index <= tierMax; index += 1) {
    const pip = element("span", "cm-vs5-clock__pip");
    pip.dataset.tier = String(index);
    marks.push(pip);
    pips.append(pip);
  }
  band.append(track, pips);
  return {
    band,
    update(clock) {
      fill.style.width = `${Math.round(clock.ratio * 100)}%`;
      band.dataset.tier = String(clock.tier);
      marks.forEach((pip, index) => { pip.dataset.spent = String(index < clock.tier); });
    }
  };
}

/**
 * The event log band. VS5 is Auto Battle, so this is a record of what happened
 * and never a command menu -- see the contract's notShown.commandMenu.
 */
function eventLogBand(labels) {
  const band = element("section", "cm-vs5-log");
  band.setAttribute("aria-label", uiText("Match record"));
  const line = element("p", "cm-vs5-log__line", "");
  const detail = element("p", "cm-vs5-log__detail", "");
  detail.dataset.badge = uiText("絕招！");
  band.append(line, detail);
  // The dynamic presentation's running record: the latest move or knockout.
  let feed = "";
  return {
    band,
    feed(text, cue = null) {
      feed = String(text ?? "");
      if (band.dataset.ended !== "true") {
        detail.textContent = feed;
        // A signature move cuts in: tier and side drive the ticker's banner.
        detail.dataset.tier = cue?.tier ?? "";
        detail.dataset.side = cue?.side ?? "";
        detail.classList.remove("cm-vs5-log__detail--fresh");
        void detail.offsetWidth;
        detail.classList.add("cm-vs5-log__detail--fresh");
      }
    },
    update(outcome) {
      band.dataset.ended = String(outcome.ended);
      if (!outcome.ended) {
        line.textContent = uiText(labels.running);
        if (detail.textContent !== feed) detail.textContent = feed;
        return;
      }
      band.dataset.verdict = outcome.verdict;
      detail.dataset.tier = "";
      line.textContent = uiText(VS5_VERDICT_LABELS[outcome.verdict] ?? outcome.verdict);
      detail.textContent = uiText(VS5_END_REASON_LABELS[outcome.reason] ?? outcome.reason);
    }
  };
}

function meter(className, label) {
  const wrap = element("div", `cm-vs5-meter ${className}`);
  wrap.setAttribute("aria-label", uiText(label));
  wrap.setAttribute("role", "meter");
  wrap.setAttribute("aria-valuemin", "0");
  const fill = element("span", "cm-vs5-meter__fill");
  wrap.append(fill);
  return { wrap, fill };
}

// Result juice (ui/arcadeFx.js listens): one DOM event, never a dependency.
function arcadeFx(target, kind, text) {
  const Event = target?.ownerDocument?.defaultView?.CustomEvent ?? globalThis.CustomEvent;
  if (!target?.dispatchEvent || typeof Event !== "function") return;
  try { target.dispatchEvent(new Event("cm-fx", { bubbles: true, detail: { kind, text } })); } catch { /* no effects */ }
}

// Keep exact HP/TP current/max text, but allow only the slash/max fragment
// to move to a second line when a narrow three-member card needs it.
function floatingMeterNumerals(value, label) {
  const current = element('span', 'cm-vs5-meter__number-part');
  const maximum = element('span', 'cm-vs5-meter__number-part');
  value.append(current, maximum);
  return next => {
    current.textContent = `${label} ${next.current}`;
    maximum.textContent = ` / ${next.maximum}`;
  };
}

function combatantCard(combatant, compact,hudArt=null, floatingHud=false, onBurstCall=null, badge=null) {
  const card = element("li", `cm-vs5-fighter${compact ? " cm-vs5-fighter--compact" : ""}`);
  card.dataset.slot = String(combatant.slot);
  card.dataset.team = String(combatant.team);
  if (!combatant.present) {
    card.dataset.present = "false";
    card.append(element("span", "cm-vs5-fighter__empty", "—"));
    return { card, update() {} };
  }
  card.dataset.present = "true";
  const name = element("span", "cm-vs5-fighter__name", combatant.displayName ?? uiText(`SLOT ${combatant.slot + 1}`), false);
  if (combatant.bloodline) {
    // Cyber Gachapon metal bloodline: `[時輪] 名字` on the HP plate.
    const badge = element("span", "cm-gacha-badge", `[${combatant.bloodline.title}]`, false);
    badge.style.setProperty("--bloodline", combatant.bloodline.color);
    name.prepend(badge, " ");
    card.dataset.bloodline = combatant.bloodline.family;
  }
  const hp = meter("cm-vs5-meter--hp", "Health");
  const hpValue = element('span', 'cm-vs5-fighter__hp');
  const updateHpNumerals = floatingHud ? floatingMeterNumerals(hpValue, 'HP') : null;
  const portrait=element('img','cm-vs5-fighter__portrait');portrait.alt='';portrait.hidden=true;
  card.append(portrait);
  // Floating HUD (Owner 2026-11-03): a round mini portrait on the plate's
  // corner and the element glyph beside it; neither changes the plate's size.
  let mini=null,miniImage=null,miniSpecies=null;
  if(floatingHud){
    mini=element('span','cm-vs5-fighter__mini');mini.hidden=true;mini.setAttribute('aria-hidden','true');
    miniImage=element('span','cm-vs5-fighter__mini-body');mini.append(miniImage);card.append(mini);
    if(badge){const holder=element('span','cm-vs5-fighter__badge');holder.setAttribute('aria-hidden','true');holder.append(badge);card.append(holder);}
  }
  // BATTLE_STYLE_V1 (2026-11-16): the fighter's current negative status as a glyph and a two-character name.
  const statusChip = element("span", "cm-vs5-fighter__status");
  statusChip.hidden = true;
  let shownStatus = 0;
  card.append(name, statusChip, hp.wrap);
  if (floatingHud) hp.wrap.append(hpValue); else card.append(hpValue);
  let resource = null;
  let sequenceId=0,sequenceStart=0,paintedHp=null,paintedMaxHp=null;
  if (!compact || floatingHud) {
    resource = meter("cm-vs5-meter--resource", "Action resource");
    if (floatingHud) {
      resource.value = element("span", "cm-vs5-meter__value");
      resource.updateNumerals = floatingMeterNumerals(resource.value, 'TP');
      resource.wrap.append(resource.value);
    }
    card.append(resource.wrap);
  }
  // Burst evolution (OWNER_APPROVED_ADAPTATION 2026-11-02): the gauge fills while charging, then drains while
  // the burst form lasts; the plate glows while wrapped or burst and dims while weakened.
  let burstMeter = null, burstPhase = null, shownName = combatant.displayName ?? null;
  if (combatant.burst) {
    // Its own element, not a .cm-vs5-meter: the HP/TP meter readers (and their geometry checks) never see it.
    const wrap = element("div", "cm-vs5-burst-gauge");
    wrap.setAttribute("aria-label", uiText("BATTLE_BURST_GAUGE"));
    wrap.setAttribute("role", "meter");
    wrap.setAttribute("aria-valuemin", "0");
    const fill = element("span", "cm-vs5-burst-gauge__fill");
    wrap.append(fill);
    burstMeter = { wrap, fill };
    card.append(wrap);
  }
  let hitRecoilTimer = null, koFlashTimer = null, wasDown = Boolean(combatant.down);
  return {
    card,
    update(next,frame=0,outcome=null,actingSlot=null) {
      if (next.displayName && next.displayName !== shownName && name.lastChild?.nodeType === 3) {
        name.lastChild.textContent = next.displayName; shownName = next.displayName;
      }
      if (burstMeter && next.burst) {
        const b = next.burst;
        const ratio = b.phase === "CHARGING" ? b.gauge / Math.max(1, b.gaugeMax) : b.phase === "WRAP" ? 1
          : b.phase === "BURST" ? 1 - (b.phaseFrame ?? 0) / Math.max(1, b.burstFrames) : 0;
        burstMeter.fill.style.width = `${Math.round(Math.max(0, Math.min(1, ratio)) * 100)}%`;
        burstMeter.wrap.setAttribute("aria-valuenow", String(Math.round(Math.max(0, Math.min(1, ratio)) * 100)));
        burstMeter.wrap.setAttribute("aria-valuemax", "100");
        card.dataset.burst = b.phase;
        card.dataset.burstReady = String(b.phase === "READY" || (b.phase === "CHARGING" && b.gauge >= b.gaugeMax));
        // Awakening raising (2026-11-02): an opponent about to burst warns the player.
        card.dataset.burstWarn = String(b.warn === true);
        if (b.phase !== burstPhase && b.phase === "BURST") onBurstCall?.(next);
        burstPhase = b.phase;
      }
      const requested=outcome?.ended&&outcome.winningTeam===next.team?9:next.down?5:0;
      if(requested!==sequenceId){sequenceId=requested;sequenceStart=frame;}
      const image=hudArt?.getBattleFrame(next.speciesId,sequenceId,Math.max(0,frame-sequenceStart));
      portrait.hidden=floatingHud||!image;
      if(image){if(portrait.getAttribute('src')!==image.src)portrait.src=image.src;}
      // The plate's round mini portrait: the fighter's own body (Owner 2026-11-12), not an illustration.
      if(mini){if(miniSpecies!==next.speciesId){miniSpecies=next.speciesId;mini.hidden=!hudArt?.setActionPortrait?.(miniImage,next.speciesId,{still:true,lazy:false,floor:0});}}
      const statusCode = next.down ? 0 : next.status?.code ?? 0;
      if (statusCode !== shownStatus) {
        shownStatus = statusCode;
        const key = STATUS_GLYPHS[statusCode];
        statusChip.replaceChildren();
        statusChip.hidden = !key;
        if (key) {
          statusChip.dataset.status = key;
          statusChip.append(battleGlyph(key), element("span", "cm-vs5-fighter__status-name", battleStyleText(`status.${key}`), false));
        } else delete statusChip.dataset.status;
      }
      hp.fill.style.width = `${Math.round(next.hp.ratio * 100)}%`;
      // The arcade rebuild's hit feel: the bar drops at once and a white ghost
      // (the meter's ::before, CSS-delayed) follows after a beat.
      hp.wrap.style?.setProperty?.("--ghost", hp.fill.style.width);
      if (Number.isFinite(paintedHp) && next.hp.current < paintedHp && next.hp.maximum === paintedMaxHp) { // a new maximum is a new body, not a hit
        const drop = paintedHp - next.hp.current;
        arcadeFx(hp.wrap, "damage", `-${drop}`);
        const maxHp = Math.max(1, next.hp.maximum || 1);
        card.dataset.hit = drop / maxHp >= 0.15 ? "heavy" : "normal";
        if (hitRecoilTimer) clearTimeout(hitRecoilTimer);
        hitRecoilTimer = setTimeout(() => { delete card.dataset.hit; hitRecoilTimer = null; }, 240);
      }
      paintedHp = next.hp.current; paintedMaxHp = next.hp.maximum;
      if (!wasDown && next.down) {
        card.dataset.koFlash = "true";
        if (koFlashTimer) clearTimeout(koFlashTimer);
        koFlashTimer = setTimeout(() => { delete card.dataset.koFlash; koFlashTimer = null; }, 420);
      }
      wasDown = Boolean(next.down);
      if (updateHpNumerals) updateHpNumerals(next.hp);
      else hpValue.textContent = uiText("生命值 {hp} / {max}", { hp: next.hp.current, max: next.hp.maximum });
      hp.wrap.setAttribute('aria-label', floatingHud ? `${uiText('Health')} ${next.hp.current} / ${next.hp.maximum}` : uiText(hpValue.textContent));
      hp.wrap.setAttribute("aria-valuenow", String(next.hp.current));
      hp.wrap.setAttribute("aria-valuemax", String(next.hp.maximum));
      card.dataset.down = String(next.down);
      card.dataset.engaged = String(next.engaged);
      // The plate of whoever is acting lights up (its own move or a launch it owns).
      card.dataset.acting = String(!next.down && (Boolean(next.action) || next.slot === actingSlot));
      if (resource) {
        resource.fill.style.width = `${Math.round(next.resource.ratio * 100)}%`;
        resource.wrap.style?.setProperty?.("--ghost", resource.fill.style.width);
        resource.wrap.setAttribute("aria-valuenow", String(next.resource.current));
        resource.wrap.setAttribute("aria-valuemax", String(next.resource.maximum));
        if (resource.updateNumerals) resource.updateNumerals(next.resource);
        resource.wrap.setAttribute("aria-label", `${uiText("Action resource")} ${next.resource.current} / ${next.resource.maximum}`);
      }
    },
    dispose() {
      if (hitRecoilTimer) { clearTimeout(hitRecoilTimer); hitRecoilTimer = null; }
      if (koFlashTimer) { clearTimeout(koFlashTimer); koFlashTimer = null; }
      if (miniImage) hudArt?.clearActionPortrait?.(miniImage);
    }
  };
}

/**
 * The match. `mountField` attaches the Pixi scene to the host this creates; the
 * DOM carries the words the scene cannot draw and nothing else.
 */
export function createBattleFieldView({ root, frame, mountField, onExit,onLoadErrorExit=null,hudArt=null,localTeamIndex=0, askToLeave=null, loadingProgress=null, dynamicFx=false, responsiveLayout=false, ceremonies=null, resonance=null, onBurst=null, fighterBadge=null, bindBurstPress=null, playbackSpeed=1, onPlaybackSpeed=null }) {
  if (!frame || !Array.isArray(frame.combatants)) throw new TypeError("The Battle field view requires a battle frame");
  if (typeof mountField !== "function") throw new TypeError("The Battle field view requires the published field mounter");
  if(![0,1].includes(localTeamIndex))throw new TypeError('The Battle field view requires a local team');

  const section = shell(root, "BATTLE_FIELD", "Battle");
  section.dataset.arena = frame.arena.identifier;
  // Owner 2026-10-12: the dynamic presentation gives the arena most of the
  // screen; the bands keep their order and content (styles in vs5Styles.css).
  if (dynamicFx) { section.dataset.fx = "dynamic"; section.dataset.hud = "floating"; }
  // Owner 2026-11-03: the loading board is opaque and the HUD rows wait for the
  // field, so nothing half-placed shows through the versus board.
  section.dataset.loading = "true";
  if (responsiveLayout && dynamicFx) section.dataset.responsiveBattle = "candidate";
  section.dataset.rosterEvidence = frame.rosterEvidence ?? "PRODUCT_AUTHORED";

  const opponents = element("ul", "cm-vs5-roster cm-vs5-roster--opponent");
  const players = element("ul", "cm-vs5-roster cm-vs5-roster--player");
  const cards = new Map();
  let activeFrame = frame;
  function buildRosterCards(nextFrame) {
    for (const card of cards.values()) card.dispose?.();
    cards.clear();
    opponents.replaceChildren();
    players.replaceChildren();
    for (const combatant of nextFrame.combatants) {
      const compact = combatant.team !== localTeamIndex;
      const built = combatantCard(combatant, compact, hudArt, dynamicFx, next => burstCall(next),
        dynamicFx && typeof fighterBadge === "function" && combatant.present ? fighterBadge(combatant) : null);
      cards.set(combatant.slot, built);
      (compact ? opponents : players).append(built.card);
    }
  }
  buildRosterCards(frame);

  const host = element("div", "cm-vs5-field");
  host.setAttribute("aria-label", uiText("Battle field. The match runs on its own."));
  // Burst evolution call-out over the field: 「爆裂進化！名字」, restarted for each burst.
  const burstBanner = element("p", "cm-vs5-burst-call");
  burstBanner.hidden = true;
  burstBanner.setAttribute("role", "status");
  burstBanner.addEventListener?.("animationend", () => { burstBanner.hidden = true; });
  function burstCall(next) {
    if (viewDisposed) return;
    burstBanner.textContent = uiText("BATTLE_BURST_CALL", { name: next.displayName ?? "" });
    burstBanner.dataset.side = next.team === localTeamIndex ? "player" : "opponent";
    burstBanner.dataset.tier = String(next.burst?.tier ?? 1);
    burstBanner.hidden = false;
    burstBanner.classList.remove("is-live");
    void burstBanner.offsetWidth;
    burstBanner.classList.add("is-live");
  }
  host.append(burstBanner);
  // Awakening raising (OWNER_APPROVED_ADAPTATION 2026-11-02): when a partner's gauge is full the player calls its
  // burst; the ring empties over the wait, and the battle bursts by itself when it runs out.
  const burstButton = element("button", "cm-vs5-burst-button");
  burstButton.type = "button";
  burstButton.hidden = true;
  burstButton.append(element("span", "cm-vs5-burst-button__label", uiText("BATTLE_BURST_BUTTON")));
  const burstHint = element("span", "cm-vs5-burst-hint", uiText("BATTLE_OVER_LIMIT_HINT"), false);
  burstHint.hidden = true;
  burstHint.setAttribute("aria-hidden", "true");
  let burstReadySlot = null;
  // Over-limit burst (AWAKENING_OVERDRIVE_20261109): a long press or a double tap goes over the limit. The caller
  // hands over the press binding; without one the key keeps its single tap.
  const call = (overLimit) => { if (burstReadySlot !== null) onBurst?.(burstReadySlot, { overLimit }); };
  if (bindBurstPress) bindBurstPress(burstButton, { ready: () => burstReadySlot !== null, onStandard: () => call(false), onOverLimit: () => call(true) });
  else burstButton.addEventListener("click", () => call(false));
  if (onBurst) host.append(burstButton, burstHint);
  // The over-limit countdown and the exhaustion that may follow it, over the field.
  const overLimitBadge = element("p", "cm-vs5-over-limit");
  overLimitBadge.hidden = true;
  overLimitBadge.setAttribute("role", "status");
  host.append(overLimitBadge);
  host.setAttribute('aria-busy','true');
  // 2026-10-12: real progress while the arena loads -- steps finish with their
  // loads, bytes are what the network delivered, nothing moves on a timer.
  // The app hands the progress helpers in; this screen imports display copy only.
  const loading=element('div','cm-vs5-field__loading');
  const loadingText=element('p','cm-vs5-field__loading-text','正在準備對戰場地…');
  loadingText.setAttribute('role','status');
  const progress=loadingProgress?.createView?.({steps:[{id:'engine',key:'LOAD_STEP_ENGINE'},{id:'arena',key:'LOAD_STEP_ARENA'},
    {id:'fighters',key:'LOAD_STEP_FIGHTERS'},{id:'effects',key:'LOAD_STEP_EFFECTS'},{id:'scene',key:'LOAD_STEP_SCENE'}]})??null;
  // While the arena loads, the card is a versus board: both sides' names and
  // HP / TP from the frame, the arena badge, then the real progress below.
  const board=element('div','cm-vs5-vsboard');board.setAttribute('aria-hidden','true');
  const boardSide=(mine)=>{
    const side=element('div',`cm-vs5-vsboard__side cm-vs5-vsboard__side--${mine?'player':'opponent'}`);
    side.append(element('span','cm-vs5-vsboard__team',mine?'我方':'對手'));
    // Faction resonance each side carries into the match (Owner 2026-10-29); the caller supplies the renderer.
    const lit=resonance?.[mine?'player':'opponent']??[];if(lit.length&&resonance.render)side.append(resonance.render(lit));
    for(const c of frame.combatants.filter(c=>c.present!==false&&(c.team===localTeamIndex)===mine)){
      const member=element('div','cm-vs5-vsboard__member');
      member.append(element('strong','cm-vs5-vsboard__name',c.displayName??uiText(`SLOT ${c.slot+1}`),false),
        element('span','cm-vs5-vsboard__stats',`HP ${c.hp?.maximum??'—'} · TP ${c.resource?.maximum??'—'}`,false));
      side.append(member);
    }
    return side;
  };
  const arenaBadge=element('span','cm-vs5-vsboard__arena',frame.arena.identifier.replace('BATTLE_',''));
  arenaBadge.dataset.arena=frame.arena.identifier;
  board.append(arenaBadge,boardSide(true),element('span','cm-vs5-vsboard__vs','VS',false),boardSide(false));
  loading.append(board,loadingText);if(progress)loading.append(progress.element);host.append(loading);
  // Existing loading-overlay styling is a visible, classic/FX-failure fallback.
  // Its own class: the loading card is the one thing that must be gone at ready.
  const openingOverlay=element('div','cm-vs5-field__opening');
  const openingText=element('p','cm-vs5-field__loading-text');
  openingText.setAttribute('aria-hidden','true');
  openingOverlay.append(openingText);openingOverlay.hidden=true;
  Object.assign(openingOverlay.style,{display:'none',pointerEvents:'none',animation:'none'});
  host.append(openingOverlay);
  const openingStatus=element('span','');
  openingStatus.setAttribute('role','status');openingStatus.setAttribute('aria-live','polite');
  openingStatus.setAttribute('aria-atomic','true');
  Object.assign(openingStatus.style,{position:'absolute',width:'1px',height:'1px',overflow:'hidden',clipPath:'inset(50%)',whiteSpace:'nowrap'});
  host.append(openingStatus);
  const downloaded=progress?loadingProgress.observeActivity?.(files=>progress.setFiles(files))??null:null;
  const slowNotice=progress?setTimeout(()=>{if(host.getAttribute('aria-busy')==='true')progress.showSlow();},8000):null;
  const stopLoadingTrack=()=>{downloaded?.stop();clearTimeout(slowNotice);};

  // The arena name and the evidence label live INSIDE the clock band: the shell
  // holds the contract's five bands and nothing else, so a sixth child cannot
  // quietly shrink all five out of proportion.
  const clock = clockBand(frame.clockTierMax ?? 7);
  const caption = element("div", "cm-vs5-clock__caption");
  caption.append(element("span", "cm-vs5-kicker", frame.arena.identifier.replace("BATTLE_", "")));
  caption.append(element("span", "cm-vs5-evidence",
    VS5_EVIDENCE_LABELS[frame.rosterEvidence] ?? VS5_EVIDENCE_LABELS.PRODUCT_AUTHORED));
  clock.band.prepend(caption);
  if(resonance?.player?.length&&resonance.render){const strip=resonance.render(resonance.player);strip.classList.add('cm-vs5-resonance');caption.append(strip);}
  if (typeof onPlaybackSpeed === "function") {
    const SPEEDS = [1, 1.5, 2];
    let currentSpeed = SPEEDS.includes(playbackSpeed) ? playbackSpeed : 1;
    const speedBtn = element("button", "cm-vs5-speed", `${currentSpeed}×`, false);
    speedBtn.type = "button";
    speedBtn.dataset.speed = String(currentSpeed);
    speedBtn.setAttribute("aria-label", uiText("BATTLE_SPEED_TOGGLE", { speed: currentSpeed }));
    speedBtn.addEventListener("click", () => {
      currentSpeed = SPEEDS[(SPEEDS.indexOf(currentSpeed) + 1) % SPEEDS.length];
      speedBtn.textContent = `${currentSpeed}×`;
      speedBtn.dataset.speed = String(currentSpeed);
      speedBtn.setAttribute("aria-label", uiText("BATTLE_SPEED_TOGGLE", { speed: currentSpeed }));
      onPlaybackSpeed(currentSpeed);
    });
    clock.band.append(speedBtn);
  }
  const log = eventLogBand({ running: "對戰進行中" });
  const localOutcome=outcome=>localTeamIndex===0?outcome:{...outcome,
    verdict:outcome.verdict==='TEAM_ZERO_AHEAD'?'TEAM_ONE_AHEAD':outcome.verdict==='TEAM_ONE_AHEAD'?'TEAM_ZERO_AHEAD':outcome.verdict,
    winningTeam:outcome.winningTeam===null?null:1-outcome.winningTeam};

  const exit = actionButton("離開對戰");
  exit.hidden=typeof onExit!=='function';
  exit.classList.add("cm-vs5-exit");
  // Leaving a running match abandons it, and this build refunds no fee. One
  // stray tap in the record band used to do that without a word.
  let viewDisposed = false, asking = false, loadingFailed = false, recoveryPending = false;
  if (typeof onExit === "function") exit.addEventListener("click", async () => {
    // The screens import display copy only; the app injects the dialog.
    if (section.dataset.ended === "true" || typeof askToLeave !== "function") { onExit(); return; }
    if (asking) return;
    asking = true;
    let choice = null;
    try {
      choice = await askToLeave({
        title: "要離開這場對戰嗎？",
        message: "離開後對戰會中止並記為放棄，不會獲得獎金；已支付的報名費不會退回。",
        actions: [
          { id: "stay", label: "繼續觀戰", tone: "secondary" },
          { id: "leave", label: "離開對戰", tone: "danger" }
        ],
        cancelId: "stay"
      });
    } finally { asking = false; }
    // The match may have judged itself while the question was open.
    if (choice === "leave" && !viewDisposed && section.dataset.ended !== "true") onExit();
  });
  log.band.append(exit);

  // The tutorial keeps its ordinary exit locked. Failed presentation has a
  // separate, app-owned save-and-title route so Continue can retry its checkpoint.
  const recover = actionButton("FIELD_LOAD_RETURN");
  recover.dataset.loadAction = 'return';
  recover.hidden = true;
  loading.append(recover);
  recover.addEventListener('click', async () => {
    if (viewDisposed || !loadingFailed || recoveryPending || typeof onLoadErrorExit !== 'function') return;
    recoveryPending = true; recover.disabled = true;
    try {
      if (await onLoadErrorExit() === false && !viewDisposed)
        loadingText.textContent = uiText('FIELD_LOAD_SAVE_FAILED');
    } catch (error) {
      if (!viewDisposed) loadingText.textContent = uiText('FIELD_LOAD_SAVE_FAILED');
      console.warn('BATTLE_LOAD_RECOVERY', error);
    } finally {
      recoveryPending = false;
      if (!viewDisposed) recover.disabled = false;
    }
  });

  // The five bands the contract declares, in its order: clock, the opponent's
  // three, the field, the player's three, the record.
  section.append(clock.band, opponents, host, players, log.band);

  // HUD-aware safe window (Owner 2026-11-03): the field pixels the floating
  // rows cover -- the arena badge and the opponent cards above, the player
  // cards and the record below. The scene keeps every fighter between them;
  // the cut-in strip and the versus card read the same edges from CSS.
  let safe = {top: 0, bottom: 0}, safeMeasured = false;
  const measureSafe = () => {
    if (viewDisposed || section.dataset.hud !== "floating" || typeof host.getBoundingClientRect !== "function") return safe;
    const field = host.getBoundingClientRect();
    if (!(field.height > 0)) return safe;
    const visible = node => node && !node.hidden && node.getClientRects?.().length > 0;
    const above = [clock.band, opponents].filter(visible).map(node => node.getBoundingClientRect().bottom);
    const below = [players, log.band].filter(visible).map(node => node.getBoundingClientRect().top);
    const top = above.length ? Math.max(0, Math.max(...above) - field.top) : 0;
    const bottom = below.length ? Math.max(0, field.bottom - Math.min(...below)) : 0;
    // A HUD row is never allowed to claim more than 45 % of the field.
    const next = {top: Math.round(Math.min(top, field.height * 0.45)), bottom: Math.round(Math.min(bottom, field.height * 0.45))};
    if (next.top !== safe.top || next.bottom !== safe.bottom || !safeMeasured) {
      safe = next; safeMeasured = true;
      host.style?.setProperty?.("--battle-safe-top", `${safe.top}px`);
      host.style?.setProperty?.("--battle-safe-bottom", `${safe.bottom}px`);
      host.dataset.safeTop = String(safe.top); host.dataset.safeBottom = String(safe.bottom);
    }
    return safe;
  };
  const SafeObserver = globalThis.ResizeObserver;
  const safeObserver = typeof SafeObserver === "function" ? new SafeObserver(() => measureSafe()) : null;
  for (const node of [host, clock.band, opponents, players, log.band]) safeObserver?.observe(node);

  // Ceremony (2026-10-15): the two sides meet at the top of the arena as it
  // opens. A toast: it takes no input and leaves the native READY/FIGHT cue,
  // which owns the centre, untouched.
  let versus = null;
  const sideNames = (mine) => frame.combatants.filter((c) => c.present !== false && (c.team === localTeamIndex) === mine)
    .map((c) => c.displayName ?? uiText(`SLOT ${c.slot + 1}`));
  const field = mountField({ host, progress, safeInsets: () => safeMeasured ? safe : measureSafe(),
    onReady(){if(viewDisposed)return;loadingFailed=false;stopLoadingTrack();host.setAttribute('aria-busy','false');loading.remove();section.dataset.loading='false';measureSafe();
      if(viewDisposed||versus)return;
      versus=ceremonies?.versus?.({host,playerLabel:uiText('我方'),playerNames:sideNames(true),
        opponentLabel:uiText('對手'),opponentNames:sideNames(false),onDone:()=>{versus=null;}})??null;},
    onError(){if(viewDisposed)return;loadingFailed=true;stopLoadingTrack();progress?.fail();host.setAttribute('aria-busy','false');loading.dataset.state='error';section.dataset.loading='error';
      recover.hidden=typeof onLoadErrorExit!=='function';
      loadingText.textContent=uiText(recover.hidden?'對戰場地載入失敗，請返回牧場後再試。':'BATTLE_LOAD_ERROR_TUTORIAL');}
  });

  let cardPulseTimer = null;
  return Object.freeze({
    /** A line for the record band from the dynamic presentation. */
    feed(text, cue = null) {
      if (viewDisposed) return;
      const team = cue ? activeFrame.combatants.find((c) => c.slot === cue.slot)?.team : undefined;
      log.feed(text, cue && { tier: cue.tier, side: team === undefined ? "" : team === localTeamIndex ? "player" : "opponent" });
    },
    /** Highlight a thrown tamer skill card in the live ticker and pulse the affected side's HUD cards. */
    announceSkillCard({ name = "", effect = "", side = "player" } = {}) {
      if (viewDisposed || !name) return;
      log.feed(uiText("BATTLE_CARD_LOG", { name, effect }), { tier: "special", side });
      const row = side === "opponent" ? opponents : players;
      if (row?.dataset) {
        delete players.dataset.cardPulse;
        delete opponents.dataset.cardPulse;
        row.dataset.cardPulse = side;
        if (cardPulseTimer) clearTimeout(cardPulseTimer);
        cardPulseTimer = setTimeout(() => {
          cardPulseTimer = null;
          if (!viewDisposed) { delete players.dataset.cardPulse; delete opponents.dataset.cardPulse; }
        }, 700);
      }
    },
    /** WAVE_RUN: refresh HUD roster cards in place when the next wave spawns on the same field. */
    setWaveFrame(nextFrame) {
      if (viewDisposed || !nextFrame?.combatants) return;
      activeFrame = nextFrame;
      buildRosterCards(nextFrame);
      section.dataset.ended = "false";
      delete section.dataset.verdict;
      delete section.dataset.endReason;
      measureSafe();
    },
    /** Called with each view the presentation source publishes. */
    render(view) {
      if(viewDisposed)return;
      const cue=view.opening?.cue;
      const copy=battleOpeningText(cue);
      if(openingText.textContent!==copy)openingText.textContent=copy;
      if(openingStatus.textContent!==copy)openingStatus.textContent=copy;
      // Keep accessible DOM copy even when Pixi owns the visible banner.
      openingOverlay.hidden=!cue || view.openingFxVisible===true;
      openingOverlay.style.display=openingOverlay.hidden?'none':'grid';
      // Whoever is acting: the special prelude's caster, else the owner of a live launch.
      const actingSlot = view.specialPrelude?.slot ?? (view.nativeLifecycle?.active ?? []).find(launch => Number.isInteger(launch?.ownerSlot))?.ownerSlot ?? null;
      for (const combatant of view.combatants) {
        if (!combatant.present) continue;
        cards.get(combatant.slot)?.update(combatant,view.animationFrame??0,view.outcome,actingSlot);
      }
      const ready = view.combatants.find((c) => c.present && c.team === localTeamIndex && c.burst?.phase === "READY") ?? null;
      const over = view.combatants.find((c) => c.present && c.team === localTeamIndex && ((c.burst?.phase === "BURST" && c.burst.overLimit) || c.burst?.phase === "EXHAUSTED")) ?? null;
      overLimitBadge.hidden = !over || view.outcome.ended;
      if (over) {
        const exhausted = over.burst.phase === "EXHAUSTED";
        const left = Math.max(0, Math.ceil(((exhausted ? over.burst.exhaustFrames : over.burst.burstFrames) - (over.burst.phaseFrame ?? 0)) / 60));
        overLimitBadge.dataset.state = exhausted ? "exhausted" : "over";
        overLimitBadge.textContent = uiText(exhausted ? "BATTLE_EXHAUSTED" : "BATTLE_OVER_LIMIT_LEFT", { name: over.displayName ?? "", seconds: left });
      }
      burstReadySlot = ready?.slot ?? null;
      burstButton.hidden = !ready || view.outcome.ended;
      burstHint.hidden = burstButton.hidden;
      if (ready) {
        // Owner 2026-11-08: READY waits for the player's press, so the ring stays full instead of counting down.
        burstButton.style.setProperty("--burst-left", "1");
        if (ready.bloodline?.color) burstButton.style.setProperty("--bloodline", ready.bloodline.color); else burstButton.style.removeProperty("--bloodline");
        burstButton.setAttribute("aria-label", uiText("BATTLE_BURST_BUTTON_FOR", { name: ready.displayName ?? "" }));
      }
      clock.update(view.clock);
      log.update(localOutcome(view.outcome));
      section.dataset.ended = String(view.outcome.ended);
      if (view.outcome.ended) {
        section.dataset.verdict = view.outcome.verdict;
        section.dataset.endReason = view.outcome.reason;
      }
    },
    inspect() {
      return Object.freeze({
        screen: "BATTLE_FIELD",
        arena: frame.arena.identifier,
        cards: cards.size,
        bands: [...section.children].map((child) => child.className.split(" ")[0])
      });
    },
    dispose() {
      viewDisposed = true;
      if (cardPulseTimer) { clearTimeout(cardPulseTimer); cardPulseTimer = null; }
      for (const card of cards.values()) card.dispose?.();
      safeObserver?.disconnect();
      versus?.dispose();
      stopLoadingTrack();
      field?.dispose?.();
      root.replaceChildren();
    }
  });
}

/** The result. One verdict, one reason, one way out. */
/**
 * The battle result -- the original's eight-scene sequence, not one page.
 *
 * The ROM carries eight scenes under battle_result, and their node tables say
 * what each one is for:
 *
 *   result_sub_scene        digimon1..3 + text   the verdict over the three slots
 *   result_sub_prize_scene  get1..6, have1..6    what was won against what is held
 *   result_sub_rankup_scene tamer_rank + text    the rank award
 *   result_sub_titleget     medal1..7, title_name, title_medal_get
 *   result_sub_status_scene battle0..3, win...   per-creature battle and win tallies
 *   battle_result_log_scene log_space
 *   result_sub_base                              the shared frame
 *   result_sub_net_scene                         the network variant
 *
 * A panel is only shown when this build has a traced source for it. The status
 * panel is NOT shown: per-creature battle counts and win rates have no traced
 * read site, and filling battle0..3 with zeroes would read as a real tally. The
 * net panel is out of scope for a single-player product.
 *
 * Panels advance one at a time, which is how the original presents them; the
 * last one returns home.
 */
/**
 * What each side did in the match (Owner 2026-11-03): damage dealt and
 * knockouts per partner, read from the presentation's own hit record, with
 * the winning side's top scorer marked MVP. Display only; no settlement.
 */
function resultSummary(summary, winningTeam) {
  const box = element("div", "cm-vs5-result__summary");
  let mvp = null;
  for (const row of summary.rows) if (row.team === winningTeam && (!mvp || row.damage > mvp.damage)) mvp = row;
  for (const side of ["player", "opponent"]) {
    const rows = summary.rows.filter(row => row.side === side);
    if (!rows.length) continue;
    const group = element("section", "cm-vs5-result__side");
    group.dataset.side = side;
    // One header line names the columns; each partner is then one line.
    const head = element("p", "cm-vs5-result__row cm-vs5-result__row--head");
    head.append(element("span", "cm-vs5-result__side-title", side === "player" ? "我方" : "對手"),
      element("span", "cm-vs5-result__stat", "傷害"), element("span", "cm-vs5-result__stat", "擊倒"));
    group.append(head);
    for (const row of rows) {
      const line = element("p", "cm-vs5-result__row");
      line.dataset.down = String(Boolean(row.down));
      const name = element("span", "cm-vs5-result__row-name", row.name, false);
      if (row === mvp && row.damage > 0) { line.dataset.mvp = "true"; name.prepend(element("span", "cm-vs5-result__mvp", "MVP", false)); }
      line.append(name, element("span", "cm-vs5-result__stat", formatBits(row.damage), false),
        element("span", "cm-vs5-result__stat", String(row.knockouts), false));
      group.append(line);
    }
    box.append(group);
  }
  return box;
}

export function createBattleResultView({ root, outcome, receipt = null, matchTitle = null, matchNotes = [], progression=null, statistics=null, unlocks=[], gachaDrop=null, syncPanel=null, followUp=null, hudArt=null, onExit, exitLabel="返回牧場", feedback = null, highlight = null, tutorial=false, responsiveLayout=false, ceremonies=null, titles=null, brag=null, summary=null, sponsor=null, tacticRecord=null, diagnosis=null, loopActions=null, pvpMeta=null }) {
  if (!outcome || typeof outcome !== "object") throw new TypeError("The Battle result requires an outcome");
  let disposed=false;

  const section = shell(root, "BATTLE_RESULT", "Battle result");
  if (responsiveLayout) section.dataset.responsiveBattle = "candidate";
  section.dataset.verdict = outcome.verdict;
  section.dataset.endReason = outcome.reason;

  // Feedback tier. The app decides it from its own settled receipt and hands
  // the important-highlight template in; this view only says where the plate
  // is and what figure it shows. Any other result uses the ordinary entrance.
  const tier = feedback?.tier === "highlight" && typeof highlight === "function" ? "highlight" : "result";
  section.dataset.feedback = tier;
  const settlement = tier === "highlight" && Number.isSafeInteger(feedback.settlement?.credited) && feedback.settlement.credited >= 0
    ? feedback.settlement : null;
  let amountNode = null;

  const panels = [];

  // result_sub_scene -- the verdict.
  panels.push({
    id: "RESULT",
    scene: "result_sub_scene",
    build() {
      const frag = document.createDocumentFragment();
      const header = element("header", "cm-vs5-header");
      header.append(element("span", "cm-vs5-kicker", VS5_END_REASON_LABELS[outcome.reason] ?? outcome.reason));
      header.append(element("h1", "cm-vs5-title", VS5_VERDICT_LABELS[outcome.verdict] ?? outcome.verdict));
      frag.append(header);
      if(tutorial)frag.append(element('p','cm-vs5-result__detail',tutorialBattleText().policy));
      // A level verdict is shown as a loss because OVL19 0x02110B5C demotes it
      // before anything reads it. The reason stays visible so running out of
      // time is still distinguishable from being knocked down.
      if (outcome.winningTeam === null) {
        frag.append(element("p", "cm-vs5-result__detail", "雙方都未取得領先。"));
      }
      // The settled prize, counted up by the highlight and always ending on
      // the receipt's own figure; the prize panel that follows has the rest.
      if (settlement) {
        const line = element("p", "cm-vs5-result__settlement");
        amountNode = element("strong", "cm-vs5-result__amount", formatBits(settlement.credited), false);
        line.append(element("span", "cm-vs5-result__settlement-label", "獎金 +"), amountNode, element("span", "", "位元幣"));
        if (settlement.clamped) line.append(element("span", "cm-vs5-result__cap", "持有金額已達上限"));
        frag.append(line);
      }
      if (summary?.rows?.length) frag.append(resultSummary(summary, outcome.winningTeam));
      if (pvpMeta?.label) {
        const pvpBox = element("section", "cm-vs5-result__pvp");
        pvpBox.dataset.pvpKind = pvpMeta.kind ?? "";
        pvpBox.append(element("strong", "cm-vs5-result__pvp-title", pvpMeta.label, false));
        const statusEl = element("p", "cm-vs5-result__pvp-status", pvpMeta.statusText ?? "", false);
        statusEl.setAttribute("role", "status");
        pvpBox.append(statusEl);
        pvpMeta.bindStatus?.(statusEl);
        frag.append(pvpBox);
      }
      if (diagnosis?.items?.length) {
        const diagBox = element("section", "cm-vs5-result__diagnosis");
        diagBox.dataset.won = String(Boolean(diagnosis.won));
        const heading = element("h2", "cm-vs5-result__diagnosis-title", diagnosis.title, false);
        diagBox.append(diagnosis.won ? withUiIcon(heading, "trophy") : withGameIcon(heading, "sparkle"));
        const ul = element("ul", "cm-vs5-result__diagnosis-list");
        for (const item of diagnosis.items) {
          const li = element("li", "cm-vs5-result__diagnosis-item", item.text, false);
          li.dataset.kind = item.kind ?? "";
          ul.append(li);
        }
        diagBox.append(ul);
        frag.append(diagBox);
      }
      return frag;
    }
  });

  // result_sub_prize_scene has "get" and "have" values. Both come from the
  // app's wallet receipt, never from the advertised catalog payout. A missing
  // receipt must not read as either a successful credit or a zero-valued prize.
  const credited = receipt?.status === "SETTLED"
    && Number.isSafeInteger(receipt.credited) && receipt.credited >= 0
    && Number.isSafeInteger(receipt.walletAfter) && receipt.walletAfter >= 0;
  section.dataset.settlement = credited ? "SETTLED" : "NOT_CREDITED";
  if(!tutorial)panels.push({
    id: "PRIZE",
    scene: "result_sub_prize_scene",
    build() {
      const frag = document.createDocumentFragment();
      // Kicker and title share a header, as the verdict panel does, so the
      // title plate no longer sits over its own label.
      const head = element("header", "cm-vs5-header");
      head.append(element("span", "cm-vs5-kicker", "獎金"),
        element("h1", "cm-vs5-title", credited ? formatBits(receipt.credited) : "—"));
      frag.append(head);
      if (!credited) {
        frag.append(element("p", "cm-vs5-result__detail", "獎金尚未入帳。"));
        return frag;
      }
      // The receipt's wallet is the original purse only; the beacon's, the 賞金 talent's and the skill cards' shares of this match
      // reached the wallet too (each already inside the wallet cap), so the figure shown is what the player holds.
      const held = receipt.walletAfter + (gachaDrop?.bonusBits > 0 ? gachaDrop.bonusBits : 0) + (gachaDrop?.talentBits > 0 ? gachaDrop.talentBits : 0)
        + (gachaDrop?.cardBits > 0 ? gachaDrop.cardBits : 0);
      frag.append(element("p", "cm-vs5-result__detail", uiText("持有 {bits} 位元幣", { bits: held })));
      if (receipt.clamped) {
        frag.append(element("p", "cm-vs5-result__detail",
          uiText("獎金 {bits} 位元幣；持有金額已達上限。", { bits: receipt.rewardBits })));
      } else if (receipt.credited === 0) {
        frag.append(element("p", "cm-vs5-result__detail", "本場沒有獲得獎金。"));
      }
      if (matchTitle) frag.append(element("p", "cm-vs5-result__detail", matchTitle));
      for (const note of matchNotes ?? []) frag.append(element("p", "cm-vs5-result__detail cm-vs5-result__note", note, false));
      // Cyber Gachapon drop (OWNER_APPROVED_ADAPTATION 2026-10-29): only this match's own win.
      if (gachaDrop?.tickets > 0) {
        const drop = element("p", "cm-vs5-result__detail cm-vs5-result__gacha",
          uiText("數碼轉蛋券 ×{n}", { n: gachaDrop.tickets }));
        // The one gacha ticket picture (cyberGachaIcons.js), built here so this view imports display copy only.
        const ticket = document.createElement("img");
        Object.assign(ticket, { className: "cm-gacha-drop-ticket", src: "assets/production/ui/cyber-gacha-r1/gacha_ticket.webp", alt: "", decoding: "async" });
        ticket.setAttribute("aria-hidden", "true");
        drop.prepend(ticket);
        drop.dataset.gachaTickets = String(gachaDrop.tickets);
        frag.append(drop);
        if (gachaDrop.bonusBits > 0) frag.append(element("p", "cm-vs5-result__detail cm-vs5-result__gacha",
          uiText("賞金信標加成 +{bits} 位元幣", { bits: gachaDrop.bonusBits })));
        // The Ω beacon's metal shard (2026-11-02); the caller names it.
        for (const name of gachaDrop.metalNames ?? []) frag.append(element("p", "cm-vs5-result__detail cm-vs5-result__gacha",
          uiText("賞金信標掉落：{item}", { item: uiText(name) }), false));
      }
      // The trader talent 賞金 (TAMER_TALENTS_T2_20261118): its share of this match's purse.
      if (gachaDrop?.talentBits > 0) {
        const bounty = element("p", "cm-vs5-result__detail cm-vs5-result__gacha",
          uiText("賞金天賦 +{bits} 位元幣", { bits: gachaDrop.talentBits }));
        bounty.dataset.talentBits = String(gachaDrop.talentBits);
        frag.append(bounty);
      }
      // What the trader's skill cards thrown in this match paid (ROADMAP_R4_20261118).
      for (const [count, text] of [[gachaDrop?.cardBits, "技能卡 +{n} 位元幣"], [gachaDrop?.cardCrystals, "技能卡 +{n} 結晶"], [gachaDrop?.cardTickets, "技能卡 +{n} 轉蛋券"]])
        if (count > 0) frag.append(element("p", "cm-vs5-result__detail cm-vs5-result__gacha", uiText(text, { n: count })));
      return frag;
    }
  });

  // Battle-plan record (TACTIC_PRACTICE_LOOP_20261116): counted facts from this match, built by the app.
  if (tacticRecord?.lines?.length) {
    panels.push({ id: "TACTIC", scene: "result_sub_status_scene", build() {
      const frag = document.createDocumentFragment(), head = element("header", "cm-vs5-header cm-vs5-result__tactic");
      head.append(element("span", "cm-vs5-kicker", tacticRecord.kicker, false), element("h1", "cm-vs5-title", tacticRecord.title, false));
      const list = element("ul", "cm-vs5-result__tactic-lines");
      for (const line of tacticRecord.lines) list.append(element("li", "cm-vs5-result__detail", line, false));
      frag.append(head, list);
      return frag;
    } });
  }
  // Sync EXP (OWNER_APPROVED_ADAPTATION 2026-11-09): the app builds the panel from its settled gains.
  if(syncPanel?.node){
    panels.push({id:'SYNC',scene:'product_sync_exp',build(){
      const frag=document.createDocumentFragment();
      const head=element('header','cm-vs5-header');
      head.append(element('span','cm-vs5-kicker',syncPanel.kicker,false),element('h1','cm-vs5-title',syncPanel.title,false));
      frag.append(head,syncPanel.node);
      queueMicrotask(()=>{if(!disposed)syncPanel.play();});
      return frag;
    }});
  }
  // The sponsor contract this match carried (AWAKENING_OVERDRIVE_20261109): paid out, or the stake kept.
  if (sponsor) {
    panels.push({ id: "SPONSOR", scene: "result_sub_prize_scene", build() {
      const frag = document.createDocumentFragment(), head = element("header", "cm-vs5-header cm-vs5-result__sponsor");
      head.dataset.met = String(sponsor.met);
      head.append(element("span", "cm-vs5-kicker", uiText(`SPONSOR_${sponsor.contractId}_NAME`), false),
        element("h1", "cm-vs5-title", sponsor.met ? uiText("SPONSOR_WON", { bits: sponsor.payout }) : uiText("SPONSOR_LOST", { bits: sponsor.stake }), false));
      frag.append(head);
      for (const line of sponsor.lines ?? []) frag.append(element("p", "cm-vs5-result__detail", line, false));
      return frag;
    } });
  }
  if(credited&&receipt.won&&Number.isInteger(progression?.rankBefore)&&Number.isInteger(progression?.rankAfter)&&progression.rankAfter>progression.rankBefore){
    panels.push({id:'RANK',scene:'result_sub_rankup_scene',build(){
      // RANK_UP_CEREMONY_20261216: the one rank by name (紅階 → 白階); the ceremony plays over this page (presentRank).
      const frag=document.createDocumentFragment();frag.append(element('span','cm-vs5-kicker',uiText('馴獸師升階'),false),
        element('h1','cm-vs5-title',`${progression.rankBeforeName??progression.rankBefore} → ${progression.rankAfterName??progression.rankAfter}`,false));return frag;
    }});
  }
  if(credited&&receipt.won&&progression?.earnedTitles?.length){
    panels.push({id:'TITLE',scene:'result_sub_titleget',build(){
      const frag=document.createDocumentFragment();if (!titles) frag.append(element('span','cm-vs5-kicker','取得頭銜'));
      for(const title of progression.earnedTitles){
        const medal=hudArt?.getMedal?.(title.id);
        if(medal){const img=element('img','cm-vs5-result__medal');img.src=medal.src;img.alt='';img.width=medal.width*2;img.height=medal.height*2;frag.append(img);}
        if (titles) frag.append(titles.award(title.id));
        frag.append(element('h1','cm-vs5-title',title.name));
      }return frag;
    }});
  }
  if(statistics){panels.push({id:'STATUS',scene:'result_sub_status_scene',build(){
    const frag=document.createDocumentFragment();frag.append(element('h1','cm-vs5-title','戰績'));
    const rows=element('dl','cm-vs5-result__statistics');
    for(const [label,value] of [['對戰場次',statistics.battles??'—'],['勝率',statistics.winPercent===null?'—':`${statistics.winPercent}%`],['頭銜數',statistics.titleCount]]){
      rows.append(element('dt','',label),element('dd','',String(value)));
    }
    frag.append(rows);return frag;
  }});}
  if(unlocks.length){panels.push({id:'LOG',scene:'battle_result_log_scene',build(){
    const frag=document.createDocumentFragment();frag.append(element('h1','cm-vs5-title','新解鎖'));
    for(const item of unlocks)frag.append(element('p','cm-vs5-result__detail',item.name));return frag;
  }});}
  const advance = actionButton("下一頁", { primary: true });
  const exit = actionButton(exitLabel, { primary: true });
  // Owner 2026-11-10: a Journey tower result offers the next floor (or a retry) beside the way out.
  const follow = followUp ? actionButton(followUp.label, { primary: true }) : null;
  if (follow) {
    follow.classList.add("cm-vs5-result__follow");
    exit.classList.remove("cm-vs5-action--primary");
    follow.addEventListener("click", () => { if (!disposed) followUp.onClick(); });
  }
  exit.classList.add("cm-vs5-exit");
  if (typeof onExit === "function") exit.addEventListener("click", () => onExit());
  const nextRow = !tutorial && Array.isArray(loopActions) && loopActions.length
    ? element("div", "cm-vs5-result__next-row")
    : null;
  if (nextRow) {
    for (const action of loopActions) {
      if (!action || typeof action.onClick !== "function") continue;
      const btn = actionButton(action.label, { primary: Boolean(action.primary) });
      btn.classList.add("cm-vs5-result__next-btn");
      if (action.id) btn.dataset.loopAction = action.id;
      btn.addEventListener("click", () => { if (!disposed) action.onClick(); });
      nextRow.append(btn);
    }
  }

  const body = element("div", "cm-vs5-result__body");
  const characterHost=element('div','cm-vs5-result__characters');
  characterHost.setAttribute('aria-label',uiText('參賽拍檔'));
  // Owner 2026-11-09: a spotlight from above -- cone, light shafts and drifting dust -- drawn
  // behind the characters in CSS (screenLayout.css); decoration only.
  const spot=element('div','cm-vs5-result__spot');spot.setAttribute('aria-hidden','true');
  const dust=element('i','cm-vs5-result__dust');dust.append(element('i','cm-vs5-result__motes'));
  const cone=element('i','cm-vs5-result__cone');cone.append(element('i','cm-vs5-result__shafts'),dust);spot.append(cone);
  const resultStage=element('div','cm-vs5-result__stage');resultStage.append(spot,characterHost,body);
  let index = 0;
  // Ceremony (2026-10-15): the first time the title page (result_sub_titleget)
  // is reached, the medal is presented before the page settles under it. The
  // title is already recorded by the app; this only shows it.
  let medalShown = false, medalCeremony = null;
  function presentMedal() {
    const titles = progression?.earnedTitles ?? [];
    if (medalShown || !titles.length) return;
    medalShown = true;
    const names = titles.map((title) => title.name).join(uiText('、'));
    medalCeremony = ceremonies?.medal?.({ host: root, label: uiText('取得頭銜：{title}', { title: names }),
      kicker: uiText('徽章獲得'), title: names,
      meta: titles.length > 1 ? uiText('一次取得 {count} 個頭銜', { count: titles.length }) : uiText('頭銜賽勝利紀錄'),
      medal: hudArt?.getMedal?.(titles[0].id) ?? null, hint: uiText('輕觸繼續'),
      onDone: () => { medalCeremony = null; } }) ?? null;
  }

  // RANK_UP_CEREMONY_20261216: the first time the 升階 page is reached, the rank-up ceremony plays over it.
  // The rank is already saved; main.js owns the ceremony and marks the rise as shown.
  let rankPresented = false, rankCeremony = null;
  function presentRank() {
    if (rankPresented) return;
    rankPresented = true;
    rankCeremony = ceremonies?.rankUp?.({ host: root }) ?? null;
  }

  function paint() {
    body.replaceChildren(panels[index].build());
    if (panels[index].id === 'TITLE') presentMedal();
    if (panels[index].id === 'RANK') presentRank();
    section.dataset.panel = panels[index].id;
    section.dataset.originalScene = panels[index].scene;
    const last = index === panels.length - 1;
    advance.hidden = last;
    exit.hidden = !last;
    if (follow) follow.hidden = !last;
    if (nextRow) nextRow.hidden = !last;
  }

  let entrance = null;
  advance.addEventListener("click", () => {
    // While the highlight plays, the first press lands it; the next advances.
    if (entrance && section.dataset.entrance !== "DONE") {
      entrance.skip?.();
      section.dataset.entrance = "DONE";
      return;
    }
    if (index < panels.length - 1) { index += 1; paint(); }
  });

  section.append(resultStage, advance, ...(follow ? [follow] : []), ...(nextRow ? [nextRow] : []), exit);
  // Owner 2026-10-29: a won battle can be shared as a brag card (product-authored; not a result scene).
  if (!tutorial && outcome.winningTeam === 0 && typeof brag?.onOpen === "function") {
    const share = document.createElement("button");
    share.type = "button"; share.className = "cm-brag-cta cm-brag-cta--result cm-arcade-key"; share.dataset.onlineAction = "brag-card";
    // Owner 2026-11-09: a short key in the result's action row; the full sentence is its accessible name.
    share.textContent = brag.shortLabel ?? brag.label ?? "";
    brag.decorate?.(share);
    if (brag.shortLabel && brag.label) share.setAttribute("aria-label", brag.label);
    share.addEventListener("click", () => { brag.onOpen(share); });
    section.insertBefore(share, advance);
  }
  paint();

  if (tier === "highlight") {
    section.dataset.entrance = "PREPARE";
    try {
      entrance = highlight({
        host: resultStage,
        focus: body,
        target: settlement?.credited ?? 0,
        onPhase(phase) { section.dataset.entrance = phase; },
        onValue(value) { if (amountNode) amountNode.textContent = formatBits(value); }
      }) ?? null;
    } catch { entrance = null; }
    if (!entrance) section.dataset.entrance = "DONE";
  }

  return Object.freeze({
    getCharacterHost:()=>characterHost,
    setHudArt(art) {
      if(disposed)return;
      hudArt=art;
      // Refresh only the currently visible medal panel. Keep its page index,
      // navigation buttons/focus, settled numbers and highlight lifecycle.
      if(panels[index].id==='TITLE')paint();
      // A medal ceremony that started before the art arrived gets its medal.
      if(medalCeremony)medalCeremony.setMedal?.(hudArt?.getMedal?.(progression?.earnedTitles?.[0]?.id)??null);
    },
    render() {},
    inspect() {
      return Object.freeze({
        settlement: credited ? "SETTLED" : "NOT_CREDITED",
        credited: credited ? receipt.credited : null,
        panels: panels.map((panel) => panel.id),
        shownScenes: panels.map((panel) => panel.scene),
        // Named so the gap is visible rather than silently absent.
        notBuilt: Object.freeze([]),
        conditionalScenes: Object.freeze(['result_sub_rankup_scene','result_sub_titleget']),
        visualGaps:Object.freeze(['ORIGINAL_RANK_ART','ORIGINAL_SCENE_TRANSITIONS']),
        feedback: tier,
        entrance: section.dataset.entrance ?? null,
        outOfScope: Object.freeze(["result_sub_net_scene"])
      });
    },
    dispose() { if(disposed)return;disposed=true;entrance?.dispose?.(); entrance = null;medalCeremony?.dispose();medalCeremony=null;rankCeremony?.dispose();rankCeremony=null;hudArt=null;syncPanel?.dispose?.(); }
  });
}
