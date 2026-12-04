// Shared cosmic theme helper + lightweight custom-event buses for Plus Ultra.
//
// Nav writes the active theme onto <html data-cosmos="..."> as one of:
//   "observatory"  (default midnight indigo / coral-amber / cyan)
//   "aurora"       (polar emerald / cyan / teal-violet)
//   "supernova"    (crimson-rose / solar-amber / deep violet)
//   "eclipse"      (pitch-obsidian / molten gilded gold / ivory / royal indigo)

export type CosmosTheme = "observatory" | "aurora" | "supernova" | "eclipse";

export type ObservatorySfx =
  | "snap"
  | "shockwave"
  | "nova"
  | "constellation"
  | "planet"
  | "theme"
  | "click"
  | "overdrive";

export type ObservatoryCommand = "meteor-shower" | "overdrive" | "summon-ufo";

export function readCosmosTheme(): CosmosTheme {
  if (typeof document === "undefined") {
    return "observatory";
  }
  const value = document.documentElement.dataset.cosmos;
  if (value === "aurora" || value === "supernova" || value === "eclipse") {
    return value;
  }
  return "observatory";
}

// Watches <html data-cosmos="..."> and calls `onChange` whenever the theme switches.
export function observeCosmosTheme(onChange: (theme: CosmosTheme) => void) {
  let current = readCosmosTheme();
  const observer = new MutationObserver(() => {
    const next = readCosmosTheme();
    if (next !== current) {
      current = next;
      onChange(next);
    }
  });
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-cosmos"],
  });
  return () => {
    observer.disconnect();
  };
}

// Dispatches an opt-in Observatory SFX event (muted unless user enables SFX in Nav).
export function emitObservatorySfx(type: ObservatorySfx) {
  if (typeof window === "undefined") {
    return;
  }
  window.dispatchEvent(new CustomEvent("observatory:sfx", { detail: { type } }));
}

// Listens for Observatory Command Deck / Plus Ultra actions dispatched on window.
export function observeObservatoryCommand(onCommand: (action: ObservatoryCommand) => void) {
  const handleEvent = (event: Event) => {
    const custom = event as CustomEvent<{ action?: string }>;
    const action = custom.detail?.action;
    if (action === "meteor-shower" || action === "overdrive" || action === "summon-ufo") {
      onCommand(action);
    }
  };
  window.addEventListener("observatory:command", handleEvent);
  return () => {
    window.removeEventListener("observatory:command", handleEvent);
  };
}

// Schedules non-critical work after first paint with requestIdleCallback + setTimeout fallback.
export function scheduleIdle(task: () => void, timeoutMs = 150) {
  if (typeof window === "undefined") {
    return () => {};
  }
  if (typeof window.requestIdleCallback === "function") {
    const idleId = window.requestIdleCallback(task, { timeout: timeoutMs });
    return () => {
      window.cancelIdleCallback(idleId);
    };
  }
  const timerId = window.setTimeout(task, Math.min(timeoutMs, 120));
  return () => {
    window.clearTimeout(timerId);
  };
}
