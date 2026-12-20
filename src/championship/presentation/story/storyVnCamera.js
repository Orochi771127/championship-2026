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
  let aim = current;
  function trim(actor) {
    const w = size().w, x = actor.x * w * aim.zoom + aim.dx, half = (actor.tag?.offsetWidth ?? 0) / 2 * aim.zoom;
    actor.wrap.dataset.tagCut = String(half > 0 && (x - half < 2 || x + half > w - 2));
  }
  function layout(ms = 0) {
    const view = size();
    const target = small ? framing("over", small.x, view) : framing(shot, focus(), view), start = current;
    // Keep a group inside the two widescreen portrait lanes. A close-up
    // still follows its authored subject rather than the ensemble.
    if (actors.size >= 3 && (small || ["two","low","over"].includes(shot))) {
      const zoom = small ? 1.075 : shot === "low" ? 1.09 : 1.035;
      target.dx = (1-zoom) * (small?.x ?? .5) * view.w;
      target.dy = (1-zoom) * view.groundY - (shot === "low" ? .055*view.h : 0);
      target.zoom = zoom;
    }
    aim = target;
    for (const actor of actors.values()) trim(actor);
    return clock.play(motion ? ms : 0, t => {
      const u = t * t * (3 - 2 * t);
      const tween = k => start[k] + (target[k] - start[k]) * u;
      current = { dx: tween("dx"), dy: tween("dy"), zoom: tween("zoom") };
      for (const [node, depth] of layers) {
        node.style.transform = "translate(" + current.dx * depth + "px," + current.dy * depth + "px) scale(" + (1 + (current.zoom - 1) * depth) + ")";
      }
    });
  }
  return {
    layout, trim,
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

// Illustrated close-up aligned to MA34's 864 x 648 Database portrait.
// The bandage is a story prop. Never alter the production image or actor.
const bandage = `<svg viewBox="321 408 396 267" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
  <defs><linearGradient id="vn-linen" x2="1" y2=".35">
    <stop stop-color="#81524a"/><stop offset=".32" stop-color="#efc48a"/><stop offset=".7" stop-color="#ffe5b4"/><stop offset="1" stop-color="#ae765c"/>
  </linearGradient></defs>
  <image width="864" height="648"/>
  <g stroke="#6a4037" stroke-width="1.4" stroke-linejoin="round" fill="url(#vn-linen)">
    <path d="M462 503Q502 522 538 484L549 505Q521 540 477 537L469 530Z"/>
    <path d="M472 523Q501 538 548 500L559 527Q517 558 478 550L476 542Z"/>
    <path d="M479 541Q525 548 557 518L572 545L562 544 559 551 550 548Q509 558 482 568L486 559Z"/>
    <path d="M488 563Q531 526 571 542L574 559 565 556 562 562Q532 551 489 577L492 571Z"/>
    <path d="M521 542Q494 524 475 538L489 542 480 547Q492 555 521 547L528 545Q571 518 589 532L581 534 590 541Q567 535 528 552Z"/>
    <path d="M519 547Q548 553 553 588L546 581L544 590L537 581L533 585Q534 566 514 554Z"/>
    <path d="M508 539L528 537 534 550 521 559 507 551Z"/>
    <path d="M467 509Q502 532 539 490M474 529Q514 541 548 507M481 548Q520 542 557 525M488 560Q510 548 555 544M533 558L543 580" fill="none" stroke="#8a5236" opacity=".45"/>
    <path d="M466 506Q506 527 538 487M478 526Q517 539 548 503M483 544Q522 538 555 521M489 566Q515 550 560 547" fill="none" stroke="#fff5cb" opacity=".7" stroke-width=".75" stroke-dasharray="3 1"/>
  </g>
  <path d="M479 517L510 519M481 531Q524 531 544 510M491 564L519 547M531 553L547 572M514 541L528 541" fill="none" stroke="#fff0c6" stroke-width="2"/>
  <path d="M490 520L506 518M485 536L493 534M540 529L551 522M514 546L520 555M500 564L506 558" fill="none" stroke="#a7785c"/>
  <path d="M495 531L501 538M501 531L495 539M504 530L509 537M509 530L504 537" fill="none" stroke="#ad4936" stroke-width="2"/>
</svg>`;

export function createAtmosphere({ host, scene, near, far, reduced, audio, plateOf, portraitOf, clock }) {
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
  function clear() { insert?.remove(); insert = null; delete host.dataset.insert; }
  function picture({ type, id, mood, text, portrait, ms, src }) {
    clear();
    if (type === "still" && id !== "knot" && !src && !plateOf(id)) return;
    host.dataset.insert = type;
    insert = layer(host, "insert");
    insert.dataset.kind = type;
    insert.dataset.mood = mood || "";
    if (id === "knot" && !src) {
      insert.innerHTML = bandage;
      const art = insert.querySelector("image");
      const svg = insert.firstElementChild;
      if (host.clientWidth > host.clientHeight) {
        svg.setAttribute("viewBox", "63 396 620 266");
        svg.setAttribute("preserveAspectRatio", "xMidYMid meet");
      } else svg.setAttribute("viewBox", "321 355 396 362");
      const path = portraitOf(96)?.src, shown = insert;
      if (!path) { clear(); return; }
      // The bandage waits for the foot under it; without the foot the stage itself stays in view.
      svg.style.visibility = "hidden";
      art.addEventListener("load", () => { svg.style.visibility = ""; }, { once: true });
      art.addEventListener("error", () => { if (insert === shown) clear(); }, { once: true });
      art.setAttribute("href", path);
    } else {
      const path = portrait?.src ?? src ?? plateOf(id)?.src ?? plateOf(scene.dataset.plate)?.src;
      if (path) {
        const img = layer(insert, "insert-art", "img");
        img.alt = "";
        img.onerror = () => { if (img.parentNode === insert) clear(); };
        img.src = path;
        if (portrait?.face) {
          const [x, y, span] = portrait.face;
          const scale = (host.clientHeight > host.clientWidth ? .82 : 1.45) / span;
          Object.assign(img.style, { width: portrait.width * scale * 100 + "cqh", height: portrait.height * scale * 100 + "cqh",
            left: "calc(50% - " + x * scale * 100 + "cqh)", top: (50 - y * scale * 100) + "cqh" });
        }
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
