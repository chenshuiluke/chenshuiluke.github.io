// Settings for Next.js, the tool that builds the site.
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Build the whole site ahead of time into plain files (in the out/ folder).
  // GitHub Pages, where the site lives, can only serve plain files: it cannot
  // run a program each time a page is asked for.
  output: "export",
  // Normally Next.js resizes pictures on a server when a page asks for one.
  // With no server, that must be switched off. scripts/prepare-assets.mjs
  // makes the pictures the right size beforehand instead.
  images: { unoptimized: true },
  // Clean security & runtime defaults that remain compatible with static export.
  poweredByHeader: false,
  reactStrictMode: true,
  compress: true,
};

export default nextConfig;
