"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { AIM_POSES } from "./aim-poses";
import styles from "./Avatar.module.css";

// The drawing of Luke holding a camera, at the top of the home page.
//
// SpaceSimulation (avatar-camera.ts) drives his live gaze, mood, and candid
// photos via the data-* attributes below. Clicking Luke fires a manual shutter
// snap with shot telemetry, dispatches observatory SFX, and every 5th snap
// (or an external "overdrive" command) activates Plus Ultra Golden Aura.

const SNAP_NOTES = [
  "ISO 800",
  "f/1.8 · KINGSTON",
  "WATCH THE HOLE",
  "1/250s · SHARP",
];

const EMBER_SLOTS = [
  { left: "10%", delay: "0ms" },
  { left: "22%", delay: "420ms" },
  { left: "34%", delay: "850ms" },
  { left: "48%", delay: "180ms" },
  { left: "60%", delay: "640ms" },
  { left: "72%", delay: "300ms" },
  { left: "84%", delay: "760ms" },
  { left: "92%", delay: "520ms" },
];

const TOAST_MS = 2400;
const OVERDRIVE_MS = 6000;
const SNAP_FLASH_MS = 460;
const AIM_DEFER_MS = 1200;
const TRANSPARENT_PIXEL =
  "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";

function useIdleAimReady() {
  const [aimReady, setAimReady] = useState(false);

  useEffect(() => {
    const idleWindow = window as Window & {
      requestIdleCallback?: (callback: () => void, options?: { timeout: number }) => number;
      cancelIdleCallback?: (handle: number) => void;
    };
    if (idleWindow.requestIdleCallback) {
      const handle = idleWindow.requestIdleCallback(
        () => setAimReady(true),
        { timeout: AIM_DEFER_MS },
      );
      return () => {
        if (idleWindow.cancelIdleCallback) {
          idleWindow.cancelIdleCallback(handle);
        }
      };
    }
    const timer = setTimeout(() => setAimReady(true), AIM_DEFER_MS);
    return () => {
      clearTimeout(timer);
    };
  }, []);

  return aimReady;
}

function dispatchObservatoryEvent(name: string, detail: Record<string, string>) {
  window.dispatchEvent(new CustomEvent(name, { detail }));
}

function playShutterMotion(flashEl: HTMLSpanElement | null, ringEl: HTMLSpanElement | null) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    return;
  }
  if (flashEl) {
    flashEl.animate(
      [
        { opacity: 1, transform: "scale(1.55)" },
        { opacity: 0.85, transform: "scale(1.05)" },
        { opacity: 0, transform: "scale(0.25)" },
      ],
      { duration: SNAP_FLASH_MS, easing: "steps(4)" },
    );
  }
  if (ringEl) {
    ringEl.animate(
      [
        { opacity: 0.95, transform: "scale(0.84)" },
        { opacity: 0, transform: "scale(1.18)" },
      ],
      { duration: 380, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
    );
  }
}

function ViewfinderBrackets() {
  return (
    <span className={styles.viewfinder} aria-hidden="true">
      <span className={styles.vfTopLeft} />
      <span className={styles.vfTopRight} />
      <span className={styles.vfBottomLeft} />
      <span className={styles.vfBottomRight} />
    </span>
  );
}

function OverdriveEmbers() {
  return (
    <span className={styles.embers} aria-hidden="true">
      {EMBER_SLOTS.map((ember, index) => (
        <span
          key={index}
          className={index % 3 === 0 ? `${styles.ember} ${styles.emberCyan}` : styles.ember}
          style={{ left: ember.left, animationDelay: ember.delay }}
        />
      ))}
    </span>
  );
}

function AvatarEyes() {
  return (
    <svg
      className={styles.reaction}
      viewBox="0 0 1254 1254"
      aria-hidden="true"
      focusable="false"
      shapeRendering="crispEdges"
      data-avatar-eyes
    >
      <defs>
        <clipPath id="avatar-left-eye">
          <path d="M519 461H545V466H557V477H571V513H560V526H543V534H527V526H516V515H507V481H513V469H519Z" />
        </clipPath>
        <clipPath id="avatar-right-eye">
          <path d="M682 444H726V450H742V459H752V505H740V519H720V528H698V520H683V508H673V492H667V468H674V453H682Z" />
        </clipPath>
      </defs>
      <g clipPath="url(#avatar-left-eye)">
        <path d="M500 450H580V540H500Z" fill="#fff5d5" />
        <path d="M500 517H580V540H500Z" fill="#ead4a7" />
        <g data-avatar-pupil>
          <g className={styles.iris}>
            <path d="M534 466H553V473H563V484H569V510H561V522H540V517H531V506H525V480H534Z" fill="#111329" />
            <path d="M534 473H541V492H534V507H529V481H534Z" fill="#536487" />
            <path d="M541 515H558V522H541Z" fill="#304b7b" />
            <path d="M536 473H544V481H536ZM555 491H563V500H555Z" fill="#fffbe8" />
          </g>
        </g>
      </g>
      <g clipPath="url(#avatar-right-eye)">
        <path d="M660 437H763V537H660Z" fill="#fff5d5" />
        <path d="M660 511H763V537H660Z" fill="#ead4a7" />
        <g data-avatar-pupil>
          <g className={styles.iris}>
            <path d="M697 450H722V457H735V466H743V497H736V513H721V522H698V515H688V501H683V474H690V460H697Z" fill="#101329" />
            <path d="M690 461H700V480H692V499H686V474H690Z" fill="#526589" />
            <path d="M700 511H728V519H700Z" fill="#304b7b" />
            <path d="M698 458H708V470H698ZM724 479H736V491H724Z" fill="#fffbe8" />
          </g>
        </g>
      </g>
      <g className={styles.worry}>
        <path d="M596 585H694V621H596Z" fill="#fcbe75" />
        <path d="M608 610H618V603H632V597H653V603H668V609H678V618H668V613H654V608H632V612H619V618H608Z" fill="#18172b" />
        <path d="M799 404H806V417H812V431H818V446H812V453H799V447H794V434H797V420H799Z" fill="#5fbfdd" />
        <path d="M800 422H805V440H800Z" fill="#e3f8e9" />
      </g>
    </svg>
  );
}

function useResetTimeout(seq: number, delayMs: number, onExpire: () => void) {
  useEffect(() => {
    if (seq === 0) {
      return;
    }
    const timer = setTimeout(onExpire, delayMs);
    return () => {
      clearTimeout(timer);
    };
  }, [seq, delayMs, onExpire]);
}

function useOverdriveListener(onExternalOverdrive: () => void) {
  useEffect(() => {
    function handleCommand(event: Event) {
      const detail = (event as CustomEvent<{ action?: string }>).detail;
      if (detail && detail.action === "overdrive") {
        onExternalOverdrive();
      }
    }
    window.addEventListener("observatory:command", handleCommand);
    return () => {
      window.removeEventListener("observatory:command", handleCommand);
    };
  }, [onExternalOverdrive]);
}

export function Avatar() {
  const [snapCount, setSnapCount] = useState(0);
  const [toastSeq, setToastSeq] = useState(0);
  const [activeCaption, setActiveCaption] = useState<string | null>(null);
  const [overdriveSeq, setOverdriveSeq] = useState(0);
  const [isOverdrive, setIsOverdrive] = useState(false);
  const aimReady = useIdleAimReady();
  const manualFlashRef = useRef<HTMLSpanElement | null>(null);
  const shutterRingRef = useRef<HTMLSpanElement | null>(null);
  const selfOverdriveRef = useRef(false);

  const clearCaption = useCallback(() => {
    setActiveCaption(null);
  }, []);
  const clearOverdrive = useCallback(() => {
    setIsOverdrive(false);
  }, []);
  const onExternalOverdrive = useCallback(() => {
    if (selfOverdriveRef.current) {
      selfOverdriveRef.current = false;
      return;
    }
    setIsOverdrive(true);
    setOverdriveSeq((current) => current + 1);
    setActiveCaption("✦ PLUS ULTRA · OVERDRIVE ✦");
    setToastSeq((current) => current + 1);
    playShutterMotion(manualFlashRef.current, shutterRingRef.current);
  }, []);

  useResetTimeout(toastSeq, TOAST_MS, clearCaption);
  useResetTimeout(overdriveSeq, OVERDRIVE_MS, clearOverdrive);
  useOverdriveListener(onExternalOverdrive);

  function handleCameraSnap() {
    const nextCount = snapCount + 1;
    const isFifthSnap = nextCount % 5 === 0;
    const shotLabel = String(nextCount).padStart(2, "0");
    const note = SNAP_NOTES[(nextCount - 1) % SNAP_NOTES.length];
    const caption = isFifthSnap ? "✦ PLUS ULTRA · f/1.2 ✦" : `SHOT #${shotLabel} · ${note}`;

    setSnapCount(nextCount);
    setActiveCaption(caption);
    setToastSeq((current) => current + 1);
    dispatchObservatoryEvent("observatory:sfx", { type: "snap" });
    playShutterMotion(manualFlashRef.current, shutterRingRef.current);

    if (isFifthSnap) {
      setIsOverdrive(true);
      setOverdriveSeq((current) => current + 1);
      selfOverdriveRef.current = true;
      dispatchObservatoryEvent("observatory:command", { action: "overdrive" });
    }
  }

  return (
    <div className={styles.stage}>
      <div className={styles.toastSlot} aria-live="polite" aria-atomic="true">
        {activeCaption && (
          <span
            key={toastSeq}
            className={`${styles.toast} ${isOverdrive ? styles.toastOverdrive : ""}`}
          >
            {activeCaption}
          </span>
        )}
      </div>

      <button
        type="button"
        className={styles.wrap}
        onClick={handleCameraSnap}
        aria-label="Snap a camera photo with Luke"
        data-space-avatar
        data-overdrive={isOverdrive ? "true" : undefined}
      >
        {isOverdrive && <OverdriveEmbers />}
        <ViewfinderBrackets />
        <span ref={shutterRingRef} className={styles.shutterRing} aria-hidden="true" />

        <span className={styles.pose} data-avatar-pose>
          <Image
            src="/luke-avatar-pixel.webp"
            alt="Pixel-art portrait of Luke Chen Shui holding a camera"
            width={440}
            height={440}
            preload
            loading="eager"
            decoding="async"
            fetchPriority="high"
            data-aim-base
          />
          {AIM_POSES.map((pose) => (
            <Image
              key={pose.name}
              className={styles.aimed}
              src={aimReady ? `/avatar-aim/${pose.name}.webp` : TRANSPARENT_PIXEL}
              alt=""
              width={440}
              height={440}
              loading="lazy"
              decoding="async"
              fetchPriority="low"
              data-aim-frame={pose.name}
            />
          ))}
          <span className={styles.flash} data-avatar-flash aria-hidden="true" />
          <span ref={manualFlashRef} className={`${styles.flash} ${styles.manualFlash}`} aria-hidden="true" />
          <AvatarEyes />
        </span>

        <span className={styles.snapHint} aria-hidden="true">SNAP ✦</span>
      </button>
    </div>
  );
}
