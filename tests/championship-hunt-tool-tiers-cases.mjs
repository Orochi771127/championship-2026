// HUNT_TOOL_TIERS_20261103 (OWNER_APPROVED_ADAPTATION): one shop card per hunt tool,
// upgraded in place (α -> β -> γ); ropes counted (/99) and spent one at a time when
// they snap; the three memory cards become one card with seven sizes.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

import { createShopRuntime } from "../src/championship/shop/shopRuntime.js";
import { HUNT_TOOL_FAMILIES, getHuntToolFamily, migrateHuntToolQuantities, ropeEmergencyBits } from "../src/championship/shop/huntToolTiers.js";
import { getShopRecord, SHOP_RECORD_COUNT } from "../src/championship/shop/shopCatalog.js";
import { createHuntInventory } from "../src/championship/hunt/loadout/huntInventory.js";
import { getHuntCatalogItem } from "../src/championship/hunt/loadout/huntEquipmentCatalog.js";
import { createHuntLoadout } from "../src/championship/hunt/loadout/huntLoadoutRuntime.js";
import { normalizeShopSlice } from "../src/championship/app/championshipStandaloneSave.js";
import { huntFamilyEntries, huntFamilyName } from "../src/championship/app/huntToolFamilyCards.js";
import { backpackSections } from "../src/championship/app/ranchBackpack.js";
import { createChampionshipStandaloneApp } from "../src/championship/app/championshipStandaloneApp.js";
import { nativeHuntToolSpecies } from "../src/championship/hunt/capture/nativeHuntToolRules.js";
import { createGateHuntPresentationSource } from "../src/championship/app/gateHuntPresentationSource.js";
import { createHuntFieldView } from "../src/championship/app/vs2Screens.js";
import { createHuntResultView } from "../src/championship/app/vs3Screens.js";
import { setLocale } from "../src/championship/text/locale.js";
import { uiText } from "../src/championship/text/uiText.js";

const ITEM = index => getShopRecord(index).productItemId;
const family = (shop, id) => shop.getFrame().huntFamilies.find(f => f.familyId === id);
function snapshotWith(rows, bits = 9_000_000) {
  const shop = createShopRuntime({ bits, allItemsVisible: true });
  const save = shop.toSave();
  const quantities = new Array(SHOP_RECORD_COUNT).fill(0);
  for (const [index, quantity] of Object.entries(rows)) quantities[index] = quantity;
  return { ...save, quantities, toolTiers: undefined };
}
const legacy = (rows, extra = {}) => {
  const { toolTiers, ...snapshot } = snapshotWith(rows);
  return createShopRuntime({ snapshot, allItemsVisible: true, ...extra });
};

test("every tiered hunt tool is one family; the shop's hunt tab shows each once", () => {
  assert.deepEqual(HUNT_TOOL_FAMILIES.map(f => f.kind).filter(k => k === "ROPE").length, 4);
  assert.equal(HUNT_TOOL_FAMILIES.filter(f => f.kind === "GEAR").length, 13);
  const rows = new Set(HUNT_TOOL_FAMILIES.flatMap(f => f.records));
  assert.equal(rows.size, HUNT_TOOL_FAMILIES.flatMap(f => f.records).length, "no row in two families");
  for (const f of HUNT_TOOL_FAMILIES) for (const r of f.records) assert.equal(getShopRecord(r).category, "HUNT_ITEMS");
  const shop = createShopRuntime({ bits: 100_000, allItemsVisible: true }), frame = shop.getFrame();
  const hunt = frame.listings.filter(row => row.category === "HUNT_ITEMS");
  assert.equal(hunt.length, 49);
  const cards = huntFamilyEntries(hunt, frame.huntFamilies);
  assert.equal(cards.length, 26, "49 rows become 18 family cards and 8 single tools");
  const names = cards.map(card => (card.family ? huntFamilyName(card.family) : card.row.shopRecordIndex));
  assert.equal(new Set(names).size, names.length);
  for (const forbidden of ["手槍 β", "捕捉繩 β", "記憶卡 64Ｇ"]) assert.ok(!names.includes(forbidden), forbidden);
});

test("an old save keeps what it held: ropes become 15 of the best tier, ammo moves to the top tier, the last card wins", () => {
  const shop = legacy({ 4: 1, 6: 1, 12: 1, 15: 1, 16: 19, 17: 3, 30: 6, 34: 10, 50: 1, 51: 1, 52: 1 });
  const save = shop.toSave();
  assert.equal(family(shop, "rope-swift").tier, 2);
  assert.equal(family(shop, "rope-swift").owned, 15);
  assert.deepEqual([4, 5, 6].map(i => save.quantities[i]), [0, 0, 15]);
  assert.equal(family(shop, "rope-clone").tier, 2);
  assert.equal(family(shop, "rope-ultimate").tier, 2);
  assert.equal(family(shop, "rope-tough").tier, -1);
  assert.equal(family(shop, "shot-pistol").tier, 1, "a held β makes the family β");
  assert.equal(family(shop, "shot-pistol").owned, 22, "19 α + 3 β, nothing lost");
  assert.deepEqual([16, 17].map(i => save.quantities[i]), [0, 22]);
  assert.equal(family(shop, "wire-magnet").tier, 0);
  assert.equal(family(shop, "wire-magnet").owned, 6);
  assert.deepEqual([50, 51, 52].map(i => save.quantities[i]), [0, 0, 1]);
  assert.equal(shop.memoryCardCapacityG(), 140);
  assert.deepEqual(save.toolTiers["memory-card"], 2);
  // A migrated save is never migrated twice.
  const again = createShopRuntime({ snapshot: save, allItemsVisible: true });
  assert.deepEqual(again.toSave(), save);
});

test("a gear upgrade is a one-time model fee, and every α unit moves up 1:1", () => {
  const shop = legacy({ 16: 19, 30: 6 });
  const bits = shop.getBits();
  const pistol = family(shop, "shot-pistol");
  assert.equal(pistol.next.tier, 1);
  assert.equal(pistol.next.bits, 300);
  const receipt = shop.upgradeHuntFamily("shot-pistol");
  assert.equal(receipt.ok, true);
  assert.equal(receipt.reason, "UPGRADED");
  assert.equal(shop.getBits(), bits - 300);
  assert.equal(family(shop, "shot-pistol").tier, 1);
  assert.equal(family(shop, "shot-pistol").owned, 19);
  assert.deepEqual([16, 17].map(i => shop.toSave().quantities[i]), [0, 19]);
  assert.equal(family(shop, "shot-pistol").next, null, "β is the top for gear");
  assert.equal(shop.upgradeHuntFamily("shot-pistol").reason, "MAX_TIER");
  // Refills now buy β at the β price.
  const refill = shop.refillHuntFamily("shot-pistol", 10);
  assert.equal(refill.cost, 10 * getShopRecord(17).unitPriceBits);
  assert.equal(family(shop, "shot-pistol").owned, 29);
  assert.equal(shop.refillHuntFamily("shot-pistol", 71).reason, "MAX_OWNED", "the cap is still 99");
  // The magnetic wire: 6 α become 6 β.
  shop.upgradeHuntFamily("wire-magnet");
  assert.equal(family(shop, "wire-magnet").owned, 6);
  assert.equal(family(shop, "wire-magnet").shopRecordIndex, 31);
});

test("ropes: buying a colour or a tier pays its row once and adds ten; single ropes refill cheaply", () => {
  const shop = createShopRuntime({ bits: 1_000_000, allItemsVisible: true });
  assert.equal(family(shop, "rope-swift").tier, 0, "the starting rope");
  assert.equal(family(shop, "rope-swift").owned, 15, "the starting 1/1 rope became 15");
  assert.equal(family(shop, "rope-swift").refillBits, 20);
  assert.equal(shop.refillHuntFamily("rope-tough", 1).reason, "TIER_LOCKED", "a colour is bought as a tier first");
  let receipt = shop.upgradeHuntFamily("rope-tough");
  assert.equal(receipt.cost, 9000);
  assert.equal(family(shop, "rope-tough").owned, 10);
  receipt = shop.upgradeHuntFamily("rope-swift");
  assert.equal(receipt.cost, 2500);
  assert.equal(family(shop, "rope-swift").tier, 1);
  assert.equal(family(shop, "rope-swift").owned, 25, "15 held + 10 new");
  assert.equal(family(shop, "rope-swift").refillBits, 35);
  receipt = shop.refillHuntFamily("rope-swift", 10);
  assert.equal(receipt.cost, 350);
  assert.equal(family(shop, "rope-swift").owned, 35);
  assert.deepEqual(HUNT_TOOL_FAMILIES.filter(f => f.kind === "ROPE").map(f => f.refillBits),
    [[20, 35, 50], [80, 110, 150], [200, 260, 320], [450, 600, 800]]);
  assert.equal(ropeEmergencyBits(getHuntToolFamily("rope-swift"), 0), 150, "five at one and a half times");
  // A refused emergency bundle never unlocks a colour for free.
  const poor = createShopRuntime({ bits: 0, allItemsVisible: true });
  assert.equal(poor.buyEmergencyRopes("rope-ultimate").reason, "INSUFFICIENT_FUNDS");
  assert.equal(family(poor, "rope-ultimate").tier, -1);
});

test("locked tiers stay locked until their own unlock", () => {
  const shop = createShopRuntime({ bits: 1_000_000 });
  const swift = family(shop, "rope-swift");
  assert.equal(swift.next.tier, 1);
  assert.equal(swift.next.unlocked, true, "捕捉繩 β is initially available");
  shop.upgradeHuntFamily("rope-swift");
  assert.equal(family(shop, "rope-swift").next.unlocked, false, "捕捉繩 γ needs battle badge 25");
  assert.equal(shop.upgradeHuntFamily("rope-swift").reason, "TIER_LOCKED");
  shop.setProgression({ battleBadges: [25] });
  assert.equal(shop.upgradeHuntFamily("rope-swift").ok, true);
});

test("the memory card: 60 -> 100 -> 140 G for bits (100 G at Rank 1 for 2,400 Bits), then 180 / 220 / 260 / 320 G for bits or test diamonds", () => {
  const rankCheck = createShopRuntime({ bits: 10_000 });
  assert.equal(rankCheck.memoryCardCapacityG(), 60);
  assert.equal(family(rankCheck, "memory-card").next.unlocked, false, "100 G requires Tamer Rank 1");
  assert.equal(family(rankCheck, "memory-card").next.unlock?.parameter, 1);
  rankCheck.setProgression({ tamerRank: 1 });
  assert.equal(family(rankCheck, "memory-card").next.unlocked, true, "100 G unlocks at Tamer Rank 1");
  assert.equal(family(rankCheck, "memory-card").next.bits, 2400);
  const shop = createShopRuntime({ bits: 9_999_999, allItemsVisible: true });
  assert.equal(shop.memoryCardCapacityG(), 60);
  const sizes = [], prices = [];
  while (family(shop, "memory-card").next) {
    const next = family(shop, "memory-card").next;
    prices.push([next.bits, next.diamonds]);
    const bits = shop.getBits();
    const currency = next.diamonds && sizes.length % 2 ? "DIAMONDS" : "BITS";
    assert.equal(shop.upgradeHuntFamily("memory-card", { currency }).ok, true);
    assert.equal(shop.getBits(), currency === "DIAMONDS" ? bits : bits - next.bits, "diamond sizes charge no bits here");
    sizes.push(shop.memoryCardCapacityG());
  }
  assert.deepEqual(sizes, [100, 140, 180, 220, 260, 320]);
  assert.deepEqual(prices, [[2400, null], [9850, null], [150000, 300], [350000, 500], [800000, 800], [1800000, 1200]]);
  assert.deepEqual([50, 51, 52].map(i => shop.toSave().quantities[i]), [0, 0, 1], "one card");
  assert.equal(shop.upgradeHuntFamily("memory-card").reason, "MAX_TIER");
  // The 64 G row cannot be bought on its own any more.
  assert.equal(shop.buy(51).ok, false);
});

test("the hunt inventory and loadout list one rope per colour and one item per tool", () => {
  const inventory = createHuntInventory({ entries: [{ itemId: ITEM(4), quantity: 1 }, { itemId: ITEM(6), quantity: 1 },
    { itemId: ITEM(13), quantity: 1 }, { itemId: ITEM(16), quantity: 20 }, { itemId: ITEM(17), quantity: 4 }] });
  createShopRuntime({ huntInventory: inventory, initialHuntInventory: inventory, allItemsVisible: true });
  const loadout = createHuntLoadout({ inventory });
  const ropes = loadout.listAvailableEquipment().find(c => c.equipmentClass === "ROPE");
  assert.deepEqual(ropes.items.map(i => [i.itemId, i.quantity]), [[ITEM(6), 15], [ITEM(13), 15]]);
  assert.equal(ropes.countable, true);
  const shots = loadout.listAvailableEquipment().find(c => c.equipmentClass === "SHOT");
  assert.deepEqual(shots.items.map(i => [i.itemId, i.quantity]), [[ITEM(17), 24]]);
  assert.equal(getHuntCatalogItem(ITEM(4)).maxOwned, 99);
});

test("the bag lists each family once, badged by tier, and the memory card by size", () => {
  const shop = legacy({ 4: 1, 5: 1, 16: 19, 17: 3, 50: 1, 51: 1, 52: 1 });
  shop.upgradeHuntFamily("memory-card");
  const hunt = backpackSections(shop.getFrame()).find(s => s.category === "HUNT_ITEMS").items;
  assert.deepEqual(hunt.map(i => i.name), ["捕捉繩 β", "手槍 β", "心核記憶卡 180 G"]);
  assert.deepEqual(hunt.map(i => i.tierBadge), [undefined, undefined, "Lv.4"], "the tier is in the name; the card wears its level");
});

test("the save keeps tiers and rope wear and refuses anything else under them", () => {
  const shop = legacy({ 4: 1, 16: 5 });
  shop.setRopeWear(ITEM(4), 0.4);
  const saved = shop.toSave();
  assert.equal(saved.ropeWear["rope-swift"], 400);
  const reloaded = createShopRuntime({ snapshot: saved, allItemsVisible: true });
  assert.equal(reloaded.getRopeWear(ITEM(4)), 0.4);
  reloaded.setRopeWear(ITEM(4), 1);
  assert.equal(reloaded.toSave().ropeWear, undefined, "a fresh rope is not stored");
  assert.deepEqual(normalizeShopSlice(JSON.parse(JSON.stringify(saved))).toolTiers, saved.toolTiers);
  const check = shopSlice => () => normalizeShopSlice(JSON.parse(JSON.stringify(shopSlice)));
  assert.throws(check({ ...saved, toolTiers: { "rope-swift": 3 } }), /INVALID_HUNT_TOOL_TIERS/);
  assert.throws(check({ ...saved, toolTiers: { "shot-laser": 0 } }), /INVALID_HUNT_TOOL_TIERS/);
  assert.throws(check({ ...saved, ropeWear: { "shot-pistol": 300 } }), /INVALID_ROPE_WEAR/);
});

// ---------------------------------------------------------------- the rope in a live hunt

const FRAME = 1000 * 560190 / 33513982;
const ROPE = n => `championship:2026:hunt-item:rope-${["i", "ii", "iii"][n] ?? String(n).padStart(2, "0")}`;
async function huntWith(ropes, options = {}) {
  const saved = new Map(), storage = { getItem: k => saved.get(k) ?? null, setItem: (k, v) => saved.set(k, v), removeItem: k => saved.delete(k) };
  const app = createChampionshipStandaloneApp({ storage, locks: null, catalog: JSON.parse(fs.readFileSync("src/data/championship/catalogs/creature-species.r1.json", "utf8")),
    cages: JSON.parse(fs.readFileSync("docs/contracts/championship/raising-home-presentation.v1.json", "utf8")).cages, rngClock: () => ({ hour: 13, minute: 20, second: 50 }),
    huntStartingInventory: [...ropes.map(n => ({ itemId: ROPE(n), quantity: 1 })), { itemId: "championship:2026:hunt-memory:card-32", quantity: 1 }], ...options });
  await app.newGame(); app.openGate(); app.selectGate(app.getGates().find(g => g.biomeId === "Grass").gateId); app.confirmGate();
  return { app };
}

test("the loadout ties on the best rope colour held", async () => {
  const { app } = await huntWith([0, 4, 11]);
  const rope = app.getHuntLoadout().getSelectedEquipment().find(s => s.equipmentClass === "ROPE");
  assert.equal(rope.itemId, ROPE(11), "究極繩 γ, not the starting 捕捉繩 α");
  assert.equal(rope.quantity, 15);
});

test("a live hunt: wear carries from pull to pull; a snap spends one rope and the next comes in fresh", async () => {
  const { app } = await huntWith([0]);
  await app.beginHunt();
  const runtime = app.getHuntRuntime();
  assert.equal(runtime.selectTool("ROPE"), true);
  const rope = () => runtime.getToolState().tools.find(t => t.id === "ROPE");
  assert.equal(rope().stock, 15);
  assert.equal(rope().wear, 1);
  const small = runtime.getWildCreatures().find(w => nativeHuntToolSpecies(w.speciesIndex).generation <= 3);
  const at = () => runtime.getWildCreatures().find(w => w.wildId === small.wildId);
  for (let i = 0; i <= 16; i++) {
    const p = at(), angle = (i / 16) * Math.PI * 2, x = p.worldX + 70 * Math.cos(angle), y = p.worldY - 10 + 70 * Math.sin(angle);
    if (i === 0) runtime.toolPointerDown(x, y); else runtime.toolPointerMove(x, y);
    runtime.tick(FRAME);
  }
  let p = at(); runtime.toolPointerUp(p.worldX + 70, p.worldY - 10);
  for (let i = 0; i < 40; i++) runtime.tick(FRAME);
  assert.equal(at().bound, true);
  const pull = distance => {
    const start = at(); runtime.toolPointerDown(start.worldX, start.worldY - 10); runtime.tick(FRAME);
    for (let i = 0; i < 30; i++) { const q = at(); runtime.toolPointerMove(q.worldX + distance, q.worldY - 10); runtime.tick(FRAME); }
    const q = at(); runtime.toolPointerUp(q.worldX + distance, q.worldY - 10); runtime.tick(FRAME);
  };
  pull(120);
  const worn = rope().wear;
  assert.ok(worn > 0 && worn < 1, `the rope wore without snapping (${worn})`);
  assert.equal(rope().stock, 15, "no snap, no rope spent");
  assert.equal(app.getShopFrame().huntFamilies.find(f => f.familyId === "rope-swift").wear, Math.round(worn * 1000) / 1000);
  pull(160);
  assert.ok(rope().wear < worn, "the next pull starts as worn as the last one ended");
  // Pull far past the snap distance.
  p = at(); runtime.toolPointerDown(p.worldX, p.worldY - 10); runtime.tick(FRAME);
  runtime.toolPointerMove(p.worldX + 500, p.worldY); runtime.tick(FRAME); runtime.tick(FRAME);
  assert.equal(runtime.getToolState().notice, "ROPE_REPLACED");
  assert.equal(rope().stock, 14, "the snapped rope is spent");
  assert.equal(rope().wear, 1, "the next rope is fresh");
  assert.equal(rope().swapping, true);
  assert.equal(rope().overheatSeconds, 0, "tying on the next rope is no cooldown");
  runtime.toolPointerUp(p.worldX + 500, p.worldY);
  for (let i = 0; i < 16; i++) runtime.tick(FRAME);
  assert.equal(rope().swapping, false, "0.25 s later the next rope is ready");
  assert.equal(app.getShopFrame().quantities?.[4] ?? app.getShopFrame().huntFamilies[0].owned, 14);
  assert.equal(app.savePort.getStatus().phase, "DIRTY", "the spent rope goes to the save");
});

test("the last rope of a colour snaps into the next colour; with none left the rope key sells five", async () => {
  // Fifteen lassos on one scripted partner need it to stay within rope reach of the opening camera, so this
  // case keeps the native entry positions (HUNT_SPAWN_SPREAD_20261110 moves the partner it was scripted on).
  const { app } = await huntWith([0, 3], { huntSpawnSpread: false });
  await app.beginHunt();
  const runtime = app.getHuntRuntime();
  const tool = () => runtime.getToolState().tools.find(t => t.id === "ROPE");
  assert.equal(tool().itemId, ROPE(3), "強力繩 was tied on first");
  assert.equal(tool().spares, 1);
  assert.equal(runtime.selectTool("ROPE"), true);
  const small = runtime.getWildCreatures().find(w => nativeHuntToolSpecies(w.speciesIndex).generation <= 3);
  const at = () => runtime.getWildCreatures().find(w => w.wildId === small.wildId);
  // HUNT_WILD_FLEE_20261221: a snapped partner runs for a cave and may come out standing on the far mouth, where a
  // lasso sends it straight back in untied (the player's answer is a wire or meat at the mouth). This case counts
  // ropes, so it snaps the moment the lasso ties on, and waits out a cave passage before it throws.
  const snapOnce = () => {
    for (let i = 0; i < 30 || at()?.passage || !at(); i++) { if (i > 600) return null; runtime.tick(FRAME); }
    for (let i = 0; i <= 16; i++) {
      const p = at(); if (!p) return null;
      const angle = (i / 16) * Math.PI * 2, x = p.worldX + 70 * Math.cos(angle), y = p.worldY - 10 + 70 * Math.sin(angle);
      if (i === 0) runtime.toolPointerDown(x, y); else runtime.toolPointerMove(x, y);
      runtime.tick(FRAME);
    }
    let p = at(); if (!p) return null;
    runtime.toolPointerUp(p.worldX + 70, p.worldY - 10);
    for (let i = 0; i < 40 && !at()?.bound; i++) runtime.tick(FRAME);
    if (!at()?.bound || at().passage) return null;
    p = at(); runtime.toolPointerDown(p.worldX, p.worldY - 10); runtime.tick(FRAME);
    runtime.toolPointerMove(p.worldX + 500, p.worldY); runtime.tick(FRAME); runtime.tick(FRAME);
    const notice = runtime.getToolState().notice;
    runtime.toolPointerUp(p.worldX + 500, p.worldY); runtime.tick(FRAME);
    return notice;
  };
  const notices = [];
  for (let tries = 0; tries < 60 && tool().itemId === ROPE(3); tries++) { const n = snapOnce(); if (n) notices.push(n); }
  assert.equal(notices.length, 15, "fifteen snaps spend fifteen ropes");
  assert.deepEqual(notices.slice(0, 14), new Array(14).fill("ROPE_REPLACED"));
  assert.equal(notices[14], "ROPE_SWITCHED", "the last one hands over to the next colour");
  assert.equal(tool().itemId, ROPE(0));
  assert.equal(tool().stock, 15);
  assert.equal(tool().exhausted, false);
  // Snap every 捕捉繩 too: the rope key turns into the emergency refill.
  let last = null;
  for (let tries = 0; tries < 60 && tool().stock > 0; tries++) last = snapOnce() ?? last;
  assert.equal(last, "ROPE_EXHAUSTED");
  assert.equal(tool().exhausted, true);
  assert.equal(tool().enabled, false, "no rope to throw");
  assert.equal(tool().emergencyBits, ropeEmergencyBits(getHuntToolFamily("rope-swift"), 0));
  // With no bits nothing is sold; with bits the rope key sells five of the rope in hand.
  assert.equal(app.buyEmergencyHuntRopes().reason, "INSUFFICIENT_FUNDS");
  app.creditBits(1000);
  const receipt = app.buyEmergencyHuntRopes();
  assert.equal(receipt.ok, true);
  assert.equal(receipt.cost, 150);
  assert.equal(tool().stock, 5);
  assert.equal(tool().exhausted, false);
  assert.equal(runtime.selectTool("ROPE"), true, "the hunt goes on");
});

// ---- Batch 8 (HUNT_MULTI_CATCH_20261227 + HUNT_RESULT_UX_20261227) ----
// Batch 8 (HUNT_MULTI_CATCH_20261227 + HUNT_RESULT_UX_20261227):
// 1. Starting Memory Card holds 60 G (3 early wilds); Lv.1 100 G unlocks at Rank 1 for 2,400 Bits.
// 2. Permanent Hunt Field Memory Card capacity HUD displays live catch count & G without needing MEMORY_CHECKER.
// 3. Hunt Result Trophy Card flow: harvest plate, safe 1-click auto-fuse (protects S/UR/NEW/ELITE/ANCESTOR & keeps comboBits),
//    inline direct fuse/release, collapsible HOME roster, and "Confirm & Hunt Again".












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
      toggleHuntResultLock: (k) => { calls.push(["lock", k]); return { ok: true, key: k, locked: true }; },
      autoFuseSafeHuntCatches: () => { calls.push(["autoFuse"]); return { ok: true, fusedCount: 1, totalExp: 680 }; }
    }
  };
  const afterCalls = [];
  const view = createHuntResultView({ root, source, onAfterConfirm: (target, meta) => afterCalls.push([target, meta]) });

  // Harvest plate shows 3 catches, +420 bits, +185 EXP, and Safe Quick Fuse for ONLY the 1 safe row (w-2)
  assert.equal(root.querySelector(".cm-vs2-result__harvest-title").textContent, "南峽谷 · 熔岩荒原");
  assert.equal(root.querySelector(".cm-vs2-result__harvest-pill").textContent, "帶回 3 隻");
  const statVals = root.querySelectorAll(".cm-vs2-result__stat-val").map((n) => n.textContent);
  assert.deepEqual(statVals, ["3", "+420", "+185"]);
  const autoFuseBtn = root.querySelector("[data-auto-fuse-safe]");
  assert.match(autoFuseBtn.textContent, /安全速融（1）/);

  // Legacy data-fuse-key count MUST remain 0 before clicking footer "融合"
  assert.equal(root.querySelectorAll("[data-fuse-key]").length, 0);

  // Clicking Safe Quick Fuse invokes autoFuseSafeHuntCatches
  autoFuseBtn.click();
  assert.deepEqual(calls.at(-1), ["autoFuse"]);
  assert.equal(root.querySelector(".cm-vs2-footer").inert, true, "a second tap must not reach the key that slides into its place");

  // Streamlined Trophy Cards have 1-tap Lock buttons (no duplicate per-card fuse/release spam)
  const lockBtns = root.querySelectorAll("[data-card-lock]");
  assert.equal(lockBtns.length, 3);
  lockBtns[0].click();
  assert.deepEqual(calls.at(-1), ["lock", "card:w-1"]);
  assert.equal(root.querySelectorAll('[data-card-action="fuse"]').length, 0);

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
    "FIRST_PARTNER_STAYS", "DEPARTURE_KICKER_FIRST", "DEPARTURE_NOTE_FIRST",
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

