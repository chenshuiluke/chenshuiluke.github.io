import type { SfxType } from "./observatory-bus";

// Procedural Web Audio API synthesizer for delicate retro-observatory sounds.
//
// Zero external audio files are loaded. Every sound stays soft (peak gain
// <= 0.11) with smooth envelopes so interactions feel tactile and refined.

type ToneOptions = {
  type: OscillatorType;
  startHz: number;
  endHz?: number;
  delaySeconds?: number;
  durationSeconds: number;
  peakGain: number;
};

const FLOOR_GAIN = 0.0001; // Exponential ramps cannot end on exact zero.
const SHUTTER_HIGHPASS_HZ = 1800; // Keeps the shutter transient crisp and airy.

// Schedules one oscillator note with a short attack and exponential release.
function playTone(context: AudioContext, options: ToneOptions) {
  const startTime = context.currentTime + (options.delaySeconds ?? 0);
  const endTime = startTime + options.durationSeconds;
  const oscillator = context.createOscillator();
  const gainNode = context.createGain();

  oscillator.type = options.type;
  oscillator.frequency.setValueAtTime(options.startHz, startTime);
  if (options.endHz !== undefined) {
    oscillator.frequency.exponentialRampToValueAtTime(options.endHz, endTime);
  }

  gainNode.gain.setValueAtTime(FLOOR_GAIN, startTime);
  gainNode.gain.linearRampToValueAtTime(options.peakGain, startTime + 0.012);
  gainNode.gain.exponentialRampToValueAtTime(FLOOR_GAIN, endTime);

  oscillator.connect(gainNode);
  gainNode.connect(context.destination);
  oscillator.start(startTime);
  oscillator.stop(endTime + 0.02);
}

// Schedules a short high-passed noise burst for mechanical camera clicks.
function playShutterNoise(context: AudioContext, durationSeconds: number, peakGain: number) {
  const sampleCount = Math.max(1, Math.floor(context.sampleRate * durationSeconds));
  const buffer = context.createBuffer(1, sampleCount, context.sampleRate);
  const channel = buffer.getChannelData(0);
  for (let i = 0; i < sampleCount; i++) {
    channel[i] = (Math.random() * 2 - 1) * (1 - i / sampleCount);
  }

  const source = context.createBufferSource();
  const filter = context.createBiquadFilter();
  const gainNode = context.createGain();
  const startTime = context.currentTime;

  source.buffer = buffer;
  filter.type = "highpass";
  filter.frequency.setValueAtTime(SHUTTER_HIGHPASS_HZ, startTime);
  gainNode.gain.setValueAtTime(peakGain, startTime);
  gainNode.gain.exponentialRampToValueAtTime(FLOOR_GAIN, startTime + durationSeconds);

  source.connect(filter);
  filter.connect(gainNode);
  gainNode.connect(context.destination);
  source.start(startTime);
}

// Mechanical camera shutter click + tiny mirror tick.
function playSnap(context: AudioContext) {
  playShutterNoise(context, 0.045, 0.08);
  playTone(context, { type: "triangle", startHz: 1120, endHz: 340, durationSeconds: 0.04, peakGain: 0.05 });
  playTone(context, { type: "sine", startHz: 1480, delaySeconds: 0.055, durationSeconds: 0.05, peakGain: 0.035 });
}

// Deep gravity ripple sub-thrum with a soft shimmering harmonic.
function playShockwave(context: AudioContext) {
  playTone(context, { type: "sine", startHz: 165, endHz: 46, durationSeconds: 0.34, peakGain: 0.1 });
  playTone(context, { type: "triangle", startHz: 330, endHz: 110, durationSeconds: 0.22, peakGain: 0.04 });
}

// Lush 3-note cosmic chord + sub-pulse bloom for Super Nova releases.
function playNova(context: AudioContext) {
  playTone(context, { type: "sine", startHz: 130, endHz: 38, durationSeconds: 0.55, peakGain: 0.11 });
  playTone(context, { type: "triangle", startHz: 392, durationSeconds: 0.48, peakGain: 0.055 });
  playTone(context, { type: "sine", startHz: 587.33, delaySeconds: 0.04, durationSeconds: 0.52, peakGain: 0.05 });
  playTone(context, { type: "sine", startHz: 739.99, delaySeconds: 0.09, durationSeconds: 0.58, peakGain: 0.045 });
}

// Delicate crystalline star-harp chime for constellations.
function playConstellation(context: AudioContext) {
  playTone(context, { type: "triangle", startHz: 880, durationSeconds: 0.22, peakGain: 0.045 });
  playTone(context, { type: "sine", startHz: 1318.5, delaySeconds: 0.06, durationSeconds: 0.3, peakGain: 0.04 });
}

// Resonant orbital sonar ping for clicking a planet or summoning a UFO.
function playPlanet(context: AudioContext) {
  playTone(context, { type: "sine", startHz: 523.25, durationSeconds: 0.24, peakGain: 0.055 });
  playTone(context, { type: "sine", startHz: 783.99, delaySeconds: 0.05, durationSeconds: 0.32, peakGain: 0.04 });
}

// Warm dual-tone observatory bell when switching cosmos themes.
function playTheme(context: AudioContext) {
  playTone(context, { type: "sine", startHz: 587.33, durationSeconds: 0.18, peakGain: 0.055 });
  playTone(context, { type: "triangle", startHz: 880, delaySeconds: 0.055, durationSeconds: 0.26, peakGain: 0.045 });
}

// Subtle crisp pixel tactile click for UI buttons and copy controls.
function playClick(context: AudioContext) {
  playTone(context, { type: "square", startHz: 620, endHz: 420, durationSeconds: 0.028, peakGain: 0.03 });
}

// Rising hyper-drive arpeggio fanfare for Plus Ultra Overdrive.
function playOverdrive(context: AudioContext) {
  const notes = [523.25, 659.25, 783.99, 987.77, 1174.66, 1567.98];
  playTone(context, { type: "sine", startHz: 110, endHz: 220, durationSeconds: 0.65, peakGain: 0.08 });
  for (let i = 0; i < notes.length; i++) {
    playTone(context, {
      type: "triangle",
      startHz: notes[i],
      delaySeconds: i * 0.055,
      durationSeconds: 0.34,
      peakGain: 0.048,
    });
  }
}

// Routes an Observatory SFX type to its procedural synthesizer voice.
export function playObservatorySfx(context: AudioContext, type: SfxType) {
  if (type === "snap") {
    playSnap(context);
  } else if (type === "shockwave") {
    playShockwave(context);
  } else if (type === "nova") {
    playNova(context);
  } else if (type === "constellation") {
    playConstellation(context);
  } else if (type === "planet") {
    playPlanet(context);
  } else if (type === "theme") {
    playTheme(context);
  } else if (type === "overdrive") {
    playOverdrive(context);
  } else {
    playClick(context);
  }
}
