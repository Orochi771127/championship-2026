// Story mode director (OWNER_APPROVED_ADAPTATION 2026-11-11): runs one chapter
// of the half-body visual novel beat by beat (data/storyVnCampaign.js) on the
// stage (storyVnStage.js) and the theater chrome (storyVnTheater.js).
//
// The host supplies what the director cannot know: the player's partner, the
// species names, the real auto battle (runBattle) and the first-clear claim.
// Skip / Esc fast-forwards lines until the next decision (a choice, a tap task
// or a battle). Leave aborts: nothing is claimed. The director writes nothing
// itself; the only state change is the host's claim at the end.

import { createStorySound } from "./storyVnAudio.js";
import { stageWords, lettersOf } from "./storyVnKnock.js";
import { nameFadeLevel, STAGE_BEAT_TYPES } from "../../data/storyVnStageLanguage.js";
import { STORY_VN_CAST, STORY_VN_SPEAKERS, storyVnBackground, storyVnChapter, validateStoryVnChapter } from "../../data/storyVnCampaign.js";
import { storyVnPortrait } from "../../data/storyVnPortraits.js";
import { storyStageText } from "../../text/storyStageText.js";
import { storyVnText } from "../../text/storyVnText.js";
import { createStoryVnStage, guidePortrait } from "./storyVnStage.js";
import { createStoryVnField } from "./storyVnField.js";
import { createStoryVnTheater } from "./storyVnTheater.js";

const INTERACTIVE = new Set(["choice", "tap", "battle", "explore", "board"]);

export function createStoryVnDirector({
  doc = globalThis.document, host = doc.body, locale = "zh-Hant", reducedMotion = false, motionPlates = true, guideForm = "cat",
  speciesName = () => "", runBattle = null, claim = null,
  music = null, nameFade = 0, timeScale = 1, stills = {}, output,
  // Optional sound cue and request board rows.
  cue = () => {}, boardItems = null,
  createStage = createStoryVnStage, createTheater = createStoryVnTheater, createField = createStoryVnField
} = {}) {
  let running = null;
  reducedMotion ||= !motionPlates || doc.documentElement?.dataset.motion === "reduced"
    || Boolean(doc.defaultView?.matchMedia?.("(prefers-reduced-motion: reduce)").matches);

  async function play(chapterId, { tamer = "", partner = "", partnerSpecies = null, from = null, nameFade: fade = nameFade } = {}, scene = null) {
    if (running) return { outcome: "busy", chapterId };
    const chapter = scene ?? storyVnChapter(chapterId);
    if (!chapter) return { outcome: "invalid", chapterId, problems: ["missing chapter"] };
    const cast = { ...STORY_VN_CAST, ...scene?.cast }, speakers = { ...STORY_VN_SPEAKERS, ...scene?.speakers };
    const problems = validateStoryVnChapter(chapterId, chapter, { cast, speakers });
    if (problems.length) return { outcome: "invalid", chapterId, problems };
    const params = { tamer, partner };
    const t = (key, extra = {}) => {
      const vars = { ...params, ...extra };
      const value = scene?.copy?.[key] ?? storyVnText(key, locale, vars) ?? storyStageText(key, locale, vars);
      if (typeof value === "string") return scene?.copy?.[key] ? value.replace(/\{(\w+)\}/g, (m, k) => vars[k] ?? m) : value;
      return String(key ?? "").replace(/\{(\w+)\}/g, (m, k) => vars[k] ?? m);
    };
    const theater = createTheater({ doc, host, text: key => t(key), reducedMotion });
    const audio = createStorySound({ doc, cue, output, music });
    const stage = createStage({ host: theater.stageHost, doc, reducedMotion, motionPlates, audio, locale, timeScale, stills });
    let fadeLevel = nameFadeLevel(fade);
    const staged = Boolean(scene || chapter.beats.some(b => STAGE_BEAT_TYPES.includes(b.type)));
    if (staged && theater.element) theater.element.dataset.staged = "true";
    const names = new Map();
    // An eaten shield stays blank through the next entrance. Recovered tags
    // follow the scene chronology, independent of the player's save/replays.
    if (chapter.mapNumber === 7) names.set("subaruMon", "");
    if (scene?.stageId === "4-6" && scene.part !== "after") names.set("subaruMon", "");
    const returned = { tree: "NM_TREE", sea: "NM_SEA", lava: "NM_LAVA", hawk: "NM_HAWK" };
    for (const [who, key] of Object.entries(returned)) {
      const zone = { tree: 1, sea: 2, lava: 3, hawk: 5 }[who];
      const current = Number(scene?.stageId?.[0]);
      if (current > zone || (scene?.stageId === zone + "-6" && scene.part === "after")
          || chapter.mapNumber >= [0, 2, 4, 7, 11, 13][zone]) names.set(who, t(key));
    }
    if (chapter.mapNumber === 19) { names.set("saku", t("NM_SAKU")); names.set("aichan", t("NM_AI")); }
    const samples = new Set();
    for (const b of chapter.beats) {
      if (b.type === "strike") samples.add("replay-hit");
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
      if (skipping) { stage.finishBeat?.(); audio.stop(); }
      theater.setFastForward(skipping);
    }
    const instant = () => skipping || reducedMotion;
    function guard() { if (life.signal.aborted) throw new DOMException("story aborted", "AbortError"); }
    // Every wait on the player races Leave, so a tap that never comes cannot hold the chapter open.
    const aborted = new Promise((_, reject) => life.signal.addEventListener("abort", () => reject(new DOMException("story aborted", "AbortError")), { once: true }));
    aborted.catch(() => {});
    const until = promise => Promise.race([promise, aborted]);
    // PL-018 (prelaunch batch 2): Leave cancels a pause outright -- its timer and its abort listener go with it.
    const pause = ms => stage.pause ? until(stage.pause(ms)) : until(new Promise(resolve => {
      if (life.signal.aborted) return; // already left: `until` rejects at once and no timer is armed
      const stop = () => clearTimeout(timer);
      const timer = setTimeout(() => { life.signal.removeEventListener("abort", stop); resolve(); }, ms);
      life.signal.addEventListener("abort", stop, { once: true });
    }));

    async function line(beat) {
      const speaker = speakers[beat.speaker];
      if (beat.beat && !instant()) { theater.hideBox(); await pause(beat.beat); guard(); }
      const narrator = beat.speaker === "narrator";
      const castKey = beat.alt && speaker.alt ? speaker.alt : speaker.cast;
      const side = beat.speaker === "partner" ? "right" : "left";
      // A full portrait already present on the ground also serves as its
      // own speaking image. Never draw a second copy of Ai or the silhouette.
      const onStage = castKey && stage.has(castKey);
      const standingPortrait = onStage && (cast[castKey]?.guide || cast[castKey]?.art);
      const art = storyVnPortrait(speaker.art ?? cast[castKey]?.art, beat.mood, guideForm);
      if (standingPortrait) stage.setBust(side, null);
      else if (!narrator) {
        if (castKey === "aichan") stage.setBust("left", { guide: guideForm || "cat" }, { key: "aichan", mood: beat.mood ?? "calm" });
        else {
          const species = speciesOf(castKey);
          stage.setBust(side, art || species !== null ? { species, art } : null, { key: castKey, mood: beat.mood ?? "calm" });
        }
      }
      // A speaker whose name plate is overwritten speaks as "【contestant】".
      const overwritten = castKey && tags.get(castKey) === "contestant";
      const name = narrator ? "" : overwritten ? t("CONTESTANT")
        : !speaker.tamer && castKey !== "aichan" && castKey !== "subaruMon" && names.has(castKey) ? names.get(castKey) : t(speaker.nameKey);
      const species = castKey && castKey !== "aichan" ? speciesOf(castKey) : null;
      const caption = speaker.tamer && species !== null ? t("VN_PARTNER_OF", { name: speciesName(species) }) : "";
      for (const s of ["left", "right"]) stage.bustMood(s, { active: !narrator && s === (castKey === "aichan" ? "left" : side), mood: beat.mood ?? "calm" });
      stage.speaking(onStage ? castKey : null, standingPortrait ? art : null);
      if (onStage && !skipping) {
        if (beat.mood === "shock") stage.bubble(castKey, "!");
        else if (beat.mood === "angry") stage.bubble(castKey, "anger");
      }
      await until(theater.say({ name, sub: caption, side: castKey === "aichan" ? "left" : side, faction: speaker.faction ?? "", narrator,
        text: t(beat.key ?? beat.text), overwrite: beat.overwrite ? t(beat.overwrite) : null,
        voice: beat.voice, blank: !narrator && !name, nameFade: beat.speaker === "partner" ? fadeLevel : 0 }));
      stage.clearPicture?.();
      // The shield enters anonymously. Subaru calls it by name from below the podium.
      if (chapter.mapNumber === 7 && beat.speaker === "subaru" && names.get("subaruMon") === "") {
        names.set("subaruMon", t("TAG_SUBARU"));
        await stage.setTag("subaruMon", t("TAG_SUBARU"), { instant: true });
      }
    }

    async function battle(beat) {
      fastForward(false);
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
      theater.hideBox();
      theater.prompt(t(beat.promptKey, { n: 0, total: beat.targets.length }));
      for (const [index, target] of beat.targets.entries()) {
        guard();
        theater.prompt(t(beat.promptKey, { n: index, total: beat.targets.length }));
        const label = beat.labels?.[index] ? t(beat.labels[index]) : t("VN_TAP");
        const handle = stage.tapTarget(target, { label, signal: life.signal });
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
      if (spot.after && !spot.after.every(id => done.has(id))) return "hidden";
      if (done.has(spot.id) && !spot.repeat) return "done";
      return spot.goal && (spot.requires ?? []).every(id => done.has(id)) ? "goal" : "open";
    }
    async function explore(beat) {
      fastForward(false);
      theater.hideBox(); stage.setBust("left", null); stage.setBust("right", null);
      const plate = storyVnBackground(beat.field);
      if (!field) field = createField({ host: stage.fieldHost?.() ?? theater.stageHost, doc, reducedMotion });
      stage.clearActors();
      field.hidden(false);
      await field.open({ id: beat.field, src: plate?.src, walk: plate?.walk ?? beat.walk }, {
        partnerSpecies, start: (beat.start ?? [30, 86]).map(v => v / 100),
        spotList: beat.spots.map(spot => ({
          id: spot.id, kind: spot.kind, at: spot.at, face: spot.face, reach: spot.reach,
          label: spot.labelKey ? t(spot.labelKey) : spot.who ? castName(spot.who) : "",
          species: spot.who && spot.who !== "aichan" ? speciesOf(spot.who) : null,
          image: spot.who === "aichan" ? guidePortrait(guideForm || "cat").src : null, height: spot.who === "aichan" ? 0.3 : spot.height
        }))
      });
      guard();
      if (beat.titleKey) theater.location(t(beat.titleKey));
      const done = new Set();
      const counted = beat.count ?? [];
      const refresh = () => { for (const spot of beat.spots) field.setSpotState(spot.id, spotState(spot, done)); };
      const goal = () => (beat.goalKey ? t(beat.goalKey, { n: counted.filter(id => done.has(id)).length, total: counted.length }) : null);
      refresh();
      for (;;) {
        guard();
        theater.prompt(goal());
        const id = await until(new Promise(resolve => field.listen({ onSpot: resolve })));
        field.pause(true); theater.prompt(null);
        const spot = beat.spots.find(entry => entry.id === id);
        if (!spot) continue;
        sound(spot.kind === "npc" ? "talk" : spot.kind === "exit" ? "step" : "discover");
        if (!(spot.requires ?? []).every(need => done.has(need))) {
          await line({ speaker: spot.lockedSpeaker ?? "partner", key: spot.lockedKey ?? "FIELD_NOT_YET", mood: "think" });
        } else if (done.has(spot.id) && spot.doneKey) {
          await line({ speaker: spot.doneSpeaker ?? "partner", key: spot.doneKey, mood: "calm" });
        } else {
          if (spot.beats?.length) await run(spot.beats);
          if (picked) return null;
          done.add(spot.id);
          if (spot.end) { theater.hideBox(); stage.setBust("left", null); stage.setBust("right", null); field.hidden(true); return spot.next ?? null; }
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

    async function run(beats) {
      const index = new Map(beats.map((beat, i) => [beat.label, i]).filter(([label]) => label));
      let i = from && index.has(from) ? index.get(from) : 0;
      // Starting mid-chapter (review): the scene that beat stands in comes up first.
      const priorPlate = i > 0 ? beats.slice(0, i).reverse().find(beat => beat.type === "bg") : null;
      if (priorPlate) { await stage.setPlate(priorPlate.id, { instant: true }); theater.location(priorPlate.titleKey ? t(priorPlate.titleKey) : null); }
      while (i < beats.length) {
        guard();
        if (i === scene?.afterIndex) fadeLevel = nameFadeLevel(scene.afterFade);
        const beat = beats[i];
        if (skipping && INTERACTIVE.has(beat.type)) fastForward(false);
        let next = null;
        if (theater.element) theater.element.dataset.beat = beat.type;
        if (staged && ["cam", "enter", "exit", "move", "act", "cutin", "still"].includes(beat.type)) {
          theater.hideBox(); stage.setBust("left", null); stage.setBust("right", null);
        }
        switch (beat.type) {
          case "cam": {
            const ms = instant() ? 0 : beat.ms ?? 365;
            stage.cam?.(beat.to, beat.who, ms);
            if (ms) await pause(Math.min(ms, 400));
            break;
          }
          case "light": stage.light?.(beat.to, instant() ? 0 : beat.ms ?? 365); break;
          case "weather": stage.weather?.(beat.kind, beat.level); break;
          case "crowd": stage.crowd?.(beat.mood, skipping); break;
          case "music": audio.score(beat.cue); break;
          case "strike":
            stage.cam?.("two", null, 0);
            theater.hideBox(); stage.setBust("left", null); stage.setBust("right", null);
            await until(stage.strike?.(beat, skipping)); break;
          case "cutin": case "still":
            if (!skipping) {
              stage.picture?.({ ...beat, text: beat.text ? t(beat.text) : "" }, speciesOf(beat.who));
              if (beats[i + 1]?.type !== "line") {
                await pause(Math.min(beat.ms ?? 380, 400));
                stage.clearPicture?.();
              }
            }
            break;
          case "nameEat": case "nameBack": await nameEvent(beat); break;
          case "knock":
            // The initiating knock and the answer are a pair, even on Skip.
            if (beat.from === "player" || beats[i + 1]?.from === "player") fastForward(false);
            if (!skipping) {
              theater.hideBox(); stage.setBust("left", null); stage.setBust("right", null);
              await until(stage.signal?.(beat.from, beat.promptKey ? t(beat.promptKey) : beat.prompt ? t(beat.prompt) : "",
                beats[i - 1]?.type === "knock" && beats[i - 1].from === "partner"));
            }
            break;
          case "bg":
            field?.hidden(true);
            if (!beat.keep) stage.clearActors();
            theater.hideBox();
            stage.setBust("left", null); stage.setBust("right", null);
            await stage.setPlate(beat.id, { cut: beat.cut ?? "fade", instant: instant() });
            theater.location(beat.titleKey ? t(beat.titleKey) : null);
            break;
          case "enter": {
            const spec = beat.who === "aichan" ? { ...cast.aichan, form: guideForm } : cast[beat.who]?.art
              ? { ...cast[beat.who], portrait: storyVnPortrait(cast[beat.who].art, "talk", guideForm) } : cast[beat.who];
            if (staged && !instant() && ["left", "right"].includes(beat.from)) sound("step");
            await until(stage.enter(beat.who, { species: speciesOf(beat.who), spec, x: beat.x, from: beat.from ?? null, face: beat.face ?? "left", tag: castTag(beat.who), instant: instant() }));
            if ((spec.blank && !names.has(beat.who)) || names.get(beat.who) === "") await stage.setTag(beat.who, "", { state: "blank", instant: true });
            break;
          }
          case "exit": stage.dropBustOf(beat.who); await stage.exit(beat.who, beat.to ?? "warp", { instant: instant() }); break;
          case "move": await stage.move(beat.who, beat.x, { instant: instant(), face: beat.face ?? null }); break;
          case "act":
            if (staged && !instant() && ["guard", "reach"].includes(beat.action)) sound("step");
            await until(stage.act(beat.who, beat.action, { face: beat.face ?? null, instant: instant() }));
            break;
          case "bubble": if (!skipping) stage.bubble(beat.who, beat.glyph); break;
          case "line": await line(beat); break;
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
          case "wait": if (!instant()) await pause(beat.ms); break;
          case "jump": next = beat.next; break;
          case "end": return;
          default: break;
        }
        i = next ? index.get(next) : i + 1;
      }
    }

    const label = chapter.side ? t("VN_SIDE_LABEL") : t("VN_CHAPTER_NUM", { n: chapter.mapNumber });
    running = { chapterId, theater, stage, life, field: () => field };
    theater.open({
      label: scene?.title ?? `${label}　${t(chapter.titleKey)}`,
      onAdvance: () => stage.finishBeat?.(),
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
      audio.dispose(); field?.dispose(); theater.close(); stage.dispose(); theater.dispose();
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
      return { chapterId: running.chapterId, actors: running.stage.keys(), left: running.stage.bustKey("left"), right: running.stage.bustKey("right"), log: running.theater.log().length,
        field: field && !field.element.hidden ? { at: field.position(), state: field.element.dataset.state } : null };
    },
    /** Loopback QA: walk to an exploration spot and use it, as a tap would. */
    spot(id) { return running?.field()?.activate(id) ?? null; },
    stop() { running?.life.abort(); }
  });
}
