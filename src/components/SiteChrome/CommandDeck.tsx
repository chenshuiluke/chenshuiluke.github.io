"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { buildDeckItems, filterDeckItems, type DeckItem } from "./command-items";
import {
  getServerCosmos,
  getServerSfx,
  readCosmosSnapshot,
  readSfxSnapshot,
  subscribeToCosmos,
  subscribeToSfx,
} from "./observatory-bus";
import styles from "./CommandDeck.module.css";

// The Observatory Command Deck modal, dynamically loaded on first open by
// CommandDeckLoader. Lets visitors launch cosmic events, switch themes,
// toggle procedural audio, and jump across the site from the keyboard.

// Renders one grouped command list inside the Command Deck dialog.
function DeckList({
  items,
  selectedIndex,
  onHover,
}: {
  items: DeckItem[];
  selectedIndex: number;
  onHover: (index: number) => void;
}) {
  if (items.length === 0) {
    return <p className={styles.empty}>No matching observatory commands.</p>;
  }
  return (
    <>
      {items.map((item, i) => {
        const isSelected = i === selectedIndex;
        const previousGroup = i > 0 ? items[i - 1].group : "";
        const showGroup = item.group !== previousGroup;
        return (
          <div key={item.id}>
            {showGroup ? <p className={styles.groupLabel}>{item.group}</p> : null}
            <button
              type="button"
              role="option"
              aria-selected={isSelected}
              className={`${styles.item} ${isSelected ? styles.itemSelected : ""}`}
              onMouseEnter={() => onHover(i)}
              onClick={item.run}
            >
              <span className={styles.itemLeft}>
                <span
                  className={`${styles.itemPip} ${item.active ? styles.itemPipActive : ""}`}
                  aria-hidden="true"
                />
                <span className={styles.itemLabel}>{item.label}</span>
              </span>
              <span className={styles.itemHint}>{item.hint}</span>
            </button>
          </div>
        );
      })}
    </>
  );
}

// Handles keyboard arrow navigation, Enter execution, and Escape dismissal.
function routeDeckKeyDown(
  event: React.KeyboardEvent<HTMLDivElement>,
  visibleItems: DeckItem[],
  clampedIndex: number,
  setSelectedIndex: (index: number) => void,
  closeDeck: () => void,
) {
  if (event.key === "Escape") {
    event.preventDefault();
    closeDeck();
    return;
  }
  if (visibleItems.length === 0) {
    return;
  }
  if (event.key === "ArrowDown") {
    event.preventDefault();
    setSelectedIndex((clampedIndex + 1) % visibleItems.length);
  } else if (event.key === "ArrowUp") {
    event.preventDefault();
    setSelectedIndex((clampedIndex - 1 + visibleItems.length) % visibleItems.length);
  } else if (event.key === "Enter") {
    event.preventDefault();
    visibleItems[clampedIndex].run();
  }
}

// Renders the ⌘K Observatory Command Deck modal when open.
export function CommandDeck({
  isOpen,
  onClose,
}: {
  isOpen: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const cosmos = useSyncExternalStore(subscribeToCosmos, readCosmosSnapshot, getServerCosmos);
  const sfxEnabled = useSyncExternalStore(subscribeToSfx, readSfxSnapshot, getServerSfx);

  useEffect(() => {
    if (isOpen && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isOpen]);

  if (!isOpen) {
    return null;
  }

  function closeDeck() {
    setQuery("");
    setSelectedIndex(0);
    onClose();
  }

  const allItems = buildDeckItems(cosmos, sfxEnabled, (href) => router.push(href), closeDeck);
  const visibleItems = filterDeckItems(allItems, query);
  const clampedIndex = visibleItems.length > 0 ? Math.min(selectedIndex, visibleItems.length - 1) : 0;

  return (
    <div
      className={styles.backdrop}
      onClick={closeDeck}
      onKeyDown={(event) => routeDeckKeyDown(event, visibleItems, clampedIndex, setSelectedIndex, closeDeck)}
      role="presentation"
    >
      <div
        className={`pixel-panel ${styles.modal}`}
        role="dialog"
        aria-modal="true"
        aria-label="Observatory Command Deck"
        onClick={(event) => event.stopPropagation()}
      >
        <div className={styles.header}>
          <span className={styles.title}>✦ OBSERVATORY COMMAND DECK</span>
          <button type="button" className={styles.closeButton} onClick={closeDeck} aria-label="Close Command Deck">
            ESC
          </button>
        </div>

        <div className={styles.searchWrap}>
          <span className={styles.prompt} aria-hidden="true">&gt;_</span>
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setSelectedIndex(0);
            }}
            placeholder="Run a cosmic action, switch theme, or jump..."
            aria-label="Filter observatory commands"
            className={styles.input}
          />
        </div>

        <div className={styles.list} role="listbox" aria-label="Available commands">
          <DeckList items={visibleItems} selectedIndex={clampedIndex} onHover={setSelectedIndex} />
        </div>

        <div className={styles.footer}>
          <span>↑↓ SELECT</span>
          <span>↵ EXECUTE</span>
          <span>ESC CLOSE</span>
        </div>
      </div>
    </div>
  );
}
