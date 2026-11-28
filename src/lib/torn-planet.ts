// A planet being torn apart by the black hole.
//
// When a planet gets too close, its picture is cut into upright slices, like
// a loaf of bread, lined up along the line toward the hole. Each slice then
// falls into the hole by itself. The slices nearest the hole fall fastest, so
// the planet is drawn out into a long streak before it disappears.
//
// The simulation decides when to tear a planet (see step-physics.ts in
// src/components/SpaceSimulation/). This file does the tearing, moves the
// slices, and draws them.
import { passedThroughHole, pullTowardHole, type BlackHole } from "./black-hole";
import type { Body } from "./gravity";
import { createCanvas, keepBetween } from "./pixel-art";
import { PLANET_SIZE } from "./pixel-planets";

const SLICES = 16;
// A torn planet that has not been fully swallowed by now simply fades away.
export const SECONDS_TORN = 4;
// Each slice is drawn as this many narrow strips, so that it can taper along its length.
const STRIPS_PER_SLICE = 4;

// One slice. It moves like any other body, and remembers two things besides.
export type PlanetSlice = Body & {
  swallowed: boolean; // It has fallen into the hole.
  shownInRing: boolean; // It has been handed to the hole's ring of swallowed pieces (see step-physics.ts).
};

export type TornPlanet = {
  slices: PlanetSlice[]; // In order, from the side furthest from the hole to the side nearest it.
  picture: HTMLCanvasElement; // A copy of the planet as it looked when it tore.
  diameter: number; // How wide the planet was, in pixels.
  age: number; // Seconds since it tore.
  angleTowardHole: number; // The direction of the hole when it tore, in radians.
};

// Tears a planet into slices. `planetPicture` is the planet's own turning
// picture; a copy is taken, because that one keeps changing.
export function tearPlanet(body: Body, hole: BlackHole, diameter: number, planetPicture: HTMLCanvasElement): TornPlanet {
  const angleTowardHole = Math.atan2(hole.y - body.y, hole.x - body.x);
  const distanceToHole = Math.hypot(hole.x - body.x, hole.y - body.y);

  // The copy is turned so that the direction of the hole runs left to right
  // across it. Slice 0 is then simply its left edge, and so on across. When
  // the slices are drawn they are turned back, so the planet's surface does
  // not appear to jump at the moment it tears.
  const { canvas: picture, context } = createCanvas(PLANET_SIZE, PLANET_SIZE);
  context.imageSmoothingEnabled = false;
  context.translate(PLANET_SIZE / 2, PLANET_SIZE / 2);
  context.rotate(-angleTowardHole);
  context.drawImage(planetPicture, -PLANET_SIZE / 2, -PLANET_SIZE / 2, PLANET_SIZE, PLANET_SIZE);

  const slices: PlanetSlice[] = [];
  for (let i = 0; i < SLICES; i++) {
    // How far this slice's middle is from the planet's centre, toward the
    // hole: from minus half the diameter (far side) to plus half (near side).
    const towardHole = ((i + 0.5) / SLICES - 0.5) * diameter;
    slices.push({
      x: body.x + Math.cos(angleTowardHole) * towardHole,
      y: body.y + Math.sin(angleTowardHole) * towardHole,
      speedX: body.speedX,
      speedY: body.speedY,
      mass: 0,
      // A slice that is already inside the hole is swallowed from the start.
      swallowed: towardHole >= distanceToHole - hole.radius,
      shownInRing: false,
    });
  }
  return { slices, picture, diameter, age: 0, angleTowardHole };
}

// Moves every slice forward by `seconds` as the hole pulls it in.
export function moveTornPlanet(torn: TornPlanet, hole: BlackHole, seconds: number) {
  torn.age += seconds;
  for (const slice of torn.slices) {
    if (slice.swallowed) {
      continue;
    }
    const fromX = slice.x;
    const fromY = slice.y;
    pullTowardHole(slice, hole, seconds);
    slice.x += slice.speedX * seconds;
    slice.y += slice.speedY * seconds;
    slice.swallowed = passedThroughHole(fromX, fromY, slice, hole);
  }
}

// True once there is nothing left to draw: it has faded, or every slice has been swallowed.
export function isTornPlanetGone(torn: TornPlanet) {
  if (torn.age >= SECONDS_TORN) {
    return true;
  }
  for (const slice of torn.slices) {
    if (!slice.swallowed) {
      return false;
    }
  }
  return true;
}

// Draws what is left of the planet.
//
// Each surviving slice is drawn as a band stretched between the slice before
// it and the slice after it, so the bands join into one continuous streak
// however far apart the slices have been pulled.
export function drawTornPlanet(context: CanvasRenderingContext2D, torn: TornPlanet, hole: BlackHole) {
  context.save();
  context.imageSmoothingEnabled = false;
  for (let i = 0; i < torn.slices.length; i++) {
    if (!torn.slices[i].swallowed) {
      drawSlice(context, torn, i, hole);
    }
  }
  context.restore();
}

// Draws slice number `index` as a band from its "start" end (the end away from the hole) to its "end".
function drawSlice(context: CanvasRenderingContext2D, torn: TornPlanet, index: number, hole: BlackHole) {
  const slice = torn.slices[index];
  // The neighbours. Either can be missing (at the ends of the row) or already swallowed.
  const before: PlanetSlice | undefined = torn.slices[index - 1];
  const after: PlanetSlice | undefined = torn.slices[index + 1];
  const usualWidth = torn.diameter / torn.slices.length;

  // The direction this band runs: toward the next slice, or toward the hole if that one is gone.
  let direction = Math.atan2(hole.y - slice.y, hole.x - slice.x);
  if (after && !after.swallowed) {
    direction = Math.atan2(after.y - slice.y, after.x - slice.x);
  }

  // The start end: halfway to the slice before, or half a slice-width back if there is none.
  let startX = slice.x - Math.cos(direction) * usualWidth / 2;
  let startY = slice.y - Math.sin(direction) * usualWidth / 2;
  if (before && !before.swallowed) {
    startX = (before.x + slice.x) / 2;
    startY = (before.y + slice.y) / 2;
  }

  // The other end: halfway to the slice after. If that slice has been
  // swallowed, the band runs all the way into the hole.
  let endX = slice.x + Math.cos(direction) * usualWidth / 2;
  let endY = slice.y + Math.sin(direction) * usualWidth / 2;
  if (after && !after.swallowed) {
    endX = (after.x + slice.x) / 2;
    endY = (after.y + slice.y) / 2;
  }
  if (after && after.swallowed) {
    endX = hole.x;
    endY = hole.y;
  }

  const bandX = endX - startX;
  const bandY = endY - startY;
  const bandLength = Math.hypot(bandX, bandY);
  // Slices that have drifted very far apart are not joined: that would draw a giant bar across the screen.
  if (bandLength < 0.1 || bandLength > usualWidth * 6) {
    return;
  }
  // A band pulled to twice its usual length is drawn half as tall, like stretched dough.
  const stretch = Math.max(1, bandLength / usualWidth);
  // The whole planet fades out over the last half second of SECONDS_TORN.
  const fadeWithAge = keepBetween((SECONDS_TORN - torn.age) * 2, 0, 1);
  const stripInPicture = torn.picture.width / torn.slices.length / STRIPS_PER_SLICE;

  for (let strip = 0; strip < STRIPS_PER_SLICE; strip++) {
    // The middle of this strip, part of the way along the band.
    const along = (strip + 0.5) / STRIPS_PER_SLICE;
    const x = startX + bandX * along;
    const y = startY + bandY * along;
    const gapToHoleEdge = Math.hypot(x - hole.x, y - hole.y) - hole.radius;
    if (gapToHoleEdge <= 0) {
      continue;
    }
    // Close to the hole, the strip narrows to a point and fades out.
    const narrowing = Math.min(1, gapToHoleEdge / Math.max(30, torn.diameter * 0.65));
    const height = torn.diameter / stretch * narrowing;
    const fadeNearHole = Math.min(1, gapToHoleEdge / 12);
    const stripLength = bandLength / STRIPS_PER_SLICE;

    context.save();
    context.globalAlpha = fadeWithAge * fadeNearHole;
    context.translate(Math.round(x), Math.round(y));
    context.rotate(Math.atan2(bandY, bandX));
    context.drawImage(
      torn.picture,
      // Which part of the planet's picture: this slice's strip, full height.
      (index * STRIPS_PER_SLICE + strip) * stripInPicture, 0, stripInPicture, torn.picture.height,
      // Where to draw it: centred here, a little longer than needed so no gaps show between strips.
      -stripLength / 2 - 0.35, -height / 2, stripLength + 0.7, height,
    );
    context.restore();
  }
}
