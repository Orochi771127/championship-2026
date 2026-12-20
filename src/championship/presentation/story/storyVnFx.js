// Scene jobs, ambient animation and dialogue share the host Pixi ticker.
const unit = v => Math.max(0, Math.min(1, v));
const tau = Math.PI * 2;
const ease = t => 1 - (1 - t) ** 3;

// A document without a host (e.g. a data-only rehearsal) settles cues
// immediately. Defer alarms until their callers have saved the handle.
export function createStageClock(doc, rate = 1, ticker = null) {
  let held = false, disposed = false, attached = false;
  const jobs = new Set(), listeners = new Set(), alarms = new Set();
  const step = t => update(t.deltaMS);
  function schedule() {
    if (!ticker) return;
    const active = Boolean(jobs.size || listeners.size || alarms.size) && !held && !doc.hidden && !disposed;
    if (active === attached) return;
    attached = active;
    if (active) ticker.add(step);
    else ticker.remove(step);
  }
  function update(dt) {
    if (held || disposed || doc.hidden) return;
    const delta = Math.min(100, Math.max(0, dt)) * rate;
    for (const fn of listeners) fn(delta);
    for (const job of [...jobs]) {
      job.elapsed += delta;
      if (job.elapsed >= job.ms) job.finish();
      else job.draw(job.elapsed / job.ms, job.elapsed);
    }
    for (const alarm of [...alarms]) {
      alarm.left -= delta;
      if (alarm.left <= 0 && alarms.delete(alarm)) alarm.fn();
    }
    schedule();
  }
  function finish() {
    const busy = jobs.size > 0;
    for (const job of [...jobs]) job.finish();
    schedule();
    return busy;
  }
  function play(ms, draw = () => {}) {
    if (!ms || disposed || !ticker) { draw(1, ms); return Promise.resolve(); }
    return new Promise(resolve => {
      const job = { ms, draw, elapsed: 0, finish() {
        if (jobs.delete(job)) { draw(1, ms); resolve(); }
      } };
      jobs.add(job); draw(0, 0); schedule();
    });
  }
  doc.addEventListener?.("visibilitychange", schedule);
  return {
    play, finish,
    get busy() { return jobs.size !== 0; },
    onFrame(fn) { listeners.add(fn); schedule(); return () => { listeners.delete(fn); schedule(); }; },
    after(fn, ms) {
      if (disposed) return null;
      const alarm = { fn, left: ms };
      alarms.add(alarm);
      if (ticker) schedule();
      else queueMicrotask(() => { if (alarms.delete(alarm)) fn(); });
      return alarm;
    },
    cancel(alarm) { alarms.delete(alarm); schedule(); },
    hold(on) { held = on; schedule(); },
    dispose() {
      disposed = true; doc.removeEventListener?.("visibilitychange", schedule);
      listeners.clear(); alarms.clear(); finish();
    }
  };
}

export function strikePoints(caster, target, width, groundY) {
  const center = (a, fallback) => ({ x: (a?.x ?? fallback) * width, y: groundY - (a?.bodyHeight ?? 80) * .5 });
  const from = center(caster, .24), to = center(target, .76);
  const muzzle = caster?.sprite?.muzzle();
  const scale = caster?.unscaledHeight ? caster.bodyHeight / caster.unscaledHeight : 1;
  const seq = caster?.sprite?.getSequence?.();
  const cells = caster?.motion?.sequences.get(seq);
  const cell = cells?.[caster.motion.release?.get(seq)?.index ?? 0];
  if (cell && [35, 10, 9].includes(seq)) {
    const sign = Math.sign(to.x - from.x);
    const right = Boolean(caster.motion.facesRight);
    // Launch inside the near side of the visible crop, not outside a thin limb.
    const forward = (right ? cell.ox + cell.w * .73 : -cell.ox - cell.w * .27) * caster.sprite.scale * scale;
    from.x += sign * Math.max(0, Math.min(forward, Math.abs(to.x - from.x) * .42));
    from.y = groundY - cell.h * caster.sprite.scale * scale * .76;
    return { from, to };
  }
  if (muzzle && Number.isFinite(muzzle.dx + muzzle.dy)) {
    from.x += Math.sign(to.x - from.x) * Math.min(Math.abs(muzzle.dx) * scale, Math.abs(to.x - from.x) * .42);
    from.y = groundY + Math.min(-6, Math.max(-caster.bodyHeight, muzzle.dy * scale));
  }
  return { from, to };
}

export function createStrike({ canvas, clock, size, actors, play, face, audio, reduced }) {
  let ctx = null, current = null;
  function resize() {
    if (!ctx) return;
    const { w, h } = size(), scale = Math.min(1.5, canvas.ownerDocument.defaultView.devicePixelRatio || 1);
    if (canvas.width !== Math.round(w * scale)) canvas.width = Math.round(w * scale);
    if (canvas.height !== Math.round(h * scale)) canvas.height = Math.round(h * scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    if (current) current.points = strikePoints(current.by, current.on, w, size().groundY);
  }
  function stroke(color, width, alpha) {
    ctx.globalAlpha = unit(alpha); ctx.lineWidth = width; ctx.strokeStyle = color; ctx.stroke();
  }
  function ring(x, y, radius, color, alpha, ratio = 1) {
    ctx.beginPath(); ctx.ellipse(x, y, radius, radius * ratio, 0, 0, tau); stroke(color, 2, alpha);
  }
  function flare(x, y, radius, color, alpha) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
    g.addColorStop(0, "#fffde9"); g.addColorStop(.25, color); g.addColorStop(1, color + "00");
    ctx.globalAlpha = unit(alpha); ctx.fillStyle = g; ctx.fillRect(x - radius, y - radius, 2 * radius, 2 * radius);
  }
  async function strike({ by, on, move, strength }, skip) {
    if (skip) return;
    const a = actors.get(by), b = actors.get(on);
    const dir = (a?.x ?? .24) < (b?.x ?? .76) ? 1 : -1;
    if (a) face(a, dir > 0 ? "right" : "left");
    if (b) face(b, dir > 0 ? "left" : "right");
    const ranged = move === "beam" || move === "burst";
    const action = ranged ? "special" : "attack";
    if (a) play(a, action, { loop: false });
    const wind = Math.min(320, Math.max(165, a?.sprite?.releaseMs(a.sprite.getSequence()) || 220));
    const contact = wind + 215, stop = 40 + strength * 10, duration = contact + stop + 470;
    current = { by: a, on: b };
    ctx ??= canvas.getContext?.("2d");
    const { w, groundY } = size();
    current.points = strikePoints(a, b, w, groundY);
    resize(); canvas.hidden = false;
    const color = ({ slash: "#60fff4", beam: "#72cfff", slam: "#ff9944", burst: "#ff6189" })[move];
    const r = 22 + strength * 7;
    let hit = false, stopped = false, reacted = false;
    const freeze = on => {
      for (const actor of [a, b]) if (actor) actor.frozen = on;
      stopped = on;
    };
    function draw(time) {
      const { from: p, to: q } = current.points;
      const u = unit((time - wind) / 215), v = unit((time - contact - stop) / 470);
      const phase = time < wind ? "windup" : u < 1 ? "travel" : v === 0 ? "contact" : "release";
      if (canvas.dataset.phase !== phase) canvas.dataset.phase = phase;
      if (u === 1 && !hit) {
        hit = true;
        if (time < duration) {
          audio.sample("replay-hit", { gain: .4 + strength * .1, fadeBy: .52 });
          if (!reduced) freeze(true);
        }
      }
      if (!reacted && time >= contact + stop && time < duration) {
        if (stopped) freeze(false);
        if (b && !reduced) play(b, "hit", { loop: false });
        reacted = true;
      }
      if (!reduced) {
        if (a) a.body.style.transform = time < wind ? "scale(1.08," + (1 - .13 * time / wind) + ")" : "none";
        if (reacted && b) {
          const knock = ease(unit(v * 8)) * Math.exp(-4 * v) * Math.cos(6 * v);
          b.body.style.transform = "translateX(" + dir * (14 + 4 * strength) * knock + "px)";
        }
        if (hit) canvas.parentNode.style.translate = Math.round(Math.sin(time * .19) * strength * 2 * (1 - v) ** 6) + "px 0";
      }
      if (!ctx) return;
      const bounds = size();
      ctx.clearRect(0, 0, bounds.w, bounds.h);
      ctx.save(); ctx.lineCap = "round";
      if (time < wind) {
        const t = time / wind;
        ring(p.x, p.y, r * (1.2 - t), color, t);
        ring((a?.x ?? .24) * bounds.w, bounds.groundY, r * (1 + t), color, t, .22);
        flare(p.x, p.y, r * t + 1, color, t);
      } else if (v < .4) {
        const arc = move === "slam" ? -Math.min(110, bounds.h * .31) : move === "slash" ? -22 : 0;
        const point = t => [p.x + (q.x - p.x) * t, p.y + (q.y - p.y) * t + 4 * arc * t * (1 - t)];
        const head = u * u, tail = move === "beam" ? 0 : Math.max(0, head - .45);
        const [x,y] = point(head);
        ctx.beginPath(); ctx.moveTo(...point(tail));
        for (let i = 1; i <= 10; i++) ctx.lineTo(...point(tail + (head - tail) * i / 10));
        const alpha = 1 - v / .4;
        stroke(color, r * .46, alpha * .58); stroke("#fffde4", r * .13, alpha);
        flare(x, y, move === "burst" ? r : r * .63, color, alpha);
        if (move === "slash") {
          ctx.beginPath(); ctx.moveTo(x - dir * r * .65, y + r); ctx.quadraticCurveTo(x + dir * r * .3, y, x + dir * r * .55, y - r);
          stroke(color, 11, alpha); stroke("white", 4, alpha);
        }
      }
      if (hit) {
        flare(q.x, q.y, r * (1.68 - v), color, (1 - v) ** 3);
        flare(q.x, q.y, r * .69, "#fffcd0", (1 - v) ** 8);
        ring(q.x, q.y, r * (.42 + ease(v) * 1.24), "#fffbcb", (1 - v) ** 2);
        if (move === "slam") ring(q.x, bounds.groundY, r * (1 + ease(v) * 2), color, 1 - v, .19);
        for (let i = 0; i < 6 + strength * 4; i++) {
          const angle = i * 2.4, dist = r * (.35 + ease(v) * (1.1 + i % 4 * .6));
          ctx.save(); ctx.translate(q.x + Math.cos(angle) * dist, q.y + Math.sin(angle) * dist + v * v * 48);
          ctx.rotate(angle + v * (i % 2 ? 5 : 0)); ctx.globalAlpha = (1 - v) ** 1.5;
          ctx.fillStyle = i % 2 ? color : "#fffde6";
          ctx.fillRect(0, -1.5, i % 2 ? 5 : 8 + 20 * (1 - v) ** 4, 3); ctx.restore();
        }
      }
      ctx.restore();
    }
    if (reduced) { draw(contact + stop + 46); await clock.play(340); }
    else await clock.play(duration, (_, ms) => draw(ms));
    if (stopped) freeze(false);
    for (const actor of [a, b]) if (actor && actors.get(actor.key) === actor) {
      actor.body.style.transform = ""; play(actor, "idle");
    }
    canvas.parentNode.style.translate = ""; canvas.hidden = true; delete canvas.dataset.phase;
    ctx?.clearRect(0, 0, size().w, size().h);
    current = null;
  }
  return { strike, resize, dispose() { canvas.width = canvas.height = 0; ctx = null; } };
}
