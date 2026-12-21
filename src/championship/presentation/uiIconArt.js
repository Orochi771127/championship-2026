export const uiIconSrc = (key, revision = "r1") => `assets/production/ui/ui-icons-${revision}/${key}.webp`;

// Keep the text node and accessible name intact even if an asset is missing.
export function withUiIcon(node, key, doc = node.ownerDocument, size = 24, revision = "r1") {
  if (!key || !doc || !node.prepend) return node;
  const image = doc.createElement("img");
  image.className = "cm-ui-icon";
  image.alt = "";
  image.setAttribute("aria-hidden", "true");
  image.width = image.height = size;
  image.addEventListener("error", () => image.remove(), { once: true });
  image.src = uiIconSrc(key, revision);
  node.prepend(image);
  return node;
}

// The second set has its own lock. Keep first-round callers on their original art.
export function withGameIcon(node, key, size = 20, doc = node.ownerDocument) {
  return withUiIcon(node, key, doc, size, "r2");
}
