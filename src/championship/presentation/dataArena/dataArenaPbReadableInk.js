// Moves whose picture has to say their name (Owner 2026-12-22: 「招式的特效不明顯或跟招式名稱不相符」).
// The table in dataArenaPbReadableMoves.js lists, per move, which drawn parts carry the name and where they stand;
// this file lays them out. Drawing only: contact, range, timing and damage come from the arena's events.
import { READABLE_MOVES } from "./dataArenaPbReadableMoves.js";
import { BEAM_DRESS, followStream } from "./dataArenaBeamDress.js";
import { drawFireJet } from "./dataArenaPixelJets.js";
import { MOVE_SHOWS, createMoveShowEffects } from "./dataArenaMoveVariants.js";

const TAU = Math.PI * 2, OPEN = 10 / 30, LOOP = 24 / 30;
const clamp = (n, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, n));
const mix = (a, b, k) => a + (b - a) * k;
// Grey kit sheets take the move's colour; their "-shine" frames stay white on top.
const GREY = new Set(["kit-aura", "kit-beam", "kit-bolt", "kit-fist", "kit-hand", "kit-eye", "kit-jaws", "kit-claw"]);
// Clips that open, break up and end. Every other clip is a loop.
const ONCE = new Set(["contact-splinters", "cut-flash", "wind-shards", "cast-curls", "hit-spark", "back-cut", "ground-splinter", "spark", "cut", "shards",
  "muzzle-iris", "shock-chip", "incision", "bark-snap", "heel-arc", "flare-burst", "coal-scar", "dust", "stone-impact", "ice-impact", "frost-crack", "ice-pillar",
  "ice-shards", "prism-flash", "shale-spray", "salt-dust", "contact", "pollen-dust", "break-face", "dust-shear", "hit-petals", "aura-burst", "clinch",
  "triple-scar", "wing-rising", "wing-falling", "heel-high", "heel-low", "vanish-smoke", "slam-dust", "impact", "hit", "claw", "burst", "speed-wake",
  "speed-breaker", "sonic-impact", "sonic-pressure-wave", "sonic-rattling-stones", "shock", "bounce", "fault", "split-pod", "coil-back", "coil-front",
  "soil-sprout", "amber-cloud", "mint-cloud", "vapor", "smoke", "mire-splash", "fireball", "blast-smoke", "impact-flash", "embers", "scorch", "muzzle-flash",
  "punch", "palm", "rake", "rake-b", "eye-fire", "jaws-snap-upper", "jaws-snap-lower",
  "steel-raise", "steel-sweep", "steel-clang", "water-raise", "water-sweep", "water-splash", "wings-open", "wing-beat", "wing-gust", "orb-grow", "wrath-blast",
  "gape-rear", "gape-front", "snap-rear", "snap-front", "rime-bloom", "flip-heel", "mach-hit"]);
// The two all-white frames of a bite would cover the foe as one flat block once they take the move's colour.
const STEPS = { "jaws-snap-upper": [0, 1, 2, 3, 4, 5, 5, 8, 9, 9], "jaws-snap-lower": [0, 1, 2, 3, 4, 5, 5, 8, 9, 9] };
const PHASES = { shot: "projectile", self: "release" };

const packOf = part => part.slice(0, part.indexOf("/"));
export const layersOf = move => Object.entries(move).filter(([key]) => key !== "boost" && Array.isArray(move[key])).flatMap(([, layers]) => layers);

/** Extra sheets a move draws with here, on top of its own pack. */
export const READABLE_PACKS = Object.freeze({ ...Object.fromEntries(Object.entries(MOVE_SHOWS).map(([id, move]) => [id, move.packs ?? Object.freeze([])])),
  ...Object.fromEntries(Object.entries(READABLE_MOVES).map(([id, move]) => {
  const packs = new Set(layersOf(move).map(([part]) => packOf(part)));
  for (const change of Object.values(move.boost ?? {})) if (change?.as) packs.add(packOf(change.as));
  if (layersOf(move).some(([, , o]) => o?.beam && !o.bare)) packs.add("kit-beam");
  for (const pack of MOVE_SHOWS[id]?.packs ?? []) packs.add(pack);
  return [id, Object.freeze([...packs])];
})) });

/** How this move's older script draws its own parts now: larger, in another colour, or with another part of the same meaning. */
export function readablePart(id, part) {
  const boost = READABLE_MOVES[id]?.boost;
  if (!boost || MOVE_SHOWS[id]) return part; // a show gives its parts their own size
  return (pack, clip, phase, x, y, o = {}) => {
    const change = boost[clip] ?? (pack === "shared-ink" ? null : boost["*"]);
    if (change == null) return part(pack, clip, phase, x, y, o);
    if (change === 0) return true;
    const { s = 1, tint = null, as = null, a = null } = typeof change === "number" ? { s: change } : change;
    const next = { ...o };
    for (const key of ["scale", "crossScale", "scaleX", "scaleY"]) if (o[key] != null) next[key] = o[key] * s;
    if (o.scale == null && o.scaleX == null) next.scale = s;
    if (tint != null) next.tint = tint;
    if (a != null) next.alpha = Math.max(a, o.alpha ?? 1);
    const [sheet, name] = as ? as.split("/") : [pack, clip];
    return part(sheet, name, phase, x, y, next);
  };
}
/** The older script's contact pictures stay this much longer. */
export const readableSlow = id => READABLE_MOVES[id]?.slow ?? 1;

/** `table`: the 3v3 table with its shows, or another table of the same rows (the normal battle's: battleFx/autoMoveShowRows.js). */
export function createReadableEffects(live, table = READABLE_MOVES, calm = false) {
  const body = (point, foot = null) => point && { x: point.waistX ?? point.x, y: point.waistY ?? point.y, foot: foot ?? point.footY ?? point.y + 34, floor: point.footY };
  const put = (g, sheet, clip, t, x, y, o) => {
    g.part?.(sheet, clip, clamp(t, 0, .999), x, y, o);
    if (GREY.has(sheet)) g.part?.(sheet, clip + "-shine", clamp(t, 0, .999), x, y, { ...o, tint: 0xffffff });
  };
  // A part's clip and frame at this moment of its life: start, loop and end; once; or round and round.
  const frame = (name, o, age, life, i) => {
    if (name.includes("*")) {
      const edge = Math.min(OPEN, life * .3);
      const [stage, t] = age < edge ? ["start", age / edge] : age > life - edge ? ["end", (age - life + edge) / edge] : ["loop", ((age - edge) / LOOP + i * .29) % 1];
      return [name.replace("*", stage), t];
    }
    if (o.still != null) return [name, o.still];
    if (STEPS[name]) return [name, (STEPS[name][Math.floor(clamp(age / life, 0, .999) * 10)] + .5) / 10];
    return [name, (ONCE.has(name) || o.once) && !o.loop ? age / life : (age / (o.loop ?? .55) + i * .37) % 1];
  };
  // Where a straight shot ends: at the foe when the aim crosses it, otherwise at its range. It crosses
  // as drawn or on the floor: a flyer's ray slants down to a foe on the ground instead of passing over it.
  const reach = (from, foe, angle, range) => {
    const c = Math.cos(angle), s = Math.sin(angle);
    if (foe) {
      const dx = foe.x - from.x, dy = foe.y - from.y, level = from.floor == null || foe.floor == null ? dy : foe.floor - from.floor, along = dx * c + dy * s, off = (y) => Math.abs(dx * s - y * c);
      if (along > 0 && along < range + 40 && Math.min(off(dy), off(level)) < 40) return { ...foe, met: true };
    }
    return { x: from.x + c * range, y: from.y + s * range, met: false };
  };
  // Tiles from one point to another, stretched to a whole number so no seam shows.
  function tiles(g, sheet, name, o, scale, age, life, a, b) {
    const length = Math.hypot(b.x - a.x, b.y - a.y), turn = Math.atan2(b.y - a.y, b.x - a.x);
    if (length < 8) return turn;
    const count = Math.max(1, Math.round(length / (o.tile * scale)));
    for (let i = 0; i < count; i++) {
      const [clip, t] = frame(name, o, age, life, i);
      put(g, sheet, clip, t, mix(a.x, b.x, i / count), mix(a.y, b.y, i / count),
        { rotation: turn, scaleX: length / count / o.tile, scaleY: scale, tint: o.tint ?? 0xffffff, layer: o.under ? "under" : "top" });
    }
    return turn;
  }
  function beam(g, part, scale, o, age, life, ends, angle) {
    const [sheet, name] = part.split("/");
    const from = { x: ends.from.x + Math.cos(angle) * (o.f ?? 0), y: ends.from.y + (o.y ?? 0) + Math.sin(angle) * (o.f ?? 0) };
    const tip = ends.tip ?? reach(ends.from, ends.foe, angle, o.range ?? 560), full = clamp(age / .07);
    const end = { x: mix(from.x, tip.x, full), y: mix(from.y, tip.y, full) };
    const turn = tiles(g, sheet, name, { tile: 64, ...o }, scale, age, life, from, end);
    ends.line = { from, to: end };
    if (o.bare) return;
    const at = (clip, x, y, size) => { const [c, t] = frame(clip, o, age, life, 0); put(g, "kit-beam", c, t, x, y, { rotation: turn, scale: size, tint: o.tint }); };
    at("muzzle-*", from.x, from.y, scale);
    if (tip.met !== false && full === 1) at("impact-*", end.x, end.y, scale * 1.1);
  }
  /** One row of the table. `ends`: from = the caster or the place, foe, tip = a held beam's end, start = where a shot set out. */
  function layer(g, [part, size, o = {}], age, life, ends, angle, index) {
    const from = o.from ?? 0, last = o.to ?? life, each = o.each ?? last - from, count = o.n ?? 1;
    const beat = index % (o.of ?? 2);
    if (age < from || age >= last || (o.only != null && beat !== o.only) || (o.not != null && beat === o.not)) return;
    const base = o.on === "foe" ? ends.foe : ends.from;
    if (!base) return;
    if (o.beam) return beam(g, part, size, o, age - from, last - from, ends, angle);
    if (o.jet) { const tip = ends.tip ?? reach(ends.from, ends.foe, angle, o.range ?? 330); return drawFireJet(g.top, ends.from, tip, age, g.part); }
    const [sheet, name] = part.split("/"), left = Math.cos(angle) < 0, c = Math.cos(angle), s = Math.sin(angle);
    if (o.tile) return void (ends.foe && tiles(g, sheet, name, o, size, age - from, last - from, ends.start ?? ends.from, ends.foe));
    for (let i = 0; i < count; i++) {
      const u = age - from - i * (o.gap ?? 0);
      if (u < 0 || u >= each) continue;
      const q = u / each, pop = o.pop === 0 ? 1 : 1 - (1 - clamp(u / (o.pop ?? .1))) ** 2;
      const aim = angle + (o.fan ?? 0) * (i - (count - 1) / 2), ac = Math.cos(aim), as = Math.sin(aim);
      let x = base.x + (o.x ?? 0), y = (o.at === "foot" ? base.foot : base.y - (o.at === "head" ? 50 : 0)) + (o.y ?? 0), under = Boolean(o.under), turn = o.rot ?? 0, flip = 1;
      const ahead = (o.f ?? 0) + (o.go ?? 0) * u, side = (o.q ?? 0) + (o.qs ? (i - (count - 1) / 2) * o.qs : 0);
      x += ac * ahead - as * side; y += as * ahead + ac * side - (o.up ?? 0) * u;
      if (o.fall) y -= o.fall * (1 - clamp(u / (o.land ?? each)) ** 2);
      if (o.path && ends.foe) {                         // along the way between the two bodies
        const k = o.path === "back" ? 1 - q : o.path === "still" ? (i + .5) / count : clamp(u / (o.land ?? each));
        x = mix(base.x, ends.foe.x, k); y = mix(base.y, ends.foe.y, k) + (o.y ?? 0) + (o.wave ? Math.sin(k * 9 + i) * o.wave : 0);
      }
      if (o.r0 != null || o.r1 != null) {               // round the body
        const radius = mix(o.r0 ?? o.r1, o.r1 ?? o.r0, 1 - (1 - q) ** 2), a = i * TAU / count + (o.phase ?? 0) + (o.spin ?? 0) * age;
        x += Math.cos(a) * radius; y += Math.sin(a) * radius * (o.flat ?? .5);
        if ((o.flat ?? .5) < .7 && !o.front) under = Math.sin(a) < -.1;
        if (o.radial) turn += Math.atan2(Math.sin(a) * (o.flat ?? .5), Math.cos(a));
      }
      if (left && (o.aim || o.face)) turn = -turn;
      if (o.aim) { turn += left ? aim - Math.PI : aim; if (left) flip = -1; } else if (o.face && left) flip = -1;
      turn += (o.turn ?? 0) * u;
      const [clip, t] = frame(name, o, u, each, i), once = ONCE.has(name) || o.once || name.includes("*");
      const scale = size * mix(.4, 1, pop) * mix(1, o.grow ?? 1, q), mirror = o.alt && (index + i) % 2 ? -1 : 1;
      put(g, sheet, clip, t, x, y, { scaleX: scale * (o.sx ?? 1), scaleY: scale * (o.sy ?? 1) * mirror * (o.open ? clamp(u / o.open, .12) : 1), flip, rotation: turn,
        tint: o.tint ?? 0xffffff, alpha: (o.a ?? 1) * (once ? 1 : clamp((1 - q) / .14)), layer: under ? "under" : "top" });
    }
  }
  const span = (layers, least) => Math.max(least, ...layers.map(([, , o]) => o?.to ?? 0));
  const paint = {
    cast: (layers, move) => ({ follow, foe, x, y, angle = 0, windup = .3 }) => live(windup + .02, (h, t, dt, g) => {
      const from = follow ? body(follow()) : body({ x, y }); if (!from || (move.keep && h.age >= windup)) return;
      const ends = { from, foe: body(foe?.()) };
      for (const row of layers) layer(g, row, h.age, windup + .02, ends, angle, 0);
    }),
    release: (layers, move, look) => ({ follow, foe, x, y, angle = 0 }) => { const life = span(layers, move.life ?? .4); let last = null, line = null;
      live(life, (h, t, dt, g) => {
      // `keep`: a tail swings on to its end, also when the blow has already ended the action.
      const now = follow ? follow() : { x, y }, from = body(now) ?? (move.keep ? last ?? body({ x, y }) : null); if (!from) { if (last) h.age = h.life; return; } last = from; // a dash that is over stays over
      const ends = { from, foe: body(foe?.()) };
      for (const row of layers) layer(g, row, h.age, life, ends, now?.aim ?? angle, 0); // `aim`: a body that dives turns its picture with it
      line = ends.line ?? null;
    });
      // A beam the caster sends out itself: pressure runs along it and embers stay where it was (dataArenaBeamDress.js).
      if (look && layers.some(([, , o]) => o?.beam)) followStream(live, look, () => { const drawn = line; line = null; return drawn; }, life);
    },
    projectile: layers => { let count = 0; return ({ follow, angle = 0, life }) => { const index = count++; let start = null; live(life, (h, t, dt, g) => {
      const p = follow(); if (!p) { h.age = h.life; return; }
      const from = { x: p.x, y: p.y, foot: p.y + 26 }; start ??= from;
      for (const row of layers) layer(g, row, h.age, 99, { from, foe: from, start }, p.angle ?? angle, index);
    }); }; },
    hit: (layers, move) => {
      let count = 0;
      return ({ x, y, groundY = y + 26, angle = 0, follow = null, caster = null, hitIndex = null, final = null }) => {
        const index = hitIndex ?? count++, life = span(layers, move.stay ?? .5);
        const rows = layers.filter(([, , o]) => !o?.final || final !== false);
        live(life, (h, t, dt, g) => {
          const from = body(follow?.() ?? { x, y }, groundY);
          for (const row of rows) layer(g, row, h.age, life, { from, foe: body(caster?.()) ?? null }, angle, index);
        });
      };
    },
    // Events that name a place on the ground (a zone, a lift, a burst).
    place: (layers, move) => ({ x, y, delay, durationSec, angle = 0, follow = null }) => { const life = span(layers, delay ?? durationSec ?? move.stay ?? .5); live(life, (h, t, dt, g) => {
      const from = follow ? body(follow()) : { x, y: y - 36, foot: y }; if (!from) return;
      for (const row of layers) layer(g, row, h.age, life, { from, foe: from }, angle, 0);
    }); },
    beam: layers => { let count = 0; return ({ followStart, followEnd, durationSec }) => { const index = count++; live(durationSec, (h, t, dt, g) => {
      const tip = followEnd(), start = tip && followStart(tip); if (!tip || !start) { h.age = h.life; return; }
      const angle = Math.atan2(tip.y - start.y, tip.x - start.x), end = { x: tip.x, y: tip.y, foot: tip.y + 30 };
      for (const row of layers) layer(g, row, h.age, durationSec, { from: { x: start.x, y: start.y, foot: start.y + 30 }, foe: end, tip: end }, angle, index);
    }); return true; }; }
  };
  const nothing = () => {};
  // Moves with several shows draw their own wind-up and release (dataArenaMoveVariants.js).
  const shows = table !== READABLE_MOVES ? {} : Object.fromEntries(Object.entries(createMoveShowEffects(live)).map(([id, script]) => [id, Object.freeze({ script, added: new Set(script.plus ?? []), solo: false })]));
  return Object.assign(shows, Object.fromEntries(Object.entries(table).filter(([id]) => !shows[id]).map(([id, move]) => {
    const solo = Boolean(move.solo), script = {}, added = new Set();
    if (solo) Object.assign(script, { cast: nothing, release: nothing, projectile: nothing, hit: nothing, beam: () => true });
    // `self` is the whole picture of a gain on the caster's own body, so the older gain does not play under it.
    if (move.self) Object.assign(script, { gain: nothing, bloom: nothing, area: nothing });
    for (const [key, layers] of Object.entries(move)) {
      if (key === "boost" || !Array.isArray(layers)) continue;
      const plus = key[0] === "+", name = plus ? key.slice(1) : key, phase = PHASES[name] ?? name;
      script[phase] = (paint[phase] ?? paint.place)(layers, move, table === READABLE_MOVES && !calm ? BEAM_DRESS[id] : null);
      if (plus) added.add(phase);
    }
    return [id, Object.freeze({ script, added, solo })];
  })));
}

/** The older script with this table's phases in place of, or on top of, its own. */
export function mergeReadable(base, { script, added }) {
  const merged = { ...base, ...script };
  for (const phase of added) if (typeof base?.[phase] === "function") merged[phase] = event => { const drawn = base[phase](event); script[phase](event); return drawn ?? true; };
  return merged;
}
