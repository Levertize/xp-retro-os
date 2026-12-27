import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { motion, useMotionValue, useSpring, type MotionValue } from 'motion/react';
import { recapBgm } from '@/apps/recap/recapAudio';
import './recapCursor.css';

export type RecapBurstKind = 'tap' | 'chibi' | 'pet' | 'bloom';

export type SpawnRecapBurstFn = (
  clientX: number,
  clientY: number,
  kind?: RecapBurstKind,
) => void;

export interface RecapPointerMotionValue {
  pointerXNorm: MotionValue<number>;
  pointerYNorm: MotionValue<number>;
  isInside: MotionValue<number>;
}

export interface RecapCursorLayerProps {
  reducedMotion: boolean;
  onHoldPauseChange?: (holding: boolean) => void;
  onStageClick?: (xNorm: number, yNorm: number) => void;
  children: React.ReactNode;
}

export const RecapPointerContext = createContext<RecapPointerMotionValue | null>(null);
export const RecapBurstContext = createContext<SpawnRecapBurstFn>(() => {});

export function useRecapPointerMotion(): RecapPointerMotionValue {
  const ctx = useContext(RecapPointerContext);
  const fallbackX = useMotionValue(0.5);
  const fallbackY = useMotionValue(0.5);
  const fallbackInside = useMotionValue(0);

  return useMemo(
    () =>
      ctx ?? {
        pointerXNorm: fallbackX,
        pointerYNorm: fallbackY,
        isInside: fallbackInside,
      },
    [ctx, fallbackX, fallbackY, fallbackInside],
  );
}

export function useRecapBurst(): SpawnRecapBurstFn {
  return useContext(RecapBurstContext);
}

interface RippleParticle {
  x: number;
  y: number;
  startR: number;
  endR: number;
  lineWidth: number;
  color: string;
  alpha: number;
  bornAt: number;
  delayMs: number;
  durationMs: number;
}

interface SparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rotation: number;
  vRot: number;
  shape: 'diamond' | 'dash' | 'dot';
  color: string;
  bornAt: number;
  durationMs: number;
}

interface NoteParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  swayAmp: number;
  swayPhase: number;
  scale: number;
  color: string;
  bornAt: number;
  durationMs: number;
}

interface HoldChargeState {
  active: boolean;
  x: number;
  y: number;
  startedAt: number;
  pulsed: boolean;
}

interface MagneticRecord {
  el: HTMLElement;
  baseCx: number;
  baseCy: number;
  halfW: number;
  halfH: number;
  origTransform: string;
  origTransition: string;
}

type CursorHoverMode = 'idle' | 'interactive' | 'magnetic' | 'chibi';

const SPARK_COLORS = ['#003FAF', '#14151A', '#8B9DC3'] as const;
const HOLD_THRESHOLD_MS = 180;
const HOLD_FULL_CHARGE_MS = 720;
const MAX_MAGNETIC_OFFSET_PX = 4;

const INTERACTIVE_SELECTOR =
  'button, a, input, select, textarea, [role="button"], [data-chibi-hit="true"]';

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function drawEighthNote(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  alpha: number,
  color: string,
): void {
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.65;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Tilted oval notehead
  ctx.beginPath();
  ctx.ellipse(0, 0, 4.1, 3.0, -0.35, 0, Math.PI * 2);
  ctx.fill();

  // Crisp vertical stem
  ctx.beginPath();
  ctx.moveTo(3.3, -0.6);
  ctx.lineTo(3.3, -13.8);
  ctx.stroke();

  // Curved eighth-note flag
  ctx.beginPath();
  ctx.moveTo(3.3, -13.8);
  ctx.quadraticCurveTo(10.2, -10.8, 8.0, -5.2);
  ctx.stroke();

  ctx.restore();
}

function useIsFinePointer(): boolean {
  const [fine, setFine] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(hover: hover) and (pointer: fine)');
    const onChange = (event: MediaQueryListEvent) => setFine(event.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return fine;
}

export const RecapCursorLayer: React.FC<RecapCursorLayerProps> = ({
  reducedMotion,
  onHoldPauseChange,
  onStageClick,
  children,
}) => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isFinePointer = useIsFinePointer();
  const enableCustomCursor = isFinePointer && !reducedMotion;

  // Normalized pointer motion values shared with RecapChibiStage (zero re-renders)
  const pointerXNorm = useMotionValue(0.5);
  const pointerYNorm = useMotionValue(0.5);
  const isInside = useMotionValue(0);

  // Stage-local pixel motion values for custom cursor dot & spring reticle
  const cursorX = useMotionValue(-100);
  const cursorY = useMotionValue(-100);
  const reticleX = useSpring(cursorX, { stiffness: 420, damping: 32, mass: 0.45 });
  const reticleY = useSpring(cursorY, { stiffness: 420, damping: 32, mass: 0.45 });
  const cursorOpacity = useMotionValue(0);
  const reticleScale = useSpring(1, { stiffness: 360, damping: 28, mass: 0.45 });
  const dotScale = useSpring(1, { stiffness: 520, damping: 30, mass: 0.35 });
  const petBadgeOpacity = useSpring(0, { stiffness: 420, damping: 30 });
  const petBadgeScale = useSpring(0.86, { stiffness: 420, damping: 28 });

  // Refs for zero-render interaction state & canvas particle pools
  const hoverModeRef = useRef<CursorHoverMode>('idle');
  const isPointerDownRef = useRef(false);
  const magneticRef = useRef<MagneticRecord | null>(null);
  const ripplesRef = useRef<RippleParticle[]>([]);
  const sparksRef = useRef<SparkParticle[]>([]);
  const notesRef = useRef<NoteParticle[]>([]);
  const holdChargeRef = useRef<HoldChargeState>({
    active: false,
    x: 0,
    y: 0,
    startedAt: 0,
    pulsed: false,
  });
  const holdTimerRef = useRef<number | null>(null);
  const holdTriggeredRef = useRef(false);
  const openStageDownRef = useRef<{
    active: boolean;
    x: number;
    y: number;
    xNorm: number;
    yNorm: number;
  }>({ active: false, x: 0, y: 0, xNorm: 0.5, yNorm: 0.5 });

  const rafIdRef = useRef<number | null>(null);
  const lastFrameTimeRef = useRef<number>(0);
  const canvasSizeRef = useRef<{ width: number; height: number; dpr: number }>({
    width: 0,
    height: 0,
    dpr: 1,
  });

  const onHoldPauseChangeRef = useRef(onHoldPauseChange);
  const onStageClickRef = useRef(onStageClick);
  const reducedMotionRef = useRef(reducedMotion);
  onHoldPauseChangeRef.current = onHoldPauseChange;
  onStageClickRef.current = onStageClick;
  reducedMotionRef.current = reducedMotion;

  const applyCursorVisuals = useCallback(
    (mode: CursorHoverMode, pressed: boolean, holding: boolean) => {
      if (pressed) {
        dotScale.set(0.55);
        reticleScale.set(holding ? 1.62 : 0.82);
      } else if (mode === 'chibi') {
        dotScale.set(0.72);
        reticleScale.set(1.52);
      } else if (mode === 'magnetic') {
        dotScale.set(0.68);
        reticleScale.set(1.4);
      } else if (mode === 'interactive') {
        dotScale.set(0.8);
        reticleScale.set(1.24);
      } else {
        dotScale.set(1);
        reticleScale.set(1);
      }

      const showPet = mode === 'chibi' && !holding;
      petBadgeOpacity.set(showPet ? 1 : 0);
      petBadgeScale.set(showPet ? 1 : 0.86);
    },
    [dotScale, reticleScale, petBadgeOpacity, petBadgeScale],
  );

  const releaseMagnetic = useCallback(() => {
    const rec = magneticRef.current;
    if (!rec) return;
    magneticRef.current = null;
    const { el, origTransform, origTransition } = rec;
    el.style.transition = 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)';
    el.style.transform = origTransform;
    window.setTimeout(() => {
      if (magneticRef.current?.el !== el) {
        el.style.transition = origTransition;
      }
    }, 235);
  }, []);

  const syncCanvasResolution = useCallback(() => {
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    if (!stage || !canvas) return;

    const rect = stage.getBoundingClientRect();
    const width = Math.max(1, Math.round(rect.width));
    const height = Math.max(1, Math.round(rect.height));
    const dpr = Math.min(2, window.devicePixelRatio || 1);

    if (
      canvasSizeRef.current.width === width &&
      canvasSizeRef.current.height === height &&
      canvasSizeRef.current.dpr === dpr
    ) {
      return;
    }

    canvasSizeRef.current = { width, height, dpr };
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
  }, []);

  const renderFrame = useCallback((now: number) => {
    const canvas = canvasRef.current;
    if (!canvas) {
      rafIdRef.current = null;
      return;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      rafIdRef.current = null;
      return;
    }

    const dt = lastFrameTimeRef.current
      ? Math.min(0.05, (now - lastFrameTimeRef.current) / 1000)
      : 0.016;
    lastFrameTimeRef.current = now;

    const { width, height, dpr } = canvasSizeRef.current;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    // 1. Expanding concentric hairline ripples
    const nextRipples: RippleParticle[] = [];
    for (const r of ripplesRef.current) {
      const elapsed = now - r.bornAt - r.delayMs;
      if (elapsed < 0) {
        nextRipples.push(r);
        continue;
      }
      const progress = elapsed / r.durationMs;
      if (progress >= 1) continue;

      const eased = easeOutCubic(progress);
      const radius = r.startR + (r.endR - r.startR) * eased;
      const alpha = r.alpha * (1 - progress);

      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.strokeStyle = r.color;
      ctx.lineWidth = r.lineWidth;
      ctx.beginPath();
      ctx.arc(r.x, r.y, radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      nextRipples.push(r);
    }
    ripplesRef.current = nextRipples;

    // 2. Geometric micro-sparks
    const nextSparks: SparkParticle[] = [];
    const drag = Math.pow(0.91, dt * 60);
    for (const s of sparksRef.current) {
      const elapsed = now - s.bornAt;
      const progress = elapsed / s.durationMs;
      if (progress >= 1) continue;

      s.vx *= drag;
      s.vy = s.vy * drag + 16 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.rotation += s.vRot * dt;

      const alpha = 1 - Math.pow(progress, 1.5);
      const scale = 1 - progress * 0.35;

      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.translate(s.x, s.y);
      ctx.rotate(s.rotation);
      ctx.scale(scale, scale);
      ctx.fillStyle = s.color;

      if (s.shape === 'diamond') {
        ctx.beginPath();
        ctx.moveTo(0, -s.size);
        ctx.lineTo(s.size * 0.72, 0);
        ctx.lineTo(0, s.size);
        ctx.lineTo(-s.size * 0.72, 0);
        ctx.closePath();
        ctx.fill();
      } else if (s.shape === 'dash') {
        ctx.fillRect(-s.size * 1.15, -0.85, s.size * 2.3, 1.7);
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, s.size * 0.55, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      nextSparks.push(s);
    }
    sparksRef.current = nextSparks;

    // 3. Vector eighth-notes
    const nextNotes: NoteParticle[] = [];
    for (const n of notesRef.current) {
      const elapsed = now - n.bornAt;
      const progress = elapsed / n.durationMs;
      if (progress >= 1) continue;

      n.x += n.vx * dt;
      n.y += n.vy * dt;
      const swayX = Math.sin(progress * Math.PI * 2.2 + n.swayPhase) * n.swayAmp;
      const popIn = Math.min(1, progress * 5.2);
      const fadeOut = progress > 0.55 ? 1 - (progress - 0.55) / 0.45 : 1;
      const alpha = popIn * fadeOut * 0.92;
      const noteScale = n.scale * (0.68 + 0.32 * easeOutCubic(popIn));

      drawEighthNote(ctx, n.x + swayX, n.y, noteScale, alpha, n.color);
      nextNotes.push(n);
    }
    notesRef.current = nextNotes;

    // 4. Click & hold radial charge ring
    const hold = holdChargeRef.current;
    if (hold.active) {
      const elapsed = Math.max(0, now - hold.startedAt);
      const progress = Math.min(1, elapsed / HOLD_FULL_CHARGE_MS);
      const eased = easeOutCubic(progress);
      const baseRadius = 21 + eased * 11;

      if (!hold.pulsed && progress >= 0.08) {
        hold.pulsed = true;
        recapBgm.playHoldPulse?.(0.35);
      }

      // Hairline track circle
      ctx.save();
      ctx.strokeStyle = '#E4E0D6';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.arc(hold.x, hold.y, baseRadius, 0, Math.PI * 2);
      ctx.stroke();

      // Active Luna Cobalt progress arc
      ctx.strokeStyle = '#003FAF';
      ctx.lineWidth = 1.85;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(
        hold.x,
        hold.y,
        baseRadius,
        -Math.PI / 2,
        -Math.PI / 2 + Math.PI * 2 * eased,
      );
      ctx.stroke();

      // Subtle breathing outer echo once near charge
      const pulsePhase = (elapsed % 900) / 900;
      ctx.globalAlpha = (1 - pulsePhase) * 0.35;
      ctx.strokeStyle = '#003FAF';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(hold.x, hold.y, baseRadius + 4 + pulsePhase * 16, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    const hasActiveWork =
      ripplesRef.current.length > 0 ||
      sparksRef.current.length > 0 ||
      notesRef.current.length > 0 ||
      holdChargeRef.current.active;

    if (hasActiveWork) {
      rafIdRef.current = window.requestAnimationFrame(renderFrame);
    } else {
      ctx.clearRect(0, 0, width, height);
      rafIdRef.current = null;
      lastFrameTimeRef.current = 0;
    }
  }, []);

  const ensureRafRunning = useCallback(() => {
    if (rafIdRef.current !== null) return;
    syncCanvasResolution();
    lastFrameTimeRef.current = performance.now();
    rafIdRef.current = window.requestAnimationFrame(renderFrame);
  }, [renderFrame, syncCanvasResolution]);

  const spawnBurstLocal = useCallback(
    (x: number, y: number, kind: RecapBurstKind = 'tap') => {
      if (reducedMotionRef.current) return;
      const now = performance.now();

      if (kind === 'bloom') {
        ripplesRef.current.push(
          {
            x,
            y,
            startR: 12,
            endR: 70,
            lineWidth: 1.6,
            color: '#003FAF',
            alpha: 0.78,
            bornAt: now,
            delayMs: 0,
            durationMs: 620,
          },
          {
            x,
            y,
            startR: 6,
            endR: 46,
            lineWidth: 1.1,
            color: '#14151A',
            alpha: 0.42,
            bornAt: now,
            delayMs: 75,
            durationMs: 520,
          },
        );
      } else if (kind === 'pet') {
        ripplesRef.current.push({
          x,
          y,
          startR: 5,
          endR: 30,
          lineWidth: 1.25,
          color: '#003FAF',
          alpha: 0.56,
          bornAt: now,
          delayMs: 0,
          durationMs: 420,
        });
      } else {
        ripplesRef.current.push(
          {
            x,
            y,
            startR: 6,
            endR: kind === 'chibi' ? 50 : 44,
            lineWidth: 1.5,
            color: '#003FAF',
            alpha: 0.75,
            bornAt: now,
            delayMs: 0,
            durationMs: 540,
          },
          {
            x,
            y,
            startR: 4,
            endR: kind === 'chibi' ? 32 : 28,
            lineWidth: 1,
            color: '#003FAF',
            alpha: 0.4,
            bornAt: now,
            delayMs: 65,
            durationMs: 440,
          },
        );
      }

      const sparkCount =
        kind === 'bloom' ? 12 : kind === 'chibi' ? 8 : kind === 'pet' ? 5 : 6;
      const shapes: ReadonlyArray<SparkParticle['shape']> = ['diamond', 'dash', 'dot'];
      const baseAngleOffset = Math.random() * Math.PI * 2;

      for (let i = 0; i < sparkCount; i += 1) {
        const spreadAngle =
          kind === 'chibi' || kind === 'pet'
            ? -Math.PI * 0.92 + (i / Math.max(1, sparkCount - 1)) * Math.PI * 0.84
            : baseAngleOffset + (i / sparkCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
        const speed =
          kind === 'bloom'
            ? 85 + Math.random() * 80
            : kind === 'pet'
              ? 48 + Math.random() * 44
              : 62 + Math.random() * 62;

        sparksRef.current.push({
          x,
          y,
          vx: Math.cos(spreadAngle) * speed,
          vy: Math.sin(spreadAngle) * speed - (kind === 'chibi' || kind === 'pet' ? 24 : 8),
          size: kind === 'bloom' ? 3.8 : 3.2,
          rotation: spreadAngle,
          vRot: (Math.random() - 0.5) * 5,
          shape: shapes[i % shapes.length],
          color: SPARK_COLORS[i % SPARK_COLORS.length],
          bornAt: now,
          durationMs: 420 + Math.random() * 180,
        });
      }

      const noteCount = kind === 'chibi' || kind === 'bloom' ? 2 : 1;
      for (let i = 0; i < noteCount; i += 1) {
        const side = i === 0 ? 1 : -1;
        notesRef.current.push({
          x: x + (noteCount > 1 ? side * 8 : 2),
          y: y - 4,
          vx: side * (10 + Math.random() * 14),
          vy: -(46 + Math.random() * 20),
          swayAmp: 4.5 + Math.random() * 3,
          swayPhase: Math.random() * Math.PI * 2,
          scale: kind === 'pet' ? 0.85 : 0.96,
          color: i % 2 === 0 ? '#003FAF' : '#14151A',
          bornAt: now,
          durationMs: 680 + i * 90,
        });
      }

      ensureRafRunning();
    },
    [ensureRafRunning],
  );

  const spawnRecapBurst = useCallback<SpawnRecapBurstFn>(
    (clientX, clientY, kind = 'tap') => {
      const stage = stageRef.current;
      if (!stage) return;
      const rect = stage.getBoundingClientRect();
      spawnBurstLocal(clientX - rect.left, clientY - rect.top, kind);
    },
    [spawnBurstLocal],
  );

  const cancelHoldAndCleanup = useCallback(
    (emitBloom: boolean) => {
      if (holdTimerRef.current !== null) {
        window.clearTimeout(holdTimerRef.current);
        holdTimerRef.current = null;
      }

      if (holdTriggeredRef.current) {
        const lastX = holdChargeRef.current.x;
        const lastY = holdChargeRef.current.y;
        holdTriggeredRef.current = false;
        holdChargeRef.current.active = false;
        holdChargeRef.current.pulsed = false;
        if (emitBloom && !reducedMotionRef.current) {
          spawnBurstLocal(lastX, lastY, 'bloom');
        }
        onHoldPauseChangeRef.current?.(false);
      } else {
        holdChargeRef.current.active = false;
      }
      openStageDownRef.current.active = false;
    },
    [spawnBurstLocal],
  );

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    syncCanvasResolution();

    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => {
      syncCanvasResolution();
    });
    observer.observe(stage);
    return () => observer.disconnect();
  }, [syncCanvasResolution]);

  useEffect(() => {
    if (reducedMotion) {
      releaseMagnetic();
      ripplesRef.current = [];
      sparksRef.current = [];
      notesRef.current = [];
      holdChargeRef.current.active = false;
      cursorOpacity.set(0);
    }
  }, [reducedMotion, releaseMagnetic, cursorOpacity]);

  useEffect(() => {
    return () => {
      releaseMagnetic();
      if (holdTimerRef.current !== null) {
        window.clearTimeout(holdTimerRef.current);
        holdTimerRef.current = null;
      }
      if (holdTriggeredRef.current) {
        holdTriggeredRef.current = false;
        onHoldPauseChangeRef.current?.(false);
      }
      if (rafIdRef.current !== null) {
        window.cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
    };
  }, [releaseMagnetic]);

  const handlePointerEnter = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const stage = stageRef.current;
      if (!stage) return;
      const rect = stage.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      pointerXNorm.set(Math.max(0, Math.min(1, x / Math.max(1, rect.width))));
      pointerYNorm.set(Math.max(0, Math.min(1, y / Math.max(1, rect.height))));
      isInside.set(1);

      if (enableCustomCursor && e.pointerType !== 'touch') {
        cursorX.set(x);
        cursorY.set(y);
        cursorOpacity.set(1);
      }
    },
    [enableCustomCursor, pointerXNorm, pointerYNorm, isInside, cursorX, cursorY, cursorOpacity],
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const stage = stageRef.current;
      if (!stage) return;
      const rect = stage.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;

      pointerXNorm.set(Math.max(0, Math.min(1, x / Math.max(1, rect.width))));
      pointerYNorm.set(Math.max(0, Math.min(1, y / Math.max(1, rect.height))));
      isInside.set(1);

      if (openStageDownRef.current.active) {
        openStageDownRef.current.x = x;
        openStageDownRef.current.y = y;
      }

      if (holdChargeRef.current.active) {
        holdChargeRef.current.x = x;
        holdChargeRef.current.y = y;
      }

      if (enableCustomCursor && e.pointerType !== 'touch') {
        cursorX.set(x);
        cursorY.set(y);
        cursorOpacity.set(1);
      }

      const target = e.target as HTMLElement | null;
      let nextMode: CursorHoverMode = 'idle';

      if (target) {
        const chibiHit = target.closest('[data-chibi-hit="true"]');
        const magneticEl = target.closest('[data-magnetic="true"]') as HTMLElement | null;

        if (chibiHit) {
          nextMode = 'chibi';
        } else if (magneticEl) {
          nextMode = 'magnetic';
        } else if (target.closest('button, a, input, select, textarea, [role="button"]')) {
          nextMode = 'interactive';
        }

        // Magnetic hover translation (max 4px)
        if (!reducedMotionRef.current && magneticEl) {
          if (magneticRef.current?.el !== magneticEl) {
            releaseMagnetic();
            const mRect = magneticEl.getBoundingClientRect();
            magneticRef.current = {
              el: magneticEl,
              baseCx: mRect.left + mRect.width / 2,
              baseCy: mRect.top + mRect.height / 2,
              halfW: Math.max(1, mRect.width / 2),
              halfH: Math.max(1, mRect.height / 2),
              origTransform: magneticEl.style.transform || '',
              origTransition: magneticEl.style.transition || '',
            };
          }
          const rec = magneticRef.current;
          if (rec) {
            const relX = Math.max(-1, Math.min(1, (e.clientX - rec.baseCx) / rec.halfW));
            const relY = Math.max(-1, Math.min(1, (e.clientY - rec.baseCy) / rec.halfH));
            const tx = relX * MAX_MAGNETIC_OFFSET_PX;
            const ty = relY * MAX_MAGNETIC_OFFSET_PX;
            rec.el.style.transition = 'transform 75ms ease-out';
            rec.el.style.transform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0)`;
          }
        } else if (magneticRef.current) {
          releaseMagnetic();
        }
      } else if (magneticRef.current) {
        releaseMagnetic();
      }

      if (nextMode !== hoverModeRef.current) {
        hoverModeRef.current = nextMode;
        applyCursorVisuals(nextMode, isPointerDownRef.current, holdTriggeredRef.current);
      }
    },
    [
      enableCustomCursor,
      pointerXNorm,
      pointerYNorm,
      isInside,
      cursorX,
      cursorY,
      cursorOpacity,
      releaseMagnetic,
      applyCursorVisuals,
    ],
  );

  const handlePointerLeave = useCallback(() => {
    isInside.set(0);
    pointerXNorm.set(0.5);
    pointerYNorm.set(0.5);
    cursorOpacity.set(0);
    isPointerDownRef.current = false;
    hoverModeRef.current = 'idle';
    releaseMagnetic();
    cancelHoldAndCleanup(true);
    applyCursorVisuals('idle', false, false);
  }, [
    isInside,
    pointerXNorm,
    pointerYNorm,
    cursorOpacity,
    releaseMagnetic,
    cancelHoldAndCleanup,
    applyCursorVisuals,
  ]);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      isPointerDownRef.current = true;
      applyCursorVisuals(hoverModeRef.current, true, false);

      const stage = stageRef.current;
      const target = e.target as HTMLElement | null;
      if (!stage || !target) return;

      // Ignore direct presses on controls or chibi targets
      if (target.closest(INTERACTIVE_SELECTOR)) {
        openStageDownRef.current.active = false;
        return;
      }

      const rect = stage.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const xNorm = Math.max(0, Math.min(1, x / Math.max(1, rect.width)));
      const yNorm = Math.max(0, Math.min(1, y / Math.max(1, rect.height)));

      openStageDownRef.current = { active: true, x, y, xNorm, yNorm };
      holdTriggeredRef.current = false;

      if (holdTimerRef.current !== null) {
        window.clearTimeout(holdTimerRef.current);
      }

      holdTimerRef.current = window.setTimeout(() => {
        holdTimerRef.current = null;
        if (!openStageDownRef.current.active) return;

        holdTriggeredRef.current = true;
        onHoldPauseChangeRef.current?.(true);
        applyCursorVisuals(hoverModeRef.current, true, true);

        if (!reducedMotionRef.current) {
          holdChargeRef.current = {
            active: true,
            x: openStageDownRef.current.x,
            y: openStageDownRef.current.y,
            startedAt: performance.now(),
            pulsed: false,
          };
          ensureRafRunning();
        } else {
          recapBgm.playHoldPulse?.(0.35);
        }
      }, HOLD_THRESHOLD_MS);
    },
    [applyCursorVisuals, ensureRafRunning],
  );

  const handlePointerUp = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const wasOpenStage = openStageDownRef.current.active;
      const wasHolding = holdTriggeredRef.current;
      const downSnapshot = { ...openStageDownRef.current };

      isPointerDownRef.current = false;
      cancelHoldAndCleanup(true);
      applyCursorVisuals(hoverModeRef.current, false, false);

      if (wasOpenStage && !wasHolding) {
        const stage = stageRef.current;
        const rect = stage?.getBoundingClientRect();
        const x = rect ? e.clientX - rect.left : downSnapshot.x;
        const y = rect ? e.clientY - rect.top : downSnapshot.y;
        const xNorm = rect
          ? Math.max(0, Math.min(1, x / Math.max(1, rect.width)))
          : downSnapshot.xNorm;
        const yNorm = rect
          ? Math.max(0, Math.min(1, y / Math.max(1, rect.height)))
          : downSnapshot.yNorm;

        spawnBurstLocal(x, y, 'tap');
        recapBgm.playCursorTap?.(xNorm, yNorm);
        onStageClickRef.current?.(xNorm, yNorm);
      }
    },
    [cancelHoldAndCleanup, applyCursorVisuals, spawnBurstLocal],
  );

  const handlePointerCancel = useCallback(() => {
    isPointerDownRef.current = false;
    cancelHoldAndCleanup(false);
    applyCursorVisuals(hoverModeRef.current, false, false);
  }, [cancelHoldAndCleanup, applyCursorVisuals]);

  const pointerContextValue = useMemo<RecapPointerMotionValue>(
    () => ({
      pointerXNorm,
      pointerYNorm,
      isInside,
    }),
    [pointerXNorm, pointerYNorm, isInside],
  );

  return (
    <RecapPointerContext.Provider value={pointerContextValue}>
      <RecapBurstContext.Provider value={spawnRecapBurst}>
        <div
          ref={stageRef}
          data-recap-stage="true"
          className={`relative flex-1 min-h-0 w-full h-full overflow-hidden flex flex-col${
            enableCustomCursor ? ' recap-cursor-active' : ''
          }`}
          onPointerEnter={handlePointerEnter}
          onPointerMove={handlePointerMove}
          onPointerLeave={handlePointerLeave}
          onPointerDown={handlePointerDown}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerCancel}
        >
          {children}

          {/* Lightweight DPR-scaled FX canvas (0 idle CPU when inactive) */}
          <canvas
            ref={canvasRef}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-30"
          />

          {/* Scoped Editorial Light Custom Cursor (fine pointer & !reducedMotion only) */}
          {enableCustomCursor && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-40 overflow-hidden"
            >
              {/* Spring-following 28px Luna Cobalt reticle */}
              <motion.div
                style={{
                  x: reticleX,
                  y: reticleY,
                  opacity: cursorOpacity,
                  scale: reticleScale,
                  translateX: '-50%',
                  translateY: '-50%',
                  borderColor: '#003FAF',
                }}
                className="absolute top-0 left-0 w-7 h-7 rounded-full border-[1.5px] will-change-transform"
              />

              {/* Crisp mono PET micro-label when hovering a chibi */}
              <motion.div
                style={{
                  x: reticleX,
                  y: reticleY,
                  opacity: petBadgeOpacity,
                  scale: petBadgeScale,
                  translateX: '14px',
                  translateY: '-24px',
                  fontFamily: "var(--font-mono, 'Fragment Mono', monospace)",
                  backgroundColor: '#FFFFFF',
                  borderColor: '#003FAF',
                  color: '#003FAF',
                }}
                className="absolute top-0 left-0 px-1.5 py-[1px] rounded-full border text-[9px] leading-tight tracking-wider uppercase font-medium will-change-transform"
              >
                PET
              </motion.div>

              {/* Zero-lag 6px ink center dot */}
              <motion.div
                style={{
                  x: cursorX,
                  y: cursorY,
                  opacity: cursorOpacity,
                  scale: dotScale,
                  translateX: '-50%',
                  translateY: '-50%',
                  backgroundColor: '#14151A',
                }}
                className="absolute top-0 left-0 w-[6px] h-[6px] rounded-full will-change-transform"
              />
            </div>
          )}
        </div>
      </RecapBurstContext.Provider>
    </RecapPointerContext.Provider>
  );
};
