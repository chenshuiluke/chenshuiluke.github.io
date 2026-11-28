// Makes the pictures the site shows, from the original artwork.
//
// The originals are in assets/ and are never put on the web: they are too big.
// This script writes smaller copies into public/, which is what the site
// serves. Run it with `npm run assets` after changing anything in assets/,
// and commit what it writes.
import { createRequire } from "node:module";
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { makeAimFrames } from "./avatar-aim.mjs";

// `sharp` is the picture-resizing tool. This project does not list it as its
// own package; it is installed because Next.js uses it. So we ask for it from
// wherever Next.js keeps it.
const require = createRequire(import.meta.url);
const sharp = require(require.resolve("sharp", { paths: [require.resolve("next/package.json")] }));

// Turns a path inside the project, like "public/space", into a full path on this computer.
function projectPath(pathInProject) {
  return fileURLToPath(new URL(`../${pathInProject}`, import.meta.url));
}

// The planet maps: flat pictures of each planet's surface, which
// src/lib/pixel-planets.ts wraps round a ball.
const PLANET_MAPS = ["moon-silver-map", "planet-gold-map", "planet-jade-map", "planet-lava-map", "planet-ocean-map"];
const PLANET_MAP_WIDTH = 384; // pixels
const PLANET_MAP_HEIGHT = 192; // pixels

// The avatar is shown up to 190 pixels wide. Phone screens pack up to three
// real pixels into each of those, so the picture needs about 3 x 190 = 570.
// Half the 1254-pixel original covers that.
const AVATAR_SIZE = 627; // pixels
// The small round picture of the author under each blog post is shown at 64 pixels.
const AUTHOR_PICTURE_SIZE = 128; // pixels
const AVATAR_ORIGINAL = "assets/avatar/luke-avatar-pixel-cutout.png";

await mkdir(projectPath("public/space"), { recursive: true });
for (const name of PLANET_MAPS) {
  await sharp(projectPath(`assets/space/${name}.webp`))
    // "nearest" keeps the pixels' hard edges instead of blurring them.
    .resize(PLANET_MAP_WIDTH, PLANET_MAP_HEIGHT, { kernel: "nearest" })
    .webp({ lossless: true })
    .toFile(projectPath(`public/space/${name}.webp`));
}

// The avatar as he usually stands.
await sharp(projectPath(AVATAR_ORIGINAL))
  .resize(AVATAR_SIZE, AVATAR_SIZE)
  .webp({ quality: 90, alphaQuality: 100, effort: 6 })
  .toFile(projectPath("public/luke-avatar-pixel.webp"));

// The same drawing re-posed so the camera aims up or down (avatar-aim.mjs
// explains how). These are the same size as the usual picture, so he does not
// go blurry when the site swaps one for the other.
await mkdir(projectPath("public/avatar-aim"), { recursive: true });
await makeAimFrames(sharp, projectPath(AVATAR_ORIGINAL), (name, picture) =>
  picture
    .resize(AVATAR_SIZE, AVATAR_SIZE)
    .webp({ quality: 88, alphaQuality: 100, effort: 6 })
    .toFile(projectPath(`public/avatar-aim/${name}.webp`)));

// The author's picture for the card under each blog post.
await sharp(projectPath("assets/avatar/luke-avatar.png"))
  .resize(AUTHOR_PICTURE_SIZE, AUTHOR_PICTURE_SIZE)
  .webp({ quality: 90 })
  .toFile(projectPath("public/luke-avatar.webp"));

console.log("Wrote the planet maps and avatar pictures into public/");
