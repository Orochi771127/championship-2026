import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import * as THREE from '../node_modules/three/build/three.module.js';
import {createChampionshipStandaloneApp} from '../src/championship/app/championshipStandaloneApp.js';
import {createGateHuntPresentationSource} from '../src/championship/app/gateHuntPresentationSource.js';
import {TAXONOMY_ELEMENTS} from '../src/championship/contracts/speciesTaxonomy.js';
import {HUNT_WEATHER_SLOT_MS, HUNT_WEATHERS, HUNT_WEATHER_BY_BIOME, huntWeatherAt, huntWeatherOf} from '../src/championship/hunt/huntWeather.js';
import {HUNT_WEATHER_RULES, huntPoolInWeather, huntWeatherPlace, appendHuntWeatherPartner} from '../src/championship/hunt/capture/productHuntWeather.js';
import {applyNativeHuntReturn} from '../src/championship/hunt/capture/nativeHuntHistory.js';
import {nativeHuntSpeciesByIndex, productHuntCatalogForBiome} from '../src/championship/hunt/capture/nativeHuntSources.js';
import {nativeHuntBiomeIndexForGate} from '../src/championship/hunt/capture/nativeHuntSceneSources.js';
import {prepareNativeHuntEntry} from '../src/championship/hunt/capture/nativeHuntEntryTransaction.js';
import {appendProductHuntHerds} from '../src/championship/hunt/capture/productHuntHerds.js';
import {huntWeatherVoice, startHuntWeatherSound} from '../src/championship/presentation/huntWeatherSound.js';
import {HUNT_WEATHER_GLYPHS} from '../src/championship/presentation/huntWeatherGlyph.js';
import {HD2D_LOOKS, applyHd2dLighting, hd2dLook} from '../src/championship/presentation/vs2/huntThree/hd2dLook.mjs';
import {huntActorLight} from '../src/championship/presentation/vs2/huntThree/actorLight.mjs';
import {HUNT_WEATHER_GRADES, huntSkyLook} from '../src/championship/presentation/vs2/huntThree/huntWeatherLook.mjs';
import {HUNT_LIGHTNING, HUNT_WEATHER_PARTICLE_MAX, createHuntWeatherAir, huntLightningAt, huntWeatherAirOf} from '../src/championship/presentation/vs2/huntThree/huntWeatherAir.mjs';
import {LOCALES, setLocale} from '../src/championship/text/locale.js';
import {uiText} from '../src/championship/text/uiText.js';

// HUNT_WEATHER_20261223 (Owner: 「天氣不一樣的時候可能會出現不一樣的夥伴」, rules approved the same day).
const read = path => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), 'utf8'));
const source = path => readFileSync(new URL(`../src/championship/${path}`, import.meta.url), 'utf8');
const BIOMES = Object.keys(HUNT_WEATHER_BY_BIOME), IDS = Object.keys(HUNT_WEATHERS);
function makeApp(options = {}) {
  const data = new Map(), storage = {getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value), removeItem: key => data.delete(key)};
  return createChampionshipStandaloneApp({storage, locks: null, cages: read('docs/contracts/championship/raising-home-presentation.v1.json').cages,
    catalog: read('src/data/championship/catalogs/creature-species.r1.json'), rngClock: () => ({hour: 13, minute: 20, second: 50}), ...options});
}
const element = {visibilityState: 'visible', documentElement: {dataset: {}}, defaultView: null};

test('every map has two weathers of its own, every element has one, five partners come in one weather only', () => {
  assert.equal(BIOMES.length, 16);
  for (const id of BIOMES) {
    const {weathers, only} = HUNT_WEATHER_BY_BIOME[id];
    assert.equal(new Set(weathers).size, 2, id); assert.ok(weathers.every(w => IDS.includes(w)), id);
    if (only) assert.ok(weathers.includes(only.weather), id);
  }
  assert.deepEqual(BIOMES.filter(id => HUNT_WEATHER_BY_BIOME[id].only).map(id => HUNT_WEATHER_BY_BIOME[id].only.speciesIndex).sort(), [125, 126, 130, 134, 135]);
  const called = new Set(Object.values(HUNT_WEATHERS).flatMap(w => w.elements));
  for (const e of called) assert.ok(TAXONOMY_ELEMENTS.includes(e), `${e} is an element of the game`);
  assert.deepEqual(TAXONOMY_ELEMENTS.filter(e => !called.has(e)), [], 'no element is left without a weather');
});

test('the sky changes every two hours, is the same for everybody, never repeats itself and visits every hour of the day', () => {
  const day = 86_400_000, start = Date.UTC(2026, 11, 25);
  for (const id of BIOMES) {
    const seen = {}, hours = Array.from({length: 12}, () => new Set()); let last;
    for (let n = 0; n < 12 * 120; n++) {
      const at = start + n * HUNT_WEATHER_SLOT_MS, sky = huntWeatherAt(id, at);
      assert.deepEqual(huntWeatherAt(id, at + HUNT_WEATHER_SLOT_MS - 1), sky, 'one sky for the whole slot');
      assert.equal(sky.endsAtMs, at + HUNT_WEATHER_SLOT_MS);
      if (n) assert.notEqual(sky.id, last, `${id} slot ${n}`);
      last = sky.id; seen[sky.id] = (seen[sky.id] ?? 0) + 1; hours[(at % day) / HUNT_WEATHER_SLOT_MS].add(sky.id);
    }
    assert.ok(Math.abs(seen.null / 1440 - .4) < .01, `${id} usual ${seen.null}`);
    for (const w of HUNT_WEATHER_BY_BIOME[id].weathers) assert.ok(seen[w] / 1440 > .22 && seen[w] / 1440 < .38, `${id} ${w} ${seen[w]}`);
    assert.ok(hours.every(set => set.size === 3), `${id}: whoever plays at one hour meets all three`);
  }
  for (const bad of [undefined, 'Tutorial', 'toString']) assert.equal(huntWeatherAt(bad, start), null);
  assert.equal(huntWeatherAt('Grass', NaN), null);
  assert.equal(huntWeatherOf('Grass', 'SNOW'), null, 'a weather the map does not have');
});

test('a weather doubles the fitting partners in the table and changes nothing else', () => {
  const pool = {other: 1, candidateInput: {seed: 5, entries: [{speciesIndex: 1, weight: 3}, {speciesIndex: 2, weight: 3}, {speciesIndex: 3, weight: 6}, {speciesIndex: 4, weight: 0}]}}, before = structuredClone(pool);
  const elements = {1: 'WATER', 2: 'FIRE', 3: 'WOOD', 4: 'WATER'}, resolve = () => pool;
  const out = huntPoolInWeather(resolve, huntWeatherOf('Grass', 'RAIN'), i => elements[i])({});
  assert.deepEqual(out.candidateInput.entries.map(e => e.weight), [6, 3, 7, 0], 'double, at most the table\'s own top weight, and a closed row stays closed');
  assert.deepEqual(pool, before, 'the catalog is not touched');
  assert.equal(huntPoolInWeather(resolve, null), resolve); assert.equal(huntPoolInWeather(resolve, huntWeatherOf('Grass', null)), resolve, 'the usual sky is today\'s hunt');
});

test('the weather\'s own partner takes one place of the herd: never a native or lured one, never one more partner', async () => {
  assert.equal(huntWeatherPlace([{speciesIndex: 1}, {speciesIndex: 1}, {speciesIndex: 1, herd: true}, {speciesIndex: 2, herd: true}]), 2);
  assert.equal(huntWeatherPlace([{speciesIndex: 1}, {speciesIndex: 1}]), -1);
  const app = makeApp(); await app.newGame();
  try {
    app.openGate(); app.selectGate(app.getGates().find(gate => gate.biomeId === 'Grass').gateId); app.confirmGate();
    for (const [biome, id] of [['Canyon', 'STORM'], ['Ice', 'SNOW'], ['Volcano', 'ASH'], ['Oasis', 'SUN'], ['Ruins', 'FOG']]) {
      const weather = huntWeatherOf(biome, id), entry = () => appendProductHuntHerds(prepareNativeHuntEntry({biomeId: 'Grass', clock: app.getCalendar(),
        rngSnapshot: app.getGameplayRngState(), persistentState: app.getHuntPersistentState()}));
      const plain = entry(), count = plain.encounter.actors.length;
      const unlucky = entry(); assert.equal(appendHuntWeatherPartner(unlucky, weather, HUNT_WEATHER_RULES.onlyPercent / 100), unlucky);
      const lucky = appendHuntWeatherPartner(entry(), weather, 0), changed = lucky.encounter.actors.filter((a, i) => a.speciesIndex !== plain.encounter.actors[i].speciesIndex);
      assert.equal(lucky.encounter.actors.length, count, 'the same number of partners');
      assert.equal(changed.length, 1); assert.equal(changed[0].speciesIndex, weather.onlySpeciesIndex); assert.equal(changed[0].herd, true);
      assert.equal(changed[0].individual.fields['000'], weather.onlySpeciesIndex); assert.ok(changed[0].ai.speedQ12 > 0 && changed[0].positionQ12);
      assert.equal(lucky.encounter.records.length, count);
      // Caught and brought home: it is no row of the map's table, so the saved numbers of the hunt stay as they are.
      const biomeIndex = nativeHuntBiomeIndexForGate(biome), catalog = productHuntCatalogForBiome(biomeIndex), state = structuredClone(app.getHuntPersistentState()), {fields, narrowFields, name} = changed[0].individual;
      assert.ok(!catalog.some(row => row.speciesIndex === weather.onlySpeciesIndex), `${biome}: no hunt offers it otherwise`);
      const home = applyNativeHuntReturn({...state, biomeIndex, catalog, carriedAtEntry: false, releasedSlot: null, speciesByIndex: nativeHuntSpeciesByIndex, rng: {next: () => 0},
        records: [{fields: {...fields, '048': 0}, narrowFields, name}]});
      assert.deepEqual(home.modifiers, state.modifiers); assert.equal(home.records.length, 1);
    }
    assert.equal(HUNT_WEATHER_RULES.onlyPercent, 10);
  } finally { app.dispose?.(); }
});

test('before a hunt every name is a name: no species code, no gate code, no weather code, in all languages', async () => {
  let sky = null;
  const app = makeApp({huntWeatherSource: biomeId => huntWeatherOf(biomeId, sky(biomeId), Date.UTC(2026, 11, 25, 10))});
  sky = () => null;
  await app.newGame(); app.openGate();
  const code = /SPECIES|species-|_|\bID\b|undefined|null|NaN|^\d+$|#\d|[A-Z]{3,}\d/;
  const only = {};
  try {
    for (const locale of LOCALES) {
      setLocale(locale);
      for (const id of [null, ...IDS]) assert.doesNotMatch(uiText(`HUNT_WEATHER_${id ?? 'CLEAR'}`), code, `${locale} ${id}`);
      for (const key of ['HUNT_WEATHER_ONLY', 'HUNT_WEATHER_MORE']) assert.doesNotMatch(uiText(key), code, `${locale} ${key}`);
      assert.match(uiText('HUNT_WEATHER_UNTIL', {time: '18:00'}), /18:00/); assert.doesNotMatch(uiText('HUNT_WEATHER_UNTIL', {time: '18:00'}), /[{}]/);
      for (const which of [null, 0, 1]) {
        sky = biomeId => which === null ? null : HUNT_WEATHER_BY_BIOME[biomeId].weathers[which];
        for (const gate of createGateHuntPresentationSource(app).getFrame().gateSelect.gates) {
          if (!gate.weather) continue;
          const names = [gate.displayName, gate.weather.onlyName, ...gate.habitat.sampleSpecies.map(s => s.displayName), ...gate.habitat.fusionMatches.map(s => s.displayName), ...gate.habitat.partnerTargets].filter(n => n !== null);
          for (const name of names) { assert.ok(typeof name === 'string' && name.trim(), `${locale} ${gate.biomeId}`); assert.doesNotMatch(name, code, `${locale} ${gate.biomeId} ${name}`); }
          const own = gate.habitat.sampleSpecies.filter(s => s.inWeather === 'ONLY').concat(gate.habitat.fusionMatches.filter(s => s.inWeather === 'ONLY'));
          assert.equal(own.length, gate.weather.onlyName === null ? 0 : 1, `${gate.biomeId}: in the list exactly while its weather lasts`);
          if (own.length) (only[locale] ??= new Set()).add(own[0].displayName);
        }
      }
      assert.equal(only[locale].size, 5, locale);
    }
    assert.deepEqual([...only['zh-Hant']].sort(), ['冰雪巫', '太陽獅', '月宮兔', '紅紋龍', '蒼雷龍'].sort());
  } finally { setLocale('zh-Hant'); app.dispose?.(); }
  const screens = source('app/vs2Screens.js');
  assert.doesNotMatch(screens, /`ID|codeString/, 'the original gate code is not printed');
});

test('the light: today\'s row without a sky, golden low sun, moonlit night, every weather on every map stays readable', () => {
  const maps = Object.keys(HD2D_LOOKS), finite = row => ['hemi', 'emissive', 'hazeAmount', 'bloom', 'saturation', 'vignette', 'exposure'].every(k => Number.isFinite(row[k]) && row[k] >= 0) && row.key[1] > 0 && row.key[0] >= 0 && row.key[0] <= 0xffffff;
  assert.ok(maps.length >= 16);
  for (const map of maps) for (const field of ['01', '02']) {
    const plain = hd2dLook(map, `field_${map}_${field}`), night = field === '02'; if (!plain) continue;
    assert.equal(huntSkyLook(plain, {mapKey: map, night}), plain, 'no sky, no change');
    if (!night) assert.equal(huntSkyLook(plain, {mapKey: map, sunQ12: 4096}), plain, 'a high sun is the map\'s own light');
    for (const sunQ12 of [null, night ? -4096 : 4096, night ? -300 : 300]) for (const weather of [null, ...IDS]) {
      const look = huntSkyLook(plain, {mapKey: map, weather, sunQ12, night}); if (look === plain) continue;
      assert.ok(finite(look), `${map} ${field} ${weather}`); assert.ok(look.tint.every(v => v >= .78 && v <= 1.16), `${map} ${weather} ${look.tint}`);
      assert.ok(look.hazeAmount < .75, `${map} ${weather} haze ${look.hazeAmount}`);
      const light = huntActorLight(look.partners ?? look, {mapKey: map, night}), base = huntActorLight(plain.partners ?? plain, {mapKey: map, night});
      assert.ok(light && base);
    }
  }
  assert.deepEqual(Object.keys(HUNT_WEATHER_GRADES).sort(), [...IDS].sort());
  const cave = hd2dLook('hm09', 'field_hm09_02');
  assert.equal(huntSkyLook(cave, {mapKey: 'hm09', sunQ12: -4096, night: true}), cave, 'no moon in a mine');
});

test('the air: capped, quiet in saver quality and reduced motion, released whole', () => {
  for (const weather of IDS) {
    const air = huntWeatherAirOf(weather); assert.ok(air, weather);
    assert.ok(air.bits.reduce((n, b) => n + b.count, 0) <= HUNT_WEATHER_PARTICLE_MAX, `${weather} particles`);
    const scene = new THREE.Scene(), doc = structuredClone(element); let freed = 0;
    const layer = createHuntWeatherAir({THREE, scene, weather, doc}), group = scene.children[0];
    assert.ok(group.children.length >= 1 && group.children.length <= 6, `${weather} draws ${group.children.length}`);
    for (const mesh of group.children) { mesh.geometry.addEventListener('dispose', () => freed++); mesh.material.addEventListener('dispose', () => freed++); }
    const frame = {now: 5000, center: [0, 0, 0], halfWidth: 8, halfHeight: 6};
    layer.update(frame); assert.equal(group.visible, true);
    doc.documentElement.dataset.quality = 'saver'; layer.update(frame); assert.equal(group.visible, false); assert.equal(layer.flash, 0);
    const parts = group.children.length; layer.dispose(); assert.equal(scene.children.length, 0); assert.equal(freed, parts * 2);
  }
  const none = new THREE.Scene(), quiet = createHuntWeatherAir({THREE, scene: none, weather: null}); quiet.update({}); quiet.dispose(); assert.equal(none.children.length, 0);
  assert.match(source('presentation/vs2/huntThree/ambientLife.mjs'), /prefers-reduced-motion|reducedMotion/);
});

test('lightning: at most two soft flashes a stroke, one stroke in eight seconds, thunder once for each', () => {
  let strokes = 0, thunder = 0, peak = 0;
  const scene = new THREE.Scene(), layer = createHuntWeatherAir({THREE, scene, weather: 'STORM', doc: element, onThunder: s => { thunder++; assert.ok(s > .5 && s <= 1); }}), began = new Set();
  let before = 0, rises = 0;
  for (let ms = 0; ms < 600_000; ms += 16) {
    const {flash, stroke} = huntLightningAt(ms / 1000); peak = Math.max(peak, flash);
    if (flash > 0 && !began.has(stroke)) { began.add(stroke); strokes++; }
    if (flash > before + .05) rises++; before = flash;
    layer.update({now: ms, center: [0, 0, 0], halfWidth: 8, halfHeight: 6});
  }
  assert.ok(strokes > 30 && strokes <= 600 / HUNT_LIGHTNING.every, `${strokes} strokes in ten minutes`);
  const soft = {visibilityState: 'visible', documentElement: {dataset: {flash: 'soft'}}, defaultView: null}, calm = createHuntWeatherAir({THREE, scene: new THREE.Scene(), weather: 'STORM', doc: soft});
  let softPeak = 0; for (let ms = 0; ms < 600_000; ms += 16) { calm.update({now: ms, center: [0, 0, 0], halfWidth: 8, halfHeight: 6}); softPeak = Math.max(softPeak, calm.flash); } calm.dispose();
  assert.ok(Math.abs(softPeak - peak * .35) < 1e-9, 'the soft flash setting holds for lightning too');
  assert.equal(thunder, strokes); assert.ok(peak <= 1); assert.ok(rises <= strokes * 2, 'never more than two flashes a stroke');
  layer.dispose();
});

test('the sound: a voice for every weather that has one, no timer, everything stopped and let go', () => {
  assert.deepEqual(IDS.filter(id => !huntWeatherVoice(id)), ['SUN'], 'a blazing sun is silent');
  const live = new Set(); let stopped = 0;
  const param = () => ({value: 0, setValueAtTime() {}, setTargetAtTime() {}, exponentialRampToValueAtTime() {}, cancelScheduledValues() {}});
  const node = extra => { const n = {gain: param(), frequency: param(), Q: param(), playbackRate: param(), connect() { live.add(n); }, disconnect() { live.delete(n); }, start() {}, stop() { stopped++; }, ...extra}; return n; };
  const context = {sampleRate: 8000, currentTime: 0, createGain: () => node(), createBiquadFilter: () => { const n = node(); delete n.stop; return n; }, createOscillator: () => node(),
    createBufferSource: () => node(), createBuffer: (_, n) => ({getChannelData: () => new Float32Array(n)})};
  for (const weather of IDS) {
    const sources = [], c = {...context, createBufferSource: () => { const n = node(); sources.push(n); return n; }};
    const sound = startHuntWeatherSound({output: {context: c, destination: {}}, weather, doc: null}); sound.thunder(.9); sound.dispose(); sound.dispose();
    for (const s of sources) s.onended?.();
  }
  assert.equal(live.size, 0, 'no node is left connected'); assert.ok(stopped > 0);
  assert.doesNotMatch(source('presentation/huntWeatherSound.js'), /setTimeout|setInterval|requestAnimationFrame/);
  assert.doesNotThrow(() => startHuntWeatherSound({output: null, weather: 'RAIN'}).dispose());
});

test('the hunt takes its sky when it begins, the lesson and the world map have none, every weather has a sign', () => {
  assert.deepEqual(Object.keys(HUNT_WEATHER_GLYPHS).filter(id => id !== 'CLEAR').sort(), [...IDS].sort());
  assert.doesNotMatch(source('worldMap/worldZoneScene.js'), /sky:|huntWeather/, 'the world map mode has no weather');
  assert.match(source('app/championshipStandaloneApp.js'), /const weather = huntCaptureReplay === null && !tutorialBaseline \? confirmedWeather : null;/);
});

test('the lesson hunt has no weather, also after a rainy hunt in the same session', async () => {
  const key = 'championshipModernSave:v1', data = new Map(), storage = {getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, v), removeItem: k => data.delete(k)};
  const app = makeApp({storage, huntWeatherSource: biome => huntWeatherOf(biome, biome === 'Grass' ? 'RAIN' : null, Date.now())});
  await app.newGame({trainerName: 'Test', eggName: 'Egg'}); app.save(); const saved = JSON.parse(storage.getItem(key));
  app.openGate(); app.selectGate(app.getGates().find(gate => gate.biomeId === 'Grass').gateId); app.confirmGate(); await app.beginHunt();
  assert.equal(app.getHuntSky().weather, 'RAIN'); await app.exitHunt(); await app.dispose();
  saved.progression.nativeOpening = {version: 2, trainerName: 'Test', tutorialStep: null, checkpoint: {version: 1, stage: 'hunt-intro', message: 0}};
  storage.setItem(key, JSON.stringify(saved)); await app.continueGame();
  assert.equal(app.getScreen(), 'HUNT_FIELD'); assert.ok(app.getInteractiveTutorial()); assert.equal(app.getHuntSky(), null);
  await app.dispose();
});

test('the fill light keeps its direction while the sun and its shadow travel with the view', () => {
  const scene = new THREE.Scene(), sun = new THREE.DirectionalLight(), ambient = new THREE.HemisphereLight(); sun.target.position.set(40, 0, 40);
  const fill = applyHd2dLighting({THREE, scene, root: null, ambient, sun, look: hd2dLook('hm16', 'field_hm16_01')});
  const way = () => fill.position.clone().sub(fill.target.position).toArray(), before = way();
  sun.target.position.set(5, 0, 70); scene.updateMatrixWorld();
  assert.deepEqual(way(), before); assert.equal(fill.target.parent, scene); assert.equal(fill.target.matrixWorld.elements[12], 40);
});

test('a trip left while its things load puts nothing on the stage', () => {
  assert.match(source('worldMap/worldZoneScene.js'), /await standing\.ready; signal\?\.throwIfAborted\(\); \} catch \(error\) \{ map\.dispose\(\); throw error; \}/);
});
