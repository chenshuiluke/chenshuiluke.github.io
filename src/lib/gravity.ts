// Gravity: how the planets, comets and UFOs pull on one another.
//
// Every one of them is a "body": a thing with a position, a speed and a
// weight ("mass"). Many times a second, moveBodies works out how hard each
// body is being pulled by all the others, changes its speed a little in that
// direction, then moves it by its speed. That is all an orbit is: something
// moving sideways while being pulled inward.
//
// The numbers are chosen to look good on a screen. They are not real
// astronomy: distances are pixels, speeds are pixels per second.
//
// (The black hole's pull is separate: see pullTowardHole in black-hole.ts.)

// Something gravity acts on.
export type Body = {
  x: number; // Where it is, in pixels from the left of the page...
  y: number; // ...and from the top of the page.
  speedX: number; // How fast it is moving to the right, in pixels per second. Negative means to the left.
  speedY: number; // How fast it is moving down. Negative means up.
  mass: number; // How heavy it is. Heavier things pull harder.
};

// How strong gravity is. Bigger means tighter, faster orbits.
const GRAVITY_STRENGTH = 1200;

// Real gravity grows without limit as two things touch, which would fling
// them apart at absurd speed. So bodies are treated as never being closer
// than this many pixels, however near they really are.
const CLOSEST_DISTANCE = 32;

// The simulation moves forward in steps of this many seconds: 120 steps a
// second. Small fixed steps keep orbits steady whatever the screen's speed.
export const SECONDS_PER_STEP = 1 / 120;

// A push: how much something's speed changes each second, sideways and downward.
type Pull = { x: number; y: number };

// Works out the total pull on every body from all the others.
// The answer is a list in the same order as `bodies`.
function pullOnEachBody(bodies: Body[]) {
  const pulls: Pull[] = bodies.map(() => ({ x: 0, y: 0 }));
  // Take every pair of bodies once. Each pulls the other toward itself.
  for (let first = 0; first < bodies.length; first++) {
    for (let second = first + 1; second < bodies.length; second++) {
      const gapX = bodies[second].x - bodies[first].x;
      const gapY = bodies[second].y - bodies[first].y;
      const distanceSquared = gapX * gapX + gapY * gapY + CLOSEST_DISTANCE ** 2;
      // Gravity weakens with the square of the distance. Dividing by the
      // distance once more (that is what the power of 1.5 does) lets us
      // multiply by the gap below to get the pull's direction.
      const strength = GRAVITY_STRENGTH / distanceSquared ** 1.5;
      pulls[first].x += gapX * strength * bodies[second].mass;
      pulls[first].y += gapY * strength * bodies[second].mass;
      pulls[second].x -= gapX * strength * bodies[first].mass;
      pulls[second].y -= gapY * strength * bodies[first].mass;
    }
  }
  return pulls;
}

// Moves every body forward by `seconds` under each other's gravity.
//
// The obvious way is: change the speed, then move. Done like that, orbits
// slowly spiral outward, because each step's small error adds up. Instead the
// speed is changed in two halves: half before moving, using the pull at the
// old position, and half after, using the pull at the new one. The two errors
// cancel and orbits stay the same size. (The method is called "velocity Verlet".)
export function moveBodies(bodies: Body[], seconds: number) {
  const pullsBefore = pullOnEachBody(bodies);
  for (let i = 0; i < bodies.length; i++) {
    const body = bodies[i];
    body.speedX += pullsBefore[i].x * seconds / 2;
    body.speedY += pullsBefore[i].y * seconds / 2;
    body.x += body.speedX * seconds;
    body.y += body.speedY * seconds;
  }
  const pullsAfter = pullOnEachBody(bodies);
  for (let i = 0; i < bodies.length; i++) {
    const body = bodies[i];
    body.speedX += pullsAfter[i].x * seconds / 2;
    body.speedY += pullsAfter[i].y * seconds / 2;
  }
}

// Sets a group of bodies circling one another.
//
// Each body is given the sideways speed at which the others' pull would hold
// it in a circle round the group's balance point (the spot where the group
// would balance if it sat on a pin). Nothing is on rails after that: gravity
// alone decides where everything goes.
export function startOrbiting(bodies: Body[]) {
  let totalMass = 0;
  for (const body of bodies) {
    totalMass += body.mass;
  }
  if (totalMass === 0 || bodies.length < 2) {
    return;
  }

  // The balance point: the average position, with heavy bodies counting for more.
  let balanceX = 0;
  let balanceY = 0;
  for (const body of bodies) {
    balanceX += body.x * body.mass / totalMass;
    balanceY += body.y * body.mass / totalMass;
  }

  const pulls = pullOnEachBody(bodies);
  for (let i = 0; i < bodies.length; i++) {
    const body = bodies[i];
    const fromBalanceX = body.x - balanceX;
    const fromBalanceY = body.y - balanceY;
    const distance = Math.hypot(fromBalanceX, fromBalanceY);
    if (distance === 0) {
      body.speedX = 0;
      body.speedY = 0;
      continue;
    }
    // How hard this body is being pulled toward the balance point, times its
    // distance from it. The speed for a circular orbit is the square root of that.
    const pullInward = -(pulls[i].x * fromBalanceX + pulls[i].y * fromBalanceY);
    const speed = Math.sqrt(Math.max(0, pullInward));
    // Sideways: at right angles to the line from the balance point.
    body.speedX = -fromBalanceY / distance * speed;
    body.speedY = fromBalanceX / distance * speed;
  }

  // Take away the group's average motion, so the whole group does not drift off the page.
  let driftX = 0;
  let driftY = 0;
  for (const body of bodies) {
    driftX += body.speedX * body.mass / totalMass;
    driftY += body.speedY * body.mass / totalMass;
  }
  for (const body of bodies) {
    body.speedX -= driftX;
    body.speedY -= driftY;
  }
}
