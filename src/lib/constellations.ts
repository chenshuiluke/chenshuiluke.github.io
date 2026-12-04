// The home page's constellations: four of Luke's interests drawn in stars
// (a camera, code brackets, a game controller and a perfume bottle).
//
// Each one is a list of points joined by lines, like a dot-to-dot puzzle.
// Two files use them:
//   src/components/HeroSky/HeroSky.tsx   draws the interactive star-chart lines, reticles, badges & names
//   src/components/Sky/draw-stars.ts     draws a twinkling star on every point
//
// The points are positions in an imaginary picture 1440 wide and 900 tall,
// which is stretched to fit the top section of the home page.

export const CONSTELLATION_PICTURE = { width: 1440, height: 900 };

export type Point = [x: number, y: number];

export type ConstellationMeta = {
  magnitude: string;
  domain: string;
  coords: string;
  alignRight?: boolean;
};

export type Constellation = {
  name: string;
  namePlace: Point;
  lines: Point[][];
  extraStars: Point[];
  stars: Point[]; // Every unique vertex of this constellation.
  bounds: { x: number; y: number; width: number; height: number };
  badgePlace: Point; // Top-left corner of the pixel star-chart tooltip badge.
  magnitude: string;
  domain: string;
  coords: string;
};

const HIT_PADDING = 26;
const BADGE_WIDTH = 228;

function movePoint(point: Point, right: number, down: number): Point {
  return [point[0] + right, point[1] + down];
}

function uniquePoints(points: Point[]) {
  const result: Point[] = [];
  for (const point of points) {
    const exists = result.some((item) => item[0] === point[0] && item[1] === point[1]);
    if (!exists) {
      result.push(point);
    }
  }
  return result;
}

function place(
  name: string,
  left: number,
  top: number,
  nameBelow: number,
  lines: Point[][],
  extraStars: Point[],
  meta: ConstellationMeta,
): Constellation {
  const placedLines = lines.map((line) => line.map((point) => movePoint(point, left, top)));
  const placedExtras = extraStars.map((point) => movePoint(point, left, top));
  const stars = uniquePoints([...placedLines.flat(), ...placedExtras]);
  const allX = stars.map((point) => point[0]);
  const allY = stars.map((point) => point[1]);
  const minX = Math.min(...allX);
  const maxX = Math.max(...allX);
  const minY = Math.min(...allY);
  const maxY = Math.max(...allY, top + nameBelow + 8);
  const badgeX = meta.alignRight ? Math.max(24, maxX - BADGE_WIDTH) : Math.min(CONSTELLATION_PICTURE.width - BADGE_WIDTH - 24, left);
  const badgeY = top + nameBelow + 14;

  return {
    name,
    namePlace: [left, top + nameBelow],
    lines: placedLines,
    extraStars: placedExtras,
    stars,
    bounds: {
      x: minX - HIT_PADDING,
      y: minY - HIT_PADDING,
      width: maxX - minX + HIT_PADDING * 2,
      height: maxY - minY + HIT_PADDING * 2,
    },
    badgePlace: [badgeX, Math.min(badgeY, CONSTELLATION_PICTURE.height - 70)],
    magnitude: meta.magnitude,
    domain: meta.domain,
    coords: meta.coords,
  };
}

export const constellations: Constellation[] = [
  place(
    "Camera Major",
    120,
    170,
    128,
    [
      [[0, 30], [40, 30], [55, 8], [95, 8], [110, 30], [150, 30], [150, 100], [0, 100], [0, 30]],
      [[75, 40], [102, 66], [75, 92], [48, 66], [75, 40]],
    ],
    [[128, 46]],
    { magnitude: "MAG 1.4", domain: "PHOTOGRAPHY", coords: "RA 01h 18m" },
  ),
  place(
    "Syntaxis",
    1140,
    140,
    108,
    [
      [[40, 0], [0, 40], [40, 80]],
      [[102, 0], [70, 80]],
      [[132, 0], [172, 40], [132, 80]],
    ],
    [],
    { magnitude: "MAG 0.8", domain: "CODE", coords: "RA 04h 42m", alignRight: true },
  ),
  place(
    "Joypad Minor",
    1110,
    470,
    118,
    [
      [[22, 8], [150, 8], [172, 44], [162, 90], [126, 90], [106, 60], [66, 60], [46, 90], [10, 90], [0, 44], [22, 8]],
      [[46, 22], [46, 48]],
      [[33, 35], [59, 35]],
    ],
    [[120, 26], [138, 42]],
    { magnitude: "MAG 1.2", domain: "GAMES", coords: "RA 09h 16m", alignRight: true },
  ),
  place(
    "Eau de Cosmos",
    250,
    520,
    168,
    [
      [[30, 0], [50, 0], [50, 20], [30, 20], [30, 0]],
      [[36, 20], [36, 36]],
      [[44, 20], [44, 36]],
      [[10, 36], [70, 36], [80, 56], [80, 130], [70, 142], [10, 142], [0, 130], [0, 56], [10, 36]],
    ],
    [[64, -10], [76, -18], [84, -4]],
    { magnitude: "MAG 1.6", domain: "FRAGRANCE", coords: "RA 14h 08m" },
  ),
];

// Every point of every constellation, once each, for Sky to draw a star on.
export const constellationStars: Point[] = uniquePoints(
  constellations.flatMap((constellation) => constellation.stars),
);
