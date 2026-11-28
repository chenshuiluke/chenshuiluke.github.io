// Small tools that the drawing code shares.
//
// Nearly all of this site's artwork is drawn by code, one pixel at a time.
// The files that do it (pixel-sky.ts, pixel-planets.ts, comet-flight.ts,
// ufos.ts, black-hole-art.ts) keep needing the same few things:
//
//   - a blank picture to draw on                       createCanvas
//   - numbers kept inside limits                       keepBetween, wrapAround
//   - a gentle start and stop instead of a sudden one  easeInOut
//   - "random" numbers that are the same every visit   randomNumbers
//   - bumpy random surfaces for clouds                 smoothNoise
//   - a checker pattern for blending two colours       ditherThreshold
//   - a colour stored as one number, for speed         packColor, packColorFromHex, scalePackedColor
//
// This is the only file allowed to use bit operators (<<, >>, |, &, ^).
// They are fast, but hard to read, so each use here is explained.

// A colour as three numbers from 0 to 255.
export type Rgb = [red: number, green: number, blue: number];

// Makes a blank picture `width` by `height` pixels that code can draw on.
// The browser calls this a canvas; `context` is the object with the drawing commands.
export function createCanvas(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) {
    // Every browser that can show this site can do this, so it should never happen.
    throw new Error("This browser cannot draw on a canvas.");
  }
  return { canvas, context };
}

// Returns `value`, or the nearest limit if it is outside them.
// keepBetween(12, 0, 10) is 10. keepBetween(-3, 0, 10) is 0. keepBetween(4, 0, 10) is 4.
export function keepBetween(value: number, lowest: number, highest: number) {
  return Math.max(lowest, Math.min(highest, value));
}

// Wraps `value` round into the range 0 up to (but not including) `size`,
// the way a clock wraps 13 o'clock round to 1.
// wrapAround(7, 5) is 2. wrapAround(-1, 5) is 4.
// The plain `%` operator is not enough, because -1 % 5 gives -1.
export function wrapAround(value: number, size: number) {
  return ((value % size) + size) % size;
}

// Turns steady progress from 0 to 1 into progress that starts slowly, speeds
// up, and slows down again at the end. Values outside 0 to 1 are treated as 0 or 1.
// easeInOut(0) is 0, easeInOut(0.5) is 0.5, easeInOut(1) is 1, but easeInOut(0.1) is only 0.028.
export function easeInOut(progress: number) {
  const t = keepBetween(progress, 0, 1);
  return t * t * (3 - 2 * t);
}

// Makes a source of "random" numbers that gives the same numbers, in the same
// order, every time it is started from the same `seed`. That is how the sky
// and the ground look the same on every visit, where Math.random() would
// shuffle them. Call the function it returns to get the next number, from 0
// up to (but not including) 1.
//
// The recipe is a well-known one called "mulberry32". It scrambles a whole
// number by shifting and mixing its bits. You do not need to follow the steps
// to use it, and they should not be changed.
export function randomNumbers(seed: number) {
  let state = seed;
  return function nextRandomNumber() {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

// Makes a smooth, bumpy, random surface: think of rolling hills seen from above.
// Returns a function that gives the height of the hills (0 to 1) at any spot.
// The spot is given as two numbers from 0 to 1: how far across, and how far down.
//
// `bumpsAcross` and `bumpsDown` say how many hills fit each way.
//
// The surface repeats without a seam: its right edge matches its left, and
// its bottom matches its top. So a picture made from it can be laid side by
// side like bathroom tiles, or wrapped round a ball.
//
// How it works: a grid of random heights, one per bump. For a spot between
// grid points, the four nearest heights are blended, weighted by how close
// each one is.
export function smoothNoise(random: () => number, bumpsAcross: number, bumpsDown: number) {
  const heights = new Float32Array(bumpsAcross * bumpsDown);
  for (let i = 0; i < heights.length; i++) {
    heights[i] = random();
  }

  // The height stored at a grid point. Points off one edge wrap round to the other.
  function heightAt(column: number, row: number) {
    return heights[wrapAround(row, bumpsDown) * bumpsAcross + wrapAround(column, bumpsAcross)];
  }

  return function heightAtSpot(across: number, down: number) {
    const x = across * bumpsAcross;
    const y = down * bumpsDown;
    const column = Math.floor(x);
    const row = Math.floor(y);
    // How far the spot is from the grid point on its left and above it, eased
    // so the hills come out rounded instead of pointed.
    const blendAcross = easeInOut(x - column);
    const blendDown = easeInOut(y - row);
    const topLeft = heightAt(column, row);
    const topRight = heightAt(column + 1, row);
    const bottomLeft = heightAt(column, row + 1);
    const bottomRight = heightAt(column + 1, row + 1);
    const top = topLeft + (topRight - topLeft) * blendAcross;
    const bottom = bottomLeft + (bottomRight - bottomLeft) * blendAcross;
    return top + (bottom - top) * blendDown;
  };
}

// "Dithering" is how pixel art fakes a colour halfway between two others: it
// mixes dots of both in a neat pattern, like a chessboard. This table is the
// classic pattern for a block of 4 by 4 pixels. Each pixel in the block gets
// its own cut-off between 0 and 1.
//
// To use it: work out how far a pixel is from the darker colour toward the
// lighter one (0 to 1). If that is more than the pixel's cut-off, use the
// lighter colour. A value of 0.5 then lights exactly half the block, in a checker.
const DITHER_PATTERN = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

// The dither cut-off (0 to 1) for the pixel at (x, y).
export function ditherThreshold(x: number, y: number) {
  const column = wrapAround(x, 4);
  const row = wrapAround(y, 4);
  return (DITHER_PATTERN[row * 4 + column] + 0.5) / 16;
}

// ---- Colours stored as one number ----
//
// A picture's pixels are normally four numbers each: red, green, blue, and
// how solid it is (0 see-through to 255 solid). Setting four numbers for
// every pixel of the sky, many times a second, is slow. The browser also lets
// us treat each pixel as ONE big number holding all four, which is four times
// less work. These functions build and change such numbers.
//
// Inside the big number the four parts sit in the order solid, blue, green,
// red, each taking 8 bits. `<<` slides a value left into its place and `|`
// joins the parts together. (That order is how every phone and computer in
// use today stores them.)

const SOLID = 255;

// Packs a colour into one number. A result of 0 means a see-through pixel.
export function packColor(red: number, green: number, blue: number) {
  return ((SOLID << 24) | (blue << 16) | (green << 8) | red) >>> 0;
}

// Packs a colour written like "#3b3082" (two letters each for red, green, blue).
export function packColorFromHex(hex: string) {
  const red = parseInt(hex.slice(1, 3), 16);
  const green = parseInt(hex.slice(3, 5), 16);
  const blue = parseInt(hex.slice(5, 7), 16);
  return packColor(red, green, blue);
}

// Makes a packed colour brighter (`by` above 1) or dimmer (`by` below 1).
export function scalePackedColor(packed: number, by: number) {
  // `& 255` reads the lowest 8 bits; `>>` slides the wanted part down to them first.
  const red = Math.min(255, (packed & 255) * by);
  const green = Math.min(255, ((packed >> 8) & 255) * by);
  const blue = Math.min(255, ((packed >> 16) & 255) * by);
  return packColor(red, green, blue);
}
