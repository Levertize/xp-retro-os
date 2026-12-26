import { useEffect, useRef, useState } from 'react';
import { BootFlow } from '@/components/boot/BootFlow';
import { BsodOverlay } from '@/components/boot/BsodOverlay';
import { DesktopCanvas } from '@/components/desktop/DesktopCanvas';
import { XpIcon } from '@/components/icons/XpIcons';
import { StartMenu } from '@/components/taskbar/StartMenu';
import { Taskbar } from '@/components/taskbar/Taskbar';
import { AppRenderer } from '@/components/window/AppRenderer';
import { WindowFrame } from '@/components/window/WindowFrame';
import { useSystemStore } from '@/stores/useSystemStore';
import { useVfsStore } from '@/stores/useVfsStore';
import { useWindowStore } from '@/stores/useWindowStore';

export default function App() {
  const bootStage = useSystemStore((s) => s.bootStage);
  const theme = useSystemStore((s) => s.theme);
  const windows = useWindowStore((s) => s.windows);
  const openApp = useWindowStore((s) => s.openApp);
  const moveWindow = useWindowStore((s) => s.moveWindow);

  const hasAutoLaunchedRef = useRef(false);
  const hasShownBalloonRef = useRef(false);
  const [showWelcomeBalloon, setShowWelcomeBalloon] = useState(false);

  useEffect(() => {
    void useVfsStore.getState().hydrateVfs();
    void useSystemStore.getState().hydrateWallpaper();
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  useEffect(() => {
    if (bootStage !== 'desktop') {
      return;
    }

    if (!hasAutoLaunchedRef.current) {
      hasAutoLaunchedRef.current = true;

      if (useWindowStore.getState().windows.length === 0) {
        const notepadId = openApp('notepad', { filePath: 'C:/Desktop/README_CV.txt' });
        const viewportW = typeof window !== 'undefined' ? window.innerWidth : 1440;
        const offsetNotepadX = Math.max(360, Math.round(viewportW * 0.44));
        moveWindow(notepadId, offsetNotepadX, 92);

        const aboutId = openApp('about-me');
        const aboutX = Math.max(128, Math.round(viewportW * 0.16));
        moveWindow(aboutId, aboutX, 56);
      }
    }

    if (!hasShownBalloonRef.current) {
      hasShownBalloonRef.current = true;
      setShowWelcomeBalloon(true);
    }
  }, [bootStage, moveWindow, openApp]);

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
        <BsodOverlay />
      </>
    );
  }

  return (
    <div className="relative h-screen w-screen overflow-hidden select-none">
      <DesktopCanvas />

      <div className="pointer-events-none fixed inset-0 bottom-[var(--xp-taskbar-height)]">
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
          className="fixed right-3 bottom-[42px] z-[9200] w-[308px] cursor-pointer rounded-[6px] border border-[#000000] bg-[#FFFFE1] px-3 py-2.5 text-[12px] leading-[16px] text-[#191B24] shadow-[2px_3px_6px_rgba(0,0,0,0.3)]"
        >
          <div className="mb-1 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 font-bold">
              <XpIcon name="info" size={16} />
              <span>Windows XP Portfolio</span>
            </div>
            <button
              type="button"
              aria-label="Close welcome notification"
              onClick={(e) => {
                e.stopPropagation();
                setShowWelcomeBalloon(false);
              }}
              className="flex h-4 w-4 items-center justify-center rounded-[2px] border border-[#ACA899] bg-[#F5F4EA] text-[10px] font-bold leading-none text-[#191B24] hover:bg-[#ECE9D8]"
            >
              X
            </button>
          </div>
          <p className="m-0">
            Welcome to Windows XP Portfolio. Double-click desktop icons, drag files from your PC, or press Alt+R to Run.
          </p>
          {/* Classic XP Balloon Tail pointing toward the System Tray */}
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
        </aside>
      )}

      <StartMenu />

      <div className="fixed inset-x-0 bottom-0 z-[var(--z-taskbar)]">
        <Taskbar />
      </div>

      <BsodOverlay />
    </div>
  );
}
