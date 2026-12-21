import { contactFiles, partnerCue, partnerCueMs, PARTNER_CUES, autograph, ramp } from "./storyVnPartner.js";
import { STORY_VN_STILLS, storyPropFile } from "../../data/storyVnProps.js";
import { STORY_ACT_FRAMES, PLAYER_HOOD } from "../../data/storyVnActFrames.js";
import { storyFrameArt } from "./storyVnStills.js";

// The dialogue key survives localization, replay, boss transitions and together groups.
// Close-ups show a moment of contact. The companion on the field is always the live one.
export const STORY_ACTS = Object.freeze({
  MV_ST1_1_BEFORE_09: "cross", MV_ST1_1_BEFORE_12: "retreat", NM_ST1_1_AFTER_06: "offer",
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
function pose(node, { rect, marks }, t) {
  let i = 1;
  while (i < marks.length - 1 && marks[i][0] < t) i++;
  const [a,x,y,r=0,s=1,h=s,o=1,w=1] = marks[i-1];
  const [b,X,Y,R=0,S=1,H=S,O=1,W=1] = marks[i];
  const u = Math.max(0, Math.min(1, (t-a)/(b-a)));
  const f = u*u*(3-2*u);
  const mix = (start,end) => start+(end-start)*f;
  node.style.transform = "translate("+mix(x,X)*100/rect[2]+"%,"+mix(y,Y)*100/rect[3]+"%) " +
    "rotate("+mix(r,R)+"deg) scale("+mix(s,S)+","+mix(h,H)+")";
  node.style.opacity = String(mix(o,O));
  if (w !== 1 || W !== 1) node.style.clipPath = "inset(0 "+(100-100*mix(w,W))+"% 0 0)";
}

function closeUp({ doc, root, stage, id, image, words, parts }) {
  const actor = stage.partnerActor?.();
  const board = id === "signed", offer = id === "offer";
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
      if (offer) {
        if (!actor) return;
        if (actor.wrap.dataset.facing !== "left") stage.face("partner", "left");
        prop.style.right = actor.radius*.28+"px";
        prop.style.bottom = "2px";
        prop.style.transform = "rotate("+(18-22*ramp(t,.2,.65))+"deg) scaleX("+Math.max(.05, Math.abs(2*ramp(t,.2,.75)-1))+")";
        return;
      }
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

// Both chalk lines run across the grove. The existing move owns x. Carry the
// feet and shadow together through the depth of this plate, including on skip.
function crossing({ root, stage, frame, image, animate }) {
  const partner = stage.element.querySelector('[data-actor="partner"]');
  const plate = stage.element.querySelector(".cm-vn-scene__plate[data-on=true]");
  if (!partner || !plate) return;
  partner.append(root);
  root.className = "cm-vn-wake";
  const frames = frame.layers.map(l => {
    const img = image(l.file);
    img.dataset.layer = l.id;
    return img;
  });
  root.append(...frames);
  const depth = plate.getBoundingClientRect().height * .192;
  stage.face("partner", "right");
  animate(t => {
    const u = t*t*(3-2*t);
    partner.style.translate = "0 " + (-depth * (frame.backwards ? 1-u : u)) + "px";
    const index = frame.sequence[Math.floor(u*(frame.sequence.length-1))];
    frames.forEach((img, i) => { img.hidden = index !== i; });
    pose(frames[index], frame.layers[index], t);
  });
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
  function open(key) {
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
    if (frame.backwards !== undefined) {
      crossing({ root, stage, frame, image, animate });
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
    if (id === "offer" || id === "check" || id === "signed") contact = closeUp({ doc, root, stage, id, image, words, parts });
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
    dispose() { close(); cache.clear(); }
  };
}
