export type CraftSoundKind =
  | "orb"
  | "exalt"
  | "chaos"
  | "vaal"
  | "success"
  | "error"
  | "anoint"
  | "reforge"
  | "click";

const MUTE_STORAGE_KEY = "poe2_forge_muted";
const MASTER_VOLUME = 0.18;

let cachedMuted: boolean | null = null;
let sharedAudioContext: AudioContext | null = null;

function readStoredMuted(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const raw = window.localStorage.getItem(MUTE_STORAGE_KEY);
    if (raw === null) return false;
    return raw === "true" || raw === "1";
  } catch {
    return false;
  }
}

export function isSoundMuted(): boolean {
  if (cachedMuted === null) {
    cachedMuted = readStoredMuted();
  }
  return cachedMuted;
}

export function setSoundMuted(muted: boolean): void {
  cachedMuted = Boolean(muted);
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(MUTE_STORAGE_KEY, cachedMuted ? "true" : "false");
  } catch {
    // Ignore storage quota or privacy mode errors.
  }
}

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  try {
    if (!sharedAudioContext) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      sharedAudioContext = new AudioCtx();
    }
    if (sharedAudioContext.state === "suspended") {
      sharedAudioContext.resume().catch(() => {});
    }
    return sharedAudioContext;
  } catch {
    return null;
  }
}

function createNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
  const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
  const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < sampleCount; i += 1) {
    data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

function scheduleTone(
  ctx: AudioContext,
  destination: AudioNode,
  opts: {
    type: OscillatorType;
    freqStart: number;
    freqEnd?: number;
    startTime: number;
    duration: number;
    peakGain: number;
    attack?: number;
    detune?: number;
  },
): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const attack = opts.attack ?? 0.008;

  osc.type = opts.type;
  osc.frequency.setValueAtTime(opts.freqStart, opts.startTime);
  if (opts.freqEnd !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(20, opts.freqEnd),
      opts.startTime + opts.duration,
    );
  }
  if (opts.detune !== undefined) {
    osc.detune.setValueAtTime(opts.detune, opts.startTime);
  }

  gain.gain.setValueAtTime(0.0001, opts.startTime);
  gain.gain.linearRampToValueAtTime(
    Math.max(0.0002, opts.peakGain),
    opts.startTime + attack,
  );
  gain.gain.exponentialRampToValueAtTime(
    0.0001,
    opts.startTime + opts.duration,
  );

  osc.connect(gain);
  gain.connect(destination);

  osc.start(opts.startTime);
  osc.stop(opts.startTime + opts.duration + 0.02);
}

function playOrb(ctx: AudioContext, master: GainNode, now: number): void {
  // Crisp metallic clink: bright harmonic ping + high-frequency metallic overtone
  scheduleTone(ctx, master, {
    type: "triangle",
    freqStart: 1320,
    freqEnd: 1180,
    startTime: now,
    duration: 0.14,
    peakGain: 0.7,
    attack: 0.003,
  });
  scheduleTone(ctx, master, {
    type: "sine",
    freqStart: 2640,
    freqEnd: 2480,
    startTime: now,
    duration: 0.11,
    peakGain: 0.45,
    attack: 0.002,
  });
  scheduleTone(ctx, master, {
    type: "sine",
    freqStart: 3920,
    freqEnd: 3560,
    startTime: now + 0.01,
    duration: 0.08,
    peakGain: 0.25,
    attack: 0.002,
  });
}

function playExalt(ctx: AudioContext, master: GainNode, now: number): void {
  // Resonant golden chord: D4 - A4 - D5 - F#5 warm shimmer
  const notes = [293.66, 440, 587.33, 739.99];
  notes.forEach((freq, idx) => {
    const start = now + idx * 0.032;
    scheduleTone(ctx, master, {
      type: idx % 2 === 0 ? "triangle" : "sine",
      freqStart: freq,
      startTime: start,
      duration: 0.58 - idx * 0.05,
      peakGain: 0.42 - idx * 0.04,
      attack: 0.012,
    });
    scheduleTone(ctx, master, {
      type: "sine",
      freqStart: freq * 2,
      startTime: start + 0.008,
      duration: 0.34,
      peakGain: 0.16,
      attack: 0.01,
      detune: 4,
    });
  });
}

function playSuccess(ctx: AudioContext, master: GainNode, now: number): void {
  // Triumphant golden triad arpeggio with crystalline bloom
  const notes = [392.0, 493.88, 587.33, 783.99];
  notes.forEach((freq, idx) => {
    const start = now + idx * 0.045;
    scheduleTone(ctx, master, {
      type: "triangle",
      freqStart: freq,
      startTime: start,
      duration: 0.48,
      peakGain: 0.4,
      attack: 0.01,
    });
    scheduleTone(ctx, master, {
      type: "sine",
      freqStart: freq * 2,
      startTime: start,
      duration: 0.3,
      peakGain: 0.18,
      attack: 0.008,
      detune: 6,
    });
  });
}

function playChaos(ctx: AudioContext, master: GainNode, now: number): void {
  // Eerie warped shimmer: detuned bandpass-filtered sweep
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.Q.setValueAtTime(4.5, now);
  filter.frequency.setValueAtTime(980, now);
  filter.frequency.exponentialRampToValueAtTime(260, now + 0.38);
  filter.connect(master);

  scheduleTone(ctx, filter, {
    type: "sawtooth",
    freqStart: 415,
    freqEnd: 233,
    startTime: now,
    duration: 0.38,
    peakGain: 0.55,
    attack: 0.015,
    detune: -18,
  });
  scheduleTone(ctx, filter, {
    type: "triangle",
    freqStart: 622,
    freqEnd: 311,
    startTime: now + 0.02,
    duration: 0.36,
    peakGain: 0.45,
    attack: 0.02,
    detune: 22,
  });
  scheduleTone(ctx, master, {
    type: "sine",
    freqStart: 165,
    freqEnd: 110,
    startTime: now,
    duration: 0.3,
    peakGain: 0.35,
    attack: 0.01,
  });
}

function playVaal(ctx: AudioContext, master: GainNode, now: number): void {
  // Dark corrupted pulse + dissonant tritone metallic warp
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(1600, now);
  filter.frequency.exponentialRampToValueAtTime(190, now + 0.55);
  filter.connect(master);

  scheduleTone(ctx, master, {
    type: "sine",
    freqStart: 110,
    freqEnd: 52,
    startTime: now,
    duration: 0.52,
    peakGain: 0.72,
    attack: 0.01,
  });
  scheduleTone(ctx, filter, {
    type: "sawtooth",
    freqStart: 220,
    freqEnd: 155.56,
    startTime: now + 0.015,
    duration: 0.48,
    peakGain: 0.48,
    attack: 0.012,
    detune: -14,
  });
  scheduleTone(ctx, filter, {
    type: "sawtooth",
    freqStart: 311.13,
    freqEnd: 207.65,
    startTime: now + 0.03,
    duration: 0.44,
    peakGain: 0.38,
    attack: 0.012,
    detune: 19,
  });
}

function playAnoint(ctx: AudioContext, master: GainNode, now: number): void {
  // Crystalline harmonic chimes
  const chimes = [1046.5, 1318.5, 1567.98, 2093.0];
  chimes.forEach((freq, idx) => {
    const start = now + idx * 0.055;
    scheduleTone(ctx, master, {
      type: "sine",
      freqStart: freq,
      startTime: start,
      duration: 0.45,
      peakGain: 0.34,
      attack: 0.005,
    });
    scheduleTone(ctx, master, {
      type: "triangle",
      freqStart: freq * 1.5,
      startTime: start + 0.01,
      duration: 0.25,
      peakGain: 0.14,
      attack: 0.004,
    });
  });
}

function playReforge(ctx: AudioContext, master: GainNode, now: number): void {
  // Heavy anvil strike: metallic transient burst + ringing harmonics
  const noiseSource = ctx.createBufferSource();
  noiseSource.buffer = createNoiseBuffer(ctx, 0.12);

  const bandpass = ctx.createBiquadFilter();
  bandpass.type = "bandpass";
  bandpass.frequency.setValueAtTime(1900, now);
  bandpass.Q.setValueAtTime(2.4, now);

  const noiseGain = ctx.createGain();
  noiseGain.gain.setValueAtTime(0.0001, now);
  noiseGain.gain.linearRampToValueAtTime(0.55, now + 0.003);
  noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.1);

  noiseSource.connect(bandpass);
  bandpass.connect(noiseGain);
  noiseGain.connect(master);
  noiseSource.start(now);
  noiseSource.stop(now + 0.12);

  // Ringing anvil overtones
  scheduleTone(ctx, master, {
    type: "triangle",
    freqStart: 520,
    freqEnd: 495,
    startTime: now,
    duration: 0.42,
    peakGain: 0.65,
    attack: 0.002,
  });
  scheduleTone(ctx, master, {
    type: "sine",
    freqStart: 1380,
    freqEnd: 1340,
    startTime: now,
    duration: 0.36,
    peakGain: 0.42,
    attack: 0.002,
  });
  scheduleTone(ctx, master, {
    type: "sine",
    freqStart: 2790,
    freqEnd: 2710,
    startTime: now,
    duration: 0.24,
    peakGain: 0.22,
    attack: 0.002,
  });
}

function playError(ctx: AudioContext, master: GainNode, now: number): void {
  // Soft low thud
  scheduleTone(ctx, master, {
    type: "sine",
    freqStart: 155,
    freqEnd: 78,
    startTime: now,
    duration: 0.18,
    peakGain: 0.72,
    attack: 0.005,
  });
  scheduleTone(ctx, master, {
    type: "triangle",
    freqStart: 112,
    freqEnd: 62,
    startTime: now + 0.01,
    duration: 0.15,
    peakGain: 0.32,
    attack: 0.005,
  });
}

function playClick(ctx: AudioContext, master: GainNode, now: number): void {
  // Subtle crisp tactile UI click
  scheduleTone(ctx, master, {
    type: "triangle",
    freqStart: 920,
    freqEnd: 420,
    startTime: now,
    duration: 0.035,
    peakGain: 0.42,
    attack: 0.002,
  });
}

export function playCraftSound(kind: CraftSoundKind): void {
  if (isSoundMuted()) return;

  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const master = ctx.createGain();
    master.gain.setValueAtTime(MASTER_VOLUME, now);
    master.connect(ctx.destination);

    switch (kind) {
      case "orb":
        playOrb(ctx, master, now);
        break;
      case "exalt":
        playExalt(ctx, master, now);
        break;
      case "chaos":
        playChaos(ctx, master, now);
        break;
      case "vaal":
        playVaal(ctx, master, now);
        break;
      case "success":
        playSuccess(ctx, master, now);
        break;
      case "error":
        playError(ctx, master, now);
        break;
      case "anoint":
        playAnoint(ctx, master, now);
        break;
      case "reforge":
        playReforge(ctx, master, now);
        break;
      case "click":
        playClick(ctx, master, now);
        break;
    }
  } catch {
    // Never throw if Web Audio playback fails.
  }
}
