// Authored fallback drawings share a 100 × 100 viewBox. File overrides are
// populated only when approved art exists. Coordinates are fractions of the prop.
const prop = (size, states, svg, anchor = [.5, .5]) => ({
  file: null, size, anchor, states: states.split(" "), svg
});
export const STORY_VN_PROPS = Object.freeze({
  form: prop(82, "paper check photo cat", '<path fill="#fff1c9" d="M17 5h54l12 13v76H17z"/><path fill="#ceaa73" d="M70 5v15h13"/><path d="M26 28h45M26 38h33M26 50h48M50 51v32M26 73h16M56 73h17"/><path stroke="#cf6140" d="m27 59 6 5 9-10m15 5 6 5 9-10"/>'),
  pen: prop(69, "cap hand line", '<path fill="#254466" d="m14 74 55-64 17 15-55 63-23 5z"/><path fill="#fff0bd" d="m8 93 6-19 17 14z"/><path stroke="#6df6ff" stroke-width="6" d="m61 20 16 14"/><path stroke="#fff" d="M26 67 52 37"/>'),
  tag: prop(58, "blank mark back sun moon", '<path d="M48 31Q20 0 49 4t1 27"/><rect x="17" y="20" width="66" height="74" rx="12" fill="#ffe0a2"/><path d="M26 35v50h48V35z" fill="#fff7d6"/><circle cx="50" cy="28" r="4" fill="#765230"/>'),
  wood: prop(79, "front back mud", '<path fill="#c6884b" d="m7 21 80-7 8 16-4 48-69 7-13-9z"/><path stroke="#764331" d="m15 31 60-6M24 72l55-5m-48-6 2-19 8 6m7 5 12-14 10 18"/><circle fill="#6b4532" cx="80" cy="58" r="6"/>'),
  bandage: prop(83, "knot split loose signature", '<path fill="#f5e5cd" d="M5 32q33 12 88-8v43q-38 16-88 5z"/><path stroke="#b28566" d="m17 44 54-4M19 62l57-5M31 36l-7 36M68 33l-6 40"/><path fill="#fff9dc" d="M46 45 27 16l24 6 5 20 25-23-7 27-16 8 18 25-15 10-13-31-18 14-8-14z"/>'),
  sweet: prop(59, "star corner wrapper", '<path fill="#9adbdc" d="M24 42 8 17 4 56l20 5 54 1 17 20-1-36-17-5z"/><path fill="#ffb639" stroke="#a44827" d="m50 11 11 24 28 4-20 19 5 27-24-13-26 13 6-27L10 39l28-4z"/><path stroke="#fffcd4" d="m40 44 8-9"/>'),
  lunch: prop(98, "closed rice shield", '<path fill="#ad5433" d="M5 33 89 23l6 47-84 12z"/><path fill="#ffda89" d="M5 25 86 14l8 43-83 13z"/><path fill="#fff9e4" d="M14 32 79 23l6 27-66 11z"/><path stroke="#cb9355" d="m45 28 3 13-14 17m14-17 16 12"/><path fill="#69953c" d="m57 29 10-4 11 3 1 12-16-1z"/><path d="m27 20 4-10 29-4 6 10"/>'),
  egg: prop(40, "whole rivalSleeve", '<path fill="#aa5325" d="M84 61C77 104 10 96 16 53 21 24 39 6 56 10s32 27 28 51"/><path fill="#fbc975" stroke="none" d="M27 53Q23 43 39 28t8 10L35 54z"/>'),
  ticket: prop(72, "stub gold stack", '<path fill="#ffdb85" d="M6 24h89v20q-11 6 0 13v18H6V57q11-6 0-13z"/><path stroke-dasharray="4 6" d="M66 25v48"/><path d="M19 40h34m-34 9h22m-22 9h31m27-24v29m7-29v29"/>'),
  phone: prop(61, "call playback screen", '<rect x="24" y="4" width="52" height="85" rx="11" fill="#23344f"/><rect x="31" y="14" width="38" height="61" rx="4" fill="#96edf3"/><path stroke="#367b9d" d="M37 44h5l4-12 7 24 4-12h6"/><path stroke="#fce9a4" d="M47 81h6M70 87q18 13 18-7"/>'),
  receiver: prop(76, "hand cord hook", '<path stroke="#92c3d2" d="M67 78Q30 56 22 77t14 3-13 2-18 4"/><path fill="#2e536c" d="M14 28 33 9l18 18-11 16q8 13 21 18l15-12 17 18-18 22Q26 79 14 28"/><path stroke="#cee6db" d="m25 28 10-10m39 58 10-10"/>'),
  lamp: prop(43, "dark light", '<path fill="#655049" d="M21 30 50 8l29 22-8 51H29z"/><path fill="#ffbc47" stroke="#ffed9d" d="M31 36h38l-5 37H36z"/><path fill="#fffbd3" stroke="none" d="M52 40q-26 30 0 28 17-1 0-28"/><path d="M22 84h56"/>'),
  stool: prop(68, "tilt level step", '<path fill="#aa5836" d="M23 40h54l8 50H72l-6-38H34l-9 32H13z"/><path stroke="#ce8955" stroke-width="8" d="M30 65h40"/><path fill="#f1b776" d="M8 26 26 13h54l12 13v17H8z"/><path d="M10 27h80"/>'),
  mote: prop(32, "light shoulder", '<path fill="#ffcb67" stroke="#fffad1" d="M16 65Q13 37 53 11q33 28 31 55-3 22-33 22T16 65"/><circle fill="#fffde1" stroke="none" cx="49" cy="57" r="19"/>'),
  apple: prop(58, "sticker hand", '<path fill="#e5464d" d="M50 28C3-4-8 90 37 90l12-3C84 110 120 4 50 28"/><path fill="#78ad44" d="M50 28Q39 4 72 6q-3 15-22 16L44 8"/><ellipse fill="#fff1c7" cx="66" cy="53" rx="13" ry="8"/>'),
  crown: prop(89, "wrist wing broken", '<path stroke="#8c4322" stroke-width="17" d="M33 28C-7 4 4 86 32 71l34-43c35-25 33 68 0 44"/><path stroke="#ffcf42" stroke-width="10" d="M33 28C-7 4 4 86 32 71l34-43c35-25 33 68 0 44"/><path fill="#81e6ee" d="m50 36 9 13-9 14-9-14z"/>'),
  mic: prop(67, "hand floor", '<path fill="#252e54" d="M52 31 71 48 23 93 10 82z"/><circle fill="#657697" cx="68" cy="31" r="23"/><path stroke="#d6eff9" d="m49 20 30 30m-20-38 29 27M55 32l15-15m-5 23 16-16"/><path stroke="#ffbc65" d="m43 46 12 11"/>'),
  rope: prop(86, "loop taut", '<path stroke="#673328" stroke-width="16" d="M7 80C47 74 88 2 45 13S20 74 93 65"/><path stroke="#e6a562" stroke-width="10" d="M7 80C47 74 88 2 45 13S20 74 93 65"/><path stroke="#fff0af" stroke-dasharray="3 7" d="M7 80C47 74 88 2 45 13S20 74 93 65"/>'),
  sock: prop(54, "wet toss", '<path fill="#7bbde7" d="M39 9h40l-5 60Q54 95 21 88T27 58l10-6z"/><path fill="#32507b" d="M36 9h46v16H36z"/><path d="M23 60q10 11 7 27M72 55Q51 53 59 77"/>'),
  ice: prop(58, "whole melt", '<path stroke="#bf8149" stroke-width="11" d="M50 45v48"/><path fill="#fc9676" d="M24 70V31a26 26 0 0 1 52 0v48q-8 11-11-9z"/><path stroke="#fff2bc" stroke-width="6" d="M36 51V24"/>')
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
    [id, { file: null, size: [1600, 900], anchor: [.5, .5], states: ["still"] }])
));
