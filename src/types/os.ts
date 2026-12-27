export type AppId =
  | 'about-me'
  | 'explorer'
  | 'notepad'
  | 'wordpad'
  | 'cmd'
  | 'paint'
  | 'photo-viewer'
  | 'minesweeper'
  | 'winamp'
  | 'ie6'
  | 'display-properties'
  | 'task-manager'
  | 'run'
  | 'calculator'
  | 'volume-mixer'
  | 'network-status'
  | 'date-time'
  | 'file-properties'
  | 'taskbar-properties'
  | 'settings'
  | 'recap'
  | 'vlc'
  | 'vscode';

export type IconKey =
  | 'my-computer'
  | 'about-me'
  | 'folder'
  | 'folder-open'
  | 'txt-file'
  | 'image-file'
  | 'recycle-bin'
  | 'cv-doc'
  | 'notepad'
  | 'cmd'
  | 'paint'
  | 'photo-viewer'
  | 'minesweeper'
  | 'winamp'
  | 'ie6'
  | 'calculator'
  | 'display-properties'
  | 'task-manager'
  | 'run'
  | 'xp-flag'
  | 'user-recruiter'
  | 'user-guest'
  | 'log-off'
  | 'turn-off'
  | 'restore-os'
  | 'volume-on'
  | 'volume-muted'
  | 'network'
  | 'warning'
  | 'error'
  | 'info'
  | 'search'
  | 'back'
  | 'forward'
  | 'up'
  | 'network-disconnected'
  | 'volume-mixer'
  | 'clock-calendar'
  | 'show-desktop'
  | 'screen-saver'
  | 'properties'
  | 'bios-chip'
  | 'standby'
  | 'restart'
  | 'history'
  | 'favorites'
  | 'settings'
  | 'recap'
  | 'vlc'
  | 'vscode'
  | 'home'
  | 'gallery'
  | 'downloads'
  | 'music'
  | 'videos'
  | 'hard-drive'
  | 'desktop-folder'
  | 'documents-folder'
  | 'pictures-folder';

export type LunaTheme = 'luna-blue' | 'olive-green' | 'silver';

export type PresetWallpaperId = 'bliss' | 'autumn' | 'starry' | 'teal';

export type WallpaperPosition = 'fill' | 'fit' | 'stretch' | 'center' | 'tile';

export interface CustomWallpaperMeta {
  name?: string;
  width?: number;
  height?: number;
  sizeBytes?: number;
}

export type WallpaperId =
  | PresetWallpaperId
  | `data:image/${string}`
  | `blob:${string}`;

export type BootStage =
  | 'bios'
  | 'bios-setup'
  | 'boot-menu'
  | 'loading'
  | 'login'
  | 'desktop';

export type BootMode = 'normal' | 'safe' | 'safe-cmd';

export type UserAccount = 'Recruiter' | 'Guest';

export type TaskbarEdge = 'bottom' | 'top' | 'left' | 'right';

export type CursorStyle = 'xp' | 'system';

export type DefaultImageApp = 'photo-viewer' | 'paint';

export type DefaultTextApp = 'notepad' | 'wordpad';

export type UiTextScale = 90 | 100 | 110 | 120;

export type ScreenSaverId = 'none' | 'starfield' | 'mystify' | 'marquee';

export type SystemModalId = null | 'turn-off' | 'log-off';

export type ClockFormat = '12h' | '24h';

export interface BiosSettings {
  quickBoot: boolean;
  bootSound: boolean;
  defaultTheme: LunaTheme;
  bootPriority: BootMode;
}

export type VfsClipboard = {
  mode: 'cut' | 'copy';
  paths: string[];
} | null;

export type ContextMenuEntry =
  | {
      type?: 'item';
      id: string;
      label: string;
      shortcut?: string;
      disabled?: boolean;
      checked?: boolean;
      danger?: boolean;
      onSelect: () => void;
    }
  | {
      type: 'separator';
      id: string;
    };

export interface WindowParams {
  filePath?: string;
  folderPath?: string;
  initialPath?: string;
  targetPath?: string;
  url?: string;
  projectId?: string;
  project?: string;
  tab?: string;
  initialContent?: string;
  titleOverride?: string;
  _openSeq?: number;
  [key: string]: unknown;
}

export interface WindowState {
  id: string;
  appId: AppId;
  title: string;
  icon: IconKey;
  x: number;
  y: number;
  width: number;
  height: number;
  minWidth: number;
  minHeight: number;
  zIndex: number;
  isMinimized: boolean;
  isMaximized: boolean;
  resizable: boolean;
  params?: WindowParams;
}

export type VfsNodeType = 'folder' | 'file';

export type VfsMimeType =
  | 'text/plain'
  | 'text/markdown'
  | 'text/html'
  | 'text/css'
  | 'text/csv'
  | 'application/javascript'
  | 'application/json'
  | 'application/rtf'
  | 'application/msword'
  | 'image/png'
  | 'image/jpeg'
  | 'image/webp'
  | 'image/gif'
  | 'image/avif'
  | 'image/bmp'
  | 'image/x-icon'
  | 'image/svg+xml'
  | 'video/mp4'
  | 'video/webm'
  | 'video/quicktime'
  | 'video/x-matroska'
  | 'video/x-msvideo'
  | 'audio/mpeg'
  | 'audio/wav'
  | 'audio/ogg'
  | 'audio/flac'
  | 'audio/mp4'
  | 'application/x-shortcut'
  | 'application/octet-stream';

export interface VfsNode {
  id: string;
  name: string;
  path: string;
  parentPath: string | null;
  type: VfsNodeType;
  content?: string;
  mimeType?: VfsMimeType;
  icon?: IconKey;
  size: number;
  createdAt: number;
  updatedAt: number;
  readOnly?: boolean;
  hidden?: boolean;
  targetAppId?: AppId;
  targetParams?: WindowParams;
  inRecycleBin?: boolean;
  originalParentPath?: string;
  originalName?: string;
}

export interface AppDefinition {
  id: AppId;
  title: string;
  shortTitle: string;
  icon: IconKey;
  defaultWidth: number;
  defaultHeight: number;
  minWidth: number;
  minHeight: number;
  resizable: boolean;
  singleton: boolean;
  showOnDesktop: boolean;
  pinnedInStart: boolean;
  category: 'portfolio' | 'system' | 'accessories' | 'entertainment';
  description: string;
}

export interface DesktopIconItem {
  id: string;
  label: string;
  icon: IconKey;
  appId?: AppId;
  vfsPath?: string;
  params?: WindowParams;
  gridCol?: number;
  gridRow?: number;
}

export type ContextMenuTarget =
  | { kind: 'desktop' }
  | { kind: 'icon'; iconId: string }
  | { kind: 'taskbar' }
  | null;
