import React, { useEffect, useRef, useState } from 'react';
import { retroAudio } from '@/core/audio/retroAudio';

interface ChibiSpec {
  id: 'yui' | 'mio' | 'ritsu' | 'mugi' | 'azusa';
  name: string;
  role: string;
  behavior: 'walk' | 'idle';
  poseA: string;
  poseB: string;
  initialXPercent: number;
  minXPercent: number;
  maxXPercent: number;
  speedPercentPerSec: number;
  initialFacing: 1 | -1;
  frameIntervalMs: number;
  accentColor: string;
  quotes: string[];
}

const SPRITE_BASE = `${import.meta.env.BASE_URL}sprites/kon/`;

const KON_CHIBIS: ReadonlyArray<ChibiSpec> = [
  {
    id: 'yui',
    name: 'Yui',
    role: 'Guitar (Walking)',
    behavior: 'walk',
    poseA: `${SPRITE_BASE}yui-1.png`,
    poseB: `${SPRITE_BASE}yui-2.png`,
    initialXPercent: 14,
    minXPercent: 4,
    maxXPercent: 44,
    speedPercentPerSec: 6.4,
    initialFacing: 1,
    frameIntervalMs: 310,
    accentColor: '#FFCF5C',
    quotes: ['Fuwa Fuwa Boot!', 'Gitaa ready!', 'Press Enter to boot~'],
  },
  {
    id: 'ritsu',
    name: 'Ritsu',
    role: 'Drums (Marching)',
    behavior: 'walk',
    poseA: `${SPRITE_BASE}ritsu-1.png`,
    poseB: `${SPRITE_BASE}ritsu-2.png`,
    initialXPercent: 48,
    minXPercent: 30,
    maxXPercent: 72,
    speedPercentPerSec: 8.2,
    initialFacing: -1,
    frameIntervalMs: 250,
    accentColor: '#FFD93B',
    quotes: ['1, 2, 3, 4! Boot!', 'Try DEL for BIOS!', 'Buchou on patrol!'],
  },
  {
    id: 'azusa',
    name: 'Azusa',
    role: 'Guitar (Patrolling)',
    behavior: 'walk',
    poseA: `${SPRITE_BASE}azusa-1.png`,
    poseB: `${SPRITE_BASE}azusa-2.png`,
    initialXPercent: 76,
    minXPercent: 56,
    maxXPercent: 93,
    speedPercentPerSec: 5.2,
    initialFacing: -1,
    frameIntervalMs: 340,
    accentColor: '#FF6B7A',
    quotes: ['Nyan~ Check F8 too!', 'Focus on practice!', 'All drives OK!'],
  },
  {
    id: 'mio',
    name: 'Mio',
    role: 'Bass (Idle Groove)',
    behavior: 'idle',
    poseA: `${SPRITE_BASE}mio-1.png`,
    poseB: `${SPRITE_BASE}mio-2.png`,
    initialXPercent: 28,
    minXPercent: 28,
    maxXPercent: 28,
    speedPercentPerSec: 0,
    initialFacing: 1,
    frameIntervalMs: 680,
    accentColor: '#7CB5FF',
    quotes: ['D-don\'t stare...', 'Bassline synced.', 'System memory OK.'],
  },
  {
    id: 'mugi',
    name: 'Mugi',
    role: 'Tea Time (Idle)',
    behavior: 'idle',
    poseA: `${SPRITE_BASE}mugi-1.png`,
    poseB: `${SPRITE_BASE}mugi-2.png`,
    initialXPercent: 64,
    minXPercent: 64,
    maxXPercent: 64,
    speedPercentPerSec: 0,
    initialFacing: -1,
    frameIntervalMs: 760,
    accentColor: '#FFE599',
    quotes: ['Tea while booting?', 'Brought strawberry cake!', 'So cozy in BIOS~'],
  },
];

interface ChibiRuntime {
  x: number;
  facing: 1 | -1;
  frame: 0 | 1;
  hopUntil: number;
  quote: string | null;
  quoteUntil: number;
  quoteIndex: number;
  lastFrameAt: number;
}

function createInitialRuntime(): Record<ChibiSpec['id'], ChibiRuntime> {
  const now = performance.now();
  const map = {} as Record<ChibiSpec['id'], ChibiRuntime>;
  for (const chibi of KON_CHIBIS) {
    map[chibi.id] = {
      x: chibi.initialXPercent,
      facing: chibi.initialFacing,
      frame: 0,
      hopUntil: 0,
      quote: null,
      quoteUntil: 0,
      quoteIndex: 0,
      lastFrameAt: now,
    };
  }
  return map;
}

export function BiosChibiStage(): React.ReactElement {
  const [paused, setPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [runtime, setRuntime] = useState<Record<ChibiSpec['id'], ChibiRuntime>>(() =>
    createInitialRuntime(),
  );

  const runtimeRef = useRef(runtime);
  runtimeRef.current = runtime;

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const handler = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  useEffect(() => {
    if (paused || reducedMotion) return;

    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const dtSec = Math.min(0.05, Math.max(0, (now - lastTs) / 1000));
      lastTs = now;

      const prev = runtimeRef.current;
      let changed = false;
      const next = { ...prev };

      for (const spec of KON_CHIBIS) {
        const cur = prev[spec.id];
        let x = cur.x;
        let facing = cur.facing;
        let frame = cur.frame;
        let lastFrameAt = cur.lastFrameAt;
        let quote = cur.quote;
        let quoteUntil = cur.quoteUntil;

        if (spec.behavior === 'walk') {
          x += facing * spec.speedPercentPerSec * dtSec;
          if (x >= spec.maxXPercent) {
            x = spec.maxXPercent;
            facing = -1;
          } else if (x <= spec.minXPercent) {
            x = spec.minXPercent;
            facing = 1;
          }
          changed = true;
        }

        if (now - lastFrameAt >= spec.frameIntervalMs) {
          frame = frame === 0 ? 1 : 0;
          lastFrameAt = now;
          changed = true;
        }

        if (quote && now >= quoteUntil) {
          quote = null;
          quoteUntil = 0;
          changed = true;
        }

        if (
          x !== cur.x ||
          facing !== cur.facing ||
          frame !== cur.frame ||
          quote !== cur.quote ||
          lastFrameAt !== cur.lastFrameAt
        ) {
          next[spec.id] = {
            ...cur,
            x,
            facing,
            frame,
            lastFrameAt,
            quote,
            quoteUntil,
          };
        }
      }

      if (changed) {
        runtimeRef.current = next;
        setRuntime(next);
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [paused, reducedMotion]);

  const handleChibiClick = (spec: ChibiSpec) => {
    retroAudio.playClick();
    const now = performance.now();
    setRuntime((prev) => {
      const cur = prev[spec.id];
      const nextQuote = spec.quotes[cur.quoteIndex % spec.quotes.length];
      return {
        ...prev,
        [spec.id]: {
          ...cur,
          frame: cur.frame === 0 ? 1 : 0,
          facing: spec.behavior === 'walk' ? (cur.facing === 1 ? -1 : 1) : cur.facing,
          hopUntil: now + 380,
          quote: nextQuote,
          quoteUntil: now + 2600,
          quoteIndex: cur.quoteIndex + 1,
          lastFrameAt: now,
        },
      };
    });
  };

  const now = performance.now();

  return (
    <section
      aria-label="K-ON Pixel Chibi BIOS Stage"
      className="relative mt-3 w-full border border-[#252D3D] bg-[#080B12]/90 px-3 pt-2 pb-1"
    >
      <div className="mb-1 flex items-center justify-between gap-2 text-[11px] text-[#8E9BB5]">
        <span>HTT Light Music Club [Sprite Stage] - Click any chibi to interact</span>
        <button
          type="button"
          onClick={() => setPaused((p) => !p)}
          className="cursor-pointer border border-[#3B465E] bg-[#111726] px-2 py-0.5 text-[10px] font-bold text-[#C9D6EE] hover:border-[#6EA5FF] hover:text-white focus-visible:outline-2 focus-visible:outline-[#3D95FF]"
        >
          {paused ? 'Resume Stage' : 'Pause Stage'}
        </button>
      </div>

      {/* Pixel Stage Ground */}
      <div className="relative h-[146px] w-full overflow-x-hidden overflow-y-visible pt-4">
        {/* Subtle retro CRT scan/floor guide line */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-[14px] border-t border-dashed border-[#2C3850]"
        />

        {KON_CHIBIS.map((spec) => {
          const state = runtime[spec.id];
          const isHopping = now < state.hopUntil;
          const stepBobPx =
            !paused && !reducedMotion
              ? spec.behavior === 'walk'
                ? state.frame === 1
                  ? -4
                  : 0
                : state.frame === 1
                  ? -2
                  : 0
              : 0;
          const totalLiftPx = isHopping ? -12 : stepBobPx;
          const imgSrc = state.frame === 0 ? spec.poseA : spec.poseB;

          return (
            <div
              key={spec.id}
              className="absolute bottom-[12px] flex flex-col items-center"
              style={{
                left: `${state.x}%`,
                transform: 'translateX(-50%)',
                zIndex: spec.behavior === 'walk' ? 20 : 10,
              }}
            >
              {state.quote ? (
                <div
                  role="status"
                  className="mb-1 max-w-[160px] truncate border border-[#6E86B8] bg-[#101829] px-2 py-0.5 text-[10px] font-bold whitespace-nowrap shadow-[2px_2px_0_rgba(0,0,0,0.65)]"
                  style={{ color: spec.accentColor }}
                >
                  {state.quote}
                </div>
              ) : null}

              <button
                type="button"
                onClick={() => handleChibiClick(spec)}
                aria-label={`${spec.name} - ${spec.role}`}
                title={`${spec.name} (${spec.role}) - Click to interact`}
                className="group relative flex cursor-pointer flex-col items-center border-0 bg-transparent p-0 focus-visible:outline-2 focus-visible:outline-[#FFE082]"
              >
                <img
                  src={imgSrc}
                  alt={`${spec.name} pixel chibi`}
                  width={80}
                  height={80}
                  draggable={false}
                  style={{
                    imageRendering: 'pixelated',
                    transform: `translateY(${totalLiftPx}px) scaleX(${state.facing})`,
                    transition: isHopping ? 'transform 120ms ease-out' : 'transform 90ms linear',
                    filter: 'drop-shadow(0 2px 0 rgba(0, 0, 0, 0.75))',
                  }}
                  className="h-[80px] w-[80px] select-none"
                />
                {/* Tiny pixel shadow under feet */}
                <span
                  aria-hidden="true"
                  className="mt-[-4px] block h-[4px] w-[36px] rounded-full bg-[#000000]/75"
                />
                <span
                  className="mt-0.5 text-[10px] font-bold tracking-wide opacity-80 group-hover:opacity-100"
                  style={{ color: spec.accentColor }}
                >
                  {spec.name}
                </span>
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export default BiosChibiStage;
