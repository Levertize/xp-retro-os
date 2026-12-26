import React, { useState } from 'react';
import { XpIcon } from '@/components/icons/XpIcons';
import { retroAudio } from '@/core/audio/retroAudio';
import { useViewportInfo } from '@/core/useMobileViewport';

const DISMISS_SESSION_KEY = 'xp-mobile-portrait-dismissed';

function readInitialDismissed(): boolean {
  try {
    return window.sessionStorage.getItem(DISMISS_SESSION_KEY) === '1';
  } catch {
    return false;
  }
}

export function MobileOrientationAlert(): React.ReactElement | null {
  const { isPortraitMobile } = useViewportInfo();
  const [dismissed, setDismissed] = useState<boolean>(() => readInitialDismissed());

  // Automatically hide in landscape or if the user opted to continue in portrait
  if (!isPortraitMobile || dismissed) {
    return null;
  }

  const handleContinuePortrait = () => {
    retroAudio.playClick();
    setDismissed(true);
    try {
      window.sessionStorage.setItem(DISMISS_SESSION_KEY, '1');
    } catch {
      // Ignore storage failures in private browsing modes
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="xp-landscape-alert-title"
      aria-describedby="xp-landscape-alert-desc"
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 p-4 select-none"
    >
      <div className="xp-window xp-window--active w-full max-w-[348px] overflow-hidden">
        {/* Classic XP Luna Dialog Titlebar */}
        <header className="xp-titlebar xp-titlebar--active">
          <div className="xp-titlebar-title">
            <XpIcon name="display-properties" size={16} className="shrink-0" />
            <span id="xp-landscape-alert-title" className="truncate">
              Display Resolution Notice
            </span>
          </div>
          <div className="xp-caption-controls">
            <button
              type="button"
              onClick={handleContinuePortrait}
              aria-label="Close notice and continue in portrait"
              title="Close"
              className="xp-caption-btn xp-caption-btn--close"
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

        {/* Dialog Body */}
        <div className="flex flex-col gap-4 bg-[var(--xp-surface)] p-4 text-[var(--xp-ink)]">
          {/* Animated Phone Rotate Illustration */}
          <div
            className="flex flex-col items-center justify-center gap-2 rounded-[2px] border border-[#919B9C] bg-[#0B2A6F] px-4 py-4 text-white"
            style={{
              background:
                'radial-gradient(circle at 50% 35%, #245EDB 0%, #103285 72%, #0A225C 100%)',
            }}
          >
            <div className="relative flex h-[64px] w-[112px] items-center justify-center">
              {/* Target Landscape Outline */}
              <svg
                width="82"
                height="48"
                viewBox="0 0 82 48"
                aria-hidden="true"
                className="opacity-35"
              >
                <rect
                  x="2"
                  y="2"
                  width="78"
                  height="44"
                  rx="6"
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth="2"
                  strokeDasharray="4 3"
                />
              </svg>

              {/* Rotating Device SVG */}
              <svg
                width="34"
                height="56"
                viewBox="0 0 34 56"
                aria-hidden="true"
                className="xp-rotate-phone-anim absolute"
              >
                <rect
                  x="2"
                  y="2"
                  width="30"
                  height="52"
                  rx="5"
                  fill="#192338"
                  stroke="#FFFFFF"
                  strokeWidth="2"
                />
                <rect x="5" y="8" width="24" height="36" rx="1.5" fill="#4BA3FF" />
                {/* Tiny XP bliss hill inside screen */}
                <path d="M5 34 Q17 28 29 33 L29 44 L5 44 Z" fill="#5CB834" />
                <rect x="5" y="40" width="24" height="4" fill="#1F5AD1" />
                <circle cx="17" cy="49" r="2" fill="#C7D6F5" />
              </svg>
            </div>

            <span
              className="text-[11px] font-bold tracking-wide text-[#FFE082] uppercase"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              Rotate Device to Landscape
            </span>
          </div>

          {/* Notice Copy */}
          <div className="flex items-start gap-3">
            <span className="mt-0.5 shrink-0">
              <XpIcon name="info" size={28} />
            </span>
            <div id="xp-landscape-alert-desc" className="space-y-2 text-[12px] leading-[1.45]">
              <p className="font-bold text-[#003399]">
                For the full experience, we recommend opening this project in Desktop view on a PC
                or laptop.
              </p>
              <p className="text-[var(--xp-ink)]">
                <strong>Using a phone?</strong> Please rotate your device to{' '}
                <strong>Landscape mode</strong> so desktop windows, Winamp 10-band EQ, MS Paint, and
                the Start taskbar fit comfortably.
              </p>
              <p className="text-[11px] text-[var(--xp-ink-muted)]">
                This notice disappears automatically as soon as your screen rotates to landscape.
              </p>
            </div>
          </div>

          {/* Actions (44px+ touch friendly) */}
          <div className="flex flex-col gap-2 border-t border-[#D4D0C8] pt-3">
            <button
              type="button"
              onClick={handleContinuePortrait}
              className="xp-btn xp-btn-primary min-h-[44px] w-full text-[13px] font-bold"
            >
              Continue in Portrait Anyway
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default MobileOrientationAlert;
