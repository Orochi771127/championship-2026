// Owner 2026-11-25: hunt partners must look like they live in the map, not a sticker
// on it. Partners take the map's HD-2D light: day stays near the drawn colours,
// night dims and cools, lava warms from below, and the shader hook chains safely.
import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "three";
import { HD2D_LOOKS, hd2dLook } from "../src/championship/presentation/vs2/huntThree/hd2dLook.mjs";
import { projectionForManifest } from "../src/championship/presentation/vs2/huntThree/projection.mjs";
import { MAPS } from "../src/championship/presentation/vs2/huntThree/manifestBindings.mjs";
import { huntActorLight, createHuntActorLightUniforms, installHuntActorLight, huntRimDirection } from "../src/championship/presentation/vs2/huntThree/actorLight.mjs";
import { installFlatGroundDepthCandidate, createHuntFeet, HUNT_FOOTING } from "../src/championship/presentation/vs2/huntThree/supportDepth.mjs";

const luma = c => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];

test("every hunt map has partner light for day and night", () => {
  for (const key of Object.keys(HD2D_LOOKS)) for (const field of [`field_${key}_01`, `field_${key}_02`]) {
    const night = field.endsWith("_02"), look = hd2dLook(key, field), light = huntActorLight(look.partners ?? look, { mapKey: key, night });
    assert.ok(light, `${field} light`);
    assert.ok(light.color.every(v => v > 0 && v <= 1.06 + 1e-9), `${field} colour in range ${light.color}`);
    if (!night) assert.ok(luma(light.color) > 0.85, `${field} day keeps the drawn colours (${luma(light.color).toFixed(2)})`);
    else assert.ok(luma(light.color) < 0.75, `${field} night dims partners (${luma(light.color).toFixed(2)})`);
  }
});

// The colours the partners were drawn in on the live site before the maps got new models (2026-12-22): [day, night].
// A new map brings a new sun; the partners stay as they are.
const LIVE = {
  hm01: [[1,0.972,0.944],[0.461,0.481,0.534]],
  hm02: [[1,0.972,0.944],[0.461,0.481,0.534]],
  hm03: [[1,0.972,0.944],[0.461,0.481,0.534]],
  hm04: [[1,0.972,0.944],[0.461,0.481,0.534]],
  hm05: [[1,0.972,0.944],[0.461,0.481,0.534]],
  hm06: [[1,0.98,0.946],[0.461,0.481,0.534]],
  hm08: [[1,0.972,0.944],[0.461,0.481,0.534]],
  hm09: [[0.97,0.956,0.941],[0.461,0.481,0.534]],
  hm10: [[1,0.972,0.944],[0.461,0.481,0.534]],
  hm11: [[1,0.972,0.944],[0.461,0.481,0.534]],
  hm13: [[0.962,0.956,0.949],[0.462,0.481,0.534]],
  hm14: [[1,0.972,0.944],[0.461,0.481,0.534]],
  hm15: [[1,0.966,0.937],[0.468,0.487,0.541]],
  hm16: [[1.03,0.997,0.955],[0.461,0.481,0.534]],
  hm17: [[1,0.972,0.944],[0.461,0.481,0.534]],
  hm18: [[1,0.972,0.944],[0.461,0.481,0.534]]
};
test("new models never change how the partners are lit", () => {
  assert.deepEqual(Object.keys(HD2D_LOOKS).sort(), Object.keys(LIVE).sort());
  for (const [key, both] of Object.entries(LIVE)) both.forEach((want, i) => {
    const look = hd2dLook(key, `field_${key}_0${i + 1}`), light = huntActorLight(look.partners ?? look, { mapKey: key, night: i === 1 });
    want.forEach((v, c) => assert.ok(Math.abs(light.color[c] - v) < 0.0011, `${key} ${i ? "night" : "day"}: ${light.color} against ${want}`));
  });
});

test("night light is cooler than day; lava glows warm from below", () => {
  const at = field => { const look = hd2dLook("hm08", field); return look.partners ?? look; };
  const day = huntActorLight(at("field_hm08_01"), { mapKey: "hm08" });
  const night = huntActorLight(at("field_hm08_02"), { mapKey: "hm08", night: true });
  assert.ok(night.color[2] / night.color[0] > day.color[2] / day.color[0], "night is bluer");
  const glow = hd2dLook("hm15", "field_hm15_01"), lava = huntActorLight(glow.partners ?? glow, { mapKey: "hm15" });
  assert.ok(lava.ground[0] > lava.ground[2] * 2 && lava.groundStrength > 0.2, "lava bounce is orange and visible");
});

test("light chains after the ground-depth hook and survives its reinstall", () => {
  const light = huntActorLight(hd2dLook("hm03", "field_hm03_01"), { mapKey: "hm03" });
  const uniforms = createHuntActorLightUniforms(THREE, light);
  const material = new THREE.MeshBasicMaterial({ transparent: true });
  material.map = new THREE.Texture();
  for (let round = 0; round < 2; round++) {
    installFlatGroundDepthCandidate(material, { THREE, groundHeight: round, eyeDirection: [0, 0.8, 0.6] });
    installHuntActorLight(material, uniforms);
    const shader = { uniforms: {}, vertexShader: THREE.ShaderLib.basic.vertexShader, fragmentShader: THREE.ShaderLib.basic.fragmentShader };
    material.onBeforeCompile(shader);
    assert.ok(shader.uniforms.hmGroundHeight && shader.uniforms.hmActorLight, "both hooks installed");
    assert.equal(shader.uniforms.hmActorRimDir, uniforms.hmActorRimDir, "rim direction is shared, updated in place");
    assert.equal(shader.fragmentShader.split("hmActorLight * mix").length, 2, "light applied once");
    assert.ok(shader.fragmentShader.includes("gl_FragDepth"), "ground depth kept");
    assert.match(material.customProgramCacheKey(), new RegExp(`hunt-flat-ground-depth.*-${round}-.*hunt-actor-light-v3$`));
    assert.ok(shader.uniforms.hmActorWater === material.userData.hmWater, 'per-partner waterline uniform');
    assert.ok(shader.vertexShader.includes('hmActorAbove = (modelMatrix * vec4(transformed, 1.0)).y - hmGroundHeight'), 'height above the support');
    assert.ok(shader.fragmentShader.includes('if (hmActorWater > 0.0)'), 'wading branch');
  }
});

test("rim direction follows the sun in screen space", () => {
  const camera = new THREE.OrthographicCamera();
  camera.position.set(0, 10, 10); camera.lookAt(0, 0, 0); camera.updateMatrixWorld();
  const [x, y] = huntRimDirection(camera, [-30, 65, 40]);
  assert.ok(x < 0 && y > 0, `sun at upper left gives (${x}, ${y})`);
  assert.ok(Math.abs(Math.hypot(x, y) - 1) < 1e-9);
});

test("feet and flat marks of a remade map hang above paving and rails, at the same place on the screen; older maps stay as they were", async () => {
  const fs = await import("node:fs"), seen = { kit: 0, old: 0 };
  for (const [key, { directory, manifest: { file } }] of Object.entries(MAPS)) {
    const manifest = JSON.parse(fs.readFileSync(directory + file, "utf8")), map = projectionForManifest(manifest), feet = createHuntFeet(THREE, map, manifest);
    if (!manifest.kit) { assert.deepEqual(feet.position.toArray(), [0, 0, 0], key); seen.old++; continue; }
    seen.kit++; assert.equal(feet.position.y, HUNT_FOOTING, key);
    for (const [x, y] of [[40, 90], [1440, 1440], [2800, 610]]) {
      const at = map.ground(x, y, 0.002), lifted = new THREE.Vector3(...at).applyMatrix4(feet.matrixWorld), before = map.screen(at), after = map.screen(lifted.toArray());
      assert.ok(Math.hypot(before[0] - after[0], before[1] - after[1]) < 1e-6, `${key}: nothing moves on the screen`);
      assert.ok(lifted.y > 0.195 && lifted.y < 0.25, `${key}: over stones, decks and hummocks, below any wall`);
    }
  }
  assert.ok(seen.kit >= 7, "the remade maps are really looked at");
});
