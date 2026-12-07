// World map survival: the tamer's walking sprite (2026-12-06).
//
// The Owner chose the 16 CC0 "Townspeople" walkers by Screen Smith for the tamer (2026-11-30). They sit,
// copied unchanged, in assets/production/world-map/tamer-townspeople-cc0-r1 (manifest + LICENSE; the author
// asks that their AI origin be disclosed, which the manifest records for the credits).
// Until the tamer selection batch lets the player pick one, the world map uses character 5 (index 4, the
// red cap), the one that sat best beside the partners in the sandbox trial.
//
// Sheet: 4 x 4 blocks of 54 x 104 art px, one per character; in a block, rows face down / left / right / up
// and three 18 x 26 columns walk (the middle one stands). Drawn at 2 world px per art px.
// Read the facing from the face and hair, never from a cap: character 5 wears its cap backwards, so its
// peak points behind it (checked 2026-12-06 against character 2, whose hair trails behind the face).

export const WORLD_TAMER_SHEET = 'assets/production/world-map/tamer-townspeople-cc0-r1/townspeople-walk.png';
/** The same 16 characters standing, full body, 4 x 4 cells of 64 x 64 in the walkers' order (the picker shows them). */
export const WORLD_TAMER_PORTRAITS = 'assets/production/world-map/tamer-townspeople-cc0-r1/townspeople-portraits.png';
export const WORLD_TAMER_COUNT = 16;
export const WORLD_TAMER_DEFAULT = 4;
const BLOCK = Object.freeze({ width: 54, height: 104, perRow: 4 });
export const WORLD_TAMER_ROWS = Object.freeze(['D', 'L', 'R', 'U']);

/** The walking sheet of one of the 16 characters, as loadTamerSheet reads it. Out-of-range indices fall back to the default. */
export function worldTamerAvatar(index = WORLD_TAMER_DEFAULT, baseUrl = globalThis.document?.baseURI) {
  const pick = Number.isInteger(index) && index >= 0 && index < WORLD_TAMER_COUNT ? index : WORLD_TAMER_DEFAULT;
  const url = baseUrl ? new URL(WORLD_TAMER_SHEET, baseUrl).href : WORLD_TAMER_SHEET;
  return Object.freeze({ index: pick, url, cellWidth: 18, cellHeight: 26, rows: WORLD_TAMER_ROWS,
    originX: (pick % BLOCK.perRow) * BLOCK.width, originY: Math.floor(pick / BLOCK.perRow) * BLOCK.height });
}

/** Where one character stands on the portraits sheet (64 x 64 cells, same order as the walkers). */
export function worldTamerPortrait(index = WORLD_TAMER_DEFAULT, baseUrl = globalThis.document?.baseURI) {
  const pick = Number.isInteger(index) && index >= 0 && index < WORLD_TAMER_COUNT ? index : WORLD_TAMER_DEFAULT;
  const url = baseUrl ? new URL(WORLD_TAMER_PORTRAITS, baseUrl).href : WORLD_TAMER_PORTRAITS;
  return Object.freeze({ index: pick, url, size: 64, x: (pick % 4) * 64, y: Math.floor(pick / 4) * 64, sheet: 256 });
}
