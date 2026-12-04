"use client";

import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent as ReactKeyboardEvent, RefObject } from "react";
import Link from "next/link";
import { emitBlogSfx } from "./blog-sfx";
import { PostCard } from "./PostCard";
import type { PostPreview } from "./PostCard";
import { PostCardGrid } from "./PostCardGrid";
import styles from "./BlogArchiveExplorer.module.css";

function formatEssayCount(count: number): string {
  if (count === 1) {
    return "1 essay";
  }
  return `${count} essays`;
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  const tagName = target.tagName;
  if (tagName === "INPUT" || tagName === "TEXTAREA" || tagName === "SELECT") {
    return true;
  }
  return target.isContentEditable;
}

function postMatchesFilter(post: PostPreview, cleanQuery: string, activeTag: string | null): boolean {
  if (activeTag && !post.tags.includes(activeTag)) {
    return false;
  }
  if (!cleanQuery) {
    return true;
  }
  const normalizedQuery = cleanQuery.replace(/^#/, "");
  const haystack = `${post.title} ${post.summary} ${post.tags.join(" ")}`.toLowerCase();
  return haystack.includes(normalizedQuery);
}

function FilterToolbar({
  inputRef,
  query,
  activeTag,
  quickTags,
  onQueryChange,
  onClearInput,
  onClearTag,
  onToggleTag,
}: {
  inputRef: RefObject<HTMLInputElement | null>;
  query: string;
  activeTag: string | null;
  quickTags: string[];
  onQueryChange: (value: string) => void;
  onClearInput: () => void;
  onClearTag: () => void;
  onToggleTag: (tag: string) => void;
}) {
  function handleInputKeyDown(event: ReactKeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      if (query.length > 0) {
        onClearInput();
      } else {
        emitBlogSfx("click");
      }
      event.currentTarget.blur();
    }
  }

  return (
    <div className={`pixel-panel ${styles.toolbar}`} role="search" aria-label="Filter essays">
      <div className={styles.searchBox}>
        <span className={styles.prompt} aria-hidden="true">&gt;_</span>
        <input
          ref={inputRef}
          type="search"
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
          onKeyDown={handleInputKeyDown}
          placeholder="Filter by title or #tag..."
          className={styles.input}
          aria-label="Filter dispatches by title, summary, or tag (press slash to focus)"
        />
        {query.length > 0 ? (
          <button
            type="button"
            onClick={onClearInput}
            className={styles.clearInput}
            aria-label="Clear search query"
          >
            ×
          </button>
        ) : (
          <kbd className={styles.keycap} aria-hidden="true">/</kbd>
        )}
      </div>

      <div className={styles.quickRow}>
        <button
          type="button"
          onClick={onClearTag}
          className={activeTag === null ? "pixel-chip pixel-chip-active" : "pixel-chip"}
          aria-pressed={activeTag === null}
        >
          All
        </button>
        {quickTags.map((tag) => {
          const isSelected = activeTag === tag;
          return (
            <button
              key={tag}
              type="button"
              onClick={() => onToggleTag(tag)}
              className={isSelected ? "pixel-chip pixel-chip-active" : "pixel-chip"}
              aria-pressed={isSelected}
            >
              <span className={styles.hash} aria-hidden="true">#</span>
              {tag}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function FilteredResults({
  filteredPosts,
  activeTag,
  onReset,
}: {
  filteredPosts: PostPreview[];
  activeTag: string | null;
  onReset: () => void;
}) {
  const matchHeading = filteredPosts.length === 1
    ? "1 matching dispatch"
    : `${filteredPosts.length} matching dispatches`;

  return (
    <section className={styles.resultsSection} aria-live="polite">
      <div className={styles.sectionHead}>
        <h2 className={styles.sectionTitle}>{matchHeading}</h2>
        <div className={styles.resultActions}>
          {activeTag && (
            <Link
              href={`/blog/tags/${encodeURIComponent(activeTag)}`}
              className={styles.archiveLink}
            >
              Open #{activeTag} archive
              <span aria-hidden="true">→</span>
            </Link>
          )}
          <button type="button" onClick={onReset} className="pixel-chip">
            Reset filter
          </button>
        </div>
      </div>

      {filteredPosts.length > 0 ? (
        <PostCardGrid posts={filteredPosts} />
      ) : (
        <div className={`pixel-panel ${styles.emptyState}`}>
          <div className={styles.emptyKicker}>Signal scan · 0 hits</div>
          <p className={styles.emptyCopy}>
            No essays matched your current filter. Try another keyword or clear the filter to view all dispatches.
          </p>
          <button type="button" onClick={onReset} className="pixel-button">
            Reset filter
          </button>
        </div>
      )}
    </section>
  );
}

// Interactive Observatory Filter Strip + archive showcase on /blog.
// Supports pressing "/" to focus search, "Esc" to clear/blur, and live topic toggles.
export function BlogArchiveExplorer({
  posts,
  quickTags,
}: {
  posts: PostPreview[];
  quickTags: string[];
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [activeTag, setActiveTag] = useState<string | null>(null);

  useEffect(() => {
    function handleSlashShortcut(event: KeyboardEvent) {
      if (event.key !== "/" || event.ctrlKey || event.metaKey || event.altKey) {
        return;
      }
      if (isEditableElement(event.target)) {
        return;
      }
      event.preventDefault();
      inputRef.current?.focus();
      emitBlogSfx("click");
    }

    window.addEventListener("keydown", handleSlashShortcut);
    return () => {
      window.removeEventListener("keydown", handleSlashShortcut);
    };
  }, []);

  const cleanQuery = query.trim().toLowerCase();
  const isFiltering = cleanQuery.length > 0 || activeTag !== null;
  const filteredPosts = posts.filter((post) => postMatchesFilter(post, cleanQuery, activeTag));
  const [featuredPost, ...archivePosts] = posts;

  function handleToggleTag(tag: string) {
    emitBlogSfx("click");
    if (activeTag === tag) {
      setActiveTag(null);
      return;
    }
    setActiveTag(tag);
  }

  function handleClearTag() {
    if (activeTag !== null) {
      emitBlogSfx("click");
    }
    setActiveTag(null);
  }

  function handleClearInput() {
    emitBlogSfx("click");
    setQuery("");
  }

  function handleReset() {
    emitBlogSfx("click");
    setQuery("");
    setActiveTag(null);
  }

  return (
    <div className={styles.explorer}>
      <FilterToolbar
        inputRef={inputRef}
        query={query}
        activeTag={activeTag}
        quickTags={quickTags}
        onQueryChange={setQuery}
        onClearInput={handleClearInput}
        onClearTag={handleClearTag}
        onToggleTag={handleToggleTag}
      />

      {isFiltering ? (
        <FilteredResults
          filteredPosts={filteredPosts}
          activeTag={activeTag}
          onReset={handleReset}
        />
      ) : (
        <>
          {featuredPost && (
            <section className={styles.featuredSection} aria-labelledby="latest-heading">
              <div className={styles.sectionHead}>
                <h2 id="latest-heading" className={styles.sectionTitle}>Latest dispatch</h2>
                <span className={styles.postCount}>{formatEssayCount(posts.length)} total</span>
              </div>
              <PostCard post={featuredPost} variant="featured" />
            </section>
          )}

          {archivePosts.length > 0 && (
            <section className={styles.archiveSection} aria-labelledby="archive-heading">
              <div className={styles.sectionHead}>
                <h2 id="archive-heading" className={styles.sectionTitle}>More essays</h2>
                <span className={styles.postCount}>{formatEssayCount(archivePosts.length)}</span>
              </div>
              <PostCardGrid posts={archivePosts} />
            </section>
          )}
        </>
      )}
    </div>
  );
}
