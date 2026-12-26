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
        ],
      },
      {
        label: 'View',
        items: [
          {
            label: 'Status Bar',
            checked: showStatusBar,
            onSelect: () => setShowStatusBar((prev) => !prev),
          },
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
      handleCopy,
      handleCut,
      handleDeleteSelection,
      handleDownloadTxt,
      handleInsertTimeDate,
      handlePaste,
      handleRequestExit,
      handleRequestNew,
      handleSave,
      handleSelectAll,
      handleUndo,
      openFindBar,
      openSaveAsDialog,
      showStatusBar,
      undoStack.length,
      wordWrap,
    ],
  );

  return (
    <div className="relative flex h-full w-full flex-col bg-[var(--xp-surface)] text-[var(--xp-ink)]">
      <AppMenuBar menus={menus} />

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
          spellCheck={false}
          aria-label="Notepad text editor"
          className={`xp-bevel-inset xp-scrollbar h-full w-full resize-none bg-[#FFFFFF] p-2 text-[13px] leading-[19px] text-[#111318] outline-none ${
            wordWrap ? 'whitespace-pre-wrap break-words' : 'whitespace-pre overflow-x-auto'
          }`}
          style={{ fontFamily: 'var(--font-mono)' }}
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
          <div className="xp-statusbar-pane tabular-nums hidden sm:block">
            {content.length} chars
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
