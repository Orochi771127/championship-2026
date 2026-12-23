// Partners whose own drawings beat their wings (WING_FLIGHT_20261223, Owner 2026-12-23: 「只要有翅膀拍動的圖，就可以
// 另外做成飛行移動」). One list for every scene: who can fly and how it flies. The drawings each one uses are in
// presentation/wingFlightArt.js; nothing here changes a species record, a save or which moves a partner may learn.
//
// Flying is a way of showing a winged body move (Owner: 「會飛只是一種演出效果，不影響出招」): no speed, damage, reach or
// ground rule reads any of this.
// up / down: seconds from the ground to full height and back. air: seconds it stays up on a full rest.
// rest: seconds on the ground from empty to full.
// height: how far the body rises in 3v3 (world px, a body is about 75 tall). field: the same on the ranch and in the
// hunt (native px, a body is about 30 to 40 tall). bob: how far a wing beat carries it up and down in 3v3.
export const WING_STYLES = Object.freeze({
  HOVER: Object.freeze({ height: 28, field: 11, up: 0.36, down: 0.36, air: 10, rest: 4, bob: 3 }),
  BIRD: Object.freeze({ height: 40, field: 15, up: 0.42, down: 0.42, air: 8, rest: 4.5, bob: 4 }),
  DRAGON: Object.freeze({ height: 36, field: 14, up: 0.48, down: 0.44, air: 7, rest: 5, bob: 4 }),
  // Small wings on a heavy body: short, low hops through the air.
  FLUTTER: Object.freeze({ height: 22, field: 9, up: 0.32, down: 0.32, air: 4, rest: 4, bob: 2 })
});

const WINGED = Object.freeze({
  HOVER: { 49: 'GR22', 53: 'GR27', 77: 'MA09', 89: 'MA23', 100: 'MA40', 136: 'AW01', 140: 'AW06', 158: 'AW27', 162: 'AW33', 175: 'AW47', 192: 'UL09' },
  BIRD: { 56: 'GR30', 57: 'GR31', 85: 'MA17', 110: 'MA48', 112: 'MA53', 131: 'MA03', 142: 'AW09', 150: 'AW19', 154: 'AW23', 172: 'AW44',
    188: 'UL05', 193: 'UL10', 208: 'UL31' },
  DRAGON: { 55: 'GR29', 69: 'GR20', 76: 'MA08', 104: 'MA43', 105: 'MA44', 117: 'MA58', 123: 'MA28', 124: 'MA29', 127: 'MA01', 132: 'MA37', 134: 'MA51',
    144: 'AW12', 146: 'AW14', 168: 'AW40', 169: 'AW41', 176: 'AW48', 180: 'AW04', 189: 'UL06', 204: 'UL26', 218: 'UL15', 222: 'UL02', 230: 'UL03' },
  FLUTTER: { 93: 'MA30', 167: 'AW39', 170: 'AW42', 195: 'UL12' }
});

const BY_INDEX = new Map(Object.entries(WINGED).flatMap(([style, list]) => Object.entries(list)
  .map(([index, code]) => [Number(index), Object.freeze({ speciesIndex: Number(index), code, styleId: style, style: WING_STYLES[style] })])));

export const WINGED_PARTNERS = Object.freeze([...BY_INDEX.values()].sort((a, b) => a.speciesIndex - b.speciesIndex));

/** `species-154`, `championship:creature:species-154` or 154 -> how it flies, or null for a partner that walks only. */
export function wingedPartner(species) {
  if (Number.isInteger(species)) return BY_INDEX.get(species) ?? null;
  const match = /species-(\d{3})$/.exec(String(species ?? ''));
  return match ? BY_INDEX.get(Number(match[1])) ?? null : null;
}
