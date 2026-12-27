import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  formatBytes,
  formatTimecode,
  VLC_EQ_BANDS,
  VLC_EQ_PRESETS,
  type VlcAspectRatio,
  type VlcEqPresetId,
  type VlcVideoEffects,
  type VlcVideoItem,
  type VlcZoomMode,
} from './vlcData';

export type VlcActiveDrawer =
  | null
  | 'equalizer'
  | 'effects'
  | 'subtitle'
  | 'media-info'
  | 'jump-time';

export interface VlcSubtitleState {
  name: string | null;
  url: string | null;
  enabled: boolean;
  fontSize: 'sm' | 'md' | 'lg';
  delaySec: number;
  cueCount: number;
}

export interface VlcDrawersProps {
  activeDrawer: VlcActiveDrawer;
  onClose: () => void;
  eqEnabled: boolean;
  eqPreset: string;
  eqPreamp: number;
  eqBands: number[];
  onEqChange: (next: {
    enabled?: boolean;
    preset?: string;
    preamp?: number;
    bands?: number[];
  }) => void;
  getAudioLevel?: () => number;
  effects: VlcVideoEffects;
  onEffectsChange: (next: Partial<VlcVideoEffects>) => void;
  onResetEffects: () => void;
  subtitle: VlcSubtitleState;
  onLoadSubtitleFile: (file: File) => void;
  onSubtitleChange: (next: Partial<VlcSubtitleState>) => void;
  onClearSubtitle: () => void;
  currentVideo: VlcVideoItem | null;
  liveMeta: { width: number; height: number; durationSec: number };
  currentTime: number;
  onJumpToTime: (sec: number) => void;
}

const DRAWER_TITLES: Record<Exclude<VlcActiveDrawer, null>, { title: string; badge: string }> = {
  equalizer: { title: '10-Band Equalizer', badge: 'Audio DSP' },
  effects: { title: 'Video Adjustments', badge: 'Ctrl+E' },
  subtitle: { title: 'Subtitle Track', badge: 'SRT / VTT' },
  'media-info': { title: 'Media Information', badge: 'Ctrl+J' },
  'jump-time': { title: 'Go to Time', badge: 'Ctrl+T' },
};

const PRESET_LIST = Object.values(VLC_EQ_PRESETS);

const ROTATE_OPTIONS: ReadonlyArray<0 | 90 | 180 | 270> = [0, 90, 180, 270];

const ASPECT_OPTIONS: ReadonlyArray<{ id: VlcAspectRatio; label: string }> = [
  { id: 'default', label: 'Default' },
  { id: '16:9', label: '16:9' },
  { id: '4:3', label: '4:3' },
  { id: '21:9', label: '21:9' },
  { id: 'fill', label: 'Fill' },
];

const ZOOM_OPTIONS: ReadonlyArray<{ id: VlcZoomMode; label: string }> = [
  { id: 'fit', label: 'Fit' },
  { id: '1:1', label: '1:1' },
  { id: '1.25x', label: '1.25x' },
  { id: '1.5x', label: '1.5x' },
];

const SUBTITLE_SIZE_OPTIONS: ReadonlyArray<{ id: 'sm' | 'md' | 'lg'; label: string }> = [
  { id: 'sm', label: 'S' },
  { id: 'md', label: 'M' },
  { id: 'lg', label: 'L' },
];

function formatDb(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  if (rounded > 0) return `+${rounded.toFixed(1)}`;
  if (rounded < 0) return rounded.toFixed(1);
  return '0.0';
}

function formatDelaySec(delaySec: number): string {
  const rounded = Math.round(delaySec * 10) / 10;
  if (rounded > 0) return `+${rounded.toFixed(1)}s`;
  return `${rounded.toFixed(1)}s`;
}

function computeAspectLabel(width: number, height: number): string {
  if (width <= 0 || height <= 0) return 'Unknown';
  const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
  const d = gcd(Math.round(width), Math.round(height));
  const rw = Math.round(width / d);
  const rh = Math.round(height / d);
  if (rw <= 32 && rh <= 32) {
    return `${rw}:${rh}`;
  }
  return `${(width / height).toFixed(2)}:1`;
}

function formatEstimatedBitrate(sizeBytes: number, durationSec: number): string {
  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0 || !Number.isFinite(durationSec) || durationSec <= 0) {
    return 'Unavailable';
  }
  const bitsPerSec = (sizeBytes * 8) / durationSec;
  if (bitsPerSec >= 1_000_000) {
    return `${(bitsPerSec / 1_000_000).toFixed(2)} Mbps`;
  }
  return `${Math.round(bitsPerSec / 1000)} kbps`;
}

function parseTimeInput(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (/^\d+(\.\d+)?$/.test(trimmed)) {
    const val = Number(trimmed);
    return Number.isFinite(val) && val >= 0 ? val : null;
  }

  const parts = trimmed.split(':');
  if (parts.length !== 2 && parts.length !== 3) return null;
  if (parts.some((p) => !/^\d+(\.\d+)?$/.test(p))) return null;

  const nums = parts.map(Number);
  if (nums.some((n) => !Number.isFinite(n) || n < 0)) return null;

  if (nums.length === 2) {
    const [m, s] = nums;
    if (s >= 60) return null;
    return m * 60 + s;
  }

  const [h, m, s] = nums;
  if (m >= 60 || s >= 60) return null;
  return h * 3600 + m * 60 + s;
}

export const VlcDrawers: React.FC<VlcDrawersProps> = ({
  activeDrawer,
  onClose,
  eqEnabled,
  eqPreset,
  eqPreamp,
  eqBands,
  onEqChange,
  getAudioLevel,
  effects,
  onEffectsChange,
  onResetEffects,
  subtitle,
  onLoadSubtitleFile,
  onSubtitleChange,
  onClearSubtitle,
  currentVideo,
  liveMeta,
  currentTime,
  onJumpToTime,
}) => {
  const [meterLevel, setMeterLevel] = useState(0);
  const [jumpInput, setJumpInput] = useState('');
  const [jumpError, setJumpError] = useState<string | null>(null);
  const subtitleInputRef = useRef<HTMLInputElement | null>(null);
  const jumpInputRef = useRef<HTMLInputElement | null>(null);

  // Close on Escape ONLY while a drawer is open
  useEffect(() => {
    if (!activeDrawer) return undefined;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [activeDrawer, onClose]);

  // Lightweight output meter polling ONLY while equalizer drawer is open
  useEffect(() => {
    if (activeDrawer !== 'equalizer' || !getAudioLevel) {
      setMeterLevel(0);
      return undefined;
    }

    const poll = () => {
      const raw = getAudioLevel();
      const clamped = Number.isFinite(raw) ? Math.max(0, Math.min(1, raw)) : 0;
      setMeterLevel(clamped);
    };

    poll();
    const intervalId = window.setInterval(poll, 75);
    return () => {
      window.clearInterval(intervalId);
      setMeterLevel(0);
    };
  }, [activeDrawer, getAudioLevel]);

  // Sync jump-to-time input when opening the jump-time drawer
  useEffect(() => {
    if (activeDrawer === 'jump-time') {
      setJumpInput(formatTimecode(currentTime));
      setJumpError(null);
      window.setTimeout(() => {
        jumpInputRef.current?.focus();
        jumpInputRef.current?.select();
      }, 40);
    }
  }, [activeDrawer, currentTime]);

  const resolvedDuration = useMemo(() => {
    if (liveMeta.durationSec > 0) return liveMeta.durationSec;
    if (currentVideo?.durationSec && currentVideo.durationSec > 0) return currentVideo.durationSec;
    return 0;
  }, [liveMeta.durationSec, currentVideo?.durationSec]);

  const resolvedWidth = liveMeta.width > 0 ? liveMeta.width : (currentVideo?.width ?? 0);
  const resolvedHeight = liveMeta.height > 0 ? liveMeta.height : (currentVideo?.height ?? 0);

  const handlePresetChange = (presetKey: string) => {
    const preset = VLC_EQ_PRESETS[presetKey as VlcEqPresetId];
    if (!preset) return;
    onEqChange({
      enabled: presetKey === 'flat' ? eqEnabled : true,
      preset: preset.id,
      preamp: preset.preamp,
      bands: [...preset.bands],
    });
  };

  const handleBandChange = (index: number, value: number) => {
    const nextBands = VLC_EQ_BANDS.map((_, i) => (i === index ? value : (eqBands[i] ?? 0)));
    onEqChange({
      preset: 'custom',
      bands: nextBands,
    });
  };

  const handleResetEq = () => {
    const flat = VLC_EQ_PRESETS.flat;
    onEqChange({
      preset: flat.id,
      preamp: flat.preamp,
      bands: [...flat.bands],
    });
  };

  const handleSubtitleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onLoadSubtitleFile(file);
    }
    e.target.value = '';
  };

  const handleAdjustDelay = (delta: number) => {
    const nextDelay = Math.round((subtitle.delaySec + delta) * 10) / 10;
    onSubtitleChange({ delaySec: nextDelay });
  };

  const handleJumpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseTimeInput(jumpInput);
    if (parsed === null) {
      setJumpError('Enter a valid timecode like 01:30 or 00:01:30.');
      return;
    }
    if (resolvedDuration > 0 && parsed > resolvedDuration) {
      setJumpError(`Time exceeds video duration (${formatTimecode(resolvedDuration)}).`);
      return;
    }
    setJumpError(null);
    onJumpToTime(parsed);
    onClose();
  };

  const handleQuickJumpPercent = (pct: number) => {
    if (resolvedDuration <= 0) return;
    const target = Math.max(0, Math.min(resolvedDuration, resolvedDuration * pct));
    onJumpToTime(target);
    onClose();
  };

  const headerMeta = activeDrawer ? DRAWER_TITLES[activeDrawer] : null;
  const meterPercent = Math.round(meterLevel * 100);

  return (
    <AnimatePresence>
      {activeDrawer && headerMeta && (
        <div className="absolute inset-0 z-30 flex justify-end overflow-hidden">
          {/* Crisp Flat Scrim */}
          <motion.button
            type="button"
            aria-label="Close overlay panel"
            tabIndex={-1}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
            onClick={onClose}
            className="absolute inset-0 bg-[#14151A]/20 focus:outline-none"
          />

          {/* Slide-Over Panel */}
          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-labelledby="vlc-drawer-title"
            initial={{ x: 24, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: 24, opacity: 0 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 flex h-full w-full max-w-[380px] flex-col border-l border-[#E6E7EB] bg-[#FFFFFF] text-[#14151A] shadow-lg"
          >
            {/* Header */}
            <header className="flex shrink-0 items-center justify-between border-b border-[#E6E7EB] px-4 py-3">
              <div className="flex items-center gap-2 min-w-0">
                <h2
                  id="vlc-drawer-title"
                  className="truncate text-[14px] font-bold text-[#14151A]"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  {headerMeta.title}
                </h2>
                <span
                  className="shrink-0 rounded-sm bg-[#F7F7F5] px-1.5 py-0.5 text-[10px] text-[#545866] border border-[#E6E7EB]"
                  style={{ fontFamily: 'var(--font-mono)' }}
                >
                  {headerMeta.badge}
                </span>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close panel"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[#E6E7EB] bg-[#FFFFFF] text-[#545866] transition-colors duration-150 hover:border-[#14151A] hover:text-[#14151A] focus-visible:outline-2 focus-visible:outline-[#14151A]"
              >
                <svg className="h-3.5 w-3.5" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                  <path d="M3.5 3.5l7 7M10.5 3.5l-7 7" strokeLinecap="round" />
                </svg>
              </button>
            </header>

            {/* Drawer Body */}
            <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3.5">
              {/* 1. 10-Band Equalizer */}
              {activeDrawer === 'equalizer' && (
                <div className="flex flex-col gap-4">
                  {/* Top Bar: Enable + Preset + Reset */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={eqEnabled}
                      onClick={() => onEqChange({ enabled: !eqEnabled })}
                      className="inline-flex items-center gap-2 rounded-md border border-[#E6E7EB] bg-[#F7F7F5] px-2.5 py-1.5 text-[12px] font-bold text-[#14151A] transition-colors duration-150 hover:border-[#14151A] focus-visible:outline-2 focus-visible:outline-[#14151A]"
                    >
                      <span
                        className={`relative inline-flex h-4 w-7 items-center rounded-full transition-colors duration-150 ${
                          eqEnabled ? 'bg-[#C94A00]' : 'bg-[#D0D4DC]'
                        }`}
                        aria-hidden="true"
                      >
                        <span
                          className={`inline-block h-3 w-3 rounded-full bg-[#FFFFFF] transition-transform duration-150 ${
                            eqEnabled ? 'translate-x-3.5' : 'translate-x-0.5'
                          }`}
                        />
                      </span>
                      <span>{eqEnabled ? 'Enabled' : 'Bypassed'}</span>
                    </button>

                    <div className="flex items-center gap-1.5">
                      <label htmlFor="vlc-eq-preset" className="sr-only">
                        Equalizer preset
                      </label>
                      <select
                        id="vlc-eq-preset"
                        value={eqPreset in VLC_EQ_PRESETS ? eqPreset : 'custom'}
                        onChange={(e) => handlePresetChange(e.target.value)}
                        className="h-8 rounded-md border border-[#E6E7EB] bg-[#FFFFFF] px-2 text-[12px] text-[#14151A] focus:border-[#14151A] focus:outline-none"
                      >
                        {PRESET_LIST.map((preset) => (
                          <option key={preset.id} value={preset.id}>
                            {preset.label}
                          </option>
                        ))}
                        {!(eqPreset in VLC_EQ_PRESETS) && <option value="custom">Custom</option>}
                      </select>

                      <button
                        type="button"
                        onClick={handleResetEq}
                        className="h-8 rounded-md border border-[#E6E7EB] bg-[#FFFFFF] px-2.5 text-[11.5px] font-bold text-[#545866] transition-colors duration-150 hover:border-[#14151A] hover:text-[#14151A] focus-visible:outline-2 focus-visible:outline-[#14151A]"
                      >
                        Reset
                      </button>
                    </div>
                  </div>

                  {/* Live Output Level Meter (Active Only While Drawer Is Open) */}
                  <div className="rounded-md border border-[#E6E7EB] bg-[#F7F7F5] px-3 py-2">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold text-[#545866]">Output Level</span>
                      <span
                        className={`tabular-nums font-bold ${
                          meterPercent >= 80 ? 'text-[#B84200]' : 'text-[#14151A]'
                        }`}
                        style={{ fontFamily: 'var(--font-mono)' }}
                      >
                        {meterPercent}%
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#E6E7EB]">
                      <div
                        className={`h-full rounded-full transition-[width] duration-75 ease-out ${
                          meterPercent >= 80 ? 'bg-[#C94A00]' : 'bg-[#14151A]'
                        }`}
                        style={{ width: `${meterPercent}%` }}
                      />
                    </div>
                  </div>

                  {/* Preamp Slider */}
                  <div className="rounded-md border border-[#E6E7EB] bg-[#FFFFFF] p-3">
                    <div className="flex items-center justify-between text-[12px]">
                      <label htmlFor="vlc-eq-preamp" className="font-bold text-[#14151A]">
                        Preamp
                      </label>
                      <span
                        className="tabular-nums text-[11.5px] text-[#545866]"
                        style={{ fontFamily: 'var(--font-mono)' }}
                      >
                        {formatDb(eqPreamp)} dB
                      </span>
                    </div>
                    <input
                      id="vlc-eq-preamp"
                      type="range"
                      min={-12}
                      max={12}
                      step={0.5}
                      value={eqPreamp}
                      disabled={!eqEnabled}
                      onChange={(e) => onEqChange({ preamp: Number(e.target.value), preset: 'custom' })}
                      className="mt-2 h-1.5 w-full accent-[#C94A00] disabled:opacity-45"
                    />
                    <div
                      className="mt-1 flex justify-between text-[10px] text-[#545866]"
                      style={{ fontFamily: 'var(--font-mono)' }}
                    >
                      <span>-12 dB</span>
                      <span>0 dB</span>
                      <span>+12 dB</span>
                    </div>
                  </div>

                  {/* 10-Band Vertical Graphic Rack */}
                  <div className="rounded-md border border-[#E6E7EB] bg-[#FFFFFF] px-2.5 py-3">
                    <div className="mb-2 flex items-center justify-between px-1">
                      <span className="text-[11.5px] font-bold text-[#14151A]">Frequency Bands</span>
                      <span
                        className="text-[10px] text-[#545866]"
                        style={{ fontFamily: 'var(--font-mono)' }}
                      >
                        -12 to +12 dB
                      </span>
                    </div>

                    <div className="grid grid-cols-10 gap-1">
                      {VLC_EQ_BANDS.map((band, index) => {
                        const val = eqBands[index] ?? 0;
                        return (
                          <div key={band.frequency} className="flex flex-col items-center">
                            <span
                              className={`tabular-nums text-[9.5px] leading-none ${
                                val !== 0 && eqEnabled ? 'font-bold text-[#B84200]' : 'text-[#545866]'
                              }`}
                              style={{ fontFamily: 'var(--font-mono)' }}
                            >
                              {val > 0 ? `+${Math.round(val)}` : Math.round(val)}
                            </span>

                            <div className="relative my-2 flex h-28 w-6 items-center justify-center">
                              <input
                                type="range"
                                min={-12}
                                max={12}
                                step={0.5}
                                value={val}
                                disabled={!eqEnabled}
                                aria-label={`${band.label} Hz gain in decibels`}
                                onChange={(e) => handleBandChange(index, Number(e.target.value))}
                                className="h-4 w-28 -rotate-90 accent-[#14151A] disabled:opacity-40"
                              />
                            </div>

                            <span
                              className="text-[9.5px] font-bold text-[#545866]"
                              style={{ fontFamily: 'var(--font-mono)' }}
                            >
                              {band.label}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* 2. Video Adjustments & Effects */}
              {activeDrawer === 'effects' && (
                <div className="flex flex-col gap-4">
                  <div className="flex items-center justify-between">
                    <p className="text-[12px] text-[#545866]">
                      Real-time CSS filter and geometry pipeline.
                    </p>
                    <button
                      type="button"
                      onClick={onResetEffects}
                      className="shrink-0 rounded-md border border-[#E6E7EB] bg-[#FFFFFF] px-2.5 py-1 text-[11.5px] font-bold text-[#14151A] transition-colors duration-150 hover:border-[#14151A] focus-visible:outline-2 focus-visible:outline-[#14151A]"
                    >
                      Reset All
                    </button>
                  </div>

                  {/* Color & Tone Sliders */}
                  <div className="flex flex-col gap-3 rounded-md border border-[#E6E7EB] bg-[#F7F7F5] p-3">
                    <div>
                      <div className="flex justify-between text-[12px]">
                        <label htmlFor="vlc-fx-brightness" className="font-bold text-[#14151A]">
                          Brightness
                        </label>
                        <span className="tabular-nums text-[11.5px] text-[#545866]" style={{ fontFamily: 'var(--font-mono)' }}>
                          {effects.brightness}%
                        </span>
                      </div>
                      <input
                        id="vlc-fx-brightness"
                        type="range"
                        min={50}
                        max={180}
                        step={1}
                        value={effects.brightness}
                        onChange={(e) => onEffectsChange({ brightness: Number(e.target.value) })}
                        className="mt-1.5 h-1.5 w-full accent-[#14151A]"
                      />
                    </div>

                    <div>
                      <div className="flex justify-between text-[12px]">
                        <label htmlFor="vlc-fx-contrast" className="font-bold text-[#14151A]">
                          Contrast
                        </label>
                        <span className="tabular-nums text-[11.5px] text-[#545866]" style={{ fontFamily: 'var(--font-mono)' }}>
                          {effects.contrast}%
                        </span>
                      </div>
                      <input
                        id="vlc-fx-contrast"
                        type="range"
                        min={50}
                        max={180}
                        step={1}
                        value={effects.contrast}
                        onChange={(e) => onEffectsChange({ contrast: Number(e.target.value) })}
                        className="mt-1.5 h-1.5 w-full accent-[#14151A]"
                      />
                    </div>

                    <div>
                      <div className="flex justify-between text-[12px]">
                        <label htmlFor="vlc-fx-saturation" className="font-bold text-[#14151A]">
                          Saturation
                        </label>
                        <span className="tabular-nums text-[11.5px] text-[#545866]" style={{ fontFamily: 'var(--font-mono)' }}>
                          {effects.saturation}%
                        </span>
                      </div>
                      <input
                        id="vlc-fx-saturation"
                        type="range"
                        min={0}
                        max={200}
                        step={1}
                        value={effects.saturation}
                        onChange={(e) => onEffectsChange({ saturation: Number(e.target.value) })}
                        className="mt-1.5 h-1.5 w-full accent-[#14151A]"
                      />
                    </div>

                    <div>
                      <div className="flex justify-between text-[12px]">
                        <label htmlFor="vlc-fx-hue" className="font-bold text-[#14151A]">
                          Hue
                        </label>
                        <span className="tabular-nums text-[11.5px] text-[#545866]" style={{ fontFamily: 'var(--font-mono)' }}>
                          {effects.hue} deg
                        </span>
                      </div>
                      <input
                        id="vlc-fx-hue"
                        type="range"
                        min={-180}
                        max={180}
                        step={1}
                        value={effects.hue}
                        onChange={(e) => onEffectsChange({ hue: Number(e.target.value) })}
                        className="mt-1.5 h-1.5 w-full accent-[#14151A]"
                      />
                    </div>

                    <div>
                      <div className="flex justify-between text-[12px]">
                        <label htmlFor="vlc-fx-gamma" className="font-bold text-[#14151A]">
                          Gamma
                        </label>
                        <span className="tabular-nums text-[11.5px] text-[#545866]" style={{ fontFamily: 'var(--font-mono)' }}>
                          {effects.gamma.toFixed(2)}
                        </span>
                      </div>
                      <input
                        id="vlc-fx-gamma"
                        type="range"
                        min={0.5}
                        max={2.0}
                        step={0.05}
                        value={effects.gamma}
                        onChange={(e) => onEffectsChange({ gamma: Number(e.target.value) })}
                        className="mt-1.5 h-1.5 w-full accent-[#14151A]"
                      />
                    </div>
                  </div>

                  {/* Quick Color Mode Toggles */}
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      aria-pressed={effects.grayscale}
                      onClick={() => onEffectsChange({ grayscale: !effects.grayscale })}
                      className={`flex-1 rounded-md border px-3 py-1.5 text-[12px] font-bold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-[#14151A] ${
                        effects.grayscale
                          ? 'border-[#14151A] bg-[#14151A] text-[#FFFFFF]'
                          : 'border-[#E6E7EB] bg-[#FFFFFF] text-[#545866] hover:border-[#14151A] hover:text-[#14151A]'
                      }`}
                    >
                      Grayscale
                    </button>
                    <button
                      type="button"
                      aria-pressed={effects.invert}
                      onClick={() => onEffectsChange({ invert: !effects.invert })}
                      className={`flex-1 rounded-md border px-3 py-1.5 text-[12px] font-bold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-[#14151A] ${
                        effects.invert
                          ? 'border-[#14151A] bg-[#14151A] text-[#FFFFFF]'
                          : 'border-[#E6E7EB] bg-[#FFFFFF] text-[#545866] hover:border-[#14151A] hover:text-[#14151A]'
                      }`}
                    >
                      Invert
                    </button>
                  </div>

                  {/* Rotation & Flip */}
                  <div className="flex flex-col gap-2.5 rounded-md border border-[#E6E7EB] bg-[#FFFFFF] p-3">
                    <div>
                      <span className="text-[11.5px] font-bold text-[#14151A]">Rotate</span>
                      <div className="mt-1.5 grid grid-cols-4 gap-1.5">
                        {ROTATE_OPTIONS.map((deg) => {
                          const active = effects.rotate === deg;
                          return (
                            <button
                              key={deg}
                              type="button"
                              aria-pressed={active}
                              onClick={() => onEffectsChange({ rotate: deg })}
                              className={`rounded-md border py-1 text-[11.5px] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-[#14151A] ${
                                active
                                  ? 'border-[#14151A] bg-[#14151A] font-bold text-[#FFFFFF]'
                                  : 'border-[#E6E7EB] bg-[#F7F7F5] text-[#545866] hover:border-[#14151A] hover:text-[#14151A]'
                              }`}
                              style={{ fontFamily: 'var(--font-mono)' }}
                            >
                              {deg} deg
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pt-0.5">
                      <button
                        type="button"
                        aria-pressed={effects.flipH}
                        onClick={() => onEffectsChange({ flipH: !effects.flipH })}
                        className={`flex-1 rounded-md border py-1.5 text-[12px] font-bold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-[#14151A] ${
                          effects.flipH
                            ? 'border-[#C94A00] bg-[#C94A00] text-[#FFFFFF]'
                            : 'border-[#E6E7EB] bg-[#FFFFFF] text-[#545866] hover:border-[#14151A] hover:text-[#14151A]'
                        }`}
                      >
                        Flip Horizontal
                      </button>
                      <button
                        type="button"
                        aria-pressed={effects.flipV}
                        onClick={() => onEffectsChange({ flipV: !effects.flipV })}
                        className={`flex-1 rounded-md border py-1.5 text-[12px] font-bold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-[#14151A] ${
                          effects.flipV
                            ? 'border-[#C94A00] bg-[#C94A00] text-[#FFFFFF]'
                            : 'border-[#E6E7EB] bg-[#FFFFFF] text-[#545866] hover:border-[#14151A] hover:text-[#14151A]'
                        }`}
                      >
                        Flip Vertical
                      </button>
                    </div>
                  </div>

                  {/* Aspect Ratio & Zoom */}
                  <div className="flex flex-col gap-2.5 rounded-md border border-[#E6E7EB] bg-[#FFFFFF] p-3">
                    <div>
                      <span className="text-[11.5px] font-bold text-[#14151A]">Aspect Ratio</span>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {ASPECT_OPTIONS.map((opt) => {
                          const active = effects.aspectRatio === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              aria-pressed={active}
                              onClick={() => onEffectsChange({ aspectRatio: opt.id })}
                              className={`rounded-md border px-2.5 py-1 text-[11.5px] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-[#14151A] ${
                                active
                                  ? 'border-[#14151A] bg-[#14151A] font-bold text-[#FFFFFF]'
                                  : 'border-[#E6E7EB] bg-[#F7F7F5] text-[#545866] hover:border-[#14151A] hover:text-[#14151A]'
                              }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <span className="text-[11.5px] font-bold text-[#14151A]">Zoom</span>
                      <div className="mt-1.5 grid grid-cols-4 gap-1.5">
                        {ZOOM_OPTIONS.map((opt) => {
                          const active = effects.zoom === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              aria-pressed={active}
                              onClick={() => onEffectsChange({ zoom: opt.id })}
                              className={`rounded-md border py-1 text-[11.5px] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-[#14151A] ${
                                active
                                  ? 'border-[#14151A] bg-[#14151A] font-bold text-[#FFFFFF]'
                                  : 'border-[#E6E7EB] bg-[#F7F7F5] text-[#545866] hover:border-[#14151A] hover:text-[#14151A]'
                              }`}
                              style={{ fontFamily: 'var(--font-mono)' }}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* 3. Subtitle Track & Delay */}
              {activeDrawer === 'subtitle' && (
                <div className="flex flex-col gap-4">
                  <input
                    ref={subtitleInputRef}
                    type="file"
                    accept=".srt,.vtt,text/vtt"
                    onChange={handleSubtitleFileChange}
                    className="hidden"
                    aria-hidden="true"
                    tabIndex={-1}
                  />

                  <button
                    type="button"
                    onClick={() => subtitleInputRef.current?.click()}
                    className="flex w-full items-center justify-center gap-2 rounded-md bg-[#14151A] px-3 py-2 text-[12.5px] font-bold text-[#FFFFFF] transition-opacity duration-150 hover:opacity-90 focus-visible:outline-2 focus-visible:outline-[#C94A00] focus-visible:outline-offset-1"
                  >
                    Load .srt / .vtt File
                  </button>

                  {!subtitle.url ? (
                    <div className="rounded-md border border-[#E6E7EB] bg-[#F7F7F5] p-4 text-center">
                      <p
                        className="text-[13px] font-bold text-[#14151A]"
                        style={{ fontFamily: 'var(--font-display)' }}
                      >
                        No subtitle track loaded
                      </p>
                      <p className="mt-1 text-[12px] leading-relaxed text-[#545866]">
                        Load a local SubRip (.srt) or WebVTT (.vtt) file, or drop one directly onto the video stage.
                      </p>
                    </div>
                  ) : (
                    <>
                      {/* Active Track Info */}
                      <div className="rounded-md border border-[#E6E7EB] bg-[#F7F7F5] p-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate text-[12.5px] font-bold text-[#14151A]" title={subtitle.name ?? ''}>
                              {subtitle.name ?? 'Subtitle Track'}
                            </p>
                            <p
                              className="mt-0.5 text-[11px] text-[#545866]"
                              style={{ fontFamily: 'var(--font-mono)' }}
                            >
                              {subtitle.cueCount} {subtitle.cueCount === 1 ? 'cue' : 'cues'} loaded
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={onClearSubtitle}
                            className="shrink-0 rounded-md border border-[#E6E7EB] bg-[#FFFFFF] px-2.5 py-1 text-[11px] font-bold text-[#BA1A1A] transition-colors duration-150 hover:border-[#BA1A1A] focus-visible:outline-2 focus-visible:outline-[#BA1A1A]"
                          >
                            Clear
                          </button>
                        </div>
                      </div>

                      {/* Visibility Toggle */}
                      <div className="flex items-center justify-between rounded-md border border-[#E6E7EB] bg-[#FFFFFF] px-3 py-2.5">
                        <span className="text-[12.5px] font-bold text-[#14151A]">Show Subtitles</span>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={subtitle.enabled}
                          onClick={() => onSubtitleChange({ enabled: !subtitle.enabled })}
                          className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-[#14151A] focus-visible:outline-offset-1 ${
                            subtitle.enabled ? 'bg-[#C94A00]' : 'bg-[#D0D4DC]'
                          }`}
                          aria-label="Toggle subtitle visibility"
                        >
                          <span
                            className={`inline-block h-3.5 w-3.5 rounded-full bg-[#FFFFFF] transition-transform duration-150 ${
                              subtitle.enabled ? 'translate-x-4.5' : 'translate-x-0.5'
                            }`}
                          />
                        </button>
                      </div>

                      {/* Font Size */}
                      <div className="rounded-md border border-[#E6E7EB] bg-[#FFFFFF] p-3">
                        <span className="text-[12px] font-bold text-[#14151A]">Font Size</span>
                        <div className="mt-2 grid grid-cols-3 gap-1.5">
                          {SUBTITLE_SIZE_OPTIONS.map((opt) => {
                            const active = subtitle.fontSize === opt.id;
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                aria-pressed={active}
                                onClick={() => onSubtitleChange({ fontSize: opt.id })}
                                className={`rounded-md border py-1.5 text-[12px] font-bold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-[#14151A] ${
                                  active
                                    ? 'border-[#14151A] bg-[#14151A] text-[#FFFFFF]'
                                    : 'border-[#E6E7EB] bg-[#F7F7F5] text-[#545866] hover:border-[#14151A] hover:text-[#14151A]'
                                }`}
                              >
                                {opt.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Timing Delay Offset */}
                      <div className="rounded-md border border-[#E6E7EB] bg-[#FFFFFF] p-3">
                        <div className="flex items-center justify-between">
                          <span className="text-[12px] font-bold text-[#14151A]">Timing Delay</span>
                          <button
                            type="button"
                            onClick={() => onSubtitleChange({ delaySec: 0 })}
                            className="text-[11px] font-bold text-[#B84200] hover:underline focus-visible:outline-2 focus-visible:outline-[#14151A]"
                          >
                            Reset 0.0s
                          </button>
                        </div>

                        <div className="mt-2.5 flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleAdjustDelay(-0.1)}
                            aria-label="Decrease subtitle delay by 0.1 seconds"
                            className="flex-1 rounded-md border border-[#E6E7EB] bg-[#F7F7F5] py-1.5 text-[12px] font-bold text-[#14151A] transition-colors duration-150 hover:border-[#14151A] focus-visible:outline-2 focus-visible:outline-[#14151A]"
                            style={{ fontFamily: 'var(--font-mono)' }}
                          >
                            -0.1s
                          </button>
                          <span
                            className="tabular-nums min-w-[68px] text-center text-[13px] font-bold text-[#14151A]"
                            style={{ fontFamily: 'var(--font-mono)' }}
                          >
                            {formatDelaySec(subtitle.delaySec)}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleAdjustDelay(0.1)}
                            aria-label="Increase subtitle delay by 0.1 seconds"
                            className="flex-1 rounded-md border border-[#E6E7EB] bg-[#F7F7F5] py-1.5 text-[12px] font-bold text-[#14151A] transition-colors duration-150 hover:border-[#14151A] focus-visible:outline-2 focus-visible:outline-[#14151A]"
                            style={{ fontFamily: 'var(--font-mono)' }}
                          >
                            +0.1s
                          </button>
                        </div>
                        <p className="mt-2 text-[11px] text-[#545866]">
                          Shortcuts: press G (-0.1s) or H (+0.1s) during playback.
                        </p>
                      </div>
                    </>
                  )}
                </div>
              )}

              {/* 4. Media Information (Ctrl+J) */}
              {activeDrawer === 'media-info' && (
                <div className="flex flex-col gap-3">
                  {!currentVideo ? (
                    <div className="rounded-md border border-[#E6E7EB] bg-[#F7F7F5] p-4 text-center">
                      <p className="text-[13px] font-bold text-[#14151A]">No media selected</p>
                      <p className="mt-1 text-[12px] text-[#545866]">
                        Choose a video from the library rail to inspect its metadata.
                      </p>
                    </div>
                  ) : (
                    <>
                      <div className="rounded-md border border-[#E6E7EB] bg-[#F7F7F5] px-3 py-2.5">
                        <p
                          className="text-[13.5px] font-bold text-[#14151A]"
                          style={{ fontFamily: 'var(--font-display)' }}
                        >
                          {currentVideo.title}
                        </p>
                        <p className="mt-0.5 text-[11.5px] text-[#545866]">{currentVideo.subtitle}</p>
                      </div>

                      <dl className="divide-y divide-[#E6E7EB] rounded-md border border-[#E6E7EB] bg-[#FFFFFF]">
                        <div className="flex items-center justify-between gap-3 px-3 py-2 text-[12px]">
                          <dt className="text-[#545866]">Source</dt>
                          <dd className="text-right font-bold text-[#14151A]">
                            {currentVideo.source === 'builtin'
                              ? 'Built-in K-ON! Archive'
                              : 'Local IndexedDB Upload'}
                          </dd>
                        </div>

                        <div className="flex items-center justify-between gap-3 px-3 py-2 text-[12px]">
                          <dt className="text-[#545866]">Resolution</dt>
                          <dd className="tabular-nums text-right text-[#14151A]" style={{ fontFamily: 'var(--font-mono)' }}>
                            {resolvedWidth > 0 && resolvedHeight > 0
                              ? `${resolvedWidth} x ${resolvedHeight}`
                              : 'Pending metadata'}
                          </dd>
                        </div>

                        <div className="flex items-center justify-between gap-3 px-3 py-2 text-[12px]">
                          <dt className="text-[#545866]">Aspect Ratio</dt>
                          <dd className="tabular-nums text-right text-[#14151A]" style={{ fontFamily: 'var(--font-mono)' }}>
                            {computeAspectLabel(resolvedWidth, resolvedHeight)}
                          </dd>
                        </div>

                        <div className="flex items-center justify-between gap-3 px-3 py-2 text-[12px]">
                          <dt className="text-[#545866]">Duration</dt>
                          <dd className="tabular-nums text-right text-[#14151A]" style={{ fontFamily: 'var(--font-mono)' }}>
                            {resolvedDuration > 0 ? formatTimecode(resolvedDuration) : 'Pending'}
                          </dd>
                        </div>

                        <div className="flex items-center justify-between gap-3 px-3 py-2 text-[12px]">
                          <dt className="text-[#545866]">File Size</dt>
                          <dd className="tabular-nums text-right text-[#14151A]" style={{ fontFamily: 'var(--font-mono)' }}>
                            {formatBytes(currentVideo.sizeBytes)}
                          </dd>
                        </div>

                        <div className="flex items-center justify-between gap-3 px-3 py-2 text-[12px]">
                          <dt className="text-[#545866]">Est. Bitrate</dt>
                          <dd className="tabular-nums text-right text-[#14151A]" style={{ fontFamily: 'var(--font-mono)' }}>
                            {formatEstimatedBitrate(currentVideo.sizeBytes, resolvedDuration)}
                          </dd>
                        </div>

                        <div className="flex items-center justify-between gap-3 px-3 py-2 text-[12px]">
                          <dt className="text-[#545866]">MIME Type</dt>
                          <dd className="text-right text-[#14151A]" style={{ fontFamily: 'var(--font-mono)' }}>
                            {currentVideo.mimeType || 'video/mp4'}
                          </dd>
                        </div>

                        <div className="flex items-start justify-between gap-3 px-3 py-2.5 text-[12px]">
                          <dt className="shrink-0 text-[#545866]">Tags</dt>
                          <dd className="flex flex-wrap justify-end gap-1">
                            {currentVideo.tags.length > 0 ? (
                              currentVideo.tags.map((tag) => (
                                <span
                                  key={tag}
                                  className="rounded-sm border border-[#E6E7EB] bg-[#F7F7F5] px-1.5 py-0.5 text-[10.5px] text-[#14151A]"
                                  style={{ fontFamily: 'var(--font-mono)' }}
                                >
                                  {tag}
                                </span>
                              ))
                            ) : (
                              <span className="text-[#545866]">None</span>
                            )}
                          </dd>
                        </div>
                      </dl>
                    </>
                  )}
                </div>
              )}

              {/* 5. Go to Time (Ctrl+T) */}
              {activeDrawer === 'jump-time' && (
                <div className="flex flex-col gap-4">
                  <div className="flex items-center justify-between rounded-md border border-[#E6E7EB] bg-[#F7F7F5] px-3 py-2.5">
                    <span className="text-[12px] font-bold text-[#545866]">Position</span>
                    <span
                      className="tabular-nums text-[12.5px] font-bold text-[#14151A]"
                      style={{ fontFamily: 'var(--font-mono)' }}
                    >
                      {formatTimecode(currentTime)} / {formatTimecode(resolvedDuration)}
                    </span>
                  </div>

                  <form onSubmit={handleJumpSubmit} className="flex flex-col gap-2.5">
                    <label htmlFor="vlc-jump-input" className="text-[12px] font-bold text-[#14151A]">
                      Target Timecode (MM:SS)
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        ref={jumpInputRef}
                        id="vlc-jump-input"
                        type="text"
                        inputMode="numeric"
                        value={jumpInput}
                        onChange={(e) => {
                          setJumpInput(e.target.value);
                          if (jumpError) setJumpError(null);
                        }}
                        placeholder="01:30"
                        aria-invalid={jumpError ? 'true' : undefined}
                        className="h-9 flex-1 rounded-md border border-[#E6E7EB] bg-[#FFFFFF] px-3 text-[13px] text-[#14151A] placeholder:text-[#545866] focus:border-[#14151A] focus:outline-none"
                        style={{ fontFamily: 'var(--font-mono)' }}
                      />
                      <button
                        type="submit"
                        className="h-9 rounded-md bg-[#14151A] px-4 text-[12.5px] font-bold text-[#FFFFFF] transition-opacity duration-150 hover:opacity-90 focus-visible:outline-2 focus-visible:outline-[#C94A00] focus-visible:outline-offset-1"
                      >
                        Go
                      </button>
                    </div>
                    {jumpError && (
                      <p role="alert" className="text-[11.5px] font-bold text-[#BA1A1A]">
                        {jumpError}
                      </p>
                    )}
                  </form>

                  <div className="rounded-md border border-[#E6E7EB] bg-[#FFFFFF] p-3">
                    <span className="text-[12px] font-bold text-[#14151A]">Quick Jump</span>
                    <div className="mt-2 grid grid-cols-3 gap-2">
                      {[0.25, 0.5, 0.75].map((pct) => {
                        const target = resolvedDuration > 0 ? resolvedDuration * pct : 0;
                        return (
                          <button
                            key={pct}
                            type="button"
                            disabled={resolvedDuration <= 0}
                            onClick={() => handleQuickJumpPercent(pct)}
                            className="flex flex-col items-center rounded-md border border-[#E6E7EB] bg-[#F7F7F5] py-2 transition-colors duration-150 hover:border-[#14151A] hover:bg-[#FFFFFF] disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-[#14151A]"
                          >
                            <span
                              className="text-[12px] font-bold text-[#14151A]"
                              style={{ fontFamily: 'var(--font-mono)' }}
                            >
                              {Math.round(pct * 100)}%
                            </span>
                            <span
                              className="tabular-nums mt-0.5 text-[10.5px] text-[#545866]"
                              style={{ fontFamily: 'var(--font-mono)' }}
                            >
                              {resolvedDuration > 0 ? formatTimecode(target) : '--:--'}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
};
