import { PROP_MARKS, STORY_VN_PROPS } from "../../data/storyVnProps.js";
const hand = '<svg viewBox="0 0 80 54" aria-hidden="true"><path fill="#e8aa77" stroke="#482f43" stroke-width="3" d="M1 15 20 9q10-1 23 3L55 3q10-1 4 8l-6 7 18-3q13 1 0 10L49 39Q39 44 18 40L1 45"/><path fill="#2a435e" stroke="#f5d591" stroke-width="3" d="M0 6 22 5l3 41-24 5"/></svg>';
const lamps = ["entrance", "roots", "steps", "foot", "shield", "far"];

export function createStoryProps({ host, actors, clock, audio, reduced }) {
  const doc = host.ownerDocument;
  const make = (parent, cls) => {
    const n = doc.createElement("div");
    n.className = "cm-vn-" + cls; parent.append(n); return n;
  };
  const tray = make(host, "props"), live = new Set();
  const moon = make(host, "moon"); moon.hidden = true;
  function remove(item) { item.node.remove(); live.delete(item); }
  function clear() { tray.replaceChildren(); live.clear(); moon.hidden = true; }
  function position(k) {
    const actor = actors.get(k);
    return actor ? [Math.max(.18,Math.min(.82,actor.x)), .68-.22*(actor.ratio ?? 1)] : PROP_MARKS[k];
  }
  function draw(node, id, at) {
    const { file, svg, size, anchor } = STORY_VN_PROPS[id];
    node.style.setProperty("--size", String(size));
    node.style.translate = -100*anchor[0]+"% "+ -100*anchor[1]+"%";
    const art = make(node, "object-art");
    const paper = id === "form" && at === "cat" ? '<path fill="#fff0ce" d="M8 5 32 27h36L92 5v61L50 96 8 66Z"/><path d="m8 5 42 91L92 5M8 65h84"/>' : svg;
    const fallback = () => { art.innerHTML = '<svg viewBox="0 0 100 100" fill="none" stroke="#312237" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + paper + '</svg>'; };
    if (!file) fallback();
    else {
      const img = doc.createElement("img"); img.alt = ""; img.onerror = fallback; img.src = file; art.append(img);
    }
    return art;
  }
  function shed() {
    const veil = make(tray, "shedding");
    for (let i = 0; i < 14; i++) {
      const piece = make(veil, i%4 ? "fur" : "loose-tag");
      piece.style.left = (49 + (i * 13) % 33) + "%";
      piece.style.top = (i * 37 % 45) + "%";
    }
    clock.play(reduced ? 0 : 830, t => {
      let i = 0;
      for (const piece of veil.children) {
        const p = Math.max(0, t*1.28 - i%5*.07);
        piece.style.transform = "translate(" + (Math.sin(5*p+i)*14) + "px," + (p*p*34) + "vh) rotate(" + p*(i%2?220:-260) + "deg)";
        piece.style.opacity = String(Math.min(1, (1-t)*5)); i++;
      }
      if (t === 1) veil.remove();
    });
  }
  async function play(b, skip) {
    const { id, from, to, by, ms, do: action } = b;
    if (!Object.hasOwn(STORY_VN_PROPS, id) || !position(from) || !position(to)) return false;
    const lamp = id === "lamp", letter = id === "tag" && ["sun", "moon"].includes(from);
    const old = [...live].find(p => !p.moving && p.id === id && p.at === from && (id !== "mote" || p.by === by));
    if (action === "hide" && !old) return false;
    const node = old?.node ?? make(tray, "object");
    if (old) { live.delete(old); node.replaceChildren(); }
    const item = { node, id, by, at: to, moving: true };
    live.add(item);
    node.dataset.prop = id; node.dataset.at = to; node.dataset.moving = "true";
    node.dataset.action = action;
    const art = draw(node, id, to);
    const ratio = actors.get(to)?.ratio ?? actors.get(by)?.ratio ?? 1;
    node.style.scale = String(lamp || letter ? 1 : Math.min(1.12, .63+.37*ratio));
    const sign = letter ? from : to;
    if (id === "tag" && ["sun", "moon"].includes(sign)) {
      const glyph = make(node, "carved");
      // Engraved shapes on the two tags stay identical in every language.
      const mark = sign === "sun" ? "M34 42h35v39H34zM34 61h35" : "M24 84q9-8 9-32V40h39v44h-9M33 54h39M33 68h39";
      glyph.innerHTML = '<svg viewBox="0 0 100 100" fill="none" stroke="#6a371d" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"><path d="' + mark + '"/></svg>';
    }
    // Keep both halves of a split, objects being exchanged, and all six lamps.
    const placed = [...live].filter(p => p !== item && !p.moving && p.id !== "lamp");
    const paired = id === "mote" || id === "tag" || id === "receiver" || (id === "bandage" && from !== "tight");
    for (const p of placed) {
      if (id === "form" && (p.id === "wood" || p.id === "tag")) remove(p);
      else if (id === "tag" && p.id === "wood") remove(p);
      else if (p.id === id && !paired) remove(p);
      else if (p.id !== id && p.at === to && !lamp) remove(p);
    }
    while ([...live].filter(p=>p.id !== "lamp").length > 3) {
      const stale = [...live].find(p => !p.moving && p.id !== "lamp" && !["sun","moon","left","right"].includes(p.at));
      if (!stale) break;
      remove(stale);
    }
    const start = old?.point ?? position(from);
    const target = position(to);
    let [x,y] = target;
    if (lamp && lamps.includes(to)) { x = .12 + .152 * lamps.indexOf(to); y = .33 - lamps.indexOf(to)*.036; }
    if (id === "mote") x += by === "echoA" ? -.066 : .066;
    if (letter) x = from === "sun" ? .436 : .564;
    if (!letter && !lamp && [...live].some(p => p.point && Math.abs(p.point[0]-x)<.13 && Math.abs(p.point[1]-y)<.25)) x += x > .5 ? -.2 : .2;
    item.point = [x,y];
    const passed = ["hand","give","take"].includes(action);
    const palms = passed || letter ? (letter ? [from === "sun" ? 1 : -1] : [1,-1]).map(dir => {
      const palm = make(node, "palm");
      palm.innerHTML = hand; palm.dataset.dir = String(dir); return palm;
    }) : [];
    if (id === "lunch" && to === "shield") {
      const guard = make(node, "guard");
      guard.innerHTML = '<svg viewBox="0 0 70 84" fill="#284e86" stroke="#f9ca62" stroke-width="4"><path d="M35 4 65 17Q65 65 35 80 5 65 5 17Z"/><path fill="#8ce4f4" d="m35 17 12 22-12 23-12-23Z"/></svg>';
    }
    const arc = passed ? .28 : action === "toss" ? .4 : action === "roll" ? .07 : 0;
    const distance = Math.sign(x-start[0]) || 1;
    let landed = false;
    await clock.play(skip || reduced ? 0 : ms, t => {
      const v = Math.min(1, t/.78);
      const u = action === "drop" ? v*v : v*v*(3-2*v);
      const rock = Math.sin(Math.PI * (t-.78)/.22) * Number(t>.78);
      const px = start[0]+(x-start[0])*u, py = start[1]+(y-start[1])*u - arc*4*v*(1-v) - rock*.045;
      const angle = distance * (action === "roll" ? u*360 : action === "toss" ? u*180 : 12*Math.sin(v*Math.PI)) - 9*rock;
      node.style.transform = "translate(" + px*100 + "cqw," + py*100 + "cqh)";
      art.style.transform = "rotate(" + angle + "deg) scale(" + (1+rock*.045) + "," + (1-rock*.07) + ")";
      if (node.lastElementChild.className === "cm-vn-guard") node.lastElementChild.style.transform = "translateX(" + (1-u)*100 + "%) rotate(" + (-12*u) + "deg)";
      node.style.opacity = String(action === "hide" ? 1-u : old ? 1 : Math.min(1, t*5));
      for (const palm of palms) {
        const d = Number(palm.dataset.dir);
        palm.style.transform = "translateX(" + (-d*(64+Math.sin(u*Math.PI)*25)) + "%) scaleX(" + d + ")";
        palm.style.opacity = String(letter ? 1 : (d === distance ? 1-u : u));
      }
      if (!landed && v === 1) {
        landed = true;
        if (!skip && t < 1 && (passed || lamp || action === "drop")) audio.cue(lamp ? "discover" : "step");
      }
    });
    item.moving = false;
    delete node.dataset.moving;
    if (action === "hide") remove(item);
    return true;
  }
  return {
    play, clear, shed,
    newLine() {
      for (const item of live) {
        if (item.moving || item.id === "lamp" || ["sun","moon"].includes(item.at)) continue;
        item.age = (item.age ?? 0)+1;
        if (item.age > 2) remove(item);
      }
    },
    rise() {
      moon.hidden = false;
      return clock.play(reduced ? 0 : 1100, t => {
        moon.style.transform = "translateY(" + 68*(1-t)**2 + "px)";
        moon.style.opacity = String(t);
      });
    },
    dispose() { clear(); moon.remove(); tray.remove(); }
  };
}
