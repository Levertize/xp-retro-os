import React, { useCallback, useEffect, useState } from 'react';
import { useAutoAnimate } from '@formkit/auto-animate/react';
import { XpIcon } from '@/components/icons/XpIcons';
import { retroAudio } from '@/core/audio/retroAudio';
import { useSystemStore } from '@/stores/useSystemStore';
import { useWindowStore } from '@/stores/useWindowStore';

export function formatXpClock(date: Date): string {
  const rawHours = date.getHours();
  const period = rawHours >= 12 ? 'PM' : 'AM';
  const hours12 = rawHours % 12 === 0 ? 12 : rawHours % 12;
  const paddedHours = String(hours12).padStart(2, '0');
  const paddedMinutes = String(date.getMinutes()).padStart(2, '0');
  return `${paddedHours}:${paddedMinutes} ${period}`;
}

export function Taskbar(): React.ReactElement {
  const startMenuOpen = useSystemStore((s) => s.startMenuOpen);
  const toggleStartMenu = useSystemStore((s) => s.toggleStartMenu);
  const setStartMenuOpen = useSystemStore((s) => s.setStartMenuOpen);
  const muted = useSystemStore((s) => s.muted);
  const toggleMute = useSystemStore((s) => s.toggleMute);

  const windows = useWindowStore((s) => s.windows);
  const activeWindowId = useWindowStore((s) => s.activeWindowId);
  const minimizeWindow = useWindowStore((s) => s.minimizeWindow);
  const restoreWindow = useWindowStore((s) => s.restoreWindow);

  const [taskListRef] = useAutoAnimate<HTMLDivElement>({
    duration: 150,
    easing: 'ease-out',
  });

  const [clockText, setClockText] = useState<string>(() => formatXpClock(new Date()));

  useEffect(() => {
    const updateClock = () => {
      setClockText(formatXpClock(new Date()));
    };
    const intervalId = window.setInterval(updateClock, 15000);
    return () => {
      window.clearInterval(intervalId);
    };
  }, []);

  const handleStartClick = useCallback(() => {
    retroAudio.playClick();
    toggleStartMenu();
  }, [toggleStartMenu]);

  const handleTaskButtonClick = useCallback(
    (windowId: string, isActive: boolean) => {
      setStartMenuOpen(false);
      if (isActive) {
        retroAudio.playMinimize();
        minimizeWindow(windowId);
      } else {
        retroAudio.playClick();
        restoreWindow(windowId);
      }
    },
    [minimizeWindow, restoreWindow, setStartMenuOpen],
  );

  const handleVolumeToggle = useCallback(() => {
    const wasMuted = useSystemStore.getState().muted;
    toggleMute();
    if (wasMuted) {
      retroAudio.playClick();
    }
  }, [toggleMute]);

  return (
    <footer
      aria-label="Windows Taskbar"
      className="xp-taskbar fixed bottom-0 left-0 right-0"
    >
      <button
        type="button"
        data-start-button="true"
        aria-expanded={startMenuOpen}
        aria-haspopup="menu"
        aria-controls="xp-start-menu"
        onClick={handleStartClick}
        className={`xp-start-btn shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-white focus-visible:outline-offset-[-2px] ${
          startMenuOpen ? 'xp-start-btn--open' : ''
        }`}
      >
        <XpIcon name="xp-flag" size={18} className="shrink-0" />
        <span>start</span>
      </button>

      <div
        ref={taskListRef}
        role="toolbar"
        aria-label="Running applications"
        className="flex min-w-0 flex-1 items-center gap-1 overflow-hidden px-2"
      >
        {windows.map((win) => {
          const isActive = !win.isMinimized && win.id === activeWindowId;
          return (
            <button
              key={win.id}
              type="button"
              title={win.title}
              aria-pressed={isActive}
              onClick={() => handleTaskButtonClick(win.id, isActive)}
              className={`xp-task-btn min-w-0 flex-1 cursor-pointer focus-visible:outline-2 focus-visible:outline-white focus-visible:outline-offset-[-2px] ${
                isActive ? 'xp-task-btn--active' : ''
              }`}
            >
              <XpIcon name={win.icon} size={16} className="shrink-0" />
              <span className="truncate">{win.title}</span>
            </button>
          );
        })}
      </div>

      <div className="xp-systray shrink-0" aria-label="System tray">
        <button
          type="button"
          onClick={handleVolumeToggle}
          aria-label={muted ? 'Unmute system audio' : 'Mute system audio'}
          aria-pressed={muted}
          title={muted ? 'Volume: Muted (Click to unmute)' : 'Volume: On (Click to mute)'}
          className="inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded-[2px] hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-white focus-visible:outline-offset-0"
        >
          <XpIcon name={muted ? 'volume-muted' : 'volume-on'} size={16} />
        </button>

        <span
          role="img"
          title="Local Area Connection - Connected"
          aria-label="Local Area Connection - Connected"
          className="inline-flex h-5 w-5 items-center justify-center"
        >
          <XpIcon name="network" size={16} />
        </span>

        <time
          className="tabular-nums whitespace-nowrap pl-1 text-[12px] leading-none"
          aria-label={`Current time ${clockText}`}
        >
          {clockText}
        </time>
      </div>
    </footer>
  );
}

export default Taskbar;
