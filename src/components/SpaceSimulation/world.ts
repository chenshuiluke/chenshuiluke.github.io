// The "world": everything in the space animation that changes from one
// moment to the next, kept together in one object.
//
// Every function in this folder is handed the world and reads or changes it.
// So if you want to know what the animation can possibly remember, it is all
// on this page. Nothing is hidden anywhere else.
//
// Two rules about the numbers in here:
//   - Positions are pixels from the top left of the whole PAGE, not of the
//     screen. Scrolling does not move anything: it only changes `cameraY`,
//     which says how far down the page the screen is looking.
//     (Names that say "screen", like holeScreenX, are the exception.)
//   - Times are in seconds. `now` counts the seconds the animation has run.
import type { SwallowedPiece } from "@/lib/black-hole-art";
import { HOLE_PICTURE_HEIGHT, HOLE_PICTURE_WIDTH } from "@/lib/black-hole-art";
import { START_RADIUS, type BlackHole } from "@/lib/black-hole";
import type { Comet } from "@/lib/comets";
import { readCosmosTheme, type CosmosTheme } from "@/lib/cosmos-theme";
import type { Body } from "@/lib/gravity";
import type { Missile } from "@/lib/missiles";
import type { View } from "@/lib/screen";
import type { ChargeState, Shockwave } from "@/lib/shockwaves";
import type { TornPlanet } from "@/lib/torn-planet";
import { createUfoSheet } from "@/lib/ufo-art";
import type { Ufo } from "@/lib/ufos";

// One of the planets on the page. The planet you see is an ordinary page
// element; the simulation moves it about (see planets.ts).
export type Planet = {
  element: HTMLElement; // The [data-planet] element.
  picture: HTMLCanvasElement | null; // Its turning picture, copied when the planet is torn apart.
  body: Body; // Where gravity says it is. This is what really moves.
  diameter: number; // pixels
  hideBeyond: number; // Further off screen than this many pixels, the element is hidden.
  sparkColor: string; // The colour of the sparks it throws off near the hole.
  homeX: number; // Where the page's layout puts the element's centre...
  homeY: number;
  shiftX: number; // ...and how far the simulation has moved it from there, to sit on `body`.
  shiftY: number;
  isShown: boolean; // The element is visible right now.
  isTorn: boolean; // The hole has torn it apart. Its slices are in `tornPlanets`.
  tornAt: number; // When that happened.
  returnsIn: number; // Seconds until it flies back in from off screen. Zero or less while it is in play.
};

// A spark: a small square of light thrown off something the hole is stretching or eating.
export type Spark = Body & {
  secondsLeft: number; // Until it goes out.
  color: string;
  size: number; // pixels
};

// A word that leans toward the hole.
export type Word = {
  element: HTMLElement; // The [data-hole-text] element.
  x: number; // The middle of the word when nothing is bending it...
  y: number;
  shiftX: number; // ...how far it is leaning from there right now...
  shiftY: number;
  scale: number; // ...and how much it has swollen: 1 is its normal size.
  shownTransform: string; // The CSS last written to the element, to avoid writing the same thing again.
};

// The parts of the avatar that the simulation moves. See avatar-camera.ts and
// src/components/Avatar/Avatar.tsx, which labels each part with a data- attribute.
export type AvatarParts = {
  whole: HTMLElement;
  pose: HTMLElement; // The part that is flipped to face right and leaned back or forward.
  usualPicture: HTMLElement; // Him facing the front.
  aimedPictures: HTMLElement[]; // Him with the camera aimed up or down. One is shown in place of the usual picture.
  eyes: SVGElement; // The drawing of his eyes, laid over the picture.
  pupils: SVGElement[]; // The two pupils inside it, which follow the hole.
  flash: HTMLElement; // The camera's flash.
};

export type World = {
  // ---- The page ----
  scene: HTMLElement; // The element wrapping the whole page.
  canvas: HTMLCanvasElement; // The screen-sized picture that comets, UFOs, sparks and torn planets are drawn on...
  context: CanvasRenderingContext2D; // ...and its drawing commands.
  holeCanvas: HTMLCanvasElement; // The black hole's own small picture, which is slid round the screen...
  holeContext: CanvasRenderingContext2D;
  holeImage: ImageData; // ...and its pixels, before they are put on that picture.
  wantsLessMotion: MediaQueryList; // The visitor has asked their device for less motion. `.matches` is true or false.
  isTouchScreen: MediaQueryList; // The device has no mouse.
  cosmosTheme: CosmosTheme; // Active data-cosmos theme for theme-reactive palettes.

  // ---- The clock ----
  bookedFrame: number; // The number the browser gave for the next frame it will call. Used to cancel it.
  lastFrameAt: number; // When the previous frame ran, by the browser's clock in milliseconds. Zero just after a pause.
  now: number; // Seconds the animation has run.
  secondsOwed: number; // Time that has passed but has not been simulated yet (see frame() in SpaceSimulation.tsx).

  // ---- The camera and the page's layout ----
  cameraY: number; // How far the page is scrolled, in pixels.
  pageHeight: number; // pixels
  layoutChanged: boolean; // Things on the page may have moved: measure them again.
  textChanged: boolean; // Words were added or removed: find them again.

  // ---- The black hole ----
  hole: BlackHole; // Where it is on the page and how big.
  holeScreenX: number; // Where it is on the screen.
  holeScreenY: number;
  mouseOnPage: boolean;
  mouseMovedAt: number;
  wanderToX: number; // When nobody is steering it, the hole drifts toward this spot on the screen...
  wanderToY: number;
  wanderPicksAgainAt: number; // ...and picks a new spot at this time.
  shownRadius: number; // The size it is drawn at. Follows hole.radius smoothly, so growth is not a sudden jump.
  missileHitAt: number; // When a missile last hit it.
  ateAt: number; // When it last swallowed something. Its disk flares for a moment afterward.
  mealSize: number; // How bright that flare is: 1 for a planet, less for small things.
  // What the hole's picture currently shows. It is only repainted when one of these would change.
  paintedSwirlStep: number;
  paintedSize: number;
  paintedHitStep: number;
  paintedPiecesStep: number;

  // ---- Things in space ----
  planets: Planet[];
  comets: Comet[];
  cometScale: number; // Comets are drawn smaller on phones: 1 is full size.
  ufos: Ufo[];
  ufoSheet: HTMLCanvasElement; // Every UFO picture (see ufo-art.ts).
  missiles: Missile[];
  nextMissileAt: number; // No UFO fires before this time.
  tornPlanets: TornPlanet[];
  swallowedPieces: SwallowedPiece[]; // Strips of swallowed things, circling into the hole.
  sparks: Spark[];
  sparksThrownAt: number; // When stretched things last threw sparks.
  shockwaves: Shockwave[]; // Expanding gravity ripples emitted when clicking open space.
  charge: ChargeState | null; // Active Hold-to-Charge Singularity Nova, if holding empty space.
  overdriveUntil: number; // Seconds until Plus Ultra overdrive flare ends.

  // ---- The avatar ----
  avatar: AvatarParts | null; // null on pages without him.
  faceX: number; // Where his face is on the page.
  faceY: number;
  isFacingRight: boolean; // His picture faces left. To photograph something on his right he is flipped.
  isWorried: boolean; // The hole is close to him.
  shownGaze: string; // The pupils' position last written to the page, to avoid writing the same thing again.
  nextCandidPhotoAt: number; // When he will next photograph something that is just passing by.
  flashAt: number; // When the photo he is lining up will be taken. Infinity means "none lined up".
  lowerCameraAt: number; // When he turns back to face the front.

  // ---- Bending text ----
  words: Word[];
};

// Makes a new world with everything at its starting value.
// Returns null in the very rare case that the browser cannot draw on a canvas.
// (This function is long, but it is only a list: one starting value for each field above.)
// eslint-disable-next-line max-lines-per-function
export function createWorld(scene: HTMLElement, canvas: HTMLCanvasElement, holeCanvas: HTMLCanvasElement): World | null {
  const context = canvas.getContext("2d");
  const holeContext = holeCanvas.getContext("2d");
  if (!context || !holeContext) {
    return null;
  }
  return {
    scene,
    canvas,
    context,
    holeCanvas,
    holeContext,
    holeImage: holeContext.createImageData(HOLE_PICTURE_WIDTH, HOLE_PICTURE_HEIGHT),
    wantsLessMotion: matchMedia("(prefers-reduced-motion: reduce)"),
    isTouchScreen: matchMedia("(hover: none), (pointer: coarse)"),
    cosmosTheme: readCosmosTheme(),

    bookedFrame: 0,
    lastFrameAt: 0,
    now: 0,
    secondsOwed: 0,

    cameraY: scrollY,
    pageHeight: 0,
    layoutChanged: true,
    textChanged: true,

    hole: { x: 0, y: 0, radius: START_RADIUS },
    // The hole starts toward the upper right of the screen.
    holeScreenX: document.documentElement.clientWidth * 0.65,
    holeScreenY: innerHeight * 0.4,
    mouseOnPage: false,
    mouseMovedAt: 0,
    wanderToX: 0,
    wanderToY: 0,
    wanderPicksAgainAt: 0,
    shownRadius: START_RADIUS,
    // -Infinity means "never", so the hit flash and the flare start off finished.
    missileHitAt: -Infinity,
    ateAt: -Infinity,
    mealSize: 0,
    // -1 matches nothing, so the first frame always paints.
    paintedSwirlStep: -1,
    paintedSize: -1,
    paintedHitStep: -1,
    paintedPiecesStep: -1,

    planets: [],
    comets: [],
    cometScale: 1,
    ufos: [],
    ufoSheet: createUfoSheet(),
    missiles: [],
    nextMissileAt: 0,
    tornPlanets: [],
    swallowedPieces: [],
    sparks: [],
    sparksThrownAt: 0,
    shockwaves: [],
    charge: null,
    overdriveUntil: -Infinity,

    avatar: null,
    faceX: 0,
    faceY: 0,
    isFacingRight: false,
    isWorried: false,
    shownGaze: "",
    nextCandidPhotoAt: 6,
    flashAt: Infinity,
    lowerCameraAt: Infinity,

    words: [],
  };
}

// The part of the page that is on screen right now.
export function currentView(world: World): View {
  return {
    left: 0,
    top: world.cameraY,
    right: world.canvas.width,
    bottom: world.cameraY + world.canvas.height,
  };
}
