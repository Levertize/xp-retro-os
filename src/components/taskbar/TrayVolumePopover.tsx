import React, { useEffect, useRef } from 'react';
import { retroAudio } from '@/core/audio/retroAudio';
import { useSystemStore } from '@/stores/useSystemStore';
import { useWindowStore } from '@/stores/useWindowStore';
import type { TaskbarEdge } from '@/types/os';

export interface TrayVolumePopoverProps {
  isOpen: boolean;
  edge: TaskbarEdge;
  onClose: () => void;
}

function getPopoverPositionStyle(edge: TaskbarEdge): React.CSSProperties {
  switch (edge) {
    case 'top':
      return { top: '34px', right: '8px' };
    case 'left':
      return { left: '116px', bottom: '8px' };
    case 'right':
      return { right: '116px', bottom: '8px' };
    case 'bottom':
    default:
      return { bottom: '34px', right: '8px' };
  }
}

export function TrayVolumePopover({
  isOpen,
  edge,
  onClose,
}: TrayVolumePopoverProps): React.ReactElement | null {
  const volume = useSystemStore((s) => s.volume);
  const muted = useSystemStore((s) => s.muted);
  const setVolume = useSystemStore((s) => s.setVolume);
  const toggleMute = useSystemStore((s) => s.toggleMute);
  const openApp = useWindowStore((s) => s.openApp);

  const popoverRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target) return;
      if (popoverRef.current?.contains(target)) return;
      if (target.closest('[data-volume-trigger="true"]')) return;
      onClose();
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('pointerdown', handlePointerDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('pointerdown', handlePointerDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const percent = Math.round(volume * 100);

  return (
    <div
      ref={popoverRef}
      role="dialog"
      aria-label="Master Volume Control"
      className="xp-bevel-outset fixed flex w-[132px] flex-col items-center gap-2 bg-[var(--xp-surface)] p-2.5 text-[12px] text-[var(--xp-ink)] shadow-[2px_3px_8px_rgba(0,0,0,0.35)] select-none"
      style={{
        ...getPopoverPositionStyle(edge),
        zIndex: 'var(--z-start-menu)',
      }}
    >
      <div className="flex w-full items-center justify-between text-[11px] font-bold">
        <span>Volume</span>
        <span className="tabular-nums text-[var(--xp-ink-muted)]">
          {muted ? 'Muted' : `${percent}%`}
        </span>
      </div>

      {/* Classic XP Vertical Slider Area */}
      <div className="xp-bevel-inset flex h-[116px] w-full items-center justify-center bg-[var(--xp-surface-bright)] py-2">
        <div className="relative flex h-[96px] items-center justify-center gap-2">
          {/* Scale tick marks */}
          <div className="flex h-[88px] flex-col justify-between py-0.5" aria-hidden="true">
            <span className="h-[2px] w-2 bg-[#D94A27]" />
            <span className="h-px w-1.5 bg-[#716F64]" />
            <span className="h-[2px] w-2 bg-[#C87A00]" />
            <span className="h-px w-1.5 bg-[#716F64]" />
            <span className="h-[2px] w-2 bg-[#3C9E28]" />
          </div>

          <input
            type="range"
            min={0}
            max={100}
            value={muted ? 0 : percent}
            aria-label="Master Volume"
            aria-orientation="vertical"
            onChange={(e) => setVolume(Number(e.target.value) / 100)}
            onPointerUp={() => retroAudio.playDing()}
            onKeyUp={(e) => {
              if (e.key.startsWith('Arrow')) {
                retroAudio.playDing();
              }
            }}
            className="h-[92px] w-6 cursor-pointer accent-[var(--xp-primary)]"
            style={{
              writingMode: 'vertical-lr',
              direction: 'rtl',
            }}
          />
        </div>
      </div>

      <label className="flex w-full cursor-pointer items-center gap-1.5 text-[12px]">
        <input
          type="checkbox"
          checked={muted}
          onChange={() => {
            const wasMuted = muted;
            toggleMute();
            if (wasMuted) {
              retroAudio.playDing();
            }
          }}
        />
        <span>Mute</span>
      </label>

      <div className="h-px w-full bg-[var(--xp-bevel-shadow)]" />

      <button
        type="button"
        onClick={() => {
          retroAudio.playClick();
          onClose();
          openApp('volume-mixer');
        }}
        className="xp-button w-full px-1.5 py-1 text-[11px]"
      >
        Open Volume Control...
      </button>
    </div>
  );
}

export default TrayVolumePopover;
