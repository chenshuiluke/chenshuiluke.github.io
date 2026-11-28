import type { ReactNode } from "react";
import styles from "./Scene.module.css";

// The outermost element of every page. Sky and SpaceSimulation look for
// [data-space-scene] to find the page they are drawing behind.
export function Scene({ children }: { children: ReactNode }) {
  return <div className={styles.scene} data-space-scene>{children}</div>;
}
