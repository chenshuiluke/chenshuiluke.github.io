import * as runtime from "react/jsx-runtime";
import Image from "next/image";
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { CodeBlock } from "./CodeBlock";

// Shows the body of a blog post.
//
// Velite turns each post into a piece of JavaScript text when the site is
// built (see velite.config.ts). `code` is that text. Running it gives back a
// function that draws the post.

// A link inside a post. Links to this site use Next's fast page change;
// links to other sites open in a new tab.
function PostLink(props: ComponentProps<"a">) {
  const href = props.href ?? "";
  const pointsToThisSite = href.startsWith("/") && !href.startsWith("//");
  if (pointsToThisSite) {
    return <Link {...props} href={href} />;
  }
  const pointsToAnotherSite = /^(https?:)?\/\//i.test(href);
  if (pointsToAnotherSite) {
    return <a {...props} target="_blank" rel="noopener noreferrer" />;
  }
  return <a {...props} />;
}

// What a post may use besides plain Markdown: every link goes through
// PostLink, every fenced code block uses CodeBlock, and posts may write <Image /> or <Link />.
const postComponents = { a: PostLink, pre: CodeBlock, Image, Link };

// What a post's code gives back when it is run: a function that draws the post.
type DrawPost = (props: { components: typeof postComponents }) => ReactNode;

export function Mdx({ code }: { code: string }) {
  // `new Function(code)` turns the text into a function we can call. That is
  // safe here because the text comes from our own posts, never from a visitor.
  // The post's code expects to be handed React's drawing tools (`runtime`).
  const runPostCode = new Function(code);
  const drawPost: DrawPost = runPostCode(runtime).default;
  return drawPost({ components: postComponents });
}
