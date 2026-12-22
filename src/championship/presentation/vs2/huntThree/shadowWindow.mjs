// The sun's shadow map of a hunt map, drawn only when it can have changed.
//
// It used to be redrawn on every frame over the whole map, although neither the sun nor the
// scenery moves. Now: a map without moving plants draws it once. A map with a parts kit lets it follow
// the view, so the same picture covers a smaller piece of ground and the shade of a leaf stays sharp; it
// is redrawn when the view leaves the piece, when other parts are drawn, and a few times a second
// while the wind moves the leaves. The world map mode's figures stand on painted shades and throw none of
// their own, so the same holds there; an extension whose bodies do would say so (castsShadows).
export const SHADOW_WINDOW = Object.freeze({
  marginPx: 72,            // world px the view may move before the piece is chosen again
  tallest: 4.5,            // map units; what stands higher than this may lose the tip of its shade at the view's edge
  windHz: 4,               // a leaf's shade moves less than one pixel in that time: more often is not to be seen
  depth: 46, bias: -0.0004, normalBias: 0.02,
  radius: 3                // a round, soft edge: the shade of a crown is not a cut-out
});

/**
 * Half size and centre offset of the shadow camera for a view of width x height world px: the box, seen from the
 * sun, round everything the view shows between the ground and `tall` scene units above it.
 */
export function shadowWindowFit({ map, axes, width, height, tall }) {
  const lift = map.k * map.c * tall, x = [], y = [];
  const origin = map.ground(0, 0, 0);
  for (const [px, py, h] of [[0, 0, 0], [width, 0, 0], [0, height, 0], [width, height, 0], [0, height + lift, tall], [width, height + lift, tall]]) {
    const p = map.ground(px, py, 0).map((v, i) => v - origin[i]); p[1] += h;     // h above that ground spot
    x.push(p[0] * axes.x[0] + p[1] * axes.x[1] + p[2] * axes.x[2]);
    y.push(p[0] * axes.y[0] + p[1] * axes.y[1] + p[2] * axes.y[2]);
  }
  const min = Math.min, max = Math.max;
  return { halfX: (max(...x) - min(...x)) / 2, halfY: (max(...y) - min(...y)) / 2, midX: (max(...x) + min(...x)) / 2, midY: (max(...y) + min(...y)) / 2 };
}

/** Right, up and sunward unit vectors of a camera that looks from the sun with the Y axis up. */
export function sunAxes(toSun) {
  const n = Math.hypot(...toSun), z = toSun.map(v => v / n), flat = Math.hypot(z[0], z[2]) || 1;
  const x = [z[2] / flat, 0, -z[0] / flat];
  return { x, y: [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]], z };
}

/** The world px the canvas shows, margins beside the map included. */
export function shownWorldRect(view, width, height) {
  const v = view.viewRect ?? view.camera, scale = view.transform.scale, o = view.viewportOffset ?? { x: 0, y: 0 };
  const left = v.left - o.x / scale, top = v.top - o.y / scale;
  return { left, top, right: left + width / scale, bottom: top + height / scale };
}

export function createHuntShadowWindow({ sun, map, follow = false }) {
  const shadow = sun.shadow, before = shadow.autoUpdate;
  const toSun = sun.position.clone().sub(sun.target.position), distance = toSun.length();
  const axes = sunAxes(toSun.toArray());
  let fitKey = '', fit = null, texel = 1, held = null, last = -Infinity, draws = 0, drawn = false;
  shadow.autoUpdate = false;
  if (follow) {
    shadow.camera.near = Math.max(0.1, distance - SHADOW_WINDOW.depth); shadow.camera.far = distance + SHADOW_WINDOW.depth;
    shadow.bias = SHADOW_WINDOW.bias; shadow.normalBias = SHADOW_WINDOW.normalBias; shadow.radius = SHADOW_WINDOW.radius;
  }

  function place(rect) {
    const m = SHADOW_WINDOW.marginPx, width = rect.right - rect.left, height = rect.bottom - rect.top, key = `${Math.round(width)}:${Math.round(height)}`;
    if (key !== fitKey) {
      fitKey = key;
      fit = shadowWindowFit({ map, axes, width: width + 2 * m, height: height + 2 * m, tall: SHADOW_WINDOW.tallest * 32 / map.k });
      const c = shadow.camera;
      c.left = -fit.halfX; c.right = fit.halfX; c.top = fit.halfY; c.bottom = -fit.halfY; c.updateProjectionMatrix();
      texel = { x: 2 * fit.halfX / shadow.mapSize.x, y: 2 * fit.halfY / shadow.mapSize.y };
    }
    // Whole shadow texels only: a piece that slides by fractions makes every shade edge crawl.
    const o = map.ground(rect.left - m, rect.top - m, 0), dot = (a) => o[0] * a[0] + o[1] * a[1] + o[2] * a[2];
    const cx = Math.round((dot(axes.x) + fit.midX) / texel.x) * texel.x, cy = Math.round((dot(axes.y) + fit.midY) / texel.y) * texel.y;
    // The point of the ground plane that lies on the sun ray through (cx, cy).
    const p = [0, 1, 2].map(i => axes.x[i] * cx + axes.y[i] * cy), t = -p[1] / axes.z[1];
    sun.target.position.set(p[0] + axes.z[0] * t, 0, p[2] + axes.z[2] * t);
    sun.position.copy(sun.target.position).add(toSun);
    sun.updateMatrixWorld(); sun.target.updateMatrixWorld();
    held = { left: rect.left, top: rect.top, key };
  }

  return Object.freeze({
    /** Call right before the scene is drawn. changed: other scenery than before; moving: plants sway right now. */
    update({ now = 0, rect = null, changed = false, moving = false } = {}) {
      let draw = !drawn || changed;
      if (follow && rect) {
        const m = SHADOW_WINDOW.marginPx;
        if (!held || held.key !== `${Math.round(rect.right - rect.left)}:${Math.round(rect.bottom - rect.top)}` || Math.abs(rect.left - held.left) > m || Math.abs(rect.top - held.top) > m) draw = true;
        if (moving && now - last >= 1000 / SHADOW_WINDOW.windHz) draw = true;
        if (draw) place(rect);
      }
      if (!draw) return false;
      shadow.needsUpdate = true; drawn = true; last = now; draws++;
      return true;
    },
    /** Something in the scene moves on its own: back to a new shadow map on every frame. */
    everyFrame() { shadow.autoUpdate = true; },
    dispose() { shadow.autoUpdate = before; },
    diagnostics: () => ({ follow, draws, everyFrame: shadow.autoUpdate, texelPx: follow && fit ? +(texel.x * map.k).toFixed(2) : null })
  });
}
