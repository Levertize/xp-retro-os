import React, { useEffect, useState } from 'react';
import { XpIcon } from '@/components/icons/XpIcons';
import { retroAudio } from '@/core/audio/retroAudio';
import { useSystemStore } from '@/stores/useSystemStore';
import { useWindowStore } from '@/stores/useWindowStore';
import type { WindowState } from '@/types/os';

export function AltTabSwitcher(): React.ReactElement | null {
  const [isOpen, setIsOpen] = useState(false);
  const [snapshot, setSnapshot] = useState<WindowState[]>([]);
  const [selectedIndex, setSelectedIndex] = useState(0);

  useEffect(() => {
    const commitSelection = (list: WindowState[], index: number) => {
      const target = list[index];
      setIsOpen(false);
      if (target) {
        retroAudio.playClick();
        useWindowStore.getState().focusWindow(target.id);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      const sys = useSystemStore.getState();
      if (sys.bootStage !== 'desktop' || sys.screenSaverActive || sys.isStandingBy || sys.isPoweredOff) {
        return;
      }

      const isTriggerKey =
        event.altKey &&
        !event.ctrlKey &&
        !event.metaKey &&
        (event.key === 'Tab' ||
          event.code === 'Backquote' ||
          event.key === '`' ||
          event.key.toLowerCase() === 'q');

      if (isTriggerKey) {
        event.preventDefault();
        const step = event.shiftKey ? -1 : 1;

        if (!isOpen) {
          const allWindows = useWindowStore.getState().windows;
          if (allWindows.length === 0) return;

          const ordered = [...allWindows].sort((a, b) => b.zIndex - a.zIndex);
          const nextIndex = ordered.length > 1 ? (step > 0 ? 1 : ordered.length - 1) : 0;
          setSnapshot(ordered);
          setSelectedIndex(nextIndex);
          setIsOpen(true);
          return;
        }

        setSelectedIndex((prev) =>
          snapshot.length === 0 ? 0 : (prev + step + snapshot.length) % snapshot.length,
        );
        return;
      }

      if (!isOpen) return;

      if (event.key === 'Escape') {
        event.preventDefault();
        setIsOpen(false);
        return;
      }

      if (event.key === 'Enter') {
        event.preventDefault();
        commitSelection(snapshot, selectedIndex);
        return;
      }

      if (event.key === 'ArrowRight') {
        event.preventDefault();
        setSelectedIndex((prev) => (prev + 1) % Math.max(1, snapshot.length));
        return;
      }

      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        setSelectedIndex(
          (prev) => (prev - 1 + Math.max(1, snapshot.length)) % Math.max(1, snapshot.length),
        );
      }
    };

    const handleKeyUp = (event: KeyboardEvent) => {
      if (!isOpen) return;
      if (event.key === 'Alt') {
        commitSelection(snapshot, selectedIndex);
      }
    };

    const handleBlur = () => {
      setIsOpen(false);
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
    };
  }, [isOpen, selectedIndex, snapshot]);

  if (!isOpen || snapshot.length === 0) {
    return null;
  }

  const activeItem = snapshot[selectedIndex] ?? snapshot[0];

  return (
    <div
      role="dialog"
      aria-label="Switch Windows"
      className="fixed inset-0 flex items-center justify-center bg-black/15 select-none"
      style={{ zIndex: 'var(--z-alt-tab)' }}
      onClick={() => setIsOpen(false)}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="xp-bevel-outset flex max-w-[480px] min-w-[300px] flex-col gap-2.5 bg-[var(--xp-surface)] p-3.5 shadow-[3px_5px_16px_rgba(0,0,0,0.45)]"
      >
        <div className="flex flex-wrap items-center justify-center gap-2">
          {snapshot.map((win, idx) => {
            const isSelected = idx === selectedIndex;
            return (
              <button
                key={win.id}
                type="button"
                aria-pressed={isSelected}
                title={win.title}
                onClick={() => {
                  retroAudio.playClick();
                  setIsOpen(false);
                  useWindowStore.getState().focusWindow(win.id);
                }}
                className="flex h-[52px] w-[52px] cursor-pointer items-center justify-center rounded-[2px] p-1.5"
                style={{
                  border: isSelected ? '2px solid var(--xp-primary)' : '2px solid transparent',
                  backgroundColor: isSelected ? 'rgba(0, 84, 227, 0.12)' : 'transparent',
                }}
              >
                <XpIcon name={win.icon} size={32} />
              </button>
            );
          })}
        </div>

        <div className="xp-bevel-inset bg-[var(--xp-surface-bright)] px-2.5 py-1.5 text-center text-[12px] font-bold text-[var(--xp-ink)]">
          {activeItem?.title}
        </div>

        <div className="text-center text-[11px] text-[var(--xp-ink-muted)]">
          Release Alt or press Enter to switch (Alt+` or Alt+Q also cycles)
        </div>
      </div>
    </div>
  );
}

export default AltTabSwitcher;
