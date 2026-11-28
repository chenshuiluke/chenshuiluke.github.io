// Draws the UFOs.
//
// Each UFO is a tiny picture, 32 by 26 pixels: an alien under a glass dome on
// a saucer. It is drawn here pixel by pixel, the way you would colour squares
// on graph paper, and shown at twice that size.
//
// There are three aliens ("crews"), and ten pictures of each so they can
// move: pictures 0 to 6 are cruising, 7 is a blink, 8 and 9 are panicking.
// All thirty are painted once, side by side on one big picture (the "sheet"),
// and after that drawing a UFO is just copying the right rectangle out of it.
//
// In this file, top to bottom:
//   1. Colours and the two basic tools (set a pixel, fill a rectangle)
//   2. Painting one picture, a part at a time
//   3. createUfoSheet, copyUfoPicture
//   4. drawUfo, with its booster flame and tractor beam
//
// How UFOs behave is in ufos.ts.
import { createCanvas, type Rgb } from "./pixel-art";
import { BEAM_SECONDS, CREWS, type Ufo } from "./ufos";

// ---- 1. Colours and basic tools ----

export const UFO_WIDTH = 32; // pixels
export const UFO_HEIGHT = 26; // pixels
const SCREEN_PIXELS_PER_UFO_PIXEL = 2;
const PICTURES_PER_CREW = 10;
const BLINK_PICTURE = 7;
const FIRST_PANIC_PICTURE = 8;

const INK: Rgb = [13, 19, 40]; // The dark outline.
const GLASS: Rgb = [24, 52, 74];
const GLASS_LIGHT: Rgb = [116, 205, 219];
const CREAM: Rgb = [250, 237, 191];
const EYE: Rgb = [9, 17, 33];
const RED: Rgb = [255, 99, 97];

// Each crew's colours: the alien's skin (with a lighter and a darker shade)
// and its saucer's body and trim.
type CrewColors = { skin: Rgb; skinLight: Rgb; skinShade: Rgb; hull: Rgb; hullShade: Rgb; trim: Rgb };
const CREW_COLORS: CrewColors[] = [
  // 0: the mint pilot, with two big slanted eyes
  { skin: [144, 220, 109], skinLight: [213, 255, 152], skinShade: [54, 119, 97], hull: [111, 172, 188], hullShade: [69, 107, 117], trim: [151, 245, 224] },
  // 1: the violet cyclops, with one large eye
  { skin: [184, 137, 229], skinLight: [237, 188, 250], skinShade: [94, 69, 153], hull: [179, 134, 105], hullShade: [111, 83, 65], trim: [255, 204, 109] },
  // 2: the coral navigator, with three eyes and tentacles
  { skin: [244, 135, 121], skinLight: [255, 210, 161], skinShade: [157, 71, 105], hull: [115, 127, 193], hullShade: [71, 79, 120], trim: [191, 177, 255] },
];

// Colours one pixel of a UFO picture. (0, 0) is the top left corner.
// `pixels` holds four numbers per pixel: red, green, blue, solidness.
function dot(pixels: Uint8ClampedArray, x: number, y: number, color: Rgb) {
  if (x < 0 || y < 0 || x >= UFO_WIDTH || y >= UFO_HEIGHT) {
    return;
  }
  const offset = (y * UFO_WIDTH + x) * 4;
  pixels[offset] = color[0];
  pixels[offset + 1] = color[1];
  pixels[offset + 2] = color[2];
  pixels[offset + 3] = 255;
}

// Colours a rectangle: its left edge, top edge, width and height, in pixels.
function box(pixels: Uint8ClampedArray, left: number, top: number, width: number, height: number, color: Rgb) {
  for (let y = top; y < top + height; y++) {
    for (let x = left; x < left + width; x++) {
      dot(pixels, x, y, color);
    }
  }
}

// ---- 2. Painting one picture ----

// Paints picture number `picture` (0 to 9) of crew number `crew` into `pixels`.
// Later parts are painted over earlier ones.
function paintUfo(pixels: Uint8ClampedArray, crew: number, picture: number) {
  pixels.fill(0);
  const colors = CREW_COLORS[crew];
  const panicking = picture >= FIRST_PANIC_PICTURE;
  const blinking = picture === BLINK_PICTURE;

  paintAerial(pixels, colors, picture, panicking);
  paintDome(pixels);
  paintHead(pixels, colors);
  if (crew === 0) {
    paintTwoEyes(pixels, colors, blinking);
  } else if (crew === 1) {
    paintOneEye(pixels, colors, blinking);
  } else {
    paintThreeEyes(pixels, picture, blinking);
  }
  paintMouth(pixels, crew, panicking);
  paintSaucer(pixels, colors);
  paintRunningLights(pixels, colors, picture, panicking);
  if (crew === 2) {
    paintTentacles(pixels, colors, picture);
  }
  paintEngineGlow(pixels, colors, picture);
}

// The aerial on top, with a bulb that blinks (red in a panic).
function paintAerial(pixels: Uint8ClampedArray, colors: CrewColors, picture: number, panicking: boolean) {
  box(pixels, 15, 2, 2, 2, INK);
  let bulb = picture % 4 < 2 ? colors.trim : CREAM;
  if (panicking) {
    bulb = RED;
  }
  box(pixels, 15, 0, 2, 2, bulb);
}

// The glass dome: a dark outline, then the glass, then highlights where light catches it.
function paintDome(pixels: Uint8ClampedArray) {
  box(pixels, 12, 3, 8, 1, INK);
  box(pixels, 10, 4, 12, 1, INK);
  box(pixels, 9, 5, 14, 1, INK);
  box(pixels, 8, 6, 16, 7, INK);
  box(pixels, 12, 4, 8, 1, GLASS_LIGHT);
  box(pixels, 10, 5, 12, 1, GLASS);
  box(pixels, 9, 6, 14, 7, GLASS);
  box(pixels, 10, 6, 1, 3, GLASS_LIGHT);
  dot(pixels, 11, 5, GLASS_LIGHT);
  dot(pixels, 11, 6, CREAM);
  dot(pixels, 21, 8, GLASS_LIGHT);
  dot(pixels, 21, 9, GLASS_LIGHT);
}

// The alien's head, which fills most of the dome: lighter on the left, shaded on the right and below.
function paintHead(pixels: Uint8ClampedArray, colors: CrewColors) {
  box(pixels, 12, 5, 8, 1, colors.skinLight);
  box(pixels, 11, 6, 10, 5, colors.skin);
  box(pixels, 12, 11, 8, 2, colors.skinShade);
  box(pixels, 11, 6, 1, 4, colors.skinLight);
  box(pixels, 20, 6, 1, 5, colors.skinShade);
}

// The mint pilot: two big dark slanted eyes, and the tips of two feelers.
function paintTwoEyes(pixels: Uint8ClampedArray, colors: CrewColors, blinking: boolean) {
  if (blinking) {
    box(pixels, 12, 8, 3, 1, EYE);
    box(pixels, 17, 8, 3, 1, EYE);
  } else {
    box(pixels, 12, 7, 3, 3, EYE);
    box(pixels, 17, 7, 3, 3, EYE);
    // One corner of each eye is painted back to skin, which makes the eyes slant.
    dot(pixels, 14, 9, colors.skin);
    dot(pixels, 17, 9, colors.skin);
    // A glint in each.
    dot(pixels, 13, 7, CREAM);
    dot(pixels, 18, 7, CREAM);
  }
  dot(pixels, 12, 4, colors.skin);
  dot(pixels, 19, 4, colors.skin);
}

// The violet cyclops: one large eye, and little horns.
function paintOneEye(pixels: Uint8ClampedArray, colors: CrewColors, blinking: boolean) {
  dot(pixels, 10, 6, colors.skinLight);
  dot(pixels, 21, 6, colors.skinShade);
  if (blinking) {
    box(pixels, 13, 8, 6, 1, EYE);
    return;
  }
  box(pixels, 13, 6, 6, 5, CREAM);
  box(pixels, 15, 7, 2, 3, EYE);
  dot(pixels, 15, 7, GLASS_LIGHT);
}

// The coral navigator: three eyes that glance left and right.
function paintThreeEyes(pixels: Uint8ClampedArray, picture: number, blinking: boolean) {
  for (let eye = 0; eye < 3; eye++) {
    const left = 12 + eye * 3;
    if (blinking) {
      box(pixels, left, 7, 2, 1, EYE);
      continue;
    }
    box(pixels, left, 6, 2, 3, CREAM);
    const lookingRight = picture % 4 >= 2;
    dot(pixels, left + (lookingRight ? 1 : 0), 7, EYE);
  }
}

// A small line for a mouth, or wide open in a panic, with a bead of sweat on the dome.
function paintMouth(pixels: Uint8ClampedArray, crew: number, panicking: boolean) {
  if (panicking) {
    box(pixels, 15, 10, 2, 2, EYE);
    dot(pixels, 22, 6, CREAM);
    dot(pixels, 22, 7, GLASS_LIGHT);
    return;
  }
  // The cyclops has a wider mouth.
  if (crew === 1) {
    box(pixels, 14, 11, 4, 1, EYE);
  } else {
    box(pixels, 15, 11, 2, 1, EYE);
  }
}

// The saucer: its outline first, then a lit top, the body, and a shaded underside.
function paintSaucer(pixels: Uint8ClampedArray, colors: CrewColors) {
  box(pixels, 6, 13, 20, 1, INK);
  box(pixels, 3, 14, 26, 1, INK);
  box(pixels, 1, 15, 30, 1, INK);
  box(pixels, 0, 16, 32, 2, INK);
  box(pixels, 1, 18, 30, 1, INK);
  box(pixels, 4, 19, 24, 1, INK);
  box(pixels, 8, 20, 16, 1, INK);
  box(pixels, 7, 13, 18, 1, colors.trim);
  box(pixels, 4, 14, 24, 1, colors.hull);
  box(pixels, 6, 14, 8, 1, CREAM);
  box(pixels, 2, 15, 28, 1, colors.hull);
  box(pixels, 1, 16, 30, 1, colors.hull);
  // Where the lit body meets the shaded underside, the two colours alternate
  // pixel by pixel. That is how pixel art makes a soft edge.
  for (let x = 1; x < 31; x++) {
    dot(pixels, x, 17, x % 2 === 1 ? colors.hull : colors.hullShade);
  }
  box(pixels, 2, 18, 28, 1, colors.hullShade);
  box(pixels, 5, 19, 22, 1, GLASS);
}

// Five lights along the saucer's rim. A bright one chases round them; in a panic they all flash red.
function paintRunningLights(pixels: Uint8ClampedArray, colors: CrewColors, picture: number, panicking: boolean) {
  for (let light = 0; light < 5; light++) {
    let color = colors.hullShade;
    // Where this light is in the chase: 0 is the bright one, 1 the one just behind it.
    const placeInChase = (light + picture) % 5;
    if (placeInChase === 0) {
      color = CREAM;
    }
    if (placeInChase === 1) {
      color = colors.trim;
    }
    if (panicking) {
      color = (picture + light) % 2 === 1 ? RED : CREAM;
    }
    box(pixels, 3 + light * 6, 16, 2, 1, color);
  }
}

// The coral navigator's three tentacles, draped over the saucer's rim and waving.
function paintTentacles(pixels: Uint8ClampedArray, colors: CrewColors, picture: number) {
  for (let tentacle = 0; tentacle < 3; tentacle++) {
    const left = 11 + tentacle * 4;
    const length = 2 + (picture + tentacle) % 2;
    box(pixels, left, 12, 2, length, colors.skin);
    dot(pixels, left, 12 + length - 1, colors.skinLight);
  }
}

// The glow of the engine underneath, flickering from one picture to the next.
function paintEngineGlow(pixels: Uint8ClampedArray, colors: CrewColors, picture: number) {
  box(pixels, 11, 20, 10, 1, colors.trim);
  box(pixels, 12, 21, 8, 1, picture % 2 === 1 ? CREAM : GLASS_LIGHT);
  for (let x = 13; x < 19; x++) {
    if ((x + picture) % 2 === 1) {
      dot(pixels, x, 22, GLASS_LIGHT);
    }
  }
  dot(pixels, 15 + picture % 2, 23, GLASS_LIGHT);
}

// ---- 3. The sheet of every picture ----

// Paints all thirty pictures onto one sheet: a row for each crew, a column for each picture.
export function createUfoSheet() {
  const { canvas, context } = createCanvas(UFO_WIDTH * PICTURES_PER_CREW, UFO_HEIGHT * CREWS);
  const image = context.createImageData(UFO_WIDTH, UFO_HEIGHT);
  for (let crew = 0; crew < CREWS; crew++) {
    for (let picture = 0; picture < PICTURES_PER_CREW; picture++) {
      paintUfo(image.data, crew, picture);
      context.putImageData(image, picture * UFO_WIDTH, crew * UFO_HEIGHT);
    }
  }
  return canvas;
}

// Copies one UFO's picture off the sheet into a small picture of its own.
// Used when the black hole swallows a UFO, to show pieces of it circling the hole.
export function copyUfoPicture(sheet: HTMLCanvasElement, ufo: Ufo) {
  const { canvas, context } = createCanvas(UFO_WIDTH, UFO_HEIGHT);
  const picture = ufo.panicking ? FIRST_PANIC_PICTURE : 0;
  context.drawImage(sheet, picture * UFO_WIDTH, ufo.crew * UFO_HEIGHT, UFO_WIDTH, UFO_HEIGHT, 0, 0, UFO_WIDTH, UFO_HEIGHT);
  return canvas;
}

// ---- 4. Drawing a UFO on the page ----

// Draws one UFO. `now` is the time in seconds, which picks the picture and drives the bobbing.
export function drawUfo(context: CanvasRenderingContext2D, sheet: HTMLCanvasElement, ufo: Ufo, now: number) {
  // Cruising cycles through pictures 0 to 7, four a second (each crew starts at
  // a different one). Panicking swaps between 8 and 9, twice a second.
  let picture = Math.floor(now * 4 + ufo.crew * 2) % FIRST_PANIC_PICTURE;
  if (ufo.panicking) {
    picture = FIRST_PANIC_PICTURE + Math.floor(now * 2) % 2;
  }
  const width = UFO_WIDTH * SCREEN_PIXELS_PER_UFO_PIXEL;
  const height = UFO_HEIGHT * SCREEN_PIXELS_PER_UFO_PIXEL;
  // A new UFO fades in over its first half second.
  const visibility = Math.min(1, ufo.age * 2);
  // It bobs gently up and down by two pixels.
  const bob = Math.sin(now * 2 + ufo.crew) * 2;

  context.save();
  context.imageSmoothingEnabled = false;
  context.globalAlpha = visibility;
  context.translate(Math.round(ufo.body.x), Math.round(ufo.body.y + bob));
  if (ufo.boosting) {
    drawBoosterFlame(context, ufo.thrustAngle, now);
  }
  if (ufo.beamSecondsLeft > 0) {
    // The beam starts just under the saucer.
    drawTractorBeam(context, ufo.beamSecondsLeft, now, Math.floor(height / 2) - SCREEN_PIXELS_PER_UFO_PIXEL);
  }
  context.globalAlpha = visibility;
  context.drawImage(
    sheet,
    picture * UFO_WIDTH, ufo.crew * UFO_HEIGHT, UFO_WIDTH, UFO_HEIGHT,
    -Math.floor(width / 2), -Math.floor(height / 2), width, height,
  );
  context.restore();
}

// The flame behind a UFO whose boosters are firing: three bars, one inside
// the next, pointing away from the direction it is pushing.
// Each fillRect is (left, top, width, height), measured from the UFO's centre
// with the direction of travel to the right.
function drawBoosterFlame(context: CanvasRenderingContext2D, thrustAngle: number, now: number) {
  context.save();
  context.rotate(thrustAngle);
  // The sizes below are in half screen pixels.
  context.scale(0.5, 0.5);
  // The flame is 0, 3 or 6 units longer, changing eight times a second.
  const extraLength = (Math.floor(now * 8) % 3) * 3;
  context.fillStyle = "#6d59c4";
  context.fillRect(-82 - extraLength, -5, 38 + extraLength, 10);
  context.fillStyle = "#68e3ed";
  context.fillRect(-71 - extraLength, -3, 28 + extraLength, 6);
  context.fillStyle = "#fff0c2";
  context.fillRect(-60, -2, 17, 4);
  context.restore();
}

// The cow, one line of text per row of its pixels: W white, B black, P pink, and a dot for nothing.
const COW = [
  ".BWWWBWW..",
  "WWWBWWWWWB",
  ".WWWWWWWPW",
  ".W.W..W.W.",
];
const COW_COLORS: Record<string, string> = { W: "#f6f1e4", B: "#1b1b2b", P: "#ff9fb0" };
const BEAM_ROWS = 30; // The beam is this many UFO pixels tall.

// A cone of green light under the saucer, with a cow on its way up.
// `top` is where the beam starts, in screen pixels below the UFO's centre.
function drawTractorBeam(context: CanvasRenderingContext2D, secondsLeft: number, now: number, top: number) {
  const pixel = SCREEN_PIXELS_PER_UFO_PIXEL;
  // 0 as the beam switches on, 1 as it ends.
  const progress = 1 - secondsLeft / BEAM_SECONDS;
  // The beam fades out over its last third of a second.
  const fadingOut = Math.min(1, secondsLeft * 3);
  // It shoots downward quickly at first, then holds at full length.
  const rowsShown = Math.min(BEAM_ROWS, Math.floor(progress * 8 * BEAM_ROWS));
  // Changes eight times a second, which makes the dotted light shimmer.
  const shimmer = Math.floor(now * 8);

  for (let row = 0; row < rowsShown; row++) {
    // The beam widens as it goes down. This is half its width at this row, in UFO pixels.
    const halfWidth = 3 + Math.floor(row * 0.3);
    // ...and gets fainter.
    context.globalAlpha = 0.34 * (1 - row / BEAM_ROWS * 0.6) * fadingOut;
    for (let column = -halfWidth; column < halfWidth; column++) {
      // Only every other pixel is lit, in a chessboard that shifts with the shimmer.
      const lit = (column + row + shimmer) % 2 === 0;
      if (!lit) {
        continue;
      }
      const onEdge = Math.abs(column) >= halfWidth - 1;
      context.fillStyle = onEdge ? "#7df2c4" : "#d6ffe9";
      context.fillRect(column * pixel, top + row * pixel, pixel, pixel);
    }
  }

  // The cow appears a moment after the beam switches on and is gone just before it ends.
  if (progress < 0.12 || progress > 0.94) {
    return;
  }
  // 0 when the cow is at the bottom of the beam, 1 when it reaches the saucer.
  const rise = (progress - 0.12) / 0.82;
  const cowTop = top + Math.round((BEAM_ROWS - 6) * (1 - rise)) * pixel;
  // It swings one pixel left and right as it rises.
  const sway = Math.round(Math.sin(now * 5)) * pixel;
  context.globalAlpha = fadingOut;
  for (let row = 0; row < COW.length; row++) {
    for (let column = 0; column < COW[row].length; column++) {
      const letter = COW[row][column];
      if (letter === ".") {
        continue;
      }
      context.fillStyle = COW_COLORS[letter];
      context.fillRect((column - 5) * pixel + sway, cowTop + row * pixel, pixel, pixel);
    }
  }
}
