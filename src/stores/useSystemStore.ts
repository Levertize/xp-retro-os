import { create } from 'zustand';
import {
  clearRawWallpaper,
  loadRawWallpaper,
  probeImageDimensions,
  saveRawWallpaper,
} from '../core/vfs/wallpaperDb';
import type {
  AppId,
  BiosSettings,
  BootMode,
  BootStage,
  ClockFormat,
  CursorStyle,
  CustomWallpaperMeta,
  DefaultImageApp,
  DefaultTextApp,
  LunaTheme,
  PresetWallpaperId,
  ScreenSaverId,
  SystemModalId,
  TaskbarEdge,
  UiTextScale,
  UserAccount,
  WallpaperId,
  WallpaperPosition,
} from '../types/os';

const STORAGE_THEME_KEY = 'xp-retro-os:theme';
const STORAGE_WALLPAPER_KEY = 'xp-retro-os:wallpaper';
const STORAGE_WALLPAPER_POS_KEY = 'xp-retro-os:wallpaper-position';
const STORAGE_BIOS_KEY = 'xp-retro-os:bios';
const STORAGE_CURSOR_KEY = 'xp-retro-os:cursor';
const STORAGE_SCREENSAVER_KEY = 'xp-retro-os:screensaver';
const STORAGE_AUDIO_KEY = 'xp-retro-os:audio';
const STORAGE_CLOCK_KEY = 'xp-retro-os:clock';
const STORAGE_TASKBAR_KEY = 'xp-retro-os:taskbar';
const STORAGE_EXT_SETTINGS_KEY = 'xp-retro-os:settings-ext';
const STORAGE_USER_PROFILES_KEY = 'xp-retro-os:user-profiles';
const IDB_WALLPAPER_SENTINEL = '__idb_raw_wallpaper__';

const DEFAULT_COMPUTER_NAME = 'XP-LUNA-IQBAL';

export interface UserVisualProfile {
  theme: LunaTheme;
  wallpaper: PresetWallpaperId;
  wallpaperPosition: WallpaperPosition;
}

const DEFAULT_USER_PROFILES: Record<UserAccount, UserVisualProfile> = {
  Recruiter: {
    theme: 'luna-blue',
    wallpaper: 'bliss',
    wallpaperPosition: 'fill',
  },
  Guest: {
    theme: 'olive-green',
    wallpaper: 'autumn',
    wallpaperPosition: 'fill',
  },
};

function readPersistedUserProfiles(): Record<UserAccount, UserVisualProfile> {
  const parsed = readJsonStorage<Partial<Record<UserAccount, Partial<UserVisualProfile>>>>(
    STORAGE_USER_PROFILES_KEY,
  );
  const normalize = (account: UserAccount): UserVisualProfile => {
    const fallback = DEFAULT_USER_PROFILES[account];
    const src = parsed?.[account];
    return {
      theme:
        typeof src?.theme === 'string' && VALID_THEMES.has(src.theme)
          ? (src.theme as LunaTheme)
          : fallback.theme,
      wallpaper:
        typeof src?.wallpaper === 'string' && PRESET_WALLPAPERS.has(src.wallpaper)
          ? (src.wallpaper as PresetWallpaperId)
          : fallback.wallpaper,
      wallpaperPosition:
        typeof src?.wallpaperPosition === 'string' && VALID_POSITIONS.has(src.wallpaperPosition)
          ? (src.wallpaperPosition as WallpaperPosition)
          : fallback.wallpaperPosition,
    };
  };
  return {
    Recruiter: normalize('Recruiter'),
    Guest: normalize('Guest'),
  };
}

const VALID_THEMES: ReadonlySet<string> = new Set(['luna-blue', 'olive-green', 'silver']);
const PRESET_WALLPAPERS: ReadonlySet<string> = new Set(['bliss', 'autumn', 'starry', 'teal']);
const VALID_POSITIONS: ReadonlySet<string> = new Set(['fill', 'fit', 'stretch', 'center', 'tile']);
const VALID_BOOT_MODES: ReadonlySet<string> = new Set(['normal', 'safe', 'safe-cmd']);
const VALID_CURSORS: ReadonlySet<string> = new Set(['xp', 'system']);
const VALID_SCREENSAVERS: ReadonlySet<string> = new Set(['none', 'starfield', 'mystify', 'marquee']);
const VALID_EDGES: ReadonlySet<string> = new Set(['bottom', 'top', 'left', 'right']);
const VALID_CLOCK_FORMATS: ReadonlySet<string> = new Set(['12h', '24h']);

export const DEFAULT_BIOS_SETTINGS: BiosSettings = {
  quickBoot: false,
  bootSound: true,
  defaultTheme: 'luna-blue',
  bootPriority: 'normal',
};

export const DEFAULT_QUICK_LAUNCH_IDS: AppId[] = ['explorer', 'ie6', 'cmd', 'paint'];

const TASKBAR_HORIZONTAL_PX = 30;
const TASKBAR_VERTICAL_PX = 112;

let activeBlobUrl: string | null = null;
let wallpaperHydrated = false;

function revokeActiveBlobUrl(): void {
  if (activeBlobUrl && typeof URL !== 'undefined') {
    URL.revokeObjectURL(activeBlobUrl);
    activeBlobUrl = null;
  }
}

function clampUnit(value: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(0, Math.min(1, value));
}

function clampWaitMinutes(value: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 5;
  return Math.max(1, Math.min(60, Math.round(value)));
}

function readJsonStorage<T>(key: string): Partial<T> | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (parsed && typeof parsed === 'object') {
      return parsed as Partial<T>;
    }
  } catch {
    // Ignore storage access or malformed JSON errors.
  }
  return null;
}

function writeJsonStorage(key: string, value: unknown): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota or access errors.
  }
}

function readPersistedBios(): BiosSettings {
  const parsed = readJsonStorage<BiosSettings>(STORAGE_BIOS_KEY);
  if (!parsed) return { ...DEFAULT_BIOS_SETTINGS };
  return {
    quickBoot: typeof parsed.quickBoot === 'boolean' ? parsed.quickBoot : DEFAULT_BIOS_SETTINGS.quickBoot,
    bootSound: typeof parsed.bootSound === 'boolean' ? parsed.bootSound : DEFAULT_BIOS_SETTINGS.bootSound,
    defaultTheme:
      typeof parsed.defaultTheme === 'string' && VALID_THEMES.has(parsed.defaultTheme)
        ? (parsed.defaultTheme as LunaTheme)
        : DEFAULT_BIOS_SETTINGS.defaultTheme,
    bootPriority:
      typeof parsed.bootPriority === 'string' && VALID_BOOT_MODES.has(parsed.bootPriority)
        ? (parsed.bootPriority as BootMode)
        : DEFAULT_BIOS_SETTINGS.bootPriority,
  };
}

function readPersistedTheme(fallbackTheme: LunaTheme): LunaTheme {
  if (typeof window === 'undefined') return fallbackTheme;
  try {
    const raw = window.localStorage.getItem(STORAGE_THEME_KEY);
    if (raw && VALID_THEMES.has(raw)) {
      return raw as LunaTheme;
    }
  } catch {
    // Ignore storage access errors in restricted browsing contexts.
  }
  return fallbackTheme;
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

function readPersistedCursor(): CursorStyle {
  if (typeof window === 'undefined') return 'xp';
  try {
    const raw = window.localStorage.getItem(STORAGE_CURSOR_KEY);
    if (raw && VALID_CURSORS.has(raw)) {
      return raw as CursorStyle;
    }
  } catch {
    // Ignore storage errors.
  }
  return 'xp';
}

interface PersistedScreenSaver {
  screenSaverType: ScreenSaverId;
  screenSaverWaitMinutes: number;
  screenSaverText: string;
}

function readPersistedScreenSaver(): PersistedScreenSaver {
  const parsed = readJsonStorage<PersistedScreenSaver>(STORAGE_SCREENSAVER_KEY);
  return {
    screenSaverType:
      parsed?.screenSaverType && VALID_SCREENSAVERS.has(parsed.screenSaverType)
        ? parsed.screenSaverType
        : 'starfield',
    screenSaverWaitMinutes:
      typeof parsed?.screenSaverWaitMinutes === 'number'
        ? clampWaitMinutes(parsed.screenSaverWaitMinutes)
        : 5,
    screenSaverText:
      typeof parsed?.screenSaverText === 'string' && parsed.screenSaverText.trim().length > 0
        ? parsed.screenSaverText
        : 'Windows XP Portfolio',
  };
}

interface PersistedAudio {
  volume: number;
  muted: boolean;
  systemVolume: number;
  systemMuted: boolean;
  winampVolume: number;
  winampMuted: boolean;
}

function readPersistedAudio(): PersistedAudio {
  const parsed = readJsonStorage<PersistedAudio>(STORAGE_AUDIO_KEY);
  return {
    volume: parsed ? clampUnit(parsed.volume ?? 0.45, 0.45) : 0.45,
    muted: typeof parsed?.muted === 'boolean' ? parsed.muted : false,
    systemVolume: parsed ? clampUnit(parsed.systemVolume ?? 0.85, 0.85) : 0.85,
    systemMuted: typeof parsed?.systemMuted === 'boolean' ? parsed.systemMuted : false,
    winampVolume: parsed ? clampUnit(parsed.winampVolume ?? 0.75, 0.75) : 0.75,
    winampMuted: typeof parsed?.winampMuted === 'boolean' ? parsed.winampMuted : false,
  };
}

function readPersistedClockFormat(): ClockFormat {
  if (typeof window === 'undefined') return '12h';
  try {
    const raw = window.localStorage.getItem(STORAGE_CLOCK_KEY);
    if (raw && VALID_CLOCK_FORMATS.has(raw)) {
      return raw as ClockFormat;
    }
  } catch {
    // Ignore storage errors.
  }
  return '12h';
}

interface PersistedTaskbar {
  taskbarEdge: TaskbarEdge;
  taskbarLocked: boolean;
  taskbarAutoHide: boolean;
  showQuickLaunch: boolean;
  showClock: boolean;
  trayExpanded: boolean;
  quickLaunchIds: AppId[];
}

function readPersistedTaskbar(): PersistedTaskbar {
  const parsed = readJsonStorage<PersistedTaskbar>(STORAGE_TASKBAR_KEY);
  return {
    taskbarEdge:
      parsed?.taskbarEdge && VALID_EDGES.has(parsed.taskbarEdge)
        ? parsed.taskbarEdge
        : 'bottom',
    taskbarLocked: typeof parsed?.taskbarLocked === 'boolean' ? parsed.taskbarLocked : true,
    taskbarAutoHide: typeof parsed?.taskbarAutoHide === 'boolean' ? parsed.taskbarAutoHide : false,
    showQuickLaunch: typeof parsed?.showQuickLaunch === 'boolean' ? parsed.showQuickLaunch : true,
    showClock: typeof parsed?.showClock === 'boolean' ? parsed.showClock : true,
    trayExpanded: typeof parsed?.trayExpanded === 'boolean' ? parsed.trayExpanded : true,
    quickLaunchIds:
      Array.isArray(parsed?.quickLaunchIds) && parsed.quickLaunchIds.every((id) => typeof id === 'string')
        ? (parsed.quickLaunchIds as AppId[])
        : [...DEFAULT_QUICK_LAUNCH_IDS],
  };
}

function applyThemeAttribute(theme: LunaTheme): void {
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.theme = theme;
  }
}

function applyCursorAttribute(cursorStyle: CursorStyle): void {
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.cursor = cursorStyle;
  }
}

interface PersistedExtSettings {
  computerName: string;
  defaultImageApp: DefaultImageApp;
  defaultTextApp: DefaultTextApp;
  reduceMotionOverride: boolean;
  highContrastMode: boolean;
  uiTextScale: UiTextScale;
}

function readPersistedExtSettings(): PersistedExtSettings {
  const parsed = readJsonStorage<Partial<PersistedExtSettings>>(STORAGE_EXT_SETTINGS_KEY);
  const validScale: UiTextScale =
    parsed?.uiTextScale === 90 ||
    parsed?.uiTextScale === 100 ||
    parsed?.uiTextScale === 110 ||
    parsed?.uiTextScale === 120
      ? parsed.uiTextScale
      : 100;
  return {
    computerName:
      typeof parsed?.computerName === 'string' && parsed.computerName.trim().length > 0
        ? parsed.computerName.trim().slice(0, 24)
        : DEFAULT_COMPUTER_NAME,
    defaultImageApp: parsed?.defaultImageApp === 'paint' ? 'paint' : 'photo-viewer',
    defaultTextApp: parsed?.defaultTextApp === 'wordpad' ? 'wordpad' : 'notepad',
    reduceMotionOverride: Boolean(parsed?.reduceMotionOverride),
    highContrastMode: Boolean(parsed?.highContrastMode),
    uiTextScale: validScale,
  };
}

function applyAccessibilityAttributes(
  reduceMotion: boolean,
  highContrast: boolean,
  uiTextScale: UiTextScale,
): void {
  if (typeof document === 'undefined') return;
  document.documentElement.dataset.reduceMotion = reduceMotion ? 'true' : 'false';
  document.documentElement.dataset.highContrast = highContrast ? 'true' : 'false';
  document.documentElement.style.fontSize = `${uiTextScale}%`;
}

export function applyTaskbarInsets(edge: TaskbarEdge, autoHide: boolean): void {
  if (typeof document === 'undefined') return;
  const style = document.documentElement.style;
  if (autoHide) {
    style.setProperty('--xp-inset-top', '0px');
    style.setProperty('--xp-inset-right', '0px');
    style.setProperty('--xp-inset-bottom', '0px');
    style.setProperty('--xp-inset-left', '0px');
    return;
  }

  style.setProperty('--xp-inset-top', edge === 'top' ? `${TASKBAR_HORIZONTAL_PX}px` : '0px');
  style.setProperty('--xp-inset-right', edge === 'right' ? `${TASKBAR_VERTICAL_PX}px` : '0px');
  style.setProperty('--xp-inset-bottom', edge === 'bottom' ? `${TASKBAR_HORIZONTAL_PX}px` : '0px');
  style.setProperty('--xp-inset-left', edge === 'left' ? `${TASKBAR_VERTICAL_PX}px` : '0px');
}

export interface SystemState {
  bootStage: BootStage;
  bootMode: BootMode;
  biosSettings: BiosSettings;
  activeUser: UserAccount;
  userProfiles: Record<UserAccount, UserVisualProfile>;
  adminGuardPrompt: { actionLabel: string } | null;
  theme: LunaTheme;
  wallpaper: WallpaperId;
  wallpaperPosition: WallpaperPosition;
  customWallpaperMeta: CustomWallpaperMeta | null;
  cursorStyle: CursorStyle;

  // Modals & Power states
  activeModal: SystemModalId;
  isStandingBy: boolean;
  isPoweredOff: boolean;

  // Screen Saver
  screenSaverType: ScreenSaverId;
  screenSaverWaitMinutes: number;
  screenSaverText: string;
  screenSaverActive: boolean;

  // 3-Channel Audio (volume/muted act as Master for backwards compatibility)
  muted: boolean;
  volume: number;
  systemVolume: number;
  systemMuted: boolean;
  winampVolume: number;
  winampMuted: boolean;

  // Network & Clock
  networkEnabled: boolean;
  networkConnectedAt: number;
  networkPacketsSent: number;
  networkPacketsReceived: number;
  clockFormat: ClockFormat;

  // Taskbar preferences
  taskbarEdge: TaskbarEdge;
  taskbarLocked: boolean;
  taskbarAutoHide: boolean;
  showQuickLaunch: boolean;
  showClock: boolean;
  trayExpanded: boolean;
  quickLaunchIds: AppId[];

  // Extended System, Defaults & Accessibility Settings
  computerName: string;
  defaultImageApp: DefaultImageApp;
  defaultTextApp: DefaultTextApp;
  reduceMotionOverride: boolean;
  highContrastMode: boolean;
  uiTextScale: UiTextScale;

  startMenuOpen: boolean;
  bsodActive: boolean;

  // Boot & BIOS actions
  setBootStage: (stage: BootStage) => void;
  setBootMode: (mode: BootMode) => void;
  setBiosSettings: (patch: Partial<BiosSettings>) => void;
  resetBiosDefaults: () => void;
  skipBoot: () => void;
  logIn: (user?: UserAccount, options?: { preserveTheme?: boolean }) => void;
  switchUser: (user: UserAccount) => void;
  logOut: () => void;
  openAdminGuard: (actionLabel: string) => void;
  dismissAdminGuard: () => void;

  // Power & Modal actions
  setActiveModal: (modal: SystemModalId) => void;
  setStandingBy: (standingBy: boolean) => void;
  setPoweredOff: (poweredOff: boolean) => void;

  // Appearance & Cursor actions
  setTheme: (theme: LunaTheme) => void;
  setWallpaper: (wallpaper: WallpaperId, meta?: CustomWallpaperMeta | null) => void;
  setRawWallpaperFile: (file: File | Blob, name?: string) => Promise<WallpaperId>;
  setWallpaperPosition: (position: WallpaperPosition) => void;
  hydrateWallpaper: () => Promise<void>;
  setCursorStyle: (cursorStyle: CursorStyle) => void;

  // Screen Saver actions
  setScreenSaverType: (type: ScreenSaverId) => void;
  setScreenSaverWaitMinutes: (minutes: number) => void;
  setScreenSaverText: (text: string) => void;
  setScreenSaverActive: (active: boolean) => void;

  // 3-Channel Audio actions
  toggleMute: () => void;
  setVolume: (volume: number) => void;
  setSystemVolume: (volume: number) => void;
  toggleSystemMute: () => void;
  setWinampVolume: (volume: number) => void;
  toggleWinampMute: () => void;

  // Network & Clock actions
  setNetworkEnabled: (enabled: boolean) => void;
  repairNetwork: () => void;
  tickNetworkPackets: (sentDelta?: number, receivedDelta?: number) => void;
  setClockFormat: (format: ClockFormat) => void;

  // Taskbar actions
  setTaskbarEdge: (edge: TaskbarEdge) => void;
  toggleTaskbarLocked: () => void;
  setTaskbarLocked: (locked: boolean) => void;
  setTaskbarAutoHide: (autoHide: boolean) => void;
  setShowQuickLaunch: (show: boolean) => void;
  setShowClock: (show: boolean) => void;
  toggleTrayExpanded: () => void;
  pinQuickLaunch: (appId: AppId) => void;
  unpinQuickLaunch: (appId: AppId) => void;
  reorderQuickLaunch: (fromAppId: AppId, toAppId: AppId) => void;

  setComputerName: (name: string) => void;
  setDefaultImageApp: (app: DefaultImageApp) => void;
  setDefaultTextApp: (app: DefaultTextApp) => void;
  setReduceMotionOverride: (enabled: boolean) => void;
  setHighContrastMode: (enabled: boolean) => void;
  setUiTextScale: (scale: UiTextScale) => void;

  setStartMenuOpen: (open: boolean) => void;
  toggleStartMenu: () => void;
  triggerBsod: () => void;
  dismissBsod: () => void;
  restoreDefaults: () => void;
}

const initialBios = readPersistedBios();
const initialTheme = readPersistedTheme(initialBios.defaultTheme);
const initialWallpaper = readPersistedWallpaper();
const initialWallpaperPosition = readPersistedWallpaperPosition();
const initialCursor = readPersistedCursor();
const initialScreenSaver = readPersistedScreenSaver();
const initialAudio = readPersistedAudio();
const initialClockFormat = readPersistedClockFormat();
const initialTaskbar = readPersistedTaskbar();
const initialExt = readPersistedExtSettings();
const initialUserProfiles = readPersistedUserProfiles();

applyThemeAttribute(initialTheme);
applyCursorAttribute(initialCursor);
applyTaskbarInsets(initialTaskbar.taskbarEdge, initialTaskbar.taskbarAutoHide);
applyAccessibilityAttributes(
  initialExt.reduceMotionOverride,
  initialExt.highContrastMode,
  initialExt.uiTextScale,
);

function persistExtSettings(state: SystemState): void {
  writeJsonStorage(STORAGE_EXT_SETTINGS_KEY, {
    computerName: state.computerName,
    defaultImageApp: state.defaultImageApp,
    defaultTextApp: state.defaultTextApp,
    reduceMotionOverride: state.reduceMotionOverride,
    highContrastMode: state.highContrastMode,
    uiTextScale: state.uiTextScale,
  });
}

function persistAudioState(state: SystemState): void {
  writeJsonStorage(STORAGE_AUDIO_KEY, {
    volume: state.volume,
    muted: state.muted,
    systemVolume: state.systemVolume,
    systemMuted: state.systemMuted,
    winampVolume: state.winampVolume,
    winampMuted: state.winampMuted,
  });
}

function persistScreenSaverState(state: SystemState): void {
  writeJsonStorage(STORAGE_SCREENSAVER_KEY, {
    screenSaverType: state.screenSaverType,
    screenSaverWaitMinutes: state.screenSaverWaitMinutes,
    screenSaverText: state.screenSaverText,
  });
}

function persistTaskbarState(state: SystemState): void {
  writeJsonStorage(STORAGE_TASKBAR_KEY, {
    taskbarEdge: state.taskbarEdge,
    taskbarLocked: state.taskbarLocked,
    taskbarAutoHide: state.taskbarAutoHide,
    showQuickLaunch: state.showQuickLaunch,
    showClock: state.showClock,
    trayExpanded: state.trayExpanded,
    quickLaunchIds: state.quickLaunchIds,
  });
}

const initialBootStage: BootStage = initialBios.quickBoot ? 'login' : 'bios';
const initialBootMode: BootMode = initialBios.bootPriority;

export const useSystemStore = create<SystemState>((set, get) => ({
  bootStage: initialBootStage,
  bootMode: initialBootMode,
  biosSettings: initialBios,
  activeUser: 'Recruiter',
  userProfiles: initialUserProfiles,
  adminGuardPrompt: null,
  theme: initialTheme,
  wallpaper: initialWallpaper,
  wallpaperPosition: initialWallpaperPosition,
  customWallpaperMeta: null,
  cursorStyle: initialCursor,

  activeModal: null,
  isStandingBy: false,
  isPoweredOff: false,

  computerName: initialExt.computerName,
  defaultImageApp: initialExt.defaultImageApp,
  defaultTextApp: initialExt.defaultTextApp,
  reduceMotionOverride: initialExt.reduceMotionOverride,
  highContrastMode: initialExt.highContrastMode,
  uiTextScale: initialExt.uiTextScale,

  screenSaverType: initialScreenSaver.screenSaverType,
  screenSaverWaitMinutes: initialScreenSaver.screenSaverWaitMinutes,
  screenSaverText: initialScreenSaver.screenSaverText,
  screenSaverActive: false,

  muted: initialAudio.muted,
  volume: initialAudio.volume,
  systemVolume: initialAudio.systemVolume,
  systemMuted: initialAudio.systemMuted,
  winampVolume: initialAudio.winampVolume,
  winampMuted: initialAudio.winampMuted,

  networkEnabled: true,
  networkConnectedAt: Date.now(),
  networkPacketsSent: 124,
  networkPacketsReceived: 386,
  clockFormat: initialClockFormat,

  taskbarEdge: initialTaskbar.taskbarEdge,
  taskbarLocked: initialTaskbar.taskbarLocked,
  taskbarAutoHide: initialTaskbar.taskbarAutoHide,
  showQuickLaunch: initialTaskbar.showQuickLaunch,
  showClock: initialTaskbar.showClock,
  trayExpanded: initialTaskbar.trayExpanded,
  quickLaunchIds: initialTaskbar.quickLaunchIds,

  startMenuOpen: false,
  bsodActive: false,

  setBootStage: (bootStage) => set({ bootStage }),

  setBootMode: (bootMode) => set({ bootMode }),

  setBiosSettings: (patch) => {
    const next: BiosSettings = {
      ...get().biosSettings,
      ...patch,
    };
    writeJsonStorage(STORAGE_BIOS_KEY, next);
    set({ biosSettings: next });
  },

  resetBiosDefaults: () => {
    const defaults: BiosSettings = { ...DEFAULT_BIOS_SETTINGS };
    writeJsonStorage(STORAGE_BIOS_KEY, defaults);
    set({ biosSettings: defaults });
  },

  skipBoot: () =>
    set({
      bootStage: 'desktop',
      startMenuOpen: false,
      activeModal: null,
      isStandingBy: false,
      isPoweredOff: false,
    }),

  logIn: (user = 'Recruiter', options) => {
    const state = get();
    const targetProfile = state.userProfiles[user] ?? DEFAULT_USER_PROFILES[user];
    const nextTheme = options?.preserveTheme ? state.theme : targetProfile.theme;
    const isCustomWallpaper = !PRESET_WALLPAPERS.has(state.wallpaper);
    const nextWallpaper: WallpaperId =
      user === 'Recruiter' && isCustomWallpaper ? state.wallpaper : targetProfile.wallpaper;

    applyThemeAttribute(nextTheme);
    set({
      activeUser: user,
      theme: nextTheme,
      wallpaper: nextWallpaper,
      wallpaperPosition: targetProfile.wallpaperPosition,
      bootStage: 'desktop',
      startMenuOpen: false,
      activeModal: null,
      adminGuardPrompt: null,
      isStandingBy: false,
      isPoweredOff: false,
    });
  },

  switchUser: (user) => {
    const state = get();
    if (state.activeUser === user && state.bootStage === 'desktop') {
      set({ startMenuOpen: false, adminGuardPrompt: null });
      return;
    }
    const targetProfile = state.userProfiles[user] ?? DEFAULT_USER_PROFILES[user];
    applyThemeAttribute(targetProfile.theme);
    set({
      activeUser: user,
      theme: targetProfile.theme,
      wallpaper: targetProfile.wallpaper,
      wallpaperPosition: targetProfile.wallpaperPosition,
      customWallpaperMeta: null,
      bootStage: 'desktop',
      startMenuOpen: false,
      activeModal: null,
      adminGuardPrompt: null,
      screenSaverActive: false,
    });
  },

  logOut: () =>
    set({
      bootStage: 'login',
      startMenuOpen: false,
      activeModal: null,
      adminGuardPrompt: null,
      screenSaverActive: false,
    }),

  openAdminGuard: (actionLabel) =>
    set({
      adminGuardPrompt: { actionLabel },
      startMenuOpen: false,
    }),

  dismissAdminGuard: () => set({ adminGuardPrompt: null }),

  setActiveModal: (activeModal) =>
    set({
      activeModal,
      startMenuOpen: false,
    }),

  setStandingBy: (isStandingBy) =>
    set({
      isStandingBy,
      activeModal: isStandingBy ? null : get().activeModal,
      startMenuOpen: false,
      screenSaverActive: false,
    }),

  setPoweredOff: (isPoweredOff) =>
    set({
      isPoweredOff,
      activeModal: isPoweredOff ? null : get().activeModal,
      startMenuOpen: false,
      screenSaverActive: false,
    }),

  setTheme: (theme) => {
    applyThemeAttribute(theme);
    const state = get();
    const updatedProfiles: Record<UserAccount, UserVisualProfile> = {
      ...state.userProfiles,
      [state.activeUser]: {
        ...state.userProfiles[state.activeUser],
        theme,
      },
    };
    writeJsonStorage(STORAGE_USER_PROFILES_KEY, updatedProfiles);
    try {
      window.localStorage.setItem(STORAGE_THEME_KEY, theme);
    } catch {
      // Ignore storage quota or access errors.
    }
    set({ theme, userProfiles: updatedProfiles });
  },

  setWallpaper: (wallpaper, meta = null) => {
    if (PRESET_WALLPAPERS.has(wallpaper)) {
      revokeActiveBlobUrl();
      void clearRawWallpaper();
      const state = get();
      const updatedProfiles: Record<UserAccount, UserVisualProfile> = {
        ...state.userProfiles,
        [state.activeUser]: {
          ...state.userProfiles[state.activeUser],
          wallpaper: wallpaper as PresetWallpaperId,
        },
      };
      writeJsonStorage(STORAGE_USER_PROFILES_KEY, updatedProfiles);
      try {
        window.localStorage.setItem(STORAGE_WALLPAPER_KEY, wallpaper);
      } catch {
        // Ignore storage errors.
      }
      set({ wallpaper, customWallpaperMeta: null, userProfiles: updatedProfiles });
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

  setCursorStyle: (cursorStyle) => {
    applyCursorAttribute(cursorStyle);
    try {
      window.localStorage.setItem(STORAGE_CURSOR_KEY, cursorStyle);
    } catch {
      // Ignore storage errors.
    }
    set({ cursorStyle });
  },

  setScreenSaverType: (screenSaverType) => {
    set({ screenSaverType });
    persistScreenSaverState(get());
  },

  setScreenSaverWaitMinutes: (minutes) => {
    set({ screenSaverWaitMinutes: clampWaitMinutes(minutes) });
    persistScreenSaverState(get());
  },

  setScreenSaverText: (screenSaverText) => {
    set({ screenSaverText });
    persistScreenSaverState(get());
  },

  setScreenSaverActive: (screenSaverActive) => set({ screenSaverActive }),

  toggleMute: () => {
    set((state) => ({ muted: !state.muted }));
    persistAudioState(get());
  },

  setVolume: (volume) => {
    const clamped = clampUnit(volume, 0.45);
    set({
      volume: clamped,
      muted: clamped <= 0,
    });
    persistAudioState(get());
  },

  setSystemVolume: (volume) => {
    const clamped = clampUnit(volume, 0.85);
    set({
      systemVolume: clamped,
      systemMuted: clamped <= 0,
    });
    persistAudioState(get());
  },

  toggleSystemMute: () => {
    set((state) => ({ systemMuted: !state.systemMuted }));
    persistAudioState(get());
  },

  setWinampVolume: (volume) => {
    const clamped = clampUnit(volume, 0.75);
    set({
      winampVolume: clamped,
      winampMuted: clamped <= 0,
    });
    persistAudioState(get());
  },

  toggleWinampMute: () => {
    set((state) => ({ winampMuted: !state.winampMuted }));
    persistAudioState(get());
  },

  setNetworkEnabled: (enabled) =>
    set((state) => ({
      networkEnabled: enabled,
      networkConnectedAt: enabled ? Date.now() : state.networkConnectedAt,
    })),

  repairNetwork: () =>
    set((state) => ({
      networkEnabled: true,
      networkConnectedAt: Date.now(),
      networkPacketsSent: state.networkPacketsSent + 12,
      networkPacketsReceived: state.networkPacketsReceived + 28,
    })),

  tickNetworkPackets: (sentDelta = 2, receivedDelta = 5) =>
    set((state) => {
      if (!state.networkEnabled) return state;
      return {
        networkPacketsSent: state.networkPacketsSent + sentDelta,
        networkPacketsReceived: state.networkPacketsReceived + receivedDelta,
      };
    }),

  setClockFormat: (clockFormat) => {
    try {
      window.localStorage.setItem(STORAGE_CLOCK_KEY, clockFormat);
    } catch {
      // Ignore storage errors.
    }
    set({ clockFormat });
  },

  setTaskbarEdge: (taskbarEdge) => {
    applyTaskbarInsets(taskbarEdge, get().taskbarAutoHide);
    set({ taskbarEdge });
    persistTaskbarState(get());
  },

  toggleTaskbarLocked: () => {
    set((state) => ({ taskbarLocked: !state.taskbarLocked }));
    persistTaskbarState(get());
  },

  setTaskbarLocked: (taskbarLocked) => {
    set({ taskbarLocked });
    persistTaskbarState(get());
  },

  setTaskbarAutoHide: (taskbarAutoHide) => {
    applyTaskbarInsets(get().taskbarEdge, taskbarAutoHide);
    set({ taskbarAutoHide });
    persistTaskbarState(get());
  },

  setShowQuickLaunch: (showQuickLaunch) => {
    set({ showQuickLaunch });
    persistTaskbarState(get());
  },

  setShowClock: (showClock) => {
    set({ showClock });
    persistTaskbarState(get());
  },

  toggleTrayExpanded: () => {
    set((state) => ({ trayExpanded: !state.trayExpanded }));
    persistTaskbarState(get());
  },

  pinQuickLaunch: (appId) => {
    set((state) => {
      if (state.quickLaunchIds.includes(appId)) return state;
      return { quickLaunchIds: [...state.quickLaunchIds, appId] };
    });
    persistTaskbarState(get());
  },

  unpinQuickLaunch: (appId) => {
    set((state) => ({
      quickLaunchIds: state.quickLaunchIds.filter((id) => id !== appId),
    }));
    persistTaskbarState(get());
  },

  reorderQuickLaunch: (fromAppId, toAppId) => {
    if (fromAppId === toAppId) return;
    set((state) => {
      const list = [...state.quickLaunchIds];
      const fromIndex = list.indexOf(fromAppId);
      const toIndex = list.indexOf(toAppId);
      if (fromIndex === -1 || toIndex === -1) return state;
      const [moved] = list.splice(fromIndex, 1);
      list.splice(toIndex, 0, moved);
      return { quickLaunchIds: list };
    });
    persistTaskbarState(get());
  },

  setComputerName: (name) => {
    const cleaned = name.trim().replace(/[^a-zA-Z0-9-_ ]/g, '').slice(0, 24);
    if (!cleaned) return;
    set({ computerName: cleaned });
    persistExtSettings(get());
  },

  setDefaultImageApp: (defaultImageApp) => {
    set({ defaultImageApp });
    persistExtSettings(get());
  },

  setDefaultTextApp: (defaultTextApp) => {
    set({ defaultTextApp });
    persistExtSettings(get());
  },

  setReduceMotionOverride: (reduceMotionOverride) => {
    set({ reduceMotionOverride });
    const next = get();
    applyAccessibilityAttributes(next.reduceMotionOverride, next.highContrastMode, next.uiTextScale);
    persistExtSettings(next);
  },

  setHighContrastMode: (highContrastMode) => {
    set({ highContrastMode });
    const next = get();
    applyAccessibilityAttributes(next.reduceMotionOverride, next.highContrastMode, next.uiTextScale);
    persistExtSettings(next);
  },

  setUiTextScale: (uiTextScale) => {
    set({ uiTextScale });
    const next = get();
    applyAccessibilityAttributes(next.reduceMotionOverride, next.highContrastMode, next.uiTextScale);
    persistExtSettings(next);
  },

  setStartMenuOpen: (startMenuOpen) => set({ startMenuOpen }),

  toggleStartMenu: () => set((state) => ({ startMenuOpen: !state.startMenuOpen })),

  triggerBsod: () => set({ bsodActive: true, startMenuOpen: false, activeModal: null }),

  dismissBsod: () => set({ bsodActive: false }),

  restoreDefaults: () => {
    applyThemeAttribute('luna-blue');
    applyCursorAttribute('xp');
    applyTaskbarInsets('bottom', false);
    applyAccessibilityAttributes(false, false, 100);
    revokeActiveBlobUrl();
    void clearRawWallpaper();
    try {
      window.localStorage.removeItem(STORAGE_THEME_KEY);
      window.localStorage.removeItem(STORAGE_WALLPAPER_KEY);
      window.localStorage.removeItem(STORAGE_WALLPAPER_POS_KEY);
      window.localStorage.removeItem(STORAGE_BIOS_KEY);
      window.localStorage.removeItem(STORAGE_CURSOR_KEY);
      window.localStorage.removeItem(STORAGE_SCREENSAVER_KEY);
      window.localStorage.removeItem(STORAGE_AUDIO_KEY);
      window.localStorage.removeItem(STORAGE_CLOCK_KEY);
      window.localStorage.removeItem(STORAGE_TASKBAR_KEY);
      window.localStorage.removeItem(STORAGE_EXT_SETTINGS_KEY);
      window.localStorage.removeItem(STORAGE_USER_PROFILES_KEY);
    } catch {
      // Ignore storage errors.
    }
    set({
      bootMode: 'normal',
      biosSettings: { ...DEFAULT_BIOS_SETTINGS },
      userProfiles: { ...DEFAULT_USER_PROFILES },
      adminGuardPrompt: null,
      theme: 'luna-blue',
      wallpaper: 'bliss',
      wallpaperPosition: 'fill',
      customWallpaperMeta: null,
      cursorStyle: 'xp',
      computerName: DEFAULT_COMPUTER_NAME,
      defaultImageApp: 'photo-viewer',
      defaultTextApp: 'notepad',
      reduceMotionOverride: false,
      highContrastMode: false,
      uiTextScale: 100,
      activeModal: null,
      isStandingBy: false,
      isPoweredOff: false,
      screenSaverType: 'starfield',
      screenSaverWaitMinutes: 5,
      screenSaverText: 'Windows XP Portfolio',
      screenSaverActive: false,
      muted: false,
      volume: 0.45,
      systemVolume: 0.85,
      systemMuted: false,
      winampVolume: 0.75,
      winampMuted: false,
      networkEnabled: true,
      networkConnectedAt: Date.now(),
      networkPacketsSent: 124,
      networkPacketsReceived: 386,
      clockFormat: '12h',
      taskbarEdge: 'bottom',
      taskbarLocked: true,
      taskbarAutoHide: false,
      showQuickLaunch: true,
      showClock: true,
      trayExpanded: true,
      quickLaunchIds: [...DEFAULT_QUICK_LAUNCH_IDS],
      startMenuOpen: false,
      bsodActive: false,
    });
  },
}));
