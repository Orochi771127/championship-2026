// World map: supplements, tamer cards, chests and what lies on the ground (batch 3, 2026-11-30).
//
// Supplements: the player's own vigor drink (contracts/productSupplements.js `supply:vigor`)
// can be brought in; a trip also finds two field-only items (first-aid kit, wake-up
// shot) and raising medicines that are only worth taking home. Each item has three
// piles: `brought` (the player's own, charged only when used), `found` (carried, lost
// with the tamer) and `banked` (safe after an extraction point, still usable).
//
// Tamer cards: the existing twenty (contracts/productTamerSkillCards.js). A hand of at
// most three, each thrown at a point of the map. A card holds charges; chests and
// bosses hand out more. What a card does in a field is decided here by its `kind`,
// with the card's own amount and seconds.

import { getSkillCard } from '../contracts/productTamerSkillCards.js';

// Ids and rules only: what an item is called belongs to the HUD's text tables.
export const WORLD_ITEMS = Object.freeze({
  'supply:vigor': Object.freeze({ use: 'HEAL_PARTNER', share: 0.6, bringMax: 5 }),
  'field:medkit': Object.freeze({ use: 'HEAL_TAMER', share: 0.5, bringMax: 3 }),
  'field:revive': Object.freeze({ use: 'REVIVE', share: 0.5, bringMax: 2 }),
  // Raising medicines (shop records 2 and 3): nothing to do with a fight, loot to carry out.
  'shop:wound': Object.freeze({ use: null, shopRecord: 2 }),
  'shop:medicine': Object.freeze({ use: null, shopRecord: 3 })
});

export const WORLD_ITEM_RULES = Object.freeze({
  useGap: 1.5,
  cards: Object.freeze({ hand: 3, startCharges: 1, maxCharges: 3, gap: 6, reach: 280, flight: [0.28, 0.6], radius: 72 }),
  // Card kinds that pay only after a won match have no meaning in a field.
  cardKinds: Object.freeze(['TEAM_TP', 'HEAL_LOWEST', 'NEXT_SIGNATURE', 'GUARD', 'FOE_DELAY', 'MARK', 'FOE_TP', 'FOES_DELAY', 'TEAM_HEAL', 'CLEANSE',
    'REGEN', 'GUTS', 'TEAM_DAMAGE', 'TEAM_CRIT', 'BURST_GAUGE', 'BITS']),
  defaultHand: Object.freeze(['basic.firstAid', 'basic.cover', 'basic.cheer']),
  drops: Object.freeze({ cap: 36, magnetAfter: 0.45, magnetSpeed: 190, lifetime: 150 }),
  chest: Object.freeze({
    coins: [40, 90], coinsPerTier: 0.2,
    loot: Object.freeze([[30, 'supply:vigor'], [16, 'field:medkit'], [8, 'field:revive'], [14, 'CHARGE'], [12, 'shop:wound'], [8, 'shop:medicine'], [12, null]])
  }),
  eliteLoot: Object.freeze([[30, 'supply:vigor'], [14, 'field:medkit'], [10, 'CHARGE'], [46, null]]),
  bossLoot: Object.freeze(['field:revive', 'supply:vigor', 'CHARGE', 'CHARGE'])
});

/** The radius (ground px) a card of this kind lands with; the HUD's aim ring uses the same. */
export function worldCardRadius(kind, rules = WORLD_ITEM_RULES) {
  return kind === 'FOES_DELAY' ? 104 : kind === 'FOE_DELAY' ? 54 : rules.cards.radius;
}
/** Kinds thrown at foes; the others land on the tamer's side. */
export const WORLD_FOE_CARDS = Object.freeze(['FOE_DELAY', 'FOES_DELAY', 'MARK', 'FOE_TP']);

export const worldCardUsable = id => { const card = getSkillCard(id); return Boolean(card) && WORLD_ITEM_RULES.cardKinds.includes(card.kind); };

/**
 * The zone's ground: chests, what lies about, smoke and cover. Shared by every seat in the zone
 * (WORLD_ONLINE_20261218); each seat's own bag and cards come from forSeat().
 */
export function createWorldItems(ctx, { rules = WORLD_ITEM_RULES } = {}) {
  const { state, zone, tier, memory, random, emit, alive, gap, terrain } = ctx;
  const battleRules = ctx.rules;
  const kits = new Map();       // seat id -> its kit (forSeat)
  // The seats whose tamers can reach the ground now.
  const standing = () => ctx.seats().filter(seat => alive(seat.tamer));

  // ---- chests -----------------------------------------------------------------------
  const chestRule = battleRules.chest;
  state.chests = (zone.spawns?.chests ?? []).map((chest, index) => ({ id: index + 1, index, x: chest.x, y: chest.y, progress: 0, opened: memory.chests.includes(index) }));
  function chestLoot() {
    const coins = Math.round(random.int(rules.chest.coins[0], rules.chest.coins[1]) * (1 + rules.chest.coinsPerTier * tier));
    return { coins, loot: random.weighted(rules.chest.loot) };
  }
  function stepChests(dt) {
    const here = standing();
    for (const chest of state.chests) {
      if (chest.opened) continue;
      // Whoever stands nearest opens it; anyone else beside it helps the count.
      let opener = null, best = chestRule.reach;
      for (const seat of here) { const far = gap(chest, seat.tamer); if (far <= best) { best = far; opener = seat; } }
      chest.progress = opener ? Math.min(1, chest.progress + dt / chestRule.openSeconds) : 0;
      if (chest.progress < 1) continue;
      chest.opened = true; memory.chests.push(chest.index);
      const kit = kits.get(opener.id), { coins, loot } = chestLoot(), gained = opener.systems.extraction.addCoins(coins), item = kit.takeLoot(loot);
      opener.emit({ type: 'CHEST_OPEN', chestId: chest.id, x: chest.x, y: chest.y, coins: gained, item });
    }
  }

  // ---- drops on the ground ----------------------------------------------------------
  const dropRule = rules.drops;
  function drop(x, y, kind, value) {
    if (kind === 'COINS' && state.drops.length >= dropRule.cap) {
      // Too many piles: this one joins the nearest.
      let pile = null, far = Infinity;
      for (const other of state.drops) if (other.kind === 'COINS') { const d = Math.hypot(other.x - x, other.y - y); if (d < far) { far = d; pile = other; } }
      if (pile) { pile.amount += value; return pile; }
    }
    const spot = terrain.nearestOpen(x, y, 3, 4) ?? { x, y };
    const entry = { id: ctx.nextId(), kind, x: spot.x, y: spot.y, amount: kind === 'COINS' ? value : 1, itemId: kind === 'ITEM' ? value : null, bornAt: state.time };
    state.drops.push(entry);
    emit({ type: 'DROP', id: entry.id, kind, x: entry.x, y: entry.y, amount: entry.amount, itemId: entry.itemId });
    return entry;
  }
  function scatter(x, y, kind, value, index) {
    const angle = index * 2.4 + random.next(), far = 10 + random.next() * 14;
    return drop(x + Math.cos(angle) * far, y + Math.sin(angle) * far * 0.8, kind, value);
  }
  function dropLoot(x, y, loot, index) {
    if (!loot) return;
    scatter(x, y, loot === 'CHARGE' ? 'CHARGE' : 'ITEM', loot, index);
  }
  /**
   * What a fallen wild body leaves. byTeam: the side that felled it. An AI team's own kill pays that team at once,
   * except a boss: its reward lies for whoever takes it. A person's kill lies on the ground (anyone may take it).
   */
  function dropFrom(body, byTeam) {
    const range = battleRules.coins[body.kind];
    if (!range) return;
    const coins = Math.round(random.int(range[0], range[1]) * (1 + 0.15 * tier));
    if (body.kind === 'BOSS') {
      for (let i = 0; i < 4; i++) scatter(body.x, body.y, 'COINS', Math.round(coins / 4), i);
      rules.bossLoot.forEach((loot, index) => dropLoot(body.x, body.y, loot, index + 4));
      return;
    }
    const person = Boolean(byTeam) && ctx.isSeat(byTeam);
    if (byTeam && !person) { ctx.systems.teams.pay(byTeam, coins); return; }
    if (!person) return;
    drop(body.x, body.y, 'COINS', coins);
    if (body.kind === 'ELITE') dropLoot(body.x, body.y, random.weighted(rules.eliteLoot), 1);
  }
  function stepDrops(dt) {
    const here = standing(), list = state.drops;
    if (!here.length) { for (let i = list.length - 1; i >= 0; i--) if (state.time - list[i].bornAt > dropRule.lifetime) { list[i] = list[list.length - 1]; list.pop(); } return; }
    for (let i = list.length - 1; i >= 0; i--) {
      const entry = list[i];
      let gone = state.time - entry.bornAt > dropRule.lifetime;
      if (!gone) {
        // The nearest tamer draws it in and takes it.
        let seat = here[0], far = Math.hypot(seat.tamer.x - entry.x, seat.tamer.y - entry.y);
        for (let n = 1; n < here.length; n++) { const d = Math.hypot(here[n].tamer.x - entry.x, here[n].tamer.y - entry.y); if (d < far) { far = d; seat = here[n]; } }
        const wide = 1 + (seat.mods.magnet ?? 0), reach = battleRules.tamer.pickup * wide, magnet = battleRules.tamer.magnet * wide, tamer = seat.tamer;
        const dx = tamer.x - entry.x, dy = tamer.y - entry.y;
        if (far <= reach) gone = kits.get(seat.id).collect(entry);
        else if (far <= magnet && state.time - entry.bornAt > dropRule.magnetAfter) { const pull = Math.min(far, dropRule.magnetSpeed * dt); entry.x += dx / far * pull; entry.y += dy / far * pull; }
      }
      if (gone) { list[i] = list[list.length - 1]; list.pop(); }
    }
  }
  /** An AI tamer standing on a drop takes it. Returns the coins' worth it took. */
  function takeNear(body, reach = 18) {
    let worth = 0;
    for (let i = state.drops.length - 1; i >= 0; i--) {
      const entry = state.drops[i];
      if (Math.hypot(entry.x - body.x, entry.y - body.y) > reach) continue;
      worth += entry.kind === 'COINS' ? entry.amount : 60;
      state.drops[i] = state.drops[state.drops.length - 1]; state.drops.pop();
      emit({ type: 'DROP_TAKEN', id: entry.id, by: body.team, x: entry.x, y: entry.y });
    }
    return worth;
  }

  // Smoke and cover: cover shelters the side of the seat that threw it.
  function stepZones() {
    let kept = 0;
    for (const area of state.zones) {
      if (state.time >= area.until) continue;
      state.zones[kept++] = area;
      if (area.kind !== 'COVER') continue;
      const seat = ctx.seatById(area.owner);
      if (!seat) continue;
      for (const body of [seat.tamer, seat.mate]) if (alive(body) && Math.hypot(body.x - area.x, body.y - area.y) <= area.radius) { body.coverUntil = state.time + 0.25; body.cover = area.power; }
    }
    state.zones.length = kept;
  }
  const inSmoke = (x, y) => { for (const area of state.zones) if (area.kind === 'SMOKE' && Math.hypot(x - area.x, y - area.y) <= area.radius) return true; return false; };

  /**
   * One seat's bag and cards. sctx: the seat's context (its state view, emit, mods, kit, systems).
   * bring: supplements taken into the trip; hand: tamer card ids; carry: the seat's carry from the zone before.
   */
  function forSeat(sctx, { bring = null, hand = null, carry = null } = {}) {
    const st = sctx.state, say = sctx.emit, tamer = st.tamer, mate = st.partner, { heal, addStatus, foesOf } = sctx;

    // ---- item piles -------------------------------------------------------------------
    const piles = { brought: {}, found: {}, banked: {}, spent: {} };
    if (carry?.pack) for (const name of Object.keys(piles)) Object.assign(piles[name], carry.pack[name]);
    else for (const [id, count] of Object.entries(bring ?? {})) {
      const item = WORLD_ITEMS[id];
      if (item?.use && count > 0) piles.brought[id] = Math.min(item.bringMax, Math.floor(count));
    }
    const countOf = id => (piles.brought[id] ?? 0) + (piles.found[id] ?? 0) + (piles.banked[id] ?? 0);
    let useAt = 0;
    st.items = [];
    function refreshItems() {
      let at = 0;
      for (const [id, item] of Object.entries(WORLD_ITEMS)) {
        const count = countOf(id);
        if (!count) continue;
        const row = st.items[at] ?? (st.items[at] = {});
        row.id = id; row.count = count; row.usable = Boolean(item.use); row.readyAt = useAt; at++;
      }
      st.items.length = at;
    }
    function addItem(id, count = 1) { piles.found[id] = (piles.found[id] ?? 0) + count; }
    function use(id) {
      const item = WORLD_ITEMS[id];
      if (st.status !== 'RUNNING' || !item?.use || st.time < useAt || !countOf(id) || !alive(tamer)) return false;
      if (item.use === 'HEAL_PARTNER' && (!alive(mate) || mate.hp >= mate.maxHp)) return false;
      if (item.use === 'HEAL_TAMER' && tamer.hp >= tamer.maxHp) return false;
      if (item.use === 'REVIVE' && alive(mate)) return false;
      // What was found goes first, then what is banked; the player's own stock is the last to be touched.
      const from = piles.found[id] ? 'found' : piles.banked[id] ? 'banked' : 'brought';
      piles[from][id]--;
      if (from === 'brought') piles.spent[id] = (piles.spent[id] ?? 0) + 1;
      useAt = st.time + rules.useGap;
      const power = 1 + (sctx.mods?.itemPower ?? 0);
      if (item.use === 'HEAL_PARTNER') { heal(mate, mate.maxHp * item.share * power, 'ITEM'); mate.burnUntil = mate.poisonUntil = mate.slowUntil = mate.rootUntil = 0; }
      else if (item.use === 'HEAL_TAMER') heal(tamer, tamer.maxHp * item.share * power, 'ITEM');
      else {
        const spot = terrain.nearestOpen(tamer.x + 14, tamer.y + 8, mate.radius, 5) ?? tamer;
        mate.x = spot.x; mate.y = spot.y; mate.hp = Math.max(1, Math.round(mate.maxHp * item.share)); mate.cast = null; mate.order = null; mate.invulnUntil = st.time + 1;
        say({ type: 'PARTNER_UP', x: mate.x, y: mate.y });
      }
      say({ type: 'ITEM_USED', id, use: item.use, x: tamer.x, y: tamer.y });
      refreshItems();
      return true;
    }

    // ---- tamer cards -----------------------------------------------------------------
    const cardRule = rules.cards;
    // The hand the game drew, less the cards that mean nothing in a field, topped up with the basic ones.
    const drawn = [...new Set([...(hand ?? []), ...rules.defaultHand])].filter(worldCardUsable).slice(0, cardRule.hand);
    st.hand = (carry?.hand ?? drawn.map(id => ({ id, charges: cardRule.startCharges })))
      .map(entry => { const card = getSkillCard(entry.id); return { id: entry.id, kind: card.kind, amount: card.amount ?? 0, seconds: card.seconds ?? 0, charges: entry.charges, max: cardRule.maxCharges, readyAt: 0 }; });
    const flying = [];
    function addCharge() {
      const slot = st.hand.filter(card => card.charges < card.max).sort((a, b) => a.charges - b.charges)[0];
      if (!slot) return false;
      slot.charges++;
      return true;
    }
    const allies = [tamer, mate], foes = [];
    function landCard(card, x, y) {
      const amount = card.amount, seconds = card.seconds, radius = worldCardRadius(card.kind, rules);
      const inside = body => alive(body) && Math.hypot(body.x - x, body.y - y) <= radius + body.radius;
      const until = st.time + seconds;
      say({ type: 'CARD_LAND', id: card.id, kind: card.kind, x, y, radius });
      switch (card.kind) {
        case 'HEAL_LOWEST': for (const body of allies) if (inside(body)) heal(body, body.maxHp * amount * 2 / 100, 'CARD'); break;
        case 'TEAM_HEAL': for (const body of allies) heal(body, body.maxHp * amount * 2 / 100, 'CARD'); break;
        case 'REGEN': for (const body of allies) { body.regenUntil = until; body.regenShare = amount * 1.5 / 100; body.regenAt = st.time + 2; } break;
        case 'CLEANSE': for (const body of allies) if (inside(body)) body.burnUntil = body.poisonUntil = body.slowUntil = body.rootUntil = 0;
          for (const body of allies) if (inside(body)) heal(body, body.maxHp * amount * 2 / 100, 'CARD'); break;
        case 'GUARD': state.zones.push({ id: ctx.nextId(), kind: 'COVER', x, y, radius, until, power: Math.min(0.6, amount * 2 / 100), owner: sctx.seat.id }); break;
        case 'FOE_TP': state.zones.push({ id: ctx.nextId(), kind: 'SMOKE', x, y, radius: radius + 12, until: st.time + 6, power: 1 }); break;
        case 'GUTS': tamer.guts = Math.max(tamer.guts, 1); break;
        case 'FOE_DELAY': case 'FOES_DELAY':
          for (const body of foesOf(mate, foes)) if (inside(body)) { body.rootUntil = Math.max(body.rootUntil, st.time + seconds * (body.kind === 'BOSS' ? 0.5 : 1.5)); body.silenceUntil = body.rootUntil; addStatus(body, 'slow', mate); }
          break;
        case 'MARK': for (const body of foesOf(mate, foes)) if (inside(body)) { body.markUntil = until; body.mark = amount / 100; emit({ type: 'STATUS', targetId: body.id, status: 'mark', until }); } break;
        case 'TEAM_TP': mate.energy = Math.min(sctx.kitBase.stats.energyMax, mate.energy + amount * 2); break;
        case 'NEXT_SIGNATURE': mate.focusBonus = amount / 100; break;
        case 'TEAM_DAMAGE': mate.might = 1 + amount / 100; mate.mightUntil = until; break;
        case 'TEAM_CRIT': mate.critBonus = amount / 100; if (!(st.time < mate.mightUntil)) mate.might = 1; mate.mightUntil = Math.max(mate.mightUntil, until); break;
        case 'BURST_GAUGE': sctx.chargeBurst(st.burst.max * amount / 100); break;
        case 'BITS': sctx.systems.extraction.raiseCoinBonus(amount / 100); break;
        default: break;
      }
    }
    function throwCard(index, x, y) {
      const card = st.hand[index];
      if (st.status !== 'RUNNING' || !card || card.charges <= 0 || st.time < card.readyAt || !alive(tamer)) return false;
      const dx = x - tamer.x, dy = y - tamer.y, far = Math.hypot(dx, dy), reach = Math.min(far, cardRule.reach) / (far || 1);
      const tx = tamer.x + dx * reach, ty = tamer.y + dy * reach;
      const seconds = Math.min(cardRule.flight[1], cardRule.flight[0] + Math.hypot(tx - tamer.x, ty - tamer.y) / 900);
      card.charges--; card.readyAt = st.time + cardRule.gap;
      flying.push({ card, x: tx, y: ty, at: st.time + seconds });
      say({ type: 'CARD_THROWN', id: card.id, kind: card.kind, index, x: tamer.x, y: tamer.y, tx, ty, seconds });
      return true;
    }
    function takeLoot(loot) {
      if (!loot) return null;
      if (loot === 'CHARGE') return addCharge() ? 'CHARGE' : null;
      addItem(loot); return loot;
    }
    function collect(entry) {
      if (entry.kind === 'COINS') {
        const gained = sctx.systems.extraction.addCoins(entry.amount);
        say({ type: 'LOOT', x: entry.x, y: entry.y, coins: gained, from: 'DROP' });
      } else if (entry.kind === 'CHARGE') {
        if (!addCharge()) return false;
        say({ type: 'PICKUP', kind: 'CHARGE', x: entry.x, y: entry.y });
      } else {
        addItem(entry.itemId);
        say({ type: 'PICKUP', kind: 'ITEM', itemId: entry.itemId, x: entry.x, y: entry.y });
      }
      return true;
    }

    refreshItems();
    const kit = Object.freeze({
      use, throwCard, addItem, addCharge, takeLoot, collect,
      // The ground's, for a seat's systems that drop or take things.
      drop, takeNear,
      /** After the ground's step: this seat's regeneration, its cards landing, and its bag's rows. */
      step() {
        for (const body of allies) {
          if (!alive(body) || !(st.time < body.regenUntil) || st.time < body.regenAt) continue;
          body.regenAt = st.time + 2; heal(body, body.maxHp * body.regenShare, 'REGEN');
        }
        for (let i = flying.length - 1; i >= 0; i--) if (st.time >= flying[i].at) { const [thrown] = flying.splice(i, 1); landCard(thrown.card, thrown.x, thrown.y); }
        refreshItems();
      },
      /** A copy of one pile: 'brought', 'found', 'banked' or 'spent'. */
      pile: name => ({ ...piles[name] }),
      /** Found items become safe. Returns what moved. */
      bank() {
        const moved = { ...piles.found };
        for (const [id, count] of Object.entries(piles.found)) piles.banked[id] = (piles.banked[id] ?? 0) + count;
        piles.found = {};
        return moved;
      },
      /** The tamer fell: found items are gone. Returns what was lost. */
      lose() { const lost = { ...piles.found }; piles.found = {}; return lost; },
      carryOut: () => ({ pack: { brought: { ...piles.brought }, found: { ...piles.found }, banked: { ...piles.banked }, spent: { ...piles.spent } },
        hand: st.hand.map(card => ({ id: card.id, charges: card.charges })) })
    });
    kits.set(sctx.seat.id, kit);
    return kit;
  }

  return Object.freeze({
    forSeat, dropFrom, drop, takeNear,
    /** Smoke eats shots that fly into it. */
    blocksBullet: bullet => state.zones.length > 0 && inSmoke(bullet.x, bullet.y),
    /** A minion in smoke, or held by a card, cannot fire. */
    silenced: body => state.time < (body.silenceUntil ?? 0) || (state.zones.length > 0 && inSmoke(body.x, body.y)),
    /** Chests, drops, smoke and cover; each seat's own part steps after (forSeat().step). */
    step(dt) { stepChests(dt); stepDrops(dt); stepZones(); }
  });
}
