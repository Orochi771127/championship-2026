import { bodyAnchors, pixelSign } from "./storyVnGesture.js";
import { STORY_ACT_FRAMES as frames, PLAYER_HOOD } from "../../data/storyVnActFrames.js";
import { STORY_VN_PROPS as props } from "../../data/storyVnProps.js";

// Localised lines, including the alternate choices, share the same blocking.
// A cue belongs to one line. Never move an actor out of the ground plane.
export const PARTNER_CUES = Object.freeze({
  CL7_NM_CH01_06_1: "ready",
  CL7_NM_CH02_25_3: "pounce",
  CL4_NM_CH05_07_1: "ready",
  CL4_NM_CH09_33_3: "withdraw",
  NM_CH12_35: "ready",
  NM_CH13_45: "look",
  NM_CH14_25: "jump",
  NM_CH19_66: "lean",
  NM_CH19_69: "lean",
  NM_ST3_4_AFTER_07: "lean",
  NM_ST5_3_BEFORE_07: "ready",
  NM_ST5_6_AFTER_10: "nod",
  NM_ST6_1_AFTER_06: "ready",
  NM_ST6_1_AFTER_07: "lean",
  NM_ST6_3_AFTER_17: "lean",
  NM_ST6_5_AFTER_10: "ready",
  NM_ST6_6_DEFEAT_13: "nod",
  NM_CH01_06: "look",
  NM_CH01_09: "guard",
  MV_CH01_11: "stomp",
  NM_CH01_13: "stop",
  NM_CH01_14: "proud",
  NM_CH01_17: "sidle",
  NM_CH01_18: "lean",
  MV_CH01_19: "tap",
  NM_CH01_22: "sprint",
  NM_CH01_23: "turnBack",
  NM_CH01_25: "correct",
  NM_CH01_33: "reach",
  MV_CH01_35: "reach",
  MV_CH01_37: "pin",
  NM_CH01_38: "pin",
  MV_CH01_40: "lift",
  NM_CH01_41: "lean",
  NM_CH01_45: "sign",
  MV_CH01_46: "hook",
  NM_CH01_48: "guard",
  MV_CH01_51: "printed",
  NM_CH01_52: "printed",
  MV_CH01_55: "display",
  NM_CH01_56: "jump",
  NM_CH01_57: "lean",
  MV_CH01_60: "turnBack",
  NM_CH01_61: "invite",
  NM_ST1_1_BEFORE_06: "watchTag",
  NM_ST1_1_BEFORE_07: "watchTag",
  NM_ST1_SHADOW: "watchTag",
  MV_ST1_1_BEFORE_09: "crossing",
  NM_ST1_1_BEFORE_10: "crossing",
  NM_ST1_1_AFTER_05: "jump",
  NM_ST1_1_AFTER_06: "offer",
  NM_ST1_1_AFTER_07: "proud",
  MV_ST1_2_BEFORE_06: "stop",
  NM_ST1_2_BEFORE_07: "sidle",
  MV_ST1_2_BEFORE_09: "lean",
  MV_ST1_2_AFTER_05: "lean",
  NM_ST1_2_AFTER_06: "withdraw",
  MV_ST1_2_AFTER_09: "look",
  NM_ST1_3_BEFORE_07: "lean",
  NM_ST1_3_BEFORE_08: "glance",
  NM_ST1_3_BEFORE_10: "guard",
  MV_ST1_3_AFTER_05: "stop",
  NM_ST1_3_AFTER_06: "tilt",
  NM_ST1_3_AFTER_07: "shake",
  MV_ST1_3_AFTER_08: "look",
  NM_ST1_3_AFTER_10: "lend",
  MV_ST1_3_AFTER_11: "check",
  MV_ST1_4_BEFORE_05: "sidle",
  NM_ST1_4_BEFORE_06: "lean",
  NM_ST1_4_BEFORE_09: "guard",
  MV_ST1_4_AFTER_05: "sidle",
  NM_ST1_4_AFTER_07: "look",
  NM_ST1_4_AFTER_08: "up",
  MV_ST1_5_BEFORE_06: "stop",
  NM_ST1_5_BEFORE_07: "withdraw",
  MV_ST1_5_BEFORE_09: "duck",
  NM_ST1_5_BEFORE_10: "proud",
  MV_ST1_5_AFTER_04: "lean",
  NM_ST1_5_AFTER_05: "lean",
  NM_ST1_5_AFTER_06: "look",
  NM_ST1_5_AFTER_08: "look",
  NM_ST1_6_BEFORE_06: "pounce",
  MV_ST1_6_BEFORE_07: "look",
  NM_ST1_6_BEFORE_08: "take",
  MV_ST1_6_ENTRANCE_07: "struggle",
  NM_ST1_6_ENTRANCE_09: "struggle",
  MV_ST1_6_DEFEAT_07: "withdraw",
  NM_ST1_6_DEFEAT_08: "up",
  NM_ST1_6_DEFEAT_10: "lean",
  NM_ST1_6_DEFEAT_15: "stop",
  NM_ST1_6_DEFEAT_16: "withdraw",
  NM_ST1_6_DEFEAT_17: "down",
  NM_ST1_6_DEFEAT_20: "stop",
  MV_ST1_6_AFTER_07: "stop",
  NM_ST1_6_AFTER_08: "lean",
  NM_ST1_6_AFTER_09: "look",
  NM_ST1_6_AFTER_10: "signed",
  NM_ST1_6_AFTER_11: "withdraw",
  NM_ST1_6_AFTER_12: "look",
  NM_ST1_6_AFTER_13: "jump",
  NM_CH02_08: "look",
  NM_CH02_12: "look",
  NM_CH02_16: "look",
  MV_CH02_18: "reach",
  NM_CH02_21: "save",
  MV_CH02_25: "hit",
  NM_CH02_32: "shiver",
  NM_CH02_33: "down",
  NM_CH02_34: "look",
  NM_CH02_35: "paper",
  NM_CH02_36: "paper",
  NM_CH02_37: "paper",
  NM_CH02_41: "lean",
  NM_CH02_43: "withdraw",
  MV_CH02_45: "hide",
  NM_CH02_46: "hide",
  MV_CH02_47: "chin",
  NM_CH02_49: "chin",
  MV_CH02_58: "chin",
  NM_CH02_60: "chin",
  NM_CH02_62: "chin",
  NM_CH02_63: "chin",
  NM_CH02_65: "chin",
  NM_CH02_66: "chin",
  NM_ST2_1_BEFORE_07: "nod",
  MV_ST2_1_BEFORE_09: "stand",
  NM_ST2_1_BEFORE_11: "sidle",
  NM_ST2_1_AFTER_05: "lean",
  NM_ST2_1_AFTER_06: "lean",
  NM_ST2_1_AFTER_07: "proud",
  MV_ST2_1_AFTER_08: "withdraw",
  NM_ST2_2_BEFORE_06: "guard",
  MV_ST2_2_BEFORE_07: "up",
  NM_ST2_2_BEFORE_09: "lean",
  MV_ST2_2_AFTER_06: "stop",
  NM_ST2_2_AFTER_07: "withdraw",
  NM_CH03_09: "nod",
  MV_CH03_16: "nod",
  MV_CH03_25: "look",
  MV_CH03_28: "look",
  NM_CH03_31: "look",
  NM_CH03_33: "lean",
  NM_CH03_34: "sidle",
  MV_CH03_38: "guard",
  NM_CH03_43: "haul",
  NM_CH03_48: "nod",
  NM_ST2_3_BEFORE_08: "look",
  MV_ST2_3_BEFORE_09: "look",
  MV_ST2_3_AFTER_05: "stop",
  NM_ST2_3_AFTER_06: "sidle",
  NM_ST2_3_AFTER_07: "look",
  MV_ST2_4_BEFORE_05: "stop",
  NM_ST2_4_BEFORE_06: "sidle",
  NM_ST2_4_AFTER_05: "look",
  MV_ST2_4_AFTER_07: "look",
  MV_ST2_4_AFTER_09: "withdraw",
  MV_ST2_5_BEFORE_08: "sidle",
  NM_ST2_5_BEFORE_16: "sidle",
  MV_ST2_5_AFTER_08: "stop",
  NM_ST2_5_AFTER_09: "tie",
  NM_ST2_5_AFTER_13: "withdraw",
  MV_ST2_6_BEFORE_07: "withdraw",
  NM_ST2_6_BEFORE_09: "look",
  MV_ST2_6_BEFORE_10: "look",
  MV_ST2_6_ENTRANCE_07: "surge",
  NM_ST2_6_ENTRANCE_08: "surge",
  NM_ST2_6_DEFEAT_08: "look",
  NM_ST2_6_DEFEAT_10: "lean",
  NM_ST2_6_DEFEAT_14: "glance",
  NM_ST2_6_DEFEAT_15: "stop",
  MV_ST2_6_AFTER_06: "withdraw",
  NM_ST2_6_AFTER_07: "look",
  MV_CH04_14: "sidle",
  NM_CH04_16: "lean",
  NM_CH04_23: "jump",
  NM_CH04_25: "glance",
  MV_CH04_28: "wave",
  NM_CH04_29: "stop",
  NM_CH04_36: "shake",
  NM_CH04_37: "lean",
  MV_CH04_38: "withdraw",
  MV_CH04_42: "lean",
  NM_CH04_43: "lean",
  MV_CH04_45: "camera",
  NM_CH04_46: "camera",
  NM_CH04_47: "camera",
  NM_CH04_51: "nod",
  NM_CH04_54: "look",
  NM_CH07_65: "pocket",
  NM_ST4_6_DEFEAT_20: "give",
  MV_CH12_40: "unwrap",
  MV_CH12_46: "pen",
  NM_CH12_68: "stop",
  NM_CH13_48: "bow",
  MV_CH14_10: "tilt",
  NM_CH14_23: "knot",
  MV_CH14_28: "touch",
  MV_CH14_31: "turnBack",
  MV_CH14_59: "sidle",
  MV_ST6_3_AFTER_16: "empty",
  MV_ST6_6_DEFEAT_48: "touch",
  NM_CH19_75: "large",
  NM_CH19_78: "finish",
});

const contacts = new Set([
  "NM_CH01_45",
  "MV_ST1_3_AFTER_11",
  "NM_ST1_6_AFTER_10",
  "MV_CH02_25",
  "NM_CH02_37",
  "MV_CH02_47",
  "NM_CH02_62",
  "MV_CH04_28",
  "NM_CH07_65",
  "NM_ST4_6_DEFEAT_20",
  "MV_CH12_40",
  "MV_CH12_46",
  "NM_CH12_68",
  "NM_CH13_48",
  "MV_CH14_10",
  "NM_CH14_23",
  "MV_CH14_28",
  "MV_CH14_31",
  "MV_CH14_59",
  "MV_ST6_3_AFTER_16",
  "MV_ST6_6_DEFEAT_48",
  "NM_CH19_75",
  "NM_CH19_78",
]);
export const isPartnerContact = key => contacts.has(key);

// Ink is rendered from the selected name. The final stroke has its own timing
// and stays the same size for a single glyph or a long name.
export function autograph(doc, parent, name, mud = false) {
  const ink = doc.createElement("div");
  const letters = doc.createElement("canvas");
  letters.width = 480; letters.height = 120;
  const flourish = doc.createElement("img");
  flourish.alt = "";
  flourish.src = mud ? stageArt.groove : stageArt.ink;
  ink.append(letters, flourish);
  ink.className = "cm-vn-ink";
  parent.append(ink);
  const ctx = letters.getContext?.("2d");
  if (!ctx) return () => {};
  ctx.font = 'italic bold 90px "DFKai-SB", serif';
  ctx.textBaseline = "middle";
  const long = ctx.measureText(name).width > 1050;
  const chars = Array.from(name);
  const split = Math.ceil(chars.length/2);
  if (long) ctx.font = 'bold 44px "DFKai-SB", serif';
  const width = long ? 360 : Math.min(360, ctx.measureText(name).width);
  const x = 198 + width/2;
  ink.dataset.end=String((x+4)/480);
  ctx.fillStyle = mud ? "#482112" : "#2f2136";
  ctx.shadowColor = mud ? "#ffe5a5" : "#fff";
  ctx.shadowOffsetY = mud ? 5 : 3;
  if (mud) {
    ctx.shadowOffsetX = 2;
    ctx.shadowBlur = 2;
    ctx.fillStyle = "#67341c";
  }
  if (long) {
    ctx.fillText(chars.slice(0,split).join(""), x-width, 26, 360);
    ctx.fillText(chars.slice(split).join(""), x-width, 74, 360);
  } else ctx.fillText(name, x-width, 65, 360);
  flourish.style.left = (x+4)/4.8+"%";
  return (letters, hook) => {
    const edge = letters < 1 ? x-width+(width+3)*letters : x+4+86*hook;
    ink.style.clipPath = "inset(0 "+(100-edge/4.8)+"% 0 0)";
  };
}

export const ramp = (t,a,b) => {
  const p = Math.max(0,Math.min(1,(t-a)/(b-a)));
  return p*p*(3-2*p);
};


// All movement is sampled on the director clock, including tap-to-finish.
// Positions are relative to the measured actor, not to a species number.
const reactions = {
  NM_CH01_09: "alert",
  NM_CH01_23: "alert",
  NM_ST1_3_BEFORE_10: "alert",
  MV_ST1_5_BEFORE_09: "alert",
  NM_ST1_6_BEFORE_06: "alert",
  NM_CH02_16: "alert",
  NM_CH02_34: "alert",
  NM_ST2_2_BEFORE_06: "alert",
  NM_ST2_6_AFTER_07: "alert",
  NM_CH01_61: "sweat",
  MV_ST1_2_AFTER_09: "sweat",
  NM_ST1_5_AFTER_08: "sweat",
  NM_ST1_6_ENTRANCE_09: "sweat",
  NM_ST1_6_AFTER_09: "sweat",
  MV_CH03_28: "sweat",
  NM_CH01_18: "pause",
  MV_ST1_6_DEFEAT_07: "pause",
  NM_ST2_3_AFTER_07: "pause",
  NM_CH01_14: "note",
  NM_ST1_6_AFTER_12: "note",
  NM_CH03_48: "note",
  NM_ST1_3_BEFORE_08: "question",
  NM_ST1_4_AFTER_07: "question",
  NM_ST1_5_AFTER_06: "question",
  NM_ST1_6_DEFEAT_08: "question",
  NM_ST2_3_BEFORE_08: "question",
  NM_ST2_4_BEFORE_06: "question",
  NM_ST2_6_BEFORE_09: "question",
  NM_ST2_6_DEFEAT_10: "question",
  NM_ST2_6_DEFEAT_14: "question",
  NM_CH03_09: "heart",
  NM_CH01_13: "anger",
};

// A contact close-up runs this long; a silent beat waits for it before it closes (storyVnDirector.js "mime").
export const DETAIL_SHOT_MS = 1700;
/** How long the partner's own cue for a line plays, in ms (0 when it has none or runs inside a crossing/contact). */
export function partnerCueMs(key) {
  const cue = PARTNER_CUES[key];
  if (!cue || ["watchTag", "crossing", "check", "offer"].includes(cue)) return 0;
  return shots[key] ?? (cue === "chin" ? "chin" : null) ? DETAIL_SHOT_MS : 0;
}

export function partnerCue({ key, stage, doc, clock, reduced, words }) {
  const cue = PARTNER_CUES[key], actor = stage.partnerActor?.();
  if (!actor || !cue || ["watchTag", "crossing", "check", "offer"].includes(cue)) return;
  const shot=shots[key] ?? (cue==="chin" ? "chin" : null);
  if (shot && stage.contactPlane) return detailShot({ stage, doc, clock, key, words, reduced },shot);
  const { wrap, body } = actor;
  const group = doc.createElement("div");
  group.className = "cm-vn-contact";
  group.dataset.cue = cue;
  group.setAttribute("aria-hidden","true");
  wrap.append(group);
  // Frame the entire speaking group, even when the previous close shot
  // kept the partner in bounds but clipped the neighbour.
  const viewport = doc.defaultView.innerWidth;
  stage.cam?.("wide", null, 0);
  const zoom = stage.viewScale();
  const left = wrap.getBoundingClientRect().left / zoom;
  const width = viewport / zoom;
  const dir = actor.x > .5 ? -1 : 1;
  const radius = Math.min(actor.radius,65);
  const height = Math.min(132,actor.bodyHeight);
  const gap = Math.max(20,radius*.68);
  const face = sign => {
    const next = sign > 0 ? "right" : "left";
    if (wrap.dataset.facing !== next) stage.face("partner",next);
  };
  const piece = (src, w, at, bottom) => {
    const el = doc.createElement(src ? "img" : "div");
    if (src) { el.src = src; el.alt = ""; }
    Object.assign(el.style, { width:w+"px", left:Math.min(width-left-w-4,Math.max(4-left,at-w/2))+"px", bottom:bottom+"px" });
    group.append(el);
    return el;
  };
  const layer = (frame,id) => frames[frame].layers.find(l=>l.id===id).file;
  const attachments = [], attached=[];
  const add = fn => attachments.push(fn);
  const field = (src,w=58) => piece(src,w,dir*(gap+12),-3);
  const wave = t => Math.sin(Math.PI*t);
  const twice = t => Math.abs(Math.sin(2*Math.PI*t));
  const reaction=reactions[key];
  if (reaction) {
    const bubble=pixelSign(piece(null,40,0,height+13),reaction,40);
    add(t=>{
      bubble.style.translate="0 "+(-9*wave(ramp(t,0,.35)))+"px";
      bubble.style.opacity=String(ramp(t,0,.12));
    });
  }
  const wet = groundWriting(key);
  if (wet) {
    const reveal=cue==="sidle", own=reveal || cue==="lean";
    const ink=piece(null,94,0,-25);
    ink.className="cm-vn-trace";
    surface(ink, "earth");
    const write=autograph(doc,ink,own?words.partner:words.tamer,true);
    const mud=piece(layer("signed","dirt"),73,0,-16);
    mud.style.height="23px";
    add(t=>{
      const step=cue==="stomp"?ramp(t,.29,.41):1;
      const uncover=reveal?ramp(t,.16,.58):1;
      mud.style.opacity=String(cue==="guard"?0:step*(own?1-uncover:.88));
      mud.style.scale=String(.6+.4*step);
      write(uncover,own?uncover:0);
    });
  }
  if (key==="NM_ST1_4_AFTER_07") {
    const tag=field(props.tag.file.blank,56);
    add(t=>{ tag.style.translate="0 "+(-10*wave(t))+"px"; });
  }
  if (key==="NM_ST1_6_BEFORE_06") field(layer("carry","rescue"),89);
  if (key==="NM_CH02_16") {
    piece(PLAYER_HOOD,60,dir*91,0);
    const claw=piece("assets/production/story/stills/events/layers/claw.webp",102,dir*143,height*.54);
    add(t=>{claw.style.translate=(-dir*39*ramp(t,.06,.65))+"px 0";});
  }
  if (key==="NM_ST2_3_BEFORE_08") piece(layer("arrow","post"),83,dir*82,height+23);
  if (key==="NM_ST2_4_BEFORE_06") {
    const dragon=stage.contactPlane?.().actors.get("rivalMon");
    if (dragon) {
      const tag=piece(props.tag.file.blank,42,0,dragon.bodyHeight*.74);
      tag.style.position="absolute";
      tag.style.left="-33px";
      tag.style.rotate="-19deg";
      dragon.wrap.append(tag);
      add(t=>{tag.style.rotate=(-19+20*wave(t))+"deg";});
      attached.push(tag);
    }
  }
  if (key==="NM_ST2_6_AFTER_07" || key==="NM_CH04_25") {
    const boat=piece(layer("fly","boat"),93,dir*78,height+8);
    add(t=>{const sail=ramp(t,.05,.91);boat.style.transform="translate("+(-dir*sail*135)+"px,"+(-27*sail)+"px) scale("+(1-.7*sail)+")";boat.style.opacity=String(1-ramp(t,.64,1));});
  }
  if (key==="NM_ST1_4_AFTER_08" || key==="NM_ST1_6_DEFEAT_08") {
    const branch=piece(layer("bend","bough"),178,dir*78,height+23);
    add(t=>{branch.style.translate=(-dir*35*t)+"px 0";});
  }
  if (key==="NM_ST2_6_DEFEAT_10") {
    // Look back to the speaker after counting the boats.
    face(dir);
  }
  if (cue==="duck") {
    for (let i=0;i<5;i++) {
      const badge = piece(layer("volley","blade0"),13,0,0);
      add(t=>{
        const u=ramp(t,.105*i,.105*i+.37);
        badge.style.opacity = String(u>0 && u<1 ? 1 : 0);
        badge.style.transform = "translate("+(115-200*u)+"px,"+(-height*.75-24*wave(u))+"px) rotate(72deg)";
      });
    }
  }
  if (cue==="take") {
    const tablet=field(layer("signed","tablet"),58);
    add(t=>{tablet.style.translate=(dir*(1-ramp(t,0,.42))*38)+"px "+(-40*(1-ramp(t,0,.42)))+"px";});
  }
  if (cue==="struggle") {
    const root=piece(layer("coils","ring0"),radius*1.85,0,-6);
    root.style.height="33px";
    add(t=>{root.style.scale=String(1.15-.25*ramp(t,0,.52));});
  }
  if (cue==="save") {
    const player=piece(PLAYER_HOOD,62,-gap,0);
    add(t=>{player.style.translate=(-Math.min(48,Math.max(0,left-gap-36))*ramp(t,.15,.36))+"px";player.style.opacity=String(1-ramp(t,.21,.49));});
  }

  if (cue==="duck" || key==="NM_ST2_2_BEFORE_06") stage.partnerClip?.("idle");
  const clip = { sprint:"run", jump:"cheer", turnBack:"walk" }[cue];
  if (clip && !reduced) stage.partnerClip(clip);
  let live=true;
  clock.play(reduced ? 0 : cue==="duck" ? frames.volley.ms : 1180,t=>{
    if (!live) return;
    const u=ramp(t,.06,.64), arc=wave(u), bounce=twice(u);
    let x=0,y=0,angle=0,scale=1,h=1;
    switch(cue) {
      case "look": case "glance": case "invite":
        if (key==="NM_ST1_4_AFTER_07") {face(dir); angle=dir*20*u; break;}
        face((t<.3 || cue==="glance" && t>.74) ? dir : -dir); angle=dir*7*arc; break;
      case "guard": x=dir*36*u; h=1-.16*u; break;
      case "sprint": x=dir*50*u; y=-8*bounce; break;
      case "turnBack": face(t<.64 ? dir : -dir); x=dir*36*u; y=-11*bounce; break;
      case "stomp": y=-36*wave(ramp(t,0,.38)); x=dir*22*(u-1); h=1-.24*wave(ramp(t,.32,.58)); break;
      case "proud": case "stand": h=.7+.35*u; y=-4*u; break;
      case "stop": h=1-.08*arc; break;
      case "sidle": x=dir*(wet?58:17)*u; y=-4*arc; break;
      case "lean": case "take": x=dir*14*u; angle=dir*13*u; break;
      case "jump": y=-32*wave(ramp(t,.18,.88)); break;
      case "ready": h=1-.23*u; angle=dir*9*u; break;
      case "withdraw": x=-dir*21*u; y=-7*arc; break;
      case "tilt": angle=dir*16*u; break;
      case "shake": angle=23*Math.sin(u*4*Math.PI); x=12*Math.sin(u*4*Math.PI); break;
      case "up": face(dir); angle=-dir*(16*u+10*bounce); h=1+.07*u; break;
      case "duck": h=1-.28*(ramp(t,0,.13)-ramp(t,.87,1)); break;
      case "struggle": x=8*Math.sin(t*6*Math.PI)*wave(t); break;
      case "save": face(-1); x=-40*u; y=-24*arc; h=1-.4*u; break;
      case "nod": face(dir); angle=13*dir*bounce; h=1-.15*bounce; y=-16*bounce; break;
      case "shiver": x=4*Math.sin(t*12*Math.PI)*arc; break;
      case "pounce": x=dir*46*u; y=-25*arc; h=1-.14*wave(ramp(t,.52,.83)); break;
      case "tie": angle=dir*6*arc; break;
    }
    // Allow for tilt, the horizontal reach of a wide atlas and the
    // transparent space either side of the pivot.
    const extent = Math.max(radius, actor.radius, (actor.sprite?.element.offsetWidth ?? 0)*.5);
    const padding = extent*scale + Math.abs(Math.sin(angle*Math.PI/180))*height*h + 4;
    // A concurrent move can finish after the first sample. Clamp against
    // its destination as well as the initial spot (e.g. the pier retreat).
    const current = wrap.getBoundingClientRect().left;
    const magnification = stage.viewScale();
    const safeLeft = Math.min(current,left*zoom)/magnification;
    const safeRight = (viewport-Math.max(current,left*zoom))/magnification;
    const dx=Math.min(safeRight-padding,Math.max(padding-safeLeft,x));
    body.style.transform="translate("+dx+"px,"+y+"px) rotate("+angle+"deg) scale("+scale+","+scale*h+")";
    for (const draw of attachments) draw(t);
    if (t===1 && clip && !reduced) stage.partnerClip("idle");
  });
  return () => {
    live=false;
    for (const el of attached) el.remove();
    group.remove();
    body.style.transform="";
    if (clip && !reduced && stage.partnerActor()===actor) stage.partnerClip("idle");
  };
}

// Blocking in a 375-unit window on the stage. Each line owns its sightlines,
// including the space for the last stroke and the return gesture.
const shots = {
  MV_ST1_2_BEFORE_09: "showMark",
  MV_ST1_6_DEFEAT_07: "rest",
  NM_ST1_6_AFTER_09: "late",
  NM_CH03_48: "ropeReply",
  NM_ST1_6_AFTER_10:"dip", NM_CH01_06:"headphones", MV_CH01_19:"tap", NM_CH01_22:"race", NM_CH01_25:"mud",
  NM_CH01_33:"short", MV_CH01_35:"gap", MV_CH01_37:"pin", NM_CH01_38:"cell",
  MV_CH01_40:"lift", NM_CH01_41:"steady", NM_CH01_45:"write", MV_CH01_46:"hook",
  NM_CH01_48:"protect", MV_CH01_51:"print", NM_CH01_52:"printed", MV_CH01_55:"turn",
  NM_ST1_3_AFTER_10:"offerTag", NM_ST1_5_BEFORE_07:"guardTag",
  NM_ST1_6_DEFEAT_17:"wood", NM_ST1_6_AFTER_08:"tree", NM_CH02_08:"askTree",
  NM_CH02_12:"hush", MV_CH02_18:"float", MV_CH02_25:"claw", NM_CH02_33:"missing",
  NM_CH02_35:"show", NM_CH02_36:"point", NM_CH02_37:"retry", NM_CH02_41:"again",
  MV_CH02_45:"hide", NM_CH02_46:"peek", NM_ST2_1_AFTER_07:"missing",
  MV_CH03_25:"time", MV_ST2_4_AFTER_07:"window", NM_ST1_2_BEFORE_07:"compareTags",
  NM_ST1_3_BEFORE_10:"guard", MV_CH03_28:"flip", NM_CH03_31:"loops", NM_CH03_33:"grab", NM_CH03_34:"step",
  MV_CH03_38:"cast", NM_CH03_43:"rescue", MV_ST2_6_ENTRANCE_07:"wave",
  NM_ST2_6_ENTRANCE_08:"wave", MV_CH04_14:"shift", NM_CH04_16:"sea",
  MV_CH04_28:"farewell", NM_CH04_37:"medicine", MV_CH04_38:"span", MV_CH04_42:"reach",
  NM_CH04_43:"phone", MV_CH04_45:"lens", NM_CH04_46:"belly", NM_CH04_47:"retreat",
  NM_CH04_54:"draw", NM_CH07_65:"pocket", NM_ST4_6_DEFEAT_20:"give",
  MV_CH12_40:"unwrap", MV_CH12_46:"pen", NM_CH12_68:"keep", NM_CH13_48:"bow",
  MV_CH14_10:"tilt", NM_CH14_23:"knot", MV_CH14_28:"finger", MV_CH14_31:"return",
  MV_CH14_59:"beside", MV_ST6_3_AFTER_16:"empty", MV_ST6_6_DEFEAT_48:"forehead",
  NM_CH19_75:"large", NM_CH19_78:"finish",
};

const art = (frame,id) => frames[frame].layers.find(l=>l.id===id).file;
const stageArt = Object.freeze({
  earth: "assets/production/story/props/stage.earth-6bd48234e70bc9d6.webp",
  paper: "assets/production/story/props/stage.paper-d2d83a3b151cdabe.webp",
  desk: "assets/production/story/props/stage.desk-f8dbc9aadd68e693.webp",
  point: "assets/production/story/props/stage.point-45ffb6b087e7de60.webp",
  ink: "assets/production/story/props/stage.ink-6c3fd2ac101cfac2.webp",
  groove: "assets/production/story/props/stage.groove-b30233187b83a839.webp",
  longArm: "assets/production/story/props/stage.longArm-07d3fb879d5709da.webp",
  folds: "assets/production/story/props/stage.folds-76c5f2fe5cb243ed.webp",
  scribe: "assets/production/story/props/stage.scribe-0af2fd975c85aa68.webp",
  wave: "assets/production/story/props/stage.wave-21d9d8731bf307af.webp",
  knee: "assets/production/story/props/stage.knee-6105d4e1b77b31dc.webp",
  pocket: "assets/production/story/props/stage.pocket-0e8307b9207aa8dd.webp",
  board: "assets/production/story/props/stage.board-4d711c8cb50e3b4b.webp",
  cells: "assets/production/story/props/stage.cells-310b5e7f2382752d.webp",
  pier: "assets/production/story/props/stage.pier-11a29922d0798f70.webp",
  hull: "assets/production/story/props/stage.hull-c8612a3415fd7f75.webp",
  window: "assets/production/story/props/stage.window-b5381b89be3cef1c.webp",
  slot: "assets/production/story/props/stage.slot-db3ade6507663bbf.webp",
  cloth: "assets/production/story/props/stage.cloth-607de9c47c4015f6.webp",
  patch: "assets/production/story/props/stage.patch-4d4e278787be2d5b.webp",
  cord: "assets/production/story/props/stage.cord-4122cd31ecf547fe.webp",
  rope: "assets/production/story/props/stage.rope-efd67a3bb0aa3538.webp",
  dab: "assets/production/story/props/stage.dab-139cb3541dcf0cb9.webp",
  spark: "assets/production/story/props/stage.spark-4cb4d7d01cb34668.webp",
  reach: "assets/production/story/props/stage.reach-949ab01cd1a5bd56.webp",
  cup: "assets/production/story/props/stage.cup-4826d25edacfbe4b.webp",
  phones: "assets/production/story/props/stage.phones-350e28b28f45af0c.webp",
  fist: "assets/production/story/props/stage.fist-0bf0a9767e8e2226.webp",
  spread: "assets/production/story/props/stage.spread-272bbbe4e53c4fef.webp",
  press: "assets/production/story/props/stage.press-29cc7e64e4e16399.webp",
  open: "assets/production/story/props/stage.open-ada37b7689fdfe48.webp",
  lift: "assets/production/story/props/stage.lift-272407c0e345a78d.webp",
  barrier: "assets/production/story/props/stage.barrier-60ef5dde4d1c7afe.webp",
  bracket: "assets/production/story/props/stage.bracket-c37027b6fda30f1e.webp",
});

function surface(node, name) {
  node.style.backgroundImage = 'url("' + stageArt[name] + '")';
  node.style.backgroundSize = "100% 100%";
  node.style.backgroundRepeat = "no-repeat";
  return node;
}

// Preload the same pose that will meet the actor on the ground plane.
function handPose(shot, key) {
  switch (shot) {
    case "show": case "finish": return "press";
    case "tap": case "give": case "pen": return "open";
    case "lift": case "steady": return "lift";
    case "chin": return key === "MV_CH02_47" ? "reach" : "cup";
    case "bow": return "reach";
    case "finger": return "spread";
    case "forehead": return "fist";
  }
}

// Only warm the surfaces and gestures used by this line.
const materials = {
  tap: ["spark"], mud: ["earth","groove","point"], dip: ["board","groove","point","dab"],
  short: ["paper","ink","cord"], gap: ["paper","ink","cord"],
  pin: ["cells","ink"], cell: ["cells","ink"], lift: ["desk"], steady: ["desk"],
  write: ["paper","ink","scribe"], hook: ["paper","ink","scribe"],
  protect: ["paper","ink"], print: ["slot","ink"], printed: ["ink"], turn: ["ink"],
  missing: ["ink"], guardTag: ["ink"], float: ["ink"], claw: ["ink"],
  show: ["paper","ink","knee"], point: ["paper","ink","spark"],
  retry: ["paper","ink","point","spark"], again: ["paper","ink"],
  hide: ["paper","ink"], peek: ["paper","ink"], lens: ["ink"],
  window: ["window","desk","point"], cast: ["pier","rope"], rescue: ["pier","rope"],
  shift: ["pier"], farewell: ["pier","wave","hull"], span: ["desk"],
  reach: ["longArm","window","pier"], medicine: ["patch"],
  headphones: ["phones"], time: ["barrier"], draw: ["bracket"],
  large: ["cells","ink","scribe"], finish: ["cells","ink","scribe"],
  pen: ["cloth"], finger: ["point","fist"], forehead: ["spread"],
  pocket: ["pocket","fist"], unwrap: ["cloth","fist"], knot: ["cloth"],
  empty: ["cloth","ink"], keep: ["cloth"],
};

function groundWriting(key) {
  return /^(?:NM|MV)_CH01_(09|11|13|14|17|18|23)$/.test(key);
}

export function contactFiles(key) {
  if (shots[key] === "showMark" || shots[key] === "offerTag") return [props.tag.file.mark];
  if (key === "NM_ST1_4_AFTER_07" || key === "NM_ST2_4_BEFORE_06") return [props.tag.file.blank];
  if (groundWriting(key)) return [stageArt.earth, stageArt.groove];
  if (key === "NM_ST2_6_DEFEAT_10") return [stageArt.point];
  const shot = shots[key] ?? (PARTNER_CUES[key] === "chin" ? "chin" : null);
  const pose = handPose(shot, key);
  const names = pose ? [pose, "folds"] : [];
  if (key === "NM_CH02_62") names.push("paper", "ink");
  names.push(...(materials[shot] ?? []));
  const files = names.map(name => stageArt[name]);
  if (["print","printed","turn","missing","guardTag","float","claw","lens","window"].includes(shot)) files.push(props.tag.file.blank);
  return files;
}

function detailShot({ stage, doc, clock, key, words, reduced }, shot) {
  const { ground, actors, size } = stage.contactPlane();
  const actor = actors.get("partner");
  let { w, groundY } = size();
  const fitUnit=()=>Math.max(.45,Math.min(w/375,(groundY-38)/194,1.65));
  let unit=fitUnit();
  const foreground = doc.createElement("div");
  foreground.className = "cm-vn-contact cm-vn-blocking";
  foreground.setAttribute("aria-hidden","true");
  foreground.dataset.cue = shot;
  const back = foreground.cloneNode();
  back.style.zIndex = "0";
  ground.append(back, foreground);
  ground.dataset.detail = shot;
  const near = ground.parentElement;
  const far = near.previousElementSibling;
  const placed = new Map();
  const draws = [];
  const add = f => draws.push(f);
  const has = (...names) => names.includes(shot);
  const mid = t => ramp(t,.06,.69);
  const arch = t => Math.sin(Math.PI*t);
  const beat = (t,a,b) => arch(ramp(t,a,b));
  const face = (right, who=actor) => {
    const dir = right ? "right" : "left";
    if (who && who.wrap.dataset.facing!==dir) stage.face(who.key,dir);
  };
  const piece = (src,x,y,width,behind=false) => {
    const el = doc.createElement(src?"img":"div");
    if (src) { el.alt=""; el.src=src; }
    Object.assign(el.style,{width:width+"px",left:x-width/2+"px",bottom:y+"px"});
    (behind?back:foreground).append(el);
    return el;
  };
  function hand(x, y, width, behind = false) {
    const pose = handPose(shot, key);
    // Keep the original 108:48 and 156:98 contact boxes and wrist pivots.
    const el = piece(null, x, y, width, behind);
    const fingers = has("finger", "forehead");
    el.style.aspectRatio = fingers ? "156 / 98" : "108 / 48";
    const layer = (name, left, top, span, height) => {
      const img = doc.createElement("img");
      img.alt = "";
      img.src = stageArt[name];
      Object.assign(img.style, { position: "absolute", left, top, width: span, height, maxWidth: "none" });
      el.append(img);
      return img;
    };
    const [top, height] = {
      reach: [30, 64], cup: [30, 63], lift: [31, 62], open: [17, 70],
      press: [17, 64], spread: [36, 50], fist: [36, 50],
    }[pose];
    // Preserve the painted folds' aspect ratio. Only the cuff overlaps.
    const sleeve = layer("folds", "auto", top + "%", "auto", height + "%");
    sleeve.style.right = "91%";
    if (has("finish")) sleeve.style.width = Math.max(230,w/(2*unit)-176)+"px";
    if (has("forehead")) {
      const fist = layer("fist", "0", "23%", "72%", "60%");
      const spread = layer("spread", "0", "0", "100%", "100%");
      add(t => {
        const open = ramp(t, .64, .76);
        spread.style.opacity = String(open);
        fist.style.opacity = String(1 - open);
      });
    } else {
      layer(pose, "0", "0", "100%", "100%");
    }
    return el;
  }
  function move(el,x,y,deg=0,scale=1) {
    el.style.transform="translate("+x+"px,"+(-y)+"px) rotate("+deg+"deg) scale("+scale+")";
  }
  function badge(x,y,width,name=words.partner) {
    const card=piece(null,x,y,width);
    const img=doc.createElement("img");
    img.alt=""; img.src=props.tag.file.blank; card.append(img);
    card.className="cm-vn-badge";
    const write=autograph(doc,card,name);
    write(1,1);
    return {card,write};
  }
  const form = (x,y,width,stock="paper") => {
    const page=piece(null,x,y,width);
    page.className="cm-vn-sheet";
    surface(page, stock);
    page.style.height=Math.round(width*.43)+"px";
    return page;
  };
  // Keep all cast nodes in the ground layer. Fit against the idle cell,
  // not the transparent atlas margins. Snap the crop to packed pixels.
  const mark = (who,x,y=0,height=142,width=153) => {
    if (!who) return null;
    const pixel = who.sprite?.scale || 1;
    const fit = Math.min(height/who.bodyHeight,width/(2*who.radius))*unit;
    const scale = who.sprite && pixel*fit>=1 ? Math.floor(pixel*fit)/pixel : fit;
    const pos={ x,y,scale,angle:0, height:who.bodyHeight*scale/unit, radius:who.radius*scale/unit };
    placed.set(who,pos);
    who.wrap.dataset.mark="true";
    if (who.key === "rivalMon" && who.species != null && who.species === actor.species && /^(?:NM|MV)_CH03_/.test(key)) {
      who.wrap.dataset.twin="true";
    }
    return pos;
  };
  const extra = (id,...params) => mark(actors.get(id),...params);
  const hero=mark(actor,90,0,168,150);
  const shrink = factor => {
    hero.scale*=factor; hero.height*=factor; hero.radius*=factor;
  };
  if (!has("chin","tap","bow","finger","forehead","give","pen","lift","steady","lens","belly","retreat","hide","peek")) face(true);
  const camera=2;
  let live=true, clip;
  const sign=(id,size=40)=>{
    const file = { point:stageArt.point, wave:stageArt.wave, grip:stageArt.fist }[id];
    if (!file) return pixelSign(piece(null,0,0,size),id,size);
    const img=piece(file,0,0,size);
    img.dataset.gesture=id;
    return img;
  };
  const locked=has("write","dip","retry","farewell","large","finish","hook","protect","pin","cell","turn","finger","forehead") || key==="NM_CH02_62";
  if (locked) {
    stage.partnerClip("idle");
    actor.frozen=true;
    for (const cell of actor.cells ?? []) cell.currentTime=0;
  }
  const anchor=()=>bodyAnchors(actor,hero);
  if (has("showMark","rest","late","ropeReply")) {
    shrink(.83);
    if (has("showMark")) {
      extra("neighborA",278,0,116,135);
      const tag=piece(props.tag.file.mark,209,-8,92);
      add(t=>{const u=mid(t); hero.x=77+25*u; hero.angle=10*u; move(tag,17-51*u,0);});
    } else if (has("ropeReply")) {
      extra("rivalMon",268,0,125,130);
      add(t=>{hero.y=18*beat(t,.13,.61);});
    } else {
      piece(art("canopy","elder"),268,0,166,true);
      if (has("rest")) piece(art("signed","tablet"),192,-5,76);
      add(t=>{hero.angle=has("rest")?12*mid(t):-9*mid(t); if(has("late"))face(t<.26);});
    }
  } else if (has("write","dip","retry","large","finish","hook","mud")) {
    const dip=has("dip"), retry=has("retry"), mud=has("mud");
    const final=has("large","finish"), hook=has("hook","finish");
    const page=form(238,-30,240,dip?"board":mud?"earth":final?"cells":"paper");
    page.style.height="66px";
    if (dip) {
      page.className="cm-vn-trace";
      piece(art("signed","dirt"),129,-33,99);
    }
    if (mud) page.className="cm-vn-trace";
    const write=autograph(doc,page,mud?words.tamer:words.partner,dip||mud);
    if (final) {
      page.firstChild.style.width="116%";
      page.firstChild.style.left="-9%";
    }
    if (has("finish")) {
      const palm=hand(340,-44,70);
      palm.style.scale="-1 1";
    }
    page.firstChild.style.top="3%";
    const end=Number(page.firstChild.dataset.end ?? .61);
    const pen=has("write","large","hook","finish");
    const glove=pen ? piece(props.pen.file.hand,0,0,66) : null;
    if (glove) glove.dataset.gesture="grip";
    const dot=dip||retry?piece(dip?stageArt.dab:stageArt.spark,0,0,dip?21:48):null;
    if (dot) dot.className="cm-vn-glint";
    const pause=retry?sign("sweat"):null;
    add(t=>{
      const u=ramp(t,dip?.45:.1,.83);
      const press=ramp(t,.02,.28)-ramp(t,.68,.92);
      const dab=ramp(t,.05,.24)-ramp(t,.25,.49);
      const lift=dip?beat(t,.24,.48):0;
      const sweep=retry?ramp(t,.29,.66):u;
      let x=retry?118+233*end+36*sweep-66:122+230*(.83-end+(2*end-.83)*u);
      if(final) x=99+(x-122)*1.16;
      if(hook) x=(final?99:122)+(end+.15*u)*(final?267:230);
      if(mud) x=122+230*(.83-end+(2*end-.83)*(.7+.3*u));
      const tail=dip||mud?ramp(t,.83,.97):0;
      x=Math.min(307,x+34*tail);
      const y=hook?-7+30*u:retry?-2+28*sweep+21*(1-press):4+8*Math.sin(6*Math.PI*u);
      const px=dip?134+(x-134)*ramp(t,.25,.48):x;
      const py=dip?y-14*dab+32*lift+21*tail*tail:y+21*tail*tail;
      if(retry)move(page,-66,0);
      write(retry||hook?1:mud?.7+.3*u:u,hook?u:tail);
      const a=anchor();
      hero.x=px-Math.min(a.front*.64,40)+(pen?4:-13);
      hero.y=36+py*.46+(pen?5:0);
      hero.angle=5+6*(retry?press:dip?dab:arch(u));
      if (glove) move(glove,px+16,py-9);
      if (dot) {
        move(dot,px,py-(dip?10:21));
        dot.style.opacity=String(dip?ramp(t,.14,.23)*(1-ramp(t,.74,.91)):press);
      }
      if(mud) hero.x-=92*(1-u);
      if(pause) {
        move(pause,hero.x,Math.min((groundY-68)/unit-40,hero.y+a.head));
        pause.style.opacity=String(ramp(t,.71,.91));
      }
    });
  } else if (has("time","window","compareTags","guard")) {
    if (has("time")) {
      piece(stageArt.barrier,259,0,142);
    }
    if (has("window")) {

      piece(art("tentacles","lineUp"),261,0,184,true);
      piece(stageArt.desk,267,-20,208).className="cm-vn-counter";
      piece(props.tag.file.blank,235,12,58);
      const point=pixelSign(piece(null,0,0,30),"point",30);
      add(t=>move(point,195+80*mid(t),141));
    }
    if (has("compareTags")) extra("neighborA",274,0,101,138);
    if (has("guard")) {
      extra("neighborA",264,0,137,144);
      const roots=piece(art("trapped","roots"),284,-30,177,true);
      roots.style.transformOrigin="100% 75%";
      add(t=>move(roots,-80*mid(t),0,0,.21+mid(t)));
    }
    face(false);
    add(t=>{face(t>.12);hero.x=77+44*mid(t);hero.angle=11*mid(t);});
  } else if (has("short","gap","pin","cell","protect","show","point","again")) {
    const pin=has("pin","cell"), point=has("point");
    const page=form(point?215:261,point?-56:-39,point?238:194,pin?"cells":"paper");
    if (pin) {
      page.style.height="66px";
    }
    const write=autograph(doc,page,words.partner);
    const pen=has("short","gap") ? piece(props.pen.file.hand,207,23,68) : null;
    const cord=pen?piece(stageArt.cord,172,122,124,true):null;
    if (cord) cord.className="cm-vn-cord";
    if (has("show")) {
      for(const x of [209,309]) {
        const knee=piece(stageArt.knee,x,-49,128,true);
        if (x>250) knee.style.scale="-1 1";
      }
      hand(334,-44,76).style.scale="-1 1";
    }
    const trace=point?piece(stageArt.spark,0,0,62):null;
    if (trace) trace.className="cm-vn-glint";
    const start=Number.parseFloat(page.firstChild.dataset.end);
    add(t=>{
      const u=mid(t), tip=ramp(t,.32,.66);
      const press=point?ramp(t,.06,.32)-ramp(t,.69,.93):u;
      write(pin||pen?0:1,has("protect")?1:0);
      if (pin) {
        const stop=has("cell")?1:u;
        move(page,-61*stop,0);
        hero.x=84+28*stop;
        hero.angle=20*stop;
        hero.y=27-stop*Math.min(29,anchor().mouth*.64);
      } else {
        hero.x=point?96+74*press:80+11*press;
        hero.angle=has("protect")?-9*u:press*(point?19:10);
        hero.y=point?31+15*beat(t,.42,.8):19;
        if (has("again")) move(page,0,0,-4*arch(u));
      }
      if (pen) {
        move(pen,31*u-14,73-26*u);
        // Anchor the brass ferrule halfway along the moving pen.
        const dx=83+31*u, dy=4+26*u;
        cord.style.transform="rotate("+Math.atan2(dy,dx)+"rad) scaleX("+Math.hypot(dx,dy)/124+")";
      }
      if (trace) {
        move(page,-24*press,0);
        move(trace,96+235*start+32*tip-24*press,-30+39*tip);
        trace.style.opacity=String(press);
      }
    });
  } else if (has("print","printed","turn","missing","offerTag","guardTag")) {
    const {card,write}=has("offerTag") ? {card:piece(props.tag.file.mark,261,-6,155)} : badge(261,-6,155);
    if (has("print")) piece(stageArt.slot,260,164,181,true).className="cm-vn-slot";
    add(t=>{
      const u=mid(t);
      if (has("missing")) write(1,key==="NM_ST2_1_AFTER_07"?0:1-ramp(t,.08,.48));
      const angle=has("turn")?12*(1-u):0;
      const dx=has("offerTag")?-38+48*ramp(t,.08,.39):has("guardTag")?-33*u:0;
      move(card,dx,has("print")?58*(1-u):has("turn")?28*u:0,angle);
      if (has("printed")) face(t<.57);
      if (has("missing") && key==="NM_ST2_1_AFTER_07") face(t<.74);
      hero.angle=has("turn")?-10*u:has("print","missing")?24*u:14*u;
      hero.x=has("guardTag")?96-15*u:has("turn")?149:90;
      if (has("turn")) {
        face(t>.35);
        hero.y=12*u;
        move(card,(-112+Math.min(68,anchor().front*.69))*u,-29*u,angle,1-.65*u);
      }
      if (has("print","missing")) hero.y=-13*u;
    });
  } else if (has("lift","steady","tap","chin","bow","forehead","finger","give","pen")) {
    face(false);
    const lift=has("lift","steady"), tap=has("tap");
    const high=has("forehead")?anchor().head*.46:0;
    const player=hand(112,high-29,149,true);
    if (lift) piece(stageArt.desk,235,10,249,true).className="cm-vn-counter";
    const fold=key==="NM_CH02_62"?form(306,-8,116):null;
    // Broad upright silhouettes can hide the entire palm behind a wing.
    const cupped=fold && actor.metrics?.height>20 && hero.radius>anchor().head*.55;
    if (fold) {
      autograph(doc,fold,words.partner)(1,0);
      if (cupped) foreground.append(player);
    }
    const sweet=has("give")?piece(props.sweet.file.corner,178,14,58):null;
    const pen=has("pen")?piece(props.pen.file.hand,190,30,48):null;
    const cloth=pen?piece(stageArt.cloth,300,-3,117):null;
    if (cloth) cloth.className="cm-vn-gauze";

    const glints=tap?[0,1].map(()=>piece(stageArt.spark,156,-4,22)):[];
    add(t=>{
      const u=mid(t), start=key==="MV_CH02_47"?ramp(t,.18,.65):1;
      const knock=beat(t,.04,.35)+beat(t,.43,.74);
      const nod=key==="NM_CH02_60"?beat(t,.12,.79):0;
      const up=["MV_CH02_58","NM_CH02_65","NM_CH02_66"].includes(key)?u:0;
      hero.x=189+(1-start)*63+(has("bow")?48*u:0);
      if (has("give","pen")) hero.x=229+15*(1-u);
      if (has("finger","forehead")) {
        hero.x=248-(has("forehead")?72:35)*u;
      }
      hero.y=has("finger")?32+21*beat(t,.1,.68):lift?57*(has("lift")?u:1):tap?46*(1-knock):18*(1-start)+9*up;
      hero.angle=has("forehead")?-24*u:tap?-18*knock:has("bow")?-32*beat(t,.35,.98):-12*start-19*nod+16*up;
      if (key==="NM_CH02_49") hero.angle=-12-14*u;
      if (has("finger")) {
        const choose=ramp(t,.48,.68);
        hero.x=244-(84-Math.min(50,anchor().front*.6))*choose;
        hero.y=32+21*beat(t,.1,.68)-29*choose;
      }
      move(player,-78*(1-(key==="MV_CH02_47"?ramp(t,0,.32):1))-(has("forehead")?19*ramp(t,.62,.92):0),hero.y*(lift?1:0)+up*9);
      if (has("chin") && !fold) {
        const a=anchor();
        hero.x=156+a.front*.72+(1-start)*63;
        move(player,-78*(1-start),hero.y+Math.max(4,Math.min(hero.height*.46,a.mouth)));
      }
      if (fold) {
        const a=anchor();
        hero.x=162+a.front*.54;
        hero.y=8;
        hero.angle=-19;
        // Ground-hugging forms rest low. For taller creatures the chin is
        // above the forelimbs. Keep the palm against the same idle cell.
        move(player,cupped?-19:-5,Math.max(6,Math.min(hero.height*.49,a.mouth+7)));
        move(fold,0,-43*u,24*u,1-.82*u); fold.style.opacity=String(1-u); }
      if (sweet) move(sweet,-70*u,18*arch(u)-18*u);
      if (pen) {
        move(pen,-92*ramp(t,.03,.42),-32*u,-42*u);
        cloth.style.scale=String(.1+.9*ramp(t,.48,.95))+" 1";
      }
      glints.forEach((g,i)=>{
        g.className="cm-vn-glint";
        const pulse=beat(t,.16+i*.39,.36+i*.39);
        g.style.opacity=String(pulse); g.style.scale=String(1+pulse);
      });
    });
  } else if (has("hide","peek")) {
    const paper=form(183,-66,173);
    autograph(doc,paper,words.partner)(1,0);
    hero.x=183;
    face(false);
    add(t=>move(paper,0,(has("peek")?1:mid(t))*Math.max(19,anchor().mouth+4)));
  } else if (has("float","claw")) {
    const hood=piece(PLAYER_HOOD,150,0,109,true);
    const hit=has("claw");
    if (hit) stage.partnerClip("idle");
    const {card,write}=badge(170,1,84,hit?words.partner:words.tamer);
    const claw=piece("assets/production/story/stills/events/layers/claw.webp",324,0,173);
    claw.style.transformOrigin="center";
    add(t=>{
      const push=ramp(t,.02,.29), reach=ramp(t,.22,.49), recoil=ramp(t,.74,.95);
      hero.x=hit?86+47*push-5*recoil:81;
      hero.angle=hit?8*push-64*recoil:8*push;
      hero.y=hit?14*arch(push)+11*recoil:0;
      move(hood,hit?-91*push:49,0,hit?-35*push:0);
      hood.style.opacity=String(hit?1-push:1);
      const x=hit?hero.x+Math.min(94,hero.radius+28):206+45*reach;
      const y=hit?-6:8+68*reach;
      move(card,x-170,y);
      move(claw,x+70-324+103*(1-reach)+(hit?0:119)*recoil,y-5);
      claw.style.transform+=" scaleX(-1)";
      if (hit) {
        actor.frozen=t>=.49&&t<.74;
        write(1,1-ramp(t,.73,.87));
      }
    });
  } else if (has("tree","askTree","wood","hush")) {
    if (has("hush")) extra("hushMon",296,0,154,129);
    else piece(art("canopy","elder"),274,0,184,true);
    if (has("wood","hush")) piece(art("signed","tablet"),211,-22,111);
    if (has("askTree")) face(false);
    add(t=>{
      if (has("askTree")) face(t>.25);
      hero.x=79+(has("wood")?0:28)*mid(t);
      hero.angle=(has("wood")?21:-14)*mid(t);
    });
  }
  else if (has("loops","grab","step","cast","rescue","flip")) {
    shrink(.82);
    if (!has("flip")) extra("rivalMon",211,0,107,105);
    if (has("flip")) {

      const boat=piece(art("fly","boat"),293,67,110);
      const foam=piece(art("reef","wash"),294,-28,174,true);
      foam.style.maskImage="linear-gradient(90deg,transparent,#000 16% 78%,transparent)";
      face(false);
      add(t=>{
        face(t>.2);
        move(boat,0,34*arch(mid(t)),185*mid(t));
        move(foam,0,34*arch(mid(t)));
      });
    } else if (has("rescue","cast")) {
      const line=piece(stageArt.rope,243,6,228,true);
      line.className="cm-vn-rope";
      const ring=piece(props.rope.file.loop,179,-5,78);
      const waist=piece(props.rope.file.loop,211,-11,70);
      waist.style.scale="1 .32";
      if (has("cast")) piece(art("fly","boat"),311,41,97,true);
      const person=piece(art("carry","rescue"),320,-32,104,true);
      const lip=piece(stageArt.pier,307,-10,143);
      lip.className="cm-vn-counter";
      person.style.clipPath="inset(0 0 39% 0 round 20%)";
      const foam=piece(art("reef","wash"),333,-70,129);
      add(t=>{
        const rescue=has("rescue"), haul=rescue?mid(t):0;
        const toss=rescue?1:ramp(t,.42,.91);
        hero.x=103-28*haul; hero.angle=-19*haul;
        move(person,-41*haul,34*haul+8*beat(t,.25,.75),-9*haul);
        move(waist,0,5*arch(toss),-6+9*toss);
        move(foam,15*haul,-28*haul);
        move(ring,23-66*(1-toss)*(1-ramp(t,.08,.33))+100*toss-42*haul,54*arch(toss),-15,.85);
        line.style.scale=String(.35+.51*toss-.2*haul)+" 1";
      });
    } else {
      for (let i=0;i<(has("loops")?3:1);i++) {
        const ring=piece(props.rope.file.loop,169+69*i,-31,62);
        add(t=>move(ring,has("step")?-8*mid(t):0,8*beat(t,.17,.84),-16));
      }
      add(t=>{hero.x=71+(has("step")?31:15)*mid(t); hero.angle=10*mid(t);});
    }
  } else if (has("wave","sea","shift")) {
    shrink(.76);
    const sea=extra("sea",306,has("sea")?-35:0,139,121);
    const mate=extra(has("wave")?"rivalMon":"mechanicMon",74,0,96,96);
    if (has("wave")) actor.wrap.style.zIndex="3";
    if (has("shift")) {
      const row=piece(art("tentacles","lineUp"),157,28,159,true);
      piece(stageArt.pier,183,53,354,true).className="cm-vn-counter";
      add(t=>{move(row,64*mid(t),56); hero.x=130+64*mid(t); if(mate)mate.x=43+64*mid(t);});
    } else if (has("sea")) {
      piece(art("reef","wash"),319,-84,132);
      add(t=>{hero.x=139+34*mid(t);hero.angle=17*mid(t);});
    } else {
      const foam=piece(art("reef","wash"),242,-56,215,true);
      clip="run";
      face(key!=="MV_ST2_6_ENTRANCE_07");
      foam.style.maskImage="linear-gradient(90deg,transparent,#000 23% 76%,transparent)";
      hero.x=160;
      add(t=>{
        const surge=ramp(t,.04,.38), push=ramp(t,.39,.9);
        hero.x=160+60*surge-76*push;
        hero.y=11*beat(t,.37,.81);
        hero.angle=-17*beat(t,.38,.83);
        if (mate) mate.x=54+50*surge-62*push;
        if (sea) sea.y=23*beat(t,.04,.5);
        move(foam,86-203*push,12*arch(push));
      });
    }
  } else if (has("farewell")) {
    hero.x=108;
    const shizu=piece("assets/production/story/cast/shizu/curtain.webp",280,3,143,true);
    const arm=piece(shizu.src,280,3,143,true);
    shizu.style.clipPath="polygon(0 0,67% 0,67% 38%,53% 44%,71% 57%,76% 65%,73% 100%,0 100%)";
    arm.style.clipPath="polygon(51% 44%,70% 36%,87% 16%,88% 0,100% 0,100% 12%,92% 21%,89% 38%,70% 57%)";
    arm.style.transformOrigin="61% 48%";
    arm.style.left=(280-143*.39)+"px";
    shizu.style.scale="-1 1";
    shizu.style.transformOrigin="52% 95%";
    const wave=sign("wave",60);
    wave.style.transformOrigin="50% 95%";
    const rail=piece(stageArt.pier,286,-10,176);
    rail.className="cm-vn-counter";
    const rim=piece(stageArt.hull,94,-32,188);
    rim.className="cm-vn-counter";
    add(t=>{
      const greet=ramp(t,.02,.48), reply=ramp(t,.5,.98);
      const shake=x=>Math.sin(x*4*Math.PI)*arch(x);
      hero.angle=7*shake(greet);
      const a=anchor();
      move(wave,hero.x+a.front*.78+20,a.head*.32+14*arch(greet),50*Math.sin(4*Math.PI*greet));
      wave.style.opacity=String(1-ramp(t,.46,.54));
      arm.style.transform="scaleX(-1) rotate("+(40*(1-reply)+23*shake(reply))+"deg)";
    });
  } else if (has("span","medicine","reach","phone","draw","headphones")) {
    if (has("span")) {
      const rin=piece("assets/production/story/cast/rin/span.webp",264,0,168);
      piece(stageArt.desk,263,-24,191).className="cm-vn-counter";
      // The original span pose already has both hands held apart.
      rin.style.transformOrigin="50% 100%";
      add(t=>{
        const spread=ramp(t,.05,.47);
        move(rin,0,-23*(1-spread));
        rin.style.clipPath="inset(0 "+(26*(1-spread))+"% 0 "+(26*(1-spread))+"%)";
        hero.x=127-46*spread;
      });
    }
    if (has("medicine")) {
      piece(props.bandage.file.loose,273,0,108);
      piece(stageArt.patch,244,15,40).className="cm-vn-cross";
    }
    if (has("reach")) {

      const row=piece(null,187.5,-12,375);
      row.className="cm-vn-cabin-arms";
      for (let i=0;i<4;i++) {
        // Keep the finger pivot at the end of the old hand box.
        const arm=piece(stageArt.longArm,18+i*63,0,342);
        row.append(arm);
        arm.style.transformOrigin="284px 50%";
        add(t=>{
          const up=ramp(t,i*.065,.53+i*.065);
          move(arm,0,12+112*up,-74-i*11);
        });
      }
      piece(stageArt.pier,187.5,-43,375).className="cm-vn-counter";
      hero.x=65; shrink(.67);
    }
    if (has("phone")) piece(props.phone.file.call,261,3,118);
    if (has("draw")) {
      piece(stageArt.bracket,263,0,182);
    }
    if (has("headphones")) {
      const diameter=Math.min(142,hero.radius*1.92,hero.height*.94);
      const phones=piece(stageArt.phones,148,0,diameter,true);
      hero.x=148;
      add(t=>move(phones,0,Math.max(4,hero.height-diameter*.8),180*mid(t)));
    }
    if (!has("span","reach","headphones")) {
      face(false);
      add(t=>{ face(t>.18); hero.angle=17*mid(t); });
    }
  } else if (has("lens","belly","retreat")) {
    // The badge gets its own close-up. Never enlarge the entire atlas cell
    // past the stage bounds just to make the last stroke legible.
    face(false);
    if (has("lens")) {
      const {card,write}=badge(263,0,115);
      write(1,0);
      card.style.transformOrigin="50% 72%";
      add(t=>{
        const u=ramp(t,.09,.78);
        hero.x=133+36*u;
        hero.angle=8*u;
        move(card,-75*u,39*u,0,1+1.05*u);
        actor.wrap.style.visibility=u>.68?"hidden":"";
      });
    } else {
      const reaction=sign(has("belly")?"sweat":"note");
      add(t=>{
        const u=has("belly")?1:1-ramp(t,.22,.88);
        hero.x=177;
        hero.y=9*u;
        hero.angle=has("retreat")?-14*beat(t,.42,.98):0;
        move(reaction,hero.x+hero.radius+12,hero.height*.72);
      });
      shrink(Math.min(1.52,253/hero.height,130/hero.radius));
      if (has("retreat")) {
        const {scale,height,radius}=hero;
        add(t=>{
          const k=1-.32*ramp(t,.22,.88);
          hero.scale=scale*k; hero.height=height*k; hero.radius=radius*k;
        });
      }
    }
  } else if (has("unwrap","knot","empty","keep","pocket")) {
    const pocket=has("pocket");
    const grip=pocket||has("unwrap")?sign("grip"):null;
    const tails=has("unwrap","knot")?[-1,1].map(side=>{
      const strip=piece(stageArt.cloth,142,4,102);
      strip.className="cm-vn-gauze";
      strip.style.height="19px";
      return {strip,side};
    }):[];
    const item=piece(pocket?props.sweet.file.corner:props.bandage.file.loose,209,0,pocket?74:96);
    const other=piece(pocket?stageArt.pocket:stageArt.cloth,259,-4,172);
    other.className="cm-vn-gauze";
    if (pocket) other.className="cm-vn-pocket";
    const knot=has("knot")?piece(props.bandage.file.knot,249,-6,125):null;
    if (grip) grip.style.zIndex="2";
    const ink=has("empty")?autograph(doc,foreground,words.partner):null;
    if (ink) Object.assign(foreground.lastChild.style,{left:"190px",width:"140px",top:"-47px"});
    add(t=>{
      const u=mid(t);
      hero.angle=has("keep")?0:21*arch(u);
      if (pocket) {
        const px=153+108*u, py=17+99*arch(u)-36*u;
        hero.x=px-63-65*u;
        move(item,px-209,py,-19*u);
        move(grip,px-19,py+41,-15*u);
        grip.style.opacity=String(1-ramp(t,.76,.95));
      }
      const wind=has("knot")?1-u:u;
      for (const {strip,side} of tails) {
        move(strip,wind*89,15+side*(9+21*arch(wind)),side*(12+164*wind),1-.25*wind);
        strip.style.opacity=String(has("knot")?1-ramp(t,.45,.79):1-ramp(t,.59,.83));
      }
      if (has("unwrap")) {
        move(grip,122+106*u,16+27*arch(u));
        move(item,-94+100*u,0,145*u);
        grip.style.opacity=String(1-u);
      }
      if (ink) { hero.x=179-hero.radius*.78; ink(1-u,0); foreground.lastChild.style.translate="0 "+(-72*u)+"px"; }
      if (has("unwrap")) other.style.scale=String(.06+.94*u)+" 1";
      if (knot) { move(knot,-91,0); knot.style.opacity=String(ramp(t,.42,.79)); }
      if (!pocket) other.style.opacity=String(has("keep")?0:has("knot")?1-u:has("empty")?1:u);
      item.style.opacity=String(pocket?1-ramp(u,.84,1):has("keep")?1:has("empty")?0:1-u);
      if (has("knot")) move(item,34*u,0,-92*u);
    });
  } else if (has("race","return","beside")) {
    clip=has("beside","return")?"walk":"run";
    if (has("beside")) {
      piece(PLAYER_HOOD,62,0,103,true);
    }
    add(t=>{
      const u=mid(t);
      hero.x=has("beside")?259-75*u:88+(has("race")?187:142)*u;
      if (has("beside")) face(false);
      hero.y=13*Math.abs(Math.sin(2*Math.PI*u));
      if (has("return")) {
        const one=ramp(t,.05,.31), two=ramp(t,.39,.65);
        hero.x=88+71*(one+two);
        hero.y=17*(arch(one)+arch(two));
        face(t<.74);
      }
    });
  } else if (has("tilt")) {
    const question=sign("question");
    add(t=>{
      hero.angle=-21*mid(t);
      move(question,hero.x+hero.radius*.68,hero.height+9*arch(t));
      question.style.opacity=String(mid(t));
    });
  }
  if (clip && !reduced) stage.partnerClip(clip);
  function frame(t) {
    if (!live) return;
    for (const draw of draws) draw(t);
    layout();
    if (t===1 && clip && !reduced) stage.partnerClip("idle");
  }
  function layout() {

    // Reserve the visible lower margin for paper, even above a landscape
    // text box. The camera stays fixed during prop close-ups.
    const reserve=has("pin","cell","point","retry","hide","peek","mud")?70:
      has("write","hook","large","finish","again","short","show","protect","gap","sea","chin","tap","finger","give","pen")?46:0;
    const shift=Math.max(0,reserve*unit-(size().h-groundY));
    near.style.setProperty("--detail-view","translate("+Math.round((1-camera)*w/2)+"px,"+Math.round((1-camera)*groundY-shift)+"px) scale("+camera+")");
    far.style.setProperty("--detail-bg","scale(1.4)");
    for (const el of [foreground,back]) {
      el.style.left=w/2+"px";
      el.style.transform="scale("+unit/2+") translateX(-187.5px)";
    }
    for (const [who,pos] of placed) {
      // The far corner moves past the pivot when an actor falls.
      const angle=pos.angle*Math.PI/180;
      const half=pos.radius*Math.abs(Math.cos(angle))+(has("race")?18:6);
      const tip=pos.height*Math.sin(angle);
      const bound=w/(2*unit);
      const safeX=Math.max(187.5-bound+half-Math.min(0,tip),
        Math.min(187.5+bound-half-Math.max(0,tip),pos.x));
      const x=w/2+(safeX-187.5)*unit/2;
      who.wrap.style.setProperty("--detail-position","translate("+x+"px,"+(-pos.y*unit/2)+"px) scale("+pos.scale/2+") rotate("+pos.angle+"deg)");
    }
  }
  const resize=() => {
    ({w,groundY}=size());
    unit=fitUnit();
    for (const [who,pos] of placed) pos.scale=pos.height*unit/who.bodyHeight;
    layout();
  };
  ground.addEventListener("vn-relayout",resize);
  clock.play(reduced?0:DETAIL_SHOT_MS,frame);
  return () => {
    live=false;
    if (has("lens")) actor.wrap.style.visibility="";
    if (locked) actor.frozen=false;
    if (has("wave")) actor.wrap.style.zIndex="";
    if (has("claw")) { actor.frozen=false; stage.partnerClip("down"); }
    if (clip && !reduced && stage.partnerActor()===actor) stage.partnerClip("idle");
    for (const who of placed.keys()) {
      delete who.wrap.dataset.mark;
      delete who.wrap.dataset.twin;
      who.wrap.style.removeProperty("--detail-position");
    }
    ground.removeEventListener("vn-relayout",resize);
    foreground.remove(); back.remove();
    delete ground.dataset.detail;
    near.style.removeProperty("--detail-view");
    far.style.removeProperty("--detail-bg");
  };
}

