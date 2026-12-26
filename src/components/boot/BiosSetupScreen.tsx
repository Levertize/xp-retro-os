import React, { useCallback, useEffect, useState } from 'react';
import { retroAudio } from '@/core/audio/retroAudio';
import { PORTFOLIO } from '@/data/portfolio';
import { DEFAULT_BIOS_SETTINGS, useSystemStore } from '@/stores/useSystemStore';
import { useVfsStore } from '@/stores/useVfsStore';
import type { BiosSettings, BootMode, LunaTheme } from '@/types/os';

type BiosSection = 'main' | 'cmos' | 'advanced' | 'health';
type ConfirmDialog = null | 'save-exit' | 'exit-discard' | 'load-defaults';

interface MainMenuEntry {
  id: string;
  label: string;
  column: 'left' | 'right';
  description: string;
  action: 'cmos' | 'advanced' | 'health' | 'load-defaults' | 'save-exit' | 'exit-discard';
}

const MAIN_MENU_ENTRIES: ReadonlyArray<MainMenuEntry> = [
  {
    id: 'cmos',
    label: 'Standard CMOS Features',
    column: 'left',
    description: 'Inspect system clock, logical CPU threads, display mode, and Virtual Drive C: capacity.',
    action: 'cmos',
  },
  {
    id: 'advanced',
    label: 'Advanced BIOS Features',
    column: 'left',
    description: 'Configure Quick Boot, boot audio chime, default Luna theme, and startup boot priority.',
    action: 'advanced',
  },
  {
    id: 'health',
    label: 'PC Health Status',
    column: 'left',
    description: 'Monitor live display frame rate, browser memory heap, audio controller, and network link.',
    action: 'health',
  },
  {
    id: 'load-defaults',
    label: 'Load Optimized Defaults',
    column: 'right',
    description: 'Restore all CMOS Setup options to factory optimized portfolio defaults.',
    action: 'load-defaults',
  },
  {
    id: 'save-exit',
    label: 'Save & Exit Setup',
    column: 'right',
    description: 'Write CMOS settings to localStorage and boot Windows XP Portfolio Edition.',
    action: 'save-exit',
  },
  {
    id: 'exit-discard',
    label: 'Exit Without Saving',
    column: 'right',
    description: 'Discard unsaved CMOS changes and continue startup.',
    action: 'exit-discard',
  },
];

const THEME_OPTIONS: ReadonlyArray<{ value: LunaTheme; label: string }> = [
  { value: 'luna-blue', label: 'Luna Blue' },
  { value: 'olive-green', label: 'Olive Green' },
  { value: 'silver', label: 'Silver' },
];

const BOOT_PRIORITY_OPTIONS: ReadonlyArray<{ value: BootMode; label: string }> = [
  { value: 'normal', label: 'Windows XP Normally' },
  { value: 'safe', label: 'Safe Mode' },
  { value: 'safe-cmd', label: 'Safe Mode with CMD' },
];

interface AdvancedRow {
  key: keyof BiosSettings;
  label: string;
  help: string;
}

const ADVANCED_ROWS: ReadonlyArray<AdvancedRow> = [
  {
    key: 'quickBoot',
    label: 'Quick Boot',
    help: 'When Enabled, skips BIOS POST on next reload and jumps straight to Welcome Login.',
  },
  {
    key: 'bootSound',
    label: 'Boot Audio Chime',
    help: 'Controls the PC speaker POST beep and Windows XP startup chime.',
  },
  {
    key: 'defaultTheme',
    label: 'Default Luna Theme',
    help: 'Selects the Windows XP Luna visual style applied upon saving CMOS settings.',
  },
  {
    key: 'bootPriority',
    label: 'Boot Priority',
    help: 'Selects whether to start Windows XP normally, in Safe Mode, or with Command Prompt.',
  },
];

function readJsHeapSummary(): string {
  const perf = performance as Performance & {
    memory?: { usedJSHeapSize: number; jsHeapSizeLimit: number };
  };
  if (perf?.memory && typeof perf.memory.usedJSHeapSize === 'number') {
    const usedMb = (perf.memory.usedJSHeapSize / (1024 * 1024)).toFixed(1);
    const limitMb = (perf.memory.jsHeapSizeLimit / (1024 * 1024)).toFixed(0);
    return `${usedMb} MB / ${limitMb} MB`;
  }
  return 'N/A in browser';
}

export function BiosSetupScreen(): React.ReactElement {
  const biosSettings = useSystemStore((s) => s.biosSettings);
  const muted = useSystemStore((s) => s.muted);
  const setBiosSettings = useSystemStore((s) => s.setBiosSettings);
  const setTheme = useSystemStore((s) => s.setTheme);
  const setBootMode = useSystemStore((s) => s.setBootMode);
  const setBootStage = useSystemStore((s) => s.setBootStage);

  const nodes = useVfsStore((s) => s.nodes);

  const [section, setSection] = useState<BiosSection>('main');
  const [mainIndex, setMainIndex] = useState<number>(0);
  const [advIndex, setAdvIndex] = useState<number>(0);
  const [draft, setDraft] = useState<BiosSettings>(() => ({ ...biosSettings }));
  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialog>(null);
  const [clockDate, setClockDate] = useState<Date>(() => new Date());
  const [fps, setFps] = useState<number>(60);
  const [viewportRes, setViewportRes] = useState<string>(() =>
    typeof window !== 'undefined' ? `${window.innerWidth} x ${window.innerHeight}` : '1440 x 900',
  );

  // Live CMOS clock
  useEffect(() => {
    const timer = window.setInterval(() => setClockDate(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  // Track viewport resolution
  useEffect(() => {
    const onResize = () => setViewportRes(`${window.innerWidth} x ${window.innerHeight}`);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Live requestAnimationFrame FPS monitor on PC Health screen
  useEffect(() => {
    if (section !== 'health') return;
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setFps(60);
      return;
    }

    let frameCount = 0;
    let lastStamp = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      frameCount += 1;
      const elapsed = now - lastStamp;
      if (elapsed >= 500) {
        setFps(Math.round((frameCount * 1000) / elapsed));
        frameCount = 0;
        lastStamp = now;
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [section]);

  const cycleAdvancedOption = useCallback((key: keyof BiosSettings, step: 1 | -1 = 1) => {
    retroAudio.playBeep();
    setDraft((prev) => {
      if (key === 'quickBoot') {
        return { ...prev, quickBoot: !prev.quickBoot };
      }
      if (key === 'bootSound') {
        return { ...prev, bootSound: !prev.bootSound };
      }
      if (key === 'defaultTheme') {
        const idx = THEME_OPTIONS.findIndex((t) => t.value === prev.defaultTheme);
        const nextIdx = (idx + step + THEME_OPTIONS.length) % THEME_OPTIONS.length;
        return { ...prev, defaultTheme: THEME_OPTIONS[nextIdx].value };
      }
      const idx = BOOT_PRIORITY_OPTIONS.findIndex((b) => b.value === prev.bootPriority);
      const nextIdx = (idx + step + BOOT_PRIORITY_OPTIONS.length) % BOOT_PRIORITY_OPTIONS.length;
      return { ...prev, bootPriority: BOOT_PRIORITY_OPTIONS[nextIdx].value };
    });
  }, []);

  const commitSaveAndExit = useCallback(() => {
    setBiosSettings(draft);
    setTheme(draft.defaultTheme);
    setBootMode(draft.bootPriority);
    if (draft.bootSound) {
      retroAudio.playBeep();
    }
    setBootStage('loading');
  }, [draft, setBiosSettings, setBootMode, setBootStage, setTheme]);

  const commitDiscardAndExit = useCallback(() => {
    setBootStage('loading');
  }, [setBootStage]);

  const commitLoadDefaults = useCallback(() => {
    setDraft({ ...DEFAULT_BIOS_SETTINGS });
    setConfirmDialog(null);
    retroAudio.playBeep();
  }, []);

  const activateMainEntry = useCallback((entry: MainMenuEntry) => {
    retroAudio.playClick();
    if (entry.action === 'cmos' || entry.action === 'advanced' || entry.action === 'health') {
      setSection(entry.action);
      return;
    }
    setConfirmDialog(entry.action);
  }, []);

  // Full BIOS Keyboard Controls
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (confirmDialog) {
        const lower = event.key.toLowerCase();
        if (lower === 'y' || event.key === 'Enter') {
          event.preventDefault();
          if (confirmDialog === 'save-exit') commitSaveAndExit();
          else if (confirmDialog === 'exit-discard') commitDiscardAndExit();
          else if (confirmDialog === 'load-defaults') commitLoadDefaults();
        } else if (lower === 'n' || event.key === 'Escape') {
          event.preventDefault();
          setConfirmDialog(null);
        }
        return;
      }

      if (event.key === 'F10') {
        event.preventDefault();
        setConfirmDialog('save-exit');
        return;
      }

      if (event.key === 'F9') {
        event.preventDefault();
        setConfirmDialog('load-defaults');
        return;
      }

      if (event.key === 'Escape') {
        event.preventDefault();
        if (section !== 'main') {
          setSection('main');
        } else {
          setConfirmDialog('exit-discard');
        }
        return;
      }

      if (section === 'main') {
        if (event.key === 'ArrowDown') {
          event.preventDefault();
          setMainIndex((prev) => (prev + 1) % MAIN_MENU_ENTRIES.length);
        } else if (event.key === 'ArrowUp') {
          event.preventDefault();
          setMainIndex((prev) => (prev - 1 + MAIN_MENU_ENTRIES.length) % MAIN_MENU_ENTRIES.length);
        } else if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
          event.preventDefault();
          setMainIndex((prev) => (prev + 3) % MAIN_MENU_ENTRIES.length);
        } else if (event.key === 'Enter') {
          event.preventDefault();
          activateMainEntry(MAIN_MENU_ENTRIES[mainIndex]);
        }
        return;
      }

      if (section === 'advanced') {
        if (event.key === 'ArrowDown') {
          event.preventDefault();
          setAdvIndex((prev) => (prev + 1) % ADVANCED_ROWS.length);
        } else if (event.key === 'ArrowUp') {
          event.preventDefault();
          setAdvIndex((prev) => (prev - 1 + ADVANCED_ROWS.length) % ADVANCED_ROWS.length);
        } else if (event.key === 'ArrowRight' || event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          cycleAdvancedOption(ADVANCED_ROWS[advIndex].key, 1);
        } else if (event.key === 'ArrowLeft') {
          event.preventDefault();
          cycleAdvancedOption(ADVANCED_ROWS[advIndex].key, -1);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    activateMainEntry,
    advIndex,
    commitDiscardAndExit,
    commitLoadDefaults,
    commitSaveAndExit,
    confirmDialog,
    cycleAdvancedOption,
    mainIndex,
    section,
  ]);

  const allNodes = Object.values(nodes);
  const fileCount = allNodes.filter((n) => n.type === 'file').length;
  const folderCount = allNodes.filter((n) => n.type === 'folder').length;
  const cpuCores = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 4 : 4;
  const isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;

  const formatAdvancedValue = (key: keyof BiosSettings): string => {
    if (key === 'quickBoot') return draft.quickBoot ? 'Enabled' : 'Disabled';
    if (key === 'bootSound') return draft.bootSound ? 'Enabled' : 'Disabled';
    if (key === 'defaultTheme') {
      return THEME_OPTIONS.find((t) => t.value === draft.defaultTheme)?.label ?? 'Luna Blue';
    }
    return (
      BOOT_PRIORITY_OPTIONS.find((b) => b.value === draft.bootPriority)?.label ??
      'Windows XP Normally'
    );
  };

  const activeDescription =
    section === 'main'
      ? MAIN_MENU_ENTRIES[mainIndex]?.description
      : section === 'advanced'
        ? ADVANCED_ROWS[advIndex]?.help
        : section === 'cmos'
          ? 'Live hardware and virtual file system parameters detected by AwardBIOS.'
          : 'Real-time client runtime telemetry and health diagnostics.';

  return (
    <div
      className="relative flex h-full w-full flex-col justify-between bg-[#0000AA] p-4 text-[#E0E0E0] select-none sm:p-6"
      style={{ fontFamily: 'var(--font-mono)' }}
      role="region"
      aria-label="Phoenix AwardBIOS CMOS Setup Utility"
    >
      {/* Top Classic BIOS Header */}
      <header className="border-2 border-[#C0C0C0] bg-[#000088] px-4 py-2 text-center">
        <h1 className="m-0 text-[15px] font-bold tracking-wide text-[#FFFF55]">
          Phoenix - AwardBIOS CMOS Setup Utility
        </h1>
        <p className="m-0 mt-0.5 text-[11px] text-[#C0D4FF]">
          {section === 'main'
            ? 'Main Menu'
            : section === 'cmos'
              ? 'Standard CMOS Features'
              : section === 'advanced'
                ? 'Advanced BIOS Features'
                : 'PC Health Status'}
        </p>
      </header>

      {/* Main Framed Area */}
      <div className="my-3 flex min-h-0 flex-1 flex-col border-2 border-[#C0C0C0] bg-[#0000AA]">
        {section === 'main' && (
          <div className="grid flex-1 grid-cols-1 divide-y-2 divide-[#C0C0C0] md:grid-cols-2 md:divide-x-2 md:divide-y-0">
            <div className="flex flex-col gap-2 p-5">
              {MAIN_MENU_ENTRIES.filter((e) => e.column === 'left').map((entry) => {
                const idx = MAIN_MENU_ENTRIES.findIndex((m) => m.id === entry.id);
                const selected = mainIndex === idx;
                return (
                  <button
                    key={entry.id}
                    type="button"
                    onMouseEnter={() => setMainIndex(idx)}
                    onClick={() => activateMainEntry(entry)}
                    className="flex w-full cursor-pointer items-center gap-2 px-3 py-2 text-left text-[13px] font-bold focus-visible:outline-2 focus-visible:outline-[#FFFF55]"
                    style={
                      selected
                        ? { backgroundColor: '#AA0000', color: '#FFFF55' }
                        : { backgroundColor: 'transparent', color: '#FFFF55' }
                    }
                  >
                    <span>{selected ? '>' : ' '}</span>
                    <span>{entry.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-col gap-2 p-5">
              {MAIN_MENU_ENTRIES.filter((e) => e.column === 'right').map((entry) => {
                const idx = MAIN_MENU_ENTRIES.findIndex((m) => m.id === entry.id);
                const selected = mainIndex === idx;
                return (
                  <button
                    key={entry.id}
                    type="button"
                    onMouseEnter={() => setMainIndex(idx)}
                    onClick={() => activateMainEntry(entry)}
                    className="flex w-full cursor-pointer items-center gap-2 px-3 py-2 text-left text-[13px] font-bold focus-visible:outline-2 focus-visible:outline-[#FFFF55]"
                    style={
                      selected
                        ? { backgroundColor: '#AA0000', color: '#FFFF55' }
                        : { backgroundColor: 'transparent', color: '#FFFF55' }
                    }
                  >
                    <span>{selected ? '>' : ' '}</span>
                    <span>{entry.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {section === 'cmos' && (
          <div className="flex flex-1 flex-col gap-3 p-6 text-[13px]">
            <div className="flex items-center justify-between border-b border-[#6688DD] pb-2">
              <span className="font-bold text-[#FFFF55]">Standard CMOS Features</span>
              <button
                type="button"
                onClick={() => setSection('main')}
                className="cursor-pointer border border-[#C0C0C0] bg-[#000088] px-2.5 py-0.5 text-[11px] text-[#FFFFFF] hover:bg-[#AA0000]"
              >
                Back to Main (ESC)
              </button>
            </div>

            <div className="grid max-w-2xl grid-cols-1 gap-2.5 pt-2">
              <div className="flex justify-between gap-4">
                <span className="text-[#C0D4FF]">System Date</span>
                <span className="tabular-nums font-bold text-[#FFFFFF]">
                  {clockDate.toLocaleDateString('en-US', {
                    weekday: 'short',
                    year: 'numeric',
                    month: 'short',
                    day: '2-digit',
                  })}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[#C0D4FF]">System Time</span>
                <span className="tabular-nums font-bold text-[#FFFFFF]">
                  {clockDate.toLocaleTimeString('en-US', { hour12: false })}
                </span>
              </div>
              <div className="my-1 border-t border-[#4466BB]" />
              <div className="flex justify-between gap-4">
                <span className="text-[#C0D4FF]">Active User / Owner</span>
                <span className="font-bold text-[#FFFF55]">
                  Levertize ({PORTFOLIO.profile.fullName})
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[#C0D4FF]">Workstation Name</span>
                <span className="font-bold text-[#FFFFFF]">
                  {PORTFOLIO.profile.systemSpecs.computerName}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[#C0D4FF]">Logical CPU Cores</span>
                <span className="tabular-nums font-bold text-[#FFFFFF]">
                  {cpuCores} Logical Processors
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[#C0D4FF]">Display Resolution</span>
                <span className="tabular-nums font-bold text-[#FFFFFF]">
                  {viewportRes} @ 32-bit
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[#C0D4FF]">Virtual Drive C:</span>
                <span className="tabular-nums font-bold text-[#69F0AE]">
                  {allNodes.length} Nodes ({fileCount} Files, {folderCount} Folders)
                </span>
              </div>
            </div>
          </div>
        )}

        {section === 'advanced' && (
          <div className="flex flex-1 flex-col gap-3 p-6 text-[13px]">
            <div className="flex items-center justify-between border-b border-[#6688DD] pb-2">
              <span className="font-bold text-[#FFFF55]">Advanced BIOS Features</span>
              <button
                type="button"
                onClick={() => setSection('main')}
                className="cursor-pointer border border-[#C0C0C0] bg-[#000088] px-2.5 py-0.5 text-[11px] text-[#FFFFFF] hover:bg-[#AA0000]"
              >
                Back to Main (ESC)
              </button>
            </div>

            <div className="flex max-w-2xl flex-col gap-1.5 pt-2">
              {ADVANCED_ROWS.map((row, idx) => {
                const selected = advIndex === idx;
                return (
                  <button
                    key={row.key}
                    type="button"
                    onMouseEnter={() => setAdvIndex(idx)}
                    onClick={() => cycleAdvancedOption(row.key, 1)}
                    className="flex w-full cursor-pointer items-center justify-between gap-4 px-3 py-2 text-left text-[13px] focus-visible:outline-2 focus-visible:outline-[#FFFF55]"
                    style={
                      selected
                        ? { backgroundColor: '#AA0000', color: '#FFFF55' }
                        : { backgroundColor: 'transparent', color: '#E0E0E0' }
                    }
                  >
                    <span className="font-bold">{row.label}</span>
                    <span className="font-bold text-[#FFFFFF]">
                      [{formatAdvancedValue(row.key)}]
                    </span>
                  </button>
                );
              })}
            </div>

            <p className="mt-auto text-[11px] text-[#B8CCFF]">
              Click any item or press Enter / Left / Right arrows to change value. Press F10 to Save & Exit.
            </p>
          </div>
        )}

        {section === 'health' && (
          <div className="flex flex-1 flex-col gap-3 p-6 text-[13px]">
            <div className="flex items-center justify-between border-b border-[#6688DD] pb-2">
              <span className="font-bold text-[#FFFF55]">PC Health Status</span>
              <button
                type="button"
                onClick={() => setSection('main')}
                className="cursor-pointer border border-[#C0C0C0] bg-[#000088] px-2.5 py-0.5 text-[11px] text-[#FFFFFF] hover:bg-[#AA0000]"
              >
                Back to Main (ESC)
              </button>
            </div>

            <div className="grid max-w-2xl grid-cols-1 gap-2.5 pt-2">
              <div className="flex justify-between gap-4">
                <span className="text-[#C0D4FF]">Display Refresh Rate</span>
                <span className="tabular-nums font-bold text-[#69F0AE]">{fps} FPS</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[#C0D4FF]">JS Memory Heap</span>
                <span className="tabular-nums font-bold text-[#FFFFFF]">
                  {readJsHeapSummary()}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[#C0D4FF]">Audio Engine</span>
                <span className="font-bold text-[#FFFFFF]">
                  {muted ? 'Web Audio API (Master Muted)' : 'Web Audio API Active'}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[#C0D4FF]">Network Link Status</span>
                <span className={`font-bold ${isOnline ? 'text-[#69F0AE]' : 'text-[#FF8A80]'}`}>
                  {isOnline ? 'Online (100.0 Mbps)' : 'Offline'}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[#C0D4FF]">VFS Persistence Engine</span>
                <span className="font-bold text-[#FFFFFF]">IndexedDB Ready</span>
              </div>
            </div>
          </div>
        )}

        {/* Item Help Strip */}
        <div className="border-t-2 border-[#C0C0C0] bg-[#000088] px-4 py-2 text-[12px] text-[#FFFF55]">
          {activeDescription}
        </div>
      </div>

      {/* Bottom Interactive Key Legend */}
      <footer className="flex flex-wrap items-center justify-between gap-2 border-2 border-[#C0C0C0] bg-[#000088] px-3 py-2 text-[11px] text-[#E0E0E0]">
        <div className="flex flex-wrap items-center gap-3">
          <span>Arrows: Move</span>
          <span>Enter: Select / Toggle</span>
          <span>ESC: {section === 'main' ? 'Quit' : 'Main Menu'}</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setConfirmDialog('load-defaults')}
            className="cursor-pointer border border-[#C0C0C0] bg-[#0000AA] px-2.5 py-1 text-[11px] font-bold text-[#FFFF55] hover:bg-[#AA0000]"
          >
            F9: Load Defaults
          </button>
          <button
            type="button"
            onClick={() => setConfirmDialog('save-exit')}
            className="cursor-pointer border border-[#FFFF55] bg-[#AA0000] px-2.5 py-1 text-[11px] font-bold text-[#FFFF55] hover:bg-[#CC1111]"
          >
            F10: Save & Exit
          </button>
          <button
            type="button"
            onClick={() => setConfirmDialog('exit-discard')}
            className="cursor-pointer border border-[#C0C0C0] bg-[#0000AA] px-2.5 py-1 text-[11px] font-bold text-[#FFFFFF] hover:bg-[#334499]"
          >
            ESC: Exit
          </button>
        </div>
      </footer>

      {/* Classic Red/Yellow CMOS Confirmation Dialog */}
      {confirmDialog && (
        <div
          role="alertdialog"
          aria-modal="true"
          aria-label="BIOS Confirmation"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
        >
          <div className="w-full max-w-[420px] border-2 border-[#FFFFFF] bg-[#AA0000] p-4 text-center shadow-[6px_6px_0_#000000]">
            <p className="m-0 text-[14px] font-bold text-[#FFFF55]">
              {confirmDialog === 'save-exit'
                ? 'Save to CMOS and EXIT (Y/N)?'
                : confirmDialog === 'load-defaults'
                  ? 'Load Optimized Defaults (Y/N)?'
                  : 'Quit Without Saving (Y/N)?'}
            </p>
            <div className="mt-4 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => {
                  if (confirmDialog === 'save-exit') commitSaveAndExit();
                  else if (confirmDialog === 'load-defaults') commitLoadDefaults();
                  else commitDiscardAndExit();
                }}
                className="cursor-pointer border border-[#FFFF55] bg-[#0000AA] px-4 py-1 text-[12px] font-bold text-[#FFFF55] hover:bg-[#000088]"
              >
                Yes (Y)
              </button>
              <button
                type="button"
                onClick={() => setConfirmDialog(null)}
                className="cursor-pointer border border-[#FFFFFF] bg-[#660000] px-4 py-1 text-[12px] font-bold text-[#FFFFFF] hover:bg-[#880000]"
              >
                No (N)
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default BiosSetupScreen;
