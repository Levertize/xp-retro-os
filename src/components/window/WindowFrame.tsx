import { useCallback, useRef } from 'react';
import type { PointerEvent as ReactPointerEvent, ReactNode } from 'react';
import { buildWindowSystemMenu } from '@/components/context-menu/GlobalContextMenu';
import { XpIcon } from '@/components/icons/XpIcons';
import { retroAudio } from '@/core/audio/retroAudio';
import { useContextMenuStore } from '@/stores/useContextMenuStore';
import { useSystemStore } from '@/stores/useSystemStore';
import { getWorkspaceBounds, useWindowStore } from '@/stores/useWindowStore';
import type { WindowState } from '@/types/os';

type ResizeDirection = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw';

const RESIZE_HANDLES: Array<{ dir: ResizeDirection; className: string }> = [
  { dir: 'n', className: 'top-0 left-2 right-2 h-1.5 cursor-ns-resize' },
  { dir: 's', className: 'bottom-0 left-2 right-2 h-1.5 cursor-ns-resize' },
  { dir: 'e', className: 'top-2 bottom-2 right-0 w-1.5 cursor-ew-resize' },
  { dir: 'w', className: 'top-2 bottom-2 left-0 w-1.5 cursor-ew-resize' },
  { dir: 'nw', className: 'top-0 left-0 h-2.5 w-2.5 cursor-nwse-resize' },
  { dir: 'ne', className: 'top-0 right-0 h-2.5 w-2.5 cursor-nesw-resize' },
  { dir: 'sw', className: 'bottom-0 left-0 h-2.5 w-2.5 cursor-nesw-resize' },
  { dir: 'se', className: 'bottom-0 right-0 h-3 w-3 cursor-nwse-resize' },
];

export interface WindowFrameProps {
  windowState: WindowState;
  children: ReactNode;
}

export function WindowFrame({ windowState, children }: WindowFrameProps) {
  const activeWindowId = useWindowStore((s) => s.activeWindowId);
  const focusWindow = useWindowStore((s) => s.focusWindow);
  const requestCloseWindow = useWindowStore((s) => s.requestCloseWindow);
  const minimizeWindow = useWindowStore((s) => s.minimizeWindow);
  const toggleMaximize = useWindowStore((s) => s.toggleMaximize);
  const moveWindow = useWindowStore((s) => s.moveWindow);
  const resizeWindow = useWindowStore((s) => s.resizeWindow);
  const setStartMenuOpen = useSystemStore((s) => s.setStartMenuOpen);

  const isActive = activeWindowId === windowState.id && !windowState.isMinimized;
  const frameRef = useRef<HTMLElement | null>(null);

  const handleFocus = useCallback(() => {
    setStartMenuOpen(false);
    if (activeWindowId !== windowState.id) {
      focusWindow(windowState.id);
    }
  }, [activeWindowId, focusWindow, setStartMenuOpen, windowState.id]);

  const handleTitleBarPointerDown = useCallback(
    (e: ReactPointerEvent<HTMLElement>) => {
      if (e.button !== 0) return;
      const target = e.target as HTMLElement;
      if (target.closest('button')) return;

      e.preventDefault();
      handleFocus();

      const startPointerX = e.clientX;
      const startPointerY = e.clientY;
      let startWinX = windowState.x;
      let startWinY = windowState.y;
      let wasMaximized = windowState.isMaximized;
      let restoredOnMove = false;

      const onPointerMove = (moveEvent: globalThis.PointerEvent) => {
        const dx = moveEvent.clientX - startPointerX;
        const dy = moveEvent.clientY - startPointerY;

        if (wasMaximized && !restoredOnMove) {
          if (Math.hypot(dx, dy) < 6) return;
          restoredOnMove = true;
          wasMaximized = false;
          const bounds = getWorkspaceBounds();
          const ratio = (moveEvent.clientX - bounds.x) / Math.max(1, bounds.width);
          const nextX = Math.round(moveEvent.clientX - windowState.width * ratio);
          const nextY = Math.max(bounds.y, Math.round(moveEvent.clientY - 14));
          toggleMaximize(windowState.id);
          startWinX = nextX - dx;
          startWinY = nextY - dy;
          moveWindow(windowState.id, nextX, nextY);
          return;
        }

        if (!wasMaximized) {
          moveWindow(windowState.id, startWinX + dx, startWinY + dy);
        }
      };

      const onPointerUp = () => {
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);
        window.removeEventListener('pointercancel', onPointerUp);
      };

      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', onPointerUp);
      window.addEventListener('pointercancel', onPointerUp);
    },
    [
      handleFocus,
      moveWindow,
      toggleMaximize,
      windowState.id,
      windowState.isMaximized,
      windowState.width,
      windowState.x,
      windowState.y,
    ],
  );

  const handleResizePointerDown = useCallback(
    (dir: ResizeDirection) => (e: ReactPointerEvent<HTMLDivElement>) => {
      if (e.button !== 0 || !windowState.resizable || windowState.isMaximized) return;
      e.preventDefault();
      e.stopPropagation();
      handleFocus();

      const startX = e.clientX;
      const startY = e.clientY;
      const origX = windowState.x;
      const origY = windowState.y;
      const origW = windowState.width;
      const origH = windowState.height;
      const minW = windowState.minWidth;
      const minH = windowState.minHeight;
      const bounds = getWorkspaceBounds();
      const maxBottom = bounds.y + bounds.height;

      const onPointerMove = (moveEvent: globalThis.PointerEvent) => {
        const dx = moveEvent.clientX - startX;
        const dy = moveEvent.clientY - startY;

        let nextX = origX;
        let nextY = origY;
        let nextW = origW;
        let nextH = origH;

        if (dir.includes('e')) {
          nextW = Math.max(minW, origW + dx);
        }
        if (dir.includes('s')) {
          nextH = Math.max(minH, Math.min(origH + dy, maxBottom - origY));
        }
        if (dir.includes('w')) {
          const proposedW = origW - dx;
          if (proposedW >= minW) {
            nextW = proposedW;
            nextX = origX + dx;
          } else {
            nextW = minW;
            nextX = origX + (origW - minW);
          }
        }
        if (dir.includes('n')) {
          const proposedY = Math.max(bounds.y, origY + dy);
          const actualDy = proposedY - origY;
          const proposedH = origH - actualDy;
          if (proposedH >= minH) {
            nextH = proposedH;
            nextY = proposedY;
          } else {
            nextH = minH;
            nextY = origY + (origH - minH);
          }
        }

        resizeWindow(windowState.id, nextW, nextH, nextX, nextY);
      };

      const onPointerUp = () => {
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);
        window.removeEventListener('pointercancel', onPointerUp);
      };

      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', onPointerUp);
      window.addEventListener('pointercancel', onPointerUp);
    },
    [
      handleFocus,
      resizeWindow,
      windowState.height,
      windowState.id,
      windowState.isMaximized,
      windowState.minHeight,
      windowState.minWidth,
      windowState.resizable,
      windowState.width,
      windowState.x,
      windowState.y,
    ],
  );

  const handleMinimize = () => {
    retroAudio.playMinimize();
    minimizeWindow(windowState.id);
  };

  const handleToggleMaximize = () => {
    if (!windowState.resizable) return;
    retroAudio.playClick();
    toggleMaximize(windowState.id);
  };

  const handleClose = () => {
    retroAudio.playClick();
    requestCloseWindow(windowState.id);
  };

  const handleOpenSystemMenu = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    handleFocus();
    retroAudio.playClick();
    const rect = e.currentTarget.getBoundingClientRect();
    useContextMenuStore
      .getState()
      .openMenu(rect.left, rect.bottom + 2, buildWindowSystemMenu(windowState.id));
  };

  const frameStyle = windowState.isMaximized
    ? {
        display: windowState.isMinimized ? 'none' : 'flex',
        position: 'fixed' as const,
        left: 'var(--xp-inset-left)',
        top: 'var(--xp-inset-top)',
        width: 'calc(100% - var(--xp-inset-left) - var(--xp-inset-right))',
        height: 'calc(100dvh - var(--xp-inset-top) - var(--xp-inset-bottom))',
        zIndex: windowState.zIndex,
      }
    : {
        display: windowState.isMinimized ? 'none' : 'flex',
        position: 'fixed' as const,
        left: windowState.x,
        top: windowState.y,
        width: windowState.width,
        height: windowState.height,
        zIndex: windowState.zIndex,
      };

  return (
    <section
      ref={frameRef}
      role="dialog"
      aria-label={windowState.title}
      aria-hidden={windowState.isMinimized}
      data-window-id={windowState.id}
      data-app-id={windowState.appId}
      data-active={isActive ? 'true' : 'false'}
      onPointerDown={handleFocus}
      style={frameStyle}
      className={[
        'xp-window',
        isActive ? 'xp-window--active' : 'xp-window--inactive',
        windowState.isMaximized ? 'xp-window--maximized' : '',
      ].join(' ')}
    >
      <header
        data-ctx="window-titlebar"
        data-window-id={windowState.id}
        onPointerDown={handleTitleBarPointerDown}
        onDoubleClick={handleToggleMaximize}
        className={[
          'xp-titlebar',
          isActive ? 'xp-titlebar--active' : 'xp-titlebar--inactive',
        ].join(' ')}
      >
        <div className="xp-titlebar-title">
          <button
            type="button"
            aria-label={`${windowState.title} window menu`}
            title="Window menu"
            onClick={handleOpenSystemMenu}
            onDoubleClick={(e) => {
              e.stopPropagation();
              handleClose();
            }}
            className="inline-flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded-[2px] border-none bg-transparent p-0 focus-visible:outline-1 focus-visible:outline-white"
          >
            <XpIcon name={windowState.icon} size={16} className="shrink-0" />
          </button>
          <span className="truncate">{windowState.title}</span>
        </div>

        <div className="xp-caption-controls">
          <button
            type="button"
            className="xp-caption-btn"
            aria-label={`Minimize ${windowState.title}`}
            title="Minimize"
            onClick={handleMinimize}
          >
            <svg width="9" height="9" viewBox="0 0 9 9" aria-hidden="true">
              <rect x="1" y="6" width="7" height="2" fill="currentColor" />
            </svg>
          </button>

          {windowState.resizable && (
            <button
              type="button"
              className="xp-caption-btn"
              aria-label={
                windowState.isMaximized
                  ? `Restore ${windowState.title}`
                  : `Maximize ${windowState.title}`
              }
              title={windowState.isMaximized ? 'Restore Down' : 'Maximize'}
              onClick={handleToggleMaximize}
            >
              {windowState.isMaximized ? (
                <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
                  <path
                    d="M3 1h6v6h-2v2H1V3h2V1zm1 2v1h3v2h1V2H4v1zm-2 2v3h4V5H2z"
                    fill="currentColor"
                  />
                </svg>
              ) : (
                <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
                  <path
                    d="M1 1h8v8H1V1zm1 2v5h6V3H2z"
                    fill="currentColor"
                  />
                </svg>
              )}
            </button>
          )}

          <button
            type="button"
            className="xp-caption-btn xp-caption-btn--close"
            aria-label={`Close ${windowState.title}`}
            title="Close"
            onClick={handleClose}
          >
            <svg width="9" height="9" viewBox="0 0 9 9" aria-hidden="true">
              <path
                d="M1.4 0.7L4.5 3.8L7.6 0.7L8.3 1.4L5.2 4.5L8.3 7.6L7.6 8.3L4.5 5.2L1.4 8.3L0.7 7.6L3.8 4.5L0.7 1.4Z"
                fill="currentColor"
              />
            </svg>
          </button>
        </div>
      </header>

      <div className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-[var(--xp-surface)] max-md:overflow-x-auto">
        {children}
      </div>

      {windowState.resizable &&
        !windowState.isMaximized &&
        RESIZE_HANDLES.map(({ dir, className }) => (
          <div
            key={dir}
            aria-hidden="true"
            onPointerDown={handleResizePointerDown(dir)}
            className={`absolute z-30 select-none ${className}`}
          />
        ))}
    </section>
  );
}
