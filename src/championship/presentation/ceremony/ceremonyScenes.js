// The compositions of each ceremony (2026-10-15). Builders only lay out nodes
// for ui/ceremony.css; the words arrive already translated from the caller,
// and every image is an existing registered asset handed in by the caller.
import { createActionPortrait, ACTION_PORTRAIT_SEQUENCES } from "../juicy/actionPortrait.js";
import { appendCeremonySparks, ceremonyNode } from "./ceremonyRunner.js";
import { starPips, starEmblemSrc } from "../starEmblemArt.js";
import { tamerEmblem, tamerLevelBadge } from "../tamerEmblemArt.js";

const sparkCount = (env, full) => (env.motion === "full" ? full : 0);

function plate(doc, { kicker, title, meta }) {
  const node = ceremonyNode(doc, "div", "cm-cer-plate");
  if (kicker) node.append(ceremonyNode(doc, "span", "cm-cer-kicker", kicker));
  node.append(ceremonyNode(doc, "p", "cm-cer-title", title));
  if (meta) node.append(ceremonyNode(doc, "span", "cm-cer-meta", meta));
  return node;
}

function rings(doc, parent, count = 3) {
  for (const suffix of ["a", "b", "c"].slice(0, count)) parent.append(ceremonyNode(doc, "span", `cm-cer-ring cm-cer-ring--${suffix}`));
}

/** 傳送門連線: a portal swells, a beam drops through it, the gate is named. */
export function buildGateEntry(stage, env, { kicker, gateName, meta, hint }) {
  const doc = stage.ownerDocument;
  const root = ceremonyNode(doc, "div", "cm-cer-gate");
  const portal = ceremonyNode(doc, "div", "cm-cer-gate__portal");
  portal.append(ceremonyNode(doc, "span", "cm-cer-gate__beam"));
  rings(doc, portal);
  portal.append(ceremonyNode(doc, "span", "cm-cer-gate__orbit"), ceremonyNode(doc, "span", "cm-cer-gate__core"));
  const card = plate(doc, { kicker, title: gateName, meta });
  card.append(ceremonyNode(doc, "span", "cm-cer-gate__track"));
  root.append(portal, card);
  stage.append(root);
  if (hint) stage.append(ceremonyNode(doc, "span", "cm-cer-hint", hint));
}

/** 捕獲成功: a ring and sparks where the catch is announced, a small plate. */
export function buildCapture(stage, env, { kicker, name, chip }) {
  const doc = stage.ownerDocument;
  const root = ceremonyNode(doc, "div", "cm-cer-capture");
  const burst = ceremonyNode(doc, "div", "cm-cer-capture__burst");
  rings(doc, burst, 2);
  appendCeremonySparks(doc, burst, sparkCount(env, 12));
  const card = plate(doc, { kicker, title: name });
  if (chip) card.append(ceremonyNode(doc, "span", "cm-cer-card-chip", chip));
  root.append(burst, card);
  stage.append(root);
}

/**
 * 馴獸師升階 (RANK_UP_CEREMONY_20261216): the tamer's badge lands on gold rays and a star burst, the plate names
 * the new rank, the ladder under it lights the rung just reached, and a chip counts what the rank opens.
 * `rank` is the rung reached, `from` the rung left, `rungs` the ladder's length; `level` (when known) is written
 * in the badge as the Journey writes it. The badge and the star are the tamer emblem set's own stickers; an image
 * that cannot load removes itself and the disc under it stays.
 */
export function buildRankUp(stage, env, { kicker, title, chip, hint, rank = 0, from = 0, rungs = 10, level = null }) {
  const doc = stage.ownerDocument;
  const root = ceremonyNode(doc, "div", "cm-cer-rank");
  const badgeStage = ceremonyNode(doc, "div", "cm-cer-rank__stage");
  badgeStage.append(ceremonyNode(doc, "span", "cm-cer-rays"));
  rings(doc, badgeStage, 2);
  appendCeremonySparks(doc, badgeStage, sparkCount(env, 16));
  const burst = doc.createElement("img");
  burst.className = "cm-cer-rank__burst";
  burst.alt = "";
  burst.decoding = "async";
  burst.draggable = false;
  burst.setAttribute("aria-hidden", "true");
  burst.addEventListener?.("error", () => burst.remove(), { once: true });
  burst.src = starEmblemSrc("burst");
  const badge = ceremonyNode(doc, "span", "cm-cer-rank__badge");
  const art = Number.isSafeInteger(level) && level > 0 ? tamerLevelBadge({ level, size: 112, doc }) : tamerEmblem("tamer-level-badge", { size: 112, doc });
  if (art) badge.append(art);
  badgeStage.append(burst, badge);
  const card = plate(doc, { kicker, title });
  const ladder = ceremonyNode(doc, "span", "cm-cer-rank__ladder");
  ladder.setAttribute("aria-hidden", "true");
  for (let rung = 0; rung < rungs; rung++) {
    const pip = ceremonyNode(doc, "i", "cm-cer-rank__rung");
    pip.dataset.on = String(rung <= rank);
    if (rung > from && rung <= rank) { pip.dataset.fresh = "true"; pip.style.setProperty("--i", String(rung - from - 1)); }
    ladder.append(pip);
  }
  card.append(ladder);
  if (chip) card.append(ceremonyNode(doc, "span", "cm-cer-card-chip", chip));
  root.append(badgeStage, card);
  stage.append(root);
  if (hint) stage.append(ceremonyNode(doc, "span", "cm-cer-hint", hint));
}

/** 徽章獲得: the medal spins in on gold rays; the plate names the title. */
export function buildMedal(stage, env, { kicker, title, meta, medal, hint }) {
  const doc = stage.ownerDocument;
  const root = ceremonyNode(doc, "div", "cm-cer-medal");
  const medalStage = ceremonyNode(doc, "div", "cm-cer-medal__stage");
  medalStage.append(ceremonyNode(doc, "span", "cm-cer-rays"));
  rings(doc, medalStage, 2);
  appendCeremonySparks(doc, medalStage, sparkCount(env, 16));
  if (medal?.src) {
    const image = doc.createElement("img");
    image.className = "cm-cer-medal__art";
    image.src = medal.src;
    image.alt = "";
    image.decoding = "async";
    image.addEventListener("error", () => image.replaceWith(ceremonyNode(doc, "span", "cm-cer-medal__fallback")), { once: true });
    medalStage.append(image);
  } else {
    medalStage.append(ceremonyNode(doc, "span", "cm-cer-medal__fallback"));
  }
  root.append(medalStage, plate(doc, { kicker, title, meta }));
  stage.append(root);
  if (hint) stage.append(ceremonyNode(doc, "span", "cm-cer-hint", hint));
}

/** 進化: the new form swells out of light; the plate says who became what. */
export function buildEvolve(stage, env, { kicker, title, meta, portrait = null, species = null, hint }) {
  const doc = stage.ownerDocument;
  const root = ceremonyNode(doc, "div", "cm-cer-evolve");
  const art = ceremonyNode(doc, "div", "cm-cer-evolve__stage");
  art.append(ceremonyNode(doc, "span", "cm-cer-rays"));
  rings(doc, art, 2);
  appendCeremonySparks(doc, art, sparkCount(env, 14));
  // The new form stands on the stage as itself, cheering (Owner 2026-11-12: illustrations stay in the Database).
  const body = species ? createActionPortrait({ doc, species, width: 168, height: 152, sequence: ACTION_PORTRAIT_SEQUENCES.cheer,
    reducedMotion: Boolean(env?.reducedMotion), className: "cm-cer-evolve__art cm-cer-evolve__body", lazy: false }) : null;
  if (body) art.append(body.element);
  else if (portrait?.src) {
    const image = doc.createElement("img");
    image.className = "cm-cer-evolve__art";
    image.src = portrait.src;
    image.alt = "";
    image.decoding = "async";
    // Whole-number scale keeps the pixel grid (the HUD bank's native rule).
    const scale = Math.max(1, Math.round((portrait.nativeScale ?? 1) * 2));
    image.style.width = `${portrait.width * scale}px`;
    image.style.height = `${portrait.height * scale}px`;
    image.addEventListener("error", () => image.remove(), { once: true });
    art.append(image);
  }
  root.append(art, plate(doc, { kicker, title, meta }));
  stage.append(root);
  if (hint) stage.append(ceremonyNode(doc, "span", "cm-cer-hint", hint));
}

/** 升星: the partner cheers on the rays while each star it gained is stamped into the row of five. */
export function buildStarUp(stage, env, { kicker, title, meta, species = null, star = 1, gained = 1, hint }) {
  const doc = stage.ownerDocument;
  const root = ceremonyNode(doc, "div", "cm-cer-evolve cm-cer-starup");
  const art = ceremonyNode(doc, "div", "cm-cer-evolve__stage");
  art.append(ceremonyNode(doc, "span", "cm-cer-rays"));
  rings(doc, art, 2);
  appendCeremonySparks(doc, art, sparkCount(env, 16));
  const body = species !== null && species !== undefined ? createActionPortrait({ doc, species, width: 168, height: 152, sequence: ACTION_PORTRAIT_SEQUENCES.cheer,
    reducedMotion: Boolean(env?.reducedMotion), className: "cm-cer-evolve__art cm-cer-evolve__body", lazy: false }) : null;
  if (body) art.append(body.element);
  const row = ceremonyNode(doc, "div", "cm-cer-starup__stars");
  row.append(starPips({ doc, star, gained, size: 34, burst: true }));
  root.append(art, row, plate(doc, { kicker, title, meta }));
  stage.append(root);
  if (hint) stage.append(ceremonyNode(doc, "span", "cm-cer-hint", hint));
}

/** 對戰開場: the two sides slide in and meet at the VS mark. */
export function buildVersus(stage, env, { playerLabel, playerNames, opponentLabel, opponentNames, mark = "VS" }) {
  const doc = stage.ownerDocument;
  const root = ceremonyNode(doc, "div", "cm-cer-versus");
  const side = (team, label, names) => {
    const node = ceremonyNode(doc, "div", `cm-cer-versus__side cm-cer-versus__side--${team}`);
    node.append(ceremonyNode(doc, "span", "cm-cer-versus__team", label));
    for (const name of names.slice(0, 3)) node.append(ceremonyNode(doc, "span", "cm-cer-versus__name", name));
    return node;
  };
  root.append(side("player", playerLabel, playerNames), ceremonyNode(doc, "span", "cm-cer-versus__mark", mark), side("opponent", opponentLabel, opponentNames));
  stage.append(root);
}
