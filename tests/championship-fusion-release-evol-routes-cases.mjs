// FULL_LINE_FUSION_20270102 & EVOLVED_ROUTES_20270102:
// Verifies:
// 1. Only player-locked partners are refused from fusion & release; unlocked partners fuse across ALL lines
//    (SAME_SPECIES 1.0, LOWER_STAGE 0.6..0.9, CROSS_LINE 0.35..0.55) with monotonic star points.
// 2. Opening first partner starts locked by default, can be unlocked and fused/released once other partners exist,
//    sets firstPartnerRetired so reload never resurrects it, and the last remaining partner is always protected.
// 3. Partner List exposes a lock-protected Release flow and Pick-Unlocked bulk fusion control.
// 4. Open Blind-Box Evolution records the exact native branch offset when landing on a native branch (never bogus 0),
//    and persists cross-table discoveredEvolutionRoutes so both Database and Partner Evolution Compass display every
//    evolved route reliably across save/reload.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { createChampionshipStandaloneApp } from '../src/championship/app/championshipStandaloneApp.js';
import { CHAMPIONSHIP_MODERN_SAVE_KEY } from '../src/championship/app/championshipStandaloneSave.js';
import { createPartnerListView } from '../src/championship/app/partnerListScreen.js';
import { buildPartnerEvolutionCompass } from '../src/championship/app/partnerEvolutionCompass.js';
import { projectDatabase } from '../src/championship/database/databaseRuntime.js';
import { projectDatabaseEvolutionRoutes } from '../src/championship/database/databaseEvolutionRoutes.js';
import { normalizeNativeRaisingHome } from '../src/championship/raising/nativeRaisingHomeState.js';
import { evaluateProductEvolution } from '../src/championship/raising/productGrowthPolicy.js';
import { PRODUCT_GROWTH_RULES, growthBranchHistoryIndex } from '../src/championship/contracts/productGrowthRules.js';
import { fusionLineMultiplier, fusionLineRelation, isSameLineFusion, FUSION_LINE, FUSION_MAX_FODDER } from '../src/championship/contracts/productLineFusion.js';
import { starFodderPoints, isFirstPartnerRetired, markFirstPartnerRetired, normalizeSyncLevels, createSyncLevelState } from '../src/championship/contracts/productSyncLevel.js';
import { createNativeHuntIndividual } from '../src/championship/hunt/capture/nativeHuntIndividual.js';
import { nativeHuntSpeciesByIndex } from '../src/championship/hunt/capture/nativeHuntSources.js';
import { nativeIndividualProfile } from '../src/championship/raising/nativeIndividualProfile.js';
import { createFullQaSaveText } from '../scripts/lib/championshipFullQaSave.mjs';
import { SYNC_LEVEL_COPY, syncText } from '../src/championship/text/syncLevelText.js';
import { OPEN_EVOLUTION_COPY, openEvolutionText } from '../src/championship/text/openEvolutionText.js';
import { TAMER_TALENT_COPY } from '../src/championship/text/tamerTalentText.js';
import { setLocale } from '../src/championship/text/locale.js';
import { speciesName } from '../src/championship/text/zhHant.js';
import { inspectScopedLocaleCopy } from '../scripts/check-locale-coverage.mjs';

const readJson = (p) => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url), 'utf8'));
const catalog = readJson('src/data/championship/catalogs/creature-species.r1.json');
const { cages } = readJson('docs/contracts/championship/raising-home-presentation.v1.json');
const ancestorsOf = (idx) => nativeHuntSpeciesByIndex(idx).ancestors;
const idOf = (n) => `championship:2026:instance:${String(n).padStart(4, '0')}`;

function memoryStorage() {
  const data = new Map();
  return {
    data,
    failing: false,
    getItem: (k) => data.get(k) ?? null,
    setItem(k, v) { if (this.failing) throw new Error('quota'); data.set(k, v); },
    removeItem: (k) => data.delete(k)
  };
}

function makeHarness(extra = {}) {
  const storage = memoryStorage();
  const make = () => createChampionshipStandaloneApp({ storage, catalog, cages, ...extra });
  return {
    storage,
    make,
    saved: () => JSON.parse(storage.data.get(CHAMPIONSHIP_MODERN_SAVE_KEY))
  };
}

function makeProfile(speciesIndex, { fields = {}, narrow = {} } = {}) {
  const p = structuredClone(nativeIndividualProfile(
    createNativeHuntIndividual({ species: nativeHuntSpeciesByIndex(speciesIndex), rng: { next: () => 17 } })
  ));
  Object.assign(p.fields, fields);
  Object.assign(p.narrowFields, narrow);
  return p;
}

function makeSyntheticDoc() {
  class Node {
    constructor(tag) {
      this.tagName = String(tag).toUpperCase();
      this.className = '';
      this.classList = {
        add: (...names) => {
          const cur = new Set(String(this.className || '').split(/\s+/).filter(Boolean));
          for (const n of names) if (n) cur.add(String(n));
          this.className = [...cur].join(' ');
        },
        remove: (...names) => {
          const cur = new Set(String(this.className || '').split(/\s+/).filter(Boolean));
          for (const n of names) cur.delete(String(n));
          this.className = [...cur].join(' ');
        },
        toggle: (name, force) => {
          const cur = new Set(String(this.className || '').split(/\s+/).filter(Boolean));
          const next = force === undefined ? !cur.has(name) : Boolean(force);
          if (next) cur.add(name); else cur.delete(name);
          this.className = [...cur].join(' ');
          return next;
        },
        contains: (name) => String(this.className || '').split(/\s+/).includes(name)
      };
      this.children = [];
      this.attributes = new Map();
      this.dataset = {};
      this.style = { setProperty(k, v) { this[k] = v; } };
      this.hidden = false;
      this.disabled = false;
      this.checked = false;
      this.value = '';
      this.listeners = new Map();
      this.parentNode = null;
      this._text = '';
    }
    get firstElementChild() { return this.children[0] ?? null; }
    get textContent() { return this._text || this.children.map((c) => c.textContent).join(''); }
    set textContent(v) { this._text = String(v ?? ''); this.children = []; }
    append(...nodes) {
      for (const n of nodes) {
        if (typeof n === 'string') { this._text += n; continue; }
        if (!n) continue;
        n.parentNode = this;
        this.children.push(n);
      }
    }
    prepend(...nodes) {
      for (const n of [...nodes].reverse()) {
        if (typeof n === 'string') { this._text = n + this._text; continue; }
        if (!n) continue;
        n.parentNode = this;
        this.children.unshift(n);
      }
    }
    replaceChildren(...nodes) { this.children = []; this._text = ''; this.append(...nodes); }
    remove() {
      if (!this.parentNode) return;
      this.parentNode.children = this.parentNode.children.filter((c) => c !== this);
      this.parentNode = null;
    }
    setAttribute(k, v) { this.attributes.set(k, String(v)); }
    getAttribute(k) { return this.attributes.get(k) ?? null; }
    addEventListener(type, fn) {
      const list = this.listeners.get(type) ?? [];
      list.push(fn);
      this.listeners.set(type, list);
    }
    click() {
      if (this.disabled) return;
      if (this.tagName === 'INPUT' && this.type === 'checkbox') {
        this.checked = !this.checked;
        for (const fn of this.listeners.get('change') ?? []) fn({ target: this });
        return;
      }
      for (const fn of this.listeners.get('click') ?? []) fn({ target: this, preventDefault() {} });
    }
    querySelectorAll(sel) {
      const out = [];
      const match = (el) => {
        if (sel.startsWith('.')) return el.className.split(/\s+/).includes(sel.slice(1));
        const m = sel.match(/^\[([^=\]]+)(?:="([^"]*)")?\]$/);
        if (m) {
          const [, attr, val] = m;
          const got = attr.startsWith('data-')
            ? el.dataset[attr.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase())]
            : el.getAttribute(attr);
          return val === undefined ? got !== undefined && got !== null : String(got) === val;
        }
        return el.tagName === sel.toUpperCase();
      };
      const walk = (node) => {
        for (const c of node.children) {
          if (match(c)) out.push(c);
          walk(c);
        }
      };
      walk(this);
      return out;
    }
    querySelector(sel) { return this.querySelectorAll(sel)[0] ?? null; }
  }
  const doc = { createElement: (t) => new Node(t), createElementNS: (_, t) => new Node(t) };
  return { doc, root: new Node('div') };
}

test('full-line fusion math: cross-line rates, breeder.lineAffinity lift, and monotonic star points', () => {
  assert.equal(FUSION_LINE.CROSS_LINE, 0.35);
  assert.equal(FUSION_LINE.CROSS_LINE_MAX, 0.55);
  assert.ok(FUSION_MAX_FODDER >= 20);
  // Cross-line gets 0.35 base and lifts with breeder.lineAffinity up to 0.55
  assert.deepEqual([0, 0.1, 0.2, 0.3].map((b) => fusionLineMultiplier(87, 79, ancestorsOf, b)), [0.35, 0.45, 0.55, 0.55]);
  // Lower-stage lifts 0.6 -> 0.9
  assert.deepEqual([0, 0.1, 0.3].map((b) => fusionLineMultiplier(87, 34, ancestorsOf, b)), [0.6, 0.7, 0.9]);
  assert.equal(fusionLineRelation(87, 79, ancestorsOf), 'CROSS_LINE');
  assert.equal(isSameLineFusion(87, 79, ancestorsOf), false);
  // Monotonic star points across every grade: SAME_SPECIES > LOWER_STAGE >= CROSS_LINE > 0
  for (const grade of ['UR', 'S', 'A', 'B', 'C', null]) {
    const same = starFodderPoints({ line: 1, grade, relation: 'SAME_SPECIES' });
    const lower = starFodderPoints({ line: 0.6, grade, relation: 'LOWER_STAGE' });
    const cross = starFodderPoints({ line: 0.35, grade, relation: 'CROSS_LINE' });
    assert.ok(same > lower && lower >= cross && cross >= 1, `grade=${grade}: ${same} > ${lower} >= ${cross}`);
  }
  assert.equal(starFodderPoints({ line: 0.35, grade: 'UR', relation: 'CROSS_LINE' }), 2);
  assert.equal(starFodderPoints({ line: 0.35, grade: 'S', relation: 'CROSS_LINE' }), 2);
  assert.equal(starFodderPoints({ line: 0.35, grade: 'C', relation: 'CROSS_LINE' }), 1);
});

test('first partner starts locked, can be unlocked to release or fuse, stays retired across reload, and last partner cannot be released', async () => {
  const { storage, make, saved } = makeHarness({ realtime: true });
  let app = make();
  try {
    await app.newGame({ trainerName: 'Tester', eggName: 'Alpha' });
    const starter = app.getRaisingInstances().find((e) => e.source.kind === 'STARTER');
    assert.ok(starter);
    assert.equal(app.isPartnerLocked(starter.instanceId), true, 'newGame auto-locks first partner');
    assert.deepEqual(app.releasePartner(starter.instanceId), { ok: false, reason: 'FUSION_LOCKED' });

    // Unlocking when it is the ONLY partner still refuses release (prevents 0-partner softlock)
    app.togglePartnerLock(starter.instanceId, false);
    assert.equal(app.isPartnerLocked(starter.instanceId), false);
    assert.deepEqual(app.releasePartner(starter.instanceId), { ok: false, reason: 'LAST_PARTNER_STAYS' });

    // Seed a QA ranch with extra partners and lock first partner again
    app.save();
    const qa = JSON.parse(createFullQaSaveText(saved(), { cageIds: cages.map((c) => c.cageId) }));
    qa.progression.syncLevels = {
      version: 1,
      crystals: 0,
      partners: {
        [starter.instanceId]: { level: 3, exp: 0, rebirths: 0, locked: true },
        [idOf(1)]: { level: 5, exp: 0, rebirths: 0 }
      }
    };
    storage.data.set(CHAMPIONSHIP_MODERN_SAVE_KEY, JSON.stringify(qa));
    await app.dispose();

    app = make();
    await app.continueGame();
    assert.equal(app.isPartnerLocked(starter.instanceId), true);
    assert.deepEqual(app.fusePartners(idOf(1), [starter.instanceId]), { ok: false, reason: 'FUSION_LOCKED' });
    assert.deepEqual(app.releasePartner(starter.instanceId), { ok: false, reason: 'FUSION_LOCKED' });

    // Unlock first partner -> cross-line fuse it into idOf(1) succeeds and marks firstPartnerRetired
    app.togglePartnerLock(starter.instanceId, false);
    const fused = app.fusePartners(idOf(1), [starter.instanceId]);
    assert.equal(fused.ok, true);
    assert.ok(fused.gain.amount > 0);
    assert.equal(app.resolveRaisingInstance(starter.instanceId), null);
    assert.equal(isFirstPartnerRetired(saved().progression.syncLevels), true);

    // Reload: first partner must NOT resurrect!
    await app.dispose();
    app = make();
    await app.continueGame();
    assert.equal(app.resolveRaisingInstance(starter.instanceId), null, 'intentionally retired first partner does not resurrect');
    assert.ok(app.resolveRaisingInstance(idOf(1)));

    // Release an unlocked non-starter partner from Partner List atomically
    const targetToRelease = app.getRaisingInstances().find((e) => e.instanceId !== idOf(1));
    assert.ok(targetToRelease);
    const rel = app.releasePartner(targetToRelease.instanceId);
    assert.deepEqual(rel, { ok: true, released: targetToRelease.instanceId });
    assert.equal(app.resolveRaisingInstance(targetToRelease.instanceId), null);

    // Reload confirms release persisted
    await app.dispose();
    app = make();
    await app.continueGame();
    assert.equal(app.resolveRaisingInstance(targetToRelease.instanceId), null);
  } finally {
    await app.dispose();
  }
});

test('Partner List UI exposes lock-protected Release flow, full-line badges, and Pick-Unlocked bulk selection', (t) => {
  const prevDoc = globalThis.document;
  const { doc, root } = makeSyntheticDoc();
  globalThis.document = doc;
  setLocale('zh-Hant');
  t.after(() => { globalThis.document = prevDoc; });

  const released = [];
  let entries = [
    { instanceId: 'p-1', displayName: '火甲龍', grade: 'S', locked: true, identity: { recordIndex: 34, generationIndex: 3 } },
    { instanceId: 'p-2', displayName: '紅頭丸', grade: 'C', locked: false, identity: { recordIndex: 79, generationIndex: 3 } },
    { instanceId: 'p-3', displayName: '蒼翼獸', grade: 'S', locked: false, identity: { recordIndex: 96, generationIndex: 4 } }
  ];
  const syncMap = new Map([
    ['p-1', { star: 1, level: 5, cap: 10, starPoints: 0, starNeed: 6, capped: false }],
    ['p-2', { star: 1, level: 2, cap: 10, starPoints: 0, starNeed: 6, capped: false }],
    ['p-3', { star: 1, level: 12, cap: 20, starPoints: 0, starNeed: 6, capped: false }]
  ]);

  const view = createPartnerListView({
    root,
    entries,
    onExit() {},
    onToggleLock(id) {
      entries = entries.map((e) => e.instanceId === id ? { ...e, locked: !e.locked } : e);
      return { ok: true, instanceId: id, locked: entries.find((e) => e.instanceId === id).locked, entries };
    },
    onRelease(id) {
      released.push(id);
      entries = entries.filter((e) => e.instanceId !== id);
      return { ok: true, released: id, entries };
    },
    fusion: {
      sync: (id) => syncMap.get(id),
      candidates: (id) => ({
        max: FUSION_MAX_FODDER,
        release: { canRelease: !entries.find((e) => e.instanceId === id)?.locked && entries.length > 1, refusal: entries.find((e) => e.instanceId === id)?.locked ? 'FUSION_LOCKED' : entries.length <= 1 ? 'LAST_PARTNER_STAYS' : null },
        fodders: entries.filter((e) => e.instanceId !== id).map((e) => ({
          instanceId: e.instanceId,
          displayName: e.displayName,
          grade: e.grade,
          level: syncMap.get(e.instanceId).level,
          line: 0.35,
          relation: 'CROSS_LINE',
          refusal: e.locked ? 'FUSION_LOCKED' : null,
          warnings: e.instanceId === 'p-3' ? [{ kind: 'LEVEL', level: 12 }] : []
        }))
      }),
      preview: (_, ids) => ids.length ? { amount: 120 * ids.length, overflow: 0, before: { level: 5, exp: 0, next: 200, star: 1, starPoints: 0, starNeed: 6, cap: 10 }, after: { level: 6, exp: 40, next: 250, star: 1, starPoints: ids.length, starNeed: 6, cap: 10, capped: false }, stars: { points: ids.length, gained: 0, before: { star: 1, points: 0, need: 6 }, after: { star: 1, points: ids.length, need: 6 } } } : null,
      fuse: () => ({ ok: false })
    }
  });

  // p-1 is locked: release button is visible but disabled
  const releaseBtn = root.querySelector('[data-control="release_button"]');
  assert.equal(releaseBtn.hidden, false);
  assert.equal(releaseBtn.disabled, true);

  // Open Fusion Sheet on p-1: cross-line hint & Pick-Unlocked select both p-2 and p-3 (even high-level/S unlocked!)
  root.querySelector('[data-control="fusion_button"]').click();
  const pickAllBtn = root.querySelector('[data-fusion-pick-all="true"]');
  assert.equal(pickAllBtn.hidden, false);
  pickAllBtn.click();
  const checkedBoxes = root.querySelectorAll('.cm-partner-fusion__box').filter((b) => b.checked);
  assert.equal(checkedBoxes.length, 2, 'Pick-Unlocked selects all unlocked cross-line fodders');

  // Switch to unlocked p-2: release button enabled -> opens confirmation -> confirms release
  root.querySelectorAll('.cm-partner-item__button')[1].click();
  assert.equal(releaseBtn.disabled, false);
  releaseBtn.click();
  const confirmReleaseBtn = root.querySelector('[data-release-confirm="true"]');
  confirmReleaseBtn.click();
  assert.deepEqual(released, ['p-2']);
  assert.equal(view.inspect().entryCount, 2);
  view.dispose();
});

test('evolution routes: open evolution sets exact branch index (never bogus 0) and persists/displays cross-table discovered routes in Database and Partner Compass', () => {
  // 1. evaluateProductEvolution aligns actor['1f4'] to the real matching native branch or -1 (never bogus 0!)
  const profile = makeProfile(34, { fields: { '128': 65, '100': 50, '18c': 99999 }, narrow: { '03d': 6 } });
  const res = evaluateProductEvolution(profile, {
    rank: 9,
    roster: [34],
    lifetime: true,
    lifeThreshold: 100,
    openEvolution: { enabled: true, registeredSpecies: [34] }
  }, { next: () => 999 });
  assert.equal(res.code, 1);
  const rules34 = PRODUCT_GROWTH_RULES.rules[34 - 8] ?? [];
  const expectedIdx = rules34.findIndex((r) => r?.target === res.target);
  assert.equal(res.actor['1f4'], expectedIdx, 'open evolution must stamp true native branch index or -1, never bogus 0');

  // Pick a guaranteed cross-table Gen-4 target for species 34 that is NOT in species 34's native rules
  const nativeTargets34 = new Set(rules34.map((r) => r.target));
  let crossTarget = null;
  for (let s = 72; s < 160; s++) {
    if (!nativeTargets34.has(s) && nativeHuntSpeciesByIndex(s)?.generation === 4) { crossTarget = s; break; }
  }
  assert.ok(crossTarget !== null);
  const routeKey = `34:${crossTarget}`;

  // 2. normalizeNativeRaisingHome persists discoveredEvolutionRoutes cleanly and rejects malformed strings
  const normalizedHome = normalizeNativeRaisingHome({
    version: 1,
    poolSlots: {},
    foods: [],
    discoveredEvolutionRoutes: [routeKey]
  });
  assert.deepEqual(normalizedHome.discoveredEvolutionRoutes, [routeKey]);
  assert.throws(() => normalizeNativeRaisingHome({ version: 1, poolSlots: {}, foods: [], discoveredEvolutionRoutes: ['0:34'] }));
  assert.throws(() => normalizeNativeRaisingHome({ version: 1, poolSlots: {}, foods: [], discoveredEvolutionRoutes: ['34:34'] }));

  // 3. Database routes include the cross-table discovered route as RECORDED + revealed
  const routes = projectDatabaseEvolutionRoutes(34, {
    sourceRegistered: true,
    registeredSpecies: [34, crossTarget],
    evolutionBranches: [],
    discoveredEvolutionRoutes: [routeKey]
  });
  const openRoute = routes.find((r) => r.targetSpeciesIndex === crossTarget);
  assert.ok(openRoute, 'cross-table evolved route appears in Database evolutionRoutes');
  assert.equal(openRoute.isOpenRoute, true);
  assert.equal(openRoute.historyState, 'RECORDED');
  assert.equal(openRoute.revealed, true);
  const book = projectDatabase({
    registeredSpecies: [34, crossTarget],
    discoveredEvolutionRoutes: [routeKey],
    selectedSpeciesIndex: 34
  });
  assert.ok(book.selected.evolutionRoutes.some((r) => r.targetSpeciesIndex === crossTarget && r.revealed && r.conditions === null));

  // 4. Partner Evolution Compass always exposes BOTH evolved native branches (even past maxBranches=2) AND open-discovered routes
  const ordinaryIndices = rules34.map((r, i) => (r?.kind === 0 ? i : -1)).filter((i) => i >= 0);
  const lastNativeBranchIdx = ordinaryIndices[ordinaryIndices.length - 1];
  assert.ok(Number.isInteger(lastNativeBranchIdx) && lastNativeBranchIdx >= 0);
  const lastNativeTarget = rules34[lastNativeBranchIdx].target;
  const lastNativeOffset = (34 - 8) * 5 + growthBranchHistoryIndex(34, lastNativeBranchIdx);
  const compass = buildPartnerEvolutionCompass({
    profile: makeProfile(34),
    registeredSpecies: [34, lastNativeTarget, crossTarget],
    evolutionBranches: [lastNativeOffset],
    discoveredEvolutionRoutes: [routeKey],
    maxBranches: 1
  });
  assert.ok(compass.branches.some((b) => b.branchIndex === lastNativeBranchIdx && b.revealed && b.targetName === speciesName(lastNativeTarget)),
    'evolved ordinary native branch stays visible even when maxBranches=1');
  assert.ok(compass.evolvedRoutes.some((r) => r.targetSpeciesIndex === lastNativeTarget && r.kind === 'NATIVE'));
  assert.ok(compass.evolvedRoutes.some((r) => r.targetSpeciesIndex === crossTarget && r.kind === 'OPEN' && r.targetName === speciesName(crossTarget)));
});

test('firstPartnerRetired flag round-trips cleanly through normalizeSyncLevels without polluting old saves', () => {
  const fresh = normalizeSyncLevels(createSyncLevelState());
  assert.equal('firstPartnerRetired' in fresh, false);
  assert.equal(isFirstPartnerRetired(fresh), false);
  const retired = markFirstPartnerRetired(fresh, true);
  assert.equal(isFirstPartnerRetired(retired), true);
  assert.equal(isFirstPartnerRetired(normalizeSyncLevels(retired)), true);
});

test('all new 5-locale copy in syncLevelText, openEvolutionText, and tamerTalentText has zero coverage gaps', () => {
  for (const [file, copy] of [
    ['src/championship/text/syncLevelText.js', SYNC_LEVEL_COPY],
    ['src/championship/text/openEvolutionText.js', OPEN_EVOLUTION_COPY],
    ['src/championship/text/tamerTalentText.js', TAMER_TALENT_COPY]
  ]) {
    const cov = inspectScopedLocaleCopy(file, copy);
    assert.deepEqual(cov.gaps, [], `${file} locale gaps`);
  }
  for (const locale of ['zh-Hant', 'zh-Hans', 'en', 'ja', 'th', 'vi']) {
    assert.ok(syncText('fusion.rel.cross', { rate: '0.35' }, locale).length > 0);
    assert.ok(syncText('fusion.releaseLast', {}, locale).length > 0);
    assert.ok(openEvolutionText('route.openDiscovered', {}, locale).length > 0);
  }
});
