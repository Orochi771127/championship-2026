// BM04 island tide (Owner 2026-12-08, RELAY_FIELD_TIDE_20261208).
// 「場地突然升起岩石或可以站的地板，然後水會漲起來，只有水系的才可以在水裡行動，其他的…就是要跳那個岩石或可以站的地方來對戰」
// Q1 = C: water types swim; winged partners fly over the water, visibly. Q2 = a: a walker that ends up in deep water
// sinks, takes damage and is pulled back onto the nearest platform.
//
// Owner 2026-12-08 (after the first pass): the platforms are seven small round daises in an irregular scatter
// 「7個小圓臺當作跳台」「圓台可以不規則排列嗎」; they rise when the tide is about to come in 「圓台應該是要快漲潮時才升起來」;
// and at high tide the whole field is water but for the daises 「漲潮後整片地圖就露出小圓臺 其他都是水域」.
//
// The lagoon is ankle-deep (SHALLOW) between floods. Each flood: a warning, at whose start the daises and two coral
// walls rise out of the shallows (dry GROUND) while the water starts to climb; then the tide comes in and every other
// lagoon cell turns to deep WATER. Walkers cross the 2-3 cell water between neighbouring daises by jumping. When the
// tide goes out the walls sink, the water drains, and the daises settle back into the shallows.
//
// The scatter looks irregular but is point-symmetric about the lagoon's middle, so either side starts on the same
// ground (the side is random every match). Pure rules: the grid owns terrain, the simulation owns bodies. Centres are
// landscape [x, y] in cells (cell corners at whole numbers) on the 52 x 34 relay grid; portrait maps rotate them like
// every other relay rect.
import { DATA_ARENA_TERRAIN as T } from './dataArenaConfig.js';

export const RELAY_TIDE_FIELD = 'field_bm04_01';

export const RELAY_TIDE_RULES = Object.freeze({
  // The arena's own timed tide pools follow the same clock on this field, so the pools on the two middling daises open
  // while the tide is in.
  firstWarning: 10, warningSeconds: 3, activeSeconds: 10, intervalSeconds: 24,
  riseSeconds: 0.8, ebbSeconds: 1.2, padRiseSeconds: 1, padSinkSeconds: 1,
  hopSeconds: 0.42, hopHeight: 34, hopCooldown: 0.45, hopInset: 26, hopReach: 3, channelHalfWidth: 1.6,
  sinkSeconds: 0.75, sinkDamageShare: 0.06, sinkInvulnerable: 1,
  swimSpeed: 1.15, coverHp: 130,
  // Moves meet the flood (Owner 2026-12-08 「水要能導電跟結冰」「可以跟技能交互作用」). Thunder that reaches open water
  // charges the water within shockRadius cells for shockSeconds (dry daises and ice stop it); a body of the other side in
  // that water loses shockShare of its health every shockTick (before type matchups), the first time with a short
  // paralysis. Ice freezes open water into
  // floes a walker can stand on for floeSeconds (a body hit in the water is held floeRoot seconds); fire melts floes.
  // Kept local (Owner: 「這張地圖 要做這些會不會太小」): one charge covers about 8 % of the water.
  shockSeconds: 1.5, shockRadius: 5, shockTick: 0.5, shockShare: 0.03, shockParalyze: 0.6,
  floeSeconds: 6, floeRoot: 0.8, trailRadius: 1.1, hitFloeRadius: 1.6, areaFloeRadius: 4
});
// Water and ice types swim the flood, faster than they walk (Owner 2026-12-08 Q1 = C, 「水系冰系的在水裡 移動速度也會變快」);
// a winged one flies instead.
export const RELAY_TIDE_SWIM_ELEMENTS = Object.freeze(['water', 'frost']);

// Big, middling and small (Owner reference 2026-12-08, 「像這種感覺」: an open sea with round stands of every size):
// the two home daises and the tall centre one (radius 3) hold two bodies with room to turn, the two middling ones
// (2.5) wind between them, and two small ones (2) stand off to the sides. Every neighbour is 1.5-3 cells of water
// away (a jump); the middling daises hold the tide pools.
export const RELAY_TIDE_PLATFORMS = Object.freeze([
  Object.freeze({ id: 'H1', center: Object.freeze([11, 18]), radius: 3, height: 0.5 }),
  Object.freeze({ id: 'P1', center: Object.freeze([18.5, 21.5]), radius: 2.5, height: 0.6 }),
  Object.freeze({ id: 'Q1', center: Object.freeze([21, 15]), radius: 2, height: 0.45 }),
  Object.freeze({ id: 'C', center: Object.freeze([26, 20]), radius: 3, height: 0.95 }),
  Object.freeze({ id: 'Q2', center: Object.freeze([31, 25]), radius: 2, height: 0.45 }),
  Object.freeze({ id: 'P2', center: Object.freeze([33.5, 18.5]), radius: 2.5, height: 0.6 }),
  Object.freeze({ id: 'H2', center: Object.freeze([41, 22]), radius: 3, height: 0.5 })
]);
// Spawn cells on the home daises (the player starts east; relayMapForSide trades them) and the pool cells.
export const RELAY_TIDE_SPAWNS = Object.freeze({ east: Object.freeze([41, 22]), west: Object.freeze([10, 17]) });
export const RELAY_TIDE_ZONES = Object.freeze([Object.freeze([18, 21]), Object.freeze([33, 18])]);
// Coral walls out in the water (cells [col, row, width, height]), point-symmetric: cover for swimmers and against
// long shots across the flood, never across a jump.
export const RELAY_TIDE_COVER = Object.freeze([Object.freeze([14, 11, 2, 1]), Object.freeze([36, 28, 2, 1])]);

const ROWS = 34;
const rotateRect = ([c, r, w, h]) => [ROWS - r - h, c, h, w];
const rotatePoint = ([x, y]) => [ROWS - y, x];

/** The cells of a dais: every cell whose centre lies within its radius. */
export function relayTideDaisCells([cx, cy], radius) {
  const cells = [];
  for (let r = Math.floor(cy - radius); r <= Math.ceil(cy + radius); r++) {
    for (let c = Math.floor(cx - radius); c <= Math.ceil(cx + radius); c++) {
      if (Math.hypot(c + 0.5 - cx, r + 0.5 - cy) <= radius + 1e-6) cells.push([c, r]);
    }
  }
  return cells;
}

/** Daises, cover and the jump channels between neighbouring daises, in the map's own orientation. */
export function relayTideLayout(portrait = false) {
  const R = RELAY_TIDE_RULES;
  const platforms = RELAY_TIDE_PLATFORMS.map(({ id, center, radius, height }) => {
    const [cx, cy] = portrait ? rotatePoint(center) : [...center];
    const cells = relayTideDaisCells([cx, cy], radius);
    const cols = cells.map(([c]) => c), rows = cells.map(([, r]) => r);
    const col = Math.min(...cols), row = Math.min(...rows);
    return { id, cx, cy, radius, rise: height, cells, col, row, width: Math.max(...cols) - col + 1, height: Math.max(...rows) - row + 1 };
  });
  const links = [];
  for (let i = 0; i < platforms.length; i++) for (let j = i + 1; j < platforms.length; j++) {
    const a = platforms[i], b = platforms[j];
    const gap = Math.hypot(b.cx - a.cx, b.cy - a.cy) - a.radius - b.radius;
    if (gap >= 1 && gap <= R.hopReach) links.push({ a: a.id, b: b.id, gap });
  }
  return { platforms, links, cover: RELAY_TIDE_COVER.map((rect) => (portrait ? rotateRect(rect) : [...rect])) };
}

/**
 * The tide for one match on the island field. `bodies()` returns the active [player, rival]; `emit` takes events.
 * `step(dt, roundTime)` runs on the fight clock (the held films stop it like every other field rule).
 */
export function createRelayTide({ map, grid, emit, bodies }) {
  const R = RELAY_TIDE_RULES;
  const cell = grid.cell;
  const layout = relayTideLayout(Boolean(map.portrait));
  const byId = new Map(layout.platforms.map((p) => [p.id, p]));
  const onPlatform = new Uint8Array(grid.count);
  for (const p of layout.platforms) for (const [c, r] of p.cells) if (grid.inBounds(c, r)) onPlatform[grid.index(c, r)] = 1;
  // The lagoon: every cell that is shallow water at the start. Only these change.
  const lagoon = [];
  for (let i = 0; i < grid.count; i++) if (grid.terrain[i] === T.SHALLOW) lagoon.push(i);
  const floodCells = lagoon.filter((i) => !onPlatform[i]);
  const platformCells = lagoon.filter((i) => onPlatform[i]);
  // Jump channels: the water cells along the line between two neighbouring daises (cell -> link).
  const linkOf = new Map(), across = new Map();
  for (const link of layout.links) {
    const a = byId.get(link.a), b = byId.get(link.b);
    const len = Math.hypot(b.cx - a.cx, b.cy - a.cy), ux = (b.cx - a.cx) / len, uy = (b.cy - a.cy) / len;
    const c0 = Math.floor(Math.min(a.cx, b.cx) - 3), c1 = Math.ceil(Math.max(a.cx, b.cx) + 3);
    const r0 = Math.floor(Math.min(a.cy, b.cy) - 3), r1 = Math.ceil(Math.max(a.cy, b.cy) + 3);
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
      if (!grid.inBounds(c, r)) continue;
      const i = grid.index(c, r);
      if (onPlatform[i] || grid.terrain[i] !== T.SHALLOW) continue;
      const dx = c + 0.5 - a.cx, dy = r + 0.5 - a.cy, t = dx * ux + dy * uy, off = Math.abs(dx * uy - dy * ux);
      if (t < a.radius - 0.5 || t > len - b.radius + 0.5 || off > R.channelHalfWidth) continue;
      if (across.has(i) && across.get(i) <= off) continue;
      linkOf.set(i, link); across.set(i, off);
    }
  }
  const hopCells = [...linkOf.keys()];
  const px = (p) => ({ id: p.id, x: p.cx * cell, y: p.cy * cell, r: p.radius * cell, rise: p.rise,
    col: p.col, row: p.row, width: p.width, height: p.height });
  const state = {
    kind: 'TIDE', phase: 'CALM', cycle: -1, remaining: R.firstWarning, level: 0, rise: 0, raise: 0, flooded: false, raised: false,
    platforms: layout.platforms.map(px),
    links: layout.links.map((l) => ({ ...l })),
    cover: []
  };
  let phaseKey = '', ebbFrom = -Infinity;

  // The tide is about to come in: the daises and the coral walls rise out of the shallows.
  function raise() {
    if (state.raised) return;
    grid.setTerrainCells(platformCells, T.GROUND);
    state.raised = true;
    const events = [];
    state.cover = [];
    for (const [col, row, width, height] of layout.cover) {
      const x0 = col * cell, y0 = row * cell, x1 = (col + width) * cell, y1 = (row + height) * cell;
      const occupied = bodies().some((b) => b && b.hp > 0
        && Math.hypot(Math.max(0, x0 - b.x, b.x - x1), Math.max(0, y0 - b.y, b.y - y1)) <= (b.radius ?? 24) + 3);
      if (occupied) continue;
      const prop = grid.spawnTemporaryProp({ col, row, width, height, owner: 'arena-tide', material: 'CORAL', hp: R.coverHp, overWater: true,
        ttl: R.warningSeconds + R.activeSeconds + 2, maxPerOwner: 0, events });
      if (prop) state.cover.push(prop.id);
    }
    emit({ type: 'TIDE_WARNING', cycle: state.cycle, platforms: state.platforms.map((p) => ({ id: p.id, x: p.x, y: p.y, r: p.r })) });
    for (const event of events) emit(event);
  }
  // The tide comes in: everything but the daises is deep water.
  function flood() {
    raise();
    grid.setTerrainCells(floodCells, T.WATER);
    grid.setHopCells(hopCells, true);
    state.flooded = true;
    emit({ type: 'TIDE_FLOOD', cycle: state.cycle, platforms: state.platforms.map((p) => p.id) });
  }
  // The tide goes out: the walls sink, the water drains, and the daises settle back into the shallows.
  function ebb() {
    if (!state.raised) return;
    const events = [];
    grid.retractTemporaryProps('arena-tide', events);
    for (const event of events) emit(event);
    grid.setHopCells(hopCells, false);
    grid.setTerrainCells(floodCells, T.SHALLOW);
    grid.setTerrainCells(platformCells, T.SHALLOW);
    state.flooded = false;
    state.raised = false;
    state.cover = [];
    emit({ type: 'TIDE_EBB', cycle: state.cycle, platforms: state.platforms.map((p) => ({ id: p.id, x: p.x, y: p.y, r: p.r })) });
  }

  function step(dt, roundTime) {
    let phase = 'CALM', into = 0, cycle = state.cycle;
    if (roundTime >= R.firstWarning) {
      cycle = Math.floor((roundTime - R.firstWarning) / R.intervalSeconds);
      into = roundTime - R.firstWarning - cycle * R.intervalSeconds;
      phase = into < R.warningSeconds ? 'WARNING' : into < R.warningSeconds + R.activeSeconds ? 'FLOOD' : 'CALM';
    }
    state.cycle = cycle;
    state.phase = phase;
    state.remaining = roundTime < R.firstWarning ? R.firstWarning - roundTime
      : phase === 'WARNING' ? R.warningSeconds - into
      : phase === 'FLOOD' ? R.warningSeconds + R.activeSeconds - into : R.intervalSeconds - into;
    const key = `${cycle}:${phase}`;
    if (key !== phaseKey) {
      phaseKey = key;
      if (phase === 'WARNING') raise();
      if (phase === 'FLOOD') flood();
      if (phase === 'CALM' && state.raised) { ebbFrom = roundTime; ebb(); }
    }
    // What the picture shows. The water creeps up a quarter over the warning, floods in, and drains on the ebb;
    // the daises rise over the warning's first second and settle once the water has gone.
    const sinceFlood = phase === 'FLOOD' ? into - R.warningSeconds : 0;
    const sinceEbb = roundTime - ebbFrom;
    const ebbing = phase === 'CALM' && sinceEbb < R.ebbSeconds ? 1 - sinceEbb / R.ebbSeconds : 0;
    state.rise = phase === 'FLOOD' ? Math.min(1, sinceFlood / R.riseSeconds) : ebbing;
    state.level = phase === 'WARNING' ? 0.25 * Math.min(1, into / R.warningSeconds)
      : phase === 'FLOOD' ? 0.25 + 0.75 * state.rise : ebbing;
    state.raise = phase === 'WARNING' ? Math.min(1, into / R.padRiseSeconds)
      : phase === 'FLOOD' ? 1
      : sinceEbb < R.ebbSeconds ? 1
      : sinceEbb < R.ebbSeconds + R.padSinkSeconds ? 1 - (sinceEbb - R.ebbSeconds) / R.padSinkSeconds : 0;
  }

  /** The dais under (x, y), or null. `inset` keeps a body's radius inside the rim. */
  function platformAt(x, y, inset = 0) {
    for (const p of state.platforms) if (Math.hypot(x - p.x, y - p.y) <= p.r - inset) return p;
    return null;
  }
  /** The closest point a body of `radius` can stand on any dais. */
  function nearestPlatformPoint(x, y, radius = 24) {
    let best = null, bestD = Infinity;
    for (const p of state.platforms) {
      const reach = Math.max(1, p.r - Math.min(radius + 4, p.r - 1));
      const dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy);
      const k = d > reach ? reach / d : 1;
      const tx = p.x + dx * k, ty = p.y + dy * k;
      const gap = Math.hypot(tx - x, ty - y);
      if (gap < bestD) { bestD = gap; best = { x: tx, y: ty, id: p.id, distance: gap }; }
    }
    return best;
  }
  /**
   * A walker whose centre has entered a jump channel: where it lands. It jumps to the dais whose centre is
   * farther away (the one it is not leaving), landing `hopInset` inside that dais's rim on the side facing it.
   */
  function hopLanding(x, y) {
    const c = grid.cellOf(x), r = grid.cellOf(y);
    if (!grid.inBounds(c, r)) return null;
    const link = linkOf.get(grid.index(c, r));
    if (!link) return null;
    const a = state.platforms.find((p) => p.id === link.a), b = state.platforms.find((p) => p.id === link.b);
    const far = Math.hypot(x - a.x, y - a.y) > Math.hypot(x - b.x, y - b.y) ? a : b;
    const dx = x - far.x, dy = y - far.y, d = Math.hypot(dx, dy) || 1;
    const reach = far.r - R.hopInset;
    return { x: far.x + dx / d * reach, y: far.y + dy / d * reach, platform: far.id };
  }

  return Object.freeze({ state, step, platformAt, nearestPlatformPoint, hopLanding, layout, rules: R,
    isHopCell: (i) => linkOf.has(i) });
}
