// Which way a move is shown this time. The rules and the picture both ask here, and so do both devices of an online match:
// the answer comes from the count of casts, never from a random number.

/** The same number for the same words, always. */
export const noise = (text) => { let h = 2166136261; for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h ^ (h >>> 13)) >>> 0; };
/** Which of its `total` ways the cast number `count` of a move is shown in: any but the one before it, the same on both devices. */
export function showTurn(moveId, total, count) {
  let index = noise(moveId) % total;
  for (let i = 1; i <= count; i++) index = (index + 1 + noise(`${moveId}:${i}`) % (total - 1)) % total;
  return index;
}
