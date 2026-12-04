export type ObservatorySfxType = "click" | "planet" | "theme";

// Dispatches an opt-in sound event to SiteChrome's procedural Web Audio engine.
// Plays only if the visitor has toggled SFX on in the navigation dock.
export function emitBlogSfx(type: ObservatorySfxType = "click"): void {
  if (typeof window === "undefined") {
    return;
  }
  window.dispatchEvent(new CustomEvent("observatory:sfx", { detail: { type } }));
}
