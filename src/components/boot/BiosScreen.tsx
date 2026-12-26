import React, { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';

export interface BiosScreenProps {
  onComplete: () => void;
  onSkip: () => void;
}

const POST_LINES: ReadonlyArray<{ id: string; text: string; status?: string }> = [
  { id: 'cpu', text: 'Main Processor : Portfolio Pentium(R) 4 CPU 2.80GHz' },
  { id: 'vfs', text: 'Primary Master : XP-VFS Virtual Drive C:\\ (IndexedDB Ready)', status: 'OK' },
  { id: 'apps', text: 'Secondary Master : Retro App Suite v2001.5 (12 Modules)', status: 'OK' },
  { id: 'audio', text: 'Sound Blaster  : WebAudio Synth Controller IRQ 05', status: 'OK' },
  { id: 'video', text: 'Display Adapter : Luna SVG Accelerated 32-bit Color', status: 'OK' },
  { id: 'boot', text: 'Booting from C:\\WINDOWS\\SYSTEM32\\NTOSKRNL.EXE ...' },
];

export function BiosScreen({ onComplete, onSkip }: BiosScreenProps): React.ReactElement {
  const containerRef = useRef<HTMLDivElement>(null);
  const [memoryKb, setMemoryKb] = useState(65536);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      setMemoryKb(524288);
      const timer = window.setTimeout(onComplete, 600);
      return () => window.clearTimeout(timer);
    }

    const memCounter = { val: 65536 };

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        onComplete: () => {
          onComplete();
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
            stagger: 0.16,
            ease: 'none',
          },
          '-=0.1',
        )
        .to({}, { duration: 0.35 });
    }, containerRef);

    return () => {
      ctx.revert();
    };
  }, [onComplete]);

  return (
    <div
      ref={containerRef}
      className="relative flex h-full w-full flex-col justify-between bg-[#050608] p-6 text-[#D8DCE6] select-none sm:p-10"
      style={{ fontFamily: 'var(--font-mono)' }}
      role="region"
      aria-label="BIOS power-on self-test"
    >
      <div className="max-w-3xl space-y-5 text-[13px] leading-6">
        <div data-bios-header className="flex flex-wrap items-start justify-between gap-4 border-b border-[#343B4A] pb-4">
          <div className="space-y-0.5">
            <p className="font-bold tracking-wide text-[#FFFFFF]">
              Phoenix - AwardBIOS v6.00PG, An Energy Star Ally
            </p>
            <p className="text-[#9AA5B8]">
              Copyright (C) 1984-2004, Retro Portfolio Systems Inc.
            </p>
            <p className="pt-1 text-[#C5CEDE]">
              XP-LUNA-2004 ACPI BIOS Revision 1012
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

        <div className="space-y-1.5 pt-1">
          {POST_LINES.map((line) => (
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
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#262C38] pt-4 text-[12px] text-[#9AA5B8]">
        <div>Press DEL to enter SETUP, ESC to skip startup sequence</div>
        <button
          type="button"
          onClick={onSkip}
          className="border border-[#5D6A82] bg-[#131824] px-3.5 py-1.5 text-[12px] font-bold text-[#F0F4FA] transition-colors hover:border-[#8DB7FF] hover:bg-[#1C2840] focus-visible:outline-2 focus-visible:outline-[#3D95FF]"
        >
          Skip Boot (ESC)
        </button>
      </div>
    </div>
  );
}

export default BiosScreen;
