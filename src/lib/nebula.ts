// Draws the nebula: the soft coloured clouds behind every page.
//
// The clouds are pixel art made by code. The idea, step by step:
//
//   1. Make a bumpy random surface (smoothNoise in pixel-art.ts), like hills
//      seen from above. High ground is thick cloud, low ground is clear sky.
//   2. Give every pixel one of six colours by how thick the cloud is there,
//      from barely-there to bright. Where one colour meets the next, mix the
//      two in a dotted pattern (ditherThreshold) instead of a hard line.
//   3. Do that for a small picture only (a "tile"), and repeat the tile side
//      by side to fill the screen, like wallpaper. The surface is made so
//      that the tile's edges match up.
//
// There are two cloud layers. The far one scrolls slower than the page and
// the near one a little faster, which makes the sky look deep. A few times a
// second the colours are re-picked with the cloud slightly thicker or
// thinner, so the edges shimmer.
//
// Round the black hole the clouds are redrawn bent, the way its gravity
// would bend their light (see "Bending light" in black-hole.ts).
//
// In this file, top to bottom:
//   1. Settings: colours and the two layers
//   2. Making a cloud layer        createCloudLayer
//   3. The shimmer                 repaintCloudLayer
//   4. Bending round the hole      bendCloudsRoundHole
//   5. What Sky.tsx calls          createNebula, drawNebula
import { bendingReach, holeOnScreen, whereLightCameFrom } from "./black-hole";
import type { CosmosTheme } from "./cosmos-theme";
import { NEBULA_SHADES, packLayerColors, type ColorSetName } from "./nebula-palettes";
import { createCanvas, ditherThreshold, randomNumbers, scalePackedColor, smoothNoise, wrapAround } from "./pixel-art";

// ---- 1. Settings ----

// Each pixel of the cloud pictures covers this many screen pixels each way.
const SCREEN_PIXELS_PER_CLOUD_PIXEL = 4;
const SHADES = NEBULA_SHADES;

type LayerSettings = {
  seed: number; // Start number for the random surface (see randomNumbers). Change it for different clouds.
  width: number; // The tile's size, in cloud pixels.
  height: number;
  cloudsAcross: number; // Roughly how many clouds fit across the tile.
  cloudStartsAt: number; // The surface runs from 0 to 1. Cloud begins where it rises above this...
  brightestAt: number; // ...and reaches its brightest shade here.
  colorSets: [ColorSetName, ColorSetName, ColorSetName]; // Different patches of the tile use different colour sets.
  scrollShare: number; // How fast it scrolls, as a share of the page's speed. Small means far away.
  secondsPerDriftStep: number; // It drifts sideways one cloud pixel every this many seconds. Negative drifts the other way.
};

const LAYERS: LayerSettings[] = [
  // The far layer: broad, deep midnight-indigo, cobalt, and aurora-teal clouds.
  { seed: 11, width: 384, height: 288, cloudsAcross: 3, cloudStartsAt: 0.5, brightestAt: 0.8, colorSets: ["violet", "blue", "teal"], scrollShare: 0.07, secondsPerDriftStep: 3.2 },
  // The mid layer: delicate luminous stardust wisps of teal, amber, and violet.
  { seed: 47, width: 256, height: 256, cloudsAcross: 2, cloudStartsAt: 0.68, brightestAt: 0.9, colorSets: ["teal", "amber", "violet"], scrollShare: 0.13, secondsPerDriftStep: 4.5 },
  // The near layer: smaller, quicker coral-rose, violet, and deep-blue wisps.
  { seed: 29, width: 320, height: 256, cloudsAcross: 4, cloudStartsAt: 0.59, brightestAt: 0.84, colorSets: ["rose", "violet", "blue"], scrollShare: 0.2, secondsPerDriftStep: -1.7 },
];

const SECONDS_BETWEEN_SHIMMERS = 0.15;
const SHIMMER_AMOUNT = 0.03; // How much thicker or thinner the cloud gets as it shimmers.
const SHIMMER_SPEED = 0.6; // How fast, in radians per second: one swell and thin takes about ten seconds.

// ---- 2. Making a cloud layer ----

// One cloud layer, ready to draw.
type CloudLayer = {
  settings: LayerSettings;
  picture: HTMLCanvasElement; // The tile.
  context: CanvasRenderingContext2D;
  image: ImageData; // The tile's pixels, before they are put on the picture.
  // The same pixels seen as one number each instead of four (see "Colours
  // stored as one number" in pixel-art.ts). Writing here changes `image`.
  packedPixels: Uint32Array;
  colors: number[]; // All three colour sets end to end, packed: 18 colours.
  // The next four lists hold one number for every pixel of the tile. They are
  // worked out once, so that the shimmer has almost no sums left to do.
  shade: Float32Array; // How bright the pixel is before shimmering: below 1 is clear sky, 6 and above the brightest shade.
  firstColor: Uint8Array; // Where this pixel's colour set starts in `colors`: 0, 6 or 12.
  swellSin: Float32Array; // Where the pixel is in the slow swell-and-thin cycle,
  swellCos: Float32Array; // stored in a form the shimmer can use without trigonometry.
};

// Works out how thick the cloud is at every pixel of a tile, and which patch
// of the tile each pixel is in. Both are numbers from 0 to 1.
function measureClouds(settings: LayerSettings) {
  const { width, height, cloudsAcross } = settings;
  const random = randomNumbers(settings.seed);
  // Makes a bumpy surface with `bumpsAcross` bumps across the tile. The tile
  // is not square, so it gets fewer bumps down than across to keep the clouds round.
  function surfaceWith(bumpsAcross: number) {
    const bumpsDown = Math.max(1, Math.round(bumpsAcross * height / width));
    return smoothNoise(random, bumpsAcross, bumpsDown);
  }
  // Four bumpy surfaces: big cloud shapes, then finer and finer detail on top.
  const surfaces = [1, 2, 4, 8].map((fineness) => surfaceWith(cloudsAcross * fineness));
  // Two more, used to nudge each pixel sideways before measuring. That makes the cloud edges wispy instead of blobby.
  const nudgeAcross = surfaceWith(cloudsAcross);
  const nudgeDown = surfaceWith(cloudsAcross);
  // And one very broad one that divides the tile into a few big patches, each with its own colours.
  const patches = smoothNoise(random, 2, 2);

  const thickness = new Float32Array(width * height);
  const patch = new Float32Array(width * height);
  const invWidth = 1 / width;
  const invHeight = 1 / height;
  // Total weight of [0.5, 0.25, 0.125, 0.0625] = 0.9375, hoisted outside the pixel loop.
  const invTotalWeight = 1 / 0.9375;
  for (let y = 0; y < height; y++) {
    const down = y * invHeight;
    const rowOffset = y * width;
    for (let x = 0; x < width; x++) {
      const across = x * invWidth;
      const nudgedAcross = across + (nudgeAcross(across, down) - 0.5) * 0.2;
      const nudgedDown = down + (nudgeDown(across, down) - 0.5) * 0.2;
      const total = surfaces[0](nudgedAcross, nudgedDown) * 0.5
        + surfaces[1](nudgedAcross, nudgedDown) * 0.25
        + surfaces[2](nudgedAcross, nudgedDown) * 0.125
        + surfaces[3](nudgedAcross, nudgedDown) * 0.0625;
      thickness[rowOffset + x] = total * invTotalWeight;
      patch[rowOffset + x] = patches(across, down);
    }
  }
  return { thickness, patch };
}

function createCloudLayer(settings: LayerSettings, theme: CosmosTheme): CloudLayer {
  const { width, height } = settings;
  const { canvas: picture, context } = createCanvas(width, height);
  const image = context.createImageData(width, height);
  const { thickness, patch } = measureClouds(settings);
  const pixelCount = width * height;
  const layer: CloudLayer = {
    settings,
    picture,
    context,
    image,
    packedPixels: new Uint32Array(image.data.buffer),
    colors: packLayerColors(settings.colorSets, theme),
    shade: new Float32Array(pixelCount),
    firstColor: new Uint8Array(pixelCount),
    swellSin: new Float32Array(pixelCount),
    swellCos: new Float32Array(pixelCount),
  };

  // How many shades one unit of thickness is worth.
  const shadesPerThickness = SHADES / (settings.brightestAt - settings.cloudStartsAt);
  const swell = SHIMMER_AMOUNT * shadesPerThickness;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const dither = ditherThreshold(x, y);
      // Adding the dither cut-off (0 to 1) before rounding down later is what
      // turns the smooth change in thickness into dotted steps between shades.
      layer.shade[i] = (thickness[i] - settings.cloudStartsAt) * shadesPerThickness + dither;
      // The patches blend into each other through the same dotted pattern.
      const ditheredPatch = patch[i] + (dither - 0.5) * 0.14;
      let colorSet = 2;
      if (ditheredPatch < 0.42) {
        colorSet = 0;
      } else if (ditheredPatch < 0.62) {
        colorSet = 1;
      }
      layer.firstColor[i] = colorSet * SHADES;
      // Neighbouring patches swell at different moments, so the shimmer rolls across the sky.
      layer.swellSin[i] = Math.sin(patch[i] * 12) * swell;
      layer.swellCos[i] = Math.cos(patch[i] * 12) * swell;
    }
  }
  return layer;
}

// ---- 3. The shimmer ----

// Picks every pixel's colour for the moment `now` (in seconds) and puts the result on the layer's picture.
function repaintCloudLayer(layer: CloudLayer, now: number) {
  // Each pixel's brightness wobbles like a slow wave: sin(time + place).
  // Working out a sine for every pixel would be slow, so this uses the rule
  //     sin(time + place) = sin(time) x cos(place) + cos(time) x sin(place).
  // The "place" halves were stored when the layer was made (swellSin,
  // swellCos), and the "time" halves are the same for every pixel.
  const timeSin = Math.sin(now * SHIMMER_SPEED);
  const timeCos = Math.cos(now * SHIMMER_SPEED);
  for (let i = 0; i < layer.packedPixels.length; i++) {
    const shade = Math.floor(layer.shade[i] + timeSin * layer.swellCos[i] + timeCos * layer.swellSin[i]);
    if (shade <= 0) {
      layer.packedPixels[i] = 0; // Clear sky: a see-through pixel.
    } else {
      layer.packedPixels[i] = layer.colors[layer.firstColor[i] + Math.min(shade, SHADES) - 1];
    }
  }
  layer.context.putImageData(layer.image, 0, 0);
}

// ---- 4. Bending round the hole ----

// Where a layer's top left tile starts on screen right now, in screen pixels.
type Placement = { left: number; top: number };

// The cloud colour at a point on screen, as a packed colour (0 if the sky is
// clear there). The near layer is in front, so it is looked at first.
function cloudColorAt(nebula: Nebula, placements: Placement[], x: number, y: number) {
  for (let i = nebula.layers.length - 1; i >= 0; i--) {
    const layer = nebula.layers[i];
    const { width, height } = layer.settings;
    const column = Math.floor((x - placements[i].left) / SCREEN_PIXELS_PER_CLOUD_PIXEL);
    const row = Math.floor((y - placements[i].top) / SCREEN_PIXELS_PER_CLOUD_PIXEL);
    // The tile repeats, so wrap the position round into it.
    const packed = layer.packedPixels[wrapAround(row, height) * width + wrapAround(column, width)];
    if (packed !== 0) {
      return packed;
    }
  }
  return 0;
}

// Redraws the square of sky round the black hole with the clouds bent.
// For every cloud-sized pixel in the square: work out where the light we see
// there really came from, and copy the cloud colour from that place instead.
function bendCloudsRoundHole(nebula: Nebula, context: CanvasRenderingContext2D, placements: Placement[]) {
  const pixel = SCREEN_PIXELS_PER_CLOUD_PIXEL;
  const hole = holeOnScreen;
  const reach = bendingReach();
  // The square's size in cloud pixels, and where its corner is on screen.
  const size = Math.ceil(reach / pixel) * 2;
  // The corner is lined up with the far layer's pixels, so the square's edges cannot be seen.
  const left = Math.round((hole.x - placements[0].left) / pixel) * pixel + placements[0].left - size / 2 * pixel;
  const top = Math.round((hole.y - placements[0].top) / pixel) * pixel + placements[0].top - size / 2 * pixel;

  if (nebula.bentPatch.canvas.width !== size) {
    nebula.bentPatch.canvas.width = size;
    nebula.bentPatch.canvas.height = size;
    nebula.bentPatch.image = nebula.bentPatch.context.createImageData(size, size);
    nebula.bentPatch.packedPixels = new Uint32Array(nebula.bentPatch.image.data.buffer);
  }
  const packedPixels = nebula.bentPatch.packedPixels;

  for (let row = 0; row < size; row++) {
    for (let column = 0; column < size; column++) {
      // This pixel's place on screen, measured from the hole.
      const fromHoleX = left + (column + 0.5) * pixel - hole.x;
      const fromHoleY = top + (row + 0.5) * pixel - hole.y;
      const seenDistance = Math.hypot(fromHoleX, fromHoleY);
      let packed = 0;
      if (seenDistance >= hole.shadowRadius) {
        packed = bentCloudColor(nebula, placements, fromHoleX, fromHoleY, seenDistance, reach);
      }
      // Inside the shadow the pixel stays see-through: that part is hidden behind the hole itself.
      packedPixels[row * size + column] = packed;
    }
  }
  nebula.bentPatch.context.putImageData(nebula.bentPatch.image, 0, 0);
  context.clearRect(left, top, size * pixel, size * pixel);
  context.drawImage(nebula.bentPatch.canvas, left, top, size * pixel, size * pixel);
}

// The colour to show at a point `seenDistance` pixels from the hole, in the direction (fromHoleX, fromHoleY).
function bentCloudColor(nebula: Nebula, placements: Placement[], fromHoleX: number, fromHoleY: number, seenDistance: number, reach: number) {
  const hole = holeOnScreen;
  if (seenDistance >= reach) {
    // Too far from the hole to be bent: show what is really there.
    return cloudColorAt(nebula, placements, hole.x + fromHoleX, hole.y + fromHoleY);
  }
  // The light came from the same direction, but from a different distance.
  const trueDistance = whereLightCameFrom(seenDistance);
  const trueX = hole.x + fromHoleX / seenDistance * trueDistance;
  const trueY = hole.y + fromHoleY / seenDistance * trueDistance;
  const packed = cloudColorAt(nebula, placements, trueX, trueY);
  if (packed === 0) {
    return 0;
  }
  // Light that came round from behind the hole arrives dim.
  if (trueDistance < 0) {
    return scalePackedColor(packed, 0.55);
  }
  // Light that skims the ring is gathered toward us and arrives brighter:
  // up to nearly twice as bright exactly on the ring, fading either side of it.
  const ringRadius = hole.ringRadius;
  const nearRing = Math.max(0, 1 - Math.abs(seenDistance - ringRadius) / (ringRadius * 0.3));
  if (nearRing === 0) {
    return packed;
  }
  return scalePackedColor(packed, 1 + 0.9 * nearRing);
}

// ---- 5. What Sky.tsx calls ----

export type Nebula = {
  layers: CloudLayer[]; // Far layer first, built progressively across idle slices.
  theme: CosmosTheme;
  nextLayerIndex: number; // How many layers from LAYERS have been generated so far.
  repaints: number; // How many shimmer repaints have been done. Zero means nothing is painted yet.
  repaintedAt: number; // When the last one was, in seconds.
  // A small picture for the bent square of sky round the black hole.
  bentPatch: { canvas: HTMLCanvasElement; context: CanvasRenderingContext2D; image: ImageData; packedPixels: Uint32Array };
};

// Reused across client-side route transitions so navigating never recomputes noise maps.
let cachedNebula: Nebula | null = null;

export function createNebula(theme: CosmosTheme = "observatory"): Nebula {
  if (cachedNebula) {
    if (cachedNebula.theme !== theme) {
      setNebulaTheme(cachedNebula, theme);
    }
    return cachedNebula;
  }
  const { canvas, context } = createCanvas(1, 1);
  const image = context.createImageData(1, 1);
  cachedNebula = {
    layers: [],
    theme,
    nextLayerIndex: 0,
    repaints: 0,
    repaintedAt: -Infinity,
    bentPatch: { canvas, context, image, packedPixels: new Uint32Array(image.data.buffer) },
  };
  return cachedNebula;
}

// Builds one nebula cloud layer per idle slice so initial paint stays silky smooth.
// Returns true while more layers remain to be built.
export function buildNextNebulaLayer(nebula: Nebula) {
  if (nebula.nextLayerIndex >= LAYERS.length) {
    return false;
  }
  const layer = createCloudLayer(LAYERS[nebula.nextLayerIndex], nebula.theme);
  repaintCloudLayer(layer, 0);
  nebula.layers.push(layer);
  nebula.nextLayerIndex++;
  nebula.repaints = Math.max(nebula.repaints, nebula.layers.length);
  return nebula.nextLayerIndex < LAYERS.length;
}

// Switches all cloud layers to a new cosmos palette without regenerating noise maps.
export function setNebulaTheme(nebula: Nebula, theme: CosmosTheme) {
  nebula.theme = theme;
  for (const layer of nebula.layers) {
    layer.colors = packLayerColors(layer.settings.colorSets, theme);
  }
  nebula.repaints = 0;
}

// Draws the clouds onto the sky.
//   width, height  the size of the screen, in pixels
//   cameraY        how far the page is scrolled, in pixels
//   now            the time, in seconds
//   still          true for visitors who asked for less motion: no shimmer and no drift
export function drawNebula(nebula: Nebula, context: CanvasRenderingContext2D, width: number, height: number, cameraY: number, now: number, still: boolean) {
  if (nebula.layers.length === 0) {
    return;
  }
  const time = still ? 0 : now;
  if (nebula.repaints === 0) {
    // Paint every generated layer after a theme change.
    for (const layer of nebula.layers) {
      repaintCloudLayer(layer, time);
    }
    nebula.repaints = nebula.layers.length;
    nebula.repaintedAt = now;
  } else if (!still && now - nebula.repaintedAt >= SECONDS_BETWEEN_SHIMMERS) {
    // After that: one layer at a time, taking turns, to spread the work out.
    repaintCloudLayer(nebula.layers[nebula.repaints % nebula.layers.length], time);
    nebula.repaints++;
    nebula.repaintedAt = now;
  }

  // Keeps the cloud pixels as hard-edged squares when they are drawn four times larger.
  context.imageSmoothingEnabled = false;
  const pixel = SCREEN_PIXELS_PER_CLOUD_PIXEL;
  const placements: Placement[] = [];
  for (const layer of nebula.layers) {
    const tileWidth = layer.settings.width * pixel;
    const tileHeight = layer.settings.height * pixel;
    // The drift moves a whole cloud pixel at a time, as hand-drawn animation would.
    const drift = Math.floor(time / layer.settings.secondsPerDriftStep) * pixel;
    // The first tile starts at or before the screen's top left corner.
    const left = -wrapAround(drift, tileWidth);
    const top = -(Math.round(cameraY * layer.settings.scrollShare) % tileHeight);
    placements.push({ left, top });
    for (let y = top; y < height; y += tileHeight) {
      for (let x = left; x < width; x += tileWidth) {
        context.drawImage(layer.picture, x, y, tileWidth, tileHeight);
      }
    }
  }
  if (holeOnScreen.ringRadius > 0) {
    bendCloudsRoundHole(nebula, context, placements);
  }
}
