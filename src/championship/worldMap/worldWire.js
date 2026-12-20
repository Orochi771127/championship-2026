// World map online (WORLD_ONLINE_20261218): what the trip server sends a person ten times a second, and the client's
// mirror that turns it back into a fight state the zone's scene, its effects and its HUD draw as they draw a local one.
//
// The server half (worldView) reads one person's zone; the client half (createWorldMirror) keeps ONE state object and
// ONE object per body id for the whole zone (the scene and the effects hold on to them), and only changes their fields.
//
// Owner 2026-12-18: nothing a person is sent says who plays a seat. Every side is named by its board seat (`T7`), the
// person's own side is `P` as in one person's trip, other people's tamers and partners come as entrants
// (RIVAL_TAMER / RIVAL_PARTNER), and the trip's random seed never leaves the server (the world has a seed of its own).
//
// Pure: no DOM, no socket. Sizes: a body is 7 numbers a view, plus the fields that changed.

const round = value => Math.round(value * 1000) / 1000;
const coarse = value => Math.round(value * 10) / 10;
export const WORLD_VIEW_RULES = Object.freeze({ reach: 1100 });
// Body fields sent when they change (the rest of a body never changes, or is not drawn).
const EXTRAS = ['maxHp', 'hitUntil', 'flashUntil', 'burnUntil', 'poisonUntil', 'attackUntil', 'attackAngle', 'castId', 'alert', 'energy', 'speciesId'];
const TEAM_KEYS = new Set(['teamId', 'by', 'foe', 'team']);
const SEAT_KINDS = Object.freeze({ TAMER: 'RIVAL_TAMER', PARTNER: 'RIVAL_PARTNER' });
// What an entrant's news may carry, whoever plays the seat: the game's entrants and people make them in different places
// (worldTeams.js, worldBattle.js, worldTrip.js), and any field only one of them has would tell them apart.
const ENTRANT_NEWS = Object.freeze({
  RIVAL_ENTER: ['teamId', 'name', 'x', 'y'], RIVAL_HOSTILE: ['teamId', 'name', 'x', 'y'], RIVAL_CALM: ['teamId', 'name'],
  RIVAL_DEFEATED: ['teamId', 'name', 'by', 'byName'], RIVAL_EXTRACTED: ['teamId', 'name']
});
// Never sent: whose seat an event is for, the trip's routing, its clock, and how the game settled an entrant out of sight.
const UNSENT = new Set(['seat', 'trip', 'mapId', 'at', 'away', 'except']);

// ---- the server's half ------------------------------------------------------------------------

/** Every side's public name on this trip: the board seat. */
export function worldMasks(trip) {
  const masks = new Map([['W', 'W']]);
  for (const person of trip.people()) masks.set(person.id, `T${person.seat}`);
  for (const entrant of trip.record().entrants) masks.set(entrant.id, `T${entrant.seat}`);
  return masks;
}

function same(memo, key, value) {
  const text = JSON.stringify(value);
  if (memo[key] === text) return true;
  memo[key] = text;
  return false;
}

/**
 * One person's view of their zone. memo: that person's own, kept between views (a new one sends everything).
 * Returns { z, zt, me?, b, x?, gone?, bu, mk?, ch?, dr?, ar?, ev?, rv? }: keys with `?` only when they changed.
 */
export function worldView(trip, id, memo, rules = WORLD_VIEW_RULES) {
  const seat = trip.seatOf(id), core = trip.zoneOf(id);
  if (!seat || !core) return null;
  memo.masks ??= worldMasks(trip);
  const zone = core.state, st = seat.state, me = st.tamer;
  // A new zone (or a zone opened again) starts the mirror afresh.
  if (memo.core !== core) { for (const key of Object.keys(memo)) if (key !== 'masks') delete memo[key]; memo.core = core; memo.known = new Map(); memo.zone = (memo.zone ?? 0) + 1; }
  const view = { z: zone.mapId, zt: round(zone.time) };
  if (memo.sentZone !== core) { memo.sentZone = core; view.fresh = 1; }

  // Who is who here: own bodies, other people's (as entrants), the zone's own.
  const others = new Map();     // body id -> kind as this person sees it
  const rivals = [];
  for (const person of trip.people()) {
    if (person.id === id || person.status !== 'RUNNING' || trip.zoneOf(person.id) !== core) continue;
    const other = trip.seatOf(person.id).state;
    others.set(other.tamer.id, 'RIVAL_TAMER'); others.set(other.partner.id, 'RIVAL_PARTNER');
    rivals.push({ tamer: other.tamer, partner: other.partner, hostile: core.atWar(id, person.id), name: person.name });
  }
  memo.others = others;
  const bodies = [[st.tamer, 'TAMER'], [st.partner, 'PARTNER']];
  for (const entry of rivals) bodies.push([entry.tamer, 'RIVAL_TAMER'], [entry.partner, 'RIVAL_PARTNER']);
  const reach = rules.reach;
  const near = body => Math.abs(body.x - me.x) < reach && Math.abs(body.y - me.y) < reach;
  for (const body of zone.enemies) if (near(body)) bodies.push([body, body.kind]);

  const seen = new Set(), dynamic = [], extras = {};
  for (const [body, kind] of bodies) {
    seen.add(body.id);
    let known = memo.known.get(body.id);
    if (!known) {
      known = { kind, sent: {} };
      memo.known.set(body.id, known);
      const head = { k: kind, r: body.radius };
      if (body.speciesId) head.s = body.speciesId;
      if (body.style) head.style = body.style;
      if (body.hunter) head.hunter = 1;
      if (body.teamName !== undefined && kind !== 'TAMER' && kind !== 'PARTNER') head.name = body.teamName;
      if (body.look !== undefined && kind !== 'TAMER') head.look = body.look;
      (view.n ??= {})[body.id] = head;
    }
    dynamic.push(body.id, coarse(body.x), coarse(body.y), Math.round(body.vx), Math.round(body.vy), Math.round(body.hp * 10) / 10, body.facing);
    const changed = {};
    for (const key of EXTRAS) {
      const value = body[key];
      if (value === undefined) continue;
      const out = typeof value === 'number' ? round(value) : value;
      if (known.sent[key] !== out) { known.sent[key] = out; changed[key] = out; }
    }
    if (body.bite) { const at = round(body.bite.at ?? 0); if (known.sent.bite !== at) { known.sent.bite = at; changed.bite = { at }; } }
    if (kind === 'TAMER') {
      const dodge = body.dodge ? { until: round(body.dodge.until), vx: Math.round(body.dodge.vx), vy: Math.round(body.dodge.vy) } : null;
      if (!same(known.sent, 'dodge', dodge)) changed.dodge = dodge;
    }
    if (Object.keys(changed).length) extras[body.id] = changed;
  }
  for (const bodyId of memo.known.keys()) if (!seen.has(bodyId)) { memo.known.delete(bodyId); (view.gone ??= []).push(bodyId); }
  view.b = dynamic;
  if (Object.keys(extras).length) view.x = extras;

  // Shots in reach (they move every beat: always sent; the client flies them between views).
  view.bu = [];
  for (const bullet of zone.bullets) if (near(bullet)) view.bu.push(bullet.id, coarse(bullet.x), coarse(bullet.y), Math.round(bullet.vx), Math.round(bullet.vy), bullet.radius, bullet.color ?? 0, round(bullet.bornAt));

  // Marks: friendly to this person when theirs, or another side's they are not at war with.
  const marks = [];
  for (const mark of zone.telegraphs) {
    if (!near(mark) && mark.shape !== 'LINE') continue;
    marks.push(markFor(mark, id, core, memo.masks));
  }
  if (!same(memo, 'mk', marks)) view.mk = marks;
  const chests = zone.chests.map(chest => ({ id: chest.id ?? chest.index, x: chest.x, y: chest.y, opened: Boolean(chest.opened), progress: round(chest.progress ?? 0) }));
  if (!same(memo, 'ch', chests)) view.ch = chests;
  const drops = zone.drops.map(drop => ({ id: drop.id, x: coarse(drop.x), y: coarse(drop.y), kind: drop.kind, rarity: drop.rarity ?? null }));
  if (!same(memo, 'dr', drops)) view.dr = drops;
  const areas = zone.zones.map(area => ({ x: area.x, y: area.y, radius: area.radius, until: round(area.until), kind: area.kind }));
  if (!same(memo, 'ar', areas)) view.ar = areas;
  const events = (zone.events ?? []).map(event => ({ id: event.id, x: event.x, y: event.y, kind: event.kind, status: event.status, outsideSince: event.outsideSince ?? null,
    ring: event.ring ?? null, progress: event.progress === undefined ? null : round(event.progress), reach: event.reach ?? null, cost: event.cost ?? null }));
  if (!same(memo, 'ev', events)) view.ev = events;
  const rv = [...seat.rivals().map(team => [team.tamerId, team.partnerId, team.hostile ? 1 : 0]), ...rivals.map(entry => [entry.tamer.id, entry.partner.id, entry.hostile ? 1 : 0])];
  if (!same(memo, 'rv', rv)) view.rv = rv;

  // The person's own: what their HUD shows. Small, and sent only when it changed.
  const own = {
    status: st.status, danger: zone.danger, dangerProgress: round(zone.dangerProgress), level: st.level, xp: st.xp, xpToNext: st.xpToNext, kills: st.kills ?? 0, bossKills: st.bossKills ?? 0,
    coins: st.coins, carried: { coins: st.carried?.coins ?? st.coins }, banked: { coins: st.banked?.coins ?? 0 },
    focusId: st.focusId ?? null, recallUntil: round(st.recallUntil ?? 0), dodgeReadyAt: round(st.dodgeReadyAt ?? 0),
    burst: st.burst ? { available: Boolean(st.burst.available), gauge: round(st.burst.gauge ?? 0), max: st.burst.max ?? 1, phase: st.burst.phase ?? 'NONE' } : null,
    extraction: st.extraction ? { x: st.extraction.x, y: st.extraction.y, radius: st.extraction.radius, progress: round(st.extraction.progress ?? 0), open: Boolean(st.extraction.open) } : null,
    items: (st.items ?? []).map(item => ({ id: item.id, usable: item.usable, count: item.count, readyAt: round(item.readyAt ?? 0) })),
    hand: (st.hand ?? []).map(card => ({ id: card.id, kind: card.kind, charges: card.charges, max: card.max, readyAt: round(card.readyAt ?? 0) })),
    moves: (st.moves ?? []).map(move => ({ slot: move.slot, id: move.id, ultimate: move.ultimate, energy: move.energy, readyAt: round(move.readyAt ?? 0), ready: move.ready })),
    offer: st.offer ? { id: st.offer.id, reason: st.offer.reason, options: st.offer.options } : null,
    boons: (st.boons ?? []).map(boon => ({ id: boon.id, stacks: boon.stacks, rarity: boon.rarity })),
    nearEvent: st.nearEvent ?? null,
    shop: st.shop ? { eventId: st.shop.eventId, wares: st.shop.wares.map(ware => ({ index: ware.index, id: ware.id, sold: Boolean(ware.sold), price: ware.price })) } : null,
    speed: Math.round(me.speed ?? 0)
  };
  if (!same(memo, 'me', own)) view.me = own;
  return view;
}

function markFor(mark, id, core, masks) {
  const friendly = mark.team === id || (mark.friendly && mark.team !== 'W' && !core.atWar(id, mark.team));
  const out = { id: mark.id, friendly, cancelled: Boolean(mark.cancelled), resolved: Boolean(mark.resolved), x: coarse(mark.x), y: coarse(mark.y),
    startedAt: round(mark.startedAt), hitsAt: round(mark.hitsAt), shape: mark.shape, radius: mark.radius, sourceId: mark.sourceId };
  for (const key of ['lockAt', 'inner', 'angle', 'spread', 'halfWidth', 'length']) if (mark[key] !== undefined && mark[key] !== null) out[key] = typeof mark[key] === 'number' ? round(mark[key]) : mark[key];
  if (masks) out.team = mark.team === id ? 'P' : masks.get(mark.team) ?? 'W';
  return out;
}

/**
 * One person's events as they may see them: their own side is `P`, every other side its board seat; other people's
 * tamers and partners are entrants; the seat and trip tags are gone. memo: worldView's (it knows the zone's people).
 */
export function worldEventsFor(trip, id, events, memo) {
  memo.masks ??= worldMasks(trip);
  const masks = memo.masks, others = memo.others ?? new Map(), core = trip.zoneOf(id);
  const name = team => (team === id ? 'P' : masks.get(team) ?? team);
  const out = [];
  for (const event of events) {
    const copy = {}, news = ENTRANT_NEWS[event.type];
    for (const [key, value] of Object.entries(event)) {
      if (UNSENT.has(key) || (news && key !== 'type' && !news.includes(key))) continue;
      if (TEAM_KEYS.has(key) && typeof value === 'string') copy[key] = name(value);
      else if (key === 'mark' && value && typeof value === 'object') copy.mark = core ? markFor(value, id, core, masks) : null;
      else copy[key] = value;
    }
    if (event.type === 'TELEGRAPH' && core) copy.friendly = event.friendly && (event.team === undefined || !core.atWar(id, event.team));
    if (others.has(event.targetId) && SEAT_KINDS[copy.kind]) copy.kind = SEAT_KINDS[copy.kind];
    if (others.has(event.sourceId) && SEAT_KINDS[copy.sourceKind]) copy.sourceKind = SEAT_KINDS[copy.sourceKind];
    out.push(copy);
  }
  return out;
}

// ---- the client's half ------------------------------------------------------------------------

const BLANK_BODY = () => ({ id: 0, kind: 'MINION', team: 'W', speciesId: null, x: 0, y: 0, vx: 0, vy: 0, facing: 1, radius: 5, hp: 1, maxHp: 1,
  hitUntil: 0, flashUntil: 0, attackUntil: 0, attackAngle: 0, castId: 0, alert: false, burnUntil: 0, poisonUntil: 0 });

const GLIDE_SECONDS = 0.5;   // views come every 0.1 s: this long without one, the guess stops

/**
 * The client's copy of its zone. kitOf(speciesId) -> a partner's kit (resolveWorldPartner(...)), for the effects'
 * art preloading; it is called once per species and kept. Returns { state, apply(view, { lead }), glide(dt), setLeft,
 * rivals(), kit, speed, body(id) }. Positions are targets the client glides to; `lead` (seconds) puts the person's own
 * tamer that far ahead of the server's place along its way, so a stick the server has not heard yet is not undone.
 */
export function createWorldMirror({ kitOf = () => null } = {}) {
  const state = {
    mapId: null, time: 0, status: 'RUNNING', danger: 1, dangerProgress: 0, level: 1, xp: 0, xpToNext: 1, coins: 0, carried: { coins: 0 }, banked: { coins: 0 },
    focusId: null, recallUntil: 0, dodgeReadyAt: 0, burst: null, extraction: null, items: [], hand: [], moves: [], offer: null, boons: [], nearEvent: null, shop: null,
    tamer: BLANK_BODY(), partner: BLANK_BODY(), enemies: [], bullets: [], telegraphs: [], chests: [], drops: [], zones: [], events: [], rivals: [], feed: []
  };
  state.tamer.kind = 'TAMER'; state.partner.kind = 'PARTNER';
  const bodies = new Map();       // id -> body object on the field now
  const parked = new Map();       // id -> body object that went out of reach: it comes back as itself, and the scene draws it a new view
  const kits = new Map();
  let rivalList = [], ownKit = null, speed = 0, quiet = 0;

  function reset(mapId) {
    bodies.clear(); parked.clear(); state.enemies.length = 0; state.bullets.length = 0; state.telegraphs.length = 0;
    state.chests.length = 0; state.drops.length = 0; state.zones.length = 0; state.events.length = 0; rivalList = [];
    delete state.tamer.seen; delete state.partner.seen;
    state.mapId = mapId;
  }
  const kitFor = speciesId => { if (!kits.has(speciesId)) kits.set(speciesId, kitOf(speciesId)); return kits.get(speciesId); };
  // Lists the scene follows by id keep their objects.
  function syncList(list, items) {
    const byId = new Map(list.map(item => [item.id, item]));
    list.length = 0;
    for (const item of items) list.push(Object.assign(byId.get(item.id) ?? {}, item));
  }
  const OWN = new Set(['TAMER', 'PARTNER']);
  function park(id) {
    const body = bodies.get(id);
    bodies.delete(id);
    if (!body || OWN.has(body.kind)) return;
    const at = state.enemies.indexOf(body);
    if (at >= 0) state.enemies.splice(at, 1);
    parked.set(id, body);
  }

  function apply(view, { lead = 0 } = {}) {
    quiet = 0;
    // Another zone: everything starts again. The same zone sent afresh (a line that came back): the bodies it no
    // longer names leave, the others keep their objects.
    const again = Boolean(view.fresh) && view.z === state.mapId;
    if (view.z !== state.mapId) reset(view.z);
    // The server's clock wins when it is far off; otherwise the client's runs on and is pulled to it.
    state.time = Math.abs(view.zt - state.time) > 0.3 ? view.zt : state.time + (view.zt - state.time) * 0.25;
    for (const [key, head] of Object.entries(view.n ?? {})) {
      const id = Number(key);
      let body = head.k === 'TAMER' ? state.tamer : head.k === 'PARTNER' ? state.partner : bodies.get(id) ?? parked.get(id);
      if (!body || (!OWN.has(head.k) && body.kind !== head.k)) body = BLANK_BODY();
      parked.delete(id);
      Object.assign(body, { id, kind: head.k, radius: head.r, speciesId: head.s ?? null });
      if (head.style) body.style = head.style;
      body.hunter = Boolean(head.hunter);
      if (head.name !== undefined) body.teamName = head.name;
      if (head.look !== undefined) body.look = head.look;
      bodies.set(id, body);
      if ((head.k === 'PARTNER' || head.k === 'RIVAL_PARTNER') && head.s) { body.kit = kitFor(head.s); if (head.k === 'PARTNER') ownKit = body.kit; }
      if (!OWN.has(head.k) && !state.enemies.includes(body)) state.enemies.push(body);
    }
    if (again) {
      const named = new Set(Object.keys(view.n ?? {}).map(Number));
      for (const id of [...bodies.keys()]) if (!named.has(id)) park(id);
    }
    for (const id of view.gone ?? []) park(id);
    const list = view.b ?? [];
    for (let i = 0; i + 6 < list.length; i += 7) {
      const body = bodies.get(list[i]);
      if (!body) continue;
      body.tx = list[i + 1]; body.ty = list[i + 2]; body.vx = list[i + 3]; body.vy = list[i + 4]; body.hp = list[i + 5]; body.facing = list[i + 6];
      if (body === state.tamer && lead > 0) { body.tx += body.vx * lead; body.ty += body.vy * lead; }
      if (!body.seen) { body.x = body.tx; body.y = body.ty; body.seen = true; }
    }
    for (const [key, changed] of Object.entries(view.x ?? {})) {
      const body = bodies.get(Number(key));
      if (!body) continue;
      for (const [field, value] of Object.entries(changed)) {
        if (field === 'speciesId' && value !== body.speciesId && (body.kind === 'PARTNER' || body.kind === 'RIVAL_PARTNER')) {
          body.kit = kitFor(value);
          if (body.kind === 'PARTNER') ownKit = body.kit;
        }
        body[field] = value;
      }
    }
    // Shots: replaced each view; the client flies them on (glide).
    const shots = view.bu ?? [];
    const pool = state.bullets.splice(0, state.bullets.length);
    for (let i = 0; i + 7 < shots.length; i += 8) {
      const shot = pool.pop() ?? {};
      Object.assign(shot, { id: shots[i], x: shots[i + 1], y: shots[i + 2], vx: shots[i + 3], vy: shots[i + 4], radius: shots[i + 5], color: shots[i + 6], bornAt: shots[i + 7] });
      state.bullets.push(shot);
    }
    if (view.mk) syncList(state.telegraphs, view.mk);
    if (view.ch) syncList(state.chests, view.ch);
    if (view.dr) syncList(state.drops, view.dr);
    if (view.ar) { state.zones.length = 0; state.zones.push(...view.ar); }
    if (view.ev) syncList(state.events, view.ev);
    if (view.rv) rivalList = view.rv.map(([tamerId, partnerId, hostile]) => ({ tamerId, partnerId, hostile: hostile === 1 }));
    if (view.me) {
      const { speed: ownSpeed, extraction, ...own } = view.me;
      speed = ownSpeed;
      if (extraction && state.extraction) Object.assign(state.extraction, extraction); else state.extraction = extraction;
      Object.assign(state, own);
    }
    return state;
  }

  /**
   * How many of the trip's seats are still out there (the HUD's count): the board as the HUD reads it, every other
   * seat an entry, the ones still out there ACTIVE. Nothing in it says who they are.
   */
  function setLeft(left, seats = 16) {
    const others = Math.max(0, seats - 1), out = Math.max(0, Math.min(others, left - (state.tamer.hp > 0 && state.status === 'RUNNING' ? 1 : 0)));
    if (state.rivals.length !== others) state.rivals = Array.from({ length: others }, () => ({ status: 'ACTIVE' }));
    state.rivals.forEach((entry, index) => { entry.status = index < out ? 'ACTIVE' : 'OUT'; });
  }

  /** Between views: bodies glide to where the server last put them, shots fly on. dt: seconds of the client's frame. */
  function glide(dt) {
    // With no word from the server for a while (the line is gone, or the trip ended) bodies finish their last step and
    // stand: a guess that runs on for ever carries them off the map.
    quiet += dt;
    if (quiet > GLIDE_SECONDS) { state.time += dt; return; }
    const k = 1 - Math.exp(-dt * 10);
    for (const body of bodies.values()) {
      if (body.tx === undefined) continue;
      // Ahead along the body's own speed, then pulled to the server's place.
      body.x += body.vx * dt; body.y += body.vy * dt;
      body.tx += body.vx * dt; body.ty += body.vy * dt;
      body.x += (body.tx - body.x) * k; body.y += (body.ty - body.y) * k;
    }
    for (const shot of state.bullets) { shot.x += shot.vx * dt; shot.y += shot.vy * dt; }
    state.time += dt;
  }

  return Object.freeze({
    state, apply, glide, reset, setLeft,
    rivals: () => rivalList,
    get kit() { return ownKit; },
    get speed() { return speed; },
    body: id => bodies.get(id) ?? null
  });
}
