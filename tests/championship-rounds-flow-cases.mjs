import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { createChampionshipStandaloneApp } from "../src/championship/app/championshipStandaloneApp.js";
import { CHAMPIONSHIP_MODERN_SAVE_KEY } from "../src/championship/app/championshipStandaloneSave.js";
import { createNativeChampionshipRun, NATIVE_CHAMPIONSHIP_CATEGORIES } from "../src/championship/battle/nativeChampionshipRounds.js";
import { championshipUnlockProgress, createNativeTitleProgress, openChampionshipByTitles, toggleNativeChampionshipRegistration } from "../src/championship/battle/nativeTitleProgression.js";
import { titleEventAt } from "../src/championship/battle/titleEventSchedule.js";
import { projectWeeklyRaisingCalendar, WEEKLY_CHAMPIONSHIP } from "../src/championship/time/weeklyTitleSchedule.js";
import { BATTLE_OUTCOME_TEAM_ZERO_AHEAD, BATTLE_OUTCOME_TEAM_ONE_AHEAD } from "../src/championship/battle/battleOutcome.js";

// OVL19 0210E280: on the ordinary battle types a round is won on verdict 4.
const WON = { verdict: BATTLE_OUTCOME_TEAM_ZERO_AHEAD };
const LOST = { verdict: BATTLE_OUTCOME_TEAM_ONE_AHEAD };

const catalog = JSON.parse(fs.readFileSync("src/data/championship/catalogs/creature-species.r1.json", "utf8"));
const presentation = JSON.parse(fs.readFileSync("docs/contracts/championship/raising-home-presentation.v1.json", "utf8"));
const rounds = JSON.parse(fs.readFileSync("docs/research/CHAMPIONSHIP_ROUNDS_2026-09-10.json", "utf8"));

function memoryStorage() {
  const data = new Map();
  return {
    getItem(key) { return data.get(key) ?? null; },
    setItem(key, value) { data.set(key, String(value)); },
    removeItem(key) { data.delete(key); },
    keys() { return [...data.keys()]; }
  };
}

const appFor = (storage) => createChampionshipStandaloneApp({
  storage, locks: null, catalog, cages: presentation.cages, now: () => "2026-09-05T10:00:00.000Z"
});

/**
 * A save that has already reached the stage a tournament needs. Winning through
 * sixty-one title matches is the normal route and is covered elsewhere; this
 * suite is about what happens once a run is open.
 */
async function appAtStage(storage, { stage, entry = 1, worldEntry = 0, run } = {}) {
  const seed = appFor(storage);
  await seed.newGame();
  seed.save();
  const save = JSON.parse(storage.getItem(CHAMPIONSHIP_MODERN_SAVE_KEY));
  save.progression.nativeTitles = { ...save.progression.nativeTitles, championship: { stage, entry, worldEntry } };
  if (run !== undefined) save.progression.championshipRun = run;
  storage.setItem(CHAMPIONSHIP_MODERN_SAVE_KEY, JSON.stringify(save));
  const app = appFor(storage);
  await app.continueGame();
  return app;
}

test("the descriptor rounds and prizes the port ships are the ones the ROM table holds", () => {
  assert.equal(NATIVE_CHAMPIONSHIP_CATEGORIES[0].rounds, rounds.descriptors.championship.rounds);
  assert.equal(NATIVE_CHAMPIONSHIP_CATEGORIES[0].prize, rounds.descriptors.championship.prize);
  assert.equal(NATIVE_CHAMPIONSHIP_CATEGORIES[1].rounds, rounds.descriptors.world.rounds);
  assert.equal(NATIVE_CHAMPIONSHIP_CATEGORIES[1].prize, rounds.descriptors.world.prize);
});

test("a tournament refuses to open until its stage is reached and its entry is taken", async () => {
  const fresh = appFor(memoryStorage());
  await fresh.newGame();
  assert.deepEqual(fresh.getChampionshipCategories().map((c) => c.unlocked), [false, false]);
  assert.equal(fresh.beginChampionship(0).reason, "CHAMPIONSHIP_LOCKED");
  assert.equal(fresh.getChampionshipRun(), null);

  const unentered = await appAtStage(memoryStorage(), { stage: 1, entry: 0 });
  assert.equal(unentered.beginChampionship(0).reason, "CHAMPIONSHIP_NOT_ENTERED");
  // WORLD_LATER_20261224: the World tournament waits for its multiplayer version, whatever the stage.
  assert.equal(unentered.beginChampionship(1).reason, "WORLD_NOT_OPEN");
  assert.equal(unentered.beginChampionship(7).reason, "UNKNOWN_CATEGORY");
});

test("a clean sweep pays the descriptor prize once and moves the championship stage", async () => {
  const app = await appAtStage(memoryStorage(), { stage: 1 });
  const wallet = app.getShopFrame().bits;
  const opened = app.beginChampionship(0);
  assert.equal(opened.ok, true);
  assert.equal(opened.run.totalRounds, 3);
  assert.equal(app.beginChampionship(0).reason, "CHAMPIONSHIP_ALREADY_RUNNING");

  for (let round = 0; round < 3; round += 1) {
    const run = app.getChampionshipRun();
    assert.equal(run.round, round);
    assert.equal(run.finalRound, round === 2);
    const drawn = app.drawChampionshipOpponent();
    assert.equal(drawn.ok, true);
    assert.equal(drawn.opponent.round, round);
    assert.equal(drawn.opponent.poolSize, NATIVE_CHAMPIONSHIP_CATEGORIES[0].poolSizes[round]);
    assert.ok(drawn.opponent.index < drawn.opponent.poolSize);
    const recorded = app.recordChampionshipRound(WON);
    assert.equal(recorded.won, true);
    assert.equal(recorded.complete, round === 2);
  }
  assert.equal(app.drawChampionshipOpponent().reason, "CHAMPIONSHIP_ALREADY_ENDED");

  const settled = app.settleChampionship();
  assert.equal(settled.ok, true);
  assert.equal(settled.payable, true);
  assert.equal(settled.prize, 50000);
  assert.deepEqual([...settled.flags], [1, 1, 1]);
  assert.equal(settled.championship.stage, 2);
  assert.equal(app.getShopFrame().bits, wallet + 50000);
  assert.equal(app.getChampionshipRun(), null);
  assert.equal(app.settleChampionship().reason, "NO_CHAMPIONSHIP_RUNNING");
  // WORLD_LATER_20261224: the World tournament stays shut and says why.
  assert.deepEqual(app.getChampionshipCategories().map((c) => [c.unlocked, c.soon]), [[true, false], [false, true]]);
});

test("a lost round ends the run where it stands and pays nothing", async () => {
  const app = await appAtStage(memoryStorage(), { stage: 1 });
  const wallet = app.getShopFrame().bits;
  app.beginChampionship(0);
  assert.equal(app.recordChampionshipRound(WON).complete, false);
  const lost = app.recordChampionshipRound(LOST);
  assert.equal(lost.won, false);
  assert.equal(lost.complete, true);
  assert.equal(lost.payable, false);
  assert.equal(app.recordChampionshipRound(WON).reason, "CHAMPIONSHIP_ALREADY_ENDED");

  const settled = app.settleChampionship();
  assert.equal(settled.ok, true);
  assert.equal(settled.payable, false);
  assert.equal(settled.prize, 0);
  assert.deepEqual([...settled.flags], [1, 0]);
  assert.equal(app.getShopFrame().bits, wallet);
  // The stage only moves on a clean sweep.
  assert.equal(settled.championship.stage, 1);
});

test("a run survives Save and Continue, and settles on the other side", async () => {
  const storage = memoryStorage();
  const app = await appAtStage(storage, { stage: 1 });
  app.beginChampionship(0);
  app.recordChampionshipRound(WON);
  app.save();

  const resumed = appFor(storage);
  await resumed.continueGame();
  const run = resumed.getChampionshipRun();
  assert.equal(run.category, 0);
  assert.equal(run.round, 1);
  assert.deepEqual([...run.flags], [1]);
  assert.equal(run.continues, true);

  resumed.recordChampionshipRound(WON);
  resumed.recordChampionshipRound(WON);
  const settled = resumed.settleChampionship();
  assert.equal(settled.payable, true);
  assert.equal(settled.prize, 50000);
});

test("nobody enters the World tournament yet, but a run already under way still ends and pays", async () => {
  const shut = await appAtStage(memoryStorage(), { stage: 2, entry: 0, worldEntry: 1 });
  assert.equal(shut.beginChampionship(0).reason, "CHAMPIONSHIP_NOT_ENTERED");
  assert.equal(shut.beginChampionship(1).reason, "WORLD_NOT_OPEN");
  assert.equal(shut.getChampionshipRun(), null);
  const app = await appAtStage(memoryStorage(), { stage: 2, entry: 0, worldEntry: 1, run: createNativeChampionshipRun(1) });
  assert.equal(app.getChampionshipRun().totalRounds, 5);
  for (let round = 0; round < 5; round += 1) {
    assert.equal(app.drawChampionshipOpponent().opponent.poolSize,
      NATIVE_CHAMPIONSHIP_CATEGORIES[1].poolSizes[round]);
    app.recordChampionshipRound(WON);
  }
  const settled = app.settleChampionship();
  assert.equal(settled.prize, 300000);
  assert.equal(settled.championship.stage, 3);
});

test("a tournament won before pays nothing the second time (REWARD_LOOPHOLES_20261221)", async () => {
  // The first win of each tournament still pays: the two tests above.
  const sweep = (app, category, rounds) => {
    assert.equal(app.beginChampionship(category).ok, true);
    let last = null;
    for (let round = 0; round < rounds; round += 1) last = app.recordChampionshipRound(WON);
    return last;
  };
  const app = await appAtStage(memoryStorage(), { stage: 2, entry: 1 });
  assert.deepEqual(app.getChampionshipCategories().map((c) => c.won), [true, false]);
  const wallet = app.getShopFrame().bits, tickets = app.getCyberGachaFrame().tickets;
  const lastRound = sweep(app, 0, 3);
  assert.deepEqual([lastRound.complete, lastRound.swept, lastRound.payable], [true, true, false]);
  const run = app.getChampionshipRun();
  assert.deepEqual([run.prizeOwed, run.swept, run.payable], [false, true, false]);
  const settled = app.settleChampionship();
  assert.deepEqual([settled.ok, settled.swept, settled.payable, settled.prize, settled.talentBits, settled.gachaTickets],
    [true, true, false, 0, 0, 0]);
  assert.equal(settled.championship.stage, 2);
  assert.equal(app.getShopFrame().bits, wallet);
  assert.equal(app.getCyberGachaFrame().tickets, tickets);
  assert.equal(app.getChampionshipRun(), null);

  // The World tournament, won before, the same way.
  const world = await appAtStage(memoryStorage(), { stage: 3, entry: 0, worldEntry: 1, run: createNativeChampionshipRun(1) });
  assert.deepEqual(world.getChampionshipCategories().map((c) => c.won), [true, true]);
  const worldWallet = world.getShopFrame().bits;
  for (let round = 0; round < 5; round += 1) world.recordChampionshipRound(WON);
  assert.deepEqual([world.getChampionshipRun().prizeOwed, world.getChampionshipRun().payable], [false, false]);
  const worldSettled = world.settleChampionship();
  assert.deepEqual([worldSettled.swept, worldSettled.payable, worldSettled.prize, worldSettled.gachaTickets], [true, false, 0, 0]);
  assert.equal(world.getShopFrame().bits, worldWallet);

  // Not won yet: owed while the run goes, paid with its tickets at the end.
  const first = await appAtStage(memoryStorage(), { stage: 1 });
  assert.deepEqual(first.getChampionshipCategories().map((c) => c.won), [false, false]);
  const firstTickets = first.getCyberGachaFrame().tickets;
  assert.deepEqual([sweep(first, 0, 3).swept, first.getChampionshipRun().prizeOwed, first.getChampionshipRun().payable], [true, true, true]);
  const paid = first.settleChampionship();
  assert.equal(paid.bitsGained, 50000);
  assert.ok(paid.gachaTickets >= 2 && paid.gachaTickets <= 4);
  assert.equal(first.getCyberGachaFrame().tickets, firstTickets + paid.gachaTickets);
  assert.deepEqual(first.getChampionshipCategories().map((c) => c.won), [true, false]);

  // A first win near the wallet ceiling is cut, as a title's prize is, and reports the Bits that landed.
  const full = await appAtStage(memoryStorage(), { stage: 1 });
  full.creditBits(9_999_999 - full.getShopFrame().bits - 10_000);
  sweep(full, 0, 3);
  const cut = full.settleChampionship();
  assert.deepEqual([cut.payable, cut.prize, cut.bitsGained, full.getShopFrame().bits], [true, 50000, 10_000, 9_999_999]);
});

test("a round is fought as an ordinary battle attempt, and its verdict writes the flag", async () => {
  const app = await appAtStage(memoryStorage(), { stage: 1 });
  const wallet = app.getShopFrame().bits;
  app.openBattle(); app.openChampionship();
  app.beginChampionship(0);

  const entered = app.enterChampionshipRound({ attemptId: "battle:1" });
  assert.equal(entered.ok, true);
  assert.equal(entered.round, 0);
  assert.equal(entered.opponent.poolSize, NATIVE_CHAMPIONSHIP_CATEGORIES[0].poolSizes[0]);
  // The descriptor carries no entry fee, so entering a round costs nothing.
  assert.equal(app.getShopFrame().bits, wallet);
  assert.equal(app.getScreen(), "BATTLE_FIELD");
  // The run does not advance until the battle says so.
  assert.deepEqual([...app.getChampionshipRun().flags], []);
  assert.equal(app.enterChampionshipRound({ attemptId: "battle:2" }).reason, "BATTLE_ATTEMPT_ACTIVE");

  const finished = app.finishMatch({ attemptId: "battle:1", ended: true, mode: 0, battleType: 0,
    matchIndex: 0, outcomeEntries: [1] });
  assert.equal(finished.ok, true);
  assert.deepEqual([...app.getChampionshipRun().flags], [1]);
  assert.equal(app.getChampionshipRun().round, 1);
  // A round pays nothing on its own; the prize is the run's.
  assert.equal(app.getShopFrame().bits, wallet);
  // And it is not a title on its own either.
  assert.equal(app.getTitleProgress().championship.stage, 1);
});

test("losing a fought round ends the run and refuses another", async () => {
  const app = await appAtStage(memoryStorage(), { stage: 1 });
  app.openBattle(); app.openChampionship();
  app.beginChampionship(0);
  app.enterChampionshipRound({ attemptId: "battle:1" });
  app.finishMatch({ attemptId: "battle:1", ended: true, mode: 0, battleType: 0,
    matchIndex: 0, outcomeEntries: [0] });
  const run = app.getChampionshipRun();
  assert.deepEqual([...run.flags], [0]);
  assert.equal(run.continues, false);
  app.exitBattle();
  assert.equal(app.enterChampionshipRound({ attemptId: "battle:2" }).reason, "CHAMPIONSHIP_ALREADY_ENDED");
  assert.equal(app.settleChampionship().payable, false);
});

test("a tournament without a run refuses to start a round", async () => {
  const app = await appAtStage(memoryStorage(), { stage: 1 });
  app.openBattle(); app.openChampionship();
  assert.equal(app.enterChampionshipRound({ attemptId: "battle:1" }).reason, "NO_CHAMPIONSHIP_RUNNING");
});

// ---- CUP_PRIZE_20261224: from the last round straight to the prize ------------------------------------------------
/** Days go by until a title of this class is on. */
function titleOpenToday(app, threshold) {
  for (let day = 0; day < 40; day += 1) {
    const found = app.getAvailableBattleRecordIndices().find((i) => titleEventAt(i).unlockThreshold === threshold);
    if (found !== undefined) return found;
    app.advanceClock({ units: 1440 * 400 });
  }
  throw new Error("NO_TITLE_OPEN");
}
const fight = (app, id, won) => app.finishMatch({ attemptId: id, ended: true, mode: 0, battleType: 0, matchIndex: 0, outcomeEntries: [won ? 1 : 0] });

test("leaving a cup round goes back to the cup's page, after the last round and after a lost one too", async () => {
  const app = await appAtStage(memoryStorage(), { stage: 1 });
  app.openBattle(); app.openChampionship(); app.beginChampionship(0);
  for (let round = 0; round < 3; round += 1) {
    app.enterChampionshipRound({ attemptId: `battle:${round + 1}` });
    assert.equal(fight(app, `battle:${round + 1}`, true).ok, true);
    assert.equal(app.exitBattle(), "CHAMPIONSHIP", `round ${round + 1}`);
  }
  assert.equal(app.getChampionshipRun().payable, true, "the prize waits on the page the player lands on");
  assert.equal(app.settleChampionship().bitsGained, 50000);

  const lost = await appAtStage(memoryStorage(), { stage: 1 });
  lost.openBattle(); lost.openChampionship(); lost.beginChampionship(0);
  lost.enterChampionshipRound({ attemptId: "battle:1" }); fight(lost, "battle:1", false);
  assert.equal(lost.exitBattle(), "CHAMPIONSHIP");
  assert.equal(lost.getChampionshipRun().continues, false);
});

test("another battle fought while a cup runs leaves to the ranch, not to the cup", async () => {
  const app = await appAtStage(memoryStorage(), { stage: 1 });
  app.openBattle(); app.openChampionship(); app.beginChampionship(0);
  app.enterChampionshipRound({ attemptId: "battle:1" }); fight(app, "battle:1", true);
  assert.equal(app.exitBattle(), "CHAMPIONSHIP");
  app.leaveScreen(); app.leaveScreen(); assert.equal(app.getScreen(), "RAISING_HOME");
  const title = titleOpenToday(app, 0); app.creditBits(100000); app.openBattle();
  assert.equal((await app.enterMatch({ attemptId: "battle:2", recordIndex: title, mode: 1, battleType: 0 })).ok, true);
  assert.equal(app.finishMatch({ attemptId: "battle:2", ended: true, mode: 1, battleType: 0, matchIndex: title, outcomeEntries: [1] }).ok, true);
  assert.equal(app.exitBattle(), "RAISING_HOME");
  // The result card's other keys start from there: the partner list opens at once.
  assert.equal(app.openPartnerList(), "PARTNER_LIST");
  assert.equal(app.getChampionshipRun().round, 1, "the cup waits where it was");
});

test("the Championship can be registered every month, and says what still opens it", () => {
  const open = { ...createNativeTitleProgress(), championship: { stage: 1, entry: 0, worldEntry: 0 } };
  for (const year of [0, 1, 2, 3, 7, 11]) assert.deepEqual({ ...toggleNativeChampionshipRegistration(open, year).championship }, { stage: 1, entry: 1, worldEntry: 0 }, `month ${year}`);
  assert.equal(toggleNativeChampionshipRegistration(createNativeTitleProgress(), 0), null);

  const tier = (n) => Array.from({ length: 61 }, (_, i) => i).filter((i) => titleEventAt(i).unlockThreshold === n);
  const shown = (won) => { const p = championshipUnlockProgress(won); return [p.left, ...p.parts.map((x) => `${x.rank}:${x.have}/${x.need}`)]; };
  assert.deepEqual(shown([]), [10, "0:0/4", "2:0/6"]);
  assert.deepEqual(shown([...tier(0).slice(0, 7), ...tier(1).slice(0, 2), ...tier(2)]), [4, "0:4/4", "2:2/6"], "more of one class, or a harder class, does not stand in for the other");
  // Won out of order the original rank is behind; the tenth title opens the cup all the same.
  const result = { rank: 2, won: [...tier(0).slice(0, 4), ...tier(1).slice(0, 6)], championship: { stage: 0, entry: 0, worldEntry: 0 }, championshipNotice: 0 };
  assert.deepEqual([openChampionshipByTitles(result).championship.stage, openChampionshipByTitles(result).championshipNotice], [1, 1]);
  const short = { ...result, won: result.won.slice(1) }; assert.equal(openChampionshipByTitles(short), short);
});

test("a save that already holds the ten titles finds the Championship open, with one letter, and the calendar leaves the World out", async () => {
  const tier = (n) => Array.from({ length: 61 }, (_, i) => i).filter((i) => titleEventAt(i).unlockThreshold === n);
  const load = async (badges) => {
    const storage = memoryStorage(), seed = appFor(storage); await seed.newGame(); seed.save();
    const save = JSON.parse(storage.getItem(CHAMPIONSHIP_MODERN_SAVE_KEY)); save.progression.battleBadges = [...badges].sort((a, b) => a - b);
    storage.setItem(CHAMPIONSHIP_MODERN_SAVE_KEY, JSON.stringify(save));
    const app = appFor(storage); await app.continueGame(); return { app, storage };
  };
  const ten = [...tier(0).slice(0, 4), ...tier(1).slice(0, 6)];
  assert.equal((await load(ten.slice(1))).app.getChampionshipCategories()[0].unlocked, false);
  const { app, storage } = await load(ten);
  assert.equal(app.getChampionshipCategories()[0].unlocked, true); assert.equal(app.getChampionshipCategories()[1].unlocked, false);
  app.save(); const letters = () => JSON.stringify(JSON.parse(storage.getItem(CHAMPIONSHIP_MODERN_SAVE_KEY)).progression.nativeMessages), once = letters();
  const again = appFor(storage); await again.continueGame(); again.save();
  assert.equal(JSON.parse(storage.getItem(CHAMPIONSHIP_MODERN_SAVE_KEY)).progression.nativeTitles.championship.stage, 1);
  assert.equal(letters().match(/"textId":270/g)?.length, once.match(/"textId":270/g)?.length, "loading again sends no second letter");

  const days = (championship) => projectWeeklyRaisingCalendar({ year: 0, season: WEEKLY_CHAMPIONSHIP.season, dayOfSeason: 0, progressCounter: 0, championship }).days[WEEKLY_CHAMPIONSHIP.dayOfSeason].registered;
  assert.equal(days({ stage: 2, entry: 1, worldEntry: 0 }) - days({ stage: 2, entry: 0, worldEntry: 1 }), 1);
});

test("the tenth title opens the Championship, says so on that result and leaves a letter", async () => {
  const tier = (n) => Array.from({ length: 61 }, (_, i) => i).filter((i) => titleEventAt(i).unlockThreshold === n);
  const withBadges = async (badges) => {
    const storage = memoryStorage(), seed = appFor(storage); await seed.newGame(); seed.save();
    const save = JSON.parse(storage.getItem(CHAMPIONSHIP_MODERN_SAVE_KEY));
    save.progression.battleBadges = [...badges].sort((a, b) => a - b); save.progression.tamerRank = 3;
    storage.setItem(CHAMPIONSHIP_MODERN_SAVE_KEY, JSON.stringify(save));
    const app = appFor(storage); await app.continueGame(); app.creditBits(100000); return app;
  };
  const last = titleOpenToday(await withBadges([]), 1);
  const app = await withBadges([...tier(0).slice(0, 4), ...tier(1).filter((i) => i !== last).slice(0, 5)]);
  assert.equal(titleOpenToday(app, 1), last);
  assert.equal(app.getChampionshipCategories()[0].progress.left, 1);
  app.openBattle();
  assert.equal((await app.enterMatch({ attemptId: "battle:1", recordIndex: last, mode: 1, battleType: 0 })).ok, true);
  assert.equal(app.finishMatch({ attemptId: "battle:1", ended: true, mode: 1, battleType: 0, matchIndex: last, outcomeEntries: [1] }).ok, true);
  assert.deepEqual([app.didOpenChampionship("battle:1"), app.didOpenChampionship("battle:0")], [true, false]);
  assert.deepEqual([app.getChampionshipCategories()[0].unlocked, app.getChampionshipCategories()[0].progress], [true, null]);
  assert.ok(app.getRaisingMailbox().queue.some((q) => q.textId === 270 && q.minutes === -1));
});
