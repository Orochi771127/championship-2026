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
// The look follows how the species fights (batch 2's worldMinionStyle): RUSH closes in and bites, so it
// wears a charging beast; KITE keeps away and shoots, so it wears something that spits or spores.
export const FODDER_ZONES = Object.freeze({
  hm01: Object.freeze({ RUSH: Object.freeze(['beast', 'mole', 'racoon']), KITE: Object.freeze(['mushroom', 'snake', 'slime']) })
});
export const fodderKeys = mapId => [...new Set(Object.values(FODDER_ZONES[mapId] ?? {}).flat())];

const hash = text => { let h = 2166136261; for (const ch of String(text)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0; return h; };

/**
 * A trip's skins for one zone: each minion species gets its own skin, in an order shuffled by the
 * trip's seed (every trip is random, Owner 2026-11-30). A species met later takes the next unused one.
 */
export function createFodderSkins(mapId, seed = 1) {
  const lists = FODDER_ZONES[mapId] ?? {};
  let state = (hash(`${mapId}:${seed}`) || 1) >>> 0;
  const shuffled = list => {
    const order = [...list];
    for (let i = order.length - 1; i > 0; i--) {
      state = Math.imul(state ^ (state >>> 15), 2246822519) >>> 0; state ^= state >>> 13;
      const j = state % (i + 1); [order[i], order[j]] = [order[j], order[i]];
    }
    return order;
  };
  const orders = { RUSH: shuffled(lists.RUSH ?? []), KITE: shuffled(lists.KITE ?? []) };
  const given = new Map(), counts = { RUSH: 0, KITE: 0 };
  return Object.freeze({
    /** The skin a unit wears, or null (not a minion, or a zone that keeps the game's own minions). */
    of(unit) {
      if (unit?.kind !== 'MINION') return null;
      const style = unit.style === 'RUSH' ? 'RUSH' : 'KITE', order = orders[style];
      if (!order.length) return null;
      const key = unit.speciesId ?? `unit:${unit.id}`;
      if (!given.has(key)) given.set(key, order[counts[style]++ % order.length]);
      return given.get(key);
    },
    get size() { return given.size; }
  });
}

/**
 * The attack read on a fodder body (drawing only), from batch 2's timers: a biter (RUSH) rears back
 * during its wind-up (`bite.at`), then lunges along `attackAngle`; a shooter (KITE) puffs up and
 * recoils as it fires. { dx, dy, sx, sy } in world px and scale, rest when not attacking.
 */
export function fodderAttackPose(unit, time) {
  const rest = { dx: 0, dy: 0, sx: 1, sy: 1 };
  if (!(time < unit.attackUntil) || unit.hp <= 0) return rest;
  const cos = Math.cos(unit.attackAngle ?? 0), sin = Math.sin(unit.attackAngle ?? 0);
  if (unit.style === 'RUSH') {
    const strikeAt = unit.bite?.at ?? unit.attackUntil - 0.15;
    if (time < strikeAt) { const p = Math.min(1, 1 - (strikeAt - time) / 0.32); return { dx: -cos * 3 * p, dy: -sin * 1.5 * p, sx: 1 + 0.12 * p, sy: 1 - 0.14 * p }; }
    const p = Math.max(0, 1 - (time - strikeAt) / 0.15);
    return { dx: cos * 7 * p, dy: sin * 3.5 * p, sx: 1 - 0.08 * p, sy: 1 + 0.12 * p };
  }
  const p = Math.max(0, Math.min(1, (unit.attackUntil - time) / 0.3));
  return { dx: -cos * 2 * p, dy: -sin * 1 * p, sx: 1 + 0.1 * p, sy: 1 + 0.1 * p };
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
