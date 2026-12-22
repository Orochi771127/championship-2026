// Main IDs resolved by reviewedCharacterAnimation.js and the showcase loader.
// 13/14/15 are sleep, bite and down in nativeRaisingActor, 35 is ranged.
export const STORY_MOTION = Object.freeze({ idle: 0, walk: 2, run: 3, jump: 4, getup: 5, hit: 6,
  attack: 7, special: 35, guard: 27, sleep: 13, eat: 14, down: 15, cheer: 33 });
export const STORY_SEQUENCES = Object.freeze([...Object.values(STORY_MOTION), 10, 9]);

export function resolveAction(motion, action) {
  const first = motion?.sequences?.get(0)?.[0];
  const choices = action === "special" ? [35, 10, 9, 7] : action === "run" ? [3, 2] : [STORY_MOTION[action]];
  for (const id of choices) {
    const cells = motion?.sequences?.get(id);
    if (!cells?.length) continue;
    // A guard of one drawing is the fight's hit flash: a black (or empty) shape.
    // Held on a story stage it blacks the partner out, so crouch instead.
    if (action === "guard" && cells.length < 2) continue;
    // Some reviewed contexts deliberately alias a missing action to stand.
    if (id && cells.every(c => c.url === first?.url && c.x === first.x && c.y === first.y)) continue;
    return { id, ms: Math.round(cells.reduce((n, c) => n + c.ticks, 0) * 1000 / 60) };
  }
  return { id: null, ms: 0 };
}

const gestures = {
  walk: ["translateY(-4px)", "none", "translateY(-4px)"],
  run: ["translateY(-8px) skewX(-6deg)", "none", "translateY(-7px)"],
  cheer: ["translateY(-15px)", "none", "translateY(-8px)"],
  attack: ["translateX(-7px)", "translateX(16px) skewX(-8deg)"],
  special: ["scale(.94)", "translateX(10px) scale(1.08)"],
  hit: ["translateX(-12px) skewX(7deg)", "translateX(3px)"],
  guard: ["scale(1.08,.85)", "scale(1.06,.89)"],
  down: ["scale(1.04,.64) rotate(-8deg)"], getup: ["scale(1.08,.65)", "scale(.94,1.08)"],
  sleep: ["scale(1.05,.77)"], eat: ["scaleY(.86)", "none", "scaleY(.89)"],
  jump: ["scale(1.1,.9)", "translateY(-30px)", "scale(1.06,.94)"],
  shake: ["translateX(-5px)", "translateX(5px)", "translateX(-4px)", "translateX(3px)"],
  nod: ["scaleY(.89) rotate(4deg)", "scaleY(.96)"],
  reach: ["translateX(12px) skewX(-8deg)", "translateX(16px) skewX(-6deg)"]
};

export function performGesture(actor, action, duration, instant, clock) {
  const hold = ["sleep", "down", "hide"].includes(action);
  const keys = gestures[action] ?? [];
  const pose = hold && keys.length ? keys.at(-1) : "none";
  actor.body.style.transform = pose;
  actor.concealed = action === "hide";
  actor.wrap.style.opacity = actor.concealed ? "0" : "1";
  if (instant || !actor.body.animate || !keys.length) return;
  const frames = ["none", ...keys, pose].map(transform => ({
    transform: transform.replace(/(translateX|skewX|rotate)\((-?[\d.]+)/g, (_, op, n) => op + "(" + n * actor.facing)
  }));
  const run = actor.body.animate(frames, { duration, easing: "ease-in-out" });
  run.pause(); actor.runs.add(run);
  clock.play(duration, t => { run.currentTime = t * duration; }).then(() => {
    actor.runs.delete(run); run.cancel();
  });
}
