export type AppId =
  | 'about-me'
  | 'explorer'
  | 'notepad'
  | 'cmd'
  | 'paint'
  | 'minesweeper'
  | 'winamp'
  | 'ie6'
  | 'display-properties'
  | 'task-manager'
  | 'run'
  | 'calculator';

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
  | 'up';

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

export type BootStage = 'bios' | 'loading' | 'login' | 'desktop';

export type UserAccount = 'Recruiter' | 'Guest';

export interface WindowParams {
  filePath?: string;
  folderPath?: string;
  url?: string;
  projectId?: string;
  tab?: string;
  initialContent?: string;
  titleOverride?: string;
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
  | 'image/png'
  | 'image/jpeg'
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
  targetAppId?: AppId;
  targetParams?: WindowParams;
  inRecycleBin?: boolean;
  originalParentPath?: string;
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
