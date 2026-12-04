"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { OPEN_DECK_EVENT } from "./observatory-bus";

// Lightweight trigger wrapper for the ⌘K Observatory Command Deck.
//
// Keeps the CommandDeck UI, command definitions, and modal CSS completely out
// of the initial page bundle until the visitor actually presses ⌘K / Ctrl+K
// or clicks the Nav dock button.

const LazyCommandDeck = dynamic(
  () => import("./CommandDeck").then((loaded) => loaded.CommandDeck),
  { ssr: false },
);

// Listens for Command Deck open shortcuts and mounts the modal chunk on demand.
export function CommandDeckLoader() {
  const [hasOpened, setHasOpened] = useState(false);
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    function handleOpenEvent() {
      setHasOpened(true);
      setIsOpen(true);
    }

    function handleGlobalKeyDown(event: KeyboardEvent) {
      const isCommandK = (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k";
      if (!isCommandK) {
        return;
      }
      event.preventDefault();
      setHasOpened(true);
      setIsOpen((previous) => !previous);
    }

    window.addEventListener("keydown", handleGlobalKeyDown);
    window.addEventListener(OPEN_DECK_EVENT, handleOpenEvent);
    return () => {
      window.removeEventListener("keydown", handleGlobalKeyDown);
      window.removeEventListener(OPEN_DECK_EVENT, handleOpenEvent);
    };
  }, []);

  if (!hasOpened) {
    return null;
  }

  return <LazyCommandDeck isOpen={isOpen} onClose={() => setIsOpen(false)} />;
}
