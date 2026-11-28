// Makes the pictures of the avatar aiming his camera up or down.
//
// There is only one drawing of the avatar (assets/avatar/). This script makes
// four more from it, with the camera tilted 10 or 20 degrees up or down. It
// is run by scripts/prepare-assets.mjs, which is what `npm run assets` runs.
//
// HOW IT WORKS
//
// The drawing is cut into pieces, like a paper puppet, and each piece is
// moved its own way before they are stacked back together:
//
//   camera and hands   turned, as one stiff piece, about the middle of the lens
//   head               tipped a little the same way, about the neck
//   each forearm       follows its hand: the elbow stays put, the wrist goes
//                      wherever the hand has gone, and the arm bends at both
//   body               does not move
//
// Where a piece moves away it uncovers whatever was "behind" it, which the
// drawing never showed. Behind an arm that is painted in the shirt's colour;
// behind the camera and head it is filled in from the colours round the gap.
//
// IF YOU CHANGE THE DRAWING
//
// Every position below is in pixels, measured from the top left corner of the
// 1254 by 1254 original. Open the original in an image editor that shows the
// pointer's position, and read the new positions off it.
//
// The names and angles in AIM_FRAMES are repeated in
// src/components/Avatar/aim-poses.ts. Change both together.

const SIZE = 1254; // The original drawing is 1254 pixels wide and tall.

// ---- Positions in the drawing ----

const LENS = { x: 455, y: 785 }; // The middle of the lens. The camera turns about this point.
const NECK = { x: 680, y: 692 }; // The head tips about this point.
const HEAD_SHARE = 0.3; // The head tips this fraction of the camera's angle.

// The pieces are outlined as lists of corner points, "x,y x,y x,y ...", joined by straight lines.
// The edge that the camera piece and the head piece share: just above the camera and left hand, just below the chin.
const UNDER_CHIN = "250,598 440,600 480,596 540,608 562,614 600,640 640,656 682,690 700,702";
// The camera piece ends at this height: a level line across both hands.
const HANDS_END = 850;
// The camera, and the hands down to that line. Its right edge runs down the dark outline between the camera and the neck.
const CAMERA_OUTLINE = `${UNDER_CHIN} 662,725 661,815 640,835 640,${HANDS_END} 240,${HANDS_END}`;
// The head and hair. After the chin the edge follows the jaw up to the ear, then goes round outside the hair.
const HEAD_OUTLINE = `${UNDER_CHIN} 760,694 830,640 900,640 960,720 1060,700 1100,100 200,100 200,600`;

// The two arms, named by the side of the picture they are on.
//   wrist, elbow   points on the middle of the arm
//   skin           a few points that are on the arm's skin. The whole arm is
//                  found by spreading out from these (see findArm).
const ARMS = [
  { side: "left", wrist: { x: 345, y: 895 }, elbow: { x: 275, y: 1110 }, skin: [[340, 870], [280, 1000], [385, 1060]] },
  { side: "right", wrist: { x: 615, y: 940 }, elbow: { x: 800, y: 1160 }, skin: [[540, 900], [700, 1080], [870, 1110]] },
];
// The arm pieces start a little above the line where the camera piece ends, so the two overlap and no seam shows.
const ARMS_START = HANDS_END - 12;
// Left of this line there is nothing behind the arm and hand but empty sky, so gaps there are left empty.
const BODY_LEFT_EDGE = 370;
// A point on the shirt where it is in shadow. What an arm uncovers is painted this colour.
const SHIRT_SHADE = { x: 600, y: 1060 };

// ---- Settings ----

const OUTLINE_THICKNESS = 16; // The dark line drawn round every shape is at most this many pixels thick.
const BLUR = 3; // Colours in the drawing run into each other over about this many pixels.
const SOFT_EDGE = { camera: 2, head: 3 }; // How many pixels each piece's cut edge is softened by.
const WIDER_CUT = 6; // The gap left in the body is cut this many pixels wider than the piece taken out of it.
const GAP_FILL_REACH = 140; // Colour is spread into a gap from its edges at most this many pixels.
// The wrist's bend is spread over this share of the forearm's length, either side of the wrist.
const WRIST_BEND = 0.12;
// The elbow's bend is spread between these two places along the forearm, where 0 is the wrist and 1 the elbow.
const ELBOW_BEND_FROM = 0.7;
const ELBOW_BEND_TO = 1.05;

// A pixel counts as skin if it is this solid and this red (see isSkin)...
const SKIN_SOLIDNESS = 200;
const SKIN_REDNESS = 170;
// ...and as dark outline if its red, green and blue add up to less than this.
const OUTLINE_DARKNESS = 150;
const OUTLINE_SOLIDNESS = 40;

// The pictures to make: the file name, and how far the camera turns in degrees. Above zero aims up.
export const AIM_FRAMES = [
  { name: "up-2", degrees: 20 },
  { name: "up-1", degrees: 10 },
  { name: "down-1", degrees: -10 },
  { name: "down-2", degrees: -20 },
];

// ---- Pictures and shapes ----
//
// A "picture" here is a long list of numbers, four for every pixel in turn:
// red, green, blue, and solidness (0 is see-through, 255 is solid). Pixel
// number i starts at position i * 4 in the list. Pixels are numbered along
// each row from the left, starting with the top row: pixel (x, y) is number y * SIZE + x.
//
// A "shape" is a list with ONE number for every pixel: 0 where the pixel is
// outside the shape and 1 where it is inside. A soft-edged shape has
// in-between numbers along its edge.

// Turns an outline (a list of corner points) into a shape. `softness` blurs its edge by that many pixels.
async function shapeFromOutline(sharp, outline, softness) {
  // The simplest way to fill in an outline is to let an image tool draw it: white inside, black outside.
  const drawing = `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}"><rect width="100%" height="100%" fill="#000"/><polygon points="${outline}" fill="#fff"/></svg>`;
  let image = sharp(Buffer.from(drawing)).greyscale();
  if (softness > 0) {
    image = image.blur(softness);
  }
  const { data } = await image.raw().toBuffer({ resolveWithObject: true });
  // The tool gives 0 for black to 255 for white. A shape wants 0 to 1.
  return Float32Array.from(data, (brightness) => brightness / 255);
}

// Cuts a piece out of a picture: a copy in which every pixel is as solid as the shape says, so pixels outside it vanish.
function cutOut(picture, shape) {
  const piece = Uint8ClampedArray.from(picture);
  for (let i = 0; i < SIZE * SIZE; i++) {
    piece[i * 4 + 3] = picture[i * 4 + 3] * shape[i];
  }
  return piece;
}

// Makes a shape bigger by `pixels`, a pixel at a time. On each pass, every
// pixel that touches the shape joins it, but only if `isAllowed` says yes for that pixel.
function grow(shape, pixels, isAllowed) {
  for (let pass = 0; pass < pixels; pass++) {
    const joining = [];
    for (let i = SIZE; i < SIZE * SIZE - SIZE; i++) {
      const touchesShape = shape[i - 1] || shape[i + 1] || shape[i - SIZE] || shape[i + SIZE];
      if (!shape[i] && touchesShape && isAllowed(i)) {
        joining.push(i);
      }
    }
    for (const i of joining) {
      shape[i] = 1;
    }
  }
}

// Fills the gaps left in the body where pieces were lifted out. `isGap` is a
// shape marking the pixels to fill. On each pass, every gap pixel that touches
// a filled pixel takes the average colour of the filled pixels it touches. So
// colour creeps inward from the gap's edges, one pixel per pass.
function fillGaps(body, isGap, passes) {
  for (let pass = 0; pass < passes; pass++) {
    // Work out every new colour first, and only then paint them. Otherwise
    // pixels filled earlier in a pass would count as "filled" for later ones.
    const fills = [];
    for (let y = 1; y < SIZE - 1; y++) {
      for (let x = 1; x < SIZE - 1; x++) {
        const i = y * SIZE + x;
        if (!isGap[i]) {
          continue;
        }
        let red = 0;
        let green = 0;
        let blue = 0;
        let neighbours = 0;
        for (const neighbour of [i - 1, i + 1, i - SIZE, i + SIZE]) {
          const isFilled = !isGap[neighbour] && body[neighbour * 4 + 3] >= 200;
          if (isFilled) {
            red += body[neighbour * 4];
            green += body[neighbour * 4 + 1];
            blue += body[neighbour * 4 + 2];
            neighbours++;
          }
        }
        if (neighbours > 0) {
          fills.push({ i, red: red / neighbours, green: green / neighbours, blue: blue / neighbours });
        }
      }
    }
    for (const fill of fills) {
      body[fill.i * 4] = fill.red;
      body[fill.i * 4 + 1] = fill.green;
      body[fill.i * 4 + 2] = fill.blue;
      body[fill.i * 4 + 3] = 255;
      isGap[fill.i] = 0;
    }
  }
}

// ---- Moving pieces ----
//
// To draw a piece somewhere new, the code goes through every pixel of the
// result and asks: "which spot of the piece ends up here?" That is the
// backward way round from how you would think of it ("where does this pixel
// go?"), but it guarantees that every pixel of the result gets a colour, with no gaps.

// The colour of a picture at a spot that may fall between pixels: a blend of
// the four pixels round it, each counting for more the nearer it is.
// Returns red, green, blue and solidness (0 to 1). The three colours come
// already multiplied by the solidness, which is what blending them needs.
function colorBetweenPixels(picture, x, y) {
  const left = Math.floor(x);
  const top = Math.floor(y);
  const color = { red: 0, green: 0, blue: 0, solidness: 0 };
  if (left < 0 || top < 0 || left >= SIZE - 1 || top >= SIZE - 1) {
    return color;
  }
  // How far the spot is from the pixel on its left and the pixel above it: 0 is on it, 1 is on the next one.
  const across = x - left;
  const down = y - top;
  const corners = [
    { right: 0, below: 0, weight: (1 - across) * (1 - down) },
    { right: 1, below: 0, weight: across * (1 - down) },
    { right: 0, below: 1, weight: (1 - across) * down },
    { right: 1, below: 1, weight: across * down },
  ];
  for (const corner of corners) {
    const i = ((top + corner.below) * SIZE + left + corner.right) * 4;
    const solidness = picture[i + 3] / 255 * corner.weight;
    color.red += picture[i] * solidness;
    color.green += picture[i + 1] * solidness;
    color.blue += picture[i + 2] * solidness;
    color.solidness += solidness;
  }
  return color;
}

// Draws `piece` onto `canvas`, moved. `comesFrom(x, y)` must answer, for a
// pixel of the result, which spot of the piece ends up there, as [x, y].
// The piece is drawn over what is already on the canvas.
function drawMoved(canvas, piece, comesFrom) {
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const [fromX, fromY] = comesFrom(x, y);
      const color = colorBetweenPixels(piece, fromX, fromY);
      if (color.solidness <= 0) {
        continue;
      }
      const i = (y * SIZE + x) * 4;
      // How much of what is already there still shows through the new colour.
      const showingThrough = canvas[i + 3] / 255 * (1 - color.solidness);
      const total = color.solidness + showingThrough;
      canvas[i] = (color.red + canvas[i] * showingThrough) / total;
      canvas[i + 1] = (color.green + canvas[i + 1] * showingThrough) / total;
      canvas[i + 2] = (color.blue + canvas[i + 2] * showingThrough) / total;
      canvas[i + 3] = total * 255;
    }
  }
}

// If a picture is turned `degrees` clockwise about the point `centre`, which
// spot of it ends up at (x, y)? The answer is found by turning (x, y) the
// same amount the other way. Returns [x, y].
function turnedFrom(x, y, centre, degrees) {
  const angle = -degrees * Math.PI / 180;
  const fromCentreX = x - centre.x;
  const fromCentreY = y - centre.y;
  return [
    centre.x + fromCentreX * Math.cos(angle) - fromCentreY * Math.sin(angle),
    centre.y + fromCentreX * Math.sin(angle) + fromCentreY * Math.cos(angle),
  ];
}

// ---- Arms ----

// Finds one arm in the drawing and returns it as a shape: every skin-coloured
// pixel that can be reached from the given points without crossing another
// colour, plus the dark outline round them.
function findArm(picture, skinPoints) {
  // Skin is the only bright, warm colour in the drawing: orange in shade, cream where the light catches it.
  // "Warm" means more red than green, and more green than blue.
  function isSkin(i) {
    const red = picture[i * 4];
    const green = picture[i * 4 + 1];
    const blue = picture[i * 4 + 2];
    const solidness = picture[i * 4 + 3];
    return solidness > SKIN_SOLIDNESS && red > SKIN_REDNESS && red >= green && green >= blue;
  }
  function isOutline(i) {
    const brightness = picture[i * 4] + picture[i * 4 + 1] + picture[i * 4 + 2];
    return picture[i * 4 + 3] > OUTLINE_SOLIDNESS && brightness < OUTLINE_DARKNESS;
  }
  function isSolid(i) {
    return picture[i * 4 + 3] > OUTLINE_SOLIDNESS;
  }

  const arm = new Uint8Array(SIZE * SIZE);
  // Pixels known to be part of the arm whose neighbours have not been looked at yet.
  const toVisit = [];
  for (const [x, y] of skinPoints) {
    const i = y * SIZE + x;
    if (!isSkin(i)) {
      throw new Error(`avatar-aim: ${x},${y} is not on the arm's skin. Has the drawing changed?`);
    }
    arm[i] = 1;
    toVisit.push(i);
  }
  // Spread outward: take a pixel, add each of its four neighbours that is skin, and repeat until none are left.
  while (toVisit.length > 0) {
    const i = toVisit.pop();
    for (const neighbour of [i - 1, i + 1, i - SIZE, i + SIZE]) {
      const insideArmArea = neighbour >= ARMS_START * SIZE && neighbour < SIZE * SIZE;
      if (!arm[neighbour] && insideArmArea && isSkin(neighbour)) {
        arm[neighbour] = 1;
        toVisit.push(neighbour);
      }
    }
  }
  // The skin's rim is slightly blurred into the outline, neither skin nor
  // outline coloured. Step over that rim first, or the outline would never be reached.
  grow(arm, BLUR, isSolid);
  grow(arm, OUTLINE_THICKNESS, isOutline);
  return arm;
}

// Turns steady progress from 0 to 1 into progress that starts and ends
// gently. Below 0 gives 0, above 1 gives 1.
function easeInOut(progress) {
  const t = Math.max(0, Math.min(1, progress));
  return t * t * (3 - 2 * t);
}

// Works out where an arm's forearm lies once the camera has turned `degrees`.
// The forearm is described as an arrow from the wrist to the elbow.
function poseForearm(arm, degrees) {
  // The hand carries the wrist round with the camera. The elbow stays where it was.
  const [wristX, wristY] = turnedFrom(arm.wrist.x, arm.wrist.y, LENS, -degrees);
  const nowX = arm.elbow.x - wristX;
  const nowY = arm.elbow.y - wristY;
  const wasX = arm.elbow.x - arm.wrist.x;
  const wasY = arm.elbow.y - arm.wrist.y;
  return {
    degrees,
    wristX,
    wristY,
    nowX, // The arrow as it is now...
    nowY,
    nowLength: Math.hypot(nowX, nowY),
    wasX, // ...and as it was in the original drawing.
    wasY,
    wasLength: Math.hypot(wasX, wasY),
  };
}

// For a pixel (x, y) of the finished picture: which spot of the original arm ends up there? Returns [x, y].
function armComesFrom(arm, forearm, x, y) {
  // Describe the pixel by its place on the forearm as it is now:
  //   along   how far from the wrist toward the elbow: 0 at the wrist, 1 at the elbow
  //   across  how many pixels to one side of the forearm's middle line
  const fromWristX = x - forearm.wristX;
  const fromWristY = y - forearm.wristY;
  const along = (fromWristX * forearm.nowX + fromWristY * forearm.nowY) / (forearm.nowLength * forearm.nowLength);
  const across = (fromWristY * forearm.nowX - fromWristX * forearm.nowY) / forearm.nowLength;
  // The same place on the forearm in the original drawing. (The arm may have
  // got a little longer or shorter; it keeps its thickness.)
  let fromX = arm.wrist.x + along * forearm.wasX - across * forearm.wasY / forearm.wasLength;
  let fromY = arm.wrist.y + along * forearm.wasY + across * forearm.wasX / forearm.wasLength;

  // Above the wrist the pixel belongs to the hand, which simply turns with
  // the camera. Round the wrist the two answers are blended, which is the wrist bending.
  const [handX, handY] = turnedFrom(x, y, LENS, forearm.degrees);
  const forearmShare = easeInOut((along + WRIST_BEND) / (2 * WRIST_BEND));
  fromX = handX + (fromX - handX) * forearmShare;
  fromY = handY + (fromY - handY) * forearmShare;

  // Past the elbow nothing moves, so the answer there is the pixel itself. Round the elbow it is blended in.
  const stillShare = easeInOut((along - ELBOW_BEND_FROM) / (ELBOW_BEND_TO - ELBOW_BEND_FROM));
  return [fromX + (x - fromX) * stillShare, fromY + (y - fromY) * stillShare];
}

// ---- The body ----

// Makes the body layer: the original drawing with the camera, head and arms
// taken out and the gaps they leave filled in.
function makeBody(picture, widerCamera, widerHead, widerArms) {
  const shirt = (SHIRT_SHADE.y * SIZE + SHIRT_SHADE.x) * 4;
  const body = Uint8ClampedArray.from(picture);
  const isGap = new Uint8Array(SIZE * SIZE);
  for (let i = 0; i < SIZE * SIZE; i++) {
    const isEmptySky = picture[i * 4 + 3] === 0;
    const takenOut = widerCamera[i] > 0.01 || widerHead[i] > 0.01 || widerArms[i];
    if (isEmptySky || !takenOut) {
      continue;
    }
    body[i * 4 + 3] = 0;
    const x = i % SIZE;
    if (x < BODY_LEFT_EDGE) {
      // Nothing is behind the pieces here: leave it empty.
      continue;
    }
    if (widerArms[i]) {
      // Behind an arm is the shirt, painted one flat colour: a copy of the shirt-shade pixel.
      body[i * 4] = picture[shirt];
      body[i * 4 + 1] = picture[shirt + 1];
      body[i * 4 + 2] = picture[shirt + 2];
      body[i * 4 + 3] = picture[shirt + 3];
    } else {
      // Behind the camera and head, colour is spread in from the edges, so that the neck carries on as skin.
      isGap[i] = 1;
    }
  }
  fillGaps(body, isGap, GAP_FILL_REACH);
  return body;
}

// ---- Putting it together ----

// Makes every picture in AIM_FRAMES.
//   sharp         the image tool (see prepare-assets.mjs)
//   originalFile  the path of the original drawing
//   save          a function this calls for each finished picture, with its name and the picture
export async function makeAimFrames(sharp, originalFile, save) {
  const { data: picture } = await sharp(originalFile).ensureAlpha().raw().toBuffer({ resolveWithObject: true });

  // Cut out the pieces.
  const camera = cutOut(picture, await shapeFromOutline(sharp, CAMERA_OUTLINE, SOFT_EDGE.camera));
  const head = cutOut(picture, await shapeFromOutline(sharp, HEAD_OUTLINE, SOFT_EDGE.head));
  const armShapes = ARMS.map((arm) => findArm(picture, arm.skin));
  const armPieces = armShapes.map((shape) => cutOut(picture, shape));

  // The gaps in the body are cut a few pixels wider than the pieces, so that
  // no rim of camera, hair or arm is left behind to be smeared into the filling.
  const widerCamera = await shapeFromOutline(sharp, CAMERA_OUTLINE, WIDER_CUT);
  const widerHead = await shapeFromOutline(sharp, HEAD_OUTLINE, WIDER_CUT);
  const widerArms = new Uint8Array(SIZE * SIZE);
  for (const shape of armShapes) {
    for (let i = 0; i < SIZE * SIZE; i++) {
      if (shape[i]) {
        widerArms[i] = 1;
      }
    }
  }
  grow(widerArms, WIDER_CUT, () => true);
  const body = makeBody(picture, widerCamera, widerHead, widerArms);

  // Stack the pieces back up for each pose: body at the back, then the head, the arms, and the camera in front.
  for (const frame of AIM_FRAMES) {
    const canvas = Uint8ClampedArray.from(body);
    drawMoved(canvas, head, (x, y) => turnedFrom(x, y, NECK, frame.degrees * HEAD_SHARE));
    for (let armNumber = 0; armNumber < ARMS.length; armNumber++) {
      const arm = ARMS[armNumber];
      const forearm = poseForearm(arm, frame.degrees);
      drawMoved(canvas, armPieces[armNumber], (x, y) => armComesFrom(arm, forearm, x, y));
    }
    drawMoved(canvas, camera, (x, y) => turnedFrom(x, y, LENS, frame.degrees));
    await save(frame.name, sharp(Buffer.from(canvas.buffer), { raw: { width: SIZE, height: SIZE, channels: 4 } }));
  }
}
