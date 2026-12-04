// Sparks: small squares of light thrown off anything the black hole is
// stretching or swallowing. They fly off, get pulled toward the hole, and go
// out after about a second.
import { passedThroughHole, pullTowardHole } from "@/lib/black-hole";
import type { Body } from "@/lib/gravity";
import type { World } from "./world";

const MOST_SPARKS = 160; // Once there are this many, no more are thrown until some go out.
const THROW_SPREAD = 22; // A new spark starts within half this many pixels of its source...
const THROW_SPEED = 100; // ...flying off at up to half this many pixels per second, in any direction...
const SHARE_OF_SOURCE_SPEED = 0.35; // ...plus this share of the speed of the thing it came off.
const PALE_SPARK = "#ffe5aa"; // Every third spark is starlight gold, whatever colour was asked for.
// Light climbing away from a black hole loses energy and looks redder. So
// sparks within this many pixels of the hole's edge turn orange, then dark red, and dim.
const REDDENING_REACH = 70;

// Throws `count` sparks of the given colour off `source`.
export function throwSparks(world: World, source: Body, count: number, color: string) {
  for (let i = 0; i < count; i++) {
    if (world.sparks.length >= MOST_SPARKS) {
      return;
    }
    world.sparks.push({
      // (Math.random() - 0.5) is a random number between -0.5 and 0.5.
      x: source.x + (Math.random() - 0.5) * THROW_SPREAD,
      y: source.y + (Math.random() - 0.5) * THROW_SPREAD,
      speedX: source.speedX * SHARE_OF_SOURCE_SPEED + (Math.random() - 0.5) * THROW_SPEED,
      speedY: source.speedY * SHARE_OF_SOURCE_SPEED + (Math.random() - 0.5) * THROW_SPEED,
      mass: 0,
      secondsLeft: 0.5 + Math.random() * 0.8,
      color: i % 3 === 0 ? PALE_SPARK : color,
      size: 2 + Math.random() * 3,
    });
  }
}

// Moves every spark forward by `seconds`, and removes the ones that have gone out or fallen into the hole.
export function moveSparks(world: World, seconds: number) {
  if (world.sparks.length === 0) {
    return;
  }
  const stillAlight = [];
  for (const spark of world.sparks) {
    spark.secondsLeft -= seconds;
    const fromX = spark.x;
    const fromY = spark.y;
    pullTowardHole(spark, world.hole, seconds);
    spark.x += spark.speedX * seconds;
    spark.y += spark.speedY * seconds;
    const goneOut = spark.secondsLeft <= 0;
    const swallowed = passedThroughHole(fromX, fromY, spark, world.hole);
    if (!goneOut && !swallowed) {
      stillAlight.push(spark);
    }
  }
  world.sparks = stillAlight;
}

// Draws every spark. (The canvas has already been shifted so that page positions land in the right place.)
export function drawSparks(world: World) {
  const { context, hole } = world;
  for (const spark of world.sparks) {
    const gapToHoleEdge = Math.hypot(spark.x - hole.x, spark.y - hole.y) - hole.radius;
    // 0 far from the hole, rising to 1 at its edge.
    const depth = Math.max(0, 1 - gapToHoleEdge / REDDENING_REACH);
    // A spark fades out over its last half second, and is dimmer deep in the hole's pull.
    const fadingOut = Math.min(1, spark.secondsLeft * 2);
    context.globalAlpha = fadingOut * (1 - depth * 0.75);
    context.fillStyle = spark.color;
    if (depth > 0.3) {
      context.fillStyle = "#f08357";
    }
    if (depth > 0.6) {
      context.fillStyle = "#b83440";
    }
    const size = Math.round(spark.size);
    context.fillRect(Math.round(spark.x), Math.round(spark.y), size, size);
  }
  context.globalAlpha = 1;
}
