// Keeps every planet on the page turning, without slowing the page down.
//
// A "worker" is a second program the browser runs alongside the page.
// Painting the planets takes about a millisecond per frame. Done here, that
// work never gets in the way of scrolling or of the space animation.
//
// The page and the worker cannot see each other's variables. They talk only
// by sending messages. src/components/PixelPlanet/PixelPlanet.tsx starts this
// worker and sends it the messages listed just below.
import { createPlanetPainter, turnAndRepaint, type PlanetKind, type PlanetPainter } from "./pixel-planets";

// The messages the page sends.
export type MessageToWorker =
  // Here is a new planet: its picture to paint on, its surface map, and whether it should be turning.
  | { type: "add"; id: number; canvas: OffscreenCanvas; map: Uint8ClampedArray; kind: PlanetKind; turning: boolean }
  // Start or stop turning a planet (it stops when it is scrolled off screen).
  | { type: "setTurning"; id: number; turning: boolean }
  // The planet has left the page: forget it.
  | { type: "remove"; id: number };

// The one message the worker sends back, as soon as it starts.
// Some old browsers can run a worker but cannot animate inside one.
export type MessageFromWorker = { type: "ready"; canAnimate: boolean };

// If the browser stalls, pretend no more than this long has passed, so the planets do not lurch.
const LONGEST_FRAME_SECONDS = 0.05;

type Planet = { painter: PlanetPainter; turning: boolean };
// Every planet this worker looks after, by the id the page gave it.
const planets = new Map<number, Planet>();
// The number the browser gave us for the next frame it will call. Zero when no frame is booked.
let bookedFrame = 0;
// When the previous frame ran, in milliseconds. Zero when the loop has just (re)started.
let lastFrameAt = 0;

// Runs once per screen refresh while any planet is turning.
function frame(now: number) {
  let secondsPassed = 0;
  if (lastFrameAt !== 0) {
    secondsPassed = Math.min((now - lastFrameAt) / 1000, LONGEST_FRAME_SECONDS);
  }
  lastFrameAt = now;
  for (const planet of planets.values()) {
    if (planet.turning) {
      turnAndRepaint(planet.painter, secondsPassed);
    }
  }
  bookedFrame = requestAnimationFrame(frame);
}

// Runs the loop while at least one planet is turning, and stops it when none is.
function startOrStopLoop() {
  let anyTurning = false;
  for (const planet of planets.values()) {
    if (planet.turning) {
      anyTurning = true;
    }
  }
  if (anyTurning && bookedFrame === 0) {
    lastFrameAt = 0;
    bookedFrame = requestAnimationFrame(frame);
  }
  if (!anyTurning) {
    cancelAnimationFrame(bookedFrame);
    bookedFrame = 0;
  }
}

// Adds a planet and paints it once straight away, so that it shows even if it never turns.
function addPlanet(id: number, canvas: OffscreenCanvas, map: Uint8ClampedArray, kind: PlanetKind, turning: boolean) {
  const context = canvas.getContext("2d");
  if (!context) {
    return;
  }
  const painter = createPlanetPainter(context, kind, map);
  turnAndRepaint(painter, 0);
  planets.set(id, { painter, turning });
}

// The browser calls this each time the page sends a message.
self.onmessage = (event: MessageEvent<MessageToWorker>) => {
  const message = event.data;
  if (message.type === "add") {
    addPlanet(message.id, message.canvas, message.map, message.kind, message.turning);
  }
  if (message.type === "setTurning") {
    const planet = planets.get(message.id);
    if (planet) {
      planet.turning = message.turning;
    }
  }
  if (message.type === "remove") {
    planets.delete(message.id);
  }
  startOrStopLoop();
};

const ready: MessageFromWorker = { type: "ready", canAnimate: typeof requestAnimationFrame === "function" };
self.postMessage(ready);
