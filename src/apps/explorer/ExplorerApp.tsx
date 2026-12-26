import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAutoAnimate } from '@formkit/auto-animate/react';
import type { AppComponentProps } from '@/apps/registryComponents';
import { XpIcon } from '@/components/icons/XpIcons';
import { AppMenuBar, type MenuConfig } from '@/components/window/AppMenuBar';
import { retroAudio } from '@/core/audio/retroAudio';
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
import type { IconKey, LunaTheme, VfsNode } from '@/types/os';

type ViewMode = 'icons' | 'details';

const IMAGE_EXT_REGEX = /\.(png|jpe?g|bmp|gif|webp)$/i;
const URL_EXT_REGEX = /\.url$/i;

function formatDosAddress(path: string): string {
  const normalized = normalizeVfsPath(path);
  if (normalized === VFS_ROOT_PATH) return 'C:\\';
  return normalized.replace(/\//g, '\\');
}

function formatFileSize(node: VfsNode): string {
  if (node.type === 'folder') return '';
  if (node.size < 1024) return `${node.size} bytes`;
  if (node.size < 1024 * 1024) return `${(node.size / 1024).toFixed(1)} KB`;
  return `${(node.size / (1024 * 1024)).toFixed(2)} MB`;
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
  const createFile = useVfsStore((s) => s.createFile);
  const createFolder = useVfsStore((s) => s.createFolder);
  const renameNode = useVfsStore((s) => s.renameNode);
  const deleteNode = useVfsStore((s) => s.deleteNode);
  const restoreFromRecycleBin = useVfsStore((s) => s.restoreFromRecycleBin);
  const emptyRecycleBin = useVfsStore((s) => s.emptyRecycleBin);
  const importHostFiles = useVfsStore((s) => s.importHostFiles);

  const openApp = useWindowStore((s) => s.openApp);
  const closeWindow = useWindowStore((s) => s.closeWindow);
  const updateWindowTitle = useWindowStore((s) => s.updateWindowTitle);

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

  const [history, setHistory] = useState<string[]>([resolvedStartPath]);
  const [historyIndex, setHistoryIndex] = useState<number>(0);
  const currentPath = history[historyIndex] ?? VFS_ROOT_PATH;

  const [addressInput, setAddressInput] = useState<string>(() => formatDosAddress(currentPath));
  const [viewMode, setViewMode] = useState<ViewMode>('icons');
  const [selectedPath, setSelectedPath] = useState<string | null>(null);
  const [renamingPath, setRenamingPath] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState<string>('');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [showAboutDialog, setShowAboutDialog] = useState<boolean>(false);
  const [isDragOver, setIsDragOver] = useState<boolean>(false);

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

  // Sync window title and address bar whenever currentPath changes
  useEffect(() => {
    setAddressInput(formatDosAddress(currentPath));
    const folderNode = nodes[currentPath];
    const nextTitle =
      currentPath === VFS_ROOT_PATH ? 'My Computer' : folderNode?.name ?? 'Windows Explorer';
    updateWindowTitle(win.id, nextTitle);
  }, [currentPath, nodes, updateWindowTitle, win.id]);

  // Focus inline rename input when entering rename mode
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

  const selectedNode = useMemo<VfsNode | null>(() => {
    if (!selectedPath) return null;
    return nodes[selectedPath] ?? null;
  }, [nodes, selectedPath]);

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
      setSelectedPath(null);
      setRenamingPath(null);

      if (normalized === currentPath) {
        return;
      }

      setHistory((prev) => [...prev.slice(0, historyIndex + 1), normalized]);
      setHistoryIndex((prev) => prev + 1);
    },
    [currentPath, historyIndex],
  );

  const handleBack = useCallback(() => {
    if (historyIndex <= 0) return;
    retroAudio.playClick();
    setSelectedPath(null);
    setRenamingPath(null);
    setStatusMessage(null);
    setHistoryIndex((prev) => prev - 1);
  }, [historyIndex]);

  const handleForward = useCallback(() => {
    if (historyIndex >= history.length - 1) return;
    retroAudio.playClick();
    setSelectedPath(null);
    setRenamingPath(null);
    setStatusMessage(null);
    setHistoryIndex((prev) => prev + 1);
  }, [history.length, historyIndex]);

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
        openApp('paint', { filePath: node.path });
        return;
      }

      openApp('notepad', { filePath: node.path });
    },
    [navigateTo, openApp],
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

      // Check relative child inside current directory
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
    setSelectedPath(created.path);
    setRenamingPath(created.path);
    setRenameDraft(created.name);
    setStatusMessage(`Created folder "${created.name}"`);
  }, [createFolder, currentPath]);

  const handleNewTextDocument = useCallback(() => {
    retroAudio.playClick();
    const currentNodes = useVfsStore.getState().nodes;
    const name = getUniqueChildName(currentPath, 'New Text Document', '.txt', currentNodes);
    const created = createFile(currentPath, name, '', 'text/plain');
    setSelectedPath(created.path);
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
        setSelectedPath(imported[0].path);
        setStatusMessage(
          `Imported ${imported.length} ${imported.length === 1 ? 'file' : 'files'} into ${formatDosAddress(currentPath)}`,
        );
      } else {
        retroAudio.playError();
        setStatusMessage('No supported files selected (.txt, .md, .json, .png, .jpg, .webp, .gif).');
      }
    },
    [currentPath, importHostFiles],
  );

  const handleStartRename = useCallback(() => {
    if (!selectedNode || selectedNode.readOnly) return;
    retroAudio.playClick();
    setRenamingPath(selectedNode.path);
    setRenameDraft(selectedNode.name);
  }, [selectedNode]);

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
      setSelectedPath(renamed.path);
      setStatusMessage(`Renamed to "${renamed.name}"`);
    } else {
      retroAudio.playError();
      setStatusMessage(`Cannot rename to "${trimmed}". A file with that name may already exist.`);
    }
    setRenamingPath(null);
  }, [renameDraft, renameNode, renamingPath]);

  const handleDeleteSelected = useCallback(() => {
    if (!selectedNode || selectedNode.readOnly) return;
    retroAudio.playClick();
    deleteNode(selectedNode.path);
    setStatusMessage(
      currentPath === VFS_RECYCLE_PATH
        ? `Permanently deleted "${selectedNode.name}"`
        : `Moved "${selectedNode.name}" to Recycle Bin`,
    );
    setSelectedPath(null);
    setRenamingPath(null);
  }, [currentPath, deleteNode, selectedNode]);

  const handleRestoreSelected = useCallback(() => {
    if (!selectedNode || currentPath !== VFS_RECYCLE_PATH) return;
    retroAudio.playClick();
    restoreFromRecycleBin(selectedNode.path);
    setStatusMessage(`Restored "${selectedNode.name}"`);
    setSelectedPath(null);
  }, [currentPath, restoreFromRecycleBin, selectedNode]);

  const handleEmptyRecycleBin = useCallback(() => {
    retroAudio.playClick();
    emptyRecycleBin();
    setSelectedPath(null);
    setStatusMessage('Recycle Bin emptied.');
  }, [emptyRecycleBin]);

  const handlePaneKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      if (renamingPath) return;
      if (event.key === 'F2' && selectedNode && !selectedNode.readOnly) {
        event.preventDefault();
        handleStartRename();
      } else if (event.key === 'Delete' && selectedNode && !selectedNode.readOnly) {
        event.preventDefault();
        handleDeleteSelected();
      } else if (event.key === 'Backspace' && currentPath !== VFS_ROOT_PATH) {
        event.preventDefault();
        handleUp();
      }
    },
    [
      currentPath,
      handleDeleteSelected,
      handleStartRename,
      handleUp,
      renamingPath,
      selectedNode,
    ],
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
        setSelectedPath(imported[0].path);
        setStatusMessage(
          `Copied ${imported.length} ${imported.length === 1 ? 'file' : 'files'} to ${formatDosAddress(currentPath)}`,
        );
      } else {
        retroAudio.playError();
        setStatusMessage('Unsupported file type. Drop .txt, .md, .json, .png, .jpg, .webp, or .gif.');
      }
    },
    [currentPath, importHostFiles],
  );

  const isRecycleBin = currentPath === VFS_RECYCLE_PATH;
  const canModifySelected = Boolean(selectedNode && !selectedNode.readOnly);

  const menus = useMemo<MenuConfig[]>(
    () => [
      {
        label: 'File',
        items: [
          { label: 'New Folder', onSelect: handleNewFolder, disabled: isRecycleBin },
          { label: 'New Text Document', onSelect: handleNewTextDocument, disabled: isRecycleBin },
          { label: 'Upload from PC...', onSelect: handleTriggerUpload, disabled: isRecycleBin },
          { type: 'separator' },
          { label: 'Close', onSelect: () => closeWindow(win.id) },
        ],
      },
      {
        label: 'Edit',
        items: [
          { label: 'Rename', shortcut: 'F2', onSelect: handleStartRename, disabled: !canModifySelected },
          { label: 'Delete', shortcut: 'Del', onSelect: handleDeleteSelected, disabled: !canModifySelected },
          ...(isRecycleBin
            ? [
                { type: 'separator' as const },
                {
                  label: 'Restore Selected Item',
                  onSelect: handleRestoreSelected,
                  disabled: !selectedNode,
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
          { label: 'Details', checked: viewMode === 'details', onSelect: () => setViewMode('details') },
          { type: 'separator' },
          { label: 'Refresh', shortcut: 'F5', onSelect: handleRefresh },
        ],
      },
      {
        label: 'Help',
        items: [{ label: 'About Explorer', onSelect: () => setShowAboutDialog(true) }],
      },
    ],
    [
      canModifySelected,
      children.length,
      closeWindow,
      handleDeleteSelected,
      handleEmptyRecycleBin,
      handleNewFolder,
      handleNewTextDocument,
      handleRefresh,
      handleRestoreSelected,
      handleStartRename,
      handleTriggerUpload,
      isRecycleBin,
      selectedNode,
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
  ];

  return (
    <div className="flex h-full w-full flex-col bg-[var(--xp-surface)] text-[var(--xp-ink)]">
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept=".txt,.md,.json,.png,.jpg,.jpeg,.webp,.gif"
        onChange={handleFileInputChange}
        className="hidden"
        aria-hidden="true"
      />

      <AppMenuBar menus={menus} />

      {/* Navigation Toolbar */}
      <div className="flex items-center gap-1 border-b border-[var(--xp-bevel-shadow)] bg-[var(--xp-surface)] px-2 py-1">
        <button
          type="button"
          onClick={handleBack}
          disabled={historyIndex <= 0}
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
          disabled={historyIndex >= history.length - 1}
          className="xp-button min-h-[24px] px-2 py-0.5 text-[12px]"
          title="Forward"
          aria-label="Navigate Forward"
        >
          <XpIcon name="forward" size={16} />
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
      </div>

      {/* Address Bar */}
      <form
        onSubmit={handleAddressSubmit}
        className="flex items-center gap-2 border-b border-[var(--xp-bevel-shadow)] bg-[var(--xp-surface)] px-2 py-1"
      >
        <label
          htmlFor={`explorer-addr-${win.id}`}
          className="shrink-0 text-[12px] text-[var(--xp-ink-muted)]"
        >
          Address
        </label>
        <div className="flex flex-1 items-center gap-1.5 border border-[var(--xp-input-border)] bg-white px-1.5 py-0.5">
          <XpIcon name={currentFolderIcon} size={15} className="shrink-0" />
          <input
            id={`explorer-addr-${win.id}`}
            type="text"
            value={addressInput}
            onChange={(e) => setAddressInput(e.target.value)}
            className="w-full border-none bg-transparent text-[12px] text-[var(--xp-ink)] outline-none"
            spellCheck={false}
          />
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
              File and Folder Tasks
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
                    className="flex cursor-pointer items-center gap-2 rounded-[2px] py-0.5 text-left hover:underline focus-visible:outline-1 focus-visible:outline-[#0054E3]"
                  >
                    <XpIcon name="folder" size={16} className="shrink-0" />
                    <span>Make a new folder</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleNewTextDocument}
                    className="flex cursor-pointer items-center gap-2 rounded-[2px] py-0.5 text-left hover:underline focus-visible:outline-1 focus-visible:outline-[#0054E3]"
                  >
                    <XpIcon name="txt-file" size={16} className="shrink-0" />
                    <span>New text document</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleTriggerUpload}
                    className="flex cursor-pointer items-center gap-2 rounded-[2px] py-0.5 text-left hover:underline focus-visible:outline-1 focus-visible:outline-[#0054E3]"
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
                    <span>Empty Recycle Bin</span>
                  </button>
                  {selectedNode && (
                    <button
                      type="button"
                      onClick={handleRestoreSelected}
                      className="flex cursor-pointer items-center gap-2 rounded-[2px] py-0.5 text-left hover:underline"
                    >
                      <XpIcon name="restore-os" size={16} className="shrink-0" />
                      <span>Restore this item</span>
                    </button>
                  )}
                </>
              )}

              {canModifySelected && (
                <>
                  <div className="my-0.5 h-px bg-black/10" />
                  <button
                    type="button"
                    onClick={handleStartRename}
                    className="flex cursor-pointer items-center gap-2 rounded-[2px] py-0.5 text-left hover:underline"
                  >
                    <XpIcon name="notepad" size={15} className="shrink-0" />
                    <span>Rename selected</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDeleteSelected}
                    className="flex cursor-pointer items-center gap-2 rounded-[2px] py-0.5 text-left hover:underline"
                  >
                    <XpIcon name="recycle-bin" size={15} className="shrink-0" />
                    <span>Delete selected</span>
                  </button>
                </>
              )}
            </div>
          </section>

          {/* Other Places */}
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
              {places.map((place) => (
                <button
                  key={place.path}
                  type="button"
                  onClick={() => {
                    retroAudio.playClick();
                    navigateTo(place.path);
                  }}
                  className={`flex cursor-pointer items-center gap-2 rounded-[2px] py-0.5 text-left hover:underline focus-visible:outline-1 focus-visible:outline-[#0054E3] ${
                    currentPath === place.path ? 'font-bold' : ''
                  }`}
                >
                  <XpIcon name={place.icon} size={16} className="shrink-0" />
                  <span className="truncate">{place.label}</span>
                </button>
              ))}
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
              {selectedNode ? (
                <div className="space-y-1">
                  <div className="break-words font-bold">{selectedNode.name}</div>
                  <div className="text-[#434655]">{describeNodeType(selectedNode)}</div>
                  <div>
                    <span className="text-[#434655]">Modified: </span>
                    <span className="tabular-nums">{formatTimestamp(selectedNode.updatedAt)}</span>
                  </div>
                  {selectedNode.type === 'file' && (
                    <div>
                      <span className="text-[#434655]">Size: </span>
                      <span className="tabular-nums">{formatFileSize(selectedNode)}</span>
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
          onKeyDown={handlePaneKeyDown}
          onClick={() => setSelectedPath(null)}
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
                  Windows Explorer (Portfolio VFS) persists files in browser IndexedDB and supports
                  local drag-and-drop import.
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
                  ? 'Deleted files appear here until permanently removed.'
                  : 'Create a new file or drop local .txt, .md, or .png files into this window.'}
              </div>
            </div>
          ) : viewMode === 'icons' ? (
            <div
              ref={iconGridRef}
              className="grid grid-cols-[repeat(auto-fill,minmax(108px,1fr))] gap-2"
            >
              {children.map((node) => {
                const isSelected = selectedPath === node.path;
                const isRenaming = renamingPath === node.path;

                return (
                  <div
                    key={node.id}
                    onClick={(event) => {
                      event.stopPropagation();
                      setSelectedPath(node.path);
                    }}
                    onDoubleClick={(event) => {
                      event.stopPropagation();
                      if (!isRenaming) openNode(node);
                    }}
                    className="flex flex-col items-center"
                  >
                    <button
                      type="button"
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' && !isRenaming) {
                          event.preventDefault();
                          openNode(node);
                        }
                      }}
                      aria-pressed={isSelected}
                      className={`flex w-[104px] cursor-pointer flex-col items-center gap-1 rounded-[2px] p-1.5 text-center focus-visible:outline-2 focus-visible:outline-[#0054E3] ${
                        isSelected ? 'bg-[#316AC5]/15' : 'hover:bg-[#EBF3FD]'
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
                  const isSelected = selectedPath === node.path;
                  const isRenaming = renamingPath === node.path;

                  return (
                    <tr
                      key={node.id}
                      onClick={(event) => {
                        event.stopPropagation();
                        setSelectedPath(node.path);
                      }}
                      onDoubleClick={(event) => {
                        event.stopPropagation();
                        if (!isRenaming) openNode(node);
                      }}
                      className={`cursor-pointer select-none ${
                        isSelected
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
        <div className="xp-statusbar-pane min-w-[120px] truncate">
          {statusMessage
            ? statusMessage
            : `${children.length} ${children.length === 1 ? 'object' : 'objects'}`}
        </div>
        <div className="xp-statusbar-pane hidden sm:block">
          Drop local .txt or .png files here
        </div>
      </div>
    </div>
  );
}

export default ExplorerApp;
