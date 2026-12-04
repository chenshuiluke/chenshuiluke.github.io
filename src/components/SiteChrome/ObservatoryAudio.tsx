"use client";

import { useEffect } from "react";
import { readSfxSnapshot, SFX_EVENT, type SfxType } from "./observatory-bus";

// Headless client listener for the opt-in Observatory SFX bus.
//
// Stays completely silent and never downloads the procedural synthesizer chunk
// until the visitor enables SFX in the Nav dock or Command Deck.

const VALID_SFX: Set<string> = new Set([
  "snap",
  "shockwave",
  "nova",
  "constellation",
  "planet",
  "theme",
  "click",
  "overdrive",
]);

type SynthModule = typeof import("./synth");

// Parses a CustomEvent payload into a valid SfxType, or null if unknown.
function parseSfxType(detail: unknown): SfxType | null {
  if (!detail || typeof detail !== "object") {
    return null;
  }
  const candidate = (detail as { type?: unknown }).type;
  if (typeof candidate === "string" && VALID_SFX.has(candidate)) {
    return candidate as SfxType;
  }
  return null;
}

// Mounts the global `observatory:sfx` audio listener with lazy synth loading.
export function ObservatoryAudio() {
  useEffect(() => {
    let audioContext: AudioContext | null = null;
    let synthLoader: Promise<SynthModule> | null = null;
    let isDisposed = false;

    // Lazily loads synth.ts and plays the requested tone if SFX are enabled.
    function handleSfxEvent(event: Event) {
      if (!readSfxSnapshot()) {
        return;
      }
      const sfxType = parseSfxType((event as CustomEvent).detail);
      if (!sfxType) {
        return;
      }
      const AudioCtor = window.AudioContext;
      if (!AudioCtor) {
        return;
      }
      if (!audioContext) {
        audioContext = new AudioCtor();
      }
      if (audioContext.state === "suspended") {
        void audioContext.resume();
      }
      const activeContext = audioContext;
      if (!synthLoader) {
        synthLoader = import("./synth");
      }
      void synthLoader.then((synth) => {
        if (!isDisposed && activeContext.state !== "closed") {
          synth.playObservatorySfx(activeContext, sfxType);
        }
      });
    }

    window.addEventListener(SFX_EVENT, handleSfxEvent);
    return () => {
      isDisposed = true;
      window.removeEventListener(SFX_EVENT, handleSfxEvent);
      if (audioContext && audioContext.state !== "closed") {
        void audioContext.close();
      }
    };
  }, []);

  return null;
}
