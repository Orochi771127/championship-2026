// Batch 8 (HUNT_MULTI_CATCH_20261227 + HUNT_RESULT_UX_20261227):
// 1. Starting Memory Card holds 60 G (3 early wilds); Lv.1 100 G unlocks at Rank 1 for 2,400 Bits.
// 2. Permanent Hunt Field Memory Card capacity HUD displays live catch count & G without needing MEMORY_CHECKER.
// 3. Hunt Result Trophy Card flow: harvest plate, safe 1-click auto-fuse (protects S/UR/NEW/ELITE/ANCESTOR & keeps comboBits),
//    inline direct fuse/release, collapsible HOME roster, and "Confirm & Hunt Again".
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

import { createShopRuntime } from "../src/championship/shop/shopRuntime.js";
import { createChampionshipStandaloneApp } from "../src/championship/app/championshipStandaloneApp.js";
import { createGateHuntPresentationSource } from "../src/championship/app/gateHuntPresentationSource.js";
import { createHuntFieldView } from "../src/championship/app/vs2Screens.js";
import { createHuntResultView } from "../src/championship/app/vs3Screens.js";
import { setLocale } from "../src/championship/text/locale.js";
import { uiText } from "../src/championship/text/uiText.js";

function makeSyntheticDocument() {
  class Node {
    constructor(tag) {
      this.tagName = tag.toUpperCase();
      this.className = "";
      this.textContent = "";
      this.value = "";
      this.hidden = false;
      this.disabled = false;
      this.dataset = {};
      this.style = { setProperty() {}, removeProperty() {} };
      this.attrs = new Map();
      this.children = [];
      this.parentNode = null;
      this.listeners = {};
      this.classList = {
        add: (...names) => {
          const set = new Set(this.className.split(/\s+/).filter(Boolean));
          for (const n of names) set.add(n);
          this.className = [...set].join(" ");
        },
        contains: (name) => this.className.split(/\s+/).includes(name)
      };
    }
    setAttribute(k, v) { this.attrs.set(k, String(v)); }
    getAttribute(k) { return this.attrs.get(k) ?? null; }
    removeAttribute(k) { this.attrs.delete(k); }
    append(...nodes) {
      for (const n of nodes) {
        if (!n) continue;
        if (typeof n === "string") this.textContent += n;
        else { n.parentNode = this; this.children.push(n); }
      }
    }
    after(node) {
      if (!this.parentNode || !node) return;
      const idx = this.parentNode.children.indexOf(this);
      node.parentNode = this.parentNode;
      this.parentNode.children.splice(idx + 1, 0, node);
    }
    replaceChildren(...nodes) {
      for (const c of this.children) c.parentNode = null;
      this.children = [];
      this.append(...nodes);
    }
    remove() {
      if (!this.parentNode) return;
      const idx = this.parentNode.children.indexOf(this);
      if (idx >= 0) this.parentNode.children.splice(idx, 1);
      this.parentNode = null;
    }
    addEventListener(type, fn) { (this.listeners[type] ??= []).push(fn); }
    removeEventListener(type, fn) {
      const list = this.listeners[type];
      if (!list) return;
      const idx = list.indexOf(fn);
      if (idx >= 0) list.splice(idx, 1);
    }
    click() {
      if (this.disabled) return;
      for (const fn of this.listeners.click ?? []) fn({ stopPropagation() {}, preventDefault() {}, currentTarget: this });
    }
    querySelectorAll(sel) {
      const out = [];
      const match = (n) => {
        if (sel === "*") return true;
        if (sel.startsWith(".")) return n.className.split(/\s+/).includes(sel.slice(1));
        if (sel.startsWith("[") && sel.endsWith("]")) {
          const inner = sel.slice(1, -1);
          const [k, raw] = inner.split("=");
          const val = raw ? raw.replace(/^"|"$/g, "") : null;
          const attr = n.attrs.get(k) ?? (k.startsWith("data-") ? n.dataset[k.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase())] : undefined);
          return val === null ? attr !== undefined : String(attr) === val;
        }
        return n.tagName.toLowerCase() === sel.toLowerCase();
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
  const doc = {
    body: null,
    documentElement: null,
    activeElement: null,
    createElement: (tag) => {
      const node = new Node(tag);
      node.ownerDocument = doc;
      return node;
    }
  };
  doc.body = doc.createElement("body");
  doc.documentElement = doc.createElement("html");
  const root = doc.createElement("div");
  doc.body.append(root);
  return { doc, root };
}

test("Batch 8 memory card starts at 60 G and unlocks 100 G at Tamer Rank 1 for 2,400 Bits", () => {
  const shop = createShopRuntime({ bits: 3000 });
  assert.equal(shop.memoryCardCapacityG(), 60);
  const mem0 = shop.getFrame().huntFamilies.find((f) => f.familyId === "memory-card");
  assert.equal(mem0.next.capacityG, 100);
  assert.equal(mem0.next.bits, 2400);
  assert.equal(mem0.next.unlocked, false);
  assert.equal(mem0.next.unlock?.parameter, 1);

  shop.setProgression({ tamerRank: 1 });
  const mem1 = shop.getFrame().huntFamilies.find((f) => f.familyId === "memory-card");
  assert.equal(mem1.next.unlocked, true);
  const receipt = shop.upgradeHuntFamily("memory-card");
  assert.equal(receipt.ok, true);
  assert.equal(receipt.cost, 2400);
  assert.equal(shop.memoryCardCapacityG(), 100);
  assert.equal(shop.getBits(), 600);
});

test("Batch 8 Hunt Field HUD always shows live Memory Card catch count and capacity without MEMORY_CHECKER plugin", async (t) => {
  const prevDoc = globalThis.document;
  const prevWin = globalThis.window;
  const { doc, root } = makeSyntheticDocument();
  globalThis.document = doc;
  globalThis.window = { matchMedia: () => ({ matches: false }) };
  setLocale("zh-Hant");
  t.after(() => { globalThis.document = prevDoc; globalThis.window = prevWin; });

  let frame = {
    screen: "HUNT_FIELD",
    tutorial: null,
    huntField: {
      hud: {
        gateName: "起始草原",
        biomeId: "Grass",
        exitAvailable: true,
        time: { remainingSeconds: 180 },
        onCard: [{ wildId: "w-1", speciesId: "species-034", name: "火甲龍" }],
        plugins: { memory: null, radar: null, counters: [] },
        gacha: { boosts: [], rareLure: null, chrono: null }
      },
      toolState: { activeTool: "HAND", tools: [], usedG: 16, maxG: 60 },
      affordances: { canCollect: false },
      toolbar: { mode: { value: 2 }, assetFamily: { value: "HUNT" }, slots: [] }
    }
  };
  const source = { getFrame: () => frame, intents: { exitHunt() {}, selectHuntTool() {} } };
  const view = await createHuntFieldView({
    root,
    source,
    mountField: () => ({ isPlayable: true, render() {}, dispose() {} })
  });

  const cardRow = root.querySelector(".cm-vs2-hud__card");
  const cardText = root.querySelector(".cm-vs2-hud__card-text");
  const legacyMem = root.querySelector(".cm-hunt-memory");
  assert.equal(legacyMem.hidden, true, "plugin-gated memory readout remains hidden without MEMORY_CHECKER");
  assert.equal(cardRow.hidden, false, "permanent memory card HUD is visible");
  assert.equal(cardRow.dataset.level, "ok");
  assert.equal(cardText.textContent, "已抓 1 隻 · 16/60 G");

  // Reaching >= 70% triggers amber warning; reaching >= 95% triggers full state
  frame = {
    ...frame,
    huntField: {
      ...frame.huntField,
      hud: { ...frame.huntField.hud, onCard: [{ wildId: "w-1" }, { wildId: "w-2" }, { wildId: "w-3" }] },
      toolState: { ...frame.huntField.toolState, usedG: 48, maxG: 60 }
    }
  };
  view.render(frame);
  assert.equal(cardRow.dataset.level, "warn");
  assert.equal(cardText.textContent, "已抓 3 隻 · 48/60 G");

  frame = {
    ...frame,
    huntField: {
      ...frame.huntField,
      toolState: { ...frame.huntField.toolState, usedG: 60, maxG: 60 }
    }
  };
  view.render(frame);
  assert.equal(cardRow.dataset.level, "full");
  assert.equal(cardText.textContent, "記憶卡已滿 · 60/60 G");
  view.dispose();
});

test("Batch 8 Hunt Result trophy-card view renders harvest summary, safe auto-fuse, inline actions, and Hunt Again", (t) => {
  const prevDoc = globalThis.document;
  const { doc, root } = makeSyntheticDocument();
  globalThis.document = doc;
  setLocale("zh-Hant");
  t.after(() => { globalThis.document = prevDoc; });

  const calls = [];
  let screen = "HUNT_RESULT";
  const rows = [
    {
      kind: "CARD", id: "w-1", key: "card:w-1", speciesId: "species-034", displayName: "火甲龍",
      grade: "S", instinct: "NORMAL", weightG: 16, canRelease: true, canFuse: true, selected: true,
      isNewSpecies: false, safeAutoFuse: false,
      quickFuseBase: { instanceId: "home-1", displayName: "本命火甲龍", line: 1, expGain: 1200 }
    },
    {
      kind: "CARD", id: "w-2", key: "card:w-2", speciesId: "species-034", displayName: "火甲龍",
      grade: "C", instinct: "NORMAL", weightG: 16, canRelease: true, canFuse: true, selected: false,
      isNewSpecies: false, safeAutoFuse: true,
      quickFuseBase: { instanceId: "home-1", displayName: "本命火甲龍", line: 1, expGain: 680 }
    },
    {
      kind: "CARD", id: "w-3", key: "card:w-3", speciesId: "species-035", displayName: "新夥伴",
      grade: "B", instinct: "NORMAL", weightG: 16, canRelease: true, canFuse: true, selected: false,
      isNewSpecies: true, safeAutoFuse: false,
      quickFuseBase: { instanceId: "home-1", displayName: "本命火甲龍", line: 0.6, expGain: 400 }
    },
    {
      kind: "HOME", id: "home-1", key: "home:home-1", speciesId: "species-034", displayName: "本命火甲龍",
      grade: "A", level: 12, canRelease: true, canFuse: false, fusionGain: null
    }
  ];
  const block = {
    title: "HUNT RESULT", outcomeLabel: "ON MEMORY CARD", wildId: "w-1", speciesId: "species-034",
    speciesLabel: "SPECIES 034", displayName: "火甲龍", pendingHomeCommit: true,
    originGateId: "gate-001", gateName: "南峽谷 · 熔岩荒原",
    comboBits: 420, projectedTamerExp: 185, stagedFusionCount: 0,
    ranchCapacity: { used: 40, max: 144 }, rows, pendingFusion: null, pendingRelease: null
  };
  const source = {
    getFrame: () => ({ screen, huntResult: block }),
    intents: {
      setHuntResultName: (n) => calls.push(["name", n]),
      selectHuntResultEntry: (id) => calls.push(["select", id]),
      confirmHuntResult: () => { calls.push(["confirm"]); screen = "RAISING_HOME"; },
      requestHuntResultFusion: (k) => calls.push(["reqFuse", k]),
      requestHuntResultRelease: (k) => calls.push(["reqRelease", k]),
      autoFuseSafeHuntCatches: () => { calls.push(["autoFuse"]); return { ok: true, fusedCount: 1, totalExp: 680 }; }
    }
  };
  const afterCalls = [];
  const view = createHuntResultView({ root, source, onAfterConfirm: (target, meta) => afterCalls.push([target, meta]) });

  // Harvest plate shows 3 catches, +420 bits, +185 EXP, and Safe Auto-Fuse for ONLY the 1 safe row (w-2)
  assert.equal(root.querySelector(".cm-vs2-result__harvest-title").textContent, "南峽谷 · 熔岩荒原");
  assert.equal(root.querySelector(".cm-vs2-result__harvest-pill").textContent, "帶回 3 隻");
  const statVals = root.querySelectorAll(".cm-vs2-result__stat-val").map((n) => n.textContent);
  assert.deepEqual(statVals, ["3", "+420", "+185"]);
  const autoFuseBtn = root.querySelector("[data-auto-fuse-safe]");
  assert.match(autoFuseBtn.textContent, /安全一鍵直融（1 隻 · \+680 EXP）/);

  // Legacy data-fuse-key count MUST remain 0 before clicking footer "融合"
  assert.equal(root.querySelectorAll("[data-fuse-key]").length, 0);

  // Clicking Safe Auto-Fuse invokes autoFuseSafeHuntCatches
  autoFuseBtn.click();
  assert.deepEqual(calls.at(-1), ["autoFuse"]);

  // Inline card "直融" triggers requestHuntResultFusion directly for that row
  const directFuseBtns = root.querySelectorAll('[data-card-action="fuse"]');
  assert.equal(directFuseBtns.length, 3);
  directFuseBtns[0].click();
  assert.deepEqual(calls.at(-1), ["reqFuse", "card:w-1"]);

  // Home roster starts collapsed when no fusionGain exists, and auto-expands when fusionGain appears
  const roster = root.querySelector(".cm-vs2-result__roster");
  assert.equal(roster.dataset.homeOpen, "false");
  rows[3].fusionGain = { amount: 680, before: { level: 12 }, after: { level: 13 } };
  view.render({ screen: "HUNT_RESULT", huntResult: block });
  assert.equal(roster.dataset.homeOpen, "true");

  // Confirm & Hunt Again commits and passes originGateId to onAfterConfirm("hunt", { gateId })
  const huntAgain = root.querySelector('[data-loop-action="hunt"]');
  huntAgain.click();
  assert.deepEqual(calls.at(-1), ["confirm"]);
  assert.deepEqual(afterCalls, [["hunt", { gateId: "gate-001" }]]);
  view.dispose();
});

test("Batch 8 app-level starting capacity is 60 G and all 5 authored locales carry all new Batch 8 keys", async () => {
  const saved = new Map();
  const storage = { getItem: (k) => saved.get(k) ?? null, setItem: (k, v) => saved.set(k, v), removeItem: (k) => saved.delete(k) };
  const app = createChampionshipStandaloneApp({
    storage, locks: null,
    catalog: JSON.parse(fs.readFileSync("src/data/championship/catalogs/creature-species.r1.json", "utf8")),
    cages: JSON.parse(fs.readFileSync("docs/contracts/championship/raising-home-presentation.v1.json", "utf8")).cages
  });
  await app.newGame();
  assert.equal(app.getShopFrame().huntFamilies.find((f) => f.familyId === "memory-card").capacityG, 60);
  const source = createGateHuntPresentationSource(app);
  assert.equal(typeof source.intents.autoFuseSafeHuntCatches, "function");

  const requiredKeys = [
    "HUNT_CARD_HUD", "HUNT_CARD_HUD_FULL", "HUNT_RESULT_HARVEST_TITLE", "HUNT_RESULT_CAUGHT_COUNT",
    "HUNT_RESULT_FUSED_COUNT", "HUNT_RESULT_STAT_CATCHES", "HUNT_RESULT_STAT_BITS", "HUNT_RESULT_STAT_TAMER_EXP",
    "HUNT_RESULT_AUTO_FUSE", "HUNT_RESULT_AUTO_FUSE_NOTE", "HUNT_RESULT_DIRECT_FUSE", "HUNT_RESULT_DIRECT_RELEASE",
    "HUNT_RESULT_QUICK_FUSE_HINT", "HUNT_RESULT_NEW_SPECIES", "HUNT_RESULT_RENAME_OPEN", "HUNT_RESULT_RENAME_CLOSE",
    "HUNT_RESULT_HOME_TOGGLE", "HUNT_RESULT_ALL_HANDLED", "HUNT_RESULT_HUNT_AGAIN", "HUNT_RESULT_RANCH_OVER"
  ];
  for (const locale of ["zh-Hant", "zh-Hans", "en", "ja", "th", "vi"]) {
    setLocale(locale);
    for (const key of requiredKeys) {
      const value = uiText(key);
      assert.equal(typeof value, "string", `${locale} missing ${key}`);
      assert.notEqual(value, key, `${locale} fell back to raw key ${key}`);
      assert.ok(value.trim().length > 0, `${locale} empty ${key}`);
    }
  }
  setLocale("zh-Hant");
});
