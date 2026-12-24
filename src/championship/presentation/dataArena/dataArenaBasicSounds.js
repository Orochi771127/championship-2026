// The nine basic attacks of the 3v3. They have no recordings of their own: each borrows the plain blow, the wind-up and the
// travel of one approved move of the same kind and of the fighter's element. The number is the trim in dB that brings every
// one of them to the same level, about 6 dB under a move: they are thrown again and again.
export const BASIC_SOUNDS = Object.freeze({
  relaySlash: Object.freeze({ fire: ["pb-062", -5.5], water: ["pb-010", -5.4], wood: ["pb-117", -6.1], thunder: ["pb-308", -5.3], ice: ["pb-147", -4.2], earth: ["pb-078", -7.3], wind: ["pb-003", -6.7], metal: ["pb-042", -4.7], sun: ["pb-214", -7.0], moon: ["pb-157", -1.3] }),
  relayPunch: Object.freeze({ fire: ["pb-095", -6.2], water: ["pb-041", -7.2], wood: ["pb-199", -7.0], thunder: ["pb-203", -4.3], ice: ["pb-305", -6.5], earth: ["pb-025", -6.2], wind: ["pb-256", -8.5], metal: ["pb-032", -7.3], sun: ["pb-204", -7.0], moon: ["pb-247", -6.6] }),
  relayClaw: Object.freeze({ fire: ["pb-062", -5.5], water: ["pb-010", -5.4], wood: ["pb-322", 0.2], thunder: ["pb-297", 0.1], ice: ["pb-144", -2.7], earth: ["pb-025", -6.2], wind: ["pb-003", -6.7], metal: ["pb-260", 1.0], sun: ["pb-090", 0.9], moon: ["pb-043", -1.8] }),
  relayRam: Object.freeze({ fire: ["pb-101", -7.1], water: ["pb-103", -3.4], wood: ["pb-168", -6.0], thunder: ["pb-308", -5.3], ice: ["pb-147", -4.2], earth: ["pb-236", -5.8], wind: ["pb-256", -8.5], metal: ["pb-279", -3.9], sun: ["pb-218", -7.8], moon: ["pb-112", -5.6] }),
  relaySweep: Object.freeze({ fire: ["pb-130", -8.1], water: ["pb-012", -3.0], wood: ["pb-115", -4.5], thunder: ["pb-308", -5.3], ice: ["pb-147", -4.2], earth: ["pb-078", -7.3], wind: ["pb-256", -8.5], metal: ["pb-153", -6.8], sun: ["pb-218", -7.8], moon: ["pb-190", -5.4] }),
  relayShot: Object.freeze({ fire: ["pb-326", -5.8], water: ["pb-311", -1.8], wood: ["pb-033", -5.3], thunder: ["pb-252", -1.1], ice: ["pb-325", -6.6], earth: ["pb-210", -6.7], wind: ["pb-304", -4.0], metal: ["pb-013", -5.4], sun: ["pb-286", -6.1], moon: ["pb-092", -4.9] }),
  relayRay: Object.freeze({ fire: ["pb-061", -7.7], water: ["pb-241", -8.0], wood: ["pb-200", -7.2], thunder: ["pb-317", -6.3], ice: ["pb-143", -9.7], earth: ["pb-210", -6.7], wind: ["pb-140", -6.5], metal: ["pb-102", -6.9], sun: ["pb-114", -8.1], moon: ["pb-049", -5.9] }),
  relayBreath: Object.freeze({ fire: ["pb-326", -5.8], water: ["pb-311", -1.8], wood: ["pb-033", -5.3], thunder: ["pb-252", -1.1], ice: ["pb-325", -6.6], earth: ["pb-210", -6.7], wind: ["pb-304", -4.0], metal: ["pb-013", -5.4], sun: ["pb-286", -6.1], moon: ["pb-092", -4.9] }),
  relayGust: Object.freeze({ fire: ["pb-326", -5.8], water: ["pb-311", -1.8], wood: ["pb-253", -6.0], thunder: ["pb-252", -1.1], ice: ["pb-325", -6.6], earth: ["pb-210", -6.7], wind: ["pb-007", -5.5], metal: ["pb-277", -5.4], sun: ["pb-286", -6.1], moon: ["pb-092", -4.9] })
});

/** [move id, trim in dB] for a basic attack of a fighter of this element (the ten-element name of its card), or null. */
export function basicSoundOf(moveId, element) {
  if (moveId == null || !Object.hasOwn(BASIC_SOUNDS, moveId)) return null;
  const row = BASIC_SOUNDS[moveId], key = String(element ?? "").toLowerCase();
  return Object.hasOwn(row, key) ? row[key] : row.metal;
}
