import { SHARED_INK_PACK } from "./dataArenaPbSharedInk.js";
import { READABLE_PACKS } from "./dataArenaPbReadableInk.js";
import { MEETING_PACKS } from "./dataArenaReactionShow.js";
// The packed frames retain the source sheets' pivots, including transparent trim offsets.
const ATLAS_DIRECTORY = "assets/production/data-arena/pb-pixel-parts/";
const ATLAS_IMAGE_TYPES = [".webp", ".png"];
const movePacks = {
  "pb-325": "ice-salvo",
  "pb-326": "fire-salvo",
  "pb-001": "granite",
  "pb-002": "flight",
  "pb-003": "flight",
  "pb-004": "flight",
  "pb-005": "psion",
  "pb-006": "blades",
  "pb-007": "blades",
  "pb-008": "psion",
  "pb-009": "granite",
  "pb-010": "estuary",
  "pb-011": "estuary",
  "pb-012": "estuary",
  "pb-013": "martial",
  "pb-014": "glacier",
  "pb-015": ["alloy-mill", "motion-ink"],
  "pb-016": "glacier",
  "pb-017": "psion",
  "pb-018": "normal-ink",
  "pb-019": "fangs",
  "pb-020": "forge",
  "pb-021": "forge",
  "pb-022": "glacier",
  "pb-023": "martial",
  "pb-024": "normal-ink",
  "pb-025": ["terrain", "granite"],
  "pb-026": "normal-ink",
  "pb-027": "flight",
  "pb-028": "flight",
  "pb-029": "martial",
  "pb-030": "insect-wing",
  "pb-031": "martial",
  "pb-032": ["alloy-mill", "motion-ink"],
  "pb-033": "seeds",
  "pb-034": "psion",
  "pb-035": "dragon-sigil",
  "pb-036": "dragon-sigil",
  "pb-037": "motion-ink",
  "pb-038": ["wraith", "motion-ink"],
  "pb-039": "psion",
  "pb-040": "martial",
  "pb-041": "estuary",
  "pb-042": "martial",
  "pb-043": "venom-mire",
  "pb-044": "fangs",
  "pb-045": "normal-ink",
  "pb-046": "normal-ink",
  "pb-047": ["wraith", "motion-ink"],
  "pb-048": "normal-ink",
  "pb-049": "nocturne",
  "pb-050": "nocturne",
  "pb-051": "fae-prism",
  "pb-052": "flight",
  "pb-053": ["wraith", "motion-ink"],
  "pb-054": "burrow",
  "pb-055": "arc-contact",
  "pb-056": "normal-ink",
  "pb-057": "motion-ink",
  "pb-058": "normal-ink",
  "pb-059": "normal-ink",
  "pb-060": "dragon-sigil",
  "pb-061": "dragon-sigil",
  "pb-062": "dragon-sigil",
  "pb-063": "dragon-sigil",
  "pb-064": "dragon-sigil",
  "pb-065": "dragon-sigil",
  "pb-066": "dragon-sigil",
  "pb-067": "dragon-sigil",
  "pb-068": "dragon-sigil",
  "pb-069": "martial",
  "pb-070": "fae-prism",
  "pb-071": "psion",
  "pb-072": "flight",
  "pb-073": ["terrain", "granite"],
  "pb-074": ["motion-ink", "undergrowth"],
  "pb-075": "motion-ink",
  "pb-076": "martial",
  "pb-077": ["terrain", "granite"],
  "pb-078": "rocks",
  "pb-079": "normal-ink",
  "pb-080": "arc-contact",
  "pb-081": "normal-ink",
  "pb-082": "normal-ink",
  "pb-083": "grove",
  "pb-084": "forge",
  "pb-085": "normal-ink",
  "pb-086": "psion",
  "pb-087": "normal-ink",
  "pb-088": "normal-ink",
  "pb-089": "normal-ink",
  "pb-090": "normal-ink",
  "pb-091": "forge",
  "pb-092": "nocturne",
  "pb-093": "forge",
  "pb-094": ["fangs", "forge"],
  "pb-095": "forge",
  "pb-096": "forge",
  "pb-097": "insect-wing",
  "pb-098": ["firebird", "forge"],
  "pb-099": "forge",
  "pb-100": "forge",
  "pb-101": "forge",
  "pb-102": ["alloy-mill", "motion-ink"],
  "pb-103": "tidal",
  "pb-104": "fae-prism",
  "pb-105": "flight",
  "pb-106": "martial",
  "pb-107": "martial",
  "pb-108": "normal-ink",
  "pb-109": "martial",
  "pb-110": "normal-ink",
  "pb-111": "martial",
  "pb-112": ["nocturne", "motion-ink"],
  "pb-113": "glacier",
  "pb-114": "psion",
  "pb-115": ["foliage", "undergrowth"],
  "pb-116": "normal-ink",
  "pb-117": "insect-wing",
  "pb-118": "psion",
  "pb-119": ["alloy-mill", "motion-ink"],
  "pb-120": "grove",
  "pb-121": "normal-ink",
  "pb-122": "grove",
  "pb-123": "venom-mire",
  "pb-124": ["alloy-mill", "motion-ink"],
  "pb-125": "glacier",
  "pb-126": "martial",
  "pb-127": "granite",
  "pb-128": "normal-ink",
  "pb-129": "psion",
  "pb-130": "forge",
  "pb-131": "forge",
  "pb-132": ["alloy-mill", "motion-ink"],
  "pb-133": ["wraith", "motion-ink"],
  "pb-134": ["terrain", "granite"],
  "pb-135": "martial",
  "pb-136": "normal-ink",
  "pb-137": "wind",
  "pb-138": "estuary",
  "pb-139": "estuary",
  "pb-140": "normal-ink",
  "pb-141": "normal-ink",
  "pb-142": "psion",
  "pb-143": "glacier",
  "pb-144": "fangs",
  "pb-145": "glacier",
  "pb-146": "glacier",
  "pb-147": "glacier",
  "pb-148": "glacier",
  "pb-149": "glacier",
  "pb-150": "seeds",
  "pb-151": ["alloy-mill", "motion-ink"],
  "pb-152": ["alloy-mill", "motion-ink"],
  "pb-153": ["alloy-mill", "motion-ink"],
  "pb-154": "martial",
  "pb-155": ["alloy-mill", "motion-ink"],
  "pb-156": "nocturne",
  "pb-157": ["nocturne", "motion-ink"],
  "pb-158": "forge",
  "pb-159": "foliage",
  "pb-160": "foliage",
  "pb-161": "insect-wing",
  "pb-162": "seeds",
  "pb-163": ["wraith", "motion-ink"],
  "pb-164": "psion",
  "pb-165": "tidal",
  "pb-166": "normal-ink",
  "pb-167": "martial",
  "pb-168": "insect-wing",
  "pb-169": "psion",
  "pb-170": "martial",
  "pb-171": "foliage",
  "pb-172": "arc-contact",
  "pb-173": ["terrain", "granite"],
  "pb-174": "insect-wing",
  "pb-175": ["alloy-mill", "motion-ink"],
  "pb-176": ["alloy-mill", "motion-ink"],
  "pb-177": ["alloy-mill", "motion-ink"],
  "pb-178": ["alloy-mill", "motion-ink"],
  "pb-179": "normal-ink",
  "pb-180": "psion",
  "pb-181": "flight",
  "pb-182": "fae-prism",
  "pb-183": "fae-prism",
  "pb-184": "normal-ink",
  "pb-185": "terrain",
  "pb-186": "terrain",
  "pb-187": "estuary",
  "pb-188": "forge",
  "pb-189": "nocturne",
  "pb-190": "nocturne",
  "pb-191": ["wraith", "motion-ink"],
  "pb-192": "motion-ink",
  "pb-193": "dragon-sigil",
  "pb-194": "forge",
  "pb-195": "normal-ink",
  "pb-196": "normal-ink",
  "pb-197": "nocturne",
  "pb-198": "normal-ink",
  "pb-199": "petals",
  "pb-200": "petals",
  "pb-201": ["wraith", "motion-ink"],
  "pb-202": "insect-wing",
  "pb-203": "arc-contact",
  "pb-204": "fae-prism",
  "pb-205": "venom-mire",
  "pb-206": "venom-mire",
  "pb-207": "venom-mire",
  "pb-208": "insect-wing",
  "pb-209": ["wraith", "motion-ink"],
  "pb-210": "granite",
  "pb-211": "normal-ink",
  "pb-212": "motion-ink",
  "pb-213": ["psion", "fangs"],
  "pb-214": "motion-ink",
  "pb-215": "psion",
  "pb-216": ["psion", "motion-ink"],
  "pb-217": ["nocturne", "motion-ink"],
  "pb-218": "normal-ink",
  "pb-219": "insect-wing",
  "pb-220": "normal-ink",
  "pb-221": "estuary",
  "pb-222": "normal-ink",
  "pb-223": "foliage",
  "pb-224": "normal-ink",
  "pb-225": "normal-ink",
  "pb-226": "psion",
  "pb-227": "normal-ink",
  "pb-228": "psion",
  "pb-229": "normal-ink",
  "pb-230": "martial",
  "pb-231": "normal-ink",
  "pb-232": "rocks",
  "pb-233": "martial",
  "pb-234": "granite",
  "pb-235": "granite",
  "pb-236": "granite",
  "pb-237": "motion-ink",
  "pb-238": "forge",
  "pb-239": ["martial", "own-swords"],
  "pb-240": "granite",
  "pb-241": "estuary",
  "pb-242": "seeds",
  "pb-243": "martial",
  "pb-244": "normal-ink",
  "pb-245": ["wraith", "motion-ink"],
  "pb-246": ["wraith", "motion-ink"],
  "pb-247": ["wraith", "motion-ink"],
  "pb-248": ["wraith", "motion-ink"],
  "pb-249": "glacier",
  "pb-250": "normal-ink",
  "pb-251": ["alloy-mill", "motion-ink"],
  "pb-252": "arc-contact",
  "pb-253": "insect-wing",
  "pb-254": "normal-ink",
  "pb-255": "normal-ink",
  "pb-256": "flight",
  "pb-257": "martial",
  "pb-258": "normal-ink",
  "pb-259": "normal-ink",
  "pb-260": "normal-ink",
  "pb-261": "spores",
  "pb-262": "normal-ink",
  "pb-263": "venom-mire",
  "pb-264": "venom-mire",
  "pb-265": "estuary",
  "pb-266": "grove",
  "pb-267": "normal-ink",
  "pb-268": "arc-contact",
  "pb-269": "terrain",
  "pb-270": "foliage",
  "pb-271": "fae-prism",
  "pb-272": "normal-ink",
  "pb-273": "normal-ink",
  "pb-274": "spores",
  "pb-275": "granite",
  "pb-276": ["alloy-mill", "motion-ink"],
  "pb-277": ["alloy-mill", "motion-ink"],
  "pb-278": "rocks",
  "pb-279": "normal-ink",
  "pb-280": "normal-ink",
  "pb-281": ["nocturne", "motion-ink"],
  "pb-282": "forge",
  "pb-283": "martial",
  "pb-284": "normal-ink",
  "pb-285": "surf-breaker",
  "pb-286": "normal-ink",
  "pb-287": "normal-ink",
  "pb-288": "grove",
  "pb-289": "normal-ink",
  "pb-290": "flight",
  "pb-291": "normal-ink",
  "pb-292": "nocturne",
  "pb-293": "normal-ink",
  "pb-294": "nocturne",
  "pb-295": "arc-contact",
  "pb-296": "arc-contact",
  "pb-297": "fangs",
  "pb-298": "arc-contact",
  "pb-299": "arc-contact",
  "pb-300": "arc-contact",
  "pb-301": "martial",
  "pb-302": "venom-mire",
  "pb-303": "venom-mire",
  "pb-304": "normal-ink",
  "pb-305": "glacier",
  "pb-306": "insect-wing",
  "pb-307": "foliage",
  "pb-308": "arc-contact",
  "pb-309": "estuary",
  "pb-310": "tidal",
  "pb-311": "tidal",
  "pb-312": "tidal",
  "pb-313": "tidal",
  "pb-314": "estuary",
  "pb-315": "surf-breaker",
  "pb-316": "tidal",
  "pb-317": "arc-contact",
  "pb-318": "forge",
  "pb-319": "motion-ink",
  "pb-320": "normal-ink",
  "pb-321": "grove",
  "pb-322": "insect-wing",
  "pb-323": "normal-ink",
  "pb-324": "psion"
};

export function isMartialMove(id) { return movePacks[id] === "martial"; }

// Pack sources (manifest + decoded image) outlive one scene. The screen loads a match's packs while its loading panel
// is up and the scene's library adopts them at once, so no move is cast before its art is there (Owner 2026-12-14
// 「招式動畫有時候都不顯示」: a pack used to start downloading when its fighter first cast, or when a bench partner came in,
// and on a phone connection the first casts drew only the small procedural flash).
const packSources = new Map(), packLoads = new Map(), unwanted = new Set(); // unwanted: let go of while still on its way
export const STAGE_FIELD_PACK = "stage-field";
// Non-selectable gatekeeper sheets participate in the same eviction and
// in-flight load set as the team's moves. Never treat arbitrary ids as URLs.
const encounterPacks = new Set(['boss-grove','boss-tide','boss-caldera','boss-oath','boss-spear','boss-night','boss-common','boss-rescue']);
// Every move also draws with the shared parts (dust, chips, rings, impact stars), after its own packs.
// The weapons some partners own (dataArenaOwnWeapons.js): on top of the move's own pictures, never needed to draw it.
const WEAPON_PACKS = { "pb-124": ["own-weapons", "own-swords", "martial"], "pb-157": "own-weapons", "pb-192": "own-weapons", "pb-224": "own-weapons", "pb-321": "own-weapons", "pb-322": "own-weapons" };
const packNamesOf = id => encounterPacks.has(id) ? [id] : movePacks[id] ? [].concat(movePacks[id], READABLE_PACKS[id] ?? [], MEETING_PACKS[id] ?? [], WEAPON_PACKS[id] ?? [], SHARED_INK_PACK) : [];
async function fetchPackSource(pack) {
  const root = new URL(ATLAS_DIRECTORY, document.baseURI);
  const response = await fetch(new URL(pack + ".json", root));
  if (!response.ok) throw new Error("Missing PB part manifest " + pack);
  const data = await response.json();
  // The lossless WebP holds the same pixels as the PNG master in under half the bytes
  // (scripts/vfx/encode_pb_pixel_parts_webp.py); the PNG stays as the fallback.
  let image;
  for (const type of ATLAS_IMAGE_TYPES) {
    image = new Image();
    image.src = new URL(pack + type, root).href;
    try { await image.decode(); break; } catch (error) { if (type === ATLAS_IMAGE_TYPES.at(-1)) throw error; }
  }
  return { data, image };
}
function loadPackSource(pack) {
  unwanted.delete(pack);
  if (packSources.has(pack)) return Promise.resolve(packSources.get(pack));
  if (!packLoads.has(pack)) {
    // One more try: a burst of requests to the static host can answer 503 once.
    packLoads.set(pack, fetchPackSource(pack).catch(() => fetchPackSource(pack))
      .then(source => { if (!unwanted.delete(pack)) packSources.set(pack, source); return source; })
      .finally(() => packLoads.delete(pack)));
  }
  return packLoads.get(pack);
}
/** Decodes one pack ahead of the scene that draws with it. */
export const loadPbPack = pack => globalThis.Image && globalThis.document && typeof fetch === "function" ? loadPackSource(pack).catch(() => null) : Promise.resolve(null);
/** Only fetches a pack into the browser's own cache: a partner on the bench costs no picture memory. */
export function fetchPbPack(pack) {
  if (!globalThis.document || typeof fetch !== "function" || packSources.has(pack)) return;
  const root = new URL(ATLAS_DIRECTORY, document.baseURI);
  for (const type of [".json", ATLAS_IMAGE_TYPES[0]]) void fetch(new URL(pack + type, root), { priority: "low" }).then(response => response.blob()).catch(() => {});
}
// A lobby preview borrows one decoded sheet without evicting a match's other packs.
export function loadPbPreviewSheet(moveId) {
  const [pack] = packNamesOf(moveId);
  return pack ? loadPackSource(pack) : Promise.resolve(null);
}

/** Load the art packs of these moves ahead of the match. Packs no listed move uses are let go, so only one match's
 *  packs stay decoded. Resolves when every pack has loaded or failed (a failed one loads again on its first cast). */
export function preloadPbMoveParts(moveIds = []) {
  if (!globalThis.Image || !globalThis.document || typeof fetch !== "function") return Promise.resolve([]);
  const wanted = [...new Set([...moveIds].flatMap(packNamesOf))];
  // This loader also serves World Map. Only a mounted, non-boss Arena needs field art.
  if (document.querySelector?.(".da-root:not(.da-gatekeeper)") && !wanted.some(pack => encounterPacks.has(pack))) {
    wanted.push(STAGE_FIELD_PACK);
  }
  for (const pack of [...packSources.keys()]) if (!wanted.includes(pack)) packSources.delete(pack);
  return Promise.all(wanted.map(pack => loadPackSource(pack).then(() => pack, () => null)));
}
/** Which of these moves' packs are not loaded yet (for the load check and the browser gate). */
export function missingPbMoveParts(moveIds = []) {
  return [...new Set([...moveIds].flatMap(packNamesOf))].filter(pack => !packSources.has(pack));
}

// Lets go of one decoded pack; one still on its way is let go when it comes, unless somebody asks for it again before.
function releasePackSource(pack) {
  packSources.delete(pack);
  if (packLoads.has(pack)) unwanted.add(pack);
}
/** The player leaves the mode: every decoded pack goes. Kept for the next match they were 50 MB on the ranch and on a hunt. */
export function releasePbMoveParts() {
  for (const pack of [...packSources.keys(), ...packLoads.keys()]) releasePackSource(pack);
  passedOn.clear();
}

// Packs one wave of a battle leaves for the next.
const passedOn = new Set();

/** `ownsPack`: the packs that belong to this scene alone. Their decoded pictures go with it, so meeting partner after partner
 *  does not fill a phone's memory; the rest stay for the next scene. */
export function createPbPartLibrary(PIXI, ground, front, weather = null, ownsPack = null) {
  const packs = new Map(), pools = { under: [], top: [] }, used = { under: 0, top: 0 };
  const layers = { under: ground ?? front, top: front };
  if (weather) { layers.sky = weather; pools.sky = []; used.sky = 0; }
  const layerNames = Object.keys(layers);
  let disposed = false, draws = 0, ownDraws = 0;
  // Art a script asked for and did not get: "pack:<pack>/<clip>" while the pack is not loaded, "clip:<pack>/<clip>"
  // when a loaded pack has no such clip. Read by the all-moves check; a draw that misses shows nothing.
  const pending = new Map(), misses = new Set();
  function ready(id) {
    const names = movePacks[id] ?? id;
    return Array.isArray(names) ? names.every(name => packs.has(name)) : packs.has(names);
  }
  function prepare(id) {
    return Promise.all(packNamesOf(id).map(preparePack));
  }
  function adopt(pack, source) {
    if (disposed || packs.has(pack)) return;
    const base = PIXI.Texture.from(source.image, true);
    base.source.scaleMode = "nearest";
    packs.set(pack, { sheet: source, data: source.data, base, textures: [] });
  }
  function preparePack(pack) {
    if (!pack || disposed || !globalThis.Image || !PIXI.Texture || !PIXI.Rectangle || !PIXI.Sprite || packs.has(pack)) return;
    // Loaded ahead of the match: ready on this same frame.
    const held = packSources.get(pack);
    if (held) { adopt(pack, held); return; }
    if (!pending.has(pack)) {
      pending.set(pack, loadPackSource(pack).then(source => adopt(pack, source), error => {
        if (!disposed) console.warn("PB part unavailable; using the move's procedural art", pack, error);
      }).finally(() => pending.delete(pack)));
    }
    return pending.get(pack);
  }
  function frame(pack,clip,phase) {
    const entry = packs.get(pack), ids = entry?.data.clips[clip];
    if (!ids?.length) { if (misses.size < 64) misses.add((entry ? "clip:" : "pack:") + pack + "/" + clip); return null; }
    const i = ids[Math.min(ids.length-1, Math.floor(Math.max(0,phase)*ids.length))];
    const [left, top, w, h, pivotX, pivotY] = entry.data.frames[i];
    return entry.textures[i] ??= {texture:new PIXI.Texture({source: entry.base.source, frame: new PIXI.Rectangle(left,top,w,h)}),pivotX,pivotY};
  }
  function draw(pack, clip, phase, x, y, {layer = "top", scale = 1, crossScale = scale, scaleX = scale, scaleY = crossScale, flip = 1, alpha = 1, rotation = 0, tint = 0xffffff} = {}) {
    const cel=frame(pack,clip,phase);
    if(!cel) return false;
    const {texture,pivotX,pivotY}=cel;
    const index = used[layer]++, pool = pools[layer];
    if (!pool[index]) {
      pool[index] = new PIXI.Sprite(texture);
      layers[layer].addChild(pool[index]);
    }
    const sprite = pool[index];
    sprite.texture = texture;
    sprite.pivot.set(pivotX,pivotY); sprite.position.set(x,y);
    sprite.scale.set(scaleX*flip,scaleY); sprite.rotation = rotation;
    sprite.tint = tint; sprite.alpha = alpha; sprite.visible = true;
    draws++; if (pack !== SHARED_INK_PACK) ownDraws++;
    return true;
  }
  return {
    prepare, preparePack, draw, ready, frame,
    readableReady: id => Boolean(READABLE_PACKS[id]) && ready(id) && READABLE_PACKS[id].every(name => packs.has(name)),
    sheet: name => packs.get(name)?.sheet,
    steelReady: id => Array.isArray(movePacks[id]) && movePacks[id][0] === "alloy-mill" && ready(id),
    dragonReady: id => movePacks[id] === "dragon-sigil" && ready(id),
    insectReady: id => movePacks[id] === "insect-wing" && ready(id),
    fairyReady: id => movePacks[id] === "fae-prism" && ready(id),
    normalReady: id => movePacks[id] === "normal-ink" && ready(id),
    poisonReady: id => movePacks[id] === "venom-mire" && ready(id),

    beginFrame() {
      for (const layer of layerNames) {
        for (let i=0; i<used[layer]; i++) pools[layer][i].visible = false;
        used[layer] = 0;
      }
    },
    drawCount: () => draws,
    ownDrawCount: () => ownDraws, // without the parts every move shares
    misses: () => [...misses],
    packsOf: id => packNamesOf(id),
    held: () => [...packs.keys()],
    /** Lets go of one pack while the scene goes on (a partner that left the field). */
    release(pack) {
      const entry = packs.get(pack); if (!entry) return;
      packs.delete(pack); releasePackSource(pack);
      for (const layer of layerNames) for (const sprite of pools[layer]) if (sprite.texture?.source === entry.base.source) { sprite.texture = PIXI.Texture.EMPTY; sprite.visible = false; }
      for (const cel of entry.textures) cel?.texture.destroy(false);
      entry.base.destroy(true);
    },
    /** The scene knows who fights now: what the wave before left and nobody uses is let go. */
    settle() {
      for (const pack of passedOn) if (!packs.has(pack) && !pending.has(pack)) releasePackSource(pack);
      passedOn.clear();
    },
    /** `passOn`: only a wave ends, and most of the partners fight on; their pictures wait for the next library. */
    dispose(passOn = false) {
      disposed = true;
      for (const pool of Object.values(pools)) for (const sprite of pool) sprite.destroy();
      for (const pack of packs.values()) if (pack) {
        for (const cel of pack.textures) cel?.texture.destroy(false);
        pack.base.destroy(true);
      }
      if (ownsPack) {
        for (const pack of [...packs.keys(), ...pending.keys()]) if (ownsPack(pack)) passedOn.add(pack);
        if (!passOn) { for (const pack of passedOn) releasePackSource(pack); passedOn.clear(); }
      }
      packs.clear();
    }
  };
}
