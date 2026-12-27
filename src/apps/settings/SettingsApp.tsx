import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { AppComponentProps } from '@/apps/registryComponents';
import { XpIcon, type XpIconName } from '@/components/icons/XpIcons';
import { retroAudio } from '@/core/audio/retroAudio';
import { useGithubStatsStore } from '@/core/github/githubSync';
import { APP_REGISTRY } from '@/core/registry';
import { PORTFOLIO } from '@/data/portfolio';
import { useDesktopStore } from '@/stores/useDesktopStore';
import { useSystemStore } from '@/stores/useSystemStore';
import {
  useVfsStore,
  VFS_DESKTOP_PATH,
  VFS_DOCUMENTS_PATH,
  VFS_PICTURES_PATH,
  VFS_PROJECTS_PATH,
  VFS_RECYCLE_PATH,
} from '@/stores/useVfsStore';
import { useWindowStore } from '@/stores/useWindowStore';
import type {
  BootMode,
  LunaTheme,
  PresetWallpaperId,
  ScreenSaverId,
  TaskbarEdge,
  UiTextScale,
  WallpaperPosition,
} from '@/types/os';
import {
  buildDeviceSpecsClipboardText,
  estimateBrowserStorage,
  formatBytes,
  probeHardwareSpecs,
  type BrowserStorageEstimate,
} from './hardwareTelemetry';

export type SettingsCategoryId =
  | 'system'
  | 'personalization'
  | 'apps'
  | 'network'
  | 'time'
  | 'accounts'
  | 'accessibility'
  | 'privacy'
  | 'about';

interface CategoryMeta {
  id: SettingsCategoryId;
  label: string;
  subtitle: string;
  icon: XpIconName;
  keywords: string[];
}

const CATEGORIES: ReadonlyArray<CategoryMeta> = [
  {
    id: 'system',
    label: 'System',
    subtitle: 'Display, sound, power, taskbar, BIOS boot',
    icon: 'my-computer',
    keywords: ['display', 'sound', 'audio', 'volume', 'power', 'sleep', 'screensaver', 'taskbar', 'bios', 'boot', 'multitasking'],
  },
  {
    id: 'personalization',
    label: 'Personalization',
    subtitle: 'Luna themes, raw wallpaper, cursors, desktop',
    icon: 'display-properties',
    keywords: ['theme', 'luna', 'olive', 'silver', 'wallpaper', 'background', 'cursor', 'pointer', 'desktop', 'grid'],
  },
  {
    id: 'apps',
    label: 'Apps & Defaults',
    subtitle: 'Default image/text apps and installed software',
    icon: 'folder',
    keywords: ['apps', 'software', 'defaults', 'photo viewer', 'paint', 'notepad', 'wordpad', 'winamp', 'ie6', 'running'],
  },
  {
    id: 'network',
    label: 'Network & Internet',
    subtitle: 'Adapter status, packets, repair, GitHub sync',
    icon: 'network',
    keywords: ['network', 'internet', 'wifi', 'lan', 'online', 'offline', 'repair', 'github', 'sync'],
  },
  {
    id: 'time',
    label: 'Time & Language',
    subtitle: 'Clock format, time zone, taskbar clock',
    icon: 'clock-calendar',
    keywords: ['time', 'date', 'clock', '12h', '24h', 'timezone', 'language'],
  },
  {
    id: 'accounts',
    label: 'Accounts',
    subtitle: 'Active session, switch user, owner profile',
    icon: 'user-recruiter',
    keywords: ['account', 'user', 'recruiter', 'guest', 'login', 'log off', 'switch', 'profile'],
  },
  {
    id: 'accessibility',
    label: 'Accessibility',
    subtitle: 'Reduce motion, high contrast, text scale',
    icon: 'info',
    keywords: ['accessibility', 'motion', 'contrast', 'zoom', 'font', 'scale', 'cursor', 'a11y'],
  },
  {
    id: 'privacy',
    label: 'Privacy & Storage',
    subtitle: 'C:\\ drive usage, browser data, factory reset',
    icon: 'recycle-bin',
    keywords: ['storage', 'disk', 'vfs', 'indexeddb', 'privacy', 'history', 'cache', 'clear', 'reset', 'factory'],
  },
  {
    id: 'about',
    label: 'About',
    subtitle: 'Device specs, GPU/CPU, rename PC, Windows info',
    icon: 'about-me',
    keywords: ['about', 'specs', 'device', 'cpu', 'ram', 'gpu', 'hardware', 'rename', 'version', 'build', 'windows'],
  },
];

const THEME_CARDS: ReadonlyArray<{ id: LunaTheme; label: string; accent: string; bar: string }> = [
  { id: 'luna-blue', label: 'Luna Blue (Default)', accent: '#0054E3', bar: 'linear-gradient(90deg, #0054E3, #3D95FF)' },
  { id: 'olive-green', label: 'Olive Green', accent: '#6E8243', bar: 'linear-gradient(90deg, #566832, #A5BD68)' },
  { id: 'silver', label: 'Metallic Silver', accent: '#7C7F8D', bar: 'linear-gradient(90deg, #7C7F8D, #C7C9D3)' },
];

const PRESET_WALLPAPERS: ReadonlyArray<{ id: PresetWallpaperId; label: string; swatch: string }> = [
  { id: 'bliss', label: 'Bliss Meadow', swatch: 'linear-gradient(180deg, #3B8AE8 0%, #7CC2F7 52%, #52B030 53%, #2E7D17 100%)' },
  { id: 'autumn', label: 'Autumn Hills', swatch: 'linear-gradient(180deg, #D9863B 0%, #F5C378 52%, #9B431E 53%, #5E2610 100%)' },
  { id: 'starry', label: 'Starry Night', swatch: 'linear-gradient(180deg, #0D1633 0%, #1F356E 60%, #132245 100%)' },
  { id: 'teal', label: 'Classic Teal', swatch: '#008080' },
];

function resolveInitialCategory(rawTab: unknown): SettingsCategoryId {
  if (typeof rawTab === 'string') {
    const lower = rawTab.toLowerCase();
    const matched = CATEGORIES.find((c) => c.id === lower);
    if (matched) return matched.id;
  }
  return 'system';
}

export function SettingsApp({ window: win }: AppComponentProps): React.ReactElement {
  const [activeCategory, setActiveCategory] = useState<SettingsCategoryId>(() =>
    resolveInitialCategory(win.params?.tab),
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [appFilter, setAppFilter] = useState('');
  const [nowDate, setNowDate] = useState<Date>(() => new Date());
  const [storageEstimate, setStorageEstimate] = useState<BrowserStorageEstimate | null>(null);
  const [editingPcName, setEditingPcName] = useState(false);
  const [pcNameDraft, setPcNameDraft] = useState('');
  const [copiedSpecs, setCopiedSpecs] = useState(false);
  const [confirmFactoryReset, setConfirmFactoryReset] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const wallpaperInputRef = useRef<HTMLInputElement | null>(null);

  // System store bindings
  const computerName = useSystemStore((s) => s.computerName);
  const setComputerName = useSystemStore((s) => s.setComputerName);
  const activeUser = useSystemStore((s) => s.activeUser);
  const switchUser = useSystemStore((s) => s.switchUser);
  const openAdminGuard = useSystemStore((s) => s.openAdminGuard);
  const isGuest = activeUser === 'Guest';
  const theme = useSystemStore((s) => s.theme);
  const setTheme = useSystemStore((s) => s.setTheme);
  const wallpaper = useSystemStore((s) => s.wallpaper);
  const setWallpaper = useSystemStore((s) => s.setWallpaper);
  const setRawWallpaperFile = useSystemStore((s) => s.setRawWallpaperFile);
  const wallpaperPosition = useSystemStore((s) => s.wallpaperPosition);
  const setWallpaperPosition = useSystemStore((s) => s.setWallpaperPosition);
  const customWallpaperMeta = useSystemStore((s) => s.customWallpaperMeta);
  const cursorStyle = useSystemStore((s) => s.cursorStyle);
  const setCursorStyle = useSystemStore((s) => s.setCursorStyle);

  const volume = useSystemStore((s) => s.volume);
  const muted = useSystemStore((s) => s.muted);
  const setVolume = useSystemStore((s) => s.setVolume);
  const toggleMute = useSystemStore((s) => s.toggleMute);
  const systemVolume = useSystemStore((s) => s.systemVolume);
  const systemMuted = useSystemStore((s) => s.systemMuted);
  const setSystemVolume = useSystemStore((s) => s.setSystemVolume);
  const toggleSystemMute = useSystemStore((s) => s.toggleSystemMute);
  const winampVolume = useSystemStore((s) => s.winampVolume);
  const winampMuted = useSystemStore((s) => s.winampMuted);
  const setWinampVolume = useSystemStore((s) => s.setWinampVolume);
  const toggleWinampMute = useSystemStore((s) => s.toggleWinampMute);

  const screenSaverType = useSystemStore((s) => s.screenSaverType);
  const setScreenSaverType = useSystemStore((s) => s.setScreenSaverType);
  const screenSaverWaitMinutes = useSystemStore((s) => s.screenSaverWaitMinutes);
  const setScreenSaverWaitMinutes = useSystemStore((s) => s.setScreenSaverWaitMinutes);
  const setScreenSaverActive = useSystemStore((s) => s.setScreenSaverActive);

  const taskbarEdge = useSystemStore((s) => s.taskbarEdge);
  const setTaskbarEdge = useSystemStore((s) => s.setTaskbarEdge);
  const taskbarLocked = useSystemStore((s) => s.taskbarLocked);
  const setTaskbarLocked = useSystemStore((s) => s.setTaskbarLocked);
  const taskbarAutoHide = useSystemStore((s) => s.taskbarAutoHide);
  const setTaskbarAutoHide = useSystemStore((s) => s.setTaskbarAutoHide);
  const showQuickLaunch = useSystemStore((s) => s.showQuickLaunch);
  const setShowQuickLaunch = useSystemStore((s) => s.setShowQuickLaunch);
  const showClock = useSystemStore((s) => s.showClock);
  const setShowClock = useSystemStore((s) => s.setShowClock);
  const clockFormat = useSystemStore((s) => s.clockFormat);
  const setClockFormat = useSystemStore((s) => s.setClockFormat);

  const biosSettings = useSystemStore((s) => s.biosSettings);
  const setBiosSettings = useSystemStore((s) => s.setBiosSettings);
  const setBootStage = useSystemStore((s) => s.setBootStage);
  const setActiveModal = useSystemStore((s) => s.setActiveModal);

  const networkEnabled = useSystemStore((s) => s.networkEnabled);
  const setNetworkEnabled = useSystemStore((s) => s.setNetworkEnabled);
  const repairNetwork = useSystemStore((s) => s.repairNetwork);
  const packetsSent = useSystemStore((s) => s.networkPacketsSent);
  const packetsReceived = useSystemStore((s) => s.networkPacketsReceived);

  const defaultImageApp = useSystemStore((s) => s.defaultImageApp);
  const setDefaultImageApp = useSystemStore((s) => s.setDefaultImageApp);
  const defaultTextApp = useSystemStore((s) => s.defaultTextApp);
  const setDefaultTextApp = useSystemStore((s) => s.setDefaultTextApp);
  const reduceMotionOverride = useSystemStore((s) => s.reduceMotionOverride);
  const setReduceMotionOverride = useSystemStore((s) => s.setReduceMotionOverride);
  const highContrastMode = useSystemStore((s) => s.highContrastMode);
  const setHighContrastMode = useSystemStore((s) => s.setHighContrastMode);
  const uiTextScale = useSystemStore((s) => s.uiTextScale);
  const setUiTextScale = useSystemStore((s) => s.setUiTextScale);
  const restoreDefaults = useSystemStore((s) => s.restoreDefaults);

  const alignToGrid = useDesktopStore((s) => s.alignToGrid);
  const toggleAlignToGrid = useDesktopStore((s) => s.toggleAlignToGrid);

  const nodes = useVfsStore((s) => s.nodes);
  const emptyRecycleBin = useVfsStore((s) => s.emptyRecycleBin);
  const resetVfs = useVfsStore((s) => s.resetVfs);

  const windows = useWindowStore((s) => s.windows);
  const openApp = useWindowStore((s) => s.openApp);
  const closeWindow = useWindowStore((s) => s.closeWindow);
  const updateWindowTitle = useWindowStore((s) => s.updateWindowTitle);

  const ghUser = useGithubStatsStore((s) => s.user);
  const ghStatus = useGithubStatsStore((s) => s.status);
  const syncGithubStats = useGithubStatsStore((s) => s.syncGithubStats);

  const hardware = useMemo(() => probeHardwareSpecs(), []);
  const allApps = useMemo(() => Object.values(APP_REGISTRY), []);

  const showToast = useCallback((message: string) => {
    setToastMsg(message);
    window.setTimeout(() => {
      setToastMsg((prev) => (prev === message ? null : prev));
    }, 2600);
  }, []);

  useEffect(() => {
    const meta = CATEGORIES.find((c) => c.id === activeCategory);
    updateWindowTitle(win.id, meta ? `Settings - ${meta.label}` : 'Windows Settings');
  }, [activeCategory, updateWindowTitle, win.id]);

  useEffect(() => {
    const timer = window.setInterval(() => setNowDate(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    void estimateBrowserStorage().then((est) => setStorageEstimate(est));
  }, [activeCategory, nodes]);

  const filteredCategories = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return CATEGORIES;
    return CATEGORIES.filter(
      (cat) =>
        cat.label.toLowerCase().includes(q) ||
        cat.subtitle.toLowerCase().includes(q) ||
        cat.keywords.some((kw) => kw.includes(q)),
    );
  }, [searchQuery]);

  // Storage C:\ real breakdown
  const vfsStorageBreakdown = useMemo(() => {
    const buckets: Array<{ label: string; path: string; files: number; bytes: number }> = [
      { label: 'Desktop', path: VFS_DESKTOP_PATH, files: 0, bytes: 0 },
      { label: 'My Documents', path: VFS_DOCUMENTS_PATH, files: 0, bytes: 0 },
      { label: 'Projects', path: VFS_PROJECTS_PATH, files: 0, bytes: 0 },
      { label: 'My Pictures', path: VFS_PICTURES_PATH, files: 0, bytes: 0 },
      { label: 'Recycle Bin', path: VFS_RECYCLE_PATH, files: 0, bytes: 0 },
    ];
    let totalFiles = 0;
    let totalBytes = 0;

    for (const node of Object.values(nodes)) {
      if (node.type !== 'file') continue;
      const sz = node.content ? node.content.length : 0;
      totalFiles += 1;
      totalBytes += sz;
      const bucket = buckets.find(
        (b) => node.path.startsWith(`${b.path}/`) || node.parentPath === b.path,
      );
      if (bucket) {
        bucket.files += 1;
        bucket.bytes += sz;
      }
    }

    const wallpaperBytes = customWallpaperMeta?.sizeBytes ?? 0;
    return {
      buckets,
      totalFiles,
      totalBytes: totalBytes + wallpaperBytes,
      wallpaperBytes,
    };
  }, [customWallpaperMeta?.sizeBytes, nodes]);

  const handleUploadWallpaper = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    try {
      await setRawWallpaperFile(file, file.name);
      retroAudio.playClick();
      showToast(`Applied lossless wallpaper "${file.name}"`);
    } catch {
      retroAudio.playError();
      showToast('Failed to load wallpaper file.');
    }
  };

  const handleCopyDeviceSpecs = async () => {
    const text = buildDeviceSpecsClipboardText(
      computerName,
      `${PORTFOLIO.profile.fullName} (@Levertize)`,
      hardware,
      allApps.length,
    );
    try {
      await navigator.clipboard.writeText(text);
      retroAudio.playClick();
      setCopiedSpecs(true);
      showToast('Copied device & Windows specs to clipboard');
      window.setTimeout(() => setCopiedSpecs(false), 2000);
    } catch {
      retroAudio.playError();
      showToast('Clipboard blocked by browser permissions');
    }
  };

  const guardAdminAction = useCallback(
    (actionLabel: string, onAllowed: () => void) => {
      if (isGuest) {
        retroAudio.playError();
        openAdminGuard(actionLabel);
        return;
      }
      onAllowed();
    },
    [isGuest, openAdminGuard],
  );

  const handleClearStorageKey = (key: string, label: string) => {
    guardAdminAction(`Clear ${label}`, () => {
      try {
        window.localStorage.removeItem(key);
        retroAudio.playClick();
        showToast(`Cleared ${label}`);
      } catch {
        retroAudio.playError();
      }
    });
  };

  const handleSavePcName = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pcNameDraft.trim()) {
      retroAudio.playError();
      return;
    }
    setComputerName(pcNameDraft);
    setEditingPcName(false);
    retroAudio.playClick();
    showToast(`Renamed PC to ${pcNameDraft.trim().slice(0, 24)}`);
  };

  const isHostOnline = typeof navigator === 'undefined' ? true : navigator.onLine;
  const activeMeta = CATEGORIES.find((c) => c.id === activeCategory) ?? CATEGORIES[0];

  return (
    <div className="flex h-full w-full flex-col bg-[var(--xp-surface)] text-[var(--xp-ink)] select-none">
      <input
        ref={wallpaperInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          void handleUploadWallpaper(e.target.files);
          e.target.value = '';
        }}
      />

      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Left Hybrid XP Settings Sidebar */}
        <aside
          aria-label="Settings Categories"
          className="xp-scrollbar flex w-[216px] shrink-0 flex-col border-r border-[var(--xp-bevel-shadow)] bg-[#EAE7D7] p-2.5"
        >
          {/* Active Account Mini-Header */}
          <button
            type="button"
            onClick={() => {
              retroAudio.playClick();
              setActiveCategory('accounts');
            }}
            className="mb-2.5 flex cursor-pointer items-center gap-2.5 rounded-[3px] border border-[#C5C1B0] bg-[#F7F5EC] p-2 text-left hover:bg-white"
          >
            <XpIcon
              name={activeUser === 'Recruiter' ? 'user-recruiter' : 'user-guest'}
              size={30}
              className="shrink-0"
            />
            <div className="min-w-0">
              <div className="truncate text-[12px] font-bold text-[#191B24]">{activeUser}</div>
              <div className="truncate text-[10px] text-[#5B6070]">{computerName}</div>
            </div>
          </button>

          {/* Live Category Search */}
          <div className="mb-2.5 flex items-center border border-[var(--xp-input-border)] bg-white px-1.5">
            <XpIcon name="search" size={13} className="mr-1 shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Find a setting..."
              aria-label="Find a setting"
              className="w-full border-0 bg-transparent py-1 text-[11px] text-[#191B24] focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearchQuery('')}
                className="cursor-pointer border-0 bg-transparent px-1 text-[10px] text-[#5B6070] hover:text-[#191B24]"
              >
                X
              </button>
            )}
          </div>

          {/* 9 Category Navigation Buttons */}
          <nav className="flex-1 space-y-0.5 overflow-y-auto">
            {filteredCategories.length === 0 ? (
              <div className="px-2 py-3 text-[11px] text-[#5B6070]">
                No setting matches &ldquo;{searchQuery}&rdquo;.
              </div>
            ) : (
              filteredCategories.map((cat) => {
                const selected = cat.id === activeCategory;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    aria-current={selected ? 'page' : undefined}
                    onClick={() => {
                      retroAudio.playClick();
                      setActiveCategory(cat.id);
                    }}
                    className={`flex w-full cursor-pointer items-center gap-2 rounded-[3px] px-2 py-1.5 text-left text-[12px] transition-colors ${
                      selected
                        ? 'bg-[var(--xp-selection-bg)] font-bold text-[var(--xp-selection-text)]'
                        : 'text-[#191B24] hover:bg-[#DDD9C7]'
                    }`}
                  >
                    <XpIcon name={cat.icon} size={17} className="shrink-0" />
                    <span className="truncate">{cat.label}</span>
                  </button>
                );
              })
            )}
          </nav>

          {/* Footer Version Tag */}
          <div className="mt-2 border-t border-[#C8C4B4] pt-2 text-[10px] text-[#5B6070]">
            Windows XP Portfolio v2.4 ({allApps.length} apps)
          </div>
        </aside>

        {/* Right Scrollable Settings Detail Pane */}
        <main className="xp-scrollbar min-h-0 min-w-0 flex-1 overflow-y-auto bg-[#F7F6F0] p-4 sm:p-5">
          {/* Section Header */}
          <header className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#D4D0C8] pb-2.5">
            <div className="flex items-center gap-2.5">
              <XpIcon name={activeMeta.icon} size={26} className="shrink-0" />
              <div>
                <h1
                  className="m-0 text-[18px] font-bold leading-tight text-[#003399]"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  {activeMeta.label}
                </h1>
                <p className="m-0 text-[11px] text-[#5B6070]">{activeMeta.subtitle}</p>
              </div>
            </div>

            {toastMsg && (
              <span
                role="status"
                className="rounded-[2px] border border-[#003399] bg-[#FFFFE1] px-2.5 py-1 text-[11px] font-bold text-[#191B24]"
              >
                {toastMsg}
              </span>
            )}
          </header>

          {/* 1. SYSTEM */}
          {activeCategory === 'system' && (
            <div className="space-y-4 text-[12px]">
              {/* Display Summary Card */}
              <section className="rounded-[3px] border border-[#D4D0C8] bg-white p-3.5">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="m-0 text-[13px] font-bold text-[#003399]">Display &amp; Monitor</h2>
                    <p className="m-0 text-[11px] text-[#5B6070]">
                      Host screen: {hardware.displaySummary} | Active viewport: {hardware.viewportSummary}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openApp('display-properties')}
                    className="xp-button"
                  >
                    Open Display Properties...
                  </button>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-[11px]">
                  <span className="border border-[#C4D3E8] bg-[#EEF4FC] px-2 py-0.5 text-[#003399]">
                    GPU: {hardware.gpuRenderer}
                  </span>
                  <span className="border border-[#D4D0C8] bg-[#FAF9F5] px-2 py-0.5">
                    Theme: {theme}
                  </span>
                </div>
              </section>

              {/* Sound 3-Channel Mixer */}
              <section className="rounded-[3px] border border-[#D4D0C8] bg-white p-3.5">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="m-0 text-[13px] font-bold text-[#003399]">Sound (3-Channel Mixer)</h2>
                    <p className="m-0 text-[11px] text-[#5B6070]">
                      Controls live Web Audio output across System chimes and Winamp 2.91 K-ON! Player.
                    </p>
                  </div>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        retroAudio.playDing();
                        showToast('Played Windows XP system chime');
                      }}
                      className="xp-button"
                    >
                      Test Sound
                    </button>
                    <button
                      type="button"
                      onClick={() => openApp('volume-mixer')}
                      className="xp-button"
                    >
                      Classic Mixer...
                    </button>
                  </div>
                </div>

                <div className="space-y-2.5">
                  {[
                    {
                      label: 'Master Volume',
                      value: Math.round(volume * 100),
                      isMuted: muted,
                      onChange: (v: number) => setVolume(v / 100),
                      onMute: toggleMute,
                    },
                    {
                      label: 'System Sounds',
                      value: Math.round(systemVolume * 100),
                      isMuted: systemMuted,
                      onChange: (v: number) => setSystemVolume(v / 100),
                      onMute: toggleSystemMute,
                    },
                    {
                      label: 'Winamp Player',
                      value: Math.round(winampVolume * 100),
                      isMuted: winampMuted,
                      onChange: (v: number) => setWinampVolume(v / 100),
                      onMute: toggleWinampMute,
                    },
                  ].map((ch) => (
                    <div key={ch.label} className="grid grid-cols-[120px_1fr_44px_64px] items-center gap-2">
                      <span className="font-bold">{ch.label}</span>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={ch.value}
                        onChange={(e) => ch.onChange(Number(e.target.value))}
                        aria-label={ch.label}
                        className="w-full"
                      />
                      <span className="text-right tabular-nums">{ch.value}%</span>
                      <button
                        type="button"
                        onClick={ch.onMute}
                        className={`xp-button min-h-[22px] px-2 py-0 text-[10px] ${
                          ch.isMuted ? 'xp-button--primary' : ''
                        }`}
                      >
                        {ch.isMuted ? 'Muted' : 'Mute'}
                      </button>
                    </div>
                  ))}
                </div>
              </section>

              {/* Multitasking & Taskbar */}
              <section className="rounded-[3px] border border-[#D4D0C8] bg-white p-3.5">
                <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                  <h2 className="m-0 text-[13px] font-bold text-[#003399]">Multitasking &amp; Taskbar</h2>
                  <button type="button" onClick={() => openApp('taskbar-properties')} className="xp-button">
                    Taskbar Properties...
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="flex flex-col gap-1">
                    <span className="font-bold">Taskbar Dock Position</span>
                    <select
                      value={taskbarEdge}
                      onChange={(e) => setTaskbarEdge(e.target.value as TaskbarEdge)}
                      className="xp-select"
                    >
                      <option value="bottom">Bottom (Default)</option>
                      <option value="top">Top</option>
                      <option value="left">Left</option>
                      <option value="right">Right</option>
                    </select>
                  </label>

                  <div className="space-y-1.5 pt-1">
                    <label className="flex cursor-pointer items-center gap-2">
                      <input
                        type="checkbox"
                        checked={taskbarLocked}
                        onChange={(e) => setTaskbarLocked(e.target.checked)}
                      />
                      <span>Lock the taskbar</span>
                    </label>
                    <label className="flex cursor-pointer items-center gap-2">
                      <input
                        type="checkbox"
                        checked={taskbarAutoHide}
                        onChange={(e) => setTaskbarAutoHide(e.target.checked)}
                      />
                      <span>Auto-hide the taskbar</span>
                    </label>
                    <label className="flex cursor-pointer items-center gap-2">
                      <input
                        type="checkbox"
                        checked={showQuickLaunch}
                        onChange={(e) => setShowQuickLaunch(e.target.checked)}
                      />
                      <span>Show Quick Launch shortcuts</span>
                    </label>
                  </div>
                </div>
              </section>

              {/* Power, Screen Saver & BIOS Boot */}
              <section className="rounded-[3px] border border-[#D4D0C8] bg-white p-3.5">
                <h2 className="m-0 mb-2.5 text-[13px] font-bold text-[#003399]">
                  Power, Screen Saver &amp; BIOS Startup
                </h2>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-2">
                    <label className="flex flex-col gap-1">
                      <span className="font-bold">Screen Saver</span>
                      <select
                        value={screenSaverType}
                        onChange={(e) => setScreenSaverType(e.target.value as ScreenSaverId)}
                        className="xp-select"
                      >
                        <option value="none">(None)</option>
                        <option value="starfield">3D Starfield</option>
                        <option value="mystify">Mystify</option>
                        <option value="marquee">Marquee</option>
                      </select>
                    </label>
                    <div className="flex items-center gap-2">
                      <span>Idle wait:</span>
                      <input
                        type="number"
                        min={1}
                        max={60}
                        value={screenSaverWaitMinutes}
                        onChange={(e) =>
                          setScreenSaverWaitMinutes(Math.max(1, Math.min(60, Number(e.target.value) || 5)))
                        }
                        className="xp-input w-[64px]"
                      />
                      <span>min</span>
                      <button
                        type="button"
                        disabled={screenSaverType === 'none'}
                        onClick={() => setScreenSaverActive(true)}
                        className="xp-button ml-auto"
                      >
                        Preview
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="flex cursor-pointer items-center gap-2">
                      <input
                        type="checkbox"
                        checked={biosSettings.quickBoot}
                        onChange={(e) => setBiosSettings({ quickBoot: e.target.checked })}
                      />
                      <span>BIOS Quick Boot (skip POST screen)</span>
                    </label>
                    <label className="flex cursor-pointer items-center gap-2">
                      <input
                        type="checkbox"
                        checked={biosSettings.bootSound}
                        onChange={(e) => setBiosSettings({ bootSound: e.target.checked })}
                      />
                      <span>Play BIOS POST beep &amp; startup chime</span>
                    </label>
                    <label className="flex items-center gap-2">
                      <span className="font-bold">Default Boot:</span>
                      <select
                        value={biosSettings.bootPriority}
                        onChange={(e) => setBiosSettings({ bootPriority: e.target.value as BootMode })}
                        className="xp-select flex-1"
                      >
                        <option value="normal">Normal Windows XP</option>
                        <option value="safe">Safe Mode</option>
                        <option value="safe-cmd">Safe Mode with CMD</option>
                      </select>
                    </label>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap gap-2 border-t border-[#ECE9D8] pt-3">
                  <button
                    type="button"
                    onClick={() =>
                      guardAdminAction('Reboot to BIOS Setup', () => {
                        retroAudio.playBeep();
                        setBootStage('bios-setup');
                      })
                    }
                    className="xp-button"
                  >
                    Reboot to BIOS Setup {isGuest ? '(Admin)' : ''}
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveModal('turn-off')}
                    className="xp-button"
                  >
                    Turn Off / Restart...
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveCategory('about')}
                    className="xp-button xp-button--primary ml-auto"
                  >
                    View About This PC
                  </button>
                </div>
              </section>
            </div>
          )}

          {/* 2. PERSONALIZATION */}
          {activeCategory === 'personalization' && (
            <div className="space-y-4 text-[12px]">
              <section className="rounded-[3px] border border-[#D4D0C8] bg-white p-3.5">
                <h2 className="m-0 mb-2.5 text-[13px] font-bold text-[#003399]">Windows XP Luna Themes</h2>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  {THEME_CARDS.map((item) => {
                    const selected = theme === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          retroAudio.playClick();
                          setTheme(item.id);
                          showToast(`Switched theme to ${item.label}`);
                        }}
                        className={`flex cursor-pointer flex-col overflow-hidden rounded-[3px] border p-2 text-left ${
                          selected
                            ? 'border-[#0054E3] bg-[#E8F1FD] ring-1 ring-[#0054E3]'
                            : 'border-[#C8C4B4] bg-[#FAF9F5] hover:bg-white'
                        }`}
                      >
                        <div
                          className="mb-2 h-[22px] w-full rounded-[2px]"
                          style={{ background: item.bar }}
                        />
                        <span className="font-bold text-[#191B24]">{item.label}</span>
                        <span className="text-[10px] text-[#5B6070]">
                          {selected ? 'Active theme' : 'Click to apply'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>

              <section className="rounded-[3px] border border-[#D4D0C8] bg-white p-3.5">
                <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="m-0 text-[13px] font-bold text-[#003399]">Desktop Wallpaper (Raw Lossless)</h2>
                    <p className="m-0 text-[11px] text-[#5B6070]">
                      {customWallpaperMeta?.name
                        ? `Custom raw wallpaper: ${customWallpaperMeta.name} (${formatBytes(customWallpaperMeta.sizeBytes ?? 0)})`
                        : `Active preset: ${wallpaper}`}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => wallpaperInputRef.current?.click()}
                    className="xp-button xp-button--primary"
                  >
                    Upload Raw Image...
                  </button>
                </div>

                <div className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {PRESET_WALLPAPERS.map((wp) => {
                    const selected = wallpaper === wp.id;
                    return (
                      <button
                        key={wp.id}
                        type="button"
                        onClick={() => {
                          retroAudio.playClick();
                          setWallpaper(wp.id, null);
                          showToast(`Applied ${wp.label} wallpaper`);
                        }}
                        className={`flex cursor-pointer flex-col overflow-hidden rounded-[3px] border p-1.5 text-left ${
                          selected ? 'border-[#0054E3] bg-[#E8F1FD]' : 'border-[#C8C4B4] bg-[#FAF9F5]'
                        }`}
                      >
                        <div
                          className="mb-1.5 h-[42px] w-full rounded-[2px]"
                          style={{ background: wp.swatch }}
                        />
                        <span className="truncate text-[11px] font-bold">{wp.label}</span>
                      </button>
                    );
                  })}
                </div>

                <label className="flex flex-wrap items-center gap-2">
                  <span className="font-bold">Wallpaper Fit Position:</span>
                  <select
                    value={wallpaperPosition}
                    onChange={(e) => setWallpaperPosition(e.target.value as WallpaperPosition)}
                    className="xp-select"
                  >
                    <option value="fill">Fill (No Distortion)</option>
                    <option value="fit">Fit (Full Image)</option>
                    <option value="stretch">Stretch</option>
                    <option value="center">Center (1:1 Raw)</option>
                    <option value="tile">Tile</option>
                  </select>
                </label>
              </section>

              <section className="rounded-[3px] border border-[#D4D0C8] bg-white p-3.5">
                <h2 className="m-0 mb-2 text-[13px] font-bold text-[#003399]">Mouse Cursors &amp; Desktop Grid</h2>
                <div className="flex flex-wrap items-center gap-4">
                  <label className="flex cursor-pointer items-center gap-2">
                    <input
                      type="radio"
                      name="cursor-pack"
                      checked={cursorStyle === 'xp'}
                      onChange={() => setCursorStyle('xp')}
                    />
                    <span>Windows XP 11-State SVG Cursors</span>
                  </label>
                  <label className="flex cursor-pointer items-center gap-2">
                    <input
                      type="radio"
                      name="cursor-pack"
                      checked={cursorStyle === 'system'}
                      onChange={() => setCursorStyle('system')}
                    />
                    <span>OS Default Pointer</span>
                  </label>
                  <label className="flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={alignToGrid}
                      onChange={() => toggleAlignToGrid()}
                    />
                    <span>Align Desktop Icons to Grid</span>
                  </label>
                </div>
              </section>
            </div>
          )}

          {/* 3. APPS & DEFAULTS */}
          {activeCategory === 'apps' && (
            <div className="space-y-4 text-[12px]">
              <section className="rounded-[3px] border border-[#D4D0C8] bg-white p-3.5">
                <h2 className="m-0 mb-1 text-[13px] font-bold text-[#003399]">Default Applications</h2>
                <p className="m-0 mb-3 text-[11px] text-[#5B6070]">
                  Choose which software opens files when double-clicked on Desktop, Explorer, or Run.
                </p>

                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 border border-[#ECE9D8] bg-[#FAF9F5] px-3 py-2">
                    <div>
                      <div className="font-bold">Image Files (.png, .jpg, .webp, .gif, .svg)</div>
                      <div className="text-[11px] text-[#5B6070]">
                        Currently opens in {APP_REGISTRY[defaultImageApp].title}
                      </div>
                    </div>
                    <select
                      aria-label="Default image application"
                      value={defaultImageApp}
                      onChange={(e) => {
                        const next = e.target.value as 'photo-viewer' | 'paint';
                        guardAdminAction('Change Default Image App', () => {
                          setDefaultImageApp(next);
                          retroAudio.playClick();
                          showToast(`Images now open with ${APP_REGISTRY[next].shortTitle}`);
                        });
                      }}
                      className="xp-select min-w-[190px]"
                    >
                      <option value="photo-viewer">Photo Viewer (Recommended)</option>
                      <option value="paint">MS Paint Studio</option>
                    </select>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border border-[#ECE9D8] bg-[#FAF9F5] px-3 py-2">
                    <div>
                      <div className="font-bold">Text &amp; Markdown Files (.txt, .md, .json)</div>
                      <div className="text-[11px] text-[#5B6070]">
                        Currently opens in {APP_REGISTRY[defaultTextApp].title}
                      </div>
                    </div>
                    <select
                      aria-label="Default text application"
                      value={defaultTextApp}
                      onChange={(e) => {
                        const next = e.target.value as 'notepad' | 'wordpad';
                        guardAdminAction('Change Default Text App', () => {
                          setDefaultTextApp(next);
                          retroAudio.playClick();
                          showToast(`Text files now open with ${APP_REGISTRY[next].shortTitle}`);
                        });
                      }}
                      className="xp-select min-w-[190px]"
                    >
                      <option value="notepad">Notepad (Recommended)</option>
                      <option value="wordpad">WordPad CV Viewer</option>
                    </select>
                  </div>
                </div>
              </section>

              <section className="rounded-[3px] border border-[#D4D0C8] bg-white p-3.5">
                <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                  <h2 className="m-0 text-[13px] font-bold text-[#003399]">
                    Installed Applications ({allApps.length})
                  </h2>
                  <input
                    type="text"
                    value={appFilter}
                    onChange={(e) => setAppFilter(e.target.value)}
                    placeholder="Filter apps..."
                    aria-label="Filter installed apps"
                    className="xp-input w-[180px] text-[11px]"
                  />
                </div>

                <div className="max-h-[260px] space-y-1.5 overflow-y-auto xp-scrollbar pr-1">
                  {allApps
                    .filter((app) => {
                      const q = appFilter.trim().toLowerCase();
                      if (!q) return true;
                      return (
                        app.title.toLowerCase().includes(q) ||
                        app.shortTitle.toLowerCase().includes(q) ||
                        app.description.toLowerCase().includes(q)
                      );
                    })
                    .map((app) => {
                      const runningWin = windows.find((w) => w.appId === app.id);
                      return (
                        <div
                          key={app.id}
                          className="flex items-center justify-between gap-2 border border-[#ECE9D8] bg-[#FAF9F5] px-2.5 py-1.5"
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <XpIcon name={app.icon} size={20} className="shrink-0" />
                            <div className="min-w-0">
                              <div className="truncate font-bold">
                                {app.shortTitle}{' '}
                                {runningWin && (
                                  <span className="ml-1 rounded-[2px] bg-[#DCEFD8] px-1.5 py-0 text-[10px] text-[#1D6B14]">
                                    Running
                                  </span>
                                )}
                              </div>
                              <div className="truncate text-[10px] text-[#5B6070]">{app.description}</div>
                            </div>
                          </div>
                          <div className="flex shrink-0 gap-1">
                            <button
                              type="button"
                              onClick={() => openApp(app.id)}
                              className="xp-button min-h-[22px] px-2 py-0 text-[11px]"
                            >
                              Open
                            </button>
                            {runningWin && runningWin.id !== win.id && (
                              <button
                                type="button"
                                onClick={() => closeWindow(runningWin.id)}
                                className="xp-button min-h-[22px] px-2 py-0 text-[11px] text-[#BA1A1A]"
                              >
                                End
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                </div>
              </section>
            </div>
          )}

          {/* 4. NETWORK & INTERNET */}
          {activeCategory === 'network' && (
            <div className="space-y-4 text-[12px]">
              <section className="rounded-[3px] border border-[#D4D0C8] bg-white p-3.5">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <XpIcon name={networkEnabled && isHostOnline ? 'network' : 'network-disconnected'} size={28} />
                    <div>
                      <h2 className="m-0 text-[13px] font-bold text-[#003399]">Local Area Connection</h2>
                      <p className="m-0 text-[11px] text-[#5B6070]">
                        Status:{' '}
                        <strong className={networkEnabled && isHostOnline ? 'text-[#1D6B14]' : 'text-[#BA1A1A]'}>
                          {!networkEnabled
                            ? 'Disabled by user'
                            : isHostOnline
                              ? 'Connected (100.0 Mbps)'
                              : 'Offline (No Host Internet)'}
                        </strong>
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setNetworkEnabled(!networkEnabled);
                        retroAudio.playClick();
                        showToast(networkEnabled ? 'Network adapter disabled' : 'Network adapter enabled');
                      }}
                      className="xp-button"
                    >
                      {networkEnabled ? 'Disable' : 'Enable'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        repairNetwork();
                        retroAudio.playClick();
                        showToast('Renewed DHCP lease & flushed DNS cache');
                      }}
                      className="xp-button"
                    >
                      Repair
                    </button>
                    <button type="button" onClick={() => openApp('network-status')} className="xp-button">
                      Details...
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 text-[11px] tabular-nums">
                  <div className="border border-[#ECE9D8] bg-[#FAF9F5] p-2">
                    <div className="text-[#5B6070]">Packets Sent</div>
                    <div className="text-[14px] font-bold text-[#191B24]">{packetsSent.toLocaleString()}</div>
                  </div>
                  <div className="border border-[#ECE9D8] bg-[#FAF9F5] p-2">
                    <div className="text-[#5B6070]">Packets Received</div>
                    <div className="text-[14px] font-bold text-[#191B24]">{packetsReceived.toLocaleString()}</div>
                  </div>
                </div>
              </section>

              <section className="rounded-[3px] border border-[#D4D0C8] bg-white p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="m-0 text-[13px] font-bold text-[#003399]">GitHub Live API Sync (@Levertize)</h2>
                    <p className="m-0 text-[11px] text-[#5B6070]">
                      {ghUser
                        ? `Synced ${ghUser.publicRepos} public repositories (${ghUser.followers} followers)`
                        : ghStatus === 'loading'
                          ? 'Fetching latest GitHub stats...'
                          : 'Using cached/offline snapshot'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      void syncGithubStats(true);
                      retroAudio.playClick();
                      showToast('Refreshing live GitHub repositories...');
                    }}
                    className="xp-button xp-button--primary"
                  >
                    Sync Now
                  </button>
                </div>
              </section>
            </div>
          )}

          {/* 5. TIME & LANGUAGE */}
          {activeCategory === 'time' && (
            <div className="space-y-4 text-[12px]">
              <section className="rounded-[3px] border border-[#D4D0C8] bg-white p-4">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-3 border-b border-[#ECE9D8] pb-3">
                  <div>
                    <div className="text-[26px] font-bold tabular-nums text-[#003399]" style={{ fontFamily: 'var(--font-display)' }}>
                      {nowDate.toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit',
                        hour12: clockFormat === '12h',
                      })}
                    </div>
                    <div className="text-[12px] text-[#434655]">
                      {nowDate.toLocaleDateString('en-US', {
                        weekday: 'long',
                        year: 'numeric',
                        month: 'long',
                        day: 'numeric',
                      })}
                    </div>
                  </div>
                  <button type="button" onClick={() => openApp('date-time')} className="xp-button">
                    Open Calendar &amp; Clock...
                  </button>
                </div>

                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold">Detected Time Zone</span>
                    <span className="border border-[#C4D3E8] bg-[#EEF4FC] px-2 py-0.5 font-mono text-[11px] text-[#003399]">
                      {hardware.timeZone}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold">System Language</span>
                    <span className="font-mono text-[11px]">{hardware.language}</span>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold">Taskbar Clock Format</span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setClockFormat('12h')}
                        className={`xp-button ${clockFormat === '12h' ? 'xp-button--primary font-bold' : ''}`}
                      >
                        12-Hour (AM/PM)
                      </button>
                      <button
                        type="button"
                        onClick={() => setClockFormat('24h')}
                        className={`xp-button ${clockFormat === '24h' ? 'xp-button--primary font-bold' : ''}`}
                      >
                        24-Hour
                      </button>
                    </div>
                  </div>

                  <label className="flex cursor-pointer items-center gap-2 pt-1">
                    <input
                      type="checkbox"
                      checked={showClock}
                      onChange={(e) => setShowClock(e.target.checked)}
                    />
                    <span>Show digital clock in System Tray</span>
                  </label>
                </div>
              </section>
            </div>
          )}

          {/* 6. ACCOUNTS */}
          {activeCategory === 'accounts' && (
            <div className="space-y-4 text-[12px]">
              <section className="rounded-[3px] border border-[#D4D0C8] bg-white p-4">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <XpIcon
                      name={activeUser === 'Recruiter' ? 'user-recruiter' : 'user-guest'}
                      size={44}
                    />
                    <div>
                      <div className="flex items-center gap-2">
                        <h2 className="m-0 text-[16px] font-bold text-[#003399]">{activeUser}</h2>
                        <span
                          className={`rounded-[2px] px-1.5 py-0 text-[10px] font-bold uppercase ${
                            isGuest
                              ? 'border border-[#95B976] bg-[#E8F4DE] text-[#2F5B15]'
                              : 'border border-[#B5C7DE] bg-[#E8F1FD] text-[#003399]'
                          }`}
                        >
                          {isGuest ? 'Limited Sandbox' : 'Administrator'}
                        </span>
                      </div>
                      <p className="m-0 text-[11px] text-[#5B6070]">
                        {isGuest
                          ? 'Olive Green Sandbox | Free access to Winamp, Games, Paint, Photo Viewer & custom Guest theme'
                          : 'Luna Blue Administrator | Full Portfolio, CV/PDF & Unrestricted System Controls'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveModal('log-off')}
                    className="xp-button"
                  >
                    Log Off...
                  </button>
                </div>

                {/* Side-by-side Fast User Switcher */}
                <div className="grid grid-cols-1 gap-2.5 border-t border-[#ECE9D8] pt-3 sm:grid-cols-2">
                  {(
                    [
                      {
                        account: 'Recruiter' as const,
                        icon: 'user-recruiter' as const,
                        badge: 'Administrator',
                        desc: 'Luna Blue · Career desktop (About Me, WordPad CV, Projects) & full system admin rights.',
                      },
                      {
                        account: 'Guest' as const,
                        icon: 'user-guest' as const,
                        badge: 'Limited Sandbox',
                        desc: 'Olive Green · Fun desktop (Winamp K-ON!, Minesweeper, Paint, YouTube) with XP Admin guards.',
                      },
                    ]
                  ).map((item) => {
                    const isCurrent = activeUser === item.account;
                    return (
                      <div
                        key={item.account}
                        className={`flex flex-col justify-between gap-2 rounded-[3px] border p-3 ${
                          isCurrent
                            ? 'border-[#0054E3] bg-[#EEF4FC]'
                            : 'border-[#D4D0C8] bg-[#FAF9F5]'
                        }`}
                      >
                        <div className="flex items-start gap-2.5">
                          <XpIcon name={item.icon} size={30} className="shrink-0" />
                          <div className="min-w-0">
                            <div className="font-bold text-[#191B24]">
                              {item.account}{' '}
                              <span className="text-[10px] font-normal text-[#5B6070]">
                                ({item.badge})
                              </span>
                            </div>
                            <p className="mt-0.5 mb-0 text-[11px] leading-snug text-[#5B6070]">
                              {item.desc}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={isCurrent}
                          onClick={() => {
                            retroAudio.playStartup();
                            useWindowStore.getState().endAllProcesses();
                            switchUser(item.account);
                          }}
                          className={`xp-button w-full ${
                            !isCurrent ? 'xp-button--primary font-bold' : ''
                          }`}
                        >
                          {isCurrent ? 'Current Active Session' : `Switch to ${item.account}`}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </section>

              <section className="rounded-[3px] border border-[#D4D0C8] bg-white p-4">
                <h2 className="m-0 mb-2 text-[13px] font-bold text-[#003399]">Registered System Owner</h2>
                <div className="space-y-1 text-[12px]">
                  <div><strong>Name:</strong> {PORTFOLIO.profile.fullName} (@Levertize)</div>
                  <div><strong>Role:</strong> {PORTFOLIO.profile.role}</div>
                  <div><strong>Location:</strong> {PORTFOLIO.profile.location}</div>
                  <div><strong>Email:</strong> {PORTFOLIO.profile.email}</div>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" onClick={() => openApp('about-me')} className="xp-button">
                    Open About Me
                  </button>
                  <button type="button" onClick={() => openApp('wordpad')} className="xp-button">
                    Open Formatted CV (PDF)
                  </button>
                </div>
              </section>
            </div>
          )}

          {/* 7. ACCESSIBILITY */}
          {activeCategory === 'accessibility' && (
            <div className="space-y-4 text-[12px]">
              <section className="rounded-[3px] border border-[#D4D0C8] bg-white p-4 space-y-3">
                <h2 className="m-0 text-[13px] font-bold text-[#003399]">Visual &amp; Motion Comfort</h2>

                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#ECE9D8] pb-2.5">
                  <div>
                    <div className="font-bold">Reduce Motion &amp; Transitions</div>
                    <div className="text-[11px] text-[#5B6070]">
                      Disables UI animations and smooth transitions across the desktop shell.
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-pressed={reduceMotionOverride}
                    onClick={() => {
                      setReduceMotionOverride(!reduceMotionOverride);
                      retroAudio.playClick();
                    }}
                    className={`xp-button min-w-[78px] ${
                      reduceMotionOverride ? 'xp-button--primary font-bold' : ''
                    }`}
                  >
                    {reduceMotionOverride ? 'On' : 'Off'}
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#ECE9D8] pb-2.5">
                  <div>
                    <div className="font-bold">High Contrast Dark Palette</div>
                    <div className="text-[11px] text-[#5B6070]">
                      Switches system surfaces to high-contrast dark mode for maximum legibility.
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-pressed={highContrastMode}
                    onClick={() => {
                      setHighContrastMode(!highContrastMode);
                      retroAudio.playClick();
                    }}
                    className={`xp-button min-w-[78px] ${
                      highContrastMode ? 'xp-button--primary font-bold' : ''
                    }`}
                  >
                    {highContrastMode ? 'On' : 'Off'}
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-bold">Interface Text Scale</div>
                    <div className="text-[11px] text-[#5B6070]">
                      Scales root typography across windows and dialogs ({uiTextScale}%).
                    </div>
                  </div>
                  <div className="flex gap-1">
                    {([90, 100, 110, 120] as UiTextScale[]).map((sc) => (
                      <button
                        key={sc}
                        type="button"
                        onClick={() => {
                          setUiTextScale(sc);
                          retroAudio.playClick();
                        }}
                        className={`xp-button min-w-[48px] ${
                          uiTextScale === sc ? 'xp-button--primary font-bold' : ''
                        }`}
                      >
                        {sc}%
                      </button>
                    ))}
                  </div>
                </div>
              </section>
            </div>
          )}

          {/* 8. PRIVACY & STORAGE */}
          {activeCategory === 'privacy' && (
            <div className="space-y-4 text-[12px]">
              <section className="rounded-[3px] border border-[#D4D0C8] bg-white p-3.5">
                <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="m-0 text-[13px] font-bold text-[#003399]">Local Disk (C:) Virtual Storage</h2>
                    <p className="m-0 text-[11px] text-[#5B6070]">
                      {vfsStorageBreakdown.totalFiles} files in IndexedDB VFS ({formatBytes(vfsStorageBreakdown.totalBytes)})
                      {storageEstimate && storageEstimate.quotaBytes > 0
                        ? ` | Browser Quota: ${formatBytes(storageEstimate.usageBytes)} / ${formatBytes(storageEstimate.quotaBytes)}`
                        : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      emptyRecycleBin();
                      retroAudio.playClick();
                      showToast('Emptied Recycle Bin');
                    }}
                    className="xp-button"
                  >
                    Empty Recycle Bin
                  </button>
                </div>

                <div className="space-y-1.5">
                  {vfsStorageBreakdown.buckets.map((bucket) => {
                    const pct =
                      vfsStorageBreakdown.totalBytes > 0
                        ? Math.max(2, Math.round((bucket.bytes / vfsStorageBreakdown.totalBytes) * 100))
                        : 2;
                    return (
                      <div key={bucket.path} className="space-y-0.5 text-[11px]">
                        <div className="flex justify-between">
                          <span className="font-bold">C:\{bucket.label}</span>
                          <span className="tabular-nums text-[#5B6070]">
                            {bucket.files} files ({formatBytes(bucket.bytes)})
                          </span>
                        </div>
                        <div className="h-[7px] w-full overflow-hidden rounded-[2px] bg-[#E5E3D8]">
                          <div className="h-full bg-[#246CEB]" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                  {vfsStorageBreakdown.wallpaperBytes > 0 && (
                    <div className="pt-1 text-[11px] text-[#5B6070]">
                      Lossless IndexedDB Raw Wallpaper Blob: <strong>{formatBytes(vfsStorageBreakdown.wallpaperBytes)}</strong>
                    </div>
                  )}
                </div>
              </section>

              <section className="rounded-[3px] border border-[#D4D0C8] bg-white p-3.5">
                <h2 className="m-0 mb-2 text-[13px] font-bold text-[#003399]">Privacy &amp; App Data Cleanup</h2>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {[
                    { key: 'xp-retro-os:ie6-history', label: 'IE6 Browsing History' },
                    { key: 'xp-retro-os:ie6-favorites', label: 'IE6 Custom Favorites' },
                    { key: 'xp-retro-os:guestbook-entries', label: 'IE6 Guestbook Entries' },
                    { key: 'xp-retro-os:notepad-font', label: 'Notepad Font Preferences' },
                    { key: 'xp-retro-os:run-mru', label: 'Run Dialog MRU History' },
                    { key: 'xp-retro-os:ie6-recent-youtube', label: 'YouTube Pasted Video History' },
                  ].map((item) => (
                    <div
                      key={item.key}
                      className="flex items-center justify-between gap-2 border border-[#ECE9D8] bg-[#FAF9F5] px-2.5 py-1.5 text-[11px]"
                    >
                      <span>{item.label}</span>
                      <button
                        type="button"
                        onClick={() => handleClearStorageKey(item.key, item.label)}
                        className="xp-button min-h-[20px] px-2 py-0 text-[10px]"
                      >
                        Clear
                      </button>
                    </div>
                  ))}
                </div>

                <div className="mt-3 border-t border-[#ECE9D8] pt-3">
                  {!confirmFactoryReset ? (
                    <button
                      type="button"
                      onClick={() =>
                        guardAdminAction('Restore OS Factory Defaults', () =>
                          setConfirmFactoryReset(true),
                        )
                      }
                      className="xp-button text-[#BA1A1A]"
                    >
                      Restore OS Factory Defaults... {isGuest ? '(Admin)' : ''}
                    </button>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2 border border-[#BA1A1A] bg-[#FFF2F0] p-2.5 text-[11px]">
                      <span className="font-bold text-[#BA1A1A]">
                        Reset all themes, settings, and C:\ VFS files to defaults?
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          resetVfs();
                          restoreDefaults();
                          setConfirmFactoryReset(false);
                          retroAudio.playClick();
                          showToast('OS restored to factory defaults');
                        }}
                        className="xp-button xp-button--primary"
                      >
                        Confirm Reset
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmFactoryReset(false)}
                        className="xp-button"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>
              </section>
            </div>
          )}

          {/* 9. ABOUT (Detailed Windows & Device Specifications) */}
          {activeCategory === 'about' && (
            <div className="space-y-4 text-[12px]">
              {/* Hero Device Identity Card */}
              <section className="rounded-[3px] border border-[#B5C7DE] bg-gradient-to-r from-[#EEF4FC] via-[#FFFFFF] to-[#F5F9FF] p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3.5">
                    <div className="flex h-[54px] w-[54px] items-center justify-center rounded-[4px] border border-[#B5C7DE] bg-white shadow-xs">
                      <XpIcon name="my-computer" size={40} />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h2
                          className="m-0 text-[19px] font-bold text-[#003399]"
                          style={{ fontFamily: 'var(--font-display)' }}
                        >
                          {computerName}
                        </h2>
                        <span className="rounded-[2px] border border-[#72A75D] bg-[#E8F6E3] px-1.5 py-0 text-[10px] font-bold text-[#1D6B14]">
                          Activated
                        </span>
                      </div>
                      <p className="m-0 text-[12px] text-[#434655]">
                        Windows XP Professional - Portfolio Edition (Version 2.4 Luna)
                      </p>
                      <p className="m-0 text-[11px] text-[#5B6070]">
                        {hardware.cpuThreads} | {hardware.displaySummary}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        guardAdminAction('Rename this PC', () => {
                          setPcNameDraft(computerName);
                          setEditingPcName(true);
                        })
                      }
                      className="xp-button"
                    >
                      Rename this PC {isGuest ? '(Admin)' : ''}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleCopyDeviceSpecs()}
                      className="xp-button xp-button--primary"
                    >
                      {copiedSpecs ? 'Copied Specs' : 'Copy Specs'}
                    </button>
                  </div>
                </div>

                {editingPcName && (
                  <form
                    onSubmit={handleSavePcName}
                    className="mt-3 flex flex-wrap items-center gap-2 border-t border-[#C4D3E8] pt-3"
                  >
                    <label htmlFor={`pc-rename-${win.id}`} className="font-bold text-[#003399]">
                      New PC Name:
                    </label>
                    <input
                      id={`pc-rename-${win.id}`}
                      type="text"
                      maxLength={24}
                      value={pcNameDraft}
                      onChange={(e) => setPcNameDraft(e.target.value)}
                      className="xp-input w-[200px]"
                      autoFocus
                    />
                    <button type="submit" className="xp-button xp-button--primary">
                      Save Name
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingPcName(false)}
                      className="xp-button"
                    >
                      Cancel
                    </button>
                  </form>
                )}
              </section>

              {/* Device Specifications (Live Host Telemetry) */}
              <section className="rounded-[3px] border border-[#D4D0C8] bg-white p-3.5">
                <h3 className="m-0 mb-2 border-b border-[#ECE9D8] pb-1.5 text-[13px] font-bold text-[#003399]">
                  Device specifications
                </h3>
                <table className="w-full border-collapse text-[12px]">
                  <tbody>
                    {[
                      ['Device name', computerName],
                      ['Processor', hardware.cpuThreads],
                      ['Installed RAM', hardware.ramSummary],
                      ['Graphics adapter', hardware.gpuRenderer],
                      ['Display monitor', `${hardware.displaySummary} (Viewport ${hardware.viewportSummary})`],
                      ['Host platform', hardware.platformSummary],
                      ['Runtime engine', hardware.browserEngine],
                      ['System type', 'Client-side 64-bit Web Operating System (React 19 + TypeScript 5.7)'],
                    ].map(([label, val]) => (
                      <tr key={label} className="border-b border-[#F0EDE2] last:border-b-0">
                        <th className="w-[155px] py-1.5 pr-3 text-left font-bold text-[#434655] align-top">
                          {label}
                        </th>
                        <td className="py-1.5 text-[#191B24] break-words">{val}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>

              {/* Windows Specifications */}
              <section className="rounded-[3px] border border-[#D4D0C8] bg-white p-3.5">
                <h3 className="m-0 mb-2 border-b border-[#ECE9D8] pb-1.5 text-[13px] font-bold text-[#003399]">
                  Windows specifications
                </h3>
                <table className="w-full border-collapse text-[12px]">
                  <tbody>
                    {[
                      ['Edition', 'Windows XP Professional - Portfolio Edition'],
                      ['Version', '2.4 Luna (Service Pack 3 Tribute)'],
                      ['OS Build', '2600.xpsp_sp3.2026'],
                      ['Registered owner', `${PORTFOLIO.profile.fullName} (@Levertize)`],
                      ['Organization', 'Universitas Muhammadiyah Purwokerto'],
                      ['Experience', `Luna Desktop Shell + IndexedDB VFS + Web Audio DSP (${allApps.length} Apps)`],
                    ].map(([label, val]) => (
                      <tr key={label} className="border-b border-[#F0EDE2] last:border-b-0">
                        <th className="w-[155px] py-1.5 pr-3 text-left font-bold text-[#434655] align-top">
                          {label}
                        </th>
                        <td className="py-1.5 text-[#191B24]">{val}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                <div className="mt-3 flex flex-wrap gap-2 border-t border-[#ECE9D8] pt-3">
                  <button type="button" onClick={() => openApp('about-me')} className="xp-button xp-button--primary">
                    System Properties (About Me)
                  </button>
                  <button type="button" onClick={() => openApp('wordpad')} className="xp-button">
                    Formatted CV (WordPad)
                  </button>
                  <button type="button" onClick={() => openApp('task-manager')} className="xp-button">
                    Task Manager
                  </button>
                  <button type="button" onClick={() => openApp('cmd')} className="xp-button">
                    Command Prompt
                  </button>
                </div>
              </section>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

export default SettingsApp;
