import test from "node:test";
import assert from "node:assert/strict";
import {paintStarHealth,positionStarLight} from "../src/championship/presentation/starBattleLook.js";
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
