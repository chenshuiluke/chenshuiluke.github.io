// Shared browser state and custom event helpers for the Observatory Chrome:
// cosmos theme switching, opt-in SFX toggling, and Command Deck actions.
//
// Uses CustomEvents on `window` so SpaceSimulation, HeroSky, Avatar, and Blog
// components can interact with the audio engine and command deck without
// importing across feature folders.

export type CosmosTheme = "observatory" | "aurora" | "supernova" | "eclipse";

export type SfxType =
  | "snap"
  | "shockwave"
  | "nova"
  | "constellation"
  | "planet"
  | "theme"
  | "click"
  | "overdrive";

export type CommandAction = "meteor-shower" | "overdrive" | "summon-ufo";

export const COSMOS_STORAGE_KEY = "cosmos-theme";
export const SFX_STORAGE_KEY = "observatory-sfx";
export const SFX_EVENT = "observatory:sfx";
export const SFX_TOGGLE_EVENT = "observatory:sfx-toggle";
export const COMMAND_EVENT = "observatory:command";
export const OPEN_DECK_EVENT = "observatory:open-deck";

export const COSMOS_ORDER: CosmosTheme[] = [
  "observatory",
  "aurora",
  "supernova",
  "eclipse",
];

export const COSMOS_META: Record<
  CosmosTheme,
  { label: string; title: string; summary: string; themeColor: string }
> = {
  observatory: {
    label: "Void",
    title: "Observatory Void",
    summary: "Midnight indigo, coral-amber & starlight gold",
    themeColor: "#070d19",
  },
  aurora: {
    label: "Aurora",
    title: "Borealis Aurora",
    summary: "Arctic abyss, emerald-mint & glacier cyan",
    themeColor: "#051117",
  },
  supernova: {
    label: "Solar",
    title: "Crimson Supernova",
    summary: "Volcanic plum, solar rose & molten amber",
    themeColor: "#130712",
  },
  eclipse: {
    label: "Eclipse",
    title: "Gilded Eclipse",
    summary: "Pitch obsidian, molten gold & royal indigo",
    themeColor: "#07060d",
  },
};

// Validates any raw string into one of the four supported cosmos themes.
export function parseCosmosTheme(raw: string | undefined | null): CosmosTheme {
  if (raw === "aurora" || raw === "supernova" || raw === "eclipse") {
    return raw;
  }
  return "observatory";
}

// Reads the current theme directly from <html data-cosmos="..."> in the browser.
export function readCosmosSnapshot(): CosmosTheme {
  if (typeof document === "undefined") {
    return "observatory";
  }
  return parseCosmosTheme(document.documentElement.dataset.cosmos);
}

// Server snapshot always matches the default attribute rendered in layout.tsx.
export function getServerCosmos(): CosmosTheme {
  return "observatory";
}

// Subscribes to data-cosmos attribute changes and cross-tab storage updates.
export function subscribeToCosmos(onChange: () => void) {
  if (typeof document === "undefined") {
    return () => {};
  }
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-cosmos"],
  });

  function handleStorage(event: StorageEvent) {
    if (event.key !== COSMOS_STORAGE_KEY) {
      return;
    }
    const synced = parseCosmosTheme(event.newValue);
    document.documentElement.dataset.cosmos = synced;
    onChange();
  }

  window.addEventListener("storage", handleStorage);
  return () => {
    observer.disconnect();
    window.removeEventListener("storage", handleStorage);
  };
}

// Applies a cosmos theme to <html>, persists it, and syncs the browser theme-color.
export function applyCosmosTheme(theme: CosmosTheme) {
  document.documentElement.dataset.cosmos = theme;
  try {
    localStorage.setItem(COSMOS_STORAGE_KEY, theme);
  } catch {
    // Ignore storage errors in restricted browsing modes.
  }
  const metaTag = document.querySelector<HTMLMetaElement>(
    'meta[name="theme-color"]',
  );
  if (metaTag) {
    metaTag.content = COSMOS_META[theme].themeColor;
  }
}

// Reads whether opt-in Observatory SFX are enabled (muted by default).
export function readSfxSnapshot(): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  try {
    return localStorage.getItem(SFX_STORAGE_KEY) === "on";
  } catch {
    return false;
  }
}

// Server snapshot keeps SFX muted to match the opt-in default.
export function getServerSfx(): boolean {
  return false;
}

// Subscribes to SFX preference toggles in this tab and across tabs.
export function subscribeToSfx(onChange: () => void) {
  if (typeof window === "undefined") {
    return () => {};
  }
  function handleStorage(event: StorageEvent) {
    if (event.key === SFX_STORAGE_KEY) {
      onChange();
    }
  }
  window.addEventListener(SFX_TOGGLE_EVENT, onChange);
  window.addEventListener("storage", handleStorage);
  return () => {
    window.removeEventListener(SFX_TOGGLE_EVENT, onChange);
    window.removeEventListener("storage", handleStorage);
  };
}

// Saves the opt-in SFX state and notifies listeners.
export function setSfxEnabled(enabled: boolean) {
  try {
    localStorage.setItem(SFX_STORAGE_KEY, enabled ? "on" : "off");
  } catch {
    // Ignore storage errors in restricted browsing modes.
  }
  window.dispatchEvent(new Event(SFX_TOGGLE_EVENT));
}

// Fires a procedural SFX event for the Observatory audio engine to play if unmuted.
export function dispatchSfx(type: SfxType) {
  if (typeof window === "undefined") {
    return;
  }
  window.dispatchEvent(new CustomEvent(SFX_EVENT, { detail: { type } }));
}

// Dispatches a live cosmic command for SpaceSimulation and Home components.
export function dispatchObservatoryCommand(action: CommandAction) {
  if (typeof window === "undefined") {
    return;
  }
  window.dispatchEvent(new CustomEvent(COMMAND_EVENT, { detail: { action } }));
}

// Signals the Observatory Command Deck modal to open.
export function openCommandDeck() {
  if (typeof window === "undefined") {
    return;
  }
  window.dispatchEvent(new Event(OPEN_DECK_EVENT));
}
