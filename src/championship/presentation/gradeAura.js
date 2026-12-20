// Grade look (Owner 2026-12-01, approved mock "Slotbound"-style): an owned S partner wears a gold
// foil sheen, a UR partner a prism (holographic rainbow) foil. Each has a bright band sweeping
// over the body, a few pixel twinkles, a thin outline in the foil colour and a light ring at the
// feet. A, B and C show nothing. The foil only ADDS light (an additive copy of the body frame), so
// the body's own pixels, tints and status looks stay underneath.
// Shared here: the colours, the GLSL foil (Pixi filter and the ranch's Three material both use
// it) and the Pixi pieces. Each renderer places its own copy and ring.

export const GRADE_AURA_RAINBOW = Object.freeze([0xff5fd2, 0xffd23f, 0x3ddc84, 0x38f0ff, 0xa259ff]);
export const GRADE_AURA = Object.freeze({
  S: Object.freeze({kind: 1, ring: 0xffd66e, colors: Object.freeze([0xffd66e]), cycleMs: 0}),
  UR: Object.freeze({kind: 2, ring: 0xff5fd2, colors: GRADE_AURA_RAINBOW, cycleMs: 3600})
});

// BOSS_TIERS_20261220: a gatekeeper beaten at 巔峰 leaves its ring on the player's own partner of that species: two
// colours, a turning row of marks and a low light. Looks only, and quieter than an awakening's halo.
export const BOSS_GLOW = Object.freeze({
  '1-6': Object.freeze({ring: 0x7ee05a, mark: 0xffe27a, marks: 5}),
  '2-6': Object.freeze({ring: 0x47c8ff, mark: 0xffe14d, marks: 6}),
  '3-6': Object.freeze({ring: 0xff7a2e, mark: 0xffd04a, marks: 5}),
  '4-6': Object.freeze({ring: 0x8fe9ff, mark: 0xffffff, marks: 4}),
  '5-6': Object.freeze({ring: 0xf2c46b, mark: 0xfff4d6, marks: 8}),
  '6-6': Object.freeze({ring: 0xa46bff, mark: 0xffc65c, marks: 6})
});

const lerp = (a, b, k) => {
  const ch = s => Math.round(((a >> s) & 255) + ((((b >> s) & 255) - ((a >> s) & 255)) * k));
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
};
/** Grade id from a grade record or id; null when it carries no look. */
export function gradeAuraId(grade) {
  const id = typeof grade === 'string' ? grade : grade?.grade;
  return id && GRADE_AURA[id] ? id : null;
}
/** The look at time `ms`: shader kind (1 S, 2 UR), shader time (s) and the ring colour. Reduced motion holds still. */
export function gradeAuraLook(grade, ms = 0, {reducedMotion = false} = {}) {
  const id = gradeAuraId(grade), glow = BOSS_GLOW[grade?.glow] ?? null;
  if (!id && !glow) return null;
  const t = reducedMotion ? 0 : Math.max(0, Number(ms) || 0);
  const crest = glow ? Object.freeze({key: grade.glow, mark: glow.mark, marks: glow.marks, turn: t / 9000 * Math.PI * 2}) : null;
  if (!id) return Object.freeze({grade: null, kind: 0, time: t / 1000, ring: glow.ring, rainbow: false, still: reducedMotion, crest});
  const rule = GRADE_AURA[id];
  let ring = rule.ring;
  if (rule.colors.length > 1 && rule.cycleMs > 0) {
    const pos = (t % rule.cycleMs) / rule.cycleMs * rule.colors.length, i = Math.floor(pos);
    ring = lerp(rule.colors[i % rule.colors.length], rule.colors[(i + 1) % rule.colors.length], pos - i);
  }
  return Object.freeze({grade: id, kind: rule.kind, time: t / 1000, ring: glow?.ring ?? ring, rainbow: rule.colors.length > 1, still: reducedMotion, crest});
}

/**
 * GLSL (ES 3.0) helpers. `gradeFoilAdd(sampler, uv, pos, texel, time, kind)` returns the light to ADD
 * (premultiplied rgb, alpha 0): `uv` the texture coordinate, `pos` 0..1 across the body frame,
 * `texel` one source pixel in uv units (for the outline and the twinkle grid).
 */
export const GRADE_FOIL_GLSL = `
vec3 gradeHsv(float h){vec3 k=clamp(abs(mod(h*6.0+vec3(0.0,4.0,2.0),6.0)-3.0)-1.0,0.0,1.0);return mix(vec3(1.0),k,0.5);}
float gradeHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
vec4 gradeFoilAdd(sampler2D tex,vec2 uv,vec2 pos,vec2 texel,float time,float kind){
  vec4 c=texture(tex,uv);
  float t=(pos.x+pos.y)*0.5;
  vec3 foil=kind>1.5?gradeHsv(fract(t*1.4-time*0.22)):mix(vec3(1.0,0.78,0.35),vec3(1.0,0.95,0.7),0.5+0.5*sin((t-time*0.22)*6.2831853));
  float sweep=fract(time*0.32)*1.6-0.3;
  float band=max(0.0,1.0-abs(t-sweep)*9.0);
  if(c.a>0.1){
    vec3 base=c.rgb/c.a;
    vec3 scr=1.0-(1.0-base)*(1.0-foil*0.75);
    vec3 target=kind>1.5?mix(base,scr,0.62):mix(base,scr,0.36);
    vec3 add=max(target-base,0.0)+vec3(band*0.45);
    vec2 cell=floor(uv/(texel*3.0));
    float tw=step(0.992,gradeHash(cell+floor(time*5.0)));
    add+=vec3(tw*0.9);
    return vec4(add*c.a,0.0);
  }
  float n=max(max(texture(tex,uv+vec2(texel.x*1.5,0.0)).a,texture(tex,uv-vec2(texel.x*1.5,0.0)).a),
              max(texture(tex,uv+vec2(0.0,texel.y*1.5)).a,texture(tex,uv-vec2(0.0,texel.y*1.5)).a));
  return n>0.5?vec4(foil*0.8,0.0):vec4(0.0);
}`;

const PIXI_FILTER_VERTEX = `in vec2 aPosition;
out vec2 vTextureCoord;
uniform vec4 uInputSize;
uniform vec4 uOutputFrame;
uniform vec4 uOutputTexture;
vec4 filterVertexPosition(void){
  vec2 position=aPosition*uOutputFrame.zw+uOutputFrame.xy;
  position.x=position.x*(2.0/uOutputTexture.x)-1.0;
  position.y=position.y*(2.0*uOutputTexture.z/uOutputTexture.y)-uOutputTexture.z;
  return vec4(position,0.0,1.0);
}
vec2 filterTextureCoord(void){return aPosition*(uOutputFrame.zw*uInputSize.zw);}
void main(void){gl_Position=filterVertexPosition();vTextureCoord=filterTextureCoord();}`;
const PIXI_FILTER_FRAGMENT = `in vec2 vTextureCoord;
out vec4 finalColor;
uniform sampler2D uTexture;
uniform vec4 uInputSize;
uniform vec4 uOutputFrame;
uniform float uGradeTime;
uniform float uGradeKind;
uniform float uGradeTexel;
${GRADE_FOIL_GLSL}
void main(void){
  vec2 pos=vTextureCoord*uInputSize.xy/uOutputFrame.zw;
  // Battle gold is applied inside the current silhouette, including its holes.
  if(uGradeKind<1.5 && texture(uTexture,vTextureCoord).a<=0.1){finalColor=vec4(0.0);return;}
  finalColor=gradeFoilAdd(uTexture,vTextureCoord,pos,uInputSize.zw*uGradeTexel,uGradeTime,uGradeKind);
}`;

/**
 * One Pixi grade look on a body sprite: an additive foil copy of the frame (WebGL only; elsewhere the
 * ring alone) and a light ring at the feet. `sync(look, sprite, feet)`; `hide()`; `destroy()`.
 * `feet` = {x, y, width} in the layer's units. `texel` = screen px of one art pixel (outline width).
 */
export function createPixiGradeAura(PIXI, layer, {label = 'grade look', renderer = null} = {}) {
  const webgl = renderer?.type != null && renderer.type === PIXI.RendererType?.WEBGL && PIXI.Filter && PIXI.GlProgram;
  let filter = null;
  if (webgl) {
    try {
      filter = new PIXI.Filter({
        resolution: 'inherit',
        glProgram: PIXI.GlProgram.from({vertex: PIXI_FILTER_VERTEX, fragment: PIXI_FILTER_FRAGMENT,
          // The two stages share uInputSize and uOutputFrame. Their GLSL precisions must match.
          preferredFragmentPrecision: 'highp', name: 'grade-foil'}),
        resources: {gradeFoil: {uGradeTime: {value: 0, type: 'f32'}, uGradeKind: {value: 1, type: 'f32'}, uGradeTexel: {value: 2, type: 'f32'}}}
      });
      filter.padding = 4;
      filter.blendMode = 'add';
    } catch { filter?.destroy(); filter = null; }
  }
  let foil = null, ring = null, destroyed = false;
  function destroy() {
    if (destroyed) return;
    destroyed = true;
    if (foil) {
      foil.filters = null;
      foil.destroy(); // The current body frame belongs to the character bundle.
    }
    ring?.destroy({context: true});
    filter?.destroy(); // GlProgram.from shares the program across filters.
  }
  try {
    if (filter) {
      foil = new PIXI.Sprite();
      foil.filters = [filter]; foil.eventMode = 'none'; foil.label = `${label} foil`; foil.visible = false;
      layer.addChild(foil);
    }
    ring = new PIXI.Graphics();
    ring.eventMode = 'none'; ring.label = `${label} ring`; ring.visible = false;
    layer.addChild(ring);
  } catch (error) {
    destroy();
    throw error;
  }
  return {
    foil, ring,
    sync(look, sprite, feet, {zIndex = sprite?.zIndex ?? 0, alpha = 1, texel = 2} = {}) {
      if (!look || !sprite || sprite.visible === false || !feet) { this.hide(); return; }
      if (foil) foil.visible = look.kind > 0;
      if (foil?.visible) { foil.texture = sprite.texture; foil.anchor.copyFrom(sprite.anchor);
        foil.scale.copyFrom(sprite.scale); foil.position.copyFrom(sprite.position); foil.rotation = sprite.rotation;
        foil.zIndex = zIndex + 0.006; foil.alpha = alpha;
        const u = filter.resources.gradeFoil.uniforms;
        u.uGradeTime = look.time; u.uGradeKind = look.kind; u.uGradeTexel = Math.max(1, texel);
      }
      const w = Math.max(8, feet.width), h = w * 0.26;
      ring.clear()
        .ellipse(feet.x, feet.y, w * 0.62, h * 0.62 + 2).stroke({width: 4, color: look.ring, alpha: 0.18 * alpha})
        .ellipse(feet.x, feet.y, w * 0.55, h * 0.55).stroke({width: 2, color: look.ring, alpha: 0.85 * alpha});
      if (look.crest) {
        ring.ellipse(feet.x, feet.y, w * 0.72, h * 0.72).stroke({width: 2, color: look.crest.mark, alpha: 0.5 * alpha});
        for (let i = 0; i < look.crest.marks; i += 1) {
          const a = look.crest.turn + i / look.crest.marks * Math.PI * 2, x = feet.x + Math.cos(a) * w * 0.72, y = feet.y + Math.sin(a) * h * 0.72;
          ring.poly([x - 5, y, x, y - 4, x + 5, y, x, y + 4]).fill({color: look.crest.mark, alpha: 0.9 * alpha});
        }
      }
      ring.zIndex = zIndex - 0.02; ring.visible = true;
    },
    hide() { if (foil) foil.visible = false; ring.visible = false; },
    destroy
  };
}
