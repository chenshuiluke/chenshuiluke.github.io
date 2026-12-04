"use client";

import { useEffect, useRef, useState } from "react";
import { emitObservatorySfx, scheduleIdle } from "@/lib/cosmos-theme";
import { createCanvas } from "@/lib/pixel-art";
import {
  MAP_HEIGHT, MAP_WIDTH, paintRings, PLANET_SIZE, planetMaps, RING_HEIGHT, RING_WIDTH,
  type PlanetKind,
} from "@/lib/pixel-planets";
import type { MessageFromWorker, MessageToWorker } from "@/lib/planet.worker";
import styles from "./PixelPlanet.module.css";

/*
 * One slowly turning pixel-art planet.
 *
 * This file only sets the planet up. The painting is done by a "worker", a
 * second program the browser runs alongside the page so that painting never
 * slows the page down. Three steps:
 *
 *   1. Download the planet's surface map (a flat picture, like a world map).
 *   2. Start the worker, if it is not already running. One worker paints every planet.
 *   3. Hand the worker this planet's picture and its map. From then on the
 *      worker repaints the picture; this file only tells it when to start and stop.
 *
 * Nothing is downloaded until the planet first scrolls into view. Until it is
 * ready, the CSS shows a plain shaded ball. Browsers too old to animate
 * inside a worker keep that ball.
 *
 * The drawing itself is in src/lib/pixel-planets.ts, and the worker is
 * src/lib/planet.worker.ts.
 */

// Downloads one surface map and reads out its pixels.
async function downloadMap(kind: PlanetKind) {
  const picture = new Image();
  picture.src = planetMaps[kind];
  // Waits until the picture has arrived and is ready to draw. Fails if it cannot be downloaded.
  await picture.decode();
  // The only way to read a picture's pixels is to draw it on a canvas and read that.
  const { context } = createCanvas(MAP_WIDTH, MAP_HEIGHT);
  context.drawImage(picture, 0, 0);
  return context.getImageData(0, 0, MAP_WIDTH, MAP_HEIGHT).data;
}

// Each map is downloaded once, however many planets use it. A second planet
// of the same kind waits for the first one's download instead of starting another.
const mapDownloads = new Map<PlanetKind, Promise<Uint8ClampedArray>>();
function loadMap(kind: PlanetKind) {
  let download = mapDownloads.get(kind);
  if (!download) {
    download = downloadMap(kind);
    mapDownloads.set(kind, download);
    // If it failed, forget it, so the next planet of this kind tries again.
    download.catch(() => mapDownloads.delete(kind));
  }
  return download;
}

// Starts the worker and waits for it to say whether it can animate.
// Gives back the worker, or null if this browser cannot use one.
function startWorker() {
  return new Promise<Worker | null>((finish) => {
    try {
      const worker = new Worker(new URL("../../lib/planet.worker.ts", import.meta.url));
      worker.onmessage = (event: MessageEvent<MessageFromWorker>) => {
        if (event.data.canAnimate) {
          finish(worker);
        } else {
          worker.terminate();
          finish(null);
        }
      };
      worker.onerror = () => {
        worker.terminate();
        finish(null);
      };
    } catch {
      finish(null);
    }
  });
}

// One worker for the whole page, started when the first planet needs it.
let workerStarting: Promise<Worker | null> | null = null;
function planetWorker() {
  if (!workerStarting) {
    workerStarting = startWorker();
  }
  return workerStarting;
}

// Sends the worker a message. `handedOver` lists things given to the worker
// outright (a picture can only belong to the page or to the worker, not both).
function tellWorker(worker: Worker, message: MessageToWorker, handedOver: Transferable[] = []) {
  worker.postMessage(message, handedOver);
}

// Each planet on the page gets a number, so the worker can tell them apart.
let lastPlanetId = 0;

function paintPlanetRings(backCanvas: HTMLCanvasElement | null, frontCanvas: HTMLCanvasElement | null) {
  const halves = [
    { canvas: backCanvas, half: "back" as const },
    { canvas: frontCanvas, half: "front" as const },
  ];
  for (const { canvas, half } of halves) {
    const context = canvas?.getContext("2d");
    if (!context) {
      continue;
    }
    const image = context.createImageData(RING_WIDTH, RING_HEIGHT);
    paintRings(image.data, half);
    context.putImageData(image, 0, 0);
  }
}

function attachPlanetWorker(picture: HTMLCanvasElement, kind: PlanetKind) {
  const id = ++lastPlanetId;
  const wantsLessMotion = matchMedia("(prefers-reduced-motion: reduce)");
  let onScreen = false;
  let loadStarted = false;
  let removed = false;
  let worker: Worker | null = null;
  let cancelDeferredLoad = () => {};

  function shouldTurn() {
    return onScreen && !wantsLessMotion.matches && !document.hidden;
  }

  function updateWorker() {
    if (worker) {
      tellWorker(worker, { type: "setTurning", id, turning: shouldTurn() });
    }
  }

  async function load(canvas: HTMLCanvasElement) {
    try {
      const [map, readyWorker] = await Promise.all([loadMap(kind), planetWorker()]);
      const tooOld = !readyWorker || typeof canvas.transferControlToOffscreen !== "function";
      if (removed || tooOld) {
        return;
      }
      const handedOver = canvas.transferControlToOffscreen();
      worker = readyWorker;
      tellWorker(worker, { type: "add", id, canvas: handedOver, map, kind, turning: shouldTurn() }, [handedOver]);
      canvas.dataset.ready = "true";
    } catch {
      loadStarted = false;
    }
  }

  // Pauses off-screen planets cleanly and pre-warms within 120px of the viewport.
  const watcher = new IntersectionObserver(
    ([entry]) => {
      onScreen = entry.isIntersecting;
      if (onScreen && !loadStarted) {
        loadStarted = true;
        cancelDeferredLoad = scheduleIdle(() => {
          if (!removed) {
            load(picture);
          }
        }, 180);
      }
      updateWorker();
    },
    { rootMargin: "120px" },
  );
  watcher.observe(picture);
  wantsLessMotion.addEventListener("change", updateWorker);
  document.addEventListener("visibilitychange", updateWorker);

  return () => {
    removed = true;
    cancelDeferredLoad();
    if (worker) {
      tellWorker(worker, { type: "remove", id });
    }
    watcher.disconnect();
    wantsLessMotion.removeEventListener("change", updateWorker);
    document.removeEventListener("visibilitychange", updateWorker);
  };
}

// `kind` picks the planet. `fixed` is for planets used as still pictures in
// the page, like the ones on blog posts. Without it, the planet is labelled
// with data-planet, and SpaceSimulation finds it by that label and moves it with gravity.
export function PixelPlanet({ kind, fixed = false }: { kind: PlanetKind; fixed?: boolean }) {
  const pictureRef = useRef<HTMLCanvasElement>(null);
  const ringsBackRef = useRef<HTMLCanvasElement>(null);
  const ringsFrontRef = useRef<HTMLCanvasElement>(null);
  const [pulseCount, setPulseCount] = useState(0);
  const hasRings = kind === "gold" && !fixed;

  function triggerPulse() {
    if (!fixed) {
      setPulseCount((count) => count + 1);
      emitObservatorySfx("planet");
    }
  }

  // Rings never change, so each half is painted once during an idle slice after first paint.
  useEffect(() => {
    if (!hasRings) {
      return;
    }
    return scheduleIdle(() => {
      paintPlanetRings(ringsBackRef.current, ringsFrontRef.current);
    }, 160);
  }, [hasRings]);

  // Sets the planet up once it is on the page, and tidies up when it leaves.
  useEffect(() => {
    const picture = pictureRef.current;
    if (!picture) {
      return;
    }
    return attachPlanetWorker(picture, kind);
  }, [kind]);

  return (
    <span
      className={`${styles.planet} ${fixed ? styles.fixed : styles.interactive}`}
      data-planet={fixed ? undefined : kind}
      data-planet-kind={kind}
      aria-hidden="true"
    >
      <span
        className={styles.globe}
        data-interactive={fixed ? undefined : "true"}
        onClick={fixed ? undefined : triggerPulse}
      >
        {/* SpaceSimulation finds this picture by its data-planet-picture label
            and copies it when it tears the planet apart. */}
        <canvas key={kind} ref={pictureRef} width={PLANET_SIZE} height={PLANET_SIZE} data-planet-picture />
      </span>
      {hasRings && (
        <>
          <canvas ref={ringsBackRef} className={`${styles.rings} ${styles.ringsBack}`} width={RING_WIDTH} height={RING_HEIGHT} />
          <canvas ref={ringsFrontRef} className={`${styles.rings} ${styles.ringsFront}`} width={RING_WIDTH} height={RING_HEIGHT} />
        </>
      )}
      {pulseCount > 0 && <span key={pulseCount} className={styles.orbitalPulse} />}
      <span className={styles.planetGlimmer} />
    </span>
  );
}
