import { useEffect, useRef, useState } from 'react';
import { BootFlow } from '@/components/boot/BootFlow';
import { BsodOverlay } from '@/components/boot/BsodOverlay';
import { GlobalContextMenu } from '@/components/context-menu/GlobalContextMenu';
import { DesktopCanvas } from '@/components/desktop/DesktopCanvas';
import { ScreenSaverOverlay } from '@/components/desktop/ScreenSaverOverlay';
import { XpIcon } from '@/components/icons/XpIcons';
import { PowerModal } from '@/components/system/PowerModal';
import { AdminGuardModal } from '@/components/system/AdminGuardModal';
import { MobileOrientationAlert } from '@/components/system/MobileOrientationAlert';
import { StartMenu } from '@/components/taskbar/StartMenu';
import { Taskbar } from '@/components/taskbar/Taskbar';
import { AltTabSwitcher } from '@/components/window/AltTabSwitcher';
import { AppRenderer } from '@/components/window/AppRenderer';
import { WindowFrame } from '@/components/window/WindowFrame';
import { parseDeepLink } from '@/core/deepLink';
import { useGithubStatsStore } from '@/core/github/githubSync';
import { isCompactViewportNow } from '@/core/useMobileViewport';
import { applyTaskbarInsets, useSystemStore } from '@/stores/useSystemStore';
import { useVfsStore } from '@/stores/useVfsStore';
import { useWindowStore } from '@/stores/useWindowStore';
import type { TaskbarEdge } from '@/types/os';

function getBalloonPositionClass(edge: TaskbarEdge): string {
  switch (edge) {
    case 'top':
      return 'right-3 top-[42px]';
    case 'left':
      return 'left-[124px] bottom-3';
    case 'right':
      return 'right-[124px] bottom-3';
    case 'bottom':
    default:
      return 'right-3 bottom-[42px]';
  }
}

export default function App() {
  const bootStage = useSystemStore((s) => s.bootStage);
  const bootMode = useSystemStore((s) => s.bootMode);
  const activeUser = useSystemStore((s) => s.activeUser);
  const theme = useSystemStore((s) => s.theme);
  const cursorStyle = useSystemStore((s) => s.cursorStyle);
  const taskbarEdge = useSystemStore((s) => s.taskbarEdge);
  const taskbarAutoHide = useSystemStore((s) => s.taskbarAutoHide);
  const activeModal = useSystemStore((s) => s.activeModal);

  const windows = useWindowStore((s) => s.windows);
  const openApp = useWindowStore((s) => s.openApp);
  const moveWindow = useWindowStore((s) => s.moveWindow);

  const lastLaunchedSessionRef = useRef<string | null>(null);
  const hasShownBalloonForUserRef = useRef<string | null>(null);
  const deepLinkRef = useRef(parseDeepLink());
  const deepLinkConsumedRef = useRef(false);
  const [showWelcomeBalloon, setShowWelcomeBalloon] = useState(false);

  useEffect(() => {
    void useVfsStore.getState().hydrateVfs();
    void useSystemStore.getState().hydrateWallpaper();
    void useGithubStatsStore.getState().syncGithubStats();

    const dl = deepLinkRef.current;
    const sys = useSystemStore.getState();
    if (dl.theme) {
      sys.setTheme(dl.theme);
    }
    if (dl.skipBoot) {
      sys.logIn(dl.user ?? 'Recruiter', { preserveTheme: Boolean(dl.theme) });
    }
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.setAttribute('data-cursor', cursorStyle);
  }, [cursorStyle]);

  useEffect(() => {
    applyTaskbarInsets(taskbarEdge, taskbarAutoHide);
    const handleResize = () => {
      applyTaskbarInsets(
        useSystemStore.getState().taskbarEdge,
        useSystemStore.getState().taskbarAutoHide,
      );
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [taskbarAutoHide, taskbarEdge]);

  useEffect(() => {
    if (bootStage !== 'desktop') {
      lastLaunchedSessionRef.current = null;
      return;
    }

    const sessionKey = `${activeUser}:${bootMode}`;
    if (lastLaunchedSessionRef.current !== sessionKey) {
      lastLaunchedSessionRef.current = sessionKey;

      if (useWindowStore.getState().windows.length === 0) {
        const dl = deepLinkRef.current;
        const shouldUseDeepLink = Boolean(dl.appId) && !deepLinkConsumedRef.current;
        if (bootMode === 'safe-cmd') {
          const cmdId = openApp('cmd');
          moveWindow(cmdId, 140, 80);
        } else if (shouldUseDeepLink && dl.appId) {
          deepLinkConsumedRef.current = true;
          const targetId = openApp(dl.appId, dl.appParams);
          moveWindow(targetId, 120, 48);
        } else if (activeUser === 'Guest') {
          if (isCompactViewportNow()) {
            openApp('winamp');
          } else {
            const viewportW = typeof window !== 'undefined' ? window.innerWidth : 1440;
            const mineId = openApp('minesweeper');
            moveWindow(mineId, Math.max(660, Math.round(viewportW * 0.54)), 76);

            const winampId = openApp('winamp');
            moveWindow(winampId, Math.max(150, Math.round(viewportW * 0.17)), 54);
          }
        } else if (isCompactViewportNow()) {
          openApp('about-me');
        } else {
          const viewportW = typeof window !== 'undefined' ? window.innerWidth : 1440;
          const wordpadId = openApp('wordpad');
          moveWindow(wordpadId, Math.max(460, Math.round(viewportW * 0.43)), 72);

          const aboutId = openApp('about-me');
          moveWindow(aboutId, Math.max(132, Math.round(viewportW * 0.14)), 52);
        }
      }
    }

    if (
      hasShownBalloonForUserRef.current !== activeUser &&
      bootMode !== 'safe-cmd' &&
      !isCompactViewportNow()
    ) {
      hasShownBalloonForUserRef.current = activeUser;
      setShowWelcomeBalloon(true);
    }
  }, [activeUser, bootMode, bootStage, moveWindow, openApp]);

  useEffect(() => {
    if (!showWelcomeBalloon) return;
    const timer = window.setTimeout(() => {
      setShowWelcomeBalloon(false);
    }, 9000);
    return () => window.clearTimeout(timer);
  }, [showWelcomeBalloon]);

  if (bootStage !== 'desktop') {
    return (
      <>
        <BootFlow />
        <PowerModal />
        <GlobalContextMenu />
        <BsodOverlay />
        <MobileOrientationAlert />
      </>
    );
  }

  return (
    <div className="relative h-dvh w-screen overflow-hidden select-none">
      {/* Desktop Shell Container (desaturates to classic XP grayscale behind Power/Log Off modals) */}
      <div
        className={`xp-desktop-shell relative h-full w-full ${
          activeModal !== null ? 'xp-desktop-shell--grayscale' : ''
        }`}
      >
        <DesktopCanvas />

        <div className="pointer-events-none fixed inset-0">
          {windows.map((win) => (
            <div key={win.id} className="pointer-events-auto">
              <WindowFrame windowState={win}>
                <AppRenderer windowState={win} />
              </WindowFrame>
            </div>
          ))}
        </div>

        {showWelcomeBalloon && (
          <aside
            role="status"
            aria-live="polite"
            onClick={() => setShowWelcomeBalloon(false)}
            className={`fixed z-[9200] w-[min(308px,calc(100vw-24px))] cursor-pointer rounded-[6px] border border-[#000000] bg-[#FFFFE1] px-3 py-2.5 text-[12px] leading-[16px] text-[#191B24] shadow-[2px_3px_6px_rgba(0,0,0,0.3)] ${getBalloonPositionClass(taskbarEdge)}`}
          >
            <div className="mb-1 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-bold">
                <XpIcon name="info" size={16} />
                <span>
                  {activeUser === 'Guest'
                    ? 'Guest Sandbox Session'
                    : 'Recruiter Administrator Session'}
                </span>
              </div>
              <button
                type="button"
                aria-label="Close welcome notification"
                onClick={(e) => {
                  e.stopPropagation();
                  setShowWelcomeBalloon(false);
                }}
                className="flex h-4 w-4 cursor-pointer items-center justify-center rounded-[2px] border border-[#ACA899] bg-[#F5F4EA] text-[10px] font-bold leading-none text-[#191B24] hover:bg-[#ECE9D8]"
              >
                X
              </button>
            </div>
            <p className="m-0">
              {activeUser === 'Guest'
                ? 'Welcome Guest! Explore Winamp K-ON! HTT Player, Minesweeper, MS Paint Studio, Photo Viewer, and YouTube Retro. Switch to Recruiter anytime from Start Menu.'
                : 'Welcome Recruiter! Review About Me, WordPad CV (PDF), live GitHub projects, and full Administrator settings.'}
            </p>
            {taskbarEdge === 'bottom' && (
              <svg
                width="18"
                height="12"
                viewBox="0 0 18 12"
                aria-hidden="true"
                className="pointer-events-none absolute right-6 -bottom-[11px]"
              >
                <path d="M1 0 L15 0 L15 11 Z" fill="#FFFFE1" />
                <path d="M1 0 L15 11 L15 0" fill="none" stroke="#000000" strokeWidth="1" />
              </svg>
            )}
          </aside>
        )}

        <StartMenu />
        <Taskbar />
      </div>

      <AltTabSwitcher />
      <ScreenSaverOverlay />
      <PowerModal />
      <AdminGuardModal />
      <GlobalContextMenu />
      <BsodOverlay />
      <MobileOrientationAlert />
    </div>
  );
}
