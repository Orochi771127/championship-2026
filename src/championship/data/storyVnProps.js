import { EVENT_FRAMES } from "./storyVnStills.js";

// Objects a scene can put on stage. `file` is the approved picture, painted in the style of the
// half-body portraits. Until it exists the object stays away and the narration names it.
const prop = (size, states, anchor = [.5, .5]) => ({ file: null, size, anchor, states: states.split(" ") });
export const STORY_VN_PROPS = Object.freeze({
  form: prop(82, "paper check photo cat"),
  pen: prop(69, "cap hand line"),
  tag: prop(58, "blank mark back sun moon"),
  wood: prop(79, "front back mud"),
  bandage: prop(83, "knot split loose signature"),
  sweet: prop(59, "star corner wrapper"),
  lunch: prop(98, "closed rice shield"),
  egg: prop(40, "whole rivalSleeve"),
  ticket: prop(72, "stub gold stack"),
  phone: prop(61, "call playback screen"),
  receiver: prop(76, "hand cord hook"),
  lamp: prop(43, "dark light"),
  stool: prop(68, "tilt level step"),
  mote: prop(32, "light shoulder"),
  apple: prop(58, "sticker hand"),
  crown: prop(89, "wrist wing broken"),
  mic: prop(67, "hand floor"),
  rope: prop(86, "loop taut"),
  sock: prop(54, "wet toss"),
  ice: prop(58, "whole melt")
});

// Blocking marks in the foreground plane. Fine details share a mark when
// they refer to the same place (e.g. thumb, fingers). Actor IDs use live x.
export const PROP_MARKS = Object.freeze(Object.fromEntries([
  [.5,.16,"high"], [.5,.05,"air"], [.5,.82,"floor ground dark"], [.21,.76,"pocket bag"],
  [.5,.48,"palm"], [.29,.42,"sun"], [.71,.42,"moon"], [.33,.48,"left"], [.67,.48,"right"],
  [.29,.66,"player trainer"], [.7,.49,"partner"], [.25,.47,"rival"], [.19,.56,"rivalSleeve"], [.76,.48,"subaru"],
  [.29,.4,"earlier first"], [.71,.42,"yesterday second"], [.35,.6,"step"], [.68,.62,"beside"], [.76,.39,"shield"],
  [.57,.32,"rice"], [.49,.47,"table"], [.26,.54,"leaf"], [.74,.7,"leaves"], [.72,.23,"shoulder"],
  [.47,.22,"top"], [.53,.64,"bottom"], [.79,.56,"edge"], [.27,.42,"aichan"], [.73,.42,"saku"],
  [.76,.21,"lord"], [.48,.52,"counter"], [.51,.5,"phone"], [.35,.7,"near"], [.72,.23,"far"],
  [.65,.49,"hand"], [.5,.45,"center"], [.61,.41,"form book ticket receiver lunch page cloth"],
  [.42,.27,"nose face cheek chin neck ear"], [.5,.3,"camera photo screen playback mirror frame"],
  [.4,.44,"thumb finger fingers wrist sleeve chest"], [.57,.44,"hook cap signature check yes line"],
  [.34,.35,"time bell alarms clock corner branch window tower light dawn"],
  [.21,.31,"cord socket switch speaker radio"], [.31,.68,"ankle shoe feet foot knee lap sleeper"],
  [.28,.63,"short tilt stairs blanket nest stone"], [.54,.73,"level low under grass root roots pier deck"],
  [.6,.34,"handle knot horn tight sticker ring wrapper crease fold"], [.73,.68,"loose taut leafEdge side"],
  [.4,.53,"address notice desk files stack seals score board row stub wood middle"], [.49,.34,"cat star pair flat gap"],
  [.22,.45,"printer mailbox post train entrance path hollow boat back inside today"], [.74,.35,"front outside next end last"],
  [.62,.62,"struck six lot seaPage tube blank"], [.71,.57,"steps stands wall"], [.29,.52,"hush envoy registrar"],
  [.68,.48,"host victor caretaker"], [.32,.3,"echoA"], [.67,.32,"echoB"]
].flatMap(([x,y,names]) => names.split(" ").map(k => [k,[x,y]]))));

export const STORY_VN_STILLS = Object.freeze(Object.fromEntries(
  "cover knot lunch candy writing crown stranger lights signed ming".split(" ").map(id =>
    [id, { ...EVENT_FRAMES[id], file: id === "lunch" ? "assets/production/story/stills/lunch/laugh.webp" : null,
      size: id === "lunch" ? [1860, 845] : [1920, 1080], anchor: [.5, .5], states: ["still"] }])
));
