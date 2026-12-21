import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { STORY_STAGES } from "../src/championship/data/storyStages.js";
import { STORY_VN_STILLS } from "../src/championship/data/storyVnProps.js";
import { STORY_VN_CHAPTERS as chapters, storyVnBeats } from "../src/championship/data/storyVnCampaign.js";

const scene = id => chapters[id].beats;
const cues = {
  knot: [STORY_STAGES["3-6"].boss.defeat, "NM_ST3_6_DEFEAT_15"],
  candy: [STORY_STAGES["4-6"].boss.defeat, "NM_ST4_6_DEFEAT_20"],
  crown: [STORY_STAGES["5-5"].after, "MV_ST5_5_AFTER_14"],
  cover: [scene("vn1-c1"), "MV_CH02_25"],
  stranger: [scene("vn2-c6"), "NM_CH13_48"],
  writing: [scene("vn2-c5"), "NM_CH12_42"],
  lights: [STORY_STAGES["6-6"].boss.defeat, "NM_ST6_6_DEFEAT_19"],
  signed: [scene("vn3-c6"), "NM_CH19_75"],
  ming: [scene("vn3-c6"), "NM_CH19_97"]
};
for (const [id,[beats,key]] of Object.entries(cues)) {
  test("illustration cue and one loaded orientation: " + id, () => {
    const index = beats.findIndex(b => b.type === "still" && b.id === id);
    assert.ok(index >= 0);
    const next = beats.slice(index+1).find(b => ["mime","line"].includes(b.type));
    assert.equal(next.cue ?? next.key, key);
    if (id === "stranger") assert.equal(beats[index-1].key, "NM_CH13_45");
    for (const orientation of ["portrait","wide"]) {
      const shot = STORY_VN_STILLS[id][orientation];
      assert.ok(shot?.base.endsWith("/" + id + "-" + orientation + ".webp"));
      let bytes = 0;
      for (const file of [shot.base, ...shot.layers.map(l => l.file)]) {
        const buffer = readFileSync(file);
        assert.equal(buffer.toString("ascii",12,16), "VP8L");
        const dims = buffer.readUInt32LE(21);
        bytes += ((dims & 16383)+1) * (((dims >>> 14) & 16383)+1) * 4;
      }
      assert.ok(bytes < 20 * 1024 ** 2, "decoded RGBA budget " + bytes);
      if (id !== "ming") assert.ok(!shot.layers.some(l => l.file.includes("moon")));
    }
  });
}
test("six lamps follow their lines in order, not a second replay", () => {
  const beats = [...storyVnBeats(cues.lights[0])];
  assert.deepEqual(beats.flatMap((b,i) => b.id === "lamp" && b.do === "show" ?
    [[b.to,beats.slice(i+1).find(c=>c.type === "line").key]] : []),
    ["entrance","roots","steps","foot","shield","far"].map((id,i)=>[id,"NM_ST6_6_DEFEAT_"+[19,25,29,32,37,42][i]]));
});
