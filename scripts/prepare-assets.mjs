// Source artwork lives in assets/ (not deployed). This writes the sizes the site actually renders into public/.
import { createRequire } from "node:module";
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { makeAimFrames } from "./avatar-aim.mjs";
const require = createRequire(import.meta.url);
const sharp = require(require.resolve("sharp", { paths: [require.resolve("next/package.json")] }));
const file = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));

await mkdir(file("public/space"), { recursive: true });
for (const name of ["moon-silver-map", "planet-gold-map", "planet-jade-map", "planet-lava-map", "planet-ocean-map"]) {
  await sharp(file(`assets/space/${name}.webp`))
    .resize(384, 192, { kernel: "nearest" })
    .webp({ lossless: true })
    .toFile(file(`public/space/${name}.webp`));
}

// Shown at up to 190 CSS px: half the 1254 px source covers 3x screens.
await sharp(file("assets/avatar/luke-avatar-pixel-cutout.png"))
  .resize(627, 627)
  .webp({ quality: 90, alphaQuality: 100, effort: 6 })
  .toFile(file("public/luke-avatar-pixel.webp"));
// The same drawing re-posed so the camera aims up or down (see avatar-aim.mjs).
await mkdir(file("public/avatar-aim"), { recursive: true });
await makeAimFrames(sharp, file("assets/avatar/luke-avatar-pixel-cutout.png"), (name, image) =>
  image.resize(480, 480).webp({ quality: 88, alphaQuality: 100, effort: 6 }).toFile(file(`public/avatar-aim/${name}.webp`)));
// Blog author card, shown at 64 CSS px.
await sharp(file("assets/avatar/luke-avatar.png"))
  .resize(128, 128)
  .webp({ quality: 90 })
  .toFile(file("public/luke-avatar.webp"));
console.log("Prepared planet textures and avatars at their rendered sizes");
