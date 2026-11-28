import { PixelPlanet } from "@/components/PixelPlanet/PixelPlanet";
import type { PlanetKind } from "@/lib/pixel-planets";

// Every blog post has a small planet of its own, shown on its card and at the
// top of its page. Which planet it is, and how its colours are shifted, are
// both worked out from the post's slug (the short name in its address). So a
// post always gets the same planet, and different posts get different ones.

// The planets a post can get. The gold one is left out: it has rings, which do not fit in the small square.
const KINDS: PlanetKind[] = ["ocean", "jade", "volcanic", "moon"];
// Colours are shifted round the colour wheel in steps of 30 degrees: twelve steps make a full circle.
const HUE_STEPS = 12;
const DEGREES_PER_HUE_STEP = 30;
// The number below is kept under this size (2 to the power of 32) so that it never loses accuracy.
const NUMBER_LIMIT = 4294967296;

// Turns a piece of text into a big number that looks random but is always the
// same for the same text. Each letter in turn is mixed into the number.
function numberFromText(text: string) {
  let number = 7;
  for (const letter of text) {
    number = (number * 31 + letter.charCodeAt(0)) % NUMBER_LIMIT;
  }
  return number;
}

export function PostPlanet({ slug }: { slug: string }) {
  const number = numberFromText(slug);
  const kind = KINDS[number % KINDS.length];
  // A different part of the same number picks the colour shift, so it does not simply follow the kind.
  const hueShift = (Math.floor(number / 16) % HUE_STEPS) * DEGREES_PER_HUE_STEP;
  return (
    <span style={{ display: "block", filter: `hue-rotate(${hueShift}deg)` }}>
      <PixelPlanet kind={kind} fixed />
    </span>
  );
}
