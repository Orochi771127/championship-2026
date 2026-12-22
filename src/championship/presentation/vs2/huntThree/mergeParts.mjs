// Fewer draw calls for the small models of a hunt map (partInstances.mjs).
//
// On a phone every draw call costs the main thread more than a few hundred triangles cost the GPU. So trunk and
// crown become one mesh, the variants of a small kind (tuft-a, -b, -c) share one mesh of which each copy shows one,
// and landmarks that stand once on a screen are built into fixed blocks. All of it happens once, while loading.
const PLAIN_UV = -1;                                  // no picture here, the vertex colour alone

/** uv.x below 0 means: do not read the picture. Picture and plain leaves can then share one material. */
const MAP_ANCHOR = '#include <map_fragment>';
const MAP_BODY = `#ifdef USE_MAP
	diffuseColor *= mix( vec4( 1.0 ), texture2D( map, vMapUv ), step( -0.5, vMapUv.x ) );
#endif`;
const VERTEX_ANCHOR = '#include <begin_vertex>';

/** pieces: [{ geometry, variant, matrix, tone }]; shadeOnly leaves out what a depth pass never reads. */
export function mergePartGeometry(THREE, pieces, { shadeOnly = false } = {}) {
  const vertices = pieces.reduce((n, p) => n + p.geometry.attributes.position.count, 0);
  const position = new Float32Array(vertices * 3), weight = new Uint8Array(vertices * 4), variant = new Uint8Array(vertices * 4), index = [];
  const normal = shadeOnly ? null : new Int16Array(vertices * 4), uv = shadeOnly ? null : new Float32Array(vertices * 2).fill(PLAIN_UV), color = shadeOnly ? null : new Uint16Array(vertices * 4).fill(65535);
  const v = new THREE.Vector3(), turn = new THREE.Matrix3();
  let at = 0;
  for (const { geometry, variant: which = 0, matrix = null, tone = null } of pieces) {
    const from = geometry.attributes, count = from.position.count;
    if (matrix) turn.getNormalMatrix(matrix);
    for (let i = 0, o = at; i < count; i++, o++) {
      v.fromBufferAttribute(from.position, i); if (matrix) v.applyMatrix4(matrix);
      v.toArray(position, o * 3);
      weight[o * 4] = Math.round(255 * Math.min(1, Math.max(0, from._wind_weight?.getX(i) ?? 0))); variant[o * 4] = which;
      if (shadeOnly) continue;
      v.fromBufferAttribute(from.normal, i); if (matrix) v.applyMatrix3(turn);
      v.normalize(); normal[o * 4] = Math.round(v.x * 32767); normal[o * 4 + 1] = Math.round(v.y * 32767); normal[o * 4 + 2] = Math.round(v.z * 32767);
      if (from.uv) { uv[o * 2] = from.uv.getX(i); uv[o * 2 + 1] = from.uv.getY(i); }
      for (let c = 0; c < 3; c++) color[o * 4 + c] = Math.round(65535 * Math.min(1, (from.color?.getComponent(i, c) ?? 1) * (tone?.[c] ?? 1)));
    }
    if (geometry.index) for (let i = 0; i < geometry.index.count; i++) index.push(at + geometry.index.getX(i));
    else for (let i = 0; i < count; i++) index.push(at + i);
    at += count;
  }
  const made = new THREE.BufferGeometry();
  made.setIndex(new THREE.BufferAttribute(vertices > 65535 ? new Uint32Array(index) : new Uint16Array(index), 1));
  made.setAttribute('position', new THREE.BufferAttribute(position, 3));
  made.setAttribute('_wind_weight', new THREE.BufferAttribute(weight, 4, true));
  if (pieces.some(p => p.variant)) made.setAttribute('_part_variant', new THREE.BufferAttribute(variant, 4));
  if (!shadeOnly) {
    made.setAttribute('normal', new THREE.BufferAttribute(normal, 4, true));
    made.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    made.setAttribute('color', new THREE.BufferAttribute(color, 4, true));
  }
  return made;
}

/** Lets a material draw merged parts. Call before the wind is attached; both keep each other's shader change. */
export function installMergedPart(material, { variants = false, picture = false } = {}) {
  const before = { onBeforeCompile: material.onBeforeCompile, customProgramCacheKey: material.customProgramCacheKey };
  material.onBeforeCompile = (shader, renderer) => {
    before.onBeforeCompile?.call(material, shader, renderer);
    if (picture) {
      if (!shader.fragmentShader.includes(MAP_ANCHOR)) throw new Error('HUNT_PART_SHADER_TEXT');
      shader.fragmentShader = shader.fragmentShader.replace(MAP_ANCHOR, MAP_BODY);
    }
    if (variants) {
      if (!shader.vertexShader.includes(VERTEX_ANCHOR)) throw new Error('HUNT_PART_SHADER_TEXT');
      // The other variants of this copy fall together into one point: nothing of them is drawn.
      shader.vertexShader = `attribute float _part_variant;\nattribute float partShown;\n${shader.vertexShader.replace(VERTEX_ANCHOR, `${VERTEX_ANCHOR}\n\tif ( abs( _part_variant - partShown ) > 0.5 ) transformed = vec3( 0.0 );`)}`;
    }
  };
  material.customProgramCacheKey = () => `hunt-merged-${+variants}${+picture}:${before.customProgramCacheKey?.call(material) ?? ''}`;
  return material;
}
