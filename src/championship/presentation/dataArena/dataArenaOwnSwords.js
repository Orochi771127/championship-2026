// Partners that carry a sword fight 聖劍斬 (pb-239) with that very sword (Owner 2026-12-29: 「就看圖鑑他們劍的樣子，
// 然後幫他們每隻不同的畫出專屬的劍 … 大小就跟現在的那個聖劍的技能招式特效一樣大小就好」). Everybody else swings the golden sword.
// Each sword is 157 texels long and turns 124 texels before its tip: at two screen pixels a texel it has the length and
// the reach of the golden one. The colours are its ring, its glow and its star.
export const OWN_SWORD_PACK = "own-swords";
export const OWN_SWORD_TEXEL = 2;
export const OWN_SWORDS = Object.freeze(Object.fromEntries([
  [220, "sunlion", 0xffd858, 0xf2b422, 0xfff0a4],
  [138, "halfmech", 0x5ae0ff, 0x1f8cf0, 0xc8f8ff],
  [186, "blueflame", 0x42c8ff, 0x1a4cf0, 0xa8f2ff],
  [198, "clock", 0x64f0ff, 0x28a8ea, 0xf4ffff],
  [113, "bigfire", 0xff9a30, 0xe8480c, 0xffdc78]
].map(([species, clip, ring, glow, star]) => [species, Object.freeze({ clip, ring, glow, star })])));
/** The sword of this partner, or null. Takes 220 as well as "species-220". */
export const ownSwordOf = speciesId => OWN_SWORDS[Number(String(speciesId ?? "").replace(/^species-/, ""))] ?? null;
