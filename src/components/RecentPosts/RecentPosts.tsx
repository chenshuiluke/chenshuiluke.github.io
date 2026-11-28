import { listedPosts } from "@/content";
import { RecentPostsCarousel } from "./RecentPostsCarousel";

// The "From the blog" box on the home page.
//
// This half runs while the site is being built: it picks the newest posts and
// keeps only the three facts the box shows. RecentPostsCarousel.tsx is the
// half that runs in the visitor's browser and flips between them.

const POSTS_TO_SHOW = 3;

export function RecentPosts() {
  const newest = listedPosts.slice(0, POSTS_TO_SHOW);
  if (newest.length === 0) {
    return null;
  }
  const previews = newest.map((post) => ({
    title: post.title,
    summary: post.summary,
    permalink: post.permalink,
  }));
  return <RecentPostsCarousel posts={previews} />;
}
