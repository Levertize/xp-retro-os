import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { AppComponentProps } from '../registryComponents';
import { AppMenuBar, type MenuConfig } from '../../components/window/AppMenuBar';
import { XpIcon } from '../../components/icons/XpIcons';
import {
  VFS_DESKTOP_PATH,
  VFS_DOCUMENTS_PATH,
  VFS_PROJECTS_PATH,
  joinVfsPath,
  useVfsStore,
} from '../../stores/useVfsStore';
import { useWindowStore } from '../../stores/useWindowStore';
import { retroAudio } from '../../core/audio/retroAudio';

type PendingAction = null | 'close' | 'new';
type FindMode = null | 'find' | 'replace';
type FontStyleId = 'regular' | 'italic' | 'bold' | 'bold-italic';

interface NotepadFontConfig {
  familyId: string;
  style: FontStyleId;
  sizePx: number;
}

interface FontOption {
  id: string;
  label: string;
  cssFamily: string;
}

const NOTEPAD_FONT_STORAGE_KEY = 'xp-retro-os:notepad-font';

const NOTEPAD_FONTS: ReadonlyArray<FontOption> = [
  { id: 'lucida-console', label: 'Lucida Console', cssFamily: "'Fragment Mono', 'Lucida Console', monospace" },
  { id: 'courier-new', label: 'Courier New', cssFamily: "'Courier New', Courier, monospace" },
  { id: 'consolas', label: 'Consolas', cssFamily: "Consolas, 'Fragment Mono', monospace" },
  { id: 'tahoma', label: 'Tahoma', cssFamily: "'PT Sans', Tahoma, sans-serif" },
  { id: 'verdana', label: 'Verdana', cssFamily: 'Verdana, Geneva, sans-serif' },
  { id: 'arial', label: 'Arial', cssFamily: 'Arial, Helvetica, sans-serif' },
  { id: 'georgia', label: 'Georgia', cssFamily: "Georgia, 'Times New Roman', serif" },
  { id: 'comic-sans', label: 'Comic Sans MS', cssFamily: "'Comic Sans MS', 'Segoe Print', cursive" },
];

const NOTEPAD_FONT_STYLES: ReadonlyArray<{ id: FontStyleId; label: string }> = [
  { id: 'regular', label: 'Regular' },
  { id: 'italic', label: 'Italic' },
  { id: 'bold', label: 'Bold' },
  { id: 'bold-italic', label: 'Bold Italic' },
];

const NOTEPAD_FONT_SIZES: ReadonlyArray<number> = [10, 11, 12, 13, 14, 16, 18, 20, 24, 28, 36];

const DEFAULT_FONT_CONFIG: NotepadFontConfig = {
  familyId: 'lucida-console',
  style: 'regular',
  sizePx: 13,
};

function readPersistedFontConfig(): NotepadFontConfig {
  if (typeof window === 'undefined') return DEFAULT_FONT_CONFIG;
  try {
    const raw = window.localStorage.getItem(NOTEPAD_FONT_STORAGE_KEY);
    if (!raw) return DEFAULT_FONT_CONFIG;
    const parsed = JSON.parse(raw) as Partial<NotepadFontConfig>;
    const validFamily = NOTEPAD_FONTS.some((f) => f.id === parsed.familyId)
      ? (parsed.familyId as string)
      : DEFAULT_FONT_CONFIG.familyId;
    const validStyle = NOTEPAD_FONT_STYLES.some((s) => s.id === parsed.style)
      ? (parsed.style as FontStyleId)
      : DEFAULT_FONT_CONFIG.style;
    const validSize =
      typeof parsed.sizePx === 'number' && parsed.sizePx >= 8 && parsed.sizePx <= 48
        ? parsed.sizePx
        : DEFAULT_FONT_CONFIG.sizePx;
    return { familyId: validFamily, style: validStyle, sizePx: validSize };
  } catch {
    return DEFAULT_FONT_CONFIG;
  }
}

function savePersistedFontConfig(config: NotepadFontConfig): void {
  try {
    window.localStorage.setItem(NOTEPAD_FONT_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota errors.
  }
}

function resolveFontOption(familyId: string): FontOption {
  return NOTEPAD_FONTS.find((f) => f.id === familyId) ?? NOTEPAD_FONTS[0];
}

function getFontStyleCss(style: FontStyleId): { fontWeight: number; fontStyle: 'normal' | 'italic' } {
  switch (style) {
    case 'bold':
      return { fontWeight: 700, fontStyle: 'normal' };
    case 'italic':
      return { fontWeight: 400, fontStyle: 'italic' };
    case 'bold-italic':
      return { fontWeight: 700, fontStyle: 'italic' };
    case 'regular':
    default:
      return { fontWeight: 400, fontStyle: 'normal' };
  }
}

function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

const SAVE_FOLDERS: ReadonlyArray<{ path: string; label: string }> = [
  { path: VFS_DESKTOP_PATH, label: 'C:\\Desktop' },
  { path: VFS_DOCUMENTS_PATH, label: 'C:\\My Documents' },
  { path: VFS_PROJECTS_PATH, label: 'C:\\Projects' },
];

function extractFileName(path: string | null): string {
  if (!path) return 'Untitled';
  const parts = path.split('/').filter(Boolean);
  return parts[parts.length - 1] || 'Untitled';
}

function computeLineCol(text: string, selectionStart: number): { ln: number; col: number } {
  const before = text.slice(0, selectionStart);
  const lines = before.split('\n');
  return {
    ln: lines.length,
    col: lines[lines.length - 1].length + 1,
  };
}

export function NotepadApp({ window: win }: AppComponentProps): React.ReactElement {
  const getNode = useVfsStore((s) => s.getNode);
  const createFile = useVfsStore((s) => s.createFile);
  const updateFileContent = useVfsStore((s) => s.updateFileContent);
  const closeWindow = useWindowStore((s) => s.closeWindow);
  const updateWindowTitle = useWindowStore((s) => s.updateWindowTitle);
  const registerCloseGuard = useWindowStore((s) => s.registerCloseGuard);
  const unregisterCloseGuard = useWindowStore((s) => s.unregisterCloseGuard);

  const initialLoad = useMemo(() => {
    const requestedPath =
      typeof win.params?.filePath === 'string' ? win.params.filePath : null;

    if (requestedPath) {
      const node = getNode(requestedPath);
      return {
        filePath: requestedPath,
        content: node?.content ?? '',
      };
    }

    if (typeof win.params?.initialContent === 'string') {
      return {
        filePath: null,
        content: win.params.initialContent,
      };
    }

    // Plain notepad launch opens a blank Untitled document
    return {
      filePath: null,
      content: '',
    };
  }, [getNode, win.params?.filePath, win.params?.initialContent]);

  const [currentPath, setCurrentPath] = useState<string | null>(initialLoad.filePath);
  const [content, setContent] = useState<string>(initialLoad.content);
  const [savedContent, setSavedContent] = useState<string>(initialLoad.content);
  const [undoStack, setUndoStack] = useState<string[]>([]);
  const [wordWrap, setWordWrap] = useState<boolean>(true);
  const [showStatusBar, setShowStatusBar] = useState<boolean>(true);
  const [showFormatBar, setShowFormatBar] = useState<boolean>(true);
  const [spellCheck, setSpellCheck] = useState<boolean>(false);
  const [zoomPercent, setZoomPercent] = useState<number>(100);
  const [fontConfig, setFontConfig] = useState<NotepadFontConfig>(() => readPersistedFontConfig());
  const [fontDialogOpen, setFontDialogOpen] = useState<boolean>(false);
  const [draftFont, setDraftFont] = useState<NotepadFontConfig>(fontConfig);
  const [goToOpen, setGoToOpen] = useState<boolean>(false);
  const [goToLineInput, setGoToLineInput] = useState<string>('1');
  const [cursorPos, setCursorPos] = useState<{ ln: number; col: number }>({
    ln: 1,
    col: 1,
  });

  const [saveAsOpen, setSaveAsOpen] = useState<boolean>(false);
  const [saveAsFolder, setSaveAsFolder] = useState<string>(VFS_DESKTOP_PATH);
  const [saveAsName, setSaveAsName] = useState<string>('Untitled.txt');
  const [aboutOpen, setAboutOpen] = useState<boolean>(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  // Find & Replace state
  const [findMode, setFindMode] = useState<FindMode>(null);
  const [findQuery, setFindQuery] = useState<string>('');
  const [replaceQuery, setReplaceQuery] = useState<string>('');
  const [matchCase, setMatchCase] = useState<boolean>(false);
  const [findMessage, setFindMessage] = useState<string | null>(null);

  // Unsaved confirmation modal
  const [unsavedPromptAction, setUnsavedPromptAction] = useState<PendingAction>(null);
  const [afterSaveAction, setAfterSaveAction] = useState<PendingAction>(null);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const findInputRef = useRef<HTMLInputElement>(null);
  const isDirtyRef = useRef<boolean>(false);
  const bypassCloseGuardRef = useRef<boolean>(false);

  const isDirty = content !== savedContent;
  isDirtyRef.current = isDirty;

  const displayName = extractFileName(currentPath);

  useEffect(() => {
    const prefix = isDirty ? '*' : '';
    updateWindowTitle(win.id, `${prefix}${displayName} - Notepad`);
  }, [displayName, isDirty, updateWindowTitle, win.id]);

  // Register window close guard so dirty documents prompt before closing
  useEffect(() => {
    registerCloseGuard(win.id, () => {
      if (bypassCloseGuardRef.current || !isDirtyRef.current) {
        return true;
      }
      retroAudio.playDing();
      setUnsavedPromptAction('close');
      return false;
    });
    return () => {
      unregisterCloseGuard(win.id);
    };
  }, [registerCloseGuard, unregisterCloseGuard, win.id]);

  useEffect(() => {
    if (typeof win.params?.filePath === 'string' && win.params.filePath !== currentPath) {
      const node = getNode(win.params.filePath);
      if (node && node.type === 'file') {
        const nextText = node.content ?? '';
        setCurrentPath(node.path);
        setContent(nextText);
        setSavedContent(nextText);
        setUndoStack([]);
        setCursorPos({ ln: 1, col: 1 });
      }
    }
  }, [currentPath, getNode, win.params?.filePath]);

  const showNotice = useCallback((message: string) => {
    setStatusNotice(message);
    window.setTimeout(() => {
      setStatusNotice((prev) => (prev === message ? null : prev));
    }, 2400);
  }, []);

  const commitContentChange = useCallback((nextText: string) => {
    setContent((prev) => {
      if (prev === nextText) return prev;
      setUndoStack((stack) => [...stack.slice(-24), prev]);
      return nextText;
    });
  }, []);

  const resetToBlank = useCallback(() => {
    retroAudio.playClick();
    setCurrentPath(null);
    setContent('');
    setSavedContent('');
    setUndoStack([]);
    setCursorPos({ ln: 1, col: 1 });
    setSaveAsOpen(false);
    setUnsavedPromptAction(null);
    setAfterSaveAction(null);
    showNotice('New document created');
    textareaRef.current?.focus();
  }, [showNotice]);

  const forceCloseNow = useCallback(() => {
    bypassCloseGuardRef.current = true;
    closeWindow(win.id);
  }, [closeWindow, win.id]);

  const executePendingAction = useCallback(
    (action: PendingAction) => {
      if (action === 'close') {
        forceCloseNow();
      } else if (action === 'new') {
        resetToBlank();
      }
    },
    [forceCloseNow, resetToBlank],
  );

  const handleRequestNew = useCallback(() => {
    if (isDirty) {
      setUnsavedPromptAction('new');
      return;
    }
    resetToBlank();
  }, [isDirty, resetToBlank]);

  const handleRequestExit = useCallback(() => {
    if (isDirty) {
      setUnsavedPromptAction('close');
      return;
    }
    retroAudio.playClick();
    forceCloseNow();
  }, [forceCloseNow, isDirty]);

  const openSaveAsDialog = useCallback(
    (followUp: PendingAction = null) => {
      retroAudio.playClick();
      const baseName = currentPath ? extractFileName(currentPath) : 'Notes.txt';
      setSaveAsName(baseName.endsWith('.txt') ? baseName : `${baseName}.txt`);
      setAfterSaveAction(followUp);
      setSaveAsOpen(true);
    },
    [currentPath],
  );

  const handleSave = useCallback(
    (followUp: PendingAction = null) => {
      if (!currentPath) {
        openSaveAsDialog(followUp);
        return;
      }

      retroAudio.playClick();
      const existing = getNode(currentPath);
      if (existing && existing.type === 'file') {
        updateFileContent(currentPath, content);
      } else {
        const parts = currentPath.split('/');
        const name = parts.pop() || 'Untitled.txt';
        const parent = parts.join('/') || VFS_DESKTOP_PATH;
        createFile(parent, name, content, 'text/plain');
      }
      setSavedContent(content);
      showNotice(`Saved ${extractFileName(currentPath)}`);
      if (followUp) {
        executePendingAction(followUp);
      }
    },
    [
      content,
      createFile,
      currentPath,
      executePendingAction,
      getNode,
      openSaveAsDialog,
      showNotice,
      updateFileContent,
    ],
  );

  const handleConfirmSaveAs = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = saveAsName.trim().replace(/[\\/]+/g, '');
    if (!trimmed) {
      retroAudio.playError();
      return;
    }
    const finalName = trimmed.includes('.') ? trimmed : `${trimmed}.txt`;
    const created = createFile(saveAsFolder, finalName, content, 'text/plain');
    const fullPath = created.path || joinVfsPath(saveAsFolder, finalName);
    retroAudio.playClick();
    setCurrentPath(fullPath);
    setSavedContent(content);
    setSaveAsOpen(false);
    showNotice(`Saved to ${fullPath}`);

    const nextAction = afterSaveAction;
    setAfterSaveAction(null);
    if (nextAction) {
      executePendingAction(nextAction);
    }
  };

  const handleDownloadTxt = useCallback(() => {
    retroAudio.playClick();
    const fileName = displayName.endsWith('.txt') ? displayName : `${displayName}.txt`;
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showNotice(`Downloaded ${fileName}`);
  }, [content, displayName, showNotice]);

  // Edit operations
  const handleUndo = useCallback(() => {
    if (undoStack.length === 0) return;
    const previous = undoStack[undoStack.length - 1];
    setUndoStack((prev) => prev.slice(0, -1));
    setContent(previous);
    showNotice('Undid last change');
  }, [showNotice, undoStack]);

  const handleCopy = useCallback(async () => {
    const el = textareaRef.current;
    if (!el) return;
    const start = el.selectionStart ?? 0;
    const end = el.selectionEnd ?? 0;
    if (end <= start) return;
    const selected = content.slice(start, end);
    try {
      await navigator.clipboard.writeText(selected);
    } catch {
      // Ignore clipboard permission errors.
    }
  }, [content]);

  const handleDeleteSelection = useCallback(() => {
    const el = textareaRef.current;
    if (!el) return;
    const start = el.selectionStart ?? 0;
    const end = el.selectionEnd ?? 0;
    if (end <= start) return;
    const nextText = `${content.slice(0, start)}${content.slice(end)}`;
    commitContentChange(nextText);
    setCursorPos(computeLineCol(nextText, start));
    window.requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start, start);
    });
  }, [commitContentChange, content]);

  const handleCut = useCallback(async () => {
    await handleCopy();
    handleDeleteSelection();
  }, [handleCopy, handleDeleteSelection]);

  const handlePaste = useCallback(async () => {
    const el = textareaRef.current;
    if (!el) return;
    try {
      const clipText = await navigator.clipboard.readText();
      if (!clipText) return;
      const start = el.selectionStart ?? content.length;
      const end = el.selectionEnd ?? content.length;
      const nextText = `${content.slice(0, start)}${clipText}${content.slice(end)}`;
      commitContentChange(nextText);
      const nextCaret = start + clipText.length;
      setCursorPos(computeLineCol(nextText, nextCaret));
      window.requestAnimationFrame(() => {
        el.focus();
        el.setSelectionRange(nextCaret, nextCaret);
      });
    } catch {
      // Clipboard read may be blocked by browser policy.
    }
  }, [commitContentChange, content]);

  const handleSelectAll = useCallback(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.focus();
    el.select();
  }, []);

  const handleInsertTimeDate = useCallback(() => {
    const el = textareaRef.current;
    const now = new Date();
    const stamp = `${now.toLocaleTimeString([], {
      hour: 'numeric',
      minute: '2-digit',
    })} ${now.toLocaleDateString()}`;

    if (!el) {
      commitContentChange(`${content}${stamp}`);
      return;
    }

    const start = el.selectionStart ?? content.length;
    const end = el.selectionEnd ?? content.length;
    const nextText = `${content.slice(0, start)}${stamp}${content.slice(end)}`;
    commitContentChange(nextText);
    const nextCaret = start + stamp.length;
    setCursorPos(computeLineCol(nextText, nextCaret));

    window.requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(nextCaret, nextCaret);
    });
  }, [commitContentChange, content]);

  // Find & Replace operations
  const openFindBar = useCallback((mode: 'find' | 'replace') => {
    setFindMode(mode);
    setFindMessage(null);
    window.requestAnimationFrame(() => {
      findInputRef.current?.focus();
      findInputRef.current?.select();
    });
  }, []);

  const handleFindNext = useCallback(() => {
    if (!findQuery) return;
    const el = textareaRef.current;
    const haystack = matchCase ? content : content.toLowerCase();
    const needle = matchCase ? findQuery : findQuery.toLowerCase();
    const startFrom = el ? el.selectionEnd ?? 0 : 0;

    let idx = haystack.indexOf(needle, startFrom);
    let wrapped = false;
    if (idx === -1 && startFrom > 0) {
      idx = haystack.indexOf(needle, 0);
      wrapped = idx !== -1;
    }

    if (idx === -1) {
      retroAudio.playError();
      setFindMessage(`Cannot find "${findQuery}"`);
      return;
    }

    setFindMessage(wrapped ? 'Wrapped to top.' : null);
    if (el) {
      el.focus();
      el.setSelectionRange(idx, idx + findQuery.length);
      setCursorPos(computeLineCol(content, idx));
    }
  }, [content, findQuery, matchCase]);

  const handleReplaceOne = useCallback(() => {
    if (!findQuery) return;
    const el = textareaRef.current;
    if (!el) return;

    const selStart = el.selectionStart ?? 0;
    const selEnd = el.selectionEnd ?? 0;
    const currentSel = content.slice(selStart, selEnd);
    const isMatch = matchCase
      ? currentSel === findQuery
      : currentSel.toLowerCase() === findQuery.toLowerCase();

    if (isMatch) {
      const nextText = `${content.slice(0, selStart)}${replaceQuery}${content.slice(selEnd)}`;
      commitContentChange(nextText);
      const nextEnd = selStart + replaceQuery.length;
      window.requestAnimationFrame(() => {
        el.focus();
        el.setSelectionRange(nextEnd, nextEnd);
      });
      setFindMessage('Replaced 1 occurrence.');
    } else {
      handleFindNext();
    }
  }, [commitContentChange, content, findQuery, handleFindNext, matchCase, replaceQuery]);

  const handleReplaceAll = useCallback(() => {
    if (!findQuery) return;
    const escaped = findQuery.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, matchCase ? 'g' : 'gi');
    const matches = content.match(regex);
    if (!matches || matches.length === 0) {
      retroAudio.playError();
      setFindMessage(`Cannot find "${findQuery}"`);
      return;
    }
    const nextText = content.replace(regex, replaceQuery);
    commitContentChange(nextText);
    retroAudio.playClick();
    setFindMessage(`Replaced ${matches.length} ${matches.length === 1 ? 'occurrence' : 'occurrences'}.`);
  }, [commitContentChange, content, findQuery, matchCase, replaceQuery]);

  const updateCursorFromElement = (el: HTMLTextAreaElement) => {
    setCursorPos(computeLineCol(el.value, el.selectionStart ?? 0));
  };

  const updateFontConfig = useCallback((updater: (prev: NotepadFontConfig) => NotepadFontConfig) => {
    setFontConfig((prev) => {
      const next = updater(prev);
      savePersistedFontConfig(next);
      return next;
    });
  }, []);

  const openFontDialog = useCallback(() => {
    retroAudio.playClick();
    setDraftFont(fontConfig);
    setFontDialogOpen(true);
  }, [fontConfig]);

  const handleToggleBold = useCallback(() => {
    retroAudio.playClick();
    updateFontConfig((prev) => {
      const isBold = prev.style === 'bold' || prev.style === 'bold-italic';
      const isItalic = prev.style === 'italic' || prev.style === 'bold-italic';
      const nextStyle: FontStyleId = !isBold
        ? isItalic
          ? 'bold-italic'
          : 'bold'
        : isItalic
          ? 'italic'
          : 'regular';
      return { ...prev, style: nextStyle };
    });
  }, [updateFontConfig]);

  const handleToggleItalic = useCallback(() => {
    retroAudio.playClick();
    updateFontConfig((prev) => {
      const isBold = prev.style === 'bold' || prev.style === 'bold-italic';
      const isItalic = prev.style === 'italic' || prev.style === 'bold-italic';
      const nextStyle: FontStyleId = !isItalic
        ? isBold
          ? 'bold-italic'
          : 'italic'
        : isBold
          ? 'bold'
          : 'regular';
      return { ...prev, style: nextStyle };
    });
  }, [updateFontConfig]);

  const handleZoomChange = useCallback((delta: number) => {
    setZoomPercent((prev) => Math.max(50, Math.min(200, prev + delta)));
  }, []);

  const handleGoToLineSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const targetLine = Number.parseInt(goToLineInput, 10);
    const lines = content.split('\n');
    if (Number.isNaN(targetLine) || targetLine < 1 || targetLine > lines.length) {
      retroAudio.playError();
      showNotice(`Line must be between 1 and ${lines.length}`);
      return;
    }
    let offset = 0;
    for (let i = 0; i < targetLine - 1; i += 1) {
      offset += lines[i].length + 1;
    }
    const el = textareaRef.current;
    if (el) {
      el.focus();
      el.setSelectionRange(offset, offset);
      setCursorPos({ ln: targetLine, col: 1 });
    }
    retroAudio.playClick();
    setGoToOpen(false);
    showNotice(`Jumped to line ${targetLine}`);
  };

  const handlePrint = useCallback(() => {
    retroAudio.playClick();
    const printWin = window.open('', '_blank', 'width=720,height=640');
    if (!printWin) {
      window.print();
      return;
    }
    const activeOpt = resolveFontOption(fontConfig.familyId);
    const styleCss = getFontStyleCss(fontConfig.style);
    const escapedText = content
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    printWin.document.write(`<!doctype html><html><head><title>${displayName}</title><style>body{margin:24px;font-family:${activeOpt.cssFamily};font-size:${fontConfig.sizePx}px;font-weight:${styleCss.fontWeight};font-style:${styleCss.fontStyle};white-space:pre-wrap;line-height:1.5;color:#111;}</style></head><body>${escapedText}</body></html>`);
    printWin.document.close();
    printWin.focus();
    printWin.print();
  }, [content, displayName, fontConfig]);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    const mod = event.ctrlKey || event.metaKey;
    const lower = event.key.toLowerCase();

    if (mod && lower === 's') {
      event.preventDefault();
      handleSave();
    } else if (mod && lower === 'n') {
      event.preventDefault();
      handleRequestNew();
    } else if (mod && lower === 'f') {
      event.preventDefault();
      openFindBar('find');
    } else if (mod && lower === 'h') {
      event.preventDefault();
      openFindBar('replace');
    } else if (mod && lower === 'g') {
      event.preventDefault();
      setGoToLineInput(String(cursorPos.ln));
      setGoToOpen(true);
    } else if (mod && lower === 'p') {
      event.preventDefault();
      handlePrint();
    } else if (mod && (event.key === '+' || event.key === '=')) {
      event.preventDefault();
      handleZoomChange(10);
    } else if (mod && event.key === '-') {
      event.preventDefault();
      handleZoomChange(-10);
    } else if (mod && event.key === '0') {
      event.preventDefault();
      setZoomPercent(100);
    } else if (event.key === 'F5') {
      event.preventDefault();
      handleInsertTimeDate();
    }
  };

  const menus: MenuConfig[] = useMemo(
    () => [
      {
        label: 'File',
        items: [
          { label: 'New', shortcut: 'Ctrl+N', onSelect: handleRequestNew },
          { label: 'Save', shortcut: 'Ctrl+S', onSelect: () => handleSave() },
          { label: 'Save As...', onSelect: () => openSaveAsDialog(null) },
          { type: 'separator' },
          { label: 'Download .txt', onSelect: handleDownloadTxt },
          { label: 'Print...', shortcut: 'Ctrl+P', onSelect: handlePrint },
          { type: 'separator' },
          { label: 'Exit', onSelect: handleRequestExit },
        ],
      },
      {
        label: 'Edit',
        items: [
          {
            label: 'Undo',
            shortcut: 'Ctrl+Z',
            disabled: undoStack.length === 0,
            onSelect: handleUndo,
          },
          { type: 'separator' },
          { label: 'Cut', shortcut: 'Ctrl+X', onSelect: () => void handleCut() },
          { label: 'Copy', shortcut: 'Ctrl+C', onSelect: () => void handleCopy() },
          { label: 'Paste', shortcut: 'Ctrl+V', onSelect: () => void handlePaste() },
          { label: 'Delete', shortcut: 'Del', onSelect: handleDeleteSelection },
          { type: 'separator' },
          { label: 'Find...', shortcut: 'Ctrl+F', onSelect: () => openFindBar('find') },
          { label: 'Replace...', shortcut: 'Ctrl+H', onSelect: () => openFindBar('replace') },
          {
            label: 'Go To...',
            shortcut: 'Ctrl+G',
            onSelect: () => {
              setGoToLineInput(String(cursorPos.ln));
              setGoToOpen(true);
            },
          },
          { type: 'separator' },
          { label: 'Select All', shortcut: 'Ctrl+A', onSelect: handleSelectAll },
          { label: 'Time/Date', shortcut: 'F5', onSelect: handleInsertTimeDate },
        ],
      },
      {
        label: 'Format',
        items: [
          {
            label: 'Word Wrap',
            checked: wordWrap,
            onSelect: () => setWordWrap((prev) => !prev),
          },
          {
            label: 'Font...',
            onSelect: openFontDialog,
          },
          { type: 'separator' },
          {
            label: 'Spell Check',
            checked: spellCheck,
            onSelect: () => setSpellCheck((prev) => !prev),
          },
        ],
      },
      {
        label: 'View',
        items: [
          {
            label: 'Format Bar',
            checked: showFormatBar,
            onSelect: () => setShowFormatBar((prev) => !prev),
          },
          {
            label: 'Status Bar',
            checked: showStatusBar,
            onSelect: () => setShowStatusBar((prev) => !prev),
          },
          { type: 'separator' },
          { label: 'Zoom In', shortcut: 'Ctrl++', onSelect: () => handleZoomChange(10) },
          { label: 'Zoom Out', shortcut: 'Ctrl+-', onSelect: () => handleZoomChange(-10) },
          { label: 'Restore Default Zoom', shortcut: 'Ctrl+0', onSelect: () => setZoomPercent(100) },
        ],
      },
      {
        label: 'Help',
        items: [
          {
            label: 'About Notepad',
            onSelect: () => {
              retroAudio.playClick();
              setAboutOpen((prev) => !prev);
            },
          },
        ],
      },
    ],
    [
      cursorPos.ln,
      handleCopy,
      handleCut,
      handleDeleteSelection,
      handleDownloadTxt,
      handleInsertTimeDate,
      handlePaste,
      handlePrint,
      handleRequestExit,
      handleRequestNew,
      handleSave,
      handleSelectAll,
      handleUndo,
      handleZoomChange,
      openFindBar,
      openFontDialog,
      openSaveAsDialog,
      showFormatBar,
      showStatusBar,
      spellCheck,
      undoStack.length,
      wordWrap,
    ],
  );

  const activeFontOption = useMemo(
    () => resolveFontOption(fontConfig.familyId),
    [fontConfig.familyId],
  );
  const activeFontStyleCss = useMemo(
    () => getFontStyleCss(fontConfig.style),
    [fontConfig.style],
  );
  const isBoldActive = fontConfig.style === 'bold' || fontConfig.style === 'bold-italic';
  const isItalicActive = fontConfig.style === 'italic' || fontConfig.style === 'bold-italic';
  const computedFontSizePx = Math.max(8, Math.round((fontConfig.sizePx * zoomPercent) / 100));
  const wordCount = useMemo(() => countWords(content), [content]);

  return (
    <div className="relative flex h-full w-full flex-col bg-[var(--xp-surface)] text-[var(--xp-ink)]">
      <AppMenuBar menus={menus} />

      {/* Classic XP Quick Format & Utility Toolbar */}
      {showFormatBar && (
        <div
          role="toolbar"
          aria-label="Notepad formatting controls"
          className="flex flex-wrap items-center gap-1.5 border-b border-[var(--xp-bevel-shadow)] bg-[var(--xp-surface)] px-2 py-1 text-[11px]"
        >
          <select
            aria-label="Font family"
            value={fontConfig.familyId}
            onChange={(e) => {
              retroAudio.playClick();
              updateFontConfig((prev) => ({ ...prev, familyId: e.target.value }));
            }}
            className="xp-select h-[22px] max-w-[138px] py-0 text-[11px]"
          >
            {NOTEPAD_FONTS.map((f) => (
              <option key={f.id} value={f.id}>
                {f.label}
              </option>
            ))}
          </select>

          <select
            aria-label="Font size"
            value={fontConfig.sizePx}
            onChange={(e) => {
              retroAudio.playClick();
              updateFontConfig((prev) => ({ ...prev, sizePx: Number(e.target.value) }));
            }}
            className="xp-select h-[22px] w-[54px] py-0 text-[11px]"
          >
            {NOTEPAD_FONT_SIZES.map((sz) => (
              <option key={sz} value={sz}>
                {sz}
              </option>
            ))}
          </select>

          <button
            type="button"
            aria-pressed={isBoldActive}
            title="Bold"
            onClick={handleToggleBold}
            className={`xp-button min-h-[22px] min-w-[24px] px-1.5 py-0 text-[11px] font-bold ${
              isBoldActive ? 'xp-button--primary' : ''
            }`}
          >
            B
          </button>

          <button
            type="button"
            aria-pressed={isItalicActive}
            title="Italic"
            onClick={handleToggleItalic}
            className={`xp-button min-h-[22px] min-w-[24px] px-1.5 py-0 text-[11px] italic ${
              isItalicActive ? 'xp-button--primary' : ''
            }`}
          >
            I
          </button>

          <button
            type="button"
            onClick={openFontDialog}
            className="xp-button min-h-[22px] px-2 py-0 text-[11px]"
          >
            Font...
          </button>

          <span aria-hidden="true" className="mx-0.5 h-4 w-px bg-[var(--xp-bevel-shadow)]" />

          <button
            type="button"
            aria-pressed={wordWrap}
            onClick={() => {
              retroAudio.playClick();
              setWordWrap((prev) => !prev);
            }}
            className={`xp-button min-h-[22px] px-2 py-0 text-[11px] ${
              wordWrap ? 'xp-button--primary' : ''
            }`}
          >
            Wrap
          </button>

          <div className="flex items-center gap-0.5">
            <button
              type="button"
              aria-label="Zoom out"
              title="Zoom Out (Ctrl+-)"
              onClick={() => handleZoomChange(-10)}
              className="xp-button min-h-[22px] min-w-[22px] px-1 py-0 text-[11px]"
            >
              -
            </button>
            <button
              type="button"
              title="Reset zoom to 100%"
              onClick={() => setZoomPercent(100)}
              className="xp-button min-h-[22px] px-1.5 py-0 text-[10px] tabular-nums"
            >
              {zoomPercent}%
            </button>
            <button
              type="button"
              aria-label="Zoom in"
              title="Zoom In (Ctrl++)"
              onClick={() => handleZoomChange(10)}
              className="xp-button min-h-[22px] min-w-[22px] px-1 py-0 text-[11px]"
            >
              +
            </button>
          </div>

          <button
            type="button"
            onClick={() => openFindBar('find')}
            className="xp-button min-h-[22px] px-2 py-0 text-[11px]"
          >
            Find
          </button>

          <button
            type="button"
            onClick={() => handleSave()}
            className="xp-button min-h-[22px] px-2 py-0 text-[11px]"
          >
            Save
          </button>
        </div>
      )}

      {/* Inline Go To Line Bar */}
      {goToOpen && (
        <form
          onSubmit={handleGoToLineSubmit}
          aria-label="Go to line"
          className="flex flex-wrap items-center gap-2 border-b border-[var(--xp-bevel-shadow)] bg-[#F5F4EA] px-2.5 py-1.5 text-[12px]"
        >
          <label htmlFor={`np-goto-${win.id}`} className="font-bold">
            Line number:
          </label>
          <input
            id={`np-goto-${win.id}`}
            type="number"
            min={1}
            max={Math.max(1, content.split('\n').length)}
            value={goToLineInput}
            onChange={(e) => setGoToLineInput(e.target.value)}
            className="xp-input w-[96px]"
            autoFocus
          />
          <button type="submit" className="xp-button xp-button--primary">
            Go To
          </button>
          <button type="button" onClick={() => setGoToOpen(false)} className="xp-button">
            Cancel
          </button>
        </form>
      )}

      {/* Inline Find / Replace Dialog Strip */}
      {findMode && (
        <div
          role="dialog"
          aria-label={findMode === 'replace' ? 'Replace text' : 'Find text'}
          className="space-y-1.5 border-b border-[var(--xp-bevel-shadow)] bg-[#F5F4EA] px-2.5 py-2 text-[12px]"
        >
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor={`np-find-${win.id}`} className="w-[78px] font-bold">
              Find what:
            </label>
            <input
              ref={findInputRef}
              id={`np-find-${win.id}`}
              type="text"
              value={findQuery}
              onChange={(e) => {
                setFindQuery(e.target.value);
                setFindMessage(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleFindNext();
                } else if (e.key === 'Escape') {
                  e.preventDefault();
                  setFindMode(null);
                }
              }}
              className="xp-input min-w-[140px] flex-1"
            />
            <button
              type="button"
              disabled={!findQuery}
              onClick={handleFindNext}
              className="xp-button xp-button--primary"
            >
              Find Next
            </button>
            <button
              type="button"
              onClick={() => setFindMode(null)}
              className="xp-button"
            >
              Cancel
            </button>
          </div>

          {findMode === 'replace' && (
            <div className="flex flex-wrap items-center gap-2">
              <label htmlFor={`np-replace-${win.id}`} className="w-[78px] font-bold">
                Replace with:
              </label>
              <input
                id={`np-replace-${win.id}`}
                type="text"
                value={replaceQuery}
                onChange={(e) => setReplaceQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleReplaceOne();
                  } else if (e.key === 'Escape') {
                    e.preventDefault();
                    setFindMode(null);
                  }
                }}
                className="xp-input min-w-[140px] flex-1"
              />
              <button
                type="button"
                disabled={!findQuery}
                onClick={handleReplaceOne}
                className="xp-button"
              >
                Replace
              </button>
              <button
                type="button"
                disabled={!findQuery}
                onClick={handleReplaceAll}
                className="xp-button"
              >
                Replace All
              </button>
            </div>
          )}

          <div className="flex items-center justify-between gap-2 text-[11px]">
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={matchCase}
                onChange={(e) => setMatchCase(e.target.checked)}
              />
              <span>Match case</span>
            </label>
            {findMessage && (
              <span className="font-bold text-[var(--xp-primary-dark)]">{findMessage}</span>
            )}
          </div>
        </div>
      )}

      {/* Inline Save As Dialog Strip */}
      {saveAsOpen && (
        <form
          onSubmit={handleConfirmSaveAs}
          className="flex flex-wrap items-center gap-2 border-b border-[var(--xp-bevel-shadow)] bg-[#F5F4EA] px-2.5 py-2 text-[12px]"
          aria-label="Save file to virtual file system"
        >
          <span className="font-bold text-[var(--xp-primary-dark)]">Save in:</span>
          <select
            aria-label="Destination folder"
            value={saveAsFolder}
            onChange={(e) => setSaveAsFolder(e.target.value)}
            className="xp-select"
          >
            {SAVE_FOLDERS.map((folder) => (
              <option key={folder.path} value={folder.path}>
                {folder.label}
              </option>
            ))}
          </select>

          <label htmlFor={`notepad-save-${win.id}`} className="font-bold">
            File name:
          </label>
          <input
            id={`notepad-save-${win.id}`}
            type="text"
            value={saveAsName}
            onChange={(e) => setSaveAsName(e.target.value)}
            className="xp-input min-w-[140px] flex-1"
            autoFocus
          />

          <button type="submit" className="xp-button xp-button--primary">
            Save
          </button>
          <button
            type="button"
            onClick={() => {
              setSaveAsOpen(false);
              setAfterSaveAction(null);
            }}
            className="xp-button"
          >
            Cancel
          </button>
        </form>
      )}

      {/* Inline About Notepad Panel */}
      {aboutOpen && (
        <div className="flex items-center justify-between gap-3 border-b border-[var(--xp-bevel-shadow)] bg-[#F7F6F0] px-3 py-2 text-[12px]">
          <div className="flex items-center gap-2.5">
            <XpIcon name="notepad" size={24} />
            <div>
              <span className="font-bold">Notepad for Windows XP Portfolio OS</span>
              <span className="ml-2 text-[var(--xp-ink-muted)]">
                Connected to live Virtual File System (C:\).
              </span>
            </div>
          </div>
          <button type="button" onClick={() => setAboutOpen(false)} className="xp-button">
            OK
          </button>
        </div>
      )}

      {/* Main Editor Textarea */}
      <div className="relative flex-1 overflow-hidden p-[2px]">
        <textarea
          ref={textareaRef}
          value={content}
          onChange={(e) => {
            commitContentChange(e.target.value);
            updateCursorFromElement(e.target);
          }}
          onClick={(e) => updateCursorFromElement(e.currentTarget)}
          onKeyUp={(e) => updateCursorFromElement(e.currentTarget)}
          onSelect={(e) => updateCursorFromElement(e.currentTarget)}
          onKeyDown={handleKeyDown}
          spellCheck={spellCheck}
          aria-label="Notepad text editor"
          className={`xp-bevel-inset xp-scrollbar h-full w-full resize-none bg-[#FFFFFF] p-2.5 text-[#111318] outline-none ${
            wordWrap ? 'whitespace-pre-wrap break-words' : 'whitespace-pre overflow-x-auto'
          }`}
          style={{
            fontFamily: activeFontOption.cssFamily,
            fontSize: `${computedFontSizePx}px`,
            fontWeight: activeFontStyleCss.fontWeight,
            fontStyle: activeFontStyleCss.fontStyle,
            lineHeight: 1.5,
          }}
        />
      </div>

      {/* Classic XP Status Bar */}
      {showStatusBar && (
        <div className="xp-statusbar justify-between">
          <div className="xp-statusbar-pane flex-1 truncate">
            {statusNotice
              ? statusNotice
              : currentPath
                ? currentPath.replace(/\//g, '\\')
                : 'Untitled (not saved to C:\\)'}
          </div>
          <div className="xp-statusbar-pane tabular-nums">
            Ln {cursorPos.ln}, Col {cursorPos.col}
          </div>
          <div className="xp-statusbar-pane hidden tabular-nums sm:block">
            {wordCount} words | {content.length} chars
          </div>
          <div className="xp-statusbar-pane hidden tabular-nums md:block">
            {activeFontOption.label} {fontConfig.sizePx}px | {zoomPercent}%
          </div>
          <div className="xp-statusbar-pane hidden sm:block">UTF-8</div>
        </div>
      )}

      {/* Classic Windows XP Font Picker Dialog */}
      {fontDialogOpen && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/25 p-3">
          <div role="dialog" aria-label="Font" className="xp-window w-full max-w-[420px]">
            <div className="xp-titlebar xp-titlebar--active">
              <span className="xp-titlebar-title">Font</span>
            </div>
            <div className="space-y-3 bg-[var(--xp-surface)] p-3.5 text-[12px]">
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-[1.45fr_1fr_0.7fr]">
                {/* Font Family List */}
                <div className="space-y-1">
                  <div className="font-bold">Font:</div>
                  <div className="xp-bevel-inset xp-scrollbar h-[132px] overflow-y-auto bg-white p-0.5">
                    {NOTEPAD_FONTS.map((f) => {
                      const selected = draftFont.familyId === f.id;
                      return (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => setDraftFont((prev) => ({ ...prev, familyId: f.id }))}
                          className={`block w-full cursor-pointer truncate px-1.5 py-0.5 text-left text-[12px] ${
                            selected
                              ? 'bg-[var(--xp-selection-bg)] text-white'
                              : 'bg-transparent text-[#191B24] hover:bg-[#EEF4FC]'
                          }`}
                          style={{ fontFamily: f.cssFamily }}
                        >
                          {f.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Font Style List */}
                <div className="space-y-1">
                  <div className="font-bold">Font style:</div>
                  <div className="xp-bevel-inset xp-scrollbar h-[132px] overflow-y-auto bg-white p-0.5">
                    {NOTEPAD_FONT_STYLES.map((st) => {
                      const selected = draftFont.style === st.id;
                      const css = getFontStyleCss(st.id);
                      return (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => setDraftFont((prev) => ({ ...prev, style: st.id }))}
                          className={`block w-full cursor-pointer px-1.5 py-0.5 text-left text-[12px] ${
                            selected
                              ? 'bg-[var(--xp-selection-bg)] text-white'
                              : 'bg-transparent text-[#191B24] hover:bg-[#EEF4FC]'
                          }`}
                          style={css}
                        >
                          {st.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Size List */}
                <div className="space-y-1">
                  <div className="font-bold">Size:</div>
                  <div className="xp-bevel-inset xp-scrollbar h-[132px] overflow-y-auto bg-white p-0.5">
                    {NOTEPAD_FONT_SIZES.map((sz) => {
                      const selected = draftFont.sizePx === sz;
                      return (
                        <button
                          key={sz}
                          type="button"
                          onClick={() => setDraftFont((prev) => ({ ...prev, sizePx: sz }))}
                          className={`block w-full cursor-pointer px-1.5 py-0.5 text-left text-[12px] tabular-nums ${
                            selected
                              ? 'bg-[var(--xp-selection-bg)] text-white'
                              : 'bg-transparent text-[#191B24] hover:bg-[#EEF4FC]'
                          }`}
                        >
                          {sz}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Sample Preview Box */}
              <fieldset className="border border-[#B5B0A1] px-3 py-2">
                <legend className="px-1 text-[11px] font-bold text-[#003399]">Sample</legend>
                <div
                  className="flex h-[52px] items-center justify-center overflow-hidden bg-white px-2 text-[#111318]"
                  style={{
                    fontFamily: resolveFontOption(draftFont.familyId).cssFamily,
                    fontSize: `${Math.min(draftFont.sizePx, 26)}px`,
                    ...getFontStyleCss(draftFont.style),
                  }}
                >
                  AaBbYyZz 0123
                </div>
              </fieldset>

              <div className="flex items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setDraftFont(DEFAULT_FONT_CONFIG)}
                  className="xp-button"
                >
                  Reset Default
                </button>
                <div className="flex gap-2">
                  <button
                    type="button"
                    className="xp-button xp-button--primary min-w-[72px]"
                    onClick={() => {
                      retroAudio.playClick();
                      setFontConfig(draftFont);
                      savePersistedFontConfig(draftFont);
                      setFontDialogOpen(false);
                      showNotice(`Font: ${resolveFontOption(draftFont.familyId).label} ${draftFont.sizePx}px`);
                    }}
                  >
                    OK
                  </button>
                  <button
                    type="button"
                    className="xp-button min-w-[72px]"
                    onClick={() => setFontDialogOpen(false)}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Unsaved Changes Confirmation Modal */}
      {unsavedPromptAction && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/25 p-4">
          <div role="alertdialog" aria-label="Unsaved changes" className="xp-window w-[336px]">
            <div className="xp-titlebar">
              <span className="xp-titlebar-title">Notepad</span>
            </div>
            <div className="space-y-4 bg-[var(--xp-surface)] p-4 text-[12px]">
              <div className="flex items-start gap-3">
                <XpIcon name="warning" size={30} className="shrink-0" />
                <p className="m-0 leading-[17px]">
                  The text in the <strong>{displayName}</strong> file has changed.
                  <br />
                  <br />
                  Do you want to save the changes?
                </p>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  className="xp-button xp-button--primary min-w-[72px]"
                  onClick={() => {
                    const action = unsavedPromptAction;
                    setUnsavedPromptAction(null);
                    handleSave(action);
                  }}
                >
                  Yes
                </button>
                <button
                  type="button"
                  className="xp-button min-w-[72px]"
                  onClick={() => {
                    const action = unsavedPromptAction;
                    setUnsavedPromptAction(null);
                    executePendingAction(action);
                  }}
                >
                  No
                </button>
                <button
                  type="button"
                  className="xp-button min-w-[72px]"
                  onClick={() => setUnsavedPromptAction(null)}
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default NotepadApp;
