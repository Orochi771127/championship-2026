import { EVENT_FRAMES } from "./storyVnStills.js";

const base = "assets/production/story/props/";
const prop = (size, names) => ({
  size, anchor: [.5, .5], states: Object.keys(names),
  file: Object.freeze(Object.fromEntries(Object.entries(names).map(([state, name]) => [state, base + name])))
});
export const STORY_VN_PROPS = Object.freeze({
  trophy: { size: 57, anchor: [.5, .5], states: ["cup"], file: { cup: "assets/production/ui/ui-icons-r1/trophy.webp" } },
  form: prop(82, {
    paper: "form.paper-7317c240c0588c84.webp",
    check: "form.check-b89567a9b0af918c.webp",
    photo: "form.photo-a2972059517b27bd.webp",
    cat: "form.cat-cf79f27e75789199.webp"
  }),
  pen: prop(69, {
    cap: "pen.cap-9c5666783b992ee0.webp",
    hand: "pen.hand-57f2a7a435d8ea2d.webp",
    line: "pen.line-9ca5072c4910b8cd.webp"
  }),
  tag: prop(58, {
    blank: "tag.blank-f9116e3614bcf39c.webp",
    mark: "tag.mark-d4fd3a8fdf25eb9d.webp",
    back: "tag.back-4e53fae12ee69b9a.webp",
    sun: "tag.sun-855b992099ae5777.webp",
    moon: "tag.moon-418049e7ca5b2582.webp"
  }),
  wood: prop(79, {
    front: "wood.front-5c30beff7ec79ba7.webp",
    back: "wood.back-c162824016c3250d.webp",
    mud: "wood.mud-ad9410e1d30acc9f.webp"
  }),
  bandage: prop(83, {
    knot: "bandage.knot-4565d1862c82bea9.webp",
    split: "bandage.split-ee4afdb5ca5d92ec.webp",
    loose: "bandage.loose-9533656870a2ad3e.webp",
    signature: "bandage.signature-a524c1a43bae0e9d.webp"
  }),
  sweet: prop(59, {
    star: "sweet.star-44cae39e05d75fb8.webp",
    corner: "sweet.corner-5a3c2724191bed5e.webp",
    wrapper: "sweet.wrapper-7a9956c27e2a0a36.webp"
  }),
  lunch: prop(98, {
    closed: "lunch.closed-88cc84f9be07fc7e.webp",
    rice: "lunch.rice-51fdb12b71a9423a.webp",
    shield: "lunch.shield-dcc108b533113897.webp"
  }),
  egg: prop(40, {
    whole: "egg.whole-29e510da9ba96c58.webp",
    rivalSleeve: "egg.rivalSleeve-03d341949e110290.webp"
  }),
  shoe: prop(120, { tied: "shoe.tied-40d9d077cac5676f.webp", cut: "shoe.cut-f3aa4144e55ac684.webp" }),
  rail: prop(180, { gap: "rail.gap-3bd4278ca7d97a8e.webp" }),
  cloth: prop(180, { flat: "cloth.flat-9432f0637769a5a8.webp" }),
  timepiece: prop(114, { dial: "timepiece.dial-3f9b12014b14f955.webp" }),
  toe: prop(130, { line: "toe.line-af23ca1907fc2979.webp" }),
  medicine: prop(76, { bag: "medicine.bag-0ffa85d12f11bb99.webp" }),
  ticket: prop(72, {
    stub: "ticket.stub-824b59a86d3a3ccc.webp",
    ferry: "ticket.ferry-cf19f9033342fc7f.webp",
    gold: "ticket.gold-9807900c28a38988.webp",
    stack: "ticket.stack-bed4f66c2806760b.webp"
  }),
  phone: prop(61, {
    call: "phone.call-d570a33e8680387c.webp",
    playback: "phone.playback-b0f04f3a11c27f70.webp",
    screen: "phone.screen-4f6a480acf0849ad.webp"
  }),
  receiver: prop(76, {
    hand: "receiver.hand-69691ae5ae22ff77.webp",
    cord: "receiver.cord-239d3c4f24fda48e.webp",
    hook: "receiver.hook-13c83f78fcc94881.webp"
  }),
  lamp: prop(43, {
    dark: "lamp.dark-d8acd4aec39c4344.webp",
    light: "lamp.light-80fe127889ec2126.webp"
  }),
  stool: prop(68, {
    tilt: "stool.tilt-9c4717c6f38160a3.webp",
    level: "stool.level-214ff7b20e527dd0.webp",
    step: "stool.step-e37ab6d622a873a5.webp"
  }),
  mote: prop(32, {
    light: "mote.light-d77b0bc3b5f940e7.webp",
    shoulder: "mote.shoulder-c759cfdd7ca3ceda.webp"
  }),
  apple: prop(58, {
    sticker: "apple.sticker-356cb26d0e5a7c03.webp",
    hand: "apple.hand-98f8f7bcb29c2f06.webp"
  }),
  crown: prop(89, {
    wrist: "crown.wrist-fac3330062ba17da.webp",
    wing: "crown.wing-327354113ecb712e.webp",
    broken: "crown.broken-e591a0e0176609c7.webp"
  }),
  mic: prop(67, {
    hand: "mic.hand-2a0a3542eaf15947.webp",
    floor: "mic.floor-8221f63936e8f944.webp"
  }),
  rope: prop(86, {
    loop: "rope.loop-dab7f9c2218a0fca.webp",
    taut: "rope.taut-34cb7941d01bbb58.webp"
  }),
  sock: prop(54, {
    wet: "sock.wet-a21ec1e0f6dfc59a.webp",
    toss: "sock.toss-96703c5e54c36422.webp"
  }),
  ice: prop(58, {
    whole: "ice.whole-b4aa1cd5a21731c4.webp",
    melt: "ice.melt-2efb5a9c3213edac.webp"
  })
});

export function storyPropFile({ id, state, to, from, do: action }, chapter = 0, stageId = "") {
  const item = STORY_VN_PROPS[id];
  if (!Object.hasOwn(STORY_VN_PROPS, id)) return null;
  const target = item.states.includes(to) ? to : null;
  const source = item.states.includes(from) ? from : null;
  const contextual = id === "lamp" ? (action === "hide" ? "dark" : "light")
    : id === "sock" && action === "toss" ? "toss"
    : id === "pen" && to === "form" ? "line"
    : id === "rope" && action === "slide" ? "taut" : null;
  const key = state ?? contextual ?? target ?? source ?? item.states[0];
  if (key === "moon" && !(chapter >= 19)) return null;
  return Object.hasOwn(item.file, key) ? item.file[key] : null;
}

// Blocking marks in the foreground plane. Fine details share a mark when
// they refer to the same place (e.g. thumb, fingers). Actor IDs use live x.
export const FLOOR_MARKS = new Set("floor ground feet foot steps stairs root roots grass deck pier stone short level tilt".split(" "));
export const PROP_MARKS = Object.freeze(Object.fromEntries([
  [.22,.22,"gust"], [.72,.64,"catch"], [.5,.16,"high"], [.5,.05,"air"], [.5,.82,"floor ground dark"], [.21,.76,"pocket bag"],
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

export const STORY_VN_STILLS = Object.freeze({
  ...Object.fromEntries("bound release bow".split(" ").map(id => [id, {
    file: "assets/production/story/finale/" + id + ".webp", size: [508, 1020], anchor: [.5, .5], states: ["still"]
  }])),
  ...Object.fromEntries(
  "cover knot lunch candy writing crown stranger lights signed ming".split(" ").map(id =>
    [id, { ...EVENT_FRAMES[id], file: id === "lunch" ? "assets/production/story/stills/lunch/laugh.webp" : null,
      size: id === "lunch" ? [1860, 845] : [1920, 1080], anchor: [.5, .5], states: ["still"] }])
  )
});
