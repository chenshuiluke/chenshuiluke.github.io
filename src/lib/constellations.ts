// The home page's constellations: four of Luke's interests drawn in stars
// (a camera, code brackets, a game controller and a perfume bottle).
//
// Each one is a list of points joined by lines, like a dot-to-dot puzzle.
// Two files use them:
//   src/components/HeroSky/HeroSky.tsx   draws the lines and the names
//   src/components/Sky/Sky.tsx           draws a twinkling star on every point
//
// The points are positions in an imaginary picture 1440 wide and 900 tall,
// which is stretched to fit the top section of the home page. To move a
// constellation, change the two numbers after its name. To reshape one,
// change its points.

// The size of the imaginary picture the points are measured in.
export const CONSTELLATION_PICTURE = { width: 1440, height: 900 };

// A point: how far across and how far down.
export type Point = [x: number, y: number];

export type Constellation = {
  name: string;
  namePlace: Point; // Where the name is written.
  lines: Point[][]; // Each line is drawn through its points in order.
  extraStars: Point[]; // Stars that no line passes through.
};

// Makes a constellation. Its shape is written as if its top left corner were
// at (0, 0), which keeps the numbers small. This moves the whole shape so
// that corner is at (left, top) in the picture. The name goes `nameBelow`
// pixels under that corner.
function place(name: string, left: number, top: number, nameBelow: number, lines: Point[][], extraStars: Point[]): Constellation {
  return {
    name,
    namePlace: [left, top + nameBelow],
    lines: lines.map((line) => line.map((point) => movePoint(point, left, top))),
    extraStars: extraStars.map((point) => movePoint(point, left, top)),
  };
}

// The same point, shifted `right` pixels across and `down` pixels down.
function movePoint(point: Point, right: number, down: number): Point {
  return [point[0] + right, point[1] + down];
}

export const constellations: Constellation[] = [
  place("Camera Major", 120, 170, 128, [
    [[0, 30], [40, 30], [55, 8], [95, 8], [110, 30], [150, 30], [150, 100], [0, 100], [0, 30]], // The body, with the viewfinder's bump on top.
    [[75, 40], [102, 66], [75, 92], [48, 66], [75, 40]], // The lens.
  ], [
    [128, 46], // The flash.
  ]),
  place("Syntaxis", 1140, 140, 108, [
    [[40, 0], [0, 40], [40, 80]], // <
    [[102, 0], [70, 80]], // /
    [[132, 0], [172, 40], [132, 80]], // >
  ], []),
  place("Joypad Minor", 1110, 470, 118, [
    [[22, 8], [150, 8], [172, 44], [162, 90], [126, 90], [106, 60], [66, 60], [46, 90], [10, 90], [0, 44], [22, 8]], // The outline.
    [[46, 22], [46, 48]], // The two strokes of the cross-shaped direction pad.
    [[33, 35], [59, 35]],
  ], [
    [120, 26], // The two buttons.
    [138, 42],
  ]),
  place("Eau de Cosmos", 250, 520, 168, [
    [[30, 0], [50, 0], [50, 20], [30, 20], [30, 0]], // The cap.
    [[36, 20], [36, 36]], // The neck's two sides.
    [[44, 20], [44, 36]],
    [[10, 36], [70, 36], [80, 56], [80, 130], [70, 142], [10, 142], [0, 130], [0, 56], [10, 36]], // The bottle.
  ], [
    [64, -10], // Three drops of spray.
    [76, -18],
    [84, -4],
  ]),
];

// Every point of every constellation, once each, for Sky.tsx to draw a star on.
// (A closed shape ends on the point it started from; that point must not get two stars.)
export const constellationStars: Point[] = [];
for (const constellation of constellations) {
  const points = [...constellation.lines.flat(), ...constellation.extraStars];
  for (const point of points) {
    const alreadyListed = constellationStars.some((star) => star[0] === point[0] && star[1] === point[1]);
    if (!alreadyListed) {
      constellationStars.push(point);
    }
  }
}
