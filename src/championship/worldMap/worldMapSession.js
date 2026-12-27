// World map survival: one visit to the mode, from the partner pick to leaving (batch 1, 2026-11-30).
//
// It owns what lasts across zones: the trip's world and route (worldRun), the fog of every zone
// visited this trip, the HUD, the controls (WASD or arrows, and a stick under the left thumb), the
// overview map, and the curtain that hides a zone change. Each zone is a worldZoneScene over the
// hunt map; its battle comes from createZoneBattle (batch 2 replaces the placeholder).
// One Pixi application and its ticker, borrowed through ensureStage. Nothing is saved here.

import { createPageMotion, pageMotionReduced } from '../app/ui/pageMotion.js';
import { buildTripWorld, START_MAP } from './worldLayoutPlanner.js';
import { worldTamerAvatar, WORLD_TAMER_DEFAULT } from './worldTamerArt.js';
import { createWorldRandom } from './worldRandom.js';
import { rollWorldEntrants } from './worldEntrants.js';
import { openWorldLobby, openWorldMatching, worldLobbySeats, worldLobbyTimes } from './worldLobby.js';
import { joinWorldTrip, worldServerFromPage } from './worldOnline.js';
import { mountWorldTamerPick } from './worldTamerPick.js';
import { openWorldPortal, crossWorldGate, closeWorldTrip } from './worldGateFx.js';
import { createWorldGlobe } from './worldGlobe.js';
import { createWorldRun, worldStartSpot } from './worldRun.js';
import { createWorldZoneTerrain, WORLD_ZONE_SIZE } from './worldZoneTerrain.js';
import { createWorldFog } from './worldFog.js';
import { mountZoneScene } from './worldZoneScene.js';
import { createZoneBattle as fieldBattle } from './worldBattle.js';
import { createWorldBattleFx } from './worldBattleFx.js';
import { dataArenaArtRecord, loadDataArenaCharacter } from '../presentation/dataArena/dataArenaRoster.js';
import { preloadPbMoveParts, releasePbMoveParts } from '../presentation/dataArena/dataArenaPbPartLibrary.js';
import { resolveWorldPartner, worldKitMoveIds } from './worldBattleMoves.js';
import { uiText as T } from '../text/uiText.js';
import { isChoiceDialogOpen, showChoiceDialog } from '../app/uiDialog.js';
import { RELAY_ROSTER } from '../modes/dataArena/dataArenaRelayRoster.js';
import { setActionPortrait, clearActionPortrait } from '../presentation/juicy/actionPortrait.js';
import { mountWorldHud } from './worldHud.js';
import { mountWorldBoonPick } from './worldBoonPick.js';
import { mountWorldEventHud } from './worldEventHud.js';
import { loadWorldCoinTexture, setCoinText, worldCoinMarkup } from './worldCoinMark.js';
import { createFodderSkins, fodderFacing, fodderRow, loadFodderSheet, fodderAttackPose } from './worldFodderArt.js';

// Who may come along: a species that fights in the 3v3 (stage 3 and up; never an egg or a baby).
// Batch 2 owns the real entry rules; this keeps eggs and babies off the pick for now.
const FIGHTING_SPECIES = new Set(RELAY_ROSTER.map(entry => entry.speciesId));

// Controls (Owner 2026-12-01, through batch 2): the player walks, dodges and picks the fight; the partner
// fights by itself. 「手機版先做兩個指令＋一個閃避鍵」: tap an enemy (focus), recall, dodge. No strategy key
// (「不要讓玩家站著發號施令」); the battle keeps its default.
const DODGE_GLYPH = 'assets/production/ui/battle-glyphs-r1/skill_haste_64.webp', RECALL_GLYPH = 'assets/production/ui/battle-glyphs-r1/skill_guard_64.webp';
const FALLBACK_SPECIES = Object.freeze({ PARTNER: 'species-034', MINION: 'species-061', ELITE: 'species-064', BOSS: 'species-187' });
const CURTAIN_MS = 320;
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

async function loadExpansions() {
  return (await import('../../data/championship/catalogs/hunt-art-expansions-20261023.json', { with: { type: 'json' } })).default;
}

// A drawn stand-in, used only if the tamer's sheet cannot load (worldTamerArt.js holds the real one).
function placeholderTamer(PIXI) {
  const canvas = document.createElement('canvas'); canvas.width = 18; canvas.height = 26;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#1c2a3a'; ctx.fillRect(5, 10, 8, 10); ctx.fillRect(5, 20, 3, 6); ctx.fillRect(10, 20, 3, 6);
  ctx.fillStyle = '#ffd9a8'; ctx.fillRect(5, 3, 8, 7);
  ctx.fillStyle = '#e8483a'; ctx.fillRect(4, 1, 10, 3); ctx.fillRect(12, 3, 4, 1);
  ctx.fillStyle = '#3fd0ff'; ctx.fillRect(5, 12, 8, 2);
  const texture = PIXI.Texture.from(canvas); texture.source.scaleMode = 'nearest';
  return { D: [texture, texture, texture], L: [texture, texture, texture], R: [texture, texture, texture], U: [texture, texture, texture], owned: [texture] };
}

/**
 * A walking sheet: four rows of facings, three columns (the middle one stands).
 * avatar: { url, cellWidth, cellHeight, originX, originY } in sheet px, and rows: the facing of each row
 * (default down / left / right / up).
 */
async function loadTamerSheet(PIXI, avatar) {
  const image = new Image();
  try {
    const base = globalThis.document?.baseURI ?? globalThis.location?.href;
    if (base && new URL(avatar.url, base).origin !== new URL(base).origin) image.crossOrigin = 'anonymous';
  } catch { /* ignore */ }
  image.src = avatar.url; await image.decode();
  const { cellWidth: w, cellHeight: h, originX = 0, originY = 0 } = avatar;
  const frames = { owned: [] };
  (avatar.rows ?? ['D', 'L', 'R', 'U']).forEach((direction, row) => {
    frames[direction] = [0, 1, 2].map(column => {
      const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
      canvas.getContext('2d').drawImage(image, originX + column * w, originY + row * h, w, h, 0, 0, w, h);
      const texture = PIXI.Texture.from(canvas); texture.source.scaleMode = 'nearest';
      frames.owned.push(texture);
      return texture;
    });
  });
  return frames;
}

const ensureStyles = (() => {
  let loaded = null;
  return () => loaded ??= new Promise((resolve, reject) => {
    const link = document.createElement('link');
    link.rel = 'stylesheet'; link.href = new URL('./worldMap.css', import.meta.url).href;
    link.onload = () => resolve(); link.onerror = () => reject(new Error('WORLD_MAP_STYLES'));
    document.head.append(link);
  });
})();

/**
 * ensureStage(host, signal) -> the shared Pixi stage, attached to host.
 * candidates(): [{ instanceId, speciesId, name }] the partners the player may take.
 * tamerAvatar: a walking sheet (see loadTamerSheet) that overrides the player's choice, or null.
 * tamerChoice: { current(): 0..15 | null, choose(index) -> { ok } } (WORLD_TAMER_LOOK_20261207): which of the 16
 *   Townspeople walkers the player walks as. Never chosen: the picker opens before the partner pick. Null: no picker.
 * createZoneBattle: batch 2's battle factory; the placeholder until then.
 * playerName() / locale (WORLD_SIXTEEN_20261218): the player's own tamer name for their seat on the way in, and the
 *   language most of the other entrants' names are in.
 * server (WORLD_ONLINE_20261218, INTERNAL TEST): the trip server's address. Only the local QA page has one
 *   (?worldServer=, worldOnline.js); with it the trip is shared with whoever else joins and the server runs it.
 */
export async function openWorldMap({ PIXI, ensureStage, candidates = () => [], profileOf = () => null, powerOf = () => 1, burstOf = () => null,
  tamerAvatar = null, tamerChoice = null, createZoneBattle = fieldBattle, battleFx = createWorldBattleFx, tripLoadout = () => null, overclock = null, onTripEnd = () => {}, zoneName = id => id, seed = null, onExit = () => {}, parent = document.body, soak = false, playerName = () => '', locale = 'zh-Hant', server = worldServerFromPage() }) {
  await ensureStyles();
  const lifetime = new AbortController(), { signal } = lifetime;
  const root = document.createElement('section');
  root.className = 'wm-root';
  root.setAttribute('aria-label', T('大地圖'));
  root.innerHTML = `
    <div class="wm-stage"></div>
    <div class="wm-hud" hidden>
      <div class="wm-danger"><b data-danger></b><i><s></s></i></div>
      <div class="wm-corner">
        <button type="button" class="wm-minimap-key" data-action="overview" aria-label="${T('大地圖總覽')}"><canvas class="wm-minimap" width="180" height="180"></canvas></button>
        <span class="wm-zone-name" data-zone></span>
        <span class="wm-left" hidden aria-label="${T('場上人數')}"><i class="wm-left__mark" aria-hidden="true"></i><b data-left></b>/<span data-seats></span></span>
        <span class="wm-coins">${worldCoinMarkup()}<span data-coins>0</span></span>
        <span class="wm-banked" hidden>${T('已存入')} ${worldCoinMarkup()}<span data-banked>0</span></span>
      </div>
      <div class="wm-actions">
        <button type="button" class="cm-arcade-key wm-btn wm-btn--burst" data-action="burst" hidden><span>${T('爆裂')}</span></button>
        <button type="button" class="cm-arcade-key wm-btn wm-btn--recall" data-action="recall" title="Q"><img alt="" src="${RECALL_GLYPH}"><span>${T('召回')}</span></button>
        <button type="button" class="cm-arcade-key wm-btn wm-btn--dodge" data-action="dodge" title="Space"><img alt="" src="${DODGE_GLYPH}"><span>${T('閃避')}</span></button>
      </div>
      <button type="button" class="cm-arcade-key wm-btn wm-btn--leave" data-action="leave" aria-label="${T('離開')}">✕</button>
      <div class="wm-stick" hidden><span></span></div>
      <div class="wm-warn" hidden></div>
      <div class="wm-extract" hidden>
        <b data-extract-text></b>
        <div class="wm-extract__keys">
          <button type="button" class="cm-arcade-key wm-btn wm-btn--bank" data-action="bank">${T('存入')}</button>
          <button type="button" class="cm-arcade-key wm-btn wm-btn--danger" data-action="extract">${T('撤離')}</button>
        </div>
      </div>
    </div>
    <div class="wm-pick">
      <h2>${T('帶誰出發')}</h2>
      <button type="button" class="wm-tamer-chip" data-action="tamer" hidden aria-label="${T('換馴獸師')}"><span class="wm-tamer-chip__walk"></span><b>${T('馴獸師')}</b><small>${T('換馴獸師')}</small></button>
      <div class="wm-pick__list"></div>
      <div class="wm-pick__foot"><button type="button" class="cm-arcade-key wm-btn wm-overclock" data-overclock aria-pressed="false" hidden><b></b><small></small></button><button type="button" class="cm-arcade-key wm-btn wm-btn--quiet" data-action="leave">${T('返回')}</button></div>
    </div>
    <div class="wm-overview" hidden>
      <canvas class="wm-overview__map" width="640" height="800"></canvas>
      <div class="wm-overview__legend"><i class="wm-key wm-key--here"></i>${T('這裡')} <i class="wm-key wm-key--boss"></i>${T('王')} <i class="wm-key wm-key--exit"></i>${T('撤離點')}</div>
      <button type="button" class="cm-arcade-key wm-btn" data-action="close-overview">${T('返回')}</button>
    </div>
    <div class="wm-leave" hidden role="alertdialog" aria-label="${T('離開')}">
      <div class="wm-leave__card">
        <b data-leave-carry></b>
        <div class="wm-leave__keys">
          <button type="button" class="cm-arcade-key wm-btn wm-btn--quiet" data-action="stay">${T('取消')}</button>
          <button type="button" class="cm-arcade-key wm-btn wm-btn--danger" data-action="leave-now"></button>
        </div>
      </div>
    </div>
    <div class="wm-curtain" aria-hidden="true"><b></b></div>
    <div class="wm-end" hidden><b></b><button type="button" class="cm-arcade-key wm-btn wm-btn--danger" data-action="leave">${T('返回')}</button></div>
    <div class="wm-loading" hidden>${T('載入中…')}</div>`;
  parent.append(root);
  const pick = selector => root.querySelector(selector);
  const hud = pick('.wm-hud'), stageHost = pick('.wm-stage'), curtain = pick('.wm-curtain');
  // Supplies, the card hand, the trip level and the news lines (worldHud.js).
  const fieldHud = mountWorldHud({ hud, battle: () => battle, scene: () => scene, signal,
    reducedMotion: pageMotionReduced() });
  // Pick one boon of three (batch 3's roguelike rules); the fight waits while the player chooses.
  // Map events (batch 3's worldEvents.js): the action key, the merchant's stall, the trial warning.
  const eventHud = mountWorldEventHud({ hud, battle: () => battle, signal });
  const boonPick = mountWorldBoonPick({ host: hud, badge: pick('.wm-level'), battle: () => battle, signal,
    reducedMotion: pageMotionReduced() });
  let stage = null, closed = false, scene = null, battle = null, run = null, terrain = null, partner = null, zoneLife = null, globe = null;
  // WORLD_ONLINE_20261218: the line to the trip server when the trip is shared (null: the one-person trip).
  let link = null;
  // Batches 2-3: what the trip takes along ({ bring, hand } from the save), and its one settlement.
  let loadout = {}, tripId = null, settled = false, owed = null;
  // Batch B: talent and 超頻協議 perks for every zone of the trip (loadout's bring and hand go to the first zone only).
  let perks = null;
  // The trip's result goes to the game once: an extraction, a tamer knocked out, or walking away (what is carried is lost).
  function settleTrip(result, summary = null) {
    // A soak (?worldSoak=1) is a measurement with a tamer that cannot fall: it never pays into the save.
    if (soak) return;
    if (settled || !battle || !run) return;
    settled = true;
    owed = { result, summary: summary ?? battle.summary?.() ?? null, visited: run.visited(), danger: battle.state.danger, instanceId: partner?.instanceId ?? null, tripId };
    payTrip();
  }
  // What the trip brought home is owed until it is saved. Paying twice is safe: the game knows the trip by its id.
  function payTrip() {
    if (!owed) return true;
    try { if (onTripEnd(owed)?.ok === false) return false; }
    catch (error) { console.error('WORLD_MAP_SETTLE_FAILED', error); return false; }
    owed = null;
    return true;
  }
  // Only the player's own 放棄收穫 gives the haul up. Escape tries again, and a question that is already open is answered first.
  const dialogFree = () => new Promise(done => { const look = () => (signal.aborted || !isChoiceDialogOpen() ? done() : setTimeout(look, 200)); look(); });
  async function askUntilPaid() {
    while (!payTrip()) {
      await dialogFree();
      if (signal.aborted) return false;
      const choice = await showChoiceDialog({ title: T('保存失敗'),
        message: T('這次沒有寫入本機存檔。可以再試一次；若仍失敗，請確認瀏覽器沒有封鎖網站資料或處於私密瀏覽。'),
        actions: [{ id: 'leave', label: T('放棄收穫'), tone: 'danger' }, { id: 'retry', label: T('再試一次'), tone: 'primary' }], cancelId: 'retry', signal });
      if (choice === 'leave' || signal.aborted) return false;
    }
    return true;
  }
  const fogs = new Map(), terrains = new Map(), bundles = new Map();
  let tamer = null, expansions = null, busy = false, tripEntrants = null;
  // WORLD_SIXTEEN_20261218: every entrant walks as their own one of the 16 walkers and faces their own way
  // (one shared facing made every tamer in a zone turn with whoever moved last).
  const tamerFacings = new Map(), lookSheets = new Map();
  function lookSheet(look) {
    if (!Number.isInteger(look)) return null;
    if (!lookSheets.has(look)) {
      lookSheets.set(look, null);
      loadTamerSheet(PIXI, worldTamerAvatar(look)).then(sheet => {
        if (signal.aborted) { for (const texture of sheet.owned) texture.destroy(true); return; }
        lookSheets.set(look, sheet);
      }).catch(error => console.warn('[world map] entrant sheet', error));
    }
    return lookSheets.get(look);
  }
  const coinArt = loadWorldCoinTexture(PIXI);   // the game's coin picture, for the field (null when it cannot load)
  // Waits run on the application's one ticker: `frames` frames, or until `ms` have passed.
  const ticks = (frames, ms = 0) => new Promise(resolve => {
    if (!stage) { resolve(); return; }
    let count = 0, elapsed = 0;
    const step = ticker => { count++; elapsed += ticker.deltaMS; if (count >= frames && elapsed >= ms) { stage.app.ticker.remove(step); resolve(); } };
    stage.app.ticker.add(step);
  });

  async function close() {
    if (closed) return; closed = true;
    settleTrip('ABANDONED');
    link?.close();
    if (link) delete globalThis.__worldOnlineQA;
    lifetime.abort();
    if (stage) stage.app.ticker.remove(tick);
    removeInput();
    scene?.dispose(); scene = null;
    zoneLife?.end(); zoneLife = null;
    globe?.dispose(); globe = null;
    for (const speciesId of [...bundles.keys()]) releaseBundle(speciesId);
    for (const texture of tamer?.owned ?? []) texture.destroy(true);
    for (const sheet of lookSheets.values()) for (const texture of sheet?.owned ?? []) texture.destroy(true);
    lookSheets.clear();
    releasePbMoveParts();
    (await coinArt)?.destroy(true);
    for (const sheet of fodderSheets.values()) for (const texture of sheet.owned) texture.destroy(true);
    fodderSheets.clear();
    for (const [slot] of portraitSlots) clearActionPortrait(slot);
    root.remove();
    onExit();
  }

  // ---- Tamer look (WORLD_TAMER_LOOK_20261207) ------------------------------------------------
  const tamerChip = pick('.wm-tamer-chip');
  const tamerPick = tamerChoice ? mountWorldTamerPick({ host: root, chip: tamerChip, signal,
    current: () => tamerChoice.current?.() ?? null, onChoose: index => tamerChoice.choose(index),
    reducedMotion: pageMotionReduced(),
    onClosed: () => { pick('.wm-pick').hidden = false; dealPartners(); } }) : null;
  if (tamerPick) {
    tamerChip.hidden = false;
    tamerChip.addEventListener('click', () => { if (busy) return; pick('.wm-pick').hidden = true; tamerPick.open(); }, { signal });
  }
  // PAGE_MOTION_20261224: the partners are thrown in whenever this panel comes up.
  const pageMotion = createPageMotion();
  function dealPartners() { pageMotion.title(pick('.wm-pick h2')); pageMotion.deal(root.querySelectorAll('.wm-pick__card'), { delay: 60 }); }
  const chosenTamer = () => tamerAvatar ?? worldTamerAvatar(tamerChoice?.current?.() ?? undefined);

  // ---- Partner pick ------------------------------------------------------------------------
  const list = pick('.wm-pick__list'), portraitSlots = [];
  const choices = candidates().filter(entry => FIGHTING_SPECIES.has(entry?.speciesId));
  if (!choices.length) choices.push({ instanceId: null, speciesId: FALLBACK_SPECIES.PARTNER, name: T('借用搭檔') });
  for (const entry of choices) {
    const button = document.createElement('button');
    button.type = 'button'; button.className = 'wm-pick__card';
    button.dataset.instanceId = entry.instanceId ?? '';
    // The partner stands in its own action animation, never the Dex illustration (Owner 2026-11-12).
    button.innerHTML = '<span class="wm-pick__body"></span><b></b>';
    button.querySelector('b').textContent = entry.name ?? entry.speciesId;
    portraitSlots.push([button.querySelector('.wm-pick__body'), entry.speciesId]);
    button.addEventListener('click', () => { if (!busy) void begin(entry); }, { signal });
    list.append(button);
  }
  // Fitted after the cards are in the page: a box measured while detached reads 0 x 0, and the body
  // then lands too big or too small. Every partner fills its own box the same way (actionPortraitFit).
  for (const [slot, speciesId] of portraitSlots) setActionPortrait(slot, speciesId, { lazy: false, width: 84, height: 84, floor: 0.06, snug: true });
  // A first visit chooses the tamer before the partner (after the fit above: a hidden box measures 0 x 0).
  if (tamerPick && !soak && (tamerChoice.current?.() ?? null) === null) { pick('.wm-pick').hidden = true; tamerPick.open({ first: true }); }
  else dealPartners();

  // ---- 超頻協議 (JOURNEY_MAIN_LINE_TAMER_ENDGAME_20261208 Batch B) -----------------------------
  // A Lv.50 tamer may stake crystals on the trip: wild partners +40 %, an extraction pays its Bits twice and the stake
  // back twice. The key only arms it; the stake is spent as the trip starts (begin).
  const overclockKey = pick('[data-overclock]');
  let overclockArmed = false;
  function paintOverclock() {
    const frame = soak ? null : overclock?.frame?.() ?? null;
    overclockKey.hidden = !frame?.open;
    if (!frame?.open) { overclockArmed = false; return; }
    const blocked = Boolean(frame.reason);
    if (blocked) overclockArmed = false;
    overclockKey.disabled = blocked;
    overclockKey.dataset.reason = frame.reason ?? '';
    overclockKey.setAttribute('aria-pressed', String(overclockArmed));
    overclockKey.querySelector('b').textContent = overclock.text('overclock.key', { crystals: frame.crystals.toLocaleString() });
    overclockKey.querySelector('small').textContent = blocked ? overclock.text(`reason.${frame.reason}`)
      // ENDGAME_BALANCE_20261208: a trip counts as won only when the tamer gets out at danger `worldDanger` or more.
      : overclock.text('overclock.termsWorld', { danger: frame.worldDanger, left: frame.left, daily: frame.daily });
  }
  overclockKey.addEventListener('click', () => {
    if (busy || overclockKey.disabled) return;
    overclockArmed = !overclockArmed;
    paintOverclock();
    try { overclockKey.dispatchEvent(new CustomEvent('cm-fx', { bubbles: true, detail: { kind: 'toggle' } })); } catch { /* sound is optional */ }
  }, { signal });
  paintOverclock();

  // ---- Art ----------------------------------------------------------------------------------
  // Each character's art has its own lifetime: released when no zone needs it any more (a trip of
  // sixteen zones would otherwise keep every species it ever met: batch 2's soak, 166 files). Aborting
  // its signal also unloads its scoped textures; the trip's own signal ends them all.
  const bundleLives = new Map(), partnerSpecies = new Set();
  function linkedLife() {
    const life = new AbortController(), stop = () => life.abort();
    signal.addEventListener('abort', stop, { once: true });
    return { life, end() { signal.removeEventListener('abort', stop); life.abort(); } };
  }
  // One load per species at a time: an entrant walking in asks for its partner's art while another load may be running.
  const bundleLoads = new Map();
  function bundleFor(speciesId) {
    if (bundles.has(speciesId)) return Promise.resolve(bundles.get(speciesId));
    if (bundleLoads.has(speciesId)) return bundleLoads.get(speciesId);
    const art = dataArenaArtRecord(speciesId);
    if (!art) return Promise.resolve(null);
    const owner = linkedLife();
    const load = loadDataArenaCharacter({ art, PIXI, signal: owner.life.signal }).then(bundle => {
      bundles.set(speciesId, bundle); bundleLives.set(speciesId, owner);
      return bundle;
    }, error => { owner.end(); throw error; }).finally(() => bundleLoads.delete(speciesId));
    bundleLoads.set(speciesId, load);
    return load;
  }
  function releaseBundle(speciesId) {
    try { bundles.get(speciesId)?.dispose?.(); } catch (error) { console.warn('WORLD_MAP_BUNDLE_RELEASE', error); }
    bundles.delete(speciesId);
    bundleLives.get(speciesId)?.end(); bundleLives.delete(speciesId);
  }
  /** Keep the partner (every form it has taken), the stand-ins, and what this zone's bodies wear. */
  function releaseUnusedBundles() {
    const keep = new Set([...partnerSpecies, ...Object.values(FALLBACK_SPECIES)]);
    for (const unit of [battle.state.partner, ...battle.state.enemies]) if (!fodderOf(unit)) keep.add(speciesOf(unit));
    for (const speciesId of [...bundles.keys()]) if (!keep.has(speciesId)) releaseBundle(speciesId);
  }
  // The battle's own species wins (a burst form changes it); the pick is the fallback for the partner.
  const speciesOf = unit => unit.speciesId ?? (unit.kind === 'PARTNER' ? partner.speciesId : FALLBACK_SPECIES[unit.kind] ?? null);
  // Fodder minions (worldFodderArt.js): plain CC0 sheets instead of a partner's bundle, per zone.
  const fodderSheets = new Map(), fodderFacings = new Map(), fodderSkins = new Map();
  let zoneMapId = null;
  // One skin per minion species, per zone, kept for the whole trip (worldFodderArt.js).
  const fodderOf = unit => { if (!fodderSkins.has(zoneMapId)) fodderSkins.set(zoneMapId, createFodderSkins(zoneMapId, run?.world.seed ?? 1)); return fodderSkins.get(zoneMapId).of(unit); };
  async function preloadBodies() {
    const units = [battle.state.partner, ...battle.state.enemies];
    const skins = new Set(units.map(fodderOf).filter(Boolean));
    for (const key of skins) if (!fodderSheets.has(key)) fodderSheets.set(key, await loadFodderSheet(PIXI, key));
    partnerSpecies.add(speciesOf(battle.state.partner));
    const wanted = new Set(units.filter(unit => !fodderOf(unit)).map(speciesOf).filter(Boolean));
    for (const speciesId of wanted) await bundleFor(speciesId);
  }
  // The moves of everyone in the zone at entry: their art loads behind the gate curtain, so the first cast already has
  // it (Owner 2026-12-14: a move's animation must show in every mode). A dead link holds the gate MOVE_ART_WAIT_MS at
  // most; a pack that comes late joins the fight when it lands, as before.
  const MOVE_ART_WAIT_MS = 8000;
  async function preloadMoveArt() {
    const ids = [battle.state.partner, ...battle.state.enemies].flatMap(unit => worldKitMoveIds(unit?.kit));
    let cap = null;
    try { await Promise.race([preloadPbMoveParts(ids), new Promise(resolve => { cap = setTimeout(resolve, MOVE_ART_WAIT_MS); })]); }
    finally { clearTimeout(cap); }
  }
  const art = {
    speciesOf,
    ready: unit => bundles.has(speciesOf(unit)),
    // A body that should wear its own species' art and does not have it yet (an entrant who walks in mid-zone):
    // the scene rebuilds it once the art is in (WORLD_SIXTEEN_20261218).
    pending: unit => unit.kind !== 'TAMER' && unit.kind !== 'RIVAL_TAMER' && !fodderSheets.has(fodderOf(unit)) && !bundles.has(speciesOf(unit)),
    bodyOf(unit) {
      if (unit.kind === 'TAMER' || unit.kind === 'RIVAL_TAMER' || fodderSheets.has(fodderOf(unit))) return null;
      const bundle = bundles.get(speciesOf(unit)) ?? bundles.get(FALLBACK_SPECIES.MINION);
      if (!bundle) return null;
      const actor = bundle.createActor({ side: 'main', animation: 0, reducedMotion: false });
      return { actor, sprite: actor.sprite };
    },
    /** A body that left the zone for good. */
    forget(id) { fodderFacings.delete(id); tamerFacings.delete(id); },
    sheetHeight: unit => (fodderOf(unit) ? 30 : null),
    sheetPose: (unit, time) => (fodderOf(unit) ? fodderAttackPose(unit, time) : null),
    sheetTexture(unit, time) {
      const skin = fodderOf(unit), sheet = skin ? fodderSheets.get(skin) : null;
      if (sheet) {
        const facing = fodderFacing(unit, fodderFacings.get(unit.id) ?? 'D');
        fodderFacings.set(unit.id, facing);
        return sheet[facing][fodderRow(unit, time)];
      }
      // An entrant's partner whose art is still loading shows nothing for that moment: the player's own walker
      // standing in for it read as a copy of the player (WORLD_SIXTEEN_20261218).
      if (unit.kind === 'RIVAL_PARTNER') return PIXI.Texture.EMPTY;
      // Another entrant wears their own walker once it has loaded (the player's stands in for that moment).
      const walker = (unit.kind === 'RIVAL_TAMER' ? lookSheet(unit.look) : null) ?? tamer;
      const moving = Math.hypot(unit.vx ?? 0, unit.vy ?? 0) > 4;
      let facing = tamerFacings.get(unit.id) ?? 'D';
      if (moving) { facing = Math.abs(unit.vx) > Math.abs(unit.vy) ? (unit.vx > 0 ? 'R' : 'L') : (unit.vy > 0 ? 'D' : 'U'); tamerFacings.set(unit.id, facing); }
      return walker[facing][moving ? [0, 1, 2, 1][Math.floor(time * 8) % 4] : 1];
    }
  };

  // ---- Zones --------------------------------------------------------------------------------
  const terrainOf = zone => {
    if (!terrains.has(zone.mapId)) terrains.set(zone.mapId, createWorldZoneTerrain(expansions.environments[zone.fieldId]));
    return terrains.get(zone.mapId);
  };
  const fogOf = zone => { if (!fogs.has(zone.mapId)) fogs.set(zone.mapId, createWorldFog()); return fogs.get(zone.mapId); };
  // A roomy spot near the middle of the start zone, away from every pack (worldRun.js).
  const startPoint = zone => worldStartSpot(zone, terrainOf(zone));
  async function enterZone(zone, entry, carry, given = null) {
    fieldHud.reset(); boonPick.reset(); eventHud.reset();
    zoneMapId = zone.mapId; fodderFacings.clear();
    scene?.dispose(); scene = null;
    // The zone's own signal: the map loader, its decoder and its fetches hang listeners on it, and
    // ending it here takes them off (on the trip's signal they piled up, 2-5 a zone).
    zoneLife?.end(); zoneLife = linkedLife();
    // One frame for the GPU to let the old map go before the next one decodes (iPhone memory).
    await ticks(1);
    terrain = terrainOf(zone);
    // `world`: batch 2's AI teams travel between zones and its danger warning points at the nearest way out.
    // A shared trip's fight is the server's (worldOnline.js); the one-person trip makes its own.
    battle = given ?? createZoneBattle({ terrain, zone, entry, carry, partner, world: run.world, seed: (run.world.seed ^ (run.crossings * 0x9E37)) >>> 0, boonChoice: 'PAUSE', perks, entrants: carry ? null : tripEntrants, ...(carry ? null : loadout) });
    const moveArt = preloadMoveArt();
    await preloadBodies();
    await moveArt;
    signal.throwIfAborted();
    releaseUnusedBundles();
    scene = await mountZoneScene({ PIXI, stage, zone, terrain, battle, fog: fogOf(zone), art, zoneName, fx: battleFx, coinTexture: await coinArt, onCollect: collected, signal: zoneLife.life.signal });
    pick('[data-zone]').textContent = zoneName(zone.mapId);
  }
  async function curtainOver(text, work) {
    busy = true;
    curtain.querySelector('b').textContent = text;
    curtain.classList.add('wm-curtain--shut');
    await ticks(0, CURTAIN_MS);
    try { await work(); } finally {
      curtain.classList.remove('wm-curtain--shut');
      busy = false;
    }
  }

  async function begin(entry) {
    if (server) return beginOnline(entry);
    busy = true;
    pick('.wm-pick').hidden = true;
    // A new world every trip (Owner 2026-11-30); ?worldSeed=N replays one.
    const tripSeed = Number.isSafeInteger(seed) ? seed : (Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0;
    // WORLD_SIXTEEN_20261218: the trip's 16 seats fill first (worldLobby.js) while the world is built behind the board;
    // then the hunt's way in (Owner 2026-12-01): its loading dashboard under the 傳送門連線 portal, charged by
    // the loading, split open onto the first zone (worldGateFx.js).
    const tripRandom = createWorldRandom(tripSeed), lobbyRandom = tripRandom.fork('lobby');
    const ownLook = tamerChoice?.current?.() ?? WORLD_TAMER_DEFAULT, ownName = String(playerName?.() ?? '').trim();
    tripEntrants = rollWorldEntrants(tripRandom.fork('entrants'), { locale, taken: { name: ownName, look: ownLook } });
    let portal = null;
    let lobby = openWorldLobby({ host: root, player: { name: ownName || T('你'), look: ownLook }, entrants: tripEntrants,
      times: worldLobbyTimes(lobbyRandom, tripEntrants.length), seats: worldLobbySeats(lobbyRandom, tripEntrants.length),
      quick: soak || (pageMotionReduced()) });
    try {
      partner = { instanceId: entry.instanceId, speciesId: dataArenaArtRecord(entry.speciesId) ? entry.speciesId : FALLBACK_SPECIES.PARTNER,
        profile: entry.instanceId ? profileOf(entry.instanceId) : null, name: entry.name,
        power: entry.instanceId ? powerOf(entry.instanceId) : 1, burst: entry.instanceId ? burstOf(entry.instanceId) : null };
      stage = await ensureStage(stageHost, signal);
      expansions = await loadExpansions();
      tamer = await loadTamerSheet(PIXI, chosenTamer()).catch(error => { console.warn('[world map] tamer sheet', error); return placeholderTamer(PIXI); });
      const world = buildTripWorld(expansions, { seed: tripSeed });
      if (overclock && !soak) { if (!overclockArmed || !overclock.start().ok) overclock.clear(); overclockArmed = false; }
      loadout = tripLoadout(partner) ?? {}; tripId = `w${tripSeed}.${Date.now().toString(36)}`; settled = false;
      perks = loadout.perks ?? null; delete loadout.perks;
      run = createWorldRun(world, { startAt: startPoint });
      // The mode's own globe (Owner 2026-12-01): between zones and for the overview. Without WebGL the
      // hunt's gate carries zone changes and the flat overview stays.
      try { globe = createWorldGlobe({ host: root, world, ticker: stage.app.ticker, zoneName }); }
      catch (error) { console.warn('WORLD_MAP_GLOBE_UNAVAILABLE', error); globe = null; }
      fodderSkins.clear();
      await lobby.done;
      signal.throwIfAborted();
      lobby.dispose(); lobby = null;
      portal = openWorldPortal({ host: root, zoneName: zoneName(START_MAP) });
      portal.progress(0.65);
      await enterZone(run.zone, run.entry, null);
      stage.app.ticker.add(tick);
      hud.hidden = false;
      bindInput();
      void portal.open();
    } catch (error) {
      lobby?.dispose(); portal?.dispose();
      if (signal.aborted) return;
      console.error('WORLD_MAP_OPEN_FAILED', error);
      pick('.wm-end b').textContent = T('載入失敗，請再試一次。');
      pick('.wm-end').hidden = false;
    } finally { busy = false; }
  }

  // ---- A shared trip (WORLD_ONLINE_20261218, internal test) -----------------------------------------
  // The wait says only "matching" and how long; the trip's sixteen seats show when it starts. The server runs the
  // trip: everybody starts even (no supplies, cards, talents or 超頻協議 on a shared trip yet) and it moves the tamer
  // between zones. What is taken home is paid as the one-person trip pays it.
  async function beginOnline(entry) {
    busy = true;
    pick('.wm-pick').hidden = true;
    const ownLook = tamerChoice?.current?.() ?? WORLD_TAMER_DEFAULT, ownName = String(playerName?.() ?? '').trim() || T('你');
    const quick = soak || (pageMotionReduced());
    let matching = openWorldMatching({ host: root, player: { name: ownName, look: ownLook }, quick }), portal = null;
    try {
      partner = { instanceId: entry.instanceId, speciesId: dataArenaArtRecord(entry.speciesId) ? entry.speciesId : FALLBACK_SPECIES.PARTNER,
        profile: null, name: entry.name, power: 1, burst: null };
      link = joinWorldTrip({ server, hello: { name: ownName, look: ownLook, partner: { speciesId: partner.speciesId }, locale },
        kitOf: speciesId => { try { return resolveWorldPartner({ speciesId }); } catch { return null; } } });
      void link.waiting.then(({ fillBy }) => matching?.waitUntil(fillBy));
      stage = await ensureStage(stageHost, signal);
      expansions = await loadExpansions();
      tamer = await loadTamerSheet(PIXI, chosenTamer()).catch(error => { console.warn('[world map] tamer sheet', error); return placeholderTamer(PIXI); });
      const start = await link.started;
      signal.throwIfAborted();
      const world = buildTripWorld(expansions, { seed: start.world });
      loadout = {}; perks = null; tripId = `o${start.world}.${Date.now().toString(36)}`; settled = false;
      run = createWorldRun(world, { startAt: startPoint, startMap: start.mapId });
      try { globe = createWorldGlobe({ host: root, world, ticker: stage.app.ticker, zoneName }); }
      catch (error) { console.warn('WORLD_MAP_GLOBE_UNAVAILABLE', error); globe = null; }
      fodderSkins.clear();
      await matching.fill(start.board, start.seat);
      signal.throwIfAborted();
      matching.dispose(); matching = null;
      portal = openWorldPortal({ host: root, zoneName: zoneName(run.zone.mapId) });
      portal.progress(0.65);
      await enterZone(run.zone, run.entry, null, link.battle);
      stage.app.ticker.add(tick);
      hud.hidden = false;
      bindInput();
      void portal.open();
      // QA (the local page only, like the switch itself): what the shared trip's screen holds, read-only.
      globalThis.__worldOnlineQA = Object.freeze({ get state() { return battle?.state ?? null; }, get zone() { return run?.zone ?? null; }, get busy() { return busy; }, get seat() { return link?.seat ?? null; } });
    } catch (error) {
      matching?.dispose(); portal?.dispose();
      link?.close(); link = null;
      if (signal.aborted) return;
      console.error('WORLD_MAP_ONLINE_FAILED', error);
      pick('.wm-end b').textContent = T('載入失敗，請再試一次。');
      pick('.wm-end').hidden = false;
    } finally { busy = false; }
  }
  /** The server moved the tamer to `mapId`: the field pulls back into the globe and comes down on the next zone. */
  async function hopOnline(mapId) {
    busy = true;
    battle.step(0, { x: 0, y: 0 });   // the stick lets go: the tamer stands while the next zone loads
    const from = run.zone.mapId, exit = run.zone.exits.find(way => way.toMap === mapId);
    const work = async () => {
      if (exit) run.cross(exit);
      else run = createWorldRun(run.world, { startAt: startPoint, startMap: mapId });
      await enterZone(run.zone, run.entry, null, link.battle);
    };
    try {
      if (globe) {
        globe.update({ at: from, been: run.visited(), marks: run.visited() });
        await globe.hop({ from, to: mapId, work, reducedMotion: pageMotionReduced() });
      } else await crossWorldGate(`→ ${zoneName(mapId)}`, work);
    } finally { busy = false; }
  }

  // ---- Input --------------------------------------------------------------------------------
  const keys = new Set(), stick = { id: null, ox: 0, oy: 0, x: 0, y: 0 };
  const stickView = pick('.wm-stick');
  // Nothing pressed behind the overview or the leave question may spend a supply or throw a card. The keys and the field
  // ask here; the HUD's own buttons go inert (see the click handler below), so Tab cannot reach them either.
  const asking = () => !pick('.wm-overview').hidden || !pick('.wm-leave').hidden;
  const onKey = event => {
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    // A key let go counts at any time: released behind a card, it must not keep the tamer walking afterwards.
    if (event.type === 'keyup') { keys.delete(key); return; }
    if (busy || !hud.isConnected || isChoiceDialogOpen() || asking()) return;
    // The partner fights on its own in this mode (Owner 2026-12-01: the player controls only the tamer). E: burst evolution.
    if (event.type === 'keydown' && !event.repeat && key === 'e') { battle?.burst?.(); return; }
    // 1 2 3 pick a boon while the choice is open (they use supplies otherwise).
    if (event.type === 'keydown' && !event.repeat && boonPick.key(key)) return;
    // F: the map event the tamer stands at.
    if (event.type === 'keydown' && !event.repeat && eventHud.key(key)) return;
    // Space: dodge the way the keys point (or the last way walked); Q: recall the partner.
    if (event.type === 'keydown' && key === ' ') { event.preventDefault(); if (!event.repeat) dodge(); return; }
    if (event.type === 'keydown' && !event.repeat && key === 'q') { recall(); return; }
    // Q R F: supplies; Z X C: cards, thrown at the mouse.
    if (event.type === 'keydown' && !event.repeat && battle && fieldHud.key(key)) return;
    if (!['w', 'a', 's', 'd', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(key)) return;
    event.preventDefault();
    keys.add(key);
  };
  const onPointerDown = event => {
    if (busy || asking() || event.target.closest('button, .wm-overview, .wm-end')) return;
    if (boonPick.open) return;
    // A lifted card goes where the field is tapped.
    if (fieldHud.tapField(event)) return;
    const rect = root.getBoundingClientRect();
    if (event.clientX - rect.left < rect.width * 0.5 && stick.id === null) {
      stick.id = event.pointerId; stick.ox = event.clientX; stick.oy = event.clientY; stick.x = stick.y = 0;
      stickView.hidden = false; stickView.style.left = `${event.clientX - rect.left}px`; stickView.style.top = `${event.clientY - rect.top}px`;
      stickView.firstElementChild.style.transform = 'translate(-50%, -50%)';
      return;
    }
    // A tap on an enemy makes it the partner's target; a tap on open ground clears it.
    if (scene && battle) battle.focus(scene.enemyNear(scene.toWorld(event.clientX, event.clientY))?.id ?? null);
  };
  const onPointerMove = event => {
    if (event.pointerType === 'mouse') fieldHud.pointAt(event.target === root || stageHost.contains(event.target) ? { x: event.clientX, y: event.clientY } : null);
    if (event.pointerId !== stick.id) return;
    const dx = event.clientX - stick.ox, dy = event.clientY - stick.oy, reach = 44, length = Math.hypot(dx, dy) || 1;
    const pull = Math.min(reach, length);
    stick.x = dx / length * pull / reach; stick.y = dy / length * pull / reach;
    stickView.firstElementChild.style.transform = `translate(calc(-50% + ${stick.x * reach}px), calc(-50% + ${stick.y * reach}px))`;
  };
  const onPointerUp = event => { if (event.pointerId !== stick.id) return; stick.id = null; stick.x = stick.y = 0; stickView.hidden = true; };
  function bindInput() {
    globalThis.addEventListener('keydown', onKey, { signal }); globalThis.addEventListener('keyup', onKey, { signal });
    root.addEventListener('pointerdown', onPointerDown, { signal });
    globalThis.addEventListener('pointermove', onPointerMove, { signal });
    globalThis.addEventListener('pointerup', onPointerUp, { signal }); globalThis.addEventListener('pointercancel', onPointerUp, { signal });
  }
  function removeInput() { keys.clear(); stick.id = null; }
  // QA soak (worldSoak.js) walks the tamer by itself.
  let drive = null;
  const inputVector = () => {
    if (busy) return { x: 0, y: 0 };
    if (drive) return drive;
    let x = stick.x, y = stick.y;
    if (keys.has('a') || keys.has('ArrowLeft')) x -= 1;
    if (keys.has('d') || keys.has('ArrowRight')) x += 1;
    if (keys.has('w') || keys.has('ArrowUp')) y -= 1;
    if (keys.has('s') || keys.has('ArrowDown')) y += 1;
    return { x: clamp(x, -1, 1), y: clamp(y, -1, 1) };
  };
  root.addEventListener('click', event => {
    const action = event.target.closest('[data-action]')?.dataset.action;
    if (!action) return;
    // Walking away mid-trip ends it like the hunt does: behind the gate, on a result (what is carried is lost).
    // One press on ✕ used to do that at once (2026-12-18 play test: 59, 18 and 18 ◆ gone on a mis-tap), so the
    // trip stops on a card that names what is carried and the leaving key says what it costs.
    if (action === 'leave') {
      if (battle?.state.status === 'RUNNING' && !busy && !soak) askLeave();
      else if (!ending) void close();
    }
    else if (action === 'stay') pick('.wm-leave').hidden = true;
    else if (action === 'leave-now') {
      pick('.wm-leave').hidden = true;
      if (battle?.state.status === 'RUNNING' && !busy && !soak) { battle.quit?.(); settleTrip('ABANDONED'); endTrip('ABANDONED', battle.summary?.() ?? null); }
    }
    else if (action === 'burst') battle?.burst?.();
    else if (action === 'bank') battle?.bank?.();
    else if (action === 'extract') battle?.leave?.();
    else if (action === 'dodge') dodge();
    else if (action === 'recall') recall();
    else if (action === 'overview' && run) {
      // The globe when there is one (drag to turn it); the flat grid sheet otherwise.
      if (globe) { globe.update({ at: run.zone.mapId, been: run.visited(), marks: run.visited() }); globe.showOverview(); pick('.wm-overview').classList.add('wm-overview--globe'); }
      else drawOverview();
      pick('.wm-overview').hidden = false;
    }
    else if (action === 'close-overview') { pick('.wm-overview').hidden = true; pick('.wm-overview').classList.remove('wm-overview--globe'); globe?.hide(); }
    hud.inert = asking();
  }, { signal });

  function askLeave() {
    const carried = Math.max(0, Math.floor(battle.state.coins ?? 0)), panel = pick('.wm-leave');
    setCoinText(pick('[data-leave-carry]'), T('帶在身上 ◆{n}', { n: carried }));
    setCoinText(pick('[data-action="leave-now"]'), carried > 0 ? `${T('離開')}・${T('失去 ◆{n}', { n: carried })}` : T('離開'));
    panel.hidden = false;
    cueKey(panel, 'denied');
    pick('[data-action="stay"]').focus({ preventScroll: true });
  }

  // ---- Overview map (Owner's reference: a grid of areas, each with its name) -------------------
  function drawOverview() {
    // The sheet takes the theme's own colours (ui/tokens.css), so it follows the arcade tone the player chose.
    const css = getComputedStyle(root), tone = (name, fallback) => css.getPropertyValue(name).trim() || fallback;
    const ink = tone('--ax-ink', '#14141f'), ink2 = tone('--ax-ink-2', '#2a2a3d'), paper = tone('--ax-paper', '#fff8e7'), paper2 = tone('--ax-paper-2', '#f3e6c4');
    const yellow = tone('--ax-yellow', '#ffd23f'), red = tone('--ax-red', '#ff4d5e'), green = tone('--ax-green', '#3ddc84'), font = tone('--font-ui', 'system-ui');
    const canvas = pick('.wm-overview__map'), ctx = canvas.getContext('2d'), { cols, rows } = run.world.layout.grid;
    const cell = Math.min((canvas.width - 40) / cols, (canvas.height - 40) / rows), ox = (canvas.width - cell * cols) / 2, oy = (canvas.height - cell * rows) / 2;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const visited = new Set(run.visited()), center = zone => [ox + (zone.cell[0] + 0.5) * cell, oy + (zone.cell[1] + 0.5) * cell];
    // Roads between joined zones: an ink line under a yellow one.
    for (const [width, color] of [[12, ink], [6, yellow]]) {
      ctx.lineWidth = width; ctx.strokeStyle = color; ctx.lineCap = 'round';
      for (const zone of run.world.zones) for (const exit of zone.exits) {
        const other = run.zoneOf(exit.toMap); if (!other || other.mapId < zone.mapId) continue;
        ctx.beginPath(); ctx.moveTo(...center(zone)); ctx.lineTo(...center(other)); ctx.stroke();
      }
    }
    for (const zone of run.world.zones) {
      const x = ox + zone.cell[0] * cell + 8, y = oy + zone.cell[1] * cell + 8, size = cell - 16, seen = visited.has(zone.mapId), here = zone === run.zone;
      // A paper card with an ink outline and a hard slab; unvisited zones are dark slabs.
      ctx.fillStyle = ink; ctx.beginPath(); ctx.roundRect(x, y + 6, size, size, 16); ctx.fill();
      ctx.fillStyle = here ? yellow : seen ? paper : ink2; ctx.strokeStyle = ink; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.roundRect(x, y, size, size, 16); ctx.fill(); ctx.stroke();
      ctx.fillStyle = seen || here ? ink : paper2; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = `900 ${Math.round(cell * 0.15)}px ${font}`;
      ctx.fillText(seen ? zoneName(zone.mapId) : '?', x + size / 2, y + size * 0.44);
      ctx.font = `900 ${Math.round(cell * 0.11)}px ${font}`;
      ctx.fillText(T('難度 {n}', { n: zone.tier }), x + size / 2, y + size * 0.74);
      if (zone.spawns.boss) { ctx.fillStyle = red; ctx.strokeStyle = ink; ctx.lineWidth = 3; ctx.beginPath(); const bx = x + 20, by = y + 20;
        ctx.moveTo(bx, by - 12); ctx.lineTo(bx + 12, by); ctx.lineTo(bx, by + 12); ctx.lineTo(bx - 12, by); ctx.closePath(); ctx.fill(); ctx.stroke(); }
      if (zone.spawns.extraction) { ctx.fillStyle = green; ctx.strokeStyle = ink; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x + size - 20, y + 20, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
      if (here) {
        const tx = x + battle.state.tamer.x / WORLD_ZONE_SIZE * size, ty = y + battle.state.tamer.y / WORLD_ZONE_SIZE * size;
        ctx.fillStyle = '#fff'; ctx.strokeStyle = ink; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(tx, ty, 8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
    }
  }

  // A coin or item reaching the tamer: the counter jumps and chimes (the game's own cm-fx sound),
  // at most a few times a second however many coins arrive together.
  let chimeAt = 0;
  function collected() {
    const counter = pick('.wm-coins');
    counter.classList.remove('wm-coins--pop'); void counter.offsetWidth; counter.classList.add('wm-coins--pop');
    const now = performance.now();
    if (now - chimeAt < 140) return;
    chimeAt = now;
    try { counter.dispatchEvent(new CustomEvent('cm-fx', { bubbles: true, detail: { kind: 'purchase' } })); } catch { /* sound is optional */ }
  }

  // ---- Dodge and recall ----------------------------------------------------------------------
  const RECALL_SECONDS = 8;
  let dodgeTotal = 2.2;
  const shakeKey = key => { key.classList.remove('wm-shake'); void key.offsetWidth; key.classList.add('wm-shake'); };
  const cueKey = (key, kind) => { try { key.dispatchEvent(new CustomEvent('cm-fx', { bubbles: true, detail: { kind } })); } catch { /* sound is optional */ } };
  function dodge() {
    if (!battle || busy) return;
    const way = inputVector(), key = pick('[data-action="dodge"]');
    if (battle.dodge(way.x, way.y)) cueKey(key, 'snap');
    // Cooling down: say so here. A wall in the way says so through DODGE_BLOCKED in the frame.
    else if (battle.state.time < (battle.state.dodgeReadyAt ?? 0)) { shakeKey(key); cueKey(key, 'denied'); }
  }
  function recall() {
    if (!battle || busy) return;
    const key = pick('[data-action="recall"]');
    if (battle.recall()) cueKey(key, 'toggle'); else { shakeKey(key); cueKey(key, 'denied'); }
  }

  // ---- The frame ----------------------------------------------------------------------------
  let hudClock = 0, warnUntil = 0;
  async function crossTo(step) {
    if (step.type === 'WARP') {
      await curtainOver('', async () => { battle.place(step.at.x, step.at.y); run.warped(); });
      return;
    }
    const carry = battle.carryOut();
    // Between zones: the field pulls back into the mode's globe, a light runs along this trip's path to the
    // next zone while it loads, and the view zooms into it (worldGlobe.js). Without a globe: the hunt's gate.
    busy = true;
    const from = run.zone.mapId, work = async () => {
      const { zone, entry } = run.cross(step.exit);
      await enterZone(zone, entry, carry);
    };
    try {
      if (globe) {
        globe.update({ at: from, been: run.visited(), marks: run.visited() });
        await globe.hop({ from, to: step.exit.toMap, work, reducedMotion: pageMotionReduced() });
      } else await crossWorldGate(`→ ${zoneName(step.exit.toMap)}`, work);
    } finally { busy = false; }
  }
  // The way out (the hunt's end gate): it closes, its plate is the trip's result, and the mode leaves behind it.
  let ending = false;
  function endTrip(result, summary) {
    if (ending) return;
    ending = true; busy = true;
    // The plate says what came home, so it waits for the save; a player who gives up on it leaves without the plate.
    void askUntilPaid().then(paid => (paid ? closeWorldTrip({ result, summary, leave: () => close() }) : close())).catch(error => { console.error('WORLD_MAP_END_FAILED', error); void close(); });
  }
  let impactReadyAt = 0, artCheckAt = 0;
  function tick(ticker) {
    if (closed || busy || !battle || !scene) return;
    const dt = Math.min(ticker.deltaMS, 100) / 1000, state = battle.state;
    if (link && asking()) battle.step(dt, { x: 0, y: 0 });  // a shared trip goes on behind them: the tamer stands there
    if (!pick('.wm-overview').hidden || !pick('.wm-leave').hidden) return;  // the overview and the leave question pause the trip
    battle.step(dt, inputVector());
    const events = battle.takeEvents();
    for (const event of events) {
      if (event.type === 'HIT' && (event.heavy || event.crit || event.bullet) && state.time >= impactReadyAt) {
        const hurt = event.kind === 'TAMER' || event.kind === 'PARTNER';
        if (hurt || event.sourceKind === 'PARTNER') {
          cueKey(hud, hurt ? 'world-hurt' : 'world-strike');
          impactReadyAt = state.time + .14;
        }
      }
      if (event.type === 'DANGER_UP') { cueKey(hud, 'world-danger'); pick('.wm-warn').textContent = T('危險 {n}', { n: event.level }); pick('.wm-warn').hidden = false; warnUntil = state.time + 1.6; hud.classList.add('wm-hud--alarm'); }
      else if (event.type === 'RUN_END') {
        settleTrip(event.result, event.summary);
        // What the player takes home, or what the fall cost, on the hunt's closed gate.
        endTrip(event.result, event.summary);
      } else if (event.type === 'BURST_START' || event.type === 'BURST_END' || event.type === 'BURST_READY') {
        if (event.type === 'BURST_START') cueKey(hud, 'world-burst');
        void preloadBodies();
      }
      // An entrant who walks in brings a partner this zone has not loaded yet.
      else if (event.type === 'RIVAL_ENTER') void preloadBodies().catch(error => console.warn('[world map] entrant art', error));
      else if (event.type === 'DODGE') dodgeTotal = Math.max(0.1, event.readyAt - state.time);
      else if (event.type === 'DODGE_BLOCKED') { const key = pick('[data-action="dodge"]'); shakeKey(key); cueKey(key, 'denied'); }
    }
    if (warnUntil && state.time > warnUntil) { warnUntil = 0; pick('.wm-warn').hidden = true; hud.classList.remove('wm-hud--alarm'); }
    scene.frame(dt, events);
    fieldHud.frame(state, events, dt);
    boonPick.frame(state);
    eventHud.frame(state, events);
    if (link) {
      // A shared trip: the server moves the tamer between zones; the screen follows (and loads who walks in).
      if (state.status === 'RUNNING' && state.mapId && state.mapId !== zoneMapId) {
        void hopOnline(state.mapId).catch(error => { if (!signal.aborted) console.error('WORLD_MAP_CROSS_FAILED', error); });
        return;
      }
      if (performance.now() > artCheckAt) {
        artCheckAt = performance.now() + 500;
        if (state.enemies.some(unit => art.pending(unit) && !bundleLoads.has(speciesOf(unit)))) void preloadBodies().catch(error => console.warn('[world map] entrant art', error));
      }
    } else if (state.status === 'RUNNING') {
      const step = run.check(state.tamer.x, state.tamer.y);
      if (step) {
        void crossTo(step).catch(error => { if (!signal.aborted) console.error('WORLD_MAP_CROSS_FAILED', error); });
        // The crossing lets go of this zone's scene at once when its transition starts on this frame; the HUD
        // and the minimap below belong to the next zone's first frame (2026-12-18: `drawMinimap` of null, 2 in 6).
        return;
      }
    }
    hudClock -= dt;
    if (hudClock > 0) return;
    hudClock = 0.1;
    pick('[data-danger]').textContent = T('危險 {n}', { n: state.danger }); pick('.wm-danger s').style.width = `${state.dangerProgress * 100}%`;
    pick('[data-coins]').textContent = state.coins;
    // Dodge: a sweep empties as the key cools down. Recall: a ring runs down while the partner is called back.
    const dodgeKey = pick('[data-action="dodge"]'), dodgeLeft = Math.max(0, (state.dodgeReadyAt ?? 0) - state.time);
    dodgeKey.style.setProperty('--cd', String(dodgeTotal > 0 ? Math.min(1, dodgeLeft / dodgeTotal) : 0));
    dodgeKey.classList.toggle('wm-btn--wait', dodgeLeft > 0);
    const recallKey = pick('[data-action="recall"]'), recallLeft = Math.max(0, (state.recallUntil ?? 0) - state.time);
    recallKey.style.setProperty('--fill', String(Math.min(1, recallLeft / RECALL_SECONDS)));
    recallKey.dataset.on = String(recallLeft > 0);
    recallKey.disabled = !(state.partner.hp > 0);
    const burst = state.burst, burstKey = pick('[data-action="burst"]');
    burstKey.hidden = !burst?.available;
    if (burst?.available) {
      burstKey.style.setProperty('--fill', String(Math.min(1, (burst.gauge ?? 0) / (burst.max || 1))));
      burstKey.dataset.phase = burst.phase ?? 'NONE'; burstKey.disabled = burst.phase !== 'READY';
    }
    const out = state.extraction, panel = pick('.wm-extract');
    panel.hidden = !out?.open;
    if (out?.open) setCoinText(pick('[data-extract-text]'), T('帶在身上 ◆{n}', { n: state.coins }));
    pick('[data-banked]').textContent = state.banked?.coins ?? 0;
    pick('.wm-banked').hidden = !(state.banked?.coins > 0);
    scene.drawMinimap(pick('.wm-minimap').getContext('2d'));
  }

  const session = Object.freeze({
    close,
    /** QA and tests: read-only views of the trip. */
    get run() { return run; },
    get battle() { return battle; },
    get scene() { return scene; },
    get busy() { return busy; },
    get stage() { return stage; },
    /** QA soak only: a steady move instead of the keys and stick, or null. */
    setDrive(vector) { drive = vector ? { x: clamp(vector.x, -1, 1), y: clamp(vector.y, -1, 1) } : null; },
    start: entry => begin(entry ?? choices[0])
  });
  // ?worldSoak=1: the phone check runs by itself (worldSoak.js, loaded only then).
  if (soak) void import('./worldSoak.js').then(async ({ runWorldSoak, worldSoakInterrupted, showWorldSoakReport }) => {
    const cut = worldSoakInterrupted();
    if (cut) showWorldSoakReport({ rows: [], verdict: { flat: null }, interrupted: cut });
    await runWorldSoak({ session });
  }).catch(error => { if (!signal.aborted) console.error('WORLD_SOAK_FAILED', error); });
  return session;
}
