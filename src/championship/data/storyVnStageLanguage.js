// Staging vocabulary. No imports from the campaign: its data validator can also use this module.
export const STAGE_BEAT_TYPES = Object.freeze(["cam", "strike", "cutin", "still", "weather", "light",
  "nameEat", "nameBack", "knock", "crowd", "music"]);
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
 * Pass multiple chapters' beats together to apply the ten-picture budget across the script. */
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
      switch (b.type) {
        case "cam": oneOf("to", ["wide", "close", "two", "low", "over"]); if (b.who !== undefined) actor("who"); break;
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
        case "still": check(text(b.id), "id"); stills.add(b.id); break;
        case "weather":
          oneOf("kind", STAGE_WEATHER);
          if (b.kind !== "none" || b.level !== undefined) check(integer(b.level, 1, 3), "level");
          break;
        case "light": oneOf("to", light); break;
        case "nameEat": actor("who"); if (b.letters !== undefined) check(integer(b.letters, 1, 256), "letters"); break;
        case "nameBack": actor("who"); check(text(b.textKey), "textKey"); break;
        case "knock":
          oneOf("from", ["partner", "player"]); if (b.prompt !== undefined) check(text(b.prompt), "prompt"); break;
        case "crowd": oneOf("mood", ["cheer", "flat", "gone", "lights"]); break;
        case "music": check(Object.hasOwn(STAGE_MUSIC, b.cue), "cue"); break;
        case "line":
          check(text(b.speaker) && (!speakers || Object.hasOwn(speakers, b.speaker)), "speaker");
          check(text(b.key) || text(b.text), "text");
          if (b.mood != null) mood();
          if (b.voice !== undefined) oneOf("voice", ["small", "shout", "far", "phone"]);
          if (b.beat !== undefined) check(integer(b.beat, 0, 60000), "beat");
          break;
        case "explore": for (const spot of b.spots ?? []) visit(spot.beats ?? [], at + "." + spot.id); break;
      }
    });
  }
  visit(beats, "stage");
  if (stills.size > 10) problems.push("stage: more than ten stills");
  return problems;
}
