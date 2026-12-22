// The painted ground of a remade hunt map (groundBlend.mjs).
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createHuntGroundMaterial, GROUND_LIMIT, patchGroundShader } from '../src/championship/presentation/vs2/huntThree/groundBlend.mjs';

const compiled = () => ({ vertexShader: THREE.ShaderLib.lambert.vertexShader, fragmentShader: THREE.ShaderLib.lambert.fragmentShader, uniforms: {} });

test('one to five pictures are read, only where they have a share, and the mask gives the shares', () => {
  for (let count = 1; count <= GROUND_LIMIT; count++) {
    const shader = compiled(); assert.equal(patchGroundShader(shader, { uHuntMask: { value: 1 } }, count), true);
    for (let i = 0; i < GROUND_LIMIT; i++) assert.equal(shader.fragmentShader.split(`= hgLay( uHuntGround${i},`).length - 1, i < count ? 1 : 0);
    assert.equal(shader.fragmentShader.includes('hgW[ 4 ] = hgB.r;'), count === 5);
    assert.equal(shader.fragmentShader.split('] > 0.004 ) {').length - 1, count, 'a picture without a share costs no reading');
    assert.ok(/dFdx\( hgUv \)/.test(shader.fragmentShader) && !/texture2D\( uHuntGround/.test(shader.fragmentShader), 'reading inside a branch needs given slopes');
    assert.ok(shader.fragmentShader.indexOf('hgSum / max( hgAll') < shader.fragmentShader.indexOf('#include <lights_fragment_begin>'), 'the ground takes the sun and the shadows');
    assert.deepEqual(shader.uniforms.uHuntMask, { value: 1 });
  }
  const odd = { vertexShader: '', fragmentShader: '', uniforms: {} }; assert.equal(patchGroundShader(odd, { a: 1 }, 2), false); assert.deepEqual(odd.uniforms, {});
});

test('the material is matt, shares its program by the number of pictures and refuses a wrong number', () => {
  const texture = () => new THREE.Texture(), make = (n) => createHuntGroundMaterial({ THREE, textures: Array.from({ length: n }, texture), mask: texture(), map: { s: 0.82 }, toMap: new THREE.Matrix4() });
  const m = make(3), shader = compiled(); m.onBeforeCompile(shader);
  assert.equal(m.isMeshLambertMaterial, true); assert.equal(m.name, 'ground'); assert.equal(m.customProgramCacheKey(), make(3).customProgramCacheKey()); assert.notEqual(m.customProgramCacheKey(), make(2).customProgramCacheKey());
  assert.ok(shader.uniforms.uHuntGround2.value.isTexture && !shader.uniforms.uHuntGround3);
  assert.throws(() => make(0), /HUNT_GROUND_COUNT/); assert.throws(() => make(6), /HUNT_GROUND_COUNT/);
});
