import { listedPosts } from "@/content";
import { formatDate } from "@/lib/format-date";
import { RecentPostsCarousel } from "./RecentPostsCarousel";

// The "From the blog" box on the home page.
//
// This half runs while the site is being built: it picks the newest posts and
// passes their preview metadata to RecentPostsCarousel.tsx, which runs in the
// visitor's browser and cycles between them.

const POSTS_TO_SHOW = 3;
const MAX_TAGS_PER_CARD = 2;

export function RecentPosts() {
  const newest = listedPosts.slice(0, POSTS_TO_SHOW);
  if (newest.length === 0) {
    return null;
  }
  const previews = newest.map((post) => ({
    title: post.title,
    summary: post.summary,
    permalink: post.permalink,
    date: post.date,
    formattedDate: formatDate(post.date),
    readingTime: post.readingTime,
    tags: post.tags.slice(0, MAX_TAGS_PER_CARD),
  }));
  return <RecentPostsCarousel posts={previews} />;
}
