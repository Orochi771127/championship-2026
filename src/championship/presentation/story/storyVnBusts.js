import { createActionPortrait } from "../juicy/actionPortrait.js";
// One decoded image per URL. Only current faces and the next few cues are
// pinned. Detached pages relinquish src even when a decode is still pending.
export function portraitCache(doc, limit = 6) {
  const pool = new Map();
  let peak = 0;
  function drop(src) {
    const img = pool.get(src);
    // An emptied address frees the picture; Chromium keeps a detached one whose attribute was only removed.
    img.onerror = null; img.src = ""; img.remove(); pool.delete(src);
  }
  function get(src, required = true) {
    if (pool.has(src)) {
      const img = pool.get(src);
      pool.delete(src); pool.set(src, img);
      return img;
    }
    if (pool.size >= limit) {
      if (!required) return null;
      const unused = [...pool.keys()].find(key => !pool.get(key).isConnected);
      if (!unused) return null;
      drop(unused);
    }
    const img = doc.createElement("img");
    img.alt = ""; img.draggable = false; img.decoding = "async"; img.src = src;
    img.decode?.().catch(() => {});
    pool.set(src, img); peak = Math.max(pool.size, peak);
    return img;
  }
  return {
    get,
    warm(urls) {
      for (const [src, img] of pool) if (!img.isConnected && !urls.includes(src)) drop(src);
      for (const src of urls) if (src) get(src, false);
    },
    stats: () => ({ held: pool.size, peak }),
    clear() { for (const key of pool.keys()) drop(key); }
  };
}

// Keys are [sideways px, vertical px, rotation, width, height]. The pivot is
// the waist. The first small countermovement distinguishes a nod from a bow.
const gestures = {
  nod:    [[0,-3,-1], [0,10,3,1.02,.946], [0,-1,-1]],
  lean:   [[-4,1,-2], [13,-3,6,1.035,1.02], [6,-2,3]],
  back:   [[4,1,2], [-17,-6,-7,.93,.97], [-5,1,-3]],
  shake:  [[-3,0,-1], [10,1,3], [-11,0,-3], [7,1,2], [-4,0,-1]],
  droop:  [[0,-2,1], [-3,15,-5,1.01,.94], [-3,18,-5,1,.93]],
  bounce: [[0,5,0,1.06,.93], [0,-19,2,.97,1.04], [0,4,-1,1.03,.97], [0,-3,0]],
  turn:   [[4,0,2], [-9,-1,-2,.62,1.02], [-11,0,-4,.9,1]]
};
const rest = [0,0,0,1,1];
export function bodyTransform(kind, t, sign = 1) {
  const rows = gestures[kind] ?? [];
  const p = t * (rows.length + 1), i = Math.floor(p);
  const a = rows[i - 1] ?? rest, b = rows[i] ?? rest;
  const u = .5 - Math.cos((p - i) * Math.PI) / 2;
  const lerp = k => (a[k] ?? rest[k]) * (1-u) + (b[k] ?? rest[k]) * u;
  return "translate(" + sign*lerp(0) + "px," + lerp(1) + "px) rotate(" + sign*lerp(2) + "deg) scale(" + lerp(3) + "," + lerp(4) + ")";
}

export function createBusts({ doc, busts, clock, reduced, actors, ratioOf, expressionOf, guidePortrait, appearance, navi }) {
  const pool = portraitCache(doc, 4); // reserve two of six slots for the standing guide and bear
  const sides = ["left", "right"], state = {};
  let time = 0, peak = 0;
  function stats() {
    const standing = [...actors.values()].filter(a => a.portrait?.src).length;
    const held = pool.stats().held + standing;
    peak = Math.max(peak, held);
    return { held, peak, busts: pool.stats().held, standing };
  }
  function describe({ guide, species, art, moving }, mood) {
    if (art?.src) return { ...art, right: !["lord", "man", "bear", "lava", "abyss"].includes(art.name) };
    if (guide) {
      const base = guidePortrait(guide);
      return { ...(expressionOf("aichan-" + appearance(guide), mood === "calm" ? "talk" : mood) ?? base), base, right: true };
    }
    if (species != null && !moving) {
      // Rescue the 59 HD drawn creature expression portraits (STORY_VN_EXPRESSIONS) before falling back to pixel motion.
      const expr = expressionOf(species, mood)
        ?? expressionOf(species, "serious")
        ?? expressionOf(species, "happy")
        ?? expressionOf(species, "sad")
        ?? expressionOf(species, "angry")
        ?? expressionOf(species, "shock");
      if (expr?.src) {
        const right = Array.isArray(expr.face) && expr.width ? expr.face[0] / expr.width >= 0.5 : true;
        return { ...expr, name: `species-${species}`, expr: true, right };
      }
    }
    return { species };
  }
  let frameSize = null;
  function layout(side, resize = true) {
    if (resize) frameSize = null;
    const slot = state[side];
    if (!slot?.img) return;
    const { art, img } = slot, figure = busts[side];
    frameSize ??= { w: figure.clientWidth, h: figure.clientHeight };
    const { w, h } = frameSize;
    const { width, height } = art;
    const [x, y, span] = art.face ?? [width*.5, height*.32, width*.42];
    const flip = (side === "left") !== art.right;
    // The centre of the face square is the same point across poses. The
    // bottom mask blends short illustrations into the proscenium.
    const r = art.expr ? null : slot.ratio;
    const fit = art.expr
      ? Math.min(w * .84 / width, h * .78 / height)
      : r == null
        ? Math.min(w * (art.name ? .46 : .58) / span, h * .42 / Math.max(1,y), w * 1.58 / width)
        : Math.min(w * .48 * r / span, h * .74 * r / height, w * 1.56 * r / width);
    const eye = art.expr ? .56 : r == null ? .41 : Math.max(.33,.98-.52*r);
    // LIST-B includes wide, transparent creature canvases. Frame the opaque
    // body down past the mask instead of showing feet in the portrait lane.
    const curtain = figure.dataset.pose === "curtain";
    const z = curtain ? Math.min(w / width, h / height) : art.foot ? Math.max(fit, (1.04-eye)*h/Math.max(1,art.foot-y)) : fit;
    const top = curtain ? h - height*z : art.expr ? Math.max(h * .08, h * .92 - height * z) : art.name ? h*eye-y*z : Math.max(h*eye-y*z,h*.995-height*z);
    const left = art.expr ? (w - width * z) * .5 : (w * .5 - (curtain ? width * .5 : flip ? width - x : x) * z);
    figure.dataset.faceSpan = String(span*z/w);
    figure.dataset.eye = String((top+y*z)/h);
    Object.assign(img.style, { width: width*z+"px", height: height*z+"px",
      transformOrigin: "50% 0", transform: "translate(" + left + "px," + top + "px)" + (flip ? " scaleX(-1)" : "") });
  }
  function cover() {
    // Keep standing stage actors continuously visible while their bust speaks (prevents stage flicker).
    for (const actor of actors.values()) actor.wrap.dataset.covered = "false";
  }
  function hide(side) {
    const figure = busts[side];
    state[side]?.motion?.dispose();
    delete figure.dataset.eye;
    delete figure.dataset.faceSpan;
    figure.hidden = true; figure.style.transform = ""; delete figure.dataset.key;
    figure.replaceChildren(); state[side] = null; cover();
  }
  function set(side, who, { key, mood = "calm", pose, body, speaker, instant = false } = {}) {
    if (!who) return hide(side);
    const figure = busts[side], old = state[side];
    const art = who.navi ? null : describe(who, mood);
    if (art?.species != null) {
      const entering = !old || old.key !== key;
      if (state[side === "left" ? "right" : "left"]?.key === key) hide(side === "left" ? "right" : "left");
      hide(side);
      const motion = createActionPortrait({
        doc, species: art.species, facing: side === "left" ? 1 : -1, reducedMotion: reduced,
        lazy: false, snug: true, detail: true, className: "cm-vn-talk-body"
      });
      const frame = doc.createElement("div");
      frame.className = "cm-vn-bust__frame cm-vn-bust__frame--partner";
      frame.append(motion.element);
      figure.replaceChildren(frame);
      Object.assign(figure.dataset, { key: "species-" + art.species + ":" + key,
        speaker: speaker ?? key, kind: "motion", expression: mood, pose: pose ?? "", body: body ?? "", small: "false" });
      figure.hidden = false;
      state[side] = { key, frame, motion };
      motion.ready.then(ok => { if (!ok && state[side]?.motion === motion) hide(side); });
      if (entering && !instant && !reduced) {
        figure.classList.remove("is-in");
        void figure.offsetWidth;
        figure.classList.add("is-in");
      }
      cover();
      return;
    }
    if (!who.navi && !art.src) return hide(side);
    old?.motion?.dispose();
    const other = side === "left" ? "right" : "left";
    // Two partners of one species may show the same drawing: both stay, each side with its own picture element.
    if (state[other]?.key === key || (art && !art.expr && state[other]?.art?.src === art.src)) hide(other);
    const id = art?.name ?? (who.guide ? "aichan-" + appearance(who.guide) : who.navi ? "navi" : "species-" + who.species);
    const changed = old?.art?.src !== art?.src;
    const reuse = old && !changed && old.key === key;
    const frame = reuse ? old.frame : doc.createElement("div");
    frame.className = "cm-vn-bust__frame";
    let img = reuse ? old.img : art && pool.get(art.src);
    if (img && img === state[other]?.img) img = pool.get(art.src + "#2");
    if (art && !img) return hide(side);
    const ratio = who.species != null && !(who.trainer && art?.name) && !art?.expr ? ratioOf(who.species) : null;
    figure.dataset.small = String(ratio != null && ratio < .8);
    const slot = state[side] = { art, img, key, frame, ratio, covers: who.trainer && art?.name ? null : key };
    figure.dataset.key = id + ":" + key;
    figure.dataset.speaker = speaker ?? key;
    figure.dataset.kind = art?.name ? "portrait" : who.navi ? "navi" : "hero";
    figure.dataset.expression = art?.expression ?? mood;
    figure.dataset.pose = pose ?? "";
    figure.dataset.body = body ?? "";
    figure.hidden = false;
    if (who.navi) frame.innerHTML = navi;
    if (img && !reuse) {
      img.className = "cm-vn-bust__art";
      img.style.opacity = "1";
      const fail = () => {
        if (state[side]?.img !== img) return;
        if (who.art && who.species != null) set(side, { species: who.species }, { key, mood, speaker, instant: true });
        else if (art.base?.src && art.base.src !== art.src) set(side, { ...who, art: { ...art.base, expression: "base" } }, { key, speaker, instant: true });
        else if (art.expr) set(side, { ...who, moving: true }, { key, mood, speaker, instant: true });
        else hide(side);
      };
      img.onerror = fail;
      frame.append(img);
      if (img.complete && !img.naturalWidth) { fail(); return; }
    }
    if (!reuse) { figure.replaceChildren(frame); layout(side, false); }
    cover(); stats();
    if (instant || reduced) return;
    if (!old || old.key !== key) {
      figure.classList.remove("is-in");
      void figure.offsetWidth;
      figure.classList.add("is-in");
    }
    if (changed) {
      if (old?.key === key && old.img && old.art.name === art?.name) {
        frame.prepend(old.img);
        clock.play(76, t => {
          if (state[side] !== slot) return;
          img.style.opacity = String(t); old.img.style.opacity = String(1-t);
          if (t === 1) old.img.remove();
        });
      }
      clock.play(210, t => {
        const k = .072 * Math.sin(2 * Math.PI * t) * (1 - t);
        frame.style.transform = "scale(" + (1+k) + "," + (1-k) + ")";
      });
    }
    if (body && pose !== "bow") clock.play(body === "droop" ? 650 : body === "nod" ? 340 : 440, t => {
      if (state[side] === slot) figure.style.transform = t === 1 ? "" : bodyTransform(body, t, side === "left" ? 1 : -1);
    });
  }
  if (!reduced) clock.onFrame(dt => {
    time += dt;
    for (const side of sides) {
      const slot = state[side];
      if (slot?.active) slot.frame.style.scale = "1 " + (1 + .012 * Math.sin(time / 485)).toFixed(4);
    }
  });
  function mood(side, { active, mood }) {
    const slot = state[side];
    if (!slot) return;
    const figure = busts[side];
    const nextMood = active ? mood : "calm";
    const triggerSpeak = active && !reduced && (!slot.active || figure.dataset.mood !== nextMood);
    slot.active = active;
    figure.dataset.active = String(active);
    figure.dataset.mood = nextMood;
    if (triggerSpeak) {
      figure.classList.remove("is-speaking");
      void figure.offsetWidth;
      figure.classList.add("is-speaking");
    } else if (!active) {
      figure.classList.remove("is-speaking");
    }
    if (!active) slot.frame.style.scale = "";
  }
  return { set, layout, mood, stats,
    hold(on) { for (const side of sides) on ? state[side]?.motion?.pause() : state[side]?.motion?.resume(); },
    warm(list) { pool.warm(list.map(({ who, mood }) => describe(who, mood).src).filter(Boolean)); stats(); },
    reset() { sides.forEach(hide); pool.clear(); }
  };
}
