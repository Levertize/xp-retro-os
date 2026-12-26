import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAutoAnimate } from '@formkit/auto-animate/react';
import type { AppComponentProps } from '@/apps/registryComponents';
import { XpIcon } from '@/components/icons/XpIcons';
import { AppMenuBar, type MenuConfig } from '@/components/window/AppMenuBar';
import { retroAudio } from '@/core/audio/retroAudio';
import { useContextMenuStore } from '@/stores/useContextMenuStore';
import { useSystemStore } from '@/stores/useSystemStore';
import {
  joinVfsPath,
  normalizeVfsPath,
  useVfsStore,
  VFS_DESKTOP_PATH,
  VFS_DOCUMENTS_PATH,
  VFS_PICTURES_PATH,
  VFS_PROJECTS_PATH,
  VFS_RECYCLE_PATH,
  VFS_ROOT_PATH,
} from '@/stores/useVfsStore';
import { useWindowStore } from '@/stores/useWindowStore';
import type { ContextMenuEntry, IconKey, LunaTheme, VfsNode } from '@/types/os';

type ViewMode = 'icons' | 'details';

const EXPLORER_HISTORY_STORAGE_KEY = 'xp-retro-os:explorer-history';
const MAX_PERSISTED_HISTORY = 40;
const VFS_DRAG_MIME = 'application/x-xp-vfs-path';
const IMAGE_EXT_REGEX = /\.(png|jpe?g|bmp|gif|webp|avif|svg)$/i;
const URL_EXT_REGEX = /\.url$/i;

function formatDosAddress(path: string): string {
  const normalized = normalizeVfsPath(path);
  if (normalized === VFS_ROOT_PATH) return 'C:\\';
  return normalized.replace(/\//g, '\\');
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
  if (node.type === 'folder') return 'File Folder';
  if (IMAGE_EXT_REGEX.test(node.name) || node.mimeType?.startsWith('image/')) {
    return 'Image File';
  }
  if (URL_EXT_REGEX.test(node.name)) return 'Internet Shortcut';
  if (/\.md$/i.test(node.name)) return 'Markdown Document';
  if (/\.json$/i.test(node.name)) return 'JSON File';
  return 'Text Document';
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

function parseShortcutUrl(content?: string): string {
  if (!content) return 'http://projects.local/';
  const match = content.match(/^URL=(.+)$/im);
  if (match && match[1]) {
    return match[1].trim();
  }
  const trimmed = content.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return 'http://projects.local/';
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

function getTaskPanePalette(theme: LunaTheme): {
  paneBg: string;
  cardHeaderBg: string;
  cardHeaderText: string;
  cardBodyBg: string;
  cardBorder: string;
  linkText: string;
} {
  if (theme === 'olive-green') {
    return {
      paneBg: 'linear-gradient(180deg, #BCCB93 0%, #99AC6A 100%)',
      cardHeaderBg: 'linear-gradient(90deg, #F4F7EA 0%, #DCE6C2 100%)',
      cardHeaderText: '#3A4C1F',
      cardBodyBg: '#F4F6EC',
      cardBorder: '#FFFFFF',
      linkText: '#324A14',
    };
  }
  if (theme === 'silver') {
    return {
      paneBg: 'linear-gradient(180deg, #C8CAD6 0%, #9FA2B2 100%)',
      cardHeaderBg: 'linear-gradient(90deg, #FFFFFF 0%, #D9DBE5 100%)',
      cardHeaderText: '#2A2D38',
      cardBodyBg: '#F2F3F7',
      cardBorder: '#FFFFFF',
      linkText: '#283254',
    };
  }
  return {
    paneBg: 'linear-gradient(180deg, #7BA2E7 0%, #6375D6 100%)',
    cardHeaderBg: 'linear-gradient(90deg, #FFFFFF 0%, #C6D8FA 100%)',
    cardHeaderText: '#215DC6',
    cardBodyBg: '#D6DFF7',
    cardBorder: '#FFFFFF',
    linkText: '#215DC6',
  };
}

export function ExplorerApp({ window: win }: AppComponentProps): React.ReactElement {
  const theme = useSystemStore((s) => s.theme);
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

  const paramInitialPath =
    (typeof win.params?.initialPath === 'string' && win.params.initialPath) ||
    (typeof win.params?.folderPath === 'string' && win.params.folderPath) ||
    VFS_ROOT_PATH;

  const resolvedStartPath = useMemo(() => {
    const normalized = normalizeVfsPath(paramInitialPath);
    const existing = useVfsStore.getState().nodes[normalized];
    if (existing && existing.type === 'folder') return normalized;
    return VFS_ROOT_PATH;
  }, [paramInitialPath]);

  const [navState, setNavState] = useState<{ stack: string[]; index: number }>(() => ({
    stack: [resolvedStartPath],
    index: 0,
  }));
  const currentPath = navState.stack[navState.index] ?? VFS_ROOT_PATH;

  const [persistedHistory, setPersistedHistory] = useState<string[]>(() => {
    const initial = readPersistedHistory();
    if (!initial.includes(resolvedStartPath)) {
      const merged = [resolvedStartPath, ...initial].slice(0, MAX_PERSISTED_HISTORY);
      writePersistedHistory(merged);
      return merged;
    }
    return initial;
  });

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

  const recordVisitedPath = useCallback((path: string) => {
    const normalized = normalizeVfsPath(path);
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
    const folderNode = nodes[currentPath];
    const nextTitle =
      currentPath === VFS_ROOT_PATH ? 'My Computer' : folderNode?.name ?? 'Windows Explorer';
    updateWindowTitle(win.id, nextTitle);
  }, [currentPath, nodes, updateWindowTitle, win.id]);

  useEffect(() => {
    if (renamingPath && renameInputRef.current) {
      renameInputRef.current.focus();
      renameInputRef.current.select();
    }
  }, [renamingPath]);

  const children = useMemo<VfsNode[]>(() => {
    return Object.values(nodes)
      .filter((node) => node.parentPath === currentPath)
      .sort((a, b) => {
        if (a.type !== b.type) return a.type === 'folder' ? -1 : 1;
        return a.name.localeCompare(b.name);
      });
  }, [currentPath, nodes]);

  const selectedNodes = useMemo<VfsNode[]>(() => {
    return selectedPaths
      .map((path) => nodes[path])
      .filter((node): node is VfsNode => Boolean(node && node.parentPath === currentPath));
  }, [currentPath, nodes, selectedPaths]);

  const primarySelectedNode = selectedNodes[selectedNodes.length - 1] ?? null;

  const cutPathsSet = useMemo(() => {
    if (!clipboard || clipboard.mode !== 'cut') return new Set<string>();
    return new Set(clipboard.paths);
  }, [clipboard]);

  const navigateTo = useCallback(
    (targetPath: string) => {
      const normalized = normalizeVfsPath(targetPath);
      const target = useVfsStore.getState().nodes[normalized];
      if (!target || target.type !== 'folder') {
        retroAudio.playError();
        setStatusMessage(`Folder not found: ${formatDosAddress(targetPath)}`);
        return;
      }

      setStatusMessage(null);
      setSelectedPaths([]);
      setRenamingPath(null);
      setAddressDropdownOpen(false);
      setNavHistoryDropdownOpen(false);
      recordVisitedPath(normalized);

      setNavState((prev) => {
        if (prev.stack[prev.index] === normalized) return prev;
        const nextStack = [...prev.stack.slice(0, prev.index + 1), normalized];
        return { stack: nextStack, index: nextStack.length - 1 };
      });
    },
    [recordVisitedPath],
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

  const handleUp = useCallback(() => {
    const currentFolder = nodes[currentPath];
    if (!currentFolder?.parentPath) return;
    retroAudio.playClick();
    navigateTo(currentFolder.parentPath);
  }, [currentPath, navigateTo, nodes]);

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

      if (URL_EXT_REGEX.test(node.name)) {
        openApp('ie6', { url: parseShortcutUrl(node.content) });
        return;
      }

      if (IMAGE_EXT_REGEX.test(node.name) || node.mimeType?.startsWith('image/')) {
        openApp(useSystemStore.getState().defaultImageApp, { filePath: node.path });
        return;
      }

      openApp(useSystemStore.getState().defaultTextApp, { filePath: node.path });
    },
    [navigateTo, openApp],
  );

  const openProperties = useCallback(
    (targetPath: string) => {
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

      const normalized = normalizeVfsPath(raw);
      const exact = useVfsStore.getState().nodes[normalized];
      if (exact) {
        openNode(exact);
        return;
      }

      const relative = joinVfsPath(currentPath, raw);
      const child = useVfsStore.getState().nodes[relative];
      if (child) {
        openNode(child);
        return;
      }

      retroAudio.playError();
      setStatusMessage(`Cannot find '${raw}'. Check the spelling and try again.`);
    },
    [addressInput, currentPath, openNode],
  );

  const handleNewFolder = useCallback(() => {
    retroAudio.playClick();
    const currentNodes = useVfsStore.getState().nodes;
    const name = getUniqueChildName(currentPath, 'New Folder', '', currentNodes);
    const created = createFolder(currentPath, name);
    setSelectedPaths([created.path]);
    setRenamingPath(created.path);
    setRenameDraft(created.name);
    setStatusMessage(`Created folder "${created.name}"`);
  }, [createFolder, currentPath]);

  const handleNewTextDocument = useCallback(() => {
    retroAudio.playClick();
    const currentNodes = useVfsStore.getState().nodes;
    const name = getUniqueChildName(currentPath, 'New Text Document', '.txt', currentNodes);
    const created = createFile(currentPath, name, '', 'text/plain');
    setSelectedPaths([created.path]);
    setRenamingPath(created.path);
    setRenameDraft(created.name);
    setStatusMessage(`Created "${created.name}"`);
  }, [createFile, currentPath]);

  const handleTriggerUpload = useCallback(() => {
    retroAudio.playClick();
    fileInputRef.current?.click();
  }, []);

  const handleFileInputChange = useCallback(
    async (event: React.ChangeEvent<HTMLInputElement>) => {
      const files = event.target.files;
      if (!files || files.length === 0) return;

      const imported = await importHostFiles(files, currentPath);
      event.target.value = '';

      if (imported.length > 0) {
        retroAudio.playClick();
        setSelectedPaths(imported.map((item) => item.path));
        setStatusMessage(
          `Imported ${imported.length} ${imported.length === 1 ? 'file' : 'files'} into ${formatDosAddress(currentPath)}`,
        );
      } else {
        retroAudio.playError();
        setStatusMessage(
          'No supported files selected (.txt, .md, .json, .png, .jpg, .webp, .gif).',
        );
      }
    },
    [currentPath, importHostFiles],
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
    if (currentPath === VFS_RECYCLE_PATH) return;
    const pasted = pasteClipboard(currentPath);
    if (pasted.length > 0) {
      retroAudio.playClick();
      setSelectedPaths(pasted.map((n) => n.path));
      setStatusMessage(
        `Pasted ${pasted.length} ${pasted.length === 1 ? 'item' : 'items'} into ${formatDosAddress(currentPath)}.`,
      );
    }
  }, [currentPath, pasteClipboard]);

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
      } else if (event.key === 'Backspace' && currentPath !== VFS_ROOT_PATH) {
        event.preventDefault();
        handleUp();
      }
    },
    [
      children,
      clipboard,
      currentPath,
      handleCopySelected,
      handleCutSelected,
      handleDeleteNodes,
      handlePasteHere,
      handleStartRename,
      handleUp,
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
      if (!hasInternalVfsDrag(event.dataTransfer)) return;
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

  const handleDragEnter = useCallback((event: React.DragEvent<HTMLDivElement>) => {
    if (!hasHostFiles(event.dataTransfer)) return;
    event.preventDefault();
    event.stopPropagation();
    dragCounterRef.current += 1;
    setIsDragOver(true);
  }, []);

  const handleDragOver = useCallback((event: React.DragEvent<HTMLDivElement>) => {
    if (!hasHostFiles(event.dataTransfer)) return;
    event.preventDefault();
    event.stopPropagation();
    event.dataTransfer.dropEffect = 'copy';
  }, []);

  const handleDragLeave = useCallback((event: React.DragEvent<HTMLDivElement>) => {
    if (!hasHostFiles(event.dataTransfer)) return;
    event.preventDefault();
    event.stopPropagation();
    dragCounterRef.current = Math.max(0, dragCounterRef.current - 1);
    if (dragCounterRef.current === 0) {
      setIsDragOver(false);
    }
  }, []);

  const handleDrop = useCallback(
    async (event: React.DragEvent<HTMLDivElement>) => {
      if (!hasHostFiles(event.dataTransfer)) return;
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
          'Unsupported file type. Drop .txt, .md, .json, .png, .jpg, .webp, or .gif.',
        );
      }
    },
    [currentPath, importHostFiles],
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

      const entries: ContextMenuEntry[] = [
        {
          id: 'exp-open',
          label: 'Open',
          onSelect: () => openNode(node),
        },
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

      const isRecycle = currentPath === VFS_RECYCLE_PATH;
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
          disabled: !hasClipboard || isRecycle,
          onSelect: handlePasteHere,
        },
        { type: 'separator', id: 'pane-sep-3' },
        {
          id: 'pane-new-folder',
          label: 'New Folder',
          disabled: isRecycle,
          onSelect: handleNewFolder,
        },
        {
          id: 'pane-new-txt',
          label: 'New Text Document',
          disabled: isRecycle,
          onSelect: handleNewTextDocument,
        },
        { type: 'separator', id: 'pane-sep-4' },
        ...(isRecycle
          ? [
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
      openContextMenu,
      openProperties,
      viewMode,
    ],
  );

  const isRecycleBin = currentPath === VFS_RECYCLE_PATH;
  const canModifyPrimary = Boolean(primarySelectedNode && !primarySelectedNode.readOnly);
  const canPaste = Boolean(clipboard && clipboard.paths.length > 0 && !isRecycleBin);

  const menus = useMemo<MenuConfig[]>(
    () => [
      {
        label: 'File',
        items: [
          { label: 'New Folder', onSelect: handleNewFolder, disabled: isRecycleBin },
          { label: 'New Text Document', onSelect: handleNewTextDocument, disabled: isRecycleBin },
          { label: 'Upload from PC...', onSelect: handleTriggerUpload, disabled: isRecycleBin },
          { type: 'separator' },
          {
            label: 'Properties',
            shortcut: 'Alt+Enter',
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
          { label: 'Icons', checked: viewMode === 'icons', onSelect: () => setViewMode('icons') },
          {
            label: 'Details',
            checked: viewMode === 'details',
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
      openProperties,
      primarySelectedNode,
      selectedNodes,
      viewMode,
      win.id,
    ],
  );

  const panePalette = getTaskPanePalette(theme);
  const currentFolderNode = nodes[currentPath];
  const currentFolderIcon: IconKey =
    currentPath === VFS_ROOT_PATH
      ? 'my-computer'
      : currentPath === VFS_RECYCLE_PATH
        ? 'recycle-bin'
        : 'folder-open';

  const places: ReadonlyArray<{ label: string; path: string; icon: IconKey }> = [
    { label: 'Desktop', path: VFS_DESKTOP_PATH, icon: 'folder' },
    { label: 'My Documents', path: VFS_DOCUMENTS_PATH, icon: 'folder' },
    { label: 'My Pictures', path: VFS_PICTURES_PATH, icon: 'image-file' },
    { label: 'My Projects', path: VFS_PROJECTS_PATH, icon: 'folder' },
    { label: 'My Computer', path: VFS_ROOT_PATH, icon: 'my-computer' },
    { label: 'Recycle Bin', path: VFS_RECYCLE_PATH, icon: 'recycle-bin' },
  ];

  const selectionTotalBytes = useMemo(
    () => selectedNodes.reduce((sum, node) => sum + (node.type === 'file' ? node.size : 0), 0),
    [selectedNodes],
  );

  const statusLeftText = statusMessage
    ? statusMessage
    : selectedNodes.length > 0
      ? `${selectedNodes.length} ${selectedNodes.length === 1 ? 'object' : 'objects'} selected${
          selectionTotalBytes > 0 ? ` (${formatBytesShort(selectionTotalBytes)})` : ''
        }`
      : `${children.length} ${children.length === 1 ? 'object' : 'objects'}`;

  return (
    <div className="relative flex h-full w-full flex-col bg-[var(--xp-surface)] text-[var(--xp-ink)]">
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept=".txt,.md,.json,.png,.jpg,.jpeg,.webp,.gif,.avif,.bmp,.svg"
        onChange={handleFileInputChange}
        className="hidden"
        aria-hidden="true"
      />

      <AppMenuBar menus={menus} />

      {/* Navigation Toolbar */}
      <div className="relative flex items-center gap-1 border-b border-[var(--xp-bevel-shadow)] bg-[var(--xp-surface)] px-2 py-1">
        <button
          type="button"
          onClick={handleBack}
          disabled={navState.index <= 0}
          className="xp-button min-h-[24px] px-2 py-0.5 text-[12px]"
          title="Back"
          aria-label="Navigate Back"
        >
          <XpIcon name="back" size={16} />
          <span>Back</span>
        </button>

        <button
          type="button"
          onClick={handleForward}
          disabled={navState.index >= navState.stack.length - 1}
          className="xp-button min-h-[24px] px-2 py-0.5 text-[12px]"
          title="Forward"
          aria-label="Navigate Forward"
        >
          <XpIcon name="forward" size={16} />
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
          disabled={currentPath === VFS_ROOT_PATH}
          className="xp-button min-h-[24px] px-2 py-0.5 text-[12px]"
          title="Up one level"
          aria-label="Up one level"
        >
          <XpIcon name="up" size={16} />
          <span>Up</span>
        </button>

        <div className="mx-1 h-5 w-px bg-[var(--xp-bevel-shadow)]" aria-hidden="true" />

        <button
          type="button"
          onClick={handleRefresh}
          className="xp-button min-h-[24px] px-2.5 py-0.5 text-[12px]"
        >
          Refresh
        </button>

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

      {/* Address Bar with Editable Persistent History Dropdown */}
      <form
        onSubmit={handleAddressSubmit}
        className="relative flex items-center gap-2 border-b border-[var(--xp-bevel-shadow)] bg-[var(--xp-surface)] px-2 py-1"
      >
        <label
          htmlFor={`explorer-addr-${win.id}`}
          className="shrink-0 text-[12px] text-[var(--xp-ink-muted)]"
        >
          Address
        </label>
        <div className="relative flex flex-1 items-center gap-1.5 border border-[var(--xp-input-border)] bg-white px-1.5 py-0.5">
          <XpIcon name={currentFolderIcon} size={15} className="shrink-0" />
          <input
            id={`explorer-addr-${win.id}`}
            type="text"
            value={addressInput}
            onChange={(e) => setAddressInput(e.target.value)}
            className="w-full border-none bg-transparent text-[12px] text-[var(--xp-ink)] outline-none"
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
        <button type="submit" className="xp-button min-h-[22px] px-3 py-0.5 text-[12px]">
          Go
        </button>
      </form>

      {/* Main Split Body */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Left Blue-Gradient XP Task Pane */}
        <aside
          aria-label="Explorer Tasks"
          className="xp-scrollbar flex w-[196px] shrink-0 flex-col gap-3 overflow-y-auto p-2.5"
          style={{ background: panePalette.paneBg }}
        >
          {/* File and Folder Tasks */}
          <section className="overflow-hidden rounded-t-[4px] border border-white/80 shadow-[0_1px_2px_rgba(0,0,0,0.18)]">
            <div
              className="px-2.5 py-1.5 text-[12px] font-bold"
              style={{
                background: panePalette.cardHeaderBg,
                color: panePalette.cardHeaderText,
              }}
            >
              {isRecycleBin ? 'Recycle Bin Tasks' : 'File and Folder Tasks'}
            </div>
            <div
              className="flex flex-col gap-1 px-2.5 py-2 text-[12px]"
              style={{ backgroundColor: panePalette.cardBodyBg, color: panePalette.linkText }}
            >
              {!isRecycleBin ? (
                <>
                  <button
                    type="button"
                    onClick={handleNewFolder}
                    className="flex cursor-pointer items-center gap-2 rounded-[2px] py-0.5 text-left hover:underline"
                  >
                    <XpIcon name="folder" size={16} className="shrink-0" />
                    <span>Make a new folder</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleNewTextDocument}
                    className="flex cursor-pointer items-center gap-2 rounded-[2px] py-0.5 text-left hover:underline"
                  >
                    <XpIcon name="txt-file" size={16} className="shrink-0" />
                    <span>New text document</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleTriggerUpload}
                    className="flex cursor-pointer items-center gap-2 rounded-[2px] py-0.5 text-left hover:underline"
                  >
                    <XpIcon name="up" size={16} className="shrink-0" />
                    <span>Upload from PC</span>
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={handleEmptyRecycleBin}
                    disabled={children.length === 0}
                    className="flex cursor-pointer items-center gap-2 rounded-[2px] py-0.5 text-left hover:underline disabled:opacity-50"
                  >
                    <XpIcon name="recycle-bin" size={16} className="shrink-0" />
                    <span>Empty the Recycle Bin</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleRestoreAllRecycle}
                    disabled={children.length === 0}
                    className="flex cursor-pointer items-center gap-2 rounded-[2px] py-0.5 text-left hover:underline disabled:opacity-50"
                  >
                    <XpIcon name="restore-os" size={16} className="shrink-0" />
                    <span>Restore all items</span>
                  </button>
                  {selectedNodes.length > 0 && (
                    <button
                      type="button"
                      onClick={() => handleRestoreSelected()}
                      className="flex cursor-pointer items-center gap-2 rounded-[2px] py-0.5 text-left hover:underline"
                    >
                      <XpIcon name="restore-os" size={16} className="shrink-0" />
                      <span>Restore this item</span>
                    </button>
                  )}
                </>
              )}

              {canModifyPrimary && (
                <>
                  <div className="my-0.5 h-px bg-black/10" />
                  <button
                    type="button"
                    onClick={() => handleStartRename()}
                    className="flex cursor-pointer items-center gap-2 rounded-[2px] py-0.5 text-left hover:underline"
                  >
                    <XpIcon name="notepad" size={15} className="shrink-0" />
                    <span>Rename selected</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteNodes(selectedNodes)}
                    className="flex cursor-pointer items-center gap-2 rounded-[2px] py-0.5 text-left hover:underline"
                  >
                    <XpIcon name="recycle-bin" size={15} className="shrink-0" />
                    <span>Delete selected</span>
                  </button>
                </>
              )}

              {primarySelectedNode && (
                <button
                  type="button"
                  onClick={() => openProperties(primarySelectedNode.path)}
                  className="flex cursor-pointer items-center gap-2 rounded-[2px] py-0.5 text-left hover:underline"
                >
                  <XpIcon name="properties" size={15} className="shrink-0" />
                  <span>View properties</span>
                </button>
              )}
            </div>
          </section>

          {/* Other Places (also drop targets for moving files!) */}
          <section className="overflow-hidden rounded-t-[4px] border border-white/80 shadow-[0_1px_2px_rgba(0,0,0,0.18)]">
            <div
              className="px-2.5 py-1.5 text-[12px] font-bold"
              style={{
                background: panePalette.cardHeaderBg,
                color: panePalette.cardHeaderText,
              }}
            >
              Other Places
            </div>
            <div
              className="flex flex-col gap-1 px-2.5 py-2 text-[12px]"
              style={{ backgroundColor: panePalette.cardBodyBg, color: panePalette.linkText }}
            >
              {places.map((place) => {
                const isDropHere = dropTargetPath === place.path;
                return (
                  <button
                    key={place.path}
                    type="button"
                    onClick={() => {
                      retroAudio.playClick();
                      navigateTo(place.path);
                    }}
                    onDragOver={(e) => {
                      if (!hasInternalVfsDrag(e.dataTransfer)) return;
                      e.preventDefault();
                      e.dataTransfer.dropEffect = 'move';
                      setDropTargetPath(place.path);
                    }}
                    onDragLeave={() => {
                      if (dropTargetPath === place.path) setDropTargetPath(null);
                    }}
                    onDrop={(e) => handleMoveDropIntoFolder(place.path, e)}
                    className={`flex cursor-pointer items-center gap-2 rounded-[2px] px-1 py-0.5 text-left hover:underline ${
                      currentPath === place.path ? 'font-bold' : ''
                    } ${isDropHere ? 'bg-[#316AC5] text-white' : ''}`}
                  >
                    <XpIcon name={place.icon} size={16} className="shrink-0" />
                    <span className="truncate">{place.label}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Details Card */}
          <section className="overflow-hidden rounded-t-[4px] border border-white/80 shadow-[0_1px_2px_rgba(0,0,0,0.18)]">
            <div
              className="px-2.5 py-1.5 text-[12px] font-bold"
              style={{
                background: panePalette.cardHeaderBg,
                color: panePalette.cardHeaderText,
              }}
            >
              Details
            </div>
            <div
              className="px-2.5 py-2 text-[11px] leading-snug text-[#191B24]"
              style={{ backgroundColor: panePalette.cardBodyBg }}
            >
              {selectedNodes.length > 1 ? (
                <div className="space-y-1">
                  <div className="font-bold">{selectedNodes.length} items selected</div>
                  {selectionTotalBytes > 0 && (
                    <div>
                      <span className="text-[#434655]">Total size: </span>
                      <span className="tabular-nums">{formatBytesShort(selectionTotalBytes)}</span>
                    </div>
                  )}
                </div>
              ) : primarySelectedNode ? (
                <div className="space-y-1">
                  <div className="break-words font-bold">{primarySelectedNode.name}</div>
                  <div className="text-[#434655]">{describeNodeType(primarySelectedNode)}</div>
                  <div>
                    <span className="text-[#434655]">Modified: </span>
                    <span className="tabular-nums">
                      {formatTimestamp(primarySelectedNode.updatedAt)}
                    </span>
                  </div>
                  {primarySelectedNode.type === 'file' && (
                    <div>
                      <span className="text-[#434655]">Size: </span>
                      <span className="tabular-nums">{formatFileSize(primarySelectedNode)}</span>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-1">
                  <div className="font-bold">{currentFolderNode?.name ?? 'Local Disk (C:)'}</div>
                  <div className="text-[#434655]">System Folder</div>
                  <div>
                    {children.length} {children.length === 1 ? 'item' : 'items'}
                  </div>
                </div>
              )}
            </div>
          </section>
        </aside>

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
          className="xp-scrollbar relative flex-1 overflow-auto bg-white p-3 outline-none"
          aria-label="Folder contents"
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
                  Windows Explorer (Portfolio VFS) persists files in IndexedDB, supports drag-drop
                  moves, clipboard Cut/Copy/Paste, and full Properties.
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

          {children.length === 0 ? (
            <div className="flex h-full min-h-[180px] flex-col items-center justify-center gap-2 text-center text-[12px] text-[#5B6070]">
              <XpIcon name={isRecycleBin ? 'recycle-bin' : 'folder-open'} size={36} />
              <div className="font-bold text-[#191B24]">This folder is empty.</div>
              <div>
                {isRecycleBin
                  ? 'Deleted files appear here until permanently removed or restored.'
                  : 'Create a new file, right-click to paste, or drop local .txt, .md, or .png files here.'}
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
                      <td className="tabular-nums px-2 py-1 text-right">
                        {formatFileSize(node)}
                      </td>
                      <td className="px-2 py-1">{describeNodeType(node)}</td>
                      <td className="tabular-nums px-2 py-1">
                        {formatTimestamp(node.updatedAt)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}

          {isDragOver && (
            <div className="pointer-events-none absolute inset-2 flex items-center justify-center border-2 border-dashed border-[#0054E3] bg-[#E8F1FD]/90">
              <div className="xp-bevel-outset flex items-center gap-2.5 bg-[#ECE9D8] px-4 py-2.5 text-[12px] text-[#191B24]">
                <XpIcon name="folder-open" size={24} />
                <div>
                  <div className="font-bold">Drop files into {formatDosAddress(currentPath)}</div>
                  <div className="text-[11px] text-[#434655]">
                    Supports .txt, .md, .json, .png, .jpg, .webp, and .gif
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Status Bar */}
      <div className="xp-statusbar justify-between">
        <div className="xp-statusbar-pane min-w-[140px] flex-1 truncate">{statusLeftText}</div>
        <div className="xp-statusbar-pane hidden sm:block">
          Right-click or drag items to organize
        </div>
      </div>
    </div>
  );
}

export default ExplorerApp;
