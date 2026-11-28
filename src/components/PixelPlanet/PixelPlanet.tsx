"use client";

import { useEffect, useRef } from "react";
import {
  createPlanetPainter, MAP_HEIGHT, MAP_WIDTH, paintRings, PLANET_SIZE, planetMaps, RING_HEIGHT, RING_WIDTH,
  type PlanetKind,
} from "@/lib/pixel-planets";
import styles from "./PixelPlanet.module.css";

/*
 * One slowly turning pixel-art planet. The turning is repainted by a shared
 * background worker (src/lib/planet.worker.ts) so it never slows the page.
 * Browsers that can't do that repaint the canvas here instead.
 *
 * Nothing loads or animates until the planet first scrolls into view.
 * SpaceSimulation finds the planet by its data-planet attribute and moves it.
 */

// Each world map is downloaded and decoded once, however many planets use it.
const maps = new Map<PlanetKind, Promise<Uint8ClampedArray>>();
function loadMap(kind: PlanetKind) {
  let loading = maps.get(kind);
  if (!loading) {
    loading = new Promise<Uint8ClampedArray>((resolve, reject) => {
      const image = new Image();
      image.decoding = "async";
      image.onload = () => {
        try {
          // Draw the image to a canvas to read its raw pixels.
          const canvas = document.createElement("canvas");
          canvas.width = MAP_WIDTH;
          canvas.height = MAP_HEIGHT;
          const context = canvas.getContext("2d", { willReadFrequently: true });
          if (!context) { reject(new Error("Planet map canvas unavailable")); return; }
          context.drawImage(image, 0, 0);
          resolve(context.getImageData(0, 0, MAP_WIDTH, MAP_HEIGHT).data);
        } catch (error) { reject(error); }
      };
      image.onerror = () => reject(new Error("Planet map failed to load"));
      image.src = planetMaps[kind];
    }).catch((error) => { maps.delete(kind); throw error; });
    maps.set(kind, loading);
  }
  return loading;
}

// One worker paints every planet. Resolves to null if this browser can't animate in a worker.
let sharedWorker: Promise<Worker | null> | undefined;
function planetWorker() {
  sharedWorker ??= new Promise<Worker | null>((resolve) => {
    try {
      const worker = new Worker(new URL("../../lib/planet.worker.ts", import.meta.url));
      worker.onmessage = ({ data }) => {
        if (data.type !== "ready") return;
        if (data.supported) resolve(worker);
        else { worker.terminate(); resolve(null); }
      };
      worker.onerror = () => { worker.terminate(); resolve(null); };
    } catch { resolve(null); }
  });
  return sharedWorker;
}
let nextPlanetId = 0;

// `fixed` planets stay where the page puts them; the rest are picked up by
// SpaceSimulation (through data-planet) and moved by gravity.
export function PixelPlanet({ kind, fixed = false }: { kind: PlanetKind; fixed?: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const ringsBackRef = useRef<HTMLCanvasElement>(null);
  const ringsFrontRef = useRef<HTMLCanvasElement>(null);
  const ringed = kind === "gold" && !fixed;

  // Rings never change, so each half is painted once.
  useEffect(() => {
    for (const [canvas, half] of [[ringsBackRef.current, "back"], [ringsFrontRef.current, "front"]] as const) {
      const context = canvas?.getContext("2d");
      if (!context) continue;
      const image = context.createImageData(RING_WIDTH, RING_HEIGHT);
      paintRings(image.data, half);
      context.putImageData(image, 0, 0);
    }
  }, [ringed]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const id = ++nextPlanetId;
    const planet = canvas.closest<HTMLElement>("[data-planet]");
    const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
    const canUseWorker = typeof Worker !== "undefined" && typeof canvas.transferControlToOffscreen === "function";
    let onScreen = false;
    let loadStarted = false;
    let disposed = false;
    // Exactly one of these is set once the map has loaded.
    let worker: Worker | null = null;
    let paintHere: ((elapsedMs: number) => void) | null = null;
    let request = 0;
    let lastFrameAt = 0;

    const shouldAnimate = () => !disposed && onScreen && !reducedMotion.matches && !document.hidden;

    // Only used when there is no worker.
    const frame = (now: number) => {
      const elapsedMs = lastFrameAt ? Math.min(now - lastFrameAt, 50) : 0;
      lastFrameAt = now;
      // SpaceSimulation hides a planet while it is torn apart or off screen.
      if (planet?.style.visibility !== "hidden") paintHere?.(elapsedMs);
      request = requestAnimationFrame(frame);
    };

    const startOrStop = () => {
      if (worker) {
        worker.postMessage({ type: "active", id, active: shouldAnimate() });
        return;
      }
      cancelAnimationFrame(request);
      lastFrameAt = 0;
      if (paintHere && shouldAnimate()) request = requestAnimationFrame(frame);
    };

    const load = async () => {
      try {
        const [map, readyWorker] = await Promise.all([loadMap(kind), canUseWorker ? planetWorker() : null]);
        if (disposed) return;
        if (readyWorker) {
          // Hand the canvas to the worker. From here on only the worker draws to it.
          const offscreen = canvas.transferControlToOffscreen();
          worker = readyWorker;
          worker.postMessage({ type: "init", id, canvas: offscreen, map, kind, active: shouldAnimate() }, [offscreen]);
        } else {
          const context = canvas.getContext("2d");
          if (!context) throw new Error("Planet canvas unavailable");
          paintHere = createPlanetPainter(context, kind, map);
          paintHere(0);
        }
        // The grey placeholder (see the CSS) shows until this is set.
        canvas.dataset.ready = "true";
        startOrStop();
      } catch {
        if (!disposed) { canvas.dataset.ready = "error"; loadStarted = false; }
      }
    };

    const observer = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      if (onScreen && !loadStarted) {
        loadStarted = true;
        load();
      }
      startOrStop();
    });
    observer.observe(canvas);
    reducedMotion.addEventListener("change", startOrStop);
    document.addEventListener("visibilitychange", startOrStop);
    return () => {
      disposed = true;
      worker?.postMessage({ type: "dispose", id });
      cancelAnimationFrame(request);
      observer.disconnect();
      reducedMotion.removeEventListener("change", startOrStop);
      document.removeEventListener("visibilitychange", startOrStop);
    };
  }, [kind]);

  return (
    <span
      className={`${kind === "moon" ? styles.moon : styles.planet} ${fixed ? styles.fixed : ""}`}
      data-planet={fixed ? undefined : kind}
      aria-hidden="true"
    >
      {/* The globe's canvas comes first: SpaceSimulation copies the first canvas when it tears a planet apart. */}
      <span className={styles.globe}>
        <canvas key={kind} ref={canvasRef} width={PLANET_SIZE} height={PLANET_SIZE} />
      </span>
      {ringed && (
        <>
          <canvas ref={ringsBackRef} className={`${styles.rings} ${styles.ringsBack}`} width={RING_WIDTH} height={RING_HEIGHT} />
          <canvas ref={ringsFrontRef} className={styles.rings} width={RING_WIDTH} height={RING_HEIGHT} />
        </>
      )}
      <span className={styles.planetGlimmer}>✦</span>
    </span>
  );
}
