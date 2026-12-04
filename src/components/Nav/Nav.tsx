"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { GITHUB_URL, SITE_NAME } from "@/lib/site";
import {
  applyCosmosTheme,
  COSMOS_META,
  COSMOS_ORDER,
  dispatchSfx,
  getServerCosmos,
  getServerSfx,
  openCommandDeck,
  readCosmosSnapshot,
  readSfxSnapshot,
  setSfxEnabled,
  subscribeToCosmos,
  subscribeToSfx,
} from "@/components/SiteChrome/observatory-bus";
import styles from "./Nav.module.css";

// The strip at the top of every page: the chromatic pixel wordmark on the left,
// and an obsidian-glass pixel dock on the right holding Blog, GitHub, a 4-mode
// Cosmos Theme Cycler (VOID / AURORA / SOLAR / ECLIPSE), an opt-in SFX toggle,
// and the ⌘K Observatory Command Deck button.
//
// SpaceSimulation leans every [data-hole-text] element toward the black hole.
export function Nav() {
  const pathname = usePathname();
  const isBlogActive = pathname === "/blog" || pathname.startsWith("/blog/");
  const cosmos = useSyncExternalStore(
    subscribeToCosmos,
    readCosmosSnapshot,
    getServerCosmos,
  );
  const sfxEnabled = useSyncExternalStore(
    subscribeToSfx,
    readSfxSnapshot,
    getServerSfx,
  );

  const currentMeta = COSMOS_META[cosmos];
  const nextIndex = (COSMOS_ORDER.indexOf(cosmos) + 1) % COSMOS_ORDER.length;
  const nextTheme = COSMOS_ORDER[nextIndex];
  const nextMeta = COSMOS_META[nextTheme];

  // Advances to the next curated cosmic palette.
  function handleCycleTheme() {
    applyCosmosTheme(nextTheme);
    dispatchSfx("theme");
  }

  // Toggles opt-in procedural observatory SFX on or off.
  function handleToggleSfx() {
    const nextState = !sfxEnabled;
    setSfxEnabled(nextState);
    if (nextState) {
      dispatchSfx("theme");
    }
  }

  // Opens the ⌘K Observatory Command Deck modal.
  function handleOpenDeck() {
    dispatchSfx("click");
    openCommandDeck();
  }

  return (
    <header className={styles.bar}>
      <nav className={styles.nav} aria-label="Main navigation">
        <Link href="/" className={styles.logo} aria-label={`${SITE_NAME} — home`}>
          <span className={styles.stack} aria-hidden="true" data-hole-text>
            <span className={`${styles.layer} ${styles.layerCyan}`}>{SITE_NAME}</span>
            <span className={`${styles.layer} ${styles.layerMagenta}`}>{SITE_NAME}</span>
            <span className={`${styles.layer} ${styles.layerTop}`}>{SITE_NAME}</span>
          </span>
        </Link>

        <div className={styles.links}>
          <Link
            href="/blog"
            className={`${styles.link} ${isBlogActive ? styles.linkActive : ""}`}
            aria-current={isBlogActive ? "page" : undefined}
          >
            <span className={styles.linkText} data-hole-text>
              {isBlogActive ? (
                <span className={styles.activeMarker} aria-hidden="true">✦</span>
              ) : null}
              Blog
            </span>
          </Link>

          <a
            href={GITHUB_URL}
            target="_blank"
            rel="noopener noreferrer"
            className={styles.link}
          >
            <span className={styles.linkText} data-hole-text>
              GitHub
              <span className={styles.externalArrow} aria-hidden="true">↗</span>
            </span>
          </a>

          <span className={styles.divider} aria-hidden="true" />

          <button
            type="button"
            className={styles.themeButton}
            onClick={handleCycleTheme}
            aria-label={`Cosmos theme: ${currentMeta.title}. Switch to ${nextMeta.title}`}
            title={`Theme: ${currentMeta.title} (click for ${nextMeta.title})`}
          >
            <span className={styles.themePip} aria-hidden="true" />
            <span className={styles.themeLabel}>{currentMeta.label}</span>
          </button>

          <button
            type="button"
            className={`${styles.dockButton} ${sfxEnabled ? styles.dockButtonActive : ""}`}
            onClick={handleToggleSfx}
            aria-pressed={sfxEnabled}
            aria-label={sfxEnabled ? "Mute observatory sound effects" : "Enable observatory sound effects"}
            title={sfxEnabled ? "Observatory SFX: ON" : "Observatory SFX: OFF (click to enable)"}
          >
            <span className={styles.sfxBars} aria-hidden="true">
              <span className={styles.sfxBarShort} />
              <span className={styles.sfxBarTall} />
            </span>
            <span>SFX</span>
          </button>

          <button
            type="button"
            className={styles.deckButton}
            onClick={handleOpenDeck}
            aria-label="Open Observatory Command Deck (Command K)"
            title="Observatory Command Deck (⌘K / Ctrl+K)"
          >
            <span>⌘K</span>
          </button>
        </div>
      </nav>
    </header>
  );
}
