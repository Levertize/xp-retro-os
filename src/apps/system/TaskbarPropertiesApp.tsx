import React, { useState } from 'react';
import type { AppComponentProps } from '@/apps/registryComponents';
import { retroAudio } from '@/core/audio/retroAudio';
import { useSystemStore } from '@/stores/useSystemStore';
import { useWindowStore } from '@/stores/useWindowStore';
import type { ClockFormat, TaskbarEdge } from '@/types/os';

function TaskbarMiniPreview({
  edge,
  autoHide,
  showQuickLaunch,
  showClock,
  clockFormat,
}: {
  edge: TaskbarEdge;
  autoHide: boolean;
  showQuickLaunch: boolean;
  showClock: boolean;
  clockFormat: ClockFormat;
}): React.ReactElement {
  const isVertical = edge === 'left' || edge === 'right';
  const sampleTime = clockFormat === '24h' ? '14:30' : '2:30 PM';

  const barPositionClass =
    edge === 'top'
      ? 'inset-x-0 top-0 h-[18px] flex-row'
      : edge === 'left'
        ? 'inset-y-0 left-0 w-[44px] flex-col'
        : edge === 'right'
          ? 'inset-y-0 right-0 w-[44px] flex-col'
          : 'inset-x-0 bottom-0 h-[18px] flex-row';

  return (
    <div className="xp-bevel-inset relative h-[98px] w-full overflow-hidden bg-gradient-to-b from-[#458EEB] via-[#6EB4FA] to-[#5AA934]">
      {/* Mini Desktop Hint */}
      <div className="absolute top-3 left-3 flex flex-col gap-1.5 opacity-80" aria-hidden="true">
        <span className="block h-3 w-3 border border-white/80 bg-[#F5D05A]" />
        <span className="block h-3 w-3 border border-white/80 bg-[#FFFFFF]" />
      </div>

      {/* Mini Taskbar */}
      <div
        className={`absolute flex items-center justify-between bg-[#245EDC] p-[2px] text-[8px] text-white transition-opacity ${barPositionClass} ${
          autoHide ? 'opacity-45' : 'opacity-100'
        }`}
      >
        <div className={`flex items-center gap-1 ${isVertical ? 'w-full flex-col' : 'flex-row'}`}>
          <span className="rounded-r-[4px] bg-[#3C9E28] px-1.5 py-[1px] font-bold italic">
            start
          </span>
          {showQuickLaunch && (
            <span
              className="flex items-center gap-[2px] border-l border-white/30 pl-1"
              aria-hidden="true"
            >
              <span className="h-2 w-2 bg-[#F5D05A]" />
              <span className="h-2 w-2 bg-[#69B4FF]" />
            </span>
          )}
          <span
            className={`truncate rounded-[1px] bg-[#1941A5] px-1.5 py-[1px] ${
              isVertical ? 'w-full text-center' : 'w-[58px]'
            }`}
          >
            Window
          </span>
        </div>

        {showClock && (
          <span className="rounded-[1px] bg-[#1290E8] px-1 py-[1px] tabular-nums">
            {sampleTime}
          </span>
        )}
      </div>

      {autoHide && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <span className="border border-[#003C74] bg-[#FFFFE1] px-2 py-0.5 text-[10px] font-bold text-[#191B24]">
            Auto-hide active (hover edge to reveal)
          </span>
        </div>
      )}
    </div>
  );
}

export function TaskbarPropertiesApp({ window: win }: AppComponentProps): React.ReactElement {
  const taskbarLocked = useSystemStore((s) => s.taskbarLocked);
  const taskbarAutoHide = useSystemStore((s) => s.taskbarAutoHide);
  const showQuickLaunch = useSystemStore((s) => s.showQuickLaunch);
  const showClock = useSystemStore((s) => s.showClock);
  const taskbarEdge = useSystemStore((s) => s.taskbarEdge);
  const clockFormat = useSystemStore((s) => s.clockFormat);

  const setTaskbarLocked = useSystemStore((s) => s.setTaskbarLocked);
  const setTaskbarAutoHide = useSystemStore((s) => s.setTaskbarAutoHide);
  const setShowQuickLaunch = useSystemStore((s) => s.setShowQuickLaunch);
  const setShowClock = useSystemStore((s) => s.setShowClock);
  const setTaskbarEdge = useSystemStore((s) => s.setTaskbarEdge);
  const setClockFormat = useSystemStore((s) => s.setClockFormat);
  const closeWindow = useWindowStore((s) => s.closeWindow);

  const [draftLocked, setDraftLocked] = useState<boolean>(taskbarLocked);
  const [draftAutoHide, setDraftAutoHide] = useState<boolean>(taskbarAutoHide);
  const [draftQuickLaunch, setDraftQuickLaunch] = useState<boolean>(showQuickLaunch);
  const [draftShowClock, setDraftShowClock] = useState<boolean>(showClock);
  const [draftEdge, setDraftEdge] = useState<TaskbarEdge>(taskbarEdge);
  const [draftClockFormat, setDraftClockFormat] = useState<ClockFormat>(clockFormat);

  const hasChanges =
    draftLocked !== taskbarLocked ||
    draftAutoHide !== taskbarAutoHide ||
    draftQuickLaunch !== showQuickLaunch ||
    draftShowClock !== showClock ||
    draftEdge !== taskbarEdge ||
    draftClockFormat !== clockFormat;

  const applyChanges = () => {
    setTaskbarLocked(draftLocked);
    setTaskbarAutoHide(draftAutoHide);
    setShowQuickLaunch(draftQuickLaunch);
    setShowClock(draftShowClock);
    setTaskbarEdge(draftEdge);
    setClockFormat(draftClockFormat);
    retroAudio.playClick();
  };

  const handleOk = () => {
    if (hasChanges) {
      applyChanges();
    } else {
      retroAudio.playClick();
    }
    closeWindow(win.id);
  };

  return (
    <div className="flex h-full w-full flex-col justify-between bg-[var(--xp-surface)] p-3 text-[var(--xp-ink)]">
      <div className="flex min-h-0 flex-1 flex-col">
        <div role="tablist" aria-label="Taskbar Properties Tabs" className="xp-tabs">
          <button
            type="button"
            role="tab"
            aria-selected={true}
            className="xp-tab xp-tab--active"
          >
            Taskbar
          </button>
        </div>

        <div role="tabpanel" className="xp-tabpanel xp-scrollbar flex-1 space-y-3 overflow-y-auto text-[12px]">
          <TaskbarMiniPreview
            edge={draftEdge}
            autoHide={draftAutoHide}
            showQuickLaunch={draftQuickLaunch}
            showClock={draftShowClock}
            clockFormat={draftClockFormat}
          />

          <fieldset className="xp-fieldset space-y-2 bg-[var(--xp-surface-lowest)]">
            <legend>Taskbar appearance</legend>

            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={draftLocked}
                onChange={(e) => setDraftLocked(e.target.checked)}
              />
              <span>Lock the taskbar (uncheck to drag taskbar to screen edges)</span>
            </label>

            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={draftAutoHide}
                onChange={(e) => setDraftAutoHide(e.target.checked)}
              />
              <span>Auto-hide the taskbar</span>
            </label>

            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={draftQuickLaunch}
                onChange={(e) => setDraftQuickLaunch(e.target.checked)}
              />
              <span>Show Quick Launch</span>
            </label>

            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={draftShowClock}
                onChange={(e) => setDraftShowClock(e.target.checked)}
              />
              <span>Show the clock</span>
            </label>

            <div className="grid grid-cols-2 gap-2 pt-1.5">
              <label className="block space-y-1">
                <span className="text-[11px] font-bold text-[var(--xp-ink-muted)]">
                  Taskbar location on screen:
                </span>
                <select
                  value={draftEdge}
                  onChange={(e) => setDraftEdge(e.target.value as TaskbarEdge)}
                  className="xp-select w-full"
                >
                  <option value="bottom">Bottom</option>
                  <option value="top">Top</option>
                  <option value="left">Left</option>
                  <option value="right">Right</option>
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] font-bold text-[var(--xp-ink-muted)]">
                  Clock format:
                </span>
                <select
                  value={draftClockFormat}
                  onChange={(e) => setDraftClockFormat(e.target.value as ClockFormat)}
                  className="xp-select w-full"
                >
                  <option value="12h">12-hour (AM/PM)</option>
                  <option value="24h">24-hour</option>
                </select>
              </label>
            </div>
          </fieldset>
        </div>
      </div>

      <footer className="mt-3 flex justify-end gap-2">
        <button
          type="button"
          onClick={handleOk}
          className="xp-button xp-button--primary min-w-[74px]"
        >
          OK
        </button>
        <button
          type="button"
          onClick={() => {
            retroAudio.playClick();
            closeWindow(win.id);
          }}
          className="xp-button min-w-[74px]"
        >
          Cancel
        </button>
        <button
          type="button"
          disabled={!hasChanges}
          onClick={applyChanges}
          className="xp-button min-w-[74px]"
        >
          Apply
        </button>
      </footer>
    </div>
  );
}

export default TaskbarPropertiesApp;
