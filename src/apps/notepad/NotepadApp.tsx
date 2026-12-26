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

const DEFAULT_CV_PATH = 'C:/Desktop/README_CV.txt';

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

    const defaultCv = getNode(DEFAULT_CV_PATH);
    if (defaultCv && defaultCv.type === 'file') {
      return {
        filePath: defaultCv.path,
        content: defaultCv.content ?? '',
      };
    }

    return {
      filePath: null,
      content: '',
    };
  }, [getNode, win.params?.filePath, win.params?.initialContent]);

  const [currentPath, setCurrentPath] = useState<string | null>(initialLoad.filePath);
  const [content, setContent] = useState<string>(initialLoad.content);
  const [savedContent, setSavedContent] = useState<string>(initialLoad.content);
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

  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const isDirty = content !== savedContent;
  const displayName = extractFileName(currentPath);

  // Sync window title with file name and unsaved indicator
  useEffect(() => {
    const prefix = isDirty ? '*' : '';
    updateWindowTitle(win.id, `${prefix}${displayName} - Notepad`);
  }, [displayName, isDirty, updateWindowTitle, win.id]);

  // Reload if window params filePath changes while window is reused
  useEffect(() => {
    if (typeof win.params?.filePath === 'string' && win.params.filePath !== currentPath) {
      const node = getNode(win.params.filePath);
      if (node && node.type === 'file') {
        const nextText = node.content ?? '';
        setCurrentPath(node.path);
        setContent(nextText);
        setSavedContent(nextText);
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

  const handleNewDocument = useCallback(() => {
    retroAudio.playClick();
    setCurrentPath(null);
    setContent('');
    setSavedContent('');
    setCursorPos({ ln: 1, col: 1 });
    setSaveAsOpen(false);
    showNotice('New document created');
    textareaRef.current?.focus();
  }, [showNotice]);

  const openSaveAsDialog = useCallback(() => {
    retroAudio.playClick();
    const baseName = currentPath ? extractFileName(currentPath) : 'Notes.txt';
    setSaveAsName(baseName.endsWith('.txt') ? baseName : `${baseName}.txt`);
    setSaveAsOpen(true);
  }, [currentPath]);

  const handleSave = useCallback(() => {
    if (!currentPath) {
      openSaveAsDialog();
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
  }, [content, createFile, currentPath, getNode, openSaveAsDialog, showNotice, updateFileContent]);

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
      setContent((prev) => `${prev}${stamp}`);
      return;
    }

    const start = el.selectionStart ?? content.length;
    const end = el.selectionEnd ?? content.length;
    const nextText = `${content.slice(0, start)}${stamp}${content.slice(end)}`;
    setContent(nextText);
    const nextCaret = start + stamp.length;
    setCursorPos(computeLineCol(nextText, nextCaret));

    window.requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(nextCaret, nextCaret);
    });
  }, [content]);

  const updateCursorFromElement = (el: HTMLTextAreaElement) => {
    setCursorPos(computeLineCol(el.value, el.selectionStart ?? 0));
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
      event.preventDefault();
      handleSave();
    } else if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'n') {
      event.preventDefault();
      handleNewDocument();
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
          { label: 'New', shortcut: 'Ctrl+N', onSelect: handleNewDocument },
          { label: 'Save', shortcut: 'Ctrl+S', onSelect: handleSave },
          { label: 'Save As...', onSelect: openSaveAsDialog },
          { type: 'separator' },
          { label: 'Download .txt', onSelect: handleDownloadTxt },
          { type: 'separator' },
          {
            label: 'Exit',
            onSelect: () => {
              retroAudio.playClick();
              closeWindow(win.id);
            },
          },
        ],
      },
      {
        label: 'Edit',
        items: [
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
      closeWindow,
      handleDownloadTxt,
      handleInsertTimeDate,
      handleNewDocument,
      handleSave,
      handleSelectAll,
      openSaveAsDialog,
      showStatusBar,
      win.id,
      wordWrap,
    ],
  );

  return (
    <div className="flex h-full w-full flex-col bg-[var(--xp-surface)] text-[var(--xp-ink)]">
      <AppMenuBar menus={menus} />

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
            onClick={() => setSaveAsOpen(false)}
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
          <button
            type="button"
            onClick={() => setAboutOpen(false)}
            className="xp-button"
          >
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
            setContent(e.target.value);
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
    </div>
  );
}

export default NotepadApp;
