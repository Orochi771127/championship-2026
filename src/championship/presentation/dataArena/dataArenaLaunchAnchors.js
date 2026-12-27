// Per-species skill launch & muzzle anchor resolver (Owner 2026-12-23):
// Resolves where each partner's ranged shots, lasers, missiles, salvos, breath waves and weapon
// casts visually emerge in trimmed-sprite space, mirroring automatically with sprite facing & scale.
import anchorCatalog from "../../../data/championship/data-arena-launch-anchors.v1.json" with { type: "json" };
import { PB324_BODY_NEEDS, pb324Move } from "../../modes/dataArena/dataArenaPb324Catalog.js";

export const DATA_ARENA_LAUNCH_ANCHORS = Object.freeze(anchorCatalog.entries);

const DEFAULT_ANCHOR = Object.freeze({
  mouth: Object.freeze([0.34, 0.66]),
  hand: Object.freeze([0.34, 0.52]),
  core: Object.freeze([0.12, 0.56])
});

// Moves that strongly belong to built-in cannons / artillery / laser barrels when the caster has `cannon`.
const CANNON_LASER_MISSILE_MOVES = new Set([
  "pb-004", "pb-013", "pb-065", "pb-066", "pb-080", "pb-083", "pb-102", "pb-107",
  "pb-113", "pb-119", "pb-138", "pb-139", "pb-140", "pb-143", "pb-146", "pb-169",
  "pb-179", "pb-182", "pb-249", "pb-265", "pb-266", "pb-276", "pb-293", "pb-296",
  "pb-300", "pb-309", "pb-317", "pb-325", "pb-326"
]);

const MOUTH_BREATH_PATTERN = /牙|咬|息|噴|吹|聲|音|吼|哈欠|吐|泥|毒泥|水槍|熱水|寒風|大聲波|歌/;
const WEAPON_CAST_PATTERN = /劍|斬|刃|錘|棒|星光|炫光|光輝|暗波|月光|念|魔法/;

const SHOT_TYPES = new Set(["BOLT", "SPREAD", "LANCE", "WAVE"]);

/**
 * Where the drawing itself lets a shot go: the point (hand, weapon, barrel, mouth) the shooting clip of that heading
 * declares, in source pixels from the pivot. Twin barrels take turns (`burstIndex`). Null for moves that are not shots
 * and for partners whose clips declare no point: those keep the per-species anchors below.
 */
export function drawnShotSocket(playback, angle, event = null) {
  const type = pb324Move(event?.moveId)?.type ?? event?.moveType ?? "BOLT";
  if (!playback?.castAttachment || !(SHOT_TYPES.has(type) || type === "PBOLT")) return null;
  const socket = playback.castAttachment({ type: "CAST", angle, moveType: "BOLT" }), points = socket?.release?.points;
  const point = points?.length ? points[Math.abs(Math.trunc(event?.burstIndex || 0)) % points.length] : socket?.release?.point;
  return socket?.geometry && Array.isArray(point) ? { ...socket, release: { ...socket.release, point } } : null;
}

/** Normalize speciesId or speciesIndex into canonical "species-NNN" key. */
export function normalizeAnchorSpeciesId(speciesIdOrIndex) {
  if (speciesIdOrIndex == null) return null;
  if (typeof speciesIdOrIndex === "number" && Number.isFinite(speciesIdOrIndex)) {
    return `species-${String(Math.trunc(speciesIdOrIndex)).padStart(3, "0")}`;
  }
  const s = String(speciesIdOrIndex);
  const m = /(\d+)$/.exec(s);
  return m ? `species-${m[1].padStart(3, "0")}` : s;
}

/** Return the raw anchor record for a species (or null if unknown). */
export function speciesLaunchAnchorRecord(speciesIdOrIndex) {
  const key = normalizeAnchorSpeciesId(speciesIdOrIndex);
  return (key && DATA_ARENA_LAUNCH_ANCHORS[key]) || null;
}

/**
 * Pick which semantic anchor channel ('cannon' | 'weapon' | 'mouth' | 'hand' | 'horn' | 'wing' | 'tail' | 'core')
 * a move should fire from on this species.
 */
export function pickLaunchChannel(record, moveId, moveType = null) {
  const move = moveId ? pb324Move(moveId) : null;
  const need = moveId ? PB324_BODY_NEEDS[moveId] : null;
  const zh = move?.nameZh ?? "";
  const type = moveType ?? move?.type ?? null;
  const isRanged = type === "BOLT" || type === "SPREAD" || type === "LANCE" || type === "WAVE";

  // 1. Explicit anatomical body moves first (wings, tail, horn, beak/fangs, pincers)
  if (need === "W" && record.wing) return "wing";
  if (need === "T" && record.tail) return "tail";
  if ((need === "H" || need === "D") && record.horn) return "horn";
  if ((need === "F" || need === "K") && record.mouth) return "mouth";
  if (need === "P" && record.hand) return "hand";

  // 2. Built-in cannons / barrels: lasers, missiles, salvos, artillery & ranged energy shots
  if (record.cannon?.length) {
    if (need === "G" || CANNON_LASER_MISSILE_MOVES.has(moveId) || (isRanged && !MOUTH_BREATH_PATTERN.test(zh))) {
      return "cannon";
    }
  }

  // 3. Carried weapons / staves / swords / scythes / hammers
  if (record.weapon && (need === "S" || (isRanged && WEAPON_CAST_PATTERN.test(zh)))) {
    return "weapon";
  }

  // 4. Breath / voice / spit / bite / roar moves
  if (MOUTH_BREATH_PATTERN.test(zh) && record.mouth) return "mouth";

  // 5. Punch / palm / claw / throw moves
  if ((need === "A" || need === "C") && record.hand) return "hand";

  // 6. General ranged fallback by silhouette archetype: cannon > weapon > mouth > hand > core
  if (isRanged) {
    if (record.cannon?.length) return "cannon";
    if (record.weapon) return "weapon";
    if (record.mouth) return "mouth";
    if (record.hand) return "hand";
    return "core";
  }

  // 7. Melee / self / area fallback
  if (record.weapon && need === "S") return "weapon";
  if (record.hand) return "hand";
  if (record.mouth) return "mouth";
  return "core";
}

/**
 * Resolve normalized anchor coordinates `{ fx, fy, channel, barrelIndex, barrelCount }` for a species + move.
 * For twin-cannon species (e.g. #212 冰砲狼, #173 雙砲龍, #210 毀滅龍), `burstIndex` alternates across barrels.
 */
export function resolveSpeciesLaunchAnchor(speciesIdOrIndex, { moveId = null, moveType = null, burstIndex = 0 } = {}) {
  const record = speciesLaunchAnchorRecord(speciesIdOrIndex) ?? DEFAULT_ANCHOR;
  const channel = pickLaunchChannel(record, moveId, moveType);
  if (channel === "cannon" && Array.isArray(record.cannon) && record.cannon.length > 0) {
    const idx = Math.abs(Math.trunc(burstIndex || 0)) % record.cannon.length;
    const [fx, fy] = record.cannon[idx];
    return { fx, fy, channel: "cannon", barrelIndex: idx, barrelCount: record.cannon.length };
  }
  const pt = record[channel] ?? record.mouth ?? record.hand ?? record.core ?? DEFAULT_ANCHOR.core;
  return { fx: pt[0], fy: pt[1], channel, barrelIndex: 0, barrelCount: 1 };
}

/**
 * Return all barrel/launch points (normalized) for a salvo move on this species.
 * Twin-cannon partners return both barrels so radial salvos (pb-325 / pb-326) fire out of both cannons.
 */
export function resolveSpeciesSalvoAnchors(speciesIdOrIndex, moveId = null) {
  const record = speciesLaunchAnchorRecord(speciesIdOrIndex) ?? DEFAULT_ANCHOR;
  if (Array.isArray(record.cannon) && record.cannon.length > 0) {
    return record.cannon.map(([fx, fy], barrelIndex) => ({ fx, fy, channel: "cannon", barrelIndex, barrelCount: record.cannon.length }));
  }
  const single = resolveSpeciesLaunchAnchor(speciesIdOrIndex, { moveId });
  return [single];
}

/**
 * Resolve horizontal facing sign (+1 = facing right, -1 = facing left) from direction string,
 * body facing, aim angle, or sprite scale flip.
 */
export function resolveFacingSign({ facingDir = null, direction = null, facing = null, angle = null, scaleX = 1 } = {}) {
  if (facingDir === 1 || facingDir === -1) return facingDir;
  if (typeof direction === "string") {
    if (direction.includes("R")) return 1;
    if (direction.includes("L")) return -1;
  }
  if (typeof facing === "number" && facing !== 0) return facing > 0 ? 1 : -1;
  if (typeof angle === "number" && Number.isFinite(angle)) {
    const c = Math.cos(angle);
    if (Math.abs(c) > 0.12) return c >= 0 ? 1 : -1;
  }
  return scaleX < 0 ? 1 : -1;
}

/**
 * Project a normalized sprite-box anchor `{ fx, fy }` into live world coordinates using the PixiJS
 * sprite's trimmed texture bounds, anchor, scale, rotation, container position, and facing direction.
 *
 * Works identically for BOTH:
 *  - native left-facing sprites flipped via `sprite.scale.x < 0` when facing right, AND
 *  - pre-mirrored 8-direction `chibi-pixel` clips where `direction = 'R'` has `sprite.scale.x > 0`!
 */
export function projectLaunchAnchorToWorld({ sprite, container, fx, fy, angle = null, facingDir = null, direction = null, facing = null }) {
  const tex = sprite?.texture;
  const trim = tex?.trim ?? tex?.orig;
  const orig = tex?.orig ?? trim;
  if (!trim || !orig || !(trim.width > 0) || !(trim.height > 0)) return null;

  const anchorX = sprite.anchor?.x ?? 0.5;
  const anchorY = sprite.anchor?.y ?? 1;
  const scaleX = sprite.scale?.x ?? 1;
  const scaleY = sprite.scale?.y ?? 1;
  const rot = sprite.rotation ?? 0;
  const dirSign = resolveFacingSign({ facingDir, direction, facing, angle, scaleX });

  // Center of trimmed frame in local sprite space, plus facing-signed forward offset `fx * trim.width * |scaleX|`.
  const cx = (trim.x + trim.width * 0.5 - anchorX * orig.width) * scaleX;
  const fwdX = dirSign * fx * trim.width * Math.abs(scaleX);
  const lx = cx + fwdX;
  // fy = 0 is bottom/feet (trim.y + trim.height), fy = 1 is top (trim.y).
  const ty = trim.y + trim.height * (1 - fy);
  const ly = (ty - anchorY * orig.height) * scaleY;

  const c = Math.cos(rot), s = Math.sin(rot);
  let x = (container?.x ?? container?.position?.x ?? 0) + (sprite.x ?? 0) + lx * c - ly * s;
  let y = (container?.y ?? container?.position?.y ?? 0) + (sprite.y ?? 0) + lx * s + ly * c;

  // Tiny directional lead along steep vertical aim so up/down shots clear the silhouette cleanly.
  if (angle != null && Number.isFinite(angle)) {
    const sy = Math.sin(angle);
    if (Math.abs(sy) > 0.55) {
      x += Math.cos(angle) * 5;
      y += sy * 5;
    }
  }
  return { x, y };
}

/**
 * High-level helper used by Data Arena PixiJS scene actor views to project a species' launch point.
 */
export function projectSpeciesLaunchPoint(speciesIdOrIndex, { sprite, container, angle = null, event = null, facingDir = null, direction = null, facing = null } = {}) {
  if (!sprite?.texture) return null;
  const anchor = resolveSpeciesLaunchAnchor(speciesIdOrIndex, {
    moveId: event?.moveId ?? null,
    moveType: event?.moveType ?? null,
    burstIndex: event?.burstIndex ?? 0
  });
  const pt = projectLaunchAnchorToWorld({ sprite, container, fx: anchor.fx, fy: anchor.fy, angle, facingDir, direction, facing });
  return pt ? { ...pt, ...anchor } : null;
}

/**
 * High-level helper returning world-space muzzle coordinates for all barrels of a salvo move.
 */
export function projectSpeciesSalvoMuzzles(speciesIdOrIndex, { sprite, container, moveId = null, facingDir = null, direction = null, facing = null } = {}) {
  if (!sprite?.texture) return null;
  const anchors = resolveSpeciesSalvoAnchors(speciesIdOrIndex, moveId);
  const pts = [];
  for (const a of anchors) {
    const pt = projectLaunchAnchorToWorld({ sprite, container, fx: a.fx, fy: a.fy, facingDir, direction, facing });
    if (pt) pts.push({ ...pt, ...a });
  }
  return pts.length ? pts : null;
}
