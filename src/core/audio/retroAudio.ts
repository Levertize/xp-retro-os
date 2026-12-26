import { useSystemStore } from '../../stores/useSystemStore';

let sharedContext: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const { muted, volume } = useSystemStore.getState();
  if (muted || volume <= 0) return null;

  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;

  if (!sharedContext) {
    try {
      sharedContext = new AudioCtx();
    } catch {
      return null;
    }
  }

  if (sharedContext.state === 'suspended') {
    sharedContext.resume().catch(() => {
      // Autoplay policies may block resume before a user gesture.
    });
  }

  return sharedContext;
}

function scheduleTone(
  ctx: AudioContext,
  frequency: number,
  startOffset: number,
  duration: number,
  type: OscillatorType,
  gainPeak: number,
  endFrequency?: number,
): void {
  const now = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(frequency, now);
  if (endFrequency !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFrequency), now + duration);
  }

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(gainPeak, now + Math.min(0.025, duration * 0.25));
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export const retroAudio = {
  playStartup(): void {
    const ctx = getAudioContext();
    if (!ctx) return;
    const master = useSystemStore.getState().volume * 0.28;
    // Warm rising E-flat major retro chime progression
    const notes: Array<[number, number, number]> = [
      [311.13, 0.0, 0.42],
      [466.16, 0.14, 0.42],
      [622.25, 0.28, 0.48],
      [587.33, 0.48, 0.5],
      [466.16, 0.62, 0.65],
      [783.99, 0.62, 0.72],
    ];
    for (const [freq, offset, dur] of notes) {
      scheduleTone(ctx, freq, offset, dur, 'triangle', master);
    }
  },

  playClick(): void {
    const ctx = getAudioContext();
    if (!ctx) return;
    const master = useSystemStore.getState().volume * 0.14;
    scheduleTone(ctx, 980, 0, 0.035, 'triangle', master, 520);
  },

  playError(): void {
    const ctx = getAudioContext();
    if (!ctx) return;
    const master = useSystemStore.getState().volume * 0.24;
    scheduleTone(ctx, 220, 0, 0.18, 'sawtooth', master * 0.75, 195);
    scheduleTone(ctx, 165, 0.06, 0.26, 'triangle', master, 140);
  },

  playMinimize(): void {
    const ctx = getAudioContext();
    if (!ctx) return;
    const master = useSystemStore.getState().volume * 0.16;
    scheduleTone(ctx, 640, 0, 0.11, 'sine', master, 260);
  },

  playShutdown(): void {
    const ctx = getAudioContext();
    if (!ctx) return;
    const master = useSystemStore.getState().volume * 0.25;
    const notes: Array<[number, number, number]> = [
      [622.25, 0.0, 0.3],
      [466.16, 0.18, 0.32],
      [392.0, 0.36, 0.36],
      [311.13, 0.56, 0.65],
    ];
    for (const [freq, offset, dur] of notes) {
      scheduleTone(ctx, freq, offset, dur, 'sine', master);
    }
  },
};
