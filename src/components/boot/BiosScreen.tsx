import React, { useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { BiosChibiStage } from '@/components/boot/BiosChibiStage';
import { retroAudio } from '@/core/audio/retroAudio';
import { PORTFOLIO } from '@/data/portfolio';
import { useVfsStore } from '@/stores/useVfsStore';

export interface BiosScreenProps {
  onComplete: () => void;
  onSkip: () => void;
  onEnterBiosSetup: () => void;
  onEnterBootMenu: () => void;
}

interface BootChoice {
  id: 'boot-xp' | 'bios-setup' | 'boot-menu' | 'skip-desktop';
  hotkey: string;
  label: string;
  description: string;
  action: () => void;
}

export function BiosScreen({
  onComplete,
  onSkip,
  onEnterBiosSetup,
  onEnterBootMenu,
}: BiosScreenProps): React.ReactElement {
  const containerRef = useRef<HTMLDivElement>(null);
  const [memoryKb, setMemoryKb] = useState(65536);
  const [postReady, setPostReady] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);

  const vfsCount = useVfsStore((s) => Object.keys(s.nodes).length);

  const postLines = useMemo(() => {
    const cores = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 4 : 4;
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1440;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 900;

    return [
      {
        id: 'cpu',
        text: `Main Processor : Portfolio Pentium(R) 4 (${cores} Logical Cores @ 2.80GHz)`,
      },
      {
        id: 'vfs',
        text: `Primary Master : XP-VFS Virtual Drive C:\\ (${vfsCount} Nodes, IndexedDB)`,
        status: 'OK',
      },
      {
        id: 'apps',
        text: 'Secondary Master : Retro App Suite v2.0 (17 Modules Ready)',
        status: 'OK',
      },
      {
        id: 'audio',
        text: 'Sound Blaster  : 3-Channel WebAudio Synth Controller IRQ 05',
        status: 'OK',
      },
      {
        id: 'video',
        text: `Display Adapter : Luna SVG Accelerated (${vw}x${vh} 32-bit Color)`,
        status: 'OK',
      },
    ];
  }, [vfsCount]);

  const bootChoices = useMemo<BootChoice[]>(
    () => [
      {
        id: 'boot-xp',
        hotkey: '1 / ENTER',
        label: 'Boot Windows XP Portfolio Edition',
        description: 'Start XP loading screen and Welcome Logon',
        action: onComplete,
      },
      {
        id: 'bios-setup',
        hotkey: '2 / DEL',
        label: 'Enter Phoenix - AwardBIOS Setup Utility',
        description: 'Inspect hardware specs, Quick Boot, theme & PC Health',
        action: onEnterBiosSetup,
      },
      {
        id: 'boot-menu',
        hotkey: '3 / F8',
        label: 'Windows Advanced Boot Menu',
        description: 'Choose Normal, Safe Mode, or Safe Mode with CMD',
        action: onEnterBootMenu,
      },
      {
        id: 'skip-desktop',
        hotkey: '4 / ESC',
        label: 'Skip Directly to Desktop',
        description: 'Jump straight into the Windows XP Luna desktop',
        action: onSkip,
      },
    ],
    [onComplete, onEnterBiosSetup, onEnterBootMenu, onSkip],
  );

  useEffect(() => {
    retroAudio.playBeep();
  }, []);

  // Keyboard navigation: manual choice menu (no auto-boot into OS!)
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Delete' || event.key === 'F2' || event.key === '2') {
        event.preventDefault();
        retroAudio.playClick();
        onEnterBiosSetup();
      } else if (event.key === 'F8' || event.key === '3') {
        event.preventDefault();
        retroAudio.playClick();
        onEnterBootMenu();
      } else if (event.key === '1') {
        event.preventDefault();
        retroAudio.playClick();
        onComplete();
      } else if (event.key === '4') {
        event.preventDefault();
        retroAudio.playClick();
        onSkip();
      } else if (event.key === 'ArrowDown') {
        event.preventDefault();
        setSelectedIndex((prev) => (prev + 1) % bootChoices.length);
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        setSelectedIndex((prev) => (prev - 1 + bootChoices.length) % bootChoices.length);
      } else if (event.key === 'Enter') {
        event.preventDefault();
        retroAudio.playClick();
        bootChoices[selectedIndex]?.action();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [bootChoices, onComplete, onEnterBiosSetup, onEnterBootMenu, onSkip, selectedIndex]);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      setMemoryKb(524288);
      setPostReady(true);
      return;
    }

    const memCounter = { val: 65536 };

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        onComplete: () => {
          setPostReady(true);
        },
      });

      tl.fromTo(
        '[data-bios-header]',
        { opacity: 0 },
        { opacity: 1, duration: 0.2, ease: 'none' },
      )
        .to(memCounter, {
          val: 524288,
          duration: 0.45,
          ease: 'power1.out',
          onUpdate: () => {
            setMemoryKb(Math.round(memCounter.val / 1024) * 1024);
          },
        })
        .from(
          '[data-bios-line]',
          {
            opacity: 0,
            y: 2,
            duration: 0.12,
            stagger: 0.14,
            ease: 'none',
          },
          '-=0.1',
        );
    }, containerRef);

    return () => {
      ctx.revert();
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="relative flex h-full w-full flex-col justify-between overflow-y-auto bg-[#050608] p-5 text-[#D8DCE6] select-none sm:p-8"
      style={{ fontFamily: 'var(--font-mono)' }}
      role="region"
      aria-label="BIOS power-on self-test and boot selector"
    >
      <div className="mx-auto w-full max-w-4xl space-y-4 text-[13px] leading-6">
        <div
          data-bios-header
          className="flex flex-wrap items-start justify-between gap-4 border-b border-[#343B4A] pb-3"
        >
          <div className="space-y-0.5">
            <p className="font-bold tracking-wide text-[#FFFFFF]">
              Phoenix - AwardBIOS v6.00PG, An Energy Star Ally
            </p>
            <p className="text-[#9AA5B8]">
              Copyright (C) 1984-2004, Retro Portfolio Systems Inc.
            </p>
            <p className="pt-0.5 text-[#C5CEDE]">
              XP-LUNA-2004 ACPI BIOS Revision 2026 ({PORTFOLIO.profile.systemSpecs.computerName})
            </p>
          </div>
          <div className="border border-[#5A6A85] bg-[#0B1220] px-3 py-1.5 text-right text-[11px] leading-4 text-[#7CB5FF]">
            <div className="font-bold tracking-wider text-[#FFFFFF]">ENERGY</div>
            <div>STAR COMPLIANT</div>
          </div>
        </div>

        <div data-bios-header className="tabular-nums text-[#E8EEF8]">
          <span>Memory Test : </span>
          <span className="font-bold text-[#FFFFFF]">{memoryKb}K</span>
          <span className="ml-2 text-[#69E06B]">OK</span>
        </div>

        <div className="space-y-1">
          {postLines.map((line) => (
            <div
              key={line.id}
              data-bios-line
              className="flex items-center justify-between gap-4"
            >
              <span>{line.text}</span>
              {line.status ? (
                <span className="shrink-0 font-bold text-[#69E06B]">[{line.status}]</span>
              ) : null}
            </div>
          ))}
        </div>

        {/* Manual Interactive Boot Selector (waits for user choice instead of auto-booting) */}
        <div
          className={`mt-3 border border-[#3E4C66] bg-[#0B101C] p-3.5 transition-opacity duration-200 ${
            postReady ? 'opacity-100' : 'opacity-70'
          }`}
          role="listbox"
          aria-label="BIOS Boot Selection Menu"
        >
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 border-b border-[#253048] pb-1.5 text-[12px]">
            <span className="font-bold text-[#FFE082]">
              {postReady
                ? 'POST COMPLETE - CHOOSE YOUR BOOT OPTION:'
                : 'RUNNING HARDWARE POST - YOU MAY SELECT AN OPTION NOW:'}
            </span>
            <span className="text-[11px] text-[#8E9BB5]">Use Up/Down + Enter or Click</span>
          </div>

          <div className="space-y-1">
            {bootChoices.map((choice, index) => {
              const isSelected = index === selectedIndex;
              return (
                <button
                  key={choice.id}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onMouseEnter={() => setSelectedIndex(index)}
                  onClick={() => {
                    retroAudio.playClick();
                    choice.action();
                  }}
                  className={`flex min-h-[40px] sm:min-h-0 w-full cursor-pointer items-center justify-between gap-3 px-2.5 py-2 sm:py-1.5 text-left text-[12px] transition-colors focus-visible:outline-2 focus-visible:outline-[#FFE082] ${
                    isSelected
                      ? 'bg-[#1D4FA8] text-[#FFFFFF]'
                      : 'bg-transparent text-[#D2DAE8] hover:bg-[#142038]'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <span className="w-3 shrink-0 font-bold text-[#FFE082]">
                      {isSelected ? '>' : ' '}
                    </span>
                    <span className="font-bold">{choice.label}</span>
                    <span
                      className={`hidden truncate text-[11px] sm:inline ${
                        isSelected ? 'text-[#DCE9FF]' : 'text-[#8794AC]'
                      }`}
                    >
                      ({choice.description})
                    </span>
                  </span>
                  <span
                    className={`shrink-0 border px-1.5 py-0.5 text-[10px] font-bold ${
                      isSelected
                        ? 'border-[#FFE082] bg-[#102E6B] text-[#FFE082]'
                        : 'border-[#3B465E] bg-[#0F1624] text-[#9EB0CE]'
                    }`}
                  >
                    {choice.hotkey}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Animated Pixelated K-ON! Chibi Band Stage */}
        <BiosChibiStage />
      </div>

      <div className="mx-auto mt-3 flex w-full max-w-4xl flex-wrap items-center justify-between gap-3 border-t border-[#262C38] pt-3 text-[12px] text-[#9AA5B8]">
        <div>ENTER: Boot OS  |  DEL / F2: BIOS Setup  |  F8: Boot Menu  |  ESC: Skip to Desktop</div>
        <div className="text-[11px] text-[#7CB5FF]">
          Waiting for operator input...
        </div>
      </div>
    </div>
  );
}

export default BiosScreen;
