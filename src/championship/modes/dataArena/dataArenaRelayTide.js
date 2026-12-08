// BM04 island tide (Owner 2026-12-08, RELAY_FIELD_TIDE_20261208).
// 「場地突然升起岩石或可以站的地板，然後水會漲起來，只有水系的才可以在水裡行動，其他的…就是要跳那個岩石或可以站的地方來對戰」
// Q1 = C: water types swim; winged partners fly over the water, visibly. Q2 = a: a walker that ends up in deep water
// sinks, takes damage and is pulled back onto the nearest platform.
//
// The lagoon is ankle-deep (SHALLOW) between floods. Each flood: a warning (the water starts to rise, the platform
// sites glow under it), then the tide comes in: every lagoon cell outside the coral platforms turns to deep WATER, the
// platforms rise as dry GROUND, two coral walls rise on the centre platform, and walkers cross the 2-cell channels
// between platforms by jumping. When the tide goes out, the walls sink with the platforms and the lagoon is shallow.
//
// Pure rules: the grid owns terrain, the simulation owns bodies. Cells are landscape [col, row, width, height] on the
// 52 x 34 relay grid; portrait maps rotate them like every other relay rect.
import { DATA_ARENA_TERRAIN as T } from './dataArenaConfig.js';

export const RELAY_TIDE_FIELD = 'field_bm04_01';

export const RELAY_TIDE_RULES = Object.freeze({
  // The arena's own timed tide pools follow the same clock on this field, so the pools on the north and south
  // platforms open while the tide is in.
  firstWarning: 10, warningSeconds: 3, activeSeconds: 10, intervalSeconds: 24,
  riseSeconds: 0.8, ebbSeconds: 1.2,
  hopSeconds: 0.42, hopHeight: 34, hopCooldown: 0.45, hopInset: 26,
  sinkSeconds: 0.75, sinkDamageShare: 0.06, sinkInvulnerable: 1,
  swimSpeed: 1.15, coverHp: 130
});

// A cross of coral platforms: the two home platforms hold the spawns, the centre lane links them two cells apart,
// and the north and south platforms hold the tide pools (zones [25,10] and [26,28]).
export const RELAY_TIDE_PLATFORMS = Object.freeze([
  Object.freeze({ id: 'W', rect: Object.freeze([4, 16, 6, 7]) }),
  Object.freeze({ id: 'M1', rect: Object.freeze([12, 16, 6, 7]) }),
  Object.freeze({ id: 'C', rect: Object.freeze([20, 16, 12, 7]) }),
  Object.freeze({ id: 'M2', rect: Object.freeze([34, 16, 6, 7]) }),
  Object.freeze({ id: 'E', rect: Object.freeze([42, 16, 6, 7]) }),
  Object.freeze({ id: 'N', rect: Object.freeze([20, 8, 12, 6]) }),
  Object.freeze({ id: 'S', rect: Object.freeze([20, 25, 12, 6]) })
]);
// Coral walls on the centre platform, point-symmetric about the lane's middle.
export const RELAY_TIDE_COVER = Object.freeze([Object.freeze([23, 17, 2, 1]), Object.freeze([27, 21, 2, 1])]);

const rotate = ([c, r, w, h], rows = 34) => [rows - r - h, c, h, w];

/** Platforms, cover and the jump channels between facing platforms, in the map's own orientation. */
export function relayTideLayout(portrait = false) {
  const place = (rect) => (portrait ? rotate(rect) : [...rect]);
  const platforms = RELAY_TIDE_PLATFORMS.map(({ id, rect }) => {
    const [col, row, width, height] = place(rect);
    return { id, col, row, width, height };
  });
  const links = [];
  for (const a of platforms) for (const b of platforms) {
    // Horizontal channel: b starts 1-3 columns right of a, and their rows overlap by at least three.
    const gapX = b.col - (a.col + a.width);
    const rowLo = Math.max(a.row, b.row), rowHi = Math.min(a.row + a.height, b.row + b.height) - 1;
    if (gapX >= 1 && gapX <= 3 && rowHi - rowLo >= 2) {
      links.push({ a: a.id, b: b.id, axis: 'x', from: a.col + a.width, to: b.col - 1, lo: rowLo, hi: rowHi });
    }
    const gapY = b.row - (a.row + a.height);
    const colLo = Math.max(a.col, b.col), colHi = Math.min(a.col + a.width, b.col + b.width) - 1;
    if (gapY >= 1 && gapY <= 3 && colHi - colLo >= 2) {
      links.push({ a: a.id, b: b.id, axis: 'y', from: a.row + a.height, to: b.row - 1, lo: colLo, hi: colHi });
    }
  }
  return { platforms, links, cover: RELAY_TIDE_COVER.map(place) };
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
  for (const p of layout.platforms) for (let r = p.row; r < p.row + p.height; r++) for (let c = p.col; c < p.col + p.width; c++) {
    if (grid.inBounds(c, r)) onPlatform[grid.index(c, r)] = 1;
  }
  // The lagoon: every cell that is shallow water at the start. Only these change.
  const lagoon = [];
  for (let i = 0; i < grid.count; i++) if (grid.terrain[i] === T.SHALLOW) lagoon.push(i);
  const floodCells = lagoon.filter((i) => !onPlatform[i]);
  const platformCells = lagoon.filter((i) => onPlatform[i]);
  // Jump channels: cell -> link.
  const linkOf = new Map();
  for (const link of layout.links) {
    for (let g = link.from; g <= link.to; g++) for (let k = link.lo; k <= link.hi; k++) {
      const [c, r] = link.axis === 'x' ? [g, k] : [k, g];
      if (grid.inBounds(c, r)) linkOf.set(grid.index(c, r), link);
    }
  }
  const hopCells = [...linkOf.keys()].filter((i) => grid.terrain[i] === T.SHALLOW);
  const px = (p) => ({ id: p.id, col: p.col, row: p.row, width: p.width, height: p.height,
    x: p.col * cell, y: p.row * cell, w: p.width * cell, h: p.height * cell });
  const state = {
    kind: 'TIDE', phase: 'CALM', cycle: -1, remaining: R.firstWarning, level: 0, rise: 0, flooded: false,
    platforms: layout.platforms.map(px),
    links: layout.links.map((l) => ({ ...l })),
    cover: []
  };
  let phaseKey = '', ebbFrom = -Infinity;

  function flood() {
    grid.setTerrainCells(floodCells, T.WATER);
    grid.setTerrainCells(platformCells, T.GROUND);
    grid.setHopCells(hopCells, true);
    state.flooded = true;
    const events = [];
    state.cover = [];
    for (const [col, row, width, height] of layout.cover) {
      const x0 = col * cell, y0 = row * cell, x1 = (col + width) * cell, y1 = (row + height) * cell;
      const occupied = bodies().some((b) => b && b.hp > 0
        && Math.hypot(Math.max(0, x0 - b.x, b.x - x1), Math.max(0, y0 - b.y, b.y - y1)) <= (b.radius ?? 24) + 3);
      if (occupied) continue;
      const prop = grid.spawnTemporaryProp({ col, row, width, height, owner: 'arena-tide', material: 'CORAL', hp: R.coverHp,
        ttl: R.activeSeconds + 2, maxPerOwner: 0, events });
      if (prop) state.cover.push(prop.id);
    }
    emit({ type: 'TIDE_FLOOD', cycle: state.cycle, platforms: state.platforms.map((p) => p.id) });
    for (const event of events) emit(event);
  }
  function ebb() {
    if (!state.flooded) return;
    const events = [];
    grid.retractTemporaryProps('arena-tide', events);
    for (const event of events) emit(event);
    grid.setHopCells(hopCells, false);
    grid.setTerrainCells(floodCells, T.SHALLOW);
    grid.setTerrainCells(platformCells, T.SHALLOW);
    state.flooded = false;
    state.cover = [];
    emit({ type: 'TIDE_EBB', cycle: state.cycle });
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
      if (phase === 'WARNING') emit({ type: 'TIDE_WARNING', cycle, platforms: state.platforms.map((p) => ({ id: p.id, x: p.x + p.w / 2, y: p.y + p.h / 2 })) });
      if (phase === 'FLOOD') flood();
      if (phase === 'CALM' && state.flooded) { ebbFrom = roundTime; ebb(); }
    }
    // What the picture shows: the water creeps up a quarter during the warning, floods in, and drains on the ebb.
    const sinceFlood = phase === 'FLOOD' ? into - R.warningSeconds : 0;
    const ebbing = phase === 'CALM' && roundTime - ebbFrom < R.ebbSeconds ? 1 - (roundTime - ebbFrom) / R.ebbSeconds : 0;
    state.rise = phase === 'FLOOD' ? Math.min(1, sinceFlood / R.riseSeconds) : ebbing;
    state.level = phase === 'WARNING' ? 0.25 * Math.min(1, into / R.warningSeconds)
      : phase === 'FLOOD' ? 0.25 + 0.75 * state.rise : ebbing;
  }

  /** The platform under (x, y), or null. `inset` keeps a body's radius inside the edge. */
  function platformAt(x, y, inset = 0) {
    for (const p of state.platforms) {
      if (x >= p.x + inset && x <= p.x + p.w - inset && y >= p.y + inset && y <= p.y + p.h - inset) return p;
    }
    return null;
  }
  /** The closest point a body of `radius` can stand on any platform. */
  function nearestPlatformPoint(x, y, radius = 24) {
    let best = null, bestD = Infinity;
    for (const p of state.platforms) {
      const inset = Math.min(radius + 4, p.w / 2 - 1, p.h / 2 - 1);
      const tx = Math.max(p.x + inset, Math.min(x, p.x + p.w - inset));
      const ty = Math.max(p.y + inset, Math.min(y, p.y + p.h - inset));
      const d = Math.hypot(tx - x, ty - y);
      if (d < bestD) { bestD = d; best = { x: tx, y: ty, id: p.id, distance: d }; }
    }
    return best;
  }
  /**
   * A walker whose centre has entered a jump channel: where it lands. The far platform is the one whose edge is
   * farther from the body; the landing keeps the body's offset along the channel and sits `hopInset` inside the edge.
   */
  function hopLanding(x, y) {
    const c = grid.cellOf(x), r = grid.cellOf(y);
    if (!grid.inBounds(c, r)) return null;
    const link = linkOf.get(grid.index(c, r));
    if (!link) return null;
    const a = byId.get(link.a), b = byId.get(link.b);
    if (link.axis === 'x') {
      const aEdge = (a.col + a.width) * cell, bEdge = b.col * cell;
      const toB = Math.abs(x - aEdge) <= Math.abs(x - bEdge);
      const lx = toB ? bEdge + R.hopInset : aEdge - R.hopInset;
      const ly = Math.max((link.lo + 0.5) * cell, Math.min(y, (link.hi + 0.5) * cell));
      return { x: lx, y: ly, platform: toB ? b.id : a.id };
    }
    const aEdge = (a.row + a.height) * cell, bEdge = b.row * cell;
    const toB = Math.abs(y - aEdge) <= Math.abs(y - bEdge);
    const ly = toB ? bEdge + R.hopInset : aEdge - R.hopInset;
    const lx = Math.max((link.lo + 0.5) * cell, Math.min(x, (link.hi + 0.5) * cell));
    return { x: lx, y: ly, platform: toB ? b.id : a.id };
  }

  return Object.freeze({ state, step, platformAt, nearestPlatformPoint, hopLanding, layout, rules: R,
    isHopCell: (i) => linkOf.has(i) });
}
