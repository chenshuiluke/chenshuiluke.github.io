// Moves the black hole round the screen.
//
// On a computer the hole follows the mouse. If the mouse leaves the page or
// stays still for a few seconds, the hole starts wandering by itself: it
// drifts toward a random spot, and every few seconds picks a new one. On a
// touch screen, which has no mouse, it always wanders.
//
// This file also tells two other parts of the site where the hole is:
//   - the sky, which bends the stars and clouds round it (holeOnScreen in src/lib/black-hole.ts)
//   - the CSS, which hides the mouse pointer and brings the hole in front of
//     the page's words while the mouse is steering it (data-black-hole-active)
import { holeOnScreen } from "@/lib/black-hole";
import { SCREEN_PIXELS_PER_HOLE_PIXEL, shadowSizeFor } from "@/lib/black-hole-art";
import { keepBetween } from "@/lib/pixel-art";
import type { World } from "./world";

const MOUSE_IDLE_SECONDS = 4; // A mouse that stays still this long lets the hole wander.
const SECONDS_BETWEEN_WANDER_SPOTS = 5;
const WANDER_SPEED = 65; // The fastest it drifts, in pixels per second.
// How eagerly it closes on the spot it is drifting to. Smaller is lazier.
const WANDER_EAGERNESS = 0.7;
// Wander spots are picked in the middle of the screen: no nearer an edge than this share of its size.
const WANDER_EDGE_MARGIN = 0.15;
// How fast the drawn size catches up with the real size when the hole grows or shrinks. Bigger is snappier.
const GROWTH_QUICKNESS = 7;
// The ring where light from straight behind the hole appears is this many times the size of the shadow.
const RING_SIZE = 1.8;

// Is the visitor's mouse steering the hole right now?
export function isMouseSteering(world: World) {
  if (world.isTouchScreen.matches || !world.mouseOnPage) {
    return false;
  }
  return world.now - world.mouseMovedAt <= MOUSE_IDLE_SECONDS;
}

// How strongly the hole wanders: 0 while the mouse is steering it, and 1 when
// it is fully on its own. When the mouse goes still, this rises from 0 to 1
// over one second, so the hole sets off gently instead of lurching.
function wanderStrength(world: World) {
  if (world.isTouchScreen.matches || !world.mouseOnPage) {
    return 1;
  }
  const secondsIdle = world.now - world.mouseMovedAt - MOUSE_IDLE_SECONDS;
  return keepBetween(secondsIdle, 0, 1);
}

// Picks a new random spot on the screen for the hole to drift toward.
function pickWanderSpot(world: World) {
  const usableShare = 1 - WANDER_EDGE_MARGIN * 2;
  world.wanderToX = world.canvas.width * (WANDER_EDGE_MARGIN + Math.random() * usableShare);
  world.wanderToY = world.canvas.height * (WANDER_EDGE_MARGIN + Math.random() * usableShare);
  world.wanderPicksAgainAt = world.now + SECONDS_BETWEEN_WANDER_SPOTS;
}

// Runs every frame. `secondsPassed` is the time since the last frame.
export function moveBlackHole(world: World, secondsPassed: number) {
  const strength = wanderStrength(world);
  if (strength > 0) {
    if (world.now >= world.wanderPicksAgainAt) {
      pickWanderSpot(world);
    }
    const gapX = world.wanderToX - world.holeScreenX;
    const gapY = world.wanderToY - world.holeScreenY;
    const distance = Math.hypot(gapX, gapY) || 1;
    // Cover a share of the remaining distance each frame, which glides to a
    // stop as it arrives, but never faster than WANDER_SPEED.
    const eagerShare = 1 - Math.exp(-secondsPassed * WANDER_EAGERNESS);
    const fastestShare = WANDER_SPEED * secondsPassed / distance;
    const share = Math.min(eagerShare, fastestShare) * strength;
    world.holeScreenX += gapX * share;
    world.holeScreenY += gapY * share;
  }
  // (While the mouse is steering, the mouse handler in SpaceSimulation.tsx sets holeScreenX and holeScreenY.)

  // The hole's place on the page is its place on the screen plus how far the page is scrolled.
  world.hole.x = world.holeScreenX;
  world.hole.y = world.holeScreenY + world.cameraY;

  // The drawn size glides toward the real size.
  world.shownRadius += (world.hole.radius - world.shownRadius) * (1 - Math.exp(-secondsPassed * GROWTH_QUICKNESS));

  // Tell the sky where the hole is, so it can bend what is behind it.
  const shadowOnScreen = shadowSizeFor(world.shownRadius) * SCREEN_PIXELS_PER_HOLE_PIXEL;
  holeOnScreen.x = world.holeScreenX;
  holeOnScreen.y = world.holeScreenY;
  holeOnScreen.shadowRadius = shadowOnScreen;
  holeOnScreen.ringRadius = shadowOnScreen * RING_SIZE;

  // Tell the CSS whether the mouse is steering.
  const steering = String(isMouseSteering(world));
  if (world.scene.dataset.blackHoleActive !== steering) {
    world.scene.dataset.blackHoleActive = steering;
  }
}

// Keeps a wandering hole on screen after the screen changes size (for example when a phone is turned).
export function keepHoleOnScreen(world: World) {
  const lowestX = world.canvas.width * WANDER_EDGE_MARGIN;
  const highestX = world.canvas.width * (1 - WANDER_EDGE_MARGIN);
  const lowestY = world.canvas.height * WANDER_EDGE_MARGIN;
  const highestY = world.canvas.height * (1 - WANDER_EDGE_MARGIN);
  world.holeScreenX = keepBetween(world.holeScreenX, lowestX, highestX);
  world.holeScreenY = keepBetween(world.holeScreenY, lowestY, highestY);
  // Pick a new spot straight away.
  world.wanderPicksAgainAt = 0;
}
