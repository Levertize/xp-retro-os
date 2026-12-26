import React, { useEffect, useRef } from 'react';
import { useSystemStore } from '../../stores/useSystemStore';
import type { ScreenSaverId } from '../../types/os';

export interface ScreenSaverCanvasProps {
  mode: ScreenSaverId;
  text?: string;
  preview?: boolean;
  className?: string;
}

interface Star {
  x: number;
  y: number;
  z: number;
  pz: number;
}

interface PolyVertex {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

interface MystifyShape {
  color: string;
  vertices: PolyVertex[];
  history: Array<Array<{ x: number; y: number }>>;
}

export function ScreenSaverCanvas({
  mode,
  text = 'Windows XP Portfolio',
  preview = false,
  className = '',
}: ScreenSaverCanvasProps): React.ReactElement | null {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (mode === 'none') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width = preview ? 196 : window.innerWidth;
    let height = preview ? 126 : window.innerHeight;

    const syncCanvasSize = () => {
      if (preview) {
        const rect = canvas.getBoundingClientRect();
        width = Math.max(120, Math.round(rect.width || 196));
        height = Math.max(80, Math.round(rect.height || 126));
      } else {
        width = Math.max(320, window.innerWidth);
        height = Math.max(240, window.innerHeight);
      }
      canvas.width = width;
      canvas.height = height;
    };

    syncCanvasSize();

    // Starfield state
    const starCount = preview ? 75 : 220;
    const maxDepth = 900;
    const stars: Star[] = Array.from({ length: starCount }, () => {
      const z = Math.random() * maxDepth + 1;
      return {
        x: (Math.random() - 0.5) * width * 1.8,
        y: (Math.random() - 0.5) * height * 1.8,
        z,
        pz: z,
      };
    });

    // Mystify polygon state
    const speedScale = preview ? 0.9 : 2.3;
    const makePolygon = (color: string, seedOffset: number): MystifyShape => ({
      color,
      vertices: Array.from({ length: 4 }, (_, i) => {
        const angle = (i * Math.PI) / 2 + seedOffset;
        return {
          x: width * (0.2 + 0.6 * Math.abs(Math.sin(angle * 1.7 + i))),
          y: height * (0.2 + 0.6 * Math.abs(Math.cos(angle * 1.3 + i))),
          vx: (Math.cos(angle) >= 0 ? 1 : -1) * (0.9 + ((i + 1) % 3) * 0.45) * speedScale,
          vy: (Math.sin(angle) >= 0 ? 1 : -1) * (0.85 + ((i + 2) % 3) * 0.4) * speedScale,
        };
      }),
      history: [],
    });

    const shapes: MystifyShape[] = [
      makePolygon('#28E7FF', 0.4),
      makePolygon('#FF58C8', 1.9),
    ];

    // Seed a few initial trail frames so reduced-motion preview looks rich immediately
    const advanceMystify = () => {
      const maxHistory = preview ? 7 : 11;
      for (const shape of shapes) {
        shape.history.push(shape.vertices.map((v) => ({ x: v.x, y: v.y })));
        if (shape.history.length > maxHistory) {
          shape.history.shift();
        }
        for (const v of shape.vertices) {
          v.x += v.vx;
          v.y += v.vy;
          if (v.x <= 4 || v.x >= width - 4) {
            v.vx *= -1;
            v.x = Math.max(4, Math.min(width - 4, v.x));
          }
          if (v.y <= 4 || v.y >= height - 4) {
            v.vy *= -1;
            v.y = Math.max(4, Math.min(height - 4, v.y));
          }
        }
      }
    };

    if (mode === 'mystify') {
      for (let i = 0; i < 6; i++) {
        advanceMystify();
      }
    }

    // Marquee state
    const cleanText = text.trim() || 'Windows XP Portfolio';
    let marqueeX = preview ? width * 0.12 : width * 0.28;
    let marqueeTick = 0;

    const renderFrame = () => {
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, width, height);

      if (mode === 'starfield') {
        const cx = width / 2;
        const cy = height / 2;
        const speed = preview ? 7 : 12;
        const fov = preview ? 150 : 380;

        for (const star of stars) {
          if (!prefersReduced) {
            star.pz = star.z;
            star.z -= speed;
            if (star.z <= 2) {
              star.x = (Math.random() - 0.5) * width * 1.8;
              star.y = (Math.random() - 0.5) * height * 1.8;
              star.z = maxDepth;
              star.pz = maxDepth;
            }
          }

          const sx = cx + (star.x / star.z) * fov;
          const sy = cy + (star.y / star.z) * fov;
          const px = cx + (star.x / star.pz) * fov;
          const py = cy + (star.y / star.pz) * fov;

          if (sx < -20 || sx > width + 20 || sy < -20 || sy > height + 20) continue;

          const closeness = 1 - star.z / maxDepth;
          const radius = Math.max(0.6, closeness * (preview ? 1.8 : 2.8));
          const alpha = Math.max(0.25, Math.min(1, closeness * 1.2));

          ctx.strokeStyle = `rgba(186, 224, 255, ${alpha * 0.75})`;
          ctx.lineWidth = radius * 0.85;
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(sx, sy);
          ctx.stroke();

          ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
          ctx.beginPath();
          ctx.arc(sx, sy, radius * 0.65, 0, Math.PI * 2);
          ctx.fill();
        }
        return;
      }

      if (mode === 'mystify') {
        if (!prefersReduced) {
          advanceMystify();
        }

        for (const shape of shapes) {
          const total = shape.history.length;
          shape.history.forEach((poly, idx) => {
            const alpha = ((idx + 1) / Math.max(1, total)) * 0.9;
            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.strokeStyle = shape.color;
            ctx.lineWidth = preview ? 1 : 1.75;
            ctx.beginPath();
            poly.forEach((pt, ptIdx) => {
              if (ptIdx === 0) {
                ctx.moveTo(pt.x, pt.y);
              } else {
                ctx.lineTo(pt.x, pt.y);
              }
            });
            ctx.closePath();
            ctx.stroke();
            ctx.restore();
          });
        }
        return;
      }

      if (mode === 'marquee') {
        const fontSize = preview ? 18 : Math.max(36, Math.min(68, Math.round(width * 0.045)));
        ctx.font = `700 ${fontSize}px "Plus Jakarta Sans", Tahoma, sans-serif`;
        ctx.textBaseline = 'middle';

        const metrics = ctx.measureText(cleanText);
        const textWidth = metrics.width;

        if (!prefersReduced) {
          marqueeTick += 0.035;
          marqueeX -= preview ? 1.15 : 2.8;
          if (marqueeX + textWidth < -24) {
            marqueeX = width + 24;
          }
        } else {
          marqueeX = Math.max(8, (width - textWidth) / 2);
        }

        const centerY =
          height / 2 + (prefersReduced ? 0 : Math.sin(marqueeTick) * (preview ? 14 : 52));

        // 3D beveled shadow extrusion
        ctx.fillStyle = '#0B3E91';
        ctx.fillText(cleanText, marqueeX + (preview ? 2 : 4), centerY + (preview ? 2 : 4));

        const grad = ctx.createLinearGradient(marqueeX, centerY - fontSize / 2, marqueeX, centerY + fontSize / 2);
        grad.addColorStop(0, '#FFF48F');
        grad.addColorStop(0.5, '#5AC8FF');
        grad.addColorStop(1, '#3D95FF');
        ctx.fillStyle = grad;
        ctx.fillText(cleanText, marqueeX, centerY);
      }
    };

    renderFrame();

    let rafId: number | null = null;
    if (!prefersReduced) {
      const loop = () => {
        renderFrame();
        rafId = window.requestAnimationFrame(loop);
      };
      rafId = window.requestAnimationFrame(loop);
    }

    const handleResize = () => {
      syncCanvasSize();
      if (prefersReduced) {
        renderFrame();
      }
    };

    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [mode, preview, text]);

  if (mode === 'none') return null;

  return (
    <canvas
      ref={canvasRef}
      className={`block h-full w-full bg-[#000000] ${className}`.trim()}
      aria-hidden={preview ? 'true' : undefined}
    />
  );
}

export function ScreenSaverOverlay(): React.ReactElement | null {
  const bootStage = useSystemStore((s) => s.bootStage);
  const screenSaverType = useSystemStore((s) => s.screenSaverType);
  const screenSaverWaitMinutes = useSystemStore((s) => s.screenSaverWaitMinutes);
  const screenSaverText = useSystemStore((s) => s.screenSaverText);
  const screenSaverActive = useSystemStore((s) => s.screenSaverActive);
  const setScreenSaverActive = useSystemStore((s) => s.setScreenSaverActive);
  const isStandingBy = useSystemStore((s) => s.isStandingBy);
  const isPoweredOff = useSystemStore((s) => s.isPoweredOff);
  const bsodActive = useSystemStore((s) => s.bsodActive);

  // Idle detector when desktop is live and a screen saver is configured
  useEffect(() => {
    if (
      bootStage !== 'desktop' ||
      screenSaverType === 'none' ||
      screenSaverActive ||
      isStandingBy ||
      isPoweredOff ||
      bsodActive
    ) {
      return;
    }

    const waitMs = Math.max(1, screenSaverWaitMinutes) * 60_000;
    let idleTimer: number | null = null;
    let lastResetAt = 0;

    const scheduleIdle = () => {
      if (idleTimer !== null) {
        window.clearTimeout(idleTimer);
      }
      idleTimer = window.setTimeout(() => {
        setScreenSaverActive(true);
      }, waitMs);
    };

    const handleActivity = () => {
      const now = Date.now();
      if (now - lastResetAt < 400) return;
      lastResetAt = now;
      scheduleIdle();
    };

    scheduleIdle();

    window.addEventListener('mousemove', handleActivity, { passive: true });
    window.addEventListener('mousedown', handleActivity, { passive: true });
    window.addEventListener('keydown', handleActivity, { passive: true });
    window.addEventListener('wheel', handleActivity, { passive: true });
    window.addEventListener('touchstart', handleActivity, { passive: true });

    return () => {
      if (idleTimer !== null) {
        window.clearTimeout(idleTimer);
      }
      window.removeEventListener('mousemove', handleActivity);
      window.removeEventListener('mousedown', handleActivity);
      window.removeEventListener('keydown', handleActivity);
      window.removeEventListener('wheel', handleActivity);
      window.removeEventListener('touchstart', handleActivity);
    };
  }, [
    bootStage,
    bsodActive,
    isPoweredOff,
    isStandingBy,
    screenSaverActive,
    screenSaverType,
    screenSaverWaitMinutes,
    setScreenSaverActive,
  ]);

  // Dismiss active screen saver after 300ms launch grace window
  useEffect(() => {
    if (!screenSaverActive) return;

    const startedAt = performance.now();
    let originPoint: { x: number; y: number } | null = null;

    const dismiss = () => {
      if (performance.now() - startedAt < 300) return;
      setScreenSaverActive(false);
    };

    const handleMouseMove = (event: MouseEvent) => {
      if (performance.now() - startedAt < 300) return;
      if (!originPoint) {
        originPoint = { x: event.clientX, y: event.clientY };
        return;
      }
      const dx = event.clientX - originPoint.x;
      const dy = event.clientY - originPoint.y;
      if (Math.hypot(dx, dy) > 8) {
        setScreenSaverActive(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (performance.now() - startedAt < 300) return;
      event.preventDefault();
      setScreenSaverActive(false);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mousedown', dismiss);
    window.addEventListener('touchstart', dismiss);
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mousedown', dismiss);
      window.removeEventListener('touchstart', dismiss);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [screenSaverActive, setScreenSaverActive]);

  if (!screenSaverActive || screenSaverType === 'none') {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-[var(--z-screensaver)] h-full w-full cursor-none overflow-hidden bg-[#000000] select-none"
      role="dialog"
      aria-modal="true"
      aria-label="Windows XP Screen Saver"
    >
      <ScreenSaverCanvas mode={screenSaverType} text={screenSaverText} />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed right-4 bottom-3 text-[11px] text-[#FFFFFF]/45"
        style={{ fontFamily: 'var(--font-ui)' }}
      >
        Move mouse or press any key to return to Desktop
      </div>
    </div>
  );
}

export default ScreenSaverOverlay;
