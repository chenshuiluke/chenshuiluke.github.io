// The black hole's rules: what it pulls on, what it swallows, how it
// stretches things that come near, and how it bends the light of what is
// behind it.
//
// This file only does sums. Drawing the hole is in black-hole-art.ts, and
// moving it round the screen is in
// src/components/SpaceSimulation/move-black-hole.ts.
//
// In this file, top to bottom:
//   1. The hole and its size       BlackHole, growBlackHole, shrinkBlackHole
//   2. Pulling things in           pullTowardHole, passedThroughHole
//   3. Stretching nearby things    stretchNearHole
//   4. Bending light               holeOnScreen, whereLightCameFrom, bendStar
//
// None of this is real physics except the light-bending formula. The numbers
// are chosen to look good.
import { easeInOut, keepBetween } from "./pixel-art";
import type { Body } from "./gravity";

// ---- 1. The hole and its size ----

export type BlackHole = {
  x: number; // Where it is, in pixels from the left of the page...
  y: number; // ...and from the top of the page.
  // Anything that comes within this many pixels of the centre is swallowed.
  // The hole is drawn bigger than this: see shadowSizeFor in black-hole-art.ts.
  radius: number;
};

export const START_RADIUS = 9; // pixels
const LARGEST_RADIUS = 26; // pixels
const SMALLEST_RADIUS = 4; // pixels
const SMALLEST_GROWTH = 1.2; // Even a spark of a meal grows the hole by this many pixels.
const GROWTH_PER_MASS = 0.55;
const SHRINK_PER_MISSILE = 0.92; // A missile hit leaves the hole 92% of its size.

// Swallowing something makes the hole bigger. Heavier things make it grow more.
export function growBlackHole(hole: BlackHole, mass: number) {
  // The cube root makes growth level off: something eight times as heavy only grows it twice as much.
  const growth = Math.max(SMALLEST_GROWTH, Math.cbrt(Math.max(0, mass)) * GROWTH_PER_MASS);
  hole.radius = Math.min(LARGEST_RADIUS, hole.radius + growth);
}

// A UFO's missile hitting the hole makes it a little smaller.
export function shrinkBlackHole(hole: BlackHole) {
  hole.radius = Math.max(SMALLEST_RADIUS, hole.radius * SHRINK_PER_MISSILE);
}

// ---- 2. Pulling things in ----

const PULL_STRENGTH = 60_000_000; // Bigger means a harder pull.
const PULL_REACH = 320; // Beyond this many pixels (plus a little for a bigger hole) there is no pull at all.
const PULL_REACH_PER_RADIUS = 4;
// The pull strength above is right for a hole of this radius. Bigger holes pull harder, in proportion.
const USUAL_RADIUS = 18; // pixels
// The pull is worked out as if nothing were ever closer than this, so it cannot become enormous.
const CLOSEST_DISTANCE = 40; // pixels
// Close to the hole, things are also slowed down, as if moving through syrup.
// That is what lets the hole catch something instead of slinging it past.
const SYRUP_REACH = 120; // pixels
const SYRUP_STRENGTH = 1.8;
const TOP_SPEED = 1500; // Nothing the hole pulls goes faster than this, in pixels per second.

// Changes a body's speed as the hole pulls on it for `seconds`.
// It does not move the body: whoever calls this does that.
export function pullTowardHole(body: Body, hole: BlackHole, seconds: number) {
  const gapX = hole.x - body.x;
  const gapY = hole.y - body.y;
  const distance = Math.hypot(gapX, gapY);
  // 1 at the hole, fading steadily to 0 at the edge of its reach.
  const reach = PULL_REACH + hole.radius * PULL_REACH_PER_RADIUS;
  const nearness = Math.max(0, 1 - distance / reach);
  if (nearness === 0) {
    return;
  }
  const sizeBoost = hole.radius / USUAL_RADIUS;
  // The same shape of formula as ordinary gravity: see pullOnEachBody in gravity.ts.
  const strength = PULL_STRENGTH * nearness * sizeBoost / (distance * distance + CLOSEST_DISTANCE ** 2) ** 1.5;
  // 1 means no slowing. Closer to the hole it drops below 1, and the speed is multiplied by it.
  const depthInSyrup = Math.max(0, 1 - distance / SYRUP_REACH);
  const slowing = Math.exp(-depthInSyrup * SYRUP_STRENGTH * seconds);
  body.speedX = (body.speedX + gapX * strength * seconds) * slowing;
  body.speedY = (body.speedY + gapY * strength * seconds) * slowing;

  const speed = Math.hypot(body.speedX, body.speedY);
  if (speed > TOP_SPEED) {
    body.speedX *= TOP_SPEED / speed;
    body.speedY *= TOP_SPEED / speed;
  }
}

// Has the body just fallen into the hole? Give the place it was a moment ago
// (fromX, fromY); the body itself holds where it is now.
//
// Checking only where it is now would miss a fast body that jumped clean over
// the hole between one moment and the next. So this finds the point on the
// straight line between the two places that passes nearest the hole, and
// checks that point instead.
export function passedThroughHole(fromX: number, fromY: number, body: Body, hole: BlackHole) {
  const stepX = body.x - fromX;
  const stepY = body.y - fromY;
  const stepLengthSquared = stepX * stepX + stepY * stepY;
  // How far along the step the nearest point is: 0 at the start, 1 at the end.
  let nearestAlong = 0;
  if (stepLengthSquared > 0) {
    const along = ((hole.x - fromX) * stepX + (hole.y - fromY) * stepY) / stepLengthSquared;
    nearestAlong = keepBetween(along, 0, 1);
  }
  const nearestX = fromX + stepX * nearestAlong;
  const nearestY = fromY + stepY * nearestAlong;
  return Math.hypot(nearestX - hole.x, nearestY - hole.y) < hole.radius;
}

// ---- 3. Stretching nearby things ----

// The hole starts to stretch things this many pixels from its edge (plus a little for a bigger hole).
const STRETCH_REACH = 65;
const STRETCH_REACH_PER_RADIUS = 2;

// How the hole pulls a nearby thing out of shape. The side nearer the hole is
// pulled harder than the far side, so the thing is stretched into a streak
// pointing at the hole. (Astronomers call it "spaghettification".)
//
// `bodyRadius` is how big the thing is, so that its near edge is what counts.
// The answer:
//   amount        0 for untouched, rising to 1 at the hole's edge
//   angleDegrees  the direction of the hole, to stretch along
//   stretch       how many times longer it is along that direction (1 = unchanged)
//   squeeze       how many times thinner it is across it (1 = unchanged)
//   opacity       1 for solid, fading toward 0 as it reaches the hole
export function stretchNearHole(body: Body, hole: BlackHole, bodyRadius: number) {
  const gapX = hole.x - body.x;
  const gapY = hole.y - body.y;
  const edgeToCentre = Math.max(0, Math.hypot(gapX, gapY) - bodyRadius);
  const edgeToEdge = Math.max(0, edgeToCentre - hole.radius);
  const reach = STRETCH_REACH + hole.radius * STRETCH_REACH_PER_RADIUS;
  const amount = Math.max(0, 1 - edgeToEdge / reach);
  return {
    amount,
    angleDegrees: Math.atan2(gapY, gapX) * 180 / Math.PI,
    // Raising `amount` to a power keeps the effect slight until the thing is close.
    stretch: 1 + 5 * amount ** 3,
    squeeze: 1 / (1 + 5 * amount ** 2),
    opacity: 1 - amount * Math.max(0, 1 - edgeToCentre / STRETCH_REACH),
  };
}

// ---- 4. Bending light ----
//
// A black hole's gravity bends light that passes it. So when we look past
// one, everything behind it appears pushed outward, away from the hole, and
// smeared into arcs round it. Something exactly behind the hole appears as a
// ring of light: that ring's size is `ringRadius` below.
//
// Two files draw things behind the hole: pixel-sky.ts (the clouds) and
// Sky.tsx (the stars). Both use the functions here so they bend alike.

// Where the hole is on the screen right now, in pixels from the screen's top left.
// SpaceSimulation writes this every frame (see draw-black-hole.ts); the sky reads it.
export const holeOnScreen = {
  x: 0,
  y: 0,
  shadowRadius: 0, // The size of the dark centre, in screen pixels.
  // Light from straight behind the hole appears in a ring this far out.
  // Zero while the animation is paused, which means "bend nothing".
  ringRadius: 0,
};

const LONGEST_BENDING_REACH = 190; // pixels

// Further than this many pixels from the hole, nothing is bent.
export function bendingReach() {
  return Math.min(holeOnScreen.ringRadius * 4.5, LONGEST_BENDING_REACH);
}

// How much of the true bending to apply `distance` pixels from the hole:
// all of it (1) near the hole, easing to none (0) at bendingReach. Real
// bending never quite stops, but fading it out means there is no visible edge
// where the bent sky meets the unbent sky.
function bendingStrength(distance: number) {
  const fullStrengthUntil = holeOnScreen.ringRadius * 1.2;
  const progress = (distance - fullStrengthUntil) / (bendingReach() - fullStrengthUntil);
  return 1 - easeInOut(progress);
}

// We see some light `seenDistance` pixels from the hole. How far from the
// hole was the thing that sent it? Always nearer than it looks.
//
// A negative answer means the thing is on the far side of the hole: its light
// was bent all the way round.
//
// The formula is the real one for light passing a single heavy object:
//     true distance = seen distance - (ring radius squared / seen distance)
// For example, with a ring radius of 20: light seen 40 pixels out really came
// from 40 - 400/40 = 30 pixels out. Light seen exactly on the ring (20) came
// from 20 - 400/20 = 0: dead centre behind the hole.
export function whereLightCameFrom(seenDistance: number) {
  const bend = holeOnScreen.ringRadius ** 2 / seenDistance;
  return seenDistance - bend * bendingStrength(seenDistance);
}

// The same thing the other way round, for one star. Give the star's true
// place on screen; get back where it appears, and how.
//   x, y              where it appears
//   stretch           how many times it is smeared out round the hole (1 = not at all)
//   aroundX, aroundY  the direction of the smear: an arrow one pixel long, pointing round the hole
//   ghostBrightness   bent light also makes a faint second picture of the star on the
//   ghostX, ghostY    opposite side of the hole. This is its brightness (0 = none) and place.
export function bendStar(x: number, y: number) {
  const ringRadius = holeOnScreen.ringRadius;
  const gapX = x - holeOnScreen.x;
  const gapY = y - holeOnScreen.y;
  const distance = Math.hypot(gapX, gapY) || 1;
  if (ringRadius === 0 || distance > bendingReach()) {
    return { x, y, stretch: 1, aroundX: 0, aroundY: 0, ghostBrightness: 0, ghostX: 0, ghostY: 0 };
  }
  // whereLightCameFrom's formula, solved for the seen distance instead of the true one.
  const fullyBent = (distance + Math.sqrt(distance * distance + 4 * ringRadius * ringRadius)) / 2;
  const seenDistance = distance + (fullyBent - distance) * bendingStrength(distance);
  // The ghost sits this far from the hole, on the other side.
  const ghostDistance = fullyBent - distance;
  // An arrow one pixel long pointing from the hole to the star.
  const outwardX = gapX / distance;
  const outwardY = gapY / distance;
  // The ghost is only bright for stars almost directly behind the hole.
  const GHOST_REACH = ringRadius * 2.5;
  const ghostBrightness = distance < GHOST_REACH ? 0.5 * (1 - distance / GHOST_REACH) : 0;
  return {
    x: holeOnScreen.x + outwardX * seenDistance,
    y: holeOnScreen.y + outwardY * seenDistance,
    stretch: seenDistance / distance,
    aroundX: -outwardY,
    aroundY: outwardX,
    ghostBrightness,
    ghostX: holeOnScreen.x - outwardX * ghostDistance,
    ghostY: holeOnScreen.y - outwardY * ghostDistance,
  };
}
