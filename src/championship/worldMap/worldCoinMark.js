// World map: its money is Bits, so it wears the game's own coin picture (Owner 2026-12-18: 「大地圖的金錢跟目前的
// 金錢的圖片有點不一樣」). The mode used to write a ◆ before every amount. The copy keeps that ◆ as the place
// where the coin stands, so no sentence and no translation changes: the screens swap the mark for the picture
// when they draw (setCoinText), and the field draws the same picture for a coin on the ground and for the
// amount that floats up from it (loadWorldCoinTexture).

const ART = '../../../assets/production/public-media-clean-20261017/currency-hud-r1/';
export const WORLD_COIN_MARK = '◆';
export const WORLD_COIN_SRC = new URL(`${ART}bits-24.png`, import.meta.url).href;
export const WORLD_COIN_SRC_2X = new URL(`${ART}bits-48.png`, import.meta.url).href;
export const WORLD_COIN_FIELD_SIZE = 14;   // a coin on the ground, in field units (the plain disc it replaces)

/** The coin as markup, for a template. */
export const worldCoinMarkup = () => `<img class="wm-bit" alt="" src="${WORLD_COIN_SRC}" srcset="${WORLD_COIN_SRC_2X} 2x">`;

/** What `text` is made of: its words, with `null` wherever a coin stands (pure: the tests read it). */
export function worldCoinParts(text) {
  const parts = [];
  String(text ?? '').split(WORLD_COIN_MARK).forEach((words, index) => {
    if (index > 0) parts.push(null);
    if (words) parts.push(words);
  });
  return parts;
}

/** Write `text` into `node`, with the coin picture wherever the copy has its ◆. */
export function setCoinText(node, text) {
  const doc = node.ownerDocument;
  node.replaceChildren(...worldCoinParts(text).map(words => {
    if (words !== null) return doc.createTextNode(words);
    const coin = doc.createElement('img');
    coin.className = 'wm-bit'; coin.alt = ''; coin.src = WORLD_COIN_SRC; coin.srcset = `${WORLD_COIN_SRC_2X} 2x`;
    return coin;
  }));
}

/**
 * The coin as a texture for the field, WORLD_COIN_FIELD_SIZE units across whatever the picture's own size.
 * Null when the picture cannot load: the field then draws its plain disc.
 */
export async function loadWorldCoinTexture(PIXI) {
  try {
    const image = new Image(); image.src = WORLD_COIN_SRC_2X; await image.decode();
    const canvas = document.createElement('canvas'); canvas.width = image.naturalWidth; canvas.height = image.naturalHeight;
    canvas.getContext('2d').drawImage(image, 0, 0);
    return new PIXI.Texture({ source: new PIXI.CanvasSource({ resource: canvas, resolution: canvas.width / WORLD_COIN_FIELD_SIZE, scaleMode: 'linear' }) });
  } catch (error) { console.warn('[world map] coin picture', error); return null; }
}
