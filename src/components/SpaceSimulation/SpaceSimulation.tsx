"use client";

import { useEffect, useRef } from "react";
import { holeOnScreen } from "@/lib/black-hole";
import { HOLE_PICTURE_HEIGHT, HOLE_PICTURE_WIDTH } from "@/lib/black-hole-art";
import { observeCosmosTheme, observeObservatoryCommand, scheduleIdle } from "@/lib/cosmos-theme";
import { SECONDS_PER_STEP } from "@/lib/gravity";
import { PHONE_WIDTH } from "@/lib/screen";
import { moveShockwaves } from "@/lib/shockwaves";
import { createUfo } from "@/lib/ufos";
import { findAvatar, measureAvatar, restAvatar, updateAvatar } from "./avatar-camera";
import { bendText, findWords, measureWords, unbendText } from "./bend-text";
import { drawBlackHole } from "./draw-black-hole";
import { drawSpace } from "./draw-space";
import { keepHoleOnScreen, moveBlackHole } from "./move-black-hole";
import {
  handleObservatoryCommand, handleSpaceKeyDown, handleSpaceKeyUp,
  releaseSpaceCharge, startSpaceCharge, updateSpaceCharge,
} from "./nova-controls";
import { findPlanets, measurePlanets, movePlanetElements, resetPlanetElements } from "./planets";
import { moveSparks } from "./sparks";
import { launchNewComet, shedSparks, stepPhysics } from "./step-physics";
import { createWorld, currentView, type World } from "./world";
import styles from "./SpaceSimulation.module.css";

/*
 * Everything that moves in the space scene, run by one loop.
 *
 *   black hole   follows the mouse, or wanders by itself; swallows what comes too close
 *   planets      the planets on the page, moved by gravity
 *   comets       fireballs with trails of embers
 *   UFOs         cruise about, flee the black hole, and shoot at it
 *   text         words lean toward the black hole
 *   avatar       his eyes follow the black hole, and he photographs things
 *
 * HOW TO READ THIS FOLDER
 *
 * Start with frame(), just below. It runs once for every time the screen
 * refreshes (usually 60 times a second) and lists, in order, everything that
 * happens. Each line calls a function in the file named beside it.
 *
 * Everything that changes is kept in one object, the "world" (world.ts).
 * Every function is handed the world and reads or changes it.
 *
 *   world.ts             everything that changes, with every field explained
 *   move-black-hole.ts   the hole follows the mouse, or wanders
 *   step-physics.ts      gravity, swallowing, UFOs, missiles and comets move forward a step
 *   planets.ts           the planet elements on the page
 *   sparks.ts            the sparks thrown off stretched and swallowed things
 *   bend-text.ts         words lean toward the hole
 *   avatar-camera.ts     the avatar's eyes, mood and camera
 *   draw-space.ts        draws comets, UFOs, missiles, sparks and torn planets
 *   draw-black-hole.ts   draws the hole
 *
 * The rules of gravity, the black hole, comets and UFOs, and the code that
 * draws each of them, are in src/lib/.
 */

// If the browser stalls (a busy tab, say), pretend no more than this long has
// passed, so that nothing leaps across the screen when it wakes.
const LONGEST_FRAME_SECONDS = 0.1;
const COMETS = 5;
const COMETS_ON_PHONES = 3;
const COMET_SCALE_ON_PHONES = 0.75;
const SECONDS_BETWEEN_FIRST_COMETS = 0.9; // The first comets set off one after another, this far apart.

// ---- One frame ----

function frame(world: World, milliseconds: number) {
  // How long since the last frame?
  let secondsPassed = 0;
  if (world.lastFrameAt !== 0) {
    secondsPassed = Math.min((milliseconds - world.lastFrameAt) / 1000, LONGEST_FRAME_SECONDS);
  }
  world.lastFrameAt = milliseconds;
  world.now += secondsPassed;

  moveBlackHole(world, secondsPassed); // move-black-hole.ts

  // Physics moves forward in fixed steps of SECONDS_PER_STEP, however long
  // the frame took. A slow frame runs several steps to catch up; any time
  // left over that is less than a whole step is kept for the next frame.
  world.secondsOwed += secondsPassed;
  while (world.secondsOwed >= SECONDS_PER_STEP) {
    stepPhysics(world); // step-physics.ts
    world.secondsOwed -= SECONDS_PER_STEP;
  }
  shedSparks(world); // step-physics.ts
  updateSpaceCharge(world, secondsPassed);
  moveSparks(world, secondsPassed); // sparks.ts
  world.shockwaves = moveShockwaves(world.shockwaves, secondsPassed);

  // Measuring where things are on the page is slow, so it is done only after something may have moved.
  if (world.layoutChanged) {
    measurePage(world);
  }
  bendText(world, secondsPassed); // bend-text.ts
  updateAvatar(world); // avatar-camera.ts
  movePlanetElements(world); // planets.ts

  drawSpace(world); // draw-space.ts
  drawBlackHole(world); // draw-black-hole.ts

  bookNextFrame(world);
}

// Asks the browser to call frame() again at the next screen refresh.
function bookNextFrame(world: World) {
  world.bookedFrame = requestAnimationFrame((milliseconds) => frame(world, milliseconds));
}

// Notes where the page's layout puts everything the simulation moves or watches.
function measurePage(world: World) {
  if (world.textChanged) {
    findWords(world);
  }
  measureWords(world);
  measureAvatar(world);
  measurePlanets(world);
  world.layoutChanged = false;
}

// ---- Starting over ----

// Rebuilds everything from the page as it is now. Runs at the start, and
// again whenever the screen's width changes (which moves everything on the page).
function resetWorld(world: World) {
  resetPlanetElements(world);
  world.sparks = [];
  world.shockwaves = [];
  world.charge = null;
  world.tornPlanets = [];
  world.swallowedPieces = [];
  world.paintedPiecesStep = -1;
  world.missiles = [];
  world.missileHitAt = -Infinity;

  // The big picture is exactly the size of the screen: one picture pixel per screen pixel.
  world.canvas.width = document.documentElement.clientWidth;
  world.canvas.height = innerHeight;
  world.pageHeight = world.scene.offsetHeight;
  const isPhone = world.canvas.width <= PHONE_WIDTH;
  const view = currentView(world);

  // Phones get one UFO and three smaller comets; bigger screens get two UFOs and five comets.
  world.ufos = [createUfo(0, view)];
  if (!isPhone) {
    world.ufos.push(createUfo(1, view));
  }
  findPlanets(world);
  world.cometScale = isPhone ? COMET_SCALE_ON_PHONES : 1;
  world.comets = [];
  const cometCount = isPhone ? COMETS_ON_PHONES : COMETS;
  for (let i = 0; i < cometCount; i++) {
    world.comets.push(launchNewComet(world, i * SECONDS_BETWEEN_FIRST_COMETS));
  }

  world.secondsOwed = 0;
  world.layoutChanged = true;
}

// ---- Pausing ----

// The loop runs only while the tab is showing and the visitor has not asked
// for less motion. Otherwise everything the simulation moved is put back.
function pauseOrResume(world: World) {
  cancelAnimationFrame(world.bookedFrame);
  // Zero means "no previous frame", so the first frame after a pause counts no time as having passed.
  world.lastFrameAt = 0;
  const shouldRun = !document.hidden && !world.wantsLessMotion.matches;
  if (shouldRun) {
    world.holeCanvas.style.opacity = "1";
    bookNextFrame(world);
    return;
  }
  world.mouseOnPage = false;
  world.charge = null;
  world.secondsOwed = 0;
  world.holeCanvas.style.opacity = "0";
  // Zero tells the sky to stop bending round the hole.
  holeOnScreen.ringRadius = 0;
  delete world.scene.dataset.blackHoleActive;
  restAvatar(world);
  unbendText(world);
}

// ---- Things the visitor does ----

function pageScrolled(world: World) {
  // Asking the browser for scrollY in the middle of a frame can force it to
  // lay the whole page out again, which is slow. So it is noted here instead,
  // when the browser tells us the page has scrolled.
  world.cameraY = scrollY;
  world.layoutChanged = true;
}

function windowResized(world: World) {
  // A different width moves everything on the page, so start over. A
  // different height alone (a phone's address bar sliding away) does not.
  const widthChanged = world.canvas.width !== document.documentElement.clientWidth;
  if (widthChanged) {
    resetWorld(world);
  }
  world.canvas.height = innerHeight;
  if (world.isTouchScreen.matches) {
    keepHoleOnScreen(world);
  }
  world.layoutChanged = true;
}

function mouseMoved(world: World, event: PointerEvent) {
  // Fingers and pens also send "pointer" events. Only a real mouse steers the hole.
  if (event.pointerType !== "mouse" || world.wantsLessMotion.matches) {
    return;
  }
  world.holeScreenX = event.clientX;
  world.holeScreenY = event.clientY;
  world.mouseOnPage = true;
  world.mouseMovedAt = world.now;
  // When the hole next wanders, it picks a fresh spot instead of heading for a stale one.
  world.wanderPicksAgainAt = 0;
}

function mouseLeft(world: World) {
  world.mouseOnPage = false;
  world.charge = null;
  world.wanderPicksAgainAt = 0;
  delete world.scene.dataset.blackHoleActive;
}

// ---- Starting and stopping ----

// Starts the simulation. Returns a function that stops it and tidies up.
function startSimulation(scene: HTMLElement, canvas: HTMLCanvasElement, holeCanvas: HTMLCanvasElement) {
  const world = createWorld(scene, canvas, holeCanvas);
  if (!world) {
    return;
  }
  findAvatar(world);
  resetWorld(world);
  pauseOrResume(world);

  // Each of these is a tiny function that passes the world along. They have
  // names so that the very same function can be removed again when stopping.
  const onScroll = () => pageScrolled(world);
  const onResize = () => windowResized(world);
  const onMouseMove = (event: PointerEvent) => mouseMoved(world, event);
  const onPointerDown = (event: PointerEvent) => startSpaceCharge(world, event);
  const onPointerUp = () => releaseSpaceCharge(world);
  const onPointerCancel = () => {
    world.charge = null;
  };
  const onKeyDown = (event: KeyboardEvent) => handleSpaceKeyDown(world, event);
  const onKeyUp = (event: KeyboardEvent) => handleSpaceKeyUp(world, event);
  const onMouseLeave = () => mouseLeft(world);
  // The browser sends "pointerout" for every element the mouse leaves. Only
  // one with nowhere to go next (no relatedTarget) means it left the window.
  const onPointerOut = (event: PointerEvent) => {
    if (!world.isTouchScreen.matches && !event.relatedTarget) {
      mouseLeft(world);
    }
  };
  const onVisibilityChange = () => pauseOrResume(world);
  const onMotionSettingChange = () => {
    resetWorld(world);
    pauseOrResume(world);
  };
  const onLayoutMayHaveChanged = () => {
    world.layoutChanged = true;
  };

  // Tells us when the page's content changes size...
  const sizeWatcher = new ResizeObserver(() => {
    world.layoutChanged = true;
    world.pageHeight = scene.offsetHeight;
  });
  sizeWatcher.observe(scene);
  // ...and when anything is added to, removed from or rewritten on the page
  // (the blog box on the home page swaps its words every few seconds).
  const contentWatcher = new MutationObserver(() => {
    world.textChanged = true;
    world.layoutChanged = true;
  });
  contentWatcher.observe(scene, { childList: true, subtree: true, characterData: true });

  // A CSS animation finishing, or a font arriving, can also move things.
  scene.addEventListener("animationend", onLayoutMayHaveChanged);
  document.fonts.addEventListener("loadingdone", onLayoutMayHaveChanged);
  document.addEventListener("visibilitychange", onVisibilityChange);
  world.wantsLessMotion.addEventListener("change", onMotionSettingChange);
  // "passive" promises the browser these handlers will not block scrolling, which keeps scrolling smooth.
  window.addEventListener("pointermove", onMouseMove, { passive: true });
  window.addEventListener("pointerdown", onPointerDown, { passive: true });
  window.addEventListener("pointerup", onPointerUp, { passive: true });
  window.addEventListener("pointercancel", onPointerCancel, { passive: true });
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("pointerout", onPointerOut);
  window.addEventListener("blur", onMouseLeave);
  window.addEventListener("resize", onResize);
  window.addEventListener("scroll", onScroll, { passive: true });
  const stopThemeWatch = observeCosmosTheme((nextTheme) => {
    world.cosmosTheme = nextTheme;
    world.paintedSwirlStep = -1;
  });
  const stopCommandWatch = observeObservatoryCommand((action) => {
    handleObservatoryCommand(world, action);
  });

  // Stopping: undo everything above, and put the page back as it was.
  return () => {
    cancelAnimationFrame(world.bookedFrame);
    stopThemeWatch();
    stopCommandWatch();
    sizeWatcher.disconnect();
    contentWatcher.disconnect();
    scene.removeEventListener("animationend", onLayoutMayHaveChanged);
    document.fonts.removeEventListener("loadingdone", onLayoutMayHaveChanged);
    document.removeEventListener("visibilitychange", onVisibilityChange);
    world.wantsLessMotion.removeEventListener("change", onMotionSettingChange);
    window.removeEventListener("pointermove", onMouseMove);
    window.removeEventListener("pointerdown", onPointerDown);
    window.removeEventListener("pointerup", onPointerUp);
    window.removeEventListener("pointercancel", onPointerCancel);
    window.removeEventListener("keydown", onKeyDown);
    window.removeEventListener("keyup", onKeyUp);
    window.removeEventListener("pointerout", onPointerOut);
    window.removeEventListener("blur", onMouseLeave);
    window.removeEventListener("resize", onResize);
    window.removeEventListener("scroll", onScroll);
    holeOnScreen.ringRadius = 0;
    delete scene.dataset.blackHoleActive;
    unbendText(world);
    restAvatar(world);
    resetPlanetElements(world);
  };
}

// The two pictures the simulation draws on. Everything else it moves already
// exists on the page.
export function SpaceSimulation() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const holeCanvasRef = useRef<HTMLCanvasElement>(null);

  // Defers heavy simulation bootstrap (sprite sheet painting, layout reads, rAF loop)
  // until after first paint so initial hero paint and LCP stay unobstructed.
  useEffect(() => {
    const canvas = canvasRef.current;
    const holeCanvas = holeCanvasRef.current;
    // Scene.tsx marks the element that wraps the whole page with data-space-scene.
    const scene = canvas?.closest<HTMLElement>("[data-space-scene]");
    if (!canvas || !holeCanvas || !scene) {
      return;
    }
    let stopSimulation: (() => void) | undefined;
    const cancelStart = scheduleIdle(() => {
      stopSimulation = startSimulation(scene, canvas, holeCanvas);
    }, 150);
    return () => {
      cancelStart();
      if (stopSimulation) {
        stopSimulation();
      }
    };
  }, []);

  return (
    <>
      {/* Screen-sized: comets, UFOs, missiles, sparks and torn planets. */}
      <canvas ref={canvasRef} className={styles.space} aria-hidden="true" />
      {/* The black hole, on a small picture of its own that is slid to wherever the hole is. */}
      <canvas ref={holeCanvasRef} width={HOLE_PICTURE_WIDTH} height={HOLE_PICTURE_HEIGHT} className={styles.blackHole} aria-hidden="true" />
    </>
  );
}
