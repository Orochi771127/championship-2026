// Crystal Workshop and Overclock Protocol -- OWNER_APPROVED_ADAPTATION 2026-12-08
// (JOURNEY_MAIN_LINE_TAMER_ENDGAME_20261208, Batch B1).
//
// NOT original behaviour. Past Lv.50 (and past the 超載認證 drain) Sync crystals keep a use:
//
//   結晶工坊  weekly exchanges that reset each ISO week (Monday, the player's local date):
//               轉蛋券 15,000 x3 | 補給包 (三個同款補品) 8,000 x5 | 拓印卷 20,000 x1 | 高資質誘餌 20,000 x2 | 超新星合金 60,000 x1
//   超頻協議  5,000 crystals switch on a hard, well-paid modifier for ONE run of the Sync Tower, a main-line zone
//             stage or the world map. The crystals are spent when the run starts, win or lose.
//
// ENDGAME_BALANCE_20261208 (Owner 2026-12-08: 「把那些數值什麼都調整一下平衡度」, 「商店裡賣的…會不會跟工坊…強碰」):
//   - the blank SR scroll leaves the supply count: five a week came to about twice what the gacha gives, so it is
//     its own offer, one a week;
//   - the protocol pays only on the front line: an overclocked replay of floor 1 or stage 1-1 was a sure +5,000.
//     Tower: the five highest floors the player may fight. Zones: the furthest zone reached. World map: getting out
//     counts as a win only at danger 4 or more (about six minutes in).
//
// ALLOY_WORKSHOP_20261213 (Owner 2026-12-13): the 超新星合金 (one whole star for one partner, STAR_MAX still five) could be
//   used and was listed in the backpack, but nothing granted it. The workshop is its one source: one a week, and the
//   dearest offer by three times (a 拓印卷 is 20,000). At one full patrol pod a day a Lv.50 tamer with about a
//   hundred points of Journey progress earns 47,000 crystals, so it is more than a day's pod; a partner taken from
//   one star to five by alloy alone is four weeks and 240,000. Fusing the same species still fills the meter for free.
//
// SUPPLEMENTS_ONE_KIND_20261213 (Owner 2026-12-13): the 高級 supplements are gone, so the supply offer is a pack of
//   three of one kind (WORKSHOP_SUPPLY_PACK) at the same price and weekly count; the trader keystone 行商, which
//   traded three for one 高級, makes the pack five (the caller passes `packBonus`).
//
// Neither touches the gachapon odds, diamonds or a native individual: a ticket is the same ticket the gacha
// already gives, a scroll the same blank scroll, and a supplement acts only on a battle copy.
// The workshop record lives inside progression.tamerTalents (normalizeTamerTalents keeps it).
//
// Pure: numbers in, numbers out.

import { deepFreeze } from "./championshipContracts.js";

export const WORKSHOP_LEVEL = 50;
/** First level at which the Crystal Workshop opens (tiered offers: Lv.15 supply -> Lv.25 ticket/lure -> Lv.35 scroll -> Lv.50 alloy). */
export const WORKSHOP_FIRST_LEVEL = 15;
/**
 * 超頻協議: the stake is spent when the run starts. Enemies are `enemyPercent` stronger (the tower's foe boost, the
 * zone rivals' boost, the world map's HP and attack). A win pays the stake back twice (`stakeBack`) and the run's own
 * crystals and Bits `rewardPercent` (never tickets or diamonds). `daily` runs a local day and only front-line fights count, so it cannot be farmed.
 */
export const OVERCLOCK_RULES = deepFreeze({ crystals: 5000, enemyPercent: 40, rewardPercent: 200, stakeBack: 10000, daily: 3,
  towerTop: 5, worldDanger: 4 });
export const OVERCLOCK_MODES = Object.freeze(["TOWER", "ZONE", "WORLD"]);
/** Supplements in one 補給包. */
export const WORKSHOP_SUPPLY_PACK = 3;
/** One shared weekly count per offer; `choices` are what one purchase may be, `pack` how many of it (one when absent), `minLevel` when the tier opens. */
export const WORKSHOP_OFFERS = deepFreeze([
  { id: "ticket", minLevel: 25, crystals: 15000, weekly: 3, choices: ["ticket:gacha"] },
  { id: "supply", minLevel: 15, crystals: 8000, weekly: 5, pack: WORKSHOP_SUPPLY_PACK,
    choices: ["supply:power", "supply:guard", "supply:gale", "supply:sync", "supply:growth", "supply:snack"] },
  { id: "scroll", minLevel: 35, crystals: 20000, weekly: 1, choices: ["scroll:blank:SR"] },
  { id: "lure", minLevel: 25, crystals: 20000, weekly: 2, choices: ["supply:grade-lure"] },
  { id: "alloy", minLevel: 50, crystals: 60000, weekly: 1, choices: ["alloy:supernova"] }
]);
const offerById = new Map(WORKSHOP_OFFERS.map((offer) => [offer.id, offer]));
export function getWorkshopOffer(id) { return offerById.get(id) ?? null; }

const DAY = /^(\d{4})-(\d{2})-(\d{2})$/;
const WEEK = /^\d{4}-W\d{2}$/;
const count = (value) => (Number.isSafeInteger(value) && value > 0 ? value : 0);

/** The ISO week ("2026-W50") of a local date written YYYY-MM-DD; null for anything else. */
export function isoWeekOf(day) {
  const match = typeof day === "string" ? DAY.exec(day) : null;
  if (!match) return null;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== day) return null;
  const weekday = date.getUTCDay() || 7; // Monday 1 .. Sunday 7
  date.setUTCDate(date.getUTCDate() + 4 - weekday); // the Thursday of this week names its year
  const year = date.getUTCFullYear();
  const week = Math.ceil(((date - Date.UTC(year, 0, 1)) / 86400000 + 1) / 7);
  return `${year}-W${String(week).padStart(2, "0")}`;
}

/** Whole days left before the next Monday (1..7) for a local date; 0 when the date is not valid. */
export function workshopDaysLeft(day) {
  const match = typeof day === "string" ? DAY.exec(day) : null;
  if (!match) return 0;
  const weekday = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]))).getUTCDay() || 7;
  return 8 - weekday;
}

/** The saved record, cleaned; null when there is nothing worth keeping (an old save stays as it was). */
export function normalizeWorkshop(value) {
  if (!value || typeof value !== "object") return null;
  const state = {};
  if (typeof value.week === "string" && WEEK.test(value.week)) {
    const bought = {};
    for (const offer of WORKSHOP_OFFERS) {
      const n = Math.min(offer.weekly, count(value.bought?.[offer.id]));
      if (n) bought[offer.id] = n;
    }
    if (Object.keys(bought).length) Object.assign(state, { week: value.week, bought });
  }
  // 超頻協議: the local day and how many runs it has started (OVERCLOCK_RULES.daily a day).
  const used = Math.min(OVERCLOCK_RULES.daily, count(value.ocUsed));
  if (used && typeof value.ocDay === "string" && DAY.test(value.ocDay)) Object.assign(state, { ocDay: value.ocDay, ocUsed: used });
  return Object.keys(state).length ? state : null;
}

/** How many of `offerId` were bought in `week` (a record from another week counts as none). */
export function workshopBought(workshop, offerId, week) {
  const current = normalizeWorkshop(workshop);
  return current && current.week === week ? current.bought[offerId] ?? 0 : 0;
}

/** Why `choice` of `offerId` cannot be bought now, or null. */
export function workshopRefusal({ level = 1, crystals = 0, workshop = null, day = null } = {}, offerId, choice) {
  const offer = offerById.get(offerId), week = isoWeekOf(day);
  if (offer && level < (offer.minLevel ?? WORKSHOP_LEVEL)) return "WORKSHOP_LOCKED";
  if (!offer && level < WORKSHOP_FIRST_LEVEL) return "WORKSHOP_LOCKED";
  if (!offer || !offer.choices.includes(choice) || !week) return "WORKSHOP_UNKNOWN";
  if (workshopBought(workshop, offerId, week) >= offer.weekly) return "WORKSHOP_SOLD_OUT";
  if (!Number.isSafeInteger(crystals) || crystals < offer.crystals) return "CRYSTALS_SHORT";
  return null;
}

/** How many of its choice one purchase of `offer` gives: one, or its pack with the talent's `packBonus` on top. */
export const workshopPack = (offer, packBonus = 0) => (offer?.pack ? offer.pack + (Number.isSafeInteger(packBonus) && packBonus > 0 ? packBonus : 0) : 1);

/**
 * Buy one `choice` of `offerId`: the next workshop record, the crystals spent and what to grant (`context.packBonus`
 * enlarges a pack).
 * The caller pays the grant and writes both in one save.
 */
export function buyWorkshopOffer(context, offerId, choice) {
  const reason = workshopRefusal(context, offerId, choice);
  if (reason) return { ok: false, reason };
  const offer = offerById.get(offerId), week = isoWeekOf(context.day);
  const current = normalizeWorkshop(context.workshop) ?? {};
  const bought = current.week === week ? { ...current.bought } : {};
  bought[offerId] = (bought[offerId] ?? 0) + 1;
  return { ok: true, workshop: { ...current, week, bought }, spent: offer.crystals, grant: { id: choice, quantity: workshopPack(offer, context.packBonus) } };
}

/** Each offer with what is left this week and its unlock level, for the screen. */
export function workshopFrame({ level = 1, crystals = 0, workshop = null, day = null, packBonus = 0 } = {}) {
  const week = isoWeekOf(day);
  return Object.freeze({
    open: level >= WORKSHOP_FIRST_LEVEL,
    fullOpen: level >= WORKSHOP_LEVEL,
    firstLevel: WORKSHOP_FIRST_LEVEL,
    week, daysLeft: workshopDaysLeft(day),
    offers: Object.freeze(WORKSHOP_OFFERS.map((offer) => {
      const bought = week ? workshopBought(workshop, offer.id, week) : 0;
      const minLevel = offer.minLevel ?? WORKSHOP_LEVEL;
      const unlocked = level >= minLevel;
      return Object.freeze({ id: offer.id, minLevel, unlocked, crystals: offer.crystals, weekly: offer.weekly, left: offer.weekly - bought,
        choices: offer.choices, pack: workshopPack(offer, packBonus), affordable: unlocked && crystals >= offer.crystals });
    }))
  });
}

/** Overclocked runs started on local `day` (a record of another day counts as none). */
export function overclockUsed(workshop, day) {
  const current = normalizeWorkshop(workshop);
  return current?.ocDay === day ? current.ocUsed : 0;
}

/**
 * Whether `target` is on the player's front line for `mode`: a tower floor among the `towerTop` highest the player
 * may fight (`frontier.towerNext` is the next unbeaten floor), a zone at least the furthest one reached
 * (`frontier.zone`). The world map is judged when the trip ends (overclockWorldWon). No target or no frontier: yes.
 */
export function overclockFrontline(mode, target, frontier = null) {
  if (target == null || !frontier) return true;
  if (mode === "TOWER" && Number.isSafeInteger(frontier.towerNext)) return target >= frontier.towerNext - (OVERCLOCK_RULES.towerTop - 1);
  if (mode === "ZONE" && Number.isSafeInteger(frontier.zone)) return target >= frontier.zone;
  return true;
}

/** An overclocked world trip is won when the tamer gets out at danger `worldDanger` or more. */
export const overclockWorldWon = (extracted, danger) => extracted === true && Number(danger) >= OVERCLOCK_RULES.worldDanger;

/** Why an overclocked run of `mode` (against `target`: a floor or a zone) cannot start now, or null. */
export function overclockRefusal({ level = 1, crystals = 0, workshop = null, day = null, frontier = null } = {}, mode, target = null) {
  if (level < WORKSHOP_LEVEL) return "OVERCLOCK_LOCKED";
  if (!OVERCLOCK_MODES.includes(mode) || typeof day !== "string" || !DAY.test(day)) return "OVERCLOCK_UNKNOWN";
  if (!overclockFrontline(mode, target, frontier)) return "OVERCLOCK_EASY";
  if (overclockUsed(workshop, day) >= OVERCLOCK_RULES.daily) return "OVERCLOCK_DAILY";
  if (!Number.isSafeInteger(crystals) || crystals < OVERCLOCK_RULES.crystals) return "CRYSTALS_SHORT";
  return null;
}

/** Start one overclocked run: the next workshop record and the stake. The caller spends both in one save. */
export function startOverclock(context, mode, target = null) {
  const reason = overclockRefusal(context, mode, target);
  if (reason) return { ok: false, reason };
  const current = normalizeWorkshop(context.workshop) ?? {};
  return { ok: true, workshop: { ...current, ocDay: context.day, ocUsed: overclockUsed(current, context.day) + 1 }, spent: OVERCLOCK_RULES.crystals };
}

/** What an overclocked win pays on top of `crystals` and `bits` the run paid by itself. */
export function overclockWinPay({ crystals = 0, bits = 0 } = {}) {
  const extra = (value) => (Number.isSafeInteger(value) && value > 0 ? Math.floor(value * (OVERCLOCK_RULES.rewardPercent - 100) / 100) : 0);
  return { crystals: OVERCLOCK_RULES.stakeBack + extra(crystals), bits: extra(bits) };
}

/** The overclock key's frame for one mode. */
export function overclockFrame(context, mode, target = null) {
  const used = overclockUsed(context?.workshop, context?.day);
  return Object.freeze({ mode, open: (context?.level ?? 1) >= WORKSHOP_LEVEL, crystals: OVERCLOCK_RULES.crystals,
    left: Math.max(0, OVERCLOCK_RULES.daily - used), daily: OVERCLOCK_RULES.daily, enemyPercent: OVERCLOCK_RULES.enemyPercent,
    stakeBack: OVERCLOCK_RULES.stakeBack, rewardPercent: OVERCLOCK_RULES.rewardPercent, worldDanger: OVERCLOCK_RULES.worldDanger,
    reason: overclockRefusal(context ?? {}, mode, target) });
}
