import { create } from 'zustand';
import type { ContextMenuTarget } from '../types/os';

export interface DesktopIconPos {
  x: number;
  y: number;
}

const POSITIONS_STORAGE_KEY = 'xp-retro-os-desktop-icons-v1';
const ALIGN_STORAGE_KEY = 'xp-retro-os-desktop-align-v1';

function loadSavedPositions(): Record<string, DesktopIconPos> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(POSITIONS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return {};
    const result: Record<string, DesktopIconPos> = {};
    for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
      if (
        value &&
        typeof value === 'object' &&
        typeof (value as DesktopIconPos).x === 'number' &&
        typeof (value as DesktopIconPos).y === 'number' &&
        Number.isFinite((value as DesktopIconPos).x) &&
        Number.isFinite((value as DesktopIconPos).y)
      ) {
        result[key] = {
          x: Math.round((value as DesktopIconPos).x),
          y: Math.round((value as DesktopIconPos).y),
        };
      }
    }
    return result;
  } catch {
    return {};
  }
}

function savePositions(positions: Record<string, DesktopIconPos>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(POSITIONS_STORAGE_KEY, JSON.stringify(positions));
  } catch {
    // Ignore storage quota or restricted context errors
  }
}

function loadAlignToGrid(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const raw = window.localStorage.getItem(ALIGN_STORAGE_KEY);
    if (raw === 'false') return false;
    return true;
  } catch {
    return true;
  }
}

function saveAlignToGrid(value: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ALIGN_STORAGE_KEY, value ? 'true' : 'false');
  } catch {
    // Ignore storage errors
  }
}

export interface DesktopStoreState {
  selectedIconIds: string[];
  contextMenuTarget: ContextMenuTarget;
  iconPositions: Record<string, DesktopIconPos>;
  alignToGrid: boolean;

  selectIcon: (id: string, additive?: boolean) => void;
  clearSelection: () => void;
  setSelection: (ids: string[]) => void;
  setContextMenuTarget: (target: ContextMenuTarget) => void;
  setIconPositions: (updates: Record<string, DesktopIconPos>) => void;
  resetIconPositions: () => void;
  toggleAlignToGrid: () => void;
}

export const useDesktopStore = create<DesktopStoreState>((set) => ({
  selectedIconIds: [],
  contextMenuTarget: null,
  iconPositions: loadSavedPositions(),
  alignToGrid: loadAlignToGrid(),

  selectIcon: (id, additive = false) =>
    set((state) => {
      if (!additive) {
        return { selectedIconIds: [id] };
      }
      const exists = state.selectedIconIds.includes(id);
      return {
        selectedIconIds: exists
          ? state.selectedIconIds.filter((item) => item !== id)
          : [...state.selectedIconIds, id],
      };
    }),

  clearSelection: () => set({ selectedIconIds: [] }),

  setSelection: (ids) => set({ selectedIconIds: Array.from(new Set(ids)) }),

  setContextMenuTarget: (contextMenuTarget) => set({ contextMenuTarget }),

  setIconPositions: (updates) =>
    set((state) => {
      const next = { ...state.iconPositions, ...updates };
      savePositions(next);
      return { iconPositions: next };
    }),

  resetIconPositions: () =>
    set(() => {
      savePositions({});
      return { iconPositions: {} };
    }),

  toggleAlignToGrid: () =>
    set((state) => {
      const next = !state.alignToGrid;
      saveAlignToGrid(next);
      return { alignToGrid: next };
    }),
}));
