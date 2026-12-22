// The ground of a remade hunt map: up to five painted pictures that repeat, laid by one mask.
//
// The alpha of a picture says how high its drawn things stand. Where two kinds meet, the higher ones (blade tips,
// pebbles) cover first, so tufts grow into a path and the border is broken like a drawn one. Every picture is laid
// twice at places that change every few units, and a slow change of light and warmth runs over many tiles: no repeat
// is seen. The mask is made by the placing script from the walk grid: 4 x 4 texels per tile, upper half the
// shares of ground 2, 3 and 4 (what is left is ground 1), lower half ground 5, shade and the distance to a shore.
import { PART_PX } from './partInstances.mjs';

export const GROUND_LIMIT = 5;
export const GROUND_TILE_UNITS = 20;                    // one 1024 picture covers 20 units = 40 tiles
export const GROUND_STYLE = Object.freeze({ edge: 0.62, sharp: 0.3, vary: 0.13, shade: 0.42 });

const VERTEX_ANCHOR = '#include <begin_vertex>';
const FRAGMENT_ANCHOR = '#include <map_fragment>';

const fragmentPars = (count) => `varying vec2 vHuntGround;
uniform sampler2D uHuntMask;
uniform vec4 uHuntGroundStyle;
${Array.from({ length: count }, (_, i) => `uniform sampler2D uHuntGround${i};`).join('\n')}
float hgHash( vec2 p ) { return fract( sin( dot( p, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ); }
float hgNoise( vec2 p ) {
	vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f );
	return mix( mix( hgHash( i ), hgHash( i + vec2( 1.0, 0.0 ) ), f.x ), mix( hgHash( i + vec2( 0.0, 1.0 ) ), hgHash( i + vec2( 1.0, 1.0 ) ), f.x ), f.y );
}
vec4 hgLay( sampler2D picture, vec2 uv, vec2 dx, vec2 dy, vec4 at, float part ) {
	vec4 a = textureGrad( picture, uv + at.xy, dx, dy ), b = textureGrad( picture, uv + at.zw, dx, dy );
	return mix( a, b, smoothstep( 0.25, 0.75, part + 0.30 * ( b.a - a.a ) ) );
}
`;

const fragmentBody = (count) => `
	vec2 hgUv = vHuntGround / ${GROUND_TILE_UNITS.toFixed(1)};
	vec2 hgMap = clamp( vHuntGround * vec2( ${(PART_PX / 2880).toFixed(8)}, uHuntGroundStyle.w ) + 0.5, 0.0005, 0.9995 );
	vec4 hgA = texture2D( uHuntMask, vec2( hgMap.x, hgMap.y * 0.5 ) );
	vec4 hgB = texture2D( uHuntMask, vec2( hgMap.x, 0.5 + hgMap.y * 0.5 ) );
	float hgW[ ${count} ];
	${['hgW[ 0 ] = 0.0;', 'hgW[ 1 ] = hgA.r;', 'hgW[ 2 ] = hgA.g;', 'hgW[ 3 ] = hgA.b;', 'hgW[ 4 ] = hgB.r;'].slice(0, count).join(' ')}
	hgW[ 0 ] = max( 0.0, 1.0 ${count > 1 ? `- ${Array.from({ length: count - 1 }, (_, i) => `hgW[ ${i + 1} ]`).join(' - ')}` : ''} );
	vec4 hgC[ ${count} ];
	vec2 hgDx = dFdx( hgUv ), hgDy = dFdy( hgUv );
	vec2 hgTurned = mat2( 0.83, 0.56, -0.56, 0.83 ) * vHuntGround;                 // off the grid's own directions: no straight borders
	float hgPart = ( hgNoise( hgTurned * 0.12 + 3.1 ) * 0.7 + hgNoise( vHuntGround * 0.31 + 8.7 ) * 0.3 ) * 4.0, hgStep = floor( hgPart );
	vec4 hgAt = fract( sin( vec4( hgStep, hgStep, hgStep + 1.0, hgStep + 1.0 ) * vec4( 3.17, 7.31, 3.17, 7.31 ) + 1.7 ) * 5.3 );
	hgPart -= hgStep;
	float hgTop = 0.0;
	${Array.from({ length: count }, (_, i) => `if ( hgW[ ${i} ] > 0.004 ) {
		hgC[ ${i} ] = hgLay( uHuntGround${i}, hgUv, hgDx, hgDy, hgAt, hgPart );
		hgW[ ${i} ] += ( hgC[ ${i} ].a - 0.4 ) * uHuntGroundStyle.x * min( 1.0, hgW[ ${i} ] * 5.0 );
		hgTop = max( hgTop, hgW[ ${i} ] );
	} else { hgC[ ${i} ] = vec4( 0.0 ); hgW[ ${i} ] = - 9.0; }`).join('\n\t')}
	vec3 hgSum = vec3( 0.0 ); float hgAll = 0.0;
	for ( int i = 0; i < ${count}; i ++ ) {
		float w = max( 0.0, hgW[ i ] - hgTop + uHuntGroundStyle.y );
		hgSum += hgC[ i ].rgb * w; hgAll += w;
	}
	float hgSlow = hgNoise( vHuntGround * 0.13 ) * 0.65 + hgNoise( vHuntGround * 0.41 + 7.3 ) * 0.35 - 0.5;
	vec3 hgTone = 1.0 + hgSlow * 2.0 * ${GROUND_STYLE.vary.toFixed(2)} * vec3( 1.15, 1.0, 0.75 );
	diffuseColor.rgb *= hgSum / max( hgAll, 1e-4 ) * hgTone * ( 1.0 - uHuntGroundStyle.z * hgB.g );`;

/**
 * Adds the blended ground to a compiled-shader record; false when Three's text is not the expected one.
 * over: { pars, body } that change the finished ground colour (blown sand); they may read vHuntGround and vHuntUp.
 */
export function patchGroundShader(shader, uniforms, count, over = null) {
  if (!shader?.vertexShader?.includes(VERTEX_ANCHOR) || !shader.fragmentShader?.includes(FRAGMENT_ANCHOR)) return false;
  shader.vertexShader = `varying vec2 vHuntGround;\n${over ? 'varying float vHuntUp;\n' : ''}uniform mat4 uHuntGroundInverse;\n${shader.vertexShader.replace(VERTEX_ANCHOR,
    `${VERTEX_ANCHOR}\n\tvHuntGround = ( uHuntGroundInverse * modelMatrix * vec4( transformed, 1.0 ) ).xz;${over ? '\n\tvHuntUp = normal.y;' : ''}`)}`;
  shader.fragmentShader = fragmentPars(count) + (over ? `varying float vHuntUp;\n${over.pars}` : '') + shader.fragmentShader.replace(FRAGMENT_ANCHOR, fragmentBody(count) + (over?.body ?? ''));
  Object.assign(shader.uniforms, uniforms);
  return true;
}

/** One matt material for every `ground` surface of the map. toMap: scene -> map space. */
export function createHuntGroundMaterial({ THREE, textures, mask, map, toMap, over = null }) {
  const count = textures.length;
  if (count < 1 || count > GROUND_LIMIT) throw new Error('HUNT_GROUND_COUNT');
  const uniforms = {
    uHuntMask: { value: mask }, uHuntGroundInverse: { value: toMap },
    uHuntGroundStyle: { value: new THREE.Vector4(GROUND_STYLE.edge, GROUND_STYLE.sharp, GROUND_STYLE.shade, PART_PX * map.s / 2880) }
  };
  textures.forEach((texture, i) => { uniforms[`uHuntGround${i}`] = { value: texture }; });
  if (over) Object.assign(uniforms, over.uniforms);
  const material = new THREE.MeshLambertMaterial({ name: 'ground' });
  material.onBeforeCompile = (shader) => { if (!patchGroundShader(shader, uniforms, count, over)) throw new Error('HUNT_GROUND_SHADER_TEXT'); };
  material.customProgramCacheKey = () => `hunt-ground-${count}${over ? '-over' : ''}`;
  return material;
}
