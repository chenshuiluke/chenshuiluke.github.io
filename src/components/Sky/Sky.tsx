"use client";

import { useEffect, useRef } from "react";
import { bendAroundHole, holeOnScreen } from "@/lib/black-hole";
import { constellationStars, SKY_VIEW } from "@/lib/constellations";
import { createPixelSky, mulberry32 } from "@/lib/pixel-sky";
import styles from "./Sky.module.css";

/*
 * The sky behind every page, drawn on one full-screen canvas. Back to front:
 *
 *   1. nebula clouds (src/lib/pixel-sky.ts)
 *   2. three layers of small stars that scroll at different speeds, for depth
 *   3. larger twinkling stars and sparkles pinned to the page
 *   4. on the home page, a star at every point of the constellations
 *
 * Everything near the black hole is drawn the way its gravity would bend the
 * light: pushed outward, smeared around it, with a faint second image on the far side.
 *
 * Star positions come from seeded random numbers, so the sky is the same on every visit.
 */

const STAR_FIELD_HEIGHT = 12000;

// Small stars. `lag` is how much of the page's scrolling a layer ignores:
// the higher it is, the further away the layer looks.
const STAR_LAYERS = [
  { count: 80, lag: 0.5, minSize: 1, maxSize: 2, opacity: 0.55, seed: 1 },
  { count: 50, lag: 0.35, minSize: 1.5, maxSize: 3, opacity: 0.75, seed: 2 },
  { count: 25, lag: 0.2, minSize: 2, maxSize: 4, opacity: 0.95, seed: 3 },
].map((layer) => {
  const random = mulberry32(layer.seed);
  const stars = Array.from({ length: layer.count }, () => ({
    x: random(), // Fraction of the screen width.
    y: random() * STAR_FIELD_HEIGHT, // Pixels down the star field.
    size: layer.minSize + random() * (layer.maxSize - layer.minSize),
    twinkleSeconds: 2 + random() * 3,
    delay: random() * 4,
  }));
  return { ...layer, stars };
});

// Stars pinned to the page: x and y are fractions of the page's width and height.
const dotRandom = mulberry32(13);
const DOTS = Array.from({ length: 140 }, () => ({
  x: (dotRandom() * 99 + 0.5) / 100,
  y: (dotRandom() * 99 + 0.5) / 100,
  size: 2 + Math.floor(dotRandom() * 2) * 2,
  twinkleSeconds: 2.5 + dotRandom() * 4.5,
  delay: dotRandom() * 4,
}));
const sparkleRandom = mulberry32(7);
const SPARKLES = Array.from({ length: 40 }, () => {
  const x = (sparkleRandom() * 96 + 2) / 100, y = (sparkleRandom() * 98 + 1) / 100;
  const twinkleSeconds = 2.4 + sparkleRandom() * 3, delay = sparkleRandom() * 4;
  const big = sparkleRandom() < 0.45;
  sparkleRandom(); // Keeps later stars where they have always been.
  return { x, y, twinkleSeconds, delay, big };
});
const BRIGHT_STARS = [
  { x: 0.18, y: 0.24, color: "#ffd6a0", twinkleSeconds: 3.4, delay: 0 },
  { x: 0.78, y: 0.42, color: "#aaddff", twinkleSeconds: 4.2, delay: 1 },
  { x: 0.32, y: 0.72, color: "#ffffff", twinkleSeconds: 5, delay: 2 },
  { x: 0.62, y: 0.18, color: "#ff9aa9", twinkleSeconds: 3.8, delay: 0.6 },
  { x: 0.06, y: 0.58, color: "#c0e0ff", twinkleSeconds: 4.6, delay: 1.4 },
];

// Fades in and out between 0 and 1, taking `seconds` each way.
const twinkle = (now: number, seconds: number, delay: number) =>
  (1 - Math.cos(Math.max(0, now - delay) / seconds * Math.PI)) / 2;

// A plus-shaped pixel sparkle centred on (x, y).
function drawPlus(context: CanvasRenderingContext2D, x: number, y: number, thickness: number, length: number) {
  context.fillRect(x - thickness / 2, y - length / 2, thickness, length);
  context.fillRect(x - length / 2, y - thickness / 2, length, thickness);
}

export function Sky() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    const scene = canvas.closest<HTMLElement>("[data-space-scene]");
    const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
    const starColor = getComputedStyle(canvas).getPropertyValue("--star").trim() || "#fff";
    const nebula = createPixelSky();
    let request = 0;
    let cameraY = scrollY;
    let pageHeight = 0;
    let heroHeight = 0; // Zero on pages without the home page's hero.
    // When and where the sky was last drawn, to tell when it needs drawing again.
    let drawnAt = -Infinity, drawnCameraY = NaN, drawnHoleX = 0, drawnHoleY = 0;

    const draw = (milliseconds: number) => {
      const still = reducedMotion.matches;
      const now = still ? 1000 : milliseconds / 1000;
      const { width, height } = canvas;
      drawnAt = milliseconds;
      drawnCameraY = cameraY;
      drawnHoleX = holeOnScreen.x;
      drawnHoleY = holeOnScreen.y;
      context.clearRect(0, 0, width, height);
      nebula.draw(context, width, height, cameraY, now, still);

      context.fillStyle = starColor;
      for (const layer of STAR_LAYERS) {
        const scrolled = cameraY - (still ? 0 : Math.min(cameraY, STAR_FIELD_HEIGHT) * layer.lag);
        for (const star of layer.stars) {
          const flatY = star.y - scrolled;
          if (flatY < -80 || flatY > height + 80) continue;
          const bent = bendAroundHole(star.x * width, flatY);
          const x = Math.round(bent.x), y = Math.round(bent.y);
          const phase = twinkle(now, star.twinkleSeconds, star.delay);
          const size = Math.max(1, Math.round(star.size * (0.8 + phase * 0.25)));
          context.globalAlpha = layer.opacity * (0.25 + phase * 0.7);
          context.fillRect(x, y, size, size);
          // A star close to the hole smears into a short arc around it...
          for (let step = 1; step <= Math.min(4, Math.floor((bent.stretch - 1) * 5)); step++) {
            context.fillRect(Math.round(x + bent.aroundX * step * size), Math.round(y + bent.aroundY * step * size), size, size);
            context.fillRect(Math.round(x - bent.aroundX * step * size), Math.round(y - bent.aroundY * step * size), size, size);
          }
          // ...and shows up again, faintly, on the opposite side.
          if (bent.mirror > 0) {
            context.globalAlpha *= bent.mirror;
            context.fillRect(Math.round(bent.mirrorX), Math.round(bent.mirrorY), size, size);
          }
        }
      }

      for (const dot of DOTS) {
        const flatY = dot.y * pageHeight - cameraY;
        if (flatY < -80 || flatY > height + 80) continue;
        const bent = bendAroundHole(dot.x * width, flatY);
        const phase = twinkle(now, dot.twinkleSeconds / 2, dot.delay);
        context.globalAlpha = phase;
        const size = phase > 0.5 ? dot.size : dot.size / 2;
        context.fillRect(Math.round(bent.x) - size / 2, Math.round(bent.y) - size / 2, size, size);
      }

      // Sparkles twinkle in three hand-drawn steps: a dot, a small plus, a full plus.
      for (const sparkle of SPARKLES) {
        const flatY = sparkle.y * pageHeight - cameraY;
        if (flatY < -80 || flatY > height + 80) continue;
        const bent = bendAroundHole(sparkle.x * width, flatY);
        const x = Math.round(bent.x), y = Math.round(bent.y);
        const phase = twinkle(now, sparkle.twinkleSeconds / 2, sparkle.delay);
        context.globalAlpha = 0.3 + phase * 0.7;
        if (phase < 0.3) context.fillRect(x - 1, y - 1, 2, 2);
        else if (phase < 0.65) drawPlus(context, x, y, 2, sparkle.big ? 10 : 6);
        else {
          drawPlus(context, x, y, sparkle.big ? 4 : 2, sparkle.big ? 20 : 12);
          if (sparkle.big) context.fillRect(x - 4, y - 4, 8, 8);
        }
      }

      for (const star of BRIGHT_STARS) {
        const flatY = star.y * pageHeight - cameraY;
        if (flatY < -80 || flatY > height + 80) continue;
        const bent = bendAroundHole(star.x * width, flatY);
        const x = Math.round(bent.x), y = Math.round(bent.y);
        const phase = twinkle(now, star.twinkleSeconds, star.delay);
        context.globalAlpha = 0.45 + phase * 0.55;
        context.fillStyle = star.color;
        drawPlus(context, x, y, 4, phase > 0.5 ? 28 : 20);
        context.fillRect(x - 6, y - 6, 12, 12);
        context.fillStyle = "#ffffff";
        context.fillRect(x - 2, y - 2, 4, 4);
      }
      context.fillStyle = starColor;

      if (heroHeight > 0 && cameraY < heroHeight) {
        // Same placement as the constellation lines in HeroSky: the picture is
        // centred in the hero and scaled to fit (wider on phones, as in its CSS).
        const scale = Math.min(width * (width <= 540 ? 1.8 : 1) / SKY_VIEW.width, heroHeight / SKY_VIEW.height);
        const left = (width - SKY_VIEW.width * scale) / 2;
        const top = (heroHeight - SKY_VIEW.height * scale) / 2 - cameraY;
        const size = Math.max(2, Math.round(5 * scale));
        constellationStars.forEach(([starX, starY], i) => {
          const x = Math.round(left + starX * scale), y = Math.round(top + starY * scale);
          if (x < -size || x > width + size || y < -size || y > height + size) return;
          context.globalAlpha = 0.45 + 0.55 * twinkle(now, 2.5, (i % 5) * 0.9);
          context.fillRect(x - size / 2, y - size / 2, size, size);
        });
      }
      context.globalAlpha = 1;
    };

    // The sky changes slowly, so it is redrawn 30 times a second, or every
    // frame while the page scrolls or the black hole moves quickly.
    const frame = (milliseconds: number) => {
      const holeMoved = Math.abs(holeOnScreen.x - drawnHoleX) + Math.abs(holeOnScreen.y - drawnHoleY) >= 2;
      if (cameraY !== drawnCameraY || holeMoved || milliseconds - drawnAt >= 31) draw(milliseconds);
      request = requestAnimationFrame(frame);
    };
    const startOrStop = () => {
      cancelAnimationFrame(request);
      if (document.hidden) return;
      draw(performance.now());
      if (!reducedMotion.matches) request = requestAnimationFrame(frame);
    };
    const measure = () => {
      pageHeight = scene?.offsetHeight ?? innerHeight;
      heroHeight = scene?.querySelector<HTMLElement>("[data-hero-sky]")?.offsetHeight ?? 0;
      if (reducedMotion.matches) draw(0);
    };
    const resized = () => {
      // Pixel stars need one canvas pixel per CSS pixel, not a device-pixel-sized canvas.
      canvas.width = document.documentElement.clientWidth;
      canvas.height = innerHeight;
      measure();
      draw(performance.now());
    };
    const scrolled = () => {
      cameraY = scrollY;
      if (reducedMotion.matches) draw(0);
    };
    const sceneObserver = new ResizeObserver(measure);
    if (scene) sceneObserver.observe(scene);
    resized();
    startOrStop();
    window.addEventListener("resize", resized);
    window.addEventListener("scroll", scrolled, { passive: true });
    document.addEventListener("visibilitychange", startOrStop);
    reducedMotion.addEventListener("change", startOrStop);
    return () => {
      cancelAnimationFrame(request);
      window.removeEventListener("resize", resized);
      window.removeEventListener("scroll", scrolled);
      document.removeEventListener("visibilitychange", startOrStop);
      reducedMotion.removeEventListener("change", startOrStop);
      sceneObserver.disconnect();
    };
  }, []);

  return <canvas ref={ref} className={styles.sky} data-sky aria-hidden="true" />;
}
