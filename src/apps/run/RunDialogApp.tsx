import React, { useId, useMemo, useState } from 'react';
import type { AppComponentProps } from '../registryComponents';
import { XpIcon } from '../../components/icons/XpIcons';
import { useWindowStore } from '../../stores/useWindowStore';
import { useSystemStore } from '../../stores/useSystemStore';
import { normalizeVfsPath, useVfsStore } from '../../stores/useVfsStore';
import { retroAudio } from '../../core/audio/retroAudio';

const RUN_MRU_STORAGE_KEY = 'xp-retro-os:run-mru';
const MAX_MRU_ITEMS = 12;

const RUN_COMMANDS: ReadonlyArray<{ command: string; description: string }> = [
  { command: 'notepad', description: 'Notepad text editor' },
  { command: 'wordpad', description: 'WordPad formatted CV / Print PDF' },
  { command: 'mspaint', description: 'MS Paint bitmap editor' },
  { command: 'photoviewer', description: 'Windows Picture and Fax Viewer' },
  { command: 'cmd', description: 'Command Prompt shell' },
  { command: 'calc', description: 'Calculator' },
  { command: 'winmine', description: 'Minesweeper' },
  { command: 'winamp', description: 'Winamp audio player' },
  { command: 'vlc', description: 'VLC Media Player' },
  { command: 'iexplore', description: 'Internet Explorer 6' },
  { command: 'explorer', description: 'My Computer / File Explorer' },
  { command: 'taskmgr', description: 'Windows Task Manager' },
  { command: 'settings', description: 'Windows Settings (System, About, Defaults)' },
  { command: 'desk.cpl', description: 'Display Properties' },
  { command: 'sndvol32', description: 'Volume Control 3-channel mixer' },
  { command: 'ncpa.cpl', description: 'Local Area Connection Status' },
  { command: 'timedate.cpl', description: 'Date and Time Properties' },
  { command: 'taskbar', description: 'Taskbar and Start Menu Properties' },
  { command: 'about', description: 'System Properties - About Me' },
  { command: 'whoami', description: 'Who Am I - Interactive Profile' },
  { command: 'profile', description: 'Who Am I - Interactive Profile' },
  { command: 'bios', description: 'Reboot into Award/Phoenix BIOS Setup' },
  { command: 'shutdown', description: 'Open Turn Off Computer dialog' },
  { command: 'bsod', description: 'Trigger Blue Screen easter egg' },
];

function loadRunMru(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(RUN_MRU_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (Array.isArray(parsed)) {
      return parsed
        .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
        .slice(0, MAX_MRU_ITEMS);
    }
  } catch {
    // Ignore storage errors.
  }
  return [];
}

function saveRunMru(next: string[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(RUN_MRU_STORAGE_KEY, JSON.stringify(next.slice(0, MAX_MRU_ITEMS)));
  } catch {
    // Ignore storage quota errors.
  }
}

export function RunDialogApp({ window: win }: AppComponentProps): React.ReactElement {
  const openApp = useWindowStore((s) => s.openApp);
  const closeWindow = useWindowStore((s) => s.closeWindow);
  const triggerBsod = useSystemStore((s) => s.triggerBsod);
  const setBootStage = useSystemStore((s) => s.setBootStage);
  const setActiveModal = useSystemStore((s) => s.setActiveModal);
  const getNode = useVfsStore((s) => s.getNode);

  const [mru, setMru] = useState<string[]>(() => loadRunMru());
  const [input, setInput] = useState<string>(() => loadRunMru()[0] ?? 'notepad');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const inputId = useId();
  const listId = useId();

  const recordMru = (cmd: string) => {
    const cleaned = cmd.trim();
    if (!cleaned) return;
    const next = [cleaned, ...mru.filter((entry) => entry.toLowerCase() !== cleaned.toLowerCase())].slice(
      0,
      MAX_MRU_ITEMS,
    );
    setMru(next);
    saveRunMru(next);
  };

  const comboboxOptions = useMemo(() => {
    const seen = new Set<string>();
    const options: Array<{ command: string; description: string }> = [];

    for (const recent of mru) {
      const key = recent.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      options.push({ command: recent, description: 'Recent command' });
    }
    for (const preset of RUN_COMMANDS) {
      const key = preset.command.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      options.push(preset);
    }
    return options;
  }, [mru]);

  const executeCommand = (rawValue: string) => {
    const trimmed = rawValue.trim();
    if (!trimmed) {
      retroAudio.playError();
      setErrorMessage('Please type a program name, folder path, or URL.');
      return;
    }

    const lower = trimmed.toLowerCase();
    setErrorMessage(null);

    if (lower === 'bsod') {
      recordMru(trimmed);
      retroAudio.playError();
      closeWindow(win.id);
      triggerBsod();
      return;
    }

    if (lower === 'bios') {
      recordMru(trimmed);
      retroAudio.playBeep();
      closeWindow(win.id);
      setBootStage('bios-setup');
      return;
    }

    if (lower === 'shutdown') {
      recordMru(trimmed);
      retroAudio.playClick();
      closeWindow(win.id);
      setActiveModal('turn-off');
      return;
    }

    const launchAndClose = (action: () => void) => {
      recordMru(trimmed);
      retroAudio.playClick();
      action();
      closeWindow(win.id);
    };

    switch (lower) {
      case 'notepad':
      case 'notepad.exe':
        launchAndClose(() => openApp('notepad'));
        return;
      case 'wordpad':
      case 'wordpad.exe':
      case 'write':
      case 'cv':
      case 'resume':
        launchAndClose(() => openApp('wordpad'));
        return;
      case 'mspaint':
      case 'mspaint.exe':
      case 'paint':
        launchAndClose(() => openApp('paint'));
        return;
      case 'photoviewer':
      case 'photo-viewer':
      case 'photos':
      case 'shimgvw':
        launchAndClose(() => openApp('photo-viewer'));
        return;
      case 'cmd':
      case 'cmd.exe':
        launchAndClose(() => openApp('cmd'));
        return;
      case 'calc':
      case 'calc.exe':
      case 'calculator':
        launchAndClose(() => openApp('calculator'));
        return;
      case 'winmine':
      case 'winmine.exe':
      case 'minesweeper':
        launchAndClose(() => openApp('minesweeper'));
        return;
      case 'winamp':
      case 'winamp.exe':
        launchAndClose(() => openApp('winamp'));
        return;
      case 'vlc':
      case 'vlc.exe':
      case 'video':
        launchAndClose(() => openApp('vlc'));
        return;
      case 'iexplore':
      case 'iexplore.exe':
      case 'ie6':
        launchAndClose(() => openApp('ie6', { url: 'http://projects.local/' }));
        return;
      case 'explorer':
      case 'explorer.exe':
        launchAndClose(() => openApp('explorer', { folderPath: 'C:' }));
        return;
      case 'taskmgr':
      case 'taskmgr.exe':
        launchAndClose(() => openApp('task-manager'));
        return;
      case 'settings':
      case 'control':
      case 'control.exe':
      case 'ms-settings:':
        launchAndClose(() => openApp('settings'));
        return;
      case 'desk.cpl':
      case 'display':
        launchAndClose(() => openApp('display-properties'));
        return;
      case 'sndvol32':
      case 'sndvol32.exe':
      case 'volume':
        launchAndClose(() => openApp('volume-mixer'));
        return;
      case 'ncpa.cpl':
      case 'network':
        launchAndClose(() => openApp('network-status'));
        return;
      case 'timedate.cpl':
      case 'clock':
        launchAndClose(() => openApp('date-time'));
        return;
      case 'taskbar':
      case 'taskbar.cpl':
        launchAndClose(() => openApp('taskbar-properties'));
        return;
      case 'about':
      case 'sysdm.cpl':
        launchAndClose(() => openApp('about-me'));
        return;
      case 'whoami':
      case 'whoami.exe':
      case 'who-am-i':
      case 'profile':
      case 'recap':
      case 'wrapped':
      case 'story':
      case 'recap2026.exe':
        launchAndClose(() => openApp('recap'));
        return;
      default:
        break;
    }

    if (lower.startsWith('http://') || lower.startsWith('https://')) {
      launchAndClose(() => openApp('ie6', { url: trimmed }));
      return;
    }

    const normalizedPath = normalizeVfsPath(trimmed);
    const vfsNode = getNode(normalizedPath);
    if (vfsNode) {
      if (vfsNode.type === 'folder') {
        launchAndClose(() => openApp('explorer', { folderPath: vfsNode.path }));
        return;
      }
      if (
        vfsNode.targetAppId === 'vlc' ||
        vfsNode.mimeType?.startsWith('video/') ||
        /\.(mp4|webm|mov|mkv)$/i.test(vfsNode.name)
      ) {
        launchAndClose(() =>
          openApp('vlc', vfsNode.targetParams ?? { filePath: vfsNode.path }),
        );
        return;
      }
      if (
        vfsNode.mimeType?.startsWith('image/') ||
        /\.(png|jpg|jpeg|webp|gif|bmp|avif|svg)$/i.test(vfsNode.name)
      ) {
        launchAndClose(() =>
          openApp(useSystemStore.getState().defaultImageApp, { filePath: vfsNode.path }),
        );
        return;
      }
      launchAndClose(() =>
        openApp(useSystemStore.getState().defaultTextApp, { filePath: vfsNode.path }),
      );
      return;
    }

    retroAudio.playError();
    setErrorMessage(
      `Windows cannot find '${trimmed}'. Make sure you typed the name correctly, and then try again.`,
    );
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    executeCommand(input);
  };

  const handleBrowse = () => {
    retroAudio.playClick();
    openApp('explorer', { folderPath: 'C:' });
    closeWindow(win.id);
  };

  const handleCancel = () => {
    retroAudio.playClick();
    closeWindow(win.id);
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="flex h-full w-full flex-col justify-between bg-[var(--xp-surface)] p-4 text-[var(--xp-ink)]"
    >
      <div className="space-y-3.5">
        <div className="flex items-start gap-3">
          <div className="shrink-0 pt-0.5">
            <XpIcon name="run" size={32} />
          </div>
          <p className="text-[12px] leading-[17px] text-[var(--xp-ink)]">
            Type the name of a program, folder, document, or Internet resource,
            and Windows will open it for you.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <label
            htmlFor={inputId}
            className="w-[46px] shrink-0 text-[12px] font-bold text-[var(--xp-ink)]"
          >
            Open:
          </label>
          <input
            id={inputId}
            type="text"
            list={listId}
            value={input}
            onChange={(e) => {
              setInput(e.target.value);
              if (errorMessage) setErrorMessage(null);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.preventDefault();
                handleCancel();
              }
            }}
            autoFocus
            placeholder="notepad, cmd, sndvol32, ncpa.cpl, bios..."
            className="xp-input flex-1"
          />
          <datalist id={listId}>
            {comboboxOptions.map((entry) => (
              <option key={entry.command} value={entry.command}>
                {entry.description}
              </option>
            ))}
          </datalist>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="flex items-start gap-2 border border-[#B85446] bg-[#FFF4F2] px-2.5 py-1.5 text-[11px] leading-[15px] text-[#7A180D]"
          >
            <span className="shrink-0 pt-0.5">
              <XpIcon name="error" size={16} />
            </span>
            <span>{errorMessage}</span>
          </div>
        )}
      </div>

      <div className="mt-3 flex items-center justify-end gap-2">
        <button
          type="submit"
          className="xp-button xp-button--primary min-w-[76px]"
        >
          OK
        </button>
        <button
          type="button"
          onClick={handleCancel}
          className="xp-button min-w-[76px]"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={handleBrowse}
          className="xp-button min-w-[76px]"
        >
          Browse...
        </button>
      </div>
    </form>
  );
}

export default RunDialogApp;
