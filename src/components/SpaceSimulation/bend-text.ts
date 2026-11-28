// Words near the black hole lean toward it and swell slightly, as if its
// gravity were tugging at the page.
//
// Any element labelled data-hole-text takes part. GravityText.tsx wraps each
// word of a sentence in one, and a few components label a piece by hand.
// Scene.module.css makes those elements able to move.
//
// In this file, top to bottom:
//   findWords      collects the labelled elements
//   measureWords   notes where each one sits when nothing is bending it
//   bendText       leans them, a little more or less each frame
//   unbendText     puts them all back
import type { BlackHole } from "@/lib/black-hole";
import type { Word, World } from "./world";

const LEAN_REACH = 240; // Words further than this many pixels from the hole are left alone.
const MOST_LEAN = 7; // A word right beside the hole leans about this many pixels toward it.
const MOST_SWELL = 0.055; // ...and grows by this share of its size (5.5%).
// Stops a word that is almost on top of the hole from being flung about. Bigger is gentler.
const SOFTENING = 40; // pixels
// How fast a word moves toward where it should be. Bigger is snappier.
const QUICKNESS = 12;

// Collects every [data-hole-text] element on the page. Words that were
// already known keep what they remember, so nothing jumps.
export function findWords(world: World) {
  const known = new Map<HTMLElement, Word>();
  for (const word of world.words) {
    known.set(word.element, word);
  }
  const elements = world.scene.querySelectorAll<HTMLElement>("[data-hole-text]");
  world.words = [];
  for (const element of elements) {
    const existing = known.get(element);
    if (existing) {
      world.words.push(existing);
    } else {
      world.words.push({ element, x: 0, y: 0, shiftX: 0, shiftY: 0, scale: 1, shownTransform: "" });
    }
  }
  world.textChanged = false;
}

// Notes where the middle of each word sits when it is not being bent. The
// element has been moved by us, so our own shift is subtracted back out.
export function measureWords(world: World) {
  for (const word of world.words) {
    const box = word.element.getBoundingClientRect();
    word.x = box.x + box.width / 2 - word.shiftX;
    word.y = box.y + box.height / 2 - word.shiftY + world.cameraY;
  }
}

// How far a word at (x, y) should lean toward the hole, and how much it should swell.
function leanTowardHole(hole: BlackHole, x: number, y: number) {
  const gapX = hole.x - x;
  const gapY = hole.y - y;
  const distance = Math.hypot(gapX, gapY);
  // 1 at the hole, 0 at LEAN_REACH. Squaring it keeps the effect slight until the hole is close.
  const nearness = Math.max(0, 1 - distance / LEAN_REACH);
  const amount = nearness ** 2;
  return {
    shiftX: gapX / (distance + SOFTENING) * amount * MOST_LEAN,
    shiftY: gapY / (distance + SOFTENING) * amount * MOST_LEAN,
    scale: 1 + amount * MOST_SWELL,
  };
}

// Moves every word a step toward where it should be leaning. `secondsPassed` is the time since the last frame.
export function bendText(world: World, secondsPassed: number) {
  // The share of the remaining distance to cover this frame. Moving a share
  // of what is left, every frame, makes a smooth glide that slows as it arrives.
  const share = 1 - Math.exp(-secondsPassed * QUICKNESS);
  for (const word of world.words) {
    const wanted = leanTowardHole(world.hole, word.x, word.y);
    word.shiftX += (wanted.shiftX - word.shiftX) * share;
    word.shiftY += (wanted.shiftY - word.shiftY) * share;
    word.scale += (wanted.scale - word.scale) * share;

    // Close enough to its resting place counts as there: the style is removed altogether.
    const atRest = Math.abs(word.shiftX) + Math.abs(word.shiftY) < 0.05 && word.scale < 1.0005;
    let transform = "";
    if (!atRest) {
      transform = `translate(${word.shiftX.toFixed(2)}px, ${word.shiftY.toFixed(2)}px) scale(${word.scale.toFixed(3)})`;
    }
    if (transform !== word.shownTransform) {
      word.element.style.transform = transform;
      word.shownTransform = transform;
    }
  }
}

// Puts every word back exactly where the page had it.
export function unbendText(world: World) {
  for (const word of world.words) {
    word.element.style.transform = "";
    word.shiftX = 0;
    word.shiftY = 0;
    word.scale = 1;
    word.shownTransform = "";
  }
}
