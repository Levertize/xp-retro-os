import { create } from 'zustand';
import type { ContextMenuEntry } from '../types/os';

export interface ContextMenuStoreState {
  isOpen: boolean;
  x: number;
  y: number;
  items: ContextMenuEntry[];

  openMenu: (x: number, y: number, items: ContextMenuEntry[]) => void;
  closeMenu: () => void;
}

export const useContextMenuStore = create<ContextMenuStoreState>((set) => ({
  isOpen: false,
  x: 0,
  y: 0,
  items: [],

  openMenu: (x, y, items) => {
    if (items.length === 0) {
      set({ isOpen: false, items: [] });
      return;
    }
    set({
      isOpen: true,
      x: Math.round(x),
      y: Math.round(y),
      items,
    });
  },

  closeMenu: () =>
    set((state) => (state.isOpen ? { isOpen: false, items: [] } : state)),
}));
