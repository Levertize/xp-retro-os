import React, { useCallback, useEffect, useMemo, useState } from 'react';
import type { AppComponentProps } from '../registryComponents';
import { AppMenuBar, type MenuConfig } from '../../components/window/AppMenuBar';
import { XpIcon } from '../../components/icons/XpIcons';
import { useWindowStore } from '../../stores/useWindowStore';
import { useSystemStore } from '../../stores/useSystemStore';
import { useContextMenuStore } from '../../stores/useContextMenuStore';
import { retroAudio } from '../../core/audio/retroAudio';
import type { AppId, ContextMenuEntry } from '../../types/os';

type TaskTabId = 'applications' | 'processes' | 'performance';

const PROCESS_NAMES: Record<AppId, { exe: string; baseMemKb: number }> = {
  'about-me': { exe: 'sysdm.cpl', baseMemKb: 8420 },
  explorer: { exe: 'explorer.exe', baseMemKb: 18640 },
  notepad: { exe: 'notepad.exe', baseMemKb: 4280 },
  wordpad: { exe: 'wordpad.exe', baseMemKb: 6840 },
  cmd: { exe: 'cmd.exe', baseMemKb: 5120 },
  paint: { exe: 'mspaint.exe', baseMemKb: 14920 },
  'photo-viewer': { exe: 'shimgvw.dll', baseMemKb: 9640 },
  minesweeper: { exe: 'winmine.exe', baseMemKb: 3840 },
  winamp: { exe: 'winamp.exe', baseMemKb: 12360 },
  ie6: { exe: 'iexplore.exe', baseMemKb: 26480 },
  'display-properties': { exe: 'desk.cpl', baseMemKb: 6940 },
  'task-manager': { exe: 'taskmgr.exe', baseMemKb: 5840 },
  run: { exe: 'rundll32.exe', baseMemKb: 3120 },
  calculator: { exe: 'calc.exe', baseMemKb: 3480 },
  'volume-mixer': { exe: 'sndvol32.exe', baseMemKb: 4120 },
  'network-status': { exe: 'ncpa.cpl', baseMemKb: 4680 },
  'date-time': { exe: 'timedate.cpl', baseMemKb: 3960 },
  'file-properties': { exe: 'shell32.dll', baseMemKb: 5240 },
  'taskbar-properties': { exe: 'taskbar.cpl', baseMemKb: 4410 },
  settings: { exe: 'control.exe', baseMemKb: 9120 },
  recap: { exe: 'whoami.exe', baseMemKb: 14280 },
  vlc: { exe: 'vlc.exe', baseMemKb: 28640 },
  vscode: { exe: 'Code.exe', baseMemKb: 48640 },
};

interface ProcessRow {
  id: string;
  windowId: string | null;
  imageName: string;
  userName: string;
  cpu: number;
  memKb: number;
  protectedSystem?: boolean;
}

const HISTORY_POINTS = 32;

function buildPolylinePoints(values: number[], width: number, height: number): string {
  if (values.length === 0) return '';
  const stepX = width / Math.max(1, HISTORY_POINTS - 1);
  return values
    .map((val, idx) => {
      const clamped = Math.max(2, Math.min(98, val));
      const x = (idx * stepX).toFixed(1);
      const y = (height - (clamped / 100) * height).toFixed(1);
      return `${x},${y}`;
    })
    .join(' ');
}

export function TaskManagerApp({ window: win }: AppComponentProps): React.ReactElement {
  const windows = useWindowStore((s) => s.windows);
  const closeWindow = useWindowStore((s) => s.closeWindow);
  const focusWindow = useWindowStore((s) => s.focusWindow);
  const restoreWindow = useWindowStore((s) => s.restoreWindow);
  const openApp = useWindowStore((s) => s.openApp);
  const activeUser = useSystemStore((s) => s.activeUser);
  const setActiveModal = useSystemStore((s) => s.setActiveModal);
  const setBootStage = useSystemStore((s) => s.setBootStage);
  const endAllProcesses = useWindowStore((s) => s.endAllProcesses);
  const openContextMenu = useContextMenuStore((s) => s.openMenu);

  const [activeTab, setActiveTab] = useState<TaskTabId>('applications');
  const [selectedWindowId, setSelectedWindowId] = useState<string | null>(null);
  const [selectedProcessId, setSelectedProcessId] = useState<string | null>(null);
  const [processError, setProcessError] = useState<string | null>(null);
  const [aboutOpen, setAboutOpen] = useState<boolean>(false);

  const [telemetryPaused, setTelemetryPaused] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  const [cpuHistory, setCpuHistory] = useState<number[]>(() =>
    Array.from({ length: HISTORY_POINTS }, (_, idx) => 12 + ((idx * 7) % 15)),
  );
  const [memHistory, setMemHistory] = useState<number[]>(() =>
    Array.from({ length: HISTORY_POINTS }, (_, idx) => 34 + ((idx * 3) % 9)),
  );

  const sampleTelemetry = useCallback(() => {
    const loadBase = Math.min(58, 8 + windows.length * 6);
    const nextCpu = Math.max(
      4,
      Math.min(92, loadBase + Math.round((Math.random() - 0.35) * 18)),
    );
    const memBase = Math.min(78, 28 + windows.length * 5);
    const nextMem = Math.max(
      20,
      Math.min(88, memBase + Math.round((Math.random() - 0.5) * 6)),
    );

    setCpuHistory((prev) => [...prev.slice(1), nextCpu]);
    setMemHistory((prev) => [...prev.slice(1), nextMem]);
  }, [windows.length]);

  useEffect(() => {
    if (telemetryPaused) return;
    const interval = window.setInterval(sampleTelemetry, 1000);
    return () => window.clearInterval(interval);
  }, [sampleTelemetry, telemetryPaused]);

  const currentCpu = cpuHistory[cpuHistory.length - 1] ?? 12;
  const currentMemPct = memHistory[memHistory.length - 1] ?? 36;
  const commitMb = Math.round((currentMemPct / 100) * 512);

  const processRows: ProcessRow[] = useMemo(() => {
    const activeAppRows: ProcessRow[] = windows.map((w, idx) => {
      const meta = PROCESS_NAMES[w.appId];
      const cpuShare = Math.max(0, Math.round((currentCpu / Math.max(1, windows.length + 1)) * (idx === 0 ? 1.2 : 0.7)));
      return {
        id: `win:${w.id}`,
        windowId: w.id,
        imageName: meta.exe,
        userName: activeUser,
        cpu: Math.min(45, cpuShare),
        memKb: meta.baseMemKb + idx * 320,
      };
    });

    const idleCpu = Math.max(10, 100 - currentCpu);
    const systemRows: ProcessRow[] = [
      {
        id: 'sys:explorer-shell',
        windowId: null,
        imageName: 'luna_shell.exe',
        userName: activeUser,
        cpu: 1,
        memKb: 16420,
        protectedSystem: true,
      },
      {
        id: 'sys:svchost',
        windowId: null,
        imageName: 'svchost.exe',
        userName: 'SYSTEM',
        cpu: 0,
        memKb: 9240,
        protectedSystem: true,
      },
      {
        id: 'sys:idle',
        windowId: null,
        imageName: 'System Idle Process',
        userName: 'SYSTEM',
        cpu: idleCpu,
        memKb: 24,
        protectedSystem: true,
      },
    ];

    return [...activeAppRows, ...systemRows];
  }, [activeUser, currentCpu, windows]);

  const effectiveSelectedWindowId = useMemo(() => {
    if (selectedWindowId && windows.some((w) => w.id === selectedWindowId)) {
      return selectedWindowId;
    }
    return windows[0]?.id ?? null;
  }, [selectedWindowId, windows]);

  const effectiveSelectedProcess = useMemo(
    () => processRows.find((row) => row.id === selectedProcessId) ?? processRows[0] ?? null,
    [processRows, selectedProcessId],
  );

  const handleEndTask = () => {
    if (!effectiveSelectedWindowId) return;
    retroAudio.playClick();
    closeWindow(effectiveSelectedWindowId);
  };

  const handleSwitchTo = () => {
    if (!effectiveSelectedWindowId) return;
    retroAudio.playClick();
    restoreWindow(effectiveSelectedWindowId);
    focusWindow(effectiveSelectedWindowId);
  };

  const handleNewTask = useCallback(() => {
    retroAudio.playClick();
    openApp('run');
  }, [openApp]);

  const handleEndProcess = () => {
    if (!effectiveSelectedProcess) return;
    if (effectiveSelectedProcess.protectedSystem || !effectiveSelectedProcess.windowId) {
      retroAudio.playError();
      setProcessError(
        `Cannot terminate critical system process '${effectiveSelectedProcess.imageName}'.`,
      );
      return;
    }
    setProcessError(null);
    retroAudio.playClick();
    closeWindow(effectiveSelectedProcess.windowId);
  };

  const menus: MenuConfig[] = useMemo(
    () => [
      {
        label: 'File',
        items: [
          { label: 'New Task (Run...)', onSelect: handleNewTask },
          { type: 'separator' },
          {
            label: 'Exit Task Manager',
            onSelect: () => {
              retroAudio.playClick();
              closeWindow(win.id);
            },
          },
        ],
      },
      {
        label: 'Options',
        items: [
          {
            label: 'Pause Telemetry',
            checked: telemetryPaused,
            onSelect: () => setTelemetryPaused((prev) => !prev),
          },
        ],
      },
      {
        label: 'View',
        items: [
          { label: 'Refresh Now', onSelect: sampleTelemetry },
          { type: 'separator' },
          {
            label: 'Applications',
            checked: activeTab === 'applications',
            onSelect: () => setActiveTab('applications'),
          },
          {
            label: 'Processes',
            checked: activeTab === 'processes',
            onSelect: () => setActiveTab('processes'),
          },
          {
            label: 'Performance',
            checked: activeTab === 'performance',
            onSelect: () => setActiveTab('performance'),
          },
        ],
      },
      {
        label: 'Shut Down',
        items: [
          {
            label: 'Turn Off...',
            onSelect: () => {
              retroAudio.playClick();
              setActiveModal('turn-off');
            },
          },
          {
            label: 'Restart',
            onSelect: () => {
              retroAudio.playShutdown();
              endAllProcesses();
              setBootStage('bios');
            },
          },
          { type: 'separator' },
          {
            label: `Log Off ${activeUser}`,
            onSelect: () => {
              retroAudio.playClick();
              setActiveModal('log-off');
            },
          },
        ],
      },
      {
        label: 'Help',
        items: [
          {
            label: 'About Task Manager',
            onSelect: () => {
              retroAudio.playClick();
              setAboutOpen((prev) => !prev);
            },
          },
        ],
      },
    ],
    [
      activeTab,
      activeUser,
      closeWindow,
      endAllProcesses,
      handleNewTask,
      sampleTelemetry,
      setActiveModal,
      setBootStage,
      telemetryPaused,
      win.id,
    ],
  );

  const cpuBarsActive = Math.round((currentCpu / 100) * 14);
  const memBarsActive = Math.round((currentMemPct / 100) * 14);

  return (
    <div className="flex h-full w-full flex-col bg-[var(--xp-surface)] text-[var(--xp-ink)]">
      <AppMenuBar menus={menus} />

      {aboutOpen && (
        <div className="flex items-center justify-between gap-2 border-b border-[var(--xp-bevel-shadow)] bg-[#F7F6F0] px-3 py-1.5 text-[12px]">
          <div className="flex items-center gap-2">
            <XpIcon name="task-manager" size={18} />
            <span>Windows Task Manager monitors active portfolio windows in real time.</span>
          </div>
          <button
            type="button"
            onClick={() => setAboutOpen(false)}
            className="xp-button"
          >
            OK
          </button>
        </div>
      )}

      <div className="flex flex-1 flex-col overflow-hidden p-2.5">
        {/* Tabs */}
        <div className="xp-tabs" role="tablist" aria-label="Task Manager views">
          {(
            [
              { id: 'applications', label: 'Applications' },
              { id: 'processes', label: 'Processes' },
              { id: 'performance', label: 'Performance' },
            ] as const
          ).map((tab) => {
            const isSelected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => {
                  retroAudio.playClick();
                  setActiveTab(tab.id);
                  setProcessError(null);
                }}
                className={`xp-tab ${isSelected ? 'xp-tab--active' : ''}`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Panel Body */}
        <div className="xp-tabpanel flex flex-1 flex-col overflow-hidden">
          {activeTab === 'applications' && (
            <div className="flex h-full flex-col gap-2.5">
              <div className="xp-bevel-inset xp-scrollbar flex-1 overflow-y-auto bg-[#FFFFFF]">
                <table className="w-full border-collapse text-left text-[12px]">
                  <thead className="sticky top-0 bg-[var(--xp-surface)] text-[var(--xp-ink)]">
                    <tr>
                      <th className="border-r border-b border-[var(--xp-bevel-shadow)] px-2 py-1 font-normal">
                        Task
                      </th>
                      <th className="w-[96px] border-b border-[var(--xp-bevel-shadow)] px-2 py-1 font-normal">
                        Status
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {windows.map((item) => {
                      const isSelected = item.id === effectiveSelectedWindowId;
                      return (
                        <tr
                          key={item.id}
                          data-xp-context="app-handled"
                          onClick={() => setSelectedWindowId(item.id)}
                          onContextMenu={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            setSelectedWindowId(item.id);
                            const entries: ContextMenuEntry[] = [
                              {
                                id: 'tm-switch',
                                label: 'Switch To',
                                onSelect: () => {
                                  retroAudio.playClick();
                                  restoreWindow(item.id);
                                  focusWindow(item.id);
                                },
                              },
                              { type: 'separator', id: 'tm-sep-1' },
                              {
                                id: 'tm-end',
                                label: 'End Task',
                                danger: true,
                                onSelect: () => {
                                  retroAudio.playClick();
                                  closeWindow(item.id);
                                },
                              },
                            ];
                            openContextMenu(e.clientX, e.clientY, entries);
                          }}
                          onDoubleClick={() => {
                            retroAudio.playClick();
                            restoreWindow(item.id);
                            focusWindow(item.id);
                          }}
                          className={
                            isSelected
                              ? 'cursor-pointer bg-[var(--xp-selection-bg)] text-[var(--xp-selection-text)]'
                              : 'cursor-pointer hover:bg-[#EAF2FD]'
                          }
                        >
                          <td className="flex items-center gap-2 px-2 py-1">
                            <XpIcon name={item.icon} size={16} />
                            <span className="truncate">{item.title}</span>
                          </td>
                          <td className="px-2 py-1">
                            {item.isMinimized ? 'Minimized' : 'Running'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={handleEndTask}
                  disabled={!effectiveSelectedWindowId}
                  className="xp-button min-w-[84px]"
                >
                  End Task
                </button>
                <button
                  type="button"
                  onClick={handleSwitchTo}
                  disabled={!effectiveSelectedWindowId}
                  className="xp-button min-w-[84px]"
                >
                  Switch To
                </button>
                <button
                  type="button"
                  onClick={handleNewTask}
                  className="xp-button xp-button--primary min-w-[92px]"
                >
                  New Task...
                </button>
              </div>
            </div>
          )}

          {activeTab === 'processes' && (
            <div className="flex h-full flex-col gap-2">
              <div className="xp-bevel-inset xp-scrollbar flex-1 overflow-y-auto bg-[#FFFFFF]">
                <table className="w-full border-collapse text-left text-[12px]">
                  <thead className="sticky top-0 bg-[var(--xp-surface)] text-[var(--xp-ink)]">
                    <tr>
                      <th className="border-r border-b border-[var(--xp-bevel-shadow)] px-2 py-1 font-normal">
                        Image Name
                      </th>
                      <th className="border-r border-b border-[var(--xp-bevel-shadow)] px-2 py-1 font-normal">
                        User Name
                      </th>
                      <th className="w-[56px] border-r border-b border-[var(--xp-bevel-shadow)] px-2 py-1 text-right font-normal">
                        CPU
                      </th>
                      <th className="w-[96px] border-b border-[var(--xp-bevel-shadow)] px-2 py-1 text-right font-normal">
                        Mem Usage
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {processRows.map((row) => {
                      const isSelected = effectiveSelectedProcess?.id === row.id;
                      return (
                        <tr
                          key={row.id}
                          data-xp-context="app-handled"
                          onClick={() => {
                            setSelectedProcessId(row.id);
                            setProcessError(null);
                          }}
                          onContextMenu={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            setSelectedProcessId(row.id);
                            setProcessError(null);
                            const entries: ContextMenuEntry[] = [
                              {
                                id: 'tm-proc-switch',
                                label: 'Switch To Window',
                                disabled: !row.windowId,
                                onSelect: () => {
                                  if (!row.windowId) return;
                                  retroAudio.playClick();
                                  restoreWindow(row.windowId);
                                  focusWindow(row.windowId);
                                },
                              },
                              { type: 'separator', id: 'tm-proc-sep' },
                              {
                                id: 'tm-proc-end',
                                label: 'End Process',
                                danger: true,
                                onSelect: () => {
                                  if (row.protectedSystem || !row.windowId) {
                                    retroAudio.playError();
                                    setProcessError(
                                      `Cannot terminate critical system process '${row.imageName}'.`,
                                    );
                                    return;
                                  }
                                  retroAudio.playClick();
                                  closeWindow(row.windowId);
                                },
                              },
                            ];
                            openContextMenu(e.clientX, e.clientY, entries);
                          }}
                          className={
                            isSelected
                              ? 'cursor-pointer bg-[var(--xp-selection-bg)] text-[var(--xp-selection-text)]'
                              : 'cursor-pointer hover:bg-[#EAF2FD]'
                          }
                        >
                          <td className="px-2 py-1 font-mono text-[11px]">
                            {row.imageName}
                          </td>
                          <td className="px-2 py-1">{row.userName}</td>
                          <td className="tabular-nums px-2 py-1 text-right">
                            {String(row.cpu).padStart(2, '0')}
                          </td>
                          <td className="tabular-nums px-2 py-1 text-right">
                            {row.memKb.toLocaleString()} K
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {processError && (
                <div
                  role="alert"
                  className="flex items-center gap-2 border border-[#B85446] bg-[#FFF4F2] px-2 py-1 text-[11px] text-[#7A180D]"
                >
                  <XpIcon name="error" size={14} />
                  <span>{processError}</span>
                </div>
              )}

              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] text-[var(--xp-ink-muted)]">
                  Select an application process to close its window.
                </span>
                <button
                  type="button"
                  onClick={handleEndProcess}
                  disabled={!effectiveSelectedProcess}
                  className="xp-button min-w-[96px]"
                >
                  End Process
                </button>
              </div>
            </div>
          )}

          {activeTab === 'performance' && (
            <div className="xp-scrollbar flex h-full flex-col gap-3 overflow-y-auto pr-0.5">
              {/* CPU Telemetry */}
              <div className="grid grid-cols-[84px_1fr] gap-2.5">
                <fieldset className="xp-fieldset flex flex-col items-center justify-between bg-[var(--xp-surface-low)] p-2">
                  <legend>CPU Usage</legend>
                  <div className="xp-bevel-inset flex h-[74px] w-[52px] flex-col justify-end gap-[2px] bg-[#000000] p-1.5">
                    {Array.from({ length: 14 }, (_, idx) => {
                      const barLevel = 14 - idx;
                      const lit = barLevel <= cpuBarsActive;
                      return (
                        <div
                          key={idx}
                          className="h-[3px] w-full"
                          style={{
                            backgroundColor: lit ? '#28FF4E' : '#0B3312',
                          }}
                        />
                      );
                    })}
                  </div>
                  <div className="tabular-nums pt-1 text-[11px] font-bold text-[#146B1E]">
                    {currentCpu}%
                  </div>
                </fieldset>

                <fieldset className="xp-fieldset flex flex-col bg-[var(--xp-surface-low)] p-2">
                  <legend>CPU Usage History</legend>
                  <div className="xp-bevel-inset relative h-[92px] w-full overflow-hidden bg-[#000000]">
                    <svg
                      viewBox="0 0 280 90"
                      preserveAspectRatio="none"
                      className="h-full w-full"
                      aria-label={`CPU usage history graph, currently ${currentCpu} percent`}
                    >
                      {[15, 30, 45, 60, 75].map((y) => (
                        <line
                          key={y}
                          x1="0"
                          y1={y}
                          x2="280"
                          y2={y}
                          stroke="#0A4A14"
                          strokeWidth="1"
                        />
                      ))}
                      {[35, 70, 105, 140, 175, 210, 245].map((x) => (
                        <line
                          key={x}
                          x1={x}
                          y1="0"
                          x2={x}
                          y2="90"
                          stroke="#0A4A14"
                          strokeWidth="1"
                        />
                      ))}
                      <polyline
                        points={buildPolylinePoints(cpuHistory, 280, 90)}
                        fill="none"
                        stroke="#2BFF4C"
                        strokeWidth="2"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </div>
                </fieldset>
              </div>

              {/* Memory Telemetry */}
              <div className="grid grid-cols-[84px_1fr] gap-2.5">
                <fieldset className="xp-fieldset flex flex-col items-center justify-between bg-[var(--xp-surface-low)] p-2">
                  <legend>PF Usage</legend>
                  <div className="xp-bevel-inset flex h-[74px] w-[52px] flex-col justify-end gap-[2px] bg-[#000000] p-1.5">
                    {Array.from({ length: 14 }, (_, idx) => {
                      const barLevel = 14 - idx;
                      const lit = barLevel <= memBarsActive;
                      return (
                        <div
                          key={idx}
                          className="h-[3px] w-full"
                          style={{
                            backgroundColor: lit ? '#D9FF33' : '#2C330B',
                          }}
                        />
                      );
                    })}
                  </div>
                  <div className="tabular-nums pt-1 text-[11px] font-bold text-[#4C5C08]">
                    {commitMb} MB
                  </div>
                </fieldset>

                <fieldset className="xp-fieldset flex flex-col bg-[var(--xp-surface-low)] p-2">
                  <legend>Page File Usage History</legend>
                  <div className="xp-bevel-inset relative h-[92px] w-full overflow-hidden bg-[#000000]">
                    <svg
                      viewBox="0 0 280 90"
                      preserveAspectRatio="none"
                      className="h-full w-full"
                      aria-label={`Memory usage history graph, currently ${commitMb} megabytes`}
                    >
                      {[15, 30, 45, 60, 75].map((y) => (
                        <line
                          key={y}
                          x1="0"
                          y1={y}
                          x2="280"
                          y2={y}
                          stroke="#0A4A14"
                          strokeWidth="1"
                        />
                      ))}
                      {[35, 70, 105, 140, 175, 210, 245].map((x) => (
                        <line
                          key={x}
                          x1={x}
                          y1="0"
                          x2={x}
                          y2="90"
                          stroke="#0A4A14"
                          strokeWidth="1"
                        />
                      ))}
                      <polyline
                        points={buildPolylinePoints(memHistory, 280, 90)}
                        fill="none"
                        stroke="#E0FF38"
                        strokeWidth="2"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </div>
                </fieldset>
              </div>

              {/* Controls & Totals */}
              <div className="flex flex-wrap items-center justify-between gap-2 border border-[#D4D0C2] bg-[var(--xp-surface-low)] px-2.5 py-2 text-[11px]">
                <div className="tabular-nums space-x-3 text-[var(--xp-ink-muted)]">
                  <span>
                    <strong className="text-[var(--xp-ink)]">Handles:</strong>{' '}
                    {1820 + windows.length * 46}
                  </span>
                  <span>
                    <strong className="text-[var(--xp-ink)]">Threads:</strong>{' '}
                    {124 + windows.length * 6}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      retroAudio.playClick();
                      setTelemetryPaused((prev) => !prev);
                    }}
                    className="xp-button"
                  >
                    {telemetryPaused ? 'Resume' : 'Pause'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      retroAudio.playClick();
                      sampleTelemetry();
                    }}
                    className="xp-button"
                  >
                    Refresh
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Classic Bottom Status Bar */}
      <div className="xp-statusbar tabular-nums">
        <div className="xp-statusbar-pane">Processes: {processRows.length}</div>
        <div className="xp-statusbar-pane">CPU Usage: {currentCpu}%</div>
        <div className="xp-statusbar-pane flex-1 truncate">
          Commit Charge: {commitMb}M / 512M
        </div>
      </div>
    </div>
  );
}

export default TaskManagerApp;
