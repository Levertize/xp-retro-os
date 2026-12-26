import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { AppComponentProps } from '../registryComponents';
import { useSystemStore } from '../../stores/useSystemStore';
import { useWindowStore } from '../../stores/useWindowStore';
import { useContextMenuStore } from '../../stores/useContextMenuStore';

interface SynthTrack {
  id: string;
  number: string;
  title: string;
  durationSec: number;
  durationLabel: string;
  bpm: number;
  leadType: OscillatorType;
  bassType: OscillatorType;
  leadNotes: number[];
  bassNotes: number[];
  arpNotes: number[];
}

const TRACKS: ReadonlyArray<SynthTrack> = [
  {
    id: 'bliss-chiptune',
    number: '01',
    title: 'Bliss Chiptune',
    durationSec: 80,
    durationLabel: '01:20',
    bpm: 128,
    leadType: 'square',
    bassType: 'triangle',
    leadNotes: [523.25, 659.25, 783.99, 1046.5, 987.77, 783.99, 659.25, 587.33, 523.25, 659.25, 880, 783.99, 698.46, 659.25, 587.33, 0],
    bassNotes: [130.81, 130.81, 196.0, 196.0, 174.61, 174.61, 196.0, 196.0, 130.81, 130.81, 220.0, 220.0, 174.61, 174.61, 196.0, 146.83],
    arpNotes: [261.63, 329.63, 392.0, 523.25],
  },
  {
    id: 'luna-midnight',
    number: '02',
    title: 'Luna Midnight Synth',
    durationSec: 96,
    durationLabel: '01:36',
    bpm: 108,
    leadType: 'sawtooth',
    bassType: 'sine',
    leadNotes: [440, 0, 523.25, 587.33, 659.25, 0, 587.33, 523.25, 392, 0, 493.88, 523.25, 587.33, 523.25, 493.88, 440],
    bassNotes: [110, 110, 110, 110, 87.31, 87.31, 87.31, 87.31, 98, 98, 98, 98, 82.41, 82.41, 98, 110],
    arpNotes: [220, 261.63, 329.63, 392],
  },
  {
    id: 'dialup-lofi',
    number: '03',
    title: 'Dial-Up Lo-Fi',
    durationSec: 72,
    durationLabel: '01:12',
    bpm: 92,
    leadType: 'triangle',
    bassType: 'sine',
    leadNotes: [349.23, 440, 523.25, 0, 659.25, 587.33, 523.25, 0, 392, 493.88, 587.33, 0, 523.25, 440, 392, 0],
    bassNotes: [174.61, 0, 174.61, 130.81, 146.83, 0, 146.83, 110, 196, 0, 196, 146.83, 130.81, 0, 130.81, 98],
    arpNotes: [261.63, 349.23, 440, 523.25],
  },
  {
    id: 'pentium-pulse',
    number: '04',
    title: 'Pentium Pulse',
    durationSec: 88,
    durationLabel: '01:28',
    bpm: 138,
    leadType: 'square',
    bassType: 'sawtooth',
    leadNotes: [587.33, 698.46, 880, 1174.66, 1046.5, 880, 783.99, 698.46, 659.25, 783.99, 987.77, 880, 783.99, 698.46, 659.25, 587.33],
    bassNotes: [146.83, 293.66, 146.83, 293.66, 116.54, 233.08, 130.81, 261.63, 146.83, 293.66, 110, 220, 116.54, 233.08, 130.81, 146.83],
    arpNotes: [293.66, 349.23, 440, 587.33],
  },
];

function formatClock(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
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

  const [trackIndex, setTrackIndex] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [elapsedSec, setElapsedSec] = useState<number>(0);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const masterGainRef = useRef<GainNode | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const noiseBufferRef = useRef<AudioBuffer | null>(null);
  const stepTimerRef = useRef<number | null>(null);
  const elapsedTimerRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const stepIndexRef = useRef<number>(0);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const peaksRef = useRef<number[]>(Array(16).fill(0));

  const currentTrack = TRACKS[trackIndex];
  const isEffectivelyMuted = globalMuted || winampMuted;

  const computeEffectiveGain = useCallback(() => {
    if (globalMuted || winampMuted) return 0;
    return Math.max(0, Math.min(1, globalVolume * winampVolume)) * 0.24;
  }, [globalMuted, globalVolume, winampMuted, winampVolume]);

  const ensureAudioGraph = useCallback((): AudioContext | null => {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;

    if (!audioCtxRef.current) {
      const ctx = new AudioCtx();
      const masterGain = ctx.createGain();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      analyser.smoothingTimeConstant = 0.72;

      masterGain.gain.value = computeEffectiveGain();
      masterGain.connect(analyser);
      analyser.connect(ctx.destination);

      // Short white noise buffer for retro hi-hat ticks
      const length = Math.floor(ctx.sampleRate * 0.04);
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const channel = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        channel[i] = (Math.random() * 2 - 1) * (1 - i / length);
      }

      audioCtxRef.current = ctx;
      masterGainRef.current = masterGain;
      analyserRef.current = analyser;
      noiseBufferRef.current = buffer;
    }

    if (audioCtxRef.current.state === 'suspended') {
      audioCtxRef.current.resume().catch(() => {
        // Ignore browser autoplay restrictions before user gesture.
      });
    }

    return audioCtxRef.current;
  }, [computeEffectiveGain]);

  // Sync volume & mute live
  useEffect(() => {
    const gainNode = masterGainRef.current;
    const ctx = audioCtxRef.current;
    if (gainNode && ctx) {
      gainNode.gain.setTargetAtTime(computeEffectiveGain(), ctx.currentTime, 0.02);
    }
  }, [computeEffectiveGain]);

  const clearSequencerTimers = useCallback(() => {
    if (stepTimerRef.current !== null) {
      window.clearInterval(stepTimerRef.current);
      stepTimerRef.current = null;
    }
    if (elapsedTimerRef.current !== null) {
      window.clearInterval(elapsedTimerRef.current);
      elapsedTimerRef.current = null;
    }
  }, []);

  const triggerStep = useCallback((track: SynthTrack, step: number) => {
    const ctx = audioCtxRef.current;
    const master = masterGainRef.current;
    if (!ctx || !master) return;

    const now = ctx.currentTime;
    const stepDur = 60 / track.bpm / 2;

    const leadFreq = track.leadNotes[step % track.leadNotes.length];
    if (leadFreq > 0) {
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = track.leadType;
      osc.frequency.setValueAtTime(leadFreq, now);

      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.32, now + 0.012);
      env.gain.exponentialRampToValueAtTime(0.0001, now + stepDur * 0.9);

      osc.connect(env);
      env.connect(master);
      osc.start(now);
      osc.stop(now + stepDur);
    }

    const bassFreq = track.bassNotes[step % track.bassNotes.length];
    if (bassFreq > 0) {
      const bassOsc = ctx.createOscillator();
      const bassEnv = ctx.createGain();
      bassOsc.type = track.bassType;
      bassOsc.frequency.setValueAtTime(bassFreq, now);

      bassEnv.gain.setValueAtTime(0.0001, now);
      bassEnv.gain.linearRampToValueAtTime(0.38, now + 0.01);
      bassEnv.gain.exponentialRampToValueAtTime(0.0001, now + stepDur * 0.95);

      bassOsc.connect(bassEnv);
      bassEnv.connect(master);
      bassOsc.start(now);
      bassOsc.stop(now + stepDur);
    }

    // Subtle arpeggio sparkle on off-beats
    if (step % 2 === 1) {
      const arpFreq = track.arpNotes[Math.floor(step / 2) % track.arpNotes.length];
      const arpOsc = ctx.createOscillator();
      const arpEnv = ctx.createGain();
      arpOsc.type = 'triangle';
      arpOsc.frequency.setValueAtTime(arpFreq, now);

      arpEnv.gain.setValueAtTime(0.0001, now);
      arpEnv.gain.linearRampToValueAtTime(0.14, now + 0.008);
      arpEnv.gain.exponentialRampToValueAtTime(0.0001, now + stepDur * 0.65);

      arpOsc.connect(arpEnv);
      arpEnv.connect(master);
      arpOsc.start(now);
      arpOsc.stop(now + stepDur * 0.7);
    }

    // Crisp hi-hat pulse
    if (noiseBufferRef.current && step % 2 === 0) {
      const noise = ctx.createBufferSource();
      noise.buffer = noiseBufferRef.current;
      const filter = ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.value = 5200;
      const noiseEnv = ctx.createGain();
      noiseEnv.gain.setValueAtTime(0.14, now);
      noiseEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.035);

      noise.connect(filter);
      filter.connect(noiseEnv);
      noiseEnv.connect(master);
      noise.start(now);
    }
  }, []);

  // Run synth sequencer loop when playing
  useEffect(() => {
    clearSequencerTimers();
    if (!isPlaying) return;

    const ctx = ensureAudioGraph();
    if (!ctx) return;

    const stepMs = Math.round((60 / currentTrack.bpm / 2) * 1000);
    triggerStep(currentTrack, stepIndexRef.current);
    stepIndexRef.current += 1;

    stepTimerRef.current = window.setInterval(() => {
      triggerStep(currentTrack, stepIndexRef.current);
      stepIndexRef.current += 1;
    }, stepMs);

    elapsedTimerRef.current = window.setInterval(() => {
      setElapsedSec((prev) => {
        if (prev + 1 >= currentTrack.durationSec) {
          setTrackIndex((idx) => (idx + 1) % TRACKS.length);
          stepIndexRef.current = 0;
          return 0;
        }
        return prev + 1;
      });
    }, 1000);

    return clearSequencerTimers;
  }, [clearSequencerTimers, currentTrack, ensureAudioGraph, isPlaying, triggerStep]);

  // Spectrum Visualizer Canvas Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx2d = canvas.getContext('2d');
    if (!ctx2d) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const barCount = 16;
    const freqData = new Uint8Array(32);

    const drawBars = (levels: number[]) => {
      const w = canvas.width;
      const h = canvas.height;
      ctx2d.fillStyle = '#060A08';
      ctx2d.fillRect(0, 0, w, h);

      const gap = 2;
      const barWidth = Math.floor((w - gap * (barCount - 1)) / barCount);

      for (let i = 0; i < barCount; i++) {
        const level = Math.max(0, Math.min(1, levels[i] ?? 0));
        const segments = Math.round(level * 10);
        const x = i * (barWidth + gap);

        for (let seg = 0; seg < segments; seg++) {
          const y = h - (seg + 1) * 3;
          ctx2d.fillStyle =
            seg >= 8 ? '#FF2E2E' : seg >= 6 ? '#FFE135' : '#00FF41';
          ctx2d.fillRect(x, y, barWidth, 2);
        }

        if (level > peaksRef.current[i]) {
          peaksRef.current[i] = level;
        } else {
          peaksRef.current[i] = Math.max(0, peaksRef.current[i] - 0.035);
        }

        if (peaksRef.current[i] > 0.05) {
          const peakY = Math.max(1, h - Math.round(peaksRef.current[i] * 10) * 3 - 2);
          ctx2d.fillStyle = '#B8FFD0';
          ctx2d.fillRect(x, peakY, barWidth, 1.5);
        }
      }
    };

    if (prefersReduced) {
      const staticLevels = isPlaying
        ? Array.from({ length: barCount }, (_, i) => 0.28 + ((i * 7) % 5) * 0.12)
        : Array(barCount).fill(0);
      drawBars(staticLevels);
      return;
    }

    let active = true;
    const render = () => {
      if (!active) return;
      const analyser = analyserRef.current;

      if (isPlaying && analyser) {
        analyser.getByteFrequencyData(freqData);
        const levels = Array.from({ length: barCount }, (_, i) => {
          const raw = freqData[i] ?? 0;
          return Math.min(1, (raw / 210) * (isEffectivelyMuted ? 0.15 : 1.15));
        });
        drawBars(levels);
        rafRef.current = window.requestAnimationFrame(render);
      } else {
        const anyPeak = peaksRef.current.some((p) => p > 0.02);
        drawBars(Array(barCount).fill(0));
        if (anyPeak) {
          rafRef.current = window.requestAnimationFrame(render);
        }
      }
    };

    rafRef.current = window.requestAnimationFrame(render);
    return () => {
      active = false;
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [isEffectivelyMuted, isPlaying]);

  // Strict cleanup on unmount
  useEffect(() => {
    return () => {
      clearSequencerTimers();
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
      try {
        masterGainRef.current?.disconnect();
        analyserRef.current?.disconnect();
        if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
          void audioCtxRef.current.close();
        }
      } catch {
        // Ignore disconnect errors during teardown.
      }
      audioCtxRef.current = null;
      masterGainRef.current = null;
      analyserRef.current = null;
    };
  }, [clearSequencerTimers]);

  const handlePlay = useCallback(() => {
    ensureAudioGraph();
    setIsPaused(false);
    setIsPlaying(true);
  }, [ensureAudioGraph]);

  const handlePause = useCallback(() => {
    if (isPlaying) {
      setIsPlaying(false);
      setIsPaused(true);
    } else if (isPaused) {
      ensureAudioGraph();
      setIsPaused(false);
      setIsPlaying(true);
    }
  }, [ensureAudioGraph, isPaused, isPlaying]);

  const handleTogglePlayPause = useCallback(() => {
    if (isPlaying) {
      setIsPlaying(false);
      setIsPaused(true);
    } else {
      ensureAudioGraph();
      setIsPaused(false);
      setIsPlaying(true);
    }
  }, [ensureAudioGraph, isPlaying]);

  const handleStop = useCallback(() => {
    setIsPlaying(false);
    setIsPaused(false);
    setElapsedSec(0);
    stepIndexRef.current = 0;
  }, []);

  const selectTrack = useCallback(
    (nextIdx: number, autoPlay: boolean) => {
      const wrapped = (nextIdx + TRACKS.length) % TRACKS.length;
      setTrackIndex(wrapped);
      setElapsedSec(0);
      stepIndexRef.current = 0;
      if (autoPlay) {
        ensureAudioGraph();
        setIsPaused(false);
        setIsPlaying(true);
      }
    },
    [ensureAudioGraph],
  );

  // Spacebar Play/Pause shortcut when Winamp window is active
  useEffect(() => {
    if (!isActiveWindow) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.code !== 'Space' && event.key !== ' ') return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }
      event.preventDefault();
      handleTogglePlayPause();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleTogglePlayPause, isActiveWindow]);

  const handleContextMenu = (event: React.MouseEvent<HTMLDivElement>) => {
    if (event.shiftKey) return;
    event.preventDefault();
    event.stopPropagation();
    openMenu(event.clientX, event.clientY, [
      {
        id: 'winamp-play-pause',
        label: isPlaying ? 'Pause' : 'Play',
        shortcut: 'Space',
        onSelect: handleTogglePlayPause,
      },
      {
        id: 'winamp-stop',
        label: 'Stop',
        onSelect: handleStop,
      },
      {
        id: 'winamp-prev',
        label: 'Previous Track',
        onSelect: () => selectTrack(trackIndex - 1, isPlaying),
      },
      {
        id: 'winamp-next',
        label: 'Next Track',
        onSelect: () => selectTrack(trackIndex + 1, isPlaying),
      },
      { type: 'separator', id: 'winamp-sep-1' },
      {
        id: 'winamp-mute',
        label: 'Mute Winamp',
        checked: winampMuted,
        onSelect: toggleWinampMute,
      },
      {
        id: 'winamp-mixer',
        label: 'Open Volume Mixer...',
        onSelect: () => openApp('volume-mixer'),
      },
    ]);
  };

  return (
    <div
      data-xp-context="app-handled"
      onContextMenu={handleContextMenu}
      className="flex h-full w-full flex-col bg-[#23252C] text-[#D8DCE6] select-none"
      style={{ fontFamily: 'var(--font-mono)' }}
    >
      {/* Main Winamp Deck */}
      <div
        className="flex flex-col gap-1.5 bg-[#2A2D36] p-2"
        style={{
          borderTop: '1px solid #565B6B',
          borderLeft: '1px solid #484D5B',
          borderRight: '1px solid #14161B',
          borderBottom: '1px solid #14161B',
        }}
      >
        {/* Top LCD + Visualizer Row */}
        <div className="grid grid-cols-[120px_1fr] gap-2">
          {/* Left Timer & Spectrum Box */}
          <div
            className="flex flex-col justify-between bg-[#060A08] p-1.5"
            style={{
              borderTop: '1px solid #12141A',
              borderLeft: '1px solid #12141A',
              borderRight: '1px solid #4F5463',
              borderBottom: '1px solid #4F5463',
            }}
          >
            <div className="flex items-center justify-between text-[13px] font-bold leading-none text-[#00FF41]">
              <span className="text-[9px] text-[#5EE881]">
                {isPlaying ? 'PLAY' : isPaused ? 'PAUS' : 'STOP'}
              </span>
              <span className="tabular-nums">{formatClock(elapsedSec)}</span>
            </div>
            <canvas
              ref={canvasRef}
              width={106}
              height={32}
              className="mt-1 block h-[32px] w-full"
              aria-label="Audio spectrum analyzer"
            />
          </div>

          {/* Right Track Marquee + Bitrate + Volume */}
          <div className="flex min-w-0 flex-col justify-between gap-1.5">
            <div
              className="truncate bg-[#08100B] px-2 py-1 text-[11px] font-bold text-[#00FF41]"
              style={{
                borderTop: '1px solid #111318',
                borderLeft: '1px solid #111318',
                borderRight: '1px solid #4B505E',
                borderBottom: '1px solid #4B505E',
              }}
              title={`${currentTrack.number}. ${currentTrack.title} - ${currentTrack.durationLabel}`}
            >
              {currentTrack.number}. {currentTrack.title} - {currentTrack.durationLabel}
            </div>

            <div className="flex items-center justify-between gap-1 text-[9px]">
              <div className="flex items-center gap-1">
                <span className="border border-[#434857] bg-[#13171D] px-1 py-0.5 text-[#00FF41]">
                  128
                </span>
                <span className="text-[#9BA3B5]">kbps</span>
                <span className="border border-[#434857] bg-[#13171D] px-1 py-0.5 text-[#00FF41]">
                  44
                </span>
                <span className="text-[#9BA3B5]">kHz</span>
              </div>
              <span className="font-bold text-[#00FF41]">STEREO</span>
            </div>

            <div className="flex items-center gap-1.5 text-[9px] text-[#B4BCCF]">
              <label htmlFor="winamp-vol" className="shrink-0">
                VOL
              </label>
              <input
                id="winamp-vol"
                type="range"
                min={0}
                max={100}
                value={Math.round(winampVolume * 100)}
                onChange={(e) => setWinampVolume(Number(e.target.value) / 100)}
                aria-label="Winamp volume"
                className="h-1.5 flex-1 accent-[#00FF41]"
              />
              {isEffectivelyMuted && (
                <button
                  type="button"
                  onClick={() => {
                    if (!globalMuted) toggleWinampMute();
                  }}
                  title={globalMuted ? 'Master audio is muted' : 'Click to unmute Winamp'}
                  className="border-0 bg-transparent p-0 text-[9px] font-bold text-[#FF6B57]"
                >
                  MUTE
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Seek Bar */}
        <div className="flex items-center gap-2">
          <input
            type="range"
            min={0}
            max={currentTrack.durationSec}
            value={elapsedSec}
            onChange={(e) => {
              const sec = Number(e.target.value);
              setElapsedSec(sec);
              stepIndexRef.current = Math.floor(sec * 2);
            }}
            aria-label="Track seek position"
            className="h-2 flex-1 accent-[#F5A623]"
          />
          <span className="tabular-nums text-[10px] text-[#9BA3B5]">
            {currentTrack.durationLabel}
          </span>
        </div>

        {/* Classic Tactile Silver Transport Buttons */}
        <div className="flex items-center justify-between gap-1 pt-0.5">
          <div className="flex items-center gap-1">
            {[
              {
                label: 'Previous Track',
                onClick: () => selectTrack(trackIndex - 1, isPlaying),
                glyph: (
                  <svg viewBox="0 0 12 12" width={11} height={11} aria-hidden="true">
                    <rect x="1.5" y="2" width="1.8" height="8" fill="#1F2430" />
                    <path d="M10.5 2L4 6l6.5 4z" fill="#1F2430" />
                  </svg>
                ),
              },
              {
                label: 'Play',
                active: isPlaying,
                onClick: handlePlay,
                glyph: (
                  <svg viewBox="0 0 12 12" width={11} height={11} aria-hidden="true">
                    <path d="M2.5 1.8L10.5 6 2.5 10.2z" fill={isPlaying ? '#0D7A2A' : '#1F2430'} />
                  </svg>
                ),
              },
              {
                label: 'Pause',
                active: isPaused,
                onClick: handlePause,
                glyph: (
                  <svg viewBox="0 0 12 12" width={11} height={11} aria-hidden="true">
                    <rect x="2.5" y="2" width="2.4" height="8" fill="#1F2430" />
                    <rect x="7.1" y="2" width="2.4" height="8" fill="#1F2430" />
                  </svg>
                ),
              },
              {
                label: 'Stop',
                onClick: handleStop,
                glyph: (
                  <svg viewBox="0 0 12 12" width={11} height={11} aria-hidden="true">
                    <rect x="2.4" y="2.4" width="7.2" height="7.2" fill="#1F2430" />
                  </svg>
                ),
              },
              {
                label: 'Next Track',
                onClick: () => selectTrack(trackIndex + 1, isPlaying),
                glyph: (
                  <svg viewBox="0 0 12 12" width={11} height={11} aria-hidden="true">
                    <path d="M1.5 2L8 6l-6.5 4z" fill="#1F2430" />
                    <rect x="8.7" y="2" width="1.8" height="8" fill="#1F2430" />
                  </svg>
                ),
              },
            ].map((btn) => (
              <button
                key={btn.label}
                type="button"
                aria-label={btn.label}
                title={btn.label}
                onClick={btn.onClick}
                className="flex h-[22px] w-[28px] items-center justify-center rounded-[2px]"
                style={{
                  background: btn.active
                    ? 'linear-gradient(180deg, #A9B2C2 0%, #D0D6E2 100%)'
                    : 'linear-gradient(180deg, #E3E7F0 0%, #B4BCCB 55%, #8D95A6 100%)',
                  borderTop: btn.active ? '1px solid #454A57' : '1px solid #FFFFFF',
                  borderLeft: btn.active ? '1px solid #454A57' : '1px solid #FFFFFF',
                  borderRight: btn.active ? '1px solid #FFFFFF' : '1px solid #3A3F4B',
                  borderBottom: btn.active ? '1px solid #FFFFFF' : '1px solid #3A3F4B',
                }}
              >
                {btn.glyph}
              </button>
            ))}
          </div>

          <span className="text-[9px] font-bold tracking-wider text-[#F5A623]">
            WINAMP 2.91
          </span>
        </div>
      </div>

      {/* Attached Classic Dark Playlist Editor */}
      <div className="flex flex-1 flex-col overflow-hidden bg-[#1A1C22] p-1.5">
        <div className="mb-1 flex items-center justify-between px-1 text-[9px] font-bold tracking-wider text-[#9FA8BC]">
          <span>WINAMP PLAYLIST</span>
          <span>{TRACKS.length} TRACKS</span>
        </div>
        <div
          className="xp-scrollbar flex-1 overflow-y-auto bg-[#080B10] p-1"
          style={{
            borderTop: '1px solid #0E1015',
            borderLeft: '1px solid #0E1015',
            borderRight: '1px solid #3F4452',
            borderBottom: '1px solid #3F4452',
          }}
          role="listbox"
          aria-label="Winamp playlist tracks"
        >
          {TRACKS.map((track, idx) => {
            const isSelected = idx === trackIndex;
            return (
              <button
                key={track.id}
                type="button"
                role="option"
                aria-selected={isSelected}
                onClick={() => selectTrack(idx, true)}
                className={`flex w-full items-center justify-between px-1.5 py-0.5 text-left text-[11px] leading-[17px] ${
                  isSelected
                    ? 'bg-[#0C2F7A] font-bold text-[#FFFFFF]'
                    : 'text-[#00E03A] hover:bg-[#142033]'
                }`}
              >
                <span className="truncate">
                  {track.number}. {track.title}
                </span>
                <span className="tabular-nums ml-2 shrink-0">
                  {track.durationLabel}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default WinampApp;
