import React, { useEffect } from 'react';
import { useSystemStore } from '../../stores/useSystemStore';
import { retroAudio } from '../../core/audio/retroAudio';

const IGNORED_KEYS: ReadonlySet<string> = new Set([
  'Shift',
  'Control',
  'Alt',
  'Meta',
  'CapsLock',
  'Tab',
]);

export function BsodOverlay(): React.ReactElement | null {
  const bsodActive = useSystemStore((s) => s.bsodActive);
  const dismissBsod = useSystemStore((s) => s.dismissBsod);

  useEffect(() => {
    if (!bsodActive) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (IGNORED_KEYS.has(event.key)) return;
      event.preventDefault();
      retroAudio.playClick();
      dismissBsod();
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [bsodActive, dismissBsod]);

  if (!bsodActive) {
    return null;
  }

  const handleReboot = () => {
    retroAudio.playClick();
    dismissBsod();
  };

  return (
    <div
      className="fixed inset-0 z-[var(--z-bsod)] flex items-center justify-center bg-[#0000AA] p-6 text-[#FFFFFF] select-none sm:p-12"
      style={{
        fontFamily: 'var(--font-mono)',
      }}
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="bsod-title"
      onClick={handleReboot}
    >
      <div className="w-full max-w-[760px] space-y-6 text-[13px] leading-6 sm:text-[14px]">
        <div className="flex justify-center">
          <span
            id="bsod-title"
            className="bg-[#AAAAAA] px-3 py-0.5 text-[14px] font-bold tracking-wide text-[#0000AA]"
          >
            Windows XP
          </span>
        </div>

        <p>
          A problem has been detected and Windows has been shut down to prevent
          damage to your portfolio session.
        </p>

        <p className="font-bold tracking-wide text-[#FFFFFF]">
          PORTFOLIO_OVERFLOW_EXCEPTION
        </p>

        <p>
          If this is the first time you have seen this Stop error screen,
          restart your desktop session. If this screen appears again, follow
          these steps:
        </p>

        <ul className="list-disc space-y-1.5 pl-6 text-[#E2E8FF]">
          <li>
            Verify that your browser has enough coffee to inspect every retro
            app and project case study.
          </li>
          <li>
            Disable experimental nostalgic overclocking in Display Properties or
            run System Restore from the Start menu.
          </li>
          <li>
            Press ESC, any key, or click anywhere below to return safely to your
            Windows XP desktop with all files intact.
          </li>
        </ul>

        <div className="space-y-1 pt-2 text-[#D5E0FF]">
          <p>Technical information:</p>
          <p className="font-bold text-[#FFFFFF]">
            *** STOP: 0x00000050 (0xF8A2104C, 0x00000001, 0x20011025, 0x00000000)
          </p>
          <p>*** LUNA_SHELL.SYS - Address F8A2104C base at F8A00000, DateStamp 3b7d855c</p>
        </div>

        <div className="pt-4 text-center">
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              handleReboot();
            }}
            className="border border-[#FFFFFF] bg-[#000088] px-5 py-2 text-[13px] font-bold text-[#FFFFFF] transition-colors hover:bg-[#FFFFFF] hover:text-[#0000AA] focus-visible:outline-2 focus-visible:outline-[#FFE082]"
          >
            Press any key or click to reboot to Desktop
          </button>
        </div>
      </div>
    </div>
  );
}

export default BsodOverlay;
