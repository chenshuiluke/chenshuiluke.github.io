// The blog's posts, ready for pages to use.
//
// Each post is a file in content/blog/. When the site is built, a tool called
// Velite reads those files and writes them out as data into the .velite/
// folder (velite.config.ts says how). This file reads that data and applies
// the rules that every page shares:
//
//   1. A post marked `draft: true` never appears in the finished site.
//      While you work on the site (`npm run dev`) a draft does get a page,
//      so you can read it by typing its address, but no list links to it.
//   2. Lists show the newest post first.
//
// Pages import from here ("@/content"), never from .velite/ directly.
import { posts as everyPost } from "../../.velite";
import type { Post } from "../../.velite";

export type { Post };

// True while the finished site is being built, false while working on it locally.
const buildingFinishedSite = process.env.NODE_ENV === "production";

// Every post that gets a page of its own.
export const postsWithPages: Post[] = everyPost.filter((post) => {
  const hidden = post.draft && buildingFinishedSite;
  return !hidden;
});

// Puts two posts in order for sorting: the one with the later date goes first.
function newestFirst(first: Post, second: Post) {
  return new Date(second.date).getTime() - new Date(first.date).getTime();
}

// The posts that lists show: no drafts, newest first.
export const listedPosts: Post[] = everyPost.filter((post) => !post.draft).sort(newestFirst);

// Every tag used by a listed post, once each, in alphabetical order.
export const listedTags: string[] = [];
for (const post of listedPosts) {
  for (const tag of post.tags) {
    if (!listedTags.includes(tag)) {
      listedTags.push(tag);
    }
  }
}
listedTags.sort();
