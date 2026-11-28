// The home page's constellations: Luke's interests drawn in stars.
// Coordinates are in a 1440x900 picture that is scaled to fill the hero.
// HeroSky.tsx draws the lines; Sky.tsx draws a twinkling star at every point.

export const SKY_VIEW = { width: 1440, height: 900 };

type Point = [x: number, y: number];
export type Constellation = {
  name: string;
  label: Point; // Where the name is written.
  lines: Point[][]; // Each line is drawn through its points in order.
  extraStars: Point[]; // Stars that no line passes through.
};

// Shapes are written relative to their own top-left corner, then moved into place.
function place(name: string, x: number, y: number, labelBelow: number, lines: Point[][], extraStars: Point[] = []): Constellation {
  const move = ([px, py]: Point): Point => [x + px, y + py];
  return { name, label: [x, y + labelBelow], lines: lines.map((line) => line.map(move)), extraStars: extraStars.map(move) };
}

export const constellations: Constellation[] = [
  place("Camera Major", 120, 170, 128, [
    [[0, 30], [40, 30], [55, 8], [95, 8], [110, 30], [150, 30], [150, 100], [0, 100], [0, 30]], // Body with viewfinder.
    [[75, 40], [102, 66], [75, 92], [48, 66], [75, 40]], // Lens.
  ], [[128, 46]]), // Flash.
  place("Syntaxis", 1140, 140, 108, [
    [[40, 0], [0, 40], [40, 80]], // <
    [[102, 0], [70, 80]], // /
    [[132, 0], [172, 40], [132, 80]], // >
  ]),
  place("Joypad Minor", 1110, 470, 118, [
    [[22, 8], [150, 8], [172, 44], [162, 90], [126, 90], [106, 60], [66, 60], [46, 90], [10, 90], [0, 44], [22, 8]], // Outline.
    [[46, 22], [46, 48]], [[33, 35], [59, 35]], // D-pad.
  ], [[120, 26], [138, 42]]), // Buttons.
  place("Eau de Cosmos", 250, 520, 168, [
    [[30, 0], [50, 0], [50, 20], [30, 20], [30, 0]], // Cap.
    [[36, 20], [36, 36]], [[44, 20], [44, 36]], // Neck.
    [[10, 36], [70, 36], [80, 56], [80, 130], [70, 142], [10, 142], [0, 130], [0, 56], [10, 36]], // Bottle.
  ], [[64, -10], [76, -18], [84, -4]]), // Spray.
];

// Every point once, for the canvas to draw a star on.
export const constellationStars: Point[] = constellations.flatMap(({ lines, extraStars }) => {
  const seen = new Set<string>();
  return [...lines.flat(), ...extraStars].filter(([x, y]) => !seen.has(`${x},${y}`) && seen.add(`${x},${y}`));
});
