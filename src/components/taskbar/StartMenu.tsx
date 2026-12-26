import React, { useCallback, useEffect, useRef } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { XpIcon } from '@/components/icons/XpIcons';
import { retroAudio } from '@/core/audio/retroAudio';
import { useContextMenuStore } from '@/stores/useContextMenuStore';
import { useSystemStore } from '@/stores/useSystemStore';
import {
  useVfsStore,
  VFS_DOCUMENTS_PATH,
  VFS_PICTURES_PATH,
  VFS_PROJECTS_PATH,
  VFS_ROOT_PATH,
} from '@/stores/useVfsStore';
import { useWindowStore } from '@/stores/useWindowStore';
import type { AppId, IconKey, LunaTheme, TaskbarEdge, WindowParams } from '@/types/os';

interface StartAppItem {
  id: string;
  label: string;
  subtitle?: string;
  icon: IconKey;
  appId: AppId;
  params?: WindowParams;
  bold?: boolean;
  separatorAfter?: boolean;
}

const LEFT_PINNED_APPS: ReadonlyArray<StartAppItem> = [
  {
    id: 'start-about-me',
    label: 'About Me',
    subtitle: 'Profile, Skills & Specs',
    icon: 'about-me',
    appId: 'about-me',
    bold: true,
  },
  {
    id: 'start-my-projects',
    label: 'My Projects',
    subtitle: 'Portfolio Case Studies',
    icon: 'folder',
    appId: 'explorer',
    params: { folderPath: VFS_PROJECTS_PATH },
    bold: true,
  },
  {
    id: 'start-ie6',
    label: 'Internet Explorer 6',
    subtitle: 'Browse Local Portfolio Web',
    icon: 'ie6',
    appId: 'ie6',
    params: { url: 'http://projects.local/' },
    bold: true,
  },
  {
    id: 'start-wordpad-cv',
    label: 'WordPad (CV / PDF)',
    subtitle: 'Formatted Resume & Print PDF',
    icon: 'cv-doc',
    appId: 'wordpad',
    bold: true,
    separatorAfter: true,
  },
  {
    id: 'start-paint',
    label: 'MS Paint',
    icon: 'paint',
    appId: 'paint',
  },
  {
    id: 'start-minesweeper',
    label: 'Minesweeper',
    icon: 'minesweeper',
    appId: 'minesweeper',
  },
  {
    id: 'start-winamp',
    label: 'Winamp',
    icon: 'winamp',
    appId: 'winamp',
  },
  {
    id: 'start-cmd',
    label: 'Command Prompt',
    icon: 'cmd',
    appId: 'cmd',
  },
  {
    id: 'start-notepad',
    label: 'Notepad',
    icon: 'notepad',
    appId: 'notepad',
  },
  {
    id: 'start-calculator',
    label: 'Calculator',
    icon: 'calculator',
    appId: 'calculator',
  },
  {
    id: 'start-task-manager',
    label: 'Task Manager',
    icon: 'task-manager',
    appId: 'task-manager',
  },
];

interface RightPlaceItem {
  id: string;
  label: string;
  icon: IconKey;
  bold?: boolean;
  separatorAfter?: boolean;
  action: 'folder' | 'app' | 'restore-os';
  folderPath?: string;
  appId?: AppId;
}

const RIGHT_SYSTEM_ITEMS: ReadonlyArray<RightPlaceItem> = [
  {
    id: 'start-my-documents',
    label: 'My Documents',
    icon: 'folder',
    bold: true,
    action: 'folder',
    folderPath: VFS_DOCUMENTS_PATH,
  },
  {
    id: 'start-my-pictures',
    label: 'My Pictures',
    icon: 'image-file',
    bold: true,
    action: 'folder',
    folderPath: VFS_PICTURES_PATH,
  },
  {
    id: 'start-my-computer',
    label: 'My Computer',
    icon: 'my-computer',
    bold: true,
    separatorAfter: true,
    action: 'folder',
    folderPath: VFS_ROOT_PATH,
  },
  {
    id: 'start-display-properties',
    label: 'Display Properties',
    icon: 'display-properties',
    action: 'app',
    appId: 'display-properties',
  },
  {
    id: 'start-run',
    label: 'Run...',
    icon: 'run',
    separatorAfter: true,
    action: 'app',
    appId: 'run',
  },
  {
    id: 'start-restore-os',
    label: 'Restore Default OS',
    icon: 'restore-os',
    action: 'restore-os',
  },
];

function getRightColumnPalette(theme: LunaTheme): {
  bg: string;
  border: string;
  divider: string;
  text: string;
} {
  if (theme === 'olive-green') {
    return {
      bg: '#E3ECD1',
      border: '#B5C494',
      divider: '#B5C494',
      text: '#2B3A18',
    };
  }
  if (theme === 'silver') {
    return {
      bg: '#E4E6EE',
      border: '#B8BAC8',
      divider: '#C0C2CF',
      text: '#1E212B',
    };
  }
  return {
    bg: '#D3E5FA',
    border: '#95BDEE',
    divider: '#A4C5EC',
    text: '#0F2E5A',
  };
}

function getStartMenuAnchorStyle(edge: TaskbarEdge): {
  style: React.CSSProperties;
  roundedClass: string;
  initialY: number;
} {
  switch (edge) {
    case 'top':
      return {
        style: {
          top: '30px',
          left: '0px',
          borderTop: 'none',
        },
        roundedClass: 'rounded-b-[7px]',
        initialY: -8,
      };
    case 'left':
      return {
        style: {
          top: '4px',
          left: '112px',
        },
        roundedClass: 'rounded-[7px]',
        initialY: -6,
      };
    case 'right':
      return {
        style: {
          top: '4px',
          right: '112px',
        },
        roundedClass: 'rounded-[7px]',
        initialY: -6,
      };
    case 'bottom':
    default:
      return {
        style: {
          bottom: '30px',
          left: '0px',
          borderBottom: 'none',
        },
        roundedClass: 'rounded-t-[7px]',
        initialY: 8,
      };
  }
}

export function StartMenu(): React.ReactElement {
  const startMenuOpen = useSystemStore((s) => s.startMenuOpen);
  const activeUser = useSystemStore((s) => s.activeUser);
  const theme = useSystemStore((s) => s.theme);
  const taskbarEdge = useSystemStore((s) => s.taskbarEdge);
  const quickLaunchIds = useSystemStore((s) => s.quickLaunchIds);
  const setStartMenuOpen = useSystemStore((s) => s.setStartMenuOpen);
  const setActiveModal = useSystemStore((s) => s.setActiveModal);
  const pinQuickLaunch = useSystemStore((s) => s.pinQuickLaunch);
  const unpinQuickLaunch = useSystemStore((s) => s.unpinQuickLaunch);

  const openApp = useWindowStore((s) => s.openApp);

  const shouldReduceMotion = useReducedMotion();
  const menuRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!startMenuOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setStartMenuOpen(false);
      }
    };

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target) return;
      if (menuRef.current?.contains(target)) return;
      if (target.closest('[data-start-button="true"]')) return;
      if (target.closest('.xp-menu-popup')) return;
      setStartMenuOpen(false);
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('pointerdown', handlePointerDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('pointerdown', handlePointerDown);
    };
  }, [setStartMenuOpen, startMenuOpen]);

  const handleLaunchApp = useCallback(
    (appId: AppId, params?: WindowParams) => {
      retroAudio.playClick();
      setStartMenuOpen(false);
      openApp(appId, params);
    },
    [openApp, setStartMenuOpen],
  );

  const handlePinnedContextMenu = useCallback(
    (event: React.MouseEvent<HTMLButtonElement>, item: StartAppItem) => {
      event.preventDefault();
      event.stopPropagation();
      const isPinned = quickLaunchIds.includes(item.appId);
      useContextMenuStore.getState().openMenu(event.clientX, event.clientY, [
        {
          id: `sm-open-${item.id}`,
          label: 'Open',
          onSelect: () => handleLaunchApp(item.appId, item.params),
        },
        { type: 'separator', id: `sm-sep-${item.id}` },
        {
          id: `sm-pin-${item.id}`,
          label: isPinned ? 'Unpin from Quick Launch' : 'Pin to Quick Launch',
          onSelect: () => {
            retroAudio.playClick();
            if (isPinned) {
              unpinQuickLaunch(item.appId);
            } else {
              pinQuickLaunch(item.appId);
            }
          },
        },
      ]);
    },
    [handleLaunchApp, pinQuickLaunch, quickLaunchIds, unpinQuickLaunch],
  );

  const handleRightItemClick = useCallback(
    (item: RightPlaceItem) => {
      retroAudio.playClick();
      setStartMenuOpen(false);

      if (item.action === 'folder' && item.folderPath) {
        openApp('explorer', { folderPath: item.folderPath });
        return;
      }

      if (item.action === 'app' && item.appId) {
        openApp(item.appId);
        return;
      }

      if (item.action === 'restore-os') {
        useVfsStore.getState().resetVfs();
        useSystemStore.getState().restoreDefaults();
      }
    },
    [openApp, setStartMenuOpen],
  );

  const handleLogOff = useCallback(() => {
    retroAudio.playClick();
    setActiveModal('log-off');
  }, [setActiveModal]);

  const handleTurnOff = useCallback(() => {
    retroAudio.playClick();
    setActiveModal('turn-off');
  }, [setActiveModal]);

  const rightPalette = getRightColumnPalette(theme);
  const avatarIcon: IconKey =
    activeUser === 'Recruiter' ? 'user-recruiter' : 'user-guest';
  const anchor = getStartMenuAnchorStyle(taskbarEdge);

  return (
    <AnimatePresence>
      {startMenuOpen && (
        <motion.nav
          ref={menuRef}
          id="xp-start-menu"
          role="menu"
          aria-label="Start Menu"
          initial={shouldReduceMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: anchor.initialY }}
          animate={{ opacity: 1, y: 0 }}
          exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: anchor.initialY * 0.75 }}
          transition={{ duration: shouldReduceMotion ? 0 : 0.12, ease: 'easeOut' }}
          className={`fixed w-[min(392px,calc(100vw-8px))] max-h-[calc(100dvh-34px)] flex flex-col overflow-hidden select-none ${anchor.roundedClass}`}
          style={{
            zIndex: 'var(--z-start-menu)',
            border: '2px solid var(--xp-frame-active-outer)',
            boxShadow: '2px -2px 10px rgba(0, 0, 0, 0.38)',
            backgroundColor: 'var(--xp-surface)',
            ...anchor.style,
          }}
        >
          {/* Glossy Header Bar */}
          <div
            className="flex items-center gap-3 px-3 py-2"
            style={{
              background: 'var(--xp-titlebar-active)',
              color: 'var(--xp-titlebar-text-active)',
              textShadow: 'var(--xp-titlebar-shadow-active)',
              borderTop: '1px solid rgba(255, 255, 255, 0.45)',
            }}
          >
            <div
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[4px] bg-white p-0.5"
              style={{
                border: '1px solid rgba(0, 0, 0, 0.35)',
                boxShadow: '0 1px 3px rgba(0, 0, 0, 0.35)',
              }}
            >
              <XpIcon name={avatarIcon} size={38} />
            </div>
            <div className="min-w-0">
              <div
                className="truncate text-[16px] font-bold leading-tight"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                {activeUser}
              </div>
              <div className="truncate text-[11px] opacity-90">
                Windows XP Portfolio Session
              </div>
            </div>
          </div>

          {/* Signature XP Orange Accent Hairline */}
          <div
            aria-hidden="true"
            className="h-[2px] w-full"
            style={{
              background:
                'linear-gradient(90deg, rgba(255,122,0,0.12) 0%, #FF7A00 45%, rgba(255,122,0,0.12) 100%)',
            }}
          />

          {/* Classic Two-Column Body */}
          <div className="flex min-h-0 flex-1 overflow-y-auto xp-scrollbar sm:min-h-[360px]">
            {/* Left White Pinned Apps Column */}
            <div
              className="flex w-[56%] flex-col bg-white py-2 px-1.5"
              style={{ borderRight: `1px solid ${rightPalette.border}` }}
            >
              {LEFT_PINNED_APPS.map((item) => (
                <React.Fragment key={item.id}>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => handleLaunchApp(item.appId, item.params)}
                    onContextMenu={(event) => handlePinnedContextMenu(event, item)}
                    className="group flex w-full cursor-pointer items-center gap-2.5 rounded-[2px] px-2 py-1.5 text-left text-[12px] text-[#191B24] hover:bg-[var(--xp-selection-bg)] hover:text-[var(--xp-selection-text)] focus-visible:bg-[var(--xp-selection-bg)] focus-visible:text-[var(--xp-selection-text)] focus-visible:outline-none"
                  >
                    <XpIcon
                      name={item.icon}
                      size={item.subtitle ? 26 : 22}
                      className="shrink-0"
                    />
                    <span className="min-w-0 flex-1 leading-tight">
                      <span
                        className={`block truncate ${
                          item.bold ? 'font-bold' : 'font-normal'
                        }`}
                      >
                        {item.label}
                      </span>
                      {item.subtitle && (
                        <span className="block truncate text-[11px] text-[#5B6070] group-hover:text-white/90 group-focus-visible:text-white/90">
                          {item.subtitle}
                        </span>
                      )}
                    </span>
                  </button>

                  {item.separatorAfter && (
                    <div
                      role="separator"
                      className="my-1.5 h-px w-full"
                      style={{
                        background:
                          'linear-gradient(90deg, transparent 0%, #D4D0C8 15%, #D4D0C8 85%, transparent 100%)',
                      }}
                    />
                  )}
                </React.Fragment>
              ))}
            </div>

            {/* Right Soft-Blue System Places Column */}
            <div
              className="flex w-[44%] flex-col px-2 py-2"
              style={{
                backgroundColor: rightPalette.bg,
                color: rightPalette.text,
              }}
            >
              {RIGHT_SYSTEM_ITEMS.map((item) => (
                <React.Fragment key={item.id}>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => handleRightItemClick(item)}
                    className="flex w-full cursor-pointer items-center gap-2 rounded-[2px] px-2 py-1.5 text-left text-[12px] hover:bg-[var(--xp-selection-bg)] hover:text-[var(--xp-selection-text)] focus-visible:bg-[var(--xp-selection-bg)] focus-visible:text-[var(--xp-selection-text)] focus-visible:outline-none"
                  >
                    <XpIcon name={item.icon} size={22} className="shrink-0" />
                    <span
                      className={`truncate leading-tight ${
                        item.bold ? 'font-bold' : 'font-normal'
                      }`}
                    >
                      {item.label}
                    </span>
                  </button>

                  {item.separatorAfter && (
                    <div
                      role="separator"
                      className="my-1.5 h-px w-full"
                      style={{
                        background: `linear-gradient(90deg, transparent 0%, ${rightPalette.divider} 15%, ${rightPalette.divider} 85%, transparent 100%)`,
                      }}
                    />
                  )}
                </React.Fragment>
              ))}
            </div>
          </div>

          {/* Bottom Glossy Footer Bar */}
          <div
            className="flex items-center justify-end gap-2 px-3 py-1.5"
            style={{
              background: 'var(--xp-titlebar-active)',
              color: 'var(--xp-titlebar-text-active)',
              textShadow: 'var(--xp-titlebar-shadow-active)',
              borderTop: '1px solid rgba(255, 255, 255, 0.35)',
            }}
          >
            <button
              type="button"
              role="menuitem"
              onClick={handleLogOff}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-[3px] px-2 py-1 text-[12px] font-normal hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-white focus-visible:outline-offset-0"
            >
              <XpIcon name="log-off" size={20} className="shrink-0" />
              <span>Log Off</span>
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={handleTurnOff}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-[3px] px-2 py-1 text-[12px] font-normal hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-white focus-visible:outline-offset-0"
            >
              <XpIcon name="turn-off" size={20} className="shrink-0" />
              <span>Turn Off Computer</span>
            </button>
          </div>
        </motion.nav>
      )}
    </AnimatePresence>
  );
}

export default StartMenu;
