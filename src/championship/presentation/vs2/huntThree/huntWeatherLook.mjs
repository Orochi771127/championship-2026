// The light of a hunt map by hour and by weather (HUNT_WEATHER_20261223, Owner: 「日夜場景光影 HD2D」).
//
// A map's row in hd2dLook.mjs is its plain noon and its plain night. This module turns such a row into the row for the
// hour (a low sun is golden, the first and last hour of the night violet, a full night moonlit) and for the sky (rain,
// storm, fog, snow, blazing sun, sand, ash, dust). Pure: no new lights, no new pass. `tint` is one multiplication in the
// post pass, so scenery and partners stay in the same light; it never goes below .78, a partner must stay easy to see.

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const mixHex = (a, b, t) => [16, 8, 0].reduce((out, s) => out | Math.round((a >> s & 255) + ((b >> s & 255) - (a >> s & 255)) * t) << s, 0);
const mix3 = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const ONE = [1, 1, 1];

// key/hemi/saturation/exposure: factors on the map's own row; keyTo/skyTo: [colour, share]; haze: [colour, added amount].
const PLAIN = Object.freeze({ key: 1, hemi: 1, saturation: 1, exposure: 1, bloom: 0, vignette: 0, tint: ONE });
const grade = row => Object.freeze({ ...PLAIN, ...row });
export const HUNT_WEATHER_GRADES = Object.freeze({
  RAIN: grade({ key: 0.58, keyTo: [0xd0e0f6, 0.7], hemi: 0.98, skyTo: [0xa8c0dc, 0.55], saturation: 0.9, vignette: 0.08, haze: [0xb4c6d8, 0.1], tint: [0.89, 0.95, 1.05] }),
  STORM: grade({ key: 0.38, keyTo: [0xb8c8f0, 0.8], hemi: 0.86, skyTo: [0x8496c4, 0.65], saturation: 0.86, vignette: 0.16, haze: [0x6c7ea4, 0.14], tint: [0.79, 0.87, 1.03] }),
  FOG: grade({ key: 0.55, keyTo: [0xf0f4f8, 0.7], hemi: 1.1, skyTo: [0xe2eaf0, 0.6], saturation: 0.8, haze: [0xe0e9ef, 0.22], tint: [0.93, 0.97, 1.02] }),
  SNOW: grade({ key: 0.42, keyTo: [0xd8e6ff, 0.7], hemi: 0.92, skyTo: [0xb8cce8, 0.6], saturation: 0.86, haze: [0xdce8f6, 0.18], tint: [0.83, 0.9, 1.02] }),
  SUN: grade({ key: 1.12, keyTo: [0xfff4d2, 0.6], saturation: 0.95, bloom: 0.14, haze: [0xfff2cc, 0.1], tint: [1.04, 1.0, 0.95] }),
  SAND: grade({ key: 0.78, keyTo: [0xffca78, 0.7], hemi: 0.94, skyTo: [0xf0cc90, 0.6], saturation: 0.9, vignette: 0.06, haze: [0xe6b668, 0.28], tint: [1.05, 0.95, 0.8] }),
  ASH: grade({ key: 0.66, keyTo: [0xff9c70, 0.6], hemi: 0.96, skyTo: [0xa08a90, 0.6], saturation: 0.84, bloom: 0.12, vignette: 0.14, haze: [0x7a5a52, 0.22], tint: [1.02, 0.92, 0.89] }),
  DUST: grade({ key: 0.86, keyTo: [0xffdca8, 0.6], hemi: 0.96, saturation: 0.86, haze: [0xc6a676, 0.18], tint: [1.03, 0.96, 0.86] })
});

// A low sun, the hour next to the night, and the moonlit night itself. The map's shades keep their place.
const GOLDEN = grade({ key: 1, keyTo: [0xffa860, 0.62], hemi: 0.88, skyTo: [0xc4a8e4, 0.55], saturation: 1.04, bloom: 0.12, vignette: 0.06, haze: [0xffc48c, 0.12], tint: [1.05, 0.95, 0.85] });
const TWILIGHT = grade({ key: 1.25, keyTo: [0xd0a8f0, 0.7], hemi: 1.35, skyTo: [0x8a70d0, 0.7], saturation: 1.02, bloom: 0.1, haze: [0x7a58a0, 0.1], tint: [0.98, 0.88, 1.06] });
const MOONLIT = grade({ key: 1.5, keyTo: [0xb8ccff, 0.8], hemi: 1.15, skyTo: [0x5878dc, 0.7], saturation: 0.98, bloom: 0.12, haze: [0x3c58a8, 0.06], tint: [0.84, 0.94, 1.14] });
/** Below this sine the sun counts as low (Q12, half of 4096): about two hours at each end of the day. */
export const LOW_SUN_Q12 = 2048;
/** No sun gets down here. */
const UNDERGROUND = new Set(['hm09', 'hm11']);

function apply(row, g, amount = 1, night = false) {
  const by = f => 1 + (f - 1) * amount, [hex, power] = row.key;
  // Rain at night is lit by the night: the veil in the distance is as dark as the rest.
  const haze = g.haze ? [night && g !== MOONLIT && g !== TWILIGHT ? mixHex(g.haze[0], 0x1c2850, 0.68) : g.haze[0], g.haze[1] * amount] : null;
  const total = haze ? row.hazeAmount + haze[1] : row.hazeAmount;
  return { ...row, key: [g.keyTo && !(night && g !== MOONLIT && g !== TWILIGHT) ? mixHex(hex, g.keyTo[0], g.keyTo[1] * amount) : hex, power * by(g.key)],
    sky: g.skyTo ? mixHex(row.sky, night && g !== MOONLIT && g !== TWILIGHT ? mixHex(g.skyTo[0], 0x3a4c90, 0.75) : g.skyTo[0], g.skyTo[1] * amount) : row.sky,
    hemi: row.hemi * by(g.hemi), saturation: row.saturation * by(g.saturation), exposure: row.exposure * by(g.exposure),
    bloom: row.bloom + g.bloom * amount, vignette: row.vignette + g.vignette * amount,
    haze: haze && total > 0 ? mixHex(row.haze, haze[0], haze[1] / total) : row.haze, hazeAmount: total,
    tint: (row.tint ?? ONE).map((v, i) => v * mix3(ONE, g.tint, amount)[i]) };
}

/**
 * A look row for the hour and the sky. `sunQ12`: the sine of the sun over this map (nativeHuntGateVariant.js), above
 * zero by day; null keeps the plain row. `weather`: an id of hunt/huntWeather.js or null.
 */
export function huntSkyLook(look, { mapKey = null, weather = null, sunQ12 = null, night = false } = {}) {
  if (!look) return look;
  const steps = [];
  if (Number.isFinite(sunQ12) && !UNDERGROUND.has(mapKey)) {
    const near = clamp(1 - Math.abs(sunQ12) / LOW_SUN_Q12, 0, 1);
    if (!night) { if (near > 0) steps.push([GOLDEN, near]); }
    else { steps.push([MOONLIT, 1 - near]); if (near > 0) steps.push([TWILIGHT, near]); }
  }
  const sky = HUNT_WEATHER_GRADES[weather];
  if (sky) steps.push([sky, 1]);
  if (!steps.length) return look;
  const run = row => row && steps.reduce((r, [g, amount]) => apply(r, g, amount, night), row);
  const out = run(look);
  out.tint = out.tint.map(v => clamp(v, 0.78, 1.16));
  // Partners are measured against their own older row; the same steps keep them in step with the map.
  return Object.freeze({ ...out, partners: run(look.partners ?? null) });
}
