import { useEffect, useMemo, useState } from 'react';
import type { AppComponentProps } from '@/apps/registryComponents';
import { DesktopWallpaper } from '@/components/desktop/BlissWallpaper';
import { XpIcon } from '@/components/icons/XpIcons';
import { retroAudio } from '@/core/audio/retroAudio';
import { useSystemStore } from '@/stores/useSystemStore';
import { useVfsStore } from '@/stores/useVfsStore';
import { useWindowStore } from '@/stores/useWindowStore';
import type { LunaTheme, PresetWallpaperId, WallpaperId } from '@/types/os';

type DisplayTab = 'themes' | 'desktop' | 'appearance' | 'settings';

interface ThemeOption {
  id: LunaTheme;
  label: string;
  schemeName: string;
  titleBarCss: string;
  taskbarCss: string;
  surfaceHex: string;
  swatches: [string, string, string];
}

const THEME_OPTIONS: ReadonlyArray<ThemeOption> = [
  {
    id: 'luna-blue',
    label: 'Windows XP (Blue)',
    schemeName: 'Default (blue)',
    titleBarCss: 'linear-gradient(180deg, #3D95FF 0%, #0054E3 55%, #003BB5 100%)',
    taskbarCss: 'linear-gradient(180deg, #245EDC 0%, #1941A5 100%)',
    surfaceHex: '#ECE9D8',
    swatches: ['#0054E3', '#3C9E28', '#ECE9D8'],
  },
  {
    id: 'olive-green',
    label: 'Windows XP (Olive Green)',
    schemeName: 'Olive Green',
    titleBarCss: 'linear-gradient(180deg, #A5BD68 0%, #6E8243 55%, #566832 100%)',
    taskbarCss: 'linear-gradient(180deg, #748B44 0%, #596C32 100%)',
    surfaceHex: '#ECE9D8',
    swatches: ['#6E8243', '#A5BD68', '#ECE9D8'],
  },
  {
    id: 'silver',
    label: 'Windows XP (Silver)',
    schemeName: 'Silver',
    titleBarCss: 'linear-gradient(180deg, #E4E5EC 0%, #B2B5C2 55%, #7C7F8D 100%)',
    taskbarCss: 'linear-gradient(180deg, #C7C9D3 0%, #8F92A0 100%)',
    surfaceHex: '#F1F1F5',
    swatches: ['#7C7F8D', '#B8BAC8', '#F1F1F5'],
  },
];

const BUILTIN_WALLPAPERS: ReadonlyArray<{ id: PresetWallpaperId; label: string }> = [
  { id: 'bliss', label: 'Bliss Meadow' },
  { id: 'autumn', label: 'Autumn Hills' },
  { id: 'starry', label: 'Starry Night' },
  { id: 'teal', label: 'Classic Teal' },
];

function MonitorPreview({
  theme,
  wallpaper,
}: {
  theme: LunaTheme;
  wallpaper: WallpaperId;
}) {
  const themeMeta = THEME_OPTIONS.find((t) => t.id === theme) ?? THEME_OPTIONS[0];
  const titleTextColor = theme === 'silver' ? '#191B24' : '#FFFFFF';

  return (
    <div className="flex flex-col items-center py-2">
      {/* Classic Beige CRT Monitor Bezel */}
      <div className="xp-bevel-outset relative rounded-[8px] bg-[#D8D4C8] p-3 pb-4 shadow-[0_2px_4px_rgba(0,0,0,0.2)]">
        <div className="xp-bevel-inset relative h-[126px] w-[196px] overflow-hidden bg-[#1D2430]">
          <DesktopWallpaper wallpaper={wallpaper} />

          {/* Mini Window Preview inside CRT */}
          <div
            className="absolute top-3 left-4 w-[132px] overflow-hidden rounded-t-[4px] border border-[#003399]/60 shadow-[1px_2px_4px_rgba(0,0,0,0.35)]"
            style={{ backgroundColor: themeMeta.surfaceHex }}
          >
            <div
              className="flex h-[15px] items-center justify-between px-1.5 text-[8px] font-bold"
              style={{ background: themeMeta.titleBarCss, color: titleTextColor }}
            >
              <span>Active Window</span>
              <span className="inline-block h-[9px] w-[9px] rounded-[1px] bg-[#D94A27]" />
            </div>
            <div className="space-y-1 p-1.5">
              <div className="h-[6px] w-3/4 bg-[#ACA899]/50" />
              <div className="h-[22px] w-full border border-[#7F9DB9] bg-white" />
              <div className="flex justify-end">
                <span className="inline-block h-[10px] w-[26px] border border-[#003C74] bg-[#ECE9D8]" />
              </div>
            </div>
          </div>

          {/* Mini Taskbar inside CRT */}
          <div
            className="absolute inset-x-0 bottom-0 flex h-[13px] items-center justify-between"
            style={{ background: themeMeta.taskbarCss }}
          >
            <span className="inline-flex h-full items-center rounded-r-[6px] bg-[#3C9E28] px-1.5 text-[7px] font-bold italic text-white">
              start
            </span>
            <span className="h-full w-[26px] bg-[#1290E8]/80" />
          </div>
        </div>

        {/* Power LED */}
        <span
          aria-hidden="true"
          className="absolute right-4 bottom-1.5 h-1.5 w-1.5 rounded-full bg-[#3C9E28]"
        />
      </div>

      {/* Monitor Stand */}
      <div className="h-[10px] w-[62px] border-x border-[#716F64] bg-[#C4C0B3]" />
      <div className="xp-bevel-outset h-[8px] w-[112px] rounded-t-[3px] bg-[#D8D4C8]" />
    </div>
  );
}

export function DisplayPropertiesApp({ window: win }: AppComponentProps) {
  const currentTheme = useSystemStore((s) => s.theme);
  const currentWallpaper = useSystemStore((s) => s.wallpaper);
  const setTheme = useSystemStore((s) => s.setTheme);
  const setWallpaper = useSystemStore((s) => s.setWallpaper);
  const restoreDefaults = useSystemStore((s) => s.restoreDefaults);

  const vfsNodes = useVfsStore((s) => s.nodes);
  const resetToDefault = useVfsStore((s) => s.resetToDefault);

  const openApp = useWindowStore((s) => s.openApp);
  const closeWindow = useWindowStore((s) => s.closeWindow);

  const [activeTab, setActiveTab] = useState<DisplayTab>('themes');
  const [draftTheme, setDraftTheme] = useState<LunaTheme>(currentTheme);
  const [draftWallpaper, setDraftWallpaper] = useState<WallpaperId>(currentWallpaper);
  const [confirmReset, setConfirmReset] = useState<boolean>(false);
  const [resetNotice, setResetNotice] = useState<string>('');
  const [viewportSize, setViewportSize] = useState<{ w: number; h: number }>({
    w: typeof window !== 'undefined' ? window.innerWidth : 1440,
    h: typeof window !== 'undefined' ? window.innerHeight : 900,
  });

  useEffect(() => {
    const onResize = () => {
      setViewportSize({ w: window.innerWidth, h: window.innerHeight });
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const vfsImageWallpapers = useMemo(() => {
    return Object.values(vfsNodes)
      .filter(
        (node) =>
          node.type === 'file' &&
          !node.inRecycleBin &&
          typeof node.content === 'string' &&
          node.content.startsWith('data:image/'),
      )
      .sort((a, b) => b.updatedAt - a.updatedAt);
  }, [vfsNodes]);

  const hasUnappliedChanges =
    draftTheme !== currentTheme || draftWallpaper !== currentWallpaper;

  const applyChanges = () => {
    setTheme(draftTheme);
    setWallpaper(draftWallpaper);
    retroAudio.playClick();
  };

  const handleOk = () => {
    if (hasUnappliedChanges) {
      applyChanges();
    }
    closeWindow(win.id);
  };

  const handleConfirmRestoreDefaults = () => {
    resetToDefault();
    restoreDefaults();
    setDraftTheme('luna-blue');
    setDraftWallpaper('bliss');
    setConfirmReset(false);
    setResetNotice('Restored default Windows XP Luna theme, Bliss wallpaper, and initial files.');
    retroAudio.playClick();
  };

  const tabs: Array<{ id: DisplayTab; label: string }> = [
    { id: 'themes', label: 'Themes' },
    { id: 'desktop', label: 'Desktop' },
    { id: 'appearance', label: 'Appearance' },
    { id: 'settings', label: 'Settings' },
  ];

  const selectedThemeMeta =
    THEME_OPTIONS.find((item) => item.id === draftTheme) ?? THEME_OPTIONS[0];
  const colorDepth = typeof window !== 'undefined' ? window.screen.colorDepth : 24;

  return (
    <div className="flex h-full flex-col justify-between bg-[var(--xp-surface)] p-3 text-[var(--xp-ink)]">
      <div className="flex min-h-0 flex-1 flex-col">
        <div role="tablist" aria-label="Display Properties Tabs" className="xp-tabs">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`xp-tab ${activeTab === tab.id ? 'xp-tab--active' : ''}`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div role="tabpanel" className="xp-tabpanel xp-scrollbar min-h-0 flex-1 overflow-y-auto">
          <MonitorPreview theme={draftTheme} wallpaper={draftWallpaper} />

          {activeTab === 'themes' && (
            <div className="mt-2 space-y-3 text-[12px]">
              <p className="m-0 text-[var(--xp-ink-muted)]">
                A theme changes the desktop background, window title bars, and taskbar palette.
              </p>

              <label className="block space-y-1">
                <span className="font-bold">Theme:</span>
                <select
                  value={draftTheme}
                  onChange={(e) => setDraftTheme(e.target.value as LunaTheme)}
                  className="xp-select w-full"
                >
                  {THEME_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>

              <fieldset className="xp-fieldset">
                <legend>Active Palette Swatches</legend>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {selectedThemeMeta.swatches.map((hex) => (
                      <span
                        key={hex}
                        className="inline-flex items-center gap-1.5 border border-[var(--xp-bevel-shadow)] bg-white px-2 py-0.5 text-[11px]"
                      >
                        <span
                          className="inline-block h-3 w-3 border border-black/30"
                          style={{ backgroundColor: hex }}
                        />
                        <span className="font-mono">{hex}</span>
                      </span>
                    ))}
                  </div>
                </div>
              </fieldset>
            </div>
          )}

          {activeTab === 'desktop' && (
            <div className="mt-2 space-y-2.5 text-[12px]">
              <div className="flex items-center justify-between">
                <span className="font-bold">Background:</span>
                <button
                  type="button"
                  onClick={() => openApp('paint')}
                  className="xp-button px-2 py-0 text-[11px]"
                >
                  Draw Custom in Paint
                </button>
              </div>

              <div
                role="listbox"
                aria-label="Desktop Wallpapers"
                className="xp-scrollbar h-[132px] overflow-y-auto border border-[var(--xp-input-border)] bg-white p-1"
              >
                {BUILTIN_WALLPAPERS.map((wp) => {
                  const selected = draftWallpaper === wp.id;
                  return (
                    <button
                      key={wp.id}
                      type="button"
                      role="option"
                      aria-selected={selected}
                      onClick={() => setDraftWallpaper(wp.id)}
                      className={[
                        'flex w-full items-center gap-2 px-2 py-1 text-left text-[12px]',
                        selected
                          ? 'bg-[var(--xp-selection-bg)] text-white'
                          : 'text-[var(--xp-ink)] hover:bg-[#EEF4FC]',
                      ].join(' ')}
                    >
                      <XpIcon name="image-file" size={14} />
                      <span className="truncate">{wp.label}</span>
                    </button>
                  );
                })}

                {vfsImageWallpapers.map((node) => {
                  const dataUrl = node.content as WallpaperId;
                  const selected = draftWallpaper === dataUrl;
                  return (
                    <button
                      key={node.path}
                      type="button"
                      role="option"
                      aria-selected={selected}
                      onClick={() => setDraftWallpaper(dataUrl)}
                      className={[
                        'flex w-full items-center justify-between gap-2 px-2 py-1 text-left text-[12px]',
                        selected
                          ? 'bg-[var(--xp-selection-bg)] text-white'
                          : 'text-[var(--xp-ink)] hover:bg-[#EEF4FC]',
                      ].join(' ')}
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <XpIcon name="paint" size={14} />
                        <span className="truncate">{node.name}</span>
                      </span>
                      <span className={`shrink-0 text-[10px] ${selected ? 'text-white/80' : 'text-[var(--xp-ink-muted)]'}`}>
                        VFS
                      </span>
                    </button>
                  );
                })}
              </div>

              <p className="m-0 text-[11px] text-[var(--xp-ink-muted)]">
                Tip: Save a drawing in MS Paint or drop a PNG onto the Desktop to select it here.
              </p>
            </div>
          )}

          {activeTab === 'appearance' && (
            <div className="mt-2 space-y-3 text-[12px]">
              <fieldset className="xp-fieldset">
                <legend>Color Scheme</legend>
                <div className="space-y-2">
                  {THEME_OPTIONS.map((opt) => {
                    const checked = draftTheme === opt.id;
                    return (
                      <label
                        key={opt.id}
                        className={[
                          'flex items-center justify-between gap-2 border px-2.5 py-1.5',
                          checked
                            ? 'border-[var(--xp-primary)] bg-[#EEF4FC]'
                            : 'border-[var(--xp-surface-dim)] bg-white',
                        ].join(' ')}
                      >
                        <span className="flex items-center gap-2">
                          <input
                            type="radio"
                            name="luna-color-scheme"
                            checked={checked}
                            onChange={() => setDraftTheme(opt.id)}
                          />
                          <span className="font-bold">{opt.schemeName}</span>
                        </span>
                        <span className="flex items-center gap-1">
                          {opt.swatches.map((hex) => (
                            <span
                              key={hex}
                              className="inline-block h-3.5 w-3.5 border border-black/30"
                              style={{ backgroundColor: hex }}
                            />
                          ))}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>

              <div className="flex items-center justify-between text-[12px]">
                <span className="text-[var(--xp-ink-muted)]">Font size:</span>
                <strong>Normal (13px PT Sans)</strong>
              </div>
            </div>
          )}

          {activeTab === 'settings' && (
            <div className="mt-2 space-y-3 text-[12px]">
              <fieldset className="xp-fieldset">
                <legend>Display Adapter &amp; Resolution</legend>
                <dl className="m-0 grid grid-cols-[120px_1fr] gap-y-1.5">
                  <dt className="text-[var(--xp-ink-muted)]">Screen resolution:</dt>
                  <dd className="m-0 font-bold tabular-nums">
                    {viewportSize.w} by {viewportSize.h} pixels
                  </dd>
                  <dt className="text-[var(--xp-ink-muted)]">Color quality:</dt>
                  <dd className="m-0 font-bold tabular-nums">Highest ({colorDepth} bit)</dd>
                  <dt className="text-[var(--xp-ink-muted)]">Renderer:</dt>
                  <dd className="m-0">Portfolio Browser Display (60 Hz)</dd>
                </dl>
              </fieldset>

              <fieldset className="xp-fieldset">
                <legend>System Recovery</legend>
                {!confirmReset ? (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] text-[var(--xp-ink-muted)]">
                      Reset theme, wallpaper, and all VFS files back to factory defaults.
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmReset(true);
                        setResetNotice('');
                      }}
                      className="xp-button shrink-0"
                    >
                      Restore Default OS
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2 border border-[#D94A27] bg-[#FFF5F2] p-2">
                    <p className="m-0 font-bold text-[#A62C12]">
                      Confirm reset of theme, wallpaper, and virtual files?
                    </p>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={handleConfirmRestoreDefaults}
                        className="xp-button xp-button--primary"
                      >
                        Confirm Reset
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmReset(false)}
                        className="xp-button"
                      >
                        Keep Current
                      </button>
                    </div>
                  </div>
                )}
                {resetNotice && (
                  <p className="mt-2 mb-0 text-[11px] font-bold text-[#2A7B1C]">{resetNotice}</p>
                )}
              </fieldset>
            </div>
          )}
        </div>
      </div>

      {/* Classic Footer Actions */}
      <footer className="mt-3 flex justify-end gap-2">
        <button
          type="button"
          onClick={handleOk}
          className="xp-button xp-button--primary min-w-[74px]"
        >
          OK
        </button>
        <button
          type="button"
          onClick={() => closeWindow(win.id)}
          className="xp-button min-w-[74px]"
        >
          Cancel
        </button>
        <button
          type="button"
          disabled={!hasUnappliedChanges}
          onClick={applyChanges}
          className="xp-button min-w-[74px]"
        >
          Apply
        </button>
      </footer>
    </div>
  );
}
