import { withHans } from "../../text/zhHans.js";

// Story close-ups belong to a line, including when a line is in a together beat.
// Every pose is in fractions of the original camera frame. The stage clock
// interpolates these stops and owns pause, skip and quarter speed.
const paper = "noise-wipe", metal = "shell-tap", touch = "knock-palm";
const cue = (ms, sound, hit, gain, rate, poses, pivot = [50,50]) =>
  ({ ms, sound, hit, gain, rate, poses, pivot });
// Stops are [time, x%, y%, degrees, scale]. Keep a little recoil on contact.
export const PANELS = Object.freeze({
  NM_CH01_45: cue(880, paper, .09,.24,1.72, [[0,0,0],[1,0,0]]),
  MV_CH02_11: cue(670, paper, .24,.31,.78, [[0,16,24,-14],[.66,-1,-2,2],[1,0,0,0]], [92,96]),
  NM_CH02_60: cue(800, metal, .26,.26,1.18, [[0,0,-8,-19],[.42,0,-2,10],[.76,0,-2,-4],[1,0,-2,0]], [50,0]),
  MV_CH04_24: cue(620, paper, .22,.26,1.44, [[0,-8,8,-4,1.2],[.46,1,-3,3,1.19],[.76,2,3,0,1.21],[1,0,0,-1,1.19]]),
  MV_CH05_33: cue(770, paper, .16,.25,1.88, [[0,1,25,6],[.46,0,-7,-3],[.69,0,-7,-3],[.91,79,-20,-11],[1,78,-18,-9]]),
  MV_CH06_17: cue(750, paper, .15,.38,1.25, [[0,0,-92],[.37,0,-35],[.54,0,-37],[.88,0,2],[1,0,0]]),
  MV_CH07_19: cue(710, paper, .36,.28,.95, [[0,-3,3,6,1.12],[.49,5,-9,-6,1.13],[.73,6,-2,-3,1.15],[1,5,10,2,1.2]]),
  MV_CH07_44: cue(760, metal, .5,.47,1.65, [[0,0,0],[1,0,0]]),
  MV_CH09_26: cue(640, paper, .39,.29,1.71, [[0,0,0,-6],[.48,0,-7,1],[.87,0,2,2],[1,0,0,0]]),
  NM_CH10_11: cue(870, paper, .23,.34,1.13, [[0,9,-4],[.28,-4,3],[.49,6,-3],[.72,-3,3],[1,5,-2]]),
  MV_CH10_41: cue(690, metal, .81,.51,1.16, [[0,-13,-2],[.25,-14,0],[.81,36,-6],[1,34,-4]]),
  MV_CH11_10: cue(570, paper, .21,.21,2, [[0,0,-23,-16,.33],[.45,0,12,6,.89],[.72,1,8,-3,.87],[1,0,11,0,.86]]),
  NM_CH11_48: cue(550, metal, .57,.43,2.3, [[0,19,-14,13],[.45,0,0,0],[.58,0,2,-6],[1,12,-6,4]]),
  NM_CH12_27: cue(690, touch, .73,.27,1.41, [[0,10,57,19],[.66,0,3,-3],[.84,0,7,1],[1,0,5,0]]),
  NM_CH14_23: cue(850, paper, .6,.26,.9, [[0,0,15,1,1.27],[.45,0,-4,-3,1.1],[.76,0,-1,0,1.02],[1,0,1,0,1.04]]),
  MV_CH15_19: cue(780, "pick-up", .77,.32,1.15, [[0,20,-46,9],[.55,4,-15,2],[.78,0,0,-1],[1,0,-2,0]]),
  MV_CH17_05: cue(890, "glow", .71,.19,1.96, [[0,14,-43,0,.46],[.36,3,-32,22,.51],[.71,0,10,0,.62],[.87,0,6,-10,.48],[1,0,10,0,.49]]),
  MV_CH18_12: cue(580, touch, .55,.3,1.95, [[0,21,-21,-10],[.55,0,0,0],[.68,1,-2,-1],[1,25,-16,-7]]),
  NM_CH19_07: cue(720, touch, .7,.22,.74, [[0,44,5,8],[.7,27,21,0],[1,30,18,1]]),
  MV_CH19_63: cue(800, paper, .51,.39,1.15, [[0,-34,37,-14,1.2],[.56,0,-3,2,1.11],[1,0,0,0,1.06]])
});

export function panelFiles(key) {
  if (!Object.hasOwn(PANELS,key)) return [];
  if (key === "NM_CH11_48") return ["assets/production/story/stills/events/snowstrip.webp", "assets/production/story/panels/11_48-action.webp"];
  return ["base","action"].map(layer => `assets/production/story/panels/${key.slice(5)}-${layer}.webp`);
}

function sample(stops, t) {
  const i = stops.findIndex(row => row[0] >= t);
  const a = stops[Math.max(0,i-1)], b = stops[i];
  const u = (t-a[0]) / (b[0]-a[0] || 1);
  const ease = u*u*(3-2*u);
  return [0,0,0,1].map((defaultValue,j) => (1-ease)*(a[j+1] ?? defaultValue) + ease*(b[j+1] ?? defaultValue));
}

// The chart's story remains unchanged. Only the ink actually printed on
// these objects is localized here. Simplified text follows the game converter.
export const STORY_PANEL_COPY = withHans({
  "zh-Hant": ["歡呼使用權歸贊助人", "自願交出", "簽名", "鬧鐘", "靜音"],
  en: ["Sponsor owns the cheers", "Voluntary transfer", "Signature", "Alarm", "Silent"],
  ja: ["声援の使用権はスポンサーに帰属", "自主譲渡", "署名", "アラーム", "消音"],
  th: ["สิทธิ์เสียงเชียร์เป็นของผู้สนับสนุน", "ยินยอมส่งมอบ", "ลายเซ็น", "ปลุก", "ปิดเสียง"],
  vi: ["Nhà tài trợ giữ quyền dùng tiếng reo", "Tự nguyện giao", "Chữ ký", "Báo thức", "Im lặng"]
});

function element(doc, parent, cls, tag = "div") {
  const node = doc.createElement(tag);
  node.className = "cm-vn-panel" + cls;
  parent.append(node);
  return node;
}
const clamp = n => Math.max(0, Math.min(n,1));
function stamp(doc, art, value, x, y, width, size) {
  const ink = element(doc,art,"__ink","span");
  ink.textContent = value;
  Object.assign(ink.style,{ left:x+"%", top:y+"%", width:width+"%", fontSize:size+"cqw" });
  return ink;
}

export function createStoryPanel({ doc, host, clock, audio, reduced, words, locale }) {
  const images = new Map();
  let current = null;
  function prepare(beats, samples) {
    for (const beat of beats) {
      const b = beat.type === "mime" ? { type: "line", key: beat.cue } : beat;
      if (b.type === "together") { prepare(b.beats, samples); continue; }
      if (b.type !== "line" || !Object.hasOwn(PANELS,b.key) || images.has(b.key)) continue;
      samples.add(PANELS[b.key].sound);
      const pair = panelFiles(b.key).map(src => {
        const img = doc.createElement("img");
        img.alt = ""; img.draggable = false; img.decoding = "async";
        img.onerror = () => { if (current?.key === b.key) close(); };
        img.src = src;
        img.decode?.().catch(() => {});
        return img;
      });
      images.set(b.key,pair);
    }
  }
  function close() {
    if (!current) return;
    current.root.remove();
    delete host.dataset.vnPanel;
    current = null;
  }
  function open(key, side) {
    close();
    const pair = images.get(key);
    if (!pair || pair.some(img => img.complete && !img.naturalWidth)) return;
    host.dataset.vnPanel = side;
    const root = element(doc,host,"");
    root.setAttribute("aria-hidden","true");
    root.dataset.key = key;
    const state = current = { root, key };
    const art = element(doc,element(doc,root,"__window"),"__art");
    const [base,action] = pair;
    const { ms, sound, gain, rate, hit, poses, pivot } = PANELS[key];
    art.append(base);
    const under = element(doc,art,"__layer");
    const layer = element(doc,art,"__layer");
    layer.style.transformOrigin = pivot.map(n=>n+"%").join(" ");
    layer.append(action);
    const extra = direct({ doc, art, base, action, under, layer, words, key, locale });
    let struck = false;
    clock.play(reduced ? 0 : ms, (t,elapsed) => {
      if (current !== state) return;
      root.style.transform = t === 1 ? "" : "translateY(" + (6*(1-clamp(elapsed/160))**3) + "%)";
      const [x,y,turn,scale] = sample(poses,t);
      layer.style.transform = `translate(${x}%,${y}%) rotate(${turn}deg) scale(${scale})`;
      extra?.(t);
      if (!struck && t >= hit) {
        struck = true;
        audio.sample(sound,{gain,playbackRate:rate});
      }
      if (t === 1) root.dataset.settled = "true";
    });
  }
  function dispose() {
    close();
    for (const pair of images.values()) for (const img of pair) {
      img.onerror = null;
      img.removeAttribute("src");
      img.remove();
    }
    images.clear();
  }
  return { open, close, prepare, dispose };
}
// Ink travels with its paper. Keep masks on the art, never on the name plate
// or the text box. Names are text nodes even when they contain angle brackets.
function direct({ doc, art, base, action, under, layer, words, key, locale }) {
  const [terms, transfer, signature, alarm, silent] = STORY_PANEL_COPY[locale] ?? STORY_PANEL_COPY["zh-Hant"];
  const ink = (parent, text, x, y, width, size) => stamp(doc,parent,text,x,y,width,size);
  const name = (parent, text, x, y, w) => {
    const node = ink(parent,text,x,y,w,Math.min(4.5,w/Math.max(1,Array.from(text).length)));
    node.style.fontFamily = "cursive, system-ui";
    return node;
  };
  switch (key) {
    case "NM_CH01_45": {
      name(under, words.tamer, 31,39,18);
      const written = name(under, words.partner, 51,39,18);
      return t => {
        const u = clamp((t-.04)/.9);
        const strokes = Math.sin(u*Math.PI*9);
        layer.style.transform = `translate(${27+11*u}%,${-49+strokes*3}%)`;
        written.style.clipPath = `inset(0 ${100-100*u}% 0 0)`;
      };
    }
    case "NM_CH02_60": {
      const end = action.cloneNode();
      layer.append(end);
      action.style.clipPath = "inset(0 50% 0 0)";
      end.style.clipPath = "inset(0 0 0 50%)";
      return t => {
        action.style.transform = "translateX(" + (-2-3*t) + "%)";
        end.style.transform = "translateX(" + (2+3*t) + "%)";
      };
    }
    case "MV_CH05_33": {
      const form = element(doc,under,"__layer");
      under.style.clipPath = "inset(24% 16% 20% 16%)";
      ink(form,"☑ "+transfer,23,25,52,3.9);
      ink(form,signature,20,54,28,3.6);
      // The author of this signature is revealed several lines later.
      const mark = ink(form,"〽〰",43,46,20,6);
      mark.style.transform = "skew(-32deg) rotate(-8deg)";
      return t => { form.style.transform = `translateY(${17-18*clamp(t/.5)}%)`; };
    }
    case "MV_CH06_17": {
      // Fan three copies of the top leaf. The machine prints the same check
      // at the same offset on each, including the partially covered sheets.
      action.style.clipPath = "inset(13.3% 31.6% 1% 24.5%)";
      const copies = [0,1,2].map(i => {
        const sheet = element(doc,layer,"__layer");
        sheet.append(i === 2 ? action : action.cloneNode());
        ink(sheet,"☑",57,21,10,6.2);
        return sheet;
      });
      return t => copies.forEach((sheet,i) => {
        sheet.style.transform = `translate(${22-i*13}%,${-6+6*i - (1-clamp((t-.1*i)/.72))*26}%) scale(.94,.87)`;
      });
    }
    case "MV_CH07_44": {
      const right = action.cloneNode();
      layer.append(right);
      action.style.clipPath = "inset(0 50% 0 0)";
      right.style.clipPath = "inset(0 0 0 50%)";
      action.style.transformOrigin = "31% 9%";
      right.style.transformOrigin = "69% 9%";
      // One face reflects the warm stand lights, the other the blue shield.
      action.style.filter = "sepia(.62) saturate(1.6)";
      right.style.filter = "sepia(.45) hue-rotate(165deg) saturate(2)";
      return t => {
        const u = clamp((t-.18)/.72), phase = u*u*(3-2*u), lift = Math.sin(t*Math.PI);
        action.style.transform = `translate(${37*phase}%,${-10*lift}%) rotate(${22*lift}deg)`;
        right.style.transform = `translate(${-37*phase}%,${8*lift}%) rotate(${-15*lift}deg)`;
      };
    }
    case "MV_CH09_26": {
      const text = ink(layer,terms,29,42,54,Math.min(4.3,(locale === "ja" ? 49 : 81)/Array.from(terms).length));
      const thumb = base.cloneNode();
      thumb.style.clipPath = "polygon(0 71%,13% 59%,22% 56%,25% 60%,21% 68%,15% 75%,0 78%)";
      art.append(thumb);
      return t => {
        text.style.visibility = t < .5 ? "hidden" : "visible";
        layer.style.transform += ` rotateX(${t < .5 ? -180*t : 180*(1-t)}deg)`;
      };
    }
    case "NM_CH10_11": {
      ink(under,"☑",35,48,14,8);
      return t => {
        const x = 8*Math.sin(t*Math.PI*4) + 10*clamp((t-.77)/.2);
        layer.style.transform = `translate(${x+1}%,${-24+2*Math.cos(t*Math.PI*4)}%) scale(1.1)`;
      };
    }
    case "MV_CH10_41": {
      // The lower of the two plates slides from under the deposit.
      const top = base.cloneNode();
      top.style.clipPath = "polygon(16.7% 44%,18% 40%,47% 40%,49% 44%,49% 57%,47% 62%,18% 62%,16.7% 57%)";
      art.append(top);
      return t => {
        const [x,y,,z] = sample([[0,3,16,0,1.03],[.36,15,23,0,1],[.78,43,2,0,.77],[1,48,-1,0,.49]],t);
        layer.style.transformOrigin = "33% 45%";
        layer.style.transform = `translate(${x}%,${y}%) scale(${z})`;
      };
    }
    case "NM_CH11_48": {
      // Pivot the lower blade on its brass rivet. Two sections of the
      // gauze fall apart toward the hands only after the edges meet.
      const blade = action.cloneNode();
      const cut = "polygon(0 68%,38% 68%,46% 59%,49% 64%,42% 72%,30% 93%,0 100%)";
      action.style.clipPath = "polygon(0 0,100% 0,100% 100%,0 100%,30% 93%,42% 72%,49% 64%,46% 59%,38% 68%,0 68%)";
      blade.style.clipPath = cut;
      blade.style.transformOrigin = "46% 62%";
      layer.append(blade);
      const wood = base.cloneNode(), half = base.cloneNode();
      under.append(wood, half);
      // Reveal only the narrow strip beneath the gauze. The rest of the
      // table, lamp and left hand remain pinned to the original camera.
      under.style.clipPath = "inset(32% 0 32% 46%)";
      wood.style.transformOrigin = "50% 100%";
      wood.style.transform = "scaleY(2.55)";
      half.style.transformOrigin = "100% 50%";
      return t => {
        const close = clamp((t-.29)/.29), release = clamp((t-.57)/.38);
        blade.style.transform = `rotate(${close*21}deg)`;
        layer.style.transform = `translate(${(1-close)*13+release*17}%,${-19+release*7}%)`;
        half.style.transform = `translateX(${release*6}%) rotate(${-release*1.1}deg)`;
      };
    }
    case "NM_CH14_23": {
      const tail = action.cloneNode();
      layer.append(tail);
      // Pull the loose ends across one another, then seat the knot.
      tail.style.clipPath = "inset(0 0 0 49%)";
      action.style.clipPath = "inset(0 49.9% 0 0)";
      return t => {
        const pull = 1 - clamp((t-.08)/.55);
        action.style.transform = "translate(" + (-26*pull) + "%," + (-21*pull) + "%) rotate(" + (-16*pull) + "deg)";
        tail.style.transform = "translate(" + (26*pull) + "%," + (17*pull) + "%) rotate(" + (-18*pull) + "deg)";
        if (!pull) { tail.style.visibility = "hidden"; action.style.clipPath = "none"; }
      };
    }
    case "NM_CH19_07":
      base.style.transformOrigin = "63% 77%";
      return t => { base.style.transform = "scale(" + (1.07+.47*t*(2-t)) + ")"; };
    case "MV_CH18_12": {
      const mode = ink(under,alarm,30,36,38,5);
      mode.style.color = "white";
      return t => { if (t >= .55 && mode.textContent !== silent) mode.textContent = silent; };
    }
    case "MV_CH19_63":
      name(layer,words.tamer,34,41,14);
      break;
  }
}
