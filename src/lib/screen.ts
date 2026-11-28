// Two small questions the simulation keeps asking about the visible part of
// the page: "is this thing on screen?" and "where is a spot just off screen?"
//
// Positions in the simulation are measured from the top left of the whole
// page, not of the screen. So the part of the page you can see moves down as
// you scroll. A `View` says where it is right now.

// A screen this many pixels wide or narrower is treated as a phone: fewer and
// smaller things are drawn. The CSS uses the same number (see globals.css).
export const PHONE_WIDTH = 540;

// The part of the page that is on screen, in pixels from the page's top left.
export type View = {
  left: number;
  top: number;
  right: number;
  bottom: number;
};

// Is the point (x, y) on screen, or within `margin` pixels of it?
// The margin is for things with some size: a comet whose centre has just left
// the screen still has half of itself showing.
export function isNearView(x: number, y: number, view: View, margin: number) {
  const insideAcross = x > view.left - margin && x < view.right + margin;
  const insideDown = y > view.top - margin && y < view.bottom + margin;
  return insideAcross && insideDown;
}

// Picks a random spot `margin` pixels outside one of the screen's four edges.
// New comets and returning planets start from a spot like this, so that they
// fly in from off screen instead of popping into view.
export function randomPointOutsideView(view: View, margin: number) {
  const width = view.right - view.left;
  const height = view.bottom - view.top;
  // How far along the chosen edge: somewhere in its middle four fifths, away from the corners.
  const along = 0.1 + Math.random() * 0.8;
  const edge = Math.floor(Math.random() * 4);
  if (edge === 0) {
    return { x: view.left + width * along, y: view.top - margin }; // above the top
  }
  if (edge === 1) {
    return { x: view.right + margin, y: view.top + height * along }; // past the right side
  }
  if (edge === 2) {
    return { x: view.left + width * along, y: view.bottom + margin }; // below the bottom
  }
  return { x: view.left - margin, y: view.top + height * along }; // past the left side
}
