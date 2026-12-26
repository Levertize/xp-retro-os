import { create } from 'zustand';
import { getAppDefinition } from '../core/registry';
import type { AppId, WindowParams, WindowState } from '../types/os';

const TASKBAR_HEIGHT = 30;
const BASE_Z_INDEX = 100;
const CASCADE_STEP = 28;
const CASCADE_WRAP = 8;

function getViewportBounds(): { width: number; height: number } {
  if (typeof window === 'undefined') {
    return { width: 1440, height: 900 - TASKBAR_HEIGHT };
  }
  return {
    width: Math.max(640, window.innerWidth),
    height: Math.max(420, window.innerHeight - TASKBAR_HEIGHT),
  };
}

function clampPosition(
  x: number,
  y: number,
  width: number,
  _height: number,
): { x: number; y: number } {
  const viewport = getViewportBounds();
  const minVisibleX = Math.min(120, width);
  const clampedX = Math.max(-(width - minVisibleX), Math.min(x, viewport.width - 80));
  const clampedY = Math.max(0, Math.min(y, viewport.height - 32));
  return { x: Math.round(clampedX), y: Math.round(clampedY) };
}

function clampSize(
  width: number,
  height: number,
  minWidth: number,
  minHeight: number,
): { width: number; height: number } {
  const viewport = getViewportBounds();
  const maxWidth = Math.max(minWidth, viewport.width);
  const maxHeight = Math.max(minHeight, viewport.height);
  return {
    width: Math.round(Math.max(minWidth, Math.min(width, maxWidth))),
    height: Math.round(Math.max(minHeight, Math.min(height, maxHeight))),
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
  if (appId === 'explorer' && params?.folderPath) {
    if (params.folderPath === 'C:' || params.folderPath === 'C:/') {
      return 'My Computer';
    }
    const parts = params.folderPath.split('/').filter(Boolean);
    return parts[parts.length - 1] || 'My Computer';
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

export interface WindowStoreState {
  windows: WindowState[];
  activeWindowId: string | null;
  nextZIndex: number;

  openApp: (appId: AppId, params?: WindowParams) => string;
  closeWindow: (id: string) => void;
  minimizeWindow: (id: string) => void;
  restoreWindow: (id: string) => void;
  toggleMaximize: (id: string) => void;
  focusWindow: (id: string) => void;
  moveWindow: (id: string, x: number, y: number) => void;
  resizeWindow: (id: string, width: number, height: number, x?: number, y?: number) => void;
  updateWindowTitle: (id: string, title: string) => void;
  endAllProcesses: () => void;
}

export const useWindowStore = create<WindowStoreState>((set, get) => ({
  windows: [],
  activeWindowId: null,
  nextZIndex: BASE_Z_INDEX,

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
      return false;
    });

    if (existing) {
      const nextZ = state.nextZIndex + 1;
      set({
        windows: state.windows.map((win) =>
          win.id === existing.id
            ? {
                ...win,
                isMinimized: false,
                zIndex: nextZ,
                params: params ? { ...win.params, ...params } : win.params,
                title: params ? deriveWindowTitle(appId, params) : win.title,
              }
            : win,
        ),
        activeWindowId: existing.id,
        nextZIndex: nextZ,
      });
      return existing.id;
    }

    const viewport = getViewportBounds();
    const size = clampSize(def.defaultWidth, def.defaultHeight, def.minWidth, def.minHeight);
    const cascadeSlot = state.windows.length % CASCADE_WRAP;
    const baseX = Math.max(96, Math.round((viewport.width - size.width) / 2) - 48);
    const baseY = Math.max(24, Math.round((viewport.height - size.height) / 2) - 40);
    const pos = clampPosition(
      baseX + cascadeSlot * CASCADE_STEP,
      baseY + cascadeSlot * CASCADE_STEP,
      size.width,
      size.height,
    );

    const id = `${appId}-${instanceCounter++}`;
    const nextZ = state.nextZIndex + 1;

    const newWindow: WindowState = {
      id,
      appId,
      title: deriveWindowTitle(appId, params),
      icon: def.icon,
      x: pos.x,
      y: pos.y,
      width: size.width,
      height: size.height,
      minWidth: def.minWidth,
      minHeight: def.minHeight,
      zIndex: nextZ,
      isMinimized: false,
      isMaximized: false,
      resizable: def.resizable,
      params,
    };

    set({
      windows: [...state.windows, newWindow],
      activeWindowId: id,
      nextZIndex: nextZ,
    });
    return id;
  },

  closeWindow: (id) =>
    set((state) => {
      const remaining = state.windows.filter((win) => win.id !== id);
      const nextActive =
        state.activeWindowId === id ? pickTopActiveWindowId(remaining) : state.activeWindowId;
      return {
        windows: remaining,
        activeWindowId: nextActive,
      };
    }),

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

  endAllProcesses: () =>
    set({
      windows: [],
      activeWindowId: null,
      nextZIndex: BASE_Z_INDEX,
    }),
}));
