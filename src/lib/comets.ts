// Comets: glowing fireballs that fly across the page trailing embers.
//
// A comet has three parts you can see:
//   the fireball   a white-hot core inside a coloured glow
//   a streak       a thin bright line straight behind it
//   embers         hundreds of small squares of fire that peel off and burn out
//
// In this file, top to bottom:
//   1. The comet and how it is launched     Comet, launchComet, isFlying, endFlight
//   2. Remembering where it has been        recordTrail
//   3. Embers                               updateEmbers
//   4. Drawing                              drawEmbers, drawFireball
//
// The simulation calls these from step-physics.ts (moving) and draw-space.ts
// (drawing), both in src/components/SpaceSimulation/. Gravity moves the
// comet's body like any other: see gravity.ts.
import type { CosmosTheme } from "./cosmos-theme";
import type { Body } from "./gravity";
import { createCanvas, ditherThreshold, keepBetween, type Rgb } from "./pixel-art";
import { isNearView, randomPointOutsideView, type View } from "./screen";

// ---- 1. The comet ----

// Where the fireball was at one moment.
type TrailPoint = {
  x: number;
  y: number;
  angleDegrees: number; // Which way it was heading.
  time: number; // When, in seconds since launch.
};

// One small square of fire. It is thrown backward off the fireball and then
// flies in a straight line: it does not follow the comet's later turns.
type Ember = {
  bornAt: number; // Seconds since the comet's launch.
  secondsToBurn: number; // How long it lasts.
  isSpark: boolean; // Sparks are tiny, bright and long-lived. The rest are flames that shrink as they cool.
  x: number; // Where the fireball was when this ember was born...
  y: number;
  offsetX: number; // ...how far from that spot it starts, in pixels...
  offsetY: number;
  speedX: number; // ...and how fast it flies from there, in pixels per second.
  speedY: number;
  size: number; // A flame's width when new, in pixels.
};

export type Comet = {
  body: Body; // Where it is and how fast it is going. Gravity moves this.
  launchIn: number; // Seconds until it sets off. Zero or less once it is flying.
  age: number; // Seconds since it set off.
  // When its flight ended, in seconds since launch: it escaped off the page or
  // was swallowed. While it is still flying this is Infinity ("not yet").
  endedAt: number;
  hue: number; // Its colour, as degrees round the colour wheel: 0 red, 120 green, 240 blue.
  trail: TrailPoint[]; // Where the fireball has been over the last TRAIL_SECONDS, oldest first.
  embers: Ember[]; // The embers burning right now.
  lastEmberNumber: number; // Embers are numbered from 0 in the order they are born. This is the newest one born so far.
};

// Theme-curated comet hues harmonized with observatory, aurora, and supernova palettes.
const COMET_HUES: Record<CosmosTheme, number[]> = {
  observatory: [18, 40, 166, 196, 258, 338],
  aurora: [152, 174, 194, 214, 260, 138],
  supernova: [8, 22, 38, 344, 318, 48],
  eclipse: [42, 48, 36, 254, 52, 28],
};
const COMET_MASS = 0.15; // Almost nothing: comets are pulled by planets but barely pull back.
const LAUNCH_MARGIN = 48; // Comets start this many pixels off screen.
const SLOWEST_LAUNCH = 90; // pixels per second
const FASTEST_LAUNCH = 150; // pixels per second
const WORTH_AIMING_AT = 30; // Comets aim near planets at least this heavy, to get an interesting curved path.
const AIM_SCATTER = 180; // ...but miss the planet's centre by up to half this many pixels.
const TRAIL_SECONDS = 1.4;

// Starts a new comet just off screen, aimed across the screen.
// `planets` are the things it might aim near. `launchIn` is how long it waits before setting off.
export function launchComet(
  view: View,
  planets: Body[],
  launchIn: number,
  theme: CosmosTheme = "observatory",
): Comet {
  const start = randomPointOutsideView(view, LAUNCH_MARGIN);

  // Aim at a random point in the middle of the screen...
  let aimX = view.left + (view.right - view.left) * (0.15 + Math.random() * 0.7);
  let aimY = view.top + (view.bottom - view.top) * (0.15 + Math.random() * 0.7);
  // ...or, better, near a planet that is on screen. Gravity then bends the path round it.
  const planetsOnScreen = planets.filter((planet) => planet.mass > WORTH_AIMING_AT && isNearView(planet.x, planet.y, view, 0));
  if (planetsOnScreen.length > 0) {
    const planet = planetsOnScreen[Math.floor(Math.random() * planetsOnScreen.length)];
    aimX = planet.x + (Math.random() - 0.5) * AIM_SCATTER;
    aimY = planet.y + (Math.random() - 0.5) * AIM_SCATTER;
  }

  const gapX = aimX - start.x;
  const gapY = aimY - start.y;
  const distance = Math.hypot(gapX, gapY);
  const speed = SLOWEST_LAUNCH + Math.random() * (FASTEST_LAUNCH - SLOWEST_LAUNCH);
  const angleDegrees = Math.atan2(gapY, gapX) * 180 / Math.PI;
  const hues = COMET_HUES[theme];
  return {
    body: { x: start.x, y: start.y, speedX: gapX / distance * speed, speedY: gapY / distance * speed, mass: COMET_MASS },
    launchIn,
    age: 0,
    endedAt: Infinity,
    hue: hues[Math.floor(Math.random() * hues.length)],
    trail: [{ x: start.x, y: start.y, angleDegrees, time: 0 }],
    embers: [],
    lastEmberNumber: -1,
  };
}

// Is the comet still flying? (False once it has escaped or been swallowed.)
export function isFlying(comet: Comet) {
  return comet.endedAt === Infinity;
}

// Ends the flight. The fireball disappears at once; the embers it has already
// thrown off keep burning for a moment.
export function endFlight(comet: Comet) {
  comet.endedAt = comet.age;
}

// ---- 2. Where it has been ----

// Notes down where the fireball is now, and forgets points older than TRAIL_SECONDS.
// Call this once for every step the comet moves.
export function recordTrail(comet: Comet) {
  const body = comet.body;
  const angleDegrees = Math.atan2(body.speedY, body.speedX) * 180 / Math.PI;
  comet.trail.push({ x: body.x, y: body.y, angleDegrees, time: comet.age });
  // Always keep at least two points, so there is something to measure between.
  while (comet.trail.length > 2 && comet.trail[1].time < comet.age - TRAIL_SECONDS) {
    comet.trail.shift();
  }
}

// Where the fireball was, and which way it was heading, at a past `time`.
// The trail only holds separate moments, so this finds the two recorded points
// either side of `time` and returns the spot the right fraction of the way between them.
function whereItWasAt(comet: Comet, time: number) {
  const trail = comet.trail;
  // The points are recorded at even gaps, so the right one can be worked out directly instead of searched for.
  const gap = trail.length > 1 ? trail[1].time - trail[0].time : 1;
  const index = keepBetween(Math.floor((time - trail[0].time) / gap), 0, trail.length - 1);
  const before = trail[index];
  const after = trail[Math.min(index + 1, trail.length - 1)];
  let fraction = 0;
  if (after !== before) {
    fraction = keepBetween((time - before.time) / (after.time - before.time), 0, 1);
  }
  // The turn from one heading to the next, the short way round. (From 350
  // degrees to 10 is a turn of +20, not -340.)
  const turn = ((after.angleDegrees - before.angleDegrees + 540) % 360) - 180;
  return {
    x: before.x + (after.x - before.x) * fraction,
    y: before.y + (after.y - before.y) * fraction,
    angleDegrees: before.angleDegrees + turn * fraction,
  };
}

// ---- 3. Embers ----

const EMBERS_PER_SECOND = 240;

// Gives a number from 0 to 1 that looks random but is always the same for the
// same `seed`. Each ember's size, speed and so on are made this way from its
// number, so no two embers look alike, yet nothing has to be remembered about them.
//
// How: the sine of a big number wobbles so fast that its digits after the
// decimal point are, for our purposes, unpredictable. This keeps just those digits.
function repeatableRandom(seed: number) {
  const wobble = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return wobble - Math.floor(wobble);
}

// Makes ember number `number` of this comet.
function createEmber(comet: Comet, number: number): Ember {
  const bornAt = number / EMBERS_PER_SECOND;
  // Mixing in the comet's colour means two comets do not throw identical embers.
  const seed = number + comet.hue * 13;
  // About one ember in five is a spark.
  const isSpark = repeatableRandom(seed + 2) > 0.78;
  let secondsToBurn = 0.22 + repeatableRandom(seed + 1) * 0.55;
  if (isSpark) {
    secondsToBurn = 0.65 + repeatableRandom(seed + 1) * 0.65;
  }
  const origin = whereItWasAt(comet, bornAt);
  const heading = origin.angleDegrees * Math.PI / 180;
  // An arrow one pixel long pointing the way the comet was flying.
  const forwardX = Math.cos(heading);
  const forwardY = Math.sin(heading);
  // The ember is thrown backward, and a random amount to one side. Sparks fly wider.
  const backwardSpeed = 20 + repeatableRandom(seed + 4) * 55;
  const sidewaysSpeed = (repeatableRandom(seed + 3) - 0.5) * (isSpark ? 110 : 55);
  // It starts 8 pixels behind the fireball's centre, up to 10 pixels to either side.
  const startSideways = (repeatableRandom(seed + 5) - 0.5) * 20;
  return {
    bornAt,
    secondsToBurn,
    isSpark,
    x: origin.x,
    y: origin.y,
    offsetX: -forwardX * 8 - forwardY * startSideways,
    offsetY: -forwardY * 8 + forwardX * startSideways,
    speedX: -forwardX * backwardSpeed - forwardY * sidewaysSpeed,
    speedY: -forwardY * backwardSpeed + forwardX * sidewaysSpeed,
    size: 8 + repeatableRandom(seed + 6) * 10,
  };
}

// Throws off the embers that are due and drops the ones that have burnt out.
// Call this once for every step of the comet's age, flying or not.
export function updateEmbers(comet: Comet) {
  const newestDue = Math.floor(comet.age * EMBERS_PER_SECOND);
  for (let number = comet.lastEmberNumber + 1; number <= newestDue; number++) {
    // A comet whose flight has ended throws no more embers.
    const bornAt = number / EMBERS_PER_SECOND;
    if (bornAt <= comet.endedAt) {
      comet.embers.push(createEmber(comet, number));
    }
  }
  comet.lastEmberNumber = newestDue;
  comet.embers = comet.embers.filter((ember) => comet.age - ember.bornAt < ember.secondsToBurn);
}

// ---- 4. Drawing ----

// Turns a colour given as hue, saturation and lightness (the way CSS writes
// hsl colours) into red, green and blue from 0 to 255. Saturation and
// lightness are from 0 to 1. This is the standard conversion formula.
function hslToRgb(hue: number, saturation: number, lightness: number): Rgb {
  return [
    hslChannel(hue, saturation, lightness, 0),
    hslChannel(hue, saturation, lightness, 8),
    hslChannel(hue, saturation, lightness, 4),
  ];
}

// One of the three colours for hslToRgb. `shift` picks which: 0 red, 8 green, 4 blue.
function hslChannel(hue: number, saturation: number, lightness: number, shift: number) {
  const strength = saturation * Math.min(lightness, 1 - lightness);
  const position = (shift + hue / 30) % 12;
  const amount = keepBetween(Math.min(position - 3, 9 - position), -1, 1);
  return Math.round(255 * (lightness - strength * amount));
}

// How far off screen a comet can be before its fire stops being drawn.
const DRAWING_MARGIN = 200; // pixels
const EMBER_SHADES = 128;

// The colours an ember passes through as it cools, for one comet colour: 256
// ready-made CSS colours. Numbers 0 to 127 are for flames, coolest first, and
// 128 to 255 are for sparks. Transparency is part of each colour, so drawing
// an ember is just one plain square. Made the first time a comet colour is
// needed, then kept.
const emberColorsByHue = new Map<number, string[]>();
function emberColors(hue: number) {
  let colors = emberColorsByHue.get(hue);
  if (colors) {
    return colors;
  }
  colors = [];
  for (let i = 0; i < EMBER_SHADES * 2; i++) {
    const isSpark = i >= EMBER_SHADES;
    const heat = (i % EMBER_SHADES) / (EMBER_SHADES - 1); // 0 nearly burnt out, 1 just born.
    // Flames are never more than two-thirds solid, so the sky shows through. Sparks are nearly solid when hot.
    const solidness = isSpark ? heat ** 1.4 : heat * 0.65;
    // 64 steps instead of a smooth fade, for the pixel-art look.
    const steppedHeat = Math.floor(heat * 63) / 63;
    // Hotter embers lean toward yellow (a higher hue) and are lighter.
    colors.push(`hsl(${hue + steppedHeat * 35} 100% ${42 + steppedHeat ** 3 * 48}% / ${solidness})`);
  }
  emberColorsByHue.set(hue, colors);
  return colors;
}

// Draws the comet's embers. `scale` is 1 at full size (comets are smaller on phones).
export function drawEmbers(context: CanvasRenderingContext2D, comet: Comet, scale: number, view: View) {
  // A comet far off screen keeps flying, but its fire is not drawn.
  const anyOfItNearScreen = comet.trail.some((point) => isNearView(point.x, point.y, view, DRAWING_MARGIN));
  if (!anyOfItNearScreen) {
    return;
  }
  const colors = emberColors(comet.hue);
  context.globalAlpha = 1;
  // "lighter" adds each ember's light to whatever is behind it, so overlapping embers glow brighter.
  context.globalCompositeOperation = "lighter";
  for (const ember of comet.embers) {
    const age = comet.age - ember.bornAt;
    const heat = 1 - age / ember.secondsToBurn; // 1 just born, 0 burnt out.
    const x = ember.x + (ember.offsetX + ember.speedX * age) * scale;
    const y = ember.y + (ember.offsetY + ember.speedY * age) * scale;
    // Flames shrink as they cool. Sparks stay small.
    const flameSize = ember.size * heat * scale;
    const size = Math.max(1, Math.round(ember.isSpark ? 2 * scale : flameSize));
    if (!isNearView(x, y, view, size)) {
      continue;
    }
    const shade = Math.min(EMBER_SHADES - 1, Math.floor(heat * (EMBER_SHADES - 1)));
    context.fillStyle = colors[(ember.isSpark ? EMBER_SHADES : 0) + shade];
    context.fillRect(Math.round(x - size / 2), Math.round(y - size / 2), size, size);
  }
  context.globalCompositeOperation = "source-over";
}

const FIREBALL_SIZE = 32; // The fireball's picture is 32 by 32 pixels...
const FIREBALL_PIXEL = 4; // ...and each of those is drawn 4 screen pixels wide at full size.
const FLICKERS_PER_SECOND = 9;
const STREAK_DOTS = 22;

// The fireball's picture for one comet colour. There are two, nearly alike;
// swapping between them several times a second makes the fireball flicker.
// From the outside in: a faint glow, the comet's colour, then a white-hot
// core. Made the first time a comet colour is needed, then kept.
const fireballPicturesByHue = new Map<number, HTMLCanvasElement[]>();
function fireballPictures(hue: number) {
  let pictures = fireballPicturesByHue.get(hue);
  if (!pictures) {
    pictures = [paintFireball(hue, 0), paintFireball(hue, 1)];
    fireballPicturesByHue.set(hue, pictures);
  }
  return pictures;
}

// Paints one of the two fireball pictures. `flicker` is 0 or 1: picture 1 is
// a little smaller, and its dotted edges fall on different pixels.
function paintFireball(hue: number, flicker: number) {
  // Six rings of colour, from the faint outer glow to the white-hot core.
  // The fourth number is how solid the ring is (0 see-through to 255 solid).
  const rings: [Rgb, number][] = [
    [hslToRgb(hue, 0.9, 0.55), 44],
    [hslToRgb(hue, 0.95, 0.58), 100],
    [hslToRgb(hue, 1, 0.62), 176],
    [hslToRgb(hue, 1, 0.72), 255],
    [hslToRgb((hue + 15) % 360, 1, 0.86), 255],
    [hslToRgb(hue, 1, 0.96), 255],
  ];
  const radius = FIREBALL_SIZE / 2 * (flicker === 0 ? 1 : 0.9);
  const { canvas, context } = createCanvas(FIREBALL_SIZE, FIREBALL_SIZE);
  const image = context.createImageData(FIREBALL_SIZE, FIREBALL_SIZE);
  for (let y = 0; y < FIREBALL_SIZE; y++) {
    for (let x = 0; x < FIREBALL_SIZE; x++) {
      // 0 at the centre, 1 at the fireball's edge.
      const fromCentre = Math.hypot(x + 0.5 - FIREBALL_SIZE / 2, y + 0.5 - FIREBALL_SIZE / 2) / radius;
      // Brightness falls away from the centre. Adding the dither cut-off turns
      // the smooth fall into dotted steps between one ring and the next.
      const brightness = Math.max(0, 1 - fromCentre) ** 1.25 * 6.6;
      const ring = Math.floor(brightness + ditherThreshold(x + flicker, y + flicker * 2));
      if (ring <= 0) {
        continue;
      }
      const [color, solidness] = rings[Math.min(rings.length, ring) - 1];
      const offset = (y * FIREBALL_SIZE + x) * 4;
      image.data[offset] = color[0];
      image.data[offset + 1] = color[1];
      image.data[offset + 2] = color[2];
      image.data[offset + 3] = solidness;
    }
  }
  context.putImageData(image, 0, 0);
  return canvas;
}

// Draws the fireball and the thin bright streak straight behind it.
// `scale` is 1 at full size. `pull` comes from stretchNearHole in
// black-hole.ts: close to the black hole the fireball is stretched toward it.
export function drawFireball(
  context: CanvasRenderingContext2D,
  comet: Comet,
  scale: number,
  pull: { amount: number; angleDegrees: number; stretch: number; squeeze: number },
) {
  context.save();
  context.imageSmoothingEnabled = false;

  // The streak: a tapered trail of pixel dots behind the head, newest first,
  // with an incandescent core right behind the fireball.
  context.globalCompositeOperation = "lighter";
  const dotSize = Math.max(2, Math.round(4 * scale));
  let dotsDrawn = 0;
  for (let i = comet.trail.length - 1; i >= 0 && dotsDrawn < STREAK_DOTS; i -= 3) {
    const brightness = 1 - dotsDrawn / STREAK_DOTS;
    const stepSize = dotsDrawn < 5 ? dotSize + 2 : dotSize;
    const dotX = Math.round(comet.trail[i].x - stepSize / 2);
    const dotY = Math.round(comet.trail[i].y - stepSize / 2);
    context.globalAlpha = brightness * 0.85;
    context.fillStyle = `hsl(${comet.hue} 100% ${62 + brightness * 34}%)`;
    context.fillRect(dotX, dotY, stepSize, stepSize);
    if (dotsDrawn < 4) {
      context.globalAlpha = brightness * 0.9;
      context.fillStyle = "#fffcf0";
      context.fillRect(Math.round(comet.trail[i].x - 1), Math.round(comet.trail[i].y - 1), 2, 2);
    }
    dotsDrawn++;
  }

  // The fireball itself, centred on the comet.
  context.globalAlpha = 1;
  context.globalCompositeOperation = "source-over";
  context.translate(Math.round(comet.body.x), Math.round(comet.body.y));
  if (pull.amount > 0.1) {
    context.rotate(pull.angleDegrees * Math.PI / 180);
    context.scale(pull.stretch, pull.squeeze);
  }
  const size = Math.round(FIREBALL_SIZE * FIREBALL_PIXEL * scale);
  const whichPicture = Math.floor(comet.age * FLICKERS_PER_SECOND) % 2;
  context.drawImage(fireballPictures(comet.hue)[whichPicture], -size / 2, -size / 2, size, size);
  context.restore();
}

// The colour of the sparks a comet throws when the black hole pulls at it, as a CSS colour.
export function sparkColor(comet: Comet) {
  return `hsl(${comet.hue} 100% 75%)`;
}
