"use client";

import { useEffect, useState } from "react";
import styles from "./DriftTelemetry.module.css";

// Live ticking drift and signal telemetry panel for the 404 Event Horizon page.
// Counts outward drift distance in AU and cycles subtle beacon signal readouts,
// while staying still for visitors who prefer reduced motion.

const TICK_INTERVAL_MS = 250; // milliseconds between telemetry ticks
const BASE_DRIFT_AU = 4.04; // starting drift distance in astronomical units
const DRIFT_STEP_AU = 0.01; // distance added each tick

const SIGNAL_STATES = ["0.04% · WEAK", "0.02% · FADING", "0.00% · LOST", "0.07% · PING"];

// Renders the live ticking drift, gravity, and beacon telemetry cells.
export function DriftTelemetry() {
  const [ticks, setTicks] = useState(0);

  useEffect(() => {
    const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
    if (reducedMotion.matches) {
      return;
    }
    const timer = window.setInterval(() => {
      setTicks((previous) => previous + 1);
    }, TICK_INTERVAL_MS);

    return () => {
      window.clearInterval(timer);
    };
  }, []);

  const driftDisplay = `+${(BASE_DRIFT_AU + ticks * DRIFT_STEP_AU).toFixed(2)} AU`;
  const signalIndex = Math.floor(ticks / 8) % SIGNAL_STATES.length;
  const signalDisplay = SIGNAL_STATES[signalIndex];
  const gravityDisplay = `${(9.81 + (ticks % 7) * 0.14).toFixed(2)} G`;

  return (
    <dl className={styles.telemetry}>
      <div className={styles.item}>
        <dt>Drift</dt>
        <dd className={styles.warm}>{driftDisplay}</dd>
      </div>
      <div className={styles.item}>
        <dt>Gravity</dt>
        <dd className={styles.gold}>{gravityDisplay}</dd>
      </div>
      <div className={styles.item}>
        <dt>Signal</dt>
        <dd className={styles.cyan}>{signalDisplay}</dd>
      </div>
    </dl>
  );
}
