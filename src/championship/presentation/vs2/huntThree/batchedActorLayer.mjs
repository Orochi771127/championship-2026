// Batched body layer for a hunt map's Three scene (2026-11-30). Shared by the hunt and the
// world map mode; it began as the world map's own layer and moved here unchanged.
//
// Why it exists: the hunt draws each partner with its own material, meshes and a texture
// cropped per animation frame. That suits a few slow wild partners. Measured on the world
// map prototype, 23 bodies cost about three times the frame budget at a 4x CPU slowdown, and
// the time went to that per-body bookkeeping, not to the map.
//
// What it does instead: every body is one quad in a shared buffer, textured straight from
// the sprite atlas page it already lives on, and every ground shadow is one quad in a
// second buffer. A page of bodies is one draw call however many bodies it holds.
// Depth works as in the hunt: a body takes the depth of the ground at its feet, so props
// in front of it still hide it and the ground behind it never cuts it.
//
// Presentation only. Textures and their images are borrowed from Pixi and never closed here.
// Nothing in the hunt uses it until a caller creates one; the hunt's own actor path is unchanged.

const QUAD_INDEX = [0, 1, 2, 0, 2, 3];
const FLAT_LIFT = 0.15;          // units (1 unit = 32 world px): how far above the ground a decal's depth is taken

function shadowBlob(THREE) {
  const size = 32, canvas = document.createElement('canvas'); canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d'), fade = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  fade.addColorStop(0, 'rgba(255,255,255,1)'); fade.addColorStop(0.55, 'rgba(255,255,255,0.85)'); fade.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = fade; ctx.fillRect(0, 0, size, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace; texture.generateMipmaps = false; texture.minFilter = THREE.LinearFilter;
  return texture;
}

/**
 * map: the hunt projection of this field (ground, actorVertex, eye). light: the hunt's actor
 * light uniforms for this map, or null. capacity: bodies per atlas page. scene: where the layer hangs;
 * lift: how high that group stands above the walked ground (createHuntFeet).
 */
export function createBatchedActorLayer({ THREE, scene, map, light = null, capacity = 96, lift = 0 }) {
  const shared = {
    wmEye: { value: new THREE.Vector3(...map.eye) },
    wmDepthBias: { value: 1e-6 },
    wmLight: { value: light?.hmActorLight?.value ?? new THREE.Vector3(1, 1, 1) },
    wmGround: { value: light?.hmActorGround?.value ?? new THREE.Vector3(1, 1, 1) },
    wmGroundStrength: { value: light?.hmActorGroundStrength?.value ?? 0 },
    wmBounceHeight: { value: light?.hmActorBounceHeight?.value ?? 0.35 }
  };
  const owned = new Set(), pages = new Map();
  let disposed = false;

  function buffers(count, withBody) {
    const geometry = new THREE.BufferGeometry();
    const index = new Uint16Array(count * 6);
    for (let i = 0; i < count; i++) for (let k = 0; k < 6; k++) index[i * 6 + k] = i * 4 + QUAD_INDEX[k];
    geometry.setIndex(new THREE.BufferAttribute(index, 1));
    const attribute = (name, size) => { const a = new THREE.BufferAttribute(new Float32Array(count * 4 * size), size); a.setUsage(THREE.DynamicDrawUsage); geometry.setAttribute(name, a); return a; };
    const set = { position: attribute('position', 3), uv: attribute('uv', 2), color: attribute('color', 4) };
    if (withBody) { set.foot = attribute('wmFoot', 1); set.rise = attribute('wmRise', 1); }
    geometry.setDrawRange(0, 0);
    owned.add(geometry);
    return { geometry, set };
  }

  function bodyMaterial(texture) {
    const material = new THREE.MeshBasicMaterial({ map: texture, vertexColors: true, transparent: true, depthTest: true, depthWrite: true, side: THREE.DoubleSide, forceSinglePass: true });
    material.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, shared);
      shader.vertexShader = 'attribute float wmFoot;\nattribute float wmRise;\nuniform vec3 wmEye;\nvarying float wmGroundDepth;\nvarying float wmHeight;\n'
        + shader.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      // The ground point the eye sees through this vertex, at the height of the body's feet.
      vec4 wmWorld = modelMatrix * vec4(transformed, 1.0);
      vec3 wmOnGround = wmWorld.xyz + wmEye * ((wmFoot - wmWorld.y) / wmEye.y);
      vec4 wmClip = projectionMatrix * viewMatrix * vec4(wmOnGround, 1.0);
      wmGroundDepth = (wmClip.z / wmClip.w) * 0.5 + 0.5;
      wmHeight = wmRise;`);
      const alpha = '#include <alphatest_fragment>', opaque = '#include <opaque_fragment>', mapHook = '#include <map_fragment>';
      if (![alpha, opaque, mapHook].every(hook => shader.fragmentShader.includes(hook))) throw new Error('WORLD_ACTOR_SHADER_HOOK_MISSING');
      shader.fragmentShader = 'uniform float wmDepthBias;\nuniform vec3 wmLight;\nuniform vec3 wmGround;\nuniform float wmGroundStrength;\nuniform float wmBounceHeight;\nvarying float wmGroundDepth;\nvarying float wmHeight;\n'
        + shader.fragmentShader
          .replace(mapHook, `${mapHook}
      // Lit like the map around it: the map's light, warmed by the ground near the feet.
      diffuseColor.rgb *= wmLight * mix(vec3(1.0), wmGround, wmGroundStrength * (1.0 - smoothstep(0.0, wmBounceHeight, wmHeight)));`)
          .replace(alpha, 'if ( diffuseColor.a <= 0.0 ) discard;')
          .replace(opaque, `${opaque}
      gl_FragDepth = min(gl_FragCoord.z, wmGroundDepth - wmDepthBias);`);
    };
    material.customProgramCacheKey = () => 'world-actor-layer-v1';
    owned.add(material);
    return material;
  }

  function pageOf(source) {
    let page = pages.get(source);
    if (page) return page;
    const image = source.resource;
    if (!image) throw new Error('WORLD_ACTOR_SOURCE_NOT_DRAWABLE');
    const texture = new THREE.Texture(image);
    texture.flipY = false; texture.colorSpace = THREE.SRGBColorSpace; texture.generateMipmaps = false;
    texture.minFilter = THREE.NearestFilter; texture.magFilter = THREE.NearestFilter; texture.needsUpdate = true;
    const { geometry, set } = buffers(capacity, true);
    const mesh = new THREE.Mesh(geometry, bodyMaterial(texture));
    mesh.frustumCulled = false; mesh.matrixAutoUpdate = false;
    scene.add(mesh);
    page = { texture, mesh, set, count: 0, width: source.width, height: source.height };
    pages.set(source, page);
    return page;
  }

  const blob = shadowBlob(THREE);
  const shade = buffers(capacity * 2, false);
  const shadeMaterial = new THREE.MeshBasicMaterial({ map: blob, vertexColors: true, transparent: true, depthTest: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -3 });
  owned.add(shadeMaterial);
  const shadeMesh = new THREE.Mesh(shade.geometry, shadeMaterial);
  shadeMesh.frustumCulled = false; shadeMesh.matrixAutoUpdate = false; shadeMesh.renderOrder = -1;
  scene.add(shadeMesh);
  let shadeCount = 0, dropped = 0;
  const tint = new THREE.Color();

  return Object.freeze({
    /** Start a frame: every body must be added again. Add far bodies first (smaller world y). */
    begin() { for (const page of pages.values()) page.count = 0; shadeCount = 0; dropped = 0; },
    /**
     * texture: the Pixi texture of the body's current frame. quad: its four corners in body-local
     * world px, ground at y = 0, as [[x0,y0],[x0,y1],[x1,y1],[x1,y0]] (x1 < x0 when mirrored).
     * shadow: {radiusX, radiusY, color, alpha} or null. groundTint: false for a picture whose light is already
     * drawn in (a rendered 3D prop), so the ground's colour does not tint its lower part. flat: lay the picture
     * on the ground instead of standing it up (quad in world px round worldX/worldY): a decal such as a spring,
     * which bodies on it draw over.
     */
    add({ texture, quad, worldX, worldY, worldZ = 0, groundHeight = 0, alpha = 1, color = 0xffffff, shadow = null, groundTint = true, flat = false }) {
      if (disposed) return;
      if (shadow && shadeCount < capacity * 2) {
        const at = shadeCount++, p = shade.set.position, uv = shade.set.uv, c = shade.set.color;
        const corners = [[-shadow.radiusX, -shadow.radiusY, 0, 0], [-shadow.radiusX, shadow.radiusY, 0, 1], [shadow.radiusX, shadow.radiusY, 1, 1], [shadow.radiusX, -shadow.radiusY, 1, 0]];
        tint.set(shadow.color ?? 0x02070a);
        corners.forEach(([dx, dy, u, v], i) => {
          const point = map.ground(worldX + dx, worldY + dy, groundHeight + 0.002);
          p.setXYZ(at * 4 + i, point[0], point[1], point[2]); uv.setXY(at * 4 + i, u, v);
          c.setXYZW(at * 4 + i, tint.r, tint.g, tint.b, (shadow.alpha ?? 0.4) * alpha);
        });
      }
      const frame = texture?.frame, source = texture?.source;
      if (!frame || !source || (texture.rotate && texture.rotate !== 12)) return;
      const page = pageOf(source);
      if (page.count >= capacity) { dropped++; return; }
      const at = page.count++, { position, uv, color: paint, foot, rise } = page.set;
      let u0 = frame.x / page.width, u1 = (frame.x + frame.width) / page.width;
      if (texture.rotate === 12) [u0, u1] = [u1, u0];
      const v0 = frame.y / page.height, v1 = (frame.y + frame.height) / page.height;
      const top = Math.min(quad[0][1], quad[1][1]), bottom = Math.max(quad[0][1], quad[1][1]), tall = Math.max(1e-6, bottom - top);
      tint.set(color);
      for (let i = 0; i < 4; i++) {
        const [dx, dy] = quad[i], k = at * 4 + i;
        const vertex = flat ? map.ground(worldX + dx, worldY + dy, groundHeight + 0.004) : map.actorVertex({ worldX, worldY, worldZ, supportOffsetY: 0, groundHeight }, dx, dy);
        position.setXYZ(k, vertex[0], vertex[1], vertex[2]);
        uv.setXY(k, i < 2 ? u0 : u1, i === 0 || i === 3 ? v0 : v1);
        paint.setXYZW(k, tint.r, tint.g, tint.b, alpha);
        // A decal's depth is pulled toward the eye by FLAT_LIFT, or the bumps of the map's ground cut it.
        foot.setX(k, groundHeight + (flat ? Math.max(lift, FLAT_LIFT) : lift)); rise.setX(k, groundTint && !flat ? (bottom - dy) / tall : 1);
      }
    },
    end() {
      if (disposed) return;
      for (const page of pages.values()) {
        page.mesh.geometry.setDrawRange(0, page.count * 6);
        if (page.count) for (const attribute of Object.values(page.set)) attribute.needsUpdate = true;
      }
      shade.geometry.setDrawRange(0, shadeCount * 6);
      if (shadeCount) for (const attribute of Object.values(shade.set)) attribute.needsUpdate = true;
    },
    diagnostics() {
      return { pages: pages.size, bodies: [...pages.values()].reduce((sum, page) => sum + page.count, 0), shadows: shadeCount, dropped, drawCalls: [...pages.values()].filter(page => page.count).length + (shadeCount ? 1 : 0) };
    },
    dispose() {
      if (disposed) return; disposed = true;
      for (const page of pages.values()) { scene.remove(page.mesh); page.texture.dispose(); }
      scene.remove(shadeMesh); blob.dispose();
      for (const item of owned) item.dispose();
      pages.clear(); owned.clear();
    }
  });
}

// The world map's original name for the same layer.
export const createWorldActorLayer = createBatchedActorLayer;
