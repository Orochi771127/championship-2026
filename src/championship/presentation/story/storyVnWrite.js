// Points live in the rice square, never in screen coordinates or the save.
const unit = n => Math.max(0, Math.min(1, n));
const point = (e, r) => ({
  x: unit((e.clientX - r.left) / r.width), y: unit((e.clientY - r.top) / r.height),
  pressure: e.pressure || .5
});
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export function riceStrokes() {
  const lines = [];
  let id = null, pending = [];
  function move(e, rect) {
    if (id !== e.pointerId) return;
    const p = point(e, rect);
    if (pending.length < 512 && distance(p, pending.at(-1)) > .004) pending.push(p);
  }
  function cancel(pointer) {
    if (pointer !== id) return;
    pending = []; id = null;
  }
  return {
    lines, get pending() { return pending; }, get pointer() { return id; },
    down(e, rect) {
      if (id !== null || lines.length === 2) return;
      id = e.pointerId; pending = [point(e, rect)];
    },
    move, cancel,
    up(e, rect) {
      if (id !== e.pointerId) return false;
      move(e, rect);
      if (pending.some(p => distance(p, pending[0]) * rect.width >= 6)) lines.push(pending);
      cancel(id);
      return lines.length === 2;
    },
    reset() { lines.length = 0; cancel(id); }
  };
}

const example = [
  [[.5,.14],[.49,.27],[.46,.42],[.4,.57],[.31,.7],[.16,.83]],
  [[.48,.32],[.53,.48],[.61,.63],[.71,.75],[.85,.83]]
].map(line => line.map(([x,y]) => ({ x, y, pressure: .5 })));
const size = 600;

// A furrow with a lit lower lip. The displaced grains are the artist's rice cel.
function paint(ctx, lines, grain, bounce = 0, guide = false) {
  ctx.clearRect(0, 0, size, size);
  ctx.lineCap = ctx.lineJoin = "round";
  function trace(line, width, color, dy) {
    ctx.beginPath();
    for (const p of line) ctx.lineTo(p.x * size, p.y * size + dy);
    ctx.lineWidth = width; ctx.strokeStyle = color; ctx.stroke();
  }
  if (guide) for (const line of example) trace(line, 28, "rgba(115,71,44,.16)", 0);
  for (const line of lines) {
    if (line.length < 2) continue;
    const width = 26 + 18 * line[Math.floor(line.length / 2)].pressure;
    trace(line, width + 8, "rgba(255,255,245,.92)", 6);
    trace(line, width + 4, "rgba(160,95,47,.36)", 0);
    trace(line, width - 6, "rgba(108,57,30,.52)", -3);
    trace(line, width - 14, "rgba(248,200,137,.5)", 2);
    if (!grain.naturalWidth) continue;
    let step = 0, n = 0;
    for (let i = 1; i < line.length && n < 100; i++) {
      const a = line[i-1], b = line[i];
      const dx = (b.x-a.x)*size, dy = (b.y-a.y)*size, length = Math.hypot(dx,dy);
      if (!length) continue;
      for (; step < length && n < 100; step += 18, n++) {
        const side = (n % 2 ? -1 : 1) * (width*.56 + (n%3)*2 + bounce*8);
        ctx.save();
        ctx.translate(a.x*size+(step*dx-side*dy)/length, a.y*size+(step*dy+side*dx)/length-bounce*9);
        ctx.rotate(n*2.4 + bounce*.45);
        ctx.shadowColor = "#82512999"; ctx.shadowBlur = 3; ctx.shadowOffsetY = 3;
        ctx.drawImage(grain,-12,-14,24,28);
        ctx.restore();
      }
      step -= length;
    }
  }
}

export function createRicePad({ canvas, sticks, grain, controls, clock, sound, auto, reduced }) {
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d"), pad = riceStrokes();
  const life = new AbortController();
  const listen = (node, type, fn) => node.addEventListener(type, fn, { signal: life.signal });
  let resolve, alarm, unwatch, sounded = false, settled = false;
  function showTip(p) {
    sticks.hidden = !p;
    if (!p) return;
    sticks.style.left = p.x*100 + "%"; sticks.style.top = p.y*100 + "%";
  }
  function scratch() {
    if (!sounded) { sounded = true; sound(); }
  }
  function release() {
    const id = pad.pointer;
    pad.cancel(id);
    if (id !== null && canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
  }
  function detach() {
    life.abort(); clock.cancel(alarm); unwatch?.(); release(); showTip(null);
    controls.hidden = true; delete canvas.dataset.writing;
  }
  function finish(standard = true, silent = false) {
    if (settled) return;
    settled = true; detach();
    if (!silent) scratch();
    const lines = standard ? example : pad.lines;
    paint(ctx, lines, grain);
    resolve?.(silent ? null : lines);
  }
  function arm() {
    clock.cancel(alarm);
    alarm = clock.after(() => finish(), 4000);
  }
  function preview() {
    paint(ctx, [...pad.lines, pad.pending], grain, 0, true);
    showTip(pad.pending.at(-1));
  }
  function input(e) {
    if (e.type === "pointerdown") {
      if (pad.pointer !== null || e.button !== 0 || !e.isPrimary) return;
      pad.down(e, canvas.getBoundingClientRect());
      try { canvas.setPointerCapture(e.pointerId); } catch { /* pointer already left the document */ }
    }
    if (pad.pointer !== e.pointerId) return;
    e.preventDefault(); arm();
    if (e.type === "pointercancel" || e.type === "lostpointercapture") release();
    else if (e.type === "pointerup") {
      if (pad.up(e, canvas.getBoundingClientRect())) { finish(false); return; }
    } else if (e.type === "pointermove") pad.move(e, canvas.getBoundingClientRect());
    if (pad.pending.length > 1 || pad.lines.length) scratch();
    preview();
  }
  return {
    async start(skip) {
      const result = new Promise(done => { resolve = done; });
      if (skip || reduced || auto()) finish(true, skip);
      else {
        canvas.dataset.writing = "true"; controls.hidden = false;
        for (const type of ["pointerdown","pointermove","pointerup","pointercancel","lostpointercapture"])
          listen(canvas, type, input);
        listen(controls, "click", e => {
          const action = e.target.closest("button")?.dataset.vnAction;
          if (action === "rewrite") {
            release(); pad.reset(); sounded = false; preview(); arm(); canvas.focus({ preventScroll: true });
          }
          if (action === "write-done") finish();
        });
        unwatch = clock.onFrame(() => { if (auto()) finish(); });
        arm(); preview(); canvas.focus({ preventScroll: true });
      }
      const lines = await result;
      if (!skip && !reduced && lines) await clock.play(230, t => paint(ctx, lines, grain, Math.sin(t*Math.PI)));
    },
    confirm: () => finish(),
    skip: () => finish(true, true),
    dispose() { settled = true; detach(); resolve?.(null); pad.reset(); canvas.width = canvas.height = 0; }
  };
}
