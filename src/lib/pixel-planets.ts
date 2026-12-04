// Draws the planets.
//
// Each planet starts as a flat map of its surface, like a map of the Earth
// (the pictures in public/space/, written by `npm run assets`). This file
// wraps that map round a ball, lights the ball from the upper left, and
// redraws it about thirty times a second with the map slid along a little,
// so the planet appears to turn.
//
// In this file, top to bottom:
//   1. The planets and what is special about each
//   2. measureBall    works out, once, what each pixel of the ball shows
//   3. paintClouds    makes a cloud layer for the planets that have one
//   4. paintPlanet    paints one moment of a turning planet
//   5. createPlanetPainter / turnAndRepaint    what the rest of the site calls
//   6. paintRings     the gold planet's rings
//
// Who calls it: src/lib/planet.worker.ts paints the planets;
// src/components/PixelPlanet/PixelPlanet.tsx paints the rings.
import { keepBetween, randomNumbers, smoothNoise, type Rgb } from "./pixel-art";

// ---- 1. The planets ----

// Where each planet's surface map is. The name on the left is the planet's "kind".
export const planetMaps = {
  ocean: "/space/planet-ocean-map.webp",
  volcanic: "/space/planet-lava-map.webp",
  gold: "/space/planet-gold-map.webp",
  jade: "/space/planet-jade-map.webp",
  moon: "/space/moon-silver-map.webp",
};
export type PlanetKind = keyof typeof planetMaps;

// What makes each planet more than a lit ball.
type PlanetLook = {
  air: Rgb | null; // The colour of its air, seen as a glow round the edge. null: no air.
  cloudSeed: number | null; // Has clouds, made from this seed number (see randomNumbers). null: no clouds.
  lavaGlows: boolean; // Bright red-orange ground keeps glowing on the night side.
  seaGlints: boolean; // Water reflects a bright spot of sunlight.
  secondsPerTurn: number; // How long one full turn takes.
  startingTurn: number; // Which way it faces at first: 0.25 is a quarter of the way round.
  shadeOnDaySide: number; // Higher makes the lit side flatter and brighter.
  darkestLight: number; // How bright the night side is: 0 would be the full night colour.
};
const LOOKS: Record<PlanetKind, PlanetLook> = {
  ocean: { air: [103, 212, 246], cloudSeed: 155, lavaGlows: false, seaGlints: true, secondsPerTurn: 60, startingTurn: 0.08, shadeOnDaySide: 0.72, darkestLight: 0.07 },
  jade: { air: [130, 238, 196], cloudSeed: 124, lavaGlows: false, seaGlints: false, secondsPerTurn: 60, startingTurn: 0.08, shadeOnDaySide: 0.72, darkestLight: 0.07 },
  volcanic: { air: [248, 134, 86], cloudSeed: null, lavaGlows: true, seaGlints: false, secondsPerTurn: 46, startingTurn: 0.35, shadeOnDaySide: 0.7, darkestLight: 0.08 },
  gold: { air: [248, 214, 136], cloudSeed: null, lavaGlows: false, seaGlints: false, secondsPerTurn: 60, startingTurn: 0.08, shadeOnDaySide: 0.72, darkestLight: 0.08 },
  moon: { air: null, cloudSeed: null, lavaGlows: false, seaGlints: false, secondsPerTurn: 60, startingTurn: 0.08, shadeOnDaySide: 0.62, darkestLight: 0.22 },
};

export const PLANET_SIZE = 96; // The planet's picture is 96 by 96 pixels.
const BALL_RADIUS = 42; // The ball itself, in pixels. The margin round it holds the air's glow.
export const MAP_WIDTH = 384; // Every surface map is 384 by 192 pixels.
export const MAP_HEIGHT = 192;
const CLOUD_MAP_WIDTH = 192; // pixels
const CLOUD_MAP_HEIGHT = 96; // pixels
const CLOUD_SPEED = 1.7; // Clouds go round this many times for each turn of the ground.
// The colour of the side facing away from the sun. Every planet shares it, so they look like one set.
const NIGHT_COLOR: Rgb = [22, 20, 42];
// Subtle cool cosmic bounce light catching the dark crescent edge so planets separate crisply from space.
const COSMIC_RIM_COLOR: Rgb = [104, 146, 224];
const SECONDS_BETWEEN_REPAINTS = 0.031; // A planet turns slowly: about 30 repaints a second is plenty.
const LIGHT_STEPS = 7; // Light falls across the ball in this many bands, not smoothly, for the pixel-art look.
const LAVA_LIGHT = 0.82; // How brightly lava glows by itself.

// The sun is up and to the left. This arrow points from a planet toward it:
// 0.6 to the left (negative x) and 0.38 up (negative y).
const TOWARD_SUN = { x: -0.6, y: -0.38 };
const SUN_ARROW_LENGTH = Math.hypot(TOWARD_SUN.x, TOWARD_SUN.y);

// ---- 2. What each pixel of the ball shows ----

// One pixel inside the ball.
type BallPixel = {
  offset: number; // Where the pixel is in the picture's list of numbers.
  mapAcross: number; // Which spot of the surface map it shows: 0 to 1 across the map...
  mapDown: number; // ...and 0 to 1 down it.
  light: number; // How brightly the sun lights it, 0 to 1.
  airMix: number; // How much of the air's colour to mix in. Only near the sunlit edge.
  rimMix: number; // Subtle cool starlight bounce on the shadowed crescent edge.
  glint: number; // How strongly water here mirrors the sun, 0 to 1.
};
// One pixel just outside the ball, where the air glows.
type GlowPixel = { offset: number; solidness: number };
type Ball = { pixels: BallPixel[]; glow: GlowPixel[] };

// Works out everything about the ball that never changes, so that repainting
// it thirty times a second needs no slow maths. Done once for each kind of planet.
function measureBall(kind: PlanetKind): Ball {
  const look = LOOKS[kind];
  const centre = PLANET_SIZE / 2;
  const pixels: BallPixel[] = [];
  const glow: GlowPixel[] = [];
  for (let y = 0; y < PLANET_SIZE; y++) {
    for (let x = 0; x < PLANET_SIZE; x++) {
      // Where this pixel is, measured from the ball's centre, in ball radiuses:
      // (0, 0) is the centre and anything 1 away is on the edge.
      const fromCentreX = (x + 0.5 - centre) / BALL_RADIUS;
      const fromCentreY = (y + 0.5 - centre) / BALL_RADIUS;
      const distance = Math.hypot(fromCentreX, fromCentreY);
      // 0 or 1 in a chessboard pattern. Nudging values by it roughens the
      // edges between bands of light, the pixel-art way (see ditherThreshold in pixel-art.ts).
      const checker = (x + y) % 2;
      const offset = (y * PLANET_SIZE + x) * 4;
      // 1 on the edge nearest the sun, -1 on the edge furthest from it.
      const facingSun = (fromCentreX * TOWARD_SUN.x + fromCentreY * TOWARD_SUN.y) / (distance || 1);
      if (distance > 1) {
        const solidness = glowSolidness(distance, facingSun, checker);
        if (solidness > 0) {
          glow.push({ offset, solidness });
        }
        continue;
      }
      pixels.push(measureBallPixel(look, offset, fromCentreX, fromCentreY, distance, facingSun, checker));
    }
  }
  return { pixels, glow };
}

// How solid the air's glow is at a pixel outside the ball: 0 (none) to 204.
// Brightest on the sunlit side, fading to nothing a few pixels out.
function glowSolidness(distance: number, facingSun: number, checker: number) {
  const GLOW_REACH = 0.145; // The glow reaches this far past the edge, in ball radiuses.
  const fadeWithDistance = (1 + GLOW_REACH - distance) / GLOW_REACH;
  const brighterTowardSun = 0.34 + 0.66 * Math.max(0, facingSun * 0.8 + 0.2);
  const strength = fadeWithDistance * brighterTowardSun;
  // Three steps of solidness, 68 apart.
  const step = Math.round(keepBetween(strength * 3 + checker * 0.6 - 0.3, 0, 3));
  return step * 68;
}

// Works out what one pixel inside the ball shows and how it is lit.
function measureBallPixel(
  look: PlanetLook, offset: number, fromCentreX: number, fromCentreY: number, distance: number, facingSun: number, checker: number,
): BallPixel {
  // How far this point of the ball bulges toward us: 1 in the middle, 0 at the edge.
  const towardViewer = Math.sqrt(1 - distance * distance);
  // How squarely the surface here faces the sun. A point facing it full on is lit most.
  const sunlight = fromCentreX * TOWARD_SUN.x + fromCentreY * TOWARD_SUN.y + look.shadeOnDaySide * towardViewer;
  const steppedLight = Math.round((sunlight + checker * 0.055) * LIGHT_STEPS) / LIGHT_STEPS;
  // 0 across most of the ball, rising to 1 over the outer fifth.
  const nearEdge = Math.max(0, (distance - 0.78) / 0.22);
  // Crisp thin cosmic bounce light along the dark crescent edge.
  const darkRimEdge = Math.max(0, (distance - 0.86) / 0.14);
  const facingAway = Math.max(0, -facingSun - 0.12);
  const rimMix = Math.round(darkRimEdge * facingAway * 2 + checker * 0.35) / 2 * 0.34;
  // The sun's reflection sits up and to the left of centre, and is about a fifth of the ball wide.
  const fromReflection = Math.hypot(fromCentreX + 0.36, fromCentreY + 0.23);
  return {
    offset,
    // Turning a point on a ball into a place on a flat map: how far round
    // the ball it is (like longitude) and how far down (like latitude).
    mapAcross: Math.atan2(fromCentreX, towardViewer) / (Math.PI * 2) + 0.5,
    mapDown: Math.asin(fromCentreY) / Math.PI + 0.5,
    light: keepBetween(steppedLight, look.darkestLight, 1),
    airMix: Math.round(nearEdge * Math.max(0, facingSun + 0.35) * 3 + checker * 0.4) / 3 * 0.62,
    rimMix,
    glint: Math.round(Math.max(0, 1 - fromReflection / 0.2) * 2 + checker * 0.3) / 2,
  };
}

// Each kind of planet is measured the first time one is drawn, then remembered.
const measuredBalls = new Map<PlanetKind, Ball>();
function ballFor(kind: PlanetKind) {
  let ball = measuredBalls.get(kind);
  if (!ball) {
    ball = measureBall(kind);
    measuredBalls.set(kind, ball);
  }
  return ball;
}

// ---- 3. Clouds ----

const CLEAR = 0;
const THIN_CLOUD = 1;
const THICK_CLOUD = 2;

// Makes a map of streaky clouds that wraps round the planet like the surface
// map does. Each pixel is CLEAR, THIN_CLOUD or THICK_CLOUD.
function paintClouds(seed: number) {
  const random = randomNumbers(seed);
  // Three bumpy surfaces, from big shapes to fine detail. Each has more bumps
  // down than across, which makes the shapes long and thin like bands of weather.
  const bigShapes = smoothNoise(random, 4, 7);
  const mediumShapes = smoothNoise(random, 9, 15);
  const fineDetail = smoothNoise(random, 20, 30);
  const clouds = new Uint8Array(CLOUD_MAP_WIDTH * CLOUD_MAP_HEIGHT);
  for (let y = 0; y < CLOUD_MAP_HEIGHT; y++) {
    for (let x = 0; x < CLOUD_MAP_WIDTH; x++) {
      const across = x / CLOUD_MAP_WIDTH;
      const down = y / CLOUD_MAP_HEIGHT;
      const checker = (x + y) % 2;
      const amount = bigShapes(across, down) * 0.55 + mediumShapes(across, down) * 0.3 + fineDetail(across, down) * 0.15 + checker * 0.025;
      let cover = CLEAR;
      if (amount > 0.66) {
        cover = THICK_CLOUD;
      } else if (amount > 0.62) {
        cover = THIN_CLOUD;
      }
      clouds[y * CLOUD_MAP_WIDTH + x] = cover;
    }
  }
  return clouds;
}

// ---- 4. Painting one moment ----

// Paints the planet as it looks after `turn` turns (0.25 is a quarter of the way round).
//   output   the picture to paint into: four numbers per pixel (red, green, blue, solidness)
//   map      the surface map, in the same four-numbers-per-pixel form
//   clouds   the cloud map from paintClouds, or null for a planet without clouds
function paintPlanet(output: Uint8ClampedArray, map: Uint8ClampedArray, ball: Ball, look: PlanetLook, clouds: Uint8Array | null, turn: number) {
  // How far the map has slid along: 0 to 1, where 1 is all the way round.
  const groundSlide = turn % 1;
  const cloudSlide = (turn * CLOUD_SPEED) % 1;
  for (const pixel of ball.pixels) {
    // Find this pixel's spot on the surface map and read its colour.
    const mapX = Math.floor((pixel.mapAcross + groundSlide) * MAP_WIDTH) % MAP_WIDTH;
    const mapY = Math.min(MAP_HEIGHT - 1, Math.floor(pixel.mapDown * MAP_HEIGHT));
    const mapOffset = (mapY * MAP_WIDTH + mapX) * 4;
    let red = map[mapOffset];
    let green = map[mapOffset + 1];
    let blue = map[mapOffset + 2];
    // Water is whatever on the map is clearly more blue than red or green.
    const isWater = blue > red * 1.25 && blue > green;
    let light = pixel.light;

    if (clouds) {
      const cloudX = Math.floor((pixel.mapAcross + cloudSlide) * CLOUD_MAP_WIDTH) % CLOUD_MAP_WIDTH;
      const cloudY = Math.min(CLOUD_MAP_HEIGHT - 1, Math.floor(pixel.mapDown * CLOUD_MAP_HEIGHT));
      const cover = clouds[cloudY * CLOUD_MAP_WIDTH + cloudX];
      // The spot 3 pixels left and 2 up. A cloud there casts its shadow here.
      const shadowFromX = (cloudX + CLOUD_MAP_WIDTH - 3) % CLOUD_MAP_WIDTH;
      const shadowFromY = Math.max(0, cloudY - 2);
      if (cover !== CLEAR) {
        const white = cover === THICK_CLOUD ? 250 : 232;
        red = white;
        green = white;
        blue = Math.min(255, white + 8);
      } else if (clouds[shadowFromY * CLOUD_MAP_WIDTH + shadowFromX] !== CLEAR) {
        red *= 0.7;
        green *= 0.7;
        blue *= 0.74;
      }
    }

    // Lava makes its own light, so it stays bright after sunset.
    const isLava = red > 185 && red > blue * 2.2;
    if (look.lavaGlows && isLava) {
      light = Math.max(light, LAVA_LIGHT);
    }
    // Mix the surface colour with the night colour: all surface in full light, all night in none.
    red = red * light + NIGHT_COLOR[0] * (1 - light);
    green = green * light + NIGHT_COLOR[1] * (1 - light);
    blue = blue * light + NIGHT_COLOR[2] * (1 - light);
    if (look.air && pixel.airMix > 0) {
      red += (look.air[0] - red) * pixel.airMix;
      green += (look.air[1] - green) * pixel.airMix;
      blue += (look.air[2] - blue) * pixel.airMix;
    }
    if (pixel.rimMix > 0) {
      red += (COSMIC_RIM_COLOR[0] - red) * pixel.rimMix;
      green += (COSMIC_RIM_COLOR[1] - green) * pixel.rimMix;
      blue += (COSMIC_RIM_COLOR[2] - blue) * pixel.rimMix;
    }
    if (look.seaGlints && isWater && pixel.glint > 0) {
      red += 150 * pixel.glint;
      green += 150 * pixel.glint;
      blue += 120 * pixel.glint;
    }
    output[pixel.offset] = red;
    output[pixel.offset + 1] = green;
    output[pixel.offset + 2] = blue;
    output[pixel.offset + 3] = 255;
  }
}

// ---- 5. What the rest of the site calls ----

// Everything needed to keep one planet turning.
export type PlanetPainter = {
  context: OffscreenCanvasRenderingContext2D; // The drawing commands for the planet's picture.
  look: PlanetLook;
  map: Uint8ClampedArray;
  ball: Ball;
  clouds: Uint8Array | null;
  image: ImageData; // The pixels being painted, before they are put on the picture.
  turn: number; // How many turns the planet has made.
  secondsSinceRepaint: number;
};

// Gets a planet ready to be painted. `map` is its surface map as raw pixels.
export function createPlanetPainter(context: OffscreenCanvasRenderingContext2D, kind: PlanetKind, map: Uint8ClampedArray): PlanetPainter {
  const look = LOOKS[kind];
  const ball = ballFor(kind);
  const image = context.createImageData(PLANET_SIZE, PLANET_SIZE);
  // The glow round the ball never changes, so it is painted here, once.
  if (look.air) {
    for (const glowPixel of ball.glow) {
      image.data[glowPixel.offset] = look.air[0];
      image.data[glowPixel.offset + 1] = look.air[1];
      image.data[glowPixel.offset + 2] = look.air[2];
      image.data[glowPixel.offset + 3] = glowPixel.solidness;
    }
  }
  return {
    context,
    look,
    map,
    ball,
    clouds: look.cloudSeed === null ? null : paintClouds(look.cloudSeed),
    image,
    turn: look.startingTurn,
    secondsSinceRepaint: Infinity, // So that the first call always paints.
  };
}

// Call this on every frame. It turns the planet by `secondsPassed`, and
// repaints its picture if enough time has gone by since the last repaint.
export function turnAndRepaint(painter: PlanetPainter, secondsPassed: number) {
  painter.turn += secondsPassed / painter.look.secondsPerTurn;
  painter.secondsSinceRepaint += secondsPassed;
  if (painter.secondsSinceRepaint < SECONDS_BETWEEN_REPAINTS) {
    return;
  }
  painter.secondsSinceRepaint = 0;
  paintPlanet(painter.image.data, painter.map, painter.ball, painter.look, painter.clouds, painter.turn);
  painter.context.putImageData(painter.image, 0, 0);
}

// ---- 6. Rings (the gold planet) ----

export const RING_WIDTH = 184; // The rings' picture, in pixels the same size as the planet's.
export const RING_HEIGHT = 96;
const RING_TILT = -0.28; // In radians (about 16 degrees): the rings rise to the right.
const RING_HALF_LENGTH = 88; // From the centre to the rings' outer edge along their length, in pixels...
const RING_HALF_DEPTH = 21; // ...and across it. We see the rings nearly edge-on, so they look squashed.
// Deep bronze to sunlit ivory-gold.
const RING_COLORS: Rgb[] = [[108, 80, 62], [176, 134, 80], [228, 188, 114], [255, 236, 180]];

// Which colour the rings are at a given distance from the centre, where 1 is
// the outer edge. Returns null in the gaps. `checker` (0 or 1, like a
// chessboard) picks between two colours to make a dotted blend.
function ringColorAt(distance: number, checker: number): Rgb | null {
  const thinInnerRing = distance > 0.58 && distance < 0.66;
  const thinOuterRing = distance >= 0.95 && distance < 1;
  if (thinInnerRing || thinOuterRing) {
    // Every other pixel only, so these two rings look faint.
    return checker ? RING_COLORS[0] : null;
  }
  if (distance >= 0.66 && distance < 0.72) {
    return RING_COLORS[1];
  }
  if (distance >= 0.72 && distance < 0.8) {
    return checker ? RING_COLORS[2] : RING_COLORS[3];
  }
  // Between 0.8 and 0.84 is the dark gap between the two main rings.
  if (distance >= 0.84 && distance < 0.95) {
    return checker ? RING_COLORS[2] : RING_COLORS[1];
  }
  return null;
}

// Paints one half of the rings into `pixels` (four numbers per pixel).
// "back" is the far half, shown behind the planet, and "front" the near half,
// shown in front of it. Two pictures, one under the ball and one over it, are
// what make the planet look threaded through its rings.
export function paintRings(pixels: Uint8ClampedArray, half: "front" | "back") {
  const tiltCos = Math.cos(RING_TILT);
  const tiltSin = Math.sin(RING_TILT);
  for (let y = 0; y < RING_HEIGHT; y++) {
    for (let x = 0; x < RING_WIDTH; x++) {
      const fromCentreX = x + 0.5 - RING_WIDTH / 2;
      const fromCentreY = y + 0.5 - RING_HEIGHT / 2;
      // The same point measured along the tilted rings and across them.
      const along = fromCentreX * tiltCos + fromCentreY * tiltSin;
      const across = -fromCentreX * tiltSin + fromCentreY * tiltCos;
      const inFrontHalf = across >= 0;
      if (inFrontHalf !== (half === "front")) {
        continue;
      }
      // Un-squash the rings back into a circle to measure the distance from the centre.
      const distance = Math.hypot(along / RING_HALF_LENGTH, across / RING_HALF_DEPTH);
      const color = ringColorAt(distance, (x + y) % 2);
      if (!color) {
        continue;
      }
      // The planet's shadow falls away from the sun, across the far half of the rings.
      const awayFromSun = -(fromCentreX * TOWARD_SUN.x + fromCentreY * TOWARD_SUN.y) / SUN_ARROW_LENGTH;
      const besideShadowLine = Math.abs(fromCentreX * TOWARD_SUN.y - fromCentreY * TOWARD_SUN.x) / SUN_ARROW_LENGTH;
      const inShadow = half === "back" && awayFromSun > 0 && besideShadowLine < BALL_RADIUS;
      const offset = (y * RING_WIDTH + x) * 4;
      pixels[offset] = inShadow ? color[0] * 0.3 : color[0];
      pixels[offset + 1] = inShadow ? color[1] * 0.3 : color[1];
      pixels[offset + 2] = inShadow ? color[2] * 0.35 : color[2];
      pixels[offset + 3] = 255;
    }
  }
}
