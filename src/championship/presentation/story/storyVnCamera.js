import { createActionPortrait } from "../juicy/actionPortrait.js";

// All positions are in unscaled scene pixels. Keep the actor, shadow and hit
// canvas on the same plane, including during a resize or a camera move.
export function framing(to, x, { w, h, groundY }) {
  const zoom = ({ wide: 1, two: 1.12, close: 1.54, low: 1.38, over: 1.28, push: 1.67 })[to] ?? 1;
  const focus = Math.max(0, Math.min(1, x));
  const dx = Math.min(0, Math.max(1 - zoom, .5 - focus * zoom)) * w;
  const dy = (1 - zoom) * groundY + h * (to === "low" ? -.065 : to === "over" ? .015 : 0);
  return { zoom, dx, dy };
}

export function createStoryCamera({ far, near, size, actors, motion, clock }) {
  let shot = "wide", target = null, small = null;
  function focus() {
    const xs = [...actors.values()].filter(a => !a.concealed).map(a => a.x);
    if (shot === "two" && xs.length) return (Math.min(...xs) + Math.max(...xs)) / 2;
    return actors.get(target)?.x ?? .5;
  }
  const layers = [[near, 1], [far, .54]];
  let current = { dx: 0, dy: 0, zoom: 1 };
  // A name plate this framing would cut at the screen's edge is put away until it fits again.
  let aim = current, revision = 0;
  function trim(actor) {
    const w = size().w, x = actor.x * w * aim.zoom + aim.dx, half = (actor.tag?.offsetWidth ?? 0) / 2 * aim.zoom;
    actor.wrap.dataset.tagCut = String(half > 0 && (x - half < 2 || x + half > w - 2));
  }
  function layout(ms = 0) {
    const view = size(), serial = ++revision;
    const target = small ? framing("over", small.x, view) : framing(shot, focus(), view), start = current;
    // Keep a group inside the two widescreen portrait lanes. A close-up
    // still follows its authored subject rather than the ensemble.
    if (actors.size >= 3 && (small || ["two","low","over"].includes(shot))) {
      const zoom = small ? 1.075 : shot === "low" ? 1.09 : 1.035;
      target.dx = (1-zoom) * (small?.x ?? .5) * view.w;
      target.dy = (1-zoom) * view.groundY - (shot === "low" ? .055*view.h : 0);
      target.zoom = zoom;
    }
    // Keep both silhouettes inside the crop, including a partner beside a boss.
    const row = [...actors.values()].filter(a => !a.concealed && a.x >= 0 && a.x <= 1);
    if (row.length > 1 && target.zoom > 1 && shot !== "close") {
      const left = Math.min(...row.map(a => a.x * view.w - (a.radius || 0) - 4));
      const right = Math.max(...row.map(a => a.x * view.w + (a.radius || 0) + 4));
      const zoom = view.h <= 270 ? 1 : Math.max(1, Math.min(target.zoom, view.w / Math.max(1, right - left)));
      target.dy += (target.zoom - zoom) * view.groundY;
      target.dx = Math.max(view.w * (1 - zoom), Math.min(0, -left * zoom, Math.max(view.w - right * zoom, target.dx)));
      target.zoom = zoom;
    }
    aim = target;
    for (const actor of actors.values()) trim(actor);
    return clock.play(motion ? ms : 0, t => {
      if (serial !== revision) return;
      const u = t * t * (3 - 2 * t);
      const tween = k => start[k] + (target[k] - start[k]) * u;
      current = { dx: tween("dx"), dy: tween("dy"), zoom: tween("zoom") };
      for (const [node, depth] of layers) {
        node.style.transform = "translate(" + current.dx * depth + "px," + current.dy * depth + "px) scale(" + (1 + (current.zoom - 1) * depth) + ")";
      }
    });
  }
  return {
    layout, trim, viewScale: () => current.zoom,
    follow(actor) {
      const next = actor?.ratio < .8 && ["wide","two"].includes(shot) ? actor : null;
      if (next === small) return;
      small = next;
      layout(240);
    },
    set(to, who, ms) {
      small = null;
      if (to === "shake") return clock.play(motion ? ms : 0, t => {
        const x = Math.sin(t * 24) * (1 - t) ** 2 * 10;
        for (const [node, depth] of layers) node.style.translate = t === 1 ? "" : x * depth + "px 0";
      });
      shot = to; target = who;
      near.dataset.shot = to;
      for (const actor of actors.values()) {
        actor.wrap.dataset.outside = String(to === "close" && !!who && who !== actor.key);
      }
      return layout(ms);
    }
  };
}

export function createAtmosphere({ host, scene, near, far, reduced, audio, plateOf, clock }) {
  const doc = host.ownerDocument;
  function layer(parent, cls, tag = "div") {
    const n = doc.createElement(tag); n.className = "cm-vn-" + cls; parent.append(n); return n;
  }
  const lights = layer(host, "light"), stands = layer(far, "stands");
  const skies = [layer(far, "weather"), layer(near, "weather")];
  let insert = null, dim = null;
  // Reuse authored keyframes, with the same playback position as the dialogue.
  const ambient = new Map();
  clock.onFrame(delta => {
    for (const group of ambient.values()) {
      group.time += delta;
      for (const animation of group.runs) animation.currentTime = group.time;
    }
  });
  function bind(node) {
    const runs = node.getAnimations?.({ subtree: true }) ?? [];
    for (const animation of runs) animation.pause();
    ambient.set(node, { runs, time: 0 });
  }
  function weather(kind, level = 1) {
    scene.dataset.weather = kind;
    skies.forEach((sky, j) => {
      ambient.delete(sky); sky.replaceChildren(); sky.dataset.kind = kind;
      if (kind === "none") return;
      const count = (j ? 3 : 7) * level;
      for (let i = 0; i < count; i++) {
        const piece = layer(sky, "fleck", "i");
        piece.style.left = ((i * 61.8 + j * 30) % 100) + "%";
        piece.style.setProperty("--drift", ((i % 5) - 2) * 17 + "px");
        piece.style.setProperty("--time", (1 + (i % 7) / 8) / (1 + level * .12));
        piece.style.animationDelay = -(i * 1.37 + j + .25) + "s";
        if (reduced) piece.style.top = (12 + (i * 37 + j * 25) % 78) + "%";
      }
      if (!reduced) bind(sky);
    });
  }
  let elapsed = 334, future = null;
  clock.onFrame(dt => {
    elapsed += dt;
    if (future && elapsed >= 334) { const to = future; future = null; light(to, 0); }
  });
  function light(to, ms) {
    if (elapsed < 334) { future = to; return Promise.resolve(); }
    future = null; elapsed = 0;
    lights.style.transitionDuration = (reduced ? 0 : ms) + "ms";
    lights.dataset.light = to;
    // Crossfade the new wash over the previous one with opacity only.
    dim?.remove(); dim = lights.firstElementChild;
    const wash = layer(lights, "wash");
    wash.dataset.light = to;
    return clock.play(reduced ? 0 : ms, t => {
      wash.style.opacity = String(t);
      if (dim) dim.style.opacity = String(1 - t);
      if (t === 1) { dim?.remove(); dim = null; }
    });
  }
  function crowd(mood, muted) {
    ambient.delete(stands); stands.replaceChildren(); stands.dataset.mood = mood;
    if (!muted) audio.crowd(mood);
    if (mood === "gone") return;
    for (let i = 0; i < 42; i++) {
      const wand = layer(stands, "wand", "i");
      wand.style.left = i * 2.42 + "%";
      wand.style.bottom = (12 + 17 * Math.abs(i / 21 - 1) + i % 3 * 4) + "%";
      wand.style.animationDelay = mood === "flat" ? "0s" : -i * .17 + "s";
    }
    if (!reduced) bind(stands);
  }
  let insertMotion = null;
  function clear() {
    insertMotion?.dispose?.(); insertMotion = null;
    insert?.remove(); insert = null; delete host.dataset.insert;
  }
  function picture({ type, id, mood, text, portrait, species, ms, src }) {
    clear();
    if (type === "still" && !src && !plateOf(id)) return;
    host.dataset.insert = type;
    insert = layer(host, "insert");
    insert.dataset.kind = type;
    insert.dataset.mood = mood || "";
    const path = portrait?.src ?? src ?? plateOf(id)?.src ?? plateOf(scene.dataset.plate)?.src;
    if (type === "cutin" && !portrait?.src && species != null) {
      insertMotion = createActionPortrait({
        doc, species, facing: 1, reducedMotion: reduced,
        lazy: false, snug: true, detail: true, className: "cm-vn-insert-sprite"
      });
      insert.append(insertMotion.element);
    } else if (path) {
      const img = layer(insert, "insert-art", "img");
      img.alt = "";
      img.onerror = () => { if (img.parentNode === insert) clear(); };
      if (src?.includes("/story/finale/")) img.style.objectFit = "contain";
      img.src = path;
      if (portrait?.face) {
        const [x, y, span] = portrait.face;
        const scale = (host.clientHeight > host.clientWidth ? .82 : 1.45) / span;
        Object.assign(img.style, { width: portrait.width * scale * 100 + "cqh", height: portrait.height * scale * 100 + "cqh",
          left: "calc(50% - " + x * scale * 100 + "cqh)", top: (50 - y * scale * 100) + "cqh" });
      }
    }
    if (text) layer(insert, "insert-caption", "strong").textContent = text;
    const image = insert.firstElementChild;
    if (!image) { clear(); return false; }
    if (!reduced) {
      if (type === "cutin") clock.play(245, t => { image.style.transform = "translateX(" + -104 * (1 - t) ** 3 + "%)"; });
      else clock.play(ms ?? 360, t => { image.style.transform = "scale(" + (1 + .09 * t) + ")"; });
    }
    return true;
  }
  function pictureReady() {
    const image = insert?.firstElementChild;
    return !!image && (image.tagName === "IMG" ? !!image.naturalWidth : image.style.visibility !== "hidden");
  }
  return { light, weather, crowd, picture, pictureReady, clear, dispose() { ambient.clear(); clear(); lights.remove(); } };
}
