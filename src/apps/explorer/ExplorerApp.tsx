import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAutoAnimate } from '@formkit/auto-animate/react';
import type { AppComponentProps } from '@/apps/registryComponents';
import { XpIcon } from '@/components/icons/XpIcons';
import { AppMenuBar, type MenuConfig } from '@/components/window/AppMenuBar';
import { retroAudio } from '@/core/audio/retroAudio';
import {
  getFileTypeDescription,
  getOpenWithAppsForFile,
  HOST_IMPORT_ACCEPT_ATTR,
  resolveAppForFile,
} from '@/core/vfs/fileAssociations';
import { useContextMenuStore } from '@/stores/useContextMenuStore';
import { useSystemStore } from '@/stores/useSystemStore';
import {
  joinVfsPath,
  normalizeVfsPath,
  useVfsStore,
  VFS_DESKTOP_PATH,
  VFS_DOCUMENTS_PATH,
  VFS_DOWNLOADS_PATH,
  VFS_MUSIC_PATH,
  VFS_PICTURES_PATH,
  VFS_RECYCLE_PATH,
  VFS_ROOT_PATH,
  VFS_VIDEOS_PATH,
} from '@/stores/useVfsStore';
import { useWindowStore } from '@/stores/useWindowStore';
import type { AppId, ContextMenuEntry, IconKey, VfsNode, WindowParams } from '@/types/os';
import {
  GalleryView,
  HomeView,
  NetworkView,
  PINNED_QUICK_ACCESS,
  ThisPcView,
  VIRTUAL_GALLERY_PATH,
  VIRTUAL_HOME_PATH,
  VIRTUAL_NETWORK_PATH,
  VIRTUAL_THIS_PC_PATH,
} from './ExplorerSpecialViews';

type ViewMode = 'icons' | 'details';

const EXPLORER_HISTORY_STORAGE_KEY = 'xp-retro-os:explorer-history';
const MAX_PERSISTED_HISTORY = 40;
const VFS_DRAG_MIME = 'application/x-xp-vfs-path';
const NARROW_EXPLORER_BREAKPOINT = 560;
const DEFAULT_SIDEBAR_WIDTH = 212;
const MIN_SIDEBAR_WIDTH = 168;
const MAX_SIDEBAR_WIDTH = 300;

function isVirtualExplorerPath(path: string): boolean {
  return path.startsWith('virtual://');
}

function normalizeExplorerTarget(rawInput: string): string {
  const trimmed = rawInput.trim();
  const lower = trimmed.toLowerCase();
  if (lower === 'home' || lower === VIRTUAL_HOME_PATH) return VIRTUAL_HOME_PATH;
  if (lower === 'gallery' || lower === VIRTUAL_GALLERY_PATH) return VIRTUAL_GALLERY_PATH;
  if (
    lower === 'this pc' ||
    lower === 'my computer' ||
    lower === 'computer' ||
    lower === VIRTUAL_THIS_PC_PATH
  ) {
    return VIRTUAL_THIS_PC_PATH;
  }
  if (
    lower === 'network' ||
    lower === 'my network places' ||
    lower === VIRTUAL_NETWORK_PATH
  ) {
    return VIRTUAL_NETWORK_PATH;
  }
  return normalizeVfsPath(trimmed);
}

function formatDosAddress(path: string): string {
  if (path === VIRTUAL_HOME_PATH) return 'Home';
  if (path === VIRTUAL_GALLERY_PATH) return 'Gallery';
  if (path === VIRTUAL_THIS_PC_PATH) return 'This PC';
  if (path === VIRTUAL_NETWORK_PATH) return 'Network';
  const normalized = normalizeVfsPath(path);
  if (normalized === VFS_ROOT_PATH) return 'C:\\';
  return normalized.replace(/\//g, '\\');
}

function getExplorerWindowTitle(path: string, nodes: Record<string, VfsNode>): string {
  if (path === VIRTUAL_HOME_PATH) return 'Home';
  if (path === VIRTUAL_GALLERY_PATH) return 'Gallery';
  if (path === VIRTUAL_THIS_PC_PATH) return 'This PC';
  if (path === VIRTUAL_NETWORK_PATH) return 'Network';
  if (path === VFS_ROOT_PATH) return 'Local Disk (C:)';
  return nodes[path]?.name ?? 'Windows Explorer';
}

function getAddressIcon(path: string, nodes: Record<string, VfsNode>): IconKey {
  if (path === VIRTUAL_HOME_PATH) return 'home';
  if (path === VIRTUAL_GALLERY_PATH) return 'gallery';
  if (path === VIRTUAL_THIS_PC_PATH) return 'my-computer';
  if (path === VIRTUAL_NETWORK_PATH) return 'network';
  if (path === VFS_ROOT_PATH) return 'hard-drive';
  if (path === VFS_RECYCLE_PATH) return 'recycle-bin';
  if (path === VFS_DESKTOP_PATH) return 'desktop-folder';
  if (path === VFS_DOWNLOADS_PATH) return 'downloads';
  if (path === VFS_DOCUMENTS_PATH) return 'documents-folder';
  if (path === VFS_PICTURES_PATH) return 'pictures-folder';
  if (path === VFS_MUSIC_PATH) return 'music';
  if (path === VFS_VIDEOS_PATH) return 'videos';
  return nodes[path]?.icon ?? 'folder-open';
}

function getSidebarFolderIcon(node: VfsNode): IconKey {
  if (node.path === VFS_ROOT_PATH) return 'hard-drive';
  if (node.path === VFS_DESKTOP_PATH) return 'desktop-folder';
  if (node.path === VFS_DOWNLOADS_PATH) return 'downloads';
  if (node.path === VFS_DOCUMENTS_PATH) return 'documents-folder';
  if (node.path === VFS_PICTURES_PATH) return 'pictures-folder';
  if (node.path === VFS_MUSIC_PATH) return 'music';
  if (node.path === VFS_VIDEOS_PATH) return 'videos';
  if (node.path === VFS_RECYCLE_PATH) return 'recycle-bin';
  return node.icon ?? 'folder';
}

function formatBytesShort(bytes: number): string {
  if (bytes < 1024) return `${bytes} bytes`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatFileSize(node: VfsNode): string {
  if (node.type === 'folder') return '';
  return formatBytesShort(node.size);
}

function describeNodeType(node: VfsNode): string {
  return getFileTypeDescription(node.name, node.mimeType, node.type, node.path);
}

function formatTimestamp(ms: number): string {
  const d = new Date(ms);
  const datePart = d.toLocaleDateString('en-US', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const timePart = d.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
  return `${datePart} ${timePart}`;
}

function getUniqueChildName(
  parentPath: string,
  baseName: string,
  ext: string,
  nodes: Record<string, VfsNode>,
): string {
  const first = `${baseName}${ext}`;
  if (!nodes[joinVfsPath(parentPath, first)]) return first;
  let n = 2;
  while (n < 1000) {
    const candidate = `${baseName} (${n})${ext}`;
    if (!nodes[joinVfsPath(parentPath, candidate)]) return candidate;
    n += 1;
  }
  return `${baseName} (${Date.now()})${ext}`;
}

function hasHostFiles(dataTransfer: DataTransfer | null): boolean {
  if (!dataTransfer) return false;
  return Array.from(dataTransfer.types).includes('Files');
}

function hasInternalVfsDrag(dataTransfer: DataTransfer | null): boolean {
  if (!dataTransfer) return false;
  return Array.from(dataTransfer.types).includes(VFS_DRAG_MIME);
}

function readPersistedHistory(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(EXPLORER_HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (Array.isArray(parsed)) {
      return parsed
        .filter((p): p is string => typeof p === 'string' && p.trim().length > 0)
        .slice(0, MAX_PERSISTED_HISTORY);
    }
  } catch {
    // Ignore storage errors.
  }
  return [];
}

function writePersistedHistory(paths: string[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      EXPLORER_HISTORY_STORAGE_KEY,
      JSON.stringify(paths.slice(0, MAX_PERSISTED_HISTORY)),
    );
  } catch {
    // Ignore storage quota errors.
  }
}

function TreeChevronIcon({ expanded }: { expanded: boolean }): React.ReactElement {
  return (
    <svg
      width="10"
      height="10"
      viewBox="0 0 10 10"
      aria-hidden="true"
      className="shrink-0"
    >
      {expanded ? (
        <path d="M2 3.2L5 6.8L8 3.2Z" fill="currentColor" />
      ) : (
        <path d="M3.2 2L6.8 5L3.2 8Z" fill="currentColor" />
      )}
    </svg>
  );
}

function PinGlyph({ active }: { active: boolean }): React.ReactElement {
  return (
    <svg
      width="11"
      height="11"
      viewBox="0 0 14 14"
      aria-hidden="true"
      className={`shrink-0 ${active ? 'text-[#215DC6]' : 'text-[#8B93A3]'}`}
    >
      <path
        d="M8.7 1.8L12.2 5.3L10.8 6.7L9.8 6.2L7.3 8.7L7.7 10.3L6.6 11.4L4.7 9.5L2 12.2L1.8 12L4.5 9.3L2.6 7.4L3.7 6.3L5.3 6.7L7.8 4.2L7.3 3.2L8.7 1.8Z"
        fill="currentColor"
      />
    </svg>
  );
}

export function ExplorerApp({ window: win }: AppComponentProps): React.ReactElement {
  const nodes = useVfsStore((s) => s.nodes);
  const clipboard = useVfsStore((s) => s.clipboard);
  const createFile = useVfsStore((s) => s.createFile);
  const createFolder = useVfsStore((s) => s.createFolder);
  const renameNode = useVfsStore((s) => s.renameNode);
  const moveNode = useVfsStore((s) => s.moveNode);
  const setClipboard = useVfsStore((s) => s.setClipboard);
  const pasteClipboard = useVfsStore((s) => s.pasteClipboard);
  const deleteNode = useVfsStore((s) => s.deleteNode);
  const restoreFromRecycleBin = useVfsStore((s) => s.restoreFromRecycleBin);
  const restoreAllFromRecycleBin = useVfsStore((s) => s.restoreAllFromRecycleBin);
  const emptyRecycleBin = useVfsStore((s) => s.emptyRecycleBin);
  const importHostFiles = useVfsStore((s) => s.importHostFiles);

  const openApp = useWindowStore((s) => s.openApp);
  const closeWindow = useWindowStore((s) => s.closeWindow);
  const updateWindowTitle = useWindowStore((s) => s.updateWindowTitle);
  const openContextMenu = useContextMenuStore((s) => s.openMenu);

  const rawParamPath =
    (typeof win.params?.initialPath === 'string' && win.params.initialPath) ||
    (typeof win.params?.folderPath === 'string' && win.params.folderPath) ||
    '';

  const resolvedStartPath = useMemo(() => {
    if (!rawParamPath) return VIRTUAL_THIS_PC_PATH;
    const normalized = normalizeExplorerTarget(rawParamPath);
    if (isVirtualExplorerPath(normalized)) return normalized;
    const existing = useVfsStore.getState().nodes[normalized];
    if (existing && existing.type === 'folder') return normalized;
    return VIRTUAL_THIS_PC_PATH;
  }, [rawParamPath]);

  const [navState, setNavState] = useState<{ stack: string[]; index: number }>(() => ({
    stack: [resolvedStartPath],
    index: 0,
  }));
  const currentPath = navState.stack[navState.index] ?? VIRTUAL_THIS_PC_PATH;
  const isVirtualView = isVirtualExplorerPath(currentPath);

  const [persistedHistory, setPersistedHistory] = useState<string[]>(() => {
    const initial = readPersistedHistory();
    if (!initial.includes(resolvedStartPath)) {
      const merged = [resolvedStartPath, ...initial].slice(0, MAX_PERSISTED_HISTORY);
      writePersistedHistory(merged);
      return merged;
    }
    return initial;
  });

  // Tree expansion state: This PC expanded by default so Local Disk (C:) is immediately visible
  const [expandedTreePaths, setExpandedTreePaths] = useState<Set<string>>(
    () => new Set([VIRTUAL_THIS_PC_PATH]),
  );

  // Responsive sidebar & resize state
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [isNarrow, setIsNarrow] = useState<boolean>(false);
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState<boolean>(true);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState<boolean>(false);
  const [sidebarWidth, setSidebarWidth] = useState<number>(DEFAULT_SIDEBAR_WIDTH);

  const [addressInput, setAddressInput] = useState<string>(() => formatDosAddress(currentPath));
  const [addressDropdownOpen, setAddressDropdownOpen] = useState<boolean>(false);
  const [navHistoryDropdownOpen, setNavHistoryDropdownOpen] = useState<boolean>(false);
  const [viewMode, setViewMode] = useState<ViewMode>('icons');
  const [selectedPaths, setSelectedPaths] = useState<string[]>([]);
  const [renamingPath, setRenamingPath] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState<string>('');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [showAboutDialog, setShowAboutDialog] = useState<boolean>(false);
  const [isDragOver, setIsDragOver] = useState<boolean>(false);
  const [dropTargetPath, setDropTargetPath] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const uploadTargetOverrideRef = useRef<string | null>(null);
  const renameInputRef = useRef<HTMLInputElement | null>(null);
  const dragCounterRef = useRef<number>(0);

  const [iconGridRef] = useAutoAnimate<HTMLDivElement>({
    duration: 130,
    easing: 'ease-out',
  });
  const [detailsListRef] = useAutoAnimate<HTMLTableSectionElement>({
    duration: 130,
    easing: 'ease-out',
  });

  // Track Explorer container width for responsive sidebar collapse (<560px)
  useEffect(() => {
    const el = rootRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const updateWidth = (width: number) => {
      const narrow = width > 0 && width < NARROW_EXPLORER_BREAKPOINT;
      setIsNarrow(narrow);
      if (!narrow) {
        setMobileDrawerOpen(false);
      }
    };
    updateWidth(el.getBoundingClientRect().width);
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        updateWidth(entry.contentRect.width);
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const isSidebarVisible = isNarrow ? mobileDrawerOpen : desktopSidebarOpen;

  const toggleSidebar = useCallback(() => {
    retroAudio.playClick();
    if (isNarrow) {
      setMobileDrawerOpen((prev) => !prev);
    } else {
      setDesktopSidebarOpen((prev) => !prev);
    }
  }, [isNarrow]);

  const handleStartSidebarResize = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (isNarrow) return;
      event.preventDefault();
      const startX = event.clientX;
      const startW = sidebarWidth;

      const onMove = (moveEvent: PointerEvent) => {
        const next = Math.max(
          MIN_SIDEBAR_WIDTH,
          Math.min(MAX_SIDEBAR_WIDTH, startW + (moveEvent.clientX - startX)),
        );
        setSidebarWidth(next);
      };
      const onUp = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onUp);
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onUp);
    },
    [isNarrow, sidebarWidth],
  );

  const toggleTreePath = useCallback((path: string) => {
    retroAudio.playClick();
    setExpandedTreePaths((prev) => {
      const next = new Set(prev);
      if (next.has(path)) {
        next.delete(path);
      } else {
        next.add(path);
      }
      return next;
    });
  }, []);

  // Index child folders by parentPath dynamically from live useVfsStore.nodes
  const childFoldersByParent = useMemo(() => {
    const map: Record<string, VfsNode[]> = {};
    for (const node of Object.values(nodes)) {
      if (node.type !== 'folder' || !node.parentPath) continue;
      if (node.path === VFS_RECYCLE_PATH) continue;
      if (!map[node.parentPath]) {
        map[node.parentPath] = [];
      }
      map[node.parentPath].push(node);
    }
    for (const list of Object.values(map)) {
      list.sort((a, b) => a.name.localeCompare(b.name));
    }
    return map;
  }, [nodes]);

  const recordVisitedPath = useCallback((path: string) => {
    const normalized = normalizeExplorerTarget(path);
    setPersistedHistory((prev) => {
      const next = [normalized, ...prev.filter((p) => p !== normalized)].slice(
        0,
        MAX_PERSISTED_HISTORY,
      );
      writePersistedHistory(next);
      return next;
    });
  }, []);

  const removeHistoryEntry = useCallback((pathToRemove: string) => {
    setPersistedHistory((prev) => {
      const next = prev.filter((p) => p !== pathToRemove);
      writePersistedHistory(next);
      return next;
    });
  }, []);

  const clearPersistedHistory = useCallback(() => {
    setPersistedHistory([]);
    writePersistedHistory([]);
    setNavState({ stack: [currentPath], index: 0 });
    setAddressDropdownOpen(false);
    setNavHistoryDropdownOpen(false);
    setStatusMessage('Navigation history cleared.');
    retroAudio.playClick();
  }, [currentPath]);

  useEffect(() => {
    setAddressInput(formatDosAddress(currentPath));
    const nextTitle = getExplorerWindowTitle(currentPath, nodes);
    updateWindowTitle(win.id, nextTitle);
  }, [currentPath, nodes, updateWindowTitle, win.id]);

  useEffect(() => {
    if (renamingPath && renameInputRef.current) {
      renameInputRef.current.focus();
      renameInputRef.current.select();
    }
  }, [renamingPath]);

  const children = useMemo<VfsNode[]>(() => {
    if (isVirtualView) return [];
    return Object.values(nodes)
      .filter((node) => node.parentPath === currentPath)
      .sort((a, b) => {
        if (a.type !== b.type) return a.type === 'folder' ? -1 : 1;
        return a.name.localeCompare(b.name);
      });
  }, [currentPath, isVirtualView, nodes]);

  const selectedNodes = useMemo<VfsNode[]>(() => {
    if (isVirtualView) return [];
    return selectedPaths
      .map((path) => nodes[path])
      .filter((node): node is VfsNode => Boolean(node && node.parentPath === currentPath));
  }, [currentPath, isVirtualView, nodes, selectedPaths]);

  const primarySelectedNode = selectedNodes[selectedNodes.length - 1] ?? null;

  const cutPathsSet = useMemo(() => {
    if (!clipboard || clipboard.mode !== 'cut') return new Set<string>();
    return new Set(clipboard.paths);
  }, [clipboard]);

  const navigateTo = useCallback(
    (targetPath: string) => {
      const normalized = normalizeExplorerTarget(targetPath);
      if (!isVirtualExplorerPath(normalized)) {
        const target = useVfsStore.getState().nodes[normalized];
        if (!target || target.type !== 'folder') {
          retroAudio.playError();
          setStatusMessage(`Folder not found: ${formatDosAddress(targetPath)}`);
          return;
        }
      }

      setStatusMessage(null);
      setSelectedPaths([]);
      setRenamingPath(null);
      setAddressDropdownOpen(false);
      setNavHistoryDropdownOpen(false);
      if (isNarrow) {
        setMobileDrawerOpen(false);
      }
      recordVisitedPath(normalized);

      setNavState((prev) => {
        if (prev.stack[prev.index] === normalized) return prev;
        const nextStack = [...prev.stack.slice(0, prev.index + 1), normalized];
        return { stack: nextStack, index: nextStack.length - 1 };
      });
    },
    [isNarrow, recordVisitedPath],
  );

  const handleBack = useCallback(() => {
    if (navState.index <= 0) return;
    retroAudio.playClick();
    setSelectedPaths([]);
    setRenamingPath(null);
    setStatusMessage(null);
    setNavHistoryDropdownOpen(false);
    setNavState((prev) => ({ ...prev, index: Math.max(0, prev.index - 1) }));
  }, [navState.index]);

  const handleForward = useCallback(() => {
    if (navState.index >= navState.stack.length - 1) return;
    retroAudio.playClick();
    setSelectedPaths([]);
    setRenamingPath(null);
    setStatusMessage(null);
    setNavHistoryDropdownOpen(false);
    setNavState((prev) => ({
      ...prev,
      index: Math.min(prev.stack.length - 1, prev.index + 1),
    }));
  }, [navState.index, navState.stack.length]);

  const canGoUp = useMemo(() => {
    if (isVirtualView) return false;
    if (currentPath === VFS_ROOT_PATH) return true;
    return Boolean(nodes[currentPath]?.parentPath);
  }, [currentPath, isVirtualView, nodes]);

  const handleUp = useCallback(() => {
    if (isVirtualView) return;
    if (currentPath === VFS_ROOT_PATH) {
      retroAudio.playClick();
      navigateTo(VIRTUAL_THIS_PC_PATH);
      return;
    }
    const currentFolder = nodes[currentPath];
    if (!currentFolder?.parentPath) return;
    retroAudio.playClick();
    navigateTo(currentFolder.parentPath);
  }, [currentPath, isVirtualView, navigateTo, nodes]);

  const handleRefresh = useCallback(() => {
    retroAudio.playClick();
    setStatusMessage(null);
    setAddressInput(formatDosAddress(currentPath));
  }, [currentPath]);

  const openNode = useCallback(
    (node: VfsNode) => {
      retroAudio.playClick();
      setStatusMessage(null);

      if (node.type === 'folder') {
        navigateTo(node.path);
        return;
      }

      const sys = useSystemStore.getState();
      const resolved = resolveAppForFile(node, {
        defaultImageApp: sys.defaultImageApp,
        defaultTextApp: sys.defaultTextApp,
      });
      openApp(resolved.appId, resolved.params);
    },
    [navigateTo, openApp],
  );

  const handleLaunchNetworkApp = useCallback(
    (appId: AppId, params?: WindowParams) => {
      if (isNarrow) setMobileDrawerOpen(false);
      openApp(appId, params);
    },
    [isNarrow, openApp],
  );

  const openProperties = useCallback(
    (targetPath: string) => {
      if (isVirtualExplorerPath(targetPath)) return;
      retroAudio.playClick();
      openApp('file-properties', { targetPath });
    },
    [openApp],
  );

  const handleAddressSubmit = useCallback(
    (event: React.FormEvent) => {
      event.preventDefault();
      const raw = addressInput.trim();
      if (!raw) return;

      const normalized = normalizeExplorerTarget(raw);
      if (isVirtualExplorerPath(normalized)) {
        retroAudio.playClick();
        navigateTo(normalized);
        return;
      }

      const exact = useVfsStore.getState().nodes[normalized];
      if (exact) {
        openNode(exact);
        return;
      }

      if (!isVirtualView) {
        const relative = joinVfsPath(currentPath, raw);
        const child = useVfsStore.getState().nodes[relative];
        if (child) {
          openNode(child);
          return;
        }
      }

      retroAudio.playError();
      setStatusMessage(`Cannot find '${raw}'. Check the spelling and try again.`);
    },
    [addressInput, currentPath, isVirtualView, navigateTo, openNode],
  );

  const isRecycleBin = currentPath === VFS_RECYCLE_PATH;
  const canCreateInCurrentView = !isVirtualView && !isRecycleBin;

  const handleNewFolder = useCallback(() => {
    if (!canCreateInCurrentView) return;
    retroAudio.playClick();
    const currentNodes = useVfsStore.getState().nodes;
    const name = getUniqueChildName(currentPath, 'New Folder', '', currentNodes);
    const created = createFolder(currentPath, name);
    setSelectedPaths([created.path]);
    setRenamingPath(created.path);
    setRenameDraft(created.name);
    setStatusMessage(`Created folder "${created.name}"`);
  }, [canCreateInCurrentView, createFolder, currentPath]);

  const handleNewTextDocument = useCallback(() => {
    if (!canCreateInCurrentView) return;
    retroAudio.playClick();
    const currentNodes = useVfsStore.getState().nodes;
    const name = getUniqueChildName(currentPath, 'New Text Document', '.txt', currentNodes);
    const created = createFile(currentPath, name, '', 'text/plain');
    setSelectedPaths([created.path]);
    setRenamingPath(created.path);
    setRenameDraft(created.name);
    setStatusMessage(`Created "${created.name}"`);
  }, [canCreateInCurrentView, createFile, currentPath]);

  const handleTriggerUpload = useCallback(
    (overrideDir?: string) => {
      if (!overrideDir && !canCreateInCurrentView) return;
      retroAudio.playClick();
      uploadTargetOverrideRef.current = overrideDir ?? null;
      fileInputRef.current?.click();
    },
    [canCreateInCurrentView],
  );

  const handleFileInputChange = useCallback(
    async (event: React.ChangeEvent<HTMLInputElement>) => {
      const files = event.target.files;
      const targetDir = uploadTargetOverrideRef.current ?? (isVirtualView ? VFS_DOWNLOADS_PATH : currentPath);
      uploadTargetOverrideRef.current = null;
      if (!files || files.length === 0) return;

      const imported = await importHostFiles(files, targetDir);
      event.target.value = '';

      if (imported.length > 0) {
        retroAudio.playClick();
        if (!isVirtualView && targetDir === currentPath) {
          setSelectedPaths(imported.map((item) => item.path));
        }
        setStatusMessage(
          `Imported ${imported.length} ${imported.length === 1 ? 'file' : 'files'} into ${formatDosAddress(targetDir)}`,
        );
      } else {
        retroAudio.playError();
        setStatusMessage(
          'No supported files selected (.mp4, .webm, .jpg, .png, .html, .css, .js, .json, .md, .txt, .mp3).',
        );
      }
    },
    [currentPath, importHostFiles, isVirtualView],
  );

  const handleCutSelected = useCallback(
    (explicitPaths?: string[]) => {
      const paths = (explicitPaths ?? selectedNodes.map((n) => n.path)).filter((p) => {
        const node = useVfsStore.getState().nodes[p];
        return Boolean(node && !node.readOnly);
      });
      if (paths.length === 0) return;
      retroAudio.playClick();
      setClipboard('cut', paths);
      setStatusMessage(`Cut ${paths.length} ${paths.length === 1 ? 'item' : 'items'} to clipboard.`);
    },
    [selectedNodes, setClipboard],
  );

  const handleCopySelected = useCallback(
    (explicitPaths?: string[]) => {
      const paths = explicitPaths ?? selectedNodes.map((n) => n.path);
      if (paths.length === 0) return;
      retroAudio.playClick();
      setClipboard('copy', paths);
      setStatusMessage(
        `Copied ${paths.length} ${paths.length === 1 ? 'item' : 'items'} to clipboard.`,
      );
    },
    [selectedNodes, setClipboard],
  );

  const handlePasteHere = useCallback(() => {
    if (!canCreateInCurrentView) return;
    const pasted = pasteClipboard(currentPath);
    if (pasted.length > 0) {
      retroAudio.playClick();
      setSelectedPaths(pasted.map((n) => n.path));
      setStatusMessage(
        `Pasted ${pasted.length} ${pasted.length === 1 ? 'item' : 'items'} into ${formatDosAddress(currentPath)}.`,
      );
    }
  }, [canCreateInCurrentView, currentPath, pasteClipboard]);

  const handleStartRename = useCallback(
    (targetNode?: VfsNode | null) => {
      const target = targetNode ?? primarySelectedNode;
      if (!target || target.readOnly) return;
      retroAudio.playClick();
      setRenamingPath(target.path);
      setRenameDraft(target.name);
    },
    [primarySelectedNode],
  );

  const handleCommitRename = useCallback(() => {
    if (!renamingPath) return;
    const trimmed = renameDraft.trim();
    const current = useVfsStore.getState().nodes[renamingPath];
    if (!current || !trimmed || trimmed === current.name) {
      setRenamingPath(null);
      return;
    }

    const renamed = renameNode(renamingPath, trimmed);
    if (renamed) {
      retroAudio.playClick();
      setSelectedPaths([renamed.path]);
      setStatusMessage(`Renamed to "${renamed.name}"`);
    } else {
      retroAudio.playError();
      setStatusMessage(`Cannot rename to "${trimmed}". A file with that name may already exist.`);
    }
    setRenamingPath(null);
  }, [renameDraft, renameNode, renamingPath]);

  const handleDeleteNodes = useCallback(
    (targets: VfsNode[], permanent = false) => {
      const deletable = targets.filter((node) => !node.readOnly);
      if (deletable.length === 0) return;
      retroAudio.playClick();
      for (const node of deletable) {
        deleteNode(node.path, permanent);
      }
      setStatusMessage(
        permanent || currentPath === VFS_RECYCLE_PATH
          ? `Permanently deleted ${deletable.length} ${deletable.length === 1 ? 'item' : 'items'}.`
          : `Moved ${deletable.length} ${deletable.length === 1 ? 'item' : 'items'} to Recycle Bin.`,
      );
      setSelectedPaths([]);
      setRenamingPath(null);
    },
    [currentPath, deleteNode],
  );

  const handleRestoreSelected = useCallback(
    (targets?: VfsNode[]) => {
      const list = targets ?? selectedNodes;
      if (list.length === 0 || currentPath !== VFS_RECYCLE_PATH) return;
      retroAudio.playClick();
      for (const item of list) {
        restoreFromRecycleBin(item.path);
      }
      setStatusMessage(`Restored ${list.length} ${list.length === 1 ? 'item' : 'items'}.`);
      setSelectedPaths([]);
    },
    [currentPath, restoreFromRecycleBin, selectedNodes],
  );

  const handleRestoreAllRecycle = useCallback(() => {
    if (currentPath !== VFS_RECYCLE_PATH || children.length === 0) return;
    retroAudio.playClick();
    restoreAllFromRecycleBin();
    setSelectedPaths([]);
    setStatusMessage('Restored all items from Recycle Bin.');
  }, [children.length, currentPath, restoreAllFromRecycleBin]);

  const handleEmptyRecycleBin = useCallback(() => {
    retroAudio.playClick();
    emptyRecycleBin();
    setSelectedPaths([]);
    setStatusMessage('Recycle Bin emptied.');
  }, [emptyRecycleBin]);

  const handleSelectItem = useCallback(
    (node: VfsNode, event: React.MouseEvent) => {
      event.stopPropagation();
      if (event.shiftKey && selectedPaths.length > 0) {
        const lastPath = selectedPaths[selectedPaths.length - 1];
        const startIdx = children.findIndex((c) => c.path === lastPath);
        const endIdx = children.findIndex((c) => c.path === node.path);
        if (startIdx !== -1 && endIdx !== -1) {
          const [from, to] = startIdx < endIdx ? [startIdx, endIdx] : [endIdx, startIdx];
          setSelectedPaths(children.slice(from, to + 1).map((c) => c.path));
          return;
        }
      }
      if (event.ctrlKey || event.metaKey) {
        setSelectedPaths((prev) =>
          prev.includes(node.path)
            ? prev.filter((p) => p !== node.path)
            : [...prev, node.path],
        );
        return;
      }
      setSelectedPaths([node.path]);
    },
    [children, selectedPaths],
  );

  const handlePaneKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      if (renamingPath) return;

      const mod = event.ctrlKey || event.metaKey;
      const lower = event.key.toLowerCase();

      if (event.key === 'Backspace' && canGoUp) {
        event.preventDefault();
        handleUp();
        return;
      }

      if (isVirtualView) return;

      if (mod && lower === 'a') {
        event.preventDefault();
        setSelectedPaths(children.map((c) => c.path));
        return;
      }
      if (mod && lower === 'c' && selectedNodes.length > 0) {
        event.preventDefault();
        handleCopySelected();
        return;
      }
      if (mod && lower === 'x' && selectedNodes.length > 0) {
        event.preventDefault();
        handleCutSelected();
        return;
      }
      if (mod && lower === 'v' && clipboard && clipboard.paths.length > 0) {
        event.preventDefault();
        handlePasteHere();
        return;
      }
      if (event.altKey && event.key === 'Enter') {
        event.preventDefault();
        openProperties(primarySelectedNode ? primarySelectedNode.path : currentPath);
        return;
      }
      if (event.key === 'F2' && primarySelectedNode && !primarySelectedNode.readOnly) {
        event.preventDefault();
        handleStartRename(primarySelectedNode);
      } else if (event.key === 'Delete' && selectedNodes.length > 0) {
        event.preventDefault();
        handleDeleteNodes(selectedNodes, event.shiftKey);
      }
    },
    [
      canGoUp,
      children,
      clipboard,
      currentPath,
      handleCopySelected,
      handleCutSelected,
      handleDeleteNodes,
      handlePasteHere,
      handleStartRename,
      handleUp,
      isVirtualView,
      openProperties,
      primarySelectedNode,
      renamingPath,
      selectedNodes,
    ],
  );

  // Internal VFS drag-and-drop helpers
  const handleItemDragStart = useCallback(
    (node: VfsNode, event: React.DragEvent) => {
      if (node.readOnly || renamingPath === node.path) {
        event.preventDefault();
        return;
      }
      const dragPaths = selectedPaths.includes(node.path) ? selectedPaths : [node.path];
      event.dataTransfer.setData(VFS_DRAG_MIME, JSON.stringify(dragPaths));
      event.dataTransfer.effectAllowed = 'move';
    },
    [renamingPath, selectedPaths],
  );

  const handleMoveDropIntoFolder = useCallback(
    (destFolderPath: string, event: React.DragEvent) => {
      if (!hasInternalVfsDrag(event.dataTransfer) || isVirtualExplorerPath(destFolderPath)) return;
      event.preventDefault();
      event.stopPropagation();
      setDropTargetPath(null);

      try {
        const raw = event.dataTransfer.getData(VFS_DRAG_MIME);
        const parsed = JSON.parse(raw) as unknown;
        if (!Array.isArray(parsed)) return;
        const paths = parsed.filter((p): p is string => typeof p === 'string');
        let movedCount = 0;

        for (const srcPath of paths) {
          if (srcPath === destFolderPath) continue;
          if (destFolderPath === VFS_RECYCLE_PATH) {
            deleteNode(srcPath);
            movedCount += 1;
          } else {
            const moved = moveNode(srcPath, destFolderPath);
            if (moved && moved.path !== srcPath) {
              movedCount += 1;
            }
          }
        }

        if (movedCount > 0) {
          retroAudio.playClick();
          setSelectedPaths([]);
          setStatusMessage(
            destFolderPath === VFS_RECYCLE_PATH
              ? `Moved ${movedCount} ${movedCount === 1 ? 'item' : 'items'} to Recycle Bin.`
              : `Moved ${movedCount} ${movedCount === 1 ? 'item' : 'items'} to ${formatDosAddress(destFolderPath)}.`,
          );
        }
      } catch {
        // Ignore invalid drag data.
      }
    },
    [deleteNode, moveNode],
  );

  const handleDragEnter = useCallback(
    (event: React.DragEvent<HTMLDivElement>) => {
      if (isVirtualView || isRecycleBin || !hasHostFiles(event.dataTransfer)) return;
      event.preventDefault();
      event.stopPropagation();
      dragCounterRef.current += 1;
      setIsDragOver(true);
    },
    [isRecycleBin, isVirtualView],
  );

  const handleDragOver = useCallback(
    (event: React.DragEvent<HTMLDivElement>) => {
      if (isVirtualView || isRecycleBin || !hasHostFiles(event.dataTransfer)) return;
      event.preventDefault();
      event.stopPropagation();
      event.dataTransfer.dropEffect = 'copy';
    },
    [isRecycleBin, isVirtualView],
  );

  const handleDragLeave = useCallback(
    (event: React.DragEvent<HTMLDivElement>) => {
      if (isVirtualView || isRecycleBin || !hasHostFiles(event.dataTransfer)) return;
      event.preventDefault();
      event.stopPropagation();
      dragCounterRef.current = Math.max(0, dragCounterRef.current - 1);
      if (dragCounterRef.current === 0) {
        setIsDragOver(false);
      }
    },
    [isRecycleBin, isVirtualView],
  );

  const handleDrop = useCallback(
    async (event: React.DragEvent<HTMLDivElement>) => {
      if (isVirtualView || isRecycleBin || !hasHostFiles(event.dataTransfer)) return;
      event.preventDefault();
      event.stopPropagation();
      dragCounterRef.current = 0;
      setIsDragOver(false);

      const files = event.dataTransfer.files;
      if (!files || files.length === 0) return;

      const imported = await importHostFiles(files, currentPath);
      if (imported.length > 0) {
        retroAudio.playClick();
        setSelectedPaths(imported.map((item) => item.path));
        setStatusMessage(
          `Copied ${imported.length} ${imported.length === 1 ? 'file' : 'files'} to ${formatDosAddress(currentPath)}`,
        );
      } else {
        retroAudio.playError();
        setStatusMessage(
          'Unsupported file type. Drop .mp4, .webm, .jpg, .png, .html, .css, .js, .json, .md, or .txt.',
        );
      }
    },
    [currentPath, importHostFiles, isRecycleBin, isVirtualView],
  );

  // Context Menus
  const handleItemContextMenu = useCallback(
    (node: VfsNode, event: React.MouseEvent) => {
      if (event.shiftKey) return;
      event.preventDefault();
      event.stopPropagation();

      const activeSelection = selectedPaths.includes(node.path)
        ? selectedNodes
        : [node];
      if (!selectedPaths.includes(node.path)) {
        setSelectedPaths([node.path]);
      }

      const activePaths = activeSelection.map((item) => item.path);

      if (currentPath === VFS_RECYCLE_PATH) {
        const entries: ContextMenuEntry[] = [
          {
            id: 'exp-restore',
            label: 'Restore',
            onSelect: () => handleRestoreSelected(activeSelection),
          },
          {
            id: 'exp-del-perm',
            label: 'Delete Permanently',
            danger: true,
            onSelect: () => handleDeleteNodes(activeSelection, true),
          },
          { type: 'separator', id: 'exp-rec-sep' },
          {
            id: 'exp-rec-props',
            label: 'Properties',
            shortcut: 'Alt+Enter',
            onSelect: () => openProperties(node.path),
          },
        ];
        openContextMenu(event.clientX, event.clientY, entries);
        return;
      }

      const sys = useSystemStore.getState();
      const openWithOptions =
        activeSelection.length === 1 && node.type === 'file'
          ? getOpenWithAppsForFile(node, {
              defaultImageApp: sys.defaultImageApp,
              defaultTextApp: sys.defaultTextApp,
            })
          : [];

      const openWithEntries: ContextMenuEntry[] = openWithOptions.map((opt, idx) => ({
        id: `exp-open-with-${opt.appId}-${idx}`,
        label: `Open With: ${opt.label}`,
        onSelect: () => {
          retroAudio.playClick();
          openApp(opt.appId, opt.params);
        },
      }));

      const entries: ContextMenuEntry[] = [
        {
          id: 'exp-open',
          label: 'Open',
          onSelect: () => openNode(node),
        },
        ...(openWithEntries.length > 0
          ? [{ type: 'separator' as const, id: 'exp-sep-open-with' }, ...openWithEntries]
          : []),
        { type: 'separator', id: 'exp-sep-1' },
        {
          id: 'exp-cut',
          label: 'Cut',
          shortcut: 'Ctrl+X',
          disabled: Boolean(node.readOnly),
          onSelect: () => handleCutSelected(activePaths),
        },
        {
          id: 'exp-copy',
          label: 'Copy',
          shortcut: 'Ctrl+C',
          onSelect: () => handleCopySelected(activePaths),
        },
        { type: 'separator', id: 'exp-sep-2' },
        {
          id: 'exp-rename',
          label: 'Rename',
          shortcut: 'F2',
          disabled: Boolean(node.readOnly) || activeSelection.length > 1,
          onSelect: () => handleStartRename(node),
        },
        {
          id: 'exp-delete',
          label: 'Delete',
          shortcut: 'Del',
          disabled: activeSelection.every((n) => Boolean(n.readOnly)),
          danger: true,
          onSelect: () => handleDeleteNodes(activeSelection),
        },
        { type: 'separator', id: 'exp-sep-3' },
        {
          id: 'exp-props',
          label: 'Properties',
          shortcut: 'Alt+Enter',
          onSelect: () => openProperties(node.path),
        },
      ];
      openContextMenu(event.clientX, event.clientY, entries);
    },
    [
      currentPath,
      handleCopySelected,
      handleCutSelected,
      handleDeleteNodes,
      handleRestoreSelected,
      handleStartRename,
      openApp,
      openContextMenu,
      openNode,
      openProperties,
      selectedNodes,
      selectedPaths,
    ],
  );

  const handlePaneContextMenu = useCallback(
    (event: React.MouseEvent<HTMLDivElement>) => {
      if (event.shiftKey) return;
      event.preventDefault();
      event.stopPropagation();

      if (isVirtualView) {
        const entries: ContextMenuEntry[] = [
          { id: 'pane-refresh', label: 'Refresh', shortcut: 'F5', onSelect: handleRefresh },
          { type: 'separator', id: 'pane-virt-sep' },
          {
            id: 'pane-toggle-tree',
            label: 'Show Navigation Pane',
            checked: isSidebarVisible,
            onSelect: toggleSidebar,
          },
        ];
        openContextMenu(event.clientX, event.clientY, entries);
        return;
      }

      const hasClipboard = Boolean(clipboard && clipboard.paths.length > 0);

      const entries: ContextMenuEntry[] = [
        {
          id: 'pane-view-icons',
          label: 'View: Icons',
          checked: viewMode === 'icons',
          onSelect: () => setViewMode('icons'),
        },
        {
          id: 'pane-view-details',
          label: 'View: Details',
          checked: viewMode === 'details',
          onSelect: () => setViewMode('details'),
        },
        { type: 'separator', id: 'pane-sep-1' },
        {
          id: 'pane-refresh',
          label: 'Refresh',
          shortcut: 'F5',
          onSelect: handleRefresh,
        },
        { type: 'separator', id: 'pane-sep-2' },
        {
          id: 'pane-paste',
          label: 'Paste',
          shortcut: 'Ctrl+V',
          disabled: !hasClipboard || isRecycleBin,
          onSelect: handlePasteHere,
        },
        { type: 'separator', id: 'pane-sep-3' },
        {
          id: 'pane-new-folder',
          label: 'New Folder',
          disabled: isRecycleBin,
          onSelect: handleNewFolder,
        },
        {
          id: 'pane-new-txt',
          label: 'New Text Document',
          disabled: isRecycleBin,
          onSelect: handleNewTextDocument,
        },
        {
          id: 'pane-upload',
          label: 'Upload from PC...',
          disabled: isRecycleBin,
          onSelect: () => handleTriggerUpload(),
        },
        { type: 'separator', id: 'pane-sep-4' },
        ...(isRecycleBin
          ? [
              {
                id: 'pane-restore-all',
                label: 'Restore All Items',
                disabled: children.length === 0,
                onSelect: handleRestoreAllRecycle,
              } satisfies ContextMenuEntry,
              {
                id: 'pane-empty-bin',
                label: 'Empty Recycle Bin',
                disabled: children.length === 0,
                danger: true,
                onSelect: handleEmptyRecycleBin,
              } satisfies ContextMenuEntry,
            ]
          : []),
        {
          id: 'pane-props',
          label: 'Properties',
          shortcut: 'Alt+Enter',
          onSelect: () => openProperties(currentPath),
        },
      ];

      openContextMenu(event.clientX, event.clientY, entries);
    },
    [
      children.length,
      clipboard,
      currentPath,
      handleEmptyRecycleBin,
      handleNewFolder,
      handleNewTextDocument,
      handlePasteHere,
      handleRefresh,
      handleRestoreAllRecycle,
      handleTriggerUpload,
      isRecycleBin,
      isSidebarVisible,
      isVirtualView,
      openContextMenu,
      openProperties,
      toggleSidebar,
      viewMode,
    ],
  );

  const canModifyPrimary = Boolean(primarySelectedNode && !primarySelectedNode.readOnly);
  const canPaste = Boolean(clipboard && clipboard.paths.length > 0 && canCreateInCurrentView);

  const menus = useMemo<MenuConfig[]>(
    () => [
      {
        label: 'File',
        items: [
          { label: 'New Folder', onSelect: handleNewFolder, disabled: !canCreateInCurrentView },
          {
            label: 'New Text Document',
            onSelect: handleNewTextDocument,
            disabled: !canCreateInCurrentView,
          },
          {
            label: 'Upload from PC...',
            onSelect: () => handleTriggerUpload(),
            disabled: !canCreateInCurrentView,
          },
          { type: 'separator' },
          {
            label: 'Properties',
            shortcut: 'Alt+Enter',
            disabled: isVirtualView,
            onSelect: () =>
              openProperties(primarySelectedNode ? primarySelectedNode.path : currentPath),
          },
          { type: 'separator' },
          { label: 'Close', onSelect: () => closeWindow(win.id) },
        ],
      },
      {
        label: 'Edit',
        items: [
          {
            label: 'Cut',
            shortcut: 'Ctrl+X',
            onSelect: () => handleCutSelected(),
            disabled: selectedNodes.length === 0 || selectedNodes.every((n) => Boolean(n.readOnly)),
          },
          {
            label: 'Copy',
            shortcut: 'Ctrl+C',
            onSelect: () => handleCopySelected(),
            disabled: selectedNodes.length === 0,
          },
          {
            label: 'Paste',
            shortcut: 'Ctrl+V',
            onSelect: handlePasteHere,
            disabled: !canPaste,
          },
          { type: 'separator' },
          {
            label: 'Select All',
            shortcut: 'Ctrl+A',
            disabled: isVirtualView,
            onSelect: () => setSelectedPaths(children.map((c) => c.path)),
          },
          { type: 'separator' },
          {
            label: 'Rename',
            shortcut: 'F2',
            onSelect: () => handleStartRename(),
            disabled: !canModifyPrimary || selectedNodes.length > 1,
          },
          {
            label: 'Delete',
            shortcut: 'Del',
            onSelect: () => handleDeleteNodes(selectedNodes),
            disabled: selectedNodes.length === 0 || selectedNodes.every((n) => Boolean(n.readOnly)),
          },
          ...(isRecycleBin
            ? [
                { type: 'separator' as const },
                {
                  label: 'Restore Selected',
                  onSelect: () => handleRestoreSelected(),
                  disabled: selectedNodes.length === 0,
                },
                {
                  label: 'Restore All Items',
                  onSelect: handleRestoreAllRecycle,
                  disabled: children.length === 0,
                },
                {
                  label: 'Empty Recycle Bin',
                  onSelect: handleEmptyRecycleBin,
                  disabled: children.length === 0,
                },
              ]
            : []),
        ],
      },
      {
        label: 'View',
        items: [
          {
            label: 'Navigation Pane (Folders)',
            checked: isSidebarVisible,
            onSelect: toggleSidebar,
          },
          { type: 'separator' },
          {
            label: 'Icons',
            checked: viewMode === 'icons',
            disabled: isVirtualView,
            onSelect: () => setViewMode('icons'),
          },
          {
            label: 'Details',
            checked: viewMode === 'details',
            disabled: isVirtualView,
            onSelect: () => setViewMode('details'),
          },
          { type: 'separator' },
          { label: 'Refresh', shortcut: 'F5', onSelect: handleRefresh },
          { label: 'Clear Navigation History', onSelect: clearPersistedHistory },
        ],
      },
      {
        label: 'Help',
        items: [{ label: 'About Explorer', onSelect: () => setShowAboutDialog(true) }],
      },
    ],
    [
      canCreateInCurrentView,
      canModifyPrimary,
      canPaste,
      children,
      clearPersistedHistory,
      closeWindow,
      currentPath,
      handleCopySelected,
      handleCutSelected,
      handleDeleteNodes,
      handleEmptyRecycleBin,
      handleNewFolder,
      handleNewTextDocument,
      handlePasteHere,
      handleRefresh,
      handleRestoreAllRecycle,
      handleRestoreSelected,
      handleStartRename,
      handleTriggerUpload,
      isRecycleBin,
      isSidebarVisible,
      isVirtualView,
      openProperties,
      primarySelectedNode,
      selectedNodes,
      toggleSidebar,
      viewMode,
      win.id,
    ],
  );

  const currentAddressIcon = getAddressIcon(currentPath, nodes);

  const selectionTotalBytes = useMemo(
    () => selectedNodes.reduce((sum, node) => sum + (node.type === 'file' ? node.size : 0), 0),
    [selectedNodes],
  );

  const statusLeftText = useMemo(() => {
    if (statusMessage) return statusMessage;
    if (currentPath === VIRTUAL_THIS_PC_PATH) {
      return `${PINNED_QUICK_ACCESS.length} folders, 1 local drive`;
    }
    if (currentPath === VIRTUAL_HOME_PATH) {
      return `${PINNED_QUICK_ACCESS.length} pinned folders`;
    }
    if (currentPath === VIRTUAL_GALLERY_PATH) {
      return 'Photo Gallery';
    }
    if (currentPath === VIRTUAL_NETWORK_PATH) {
      return '4 network resources';
    }
    if (selectedNodes.length > 0) {
      return `${selectedNodes.length} ${selectedNodes.length === 1 ? 'object' : 'objects'} selected${
        selectionTotalBytes > 0 ? ` (${formatBytesShort(selectionTotalBytes)})` : ''
      }`;
    }
    return `${children.length} ${children.length === 1 ? 'object' : 'objects'}`;
  }, [children.length, currentPath, selectedNodes.length, selectionTotalBytes, statusMessage]);

  // Recursive VFS folder tree renderer under Local Disk (C:)
  const renderVfsTreeBranches = (parentPath: string, depth: number): React.ReactNode => {
    const childFolders = childFoldersByParent[parentPath] ?? [];
    return childFolders.map((folder) => {
      const subFolders = childFoldersByParent[folder.path] ?? [];
      const hasSubFolders = subFolders.length > 0;
      const isExpanded = expandedTreePaths.has(folder.path);
      const isActive = currentPath === folder.path;
      const isDropHere = dropTargetPath === folder.path;
      const indentPx = 10 + depth * 14;

      return (
        <div key={folder.path} role="treeitem" aria-expanded={hasSubFolders ? isExpanded : undefined}>
          <div
            onDragOver={(e) => {
              if (!hasInternalVfsDrag(e.dataTransfer)) return;
              e.preventDefault();
              e.dataTransfer.dropEffect = 'move';
              setDropTargetPath(folder.path);
            }}
            onDragLeave={() => {
              if (dropTargetPath === folder.path) setDropTargetPath(null);
            }}
            onDrop={(e) => handleMoveDropIntoFolder(folder.path, e)}
            style={{ paddingLeft: `${indentPx}px` }}
            className={`flex items-center pr-1.5 ${
              isDropHere
                ? 'bg-[#316AC5] text-white'
                : isActive
                  ? 'border-l-2 border-[#316AC5] bg-[#E3EDF8] font-bold text-[#0B3C8C]'
                  : 'border-l-2 border-transparent text-[#191B24] hover:bg-[#EDF3FB]'
            }`}
          >
            {hasSubFolders ? (
              <button
                type="button"
                aria-label={`${isExpanded ? 'Collapse' : 'Expand'} ${folder.name}`}
                aria-expanded={isExpanded}
                onClick={(e) => {
                  e.stopPropagation();
                  toggleTreePath(folder.path);
                }}
                className={`flex h-5 w-4 shrink-0 cursor-pointer items-center justify-center rounded-[2px] focus-visible:outline-2 focus-visible:outline-[#316AC5] ${
                  isDropHere ? 'text-white' : 'text-[#5C6678] hover:text-[#191B24]'
                }`}
              >
                <TreeChevronIcon expanded={isExpanded} />
              </button>
            ) : (
              <span className="inline-block h-5 w-4 shrink-0" aria-hidden="true" />
            )}

            <button
              type="button"
              onClick={() => {
                retroAudio.playClick();
                navigateTo(folder.path);
              }}
              className="flex min-w-0 flex-1 cursor-pointer items-center gap-1.5 py-1 text-left text-[12px] focus-visible:outline-2 focus-visible:outline-[#316AC5]"
            >
              <XpIcon name={getSidebarFolderIcon(folder)} size={16} className="shrink-0" />
              <span className="truncate">{folder.name}</span>
            </button>
          </div>

          {hasSubFolders && isExpanded && (
            <div role="group">{renderVfsTreeBranches(folder.path, depth + 1)}</div>
          )}
        </div>
      );
    });
  };

  const isThisPcExpanded = expandedTreePaths.has(VIRTUAL_THIS_PC_PATH);
  const isLocalDiskExpanded = expandedTreePaths.has(VFS_ROOT_PATH);
  const isNetworkExpanded = expandedTreePaths.has(VIRTUAL_NETWORK_PATH);
  const rootHasChildFolders = (childFoldersByParent[VFS_ROOT_PATH]?.length ?? 0) > 0;

  const sidebarContent = (
    <nav
      aria-label="File Explorer Navigation"
      role="tree"
      className="xp-scrollbar flex h-full flex-col overflow-y-auto bg-white py-1.5 text-[12px] text-[#191B24] select-none"
    >
      {/* Mobile / Narrow Header inside Drawer */}
      {isNarrow && (
        <div className="mb-1 flex items-center justify-between border-b border-[#DCDAD0] bg-[#F5F7FA] px-2.5 py-1.5">
          <span className="text-[11px] font-bold text-[#003399]">Folders</span>
          <button
            type="button"
            onClick={() => setMobileDrawerOpen(false)}
            aria-label="Close navigation pane"
            className="xp-button min-h-[20px] px-1.5 py-0 text-[10px]"
          >
            Close
          </button>
        </div>
      )}

      {/* Section 1: Top Views (Home, Gallery) */}
      <div className="flex flex-col">
        {(
          [
            { label: 'Home', path: VIRTUAL_HOME_PATH, icon: 'home' as IconKey },
            { label: 'Gallery', path: VIRTUAL_GALLERY_PATH, icon: 'gallery' as IconKey },
          ] as const
        ).map((item) => {
          const isActive = currentPath === item.path;
          return (
            <button
              key={item.path}
              type="button"
              role="treeitem"
              aria-current={isActive ? 'page' : undefined}
              onClick={() => {
                retroAudio.playClick();
                navigateTo(item.path);
              }}
              className={`flex w-full cursor-pointer items-center gap-2 border-l-2 py-1.5 pr-2.5 pl-3 text-left focus-visible:outline-2 focus-visible:outline-[#316AC5] ${
                isActive
                  ? 'border-[#316AC5] bg-[#E3EDF8] font-bold text-[#0B3C8C]'
                  : 'border-transparent hover:bg-[#F5F7FA]'
              }`}
            >
              <XpIcon name={item.icon} size={16} className="shrink-0" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* 1px Divider */}
      <div className="my-1.5 border-t border-[#DCDAD0]" role="separator" />

      {/* Section 2: Pinned Quick Access */}
      <div className="flex flex-col">
        {PINNED_QUICK_ACCESS.map((entry) => {
          const isActive = currentPath === entry.path;
          const isDropHere = dropTargetPath === entry.path;
          return (
            <button
              key={entry.path}
              type="button"
              role="treeitem"
              aria-current={isActive ? 'page' : undefined}
              onClick={() => {
                retroAudio.playClick();
                navigateTo(entry.path);
              }}
              onDragOver={(e) => {
                if (!hasInternalVfsDrag(e.dataTransfer)) return;
                e.preventDefault();
                e.dataTransfer.dropEffect = 'move';
                setDropTargetPath(entry.path);
              }}
              onDragLeave={() => {
                if (dropTargetPath === entry.path) setDropTargetPath(null);
              }}
              onDrop={(e) => handleMoveDropIntoFolder(entry.path, e)}
              className={`flex w-full cursor-pointer items-center justify-between gap-2 border-l-2 py-1 pr-2.5 pl-3 text-left focus-visible:outline-2 focus-visible:outline-[#316AC5] ${
                isDropHere
                  ? 'border-[#0B3C8C] bg-[#316AC5] text-white'
                  : isActive
                    ? 'border-[#316AC5] bg-[#E3EDF8] font-bold text-[#0B3C8C]'
                    : 'border-transparent hover:bg-[#F5F7FA]'
              }`}
            >
              <span className="flex min-w-0 items-center gap-2">
                <XpIcon name={entry.icon} size={16} className="shrink-0" />
                <span className="truncate">{entry.label}</span>
              </span>
              <PinGlyph active={isActive} />
            </button>
          );
        })}
      </div>

      {/* 1px Divider */}
      <div className="my-1.5 border-t border-[#DCDAD0]" role="separator" />

      {/* Section 3: Expandable Real PC Tree */}
      <div className="flex flex-col pb-2">
        {/* This PC (expanded by default) */}
        <div role="treeitem" aria-expanded={isThisPcExpanded}>
          <div
            className={`flex items-center border-l-2 pr-2 pl-1.5 ${
              currentPath === VIRTUAL_THIS_PC_PATH
                ? 'border-[#316AC5] bg-[#E3EDF8] font-bold text-[#0B3C8C]'
                : 'border-transparent hover:bg-[#F5F7FA]'
            }`}
          >
            <button
              type="button"
              aria-label={`${isThisPcExpanded ? 'Collapse' : 'Expand'} This PC`}
              aria-expanded={isThisPcExpanded}
              onClick={() => toggleTreePath(VIRTUAL_THIS_PC_PATH)}
              className="flex h-5 w-4 shrink-0 cursor-pointer items-center justify-center rounded-[2px] text-[#5C6678] hover:text-[#191B24] focus-visible:outline-2 focus-visible:outline-[#316AC5]"
            >
              <TreeChevronIcon expanded={isThisPcExpanded} />
            </button>
            <button
              type="button"
              onClick={() => {
                retroAudio.playClick();
                navigateTo(VIRTUAL_THIS_PC_PATH);
              }}
              className="flex min-w-0 flex-1 cursor-pointer items-center gap-1.5 py-1 text-left focus-visible:outline-2 focus-visible:outline-[#316AC5]"
            >
              <XpIcon name="my-computer" size={16} className="shrink-0" />
              <span className="truncate">This PC</span>
            </button>
          </div>

          {isThisPcExpanded && (
            <div role="group">
              {/* Local Disk (C:) */}
              <div role="treeitem" aria-expanded={isLocalDiskExpanded}>
                <div
                  onDragOver={(e) => {
                    if (!hasInternalVfsDrag(e.dataTransfer)) return;
                    e.preventDefault();
                    e.dataTransfer.dropEffect = 'move';
                    setDropTargetPath(VFS_ROOT_PATH);
                  }}
                  onDragLeave={() => {
                    if (dropTargetPath === VFS_ROOT_PATH) setDropTargetPath(null);
                  }}
                  onDrop={(e) => handleMoveDropIntoFolder(VFS_ROOT_PATH, e)}
                  style={{ paddingLeft: '14px' }}
                  className={`flex items-center border-l-2 pr-2 ${
                    dropTargetPath === VFS_ROOT_PATH
                      ? 'border-[#0B3C8C] bg-[#316AC5] text-white'
                      : currentPath === VFS_ROOT_PATH
                        ? 'border-[#316AC5] bg-[#E3EDF8] font-bold text-[#0B3C8C]'
                        : 'border-transparent hover:bg-[#F5F7FA]'
                  }`}
                >
                  {rootHasChildFolders ? (
                    <button
                      type="button"
                      aria-label={`${isLocalDiskExpanded ? 'Collapse' : 'Expand'} Local Disk (C:)`}
                      aria-expanded={isLocalDiskExpanded}
                      onClick={() => toggleTreePath(VFS_ROOT_PATH)}
                      className="flex h-5 w-4 shrink-0 cursor-pointer items-center justify-center rounded-[2px] text-[#5C6678] hover:text-[#191B24] focus-visible:outline-2 focus-visible:outline-[#316AC5]"
                    >
                      <TreeChevronIcon expanded={isLocalDiskExpanded} />
                    </button>
                  ) : (
                    <span className="inline-block h-5 w-4 shrink-0" aria-hidden="true" />
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      retroAudio.playClick();
                      navigateTo(VFS_ROOT_PATH);
                    }}
                    className="flex min-w-0 flex-1 cursor-pointer items-center gap-1.5 py-1 text-left focus-visible:outline-2 focus-visible:outline-[#316AC5]"
                  >
                    <XpIcon name="hard-drive" size={16} className="shrink-0" />
                    <span className="truncate">Local Disk (C:)</span>
                  </button>
                </div>

                {isLocalDiskExpanded && (
                  <div role="group">{renderVfsTreeBranches(VFS_ROOT_PATH, 1)}</div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Network (expandable) */}
        <div role="treeitem" aria-expanded={isNetworkExpanded}>
          <div
            className={`flex items-center border-l-2 pr-2 pl-1.5 ${
              currentPath === VIRTUAL_NETWORK_PATH
                ? 'border-[#316AC5] bg-[#E3EDF8] font-bold text-[#0B3C8C]'
                : 'border-transparent hover:bg-[#F5F7FA]'
            }`}
          >
            <button
              type="button"
              aria-label={`${isNetworkExpanded ? 'Collapse' : 'Expand'} Network`}
              aria-expanded={isNetworkExpanded}
              onClick={() => toggleTreePath(VIRTUAL_NETWORK_PATH)}
              className="flex h-5 w-4 shrink-0 cursor-pointer items-center justify-center rounded-[2px] text-[#5C6678] hover:text-[#191B24] focus-visible:outline-2 focus-visible:outline-[#316AC5]"
            >
              <TreeChevronIcon expanded={isNetworkExpanded} />
            </button>
            <button
              type="button"
              onClick={() => {
                retroAudio.playClick();
                navigateTo(VIRTUAL_NETWORK_PATH);
              }}
              className="flex min-w-0 flex-1 cursor-pointer items-center gap-1.5 py-1 text-left focus-visible:outline-2 focus-visible:outline-[#316AC5]"
            >
              <XpIcon name="network" size={16} className="shrink-0" />
              <span className="truncate">Network</span>
            </button>
          </div>

          {isNetworkExpanded && (
            <div role="group" className="flex flex-col">
              <button
                type="button"
                role="treeitem"
                onClick={() => {
                  retroAudio.playClick();
                  handleLaunchNetworkApp('about-me');
                }}
                className="flex w-full cursor-pointer items-center gap-1.5 py-1 pr-2 pl-7 text-left text-[11px] text-[#191B24] hover:bg-[#EDF3FB] focus-visible:outline-2 focus-visible:outline-[#316AC5]"
              >
                <XpIcon name="my-computer" size={14} className="shrink-0" />
                <span className="truncate">XP-LUNA-IQBAL</span>
              </button>
              <button
                type="button"
                role="treeitem"
                onClick={() => {
                  retroAudio.playClick();
                  handleLaunchNetworkApp('ie6', { url: 'http://localhost:5500/hello-portfolio/' });
                }}
                className="flex w-full cursor-pointer items-center gap-1.5 py-1 pr-2 pl-7 text-left text-[11px] text-[#191B24] hover:bg-[#EDF3FB] focus-visible:outline-2 focus-visible:outline-[#316AC5]"
              >
                <XpIcon name="ie6" size={14} className="shrink-0" />
                <span className="truncate">Local Live Server (:5500)</span>
              </button>
            </div>
          )}
        </div>

        {/* Recycle Bin */}
        <button
          type="button"
          role="treeitem"
          aria-current={currentPath === VFS_RECYCLE_PATH ? 'page' : undefined}
          onClick={() => {
            retroAudio.playClick();
            navigateTo(VFS_RECYCLE_PATH);
          }}
          onDragOver={(e) => {
            if (!hasInternalVfsDrag(e.dataTransfer)) return;
            e.preventDefault();
            e.dataTransfer.dropEffect = 'move';
            setDropTargetPath(VFS_RECYCLE_PATH);
          }}
          onDragLeave={() => {
            if (dropTargetPath === VFS_RECYCLE_PATH) setDropTargetPath(null);
          }}
          onDrop={(e) => handleMoveDropIntoFolder(VFS_RECYCLE_PATH, e)}
          className={`flex w-full cursor-pointer items-center gap-1.5 border-l-2 py-1 pr-2.5 pl-[22px] text-left focus-visible:outline-2 focus-visible:outline-[#316AC5] ${
            dropTargetPath === VFS_RECYCLE_PATH
              ? 'border-[#0B3C8C] bg-[#316AC5] text-white'
              : currentPath === VFS_RECYCLE_PATH
                ? 'border-[#316AC5] bg-[#E3EDF8] font-bold text-[#0B3C8C]'
                : 'border-transparent hover:bg-[#F5F7FA]'
          }`}
        >
          <XpIcon name="recycle-bin" size={16} className="shrink-0" />
          <span className="truncate">Recycle Bin</span>
        </button>
      </div>
    </nav>
  );

  return (
    <div
      ref={rootRef}
      className="@container/explorer relative flex h-full w-full flex-col overflow-hidden bg-[var(--xp-surface)] text-[var(--xp-ink)]"
    >
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept={HOST_IMPORT_ACCEPT_ATTR}
        onChange={handleFileInputChange}
        className="hidden"
        aria-hidden="true"
      />

      <AppMenuBar menus={menus} />

      {/* Navigation & File Actions Toolbar */}
      <div className="relative flex flex-wrap items-center gap-1 border-b border-[var(--xp-bevel-shadow)] bg-[var(--xp-surface)] px-2 py-1">
        <button
          type="button"
          onClick={handleBack}
          disabled={navState.index <= 0}
          className="xp-button min-h-[24px] px-1.5 py-0.5 text-[11px]"
          title="Back"
          aria-label="Navigate Back"
        >
          <XpIcon name="back" size={15} />
          <span className="hidden @[520px]/explorer:inline">Back</span>
        </button>

        <button
          type="button"
          onClick={handleForward}
          disabled={navState.index >= navState.stack.length - 1}
          className="xp-button min-h-[24px] px-1.5 py-0.5 text-[11px]"
          title="Forward"
          aria-label="Navigate Forward"
        >
          <XpIcon name="forward" size={15} />
        </button>

        <button
          type="button"
          onClick={() => {
            setAddressDropdownOpen(false);
            setNavHistoryDropdownOpen((open) => !open);
          }}
          className="xp-button min-h-[24px] px-1.5 py-0.5 text-[10px]"
          title="Recent Pages"
          aria-label="Toggle navigation history list"
          aria-expanded={navHistoryDropdownOpen}
        >
          v
        </button>

        <button
          type="button"
          onClick={handleUp}
          disabled={!canGoUp}
          className="xp-button min-h-[24px] px-1.5 py-0.5 text-[11px]"
          title="Up one level"
          aria-label="Up one level"
        >
          <XpIcon name="up" size={15} />
          <span className="hidden @[580px]/explorer:inline">Up</span>
        </button>

        <div className="mx-0.5 h-5 w-px bg-[var(--xp-bevel-shadow)]" aria-hidden="true" />

        {/* Folders Sidebar Toggle (works on desktop + mobile drawer!) */}
        <button
          type="button"
          onClick={toggleSidebar}
          aria-pressed={isSidebarVisible}
          className={`xp-button min-h-[24px] px-2 py-0.5 text-[11px] ${
            isSidebarVisible ? 'xp-button--primary' : ''
          }`}
          title="Toggle Folders Navigation Pane"
        >
          <XpIcon name="folder-open" size={14} />
          <span>Folders</span>
        </button>

        <button
          type="button"
          onClick={handleRefresh}
          className="xp-button min-h-[24px] px-2 py-0.5 text-[11px]"
          title="Refresh"
        >
          Refresh
        </button>

        {/* Direct File & Folder Actions (preserved cleanly in toolbar) */}
        {canCreateInCurrentView && (
          <>
            <div className="mx-0.5 hidden h-5 w-px bg-[var(--xp-bevel-shadow)] @[460px]/explorer:block" aria-hidden="true" />
            <button
              type="button"
              onClick={handleNewFolder}
              className="xp-button min-h-[24px] px-2 py-0.5 text-[11px]"
              title="Make a new folder"
            >
              <XpIcon name="folder" size={14} />
              <span>New Folder</span>
            </button>
            <button
              type="button"
              onClick={handleNewTextDocument}
              className="xp-button min-h-[24px] px-2 py-0.5 text-[11px]"
              title="New text document"
            >
              <XpIcon name="txt-file" size={14} />
              <span className="hidden @[620px]/explorer:inline">New File</span>
            </button>
            <button
              type="button"
              onClick={() => handleTriggerUpload()}
              className="xp-button min-h-[24px] px-2 py-0.5 text-[11px]"
              title="Upload files from your PC"
            >
              <XpIcon name="downloads" size={14} />
              <span className="hidden @[680px]/explorer:inline">Upload</span>
            </button>
          </>
        )}

        {isRecycleBin && (
          <>
            <div className="mx-0.5 h-5 w-px bg-[var(--xp-bevel-shadow)]" aria-hidden="true" />
            <button
              type="button"
              onClick={handleRestoreAllRecycle}
              disabled={children.length === 0}
              className="xp-button min-h-[24px] px-2 py-0.5 text-[11px]"
            >
              Restore All
            </button>
            <button
              type="button"
              onClick={handleEmptyRecycleBin}
              disabled={children.length === 0}
              className="xp-button min-h-[24px] px-2 py-0.5 text-[11px]"
            >
              Empty Bin
            </button>
          </>
        )}

        {/* View Mode Switcher */}
        {!isVirtualView && (
          <div className="ml-auto flex items-center gap-1">
            <button
              type="button"
              onClick={() => {
                retroAudio.playClick();
                setViewMode('icons');
              }}
              aria-pressed={viewMode === 'icons'}
              className={`xp-button min-h-[24px] px-2 py-0.5 text-[11px] ${
                viewMode === 'icons' ? 'xp-button--primary' : ''
              }`}
            >
              Icons
            </button>
            <button
              type="button"
              onClick={() => {
                retroAudio.playClick();
                setViewMode('details');
              }}
              aria-pressed={viewMode === 'details'}
              className={`xp-button min-h-[24px] px-2 py-0.5 text-[11px] ${
                viewMode === 'details' ? 'xp-button--primary' : ''
              }`}
            >
              Details
            </button>
          </div>
        )}

        {/* Back/Forward Navigation Stack Popup */}
        {navHistoryDropdownOpen && (
          <div className="xp-menu-popup absolute top-full left-2 z-30 mt-0.5 w-[240px]">
            <div className="flex items-center justify-between border-b border-[var(--xp-surface-dim)] px-2 py-1 text-[11px] font-bold text-[var(--xp-ink-muted)]">
              <span>Session History</span>
              <button
                type="button"
                onClick={clearPersistedHistory}
                className="text-[11px] font-normal text-[#003399] underline"
              >
                Clear
              </button>
            </div>
            <div className="max-h-[180px] overflow-y-auto">
              {navState.stack.map((path, idx) => (
                <button
                  key={`${path}-${idx}`}
                  type="button"
                  onClick={() => {
                    retroAudio.playClick();
                    setNavState((prev) => ({ ...prev, index: idx }));
                    setSelectedPaths([]);
                    setNavHistoryDropdownOpen(false);
                  }}
                  className={`xp-menu-item ${idx === navState.index ? 'font-bold' : ''}`}
                >
                  <span className="truncate">
                    {idx === navState.index ? '> ' : ''}
                    {formatDosAddress(path)}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Address Bar with Friendly Titles & Editable Persistent History Dropdown */}
      <form
        onSubmit={handleAddressSubmit}
        className="relative flex items-center gap-2 border-b border-[var(--xp-bevel-shadow)] bg-[var(--xp-surface)] px-2 py-1"
      >
        <label
          htmlFor={`explorer-addr-${win.id}`}
          className="hidden shrink-0 text-[12px] text-[var(--xp-ink-muted)] @[420px]/explorer:inline"
        >
          Address
        </label>
        <div className="relative flex min-w-0 flex-1 items-center gap-1.5 border border-[var(--xp-input-border)] bg-white px-1.5 py-0.5">
          <XpIcon name={currentAddressIcon} size={15} className="shrink-0" />
          <input
            id={`explorer-addr-${win.id}`}
            type="text"
            value={addressInput}
            onChange={(e) => setAddressInput(e.target.value)}
            className="min-w-0 w-full border-none bg-transparent text-[12px] text-[var(--xp-ink)] outline-none"
            spellCheck={false}
          />
          <button
            type="button"
            aria-label="Toggle visited address history"
            aria-expanded={addressDropdownOpen}
            onClick={() => {
              setNavHistoryDropdownOpen(false);
              setAddressDropdownOpen((open) => !open);
            }}
            className="xp-bevel-outset flex h-4 w-4 shrink-0 items-center justify-center bg-[var(--xp-surface)] text-[9px] text-[var(--xp-ink)]"
          >
            v
          </button>

          {addressDropdownOpen && (
            <div className="xp-menu-popup absolute top-full right-0 left-0 z-30 mt-0.5 max-h-[200px] overflow-y-auto">
              <div className="flex items-center justify-between border-b border-[var(--xp-surface-dim)] px-2 py-1 text-[11px] text-[var(--xp-ink-muted)]">
                <span className="font-bold">Visited Paths ({persistedHistory.length})</span>
                <button
                  type="button"
                  onClick={clearPersistedHistory}
                  className="text-[11px] text-[#003399] underline"
                >
                  Clear History
                </button>
              </div>
              {persistedHistory.length === 0 ? (
                <div className="px-2 py-2 text-[11px] text-[var(--xp-ink-muted)]">
                  No saved navigation history.
                </div>
              ) : (
                persistedHistory.map((path) => (
                  <div
                    key={path}
                    className="flex items-center justify-between gap-1 px-1 hover:bg-[var(--xp-selection-bg)] hover:text-white"
                  >
                    <button
                      type="button"
                      onClick={() => navigateTo(path)}
                      className="flex-1 truncate px-1 py-1 text-left text-[12px]"
                    >
                      {formatDosAddress(path)}
                    </button>
                    <button
                      type="button"
                      aria-label={`Remove ${formatDosAddress(path)} from history`}
                      onClick={(e) => {
                        e.stopPropagation();
                        removeHistoryEntry(path);
                      }}
                      className="px-1.5 py-0.5 text-[10px] font-bold hover:bg-black/20"
                    >
                      X
                    </button>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
        <button type="submit" className="xp-button min-h-[22px] shrink-0 px-3 py-0.5 text-[12px]">
          Go
        </button>
      </form>

      {/* Main Split Body: Light XP Navigation Tree + Content Pane */}
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {/* Desktop Persistent Resizable Navigation Tree Pane */}
        {!isNarrow && desktopSidebarOpen && (
          <>
            <aside
              aria-label="Explorer Navigation Tree"
              style={{ width: `${sidebarWidth}px` }}
              className="h-full shrink-0 overflow-hidden border-r border-[#C8C4B8] bg-white"
            >
              {sidebarContent}
            </aside>
            <div
              role="separator"
              aria-orientation="vertical"
              aria-label="Resize navigation pane"
              onPointerDown={handleStartSidebarResize}
              className="w-[4px] shrink-0 cursor-col-resize bg-[#ECE9D8] hover:bg-[#B8CCE8]"
            />
          </>
        )}

        {/* Narrow / Mobile Slide-Over Navigation Drawer */}
        {isNarrow && mobileDrawerOpen && (
          <>
            <div
              aria-hidden="true"
              onClick={() => setMobileDrawerOpen(false)}
              className="absolute inset-0 z-20 bg-black/30"
            />
            <aside
              aria-label="Explorer Navigation Drawer"
              className="absolute top-0 bottom-0 left-0 z-30 w-[232px] max-w-[82%] border-r border-[#C8C4B8] bg-white shadow-[3px_0_12px_rgba(0,0,0,0.22)]"
            >
              {sidebarContent}
            </aside>
          </>
        )}

        {/* Right White Content Pane */}
        <div
          tabIndex={0}
          data-xp-context="app-handled"
          onKeyDown={handlePaneKeyDown}
          onClick={() => {
            setSelectedPaths([]);
            setAddressDropdownOpen(false);
            setNavHistoryDropdownOpen(false);
          }}
          onContextMenu={handlePaneContextMenu}
          onDragEnter={handleDragEnter}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className="xp-scrollbar relative min-w-0 flex-1 overflow-auto bg-white p-3 outline-none"
          aria-label="Explorer main content"
        >
          {showAboutDialog && (
            <div
              role="dialog"
              aria-label="About Windows Explorer"
              onClick={(e) => e.stopPropagation()}
              className="xp-bevel-outset mb-3 flex items-center justify-between gap-3 bg-[#ECE9D8] px-3 py-2 text-[12px]"
            >
              <div className="flex items-center gap-2">
                <XpIcon name="info" size={20} className="shrink-0" />
                <span>
                  Windows Explorer (Portfolio VFS) features a live recursive folder tree, This PC
                  storage metrics, Gallery, Network shortcuts, drag-drop moves, and IndexedDB sync.
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowAboutDialog(false)}
                className="xp-button min-h-[22px] px-2.5 text-[11px]"
              >
                OK
              </button>
            </div>
          )}

          {/* Special Views OR Standard VFS Folder View */}
          {currentPath === VIRTUAL_THIS_PC_PATH ? (
            <ThisPcView
              nodes={nodes}
              onNavigate={navigateTo}
              onOpenProperties={openProperties}
            />
          ) : currentPath === VIRTUAL_HOME_PATH ? (
            <HomeView nodes={nodes} onNavigate={navigateTo} onOpenNode={openNode} />
          ) : currentPath === VIRTUAL_GALLERY_PATH ? (
            <GalleryView
              nodes={nodes}
              onOpenPhoto={(filePath) => openApp('photo-viewer', { filePath })}
              onTriggerUploadToPictures={() => handleTriggerUpload(VFS_PICTURES_PATH)}
              onOpenPhotoViewerApp={() => openApp('photo-viewer')}
            />
          ) : currentPath === VIRTUAL_NETWORK_PATH ? (
            <NetworkView onLaunchApp={handleLaunchNetworkApp} />
          ) : children.length === 0 ? (
            <div className="flex h-full min-h-[180px] flex-col items-center justify-center gap-2 text-center text-[12px] text-[#5B6070]">
              <XpIcon name={isRecycleBin ? 'recycle-bin' : 'folder-open'} size={36} />
              <div className="font-bold text-[#191B24]">This folder is empty.</div>
              <div>
                {isRecycleBin
                  ? 'Deleted files appear here until permanently removed or restored.'
                  : 'Create a new folder or file from the toolbar, or drop local files here.'}
              </div>
            </div>
          ) : viewMode === 'icons' ? (
            <div
              ref={iconGridRef}
              className="grid grid-cols-[repeat(auto-fill,minmax(108px,1fr))] gap-2"
            >
              {children.map((node) => {
                const isSelected = selectedPaths.includes(node.path);
                const isRenaming = renamingPath === node.path;
                const isCut = cutPathsSet.has(node.path);
                const isFolderDropTarget =
                  node.type === 'folder' && dropTargetPath === node.path;

                return (
                  <div
                    key={node.id}
                    data-xp-context="app-handled"
                    draggable={!isRenaming && !node.readOnly}
                    onDragStart={(e) => handleItemDragStart(node, e)}
                    onDragOver={(e) => {
                      if (node.type !== 'folder' || !hasInternalVfsDrag(e.dataTransfer)) return;
                      e.preventDefault();
                      e.stopPropagation();
                      e.dataTransfer.dropEffect = 'move';
                      setDropTargetPath(node.path);
                    }}
                    onDragLeave={() => {
                      if (dropTargetPath === node.path) setDropTargetPath(null);
                    }}
                    onDrop={(e) => {
                      if (node.type !== 'folder') return;
                      handleMoveDropIntoFolder(node.path, e);
                    }}
                    onClick={(event) => handleSelectItem(node, event)}
                    onContextMenu={(event) => handleItemContextMenu(node, event)}
                    onDoubleClick={(event) => {
                      event.stopPropagation();
                      if (!isRenaming) openNode(node);
                    }}
                    className={`flex flex-col items-center ${isCut ? 'opacity-50' : ''}`}
                  >
                    <button
                      type="button"
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' && !isRenaming && !event.altKey) {
                          event.preventDefault();
                          openNode(node);
                        }
                      }}
                      aria-pressed={isSelected}
                      className={`flex w-[104px] cursor-pointer flex-col items-center gap-1 rounded-[2px] p-1.5 text-center focus-visible:outline-2 focus-visible:outline-[#0054E3] ${
                        isFolderDropTarget
                          ? 'bg-[#316AC5]/25 outline outline-2 outline-[#0054E3]'
                          : isSelected
                            ? 'bg-[#316AC5]/15'
                            : 'hover:bg-[#EBF3FD]'
                      }`}
                    >
                      <XpIcon
                        name={node.icon ?? (node.type === 'folder' ? 'folder' : 'txt-file')}
                        size={32}
                      />
                      {!isRenaming && (
                        <span
                          className={`line-clamp-2 max-w-[98px] px-1 text-[12px] leading-tight ${
                            isSelected
                              ? 'bg-[var(--xp-selection-bg)] text-[var(--xp-selection-text)]'
                              : 'text-[#191B24]'
                          }`}
                          style={{ wordBreak: 'normal', overflowWrap: 'break-word' }}
                        >
                          {node.name}
                        </span>
                      )}
                    </button>

                    {isRenaming && (
                      <input
                        ref={renameInputRef}
                        type="text"
                        value={renameDraft}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) => setRenameDraft(e.target.value)}
                        onBlur={handleCommitRename}
                        onKeyDown={(e) => {
                          e.stopPropagation();
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleCommitRename();
                          } else if (e.key === 'Escape') {
                            e.preventDefault();
                            setRenamingPath(null);
                          }
                        }}
                        className="xp-input mt-0.5 w-[100px] px-1 py-0 text-center text-[11px]"
                        aria-label="Rename item"
                      />
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-[12px]">
                <thead>
                  <tr className="border-b border-[var(--xp-bevel-shadow)] bg-[#ECE9D8] text-[11px] font-bold text-[#191B24]">
                    <th className="px-2 py-1">Name</th>
                    <th className="w-[90px] px-2 py-1 text-right">Size</th>
                    <th className="w-[130px] px-2 py-1">Type</th>
                    <th className="w-[145px] px-2 py-1">Date Modified</th>
                  </tr>
                </thead>
                <tbody ref={detailsListRef}>
                  {children.map((node) => {
                    const isSelected = selectedPaths.includes(node.path);
                    const isRenaming = renamingPath === node.path;
                    const isCut = cutPathsSet.has(node.path);
                    const isFolderDropTarget =
                      node.type === 'folder' && dropTargetPath === node.path;

                    return (
                      <tr
                        key={node.id}
                        data-xp-context="app-handled"
                        draggable={!isRenaming && !node.readOnly}
                        onDragStart={(e) => handleItemDragStart(node, e)}
                        onDragOver={(e) => {
                          if (node.type !== 'folder' || !hasInternalVfsDrag(e.dataTransfer)) return;
                          e.preventDefault();
                          e.stopPropagation();
                          e.dataTransfer.dropEffect = 'move';
                          setDropTargetPath(node.path);
                        }}
                        onDragLeave={() => {
                          if (dropTargetPath === node.path) setDropTargetPath(null);
                        }}
                        onDrop={(e) => {
                          if (node.type !== 'folder') return;
                          handleMoveDropIntoFolder(node.path, e);
                        }}
                        onClick={(event) => handleSelectItem(node, event)}
                        onContextMenu={(event) => handleItemContextMenu(node, event)}
                        onDoubleClick={(event) => {
                          event.stopPropagation();
                          if (!isRenaming) openNode(node);
                        }}
                        className={`cursor-pointer select-none ${isCut ? 'opacity-50' : ''} ${
                          isFolderDropTarget
                            ? 'bg-[#316AC5]/30'
                            : isSelected
                              ? 'bg-[var(--xp-selection-bg)] text-[var(--xp-selection-text)]'
                              : 'hover:bg-[#EBF3FD]'
                        }`}
                      >
                        <td className="px-2 py-1">
                          <div className="flex items-center gap-2">
                            <XpIcon
                              name={node.icon ?? (node.type === 'folder' ? 'folder' : 'txt-file')}
                              size={16}
                              className="shrink-0"
                            />
                            {isRenaming ? (
                              <input
                                ref={renameInputRef}
                                type="text"
                                value={renameDraft}
                                onClick={(e) => e.stopPropagation()}
                                onChange={(e) => setRenameDraft(e.target.value)}
                                onBlur={handleCommitRename}
                                onKeyDown={(e) => {
                                  e.stopPropagation();
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    handleCommitRename();
                                  } else if (e.key === 'Escape') {
                                    e.preventDefault();
                                    setRenamingPath(null);
                                  }
                                }}
                                className="xp-input px-1 py-0 text-[12px] text-[#191B24]"
                                aria-label="Rename item"
                              />
                            ) : (
                              <span className="truncate">{node.name}</span>
                            )}
                          </div>
                        </td>
                        <td className="px-2 py-1 text-right tabular-nums">
                          {formatFileSize(node)}
                        </td>
                        <td className="px-2 py-1">{describeNodeType(node)}</td>
                        <td className="px-2 py-1 tabular-nums">
                          {formatTimestamp(node.updatedAt)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {isDragOver && (
            <div className="pointer-events-none absolute inset-2 flex items-center justify-center border-2 border-dashed border-[#0054E3] bg-[#E8F1FD]/90">
              <div className="xp-bevel-outset flex items-center gap-2.5 bg-[#ECE9D8] px-4 py-2.5 text-[12px] text-[#191B24]">
                <XpIcon name="folder-open" size={24} />
                <div>
                  <div className="font-bold">Drop files into {formatDosAddress(currentPath)}</div>
                  <div className="text-[11px] text-[#434655]">
                    Supports .mp4, .webm, .jpg, .png, .html, .css, .js, .json, .md, and .txt
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Status Bar */}
      <div className="xp-statusbar justify-between">
        <div className="xp-statusbar-pane min-w-[120px] flex-1 truncate">{statusLeftText}</div>
        <div className="xp-statusbar-pane hidden @[480px]/explorer:block">
          {isVirtualView
            ? formatDosAddress(currentPath)
            : primarySelectedNode
              ? `${describeNodeType(primarySelectedNode)}${
                  primarySelectedNode.type === 'file'
                    ? ` | ${formatFileSize(primarySelectedNode)}`
                    : ''
                }`
              : formatDosAddress(currentPath)}
        </div>
      </div>
    </div>
  );
}

export default ExplorerApp;
