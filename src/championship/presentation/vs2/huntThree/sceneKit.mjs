// A remade hunt map: parts placed by the thousand, a painted ground and, where the map needs it, its own land.
// The files are described in the manifest's `kit` block; maps without one load exactly as before.
import { validateIdentity } from './externalMapAssets.mjs';
import { abortable } from './lifecycle.mjs';
import { createHuntPartLayer, mapSpaceMatrix, PART_PX, readPlacements } from './partInstances.mjs';
import { createHuntGroundMaterial, GROUND_LIMIT } from './groundBlend.mjs';
import { createHuntWind } from './wind.mjs';
import { createHuntSand } from './sandWind.mjs';
import { validateLiquidLooks } from './liquidFlow.mjs';
import { validateVents } from './ambientLife.mjs';

export const MASK_WIDTH = 720, MASK_HEIGHT = 1440;

/** What gives light itself (glow, glow-*: lamps, lava falls, pools, cracks) stays as bright in the shade and at night, and throws no shadow. */
const glows = (material) => /^glow(-|$)/.test(material?.name ?? '');
/** The land's walls and glowing places, matt like the parts. */
export function landMaterial(THREE, from) {
  const made = new THREE.MeshLambertMaterial({ name: from.name, map: from.map, color: from.color, vertexColors: from.vertexColors, side: from.side });
  if (glows(from)) { made.emissive.copy(from.emissive); made.emissiveMap = from.emissiveMap; made.emissiveIntensity = from.emissiveIntensity; }
  return made;
}
export const landCastsShadow = (material) => material?.name !== 'ground' && !material?.name?.startsWith('liquid-') && !glows(material);

export function validateSceneKit(kit) {
  if (kit?.schema !== 'HUNT_SCENE_KIT.v1' || !Array.isArray(kit.ground) || kit.ground.length < 1 || kit.ground.length > GROUND_LIMIT) throw new Error('HUNT_KIT_SCHEMA');
  for (const asset of [kit.parts, kit.placements, kit.mask, ...kit.ground, ...(kit.sand ? [kit.sand] : []), ...(kit.depth ? [kit.depth] : [])]) validateIdentity(asset);
  validateLiquidLooks(kit.liquid); validateVents(kit.vents);
  if (kit.wade !== undefined && !(Array.isArray(kit.wade) && kit.wade.length <= 64 && kit.wade.every(r => Array.isArray(r) && r.length === 4 && r.every(v => Number.isInteger(v) && v >= 0 && v < 180) && r[0] <= r[2] && r[1] <= r[3]))) throw new Error('HUNT_KIT_WADE');
  return kit;
}

/** root: the loaded land (map space, 32 px per unit); parse/bytes: the caller's verified loaders; textures: owned by the caller. */
export async function loadSceneKit({ THREE, manifest, map, fieldId, root, parse, bytes, signal, disposer, textures, toSun }) {
  const kit = validateSceneKit(manifest.kit), bitmaps = new Map();
  const picture = async (asset, options) => {
    const blob = new Blob([await bytes(asset)], { type: 'image/webp' });
    const bitmap = await abortable(createImageBitmap(blob, { imageOrientation: 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), signal, b => b.close());
    const texture = Object.assign(new THREE.Texture(bitmap), { flipY: false, ...options });
    texture.needsUpdate = true; textures.push(texture); bitmaps.set(texture, bitmap);
    return texture;
  };
  let parts = null, wind = null, layer = null, sand = null;
  try {
    parts = await parse(kit.parts);
    const placements = readPlacements(JSON.parse(new TextDecoder().decode(await bytes(kit.placements))), { map: manifest.map, kinds: new Set(parts.scene.children.map(node => node.name)) });
    const mask = await picture(kit.mask, { colorSpace: THREE.NoColorSpace, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    if (mask.image.width !== MASK_WIDTH || mask.image.height !== MASK_HEIGHT) throw new Error('HUNT_KIT_MASK_SIZE');
    const ground = [];
    for (const asset of kit.ground) ground.push(await picture(asset, { colorSpace: THREE.SRGBColorSpace, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: 4 }));
    // A desert's dunes and wind: read as numbers, not as colours.
    if (kit.sand) sand = createHuntSand({ THREE, map, fieldId, dunes: await picture(kit.sand, { colorSpace: THREE.NoColorSpace, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }) });
    // The floor of a deep sea, for the liquid (liquidFlow.mjs): numbers, not colours.
    const depth = kit.depth ? await picture(kit.depth, { colorSpace: THREE.NoColorSpace, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }) : null;
    if (depth && (depth.image.width !== MASK_WIDTH || depth.image.height !== MASK_WIDTH)) throw new Error('HUNT_KIT_DEPTH_SIZE');
    // The land and the parts share one space; the group's matrix takes both into the scene.
    const toScene = mapSpaceMatrix(THREE, map);
    root.matrixAutoUpdate = false; root.matrix.copy(toScene); root.updateMatrixWorld(true);
    const surface = createHuntGroundMaterial({ THREE, textures: ground, mask, map, toMap: toScene.clone().invert(), over: sand && { ...sand.ground, uniforms: sand.uniforms } }), replaced = new Set(), matt = new Map();
    root.traverse((mesh) => {
      if (!mesh.isMesh) return;
      mesh.receiveShadow = true; mesh.castShadow = landCastsShadow(mesh.material);
      if (mesh.material?.name === 'ground') { replaced.add(mesh.material); mesh.material = surface; }
      else if (mesh.material?.isMeshStandardMaterial && !mesh.material.name.startsWith('liquid-')) {      // rock walls: matt, like the parts
        const from = mesh.material;
        if (!matt.has(from)) matt.set(from, landMaterial(THREE, from));
        mesh.material = matt.get(from);
      }
    });
    if (!replaced.size) throw new Error('HUNT_KIT_GROUND_MISSING');
    for (const material of [...replaced, ...matt.keys()]) material.dispose();
    wind = createHuntWind({ THREE, fieldId, scale: PART_PX / map.k });
    layer = createHuntPartLayer({ THREE, partsScene: parts.scene, placements, map, wind, toSun });
    root.add(layer.group);
    if (sand) root.add(sand.group);
    return {
      wind, sand, depth,
      /** Before the draw: true when other parts stand in the view than before. */
      update({ now, rect }) { wind.update({ now }); sand?.update({ now, rect }); return layer.update(rect); },
      showAll: layer.showAll, clear: layer.clear,
      /** The decoded pictures go once the GPU holds them. uploaded(texture): it does. */
      releaseDecodedFrames(uploaded) { for (const [texture, bitmap] of bitmaps) if (uploaded(texture)) { bitmap.close(); bitmaps.delete(texture); } },
      dispose() { layer.dispose(); wind.dispose(); sand?.dispose(); disposer.gltf(parts); },
      diagnostics: () => ({ parts: layer.diagnostics(), wind: wind.diagnostics(), ground: ground.length, sand: sand?.diagnostics() ?? null })
    };
  } catch (error) { layer?.dispose(); wind?.dispose(); sand?.dispose(); disposer.gltf(parts); throw error; }
}
