"use client";

import { useEffect, useRef } from "react";
import { holeOnScreen } from "@/lib/black-hole";
import { observeCosmosTheme, observeObservatoryCommand, readCosmosTheme, scheduleIdle, type CosmosTheme } from "@/lib/cosmos-theme";
import {
  createMeteorSystem, drawAuroraVeil, drawMeteors, hasActiveMeteor, triggerMeteorShower, type MeteorSystem,
} from "@/lib/meteors";
import { buildNextNebulaLayer, createNebula, drawNebula, setNebulaTheme, type Nebula } from "@/lib/nebula";
import {
  drawBrightStars, drawConstellationStars, drawDots, drawScrollingStars, drawSparkles, readSkyTokens,
  type StarDrawSurface,
} from "./draw-stars";
import styles from "./Sky.module.css";

/*
 * The sky behind every page, drawn on one picture the size of the screen.
 * From back to front:
 *
 *   1. three layers of dithered pixel nebula clouds (src/lib/nebula.ts)
 *   2. a slow-breathing pixel-stepped zenith aurora veil (src/lib/meteors.ts)
 *   3. three parallax layers of multi-temperature scrolling stars (draw-stars.ts)
 *   4. dots, sparkles, beacon stars, and HeroSky constellation vertices
 *   5. periodic diagonal pixel meteors / shooting stars (src/lib/meteors.ts)
 *
 * Observes <html data-cosmos="..."> so every sky layer re-themes cleanly
 * across observatory, aurora, and supernova modes.
 */

type SkyState = StarDrawSurface & {
  nebula: Nebula;
  meteors: MeteorSystem;
  theme: CosmosTheme;
  overdriveStartedAt: number;
  overdriveUntil: number;
  drawnAt: number; // milliseconds
  drawnCameraY: number;
  drawnHoleX: number;
  drawnHoleY: number;
};

function overdriveIntensity(sky: SkyState, now: number, still: boolean) {
  if (still || now >= sky.overdriveUntil) {
    return 0;
  }
  const rampIn = Math.min(1, Math.max(0, (now - sky.overdriveStartedAt) / 0.45));
  const rampOut = Math.min(1, Math.max(0, (sky.overdriveUntil - now) / 1.2));
  return Math.min(rampIn, rampOut);
}

// Draws the sky as it is at the time `milliseconds` (the browser's clock).
function drawSky(sky: SkyState, milliseconds: number, still: boolean) {
  // For visitors who asked for less motion, the sky is frozen at one moment.
  const now = still ? 1000 : milliseconds / 1000;
  sky.drawnAt = milliseconds;
  sky.drawnCameraY = sky.cameraY;
  sky.drawnHoleX = holeOnScreen.x;
  sky.drawnHoleY = holeOnScreen.y;
  sky.overdrive = overdriveIntensity(sky, now, still);

  sky.context.clearRect(0, 0, sky.canvas.width, sky.canvas.height);
  drawNebula(sky.nebula, sky.context, sky.canvas.width, sky.canvas.height, sky.cameraY, now, still);
  drawAuroraVeil(sky.context, sky.canvas.width, sky.canvas.height, now, still, sky.theme, sky.overdrive);
  drawScrollingStars(sky, now, still);
  drawDots(sky, now);
  drawSparkles(sky, now);
  drawBrightStars(sky, now);
  drawConstellationStars(sky, now);
  drawMeteors(sky.meteors, sky.context, sky.canvas.width, sky.canvas.height, now, still, sky.theme);
  sky.context.globalAlpha = 1;
}

function createSkyState(canvas: HTMLCanvasElement, context: CanvasRenderingContext2D): SkyState {
  const initialTheme = readCosmosTheme();
  const tokens = readSkyTokens(canvas);
  return {
    canvas,
    context,
    nebula: createNebula(initialTheme),
    meteors: createMeteorSystem(),
    theme: initialTheme,
    starColors: tokens.starColors,
    constellationColor: tokens.constellationColor,
    cameraY: scrollY,
    pageHeight: 0,
    heroHeight: 0,
    overdrive: 0,
    overdriveStartedAt: -Infinity,
    overdriveUntil: -Infinity,
    drawnAt: -Infinity,
    drawnCameraY: NaN,
    drawnHoleX: 0,
    drawnHoleY: 0,
  };
}

function applySkyCommand(sky: SkyState, action: "meteor-shower" | "overdrive" | "summon-ufo") {
  const nowSeconds = performance.now() / 1000;
  if (action === "meteor-shower") {
    triggerMeteorShower(sky.meteors, nowSeconds, 6);
  } else if (action === "overdrive") {
    sky.overdriveStartedAt = nowSeconds;
    sky.overdriveUntil = nowSeconds + 8;
    triggerMeteorShower(sky.meteors, nowSeconds, 7.5);
  }
}

function applySkyTheme(sky: SkyState, canvas: HTMLCanvasElement, nextTheme: CosmosTheme, still: boolean) {
  sky.theme = nextTheme;
  const nextTokens = readSkyTokens(canvas);
  sky.starColors = nextTokens.starColors;
  sky.constellationColor = nextTokens.constellationColor;
  setNebulaTheme(sky.nebula, nextTheme);
  drawSky(sky, performance.now(), still);
}

// The sky changes slowly, so it is redrawn about 30 times a second at most...
const MILLISECONDS_BETWEEN_DRAWS = 31;
// ...unless the page is scrolling, a meteor is streaking, or the black hole moved this far.
const HOLE_MOVED_ENOUGH = 2;

export function Sky() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) {
      return;
    }
    const scene = canvas.closest<HTMLElement>("[data-space-scene]");
    const wantsLessMotion = matchMedia("(prefers-reduced-motion: reduce)");
    const sky = createSkyState(canvas, context);
    let bookedFrame = 0;
    let cancelNebulaStep = () => {};

    // Progressively builds one nebula cloud layer per idle slice so initial paint stays instant.
    function queueNextNebulaLayer() {
      cancelNebulaStep = scheduleIdle(() => {
        const more = buildNextNebulaLayer(sky.nebula);
        drawSky(sky, performance.now(), wantsLessMotion.matches);
        if (more) {
          queueNextNebulaLayer();
        }
      }, 90);
    }

    function frame(milliseconds: number) {
      const nowSeconds = milliseconds / 1000;
      const holeMoved = Math.abs(holeOnScreen.x - sky.drawnHoleX) + Math.abs(holeOnScreen.y - sky.drawnHoleY) >= HOLE_MOVED_ENOUGH;
      const scrolled = sky.cameraY !== sky.drawnCameraY;
      const due = milliseconds - sky.drawnAt >= MILLISECONDS_BETWEEN_DRAWS;
      const warping = nowSeconds < sky.overdriveUntil;
      if (scrolled || holeMoved || due || warping || hasActiveMeteor(sky.meteors, nowSeconds)) {
        drawSky(sky, milliseconds, false);
      }
      bookedFrame = requestAnimationFrame(frame);
    }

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

    function measurePage() {
      sky.pageHeight = scene ? scene.offsetHeight : innerHeight;
      const hero = scene?.querySelector<HTMLElement>("[data-hero-sky]");
      sky.heroHeight = hero ? hero.offsetHeight : 0;
      if (wantsLessMotion.matches) {
        drawSky(sky, 0, true);
      }
    }

    function windowResized() {
      const nextWidth = document.documentElement.clientWidth;
      const nextHeight = innerHeight;
      if (sky.canvas.width !== nextWidth || sky.canvas.height !== nextHeight) {
        sky.canvas.width = nextWidth;
        sky.canvas.height = nextHeight;
      }
      measurePage();
      drawSky(sky, performance.now(), wantsLessMotion.matches);
    }

    function pageScrolled() {
      sky.cameraY = scrollY;
      if (wantsLessMotion.matches) {
        drawSky(sky, 0, true);
      }
    }

    const sizeWatcher = new ResizeObserver(measurePage);
    if (scene) {
      sizeWatcher.observe(scene);
    }
    windowResized();
    startOrStop();
    queueNextNebulaLayer();
    window.addEventListener("resize", windowResized);
    window.addEventListener("scroll", pageScrolled, { passive: true });
    document.addEventListener("visibilitychange", startOrStop);
    wantsLessMotion.addEventListener("change", startOrStop);
    const stopThemeWatch = observeCosmosTheme((nextTheme) => {
      applySkyTheme(sky, canvas, nextTheme, wantsLessMotion.matches);
    });
    const stopCommandWatch = observeObservatoryCommand((action) => {
      if (!wantsLessMotion.matches) {
        applySkyCommand(sky, action);
      }
    });

    return () => {
      cancelAnimationFrame(bookedFrame);
      cancelNebulaStep();
      stopThemeWatch();
      stopCommandWatch();
      window.removeEventListener("resize", windowResized);
      window.removeEventListener("scroll", pageScrolled);
      document.removeEventListener("visibilitychange", startOrStop);
      wantsLessMotion.removeEventListener("change", startOrStop);
      sizeWatcher.disconnect();
    };
  }, []);

  return <canvas ref={canvasRef} className={styles.sky} aria-hidden="true" />;
}
