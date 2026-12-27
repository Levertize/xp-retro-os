import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { AppComponentProps } from '@/apps/registryComponents';
import { recapBgm } from '@/apps/recap/recapAudio';
import { downloadRecapCardPng } from '@/apps/recap/recapCardExport';
import { RecapChapters } from '@/apps/recap/RecapChapters';
import { RecapChibiStage } from '@/apps/recap/RecapChibiStage';
import { RecapCursorLayer } from '@/apps/recap/RecapCursorLayer';
import {
  EDITORIAL_LIGHT_TOKENS as T,
  FALLBACK_GITHUB_REPOS,
  RECAP_CHAPTERS,
  buildTelemetryMetrics,
  type ChibiId,
  type RecapOsHighlight,
} from '@/apps/recap/recapData';
import { useGithubStatsStore } from '@/core/github/githubSync';
import { useSystemStore } from '@/stores/useSystemStore';
import { useWindowStore } from '@/stores/useWindowStore';

function usePrefersReducedMotion(): boolean {
  const override = useSystemStore((s) => s.reduceMotionOverride);
  const [mediaReduced, setMediaReduced] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const listener = (event: MediaQueryListEvent) => setMediaReduced(event.matches);
    mq.addEventListener('change', listener);
    return () => mq.removeEventListener('change', listener);
  }, []);

  return override || mediaReduced;
}

export function RecapApp({ window: win }: AppComponentProps): React.ReactElement {
  const activeWindowId = useWindowStore((s) => s.activeWindowId);
  const openApp = useWindowStore((s) => s.openApp);
  const setBootStage = useSystemStore((s) => s.setBootStage);
  const computerName = useSystemStore((s) => s.computerName);

  const ghUser = useGithubStatsStore((s) => s.user);
  const ghStatus = useGithubStatsStore((s) => s.status);
  const syncGithubStats = useGithubStatsStore((s) => s.syncGithubStats);

  const reducedMotion = usePrefersReducedMotion();
  const isActiveWindow = activeWindowId === win.id;

  const [chapterIndex, setChapterIndex] = useState<number>(0);
  const [direction, setDirection] = useState<number>(1);
  const [autoPlay, setAutoPlay] = useState<boolean>(true);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [isHoldingStage, setIsHoldingStage] = useState<boolean>(false);
  const [progress, setProgress] = useState<number>(0);
  const [bgmEnabled, setBgmEnabled] = useState<boolean>(false);
  const [activeEncoreChibi, setActiveEncoreChibi] = useState<ChibiId>('yui');
  const [exportStatus, setExportStatus] = useState<'idle' | 'saving' | 'saved'>('idle');

  const elapsedMsRef = useRef<number>(0);

  const chapter = RECAP_CHAPTERS[chapterIndex] ?? RECAP_CHAPTERS[0];
  const liveRepoCount = ghUser?.publicRepos ?? null;
  const resolvedRepoCount =
    liveRepoCount && liveRepoCount > 0 ? liveRepoCount : FALLBACK_GITHUB_REPOS;
  const telemetryMetrics = useMemo(
    () => buildTelemetryMetrics(liveRepoCount),
    [liveRepoCount],
  );

  // Sync live GitHub stats once on mount if idle
  useEffect(() => {
    if (ghStatus === 'idle') {
      void syncGithubStats();
    }
  }, [ghStatus, syncGithubStats]);

  // Strict BGM cleanup on unmount
  useEffect(() => {
    return () => {
      recapBgm.stop();
    };
  }, []);

  const jumpToChapter = useCallback(
    (nextIdx: number, playSound = true) => {
      const wrapped = (nextIdx + RECAP_CHAPTERS.length) % RECAP_CHAPTERS.length;
      setDirection(nextIdx >= chapterIndex ? 1 : -1);
      elapsedMsRef.current = 0;
      setProgress(0);
      setChapterIndex(wrapped);
      if (playSound) {
        recapBgm.playChapterChime(wrapped);
      }
    },
    [chapterIndex],
  );

  const handleNext = useCallback(() => {
    jumpToChapter(chapterIndex + 1, true);
  }, [chapterIndex, jumpToChapter]);

  const handlePrev = useCallback(() => {
    jumpToChapter(chapterIndex - 1, true);
  }, [chapterIndex, jumpToChapter]);

  const handleReplay = useCallback(() => {
    setIsPaused(false);
    setAutoPlay(true);
    jumpToChapter(0, true);
  }, [jumpToChapter]);

  const handleToggleBgm = useCallback(() => {
    setBgmEnabled((prev) => {
      const next = !prev;
      if (next) {
        recapBgm.setMuted(false);
        recapBgm.start();
      } else {
        recapBgm.setMuted(true);
        recapBgm.stop();
      }
      return next;
    });
  }, []);

  const handleTogglePlayPause = useCallback(() => {
    if (!autoPlay) {
      setAutoPlay(true);
      setIsPaused(false);
      return;
    }
    if (
      isPaused &&
      chapterIndex === RECAP_CHAPTERS.length - 1 &&
      elapsedMsRef.current >= chapter.durationMs
    ) {
      setIsPaused(false);
      jumpToChapter(0, true);
      return;
    }
    setIsPaused((prev) => !prev);
  }, [autoPlay, chapter.durationMs, chapterIndex, isPaused, jumpToChapter]);

  const handleDownloadCard = useCallback(async () => {
    if (exportStatus === 'saving') return;
    setExportStatus('saving');
    recapBgm.playChapterChime(5);
    const ok = await downloadRecapCardPng({
      repoCount: resolvedRepoCount,
      computerName,
    });
    setExportStatus(ok ? 'saved' : 'idle');
    if (ok) {
      window.setTimeout(() => {
        setExportStatus((cur) => (cur === 'saved' ? 'idle' : cur));
      }, 2400);
    }
  }, [computerName, exportStatus, resolvedRepoCount]);

  const handleLaunchOsHighlight = useCallback(
    (item: RecapOsHighlight) => {
      recapBgm.playSkillPing(2);
      if (item.action.kind === 'bios') {
        setBootStage('bios-setup');
        return;
      }
      openApp(item.action.appId, item.action.params);
    },
    [openApp, setBootStage],
  );

  const handleChibiInteract = useCallback((chibiId: ChibiId) => {
    setActiveEncoreChibi(chibiId);
  }, []);

  // Story auto-advance timer (pauses smoothly while holding open stage)
  useEffect(() => {
    if (!autoPlay || isPaused || isHoldingStage) {
      return;
    }

    let rafId = 0;
    let lastTs = performance.now();
    const duration = chapter.durationMs;

    const tick = (now: number) => {
      const dt = Math.min(120, Math.max(0, now - lastTs));
      lastTs = now;
      elapsedMsRef.current += dt;
      const ratio = Math.min(1, elapsedMsRef.current / duration);
      setProgress(ratio);

      if (ratio >= 1) {
        if (chapterIndex < RECAP_CHAPTERS.length - 1) {
          elapsedMsRef.current = 0;
          setProgress(0);
          setDirection(1);
          const nextIndex = chapterIndex + 1;
          setChapterIndex(nextIndex);
          recapBgm.playChapterChime(nextIndex);
        } else {
          setIsPaused(true);
        }
        return;
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [autoPlay, chapter.durationMs, chapterIndex, isHoldingStage, isPaused]);

  // Keyboard shortcuts when Recap window is active
  useEffect(() => {
    if (!isActiveWindow) return;

    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }

      if (event.code === 'Space' || event.key === ' ') {
        event.preventDefault();
        handleTogglePlayPause();
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        handleNext();
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        handlePrev();
      } else if (event.key >= '1' && event.key <= '6') {
        event.preventDefault();
        jumpToChapter(Number(event.key) - 1, true);
      } else if (event.key.toLowerCase() === 'm') {
        event.preventDefault();
        handleToggleBgm();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    handleNext,
    handlePrev,
    handleToggleBgm,
    handleTogglePlayPause,
    isActiveWindow,
    jumpToChapter,
  ]);

  const githubSyncLabel =
    ghStatus === 'live'
      ? 'LIVE GITHUB SYNC'
      : ghStatus === 'cached'
        ? 'CACHED GITHUB SYNC'
        : ghStatus === 'loading'
          ? 'SYNCING GITHUB...'
          : 'VERIFIED SNAPSHOT';

  const chibiMode = chapter.host === 'encore' ? 'encore' : 'solo';
  const activeChibiId: ChibiId =
    chapter.host === 'encore' ? activeEncoreChibi : chapter.chibiId;

  return (
    <div
      className="@container/recap flex h-full w-full flex-col overflow-hidden select-none"
      style={{ backgroundColor: T.canvas, color: T.ink }}
    >
      <RecapCursorLayer
        reducedMotion={reducedMotion}
        onHoldPauseChange={setIsHoldingStage}
      >
        {/* Top 2px 6-Segment Hairline Progress Scrubber */}
        <div
          className="flex w-full shrink-0 gap-1 px-4 pt-2 @[640px]/recap:px-6"
          role="navigation"
          aria-label="Who Am I profile progress"
        >
          {RECAP_CHAPTERS.map((item, idx) => {
            const isCompleted = idx < chapterIndex;
            const isCurrent = idx === chapterIndex;
            const fillPercent = isCompleted
              ? 100
              : isCurrent
                ? autoPlay
                  ? Math.round(progress * 100)
                  : 100
                : 0;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => jumpToChapter(idx, true)}
                aria-label={`Jump to chapter ${item.id}: ${item.title}`}
                aria-current={isCurrent ? 'step' : undefined}
                className="group flex-1 py-2 focus-visible:outline-2 focus-visible:outline-[#003FAF]"
              >
                <div
                  className="h-[2px] w-full overflow-hidden rounded-full"
                  style={{ backgroundColor: T.hairline }}
                >
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${fillPercent}%`,
                      backgroundColor: T.accent,
                    }}
                  />
                </div>
              </button>
            );
          })}
        </div>

        {/* Quiet Single-Row Header */}
        <header
          className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b px-4 py-2.5 @[640px]/recap:px-6"
          style={{ borderColor: T.hairline }}
        >
          <div className="flex min-w-0 items-center gap-2.5 @[760px]/recap:gap-3">
            <span
              className="shrink-0 whitespace-nowrap text-[11px] font-medium tracking-[0.12em] uppercase"
              style={{
                fontFamily: "var(--font-mono, 'Fragment Mono', monospace)",
                color: T.accent,
              }}
            >
              WHO AM I / 2026
            </span>
            <nav
              className="hidden items-center gap-1 @[620px]/recap:flex"
              aria-label="Chapter quick links"
            >
              {RECAP_CHAPTERS.map((item, idx) => {
                const isCurrent = idx === chapterIndex;
                return (
                  <button
                    key={item.id}
                    type="button"
                    data-magnetic="true"
                    onClick={() => jumpToChapter(idx, true)}
                    aria-current={isCurrent ? 'step' : undefined}
                    className="shrink-0 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] transition-colors focus-visible:outline-2 focus-visible:outline-[#003FAF]"
                    style={{
                      fontFamily: "var(--font-mono, 'Fragment Mono', monospace)",
                      backgroundColor: isCurrent ? T.ink : 'transparent',
                      borderColor: isCurrent ? T.ink : T.border,
                      color: isCurrent ? T.canvas : T.muted,
                    }}
                  >
                    <span>{item.id}</span>
                    <span className="ml-1 hidden @[860px]/recap:inline">{item.shortLabel}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              data-magnetic="true"
              onClick={handleTogglePlayPause}
              aria-label={autoPlay && !isPaused ? 'Pause profile tour' : 'Play profile tour'}
              className="rounded-md border px-2.5 py-1 text-[11px] font-bold transition-colors focus-visible:outline-2 focus-visible:outline-[#003FAF]"
              style={{
                backgroundColor: T.ghost,
                borderColor: T.border,
                color: T.ink,
              }}
            >
              {autoPlay && !isPaused ? 'Pause' : 'Play'}
            </button>
            <button
              type="button"
              data-magnetic="true"
              aria-pressed={bgmEnabled}
              onClick={handleToggleBgm}
              className="rounded-md border px-2.5 py-1 text-[11px] font-bold transition-colors focus-visible:outline-2 focus-visible:outline-[#003FAF]"
              style={{
                backgroundColor: bgmEnabled ? T.accentTint : T.ghost,
                borderColor: bgmEnabled ? T.accent : T.border,
                color: bgmEnabled ? T.accent : T.ink,
              }}
            >
              {bgmEnabled ? 'BGM On' : 'BGM Off'}
            </button>
            <button
              type="button"
              data-magnetic="true"
              onClick={() => void handleDownloadCard()}
              className="rounded-md px-2.5 py-1 text-[11px] font-bold transition-colors focus-visible:outline-2 focus-visible:outline-[#003FAF]"
              style={{
                backgroundColor: T.accent,
                color: T.white,
              }}
            >
              {exportStatus === 'saving'
                ? 'Saving...'
                : exportStatus === 'saved'
                  ? 'Saved PNG'
                  : 'Export PNG'}
            </button>
          </div>
        </header>

        {/* Open Editorial Gallery Stage (Asymmetric 60/40 Wide, Clean Stack Narrow) */}
        <main
          aria-live="polite"
          className="xp-scrollbar min-h-0 flex-1 overflow-y-auto px-4 py-4 @[640px]/recap:px-6 @[640px]/recap:py-5 @[860px]/recap:px-7 @[860px]/recap:py-6"
        >
          <div className="mx-auto grid min-h-full max-w-[960px] grid-cols-1 items-center gap-5 @[700px]/recap:grid-cols-12 @[700px]/recap:gap-6 @[860px]/recap:gap-8">
            <div className="@container/chapter flex min-w-0 flex-col justify-center @[700px]/recap:col-span-7">
              <RecapChapters
                chapter={chapter}
                direction={direction}
                reducedMotion={reducedMotion}
                telemetryMetrics={telemetryMetrics}
                githubSyncLabel={githubSyncLabel}
                resolvedRepoCount={resolvedRepoCount}
                computerName={computerName}
                exportStatus={exportStatus}
                onNext={handleNext}
                onReplay={handleReplay}
                onDownloadCard={() => void handleDownloadCard()}
                onOpenApp={openApp}
                onLaunchOsHighlight={handleLaunchOsHighlight}
              />
            </div>

            <div className="@container/stage flex min-w-0 min-h-[210px] flex-col @[700px]/recap:sticky @[700px]/recap:top-0 @[700px]/recap:col-span-5 @[700px]/recap:max-h-[410px] @[700px]/recap:min-h-[320px] @[700px]/recap:self-start @[860px]/recap:self-center">
              <RecapChibiStage
                mode={chibiMode}
                activeChibiId={activeChibiId}
                reducedMotion={reducedMotion}
                onChibiInteract={handleChibiInteract}
              />
            </div>
          </div>
        </main>

        {/* Ultra-Quiet Micro-Footer */}
        <footer
          className="flex shrink-0 items-center justify-between gap-2 border-t px-4 py-2 @[640px]/recap:px-6"
          style={{ borderColor: T.hairline }}
        >
          <div
            className="flex min-w-0 items-center gap-2 text-[11px]"
            style={{
              fontFamily: "var(--font-mono, 'Fragment Mono', monospace)",
              color: T.muted,
            }}
          >
            <span className="shrink-0 tabular-nums font-medium" style={{ color: T.ink }}>
              {chapter.id} / 0{RECAP_CHAPTERS.length}
            </span>
            <span aria-hidden="true" className="shrink-0">/</span>
            <span className="truncate">{chapter.title}</span>
          </div>

          <span
            className="hidden shrink-0 whitespace-nowrap text-[11px] @[700px]/recap:inline"
            style={{
              fontFamily: "var(--font-mono, 'Fragment Mono', monospace)",
              color: isHoldingStage ? T.accent : T.muted,
            }}
          >
            {isHoldingStage
              ? 'Paused while holding stage'
              : 'Click stage for sparks / Hold to pause'}
          </span>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              data-magnetic="true"
              onClick={handlePrev}
              aria-label="Previous chapter"
              className="rounded-md border px-2.5 py-1 text-[11px] font-bold transition-colors focus-visible:outline-2 focus-visible:outline-[#003FAF]"
              style={{
                backgroundColor: T.ghost,
                borderColor: T.border,
                color: T.ink,
              }}
            >
              Prev
            </button>
            <button
              type="button"
              data-magnetic="true"
              onClick={handleNext}
              aria-label="Next chapter"
              className="rounded-md border px-2.5 py-1 text-[11px] font-bold transition-colors focus-visible:outline-2 focus-visible:outline-[#003FAF]"
              style={{
                backgroundColor: T.ghost,
                borderColor: T.border,
                color: T.ink,
              }}
            >
              Next
            </button>
          </div>
        </footer>
      </RecapCursorLayer>
    </div>
  );
}

export default RecapApp;
