import type { ReactNode } from "react";
import styles from "./Scene.module.css";

// The outermost element of every page.
//
// It is labelled data-space-scene so that Sky.tsx and SpaceSimulation.tsx can
// find the page they belong to: they measure it, and look inside it for the
// planets, words and avatar they move.
export function Scene({ children }: { children: ReactNode }) {
  return <div className={styles.scene} data-space-scene>{children}</div>;
}
