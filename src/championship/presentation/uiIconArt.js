export const uiIconSrc = key => `assets/production/ui/ui-icons-r1/${key}.webp`;

// Keep the text node and accessible name intact even if an asset is missing.
export function withUiIcon(node, key, doc = node.ownerDocument, size = 24) {
  if (!key || !doc || !node.prepend) return node;
  const image = doc.createElement("img");
  image.className = "cm-ui-icon";
  image.alt = "";
  image.setAttribute("aria-hidden", "true");
  image.width = image.height = size;
  image.addEventListener("error", () => image.remove(), { once: true });
  image.src = uiIconSrc(key);
  node.prepend(image);
  return node;
}
