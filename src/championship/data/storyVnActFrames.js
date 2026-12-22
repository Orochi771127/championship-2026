import { STORY_VN_PROPS } from "./storyVnProps.js";

const base = "assets/production/story/props/";
const files = {
  wake1: base + "wake1-2e314e1a7c19e5e3.webp",
  wake2: base + "wake2-447fde3b787b1205.webp",
  wake3: base + "wake3-73806da57de10e91.webp",
  wake4: base + "wake4-1836de57c1d0f231.webp",
  branch: base + "branch-a1d63dcde69ad3fe.webp",
  blank: STORY_VN_PROPS.tag.file.blank,
  grip: base + "grip-f88c7da660b09fdd.webp",
  pickup: base + "pickup-cf0bad325e7a4e8d.webp",
  lift: base + "lift-a7799990aad6f704.webp",
  bite: base + "bite-15199d47dca56091.webp",
  edge: base + "edge-93ba2a7f1888f9bd.webp",
  plain: base + "plain-88b8da96b4aae692.webp",
  bitten: base + "bitten-7ab32125298e086f.webp",
  bleach: base + "bleach-1962f57beb82e243.webp",
  marked: base + "marked-72c8de9a0ff870ca.webp",
  badge: base + "badge-3461fb3a31f524e3.webp",
  hood: base + "hood-df93931e38312a4a.webp",
  trapped: base + "trapped-0102b01dc760df9a.webp",
  roots: base + "roots-97af50a2387b00d4.webp",
  wrap: base + "wrap-68a8e4d4dba136f6.webp",
  tree: base + "tree-de447a10279291e6.webp",
  bough: base + "bough-7fdaa2ad265648cd.webp",
  grass: base + "grass-c0db682d6d7c67ce.webp",
  clods: base + "clods-aa57c59f51f79393.webp",
  dirt: base + "dirt-2244f18926d48db1.webp",
  raise: base + "raise-f228fd2ea31e85b0.webp",
  elder: base + "elder-486b80872a980129.webp",
  hollow: base + "hollow-db448130039bf8c2.webp",
  rescue: base + "rescue-4c97f18558332685.webp",
  coils: base + "coils-ee36e9e7f11a1688.webp",
  spiral: base + "spiral-054bf3eeced665a6.webp",
  nest: base + "nest-f02640a34ff5dac4.webp",
  tablet: base + "tablet-de5f8c845de926b5.webp",
  flip: base + "flip-cfe90b6009e07a8d.webp",
  sprout: base + "sprout-f7a6ae475045f59e.webp",
  low: base + "low-3ee6d4804fb1eb36.webp",
  twig: base + "twig-4b8a887fdb337feb.webp",
  stand: base + "stand-c58161ffde673f8a.webp",
  seat: base + "seat-a8b08860ba9ab34c.webp",
  sitting: base + "sitting-3654be1349b22243.webp",
  rising: base + "rising-8b7dce1cc13b15b3.webp",
  queue: base + "queue-97a41ec8862beece.webp",
  roster: base + "roster-496bfb46b820a274.webp",
  pointer: base + "pointer-6f55644d392d8da4.webp",
  slide: base + "slide-0176dfb14893707d.webp",
  boat: "assets/production/story/stills/events/plainboat.webp",
  wash: base + "wash-da84c7da6d8ad11e.webp",
  spray: base + "spray-0f48c42eb7c0fd28.webp",
  pull: base + "pull-06ef6742c4e1593c.webp",
  sailor: base + "sailor-c4d805e58c27e357.webp",
  jam: base + "jam-50aebe2a7bc306d9.webp",
  split: base + "split-27616edf1bdb4076.webp",
  prow: base + "prow-789b759b8b3e6e9f.webp",
  brace: base + "brace-89a228defb9fc86a.webp",
  post: base + "post-6384162d4e22a6d7.webp",
  winding: base + "winding-000aea0518e149dc.webp",
  room: base + "room-5b6e950cd2c6f4bf.webp",
  seated: base + "seated-c45852aaec93018e.webp",
  benches: base + "benches-56066cb846f409df.webp",
  hang: base + "hang-c6eff74c56bb590e.webp",
  lookLeft: base + "lookLeft-67b44e7355b5e29e.webp",
  turning: base + "turning-00e2a8b98049aab4.webp",
  lookRight: base + "lookRight-5c93fa78620b830a.webp",
  tentacles: base + "tentacles-ab03df7cd1e38629.webp",
  lineUp: base + "lineUp-f285edb230490db4.webp",
  arm: base + "arm-c6f53ebe0af15119.webp",
  block: base + "block-2da79aacc132ce7d.webp",
  moved: base + "moved-818109d9eab0826e.webp",
  knot: base + "knot-cdb23f903a0a5d07.webp",
  slack: base + "slack-0a1ad99bd247cd86.webp",
  tied: base + "tied-df4885b60b7595e4.webp",
  breaker: base + "breaker-e75a5afe21a9889e.webp",
  row: base + "row-0ed390a53bf41e70.webp",
  reef: base + "reef-8fd66a5158b7cce7.webp",
  fly: base + "fly-98405cae30b8ed6e.webp",
  sandal: base + "sandal-63aed0ede1e6c943.webp",
  coast: base + "coast-c6b9db65b06bfa3f.webp",
  push: base + "push-4b0c46d237cd21e0.webp"
};

// Inline illustrations use the same base, size and layer rectangles as EVENT_FRAMES.
// Both orientations show the whole square. Positions are in 200-unit art space.
// Marks are [time, dx, dy, degrees, scaleX, scaleY, opacity, revealed fraction].
// A track holds its first/last mark outside the marked interval.
function layer(id, rect, marks, origin = "50% 50%", art = id) {
  return { id, rect, marks, origin, file: files[art] };
}
function scene(base, ms, ...layers) {
  return { base: files[base], size: [200, 200], ms, layers };
}
// The grove uses the actors' ground line as y=0 in a 375-wide shot.
// Each track starts exactly where the previous beat can be left on tap.
function tagShot(ms, tag, ring, chase = false) {
  const layers = [layer("tag", [0,0,220,220], tag, "50% 50%", "blank")];
  if (ring) layers.push(layer("ring", [0,0,80,80], ring, "50% 50%", "spiral"));
  if (chase) for (let i=1; i<=4; i++) layers.push(layer("wake"+i, [0,0,120,120], [[0,0,0],[1,0,0]]));
  return { grove: true, ms, layers };
}
const raised = [186,-162];
const snared = [210,-162,0,.76];
const loose = [177,-161,-5];
const stolen = [316,-221,0,1.10];
const dropped = [294,-54,6,.65];
const escape = [326,-165,0,1.02];
function leaves() {
  return layer("branch", [118,150,95,84], [[0,0,4,-12],[1,0,0,6]], "100% 90%");
}
function blanking(i) {
  const t = .09*i, x = 40+i*26;
  return [
    layer("ink"+i,[x,34,23,55],[[t,0,0,9],[t+.33,0,0,-6,1,1,0]],"50% 0%","marked"),
    layer("clean"+i,[x,32,23,58],[[t,0,0,9,1,1,0],[t+.28,0,0,-6],[1,0,0,2]],"50% 0%","badge")
  ];
}
function fall(i) {
  const t = .11*i;
  return [
    layer("blade"+i,[9+i*39,67,19,52],
      [[t,160,28,82],[t+.18,47,-7,64],[t+.34,0,4,-10],[t+.41,0,0,-4]],"50% 100%","badge"),
    layer("earth"+i,[i*39,101,39,22],
      [[t+.29,0,4,0,.1,.1,0],[t+.36,0,-4,0,1.2],[t+.44,0,0]],"50% 100%","clods")
  ];
}
function hangTag(i,x,y) {
  const t = .29*i;
  return layer("tag"+i,[x,y,14,38],
    [[t,52-x+i*41,158-y,0],[t+.12,52-x+i*41,136-y,-15],[t+.26,3,-6,20],[t+.37,0,0,-6]],
    "50% 5%","badge");
}

// Both sides of the fracture move together. Only the near lip covers the gear.
const brokenDeck = layer("split", [0,105,200,124],
  [[.49,0,12,0,1,.6,0],[.62,0,-1],[1,0,0]], "50% 60%");

export const STORY_ACT_FRAMES = Object.freeze({
  showTag: tagShot(850, [[0,172,-54,12,.35],[.74,186,-169,-3],[1,...raised]]),
  snare: tagShot(1080, [[0,...raised],[1,...raised]],
    [[0,303,-222,-270,.32,.32,0],[.35,255,-200,-114,1.18],[.75,210,-162,-23,.78],[1,...snared]]),
  pluck: tagShot(1290, [[0,...raised],[.38,...raised],[.53,175,-151,-7],[.79,...loose],[1,...loose]],
    [[0,...snared],[.18,210,-162,75,.70],[.27,210,-162,95,.71],[.61,244,-220,236,1.06],[.96,316,-221,360,1.10],[1,316,-221,360,1.10]]),
  cross: tagShot(1380, [[0,...loose],[.24,237,-150,8,.88],[.53,294,-47,11,.65],[.66,294,-62,2,.65],[.79,...dropped],[1,...dropped]],
    [[0,...stolen],[.43,316,-190,156,1.08],[.92,326,-165,360,1.02],[1,326,-165,360,1.02]], true),
  pursuit: tagShot(780, [[0,...dropped],[1,...dropped]], [[0,...escape],[.5,326,-173,50,1.05],[1,326,-173,88,1.05]]),
  offer: tagShot(1280, [[0,235,-78,9,.46],[.44,188,-158,0,1],[.67,188,-158,0,1],[1,119,-138,-6,.84]]),
  pickup: scene("pickup",1150,
    layer("lift",[7,63,196,161],[[0,17,105,25],[.6,2,0,-2],[1,0,0,-6]])),
  bite: scene("bite",1320,
    layer("plain",[15,117,170,107],[[0,5,22,9],[.28,0,10,0],[.32,0,11,-4,1,1,0]]),
    layer("edge",[15,118,170,96],[[.28,0,11,-4,1,1,0],[.32,0,9,-3],[.45,0,6,3],[.49,0,5,3,1,1,0]]),
    layer("bitten",[15,115,170,100],[[.45,0,5,3,1,1,0],[.49,0,5,3],[.71,0,-2,1],[1,0,0]])),
  bleach: scene("bleach",1220,...[0,1,2,3,4,5].flatMap(blanking)),
  check: scene(null,1380, leaves(),
    layer("grip",[38,4,124,137],[[0,-6,-11,-9],[.26,0,1,4],[.52,0,0,0],[1,3,4,-3]],"50% 0%")),
  trapped: scene("trapped",1280,
    layer("roots",[109,112,101,67],[[0,141,-30,-14],[.55,-11,0,6,1.08],[1,0,0,0,.94,.83]],"100% 55%"),
    layer("wrap",[102,118,66,57],[[.21,91,4,-14,.42,.85,0],[.54,0,0,0,1.15,1.18],[1,0,0,-6,.94,.87]])),
  bend: scene("tree",1150,
    layer("bough",[-8,-19,224,153],[[0,0,-14,21],[.72,0,0,-7],[1,0,0,-3]],"98% 27%")),
  volley: scene("grass",1380,
    ...[0,1,2,3,4].flatMap(fall)),
  mud: scene("grass",1220,
    layer("dirt",[17,132,128,60],[[0,0,4],[.64,0,0]]),
    layer("raise",[25,50,150,168],[[0,0,91,-8],[.32,-4,77,-12],[.8,1,-13,8],[1,0,0,4]],"50% 100%")),
  carved: scene("tree",1050,
    layer("raise",[7,28,186,198],[[0,12,45,-9,.85],[.7,0,-4,3],[1,0,0]])),
  canopy: scene("tree",1380,
    layer("elder",[46,39,169,128],[[.22,3,0,-8,-1,1],[.52,8,0,-3,-.9,1],[.521,8,0,-3,.9,1],[.85,-7,0,4],[1,0,0]],"50% 94%"),
    layer("raise",[5,84,112,123],[[0,0,91,-10],[.46,0,-29,-4,1,1.27],[1,0,-19,-3,1,1.21]],"50% 0%")),
  carry: scene("hollow",1320,
    layer("rescue",[-3,0,208,210],[[0,15,60,5],[.38,9,43,4],[.78,-4,-2,-2],[1,-3,1,-1]]),
    layer("roots",[58,125,154,90],[[0,1,0,8],[.44,0,-3,3],[.86,17,43],[1,25,53]])),
  coils: scene("coils",1390,
    layer("branch",[1,-14,197,71],[[0,0,0],[.52,0,-5,-6],[1,0,0]]),
    ...[0,1,2].map(i=>layer("ring"+i,[12+16*i,91+7*i,176-32*i,104-17*i],
      [[.18*i,0,43,-42,.65,.65,0],[.18*i+.31,0,-1,8],[1,0,0]],"50% 50%","spiral")),
    ...[0,1,2,3].map(i=>layer("drop"+i,[25+43*i,21,16,45],
      [[.1*i,0,0,7],[.3+.1*i,6,3,28],[.68+.1*i,3,106,112],[1,2,104,105]],"50% 40%","badge"))),
  nest: scene("nest",1390,
    ...[0,1,2,3].map(i=>layer("fallen"+i,[40+i*34,147,12,31],
      [[0,0,0,105],[1,0,0,105]],"50% 40%","badge")),
    layer("raise",[62,115,75,91],[[0,-25,90,-12],[.48,0,-3,-3],[.56,0,0,0,1,1,0]]),
    layer("tablet",[62,115,75,44],[[.48,0,-3,-3,1,1,0],[.56,0,0],[.78,0,13,2,1,.57],[1,0,10,1,1,.62]])),
  reverse: scene("tree",1350,
    layer("flip",[-5,47,210,177],[[0,0,13,-6],[.34,0,-2,2],[.53,0,0]]),
    layer("sprout",[65,62,70,52],[[.4,0,0,0,1,1,0],[1,0,0]])),
  low: scene("low",1250,
    layer("twig",[93,-32,123,110],[[0,0,-62,16],[.76,0,4,-6],[1,0,0,-4]],"90% 15%")),
  signed: scene("tree",1400,
    layer("tablet",[8,43,184,113],[[0,0,2],[1,0,0]]),
    layer("dirt",[12,110,43,24],[[0,0,0],[.25,0,2,0,1.1,.68],[.42,0,0]])),
  stand: scene("stand",1230,
    layer("seat",[64,112,93,67],[[0,0,0],[1,0,0]]),
    layer("sitting",[73,66,118,118],[[0,0,0],[.28,1,3,3],[.281,1,3,3,1,1,0]]),
    layer("rising",[73,56,118,128],[[.28,0,4,2,1,1,0],[.281,0,4,2],[.55,0,-5,-3],[.551,0,-5,-3,1,1,0]]),
    layer("queue",[79,22,108,162],[[.55,0,8,4,1,1,0],[.551,0,8,4],[.81,0,-3,-2],[1,0,0]],"50% 100%")),
  roster: scene("roster",1390,
    layer("pointer",[-23,73,109,62],[[0,0,0,-12],[.24,-1,21,-9],[.47,-1,42,-6],[.72,-2,63,-3],[1,-3,84]],"100% 19%")),
  slide: scene("slide",1390,
    layer("boat",[25,14,151,109],[[.15,181,-27,-11,.79],[.78,-11,0,4],[1,0,0,-3]]),
    layer("wash",[-32,102,275,126],[[0,0,-38,0,1,.09,0],[.24,0,-27,0,1,.21,.82],[.78,-11,3,0,1,1,.94],[1,-8,-7,0,1,1,.82]],"50% 0%"),
    layer("spray",[-7,98,214,80],[[0,31,-22,0,.72,.22,0],[.73,0,10,0,1,1,.93],[1,0,7,0,1,.82,.6]])),
  pull: scene("pull",1220,
    layer("sailor",[-2,32,154,141],[[0,0,10,5],[.3,0,8,4],[.72,0,-8,-4],[1,0,-4,-3]],"0% 4%")),
  jam: scene("jam",1230,
    brokenDeck,
    layer("prow",[111,55,142,102],[[0,83,-9,-5],[.47,-2,0,2],[.68,1,0,-1],[1,0,0]]),
    layer("brace",[6,32,143,155],[[0,0,-15,-3],[.45,0,-11,-4],[.64,0,3,1],[1,0,0]]),
    { ...brokenDeck, id: "deckLip",
      clipPath: "polygon(0 64%, 17% 60%, 30% 59%, 38% 57%, 38% 62%, 50% 61%, 62% 53%, 100% 72%, 100% 100%, 0 100%)" }),
  arrow: scene("jam",1330,
    layer("post",[14,31,92,145],[[0,60,-14,-82,.76],[.23,54,-7,-66,.83],[.78,0,0,8],[1,0,0,2]],"56% 99%"),
    layer("winding",[57,55,133,132],[[0,-6,-2,-10],[.23,-6,0,-9],[.78,6,0,2],[1,0,0]],"50% 96%")),
  benches: scene("room",1290,
    layer("seated",[1,84,98,103],[[0,0,0],[1,0,0]]),
    layer("benches",[98,62,97,124],[[0,8,-31,-11,.74],[.66,9,-9,4],[1,0,0]])),
  hang: scene("hang",1160,
    layer("lookLeft",[92,59,95,117],[[0,-9,15,-3],[.44,-19,-2,-9],[.71,-3,0],[1,0,0]]),
    layer("tag",[109,49,44,44],[[0,-21,0,-18],[.45,-20,-4,-8],[.75,-2,1,-17],[1,0,0,4]],"29% 9%","blank")),
  catch: scene("turning",1340,
    layer("lookLeft",[92,59,95,117],[[0,0,0],[.22,-4,2,-8],[.31,0,0,3,.7,1],[.32,0,0,3,.7,1,0]],"50% 90%"),
    layer("lookRight",[92,59,95,117],[[.31,0,0,6,.7,1,0],[.32,0,0,6,.7,1],[.55,-3,-3,4],[1,0,0]],"50% 90%"),
    layer("tag",[109,49,44,44],[[0,0,0,4],[.2,-7,0,-9],[.42,-21,-38,-76],[.56,-49,-43,-139],[.8,-77,-12,-245,.89],[.91,-82,-5,-267,.76],[1,-82,-8,-262,.78]],"29% 9%","blank")),
  tentacles: scene("tentacles",1400,
    layer("lineUp",[28,118,142,108],[[0,0,0],[.72,0,0],[1,0,87]]),
    layer("arm",[54,135,167,65],[[0,8,9],[.14,-22,-14],[.29,19,9],[.43,10,-11],[.58,63,8],[.75,55,-11],[1,131,-17]]),
    hangTag(0,19,87),hangTag(1,46,117),hangTag(2,174,101)),
  block: scene("block",1390,
    layer("badge",[56,143,14,40],[[0,-14,-21,-26],[.27,0,0,5],[1,-2,0,-4]]),
    layer("arm",[74,110,144,86],[[.09,130,-25,8],[.44,-9,8,-9],[.6,-8,1,-4],[1,48,-19,11]]),
    layer("moved",[80,25,92,175],[[.43,116,-11,8],[.8,-3,-5,-2],[1,0,0]])),
  knot: scene("knot",1320,
    layer("slack",[50,110,114,106],[[0,-27,73,-14],[.4,0,9,-6],[.54,0,1,0,.89,1.05],[.6,0,0,0,.9,1,0]]),
    layer("tied",[45,112,126,109],[[.54,0,0,0,.9,1.08,0],[.6,0,0,0,.9,1.08],[.78,0,0,0,1.18,.92],[1,0,0]])),
  chairs: scene("room",1350,
    layer("breaker",[55,25,197,155],[[0,163,25,-8],[.39,19,0],[.63,-65,42,-4],[.94,-176,119,0,1,1,0]]),
    layer("row",[9,72,92,77],[[.23,68,31,1,1.26],[.7,-3,-3,-4,.98],[.86,0,0],[1,0,0]]),
    layer("spray",[21,99,191,107],[[.23,160,0,0,1,1,0],[.58,9,0],[.9,-81,69,0,1,1,0]])),
  reef: scene("reef",1300,
    layer("breaker",[47,14,229,187],[[0,161,25],[.72,-8,-4],[1,-26,7]]),
    layer("wash",[-21,68,269,151],[[.18,90,132],[.82,0,-8],[1,-9,2]])),
  fly: scene("fly",1370,
    layer("boat",[48,24,104,76],[[0,-55,-15,-14,.67],[.48,-6,-5,83,.93],[1,44,3,183,.97]])),
  searchSea: scene("sandal",1370,
    layer("wash",[-12,61,253,144],[[0,106,-30,0,1,1,0],[.59,0,1,0,1,1,.85],[1,162,-3,0,1,1,.16]])),
  launch: scene("coast",1390,
    layer("boat",[51,52,137,100],[[0,-11,17,5],[.27,-9,16,4],[.56,11,-5,-4,.9],[1,29,-14,-9,.71]]),
    layer("push",[-31,100,97,56],[[0,-36,13,9],[.27,-14,9,0],[.56,20,-4,-12],[1,-7,9,1]],"12% 53%"),
    layer("spray",[27,105,136,62],[[0,-6,9,0,.39,.4,0],[.42,0,3],[1,50,-8,0,.78,.65,.88]]))
});

export const PLAYER_HOOD = files.hood;
