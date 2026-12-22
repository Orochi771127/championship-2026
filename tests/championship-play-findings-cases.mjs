// PLAY_FINDINGS_20261222: what a real play-through found, held so that it stays fixed.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import helpCatalog from "../src/data/championship/catalogs/help-text.r1.json" with { type: "json" };
import { createBattlePresentationSource } from "../src/championship/app/battlePresentationSource.js";
import { createBattleRuntime } from "../src/championship/app/battleRuntime.js";
import { createChampionshipStandaloneApp } from "../src/championship/app/championshipStandaloneApp.js";
import { helpReadingOrder } from "../src/championship/app/helpScreen.js";
import { TUTORIAL_HUNT_STEPS } from "../src/championship/app/interactiveTutorialHuntSteps.js";
import { createBattleSelectView } from "../src/championship/app/vs5Screens.js";
import { createNativeHuntIndividual } from "../src/championship/hunt/capture/nativeHuntIndividual.js";
import { nativeHuntSpeciesByIndex } from "../src/championship/hunt/capture/nativeHuntSources.js";
import { nativeIndividualProfile } from "../src/championship/raising/nativeIndividualProfile.js";
import { createBattleSession, createSessionCombatant, stepBattleSession } from "../src/championship/battle/battleSession.js";
import { BATTLE_RNG_TRACED_MASTER_SEED, createChannelRng } from "../src/championship/battle/battleRngChannel.js";
import { burstBasesFor } from "../src/championship/contracts/productBurstEvolution.js";
import { tutorialPreviewText } from "../src/championship/text/interactiveTutorialPreviewText.js";
import { getLocale, setLocale } from "../src/championship/text/locale.js";
import { tutorialLine } from "../src/championship/text/tutorialMessages.zhHant.js";
import { uiText } from "../src/championship/text/uiText.js";
import { battleFaceLabel, speciesName } from "../src/championship/text/zhHant.js";

const read = path => readFileSync(new URL("../src/championship/" + path, import.meta.url), "utf8");
const LOCALES = ["zh-Hant", "en", "ja", "th", "vi"];
const inEach = run => {
  const before = getLocale();
  try { for (const locale of LOCALES) { setLocale(locale); run(locale); } } finally { setLocale(before); }
};

test("the lesson calls the hand by the name written on its key, in every language", () => {
  inEach(locale => {
    const key = uiText("捕獲移動");
    if (locale !== "zh-Hant") assert.notEqual(key, "捕獲移動", locale);
    for (const id of [1537, 1541]) assert.ok(tutorialLine(id).includes(key), `${locale} ${id}: ${tutorialLine(id)}`);
    assert.ok(uiText("點擊地面部署：{item} · 困住後切【捕獲移動】收取", { item: "X" }).includes(key), locale);
  });
});

test("while the lesson waits it says what for", () => {
  inEach(locale => {
    const copy = tutorialPreviewText(true);
    const lines = [copy.waiting, copy.watch, copy.caught];
    for (const line of lines) assert.ok(typeof line === "string" && line, locale);
    assert.equal(new Set(lines).size, 3, locale);
  });
});

test("the help page shows every record once and leaves no heading empty", () => {
  const order = helpReadingOrder(helpCatalog.records);
  assert.equal(order.length, helpCatalog.recordCount);
  assert.equal(new Set(order.map(record => record.entryIndex)).size, helpCatalog.recordCount);
  const sections = new Set([0, 22, 65]);
  order.forEach((record, i) => {
    if (record.kind !== "heading") return;
    const next = order[i + 1];
    assert.ok(next, `heading ${record.entryIndex} is last`);
    if (sections.has(record.entryIndex)) assert.equal(next.kind, "heading", `section ${record.entryIndex}`);
    else assert.equal(next.kind, "topic", `heading ${record.entryIndex} has nothing under it`);
  });
  // A record nobody grouped still shows.
  const extra = { entryIndex: 999, kind: "topic" };
  assert.equal(helpReadingOrder([...helpCatalog.records, extra]).at(-1), extra);
});

test("a partner with a given name fights under it, and a failed lookup never stops the battle", () => {
  const fighter = () => createSessionCombatant({ state: 1, statePeriod: 0, currentHp: 100, maxHp: 100, metricBase: 100, metricLimit: 60 });
  const frame = getGivenName => createBattlePresentationSource({ step: stepBattleSession, getGivenName,
    session: createBattleSession({ roster: [0, 1, 2, 3, 4, 5].map(fighter), rng: createChannelRng(BATTLE_RNG_TRACED_MASTER_SEED) }) }).getFrame();
  const names = view => view.combatants.map(c => c?.displayName ?? null);
  const plain = names(frame(() => null)), named = names(frame(slot => slot === 1 ? "阿寶" : null));
  assert.equal(named[1], "阿寶");
  assert.deepEqual(named.filter((_, i) => i !== 1), plain.filter((_, i) => i !== 1));
  assert.deepEqual(names(frame(() => { throw new Error("lookup"); })), plain);
});

test("the ranch looks at the partner before the hunt gate opens on it", () => {
  const main = read("app/main.js");
  const settle = main.slice(main.indexOf("function settleHuntGate"));
  const look = settle.indexOf("focusResident?.(partner"), open = settle.indexOf("await gate.open()");
  assert.ok(look > 0 && open > look);
});

test("the opponent's burst call stands clear of the burst key and its hint", () => {
  const css = read("app/ui/screenLayout.css");
  const call = Number(/\.cm-vs5-burst-call\[data-side="opponent"\] \{ top: auto; bottom: calc\(var\(--battle-safe-bottom, 18%\) \+ (\d+)px\)/.exec(css)[1]);
  assert.ok(call >= 56 + 16, `${call}px`);
});

test("the banner says watch only while Ai-chan shows a move, and says when a catch is on its way", async t => {
  const data = new Map(), key = "championshipModernSave:v1";
  const storage = { getItem: k => data.get(k) ?? null, setItem: (k, v) => { data.set(k, v); }, removeItem: k => data.delete(k) };
  const json = path => JSON.parse(readFileSync(new URL("../" + path, import.meta.url), "utf8"));
  const make = () => createChampionshipStandaloneApp({ storage, locks: null, catalog: json("src/data/championship/catalogs/creature-species.r1.json"),
    cages: json("docs/contracts/championship/raising-home-presentation.v1.json").cages, rngClock: () => ({ hour: 1, minute: 2, second: 3 }) });
  let app = make();
  t.after(() => app.dispose());
  await app.newGame({ trainerName: "Test", eggName: "Egg" });
  app.save();
  const saved = storage.getItem(key);
  const said = {};
  for (const stage of [...Object.keys(TUTORIAL_HUNT_STEPS).filter(id => TUTORIAL_HUNT_STEPS[id].demo), "hunt-return-wait"]) {
    await app.dispose();
    const save = JSON.parse(saved);
    save.progression.nativeOpening = { version: 2, trainerName: "Test", tutorialStep: null, checkpoint: { version: 1, stage, message: 0 } };
    storage.setItem(key, JSON.stringify(save));
    app = make();
    await app.continueGame();
    const lesson = app.getInteractiveTutorial();
    assert.equal(lesson.checkpoint.stage, stage);
    said[stage] = lesson.waitingFor;
  }
  assert.deepEqual(said, { "hunt-demo-rope": "watch", "hunt-demo-pull": "watch", "hunt-demo-hand": "watch",
    "hunt-escape-demo": "partner", "hunt-return-demo": "partner", "hunt-food-demo": "partner", "hunt-return-wait": "caught" });
});

test("in a real battle only the player's own partner carries its given name, and its burst form is called by its own", () => {
  const base = burstBasesFor(139)[0];
  const fighter = (instanceId, species) => ({ instanceId, nativeProfile: nativeIndividualProfile(createNativeHuntIndividual({ species: nativeHuntSpeciesByIndex(species), rng: { next: () => 50 } })) });
  const runtime = createBattleRuntime({ mode: 3, battleType: 0, localTeamIndex: 0, rng: createChannelRng(0x2026),
    playerIndividuals: [fighter("mine", base)], opponentIndividuals: [fighter("theirs", 144)], getPartnerName: () => "阿寶",
    burstPolicy: "BURST_V1", burstPlans: [{ form: 139, tier: 1 }, null, null, null, null, null] });
  try {
    runtime.chooseLinkBattle({ arenaIndex: 0 });
    const source = runtime.startMatch(), names = [new Set(), new Set()];
    for (let tick = 0; tick < 30000 && !source.getView().outcome.ended; tick++) {
      const [mine, , , theirs] = source.getView().combatants;
      const form = mine.speciesId === "species-139";
      names[Number(form)].add(mine.displayName);
      assert.notEqual(theirs?.displayName, "阿寶");
      if (names[1].size && !form) break;
      source.tick();
    }
    assert.deepEqual([...names[0]], ["阿寶"]);
    assert.deepEqual([...names[1]], [speciesName(139)]);
  } finally { runtime.dispose(); }
});

/** Enough of a document for the battle menu: every node lies 500 px down and counts its scrolls. */
function menuDocument(t) {
  const scrolled = [];
  class Node {
    constructor(tagName) {
      Object.assign(this, { tagName, children: [], dataset: {}, attributes: {}, listeners: {}, textContent: "", className: "" });
      this.classList = { add: name => { this.className += ` ${name}`; } };
    }
    append(...nodes) { this.children.push(...nodes); }
    replaceChildren(...nodes) { this.children = [...nodes]; }
    setAttribute(name, value) { this.attributes[name] = value; }
    getAttribute(name) { return this.attributes[name] ?? null; }
    addEventListener(name, run) { this.listeners[name] = run; }
    click() { if (!this.disabled) this.listeners.click?.(); }
    getBoundingClientRect() { return { top: 500 }; }
    scrollIntoView() { scrolled.push(this); }
  }
  const before = [globalThis.document, globalThis.innerHeight];
  globalThis.document = { createElement: tag => new Node(tag), createDocumentFragment: () => new Node("fragment") };
  globalThis.innerHeight = 812;
  t.after(() => { [globalThis.document, globalThis.innerHeight] = before; });
  const all = node => [node, ...node.children.flatMap(all)];
  return { root: new Node("main"), scrolled, all };
}

test("a mode picked on the machine shows its list with the mode's name; a Back key does not move the page", async t => {
  const { root, scrolled, all } = menuDocument(t);
  let machine;
  const view = createBattleSelectView({ root, matches: [], menuCopy: { menu: "對戰", chooseMatch: "選擇對戰", availableMatches: "賽事", faceNotice: "模式" },
    mountCube: options => { machine = options; return { dispose() {} }; }, getModeMatches: () => [], getPasswordSelection: () => ({ maxLength: 22 }), onEnter: () => ({ ok: true }) });
  const settle = () => new Promise(done => setImmediate(done));
  const title = () => all(root).find(n => n.className.includes("cm-vs5-matches__title")).textContent;
  machine.onSelect("FREE_BATTLE");
  await settle();
  assert.equal(scrolled.length, 1);
  assert.equal(title(), battleFaceLabel("FREE_BATTLE"));
  machine.onSelect("PASSWORD_BATTLE");
  await settle();
  all(root).find(n => n.textContent === "返回賽事選擇").click();
  await settle();
  assert.equal(title(), battleFaceLabel("TITLE_MATCH"));
  assert.equal(scrolled.length, 1);
  view.dispose();
});
