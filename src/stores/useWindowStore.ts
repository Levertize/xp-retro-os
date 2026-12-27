import { create } from 'zustand';
import { getAppDefinition } from '../core/registry';
import { isCompactViewportNow } from '../core/useMobileViewport';
import { useSystemStore } from './useSystemStore';
import type { AppId, WindowParams, WindowState } from '../types/os';

const TASKBAR_HORIZONTAL_HEIGHT = 30;
const TASKBAR_VERTICAL_WIDTH = 112;
const BASE_Z_INDEX = 100;
const CASCADE_STEP = 28;
const CASCADE_WRAP = 8;

const closeGuards = new Map<string, () => boolean>();

export interface WorkspaceBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function getWorkspaceBounds(): WorkspaceBounds {
  const vw = typeof window === 'undefined' ? 1440 : Math.max(320, window.innerWidth);
  const vh = typeof window === 'undefined' ? 900 : Math.max(280, window.innerHeight);

  const { taskbarEdge, taskbarAutoHide } = useSystemStore.getState();

  if (taskbarAutoHide) {
    return { x: 0, y: 0, width: vw, height: vh };
  }

  switch (taskbarEdge) {
    case 'top':
      return {
        x: 0,
        y: TASKBAR_HORIZONTAL_HEIGHT,
        width: vw,
        height: Math.max(240, vh - TASKBAR_HORIZONTAL_HEIGHT),
      };
    case 'left':
      return {
        x: TASKBAR_VERTICAL_WIDTH,
        y: 0,
        width: Math.max(240, vw - TASKBAR_VERTICAL_WIDTH),
        height: vh,
      };
    case 'right':
      return {
        x: 0,
        y: 0,
        width: Math.max(240, vw - TASKBAR_VERTICAL_WIDTH),
        height: vh,
      };
    case 'bottom':
    default:
      return {
        x: 0,
        y: 0,
        width: vw,
        height: Math.max(240, vh - TASKBAR_HORIZONTAL_HEIGHT),
      };
  }
}

function clampPosition(
  x: number,
  y: number,
  width: number,
  _height: number,
): { x: number; y: number } {
  const bounds = getWorkspaceBounds();
  const minVisibleX = Math.min(120, width);
  const minX = bounds.x - (width - minVisibleX);
  const maxX = bounds.x + bounds.width - 80;
  const minY = bounds.y;
  const maxY = bounds.y + bounds.height - 32;

  const clampedX = Math.max(minX, Math.min(x, maxX));
  const clampedY = Math.max(minY, Math.min(y, maxY));
  return { x: Math.round(clampedX), y: Math.round(clampedY) };
}

function clampSize(
  width: number,
  height: number,
  minWidth: number,
  minHeight: number,
): { width: number; height: number } {
  const bounds = getWorkspaceBounds();
  const effectiveMinW = Math.min(minWidth, bounds.width);
  const effectiveMinH = Math.min(minHeight, bounds.height);
  return {
    width: Math.round(Math.max(effectiveMinW, Math.min(width, bounds.width))),
    height: Math.round(Math.max(effectiveMinH, Math.min(height, bounds.height))),
  };
}

function deriveWindowTitle(appId: AppId, params?: WindowParams): string {
  const def = getAppDefinition(appId);
  if (params?.titleOverride && typeof params.titleOverride === 'string') {
    return params.titleOverride;
  }
  if (appId === 'notepad' && params?.filePath) {
    const parts = params.filePath.split('/');
    const fileName = parts[parts.length - 1] || 'Untitled';
    return `${fileName} - Notepad`;
  }
  if (appId === 'photo-viewer' && params?.filePath) {
    const parts = params.filePath.split('/');
    const fileName = parts[parts.length - 1] || 'Image';
    return `${fileName} - Windows Picture and Fax Viewer`;
  }
  if (appId === 'wordpad' && params?.filePath) {
    const parts = params.filePath.split('/');
    const fileName = parts[parts.length - 1] || 'Document';
    return `${fileName} - WordPad`;
  }
  if (appId === 'explorer' && params?.folderPath) {
    if (params.folderPath === 'C:' || params.folderPath === 'C:/') {
      return 'My Computer';
    }
    const parts = params.folderPath.split('/').filter(Boolean);
    return parts[parts.length - 1] || 'My Computer';
  }
  if (appId === 'file-properties' && params?.targetPath) {
    const parts = params.targetPath.split('/').filter(Boolean);
    const name = parts[parts.length - 1] || 'Local Disk (C:)';
    return `${name} Properties`;
  }
  return def.title;
}

function pickTopActiveWindowId(windows: WindowState[]): string | null {
  let top: WindowState | null = null;
  for (const win of windows) {
    if (win.isMinimized) continue;
    if (!top || win.zIndex > top.zIndex) {
      top = win;
    }
  }
  return top ? top.id : null;
}

let instanceCounter = 1;
let openSeqCounter = 1;

function mergeWindowParams(
  prev: WindowParams | undefined,
  incoming: WindowParams,
): WindowParams {
  const next: WindowParams = { ...(prev ?? {}) };
  if ('filePath' in incoming && !('videoId' in incoming)) {
    delete next.videoId;
  }
  if ('videoId' in incoming && !('filePath' in incoming)) {
    delete next.filePath;
  }
  if ('filePath' in incoming && !('project' in incoming)) {
    delete next.project;
  }
  if ('project' in incoming && !('filePath' in incoming)) {
    delete next.filePath;
  }
  return {
    ...next,
    ...incoming,
    _openSeq: ++openSeqCounter,
  };
}

export interface WindowStoreState {
  windows: WindowState[];
  activeWindowId: string | null;
  nextZIndex: number;
  showDesktopMinimizedIds: string[];

  openApp: (appId: AppId, params?: WindowParams) => string;
  closeWindow: (id: string) => void;
  requestCloseWindow: (id: string) => boolean;
  registerCloseGuard: (id: string, guard: () => boolean) => void;
  unregisterCloseGuard: (id: string) => void;
  minimizeWindow: (id: string) => void;
  restoreWindow: (id: string) => void;
  toggleMaximize: (id: string) => void;
  focusWindow: (id: string) => void;
  moveWindow: (id: string, x: number, y: number) => void;
  resizeWindow: (id: string, width: number, height: number, x?: number, y?: number) => void;
  updateWindowTitle: (id: string, title: string) => void;
  reorderWindows: (fromId: string, toId: string) => void;
  cascadeWindows: () => void;
  tileWindows: (direction: 'horizontal' | 'vertical') => void;
  toggleShowDesktop: () => void;
  cycleFocusWindow: (direction: 1 | -1) => void;
  endAllProcesses: () => void;
}

export const useWindowStore = create<WindowStoreState>((set, get) => ({
  windows: [],
  activeWindowId: null,
  nextZIndex: BASE_Z_INDEX,
  showDesktopMinimizedIds: [],

  openApp: (appId, params) => {
    const state = get();
    const def = getAppDefinition(appId);

    const existing = state.windows.find((win) => {
      if (win.appId !== appId) return false;
      if (def.singleton) return true;
      if (appId === 'notepad' && params?.filePath && win.params?.filePath === params.filePath) {
        return true;
      }
      if (
        appId === 'explorer' &&
        params?.folderPath &&
        win.params?.folderPath === params.folderPath
      ) {
        return true;
      }
      if (
        appId === 'file-properties' &&
        params?.targetPath &&
        win.params?.targetPath === params.targetPath
      ) {
        return true;
      }
      return false;
    });

    if (existing) {
      const nextZ = state.nextZIndex + 1;
      const mergedParams = params ? mergeWindowParams(existing.params, params) : existing.params;
      set({
        windows: state.windows.map((win) =>
          win.id === existing.id
            ? {
                ...win,
                isMinimized: false,
                zIndex: nextZ,
                params: mergedParams,
                title: params ? deriveWindowTitle(appId, mergedParams) : win.title,
              }
            : win,
        ),
        activeWindowId: existing.id,
        nextZIndex: nextZ,
        showDesktopMinimizedIds: [],
      });
      return existing.id;
    }

    const bounds = getWorkspaceBounds();
    const size = clampSize(def.defaultWidth, def.defaultHeight, def.minWidth, def.minHeight);
    const cascadeSlot = state.windows.length % CASCADE_WRAP;
    const baseX = Math.max(bounds.x + 96, Math.round(bounds.x + (bounds.width - size.width) / 2) - 48);
    const baseY = Math.max(bounds.y + 24, Math.round(bounds.y + (bounds.height - size.height) / 2) - 40);
    const pos = clampPosition(
      baseX + cascadeSlot * CASCADE_STEP,
      baseY + cascadeSlot * CASCADE_STEP,
      size.width,
      size.height,
    );

    const id = `${appId}-${instanceCounter++}`;
    const nextZ = state.nextZIndex + 1;
    const initialParams = params ? { ...params, _openSeq: ++openSeqCounter } : undefined;

    const newWindow: WindowState = {
      id,
      appId,
      title: deriveWindowTitle(appId, initialParams),
      icon: def.icon,
      x: pos.x,
      y: pos.y,
      width: size.width,
      height: size.height,
      minWidth: def.minWidth,
      minHeight: def.minHeight,
      zIndex: nextZ,
      isMinimized: false,
      isMaximized: isCompactViewportNow(),
      resizable: def.resizable,
      params: initialParams,
    };

    set({
      windows: [...state.windows, newWindow],
      activeWindowId: id,
      nextZIndex: nextZ,
      showDesktopMinimizedIds: [],
    });
    return id;
  },

  registerCloseGuard: (id, guard) => {
    closeGuards.set(id, guard);
  },

  unregisterCloseGuard: (id) => {
    closeGuards.delete(id);
  },

  requestCloseWindow: (id) => {
    const guard = closeGuards.get(id);
    if (guard) {
      const allowClose = guard();
      if (!allowClose) {
        get().focusWindow(id);
        return false;
      }
    }
    closeGuards.delete(id);
    get().closeWindow(id);
    return true;
  },

  closeWindow: (id) => {
    closeGuards.delete(id);
    set((state) => {
      const remaining = state.windows.filter((win) => win.id !== id);
      const nextActive =
        state.activeWindowId === id ? pickTopActiveWindowId(remaining) : state.activeWindowId;
      return {
        windows: remaining,
        activeWindowId: nextActive,
        showDesktopMinimizedIds: state.showDesktopMinimizedIds.filter((item) => item !== id),
      };
    });
  },

  minimizeWindow: (id) =>
    set((state) => {
      const updated = state.windows.map((win) =>
        win.id === id ? { ...win, isMinimized: true } : win,
      );
      const nextActive =
        state.activeWindowId === id ? pickTopActiveWindowId(updated) : state.activeWindowId;
      return {
        windows: updated,
        activeWindowId: nextActive,
      };
    }),

  restoreWindow: (id) =>
    set((state) => {
      const nextZ = state.nextZIndex + 1;
      return {
        windows: state.windows.map((win) =>
          win.id === id ? { ...win, isMinimized: false, zIndex: nextZ } : win,
        ),
        activeWindowId: id,
        nextZIndex: nextZ,
        showDesktopMinimizedIds: [],
      };
    }),

  toggleMaximize: (id) =>
    set((state) => {
      const target = state.windows.find((win) => win.id === id);
      if (!target || !target.resizable) return state;
      const nextZ = state.nextZIndex + 1;
      return {
        windows: state.windows.map((win) =>
          win.id === id
            ? { ...win, isMaximized: !win.isMaximized, isMinimized: false, zIndex: nextZ }
            : win,
        ),
        activeWindowId: id,
        nextZIndex: nextZ,
      };
    }),

  focusWindow: (id) =>
    set((state) => {
      const target = state.windows.find((win) => win.id === id);
      if (!target) return state;
      const nextZ = state.nextZIndex + 1;
      return {
        windows: state.windows.map((win) =>
          win.id === id ? { ...win, isMinimized: false, zIndex: nextZ } : win,
        ),
        activeWindowId: id,
        nextZIndex: nextZ,
      };
    }),

  moveWindow: (id, x, y) =>
    set((state) => ({
      windows: state.windows.map((win) => {
        if (win.id !== id || win.isMaximized) return win;
        const clamped = clampPosition(x, y, win.width, win.height);
        return { ...win, x: clamped.x, y: clamped.y };
      }),
    })),

  resizeWindow: (id, width, height, x, y) =>
    set((state) => ({
      windows: state.windows.map((win) => {
        if (win.id !== id || !win.resizable || win.isMaximized) return win;
        const nextSize = clampSize(width, height, win.minWidth, win.minHeight);
        const nextPos = clampPosition(
          x !== undefined ? x : win.x,
          y !== undefined ? y : win.y,
          nextSize.width,
          nextSize.height,
        );
        return {
          ...win,
          width: nextSize.width,
          height: nextSize.height,
          x: nextPos.x,
          y: nextPos.y,
        };
      }),
    })),

  updateWindowTitle: (id, title) =>
    set((state) => {
      const target = state.windows.find((win) => win.id === id);
      if (!target || target.title === title) return state;
      return {
        windows: state.windows.map((win) => (win.id === id ? { ...win, title } : win)),
      };
    }),

  reorderWindows: (fromId, toId) => {
    if (fromId === toId) return;
    set((state) => {
      const next = [...state.windows];
      const fromIndex = next.findIndex((win) => win.id === fromId);
      const toIndex = next.findIndex((win) => win.id === toId);
      if (fromIndex === -1 || toIndex === -1) return state;
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return { windows: next };
    });
  },

  cascadeWindows: () =>
    set((state) => {
      const visible = state.windows.filter((win) => !win.isMinimized);
      if (visible.length === 0) return state;

      const bounds = getWorkspaceBounds();
      let cursorZ = state.nextZIndex;
      const updates = new Map<string, Partial<WindowState>>();
      let lastId = state.activeWindowId;

      visible.forEach((win, idx) => {
        cursorZ += 1;
        lastId = win.id;
        const offset = (idx % CASCADE_WRAP) * CASCADE_STEP;
        const targetW = win.resizable
          ? Math.max(win.minWidth, Math.min(win.width, Math.round(bounds.width * 0.65)))
          : win.width;
        const targetH = win.resizable
          ? Math.max(win.minHeight, Math.min(win.height, Math.round(bounds.height * 0.72)))
          : win.height;
        const pos = clampPosition(bounds.x + 28 + offset, bounds.y + 24 + offset, targetW, targetH);
        updates.set(win.id, {
          isMaximized: false,
          x: pos.x,
          y: pos.y,
          width: targetW,
          height: targetH,
          zIndex: cursorZ,
        });
      });

      return {
        windows: state.windows.map((win) => {
          const patch = updates.get(win.id);
          return patch ? { ...win, ...patch } : win;
        }),
        activeWindowId: lastId,
        nextZIndex: cursorZ,
      };
    }),

  tileWindows: (direction) =>
    set((state) => {
      const visible = state.windows.filter((win) => !win.isMinimized);
      if (visible.length === 0) return state;

      const bounds = getWorkspaceBounds();
      const count = visible.length;
      const updates = new Map<string, Partial<WindowState>>();

      visible.forEach((win, idx) => {
        if (direction === 'horizontal') {
          const slotH = Math.floor(bounds.height / count);
          const nextW = win.resizable ? Math.max(win.minWidth, bounds.width) : win.width;
          const nextH = win.resizable ? Math.max(win.minHeight, slotH) : win.height;
          const pos = clampPosition(bounds.x, bounds.y + idx * slotH, nextW, nextH);
          updates.set(win.id, {
            isMaximized: false,
            x: pos.x,
            y: pos.y,
            width: nextW,
            height: nextH,
          });
        } else {
          const slotW = Math.floor(bounds.width / count);
          const nextW = win.resizable ? Math.max(win.minWidth, slotW) : win.width;
          const nextH = win.resizable ? Math.max(win.minHeight, bounds.height) : win.height;
          const pos = clampPosition(bounds.x + idx * slotW, bounds.y, nextW, nextH);
          updates.set(win.id, {
            isMaximized: false,
            x: pos.x,
            y: pos.y,
            width: nextW,
            height: nextH,
          });
        }
      });

      return {
        windows: state.windows.map((win) => {
          const patch = updates.get(win.id);
          return patch ? { ...win, ...patch } : win;
        }),
      };
    }),

  toggleShowDesktop: () =>
    set((state) => {
      const visible = state.windows.filter((win) => !win.isMinimized);
      if (visible.length > 0) {
        const ids = visible.map((win) => win.id);
        return {
          windows: state.windows.map((win) =>
            ids.includes(win.id) ? { ...win, isMinimized: true } : win,
          ),
          activeWindowId: null,
          showDesktopMinimizedIds: ids,
        };
      }

      if (state.showDesktopMinimizedIds.length === 0) {
        return state;
      }

      const restoreSet = new Set(state.showDesktopMinimizedIds);
      let cursorZ = state.nextZIndex;
      let topId: string | null = null;
      const updated = state.windows.map((win) => {
        if (!restoreSet.has(win.id)) return win;
        cursorZ += 1;
        topId = win.id;
        return { ...win, isMinimized: false, zIndex: cursorZ };
      });

      return {
        windows: updated,
        activeWindowId: topId ?? pickTopActiveWindowId(updated),
        nextZIndex: cursorZ,
        showDesktopMinimizedIds: [],
      };
    }),

  cycleFocusWindow: (direction) =>
    set((state) => {
      if (state.windows.length === 0) return state;
      const ordered = [...state.windows].sort((a, b) => b.zIndex - a.zIndex);
      const currentIdx = ordered.findIndex((win) => win.id === state.activeWindowId);
      let targetIdx = 0;
      if (currentIdx !== -1) {
        targetIdx = (currentIdx + direction + ordered.length) % ordered.length;
      }
      const target = ordered[targetIdx];
      if (!target) return state;

      const nextZ = state.nextZIndex + 1;
      return {
        windows: state.windows.map((win) =>
          win.id === target.id ? { ...win, isMinimized: false, zIndex: nextZ } : win,
        ),
        activeWindowId: target.id,
        nextZIndex: nextZ,
        showDesktopMinimizedIds: [],
      };
    }),

  endAllProcesses: () => {
    closeGuards.clear();
    set({
      windows: [],
      activeWindowId: null,
      nextZIndex: BASE_Z_INDEX,
      showDesktopMinimizedIds: [],
    });
  },
}));
