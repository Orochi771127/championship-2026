// Prop offsets from the foot pivot, in the local units of a directed shot.
// Trimmed atlas bounds approximate contact even for winged and tailed actors.
export function bodyAnchors(actor, pose) {
  const f = actor.motion?.sequences.get(0)?.[0];
  if (!f || !actor.metrics) return { head:pose.height, front:pose.radius, mouth:pose.height*.32 };
  const k = pose.height/(actor.metrics.height*actor.metrics.density);
  const head = -f.oy*k;
  const front = (actor.motion.facesRight ? f.ox+f.w : -f.ox)*k;
  return { head, front, mouth:head-f.h*k*.68 };
}

const signs=["alert","question","sweat","heart","note","pause","anger","point","grip","wave"];
export function pixelSign(node, name, size) {
  node.dataset.gesture=name;
  Object.assign(node.style,{
    width:size+"px", height:size+"px", imageRendering:"pixelated",
    background:'url("assets/production/story/reactions.png") '+(-size*signs.indexOf(name))+'px 0 / '+(size*signs.length)+'px '+size+'px no-repeat'
  });
  return node;
}
