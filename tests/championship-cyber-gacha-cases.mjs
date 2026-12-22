import assert from 'node:assert/strict';
import test from 'node:test';
import {existsSync, readFileSync} from 'node:fs';
import {createChampionshipStandaloneApp} from '../src/championship/app/championshipStandaloneApp.js';
import {CHAMPIONSHIP_MODERN_SAVE_KEY, createChampionshipModernSave} from '../src/championship/app/championshipStandaloneSave.js';
import {createFullQaSaveText} from '../scripts/lib/championshipFullQaSave.mjs';
import {GACHA_CHIPS, GACHA_METALS, GACHA_GOODS, GACHA_PITY_MAX, GACHA_WELCOME_TICKETS, normalizeCyberGacha, grantGachaWelcome,
  pullCyberGacha, claimGachaPity, autoFillSynthesizer, synthesizeGachaMetal, settleGachaBattleWin, spendGachaItem,
  takeArmedHuntChips, claimGachaReward, applyGachaBoost} from '../src/championship/gacha/cyberGacha.js';
import {getShopRecord} from '../src/championship/shop/shopCatalog.js';
import {setLocale} from '../src/championship/text/locale.js';
import {CYBER_GACHA_ART} from '../src/championship/app/cyberGachaView.js';
import {GACHA_BITS_BAGS, GACHA_BITS_MACHINE_RATES, GACHA_PERSONALITY_COUNT, GACHA_PERSONALITY_CHOICES, gachaChipEffectLines,
  gachaChipTiming, disarmGachaItem} from '../src/championship/gacha/cyberGacha.js';
import {enhanceSummary} from '../src/championship/app/cyberGachaView.js';
import {GACHA_SUPPLY_PACKS, GACHA_TICKET_PACK, GACHA_BITS_MACHINE_TIERS, GACHA_PREMIUM_JACKPOT_SHARE, getGachaChip,
  gachaMetalEffectLines} from '../src/championship/gacha/cyberGacha.js';

// Cyber Gachapon, OWNER_APPROVED_ADAPTATION 2026-10-29: the Shop's third tab.

const read = path => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), 'utf8'));
const seq = values => { let i = 0; return () => values[i++ % values.length]; };

test('eighteen plugin rows come back as stackable chips (+ two radars); metals and goods carry real art', () => {
  // HUNT_INSTINCT_RARITY_20261110: the 龍族 / 星靈族 radar rows (74, 78) return as the elite and ancestral radars.
  assert.equal(GACHA_CHIPS.length, 20);
  assert.deepEqual(GACHA_CHIPS.map(c => c.shopRecordIndex).sort((a, b) => a - b), [...Array.from({length: 18}, (_, i) => 53 + i), 74, 78]);
  for (const chip of GACHA_CHIPS) assert.equal(getShopRecord(chip.shopRecordIndex).category, 'PLUGINS');
  assert.equal(GACHA_METALS.length, 12);
  for (const entry of [...GACHA_METALS, ...GACHA_GOODS]) {
    assert.match(entry.art, /\.webp$/);
    assert.ok(existsSync(new URL(`../${entry.art}`, import.meta.url)), entry.art);
  }
  for (const goods of GACHA_GOODS) assert.equal(getShopRecord(goods.shopRecordIndex).maxOwned, 99, goods.id);
  const art = [CYBER_GACHA_ART.machine, CYBER_GACHA_ART.crank, CYBER_GACHA_ART.ticket, CYBER_GACHA_ART.furnace,
    ...Object.values(CYBER_GACHA_ART.capsule).flatMap(c => [c.top, c.bottom])];
  for (const path of art) assert.ok(existsSync(new URL(`../${path}`, import.meta.url)), path);
});

test('the welcome grant is ten tickets once; the normalizer refuses unknown keys and ids', () => {
  const first = grantGachaWelcome(null);
  assert.equal(first.granted, GACHA_WELCOME_TICKETS);
  assert.equal(grantGachaWelcome(first.state).granted, 0);
  assert.throws(() => normalizeCyberGacha({version: 1, catalogKind: 'x'}), /UNKNOWN_CYBER_GACHA_KEY/);
  assert.throws(() => normalizeCyberGacha({version: 1, chips: {'chip:nope': 1}}), /UNKNOWN_GACHA_ITEM/);
  assert.throws(() => normalizeCyberGacha({version: 1, bloodlines: {'a': 'gold'}}), /INVALID_BLOODLINE/);
});

test('tickets are spent before diamonds and a ten-pull always holds an SR+ metal or an Ω chip', () => {
  const state = grantGachaWelcome(null).state;
  // All-R rolls: the tenth prize is replaced by the guarantee.
  const ten = pullCyberGacha(state, {machine: 'PREMIUM', count: 10, diamonds: 20000, random: seq([0.01])});
  assert.equal(ten.ok, true);
  assert.deepEqual(ten.charge, {tickets: 10, diamonds: 0, bits: 0});
  assert.equal(ten.state.tickets, 0);
  assert.equal(ten.prizes[9].guaranteed, true);
  assert.ok(ten.prizes[9].kind === 'METAL' || ten.prizes[9].id.includes('omega'));
  assert.equal(ten.state.pity, 10);
  const paid = pullCyberGacha(ten.state, {machine: 'PREMIUM', count: 1, diamonds: 300, random: Math.random});
  assert.deepEqual(paid.charge, {tickets: 0, diamonds: 300, bits: 0});
  assert.equal(pullCyberGacha(ten.state, {machine: 'PREMIUM', count: 10, diamonds: 2699, random: Math.random}).reason, 'INSUFFICIENT_FUNDS');
  assert.equal(pullCyberGacha(ten.state, {machine: 'PREMIUM', count: 1, diamonds: null, random: Math.random}).reason, 'NO_TICKETS');
});

test('the Bits machine charges 50,000 / 450,000 and pays shop goods', () => {
  const state = grantGachaWelcome(null).state;
  assert.equal(pullCyberGacha(state, {machine: 'BITS', count: 10, bits: 449_999, random: Math.random}).reason, 'INSUFFICIENT_FUNDS');
  const pull = pullCyberGacha(state, {machine: 'BITS', count: 10, bits: 450_000, random: seq([0.2])});
  assert.equal(pull.charge.bits, 450_000);
  assert.ok(pull.prizes.every(p => p.kind === 'GOODS' && Number.isSafeInteger(p.shopRecordIndex) && p.quantity > 0));
});

test('pity fills to 50 and opens one SSR/UR metal of the player\'s choice', () => {
  let state = grantGachaWelcome(null).state;
  assert.equal(claimGachaPity(state, 'metal:emma').reason, 'PITY_NOT_READY');
  state = normalizeCyberGacha({...state, pity: GACHA_PITY_MAX});
  assert.equal(claimGachaPity(state, 'metal:emma-shard').reason, 'NOT_SELECTABLE');
  const claim = claimGachaPity(state, 'metal:chrono-alloy');
  assert.equal(claim.ok, true);
  assert.equal(claim.state.pity, 0);
  assert.equal(claim.state.metals['metal:chrono-alloy'], 1);
});

test('the one-tap fill keeps one of each chip and never takes locked chips', () => {
  const state = normalizeCyberGacha({version: 1, chips: {'chip:hp': 4, 'chip:attack': 2, 'chip:speed': 1, 'chip:personality': 9, 'chip:core-omega': 9, 'chip:gravity': 2}});
  const fill = autoFillSynthesizer(state);
  assert.equal(fill.length, 5);
  assert.ok(!fill.includes('chip:speed') && !fill.includes('chip:personality') && !fill.includes('chip:core-omega'));
  assert.equal(fill.filter(id => id === 'chip:hp').length, 3);
  const smelt = synthesizeGachaMetal(state, fill, {random: seq([0.99, 0.1])});
  assert.equal(smelt.ok, true);
  assert.equal(smelt.prize.kind, 'METAL');
  assert.equal(smelt.state.chips['chip:hp'], 1);
  assert.equal(Object.values(smelt.state.metals).reduce((a, b) => a + b, 0), 1);
  assert.deepEqual(autoFillSynthesizer(normalizeCyberGacha({version: 1, chips: {'chip:hp': 2}})), []);
});

test('beacons multiply one win; hunt cartridges arm once; once-only rewards', () => {
  let state = normalizeCyberGacha({version: 1, chips: {'chip:bounty-gamma': 1, 'chip:chrono': 1}});
  state = spendGachaItem(state, 'chip:bounty-gamma').state;
  assert.equal(state.armed.bounty, 'chip:bounty-gamma');
  const win = settleGachaBattleWin(state, {bits: 1000, random: seq([0])});
  assert.equal(win.bonusBits, 2000);
  assert.equal(win.tickets, 1 + 3);
  assert.equal(win.state.armed.bounty, undefined);
  state = spendGachaItem(win.state, 'chip:chrono').state;
  const hunt = takeArmedHuntChips(state);
  assert.deepEqual(hunt.chips, ['chip:chrono']);
  assert.equal(hunt.state.armed.hunt, undefined);
  const story = claimGachaReward(hunt.state, 'story:chapter-1', 4);
  assert.equal(story.granted, 4);
  assert.equal(claimGachaReward(story.state, 'story:chapter-1', 4).granted, 0);
});

test('boosts write bounded persistent words and refill HP/TP', () => {
  const profile = {fields: {'058': 900, '050': 10, '05c': 80, '054': 0, '060': 995, '064': 50, '068': 50, '06c': 50, '020': 95, '010': 98, '018': 8}};
  const next = applyGachaBoost(profile, {all: 12, hp: 120, bond: 20, capacity: 2, personality: 1});
  assert.equal(next.fields['060'], 999);
  assert.equal(next.fields['058'], 1020);
  assert.equal(next.fields['050'], 1020);
  assert.equal(next.fields['020'], 100);
  assert.equal(next.fields['010'], 99);
  assert.equal(next.fields['018'], 0);
  assert.equal(profile.fields['060'], 995, 'input is not mutated');
});

function harness(random) {
  const data = new Map(), storage = {getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value), removeItem: key => data.delete(key)};
  const cages = read('docs/contracts/championship/raising-home-presentation.v1.json').cages;
  const make = (policy = null) => createChampionshipStandaloneApp({storage, locks: null, cages, playtestPolicy: policy,
    catalog: read('src/data/championship/catalogs/creature-species.r1.json'), gachaRandom: random,
    rngClock: () => ({hour: 13, minute: 20, second: 50}), now: () => '2026-10-29T00:00:00.000Z'});
  return {data, cages, make, storage};
}

test('the app saves each pull, metal use and bloodline before showing it, and reloads them', async () => {
  const {data, cages, make} = harness(seq([0.01, 0.3, 0.6, 0.9]));
  const first = make();
  await first.newGame();
  first.save();
  const text = createFullQaSaveText(JSON.parse(data.get(CHAMPIONSHIP_MODERN_SAVE_KEY)), {cageIds: cages.map(e => e.cageId)});
  await first.dispose();
  data.set(CHAMPIONSHIP_MODERN_SAVE_KEY, text);
  const app = make();
  await app.continueGame();
  try {
    assert.equal(app.getCyberGachaFrame().tickets, GACHA_WELCOME_TICKETS, 'an existing save gets the welcome tickets once');
    app.openShop();
    const pull = app.gachaPull('PREMIUM', 10);
    assert.equal(pull.ok, true, pull.reason);
    assert.equal(pull.prizes.length, 10);
    let saved = JSON.parse(data.get(CHAMPIONSHIP_MODERN_SAVE_KEY));
    assert.equal(saved.progression.cyberGacha.tickets, 0);
    assert.equal(saved.progression.cyberGacha.welcome, true);
    assert.equal(saved.progression.cyberGacha.pity, 10);
    assert.equal(app.gachaPull('PREMIUM', 1).reason, 'NO_TICKETS', 'no playtest diamonds in this harness');

    const metal = app.getCyberGachaFrame().metals.find(m => m.owned > 0 && ['SSR', 'UR'].includes(m.rarity))
      ?? (() => { throw new Error('the guarantee should leave an SSR+ metal with these rolls'); })();
    const partner = app.getCyberGachaFrame().partners[0];
    const used = app.gachaUseItem(metal.id, partner.instanceId, {mode: 'ENHANCE'});
    assert.equal(used.ok, true, used.reason);
    // METALS_EVOLUTION_ONLY_20261213: a metal raises no stat; a whole one feeds every evolution counter.
    assert.deepEqual(used.after, used.before);
    if (!metal.id.endsWith('-shard')) assert.deepEqual([...new Set(Object.values(used.counters))], [30]);
    assert.equal(app.getPartnerBloodline(partner.instanceId).family, metal.family);
    saved = JSON.parse(data.get(CHAMPIONSHIP_MODERN_SAVE_KEY));
    assert.equal(saved.progression.cyberGacha.bloodlines[partner.instanceId], metal.family);
    assert.doesNotThrow(() => createChampionshipModernSave({...saved, raisingHomeSerialized: saved.raisingHome}));
  } finally { await app.dispose(); }

  const again = make();
  await again.continueGame();
  try {
    const frame = again.getCyberGachaFrame();
    assert.equal(frame.tickets, 0, 'the welcome grant is not repeated after it was saved');
    assert.ok(frame.partners.some(p => p.bloodline));
  } finally { await again.dispose(); }
});

// ---- Second pass (Owner 2026-10-29): no system emoji, one-tap physics machine,
// ten cards for ten pulls, warm filtered sounds, arcade armour keys. ----
const EMOJI = /\p{Extended_Pictographic}/u;
const source = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('the gacha has no system emoji: views, icons, styles, item names, drops and every locale', async () => {
  for (const path of ['src/championship/app/cyberGachaView.js', 'src/championship/app/cyberGachaIcons.js',
    'src/championship/app/cyberGachaPhysics.js', 'src/championship/app/cyberGacha.css', 'src/championship/gacha/cyberGacha.js']) {
    const hits = source(path).split('\n').filter(line => EMOJI.test(line));
    assert.deepEqual(hits, [], path);
  }
  for (const entry of [...GACHA_CHIPS, ...GACHA_METALS, ...GACHA_GOODS]) assert.doesNotMatch(entry.name, EMOJI, entry.id);
  // The shop tab, the toolbar badge, the story reward and the battle / Data Arena drop lines.
  for (const [path, pattern] of [['src/championship/app/vs4Screens.js', /轉蛋|gacha/i], ['src/championship/app/main.js', /gacha|轉蛋/i],
    ['src/championship/app/vs5Screens.js', /gacha|轉蛋|賞金信標/i], ['src/championship/app/dataArenaScreen.js', /gacha/i]]) {
    const hits = source(path).split('\n').filter(line => pattern.test(line) && EMOJI.test(line));
    assert.deepEqual(hits, [], path);
  }
  for (const locale of ['en', 'ja', 'th', 'vi']) {
    const TEXT = (await import(`../src/championship/text/uiText.${locale}.js`))[`TEXT_${locale.toUpperCase()}`];
    const keys = ['轉蛋', '轉蛋機', '合成爐', '晶片背包', '王牌超頻＆進化金屬', '位元幣日常補給', '自動填入低階晶片', '開始熔煉合成',
      '十連狂轉結果', '確定收下', '再轉十次', '再抽一次', '數碼轉蛋券 ×{n}', '賞金信標加成 +{bits} 位元幣', '轉蛋券 +{n}', '保底',
      ...GACHA_CHIPS.map(chip => chip.name)];
    for (const key of keys) {
      assert.equal(typeof TEXT[key], 'string', `${locale}: ${key}`);
      assert.doesNotMatch(TEXT[key], EMOJI, `${locale}: ${key}`);
    }
    for (const key of Object.keys(TEXT)) if (/轉蛋|熔煉|晶片|把手/.test(key)) assert.doesNotMatch(key, EMOJI, `${locale} key ${key}`);
  }
});

test('a ten-pull deals ten cards in pull order, duplicates included', async () => {
  const {gachaRevealCards} = await import('../src/championship/app/cyberGachaView.js');
  const state = normalizeCyberGacha({version: 1, tickets: 10});
  const result = pullCyberGacha(state, {machine: 'PREMIUM', count: 10, random: seq([0.5, 0.01, 0.5, 0.01, 0.5, 0.01, 0.5, 0.01])});
  assert.equal(result.ok, true);
  assert.equal(result.prizes.length, 10);
  const cards = gachaRevealCards(result);
  assert.equal(cards.length, 10, 'never merged into fewer cards');
  assert.deepEqual(cards.map(card => card.index), [...Array(10).keys()]);
  assert.deepEqual(cards.map(card => card.id), result.prizes.map(prize => prize.id));
  const repeated = gachaRevealCards({prizes: Array.from({length: 10}, () => ({kind: 'METAL', id: 'metal:beta-shard', rarity: 'R', quantity: 1}))});
  assert.equal(repeated.length, 10, 'ten of the same metal are still ten cards');
  assert.equal(gachaRevealCards(null).length, 0);
});

test('the dome physics keeps sixteen capsules inside the glass, tumbles them and settles them again', async () => {
  const {GACHA_DOME, GACHA_CAPSULE_RADIUS: r, settleCapsules, simulateTumble, crankTurn} = await import('../src/championship/app/cyberGachaPhysics.js');
  const random = seq([0.13, 0.71, 0.42, 0.97, 0.05, 0.58, 0.33, 0.86, 0.21, 0.64]);
  const inside = ball => Math.hypot(ball.x - GACHA_DOME.cx, ball.y - GACHA_DOME.cy) <= GACHA_DOME.r - r + 1e-3
    && ball.y <= GACHA_DOME.floor - r + 1e-3 && ball.y >= GACHA_DOME.cap + r - 1e-3;
  const pile = settleCapsules(16, {random});
  assert.equal(pile.length, 16);
  assert.ok(pile.every(inside), 'the resting pile sits inside the dome');
  for (let i = 0; i < 16; i += 1) for (let j = i + 1; j < 16; j += 1) {
    assert.ok(Math.hypot(pile[i].x - pile[j].x, pile[i].y - pile[j].y) > 2 * r - 0.02, 'capsules do not sink into each other');
  }
  const tumble = simulateTumble(pile, {random});
  assert.equal(tumble.frames.length, Math.round(1.3 * 60) + 1, 'one frame per 1/60 s for 1.3 s');
  assert.ok(tumble.sinkIndex >= 0, 'one capsule sinks through the chute');
  for (const frame of tumble.frames) for (const [index, ball] of frame.entries()) if (ball.o > 0 && index !== tumble.sinkIndex) assert.ok(inside(ball));
  const highest = Math.min(...tumble.frames.flat().map(ball => ball.y));
  assert.ok(highest < Math.min(...pile.map(ball => ball.y)) - 0.05, 'the air jet throws the pile up into the dome');
  assert.ok(tumble.final.every(inside), 'and it settles back inside');
  const turn = crankTurn({degrees: 720, ms: 650});
  assert.equal(turn.frames.at(-1), 720);
  assert.equal(turn.ticks.length, 16, 'a ratchet click for every 45°');
  assert.deepEqual([...turn.ticks].sort((a, b) => a - b), turn.ticks);
});

test('every gacha sound is filtered: no raw square or saw, ratchet clicks land on the crank', async () => {
  const {ArcadeSound, ARCADE_CUES} = await import('../src/championship/app/ui/arcadeFx.js');
  const made = [];
  const param = () => ({value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}});
  const node = kind => {
    const entry = {kind, type: '', targets: [], frequency: param(), gain: param(), Q: param(),
      connect(target) { entry.targets.push(target); return target; }, start() {}, stop() {}};
    made.push(entry);
    return entry;
  };
  const context = {state: 'running', currentTime: 0, sampleRate: 8000, createOscillator: () => node('osc'), createGain: () => node('gain'),
    createBiquadFilter: () => node('filter'), createBufferSource: () => node('noise'),
    createBuffer: (channels, length) => { const data = new Float32Array(length); return {getChannelData: () => data}; }};
  const sound = new ArcadeSound(() => ({context, destination: {}}));
  const cues = ['gachaRatchet', 'gachaTumble', 'gachaDrop', 'gachaRattle', 'gachaCrack', 'gachaReveal', 'gachaCard', 'gachaSmelt', 'gachaSlot', 'gachaUse'];
  for (const cue of cues) {
    assert.equal(typeof ARCADE_CUES[cue], 'function', cue);
    made.length = 0;
    assert.equal(sound.play(cue, cue === 'gachaReveal' || cue === 'gachaCard' ? 'UR' : undefined), true, cue);
    const voices = made.filter(entry => entry.kind === 'osc' || entry.kind === 'noise');
    assert.ok(voices.length > 0, cue);
    for (const voice of voices) {
      assert.equal(voice.targets[0]?.kind, 'filter', `${cue}: every voice runs through a filter`);
      if (voice.kind === 'osc') assert.ok(['sine', 'triangle'].includes(voice.type), `${cue}: ${voice.type}`);
    }
  }
  const fx = source('src/championship/app/ui/arcadeFx.js');
  assert.match(fx, /case "gacha-crank": for \(const ms of event\.detail\?\.ticks/);
  assert.match(fx, /\[523\.25, 659\.25, 783\.99, 987\.77, 1046\.5\]/, 'the reveal is the C major-seventh arpeggio');
});

test('arcade armour keys, a whole tab badge and plates that read on any skin', () => {
  const css = source('src/championship/app/cyberGacha.css');
  assert.match(css, /\.cm-gacha-key \{[^}]*border: 3px solid var\(--g-ink\)[^}]*box-shadow: inset 0 3px 0 var\(--gk-hl\), 0 5px 0 var\(--g-ink\)/s);
  assert.match(css, /\.cm-gacha-key:active:not\(:disabled\) \{ transform: translateY\(3px\)/);
  assert.match(css, /transition: transform 40ms ease-out/);
  assert.match(css, /\.cm-gacha-key \{[^}]*white-space: nowrap/s, 'key labels never wrap into an orphan glyph');
  assert.match(css, /\.cm-vs2-shop__tab\[data-gacha-tickets\] \{ overflow: visible/);
  assert.match(css, /\.cm-vs2-shop__tabs\[data-gacha\] \{ padding-top: 10px; overflow: visible/);
  assert.match(css, /\.cm-gacha__plate \{[^}]*background: var\(--g-slate\); color: var\(--g-soft\)/s);
  // THEME_TONES_20261208: the centre's plates follow the Settings tone; the reveal keeps its night plates.
  assert.match(css, /\.cm-gacha \{[^}]*--g-slate: var\(--ax-paper\)[^}]*--g-text: var\(--ax-ink\)/s);
  assert.match(css, /\.cm-gacha__reveal \{ --g-slate: #1e2235;[^}]*--g-text: #f2f8ff;[^}]*--g-soft: #dbeeff; \}/);
  assert.match(css, /\.cm-gacha__reveal \{[^}]*background: radial-gradient\(circle at 50% 35%, #1e2942 0%, #0b0e17 100%\)/s);
  assert.match(css, /padding-bottom: 88px/, 'lists scroll clear of the footer');
  const view = source('src/championship/app/cyberGachaView.js');
  assert.doesNotMatch(view, /requestAnimationFrame\(|getContext\(|new Application/, 'DOM and Web Animations only');
  assert.match(view, /duration: 420, delay, easing: "cubic-bezier\(\.34,1\.56,\.64,1\)"/);
  assert.match(view, /const delay = 55 \* index;/);
  assert.doesNotMatch(view, /crank-stage|順時針轉一整圈/, 'the drag-the-handle stage is gone: one tap turns the crank');
});

// ---- Third pass (Owner 2026-11-02): every effect spelled out from its own
// numbers, cartridges and beacons loaded before play and taken back out, coin
// prizes, the reshape chip's own pick, the Ω beacon's shard and the rare lure's
// partner. ----

test('every chip spells out its effect from its own numbers, in every locale', async () => {
  const lines = id => gachaChipEffectLines(GACHA_CHIPS.find(chip => chip.id === id));
  for (const chip of GACHA_CHIPS) assert.ok(gachaChipEffectLines(chip).length > 0, chip.id);
  assert.deepEqual(lines('chip:attack').map(line => [line.text, line.params?.n]),
    [['攻擊 +{n}', 18], ['所屬種族的進化經驗 +{n}', 15], ['HP／TP 回滿', undefined], ['跨過進化門檻時，當場開始進化', undefined]]);
  assert.deepEqual(lines('chip:core-beta')[0], {text: '攻擊・防禦・智力・速度 +{n}', params: {n: 25}});
  assert.ok(lines('chip:core-beta').some(line => line.text === '最大 TP +{n}' && line.params.n === 50));
  assert.ok(lines('chip:core-beta').some(line => line.text === '照顧失誤 -{n}' && line.params.n === 1));
  assert.ok(lines('chip:core-omega').some(line => line.text === '照顧失誤歸零'));
  assert.deepEqual(lines('chip:chrono'), [{text: '狩獵限時 +{n} 秒', params: {n: 120}}]);
  assert.deepEqual(lines('chip:gravity'), [{text: '野生拍檔移動速度 -{n}%', params: {n: 50}}]);
  assert.deepEqual(lines('chip:bounty-omega').map(line => [line.text, line.params.n]),
    [['位元幣獎金 ×{n}', 5], ['轉蛋券 +{n}', 5], ['參戰拍檔的戰鬥與勝場各 +{n} 場', 5], ['隨機金屬碎片 ×{n}', 1]]);
  const keys = new Set([...GACHA_CHIPS.flatMap(chip => [...gachaChipEffectLines(chip).map(line => line.text), gachaChipTiming(chip)]),
    ...GACHA_BITS_BAGS.map(bag => bag.name), '補給已滿的部分換成 {bits} 位元幣', '已取回',
    '性格：{name}', '選擇新的性格', '請先選擇新的性格。', '拍檔已經是這個性格了。', '這個晶片沒有裝填。', '最大 HP', '最大 TP',
    '轉蛋卡匣', '誘餌引來：{name}', '賞金信標', '下一場勝利生效', '賞金信標掉落：{item}',
    ...GACHA_SUPPLY_PACKS.map(pack => pack.name), GACHA_TICKET_PACK.name,
    ...GACHA_METALS.flatMap(metal => gachaMetalEffectLines(metal).map(line => line.text)),
    '補給箱 45%・位元幣袋／基礎晶片／卡匣／信標 α 35%・暴富金箱／性格／記憶體晶片／基礎碎片 16%・轉蛋券／時之礦石碎片／核心 β／拓印卷 4%（各 1%）',
    '機率 R 60%・SR 28%・SSR 10%・UR 2%｜十連必出 SR 以上進化金屬或 Ω 晶片｜拓印卷 2.57%・全息拓印卷 0.92%',
    '拓印卷', '全息拓印卷', '{scroll}：{skill}', '拓印', '刻印', '確認刻印・失去 {skill}', '學會 {skill}', '已拓印 {skill}',
    '前往狩獵場', '前往對戰大廳', '已裝填（下一場自動生效）', '進化候選路線', '投入金屬催化', '碎片升階熔煉', '量子必中鋼索：一擊捕獲！']);
  for (const locale of ['en', 'ja', 'th', 'vi']) {
    const TEXT = (await import(`../src/championship/text/uiText.${locale}.js`))[`TEXT_${locale.toUpperCase()}`];
    for (const key of keys) {
      assert.equal(typeof TEXT[key], 'string', `${locale}: ${key}`);
      assert.doesNotMatch(TEXT[key], EMOJI, `${locale}: ${key}`);
      for (const param of key.match(/\{\w+\}/g) ?? []) assert.ok(TEXT[key].includes(param), `${locale}: ${key} keeps ${param}`);
    }
  }
});

test('the Bits machine follows the Owner sheet: supplies 45%, coins/basic chips 35%, chest/rare chips/shards 16%, top 4%', () => {
  const rate = slot => GACHA_BITS_MACHINE_RATES.find(([id]) => id === slot)?.[1] ?? 0;
  assert.ok(Math.abs(GACHA_BITS_MACHINE_RATES.reduce((sum, [, weight]) => sum + weight, 0) - 1) < 1e-9);
  assert.deepEqual(GACHA_BITS_MACHINE_TIERS.map(([weight]) => weight), [0.45, 0.35, 0.16, 0.04]);
  assert.equal(rate('bits:vault'), 0, 'the vault is a premium jackpot now');
  // Owner 2026-12-20 (FOUNDER_ECONOMY_20261220): one third of the old amounts.
  assert.deepEqual(GACHA_BITS_BAGS.map(bag => [bag.id, bag.name, bag.bits]), [['bits:pouch', '位元幣小錢袋', 10_000], ['bits:purse', '位元幣中錢袋', 20_000],
    ['bits:chest', '位元幣暴富金箱', 50_000], ['bits:vault', '皇家位元幣金庫', 150_000]]);
  assert.equal((rate('metal:beta-shard') + rate('metal:emma-shard')).toFixed(3), '0.064');
  const state = normalizeCyberGacha({version: 1});
  const pull = (...rolls) => pullCyberGacha(state, {machine: 'BITS', count: 1, bits: 50_000, random: seq(rolls)});
  assert.deepEqual(pull(0.01).prizes[0], {kind: 'GOODS', id: 'pack:feed', rarity: 'R', quantity: 10, shopRecordIndex: 0});
  assert.deepEqual(pull(0.1).prizes[0], {kind: 'GOODS', id: 'pack:protein', rarity: 'R', quantity: 3, shopRecordIndex: 1});
  assert.deepEqual(pull(0.2).prizes[0], {kind: 'GOODS', id: 'pack:wound', rarity: 'R', quantity: 5, shopRecordIndex: 2});
  assert.deepEqual(pull(0.3).prizes[0], {kind: 'GOODS', id: 'pack:medicine', rarity: 'R', quantity: 3, shopRecordIndex: 3});
  assert.deepEqual([0, 0.5, 0.99].map(pick => pull(0.4, pick).prizes[0].shopRecordIndex), [42, 34, 46], 'the hunt box: bomb, meat bait or mine, x3');
  assert.deepEqual(pull(0.47).prizes[0], {kind: 'BITS', id: 'bits:pouch', rarity: 'R', quantity: 1, bits: 10_000});
  assert.equal(pull(0.55).prizes[0].bits, 20_000);
  assert.equal(getGachaChip(pull(0.62, 0).prizes[0].id).kind, 'GROWTH');
  assert.equal(getGachaChip(pull(0.7, 0).prizes[0].id).kind, 'HUNT');
  assert.equal(pull(0.77).prizes[0].id, 'chip:bounty-alpha');
  assert.equal(pull(0.81).prizes[0].bits, 50_000);
  assert.equal(pull(0.85).prizes[0].id, 'chip:personality');
  assert.equal(pull(0.88).prizes[0].id, 'chip:memory');
  assert.equal(pull(0.91).prizes[0].id, 'metal:beta-shard');
  assert.equal(pull(0.95).prizes[0].id, 'metal:emma-shard');
  const ticket = pull(0.965);
  assert.equal(ticket.prizes[0].kind, 'TICKETS');
  assert.equal(ticket.state.tickets, 1, 'the ticket prize lands in the save');
  assert.equal(pull(0.975).prizes[0].id, 'metal:chrono-ore-shard');
  assert.equal(pull(0.985).prizes[0].id, 'chip:core-beta');
  // SKILL_IMPRINT_SCROLL 2026-11-17: the standard blank scroll is the top tier's fourth slot (1%).
  assert.deepEqual(pull(0.995).prizes[0], {kind: 'SCROLL', id: 'scroll:blank:SR', rarity: 'SR', quantity: 1});
});

test('the premium jackpot: coin chest at SR, vault or a ticket pack at SSR, a ticket pack at UR', () => {
  const state = normalizeCyberGacha({version: 1, tickets: 10});
  const pull = (...rolls) => pullCyberGacha(state, {machine: 'PREMIUM', count: 1, random: seq(rolls)});
  // rarity roll, then the category roll: 0.8 sits above the chip/metal share and below automation.
  assert.deepEqual(pull(0.7, 0.8).prizes[0], {kind: 'BITS', id: 'bits:chest', rarity: 'SR', quantity: 1, bits: 50_000});
  assert.deepEqual(pull(0.9, 0.8, 0.1).prizes[0], {kind: 'BITS', id: 'bits:vault', rarity: 'SSR', quantity: 1, bits: 150_000});
  const pack = pull(0.9, 0.8, 0.9, 0);
  assert.deepEqual([pack.prizes[0].id, pack.prizes[0].quantity, pack.state.tickets], ['ticket:pack', 2, 9 + 2]);
  assert.deepEqual([pull(0.99, 0.8, 0.99).prizes[0].id, pull(0.99, 0.8, 0.99).prizes[0].quantity], ['ticket:pack', 5]);
  assert.equal(pull(0.1, 0.99).prizes[0].kind, 'CHIP', 'R has no jackpot and no supplies');
  assert.equal(GACHA_PREMIUM_JACKPOT_SHARE, 0.1);
});

test('an R chip from the premium machine comes alone: no prize brings a bonus supply (Owner 2026-12-19)', () => {
  const ten = pullCyberGacha(normalizeCyberGacha({version: 1, tickets: 10}), {machine: 'PREMIUM', count: 10, random: seq([0.55])});
  const chips = ten.prizes.slice(0, 9);
  assert.ok(chips.every(prize => prize.kind === 'CHIP' && prize.rarity === 'R'));
  assert.equal(ten.prizes[9].guaranteed, true);
  assert.ok(ten.prizes.every(prize => !('bonus' in prize)));
  assert.ok(GACHA_BITS_BAGS.every(bag => !('bonus' in bag)));
});

test('the reshape chip writes the picked personality; loaded cartridges and beacons come back out', () => {
  const profile = {fields: {'058': 100, '050': 10, '05c': 40, '054': 0, '060': 50, '064': 50, '068': 50, '06c': 50, '020': 50, '010': 20, '018': 3}};
  assert.deepEqual([GACHA_PERSONALITY_COUNT, GACHA_PERSONALITY_CHOICES], [9, 8], 'the ninth (？？？) has no battle table and is never offered');
  assert.equal(applyGachaBoost(profile, {personality: 1, personalityIndex: 7}).fields['018'], 7);
  assert.equal(applyGachaBoost(profile, {personality: 1, personalityIndex: 8}).fields['018'], 7, 'a pick never lands on ？？？');
  assert.equal(applyGachaBoost(profile, {personality: 1}).fields['018'], 4, 'without a pick it still steps to the next one');
  let state = normalizeCyberGacha({version: 1, chips: {'chip:gravity': 1, 'chip:bounty-beta': 2}});
  state = spendGachaItem(spendGachaItem(state, 'chip:gravity').state, 'chip:bounty-beta').state;
  assert.deepEqual([state.chips['chip:gravity'], state.armed.hunt, state.armed.bounty], [undefined, ['chip:gravity'], 'chip:bounty-beta']);
  const hunt = disarmGachaItem(state, 'chip:gravity');
  assert.equal(hunt.ok, true);
  assert.deepEqual([hunt.state.chips['chip:gravity'], hunt.state.armed.hunt], [1, undefined]);
  const bounty = disarmGachaItem(hunt.state, 'chip:bounty-beta');
  assert.deepEqual([bounty.state.chips['chip:bounty-beta'], bounty.state.armed.bounty], [2, undefined]);
  assert.equal(disarmGachaItem(bounty.state, 'chip:bounty-beta').reason, 'NOT_ARMED');
  assert.equal(disarmGachaItem(bounty.state, 'chip:hp').reason, 'NOT_ARMED');
});

test('the Ω beacon also drops one random metal shard into the bag', () => {
  const state = spendGachaItem(normalizeCyberGacha({version: 1, chips: {'chip:bounty-omega': 1}}), 'chip:bounty-omega').state;
  const win = settleGachaBattleWin(state, {bits: 1000, random: seq([0, 0.5])});
  assert.equal(win.bonusBits, 4000);
  assert.equal(win.tickets, 1 + 5);
  assert.deepEqual(win.metals, ['metal:chrono-metal-shard']);
  assert.equal(win.state.metals['metal:chrono-metal-shard'], 1);
  assert.deepEqual(settleGachaBattleWin(normalizeCyberGacha({version: 1}), {bits: 1000, random: seq([0])}).metals, []);
});

test('a won password or link battle leaves an armed beacon for a real match', async () => {
  const state = spendGachaItem(normalizeCyberGacha({version: 1, chips: {'chip:bounty-omega': 1}}), 'chip:bounty-omega').state;
  const win = settleGachaBattleWin(state, {bits: 0, random: seq([0]), spendBeacon: false});
  assert.deepEqual([win.state.armed.bounty, win.beacon, win.tickets, win.metals, win.battles], ['chip:bounty-omega', null, 1, [], 0]);
  const {readFileSync} = await import('node:fs');
  assert.match(readFileSync(new URL('../src/championship/app/championshipStandaloneApp.js', import.meta.url), 'utf8'), /settleGachaBattleWin\(gachaState\(\),\{bits:purse,random:gachaRandom,spendBeacon:Boolean\(syncKind\)/);
});

test('the rare lure calls the field rarest candidate into a prepared entry, after the untouched native actors', async () => {
  const {prepareNativeHuntEntry, appendNativeRareLureActor} = await import('../src/championship/hunt/capture/nativeHuntEntryTransaction.js');
  const {resolveNativeHuntPoolSources} = await import('../src/championship/hunt/capture/nativeHuntSources.js');
  const app = harness(Math.random).make();
  await app.newGame();
  try {
    app.openGate(); app.selectGate(app.getGates().find(gate => gate.biomeId === 'Grass').gateId); app.confirmGate();
    const entry = prepareNativeHuntEntry({biomeId: app.getConfirmedGate().biomeId, clock: app.getCalendar(),
      rngSnapshot: app.getGameplayRngState(), persistentState: app.getHuntPersistentState()});
    const before = structuredClone(entry.encounter.actors);
    const lured = appendNativeRareLureActor(entry);
    assert.equal(lured.encounter.actors.length, before.length + 1);
    assert.deepEqual(lured.encounter.actors.slice(0, -1), before, 'the native actors are untouched');
    const added = lured.encounter.actors.at(-1);
    assert.equal(added.speciesIndex, lured.rareLure.speciesIndex);
    assert.equal(added.individual.fields['000'], added.speciesIndex);
    assert.equal(added.individual.fields['004'], before.length);
    // The lure reads the table the entry itself drew from, never a second lookup.
    const {candidateInput} = resolveNativeHuntPoolSources({...entry.scene, modifiers: entry.persistentState.modifiers});
    assert.deepEqual(entry.candidates, candidateInput.entries);
    const rows = entry.candidates.filter(row => row.weight > 0);
    assert.equal(rows.find(row => row.speciesIndex === added.speciesIndex).weight, Math.min(...rows.map(row => row.weight)));
    assert.equal(appendNativeRareLureActor({...entry, candidates: []}).encounter, entry.encounter, 'no table, no extra partner');
  } finally { await app.dispose(); }
});

async function qaApp(chips, random = Math.random, extra = {}, edit = null) {
  const {data, cages, make, storage} = harness(random);
  const first = make();
  await first.newGame();
  first.save();
  const save = JSON.parse(createFullQaSaveText(JSON.parse(data.get(CHAMPIONSHIP_MODERN_SAVE_KEY)), {cageIds: cages.map(e => e.cageId)}));
  await first.dispose();
  save.progression.cyberGacha = {version: 1, welcome: true, chips, ...extra};
  edit?.(save);
  data.set(CHAMPIONSHIP_MODERN_SAVE_KEY, JSON.stringify(save));
  const app = make();
  await app.continueGame();
  return {app, make, storage, saved: () => JSON.parse(data.get(CHAMPIONSHIP_MODERN_SAVE_KEY))};
}

test('the app loads and takes back cartridges, reshapes a personality and pays coin bags, saving each step', async () => {
  const {app, saved} = await qaApp({'chip:gravity': 1, 'chip:personality': 1, 'chip:bounty-alpha': 1}, seq([0.47]));
  try {
    const slots = kind => app.getGachaTacticalSlots(kind).map(slot => [slot.id, slot.owned, slot.armed]);
    assert.deepEqual(slots('HUNT'), [['chip:gravity', 1, false]]);
    assert.deepEqual(slots('BOUNTY'), [['chip:bounty-alpha', 1, false]]);
    assert.equal(app.gachaUseItem('chip:gravity').kind, 'ARMED');
    assert.deepEqual(slots('HUNT'), [['chip:gravity', 0, true]], 'a loaded cartridge stays listed');
    assert.deepEqual(saved().progression.cyberGacha.armed, {hunt: ['chip:gravity']});
    assert.equal(app.gachaDisarmItem('chip:gravity').kind, 'DISARMED');
    assert.equal(saved().progression.cyberGacha.chips['chip:gravity'], 1);
    assert.equal(saved().progression.cyberGacha.armed.hunt, undefined);
    assert.equal(app.gachaDisarmItem('chip:gravity').reason, 'NOT_ARMED');

    const partner = app.getCyberGachaFrame().partners[0];
    const from = partner.stats.personalityIndex, to = (from + 4) % GACHA_PERSONALITY_CHOICES;
    assert.equal(app.gachaReshapePersonality(partner.instanceId, GACHA_PERSONALITY_CHOICES).reason, 'CHOOSE_PERSONALITY');
    assert.equal(app.gachaReshapePersonality(partner.instanceId, from).reason, 'SAME_PERSONALITY');
    const reshaped = app.gachaReshapePersonality(partner.instanceId, to);
    assert.equal(reshaped.ok, true, reshaped.reason);
    assert.deepEqual([reshaped.before.personalityIndex, reshaped.after.personalityIndex], [from, to]);
    assert.match(enhanceSummary(reshaped), /^性格：/, 'the toast names the new personality');
    assert.equal(enhanceSummary({kind: 'ENHANCE', before: {attack: 1, defense: 1, wisdom: 1, speed: 1, maxHp: 10, maxTp: 4},
      after: {attack: 13, defense: 13, wisdom: 13, speed: 13, maxHp: 130, maxTp: 28}}), '全能力 +12・最大 HP +120', 'two parts at most');
    assert.equal(app.getCyberGachaFrame().partners[0].stats.personalityIndex, to);
    assert.equal(app.getCyberGachaFrame().chips.find(chip => chip.id === 'chip:personality').owned, 0);
    assert.equal(saved().progression.cyberGacha.chips['chip:personality'], undefined);

    app.openShop();
    const bits = app.getCyberGachaFrame().bits;
    const pull = app.gachaPull('BITS', 10);
    assert.equal(pull.ok, true, pull.reason);
    assert.ok(pull.prizes.every(prize => prize.kind === 'BITS' && prize.bits === 10_000 && prize.name === '位元幣小錢袋'));
    assert.equal(app.getCyberGachaFrame().bits, bits - 450_000 + 100_000);
    assert.equal(saved().shop.bits, bits - 350_000, 'the charge and the coins are one saved transaction');
  } finally { await app.dispose(); }
});

test('skill imprint scrolls: engrave writes one skill word and saves; imprint copies it back without touching the partner', async () => {
  const {app, saved} = await qaApp({}, Math.random, {scrolls: {'scroll:SSR:28': 1, 'scroll:blank:SSR': 1}});
  try {
    const frame = app.getCyberGachaFrame();
    assert.deepEqual(frame.scrolls.map(scroll => [scroll.id, scroll.owned]), [['scroll:blank:SSR', 1], ['scroll:SSR:28', 1]]);
    // A partner that may enter password battles (an egg-stage one may not), so the code can be checked below.
    let partner = null;
    for (const candidate of frame.partners) if (!partner && (await app.createTeamPassword([candidate.instanceId])).ok) partner = candidate;
    assert.ok(partner, 'the QA save has a password-eligible partner');
    const at = () => app.getCyberGachaFrame().partners.find(entry => entry.instanceId === partner.instanceId).stats;
    const before = [partner.stats.source12C, partner.stats.source130];
    const slot = before[0] === 0 ? '12c' : before[1] === 0 ? '130' : '12c';
    const engraved = app.gachaEngraveScroll('scroll:SSR:28', partner.instanceId, slot);
    assert.equal(engraved.ok, true, engraved.reason);
    assert.equal(engraved.kind, 'ENGRAVE');
    const after = at();
    assert.equal(slot === '12c' ? after.source12C : after.source130, 28, '復活 α sits in the chosen slot');
    assert.equal(slot === '12c' ? after.source130 : after.source12C, slot === '12c' ? before[1] : before[0], 'the other slot is untouched');
    assert.deepEqual(saved().progression.cyberGacha.scrolls, {'scroll:blank:SSR': 1}, 'the spent scroll is gone from the save');
    assert.deepEqual(saved().progression.cyberGacha.engraved, {[partner.instanceId]: {[slot]: 28}}, 'the engraved slot is on record');
    // Online and password battles: the team code carries the engraved skill to the opponent.
    const code = await app.createTeamPassword([partner.instanceId]);
    assert.equal(code.ok, true, code.reason);
    const {decodeChampionshipPasswordTeam} = await import('../src/championship/battle/nativePasswordBattle.js');
    const opponent = decodeChampionshipPasswordTeam(code.password).members.find(Boolean).nativeProfile;
    assert.equal(opponent.fields[slot], 28, '復活 α reaches the other side');
    assert.equal(app.gachaEngraveScroll('scroll:SSR:28', partner.instanceId, slot).reason, 'NOT_OWNED');

    const copy = app.gachaImprintScroll(partner.instanceId, 'SSR', slot);
    assert.equal(copy.ok, true, copy.reason);
    assert.deepEqual([copy.kind, copy.scrollId, copy.skill], ['IMPRINT', 'scroll:SSR:28', 28]);
    assert.deepEqual(at(), after, 'imprinting leaves the partner exactly as it was');
    assert.deepEqual(saved().progression.cyberGacha.scrolls, {'scroll:SSR:28': 1});
    assert.equal(app.gachaImprintScroll(partner.instanceId, 'SSR', slot).reason, 'NOT_OWNED');
  } finally { await app.dispose(); }
});

test('a loaded rare lure adds that partner to the live hunt, and the field knows its name', async () => {
  const {app} = await qaApp({'chip:rare-bait': 1});
  try {
    assert.equal(app.gachaUseItem('chip:rare-bait').kind, 'ARMED');
    app.openGate(); app.selectGate(app.getGates().find(gate => gate.biomeId === 'Grass').gateId); app.confirmGate();
    await app.beginHunt();
    assert.equal(app.getHuntEntryError(), null);
    const actors = app.getHuntRuntime().getNativeEntryState().encounter.actors;
    // The lured partner comes after every native actor; the herd (HUNT_HERDS_20261117) may add more after it.
    const lureIndex = actors.findLastIndex(actor => !actor.herd);
    const added = actors[lureIndex];
    assert.ok(actors.slice(lureIndex + 1).every(actor => actor.herd));
    assert.equal(added.individual.fields['004'], lureIndex);
    assert.equal(app.getHuntRareLure().speciesId, `species-${String(added.speciesIndex).padStart(3, '0')}`);
    assert.equal(app.getHuntRuntime().getWildCreatures().length, actors.length);
    assert.deepEqual(app.getHuntGachaBoosts(), ['chip:rare-bait']);
    assert.deepEqual(app.getGachaTacticalSlots('HUNT'), [], 'the cartridge was used up by this hunt');
  } finally { await app.dispose(); }
});

test('Arena passive II uses a real scroll, survives reload, copies without moving and never alters native words', async () => {
  const skill = 'passive:SPEED_BOOST', scroll = 'scroll:SSR:' + skill;
  const {app, make, storage, saved} = await qaApp({}, Math.random,
    {scrolls: {[scroll]:1, 'scroll:blank:SSR':1, 'scroll:SSR:28':1}});
  let reload;
  const write = storage.setItem;
  try {
    const roster = app.getCyberGachaFrame().partners.filter(row => app.getArenaPartnerProfile(row.instanceId));
    assert.ok(roster.length >= 2);
    const [first, second] = roster;
    const id = first.instanceId, other = second.instanceId;
    const native = first.stats;
    const frame = (app, id) => app.getCyberGachaFrame().partners.find(row => row.instanceId === id);
    assert.equal(app.getArenaPartnerProfile(id).passiveSkillII, null);
    assert.equal(app.gachaEngraveScroll(scroll,id,'12c').reason, 'INVALID_SLOT');
    if (native.source130) assert.equal(app.gachaEngraveScroll(scroll,id).reason, 'CHOOSE_SLOT');
    const original = saved();
    storage.setItem = () => {throw new Error('test write failure');};
    assert.equal(app.gachaEngraveScroll(scroll,id,'130').reason, 'SAVE_FAILED');
    assert.deepEqual(saved(),original);
    assert.equal(frame(app,id).passiveSkillII,null);
    storage.setItem = write;
    assert.equal(app.gachaEngraveScroll(scroll,id,'130').ok,true);
    assert.deepEqual(frame(app,id).stats,native);
    assert.equal(app.getArenaPartnerProfile(id).passiveSkillII,skill);
    assert.equal(app.getArenaPartnerProfile(other).passiveSkillII,null);
    assert.equal(app.getCyberGachaFrame().scrolls.some(row=>row.id===scroll),false);
    const copied = app.gachaImprintScroll(id,'SSR','130');
    assert.equal(copied.ok,true);
    assert.equal(copied.scrollId,scroll);
    assert.equal(app.gachaEngraveScroll(scroll,id,'130').reason,'SKILL_DUPLICATE');
    assert.equal(app.gachaEngraveScroll(scroll,other,'130').ok,true);
    await app.dispose();
    reload=make();
    await reload.continueGame();
    for (const who of [id,other]) assert.equal(reload.getArenaPartnerProfile(who).passiveSkillII,skill);
    assert.deepEqual(frame(reload,id).stats,native);
    assert.equal(reload.gachaEngraveScroll('scroll:SSR:28',id,'130').ok,true);
    assert.equal(reload.getArenaPartnerProfile(id).passiveSkillII,null);
    assert.equal(frame(reload,id).stats.source130,28);
    assert.equal(reload.getArenaPartnerProfile(other).passiveSkillII,skill);
  } finally {storage.setItem=write; await (reload ?? app).dispose();}
});

test('a win drops its 60 % ticket at most ten times a local day (ENDGAME_BALANCE_20261208)', async () => {
  const {GACHA_WIN_TICKET_DAILY} = await import('../src/championship/gacha/cyberGacha.js');
  assert.equal(GACHA_WIN_TICKET_DAILY, 10);
  const always = () => 0; // every roll under 60 %
  let state = normalizeCyberGacha(null);
  for (let n = 0; n < 12; n++) state = settleGachaBattleWin(state, {random: always, day: '2026-12-08'}).state;
  assert.equal(state.tickets, 10);
  assert.deepEqual(state.winDrops, {day: '2026-12-08', count: 10});
  const capped = settleGachaBattleWin(state, {random: always, day: '2026-12-08', tournamentChampion: true});
  assert.equal(capped.tickets, 0, 'a cup on a full day pays nothing (REWARD_LOOPHOLES_20261221)');
  assert.deepEqual(capped.state.winDrops, {day: '2026-12-08', count: 10});
  const nextDay = settleGachaBattleWin(state, {random: always, day: '2026-12-09'});
  assert.deepEqual([nextDay.tickets, nextDay.state.winDrops], [1, {day: '2026-12-09', count: 1}]);
  // No day (older callers) means no ceiling; a fresh state keeps its shape until a ticket drops.
  assert.equal(settleGachaBattleWin(state, {random: always}).tickets, 1);
  assert.equal('winDrops' in normalizeCyberGacha(null), false);
  assert.equal(normalizeCyberGacha({...normalizeCyberGacha(null), winDrops: {day: 'x', count: 3}}).winDrops, undefined);
  assert.equal(normalizeCyberGacha({...normalizeCyberGacha(null), winDrops: {day: '2026-12-08', count: 99}}).winDrops.count, 10);
});

test('a cup and the 幸運籤 ticket share the same daily ten (REWARD_LOOPHOLES_20261221)', async () => {
  const {grantWinTickets} = await import('../src/championship/gacha/cyberGacha.js');
  const day = '2026-12-21';
  const always = () => 0; // a win ticket every time, and the lowest cup (2)
  const winsOn = (count) => {
    let state = normalizeCyberGacha(null);
    for (let n = 0; n < count; n++) state = settleGachaBattleWin(state, {random: always, day}).state;
    return state;
  };
  // Room for all of it: 1 + 2, and the day counts 3 more.
  const roomy = settleGachaBattleWin(winsOn(7), {random: always, day, tournamentChampion: true});
  assert.deepEqual([roomy.tickets, roomy.state.tickets, roomy.state.winDrops.count], [3, 10, 10]);
  // Two left: the win ticket and one of the cup's.
  const tight = settleGachaBattleWin(winsOn(8), {random: always, day, tournamentChampion: true});
  assert.deepEqual([tight.tickets, tight.state.winDrops.count], [2, 10]);
  // A high cup roll (4) with three left pays the three.
  const high = settleGachaBattleWin(winsOn(7), {random: (() => {const r = [0, 0.99]; return () => r.shift();})(), day, tournamentChampion: true});
  assert.deepEqual([high.tickets, high.state.winDrops.count], [3, 10]);
  // No day: no ceiling, as for the plain win ticket.
  assert.equal(settleGachaBattleWin(winsOn(10), {random: always, tournamentChampion: true}).tickets, 3);
  // The cup roll is drawn whether or not it pays, so the sequence after it does not move.
  const calls = (state) => {let n = 0; settleGachaBattleWin(state, {random: () => (n++, 0), day, tournamentChampion: true}); return n;};
  assert.equal(calls(winsOn(10)), calls(winsOn(0)));

  // The 幸運籤 card's ticket: counted, and refused once the ten are out.
  const nine = winsOn(9);
  const lucky = grantWinTickets(nine, 1, day);
  assert.deepEqual([lucky.granted, lucky.state.tickets, lucky.state.winDrops.count], [1, 10, 10]);
  const full = grantWinTickets(lucky.state, 1, day);
  assert.deepEqual([full.granted, full.state.tickets, full.state.winDrops.count], [0, 10, 10]);
  const nextDay = grantWinTickets(lucky.state, 1, '2026-12-22');
  assert.deepEqual([nextDay.granted, nextDay.state.winDrops], [1, {day: '2026-12-22', count: 1}]);
  const free = grantWinTickets(lucky.state, 1, null);
  assert.deepEqual([free.granted, free.state.winDrops], [1, {day, count: 10}]);
  assert.throws(() => grantWinTickets(nine, -1, day), /INVALID_TICKET_GRANT/);
  // A ticket the wallet cannot hold is not dropped: it is not shown and does not use up the day.
  const nearFull = {...normalizeCyberGacha(null), tickets: 9998};
  const oneRoom = settleGachaBattleWin(nearFull, {random: always, day, tournamentChampion: true});
  assert.deepEqual([oneRoom.tickets, oneRoom.state.tickets, oneRoom.state.winDrops.count], [1, 9999, 1]);
  const atCap = settleGachaBattleWin(oneRoom.state, {random: always, day, tournamentChampion: true});
  assert.deepEqual([atCap.tickets, atCap.state.tickets, atCap.state.winDrops.count], [0, 9999, 1]);
  const luckyAtCap = grantWinTickets(atCap.state, 1, day);
  assert.deepEqual([luckyAtCap.granted, luckyAtCap.state.winDrops.count], [0, 1]);
  // Nothing counted, nothing written: a fresh state keeps its shape.
  assert.equal('winDrops' in grantWinTickets(normalizeCyberGacha(null), 0, day).state, false);
});

// CRATE_ITEM_20261222: the card read 狩獵戰備補給箱 ×3 and never said whether bombs, baits or mines came out.
test('the hunt box card names the tool that came out, at the tier the player holds, in every language', async () => {
  const {gachaCardLine} = await import('../src/championship/app/cyberGachaView.js');
  const pullTen = async tier => {
    // A hunt box takes two rolls: 0.4 is the box, the next picks bomb, meat bait or mine. The tenth prize is a feed box.
    const rolls = [...[0, 0.5, 0.99, 0, 0.5, 0.99, 0, 0.5, 0.99].flatMap(pick => [0.4, pick]), 0.01];
    let armed = false, index = 0;
    const {app, saved} = await qaApp({}, () => armed ? rolls[index++ % rolls.length] : 0.5, {}, save => {
      Object.assign(save.shop.toolTiers ??= {}, {meat: tier, mine: tier});
      for (const record of [34, 35, 42, 46, 47]) save.shop.quantities[record] = 0;
      save.shop.quantities[34 + tier] = 1; save.shop.quantities[46 + tier] = 1;
    });
    try {
      app.openShop();
      armed = true;
      const pull = app.gachaPull('BITS', 10);
      assert.equal(pull.ok, true, pull.reason);
      return {prizes: pull.prizes, quantities: saved().shop.quantities};
    } finally { await app.dispose(); }
  };
  const plain = await pullTen(0), upgraded = await pullTen(1);
  for (const {prizes} of [plain, upgraded]) {
    assert.ok(prizes.slice(0, 9).every(prize => prize.id === 'pack:hunt' && prize.name === '狩獵戰備補給箱'));
    // A box with one kind of supply says so in its own name: its line stays the amount.
    assert.deepEqual([prizes[9].id, gachaCardLine(prizes[9])], ['pack:feed', '×10']);
  }
  assert.deepEqual(plain.prizes.slice(0, 3).map(gachaCardLine), ['普通炸彈 ×3', '普通肉餌 ×3', '普通地雷 ×3']);
  assert.deepEqual(upgraded.prizes.slice(0, 3).map(gachaCardLine), ['普通炸彈 ×3', '大型肉餌 ×3', '巨型地雷 ×3']);
  // The name is the row the units really went to.
  assert.deepEqual([42, 34, 35, 46, 47].map(record => plain.quantities[record]), [9, 10, 0, 10, 0]);
  assert.deepEqual([42, 34, 35, 46, 47].map(record => upgraded.quantities[record]), [9, 0, 10, 0, 10]);
  for (const [locale, line] of [['en', 'Large Meat Bait ×3'], ['ja', 'ラージミートベイト ×3'], ['th', 'เหยื่อเนื้อชิ้นใหญ่ ×3'], ['vi', 'Mồi thịt lớn ×3'], ['zh-Hans', '大型肉饵 ×3']]) {
    setLocale(locale);
    try { assert.equal(gachaCardLine(upgraded.prizes[1]), line, locale); } finally { setLocale('zh-Hant'); }
  }
  // The other cards read as before.
  assert.deepEqual([{kind: 'GOODS', id: 'pack:feed', quantity: 10}, {kind: 'BITS', bits: 10_000}, {kind: 'TICKETS', quantity: 1}, {kind: 'CHIP', quantity: 1},
    {kind: 'METAL', quantity: 1}, {kind: 'SCROLL', quantity: 1}].map(gachaCardLine), ['×10', '+10,000', '×1', '晶片', '進化金屬', '']);
});
