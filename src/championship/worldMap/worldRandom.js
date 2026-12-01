// World map: seeded random numbers. One trip is one seed, so a trip can be replayed in a test.

export function createWorldRandom(seed = 1) {
  let a = seed >>> 0;
  const next = () => {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
  return Object.freeze({
    next,
    /** Whole number in [low, high]. */
    int: (low, high) => low + Math.floor(next() * (high - low + 1)),
    range: (low, high) => low + next() * (high - low),
    chance: share => next() < share,
    pick: list => list[Math.floor(next() * list.length)],
    /** One entry of [[weight, value], ...]. */
    weighted(table) {
      let total = 0;
      for (const [weight] of table) total += weight;
      let roll = next() * total;
      for (const [weight, value] of table) { roll -= weight; if (roll < 0) return value; }
      return table[table.length - 1][1];
    },
    /** A new array in random order. */
    shuffle(list) {
      const out = list.slice();
      for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
      return out;
    },
    /** A separate stream, so one system's rolls do not shift another's. */
    fork: label => createWorldRandom(hashSeed(`${seed}:${label}`))
  });
}

export function hashSeed(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
