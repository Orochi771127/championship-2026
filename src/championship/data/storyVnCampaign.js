// Six zones, 19 chapters. Chapter one retains its own seen flag and reward key.
// Progress rides the Cyber Gachapon once-only reward ledger: a chapter is
// cleared once its key `story:vn1:cN` was claimed, so the canonical save carries
// it without a new field.
//
// Beat schema (presentation/story/storyVnDirector.js reads exactly these):
//   bg        {id, cut?:'fade'|'cut'|'glitch', titleKey?, keep?}   scene plate; clears actors unless keep
//   enter     {who, x, from?:'left'|'right'|'warp'|'rift', face?:'left'|'right'}
//   exit      {who, to?:'left'|'right'|'warp'|'rift'}
//   move      {who, x, face?}          walk along the ground line
//   act       {who, action:'idle'|'walk'|'attack'|'hit'|'cheer', face?}
//   bubble    {who, glyph:'!'|'?'|'...'|'heart'|'note'|'sad'|'spark'|'anger'}
//   line      {speaker, key, mood?, overwrite?}   portrait dialogue; overwrite = the key the line is glitched into
//   choice    {key, options:[{key, next}]}
//   fx        {kind:'noise'|'shake'|'flash'|'warning'|'resonance', on?, subKey?}
//   file      {key}                   a document card (KEY + KEY_BODY)
//   form      {}                      the entry form the partner signs itself
//   tag       {who:[...], to:'contestant'|'restore', quiet?}   name plates overwritten / restored
//   tap       {promptKey, targets:[{at:[x,y]}|{who}], labels?:[key]}   the player taps each target in order
//   objectives{keys?, done}
//   battle    {presets:[n], titleKey, win, lose}   the game's own auto battle; branches on the result
//   wait      {ms}   jump {next}   end
// Part two lives in storyVnPartTwo.js (chapters 8-13) and keys its progress `story:vn2:*`.
// x runs 0 (left edge) .. 1 (right edge) along the ground line; tap `at` is in
// plate percent [x, y] (of the scene picture). `label` on any beat is a jump target.
// Text keys resolve in STORY_VN_COPY (text/storyVnText.js).

import { STORY_VN_PART_TWO_BACKGROUNDS, STORY_VN_PART_TWO_CAST, STORY_VN_PART_TWO_CHAPTERS, STORY_VN_PART_TWO_SPEAKERS } from "./storyVnPartTwo.js";
import { STAGE_ACTIONS, STAGE_BEAT_TYPES, validateStageBeats } from "./storyVnStageLanguage.js";
import { mainLineStageBefore } from "./storyMainLine.js";
import { STORY_VN_PART_THREE_BACKGROUNDS, STORY_VN_PART_THREE_CAST, STORY_VN_PART_THREE_CHAPTERS, STORY_VN_PART_THREE_SPEAKERS } from "./storyVnPartThree.js";

export const STORY_VN_SCHEMA_VERSION = 1;
export const STORY_VN_REWARD_PREFIX = "story:vn1:";
export const STORY_VN_BEAT_TYPES = Object.freeze(["bg", "explore", "board", "enter", "exit", "move", "act", "bubble", "line", "choice", "fx", "file", "form", "tag",
  "tap", "objectives", "battle", "wait", "jump", "end", ...STAGE_BEAT_TYPES]);
export const STORY_VN_ACTIONS = STAGE_ACTIONS;
/** Native sequences the stage loads for every actor (the Data Arena's audited ids). */
export const STORY_VN_SEQUENCES = Object.freeze({ idle: 0, walk: 2, attack: 7, hit: 6, cheer: 33 });
export const STORY_VN_BUBBLES = Object.freeze(["!", "?", "...", "heart", "note", "sad", "spark", "anger"]);
/** Portrait moods: how the speaking bust moves and is lit (ui/storyVn.css). */
export const STORY_VN_MOODS = Object.freeze(["talk", "calm", "happy", "angry", "sad", "shock", "think", "serious", "glitch"]);
export const STORY_VN_FX = Object.freeze(["noise", "shake", "flash", "warning", "resonance"]);

const freezeDeep = value => {
  if (Array.isArray(value)) { for (const item of value) freezeDeep(item); return Object.freeze(value); }
  if (value && typeof value === "object") { for (const item of Object.values(value)) freezeDeep(item); return Object.freeze(value); }
  return value;
};

/**
 * Living scene plates (original art, 2026-11-11). Side view, ground band from
 * `ground` (fraction of the height) down; `focus` is the horizontal point a
 * narrow (portrait) screen keeps in view. `src` is the still (also the poster
 * under reduced motion and the saver tier), `motion` a seamless 2.5D parallax
 * loop whose focus plane is the ground band, `ambient` the drifting motes.
 */
export const STORY_VN_BACKGROUNDS = freezeDeep({
  habitat: { src: "assets/production/story/vn-backgrounds-v3/habitat.ac18c42592126494.webp", motion: "assets/production/story/vn-backgrounds-v3/habitat.5ba46142beab8349.mp4", ambient: "leaves", ground: 0.8, focus: 0.58 },
  plaza: { src: "assets/production/story/vn-backgrounds-v3/plaza.e77fcfd7b6933b7b.webp", motion: "assets/production/story/vn-backgrounds-v3/plaza.f1808d09df1eaf60.mp4", ambient: "confetti", ground: 0.8, focus: 0.6 },
  arena: { src: "assets/production/story/vn-backgrounds-v3/arena.8cfe45f0f0ce8fec.webp", motion: "assets/production/story/vn-backgrounds-v3/arena.678ee4ff309838da.mp4", ambient: "dust", ground: 0.8, focus: 0.55 },
  town: { src: "assets/production/story/vn-backgrounds-v3/town.a9715e4472f4abf5.webp", motion: "assets/production/story/vn-backgrounds-v3/town.525e90baf9d592ee.mp4", ambient: "fireflies", ground: 0.8, focus: 0.6 },
  grid: { src: "assets/production/story/vn-backgrounds-v3/grid.7e2266bfbf10c5e5.webp", motion: "assets/production/story/vn-backgrounds-v3/grid.db1aac2f0cda870d.mp4", ambient: "data", ground: 0.8, focus: 0.62 },
  lotus: { src: "assets/production/story/vn-backgrounds-v3/lotus.2122af8e198a8728.webp", motion: "assets/production/story/vn-backgrounds-v3/lotus.0cddec5eb7970877.mp4", ambient: "petals", ground: 0.8, focus: 0.58 },
  vault: { src: "assets/production/story/vn-backgrounds-v3/vault.066aa589ff8d1ca0.webp", motion: "assets/production/story/vn-backgrounds-v3/vault.671e7a1dce072a50.mp4", ambient: "dust", ground: 0.8, focus: 0.52 },
  safezone: { src: "assets/production/story/vn-backgrounds-v3/safezone.c886661d4193e544.webp", motion: "assets/production/story/vn-backgrounds-v3/safezone.74a8512d30cf878d.mp4", ambient: "sparks", ground: 0.8, focus: 0.55 },
  void: { src: "assets/production/story/vn-backgrounds-v3/void.f59472dc564e3802.webp", motion: "assets/production/story/vn-backgrounds-v3/void.b59128efe8a73669.mp4", ambient: "shards", ground: 0.8, focus: 0.55 },
  ...STORY_VN_PART_TWO_BACKGROUNDS,
  ...STORY_VN_PART_THREE_BACKGROUNDS
});

/**
 * Actors and busts. `species` is the product species index; the player's
 * partner is resolved at play time. `tagKey` is the floating name tag the
 * overwrite glitch rewrites; `scale` grows heavy and boss bodies on stage.
 */
export const STORY_VN_CAST = freezeDeep({
  partner: { species: null, tagKey: null },
  // Ai-chan, the game's receptionist and guide (Owner-approved 2026-11-02): the player's chosen form.
  aichan: { species: null, guide: true },
  rivalMon: { species: 50, tagKey: "TAG_RIVAL_MON", faction: "iron", scale: 1.15 }, // GR23 Clockwork Dragon
  rivalMonAwake: { species: 169, tagKey: "TAG_RIVAL_MON", faction: "iron", scale: 1.2 },
  envoyMon: { species: 92, tagKey: "TAG_ENVOY", faction: "lumen" },
  caretakerMon: { species: 175, tagKey: "TAG_CARETAKER", faction: "lotus" },
  hushMon: { species: 176, tagKey: "TAG_HUSH", faction: "lotus" },
  registrarMon: { species: 88, tagKey: "TAG_REGISTRAR" },
  mechanicMon: { species: 52, tagKey: "TAG_MECHANIC" },
  resident: { species: 65, tagKey: "TAG_RESIDENT", faction: "lotus" },
  residentB: { species: 177, tagKey: "TAG_RESIDENT_B" },
  neighborA: { species: 18, tagKey: "TAG_NEIGHBOR_A" },
  neighborB: { species: 25, tagKey: "TAG_NEIGHBOR_B" },
  tree: { species: 145, blank: true },
  sea: { species: 166, blank: true },
  lava: { species: 96, blank: true },
  hawk: { species: 180, blank: true },
  abyssMon: { species: 148 },
  emperor: { species: 222 },
  lord: { art: "lord", species: null },
  saku: { art: "saku", species: null, blank: true },
  ...STORY_VN_PART_TWO_CAST,
  ...STORY_VN_PART_THREE_CAST
});

/** Speakers: name-plate key, the cast member whose bust and body speak, and the human behind it (if any). */
export const STORY_VN_SPEAKERS = freezeDeep({
  narrator: { nameKey: null, cast: null },
  aichan: { nameKey: "SPEAKER_AICHAN", cast: "aichan" },
  partner: { nameKey: "SPEAKER_PARTNER", cast: "partner" },
  rival: { art: "rin", nameKey: "SPEAKER_RIVAL", cast: "rivalMon", alt: "rivalMonAwake", faction: "iron", tamer: true },
  envoy: { art: "eileen", nameKey: "SPEAKER_ENVOY", cast: "envoyMon", faction: "lumen", tamer: true },
  caretaker: { art: "shizu", nameKey: "SPEAKER_CARETAKER", cast: "caretakerMon", faction: "lotus", tamer: true },
  hush: { art: "hush", nameKey: "SPEAKER_HUSH", cast: "hushMon", faction: "lotus", tamer: true },
  registrar: { art: "oran", nameKey: "SPEAKER_REGISTRAR", cast: "registrarMon", tamer: true },
  mechanic: { art: "bard", nameKey: "SPEAKER_MECHANIC", cast: "mechanicMon", tamer: true },
  resident: { nameKey: "SPEAKER_RESIDENT", cast: "resident" },
  neighborA: { nameKey: "TAG_NEIGHBOR_A", cast: "neighborA" },
  neighborB: { nameKey: "TAG_NEIGHBOR_B", cast: "neighborB" },
  residentB: { nameKey: "TAG_RESIDENT_B", cast: "residentB" },
  tree: { cast: "tree", nameKey: "NM_S_TREE" },
  sea: { cast: "sea", nameKey: "NM_S_SEA" },
  lava: { cast: "lava", nameKey: "NM_S_LAVA" },
  hawk: { cast: "hawk", nameKey: "NM_S_HAWK" },
  saku: { cast: "saku", nameKey: "NM_SAKU" },
  rivalMon: { cast: "rivalMon", nameKey: "NM_S_RIVALMON" },
  subaruMon: { cast: "subaruMon", nameKey: "NM_S_SUBARUMON" },
  abyss: { cast: "abyssMon", nameKey: "NM_S_ABYSS" },
  lord: { cast: "lord", nameKey: "NM_S_LORD" },
  ...STORY_VN_PART_TWO_SPEAKERS,
  ...STORY_VN_PART_THREE_SPEAKERS
});

export const STORY_VN_CHAPTERS = freezeDeep({
  "chapter1-first-rift": {
    part: 1, number: 0, mapNumber: 1, titleKey: "NM_CH01_TITLE", summaryKey: "NM_CH01_SUMMARY", echoKey: "NM_CH01_ECHO", recapKey: "NM_CH01_RECAP", teaserKey: "NM_CH01_TEASER", reward: { tickets: 1 },
    beats: [
      { type: "bg", id: "habitat", cut: "fade" },
      { type: "light", to: "dawn", ms: 320 },
      { type: "music", cue: "walk" },
      { type: "weather", kind: "leaves", level: 1 },
      { type: "enter", who: "partner", x: 0.38, from: "left", face: "right" },
      { type: "line", speaker: "aichan", mood: "happy", voice: "phone", key: "NM_CH01_06" },
      { type: "cam", to: "low", who: "partner", ms: 300 },
      { type: "line", speaker: "narrator", mood: "calm", key: "NM_CH01_08" },
      { type: "line", speaker: "partner", mood: "shock", key: "NM_CH01_09" },
      { type: "act", who: "partner", action: "jump" },
      { type: "line", speaker: "narrator", mood: "calm", key: "NM_CH01_11" },
      { type: "enter", who: "neighborA", x: 0.78, from: "right", face: "left" },
      { type: "line", speaker: "neighborA", mood: "happy", key: "NM_CH01_13" },
      { type: "line", speaker: "partner", mood: "talk", key: "NM_CH01_14" },
      { type: "line", speaker: "neighborA", mood: "think", key: "NM_CH01_15" },
      { type: "act", who: "partner", action: "hide" },
      { type: "line", speaker: "narrator", mood: "calm", key: "NM_CH01_17" },
      { type: "line", speaker: "partner", mood: "talk", voice: "small", key: "NM_CH01_18" },
      { type: "line", speaker: "narrator", mood: "calm", key: "NM_CH01_19" },
      { type: "knock", from: "partner" },
      { type: "knock", from: "player", promptKey: "NM_CH01_21" },
      { type: "line", speaker: "partner", mood: "happy", key: "NM_CH01_22" },
      { type: "line", speaker: "neighborA", mood: "talk", key: "NM_CH01_23" },
      { type: "cam", to: "wide", ms: 300 },
      { type: "line", speaker: "narrator", mood: "calm", key: "NM_CH01_25" },
      { type: "bg", id: "plaza", cut: "fade" },
      { type: "weather", kind: "none", level: 1 },
      { type: "light", to: "day", ms: 320 },
      { type: "enter", who: "registrarMon", x: 0.73, from: "right", face: "left" },
      { type: "enter", who: "partner", x: 0.3, from: "left", face: "right" },
      { type: "line", speaker: "registrar", mood: "talk", key: "NM_CH01_31" },
      { type: "line", speaker: "narrator", mood: "calm", key: "NM_CH01_32" },
      { type: "line", speaker: "registrar", mood: "calm", key: "NM_CH01_33" },
      { type: "act", who: "partner", action: "reach" },
      { type: "line", speaker: "narrator", mood: "calm", key: "NM_CH01_35" },
      { type: "choice", key: "NM_C1", options: [{ key: "NM_C1_1", next: "c1_0" }, { key: "NM_C1_2", next: "c1_1" }] },
      { type: "line", speaker: "narrator", mood: "calm", label: "c1_0", key: "NM_CH01_37" },
      { type: "line", speaker: "partner", mood: "talk", key: "NM_CH01_38" },
      { type: "jump", next: "join1" },
      { type: "line", speaker: "narrator", mood: "calm", label: "c1_1", key: "NM_CH01_40" },
      { type: "line", speaker: "partner", mood: "talk", key: "NM_CH01_41" },
      { type: "wait", ms: 90, label: "join1" },
      { type: "cam", to: "close", who: "partner", ms: 300 },
      { type: "form" },
      { type: "line", speaker: "narrator", mood: "calm", key: "NM_CH01_45" },
      { type: "line", speaker: "narrator", mood: "calm", key: "NM_CH01_46" },
      { type: "line", speaker: "registrar", mood: "happy", key: "NM_CH01_47" },
      { type: "line", speaker: "partner", mood: "serious", key: "NM_CH01_48" },
      { type: "line", speaker: "registrar", mood: "talk", key: "NM_CH01_49" },
      { type: "music", cue: "funny" },
      { type: "line", speaker: "narrator", mood: "calm", key: "NM_CH01_51" },
      { type: "line", speaker: "partner", mood: "think", key: "NM_CH01_52" },
      { type: "line", speaker: "registrar", mood: "talk", key: "NM_CH01_53" },
      { type: "act", who: "partner", action: "turn" },
      { type: "line", speaker: "narrator", mood: "calm", key: "NM_CH01_55" },
      { type: "line", speaker: "aichan", mood: "happy", voice: "phone", key: "NM_CH01_56" },
      { type: "line", speaker: "partner", mood: "happy", key: "NM_CH01_57" },
      { type: "line", speaker: "aichan", mood: "happy", voice: "phone", key: "NM_CH01_58" },
      { type: "act", who: "partner", action: "run" },
      { type: "line", speaker: "narrator", mood: "calm", key: "NM_CH01_60" },
      { type: "line", speaker: "partner", mood: "happy", key: "NM_CH01_61" },
      { type: "end" }
    ]
  },
  "vn1-c1": {
    part: 1, number: 1, mapNumber: 2, titleKey: "NM_CH02_TITLE", summaryKey: "NM_CH02_SUMMARY", echoKey: "NM_CH02_ECHO", recapKey: "NM_CH02_RECAP", teaserKey: "NM_CH02_TEASER", reward: { tickets: 1 },
    beats: [
      { type: "bg", id: "forest", cut: "fade" },
      { type: "light", to: "dusk", ms: 320 },
      { type: "enter", who: "partner", x: 0.31, from: "left", face: "right" },
      { type: "enter", who: "hushMon", x: 0.76, from: "right", face: "left" },
      { type: "music", cue: "off" },
      { type: "line", speaker: "narrator", mood: "calm", key: "NM_CH02_06" },
      { type: "line", speaker: "hush", mood: "calm", key: "NM_CH02_07" },
      { type: "line", speaker: "partner", mood: "talk", key: "NM_CH02_08" },
      { type: "line", speaker: "hush", mood: "calm", key: "NM_CH02_09" },
      { type: "move", who: "hushMon", x: 0.62, face: "left" },
      { type: "line", speaker: "narrator", mood: "calm", key: "NM_CH02_11" },
      { type: "line", speaker: "hush", mood: "calm", key: "NM_CH02_12" },
      { type: "line", speaker: "hush", mood: "calm", key: "NM_CH02_13" },
      { type: "weather", kind: "spiral", level: 2 },
      { type: "cam", to: "over", who: "partner", ms: 300 },
      { type: "line", speaker: "aichan", mood: "shock", voice: "phone", key: "NM_CH02_16" },
      { type: "line", speaker: "aichan", mood: "serious", voice: "phone", key: "NM_CH02_17" },
      { type: "line", speaker: "narrator", mood: "calm", key: "NM_CH02_18" },
      { type: "cutin", who: "partner", mood: "shock" },
      { type: "act", who: "partner", action: "jump" },
      { type: "line", speaker: "partner", mood: "talk", voice: "shout", key: "NM_CH02_21" },
      { type: "still", id: "cover", ms: 360 },
      { type: "act", who: "partner", action: "hit" },
      { type: "act", who: "partner", action: "down" },
      { type: "line", speaker: "narrator", mood: "calm", key: "NM_CH02_25" },
      { type: "nameEat", who: "partner", letters: 1 },
      { type: "light", to: "night", ms: 320 },
      { type: "wait", ms: 360 },
      { type: "weather", kind: "none", level: 1 },
      { type: "act", who: "partner", action: "getup" },
      { type: "cam", to: "close", who: "partner", ms: 300 },
      { type: "line", speaker: "partner", mood: "angry", key: "NM_CH02_32" },
      { type: "line", speaker: "narrator", mood: "calm", key: "NM_CH02_33" },
      { type: "line", speaker: "partner", mood: "serious", key: "NM_CH02_34" },
      { type: "line", speaker: "narrator", mood: "calm", key: "NM_CH02_35" },
      { type: "line", speaker: "partner", mood: "talk", voice: "small", key: "NM_CH02_36" },
      { type: "line", speaker: "narrator", mood: "calm", key: "NM_CH02_37" },
      { type: "music", cue: "sad" },
      { type: "cam", to: "two", ms: 300 },
      { type: "line", speaker: "hush", mood: "calm", key: "NM_CH02_40" },
      { type: "line", speaker: "partner", mood: "talk", key: "NM_CH02_41" },
      { type: "line", speaker: "hush", mood: "calm", key: "NM_CH02_42" },
      { type: "line", speaker: "partner", mood: "think", key: "NM_CH02_43" },
      { type: "line", speaker: "hush", mood: "calm", key: "NM_CH02_44" },
      { type: "line", speaker: "narrator", mood: "calm", key: "NM_CH02_45" },
      { type: "line", speaker: "partner", mood: "talk", voice: "small", key: "NM_CH02_46" },
      { type: "line", speaker: "narrator", mood: "calm", key: "NM_CH02_47" },
      { type: "line", speaker: "hush", mood: "calm", key: "NM_CH02_48" },
      { type: "line", speaker: "partner", mood: "talk", key: "NM_CH02_49" },
      { type: "line", speaker: "hush", mood: "calm", key: "NM_CH02_50" },
      { type: "line", speaker: "aichan", mood: "serious", voice: "phone", key: "NM_CH02_51" },
      { type: "line", speaker: "aichan", mood: "talk", voice: "phone", key: "NM_CH02_52" },
      { type: "line", speaker: "aichan", mood: "talk", voice: "phone", key: "NM_CH02_53" },
      { type: "line", speaker: "hush", mood: "calm", key: "NM_CH02_54" },
      { type: "line", speaker: "hush", mood: "calm", key: "NM_CH02_55" },
      { type: "exit", who: "hushMon", to: "right" },
      { type: "music", cue: "walk" },
      { type: "line", speaker: "partner", mood: "talk", key: "NM_CH02_58" },
      { type: "line", speaker: "aichan", mood: "talk", voice: "phone", key: "NM_CH02_59" },
      { type: "line", speaker: "partner", mood: "serious", key: "NM_CH02_60" },
      { type: "line", speaker: "aichan", mood: "talk", voice: "phone", key: "NM_CH02_61" },
      { type: "line", speaker: "narrator", mood: "calm", key: "NM_CH02_62" },
      { type: "line", speaker: "partner", mood: "talk", voice: "small", key: "NM_CH02_63" },
      { type: "wait", ms: 320 },
      { type: "line", speaker: "partner", mood: "talk", key: "NM_CH02_65" },
      { type: "line", speaker: "partner", mood: "calm", key: "NM_CH02_66" },
      { type: "end" }
    ]
  },
  "vn1-c2": {
    part: 1, number: 2, mapNumber: 3, titleKey: "NM_CH03_TITLE", summaryKey: "NM_CH03_SUMMARY", echoKey: "NM_CH03_ECHO", recapKey: "NM_CH03_RECAP", teaserKey: "NM_CH03_TEASER", reward: { tickets: 1 },
    beats: [
      { type: "bg", id: "town", cut: "fade" },
      { type: "light", to: "day", ms: 320 },
      { type: "music", cue: "tense" },
      { type: "weather", kind: "rain", level: 2 },
      { type: "enter", who: "rivalMon", x: 0.37, from: "left", face: "right" },
      { type: "enter", who: "partner", x: 0.16, from: "left", face: "right" },
      { type: "enter", who: "envoyMon", x: 0.8, from: "right", face: "left" },
      { type: "line", speaker: "narrator", mood: "calm", key: "NM_CH03_08" },
      { type: "line", speaker: "rivalMon", mood: "happy", key: "NM_CH03_09" },
      { type: "line", speaker: "rival", mood: "talk", key: "NM_CH03_10" },
      { type: "line", speaker: "narrator", mood: "calm", key: "NM_CH03_11" },
      { type: "line", speaker: "envoy", mood: "talk", key: "NM_CH03_12" },
      { type: "line", speaker: "rival", mood: "talk", key: "NM_CH03_13" },
      { type: "line", speaker: "envoy", mood: "talk", key: "NM_CH03_14" },
      { type: "line", speaker: "rival", mood: "talk", key: "NM_CH03_15" },
      { type: "line", speaker: "rivalMon", mood: "think", key: "NM_CH03_16" },
      { type: "cam", to: "two", ms: 300 },
      { type: "line", speaker: "envoy", mood: "talk", key: "NM_CH03_18" },
      { type: "line", speaker: "narrator", mood: "calm", key: "NM_CH03_19" },
      { type: "line", speaker: "envoy", mood: "talk", key: "NM_CH03_20" },
      { type: "line", speaker: "rival", mood: "talk", key: "NM_CH03_21" },
      { type: "line", speaker: "envoy", mood: "talk", key: "NM_CH03_22" },
      { type: "line", speaker: "narrator", mood: "calm", key: "NM_CH03_23" },
      { type: "line", speaker: "envoy", mood: "talk", key: "NM_CH03_24" },
      { type: "line", speaker: "partner", mood: "shock", key: "NM_CH03_25" },
      { type: "line", speaker: "envoy", mood: "talk", key: "NM_CH03_26" },
      { type: "act", who: "partner", action: "turn" },
      { type: "line", speaker: "narrator", mood: "calm", key: "NM_CH03_28" },
      { type: "choice", key: "NM_C3", options: [{ key: "NM_C3_1", next: "c3_0" }, { key: "NM_C3_2", next: "c3_1" }] },
      { type: "line", speaker: "rival", mood: "talk", label: "c3_0", key: "NM_CH03_30" },
      { type: "line", speaker: "rivalMon", mood: "talk", key: "NM_CH03_31" },
      { type: "jump", next: "join3" },
      { type: "line", speaker: "envoy", mood: "talk", label: "c3_1", key: "NM_CH03_33" },
      { type: "line", speaker: "partner", mood: "talk", key: "NM_CH03_34" },
      { type: "wait", ms: 90, label: "join3" },
      { type: "act", who: "rivalMon", action: "reach" },
      { type: "act", who: "partner", action: "guard" },
      { type: "line", speaker: "narrator", mood: "calm", key: "NM_CH03_38" },
      { type: "line", speaker: "rivalMon", mood: "shock", key: "NM_CH03_39" },
      { type: "line", speaker: "rival", mood: "talk", key: "NM_CH03_40" },
      { type: "act", who: "rivalMon", action: "turn" },
      { type: "weather", kind: "rain", level: 1 },
      { type: "line", speaker: "narrator", mood: "calm", key: "NM_CH03_43" },
      { type: "music", cue: "calm" },
      { type: "line", speaker: "envoy", mood: "talk", key: "NM_CH03_45" },
      { type: "exit", who: "envoyMon", to: "right" },
      { type: "line", speaker: "rival", mood: "talk", key: "NM_CH03_47" },
      { type: "line", speaker: "partner", mood: "talk", key: "NM_CH03_48" },
      { type: "line", speaker: "rival", mood: "talk", key: "NM_CH03_49" },
      { type: "line", speaker: "rivalMon", mood: "think", key: "NM_CH03_50" },
      { type: "line", speaker: "narrator", mood: "calm", key: "NM_CH03_51" },
      { type: "line", speaker: "rivalMon", mood: "talk", voice: "small", key: "NM_CH03_52" },
      { type: "end" }
    ]
  },
  "vn1-c3": {
    part: 1, number: 3, mapNumber: 4, titleKey: "NM_CH04_TITLE", summaryKey: "NM_CH04_SUMMARY", echoKey: "NM_CH04_ECHO", recapKey: "NM_CH04_RECAP", teaserKey: "NM_CH04_TEASER", reward: { tickets: 1 },
    beats: [
      { type: "bg", id: "town", cut: "fade" },
      { type: "weather", kind: "none", level: 1 },
      { type: "light", to: "dusk", ms: 320 },
      { type: "music", cue: "calm" },
      { type: "enter", who: "sea", x: 0.71, from: "right", face: "left" },
      { type: "enter", who: "mechanicMon", x: 0.44, from: "left", face: "right" },
      { type: "enter", who: "partner", x: 0.21, from: "left", face: "right" },
      { type: "line", speaker: "narrator", mood: "calm", key: "NM_CH04_08" },
      { type: "line", speaker: "mechanic", mood: "talk", key: "NM_CH04_09" },
      { type: "line", speaker: "sea", mood: "think", key: "NM_CH04_10" },
      { type: "line", speaker: "mechanic", mood: "talk", key: "NM_CH04_11" },
      { type: "act", who: "sea", action: "jump" },
      { type: "fx", kind: "shake" },
      { type: "line", speaker: "narrator", mood: "calm", key: "NM_CH04_14" },
      { type: "line", speaker: "aichan", mood: "happy", voice: "phone", key: "NM_CH04_15" },
      { type: "line", speaker: "partner", mood: "talk", key: "NM_CH04_16" },
      { type: "cam", to: "low", who: "sea", ms: 300 },
      { type: "line", speaker: "narrator", mood: "calm", key: "NM_CH04_18" },
      { type: "line", speaker: "sea", mood: "talk", key: "NM_CH04_19" },
      { type: "line", speaker: "mechanic", mood: "talk", key: "NM_CH04_20" },
      { type: "exit", who: "mechanicMon", to: "left" },
      { type: "enter", who: "resident", x: 0.48, from: "left", face: "right" },
      { type: "line", speaker: "resident", mood: "talk", voice: "far", key: "NM_CH04_23" },
      { type: "line", speaker: "narrator", mood: "calm", key: "NM_CH04_24" },
      { type: "line", speaker: "partner", mood: "talk", key: "NM_CH04_25" },
      { type: "line", speaker: "resident", mood: "talk", voice: "small", key: "NM_CH04_26" },
      { type: "act", who: "partner", action: "cheer" },
      { type: "line", speaker: "narrator", mood: "calm", key: "NM_CH04_28" },
      { type: "line", speaker: "resident", mood: "talk", key: "NM_CH04_29" },
      { type: "bg", id: "safezone", cut: "fade" },
      { type: "light", to: "night", ms: 320 },
      { type: "enter", who: "partner", x: 0.32, from: "left", face: "right" },
      { type: "enter", who: "rivalMon", x: 0.72, from: "right", face: "left" },
      { type: "line", speaker: "narrator", mood: "calm", key: "NM_CH04_34" },
      { type: "line", speaker: "rivalMon", mood: "talk", key: "NM_CH04_35" },
      { type: "line", speaker: "rival", mood: "talk", key: "NM_CH04_36" },
      { type: "line", speaker: "partner", mood: "think", key: "NM_CH04_37" },
      { type: "line", speaker: "narrator", mood: "calm", key: "NM_CH04_38" },
      { type: "line", speaker: "rival", mood: "talk", key: "NM_CH04_39" },
      { type: "music", cue: "off" },
      { type: "line", speaker: "aichan", mood: "talk", voice: "phone", key: "NM_CH04_41" },
      { type: "line", speaker: "narrator", mood: "calm", key: "NM_CH04_42" },
      { type: "line", speaker: "partner", mood: "shock", key: "NM_CH04_43" },
      { type: "line", speaker: "aichan", mood: "talk", voice: "small", key: "NM_CH04_44" },
      { type: "line", speaker: "narrator", mood: "calm", key: "NM_CH04_45" },
      { type: "line", speaker: "aichan", mood: "talk", voice: "phone", key: "NM_CH04_46" },
      { type: "line", speaker: "partner", mood: "happy", key: "NM_CH04_47" },
      { type: "light", to: "dawn", ms: 320 },
      { type: "music", cue: "walk" },
      { type: "line", speaker: "narrator", mood: "calm", key: "NM_CH04_50" },
      { type: "line", speaker: "sea", mood: "talk", key: "NM_CH04_51" },
      { type: "line", speaker: "narrator", mood: "calm", key: "NM_CH04_52" },
      { type: "line", speaker: "sea", mood: "calm", key: "NM_CH04_53" },
      { type: "line", speaker: "rival", mood: "talk", key: "NM_CH04_54" },
      { type: "line", speaker: "narrator", mood: "calm", key: "NM_CH04_55" },
      { type: "end" }
    ]
  },
  "vn1-c4": {
    part: 1, number: 4, mapNumber: 5, titleKey: "NM_CH05_TITLE", summaryKey: "NM_CH05_SUMMARY", echoKey: "NM_CH05_ECHO", recapKey: "NM_CH05_RECAP", teaserKey: "NM_CH05_TEASER", reward: { tickets: 1 },
    beats: [
      { type: "bg", id: "vault", cut: "fade" },
      { type: "light", to: "night", ms: 320 },
      { type: "music", cue: "tense" },
      { type: "enter", who: "rivalMon", x: 0.31, from: "left", face: "right" },
      { type: "enter", who: "partner", x: 0.52, from: "right", face: "left" },
      { type: "line", speaker: "narrator", mood: "calm", key: "NM_CH05_06" },
      { type: "line", speaker: "rival", mood: "talk", key: "NM_CH05_07" },
      { type: "line", speaker: "rivalMon", mood: "think", key: "NM_CH05_08" },
      { type: "line", speaker: "rival", mood: "talk", key: "NM_CH05_09" },
      { type: "cam", to: "over", who: "rivalMon", ms: 300 },
      { type: "line", speaker: "narrator", mood: "calm", key: "NM_CH05_11" },
      { type: "line", speaker: "rival", mood: "talk", key: "NM_CH05_12" },
      { type: "tap", promptKey: "TASK_COSIGN", targets: [{ at: [57, 47] }, { at: [71, 47] }], labels: ["SEAL_LUMEN", "SEAL_IRON"] },
      { type: "line", speaker: "narrator", mood: "calm", key: "NM_CH05_14" },
      { type: "line", speaker: "narrator", mood: "calm", key: "NM_CH05_15" },
      { type: "line", speaker: "narrator", mood: "calm", key: "NM_CH05_16" },
      { type: "line", speaker: "caretaker", mood: "talk", voice: "phone", key: "NM_CH05_17" },
      { type: "line", speaker: "partner", mood: "talk", key: "NM_CH05_18" },
      { type: "line", speaker: "caretaker", mood: "talk", voice: "phone", key: "NM_CH05_19" },
      { type: "line", speaker: "caretaker", mood: "talk", voice: "phone", key: "NM_CH05_20" },
      { type: "line", speaker: "narrator", mood: "calm", key: "NM_CH05_21" },
      { type: "line", speaker: "caretaker", mood: "talk", voice: "phone", key: "NM_CH05_22" },
      { type: "line", speaker: "caretaker", mood: "talk", voice: "phone", key: "NM_CH05_23" },
      { type: "line", speaker: "rival", mood: "talk", key: "NM_CH05_24" },
      { type: "line", speaker: "partner", mood: "talk", key: "NM_CH05_25" },
      { type: "wait", ms: 300 },
      { type: "line", speaker: "narrator", mood: "calm", key: "NM_CH05_27" },
      { type: "line", speaker: "rival", mood: "talk", key: "NM_CH05_28" },
      { type: "line", speaker: "aichan", mood: "serious", voice: "phone", key: "NM_CH05_29" },
      { type: "line", speaker: "caretaker", mood: "talk", voice: "phone", key: "NM_CH05_30" },
      { type: "line", speaker: "caretaker", mood: "talk", voice: "phone", key: "NM_CH05_31" },
      { type: "cam", to: "close", who: "rivalMon", ms: 300 },
      { type: "line", speaker: "narrator", mood: "calm", key: "NM_CH05_33" },
      { type: "line", speaker: "rivalMon", mood: "talk", key: "NM_CH05_34" },
      { type: "line", speaker: "rival", mood: "talk", key: "NM_CH05_35" },
      { type: "line", speaker: "rivalMon", mood: "talk", key: "NM_CH05_36" },
      { type: "line", speaker: "rival", mood: "think", key: "NM_CH05_37" },
      { type: "line", speaker: "rivalMon", mood: "talk", key: "NM_CH05_38" },
      { type: "music", cue: "off" },
      { type: "line", speaker: "rival", mood: "talk", voice: "small", key: "NM_CH05_40" },
      { type: "line", speaker: "narrator", mood: "calm", key: "NM_CH05_41" },
      { type: "line", speaker: "rival", mood: "talk", key: "NM_CH05_42" },
      { type: "end" }
    ]
  },
  "vn1-c5": {
    part: 1, number: 5, mapNumber: 6, titleKey: "NM_CH06_TITLE", summaryKey: "NM_CH06_SUMMARY", echoKey: "NM_CH06_ECHO", recapKey: "NM_CH06_RECAP", teaserKey: "NM_CH06_TEASER", reward: { tickets: 1 },
    beats: [
      { type: "bg", id: "locker", cut: "fade" },
      { type: "light", to: "day", ms: 320 },
      { type: "music", cue: "calm" },
      { type: "enter", who: "hushMon", x: 0.76, from: "right", face: "left" },
      { type: "enter", who: "partner", x: 0.28, from: "left", face: "right" },
      { type: "enter", who: "rivalMon", x: 0.48, from: "left", face: "right" },
      { type: "line", speaker: "hush", mood: "calm", key: "NM_CH06_07" },
      { type: "line", speaker: "narrator", mood: "calm", key: "NM_CH06_08" },
      { type: "line", speaker: "partner", mood: "think", key: "NM_CH06_09" },
      { type: "line", speaker: "hush", mood: "calm", key: "NM_CH06_10" },
      { type: "line", speaker: "rival", mood: "talk", key: "NM_CH06_11" },
      { type: "line", speaker: "narrator", mood: "calm", key: "NM_CH06_12" },
      { type: "line", speaker: "hush", mood: "calm", key: "NM_CH06_13" },
      { type: "line", speaker: "partner", mood: "talk", key: "NM_CH06_14" },
      { type: "line", speaker: "hush", mood: "calm", key: "NM_CH06_15" },
      { type: "act", who: "hushMon", action: "turn" },
      { type: "line", speaker: "narrator", mood: "calm", key: "NM_CH06_17" },
      { type: "wait", ms: 280 },
      { type: "line", speaker: "hush", mood: "calm", key: "NM_CH06_19" },
      { type: "line", speaker: "narrator", mood: "calm", key: "NM_CH06_20" },
      { type: "line", speaker: "hush", mood: "calm", key: "NM_CH06_21" },
      { type: "line", speaker: "hush", mood: "calm", key: "NM_CH06_22" },
      { type: "line", speaker: "partner", mood: "talk", key: "NM_CH06_23" },
      { type: "line", speaker: "hush", mood: "think", key: "NM_CH06_24" },
      { type: "line", speaker: "partner", mood: "talk", key: "NM_CH06_25" },
      { type: "line", speaker: "narrator", mood: "calm", key: "NM_CH06_26" },
      { type: "line", speaker: "hush", mood: "calm", key: "NM_CH06_27" },
      { type: "line", speaker: "rival", mood: "talk", key: "NM_CH06_28" },
      { type: "line", speaker: "hush", mood: "calm", key: "NM_CH06_29" },
      { type: "exit", who: "hushMon", to: "right" },
      { type: "music", cue: "off" },
      { type: "line", speaker: "narrator", mood: "calm", key: "NM_CH06_32" },
      { type: "line", speaker: "rivalMon", mood: "talk", key: "NM_CH06_33" },
      { type: "line", speaker: "rival", mood: "talk", key: "NM_CH06_34" },
      { type: "line", speaker: "rival", mood: "talk", key: "NM_CH06_35" },
      { type: "line", speaker: "narrator", mood: "calm", key: "NM_CH06_36" },
      { type: "line", speaker: "rival", mood: "talk", key: "NM_CH06_37" },
      { type: "line", speaker: "partner", mood: "talk", voice: "small", key: "NM_CH06_38" },
      { type: "line", speaker: "rival", mood: "talk", key: "NM_CH06_39" },
      { type: "wait", ms: 340 },
      { type: "line", speaker: "narrator", mood: "calm", key: "NM_CH06_41" },
      { type: "line", speaker: "rivalMon", mood: "talk", key: "NM_CH06_42" },
      { type: "line", speaker: "rival", mood: "talk", key: "NM_CH06_43" },
      { type: "line", speaker: "narrator", mood: "calm", key: "NM_CH06_44" },
      { type: "line", speaker: "rivalMon", mood: "talk", key: "NM_CH06_45" },
      { type: "end" }
    ]
  },
  "vn1-c6": {
    part: 1, number: 6, mapNumber: 7, titleKey: "NM_CH07_TITLE", summaryKey: "NM_CH07_SUMMARY", echoKey: "NM_CH07_ECHO", recapKey: "NM_CH07_RECAP", teaserKey: "NM_CH07_TEASER", reward: { tickets: 1 },
    beats: [
      { type: "bg", id: "arena", cut: "fade" },
      { type: "light", to: "dusk", ms: 320 },
      { type: "music", cue: "calm" },
      { type: "enter", who: "lava", x: 0.68, from: "right", face: "left" },
      { type: "enter", who: "rivalMon", x: 0.4, from: "left", face: "right" },
      { type: "enter", who: "partner", x: 0.18, from: "left", face: "right" },
      { type: "line", speaker: "narrator", mood: "calm", key: "NM_CH07_07" },
      { type: "line", speaker: "lava", mood: "talk", key: "NM_CH07_08" },
      { type: "line", speaker: "rival", mood: "talk", key: "NM_CH07_09" },
      { type: "line", speaker: "lava", mood: "talk", key: "NM_CH07_10" },
      { type: "line", speaker: "rival", mood: "talk", key: "NM_CH07_11" },
      { type: "act", who: "lava", action: "reach" },
      { type: "line", speaker: "narrator", mood: "calm", key: "NM_CH07_13" },
      { type: "line", speaker: "lava", mood: "talk", key: "NM_CH07_14" },
      { type: "line", speaker: "rivalMon", mood: "think", key: "NM_CH07_15" },
      { type: "line", speaker: "lava", mood: "talk", key: "NM_CH07_16" },
      { type: "line", speaker: "rivalMon", mood: "talk", key: "NM_CH07_17" },
      { type: "line", speaker: "lava", mood: "talk", key: "NM_CH07_18" },
      { type: "line", speaker: "narrator", mood: "calm", key: "NM_CH07_19" },
      { type: "cam", to: "wide", ms: 300 },
      { type: "music", cue: "off" },
      { type: "line", speaker: "narrator", mood: "calm", key: "NM_CH07_22" },
      { type: "enter", who: "abyssMon", x: 0.83, from: "right", face: "left" },
      { type: "line", speaker: "narrator", mood: "calm", key: "NM_CH07_24" },
      { type: "line", speaker: "abyss", mood: "talk", key: "NM_CH07_25" },
      { type: "line", speaker: "rival", mood: "talk", key: "NM_CH07_26" },
      { type: "line", speaker: "abyss", mood: "talk", key: "NM_CH07_27" },
      { type: "exit", who: "rivalMon", to: "left" },
      { type: "move", who: "lava", x: 0.4, face: "right" },
      { type: "act", who: "abyssMon", action: "reach" },
      { type: "line", speaker: "narrator", mood: "calm", key: "NM_CH07_31" },
      { type: "cam", to: "low", who: "lava", ms: 300 },
      { type: "enter", who: "subaruMon", x: 0.56, from: "left", face: "right" },
      { type: "act", who: "subaruMon", action: "guard" },
      { type: "strike", by: "abyssMon", on: "subaruMon", move: "slam", strength: 2 },
      { type: "line", speaker: "narrator", mood: "calm", key: "NM_CH07_36" },
      { type: "move", who: "partner", x: 0.29, face: "right" },
      { type: "act", who: "partner", action: "reach" },
      { type: "line", speaker: "narrator", mood: "calm", key: "NM_CH07_39" },
      { type: "knock", from: "partner" },
      { type: "line", speaker: "subaru", mood: "talk", voice: "far", key: "NM_CH07_41" },
      { type: "act", who: "subaruMon", action: "jump" },
      { type: "act", who: "abyssMon", action: "shake" },
      { type: "line", speaker: "narrator", mood: "calm", key: "NM_CH07_44" },
      { type: "line", speaker: "abyss", mood: "talk", key: "NM_CH07_45" },
      { type: "exit", who: "abyssMon", to: "right" },
      { type: "line", speaker: "narrator", mood: "calm", key: "NM_CH07_47" },
      { type: "music", cue: "funny" },
      { type: "exit", who: "lava", to: "left" },
      { type: "move", who: "partner", x: 0.32, face: "right" },
      { type: "line", speaker: "narrator", mood: "calm", key: "NM_CH07_51" },
      { type: "line", speaker: "subaru", mood: "happy", key: "NM_CH07_52" },
      { type: "act", who: "partner", action: "reach" },
      { type: "move", who: "subaruMon", x: 0.66, face: "left" },
      { type: "line", speaker: "narrator", mood: "calm", key: "NM_CH07_55" },
      { type: "line", speaker: "subaru", mood: "talk", key: "NM_CH07_56" },
      { type: "line", speaker: "subaruMon", mood: "calm", key: "NM_CH07_57" },
      { type: "line", speaker: "subaru", mood: "talk", key: "NM_CH07_58" },
      { type: "line", speaker: "narrator", mood: "calm", key: "NM_CH07_59" },
      { type: "line", speaker: "subaru", mood: "talk", key: "NM_CH07_60" },
      { type: "cam", to: "close", who: "subaruMon", ms: 300 },
      { type: "line", speaker: "narrator", mood: "calm", key: "NM_CH07_62" },
      { type: "line", speaker: "partner", mood: "talk", key: "NM_CH07_63" },
      { type: "line", speaker: "subaru", mood: "happy", key: "NM_CH07_64" },
      { type: "line", speaker: "narrator", mood: "calm", key: "NM_CH07_65" },
      { type: "line", speaker: "partner", mood: "talk", voice: "small", key: "NM_CH07_66" },
      { type: "enter", who: "rivalMon", x: 0.18, from: "left", face: "right" },
      { type: "music", cue: "walk" },
      { type: "line", speaker: "aichan", mood: "talk", voice: "phone", key: "NM_CH07_69" },
      { type: "line", speaker: "rival", mood: "talk", key: "NM_CH07_70" },
      { type: "line", speaker: "narrator", mood: "calm", key: "NM_CH07_71" },
      { type: "line", speaker: "subaru", mood: "talk", key: "NM_CH07_72" },
      { type: "line", speaker: "subaruMon", mood: "think", key: "NM_CH07_73" },
      { type: "line", speaker: "subaru", mood: "talk", key: "NM_CH07_74" },
      { type: "choice", key: "NM_C7", options: [{ key: "NM_C7_1", next: "c7_0" }, { key: "NM_C7_2", next: "c7_1" }] },
      { type: "line", speaker: "subaru", mood: "happy", label: "c7_0", key: "NM_CH07_76" },
      { type: "line", speaker: "subaruMon", mood: "talk", key: "NM_CH07_77" },
      { type: "jump", next: "join7" },
      { type: "line", speaker: "subaruMon", mood: "think", label: "c7_1", key: "NM_CH07_79" },
      { type: "line", speaker: "partner", mood: "talk", key: "NM_CH07_80" },
      { type: "wait", ms: 90, label: "join7" },
      { type: "line", speaker: "narrator", mood: "calm", key: "NM_CH07_82" },
      { type: "line", speaker: "aichan", mood: "talk", voice: "phone", key: "NM_CH07_83" },
      { type: "line", speaker: "rival", mood: "talk", key: "NM_CH07_84" },
      { type: "line", speaker: "subaru", mood: "talk", key: "NM_CH07_85" },
      { type: "line", speaker: "subaruMon", mood: "talk", key: "NM_CH07_86" },
      { type: "cam", to: "wide", ms: 300 },
      { type: "line", speaker: "narrator", mood: "calm", key: "NM_CH07_88" },
      { type: "line", speaker: "lava", mood: "talk", key: "NM_CH07_89" },
      { type: "line", speaker: "aichan", mood: "talk", voice: "phone", key: "NM_CH07_90" },
      { type: "end" }
    ]
  },
  // Side stories (first written 2026-10-29 for chapter two): open once chapter two is cleared; never gate the main line.
  "vn1-s1": {
    number: 1, side: true, after: "vn1-c2", titleKey: "S21_TITLE", summaryKey: "S21_SUMMARY", echoKey: "S21_ECHO", reward: { tickets: 1 },
    beats: [
      { type: "bg", id: "town", titleKey: "LOC_TOWN" },
      { type: "enter", who: "residentB", x: 0.78, face: "left" },
      { type: "tag", who: ["residentB"], to: "contestant", quiet: true },
      { type: "enter", who: "partner", x: 0.48, from: "left", face: "right" },
      { type: "bubble", who: "residentB", glyph: "sad" },
      { type: "line", speaker: "residentB", key: "S21_ASK", mood: "sad" },
      { type: "line", speaker: "partner", key: "S21_P1", mood: "happy" },
      { type: "tap", promptKey: "S21_HINT", targets: [{ at: [11, 60] }] },
      { type: "line", speaker: "narrator", key: "S21_F1" },
      { type: "tap", promptKey: "S21_HINT", targets: [{ at: [52, 64] }] },
      { type: "line", speaker: "narrator", key: "S21_F2" },
      { type: "tap", promptKey: "S21_HINT", targets: [{ at: [33, 66] }] },
      { type: "line", speaker: "narrator", key: "S21_F3" },
      { type: "act", who: "partner", action: "cheer" },
      { type: "line", speaker: "partner", key: "S21_P2", mood: "happy" },
      { type: "tag", who: ["residentB"], to: "restore" },
      { type: "line", speaker: "residentB", key: "S21_READ", mood: "happy" },
      { type: "bubble", who: "residentB", glyph: "heart" },
      { type: "line", speaker: "partner", key: "S21_P3", mood: "calm" },
      { type: "end" }
    ]
  },
  "vn1-s2": {
    number: 2, side: true, after: "vn1-c2", titleKey: "S22_TITLE", summaryKey: "S22_SUMMARY", echoKey: "S22_ECHO", reward: { tickets: 1 },
    beats: [
      { type: "bg", id: "plaza", titleKey: "LOC_PLAZA" },
      { type: "enter", who: "partner", x: 0.5, from: "warp", face: "right" },
      { type: "line", speaker: "narrator", key: "S22_N1" },
      { type: "line", speaker: "partner", key: "S22_P1", mood: "sad" },
      { type: "tap", promptKey: "S22_HINT", targets: [{ at: [50, 50] }] },
      { type: "line", speaker: "narrator", key: "S22_STANDS" },
      { type: "tap", promptKey: "S22_HINT", targets: [{ at: [86, 58] }] },
      { type: "line", speaker: "narrator", key: "S22_TERMINAL" },
      { type: "tap", promptKey: "S22_HINT", targets: [{ at: [12, 66] }] },
      { type: "line", speaker: "narrator", key: "S22_FOUND" },
      { type: "enter", who: "neighborB", x: 0.24, from: "left", face: "right" },
      { type: "bubble", who: "neighborB", glyph: "..." },
      { type: "move", who: "partner", x: 0.4, face: "left" },
      { type: "line", speaker: "partner", key: "S22_P2", mood: "calm" },
      { type: "line", speaker: "neighborB", key: "S22_NEI1", mood: "sad" },
      { type: "line", speaker: "partner", key: "S22_P3", mood: "happy" },
      { type: "act", who: "neighborB", action: "cheer" },
      { type: "line", speaker: "neighborB", key: "S22_NEI2", mood: "happy" },
      { type: "end" }
    ]
  },
  ...STORY_VN_PART_TWO_CHAPTERS,
  ...STORY_VN_PART_THREE_CHAPTERS
});

export const STORY_VN_CHAPTER_IDS = Object.freeze(Object.keys(STORY_VN_CHAPTERS));
/** The main line, in order (side stories excluded). */
export const STORY_VN_MAIN_IDS = Object.freeze(STORY_VN_CHAPTER_IDS.filter(id => id !== "chapter1-first-rift" && !STORY_VN_CHAPTERS[id].side && !STORY_VN_CHAPTERS[id].hub));
export const STORY_VN_SIDE_IDS = Object.freeze(STORY_VN_CHAPTER_IDS.filter(id => STORY_VN_CHAPTERS[id].side));
/** Hubs: walkable places (part three's reception hall) that hand out chapters; never claimed. */
export const STORY_VN_HUB_IDS = Object.freeze(STORY_VN_CHAPTER_IDS.filter(id => STORY_VN_CHAPTERS[id].hub));

export const storyVnChapter = id => STORY_VN_CHAPTERS[id] ?? null;
/** `story:vn1:c3` for the main line, `story:vn1:s1` for a side story. */
export const storyVnRewardKey = id => id === "chapter1-first-rift" ? "story:chapter1-first-rift" : `story:vn${STORY_VN_CHAPTERS[id]?.part ?? 1}:${STORY_VN_CHAPTERS[id]?.side ? "s" : "c"}${STORY_VN_CHAPTERS[id]?.number ?? 0}`;
export const storyVnBackground = id => STORY_VN_BACKGROUNDS[id] ?? null;

/**
 * Chapter states from the claimed reward keys: 'cleared' once claimed; 'open'
 * when the gate before it is passed (the first chapter opens once `entryOpen`);
 * otherwise 'locked'. `stageWon(stage)` adds the zones (Owner 2026-12-19, one main line): a chapter then also waits
 * for the stage won just before it (data/storyMainLine.js), and says which one it is.
 */
export function storyVnChapterStates(claimedKeys = [], { entryOpen = true, stageWon = null } = {}) {
  const claimed = new Set(Array.isArray(claimedKeys) ? claimedKeys : []);
  const cleared = id => claimed.has(storyVnRewardKey(id));
  // With the zones in the line, 1-6 opens the first of these chapters whether or not the rift chapter was watched.
  let previousCleared = Boolean(entryOpen) || typeof stageWon === "function";
  const main = STORY_VN_MAIN_IDS.map(id => {
    const chapter = STORY_VN_CHAPTERS[id];
    const stage = typeof stageWon === "function" ? mainLineStageBefore(id) : null;
    const won = stage === null || Boolean(stageWon(stage));
    const state = cleared(id) ? "cleared" : previousCleared && won ? "open" : "locked";
    const lock = state !== "locked" ? null : previousCleared ? "stage" : "previous";
    previousCleared = cleared(id);
    return Object.freeze({ id, number: chapter.number, side: false, state, ...(lock === "stage" ? { stage } : {}), ...(lock ? { lock } : {}) });
  });
  const hubs = STORY_VN_HUB_IDS.map(id => Object.freeze({ id, number: 0, side: false, hub: true,
    state: cleared(STORY_VN_CHAPTERS[id].after) ? "open" : "locked" }));
  // A side story opens once the chapter it follows is cleared.
  const side = STORY_VN_SIDE_IDS.map(id => Object.freeze({ id, number: STORY_VN_CHAPTERS[id].number, side: true,
    state: cleared(id) ? "cleared" : cleared(STORY_VN_CHAPTERS[id].after) ? "open" : "locked" }));
  return Object.freeze([...main, ...side, ...hubs]);
}

/** The structural problems of a chapter (empty when it is playable). */
// Beats an exploration spot may play (the field stays up behind them, so nothing enters or moves on the stage).
export const STORY_VN_SPOT_BEAT_TYPES = Object.freeze(["line", "choice", "file", "fx", "battle", "wait", "jump", "board", "form", "objectives"]);
export const STORY_VN_SPOT_KINDS = Object.freeze(["npc", "inspect", "exit"]);

function checkBeats(problems, id, beats, cast, spot = false) {
  const labels = new Set(beats.map(beat => beat.label).filter(Boolean));
  beats.forEach((beat, index) => {
    const at = `${id}#${index}`;
    if (!STORY_VN_BEAT_TYPES.includes(beat.type)) problems.push(`${at}: type ${beat.type}`);
    if (spot && !STORY_VN_SPOT_BEAT_TYPES.includes(beat.type)) problems.push(`${at}: ${beat.type} inside a spot`);
    if (beat.type === "bg" && !STORY_VN_BACKGROUNDS[beat.id]) problems.push(`${at}: background ${beat.id}`);
    if (["enter", "exit", "move", "act", "bubble"].includes(beat.type) && !cast[beat.who]) problems.push(`${at}: cast ${beat.who}`);
    if (beat.type === "bubble" && !STORY_VN_BUBBLES.includes(beat.glyph)) problems.push(`${at}: bubble ${beat.glyph}`);
    if (beat.type === "fx" && !STORY_VN_FX.includes(beat.kind)) problems.push(`${at}: fx ${beat.kind}`);
    if (beat.type === "tag" && beat.who.some(who => !cast[who])) problems.push(`${at}: tag cast`);
    if (beat.type === "tap" && (!beat.targets?.length || beat.targets.some(t => !(Array.isArray(t.at) || cast[t.who])))) problems.push(`${at}: tap targets`);
    if (beat.type === "battle" && (!beat.presets?.length || !labels.has(beat.win) || !labels.has(beat.lose))) problems.push(`${at}: battle branches`);
    if (beat.type === "jump" && !labels.has(beat.next)) problems.push(`${at}: jump ${beat.next}`);
    if (beat.type === "choice" && beat.options.some(option => !labels.has(option.next))) problems.push(`${at}: choice target`);
    if (beat.type === "explore") {
      if (!STORY_VN_BACKGROUNDS[beat.field]) problems.push(`${at}: field ${beat.field}`);
      const ids = new Set();
      for (const s of beat.spots ?? []) {
        if (ids.has(s.id)) problems.push(`${at}: spot ${s.id} twice`); ids.add(s.id);
        if (!STORY_VN_SPOT_KINDS.includes(s.kind)) problems.push(`${at}: spot ${s.id} kind ${s.kind}`);
        if (!Array.isArray(s.at) || s.at.length !== 2 || s.at.some(v => !(v >= 0 && v <= 100))) problems.push(`${at}: spot ${s.id} at`);
        if (s.kind === "npc" && !cast[s.who]) problems.push(`${at}: spot ${s.id} cast ${s.who}`);
        if (s.next && !labels.has(s.next)) problems.push(`${at}: spot ${s.id} next ${s.next}`);
        checkBeats(problems, `${at}.${s.id}`, s.beats ?? [], cast, true);
      }
      for (const s of beat.spots ?? []) for (const need of [...(s.requires ?? []), ...(s.after ?? [])]) if (!ids.has(need)) problems.push(`${at}: spot ${s.id} needs ${need}`);
      if (!(beat.spots ?? []).some(s => s.end)) problems.push(`${at}: no way out`);
      for (const need of beat.count ?? []) if (!ids.has(need)) problems.push(`${at}: count ${need}`);
    }
  });
}

/** The structural problems of a chapter (empty when it is playable). */
export function validateStoryVnChapter(id, chapter = STORY_VN_CHAPTERS[id], { cast = STORY_VN_CAST, speakers = STORY_VN_SPEAKERS } = {}) {
  const problems = [];
  if (!chapter) return [`${id}: missing`];
  problems.push(...validateStageBeats(chapter.beats, { cast, speakers, moods: STORY_VN_MOODS }));
  checkBeats(problems, id, chapter.beats, cast);
  if (chapter.beats.at(-1)?.type !== "end") problems.push(`${id}: no end`);
  return problems;
}

function* allBeats(beats) {
  for (const beat of beats) {
    yield beat;
    for (const spot of beat.spots ?? []) yield* allBeats(spot.beats ?? []);
  }
}
export function storyVnChapterKeys(id) {
  const chapter = STORY_VN_CHAPTERS[id];
  if (!chapter) return [];
  const keys = new Set([chapter.titleKey, chapter.summaryKey, chapter.echoKey, chapter.recapKey, chapter.teaserKey].filter(Boolean));
  for (const beat of allBeats(chapter.beats)) {
    for (const field of ["key", "titleKey", "subKey", "promptKey", "overwrite", "goalKey", "tamerKey", "tamerLabelKey", "nameKey", "nameLabelKey", "hintKey"]) if (typeof beat[field] === "string") keys.add(beat[field]);
    if (beat.textKey && beat.textKey !== "NM_PARTNER") keys.add(beat.textKey);
    if (beat.type === "file") keys.add(`${beat.key}_BODY`);
    if (beat.type === "line") { const name = STORY_VN_SPEAKERS[beat.speaker]?.nameKey; if (name) keys.add(name); }
    for (const option of beat.options ?? []) keys.add(option.key);
    for (const key of beat.keys ?? []) keys.add(key);
    for (const key of beat.labels ?? []) keys.add(key);
    for (const spot of beat.spots ?? []) for (const field of ["labelKey", "lockedKey", "doneKey"]) if (typeof spot[field] === "string") keys.add(spot[field]);
  }
  return [...keys];
}
