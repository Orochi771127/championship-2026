import { autograph } from "./storyVnPartner.js";
// Full-page story inserts. The director owns sequencing, pauses, sound and exits.
// Artwork and ink share a coordinate system.
import { eventFrame, EVENT_FRAMES } from "../../data/storyVnStills.js";

// These two inscriptions form one character when the plates meet.
export const MING_SEALS = Object.freeze({ sun: "日", moon: "月" });

const clamp = x => Math.min(1, Math.max(0,x));
const span = (t,a,b) => clamp((t-a)/(b-a));
const ease = t => t*t*(3-2*t);
const lastLine = {
  knot: "NM_ST3_6_DEFEAT_15", candy: "NM_ST4_6_DEFEAT_20", crown: "MV_ST5_5_AFTER_14",
  lights: "NM_ST6_6_DEFEAT_42", writing: "NM_CH12_58", signed: "NM_CH19_78", ming: "NM_CH19_97"
};

function place(node, [x,y,w,h], [width,height]) {
  Object.assign(node.style, { left: x*100/width+"%", top: y*100/height+"%",
    width: w*100/width+"%", height: h*100/height+"%" });
}

// Measure the complete string (including combining marks) before fitting it.
// Reveal short alternating downstrokes. The pen and ink share their path.
function lettering(canvas, rect, value, seal) {
  const [x,y,w,h] = rect;
  canvas.width = Math.round(w*1.5); canvas.height = Math.round(h*1.5);
  const ctx = canvas.getContext("2d");
  ctx.scale(1.5,1.5);
  ctx.font = (seal ? "bold " : "italic bold ") + '100px "KaiTi", "DFKai-SB", serif';
  const m = ctx.measureText(value);
  const left = m.actualBoundingBoxLeft, top = m.actualBoundingBoxAscent;
  const sx = (w*.91)/Math.max(1,left+m.actualBoundingBoxRight);
  const sy = (h*.84)/Math.max(1,top+m.actualBoundingBoxDescent);
  const scale = Math.min(sx,sy);
  const ax = Math.min(sx,scale*1.12), ay = Math.min(sy,scale*1.65);
  const width = (left+m.actualBoundingBoxRight)*ax;
  const height = (top+m.actualBoundingBoxDescent)*ay;
  const start = (w-width)/2, upper = (h-height)/2;
  ctx.translate(start,upper);
  ctx.scale(ax,ay);
  ctx.fillStyle = seal ? "#482b21" : "#282039";
  ctx.fillText(value,left,top);
  const count = Math.max(4,Math.min(36,Array.from(value).length*3));
  return (t,bleed = 0) => {
    const u = t*count, index = Math.min(count-1,Math.floor(u));
    const v = index%2 ? 1-(u-index) : u-index;
    const edge = start+width*index/count;
    const end = edge+width/count;
    canvas.style.clipPath = t===1 ? "" : "polygon(0 0," +
      [index%2 ? edge : end, index%2 ? edge : end, index%2 ? end : edge, index%2 ? end : edge]
        .map((n,i)=>n*100/w+"% "+[0,(upper+v*height)*100/h,(upper+v*height)*100/h,100][i]+"%").join(",")+",0 100%)";
    canvas.style.opacity = t ? 1 : 0;
    canvas.style.filter = bleed ? "drop-shadow(0 0 "+(bleed*1.6)+"px #2b194caa)" : "";
    return [x+edge+(end-edge)*.5,y+upper+height*v];
  };
}

// Full-page inserts and inline narration share art-space placement. Inline
// scenes supply their own preloaded images and can use the live stage plate.
export function storyFrameArt(doc, panel, { size, base, layers }, preload) {
  const parts = {}, waits = [];
  function element(tag,rect) {
    const el = doc.createElement(tag);
    panel.append(el);
    place(el,rect,size);
    return el;
  }
  function picture(name,file,rect) {
    const img = preload ? preload(file) : doc.createElement("img");
    panel.append(img);
    place(img,rect,size);
    img.alt = ""; img.draggable = false; img.dataset.layer = name;
    if (!preload) {
      img.src = file;
      waits.push(img.decode());
    }
    return img;
  }
  const whole = [0,0,...size];
  if (base) picture("base",base,whole);
  function mount() {
    for (const {id,rect,file} of layers) parts[id] = picture(id,file,rect);
    return parts;
  }
  return { parts, waits, element, picture, whole, mount };
}

function buildFrame(doc, panel, id, wide, words, guideForm) {
  const frame = eventFrame(id, wide, guideForm);
  const { size, text, layers } = frame;
  const ink = {};
  const { parts, waits, element, picture, whole, mount } = storyFrameArt(doc,panel,frame);
  // Movable regions are clipped from the same decoded painting. A soft margin
  // at the joint lets the rest of the image stay locked to the camera.
  function region(name,x,y,w,h,px=x,py=y) {
    const node = parts[name] = element("div",whole);
    node.style.backgroundImage = 'url("'+new URL(frame.base,doc.baseURI).href+'")';
    node.style.maskImage = "radial-gradient(ellipse "+w+"% "+h+"% at "+x+"% "+y+"%,black 71%,transparent)";
    node.style.transformOrigin = px+"% "+py+"%";
  }
  if (id==="knot") {
    region("fingers",...wide ? [54,60,7,10,60,55] : [52,65,15,8,67,60]);
    region("head",...wide ? [40,17,12,21,35,25] : [25,18,26,18,15,27]);
  }
  if (id==="candy") region("palm",...wide ? [62,57,10,14,62,66] : [45,57,33,15,43,67]);
  if (id==="crown") {
    region("wrist",...wide ? [52,38,11,17,54,48] : [47,49,19,10,51,54]);
    if (wide) parts.wrist.style.clipPath = "polygon(44% 26%,62% 26%,62% 52%,51% 50%,49% 38%,44% 34%)";
    parts.tether = element("canvas",whole);
    parts.tether.width = size[0]/2; parts.tether.height = size[1]/2;
  }
  if (id==="signed") {
    // The source has a tiny star on the paper. Cover with adjacent blank
    // paper until the tip reaches the margin.
    const patch = parts.patch = element("div",whole);
    patch.style.backgroundImage = 'url("'+new URL(frame.base,doc.baseURI).href+'")';
    patch.style.clipPath = wide ? "inset(33% 34.7% 63% 63.1%)" : "inset(43.7% 11.5% 53.7% 84.5%)";
    patch.style.translate = wide ? "0 4.9%" : "0 2.5%";
  }
  mount();
  // The crown is one hoop that closes twice: round the wrist, then round the hawk's leg.
  if (id==="crown") parts.shackle = picture("shackle",layers[0].file,layers[0].rect);
  function write(key,value,rect=text[key]) {
    // Long given names (24 UTF-16 units) wrap at a grapheme boundary.
    const glyphs = typeof Intl.Segmenter === "function"
      ? Array.from(new Intl.Segmenter().segment(value), item=>item.segment) : Array.from(value);
    if (glyphs.length > 12 && rect[2]/rect[3] < 3.3) {
      const mid = Math.ceil(glyphs.length/2);
      const [x,y,w,h] = rect;
      const rows = [glyphs.slice(0,mid),glyphs.slice(mid)].map((line,i)=>{
        const box = [x,y+i*h/2,w,h/2], node = element("canvas",box);
        node.dataset.ink = key;
        return lettering(node,box,line.join(""),key==="tag");
      });
      ink[key] = (t,bleed) => {
        const points = rows.map((render,i)=>render(clamp(t*2-i),bleed));
        return points[t<.5?0:1];
      };
      return;
    }
    const node = element("canvas",rect);
    node.dataset.ink = key;
    ink[key] = lettering(node,rect,value,["sun","moon","tag"].includes(key));
    return node;
  }
  if (id==="ming") {
    write("sun",MING_SEALS.sun); write("moon",MING_SEALS.moon);
   } else if (id==="cover") {
    const tag = parts.autograph = element("div",text.tag);
    const sign = autograph(doc,tag,words.partner);
    Object.assign(tag.firstChild.style,{left:"0",top:"0",width:"100%",height:"100%"});
    sign(1,1);
  }
  else if (id==="stranger") write("bandage",words.partner);
  else if (id==="writing") {
    write("insideLeft",words.tamer);
    write("insideRight",words.partner);
    write("outside",words.partner);
  } else if (id==="signed") {
    write("tamer",words.tamer);
    write("partner",words.partner,text.overflow);
    panel.append(parts.pen);
  }
  return { parts, ink, frame, ready: Promise.all(waits) };
}

// A taut band of the throne's own light between the two hoops. It slackens a little, then pulls straight.
function tether(canvas,[ax,ay],[bx,by],pull,t) {
  const ctx = canvas.getContext("2d");
  ctx.setTransform(1,0,0,1,0,0);
  ctx.clearRect(0,0,canvas.width,canvas.height);
  if (!pull) return;
  ctx.scale(.5,.5);
  // It leaves the hoop beside the thumb, never across the palm.
  const bow = 46+74*(1-span(t,.82,.94));
  const at = u => [ax+(bx-ax)*u+bow*4*u*(1-u),ay+(by-ay)*u];
  ctx.lineCap = "round"; ctx.lineJoin = "round";
  for (const [width,colour,blur] of [[26,"#7b35ff55",30],[13,"#d98a1f",10],[7,"#ffd367",0],[2.5,"#fff6cf",0]]) {
    ctx.beginPath();
    for (let i=0;i<=24;i++) { const [x,y] = at(pull*i/24); ctx[i?"lineTo":"moveTo"](x,y); }
    ctx.lineWidth = width; ctx.strokeStyle = colour; ctx.shadowColor = "#a95cff"; ctx.shadowBlur = blur;
    ctx.stroke();
  }
}

function pose(panel,art,state) {
  const {id,t,light,writing} = state;
  const {parts:p,ink,frame} = art;
  const wide = frame.size[0]===1920;
  const camera = (x,y,z) => {
    panel.style.transformOrigin = x+"% "+y+"%";
    panel.style.transform = "scale("+z+")";
  };
  switch (id) {
    case "knot": {
      const pull = ease(span(t,.05,.27)), pan = ease(span(t,.43,.88));
      p.fingers.style.transform = "rotate("+(-6*(1-pull))+"deg)";
      p.head.style.transform = "rotate("+(-5*(1-ease(span(t,.73,.97))))+"deg)";
      camera((wide?50:40)-pan*23,76-pan*66,1+(wide?1.38:.83)*(1-pan));
      break;
    }
    case "candy": {
      const open = ease(span(t,0,.31)), tilt = ease(span(t,.48,.94));
      const settle = span(t,.24,.58);
      p.palm.style.transform = "perspective(550px) rotateX("+((1-open)*32)+"deg) rotate("+((open-1)*7)+"deg)";
      p.sweet.style.transform = "translateY("+(-32*(1-open))+"%) rotate("+(-9+Math.sin(settle*10)*(1-settle)*23)+"deg)";
      p.sweet.style.opacity = open;
      camera(wide?62:46,63-tilt*45,1+(wide?1.55:.92)*(1-tilt));
      break;
    }
    case "crown": {
      const fly = ease(span(t,0,.29)), tip = ease(span(t,.25,.4)), fall = span(t,.39,.55);
      const snap = span(t,.55,.6), pull = ease(span(t,.63,.82)), bite = span(t,.82,.87);
      const [x,y,w,h] = frame.layers[0].rect, [wx,wy,hx,hy] = frame.tip;
      const dx = wx-x-w/2, dy = wy-y-h/2, fit = (wide?232:256)/w;
      p.wrist.style.transform = "rotate("+((tip-1)*9)+"deg)";
      p.diadem.style.transform = "translate("+dx/w*100*ease(fall)+"%,"+dy/h*100*fall*fall+"%) rotate("+(-tip*16+fall*4)+
        "deg) scale("+(1+(fit-1)*(fall*.55+ease(snap)*.45)-.06*Math.sin(Math.PI*span(t,.6,.68)))+")";
      // Its far side passes behind the glove and the cuff.
      p.diadem.style.clipPath = fall>.3 ? "polygon(0 0,100% 0,100% 100%,80% 100%,80% 69%,20% 60%,20% 100%,0 100%)" : "";
      const leg = (wide?124:116)/w;
      p.shackle.style.transform = "translate("+(hx-x-w/2)/w*100+"%,"+(hy-y-h/2)/h*100+"%) rotate(18deg) scale("+leg*(1.9-.9*ease(bite))+")";
      p.shackle.style.clipPath = "polygon(0 0,100% 0,100% 100%,76% 100%,76% 69%,24% 60%,24% 100%,0 100%)";
      p.shackle.style.opacity = bite;
      tether(p.tether,[wx+(wide?108:118),wy+(wide?8:10)],[hx,hy],pull,t);
      camera(wide?62:51,wide?48:68,1+(1-fly)*(wide?1.25:1.54));
      break;
    }
    case "cover": {
      // Move the plate into the pinch and hold it there for the last beat.
      const claw = ease(span(t,.18,.58));
      const reach = ease(span(t,.28,.58));
      p.tag.style.translate = (-reach*(wide?73:46))+"% 0";
      p.autograph.style.translate = (-reach*(wide?312*.73/203:301*.46/190)*100)+"% 0";
      p.claw.style.transform = "translate("+(-27*(1-claw))+"%,"+(-204*(1-claw))+"%) rotate("+(-26*(1-claw))+"deg)";

      break;
    }
    case "stranger":
      ink.bandage(1);
      camera(40,96,1+.12*(1-ease(span(t,0,.18))));
      break;
    case "lights":
      panel.style.opacity = clamp(light*2);
      frame.layers.forEach(({id},i)=>{p[id].style.opacity=clamp(light-i);});
      break;
    case "writing": {
      const spread = ease(span(t,0,.32));
      p.gauze.style.clipPath = "inset(0 "+(100-spread*100)+"% 0 0)";
      ink.insideLeft(writing>=2?0:span(t,.32,.81),ease(span(t,.81,1)));
      ink.insideRight(writing>=2?0:clamp(writing),span(writing,.85,1));
      ink.outside(clamp(writing-2),span(writing,2.84,3));
      break;
    }
    case "signed": {
      const first = ink.tamer(span(t,.04,.34)), second = ink.partner(span(t,.42,.78));
      const u = ease(span(t,.34,.42)), star = span(t,.82,.96);
      const [x,y,w,h] = frame.text.starDoodle;
      const jump = ease(span(t,.78,.82));
      const a = star*4*Math.PI;
      const point = first.map((n,i)=>(n*(1-u)+second[i]*u)*(1-jump)+jump*(
        i ? y+h*(.5-.42*Math.cos(a)) : x+w*(.5+.42*Math.sin(a))));
      p.patch.style.opacity = 1-star;
      const [dx,dy] = point.map((v,i)=>(v-frame.tip[i])*100/frame.size[i]);
      p.pen.style.left = (frame.layers[0].rect[0]*100/frame.size[0]+dx)+"%";
      p.pen.style.top = (frame.layers[0].rect[1]*100/frame.size[1]+dy)+"%";
      p.pen.style.opacity = 1-span(t,.96,1);
      camera(50,42,wide?1.59:1);
      break;
    }
    case "ming": {
      const join = ease(span(t,.05,.62));
      p.sun.style.translate = (-39*(1-join))+"% 0";
      p.moon.style.translate = (42*(1-join))+"% 0";
      ink.sun(ease(span(t,.62,.82))); ink.moon(ease(span(t,.67,.87)));
      camera(49,85,1+.15*join);
      break;
    }
  }
}

// Pre-warm chapter event CG stills in the current orientation so heavy lossless WebPs never hit decode stalls.
export function warmEventStills(doc, beats, wide, guideForm) {
  if (!doc?.createElement || !Array.isArray(beats)) return () => {};
  const imgs = [];
  const seen = new Set();
  for (const b of beats) {
    if (b?.type !== "still" || !Object.hasOwn(EVENT_FRAMES, b.id) || seen.has(b.id)) continue;
    seen.add(b.id);
    const frame = eventFrame(b.id, wide, guideForm);
    for (const file of [frame?.base, ...(frame?.layers ?? []).map(l => l.file)]) {
      if (!file) continue;
      const img = doc.createElement("img");
      img.decoding = "async";
      img.src = file;
      img.decode?.().catch(() => {});
      imgs.push(img);
    }
  }
  return () => {
    for (const img of imgs) { img.onerror = null; img.removeAttribute("src"); }
    imgs.length = 0;
  };
}

export function createStoryInsert({ doc, host, clock, audio, reduced, words, guideForm }) {
  let active = null;
  function close() {
    if (!active) return;
    const { root, observer, release } = active;
    active = null;
    observer?.disconnect();
    release();
    root.remove();
  }
  async function open(beat) {
    close();
    const { id, ms } = beat;
    const root = doc.createElement("div"), panel = doc.createElement("div");
    root.className = "cm-vn-still"; root.dataset.still = id;
    root.setAttribute("aria-hidden","true");
    panel.className = "cm-vn-still__art";
    root.append(panel);
    root.style.visibility = "hidden";
    host.append(root);
    const state = active = { id, root, t:0, light:0, writing:0, release() {} };
    function layout() {
      const wide = root.clientWidth > root.clientHeight;
      if (state.wide === wide) return;
      state.wide = wide;
      const version = state.version = (state.version ?? 0)+1;
      delete root.dataset.ready;
      state.release();
      const art = buildFrame(doc,panel,id,wide,words,guideForm);
      let finish;
      const timeout = new Promise(resolve=>{finish=resolve;});
      const alarm = clock.after(()=>finish(false),10000);
      state.release = () => {
        clock.cancel(alarm); finish(false);
        for (const img of panel.querySelectorAll("img")) img.removeAttribute("src");
        for (const canvas of panel.querySelectorAll("canvas")) canvas.width = canvas.height = 0;
        panel.replaceChildren();
      };
      state.draw = () => pose(panel,art,state);
      state.draw();
      state.loaded = Promise.race([art.ready.then(()=>true,()=>false),timeout]).then(ok=>{
        clock.cancel(alarm);
        if (active!==state || version!==state.version) return;
        if (!ok) { close(); return; }
        root.style.visibility = "";
        root.dataset.ready = "true";
      });
    }
    state.observer = new doc.defaultView.ResizeObserver(() => { if (active===state) layout(); });
    state.observer.observe(root);
    layout();
    let loading;
    do { loading = state.loaded; await loading; } while (active===state && loading!==state.loaded);
    if (active!==state) return false;
    if (id==="stranger") audio.hush();
    const sound = {
      knot: [.22,"noise-wipe",.18,1.55], candy: [.23,"noise-wipe",.26,1.9],
      cover: [.13,"step"], stranger: [0,"step"], writing: [.11,"noise-wipe",.18,1.25],
      signed: [.1,"noise-wipe",.2,1.5], ming: [.62,"shell-tap",.29,1.35],
      crown: [.55,"replay-hit",.66,1.18]
    }[id];
    let played = false;
    await clock.play(reduced ? 0 : ms, t => {
      if (active!==state) return;
      state.t = t;
      state.draw();
      if (sound && !played && t >= sound[0]) {
        played = true;
        const [,key,gain,playbackRate] = sound;
        if (key==="step") audio.cue(key);
        else audio.sample(key,{gain,playbackRate});
      }
    });
    if (!lastLine[id] && active===state) {
      if (reduced) await clock.play(id==="stranger"?2000:1100);
      close();
    }
    return true;
  }
  async function lamp(beat) {
    const state = active;
    const index = EVENT_FRAMES.lights.portrait.layers.findIndex(l=>l.id===beat.to);
    if (index<0) return false;
    audio.sample("shell-tap",{gain:.62,playbackRate:.87+index*.082});
    await clock.play(reduced ? 0 : beat.ms, t=>{
      if (active!==state) return;
      state.light = index+ease(t); state.draw();
    });
    return true;
  }
  function write(key) {
    const state = active;
    const outside = key==="MV_CH12_56";
    audio.sample("noise-wipe",{gain:.22,playbackRate:1.52});
    return clock.play(reduced ? 0 : 1420,t=>{
      if (active!==state) return;
      state.writing = (outside?2:0)+clamp(t*1.21);
      state.draw();
    });
  }
  return {
    get id() { return active?.id; },
    supports: id=>Object.hasOwn(EVENT_FRAMES,id),
    open, lamp, write, close,
    hideForContact(hidden) { if (active) active.root.hidden = hidden; },
    afterLine(key) { if (active && lastLine[active.id]===key) close(); }
  };
}

