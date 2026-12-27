import { APP_REGISTRY } from '@/core/registry';
import type {
  AppId,
  DefaultImageApp,
  DefaultTextApp,
  IconKey,
  VfsMimeType,
  VfsNode,
  WindowParams,
} from '@/types/os';

export interface ResolveAppOptions {
  defaultImageApp?: DefaultImageApp;
  defaultTextApp?: DefaultTextApp;
}

export interface ResolvedFileApp {
  appId: AppId;
  params: WindowParams;
}

export interface OpenWithOption {
  appId: AppId;
  label: string;
  icon: IconKey;
  params: WindowParams;
}

export interface DefaultProgramInfo {
  appId: AppId;
  label: string;
  icon: IconKey;
}

const VIDEO_EXT_REGEX = /\.(mp4|webm|mov|mkv|avi|m4v)$/i;
const IMAGE_EXT_REGEX = /\.(jpg|jpeg|png|webp|gif|bmp|avif|ico)$/i;
const CODE_EXT_REGEX = /\.(html|htm|css|js|mjs|jsx|ts|tsx|json|svg)$/i;
const HTML_EXT_REGEX = /\.(html|htm)$/i;
const RICH_TEXT_EXT_REGEX = /\.(rtf|doc)$/i;
const CV_RICH_NAME_REGEX = /^(cv_resume.*|readme_cv\.rtf)$/i;
const AUDIO_EXT_REGEX = /\.(mp3|wav|ogg|flac|m4a)$/i;
const MARKDOWN_EXT_REGEX = /\.md$/i;
const PLAIN_TEXT_EXT_REGEX = /\.(txt|log|ini|cfg|csv)$/i;
const URL_EXT_REGEX = /\.url$/i;
const EXE_EXT_REGEX = /\.exe$/i;

const EXE_APP_MAP: Readonly<Record<string, { appId: AppId; params?: WindowParams }>> = {
  'vlc.exe': { appId: 'vlc' },
  'code.exe': { appId: 'vscode' },
  'vscode.exe': { appId: 'vscode' },
  'whoami.exe': { appId: 'recap' },
  'recap2026.exe': { appId: 'recap' },
  'winamp.exe': { appId: 'winamp' },
  'mspaint.exe': { appId: 'paint' },
  'notepad.exe': { appId: 'notepad' },
  'wordpad.exe': { appId: 'wordpad' },
  'cmd.exe': { appId: 'cmd' },
  'calc.exe': { appId: 'calculator' },
  'iexplore.exe': { appId: 'ie6', params: { url: 'http://projects.local/' } },
  'winmine.exe': { appId: 'minesweeper' },
  'explorer.exe': { appId: 'explorer', params: { folderPath: 'C:' } },
  'taskmgr.exe': { appId: 'task-manager' },
  'photoviewer.exe': { appId: 'photo-viewer' },
  'sndvol32.exe': { appId: 'volume-mixer' },
  'control.exe': { appId: 'settings' },
};

const APP_DISPLAY_LABELS: Readonly<Record<AppId, string>> = {
  'about-me': 'System Properties',
  explorer: 'Windows Explorer',
  notepad: 'Notepad',
  wordpad: 'WordPad',
  cmd: 'Command Prompt',
  paint: 'MS Paint',
  'photo-viewer': 'Windows Picture and Fax Viewer',
  minesweeper: 'Minesweeper',
  winamp: 'Winamp',
  ie6: 'Internet Explorer 6',
  'display-properties': 'Display Properties',
  'task-manager': 'Task Manager',
  run: 'Run',
  calculator: 'Calculator',
  'volume-mixer': 'Volume Control',
  'network-status': 'Network Status',
  'date-time': 'Date and Time',
  'file-properties': 'Properties',
  'taskbar-properties': 'Taskbar Properties',
  settings: 'Windows Settings',
  recap: 'Who Am I',
  vlc: 'VLC Media Player',
  vscode: 'Visual Studio Code',
};

function normalizePath(rawPath: string): string {
  const unified = rawPath.trim().replace(/\\/g, '/').replace(/\/+/g, '/');
  if (
    unified === '' ||
    unified === '/' ||
    unified.toUpperCase() === 'C:' ||
    unified.toUpperCase() === 'C:/'
  ) {
    return 'C:';
  }
  const withoutTrailing = unified.endsWith('/') ? unified.slice(0, -1) : unified;
  if (/^[a-zA-Z]:/.test(withoutTrailing)) {
    return `C:${withoutTrailing.slice(2)}`;
  }
  return `C:/${withoutTrailing.replace(/^\/+/, '')}`;
}

function extractFileName(pathOrName: string): string {
  const unified = pathOrName.trim().replace(/\\/g, '/');
  const parts = unified.split('/').filter(Boolean);
  return parts[parts.length - 1] ?? unified;
}

function getExtension(name: string): string {
  const dot = name.lastIndexOf('.');
  if (dot <= 0) return '';
  return name.slice(dot + 1).toLowerCase();
}

function isInsideWorkspace(normalizedPath: string): boolean {
  const lower = normalizedPath.toLowerCase();
  return lower === 'c:/workspace' || lower.startsWith('c:/workspace/');
}

function extractWorkspaceProjectSlug(normalizedPath: string): string | null {
  const match = normalizedPath.match(/^C:\/Workspace\/([^/]+)(?:\/|$)/i);
  return match?.[1] ?? null;
}

export function parseShortcutUrl(content?: string): string {
  if (!content) return 'http://projects.local/';
  const match = content.match(/^URL=(.+)$/im);
  if (match && match[1]) {
    return match[1].trim();
  }
  const trimmed = content.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return 'http://projects.local/';
}

function isVideoMatch(name: string, mimeType?: VfsMimeType): boolean {
  return Boolean(VIDEO_EXT_REGEX.test(name) || mimeType?.startsWith('video/'));
}

function isCodeMatch(name: string, mimeType?: VfsMimeType): boolean {
  return Boolean(
    CODE_EXT_REGEX.test(name) ||
      mimeType === 'text/html' ||
      mimeType === 'text/css' ||
      mimeType === 'application/javascript' ||
      mimeType === 'application/json' ||
      mimeType === 'image/svg+xml',
  );
}

function isImageMatch(name: string, mimeType?: VfsMimeType): boolean {
  if (/\.svg$/i.test(name) || mimeType === 'image/svg+xml') {
    return false;
  }
  return Boolean(IMAGE_EXT_REGEX.test(name) || mimeType?.startsWith('image/'));
}

function isRichTextOrCvMatch(name: string, mimeType?: VfsMimeType): boolean {
  return Boolean(
    RICH_TEXT_EXT_REGEX.test(name) ||
      CV_RICH_NAME_REGEX.test(name) ||
      mimeType === 'application/rtf' ||
      mimeType === 'application/msword',
  );
}

function isAudioMatch(name: string, mimeType?: VfsMimeType): boolean {
  return Boolean(AUDIO_EXT_REGEX.test(name) || mimeType?.startsWith('audio/'));
}

function isMarkdownMatch(name: string, mimeType?: VfsMimeType): boolean {
  return Boolean(MARKDOWN_EXT_REGEX.test(name) || mimeType === 'text/markdown');
}

function isPlainTextMatch(name: string, mimeType?: VfsMimeType): boolean {
  return Boolean(
    PLAIN_TEXT_EXT_REGEX.test(name) || mimeType === 'text/plain' || mimeType === 'text/csv',
  );
}

export function resolveExecutableApp(nameOrPath: string): ResolvedFileApp | null {
  const fileName = extractFileName(nameOrPath).toLowerCase();
  if (!EXE_EXT_REGEX.test(fileName)) return null;
  const hit = EXE_APP_MAP[fileName];
  if (!hit) return null;
  return {
    appId: hit.appId,
    params: hit.params ? { ...hit.params } : {},
  };
}

export function resolveAppForFile(
  nodeOrPath: VfsNode | string,
  options?: ResolveAppOptions,
): ResolvedFileApp {
  const defaultImageApp: DefaultImageApp = options?.defaultImageApp ?? 'photo-viewer';
  const defaultTextApp: DefaultTextApp = options?.defaultTextApp ?? 'notepad';

  const isNode = typeof nodeOrPath !== 'string';
  const normalizedPath = normalizePath(isNode ? nodeOrPath.path : nodeOrPath);
  const name = isNode ? nodeOrPath.name : extractFileName(nodeOrPath);
  const mimeType = isNode ? nodeOrPath.mimeType : undefined;
  const content = isNode ? nodeOrPath.content : undefined;
  const targetAppId = isNode ? nodeOrPath.targetAppId : undefined;
  const targetParams = isNode ? nodeOrPath.targetParams : undefined;

  if (isNode && nodeOrPath.type === 'folder') {
    return {
      appId: 'explorer',
      params: { folderPath: normalizedPath },
    };
  }

  if (URL_EXT_REGEX.test(name)) {
    return {
      appId: 'ie6',
      params: { url: parseShortcutUrl(content) },
    };
  }

  if (EXE_EXT_REGEX.test(name)) {
    const exeResolved = resolveExecutableApp(name);
    if (exeResolved) return exeResolved;
  }

  if (isVideoMatch(name, mimeType)) {
    return {
      appId: 'vlc',
      params: {
        ...(targetParams ?? {}),
        filePath: normalizedPath,
      },
    };
  }

  if (isCodeMatch(name, mimeType)) {
    return {
      appId: 'vscode',
      params: { filePath: normalizedPath },
    };
  }

  if (isImageMatch(name, mimeType)) {
    return {
      appId: defaultImageApp,
      params: { filePath: normalizedPath },
    };
  }

  if (isRichTextOrCvMatch(name, mimeType)) {
    return {
      appId: 'wordpad',
      params: { filePath: normalizedPath },
    };
  }

  if (isAudioMatch(name, mimeType)) {
    return {
      appId: 'winamp',
      params: {
        ...(targetParams ?? {}),
        filePath: normalizedPath,
      },
    };
  }

  if (isMarkdownMatch(name, mimeType)) {
    if (isInsideWorkspace(normalizedPath)) {
      return {
        appId: 'vscode',
        params: { filePath: normalizedPath },
      };
    }
    return {
      appId: defaultTextApp,
      params: { filePath: normalizedPath },
    };
  }

  if (isPlainTextMatch(name, mimeType)) {
    return {
      appId: defaultTextApp,
      params: { filePath: normalizedPath },
    };
  }

  if (targetAppId) {
    return {
      appId: targetAppId,
      params: {
        ...(targetParams ?? {}),
        filePath: normalizedPath,
      },
    };
  }

  return {
    appId: defaultTextApp,
    params: { filePath: normalizedPath },
  };
}

export function getFileTypeDescription(
  name: string,
  mimeType?: VfsMimeType,
  nodeType?: 'folder' | 'file',
  path?: string,
): string {
  if (path) {
    const normalized = normalizePath(path);
    if (normalized === 'C:') return 'Local Disk';
    if (normalized === 'C:/Recycle Bin') return 'System Recycle Bin';
  }
  if (nodeType === 'folder') return 'File Folder';

  const ext = getExtension(name);
  switch (ext) {
    case 'mp4':
      return 'MP4 Video File';
    case 'webm':
      return 'WebM Video File';
    case 'mov':
      return 'QuickTime Video File';
    case 'mkv':
      return 'Matroska Video File';
    case 'avi':
      return 'AVI Video File';
    case 'm4v':
      return 'M4V Video File';
    case 'jpg':
    case 'jpeg':
      return 'JPEG Image';
    case 'png':
      return 'PNG Image';
    case 'webp':
      return 'WebP Image';
    case 'gif':
      return 'GIF Image';
    case 'bmp':
      return 'Bitmap Image';
    case 'avif':
      return 'AVIF Image';
    case 'ico':
      return 'Icon File';
    case 'svg':
      return 'SVG Vector Image';
    case 'html':
    case 'htm':
      return 'HTML Document';
    case 'css':
      return 'CSS Stylesheet';
    case 'js':
    case 'mjs':
      return 'JavaScript File';
    case 'jsx':
      return 'JSX Source File';
    case 'ts':
      return 'TypeScript File';
    case 'tsx':
      return 'TSX Source File';
    case 'json':
      return 'JSON File';
    case 'md':
      return 'Markdown Document';
    case 'rtf':
      return 'Rich Text Document';
    case 'doc':
      return 'Word Document';
    case 'mp3':
      return 'MP3 Audio File';
    case 'wav':
      return 'WAV Audio File';
    case 'ogg':
      return 'OGG Audio File';
    case 'flac':
      return 'FLAC Audio File';
    case 'm4a':
      return 'M4A Audio File';
    case 'exe':
      return 'Application';
    case 'url':
      return 'Internet Shortcut';
    case 'log':
      return 'Log File';
    case 'ini':
    case 'cfg':
      return 'Configuration Settings';
    case 'csv':
      return 'CSV File';
    case 'txt':
      return 'Text Document';
    default:
      break;
  }

  if (mimeType?.startsWith('video/')) return 'Video File';
  if (mimeType === 'image/svg+xml') return 'SVG Vector Image';
  if (mimeType?.startsWith('image/')) return 'Image File';
  if (mimeType?.startsWith('audio/')) return 'Audio File';
  if (mimeType === 'text/html') return 'HTML Document';
  if (mimeType === 'text/css') return 'CSS Stylesheet';
  if (mimeType === 'application/javascript') return 'JavaScript File';
  if (mimeType === 'application/json') return 'JSON File';
  if (mimeType === 'text/markdown') return 'Markdown Document';
  if (mimeType === 'application/rtf') return 'Rich Text Document';
  return 'Text Document';
}

function makeOpenWithOption(appId: AppId, params: WindowParams, customLabel?: string): OpenWithOption {
  const def = APP_REGISTRY[appId];
  return {
    appId,
    label: customLabel ?? APP_DISPLAY_LABELS[appId] ?? def.shortTitle,
    icon: def.icon,
    params,
  };
}

export function getOpenWithAppsForFile(
  node: VfsNode,
  options?: ResolveAppOptions,
): OpenWithOption[] {
  if (node.type === 'folder') return [];

  const normalizedPath = normalizePath(node.path);
  const fileParam: WindowParams = { filePath: normalizedPath };

  if (URL_EXT_REGEX.test(node.name)) {
    return [
      makeOpenWithOption('ie6', { url: parseShortcutUrl(node.content) }),
      makeOpenWithOption('notepad', fileParam),
    ];
  }

  if (EXE_EXT_REGEX.test(node.name)) {
    const exeResolved = resolveExecutableApp(node.name);
    if (exeResolved) {
      return [makeOpenWithOption(exeResolved.appId, exeResolved.params)];
    }
  }

  if (isVideoMatch(node.name, node.mimeType)) {
    return [
      makeOpenWithOption('vlc', {
        ...(node.targetParams ?? {}),
        filePath: normalizedPath,
      }),
    ];
  }

  if (isImageMatch(node.name, node.mimeType)) {
    const photoOpt = makeOpenWithOption('photo-viewer', fileParam, 'Photo Viewer');
    const paintOpt = makeOpenWithOption('paint', fileParam, 'MS Paint');
    return options?.defaultImageApp === 'paint'
      ? [paintOpt, photoOpt]
      : [photoOpt, paintOpt];
  }

  if (HTML_EXT_REGEX.test(node.name) || node.mimeType === 'text/html') {
    const list: OpenWithOption[] = [makeOpenWithOption('vscode', fileParam, 'VS Code')];
    const workspaceSlug = extractWorkspaceProjectSlug(normalizedPath);
    if (workspaceSlug) {
      list.push(
        makeOpenWithOption(
          'ie6',
          { url: `http://localhost:5500/${workspaceSlug}/` },
          'IE6 Live Server',
        ),
      );
    }
    list.push(makeOpenWithOption('notepad', fileParam, 'Notepad'));
    return list;
  }

  if (/\.svg$/i.test(node.name) || node.mimeType === 'image/svg+xml') {
    return [
      makeOpenWithOption('vscode', fileParam, 'VS Code'),
      makeOpenWithOption('photo-viewer', fileParam, 'Photo Viewer'),
      makeOpenWithOption('notepad', fileParam, 'Notepad'),
    ];
  }

  if (isCodeMatch(node.name, node.mimeType) || isMarkdownMatch(node.name, node.mimeType)) {
    return [
      makeOpenWithOption('vscode', fileParam, 'VS Code'),
      makeOpenWithOption('notepad', fileParam, 'Notepad'),
    ];
  }

  if (isAudioMatch(node.name, node.mimeType)) {
    return [
      makeOpenWithOption('winamp', fileParam, 'Winamp'),
      makeOpenWithOption('vlc', fileParam, 'VLC Media Player'),
    ];
  }

  if (isRichTextOrCvMatch(node.name, node.mimeType)) {
    return [
      makeOpenWithOption('wordpad', fileParam, 'WordPad'),
      makeOpenWithOption('notepad', fileParam, 'Notepad'),
    ];
  }

  return [
    makeOpenWithOption('notepad', fileParam, 'Notepad'),
    makeOpenWithOption('wordpad', fileParam, 'WordPad'),
    makeOpenWithOption('vscode', fileParam, 'VS Code'),
  ];
}

export function getDefaultProgramInfo(
  node: VfsNode,
  options?: ResolveAppOptions,
): DefaultProgramInfo {
  const resolved = resolveAppForFile(node, options);
  const def = APP_REGISTRY[resolved.appId];
  return {
    appId: resolved.appId,
    label: APP_DISPLAY_LABELS[resolved.appId] ?? def.shortTitle,
    icon: def.icon,
  };
}

export function inferFileIcon(
  name: string,
  type: 'folder' | 'file',
  mimeType?: VfsMimeType,
): IconKey {
  if (type === 'folder') {
    return name === 'Recycle Bin' ? 'recycle-bin' : 'folder';
  }
  if (URL_EXT_REGEX.test(name)) {
    return 'ie6';
  }
  if (EXE_EXT_REGEX.test(name)) {
    const exe = resolveExecutableApp(name);
    if (exe) {
      return APP_REGISTRY[exe.appId].icon;
    }
  }
  if (isVideoMatch(name, mimeType)) {
    return 'vlc';
  }
  if (isCodeMatch(name, mimeType)) {
    return 'vscode';
  }
  if (isImageMatch(name, mimeType)) {
    return 'image-file';
  }
  if (isAudioMatch(name, mimeType)) {
    return 'winamp';
  }
  if (isRichTextOrCvMatch(name, mimeType) || name.toUpperCase().includes('CV')) {
    return 'cv-doc';
  }
  return 'txt-file';
}

export function resolveMimeTypeForFile(fileName: string, browserMime = ''): VfsMimeType {
  const ext = getExtension(fileName);
  switch (ext) {
    case 'mp4':
    case 'm4v':
      return 'video/mp4';
    case 'webm':
      return 'video/webm';
    case 'mov':
      return 'video/quicktime';
    case 'mkv':
      return 'video/x-matroska';
    case 'avi':
      return 'video/x-msvideo';
    case 'mp3':
      return 'audio/mpeg';
    case 'wav':
      return 'audio/wav';
    case 'ogg':
      return 'audio/ogg';
    case 'flac':
      return 'audio/flac';
    case 'm4a':
      return 'audio/mp4';
    case 'html':
    case 'htm':
      return 'text/html';
    case 'css':
      return 'text/css';
    case 'js':
    case 'mjs':
    case 'jsx':
    case 'ts':
    case 'tsx':
      return 'application/javascript';
    case 'json':
      return 'application/json';
    case 'md':
      return 'text/markdown';
    case 'rtf':
      return 'application/rtf';
    case 'doc':
      return 'application/msword';
    case 'csv':
      return 'text/csv';
    case 'png':
      return 'image/png';
    case 'jpg':
    case 'jpeg':
      return 'image/jpeg';
    case 'webp':
      return 'image/webp';
    case 'gif':
      return 'image/gif';
    case 'avif':
      return 'image/avif';
    case 'bmp':
      return 'image/bmp';
    case 'ico':
      return 'image/x-icon';
    case 'svg':
      return 'image/svg+xml';
    default:
      break;
  }

  if (browserMime === 'video/webm') return 'video/webm';
  if (browserMime.startsWith('video/')) return 'video/mp4';
  if (browserMime.startsWith('audio/')) return 'audio/mpeg';
  if (browserMime === 'text/html') return 'text/html';
  if (browserMime === 'text/css') return 'text/css';
  if (browserMime === 'application/javascript' || browserMime === 'text/javascript') {
    return 'application/javascript';
  }
  if (browserMime === 'application/json') return 'application/json';
  if (browserMime === 'image/jpeg') return 'image/jpeg';
  if (browserMime === 'image/png') return 'image/png';
  if (browserMime === 'image/webp') return 'image/webp';
  if (browserMime === 'image/gif') return 'image/gif';
  if (browserMime === 'image/avif') return 'image/avif';
  if (browserMime === 'image/bmp') return 'image/bmp';
  if (browserMime === 'image/svg+xml') return 'image/svg+xml';
  if (browserMime.startsWith('image/')) return 'image/png';
  return 'text/plain';
}

export function getHostImportReadMode(
  fileName: string,
  browserMime = '',
): 'text' | 'dataUrl' | 'video' | null {
  if (VIDEO_EXT_REGEX.test(fileName) || browserMime.startsWith('video/')) {
    return 'video';
  }
  if (AUDIO_EXT_REGEX.test(fileName) || browserMime.startsWith('audio/')) {
    return 'dataUrl';
  }
  if (/\.svg$/i.test(fileName) || browserMime === 'image/svg+xml') {
    return 'text';
  }
  if (IMAGE_EXT_REGEX.test(fileName) || browserMime.startsWith('image/')) {
    return 'dataUrl';
  }
  if (
    CODE_EXT_REGEX.test(fileName) ||
    MARKDOWN_EXT_REGEX.test(fileName) ||
    PLAIN_TEXT_EXT_REGEX.test(fileName) ||
    RICH_TEXT_EXT_REGEX.test(fileName) ||
    URL_EXT_REGEX.test(fileName) ||
    browserMime.startsWith('text/') ||
    browserMime === 'application/json' ||
    browserMime === 'application/javascript'
  ) {
    return 'text';
  }
  return null;
}

export const HOST_IMPORT_ACCEPT_ATTR =
  '.txt,.md,.json,.html,.htm,.css,.js,.mjs,.jsx,.ts,.tsx,.svg,.rtf,.csv,.log,.ini,.cfg,.png,.jpg,.jpeg,.webp,.gif,.avif,.bmp,.ico,.mp4,.webm,.mov,.mkv,.avi,.m4v,.mp3,.wav,.ogg,.flac,.m4a';
