import { PROP_MARKS, STORY_VN_PROPS, storyPropFile } from "../../data/storyVnProps.js";
const lamps = ["entrance", "roots", "steps", "foot", "shield", "far"];

export function createStoryProps({ host, actors, clock, audio, reduced, plate, scenery }) {
  const doc = host.ownerDocument;
  const make = (parent, cls) => {
    const n = doc.createElement("div");
    n.className = "cm-vn-" + cls; parent.append(n); return n;
  };
  const tray = make(host, "props"), live = new Set();
  const moon = make(host, "moon"); moon.hidden = true;
  function remove(item) { item.node.remove(); live.delete(item); }
  function clear() { for (const item of live) remove(item); tray.replaceChildren(); moon.hidden = true; }
  function position(k) {
    const actor = actors.get(k);
    return actor ? [Math.max(.18,Math.min(.82,actor.x)), .68-.22*(actor.ratio ?? 1)] : PROP_MARKS[k];
  }
  function draw(node, id, file) {
    const { size, anchor } = STORY_VN_PROPS[id];
    node.style.setProperty("--size", String(size));
    node.style.translate = -100*anchor[0]+"% "+ -100*anchor[1]+"%";
    const art = make(node, "object-art"), img = doc.createElement("img");
    img.alt = ""; img.onerror = () => { node.hidden = true; }; img.src = file; art.append(img);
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
    // A prop painted for one location follows that plate's crop, zoom and
    // parallax. Never substitute it for an unpainted prop in another scene.
    const local = scenery?.()?.[id];
    const file = local?.src ?? storyPropFile(b, b.chapter, b.stageId);
    if (!file) return false;
    function mark(key) {
      if (!local) return position(key);
      if (local.marks[key]) return local.marks[key];
      const actor = actors.get(key);
      if (!actor) return null;
      const bounds = plate().getBoundingClientRect(), foot = actor.wrap.getBoundingClientRect();
      return [(foot.x - bounds.x) / bounds.width, (foot.y - actor.bodyHeight / 2 - bounds.y) / bounds.height];
    }
    const startMark = mark(from), target = mark(to);
    if (!startMark || !target) return false;
    const lamp = id === "lamp", letter = id === "tag" && ["sun", "moon"].includes(from);
    const old = [...live].find(p => !p.moving && p.id === id && p.at === from && (id !== "mote" || p.by === by));
    if (action === "hide" && !old) return false;
    const node = old?.node ?? make(local ? plate() : tray, "object");
    if (old) { live.delete(old); node.replaceChildren(); }
    const item = { node, id, by, at: to, moving: true };
    live.add(item);
    node.dataset.prop = id; node.dataset.at = to; node.dataset.moving = "true";
    node.dataset.action = action;
    const art = draw(node, id, file);
    if (local) node.style.width = local.width * 100 + "%";
    const ratio = actors.get(to)?.ratio ?? actors.get(by)?.ratio ?? 1;
    node.style.scale = String(local || lamp || letter ? 1 : Math.min(1.12, .63+.37*ratio));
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
    const start = old?.point ?? startMark;
    let [x,y] = target;
    if (lamp && lamps.includes(to)) { x = .12 + .152 * lamps.indexOf(to); y = .33 - lamps.indexOf(to)*.036; }
    if (id === "mote") x += by === "echoA" ? -.066 : .066;
    if (letter) x = from === "sun" ? .436 : .564;
    if (!local && !letter && !lamp && [...live].some(p => p.point && Math.abs(p.point[0]-x)<.13 && Math.abs(p.point[1]-y)<.25)) x += x > .5 ? -.2 : .2;
    item.point = [x,y];
    const passed = ["hand","give","take"].includes(action);
    const arc = passed ? .28 : action === "toss" ? .4 : action === "roll" ? .07 : 0;
    const distance = Math.sign(x-start[0]) || 1;
    let landed = false;
    await clock.play(skip || reduced ? 0 : ms, t => {
      const v = Math.min(1, t/.78);
      const u = action === "drop" ? v*v : v*v*(3-2*v);
      const rock = Math.sin(Math.PI * (t-.78)/.22) * Number(t>.78);
      const px = start[0]+(x-start[0])*u, py = start[1]+(y-start[1])*u - arc*4*v*(1-v) - rock*.045;
      const angle = distance * (action === "roll" ? u*360 : action === "toss" ? u*180 : 12*Math.sin(v*Math.PI)) - 9*rock;
      if (local) {
        node.style.left = px * 100 + "%";
        node.style.top = py * 100 + "%";
      } else node.style.transform = "translate(" + px*100 + "cqw," + py*100 + "cqh)";
      art.style.transform = "rotate(" + angle + "deg) scale(" + (1+rock*.045) + "," + (1-rock*.07) + ")";
      node.style.opacity = String(action === "hide" ? 1-u : old ? 1 : Math.min(1, t*5));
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
