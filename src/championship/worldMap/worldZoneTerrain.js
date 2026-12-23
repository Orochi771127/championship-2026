// World map: one zone's ground, read from a hunt map's walkability (read-only).
//
// The hunt mode owns these maps; this module only decodes the same run-length data
// (hunt-art-expansions-20261023.json `environments[fieldId]`) for the new mode.
// Product rules of the new mode, not of the hunt: water is walkable but slow, and a
// body slides along what blocks it.

export const WORLD_TILE = 16;            // world px per tile, as in the hunt
export const WORLD_ZONE_TILES = 180;
export const WORLD_ZONE_SIZE = WORLD_TILE * WORLD_ZONE_TILES;
export const WORLD_WATER_SPEED = 0.6;    // share of speed kept while wading

const BLOCKED = 1, WATER = 2;

export function createWorldZoneTerrain(environment) {
  const { width, height, terrainRuns } = environment ?? {};
  if (width !== WORLD_ZONE_TILES || height !== WORLD_ZONE_TILES || !Array.isArray(terrainRuns)) throw new Error('WORLD_ZONE_TERRAIN_SHAPE');
  const cells = new Uint8Array(width * height);
  let at = 0;
  for (const [count, value] of terrainRuns) { cells.fill(value, at, at + count); at += count; }
  if (at !== cells.length) throw new Error('WORLD_ZONE_TERRAIN_LENGTH');

  const valueAtTile = (tx, ty) => tx < 0 || ty < 0 || tx >= width || ty >= height ? BLOCKED : cells[ty * width + tx];
  const valueAt = (x, y) => valueAtTile(Math.floor(x / WORLD_TILE), Math.floor(y / WORLD_TILE));
  const walkableAt = (x, y) => valueAt(x, y) !== BLOCKED;
  // A body is a small circle: its centre and four rim points must stand on ground.
  const fits = (x, y, radius) => walkableAt(x, y) && walkableAt(x - radius, y) && walkableAt(x + radius, y)
    && walkableAt(x, y - radius) && walkableAt(x, y + radius);

  // Which stretch of joined walkable tiles a place belongs to (-1 on blocked ground); found once, when first asked.
  let pieces = null;
  function pieceAtTile(tx, ty) {
    if (valueAtTile(tx, ty) === BLOCKED) return -1;
    if (!pieces) {
      pieces = new Int16Array(cells.length).fill(-1);
      const queue = new Int32Array(cells.length);
      for (let start = 0, piece = 0; start < cells.length; start++) {
        if (pieces[start] >= 0 || cells[start] === BLOCKED) continue;
        let head = 0, tail = 1; queue[0] = start; pieces[start] = piece;
        while (head < tail) {
          const at = queue[head++], x = at % width, y = (at - x) / width;
          for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
            if (valueAtTile(nx, ny) === BLOCKED || pieces[ny * width + nx] >= 0) continue;
            pieces[ny * width + nx] = piece; queue[tail++] = ny * width + nx;
          }
        }
        piece++;
      }
    }
    return pieces[ty * width + tx];
  }

  return Object.freeze({
    width, height, cells, valueAtTile, valueAt, walkableAt, fits, pieceAtTile,
    waterAt: (x, y) => valueAt(x, y) === WATER,
    speedAt: (x, y) => valueAt(x, y) === WATER ? WORLD_WATER_SPEED : 1,
    /** Move by (dx, dy), sliding along blocked ground. Returns the new position. */
    slide(x, y, dx, dy, radius = 5) {
      // Long steps are cut so a fast body cannot jump a one-tile wall.
      const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / (WORLD_TILE / 2)));
      const sx = dx / steps, sy = dy / steps;
      for (let i = 0; i < steps; i++) {
        if (fits(x + sx, y + sy, radius)) { x += sx; y += sy; }
        else if (fits(x + sx, y, radius)) x += sx;
        else if (fits(x, y + sy, radius)) y += sy;
        else break;
      }
      return { x, y };
    },
    /** A walkable spot near (x, y), searched outward in rings of one tile. */
    nearestOpen(x, y, radius = 5, reach = 12) {
      if (fits(x, y, radius)) return { x, y };
      for (let ring = 1; ring <= reach; ring++) {
        for (let step = 0; step < ring * 8; step++) {
          const angle = step / (ring * 8) * Math.PI * 2;
          const px = x + Math.cos(angle) * ring * WORLD_TILE, py = y + Math.sin(angle) * ring * WORLD_TILE;
          if (fits(px, py, radius)) return { x: px, y: py };
        }
      }
      return null;
    }
  });
}

/**
 * Can a tamer walk there? Some maps have small openings closed in by rock: scenery, no way in. Returns (x, y) => boolean
 * for a zone: the ground its exits and warp points stand on. A zone without either is open everywhere.
 */
export function worldReachable(zone, terrain) {
  const open = new Set(), far = WORLD_ZONE_TILES - 1;
  if (!terrain.pieceAtTile) return () => true;
  const add = (tx, ty) => { const piece = terrain.pieceAtTile(tx, ty); if (piece >= 0) open.add(piece); };
  for (const { side, from, to } of zone.exits ?? []) for (let n = from; n <= to; n++) {
    if (side === 'N' || side === 'S') add(n, side === 'N' ? 0 : far); else add(side === 'W' ? 0 : far, n);
  }
  for (const warp of zone.warps ?? []) { add(...warp.a); add(...warp.b); }
  return open.size ? (x, y) => open.has(terrain.pieceAtTile(Math.floor(x / WORLD_TILE), Math.floor(y / WORLD_TILE))) : () => true;
}
