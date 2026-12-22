import { FLOOR_MARKS, PROP_MARKS, STORY_VN_PROPS, storyPropFile } from "../../data/storyVnProps.js";
const lamps = ["entrance", "roots", "steps", "foot", "shield", "far"];

// Client coordinates, including the active camera and the UI scale.
export function clearStoryFaces(x, y, radius, bounds, faces) {
  const clamp = (value, min, max) => Math.max(min, Math.min(value, max));
  const fit = (a,b) => [clamp(a, bounds.left + radius, bounds.right - radius),
    clamp(b, bounds.top + radius, bounds.bottom - radius)];
  const open = ([a,b]) => faces.every(f => Math.abs(a-f.x) >= radius+f.r || Math.abs(b-f.y) >= radius+f.r);
  const points = [fit(x,y)];
  for (const f of faces) {
    const gap = f.r + radius + 2;
    points.push(fit(x,f.y+gap), fit(f.x+gap,y), fit(f.x-gap,y), fit(x,f.y-gap));
  }
  const dist = ([a,b]) => (a-x)**2 + (b-y)**2;
  return points.filter(open).sort((a,b) => dist(a)-dist(b))[0] ?? points[0];
}

export function archiveFrame(key) {
  return key.includes("_F1_") || ["NM_CH16_28","NM_CH16_49"].includes(key) ? "stool"
    : key === "NM_CH16_15_F2_02" ? "hands"
    : key.includes("_F3_") || key === "NM_CH16_21" ? "file"
    : key.includes("_F2_") || key === "NM_CH16_23" ? "pair" : null;
}

export function createStoryProps({ host, actors, clock, audio, reduced, plate, scenery }) {
  const doc = host.ownerDocument;
  const make = (parent, cls) => {
    const n = doc.createElement("div");
    n.className = "cm-vn-" + cls; parent.append(n); return n;
  };
  const tray = make(host, "props"), live = new Set();
  const moon = make(host, "moon"); moon.hidden = true;
  function remove(item) { item.node.remove(); live.delete(item); }
  let recording;
  function archive(key, guide, bear, label) {
    // The archive monitor occupies x=.54 to .74, y=.24 to .36 of the painted vault.
    const field = host.querySelector(".cm-vn-field:not([hidden]) .cm-vn-field__world");
    const screen = field ?? host;
    const frame = archiveFrame(key);
    if (!frame) return;
    recording?.remove();
    recording = make(screen, "archive");
    recording.dataset.frame = frame;
    if (!field) recording.dataset.replay = "true";
    const add = (name, file) => {
      const img = doc.createElement("img");
      img.alt = ""; img.src = file; img.className = "cm-vn-archive__" + name;
      recording.append(img); return img;
    };
    const base = "assets/production/story/props/";
    if (frame === "hands") {
      add("palm", base+"stage.cup-4826d25edacfbe4b.webp");
      add("first", STORY_VN_PROPS.tag.file.back);
      add("second", STORY_VN_PROPS.tag.file.back);
      const press = add("press", base+"stage.press-29cc7e64e4e16399.webp");
      clock.play(reduced ? 0 : 700, t => { press.style.translate = "0 "+(-70*Math.abs(2*t-1))+"%"; });
    } else if (frame === "stool") {
      const tail = add("tail", "assets/production/story/cast/saku-bear/stool.webp");
      add("seat", STORY_VN_PROPS.stool.file.level);
      if (key === "NM_CH16_28" || key === "NM_CH16_49") clock.play(reduced ? 0 : 620, t => {
        tail.style.rotate = Math.sin(t*Math.PI*4)*(1-t)*9+"deg";
      });
    } else {
      const cat = add("guide", guide);
      add("bear", bear);
      if (frame === "file") {
        make(recording, "archive__label").textContent = label;
        const tag = add("badge", STORY_VN_PROPS.tag.file.back);
        if (key === "NM_CH16_21") tag.style.left = "79%";
        if (key.endsWith("_06")) clock.play(reduced ? 0 : 640,t => { cat.style.rotate = 5*Math.sin(t*4*Math.PI)+"deg"; });
        if (key.endsWith("_10") || key.endsWith("_11")) clock.play(reduced || key.endsWith("_11") ? 0 : 780,t => {
          tag.style.left = 25+54*t+"%";
        });
      }
    }
  }
  function clear() { recording?.remove(); recording = null; for (const item of live) remove(item); tray.replaceChildren(); moon.hidden = true; }
  function position(k) {
    const actor = actors.get(k);
    return actor ? [Math.max(.18,Math.min(.82,actor.x)), .68-.22*(actor.ratio ?? 1)] : PROP_MARKS[k];
  }
  // Follow the holder through portrait changes, pans and resizes on the stage clock.
  function layout() {
    if (!live.size || !host.querySelectorAll) return;
    const bounds = host.getBoundingClientRect(), base = tray.getBoundingClientRect();
    const scale = bounds.width / host.clientWidth;
    if (!scale) return;
    const scene = host.querySelector(".cm-vn-scene").getBoundingClientRect();
    const box = host.parentElement.querySelector(".cm-vn__box:not([hidden])")?.getBoundingClientRect();
    const bottom = box?.top ?? host.querySelector(".cm-vn-bust:not([hidden])")?.getBoundingClientRect().bottom ?? bounds.bottom;
    const faces = [...host.querySelectorAll(".cm-vn-bust:not([hidden])")].map(el => {
      const rect = el.getBoundingClientRect();
      return { el, rect, x: rect.left + rect.width/2, y: rect.top + rect.height*Number(el.dataset.eye ?? .46),
        r: rect.width * Number(el.dataset.faceSpan ?? .52)/2 + 5 };
    });
    const occupied = [];
    for (const item of live) {
      if (item.local || !item.point) continue;
      const {node, by, at, from, id} = item;
      const r = node.getBoundingClientRect().width/2;
      const ground = FLOOR_MARKS.has(at) || id === "stool";
      const holder = key => faces.find(f => f.el.dataset.speaker === key || f.el.dataset.key?.endsWith(":"+key));
      const actor = key => actors.get(key) ?? actors.get(key+"Mon");
      function anchor(key, point) {
        if (node.dataset.strip) {
          // Spread side by side on the stone steps behind the partner: clear of
          // every body, and on the plate in upright and in wide windows alike.
          const body = actors.get("partner"), feet = body?.wrap.getBoundingClientRect().top ?? scene.top+scene.height*.74;
          const joined = ["player","partner","taut"].includes(key);
          return [scene.left+scene.width*.5 + (["player","step"].includes(key) ? -1 : 1)*r*(joined ? .88 : 1.04),
            feet - (body?.bodyHeight ?? 90)*scale - r*.7];
        }
        if (node.dataset.roster) return [bounds.left + bounds.width*.6, scene.top+scene.height*.48];
        if (id === "rail") return [scene.left+scene.width*.52, scene.top+scene.height*.43];
        if (["air","gust","high","far"].includes(key)) {
          const x = key === "air" || key === "far" ? .9 : point[0];
          return [scene.left+x*scene.width, scene.top+scene.height*(key === "high" ? .45 : .56)];
        }
        if (id === "tag" && key === "shield" && actors.get("subaruMon")?.shield) {
          const face = actors.get("subaruMon").shield.getBoundingClientRect();
          return [face.right-r*.42,face.top+face.height*.43];
        }
        const bust = holder(key) ?? (!actors.has(key) && holder(by));
        if (id === "timepiece") return [scene.left + scene.width*.5,scene.top+scene.height*.39];
        if (id === "toe" || node.dataset.detail === "desk") return [scene.left + scene.width*.5,scene.top+scene.height*.76];
        const body = actor(key) ?? actor(by) ?? actors.get("partner");
        const foot = body?.wrap.getBoundingClientRect();
        if (!ground && bust) {
          const dir = bust.el.dataset.side === "left" ? 1 : -1;
          return [bust.x + dir*bust.rect.width*.34, bust.rect.bottom - bust.rect.height*.2];
        }
        const dx = point[0] - .5;
        if (id === "shoe") return [bounds.left + bounds.width*.38,scene.top + scene.height*.77];
        const y = foot?.top ?? scene.top + scene.height*.8;
        if (id === "stool" && item.keep && actors.has("emperor") && actors.has("aichan")) {
          const guide = actors.get("aichan").wrap.getBoundingClientRect();
          const dragon = actors.get("emperor").wrap.getBoundingClientRect();
          return [guide.left + (dragon.left - guide.left)*.43, guide.top-r*.62];
        }
        if (node.dataset.detail === "switch") return [foot.left+r,y-r*.74];
        if (node.dataset.stain && body) return [foot.left-body.radius*scale*.48, y+r*.22];
        if (ground && key === at) return [(foot?.left ?? bounds.left + point[0]*bounds.width) + Math.sign(dx || 1)*r, y-r*.78];
        if (id === "lamp" || ["sun","moon"].includes(from)) return [scene.left+point[0]*scene.width,scene.top+point[1]*scene.height];
        if (body) {
          const side = foot.left > bounds.left + bounds.width*.5 ? -1 : 1;
          return [foot.left + side*(body.radius*scale+r*.5) + dx*r, y - body.bodyHeight*scale*(.72-point[1]*.55)];
        }
        return [bounds.left+point[0]*bounds.width, scene.top + scene.height*.8-r];
      }
      let [x,y] = anchor(at,item.point);
      if (item.motion) {
        const [sx,sy] = anchor(from,item.start);
        const {u,arc} = item.motion;
        x = sx + (x-sx)*u; y = sy + (y-sy)*u - arc*base.height;
      }
      const area = { left: bounds.left+3, right: bounds.right-3, top: bounds.top+4, bottom: bottom-8 };
      const [cx,cy] = clearStoryFaces(x,y,r+2,area,item.moving || node.dataset.strip ? faces : [...faces,...occupied]);
      occupied.push({x:cx,y:cy,r});
      node.style.transform = "translate(" + (cx-base.left)/scale + "px," + (cy-base.top)/scale + "px)";
    }
  }
  const detach = clock.onFrame(layout);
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
    // At the lamp court, the loose stool follows two actors while they
    // steady it. The fixed plate marks are for unoccupied scenery.
    const supported = id === "stool" && b.keep && actors.has("emperor") && actors.has("aichan");
    const local = supported ? null : scenery?.()?.[id];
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
    const item = { node, id, by, from, keep: b.state === "ferry" || b.keep, at: to, moving: true, local };
    node.dataset.ground = String(FLOOR_MARKS.has(to) || id === "stool");
    live.add(item);
    node.dataset.prop = id; node.dataset.at = to; node.dataset.moving = "true";
    node.dataset.action = action;
    if (id === "cloth" && !b.stain) node.dataset.strip = "true";
    if (b.roster) node.dataset.roster = "true";
    if (b.stain) node.dataset.stain = "true";
    const art = draw(node, id, file);
    const detail = (name, src) => {
      const img = doc.createElement("img");
      img.src = src; img.alt = ""; img.className = "cm-vn-detail-" + name;
      art.append(img); return img;
    };
    node.dataset.detail = b.detail ?? "";
    const base = "assets/production/story/props/";
    if (b.detail === "bear") detail("bear", "assets/production/story/cast/saku-bear/palm.webp");
    if (b.detail === "wipe") detail("wipe", base+"stage.press-29cc7e64e4e16399.webp");
    if (b.detail === "press" || b.detail === "desk") detail("press", base+"stage.press-29cc7e64e4e16399.webp");
    if (b.detail === "desk") detail("desk", base+"stage.desk-f8dbc9aadd68e693.webp");
    if (b.detail === "flip") detail("score", STORY_VN_PROPS.form.file.paper);
    if (b.detail === "offer" || b.detail === "candy" || b.detail === "flip") detail("hold", base+"stage.cup-4826d25edacfbe4b.webp");
    if (id === "cloth" && to === "player") detail("knot", STORY_VN_PROPS.bandage.file.knot);
    const second = id === "timepiece" && detail("second", base+"stage.second-072bbc6fc5a6c61d.webp");
    if (node.dataset.strip) {
      const letters = Array.from(b.signature ?? "");
      const signature = make(art, "cloth-sign");
      signature.style.fontSize = Math.min(14, 92/Math.max(1,letters.length))+"cqw";
      for (const letter of letters) make(signature, "cloth-letter").textContent = letter;
    }
    if (b.roster) {
      const guide = doc.createElement("img");
      guide.alt = ""; guide.src = b.roster.guide; guide.className = "cm-vn-roll-guide"; node.prepend(guide);
      const list = make(art, "roll-list");
      b.roster.names.forEach((name, i) => {
        const row = make(list, "roll-slot");
        row.textContent = name; row.dataset.lit = String(i+1 === b.roster.active);
      });
    }
    if (local) node.style.width = local.width * 100 + "%";
    const ratio = actors.get(to)?.ratio ?? actors.get(by)?.ratio ?? 1;
    if (!local) node.style.setProperty("--size", String(STORY_VN_PROPS[id].size * (lamp || letter ? 1 : Math.min(1.12, .63+.37*ratio))));
    // Keep both halves of a split, objects being exchanged, and all six lamps.
    const placed = [...live].filter(p => p !== item && !p.moving && p.id !== "lamp");
    const paired = id === "cloth" || b.state === "ferry" || id === "mote" || id === "tag" || id === "receiver" || (id === "bandage" && from !== "tight");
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
    item.start = start; item.point = [x,y];
    const passed = ["hand","give","take"].includes(action);
    const arc = passed ? .28 : action === "toss" ? .4 : action === "roll" ? .07 : 0;
    const distance = Math.sign(x-start[0]) || 1;
    let landed = false;
    await clock.play(skip || reduced ? 0 : ms, t => {
      if (second) second.style.rotate = (t < .62 ? 0 : 6)+"deg";
      if (b.detail === "wipe") art.lastElementChild.style.translate = (-12+22*Math.sin(t*Math.PI*2))+"% 0";
      if (b.detail === "flip") art.firstElementChild.style.transform = "rotateY("+t*180+"deg)";
      if (b.detail === "crush") art.firstElementChild.style.scale = String(1-.46*t);
      if (b.detail === "call") art.firstElementChild.style.rotate = 9*Math.sin(t*Math.PI*8)+"deg";
      const v = Math.min(1, t/.78);
      const u = action === "drop" ? v*v : v*v*(3-2*v);
      const rock = Math.sin(Math.PI * (t-.78)/.22) * Number(t>.78);
      const px = start[0]+(x-start[0])*u, py = start[1]+(y-start[1])*u - arc*4*v*(1-v) - rock*.045;
      const angle = distance * (action === "roll" ? u*360 : action === "toss" ? u*180 : 12*Math.sin(v*Math.PI)) - 9*rock;
      if (local) {
        node.style.left = px * 100 + "%";
        node.style.top = py * 100 + "%";
      } else item.motion = { u, arc: arc*4*v*(1-v) + rock*.045 };
      art.style.transform = "rotate(" + angle + "deg) scale(" + (1+rock*.045) + "," + (1-rock*.07) + ")";
      node.style.opacity = String(action === "hide" ? 1-u : old ? 1 : Math.min(1, t*5));
      if (!landed && v === 1) {
        landed = true;
        if (!skip && t < 1 && (passed || lamp || action === "drop")) audio.cue(lamp ? "discover" : "step");
      }
    });
    item.moving = false; item.motion = null; layout();
    delete node.dataset.moving;
    if (action === "hide") remove(item);
    return true;
  }
  return {
    play, clear, shed, archive,
    /** What one stop of a walk used is put away before the next one (the archive monitor keeps its picture). */
    putAway() { for (const item of live) if (!item.moving) remove(item); },
    newLine() {
      for (const item of live) {
        if (item.keep || item.moving || item.id === "lamp" || ["sun","moon"].includes(item.at)) continue;
        item.age = (item.age ?? 0)+1;
        if (item.age > (item.node.dataset.roster ? 1 : 2)) remove(item);
      }
    },
    rise() {
      moon.hidden = false;
      return clock.play(reduced ? 0 : 1100, t => {
        moon.style.transform = "translateY(" + 68*(1-t)**2 + "px)";
        moon.style.opacity = String(t);
      });
    },
    dispose() { detach(); clear(); moon.remove(); tray.remove(); }
  };
}
