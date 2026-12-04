"use client";

import { useEffect, useRef, useState } from "react";
import type { ComponentProps } from "react";
import { emitBlogSfx } from "./blog-sfx";
import styles from "./CodeBlock.module.css";

const COPY_RESET_MS = 1800;

type CodeBlockProps = ComponentProps<"pre"> & {
  "data-language"?: string;
};

// Interactive Observatory code frame for MDX <pre> blocks: shows a language pill
// and a tactile pixel Copy button (COPY -> COPIED ✓) with clipboard fallback.
export function CodeBlock({ children, className, ...rest }: CodeBlockProps) {
  const preRef = useRef<HTMLPreElement>(null);
  const timerRef = useRef<number | null>(null);
  const [copied, setCopied] = useState(false);

  const rawLanguage = rest["data-language"];
  const languageLabel = rawLanguage ? rawLanguage.toUpperCase() : "CODE";

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  async function handleCopy() {
    const codeText = preRef.current?.textContent ?? "";
    if (!codeText) {
      return;
    }
    try {
      await navigator.clipboard.writeText(codeText);
      setCopied(true);
      emitBlogSfx("click");
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
      timerRef.current = window.setTimeout(() => {
        setCopied(false);
        timerRef.current = null;
      }, COPY_RESET_MS);
    } catch {
      setCopied(false);
    }
  }

  const preClass = className ? `${styles.pre} ${className}` : styles.pre;
  const buttonClass = copied ? `${styles.copyButton} ${styles.copied}` : styles.copyButton;

  return (
    <div className={styles.frame}>
      <div className={styles.header}>
        <span className={styles.langPill}>
          <span className={styles.pip} aria-hidden="true" />
          {languageLabel}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className={buttonClass}
          aria-label={copied ? "Code copied to clipboard" : "Copy code to clipboard"}
        >
          {copied ? "COPIED ✓" : "COPY"}
        </button>
      </div>
      <pre ref={preRef} className={preClass} {...rest}>
        {children}
      </pre>
    </div>
  );
}
