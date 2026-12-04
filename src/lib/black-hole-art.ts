// Draws the black hole.
//
// What you see, from the middle outward:
//   the shadow      a black disc: the hole itself, from which no light escapes
//   a thin ring     light skimming the shadow's edge
//   the far side    the back of the disk, whose light is bent up over the top of the shadow
//   the disk        a tilted, glowing ring of hot gas circling the hole, crossing in front of it
//   embers          a few loose sparks circling just outside
//
// The hole has a small picture of its own (HOLE_PICTURE_WIDTH by
// HOLE_PICTURE_HEIGHT pixels) which is shown at twice that size, so each of
// its pixels is a crisp 2 by 2 block on screen. Every size in the drawing is
// worked out from one number, the shadow's radius, so the picture stays sharp
// as the hole grows instead of being stretched.
//
// In this file, top to bottom:
//   1. Sizes and colours
//   2. paintBlackHole       the hole and its disk
//   3. drawSwallowedPieces  strips of whatever it has eaten, circling in
//   4. drawMissileHit       the flash when a UFO's missile hits it
//
// The hole's rules (pulling, swallowing, bending light) are in black-hole.ts.
import type { CosmosTheme } from "./cosmos-theme";
import { keepBetween, type Rgb } from "./pixel-art";

// ---- 1. Sizes and colours ----

export const HOLE_PICTURE_WIDTH = 192; // pixels
export const HOLE_PICTURE_HEIGHT = 136; // pixels
// Each pixel of the hole's picture covers this many screen pixels each way.
// SpaceSimulation.module.css sizes the picture to match (384 by 272).
export const SCREEN_PIXELS_PER_HOLE_PIXEL = 2;
const CENTRE_X = HOLE_PICTURE_WIDTH / 2;
const CENTRE_Y = HOLE_PICTURE_HEIGHT / 2;

// How big to paint the shadow, in the picture's pixels, for a hole of the given radius.
export function shadowSizeFor(holeRadius: number) {
  return holeRadius * 0.65;
}

// The disk is tilted: it rises to the right by this angle.
const DISK_TILT = 20 * Math.PI / 180; // 20 degrees, written in radians
const TILT_COS = Math.cos(DISK_TILT);
const TILT_SIN = Math.sin(DISK_TILT);
// The disk is a circle seen nearly edge-on, so it looks like a long thin oval.
const DISK_HALF_LENGTH = 3.6; // From the centre to its tip, in shadow radiuses...
const DISK_HALF_WIDTH = 0.8; // ...and from the centre to its near edge.
const DISK_INNER_EDGE = 0.3; // Where the disk starts, as a fraction of the way out to its tip.

// Accretion disk heat ramps per cosmos theme: coldest outer gas -> incandescent photon ring.
const HEAT_PALETTES: Record<CosmosTheme, Rgb[]> = {
  observatory: [
    [34, 24, 72], [76, 44, 126], [142, 54, 128], [212, 74, 88], [240, 114, 74],
    [255, 162, 82], [255, 206, 114], [255, 232, 174], [255, 252, 236],
  ],
  aurora: [
    [16, 36, 74], [26, 68, 108], [32, 116, 134], [48, 166, 152], [78, 214, 176],
    [122, 238, 206], [174, 248, 224], [216, 255, 238], [244, 255, 252],
  ],
  supernova: [
    [52, 16, 56], [108, 24, 72], [172, 38, 80], [222, 58, 72], [246, 98, 66],
    [255, 148, 74], [255, 198, 102], [255, 232, 164], [255, 252, 234],
  ],
  eclipse: [
    [22, 18, 48], [46, 36, 86], [88, 62, 74], [148, 102, 52], [202, 148, 56],
    [245, 196, 81], [255, 222, 134], [255, 240, 194], [255, 252, 240],
  ],
};
const HOTTEST = HEAT_PALETTES.observatory.length - 1;
const SHADOW_COLOR: Rgb = [4, 7, 18];
const SOLID = 255;
const HALF_SOLID = 150; // For the soft outer edges.

// A spot in the picture, measured several ways from the hole's centre.
type Spot = {
  pictureX: number; // Which pixel of the picture this is...
  pictureY: number;
  x: number; // ...how far it is from the centre, straight across and down, in pixels...
  y: number;
  along: number; // ...and measured along the tilted disk's length, and across its width.
  across: number;
  distance: number; // How far from the centre, in pixels.
  outOnDisk: number; // How far out along the disk: 0 at the centre, 1 at the disk's outer edge, more beyond it.
  checker: number; // 0 or 1 in a chessboard pattern, used to roughen edges between colours.
  comingTowardUs: boolean; // The disk spins. The side spinning toward us looks brighter than the other.
};

// Finds where a point of the tilted disk lands in the picture.
function diskToPicture(along: number, across: number) {
  return {
    x: Math.round(CENTRE_X + along * TILT_COS + across * TILT_SIN),
    y: Math.round(CENTRE_Y - along * TILT_SIN + across * TILT_COS),
  };
}

function isInsidePicture(x: number, y: number) {
  return x >= 0 && y >= 0 && x < HOLE_PICTURE_WIDTH && y < HOLE_PICTURE_HEIGHT;
}

// Sets one pixel of the picture. `pixels` holds four numbers per pixel: red, green, blue, solidness.
function setPixel(pixels: Uint8ClampedArray, x: number, y: number, color: Rgb, solidness: number) {
  const offset = (y * HOLE_PICTURE_WIDTH + x) * 4;
  pixels[offset] = color[0];
  pixels[offset + 1] = color[1];
  pixels[offset + 2] = color[2];
  pixels[offset + 3] = solidness;
}

// ---- 2. Painting the hole ----

// Paints the whole hole into `pixels`.
//   shadowRadius  the size of the dark centre, in the picture's pixels
//   swirl         0 to 1 over one loop of the disk's slow swirling
//   flare         how brightly the disk is flaring after a meal: 1 at the moment
//                 it swallows a planet, fading to 0 about a second later.
//                 While flaring, the disk heats up, a bright wave runs inward
//                 along it, and a streak of light shoots out along its length.
export function paintBlackHole(
  pixels: Uint8ClampedArray,
  shadowRadius: number,
  swirl: number,
  flare: number,
  theme: CosmosTheme = "observatory",
) {
  const colors = HEAT_PALETTES[theme];
  pixels.fill(0);
  const diskHalfLength = shadowRadius * DISK_HALF_LENGTH;
  // How far the flare's streak of light reaches along the disk.
  const streakLength = diskHalfLength * (1 + flare * 0.85);
  // The faint glow round everything reaches this far from the centre.
  const glowReach = shadowRadius * (2.7 + flare * 0.5);

  // One Spot is made here and refilled for every pixel. Making a new one for
  // each of thousands of pixels, many times a second, would be slow.
  const spot: Spot = { pictureX: 0, pictureY: 0, x: 0, y: 0, along: 0, across: 0, distance: 0, outOnDisk: 0, checker: 0, comingTowardUs: false };

  // Only the part of the picture that the drawing can reach is visited.
  const reachAcross = Math.min(CENTRE_X, Math.ceil(streakLength + 5));
  const reachDown = Math.min(CENTRE_Y, Math.ceil(shadowRadius * 3.3 + 5));
  for (let y = CENTRE_Y - reachDown; y < CENTRE_Y + reachDown; y++) {
    for (let x = CENTRE_X - reachAcross; x < CENTRE_X + reachAcross; x++) {
      measureSpot(spot, x, y, shadowRadius);
      // Outside both the glow and the disk there is nothing to paint. Most pixels are, so skipping them saves a lot.
      const isEmptySpace = spot.distance >= glowReach && spot.outOnDisk >= 1;
      if (!isEmptySpace) {
        paintHolePixel(pixels, spot, shadowRadius, glowReach, swirl, flare, colors);
      }
    }
  }
  if (flare > 0.05) {
    paintFlareStreak(pixels, shadowRadius, flare, streakLength, colors);
  }
  paintEmbers(pixels, shadowRadius, swirl, colors);
}

// Fills in `spot` for the pixel (x, y) of the picture.
function measureSpot(spot: Spot, x: number, y: number, shadowRadius: number) {
  const fromCentreX = x + 0.5 - CENTRE_X;
  const fromCentreY = y + 0.5 - CENTRE_Y;
  spot.pictureX = x;
  spot.pictureY = y;
  spot.x = fromCentreX;
  spot.y = fromCentreY;
  spot.along = fromCentreX * TILT_COS - fromCentreY * TILT_SIN;
  spot.across = fromCentreX * TILT_SIN + fromCentreY * TILT_COS;
  spot.distance = Math.hypot(fromCentreX, fromCentreY);
  spot.outOnDisk = Math.hypot(spot.along / (shadowRadius * DISK_HALF_LENGTH), spot.across / (shadowRadius * DISK_HALF_WIDTH));
  spot.checker = (x + y) % 2;
  spot.comingTowardUs = spot.along < 0;
}

// Paints one pixel. The layers are painted from back to front, each straight
// over the one before, the way you would paint them on paper.
function paintHolePixel(
  pixels: Uint8ClampedArray, spot: Spot, shadowRadius: number, glowReach: number, swirl: number, flare: number, colors: Rgb[],
) {
  const insideShadow = spot.distance < shadowRadius;

  // Layer 1: a faint glow round everything, on every third pixel only.
  if (spot.distance < glowReach && (spot.pictureX + spot.pictureY) % 3 === 0) {
    setPixel(pixels, spot.pictureX, spot.pictureY, colors[flare > 0.5 ? 2 : 1], 96 + flare * 80);
  }
  // Layer 2: light from the far side of the disk.
  paintFarSideLight(pixels, spot, shadowRadius, swirl, flare, colors);
  // Layer 3: the thin bright ring hugging the shadow's edge.
  if (!insideShadow && spot.distance < shadowRadius + 1.1) {
    setPixel(pixels, spot.pictureX, spot.pictureY, colors[spot.comingTowardUs ? HOTTEST : HOTTEST - 1], SOLID);
  }
  // Layer 4: the shadow itself, covering whatever was painted inside it.
  if (insideShadow) {
    setPixel(pixels, spot.pictureX, spot.pictureY, SHADOW_COLOR, SOLID);
  }
  // Layer 5: the near side of the disk, crossing in front of the shadow.
  paintNearSideOfDisk(pixels, spot, shadowRadius, swirl, flare, colors);
}

// The back of the disk is hidden behind the hole, but the hole's gravity
// bends its light up over the top of the shadow and, more thinly, under the
// bottom. Paints that light, if it reaches this spot.
function paintFarSideLight(
  pixels: Uint8ClampedArray, spot: Spot, shadowRadius: number, swirl: number, flare: number, colors: Rgb[],
) {
  const aboveCentre = spot.y < 0;
  // How far out from the centre this light reaches: further above than below, and less toward the sides.
  const reach = shadowRadius * (aboveCentre ? 1.74 : 1.3) - Math.abs(spot.x) * 0.1;
  if (spot.distance >= reach) {
    return;
  }
  // 0 at the shadow's edge, 1 at the outer edge of this light.
  const outward = (spot.distance - shadowRadius) / (reach - shadowRadius);
  // A wave pattern that turns as `swirl` advances, so the light seems to flow round the hole.
  const flow = Math.sin(Math.atan2(spot.y, spot.x) * 5 + swirl * Math.PI * 2 + outward * 6);
  const brighterIfComing = spot.comingTowardUs ? 0.8 : -0.4;
  // Hottest next to the shadow, cooler further out.
  const heat = 7.4 - outward * 5.6 + flow * 0.8 + spot.checker * 0.8 + brighterIfComing + flare * 2;
  const color = colors[keepBetween(Math.round(heat), 1, HOTTEST)];
  setPixel(pixels, spot.pictureX, spot.pictureY, color, outward > 0.82 ? HALF_SOLID : SOLID);
}

// Paints the part of the disk on our side of the hole, if this spot is on it.
function paintNearSideOfDisk(
  pixels: Uint8ClampedArray, spot: Spot, shadowRadius: number, swirl: number, flare: number, colors: Rgb[],
) {
  const outward = spot.outOnDisk;
  // Only the half of the disk nearer to us is drawn here. The far half passes behind the shadow.
  const inFrontOfHole = spot.across > shadowRadius * 0.16 || spot.distance > shadowRadius * 1.18;
  if (outward <= DISK_INNER_EDGE || outward >= 1 || !inFrontOfHole) {
    return;
  }
  // The direction of this spot round the disk.
  const angle = Math.atan2(spot.across / (shadowRadius * DISK_HALF_WIDTH), spot.along / (shadowRadius * DISK_HALF_LENGTH));
  // Two wave patterns that turn as `swirl` advances: broad bands and fine flecks.
  const bands = Math.sin(angle * 6 - swirl * Math.PI * 2 + outward * 38);
  const flecks = Math.sin(angle * 23 + outward * 71 - swirl * Math.PI * 4);
  // While flaring, a bright wave starts at the disk's outer edge and runs inward.
  let wave = 0;
  if (flare > 0) {
    wave = Math.max(0, 1 - Math.abs(outward - flare) / 0.14) * 3;
  }
  const brighterIfComing = spot.comingTowardUs ? 1.2 : -0.3;
  // Hottest at the inner edge, cooler toward the outer edge.
  const heat = 2 + (1 - outward) * 5.4 + bands * 1.5 + flecks * 0.8 + spot.checker * 0.7 + brighterIfComing + flare * 2 + wave;
  const color = colors[keepBetween(Math.floor(heat), 0, HOTTEST)];
  setPixel(pixels, spot.pictureX, spot.pictureY, color, outward > 0.94 ? HALF_SOLID : SOLID);
}

// The flare's streak: a thin line of light along the disk, in front of the
// shadow. It is two pixels thick near the hole and fades toward its tips.
function paintFlareStreak(
  pixels: Uint8ClampedArray, shadowRadius: number, flare: number, streakLength: number, colors: Rgb[],
) {
  const thickPartLength = shadowRadius * DISK_HALF_LENGTH * 0.5;
  for (let along = -Math.floor(streakLength); along <= streakLength; along++) {
    const brightness = flare * (1 - Math.abs(along) / streakLength) ** 0.7;
    const thickness = Math.abs(along) < thickPartLength ? 2 : 1;
    for (let row = 0; row < thickness; row++) {
      const place = diskToPicture(along, shadowRadius * 0.3 + row);
      if (!isInsidePicture(place.x, place.y)) {
        continue;
      }
      const color = colors[brightness > 0.45 ? HOTTEST : HOTTEST - 1];
      const solidness = Math.round(SOLID * Math.min(1, brightness * 1.6));
      setPixel(pixels, place.x, place.y, color, solidness);
    }
  }
}

// Fourteen loose sparks circling just outside the disk.
function paintEmbers(pixels: Uint8ClampedArray, shadowRadius: number, swirl: number, colors: Rgb[]) {
  const EMBERS = 14;
  const halfLength = shadowRadius * DISK_HALF_LENGTH;
  const halfWidth = shadowRadius * DISK_HALF_WIDTH;
  for (let i = 0; i < EMBERS; i++) {
    // Evenly spaced round the circle, and all carried round together as `swirl` advances.
    const angle = (i / EMBERS + swirl) * Math.PI * 2;
    // Every ember sits a slightly different distance out: 0, 2 or 4 pixels past the disk's tip.
    const along = Math.cos(angle) * (halfLength + (i % 3) * 2);
    const across = Math.sin(angle) * halfWidth * 1.25;
    const place = diskToPicture(along, across);
    if (!isInsidePicture(place.x, place.y)) {
      continue;
    }
    // Every third ember is white-hot; the rest are warm accents.
    const color = colors[i % 3 === 0 ? HOTTEST : 5];
    setPixel(pixels, place.x, place.y, color, 220);
  }
}

// ---- 3. What the hole has swallowed ----

// One strip of something the hole swallowed. For a few seconds it circles in
// toward the hole along the disk, glowing hotter and fading.
export type SwallowedPiece = {
  picture: HTMLCanvasElement; // The picture of the thing that was swallowed...
  column: number; // ...which upright strip of it this piece is, counting from 0...
  columns: number; // ...out of how many strips.
  swallowedAt: number; // When, in seconds since the simulation started.
  angle: number; // Where round the hole it starts, in radians.
};

export const SECONDS_TO_FALL_IN = 5; // How long a swallowed piece circles before it is gone.
const MOST_SWALLOWED_PIECES = 32;

// Adds a piece to the list of things circling in. When the list is full, the oldest is dropped.
export function addSwallowedPiece(pieces: SwallowedPiece[], piece: SwallowedPiece) {
  if (pieces.length >= MOST_SWALLOWED_PIECES) {
    pieces.shift();
  }
  pieces.push(piece);
}

// Draws every swallowed piece onto the hole's picture as it is at time `now`
// (seconds since the simulation started).
export function drawSwallowedPieces(context: CanvasRenderingContext2D, pieces: SwallowedPiece[], now: number, shadowRadius: number) {
  context.save();
  context.imageSmoothingEnabled = false;
  for (const piece of pieces) {
    const age = now - piece.swallowedAt;
    if (age < 0 || age >= SECONDS_TO_FALL_IN) {
      continue;
    }
    drawSwallowedPiece(context, piece, age, shadowRadius);
  }
  context.restore();
}

// Draws one piece, `age` seconds after it was swallowed, as a short curved
// smear of three dabs following one another round the hole.
function drawSwallowedPiece(context: CanvasRenderingContext2D, piece: SwallowedPiece, age: number, shadowRadius: number) {
  // 0 when just swallowed, 1 when about to vanish.
  const progress = age / SECONDS_TO_FALL_IN;
  // Appears quickly, fades out slowly at the end.
  const visibility = Math.min(1, age * 8, (SECONDS_TO_FALL_IN - age) * 0.8);
  // It starts out past the disk's tip and spirals inward. Each strip keeps a slightly different lane.
  const lane = (piece.column % 4 - 1.5) * 0.7;
  const distance = shadowRadius * (3.3 - progress * 1.4) + lane;
  // It circles faster the longer it has been falling.
  const speed = 2.5 + (piece.column % 3) * 0.2;
  const turned = piece.angle + piece.column * 0.17 + age * speed + age * age * 0.15;
  const stripWidth = piece.picture.width / piece.columns;

  for (let dab = 0; dab < 3; dab++) {
    // Each dab trails a little behind the one before; the smear lengthens as it heats up.
    const angle = turned - dab * (0.07 + progress * 0.15);
    const along = Math.cos(angle) * distance;
    const across = Math.sin(angle) * distance * DISK_HALF_WIDTH / DISK_HALF_LENGTH;
    const fromCentreX = along * TILT_COS + across * TILT_SIN;
    const fromCentreY = -along * TILT_SIN + across * TILT_COS;
    // On the far side of the hole the piece passes behind the shadow, so it is not drawn.
    const onFarSide = across <= shadowRadius * 0.18;
    if (onFarSide && Math.hypot(fromCentreX, fromCentreY) < shadowRadius * 1.45) {
      continue;
    }
    const x = Math.round(CENTRE_X + fromCentreX);
    const y = Math.round(CENTRE_Y + fromCentreY);
    const dabVisibility = visibility * (1 - dab * 0.22);
    // A 4 by 2 pixel dab showing a slice of the swallowed thing's picture...
    context.globalAlpha = dabVisibility;
    context.drawImage(
      piece.picture,
      piece.column * stripWidth, piece.picture.height * (0.2 + dab * 0.2), stripWidth, piece.picture.height * 0.2,
      x - 2, y - 1, 4, 2,
    );
    // ...washed over with orange, then cream, as it heats up.
    context.globalAlpha = dabVisibility * progress * 0.75;
    context.fillStyle = progress < 0.6 ? "#ffb35c" : "#fff0c4";
    context.fillRect(x - 2, y - 1, 4, 2);
  }
}

// ---- 4. A missile hit ----

export const SECONDS_OF_HIT_FLASH = 0.7;
// The cracks below were drawn for a shadow 11 pixels in radius. They are scaled to fit other sizes.
const HIT_DRAWN_FOR_SHADOW = 11;

// Draws one small block of the hit. Its place (measured from the hole's
// centre) and size are given for a shadow of the usual size, then scaled.
function drawHitBlock(context: CanvasRenderingContext2D, scale: number, x: number, y: number, width: number, height: number) {
  context.fillRect(
    Math.round(CENTRE_X + x * scale),
    Math.round(CENTRE_Y + y * scale),
    Math.max(1, Math.round(width * scale)),
    Math.max(1, Math.round(height * scale)),
  );
}

// Draws the moment a UFO's missile hits: for under a second, sparks fly off
// the disk and cracks of light cut across the shadow.
export function drawMissileHit(context: CanvasRenderingContext2D, secondsSinceHit: number, shadowRadius: number) {
  if (secondsSinceHit < 0 || secondsSinceHit >= SECONDS_OF_HIT_FLASH) {
    return;
  }
  // 1 at the moment of the hit, fading to 0.
  const strength = 1 - secondsSinceHit / SECONDS_OF_HIT_FLASH;
  const scale = shadowRadius / HIT_DRAWN_FOR_SHADOW;

  context.save();

  // Twenty-four sparks flying outward in a ring. Every third one is bigger and flies further.
  context.globalAlpha = strength;
  for (let i = 0; i < 24; i++) {
    const angle = i * Math.PI / 12 + secondsSinceHit * 2;
    const isBig = i % 3 === 0;
    const distance = isBig ? 18 + secondsSinceHit * 22 : 13 + secondsSinceHit * 9;
    context.fillStyle = i % 2 === 0 ? "#b8a3ff" : "#67d4f6";
    drawHitBlock(context, scale, Math.cos(angle) * distance, Math.sin(angle) * distance * 0.8, isBig ? 3 : 2, 2);
  }

  // A jagged crack of light down the shadow: ice-white at first, then cosmic violet.
  context.globalAlpha = strength * strength;
  context.fillStyle = secondsSinceHit < 0.12 ? "#f2ffff" : "#9a82f5";
  for (let i = 0; i < 7; i++) {
    drawHitBlock(context, scale, -5 + (i % 3) * 2, -10 + i * 3, 3, 4);
    if (i > 2 && i < 6) {
      drawHitBlock(context, scale, -2 + i, -7 + i * 2, 4, 2);
    }
  }

  // Two dark gaps that make the disk look broken for a moment.
  context.globalAlpha = strength * 0.85;
  context.fillStyle = "#090816";
  drawHitBlock(context, scale, -30, 6, 5, 3);
  drawHitBlock(context, scale, 18, -10, 7, 3);

  context.restore();
}
