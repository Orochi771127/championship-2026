// Data Arena -- which body blow a contact move is (Owner 2026-12-24: one melee drawing cannot act out a punch, a kick and
// a throw). Every id here shows the fighter's melee clip on screen. A partner whose set holds drawings of that blow
// (clips "melee-punch", "charge-punch" ...) plays them; any other partner keeps its own signature melee clip.
// Moves that throw something while they dash (needles, seeds, rocks) are left out on purpose: they keep the signature clip.
// Presentation only: never damage, reach or timing.
const IDS = Object.freeze({
  ram: "001 010 011 054 059 068 073 098 099 101 122 127 128 136 152 157 165 174 175 193 196 231 234 238 255 268 279 289 291 308 315 324",
  tail: "002 012 103 124 147 153 236 306 307",
  slash: "003 029 042 043 045 048 062 082 133 154 159 176 192 207 214 246 260 322",
  bite: "019 044 072 094 116 144 163 205 213 297",
  kick: "021 057 135 167 301 305",
  dive: "023 024 027 028 075 078 105 106 130 132 168 256 277 319",
  punch: "025 032 037 041 056 074 076 087 088 089 090 095 097 109 112 126 145 156 170 173 178 197 201 203 204 209 217 218 229 230 233 235 247 248 257 271 281 283 298 314 321",
  grab: "046 191 199 212 220 243 259 294 312"
});
export const ARENA_BLOWS = Object.freeze(Object.keys(IDS));
const BLOW_OF = new Map(ARENA_BLOWS.flatMap((blow) => IDS[blow].split(" ").map((n) => [`pb-${n}`, blow])));

/** A body that cannot do a blow (a wolf has no fist) does the nearest one it has drawn: a paw swipe for a punch, a bite for a grab. */
const NEAR = Object.freeze({ punch: ["slash", "ram"], slash: ["tail", "ram"], kick: ["slash", "dive", "ram"], grab: ["bite", "dive", "ram"], bite: ["ram"], dive: ["ram"], tail: ["ram"], ram: ["dive"] });
export function arenaBlowsToTry(blow) { return blow ? [blow, ...(NEAR[blow] ?? [])] : []; }

/** 'punch' | 'kick' | ... for a contact move, else null. */
export function arenaMoveBlow(moveId) { return BLOW_OF.get(moveId) ?? null; }
