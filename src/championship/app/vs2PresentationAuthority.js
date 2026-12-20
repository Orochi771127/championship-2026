// Shared presentation labels carry no view, art-loading or gameplay side effects.
import { isOriginalLoopbackLocation } from "../presentation/originalRuntimeLocation.js";

export const VS2_UI_AUTHORITY = "CHAMPIONSHIP_MODERN_UI_SYSTEM_P1R";
export const VS2_PRESENTATION_MODES = Object.freeze({
  PLAYER: "PLAYER_MODE",
  DEVELOPER: "DEVELOPER_EVIDENCE_MODE"
});

/**
 * Whether the page asks for the developer view (`?presentation=developer`), on this computer only. Its cage editor
 * carries keys that set the tamer rank, so a public or missing address never gets it (Owner 2026-12-20). Every
 * screen asks here; none reads the parameter itself.
 */
export function developerPresentation(location = globalThis.location) {
  if (!isOriginalLoopbackLocation(location)) return false;
  return new URLSearchParams(location.search ?? "").get("presentation") === "developer";
}
