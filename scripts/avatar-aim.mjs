// Makes the pictures of the avatar aiming his camera up or down, from the one
// original drawing in assets/avatar. Run through `npm run assets`.
//
// The drawing is cut into pieces like a paper puppet, and each piece is moved its own way:
//
//   camera and hands   turned as one rigid piece about the lens
//   head               tipped a little the same way, about the neck
//   each forearm       follows its hand: it bends at the wrist, and reaches from
//                      wherever the hand now is back to the elbow
//   body               does not move
//
// Where a piece moves away, the gap is filled with the nearby colours of the
// body so that no hole shows.
//
// All coordinates are pixels in the 1254x1254 original.

const SIZE = 1254;
const LENS = { x: 455, y: 785 }; // The camera turns about this point.
const NECK = { x: 680, y: 692 }; // The head tips about this point.
const HEAD_SHARE = 0.3; // The head tips this fraction of the camera's angle.

// The edge the camera and the head share: just above the camera and left hand, just below the chin.
const UNDER_CHIN = "250,598 440,600 480,596 540,608 562,614 600,640 640,656 682,690 700,702";
// The camera, and the hands down to a line across both of them. The right edge
// runs down the dark outline between the camera and the neck.
const HANDS_END = 850;
const CAMERA = `${UNDER_CHIN} 662,725 661,815 640,835 640,${HANDS_END} 240,${HANDS_END}`;
// Head and hair. After the chin the edge follows the jaw up to the ear, then goes round outside the hair.
const HEAD = `${UNDER_CHIN} 760,694 830,640 900,640 960,720 1060,700 1100,100 200,100 200,600`;

// The two arms, named by the side of the picture they are on. `wrist` and
// `elbow` are points on the middle of the arm; the elbows stay where they are.
// `skin` lists a few points on the arm's skin; the whole arm is found by
// spreading out from them (see findArm).
const ARMS = [
  { side: "left", wrist: { x: 345, y: 895 }, elbow: { x: 275, y: 1110 }, skin: [[340, 870], [280, 1000], [385, 1060]] },
  { side: "right", wrist: { x: 615, y: 940 }, elbow: { x: 800, y: 1160 }, skin: [[540, 900], [700, 1080], [870, 1110]] },
];
// The arm pieces start a little above the line where the camera piece ends, so the two overlap and no seam shows.
const ARMS_START = HANDS_END - 12;
const OUTLINE = 16; // The dark line drawn round every shape is at most this thick.
const BLUR = 3; // Colours in the drawing run into each other over about this many pixels.
const WRIST_BEND = 0.12; // The wrist's bend is spread over this share of the forearm, either side of the wrist.
const ELBOW_BEND = [0.7, 1.05]; // The elbow's bend is spread between these places along the forearm (0 is the wrist, 1 the elbow).
// Left of this line there is nothing behind the arm and hand but sky, so gaps there are left empty.
const BODY_LEFT_EDGE = 370;
// A point on the shirt, in its shadow colour. What an arm uncovers is painted this colour.
const SHIRT_SHADE = { x: 600, y: 1060 };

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

// Widens a shape (1 where a pixel is in it, 0 where not) by `pixels`, one pixel
// at a time, taking only the pixels that `allowed` accepts.
function grow(shape, pixels, allowed) {
  for (let pass = 0; pass < pixels; pass++) {
    const added = [];
    for (let i = SIZE; i < SIZE * SIZE - SIZE; i++) {
      if (!shape[i] && (shape[i - 1] || shape[i + 1] || shape[i - SIZE] || shape[i + SIZE]) && allowed(i)) added.push(i);
    }
    for (const i of added) shape[i] = 1;
  }
}

// Finds one arm: every skin-coloured pixel that can be reached from the given
// points without crossing another colour, plus the dark outline around them.
function findArm(source, skinPoints) {
  const colour = (i) => [source[i * 4], source[i * 4 + 1], source[i * 4 + 2], source[i * 4 + 3]];
  // Skin is the only bright, warm colour here: orange in shade, cream where the light catches it.
  const isSkin = (i) => { const [red, green, blue, alpha] = colour(i); return alpha > 200 && red > 170 && red >= green && green >= blue; };
  const isOutline = (i) => { const [red, green, blue, alpha] = colour(i); return alpha > 40 && red + green + blue < 150; };

  const arm = new Uint8Array(SIZE * SIZE);
  const toVisit = [];
  for (const [x, y] of skinPoints) {
    const i = y * SIZE + x;
    if (!isSkin(i)) throw new Error(`avatar-aim: ${x},${y} is not on the arm's skin`);
    arm[i] = 1;
    toVisit.push(i);
  }
  while (toVisit.length) {
    const i = toVisit.pop();
    for (const neighbour of [i - 1, i + 1, i - SIZE, i + SIZE]) {
      if (arm[neighbour] || neighbour < ARMS_START * SIZE || neighbour >= SIZE * SIZE || !isSkin(neighbour)) continue;
      arm[neighbour] = 1;
      toVisit.push(neighbour);
    }
  }
  // Step over the blurred rim of the skin first, or it would keep the outline from being reached.
  grow(arm, BLUR, (i) => source[i * 4 + 3] > 40);
  grow(arm, OUTLINE, isOutline);
  return arm;
}

// 0 below 0, 1 above 1, and a smooth S-shaped rise in between.
function smooth(t) {
  const clamped = Math.max(0, Math.min(1, t));
  return clamped * clamped * (3 - 2 * clamped);
}

// How to draw an arm when the camera has turned `degrees`: returns the function
// drawMoved needs, giving where in the original each pixel of the arm comes from.
function armFrom(arm, degrees) {
  // The hand carries the wrist round with the camera.
  const [wristX, wristY] = turnedFrom(arm.wrist.x, arm.wrist.y, LENS, -degrees);
  // The forearm as an arrow from wrist to elbow: as it is now, and as it was in the original.
  const nowX = arm.elbow.x - wristX, nowY = arm.elbow.y - wristY, nowLength = Math.hypot(nowX, nowY);
  const wasX = arm.elbow.x - arm.wrist.x, wasY = arm.elbow.y - arm.wrist.y, wasLength = Math.hypot(wasX, wasY);

  return (x, y) => {
    // The pixel's place on the forearm as it is now: `along` is 0 at the wrist
    // and 1 at the elbow; `across` is how many pixels to the side of the middle.
    const along = ((x - wristX) * nowX + (y - wristY) * nowY) / (nowLength * nowLength);
    const across = ((y - wristY) * nowX - (x - wristX) * nowY) / nowLength;
    // The same place on the forearm in the original.
    let fromX = arm.wrist.x + along * wasX - across * wasY / wasLength;
    let fromY = arm.wrist.y + along * wasY + across * wasX / wasLength;
    // Above the wrist the pixel belongs to the hand, which turns with the camera. Around the wrist it is a blend of the two.
    const [handX, handY] = turnedFrom(x, y, LENS, degrees);
    const forearmShare = smooth((along + WRIST_BEND) / (2 * WRIST_BEND));
    fromX = handX + (fromX - handX) * forearmShare;
    fromY = handY + (fromY - handY) * forearmShare;
    // Past the elbow nothing moves.
    const stillShare = smooth((along - ELBOW_BEND[0]) / (ELBOW_BEND[1] - ELBOW_BEND[0]));
    return [fromX + (x - fromX) * stillShare, fromY + (y - fromY) * stillShare];
  };
}

export async function makeAimFrames(sharp, sourceFile, write) {
  const { data: source } = await sharp(sourceFile).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const camera = cutOut(source, await mask(sharp, CAMERA, 2));
  const head = cutOut(source, await mask(sharp, HEAD, 3));
  const arms = ARMS.map((arm) => {
    const shape = findArm(source, arm.skin);
    return { ...arm, shape, piece: cutOut(source, shape) };
  });

  // The body is what remains, with the holes filled in. The holes are cut a few
  // pixels wider than the pieces, so that no rim of camera, hair or arm is left
  // behind to be smeared into the filling.
  const widerCamera = await mask(sharp, CAMERA, 6);
  const widerHead = await mask(sharp, HEAD, 6);
  const widerArms = new Uint8Array(SIZE * SIZE);
  for (const arm of arms) for (let i = 0; i < SIZE * SIZE; i++) widerArms[i] |= arm.shape[i];
  grow(widerArms, 6, () => true);

  // Behind an arm is the shirt, painted flat. Behind the camera and head the
  // filling is spread in from the edges, so that the neck carries on as skin.
  const shirt = (SHIRT_SHADE.y * SIZE + SHIRT_SHADE.x) * 4;
  const body = Uint8ClampedArray.from(source);
  const isHole = new Uint8Array(SIZE * SIZE);
  for (let i = 0; i < SIZE * SIZE; i++) {
    if (source[i * 4 + 3] === 0 || !(widerCamera[i] > 0.01 || widerHead[i] > 0.01 || widerArms[i])) continue;
    body[i * 4 + 3] = 0;
    if (i % SIZE < BODY_LEFT_EDGE) continue;
    if (widerArms[i]) body.set(source.subarray(shirt, shirt + 4), i * 4);
    else isHole[i] = 1;
  }
  fillHoles(body, isHole, 140);

  for (const { name, degrees } of AIM_FRAMES) {
    const canvas = Uint8ClampedArray.from(body);
    drawMoved(canvas, head, (x, y) => turnedFrom(x, y, NECK, degrees * HEAD_SHARE));
    for (const arm of arms) drawMoved(canvas, arm.piece, armFrom(arm, degrees));
    drawMoved(canvas, camera, (x, y) => turnedFrom(x, y, LENS, degrees));
    await write(name, sharp(Buffer.from(canvas.buffer), { raw: { width: SIZE, height: SIZE, channels: 4 } }));
  }
}
