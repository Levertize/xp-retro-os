import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as Menubar from '@radix-ui/react-menubar';
import type { AppComponentProps } from '../registryComponents';
import {
  joinVfsPath,
  normalizeVfsPath,
  useVfsStore,
} from '../../stores/useVfsStore';
import { useWindowStore } from '../../stores/useWindowStore';
import type { VfsMimeType, VfsNode } from '../../types/os';
import {
  VSCODE_STARTER_TEMPLATES,
  VSCODE_THEME_TOKENS,
  VSCODE_WORKSPACE_ROOT,
  type VscodeStarterTemplate,
  type VscodeThemeMode,
} from './vscodeTemplates';
import {
  buildVscodePreviewDocument,
  downloadSingleFileHtml,
  openPreviewInNewTab,
  type VscodeConsoleEntry,
  type VscodeConsoleLevel,
} from './vscodePreviewBundler';
import { VscodeEditorPane, type VscodeCursorPos } from './VscodeEditorPane';
import {
  VscodeCommandPalette,
  type VscodePaletteCommand,
} from './VscodeCommandPalette';

type SidebarView = 'explorer' | 'search' | 'templates';
type ConsoleTab = 'console' | 'problems';
type MobilePane = 'code' | 'preview';
type PreviewViewport = 'desktop' | 'mobile';

interface InlineCreateState {
  kind: 'file' | 'folder';
  parentPath: string;
  value: string;
}

interface InlineRenameState {
  path: string;
  value: string;
}

interface SearchMatch {
  id: string;
  filePath: string;
  relPath: string;
  fileName: string;
  lineNumber: number;
  snippet: string;
}

const DEFAULT_PROJECT_SLUG = 'hello-portfolio';
const DEFAULT_ENTRY_PATH = `${VSCODE_WORKSPACE_ROOT}/${DEFAULT_PROJECT_SLUG}/index.html`;
const MAX_CONSOLE_ENTRIES = 200;

function formatClockTimestamp(): string {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const ss = String(now.getSeconds()).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

function getFileExtension(filePath: string): string {
  const base = filePath.split('/').pop() ?? filePath;
  const dotIdx = base.lastIndexOf('.');
  if (dotIdx <= 0) return '';
  return base.slice(dotIdx + 1).toLowerCase();
}

function detectLanguageLabel(filePath: string | null): string {
  if (!filePath) return 'Plain Text';
  const ext = getFileExtension(filePath);
  switch (ext) {
    case 'html':
    case 'htm':
      return 'HTML';
    case 'css':
      return 'CSS';
    case 'js':
    case 'mjs':
      return 'JavaScript';
    case 'jsx':
      return 'JavaScript JSX';
    case 'ts':
      return 'TypeScript';
    case 'tsx':
      return 'TypeScript TSX';
    case 'json':
      return 'JSON';
    case 'md':
      return 'Markdown';
    case 'svg':
      return 'SVG';
    default:
      return 'Plain Text';
  }
}

function inferVscodeMimeType(fileName: string): VfsMimeType {
  const ext = getFileExtension(fileName);
  switch (ext) {
    case 'html':
    case 'htm':
      return 'text/html';
    case 'css':
      return 'text/css';
    case 'js':
    case 'mjs':
    case 'jsx':
      return 'application/javascript';
    case 'json':
      return 'application/json';
    case 'md':
      return 'text/markdown';
    case 'svg':
      return 'image/svg+xml';
    default:
      return 'text/plain';
  }
}

function getFileBadge(
  fileName: string,
  theme: VscodeThemeMode,
): { label: string; color: string; bg: string } {
  const ext = getFileExtension(fileName);
  const isDark = theme === 'dark';
  switch (ext) {
    case 'html':
    case 'htm':
      return {
        label: 'HTML',
        color: isDark ? '#FF8A65' : '#B53814',
        bg: isDark ? '#3B231C' : '#FDE8E2',
      };
    case 'css':
      return {
        label: 'CSS',
        color: isDark ? '#64B5F6' : '#1558B0',
        bg: isDark ? '#1B2D3E' : '#E3F0FC',
      };
    case 'js':
    case 'mjs':
    case 'jsx':
      return {
        label: 'JS',
        color: isDark ? '#FFD54F' : '#855A00',
        bg: isDark ? '#3A3218' : '#FDF3D1',
      };
    case 'ts':
    case 'tsx':
      return {
        label: 'TS',
        color: isDark ? '#63B3ED' : '#1558B0',
        bg: isDark ? '#1A2D3E' : '#E3F0FC',
      };
    case 'md':
      return {
        label: 'MD',
        color: isDark ? '#7DD3FC' : '#0E5A7A',
        bg: isDark ? '#192E38' : '#E1F3FA',
      };
    case 'json':
      return {
        label: 'JSON',
        color: isDark ? '#A5D6A7' : '#266B2B',
        bg: isDark ? '#1E3320' : '#E5F5E6',
      };
    default:
      return {
        label: 'TXT',
        color: isDark ? '#BDBDBD' : '#525252',
        bg: isDark ? '#2E2E2E' : '#EAEAEA',
      };
  }
}

function extractProjectSlug(
  filePath: string | null,
  nodes: Record<string, VfsNode>,
): string {
  const rootPrefix = `${VSCODE_WORKSPACE_ROOT}/`;
  if (filePath && filePath.startsWith(rootPrefix)) {
    const rest = filePath.slice(rootPrefix.length);
    const firstSegment = rest.split('/')[0];
    if (firstSegment) {
      const candidateFolder = `${VSCODE_WORKSPACE_ROOT}/${firstSegment}`;
      if (nodes[candidateFolder]?.type === 'folder') {
        return firstSegment;
      }
    }
  }
  if (nodes[`${VSCODE_WORKSPACE_ROOT}/${DEFAULT_PROJECT_SLUG}`]) {
    return DEFAULT_PROJECT_SLUG;
  }
  const firstFolder = Object.values(nodes).find(
    (node) => node.parentPath === VSCODE_WORKSPACE_ROOT && node.type === 'folder',
  );
  return firstFolder?.name ?? DEFAULT_PROJECT_SLUG;
}

function getBaseName(path: string): string {
  const parts = path.split('/').filter(Boolean);
  return parts[parts.length - 1] ?? path;
}

function formatWindowsPath(path: string): string {
  return path.replace(/\//g, '\\');
}

function isTextFileNode(node: VfsNode): boolean {
  if (node.type !== 'file') return false;
  if (typeof node.content !== 'string') return false;
  if (node.content.startsWith('data:image/') || node.content.startsWith('blob:')) {
    return false;
  }
  return true;
}

export const VscodeApp: React.FC<AppComponentProps> = ({ window: win }) => {
  const nodes = useVfsStore((s) => s.nodes);
  const createFile = useVfsStore((s) => s.createFile);
  const createFolder = useVfsStore((s) => s.createFolder);
  const updateFileContent = useVfsStore((s) => s.updateFileContent);
  const renameNode = useVfsStore((s) => s.renameNode);
  const deleteNode = useVfsStore((s) => s.deleteNode);

  const openApp = useWindowStore((s) => s.openApp);
  const closeWindow = useWindowStore((s) => s.closeWindow);
  const updateWindowTitle = useWindowStore((s) => s.updateWindowTitle);
  const activeWindowId = useWindowStore((s) => s.activeWindowId);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const uploadInputRef = useRef<HTMLInputElement | null>(null);
  const consoleEndRef = useRef<HTMLDivElement | null>(null);
  const autoReloadTimerRef = useRef<number | null>(null);
  const hasMountedAutoReloadRef = useRef<boolean>(false);
  const prevWidthRef = useRef<number | null>(null);

  const bridgeChannelId = useMemo(
    () => `vscode-bridge-${win.id}-${Math.random().toString(36).slice(2, 8)}`,
    [win.id],
  );

  // Ensure C:/Workspace and starter templates exist in VFS even before or after a reset
  useEffect(() => {
    const state = useVfsStore.getState();
    const workspaceExists = Boolean(state.nodes[VSCODE_WORKSPACE_ROOT]);
    if (!workspaceExists) {
      state.createFolder('C:', 'Workspace');
    }
    const afterRoot = useVfsStore.getState();
    const hasAnyProject = Object.values(afterRoot.nodes).some(
      (n) => n.parentPath === VSCODE_WORKSPACE_ROOT && n.type === 'folder',
    );
    if (!hasAnyProject) {
      for (const tpl of VSCODE_STARTER_TEMPLATES) {
        const projPath = joinVfsPath(VSCODE_WORKSPACE_ROOT, tpl.folderName);
        useVfsStore.getState().createFolder(VSCODE_WORKSPACE_ROOT, tpl.folderName);
        for (const [fileName, fileContent] of Object.entries(tpl.files)) {
          useVfsStore
            .getState()
            .createFile(projPath, fileName, fileContent, inferVscodeMimeType(fileName));
        }
      }
    }
  }, []);

  const [theme, setTheme] = useState<VscodeThemeMode>('dark');
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(true);
  const [sidebarView, setSidebarView] = useState<SidebarView>('explorer');
  const [previewOpen, setPreviewOpen] = useState<boolean>(true);
  const [consoleOpen, setConsoleOpen] = useState<boolean>(true);
  const [consoleTab, setConsoleTab] = useState<ConsoleTab>('console');
  const [paletteOpen, setPaletteOpen] = useState<boolean>(false);
  const [mobilePane, setMobilePane] = useState<MobilePane>('code');
  const [previewViewport, setPreviewViewport] = useState<PreviewViewport>('desktop');
  const [autoReload, setAutoReload] = useState<boolean>(true);
  const [wordWrap, setWordWrap] = useState<boolean>(true);
  const [fontSize, setFontSize] = useState<number>(13);
  const [isCompactWidth, setIsCompactWidth] = useState<boolean>(false);
  const [isNarrowWidth, setIsNarrowWidth] = useState<boolean>(false);

  const [openTabs, setOpenTabs] = useState<string[]>([DEFAULT_ENTRY_PATH]);
  const [activeFilePath, setActiveFilePath] = useState<string | null>(DEFAULT_ENTRY_PATH);
  const [activeProjectSlug, setActiveProjectSlug] = useState<string>(DEFAULT_PROJECT_SLUG);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [expandedFolders, setExpandedFolders] = useState<Record<string, boolean>>({
    [VSCODE_WORKSPACE_ROOT]: true,
    [`${VSCODE_WORKSPACE_ROOT}/${DEFAULT_PROJECT_SLUG}`]: true,
  });

  const [inlineCreate, setInlineCreate] = useState<InlineCreateState | null>(null);
  const [inlineRename, setInlineRename] = useState<InlineRenameState | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [cursorPos, setCursorPos] = useState<VscodeCursorPos>({
    line: 1,
    col: 1,
    selectionLen: 0,
  });

  const [consoleEntries, setConsoleEntries] = useState<VscodeConsoleEntry[]>([]);
  const [previewRunCounter, setPreviewRunCounter] = useState<number>(1);
  const [appliedNodesSnapshot, setAppliedNodesSnapshot] = useState<Record<string, VfsNode>>(
    () => useVfsStore.getState().nodes,
  );
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const tokens = VSCODE_THEME_TOKENS[theme];
  const isDark = theme === 'dark';

  const appendConsoleEntry = useCallback(
    (level: VscodeConsoleLevel, args: string[], source?: string) => {
      const entry: VscodeConsoleEntry = {
        id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        level,
        args,
        timestamp: formatClockTimestamp(),
        source,
      };
      setConsoleEntries((prev) => {
        const next = [...prev, entry];
        return next.length > MAX_CONSOLE_ENTRIES
          ? next.slice(next.length - MAX_CONSOLE_ENTRIES)
          : next;
      });
    },
    [],
  );

  const flashNotice = useCallback((message: string) => {
    setStatusNotice(message);
  }, []);

  useEffect(() => {
    if (!statusNotice) return;
    const timer = window.setTimeout(() => setStatusNotice(null), 2600);
    return () => window.clearTimeout(timer);
  }, [statusNotice]);

  // Observe container size for drawer auto-collapse & smart narrow behaviors
  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;

    const handleWidth = (width: number) => {
      const compact = width < 840;
      const narrow = width < 760;
      setIsCompactWidth(compact);
      setIsNarrowWidth(narrow);

      const prevWidth = prevWidthRef.current;
      if (prevWidth === null) {
        if (compact) {
          setSidebarOpen(false);
        }
      } else if (prevWidth >= 840 && compact) {
        setSidebarOpen(false);
      }
      prevWidthRef.current = width;
    };

    handleWidth(el.clientWidth);

    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        handleWidth(entry.contentRect.width);
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Merge unsaved drafts on top of VFS nodes for preview & search
  const effectiveNodes = useMemo<Record<string, VfsNode>>(() => {
    const draftKeys = Object.keys(drafts);
    if (draftKeys.length === 0) return nodes;
    const merged: Record<string, VfsNode> = { ...nodes };
    for (const path of draftKeys) {
      const existing = merged[path];
      if (existing && existing.type === 'file') {
        merged[path] = {
          ...existing,
          content: drafts[path],
        };
      }
    }
    return merged;
  }, [nodes, drafts]);

  const effectiveNodesRef = useRef<Record<string, VfsNode>>(effectiveNodes);
  effectiveNodesRef.current = effectiveNodes;

  // Handle window params (`filePath` or `project`) on mount and singleton re-focus
  const paramFilePath =
    typeof win.params?.filePath === 'string' ? win.params.filePath : null;
  const paramProject =
    typeof win.params?.project === 'string' ? win.params.project : null;
  const paramOpenSeq =
    typeof win.params?._openSeq === 'number' ? win.params._openSeq : 0;
  const lastHandledOpenKeyRef = useRef<string | null>(null);

  const openFileInEditor = useCallback(
    (rawPath: string) => {
      const normalized = normalizeVfsPath(rawPath);
      const allNodes = useVfsStore.getState().nodes;
      const node = allNodes[normalized];
      if (!node || node.type !== 'file') return;

      setOpenTabs((prev) => (prev.includes(normalized) ? prev : [...prev, normalized]));
      setActiveFilePath(normalized);

      const slug = extractProjectSlug(normalized, allNodes);
      setActiveProjectSlug(slug);
      setExpandedFolders((prev) => {
        const next: Record<string, boolean> = {
          ...prev,
          [VSCODE_WORKSPACE_ROOT]: true,
          [`${VSCODE_WORKSPACE_ROOT}/${slug}`]: true,
        };
        const parts = normalized.split('/');
        for (let i = 2; i < parts.length; i += 1) {
          const ancestor = parts.slice(0, i).join('/');
          if (ancestor.startsWith(VSCODE_WORKSPACE_ROOT)) {
            next[ancestor] = true;
          }
        }
        return next;
      });
      setAppliedNodesSnapshot(effectiveNodesRef.current);
      if (isCompactWidth) {
        setSidebarOpen(false);
      }
      if (isNarrowWidth) {
        setMobilePane('code');
      }
    },
    [isCompactWidth, isNarrowWidth],
  );

  const openProjectBySlug = useCallback(
    (slug: string, explicitEntry?: string) => {
      const allNodes = useVfsStore.getState().nodes;
      const projectPath = joinVfsPath(VSCODE_WORKSPACE_ROOT, slug);
      const tpl = VSCODE_STARTER_TEMPLATES.find((t) => t.folderName === slug);
      const entryName = explicitEntry ?? tpl?.entryFile ?? 'index.html';
      const candidatePath = joinVfsPath(projectPath, entryName);

      setActiveProjectSlug(slug);
      setExpandedFolders((prev) => ({
        ...prev,
        [VSCODE_WORKSPACE_ROOT]: true,
        [projectPath]: true,
      }));

      if (allNodes[candidatePath]?.type === 'file') {
        setOpenTabs((prev) =>
          prev.includes(candidatePath) ? prev : [...prev, candidatePath],
        );
        setActiveFilePath(candidatePath);
      } else {
        const firstFile = Object.values(allNodes)
          .filter(
            (n) =>
              n.type === 'file' &&
              (n.parentPath === projectPath || n.path.startsWith(`${projectPath}/`)),
          )
          .sort((a, b) => a.name.localeCompare(b.name))[0];
        if (firstFile) {
          setOpenTabs((prev) =>
            prev.includes(firstFile.path) ? prev : [...prev, firstFile.path],
          );
          setActiveFilePath(firstFile.path);
        }
      }

      setAppliedNodesSnapshot(effectiveNodesRef.current);
      setPreviewRunCounter((c) => c + 1);
      if (isCompactWidth) {
        setSidebarOpen(false);
      }
    },
    [isCompactWidth],
  );

  useEffect(() => {
    if (!paramFilePath && !paramProject) return;
    const openKey = `${paramOpenSeq}|${paramFilePath ?? ''}|${paramProject ?? ''}`;
    if (lastHandledOpenKeyRef.current === openKey) return;

    if (paramFilePath) {
      const normalized = normalizeVfsPath(paramFilePath);
      if (nodes[normalized]?.type === 'file') {
        lastHandledOpenKeyRef.current = openKey;
        openFileInEditor(normalized);
        return;
      }
      return;
    }
    if (paramProject) {
      const cleanSlug = paramProject.trim().replace(/[\\/]+/g, '');
      if (cleanSlug) {
        lastHandledOpenKeyRef.current = openKey;
        openProjectBySlug(cleanSlug);
      }
    }
  }, [nodes, paramFilePath, paramOpenSeq, paramProject, openFileInEditor, openProjectBySlug]);

  // Keep window title synced with active project
  useEffect(() => {
    const projectWinPath = formatWindowsPath(
      `${VSCODE_WORKSPACE_ROOT}/${activeProjectSlug}`,
    );
    updateWindowTitle(win.id, `Visual Studio Code - ${projectWinPath}`);
  }, [activeProjectSlug, updateWindowTitle, win.id]);

  // Ensure initial default file is selected once workspace nodes exist
  useEffect(() => {
    if (activeFilePath && nodes[activeFilePath]?.type === 'file') return;
    if (nodes[DEFAULT_ENTRY_PATH]?.type === 'file') {
      setOpenTabs((prev) =>
        prev.includes(DEFAULT_ENTRY_PATH) ? prev : [DEFAULT_ENTRY_PATH, ...prev],
      );
      setActiveFilePath(DEFAULT_ENTRY_PATH);
      setActiveProjectSlug(DEFAULT_PROJECT_SLUG);
    }
  }, [activeFilePath, nodes]);

  const activeProjectPath = `${VSCODE_WORKSPACE_ROOT}/${activeProjectSlug}`;

  // Determine which entry file the Live Preview should render for the active project
  const resolvedEntryFile = useMemo(() => {
    const projectPrefix = `${activeProjectPath}/`;
    if (activeFilePath && activeFilePath.startsWith(projectPrefix)) {
      const rel = activeFilePath.slice(projectPrefix.length);
      const ext = getFileExtension(rel);
      if (ext === 'html' || ext === 'htm') {
        return rel;
      }
      const defaultIndex = `${activeProjectPath}/index.html`;
      if (appliedNodesSnapshot[defaultIndex]?.type === 'file') {
        return 'index.html';
      }
      if (ext === 'md' || ext === 'js' || ext === 'mjs') {
        return rel;
      }
    }
    return 'index.html';
  }, [activeFilePath, activeProjectPath, appliedNodesSnapshot]);

  // Build Live Preview document
  const previewDoc = useMemo(() => {
    return buildVscodePreviewDocument({
      projectPath: activeProjectPath,
      entryFile: resolvedEntryFile,
      nodes: appliedNodesSnapshot,
      bridgeChannelId,
      standaloneExport: false,
    });
  }, [activeProjectPath, resolvedEntryFile, appliedNodesSnapshot, bridgeChannelId]);

  // Log live server ready & warnings whenever a preview run occurs
  useEffect(() => {
    const url = `http://localhost:5500/${activeProjectSlug}/`;
    appendConsoleEntry('info', [`Live server ready at ${url}`], 'live-server');
    for (const warning of previewDoc.warnings) {
      appendConsoleEntry('warn', [warning], 'bundler');
    }
  }, [previewRunCounter, activeProjectSlug, previewDoc.warnings, appendConsoleEntry]);

  // Listen for sandboxed iframe console bridge messages
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      const payload = event.data as
        | {
            type?: unknown;
            channelId?: unknown;
            level?: unknown;
            args?: unknown;
            source?: unknown;
          }
        | null
        | undefined;
      if (!payload || typeof payload !== 'object') return;
      if (payload.type !== 'vscode-console') return;
      if (payload.channelId !== bridgeChannelId) return;

      const rawLevel = payload.level;
      const level: VscodeConsoleLevel =
        rawLevel === 'info' || rawLevel === 'warn' || rawLevel === 'error'
          ? rawLevel
          : 'log';
      const args = Array.isArray(payload.args)
        ? payload.args.map((item) => String(item))
        : [String(payload.args ?? '')];
      const source = typeof payload.source === 'string' ? payload.source : undefined;
      appendConsoleEntry(level, args, source);
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [bridgeChannelId, appendConsoleEntry]);

  // Auto-scroll console to latest log
  useEffect(() => {
    if (consoleOpen && consoleTab === 'console') {
      consoleEndRef.current?.scrollIntoView({ block: 'nearest' });
    }
  }, [consoleEntries.length, consoleOpen, consoleTab]);

  // Debounced auto-reload when editing files or VFS changes
  useEffect(() => {
    if (!hasMountedAutoReloadRef.current) {
      hasMountedAutoReloadRef.current = true;
      return;
    }
    if (!autoReload) return;
    if (autoReloadTimerRef.current !== null) {
      window.clearTimeout(autoReloadTimerRef.current);
    }
    autoReloadTimerRef.current = window.setTimeout(() => {
      autoReloadTimerRef.current = null;
      setAppliedNodesSnapshot(effectiveNodes);
      setPreviewRunCounter((c) => c + 1);
    }, 450);

    return () => {
      if (autoReloadTimerRef.current !== null) {
        window.clearTimeout(autoReloadTimerRef.current);
        autoReloadTimerRef.current = null;
      }
    };
  }, [effectiveNodes, autoReload]);

  const isFileDirty = useCallback(
    (path: string): boolean => {
      if (!(path in drafts)) return false;
      const saved = nodes[path]?.content ?? '';
      return drafts[path] !== saved;
    },
    [drafts, nodes],
  );

  const activeFileNode = activeFilePath ? nodes[activeFilePath] : undefined;
  const activeEditorContent =
    activeFilePath && activeFilePath in drafts
      ? drafts[activeFilePath]
      : (activeFileNode?.content ?? '');

  const handleEditorChange = useCallback(
    (nextValue: string) => {
      if (!activeFilePath) return;
      const savedValue = useVfsStore.getState().nodes[activeFilePath]?.content ?? '';
      setDrafts((prev) => {
        if (nextValue === savedValue) {
          if (!(activeFilePath in prev)) return prev;
          const copy = { ...prev };
          delete copy[activeFilePath];
          return copy;
        }
        return { ...prev, [activeFilePath]: nextValue };
      });
    },
    [activeFilePath],
  );

  const runPreviewNow = useCallback(() => {
    if (autoReloadTimerRef.current !== null) {
      window.clearTimeout(autoReloadTimerRef.current);
      autoReloadTimerRef.current = null;
    }
    setAppliedNodesSnapshot(effectiveNodesRef.current);
    setPreviewRunCounter((c) => c + 1);
    if (isNarrowWidth) {
      setPreviewOpen(true);
      setMobilePane('preview');
    } else if (!previewOpen) {
      setPreviewOpen(true);
    }
  }, [isNarrowWidth, previewOpen]);

  const saveActiveFile = useCallback(() => {
    if (!activeFilePath) return;
    if (activeFilePath in drafts) {
      updateFileContent(activeFilePath, drafts[activeFilePath]);
      setDrafts((prev) => {
        const copy = { ...prev };
        delete copy[activeFilePath];
        return copy;
      });
      appendConsoleEntry('info', [`Saved ${formatWindowsPath(activeFilePath)}`], 'editor');
      flashNotice(`Saved ${getBaseName(activeFilePath)}`);
    } else {
      flashNotice(`${getBaseName(activeFilePath)} up to date`);
    }
    setAppliedNodesSnapshot(effectiveNodesRef.current);
    setPreviewRunCounter((c) => c + 1);
  }, [activeFilePath, drafts, updateFileContent, appendConsoleEntry, flashNotice]);

  const saveAllDirtyFiles = useCallback(
    (onlyPrefix?: string) => {
      const dirtyPaths = Object.keys(drafts).filter((path) =>
        onlyPrefix ? path.startsWith(onlyPrefix) : true,
      );
      if (dirtyPaths.length === 0) return 0;

      for (const path of dirtyPaths) {
        updateFileContent(path, drafts[path]);
      }
      setDrafts((prev) => {
        const copy = { ...prev };
        for (const path of dirtyPaths) {
          delete copy[path];
        }
        return copy;
      });
      return dirtyPaths.length;
    },
    [drafts, updateFileContent],
  );

  const handleOpenInIe6 = useCallback(() => {
    saveAllDirtyFiles(`${activeProjectPath}/`);
    const url = `http://localhost:5500/${activeProjectSlug}/`;
    openApp('ie6', { url });
    appendConsoleEntry('info', [`Opened ${url} in Internet Explorer 6`], 'live-server');
  }, [saveAllDirtyFiles, activeProjectPath, activeProjectSlug, openApp, appendConsoleEntry]);

  const buildStandaloneHtml = useCallback(() => {
    return buildVscodePreviewDocument({
      projectPath: activeProjectPath,
      entryFile: resolvedEntryFile,
      nodes: effectiveNodesRef.current,
      standaloneExport: true,
    });
  }, [activeProjectPath, resolvedEntryFile]);

  const handleOpenNewTab = useCallback(() => {
    const standalone = buildStandaloneHtml();
    const opened = openPreviewInNewTab(standalone.html);
    if (opened) {
      appendConsoleEntry(
        'info',
        [`Opened standalone preview for ${activeProjectSlug} in a new browser tab`],
        'live-server',
      );
    } else {
      appendConsoleEntry(
        'warn',
        ['Browser blocked popup tab. Allow popups to open preview in a new tab.'],
        'live-server',
      );
    }
  }, [buildStandaloneHtml, activeProjectSlug, appendConsoleEntry]);

  const handleExportHtml = useCallback(() => {
    const standalone = buildStandaloneHtml();
    const filename = `${activeProjectSlug}.html`;
    downloadSingleFileHtml(standalone.html, filename);
    appendConsoleEntry('info', [`Exported single-file bundle: ${filename}`], 'bundler');
    flashNotice(`Exported ${filename}`);
  }, [buildStandaloneHtml, activeProjectSlug, appendConsoleEntry, flashNotice]);

  const handleResetProject = useCallback(
    (template: VscodeStarterTemplate) => {
      const projPath = joinVfsPath(VSCODE_WORKSPACE_ROOT, template.folderName);
      createFolder(VSCODE_WORKSPACE_ROOT, template.folderName);
      for (const [fileName, content] of Object.entries(template.files)) {
        createFile(projPath, fileName, content, inferVscodeMimeType(fileName));
      }
      const prefix = `${projPath}/`;
      setDrafts((prev) => {
        const next: Record<string, string> = {};
        for (const [key, val] of Object.entries(prev)) {
          if (!key.startsWith(prefix)) {
            next[key] = val;
          }
        }
        return next;
      });
      setActiveProjectSlug(template.folderName);
      const entryPath = joinVfsPath(projPath, template.entryFile);
      setOpenTabs((prev) => (prev.includes(entryPath) ? prev : [...prev, entryPath]));
      setActiveFilePath(entryPath);
      setExpandedFolders((prev) => ({
        ...prev,
        [VSCODE_WORKSPACE_ROOT]: true,
        [projPath]: true,
      }));

      // Snapshot fresh VFS state on next tick
      window.setTimeout(() => {
        setAppliedNodesSnapshot(useVfsStore.getState().nodes);
        setPreviewRunCounter((c) => c + 1);
      }, 0);

      appendConsoleEntry(
        'info',
        [`Reset starter project ${template.folderName} to original template`],
        'workspace',
      );
      flashNotice(`Reset ${template.folderName}`);
    },
    [createFolder, createFile, appendConsoleEntry, flashNotice],
  );

  const closeTab = useCallback(
    (pathToClose: string) => {
      setOpenTabs((prev) => {
        const next = prev.filter((p) => p !== pathToClose);
        if (activeFilePath === pathToClose) {
          const closedIdx = prev.indexOf(pathToClose);
          const fallback = next[closedIdx] ?? next[closedIdx - 1] ?? null;
          setActiveFilePath(fallback);
          if (fallback) {
            setActiveProjectSlug(extractProjectSlug(fallback, useVfsStore.getState().nodes));
          }
        }
        return next;
      });
    },
    [activeFilePath],
  );

  const startCreateInline = useCallback(
    (kind: 'file' | 'folder', parentPath?: string) => {
      const targetParent =
        parentPath ??
        (kind === 'folder' ? VSCODE_WORKSPACE_ROOT : activeProjectPath);
      setSidebarOpen(true);
      setSidebarView('explorer');
      setExpandedFolders((prev) => ({
        ...prev,
        [VSCODE_WORKSPACE_ROOT]: true,
        [targetParent]: true,
      }));
      setInlineRename(null);
      setInlineCreate({ kind, parentPath: targetParent, value: '' });
    },
    [activeProjectPath],
  );

  const commitInlineCreate = useCallback(() => {
    if (!inlineCreate) return;
    const rawName = inlineCreate.value.trim().replace(/[\\/]+/g, '');
    if (!rawName) {
      setInlineCreate(null);
      return;
    }

    if (inlineCreate.kind === 'folder') {
      const created = createFolder(inlineCreate.parentPath, rawName);
      setExpandedFolders((prev) => ({
        ...prev,
        [inlineCreate.parentPath]: true,
        [created.path]: true,
      }));
      if (inlineCreate.parentPath === VSCODE_WORKSPACE_ROOT) {
        setActiveProjectSlug(created.name);
      }
      flashNotice(`Created folder ${created.name}`);
    } else {
      const mimeType = inferVscodeMimeType(rawName);
      const ext = getFileExtension(rawName);
      const starterContent =
        ext === 'html'
          ? '<!DOCTYPE html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8">\n  <title>New Page</title>\n</head>\n<body>\n  <h1>Hello Workspace</h1>\n</body>\n</html>\n'
          : ext === 'css'
            ? '/* Styles */\nbody {\n  font-family: system-ui, sans-serif;\n}\n'
            : ext === 'js'
              ? "console.log('New script loaded');\n"
              : '';
      const created = createFile(inlineCreate.parentPath, rawName, starterContent, mimeType);
      setExpandedFolders((prev) => ({ ...prev, [inlineCreate.parentPath]: true }));
      setOpenTabs((prev) => (prev.includes(created.path) ? prev : [...prev, created.path]));
      setActiveFilePath(created.path);
      setActiveProjectSlug(extractProjectSlug(created.path, useVfsStore.getState().nodes));
      flashNotice(`Created ${created.name}`);
      if (isNarrowWidth) {
        setMobilePane('code');
      }
    }

    setInlineCreate(null);
  }, [inlineCreate, createFolder, createFile, flashNotice, isNarrowWidth]);

  const commitInlineRename = useCallback(() => {
    if (!inlineRename) return;
    const cleanName = inlineRename.value.trim().replace(/[\\/]+/g, '');
    const oldPath = inlineRename.path;
    setInlineRename(null);
    if (!cleanName) return;

    const currentNode = useVfsStore.getState().nodes[oldPath];
    if (!currentNode || currentNode.name === cleanName) return;

    const renamed = renameNode(oldPath, cleanName);
    if (!renamed) {
      flashNotice('Rename failed: name already exists');
      return;
    }

    const oldPrefix = `${oldPath}/`;
    const newPath = renamed.path;

    setOpenTabs((prev) =>
      prev.map((tabPath) => {
        if (tabPath === oldPath) return newPath;
        if (tabPath.startsWith(oldPrefix)) {
          return `${newPath}/${tabPath.slice(oldPrefix.length)}`;
        }
        return tabPath;
      }),
    );

    setActiveFilePath((prev) => {
      if (!prev) return prev;
      if (prev === oldPath) return newPath;
      if (prev.startsWith(oldPrefix)) {
        return `${newPath}/${prev.slice(oldPrefix.length)}`;
      }
      return prev;
    });

    setDrafts((prev) => {
      const next: Record<string, string> = {};
      for (const [k, v] of Object.entries(prev)) {
        if (k === oldPath) {
          next[newPath] = v;
        } else if (k.startsWith(oldPrefix)) {
          next[`${newPath}/${k.slice(oldPrefix.length)}`] = v;
        } else {
          next[k] = v;
        }
      }
      return next;
    });

    if (currentNode.parentPath === VSCODE_WORKSPACE_ROOT && currentNode.type === 'folder') {
      if (activeProjectSlug === currentNode.name) {
        setActiveProjectSlug(renamed.name);
      }
    }

    flashNotice(`Renamed to ${renamed.name}`);
  }, [inlineRename, renameNode, flashNotice, activeProjectSlug]);

  const handleDeleteNode = useCallback(
    (targetPath: string) => {
      if (targetPath === VSCODE_WORKSPACE_ROOT) return;
      const node = useVfsStore.getState().nodes[targetPath];
      if (!node) return;

      deleteNode(targetPath);
      const prefix = `${targetPath}/`;

      setOpenTabs((prev) => {
        const remaining = prev.filter((p) => p !== targetPath && !p.startsWith(prefix));
        if (
          activeFilePath &&
          (activeFilePath === targetPath || activeFilePath.startsWith(prefix))
        ) {
          setActiveFilePath(remaining[0] ?? null);
        }
        return remaining;
      });

      setDrafts((prev) => {
        const next: Record<string, string> = {};
        for (const [k, v] of Object.entries(prev)) {
          if (k !== targetPath && !k.startsWith(prefix)) {
            next[k] = v;
          }
        }
        return next;
      });

      flashNotice(`Deleted ${node.name}`);
    },
    [deleteNode, activeFilePath, flashNotice],
  );

  const handleUploadFiles = useCallback(
    async (fileList: FileList | null) => {
      if (!fileList || fileList.length === 0) return;
      const targetFolder = activeProjectPath;
      createFolder(VSCODE_WORKSPACE_ROOT, activeProjectSlug);

      let firstCreatedPath: string | null = null;
      let count = 0;

      for (const file of Array.from(fileList)) {
        const cleanName = file.name.trim().replace(/[\\/]+/g, '');
        if (!cleanName) continue;
        try {
          const text = await file.text();
          const created = createFile(
            targetFolder,
            cleanName,
            text,
            inferVscodeMimeType(cleanName),
          );
          if (!firstCreatedPath) firstCreatedPath = created.path;
          count += 1;
        } catch {
          appendConsoleEntry('error', [`Failed to read uploaded file ${cleanName}`], 'workspace');
        }
      }

      if (firstCreatedPath) {
        setOpenTabs((prev) =>
          prev.includes(firstCreatedPath as string)
            ? prev
            : [...prev, firstCreatedPath as string],
        );
        setActiveFilePath(firstCreatedPath);
        setExpandedFolders((prev) => ({
          ...prev,
          [VSCODE_WORKSPACE_ROOT]: true,
          [targetFolder]: true,
        }));
      }

      if (count > 0) {
        appendConsoleEntry(
          'info',
          [`Uploaded ${count} file(s) into ${formatWindowsPath(targetFolder)}`],
          'workspace',
        );
        flashNotice(`Uploaded ${count} file(s)`);
        setAppliedNodesSnapshot(useVfsStore.getState().nodes);
        setPreviewRunCounter((c) => c + 1);
      }
    },
    [activeProjectPath, activeProjectSlug, createFolder, createFile, appendConsoleEntry, flashNotice],
  );

  // Live workspace search across all text files in C:/Workspace
  const searchMatches = useMemo<SearchMatch[]>(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return [];
    const results: SearchMatch[] = [];
    const prefix = `${VSCODE_WORKSPACE_ROOT}/`;

    const workspaceFiles = Object.values(effectiveNodes)
      .filter((node) => node.path.startsWith(prefix) && isTextFileNode(node))
      .sort((a, b) => a.path.localeCompare(b.path));

    for (const file of workspaceFiles) {
      const lines = (file.content ?? '').split('\n');
      for (let idx = 0; idx < lines.length; idx += 1) {
        const line = lines[idx];
        if (line.toLowerCase().includes(query)) {
          results.push({
            id: `${file.path}:${idx + 1}`,
            filePath: file.path,
            relPath: file.path.slice(prefix.length),
            fileName: file.name,
            lineNumber: idx + 1,
            snippet: line.trim().slice(0, 120),
          });
          if (results.length >= 80) return results;
        }
      }
    }
    return results;
  }, [searchQuery, effectiveNodes]);

  // Console counts for Problems & Status Bar
  const { errorCount, warningCount, problemEntries } = useMemo(() => {
    let errors = 0;
    let warnings = 0;
    const problems: VscodeConsoleEntry[] = [];
    for (const entry of consoleEntries) {
      if (entry.level === 'error') {
        errors += 1;
        problems.push(entry);
      } else if (entry.level === 'warn') {
        warnings += 1;
        problems.push(entry);
      }
    }
    return { errorCount: errors, warningCount: warnings, problemEntries: problems };
  }, [consoleEntries]);

  const activeTemplate = useMemo(
    () => VSCODE_STARTER_TEMPLATES.find((t) => t.folderName === activeProjectSlug) ?? null,
    [activeProjectSlug],
  );

  // Command Palette actions
  const paletteCommands = useMemo<VscodePaletteCommand[]>(() => {
    const cmds: VscodePaletteCommand[] = [
      {
        id: 'file-save',
        category: 'File',
        label: 'Save Active File',
        shortcut: 'Ctrl+S',
        run: () => saveActiveFile(),
      },
      {
        id: 'file-save-all',
        category: 'File',
        label: 'Save All Modified Files',
        run: () => {
          const saved = saveAllDirtyFiles();
          flashNotice(saved > 0 ? `Saved ${saved} file(s)` : 'All files already saved');
        },
      },
      {
        id: 'file-new',
        category: 'File',
        label: 'New File in Active Project',
        run: () => startCreateInline('file', activeProjectPath),
      },
      {
        id: 'file-new-folder',
        category: 'File',
        label: 'New Project Folder in Workspace',
        run: () => startCreateInline('folder', VSCODE_WORKSPACE_ROOT),
      },
      {
        id: 'file-upload',
        category: 'File',
        label: 'Upload Local Files into Active Project',
        run: () => uploadInputRef.current?.click(),
      },
      {
        id: 'file-export',
        category: 'File',
        label: 'Export Standalone HTML Bundle',
        run: () => handleExportHtml(),
      },
      {
        id: 'run-preview',
        category: 'Run',
        label: 'Refresh Live Preview',
        shortcut: 'Ctrl+Enter',
        run: () => runPreviewNow(),
      },
      {
        id: 'run-ie6',
        category: 'Run',
        label: 'Open Active Project in Internet Explorer 6',
        run: () => handleOpenInIe6(),
      },
      {
        id: 'run-new-tab',
        category: 'Run',
        label: 'Open Live Preview in New Browser Tab',
        run: () => handleOpenNewTab(),
      },
      {
        id: 'run-toggle-autoreload',
        category: 'Run',
        label: autoReload ? 'Disable Auto Live-Reload' : 'Enable Auto Live-Reload',
        run: () => setAutoReload((v) => !v),
      },
      {
        id: 'view-toggle-sidebar',
        category: 'View',
        label: sidebarOpen ? 'Hide Primary Side Bar' : 'Show Primary Side Bar',
        shortcut: 'Ctrl+B',
        run: () => setSidebarOpen((v) => !v),
      },
      {
        id: 'view-toggle-preview',
        category: 'View',
        label: previewOpen ? 'Hide Live Preview Pane' : 'Show Live Preview Pane',
        run: () => {
          if (isNarrowWidth) {
            setMobilePane((p) => (p === 'code' ? 'preview' : 'code'));
            setPreviewOpen(true);
          } else {
            setPreviewOpen((v) => !v);
          }
        },
      },
      {
        id: 'view-toggle-console',
        category: 'View',
        label: consoleOpen ? 'Hide Integrated Console' : 'Show Integrated Console',
        shortcut: 'Ctrl+J',
        run: () => setConsoleOpen((v) => !v),
      },
      {
        id: 'view-clear-console',
        category: 'Console',
        label: 'Clear Integrated Console',
        run: () => setConsoleEntries([]),
      },
      {
        id: 'view-explorer',
        category: 'View',
        label: 'Show Explorer',
        run: () => {
          setSidebarView('explorer');
          setSidebarOpen(true);
        },
      },
      {
        id: 'view-search',
        category: 'View',
        label: 'Search Across Workspace',
        run: () => {
          setSidebarView('search');
          setSidebarOpen(true);
        },
      },
      {
        id: 'view-templates',
        category: 'View',
        label: 'Browse Starter Templates',
        run: () => {
          setSidebarView('templates');
          setSidebarOpen(true);
        },
      },
      {
        id: 'theme-toggle',
        category: 'Preferences',
        label: theme === 'dark' ? 'Color Theme: Switch to Light+' : 'Color Theme: Switch to Dark+',
        run: () => setTheme((t) => (t === 'dark' ? 'light' : 'dark')),
      },
      {
        id: 'editor-wrap',
        category: 'Editor',
        label: wordWrap ? 'Toggle Word Wrap (Off)' : 'Toggle Word Wrap (On)',
        run: () => setWordWrap((w) => !w),
      },
      {
        id: 'editor-font-inc',
        category: 'Editor',
        label: 'Increase Editor Font Size',
        run: () => setFontSize((s) => Math.min(20, s + 1)),
      },
      {
        id: 'editor-font-dec',
        category: 'Editor',
        label: 'Decrease Editor Font Size',
        run: () => setFontSize((s) => Math.max(10, s - 1)),
      },
    ];

    for (const tpl of VSCODE_STARTER_TEMPLATES) {
      cmds.push({
        id: `tpl-open-${tpl.id}`,
        category: 'Project',
        label: `Open Starter: ${tpl.title} (${tpl.folderName})`,
        run: () => openProjectBySlug(tpl.folderName, tpl.entryFile),
      });
    }

    if (activeTemplate) {
      cmds.push({
        id: 'tpl-reset-active',
        category: 'Project',
        label: `Reset Current Project (${activeTemplate.folderName})`,
        run: () => handleResetProject(activeTemplate),
      });
    }

    return cmds;
  }, [
    saveActiveFile,
    saveAllDirtyFiles,
    flashNotice,
    startCreateInline,
    activeProjectPath,
    handleExportHtml,
    runPreviewNow,
    handleOpenInIe6,
    handleOpenNewTab,
    autoReload,
    sidebarOpen,
    previewOpen,
    isNarrowWidth,
    consoleOpen,
    theme,
    wordWrap,
    openProjectBySlug,
    activeTemplate,
    handleResetProject,
  ]);

  // Global keyboard shortcuts when this VS Code window is active
  useEffect(() => {
    const isWindowActive = activeWindowId === win.id;
    if (!isWindowActive) return;

    const handleCaptureKeyDown = (event: KeyboardEvent) => {
      const mod = event.ctrlKey || event.metaKey;
      if (!mod) return;
      const key = event.key.toLowerCase();

      if (event.shiftKey && key === 'p') {
        event.preventDefault();
        event.stopPropagation();
        setPaletteOpen((open) => !open);
        return;
      }

      if (!event.shiftKey && !event.altKey && key === 'b') {
        event.preventDefault();
        event.stopPropagation();
        setSidebarOpen((open) => !open);
        return;
      }

      if (!event.shiftKey && !event.altKey && (key === 'j' || event.key === '`')) {
        event.preventDefault();
        event.stopPropagation();
        setConsoleOpen((open) => !open);
      }
    };

    const handleBubbleKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;
      const mod = event.ctrlKey || event.metaKey;
      if (!mod) return;
      const key = event.key.toLowerCase();

      if (!event.shiftKey && !event.altKey && key === 's') {
        event.preventDefault();
        saveActiveFile();
        return;
      }

      if (!event.shiftKey && !event.altKey && event.key === 'Enter') {
        event.preventDefault();
        runPreviewNow();
      }
    };

    window.addEventListener('keydown', handleCaptureKeyDown, true);
    window.addEventListener('keydown', handleBubbleKeyDown, false);
    return () => {
      window.removeEventListener('keydown', handleCaptureKeyDown, true);
      window.removeEventListener('keydown', handleBubbleKeyDown, false);
    };
  }, [activeWindowId, win.id, saveActiveFile, runPreviewNow]);

  // Helper to list sorted children of a folder
  const getSortedChildren = useCallback(
    (folderPath: string): VfsNode[] => {
      return Object.values(nodes)
        .filter((n) => n.parentPath === folderPath)
        .sort((a, b) => {
          if (a.type !== b.type) return a.type === 'folder' ? -1 : 1;
          return a.name.localeCompare(b.name);
        });
    },
    [nodes],
  );

  // Theme surface colors sourced directly from VSCODE_THEME_TOKENS
  const surfaceHoverBg = tokens.actionHover;
  const fileActiveBg = tokens.fileActive;
  const fileActiveText = tokens.fileActiveText;
  const actionBtnBg = tokens.actionBg;
  const actionBtnText = tokens.text;
  const menuPopupBg = isDark ? tokens.sidebar : tokens.editor;
  const menuPopupBorder = tokens.borderStrong;
  const inputBg = tokens.inputBg;

  // Recursive Explorer tree renderer
  const renderExplorerNodes = (parentPath: string, depth: number): React.ReactNode => {
    const children = getSortedChildren(parentPath);
    const showCreateHere = inlineCreate && inlineCreate.parentPath === parentPath;

    return (
      <div className="flex flex-col">
        {showCreateHere && (
          <div
            className="flex items-center gap-1.5 py-1 pr-2"
            style={{ paddingLeft: `${depth * 12 + 12}px` }}
          >
            <span
              className="shrink-0 rounded px-1 py-0.5 font-mono text-[9px] font-bold uppercase"
              style={{
                backgroundColor: isDark ? '#0066B8' : '#005A9E',
                color: '#FFFFFF',
              }}
            >
              {inlineCreate.kind === 'folder' ? 'DIR' : 'NEW'}
            </span>
            <input
              type="text"
              autoFocus
              aria-label={
                inlineCreate.kind === 'folder' ? 'New folder name' : 'New file name'
              }
              placeholder={
                inlineCreate.kind === 'folder' ? 'folder-name' : 'script.js'
              }
              value={inlineCreate.value}
              onChange={(e) =>
                setInlineCreate((prev) => (prev ? { ...prev, value: e.target.value } : null))
              }
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  commitInlineCreate();
                } else if (e.key === 'Escape') {
                  e.preventDefault();
                  setInlineCreate(null);
                }
              }}
              onBlur={commitInlineCreate}
              className="min-w-0 flex-1 rounded-sm px-1.5 py-0.5 font-mono text-[11px] outline-none"
              style={{
                backgroundColor: inputBg,
                color: tokens.text,
                border: `1px solid ${tokens.accent}`,
              }}
            />
          </div>
        )}

        {children.map((node) => {
          const isFolder = node.type === 'folder';
          const isExpanded = Boolean(expandedFolders[node.path]);
          const isSelected = activeFilePath === node.path;
          const isRenaming = inlineRename?.path === node.path;
          const dirty = !isFolder && isFileDirty(node.path);
          const badge = !isFolder ? getFileBadge(node.name, theme) : null;

          return (
            <div key={node.path} className="flex flex-col">
              <div
                className="group flex min-h-[26px] items-center justify-between pr-1.5 transition-colors"
                style={{
                  paddingLeft: `${depth * 12 + 8}px`,
                  backgroundColor: isSelected ? fileActiveBg : 'transparent',
                  color: isSelected ? fileActiveText : tokens.text,
                }}
              >
                {isRenaming ? (
                  <div className="flex min-w-0 flex-1 items-center gap-1 py-0.5 pr-1">
                    <input
                      type="text"
                      autoFocus
                      aria-label={`Rename ${node.name}`}
                      value={inlineRename.value}
                      onChange={(e) =>
                        setInlineRename((prev) =>
                          prev ? { ...prev, value: e.target.value } : null,
                        )
                      }
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          commitInlineRename();
                        } else if (e.key === 'Escape') {
                          e.preventDefault();
                          setInlineRename(null);
                        }
                      }}
                      onBlur={commitInlineRename}
                      className="min-w-0 flex-1 rounded-sm px-1.5 py-0.5 font-mono text-[11px] outline-none"
                      style={{
                        backgroundColor: inputBg,
                        color: tokens.text,
                        border: `1px solid ${tokens.accent}`,
                      }}
                    />
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      if (isFolder) {
                        setExpandedFolders((prev) => ({
                          ...prev,
                          [node.path]: !prev[node.path],
                        }));
                        if (node.parentPath === VSCODE_WORKSPACE_ROOT) {
                          setActiveProjectSlug(node.name);
                        }
                      } else {
                        openFileInEditor(node.path);
                      }
                    }}
                    className="flex min-w-0 flex-1 items-center gap-1.5 py-1 text-left focus:outline-none focus-visible:underline"
                    title={formatWindowsPath(node.path)}
                  >
                    {isFolder ? (
                      <svg
                        className="h-3 w-3 shrink-0 transition-transform"
                        style={{
                          transform: isExpanded ? 'rotate(90deg)' : 'rotate(0deg)',
                          color: tokens.textMuted,
                        }}
                        viewBox="0 0 12 12"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.6"
                        aria-hidden="true"
                      >
                        <path d="M4 2.5L8 6L4 9.5" />
                      </svg>
                    ) : (
                      badge && (
                        <span
                          className="shrink-0 rounded-sm px-1 py-[1px] font-mono text-[9px] font-bold leading-none"
                          style={{
                            color: badge.color,
                            backgroundColor: badge.bg,
                          }}
                        >
                          {badge.label}
                        </span>
                      )
                    )}
                    <span
                      className={`min-w-0 flex-1 truncate font-mono text-[12px] ${
                        isFolder ? 'font-semibold' : ''
                      }`}
                    >
                      {node.name}
                    </span>
                    {dirty && (
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: tokens.accent }}
                        aria-label="Unsaved changes"
                        title="Unsaved changes"
                      />
                    )}
                  </button>
                )}

                {!isRenaming && (
                  <div className="ml-1 flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
                    {isFolder && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          startCreateInline('file', node.path);
                        }}
                        className="rounded p-0.5 focus:outline-none focus-visible:ring-1"
                        style={{ color: tokens.textMuted }}
                        title={`New file in ${node.name}`}
                        aria-label={`New file in ${node.name}`}
                      >
                        <svg
                          className="h-3.5 w-3.5"
                          viewBox="0 0 16 16"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.5"
                          aria-hidden="true"
                        >
                          <path d="M8 3v10M3 8h10" />
                        </svg>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setInlineCreate(null);
                        setInlineRename({ path: node.path, value: node.name });
                      }}
                      className="rounded p-0.5 focus:outline-none focus-visible:ring-1"
                      style={{ color: tokens.textMuted }}
                      title={`Rename ${node.name}`}
                      aria-label={`Rename ${node.name}`}
                    >
                      <svg
                        className="h-3.5 w-3.5"
                        viewBox="0 0 16 16"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.4"
                        aria-hidden="true"
                      >
                        <path d="M11.2 2.8l2 2L5.5 12.5H3.5v-2l7.7-7.7z" />
                      </svg>
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteNode(node.path);
                      }}
                      className="rounded p-0.5 focus:outline-none focus-visible:ring-1"
                      style={{ color: tokens.textMuted }}
                      title={`Delete ${node.name}`}
                      aria-label={`Delete ${node.name}`}
                    >
                      <svg
                        className="h-3.5 w-3.5"
                        viewBox="0 0 16 16"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.4"
                        aria-hidden="true"
                      >
                        <path d="M3.5 4.5h9M6 4.5V3h4v1.5M5 4.5l.6 8.5h4.8l.6-8.5" />
                      </svg>
                    </button>
                  </div>
                )}
              </div>

              {isFolder && isExpanded && renderExplorerNodes(node.path, depth + 1)}
            </div>
          );
        })}
      </div>
    );
  };

  // Breadcrumb segments for active file
  const breadcrumbSegments = useMemo(() => {
    if (!activeFilePath) return ['C:\\Workspace', activeProjectSlug];
    const rel = activeFilePath.startsWith(`${VSCODE_WORKSPACE_ROOT}/`)
      ? activeFilePath.slice(`${VSCODE_WORKSPACE_ROOT}/`.length).split('/')
      : activeFilePath.split('/');
    return ['C:\\Workspace', ...rel];
  }, [activeFilePath, activeProjectSlug]);

  // Menu styling classes (solid opaque, z-[9550])
  const menuContentStyle: React.CSSProperties = {
    backgroundColor: menuPopupBg,
    color: tokens.text,
    border: `1px solid ${menuPopupBorder}`,
  };

  const menuItemClass =
    'flex cursor-pointer items-center justify-between gap-6 rounded-sm px-2.5 py-1.5 text-[12px] outline-none select-none data-[highlighted]:bg-[#0066B8] data-[highlighted]:text-white data-[disabled]:opacity-45';

  const menuSeparatorStyle: React.CSSProperties = {
    height: '1px',
    margin: '4px 6px',
    backgroundColor: tokens.border,
  };

  const liveServerUrl = `http://localhost:5500/${activeProjectSlug}/`;

  return (
    <div
      ref={containerRef}
      className="@container/vscode relative flex h-full w-full min-w-0 min-h-0 flex-col overflow-hidden select-none"
      style={{
        backgroundColor: tokens.editor,
        color: tokens.text,
        fontFamily: "var(--font-ui, 'PT Sans', Tahoma, sans-serif)",
      }}
    >
      {/* Hidden local file upload input */}
      <input
        ref={uploadInputRef}
        type="file"
        multiple
        accept=".html,.htm,.css,.js,.mjs,.jsx,.ts,.tsx,.md,.json,.txt,.svg"
        className="hidden"
        onChange={(e) => {
          void handleUploadFiles(e.target.files);
          e.target.value = '';
        }}
      />

      {/* Top Single-Line Menu Bar + Quick Actions */}
      <div
        className="flex h-8 shrink-0 items-center justify-between gap-2 px-2 text-[12px]"
        style={{
          backgroundColor: tokens.menubar,
          color: tokens.text,
          borderBottom: `1px solid ${tokens.border}`,
        }}
      >
        <Menubar.Root className="flex min-w-0 items-center gap-0.5">
          {/* File Menu */}
          <Menubar.Menu>
            <Menubar.Trigger
              className="rounded-sm px-2 py-0.5 text-[12px] outline-none focus-visible:ring-1"
              style={{ color: tokens.text }}
            >
              File
            </Menubar.Trigger>
            <Menubar.Portal>
              <Menubar.Content
                align="start"
                sideOffset={2}
                className="z-[9550] min-w-[220px] rounded-sm p-1 shadow-lg"
                style={menuContentStyle}
              >
                <Menubar.Item
                  className={menuItemClass}
                  onSelect={() => startCreateInline('file', activeProjectPath)}
                >
                  <span>New File...</span>
                </Menubar.Item>
                <Menubar.Item
                  className={menuItemClass}
                  onSelect={() => startCreateInline('folder', VSCODE_WORKSPACE_ROOT)}
                >
                  <span>New Folder...</span>
                </Menubar.Item>
                <Menubar.Item
                  className={menuItemClass}
                  onSelect={() => uploadInputRef.current?.click()}
                >
                  <span>Upload Files into Project...</span>
                </Menubar.Item>
                <Menubar.Separator style={menuSeparatorStyle} />
                <Menubar.Item className={menuItemClass} onSelect={saveActiveFile}>
                  <span>Save</span>
                  <span className="font-mono text-[11px] opacity-75">Ctrl+S</span>
                </Menubar.Item>
                <Menubar.Item
                  className={menuItemClass}
                  onSelect={() => {
                    const count = saveAllDirtyFiles();
                    flashNotice(count > 0 ? `Saved ${count} file(s)` : 'All files saved');
                  }}
                >
                  <span>Save All</span>
                </Menubar.Item>
                <Menubar.Separator style={menuSeparatorStyle} />
                <Menubar.Item className={menuItemClass} onSelect={handleExportHtml}>
                  <span>Export Standalone HTML</span>
                </Menubar.Item>
                {activeTemplate && (
                  <Menubar.Item
                    className={menuItemClass}
                    onSelect={() => handleResetProject(activeTemplate)}
                  >
                    <span>Reset Project ({activeTemplate.folderName})</span>
                  </Menubar.Item>
                )}
                <Menubar.Separator style={menuSeparatorStyle} />
                <Menubar.Item
                  className={menuItemClass}
                  disabled={!activeFilePath}
                  onSelect={() => {
                    if (activeFilePath) closeTab(activeFilePath);
                  }}
                >
                  <span>Close Active Tab</span>
                </Menubar.Item>
                <Menubar.Item
                  className={menuItemClass}
                  onSelect={() => closeWindow(win.id)}
                >
                  <span>Exit VS Code</span>
                </Menubar.Item>
              </Menubar.Content>
            </Menubar.Portal>
          </Menubar.Menu>

          {/* Edit Menu */}
          <Menubar.Menu>
            <Menubar.Trigger
              className="rounded-sm px-2 py-0.5 text-[12px] outline-none focus-visible:ring-1"
              style={{ color: tokens.text }}
            >
              Edit
            </Menubar.Trigger>
            <Menubar.Portal>
              <Menubar.Content
                align="start"
                sideOffset={2}
                className="z-[9550] min-w-[215px] rounded-sm p-1 shadow-lg"
                style={menuContentStyle}
              >
                <Menubar.Item
                  className={menuItemClass}
                  onSelect={() => {
                    setSidebarView('search');
                    setSidebarOpen(true);
                  }}
                >
                  <span>Find in Workspace</span>
                </Menubar.Item>
                <Menubar.Item
                  className={menuItemClass}
                  onSelect={() => setWordWrap((w) => !w)}
                >
                  <span>Word Wrap: {wordWrap ? 'On' : 'Off'}</span>
                </Menubar.Item>
                <Menubar.Separator style={menuSeparatorStyle} />
                <Menubar.Item
                  className={menuItemClass}
                  onSelect={() => setFontSize((s) => Math.min(20, s + 1))}
                >
                  <span>Increase Font Size</span>
                  <span className="font-mono text-[11px] opacity-75">{fontSize}px</span>
                </Menubar.Item>
                <Menubar.Item
                  className={menuItemClass}
                  onSelect={() => setFontSize((s) => Math.max(10, s - 1))}
                >
                  <span>Decrease Font Size</span>
                </Menubar.Item>
                <Menubar.Item
                  className={menuItemClass}
                  onSelect={() => setFontSize(13)}
                >
                  <span>Reset Font Size (13px)</span>
                </Menubar.Item>
              </Menubar.Content>
            </Menubar.Portal>
          </Menubar.Menu>

          {/* View Menu */}
          <Menubar.Menu>
            <Menubar.Trigger
              className="rounded-sm px-2 py-0.5 text-[12px] outline-none focus-visible:ring-1"
              style={{ color: tokens.text }}
            >
              View
            </Menubar.Trigger>
            <Menubar.Portal>
              <Menubar.Content
                align="start"
                sideOffset={2}
                className="z-[9550] min-w-[225px] rounded-sm p-1 shadow-lg"
                style={menuContentStyle}
              >
                <Menubar.Item
                  className={menuItemClass}
                  onSelect={() => setPaletteOpen(true)}
                >
                  <span>Command Palette...</span>
                  <span className="font-mono text-[11px] opacity-75">Ctrl+Shift+P</span>
                </Menubar.Item>
                <Menubar.Separator style={menuSeparatorStyle} />
                <Menubar.Item
                  className={menuItemClass}
                  onSelect={() => {
                    setSidebarView('explorer');
                    setSidebarOpen(true);
                  }}
                >
                  <span>Explorer</span>
                </Menubar.Item>
                <Menubar.Item
                  className={menuItemClass}
                  onSelect={() => {
                    setSidebarView('search');
                    setSidebarOpen(true);
                  }}
                >
                  <span>Search</span>
                </Menubar.Item>
                <Menubar.Item
                  className={menuItemClass}
                  onSelect={() => {
                    setSidebarView('templates');
                    setSidebarOpen(true);
                  }}
                >
                  <span>Starter Templates</span>
                </Menubar.Item>
                <Menubar.Separator style={menuSeparatorStyle} />
                <Menubar.Item
                  className={menuItemClass}
                  onSelect={() => setSidebarOpen((v) => !v)}
                >
                  <span>Toggle Side Bar</span>
                  <span className="font-mono text-[11px] opacity-75">Ctrl+B</span>
                </Menubar.Item>
                <Menubar.Item
                  className={menuItemClass}
                  onSelect={() => {
                    if (isNarrowWidth) {
                      setMobilePane((p) => (p === 'code' ? 'preview' : 'code'));
                      setPreviewOpen(true);
                    } else {
                      setPreviewOpen((v) => !v);
                    }
                  }}
                >
                  <span>Toggle Live Preview</span>
                </Menubar.Item>
                <Menubar.Item
                  className={menuItemClass}
                  onSelect={() => setConsoleOpen((v) => !v)}
                >
                  <span>Toggle Console Panel</span>
                  <span className="font-mono text-[11px] opacity-75">Ctrl+J</span>
                </Menubar.Item>
                <Menubar.Separator style={menuSeparatorStyle} />
                <Menubar.Item
                  className={menuItemClass}
                  onSelect={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
                >
                  <span>Switch Theme ({theme === 'dark' ? 'Light+' : 'Dark+'})</span>
                </Menubar.Item>
              </Menubar.Content>
            </Menubar.Portal>
          </Menubar.Menu>

          {/* Run Menu */}
          <Menubar.Menu>
            <Menubar.Trigger
              className="rounded-sm px-2 py-0.5 text-[12px] outline-none focus-visible:ring-1"
              style={{ color: tokens.text }}
            >
              Run
            </Menubar.Trigger>
            <Menubar.Portal>
              <Menubar.Content
                align="start"
                sideOffset={2}
                className="z-[9550] min-w-[225px] rounded-sm p-1 shadow-lg"
                style={menuContentStyle}
              >
                <Menubar.Item className={menuItemClass} onSelect={runPreviewNow}>
                  <span>Run / Refresh Preview</span>
                  <span className="font-mono text-[11px] opacity-75">Ctrl+Enter</span>
                </Menubar.Item>
                <Menubar.Item
                  className={menuItemClass}
                  onSelect={() => setAutoReload((v) => !v)}
                >
                  <span>Auto Live-Reload: {autoReload ? 'On' : 'Off'}</span>
                </Menubar.Item>
                <Menubar.Separator style={menuSeparatorStyle} />
                <Menubar.Item className={menuItemClass} onSelect={handleOpenInIe6}>
                  <span>Open in Internet Explorer 6</span>
                </Menubar.Item>
                <Menubar.Item className={menuItemClass} onSelect={handleOpenNewTab}>
                  <span>Open Preview in New Tab</span>
                </Menubar.Item>
                <Menubar.Separator style={menuSeparatorStyle} />
                <Menubar.Item
                  className={menuItemClass}
                  onSelect={() => setConsoleEntries([])}
                >
                  <span>Clear Console Output</span>
                </Menubar.Item>
              </Menubar.Content>
            </Menubar.Portal>
          </Menubar.Menu>

          {/* Help Menu */}
          <Menubar.Menu>
            <Menubar.Trigger
              className="rounded-sm px-2 py-0.5 text-[12px] outline-none focus-visible:ring-1"
              style={{ color: tokens.text }}
            >
              Help
            </Menubar.Trigger>
            <Menubar.Portal>
              <Menubar.Content
                align="start"
                sideOffset={2}
                className="z-[9550] min-w-[230px] rounded-sm p-1 shadow-lg"
                style={menuContentStyle}
              >
                <Menubar.Item
                  className={menuItemClass}
                  onSelect={() => setPaletteOpen(true)}
                >
                  <span>Show All Commands</span>
                  <span className="font-mono text-[11px] opacity-75">Ctrl+Shift+P</span>
                </Menubar.Item>
                <Menubar.Item
                  className={menuItemClass}
                  onSelect={() => {
                    const readmePath = `${activeProjectPath}/README.md`;
                    if (nodes[readmePath]?.type === 'file') {
                      openFileInEditor(readmePath);
                    } else {
                      flashNotice('No README.md in active project');
                    }
                  }}
                >
                  <span>Open Project README.md</span>
                </Menubar.Item>
                <Menubar.Separator style={menuSeparatorStyle} />
                {VSCODE_STARTER_TEMPLATES.map((tpl) => (
                  <Menubar.Item
                    key={tpl.id}
                    className={menuItemClass}
                    onSelect={() => openProjectBySlug(tpl.folderName, tpl.entryFile)}
                  >
                    <span>Switch to {tpl.folderName}</span>
                  </Menubar.Item>
                ))}
              </Menubar.Content>
            </Menubar.Portal>
          </Menubar.Menu>
        </Menubar.Root>

        {/* Right Quick Actions */}
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={runPreviewNow}
            className="rounded-sm px-2 py-0.5 text-[11px] font-bold transition-opacity hover:opacity-90 focus:outline-none focus-visible:ring-1 focus-visible:ring-white"
            style={{
              backgroundColor: tokens.statusBg,
              color: tokens.statusText,
            }}
            title="Run and refresh Live Preview (Ctrl+Enter)"
          >
            Run
          </button>
          <button
            type="button"
            onClick={handleOpenInIe6}
            className="rounded-sm px-2 py-0.5 text-[11px] transition-opacity hover:opacity-90 focus:outline-none focus-visible:ring-1"
            style={{
              backgroundColor: actionBtnBg,
              color: actionBtnText,
              border: `1px solid ${tokens.borderStrong}`,
            }}
            title={`Open ${liveServerUrl} in Internet Explorer 6`}
          >
            <span className="hidden @[640px]/vscode:inline">Open in IE6</span>
            <span className="@[640px]/vscode:hidden">IE6</span>
          </button>
          <button
            type="button"
            onClick={handleOpenNewTab}
            className="hidden @[560px]/vscode:inline-flex rounded-sm px-2 py-0.5 text-[11px] transition-opacity hover:opacity-90 focus:outline-none focus-visible:ring-1"
            style={{
              backgroundColor: actionBtnBg,
              color: actionBtnText,
              border: `1px solid ${tokens.borderStrong}`,
            }}
            title="Open standalone Live Preview in a new browser tab"
          >
            New Tab
          </button>
          <button
            type="button"
            onClick={handleExportHtml}
            className="hidden @[640px]/vscode:inline-flex rounded-sm px-2 py-0.5 text-[11px] transition-opacity hover:opacity-90 focus:outline-none focus-visible:ring-1"
            style={{
              backgroundColor: actionBtnBg,
              color: actionBtnText,
              border: `1px solid ${tokens.borderStrong}`,
            }}
            title="Download project as a self-contained single-file HTML"
          >
            Export HTML
          </button>
        </div>
      </div>

      {/* IDE Main Body */}
      <div className="relative flex min-h-0 min-w-0 flex-1 overflow-hidden">
        {/* Left Slim Activity Bar (44px) */}
        <aside
          className="z-30 flex w-11 shrink-0 flex-col items-center py-1.5"
          style={{
            backgroundColor: tokens.activity,
            borderRight: `1px solid ${tokens.border}`,
          }}
          aria-label="Activity Bar"
        >
          {/* Explorer */}
          <button
            type="button"
            aria-label="Explorer"
            title="Explorer (Ctrl+B)"
            onClick={() => {
              if (sidebarOpen && sidebarView === 'explorer') {
                setSidebarOpen(false);
              } else {
                setSidebarView('explorer');
                setSidebarOpen(true);
              }
            }}
            className="flex h-10 w-full items-center justify-center focus:outline-none focus-visible:ring-1"
            style={{
              color:
                sidebarOpen && sidebarView === 'explorer'
                  ? isDark
                    ? '#FFFFFF'
                    : '#1E1E1E'
                  : tokens.textMuted,
              borderLeft:
                sidebarOpen && sidebarView === 'explorer'
                  ? `2px solid ${tokens.accent}`
                  : '2px solid transparent',
            }}
          >
            <svg
              className="h-5 w-5"
              viewBox="0 0 20 20"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              aria-hidden="true"
            >
              <path d="M4 3h7l3 3v11H4V3z" />
              <path d="M7 10h4M7 13h4" />
            </svg>
          </button>

          {/* Search */}
          <button
            type="button"
            aria-label="Search"
            title="Search Workspace"
            onClick={() => {
              if (sidebarOpen && sidebarView === 'search') {
                setSidebarOpen(false);
              } else {
                setSidebarView('search');
                setSidebarOpen(true);
              }
            }}
            className="flex h-10 w-full items-center justify-center focus:outline-none focus-visible:ring-1"
            style={{
              color:
                sidebarOpen && sidebarView === 'search'
                  ? isDark
                    ? '#FFFFFF'
                    : '#1E1E1E'
                  : tokens.textMuted,
              borderLeft:
                sidebarOpen && sidebarView === 'search'
                  ? `2px solid ${tokens.accent}`
                  : '2px solid transparent',
            }}
          >
            <svg
              className="h-5 w-5"
              viewBox="0 0 20 20"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              aria-hidden="true"
            >
              <circle cx="8.5" cy="8.5" r="5" />
              <path d="M12.5 12.5L16.5 16.5" />
            </svg>
          </button>

          {/* Templates */}
          <button
            type="button"
            aria-label="Starter Templates"
            title="Starter Templates"
            onClick={() => {
              if (sidebarOpen && sidebarView === 'templates') {
                setSidebarOpen(false);
              } else {
                setSidebarView('templates');
                setSidebarOpen(true);
              }
            }}
            className="flex h-10 w-full items-center justify-center focus:outline-none focus-visible:ring-1"
            style={{
              color:
                sidebarOpen && sidebarView === 'templates'
                  ? isDark
                    ? '#FFFFFF'
                    : '#1E1E1E'
                  : tokens.textMuted,
              borderLeft:
                sidebarOpen && sidebarView === 'templates'
                  ? `2px solid ${tokens.accent}`
                  : '2px solid transparent',
            }}
          >
            <svg
              className="h-5 w-5"
              viewBox="0 0 20 20"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              aria-hidden="true"
            >
              <rect x="3" y="3" width="6" height="6" />
              <rect x="11" y="3" width="6" height="6" />
              <rect x="3" y="11" width="6" height="6" />
              <rect x="11" y="11" width="6" height="6" />
            </svg>
          </button>

          {/* Live Preview Toggle */}
          <button
            type="button"
            aria-label="Toggle Live Preview"
            title="Toggle Live Preview"
            onClick={() => {
              if (isNarrowWidth) {
                setMobilePane((p) => (p === 'code' ? 'preview' : 'code'));
                setPreviewOpen(true);
              } else {
                setPreviewOpen((v) => !v);
              }
            }}
            className="flex h-10 w-full items-center justify-center focus:outline-none focus-visible:ring-1"
            style={{
              color:
                (isNarrowWidth ? mobilePane === 'preview' : previewOpen)
                  ? isDark
                    ? '#FFFFFF'
                    : '#1E1E1E'
                  : tokens.textMuted,
              borderLeft: '2px solid transparent',
            }}
          >
            <svg
              className="h-5 w-5"
              viewBox="0 0 20 20"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              aria-hidden="true"
            >
              <rect x="3" y="4" width="14" height="12" rx="1" />
              <path d="M10 4v12" />
            </svg>
          </button>

          {/* Console Toggle */}
          <button
            type="button"
            aria-label="Toggle Console"
            title="Toggle Integrated Console (Ctrl+J)"
            onClick={() => setConsoleOpen((v) => !v)}
            className="flex h-10 w-full items-center justify-center focus:outline-none focus-visible:ring-1"
            style={{
              color: consoleOpen
                ? isDark
                  ? '#FFFFFF'
                  : '#1E1E1E'
                : tokens.textMuted,
              borderLeft: '2px solid transparent',
            }}
          >
            <svg
              className="h-5 w-5"
              viewBox="0 0 20 20"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              aria-hidden="true"
            >
              <rect x="3" y="4" width="14" height="12" rx="1" />
              <path d="M6 8l2.5 2L6 12M10 12h4" />
            </svg>
          </button>

          {/* Command Palette */}
          <button
            type="button"
            aria-label="Command Palette"
            title="Command Palette (Ctrl+Shift+P)"
            onClick={() => setPaletteOpen(true)}
            className="flex h-10 w-full items-center justify-center focus:outline-none focus-visible:ring-1"
            style={{
              color: paletteOpen
                ? isDark
                  ? '#FFFFFF'
                  : '#1E1E1E'
                : tokens.textMuted,
              borderLeft: '2px solid transparent',
            }}
          >
            <svg
              className="h-5 w-5"
              viewBox="0 0 20 20"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              aria-hidden="true"
            >
              <path d="M4 6l4 4-4 4M10 14h6" />
            </svg>
          </button>

          {/* Bottom Theme Toggle */}
          <button
            type="button"
            aria-label={theme === 'dark' ? 'Switch to Light+ Theme' : 'Switch to Dark+ Theme'}
            title={theme === 'dark' ? 'Switch to Light+ Theme' : 'Switch to Dark+ Theme'}
            onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
            className="mt-auto flex h-10 w-full items-center justify-center focus:outline-none focus-visible:ring-1"
            style={{ color: tokens.textMuted }}
          >
            {theme === 'dark' ? (
              <svg
                className="h-5 w-5"
                viewBox="0 0 20 20"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                aria-hidden="true"
              >
                <circle cx="10" cy="10" r="4" />
                <path d="M10 2.5v2M10 15.5v2M2.5 10h2M15.5 10h2M4.7 4.7l1.4 1.4M13.9 13.9l1.4 1.4M15.3 4.7l-1.4 1.4M6.1 13.9l-1.4 1.4" />
              </svg>
            ) : (
              <svg
                className="h-5 w-5"
                viewBox="0 0 20 20"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                aria-hidden="true"
              >
                <path d="M14.8 12.6A5.8 5.8 0 0 1 7.4 5.2a6 6 0 1 0 7.4 7.4z" />
              </svg>
            )}
          </button>
        </aside>

        {/* Scrim for narrow overlay drawer (solid dark scrim) */}
        {sidebarOpen && (
          <div
            className="absolute inset-0 left-11 z-10 bg-black/45 @[840px]/vscode:hidden"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
        )}

        {/* Collapsible Sidebar (inline >= 840px, overlay drawer < 840px) */}
        {sidebarOpen && (
          <aside
            className="absolute inset-y-0 left-11 z-20 flex w-[215px] max-w-[calc(100%-44px)] shrink-0 flex-col overflow-hidden shadow-lg @[840px]/vscode:static @[840px]/vscode:z-auto @[840px]/vscode:w-[205px] @[840px]/vscode:shadow-none"
            style={{
              backgroundColor: tokens.sidebar,
              borderRight: `1px solid ${tokens.border}`,
              color: tokens.text,
            }}
            aria-label={
              sidebarView === 'explorer'
                ? 'File Explorer'
                : sidebarView === 'search'
                  ? 'Workspace Search'
                  : 'Starter Templates'
            }
          >
            {/* EXPLORER VIEW */}
            {sidebarView === 'explorer' && (
              <>
                <div
                  className="flex h-8 shrink-0 items-center justify-between px-2.5"
                  style={{ borderBottom: `1px solid ${tokens.border}` }}
                >
                  <span
                    className="font-mono text-[11px] font-bold uppercase tracking-wider"
                    style={{ color: tokens.textMuted }}
                  >
                    Explorer
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => startCreateInline('file', activeProjectPath)}
                      className="rounded p-1 transition-colors hover:opacity-100 focus:outline-none focus-visible:ring-1"
                      style={{ color: tokens.text }}
                      title={`New File in ${activeProjectSlug}`}
                      aria-label="New File"
                    >
                      <svg
                        className="h-3.5 w-3.5"
                        viewBox="0 0 16 16"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.5"
                        aria-hidden="true"
                      >
                        <path d="M4 2h5l3 3v9H4V2z" />
                        <path d="M8 7v4M6 9h4" />
                      </svg>
                    </button>
                    <button
                      type="button"
                      onClick={() => startCreateInline('folder', VSCODE_WORKSPACE_ROOT)}
                      className="rounded p-1 transition-colors hover:opacity-100 focus:outline-none focus-visible:ring-1"
                      style={{ color: tokens.text }}
                      title="New Folder in C:\Workspace"
                      aria-label="New Folder"
                    >
                      <svg
                        className="h-3.5 w-3.5"
                        viewBox="0 0 16 16"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.5"
                        aria-hidden="true"
                      >
                        <path d="M2 4h4l1.5 1.5H14v7.5H2V4z" />
                        <path d="M8 7.5v3M6.5 9h3" />
                      </svg>
                    </button>
                    <button
                      type="button"
                      onClick={() => uploadInputRef.current?.click()}
                      className="rounded p-1 transition-colors hover:opacity-100 focus:outline-none focus-visible:ring-1"
                      style={{ color: tokens.text }}
                      title={`Upload local files into ${activeProjectSlug}`}
                      aria-label="Upload Files"
                    >
                      <svg
                        className="h-3.5 w-3.5"
                        viewBox="0 0 16 16"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.5"
                        aria-hidden="true"
                      >
                        <path d="M8 10V3M5 6l3-3 3 3M3 13h10" />
                      </svg>
                    </button>
                  </div>
                </div>

                <div
                  className="flex shrink-0 items-center justify-between px-2.5 py-1.5 text-[11px] font-bold"
                  style={{
                    color: tokens.text,
                    borderBottom: `1px solid ${tokens.border}`,
                  }}
                >
                  <span className="truncate font-mono">C:\Workspace</span>
                  <span
                    className="shrink-0 font-mono text-[10px] font-normal"
                    style={{ color: tokens.textMuted }}
                  >
                    {activeProjectSlug}
                  </span>
                </div>

                <div className="min-h-0 flex-1 overflow-y-auto py-1">
                  {renderExplorerNodes(VSCODE_WORKSPACE_ROOT, 0)}
                </div>
              </>
            )}

            {/* SEARCH VIEW */}
            {sidebarView === 'search' && (
              <>
                <div
                  className="flex h-8 shrink-0 items-center justify-between px-2.5"
                  style={{ borderBottom: `1px solid ${tokens.border}` }}
                >
                  <span
                    className="font-mono text-[11px] font-bold uppercase tracking-wider"
                    style={{ color: tokens.textMuted }}
                  >
                    Search
                  </span>
                  {searchQuery.trim() && (
                    <span
                      className="font-mono text-[10px]"
                      style={{ color: tokens.textMuted }}
                    >
                      {searchMatches.length} hits
                    </span>
                  )}
                </div>

                <div className="p-2" style={{ borderBottom: `1px solid ${tokens.border}` }}>
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search C:\Workspace..."
                    aria-label="Search across workspace files"
                    className="w-full rounded-sm px-2 py-1 font-mono text-[11px] outline-none"
                    style={{
                      backgroundColor: inputBg,
                      color: tokens.text,
                      border: `1px solid ${tokens.borderStrong}`,
                    }}
                  />
                </div>

                <div className="min-h-0 flex-1 overflow-y-auto p-1.5">
                  {!searchQuery.trim() ? (
                    <p
                      className="px-2 py-3 text-[11px]"
                      style={{ color: tokens.textMuted }}
                    >
                      Type a keyword to search across all HTML, CSS, JS, JSON, and Markdown
                      files in C:\Workspace.
                    </p>
                  ) : searchMatches.length === 0 ? (
                    <p
                      className="px-2 py-3 text-[11px]"
                      style={{ color: tokens.textMuted }}
                    >
                      No matches found for &ldquo;{searchQuery.trim()}&rdquo;.
                    </p>
                  ) : (
                    <ul className="flex flex-col gap-1">
                      {searchMatches.map((match) => (
                        <li key={match.id}>
                          <button
                            type="button"
                            onClick={() => openFileInEditor(match.filePath)}
                            className="flex w-full flex-col gap-0.5 rounded-sm px-2 py-1.5 text-left transition-colors focus:outline-none focus-visible:ring-1"
                            style={{
                              backgroundColor: surfaceHoverBg,
                              color: tokens.text,
                            }}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="truncate font-mono text-[11px] font-bold">
                                {match.relPath}
                              </span>
                              <span
                                className="shrink-0 font-mono text-[10px]"
                                style={{ color: tokens.textMuted }}
                              >
                                Ln {match.lineNumber}
                              </span>
                            </div>
                            <span
                              className="truncate font-mono text-[10px]"
                              style={{ color: tokens.textMuted }}
                            >
                              {match.snippet}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </>
            )}

            {/* TEMPLATES VIEW */}
            {sidebarView === 'templates' && (
              <>
                <div
                  className="flex h-8 shrink-0 items-center justify-between px-2.5"
                  style={{ borderBottom: `1px solid ${tokens.border}` }}
                >
                  <span
                    className="font-mono text-[11px] font-bold uppercase tracking-wider"
                    style={{ color: tokens.textMuted }}
                  >
                    Templates
                  </span>
                  <span
                    className="font-mono text-[10px]"
                    style={{ color: tokens.textMuted }}
                  >
                    {VSCODE_STARTER_TEMPLATES.length} ready
                  </span>
                </div>

                <div className="min-h-0 flex-1 overflow-y-auto p-2">
                  <div className="flex flex-col gap-2">
                    {VSCODE_STARTER_TEMPLATES.map((tpl) => {
                      const isCurrent = activeProjectSlug === tpl.folderName;
                      return (
                        <div
                          key={tpl.id}
                          className="flex flex-col gap-1.5 rounded-sm p-2.5"
                          style={{
                            backgroundColor: isDark ? '#1E1E1E' : '#FFFFFF',
                            border: `1px solid ${isCurrent ? tokens.accent : tokens.border}`,
                          }}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="truncate text-[12px] font-bold">
                              {tpl.title}
                            </span>
                            {isCurrent && (
                              <span
                                className="shrink-0 rounded-sm px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase"
                                style={{
                                  backgroundColor: tokens.statusBg,
                                  color: tokens.statusText,
                                }}
                              >
                                Active
                              </span>
                            )}
                          </div>
                          <span
                            className="font-mono text-[10px]"
                            style={{ color: tokens.textMuted }}
                          >
                            {tpl.folderName}/
                          </span>
                          <p
                            className="text-[11px] leading-snug"
                            style={{ color: tokens.textMuted }}
                          >
                            {tpl.description}
                          </p>
                          <div className="mt-1 flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openProjectBySlug(tpl.folderName, tpl.entryFile)}
                              className="flex-1 rounded-sm px-2 py-1 text-[11px] font-bold transition-opacity hover:opacity-90 focus:outline-none focus-visible:ring-1"
                              style={{
                                backgroundColor: tokens.statusBg,
                                color: tokens.statusText,
                              }}
                            >
                              Open Project
                            </button>
                            <button
                              type="button"
                              onClick={() => handleResetProject(tpl)}
                              className="rounded-sm px-2 py-1 text-[11px] transition-opacity hover:opacity-90 focus:outline-none focus-visible:ring-1"
                              style={{
                                backgroundColor: actionBtnBg,
                                color: actionBtnText,
                                border: `1px solid ${tokens.borderStrong}`,
                              }}
                            >
                              Reset Files
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </>
            )}
          </aside>
        )}

        {/* Center + Right Workspace & Bottom Console */}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
          {/* Narrow Container Switcher (< 760px): Code / Preview pill bar */}
          <div
            className="flex h-8 shrink-0 items-center justify-between gap-2 px-2 @[760px]/vscode:hidden"
            style={{
              backgroundColor: tokens.sidebar,
              borderBottom: `1px solid ${tokens.border}`,
            }}
          >
            <div
              className="inline-flex rounded-sm p-0.5"
              style={{
                backgroundColor: tokens.editor,
                border: `1px solid ${tokens.borderStrong}`,
              }}
              role="tablist"
              aria-label="Workspace view switcher"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mobilePane === 'code'}
                onClick={() => setMobilePane('code')}
                className="rounded-sm px-2.5 py-0.5 text-[11px] font-bold transition-colors focus:outline-none"
                style={{
                  backgroundColor:
                    mobilePane === 'code' ? tokens.statusBg : 'transparent',
                  color: mobilePane === 'code' ? tokens.statusText : tokens.textMuted,
                }}
              >
                Code
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mobilePane === 'preview'}
                onClick={() => {
                  setPreviewOpen(true);
                  setMobilePane('preview');
                }}
                className="rounded-sm px-2.5 py-0.5 text-[11px] font-bold transition-colors focus:outline-none"
                style={{
                  backgroundColor:
                    mobilePane === 'preview' ? tokens.statusBg : 'transparent',
                  color: mobilePane === 'preview' ? tokens.statusText : tokens.textMuted,
                }}
              >
                Preview
              </button>
            </div>
            <span
              className="min-w-0 truncate font-mono text-[11px]"
              style={{ color: tokens.textMuted }}
            >
              {activeFilePath ? getBaseName(activeFilePath) : activeProjectSlug}
            </span>
          </div>

          {/* Editor + Live Preview Split Area */}
          <div className="flex min-h-0 min-w-0 flex-1 flex-row overflow-hidden">
            {/* Center Editor Pane */}
            <section
              className={`${
                mobilePane === 'code' ? 'flex' : 'hidden @[760px]/vscode:flex'
              } min-h-0 min-w-0 flex-1 flex-col overflow-hidden`}
              style={{ backgroundColor: tokens.editor }}
              aria-label="Code Editor"
            >
              {/* Multi-Tab Bar */}
              <div
                className="flex h-8 shrink-0 items-stretch overflow-x-auto overflow-y-hidden"
                style={{
                  backgroundColor: tokens.sidebar,
                  borderBottom: `1px solid ${tokens.border}`,
                }}
                role="tablist"
                aria-label="Open Editor Tabs"
              >
                {openTabs.map((tabPath) => {
                  const isActive = tabPath === activeFilePath;
                  const name = getBaseName(tabPath);
                  const dirty = isFileDirty(tabPath);
                  const badge = getFileBadge(name, theme);
                  return (
                    <div
                      key={tabPath}
                      className="flex h-full shrink-0 items-center gap-1.5 px-2.5 text-[12px]"
                      style={{
                        backgroundColor: isActive ? tokens.tabActive : tokens.tabIdle,
                        color: isActive
                          ? isDark
                            ? '#FFFFFF'
                            : '#1E1E1E'
                          : tokens.textMuted,
                        borderTop: isActive
                          ? `2px solid ${tokens.accent}`
                          : '2px solid transparent',
                        borderRight: `1px solid ${tokens.border}`,
                      }}
                    >
                      <button
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        onClick={() => openFileInEditor(tabPath)}
                        className="flex items-center gap-1.5 focus:outline-none"
                        title={formatWindowsPath(tabPath)}
                      >
                        <span
                          className="rounded-sm px-1 py-[1px] font-mono text-[9px] font-bold leading-none"
                          style={{ color: badge.color, backgroundColor: badge.bg }}
                        >
                          {badge.label}
                        </span>
                        <span className="max-w-[130px] truncate font-mono text-[11px]">
                          {name}
                        </span>
                      </button>
                      {dirty && (
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{ backgroundColor: tokens.accent }}
                          title="Unsaved changes"
                          aria-label="Unsaved"
                        />
                      )}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          closeTab(tabPath);
                        }}
                        className="ml-0.5 rounded px-1 py-0.5 font-mono text-[11px] leading-none opacity-70 hover:opacity-100 focus:outline-none focus-visible:ring-1"
                        style={{ color: 'inherit' }}
                        aria-label={`Close ${name}`}
                        title={`Close ${name}`}
                      >
                        x
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* Breadcrumbs */}
              <div
                className="flex h-6 shrink-0 items-center justify-between gap-2 px-3 font-mono text-[11px]"
                style={{
                  backgroundColor: tokens.editor,
                  borderBottom: `1px solid ${tokens.border}`,
                  color: tokens.textMuted,
                }}
              >
                <div className="flex min-w-0 items-center gap-1.5 truncate">
                  {breadcrumbSegments.map((seg, idx) => (
                    <React.Fragment key={`${seg}-${idx}`}>
                      {idx > 0 && <span aria-hidden="true">&gt;</span>}
                      <span
                        className={
                          idx === breadcrumbSegments.length - 1
                            ? 'truncate font-semibold'
                            : 'truncate'
                        }
                        style={{
                          color:
                            idx === breadcrumbSegments.length - 1
                              ? tokens.text
                              : tokens.textMuted,
                        }}
                      >
                        {seg}
                      </span>
                    </React.Fragment>
                  ))}
                </div>
                {statusNotice && (
                  <span
                    className="shrink-0 rounded-sm px-1.5 py-0.5 font-mono text-[10px] font-bold"
                    style={{
                      backgroundColor: tokens.statusBg,
                      color: tokens.statusText,
                    }}
                  >
                    {statusNotice}
                  </span>
                )}
              </div>

              {/* CodeMirror 6 Editor Body */}
              <div className="min-h-0 min-w-0 flex-1 overflow-hidden">
                {activeFilePath && activeFileNode ? (
                  <VscodeEditorPane
                    filePath={activeFilePath}
                    content={activeEditorContent}
                    theme={theme}
                    wordWrap={wordWrap}
                    fontSize={fontSize}
                    onChange={handleEditorChange}
                    onCursorChange={setCursorPos}
                    onSaveShortcut={saveActiveFile}
                    onRunShortcut={runPreviewNow}
                  />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center gap-3 p-6 text-center">
                    <svg
                      className="h-12 w-12 opacity-40"
                      viewBox="0 0 40 40"
                      fill="none"
                      aria-hidden="true"
                    >
                      <path d="M29 6L35 9V31L29 34L12 20L29 6Z" fill="#007ACC" />
                      <path d="M6 13L11 10L29 26L29 34L6 13Z" fill="#1F9CF0" />
                      <path d="M6 27L11 30L29 14L29 6L6 27Z" fill="#39AEFF" />
                    </svg>
                    <p className="text-[13px] font-semibold">No editor file open</p>
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => openProjectBySlug(DEFAULT_PROJECT_SLUG, 'index.html')}
                        className="rounded-sm px-3 py-1 text-[12px] font-bold"
                        style={{
                          backgroundColor: tokens.statusBg,
                          color: tokens.statusText,
                        }}
                      >
                        Open hello-portfolio
                      </button>
                      <button
                        type="button"
                        onClick={() => startCreateInline('file', activeProjectPath)}
                        className="rounded-sm px-3 py-1 text-[12px]"
                        style={{
                          backgroundColor: actionBtnBg,
                          color: actionBtnText,
                          border: `1px solid ${tokens.borderStrong}`,
                        }}
                      >
                        New File
                      </button>
                      <button
                        type="button"
                        onClick={() => setPaletteOpen(true)}
                        className="rounded-sm px-3 py-1 text-[12px]"
                        style={{
                          backgroundColor: actionBtnBg,
                          color: actionBtnText,
                          border: `1px solid ${tokens.borderStrong}`,
                        }}
                      >
                        Command Palette
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </section>

            {/* Right Split Live Preview Pane */}
            {previewOpen && (
              <section
                className={`${
                  mobilePane === 'preview' ? 'flex flex-1' : 'hidden @[760px]/vscode:flex'
                } min-h-0 min-w-0 flex-col overflow-hidden @[760px]/vscode:w-[44%] @[760px]/vscode:min-w-[260px] @[760px]/vscode:max-w-[540px] @[760px]/vscode:flex-none`}
                style={{
                  backgroundColor: isDark ? '#1B1B1C' : '#F0F2F5',
                  borderLeft: isNarrowWidth ? 'none' : `1px solid ${tokens.border}`,
                }}
                aria-label="Live Preview"
              >
                {/* Compact Preview Browser Bar */}
                <div
                  className="flex h-8 shrink-0 items-center gap-1 px-1.5 text-[11px]"
                  style={{
                    backgroundColor: tokens.sidebar,
                    borderBottom: `1px solid ${tokens.border}`,
                    color: tokens.text,
                  }}
                >
                  <div
                    className="min-w-0 flex-1 truncate rounded-sm px-2 py-0.5 font-mono text-[11px]"
                    style={{
                      backgroundColor: inputBg,
                      border: `1px solid ${tokens.borderStrong}`,
                      color: tokens.text,
                    }}
                    title={liveServerUrl}
                  >
                    {liveServerUrl}
                  </div>
                  <button
                    type="button"
                    onClick={runPreviewNow}
                    className="shrink-0 rounded-sm px-1.5 py-0.5 text-[11px] focus:outline-none focus-visible:ring-1"
                    style={{
                      backgroundColor: actionBtnBg,
                      color: actionBtnText,
                      border: `1px solid ${tokens.borderStrong}`,
                    }}
                    title="Refresh Live Preview"
                  >
                    Refresh
                  </button>
                  <button
                    type="button"
                    onClick={() => setAutoReload((v) => !v)}
                    className="shrink-0 rounded-sm px-1.5 py-0.5 text-[11px] font-semibold focus:outline-none focus-visible:ring-1"
                    style={{
                      backgroundColor: autoReload ? tokens.statusBg : actionBtnBg,
                      color: autoReload ? tokens.statusText : actionBtnText,
                      border: `1px solid ${autoReload ? tokens.statusBg : tokens.borderStrong}`,
                    }}
                    title="Toggle 450ms Auto Live-Reload"
                    aria-pressed={autoReload}
                  >
                    Auto
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setPreviewViewport((v) => (v === 'desktop' ? 'mobile' : 'desktop'))
                    }
                    className="hidden @[980px]/vscode:inline-flex shrink-0 rounded-sm px-1.5 py-0.5 text-[11px] focus:outline-none focus-visible:ring-1"
                    style={{
                      backgroundColor:
                        previewViewport === 'mobile' ? tokens.statusBg : actionBtnBg,
                      color:
                        previewViewport === 'mobile' ? tokens.statusText : actionBtnText,
                      border: `1px solid ${tokens.borderStrong}`,
                    }}
                    title="Toggle Desktop or Mobile Preview Width"
                  >
                    {previewViewport === 'desktop' ? 'Mobile' : 'Desktop'}
                  </button>
                  <button
                    type="button"
                    onClick={handleOpenInIe6}
                    className="shrink-0 rounded-sm px-1.5 py-0.5 text-[11px] focus:outline-none focus-visible:ring-1"
                    style={{
                      backgroundColor: actionBtnBg,
                      color: actionBtnText,
                      border: `1px solid ${tokens.borderStrong}`,
                    }}
                    title={`Launch ${liveServerUrl} in IE6`}
                  >
                    IE6
                  </button>
                  <button
                    type="button"
                    onClick={handleOpenNewTab}
                    className="hidden @[1040px]/vscode:inline-flex shrink-0 rounded-sm px-1.5 py-0.5 text-[11px] focus:outline-none focus-visible:ring-1"
                    style={{
                      backgroundColor: actionBtnBg,
                      color: actionBtnText,
                      border: `1px solid ${tokens.borderStrong}`,
                    }}
                    title="Open preview in new browser tab"
                  >
                    New Tab
                  </button>
                </div>

                {/* Sandboxed Live Preview Frame */}
                <div
                  className={`flex min-h-0 min-w-0 flex-1 overflow-auto ${
                    previewViewport === 'mobile' ? 'items-stretch justify-center p-3' : ''
                  }`}
                >
                  <iframe
                    key={`${activeProjectSlug}-${resolvedEntryFile}-${previewRunCounter}`}
                    title="VS Code Live Preview"
                    sandbox="allow-scripts allow-forms allow-modals"
                    srcDoc={previewDoc.html}
                    className={
                      previewViewport === 'mobile'
                        ? 'h-full w-[375px] max-w-full rounded-md bg-white shadow-md'
                        : 'h-full w-full border-0 bg-white'
                    }
                    style={
                      previewViewport === 'mobile'
                        ? { border: `1px solid ${tokens.borderStrong}` }
                        : undefined
                    }
                  />
                </div>
              </section>
            )}
          </div>

          {/* Collapsible Bottom Console / Problems Panel */}
          {consoleOpen && (
            <section
              className="flex h-32 shrink-0 flex-col overflow-hidden"
              style={{
                backgroundColor: tokens.consoleBg,
                borderTop: `1px solid ${tokens.border}`,
                color: tokens.text,
              }}
              aria-label="Integrated Console Panel"
            >
              <div
                className="flex h-7 shrink-0 items-center justify-between px-3 text-[11px]"
                style={{ borderBottom: `1px solid ${tokens.border}` }}
              >
                <div className="flex items-center gap-4" role="tablist">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={consoleTab === 'console'}
                    onClick={() => setConsoleTab('console')}
                    className="flex h-7 items-center gap-1.5 font-semibold focus:outline-none"
                    style={{
                      color: consoleTab === 'console' ? tokens.text : tokens.textMuted,
                      borderBottom:
                        consoleTab === 'console'
                          ? `2px solid ${tokens.accent}`
                          : '2px solid transparent',
                    }}
                  >
                    <span>Console</span>
                    <span
                      className="rounded-sm px-1 font-mono text-[10px]"
                      style={{
                        backgroundColor: isDark ? '#2D2D2D' : '#E2E2E2',
                        color: tokens.text,
                      }}
                    >
                      {consoleEntries.length}
                    </span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={consoleTab === 'problems'}
                    onClick={() => setConsoleTab('problems')}
                    className="flex h-7 items-center gap-1.5 font-semibold focus:outline-none"
                    style={{
                      color: consoleTab === 'problems' ? tokens.text : tokens.textMuted,
                      borderBottom:
                        consoleTab === 'problems'
                          ? `2px solid ${tokens.accent}`
                          : '2px solid transparent',
                    }}
                  >
                    <span>Problems</span>
                    <span
                      className="rounded-sm px-1 font-mono text-[10px]"
                      style={{
                        backgroundColor:
                          errorCount > 0
                            ? '#B91C1C'
                            : warningCount > 0
                              ? '#B45309'
                              : isDark
                                ? '#2D2D2D'
                                : '#E2E2E2',
                        color:
                          errorCount > 0 || warningCount > 0 ? '#FFFFFF' : tokens.text,
                      }}
                    >
                      {errorCount + warningCount}
                    </span>
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setConsoleEntries([])}
                    className="rounded-sm px-1.5 py-0.5 text-[11px] hover:underline focus:outline-none focus-visible:ring-1"
                    style={{ color: tokens.textMuted }}
                  >
                    Clear
                  </button>
                  <button
                    type="button"
                    onClick={() => setConsoleOpen(false)}
                    className="rounded-sm px-1.5 py-0.5 font-mono text-[11px] hover:underline focus:outline-none focus-visible:ring-1"
                    style={{ color: tokens.textMuted }}
                    aria-label="Hide Console Panel"
                    title="Hide Console Panel (Ctrl+J)"
                  >
                    x
                  </button>
                </div>
              </div>

              <div className="min-h-0 flex-1 overflow-y-auto px-3 py-1.5 font-mono text-[11px] leading-relaxed select-text">
                {consoleTab === 'console' ? (
                  consoleEntries.length === 0 ? (
                    <div style={{ color: tokens.textMuted }}>
                      Console cleared. Click Run or interact with the preview to see logs.
                    </div>
                  ) : (
                    <div className="flex flex-col gap-0.5">
                      {consoleEntries.map((entry) => {
                        const levelColor =
                          entry.level === 'error'
                            ? isDark
                              ? '#F87171'
                              : '#B91C1C'
                            : entry.level === 'warn'
                              ? isDark
                                ? '#FBBF24'
                                : '#9A5B00'
                              : entry.level === 'info'
                                ? isDark
                                  ? '#7DD3FC'
                                  : '#005A9E'
                                : tokens.text;
                        return (
                          <div key={entry.id} className="flex items-start gap-2 break-all">
                            <span
                              className="shrink-0 opacity-65"
                              style={{ color: tokens.textMuted }}
                            >
                              {entry.timestamp}
                            </span>
                            <span
                              className="shrink-0 font-bold"
                              style={{ color: levelColor }}
                            >
                              [{entry.level}]
                            </span>
                            <span style={{ color: levelColor }}>
                              {entry.args.join(' ')}
                            </span>
                          </div>
                        );
                      })}
                      <div ref={consoleEndRef} />
                    </div>
                  )
                ) : problemEntries.length === 0 ? (
                  <div style={{ color: tokens.textMuted }}>
                    No problems detected in active workspace.
                  </div>
                ) : (
                  <div className="flex flex-col gap-1">
                    {problemEntries.map((entry) => {
                      const isErr = entry.level === 'error';
                      return (
                        <div key={entry.id} className="flex items-start gap-2 break-all">
                          <span
                            className="shrink-0 font-bold"
                            style={{
                              color: isErr
                                ? isDark
                                  ? '#F87171'
                                  : '#B91C1C'
                                : isDark
                                  ? '#FBBF24'
                                  : '#9A5B00',
                            }}
                          >
                            {isErr ? '[error]' : '[warn]'}
                          </span>
                          <span>{entry.args.join(' ')}</span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </section>
          )}
        </div>
      </div>

      {/* Authentic VS Code Status Bar (#0066B8) */}
      <footer
        className="flex h-6 shrink-0 items-center justify-between gap-2 px-2.5 font-mono text-[11px]"
        style={{
          backgroundColor: tokens.statusBg,
          color: tokens.statusText,
        }}
      >
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={runPreviewNow}
            className="shrink-0 font-bold hover:underline focus:outline-none focus-visible:underline"
            title="Live Preview Server running on port 5500 (click to refresh)"
          >
            Go Live :5500
          </button>
          <span className="hidden @[500px]/vscode:inline truncate opacity-90">
            {activeProjectSlug}
          </span>
          <button
            type="button"
            onClick={() => {
              setConsoleTab('problems');
              setConsoleOpen(true);
            }}
            className="shrink-0 hover:underline focus:outline-none focus-visible:underline"
            title="View runtime errors and bundler warnings"
          >
            {errorCount}E {warningCount}W
          </button>
        </div>

        <div className="flex shrink-0 items-center gap-3">
          <span>
            Ln {cursorPos.line}, Col {cursorPos.col}
            {cursorPos.selectionLen > 0 ? ` (${cursorPos.selectionLen} sel)` : ''}
          </span>
          <span className="hidden @[600px]/vscode:inline">Spaces: 2</span>
          <span className="hidden @[660px]/vscode:inline">UTF-8</span>
          <span className="hidden @[480px]/vscode:inline">
            {detectLanguageLabel(activeFilePath)}
          </span>
          <button
            type="button"
            onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
            className="rounded-sm bg-black/20 px-1.5 py-0.5 font-bold hover:bg-black/30 focus:outline-none focus-visible:ring-1 focus-visible:ring-white"
            title="Toggle between Dark+ and Light+ themes"
          >
            {theme === 'dark' ? 'Dark+' : 'Light+'}
          </button>
        </div>
      </footer>

      {/* Command Palette Overlay */}
      <VscodeCommandPalette
        open={paletteOpen}
        theme={theme}
        commands={paletteCommands}
        onClose={() => setPaletteOpen(false)}
      />
    </div>
  );
};
