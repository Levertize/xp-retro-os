import type { AppId, LunaTheme, UserAccount, WindowParams } from '@/types/os';

export interface ParsedDeepLink {
  skipBoot: boolean;
  theme: LunaTheme | null;
  user: UserAccount | null;
  appId: AppId | null;
  appParams?: WindowParams;
}

const VALID_THEMES: ReadonlySet<string> = new Set(['luna-blue', 'olive-green', 'silver']);

const APP_ALIASES: Record<string, { appId: AppId; params?: WindowParams }> = {
  'about-me': { appId: 'about-me' },
  about: { appId: 'about-me' },
  explorer: { appId: 'explorer' },
  projects: { appId: 'explorer', params: { folderPath: 'C:/Projects' } },
  notepad: { appId: 'notepad', params: { filePath: 'C:/Desktop/README_CV.txt' } },
  wordpad: { appId: 'wordpad' },
  cv: { appId: 'wordpad' },
  resume: { appId: 'wordpad' },
  cmd: { appId: 'cmd' },
  terminal: { appId: 'cmd' },
  paint: { appId: 'paint' },
  mspaint: { appId: 'paint' },
  'photo-viewer': { appId: 'photo-viewer' },
  photoviewer: { appId: 'photo-viewer' },
  photos: { appId: 'photo-viewer' },
  minesweeper: { appId: 'minesweeper' },
  winmine: { appId: 'minesweeper' },
  winamp: { appId: 'winamp' },
  ie6: { appId: 'ie6', params: { url: 'http://projects.local/' } },
  browser: { appId: 'ie6', params: { url: 'http://projects.local/' } },
  'display-properties': { appId: 'display-properties' },
  display: { appId: 'display-properties' },
  settings: { appId: 'settings' },
  control: { appId: 'settings' },
  'task-manager': { appId: 'task-manager' },
  taskmgr: { appId: 'task-manager' },
  run: { appId: 'run' },
  calculator: { appId: 'calculator' },
  calc: { appId: 'calculator' },
  'volume-mixer': { appId: 'volume-mixer' },
  'network-status': { appId: 'network-status' },
  'date-time': { appId: 'date-time' },
  'taskbar-properties': { appId: 'taskbar-properties' },
  whoami: { appId: 'recap' },
  'who-am-i': { appId: 'recap' },
  profile: { appId: 'recap' },
  recap: { appId: 'recap' },
  wrapped: { appId: 'recap' },
  story: { appId: 'recap' },
  vlc: { appId: 'vlc' },
  video: { appId: 'vlc' },
  player: { appId: 'vlc' },
  media: { appId: 'vlc' },
  vscode: { appId: 'vscode' },
  code: { appId: 'vscode' },
  ide: { appId: 'vscode' },
  editor: { appId: 'vscode' },
};

export function parseDeepLink(search?: string): ParsedDeepLink {
  const rawSearch =
    search !== undefined
      ? search
      : typeof window !== 'undefined'
        ? window.location.search
        : '';

  const params = new URLSearchParams(rawSearch);

  const skipRaw = (params.get('skip') ?? '').trim().toLowerCase();
  const skipBoot = skipRaw === '1' || skipRaw === 'true' || skipRaw === 'yes';

  const themeRaw = (params.get('theme') ?? '').trim().toLowerCase();
  const theme = VALID_THEMES.has(themeRaw) ? (themeRaw as LunaTheme) : null;

  const userRaw = (params.get('user') ?? '').trim().toLowerCase();
  const user: UserAccount | null =
    userRaw === 'guest' ? 'Guest' : userRaw === 'recruiter' ? 'Recruiter' : null;

  const appRaw = (params.get('app') ?? '').trim().toLowerCase();
  const matched = appRaw ? APP_ALIASES[appRaw] : undefined;

  let appParams: WindowParams | undefined = matched?.params ? { ...matched.params } : undefined;
  const customUrl = params.get('url')?.trim();
  const customTab = params.get('tab')?.trim();
  const customProject = params.get('project')?.trim();

  if (customUrl) {
    appParams = { ...(appParams ?? {}), url: customUrl };
  }
  if (customTab) {
    appParams = { ...(appParams ?? {}), tab: customTab };
  }
  if (customProject) {
    appParams = { ...(appParams ?? {}), project: customProject };
  }

  return {
    skipBoot,
    theme,
    user,
    appId: matched?.appId ?? null,
    appParams,
  };
}

export function buildDeepLinkUrl(options: {
  skip?: boolean;
  app?: string;
  theme?: LunaTheme;
}): string {
  if (typeof window === 'undefined') return '';
  const url = new URL(window.location.href);
  url.search = '';
  if (options.skip) url.searchParams.set('skip', '1');
  if (options.app) url.searchParams.set('app', options.app);
  if (options.theme) url.searchParams.set('theme', options.theme);
  return url.toString();
}
