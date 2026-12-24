import assert from "node:assert/strict";
import test from "node:test";
import { createChampionshipView, CHAMPIONSHIP_SCREEN_SOURCE_SCENES } from "../src/championship/app/championshipScreen.js";

// The same small DOM boundary the other view suites use. Real layout and
// accessibility geometry are verified in the browser, not here.
class Node {
  constructor(tagName) {
    this.tagName = tagName;
    this.children = [];
    this.dataset = {};
    this.attributes = {};
    this.listeners = {};
    this.textContent = "";
    this.className = "";
    this.hidden = false;
    this.disabled = false;
    this.classList = { add: (name) => { this.className += ` ${name}`; } };
  }
  prepend(...nodes) { this.children.unshift(...nodes); }
  append(...nodes) { this.children.push(...nodes); }
  replaceChildren(...nodes) { this.children = [...nodes]; }
  setAttribute(name, value) { this.attributes[name] = value; }
  addEventListener(name, listener) { this.listeners[name] = listener; }
  click() { if (!this.disabled) this.listeners.click?.(); }
}

const descendants = (node) => [node, ...node.children.flatMap(descendants)];
const byClass = (root, name) => descendants(root).filter((n) => n.className.split(" ").includes(name));
const textOf = (root, name) => byClass(root, name).map((n) => n.textContent);

function useDocument(t) {
  const original = globalThis.document;
  globalThis.document = {
    createElement: (tag) => new Node(tag),
    createDocumentFragment: () => new Node("fragment")
  };
  t.after(() => {
    if (original === undefined) delete globalThis.document;
    else globalThis.document = original;
  });
  return new Node("main");
}

const CATEGORIES = [
  { category: 0, id: "CHAMPIONSHIP", rounds: 3, prize: 50000, poolSizes: [6, 6, 4], unlocked: true, registered: true, active: false },
  { category: 1, id: "WORLD", rounds: 5, prize: 300000, poolSizes: [4, 3, 2, 2, 1], soon: true, unlocked: false, registered: false, active: false }
];
const PROGRESS = { have: 5, need: 10, left: 5, parts: [{ rank: 0, have: 4, need: 4 }, { rank: 2, have: 1, need: 6 }] };

function harness(t, { categories = CATEGORIES, run = null } = {}) {
  const root = useDocument(t);
  const calls = [];
  let current = run;
  const view = createChampionshipView({
    root,
    source: {
      getCategories: () => categories,
      getRun: () => current,
      getPartySelection: async () => ({limit:3,candidates:[{instanceId:'owned-a',displayName:'甲',admission:{ok:true}}]}),
      intents: {
        open(category) { calls.push(["open", category]); return { ok: true }; },
        draw() { calls.push(["draw"]); return { ok: true, opponent: { index: 2, poolSize: 6 } }; },
        enterRound(ids) { calls.push(["enterRound",ids]); return { ok: true }; },
        settle() { calls.push(["settle"]); current = null; return { ok: true, payable: true, prize: 50000, gachaTickets: 3 }; },
        schedule() { calls.push(["schedule"]); },
        leave() { calls.push(["leave"]); }
      }
    }
  });
  return { root, view, calls };
}

test("the board names the original scenes it follows", (t) => {
  const { root } = harness(t);
  assert.deepEqual([...CHAMPIONSHIP_SCREEN_SOURCE_SCENES], [
    "ui/conference_list_item.nxr",
    "battle_menu/titlematch_top_sub_scene.nxr",
    "training/schedule_item.nxr",
    "ui/battle_title_champion_main.nxr"
  ]);
  assert.equal(root.dataset.sourceScenes, CHAMPIONSHIP_SCREEN_SOURCE_SCENES.join(" "));
});

test("each tournament is a cup and a name, the open one with its prize, and the one that waits says for what", (t) => {
  const { root, calls } = harness(t);
  const rows = byClass(root, "cm-championship-entry");
  assert.equal(rows.length, 2);
  const cups = byClass(root, "cm-championship-cup");
  assert.equal(cups.length, 2);
  assert.ok(cups.every(c => c.children[0]?.src.endsWith("/trophy.webp") && c.children[0].attributes["aria-hidden"] === "true"));
  assert.deepEqual(textOf(root, "cm-championship-entry__name"), ["冠軍賽", "世界冠軍賽"]);
  // WORLD_LATER_20261224: the World Championship waits for its multiplayer version and promises no prize yet.
  assert.deepEqual(textOf(root, "cm-championship-prize__digits"), ["50,000"]);
  assert.deepEqual(rows.map((row) => row.dataset.shut), ["false", "true"]);
  assert.equal(rows[1].attributes["aria-disabled"], "true");
  assert.deepEqual(textOf(root, "cm-championship-entry__reason"), ["多人連線版準備中"]);

  rows[0].click();
  assert.deepEqual(calls[0], ["open", 0]);
  // A shut row sends nothing.
  rows[1].click();
  assert.equal(calls.filter((call) => call[0] === "open").length, 1);
});

test("a shut Championship says how many title matches are left, class by class, and an open one asks for its registration", (t) => {
  const shut = harness(t, { categories: [{ ...CATEGORIES[0], unlocked: false, registered: false, progress: PROGRESS }] });
  assert.deepEqual(textOf(shut.root, "cm-championship-entry__reason"), ["再贏 5 場頭銜賽開放"]);
  assert.deepEqual(textOf(shut.root, "cm-cup-meter__name"), ["不限階級的比賽", "階級 2 的比賽"]);
  assert.deepEqual(textOf(shut.root, "cm-cup-meter__count"), ["4/4", "1/6"]);
  byClass(shut.root, "cm-championship-entry")[0].click();
  assert.equal(shut.calls.length, 0);

  const unregistered = harness(t, { categories: [{ ...CATEGORIES[0], registered: false }] });
  assert.deepEqual(textOf(unregistered.root, "cm-championship-entry__reason"), ["先到賽程表登錄"]);
  byClass(unregistered.root, "cm-championship-entry")[0].click();
  assert.deepEqual(unregistered.calls, [["schedule"]]);
});

test("a running tournament waits for an owned party before the round can draw its opponent", async (t) => {
  const run = { category: 0, id: "CHAMPIONSHIP", totalRounds: 3, prize: 50000, cursor: 1, flags: [1],
    round: 1, finalRound: false, continues: true, payable: false };
  const { root, calls } = harness(t, { run });
  assert.equal(byClass(root, "cm-championship-entry").length, 0);
  assert.deepEqual(byClass(root, "cm-championship-round").map((n) => n.dataset.state),
    ["WON", "NOW", "PENDING"]);
  // battle_title_champion_main banners a round as "予選第N戦", not as a counter.
  assert.match(byClass(root, "cm-championship-run__title")[0].textContent, /^冠軍賽 第 2 戰$/);
  assert.equal(calls.length,0);

  // The board starts the round as a battle; it never judges one itself.
  const [fight] = byClass(root, "cm-championship-action");
  assert.match(fight.textContent, /開始第 2 戰/);
  assert.equal(fight.disabled,true);
  await Promise.resolve();
  const candidate=descendants(root).find(n=>n.dataset.instanceId==='owned-a');
  candidate.click();assert.equal(fight.disabled,false);
  fight.click();
  assert.deepEqual(calls.filter((call) => call[0] === "enterRound"), [["enterRound",['owned-a']]]);
  assert.equal(calls.some((call) => call[0] === "record"), false);
});

test("a finished run offers the prize it is owed, and a lost one offers only an exit", (t) => {
  const swept = { category: 0, id: "CHAMPIONSHIP", totalRounds: 3, prize: 50000, cursor: 3, flags: [1, 1, 1],
    round: 3, finalRound: true, continues: false, payable: true };
  const { root, calls } = harness(t, { run: swept });
  const [settle] = byClass(root, "cm-championship-action--primary");
  assert.match(settle.textContent, /領取 50,000/);
  settle.click();
  assert.deepEqual(calls.at(-1), ["settle"]);
  // The page turns to the prize itself: the sum that landed, and the tickets it brought.
  assert.deepEqual(textOf(root, "cm-cup-podium__amount"), ["50,000 位元幣"]);
  assert.deepEqual(textOf(root, "cm-cup-podium__extra"), ["＋3 張轉蛋券"]);
});

test("a run that ended early shows the loss and offers no prize", (t) => {
  const lost = { category: 0, id: "CHAMPIONSHIP", totalRounds: 3, prize: 50000, cursor: 2, flags: [1, 0],
    round: 2, finalRound: false, continues: false, payable: false };
  const { root } = harness(t, { run: lost });
  assert.match(byClass(root, "cm-championship-action--primary")[0].textContent, /結束賽事/);
  assert.deepEqual(byClass(root, "cm-championship-round").map((n) => n.dataset.state),
    ["WON", "LOST", "PENDING"]);
});

test("a tournament won before says it pays nothing, on its plate, its run and its end (REWARD_LOOPHOLES_20261221)", (t) => {
  const won = CATEGORIES.map((c) => ({ ...c, unlocked: true, won: c.category === 0 }));
  const board = harness(t, { categories: won });
  assert.deepEqual(byClass(board.root, "cm-championship-entry").map((n) => n.dataset.won), ["true", "false"]);
  assert.deepEqual(textOf(board.root, "cm-championship-prize__digits"), []);
  assert.ok(textOf(board.root, "cm-championship-entry__rounds").includes("已奪冠・無獎金"));

  const going = { category: 0, id: "CHAMPIONSHIP", totalRounds: 3, prize: 50000, cursor: 1, flags: [1],
    round: 1, finalRound: false, continues: true, prizeOwed: false, swept: false, payable: false };
  const running = harness(t, { run: going });
  assert.ok(textOf(running.root, "cm-championship-entry__rounds").includes("已奪冠・無獎金"));

  const swept = { ...going, cursor: 3, flags: [1, 1, 1], round: 3, finalRound: true, continues: false, swept: true };
  const ended = harness(t, { run: swept });
  const [settle] = byClass(ended.root, "cm-championship-action--primary");
  assert.match(settle.textContent, /結束賽事/);
  assert.deepEqual(textOf(ended.root, "cm-championship-opponent"), ["已奪冠過，這次沒有獎金。"]);
  // Ending such a run pays nothing and shows no prize; a first win cut by the wallet ceiling shows the Bits that landed.
  for (const [answer, amounts] of [[{ ok: true, payable: false, swept: true, prize: 0 }, []],
    [{ ok: true, payable: true, swept: true, prize: 50000, talentBits: 0, bitsGained: 10000 }, ["10,000 位元幣"]]]) {
    const root = useDocument(t); let run = swept;
    createChampionshipView({ root, source: { getCategories: () => [], getRun: () => run, intents: { settle: () => { run = null; return answer; } } } });
    byClass(root, "cm-championship-action--primary")[0].click();
    assert.deepEqual(textOf(root, "cm-cup-podium__amount"), amounts);
  }
  // A tournament not won yet shows its prize and no such line.
  const owed = harness(t, { run: { ...going, prizeOwed: true } });
  assert.equal(textOf(owed.root, "cm-championship-entry__rounds").includes("已奪冠・無獎金"), false);
});

test("the board leaves on its own back control", (t) => {
  const { root, calls } = harness(t);
  byClass(root, "cm-championship-back")[0].click();
  assert.deepEqual(calls.at(-1), ["leave"]);
});
