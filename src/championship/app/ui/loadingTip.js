// One tip under a loading bar, a new one every few seconds (Owner 2026-12-24: tips instead of file sizes and
// "download complete"). Presentation only: it knows nothing about the load it sits under.

import { loadingTipText } from "../../text/loadingTipText.js";

export const LOADING_TIPS = Object.freeze({
  ranch: Object.freeze(["facility", "away", "food", "night", "clean", "mood"]),
  hunt: Object.freeze(["rope", "weather", "rare", "bait", "wire", "sleep"]),
  battle: Object.freeze(["mood", "facility", "clean", "away"])
});
export const LOADING_TIP_MS = 4500;

export function mountLoadingTip(host, place, { doc = host?.ownerDocument ?? globalThis.document, random = Math.random, timers = globalThis } = {}) {
  const keys = LOADING_TIPS[place];
  if (!host || !keys) return Object.freeze({ dispose() {} });
  const node = doc.createElement("p");
  node.className = "cm-load-tip";
  // The panel around it is a live region; a tip is not news about the load.
  node.setAttribute("aria-live", "off");
  let at = Math.floor(random() * keys.length) % keys.length;
  const paint = () => { node.textContent = loadingTipText(keys[at]); };
  paint();
  host.append(node);
  const timer = timers.setInterval(() => {
    at = (at + 1) % keys.length;
    paint();
    if (doc.documentElement?.dataset?.motion === "reduced" || globalThis.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) return;
    node.animate?.([{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }], { duration: 260, easing: "cubic-bezier(0.23, 1, 0.32, 1)" });
  }, LOADING_TIP_MS);
  timer?.unref?.();
  return Object.freeze({ dispose() { timers.clearInterval(timer); node.remove?.(); } });
}
