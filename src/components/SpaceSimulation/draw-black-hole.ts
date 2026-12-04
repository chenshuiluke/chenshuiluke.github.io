// Shows the black hole: slides its small picture to where the hole is, and
// repaints the picture when it needs to change.
//
// The painting itself is in src/lib/black-hole-art.ts. Repainting is the most
// expensive thing the hole does, and most frames nothing about the picture
// has changed. So this file numbers the "steps" of everything that animates
// (the swirl, the flare, the hit flash, the circling pieces) and only
// repaints when one of those numbers is different from last time.
import {
  drawMissileHit, drawSwallowedPieces, HOLE_PICTURE_HEIGHT, HOLE_PICTURE_WIDTH, paintBlackHole,
  SCREEN_PIXELS_PER_HOLE_PIXEL, SECONDS_OF_HIT_FLASH, shadowSizeFor,
} from "@/lib/black-hole-art";
import type { World } from "./world";

// ---- The shake when a missile hits ----
const SECONDS_OF_SHAKE = 0.45;
const SHAKE_ACROSS = 5; // The furthest it jolts sideways, in pixels...
const SHAKE_DOWN = 3; // ...and up and down.

// ---- The flare after a meal ----
const SECONDS_OF_FLARE = 1.1;

// ---- How often each animation moves to its next step ----
const SWIRL_STEPS_PER_SECOND = 12;
const SWIRL_STEPS = 16; // Steps in one full loop of the swirl.
const FLARE_STEPS_PER_SECOND = 24;
// Flare steps are numbered from here up, so that a flare step can never be
// mistaken for one of the swirl's steps (which are 0 to 15).
const FIRST_FLARE_STEP = 100;
const HIT_STEPS_PER_SECOND = 18;
const PIECE_STEPS_PER_SECOND = 30;
const NOTHING_TO_SHOW = -1;

// Slides the hole's picture so that its centre is on the hole. A missile hit jolts it about for a moment.
function placeHolePicture(world: World, secondsSinceHit: number) {
  let shakeX = 0;
  let shakeY = 0;
  // 1 at the moment of the hit, fading to 0.
  const shakeStrength = Math.max(0, 1 - secondsSinceHit / SECONDS_OF_SHAKE);
  if (shakeStrength > 0) {
    // Sine and cosine swing back and forth quickly as time passes; that is the jolting.
    shakeX = Math.round(Math.sin(secondsSinceHit * 45) * shakeStrength * SHAKE_ACROSS);
    shakeY = Math.round(Math.cos(secondsSinceHit * 36) * shakeStrength * SHAKE_DOWN);
  }
  const widthOnScreen = HOLE_PICTURE_WIDTH * SCREEN_PIXELS_PER_HOLE_PIXEL;
  const heightOnScreen = HOLE_PICTURE_HEIGHT * SCREEN_PIXELS_PER_HOLE_PIXEL;
  const left = Math.round(world.holeScreenX) - widthOnScreen / 2 + shakeX;
  const top = Math.round(world.holeScreenY) - heightOnScreen / 2 + shakeY;
  // translate3d lets the browser move the picture without redrawing anything else.
  world.holeCanvas.style.transform = `translate3d(${left}px, ${top}px, 0)`;
}

// Runs every frame.
export function drawBlackHole(world: World) {
  const secondsSinceHit = world.now - world.missileHitAt;
  placeHolePicture(world, secondsSinceHit);

  // The flare: full strength when the hole eats, fading over about a second,
  // or held bright and pulsing during Plus Ultra overdrive.
  const secondsSinceMeal = world.now - world.ateAt;
  let flare = 0;
  if (secondsSinceMeal < SECONDS_OF_FLARE) {
    flare = world.mealSize * (1 - secondsSinceMeal / SECONDS_OF_FLARE) ** 1.5;
  }
  if (world.now < world.overdriveUntil) {
    const overdrivePulse = 0.52 + Math.sin(world.now * 8) * 0.16;
    flare = Math.max(flare, overdrivePulse);
  }

  // Which step each animation is on right now.
  const swirlStep = Math.floor(world.now * SWIRL_STEPS_PER_SECOND) % SWIRL_STEPS;
  let pictureStep = swirlStep;
  if (flare > 0) {
    pictureStep = FIRST_FLARE_STEP + Math.floor(secondsSinceMeal * FLARE_STEPS_PER_SECOND);
  }
  const shadowRadius = shadowSizeFor(world.shownRadius);
  // The size in quarter pixels, so the picture is repainted for every quarter pixel of growth.
  const size = Math.round(shadowRadius * 4);
  let hitStep = NOTHING_TO_SHOW;
  if (secondsSinceHit < SECONDS_OF_HIT_FLASH) {
    hitStep = Math.floor(secondsSinceHit * HIT_STEPS_PER_SECOND);
  }
  let piecesStep = NOTHING_TO_SHOW;
  if (world.swallowedPieces.length > 0) {
    piecesStep = Math.floor(world.now * PIECE_STEPS_PER_SECOND);
  }

  // The picture has two parts. The hole and its disk are slow to paint, and
  // change only with the swirl, the flare and the hole's size. The swallowed
  // pieces and the hit flash are quick to draw, and change more often.
  const holeChanged = pictureStep !== world.paintedSwirlStep || size !== world.paintedSize;
  const extrasChanged = hitStep !== world.paintedHitStep || piecesStep !== world.paintedPiecesStep;
  if (!holeChanged && !extrasChanged) {
    return;
  }
  world.paintedSwirlStep = pictureStep;
  world.paintedSize = size;
  world.paintedHitStep = hitStep;
  world.paintedPiecesStep = piecesStep;

  // Repaint the hole only if it changed. Otherwise world.holeImage still holds the last painting of it.
  if (holeChanged) {
    paintBlackHole(world.holeImage.data, shadowRadius, swirlStep / SWIRL_STEPS, flare, world.cosmosTheme);
  }
  // Putting the hole on the picture wipes whatever was drawn over it last time. Then the quick parts go on top.
  world.holeContext.putImageData(world.holeImage, 0, 0);
  drawSwallowedPieces(world.holeContext, world.swallowedPieces, world.now, shadowRadius);
  drawMissileHit(world.holeContext, secondsSinceHit, shadowRadius);
}
