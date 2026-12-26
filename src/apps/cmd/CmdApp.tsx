import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { AppComponentProps } from '@/apps/registryComponents';
import { retroAudio } from '@/core/audio/retroAudio';
import { PORTFOLIO } from '@/data/portfolio';
import { useSystemStore } from '@/stores/useSystemStore';
import {
  joinVfsPath,
  normalizeVfsPath,
  useVfsStore,
  VFS_ROOT_PATH,
} from '@/stores/useVfsStore';
import { useWindowStore } from '@/stores/useWindowStore';
import type { AppId, VfsNode, WindowParams } from '@/types/os';

interface ConsoleEntry {
  id: number;
  text: string;
}

interface ColorScheme {
  bg: string;
  fg: string;
}

const COLOR_MAP: Record<string, ColorScheme> = {
  '07': { bg: '#000000', fg: '#CCCCCC' },
  '0a': { bg: '#000000', fg: '#44EE55' },
  '0b': { bg: '#000000', fg: '#55EEEE' },
  '0e': { bg: '#000000', fg: '#FFEE55' },
  '1f': { bg: '#0000AA', fg: '#FFFFFF' },
};

const START_APP_ALIASES: Record<string, { appId: AppId; params?: WindowParams }> = {
  about: { appId: 'about-me' },
  'about-me': { appId: 'about-me' },
  notepad: { appId: 'notepad' },
  mspaint: { appId: 'paint' },
  paint: { appId: 'paint' },
  cmd: { appId: 'cmd' },
  calc: { appId: 'calculator' },
  calculator: { appId: 'calculator' },
  winmine: { appId: 'minesweeper' },
  minesweeper: { appId: 'minesweeper' },
  winamp: { appId: 'winamp' },
  iexplore: { appId: 'ie6', params: { url: 'http://projects.local/' } },
  ie6: { appId: 'ie6', params: { url: 'http://projects.local/' } },
  explorer: { appId: 'explorer', params: { folderPath: VFS_ROOT_PATH } },
  taskmgr: { appId: 'task-manager' },
  'task-manager': { appId: 'task-manager' },
  'desk.cpl': { appId: 'display-properties' },
  display: { appId: 'display-properties' },
  run: { appId: 'run' },
};

const INITIAL_BANNER = [
  'Microsoft Windows XP [Version 5.1.2600]',
  '(C) Copyright 1985-2001 Microsoft Corp.',
  '',
  'Type "help" to list available commands.',
].join('\n');

function formatDosPath(vfsPath: string): string {
  const normalized = normalizeVfsPath(vfsPath);
  if (normalized === VFS_ROOT_PATH) return 'C:\\';
  return normalized.replace(/\//g, '\\');
}

function resolveVfsTarget(cwd: string, rawArg: string): string {
  const cleaned = rawArg.trim().replace(/^["']|["']$/g, '');
  if (!cleaned || cleaned === '.') return normalizeVfsPath(cwd);
  if (cleaned === '\\' || cleaned === '/' || cleaned.toUpperCase() === 'C:' || cleaned.toUpperCase() === 'C:\\') {
    return VFS_ROOT_PATH;
  }

  const unified = cleaned.replace(/\\/g, '/');
  let segments: string[];

  if (/^[a-zA-Z]:/.test(unified)) {
    segments = unified.slice(2).split('/').filter(Boolean);
  } else if (unified.startsWith('/')) {
    segments = unified.split('/').filter(Boolean);
  } else {
    const cwdParts = normalizeVfsPath(cwd) === VFS_ROOT_PATH
      ? []
      : normalizeVfsPath(cwd).slice(3).split('/').filter(Boolean);
    segments = [...cwdParts, ...unified.split('/').filter(Boolean)];
  }

  const resolved: string[] = [];
  for (const part of segments) {
    if (part === '.') continue;
    if (part === '..') {
      resolved.pop();
    } else {
      resolved.push(part);
    }
  }

  if (resolved.length === 0) return VFS_ROOT_PATH;
  return `${VFS_ROOT_PATH}/${resolved.join('/')}`;
}

function findNodeCaseInsensitive(
  nodes: Record<string, VfsNode>,
  targetPath: string,
): VfsNode | undefined {
  const normalized = normalizeVfsPath(targetPath);
  if (nodes[normalized]) return nodes[normalized];
  const lower = normalized.toLowerCase();
  return Object.values(nodes).find((node) => node.path.toLowerCase() === lower);
}

function formatDirDate(ms: number): string {
  const d = new Date(ms);
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const yyyy = d.getFullYear();
  const rawHours = d.getHours();
  const period = rawHours >= 12 ? 'PM' : 'AM';
  const h12 = rawHours % 12 === 0 ? 12 : rawHours % 12;
  const hh = String(h12).padStart(2, '0');
  const mins = String(d.getMinutes()).padStart(2, '0');
  return `${mm}/${dd}/${yyyy}  ${hh}:${mins} ${period}`;
}

function buildNeofetchOutput(): string {
  const { activeUser, theme } = useSystemStore.getState();
  const openCount = useWindowStore.getState().windows.length;
  const nodeCount = Object.keys(useVfsStore.getState().nodes).length;
  const p = PORTFOLIO.profile;
  const topSkills = PORTFOLIO.skills
    .flatMap((group) => group.items.slice(0, 3))
    .slice(0, 6)
    .join(', ');

  return [
    '  +--------+ +--------+   ' + `${activeUser.toLowerCase()}@${p.systemSpecs.computerName.toLowerCase()}`,
    '  |  RED   | | GREEN  |   ' + '----------------------------------------',
    '  |        | |        |   ' + `Name:      ${p.fullName}`,
    '  +--------+ +--------+   ' + `Role:      ${p.role}`,
    '  +--------+ +--------+   ' + `OS:        ${p.systemSpecs.osEdition}`,
    '  |  BLUE  | | YELLOW |   ' + `Theme:     ${theme}`,
    '  |        | |        |   ' + `Shell:     cmd.exe (VFS ${nodeCount} nodes)`,
    '  +--------+ +--------+   ' + `Windows:   ${openCount} running`,
    '                          ' + `Location:  ${p.location}`,
    '                          ' + `Stack:     ${topSkills}`,
  ].join('\n');
}

export function CmdApp({ window: win }: AppComponentProps): React.ReactElement {
  const closeWindow = useWindowStore((s) => s.closeWindow);
  const openApp = useWindowStore((s) => s.openApp);

  const [cwd, setCwd] = useState<string>(VFS_ROOT_PATH);
  const [entries, setEntries] = useState<ConsoleEntry[]>([
    { id: 1, text: INITIAL_BANNER },
  ]);
  const [inputValue, setInputValue] = useState<string>('');
  const [history, setHistory] = useState<string[]>([]);
  const [historyCursor, setHistoryCursor] = useState<number>(-1);
  const [scheme, setScheme] = useState<ColorScheme>(COLOR_MAP['07']);

  const entryIdRef = useRef<number>(2);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const appendOutput = useCallback((text: string) => {
    const id = entryIdRef.current++;
    setEntries((prev) => [...prev, { id, text }]);
  }, []);

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [entries]);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const focusInputIfNoSelection = useCallback(() => {
    const selection = window.getSelection();
    if (selection && selection.toString().length > 0) return;
    inputRef.current?.focus();
  }, []);

  const executeCommand = useCallback(
    (rawLine: string) => {
      const promptPrefix = `${formatDosPath(cwd)}>`;
      const trimmed = rawLine.trim();

      if (!trimmed) {
        appendOutput(promptPrefix);
        return;
      }

      setHistory((prev) => [...prev, trimmed]);
      setHistoryCursor(-1);

      const firstSpace = trimmed.indexOf(' ');
      const cmd = (firstSpace === -1 ? trimmed : trimmed.slice(0, firstSpace)).toLowerCase();
      const rest = firstSpace === -1 ? '' : trimmed.slice(firstSpace + 1).trim();

      const vfs = useVfsStore.getState();

      if (cmd === 'cls' || cmd === 'clear') {
        setEntries([]);
        return;
      }

      const emit = (body: string) => {
        appendOutput(body ? `${promptPrefix}${trimmed}\n${body}` : `${promptPrefix}${trimmed}`);
      };

      switch (cmd) {
        case 'help': {
          emit(
            [
              'Supported Windows XP Portfolio Commands:',
              '  HELP                 Display this help summary',
              '  DIR / LS [path]      List files and folders in directory',
              '  CD <path>            Change current working directory',
              '  TYPE / CAT <file>    Display contents of a text file',
              '  MKDIR <name>         Create a new directory',
              '  ECHO <txt> > <file>  Write text to a file (or print to console)',
              '  DEL <file>           Move a file to the Recycle Bin',
              '  CLS / CLEAR          Clear the console screen',
              '  WHOAMI               Display active user and developer profile',
              '  VER                  Display Windows XP version string',
              '  NEOFETCH             Display portfolio system summary',
              '  COLOR <code|reset>   Set console colors (0a, 07, 0b, 0e, 1f)',
              '  DATE / TIME          Display current date or time',
              '  START <app|file>     Launch an application (or "start bsod")',
              '  EXIT                 Close Command Prompt',
            ].join('\n'),
          );
          return;
        }

        case 'dir':
        case 'ls': {
          const targetPath = rest ? resolveVfsTarget(cwd, rest) : cwd;
          const folder = findNodeCaseInsensitive(vfs.nodes, targetPath);
          if (!folder || folder.type !== 'folder') {
            emit(`File Not Found: ${formatDosPath(targetPath)}`);
            return;
          }

          const items = vfs.listChildren(folder.path);
          let fileCount = 0;
          let dirCount = 0;
          let totalBytes = 0;

          const lines = [
            ' Volume in drive C has no label.',
            ' Volume Serial Number is XP20-0105',
            '',
            ` Directory of ${formatDosPath(folder.path)}`,
            '',
          ];

          for (const item of items) {
            const stamp = formatDirDate(item.updatedAt);
            if (item.type === 'folder') {
              dirCount += 1;
              lines.push(`${stamp}    <DIR>          ${item.name}`);
            } else {
              fileCount += 1;
              totalBytes += item.size;
              lines.push(`${stamp}    ${String(item.size).padStart(14, ' ')} ${item.name}`);
            }
          }

          lines.push(
            `               ${fileCount} File(s)   ${totalBytes.toLocaleString()} bytes`,
          );
          lines.push(`               ${dirCount} Dir(s)    16,777,216 bytes free`);
          emit(lines.join('\n'));
          return;
        }

        case 'cd': {
          if (!rest) {
            emit(formatDosPath(cwd));
            return;
          }
          const targetPath = resolveVfsTarget(cwd, rest);
          const folder = findNodeCaseInsensitive(vfs.nodes, targetPath);
          if (!folder || folder.type !== 'folder') {
            emit('The system cannot find the path specified.');
            return;
          }
          setCwd(folder.path);
          emit('');
          return;
        }

        case 'type':
        case 'cat': {
          if (!rest) {
            emit('The syntax of the command is incorrect. Usage: type <filename>');
            return;
          }
          const targetPath = resolveVfsTarget(cwd, rest);
          const file = findNodeCaseInsensitive(vfs.nodes, targetPath);
          if (!file) {
            emit('The system cannot find the file specified.');
            return;
          }
          if (file.type === 'folder') {
            emit('Access is denied. Target is a directory.');
            return;
          }
          if (file.mimeType?.startsWith('image/')) {
            emit(`[Binary image file: ${file.name} (${file.size} bytes). Use "start ${file.name}" to view in Paint.]`);
            return;
          }
          emit(file.content ?? '');
          return;
        }

        case 'mkdir':
        case 'md': {
          const folderName = rest.replace(/^["']|["']$/g, '').trim();
          if (!folderName) {
            emit('The syntax of the command is incorrect. Usage: mkdir <foldername>');
            return;
          }
          const targetPath = resolveVfsTarget(cwd, folderName);
          if (findNodeCaseInsensitive(vfs.nodes, targetPath)) {
            emit(`A subdirectory or file ${folderName} already exists.`);
            return;
          }
          const lastSlash = targetPath.lastIndexOf('/');
          const parentPath = lastSlash > 0 ? targetPath.slice(0, lastSlash) : VFS_ROOT_PATH;
          const leafName = lastSlash > 0 ? targetPath.slice(lastSlash + 1) : folderName;
          if (!vfs.nodes[parentPath]) {
            emit('The system cannot find the parent path specified.');
            return;
          }
          vfs.createFolder(parentPath, leafName);
          emit(`Directory created: ${formatDosPath(joinVfsPath(parentPath, leafName))}`);
          return;
        }

        case 'echo': {
          const redirectIdx = rest.indexOf('>');
          if (redirectIdx === -1) {
            emit(rest || 'ECHO is on.');
            return;
          }
          const textPart = rest.slice(0, redirectIdx).trim().replace(/^["']|["']$/g, '');
          const fileArg = rest.slice(redirectIdx + 1).trim().replace(/^["']|["']$/g, '');
          if (!fileArg) {
            emit('The syntax of the command is incorrect. Usage: echo <text> > <filename>');
            return;
          }
          const targetPath = resolveVfsTarget(cwd, fileArg);
          const lastSlash = targetPath.lastIndexOf('/');
          const parentPath = lastSlash > 0 ? targetPath.slice(0, lastSlash) : VFS_ROOT_PATH;
          const fileName = lastSlash > 0 ? targetPath.slice(lastSlash + 1) : fileArg;

          if (!vfs.nodes[parentPath] || vfs.nodes[parentPath].type !== 'folder') {
            emit('The system cannot find the path specified.');
            return;
          }
          vfs.createFile(parentPath, fileName, textPart, 'text/plain');
          emit(`Wrote ${textPart.length} bytes to ${formatDosPath(joinVfsPath(parentPath, fileName))}`);
          return;
        }

        case 'del':
        case 'rm': {
          if (!rest) {
            emit('The syntax of the command is incorrect. Usage: del <filename>');
            return;
          }
          const targetPath = resolveVfsTarget(cwd, rest);
          const target = findNodeCaseInsensitive(vfs.nodes, targetPath);
          if (!target) {
            emit(`Could Not Find ${formatDosPath(targetPath)}`);
            return;
          }
          if (target.readOnly) {
            emit('Access is denied. System folder cannot be deleted.');
            return;
          }
          vfs.deleteNode(target.path);
          emit(`Moved ${target.name} to Recycle Bin.`);
          return;
        }

        case 'whoami': {
          const activeUser = useSystemStore.getState().activeUser;
          emit(
            `${PORTFOLIO.profile.systemSpecs.computerName.toLowerCase()}\\${activeUser.toLowerCase()}\n${PORTFOLIO.profile.fullName} - ${PORTFOLIO.profile.role}`,
          );
          return;
        }

        case 'ver': {
          emit('\nMicrosoft Windows XP [Version 5.1.2600 - Portfolio Edition]');
          return;
        }

        case 'neofetch': {
          emit(buildNeofetchOutput());
          return;
        }

        case 'color': {
          const code = rest.toLowerCase();
          if (!code || code === 'reset') {
            setScheme(COLOR_MAP['07']);
            emit('Console color reset to 07.');
            return;
          }
          const chosen = COLOR_MAP[code];
          if (!chosen) {
            emit('Supported color codes: 07 (default), 0a (green), 0b (cyan), 0e (yellow), 1f (blue/white).');
            return;
          }
          setScheme(chosen);
          emit('');
          return;
        }

        case 'date': {
          const now = new Date();
          emit(`The current date is: ${now.toLocaleDateString('en-US', { weekday: 'short', year: 'numeric', month: '2-digit', day: '2-digit' })}`);
          return;
        }

        case 'time': {
          const now = new Date();
          emit(`The current time is: ${now.toLocaleTimeString('en-US', { hour12: false })}`);
          return;
        }

        case 'start': {
          const targetArg = rest.replace(/^["']|["']$/g, '').trim();
          if (!targetArg) {
            openApp('cmd');
            emit('Launched new Command Prompt window.');
            return;
          }

          const lower = targetArg.toLowerCase();
          if (lower === 'bsod') {
            retroAudio.playError();
            useSystemStore.getState().triggerBsod();
            emit('Triggering kernel exception...');
            return;
          }

          const alias = START_APP_ALIASES[lower];
          if (alias) {
            retroAudio.playClick();
            openApp(alias.appId, alias.params);
            emit(`Started ${targetArg}.`);
            return;
          }

          const vfsTarget = findNodeCaseInsensitive(vfs.nodes, resolveVfsTarget(cwd, targetArg));
          if (vfsTarget) {
            retroAudio.playClick();
            if (vfsTarget.type === 'folder') {
              openApp('explorer', { folderPath: vfsTarget.path });
            } else if (vfsTarget.mimeType?.startsWith('image/') || /\.(png|jpe?g|webp|gif)$/i.test(vfsTarget.name)) {
              openApp('paint', { filePath: vfsTarget.path });
            } else {
              openApp('notepad', { filePath: vfsTarget.path });
            }
            emit(`Opened ${vfsTarget.name}.`);
            return;
          }

          retroAudio.playError();
          emit(`Windows cannot find '${targetArg}'. Try "start notepad", "start mspaint", or "start explorer".`);
          return;
        }

        case 'exit': {
          closeWindow(win.id);
          return;
        }

        default: {
          emit(
            `'${cmd}' is not recognized as an internal or external command,\noperable program or batch file.`,
          );
        }
      }
    },
    [appendOutput, closeWindow, cwd, openApp, win.id],
  );

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLInputElement>) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        const cmdText = inputValue;
        setInputValue('');
        executeCommand(cmdText);
        return;
      }

      if (event.key === 'ArrowUp') {
        event.preventDefault();
        if (history.length === 0) return;
        const nextIdx =
          historyCursor === -1 ? history.length - 1 : Math.max(0, historyCursor - 1);
        setHistoryCursor(nextIdx);
        setInputValue(history[nextIdx] ?? '');
        return;
      }

      if (event.key === 'ArrowDown') {
        event.preventDefault();
        if (historyCursor === -1) return;
        const nextIdx = historyCursor + 1;
        if (nextIdx >= history.length) {
          setHistoryCursor(-1);
          setInputValue('');
        } else {
          setHistoryCursor(nextIdx);
          setInputValue(history[nextIdx] ?? '');
        }
      }
    },
    [executeCommand, history, historyCursor, inputValue],
  );

  return (
    <div
      ref={scrollContainerRef}
      onClick={focusInputIfNoSelection}
      className="xp-scrollbar h-full w-full cursor-text overflow-y-auto p-2.5 text-[13px] leading-[1.45]"
      style={{
        backgroundColor: scheme.bg,
        color: scheme.fg,
        fontFamily: 'var(--font-mono)',
      }}
      aria-label="Command Prompt Console"
    >
      {entries.map((entry) => (
        <pre
          key={entry.id}
          className="m-0 whitespace-pre-wrap break-words font-inherit"
          style={{ fontFamily: 'inherit' }}
        >
          {entry.text}
        </pre>
      ))}

      <div className="mt-0.5 flex items-center">
        <span className="shrink-0 whitespace-pre">{formatDosPath(cwd)}&gt;</span>
        <input
          ref={inputRef}
          type="text"
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          onKeyDown={handleKeyDown}
          spellCheck={false}
          autoComplete="off"
          autoCapitalize="off"
          aria-label="Command input"
          className="min-w-0 flex-1 border-none bg-transparent p-0 text-inherit outline-none"
          style={{
            fontFamily: 'inherit',
            fontSize: 'inherit',
            color: 'inherit',
            caretColor: scheme.fg,
          }}
        />
      </div>
    </div>
  );
}

export default CmdApp;
