import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useAutoAnimate } from '@formkit/auto-animate/react';
import { XpIcon } from '@/components/icons/XpIcons';
import { TrayVolumePopover } from '@/components/taskbar/TrayVolumePopover';
import { retroAudio } from '@/core/audio/retroAudio';
import { getAppDefinition } from '@/core/registry';
import { useSystemStore } from '@/stores/useSystemStore';
import { useWindowStore } from '@/stores/useWindowStore';
import type { AppId, ClockFormat, TaskbarEdge } from '@/types/os';

export function formatXpClock(date: Date, format: ClockFormat = '12h'): string {
  const rawHours = date.getHours();
  const paddedMinutes = String(date.getMinutes()).padStart(2, '0');
  if (format === '24h') {
    const paddedHours24 = String(rawHours).padStart(2, '0');
    return `${paddedHours24}:${paddedMinutes}`;
  }
  const period = rawHours >= 12 ? 'PM' : 'AM';
  const hours12 = rawHours % 12 === 0 ? 12 : rawHours % 12;
  const paddedHours = String(hours12).padStart(2, '0');
  return `${paddedHours}:${paddedMinutes} ${period}`;
}

function formatFullDateTooltip(date: Date): string {
  return date.toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

function detectTargetDockEdge(clientX: number, clientY: number): TaskbarEdge {
  const vw = Math.max(1, window.innerWidth);
  const vh = Math.max(1, window.innerHeight);

  if (clientY < 84) return 'top';
  if (clientY > vh - 84) return 'bottom';
  if (clientX < 130) return 'left';
  if (clientX > vw - 130) return 'right';

  const ratios: Array<{ edge: TaskbarEdge; score: number }> = [
    { edge: 'top', score: clientY / vh },
    { edge: 'bottom', score: (vh - clientY) / vh },
    { edge: 'left', score: clientX / vw },
    { edge: 'right', score: (vw - clientX) / vw },
  ];
  ratios.sort((a, b) => a.score - b.score);
  return ratios[0].edge;
}

function getDockPreviewStyle(edge: TaskbarEdge): React.CSSProperties {
  switch (edge) {
    case 'top':
      return { top: 0, left: 0, right: 0, height: '30px' };
    case 'left':
      return { top: 0, bottom: 0, left: 0, width: '112px' };
    case 'right':
      return { top: 0, bottom: 0, right: 0, width: '112px' };
    case 'bottom':
    default:
      return { bottom: 0, left: 0, right: 0, height: '30px' };
  }
}

function getTaskbarPositionClasses(edge: TaskbarEdge): string {
  switch (edge) {
    case 'top':
      return 'fixed top-0 left-0 right-0 xp-taskbar--top';
    case 'left':
      return 'fixed top-0 bottom-0 left-0 xp-taskbar--left';
    case 'right':
      return 'fixed top-0 bottom-0 right-0 xp-taskbar--right';
    case 'bottom':
    default:
      return 'fixed bottom-0 left-0 right-0';
  }
}

function getAutoHideTransform(edge: TaskbarEdge, collapsed: boolean): string | undefined {
  if (!collapsed) return undefined;
  switch (edge) {
    case 'top':
      return 'translateY(-28px)';
    case 'left':
      return 'translateX(-110px)';
    case 'right':
      return 'translateX(110px)';
    case 'bottom':
    default:
      return 'translateY(28px)';
  }
}

function getPeekStripStyle(edge: TaskbarEdge): React.CSSProperties {
  switch (edge) {
    case 'top':
      return { top: 0, left: 0, right: 0, height: '5px' };
    case 'left':
      return { top: 0, bottom: 0, left: 0, width: '5px' };
    case 'right':
      return { top: 0, bottom: 0, right: 0, width: '5px' };
    case 'bottom':
    default:
      return { bottom: 0, left: 0, right: 0, height: '5px' };
  }
}

export function Taskbar(): React.ReactElement {
  const startMenuOpen = useSystemStore((s) => s.startMenuOpen);
  const toggleStartMenu = useSystemStore((s) => s.toggleStartMenu);
  const setStartMenuOpen = useSystemStore((s) => s.setStartMenuOpen);
  const muted = useSystemStore((s) => s.muted);
  const networkEnabled = useSystemStore((s) => s.networkEnabled);
  const tickNetworkPackets = useSystemStore((s) => s.tickNetworkPackets);
  const clockFormat = useSystemStore((s) => s.clockFormat);
  const taskbarEdge = useSystemStore((s) => s.taskbarEdge);
  const taskbarLocked = useSystemStore((s) => s.taskbarLocked);
  const taskbarAutoHide = useSystemStore((s) => s.taskbarAutoHide);
  const showQuickLaunch = useSystemStore((s) => s.showQuickLaunch);
  const showClock = useSystemStore((s) => s.showClock);
  const trayExpanded = useSystemStore((s) => s.trayExpanded);
  const quickLaunchIds = useSystemStore((s) => s.quickLaunchIds);
  const setTaskbarEdge = useSystemStore((s) => s.setTaskbarEdge);
  const toggleTrayExpanded = useSystemStore((s) => s.toggleTrayExpanded);
  const reorderQuickLaunch = useSystemStore((s) => s.reorderQuickLaunch);

  const windows = useWindowStore((s) => s.windows);
  const activeWindowId = useWindowStore((s) => s.activeWindowId);
  const minimizeWindow = useWindowStore((s) => s.minimizeWindow);
  const restoreWindow = useWindowStore((s) => s.restoreWindow);
  const reorderWindows = useWindowStore((s) => s.reorderWindows);
  const toggleShowDesktop = useWindowStore((s) => s.toggleShowDesktop);
  const openApp = useWindowStore((s) => s.openApp);

  const [taskListRef] = useAutoAnimate<HTMLDivElement>({
    duration: 140,
    easing: 'ease-out',
  });

  const [nowDate, setNowDate] = useState<Date>(() => new Date());
  const [browserOnline, setBrowserOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [volumePopoverOpen, setVolumePopoverOpen] = useState(false);
  const [autoHideRevealed, setAutoHideRevealed] = useState(false);
  const [dockPreviewEdge, setDockPreviewEdge] = useState<TaskbarEdge | null>(null);
  const [draggingTabId, setDraggingTabId] = useState<string | null>(null);
  const [draggingQlId, setDraggingQlId] = useState<AppId | null>(null);

  const hideTimerRef = useRef<number | null>(null);
  const suppressTabClickRef = useRef(false);
  const suppressQlClickRef = useRef(false);

  const isVertical = taskbarEdge === 'left' || taskbarEdge === 'right';
  const isConnected = browserOnline && networkEnabled;

  // Clock update every 15s
  useEffect(() => {
    const intervalId = window.setInterval(() => {
      setNowDate(new Date());
    }, 15000);
    return () => window.clearInterval(intervalId);
  }, []);

  // Track live browser online/offline state
  useEffect(() => {
    const handleOnline = () => setBrowserOnline(true);
    const handleOffline = () => setBrowserOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Subtle 2s network packet ticker while connected
  useEffect(() => {
    if (!isConnected) return;
    const intervalId = window.setInterval(() => {
      tickNetworkPackets(1 + Math.floor(Math.random() * 3), 2 + Math.floor(Math.random() * 5));
    }, 2000);
    return () => window.clearInterval(intervalId);
  }, [isConnected, tickNetworkPackets]);

  // Cleanup auto-hide timer on unmount
  useEffect(() => {
    return () => {
      if (hideTimerRef.current !== null) {
        window.clearTimeout(hideTimerRef.current);
      }
    };
  }, []);

  const revealTaskbar = useCallback(() => {
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
    setAutoHideRevealed(true);
  }, []);

  const scheduleHideTaskbar = useCallback(() => {
    if (!taskbarAutoHide) return;
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
    }
    hideTimerRef.current = window.setTimeout(() => {
      setAutoHideRevealed(false);
      hideTimerRef.current = null;
    }, 360);
  }, [taskbarAutoHide]);

  const isCollapsed =
    taskbarAutoHide &&
    !autoHideRevealed &&
    !startMenuOpen &&
    !volumePopoverOpen &&
    dockPreviewEdge === null;

  const handleStartClick = useCallback(() => {
    retroAudio.playClick();
    setVolumePopoverOpen(false);
    toggleStartMenu();
  }, [toggleStartMenu]);

  const handleTaskButtonClick = useCallback(
    (windowId: string, isActive: boolean) => {
      if (suppressTabClickRef.current) return;
      setStartMenuOpen(false);
      setVolumePopoverOpen(false);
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

  // Pointer drag-to-reorder Window Tabs
  const handleTabPointerDown = useCallback(
    (event: React.PointerEvent<HTMLButtonElement>, windowId: string) => {
      if (event.button !== 0) return;
      const startX = event.clientX;
      const startY = event.clientY;
      let dragging = false;

      const onPointerMove = (moveEvent: PointerEvent) => {
        if (!dragging && Math.hypot(moveEvent.clientX - startX, moveEvent.clientY - startY) < 6) {
          return;
        }
        if (!dragging) {
          dragging = true;
          setDraggingTabId(windowId);
        }

        const elements = document.elementsFromPoint(moveEvent.clientX, moveEvent.clientY);
        for (const el of elements) {
          const tabEl = (el as HTMLElement).closest?.('[data-ctx="taskbar-tab"]');
          const targetWinId = tabEl?.getAttribute('data-window-id');
          if (targetWinId && targetWinId !== windowId) {
            reorderWindows(windowId, targetWinId);
            break;
          }
        }
      };

      const onPointerUp = () => {
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);
        window.removeEventListener('pointercancel', onPointerUp);
        setDraggingTabId(null);

        if (dragging) {
          suppressTabClickRef.current = true;
          window.setTimeout(() => {
            suppressTabClickRef.current = false;
          }, 0);
        }
      };

      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', onPointerUp);
      window.addEventListener('pointercancel', onPointerUp);
    },
    [reorderWindows],
  );

  // Pointer drag-to-reorder Quick Launch icons
  const handleQuickLaunchPointerDown = useCallback(
    (event: React.PointerEvent<HTMLButtonElement>, appId: AppId) => {
      if (event.button !== 0) return;
      const startX = event.clientX;
      const startY = event.clientY;
      let dragging = false;

      const onPointerMove = (moveEvent: PointerEvent) => {
        if (!dragging && Math.hypot(moveEvent.clientX - startX, moveEvent.clientY - startY) < 6) {
          return;
        }
        if (!dragging) {
          dragging = true;
          setDraggingQlId(appId);
        }

        const elements = document.elementsFromPoint(moveEvent.clientX, moveEvent.clientY);
        for (const el of elements) {
          const qlEl = (el as HTMLElement).closest?.('[data-ctx="quick-launch-item"]');
          const targetAppId = qlEl?.getAttribute('data-app-id') as AppId | null;
          if (targetAppId && targetAppId !== appId) {
            reorderQuickLaunch(appId, targetAppId);
            break;
          }
        }
      };

      const onPointerUp = () => {
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);
        window.removeEventListener('pointercancel', onPointerUp);
        setDraggingQlId(null);

        if (dragging) {
          suppressQlClickRef.current = true;
          window.setTimeout(() => {
            suppressQlClickRef.current = false;
          }, 0);
        }
      };

      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', onPointerUp);
      window.addEventListener('pointercancel', onPointerUp);
    },
    [reorderQuickLaunch],
  );

  // Drag empty unlocked taskbar surface to dock to Top / Bottom / Left / Right
  const handleTaskbarPointerDown = useCallback(
    (event: React.PointerEvent<HTMLElement>) => {
      if (event.button !== 0 || taskbarLocked) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest('button') || target?.closest('[data-no-dock="true"]')) {
        return;
      }

      const startX = event.clientX;
      const startY = event.clientY;
      let active = false;
      let latestEdge: TaskbarEdge = taskbarEdge;

      const onPointerMove = (moveEvent: PointerEvent) => {
        if (!active && Math.hypot(moveEvent.clientX - startX, moveEvent.clientY - startY) < 8) {
          return;
        }
        active = true;
        latestEdge = detectTargetDockEdge(moveEvent.clientX, moveEvent.clientY);
        setDockPreviewEdge(latestEdge);
      };

      const onPointerUp = () => {
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);
        window.removeEventListener('pointercancel', onPointerUp);
        setDockPreviewEdge(null);

        if (active && latestEdge !== taskbarEdge) {
          retroAudio.playClick();
          setTaskbarEdge(latestEdge);
        }
      };

      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', onPointerUp);
      window.addEventListener('pointercancel', onPointerUp);
    },
    [setTaskbarEdge, taskbarEdge, taskbarLocked],
  );

  const clockText = formatXpClock(nowDate, clockFormat);
  const fullDateTitle = formatFullDateTooltip(nowDate);

  return (
    <>
      {taskbarAutoHide && (
        <div
          aria-hidden="true"
          className="xp-taskbar-peek"
          style={getPeekStripStyle(taskbarEdge)}
          onMouseEnter={revealTaskbar}
        />
      )}

      {dockPreviewEdge && (
        <div
          aria-hidden="true"
          className="xp-dock-preview"
          style={getDockPreviewStyle(dockPreviewEdge)}
        />
      )}

      <TrayVolumePopover
        isOpen={volumePopoverOpen}
        edge={taskbarEdge}
        onClose={() => setVolumePopoverOpen(false)}
      />

      <footer
        data-ctx="taskbar"
        aria-label="Windows Taskbar"
        onMouseEnter={revealTaskbar}
        onMouseLeave={scheduleHideTaskbar}
        onPointerDown={handleTaskbarPointerDown}
        className={`xp-taskbar ${getTaskbarPositionClasses(taskbarEdge)} ${
          !taskbarLocked ? 'cursor-move' : ''
        }`}
        style={{
          transform: getAutoHideTransform(taskbarEdge, isCollapsed),
          transition: 'transform 150ms ease-out',
        }}
      >
        {/* Glossy Green Start Button */}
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

        {/* Editable Quick Launch Toolbar (hidden on narrow mobile widths to keep tabs readable) */}
        {showQuickLaunch && (
          <div
            role="toolbar"
            aria-label="Quick Launch"
            className={`hidden sm:flex shrink-0 items-center gap-0.5 ${
              isVertical
                ? 'flex-wrap justify-center border-b border-white/20 px-1 py-1.5'
                : 'border-r border-white/20 px-1.5'
            }`}
          >
            {!taskbarLocked && !isVertical && (
              <span className="xp-quicklaunch-gripper mr-0.5" aria-hidden="true" />
            )}

            <button
              type="button"
              title="Show Desktop"
              aria-label="Show Desktop"
              onClick={() => {
                retroAudio.playClick();
                setStartMenuOpen(false);
                setVolumePopoverOpen(false);
                toggleShowDesktop();
              }}
              className="inline-flex h-[22px] w-[22px] cursor-pointer items-center justify-center rounded-[2px] hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-white"
            >
              <XpIcon name="show-desktop" size={16} />
            </button>

            {quickLaunchIds.map((appId) => {
              const def = getAppDefinition(appId);
              if (!def) return null;
              return (
                <button
                  key={appId}
                  type="button"
                  data-ctx="quick-launch-item"
                  data-app-id={appId}
                  title={def.shortTitle}
                  aria-label={`Launch ${def.shortTitle}`}
                  onPointerDown={(e) => handleQuickLaunchPointerDown(e, appId)}
                  onClick={() => {
                    if (suppressQlClickRef.current) return;
                    retroAudio.playClick();
                    setStartMenuOpen(false);
                    setVolumePopoverOpen(false);
                    openApp(appId);
                  }}
                  className={`inline-flex h-[22px] w-[22px] cursor-pointer items-center justify-center rounded-[2px] hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-white ${
                    draggingQlId === appId ? 'opacity-65' : ''
                  }`}
                >
                  <XpIcon name={def.icon} size={16} />
                </button>
              );
            })}
          </div>
        )}

        {/* Running Application Window Tabs (Drag-to-Reorder) */}
        <div
          ref={taskListRef}
          role="toolbar"
          aria-label="Running applications"
          className={`flex min-h-0 min-w-0 flex-1 gap-1 overflow-hidden ${
            isVertical ? 'flex-col items-stretch px-1 py-1.5' : 'items-center px-1.5'
          }`}
        >
          {windows.map((win) => {
            const isActive = !win.isMinimized && win.id === activeWindowId;
            return (
              <button
                key={win.id}
                type="button"
                data-ctx="taskbar-tab"
                data-window-id={win.id}
                title={win.title}
                aria-pressed={isActive}
                onPointerDown={(e) => handleTabPointerDown(e, win.id)}
                onClick={() => handleTaskButtonClick(win.id, isActive)}
                className={`xp-task-btn min-w-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-white focus-visible:outline-offset-[-2px] ${
                  isVertical ? 'w-full shrink-0' : 'flex-1'
                } ${isActive ? 'xp-task-btn--active' : ''} ${
                  draggingTabId === win.id ? 'opacity-70' : ''
                }`}
              >
                <XpIcon name={win.icon} size={16} className="shrink-0" />
                <span className="truncate">{win.title}</span>
              </button>
            );
          })}
        </div>

        {/* Interactive System Tray */}
        <div className="xp-systray shrink-0" data-no-dock="true" aria-label="System tray">
          <div className={`flex items-center gap-1.5 ${isVertical ? 'flex-wrap justify-center' : ''}`}>
            {/* Collapsible Chevron */}
            <button
              type="button"
              onClick={() => {
                retroAudio.playClick();
                toggleTrayExpanded();
              }}
              aria-expanded={trayExpanded}
              aria-label={trayExpanded ? 'Hide inactive tray icons' : 'Show hidden tray icons'}
              title={trayExpanded ? 'Hide inactive icons' : 'Show hidden icons'}
              className="inline-flex h-[17px] w-[17px] cursor-pointer items-center justify-center rounded-full border border-white/45 bg-black/15 text-[10px] font-bold leading-none text-current hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-white"
            >
              <svg width="8" height="8" viewBox="0 0 8 8" aria-hidden="true">
                {trayExpanded ? (
                  <path d="M5.5 1.5L2.5 4L5.5 6.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                ) : (
                  <path d="M2.5 1.5L5.5 4L2.5 6.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                )}
              </svg>
            </button>

            {/* Secondary Tray Icons (collapsible) */}
            {trayExpanded && (
              <button
                type="button"
                onClick={() => {
                  retroAudio.playClick();
                  setStartMenuOpen(false);
                  setVolumePopoverOpen(false);
                  openApp('network-status');
                }}
                title={
                  isConnected
                    ? 'Local Area Connection - Connected (100.0 Mbps)'
                    : 'Local Area Connection - Disconnected'
                }
                aria-label={
                  isConnected
                    ? 'Local Area Connection Connected. Open Network Status'
                    : 'Local Area Connection Disconnected. Open Network Status'
                }
                className="inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded-[2px] hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-white focus-visible:outline-offset-0"
              >
                <XpIcon
                  name={isConnected ? 'network' : 'network-disconnected'}
                  size={16}
                />
              </button>
            )}

            {/* Volume Popover Trigger (Double-click opens Volume Mixer) */}
            <button
              type="button"
              data-volume-trigger="true"
              onClick={() => {
                retroAudio.playClick();
                setStartMenuOpen(false);
                setVolumePopoverOpen((prev) => !prev);
              }}
              onDoubleClick={() => {
                retroAudio.playClick();
                setVolumePopoverOpen(false);
                openApp('volume-mixer');
              }}
              aria-expanded={volumePopoverOpen}
              aria-label={muted ? 'Volume muted. Open volume slider' : 'Volume on. Open volume slider'}
              title={
                muted
                  ? 'Volume: Muted (Click for slider, double-click for Mixer)'
                  : 'Volume: On (Click for slider, double-click for Mixer)'
              }
              className="inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded-[2px] hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-white focus-visible:outline-offset-0"
            >
              <XpIcon name={muted ? 'volume-muted' : 'volume-on'} size={16} />
            </button>
          </div>

          {showClock && (
            <button
              type="button"
              title={fullDateTitle}
              aria-label={`Current time ${clockText}, ${fullDateTitle}. Open Date and Time Properties`}
              onClick={() => {
                retroAudio.playClick();
                setStartMenuOpen(false);
                setVolumePopoverOpen(false);
                openApp('date-time');
              }}
              className="tabular-nums cursor-pointer whitespace-nowrap rounded-[2px] border-none bg-transparent px-1 py-0.5 text-[12px] leading-none text-current hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-white"
            >
              <time>{clockText}</time>
            </button>
          )}
        </div>
      </footer>
    </>
  );
}

export default Taskbar;
