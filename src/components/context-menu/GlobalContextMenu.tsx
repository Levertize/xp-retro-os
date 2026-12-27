import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { retroAudio } from '@/core/audio/retroAudio';
import { getOpenWithAppsForFile } from '@/core/vfs/fileAssociations';
import { useContextMenuStore } from '@/stores/useContextMenuStore';
import { useDesktopStore } from '@/stores/useDesktopStore';
import { useSystemStore } from '@/stores/useSystemStore';
import { useVfsStore, VFS_DESKTOP_PATH, VFS_RECYCLE_PATH } from '@/stores/useVfsStore';
import { useWindowStore } from '@/stores/useWindowStore';
import type { AppId, ContextMenuEntry } from '@/types/os';

export function buildWindowSystemMenu(windowId: string): ContextMenuEntry[] {
  const winStore = useWindowStore.getState();
  const win = winStore.windows.find((item) => item.id === windowId);
  if (!win) return [];

  const canRestore = win.isMinimized || win.isMaximized;
  const canMinimize = !win.isMinimized;
  const canMaximize = win.resizable && !win.isMaximized;

  return [
    {
      id: `win-restore-${windowId}`,
      label: 'Restore',
      disabled: !canRestore,
      onSelect: () => {
        retroAudio.playClick();
        const latest = useWindowStore.getState().windows.find((w) => w.id === windowId);
        if (!latest) return;
        if (latest.isMinimized) {
          useWindowStore.getState().restoreWindow(windowId);
        } else if (latest.isMaximized) {
          useWindowStore.getState().toggleMaximize(windowId);
        }
      },
    },
    {
      id: `win-minimize-${windowId}`,
      label: 'Minimize',
      disabled: !canMinimize,
      onSelect: () => {
        retroAudio.playMinimize();
        useWindowStore.getState().minimizeWindow(windowId);
      },
    },
    {
      id: `win-maximize-${windowId}`,
      label: 'Maximize',
      disabled: !canMaximize,
      onSelect: () => {
        retroAudio.playClick();
        useWindowStore.getState().toggleMaximize(windowId);
      },
    },
    { type: 'separator', id: `win-sep-${windowId}` },
    {
      id: `win-close-${windowId}`,
      label: 'Close',
      shortcut: 'Alt+F4',
      onSelect: () => {
        retroAudio.playClick();
        useWindowStore.getState().requestCloseWindow(windowId);
      },
    },
  ];
}

function setNativeInputValue(
  el: HTMLInputElement | HTMLTextAreaElement,
  nextValue: string,
): void {
  const proto =
    el instanceof HTMLTextAreaElement
      ? window.HTMLTextAreaElement.prototype
      : window.HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
  if (setter) {
    setter.call(el, nextValue);
  } else {
    el.value = nextValue;
  }
  el.dispatchEvent(new Event('input', { bubbles: true }));
}

function isEditableTextControl(
  target: EventTarget | null,
): target is HTMLInputElement | HTMLTextAreaElement {
  if (!target || !(target instanceof HTMLElement)) return false;
  if (target instanceof HTMLTextAreaElement) return true;
  if (target instanceof HTMLInputElement) {
    const type = (target.type || 'text').toLowerCase();
    return ['text', 'search', 'url', 'email', 'password', 'number', 'tel'].includes(type);
  }
  return false;
}

function buildTextInputMenu(el: HTMLInputElement | HTMLTextAreaElement): ContextMenuEntry[] {
  const start = el.selectionStart ?? 0;
  const end = el.selectionEnd ?? 0;
  const hasSelection = end > start;
  const isReadOnly = el.readOnly || el.disabled;
  const selectedText = hasSelection ? el.value.slice(start, end) : '';

  return [
    {
      id: 'txt-undo',
      label: 'Undo',
      shortcut: 'Ctrl+Z',
      disabled: isReadOnly,
      onSelect: () => {
        el.focus();
        try {
          document.execCommand('undo');
        } catch {
          // Ignore unsupported execCommand in strict environments.
        }
      },
    },
    { type: 'separator', id: 'txt-sep-1' },
    {
      id: 'txt-cut',
      label: 'Cut',
      shortcut: 'Ctrl+X',
      disabled: isReadOnly || !hasSelection,
      onSelect: () => {
        if (!hasSelection || isReadOnly) return;
        if (navigator.clipboard?.writeText) {
          void navigator.clipboard.writeText(selectedText).catch(() => {});
        }
        const nextVal = el.value.slice(0, start) + el.value.slice(end);
        setNativeInputValue(el, nextVal);
        el.focus();
        el.setSelectionRange(start, start);
      },
    },
    {
      id: 'txt-copy',
      label: 'Copy',
      shortcut: 'Ctrl+C',
      disabled: !hasSelection,
      onSelect: () => {
        if (!hasSelection) return;
        if (navigator.clipboard?.writeText) {
          void navigator.clipboard.writeText(selectedText).catch(() => {});
        }
        el.focus();
      },
    },
    {
      id: 'txt-paste',
      label: 'Paste',
      shortcut: 'Ctrl+V',
      disabled: isReadOnly,
      onSelect: () => {
        if (isReadOnly) return;
        if (navigator.clipboard?.readText) {
          void navigator.clipboard
            .readText()
            .then((clip) => {
              const curStart = el.selectionStart ?? start;
              const curEnd = el.selectionEnd ?? end;
              const nextVal = el.value.slice(0, curStart) + clip + el.value.slice(curEnd);
              setNativeInputValue(el, nextVal);
              el.focus();
              const caret = curStart + clip.length;
              el.setSelectionRange(caret, caret);
            })
            .catch(() => {
              el.focus();
            });
        } else {
          el.focus();
        }
      },
    },
    {
      id: 'txt-delete',
      label: 'Delete',
      disabled: isReadOnly || !hasSelection,
      onSelect: () => {
        if (!hasSelection || isReadOnly) return;
        const nextVal = el.value.slice(0, start) + el.value.slice(end);
        setNativeInputValue(el, nextVal);
        el.focus();
        el.setSelectionRange(start, start);
      },
    },
    { type: 'separator', id: 'txt-sep-2' },
    {
      id: 'txt-select-all',
      label: 'Select All',
      shortcut: 'Ctrl+A',
      disabled: el.value.length === 0,
      onSelect: () => {
        el.focus();
        el.select();
      },
    },
  ];
}

function buildDesktopIconMenu(el: HTMLElement): ContextMenuEntry[] {
  const iconId = el.getAttribute('data-icon-id') ?? '';
  const vfsPath = el.getAttribute('data-vfs-path') ?? '';
  const label = el.getAttribute('data-icon-label') ?? 'Item';
  const isRecycleBin = iconId === 'icon-recycle-bin';

  const desktopStore = useDesktopStore.getState();
  if (iconId && !desktopStore.selectedIconIds.includes(iconId)) {
    desktopStore.selectIcon(iconId, false);
  }

  const entries: ContextMenuEntry[] = [
    {
      id: 'icon-open',
      label: 'Open',
      onSelect: () => {
        window.dispatchEvent(new CustomEvent('xp:desktop-open', { detail: { iconId } }));
      },
    },
  ];

  if (vfsPath) {
    const node = useVfsStore.getState().getNode(vfsPath);
    const canModify = Boolean(node && !node.readOnly);

    if (node && node.type === 'file') {
      const sys = useSystemStore.getState();
      const openWithOptions = getOpenWithAppsForFile(node, {
        defaultImageApp: sys.defaultImageApp,
        defaultTextApp: sys.defaultTextApp,
      });
      if (openWithOptions.length > 0) {
        entries.push({ type: 'separator', id: 'icon-sep-open-with' });
        openWithOptions.forEach((opt, idx) => {
          entries.push({
            id: `icon-open-with-${opt.appId}-${idx}`,
            label: `Open With: ${opt.label}`,
            onSelect: () => {
              retroAudio.playClick();
              useWindowStore.getState().openApp(opt.appId, opt.params);
            },
          });
        });
      }
    }

    entries.push(
      { type: 'separator', id: 'icon-sep-clip' },
      {
        id: 'icon-cut',
        label: 'Cut',
        shortcut: 'Ctrl+X',
        disabled: !canModify,
        onSelect: () => {
          retroAudio.playClick();
          useVfsStore.getState().setClipboard('cut', [vfsPath]);
        },
      },
      {
        id: 'icon-copy',
        label: 'Copy',
        shortcut: 'Ctrl+C',
        onSelect: () => {
          retroAudio.playClick();
          useVfsStore.getState().setClipboard('copy', [vfsPath]);
        },
      },
      { type: 'separator', id: 'icon-sep-edit' },
      {
        id: 'icon-rename',
        label: 'Rename',
        shortcut: 'F2',
        disabled: !canModify,
        onSelect: () => {
          retroAudio.playClick();
          window.dispatchEvent(new CustomEvent('xp:desktop-rename', { detail: { iconId } }));
        },
      },
      {
        id: 'icon-delete',
        label: 'Delete',
        shortcut: 'Del',
        disabled: !canModify,
        danger: true,
        onSelect: () => {
          retroAudio.playClick();
          useVfsStore.getState().deleteNode(vfsPath);
          useDesktopStore.getState().clearSelection();
        },
      },
    );
  }

  if (isRecycleBin) {
    const binItems = useVfsStore.getState().listChildren(VFS_RECYCLE_PATH);
    entries.push(
      { type: 'separator', id: 'icon-sep-bin' },
      {
        id: 'icon-empty-bin',
        label: 'Empty Recycle Bin',
        disabled: binItems.length === 0,
        onSelect: () => {
          retroAudio.playClick();
          useVfsStore.getState().emptyRecycleBin();
        },
      },
    );
  }

  entries.push(
    { type: 'separator', id: 'icon-sep-props' },
    {
      id: 'icon-properties',
      label: 'Properties',
      onSelect: () => {
        retroAudio.playClick();
        if (vfsPath) {
          useWindowStore.getState().openApp('file-properties', { targetPath: vfsPath });
        } else if (iconId === 'icon-my-computer' || iconId === 'icon-about-me') {
          useWindowStore.getState().openApp('about-me');
        } else if (isRecycleBin) {
          useWindowStore.getState().openApp('file-properties', { targetPath: VFS_RECYCLE_PATH });
        } else {
          useWindowStore.getState().openApp('file-properties', {
            targetPath: iconId,
            titleOverride: `${label} Properties`,
          });
        }
      },
    },
  );

  return entries;
}

function buildDesktopBackgroundMenu(): ContextMenuEntry[] {
  const { alignToGrid, resetIconPositions, toggleAlignToGrid } = useDesktopStore.getState();
  const clipboard = useVfsStore.getState().clipboard;

  return [
    {
      id: 'desk-auto-arrange',
      label: 'Auto Arrange Icons',
      onSelect: () => {
        retroAudio.playClick();
        resetIconPositions();
      },
    },
    {
      id: 'desk-align-grid',
      label: 'Align to Grid',
      checked: alignToGrid,
      onSelect: () => {
        retroAudio.playClick();
        toggleAlignToGrid();
      },
    },
    {
      id: 'desk-refresh',
      label: 'Refresh',
      onSelect: () => {
        window.dispatchEvent(new CustomEvent('xp:desktop-refresh'));
      },
    },
    { type: 'separator', id: 'desk-sep-1' },
    {
      id: 'desk-paste',
      label: 'Paste',
      shortcut: 'Ctrl+V',
      disabled: !clipboard || clipboard.paths.length === 0,
      onSelect: () => {
        retroAudio.playClick();
        const created = useVfsStore.getState().pasteClipboard(VFS_DESKTOP_PATH);
        if (created.length > 0) {
          useDesktopStore.getState().setSelection(created.map((n) => n.id));
        }
      },
    },
    {
      id: 'desk-new-txt',
      label: 'New Text Document',
      onSelect: () => {
        window.dispatchEvent(new CustomEvent('xp:desktop-new-file'));
      },
    },
    {
      id: 'desk-new-folder',
      label: 'New Folder',
      onSelect: () => {
        window.dispatchEvent(new CustomEvent('xp:desktop-new-folder'));
      },
    },
    { type: 'separator', id: 'desk-sep-2' },
    {
      id: 'desk-settings',
      label: 'Settings...',
      onSelect: () => {
        retroAudio.playClick();
        useWindowStore.getState().openApp('settings');
      },
    },
    {
      id: 'desk-display-props',
      label: 'Display Properties',
      onSelect: () => {
        retroAudio.playClick();
        useWindowStore.getState().openApp('display-properties');
      },
    },
    {
      id: 'desk-open-cmd',
      label: 'Open Command Prompt',
      onSelect: () => {
        retroAudio.playClick();
        useWindowStore.getState().openApp('cmd');
      },
    },
  ];
}

function buildTaskbarMenu(): ContextMenuEntry[] {
  const sys = useSystemStore.getState();
  const winStore = useWindowStore.getState();
  const hasVisibleWindows = winStore.windows.some((w) => !w.isMinimized);

  return [
    {
      id: 'tb-quick-launch',
      label: 'Show Quick Launch',
      checked: sys.showQuickLaunch,
      onSelect: () => {
        retroAudio.playClick();
        useSystemStore.getState().setShowQuickLaunch(!sys.showQuickLaunch);
      },
    },
    { type: 'separator', id: 'tb-sep-1' },
    {
      id: 'tb-cascade',
      label: 'Cascade Windows',
      disabled: !hasVisibleWindows,
      onSelect: () => {
        retroAudio.playClick();
        useWindowStore.getState().cascadeWindows();
      },
    },
    {
      id: 'tb-tile-h',
      label: 'Tile Windows Horizontally',
      disabled: !hasVisibleWindows,
      onSelect: () => {
        retroAudio.playClick();
        useWindowStore.getState().tileWindows('horizontal');
      },
    },
    {
      id: 'tb-tile-v',
      label: 'Tile Windows Vertically',
      disabled: !hasVisibleWindows,
      onSelect: () => {
        retroAudio.playClick();
        useWindowStore.getState().tileWindows('vertical');
      },
    },
    {
      id: 'tb-show-desktop',
      label: 'Show the Desktop',
      onSelect: () => {
        retroAudio.playClick();
        useWindowStore.getState().toggleShowDesktop();
      },
    },
    { type: 'separator', id: 'tb-sep-2' },
    {
      id: 'tb-taskmgr',
      label: 'Task Manager',
      onSelect: () => {
        retroAudio.playClick();
        useWindowStore.getState().openApp('task-manager');
      },
    },
    { type: 'separator', id: 'tb-sep-3' },
    {
      id: 'tb-lock',
      label: 'Lock the Taskbar',
      checked: sys.taskbarLocked,
      onSelect: () => {
        retroAudio.playClick();
        useSystemStore.getState().toggleTaskbarLocked();
      },
    },
    {
      id: 'tb-props',
      label: 'Properties',
      onSelect: () => {
        retroAudio.playClick();
        useWindowStore.getState().openApp('taskbar-properties');
      },
    },
  ];
}

function buildQuickLaunchMenu(appId: AppId): ContextMenuEntry[] {
  return [
    {
      id: `ql-open-${appId}`,
      label: 'Open',
      onSelect: () => {
        retroAudio.playClick();
        useWindowStore.getState().openApp(appId);
      },
    },
    {
      id: `ql-remove-${appId}`,
      label: 'Remove from Quick Launch',
      onSelect: () => {
        retroAudio.playClick();
        useSystemStore.getState().unpinQuickLaunch(appId);
      },
    },
  ];
}

export function GlobalContextMenu(): React.ReactElement | null {
  const isOpen = useContextMenuStore((s) => s.isOpen);
  const x = useContextMenuStore((s) => s.x);
  const y = useContextMenuStore((s) => s.y);
  const items = useContextMenuStore((s) => s.items);
  const openMenu = useContextMenuStore((s) => s.openMenu);
  const closeMenu = useContextMenuStore((s) => s.closeMenu);

  const menuRef = useRef<HTMLDivElement | null>(null);
  const [position, setPosition] = useState<{ left: number; top: number }>({ left: x, top: y });

  useEffect(() => {
    const handleContextMenu = (event: MouseEvent) => {
      if (event.shiftKey) {
        return;
      }

      if (event.defaultPrevented) {
        return;
      }

      const rawTarget = event.target as HTMLElement | null;
      if (rawTarget?.closest('[data-xp-context="app-handled"]')) {
        return;
      }

      event.preventDefault();

      if (!rawTarget) {
        closeMenu();
        return;
      }

      const insideStartMenu = Boolean(rawTarget.closest('#xp-start-menu'));
      if (!insideStartMenu) {
        useSystemStore.getState().setStartMenuOpen(false);
      }

      // 1. Desktop Icon
      const iconEl = rawTarget.closest<HTMLElement>('[data-ctx="desktop-icon"]');
      if (iconEl) {
        openMenu(event.clientX, event.clientY, buildDesktopIconMenu(iconEl));
        return;
      }

      // 2. Taskbar Window Tab
      const tabEl = rawTarget.closest<HTMLElement>('[data-ctx="taskbar-tab"]');
      if (tabEl) {
        const winId = tabEl.getAttribute('data-window-id');
        if (winId) {
          openMenu(event.clientX, event.clientY, buildWindowSystemMenu(winId));
          return;
        }
      }

      // 3. Quick Launch Item
      const qlEl = rawTarget.closest<HTMLElement>('[data-ctx="quick-launch-item"]');
      if (qlEl) {
        const appId = qlEl.getAttribute('data-app-id') as AppId | null;
        if (appId) {
          openMenu(event.clientX, event.clientY, buildQuickLaunchMenu(appId));
          return;
        }
      }

      // 4. Window Title Bar
      const titleEl = rawTarget.closest<HTMLElement>('[data-ctx="window-titlebar"]');
      if (titleEl) {
        const winId = titleEl.getAttribute('data-window-id');
        if (winId) {
          openMenu(event.clientX, event.clientY, buildWindowSystemMenu(winId));
          return;
        }
      }

      // 5. Taskbar Surface
      const taskbarEl = rawTarget.closest<HTMLElement>('[data-ctx="taskbar"]');
      if (taskbarEl) {
        openMenu(event.clientX, event.clientY, buildTaskbarMenu());
        return;
      }

      // 6. Editable Text Inputs / Textareas
      if (isEditableTextControl(rawTarget)) {
        openMenu(event.clientX, event.clientY, buildTextInputMenu(rawTarget));
        return;
      }

      // 7. Desktop Canvas Background
      const desktopEl = rawTarget.closest<HTMLElement>('[data-ctx="desktop"]');
      if (desktopEl) {
        openMenu(event.clientX, event.clientY, buildDesktopBackgroundMenu());
        return;
      }

      // 8. Neutral OS chrome: silently suppress native browser context menu
      closeMenu();
    };

    window.addEventListener('contextmenu', handleContextMenu);
    return () => {
      window.removeEventListener('contextmenu', handleContextMenu);
    };
  }, [closeMenu, openMenu]);

  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (target && menuRef.current?.contains(target)) {
        return;
      }
      closeMenu();
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeMenu();
      }
    };

    const handleBlur = () => {
      closeMenu();
    };

    window.addEventListener('pointerdown', handlePointerDown, true);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('blur', handleBlur);
    return () => {
      window.removeEventListener('pointerdown', handlePointerDown, true);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('blur', handleBlur);
    };
  }, [closeMenu, isOpen]);

  useLayoutEffect(() => {
    if (!isOpen) return;
    const el = menuRef.current;
    const menuW = el?.offsetWidth ?? 196;
    const menuH = el?.offsetHeight ?? 200;
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    const clampedLeft = Math.max(4, Math.min(x, vw - menuW - 4));
    const clampedTop = Math.max(4, Math.min(y, vh - menuH - 4));
    setPosition({ left: clampedLeft, top: clampedTop });
  }, [isOpen, items, x, y]);

  if (!isOpen || items.length === 0 || typeof document === 'undefined') {
    return null;
  }

  return createPortal(
    <div
      ref={menuRef}
      role="menu"
      aria-label="Context menu"
      className="xp-menu-popup fixed min-w-[186px] select-none"
      style={{
        left: `${position.left}px`,
        top: `${position.top}px`,
        zIndex: 'var(--z-context-menu)',
      }}
      onContextMenu={(e) => e.preventDefault()}
    >
      {items.map((entry) => {
        if (entry.type === 'separator') {
          return <div key={entry.id} role="separator" className="xp-menu-separator" />;
        }

        return (
          <button
            key={entry.id}
            type="button"
            role="menuitem"
            disabled={entry.disabled}
            onMouseDown={(e) => {
              // Preserve selection inside inputs/textareas while invoking Cut/Copy/Paste
              e.preventDefault();
            }}
            onClick={() => {
              if (entry.disabled) return;
              closeMenu();
              entry.onSelect();
            }}
            className={`xp-menu-item cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 ${
              entry.danger ? 'hover:bg-[#BA1A1A]' : ''
            }`}
          >
            <span className="flex items-center gap-1.5">
              <span className="inline-block w-3 text-center text-[11px] font-bold">
                {entry.checked ? '✓' : ''}
              </span>
              <span>{entry.label}</span>
            </span>
            {entry.shortcut && (
              <span className="ml-4 text-[11px] opacity-75">{entry.shortcut}</span>
            )}
          </button>
        );
      })}
    </div>,
    document.body,
  );
}

export default GlobalContextMenu;
