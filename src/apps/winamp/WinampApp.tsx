import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { AppComponentProps } from '../registryComponents';
import { useSystemStore } from '../../stores/useSystemStore';
import { useVfsStore } from '../../stores/useVfsStore';
import { useWindowStore } from '../../stores/useWindowStore';
import { useContextMenuStore } from '../../stores/useContextMenuStore';

type RepeatMode = 'all' | 'one' | 'off';
type VisualizerMode = 'spectrum' | 'oscilloscope' | 'off';

interface BaseTrack {
  id: string;
  title: string;
  artist: string;
  durationSec: number;
  bpm: number;
  chibiName: string;
  chibiSprite: string;
}

interface SynthTrack extends BaseTrack {
  kind: 'synth';
  leadType: OscillatorType;
  bassType: OscillatorType;
  padType: OscillatorType;
  leadNotes: number[];
  bassNotes: number[];
  chordRoots: number[];
  drumPattern: string; // 16-char pattern: K=kick, S=snare, H=hihat, B=kick+hat, X=snare+hat, .=rest
}

interface LocalAudioTrack extends BaseTrack {
  kind: 'local';
  objectUrl: string;
}

type WinampTrack = SynthTrack | LocalAudioTrack;

const SPRITE_BASE = `${import.meta.env.BASE_URL}sprites/kon/`;

const EQ_FREQUENCIES: ReadonlyArray<{ hz: number; label: string }> = [
  { hz: 60, label: '60' },
  { hz: 170, label: '170' },
  { hz: 310, label: '310' },
  { hz: 600, label: '600' },
  { hz: 1000, label: '1K' },
  { hz: 3000, label: '3K' },
  { hz: 6000, label: '6K' },
  { hz: 12000, label: '12K' },
  { hz: 14000, label: '14K' },
  { hz: 16000, label: '16K' },
];

interface EqPreset {
  id: string;
  label: string;
  preamp: number;
  bands: number[];
  speed?: number;
}

const EQ_PRESETS: ReadonlyArray<EqPreset> = [
  { id: 'flat', label: 'Flat (Default)', preamp: 0, bands: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0], speed: 1 },
  { id: 'htt-rock', label: 'HTT Live Rock', preamp: 1, bands: [4, 3, 1, -1, 0, 2, 4, 5, 4, 3], speed: 1 },
  { id: 'mio-bass', label: 'Mio Bass Boost', preamp: 1, bands: [7, 6, 4, 1, 0, -1, 0, 2, 2, 1], speed: 1 },
  { id: 'tea-soft', label: 'Tea Time Acoustic', preamp: 0, bands: [-2, 0, 2, 3, 2, 1, 0, -1, -2, -2], speed: 1 },
  { id: 'chiptune', label: '8-Bit Crisp', preamp: 0, bands: [2, 1, 0, 1, 3, 4, 5, 4, 2, 1], speed: 1 },
  { id: 'nightcore', label: 'Nightcore (+15%)', preamp: 1, bands: [3, 2, 0, 1, 2, 4, 5, 6, 5, 4], speed: 1.15 },
];

// 5 K-ON! Ho-Kago Tea Time inspired multi-channel synth band arrangements
const BUILTIN_KON_TRACKS: ReadonlyArray<SynthTrack> = [
  {
    kind: 'synth',
    id: 'htt-fuwa-fuwa',
    title: 'Fuwa Fuwa Time (8-Bit Band)',
    artist: 'Ho-Kago Tea Time',
    durationSec: 96,
    bpm: 156,
    chibiName: 'Yui',
    chibiSprite: `${SPRITE_BASE}yui-1.png`,
    leadType: 'square',
    bassType: 'triangle',
    padType: 'sine',
    // Bright energetic major J-Pop/Rock bounce (Key of A / D major feel)
    leadNotes: [
      587.33, 659.25, 739.99, 880.0, 880.0, 739.99, 659.25, 587.33,
      659.25, 739.99, 880.0, 987.77, 880.0, 739.99, 659.25, 0,
      739.99, 880.0, 987.77, 1174.66, 987.77, 880.0, 739.99, 659.25,
      587.33, 659.25, 739.99, 659.25, 587.33, 0, 440.0, 587.33,
    ],
    bassNotes: [
      146.83, 146.83, 293.66, 146.83, 220.0, 220.0, 220.0, 185.0,
      196.0, 196.0, 196.0, 146.83, 220.0, 220.0, 246.94, 220.0,
      146.83, 146.83, 293.66, 146.83, 196.0, 196.0, 220.0, 220.0,
      146.83, 146.83, 196.0, 220.0, 146.83, 146.83, 220.0, 146.83,
    ],
    chordRoots: [293.66, 220.0, 196.0, 220.0],
    drumPattern: 'BHHHXHHHBHHHXHHB',
  },
  {
    kind: 'synth',
    id: 'htt-dont-say-lazy',
    title: "Don't Say Lazy (Mio Synth Rock)",
    artist: 'Ho-Kago Tea Time',
    durationSec: 104,
    bpm: 146,
    chibiName: 'Mio',
    chibiSprite: `${SPRITE_BASE}mio-1.png`,
    leadType: 'sawtooth',
    bassType: 'sawtooth',
    padType: 'triangle',
    // Driving minor bass-forward J-Rock groove (E minor)
    leadNotes: [
      329.63, 392.0, 493.88, 493.88, 440.0, 392.0, 329.63, 0,
      329.63, 392.0, 493.88, 587.33, 523.25, 493.88, 440.0, 392.0,
      659.25, 587.33, 493.88, 440.0, 392.0, 440.0, 493.88, 0,
      440.0, 392.0, 329.63, 293.66, 329.63, 0, 246.94, 329.63,
    ],
    bassNotes: [
      82.41, 82.41, 164.81, 82.41, 98.0, 98.0, 110.0, 98.0,
      130.81, 130.81, 130.81, 110.0, 123.47, 123.47, 110.0, 98.0,
      82.41, 82.41, 164.81, 82.41, 130.81, 130.81, 146.83, 146.83,
      98.0, 98.0, 123.47, 123.47, 82.41, 82.41, 123.47, 82.41,
    ],
    chordRoots: [164.81, 196.0, 130.81, 123.47],
    drumPattern: 'BHBHXHHBBHBHXHHX',
  },
  {
    kind: 'synth',
    id: 'htt-cagayake-girls',
    title: 'Cagayake! GIRLS (8-Bit OP)',
    artist: 'Ho-Kago Tea Time',
    durationSec: 92,
    bpm: 168,
    chibiName: 'Ritsu',
    chibiSprite: `${SPRITE_BASE}ritsu-1.png`,
    leadType: 'square',
    bassType: 'square',
    padType: 'sine',
    // Fast sparkly anime OP rhythm (E major / C# minor energy)
    leadNotes: [
      659.25, 739.99, 830.61, 987.77, 830.61, 987.77, 1108.73, 987.77,
      830.61, 739.99, 659.25, 739.99, 830.61, 0, 987.77, 830.61,
      1108.73, 987.77, 830.61, 739.99, 659.25, 830.61, 987.77, 1108.73,
      1318.51, 1108.73, 987.77, 830.61, 739.99, 830.61, 659.25, 0,
    ],
    bassNotes: [
      164.81, 164.81, 164.81, 164.81, 123.47, 123.47, 123.47, 123.47,
      138.59, 138.59, 138.59, 138.59, 110.0, 110.0, 123.47, 123.47,
      164.81, 164.81, 185.0, 185.0, 207.65, 207.65, 220.0, 220.0,
      110.0, 110.0, 123.47, 123.47, 164.81, 164.81, 123.47, 164.81,
    ],
    chordRoots: [329.63, 246.94, 277.18, 220.0],
    drumPattern: 'BHHXBHXHBHHXBHXX',
  },
  {
    kind: 'synth',
    id: 'htt-u-and-i',
    title: 'U&I (After-School Lo-Fi)',
    artist: 'Ho-Kago Tea Time',
    durationSec: 112,
    bpm: 118,
    chibiName: 'Azusa',
    chibiSprite: `${SPRITE_BASE}azusa-1.png`,
    leadType: 'triangle',
    bassType: 'sine',
    padType: 'sine',
    // Warm nostalgic after-school guitar/keys melody (G major)
    leadNotes: [
      392.0, 493.88, 587.33, 0, 659.25, 587.33, 493.88, 440.0,
      392.0, 440.0, 493.88, 0, 587.33, 493.88, 440.0, 0,
      523.25, 587.33, 659.25, 783.99, 659.25, 587.33, 493.88, 0,
      440.0, 493.88, 587.33, 440.0, 392.0, 0, 0, 0,
    ],
    bassNotes: [
      98.0, 0, 98.0, 146.83, 164.81, 0, 164.81, 146.83,
      130.81, 0, 130.81, 110.0, 146.83, 0, 146.83, 123.47,
      130.81, 0, 130.81, 164.81, 146.83, 0, 146.83, 110.0,
      130.81, 0, 146.83, 0, 98.0, 0, 146.83, 98.0,
    ],
    chordRoots: [196.0, 164.81, 261.63, 293.66],
    drumPattern: 'B.H.X.H.B.HBX.H.',
  },
  {
    kind: 'synth',
    id: 'htt-tenshi-ni-fureta-yo',
    title: 'Tenshi ni Fureta yo! (Music Box)',
    artist: 'Ho-Kago Tea Time',
    durationSec: 108,
    bpm: 104,
    chibiName: 'Mugi',
    chibiSprite: `${SPRITE_BASE}mugi-1.png`,
    leadType: 'sine',
    bassType: 'triangle',
    padType: 'sine',
    // Sweet celesta/keyboard tea-time ballad (C major)
    leadNotes: [
      523.25, 0, 659.25, 783.99, 880.0, 0, 783.99, 659.25,
      587.33, 659.25, 783.99, 0, 659.25, 587.33, 523.25, 0,
      698.46, 0, 880.0, 783.99, 659.25, 0, 587.33, 523.25,
      587.33, 0, 659.25, 587.33, 523.25, 0, 0, 0,
    ],
    bassNotes: [
      130.81, 0, 196.0, 0, 110.0, 0, 164.81, 0,
      174.61, 0, 130.81, 0, 196.0, 0, 146.83, 0,
      174.61, 0, 220.0, 0, 164.81, 0, 130.81, 0,
      146.83, 0, 196.0, 0, 130.81, 0, 196.0, 0,
    ],
    chordRoots: [261.63, 220.0, 174.61, 196.0],
    drumPattern: 'B...H...X...H...',
  },
];

function formatClock(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function dbToGain(db: number): number {
  return Math.pow(10, db / 20);
}

export function WinampApp({ window: win }: AppComponentProps): React.ReactElement {
  const globalMuted = useSystemStore((s) => s.muted);
  const globalVolume = useSystemStore((s) => s.volume);
  const winampVolume = useSystemStore((s) => s.winampVolume);
  const winampMuted = useSystemStore((s) => s.winampMuted);
  const setWinampVolume = useSystemStore((s) => s.setWinampVolume);
  const toggleWinampMute = useSystemStore((s) => s.toggleWinampMute);

  const isActiveWindow = useWindowStore((s) => s.activeWindowId === win.id);
  const openApp = useWindowStore((s) => s.openApp);
  const openMenu = useContextMenuStore((s) => s.openMenu);

  const [tracks, setTracks] = useState<WinampTrack[]>(() => [...BUILTIN_KON_TRACKS]);
  const [trackIndex, setTrackIndex] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [elapsedSec, setElapsedSec] = useState<number>(0);
  const [showRemaining, setShowRemaining] = useState<boolean>(false);

  // Detailed tuning & Winamp controls
  const [showEq, setShowEq] = useState<boolean>(true);
  const [showPlaylist, setShowPlaylist] = useState<boolean>(true);
  const [eqEnabled, setEqEnabled] = useState<boolean>(true);
  const [eqPresetId, setEqPresetId] = useState<string>('htt-rock');
  const [preampDb, setPreampDb] = useState<number>(1);
  const [eqBands, setEqBands] = useState<number[]>([4, 3, 1, -1, 0, 2, 4, 5, 4, 3]);
  const [balance, setBalance] = useState<number>(0); // -1 (Left) .. 0 (Center) .. 1 (Right)
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1); // 0.75x .. 1.25x
  const [shuffle, setShuffle] = useState<boolean>(false);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('all');
  const [vizMode, setVizMode] = useState<VisualizerMode>('spectrum');
  const [isAudioDropOver, setIsAudioDropOver] = useState<boolean>(false);

  // Audio graph refs
  const audioCtxRef = useRef<AudioContext | null>(null);
  const preampGainRef = useRef<GainNode | null>(null);
  const eqFiltersRef = useRef<BiquadFilterNode[]>([]);
  const pannerRef = useRef<StereoPannerNode | null>(null);
  const masterGainRef = useRef<GainNode | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);

  // Local HTMLAudioElement playback ref (routed into same DSP EQ/Panner/Analyser graph!)
  const localAudioElRef = useRef<HTMLAudioElement | null>(null);
  const localSourceNodeRef = useRef<MediaElementAudioSourceNode | null>(null);

  // Sequencer & visualizer refs
  const stepTimerRef = useRef<number | null>(null);
  const clockTimerRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const stepIndexRef = useRef<number>(0);
  const peakCapsRef = useRef<number[]>(new Array(18).fill(0));
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const lastHandledAudioOpenRef = useRef<string | null>(null);

  // Fresh refs for callbacks
  const tracksRef = useRef(tracks);
  tracksRef.current = tracks;
  const trackIndexRef = useRef(trackIndex);
  trackIndexRef.current = trackIndex;
  const playbackSpeedRef = useRef(playbackSpeed);
  playbackSpeedRef.current = playbackSpeed;
  const shuffleRef = useRef(shuffle);
  shuffleRef.current = shuffle;
  const repeatModeRef = useRef(repeatMode);
  repeatModeRef.current = repeatMode;

  const currentTrack: WinampTrack = tracks[trackIndex] ?? tracks[0];
  const isEffectivelyMuted = globalMuted || winampMuted;
  const effectiveGain = isEffectivelyMuted ? 0 : Math.max(0, Math.min(1, winampVolume * globalVolume));

  const ensureAudioGraph = useCallback((): AudioContext | null => {
    if (typeof window === 'undefined') return null;

    if (!audioCtxRef.current) {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) return null;

      const ctx = new AudioCtor();
      const preamp = ctx.createGain();
      preamp.gain.value = eqEnabled ? dbToGain(preampDb) : 1;

      // 10-band Peaking BiquadFilter chain
      const filters = EQ_FREQUENCIES.map((band, idx) => {
        const filter = ctx.createBiquadFilter();
        filter.type = 'peaking';
        filter.frequency.value = band.hz;
        filter.Q.value = 1.4;
        filter.gain.value = eqEnabled ? (eqBands[idx] ?? 0) : 0;
        return filter;
      });

      const panner = ctx.createStereoPanner();
      panner.pan.value = balance;

      const master = ctx.createGain();
      master.gain.value = effectiveGain;

      const analyser = ctx.createAnalyser();
      analyser.fftSize = 128;
      analyser.smoothingTimeConstant = 0.78;

      // Wire chain: preamp -> filters[0..9] -> panner -> master -> analyser -> destination
      let cursor: AudioNode = preamp;
      for (const f of filters) {
        cursor.connect(f);
        cursor = f;
      }
      cursor.connect(panner);
      panner.connect(master);
      master.connect(analyser);
      analyser.connect(ctx.destination);

      audioCtxRef.current = ctx;
      preampGainRef.current = preamp;
      eqFiltersRef.current = filters;
      pannerRef.current = panner;
      masterGainRef.current = master;
      analyserRef.current = analyser;
    }

    if (audioCtxRef.current.state === 'suspended') {
      void audioCtxRef.current.resume();
    }

    return audioCtxRef.current;
  }, [balance, effectiveGain, eqBands, eqEnabled, preampDb]);

  // Sync Gain, Balance, Preamp, and 10-Band EQ live to AudioContext nodes
  useEffect(() => {
    const ctx = audioCtxRef.current;
    if (!ctx) return;
    const now = ctx.currentTime;

    if (masterGainRef.current) {
      masterGainRef.current.gain.setTargetAtTime(effectiveGain, now, 0.02);
    }
    if (pannerRef.current) {
      pannerRef.current.pan.setTargetAtTime(balance, now, 0.02);
    }
    if (preampGainRef.current) {
      preampGainRef.current.gain.setTargetAtTime(eqEnabled ? dbToGain(preampDb) : 1, now, 0.02);
    }
    eqFiltersRef.current.forEach((filter, idx) => {
      filter.gain.setTargetAtTime(eqEnabled ? (eqBands[idx] ?? 0) : 0, now, 0.02);
    });
  }, [balance, effectiveGain, eqBands, eqEnabled, preampDb]);

  // Sync playbackRate on local HTMLAudioElement when speed slider moves
  useEffect(() => {
    if (localAudioElRef.current) {
      localAudioElRef.current.playbackRate = playbackSpeed;
    }
  }, [playbackSpeed]);

  const stopTimersAndLocal = useCallback((resetAudioTime: boolean) => {
    if (stepTimerRef.current !== null) {
      window.clearInterval(stepTimerRef.current);
      stepTimerRef.current = null;
    }
    if (clockTimerRef.current !== null) {
      window.clearInterval(clockTimerRef.current);
      clockTimerRef.current = null;
    }
    if (localAudioElRef.current) {
      localAudioElRef.current.pause();
      if (resetAudioTime) {
        localAudioElRef.current.currentTime = 0;
      }
    }
  }, []);

  const triggerBandStep = useCallback((track: SynthTrack, step: number) => {
    const ctx = audioCtxRef.current;
    const targetInput = preampGainRef.current;
    if (!ctx || !targetInput || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    const speed = playbackSpeedRef.current;
    const stepDur = 60 / (track.bpm * speed) / 2; // eighth-note step

    const leadFreq = track.leadNotes[step % track.leadNotes.length];
    const bassFreq = track.bassNotes[step % track.bassNotes.length];
    const chordRoot = track.chordRoots[Math.floor(step / 8) % track.chordRoots.length];
    const drumChar = track.drumPattern[step % track.drumPattern.length];

    // 1. Guitar / Lead Voice (with crisp lowpass filter for authentic retro-rock warmth)
    if (leadFreq > 0) {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const env = ctx.createGain();
      osc.type = track.leadType;
      osc.frequency.setValueAtTime(leadFreq * (0.96 + speed * 0.04), now);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(track.leadType === 'sawtooth' ? 2800 : 3800, now);

      env.gain.setValueAtTime(0.0001, now);
      env.gain.exponentialRampToValueAtTime(0.16, now + 0.012);
      env.gain.exponentialRampToValueAtTime(0.0001, now + stepDur * 0.92);

      osc.connect(filter);
      filter.connect(env);
      env.connect(targetInput);
      osc.start(now);
      osc.stop(now + stepDur * 0.95);
    }

    // 2. Mio Punchy Bassline
    if (bassFreq > 0) {
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = track.bassType;
      osc.frequency.setValueAtTime(bassFreq, now);
      env.gain.setValueAtTime(0.0001, now);
      env.gain.exponentialRampToValueAtTime(0.22, now + 0.01);
      env.gain.exponentialRampToValueAtTime(0.0001, now + stepDur * 0.88);
      osc.connect(env);
      env.connect(targetInput);
      osc.start(now);
      osc.stop(now + stepDur * 0.92);
    }

    // 3. Mugi Keyboard Chord Pad on every bar start (step % 4 === 0)
    if (step % 4 === 0 && chordRoot > 0) {
      const intervals = [1, 1.25, 1.5]; // major triad shimmer
      intervals.forEach((ratio) => {
        const osc = ctx.createOscillator();
        const env = ctx.createGain();
        osc.type = track.padType;
        osc.frequency.setValueAtTime(chordRoot * ratio, now);
        env.gain.setValueAtTime(0.0001, now);
        env.gain.exponentialRampToValueAtTime(0.042, now + 0.02);
        env.gain.exponentialRampToValueAtTime(0.0001, now + stepDur * 2.6);
        osc.connect(env);
        env.connect(targetInput);
        osc.start(now);
        osc.stop(now + stepDur * 2.7);
      });
    }

    // 4. Ritsu Drums (Kick + Snare + Crisp Hi-Hat)
    if (drumChar === 'K' || drumChar === 'B') {
      const kick = ctx.createOscillator();
      const kEnv = ctx.createGain();
      kick.type = 'sine';
      kick.frequency.setValueAtTime(145, now);
      kick.frequency.exponentialRampToValueAtTime(42, now + 0.09);
      kEnv.gain.setValueAtTime(0.28, now);
      kEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      kick.connect(kEnv);
      kEnv.connect(targetInput);
      kick.start(now);
      kick.stop(now + 0.12);
    }

    if (drumChar === 'S' || drumChar === 'X') {
      const bufSize = Math.floor(ctx.sampleRate * 0.08);
      const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufSize; i += 1) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufSize * 0.35));
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buf;
      const bandpass = ctx.createBiquadFilter();
      bandpass.type = 'bandpass';
      bandpass.frequency.setValueAtTime(1800, now);
      const sEnv = ctx.createGain();
      sEnv.gain.setValueAtTime(0.14, now);
      sEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      noise.connect(bandpass);
      bandpass.connect(sEnv);
      sEnv.connect(targetInput);
      noise.start(now);
    }

    if (drumChar === 'H' || drumChar === 'B' || drumChar === 'X') {
      const bufSize = Math.floor(ctx.sampleRate * 0.03);
      const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufSize; i += 1) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / bufSize);
      }
      const hat = ctx.createBufferSource();
      hat.buffer = buf;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(7500, now);
      const hEnv = ctx.createGain();
      hEnv.gain.setValueAtTime(0.055, now);
      hEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
      hat.connect(hp);
      hp.connect(hEnv);
      hEnv.connect(targetInput);
      hat.start(now);
    }
  }, []);

  const pickNextTrackIndex = useCallback((currentIdx: number, direction: 1 | -1): number => {
    const list = tracksRef.current;
    if (list.length <= 1) return 0;
    if (shuffleRef.current) {
      let next = currentIdx;
      while (next === currentIdx) {
        next = Math.floor(Math.random() * list.length);
      }
      return next;
    }
    return (currentIdx + direction + list.length) % list.length;
  }, []);

  const startPlayback = useCallback(
    (indexToPlay: number, resumeFromSec?: number) => {
      const list = tracksRef.current;
      const track = list[indexToPlay] ?? list[0];
      if (!track) return;

      const ctx = ensureAudioGraph();
      if (!ctx) return;

      stopTimersAndLocal(resumeFromSec === undefined);
      setTrackIndex(indexToPlay);
      setIsPlaying(true);
      setIsPaused(false);

      if (track.kind === 'local') {
        let el = localAudioElRef.current;
        if (!el) {
          el = new Audio();
          el.crossOrigin = 'anonymous';
          localAudioElRef.current = el;
          const srcNode = ctx.createMediaElementSource(el);
          localSourceNodeRef.current = srcNode;
          if (preampGainRef.current) {
            srcNode.connect(preampGainRef.current);
          }
        }
        if (el.src !== track.objectUrl) {
          el.src = track.objectUrl;
        }
        el.playbackRate = playbackSpeedRef.current;
        if (resumeFromSec !== undefined) {
          el.currentTime = resumeFromSec;
        } else {
          el.currentTime = 0;
          setElapsedSec(0);
        }

        el.onloadedmetadata = () => {
          if (el && Number.isFinite(el.duration) && el.duration > 0) {
            const realDur = Math.round(el.duration);
            setTracks((prev) =>
              prev.map((item) =>
                item.id === track.id ? { ...item, durationSec: realDur } : item,
              ),
            );
          }
        };

        el.onended = () => {
          if (repeatModeRef.current === 'one') {
            startPlayback(indexToPlay, 0);
          } else if (repeatModeRef.current === 'all' || shuffleRef.current) {
            startPlayback(pickNextTrackIndex(indexToPlay, 1), 0);
          } else {
            setIsPlaying(false);
            setIsPaused(false);
            setElapsedSec(0);
          }
        };

        void el.play().catch(() => {
          // Ignore browser autoplay rejection if not triggered by user gesture
        });

        clockTimerRef.current = window.setInterval(() => {
          if (localAudioElRef.current) {
            setElapsedSec(Math.floor(localAudioElRef.current.currentTime));
          }
        }, 250);
        return;
      }

      // Synth track playback
      const startSec = resumeFromSec ?? 0;
      if (resumeFromSec === undefined) {
        stepIndexRef.current = 0;
        setElapsedSec(0);
      } else {
        setElapsedSec(startSec);
      }

      const stepMs = Math.max(90, Math.round((60 / (track.bpm * playbackSpeedRef.current) / 2) * 1000));

      triggerBandStep(track, stepIndexRef.current);
      stepIndexRef.current += 1;

      stepTimerRef.current = window.setInterval(() => {
        triggerBandStep(track, stepIndexRef.current);
        stepIndexRef.current += 1;
      }, stepMs);

      clockTimerRef.current = window.setInterval(() => {
        setElapsedSec((prev) => {
          const next = prev + 1;
          if (next >= track.durationSec) {
            if (repeatModeRef.current === 'one') {
              stepIndexRef.current = 0;
              return 0;
            }
            if (repeatModeRef.current === 'all' || shuffleRef.current) {
              const nextIdx = pickNextTrackIndex(indexToPlay, 1);
              window.setTimeout(() => startPlayback(nextIdx, 0), 0);
              return 0;
            }
            window.setTimeout(() => {
              stopTimersAndLocal(true);
              setIsPlaying(false);
              setIsPaused(false);
            }, 0);
            return 0;
          }
          return next;
        });
      }, 1000);
    },
    [ensureAudioGraph, pickNextTrackIndex, stopTimersAndLocal, triggerBandStep],
  );

  // Re-time synth interval smoothly if speed changes while playing a synth track
  useEffect(() => {
    if (!isPlaying || isPaused) return;
    if (currentTrack.kind !== 'synth') return;

    if (stepTimerRef.current !== null) {
      window.clearInterval(stepTimerRef.current);
    }
    const stepMs = Math.max(90, Math.round((60 / (currentTrack.bpm * playbackSpeed) / 2) * 1000));
    stepTimerRef.current = window.setInterval(() => {
      triggerBandStep(currentTrack, stepIndexRef.current);
      stepIndexRef.current += 1;
    }, stepMs);
  }, [currentTrack, isPaused, isPlaying, playbackSpeed, triggerBandStep]);

  const handlePlay = useCallback(() => {
    if (isPlaying && !isPaused) return;
    if (isPaused) {
      startPlayback(trackIndexRef.current, elapsedSec);
    } else {
      startPlayback(trackIndexRef.current, 0);
    }
  }, [elapsedSec, isPaused, isPlaying, startPlayback]);

  const handlePause = useCallback(() => {
    if (!isPlaying) return;
    if (isPaused) {
      startPlayback(trackIndexRef.current, elapsedSec);
      return;
    }
    stopTimersAndLocal(false);
    setIsPaused(true);
  }, [elapsedSec, isPaused, isPlaying, startPlayback, stopTimersAndLocal]);

  const handleStop = useCallback(() => {
    stopTimersAndLocal(true);
    stepIndexRef.current = 0;
    setIsPlaying(false);
    setIsPaused(false);
    setElapsedSec(0);
  }, [stopTimersAndLocal]);

  const handlePrev = useCallback(() => {
    const nextIdx = pickNextTrackIndex(trackIndexRef.current, -1);
    if (isPlaying && !isPaused) {
      startPlayback(nextIdx, 0);
    } else {
      handleStop();
      setTrackIndex(nextIdx);
    }
  }, [handleStop, isPaused, isPlaying, pickNextTrackIndex, startPlayback]);

  const handleNext = useCallback(() => {
    const nextIdx = pickNextTrackIndex(trackIndexRef.current, 1);
    if (isPlaying && !isPaused) {
      startPlayback(nextIdx, 0);
    } else {
      handleStop();
      setTrackIndex(nextIdx);
    }
  }, [handleStop, isPaused, isPlaying, pickNextTrackIndex, startPlayback]);

  const handleSeek = (nextSec: number) => {
    setElapsedSec(nextSec);
    if (currentTrack.kind === 'local' && localAudioElRef.current) {
      localAudioElRef.current.currentTime = nextSec;
    } else {
      stepIndexRef.current = Math.floor(nextSec * 4);
    }
  };

  const applyEqPreset = (presetId: string) => {
    const found = EQ_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    setEqPresetId(found.id);
    setPreampDb(found.preamp);
    setEqBands([...found.bands]);
    if (typeof found.speed === 'number') {
      setPlaybackSpeed(found.speed);
    }
    setEqEnabled(true);
  };

  const handleUpdateBand = (index: number, dbValue: number) => {
    setEqPresetId('custom');
    setEqBands((prev) => {
      const next = [...prev];
      next[index] = dbValue;
      return next;
    });
  };

  const importLocalAudioFiles = useCallback(
    (fileList: FileList | File[]) => {
      const files = Array.from(fileList).filter(
        (f) => f.type.startsWith('audio/') || /\.(mp3|wav|ogg|flac|m4a)$/i.test(f.name),
      );
      if (files.length === 0) return;

      const added: LocalAudioTrack[] = files.map((file, idx) => ({
        kind: 'local',
        id: `local-${Date.now()}-${idx}`,
        title: file.name.replace(/\.[^.]+$/, ''),
        artist: 'Local Audio File',
        durationSec: 180,
        bpm: 120,
        chibiName: 'HTT',
        chibiSprite: `${SPRITE_BASE}yui-2.png`,
        objectUrl: URL.createObjectURL(file),
      }));

      setTracks((prev) => {
        const next = [...prev, ...added];
        const firstNewIndex = prev.length;
        window.setTimeout(() => startPlayback(firstNewIndex, 0), 30);
        return next;
      });
    },
    [startPlayback],
  );

  const handleRemoveTrack = (id: string, idx: number) => {
    const target = tracks[idx];
    if (!target || target.kind !== 'local') return;
    if (idx === trackIndex) {
      handleStop();
      setTrackIndex(0);
    } else if (idx < trackIndex) {
      setTrackIndex((prev) => Math.max(0, prev - 1));
    }
    URL.revokeObjectURL(target.objectUrl);
    setTracks((prev) => prev.filter((item) => item.id !== id));
  };

  // Handle incoming VFS audio file or trackId param when opened from Explorer
  const incomingTrackId = typeof win.params?.trackId === 'string' ? win.params.trackId : null;
  const incomingFilePath = typeof win.params?.filePath === 'string' ? win.params.filePath : null;
  const incomingOpenSeq = typeof win.params?._openSeq === 'number' ? win.params._openSeq : 0;

  useEffect(() => {
    if (!incomingTrackId && !incomingFilePath) return;
    const openKey = `${incomingOpenSeq}|${incomingTrackId ?? ''}|${incomingFilePath ?? ''}`;
    if (lastHandledAudioOpenRef.current === openKey) return;
    lastHandledAudioOpenRef.current = openKey;

    const currentList = tracksRef.current;
    if (incomingTrackId) {
      const idx = currentList.findIndex((t) => t.id === incomingTrackId);
      if (idx >= 0) {
        startPlayback(idx, 0);
        return;
      }
    }

    if (incomingFilePath) {
      const lowerPath = incomingFilePath.toLowerCase();
      const matchedIdx = currentList.findIndex((t) => {
        if (lowerPath.includes('fuwa') && t.id === 'htt-fuwa-fuwa') return true;
        if (lowerPath.includes('lazy') && t.id === 'htt-dont-say-lazy') return true;
        if (lowerPath.includes('cagayake') && t.id === 'htt-cagayake-girls') return true;
        if (lowerPath.includes('u_and_i') && t.id === 'htt-u-and-i') return true;
        if (lowerPath.includes('tenshi') && t.id === 'htt-tenshi-ni-fureta-yo') return true;
        return false;
      });
      if (matchedIdx >= 0) {
        startPlayback(matchedIdx, 0);
        return;
      }

      const vfsNode = useVfsStore.getState().getNode(incomingFilePath);
      if (vfsNode?.content && (vfsNode.content.startsWith('data:audio/') || vfsNode.content.startsWith('blob:'))) {
        const vfsTrackId = `vfs:${vfsNode.path}`;
        const existingIdx = currentList.findIndex((t) => t.id === vfsTrackId);
        if (existingIdx >= 0) {
          startPlayback(existingIdx, 0);
          return;
        }
        const addedTrack: LocalAudioTrack = {
          kind: 'local',
          id: vfsTrackId,
          title: vfsNode.name.replace(/\.[^.]+$/, ''),
          artist: 'VFS Audio File',
          durationSec: 180,
          bpm: 120,
          chibiName: 'HTT',
          chibiSprite: `${SPRITE_BASE}yui-2.png`,
          objectUrl: vfsNode.content,
        };
        setTracks((prev) => {
          const next = [...prev, addedTrack];
          window.setTimeout(() => startPlayback(prev.length, 0), 30);
          return next;
        });
      }
    }
  }, [incomingFilePath, incomingOpenSeq, incomingTrackId, startPlayback]);

  // Spacebar toggles Play/Pause when Winamp is active
  useEffect(() => {
    if (!isActiveWindow) return;
    const onKeyDown = (event: KeyboardEvent) => {
      const tag = (event.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'BUTTON') return;
      if (event.code === 'Space') {
        event.preventDefault();
        if (isPlaying && !isPaused) {
          handlePause();
        } else {
          handlePlay();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handlePause, handlePlay, isActiveWindow, isPaused, isPlaying]);

  // Live Visualizer Canvas (Spectrum with Peak Caps OR Oscilloscope Waveform)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx2d = canvas.getContext('2d');
    if (!ctx2d) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const drawFrame = () => {
      const w = canvas.width;
      const h = canvas.height;
      ctx2d.fillStyle = '#070A0D';
      ctx2d.fillRect(0, 0, w, h);

      if (vizMode === 'off') {
        ctx2d.fillStyle = '#1E3A2A';
        ctx2d.font = '9px monospace';
        ctx2d.fillText('VIS OFF (CLICK)', 12, Math.floor(h / 2) + 3);
        return;
      }

      const analyser = analyserRef.current;
      const active = isPlaying && !isPaused && analyser !== null;

      if (vizMode === 'oscilloscope') {
        ctx2d.strokeStyle = '#00FF41';
        ctx2d.lineWidth = 1.4;
        ctx2d.beginPath();
        if (active && analyser) {
          const wave = new Uint8Array(analyser.fftSize);
          analyser.getByteTimeDomainData(wave);
          const sliceW = w / wave.length;
          for (let i = 0; i < wave.length; i += 1) {
            const v = wave[i] / 128.0;
            const y = (v * h) / 2;
            if (i === 0) ctx2d.moveTo(0, y);
            else ctx2d.lineTo(i * sliceW, y);
          }
        } else {
          ctx2d.moveTo(0, h / 2);
          ctx2d.lineTo(w, h / 2);
        }
        ctx2d.stroke();
      } else {
        const barCount = 18;
        const gap = 2;
        const barWidth = Math.floor((w - gap * (barCount - 1)) / barCount);
        const freqData = active && analyser ? new Uint8Array(analyser.frequencyBinCount) : null;
        if (freqData && analyser) {
          analyser.getByteFrequencyData(freqData);
        }

        for (let i = 0; i < barCount; i += 1) {
          let level = 0.06;
          if (freqData && !prefersReducedMotion) {
            const bin = Math.min(freqData.length - 1, Math.floor((i / barCount) * (freqData.length * 0.78)));
            level = Math.max(0.06, freqData[bin] / 255);
          } else if (active && prefersReducedMotion) {
            level = 0.3 + ((i * 7) % 5) * 0.1;
          }

          const barH = Math.max(2, Math.round(level * (h - 4)));
          if (barH > peakCapsRef.current[i]) {
            peakCapsRef.current[i] = barH;
          } else {
            peakCapsRef.current[i] = Math.max(2, peakCapsRef.current[i] - 0.55);
          }

          const x = i * (barWidth + gap);
          const segments = Math.max(1, Math.floor(barH / 3));
          for (let s = 0; s < segments; s += 1) {
            const segY = h - (s + 1) * 3;
            const ratio = (s * 3) / h;
            ctx2d.fillStyle = ratio > 0.72 ? '#FF3B30' : ratio > 0.44 ? '#FFD60A' : '#00FF41';
            ctx2d.fillRect(x, segY, barWidth, 2);
          }

          // Classic falling white/yellow Winamp peak dot
          const peakY = Math.max(1, h - Math.round(peakCapsRef.current[i]) - 2);
          ctx2d.fillStyle = '#E5F7E8';
          ctx2d.fillRect(x, peakY, barWidth, 1.5);
        }
      }

      if (active && !prefersReducedMotion) {
        rafRef.current = window.requestAnimationFrame(drawFrame);
      }
    };

    drawFrame();

    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [isPaused, isPlaying, vizMode]);

  // Cleanup all audio resources & blob URLs on unmount
  useEffect(() => {
    return () => {
      stopTimersAndLocal(true);
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
      if (audioCtxRef.current) {
        void audioCtxRef.current.close();
        audioCtxRef.current = null;
      }
      for (const t of tracksRef.current) {
        if (t.kind === 'local') {
          URL.revokeObjectURL(t.objectUrl);
        }
      }
    };
  }, [stopTimersAndLocal]);

  const handleContextMenu = (event: React.MouseEvent<HTMLDivElement>) => {
    if (event.shiftKey) return;
    event.preventDefault();
    event.stopPropagation();
    openMenu(event.clientX, event.clientY, [
      {
        id: 'winamp-play-pause',
        label: isPlaying && !isPaused ? 'Pause' : 'Play',
        shortcut: 'Space',
        onSelect: () => {
          if (isPlaying && !isPaused) handlePause();
          else handlePlay();
        },
      },
      { id: 'winamp-stop', label: 'Stop', onSelect: handleStop },
      { id: 'winamp-prev', label: 'Previous Track', onSelect: handlePrev },
      { id: 'winamp-next', label: 'Next Track', onSelect: handleNext },
      { type: 'separator', id: 'winamp-sep-1' },
      {
        id: 'winamp-add',
        label: 'Add Local MP3 / WAV...',
        onSelect: () => fileInputRef.current?.click(),
      },
      {
        id: 'winamp-eq',
        label: 'Show Equalizer (EQ)',
        checked: showEq,
        onSelect: () => setShowEq((v) => !v),
      },
      {
        id: 'winamp-pl',
        label: 'Show Playlist (PL)',
        checked: showPlaylist,
        onSelect: () => setShowPlaylist((v) => !v),
      },
      { type: 'separator', id: 'winamp-sep-2' },
      {
        id: 'winamp-mute',
        label: winampMuted ? 'Unmute Winamp' : 'Mute Winamp',
        checked: winampMuted,
        onSelect: toggleWinampMute,
      },
      {
        id: 'winamp-mixer',
        label: 'Open OS Volume Mixer...',
        onSelect: () => openApp('volume-mixer'),
      },
    ]);
  };

  const displayTime = useMemo(() => {
    if (showRemaining) {
      return `-${formatClock(Math.max(0, currentTrack.durationSec - elapsedSec))}`;
    }
    return formatClock(elapsedSec);
  }, [currentTrack.durationSec, elapsedSec, showRemaining]);

  const statusText = isPlaying ? (isPaused ? 'PAUSED' : 'PLAY') : 'STOP';
  const balanceLabel =
    balance === 0
      ? 'CENTER'
      : balance < 0
        ? `L ${Math.round(Math.abs(balance) * 100)}%`
        : `R ${Math.round(balance * 100)}%`;

  return (
    <div
      data-xp-context="app-handled"
      onContextMenu={handleContextMenu}
      onDragOver={(e) => {
        if (Array.from(e.dataTransfer.types).includes('Files')) {
          e.preventDefault();
          setIsAudioDropOver(true);
        }
      }}
      onDragLeave={() => setIsAudioDropOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsAudioDropOver(false);
        if (e.dataTransfer.files?.length) {
          importLocalAudioFiles(e.dataTransfer.files);
        }
      }}
      className="relative flex h-full w-full flex-col overflow-hidden bg-[#1D1F26] text-[#D8DEE9] select-none"
      style={{ fontFamily: 'var(--font-mono)' }}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*,.mp3,.wav,.ogg,.flac,.m4a"
        multiple
        onChange={(e) => {
          if (e.target.files) importLocalAudioFiles(e.target.files);
          e.target.value = '';
        }}
        className="hidden"
        aria-label="Add local audio tracks"
      />

      {/* ==================== MAIN WINAMP 2.91 DECK ==================== */}
      <div
        className="border-b border-[#0E1015] bg-[#252832] p-2.5"
        style={{ boxShadow: 'inset 1px 1px 0 #484C5C, inset -1px -1px 0 #101218' }}
      >
        {/* Top LCD Cluster: Visualizer + Time + Track Info + K-ON! Chibi */}
        <div className="grid grid-cols-[106px_1fr_44px] gap-2">
          {/* Left: Status, Clickable Timer & Clickable Visualizer */}
          <div className="flex flex-col justify-between border border-[#404554] bg-[#070A0D] p-1.5">
            <div className="flex items-center justify-between gap-1 text-[10px]">
              <span className="font-bold text-[#00FF41]">{statusText}</span>
              <button
                type="button"
                onClick={() => setShowRemaining((v) => !v)}
                title="Click to toggle Elapsed / Remaining time"
                className="cursor-pointer border-0 bg-transparent p-0 font-bold tabular-nums text-[#00FF41]"
              >
                {displayTime}
              </button>
            </div>
            <canvas
              ref={canvasRef}
              width={92}
              height={32}
              onClick={() =>
                setVizMode((prev) =>
                  prev === 'spectrum' ? 'oscilloscope' : prev === 'oscilloscope' ? 'off' : 'spectrum',
                )
              }
              title="Click to switch Spectrum / Oscilloscope / Off"
              className="mt-1 h-[32px] w-[92px] cursor-pointer"
              aria-label="Winamp live audio visualizer"
            />
          </div>

          {/* Center: Scrolling Title + Bitrate / BPM / Stereo + Sliders */}
          <div className="flex min-w-0 flex-col justify-between gap-1.5">
            <div className="overflow-hidden border border-[#404554] bg-[#070A0D] px-2 py-1 text-[11px] font-bold text-[#00FF41]">
              <div className="truncate" title={`${currentTrack.artist} - ${currentTrack.title}`}>
                {String(trackIndex + 1).padStart(2, '0')}. {currentTrack.title}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-1 text-[9px]">
              <div className="flex items-center gap-1">
                <span className="border border-[#3D4250] bg-[#12141A] px-1 py-0.5 tabular-nums text-[#00FF41]">
                  {currentTrack.kind === 'local' ? 'MP3' : `${Math.round(currentTrack.bpm * playbackSpeed)} BPM`}
                </span>
                <span className="border border-[#3D4250] bg-[#12141A] px-1 py-0.5 tabular-nums text-[#00FF41]">
                  44 kHz
                </span>
              </div>
              {isEffectivelyMuted ? (
                <span className="border border-[#FF5F56] bg-[#3B1515] px-1 py-0.5 font-bold text-[#FF8B85]">
                  MUTE
                </span>
              ) : (
                <span className="font-bold tracking-wider text-[#00FF41]">STEREO</span>
              )}
            </div>

            {/* Volume & Stereo Balance Sliders */}
            <div className="grid grid-cols-2 gap-2 text-[9px] text-[#A4B0C3]">
              <label className="flex items-center gap-1">
                <span className="shrink-0 font-bold">VOL</span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(winampVolume * 100)}
                  onChange={(e) => setWinampVolume(Number(e.target.value) / 100)}
                  aria-label="Winamp volume"
                  className="h-1.5 w-full cursor-pointer accent-[#00FF41]"
                />
              </label>
              <label className="flex items-center gap-1" title={`Stereo Balance: ${balanceLabel}`}>
                <span className="shrink-0 font-bold">BAL</span>
                <input
                  type="range"
                  min={-100}
                  max={100}
                  value={Math.round(balance * 100)}
                  onChange={(e) => setBalance(Number(e.target.value) / 100)}
                  aria-label="Stereo balance"
                  className="h-1.5 w-full cursor-pointer accent-[#FFD60A]"
                />
              </label>
            </div>
          </div>

          {/* Right: Active K-ON! Chibi Avatar Badge */}
          <div
            className="flex flex-col items-center justify-center border border-[#404554] bg-[#0B1018] p-0.5"
            title={`Featuring ${currentTrack.chibiName} (Ho-Kago Tea Time)`}
          >
            <img
              src={currentTrack.chibiSprite}
              alt={`${currentTrack.chibiName} chibi`}
              width={36}
              height={36}
              style={{
                imageRendering: 'pixelated',
                transform: isPlaying && !isPaused ? 'translateY(-1px)' : 'none',
              }}
              className="h-9 w-9"
            />
            <span className="text-[8px] font-bold text-[#FFE082]">{currentTrack.chibiName}</span>
          </div>
        </div>

        {/* Seek Progress Bar */}
        <div className="mt-2 flex items-center gap-2 text-[10px]">
          <input
            type="range"
            min={0}
            max={Math.max(1, currentTrack.durationSec)}
            value={Math.min(elapsedSec, currentTrack.durationSec)}
            onChange={(e) => handleSeek(Number(e.target.value))}
            aria-label="Track seek position"
            className="h-2 w-full cursor-pointer accent-[#FFB830]"
          />
          <span className="shrink-0 tabular-nums text-[#A4B0C3]">
            {formatClock(currentTrack.durationSec)}
          </span>
        </div>

        {/* Transport Buttons + Tuning / Drawer Toggles */}
        <div className="mt-2 flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex items-center gap-1">
            {[
              { label: 'Previous track', icon: '|<', onClick: handlePrev, active: false },
              { label: 'Play', icon: '>', onClick: handlePlay, active: isPlaying && !isPaused },
              { label: 'Pause', icon: '||', onClick: handlePause, active: isPaused },
              { label: 'Stop', icon: '[]', onClick: handleStop, active: !isPlaying },
              { label: 'Next track', icon: '>|', onClick: handleNext, active: false },
              {
                label: 'Open local MP3 or WAV file',
                icon: '^',
                onClick: () => fileInputRef.current?.click(),
                active: false,
              },
            ].map((btn) => (
              <button
                key={btn.label}
                type="button"
                onClick={btn.onClick}
                aria-label={btn.label}
                title={btn.label}
                className={`flex h-6 min-w-[26px] cursor-pointer items-center justify-center border px-1.5 text-[10px] font-bold focus-visible:outline-2 focus-visible:outline-[#00FF41] ${
                  btn.active
                    ? 'border-[#00FF41] bg-[#163122] text-[#00FF41]'
                    : 'border-[#595F73] bg-[#C8CED9] text-[#14171F] hover:bg-[#DFE4EC]'
                }`}
                style={
                  btn.active
                    ? undefined
                    : { boxShadow: 'inset 1px 1px 0 #FFFFFF, inset -1px -1px 0 #6A7084' }
                }
              >
                {btn.icon}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 text-[9px]">
            <button
              type="button"
              onClick={() => setShuffle((v) => !v)}
              aria-pressed={shuffle}
              className={`cursor-pointer border px-1.5 py-0.5 font-bold ${
                shuffle
                  ? 'border-[#00FF41] bg-[#143020] text-[#00FF41]'
                  : 'border-[#4A4F60] bg-[#181B22] text-[#8E98AC]'
              }`}
            >
              SHUF
            </button>
            <button
              type="button"
              onClick={() =>
                setRepeatMode((m) => (m === 'all' ? 'one' : m === 'one' ? 'off' : 'all'))
              }
              className={`cursor-pointer border px-1.5 py-0.5 font-bold ${
                repeatMode !== 'off'
                  ? 'border-[#00FF41] bg-[#143020] text-[#00FF41]'
                  : 'border-[#4A4F60] bg-[#181B22] text-[#8E98AC]'
              }`}
            >
              {repeatMode === 'one' ? 'REP:1' : repeatMode === 'all' ? 'REP' : 'NO REP'}
            </button>
            <button
              type="button"
              onClick={() => setShowEq((v) => !v)}
              aria-pressed={showEq}
              className={`cursor-pointer border px-1.5 py-0.5 font-bold ${
                showEq
                  ? 'border-[#FFB830] bg-[#332710] text-[#FFB830]'
                  : 'border-[#4A4F60] bg-[#181B22] text-[#8E98AC]'
              }`}
            >
              EQ
            </button>
            <button
              type="button"
              onClick={() => setShowPlaylist((v) => !v)}
              aria-pressed={showPlaylist}
              className={`cursor-pointer border px-1.5 py-0.5 font-bold ${
                showPlaylist
                  ? 'border-[#FFB830] bg-[#332710] text-[#FFB830]'
                  : 'border-[#4A4F60] bg-[#181B22] text-[#8E98AC]'
              }`}
            >
              PL
            </button>
          </div>
        </div>
      </div>

      {/* ==================== 10-BAND GRAPHIC EQUALIZER & TUNING ==================== */}
      {showEq && (
        <div
          className="border-b border-[#0E1015] bg-[#20232C] px-2.5 py-2"
          style={{ boxShadow: 'inset 1px 1px 0 #3D4152' }}
        >
          <div className="mb-2 flex flex-wrap items-center justify-between gap-1.5 text-[10px]">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setEqEnabled((v) => !v)}
                aria-pressed={eqEnabled}
                className={`cursor-pointer border px-1.5 py-0.5 text-[9px] font-bold ${
                  eqEnabled
                    ? 'border-[#00FF41] bg-[#143020] text-[#00FF41]'
                    : 'border-[#4A4F60] bg-[#161920] text-[#8E98AC]'
                }`}
              >
                EQ {eqEnabled ? 'ON' : 'OFF'}
              </button>
              <select
                value={eqPresetId}
                onChange={(e) => applyEqPreset(e.target.value)}
                aria-label="Equalizer tuning preset"
                className="cursor-pointer border border-[#4A4F60] bg-[#0B0E14] px-1.5 py-0.5 text-[10px] text-[#00FF41]"
              >
                {EQ_PRESETS.map((preset) => (
                  <option key={preset.id} value={preset.id}>
                    {preset.label}
                  </option>
                ))}
                {eqPresetId === 'custom' && <option value="custom">Custom Tuning</option>}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <label className="flex items-center gap-1 text-[9px] text-[#B8C4D8]">
                <span>SPEED</span>
                <input
                  type="range"
                  min={75}
                  max={125}
                  step={1}
                  value={Math.round(playbackSpeed * 100)}
                  onChange={(e) => setPlaybackSpeed(Number(e.target.value) / 100)}
                  aria-label="Playback speed tuning"
                  className="h-1.5 w-14 cursor-pointer accent-[#FFB830]"
                />
                <span className="w-8 tabular-nums text-[#FFB830]">
                  {playbackSpeed.toFixed(2)}x
                </span>
              </label>
              <button
                type="button"
                onClick={() => applyEqPreset('flat')}
                className="cursor-pointer border border-[#4A4F60] bg-[#161920] px-1.5 py-0.5 text-[9px] text-[#C8D0DF] hover:text-white"
              >
                RESET
              </button>
            </div>
          </div>

          {/* Preamp + 10 Real BiquadFilter Sliders */}
          <div className="grid grid-cols-[36px_1fr] gap-2 border border-[#343846] bg-[#12151C] p-1.5">
            {/* Preamp */}
            <div className="flex flex-col items-center justify-between border-r border-[#2B303E] pr-1.5">
              <span className="text-[8px] font-bold text-[#FFB830]">PRE</span>
              <input
                type="range"
                min={-12}
                max={12}
                value={preampDb}
                onChange={(e) => {
                  setEqPresetId('custom');
                  setPreampDb(Number(e.target.value));
                }}
                aria-label="Preamp dB"
                className="h-14 w-3 cursor-pointer accent-[#FFB830]"
                style={{ writingMode: 'vertical-lr', direction: 'rtl' }}
              />
              <span className="text-[8px] tabular-nums text-[#9AA5B8]">
                {preampDb > 0 ? `+${preampDb}` : preampDb}
              </span>
            </div>

            {/* 10 Frequency Bands */}
            <div className="grid grid-cols-10 gap-0.5">
              {EQ_FREQUENCIES.map((band, idx) => {
                const val = eqBands[idx] ?? 0;
                return (
                  <div key={band.hz} className="flex flex-col items-center justify-between">
                    <span className="text-[8px] tabular-nums text-[#00FF41]">
                      {val > 0 ? `+${val}` : val}
                    </span>
                    <input
                      type="range"
                      min={-12}
                      max={12}
                      value={val}
                      onChange={(e) => handleUpdateBand(idx, Number(e.target.value))}
                      aria-label={`Equalizer ${band.label} Hz`}
                      className="h-14 w-3 cursor-pointer accent-[#00FF41]"
                      style={{ writingMode: 'vertical-lr', direction: 'rtl' }}
                    />
                    <span className="text-[8px] text-[#8E98AC]">{band.label}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ==================== INTERACTIVE K-ON! PLAYLIST ==================== */}
      {showPlaylist && (
        <div className="flex min-h-0 flex-1 flex-col bg-[#0B0E13] p-2">
          <div className="mb-1 flex items-center justify-between gap-2 border-b border-[#252A36] pb-1 text-[9px] text-[#9EB0CC]">
            <span className="font-bold tracking-wider">K-ON! HTT PLAYLIST ({tracks.length})</span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="cursor-pointer border border-[#3E4658] bg-[#181C26] px-1.5 py-0.5 text-[9px] font-bold text-[#00FF41] hover:border-[#00FF41]"
              >
                + Add MP3/WAV
              </button>
            </div>
          </div>

          <ul
            className="xp-scrollbar flex-1 space-y-0.5 overflow-y-auto pr-0.5 text-[11px]"
            role="listbox"
            aria-label="Winamp K-ON playlist"
          >
            {tracks.map((track, idx) => {
              const selected = idx === trackIndex;
              return (
                <li key={track.id} className="flex items-center gap-1">
                  <button
                    type="button"
                    role="option"
                    aria-selected={selected}
                    onClick={() => startPlayback(idx, 0)}
                    className={`flex min-w-0 flex-1 cursor-pointer items-center justify-between gap-2 px-1.5 py-1 text-left focus-visible:outline-2 focus-visible:outline-[#00FF41] ${
                      selected
                        ? 'bg-[#0E3F8F] font-bold text-[#FFFFFF]'
                        : 'bg-transparent text-[#00FF41] hover:bg-[#19202D]'
                    }`}
                  >
                    <span className="truncate">
                      {selected && isPlaying && !isPaused ? '> ' : ''}
                      {String(idx + 1).padStart(2, '0')}. {track.title}
                    </span>
                    <span className="shrink-0 tabular-nums text-[10px] opacity-90">
                      {formatClock(track.durationSec)}
                    </span>
                  </button>
                  {track.kind === 'local' && (
                    <button
                      type="button"
                      onClick={() => handleRemoveTrack(track.id, idx)}
                      aria-label={`Remove ${track.title}`}
                      className="cursor-pointer border border-[#423035] bg-[#241519] px-1 text-[9px] text-[#FF8B85] hover:bg-[#3A1E24]"
                    >
                      X
                    </button>
                  )}
                </li>
              );
            })}
          </ul>

          <div className="mt-1 flex items-center justify-between border-t border-[#202632] pt-1 text-[9px] text-[#7D8AA2]">
            <span>Drop local .mp3/.wav files here to play with live 10-band EQ</span>
            <span>{balanceLabel}</span>
          </div>
        </div>
      )}

      {isAudioDropOver && (
        <div className="pointer-events-none absolute inset-2 flex items-center justify-center border-2 border-dashed border-[#00FF41] bg-[#070A0D]/90 text-center text-[12px] font-bold text-[#00FF41]">
          Drop MP3 / WAV / OGG files to add to Winamp K-ON! Playlist
        </div>
      )}
    </div>
  );
}

export default WinampApp;
