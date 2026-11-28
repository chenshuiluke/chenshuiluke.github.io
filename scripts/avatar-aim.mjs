// Makes the pictures of the avatar aiming his camera up or down, from the one
// original drawing in assets/avatar. Run through `npm run assets`.
//
// The drawing is cut into three pieces, each moved differently, then put back together:
//
//   camera and hands   turned as one rigid piece about the lens
//   head               tipped a little the same way, about the neck
//   body               stays upright, but the forearms are bent so the wrists
//                      still meet the hands (a "twirl": full turn at the lens,
//                      fading to none by the elbows)
//
// Where a piece moves away, the gap is filled with the nearby colours of the
// body so that no hole shows.
//
// All coordinates are pixels in the 1254x1254 original.

const SIZE = 1254;
const LENS = { x: 455, y: 785 }; // The camera turns about this point.
const NECK = { x: 680, y: 692 }; // The head tips about this point.
const HEAD_SHARE = 0.3; // The head tips this fraction of the camera's angle.
const TWIRL_FULL = 240; // Within this distance of the lens the arms turn fully...
const TWIRL_NONE = 450; // ...and beyond this, not at all.

// The edge the camera and the head share: just above the camera and left hand, just below the chin.
const UNDER_CHIN = "250,600 300,618 400,612 455,608 540,608 562,614 600,640 640,656 682,690 700,702";
// Camera and both hands. The bottom edge crosses both wrists; the left edge is in empty space.
const CAMERA = `${UNDER_CHIN} 705,740 668,770 660,880 668,960 240,960`;
// Head and hair. After the chin the edge follows the jaw up to the ear, then goes round outside the hair.
const HEAD = `${UNDER_CHIN} 760,694 830,640 900,640 960,720 1060,700 1100,100 200,100 200,600`;
// The part of the body allowed to bend: the forearms and the shirt between them, but not the neck or backpack.
const ARMS = "60,860 700,860 760,930 900,1080 960,1254 60,1254";

// The aimed pictures to make: file name and how far the camera turns, in degrees (positive aims up).
export const AIM_FRAMES = [
  { name: "up-2", degrees: 20 },
  { name: "up-1", degrees: 10 },
  { name: "down-1", degrees: -10 },
  { name: "down-2", degrees: -20 },
];

// A polygon as a picture of how much each pixel belongs to it: 0 outside, 1 inside, soft at the edge.
async function mask(sharp, points, softness) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}"><rect width="100%" height="100%" fill="#000"/><polygon points="${points}" fill="#fff"/></svg>`;
  const image = sharp(Buffer.from(svg)).greyscale();
  const { data } = await (softness ? image.blur(softness) : image).raw().toBuffer({ resolveWithObject: true });
  return Float32Array.from(data, (value) => value / 255);
}

// One piece of the drawing: the original's pixels with each one's opacity scaled by a mask.
function cutOut(source, pieceMask) {
  const piece = Uint8ClampedArray.from(source);
  for (let i = 0; i < SIZE * SIZE; i++) piece[i * 4 + 3] = source[i * 4 + 3] * pieceMask[i];
  return piece;
}

// Fill the holes left in the body where a piece was lifted out: each pass
// copies colour one pixel further in from the hole's edge.
function fillHoles(body, isHole, passes) {
  for (let pass = 0; pass < passes; pass++) {
    const filled = [];
    for (let y = 1; y < SIZE - 1; y++) {
      for (let x = 1; x < SIZE - 1; x++) {
        const i = y * SIZE + x;
        if (!isHole[i]) continue;
        let red = 0, green = 0, blue = 0, count = 0;
        for (const neighbour of [i - 1, i + 1, i - SIZE, i + SIZE]) {
          if (isHole[neighbour] || body[neighbour * 4 + 3] < 200) continue;
          red += body[neighbour * 4]; green += body[neighbour * 4 + 1]; blue += body[neighbour * 4 + 2];
          count++;
        }
        if (count) filled.push(i, red / count, green / count, blue / count);
      }
    }
    for (let n = 0; n < filled.length; n += 4) {
      const i = filled[n];
      body[i * 4] = filled[n + 1]; body[i * 4 + 1] = filled[n + 2]; body[i * 4 + 2] = filled[n + 3]; body[i * 4 + 3] = 255;
      isHole[i] = 0;
    }
  }
}

// The colour of a picture at a point between pixels, blended from the four around it.
// Returns [red, green, blue, alpha] with the colours already multiplied by alpha.
function sample(picture, x, y) {
  const x0 = Math.floor(x), y0 = Math.floor(y);
  if (x0 < 0 || y0 < 0 || x0 >= SIZE - 1 || y0 >= SIZE - 1) return [0, 0, 0, 0];
  const fx = x - x0, fy = y - y0;
  const result = [0, 0, 0, 0];
  for (const [dx, dy, weight] of [[0, 0, (1 - fx) * (1 - fy)], [1, 0, fx * (1 - fy)], [0, 1, (1 - fx) * fy], [1, 1, fx * fy]]) {
    const i = ((y0 + dy) * SIZE + x0 + dx) * 4;
    const alpha = picture[i + 3] / 255 * weight;
    result[0] += picture[i] * alpha; result[1] += picture[i + 1] * alpha; result[2] += picture[i + 2] * alpha; result[3] += alpha;
  }
  return result;
}

// Draws `piece` onto `canvas`, moved so that every pixel (x, y) of the result
// shows the piece's pixel at `from(x, y)`.
function drawMoved(canvas, piece, from) {
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const [sourceX, sourceY] = from(x, y);
      const [red, green, blue, alpha] = sample(piece, sourceX, sourceY);
      if (alpha <= 0) continue;
      const i = (y * SIZE + x) * 4;
      const under = canvas[i + 3] / 255 * (1 - alpha);
      const total = alpha + under;
      canvas[i] = (red + canvas[i] * under) / total;
      canvas[i + 1] = (green + canvas[i + 1] * under) / total;
      canvas[i + 2] = (blue + canvas[i + 2] * under) / total;
      canvas[i + 3] = total * 255;
    }
  }
}

// Where the pixel now at (x, y) came from, if the picture was turned `degrees`
// clockwise about `centre`.
function turnedFrom(x, y, centre, degrees) {
  const angle = -degrees * Math.PI / 180;
  const dx = x - centre.x, dy = y - centre.y;
  return [centre.x + dx * Math.cos(angle) - dy * Math.sin(angle), centre.y + dx * Math.sin(angle) + dy * Math.cos(angle)];
}

export async function makeAimFrames(sharp, sourceFile, write) {
  const { data: source } = await sharp(sourceFile).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const cameraMask = await mask(sharp, CAMERA, 2);
  const headMask = await mask(sharp, HEAD, 3);
  const armsMask = await mask(sharp, ARMS, 40);

  const camera = cutOut(source, cameraMask);
  const head = cutOut(source, headMask);
  // The body is what remains, with the two holes filled in. The holes are cut
  // a few pixels wider than the pieces, so that no rim of camera or hair is
  // left behind to be smeared into the filling.
  const widerCamera = await mask(sharp, CAMERA, 6);
  const widerHead = await mask(sharp, HEAD, 6);
  const body = Uint8ClampedArray.from(source);
  const isHole = new Uint8Array(SIZE * SIZE);
  for (let i = 0; i < SIZE * SIZE; i++) {
    if ((widerCamera[i] > 0.01 || widerHead[i] > 0.01) && source[i * 4 + 3] > 0) { isHole[i] = 1; body[i * 4 + 3] = 0; }
  }
  fillHoles(body, isHole, 140);

  for (const { name, degrees } of AIM_FRAMES) {
    const canvas = new Uint8ClampedArray(SIZE * SIZE * 4);
    // Body: each point turns by an amount that fades with distance from the lens.
    drawMoved(canvas, body, (x, y) => {
      const distance = Math.hypot(x - LENS.x, y - LENS.y);
      const t = Math.max(0, Math.min(1, (distance - TWIRL_FULL) / (TWIRL_NONE - TWIRL_FULL)));
      const share = (1 - t * t * (3 - 2 * t)) * armsMask[y * SIZE + x];
      return share > 0 ? turnedFrom(x, y, LENS, degrees * share) : [x, y];
    });
    drawMoved(canvas, head, (x, y) => turnedFrom(x, y, NECK, degrees * HEAD_SHARE));
    drawMoved(canvas, camera, (x, y) => turnedFrom(x, y, LENS, degrees));
    await write(name, sharp(Buffer.from(canvas.buffer), { raw: { width: SIZE, height: SIZE, channels: 4 } }));
  }
}
