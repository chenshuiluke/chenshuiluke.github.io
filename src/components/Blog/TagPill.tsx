import Link from "next/link";

// A tag as a small pixel button that leads to every post with that tag.
export function TagPill({ tag }: { tag: string }) {
  return (
    <Link href={`/blog/tags/${encodeURIComponent(tag)}`} className="pixel-button">
      #{tag}
    </Link>
  );
}
