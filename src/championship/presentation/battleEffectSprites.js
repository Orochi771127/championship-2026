// A projection of live effect actors, with no animation clock or gameplay state.
// The owning battle scene shares its camera, depth layer and sole Pixi ticker.
export function projectBattleEffectSprite(effect, cell, rect, nativeScale, brightnessQ12 = 4096) {
  const [x, y, z] = effect.point;
  const color = shift => Math.round(((effect.tint >> shift) & 31) * 255 / 31 * brightnessQ12 / 4096);
  return {
    x:rect.x + x / 4096 * nativeScale,
    y:rect.y + (y - z) / 4096 * nativeScale,
    depth:rect.y + y / 4096 * nativeScale,
    scaleX:nativeScale / cell.pixelsPerNativePixel * effect.scaleX / 4096 * (effect.flip & 1 ? -1 : 1),
    scaleY:nativeScale / cell.pixelsPerNativePixel * effect.scaleY / 4096 * (effect.flip & 2 ? -1 : 1),
    rotation:Math.atan2(effect.sin, effect.cos),
    alpha:effect.alpha / 31,
    tint:(color(0) << 16) | (color(5) << 8) | color(10),
    anchorX:cell.origin[0] / cell.frame[2], anchorY:cell.origin[1] / cell.frame[3]
  };
}

const multiply = (a, b) => [16, 8, 0].reduce((out, shift) => out | (Math.round(((a >> shift) & 255) * ((b >> shift) & 255) / 255) << shift), 0);

/** True when a cell is original art (the remade shared atlas or its text sets), not the base reference atlas. */
export function battleEffectCellIsOriginal(cell) { return Boolean(cell?.artSource); }

/**
 * `retireRom` (UNIQUE_PIXEL_MOVE_VFX_20261108): a cell that only the base
 * reference atlas has is not drawn; the battle FX layer draws the move's own
 * kit effect over the same live actor instead, so the native timing and path stay.
 */
export function createBattleEffectSprites({PIXI, parent, art, retireRom = false}) {
  const actors = new Map(), missing = new Set(), seenCells = new Set();
  // Element recolour of a bank whose move's name states another element
  // (VFX_FIVE_LAYER_20261101): one shared hue filter per angle, or a multiply tint.
  const hueFilters = new Map();
  const hueFilter = hue => {
    if (!hue || typeof PIXI.ColorMatrixFilter !== 'function') return null;
    if (!hueFilters.has(hue)) { const f = new PIXI.ColorMatrixFilter(); f.hue(hue, false); hueFilters.set(hue, [f]); }
    return hueFilters.get(hue);
  };
  let recoloured = 0;
  let created = 0, released = 0, disposed = false;
  const retired = new Set();
  function remove(id) {
    const entry = actors.get(id);
    parent.removeChild(entry.sprite);
    entry.sprite.destroy(); // shared cell textures remain owned by the art bundle
    actors.delete(id); released++;
  }
  return {
    // A native lead-in can be visible one frame before a replacement lands.
    // During hit-stop retire just those cells, leaving every other pose frozen.
    retireOwned(ownsActor) {
      for (const id of actors.keys()) if (ownsActor(id)) remove(id);
    },
    update(effects, rect, nativeScale, brightnessQ12 = 4096, looks = null) {
      if (disposed) return;
      const live = new Set();
      recoloured = 0;
      for (const effect of effects) {
        const key = `${effect.bankId}:${effect.cell}`;
        const cell = art.getCell(effect.bankId, effect.cell);
        if (!cell) { missing.add(key); continue; }
        if (retireRom && !battleEffectCellIsOriginal(cell)) { retired.add(key); continue; }
        live.add(effect.id); seenCells.add(key);
        let entry = actors.get(effect.id);
        if (!entry) {
          entry = {sprite:new PIXI.Sprite(cell.texture)};
          actors.set(effect.id, entry); parent.addChild(entry.sprite); created++;
        }
        const sprite = entry.sprite;
        sprite.texture = cell.texture;
        const p = projectBattleEffectSprite(effect, cell, rect, nativeScale, brightnessQ12);
        sprite.anchor.set(p.anchorX, p.anchorY);
        sprite.position.set(p.x, p.y); sprite.scale.set(p.scaleX, p.scaleY);
        const look = looks?.get(effect.bankId) ?? null;
        sprite.rotation = p.rotation; sprite.alpha = p.alpha; sprite.tint = look?.tint && look.tint !== 0xffffff ? multiply(p.tint, look.tint) : p.tint;
        const filters = hueFilter(look?.hue ?? 0);
        if (sprite.filters !== filters) sprite.filters = filters;
        if (look) recoloured++;
        sprite.zIndex = p.depth;
        sprite.visible = !cell.blank && p.alpha > 0 && p.scaleX !== 0 && p.scaleY !== 0;
        // A finished once animation can remain visible while its owning VM
        // waits. Presence in the pool's live snapshot is the visibility truth.
        entry.sample = {id:effect.id, bankId:effect.bankId, cell:effect.cell, visible:sprite.visible, ...p};
      }
      for (const id of actors.keys()) if (!live.has(id)) remove(id);
    },
    getDiagnostics:() => ({assetId:art.assetId, active:actors.size, created, released, recoloured, retireRom, retiredCells:[...retired],
      visible:[...actors.values()].filter(e=>e.sprite.visible).length,
      missingCells:[...missing], seenCells:[...seenCells], sprites:[...actors.values()].map(e => ({...e.sample}))}),
    dispose() {
      if (disposed) return;
      disposed = true;
      for (const id of actors.keys()) remove(id);
    }
  };
}
