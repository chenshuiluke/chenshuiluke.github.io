// Tells Velite how to turn the blog's post files into data the site can use.
//
// Velite is a tool that runs before the site is built. It reads every file in
// content/blog/, checks the header at the top of each ("frontmatter": the
// title, date and so on), turns the writing into code a page can show, and
// writes the result into the .velite/ folder. Pages then read it through
// src/content/index.ts.
//
// It also writes the RSS feed, public/rss.xml: the file that feed-reader apps
// check to learn about new posts.
import { defineConfig, defineCollection, s } from "velite";
import readingTime from "reading-time";
import rehypePrettyCode from "rehype-pretty-code";
import { writeFileSync } from "node:fs";
import { Feed } from "feed";
import path from "node:path";
import { SITE_NAME, SITE_URL } from "./src/lib/site";

// Works out a post's "slug", the short name in its address, from its file
// name: content/blog/2026-04-24-hello-world.mdx becomes "hello-world".
function slugFromFilePath(filePath: string) {
  const pathParts = filePath.split("/");
  const fileName = pathParts[pathParts.length - 1];
  const withoutExtension = fileName.replace(/\.mdx?$/, "");
  const withoutDate = withoutExtension.replace(/^\d{4}-\d{2}-\d{2}-/, "");
  return withoutDate;
}

const posts = defineCollection({
  name: "Post",
  pattern: "blog/**/*.{md,mdx}",
  // What a post's header may contain. The README has a table of these.
  schema: s
    .object({
      title: s.string().max(120),
      // Optional: set this to choose the address yourself instead of using the file name.
      slug: s.slug("posts").optional(),
      path: s.path(),
      date: s.isodate(),
      updated: s.isodate().optional(),
      tags: s.array(s.string()).default([]),
      summary: s.string().max(280),
      cover: s.image().optional(),
      draft: s.boolean().default(false),
      // The writing itself, turned into code that src/components/Blog/Mdx.tsx can show.
      body: s.mdx(),
      // The writing as plain text, used only to estimate the reading time.
      raw: s.raw(),
    })
    // Adds three things worked out from the rest: the slug, the page's address, and "3 min read".
    .transform((post) => {
      const slug = post.slug || slugFromFilePath(post.path);
      return {
        ...post,
        slug,
        permalink: `/blog/${slug}`,
        readingTime: readingTime(post.raw).text,
      };
    }),
});

export default defineConfig({
  root: "content",
  // Note: package.json runs Velite as `velite --strict`. That flag stops the
  // build if any post's header has a mistake. Without it Velite only prints a
  // warning and quietly leaves the post out of the site. It has to be given
  // on the command line; setting it in this file has no effect.
  output: {
    data: ".velite",
    // Pictures used by posts are copied here. The folder is rebuilt every time, and git ignores it.
    assets: "public/static",
    base: "/static/",
    name: "[name]-[hash:6].[ext]",
    clean: true,
  },
  collections: { posts },
  mdx: {
    // Colours the code samples in posts.
    rehypePlugins: [
      [
        rehypePrettyCode,
        {
          theme: { light: "github-light", dark: "github-dark" },
          keepBackground: false,
        },
      ],
    ],
  },
  // Runs once Velite has read every post: writes the RSS feed.
  complete: ({ posts: everyPost }) => {
    const feed = new Feed({
      title: `${SITE_NAME} — Blog`,
      description: `Posts by ${SITE_NAME}`,
      id: SITE_URL,
      link: SITE_URL,
      language: "en",
      copyright: `All rights reserved ${new Date().getFullYear()}, ${SITE_NAME}`,
      feedLinks: { rss2: `${SITE_URL}/rss.xml` },
    });

    // The same rule as src/content/index.ts: no drafts, newest first. It is
    // repeated here because this file runs before that one can.
    const listedPosts = everyPost
      .filter((post) => !post.draft)
      .sort((first, second) => new Date(second.date).getTime() - new Date(first.date).getTime());

    for (const post of listedPosts) {
      feed.addItem({
        title: post.title,
        id: `${SITE_URL}${post.permalink}`,
        link: `${SITE_URL}${post.permalink}`,
        description: post.summary,
        date: new Date(post.date),
        category: post.tags.map((tag) => ({ name: tag })),
      });
    }
    writeFileSync(path.join(process.cwd(), "public", "rss.xml"), feed.rss2(), "utf8");
  },
});
