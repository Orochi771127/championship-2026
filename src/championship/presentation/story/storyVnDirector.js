import { isPartnerContact } from "./storyVnPartner.js";
// Story mode director (OWNER_APPROVED_ADAPTATION 2026-11-11): runs one chapter
// of the half-body visual novel beat by beat (data/storyVnCampaign.js) on the
// stage (storyVnStage.js) and the theater chrome (storyVnTheater.js).
//
// The host supplies what the director cannot know: the player's partner, the
// species names, the real auto battle (runBattle) and the first-clear claim.
// Skip / Esc fast-forwards lines until the next decision (a choice, a tap task
// or a battle). Leave aborts: nothing is claimed. The director writes nothing
// itself; the only state change is the host's claim at the end.

import { createStageClock } from "./storyVnFx.js";
import { createStorySound } from "./storyVnAudio.js";
import { stageWords, lettersOf } from "./storyVnKnock.js";
import { nameFadeLevel, STAGE_BEAT_TYPES, validateStageBeats } from "../../data/storyVnStageLanguage.js";
import { STORY_VN_CAST, STORY_VN_SPEAKERS, STORY_VN_BEAT_TYPES, storyVnBackground, storyVnChapter, validateStoryVnChapter } from "../../data/storyVnCampaign.js";
import { storyVnPortrait } from "../../data/storyVnPortraits.js";
import { storyStageText } from "../../text/storyStageText.js";
import { storyVnText } from "../../text/storyVnText.js";
import { createStoryVnStage, guidePortrait } from "./storyVnStage.js";
import { createStoryVnField } from "./storyVnField.js";
import { createStoryVnTheater } from "./storyVnTheater.js";
import { createStoryInsert, warmEventStills } from "./storyVnStills.js";
import { createStoryActs, GROVE_RIVAL } from "./storyVnActs.js";
import { createStoryPanel } from "./storyVnPanel.js";
import { createLunchScene } from "./storyVnLunch.js";

const INTERACTIVE = new Set(["choice", "tap", "battle", "explore", "board"]);

/**
 * The side a speaker's half-body picture comes in from: the one the speaker stands on. Of the
 * bodies on stage the left half speaks from the left and the right half from the right, so two
 * who talk to each other always face each other. `actors` is [{ key, x }], x from 0 to 1.
 */
export function storyVnSide(key, actors, { speaker = key, last = null, lastSide = null } = {}) {
  const row = actors.filter(actor => Number.isFinite(actor.x)).sort((a, b) => a.x - b.x);
  const place = row.findIndex(actor => actor.key === key), middle = (row.length - 1) / 2;
  if (place >= 0 && row.length > 1 && place !== middle) return place < middle ? "left" : "right";
  if (place >= 0 && Math.abs(row[place].x - .5) > .08) return row[place].x < .5 ? "left" : "right";
  if (last === speaker && lastSide) return lastSide;
  // Off stage or dead centre: opposite whoever spoke last.
  return lastSide === "left" || !lastSide && ["partner", "saku", "lord"].includes(speaker) ? "right" : "left";
}

export function createStoryVnDirector({
  doc = globalThis.document, host = doc.body, locale = "zh-Hant", reducedMotion = false, motionPlates = true, guideForm = "cat",
  speciesName = () => "", runBattle = null, claim = null,
  ticker = null, music = null, nameFade = 0, timeScale = 1, stills = {}, output,
  // Optional sound cue and request board rows.
  cue = () => {}, boardItems = null,
  createStage = createStoryVnStage, createTheater = createStoryVnTheater, createField = createStoryVnField
} = {}) {
  let running = null;
  reducedMotion ||= !motionPlates || doc.documentElement?.dataset.motion === "reduced"
    || Boolean(doc.defaultView?.matchMedia?.("(prefers-reduced-motion: reduce)").matches);

  async function play(chapterId, { tamer = "", partner = "", partnerSpecies = null, from = null, nameFade: fade = nameFade } = {}, scene = null) {
    if (running) return { outcome: "busy", chapterId };
    let chapter = scene ?? storyVnChapter(chapterId);
    if (!chapter) return { outcome: "invalid", chapterId, problems: ["missing chapter"] };
    const cast = { ...STORY_VN_CAST, ...scene?.cast }, speakers = { ...STORY_VN_SPEAKERS, ...scene?.speakers };
    let problems = validateStoryVnChapter(chapterId, chapter, { cast, speakers });
    if (problems.length && Array.isArray(chapter.beats)) {
      // Older clients may encounter new stage directions. Keep indices,
      // labels and branching intact, then revalidate the full control flow.
      const readable = b => {
        if (b.type === "explore") return { ...b, spots: b.spots.map(s => ({ ...s, beats: s.beats?.map(readable) })) };
        if (b.type === "together" && Array.isArray(b.beats)) {
          const parts = b.beats.map(readable);
          if (parts.some(c => c.type === "wait") && parts.filter(c => c.type === "line").length <= 1)
            return { ...parts.find(c => c.type === "line") ?? { type: "wait", ms: 0 }, label: b.label };
          return { ...b, beats: parts };
        }
        if (!STORY_VN_BEAT_TYPES.includes(b.type) || (["cam","prop","still"].includes(b.type)
            && validateStageBeats([b], { cast, speakers }).length)) return { type: "wait", ms: 0, label: b.label };
        if (b.type === "line" && validateStageBeats([b], { cast, speakers }).length) {
          const { pose, body, show, beat, ...text } = b;
          return text;
        }
        return b;
      };
      chapter = { ...chapter, beats: chapter.beats.map(readable) };
      problems = validateStoryVnChapter(chapterId, chapter, { cast, speakers });
    }
    if (problems.length) return { outcome: "invalid", chapterId, problems };
    const params = { tamer, partner };
    const t = (key, extra = {}) => {
      const vars = { ...params, ...extra };
      const value = scene?.copy?.[key] ?? storyVnText(key, locale, vars) ?? storyStageText(key, locale, vars);
      if (typeof value === "string") return scene?.copy?.[key] ? value.replace(/\{(\w+)\}/g, (m, k) => vars[k] ?? m) : value;
      return String(key ?? "").replace(/\{(\w+)\}/g, (m, k) => vars[k] ?? m);
    };
    const timeline = createStageClock(doc, timeScale === .25 ? .25 : 1, ticker);
    const theater = createTheater({ clock: timeline, doc, host, text: key => t(key), reducedMotion });
    const audio = createStorySound({ doc, cue, output, music });
    const stage = createStage({ timeline, host: theater.stageHost, doc, reducedMotion, motionPlates, audio, locale, timeScale, stills });
    let fadeLevel = nameFadeLevel(fade);
    const staged = Boolean(scene || chapter.beats.some(b => STAGE_BEAT_TYPES.includes(b.type)));
    if (staged && theater.element) theater.element.dataset.staged = "true";
    const names = new Map();
    // An eaten shield stays blank through the next entrance. Recovered tags
    // follow the scene chronology, independent of the player's save/replays.
    if (chapter.mapNumber > 7 || Number(scene?.stageId?.[0]) > 4 || (scene?.stageId === "4-6" && scene.part === "after")) names.set("subaruMon", t("TAG_SUBARU"));
    if (chapter.mapNumber === 7) names.set("subaruMon", "");
    if (scene?.stageId === "4-6" && scene.part !== "after") names.set("subaruMon", "");
    const returned = { tree: "NM_TREE", sea: "NM_SEA", lava: "NM_LAVA", hawk: "NM_HAWK" };
    for (const [who, key] of Object.entries(returned)) {
      const zone = { tree: 1, sea: 2, lava: 3, hawk: 5 }[who];
      const current = Number(scene?.stageId?.[0]);
      if (current > zone || (scene?.stageId === zone + "-6" && scene.part === "after")
          || chapter.mapNumber >= [0, 2, 4, 7, 11, 13][zone]) names.set(who, t(key));
    }
    if (chapter.mapNumber === 19 || chapter.hub || chapter.request) { names.set("saku", t("NM_SAKU")); names.set("aichan", t("NM_AI")); }
    const samples = new Set();
    const panel = theater.stageHost && doc.defaultView && createStoryPanel({
      doc, host: theater.stageHost, clock: timeline, audio, reduced: reducedMotion, words: params, locale
    });
    panel?.prepare(chapter.beats, samples);
    const acts = theater.stageHost && doc.defaultView && createStoryActs({
      host: theater.stageHost, clock: timeline, stage, chapter, words: params, reduced: reducedMotion
    });
    const hasRice = chapter.beats.some(b => b.type === "write" && b.id === "rice");
    if (hasRice) for (const key of ["noise-wipe", "shell-tap", "knock-palm"]) samples.add(key);
    for (const b of chapter.beats) {
      if (b.type === "still" && ["lights","ming"].includes(b.id)) samples.add("shell-tap");
      if (b.type === "still" && ["candy","signed","writing","knot"].includes(b.id)) samples.add("noise-wipe");
      if (b.type === "strike" || b.type === "still" && b.id === "crown") samples.add("replay-hit");
      if (b.type === "nameBack" || b.type === "knock") samples.add("shell-tap");
      if (b.type === "knock") samples.add(b.from === "player" ? "knock-egg" : "knock-palm");
      if (b.type === "crowd" && ["cheer", "flat"].includes(b.mood)) samples.add(b.mood === "flat" ? "crowd-chant" : "crowd-win");
    }
    if (samples.size) audio.prime(samples);
    const life = new AbortController();
    let skipping = false;
    const tags = new Map(); // cast key -> "contestant" while overwritten
    const choices = [], battles = [];
    let objectiveItems = [];
    let field = null, picked = null;
    const sound = audio.cue;
    let lunch = hasRice && theater.stageHost && doc.createElement ? createLunchScene({
      doc, host: theater.stageHost, clock: timeline, audio, reduced: reducedMotion,
      auto: () => theater.auto, text: t, placeSnow: stage.placeSnow
    }) : null;

    const insert = theater.stageHost && doc.defaultView?.ResizeObserver && createStoryInsert({
      doc, host: theater.stageHost, clock: timeline, audio, reduced: reducedMotion,
      words: params, guideForm
    });
    const stillWarmRelease = theater.stageHost && doc.defaultView
      ? warmEventStills(doc, chapter.beats, theater.stageHost.clientWidth > theater.stageHost.clientHeight, guideForm)
      : null;
    const speciesOf = key => key === "partner" ? partnerSpecies : cast[key]?.species ?? null;
    const castTag = key => {
      if (key === "partner" && fadeLevel > 0) return null;
      if (names.has(key)) return names.get(key);
      if (key === "partner") return null;
      if (tags.get(key) === "contestant") return t("CONTESTANT");
      const tagKey = cast[key]?.tagKey;
      return tagKey ? t(tagKey) : null;
    };
    function fastForward(on) {
      skipping = Boolean(on);
      if (skipping) { panel?.close(); insert?.close(); lunch?.skip(); stage.finishBeat?.(); audio.stop(); }
      theater.setFastForward(skipping);
    }
    // The six painted lamps replace entrances and exits on the hidden stage.
    // Settle the cast underneath without adding a second walk or step sound.
    const instant = () => skipping || reducedMotion || insert?.id === "lights";
    function guard() { if (life.signal.aborted) throw new DOMException("story aborted", "AbortError"); }
    // Every wait on the player races Leave, so a tap that never comes cannot hold the chapter open.
    const aborted = new Promise((_, reject) => life.signal.addEventListener("abort", () => reject(new DOMException("story aborted", "AbortError")), { once: true }));
    aborted.catch(() => {});
    const until = promise => Promise.race([promise, aborted]);
    const pause = ms => until(stage.pause ? stage.pause(ms) : timeline.play(ms));

    let lastSide = null, lastSpeaker = null, showReady = false, dark = false;
    function faceOf(beat) {
      const speaker = speakers[beat.speaker];
      if (beat.nameKey || !speaker?.cast || dark || (beat.speaker === "lord" && (chapter.mapNumber === 16 || scene?.stageId === "6-6" && scene.part === "before"))) return null;
      const key = beat.alt && speaker.alt ? speaker.alt : speaker.cast;
      if (key === "aichan") return { guide: guideForm || "cat" };
      if (key === "partner") return partnerSpecies == null ? null : { species: partnerSpecies, partner: true };
      const art = storyVnPortrait(speaker.art ?? cast[key]?.art ?? beat.speaker, beat.mood, guideForm, undefined, beat.pose);
      const species = speciesOf(key);
      return art || species != null ? { art, species, trainer: speaker.tamer } : null;
    }
    function prepare(beats, i) {
      if (!stage.prepare || skipping || lunch?.visible || insert?.id) return;
      const upcoming = [];
      for (let j = i; j < beats.length && upcoming.length < 3; j++) {
        const b = beats[j];
        if (["bg", "choice", "jump", "explore", "end"].includes(b.type)) break;
        const line = b.type === "together" ? b.beats.find(c => c.type === "line") : b;
        if (line?.type !== "line") continue;
        const who = faceOf(line);
        if (who) upcoming.push({ who, mood: line.mood });
      }
      stage.prepare(upcoming);
    }
    function clearFaces() {
      stage.setBust("left", null); stage.setBust("right", null);
      stage.speaking(null);
      lastSpeaker = lastSide = null;
    }
    async function line(beat) {
      const speaker = speakers[beat.speaker];
      if (!speaker) return;
      if (beat.beat && !skipping) { theater.hideBox(); await pause(beat.beat); guard(); }
      if (insert?.id === "writing" || insert?.id === "signed" || insert?.id === "candy") {
        insert.hideForContact(isPartnerContact(beat.key));
      }
      if (beat.key === "NM_ST1_1_AFTER_05" && !stage.has("groveRival")) {
        await until(stage.enter("groveRival", { species: GROVE_RIVAL, spec: {}, x:.24, face:"right", instant:instant() }));
      }
      const narrator = beat.speaker === "narrator";
      if (theater.element) theater.element.dataset.lineKey = beat.key ?? "";
      stage.newLine?.();
      if (chapter.mapNumber === 16 && beat.key && !skipping) {
        stage.archive?.(beat.key, guidePortrait(guideForm).src,
          storyVnPortrait("saku", "talk", guideForm, undefined, "palm").src, t("FORM_TAMER"));
      }
      // The dragon and the lord separate in the art, without a spoken explanation.
      if (beat.illustratedOnly) {
        stage.clearPicture?.();
        showReady = false;
        return;
      }
      // The two names meet in silence. Keep the original line in the log.
      if (beat.key === "NM_CH19_97") {
        theater.remember?.({name:"",text:t(beat.key)});
        if (!skipping) await pause(1450);
        insert?.afterLine(beat.key);
        return;
      }
      if (insert?.id === "writing" && ["NM_CH12_49","NM_CH12_52"].includes(beat.key)) {
        theater.hideBox();
        await until(insert.write(beat.key));
        guard();
      }
      if (narrator && beat.show && showReady && !acts?.has(beat.key)) {
        theater.hideBox(); clearFaces();
        const text = t(beat.key ?? beat.text);
        theater.remember?.({ name: "", text });
        if (theater.element) theater.element.dataset.performed = beat.key;
        if (!skipping) await pause(Math.max(930, Math.min(text.length * 68, 1800)));
        if (theater.element) delete theater.element.dataset.performed;
        stage.clearPicture?.(); insert?.afterLine(beat.key); showReady = false;
        return;
      }
      const castKey = beat.alt && speaker.alt ? speaker.alt : speaker.cast;
      const who = beat.key === "NM_CH02_21" || beat.key === "NM_ST1_6_BEFORE_08" || lunch?.visible || insert?.id ? null : faceOf(beat);
      const side = storyVnSide(castKey, (stage.keys?.() ?? []).map(key => ({ key, x: stage.xOf?.(key) })),
        { speaker: beat.speaker, last: lastSpeaker, lastSide });
      if (!skipping && !narrator && who) {
        stage.setBust(side, who, { key: castKey, speaker: beat.speaker, mood: beat.mood ?? "calm", pose: beat.pose, body: beat.body });
        lastSide = side; lastSpeaker = beat.speaker;
      } else if (!narrator || dark) clearFaces();
      const onStage = castKey && stage.has(castKey);
      // A speaker whose name plate is overwritten speaks as "【contestant】".
      const overwritten = castKey && tags.get(castKey) === "contestant";
      const name = narrator ? "" : beat.nameKey ? t(beat.nameKey) : overwritten ? t("CONTESTANT")
        : !speaker.tamer && castKey !== "aichan" && (castKey !== "subaruMon" || names.get(castKey)) && names.has(castKey) ? names.get(castKey) : t(speaker.nameKey);
      const species = castKey && castKey !== "aichan" ? speciesOf(castKey) : null;
      const caption = speaker.tamer && species !== null ? t("VN_PARTNER_OF", { name: speciesName(species) }) : "";
      for (const s of ["left", "right"]) stage.bustMood(s, { active: !narrator && !!who && s === side, mood: beat.mood ?? "calm" });
      stage.speaking(onStage && !speaker.tamer && !dark ? castKey : null);
      if (onStage && !who && !skipping && !lunch?.visible && !insert?.id) {
        if (beat.mood === "shock") stage.bubble(castKey, "!");
        else if (beat.mood === "angry") stage.bubble(castKey, "anger");
      }
      if (acts?.has(beat.key) && narrator) clearFaces();
      const pluck = beat.key === "NM_ST1_SHADOW";
      if (!skipping && !pluck) acts?.open(beat.key);
      if (!skipping && !isPartnerContact(beat.key) && beat.key !== "NM_CH02_60") panel?.open(beat.key, narrator ? lastSide ?? side : side);
      if (!skipping && !narrator) audio.voice?.(beat.speaker, beat.mood);
      const spoken = theater.say({ name, sub: caption, side, faction: speaker.faction ?? "", narrator,
        text: t(beat.key ?? beat.text), overwrite: beat.overwrite ? t(beat.overwrite) : null,
        voice: beat.voice, blank: !narrator && !name, nameFade: !beat.nameKey && beat.speaker === "partner" ? fadeLevel : 0 });
      // say() replaces the live text. Even an instant pluck must follow that write.
      if (!skipping && pluck) acts?.open(beat.key, () => {
        const text = t("NM_ST1_1_PLUCK");
        theater.remember({ name: "", text });
        theater.element.querySelector(".cm-sr-only[aria-live]")?.append(" " + text);
      });
      await until(spoken);
      acts?.close();
      panel?.close();
      stage.clearPicture?.();
      insert?.afterLine(beat.key);
      // The shield enters anonymously. Subaru calls it by name from below the podium.
      if (chapter.mapNumber === 7 && beat.speaker === "subaru" && names.get("subaruMon") === "") {
        names.set("subaruMon", t("TAG_SUBARU"));
        await stage.setTag("subaruMon", t("TAG_SUBARU"), { instant: true });
      }
    }

    async function battle(beat) {
      fastForward(false);
      theater.hideBox(); clearFaces();
      await until(theater.battleBanner({ title: t(beat.titleKey), go: t("VN_BATTLE_GO") }));
      guard();
      let result = null;
      // A host with no battle at all (a preview) reads the beat as before; the game always has one.
      if (typeof runBattle !== "function") { battles.push({ presets: [...beat.presets], played: false, won: null }); return beat.win; }
      // WAVE_RUN_20261118: the node is a run of waves (encounterId names it so a retry resumes the same run). A battle
      // that could not start or was left is never a win: retry it, or go back (the chapter ends with no clear and no
      // first-clear reward). Only a fought win or loss takes its authored branch.
      for (;;) {
        theater.setHidden(true);
        try { result = await until(runBattle({ presetIndices: beat.presets, encounterId: `${chapterId}:${beat.presets.join("-")}`, signal: life.signal })); }
        catch (error) { if (error?.name === "AbortError") throw error; result = null; }
        finally { if (!life.signal.aborted) theater.setHidden(false); }
        guard();
        if (result?.ok) break;
        const option = await until(theater.choose({ prompt: t("VN_BATTLE_FAILED"), options: [t("VN_BATTLE_RETRY"), t("VN_BATTLE_BACK")] }));
        guard();
        if (option !== 0) {
          battles.push({ presets: [...beat.presets], played: false, won: null });
          try { result?.abandon?.(); } catch { /* the run is closed by the host either way */ }
          life.abort();
          guard();
        }
      }
      battles.push({ presets: [...beat.presets], played: true, won: Boolean(result.won) });
      await until(theater.toast(t(result.won ? "VN_BATTLE_WON" : "VN_BATTLE_LOST"), 1200));
      return result.won ? beat.win : beat.lose;
    }

    async function tap(beat) {
      fastForward(false);
      theater.hideBox(); clearFaces();
      theater.prompt(t(beat.promptKey, { n: 0, total: beat.targets.length }));
      for (const [index, target] of beat.targets.entries()) {
        guard();
        theater.prompt(t(beat.promptKey, { n: index, total: beat.targets.length }));
        const label = beat.labels?.[index] ? t(beat.labels[index]) : t("VN_TAP");
        const handle = stage.tapTarget(target, { label, avoidActors: true, signal: life.signal });
        const hit = await until(handle.done);
        if (!hit) guard();
        if (beat.restore && target.who) { tags.delete(target.who); await stage.setTag(target.who, castTag(target.who), { instant: instant(), state: "restored" }); }
        else stage.fx("flash");
      }
      theater.prompt(null);
    }

    // ---- exploration (storyVnField.js): walk the partner, talk to people, look at things ----
    const castName = key => {
      const speaker = Object.values(speakers).find(s => s.cast === key && s.nameKey);
      return speaker ? t(speaker.nameKey) : castTag(key) ?? "";
    };
    function spotState(spot, done) {
      if (spot.untilDone && done.has(spot.id)) return "hidden";
      if (spot.after && !spot.after.every(id => done.has(id))) return "hidden";
      if (done.has(spot.id) && !spot.repeat) return "done";
      return spot.goal && (spot.requires ?? []).every(id => done.has(id)) ? "goal" : "open";
    }
    async function explore(beat) {
      fastForward(false);
      theater.hideBox(); stage.setBust("left", null); stage.setBust("right", null);
      const plate = storyVnBackground(beat.field);
      if (!field) field = createField({ host: stage.fieldHost?.() ?? theater.stageHost, doc, reducedMotion,
        ground: theater.stageHost, directionLabel: side => t(side === "left" ? "FIELD_LEFT" : "FIELD_RIGHT") });
      stage.clearActors();
      stage.resetForeground?.(); field.hidden(false); stage.walking?.(true);
      // castTag covers the tag key, a name the scene has given and the contestant tag; an overwritten name shows as is.
      const spotLabel = spot => spot.labelKey ? t(spot.labelKey) : spot.who === "aichan" ? castName("aichan") : spot.who
        ? (cast[spot.who]?.overwritten ? castName(spot.who) : castTag(spot.who) || castName(spot.who)) : "";
      await field.open({ id: beat.field, src: plate?.src, walk: plate?.walk ?? beat.walk }, {
        partnerSpecies, start: (beat.start ?? [30, 86]).map(v => v / 100),
        spotList: beat.spots.map(spot => ({
          id: spot.id, kind: spot.kind, at: spot.at, again: Boolean(spot.repeat || spot.doneKey), follow: spot.follow, finishAt: spot.finishAt, face: spot.face, reach: spot.reach,
          // A tagged figure is labelled as on the stage: a tamer's partner reads 「歐蘭的拍檔」, not the tamer (Owner
          // 2026-12-21). Untagged ones (Ai-chan) keep their speaker name, as the dialogue plate shows it.
          label: spotLabel(spot), litLabel: spot.lamp ? t("P3R6_F") : null,
          species: spot.who && spot.who !== "aichan" ? speciesOf(spot.who) : null,
          image: spot.who === "aichan" ? guidePortrait(guideForm || "cat").src : null, height: spot.who === "aichan" ? 0.3 : spot.height
        }))
      });
      guard();
      if (beat.titleKey) theater.location(t(beat.titleKey));
      const done = new Set();
      const counted = beat.count ?? [];
      const refresh = () => { for (const spot of beat.spots) field.setSpotState(spot.id, spotState(spot, done)); };
      const goal = () => {
        const n = counted.filter(id => done.has(id)).length;
        // Only advance the prompt when the last inspection unlocks a separate destination.
        if (n > 0 && n === counted.length) {
          const next = beat.spots.find(s => s.end && s.after?.length && spotState(s, done) === "goal");
          if (next && spotLabel(next)) return n + "/" + counted.length + "  →  " + spotLabel(next);
        }
        return beat.goalKey ? t(beat.goalKey, { n, total: counted.length }) : null;
      };
      refresh();
      for (;;) {
        guard();
        theater.prompt(goal());
        const id = await until(new Promise(resolve => field.listen({ onSpot: resolve })));
        field.pause(true); theater.prompt(null);
        const spot = beat.spots.find(entry => entry.id === id);
        if (!spot || (done.has(id) && !spot.repeat && !spot.doneKey)) continue;
        sound(spot.kind === "npc" ? "talk" : spot.kind === "exit" ? "step" : "discover");
        if (!(spot.requires ?? []).every(need => done.has(need))) {
          await line({ speaker: spot.lockedSpeaker ?? "partner", key: spot.lockedKey ?? "FIELD_NOT_YET", mood: "think" });
        } else if (done.has(spot.id) && spot.doneKey) {
          await line({ speaker: spot.doneSpeaker ?? "partner", key: spot.doneKey, mood: "calm" });
        } else {
          if (spot.beats?.length) await run(spot.beats);
          if (picked) return null;
          // The last stop hands its things on to the scene that follows.
          if (!spot.end) stage.putAway?.();
          done.add(spot.id);
          const next = beat.spots.find(s => s.follow === spot.id);
          if (next || spot.finishAt) await until(field.hop?.(spot.id, next?.at ?? spot.finishAt) ?? Promise.resolve());
          if (spot.end) { theater.hideBox(); stage.setBust("left", null); stage.setBust("right", null); field.hidden(true); stage.walking?.(false); return spot.next ?? null; }
        }
        theater.hideBox(); stage.setBust("left", null); stage.setBust("right", null);
        refresh();
      }
    }
    async function board() {
      fastForward(false);
      sound("choice");
      const items = typeof boardItems === "function" ? boardItems() : [];
      return until(theater.board({ title: t("BOARD_TITLE"), close: t("BOARD_CLOSE"), items }));
    }

    async function nameEvent(beat) {
      const key = beat.who, eat = beat.type === "nameEat";
      const original = names.get(key) ?? (key === "partner" ? partner : castTag(key) || castName(key));
      const resolved = t(beat.textKey);
      const recovered = beat.textKey === "NM_PARTNER" ? partner
        : resolved === beat.textKey ? original || castName(key) : resolved;
      const chars = lettersOf(original);
      // The first missing stroke must not erase a one-character player name.
      const partial = key === "partner" && beat.letters != null && fadeLevel < 4;
      const after = !eat ? recovered : partial ? original
        : chars.slice(0, Math.max(0, chars.length - (beat.letters ?? chars.length))).join("");
      theater.hideBox(); stage.setBust("left", null); stage.setBust("right", null);
      if (eat) {
        const [text, , name] = stageWords(locale);
        theater.remember?.({ name, text });
        audio.hush();
      }
      await stage.setTag(key, "", { instant: true, state: "blank" });
      if (!skipping) await until(stage.nameEvent?.({ ...beat, text: eat ? original : recovered }));
      guard();
      names.set(key, after); tags.delete(key);
      if (key === "partner") fadeLevel = eat ? after ? Math.min(4, fadeLevel + 1) : 5 : 0;
      await stage.setTag(key, partial ? null : after, { instant: true, state: after ? "restored" : "blank" });
    }

    // The only reader inside a group runs alongside its siblings. A nested
    // run must never re-enter the jump/choice loop or replay a group member.
    async function perform(b) {
      if (b.type === "line") { await line(b); return true; }
      if (b.type === "prop") {
        // These are objects inside the old film, not things lying on the archive floor.
        if (chapter.mapNumber === 16 && (field && !field.element.hidden || b.recorded)) return true;
        if (lunch && ["lunch", "egg"].includes(b.id)) {
          clearFaces();
          const shown = await lunch.prop(b, skipping);
          if (b.do === "hide") { lunch.dispose(); lunch = null; }
          return shown;
        }
        if (insert?.id === "lights" && b.id === "lamp" && b.do === "show") return insert.lamp(b);
        const caption = b.roster != null
          ? ["NM_TREE", "NM_SEA", "NM_LAVA", "TAG_SUBARU", "NM_HAWK", "NM_SAKU"]
            .map((key, i) => i < b.roster ? t(key) : "＿").join(" · ")
          : b.captionKey ? t(b.captionKey) : "";
        if (caption && !skipping) theater.location(caption);
        const roster = b.roster ? { guide: guidePortrait(guideForm).src, names: caption.split(" · "), active: b.roster } : null;
        const shown = await stage.prop?.({ ...b, roster, signature: params.tamer, chapter: chapter.mapNumber, stageId: chapter.stageId }, skipping);
        if (caption && !skipping) await pause(b.roster != null ? 1600 : 1100);
        if (caption) theater.location(null);
        return Boolean(shown);
      }
      const present = stage.has(b.who);
      stage.dropBustOf(b.who);
      if (b.type === "move") await stage.move(b.who, b.x, { lift: b.lift, ms: b.ms, instant: instant(), face: b.face ?? null });
      else if (b.type === "act") {
        if (staged && !instant() && ["guard", "reach"].includes(b.action)) sound("step");
        await stage.act(b.who, b.action, { holdAt: b.holdAt, face: b.face ?? null, instant: instant() });
      }
      return present;
    }

    async function run(beats) {
      const index = new Map(beats.map((beat, i) => [beat.label, i]).filter(([label]) => label));
      let i = from && index.has(from) ? index.get(from) : 0;
      // Starting mid-chapter (review): the scene that beat stands in comes up first.
      const priorPlate = i > 0 ? beats.slice(0, i).reverse().find(beat => beat.type === "bg") : null;
      if (priorPlate) { await stage.setPlate(priorPlate.id, { instant: true, view: priorPlate.view }); theater.location(priorPlate.titleKey ? t(priorPlate.titleKey) : null); }
      while (i < beats.length) {
        guard();
        if (i === scene?.afterIndex) fadeLevel = nameFadeLevel(scene.afterFade);
        const beat = beats[i];
        if (skipping && INTERACTIVE.has(beat.type)) fastForward(false);
        let next = null;
        if (theater.element) theater.element.dataset.beat = beat.type;
        if (beat.type === "line" || beat.type === "together" || beat.type === "enter") prepare(beats, i);
        if (staged && ["cam", "enter", "exit", "move", "act", "prop", "cutin", "still", "together"].includes(beat.type)) theater.hideBox();
        if (["cam", "enter", "exit", "cutin", "still"].includes(beat.type)) clearFaces();
        if (beat.type === "line" && !beat.show || beat.type === "wait" && beat.ms === 0) showReady = false;
        switch (beat.type) {
          case "cam": {
            const ms = instant() ? 0 : beat.ms ?? 365;
            await until(stage.cam?.(beat.to, beat.who, ms));
            break;
          }
          case "light":
            dark = beat.to === "off";
            if (dark) clearFaces();
            await until(stage.light?.(beat.to, instant() ? 0 : beat.ms ?? 365)); break;
          case "weather": stage.weather?.(beat.kind, beat.level); break;
          case "crowd": stage.crowd?.(beat.mood, skipping); break;
          case "music": audio.score(beat.cue); break;
          case "strike":
            stage.cam?.("two", null, 0);
            theater.hideBox(); stage.setBust("left", null); stage.setBust("right", null);
            await until(stage.strike?.(beat, skipping)); break;
          case "cutin": case "still":
            showReady = false;
            if (beat.id === "cover" && !skipping) {
              // Let the player see who jumps in before the hand closes on the tag.
              await until(stage.act("partner", "jump", { face:"left", instant:instant() }));
            }
            if (lunch && beat.id === "lunch") {
              await until(lunch.still(skipping, beat.ms));
              break;
            }
            if (!skipping) {
              if (beat.type === "still" && insert?.supports(beat.id) && !Object.hasOwn(stills,beat.id)) {
                showReady = await until(insert.open(beat));
                break;
              }
              const shown = stage.picture?.({ ...beat, text: beat.text ? t(beat.text) : "" }, speciesOf(beat.who));
              if (shown) {
                showReady = true;
                await pause(beat.ms ?? 380);
                showReady = stage.pictureReady?.() ?? true;
                if (beats[i+1]?.type !== "line" || beat.id === "knot") stage.clearPicture?.();
              }
            }
            break;
          case "nameEat": case "nameBack":
            await nameEvent(beat); showReady = stage.has(beat.who); break;
          case "write":
            theater.hideBox(); clearFaces();
            await until(lunch?.write(t(beat.promptKey), skipping));
            break;
          case "knock":
            // The initiating knock and the answer are a pair, even on Skip.
            if (beat.from === "player" || beats[i + 1]?.from === "player") fastForward(false);
            if (!skipping) {
              theater.hideBox(); stage.setBust("left", null); stage.setBust("right", null);
              await until(stage.signal?.(beat.from, beat.promptKey ? t(beat.promptKey) : beat.prompt ? t(beat.prompt) : "",
                beats[i - 1]?.type === "knock" && beats[i - 1].from === "partner",
                beat.promptKey === "NM_ST6_6_DEFEAT_15" ? () => audio.hush() : null));
            }
            break;
          case "bg": {
            if (chapterId === "vn3-c6" && beat.id === "lobby") fastForward(false);
            insert?.close();
            dark = showReady = false; lastSide = lastSpeaker = null;
            field?.hidden(true); stage.walking?.(false);
            if (!beat.keep) stage.clearActors();
            theater.hideBox();
            stage.setBust("left", null); stage.setBust("right", null);
            const roster = new Set(stage.keys?.() ?? []), live = new Set(roster);
            let peak = live.size;
            for (let j=i+1; j<beats.length; j++) {
              const cue = beats[j];
              if (cue.type === "bg") break;
              if (cue.type === "enter") { roster.add(cue.who); live.add(cue.who); }
              if (cue.type === "exit") live.delete(cue.who);
              peak = Math.max(peak, live.size);
            }
            const species = [...roster].map(speciesOf);
            if (beats.some(b => b.key === "NM_ST1_1_BEFORE_06" ||
                b.beats?.some(line => line.key === "NM_ST1_1_AFTER_05"))) {
              species.push(GROVE_RIVAL);
              peak = Math.max(peak, 2);
            }
            await until(stage.frameCast?.(species, peak));
            await stage.setPlate(beat.id, { cut: beat.cut ?? "fade", instant: instant(), view: beat.view });
            theater.location(beat.titleKey ? t(beat.titleKey) : null);
            break;
          }
          case "enter": {
            const spec = beat.who === "aichan" ? { ...cast.aichan, form: guideForm } : cast[beat.who]?.art
              ? { ...cast[beat.who], portrait: storyVnPortrait(cast[beat.who].art, "talk", guideForm) } : cast[beat.who];
            if (staged && !instant() && ["left", "right"].includes(beat.from)) sound("step");
            await until(stage.enter(beat.who, { species: speciesOf(beat.who), spec, lift: beat.lift, rig: beat.rig, x: beat.x, from: beat.from ?? null, face: beat.face ?? "left", tag: castTag(beat.who), instant: instant() }));
            if ((spec.blank && !names.has(beat.who)) || names.get(beat.who) === "") await stage.setTag(beat.who, "", { state: "blank", instant: true });
            break;
          }
          case "exit": {
            stage.dropBustOf(beat.who);
            const nextActor = beats[i + 1];
            if (beat.who === "lord" && nextActor?.type === "enter" && nextActor.who === "saku" && stage.reveal) {
              const spec = { ...cast.saku, portrait: storyVnPortrait("saku", "calm", guideForm) };
              await until(stage.reveal("lord", spec, instant())); i++;
            } else await stage.exit(beat.who, beat.to ?? "warp", { instant: instant() });
            break;
          }
          case "move": case "act": case "prop": case "together": {
            const group = beat.type === "together" ? beat.beats : [beat];
            showReady = (await until(Promise.all(group.map(perform)))).every(Boolean);
            break;
          }
          case "bubble": if (!skipping) stage.bubble(beat.who, beat.glyph); break;
          case "line": await line(beat); break;
          // Silent close-ups own their motion and exit just like a spoken line.
          case "mime": {
            if (skipping) break;
            const key = beat.cue;
            theater.hideBox(); clearFaces(); stage.newLine?.();
            insert?.hideForContact(isPartnerContact(key));
            if (key === "MV_CH12_56" && insert?.id === "writing") await until(insert.write(key));
            acts?.open(key);
            if (!isPartnerContact(key)) panel?.open(key, lastSide ?? "left");
            // A silent beat stays until its motion has played out (a contact close-up runs 1.7 s), never less than 1.2 s.
            await pause(Math.max(1200, acts?.msOf?.(key) ?? 0));
            acts?.close(); panel?.close(); insert?.afterLine(key); stage.clearPicture?.();
            showReady = false;
            break;
          }
          case "choice": {
            if (staged) { stage.speaking(null); stage.setBust("left", null); stage.setBust("right", null); }
            sound("choice");
            const option = await until(theater.choose({ prompt: t(beat.key), options: beat.options.map(entry => t(entry.key)) }));
            choices.push({ key: beat.key, option: beat.options[option].key });
            next = beat.options[option].next;
            break;
          }
          case "fx":
            if (beat.kind === "warning") { sound("warning"); await until(theater.warning({ title: t("WARNING"), sub: t(beat.subKey) })); }
            else stage.fx(beat.kind, { on: beat.on !== false });
            if (beat.kind === "resonance" && !instant()) await pause(900);
            break;
          case "file": await until(theater.card({ title: t(beat.key), body: t(`${beat.key}_BODY`), close: t("FILE_CLOSE") })); break;
          case "form":
            // The entry form; a beat may fill other rows (part three: Ai-chan signs as the receptionist).
            await until(theater.form({ title: t(beat.titleKey ?? "FORM_TITLE"), tamerLabel: t(beat.tamerLabelKey ?? "FORM_TAMER"), tamer: beat.tamerKey ? t(beat.tamerKey) : tamer,
              partnerLabel: t(beat.nameLabelKey ?? "FORM_PARTNER"), partner: beat.nameKey ? t(beat.nameKey) : partner, hint: t(beat.hintKey ?? "FORM_HINT"), done: t("FORM_DONE") }));
            break;
          case "tag":
            for (const who of beat.who) {
              if (beat.to === "contestant") tags.set(who, "contestant"); else tags.delete(who);
              await stage.setTag(who, castTag(who), { glitch: !beat.quiet, instant: instant(), state: beat.to === "contestant" ? "overwritten" : "restored" });
            }
            break;
          case "tap": stage.cam?.("wide", null, 0); await tap(beat); break;
          case "objectives":
            if (beat.keys) objectiveItems = beat.keys.map(key => t(key));
            theater.objectives({ title: t("OBJ_TITLE"), items: objectiveItems, done: beat.done ?? 0 });
            break;
          case "battle": next = await battle(beat); break;
          case "explore": next = await explore(beat); if (picked) return; break;
          case "board": { const pick = await board(); if (pick) { picked = pick; return; } break; }
          case "wait": if (!skipping) await pause(beat.ms); break;
          case "jump": next = beat.next; break;
          case "end": return;
          default: break;
        }
        i = next ? index.get(next) : i + 1;
      }
    }

    const label = chapter.hub ? t("P3H_TITLE") : chapter.side ? t("VN_SIDE_LABEL") : t("VN_CHAPTER_NUM", { n: chapter.mapNumber });
    running = { chapterId, theater, stage, life, field: () => field };
    theater.open({
      label: scene?.title ?? (chapter.hub ? t(chapter.titleKey) : `${label}　${t(chapter.titleKey)}`),
      onAdvance: () => lunch?.advance() || stage.finishBeat?.(),
      onLog: open => stage.hold?.(open),
      onSkip: () => { if (!skipping) fastForward(true); },
      onQuit: () => life.abort()
    });
    let outcome = "completed";
    try {
      if (!scene && !from && !chapter.hub) await until(theater.titleCard({ kicker: label, title: t(chapter.titleKey), sub: chapter.recapKey ? t(chapter.recapKey) : "" }));
      await run(chapter.beats);
      guard();
      if (scene) return { outcome: "completed", chapterId, log: theater.log() };
      if (chapter.hub) {
        fastForward(false);
        return picked ? { outcome: "picked", chapterId, pick: picked, log: theater.log() } : { outcome: "left", chapterId, log: theater.log() };
      }
      fastForward(false);
      theater.hideBox(); theater.objectives({ items: [] });
      const reward = (typeof claim === "function" ? await claim(chapterId) : null) ?? null;
      const lines = [];
      if (chapterId === "vn3-c6") {
        await until(theater.titleCard({ title: t("VN_FIN"), art: "assets/production/story/finale/counter.webp", ms: 1600 }));
        return { outcome: "completed", chapterId, choices, battles, reward, log: theater.log() };
      }
      if (reward?.granted) lines.push(`${t(chapter.side ? "VN_SIDE_REWARD" : "VN_REWARD")}　${t("VN_REWARD_TICKETS", { n: reward.granted })}`);
      else if (reward?.claimedBefore) lines.push(t("VN_REWARD_DONE"));
      for (const extra of reward?.lines ?? []) lines.push(extra);
      if (chapter.teaserKey) lines.unshift(t(chapter.teaserKey));
      sound("clear");
      await Promise.race([
        theater.clearCard({ kicker: t("VN_CLEAR"), title: t(chapter.titleKey), echo: t(chapter.echoKey), lines, back: t("VN_BACK") }),
        new Promise(resolve => life.signal.addEventListener("abort", resolve, { once: true }))
      ]);
      return { outcome: "completed", chapterId, choices, battles, reward, log: theater.log() };
    } catch (error) {
      outcome = error?.name === "AbortError" ? "aborted" : "failed";
      if (outcome === "failed") console.warn(`STORY_VN_FAILED: ${error?.message ?? error}`);
      return { outcome, chapterId, choices, battles, log: theater.log() };
    } finally {
      stillWarmRelease?.(); acts?.dispose(); panel?.dispose(); insert?.close(); lunch?.dispose(); audio.dispose(); field?.dispose(); theater.close(); stage.dispose(); theater.dispose(); timeline.dispose();
      running = null;
    }
  }

  return Object.freeze({
    play: (id, options) => play(id, options),
    // A self-contained performance has no claim, bond, title card or chapter unlock.
    playScene(scene, options) {
      const spec = Array.isArray(scene) ? { beats: scene } : scene;
      const beats = spec?.beats;
      if (!Array.isArray(beats)) return Promise.resolve({ outcome: "invalid", problems: ["missing beats"] });
      return play(spec.id ?? "scene", options, beats.at(-1)?.type === "end" ? spec
        : { ...spec, beats: [...beats, { type: "end" }] });
    },
    get isPlaying() { return Boolean(running); },
    /** Loopback QA: the live chapter's state. */
    state() {
      if (!running) return null;
      const field = running.field();
      return { chapterId: running.chapterId, portraits: running.stage.portraitStats?.(), actors: running.stage.keys(), left: running.stage.bustKey("left"), right: running.stage.bustKey("right"), log: running.theater.log().length,
        field: field && !field.element.hidden ? { at: field.position(), state: field.element.dataset.state } : null };
    },
    /** Loopback QA: walk to an exploration spot and use it, as a tap would. */
    spot(id) { return running?.field()?.activate(id) ?? null; },
    stop() { running?.life.abort(); }
  });
}
