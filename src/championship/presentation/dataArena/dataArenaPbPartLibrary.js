// The packed frames retain the source sheets' pivots, including transparent trim offsets.
const ATLAS_DIRECTORY = "assets/production/data-arena/pb-pixel-parts/";
const movePacks = {
  "pb-004": "flight",
  "pb-238": "forge",
  "pb-020": "forge",
  "pb-021": "forge",
  "pb-084": "forge",
  "pb-091": "forge",
  "pb-093": "forge",
  "pb-096": "forge", "pb-101": "forge", "pb-130": "forge", "pb-131": "forge", "pb-158": "forge",
  "pb-194": "forge",
  "pb-095": "forge",
  "pb-203": "arc-contact", "pb-296": "arc-contact",
  "pb-006": "blades", "pb-007": "blades", "pb-054": "burrow",
  "pb-098": "firebird", "pb-137": "wind", "pb-223": "foliage", "pb-307": "foliage",
  "pb-033": "seeds", "pb-162": "seeds", "pb-242": "seeds",
  "pb-019": "fangs", "pb-044": "fangs", "pb-094": "fangs", "pb-144": "fangs", "pb-297": "fangs",
  "pb-199": "petals", "pb-200": "petals",
  "pb-261": "spores", "pb-274": "spores",
  "pb-232": "rocks", "pb-278": "rocks", "pb-078": "rocks",
  "pb-037": "motion-ink", "pb-057": "motion-ink", "pb-075": "motion-ink", "pb-319": "motion-ink", "pb-237": "motion-ink", "pb-214": "motion-ink", "pb-212": "motion-ink", "pb-192": "motion-ink", "pb-248": "motion-ink", "pb-074": "motion-ink"
};

export function createPbPartLibrary(PIXI, ground, front) {
  const packs = new Map(), pools = { under: [], top: [] }, used = { under: 0, top: 0 };
  let disposed = false, draws = 0;
  const abort = new AbortController();
  async function prepare(id) {
    const pack = movePacks[id];
    if (!pack || packs.has(pack) || !globalThis.Image || !PIXI.Texture || !PIXI.Rectangle || !PIXI.Sprite) return;
    packs.set(pack, null);
    try {
      const root = new URL(ATLAS_DIRECTORY, document.baseURI);
      const response = await fetch(new URL(pack + ".json", root), {signal: abort.signal});
      if (!response.ok) throw new Error("Missing PB part manifest " + pack);
      const data = await response.json();
      const image = new Image();
      image.src = new URL(pack + ".png", root).href;
      await image.decode();
      if (disposed) return;
      const base = PIXI.Texture.from(image, true);
      base.source.scaleMode = "nearest";
      packs.set(pack, { data, base, textures: [] });
    } catch (error) {
      packs.delete(pack);
      if (!disposed) console.warn("PB part unavailable; using the move's procedural art", pack, error);
    }
  }
  function draw(pack, clip, phase, x, y, {layer = "top", scale = 1, flip = 1, alpha = 1, rotation = 0, tint = 0xffffff} = {}) {
    const entry = packs.get(pack), ids = entry?.data.clips[clip];
    if (!ids?.length) return false;
    const i = ids[Math.min(ids.length-1, Math.floor(Math.max(0,phase)*ids.length))];
    const [left, top, w, h, pivotX, pivotY] = entry.data.frames[i];
    const texture = entry.textures[i] ??= new PIXI.Texture({source: entry.base.source, frame: new PIXI.Rectangle(left,top,w,h)});
    const index = used[layer]++, pool = pools[layer];
    if (!pool[index]) {
      pool[index] = new PIXI.Sprite(texture);
      (layer === "under" ? ground ?? front : front).addChild(pool[index]);
    }
    const sprite = pool[index];
    sprite.texture = texture;
    sprite.pivot.set(pivotX,pivotY); sprite.position.set(x,y);
    sprite.scale.set(scale*flip,scale); sprite.rotation = rotation;
    sprite.tint = tint; sprite.alpha = alpha; sprite.visible = true;
    draws++;
    return true;
  }
  return {
    prepare, draw,
    beginFrame() {
      for (const layer of ["under","top"]) {
        for (let i=0; i<used[layer]; i++) pools[layer][i].visible = false;
        used[layer] = 0;
      }
    },
    drawCount: () => draws,
    dispose() {
      disposed = true; abort.abort();
      for (const pool of Object.values(pools)) for (const sprite of pool) sprite.destroy();
      for (const pack of packs.values()) if (pack) {
        for (const tex of pack.textures) tex?.destroy(false);
        pack.base.destroy(true);
      }
      packs.clear();
    }
  };
}
