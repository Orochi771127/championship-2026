// Partners that carry a hammer or a scythe strike with that very weapon, drawn after their Dex picture like the swords
// (dataArenaOwnSwords.js). Owner 2026-12-29: 「一個錘子…可以給木偶王專屬錘子的，跟聖劍一樣的做法」, 「拿鐮刀的…招式是那種彎刀特效的」.
import { SCYTHE_THROW } from "../../modes/dataArena/dataArenaMoveLooks.js";
import { OWN_SWORD_PACK, OWN_SWORD_TEXEL, OWN_SWORDS } from "./dataArenaOwnSwords.js";

export const OWN_WEAPON_PACK = "own-weapons";
export const OWN_WEAPON_TEXEL = 2;
const indexOf = speciesId => Number(String(speciesId ?? "").replace(/^species-/, ""));
/** 巨木重錘 (pb-321) of 發條皮偶: the clip of its royal hammer, or null. */
export const ownHammerOf = speciesId => indexOf(speciesId) === 201 ? "puppet" : null;
export const OWN_SCYTHES = Object.freeze(Object.fromEntries([
  [149, "firescythe", 0xff7a1e, 0xfff0d0], // 火鐮騎
  [159, "reaper", 0x9b4dff, 0xc8fbff], // 雙槍鬼
  [183, "moonscythe", 0xa884f0, 0xfaf2ff] // 月鐮姬
].map(([species, clip, trail, edge]) => [species, Object.freeze({ clip, trail, edge })])));
/** The moves a scythe bearer fights with its scythe. A swing: 叩首斬, 暗夜背斬, 十字剪擊. A throw: 旋刃風渦, 「像旋風手裡劍那樣丟出去
 *  再飛回來」 (Owner, the same day). */
export const SCYTHE_SWINGS = Object.freeze(["pb-157", "pb-192", "pb-322"]);
export { SCYTHE_THROW };
export const ownScytheOf = (speciesId, moveId = SCYTHE_THROW) => moveId === SCYTHE_THROW || SCYTHE_SWINGS.includes(moveId) ? OWN_SCYTHES[indexOf(speciesId)] ?? null : null;

/** 陀螺衝撞 (pb-124): a bearer of a sword or a scythe turns like a top with the weapon held out (Owner, the same day: 「拿劍的或者是拿鐮刀
 *  的也可以像陀螺一樣這樣自轉然後去攻擊」). 審判神 and 黃金鷹 hold the golden sword of 聖劍斬. */
export const WEAPON_TOP = "pb-124";
const GOLDEN = Object.freeze({ pack: "martial", clip: "sunblade", phase: 0.48, long: 2.2, wide: 1.6, trail: 0xf2b422, edge: 0xfff0a4 });
export function topWeaponOf(speciesId) {
  const index = indexOf(speciesId), scythe = OWN_SCYTHES[index], sword = OWN_SWORDS[index];
  if (scythe) return { pack: OWN_WEAPON_PACK, clip: scythe.clip, phase: 0, long: 1.7, wide: 1.3, trail: scythe.trail, edge: scythe.edge };
  if (sword) return { pack: OWN_SWORD_PACK, clip: sword.clip, phase: 0, long: OWN_SWORD_TEXEL * 0.8, wide: OWN_SWORD_TEXEL * 0.8, trail: sword.glow, edge: sword.star };
  return [162, 193].includes(index) ? GOLDEN : null;
}

const RAISED = -2.5, SWUNG = 1.0, SWEEP = 0.15, REST = 0.17, REACH = 102, FLAT = 0.86;
/** How far round the scythe stands, `age` seconds into its swing. */
export const scytheTurn = age => { const k = Math.min(1, Math.max(0, age / SWEEP)); return RAISED + (SWUNG - RAISED) * (1 - (1 - k) * (1 - k)); };
const waistOf = at => ({ x: at.waistX ?? at.x, y: (at.waistY ?? at.y) - 4 });

/** A curved cut from angle `from` to `to`: thin at its start, full behind the blade. */
function curve(layer, x, y, from, to, outer, thick, color, alpha) {
  if (!layer || alpha <= 0.02) return;
  const rim = [], inner = [];
  for (let i = 0; i <= 14; i++) {
    const k = i / 14, a = from + (to - from) * k, r = outer - thick * Math.sin(Math.PI * Math.min(1, 0.08 + k * 0.84)) * (0.35 + 0.65 * k);
    rim.push(x + Math.cos(a) * outer, y + Math.sin(a) * outer * FLAT);
    inner.unshift(x + Math.cos(a) * r, y + Math.sin(a) * r * FLAT);
  }
  layer.poly([...rim, ...inner]).fill({ color, alpha });
}

/** What a scythe bearer's own weapon does in a move: the script that takes the place of the move's older one, or plays with it. */
export function createScytheShow(live) {
  const scripts = new Map();
  // Two curved cuts across the body that was struck.
  const cutBody = (own, { x, y, angle = 0, caster = null, follow = null }, size = 1) => {
    const source = caster?.(), heading = source ? Math.atan2(y - (source.waistY ?? source.y), x - (source.waistX ?? source.x)) : angle;
    live(0.34, (h, t, dt, g) => {
      const at = follow?.(), cx = at?.x ?? x, cy = at?.y ?? y, fade = 1 - t * t;
      [-1, 1].forEach((side, i) => {
        const k = Math.min(1, Math.max(0, (h.age - i * 0.05) / 0.09));
        if (!k) return;
        const from = heading + side * 1.5, r = 46 * size, ox = cx - Math.cos(heading) * 26 * size, oy = cy - Math.sin(heading) * 26 * size;
        curve(g.top, ox, oy, from, from - side * 3 * k, r + 3, 15 * size, own.trail, 0.85 * fade);
        curve(g.top, ox, oy, from, from - side * 3 * k, r, 7 * size, own.edge, fade);
      });
    });
  };
  function swings(own, base) {
    const held = [];
    const swing = (item, angle) => { if (Number.isFinite(angle) && angle) item.angle = angle; item.swung ??= 0; };
    return {
      cast(event) {
        base?.cast?.(event);
        const { follow, angle = 0, windup = 0.4 } = event;
        if (!follow) return;
        const item = { angle, age: 0, due: null, swung: null };
        held.push(item); if (held.length > 4) held.shift();
        live(windup + 1.6, (h, t, dt, g) => {
          const step = h.age - item.age; item.age = h.age;
          if (item.due !== null && h.age >= item.due) item.swung ??= 0;
          if (item.swung !== null) item.swung += step;
          if (item.swung > SWEEP + REST || h.age >= h.life - 0.02) { const i = held.indexOf(item); if (i >= 0) held.splice(i, 1); h.age = h.life; return; }
          const at = follow();
          if (!at) return;
          const dir = Math.cos(item.angle) >= -0.01 ? 1 : -1, age = item.swung ?? 0, { x, y } = waistOf(at);
          const turn = item.angle + dir * scytheTurn(age), fade = age > SWEEP ? 1 - (age - SWEEP) / REST : 1;
          if (item.swung !== null) {
            const from = item.angle + dir * (RAISED + 0.5);
            curve(g.top, x, y, from, turn, REACH + 6, 44, own.trail, 0.6 * fade);
            curve(g.top, x, y, from, turn, REACH, 20, own.edge, 0.95 * fade);
          }
          const size = OWN_WEAPON_TEXEL * (item.swung === null ? Math.min(1, h.age / 0.12) : 1);
          g.part?.(OWN_WEAPON_PACK, own.clip, 0, x, y, { rotation: turn, scaleX: size, scaleY: size * dir, alpha: fade });
        });
      },
      // A move that strikes nobody still swings.
      release(event) { base?.release?.(event); for (const item of held) if (item.due === null) { item.due = item.age + 0.3; if (event.angle) item.angle = event.angle; } },
      hit(event) { if (base) base.hit?.(event); else cutBody(own, event); for (const item of held) if (item.swung === null) swing(item, event.angle); }
    };
  }
  // Turning like a top: the weapon goes round at the waist, shorter when it points at us or away, behind the body on its far side.
  function spinning(own) {
    const TILT = 0.42, round = (g, at, turn, reach, alpha) => {
      const { x, y } = waistOf(at), layer = Math.sin(turn) < 0 ? "under" : "top";
      for (const [back, faint] of [[0.5, 0.25], [0.25, 0.45], [0, 1]]) {
        const cc = Math.cos(turn - back), ss = Math.sin(turn - back) * TILT;
        g.part?.(own.pack, own.clip, own.phase, x, y, { rotation: Math.atan2(ss, cc), scaleX: own.long * reach * Math.hypot(cc, ss), scaleY: own.wide * reach, alpha: alpha * faint, layer });
      }
      for (const half of [0, Math.PI]) for (const [color, r, wide, a] of [[own.trail, 108, 9, 0.6], [own.edge, 104, 4, 0.95]]) {
        const pts = [];
        for (let i = 0; i <= 9; i++) { const q = turn + half - 0.2 - i * 0.17; pts.push([x + Math.cos(q) * r * reach, y + Math.sin(q) * r * reach * TILT]); }
        for (let i = 1; i < pts.length; i++) (pts[i][1] < y ? g.under ?? g.top : g.top).moveTo(...pts[i - 1]).lineTo(...pts[i]).stroke({ color, width: wide * (1 - i / 11), alpha: a * alpha * (1 - i / 11) });
      }
    };
    let spin = null;
    return {
      cast({ follow, windup = 0.32 }) {
        live(windup, (h, t, dt, g) => { const at = follow?.(); if (at) round(g, at, 14 * t * t * windup, 0.35 + 0.65 * Math.min(1, t * 2), Math.min(1, t * 4)); });
      },
      release({ follow }) {
        const mine = spin = { end: null };
        live(1.1, (h, t, dt, g) => {
          const at = follow?.();
          if (mine.end === null && (mine.struck && h.age > 0.2 || h.age > 0.72)) mine.end = h.age + (mine.struck ? 0.14 : 0);
          const over = mine.end === null || h.age < mine.end ? 0 : (h.age - mine.end) / 0.3;
          if (over >= 1) { h.age = h.life; return; }
          if (at) round(g, at, 4.5 + h.age * 27, 1, 1 - over * over);
        });
      },
      hit(event) { if (spin) spin.struck = true; cutBody(own, event); }
    };
  }
  // Thrown like a great shuriken: it flies with the first of the move's three shots, turns on the spot while the other two
  // strike there, and comes back to the hand.
  function throwing(own) {
    let flight = null, waiting = [];
    const turnBack = (mine, seconds) => { mine.back ??= { t: 0, x: mine.x, y: mine.y, time: seconds }; };
    const draw = (g, x, y, turn, size, alpha) => g.part?.(OWN_WEAPON_PACK, own.clip, 0, x, y, { rotation: turn, scale: size, alpha });
    return {
      cast({ follow, angle = 0, windup = 0.45 }) {
        flight = null; waiting = []; // back in the hand, also when the last flight's picture was cut short
        live(windup, (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          const dir = Math.cos(angle) >= -0.01 ? 1 : -1, { x, y } = waistOf(at), turn = angle + dir * (RAISED - 0.7 * t * t);
          g.part?.(OWN_WEAPON_PACK, own.clip, 0, x, y, { rotation: turn, scaleX: OWN_WEAPON_TEXEL * Math.min(1, h.age / 0.12), scaleY: OWN_WEAPON_TEXEL * Math.min(1, h.age / 0.12) * dir });
        });
      },
      release({ follow, angle = 0, x, y }) {
        if (flight && !flight.back) return; // the move sets off three shots; there is one scythe
        const first = follow?.(), start = first ? waistOf(first) : { x, y }, dir = Math.cos(angle) >= -0.01 ? 1 : -1;
        const mine = flight = { x: start.x, y: start.y, shots: waiting, aim: null, quiet: 0, back: null };
        waiting = [];
        const past = [];
        live(3, (h, t, dt, g) => {
          const step = Math.max(0, h.age - (h.was ?? 0)); h.was = h.age;
          const shot = mine.shots.map((of) => of()).filter(Boolean), at = follow?.(), hand = at ? waistOf(at) : start;
          const reach = (p) => Math.hypot(p.x - start.x, p.y - start.y);
          // It never turns round for a shot that has only just left the hand.
          for (const p of shot) if (!mine.aim || reach(p) >= reach(mine.aim) * 0.8) mine.aim = { x: p.x, y: p.y };
          mine.quiet = shot.length ? 0 : mine.quiet + step;
          if (mine.quiet > (mine.shots.length >= 3 ? 0.12 : 0.6)) turnBack(mine, Math.min(0.42, Math.max(0.16, Math.hypot(mine.x - hand.x, mine.y - hand.y) / 1000)));
          if (mine.back) {
            mine.back.t += step;
            const k = Math.min(1, mine.back.t / mine.back.time), e = k * k * (3 - 2 * k), side = Math.sin(Math.PI * k) * 26 * dir;
            mine.x = mine.back.x + (hand.x - mine.back.x) * e - Math.sin(angle) * side;
            mine.y = mine.back.y + (hand.y - mine.back.y) * e + Math.cos(angle) * side * 0.6;
            if (k >= 1) {
              h.age = h.life; if (flight === mine) flight = null;
              live(0.16, (_h, u, _dt, ink) => { ink.top.circle(hand.x, hand.y, 8 + 18 * u).stroke({ color: own.edge, width: 4 * (1 - u) + 1, alpha: 1 - u }); });
              return;
            }
          } else if (mine.aim) { const pull = 1 - Math.exp(-step * 26); mine.x += (mine.aim.x - mine.x) * pull; mine.y += (mine.aim.y - mine.y) * pull; }
          const turn = dir * h.age * 24;
          past.unshift([mine.x, mine.y, turn]); past.length = Math.min(past.length, 5);
          for (const i of [4, 2]) if (past[i]) draw(g, past[i][0], past[i][1], past[i][2], 1.5, i === 2 ? 0.34 : 0.16);
          for (const half of [0, Math.PI]) {
            curve(g.top, mine.x, mine.y, turn + half - dir * 2, turn + half, 84, 20, own.trail, 0.5);
            curve(g.top, mine.x, mine.y, turn + half - dir * 1.5, turn + half, 80, 8, own.edge, 0.9);
          }
          draw(g, mine.x, mine.y, turn, 1.5, 1);
        });
      },
      // A shot may be drawn a moment before the release is told.
      projectile({ follow }) { if (flight && !flight.back) flight.shots.push(follow); else waiting = [...waiting.slice(-2), follow]; },
      // The fight says when it comes back: after its last hit, or at once when its bearer dashes.
      recall({ seconds = 0.16 }) { if (flight) turnBack(flight, seconds); },
      hit(event) { if (flight && !flight.back) flight.aim = { x: event.x, y: event.y }; cutBody(own, event, 0.8); }
    };
  }
  return {
    scriptFor(moveId, speciesId, base, casterId = null) {
      const own = moveId === WEAPON_TOP ? topWeaponOf(speciesId) : ownScytheOf(speciesId, moveId);
      if (!own) return null;
      const key = `${moveId}:${own.clip}:${casterId}`, kept = scripts.get(key);
      if (kept && kept.base === base) return kept.script;
      // 叩首斬 drew a dark cleaver in the hand and on the body: the scythe takes its place.
      const script = moveId === WEAPON_TOP ? spinning(own) : moveId === SCYTHE_THROW ? throwing(own) : swings(own, moveId === "pb-157" ? null : base);
      scripts.set(key, { base, script });
      return script;
    }
  };
}
