import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { AppComponentProps } from '@/apps/registryComponents';
import { retroAudio } from '@/core/audio/retroAudio';
import { useGithubStatsStore } from '@/core/github/githubSync';
import { resolveAppForFile, resolveExecutableApp } from '@/core/vfs/fileAssociations';
import { PORTFOLIO } from '@/data/portfolio';
import { useContextMenuStore } from '@/stores/useContextMenuStore';
import { useSystemStore } from '@/stores/useSystemStore';
import {
  joinVfsPath,
  normalizeVfsPath,
  useVfsStore,
  VFS_ROOT_PATH,
} from '@/stores/useVfsStore';
import { useWindowStore } from '@/stores/useWindowStore';
import type { AppId, ContextMenuEntry, VfsNode, WindowParams } from '@/types/os';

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
  sndvol32: { appId: 'volume-mixer' },
  volume: { appId: 'volume-mixer' },
  'ncpa.cpl': { appId: 'network-status' },
  network: { appId: 'network-status' },
  'timedate.cpl': { appId: 'date-time' },
  clock: { appId: 'date-time' },
  taskbar: { appId: 'taskbar-properties' },
  run: { appId: 'run' },
  whoami: { appId: 'recap' },
  'who-am-i': { appId: 'recap' },
  profile: { appId: 'recap' },
  recap: { appId: 'recap' },
  wrapped: { appId: 'recap' },
  vlc: { appId: 'vlc' },
  video: { appId: 'vlc' },
  code: { appId: 'vscode' },
  vscode: { appId: 'vscode' },
};

const COMMAND_HELP: Record<string, string> = {
  dir: 'DIR / LS [path]\n  Lists files and subdirectories in the current or specified directory.',
  ls: 'LS [path]\n  Alias for DIR. Lists files and subdirectories.',
  cd: 'CD <path>\n  Changes the current working directory (supports "..", "C:\\Projects", etc.).',
  type: 'TYPE / CAT <filename>\n  Displays the contents of a text file in the virtual file system.',
  cat: 'CAT <filename>\n  Alias for TYPE. Displays the contents of a text file.',
  mkdir: 'MKDIR <foldername>\n  Creates a new directory inside the virtual file system.',
  tree: 'TREE [path]\n  Graphically displays the folder and file structure of a directory.',
  copy: 'COPY <source> <destination>\n  Copies a file or folder into a destination folder.',
  move: 'MOVE <source> <destination>\n  Moves a file or folder into another folder.',
  ren: 'REN / RENAME <old_path> <new_name>\n  Renames a file or folder in place.',
  rename: 'RENAME <old_path> <new_name>\n  Renames a file or folder in place.',
  attrib: 'ATTRIB [+R|-R|+H|-H] [path]\n  Displays or changes Read-only (R) and Hidden (H) attributes.',
  echo: 'ECHO <text> [> <filename>]\n  Displays a message or writes text into a file.',
  del: 'DEL <filename>\n  Moves a file or folder to the Recycle Bin.',
  cls: 'CLS / CLEAR\n  Clears the console output buffer.',
  whoami: 'WHOAMI\n  Displays the active user account and developer identity.',
  ver: 'VER\n  Displays the Windows XP Portfolio version string.',
  neofetch: 'NEOFETCH\n  Displays ASCII Windows emblem with live OS & portfolio specs.',
  sysinfo: 'SYSINFO / SYSTEMINFO\n  Displays detailed browser runtime, VFS, theme, audio, and network diagnostics.',
  systeminfo: 'SYSTEMINFO\n  Alias for SYSINFO.',
  color: 'COLOR <07|0a|0b|0e|1f|reset>\n  Changes console foreground and background colors.',
  bios: 'BIOS\n  Reboots directly into the interactive Award/Phoenix BIOS Setup Utility.',
  shutdown: 'SHUTDOWN [/r | /s | /l]\n  /r = Restart to BIOS, /s = Power Off, /l = Log Off, (no flags) = Turn Off dialog.',
  start: 'START <app|file|bsod>\n  Launches an OS app or VFS file. In Safe Mode CMD, "start explorer" boots the desktop.',
  exit: 'EXIT\n  Closes this Command Prompt window.',
};

const INITIAL_BANNER = [
  'Microsoft Windows XP [Version 5.1.2600]',
  '(C) Copyright 1985-2001 Microsoft Corp.',
  '',
  'Type "help" to list commands, or "help <command>" for usage details.',
].join('\n');

function splitShellArgs(raw: string): string[] {
  const args: string[] = [];
  const regex = /"([^"]*)"|'([^']*)'|(\S+)/g;
  let match: RegExpExecArray | null = regex.exec(raw);
  while (match !== null) {
    args.push(match[1] ?? match[2] ?? match[3] ?? '');
    match = regex.exec(raw);
  }
  return args;
}

function formatDosPath(vfsPath: string): string {
  const normalized = normalizeVfsPath(vfsPath);
  if (normalized === VFS_ROOT_PATH) return 'C:\\';
  return normalized.replace(/\//g, '\\');
}

function resolveVfsTarget(cwd: string, rawArg: string): string {
  const cleaned = rawArg.trim().replace(/^["']|["']$/g, '');
  if (!cleaned || cleaned === '.') return normalizeVfsPath(cwd);
  if (
    cleaned === '\\' ||
    cleaned === '/' ||
    cleaned.toUpperCase() === 'C:' ||
    cleaned.toUpperCase() === 'C:\\'
  ) {
    return VFS_ROOT_PATH;
  }

  const unified = cleaned.replace(/\\/g, '/');
  let segments: string[];

  if (/^[a-zA-Z]:/.test(unified)) {
    segments = unified.slice(2).split('/').filter(Boolean);
  } else if (unified.startsWith('/')) {
    segments = unified.split('/').filter(Boolean);
  } else {
    const cwdParts =
      normalizeVfsPath(cwd) === VFS_ROOT_PATH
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

function buildTreeLines(
  rootPath: string,
  listChildren: (path: string) => VfsNode[],
): string[] {
  const lines: string[] = [formatDosPath(rootPath)];

  const walk = (folderPath: string, prefix: string) => {
    const kids = listChildren(folderPath);
    kids.forEach((child, idx) => {
      const isLast = idx === kids.length - 1;
      const connector = isLast ? '\\---' : '+---';
      const suffix = child.type === 'folder' ? '/' : '';
      lines.push(`${prefix}${connector}${child.name}${suffix}`);
      if (child.type === 'folder') {
        walk(child.path, `${prefix}${isLast ? '    ' : '|   '}`);
      }
    });
  };

  walk(rootPath, '');
  return lines;
}

function buildNeofetchOutput(): string {
  const { activeUser, theme, bootMode } = useSystemStore.getState();
  const openCount = useWindowStore.getState().windows.length;
  const nodeCount = Object.keys(useVfsStore.getState().nodes).length;
  const gh = useGithubStatsStore.getState();
  const p = PORTFOLIO.profile;
  const topSkills = PORTFOLIO.skills
    .flatMap((group) => group.items.slice(0, 3))
    .slice(0, 6)
    .join(', ');
  const githubLine = gh.user
    ? `@${gh.user.login} (${gh.user.publicRepos} repos, ${gh.user.followers} followers, ${gh.status})`
    : `@Levertize (offline snapshot)`;

  return [
    '  +--------+ +--------+   ' +
      `${activeUser.toLowerCase()}@${p.systemSpecs.computerName.toLowerCase()}`,
    '  |  RED   | | GREEN  |   ' + '----------------------------------------',
    '  |        | |        |   ' + `Name:      ${p.fullName}`,
    '  +--------+ +--------+   ' + `Role:      ${p.role}`,
    '  +--------+ +--------+   ' + `OS:        ${p.systemSpecs.osEdition}`,
    '  |  BLUE  | | YELLOW |   ' + `Theme:     ${theme} (${bootMode})`,
    '  |        | |        |   ' + `Shell:     cmd.exe (VFS ${nodeCount} nodes)`,
    '  +--------+ +--------+   ' + `Windows:   ${openCount} running`,
    '                          ' + `GitHub:    ${githubLine}`,
    '                          ' + `Location:  ${p.location}`,
    '                          ' + `Stack:     ${topSkills}`,
  ].join('\n');
}

function buildSysInfoOutput(): string {
  const sys = useSystemStore.getState();
  const vfs = useVfsStore.getState();
  const winCount = useWindowStore.getState().windows.length;
  const stats = vfs.getFolderStats(VFS_ROOT_PATH);
  const cores = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 4 : 4;
  const online = typeof navigator !== 'undefined' ? navigator.onLine && sys.networkEnabled : true;
  const viewport =
    typeof window !== 'undefined' ? `${window.innerWidth}x${window.innerHeight}` : '1440x900';

  return [
    `Host Name:                 ${PORTFOLIO.profile.systemSpecs.computerName}`,
    `OS Name:                   ${PORTFOLIO.profile.systemSpecs.osEdition}`,
    `OS Version:                5.1.2600 Service Pack 3 Build 2600`,
    `Registered Owner:          ${PORTFOLIO.profile.fullName}`,
    `Active User:               ${sys.activeUser}`,
    `Boot Mode:                 ${sys.bootMode}`,
    `Luna Visual Style:         ${sys.theme}`,
    `Cursor Pack:               ${sys.cursorStyle}`,
    `Taskbar Dock Edge:         ${sys.taskbarEdge} (${sys.taskbarLocked ? 'Locked' : 'Unlocked'})`,
    `Display Resolution:        ${viewport}`,
    `Logical Processors:        ${cores} core(s)`,
    `Virtual File System:       ${stats.fileCount} File(s), ${stats.folderCount} Folder(s), ${stats.totalBytes.toLocaleString()} bytes`,
    `Open GUI Windows:          ${winCount}`,
    `Audio Channels:            Master ${Math.round(sys.volume * 100)}% | System ${Math.round(sys.systemVolume * 100)}% | Winamp ${Math.round(sys.winampVolume * 100)}%`,
    `Network Adapter:           ${online ? 'Connected (100.0 Mbps)' : 'Disconnected'}`,
  ].join('\n');
}

export function CmdApp({ window: win }: AppComponentProps): React.ReactElement {
  const closeWindow = useWindowStore((s) => s.closeWindow);
  const openApp = useWindowStore((s) => s.openApp);
  const endAllProcesses = useWindowStore((s) => s.endAllProcesses);
  const openContextMenu = useContextMenuStore((s) => s.openMenu);

  const [cwd, setCwd] = useState<string>(VFS_ROOT_PATH);
  const [entries, setEntries] = useState<ConsoleEntry[]>([{ id: 1, text: INITIAL_BANNER }]);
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
      const sys = useSystemStore.getState();

      if (cmd === 'cls' || cmd === 'clear') {
        setEntries([]);
        return;
      }

      const emit = (body: string) => {
        appendOutput(body ? `${promptPrefix}${trimmed}\n${body}` : `${promptPrefix}${trimmed}`);
      };

      switch (cmd) {
        case 'help': {
          if (rest) {
            const topic = rest.toLowerCase();
            emit(
              COMMAND_HELP[topic] ??
                `No detailed help available for '${rest}'. Type "help" for all commands.`,
            );
            return;
          }
          emit(
            [
              'Supported Windows XP Portfolio Commands:',
              '  HELP [cmd]           Display help summary or command usage',
              '  DIR / LS [path]      List files and folders in directory',
              '  TREE [path]          Display graphical directory tree',
              '  CD <path>            Change current working directory',
              '  TYPE / CAT <file>    Display contents of a text file',
              '  MKDIR <name>         Create a new directory',
              '  COPY <src> <dst>     Copy a file or folder into a folder',
              '  MOVE <src> <dst>     Move a file or folder into a folder',
              '  REN / RENAME <a b>   Rename a file or folder',
              '  ATTRIB [flags] [p]   Display or modify Read-only/Hidden attributes',
              '  ECHO <txt> > <file>  Write text to a file (or print to console)',
              '  DEL <file>           Move a file to the Recycle Bin',
              '  CLS / CLEAR          Clear the console screen',
              '  WHOAMI / VER         Display user identity or OS version',
              '  NEOFETCH / SYSINFO   Display system specs and live diagnostics',
              '  COLOR <code|reset>   Set console colors (0a, 07, 0b, 0e, 1f)',
              '  DATE / TIME          Display current date or time',
              '  BIOS                 Reboot into Award/Phoenix BIOS Setup',
              '  SHUTDOWN [/r|/s|/l]  Restart, power off, log off, or open dialog',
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

        case 'tree': {
          const targetPath = rest ? resolveVfsTarget(cwd, rest) : cwd;
          const folder = findNodeCaseInsensitive(vfs.nodes, targetPath);
          if (!folder || folder.type !== 'folder') {
            emit(`Invalid path - ${formatDosPath(targetPath)}`);
            return;
          }
          emit(buildTreeLines(folder.path, vfs.listChildren).join('\n'));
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
          if (
            file.mimeType?.startsWith('image/') ||
            file.mimeType?.startsWith('video/') ||
            file.mimeType?.startsWith('audio/')
          ) {
            emit(
              `[Binary media file: ${file.name} (${file.size} bytes). Use "start ${file.name}" to open it.]`,
            );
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

        case 'copy': {
          const args = splitShellArgs(rest);
          if (args.length < 2) {
            emit('The syntax of the command is incorrect. Usage: copy <source> <destination>');
            return;
          }
          const srcNode = findNodeCaseInsensitive(vfs.nodes, resolveVfsTarget(cwd, args[0]));
          if (!srcNode) {
            emit('The system cannot find the file specified.');
            return;
          }
          const dstTarget = resolveVfsTarget(cwd, args[1]);
          const dstExisting = findNodeCaseInsensitive(vfs.nodes, dstTarget);
          if (dstExisting && dstExisting.type === 'folder') {
            const copied = vfs.copyNode(srcNode.path, dstExisting.path);
            emit(copied ? `        1 item(s) copied to ${formatDosPath(copied.path)}.` : 'Copy failed.');
            return;
          }
          if (srcNode.type === 'file') {
            const lastSlash = dstTarget.lastIndexOf('/');
            const parentPath = lastSlash > 0 ? dstTarget.slice(0, lastSlash) : cwd;
            const fileName = lastSlash > 0 ? dstTarget.slice(lastSlash + 1) : args[1];
            const parentFolder = findNodeCaseInsensitive(vfs.nodes, parentPath);
            if (!parentFolder || parentFolder.type !== 'folder') {
              emit('The system cannot find the path specified.');
              return;
            }
            const created = vfs.createFile(
              parentFolder.path,
              fileName,
              srcNode.content ?? '',
              srcNode.mimeType ?? 'text/plain',
            );
            emit(`        1 file(s) copied to ${formatDosPath(created.path)}.`);
            return;
          }
          emit('Destination folder not found.');
          return;
        }

        case 'move': {
          const args = splitShellArgs(rest);
          if (args.length < 2) {
            emit('The syntax of the command is incorrect. Usage: move <source> <destination>');
            return;
          }
          const srcNode = findNodeCaseInsensitive(vfs.nodes, resolveVfsTarget(cwd, args[0]));
          if (!srcNode) {
            emit('The system cannot find the file specified.');
            return;
          }
          const dstTarget = resolveVfsTarget(cwd, args[1]);
          const dstFolder = findNodeCaseInsensitive(vfs.nodes, dstTarget);
          if (!dstFolder || dstFolder.type !== 'folder') {
            emit('Destination folder not found.');
            return;
          }
          const moved = vfs.moveNode(srcNode.path, dstFolder.path);
          emit(moved ? `        1 item(s) moved to ${formatDosPath(moved.path)}.` : 'Access is denied or invalid move.');
          return;
        }

        case 'ren':
        case 'rename': {
          const args = splitShellArgs(rest);
          if (args.length < 2) {
            emit('The syntax of the command is incorrect. Usage: ren <old_name> <new_name>');
            return;
          }
          const srcNode = findNodeCaseInsensitive(vfs.nodes, resolveVfsTarget(cwd, args[0]));
          if (!srcNode) {
            emit('The system cannot find the file specified.');
            return;
          }
          const renamed = vfs.renameNode(srcNode.path, args[1]);
          emit(
            renamed
              ? `Renamed to ${renamed.name}.`
              : 'Access is denied or a duplicate file name already exists.',
          );
          return;
        }

        case 'attrib': {
          const args = splitShellArgs(rest);
          let readOnlyPatch: boolean | undefined;
          let hiddenPatch: boolean | undefined;
          let pathArg: string | null = null;

          for (const token of args) {
            const lower = token.toLowerCase();
            if (lower === '+r') readOnlyPatch = true;
            else if (lower === '-r') readOnlyPatch = false;
            else if (lower === '+h') hiddenPatch = true;
            else if (lower === '-h') hiddenPatch = false;
            else pathArg = token;
          }

          if (pathArg) {
            const target = findNodeCaseInsensitive(vfs.nodes, resolveVfsTarget(cwd, pathArg));
            if (!target) {
              emit(`File not found - ${pathArg}`);
              return;
            }
            if (readOnlyPatch !== undefined || hiddenPatch !== undefined) {
              vfs.updateNodeAttributes(target.path, {
                readOnly: readOnlyPatch,
                hidden: hiddenPatch,
              });
            }
            const refreshed = useVfsStore.getState().getNode(target.path) ?? target;
            const flags = `${refreshed.readOnly ? 'R' : ' '} ${refreshed.hidden ? 'H' : ' '}`;
            emit(`${flags}       ${formatDosPath(refreshed.path)}`);
            return;
          }

          const items = vfs.listChildren(cwd);
          const lines = items.map(
            (item) => `${item.readOnly ? 'R' : ' '} ${item.hidden ? 'H' : ' '}       ${formatDosPath(item.path)}`,
          );
          emit(lines.length > 0 ? lines.join('\n') : 'No files in current directory.');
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
          emit(
            `Wrote ${textPart.length} bytes to ${formatDosPath(joinVfsPath(parentPath, fileName))}`,
          );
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
            emit('Access is denied. Protected or read-only item cannot be deleted.');
            return;
          }
          vfs.deleteNode(target.path);
          emit(`Moved ${target.name} to Recycle Bin.`);
          return;
        }

        case 'whoami': {
          emit(
            `${PORTFOLIO.profile.systemSpecs.computerName.toLowerCase()}\\${sys.activeUser.toLowerCase()}\n${PORTFOLIO.profile.fullName} - ${PORTFOLIO.profile.role}`,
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

        case 'sysinfo':
        case 'systeminfo': {
          emit(buildSysInfoOutput());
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
            emit(
              'Supported color codes: 07 (default), 0a (green), 0b (cyan), 0e (yellow), 1f (blue/white).',
            );
            return;
          }
          setScheme(chosen);
          emit('');
          return;
        }

        case 'date': {
          const now = new Date();
          emit(
            `The current date is: ${now.toLocaleDateString('en-US', {
              weekday: 'short',
              year: 'numeric',
              month: '2-digit',
              day: '2-digit',
            })}`,
          );
          return;
        }

        case 'time': {
          const now = new Date();
          emit(`The current time is: ${now.toLocaleTimeString('en-US', { hour12: false })}`);
          return;
        }

        case 'bios': {
          retroAudio.playBeep();
          emit('Rebooting into Award/Phoenix BIOS Setup Utility...');
          sys.setBootStage('bios-setup');
          return;
        }

        case 'shutdown': {
          const flag = rest.toLowerCase();
          if (flag === '/r' || flag === '-r') {
            retroAudio.playShutdown();
            endAllProcesses();
            sys.setBootStage('bios');
            return;
          }
          if (flag === '/s' || flag === '-s') {
            retroAudio.playShutdown();
            endAllProcesses();
            sys.setPoweredOff(true);
            return;
          }
          if (flag === '/l' || flag === '-l') {
            retroAudio.playShutdown();
            endAllProcesses();
            sys.logOut();
            return;
          }
          retroAudio.playClick();
          sys.setActiveModal('turn-off');
          emit('Opened Turn Off Computer dialog.');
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
            sys.triggerBsod();
            emit('Triggering kernel exception...');
            return;
          }

          if (lower === 'explorer' && sys.bootMode === 'safe-cmd') {
            retroAudio.playClick();
            sys.setBootMode('normal');
            sys.setBootStage('desktop');
            openApp('explorer', { folderPath: VFS_ROOT_PATH });
            emit('Exiting Safe Mode Command Prompt and starting Windows Explorer...');
            return;
          }

          const alias = START_APP_ALIASES[lower];
          if (alias) {
            retroAudio.playClick();
            openApp(alias.appId, alias.params);
            emit(`Started ${targetArg}.`);
            return;
          }

          const exeResolved = resolveExecutableApp(targetArg);
          if (exeResolved) {
            retroAudio.playClick();
            openApp(exeResolved.appId, exeResolved.params);
            emit(`Started ${targetArg}.`);
            return;
          }

          const vfsTarget = findNodeCaseInsensitive(vfs.nodes, resolveVfsTarget(cwd, targetArg));
          if (vfsTarget) {
            retroAudio.playClick();
            const resolved = resolveAppForFile(vfsTarget, {
              defaultImageApp: sys.defaultImageApp,
              defaultTextApp: sys.defaultTextApp,
            });
            openApp(resolved.appId, resolved.params);
            emit(`Opened ${vfsTarget.name}.`);
            return;
          }

          retroAudio.playError();
          emit(
            `Windows cannot find '${targetArg}'. Try "start notepad", "start mspaint", or "start explorer".`,
          );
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
    [appendOutput, closeWindow, cwd, endAllProcesses, openApp, win.id],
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

  const handleConsoleContextMenu = useCallback(
    (event: React.MouseEvent<HTMLDivElement>) => {
      if (event.shiftKey) return;
      event.preventDefault();
      event.stopPropagation();

      const selectedText = window.getSelection()?.toString() ?? '';

      const menuEntries: ContextMenuEntry[] = [
        {
          id: 'cmd-copy',
          label: 'Copy Selection',
          disabled: selectedText.length === 0,
          onSelect: () => {
            if (!selectedText) return;
            void navigator.clipboard?.writeText(selectedText);
          },
        },
        {
          id: 'cmd-paste',
          label: 'Paste',
          onSelect: () => {
            void navigator.clipboard
              ?.readText()
              .then((clip) => {
                if (clip) {
                  setInputValue((prev) => `${prev}${clip.replace(/[\r\n]+/g, ' ')}`);
                  inputRef.current?.focus();
                }
              })
              .catch(() => {
                // Ignore clipboard denial.
              });
          },
        },
        {
          id: 'cmd-select-all',
          label: 'Select All',
          onSelect: () => {
            const container = scrollContainerRef.current;
            if (!container) return;
            const range = document.createRange();
            range.selectNodeContents(container);
            const sel = window.getSelection();
            sel?.removeAllRanges();
            sel?.addRange(range);
          },
        },
        { type: 'separator', id: 'cmd-sep-1' },
        {
          id: 'cmd-clear',
          label: 'Clear Screen',
          onSelect: () => {
            setEntries([]);
            inputRef.current?.focus();
          },
        },
      ];

      openContextMenu(event.clientX, event.clientY, menuEntries);
    },
    [openContextMenu],
  );

  return (
    <div
      ref={scrollContainerRef}
      data-xp-context="app-handled"
      onClick={focusInputIfNoSelection}
      onContextMenu={handleConsoleContextMenu}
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
