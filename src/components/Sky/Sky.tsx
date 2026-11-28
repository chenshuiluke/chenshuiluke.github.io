"use client";

import { useEffect, useRef } from "react";
import { bendStar, holeOnScreen } from "@/lib/black-hole";
import { CONSTELLATION_PICTURE, constellationStars } from "@/lib/constellations";
import { createNebula, drawNebula, type Nebula } from "@/lib/nebula";
import { randomNumbers } from "@/lib/pixel-art";
import { PHONE_WIDTH } from "@/lib/screen";
import styles from "./Sky.module.css";

/*
 * The sky behind every page, drawn on one picture the size of the screen.
 * From back to front:
 *
 *   1. the nebula clouds (src/lib/nebula.ts)
 *   2. three layers of small stars that scroll at different speeds, which makes the sky look deep
 *   3. dots, sparkles and a few big bright stars that stay fixed to the page
 *   4. on the home page, a star on every point of the constellations
 *
 * Every star near the black hole is drawn the way the hole's gravity would
 * bend its light (bendStar in src/lib/black-hole.ts): pushed outward, smeared
 * round the hole, with a faint second copy on the far side.
 *
 * Where the stars are comes from "random" numbers that are the same on every
 * visit (randomNumbers in src/lib/pixel-art.ts), so the sky never changes.
 *
 * In this file, top to bottom:
 *   1. The lists of stars
 *   2. The drawing functions, one for each kind of star
 *   3. drawSky, which calls them all
 *   4. The Sky component, which keeps the picture up to date
 */

// ---- 1. The stars ----

// Scrolling stars are spread over a strip this many pixels tall.
const STAR_FIELD_HEIGHT = 12000;
// A star is drawn if it is on screen or within this many pixels of it.
const OFF_SCREEN_MARGIN = 80;

// A star that fades in and out.
type Twinkle = {
  twinkleSeconds: number; // How long it takes to go from dim to bright.
  delay: number; // How long after the page loads it starts, in seconds, so they are not all in step.
};

type ScrollingStar = Twinkle & {
  across: number; // How far across the screen: 0 is the left edge, 1 the right.
  down: number; // How far down the star field, in pixels.
  size: number; // pixels
};

// The three layers of scrolling stars, far to near. `holdsBack` is the share
// of the page's scrolling a layer does not follow: far-away things seem to
// move less, so the highest number looks furthest away.
const SCROLLING_LAYERS = [
  { count: 80, holdsBack: 0.5, smallest: 1, largest: 2, brightness: 0.55, seed: 1 },
  { count: 50, holdsBack: 0.35, smallest: 1.5, largest: 3, brightness: 0.75, seed: 2 },
  { count: 25, holdsBack: 0.2, smallest: 2, largest: 4, brightness: 0.95, seed: 3 },
].map((layer) => {
  const random = randomNumbers(layer.seed);
  const stars: ScrollingStar[] = [];
  for (let i = 0; i < layer.count; i++) {
    // The order of these lines matters: each one takes the next random number.
    const across = random();
    const down = random() * STAR_FIELD_HEIGHT;
    const size = layer.smallest + random() * (layer.largest - layer.smallest);
    const twinkleSeconds = 2 + random() * 3;
    const delay = random() * 4;
    stars.push({ across, down, size, twinkleSeconds, delay });
  }
  return { ...layer, stars };
});

// A star fixed to the page: it scrolls exactly with the page's content.
type PinnedStar = Twinkle & {
  across: number; // How far across the page: 0 is the left edge, 1 the right.
  down: number; // How far down the page: 0 is the top, 1 the bottom.
};

// Small square dots.
const DOTS: (PinnedStar & { size: number })[] = [];
const dotRandom = randomNumbers(13);
for (let i = 0; i < 140; i++) {
  const across = (dotRandom() * 99 + 0.5) / 100;
  const down = (dotRandom() * 99 + 0.5) / 100;
  const size = 2 + Math.floor(dotRandom() * 2) * 2; // 2 or 4 pixels
  const twinkleSeconds = 2.5 + dotRandom() * 4.5;
  const delay = dotRandom() * 4;
  DOTS.push({ across, down, size, twinkleSeconds, delay });
}

// Plus-shaped sparkles. Nearly half are big.
const SPARKLES: (PinnedStar & { isBig: boolean })[] = [];
const sparkleRandom = randomNumbers(7);
for (let i = 0; i < 40; i++) {
  const across = (sparkleRandom() * 96 + 2) / 100;
  const down = (sparkleRandom() * 98 + 1) / 100;
  const twinkleSeconds = 2.4 + sparkleRandom() * 3;
  const delay = sparkleRandom() * 4;
  const isBig = sparkleRandom() < 0.45;
  // One number is thrown away. An older version of the sparkles used it, and
  // skipping it here keeps every later sparkle where it has always been.
  sparkleRandom();
  SPARKLES.push({ across, down, twinkleSeconds, delay, isBig });
}

// Five large coloured stars, placed by hand.
const BRIGHT_STARS: (PinnedStar & { color: string })[] = [
  { across: 0.18, down: 0.24, color: "#ffd6a0", twinkleSeconds: 3.4, delay: 0 },
  { across: 0.78, down: 0.42, color: "#aaddff", twinkleSeconds: 4.2, delay: 1 },
  { across: 0.32, down: 0.72, color: "#ffffff", twinkleSeconds: 5, delay: 2 },
  { across: 0.62, down: 0.18, color: "#ff9aa9", twinkleSeconds: 3.8, delay: 0.6 },
  { across: 0.06, down: 0.58, color: "#c0e0ff", twinkleSeconds: 4.6, delay: 1.4 },
];

// On phones the constellations are drawn 1.8 times wider than the screen, so
// they are not tiny. HeroSky.module.css does the same to the lines (180%).
const CONSTELLATION_WIDTH_ON_PHONES = 1.8;

// ---- 2. Drawing ----

// Everything the drawing functions need to know.
type SkyState = {
  canvas: HTMLCanvasElement; // The sky's picture, the size of the screen.
  context: CanvasRenderingContext2D; // Its drawing commands.
  nebula: Nebula;
  starColor: string;
  cameraY: number; // How far the page is scrolled, in pixels.
  pageHeight: number; // The whole page's height, in pixels.
  heroHeight: number; // The height of the home page's top section. Zero on other pages.
  // When and where the sky was last drawn, to tell when it needs drawing again.
  drawnAt: number; // milliseconds
  drawnCameraY: number;
  drawnHoleX: number;
  drawnHoleY: number;
};

// How bright a twinkling star is at the time `now` (seconds): it fades
// smoothly from 0 up to 1 and back down, taking `twinkleSeconds` each way.
function twinkleBrightness(now: number, star: Twinkle, twinkleSeconds: number) {
  const secondsTwinkling = Math.max(0, now - star.delay);
  return (1 - Math.cos(secondsTwinkling / twinkleSeconds * Math.PI)) / 2;
}

// Draws a plus sign centred on (x, y): an upright bar and a flat bar, each `thickness` wide and `length` long.
function drawPlus(context: CanvasRenderingContext2D, x: number, y: number, thickness: number, length: number) {
  context.fillRect(x - thickness / 2, y - length / 2, thickness, length);
  context.fillRect(x - length / 2, y - thickness / 2, length, thickness);
}

function isOffScreen(sky: SkyState, y: number) {
  return y < -OFF_SCREEN_MARGIN || y > sky.canvas.height + OFF_SCREEN_MARGIN;
}

// The three layers of small scrolling stars.
function drawScrollingStars(sky: SkyState, now: number, still: boolean) {
  const { context, canvas } = sky;
  context.fillStyle = sky.starColor;
  for (const layer of SCROLLING_LAYERS) {
    // How far this layer has scrolled: less than the page has, by its holdsBack share.
    let heldBack = Math.min(sky.cameraY, STAR_FIELD_HEIGHT) * layer.holdsBack;
    if (still) {
      heldBack = 0;
    }
    const scrolled = sky.cameraY - heldBack;
    for (const star of layer.stars) {
      const trueY = star.down - scrolled;
      if (isOffScreen(sky, trueY)) {
        continue;
      }
      const bent = bendStar(star.across * canvas.width, trueY);
      const x = Math.round(bent.x);
      const y = Math.round(bent.y);
      const brightness = twinkleBrightness(now, star, star.twinkleSeconds);
      const size = Math.max(1, Math.round(star.size * (0.8 + brightness * 0.25)));
      context.globalAlpha = layer.brightness * (0.25 + brightness * 0.7);
      context.fillRect(x, y, size, size);

      // A star close to the hole is smeared into a short arc round it: up to
      // four extra squares on each side, along the direction that goes round the hole.
      const extraSquares = Math.min(4, Math.floor((bent.stretch - 1) * 5));
      for (let step = 1; step <= extraSquares; step++) {
        const shiftX = bent.aroundX * step * size;
        const shiftY = bent.aroundY * step * size;
        context.fillRect(Math.round(x + shiftX), Math.round(y + shiftY), size, size);
        context.fillRect(Math.round(x - shiftX), Math.round(y - shiftY), size, size);
      }
      // It also shows up again, faintly, on the opposite side of the hole.
      if (bent.ghostBrightness > 0) {
        context.globalAlpha *= bent.ghostBrightness;
        context.fillRect(Math.round(bent.ghostX), Math.round(bent.ghostY), size, size);
      }
    }
  }
}

// Small square dots that pop between half size and full size.
function drawDots(sky: SkyState, now: number) {
  const { context, canvas } = sky;
  context.fillStyle = sky.starColor;
  for (const dot of DOTS) {
    const trueY = dot.down * sky.pageHeight - sky.cameraY;
    if (isOffScreen(sky, trueY)) {
      continue;
    }
    const bent = bendStar(dot.across * canvas.width, trueY);
    const brightness = twinkleBrightness(now, dot, dot.twinkleSeconds / 2);
    const size = brightness > 0.5 ? dot.size : dot.size / 2;
    context.globalAlpha = brightness;
    context.fillRect(Math.round(bent.x) - size / 2, Math.round(bent.y) - size / 2, size, size);
  }
}

// Sparkles twinkle in three hand-drawn steps: a dot, a small plus, then a full plus.
function drawSparkles(sky: SkyState, now: number) {
  const { context, canvas } = sky;
  context.fillStyle = sky.starColor;
  for (const sparkle of SPARKLES) {
    const trueY = sparkle.down * sky.pageHeight - sky.cameraY;
    if (isOffScreen(sky, trueY)) {
      continue;
    }
    const bent = bendStar(sparkle.across * canvas.width, trueY);
    const x = Math.round(bent.x);
    const y = Math.round(bent.y);
    const brightness = twinkleBrightness(now, sparkle, sparkle.twinkleSeconds / 2);
    context.globalAlpha = 0.3 + brightness * 0.7;
    if (brightness < 0.3) {
      context.fillRect(x - 1, y - 1, 2, 2);
    } else if (brightness < 0.65) {
      drawPlus(context, x, y, 2, sparkle.isBig ? 10 : 6);
    } else if (sparkle.isBig) {
      drawPlus(context, x, y, 4, 20);
      context.fillRect(x - 4, y - 4, 8, 8);
    } else {
      drawPlus(context, x, y, 2, 12);
    }
  }
}

// The five large coloured stars: a plus in the star's colour, a square over its middle, and a white core.
function drawBrightStars(sky: SkyState, now: number) {
  const { context, canvas } = sky;
  for (const star of BRIGHT_STARS) {
    const trueY = star.down * sky.pageHeight - sky.cameraY;
    if (isOffScreen(sky, trueY)) {
      continue;
    }
    const bent = bendStar(star.across * canvas.width, trueY);
    const x = Math.round(bent.x);
    const y = Math.round(bent.y);
    const brightness = twinkleBrightness(now, star, star.twinkleSeconds);
    context.globalAlpha = 0.45 + brightness * 0.55;
    context.fillStyle = star.color;
    drawPlus(context, x, y, 4, brightness > 0.5 ? 28 : 20);
    context.fillRect(x - 6, y - 6, 12, 12);
    context.fillStyle = "#ffffff";
    context.fillRect(x - 2, y - 2, 4, 4);
  }
}

// On the home page: a star on every point of the constellations.
// The sums here place the constellation picture exactly as the CSS places the
// lines in HeroSky.module.css: centred in the top section, and as large as
// will fit. If one changes, the other must too.
function drawConstellationStars(sky: SkyState, now: number) {
  const { context, canvas } = sky;
  const topSectionVisible = sky.heroHeight > 0 && sky.cameraY < sky.heroHeight;
  if (!topSectionVisible) {
    return;
  }
  let widthToFill = canvas.width;
  if (canvas.width <= PHONE_WIDTH) {
    widthToFill = canvas.width * CONSTELLATION_WIDTH_ON_PHONES;
  }
  // How many screen pixels one unit of the constellation picture covers.
  const scale = Math.min(widthToFill / CONSTELLATION_PICTURE.width, sky.heroHeight / CONSTELLATION_PICTURE.height);
  const left = (canvas.width - CONSTELLATION_PICTURE.width * scale) / 2;
  const top = (sky.heroHeight - CONSTELLATION_PICTURE.height * scale) / 2 - sky.cameraY;
  const size = Math.max(2, Math.round(5 * scale));

  context.fillStyle = sky.starColor;
  for (let i = 0; i < constellationStars.length; i++) {
    const x = Math.round(left + constellationStars[i][0] * scale);
    const y = Math.round(top + constellationStars[i][1] * scale);
    const onScreen = x >= -size && x <= canvas.width + size && y >= -size && y <= canvas.height + size;
    if (!onScreen) {
      continue;
    }
    // Five different delays, so neighbouring stars twinkle out of step.
    const star = { twinkleSeconds: 2.5, delay: (i % 5) * 0.9 };
    context.globalAlpha = 0.45 + 0.55 * twinkleBrightness(now, star, star.twinkleSeconds);
    context.fillRect(x - size / 2, y - size / 2, size, size);
  }
}

// ---- 3. Drawing the whole sky ----

// Draws the sky as it is at the time `milliseconds` (the browser's clock).
function drawSky(sky: SkyState, milliseconds: number, still: boolean) {
  // For visitors who asked for less motion, the sky is frozen at one moment.
  const now = still ? 1000 : milliseconds / 1000;
  sky.drawnAt = milliseconds;
  sky.drawnCameraY = sky.cameraY;
  sky.drawnHoleX = holeOnScreen.x;
  sky.drawnHoleY = holeOnScreen.y;

  sky.context.clearRect(0, 0, sky.canvas.width, sky.canvas.height);
  drawNebula(sky.nebula, sky.context, sky.canvas.width, sky.canvas.height, sky.cameraY, now, still);
  drawScrollingStars(sky, now, still);
  drawDots(sky, now);
  drawSparkles(sky, now);
  drawBrightStars(sky, now);
  drawConstellationStars(sky, now);
  sky.context.globalAlpha = 1;
}

// ---- 4. The component ----

// The sky changes slowly, so it is redrawn about 30 times a second at most...
const MILLISECONDS_BETWEEN_DRAWS = 31;
// ...unless the page is scrolling, or the black hole has moved at least this many pixels.
const HOLE_MOVED_ENOUGH = 2;

export function Sky() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Runs once, when the sky first appears on the page.
  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) {
      return;
    }
    // Scene.tsx marks the element that wraps the whole page with data-space-scene.
    const scene = canvas.closest<HTMLElement>("[data-space-scene]");
    const wantsLessMotion = matchMedia("(prefers-reduced-motion: reduce)");
    const sky: SkyState = {
      canvas,
      context,
      nebula: createNebula(),
      // The stars' colour is the --star variable in globals.css.
      starColor: getComputedStyle(canvas).getPropertyValue("--star").trim() || "#fff",
      cameraY: scrollY,
      pageHeight: 0,
      heroHeight: 0,
      drawnAt: -Infinity,
      drawnCameraY: NaN,
      drawnHoleX: 0,
      drawnHoleY: 0,
    };
    // The number the browser gives for the next frame it will call, so it can be cancelled.
    let bookedFrame = 0;

    // Runs once per screen refresh. Redraws only if something has changed enough.
    function frame(milliseconds: number) {
      const holeMoved = Math.abs(holeOnScreen.x - sky.drawnHoleX) + Math.abs(holeOnScreen.y - sky.drawnHoleY) >= HOLE_MOVED_ENOUGH;
      const scrolled = sky.cameraY !== sky.drawnCameraY;
      const due = milliseconds - sky.drawnAt >= MILLISECONDS_BETWEEN_DRAWS;
      if (scrolled || holeMoved || due) {
        drawSky(sky, milliseconds, false);
      }
      bookedFrame = requestAnimationFrame(frame);
    }

    // Draws once, and keeps animating only if the tab is showing and motion is wanted.
    function startOrStop() {
      cancelAnimationFrame(bookedFrame);
      if (document.hidden) {
        return;
      }
      drawSky(sky, performance.now(), wantsLessMotion.matches);
      if (!wantsLessMotion.matches) {
        bookedFrame = requestAnimationFrame(frame);
      }
    }

    // Measures the page. Called whenever its size may have changed.
    function measurePage() {
      sky.pageHeight = scene ? scene.offsetHeight : innerHeight;
      const hero = scene?.querySelector<HTMLElement>("[data-hero-sky]");
      sky.heroHeight = hero ? hero.offsetHeight : 0;
      // A still sky is not being redrawn every frame, so redraw it now.
      if (wantsLessMotion.matches) {
        drawSky(sky, 0, true);
      }
    }

    function windowResized() {
      // One picture pixel per screen pixel. (On sharp screens a bigger picture would blur the pixel art.)
      sky.canvas.width = document.documentElement.clientWidth;
      sky.canvas.height = innerHeight;
      measurePage();
      drawSky(sky, performance.now(), wantsLessMotion.matches);
    }

    function pageScrolled() {
      sky.cameraY = scrollY;
      if (wantsLessMotion.matches) {
        drawSky(sky, 0, true);
      }
    }

    // Tells us when the page's content changes height.
    const sizeWatcher = new ResizeObserver(measurePage);
    if (scene) {
      sizeWatcher.observe(scene);
    }
    windowResized();
    startOrStop();
    window.addEventListener("resize", windowResized);
    window.addEventListener("scroll", pageScrolled, { passive: true });
    document.addEventListener("visibilitychange", startOrStop);
    wantsLessMotion.addEventListener("change", startOrStop);

    // React calls this when the sky leaves the page: undo everything above.
    return () => {
      cancelAnimationFrame(bookedFrame);
      window.removeEventListener("resize", windowResized);
      window.removeEventListener("scroll", pageScrolled);
      document.removeEventListener("visibilitychange", startOrStop);
      wantsLessMotion.removeEventListener("change", startOrStop);
      sizeWatcher.disconnect();
    };
  }, []);

  return <canvas ref={canvasRef} className={styles.sky} aria-hidden="true" />;
}
