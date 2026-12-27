// OWN_SPECIALS_20261226 (Owner 2026-12-26: 「3v3也要，交給你去自主處理」): in the 3v3 the power key casts the partner's own
// special, the one it has in the normal battle, with the same show (presentation/dataArena/dataArenaSignatureShow.js).
// Owner 2026-12-09: it shares one team meter with the burst evolution. All three partners fill it; when it is full the
// one on the field either bursts or casts its special, and the meter is empty again.
import { DATA_ARENA_RELAY } from './dataArenaRelay.js';

/** Species index -> the move record of its special: the table of signatureShows/index.js, kept equal by a test. */
const RECORDS = new Map(`
  34:61 35:64 36:66 37:68 38:72 39:74 40:77 41:80 42:82 43:84 44:86 45:88 46:90 47:92 48:94 49:97 50:99 51:105 52:107 53:110 54:112 55:114 56:116 57:119
  58:122 59:124 60:126 61:128 62:130 63:103 64:134 65:138 66:140 67:143 68:146 69:149 70:151 71:155 72:159 73:161 74:163 75:165 76:168 77:170 78:172
  79:174 80:178 81:180 82:183 83:185 84:187 85:189 86:191 87:195 88:197 89:199 90:201 91:204 92:206 93:208 94:210 95:212 96:215 97:218 98:221 99:223
  100:225 101:227 102:229 103:231 104:234 105:236 106:238 107:240 108:242 109:245 110:247 111:249 112:253 113:255 114:258 115:260 116:263 117:265
  118:268 119:270 120:272 121:274 122:276 123:280 124:284 125:286 126:292 127:294 128:298 129:300 130:303 131:305 132:307 133:310 134:313 135:317
  136:319 137:323 138:326 139:328 140:331 141:334 142:337 143:341 144:343 145:346 146:350 147:353 148:356 149:359 150:362 151:365 152:367 153:370
  154:373 155:376 156:380 157:382 158:386 159:389 160:391 161:395 162:398 163:400 164:405 165:407 166:411 167:413 168:417 169:420 170:422 171:425
  172:428 173:433 174:435 175:439 176:441 177:444 178:447 179:451 180:455 181:457 182:462 183:467 184:470 185:472 186:475 187:478 188:481 189:484
  190:488 191:491 192:494 193:496 194:499 195:503 196:507 197:509 198:512 199:515 200:518 201:521 202:524 203:528 204:530 205:534 206:537 207:539
  208:542 209:547 210:549 211:553 212:555 213:559 214:561 215:565 216:567 217:572 218:575 219:579 220:584 221:587 222:592 223:595 229:553 230:592
  231:597 232:600 234:606 235:608 236:611 237:614 238:616 239:619 240:622`.trim().split(/\s+/).map(pair => pair.split(':').map(Number)));
const PREFIX = 'special-';
const indexOf = species => Number(/(\d+)$/.exec(species ?? '')?.[1] ?? NaN);

export const TEAM_METER = Object.freeze({
  full: 100,
  warn: 80,            // the rival's meter is called out from here on, as its burst gauge was
  share: 0.5,          // of what one fighter's own burst gauge used to take from the same blow
  rivalBurst: 0.5,     // how often a rival that could burst does, instead of casting its special
  autoWait: 6          // auto play leaves a full meter to the player's burst key this long
});
/** The moment of the blow in every show, and what stands before it: the banner, then the show's own opening. */
const RULE = Object.freeze({ type: 'ZONE', mechanic: 'own special', damage: 130, range: 1100, radius: 95, delay: 0.05, windup: 0.3, recovery: 0.62,
  effect: 'NONE', energy: 0, cooldown: 0, knockback: 300, ultimate: true, ownSpecial: true, phaseDuringCast: true, stagedTuning: true });
// A zone boss is not a duel: its strength was set against the old power key, so there the special keeps that key's price and force.
const BOSS_RULE = Object.freeze({ ...RULE, damage: 92, range: 480, windup: 0.45, phaseDuringCast: false, energy: DATA_ARENA_RELAY.ultimateTp, cooldown: DATA_ARENA_RELAY.ultimateCooldown });

export const isOwnSpecial = id => typeof id === 'string' && id.startsWith(PREFIX);
/** The move record (name, sound, show) of a special's id. */
export const ownSpecialRecord = id => isOwnSpecial(id) ? Number(id.slice(PREFIX.length)) : null;
export const ownSpecialOf = species => { const record = RECORDS.get(indexOf(species)); return record ? PREFIX + record : null; };
const IDS = new Set([...RECORDS.values()].map(record => PREFIX + record));
/** The rule of a special, or null for any other id. */
export const ownSpecialMove = (id, { boss = false } = {}) => IDS.has(id) ? boss ? BOSS_RULE : RULE : null;
/** A kit with the partner's own special on the power key. A species without one keeps the key it had. */
export function withOwnSpecial(kit, species) {
  const special = kit && ownSpecialOf(species);
  return special ? { ...kit, ultimate: special } : kit;
}
