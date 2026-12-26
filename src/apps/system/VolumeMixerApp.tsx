import React from 'react';
import type { AppComponentProps } from '@/apps/registryComponents';
import { XpIcon } from '@/components/icons/XpIcons';
import { retroAudio } from '@/core/audio/retroAudio';
import { useSystemStore } from '@/stores/useSystemStore';
import { useWindowStore } from '@/stores/useWindowStore';
import type { IconKey } from '@/types/os';

interface ChannelColumnProps {
  id: string;
  label: string;
  icon: IconKey;
  value: number;
  muted: boolean;
  effectiveMuted: boolean;
  onChange: (next: number) => void;
  onToggleMute: () => void;
  onCommitSound?: () => void;
}

const METER_SEGMENTS = 10;

function ChannelColumn({
  id,
  label,
  icon,
  value,
  muted,
  effectiveMuted,
  onChange,
  onToggleMute,
  onCommitSound,
}: ChannelColumnProps): React.ReactElement {
  const percent = Math.round(value * 100);
  const litSegments = effectiveMuted ? 0 : Math.round((percent / 100) * METER_SEGMENTS);

  return (
    <div className="flex flex-1 flex-col items-center justify-between border-r border-[var(--xp-bevel-shadow)] px-2.5 py-2 last:border-r-0">
      <div className="flex flex-col items-center gap-1 text-center">
        <XpIcon name={effectiveMuted ? 'volume-muted' : icon} size={20} />
        <label htmlFor={id} className="text-[11px] font-bold leading-tight text-[var(--xp-ink)]">
          {label}
        </label>
        <span className="tabular-nums text-[11px] text-[var(--xp-ink-muted)]">
          {effectiveMuted ? 'Muted' : `${percent}%`}
        </span>
      </div>

      <div className="my-2 flex h-[116px] items-center justify-center gap-2.5">
        {/* Subtle Green-Yellow-Red Level Scale */}
        <div
          aria-hidden="true"
          className="xp-bevel-inset flex h-[106px] w-[10px] flex-col justify-between bg-[#191B24] p-[2px]"
        >
          {Array.from({ length: METER_SEGMENTS }, (_, idx) => {
            const levelFromBottom = METER_SEGMENTS - idx;
            const isLit = levelFromBottom <= litSegments;
            let litColor = '#28D14C';
            if (levelFromBottom >= 9) litColor = '#E63B2E';
            else if (levelFromBottom >= 7) litColor = '#F2C94C';
            return (
              <span
                key={idx}
                className="block h-[7px] w-full"
                style={{
                  backgroundColor: isLit ? litColor : '#2E323D',
                }}
              />
            );
          })}
        </div>

        {/* Classic Vertical Range Slider */}
        <div className="flex h-[108px] w-[28px] items-center justify-center">
          <input
            id={id}
            type="range"
            min={0}
            max={100}
            step={1}
            value={percent}
            aria-label={`${label} volume`}
            onChange={(e) => onChange(Number(e.target.value) / 100)}
            onPointerUp={() => {
              if (onCommitSound) onCommitSound();
            }}
            className="h-[104px] w-[22px] cursor-pointer accent-[var(--xp-primary)]"
            style={{
              writingMode: 'vertical-lr',
              direction: 'rtl',
            }}
          />
        </div>
      </div>

      <label className="flex items-center gap-1.5 text-[11px] text-[var(--xp-ink)]">
        <input
          type="checkbox"
          checked={muted}
          onChange={() => {
            onToggleMute();
          }}
        />
        <span>Mute</span>
      </label>
    </div>
  );
}

export function VolumeMixerApp({ window: win }: AppComponentProps): React.ReactElement {
  const volume = useSystemStore((s) => s.volume);
  const muted = useSystemStore((s) => s.muted);
  const systemVolume = useSystemStore((s) => s.systemVolume);
  const systemMuted = useSystemStore((s) => s.systemMuted);
  const winampVolume = useSystemStore((s) => s.winampVolume);
  const winampMuted = useSystemStore((s) => s.winampMuted);

  const setVolume = useSystemStore((s) => s.setVolume);
  const toggleMute = useSystemStore((s) => s.toggleMute);
  const setSystemVolume = useSystemStore((s) => s.setSystemVolume);
  const toggleSystemMute = useSystemStore((s) => s.toggleSystemMute);
  const setWinampVolume = useSystemStore((s) => s.setWinampVolume);
  const toggleWinampMute = useSystemStore((s) => s.toggleWinampMute);

  const closeWindow = useWindowStore((s) => s.closeWindow);

  const handleReset = () => {
    setVolume(0.45);
    setSystemVolume(0.85);
    setWinampVolume(0.75);
    if (useSystemStore.getState().muted) toggleMute();
    if (useSystemStore.getState().systemMuted) toggleSystemMute();
    if (useSystemStore.getState().winampMuted) toggleWinampMute();
    retroAudio.playDing();
  };

  return (
    <div className="flex h-full w-full flex-col justify-between bg-[var(--xp-surface)] text-[var(--xp-ink)]">
      <div className="flex flex-1 flex-col p-2.5">
        <div className="xp-bevel-outset flex flex-1 bg-[var(--xp-surface-low)]">
          <ChannelColumn
            id={`vol-master-${win.id}`}
            label="Master Volume"
            icon="volume-mixer"
            value={volume}
            muted={muted}
            effectiveMuted={muted}
            onChange={setVolume}
            onToggleMute={toggleMute}
            onCommitSound={() => retroAudio.playDing()}
          />
          <ChannelColumn
            id={`vol-system-${win.id}`}
            label="System Sounds"
            icon="volume-on"
            value={systemVolume}
            muted={systemMuted}
            effectiveMuted={muted || systemMuted}
            onChange={setSystemVolume}
            onToggleMute={toggleSystemMute}
            onCommitSound={() => retroAudio.playDing()}
          />
          <ChannelColumn
            id={`vol-winamp-${win.id}`}
            label="Winamp Player"
            icon="winamp"
            value={winampVolume}
            muted={winampMuted}
            effectiveMuted={muted || winampMuted}
            onChange={setWinampVolume}
            onToggleMute={toggleWinampMute}
          />
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-[var(--xp-bevel-shadow)] bg-[var(--xp-surface)] px-3 py-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            className="xp-button"
            onClick={() => retroAudio.playDing()}
          >
            Test Sound
          </button>
          <button type="button" className="xp-button" onClick={handleReset}>
            Reset
          </button>
        </div>

        <button
          type="button"
          className="xp-button xp-button--primary min-w-[74px]"
          onClick={() => {
            retroAudio.playClick();
            closeWindow(win.id);
          }}
        >
          Close
        </button>
      </div>
    </div>
  );
}

export default VolumeMixerApp;
