import { EMAIL, GITHUB_URL } from "@/lib/site";
import {
  applyCosmosTheme,
  COSMOS_META,
  COSMOS_ORDER,
  dispatchObservatoryCommand,
  dispatchSfx,
  setSfxEnabled,
  type CosmosTheme,
} from "./observatory-bus";

// Command definitions and filtering for the ⌘K Observatory Command Deck.

export type DeckItem = {
  id: string;
  group: "Cosmic Actions" | "Cosmos Themes" | "Navigation & Audio";
  label: string;
  hint: string;
  keywords: string;
  active?: boolean;
  run: () => void;
};

// Builds the live cosmic sky and space-simulation action items.
function buildCosmicItems(closeDeck: () => void): DeckItem[] {
  return [
    {
      id: "cmd-meteor",
      group: "Cosmic Actions",
      label: "Launch Meteor Shower",
      hint: "SKY FX",
      keywords: "meteor shower shooting stars sky rain",
      run: () => {
        dispatchObservatoryCommand("meteor-shower");
        dispatchSfx("constellation");
        closeDeck();
      },
    },
    {
      id: "cmd-overdrive",
      group: "Cosmic Actions",
      label: "Engage Plus Ultra Overdrive",
      hint: "HYPER",
      keywords: "plus ultra overdrive warp speed hyper boost",
      run: () => {
        dispatchObservatoryCommand("overdrive");
        dispatchSfx("overdrive");
        closeDeck();
      },
    },
    {
      id: "cmd-ufo",
      group: "Cosmic Actions",
      label: "Summon UFO Patrol",
      hint: "SPAWN",
      keywords: "ufo alien ship patrol saucer summon",
      run: () => {
        dispatchObservatoryCommand("summon-ufo");
        dispatchSfx("planet");
        closeDeck();
      },
    },
  ];
}

// Builds the four cosmos theme switcher items.
function buildThemeItems(cosmos: CosmosTheme, closeDeck: () => void): DeckItem[] {
  return COSMOS_ORDER.map((theme) => ({
    id: `theme-${theme}`,
    group: "Cosmos Themes",
    label: `Theme: ${COSMOS_META[theme].title}`,
    hint: cosmos === theme ? "ACTIVE" : COSMOS_META[theme].label.toUpperCase(),
    keywords: `theme color palette ${theme} ${COSMOS_META[theme].label} ${COSMOS_META[theme].summary}`,
    active: cosmos === theme,
    run: () => {
      applyCosmosTheme(theme);
      dispatchSfx("theme");
      closeDeck();
    },
  }));
}

// Builds route and external link navigation items.
function buildRouteItems(
  navigate: (href: string) => void,
  closeDeck: () => void,
): DeckItem[] {
  return [
    {
      id: "nav-home",
      group: "Navigation & Audio",
      label: "Jump to Home",
      hint: "/",
      keywords: "home landing index start",
      run: () => {
        dispatchSfx("click");
        closeDeck();
        navigate("/");
      },
    },
    {
      id: "nav-blog",
      group: "Navigation & Audio",
      label: "Jump to Blog",
      hint: "/BLOG",
      keywords: "blog posts essays articles writing",
      run: () => {
        dispatchSfx("click");
        closeDeck();
        navigate("/blog");
      },
    },
    {
      id: "nav-github",
      group: "Navigation & Audio",
      label: "Open GitHub",
      hint: "EXT ↗",
      keywords: "github code repos open source",
      run: () => {
        dispatchSfx("click");
        closeDeck();
        window.open(GITHUB_URL, "_blank", "noopener,noreferrer");
      },
    },
    {
      id: "nav-contact",
      group: "Navigation & Audio",
      label: "Contact Luke",
      hint: "MAIL",
      keywords: "contact email mailto reach out",
      run: () => {
        dispatchSfx("click");
        closeDeck();
        window.location.href = `mailto:${EMAIL}`;
      },
    },
  ];
}

// Builds the opt-in procedural SFX toggle item.
function buildAudioItem(sfxEnabled: boolean, closeDeck: () => void): DeckItem {
  return {
    id: "audio-toggle",
    group: "Navigation & Audio",
    label: sfxEnabled ? "Mute Observatory SFX" : "Enable Observatory SFX",
    hint: sfxEnabled ? "SFX ON" : "SFX OFF",
    keywords: "sound audio sfx mute unmute synth music",
    active: sfxEnabled,
    run: () => {
      const nextState = !sfxEnabled;
      setSfxEnabled(nextState);
      if (nextState) {
        dispatchSfx("theme");
      }
      closeDeck();
    },
  };
}

// Returns the full ordered list of Observatory Command Deck entries.
export function buildDeckItems(
  cosmos: CosmosTheme,
  sfxEnabled: boolean,
  navigate: (href: string) => void,
  closeDeck: () => void,
): DeckItem[] {
  return [
    ...buildCosmicItems(closeDeck),
    ...buildThemeItems(cosmos, closeDeck),
    ...buildRouteItems(navigate, closeDeck),
    buildAudioItem(sfxEnabled, closeDeck),
  ];
}

// Filters command items by case-insensitive substring matching.
export function filterDeckItems(items: DeckItem[], rawQuery: string): DeckItem[] {
  const cleaned = rawQuery.trim().toLowerCase();
  if (cleaned.length === 0) {
    return items;
  }
  return items.filter((item) => {
    const haystack = `${item.label} ${item.group} ${item.keywords}`.toLowerCase();
    return haystack.includes(cleaned);
  });
}
