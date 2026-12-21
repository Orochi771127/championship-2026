// Staging vocabulary. No imports from the campaign: its data validator can also use this module.
import { PROP_MARKS, STORY_VN_PROPS, STORY_VN_STILLS } from "./storyVnProps.js";

export const STAGE_BODY = Object.freeze(["nod", "lean", "back", "shake", "droop", "bounce", "turn"]);
export const PROP_ACTIONS = Object.freeze(["show", "hold", "slide", "drop", "give", "hand", "take", "hide", "roll", "toss"]);
const poses = {
  partner: ["sign"], registrar: ["form"], hush: ["palm", "copy"], aichan: ["route"], envoy: ["stop"],
  mechanic: ["rope"], sea: ["tail"], rival: ["span", "bandage", "scissors"], caretaker: ["curtain"],
  lava: ["sleeve"], abyss: ["sort"], subaru: ["fold", "wipe", "bow"], axle: ["clamp"], victor: ["sell", "cuff"],
  host: ["stage", "bare"], hawk: ["feather"], saku: ["chin", "stool", "palm"], rivalMon: ["fist"],
  neighborB: ["bread"], neighborA: ["bite"], resident: ["knot"], starKid: ["cone"],
  lord: ["record", "reach", "stop"], subaruMon: ["shield"]
};
export const STAGE_BEAT_TYPES = Object.freeze(["mime", "cam", "strike", "cutin", "still", "weather", "light",
  "nameEat", "nameBack", "knock", "write", "crowd", "music", "together", "prop"]);
export const STAGE_ACTIONS = Object.freeze(["idle", "walk", "run", "cheer", "attack", "special", "hit", "guard",
  "down", "getup", "sleep", "eat", "jump", "shake", "turn", "nod", "reach", "hide"]);
export const STAGE_MUSIC = Object.freeze({
  calm: "a_quiet_evening_training", walk: "plains", funny: "lucky_draw_counter", tense: "perimeter_breach",
  boss: "magma_breach", sad: "moon", hope: "hexagon_cradles", off: null
});
export const STAGE_WEATHER = Object.freeze(["leaves", "petals", "rain", "storm", "embers", "snow", "sand", "spiral", "none"]);
const light = ["day", "dusk", "night", "off", "stage", "dawn"];
const text = value => typeof value === "string" && value.trim().length > 0;
const integer = (v, lo, hi) => Number.isSafeInteger(v) && v >= lo && v <= hi;
export const nameFadeLevel = v => Number.isFinite(v) ? Math.max(0, Math.min(5, Math.trunc(v))) : 0;

/** Check the extended vocabulary alongside the campaign's own label, spot and branch checks.
 * Pass multiple chapters' beats together to apply the shared picture budget across the script. */
export function validateStageBeats(beats, { cast, speakers, moods } = {}) {
  const problems = [], stills = new Set();
  function visit(list, prefix) {
    if (!Array.isArray(list)) { problems.push(prefix + ": expected beats"); return; }
    list.forEach((b, i) => {
      const at = prefix + "#" + i;
      const check = (ok, field) => { if (!ok) problems.push(at + ": " + field); };
      if (!text(b?.type)) { check(false, "type"); return; }
      const actor = k => check(text(b[k]) && (!cast || Object.hasOwn(cast, b[k])), k);
      const oneOf = (k, values) => check(values.includes(b[k]), k);
      const mood = () => check(text(b.mood) && (!moods || moods.includes(b.mood)), "mood");
      if (["cam", "light", "still"].includes(b.type) && b.ms !== undefined) check(integer(b.ms, 0, 60000), "ms");
      for (const k of ["beat", "pose", "body", "show"]) if (k in b) check(b.type === "line", k);
      switch (b.type) {
        case "together": {
          const children = b.beats;
          if (!Array.isArray(children)) { check(false, "beats"); break; }
          check(integer(children.length, 2, 4), "group length");
          for (const [index, c] of children.entries()) {
            check(["act", "move", "prop", "line"].includes(c?.type) && !c?.label, "child");
            if (c?.type === "line") check(index === children.length - 1 && c.beat == null, "reader");
          }
          visit(children, at + ".beats");
          break;
        }
        case "prop":
          check(Object.hasOwn(STORY_VN_PROPS, b.id), "id"); oneOf("do", PROP_ACTIONS);
          for (const key of ["from", "to", "by"]) {
            const place = b[key];
            check(text(place) && (Object.hasOwn(PROP_MARKS, place) || !cast || Object.hasOwn(cast, place)), key);
          }
          check(integer(b.ms, 1, 60000), "ms");
          break;
        case "move":
          actor("who"); check(Number.isFinite(b.x) && b.x >= 0 && b.x <= 1, "x");
          if (b.face != null) oneOf("face", ["left", "right"]);
          break;
        case "cam": oneOf("to", ["wide", "close", "two", "low", "over", "push", "shake"]); if (b.who !== undefined) actor("who"); break;
        case "act":
          actor("who"); oneOf("action", STAGE_ACTIONS);
          if (b.face != null) oneOf("face", ["left", "right"]);
          break;
        case "strike":
          actor("by"); actor("on"); check(b.by !== b.on, "self strike");
          oneOf("move", ["slash", "beam", "slam", "burst"]); check(integer(b.strength, 1, 3), "strength");
          break;
        case "cutin":
          actor("who"); mood(); if (b.text !== undefined) check(text(b.text), "text"); break;
        case "mime": check(/^MV_\w+$/.test(b.cue), "cue"); break;
        case "still": check(Object.hasOwn(STORY_VN_STILLS, b.id), "id"); stills.add(b.id); break;
        case "weather":
          oneOf("kind", STAGE_WEATHER);
          if (b.kind !== "none" || b.level !== undefined) check(integer(b.level, 1, 3), "level");
          break;
        case "light": oneOf("to", light); break;
        case "nameEat": actor("who"); if (b.letters !== undefined) check(integer(b.letters, 1, 256), "letters"); break;
        case "nameBack": actor("who"); check(text(b.textKey), "textKey"); break;
        case "write":
          oneOf("id", ["rice"]); check(text(b.promptKey), "promptKey"); break;
        case "knock":
          oneOf("from", ["partner", "player"]); if (b.prompt !== undefined) check(text(b.prompt), "prompt"); break;
        case "crowd": oneOf("mood", ["cheer", "flat", "gone", "lights"]); break;
        case "music": check(Object.hasOwn(STAGE_MUSIC, b.cue), "cue"); break;
        case "line":
          check(text(b.speaker) && (!speakers || Object.hasOwn(speakers, b.speaker)), "speaker");
          check(text(b.key) || text(b.text), "text");
          if (b.mood != null) mood();
          if (b.show !== undefined) check(b.show === true && b.speaker === "narrator", "show");
          if (b.pose !== undefined) check(Object.hasOwn(poses, b.speaker) && poses[b.speaker].includes(b.pose), "pose");
          if (b.body !== undefined) check(b.speaker !== "narrator" && STAGE_BODY.includes(b.body), "body");
          if (b.voice !== undefined) oneOf("voice", ["small", "shout", "far", "phone"]);
          if (b.beat !== undefined) check(integer(b.beat, 0, 60000), "beat");
          break;
        case "bg": case "enter": case "exit": case "bubble": case "choice": case "fx":
        case "file": case "form": case "tag": case "tap": case "objectives": case "battle":
        case "jump": case "end": case "board": break;
        case "wait": check(integer(b.ms, 0, 60000), "ms"); break;
        default: check(false, "type " + b.type); break;
        case "explore": for (const spot of b.spots ?? []) visit(spot.beats ?? [], at + "." + spot.id); break;
      }
    });
  }
  visit(beats, "stage");
  if (stills.size > 13) problems.push("stage: more than thirteen stills");
  return problems;
}
