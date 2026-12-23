// HD-2D finish for the 3D hunt maps (Owner 2026-10-27): the "Octopath" diorama
// look. A warm key light with a cool fill, glowing lava, and one post pass with
// a tilt-shift focus band, soft bloom, a far haze, gentle saturation and a
// vignette. It draws through the existing shared renderer: no context, canvas,
// loop or extra Pixi state. The projection stays the locked 52/45 degrees.
// Every hunt map has a look; pre-baked maps (hm01, hm08) take the post pass
// only. Saver quality keeps the lighting but skips post.

const NIGHT = (fieldId) => String(fieldId).endsWith('_02');

// Colours are sRGB hex; intensities are Three units.
const DAY = Object.freeze({ key: [0xffdcb0, 1.9], fill: [0x86a2ff, 0.45], sky: 0xc4d8ff, ground: 0x5d5a44, hemi: 0.8,
  emissive: 1.2, haze: 0xfff0d8, hazeAmount: 0.06, bloom: 0.3, threshold: 1, saturation: 1.1, vignette: 0.28, exposure: 1.05,
  focus: [0.2, 0.74], blur: 0.8 });
const NIGHT_BASE = Object.freeze({ key: [0xa8c0ff, 0.8], fill: [0xffb070, 0.3], sky: 0x5a6fb0, ground: 0x2c2a3a, hemi: 0.55,
  emissive: 1.6, haze: 0x34437e, hazeAmount: 0.08, bloom: 0.5, threshold: 0.85, saturation: 1.06, vignette: 0.38, exposure: 1.1,
  focus: [0.2, 0.74], blur: 0.8 });
// `from`: where the sun stands, seen from the ground (right, up, towards the player); the older maps keep SUN_FROM.
export const SUN_FROM = Object.freeze([-30, 65, 40]), SUN_DISTANCE = Math.hypot(...SUN_FROM);
/** A low sun behind the left shoulder of the map: long shades to the lower right, the fronts of rocks in shade (maps with their own modelled land). */
const LOW_SUN = Object.freeze([-34, 26, -14]);
const look = (day = {}, night = {}) => Object.freeze({
  day: Object.freeze({ ...DAY, ...day }), night: Object.freeze({ ...NIGHT_BASE, ...night })
});

// The remade maps are drawn finely up to the edge of the picture: a narrow, light blur keeps the depth and hides nothing.
const FINE = Object.freeze({ focus: [0.1, 0.88], blur: 0.6 });

/** A map with new models has a new sun, but its partners are drawn as before: their light (actorLight.mjs) is read from the row the map had until then. */
const PARTNER_LIGHT = Object.freeze({
  hm03: look({ ground: 0x3d5a2c, haze: 0xd8f0c8 }),
  hm16: look({ key: [0xffd8a0, 2], ground: 0x7a5a38, haze: 0xffd8a0 }),
  hm01: look({ haze: 0xe8f6d0, saturation: 0.96 }),
  hm05: look({ ground: 0x3a4a30, haze: 0xc0d8c8, hazeAmount: 0.1, saturation: 0.9 }, { haze: 0x2c4a50 }),
  hm09: look({ key: [0xffe8c8, 1.8], ground: 0x3a3430, haze: 0xc0a888 }),
  hm02: look({ ground: 0x6a5a34, haze: 0xffe2a8, saturation: 0.88 }),
  hm10: look({ ground: 0x4a4a48, haze: 0xd8e0e8 }),
  hm06: look({ sky: 0xc0e4ff, ground: 0x6a6a50, haze: 0xe0f4ff }),
  hm11: look({ ground: 0x3a4030, haze: 0x9fb8a0, hazeAmount: 0.08, clearColor: 0x16211b }, { clearColor: 0x101814 }),
  hm15: Object.freeze({
    day: Object.freeze({ key: [0xffd6a6, 1.95], fill: [0x7f9cff, 0.5], sky: 0xbcd0ff, ground: 0x5b3a28, hemi: 0.75,
      emissive: 1.25, haze: 0xffb27a, hazeAmount: 0.07, bloom: 0.4, threshold: 0.95, saturation: 1.12, vignette: 0.3, exposure: 1.06 }),
    night: Object.freeze({ key: [0xa8c0ff, 0.85], fill: [0xff8a4a, 0.4], sky: 0x5a6fb0, ground: 0x40281c, hemi: 0.5,
      emissive: 1.45, haze: 0x3a4a8a, hazeAmount: 0.08, bloom: 0.55, threshold: 0.85, saturation: 1.1, vignette: 0.38, exposure: 1.08 })
  }),
  hm08: look({ haze: 0xffc890 }),
  hm13: look({ key: [0xfff0e0, 1.7], fill: [0x8fb8ff, 0.6], sky: 0xd8ecff, ground: 0x8090a8, haze: 0xe8f4ff, hazeAmount: 0.08, saturation: 1.04 },
    { sky: 0x6a80c0, ground: 0x404a68 }),
  hm17: look({ ground: 0x7a6a40, haze: 0xfff0c8 }),
  hm18: look({ ground: 0x6a5840, haze: 0xf0dcb8 }),
  hm14: look({ ground: 0x6a5038, haze: 0xffd8a8 }),
  hm04: look({ ground: 0x2f4a24, fill: [0x70c0a0, 0.45], haze: 0xc8f0d0, hazeAmount: 0.09 })
});

/** Per-map mood, day and night (fields ending _02 are night). */
export const HD2D_LOOKS = Object.freeze({
  // Lime and yellow-green grounds read better calmer than the default boost. The remade maps carry their own saturation, measured against
  // the pictures they were accepted on: the boost of 1.1 pushed the blue of a grass or sand to nothing, and its light and shade with it.
  hm01: look({ from: [-34, 30, -13], key: [0xfff2d2, 3.6], fill: [0x86a2ff, 0], sky: 0xe4efff, ground: 0x8fae5a, hemi: 1.25, haze: 0xfff4e0, hazeAmount: 0.02, vignette: 0.16, saturation: 0.96, ...FINE },
    { from: [-34, 30, -13], key: [0xa8c0ff, 1.5], hemi: 0.75, saturation: 0.96, ...FINE }),
  hm02: look({ from: LOW_SUN, key: [0xffe0b8, 4.1], fill: [0x86a2ff, 0], sky: 0xe4ebf6, ground: 0xb9a548, hemi: 1.35, haze: 0xfff4e0, hazeAmount: 0.02, vignette: 0.16, saturation: 0.97, ...FINE },
    { from: LOW_SUN, key: [0xa8c0ff, 1.5], hemi: 0.75, saturation: 0.97, ...FINE }),
  hm03: look({ from: LOW_SUN, key: [0xfff0d4, 3.7], fill: [0x86a2ff, 0], sky: 0xdcebff, ground: 0x6a8a48, hemi: 0.95, haze: 0xe6f8d0, hazeAmount: 0.03, saturation: 1.02, ...FINE }, { saturation: 1.02, ...FINE }),
  hm04: look({ from: [-32, 31, -14], key: [0xfff0cf, 4.45], fill: [0x9cc0ff, 0], sky: 0xdcecff, ground: 0xffe2b4, hemi: 0.9, haze: 0xfff4e0, hazeAmount: 0.02, vignette: 0.16, ...FINE },
    { from: [-32, 31, -14], key: [0xa8c0ff, 1.5], hemi: 0.75, ...FINE }),
  hm05: look({ from: [-34, 30, -12], key: [0xfff0cf, 3.2], fill: [0x86a2ff, 0], sky: 0xdfeaff, ground: 0xa5a05a, hemi: 1.2, haze: 0xfff4e0, hazeAmount: 0.02, vignette: 0.16, saturation: 0.9, ...FINE },
    { from: [-34, 30, -12], key: [0xa8c0ff, 1.5], hemi: 0.75, saturation: 0.9, ...FINE }),
  hm06: look({ from: LOW_SUN, key: [0xfff3dc, 4.9], fill: [0x86a2ff, 0], sky: 0xe6f2ff, ground: 0xc9c2a4, hemi: 1.5, haze: 0xfff4e0, hazeAmount: 0.02, vignette: 0.16, ...FINE },
    { from: LOW_SUN, key: [0xa8c0ff, 1.5], hemi: 0.75, ...FINE }),
  hm08: look({ from: [-34, 27, -14], key: [0xffe6c0, 4.1], fill: [0x86a2ff, 0], sky: 0xe2ecff, ground: 0xe2ac62, hemi: 1.6, haze: 0xfff4e0, hazeAmount: 0.02, vignette: 0.16, saturation: 1, ...FINE },
    { from: [-34, 27, -14], key: [0xa8c0ff, 1.5], hemi: 0.75, saturation: 1, ...FINE }),
  hm09: look({ from: [-34, 30, -14], key: [0xf2f4ee, 1.9], fill: [0x86a2ff, 0], sky: 0xe6f0f2, ground: 0x8a969c, hemi: 1.95, haze: 0x7fa6b4, hazeAmount: 0.02, vignette: 0.16, saturation: 0.98, ...FINE },
    { from: [-34, 30, -14], key: [0xa8c0ff, 1.5], hemi: 0.75, saturation: 0.98, ...FINE }),
  hm10: look({ from: LOW_SUN, key: [0xffe9c4, 4.1], fill: [0x86a2ff, 0], sky: 0xdde8f8, ground: 0xa8987a, hemi: 1.25, haze: 0xfff4e0, hazeAmount: 0.02, vignette: 0.16, saturation: 1, ...FINE },
    { from: LOW_SUN, key: [0xa8c0ff, 1.5], hemi: 0.75, saturation: 1, ...FINE }),
  hm11: look({ from: [-20, 40, 9], key: [0xfff0dc, 0.45], fill: [0x86a2ff, 0], sky: 0xdde6f6, ground: 0xd8d6d2, hemi: 4.6, haze: 0xfff4e0, hazeAmount: 0.02, vignette: 0.16, saturation: 1.06, ...FINE },
    { from: [-20, 40, 9], key: [0xa8c0ff, 1.5], hemi: 0.75, saturation: 1.06, ...FINE }),
  hm13: look({ from: LOW_SUN, key: [0xffeeda, 3.1], fill: [0x86a2ff, 0], sky: 0xcfdffc, ground: 0xb4c3da, hemi: 2.45, haze: 0xfff4e0, hazeAmount: 0.02, vignette: 0.16, saturation: 1.04, ...FINE },
    { from: LOW_SUN, key: [0xa8c0ff, 1.5], hemi: 0.75, saturation: 1.04, ...FINE }),
  hm14: look({ from: [-34, 28, -14], key: [0xfff0d2, 3.7], fill: [0x86a2ff, 0], sky: 0xe6ecff, ground: 0xc4b49c, hemi: 1.5, haze: 0xfff4e0, hazeAmount: 0.02, vignette: 0.16, saturation: 1.02, ...FINE },
    { from: [-34, 28, -14], key: [0xa8c0ff, 1.5], hemi: 0.75, saturation: 1.02, ...FINE }),
  hm15: look({ from: LOW_SUN, key: [0xfff0dc, 4.2], fill: [0xff8a4a, 0], sky: 0xe2e2e6, ground: 0x7d6a60, hemi: 1.5, haze: 0xfff4e0, hazeAmount: 0.02, vignette: 0.16, saturation: 1.02, ...FINE },
    { from: LOW_SUN, key: [0xa8c0ff, 1.5], hemi: 0.75, saturation: 1.02, ...FINE }),
  // Bright yellow sand: no orange veil by day, long clear shades.
  hm16: look({ from: LOW_SUN, key: [0xffe4b8, 3.95], fill: [0xffe2c0, 0.85], sky: 0xdce8ff, ground: 0xc89a58, hemi: 0.85, haze: 0xfff4e0, hazeAmount: 0.02, vignette: 0.16, saturation: 1.04, ...FINE },
    { from: LOW_SUN, key: [0xa8c0ff, 1.5], fill: [0xb8a0c0, 0.45], hemi: 0.75, saturation: 1.04, ...FINE }),
  hm17: look({ from: LOW_SUN, key: [0xffeec8, 4.15], fill: [0x86a2ff, 0], sky: 0xdcebff, ground: 0xd8b070, hemi: 1.25, haze: 0xfff4e0, hazeAmount: 0.02, vignette: 0.16, saturation: 1, ...FINE },
    { from: LOW_SUN, key: [0xa8c0ff, 1.5], hemi: 0.75, saturation: 1, ...FINE }),
  hm18: look({ from: LOW_SUN, key: [0xffe8c0, 4.1], fill: [0x86a2ff, 0], sky: 0xfff0d8, ground: 0xd8a860, hemi: 1.45, haze: 0xfff4e0, hazeAmount: 0.02, vignette: 0.16, saturation: 1, ...FINE },
    { from: LOW_SUN, key: [0xa8c0ff, 1.5], hemi: 0.75, saturation: 1, ...FINE })
});

// Material fixes by name, applied with the look. HM13's open water carries dark
// tile blocks in its (Draco) vertex colours; one smooth deep-ice tint replaces them.
const MATERIAL_TUNING = Object.freeze({
  hm13: Object.freeze({ 'HM13 blue open water': Object.freeze({ vertexColors: false, color: 0x6fb2d4 }) })
});

export function hd2dLook(mapKey, fieldId) {
  const entry = HD2D_LOOKS[mapKey];
  if (!entry) return null;
  const time = NIGHT(fieldId) ? 'night' : 'day';
  return Object.freeze({ ...entry[time], partners: PARTNER_LIGHT[mapKey]?.[time] ?? null, materials: MATERIAL_TUNING[mapKey] ?? null });
}

/** Retune the authored lights and lift emissive materials (lava) above white for bloom. */
export function applyHd2dLighting({ THREE, scene, root, ambient, sun, look }) {
  ambient.color.set(look.sky); ambient.groundColor.set(look.ground); ambient.intensity = look.hemi;
  sun.color.set(look.key[0]); sun.intensity = look.key[1];
  // The fill comes from the opposite side, low and unshadowed: from behind for a sun in front, from the front for a sun behind the rocks.
  const fill = new THREE.DirectionalLight(look.fill[0], look.fill[1]);
  const centre = sun.target.position;
  fill.position.set(centre.x + 30, 38, centre.z + (look.from?.[2] < 0 ? 40 : -40));
  // Its own aim: the sun's target travels with the view (shadowWindow.mjs) and would turn the fill with it.
  fill.target = new THREE.Object3D(); fill.target.position.copy(centre);
  scene.add(fill, fill.target);
  root?.traverse((mesh) => {
    for (const material of [].concat(mesh.material ?? [])) {
      if (material?.emissiveMap || (material?.emissive && material.emissive.getHex() !== 0)) material.emissiveIntensity = look.emissive;
      const tune = look.materials?.[material?.name];
      if (tune) { material.vertexColors = tune.vertexColors ?? material.vertexColors; material.color?.set(tune.color ?? 0xffffff); material.needsUpdate = true; }
    }
  });
  return fill;
}

/** Where the sun of a map stands, as long a way off for every map. */
export function huntSunFrom(mapKey, fieldId) {
  const from = hd2dLook(mapKey, fieldId)?.from ?? SUN_FROM, far = SUN_DISTANCE / Math.hypot(...from);
  return from === SUN_FROM ? SUN_FROM : from.map(v => v * far);
}

const VERTEX = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
const DOWNSAMPLE = `uniform sampler2D tInput;uniform vec2 texel;varying vec2 vUv;
void main(){vec2 o=texel*.5;gl_FragColor=.25*(texture2D(tInput,vUv+vec2(-o.x,-o.y))+texture2D(tInput,vUv+vec2(o.x,-o.y))
+texture2D(tInput,vUv+vec2(-o.x,o.y))+texture2D(tInput,vUv+vec2(o.x,o.y)));}`;
// Nine-tap Gaussian through five linear fetches.
const BLUR = `uniform sampler2D tInput;uniform vec2 step;varying vec2 vUv;
void main(){vec4 c=texture2D(tInput,vUv)*.2270270270;
c+=(texture2D(tInput,vUv+step*1.3846153846)+texture2D(tInput,vUv-step*1.3846153846))*.3162162162;
c+=(texture2D(tInput,vUv+step*3.2307692308)+texture2D(tInput,vUv-step*3.2307692308))*.0702702703;gl_FragColor=c;}`;
const COMPOSITE = `uniform sampler2D tScene;uniform sampler2D tBlur;uniform vec2 focus;uniform float focusBlur;uniform float bloom;uniform float threshold;
uniform vec3 hazeColor;uniform float haze;uniform float saturation;uniform float vignette;uniform float exposure;uniform vec3 tint;uniform float flash;varying vec2 vUv;
// Per-channel shoulder: colours below .8 pass untouched (sprites keep their
// pixels), highlights roll off without washing lava out to white.
vec3 shoulder(vec3 c){vec3 k=vec3(.8);return mix(c,k+.2*(1.-exp(-(c-k)/.2)),step(k,c));}
void main(){vec3 sharp=texture2D(tScene,vUv).rgb;vec3 soft=texture2D(tBlur,vUv).rgb;
float edge=max(1.-smoothstep(focus.x-.2,focus.x,vUv.y),smoothstep(focus.y,focus.y+.2,vUv.y));
vec3 c=mix(sharp,soft,edge*focusBlur);
c+=max(soft-vec3(threshold),vec3(0.))*bloom;
c=mix(c,hazeColor,haze*smoothstep(.62,1.,vUv.y));
float l=dot(c,vec3(.2126,.7152,.0722));c=max(vec3(0.),mix(vec3(l),c,saturation));
// The hour and the weather (huntWeatherLook.mjs); a stroke of lightning lifts everything for a moment.
c=c*tint*(1.+.55*flash)+vec3(.10,.13,.20)*flash;
vec2 d=vUv-.5;c*=1.-vignette*dot(d,d)*1.8;
gl_FragColor=vec4(shoulder(c*exposure),1.);
#include <colorspace_fragment>
}`;

/**
 * The post pass. render() replaces the plain draw: the scene goes into an HDR
 * target (clipped like the plain draw), a quarter-size blur feeds the focus band
 * and bloom, and the composite lands on the shared canvas.
 */
export function createHd2dPost({ THREE, renderer, look, doc = globalThis.document }) {
  const half = renderer.extensions?.has?.('EXT_color_buffer_float') || renderer.extensions?.has?.('EXT_color_buffer_half_float');
  const type = half ? THREE.HalfFloatType : THREE.UnsignedByteType;
  const sceneTarget = new THREE.WebGLRenderTarget(1, 1, { type, depthBuffer: true, samples: 0 });
  const blurA = new THREE.WebGLRenderTarget(1, 1, { type, depthBuffer: false });
  const blurB = new THREE.WebGLRenderTarget(1, 1, { type, depthBuffer: false });
  for (const target of [sceneTarget, blurA, blurB]) { target.texture.minFilter = THREE.LinearFilter; target.texture.magFilter = THREE.LinearFilter; target.texture.generateMipmaps = false; }
  const material = (fragmentShader, uniforms) => new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false });
  const downsample = material(DOWNSAMPLE, { tInput: { value: null }, texel: { value: new THREE.Vector2() } });
  const blur = material(BLUR, { tInput: { value: null }, step: { value: new THREE.Vector2() } });
  const composite = material(COMPOSITE, {
    tScene: { value: sceneTarget.texture }, tBlur: { value: blurA.texture }, focus: { value: new THREE.Vector2(...(look.focus ?? DAY.focus)) }, focusBlur: { value: look.blur ?? DAY.blur },
    bloom: { value: look.bloom }, threshold: { value: half ? look.threshold : Math.min(0.9, look.threshold + 0.12) },
    hazeColor: { value: new THREE.Color(look.haze) }, haze: { value: look.hazeAmount },
    saturation: { value: look.saturation }, vignette: { value: look.vignette }, exposure: { value: look.exposure },
    tint: { value: new THREE.Vector3(...(look.tint ?? [1, 1, 1])) }, flash: { value: 0 }
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), composite);
  quad.frustumCulled = false;
  const post = new THREE.Scene(); post.add(quad);
  const postCamera = new THREE.Camera();
  const size = new THREE.Vector2();
  let width = 0, height = 0, samples = -1, frames = 0;
  const pass = (mat, target) => { quad.material = mat; renderer.setRenderTarget(target); renderer.render(post, postCamera); };
  // The renderer outlives the field; leave it drawing to the canvas.
  const release = () => renderer.setRenderTarget(null);

  function resize() {
    renderer.getDrawingBufferSize(size);
    const ratio = renderer.getPixelRatio();
    // MSAA where the pixels are large; dense phone screens alias less.
    const wanted = ratio >= 2 ? 0 : Math.min(4, renderer.capabilities?.maxSamples ?? 0);
    if (size.x === width && size.y === height && wanted === samples) return;
    width = size.x; height = size.y;
    if (wanted !== samples) { samples = wanted; sceneTarget.samples = wanted; sceneTarget.dispose(); }
    sceneTarget.setSize(width, height);
    const qw = Math.max(1, Math.round(width / 4)), qh = Math.max(1, Math.round(height / 4));
    blurA.setSize(qw, qh); blurB.setSize(qw, qh);
  }

  return Object.freeze({
    enabled() { return doc?.documentElement?.dataset.quality !== 'saver'; },
    setFlash(value) { composite.uniforms.flash.value = value; },
    render(scene, camera, clip) {
      resize();
      const ratio = renderer.getPixelRatio();
      // Clear the whole target, then draw clipped exactly like the plain path.
      sceneTarget.scissorTest = false;
      renderer.setRenderTarget(sceneTarget); renderer.clear();
      sceneTarget.scissor.set(Math.floor(clip.x * ratio), Math.floor(clip.y * ratio), Math.ceil(clip.width * ratio), Math.ceil(clip.height * ratio));
      sceneTarget.scissorTest = true;
      renderer.setRenderTarget(sceneTarget);
      renderer.autoClear = false;
      try { renderer.render(scene, camera); } finally { renderer.autoClear = true; sceneTarget.scissorTest = false; }
      downsample.uniforms.tInput.value = sceneTarget.texture; downsample.uniforms.texel.value.set(1 / width, 1 / height);
      pass(downsample, blurA);
      blur.uniforms.tInput.value = blurA.texture; blur.uniforms.step.value.set(1 / blurA.width, 0); pass(blur, blurB);
      blur.uniforms.tInput.value = blurB.texture; blur.uniforms.step.value.set(0, 1 / blurA.height); pass(blur, blurA);
      renderer.setScissorTest(false);
      pass(composite, null);
      frames += 1;
    },
    release,
    getDiagnostics() { return { hdr: Boolean(half), samples, width, height, frames }; },
    dispose() {
      release();
      for (const owned of [sceneTarget, blurA, blurB, downsample, blur, composite, quad.geometry]) owned.dispose();
    }
  });
}
