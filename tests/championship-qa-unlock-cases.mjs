import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs";
import { applyQaUnlock, qaUnlockPlan, qaUnlockRequested, QA_UNLOCK_PARAMETER, QA_UNLOCK_VALUE }
  from "../src/championship/app/qaUnlock.js";
import { developerPresentation } from "../src/championship/app/vs2PresentationAuthority.js";
import { ARENA_RULE_SWITCHES, arenaAddress, loopbackSearchParams } from "../src/championship/presentation/originalRuntimeLocation.js";
import { listChampionshipGates } from "../src/championship/gate/gateCatalog.js";
import { isGateUnlocked } from "../src/championship/gate/gateAdmission.js";
import { BITS_WALLET_CAP, SHOP_RECORD_COUNT } from "../src/championship/shop/shopCatalog.js";
import { createChampionshipStandaloneApp } from "../src/championship/app/championshipStandaloneApp.js";
import { TAMER_RANK_TABLE_LAST_INDEX } from "../src/championship/cage/cageCatalog.js";
import { TITLE_EVENT_SCAN_LIMIT } from "../src/championship/battle/titleEventSchedule.js";

const LOCAL = { hostname: "127.0.0.1" };

test("the acceptance grant is off unless the address asks for it by name", () => {
  for (const search of ["", "?", "?presentation=developer", "?qa", "?qa=", "?qa=1", "?qa=UNLOCK",
    "?unlock=qa", "?x=qa%3Dunlock", null, undefined, 42, {}]) {
    assert.equal(qaUnlockRequested(search, LOCAL), false, `refused: ${String(search)}`);
  }
  assert.equal(qaUnlockRequested(`?${QA_UNLOCK_PARAMETER}=${QA_UNLOCK_VALUE}`, LOCAL), true);
  assert.equal(qaUnlockRequested("?gateMode=fallback&qa=unlock", LOCAL), true);
});

test("the acceptance grant answers on this computer only; no public address has it", () => {
  for (const hostname of ["localhost", "127.0.0.1", "[::1]"]) {
    assert.equal(qaUnlockRequested("?qa=unlock", new URL(`http://${hostname}:8761/championship.html?qa=unlock`)), true, hostname);
  }
  for (const address of ["https://cyberpartnergame.com/championship.html", "https://www.cyberpartnergame.com/championship.html",
    "https://test.cyberpartnergame.com/championship.html", "https://orochi771127.github.io/championship-2026/championship.html",
    "https://localhost.example.com/", "https://127.0.0.1.example.com/", "http://192.168.1.20:8732/championship.html",
    "http://tauri.localhost/championship.html", "file:///C:/game/championship.html"]) {
    assert.equal(qaUnlockRequested("?qa=unlock", new URL(`${address}?qa=unlock`)), false, address);
  }
  // No location at all (or an unreadable one) is refused, not trusted.
  for (const location of [null, {}, { hostname: "" }, "not an address"]) {
    assert.equal(qaUnlockRequested("?qa=unlock", location), false, `refused: ${JSON.stringify(location)}`);
  }
});

test("without an address given, the check reads the page's own", () => {
  const page = globalThis.location;
  try {
    for (const [address, granted] of [["https://cyberpartnergame.com/championship.html?qa=unlock", false], ["http://127.0.0.1:8761/championship.html?qa=unlock", true]]) {
      globalThis.location = new URL(address);
      assert.equal(qaUnlockRequested(globalThis.location.search), granted, address);
    }
  } finally { if (page === undefined) delete globalThis.location; else globalThis.location = page; }
  assert.equal(qaUnlockRequested("?qa=unlock"), false, "a runtime without an address is refused");
});

test("the grant is derived from the gate catalog, so it cannot drift below what the gates need", () => {
  const gates = listChampionshipGates();
  const plan = qaUnlockPlan(gates);
  assert.equal(plan.gateCount, gates.length);
  assert.equal(plan.bits, BITS_WALLET_CAP);
  // The real check: every gate in the catalog must read as unlocked under the
  // plan. A catalog that adds a harder gate fails here rather than silently
  // leaving a tester unable to reach it.
  for (const gate of gates) {
    assert.equal(
      isGateUnlocked(gate, { tamerRank: plan.tamerRank, battleBadges: [...plan.battleBadges] }),
      true,
      `${gate.gateId} must be reachable under the acceptance grant`
    );
  }
  // Owner asks for the full rank/title set, not merely gate prerequisites.
  assert.equal(plan.tamerRank, TAMER_RANK_TABLE_LAST_INDEX);
  assert.deepEqual([...plan.battleBadges], Array.from({ length: TITLE_EVENT_SCAN_LIMIT }, (_, i) => i));
  assert.equal(plan.bits >= Math.max(...gates.map((g) => g.entranceFeeBits)), true);
});

test("missing gates still grant the known full rank and ordinary title set", () => {
  for (const input of [[], null, undefined, "gates", [null, {}]]) {
    const plan = qaUnlockPlan(input);
    assert.equal(plan.tamerRank, TAMER_RANK_TABLE_LAST_INDEX);
    assert.equal(plan.battleBadges.length, TITLE_EVENT_SCAN_LIMIT);
  }
});

test("the grant goes through the application's own seams and reports what it did", () => {
  const calls = [];
  const app = {
    getShopFrame: () => ({ bits: 250 }),
    creditBits(amount) { calls.push(["creditBits", amount]); return { bits: 250 + amount }; },
    setTamerRank(rank) { calls.push(["setTamerRank", rank]); return rank; },
    setBattleBadges(badges) { calls.push(["setBattleBadges", badges]); return badges; }
  };
  const gates = [
    { gateId: "a", unlockKind: 0, unlockParameter: 0, entranceFeeBits: 0 },
    { gateId: "b", unlockKind: 1, unlockParameter: 8, entranceFeeBits: 4000 },
    { gateId: "c", unlockKind: 2, unlockParameter: 45, entranceFeeBits: 10 }
  ];
  const granted = applyQaUnlock(app, gates);
  assert.deepEqual(calls, [
    ["creditBits", BITS_WALLET_CAP - 250],
    ["setTamerRank", TAMER_RANK_TABLE_LAST_INDEX],
    ["setBattleBadges", [...qaUnlockPlan(gates).battleBadges]]
  ]);
  assert.equal(granted.bits, BITS_WALLET_CAP);
  assert.deepEqual(granted.failures, []);
});

test("a seam that refuses is reported, never thrown, so a QA convenience cannot break a boot", () => {
  const app = {
    getShopFrame: () => ({ bits: 0 }),
    creditBits() { throw new Error("CHAMPIONSHIP_BATTLE_TRANSACTION_ACTIVE"); },
    setTamerRank() { throw new Error("INVALID_TAMER_RANK"); },
    setBattleBadges() { throw new Error("INVALID_BATTLE_BADGES"); }
  };
  const granted = applyQaUnlock(app, listChampionshipGates());
  assert.equal(granted.failures.length, 3);
  assert.equal(granted.bits, null);
});

test("the grant is reachable only from the one guarded call site", () => {
  const main = fs.readFileSync("src/championship/app/main.js", "utf8");
  // Exactly one call, and it sits behind the request check.
  assert.equal((main.match(/applyQaUnlock\(/g) ?? []).length, 1);
  // The repository stores these files with CRLF, so the guard check is written
  // against whitespace rather than a bare newline.
  // The exact call: no second argument, so the host is always the page's own address and never one written in here.
  assert.match(main, /if \(!qaUnlockRequested\(globalThis\.location\?\.search \?\? ""\)\) return;\s+const granted = applyQaUnlock\(/);
  assert.equal((main.match(/qaUnlockRequested\(/g) ?? []).length, 1);
  // No other source file may reach it, so the grant cannot acquire a second,
  // unguarded entry point.
  const offenders = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = `${dir}/${entry.name}`;
      if (entry.isDirectory()) { walk(full); continue; }
      if (!entry.name.endsWith(".js")) continue;
      if (full.endsWith("app/qaUnlock.js") || full.endsWith("app/main.js")) continue;
      if (fs.readFileSync(full, "utf8").includes("qaUnlock")) offenders.push(full);
    }
  };
  walk("src");
  assert.deepEqual(offenders, []);
});

test("full QA grant survives real app settlement, repeated entry and Save/Continue", async () => {
  const data = new Map();
  const storage = { getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, v), removeItem: k => data.delete(k) };
  const create = () => createChampionshipStandaloneApp({ storage, locks: null,
    catalog: JSON.parse(fs.readFileSync('src/data/championship/catalogs/creature-species.r1.json')),
    cages: JSON.parse(fs.readFileSync('docs/contracts/championship/raising-home-presentation.v1.json')).cages });
  const app = create();
  let restored;
  try {
    await app.newGame();
    // The setter must reject anything the sole save schema cannot retain.
    for (const invalid of [[62], [-1], [1.2], Array(1), Array(63).fill(0)]) {
      assert.throws(() => app.setBattleBadges(invalid), /INVALID_BATTLE_BADGES/);
      assert.deepEqual(app.getBattleBadges(), []);
    }
    app.setTamerRank(10); // Legacy states may exceed the table's final rank.
    app.setBattleBadges([61]); // Existing tutorial flag must also be preserved.
    const granted = applyQaUnlock(app, listChampionshipGates());
    assert.deepEqual(granted.failures, []);
    assert.equal(app.getTamerRank(), 10);
    assert.deepEqual(app.getBattleBadges(), Array.from({ length: 62 }, (_, i) => i));
    assert.equal(app.getShopFrame().listings.length, SHOP_RECORD_COUNT, 'all 118 shop records are available');
    app.advanceClock({ units: 19 * 1440 * 400 });
    app.openBattle();
    const before = app.getTitleProgress();
    let observerChecks = 0;
    const off = app.subscribeShop(() => {
      assert.throws(() => app.setBattleBadges([]), /CHAMPIONSHIP_BATTLE_TRANSACTION_ACTIVE/);
      assert.throws(() => app.setTamerRank(0), /CHAMPIONSHIP_BATTLE_TRANSACTION_ACTIVE/);
      observerChecks++;
    });
    const entered = await app.enterMatch({ attemptId: 'battle:1', recordIndex: 0, mode: 1, battleType: 0 });
    assert.equal(entered.ok, true);
    const result = { attemptId: 'battle:1', ended: true, matchIndex: 0, mode: 1, battleType: 0, outcomeEntries: [1] };
    assert.equal(app.finishMatch({ ...result, matchIndex: 1 }).ok, false);
    assert.deepEqual(app.getTitleProgress(), before, 'refused settlement preserves granted progression');
    assert.equal(app.finishMatch(result).ok, true);
    assert.equal(app.finishMatch(result).duplicate, true);
    off();
    assert.equal(observerChecks, 3, 'debit, reward and progression publication');
    assert.deepEqual(app.getBattleBadges(), granted.battleBadges);
    assert.equal(app.getTitleProgress().record.battles, before.record.battles + 1);
    app.exitBattle();
    assert.deepEqual(applyQaUnlock(app, listChampionshipGates()).failures, []);
    assert.equal(app.save().phase, 'SAVED');
    restored = create();
    await restored.continueGame();
    assert.equal(restored.getTamerRank(), 10);
    assert.deepEqual(restored.getBattleBadges(), granted.battleBadges);
    assert.deepEqual(restored.getTitleProgress(), app.getTitleProgress());
    assert.equal(data.size, 1);
  } finally { await restored?.dispose(); await app.dispose(); }
});

// Owner 2026-12-20: easy rivals still pay in full and the original fast clock raises a partner many times faster, so
// both switches answer on this computer only, like the grant above. main.js cannot be loaded in Node: the text is pinned.
test("?arenaAi and ?clock=native are read in one place each, behind the same loopback check", () => {
  const main = fs.readFileSync(new URL("../src/championship/app/main.js", import.meta.url), "utf8");
  assert.ok(main.includes('aiDifficultyParam: isOriginalLoopbackLocation() ? arenaParams.get("arenaAi") : null,'));
  assert.equal((main.match(/["']arenaAi["']/g) ?? []).length, 1);
  assert.ok(main.includes('clockPolicy: isOriginalLoopbackLocation() && new URLSearchParams(location.search).get("clock") === "native" ? "NATIVE" : "REALTIME_V1"'));
  assert.equal((main.match(/get\(["']clock["']\)/g) ?? []).length, 1);
  assert.equal((main.match(/clockPolicy:/g) ?? []).length, 1);
});

// Owner 2026-12-20: the developer view's cage editor has keys that set the tamer rank, and the save keeps it.
test("?presentation=developer answers on this computer only, and every screen asks the one check", () => {
  for (const href of ["http://127.0.0.1:8761/championship.html", "http://localhost:8761/", "http://[::1]:8761/"]) {
    assert.equal(developerPresentation(new URL("?presentation=developer", href)), true, href);
    for (const search of ["", "?presentation=player", "?presentation=DEVELOPER", "?developer"])
      assert.equal(developerPresentation(new URL(search || "?", href)), false, `${href} ${search}`);
  }
  for (const href of ["https://cyberpartnergame.com/championship.html", "https://www.cyberpartnergame.com/", "https://test.cyberpartnergame.com/championship.html",
    "https://orochi771127.github.io/championship-2026/championship.html", "https://localhost.example.com/", "http://192.168.1.20:8761/"])
    assert.equal(developerPresentation(new URL("?presentation=developer", href)), false, href);
  for (const location of [undefined, null, {}, { search: "?presentation=developer" }]) assert.equal(developerPresentation(location), false);
  // No screen reads the parameter itself, and none hands the check an address. The analytics core only uses it to leave a device out.
  const root = new URL("../src/championship/", import.meta.url), readers = [], calls = [];
  for (const entry of fs.readdirSync(root, { recursive: true })) {
    const path = String(entry).replaceAll("\\", "/");
    if (!path.endsWith(".js") || path.includes("_bundled")) continue;
    const text = fs.readFileSync(new URL(path, root), "utf8");
    if (/get\(\s*["'`]presentation["'`]\s*\)/.test(text)) readers.push(path);
    if (path !== "app/vs2PresentationAuthority.js") for (const call of text.match(/developerPresentation\([^)]*\)/g) ?? []) calls.push(`${path} ${call}`);
  }
  assert.deepEqual(readers.sort(), ["app/vs2PresentationAuthority.js", "online/playerAnalyticsCore.js"]);
  assert.equal(calls.length, 9, calls.join(", "));
  for (const call of calls) assert.match(call, / developerPresentation\(\)$/);
  // The three screens with modes take theirs from the check, and the rank keys are drawn in the developer mode alone.
  for (const name of ["vs2Screens.js", "vs3Screens.js", "vs4Screens.js"]) {
    const text = fs.readFileSync(new URL(`app/${name}`, root), "utf8");
    assert.ok(text.includes("return developerPresentation() ? VS2_PRESENTATION_MODES.DEVELOPER : VS2_PRESENTATION_MODES.PLAYER;"), name);
  }
  const cageEditor = fs.readFileSync(new URL("app/vs4Screens.js", root), "utf8");
  assert.match(cageEditor, /if \(mode === VS2_PRESENTATION_MODES\.DEVELOPER\) census\.append\(down, rankLabel, up\);\s+else census\.append\(rankLabel\);/);
  assert.equal((cageEditor.match(/intents\.setTamerRank\(/g) ?? []).length, 2);
});

const PUBLIC_PAGES = ["https://cyberpartnergame.com/championship.html", "https://www.cyberpartnergame.com/", "https://test.cyberpartnergame.com/championship.html",
  "https://orochi771127.github.io/championship-2026/championship.html", "https://localhost.example.com/", "http://192.168.1.20:8761/"];
const LOCAL_PAGES = ["http://127.0.0.1:8761/championship.html", "http://localhost:8761/", "http://[::1]:8761/"];

// Owner 2026-12-20 「都關掉」: on the official site ?mode= opened three hidden modes that pay, ?relay3v3=classic gave a rank 9
// tamer "normal" rivals, ?arenaSeed= replayed one match and the ?battle…= switches changed the battle rules.
test("the battle and arena switches are read on this computer only", () => {
  const query = "?battleAi=original&arenaSeed=19";
  for (const href of LOCAL_PAGES) assert.equal(loopbackSearchParams(new URL(query, href)).get("arenaSeed"), "19", href);
  assert.equal(loopbackSearchParams({ protocol: "http:", hostname: "127.0.0.1", search: query }).get("battleAi"), "original");
  for (const href of PUBLIC_PAGES) assert.equal(String(loopbackSearchParams(new URL(query, href))), "", href);
  for (const location of [undefined, null, {}, { search: query }, query]) assert.equal(String(loopbackSearchParams(location)), "");
});

test("the arena gets the address as it is on this computer, and without its rule switches anywhere else", () => {
  const query = "?arenaQa=1&mode=SURVIVAL&relay3v3=classic&relaySide=left&moveSystem=legacy&mode=HARBOR&vfxOriginal=off";
  for (const href of LOCAL_PAGES) assert.equal(arenaAddress(new URL(query + "#x", href)), new URL(query + "#x", href).href);
  for (const href of PUBLIC_PAGES) {
    const out = new URL(arenaAddress(new URL(query, href))), page = new URL(href);
    assert.deepEqual([...out.searchParams.keys()], ["arenaQa", "vfxOriginal"], href);
    assert.equal(out.origin + out.pathname, page.origin + page.pathname);
    // Spelled in another way: an escaped key, and a question mark inside the hash (the arena reads from the first "?").
    for (const other of ["?%6Dode=TOURNAMENT", "#?mode=TOURNAMENT", "?arenaQa=1#?relay3v3=classic"])
      assert.doesNotMatch(arenaAddress(new URL(other, href)), /mode|relay3v3|TOURNAMENT|classic|#/i, `${href} ${other}`);
  }
  for (const location of [undefined, null, {}]) assert.equal(arenaAddress(location), undefined);
  // Every address key the arena screen reads is on the list; relayLayout only turns the map of the hidden modes.
  const screen = fs.readFileSync(new URL("../src/championship/app/dataArenaScreen.js", import.meta.url), "utf8");
  const reads = [...screen.matchAll(/new URLSearchParams\([^)]*\)\.get\("(\w+)"\)/g)].map((m) => m[1]);
  assert.equal(screen.split("new URLSearchParams").length - 1, reads.length, "a reader this pattern does not see");
  const read = new Set(reads);
  read.delete("relayLayout");
  assert.deepEqual([...read].sort(), [...ARENA_RULE_SWITCHES].sort());
});

test("main.js reads the battle and arena switches through the two rules", () => {
  const main = fs.readFileSync(new URL("../src/championship/app/main.js", import.meta.url), "utf8");
  assert.match(main, /const LOCAL_BATTLE_PARAMS = loopbackSearchParams\(\);/);
  const keys = ["battleAi", "battleArt", "battleBurst", "battleCast", "battleFx", "battlePolicy", "battleTaxonomy"];
  assert.deepEqual([...main.matchAll(/LOCAL_BATTLE_PARAMS\.get\("(\w+)"\)/g)].map((m) => m[1]).sort(), keys);
  for (const key of [...keys, "arenaSeed"]) assert.equal(main.split(`get("${key}")`).length, 2, key);
  assert.match(main, /const seedParam = loopbackSearchParams\(\)\.get\("arenaSeed"\) \?\? "";/);
  assert.equal(main.split("await openDataArena({").length, 2);
  assert.equal(main.split("href: arenaAddress(),").length, 2);
});
