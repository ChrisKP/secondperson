import type { OutcomeTier, ShellPreset } from './types';

export type SfxEvent = 'select' | 'dice' | 'turn' | 'critical';

export interface AudioPrefs {
  muted: boolean;
  ambientVolume: number; // 0.0 – 1.0
  sfxVolume: number; // 0.0 – 1.0
}

export interface SfxOptions {
  outcomeTier?: OutcomeTier;
}

const PREFS_STORAGE_KEY = 'secondperson_audio_prefs';

const DEFAULT_PREFS: AudioPrefs = {
  muted: false,
  ambientVolume: 0.25,
  sfxVolume: 0.45,
};

function clamp01(val: unknown, fallback: number): number {
  return typeof val === 'number' && Number.isFinite(val)
    ? Math.max(0, Math.min(1, val))
    : fallback;
}

function loadPrefs(): AudioPrefs {
  if (typeof window === 'undefined') return { ...DEFAULT_PREFS };
  try {
    const raw = window.localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PREFS };
    const parsed = JSON.parse(raw) as Partial<AudioPrefs>;
    return {
      muted: typeof parsed.muted === 'boolean' ? parsed.muted : DEFAULT_PREFS.muted,
      ambientVolume: clamp01(parsed.ambientVolume, DEFAULT_PREFS.ambientVolume),
      sfxVolume: clamp01(parsed.sfxVolume, DEFAULT_PREFS.sfxVolume),
    };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

function savePrefs(next: AudioPrefs): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

interface ActiveBed {
  shell: ShellPreset;
  gain: GainNode;
  sources: AudioScheduledSourceNode[];
  nodes: AudioNode[];
  updateIntensity: (intensity: number, now: number) => void;
  cleanupTimer: number | null;
}

interface NoiseBuffers {
  white: AudioBuffer;
  pink: AudioBuffer;
  brown: AudioBuffer;
}

let prefs: AudioPrefs = loadPrefs();
const prefsListeners = new Set<(next: AudioPrefs) => void>();

let audioCtx: AudioContext | null = null;
let masterGain: GainNode | null = null;
let ambientGain: GainNode | null = null;
let sfxGain: GainNode | null = null;
let noiseBuffers: NoiseBuffers | null = null;

let activeBed: ActiveBed | null = null;
let desiredAmbient: { shell: ShellPreset; intensity: number } | null = null;
let currentIntensity = 0;

let listenersInstalled = false;
let audioUnavailable = false;
let isTabHidden =
  typeof document !== 'undefined' ? Boolean(document.hidden) : false;

function getAudioContextCtor(): typeof AudioContext | null {
  if (typeof window === 'undefined') return null;
  const win = window as Window & { webkitAudioContext?: typeof AudioContext };
  return window.AudioContext ?? win.webkitAudioContext ?? null;
}

function notifyPrefs(): void {
  const snapshot = { ...prefs };
  for (const cb of prefsListeners) {
    cb(snapshot);
  }
}

function applyBusGains(fadeSeconds = 0.08): void {
  if (!audioCtx || !masterGain || !ambientGain || !sfxGain) return;
  const now = audioCtx.currentTime;
  const targetMaster = prefs.muted || isTabHidden ? 0 : 1;
  try {
    masterGain.gain.cancelScheduledValues(now);
    masterGain.gain.setTargetAtTime(targetMaster, now, Math.max(0.02, fadeSeconds));

    ambientGain.gain.cancelScheduledValues(now);
    ambientGain.gain.setTargetAtTime(prefs.ambientVolume, now, Math.max(0.02, fadeSeconds));

    sfxGain.gain.cancelScheduledValues(now);
    sfxGain.gain.setTargetAtTime(prefs.sfxVolume, now, 0.015);
  } catch {
    // Ignore Web Audio state transition errors
  }
}

function buildNoiseBuffers(ctx: AudioContext): NoiseBuffers {
  const sampleRate = ctx.sampleRate;
  const length = sampleRate * 3; // 3-second seamless-feeling noise buffers

  const white = ctx.createBuffer(1, length, sampleRate);
  const wData = white.getChannelData(0);
  for (let i = 0; i < length; i++) {
    wData[i] = Math.random() * 2 - 1;
  }

  // Paul Kellet pink-noise approximation
  const pink = ctx.createBuffer(1, length, sampleRate);
  const pData = pink.getChannelData(0);
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
  for (let i = 0; i < length; i++) {
    const whiteSample = wData[i];
    b0 = 0.99886 * b0 + whiteSample * 0.0555179;
    b1 = 0.99332 * b1 + whiteSample * 0.0750759;
    b2 = 0.96900 * b2 + whiteSample * 0.1538520;
    b3 = 0.86650 * b3 + whiteSample * 0.3104856;
    b4 = 0.55000 * b4 + whiteSample * 0.5329522;
    b5 = -0.7616 * b5 - whiteSample * 0.0168980;
    pData[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + whiteSample * 0.5362) * 0.09;
    b6 = whiteSample * 0.115926;
  }

  // Smooth brown noise
  const brown = ctx.createBuffer(1, length, sampleRate);
  const brData = brown.getChannelData(0);
  let lastOut = 0;
  for (let i = 0; i < length; i++) {
    const whiteSample = wData[i];
    brData[i] = (lastOut + 0.02 * whiteSample) / 1.02;
    lastOut = brData[i];
    brData[i] *= 3.2;
  }

  return { white, pink, brown };
}

function ensureContext(): AudioContext | null {
  if (audioUnavailable) return null;
  if (audioCtx) return audioCtx;
  const Ctor = getAudioContextCtor();
  if (!Ctor) {
    audioUnavailable = true;
    return null;
  }
  try {
    const ctx = new Ctor();
    masterGain = ctx.createGain();
    ambientGain = ctx.createGain();
    sfxGain = ctx.createGain();

    masterGain.gain.value = prefs.muted || isTabHidden ? 0 : 1;
    ambientGain.gain.value = prefs.ambientVolume;
    sfxGain.gain.value = prefs.sfxVolume;

    ambientGain.connect(masterGain);
    sfxGain.connect(masterGain);
    masterGain.connect(ctx.destination);

    noiseBuffers = buildNoiseBuffers(ctx);
    audioCtx = ctx;
    return ctx;
  } catch {
    audioUnavailable = true;
    return null;
  }
}

function disposeBed(bed: ActiveBed, fadeSeconds = 0.42): void {
  if (bed.cleanupTimer !== null) {
    window.clearTimeout(bed.cleanupTimer);
    bed.cleanupTimer = null;
  }
  const ctx = audioCtx;
  if (ctx) {
    const now = ctx.currentTime;
    try {
      bed.gain.gain.cancelScheduledValues(now);
      bed.gain.gain.setValueAtTime(bed.gain.gain.value, now);
      bed.gain.gain.linearRampToValueAtTime(0, now + fadeSeconds);
    } catch {
      // Ignore
    }
  }
  bed.cleanupTimer = window.setTimeout(() => {
    for (const src of bed.sources) {
      try {
        src.stop();
      } catch {
        // Already stopped
      }
      try {
        src.disconnect();
      } catch {
        // Ignore
      }
    }
    for (const node of bed.nodes) {
      try {
        node.disconnect();
      } catch {
        // Ignore
      }
    }
    try {
      bed.gain.disconnect();
    } catch {
      // Ignore
    }
  }, Math.round(fadeSeconds * 1000) + 60);
}

function createLoopingNoise(
  ctx: AudioContext,
  buffer: AudioBuffer
): AudioBufferSourceNode {
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.loop = true;
  src.start();
  return src;
}

function createBed(
  ctx: AudioContext,
  shell: ShellPreset,
  initialIntensity: number
): ActiveBed | null {
  if (!ambientGain || !noiseBuffers) return null;
  const bedGain = ctx.createGain();
  bedGain.gain.setValueAtTime(0, ctx.currentTime);
  bedGain.connect(ambientGain);

  const sources: AudioScheduledSourceNode[] = [];
  const nodes: AudioNode[] = [];
  let updateIntensity: (intensity: number, now: number) => void = () => {};

  if (shell === 'terminal') {
    // Spacecraft air-scrubber/HVAC + faint 60Hz hull hum
    const noise = createLoopingNoise(ctx, noiseBuffers.pink);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 260;
    bp.Q.value = 0.85;
    const hvacGain = ctx.createGain();
    hvacGain.gain.value = 0.52;

    noise.connect(bp);
    bp.connect(hvacGain);
    hvacGain.connect(bedGain);

    const hum = ctx.createOscillator();
    hum.type = 'sine';
    hum.frequency.value = 60;
    const humLp = ctx.createBiquadFilter();
    humLp.type = 'lowpass';
    humLp.frequency.value = 120;
    const humGain = ctx.createGain();
    humGain.gain.value = 0.08;
    hum.connect(humLp);
    humLp.connect(humGain);
    humGain.connect(bedGain);
    hum.start();

    sources.push(noise, hum);
    nodes.push(bp, hvacGain, humLp, humGain);

    updateIntensity = (intensity, now) => {
      const clamped = Math.max(0, Math.min(2, intensity));
      bp.frequency.setTargetAtTime(250 + clamped * 45, now, 0.45);
      hvacGain.gain.setTargetAtTime(0.5 + clamped * 0.12, now, 0.45);
      humGain.gain.setTargetAtTime(0.08 + clamped * 0.04, now, 0.45);
    };
  } else if (shell === 'casefile') {
    // Soft late-night rain against office glass
    const noise = createLoopingNoise(ctx, noiseBuffers.brown);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 680;
    lp.Q.value = 0.6;

    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 0.11;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 140;
    lfo.connect(lfoGain);
    lfoGain.connect(lp.frequency);
    lfo.start();

    const rainGain = ctx.createGain();
    rainGain.gain.value = 0.55;

    noise.connect(lp);
    lp.connect(rainGain);
    rainGain.connect(bedGain);

    const glassNoise = createLoopingNoise(ctx, noiseBuffers.pink);
    const glassBp = ctx.createBiquadFilter();
    glassBp.type = 'bandpass';
    glassBp.frequency.value = 1150;
    glassBp.Q.value = 0.7;
    const glassGain = ctx.createGain();
    glassGain.gain.value = 0.09;
    glassNoise.connect(glassBp);
    glassBp.connect(glassGain);
    glassGain.connect(bedGain);

    sources.push(noise, lfo, glassNoise);
    nodes.push(lp, lfoGain, rainGain, glassBp, glassGain);

    updateIntensity = (intensity, now) => {
      const clamped = Math.max(0, Math.min(2, intensity));
      lp.frequency.setTargetAtTime(660 + clamped * 120, now, 0.5);
      rainGain.gain.setTargetAtTime(0.54 + clamped * 0.1, now, 0.5);
      glassGain.gain.setTargetAtTime(0.08 + clamped * 0.04, now, 0.5);
    };
  } else if (shell === 'manuscript') {
    // Sparse coastal marsh wind + two softly detuned low sine oscillators
    const wind = createLoopingNoise(ctx, noiseBuffers.pink);
    const windBp = ctx.createBiquadFilter();
    windBp.type = 'bandpass';
    windBp.frequency.value = 390;
    windBp.Q.value = 1.4;
    const windLfo = ctx.createOscillator();
    windLfo.type = 'sine';
    windLfo.frequency.value = 0.08;
    const windLfoGain = ctx.createGain();
    windLfoGain.gain.value = 130;
    windLfo.connect(windLfoGain);
    windLfoGain.connect(windBp.frequency);
    windLfo.start();

    const windGain = ctx.createGain();
    windGain.gain.value = 0.28;
    wind.connect(windBp);
    windBp.connect(windGain);
    windGain.connect(bedGain);

    const oscA = ctx.createOscillator();
    const oscB = ctx.createOscillator();
    oscA.type = 'sine';
    oscB.type = 'sine';
    oscA.frequency.value = 73.42; // D2
    oscB.frequency.value = 73.95; // gentle beating

    const droneGain = ctx.createGain();
    droneGain.gain.value = 0.11;

    const tremolo = ctx.createOscillator();
    tremolo.type = 'sine';
    tremolo.frequency.value = 0.18;
    const tremoloDepth = ctx.createGain();
    tremoloDepth.gain.value = 0.0;
    tremolo.connect(tremoloDepth);
    tremoloDepth.connect(droneGain.gain);
    tremolo.start();

    oscA.connect(droneGain);
    oscB.connect(droneGain);
    droneGain.connect(bedGain);
    oscA.start();
    oscB.start();

    sources.push(wind, windLfo, oscA, oscB, tremolo);
    nodes.push(windBp, windLfoGain, windGain, droneGain, tremoloDepth);

    updateIntensity = (intensity, now) => {
      const clamped = Math.max(0, Math.min(2, intensity));
      // Widen detune and introduce faint tremolo as Lucidity falls
      const detuneSpread = clamped === 0 ? 0.55 : clamped === 1 ? 1.4 : 2.8;
      oscB.frequency.setTargetAtTime(73.42 + detuneSpread, now, 0.8);
      droneGain.gain.setTargetAtTime(0.11 + clamped * 0.04, now, 0.7);
      tremoloDepth.gain.setTargetAtTime(
        clamped === 0 ? 0 : clamped === 1 ? 0.018 : 0.038,
        now,
        0.7
      );
      tremolo.frequency.setTargetAtTime(0.18 + clamped * 0.14, now, 0.7);
      windGain.gain.setTargetAtTime(0.26 + clamped * 0.08, now, 0.6);
    };
  } else {
    // tactical: deep muffled reactor/ventilation rumble + passive hydrophone ocean wash
    // Intentionally NO active sonar pings during ambient playback.
    const rumble = createLoopingNoise(ctx, noiseBuffers.brown);
    const rumbleLp = ctx.createBiquadFilter();
    rumbleLp.type = 'lowpass';
    rumbleLp.frequency.value = 128;
    rumbleLp.Q.value = 0.7;
    const rumbleGain = ctx.createGain();
    rumbleGain.gain.value = 0.68;

    rumble.connect(rumbleLp);
    rumbleLp.connect(rumbleGain);
    rumbleGain.connect(bedGain);

    const wash = createLoopingNoise(ctx, noiseBuffers.pink);
    const washBp = ctx.createBiquadFilter();
    washBp.type = 'bandpass';
    washBp.frequency.value = 210;
    washBp.Q.value = 0.9;
    const washGain = ctx.createGain();
    washGain.gain.value = 0.1;

    wash.connect(washBp);
    washBp.connect(washGain);
    washGain.connect(bedGain);

    sources.push(rumble, wash);
    nodes.push(rumbleLp, rumbleGain, washBp, washGain);

    updateIntensity = (intensity, now) => {
      const clamped = Math.max(0, Math.min(2, intensity));
      rumbleLp.frequency.setTargetAtTime(125 + clamped * 20, now, 0.6);
      rumbleGain.gain.setTargetAtTime(0.66 + clamped * 0.1, now, 0.6);
      washGain.gain.setTargetAtTime(0.09 + clamped * 0.04, now, 0.6);
    };
  }

  updateIntensity(initialIntensity, ctx.currentTime);
  bedGain.gain.linearRampToValueAtTime(1, ctx.currentTime + 0.45);

  return {
    shell,
    gain: bedGain,
    sources,
    nodes,
    updateIntensity,
    cleanupTimer: null,
  };
}

function handleUserGesture(): void {
  const ctx = ensureContext();
  if (!ctx) return;
  if (ctx.state === 'suspended' && !isTabHidden) {
    ctx.resume().catch(() => {});
  }
  applyBusGains(0.15);
  if (desiredAmbient && (!activeBed || activeBed.shell !== desiredAmbient.shell)) {
    if (activeBed) {
      disposeBed(activeBed, 0.35);
      activeBed = null;
    }
    activeBed = createBed(ctx, desiredAmbient.shell, desiredAmbient.intensity);
  }
}

function handleVisibilityChange(): void {
  isTabHidden = typeof document !== 'undefined' ? Boolean(document.hidden) : false;
  const ctx = audioCtx;
  if (!ctx || !masterGain) return;

  if (isTabHidden) {
    const now = ctx.currentTime;
    try {
      masterGain.gain.cancelScheduledValues(now);
      masterGain.gain.setTargetAtTime(0, now, 0.08);
    } catch {
      // Ignore
    }
    window.setTimeout(() => {
      if (isTabHidden && audioCtx && audioCtx.state === 'running') {
        audioCtx.suspend().catch(() => {});
      }
    }, 320);
  } else {
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    applyBusGains(0.18);
  }
}

function installGlobalListeners(): void {
  if (listenersInstalled || typeof window === 'undefined') return;
  listenersInstalled = true;
  window.addEventListener('pointerdown', handleUserGesture, { passive: true });
  window.addEventListener('keydown', handleUserGesture, { passive: true });
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', handleVisibilityChange);
  }
}

installGlobalListeners();

/* ============================
   Public Preferences API
   ============================ */
export function getAudioPrefs(): AudioPrefs {
  return { ...prefs };
}

export function setAudioPrefs(patch: Partial<AudioPrefs>): AudioPrefs {
  prefs = {
    muted: typeof patch.muted === 'boolean' ? patch.muted : prefs.muted,
    ambientVolume:
      patch.ambientVolume !== undefined
        ? clamp01(patch.ambientVolume, prefs.ambientVolume)
        : prefs.ambientVolume,
    sfxVolume:
      patch.sfxVolume !== undefined
        ? clamp01(patch.sfxVolume, prefs.sfxVolume)
        : prefs.sfxVolume,
  };
  savePrefs(prefs);
  applyBusGains(0.08);
  notifyPrefs();
  return { ...prefs };
}

export function toggleMute(): AudioPrefs {
  return setAudioPrefs({ muted: !prefs.muted });
}

export function subscribeAudioPrefs(
  listener: (next: AudioPrefs) => void
): () => void {
  prefsListeners.add(listener);
  return () => {
    prefsListeners.delete(listener);
  };
}

/* ============================
   Ambient Control API
   ============================ */
export function startAmbient(shell: ShellPreset, intensity = 0): void {
  installGlobalListeners();
  currentIntensity = Math.max(0, Math.min(2, intensity));
  desiredAmbient = { shell, intensity: currentIntensity };

  const ctx = audioCtx;
  if (!ctx) return; // Will start automatically on first pointer/key gesture

  if (ctx.state === 'suspended' && !isTabHidden) {
    ctx.resume().catch(() => {});
  }

  if (activeBed && activeBed.shell === shell) {
    activeBed.updateIntensity(currentIntensity, ctx.currentTime);
    return;
  }

  if (activeBed) {
    disposeBed(activeBed, 0.42);
    activeBed = null;
  }

  activeBed = createBed(ctx, shell, currentIntensity);
}

export function stopAmbient(): void {
  desiredAmbient = null;
  if (activeBed) {
    disposeBed(activeBed, 0.4);
    activeBed = null;
  }
}

export function updateAmbientIntensity(intensity: number): void {
  const clamped = Math.max(0, Math.min(2, intensity));
  currentIntensity = clamped;
  if (desiredAmbient) {
    desiredAmbient.intensity = clamped;
  }
  if (activeBed && audioCtx) {
    activeBed.updateIntensity(clamped, audioCtx.currentTime);
  }
}

/* ============================
   Tactile SFX Helpers
   ============================ */
function playTone(
  ctx: AudioContext,
  dest: AudioNode,
  opts: {
    type?: OscillatorType;
    freq: number;
    endFreq?: number;
    start: number;
    duration: number;
    gain: number;
    attack?: number;
    filterFreq?: number;
  }
): void {
  const osc = ctx.createOscillator();
  osc.type = opts.type ?? 'sine';
  osc.frequency.setValueAtTime(opts.freq, opts.start);
  if (opts.endFreq !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(20, opts.endFreq),
      opts.start + opts.duration
    );
  }

  const g = ctx.createGain();
  const attack = opts.attack ?? 0.012;
  g.gain.setValueAtTime(0.0001, opts.start);
  g.gain.linearRampToValueAtTime(opts.gain, opts.start + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, opts.start + opts.duration);

  if (opts.filterFreq) {
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(opts.filterFreq, opts.start);
    osc.connect(lp);
    lp.connect(g);
  } else {
    osc.connect(g);
  }
  g.connect(dest);

  osc.start(opts.start);
  osc.stop(opts.start + opts.duration + 0.02);
}

function playNoiseBurst(
  ctx: AudioContext,
  dest: AudioNode,
  buffer: AudioBuffer,
  opts: {
    start: number;
    duration: number;
    gain: number;
    filterType: BiquadFilterType;
    freq: number;
    q?: number;
    attack?: number;
  }
): void {
  const src = ctx.createBufferSource();
  src.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = opts.filterType;
  filter.frequency.setValueAtTime(opts.freq, opts.start);
  if (opts.q !== undefined) filter.Q.setValueAtTime(opts.q, opts.start);

  const g = ctx.createGain();
  const attack = opts.attack ?? 0.008;
  g.gain.setValueAtTime(0.0001, opts.start);
  g.gain.linearRampToValueAtTime(opts.gain, opts.start + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, opts.start + opts.duration);

  src.connect(filter);
  filter.connect(g);
  g.connect(dest);

  const offset = Math.random() * Math.max(0.1, buffer.duration - opts.duration - 0.1);
  src.start(opts.start, offset, opts.duration + 0.02);
}

export function playSfx(
  shell: ShellPreset,
  event: SfxEvent,
  options?: SfxOptions
): void {
  if (prefs.muted || prefs.sfxVolume <= 0 || isTabHidden) return;
  const ctx = ensureContext();
  if (!ctx || !sfxGain || !noiseBuffers) return;
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }

  const now = ctx.currentTime;
  const tier = options?.outcomeTier;
  const isBad = tier === 'Failure' || tier === 'Critical Failure';
  const isCritFail = tier === 'Critical Failure';
  const isGood = tier === 'Success' || tier === 'Critical Success';

  if (shell === 'terminal') {
    if (event === 'select') {
      // Crisp mechanical relay click
      playNoiseBurst(ctx, sfxGain, noiseBuffers.white, {
        start: now,
        duration: 0.032,
        gain: 0.22,
        filterType: 'bandpass',
        freq: 2100,
        q: 1.8,
        attack: 0.004,
      });
      playTone(ctx, sfxGain, {
        type: 'triangle',
        freq: 520,
        endFreq: 240,
        start: now,
        duration: 0.045,
        gain: 0.12,
        attack: 0.005,
        filterFreq: 1600,
      });
    } else if (event === 'dice') {
      const f1 = isBad ? 320 : isGood ? 680 : 520;
      const f2 = isBad ? 220 : isGood ? 920 : 620;
      playTone(ctx, sfxGain, {
        type: 'sine',
        freq: f1,
        start: now,
        duration: 0.07,
        gain: 0.13,
      });
      playTone(ctx, sfxGain, {
        type: 'sine',
        freq: f2,
        start: now + 0.075,
        duration: 0.11,
        gain: 0.12,
      });
    } else if (event === 'turn') {
      playTone(ctx, sfxGain, {
        type: 'sine',
        freq: 580,
        start: now,
        duration: 0.065,
        gain: 0.1,
      });
      playTone(ctx, sfxGain, {
        type: 'sine',
        freq: 840,
        start: now + 0.07,
        duration: 0.12,
        gain: 0.09,
      });
    } else {
      // Subtle critical double-beep
      playTone(ctx, sfxGain, {
        type: 'triangle',
        freq: 460,
        start: now,
        duration: 0.09,
        gain: 0.13,
        filterFreq: 1200,
      });
      playTone(ctx, sfxGain, {
        type: 'triangle',
        freq: 420,
        start: now + 0.15,
        duration: 0.11,
        gain: 0.13,
        filterFreq: 1200,
      });
    }
    return;
  }

  if (shell === 'casefile') {
    if (event === 'select') {
      // Dry mechanical typewriter clack
      playNoiseBurst(ctx, sfxGain, noiseBuffers.white, {
        start: now,
        duration: 0.04,
        gain: 0.24,
        filterType: 'bandpass',
        freq: 1450,
        q: 1.5,
        attack: 0.004,
      });
      playTone(ctx, sfxGain, {
        type: 'triangle',
        freq: 290,
        endFreq: 130,
        start: now,
        duration: 0.045,
        gain: 0.16,
        attack: 0.004,
        filterFreq: 800,
      });
    } else if (event === 'dice') {
      if (isBad) {
        playTone(ctx, sfxGain, {
          type: 'sine',
          freq: 115,
          endFreq: 68,
          start: now,
          duration: 0.2,
          gain: 0.24,
          attack: 0.01,
        });
      } else {
        playTone(ctx, sfxGain, {
          type: 'sine',
          freq: isGood ? 1240 : 940,
          start: now,
          duration: 0.16,
          gain: 0.08,
          attack: 0.008,
        });
      }
    } else if (event === 'turn') {
      // Muted carriage-bell + soft paper brush
      playNoiseBurst(ctx, sfxGain, noiseBuffers.pink, {
        start: now,
        duration: 0.14,
        gain: 0.12,
        filterType: 'bandpass',
        freq: 2200,
        q: 0.9,
        attack: 0.015,
      });
      playTone(ctx, sfxGain, {
        type: 'sine',
        freq: 1380,
        start: now + 0.02,
        duration: 0.26,
        gain: 0.07,
        attack: 0.006,
      });
    } else {
      // Low muffled thud
      playTone(ctx, sfxGain, {
        type: 'sine',
        freq: 105,
        endFreq: 56,
        start: now,
        duration: 0.28,
        gain: 0.26,
        attack: 0.01,
      });
    }
    return;
  }

  if (shell === 'manuscript') {
    if (event === 'select') {
      // Dry quill/paper scratch
      playNoiseBurst(ctx, sfxGain, noiseBuffers.pink, {
        start: now,
        duration: 0.09,
        gain: 0.18,
        filterType: 'highpass',
        freq: 2400,
        q: 0.8,
        attack: 0.012,
      });
    } else if (event === 'dice') {
      if (isBad) {
        playTone(ctx, sfxGain, {
          type: 'sine',
          freq: 112,
          endFreq: 86,
          start: now,
          duration: 0.36,
          gain: 0.19,
          attack: 0.02,
        });
      } else {
        playTone(ctx, sfxGain, {
          type: 'sine',
          freq: isGood ? 523.25 : 440,
          start: now,
          duration: 0.38,
          gain: 0.075,
          attack: 0.02,
        });
      }
    } else if (event === 'turn') {
      // Faint hollow harmonic chime
      playTone(ctx, sfxGain, {
        type: 'sine',
        freq: 392,
        start: now,
        duration: 0.48,
        gain: 0.07,
        attack: 0.025,
      });
      playTone(ctx, sfxGain, {
        type: 'sine',
        freq: 587.33,
        start: now + 0.04,
        duration: 0.44,
        gain: 0.04,
        attack: 0.03,
      });
    } else {
      // Muted low resonance
      playTone(ctx, sfxGain, {
        type: 'sine',
        freq: 98,
        endFreq: 74,
        start: now,
        duration: 0.55,
        gain: 0.22,
        attack: 0.028,
      });
    }
    return;
  }

  // tactical: submarine toggle detent + restrained watch-log tone + muted warning pulse
  if (event === 'select') {
    playNoiseBurst(ctx, sfxGain, noiseBuffers.white, {
      start: now,
      duration: 0.028,
      gain: 0.22,
      filterType: 'bandpass',
      freq: 1650,
      q: 2.0,
      attack: 0.003,
    });
    playTone(ctx, sfxGain, {
      type: 'triangle',
      freq: 260,
      endFreq: 115,
      start: now,
      duration: 0.05,
      gain: 0.16,
      attack: 0.004,
      filterFreq: 700,
    });
  } else if (event === 'dice') {
    if (isCritFail) {
      playTone(ctx, sfxGain, {
        type: 'triangle',
        freq: 220,
        endFreq: 185,
        start: now,
        duration: 0.22,
        gain: 0.14,
        attack: 0.015,
        filterFreq: 650,
      });
    } else if (isBad) {
      playTone(ctx, sfxGain, {
        type: 'sine',
        freq: 240,
        endFreq: 190,
        start: now,
        duration: 0.16,
        gain: 0.11,
        attack: 0.012,
      });
    } else {
      playTone(ctx, sfxGain, {
        type: 'sine',
        freq: isGood ? 440 : 370,
        start: now,
        duration: 0.09,
        gain: 0.08,
        attack: 0.01,
      });
    }
  } else if (event === 'turn') {
    // Restrained low-volume watch-log tone
    playTone(ctx, sfxGain, {
      type: 'sine',
      freq: 330,
      start: now,
      duration: 0.14,
      gain: 0.07,
      attack: 0.018,
      filterFreq: 800,
    });
  } else {
    // Brief, low-key muted warning pulse (BATTLE STATIONS TORPEDO / game over)
    playTone(ctx, sfxGain, {
      type: 'triangle',
      freq: 245,
      start: now,
      duration: 0.18,
      gain: 0.13,
      attack: 0.02,
      filterFreq: 600,
    });
    playTone(ctx, sfxGain, {
      type: 'triangle',
      freq: 215,
      start: now + 0.24,
      duration: 0.22,
      gain: 0.13,
      attack: 0.02,
      filterFreq: 600,
    });
  }
}
