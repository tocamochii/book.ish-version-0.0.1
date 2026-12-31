export type TypewriterKeyKind = 'alpha' | 'space' | 'enter' | 'backspace';

interface TypingRig {
  ctx: AudioContext;
  bus: GainNode;
  alphaBuffers: AudioBuffer[];
  spaceBuffers: AudioBuffer[];
  enterBuffer: AudioBuffer;
  backspaceBuffer: AudioBuffer;
  releaseBuffer: AudioBuffer;
}

let sharedRig: TypingRig | null = null;
let currentVolume = 0.72;
let muteWhenUnfocused = true;

export function setTypewriterVolume(volume: number): void {
  currentVolume = Math.max(0, Math.min(1, Number.isFinite(volume) ? volume : 0.72));
  if (sharedRig) {
    sharedRig.bus.gain.value = currentVolume;
  }
}

export function setTypewriterMuteOnBlur(mute: boolean): void {
  muteWhenUnfocused = Boolean(mute);
}

function isMutedByFocus(): boolean {
  if (!muteWhenUnfocused) return false;
  if (typeof document === 'undefined') return false;
  return document.visibilityState === 'hidden' || !document.hasFocus();
}

/**
 * Generates an impulse-driven acoustic sample that sounds like a real physical
 * mechanical keystroke (zero oscillator pitch sweeps / zero synth boops).
 *
 * Uses a sharp sub-millisecond transient click exciting static damped noise
 * bands mimicking ABS keycap shell + switch bottom-out housing + plate knock.
 */
function bakeKeystrokeSample(
  ctx: AudioContext,
  opts: {
    durationMs: number;
    clickGain: number;
    lowHz: number;
    lowGain: number;
    midHz: number;
    midGain: number;
    highHz: number;
    highGain: number;
    decayMs: number;
    doubleTapDelayMs?: number;
    doubleTapGain?: number;
  }
): AudioBuffer {
  const sr = ctx.sampleRate;
  const len = Math.floor((opts.durationMs / 1000) * sr);
  const buffer = ctx.createBuffer(1, len, sr);
  const out = buffer.getChannelData(0);

  // Simple 1-pole state-variable style bandpass filter bank (static frequencies = real acoustic knock)
  const makeBP = (freq: number, q: number) => {
    const f = 2 * Math.sin((Math.PI * Math.min(freq, sr * 0.4)) / sr);
    const damp = 1 / q;
    let lp = 0;
    let bp = 0;
    return (x: number) => {
      const hp = x - lp - damp * bp;
      bp += f * hp;
      lp += f * bp;
      return bp;
    };
  };

  const lowBP = makeBP(opts.lowHz, 2.2);
  const midBP = makeBP(opts.midHz, 1.9);
  const highBP = makeBP(opts.highHz, 1.5);

  const decaySamples = (opts.decayMs / 1000) * sr;
  const clickSamples = Math.max(8, Math.floor(0.0018 * sr));
  const tap2Offset = opts.doubleTapDelayMs ? Math.floor((opts.doubleTapDelayMs / 1000) * sr) : -1;

  for (let i = 0; i < len; i++) {
    const t = i / sr;

    // 1. Sharp dry stem-bottom contact noise impulse
    let exc = 0;
    if (i < clickSamples) {
      const env = 1 - i / clickSamples;
      exc += (Math.random() * 2 - 1) * env * 1.45;
    }

    // Optional subtle stabilizer wire / secondary housing tap for Space & Enter
    if (tap2Offset > 0 && i >= tap2Offset && i < tap2Offset + clickSamples) {
      const k = (i - tap2Offset) / clickSamples;
      exc += (Math.random() * 2 - 1) * (1 - k) * (opts.doubleTapGain ?? 0.65);
    }

    // Micro friction noise tail (first ~8ms) so the housing sounds wooden/plastic, not hollow ring
    if (t < 0.011) {
      const tailEnv = Math.exp(-t / 0.0032);
      exc += (Math.random() * 2 - 1) * tailEnv * 0.36;
    }

    // Fast acoustic decay envelope
    const bodyEnv = Math.exp(-i / decaySamples);

    const low = lowBP(exc) * opts.lowGain * bodyEnv;
    const mid = midBP(exc) * opts.midGain * bodyEnv;
    const high = highBP(exc) * opts.highGain * Math.exp(-i / (decaySamples * 0.55));
    const dryClick = i < clickSamples ? (Math.random() * 2 - 1) * Math.pow(1 - i / clickSamples, 1.8) * opts.clickGain : 0;

    // Soft tanh saturation to mimic a warm close-mic desk keyboard recording
    const mixed = (low + mid + high + dryClick) * 1.5;
    out[i] = Math.tanh(mixed);
  }

  return buffer;
}

/**
 * Generates a tiny dry plastic upstroke click when releasing a key.
 */
function bakeReleaseSample(ctx: AudioContext): AudioBuffer {
  return bakeKeystrokeSample(ctx, {
    durationMs: 22,
    clickGain: 0.16,
    lowHz: 520,
    lowGain: 0.12,
    midHz: 1450,
    midGain: 0.24,
    highHz: 3100,
    highGain: 0.18,
    decayMs: 4.5,
  });
}

function getTypingRig(): TypingRig | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;

  if (!sharedRig || sharedRig.ctx.state === 'closed') {
    const ctx = new AudioCtx();

    // Gentle room/desk tone shaping — clear, natural, never harsh or boomy
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 140;

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 5200;

    const bus = ctx.createGain();
    bus.gain.value = currentVolume;

    bus.connect(hp);
    hp.connect(lp);
    lp.connect(ctx.destination);

    // Pre-bake 6 slightly different alpha keystroke recordings so rapid typing sounds genuinely natural
    const alphaBuffers: AudioBuffer[] = [
      { lowHz: 360, midHz: 1080, highHz: 2650 },
      { lowHz: 395, midHz: 1210, highHz: 2880 },
      { lowHz: 340, midHz: 990, highHz: 2450 },
      { lowHz: 425, midHz: 1320, highHz: 3050 },
      { lowHz: 375, midHz: 1140, highHz: 2740 },
      { lowHz: 410, midHz: 1260, highHz: 2920 },
    ].map((t) =>
      bakeKeystrokeSample(ctx, {
        durationMs: 42,
        clickGain: 0.34,
        lowHz: t.lowHz,
        lowGain: 0.42,
        midHz: t.midHz,
        midGain: 0.56,
        highHz: t.highHz,
        highGain: 0.38,
        decayMs: 9.5,
      })
    );

    const spaceBuffers: AudioBuffer[] = [
      bakeKeystrokeSample(ctx, {
        durationMs: 58,
        clickGain: 0.28,
        lowHz: 255,
        lowGain: 0.58,
        midHz: 680,
        midGain: 0.48,
        highHz: 1850,
        highGain: 0.26,
        decayMs: 14.5,
        doubleTapDelayMs: 2.2,
        doubleTapGain: 0.52,
      }),
      bakeKeystrokeSample(ctx, {
        durationMs: 58,
        clickGain: 0.26,
        lowHz: 275,
        lowGain: 0.55,
        midHz: 730,
        midGain: 0.46,
        highHz: 1920,
        highGain: 0.24,
        decayMs: 14.0,
        doubleTapDelayMs: 2.6,
        doubleTapGain: 0.48,
      }),
    ];

    const enterBuffer = bakeKeystrokeSample(ctx, {
      durationMs: 50,
      clickGain: 0.32,
      lowHz: 295,
      lowGain: 0.52,
      midHz: 840,
      midGain: 0.5,
      highHz: 2150,
      highGain: 0.3,
      decayMs: 12.0,
      doubleTapDelayMs: 1.9,
      doubleTapGain: 0.45,
    });

    const backspaceBuffer = bakeKeystrokeSample(ctx, {
      durationMs: 46,
      clickGain: 0.31,
      lowHz: 320,
      lowGain: 0.48,
      midHz: 940,
      midGain: 0.49,
      highHz: 2380,
      highGain: 0.31,
      decayMs: 11.0,
    });

    sharedRig = {
      ctx,
      bus,
      alphaBuffers,
      spaceBuffers,
      enterBuffer,
      backspaceBuffer,
      releaseBuffer: bakeReleaseSample(ctx),
    };
  }

  if (sharedRig.ctx.state === 'suspended') {
    sharedRig.ctx.resume().catch(() => {
      // Ignore autoplay resume errors until user interacts again
    });
  }

  return sharedRig;
}

const IGNORED_KEYS = new Set([
  'Shift',
  'Control',
  'Alt',
  'Meta',
  'CapsLock',
  'NumLock',
  'ScrollLock',
  'Escape',
  'Tab',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Home',
  'End',
  'PageUp',
  'PageDown',
  'Insert',
  'ContextMenu',
]);

export function shouldPlayTypewriterSound(e: {
  repeat: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  key: string;
}): boolean {
  if (e.repeat) return false;
  if (e.ctrlKey || e.metaKey || e.altKey) return false;
  if (IGNORED_KEYS.has(e.key)) return false;
  if (/^F\d{1,2}$/.test(e.key)) return false;
  return true;
}

export function getTypewriterKeyKind(key: string): TypewriterKeyKind {
  if (key === ' ') return 'space';
  if (key === 'Enter') return 'enter';
  if (key === 'Backspace' || key === 'Delete') return 'backspace';
  return 'alpha';
}

function resolveKind(input: boolean | TypewriterKeyKind): TypewriterKeyKind {
  if (typeof input === 'boolean') return input ? 'space' : 'alpha';
  return input;
}

/**
 * Plays a pre-baked, pure-transient mechanical keyboard keystroke sample
 * with slight playback-rate and gain variation for natural typing rhythm.
 */
export function playTypewriterTok(keyKind: boolean | TypewriterKeyKind = 'alpha'): void {
  if (isMutedByFocus() || currentVolume <= 0) return;
  try {
    const rig = getTypingRig();
    if (!rig) return;
    const { ctx, bus, alphaBuffers, spaceBuffers, enterBuffer, backspaceBuffer } = rig;

    const kind = resolveKind(keyKind);
    let buffer: AudioBuffer;
    if (kind === 'space') {
      buffer = spaceBuffers[Math.floor(Math.random() * spaceBuffers.length)];
    } else if (kind === 'enter') {
      buffer = enterBuffer;
    } else if (kind === 'backspace') {
      buffer = backspaceBuffer;
    } else {
      buffer = alphaBuffers[Math.floor(Math.random() * alphaBuffers.length)];
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = 0.94 + Math.random() * 0.13;

    const gain = ctx.createGain();
    gain.gain.value = (kind === 'space' ? 0.96 : 0.88) * (0.88 + Math.random() * 0.22);

    src.connect(gain);
    gain.connect(bus);
    src.start(ctx.currentTime);
  } catch {
    // Gracefully skip if Web Audio API is unavailable
  }
}

/**
 * Plays a quiet, crisp plastic top-out click on key release.
 */
export function playTypewriterRelease(keyKind: TypewriterKeyKind = 'alpha'): void {
  if (isMutedByFocus() || currentVolume <= 0) return;
  try {
    const rig = getTypingRig();
    if (!rig) return;
    const { ctx, bus, releaseBuffer } = rig;

    const src = ctx.createBufferSource();
    src.buffer = releaseBuffer;
    src.playbackRate.value =
      (keyKind === 'space' ? 0.78 : keyKind === 'enter' ? 0.86 : 1.0) * (0.94 + Math.random() * 0.12);

    const gain = ctx.createGain();
    gain.gain.value = keyKind === 'space' ? 0.34 : 0.26;

    src.connect(gain);
    gain.connect(bus);
    src.start(ctx.currentTime);
  } catch {
    // Gracefully skip if Web Audio API is unavailable
  }
}

/**
 * Plays a quick, realistic rhythmic typing burst so users can audition
 * how consecutive keystrokes sound together when toggling the setting on.
 */
export function playTypingPreviewBurst(): void {
  const schedule: { delayMs: number; kind: TypewriterKeyKind }[] = [
    { delayMs: 0, kind: 'alpha' },
    { delayMs: 92, kind: 'alpha' },
    { delayMs: 175, kind: 'alpha' },
    { delayMs: 268, kind: 'alpha' },
    { delayMs: 365, kind: 'alpha' },
    { delayMs: 472, kind: 'space' },
  ];

  schedule.forEach(({ delayMs, kind }) => {
    window.setTimeout(() => {
      playTypewriterTok(kind);
      window.setTimeout(() => playTypewriterRelease(kind), 42);
    }, delayMs);
  });
}
