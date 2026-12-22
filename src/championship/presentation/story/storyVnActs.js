import { storyStageText } from "../../text/storyStageText.js";
import { contactFiles, partnerCue, partnerCueMs, PARTNER_CUES, autograph, ramp } from "./storyVnPartner.js";
import { STORY_VN_STILLS, storyPropFile } from "../../data/storyVnProps.js";
import { STORY_ACT_FRAMES, PLAYER_HOOD } from "../../data/storyVnActFrames.js";
import { storyFrameArt } from "./storyVnStills.js";
import { resolveAction } from "./storyVnCast.js";

// The dialogue key survives localization, replay, boss transitions and together groups.
// Close-ups show a moment of contact. The companion on the field is always the live one.
export const STORY_ACTS = Object.freeze({
  NM_ST1_1_BEFORE_06: "showTag", NM_ST1_1_BEFORE_07: "snare", NM_ST1_SHADOW: "pluck",
  MV_ST1_1_BEFORE_09: "cross", NM_ST1_1_BEFORE_10: "pursuit", NM_ST1_1_AFTER_06: "offer",
  MV_ST1_2_BEFORE_06: "bite", MV_ST1_2_AFTER_05: "bleach",
  NM_ST1_3_BEFORE_07: "pickup", MV_ST1_3_AFTER_05: "pickup", MV_ST1_3_AFTER_08: "bleach", MV_ST1_3_AFTER_11: "check",
  MV_ST1_4_BEFORE_05: "trapped", MV_ST1_4_AFTER_05: "canopy",
  MV_ST1_5_BEFORE_06: "bend", MV_ST1_5_BEFORE_09: "volley", MV_ST1_5_AFTER_04: "mud", NM_ST1_5_AFTER_05: "carved",
  MV_ST1_6_BEFORE_07: "canopy", NM_ST1_6_BEFORE_08: "carry", MV_ST1_6_ENTRANCE_07: "coils",
  MV_ST1_6_DEFEAT_07: "nest", NM_ST1_6_DEFEAT_15: "reverse", NM_ST1_6_DEFEAT_20: "low",
  MV_ST1_6_AFTER_07: "low", NM_ST1_6_AFTER_10: "signed",
  MV_ST2_1_BEFORE_09: "stand", NM_ST2_1_AFTER_05: "roster", MV_ST2_1_AFTER_08: "slide",
  MV_ST2_2_BEFORE_07: "pull", MV_ST2_2_AFTER_06: "jam",
  MV_ST2_3_BEFORE_09: "arrow", MV_ST2_3_AFTER_05: "benches",
  MV_ST2_4_BEFORE_05: "hang", NM_ST2_4_AFTER_05: "catch",
  MV_ST2_5_BEFORE_08: "tentacles", MV_ST2_5_AFTER_08: "block", NM_ST2_5_AFTER_09: "knot", NM_ST2_5_AFTER_13: "chairs",
  MV_ST2_6_BEFORE_07: "reef", MV_ST2_6_BEFORE_10: "fly",
  NM_ST2_6_DEFEAT_08: "searchSea", MV_ST2_6_AFTER_06: "launch"
});

// The last rival in campaignRivals(1, 1). Keep the table dependency out of the VN.
export const GROVE_RIVAL = 111;

export function actFiles(key) {
  const frame = STORY_ACT_FRAMES[STORY_ACTS[key]];
  if (!frame) return [];
  const layers = frame.layers;
  return [...new Set([frame.base, frame === STORY_ACT_FRAMES.check && PLAYER_HOOD, ...layers.map(l => l.file)].filter(Boolean))];
}

export function sceneFiles({ beats, mapNumber, stageId }) {
  const files = new Set();
  for (const beat of beats.flatMap(b => b.beats ?? [b])) {
    if (beat.type === "line" || beat.type === "mime") {
      const key = beat.cue ?? beat.key;
      for (const file of actFiles(key)) files.add(file);
      for (const file of contactFiles(key)) files.add(file);
    }
    if (beat.type === "prop") {
      const file = storyPropFile(beat, mapNumber, stageId);
      if (file) files.add(file);
    }
  }
  return [...files];
}

// Interpolate consecutive marks independently so a released prop can settle
// while a second one is still moving. Seeking to 1 never needs earlier draws.
function pose(node, { rect, marks }, t, scale = 1) {
  let i = 1;
  while (i < marks.length - 1 && marks[i][0] < t) i++;
  const [a,x,y,r=0,s=1,h=s,o=1,w=1] = marks[i-1];
  const [b,X,Y,R=0,S=1,H=S,O=1,W=1] = marks[i];
  const u = Math.max(0, Math.min(1, (t-a)/(b-a)));
  const f = u*u*(3-2*u);
  const mix = (start,end) => start+(end-start)*f;
  node.style.transform = "translate("+mix(x,X)*100/rect[2]+"%,"+mix(y,Y)*100/rect[3]+"%) " +
    "rotate("+mix(r,R)+"deg) scale("+mix(s,S)*scale+","+mix(h,H)*scale+")";
  node.style.opacity = String(mix(o,O));
  if (w !== 1 || W !== 1) node.style.clipPath = "inset(0 "+(100-100*mix(w,W))+"% 0 0)";
  return mix(r,R);
}

function closeUp({ doc, root, stage, id, image, words, parts }) {
  const actor = stage.partnerActor?.();
  const board = id === "signed";
  stage.cam?.("wide", null, 0);
  const write = board ? autograph(doc,root,words.partner,true) : null;
  let hood, prop;
  if (actor && !(board && stage.contactPlane)) {
    prop = doc.createElement("div");
    prop.className = "cm-vn-token"; prop.style.width = "47px";
    prop.append(image(board ? parts.tablet.src : parts.grip.src));
    actor.wrap.append(prop);
    if (id === "check") {
      hood = image(PLAYER_HOOD);
      hood.className = "cm-vn-witness";
      actor.wrap.append(hood);
    }
  }
  return {
    draw(t) {
      if (!board) {
        root.style.opacity = String(1-ramp(t,.41,.54));
      } else {
        root.style.opacity = String(ramp(t,.48,.58));
        write(ramp(t,.56,.83),ramp(t,.83,.98));
      }
      if (!actor) return;
      if (board && stage.contactPlane) return;
      const turn = !board && t >= .56;
      const face = turn ? "left" : "right";
      if (actor.wrap.dataset.facing !== face) stage.face("partner",face);
      const dip = board ? ramp(t,0,.18)-ramp(t,.19,.35)+ramp(t,.37,.51)-ramp(t,.55,.74)
        : ramp(t,0,.23)-ramp(t,.47,.62);
      const approach = board ? ramp(t,.18,.44)-ramp(t,.59,.89) : -ramp(t,.53,.79);
      actor.body.style.transform = "translate("+approach*19+"px,0) rotate("+(dip*17-(turn?6:0))+"deg) scaleY("+(1-.28*dip)+")";
      prop.style.left = Math.min(70,actor.radius*.84)+"px";
      prop.style.bottom = board ? "-5px" : "5px";
      if (hood) {
        const room = actor.wrap.getBoundingClientRect().left / stage.viewScale() - actor.radius - 6;
        const width = Math.max(0, Math.min(66, room - 12));
        hood.style.width = width+"px";
        hood.style.left = -(width+actor.radius+15)+"px";
        hood.style.opacity = String(ramp(t,.48,.64));
      }
    },
    release() {
      if (actor) actor.body.style.transform = "";
      prop?.remove(); hood?.remove();
    }
  };
}

// The loader brings every frame to its set's density; a few strides are still drawn a little larger or smaller. A
// body keeps its area however low or stretched it runs, so a cell drawn within a
// tenth of the idle body stays as drawn and only an outlier is brought back, at
// the foot pivot. The widest stride is reserved for the whole shot. Offsets match
// the sprite's stepped track.
export function grovePartnerFit(motion) {
  const id = resolveAction(motion, "run").id;
  if (id == null) return null;
  const idle = motion.sequences.get(0), cells = motion.sequences.get(id);
  const size = cell => Math.sqrt(cell.w * cell.h);
  const body = Math.max(...idle.map(size)), height = Math.max(...idle.map(cell => cell.h));
  const ticks = cells.reduce((sum, cell) => sum + cell.ticks, 0);
  let elapsed = 0, reach = 0;
  const stride = cells.map(cell => {
    const drawn = size(cell) / body, scale = Math.min(1.1, Math.max(.9, drawn)) / drawn;
    reach = Math.max(reach, scale * Math.max(-cell.ox, cell.ox + cell.w));
    elapsed += cell.ticks;
    return { end: elapsed / ticks, scale };
  });
  return { stride, heightLimit: 56 * height / reach };
}

// Keep the inscription, shadow and both live actors in one coordinate system.
// The removed letter changes parent on the cut, never leaving a copy behind.
function groveShot({ doc, root, stage, id, frame, image, reduced, onPluck }) {
  const plane = stage.contactPlane?.();
  const hero = stage.partnerActor?.();
  const { ground, actors, size } = plane ?? {};
  const [tagLayer, ringLayer, ...dust] = frame.layers;
  const offer = id === "offer", cross = id === "cross", chase = cross || id === "pursuit";
  const pulled = id === "pluck" || chase;
  root.className = "cm-vn-grove";
  function piece(layer) {
    const el = doc.createElement("div");
    el.dataset.layer = layer.id;
    el.append(image(layer.file));
    root.append(el);
    return el;
  }
  const tag = piece(tagLayer);
  const ring = ringLayer && piece(ringLayer);
  const name = storyStageText("NM_ST1_1_TAG", doc.documentElement?.lang);
  // The Thai vowel and tone marks belong to their consonant.
  const letters = name.match(/\P{M}\p{M}*/gu);
  const middle = Math.floor(letters.length / 2);
  const ink = doc.createElement("div");
  ink.className = "cm-vn-grove__ink";
  root.dataset.count = String(letters.length);
  tag.append(ink);
  let letter;
  for (const [i, glyph] of letters.entries()) {
    const cell = doc.createElement("span");
    ink.append(cell);
    if (i !== middle) cell.textContent = glyph;
    else {
      cell.className = "cm-vn-grove__slot";
      if (offer) continue;
      letter = doc.createElement("b");
      letter.textContent = glyph;
      (pulled ? ring : cell).append(letter);
    }
  }
  const wakes = dust.map(piece);
  let live = true, time = 0, running = false;
  let motion, fit;
  const rival = () => actors?.get("groveRival");
  if (ground) {
    ground.append(root);
    ground.dataset.detail = "grove";
    stage.cam("wide", null, 0);
    ground.addEventListener("vn-relayout", layout);
    // The director already brings the same opponent on for the hand-back.
    if (id === "showTag" && !rival()) {
      stage.enter("groveRival", { species: GROVE_RIVAL, x: .45, face: "left", instant: true })
        .then(() => { if (live) layout(); });
    }
  }
  function poseTag(t, grow) {
    // On short, wide screens use the spare width beside the chase. Enlarge
    // around the middle letter so the ring still lands on that exact slot.
    pose(tag, tagLayer, t);
    if (grow) {
      const drop = cross ? ramp(t,.24,.53) : chase ? 1 : 0;
      tag.style.translate = (105 * grow * drop)+"px 0";
      tag.style.transform += " translateX(24px) scale("+(1 + grow * (.28 + .54 * drop))+") translateX(-24px)";
    } else tag.style.translate = "";
    if (!ring) return;
    const pinch = id === "snare" ? ramp(t,.34,.74) : id === "pluck" ? 1-ramp(t,.27,.56) : 0;
    const scale = (letters.length === 5 ? 1-.32*pinch : 1) * (1 + .28*grow*pinch);
    const angle = pose(ring, ringLayer, t, scale);
    if (pulled) letter.style.rotate = (-angle + (id === "pluck" ? 18*Math.sin(Math.PI*t) : 0))+"deg";
    else letter.style.rotate = (18*Math.sin(Math.PI*ramp(t,.55,1)))+"deg";
  }
  function layout() {
    if (!ground) return poseTag(time, 0);
    const { w, groundY } = size();
    const unit = Math.min(w / 375, Math.max(.28, (groundY - 54) / 282), 1.85);
    const left = (w - 375 * unit) / 2;
    root.style.transform = "translateX("+left+"px) scale("+unit+")";
    function place(actor, x, y, tilt, height, half) {
      if (!actor) return;
      const scale = unit * Math.min(height / actor.bodyHeight, half / (actor.radius || half));
      actor.wrap.dataset.mark = "grove";
      actor.wrap.style.setProperty("--detail-position", "translate("+(left+x*unit)+"px,"+(-y*unit)+"px) scale("+scale+") rotate("+tilt+"deg)");
    }
    const t = time;
    poseTag(t, w > 375 * unit * 1.8 ? ramp(unit,.98,.58) : 0);
    const run = cross ? ramp(t,.27,.96) : chase ? 1 : 0;
    const startle = cross ? ramp(t,.06,.43) : chase ? 1 : 0;
    const lean = id === "snare" ? ramp(t,.42,.94) : id === "pluck" ? 1-ramp(t,.36,.64) : 0;
    const x = 65 + 109*run, y = 53*run*run;
    const stride = Math.sin(Math.PI*run);
    if (hero?.motion && motion !== hero.motion) {
      motion = hero.motion;
      fit = grovePartnerFit(motion);
      if (running) stage.partnerClip("run");
    }
    if (running && fit && hero.sprite) {
      const progress = hero.cells[0]?.effect.getComputedTiming().progress ?? 0;
      const cell = fit.stride.find(c => progress < c.end) ?? fit.stride.at(-1);
      hero.sprite.element.style.scale = String(cell.scale);
    }
    place(hero, offer ? 248 : x, offer ? 0 : y + 4*Math.abs(Math.sin(4*Math.PI*run)),
      offer ? -10*Math.sin(Math.PI*t) : 7*lean+10*stride+4*run,
      Math.min(99, 104*(hero?.ratio ?? 1), fit?.heightLimit ?? Infinity), 48);
    place(rival(), offer ? 89 : 170-107*startle, offer ? 0 : 11+78*startle,
      offer ? 0 : -9*Math.sin(Math.PI*startle), 82, 46);
    wakes.forEach((node, i) => {
      node.hidden = run === 0 || i !== Math.floor(6*run)%4;
      node.style.transform = "translate("+(x-102)+"px,"+(-y-64)+"px)";
      node.style.opacity = String(.96 - .18*run);
    });
  }
  return {
    draw(t) {
      time = t;
      if (id === "pluck" && t >= .27 && onPluck) {
        onPluck();
        onPluck = null;
      }
      const sprint = cross && !reduced && t >= .24 && t < .97;
      if (hero && running !== sprint) {
        running = sprint;
        if (!running && hero.sprite) hero.sprite.element.style.scale = "";
        stage.partnerClip(running ? "run" : "idle");
      }
      layout();
    },
    release() {
      live = false;
      if (running) {
        if (hero.sprite) hero.sprite.element.style.scale = "";
        stage.partnerClip("idle");
      }
      if (!ground) return;
      ground.removeEventListener("vn-relayout", layout);
      delete ground.dataset.detail;
      for (const actor of [hero,rival()]) if (actor) {
        delete actor.wrap.dataset.mark;
        actor.wrap.style.removeProperty("--detail-position");
      }
    }
  };
}

const subjects = {
  bite: "neighborA", pickup: "neighborA", bleach: "neighborA",
  trapped: "registrarMon", roster: "registrarMon", pull: "mechanicMon",
  jam: "rivalMon", arrow: "rivalMon", catch: "rivalMon", benches: "caretakerMon",
  knot: "resident", tentacles: "abyssMon", block: "hushMon", launch: "sea", searchSea: "sea", reverse: "tree"
};

// These pictures share the theatre clock with the text. Tapping to finish
// settles all layers. Only advancing past the line releases the foreground.
export function createStoryActs({ host, clock, stage, chapter, reduced, words = {} }) {
  const doc = host.ownerDocument;
  const cache = new Map();
  function image(src) {
    if (cache.has(src)) return cache.get(src).cloneNode();
    const img = doc.createElement("img");
    img.alt = ""; img.draggable = false; img.src = src;
    return img;
  }
  for (const src of sceneFiles(chapter)) cache.set(src, image(src));
  // Start the rescue art before the camera cut using this scene's own cache.
  for (const b of chapter.beats) {
    if (b.type !== "still") continue;
    const file = STORY_VN_STILLS[b.id]?.file;
    if (file?.includes("/story/finale/")) cache.set(file, image(file));
  }
  if (chapter.mapNumber === 19) cache.set("ending", image("assets/production/story/finale/counter.webp"));
  let live = null, contact = null, releaseCue;
  function close() {
    releaseCue?.(); releaseCue = null;
    contact?.release(); contact = null;
    live?.remove();
    live = null;
  }
  function open(key, onPluck) {
    close();
    releaseCue = partnerCue({ key, stage, doc, clock, reduced, words });
    const id = STORY_ACTS[key];
    if (!id || !stage.element) return;
    const root = live = doc.createElement("div");
    root.dataset.storyAct = id;
    root.setAttribute("aria-hidden", "true");
    const frame = STORY_ACT_FRAMES[id];
    const animate = draw => clock.play(reduced ? 0 : frame.ms, t => {
      if (live !== root) return;
      draw(t);
      if (t === 1) root.dataset.settled = "true";
    });
    if (frame.grove) {
      contact = groveShot({ doc, root, stage, id, frame, image, reduced, onPluck });
      if (!root.parentNode) host.append(root);
      animate(contact.draw);
      return;
    }
    const right = stage.xOf(subjects[id] ?? "partner") > .5;
    root.className = "cm-vn-event";
    // Keep the speaker’s name and bust clear of the rescue insert.
    root.dataset.side = (id === "carry" ? !right : right) ? "right" : "left";
    host.append(root);
    const art = storyFrameArt(doc, root, frame, image);
    if (!frame.base) {
      const plate = stage.element.querySelector(".cm-vn-scene__plate[data-on=true] .cm-vn-scene__still");
      if (plate) root.append(image(plate.src));
    }
    const parts = art.mount();
    if (id === "check" || id === "signed") contact = closeUp({ doc, root, stage, id, image, words, parts });
    for (const layer of frame.layers) {
      const style = parts[layer.id].style;
      style.transformOrigin = layer.origin;
      if (layer.clipPath) style.clipPath = layer.clipPath;
    }
    animate(t => {
      contact?.draw(t);
      for (const layer of frame.layers) pose(parts[layer.id], layer, t);
    });
  }
  return {
    has: key => Object.hasOwn(STORY_ACTS, key) || Object.hasOwn(PARTNER_CUES, key), open, close,
    // The longest motion a beat starts: its act frame or the partner's own close-up. Reduced motion settles at once.
    msOf: key => reduced ? 0 : Math.max(STORY_ACT_FRAMES[STORY_ACTS[key]]?.ms ?? 0, partnerCueMs(key)),
    dispose() {
      close();
      cache.clear();
      // The director disposes the stage next. Removing src on a detached probe
      // can pin it to Chromium's viewport listener. Cancel just this cast's probes
      // here, leaving the sprites and their shared motion pages to the stage.
      if (chapter.stageId !== "1-1") return;
      const actors = stage.contactPlane?.().actors;
      for (const key of ["partner", "groveRival"]) {
        const probes = actors?.get(key)?.probes;
        if (!probes) continue;
        for (const img of probes.values()) {
          img.onerror = null;
          img.src = "";
        }
        probes.clear();
      }
    }
  };
}
