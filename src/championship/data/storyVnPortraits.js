// Approved runtime URLs only. An empty mood table makes no network requests.
// Trainer busts fall back to their partner. The two exclusive characters never do.
export const STORY_VN_PORTRAITS = Object.freeze({
  rin: {}, subaru: {}, hush: {}, victor: {}, eileen: {}, shizu: {}, oran: {}, bard: {}, charlotte: {},
  bear: {}, man: {}, lord: {}
});

export function storyVnPortrait(art, mood, guideForm, table = STORY_VN_PORTRAITS) {
  const name = art === "saku" ? (guideForm === "catgirl" ? "man" : "bear") : art;
  const row = table[name];
  const src = (name !== "lord" && row?.[mood]) || row?.talk || row?.calm;
  return src || name === "lord" || art === "saku" ? { name, src: src || null } : null;
}
