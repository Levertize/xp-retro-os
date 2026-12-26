import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { useSystemStore } from '@/stores/useSystemStore';
import { XpIcon } from '../icons/XpIcons';

export interface XpLoadingScreenProps {
  onComplete: () => void;
  onSkip: () => void;
  onEnterBootMenu: () => void;
}

export function XpLoadingScreen({
  onComplete,
  onSkip,
  onEnterBootMenu,
}: XpLoadingScreenProps): React.ReactElement {
  const bootMode = useSystemStore((s) => s.bootMode);
  const containerRef = useRef<HTMLDivElement>(null);
  const blocksRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'F8') {
        event.preventDefault();
        onEnterBootMenu();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onEnterBootMenu]);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      const timer = window.setTimeout(onComplete, 900);
      return () => window.clearTimeout(timer);
    }

    const ctx = gsap.context(() => {
      if (blocksRef.current) {
        gsap.fromTo(
          blocksRef.current,
          { x: -56 },
          {
            x: 196,
            duration: 1.05,
            ease: 'none',
            repeat: -1,
          },
        );
      }

      gsap.delayedCall(2.0, () => {
        onComplete();
      });
    }, containerRef);

    return () => {
      ctx.revert();
    };
  }, [onComplete]);

  return (
    <div
      ref={containerRef}
      className="relative flex h-full w-full flex-col justify-between bg-[#000000] p-8 text-[#FFFFFF] select-none"
      role="region"
      aria-label="Windows XP startup loading"
    >
      <div aria-hidden="true" />

      <div className="mx-auto flex flex-col items-center gap-10">
        {/* Iconic XP Boot Lockup */}
        <div className="flex flex-col items-center gap-3">
          <div className="flex items-center gap-4">
            <XpIcon name="xp-flag" size={56} />
            <div className="flex flex-col">
              <span
                className="text-[11px] font-bold tracking-[0.22em] text-[#B8C6DF] uppercase"
                style={{ fontFamily: 'var(--font-ui)' }}
              >
                Retro Portfolio
              </span>
              <div
                className="flex items-start leading-none"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                <span className="text-[40px] font-bold tracking-tight text-[#FFFFFF]">
                  Windows
                </span>
                <span className="ml-1 text-[22px] font-extrabold text-[#FF6B1A]">
                  XP
                </span>
              </div>
              <span
                className="mt-1 text-[14px] font-semibold tracking-wide text-[#DCE7F8]"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Portfolio Edition
              </span>
            </div>
          </div>
        </div>

        {/* Classic dark recessed progress bar with 3 glowing blue blocks */}
        <div className="flex flex-col items-center gap-3">
          <div
            className="relative h-[18px] w-[196px] overflow-hidden rounded-[4px] border border-[#7E8BA3] bg-[#080B12] p-[2px]"
            style={{
              boxShadow:
                'inset 0 1px 3px rgba(0, 0, 0, 0.9), 0 0 0 1px #1E2534',
            }}
            role="progressbar"
            aria-label="Loading Windows XP"
            aria-busy="true"
          >
            <div
              ref={blocksRef}
              className="flex h-full items-center gap-[3px]"
              style={{ width: '48px' }}
            >
              {[0, 1, 2].map((index) => (
                <span
                  key={index}
                  className="h-full w-[13px] shrink-0 rounded-[1px]"
                  style={{
                    background:
                      'linear-gradient(180deg, #8AC5FF 0%, #3A8BFF 35%, #1659D6 72%, #0D3EA8 100%)',
                    boxShadow: '0 0 6px rgba(61, 149, 255, 0.7)',
                  }}
                />
              ))}
            </div>
          </div>

          {bootMode !== 'normal' && (
            <div
              className="text-[12px] font-bold tracking-wide text-[#E5EEFF]"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {bootMode === 'safe-cmd'
                ? 'Loading Safe Mode with Command Prompt...'
                : 'Loading Safe Mode...'}
            </div>
          )}
        </div>
      </div>

      {/* Bottom footer bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 text-[12px] text-[#9EA8BA]">
        <span>Copyright (C) Retro Portfolio OS</span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onEnterBootMenu}
            className="cursor-pointer rounded-[3px] border border-[#4E5A70] bg-[#121621] px-3 py-1.5 text-[12px] font-bold text-[#D8E6FF] transition-colors hover:border-[#7BB2FF] hover:bg-[#1A253B] focus-visible:outline-2 focus-visible:outline-[#3D95FF]"
          >
            Boot Menu (F8)
          </button>
          <button
            type="button"
            onClick={onSkip}
            className="cursor-pointer rounded-[3px] border border-[#4E5A70] bg-[#121621] px-3.5 py-1.5 text-[12px] font-bold text-[#F0F4FA] transition-colors hover:border-[#7BB2FF] hover:bg-[#1A253B] focus-visible:outline-2 focus-visible:outline-[#3D95FF]"
          >
            Skip Boot (ESC)
          </button>
        </div>
      </div>
    </div>
  );
}

export default XpLoadingScreen;
