import { Fragment } from "react";

// Wraps each word of a sentence in its own element, labelled data-hole-text.
// SpaceSimulation finds those labels and leans each word toward the black
// hole (see bend-text.ts in its folder).
//
// The spaces between words are left as plain text, so the sentence still
// wraps onto new lines, and is still read out by screen readers, exactly as
// it would unwrapped.
//
// Use it like this:  <GravityText>Hello there</GravityText>
export function GravityText({ children }: { children: string }) {
  // Splitting on /(\s+)/ gives the words AND the gaps between them, in order:
  // "Hello there" becomes ["Hello", " ", "there"].
  const pieces = children.split(/(\s+)/);
  return pieces.map((piece, index) => {
    const isGap = /\s/.test(piece);
    if (isGap) {
      return <Fragment key={index}>{piece}</Fragment>;
    }
    return <span key={index} data-hole-text>{piece}</span>;
  });
}
