import { create } from 'zustand';
import {
  clearRawWallpaper,
  loadRawWallpaper,
  probeImageDimensions,
  saveRawWallpaper,
} from '../core/vfs/wallpaperDb';
import type {
  BootStage,
  CustomWallpaperMeta,
  LunaTheme,
  UserAccount,
  WallpaperId,
  WallpaperPosition,
} from '../types/os';

const STORAGE_THEME_KEY = 'xp-retro-os:theme';
const STORAGE_WALLPAPER_KEY = 'xp-retro-os:wallpaper';
const STORAGE_WALLPAPER_POS_KEY = 'xp-retro-os:wallpaper-position';
const IDB_WALLPAPER_SENTINEL = '__idb_raw_wallpaper__';

const VALID_THEMES: ReadonlySet<string> = new Set(['luna-blue', 'olive-green', 'silver']);
const PRESET_WALLPAPERS: ReadonlySet<string> = new Set(['bliss', 'autumn', 'starry', 'teal']);
const VALID_POSITIONS: ReadonlySet<string> = new Set(['fill', 'fit', 'stretch', 'center', 'tile']);

let activeBlobUrl: string | null = null;
let wallpaperHydrated = false;

function revokeActiveBlobUrl(): void {
  if (activeBlobUrl && typeof URL !== 'undefined') {
    URL.revokeObjectURL(activeBlobUrl);
    activeBlobUrl = null;
  }
}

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
    if (raw && PRESET_WALLPAPERS.has(raw)) {
      return raw as WallpaperId;
    }
    if (raw && raw.startsWith('data:image/')) {
      return raw as WallpaperId;
    }
  } catch {
    // Ignore storage access errors in restricted browsing contexts.
  }
  return 'bliss';
}

function readPersistedWallpaperPosition(): WallpaperPosition {
  if (typeof window === 'undefined') return 'fill';
  try {
    const raw = window.localStorage.getItem(STORAGE_WALLPAPER_POS_KEY);
    if (raw && VALID_POSITIONS.has(raw)) {
      return raw as WallpaperPosition;
    }
  } catch {
    // Ignore storage access errors.
  }
  return 'fill';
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
  wallpaperPosition: WallpaperPosition;
  customWallpaperMeta: CustomWallpaperMeta | null;
  muted: boolean;
  volume: number;
  startMenuOpen: boolean;
  bsodActive: boolean;

  setBootStage: (stage: BootStage) => void;
  skipBoot: () => void;
  logIn: (user?: UserAccount) => void;
  logOut: () => void;
  setTheme: (theme: LunaTheme) => void;
  setWallpaper: (wallpaper: WallpaperId, meta?: CustomWallpaperMeta | null) => void;
  setRawWallpaperFile: (file: File | Blob, name?: string) => Promise<WallpaperId>;
  setWallpaperPosition: (position: WallpaperPosition) => void;
  hydrateWallpaper: () => Promise<void>;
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
const initialWallpaperPosition = readPersistedWallpaperPosition();
applyThemeAttribute(initialTheme);

export const useSystemStore = create<SystemState>((set) => ({
  bootStage: 'bios',
  activeUser: 'Recruiter',
  theme: initialTheme,
  wallpaper: initialWallpaper,
  wallpaperPosition: initialWallpaperPosition,
  customWallpaperMeta: null,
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

  setWallpaper: (wallpaper, meta = null) => {
    if (PRESET_WALLPAPERS.has(wallpaper)) {
      revokeActiveBlobUrl();
      void clearRawWallpaper();
      try {
        window.localStorage.setItem(STORAGE_WALLPAPER_KEY, wallpaper);
      } catch {
        // Ignore storage errors.
      }
      set({ wallpaper, customWallpaperMeta: null });
      return;
    }

    if (wallpaper.startsWith('data:image/')) {
      revokeActiveBlobUrl();
      // Persist raw data URL verbatim in IndexedDB so large uncompressed images never hit localStorage 5MB quota
      void saveRawWallpaper({
        dataUrl: wallpaper,
        name: meta?.name,
        width: meta?.width,
        height: meta?.height,
        sizeBytes: meta?.sizeBytes ?? wallpaper.length,
      });
      try {
        window.localStorage.setItem(STORAGE_WALLPAPER_KEY, IDB_WALLPAPER_SENTINEL);
      } catch {
        // Ignore storage errors.
      }
      set({ wallpaper, customWallpaperMeta: meta });
      return;
    }

    set({ wallpaper, customWallpaperMeta: meta });
  },

  setRawWallpaperFile: async (file, explicitName) => {
    const fileName = explicitName ?? ('name' in file && file.name ? file.name : 'Custom Wallpaper');
    const objectUrl = URL.createObjectURL(file) as `blob:${string}`;
    const dims = await probeImageDimensions(objectUrl);

    revokeActiveBlobUrl();
    activeBlobUrl = objectUrl;

    const meta: CustomWallpaperMeta = {
      name: fileName,
      width: dims?.width,
      height: dims?.height,
      sizeBytes: file.size,
    };

    // Persist exact untouched raw Blob in IndexedDB (zero re-encoding, zero resizing, lossless quality)
    await saveRawWallpaper({
      blob: file,
      name: meta.name,
      width: meta.width,
      height: meta.height,
      sizeBytes: meta.sizeBytes,
    });

    try {
      window.localStorage.setItem(STORAGE_WALLPAPER_KEY, IDB_WALLPAPER_SENTINEL);
    } catch {
      // Ignore storage errors.
    }

    set({
      wallpaper: objectUrl,
      customWallpaperMeta: meta,
    });

    return objectUrl;
  },

  setWallpaperPosition: (wallpaperPosition) => {
    try {
      window.localStorage.setItem(STORAGE_WALLPAPER_POS_KEY, wallpaperPosition);
    } catch {
      // Ignore storage errors.
    }
    set({ wallpaperPosition });
  },

  hydrateWallpaper: async () => {
    if (wallpaperHydrated || typeof window === 'undefined') return;
    wallpaperHydrated = true;

    let marker: string | null = null;
    try {
      marker = window.localStorage.getItem(STORAGE_WALLPAPER_KEY);
    } catch {
      marker = null;
    }

    if (marker !== IDB_WALLPAPER_SENTINEL) {
      return;
    }

    const stored = await loadRawWallpaper();
    if (!stored) return;

    if (stored.blob instanceof Blob) {
      const objectUrl = URL.createObjectURL(stored.blob) as `blob:${string}`;
      revokeActiveBlobUrl();
      activeBlobUrl = objectUrl;
      set({
        wallpaper: objectUrl,
        customWallpaperMeta: {
          name: stored.name,
          width: stored.width,
          height: stored.height,
          sizeBytes: stored.sizeBytes ?? stored.blob.size,
        },
      });
    } else if (stored.dataUrl && stored.dataUrl.startsWith('data:image/')) {
      set({
        wallpaper: stored.dataUrl as `data:image/${string}`,
        customWallpaperMeta: {
          name: stored.name,
          width: stored.width,
          height: stored.height,
          sizeBytes: stored.sizeBytes,
        },
      });
    }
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
    revokeActiveBlobUrl();
    void clearRawWallpaper();
    try {
      window.localStorage.removeItem(STORAGE_THEME_KEY);
      window.localStorage.removeItem(STORAGE_WALLPAPER_KEY);
      window.localStorage.removeItem(STORAGE_WALLPAPER_POS_KEY);
    } catch {
      // Ignore storage errors.
    }
    set({
      theme: 'luna-blue',
      wallpaper: 'bliss',
      wallpaperPosition: 'fill',
      customWallpaperMeta: null,
      muted: false,
      volume: 0.45,
      startMenuOpen: false,
      bsodActive: false,
    });
  },
}));
