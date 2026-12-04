import type { Post } from "@/content";
import { GITHUB_URL, OG_IMAGE, SITE_NAME, SITE_URL } from "@/lib/site";

const PERSON_ENTITY = {
  "@type": "Person",
  name: SITE_NAME,
  url: SITE_URL,
  sameAs: [GITHUB_URL],
};

function toAbsoluteUrl(pathOrUrl: string): string {
  if (/^https?:\/\//i.test(pathOrUrl)) {
    return pathOrUrl;
  }
  const normalized = pathOrUrl.startsWith("/") ? pathOrUrl : `/${pathOrUrl}`;
  return `${SITE_URL}${normalized}`;
}

function toIsoReadingDuration(readingTime: string): string {
  const match = readingTime.match(/\d+/);
  const minutes = match ? Math.max(1, Number.parseInt(match[0], 10)) : 1;
  return `PT${minutes}M`;
}

function countWords(rawText: string): number {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return 0;
  }
  return trimmed.split(/\s+/).length;
}

function buildBreadcrumbList(items: Array<{ name: string; path: string }>) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: toAbsoluteUrl(item.path),
    })),
  };
}

export function serializeJsonLd(payload: unknown): string {
  return JSON.stringify(payload).replace(/</g, "\\u003c");
}

export function buildBlogIndexJsonLd(posts: Post[]) {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Blog",
        "@id": `${SITE_URL}/blog#blog`,
        url: `${SITE_URL}/blog`,
        name: `${SITE_NAME} — Blog`,
        description: "Field notes on fragrance, code, games, anime and photography.",
        inLanguage: "en-US",
        author: PERSON_ENTITY,
        blogPost: posts.map((post) => ({
          "@type": "BlogPosting",
          headline: post.title,
          description: post.summary,
          url: toAbsoluteUrl(post.permalink),
          datePublished: post.date,
          dateModified: post.updated ?? post.date,
          keywords: post.tags,
        })),
      },
      buildBreadcrumbList([
        { name: "Home", path: "/" },
        { name: "Blog", path: "/blog" },
      ]),
    ],
  };
}

export function buildBlogPostingJsonLd(post: Post) {
  const canonicalUrl = toAbsoluteUrl(post.permalink);
  const imageUrl = toAbsoluteUrl(post.cover ? post.cover.src : OG_IMAGE.url);

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BlogPosting",
        "@id": `${canonicalUrl}#article`,
        headline: post.title,
        description: post.summary,
        url: canonicalUrl,
        mainEntityOfPage: {
          "@type": "WebPage",
          "@id": canonicalUrl,
        },
        datePublished: post.date,
        dateModified: post.updated ?? post.date,
        inLanguage: "en-US",
        author: PERSON_ENTITY,
        publisher: PERSON_ENTITY,
        image: imageUrl,
        keywords: post.tags,
        articleSection: post.tags[0] ?? "Field Notes",
        wordCount: countWords(post.raw),
        timeRequired: toIsoReadingDuration(post.readingTime),
      },
      buildBreadcrumbList([
        { name: "Home", path: "/" },
        { name: "Blog", path: "/blog" },
        { name: post.title, path: post.permalink },
      ]),
    ],
  };
}

export function buildTagPageJsonLd(tag: string, posts: Post[]) {
  const tagPath = `/blog/tags/${encodeURIComponent(tag)}`;
  const tagUrl = toAbsoluteUrl(tagPath);

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": `${tagUrl}#collection`,
        name: `#${tag} — ${SITE_NAME} Blog`,
        description: `Field notes and essays tagged #${tag} by ${SITE_NAME}.`,
        url: tagUrl,
        inLanguage: "en-US",
        mainEntity: {
          "@type": "ItemList",
          numberOfItems: posts.length,
          itemListElement: posts.map((post, index) => ({
            "@type": "ListItem",
            position: index + 1,
            name: post.title,
            url: toAbsoluteUrl(post.permalink),
          })),
        },
      },
      buildBreadcrumbList([
        { name: "Home", path: "/" },
        { name: "Blog", path: "/blog" },
        { name: `#${tag}`, path: tagPath },
      ]),
    ],
  };
}
