import { create } from 'zustand';
import type { BootStage, LunaTheme, UserAccount, WallpaperId } from '../types/os';

const STORAGE_THEME_KEY = 'xp-retro-os:theme';
const STORAGE_WALLPAPER_KEY = 'xp-retro-os:wallpaper';

const VALID_THEMES: ReadonlySet<string> = new Set(['luna-blue', 'olive-green', 'silver']);
const PRESET_WALLPAPERS: ReadonlySet<string> = new Set(['bliss', 'autumn', 'starry', 'teal']);

function readPersistedTheme(): LunaTheme {
  if (typeof window === 'undefined') return 'luna-blue';
  try {
    const raw = window.localStorage.getItem(STORAGE_THEME_KEY);
    if (raw && VALID_THEMES.has(raw)) {
      return raw as LunaTheme;
    }
  } catch {
    // Ignore storage access errors in restricted browsing contexts.
  }
  return 'luna-blue';
}

function readPersistedWallpaper(): WallpaperId {
  if (typeof window === 'undefined') return 'bliss';
  try {
    const raw = window.localStorage.getItem(STORAGE_WALLPAPER_KEY);
    if (raw && (PRESET_WALLPAPERS.has(raw) || raw.startsWith('data:image/'))) {
      return raw as WallpaperId;
    }
  } catch {
    // Ignore storage access errors in restricted browsing contexts.
  }
  return 'bliss';
}

function applyThemeAttribute(theme: LunaTheme): void {
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.theme = theme;
  }
}

export interface SystemState {
  bootStage: BootStage;
  activeUser: UserAccount;
  theme: LunaTheme;
  wallpaper: WallpaperId;
  muted: boolean;
  volume: number;
  startMenuOpen: boolean;
  bsodActive: boolean;

  setBootStage: (stage: BootStage) => void;
  skipBoot: () => void;
  logIn: (user?: UserAccount) => void;
  logOut: () => void;
  setTheme: (theme: LunaTheme) => void;
  setWallpaper: (wallpaper: WallpaperId) => void;
  toggleMute: () => void;
  setVolume: (volume: number) => void;
  setStartMenuOpen: (open: boolean) => void;
  toggleStartMenu: () => void;
  triggerBsod: () => void;
  dismissBsod: () => void;
  restoreDefaults: () => void;
}

const initialTheme = readPersistedTheme();
const initialWallpaper = readPersistedWallpaper();
applyThemeAttribute(initialTheme);

export const useSystemStore = create<SystemState>((set) => ({
  bootStage: 'bios',
  activeUser: 'Recruiter',
  theme: initialTheme,
  wallpaper: initialWallpaper,
  muted: false,
  volume: 0.45,
  startMenuOpen: false,
  bsodActive: false,

  setBootStage: (bootStage) => set({ bootStage }),

  skipBoot: () =>
    set({
      bootStage: 'desktop',
      startMenuOpen: false,
    }),

  logIn: (user = 'Recruiter') =>
    set({
      activeUser: user,
      bootStage: 'desktop',
      startMenuOpen: false,
    }),

  logOut: () =>
    set({
      bootStage: 'login',
      startMenuOpen: false,
    }),

  setTheme: (theme) => {
    applyThemeAttribute(theme);
    try {
      window.localStorage.setItem(STORAGE_THEME_KEY, theme);
    } catch {
      // Ignore storage quota or access errors.
    }
    set({ theme });
  },

  setWallpaper: (wallpaper) => {
    try {
      window.localStorage.setItem(STORAGE_WALLPAPER_KEY, wallpaper);
    } catch {
      // Ignore storage quota errors for large custom images.
    }
    set({ wallpaper });
  },

  toggleMute: () => set((state) => ({ muted: !state.muted })),

  setVolume: (volume) =>
    set({
      volume: Math.max(0, Math.min(1, volume)),
      muted: volume <= 0,
    }),

  setStartMenuOpen: (startMenuOpen) => set({ startMenuOpen }),

  toggleStartMenu: () => set((state) => ({ startMenuOpen: !state.startMenuOpen })),

  triggerBsod: () => set({ bsodActive: true, startMenuOpen: false }),

  dismissBsod: () => set({ bsodActive: false }),

  restoreDefaults: () => {
    applyThemeAttribute('luna-blue');
    try {
      window.localStorage.removeItem(STORAGE_THEME_KEY);
      window.localStorage.removeItem(STORAGE_WALLPAPER_KEY);
    } catch {
      // Ignore storage errors.
    }
    set({
      theme: 'luna-blue',
      wallpaper: 'bliss',
      muted: false,
      volume: 0.45,
      startMenuOpen: false,
      bsodActive: false,
    });
  },
}));
