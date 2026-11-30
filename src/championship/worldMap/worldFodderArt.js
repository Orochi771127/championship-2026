// World map: plain fodder monsters as the minions' bodies (2026-12-01).
//
// Owner 2026-12-01: minions should be ordinary small monsters (「有沒有那種很平凡的小怪能拿來用…拿來當小怪」);
// after a side-by-side trial in the field the Owner chose these (「好照這樣做」). Third-party pixel art under
// CC0 1.0, copied unchanged into assets/production/characters/field-minions-cc0-r1 (manifest + LICENSE
// there). Elites, bosses and every partner keep the game's own characters.
//
// Presentation only: a skin is picked per minion SPECIES, so one pack keeps one look and the battle's
// numbers, moves and bullets stay batch 2's. Each sheet is 64x64: four columns face down / up / left /
// right, four rows are walking frames (the first also stands); drawn at 2 world px per art px, the
// same scale as the tamer's sheet. A zone without a skin list keeps the game's own minions.

export const FODDER_BASE = 'assets/production/characters/field-minions-cc0-r1/';
export const FODDER_CELL = 16;
const DIRECTIONS = Object.freeze(['D', 'U', 'L', 'R']);
const WALK_FPS = 7;

// The trial zone first (the start meadow); other zones follow once the Owner has seen it move.
export const FODDER_ZONES = Object.freeze({
  hm01: Object.freeze(['slime', 'mushroom', 'mole', 'racoon', 'snake', 'beast'])
});

const hash = text => { let h = 2166136261; for (const ch of String(text)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0; return h; };

/**
 * A trip's skins for one zone: each minion species gets its own skin, in an order shuffled by the
 * trip's seed (every trip is random, Owner 2026-11-30). A species met later takes the next unused one.
 */
export function createFodderSkins(mapId, seed = 1) {
  const list = FODDER_ZONES[mapId] ?? [];
  const order = [...list];
  let state = (hash(`${mapId}:${seed}`) || 1) >>> 0;
  for (let i = order.length - 1; i > 0; i--) {
    state = Math.imul(state ^ (state >>> 15), 2246822519) >>> 0; state ^= state >>> 13;
    const j = state % (i + 1); [order[i], order[j]] = [order[j], order[i]];
  }
  const given = new Map();
  return Object.freeze({
    /** The skin a unit wears, or null (not a minion, or a zone that keeps the game's own minions). */
    of(unit) {
      if (unit?.kind !== 'MINION' || !order.length) return null;
      const key = unit.speciesId ?? `unit:${unit.id}`;
      if (!given.has(key)) given.set(key, order[given.size % order.length]);
      return given.get(key);
    },
    get size() { return given.size; }
  });
}

/** The facing a moving unit shows (D U L R), else the one it had. */
export function fodderFacing(unit, previous = 'D') {
  const vx = unit.vx ?? 0, vy = unit.vy ?? 0;
  if (Math.hypot(vx, vy) <= 4) return previous;
  return Math.abs(vx) > Math.abs(vy) ? (vx > 0 ? 'R' : 'L') : (vy > 0 ? 'D' : 'U');
}

/** The frame row: walking cycles the four rows, standing holds the first. */
export function fodderRow(unit, time) {
  return Math.hypot(unit.vx ?? 0, unit.vy ?? 0) > 4 ? Math.floor(time * WALK_FPS) % 4 : 0;
}

/** Cut a 64x64 sheet into { D, U, L, R: [4 textures], owned: [...] } (nearest filtering, pixel art). */
export async function loadFodderSheet(PIXI, key, baseUrl = globalThis.document?.baseURI) {
  const image = new Image();
  image.src = new URL(`${FODDER_BASE}${key}.png`, baseUrl).href;
  await image.decode();
  const frames = { owned: [] };
  DIRECTIONS.forEach((direction, column) => {
    frames[direction] = [0, 1, 2, 3].map(row => {
      const canvas = document.createElement('canvas'); canvas.width = canvas.height = FODDER_CELL;
      canvas.getContext('2d').drawImage(image, column * FODDER_CELL, row * FODDER_CELL, FODDER_CELL, FODDER_CELL, 0, 0, FODDER_CELL, FODDER_CELL);
      const texture = PIXI.Texture.from(canvas); texture.source.scaleMode = 'nearest';
      frames.owned.push(texture);
      return texture;
    });
  });
  return frames;
}
