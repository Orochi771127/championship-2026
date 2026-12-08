// UX_POLISH_20261208: three bugs found on a real phone, and the battle lobby made quieter.
//  1. The loading bar's walker left 1px streaks on iOS: it is now one still lane canvas, cleared whole each frame.
//  2. The room / defense-team lobby keys printed "championship:2026:instance:0006" for a partner never named.
//  3. Hunt gate 02 said "可刷同線素材 → SPECIES 092" for the same partners.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import species from '../src/data/championship/catalogs/creature-species.r1.json' with { type: 'json' };
import { lobbyMemberLabel, mountQuickMatchLobby, mountRoomLobby } from '../src/championship/app/onlineBattleLobby.js';
import { LOADING_WALKER_HEIGHT, LOADING_WALKER_SHADOW_ROOM, loadingWalkerPlacement } from '../src/championship/app/ui/loadingWalker.js';
import { createChampionshipStandaloneApp } from '../src/championship/app/championshipStandaloneApp.js';
import { CHAMPIONSHIP_MODERN_SAVE_KEY } from '../src/championship/app/championshipStandaloneSave.js';
import { createGateHuntPresentationSource } from '../src/championship/app/gateHuntPresentationSource.js';
import { createFullQaSaveText } from '../scripts/lib/championshipFullQaSave.mjs';
import { speciesNameForId } from '../src/championship/text/zhHant.js';
import { uiText } from '../src/championship/text/uiText.js';

const read = p => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const INSTANCE = /championship:2026:instance:/;
const SPECIES_CODE = /SPECIES\s+\d+/i;

// ---- 2. Lobby picker keys -------------------------------------------------------------------------
function fakeDocument() {
  const make = tag => {
    const node = { tag, className: '', textContent: '', title: '', dataset: {}, attributes: {}, children: [], hidden: false, disabled: false, listeners: {},
      setAttribute(k, v) { this.attributes[k] = String(v); }, getAttribute(k) { return this.attributes[k]; },
      append(...items) { for (const item of items) this.children.push(typeof item === 'string' ? { tag: '#text', textContent: item, children: [] } : item); },
      prepend(...items) { this.children.unshift(...items); },
      insertBefore(item, ref) { const at = this.children.indexOf(ref); this.children.splice(at < 0 ? this.children.length : at, 0, item); },
      replaceChildren(...items) { this.children = []; this.append(...items); },
      addEventListener(k, fn) { this.listeners[k] = fn; }, remove() {} };
    return node;
  };
  return { createElement: make };
}
const walk = node => [node, ...(node.children ?? []).flatMap(walk)];
const textOf = node => node.children?.length ? node.children.map(textOf).join('') : (node.textContent ?? '');
const service = {
  getIdentitySummary: async () => ({ isAnonymous: true, tamerCode: 'TM-AB12-CD34', simulated: true, online: false, mode: 'LOCAL' }),
  listFriends: async () => [], setActiveRoom() {}, roomAdapter: async () => ({}), ladderOpponents: async () => []
};
// The real-device case: two partners never given a name, one named, as getBattlePartyCandidates hands them over.
const candidates = [
  { instanceId: 'championship:2026:instance:0006', speciesId: 'species-092', displayName: null, source: { kind: 'COLLECTION' }, level: 12, admission: { ok: true } },
  { instanceId: 'championship:2026:instance:0007', speciesId: 'species-087', displayName: null, source: { kind: 'COLLECTION' }, level: 3, admission: { ok: true } },
  { instanceId: 'championship:2026:instance:0008', speciesId: 'species-120', displayName: '小火', source: { kind: 'COLLECTION' }, level: 30, admission: { ok: true } }
];
const flush = () => new Promise(resolve => setTimeout(resolve, 0));

test('a lobby key reads the nickname or the species name with its level, never the instance id', () => {
  assert.equal(lobbyMemberLabel(candidates[0]), `${speciesNameForId('species-092')} Lv.12`);
  assert.equal(lobbyMemberLabel(candidates[2]), '小火 Lv.30');
  // No level known (an older caller): the name alone. No species either: the "unknown" word, still no id.
  assert.equal(lobbyMemberLabel({ ...candidates[1], level: null }), speciesNameForId('species-087'));
  assert.doesNotMatch(lobbyMemberLabel({ instanceId: 'championship:2026:instance:0009' }), INSTANCE);
});

for (const [name, mount] of [['mountRoomLobby', mountRoomLobby], ['mountQuickMatchLobby', mountQuickMatchLobby]]) {
  test(`${name}: the partner keys show names and Lv, and the passport and mode share one status line`, async () => {
    const doc = fakeDocument(), panel = doc.createElement('section');
    const lobby = mount(panel, { service, doc, start() {}, game: { candidates: async () => candidates } });
    await flush(); await flush();
    const nodes = walk(lobby.element);
    const keys = nodes.filter(n => n.className === 'cm-online__member');
    assert.equal(keys.length, 3);
    assert.deepEqual(keys.map(textOf), [`${speciesNameForId('species-092')} Lv.12`, `${speciesNameForId('species-087')} Lv.3`, '小火 Lv.30']);
    for (const key of keys) assert.doesNotMatch(textOf(key), INSTANCE);
    assert.ok(keys.every(key => INSTANCE.test(key.dataset.instanceId)), 'the id stays in data, where the battle reads it');
    const bar = nodes.find(n => n.className === 'cm-online__statusbar');
    assert.ok(bar, 'one status line');
    assert.deepEqual(bar.children.map(n => n.className), ['cm-online__identity', 'cm-online__mode']);
    assert.match(bar.children[0].textContent, /TM-AB12-CD34/);
    assert.equal(bar.children[0].dataset.tamerCode, 'TM-AB12-CD34');
    assert.ok(bar.children[1].textContent.length <= 4, `short mode word: ${bar.children[1].textContent}`);
    // The picker comes before the create / quick-match keys: the first things a player acts on.
    const order = lobby.element.children.map(n => n.className);
    assert.ok(order.indexOf('cm-online__team') < order.indexOf('cm-online__row'));
    lobby.dispose();
  });
}

test('main.js hands the lobbies each candidate with its Sync level', () => {
  const main = read('src/championship/app/main.js');
  assert.match(main, /const withSyncLevel = list => .*level: app\.getSyncLevel\?\.\(c\.instanceId\)\?\.level \?\? null/);
  assert.match(main, /candidates: async \(\) => withSyncLevel\(await app\.getBattlePartyCandidates\(null\)\)/);
  assert.match(main, /candidates: async \(\) => withSyncLevel\(await app\.getPasswordTeamCandidates\(\)\)/);
});

// ---- 3. Hunt gate fusion hint -----------------------------------------------------------------
test('hunt gates name same-line partners in the display language, never as SPECIES codes', async () => {
  const data = new Map(), storage = { getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, v), removeItem: k => data.delete(k) };
  const cages = JSON.parse(read('docs/contracts/championship/raising-home-presentation.v1.json')).cages;
  const make = () => createChampionshipStandaloneApp({ storage, locks: null, cages, catalog: species, rngClock: () => ({ hour: 13, minute: 20, second: 50 }) });
  const first = make();
  await first.newGame(); first.save();
  const saved = JSON.parse(createFullQaSaveText(JSON.parse(data.get(CHAMPIONSHIP_MODERN_SAVE_KEY)), { cageIds: cages.map(e => e.cageId) }));
  await first.dispose();
  // The partners were never given names, as on the phone that found the bug; one keeps its nickname.
  const named = saved.raising.collection[0].displayName = '小角';
  for (const entry of saved.raising.collection.slice(1)) delete entry.displayName;
  data.set(CHAMPIONSHIP_MODERN_SAVE_KEY, JSON.stringify(saved));
  const app = make();
  await app.continueGame();
  try {
    const source = createGateHuntPresentationSource(app);
    let frame = null; const unsubscribe = source.subscribe(next => { frame = next; });
    app.openGate();
    frame = source.getFrame?.() ?? frame;
    const gates = frame?.gateSelect?.gates ?? [];
    assert.equal(gates.length, 16);
    const words = [];
    for (const gate of gates) {
      const habitat = gate.habitat;
      if (!habitat?.fusionMatches?.length) continue;
      words.push(uiText('GATE_FUSION_TARGETS', { partners: habitat.partnerTargets.slice(0, 3).join('、') }));
      for (const sp of habitat.sampleSpecies) if (sp.isFusionMatch) words.push(uiText('GATE_FUSION_TARGETS', { partners: sp.forPartners.join('、') }));
      for (const sp of habitat.fusionMatches) words.push(...sp.forPartners);
    }
    assert.ok(words.length > 0, 'the QA save has same-line partners on some gate');
    for (const text of words) assert.doesNotMatch(text, SPECIES_CODE, text);
    const names = new Set(gates.flatMap(g => g.habitat?.partnerTargets ?? []));
    assert.ok(names.has(named), 'a nickname is shown as given');
    const unnamed = saved.raising.collection.slice(1).map(e => speciesNameForId(e.speciesId));
    assert.ok([...names].some(name => unnamed.includes(name)), 'an unnamed partner shows its species name');
    // The app keeps the partners as data for the screen.
    const raw = app.getGateHabitatSummary(gates.find(g => g.habitat?.fusionMatches?.length).biomeId);
    assert.ok(raw.partnerTargetItems.every(item => item.speciesId && 'displayName' in item && item.instanceId));
    unsubscribe?.();
  } finally { await app.dispose?.(); }
});

// ---- 1. Loading walker ------------------------------------------------------------------------
test('the walker lands whole, on whole device pixels, feet on the lane floor, at any pixel ratio', () => {
  for (const dpr of [1, 2, 3]) {
    const width = Math.round(311 * dpr), height = Math.round((46 + LOADING_WALKER_SHADOW_ROOM) * dpr);
    for (const x of [0, 0.03, 0.25, 0.5, 0.97, 1]) {
      const place = loadingWalkerPlacement({ x, width, height, spriteWidth: 96, spriteHeight: 80, dpr });
      for (const v of Object.values(place)) assert.ok(Number.isInteger(v), `${x}@${dpr}: ${JSON.stringify(place)}`);
      assert.equal(place.h, Math.round(LOADING_WALKER_HEIGHT * dpr));
      assert.ok(place.x >= 0 && place.x + place.w <= width, 'never drawn past the lane edge');
      assert.equal(place.y + place.h, height - Math.round(LOADING_WALKER_SHADOW_ROOM * dpr), 'feet on the lane floor');
    }
    const mid = loadingWalkerPlacement({ x: 0.5, width, height, spriteWidth: 96, spriteHeight: 80, dpr });
    assert.ok(Math.abs(mid.x + mid.w / 2 - width / 2) <= 1, 'centred on the progress point');
  }
});

test('the walker is one still lane canvas: cleared whole, no element moved or flipped per frame', () => {
  // Code only: the file's header comment tells the old scaleX story.
  const walker = read('src/championship/app/ui/loadingWalker.js').replace(/\/\/.*$/gm, ''), css = read('src/championship/app/ui/screenLayout.css');
  assert.doesNotMatch(walker, /style\.(left|transform)\s*=/, 'no per-frame DOM move');
  assert.doesNotMatch(walker, /scaleX\(/);
  assert.match(walker, /stageCtx\.clearRect\(0, 0, stage\.width, stage\.height\)/);
  assert.match(walker, /devicePixelRatio/);
  assert.match(walker, /observer\?\.disconnect\(\)/);
  assert.match(walker, /stage\?\.remove\(\)/);
  assert.match(walker, /prefers-reduced-motion: reduce/);
  assert.match(css, /\.cm-load-walker \{ position: absolute; top: 0; left: 0; display: block; width: 100%; height: calc\(100% \+ 4px\); pointer-events: none; \}/);
  assert.doesNotMatch(css, /\.cm-load-walker canvas/);
});
