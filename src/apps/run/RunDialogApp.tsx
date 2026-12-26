import React, { useId, useState } from 'react';
import type { AppComponentProps } from '../registryComponents';
import { XpIcon } from '../../components/icons/XpIcons';
import { useWindowStore } from '../../stores/useWindowStore';
import { useSystemStore } from '../../stores/useSystemStore';
import { normalizeVfsPath, useVfsStore } from '../../stores/useVfsStore';
import { retroAudio } from '../../core/audio/retroAudio';

const RUN_COMMANDS: ReadonlyArray<{ command: string; description: string }> = [
  { command: 'notepad', description: 'Notepad text editor' },
  { command: 'mspaint', description: 'MS Paint bitmap editor' },
  { command: 'cmd', description: 'Command Prompt shell' },
  { command: 'calc', description: 'Calculator' },
  { command: 'winmine', description: 'Minesweeper' },
  { command: 'winamp', description: 'Winamp audio player' },
  { command: 'iexplore', description: 'Internet Explorer 6' },
  { command: 'explorer', description: 'My Computer / File Explorer' },
  { command: 'taskmgr', description: 'Windows Task Manager' },
  { command: 'desk.cpl', description: 'Display Properties' },
  { command: 'about', description: 'System Properties - About Me' },
  { command: 'bsod', description: 'Trigger Blue Screen easter egg' },
];

export function RunDialogApp({ window: win }: AppComponentProps): React.ReactElement {
  const openApp = useWindowStore((s) => s.openApp);
  const closeWindow = useWindowStore((s) => s.closeWindow);
  const triggerBsod = useSystemStore((s) => s.triggerBsod);
  const getNode = useVfsStore((s) => s.getNode);

  const [input, setInput] = useState<string>('notepad');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const inputId = useId();
  const listId = useId();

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
      retroAudio.playError();
      closeWindow(win.id);
      triggerBsod();
      return;
    }

    const launchAndClose = (action: () => void) => {
      retroAudio.playClick();
      action();
      closeWindow(win.id);
    };

    switch (lower) {
      case 'notepad':
      case 'notepad.exe':
        launchAndClose(() => openApp('notepad'));
        return;
      case 'mspaint':
      case 'mspaint.exe':
      case 'paint':
        launchAndClose(() => openApp('paint'));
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
      case 'desk.cpl':
      case 'display':
        launchAndClose(() => openApp('display-properties'));
        return;
      case 'about':
      case 'sysdm.cpl':
        launchAndClose(() => openApp('about-me'));
        return;
      default:
        break;
    }

    // Check URLs for Internet Explorer 6
    if (lower.startsWith('http://') || lower.startsWith('https://')) {
      launchAndClose(() => openApp('ie6', { url: trimmed }));
      return;
    }

    // Check Virtual File System paths
    const normalizedPath = normalizeVfsPath(trimmed);
    const vfsNode = getNode(normalizedPath);
    if (vfsNode) {
      if (vfsNode.type === 'folder') {
        launchAndClose(() => openApp('explorer', { folderPath: vfsNode.path }));
        return;
      }
      if (vfsNode.mimeType?.startsWith('image/') || /\.(png|jpg|jpeg)$/i.test(vfsNode.name)) {
        launchAndClose(() => openApp('paint', { filePath: vfsNode.path }));
        return;
      }
      launchAndClose(() => openApp('notepad', { filePath: vfsNode.path }));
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
        {/* Instruction header */}
        <div className="flex items-start gap-3">
          <div className="shrink-0 pt-0.5">
            <XpIcon name="run" size={32} />
          </div>
          <p className="text-[12px] leading-[17px] text-[var(--xp-ink)]">
            Type the name of a program, folder, document, or Internet resource,
            and Windows will open it for you.
          </p>
        </div>

        {/* Open command combobox row */}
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
            placeholder="notepad, cmd, mspaint, calc, winmine..."
            className="xp-input flex-1"
          />
          <datalist id={listId}>
            {RUN_COMMANDS.map((entry) => (
              <option key={entry.command} value={entry.command}>
                {entry.description}
              </option>
            ))}
          </datalist>
        </div>

        {/* Inline classic XP error notice */}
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

      {/* Footer dialog actions */}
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
