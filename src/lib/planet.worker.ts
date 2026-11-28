// Repaints every planet's canvas off the main thread, so the page stays smooth.
// PixelPlanet.tsx starts this worker and sends it three kinds of message:
//   init     a planet's canvas and world map
//   active   whether that planet is on screen (only those are repainted)
//   dispose  the planet is gone
import { createPlanetPainter, type PlanetKind } from "./pixel-planets";

type Planet = { advance: (elapsedMs: number) => void; active: boolean };
const planets = new Map<number, Planet>();
let request = 0; // The scheduled animation frame; zero while nothing is on screen.
let lastFrameAt = 0;

function frame(now: number) {
  const elapsedMs = lastFrameAt ? Math.min(now - lastFrameAt, 50) : 0;
  lastFrameAt = now;
  for (const planet of planets.values()) if (planet.active) planet.advance(elapsedMs);
  request = requestAnimationFrame(frame);
}

// Run the loop only while at least one planet is on screen.
function startOrStop() {
  const anyActive = [...planets.values()].some((planet) => planet.active);
  if (anyActive && !request) {
    lastFrameAt = 0;
    request = requestAnimationFrame(frame);
  } else if (!anyActive) {
    cancelAnimationFrame(request);
    request = 0;
  }
}

self.onmessage = ({ data }) => {
  if (data.type === "init") {
    const context = (data.canvas as OffscreenCanvas).getContext("2d");
    if (!context) return;
    const advance = createPlanetPainter(context, data.kind as PlanetKind, data.map);
    advance(0);
    planets.set(data.id, { advance, active: data.active });
  } else if (data.type === "active") {
    const planet = planets.get(data.id);
    if (planet) planet.active = data.active;
  } else if (data.type === "dispose") {
    planets.delete(data.id);
  }
  startOrStop();
};

// Older browsers have workers but can't animate in them; the page then paints planets itself.
self.postMessage({ type: "ready", supported: typeof requestAnimationFrame === "function" });
