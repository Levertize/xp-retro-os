import { useSystemStore } from '@/stores/useSystemStore';

// Cheerful K-ON!/Y2K major-key pop-rock chiptune pattern (128 BPM, 16th-note grid = 32 steps)
const STEP_INTERVAL_MS = 117;

// Frequencies in Hz (0 = rest) - D major / A major bright anime pop progression
const MELODY_STEPS: ReadonlyArray<number> = [
  587.33, 0, 659.25, 739.99, 880.0, 0, 739.99, 659.25,
  587.33, 0, 739.99, 880.0, 987.77, 0, 880.0, 0,
  783.99, 0, 880.0, 987.77, 1174.66, 0, 987.77, 880.0,
  739.99, 0, 659.25, 739.99, 659.25, 0, 587.33, 0,
];

const BASS_STEPS: ReadonlyArray<number> = [
  146.83, 0, 146.83, 0, 220.0, 0, 146.83, 0,
  123.47, 0, 123.47, 0, 185.0, 0, 123.47, 0,
  196.0, 0, 196.0, 0, 293.66, 0, 196.0, 0,
  220.0, 0, 220.0, 0, 164.81, 0, 220.0, 0,
];

const ARP_STEPS: ReadonlyArray<number> = [
  293.66, 369.99, 440.0, 587.33, 293.66, 369.99, 440.0, 587.33,
  246.94, 293.66, 369.99, 493.88, 246.94, 293.66, 369.99, 493.88,
  196.0, 246.94, 293.66, 392.0, 196.0, 246.94, 293.66, 392.0,
  220.0, 277.18, 329.63, 440.0, 220.0, 277.18, 329.63, 440.0,
];

const CHAPTER_CHIME_ROOTS: ReadonlyArray<number> = [
  523.25, // C5
  587.33, // D5
  659.25, // E5
  739.99, // F#5
  783.99, // G5
  880.0,  // A5
];

// D-major pentatonic scale for interactive cursor taps and playful chibi petting
const D_MAJOR_PENTATONIC: ReadonlyArray<number> = [
  587.33,  // D5
  659.25,  // E5
  739.99,  // F#5
  880.0,   // A5
  987.77,  // B5
  1174.66, // D6
  1318.51, // E6
  1479.98, // F#6
];

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0.5;
  return Math.max(0, Math.min(1, value));
}

class RecapBgmEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private timerId: number | null = null;
  private stepIndex = 0;
  private playing = false;
  private localMuted = false;
  private unsubscribeStore: (() => void) | null = null;

  private computeBgmGain(): number {
    if (this.localMuted) return 0;
    const { volume, muted, winampVolume, winampMuted } = useSystemStore.getState();
    if (muted || winampMuted || volume <= 0 || winampVolume <= 0) {
      return 0;
    }
    return Math.max(0, Math.min(0.45, volume * winampVolume * 0.28));
  }

  private computeSfxGain(): number {
    const { volume, muted, systemVolume, systemMuted } = useSystemStore.getState();
    if (muted || systemMuted || volume <= 0 || systemVolume <= 0) {
      return 0;
    }
    return Math.max(0, Math.min(0.4, volume * systemVolume * 0.26));
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      try {
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.setValueAtTime(this.computeBgmGain(), this.ctx.currentTime);
        this.masterGain.connect(this.ctx.destination);
      } catch {
        return null;
      }
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {
        // Autoplay policy may require a user gesture first.
      });
    }

    return this.ctx;
  }

  private syncMasterGain(): void {
    if (!this.ctx || !this.masterGain) return;
    const target = this.playing ? this.computeBgmGain() : 0;
    this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.025);
  }

  private scheduleNote(
    ctx: AudioContext,
    destination: AudioNode,
    frequency: number,
    startOffset: number,
    duration: number,
    type: OscillatorType,
    peakGain: number,
    endFrequency?: number,
  ): void {
    if (frequency <= 0 || peakGain <= 0.0001) return;
    const now = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(frequency, now);
    if (endFrequency !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFrequency), now + duration);
    }

    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(peakGain, now + Math.min(0.015, duration * 0.25));
    env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(env);
    env.connect(destination);

    osc.start(now);
    osc.stop(now + duration + 0.015);
  }

  private schedulePercussionTick(ctx: AudioContext, destination: AudioNode, accent: boolean): void {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(accent ? 3200 : 2100, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.028);

    const level = accent ? 0.08 : 0.04;
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(level, now + 0.003);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.03);

    osc.connect(env);
    env.connect(destination);
    osc.start(now);
    osc.stop(now + 0.035);
  }

  private tickStep(): void {
    if (!this.playing || !this.ctx || !this.masterGain) return;
    this.syncMasterGain();
    if (this.computeBgmGain() <= 0.0001) {
      this.stepIndex = (this.stepIndex + 1) % MELODY_STEPS.length;
      return;
    }

    const idx = this.stepIndex;
    const melody = MELODY_STEPS[idx];
    const bass = BASS_STEPS[idx];
    const arp = ARP_STEPS[idx];

    if (melody > 0) {
      this.scheduleNote(this.ctx, this.masterGain, melody, 0, 0.16, 'square', 0.26);
    }
    if (bass > 0) {
      this.scheduleNote(this.ctx, this.masterGain, bass, 0, 0.18, 'triangle', 0.42);
    }
    if (arp > 0 && idx % 2 === 1) {
      this.scheduleNote(this.ctx, this.masterGain, arp, 0, 0.09, 'sine', 0.16);
    }
    if (idx % 2 === 0) {
      this.schedulePercussionTick(this.ctx, this.masterGain, idx % 4 === 2);
    }

    this.stepIndex = (idx + 1) % MELODY_STEPS.length;
  }

  start(): void {
    if (this.playing) {
      this.syncMasterGain();
      return;
    }

    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    this.playing = true;
    this.syncMasterGain();

    if (!this.unsubscribeStore) {
      this.unsubscribeStore = useSystemStore.subscribe(() => {
        this.syncMasterGain();
      });
    }

    this.tickStep();
    this.timerId = window.setInterval(() => {
      this.tickStep();
    }, STEP_INTERVAL_MS);
  }

  stop(): void {
    this.playing = false;
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
    if (this.unsubscribeStore) {
      this.unsubscribeStore();
      this.unsubscribeStore = null;
    }
    if (this.ctx && this.masterGain) {
      try {
        this.masterGain.gain.cancelScheduledValues(this.ctx.currentTime);
        this.masterGain.gain.setValueAtTime(0.0001, this.ctx.currentTime);
      } catch {
        // Ignore teardown errors if context is already closed.
      }
    }
  }

  isPlaying(): boolean {
    return this.playing;
  }

  isMuted(): boolean {
    return this.localMuted;
  }

  setMuted(muted: boolean): void {
    this.localMuted = muted;
    this.syncMasterGain();
  }

  playChapterChime(chapterIndex: number): void {
    const gain = this.computeSfxGain();
    if (gain <= 0) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const root =
      CHAPTER_CHIME_ROOTS[Math.abs(chapterIndex) % CHAPTER_CHIME_ROOTS.length] ?? 587.33;
    this.scheduleNote(ctx, ctx.destination, root, 0, 0.11, 'triangle', gain * 0.85);
    this.scheduleNote(ctx, ctx.destination, root * 1.25, 0.06, 0.14, 'triangle', gain * 0.75);
    this.scheduleNote(ctx, ctx.destination, root * 1.5, 0.12, 0.2, 'sine', gain * 0.65);
  }

  playChibiBoop(): void {
    const gain = this.computeSfxGain();
    if (gain <= 0) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    this.scheduleNote(ctx, ctx.destination, 587.33, 0, 0.065, 'sine', gain * 0.9, 880);
    this.scheduleNote(ctx, ctx.destination, 880, 0.055, 0.095, 'triangle', gain * 0.75, 1174.66);
  }

  playSkillPing(index = 0): void {
    const gain = this.computeSfxGain();
    if (gain <= 0) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const scale = [587.33, 659.25, 739.99, 880.0, 987.77, 1174.66];
    const freq = scale[Math.abs(index) % scale.length] ?? 739.99;
    this.scheduleNote(ctx, ctx.destination, freq, 0, 0.09, 'triangle', gain * 0.7);
  }

  playCursorTap(xNorm: number, yNorm: number): void {
    const gain = this.computeSfxGain();
    if (gain <= 0) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const nx = clamp01(xNorm);
    const ny = clamp01(yNorm);
    const noteIndex = Math.min(5, Math.floor(nx * 6));
    const rootFreq = D_MAJOR_PENTATONIC[noteIndex] ?? 587.33;

    // Higher cursor position produces a brighter filter cutoff; lower produces a warmer tone.
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(950 + (1 - ny) * 2250, ctx.currentTime);
    filter.Q.setValueAtTime(1.1, ctx.currentTime);
    filter.connect(ctx.destination);

    this.scheduleNote(ctx, filter, rootFreq, 0, 0.11, 'sine', gain * 0.42);
    this.scheduleNote(ctx, filter, rootFreq * 1.5, 0.018, 0.095, 'triangle', gain * 0.18);
  }

  playHoldPulse(progress: number): void {
    const gain = this.computeSfxGain();
    if (gain <= 0) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const p = clamp01(progress);
    const now = ctx.currentTime;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(680 + p * 1200, now);
    filter.frequency.exponentialRampToValueAtTime(1100 + p * 1400, now + 0.24);
    filter.Q.setValueAtTime(0.9, now);
    filter.connect(ctx.destination);

    // Warm D-major triad swell (D4, F#4, A4) with optional gentle D5 shimmer near full charge
    const triad = p >= 0.7 ? [293.66, 369.99, 440.0, 587.33] : [293.66, 369.99, 440.0];
    const voicePeak = gain * (0.2 + p * 0.08);

    triad.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = idx === triad.length - 1 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, now);

      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(voicePeak, now + 0.065);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);

      osc.connect(env);
      env.connect(filter);
      osc.start(now);
      osc.stop(now + 0.32);
    });
  }

  playChibiPet(combo: number): void {
    const gain = this.computeSfxGain();
    if (gain <= 0) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const safeCombo = Number.isFinite(combo) ? Math.max(0, Math.floor(combo)) : 0;
    const step = Math.min(D_MAJOR_PENTATONIC.length - 1, safeCombo % D_MAJOR_PENTATONIC.length);
    const baseFreq = D_MAJOR_PENTATONIC[step] ?? 587.33;

    this.scheduleNote(
      ctx,
      ctx.destination,
      baseFreq * 0.96,
      0,
      0.095,
      'triangle',
      gain * 0.52,
      baseFreq,
    );
    this.scheduleNote(
      ctx,
      ctx.destination,
      baseFreq * 1.5,
      0.032,
      0.085,
      'sine',
      gain * 0.28,
    );
  }
}

export const recapBgm = new RecapBgmEngine();
