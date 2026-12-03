import test from "node:test";
import assert from "node:assert/strict";
import {createStarBacklights,paintStarHealth,positionStarLight} from "../src/championship/presentation/starBattleLook.js";
test("rainbow HP stays in live HP, leaving the low-health warning and trail readable",()=>{
  const draw=(time,still,low)=>{
    const ops=[];
    const graphic={rect(x,y,w,h){return {fill(style){ops.push({x,y,w,h,...style});}}}};
    paintStarHealth(graphic,1,1,40,8,4,time,still,low);
    return ops;
  };
  const low=draw(0,true,true);
  assert.ok(low.every(r=>r.x>=1 && r.x+r.w<=9 && r.h===1));
  assert.deepEqual(draw(11,true,true),low);
  assert.notDeepEqual(draw(1,false,false),draw(2,false,false));
});
test("five-star backlight remains visible behind UR at reduced strength and without a second sweep",()=>{
  const light={position:{set(){}}};
  const alpha=(ur,age,still)=>{positionStarLight(light,0,0,30,40,ur,age,still);return light.alpha;};
  assert.ok(alpha(true,0,false)>0 && alpha(true,0,false)<alpha(false,0,false));
  assert.equal(alpha(true,0,false),alpha(true,.5,false));
  assert.equal(alpha(false,0,true),alpha(false,.5,true));
  assert.ok(alpha(false,.5,false)>alpha(false,1,false));
});

test("a scene shares one lazy five-star texture across waves and releases its source on final teardown", t => {
  const previousDocument = globalThis.document;
  const ctx = { createRadialGradient: () => ({ addColorStop() {} }), fillRect() {} };
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) };
  t.after(() => { if (previousDocument === undefined) delete globalThis.document; else globalThis.document = previousDocument; });
  const textures = [];
  const PIXI = {
    Texture: { from(canvas, skipCache) {
      assert.deepEqual([canvas.width, canvas.height, skipCache], [96, 96, true]);
      const texture = { releases: [], destroy(source) { this.releases.push(source); } };
      textures.push(texture);
      return texture;
    } },
    Sprite: class { constructor(texture) { this.texture = texture; this.anchor = { set() {} }; } }
  };
  const first = createStarBacklights(PIXI), other = createStarBacklights(PIXI);
  const parent = { addChildAt() {} };
  const unused = createStarBacklights(PIXI);
  unused.dispose(); unused.dispose();
  assert.throws(() => unused.add(parent, 0), /disposed/);
  assert.equal(textures.length, 0);
  const a = first.add(parent, 0), b = first.add(parent, 1);
  assert.equal(a.texture, b.texture);
  assert.equal(first.add(parent, 0).texture, a.texture);
  const independent = other.add(parent, 0);
  assert.notEqual(independent.texture, a.texture);
  first.dispose(); first.dispose();
  assert.throws(() => first.add(parent, 0), /disposed/);
  assert.equal(textures.length, 2);
  assert.deepEqual(a.texture.releases, [true]);
  assert.deepEqual(independent.texture.releases, []);
  other.dispose();
  assert.deepEqual(independent.texture.releases, [true]);
});
