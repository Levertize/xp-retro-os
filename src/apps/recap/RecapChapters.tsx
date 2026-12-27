import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { AnimatePresence, motion } from 'motion/react';
import { TechIcon } from '@/components/icons/TechIcons';
import { recapBgm } from '@/apps/recap/recapAudio';
import {
  EDITORIAL_LIGHT_TOKENS as T,
  RECAP_BUILT_IN_APPS_COUNT,
  RECAP_OS_HIGHLIGHTS,
  RECAP_PROFILE_SUMMARY,
  RECAP_PROJECTS,
  RECAP_TECH_CATEGORIES,
  RECAP_TOTAL_TECH_COUNT,
  type RecapChapter,
  type RecapOsHighlight,
  type RecapProject,
  type RecapTechItem,
  type RecapTelemetryMetric,
} from '@/apps/recap/recapData';
import type { AppId, WindowParams } from '@/types/os';

export interface RecapChaptersProps {
  chapter: RecapChapter;
  direction: number;
  reducedMotion: boolean;
  telemetryMetrics: ReadonlyArray<RecapTelemetryMetric>;
  githubSyncLabel: string;
  resolvedRepoCount: number;
  computerName: string;
  exportStatus: 'idle' | 'saving' | 'saved';
  onNext: () => void;
  onReplay: () => void;
  onDownloadCard: () => void;
  onOpenApp: (appId: AppId, params?: WindowParams) => void;
  onLaunchOsHighlight: (item: RecapOsHighlight) => void;
}

const CHAPTER_SPRING = {
  type: 'spring' as const,
  stiffness: 260,
  damping: 28,
  mass: 0.9,
};

const LINE_EASE = [0.22, 1, 0.36, 1] as const;

interface GsapRollingNumberProps {
  target: number;
  suffix?: string;
  reducedMotion: boolean;
  triggerKey: string;
}

const GsapRollingNumber: React.FC<GsapRollingNumberProps> = ({
  target,
  suffix = '',
  reducedMotion,
  triggerKey,
}) => {
  const spanRef = useRef<HTMLSpanElement | null>(null);

  useLayoutEffect(() => {
    const el = spanRef.current;
    if (!el) return;

    if (reducedMotion) {
      el.textContent = `${target}${suffix}`;
      return;
    }

    const counter = { value: 0 };
    const ctx = gsap.context(() => {
      el.textContent = `0${suffix}`;
      gsap.to(counter, {
        value: target,
        duration: 0.85,
        ease: 'power3.out',
        onUpdate: () => {
          if (spanRef.current) {
            spanRef.current.textContent = `${Math.round(counter.value)}${suffix}`;
          }
        },
      });
    }, spanRef);

    return () => ctx.revert();
  }, [target, suffix, reducedMotion, triggerKey]);

  return (
    <span ref={spanRef} className="tabular-nums">
      {reducedMotion ? `${target}${suffix}` : `0${suffix}`}
    </span>
  );
};

const chapterVariants = {
  enter: ({ dir, reduced }: { dir: number; reduced: boolean }) =>
    reduced
      ? { opacity: 1, x: 0 }
      : { opacity: 0, x: dir >= 0 ? 28 : -28 },
  center: { opacity: 1, x: 0 },
  exit: ({ dir, reduced }: { dir: number; reduced: boolean }) =>
    reduced
      ? { opacity: 0, x: 0 }
      : { opacity: 0, x: dir >= 0 ? -20 : 20 },
};

export const RecapChapters: React.FC<RecapChaptersProps> = ({
  chapter,
  direction,
  reducedMotion,
  telemetryMetrics,
  githubSyncLabel,
  resolvedRepoCount,
  computerName,
  exportStatus,
  onNext,
  onReplay,
  onDownloadCard,
  onOpenApp,
  onLaunchOsHighlight,
}) => {
  const [activeCategoryId, setActiveCategoryId] = useState(RECAP_TECH_CATEGORIES[0].id);
  const [selectedTech, setSelectedTech] = useState<RecapTechItem>(
    RECAP_TECH_CATEGORIES[0].items[0],
  );
  const [selectedProject, setSelectedProject] = useState<RecapProject>(RECAP_PROJECTS[0]);

  const activeCategory =
    RECAP_TECH_CATEGORIES.find((cat) => cat.id === activeCategoryId) ??
    RECAP_TECH_CATEGORIES[0];

  useEffect(() => {
    if (!activeCategory.items.some((item) => item.name === selectedTech.name)) {
      setSelectedTech(activeCategory.items[0]);
    }
  }, [activeCategory, selectedTech.name]);

  const motionReveal = (delaySec: number) =>
    reducedMotion
      ? { initial: false, animate: { opacity: 1, y: 0 }, transition: { duration: 0.01 } }
      : {
          initial: { opacity: 0, y: 12 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.34, delay: delaySec, ease: LINE_EASE },
        };

  return (
    <div className="relative flex min-h-0 min-w-0 flex-1 flex-col justify-center">
      <AnimatePresence mode="popLayout" custom={{ dir: direction, reduced: reducedMotion }} initial={false}>
        <motion.div
          key={chapter.id}
          custom={{ dir: direction, reduced: reducedMotion }}
          variants={chapterVariants}
          initial="enter"
          animate="center"
          exit="exit"
          transition={reducedMotion ? { duration: 0.01 } : CHAPTER_SPRING}
          className="flex w-full min-w-0 flex-col justify-center gap-3.5 @[460px]/chapter:gap-5"
        >
          {/* Quiet Mono Chapter Eyebrow */}
          <motion.p
            {...motionReveal(0)}
            className="m-0 text-[11px] font-medium tracking-[0.12em] uppercase"
            style={{
              fontFamily: "var(--font-mono, 'Fragment Mono', monospace)",
              color: T.accent,
            }}
          >
            {chapter.eyebrow}
          </motion.p>

          {/* CHAPTER 01: IDENTITY */}
          {chapter.id === '01' && (
            <div className="flex min-w-0 flex-col gap-3.5 @[460px]/chapter:gap-5">
              <div className="flex min-w-0 flex-col gap-2">
                <motion.h1
                  {...motionReveal(0.04)}
                  className="m-0 min-w-0 break-words [overflow-wrap:anywhere] text-[28px] leading-[1.08] font-extrabold tracking-[-0.03em] @[460px]/chapter:text-[38px]"
                  style={{
                    fontFamily: "var(--font-display, 'Plus Jakarta Sans', sans-serif)",
                    color: T.ink,
                  }}
                >
                  {RECAP_PROFILE_SUMMARY.fullName}
                </motion.h1>

                <motion.div
                  {...motionReveal(0.08)}
                  className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[12px]"
                  style={{
                    fontFamily: "var(--font-mono, 'Fragment Mono', monospace)",
                    color: T.muted,
                  }}
                >
                  <span style={{ color: T.ink }} className="font-medium">
                    {RECAP_PROFILE_SUMMARY.handle}
                  </span>
                  <span aria-hidden="true">/</span>
                  <span>{RECAP_PROFILE_SUMMARY.university}</span>
                  <span aria-hidden="true">/</span>
                  <span>{RECAP_PROFILE_SUMMARY.location}</span>
                </motion.div>
              </div>

              <motion.p
                {...motionReveal(0.12)}
                className="m-0 max-w-[520px] text-[14px] leading-[1.6]"
                style={{ color: T.muted }}
              >
                {chapter.subtitle}
              </motion.p>

              {/* Real Availability Status Line (static dot, no pulse) */}
              <motion.div
                {...motionReveal(0.15)}
                className="flex items-center gap-2 border-t pt-3 text-[12px]"
                style={{ borderColor: T.hairline, color: T.ink }}
              >
                <span
                  aria-hidden="true"
                  className="inline-block h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: '#1F7A3F' }}
                />
                <span>{RECAP_PROFILE_SUMMARY.availability}</span>
              </motion.div>

              <motion.div
                {...motionReveal(0.18)}
                className="flex flex-wrap items-center gap-2.5 pt-1"
              >
                <button
                  type="button"
                  data-magnetic="true"
                  onClick={onNext}
                  className="rounded-md bg-[#003FAF] px-4 py-2 text-[13px] font-bold text-white transition-colors hover:bg-[#002F87] focus-visible:outline-2 focus-visible:outline-[#003FAF]"
                >
                  Explore 2026 Stats
                </button>
                <button
                  type="button"
                  data-magnetic="true"
                  onClick={() => onOpenApp('about-me')}
                  className="rounded-md border border-[#D8D3C6] bg-[#F1EFE8] px-3.5 py-2 text-[13px] font-bold text-[#14151A] transition-colors hover:bg-[#E7E4DA] focus-visible:outline-2 focus-visible:outline-[#003FAF]"
                >
                  Open About Me
                </button>
              </motion.div>
            </div>
          )}

          {/* CHAPTER 02: TELEMETRY */}
          {chapter.id === '02' && (
            <div className="flex min-w-0 flex-col gap-3.5 @[460px]/chapter:gap-5">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <motion.h2
                  {...motionReveal(0.04)}
                  className="m-0 min-w-0 break-words [overflow-wrap:anywhere] text-[24px] leading-[1.12] font-extrabold tracking-[-0.025em] @[460px]/chapter:text-[32px]"
                  style={{
                    fontFamily: "var(--font-display, 'Plus Jakarta Sans', sans-serif)",
                    color: T.ink,
                  }}
                >
                  {chapter.headline}
                </motion.h2>
                <span
                  className="shrink-0 text-[10px] tracking-[0.08em] uppercase"
                  style={{
                    fontFamily: "var(--font-mono, 'Fragment Mono', monospace)",
                    color: T.accent,
                  }}
                >
                  {githubSyncLabel}
                </span>
              </div>

              <motion.p
                {...motionReveal(0.08)}
                className="m-0 max-w-[520px] break-words text-[13px] leading-[1.55]"
                style={{ color: T.muted }}
              >
                {chapter.subtitle}
              </motion.p>

              {/* Unboxed Editorial Typographic Stat Strip */}
              <motion.div
                {...motionReveal(0.12)}
                className="grid grid-cols-2 border-y @[860px]/recap:grid-cols-4"
                style={{ borderColor: T.hairline }}
              >
                {telemetryMetrics.map((metric, idx) => {
                  const cellDividerClass =
                    [
                      'pr-3',
                      'border-l pl-3.5 @[860px]/recap:pr-3',
                      'border-t pr-3 @[860px]/recap:border-t-0 @[860px]/recap:border-l @[860px]/recap:pl-3.5',
                      'border-t border-l pl-3.5 @[860px]/recap:border-t-0',
                    ][idx] ?? '';
                  return (
                    <div
                      key={metric.id}
                      data-recap-stat-cell={metric.id}
                      className={`flex min-w-0 flex-col justify-start py-3.5 ${cellDividerClass}`}
                      style={{ borderColor: T.hairline }}
                    >
                      <div
                        className="text-[30px] leading-none font-extrabold tracking-[-0.03em] @[860px]/recap:text-[36px]"
                        style={{
                          fontFamily: "var(--font-display, 'Plus Jakarta Sans', sans-serif)",
                          color: idx === 1 ? T.accent : T.ink,
                        }}
                      >
                        <GsapRollingNumber
                          target={metric.value}
                          suffix={metric.suffix}
                          reducedMotion={reducedMotion}
                          triggerKey={`${chapter.id}-${metric.id}-${metric.value}`}
                        />
                      </div>
                      <div className="mt-2.5 min-w-0">
                        <div
                          className="break-words [overflow-wrap:anywhere] text-[12px] leading-[1.3] font-bold"
                          style={{ color: T.ink }}
                        >
                          {metric.label}
                        </div>
                        <div
                          className="mt-1 break-words [overflow-wrap:anywhere] text-[11px] leading-[1.35]"
                          style={{ color: T.muted }}
                        >
                          {metric.caption}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </motion.div>
            </div>
          )}

          {/* CHAPTER 03: TECH ARSENAL */}
          {chapter.id === '03' && (
            <div className="flex min-w-0 flex-col gap-3.5">
              <div className="flex min-w-0 flex-col gap-1">
                <motion.h2
                  {...motionReveal(0.04)}
                  className="m-0 min-w-0 break-words text-[22px] leading-[1.15] font-extrabold tracking-[-0.025em] @[460px]/chapter:text-[28px]"
                  style={{
                    fontFamily: "var(--font-display, 'Plus Jakarta Sans', sans-serif)",
                    color: T.ink,
                  }}
                >
                  {chapter.headline}
                </motion.h2>
                <motion.p
                  {...motionReveal(0.07)}
                  className="m-0 text-[13px] leading-[1.5]"
                  style={{ color: T.muted }}
                >
                  {chapter.subtitle}
                </motion.p>
              </div>

              {/* 3 Category Filter Tabs with Shared Underline */}
              <div
                className="flex flex-wrap items-center gap-4 border-b"
                style={{ borderColor: T.hairline }}
                role="tablist"
                aria-label="Technology categories"
              >
                {RECAP_TECH_CATEGORIES.map((cat) => {
                  const isActive = cat.id === activeCategory.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => {
                        setActiveCategoryId(cat.id);
                        recapBgm.playSkillPing(1);
                      }}
                      className="relative pb-2 text-[12px] font-bold transition-colors focus-visible:outline-2 focus-visible:outline-[#003FAF]"
                      style={{ color: isActive ? T.ink : T.muted }}
                    >
                      <span>{cat.shortLabel}</span>
                      <span
                        className="ml-1.5 text-[10px] font-normal"
                        style={{
                          fontFamily: "var(--font-mono, 'Fragment Mono', monospace)",
                          color: isActive ? T.accent : T.muted,
                        }}
                      >
                        {cat.items.length}
                      </span>
                      {isActive && (
                        <motion.span
                          layoutId="recap-tech-tab-underline"
                          transition={reducedMotion ? { duration: 0.01 } : CHAPTER_SPRING}
                          className="absolute right-0 bottom-0 left-0 h-[2px]"
                          style={{ backgroundColor: T.accent }}
                        />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Clean Inline Tech Pills (Only Active Category Visible) */}
              <div
                className="flex flex-wrap gap-2 py-0.5"
                role="listbox"
                aria-label={activeCategory.label}
              >
                {activeCategory.items.map((item, idx) => {
                  const isSelected = selectedTech.name === item.name;
                  return (
                    <button
                      key={item.name}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      data-magnetic="true"
                      onClick={() => {
                        setSelectedTech(item);
                        recapBgm.playSkillPing(idx);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[12px] font-bold transition-colors focus-visible:outline-2 focus-visible:outline-[#003FAF]"
                      style={{
                        backgroundColor: isSelected ? T.ink : T.white,
                        borderColor: isSelected ? T.ink : T.border,
                        color: isSelected ? T.canvas : T.ink,
                      }}
                    >
                      <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-sm bg-white p-[1px]">
                        <TechIcon name={item.name} size={13} />
                      </span>
                      <span>{item.name}</span>
                    </button>
                  );
                })}
              </div>

              {/* Editorial Spotlight Line */}
              <div
                className="flex flex-wrap items-center justify-between gap-3 border-t pt-3"
                style={{ borderColor: T.hairline }}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-[13px] font-bold" style={{ color: T.accent }}>
                      {selectedTech.name}
                    </span>
                    <span
                      className="text-[10px] uppercase"
                      style={{
                        fontFamily: "var(--font-mono, 'Fragment Mono', monospace)",
                        color: T.muted,
                      }}
                    >
                      {selectedTech.category}
                    </span>
                  </div>
                  <p className="mt-1 mb-0 text-[12px] leading-[1.5]" style={{ color: T.ink }}>
                    {selectedTech.note}
                  </p>
                </div>
                {selectedTech.projectSlug && (
                  <button
                    type="button"
                    data-magnetic="true"
                    onClick={() =>
                      onOpenApp('ie6', {
                        url: `http://projects.local/${selectedTech.projectSlug}`,
                      })
                    }
                    className="shrink-0 rounded-md border px-3 py-1.5 text-[12px] font-bold transition-colors focus-visible:outline-2 focus-visible:outline-[#003FAF]"
                    style={{
                      backgroundColor: T.ghost,
                      borderColor: T.border,
                      color: T.ink,
                    }}
                  >
                    Open Project
                  </button>
                )}
              </div>
            </div>
          )}

          {/* CHAPTER 04: FEATURED BUILDS */}
          {chapter.id === '04' && (
            <div className="flex min-w-0 flex-col gap-3">
              <motion.h2
                {...motionReveal(0.04)}
                className="m-0 min-w-0 break-words text-[22px] leading-[1.15] font-extrabold tracking-[-0.025em] @[460px]/chapter:text-[28px]"
                style={{
                  fontFamily: "var(--font-display, 'Plus Jakarta Sans', sans-serif)",
                  color: T.ink,
                }}
              >
                {chapter.headline}
              </motion.h2>

              {/* Clean Typographic Index + Editorial Preview */}
              <div className="grid grid-cols-1 gap-3 @[460px]/chapter:grid-cols-12">
                <div
                  className="flex min-w-0 flex-col border-t @[460px]/chapter:col-span-6"
                  style={{ borderColor: T.hairline }}
                  role="listbox"
                  aria-label="8 Featured Projects"
                >
                  {RECAP_PROJECTS.map((project, idx) => {
                    const isSelected = selectedProject.id === project.id;
                    return (
                      <button
                        key={project.id}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onClick={() => {
                          setSelectedProject(project);
                          recapBgm.playSkillPing(idx);
                        }}
                        className="relative flex items-center justify-between gap-2 border-b py-1.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-[#003FAF]"
                        style={{ borderColor: T.hairline }}
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <span
                            className="w-4 shrink-0 text-[10px] tabular-nums"
                            style={{
                              fontFamily: "var(--font-mono, 'Fragment Mono', monospace)",
                              color: isSelected ? T.accent : T.muted,
                            }}
                          >
                            0{idx + 1}
                          </span>
                          <span
                            className="truncate text-[12px] font-bold"
                            style={{ color: isSelected ? T.accent : T.ink }}
                          >
                            {project.name}
                          </span>
                        </div>
                        <span
                          className="shrink-0 text-[10px] tabular-nums"
                          style={{
                            fontFamily: "var(--font-mono, 'Fragment Mono', monospace)",
                            color: T.muted,
                          }}
                        >
                          {project.year}
                        </span>
                        {isSelected && (
                          <motion.span
                            layoutId="recap-project-marker"
                            transition={reducedMotion ? { duration: 0.01 } : CHAPTER_SPRING}
                            className="absolute bottom-[-1px] left-0 h-[1.5px] w-full"
                            style={{ backgroundColor: T.accent }}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Selected Project Editorial Detail */}
                <div
                  className="flex min-w-0 flex-col justify-between gap-3 rounded-lg border p-3.5 @[460px]/chapter:col-span-6"
                  style={{
                    backgroundColor: T.white,
                    borderColor: T.hairline,
                  }}
                >
                  <div className="flex min-w-0 flex-col gap-2">
                    <div className="flex min-w-0 items-baseline justify-between gap-2">
                      <h3
                        className="m-0 min-w-0 break-words [overflow-wrap:anywhere] text-[15px] font-extrabold leading-tight"
                        style={{
                          fontFamily: "var(--font-display, 'Plus Jakarta Sans', sans-serif)",
                          color: T.ink,
                        }}
                      >
                        {selectedProject.name}
                      </h3>
                      <span
                        className="shrink-0 text-[10px]"
                        style={{
                          fontFamily: "var(--font-mono, 'Fragment Mono', monospace)",
                          color: T.accent,
                        }}
                      >
                        {selectedProject.year}
                      </span>
                    </div>
                    <p
                      className="m-0 break-words [overflow-wrap:anywhere] text-[12px] leading-[1.5]"
                      style={{ color: T.muted }}
                    >
                      {selectedProject.tagline}
                    </p>
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      {selectedProject.stack.slice(0, 4).map((tech) => (
                        <span
                          key={tech}
                          className="rounded-sm border px-1.5 py-0.5 text-[10px]"
                          style={{
                            fontFamily: "var(--font-mono, 'Fragment Mono', monospace)",
                            backgroundColor: T.canvas,
                            borderColor: T.hairline,
                            color: T.ink,
                          }}
                        >
                          {tech}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      data-magnetic="true"
                      onClick={() => {
                        recapBgm.playSkillPing(3);
                        onOpenApp('ie6', { url: selectedProject.ie6Url });
                      }}
                      className="rounded-md px-3 py-1.5 text-[12px] font-bold transition-colors focus-visible:outline-2 focus-visible:outline-[#003FAF]"
                      style={{
                        backgroundColor: T.accent,
                        color: T.white,
                      }}
                    >
                      Open in IE6
                    </button>
                    <a
                      href={selectedProject.repoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      data-magnetic="true"
                      className="rounded-md border px-2.5 py-1.5 text-[12px] font-bold no-underline transition-colors focus-visible:outline-2 focus-visible:outline-[#003FAF]"
                      style={{
                        backgroundColor: T.ghost,
                        borderColor: T.border,
                        color: T.ink,
                      }}
                    >
                      GitHub Repo
                    </a>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* CHAPTER 05: INSIDE THIS XP OS */}
          {chapter.id === '05' && (
            <div className="flex min-w-0 flex-col gap-3">
              <div className="flex min-w-0 flex-col gap-1">
                <motion.h2
                  {...motionReveal(0.04)}
                  className="m-0 min-w-0 break-words text-[22px] leading-[1.15] font-extrabold tracking-[-0.025em] @[460px]/chapter:text-[28px]"
                  style={{
                    fontFamily: "var(--font-display, 'Plus Jakarta Sans', sans-serif)",
                    color: T.ink,
                  }}
                >
                  {chapter.headline}
                </motion.h2>
                <motion.p
                  {...motionReveal(0.07)}
                  className="m-0 text-[12px] leading-[1.5]"
                  style={{ color: T.muted }}
                >
                  {chapter.subtitle}
                </motion.p>
              </div>

              {/* Minimal Numbered Architectural Index */}
              <div className="flex flex-col border-t" style={{ borderColor: T.hairline }}>
                {RECAP_OS_HIGHLIGHTS.map((item, idx) => (
                  <button
                    key={item.id}
                    type="button"
                    data-magnetic="true"
                    onClick={() => onLaunchOsHighlight(item)}
                    className="group flex items-start justify-between gap-3 border-b py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-[#003FAF]"
                    style={{ borderColor: T.hairline }}
                  >
                    <div className="flex min-w-0 items-baseline gap-2.5">
                      <span
                        className="shrink-0 text-[10px] tabular-nums"
                        style={{
                          fontFamily: "var(--font-mono, 'Fragment Mono', monospace)",
                          color: T.accent,
                        }}
                      >
                        0{idx + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className="text-[13px] font-bold group-hover:underline"
                            style={{ color: T.ink }}
                          >
                            {item.title}
                          </span>
                          <span
                            className="text-[10px] uppercase"
                            style={{
                              fontFamily: "var(--font-mono, 'Fragment Mono', monospace)",
                              color: T.muted,
                            }}
                          >
                            [{item.badge}]
                          </span>
                        </div>
                        <p
                          className="mt-0.5 mb-0 break-words text-[11px] leading-[1.4]"
                          style={{ color: T.muted }}
                        >
                          {item.subtitle}
                        </p>
                      </div>
                    </div>
                    <span
                      className="shrink-0 pt-0.5 text-[11px] font-bold"
                      style={{
                        fontFamily: "var(--font-mono, 'Fragment Mono', monospace)",
                        color: T.accent,
                      }}
                    >
                      Launch
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* CHAPTER 06: FINALE & ENCORE */}
          {chapter.id === '06' && (
            <div className="flex min-w-0 flex-col gap-4">
              <div className="flex min-w-0 flex-col gap-1.5">
                <motion.h2
                  {...motionReveal(0.04)}
                  className="m-0 min-w-0 break-words [overflow-wrap:anywhere] text-[26px] leading-[1.1] font-extrabold tracking-[-0.03em] @[460px]/chapter:text-[34px]"
                  style={{
                    fontFamily: "var(--font-display, 'Plus Jakarta Sans', sans-serif)",
                    color: T.ink,
                  }}
                >
                  {RECAP_PROFILE_SUMMARY.fullName}
                </motion.h2>
                <div
                  className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px]"
                  style={{
                    fontFamily: "var(--font-mono, 'Fragment Mono', monospace)",
                    color: T.muted,
                  }}
                >
                  <span style={{ color: T.accent }}>{RECAP_PROFILE_SUMMARY.handle}</span>
                  <span aria-hidden="true">/</span>
                  <span>{RECAP_PROFILE_SUMMARY.university}</span>
                  <span aria-hidden="true">/</span>
                  <span>{computerName}</span>
                </div>
              </div>

              {/* Compact Unboxed 4-Stat Encore Strip */}
              <div
                className="grid grid-cols-2 border-y py-2 @[340px]/chapter:grid-cols-4 @[340px]/chapter:py-3"
                style={{ borderColor: T.hairline }}
              >
                {[
                  { label: 'REPOS', val: `${resolvedRepoCount}+` },
                  { label: 'BUILDS', val: String(RECAP_PROJECTS.length) },
                  { label: 'STACK', val: String(RECAP_TOTAL_TECH_COUNT) },
                  { label: 'APPS', val: String(RECAP_BUILT_IN_APPS_COUNT) },
                ].map((stat, idx) => {
                  const encoreDividerClass =
                    [
                      'pr-2 py-1 @[340px]/chapter:py-0',
                      'border-l pl-3 pr-2 py-1 @[340px]/chapter:py-0',
                      'border-t pr-2 py-1 @[340px]/chapter:border-t-0 @[340px]/chapter:border-l @[340px]/chapter:pl-3 @[340px]/chapter:py-0',
                      'border-t border-l pl-3 py-1 @[340px]/chapter:border-t-0 @[340px]/chapter:py-0',
                    ][idx] ?? '';
                  return (
                    <div
                      key={stat.label}
                      className={`min-w-0 ${encoreDividerClass}`}
                      style={{ borderColor: T.hairline }}
                    >
                      <div
                        className="tabular-nums text-[22px] leading-none font-extrabold"
                        style={{
                          fontFamily: "var(--font-display, 'Plus Jakarta Sans', sans-serif)",
                          color: idx === 1 ? T.accent : T.ink,
                        }}
                      >
                        {stat.val}
                      </div>
                      <div
                        className="mt-1 truncate text-[10px]"
                        style={{
                          fontFamily: "var(--font-mono, 'Fragment Mono', monospace)",
                          color: T.muted,
                        }}
                      >
                        {stat.label}
                      </div>
                    </div>
                  );
                })}
              </div>

              <p
                className="m-0 text-[12px] leading-[1.6]"
                style={{ color: T.muted }}
              >
                {RECAP_PROFILE_SUMMARY.topStackPreview.join('  /  ')}
              </p>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  data-magnetic="true"
                  onClick={onDownloadCard}
                  className="rounded-md px-4 py-2 text-[13px] font-bold transition-colors focus-visible:outline-2 focus-visible:outline-[#003FAF]"
                  style={{
                    backgroundColor: T.accent,
                    color: T.white,
                  }}
                >
                  {exportStatus === 'saving'
                    ? 'Rendering PNG...'
                    : exportStatus === 'saved'
                      ? 'Saved Profile PNG'
                      : 'Export Profile Card (1200x675 PNG)'}
                </button>
                <button
                  type="button"
                  data-magnetic="true"
                  onClick={() => onOpenApp('wordpad')}
                  className="rounded-md border px-3 py-2 text-[12px] font-bold transition-colors focus-visible:outline-2 focus-visible:outline-[#003FAF]"
                  style={{
                    backgroundColor: T.ghost,
                    borderColor: T.border,
                    color: T.ink,
                  }}
                >
                  WordPad CV
                </button>
                <a
                  href={RECAP_PROFILE_SUMMARY.githubUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-magnetic="true"
                  className="rounded-md border px-3 py-2 text-[12px] font-bold no-underline transition-colors focus-visible:outline-2 focus-visible:outline-[#003FAF]"
                  style={{
                    backgroundColor: T.ghost,
                    borderColor: T.border,
                    color: T.ink,
                  }}
                >
                  GitHub
                </a>
                <button
                  type="button"
                  data-magnetic="true"
                  onClick={onReplay}
                  className="rounded-md border px-3 py-2 text-[12px] font-bold transition-colors focus-visible:outline-2 focus-visible:outline-[#003FAF]"
                  style={{
                    backgroundColor: T.canvas,
                    borderColor: T.border,
                    color: T.muted,
                  }}
                >
                  Replay
                </button>
              </div>
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
};
